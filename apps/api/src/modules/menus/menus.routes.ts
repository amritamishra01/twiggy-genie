
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/database.js";
import { authenticate } from "../../middleware/auth.middleware.js";

const router = Router();

const menuQuerySchema = z.object({
  vegType: z.enum(["veg", "egg", "nonveg"]).optional(),
  jainFriendly: z.enum(["true", "false"]).optional(),
  maxPrice: z.coerce.number().positive().optional(),
  maxPrepMinutes: z.coerce.number().int().positive().optional(),
});

// GET /api/restaurants/:id/menu
router.get("/restaurants/:id/menu", authenticate, async (req, res) => {
  try {
    const restaurantId = String(req.params.id);
    const userId = res.locals.userId as string;
    const filters = menuQuerySchema.parse(req.query);

    // Get the authenticated user's dietary profile.
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        diet: true,
        allergens: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User profile not found.",
      });
    }

    // Check whether the restaurant exists.
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: {
        id: true,
        name: true,
        city: true,
        cuisine: true,
        isOpen: true,
      },
    });

    if (!restaurant) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found.",
      });
    }

    // Apply the user's dietary restrictions.
    let allowedVegTypes: ("VEG" | "EGG" | "NONVEG")[];

    switch (user.diet) {
      case "VEG":
      case "JAIN":
        allowedVegTypes = ["VEG"];
        break;

      case "EGGETARIAN":
        allowedVegTypes = ["VEG", "EGG"];
        break;

      case "NONVEG":
        allowedVegTypes = ["VEG", "EGG", "NONVEG"];
        break;

      default:
        return res.status(400).json({
          success: false,
          message: "Unsupported dietary preference.",
        });
    }

    // Apply optional menu filters without weakening profile restrictions.
    if (filters.vegType) {
      const requestedType = filters.vegType.toUpperCase() as
        | "VEG"
        | "EGG"
        | "NONVEG";

      allowedVegTypes = allowedVegTypes.includes(requestedType)
        ? [requestedType]
        : [];
    }

    const dishes = allowedVegTypes.length === 0
      ? []
      : await prisma.dish.findMany({
          where: {
            restaurantId,

            vegType: {
              in: allowedVegTypes,
            },

            ...(user.diet === "JAIN" || filters.jainFriendly === "true"
              ? { jainFriendly: true }
              : filters.jainFriendly === "false"
                ? { jainFriendly: false }
                : {}),

            // Exclude dishes containing any of the user's allergens.
            ...(user.allergens.length > 0
              ? {
                  NOT: {
                    allergens: {
                      hasSome: user.allergens,
                    },
                  },
                }
              : {}),

            ...(filters.maxPrice
              ? { price: { lte: filters.maxPrice } }
              : {}),

            ...(filters.maxPrepMinutes
              ? { prepMinutes: { lte: filters.maxPrepMinutes } }
              : {}),
          },
          orderBy: [
            { rating: "desc" },
            { name: "asc" },
          ],
        });

    return res.json({
      success: true,
      restaurant,
      profileFilters: {
        diet: user.diet,
        allergensApplied: user.allergens,
      },
      count: dishes.length,
      dishes,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: "Invalid menu filters.",
        errors: error.issues,
      });
    }

    console.error("Menu retrieval error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not retrieve restaurant menu.",
    });
  }
});

export default router;
