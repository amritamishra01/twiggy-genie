
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const prisma = new PrismaClient();

const restaurantsPath = fileURLToPath(
  new URL("../../../dataset/restaurants.json", import.meta.url)
);

const dishesPath = fileURLToPath(
  new URL("../../../dataset/dishes.json", import.meta.url)
);

async function main() {
  console.log("Starting Twiggy Genie dataset import...");

  const restaurants = JSON.parse(
    readFileSync(restaurantsPath, "utf-8")
  );

  const dishes = JSON.parse(
    readFileSync(dishesPath, "utf-8")
  );

  console.log(`Found ${restaurants.length} restaurants.`);
  console.log(`Found ${dishes.length} dishes.`);

  await prisma.restaurant.createMany({
    data: restaurants.map((restaurant: any) => ({
      id: restaurant.id,
      name: restaurant.name,
      city: restaurant.city,
      cuisine: restaurant.cuisine,
      description: restaurant.description,
      latitude: restaurant.lat,
      longitude: restaurant.lng,
      rating: restaurant.rating,
      openHours: restaurant.open_hours,
      isOpen: restaurant.is_open,
      priceBand: restaurant.price_band,
    })),
    skipDuplicates: true,
  });

  console.log("Restaurants imported successfully.");

  await prisma.dish.createMany({
    data: dishes.map((dish: any) => ({
      id: dish.id,
      restaurantId: dish.restaurant_id,
      name: dish.name,
      vegType: dish.veg_type.toUpperCase(),
      jainFriendly: dish.jain_friendly,
      spiceLevel: dish.spice_level,
      allergens: dish.allergens,
      price: dish.price,
      prepMinutes: dish.prep_minutes,
      rating: dish.rating,
    })),
    skipDuplicates: true,
  });

  console.log("Dishes imported successfully.");

  const restaurantCount = await prisma.restaurant.count();
  const dishCount = await prisma.dish.count();

  console.log("--------------------------------");
  console.log("TWIGGY GENIE DATASET IMPORT");
  console.log("--------------------------------");
  console.log(`Restaurants: ${restaurantCount}`);
  console.log(`Dishes: ${dishCount}`);
  console.log("Dataset import completed.");
}

main()
  .catch((error) => {
    console.error("Dataset import failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
