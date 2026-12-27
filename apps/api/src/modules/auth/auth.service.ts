
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../../config/database.js";
import { Diet } from "@prisma/client";

// JWT secret configuration
const JWT_SECRET: string = process.env.JWT_SECRET ?? "";

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is missing from environment variables.");
}

// Signup input
interface SignupInput {
  email: string;
  password: string;
  name?: string;
  city: string;
  diet: Diet;
  allergens?: string[];
  defaultBudget?: number;
}

// Login input
interface LoginInput {
  email: string;
  password: string;
}

// User signup
export async function signup(input: SignupInput) {
  const existingUser = await prisma.user.findUnique({
    where: {
      email: input.email.toLowerCase(),
    },
  });

  if (existingUser) {
    throw new Error("An account with this email already exists.");
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  const user = await prisma.user.create({
    data: {
      email: input.email.toLowerCase(),
      passwordHash,
      name: input.name,
      city: input.city,
      diet: input.diet,
      allergens: input.allergens ?? [],
      defaultBudget: input.defaultBudget ?? 500,
    },
    select: {
      id: true,
      email: true,
      name: true,
      city: true,
      diet: true,
      allergens: true,
      defaultBudget: true,
    },
  });

  const token = jwt.sign(
    { userId: user.id },
    JWT_SECRET,
    { expiresIn: "7d" }
  );

  return { user, token };
}

// User login
export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: {
      email: input.email.toLowerCase(),
    },
  });

  if (!user?.passwordHash) {
    throw new Error("Invalid email or password.");
  }

  const passwordMatches = await bcrypt.compare(
    input.password,
    user.passwordHash
  );

  if (!passwordMatches) {
    throw new Error("Invalid email or password.");
  }

  const token = jwt.sign(
    { userId: user.id },
    JWT_SECRET,
    { expiresIn: "7d" }
  );

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      city: user.city,
      diet: user.diet,
      allergens: user.allergens,
      defaultBudget: user.defaultBudget,
    },
    token,
  };
}
