
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const restaurantCount = await prisma.restaurant.count();
  const dishCount = await prisma.dish.count();

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: "R001" },
  });

  const dish = await prisma.dish.findUnique({
    where: { id: "D0001" },
  });

  console.log("Restaurants:", restaurantCount);
  console.log("Dishes:", dishCount);
  console.log("First restaurant:", restaurant);
  console.log("First dish:", dish);
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
