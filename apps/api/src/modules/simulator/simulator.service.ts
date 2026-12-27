
import { prisma } from "../../config/database.js";

const ORDER_STATUS_FLOW = {
  PLACED: "ACCEPTED",
  ACCEPTED: "PREPARING",
  PREPARING: "OUT_FOR_DELIVERY",
  OUT_FOR_DELIVERY: "DELIVERED",
} as const;

type OrderStatus = keyof typeof ORDER_STATUS_FLOW;

// Advance an order to its next lifecycle status.
export async function advanceOrderLifecycle(orderId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
  });

  if (!order) {
    throw new Error("ORDER_NOT_FOUND");
  }

  // Terminal states must never advance.
  if (
    order.status === "CANCELLED" ||
    order.status === "DELIVERED"
  ) {
    throw new Error("ORDER_NOT_ADVANCEABLE");
  }

  const currentStatus = order.status as OrderStatus;
  const nextStatus = ORDER_STATUS_FLOW[currentStatus];

  if (!nextStatus) {
    throw new Error("ORDER_NOT_ADVANCEABLE");
  }

  // Conditional update prevents concurrent status changes.
  const result = await prisma.order.updateMany({
    where: {
      id: orderId,
      status: currentStatus,
    },
    data: {
      status: nextStatus,
    },
  });

  if (result.count !== 1) {
    throw new Error("ORDER_STATUS_CHANGED");
  }

  const updatedOrder = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: true,
    },
  });

  if (!updatedOrder) {
    throw new Error("ORDER_NOT_FOUND");
  }

  return updatedOrder;
}

// Cancel an order only if it belongs to the user
// and is still PLACED or ACCEPTED.
export async function cancelUserOrder(
  userId: string,
  orderId: string
) {
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      userId,
    },
  });

  if (!order) {
    throw new Error("ORDER_NOT_FOUND");
  }

  if (
    order.status !== "PLACED" &&
    order.status !== "ACCEPTED"
  ) {
    throw new Error("ORDER_CANNOT_BE_CANCELLED");
  }

  const result = await prisma.order.updateMany({
    where: {
      id: orderId,
      userId,
      status: order.status,
    },
    data: {
      status: "CANCELLED",
    },
  });

  if (result.count !== 1) {
    throw new Error("ORDER_STATUS_CHANGED");
  }

  const cancelledOrder = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: true,
    },
  });

  if (!cancelledOrder) {
    throw new Error("ORDER_NOT_FOUND");
  }

  return cancelledOrder;
}

// Retrieve an order only if it belongs to the authenticated user.
export async function getUserOrder(
  userId: string,
  orderId: string
) {
  const order = await prisma.order.findFirst({
    where: {
      id: orderId,
      userId,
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

  if (!order) {
    throw new Error("ORDER_NOT_FOUND");
  }

  return order;
}
