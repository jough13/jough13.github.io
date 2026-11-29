import * as THREE from 'three';

const WORLD_SIZE = 480;
const TERRAIN_SEGMENTS = 176;
const HALF_WORLD = WORLD_SIZE * 0.5;
const AMBER_HEX = 0xff8c1a;

export const POI_SITES = {
  freighter:  { x: 76,  z: 26,  flatR: 22, blendR: 42, targetY: -1.2 },
  relayTower: { x: -82, z: 24,  flatR: 15, blendR: 34, targetY: 4.2 },
  relicVault: { x: 36,  z: -56, flatR: 20, blendR: 40, targetY: -2.4 },
};
const POI_LIST = [POI_SITES.freighter, POI_SITES.relayTower, POI_SITES.relicVault];

/**
 * Fast deterministic 2D hash for seeded procedural terrain.
 */
function hash2D(ix, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + 1442695041;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;

  // Quintic Hermite interpolation for C2 smooth slopes
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);

  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm2D(x, z, octaves = 4) {
  let value = 0;
  let amp = 0.5;
  let freq = 1.0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * smoothNoise2D(x * freq, z * freq);
    norm += amp;
    amp *= 0.48;
    freq *= 2.06;
  }
  return value / norm;
}

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Exact analytical terrain height function used identically by the mesh generator,
 * player ground physics, POI placement, and grapple surface raymarcher.
 */
export function getTerrainHeight(x, z) {
  // Broad alpine basin undulations
  const nBroad = fbm2D(x * 0.0085 + 11.4, z * 0.0085 - 6.2, 4) - 0.5;

  // Ridged glacial formations (sharp creases for stylized silhouettes)
  const nRidgeRaw = smoothNoise2D(x * 0.022 - 4.7, z * 0.022 + 9.1);
  const ridge = Math.pow(1.0 - Math.abs(nRidgeRaw * 2.0 - 1.0), 2.1);

  // Subtle surface drift ripples
  const nDetail = smoothNoise2D(x * 0.075 + 2.3, z * 0.075 - 1.9) - 0.5;

  let h = nBroad * 22.0 + ridge * 9.5 + nDetail * 1.4 - 4.0;

  // Carve a readable frozen basin clearing near the central outpost & spawn
  const distCenter = Math.hypot(x, z - 22);
  const clearingMask = Math.min(1.0, Math.max(0.0, (distCenter - 16) / 44));
  h = h * (0.28 + 0.72 * clearingMask);

  // Natural mountain rim framing the frontier basin
  const radial = Math.hypot(x, z);
  const rimT = Math.max(0.0, (radial - 155) / 75);
  h += rimT * rimT * 46.0;

  // Blend smooth flat pads into the procedural terrain for handcrafted setpiece POIs
  for (let i = 0; i < POI_LIST.length; i++) {
    const p = POI_LIST[i];
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.blendR) {
      const t = Math.max(0.0, Math.min(1.0, (d - p.flatR) / (p.blendR - p.flatR)));
      const smooth = t * t * (3.0 - 2.0 * t);
      h = p.targetY + (h - p.targetY) * smooth;
    }
  }

  return h;
}

/**
 * Computes terrain surface normal into `outVec` via central differences (zero allocations).
 */
export function getTerrainNormal(x, z, outVec) {
  const eps = 0.6;
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);
  return outVec.set(hL - hR, 2.0 * eps, hD - hU).normalize();
}

/**
 * Frontier world: procedural basin terrain, atmospheric sky dome, broken orbital ring,
 * weathered industrial ruins, glowing amber beacons, basalt formations, and drifting snow.
 */
export class World {
  constructor(engine) {
    this.engine = engine;
    this.scene = engine.scene;
    this.bounds = HALF_WORLD - 24;

    // Physics & Grapple registries
    this.colliders = [];      // Axis-aligned boxes: { minX, maxX, minY, maxY, minZ, maxZ }
    this.grappleMeshes = [];  // Solid structure meshes for raycasting
    this.beacons = [];        // Animated glowing amber landmark beacons

    // Reusable raycast scratch objects (zero per-frame allocations)
    this._raycaster = new THREE.Raycaster();
    this._rayHits = [];
    this._probePos = new THREE.Vector3();
    this._elapsed = 0;

    this._createMaterials();
    this._buildSkyDomeAndOrbitalRing();
    this._buildTerrain();
    this._buildOutpostAndRuins();
    this._buildBasaltFormations();
    this._buildSnowParticles();
  }

  _createMaterials() {
    const grad = this.engine.toonGradient;
    const tex = this.engine.textures;

    this.matTerrain = new THREE.MeshToonMaterial({
      vertexColors: true,
      map: tex.snow,
      gradientMap: grad,
    });

    this.matHullLight = new THREE.MeshToonMaterial({
      color: 0x8d9aa6,
      map: tex.industrial,
      gradientMap: grad,
    });

    this.matHullDark = new THREE.MeshToonMaterial({
      color: 0x3b4856,
      map: tex.industrial,
      gradientMap: grad,
    });

    this.matHullAccent = new THREE.MeshToonMaterial({
      color: 0x5c6f82,
      map: tex.industrial,
      gradientMap: grad,
    });

    this.matRock = new THREE.MeshToonMaterial({
      color: 0x455261,
      gradientMap: grad,
    });

    this.matAmberEmissive = new THREE.MeshStandardMaterial({
      color: AMBER_HEX,
      emissive: AMBER_HEX,
      emissiveIntensity: 2.2,
      roughness: 0.35,
      metalness: 0.1,
    });
  }

  _buildSkyDomeAndOrbitalRing() {
    // 1. Procedural gradient sky dome (matches horizon fog cleanly)
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 32;
    skyCanvas.height = 256;
    const ctx = skyCanvas.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, '#132236');  // Deep arctic zenith
    g.addColorStop(0.32, '#2d4b69'); // Cold upper atmosphere
    g.addColorStop(0.50, '#7292ad'); // Mid horizon haze
    g.addColorStop(0.56, '#8ea9be'); // Matches FogExp2 horizon color
    g.addColorStop(1.0, '#6a8296');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 256);

    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;

    const skyGeo = new THREE.SphereGeometry(1750, 32, 20);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.skyMat = skyMat;
    this._skyDayTint = new THREE.Color(0xffffff);
    this._skyStormTint = new THREE.Color(0x4b6a8c);

    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(skyDome);

    // 2. Colossal Broken Orbital Ring slicing across the northern horizon
    const ringGroup = new THREE.Group();
    ringGroup.position.set(-140, -210, -760);
    ringGroup.rotation.set(0.38, -0.22, -0.44);

    const ringMatMain = new THREE.MeshBasicMaterial({
      color: 0x4c6278,
      fog: false,
    });
    const ringMatHighlight = new THREE.MeshBasicMaterial({
      color: 0xb7cde0,
      fog: false,
    });
    const ringMatAmber = new THREE.MeshBasicMaterial({
      color: 0xe38834,
      fog: false,
    });

    // Three fractured megastructure arcs with deliberate shattered gaps
    const arcSegments = [
      { start: 0.12, length: 1.02, r: 940, tube: 19 },
      { start: 1.28, length: 0.56, r: 940, tube: 16 },
      { start: 2.02, length: 0.92, r: 940, tube: 21 },
    ];

    for (const seg of arcSegments) {
      const arcGeo = new THREE.TorusGeometry(seg.r, seg.tube, 8, 42, seg.length);
      const arcMesh = new THREE.Mesh(arcGeo, ringMatMain);
      arcMesh.rotation.z = seg.start;
      ringGroup.add(arcMesh);

      // Sunlit inner spine rim for dramatic readability
      const spineGeo = new THREE.TorusGeometry(seg.r - 17, 4.5, 6, 36, seg.length * 0.94);
      const spineMesh = new THREE.Mesh(spineGeo, ringMatHighlight);
      spineMesh.rotation.z = seg.start + 0.02;
      ringGroup.add(spineMesh);
    }

    // Floating shattered ring debris chunks near the fracture gap
    const rng = mulberry32(4041);
    const chunkGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 28; i++) {
      const angle = 1.12 + rng() * 0.96;
      const radius = 910 + (rng() - 0.5) * 90;
      const chunk = new THREE.Mesh(chunkGeo, i % 6 === 0 ? ringMatAmber : ringMatMain);
      chunk.position.set(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius,
        (rng() - 0.5) * 70
      );
      chunk.scale.set(
        10 + rng() * 26,
        6 + rng() * 14,
        10 + rng() * 20
      );
      chunk.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      ringGroup.add(chunk);
    }

    // Distant horizon silhouette monoliths outside the basin rim
    const spireMat = new THREE.MeshBasicMaterial({
      color: 0x6c8499,
      fog: false,
    });
    const monolithSpecs = [
      { x: -460, z: -560, w: 46, h: 240, d: 34, tilt: 0.08 },
      { x: 340,  z: -620, w: 62, h: 290, d: 40, tilt: -0.05 },
      { x: 580,  z: -240, w: 50, h: 205, d: 44, tilt: 0.03 },
      { x: -610, z: -120, w: 44, h: 190, d: 38, tilt: -0.09 },
    ];
    for (const m of monolithSpecs) {
      const geo = new THREE.BoxGeometry(m.w, m.h, m.d);
      const mesh = new THREE.Mesh(geo, spireMat);
      mesh.position.set(m.x, m.h * 0.35 - 15, m.z);
      mesh.rotation.z = m.tilt;
      this.scene.add(mesh);
    }

    this.scene.add(ringGroup);
  }

  _buildTerrain() {
    const geo = new THREE.PlaneGeometry(
      WORLD_SIZE,
      WORLD_SIZE,
      TERRAIN_SEGMENTS,
      TERRAIN_SEGMENTS
    );
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, getTerrainHeight(x, z));
    }
    geo.computeVertexNormals();

    // Stylized vertex colors: crisp snow flats, icy ash basins, dark basalt cliffs
    const normals = geo.attributes.normal;
    const colors = new Float32Array(pos.count * 3);

    const colSnow = new THREE.Color(0xeaf3fa);
    const colIceAsh = new THREE.Color(0xb4c7d8);
    const colSlate = new THREE.Color(0x404d5c);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const ny = normals.getY(i);

      // Rock shows through strongly on steep slopes
      const rockMix = Math.min(1.0, Math.max(0.0, (0.86 - ny) / 0.24));
      // Lower valleys shift toward frozen glacial ash
      const ashMix = Math.min(1.0, Math.max(0.0, (-y - 0.5) / 6.0));

      tmp.copy(colSnow).lerp(colIceAsh, ashMix * 0.72).lerp(colSlate, rockMix);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.terrainMesh = new THREE.Mesh(geo, this.matTerrain);
    this.terrainMesh.receiveShadow = true;
    this.scene.add(this.terrainMesh);
  }

  /**
   * Helper: spawns a solid industrial box, adds shadows, registers grapple target & AABB collider.
   */
  _addSolidBox(x, y, z, w, h, d, material, registerCollider = true) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.grappleMeshes.push(mesh);

    if (registerCollider) {
      this.colliders.push({
        minX: x - w * 0.5,
        maxX: x + w * 0.5,
        minY: y - h * 0.5,
        maxY: y + h * 0.5,
        minZ: z - d * 0.5,
        maxZ: z + d * 0.5,
      });
    }
    return mesh;
  }

  /**
   * Spawns a stylized Thermal Energy Beacon landmark (amber navigation cue).
   */
  _addAmberBeacon(x, z, towerHeight = 14) {
    const groundY = getTerrainHeight(x, z);
    const baseH = 2.6;

    // Heavy armored plinth (walkable & grappleable)
    this._addSolidBox(x, groundY + baseH * 0.5 - 0.5, z, 5.4, baseH, 5.4, this.matHullDark);

    // Industrial pylon spine
    this._addSolidBox(x, groundY + towerHeight * 0.5, z, 1.9, towerHeight, 1.9, this.matHullLight);

    // Upper gantry ring/platform you can grapple onto
    const deckY = groundY + towerHeight - 1.2;
    this._addSolidBox(x, deckY, z, 5.2, 0.9, 5.2, this.matHullAccent);

    // Glowing amber thermal core
    const coreGeo = new THREE.OctahedronGeometry(1.15, 0);
    const coreMesh = new THREE.Mesh(coreGeo, this.matAmberEmissive);
    coreMesh.position.set(x, deckY + 2.3, z);
    this.scene.add(coreMesh);

    // Outer frame ring around core
    const haloGeo = new THREE.TorusGeometry(1.85, 0.14, 6, 18);
    const haloMesh = new THREE.Mesh(haloGeo, this.matHullDark);
    haloMesh.position.copy(coreMesh.position);
    this.scene.add(haloMesh);

    // Subtle warm local point light for snow glow
    const light = new THREE.PointLight(AMBER_HEX, 28, 34, 1.7);
    light.position.set(x, deckY + 2.6, z);
    this.scene.add(light);

    this.beacons.push({
      coreMesh,
      haloMesh,
      light,
      baseY: deckY + 2.3,
      phase: (x + z) * 0.05,
    });
  }

  _buildOutpostAndRuins() {
    // 1. FRONTIER GATEWAY ARCH (directly ahead of player spawn at z = 6)
    const archZ = 6;
    const archSpan = 16;
    const archY = Math.max(getTerrainHeight(-archSpan * 0.5, archZ), getTerrainHeight(archSpan * 0.5, archZ));
    this._addSolidBox(-archSpan * 0.5, archY + 6.5, archZ, 3.6, 15, 4.2, this.matHullDark);
    this._addSolidBox(archSpan * 0.5, archY + 6.5, archZ, 3.6, 15, 4.2, this.matHullDark);
    this._addSolidBox(0, archY + 13.8, archZ, archSpan + 5.6, 2.8, 4.6, this.matHullLight);

    // Glowing amber strip along the gateway lintel
    const strip = new THREE.Mesh(new THREE.BoxGeometry(11, 0.45, 4.85), this.matAmberEmissive);
    strip.position.set(0, archY + 13.8, archZ);
    this.scene.add(strip);

    // 2. SUNKEN BUNKER & OVERLOOK PLATFORM (East of gateway)
    const bx = 26, bz = -14;
    const by = getTerrainHeight(bx, bz);
    this._addSolidBox(bx, by + 2.4, bz, 12, 6.4, 9, this.matHullLight);
    this._addSolidBox(bx, by + 5.9, bz, 13.2, 0.8, 10.2, this.matHullDark);
    this._addSolidBox(bx - 7.5, by + 1.0, bz + 2, 3.5, 3.0, 4.5, this.matHullAccent);

    // 3. RUINED RELAY SPIRE (North centerpiece landmark at x = -6, z = -76)
    const sx = -6, sz = -76;
    const sy = getTerrainHeight(sx, sz);
    this._addSolidBox(sx, sy + 14, sz, 11, 32, 11, this.matHullDark);
    this._addSolidBox(sx, sy + 24, sz, 15, 1.4, 15, this.matHullLight);
    this._addSolidBox(sx, sy + 35, sz, 6.5, 14, 6.5, this.matHullAccent);
    this._addSolidBox(sx + 8, sy + 33, sz, 13, 1.8, 2.4, this.matHullLight);
    this._addAmberBeacon(sx, sz - 12, 13);

    // 4. COLLAPSED AQUEDUCT / ELEVATED CATWALK PILLARS (West canyon approach)
    const pillars = [
      { x: -34, z: -18, h: 15 },
      { x: -52, z: -32, h: 20 },
      { x: -70, z: -46, h: 24 },
      { x: -88, z: -60, h: 18 },
    ];
    for (const p of pillars) {
      const py = getTerrainHeight(p.x, p.z);
      this._addSolidBox(p.x, py + p.h * 0.5 - 1, p.z, 4.6, p.h + 2, 4.6, this.matHullDark);
      this._addSolidBox(p.x, py + p.h, p.z, 7.2, 1.3, 7.2, this.matHullLight);
    }

    // 5. THERMAL BEACON LANDMARKS across the basin for visual navigation
    this._addAmberBeacon(24, -14, 15);    // Near-East Outpost Beacon
    this._addAmberBeacon(-66, -42, 17);   // West Ridge Beacon
    this._addAmberBeacon(68, -74, 19);    // Northeast Basin Beacon
    this._addAmberBeacon(-22, 92, 14);    // South Perimeter Relay
    this._addAmberBeacon(52, 42, 15);     // Southeast Outcrop Beacon

    // 6. SCATTERED INDUSTRIAL DEBRIS & CARGO CONTAINERS
    const rng = mulberry32(9021);
    for (let i = 0; i < 24; i++) {
      const angle = rng() * Math.PI * 2;
      const radius = 26 + rng() * 118;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      // Keep spawn corridor clear
      if (Math.hypot(x, z - 48) < 18) continue;

      // Keep handcrafted POI setpiece pads clear
      let insidePOI = false;
      for (let p = 0; p < POI_LIST.length; p++) {
        if (Math.hypot(x - POI_LIST[p].x, z - POI_LIST[p].z) < POI_LIST[p].flatR + 7) {
          insidePOI = true;
          break;
        }
      }
      if (insidePOI) continue;

      const y = getTerrainHeight(x, z);
      const w = 2.8 + rng() * 4.5;
      const h = 2.0 + rng() * 3.8;
      const d = 2.8 + rng() * 6.0;
      const mat = i % 2 === 0 ? this.matHullLight : this.matHullAccent;
      this._addSolidBox(x, y + h * 0.42, z, w, h, d, mat);
    }
  }

  _buildBasaltFormations() {
    const rng = mulberry32(1337);
    const baseGeo = new THREE.DodecahedronGeometry(1, 0);

    for (let i = 0; i < 55; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = 34 + rng() * 145;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;

      // Keep spawn area clean
      if (Math.hypot(x, z - 48) < 22) continue;

      // Keep handcrafted POI setpiece pads clear
      let insidePOI = false;
      for (let p = 0; p < POI_LIST.length; p++) {
        if (Math.hypot(x - POI_LIST[p].x, z - POI_LIST[p].z) < POI_LIST[p].flatR + 7) {
          insidePOI = true;
          break;
        }
      }
      if (insidePOI) continue;

      const y = getTerrainHeight(x, z);
      const sx = 2.6 + rng() * 5.8;
      const sy = 2.4 + rng() * 9.5;
      const sz = 2.6 + rng() * 5.8;

      const rock = new THREE.Mesh(baseGeo, this.matRock);
      rock.position.set(x, y + sy * 0.32, z);
      rock.scale.set(sx, sy, sz);
      rock.rotation.set(rng() * 0.4, rng() * Math.PI, rng() * 0.4);
      rock.castShadow = true;
      rock.receiveShadow = true;

      this.scene.add(rock);
      this.grappleMeshes.push(rock);

      // Register conservative inner AABB for solid collision
      const rx = sx * 0.68;
      const rz = sz * 0.68;
      this.colliders.push({
        minX: x - rx,
        maxX: x + rx,
        minY: y - 1.0,
        maxY: y + sy * 0.92,
        minZ: z - rz,
        maxZ: z + rz,
      });
    }
  }

  _buildSnowParticles() {
    this.snowCount = 1400;
    this.snowRadius = 72;
    this.snowHeight = 42;

    const positions = new Float32Array(this.snowCount * 3);
    this.snowSeeds = new Float32Array(this.snowCount);

    for (let i = 0; i < this.snowCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * this.snowRadius * 2;
      positions[i * 3 + 1] = Math.random() * this.snowHeight;
      positions[i * 3 + 2] = (Math.random() - 0.5) * this.snowRadius * 2;
      this.snowSeeds[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.PointsMaterial({
      color: 0xe6f2fc,
      map: this.engine.textures.particle,
      size: 0.36,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });

    this.snowPoints = new THREE.Points(geo, mat);
    this.snowPoints.frustumCulled = false;
    this.scene.add(this.snowPoints);
  }

  /**
   * High-performance hybrid raycast for the Grapple Hook and Weapons:
   * 1. Raycasts lightweight industrial/rock structure meshes.
   * 2. Analytically raymarches + binary-refines the procedural terrain heightfield.
   * Writes the closest hit into `outHit` ({ point: Vector3, distance: number }) with zero allocations.
   */
  raycastSurface(origin, direction, maxDist, outHit) {
    let bestDist = Infinity;

    // 1. Structure & rock meshes
    this._raycaster.set(origin, direction);
    this._raycaster.near = 1.2;
    this._raycaster.far = maxDist;
    this._rayHits.length = 0;
    this._raycaster.intersectObjects(this.grappleMeshes, false, this._rayHits);

    if (this._rayHits.length > 0) {
      bestDist = this._rayHits[0].distance;
      outHit.point.copy(this._rayHits[0].point);
    }

    // 2. Fast analytical terrain raymarch (up to bestDist)
    const limit = Math.min(maxDist, bestDist);
    const step = 1.0;
    let prevT = 1.0;

    for (let t = 1.5; t <= limit; t += step) {
      const px = origin.x + direction.x * t;
      const py = origin.y + direction.y * t;
      const pz = origin.z + direction.z * t;

      if (py <= getTerrainHeight(px, pz)) {
        // Binary refine surface intersection between prevT and t
        let lo = prevT;
        let hi = t;
        for (let k = 0; k < 6; k++) {
          const mid = (lo + hi) * 0.5;
          const mx = origin.x + direction.x * mid;
          const my = origin.y + direction.y * mid;
          const mz = origin.z + direction.z * mid;
          if (my <= getTerrainHeight(mx, mz)) {
            hi = mid;
          } else {
            lo = mid;
          }
        }
        bestDist = hi;
        outHit.point.set(
          origin.x + direction.x * hi,
          origin.y + direction.y * hi,
          origin.z + direction.z * hi
        );
        break;
      }
      prevT = t;
    }

    if (bestDist <= maxDist) {
      outHit.distance = bestDist;
      return true;
    }
    return false;
  }

  /**
   * Animates drifting snow around the player, shifts sky tint, and pulses amber beacons.
   */
  update(dt, focusPos, atmosphereShift = 0) {
    this._elapsed += dt;

    if (this.skyMat) {
      this.skyMat.color.copy(this._skyDayTint).lerp(this._skyStormTint, atmosphereShift);
    }

    // Animate amber beacons
    for (let i = 0; i < this.beacons.length; i++) {
      const b = this.beacons[i];
      const wave = Math.sin(this._elapsed * 2.2 + b.phase);
      b.coreMesh.rotation.y += dt * 0.9;
      b.coreMesh.position.y = b.baseY + wave * 0.25;
      b.haloMesh.rotation.x += dt * 0.55;
      b.haloMesh.rotation.y -= dt * 0.7;
      b.haloMesh.position.y = b.coreMesh.position.y;
      b.light.intensity = 24 + wave * 6;
    }

    // Wrap drifting snow particles cleanly inside a moving volume around the player
    const attr = this.snowPoints.geometry.attributes.position;
    const arr = attr.array;
    const r = this.snowRadius;
    const span = r * 2;
    const hSpan = this.snowHeight;
    const minY = focusPos.y - 10;

    const windX = 2.8;
    const windZ = 1.6;
    const fallSpeed = 3.1;

    for (let i = 0; i < this.snowCount; i++) {
      const idx = i * 3;
      const seed = this.snowSeeds[i];

      let x = arr[idx] + (windX + Math.sin(this._elapsed * 0.9 + seed) * 1.1) * dt;
      let y = arr[idx + 1] - (fallSpeed + (seed % 1.2)) * dt;
      let z = arr[idx + 2] + (windZ + Math.cos(this._elapsed * 0.7 + seed) * 0.9) * dt;

      if (x < focusPos.x - r) x += span;
      else if (x > focusPos.x + r) x -= span;

      if (z < focusPos.z - r) z += span;
      else if (z > focusPos.z + r) z -= span;

      if (y < minY) y += hSpan;
      else if (y > minY + hSpan) y -= hSpan;

      arr[idx] = x;
      arr[idx + 1] = y;
      arr[idx + 2] = z;
    }

    attr.needsUpdate = true;
  }
}
