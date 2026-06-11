/**
 * Precision CAD Engine
 * 
 * Generates mathematically precise 3D geometry using Three.js primitives
 * and CSG operations via three-bvh-csg. Gemini AI generates the operation
 * sequences as code, and this engine executes them.
 * 
 * This avoids the 65MB OpenCascade WASM overhead while still producing
 * precise engineering geometry (gears, houses, mechanical parts).
 */

import * as THREE from 'three';
import { Evaluator, Brush, SUBTRACTION, ADDITION, INTERSECTION } from 'three-bvh-csg';

// ---- Primitive Builders ----

export function makeBox(width: number, height: number, depth: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(width, height, depth);
}

export function makeCylinder(
  radius: number, 
  height: number, 
  segments = 64,
  radiusTop?: number
): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(radiusTop ?? radius, radius, height, segments);
}

export function makeSphere(radius: number, segments = 32): THREE.BufferGeometry {
  return new THREE.SphereGeometry(radius, segments, segments);
}

export function makeCone(radius: number, height: number, segments = 64): THREE.BufferGeometry {
  return new THREE.ConeGeometry(radius, height, segments);
}

export function makeTorus(radius: number, tube: number, segments = 64): THREE.BufferGeometry {
  return new THREE.TorusGeometry(radius, tube, 16, segments);
}

// ---- Profile Extrusion ----

/**
 * Create an extruded shape from a 2D profile
 * @param points - Array of [x, y] points defining the 2D profile
 * @param depth - Extrusion depth
 * @param bevelEnabled - Whether to add fillets/bevel
 * @param bevelRadius - Bevel/fillet radius
 */
export function extrudeProfile(
  points: [number, number][],
  depth: number,
  bevelEnabled = false,
  bevelRadius = 0.1,
  bevelSegments = 3
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth,
    bevelEnabled,
    bevelThickness: bevelRadius,
    bevelSize: bevelRadius,
    bevelSegments,
  };

  const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  // Rotate so extrusion goes along Y axis (up) instead of Z
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/**
 * Create a revolved shape from a 2D profile
 * @param points - Array of [x, y] points (x=radius from axis, y=height)
 * @param angle - Revolution angle in radians (2*PI = full revolution)
 * @param segments - Number of segments
 */
export function revolveProfile(
  points: [number, number][],
  angle: number = Math.PI * 2,
  segments: number = 64
): THREE.BufferGeometry {
  return new THREE.LatheGeometry(
    points.map(p => new THREE.Vector2(p[0], p[1])),
    segments,
    0,
    angle
  );
}

// ---- CSG Boolean Operations (using three-bvh-csg) ----

function createBrush(geometry: THREE.BufferGeometry, position?: [number, number, number], rotation?: [number, number, number]): Brush {
  const material = new THREE.MeshStandardMaterial();
  const brush = new Brush(geometry, material);
  if (position) brush.position.set(...position);
  if (rotation) brush.rotation.set(...rotation);
  brush.updateMatrixWorld(true);
  return brush;
}

const evaluator = new Evaluator();

/**
 * Boolean union (merge two geometries)
 */
export function booleanUnion(
  geoA: THREE.BufferGeometry,
  geoB: THREE.BufferGeometry,
  posB?: [number, number, number],
  rotB?: [number, number, number]
): THREE.BufferGeometry {
  const brushA = createBrush(geoA);
  const brushB = createBrush(geoB, posB, rotB);
  const result = evaluator.evaluate(brushA, brushB, ADDITION);
  return result.geometry;
}

/**
 * Boolean subtraction (cut B from A)
 */
export function booleanSubtract(
  geoA: THREE.BufferGeometry,
  geoB: THREE.BufferGeometry,
  posB?: [number, number, number],
  rotB?: [number, number, number]
): THREE.BufferGeometry {
  const brushA = createBrush(geoA);
  const brushB = createBrush(geoB, posB, rotB);
  const result = evaluator.evaluate(brushA, brushB, SUBTRACTION);
  return result.geometry;
}

/**
 * Boolean intersection (keep only overlapping volume)
 */
export function booleanIntersect(
  geoA: THREE.BufferGeometry,
  geoB: THREE.BufferGeometry,
  posB?: [number, number, number],
  rotB?: [number, number, number]
): THREE.BufferGeometry {
  const brushA = createBrush(geoA);
  const brushB = createBrush(geoB, posB, rotB);
  const result = evaluator.evaluate(brushA, brushB, INTERSECTION);
  return result.geometry;
}

// ---- Complex Shape Generators ----

/**
 * Create a gear with precise tooth profiles
 * @param numTeeth - Number of teeth
 * @param module_ - Gear module (determines tooth size)
 * @param faceWidth - Width/thickness of the gear
 * @param pressureAngle - Pressure angle in degrees (standard: 20)
 * @param holeRadius - Center bore radius (0 for solid)
 */
export function makeGear(
  numTeeth: number = 20,
  module_: number = 2,
  faceWidth: number = 10,
  pressureAngle: number = 20,
  holeRadius: number = 0
): THREE.BufferGeometry {
  const pitchRadius = (numTeeth * module_) / 2;
  const addendum = module_;
  const dedendum = 1.25 * module_;
  const outerRadius = pitchRadius + addendum;
  const rootRadius = pitchRadius - dedendum;
  const pressureRad = (pressureAngle * Math.PI) / 180;
  
  // Generate involute gear tooth profile
  const toothAngle = (2 * Math.PI) / numTeeth;
  const points: [number, number][] = [];
  
  for (let t = 0; t < numTeeth; t++) {
    const baseAngle = t * toothAngle;
    
    // Root circle arc
    const rootArcStart = baseAngle - toothAngle * 0.35;
    const rootArcEnd = baseAngle - toothAngle * 0.15;
    for (let i = 0; i <= 3; i++) {
      const a = rootArcStart + (rootArcEnd - rootArcStart) * (i / 3);
      points.push([rootRadius * Math.cos(a), rootRadius * Math.sin(a)]);
    }
    
    // Rising flank (simplified involute)
    const riseStart = baseAngle - toothAngle * 0.15;
    const risePeak = baseAngle;
    for (let i = 0; i <= 4; i++) {
      const frac = i / 4;
      const a = riseStart + (risePeak - riseStart) * frac;
      const r = rootRadius + (outerRadius - rootRadius) * frac;
      // Add slight involute curve
      const offset = frac * frac * pressureRad * 0.3;
      points.push([r * Math.cos(a + offset), r * Math.sin(a + offset)]);
    }
    
    // Tooth tip arc
    const tipStart = baseAngle;
    const tipEnd = baseAngle + toothAngle * 0.15;
    for (let i = 0; i <= 3; i++) {
      const a = tipStart + (tipEnd - tipStart) * (i / 3);
      points.push([outerRadius * Math.cos(a), outerRadius * Math.sin(a)]);
    }
    
    // Falling flank
    const fallStart = baseAngle + toothAngle * 0.15;
    const fallEnd = baseAngle + toothAngle * 0.35;
    for (let i = 0; i <= 4; i++) {
      const frac = i / 4;
      const a = fallStart + (fallEnd - fallStart) * frac;
      const r = outerRadius - (outerRadius - rootRadius) * frac;
      const offset = (1 - frac) * (1 - frac) * pressureRad * 0.3;
      points.push([r * Math.cos(a - offset), r * Math.sin(a - offset)]);
    }
  }
  
  // Create gear profile as extruded shape
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  
  // Add center hole if needed
  if (holeRadius > 0) {
    const hole = new THREE.Path();
    const holePoints = 32;
    for (let i = 0; i <= holePoints; i++) {
      const a = (i / holePoints) * Math.PI * 2;
      if (i === 0) hole.moveTo(holeRadius * Math.cos(a), holeRadius * Math.sin(a));
      else hole.lineTo(holeRadius * Math.cos(a), holeRadius * Math.sin(a));
    }
    shape.holes.push(hole);
  }
  
  // Scale from mm to scene units (divide by 10 for reasonable sizes)
  const scale = 0.1;
  
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: faceWidth * scale,
    bevelEnabled: false,
  });
  
  geometry.scale(scale, scale, 1);
  // Center vertically
  geometry.translate(0, 0, -(faceWidth * scale) / 2);
  // Rotate to lay flat (gear face up)
  geometry.rotateX(-Math.PI / 2);
  
  return geometry;
}

/**
 * Create a wall segment for house construction
 */
export function makeWall(
  length: number,
  height: number,
  thickness: number = 0.2
): THREE.BufferGeometry {
  return new THREE.BoxGeometry(length, height, thickness);
}

/**
 * Create a simple pitched roof
 */
export function makeRoof(
  width: number,
  depth: number,
  peakHeight: number = 2
): THREE.BufferGeometry {
  const points: [number, number][] = [
    [-width / 2, 0],
    [0, peakHeight],
    [width / 2, 0],
  ];
  
  return extrudeProfile(points, depth);
}

/**
 * Create a threaded bolt profile (simplified)
 */
export function makeBolt(
  shankRadius: number,
  shankLength: number,
  headRadius: number,
  headHeight: number,
  threadPitch: number = 1.5
): THREE.BufferGeometry {
  // Head (hexagonal)
  const headShape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 - Math.PI / 6;
    const x = headRadius * Math.cos(angle);
    const y = headRadius * Math.sin(angle);
    if (i === 0) headShape.moveTo(x, y);
    else headShape.lineTo(x, y);
  }
  headShape.closePath();
  
  const headGeo = new THREE.ExtrudeGeometry(headShape, {
    depth: headHeight,
    bevelEnabled: false,
  });
  headGeo.rotateX(-Math.PI / 2);
  headGeo.translate(0, shankLength + headHeight / 2, 0);
  
  // Shank with thread grooves
  const shankGeo = new THREE.CylinderGeometry(shankRadius, shankRadius, shankLength, 32);
  shankGeo.translate(0, shankLength / 2, 0);
  
  // Add thread grooves as helical cuts (simplified as rings)
  let resultGeo = booleanUnion(headGeo, shankGeo);
  
  const numThreads = Math.floor(shankLength / threadPitch);
  for (let i = 0; i < numThreads; i++) {
    const threadY = i * threadPitch + threadPitch / 2;
    const threadGeo = new THREE.TorusGeometry(shankRadius + 0.05, threadPitch * 0.15, 8, 32);
    threadGeo.rotateX(Math.PI / 2); // Make torus horizontal
    threadGeo.translate(0, threadY, 0);
    try {
      resultGeo = booleanUnion(resultGeo, threadGeo);
    } catch {
      // Skip if CSG fails on small features
    }
  }
  
  return resultGeo;
}

// ---- Transform Helpers ----

export function translateGeo(geo: THREE.BufferGeometry, x: number, y: number, z: number): THREE.BufferGeometry {
  const cloned = geo.clone();
  cloned.translate(x, y, z);
  return cloned;
}

export function rotateGeo(geo: THREE.BufferGeometry, rx: number, ry: number, rz: number): THREE.BufferGeometry {
  const cloned = geo.clone();
  cloned.rotateX(rx);
  cloned.rotateY(ry);
  cloned.rotateZ(rz);
  return cloned;
}

export function scaleGeo(geo: THREE.BufferGeometry, sx: number, sy: number, sz: number): THREE.BufferGeometry {
  const cloned = geo.clone();
  cloned.scale(sx, sy, sz);
  return cloned;
}

// ---- Assembly: Combine multiple geometries into one ----

export function assembleGeometries(
  parts: { geometry: THREE.BufferGeometry; position?: [number, number, number]; rotation?: [number, number, number] }[]
): THREE.BufferGeometry {
  if (parts.length === 0) throw new Error('No parts to assemble');
  if (parts.length === 1) {
    const p = parts[0];
    const geo = p.geometry.clone();
    if (p.position) geo.translate(...p.position);
    return geo;
  }
  
  let result = parts[0].geometry.clone();
  if (parts[0].position) result.translate(...parts[0].position);
  
  for (let i = 1; i < parts.length; i++) {
    const part = parts[i];
    const geo = part.geometry.clone();
    if (part.position) geo.translate(...part.position);
    if (part.rotation) {
      geo.rotateX(part.rotation[0]);
      geo.rotateY(part.rotation[1]);
      geo.rotateZ(part.rotation[2]);
    }
    try {
      result = booleanUnion(result, geo);
    } catch {
      // If CSG fails, merge as buffer geometry
      const merged = mergeBufferGeometries(result, geo);
      if (merged) result = merged;
    }
  }
  
  return result;
}

function mergeBufferGeometries(a: THREE.BufferGeometry, b: THREE.BufferGeometry): THREE.BufferGeometry | null {
  const posA = a.getAttribute('position') as THREE.BufferAttribute;
  const posB = b.getAttribute('position') as THREE.BufferAttribute;
  
  const totalVerts = posA.count + posB.count;
  const positions = new Float32Array(totalVerts * 3);
  
  for (let i = 0; i < posA.count * 3; i++) positions[i] = posA.array[i];
  for (let i = 0; i < posB.count * 3; i++) positions[posA.count * 3 + i] = posB.array[i];
  
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  
  // Handle indices
  const idxA = a.getIndex();
  const idxB = b.getIndex();
  if (idxA && idxB) {
    const totalIdx = idxA.count + idxB.count;
    const indices = new Uint32Array(totalIdx);
    for (let i = 0; i < idxA.count; i++) indices[i] = idxA.array[i];
    for (let i = 0; i < idxB.count; i++) indices[idxA.count + i] = idxB.array[i] + posA.count;
    merged.setIndex(new THREE.BufferAttribute(indices, 1));
  }
  
  merged.computeVertexNormals();
  return merged;
}

// ---- The API that Gemini will use to generate code ----

/**
 * All available functions that Gemini AI can call to create precision CAD geometry.
 * These are exposed to the sandbox execution environment.
 */
export const CAD_API = {
  // Primitives
  makeBox,
  makeCylinder,
  makeSphere,
  makeCone,
  makeTorus,
  
  // Profile operations
  extrudeProfile,
  revolveProfile,
  
  // Boolean CSG
  booleanUnion,
  booleanSubtract,
  booleanIntersect,
  
  // Complex shapes
  makeGear,
  makeWall,
  makeRoof,
  makeBolt,
  
  // Transforms
  translateGeo,
  rotateGeo,
  scaleGeo,
  
  // Assembly
  assembleGeometries,
  
  // Constants
  PI: Math.PI,
  TAU: Math.PI * 2,
};

export type CADApiType = typeof CAD_API;
