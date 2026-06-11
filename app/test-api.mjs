import { Client } from "@gradio/client";

async function testShapE() {
  try {
    console.log("Connecting to hysts/shap-e...");
    const client = await Client.connect("hysts/shap-e");
    console.log("Connected!");
    
    // First let's see the actual API
    const api = await client.view_api();
    console.log("Endpoints:", JSON.stringify(api.named_endpoints, null, 2).slice(0, 2000));
    
    console.log("\nCalling /text-to-3d with positional args...");
    const result = await client.predict("/text-to-3d", [
      "a simple wooden chair",  // prompt
      42,                        // seed  
      15,                        // guidance_scale
      64,                        // num_inference_steps
    ]);
    
    console.log("SUCCESS! Result keys:", Object.keys(result));
    console.log("Data type:", typeof result.data);
    if (Array.isArray(result.data)) {
      result.data.forEach((d, i) => {
        console.log(`  data[${i}]:`, typeof d, d?.path ? `path=${d.path}` : JSON.stringify(d).slice(0, 200));
      });
    }
  } catch (err) {
    console.error("Error:", err.message);
  }
}

testShapE();
