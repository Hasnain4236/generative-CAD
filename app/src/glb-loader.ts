/**
 * GLB/GLTF Loader Utility
 * Loads GLB ArrayBuffer into Three.js BufferGeometry for use in the scene
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

let gltfLoader: GLTFLoader | null = null;

function getLoader(): GLTFLoader {
  if (!gltfLoader) {
    gltfLoader = new GLTFLoader();
    
    // Optional: Add Draco decoder for compressed meshes
    try {
      const dracoLoader = new DRACOLoader();
      dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
      gltfLoader.setDRACOLoader(dracoLoader);
    } catch {
      console.warn('Draco loader not available, using uncompressed GLB only');
    }
  }
  return gltfLoader;
}

export interface LoadedMesh {
  geometry: THREE.BufferGeometry;
  material?: THREE.Material;
  color: string;
  name: string;
  position: [number, number, number];
  boundingBox: THREE.Box3;
}

/**
 * Load a GLB ArrayBuffer and extract all meshes as BufferGeometry
 * Returns an array of meshes found in the GLB file
 */
export async function loadGLBFromBuffer(
  buffer: ArrayBuffer,
  name?: string
): Promise<LoadedMesh[]> {
  const loader = getLoader();
  
  return new Promise((resolve, reject) => {
    loader.parse(
      buffer,
      '',
      (gltf) => {
        const meshes: LoadedMesh[] = [];
        let meshIndex = 0;

        gltf.scene.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            const geo = mesh.geometry.clone();
            
            // Apply world transforms to geometry
            mesh.updateWorldMatrix(true, false);
            geo.applyMatrix4(mesh.matrixWorld);
            
            // Compute bounding box
            geo.computeBoundingBox();
            const bbox = geo.boundingBox!;
            
            // Center geometry at origin and calculate offset
            const center = new THREE.Vector3();
            bbox.getCenter(center);
            geo.translate(-center.x, -center.y, -center.z);
            
            // Recompute bounding box after centering
            geo.computeBoundingBox();
            
            // Get color from material
            let color = '#888888';
            if (mesh.material) {
              const mat = mesh.material as THREE.MeshStandardMaterial;
              if (mat.color) {
                color = '#' + mat.color.getHexString();
              }
            }
            
            // Position at center, raised so bottom sits on grid
            const height = bbox.max.y - bbox.min.y;
            
            meshes.push({
              geometry: geo,
              color,
              name: name ? `${name}-${meshIndex}` : mesh.name || `mesh-${meshIndex}`,
              position: [center.x, height / 2, center.z],
              boundingBox: geo.boundingBox!,
            });
            
            meshIndex++;
          }
        });

        if (meshes.length === 0) {
          reject(new Error('No meshes found in GLB file'));
          return;
        }

        resolve(meshes);
      },
      (error) => {
        reject(new Error(`GLB parse error: ${error.message || error}`));
      }
    );
  });
}

/**
 * Merge all meshes from a GLB into a single BufferGeometry
 * Useful for treating the entire model as one CAD object
 */
export async function loadGLBAsSingleMesh(
  buffer: ArrayBuffer,
  name?: string
): Promise<LoadedMesh> {
  const meshes = await loadGLBFromBuffer(buffer, name);
  
  if (meshes.length === 1) {
    return meshes[0];
  }
  
  // Merge all geometries into one
  const geometries = meshes.map(m => {
    const geo = m.geometry.clone();
    // Translate back to world position for merging
    geo.translate(m.position[0], m.position[1], m.position[2]);
    return geo;
  });
  
  const merged = mergeGeometries(geometries);
  
  // Recompute bounding box
  merged.computeBoundingBox();
  const bbox = merged.boundingBox!;
  const center = new THREE.Vector3();
  bbox.getCenter(center);
  merged.translate(-center.x, -center.y, -center.z);
  merged.computeBoundingBox();
  
  const height = bbox.max.y - bbox.min.y;
  
  // Dispose source geometries
  geometries.forEach(g => g.dispose());
  
  return {
    geometry: merged,
    color: meshes[0].color,
    name: name || 'ai-generated-mesh',
    position: [center.x, height / 2, center.z],
    boundingBox: merged.boundingBox!,
  };
}

/**
 * Simple geometry merger (combines by creating a larger BufferGeometry)
 */
function mergeGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // Use BufferGeometryUtils-style merge
  let totalVertices = 0;
  let totalIndices = 0;
  
  const geoData = geometries.map(geo => {
    const positions = geo.getAttribute('position');
    const normals = geo.getAttribute('normal');
    const index = geo.getIndex();
    const vertCount = positions.count;
    const idxCount = index ? index.count : vertCount;
    
    totalVertices += vertCount;
    totalIndices += idxCount;
    
    return { positions, normals, index, vertCount, idxCount };
  });
  
  const mergedPositions = new Float32Array(totalVertices * 3);
  const mergedNormals = new Float32Array(totalVertices * 3);
  const mergedIndices = new Uint32Array(totalIndices);
  
  let vertexOffset = 0;
  let indexOffset = 0;
  
  for (const data of geoData) {
    // Copy positions
    for (let i = 0; i < data.vertCount; i++) {
      mergedPositions[(vertexOffset + i) * 3] = data.positions.getX(i);
      mergedPositions[(vertexOffset + i) * 3 + 1] = data.positions.getY(i);
      mergedPositions[(vertexOffset + i) * 3 + 2] = data.positions.getZ(i);
    }
    
    // Copy normals
    if (data.normals) {
      for (let i = 0; i < data.vertCount; i++) {
        mergedNormals[(vertexOffset + i) * 3] = data.normals.getX(i);
        mergedNormals[(vertexOffset + i) * 3 + 1] = data.normals.getY(i);
        mergedNormals[(vertexOffset + i) * 3 + 2] = data.normals.getZ(i);
      }
    }
    
    // Copy indices
    if (data.index) {
      for (let i = 0; i < data.idxCount; i++) {
        mergedIndices[indexOffset + i] = data.index.getX(i) + vertexOffset;
      }
    } else {
      for (let i = 0; i < data.vertCount; i++) {
        mergedIndices[indexOffset + i] = vertexOffset + i;
      }
    }
    
    vertexOffset += data.vertCount;
    indexOffset += data.idxCount;
  }
  
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(mergedPositions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(mergedNormals, 3));
  merged.setIndex(new THREE.BufferAttribute(mergedIndices, 1));
  merged.computeVertexNormals();
  
  return merged;
}
