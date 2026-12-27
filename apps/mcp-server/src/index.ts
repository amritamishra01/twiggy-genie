
import "dotenv/config";
import express from "express";
import cors from "cors";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const app = express();

app.use(express.json());
app.use(cors());

const PORT = Number(process.env.PORT || process.env.MCP_PORT || 5001);

const API_BASE_URL = (
  process.env.API_BASE_URL || "http://localhost:5000"
).replace(/\/$/, "");

type JsonObject = Record<string, unknown>;

// Extract bearer token from request
function getBearerToken(req: express.Request): string | null {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return null;
  }

  const token = authorization.slice(7).trim();

  return token.length > 0 ? token : null;
}

// Communicate with Twiggy Commerce API
async function apiRequest(
  token: string,
  path: string,
  method = "GET",
  body?: JsonObject
): Promise<unknown> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const responseText = await response.text();

  let data: unknown;

  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    data = { message: responseText };
  }

  if (!response.ok) {
    throw new Error(
      `Commerce API returned HTTP ${response.status}: ${JSON.stringify(data)}`
    );
  }

  return data;
}

// Validate bearer token using Commerce API
async function validateBearerToken(token: string): Promise<boolean> {
  try {
    await apiRequest(token, "/api/users/me");
    return true;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "";

    if (
      message.includes("HTTP 401") ||
      message.includes("HTTP 403")
    ) {
      return false;
    }

    console.error("Token validation service error:", message);

    throw new Error("AUTH_SERVICE_UNAVAILABLE");
  }
}

// Format successful MCP tool response
function toolResult(data: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

// Format MCP tool errors
function toolError(error: unknown) {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Unknown tool error";

  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: message,
      },
    ],
  };
}

// Register all eight MCP tools
function registerTools(server: McpServer, token: string) {

  // 1. Search restaurants
  server.registerTool(
    "search_restaurants",
    {
      description:
        "Search restaurants by exact or partial restaurant name, city, cuisine, rating, price and availability. When the user names a specific restaurant, use restaurantName and city. Do not guess cuisine from the restaurant name. If no restaurant name is provided, search using the requested filters.",
      inputSchema: {
        restaurantName: z.string().trim().min(1).optional(),
        city: z.string().optional(),
        cuisine: z.string().optional(),
        minRating: z.number().min(0).max(5).optional(),
        maxPriceBand: z.number().int().min(1).max(4).optional(),
        isOpen: z.boolean().optional(),
        vegetarian: z.boolean().optional(),
      },
    },
    async (args) => {
      try {
        const params = new URLSearchParams();

        if (args.restaurantName) {
          params.set("restaurantName", args.restaurantName);
        }

        if (args.city) params.set("city", args.city);
        if (args.cuisine) params.set("cuisine", args.cuisine);

        if (args.minRating !== undefined) {
          params.set("minRating", String(args.minRating));
        }

        if (args.maxPriceBand !== undefined) {
          params.set("maxPriceBand", String(args.maxPriceBand));
        }

        if (args.isOpen !== undefined) {
          params.set("isOpen", String(args.isOpen));
        }

        if (args.vegetarian !== undefined) {
          params.set("vegetarian", String(args.vegetarian));
        }

        const query = params.toString();

        const data = await apiRequest(
          token,
          `/api/restaurants${query ? `?${query}` : ""}`
        );

        return toolResult(data);
      } catch (error) {
        return toolError(error);
      }
    }
  );

  // 2. Get restaurant menu
  server.registerTool(
    "get_menu",
    {
      description:
        "Get dishes and menu information for a restaurant using its restaurant ID. Menu results are filtered using the authenticated user's dietary preferences and allergens.",
      inputSchema: {
        restaurantId: z.string().min(1),
        vegType: z.enum(["veg", "egg", "nonveg"]).optional(),
        jainFriendly: z.boolean().optional(),
        maxPrice: z.number().positive().optional(),
        maxPrepMinutes: z.number().int().positive().optional(),
      },
    },
    async (args) => {
      try {
        const params = new URLSearchParams();

        if (args.vegType) params.set("vegType", args.vegType);

        if (args.jainFriendly !== undefined) {
          params.set("jainFriendly", String(args.jainFriendly));
        }

        if (args.maxPrice !== undefined) {
          params.set("maxPrice", String(args.maxPrice));
        }

        if (args.maxPrepMinutes !== undefined) {
          params.set("maxPrepMinutes", String(args.maxPrepMinutes));
        }

        const query = params.toString();

        const data = await apiRequest(
          token,
          `/api/restaurants/${encodeURIComponent(args.restaurantId)}/menu${query ? `?${query}` : ""}`
        );

        return toolResult(data);
      } catch (error) {
        return toolError(error);
      }
    }
  );

  // 3. Add dish to cart
  server.registerTool(
    "add_to_cart",
    {
      description:
        "Add a dish to the authenticated user's cart. Dietary and allergen checks are enforced by the Commerce API.",
      inputSchema: {
        dishId: z.string().min(1),
        quantity: z.number().int().min(1).max(20).default(1),
      },
    },
    async (args) => {
      try {
        const data = await apiRequest(
          token,
          "/api/cart/items",
          "POST",
          {
            dishId: args.dishId,
            quantity: args.quantity,
          }
        );

        return toolResult(data);
      } catch (error) {
        return toolError(error);
      }
    }
  );

  // 4. View cart
  server.registerTool(
    "view_cart",
    {
      description:
        "View the authenticated user's active shopping cart.",
      inputSchema: {},
    },
    async () => {
      try {
        const data = await apiRequest(token, "/api/cart");

        return toolResult(data);
      } catch (error) {
        return toolError(error);
      }
    }
  );

  // 5. Preview order
  server.registerTool(
    "preview_order",
    {
      description:
        "Generate an order preview and a short-lived confirmation ID. Always show the total and obtain explicit user confirmation before placing an order.",
      inputSchema: {},
    },
    async () => {
      try {
        const data = await apiRequest(token, "/api/orders/preview");

        return toolResult(data);
      } catch (error) {
        return toolError(error);
      }
    }
  );

  // 6. Place order
  server.registerTool(
    "place_order",
    {
      description:
        "Place an order only after the user explicitly confirms the displayed order preview. Requires the valid confirmation ID returned by preview_order. Orders above Rs. 2,000 require additional explicit confirmation.",
      inputSchema: {
        confirmationId: z.string().uuid(),
        userConfirmed: z.boolean(),
        highValueConfirmed: z.boolean().optional(),
      },
    },
    async (args) => {
      try {
        if (args.userConfirmed !== true) {
          return toolError(
            "Order not placed. Explicit user confirmation is required."
          );
        }

        const data = await apiRequest(
          token,
          "/api/orders/place",
          "POST",
          {
            confirmationId: args.confirmationId,
            highValueConfirmed: args.highValueConfirmed === true,
          }
        );

        return toolResult(data);
      } catch (error) {
        return toolError(error);
      }
    }
  );

  // 7. Track order
  server.registerTool(
    "track_order",
    {
      description:
        "Track an order belonging to the authenticated user using its order ID.",
      inputSchema: {
        orderId: z.string().uuid(),
      },
    },
    async (args) => {
      try {
        const data = await apiRequest(
          token,
          `/api/orders/${encodeURIComponent(args.orderId)}`
        );

        return toolResult(data);
      } catch (error) {
        return toolError(error);
      }
    }
  );

  // 8. Cancel order
  server.registerTool(
    "cancel_order",
    {
      description:
        "Cancel an authenticated user's order if its current status allows cancellation.",
      inputSchema: {
        orderId: z.string().uuid(),
      },
    },
    async (args) => {
      try {
        const data = await apiRequest(
          token,
          `/api/orders/${encodeURIComponent(args.orderId)}/cancel`,
          "POST"
        );

        return toolResult(data);
      } catch (error) {
        return toolError(error);
      }
    }
  );
}

// Health endpoint
app.get("/health", (_req, res) => {
  res.json({
    success: true,
    service: "Twiggy Genie MCP Server",
    status: "running",
  });
});

// Stateless Streamable HTTP MCP endpoint
app.post("/mcp", async (req, res) => {
  const token = getBearerToken(req);

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Bearer token is required.",
    });
  }

  // Validate token before allowing MCP access
  try {
    const isValid = await validateBearerToken(token);

    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired bearer token.",
      });
    }
  } catch (error) {
    console.error("MCP authentication error:", error);

    return res.status(502).json({
      success: false,
      message: "Unable to validate authentication with Commerce API.",
    });
  }

  const server = new McpServer({
    name: "twiggy-genie",
    version: "1.0.0",
  });

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    registerTools(server, token);

    await server.connect(transport);

    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("MCP request error:", error);

    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: "MCP request failed.",
      });
    }

    await transport.close().catch(() => {});
    await server.close().catch(() => {});
  }
});

// Reject unsupported MCP HTTP methods
app.all("/mcp", (_req, res) => {
  res.setHeader("Allow", "POST");

  return res.status(405).json({
    success: false,
    message: "Only POST requests are supported at this MCP endpoint.",
  });
});

// Start MCP server
app.listen(PORT, () => {
  console.log("====================================");
  console.log("       TWIGGY GENIE MCP SERVER");
  console.log("====================================");
  console.log(`MCP endpoint: http://localhost:${PORT}/mcp`);
  console.log(`Health:      http://localhost:${PORT}/health`);
  console.log(`Commerce API: ${API_BASE_URL}`);
});
