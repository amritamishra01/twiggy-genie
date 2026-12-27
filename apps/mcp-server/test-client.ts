import process from "node:process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";


const token = process.env.TWIGGY_TEST_TOKEN;

if (!token) {
  throw new Error("TWIGGY_TEST_TOKEN environment variable is missing.");
}

const client = new Client({
  name: "twiggy-genie-order-lifecycle-test",
  version: "1.0.0",
});

const transport = new StreamableHTTPClientTransport(
  new URL("http://localhost:5001/mcp"),
  {
    requestInit: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  }
);

function parseToolResult(result: any): any {
  const textContent = result.content?.find(
    (item: any) => item.type === "text"
  )?.text;

  if (!textContent) {
    throw new Error("MCP tool returned no text response.");
  }

  try {
    return JSON.parse(textContent);
  } catch {
    throw new Error(textContent);
  }
}

async function main() {
  try {
    await client.connect(transport);

    console.log("\n====================================");
    console.log("TWIGGY GENIE ORDER LIFECYCLE TEST");
    console.log("====================================");

    // Test 1: Generate a fresh order preview
    console.log("\nTEST 1: PREVIEW ORDER");

    const previewResult = await client.callTool({
      name: "preview_order",
      arguments: {},
    });

    const preview = parseToolResult(previewResult);

    if (previewResult.isError || !preview.success) {
      throw new Error("Order preview failed.");
    }

    console.log("Preview generated.");
    console.log("Order total:", preview.total);
    console.log("Confirmation ID:", preview.confirmationId);

    if (preview.requiresAdditionalConfirmation) {
      throw new Error(
        "This test expects an order below ₹2,000. Stopping safely."
      );
    }

    // Test 2: Place the test order
    console.log("\nTEST 2: PLACE CONFIRMED TEST ORDER");

    const placeResult = await client.callTool({
      name: "place_order",
      arguments: {
        confirmationId: preview.confirmationId,
        userConfirmed: true,
        highValueConfirmed: false,
      },
    });

    const placed = parseToolResult(placeResult);

    if (placeResult.isError || !placed.success) {
      throw new Error("Test order placement failed.");
    }

    const orderId = placed.order?.id ?? placed.id;

    if (!orderId) {
      throw new Error(
        "Order was placed but the response did not contain an order ID."
      );
    }

    console.log("Test order placed successfully.");
    console.log("Order ID:", orderId);
    console.log("Order status:", placed.order?.status ?? placed.status);

    // Test 3: Track order
    console.log("\nTEST 3: TRACK ORDER");

    const trackResult = await client.callTool({
      name: "track_order",
      arguments: {
        orderId,
      },
    });

    const tracked = parseToolResult(trackResult);

    if (trackResult.isError || !tracked.success) {
      throw new Error("Order tracking failed.");
    }

    console.log("Order tracking successful.");
    console.dir(tracked, { depth: null });

    // Test 4: Cancel order
    console.log("\nTEST 4: CANCEL ORDER");

    const cancelResult = await client.callTool({
      name: "cancel_order",
      arguments: {
        orderId,
      },
    });

    const cancelled = parseToolResult(cancelResult);

    if (cancelResult.isError || !cancelled.success) {
      throw new Error("Order cancellation failed.");
    }

    console.log("Order cancellation successful.");
    console.dir(cancelled, { depth: null });

    // Test 5: Verify final order status
    console.log("\nTEST 5: VERIFY FINAL ORDER STATUS");

    const finalResult = await client.callTool({
      name: "track_order",
      arguments: {
        orderId,
      },
    });

    const finalData = parseToolResult(finalResult);

    if (finalResult.isError || !finalData.success) {
      throw new Error("Final order verification failed.");
    }

    console.log("Final order status:");
    console.log(
      finalData.order?.status ?? finalData.status
    );

    console.log("\n====================================");
    console.log("ORDER LIFECYCLE TEST COMPLETED");
    console.log("====================================");
  } catch (error) {
    console.error("\nOrder lifecycle test failed:", error);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

main();
