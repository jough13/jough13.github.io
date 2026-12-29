import * as THREE from 'three';

/**
 * Shared terrain, asymmetric bounds & spline-patrol utilities for hand-crafted TAILSPIN parks.
 */

/**
 * Resolve rectangular world bounds `{ minX, maxX, minZ, maxZ }` with optional inset margin.
 * Falls back cleanly to symmetric `±world.worldHalf`.
 */
export function getWorldBounds(world, margin = 0, out = null) {
  const target = out || { minX: -120, maxX: 120, minZ: -120, maxZ: 120 };
  const b = world && world.bounds;
  if (b) {
    target.minX = b.minX + margin;
    target.maxX = b.maxX - margin;
    target.minZ = b.minZ + margin;
    target.maxZ = b.maxZ - margin;
  } else {
    const half = (world && Number.isFinite(world.worldHalf) ? world.worldHalf : 128) - margin;
    target.minX = -half;
    target.maxX = half;
    target.minZ = -half;
    target.maxZ = half;
  }
  return target;
}

/**
 * Compute normalized surface normal from any analytic `getHeight(x, z)` function (zero allocations).
 */
export function computeTerrainNormal(getHeight, x, z, outVec = null, eps = 0.45) {
  const out = outVec || new THREE.Vector3();
  if (typeof getHeight !== 'function') return out.set(0, 1, 0);
  const hL = getHeight(x - eps, z);
  const hR = getHeight(x + eps, z);
  const hD = getHeight(x, z - eps);
  const hU = getHeight(x, z + eps);
  return out.set(hL - hR, 2 * eps, hD - hU).normalize();
}

/**
 * Smooth hermite interpolation (0..1) for sculpting natural dunes, ridges, mesas & river canyons.
 */
export function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Build a sculpted, vertex-colored terrain Mesh that works directly with StyleKit's Borderlands toon pass.
 * UVs are scaled in world meters so hand-inked hatch textures tile crisply without stretching!
 */
export function createTerrainMesh({
  bounds = { minX: -160, maxX: 160, minZ: -160, maxZ: 160 },
  skirt = 45,
  segmentsX = 184,
  segmentsZ = 184,
  getHeight = () => 0,
  getColor = null,
  uvTileMeters = 16,
  roughness = 0.94,
  flatShading = false,
  receiveShadow = true,
  styleRole = 'terrainWorld'
} = {}) {
  const minX = bounds.minX - skirt;
  const maxX = bounds.maxX + skirt;
  const minZ = bounds.minZ - skirt;
  const maxZ = bounds.maxZ + skirt;
  const width = maxX - minX;
  const depth = maxZ - minZ;
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;

  const geo = new THREE.PlaneGeometry(width, depth, segmentsX, segmentsZ);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  const count = posAttr.count;
  const colors = getColor ? new Float32Array(count * 3) : null;
  const colScratch = new THREE.Color();
  const invTile = 1 / Math.max(1, uvTileMeters);
  const aoStep = 2.4;

  for (let i = 0; i < count; i++) {
    const wx = posAttr.getX(i) + centerX;
    const wz = posAttr.getZ(i) + centerZ;
    const wy = getHeight(wx, wz);

    posAttr.setXYZ(i, wx, wy, wz);
    uvAttr.setXY(i, wx * invTile, wz * invTile);

    if (colors) {
      getColor(wx, wy, wz, colScratch);

      // Zero-cost baked curvature cavity AO & sunlit ridge highlighting
      const hAvg = 0.25 * (
        getHeight(wx - aoStep, wz) +
        getHeight(wx + aoStep, wz) +
        getHeight(wx, wz - aoStep) +
        getHeight(wx, wz + aoStep)
      );
      const curvature = THREE.MathUtils.clamp(wy - hAvg, -1.25, 1.25);
      const shade = 1.0 + curvature * 0.065;

      colors[i * 3]     = THREE.MathUtils.clamp(colScratch.r * shade, 0, 1);
      colors[i * 3 + 1] = THREE.MathUtils.clamp(colScratch.g * shade, 0, 1);
      colors[i * 3 + 2] = THREE.MathUtils.clamp(colScratch.b * (shade - curvature * 0.012), 0, 1);
    }
  }

  if (colors) {
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  posAttr.needsUpdate = true;
  uvAttr.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: Boolean(colors),
    roughness,
    metalness: 0.02,
    flatShading
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = receiveShadow;
  if (styleRole) mesh.userData.styleRole = styleRole;
  return mesh;
}

/**
 * Create a smooth non-circular spline patrol path for vehicles/NPCs (Mower, Train, Lifeguard Buggy).
 * Supports automatic ground-conforming elevation & slope pitch via optional `getTerrainHeight`.
 */
export function createPatrolRoute(controlPoints, {
  closed = true,
  tension = 0.45,
  getTerrainHeight = null,
  yOffset = 0
} = {}) {
  const pts = controlPoints.map((p) => {
    const v = p instanceof THREE.Vector3 ? p.clone() : new THREE.Vector3(p.x || 0, p.y || 0, p.z || 0);
    if (typeof getTerrainHeight === 'function' && p.y === undefined) {
      v.y = getTerrainHeight(v.x, v.z) + yOffset;
    }
    return v;
  });

  const curve = new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', tension);
  const length = curve.getLength();
  const tanScratch = new THREE.Vector3();
  const poseScratch = { yaw: 0, pitch: 0 };

  return {
    curve,
    length,
    closed,
    /**
     * Sample world position, unit forward tangent, yaw heading & slope pitch at normalized `t` (0..1).
     * Reuses an internal pose object for zero-GC per-frame sampling.
     */
    sample(t, outPos, outTan = null) {
      const u = closed ? (((t % 1) + 1) % 1) : THREE.MathUtils.clamp(t, 0, 1);
      curve.getPointAt(u, outPos);
      if (typeof getTerrainHeight === 'function') {
        outPos.y = getTerrainHeight(outPos.x, outPos.z) + yOffset;
      }

      const tan = outTan || tanScratch;
      curve.getTangentAt(u, tan).normalize();
      poseScratch.yaw = Math.atan2(tan.x, tan.z);

      if (typeof getTerrainHeight === 'function') {
        const horiz = Math.hypot(tan.x, tan.z);
        if (horiz > 0.001) {
          const hx = tan.x / horiz;
          const hz = tan.z / horiz;
          const step = 0.85;
          const hAhead = getTerrainHeight(outPos.x + hx * step, outPos.z + hz * step);
          const hBehind = getTerrainHeight(outPos.x - hx * step, outPos.z - hz * step);
          poseScratch.pitch = -Math.atan2(hAhead - hBehind, step * 2);
        } else {
          poseScratch.pitch = 0;
        }
      } else {
        const horiz = Math.max(0.001, Math.hypot(tan.x, tan.z));
        poseScratch.pitch = -Math.atan2(tan.y, horiz);
      }

      return poseScratch;
    }
  };
}
