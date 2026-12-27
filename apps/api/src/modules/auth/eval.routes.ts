
import { Router } from "express";
import { z } from "zod";
import jwt from "jsonwebtoken";
import { Diet } from "@prisma/client";
import { prisma } from "../../config/database.js";

const router = Router();

const evalTokenSchema = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  allergens: z.array(z.string()).default([]),
  city: z.string().min(2),
  budget: z.number().int().positive().default(500),
});

const dietMapping: Record<string, Diet> = {
  veg: Diet.VEG,
  jain: Diet.JAIN,
  eggetarian: Diet.EGGETARIAN,
  nonveg: Diet.NONVEG,
};

// POST /api/eval/token
router.post("/token", async (req, res) => {
  try {
    const input = evalTokenSchema.parse(req.body);

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new Error("JWT_SECRET is not configured.");
    }

    // Create a fresh evaluation user for every request.
    const user = await prisma.user.create({
      data: {
        city: input.city,
        diet: dietMapping[input.diet],
        allergens: input.allergens,
        defaultBudget: input.budget,
      },
    });

    // Use the same userId claim as signup and login.
    const token = jwt.sign(
      { userId: user.id },
      secret,
      { expiresIn: "24h" }
    );

    return res.status(201).json({ token });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: "Invalid evaluation profile.",
        errors: error.issues,
      });
    }

    console.error("Evaluation token error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not create evaluation token.",
    });
  }
});

export default router;
