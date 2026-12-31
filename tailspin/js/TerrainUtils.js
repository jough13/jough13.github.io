import * as THREE from 'three';

/**
 * Shared terrain, asymmetric bounds, water-zone & spline-patrol utilities for hand-crafted TAILSPIN parks.
 */

function clamp01(t) {
  return t <= 0 ? 0 : (t >= 1 ? 1 : t);
}

function clampVal(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

/**
 * Resolve rectangular world bounds `{ minX, maxX, minZ, maxZ }` with optional inset margin.
 * Falls back cleanly to symmetric `±world.worldHalf`.
 */
export function getWorldBounds(world, margin = 0, out = null) {
  const target = out || { minX: -120, maxX: 120, minZ: -120, maxZ: 120 };
  const m = Number.isFinite(margin) ? margin : 0;
  const b = world && world.bounds;

  let minX, maxX, minZ, maxZ;
  if (b && Number.isFinite(b.minX) && Number.isFinite(b.maxX) && Number.isFinite(b.minZ) && Number.isFinite(b.maxZ)) {
    minX = b.minX + m;
    maxX = b.maxX - m;
    minZ = b.minZ + m;
    maxZ = b.maxZ - m;
  } else {
    const half = (world && Number.isFinite(world.worldHalf) ? world.worldHalf : 128) - m;
    minX = -half;
    maxX = half;
    minZ = -half;
    maxZ = half;
  }

  if (minX > maxX) {
    const midX = (minX + maxX) * 0.5;
    minX = midX;
    maxX = midX;
  }
  if (minZ > maxZ) {
    const midZ = (minZ + maxZ) * 0.5;
    minZ = midZ;
    maxZ = midZ;
  }

  target.minX = minX;
  target.maxX = maxX;
  target.minZ = minZ;
  target.maxZ = maxZ;
  return target;
}

/**
 * Normalize a water zone descriptor (`'circle'`, `'box'`, or `'plane'`) for fast zero-GC splash queries.
 */
export function createWaterZone(cfg = {}) {
  const shape = cfg.shape || 'box';
  const yaw = Number.isFinite(Number(cfg.yaw)) ? Number(cfg.yaw) : 0;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);

  const rawRadius = Number(cfg.radius);
  const radius = Number.isFinite(rawRadius) && rawRadius > 0 ? rawRadius : 0;
  const rawInner = Number(cfg.innerRadius);
  const innerRadius = Number.isFinite(rawInner) && rawInner > 0 ? Math.min(radius, rawInner) : 0;

  const rawHx = Number(cfg.hx);
  const rawHz = Number(cfg.hz);
  const hx = Number.isFinite(rawHx) && rawHx > 0 ? rawHx : 0;
  const hz = Number.isFinite(rawHz) && rawHz > 0 ? rawHz : 0;

  let minX = cfg.minX !== undefined && Number.isFinite(Number(cfg.minX)) ? Number(cfg.minX) : -Infinity;
  let maxX = cfg.maxX !== undefined && Number.isFinite(Number(cfg.maxX)) ? Number(cfg.maxX) : Infinity;
  let minZ = cfg.minZ !== undefined && Number.isFinite(Number(cfg.minZ)) ? Number(cfg.minZ) : -Infinity;
  let maxZ = cfg.maxZ !== undefined && Number.isFinite(Number(cfg.maxZ)) ? Number(cfg.maxZ) : Infinity;
  if (minX > maxX) { const t = minX; minX = maxX; maxX = t; }
  if (minZ > maxZ) { const t = minZ; minZ = maxZ; maxZ = t; }

  const rawSurf = Number(cfg.surfaceY);
  const surfaceY = Number.isFinite(rawSurf) ? rawSurf : 0;
  const rawDepth = Number(cfg.depth);
  const depth = Number.isFinite(rawDepth) ? Math.max(0.15, rawDepth) : 0.8;
  const rawClear = Number(cfg.clearance);
  const clearance = (cfg.clearance !== undefined && Number.isFinite(rawClear))
    ? Math.max(0.05, rawClear)
    : 0.25;

  const absCos = Math.abs(cos);
  const absSin = Math.abs(sin);

  return {
    shape,
    x: Number.isFinite(Number(cfg.x)) ? Number(cfg.x) : 0,
    z: Number.isFinite(Number(cfg.z)) ? Number(cfg.z) : 0,
    radius,
    radiusSq: radius * radius,
    innerRadius,
    innerRadiusSq: innerRadius * innerRadius,
    hx,
    hz,
    aabbHx: absCos * hx + absSin * hz,
    aabbHz: absSin * hx + absCos * hz,
    isAxisAligned: absSin < 1e-6,
    minX,
    maxX,
    minZ,
    maxZ,
    yaw,
    cos,
    sin,
    surfaceY,
    depth,
    clearance,
    minY: surfaceY - depth,
    maxY: surfaceY + clearance,
    color: cfg.color ?? 0x38e8ff,
    foamColor: cfg.foamColor ?? 0xeefbff
  };
}

/**
 * Zero-GC water contact query against an array of water zones.
 * Writes `{ inWater, surfaceY, depth, color, foamColor }` into `out` and returns `out` if touching water, else `null`.
 */
export function queryWaterZones(zones, x, y, z, out = null) {
  if (!zones || zones.length === 0) {
    if (out) out.inWater = false;
    return null;
  }

  for (let i = 0; i < zones.length; i++) {
    const w = zones[i];
    if (y > w.maxY || y < w.minY) continue;

    let hit = false;
    if (w.shape === 'circle') {
      const dx = x - w.x;
      if (dx <= w.radius && dx >= -w.radius) {
        const dz = z - w.z;
        if (dz <= w.radius && dz >= -w.radius) {
          const dSq = dx * dx + dz * dz;
          if (dSq <= w.radiusSq && dSq >= w.innerRadiusSq) {
            hit = true;
          }
        }
      }
    } else if (w.shape === 'plane') {
      if (x >= w.minX && x <= w.maxX && z >= w.minZ && z <= w.maxZ) {
        hit = true;
      }
    } else {
      // Oriented or axis-aligned bounding box ('box')
      const dx = x - w.x;
      if (dx <= w.aabbHx && dx >= -w.aabbHx) {
        const dz = z - w.z;
        if (dz <= w.aabbHz && dz >= -w.aabbHz) {
          if (w.isAxisAligned) {
            hit = true;
          } else {
            const lx = dx * w.cos - dz * w.sin;
            if (lx <= w.hx && lx >= -w.hx) {
              const lz = dx * w.sin + dz * w.cos;
              if (lz <= w.hz && lz >= -w.hz) {
                hit = true;
              }
            }
          }
        }
      }
    }

    if (hit) {
      const target = out || { inWater: true, surfaceY: 0, depth: 0, color: 0x38e8ff, foamColor: 0xeefbff };
      target.inWater = true;
      target.surfaceY = w.surfaceY;
      const d = w.surfaceY - y;
      target.depth = d > 0.05 ? d : 0.05;
      target.color = w.color;
      target.foamColor = w.foamColor;
      return target;
    }
  }

  if (out) out.inWater = false;
  return null;
}

/**
 * Compute normalized surface normal from any analytic `getHeight(x, z)` function (zero allocations).
 */
export function computeTerrainNormal(getHeight, x, z, outVec = null, eps = 0.45) {
  const out = outVec || new THREE.Vector3();
  if (typeof getHeight !== 'function') return out.set(0, 1, 0);
  const e = Number.isFinite(eps) && eps > 1e-4 ? eps : 0.45;
  const nx = getHeight(x - e, z) - getHeight(x + e, z);
  const ny = 2 * e;
  const nz = getHeight(x, z - e) - getHeight(x, z + e);
  const invLen = 1 / Math.hypot(nx, ny, nz);
  return out.set(nx * invLen, ny * invLen, nz * invLen);
}

/**
 * Smooth hermite interpolation (0..1) for sculpting natural dunes, ridges, mesas & river canyons.
 * Safe when `edge0 === edge1` and supports descending ranges (`edge1 < edge0`).
 */
export function smoothstep(edge0, edge1, x) {
  const span = edge1 - edge0;
  if (span === 0) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / span);
  return t * t * (3 - 2 * t);
}

/**
 * Build a sculpted, vertex-colored terrain Mesh that works directly with StyleKit's Borderlands toon pass.
 * Samples `getHeight` once per vertex into a cached grid for 5× faster generation, computes smooth
 * analytical grid normals, and scales UVs in world meters so hand-inked hatch textures never stretch.
 */
export function createTerrainMesh({
  bounds = { minX: -160, maxX: 160, minZ: -160, maxZ: 160 },
  skirt = 45,
  segmentsX = 184,
  segmentsZ = 184,
  getHeight = () => 0,
  getColor = null,
  uvTileMeters = 16,
  aoStep = 2.4,
  aoStrength = 0.065,
  roughness = 0.94,
  flatShading = false,
  receiveShadow = true,
  styleRole = 'terrainWorld'
} = {}) {
  const safeSkirt = Number.isFinite(skirt) ? Math.max(0, skirt) : 45;
  const segX = Math.max(1, Math.floor(Number(segmentsX) || 184));
  const segZ = Math.max(1, Math.floor(Number(segmentsZ) || 184));

  const minX = bounds.minX - safeSkirt;
  const maxX = bounds.maxX + safeSkirt;
  const minZ = bounds.minZ - safeSkirt;
  const maxZ = bounds.maxZ + safeSkirt;
  const width = Math.max(1, maxX - minX);
  const depth = Math.max(1, maxZ - minZ);
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;

  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  const normAttr = geo.attributes.normal;
  const posArr = posAttr.array;
  const uvArr = uvAttr.array;
  const normArr = normAttr.array;

  const cols = segX + 1;
  const rows = segZ + 1;
  const count = posAttr.count;
  const stepX = width / segX;
  const stepZ = depth / segZ;
  const invTile = 1 / Math.max(1, uvTileMeters);

  // Pass 1: Sample heights once per vertex & write positions + world-meter UVs
  const heights = new Float32Array(count);
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const i2 = i * 2;
    const wx = posArr[i3] + centerX;
    const wz = posArr[i3 + 2] + centerZ;
    const wy = getHeight(wx, wz);

    heights[i] = wy;
    if (wy < minY) minY = wy;
    if (wy > maxY) maxY = wy;

    posArr[i3] = wx;
    posArr[i3 + 1] = wy;
    posArr[i3 + 2] = wz;
    uvArr[i2] = wx * invTile;
    uvArr[i2 + 1] = wz * invTile;
  }

  // Pass 2: Smooth analytical grid normals + zero-cost cached-grid curvature cavity AO vertex colors
  const colors = getColor ? new Float32Array(count * 3) : null;
  const colScratch = colors ? new THREE.Color() : null;
  const aoCellsX = Math.max(1, Math.round(aoStep / stepX));
  const aoCellsZ = Math.max(1, Math.round(aoStep / stepZ));
  const invStepX = 1 / stepX;
  const invStepZ = 1 / stepZ;

  for (let r = 0; r < rows; r++) {
    const rowOff = r * cols;
    const rPrev = r > 0 ? r - 1 : 0;
    const rNext = r < segZ ? r + 1 : segZ;
    const invSpanZ = invStepZ / (rNext - rPrev);
    const rPrevOff = rPrev * cols;
    const rNextOff = rNext * cols;

    const rAoU = (r >= aoCellsZ ? r - aoCellsZ : 0) * cols;
    const rAoD = (r + aoCellsZ <= segZ ? r + aoCellsZ : segZ) * cols;

    for (let c = 0; c < cols; c++) {
      const idx = rowOff + c;
      const i3 = idx * 3;

      // Analytical central-difference surface normal (faster & smoother than triangle-soup averaging)
      const cPrev = c > 0 ? c - 1 : 0;
      const cNext = c < segX ? c + 1 : segX;
      const dhdx = (heights[rowOff + cNext] - heights[rowOff + cPrev]) * (invStepX / (cNext - cPrev));
      const dhdz = (heights[rNextOff + c] - heights[rPrevOff + c]) * invSpanZ;
      const nx = -dhdx;
      const nz = -dhdz;
      const invLen = 1 / Math.hypot(nx, 1, nz);
      normArr[i3] = nx * invLen;
      normArr[i3 + 1] = invLen;
      normArr[i3 + 2] = nz * invLen;

      if (colors) {
        const wy = heights[idx];
        getColor(posArr[i3], wy, posArr[i3 + 2], colScratch);

        const cAoL = c >= aoCellsX ? c - aoCellsX : 0;
        const cAoR = c + aoCellsX <= segX ? c + aoCellsX : segX;
        const hAvg = 0.25 * (
          heights[rowOff + cAoL] +
          heights[rowOff + cAoR] +
          heights[rAoU + c] +
          heights[rAoD + c]
        );
        const curvature = clampVal(wy - hAvg, -1.25, 1.25);
        const shade = 1.0 + curvature * aoStrength;

        colors[i3]     = clamp01(colScratch.r * shade);
        colors[i3 + 1] = clamp01(colScratch.g * shade);
        colors[i3 + 2] = clamp01(colScratch.b * (shade - curvature * 0.012));
      }
    }
  }

  if (colors) {
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  posAttr.needsUpdate = true;
  uvAttr.needsUpdate = true;
  normAttr.needsUpdate = true;

  // Populate exact boundingBox & boundingSphere in O(1) without extra vertex scans
  if (!Number.isFinite(minY)) { minY = 0; maxY = 0; }
  geo.boundingBox = new THREE.Box3(
    new THREE.Vector3(minX, minY, minZ),
    new THREE.Vector3(maxX, maxY, maxZ)
  );
  const cy = (minY + maxY) * 0.5;
  geo.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(centerX, cy, centerZ),
    Math.hypot(width * 0.5, (maxY - minY) * 0.5, depth * 0.5)
  );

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
 * Supports automatic ground-conforming elevation, slope pitch & exact terrain-aligned 3D tangents.
 */
export function createPatrolRoute(controlPoints, {
  closed = true,
  tension = 0.45,
  getTerrainHeight = null,
  yOffset = 0,
  arcLengthDivisions = 240
} = {}) {
  const hasHeightFn = typeof getTerrainHeight === 'function';
  const yOff = Number.isFinite(yOffset) ? yOffset : 0;

  const pts = Array.isArray(controlPoints)
    ? controlPoints.map((p) => {
      const v = p instanceof THREE.Vector3
        ? p.clone()
        : new THREE.Vector3(Number(p?.x) || 0, Number(p?.y) || 0, Number(p?.z) || 0);
      if (hasHeightFn && (p == null || p.y === undefined)) {
        v.y = getTerrainHeight(v.x, v.z) + yOff;
      }
      return v;
    })
    : [];

  // Guard against degenerate 0- or 1-point routes so curve math never throws or emits NaN
  if (pts.length === 0) {
    pts.push(new THREE.Vector3(0, yOff, 0), new THREE.Vector3(0, yOff, 1));
  } else if (pts.length === 1) {
    pts.push(pts[0].clone().add(new THREE.Vector3(0, 0, 1)));
  }

  const curve = new THREE.CatmullRomCurve3(pts, Boolean(closed), 'catmullrom', tension);
  curve.arcLengthDivisions = Math.max(64, Math.floor(Number(arcLengthDivisions) || 240));
  const length = Math.max(1e-4, curve.getLength());
  const invLength = 1 / length;

  const tanScratch = new THREE.Vector3();
  const poseScratch = { yaw: 0, pitch: 0 };

  function sample(t, outPos, outTan = null, outPose = null) {
    const safeT = Number.isFinite(t) ? t : 0;
    const u = closed ? (((safeT % 1) + 1) % 1) : clamp01(safeT);
    const mappedT = curve.getUtoTmapping(u);

    curve.getPoint(mappedT, outPos);
    if (hasHeightFn) {
      outPos.y = getTerrainHeight(outPos.x, outPos.z) + yOff;
    }

    const tan = outTan || tanScratch;
    curve.getTangent(mappedT, tan);
    const tanLenSq = tan.lengthSq();
    if (tanLenSq > 1e-8) {
      tan.multiplyScalar(1 / Math.sqrt(tanLenSq));
    } else {
      tan.set(0, 0, 1);
    }

    const pose = outPose || poseScratch;
    pose.yaw = Math.atan2(tan.x, tan.z);

    if (hasHeightFn) {
      const horiz = Math.hypot(tan.x, tan.z);
      if (horiz > 0.001) {
        const invH = 1 / horiz;
        const hx = tan.x * invH;
        const hz = tan.z * invH;
        const step = 0.85;
        const slope = (
          getTerrainHeight(outPos.x + hx * step, outPos.z + hz * step) -
          getTerrainHeight(outPos.x - hx * step, outPos.z - hz * step)
        ) / (step * 2);

        pose.pitch = -Math.atan(slope);

        // Align output 3D tangent smoothly to the true terrain slope
        if (outTan) {
          const inv3 = 1 / Math.hypot(1, slope);
          outTan.set(hx * inv3, slope * inv3, hz * inv3);
        }
      } else {
        pose.pitch = 0;
      }
    } else {
      const horiz = Math.hypot(tan.x, tan.z);
      pose.pitch = horiz > 1e-4 ? -Math.atan2(tan.y, horiz) : 0;
    }

    return pose;
  }

  return {
    curve,
    length,
    closed: Boolean(closed),
    sample,
    sampleAtDistance(meters, outPos, outTan = null, outPose = null) {
      return sample((Number(meters) || 0) * invLength, outPos, outTan, outPose);
    }
  };
}
