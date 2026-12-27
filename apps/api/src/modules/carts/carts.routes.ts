
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/database.js";
import { authenticate } from "../../middleware/auth.middleware.js";

const router = Router();

const addItemSchema = z.object({
  dishId: z.string().min(1),
  quantity: z.number().int().min(1).max(20).default(1),
});

// GET /api/cart
router.get("/", authenticate, async (_req, res) => {
  try {
    const userId = res.locals.userId;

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
                restaurant: {
                  select: {
                    id: true,
                    name: true,
                    isOpen: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!cart) {
      return res.json({
        success: true,
        cart: null,
        items: [],
        total: 0,
      });
    }

    const total = cart.items.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0
    );

    return res.json({
      success: true,
      cart,
      items: cart.items,
      total,
    });
  } catch (error) {
    console.error("View cart error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not retrieve cart.",
    });
  }
});

// POST /api/cart/items
router.post("/items", authenticate, async (req, res) => {
  try {
    const input = addItemSchema.parse(req.body);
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

    const dish = await prisma.dish.findUnique({
      where: { id: input.dishId },
      include: {
        restaurant: true,
      },
    });

    if (!dish) {
      return res.status(404).json({
        success: false,
        message: "Dish not found.",
      });
    }

    if (!dish.restaurant.isOpen) {
      return res.status(400).json({
        success: false,
        message: "This restaurant is currently closed.",
      });
    }

    // Dietary restriction checks
    if (user.diet === "VEG" && dish.vegType !== "VEG") {
      return res.status(400).json({
        success: false,
        message: "This dish does not match your vegetarian diet.",
      });
    }

    if (
      user.diet === "JAIN" &&
      (dish.vegType !== "VEG" || !dish.jainFriendly)
    ) {
      return res.status(400).json({
        success: false,
        message: "This dish is not suitable for your Jain diet.",
      });
    }

    if (
      user.diet === "EGGETARIAN" &&
      dish.vegType === "NONVEG"
    ) {
      return res.status(400).json({
        success: false,
        message: "This dish does not match your eggetarian diet.",
      });
    }

    // NONVEG users can also order vegetarian or egg dishes.

    // Allergen check
    const userAllergens = user.allergens.map((item) =>
      item.trim().toLowerCase()
    );

    const dishAllergens = dish.allergens.map((item) =>
      item.trim().toLowerCase()
    );

    const matchingAllergens = dishAllergens.filter((allergen) =>
      userAllergens.includes(allergen)
    );

    if (matchingAllergens.length > 0) {
      return res.status(400).json({
        success: false,
        message: "This dish contains allergens in your profile.",
        blockedAllergens: [...new Set(matchingAllergens)],
      });
    }

    // Get or create the user's active cart
    let cart = await prisma.cart.findFirst({
      where: {
        userId,
        status: "ACTIVE",
      },
    });

    if (!cart) {
      cart = await prisma.cart.create({
        data: {
          userId,
          status: "ACTIVE",
        },
      });
    }

    // A cart can contain dishes from only one restaurant.
    const existingItems = await prisma.cartItem.findMany({
      where: {
        cartId: cart.id,
      },
      include: {
        dish: true,
      },
    });

    if (
      existingItems.length > 0 &&
      existingItems.some(
        (item) => item.dish.restaurantId !== dish.restaurantId
      )
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Your cart already contains items from another restaurant. Clear your cart before switching restaurants.",
      });
    }

    const existingItem = await prisma.cartItem.findFirst({
      where: {
        cartId: cart.id,
        dishId: dish.id,
      },
    });

    const newQuantity =
      (existingItem?.quantity ?? 0) + input.quantity;

    if (newQuantity > 20) {
      return res.status(400).json({
        success: false,
        message: "Maximum quantity allowed for one dish is 20.",
      });
    }

    // Invalidate outstanding confirmations before changing the cart.
    await prisma.$transaction(async (tx) => {
      await tx.orderConfirmation.updateMany({
        where: {
          cartId: cart.id,
          consumedAt: null,
        },
        data: {
          consumedAt: new Date(),
        },
      });

      if (existingItem) {
        await tx.cartItem.update({
          where: {
            id: existingItem.id,
          },
          data: {
            quantity: newQuantity,
            // Preserve the original unit price.
          },
        });
      } else {
        await tx.cartItem.create({
          data: {
            cartId: cart.id,
            dishId: dish.id,
            quantity: input.quantity,
            unitPrice: dish.price,
          },
        });
      }
    });

    const updatedItem = await prisma.cartItem.findUnique({
      where: {
        cartId_dishId: {
          cartId: cart.id,
          dishId: dish.id,
        },
      },
    });

    return res.status(201).json({
      success: true,
      message: "Dish added to cart.",
      item: updatedItem,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: "Invalid cart item details.",
        errors: error.issues,
      });
    }

    console.error("Add to cart error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not add dish to cart.",
    });
  }
});

// DELETE /api/cart/items/:dishId
router.delete("/items/:dishId", authenticate, async (req, res) => {
  try {
    const userId = res.locals.userId;
    const dishId = String(req.params.dishId);

    const cart = await prisma.cart.findFirst({
      where: {
        userId,
        status: "ACTIVE",
      },
    });

    if (!cart) {
      return res.status(404).json({
        success: false,
        message: "Active cart not found.",
      });
    }

    const item = await prisma.cartItem.findFirst({
      where: {
        cartId: cart.id,
        dishId,
      },
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Dish not found in your cart.",
      });
    }

    await prisma.$transaction(async (tx) => {
      // Invalidate outstanding confirmations before removal.
      await tx.orderConfirmation.updateMany({
        where: {
          cartId: cart.id,
          consumedAt: null,
        },
        data: {
          consumedAt: new Date(),
        },
      });

      await tx.cartItem.delete({
        where: {
          id: item.id,
        },
      });
    });

    return res.json({
      success: true,
      message: "Dish removed from cart.",
    });
  } catch (error) {
    console.error("Remove cart item error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not remove dish from cart.",
    });
  }
});

export default router;
