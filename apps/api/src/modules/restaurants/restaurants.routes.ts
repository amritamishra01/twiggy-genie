
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/database.js";
import { authenticate } from "../../middleware/auth.middleware.js";

const router = Router();

const searchSchema = z.object({
  restaurantName: z.string().trim().min(1).optional(),
  city: z.string().trim().optional(),
  cuisine: z.string().trim().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  maxPriceBand: z.coerce.number().int().min(1).max(4).optional(),
  isOpen: z.enum(["true", "false"]).optional(),
  vegetarian: z.enum(["true", "false"]).optional(),
});

// Normalize common city-name variations to match dataset values.
function normalizeCity(city: string): string {
  const normalized = city.trim().toLowerCase();

  if (normalized === "bangalore" || normalized === "bengaluru") {
    return "Bengaluru";
  }

  return city.trim();
}

// GET /api/restaurants
router.get("/", authenticate, async (req, res) => {
  try {
    const filters = searchSchema.parse(req.query);

    // Retrieve the authenticated user's profile.
    const user = await prisma.user.findUnique({
      where: { id: res.locals.userId },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // Use the requested city or fall back to the saved profile city.
    const requestedCity = filters.city || user.city;
    const normalizedCity = normalizeCity(requestedCity);

    const restaurants = await prisma.restaurant.findMany({
      where: {
        // Search by exact or partial restaurant name.
        name: filters.restaurantName
          ? {
              contains: filters.restaurantName,
              mode: "insensitive",
            }
          : undefined,

        // Match the normalized city.
        city: {
          equals: normalizedCity,
          mode: "insensitive",
        },

        // Cuisine filter.
        cuisine: filters.cuisine
          ? {
              contains: filters.cuisine,
              mode: "insensitive",
            }
          : undefined,

        // Minimum restaurant rating.
        rating:
          filters.minRating !== undefined
            ? {
                gte: filters.minRating,
              }
            : undefined,

        // Maximum price band.
        priceBand:
          filters.maxPriceBand !== undefined
            ? {
                lte: filters.maxPriceBand,
              }
            : undefined,

        // Open or closed restaurants.
        isOpen:
          filters.isOpen !== undefined
            ? filters.isOpen === "true"
            : undefined,

        // Restaurants offering at least one vegetarian dish.
        dishes:
          filters.vegetarian === "true"
            ? {
                some: {
                  vegType: "VEG",
                },
              }
            : undefined,
      },

      orderBy: [
        { rating: "desc" },
        { name: "asc" },
      ],

      include: {
        _count: {
          select: {
            dishes: true,
          },
        },
      },
    });

    return res.json({
      success: true,
      count: restaurants.length,
      restaurants,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: "Invalid search filters.",
        errors: error.issues,
      });
    }

    console.error("Restaurant search error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not search restaurants.",
    });
  }
});

// GET /api/restaurants/:id
router.get("/:id", authenticate, async (req, res) => {
  try {
    const restaurantId = String(req.params.id);

    const restaurant = await prisma.restaurant.findUnique({
      where: {
        id: restaurantId,
      },
      include: {
        _count: {
          select: {
            dishes: true,
          },
        },
      },
    });

    if (!restaurant) {
      return res.status(404).json({
        success: false,
        message: "Restaurant not found.",
      });
    }

    return res.json({
      success: true,
      restaurant,
    });
  } catch (error) {
    console.error("Restaurant details error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not retrieve restaurant details.",
    });
  }
});

export default router;
