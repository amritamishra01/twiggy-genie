
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import authRoutes from "./modules/auth/auth.routes.js";
import evalRoutes from "./modules/auth/eval.routes.js";
import usersRoutes from "./modules/users/users.routes.js";
import restaurantsRoutes from "./modules/restaurants/restaurants.routes.js";
import menusRoutes from "./modules/menus/menus.routes.js";
import cartsRoutes from "./modules/carts/carts.routes.js";
import ordersRoutes from "./modules/orders/orders.routes.js";
import agentRoutes from "./modules/agent/agent.routes.js";

// Load environment variables from the project root .env file
const currentDir = dirname(fileURLToPath(import.meta.url));

dotenv.config({
  path: resolve(currentDir, "../../../.env"),
});

const app = express();

const PORT = Number(process.env.PORT ?? 5000);

// Middleware
const allowedOrigins = (process.env.FRONTEND_URL ?? "http://localhost:3000").split(",").map((origin) => origin.trim()).filter(Boolean);

app.use(cors({ origin: (origin, callback) => { if (!origin || allowedOrigins.includes(origin)) { return callback(null, true); } return callback(new Error("Origin not allowed by CORS")); }, credentials: true }));
app.use(express.json());

// Root route
app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "Welcome to Twiggy Commerce API",
    application: "Twiggy Genie",
    version: "1.0.0",
  });
});

// Health check
app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    status: "healthy",
    service: "Twiggy Commerce API",
    timestamp: new Date().toISOString(),
  });
});

// Authentication routes
app.use("/api/auth", authRoutes);

// Evaluation token route
app.use("/api/eval", evalRoutes);

// User profile routes
app.use("/api/users", usersRoutes);

// Restaurant routes
app.use("/api/restaurants", restaurantsRoutes);

// Menu routes
app.use("/api", menusRoutes);

// Cart routes
app.use("/api/cart", cartsRoutes);

// Order routes
app.use("/api/orders", ordersRoutes);

// Gemini AI agent routes
app.use("/api/agent", agentRoutes);

// Start server
app.listen(PORT, () => {
  console.log("-----------------------------------");
  console.log("  TWIGGY COMMERCE API");
  console.log("-----------------------------------");
  console.log(`Server running on port ${PORT}`);
  console.log(`Local URL: http://localhost:${PORT}`);
  console.log(`Health: http://localhost:${PORT}/health`);
  console.log(`Signup: http://localhost:${PORT}/api/auth/signup`);
  console.log(`Login: http://localhost:${PORT}/api/auth/login`);
  console.log(`Eval: http://localhost:${PORT}/api/eval/token`);
  console.log(`Profile: http://localhost:${PORT}/api/users/me`);
  console.log(`Restaurants: http://localhost:${PORT}/api/restaurants`);
  console.log("-----------------------------------");
});
