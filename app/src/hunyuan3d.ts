/**
 * AI 3D Mesh Generation — Hunyuan3D-2 + Shap-E
 * 
 * Uses @gradio/client to communicate with HuggingFace Spaces.
 * 
 * Fallback chain:
 * 1. Hunyuan3D-2 (HuggingFace Gradio) — high quality mesh (sleeping/GPU dependent)
 * 2. Shap-E via hysts/shap-e Space — confirmed working, returns GLB
 * 3. Gemini JSON primitives — final fallback (handled in App.tsx)
 */

import { Client } from '@gradio/client';

export type GenerationStatus = {
  stage: 'connecting' | 'queued' | 'generating' | 'downloading' | 'processing' | 'done' | 'error' | 'fallback';
  message: string;
  progress?: number; // 0-100
};

export type MeshResult = {
  glbData: ArrayBuffer | null;
  source: 'hunyuan3d' | 'shap-e' | 'gemini-fallback';
  error?: string;
};

// ---- Hunyuan3D-2 Spaces (GPU, may be sleeping) ----
const HUNYUAN_SPACES = [
  'tencent/Hunyuan3D-2mini-Turbo',
  'tencent/Hunyuan3D-2mv',
  'tencent/Hunyuan3D-2',
];

/**
 * Try generating with Hunyuan3D-2 via @gradio/client
 */
async function generateWithHunyuan3D(
  prompt: string,
  onStatus?: (status: GenerationStatus) => void
): Promise<ArrayBuffer> {
  for (const space of HUNYUAN_SPACES) {
    try {
      onStatus?.({ stage: 'connecting', message: `Connecting to ${space}...` });
      
      // Connect with a timeout — spaces may be sleeping
      const client = await Promise.race([
        Client.connect(space),
        new Promise<never>((_, reject) => 
          setTimeout(() => reject(new Error('Connection timeout')), 15000)
        ),
      ]);
      
      onStatus?.({ stage: 'generating', message: `Generating 3D mesh on ${space}...`, progress: 20 });
      
      // Try to find the right endpoint
      const api = await client.view_api();
      const endpoints = Object.keys(api.named_endpoints || {});
      
      // Look for a text-to-3d or generation endpoint
      const textEndpoint = endpoints.find(ep => 
        ep.includes('text') || ep.includes('generate') || ep.includes('run')
      ) || endpoints[0];
      
      if (!textEndpoint) throw new Error('No suitable endpoint found');
      
      onStatus?.({ stage: 'generating', message: `Running generation on ${textEndpoint}...`, progress: 40 });
      
      const result = await Promise.race([
        client.predict(textEndpoint, [prompt]),
        new Promise<never>((_, reject) => 
          setTimeout(() => reject(new Error('Generation timeout (90s)')), 90000)
        ),
      ]);
      
      // Extract the GLB file from the result
      if (result.data && Array.isArray(result.data)) {
        for (const item of result.data) {
          if (item && typeof item === 'object') {
            // Gradio file response — has url or path
            const fileUrl = item.url || (item.path ? `https://${space.replace('/', '-')}.hf.space/gradio_api/file=${item.path}` : null);
            if (fileUrl) {
              onStatus?.({ stage: 'downloading', message: 'Downloading 3D mesh...', progress: 80 });
              const response = await fetch(fileUrl);
              if (response.ok) {
                return await response.arrayBuffer();
              }
            }
          }
        }
      }
      
      throw new Error('No GLB file in response');
    } catch (err: any) {
      console.warn(`${space} failed:`, err.message);
      continue;
    }
  }
  
  throw new Error('All Hunyuan3D spaces unavailable');
}

/**
 * Generate with Shap-E via hysts/shap-e Space (CONFIRMED WORKING)
 * Returns a GLB file
 */
async function generateWithShapE(
  prompt: string,
  onStatus?: (status: GenerationStatus) => void
): Promise<ArrayBuffer> {
  onStatus?.({ stage: 'connecting', message: 'Connecting to Shap-E...' });
  
  const client = await Promise.race([
    Client.connect("hysts/shap-e"),
    new Promise<never>((_, reject) => 
      setTimeout(() => reject(new Error('Shap-E connection timeout')), 20000)
    ),
  ]);
  
  onStatus?.({ stage: 'generating', message: 'Generating 3D model with Shap-E...', progress: 30 });
  
  // Parameters: prompt, seed, guidance_scale, num_inference_steps
  const result = await Promise.race([
    client.predict("/text-to-3d", [
      prompt,     // text prompt
      42,         // seed
      15,         // guidance_scale
      64,         // num_inference_steps
    ]),
    new Promise<never>((_, reject) => 
      setTimeout(() => reject(new Error('Shap-E generation timeout (120s)')), 120000)
    ),
  ]);
  
  onStatus?.({ stage: 'downloading', message: 'Downloading generated mesh...', progress: 80 });
  
  // The result contains a file object with url
  if (result.data && Array.isArray(result.data)) {
    for (const item of result.data) {
      if (item && typeof item === 'object' && (item.url || item.path)) {
        const fileUrl = item.url || `https://hysts-shap-e.hf.space/gradio_api/file=${item.path}`;
        const response = await fetch(fileUrl);
        if (response.ok) {
          const buffer = await response.arrayBuffer();
          if (buffer.byteLength > 100) { // Sanity check
            return buffer;
          }
        }
      }
    }
  }
  
  throw new Error('No GLB file in Shap-E response');
}

/**
 * Main entry point: Generate a 3D mesh from text
 * Fallback chain: Hunyuan3D-2 → Shap-E → signals Gemini fallback
 */
export async function generateMesh(
  prompt: string,
  onStatus?: (status: GenerationStatus) => void,
): Promise<MeshResult> {
  // Attempt 1: Hunyuan3D-2
  try {
    onStatus?.({ stage: 'connecting', message: 'Trying Hunyuan3D-2 (best quality)...' });
    const glbData = await generateWithHunyuan3D(prompt, onStatus);
    onStatus?.({ stage: 'done', message: 'Mesh generated with Hunyuan3D-2!' });
    return { glbData, source: 'hunyuan3d' };
  } catch (err: any) {
    console.warn('Hunyuan3D-2 failed:', err.message);
    onStatus?.({ stage: 'fallback', message: `Hunyuan3D unavailable (${err.message}), trying Shap-E...` });
  }

  // Attempt 2: Shap-E (confirmed working)
  try {
    const glbData = await generateWithShapE(prompt, onStatus);
    onStatus?.({ stage: 'done', message: 'Mesh generated with Shap-E!' });
    return { glbData, source: 'shap-e' };
  } catch (err: any) {
    console.warn('Shap-E failed:', err.message);
    onStatus?.({ stage: 'fallback', message: `Shap-E failed (${err.message}), falling back to Gemini...` });
  }

  // Signal Gemini fallback
  onStatus?.({ stage: 'fallback', message: 'Using Gemini to generate with primitives...' });
  return { glbData: null, source: 'gemini-fallback' };
}

/**
 * Generate a 3D mesh from an image (Hunyuan3D-2 only, fallback to Gemini)
 */
export async function generateMeshFromImage(
  _imageBase64: string,
  onStatus?: (status: GenerationStatus) => void
): Promise<MeshResult> {
  // Image-to-3D requires Hunyuan3D which is typically sleeping
  // For now, signal fallback to Gemini sketch-to-3D which already works
  onStatus?.({ stage: 'fallback', message: 'Image-to-3D falling back to Gemini sketch analysis...' });
  return { glbData: null, source: 'gemini-fallback', error: 'Image-to-3D requires Hunyuan3D GPU space' };
}
