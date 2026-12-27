
import { Router } from "express";
import { createHash, randomUUID } from "node:crypto";
import { prisma } from "../../config/database.js";
import { authenticate } from "../../middleware/auth.middleware.js";

import {
  getUserOrder,
  cancelUserOrder,
  advanceOrderLifecycle,
} from "../simulator/simulator.service.js";

const router = Router();

// GET /api/orders - list orders belonging only to the authenticated user.
router.get("/", authenticate, async (_req, res) => {
  try {
    const userId = res.locals.userId;
    const orders = await prisma.order.findMany({
      where: { userId },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });

    return res.json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("List orders error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not retrieve your orders.",
    });
  }
});

const CONFIRMATION_TTL_MS = 5 * 60 * 1000;
const HIGH_VALUE_THRESHOLD = 2000;

// Generate a hash of the cart to prevent changes after preview.
function createCartHash(
  items: Array<{
    dishId: string;
    quantity: number;
    unitPrice: number;
  }>
) {
  const normalizedItems = [...items]
    .sort((a, b) => a.dishId.localeCompare(b.dishId))
    .map((item) => ({
      dishId: item.dishId,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    }));

  return createHash("sha256")
    .update(JSON.stringify(normalizedItems))
    .digest("hex");
}

// ============================================
// GET /api/orders/preview
// Generate order preview and confirmation ID.
// ============================================

router.get("/preview", authenticate, async (_req, res) => {
  try {
    const userId = res.locals.userId;

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const cart = await prisma.cart.findFirst({
      where: {
        userId,
        status: "ACTIVE",
      },
      include: {
        items: {
          include: {
            dish: {
              include: {
                restaurant: true,
              },
            },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Your cart is empty.",
      });
    }

    const restaurant = cart.items[0].dish.restaurant;

    if (!restaurant.isOpen) {
      return res.status(400).json({
        success: false,
        message: "The restaurant is currently closed.",
      });
    }

    // Recheck dietary and allergen restrictions.
    const userAllergens = user.allergens.map((a) =>
      a.trim().toLowerCase()
    );

    for (const item of cart.items) {
      const dish = item.dish;

      if (dish.restaurantId !== restaurant.id) {
        return res.status(400).json({
          success: false,
          message: "Cart contains dishes from multiple restaurants.",
        });
      }

      if (
        (user.diet === "VEG" && dish.vegType !== "VEG") ||
        (user.diet === "JAIN" &&
          (dish.vegType !== "VEG" || !dish.jainFriendly)) ||
        (user.diet === "EGGETARIAN" &&
          dish.vegType === "NONVEG")
      ) {
        return res.status(400).json({
          success: false,
          message: `Dietary restriction violation: ${dish.name}.`,
        });
      }

      const matchingAllergens = dish.allergens.filter((allergen) =>
        userAllergens.includes(allergen.trim().toLowerCase())
      );

      if (matchingAllergens.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Allergen restriction violation: ${dish.name}.`,
          blockedAllergens: matchingAllergens,
        });
      }
    }

    const total = cart.items.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0
    );

    // Invalidate previous confirmations for this cart.
    await prisma.orderConfirmation.updateMany({
      where: {
        userId,
        cartId: cart.id,
        consumedAt: null,
      },
      data: {
        consumedAt: new Date(),
      },
    });

    const confirmationId = randomUUID();

    const expiresAt = new Date(
      Date.now() + CONFIRMATION_TTL_MS
    );

    const cartHash = createCartHash(
      cart.items.map((item) => ({
        dishId: item.dishId,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      }))
    );

    await prisma.orderConfirmation.create({
      data: {
        id: confirmationId,
        userId,
        cartId: cart.id,
        cartHash,
        expiresAt,
      },
    });

    return res.json({
      success: true,
      message:
        "Order preview generated. Please confirm before placing your order.",
      confirmationId,
      expiresAt,
      restaurant: {
        id: restaurant.id,
        name: restaurant.name,
      },
      items: cart.items.map((item) => ({
        dishId: item.dishId,
        name: item.dish.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.unitPrice * item.quantity,
      })),
      total,
      requiresAdditionalConfirmation:
        total > HIGH_VALUE_THRESHOLD,
      confirmationMessage:
        total > HIGH_VALUE_THRESHOLD
          ? "Your order exceeds ₹2,000. Please explicitly confirm this amount."
          : "Please confirm if you want to place this order.",
    });
  } catch (error) {
    console.error("Order preview error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not generate order preview.",
    });
  }
});

// ============================================
// POST /api/orders/place
// Place an order using a valid confirmation ID.
// ============================================

router.post("/place", authenticate, async (req, res) => {
  try {
    const userId = res.locals.userId;
    const confirmationId = req.body.confirmationId;

    if (
      typeof confirmationId !== "string" ||
      !confirmationId.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid confirmation ID is required.",
      });
    }

    const order = await prisma.$transaction(async (tx) => {
      const confirmation = await tx.orderConfirmation.findUnique({
        where: {
          id: confirmationId,
        },
      });

      if (
        !confirmation ||
        confirmation.userId !== userId
      ) {
        throw new Error("INVALID_CONFIRMATION");
      }

      if (
        confirmation.consumedAt ||
        confirmation.expiresAt <= new Date()
      ) {
        throw new Error("EXPIRED_OR_USED_CONFIRMATION");
      }

      const cart = await tx.cart.findFirst({
        where: {
          id: confirmation.cartId,
          userId,
          status: "ACTIVE",
        },
        include: {
          items: {
            include: {
              dish: {
                include: {
                  restaurant: true,
                },
              },
            },
          },
        },
      });

      if (!cart || cart.items.length === 0) {
        throw new Error("CART_NOT_FOUND");
      }

      const currentHash = createCartHash(
        cart.items.map((item) => ({
          dishId: item.dishId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        }))
      );

      if (currentHash !== confirmation.cartHash) {
        throw new Error("CART_CHANGED");
      }

      const user = await tx.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        throw new Error("USER_NOT_FOUND");
      }

      const restaurant = cart.items[0].dish.restaurant;

      if (!restaurant.isOpen) {
        throw new Error("RESTAURANT_CLOSED");
      }

      const userAllergens = user.allergens.map((a) =>
        a.trim().toLowerCase()
      );

      for (const item of cart.items) {
        const dish = item.dish;

        if (
          dish.restaurantId !== restaurant.id ||
          (user.diet === "VEG" && dish.vegType !== "VEG") ||
          (user.diet === "JAIN" &&
            (dish.vegType !== "VEG" || !dish.jainFriendly)) ||
          (user.diet === "EGGETARIAN" &&
            dish.vegType === "NONVEG") ||
          dish.allergens.some((a) =>
            userAllergens.includes(a.trim().toLowerCase())
          )
        ) {
          throw new Error("SAFETY_CHECK_FAILED");
        }
      }

      const total = cart.items.reduce(
        (sum, item) => sum + item.unitPrice * item.quantity,
        0
      );

      // Require explicit additional confirmation above ₹2,000.
      if (
        total > HIGH_VALUE_THRESHOLD &&
        req.body.highValueConfirmed !== true
      ) {
        throw new Error("HIGH_VALUE_CONFIRMATION_REQUIRED");
      }

      // Atomically consume the confirmation ID.
      const consumed = await tx.orderConfirmation.updateMany({
        where: {
          id: confirmation.id,
          userId,
          consumedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: {
          consumedAt: new Date(),
        },
      });

      if (consumed.count !== 1) {
        throw new Error("EXPIRED_OR_USED_CONFIRMATION");
      }

      const newOrder = await tx.order.create({
        data: {
          userId,
          status: "PLACED",
          total,
          deliveryAddress: user.address,
          items: {
            create: cart.items.map((item) => ({
              dishId: item.dishId,
              dishName: item.dish.name,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
            })),
          },
        },
        include: {
          items: true,
        },
      });

      await tx.cart.update({
        where: {
          id: cart.id,
        },
        data: {
          status: "CHECKED_OUT",
        },
      });

      return newOrder;
    });

    return res.status(201).json({
      success: true,
      message: "Order placed successfully.",
      order,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    const messages: Record<string, string> = {
      INVALID_CONFIRMATION: "Invalid confirmation ID.",
      EXPIRED_OR_USED_CONFIRMATION:
        "Confirmation ID has expired or has already been used.",
      CART_NOT_FOUND: "Active cart not found or empty.",
      CART_CHANGED:
        "Your cart has changed. Generate a new order preview.",
      RESTAURANT_CLOSED:
        "The restaurant is currently closed.",
      SAFETY_CHECK_FAILED:
        "The order violates your dietary or allergen restrictions.",
      HIGH_VALUE_CONFIRMATION_REQUIRED:
        "Order exceeds ₹2,000. Explicit high-value confirmation is required.",
      USER_NOT_FOUND: "User not found.",
    };

    if (messages[code]) {
      return res.status(400).json({
        success: false,
        message: messages[code],
      });
    }

    console.error("Place order error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not place order.",
    });
  }
});

// ============================================
// GET /api/orders/:id
// Track an order belonging to the logged-in user.
// ============================================

router.get("/:id", authenticate, async (req, res) => {
  try {
    const userId = res.locals.userId;
    const orderId = String(req.params.id);

    const order = await getUserOrder(userId, orderId);

    return res.json({
      success: true,
      message: "Order details retrieved successfully.",
      order,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    if (code === "ORDER_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    console.error("Track order error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not retrieve order.",
    });
  }
});

// ============================================
// POST /api/orders/:id/cancel
// Cancel an order before preparation begins.
// ============================================

router.post("/:id/cancel", authenticate, async (req, res) => {
  try {
    const userId = res.locals.userId;
    const orderId = String(req.params.id);

    const order = await cancelUserOrder(userId, orderId);

    return res.json({
      success: true,
      message: "Order cancelled successfully.",
      order,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    if (code === "ORDER_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    if (code === "ORDER_CANNOT_BE_CANCELLED") {
      return res.status(400).json({
        success: false,
        message: "This order can no longer be cancelled.",
      });
    }

    if (code === "ORDER_STATUS_CHANGED") {
      return res.status(409).json({
        success: false,
        message: "Order status changed. Please try again.",
      });
    }

    console.error("Cancel order error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not cancel order.",
    });
  }
});

// ============================================
// POST /api/orders/:id/advance
// Advance the order lifecycle for simulation.
// ============================================

router.post("/:id/advance", authenticate, async (req, res) => {
  try {
    const userId = res.locals.userId;
    const orderId = String(req.params.id);

    // Verify order ownership before advancing its status.
    await getUserOrder(userId, orderId);

    const order = await advanceOrderLifecycle(orderId);

    return res.json({
      success: true,
      message: "Order lifecycle advanced successfully.",
      order,
    });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";

    if (code === "ORDER_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    if (code === "ORDER_STATUS_CHANGED") {
      return res.status(409).json({
        success: false,
        message: "Order status changed. Please try again.",
      });
    }

    // Correctly reject cancelled or delivered orders.
    if (code === "ORDER_NOT_ADVANCEABLE") {
      return res.status(400).json({
        success: false,
        message: "Cancelled or delivered orders cannot be advanced.",
      });
    }

    console.error("Order simulator error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not advance order status.",
    });
  }
});

export default router;
