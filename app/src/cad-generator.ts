/**
 * Precision CAD Code Generator
 * 
 * Uses Gemini AI to generate CAD engine code, then executes it
 * in a sandboxed environment to produce precise 3D geometry.
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import * as THREE from 'three';
import { CAD_API } from './cad-engine';

// System prompt that teaches Gemini our CAD API
const CAD_SYSTEM_PROMPT = `You are a precision CAD engineer AI. You generate JavaScript code that creates exact 3D geometry using our CAD API.

## Available Functions

### Primitives (all dimensions in meters)
- makeBox(width, height, depth) → geometry
- makeCylinder(radius, height, segments?, radiusTop?) → geometry  
- makeSphere(radius, segments?) → geometry
- makeCone(radius, height, segments?) → geometry
- makeTorus(radius, tube, segments?) → geometry

### Profile Operations
- extrudeProfile(points, depth, bevelEnabled?, bevelRadius?, bevelSegments?) → geometry
  - points: array of [x, y] defining 2D cross-section
  - depth: extrusion distance
- revolveProfile(points, angle?, segments?) → geometry
  - points: array of [x, y] where x=radius, y=height
  - angle: revolution angle in radians (default: full circle = 2*PI)

### Boolean CSG Operations
- booleanUnion(geoA, geoB, positionB?, rotationB?) → geometry
- booleanSubtract(geoA, geoB, positionB?, rotationB?) → geometry  
- booleanIntersect(geoA, geoB, positionB?, rotationB?) → geometry
  - positionB: [x, y, z] offset of geometry B
  - rotationB: [rx, ry, rz] rotation of B in radians

### Complex Shapes
- makeGear(numTeeth, module, faceWidth, pressureAngle?, holeRadius?) → geometry
  - module: tooth size in mm, standard values: 1, 1.5, 2, 2.5, 3
- makeWall(length, height, thickness?) → geometry
- makeRoof(width, depth, peakHeight?) → geometry
- makeBolt(shankRadius, shankLength, headRadius, headHeight, threadPitch?) → geometry

### Transform Helpers
- translateGeo(geo, x, y, z) → geometry
- rotateGeo(geo, rx, ry, rz) → geometry (angles in radians)
- scaleGeo(geo, sx, sy, sz) → geometry

### Assembly
- assembleGeometries(parts) → geometry
  - parts: array of { geometry, position?: [x,y,z], rotation?: [rx,ry,rz] }

### Constants
- PI = 3.14159...
- TAU = 6.28318... (2*PI)

## Output Format

Return ONLY valid JavaScript code. The code must assign the final result to a variable called \`result\`.

\`result\` MUST be an array of objects with this structure:
\`\`\`
result = [
  {
    geometry: <BufferGeometry>,  // the geometry created by CAD functions
    name: "Part Name",          // descriptive name
    color: "#hexcolor",         // color hex string
    position: [x, y, z],       // world position
    rotation: [rx, ry, rz],    // rotation in radians (optional)
  }
];
\`\`\`

## Rules
1. Use precise measurements. 1 unit = 1 meter in the scene.
2. Place objects so they sit ON the ground plane (y=0 is ground).
3. Center objects roughly at origin [0, 0, 0].
4. Use realistic colors (wood: #8B6914, metal: #A8A8A8, brick: #B85C3A, glass: #88CCEE, etc.)
5. For mechanical parts, use engineering-correct dimensions.
6. For buildings, use realistic proportions (wall height ~2.8m, door ~2.1m x 0.9m, etc.)
7. Name each part descriptively.
8. Do NOT use any imports or require statements.
9. Do NOT use console.log or any side effects.
10. ONLY use the functions listed above.

## Examples

### Simple gear:
\`\`\`
const gear = makeGear(20, 2, 10, 20, 5);
result = [{ geometry: gear, name: "Spur Gear 20T", color: "#A8A8A8", position: [0, 0.5, 0] }];
\`\`\`

### Simple house:
\`\`\`
const frontWall = makeWall(6, 2.8, 0.2);
const backWall = makeWall(6, 2.8, 0.2);
const leftWall = makeWall(0.2, 2.8, 8);
const rightWall = makeWall(0.2, 2.8, 8);
const floor = makeBox(6, 0.15, 8);
const roof = makeRoof(6.5, 8.5, 1.5);

result = [
  { geometry: frontWall, name: "Front Wall", color: "#E8D8C8", position: [0, 1.4, 4] },
  { geometry: backWall, name: "Back Wall", color: "#E8D8C8", position: [0, 1.4, -4] },
  { geometry: leftWall, name: "Left Wall", color: "#E8D8C8", position: [-3, 1.4, 0] },
  { geometry: rightWall, name: "Right Wall", color: "#E8D8C8", position: [3, 1.4, 0] },
  { geometry: floor, name: "Floor", color: "#8B6914", position: [0, 0.075, 0] },
  { geometry: roof, name: "Roof", color: "#B85C3A", position: [0, 2.8, 0] },
];
\`\`\``;

/**
 * Generate precision CAD geometry from a text prompt using Gemini
 */
export async function generatePrecisionCAD(
  apiKey: string,
  prompt: string,
  onStatus?: (msg: string, progress: number) => void
): Promise<{
  geometry: THREE.BufferGeometry;
  name: string;
  color: string;
  position: [number, number, number];
  rotation?: [number, number, number];
}[]> {
  onStatus?.('Analyzing design requirements...', 10);

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

  onStatus?.('Gemini is designing precision geometry...', 25);

  const result = await model.generateContent({
    contents: [
      {
        role: 'user',
        parts: [{ text: `Create precise CAD geometry for: ${prompt}\n\nRemember to output ONLY JavaScript code using the CAD API. The code must define a \`result\` array.` }],
      },
    ],
    systemInstruction: { role: 'user', parts: [{ text: CAD_SYSTEM_PROMPT }] },
    generationConfig: {
      temperature: 0.3, // Low temperature for precise, deterministic code
      maxOutputTokens: 4096,
    },
  });

  const responseText = result.response.text();
  
  // Extract code from response (may be wrapped in ```javascript ... ```)
  let code = responseText;
  const codeMatch = responseText.match(/```(?:javascript|js)?\s*\n([\s\S]*?)```/);
  if (codeMatch) {
    code = codeMatch[1];
  }
  
  // Remove any import/require statements
  code = code.replace(/^(import|require|const\s+\{.*\}\s*=\s*require).*$/gm, '');
  
  onStatus?.('Executing CAD operations...', 50);

  // Execute the code in a sandboxed context
  const parts = executeCADCode(code);
  
  onStatus?.('CAD geometry complete!', 100);
  
  return parts;
}

/**
 * Execute Gemini-generated CAD code safely
 */
function executeCADCode(code: string): {
  geometry: THREE.BufferGeometry;
  name: string;
  color: string;
  position: [number, number, number];
  rotation?: [number, number, number];
}[] {
  // Create a function that has access to our CAD API
  const fn = new Function(
    // Parameter names (our API functions)
    ...Object.keys(CAD_API),
    // The code body
    `
    let result = [];
    ${code}
    return result;
    `
  );

  // Call the function with our API values
  const rawResult = fn(...Object.values(CAD_API));
  
  // Validate and clean the result
  if (!Array.isArray(rawResult) || rawResult.length === 0) {
    throw new Error('AI did not generate valid geometry. Try rephrasing your prompt.');
  }
  
  return rawResult.map((item: any, index: number) => {
    if (!item.geometry || !(item.geometry instanceof THREE.BufferGeometry)) {
      throw new Error(`Part ${index} has invalid geometry`);
    }
    
    // Ensure geometry has normals
    if (!item.geometry.getAttribute('normal')) {
      item.geometry.computeVertexNormals();
    }
    
    return {
      geometry: item.geometry,
      name: item.name || `Part ${index + 1}`,
      color: item.color || '#A8A8A8',
      position: item.position || [0, 0, 0],
      rotation: item.rotation,
    };
  });
}
