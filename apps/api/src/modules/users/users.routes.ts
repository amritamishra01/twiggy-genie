
import { Router } from "express";
import { z } from "zod";
import { Diet } from "@prisma/client";
import { prisma } from "../../config/database.js";
import { authenticate } from "../../middleware/auth.middleware.js";

const router = Router();

// GET /api/users/me
// Get the authenticated user's profile
router.get("/me", authenticate, async (_req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: res.locals.userId },
      select: {
        id: true,
        email: true,
        name: true,
        city: true,
        address: true,
        latitude: true,
        longitude: true,
        diet: true,
        allergens: true,
        defaultBudget: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("Profile fetch error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not fetch user profile.",
    });
  }
});

// PATCH /api/users/me
// Update the authenticated user's profile
const updateProfileSchema = z.object({
  name: z.string().min(2).optional(),
  city: z.string().min(2).optional(),
  address: z.string().min(5).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  diet: z.nativeEnum(Diet).optional(),
  allergens: z.array(z.string()).optional(),
  defaultBudget: z.number().int().positive().optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: "At least one profile field must be provided.",
});

router.patch("/me", authenticate, async (req, res) => {
  try {
    const input = updateProfileSchema.parse(req.body);

    const user = await prisma.user.update({
      where: { id: res.locals.userId },
      data: input,
      select: {
        id: true,
        email: true,
        name: true,
        city: true,
        address: true,
        latitude: true,
        longitude: true,
        diet: true,
        allergens: true,
        defaultBudget: true,
      },
    });

    return res.json({
      success: true,
      message: "Profile updated successfully.",
      user,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: "Invalid profile details.",
        errors: error.issues,
      });
    }

    console.error("Profile update error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not update user profile.",
    });
  }
});

export default router;
