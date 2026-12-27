
import { Router } from "express";
import { z } from "zod";
import { signup, login } from "./auth.service.js";

const router = Router();

const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().optional(),
  city: z.string().min(2),
  diet: z.enum(["VEG", "NONVEG", "JAIN", "EGGETARIAN"]),
  allergens: z.array(z.string()).default([]),
  defaultBudget: z.number().int().positive().default(500),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// POST /api/auth/signup
router.post("/signup", async (req, res) => {
  try {
    const input = signupSchema.parse(req.body);
    const result = await signup(input);

    res.status(201).json({
      success: true,
      message: "Account created successfully.",
      ...result,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: "Invalid signup details.",
        errors: error.issues,
      });
    }

    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    res.status(400).json({
      success: false,
      message: error.message || "Signup failed.",
    });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const input = loginSchema.parse(req.body);
    const result = await login(input);

    res.status(200).json({
      success: true,
      message: "Login successful.",
      ...result,
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        message: "Invalid login details.",
        errors: error.issues,
      });
    }

    res.status(401).json({
      success: false,
      message: error.message || "Login failed.",
    });
  }
});

export default router;
