import * as THREE from 'three';
import { createTerrainMesh, computeTerrainNormal, smoothstep, createWaterZone, queryWaterZones } from './TerrainUtils.js';

const BOARDWALK_CONFIG = {
  bounds: { minX: -120, maxX: 200, minZ: -170, maxZ: 170 },
  worldHalf: 170,
  maxParticles: 400,
  shockwavePoolSize: 16,
  shellCount: 300,
  duneGrassCount: 140,
  sprayCount: 140,
  fountainDropletCount: 14
};

const SHELL_COLORS = [0xfff5e4, 0xffcad4, 0xffbe0b, 0xff758f, 0xa8f5e8];
const DUNE_GRASS_COLORS = [0x7f9c63, 0x8ea668, 0xa8ad6f, 0x6f915d, 0xb8b278];
const SURFBOARD_COLORS = [0xff4d6d, 0x38e8ff, 0xffbe0b, 0x48e5c2, 0xff6b35, 0x9b5de5];

export class BoardwalkWorld {
  constructor(scene) {
    this.scene = scene;
    this.bounds = { ...BOARDWALK_CONFIG.bounds };
    this.worldHalf = BOARDWALK_CONFIG.worldHalf;
    this.theme = 'boardwalk';

    // Per-world spawn, plaza respawn & sweeping Oceanfront Splash Screen vista
    this.spawnPos = { x: 0, y: 0.6, z: 22 };
    this.spawnYaw = Math.PI;
    this.plazaRespawnPos = { x: 0, y: 2.2, z: 12.2 };
    this.plazaRespawnYaw = Math.PI;
    this.splashOrbit = {
      center: { x: 24, y: 10.5, z: -6 },
      radius: 58,
      height: 24
    };

    this.trees = [];
    this.fences = [];
    this.ramps = [];
    this.bouncers = [];
    this.boxes = [];
    this.decks = [];
    this.picnicTables = [];
    this.feederHooks = [];
    this.gnomeSpots = [];
    this.waterZones = [];
    this._waterHitScratch = { inWater: false, surfaceY: 0, depth: 0, color: 0x29d4ff, foamColor: 0xeefbff };

    this.acorns = [];
    this.collectedAcorns = 0;
    this.ambientSpeedScale = 1.0;
    this.waveIntensity = 1.0;

    // Animated coastal landmarks & atmosphere handles
    this.neptuneTridentCrown = null;
    this.fountainRings = [];
    this.fountainDroplets = [];
    this.lighthouseBeacon = null;
    this.oceanWaves = [];
    this.orcaBouncer = null;
    this.buoyBouncer = null;
    this.hotelPoolFloatie = null;
    this.pirateFlag = null;
    this.clouds = [];
    this._cloudInst = null;
    this._cloudSyncAccum = 0;
    this.seagulls = [];
    this.sprayPoints = null;
    this.heroLights = [];

    // Named landmark anchors for BoardWalkSplines & BoardWalkEvents
    this.landmarks = {
      neptune: new THREE.Vector3(0, 0, 0),
      bandshell: new THREE.Vector3(-44, 0, -14),
      pierEntrance: new THREE.Vector3(30, 0, 0),
      pierMid: new THREE.Vector3(112, 4.5, 0),
      baitShack: new THREE.Vector3(176, 4.5, 0),
      lighthouse: new THREE.Vector3(96, 9.5, -124),
      parkingGarage: new THREE.Vector3(-94, 4.6, 48),
      hotelNorth: new THREE.Vector3(-96, 4.6, -54),
      volleyball: new THREE.Vector3(58, 0, 108),
      pirateShip: new THREE.Vector3(-74, -1.2, 124),
      tikiVillage: new THREE.Vector3(-92, 4.6, -118)
    };

    this.time = 0;
    this._rootObjects = [];
    this._matCache = new Map();
    this._sharedGeos = [];
    this._sharedTextures = [];
    this._customUpdaters = [];
    this._queuedPalmCoconuts = [];
    this._palmDetailsBaked = false;

    this._tableGeos = null;
    this._hookGeos = null;
    this._trampLegGeo = null;

    this._dummy = new THREE.Object3D();
    this._colorScratch = new THREE.Color();
    this._vecScratch = new THREE.Vector3();

    this._unitBox1 = this._trackGeo(new THREE.BoxGeometry(1, 1, 1));
    this._unitCyl10 = this._trackGeo(new THREE.CylinderGeometry(0.85, 1.12, 1, 16));
    // Sculpted arched & tapered V-ribbed tropical palm frond (replaces flat rigid plank!)
    const frondGeo = new THREE.BoxGeometry(0.98, 0.08, 4.4, 4, 1, 10);
    {
      const fPos = frondGeo.attributes.position;
      for (let i = 0; i < fPos.count; i++) {
        const fx = fPos.getX(i);
        const fy = fPos.getY(i);
        const fz = fPos.getZ(i);
        const u = THREE.MathUtils.clamp((fz + 2.2) / 4.4, 0, 1); // 0..1 along frond length
        const taper = Math.sin(Math.pow(u, 0.72) * Math.PI) * 1.08 + 0.08;
        const arch = Math.sin(u * Math.PI) * 0.42 - u * u * 0.36;
        const vRib = -Math.abs(fx) * 0.22;
        fPos.setXYZ(i, fx * taper, fy + arch + vRib, fz);
      }
      fPos.needsUpdate = true;
      frondGeo.computeVertexNormals();
    }
    this._unitFrondGeo = this._trackGeo(frondGeo);
    this._coconutGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.28, 1));

    this._softDotTex = this._createRadialSpriteTexture(
      64,
      'rgba(255, 250, 232, 1)',
      'rgba(184, 245, 255, 0.52)',
      'rgba(140, 230, 255, 0)'
    );

    this._acornNutGeo = this._trackGeo(new THREE.SphereGeometry(0.36, 18, 14));
    this._acornCapGeo = this._trackGeo(new THREE.ConeGeometry(0.41, 0.28, 16));
    this._acornStemGeo = this._trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.2, 8));
    this._acornGoldMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      roughness: 0.22,
      metalness: 0.7,
      emissive: new THREE.Color(0xff9900),
      emissiveIntensity: 0.55,
      flatShading: false
    });
    this._acornCapMat = this._mat(0x2a9d8f, 0.55, 0.2);

    this.maxParticles = BOARDWALK_CONFIG.maxParticles;
    this.particleGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.14, 0));
    this._initParticlePool();
    this._shockwaveGeo = this._trackGeo(new THREE.TorusGeometry(0.65, 0.095, 8, 32));
    this._initShockwavePool();

    // Build Asymmetric Virginia Beach Sunset Boardwalk Pier!
    this._buildCoastlineTerrainAndOcean();
    this._buildKingNeptuneStatue();
    this._buildVirginiaBeachFishingPier();
    this._buildCapeHenryLighthouseCliff();
    this._buildNeptunesParkBandshellAndShacks();
    this._buildWestOceanfrontResortStrip();
    this._buildOuterCoastalDistricts();
    this._buildBoardwalkTablesAndTikiHooks();
    this._buildCoastalBouncers();
    this._buildSurfBillboardsAndWaveRamps();
    this._buildCoastalPalmGrove();

    this._bakeQueuedPalmCoconuts();

    this._buildCoastalLifeAndLanterns();
    this._buildFloorAndMidAcorns();
    this._buildSunsetPointLights();
  }

  /* =========================================================================
   * ANALYTIC COASTAL HEIGHTMAP (West Resort Terrace -> Boardwalk -> Dunes -> Ocean -> Cliff!)
   * ========================================================================= */
  getTerrainHeight(x, z) {
    let h = 0;

    // 1. West Elevated Oceanfront Resort & Hotel Terrace (+4.6m west of x = -74!)
    const westTerrace = smoothstep(-54, -74, x) * 4.6;
    h = westTerrace;

    // 2. East Golden Beach Dunes sloping gently down into the shallow Atlantic surf (-0.82m)
    const beachSlope = smoothstep(32, 68, x) * -0.82;
    h += beachSlope;

    // Gentle natural sand dune ripples along the beach strip (x = 18..54)
    if (x > 16 && x < 58 && Math.abs(z) > 12) {
      const duneMask = smoothstep(16, 28, x) * (1 - smoothstep(46, 58, x));
      h += Math.sin(z * 0.055 + x * 0.08) * 0.55 * duneMask;
    }

    // 3. NE Cape Henry Rocky Granite Headland Cliff rising +9.5m out of the Atlantic!
    const cliffDist = Math.hypot((x - 96) * 0.85, (z + 124) * 0.9);
    const cliffBlend = 1 - smoothstep(17, 42, cliffDist);
    if (cliffBlend > 0.001) {
      h = THREE.MathUtils.lerp(h, 9.5, cliffBlend);
    }

    // 4. SW Shipwreck Pirate Cove Tidal Lagoon (-1.4m carved lagoon around (-74, 124))
    const coveDist = Math.hypot((x + 74) * 0.82, (z - 124) * 0.88);
    const coveBlend = 1 - smoothstep(18, 38, coveDist);
    if (coveBlend > 0.001) {
      h = THREE.MathUtils.lerp(h, -1.4, coveBlend);
    }

    return h;
  }

  getTerrainNormal(x, z, outVec = null) {
    return computeTerrainNormal((px, pz) => this.getTerrainHeight(px, pz), x, z, outVec, 0.5);
  }

  _getTerrainColor(x, y, z, outColor) {
    // Cape Henry Rocky Granite Headland Cliff
    if (x > 48 && z < -80 && y > 0.8) {
      return outColor.setHex(y > 6.5 ? 0x8e969e : 0x6b747d);
    }

    // West Oceanfront Resort Concrete Boulevard & Sidewalk
    if (x < -68 && z < 84) {
      if (x < -74 && x > -84) return outColor.setHex(0x525c6b); // Resort avenue asphalt
      return outColor.setHex(0xe3d7c3); // Sunlit terrace stone
    }

    // SW Shipwreck Cove Lagoon & Wet Sand
    if (y < -0.65 && x < 20) return outColor.setHex(0x1f8fa8);

    // East Atlantic Wet Shoreline & Ocean Seabed
    if (x > 58) return outColor.setHex(0x127899);
    if (x > 46) return outColor.setHex(0xd4ad6e);

    // Warm Golden Virginia Beach Sand
    const sandMix = 0.5 + 0.5 * Math.sin(x * 0.06) * Math.cos(z * 0.05);
    outColor.setHex(0xf2d194);
    if (sandMix > 0.65) outColor.offsetHSL(0.0, 0.02, 0.025);
    return outColor;
  }

  /* =========================================================================
   * EXTENSIBILITY & QUERY API (Symmetric with CanopyWorld & ChristmasWorld)
   * ========================================================================= */
  addLandmark(id, pos) {
    if (typeof id === 'string' && id && pos) {
      this.landmarks[id] = pos.clone ? pos.clone() : new THREE.Vector3(pos.x || 0, pos.y || 0, pos.z || 0);
    }
  }

  getLandmark(id) {
    return this.landmarks[id] || null;
  }

  addWaterZone(cfg) {
    const zone = createWaterZone(cfg);
    this.waterZones.push(zone);
    return zone;
  }

  getWaterAt(x, y, z, out = null) {
    return queryWaterZones(this.waterZones, x, y, z, out || this._waterHitScratch);
  }

  setAmbientSpeed(mult = 1.0) {
    const n = Number(mult);
    if (Number.isFinite(n)) this.ambientSpeedScale = THREE.MathUtils.clamp(n, 0, 3.0);
  }

  setWaveIntensity(mult = 1.0) {
    const n = Number(mult);
    if (Number.isFinite(n)) this.waveIntensity = THREE.MathUtils.clamp(n, 0.2, 2.5);
  }

  getStats() {
    return {
      theme: this.theme,
      trees: this.trees.length,
      bouncers: this.bouncers.length,
      waterZones: this.waterZones.length,
      acornsTotal: this.acorns.length,
      acornsCollected: this.collectedAcorns,
      activeParticles: this._activeParticleCount,
      landmarks: Object.keys(this.landmarks).length
    };
  }

  registerUpdater(fn) {
    if (typeof fn === 'function' && this._customUpdaters.indexOf(fn) === -1) {
      this._customUpdaters.push(fn);
    }
    return () => this.unregisterUpdater(fn);
  }

  unregisterUpdater(fn) {
    const idx = this._customUpdaters.indexOf(fn);
    if (idx !== -1) this._customUpdaters.splice(idx, 1);
  }

  refreshProceduralTextures() {
    for (let i = 0; i < this._sharedTextures.length; i++) {
      this._sharedTextures[i].needsUpdate = true;
    }
  }

  getSurfaceHeightAt(x, z, maxY = Infinity) {
    let bestY = this.getTerrainHeight(x, z);

    const boxes = this.boxes;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const topY = b.y + b.hy;
      if (topY > maxY || topY <= bestY) continue;
      const maxSpan = b.hx + b.hz;
      const dx = x - b.x;
      if (Math.abs(dx) > maxSpan) continue;
      const dz = z - b.z;
      if (Math.abs(dz) > maxSpan) continue;

      const lx = dx * b.cos - dz * b.sin;
      const lz = dx * b.sin + dz * b.cos;
      if (Math.abs(lx) <= b.hx && Math.abs(lz) <= b.hz) {
        bestY = topY;
      }
    }

    const ramps = this.ramps;
    for (let i = 0; i < ramps.length; i++) {
      const r = ramps[i];
      const rBaseY = r.baseY || 0;
      if (rBaseY + r.height <= bestY) continue;
      const halfW = r.width * 0.5;
      const halfL = r.length * 0.5;
      const maxSpan = halfW + halfL;
      const dx = x - r.x;
      if (Math.abs(dx) > maxSpan) continue;
      const dz = z - r.z;
      if (Math.abs(dz) > maxSpan) continue;

      const lx = dx * r.cos - dz * r.sin;
      const lz = dx * r.sin + dz * r.cos;
      if (Math.abs(lx) <= halfW && Math.abs(lz) <= halfL) {
        const surfY = rBaseY + ((lz + halfL) / r.length) * r.height;
        if (surfY <= maxY && surfY > bestY) bestY = surfY;
      }
    }

    return bestY;
  }

  _trackGeo(geo) {
    this._sharedGeos.push(geo);
    return geo;
  }

  /**
   * Build a slender, wind-swept 4-blade coastal sea-oats tuft with subtle root-to-tip shading.
   */
  _createDuneGrassGeo() {
    const blades = [
      { ang: 0.12, h: 0.82, w: 0.095, lean: 0.34 },
      { ang: 1.68, h: 0.66, w: 0.088, lean: 0.30 },
      { ang: 3.12, h: 0.74, w: 0.092, lean: 0.32 },
      { ang: 4.66, h: 0.58, w: 0.082, lean: 0.28 }
    ];

    const positions = [];
    const colors = [];

    const pushVert = (x, y, z, cr, cg, cb) => {
      positions.push(x, y, z);
      colors.push(cr, cg, cb);
    };

    for (let i = 0; i < blades.length; i++) {
      const b = blades[i];
      const cos = Math.cos(b.ang);
      const sin = Math.sin(b.ang);
      // Slight gentle ocean-breeze lean inland (-X)
      const rot = (lx, ly, lz) => [lx * cos + lz * sin - ly * 0.14, ly, -lx * sin + lz * cos];

      const w = b.w;
      const h = b.h;
      const lean = b.lean;

      const rL = rot(-w, 0, 0);
      const rC = rot(0, 0, 0.032);
      const rR = rot(w, 0, 0);
      const mL = rot(-w * 0.58, h * 0.54, lean * 0.36);
      const mC = rot(0, h * 0.56, lean * 0.36 + 0.028);
      const mR = rot(w * 0.58, h * 0.54, lean * 0.36);
      const tip = rot(0, h, lean);

      // Subtle shadowed sandy-olive roots -> sun-bleached sea-oat tips
      const rootD = [0.46, 0.48, 0.38];
      const rootM = [0.54, 0.56, 0.45];
      const midC  = [0.84, 0.86, 0.76];
      const midS  = [0.92, 0.93, 0.82];
      const tipC  = [1.0,  0.98, 0.88];

      pushVert(rL[0], rL[1], rL[2], ...rootD);
      pushVert(rC[0], rC[1], rC[2], ...rootM);
      pushVert(mC[0], mC[1], mC[2], ...midS);

      pushVert(rL[0], rL[1], rL[2], ...rootD);
      pushVert(mC[0], mC[1], mC[2], ...midS);
      pushVert(mL[0], mL[1], mL[2], ...midC);

      pushVert(rC[0], rC[1], rC[2], ...rootM);
      pushVert(rR[0], rR[1], rR[2], ...rootD);
      pushVert(mR[0], mR[1], mR[2], ...midC);

      pushVert(rC[0], rC[1], rC[2], ...rootM);
      pushVert(mR[0], mR[1], mR[2], ...midC);
      pushVert(mC[0], mC[1], mC[2], ...midS);

      pushVert(mL[0], mL[1], mL[2], ...midC);
      pushVert(mC[0], mC[1], mC[2], ...midS);
      pushVert(tip[0], tip[1], tip[2], ...tipC);

      pushVert(mC[0], mC[1], mC[2], ...midS);
      pushVert(mR[0], mR[1], mR[2], ...midC);
      pushVert(tip[0], tip[1], tip[2], ...tipC);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return this._trackGeo(geo);
  }

  _createRadialSpriteTexture(size, c0, c1, c2) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const half = size * 0.5;
    const grad = ctx.createRadialGradient(half, half, 1, half, half, half);
    grad.addColorStop(0.0, c0);
    grad.addColorStop(0.45, c1);
    grad.addColorStop(1.0, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    this._sharedTextures.push(tex);
    return tex;
  }

  _addToScene(obj) {
    this.scene.add(obj);
    this._rootObjects.push(obj);
    return obj;
  }

  _mat(color, roughness = 0.84, metalness = 0.04, emissiveColor = null, emissiveInt = 0) {
    if (emissiveColor !== null) {
      return new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        flatShading: true,
        emissive: new THREE.Color(emissiveColor),
        emissiveIntensity: emissiveInt
      });
    }

    const colorHex = color instanceof THREE.Color ? color.getHex() : color;
    const key = `${colorHex}_${roughness}_${metalness}`;
    let mat = this._matCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness,
        metalness,
        flatShading: true
      });
      this._matCache.set(key, mat);
    }
    return mat;
  }

  _glowMat(color, intensity = 1.0) {
    const key = `glow_${color}_${intensity}`;
    let mat = this._matCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color,
        emissive: new THREE.Color(color),
        emissiveIntensity: intensity,
        roughness: 0.25,
        metalness: 0.1,
        flatShading: false
      });
      this._matCache.set(key, mat);
    }
    return mat;
  }

  _initParticlePool() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.04,
      flatShading: true
    });

    this.particleMesh = new THREE.InstancedMesh(this.particleGeo, mat, this.maxParticles);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;

    this.particles = [];
    this._activeParticleCount = 0;
    this._particleOverflowIdx = 0;
    this._particleColorDirty = false;

    this._dummy.scale.set(0, 0, 0);
    this._dummy.updateMatrix();
    this._colorScratch.setHex(0xffffff);

    for (let i = 0; i < this.maxParticles; i++) {
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
      this.particleMesh.setColorAt(i, this._colorScratch);
      this.particles.push({
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0,
        life: 0, maxLife: 1,
        baseScale: 1,
        colorHex: 0xffffff
      });
    }

    this.particleMesh.count = 0;
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this._addToScene(this.particleMesh);
  }

  _initShockwavePool() {
    this.shockwaves = [];
    this._shockwaveCursor = 0;

    for (let i = 0; i < BOARDWALK_CONFIG.shockwavePoolSize; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38e8ff,
        transparent: true,
        opacity: 0
      });
      const mesh = new THREE.Mesh(this._shockwaveGeo, mat);
      mesh.rotation.x = Math.PI / 2;
      mesh.visible = false;
      this._addToScene(mesh);

      this.shockwaves.push({
        mesh,
        mat,
        active: false,
        age: 0,
        maxAge: 0.58,
        speed: 20,
        baseScale: 1
      });
    }
  }

  addBox(x, y, z, hx, hy, hz, yaw = 0) {
    const box = { x, y, z, hx, hy, hz, yaw, cos: Math.cos(yaw), sin: Math.sin(yaw) };
    this.boxes.push(box);
    return box;
  }

  /* =========================================================================
   * 1. SCULPTED COASTLINE TERRAIN, 330M TIMBER BOARDWALK & ATLANTIC OCEAN
   * ========================================================================= */
  _buildCoastlineTerrainAndOcean() {
    const { minX, maxX, minZ, maxZ } = this.bounds;

    // Vertex-colored sculpted coastal heightmap (Terrace -> Boardwalk -> Dunes -> Ocean -> Cliff!)
    const terrainMesh = createTerrainMesh({
      bounds: this.bounds,
      skirt: 60,
      segmentsX: 184,
      segmentsZ: 192,
      getHeight: (x, z) => this.getTerrainHeight(x, z),
      getColor: (x, y, z, out) => this._getTerrainColor(x, y, z, out),
      uvTileMeters: 16,
      roughness: 0.94,
      flatShading: false
    });
    terrainMesh.userData.styleRole = 'terrainWorld';
    this._addToScene(terrainMesh);

    // Gleaming Atlantic Ocean Surface stretching far out to the Eastern Horizon!
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x1698bf,
      emissive: new THREE.Color(0x094e6e),
      emissiveIntensity: 0.3,
      roughness: 0.2,
      metalness: 0.16,
      flatShading: true
    });
    const oceanPlane = new THREE.Mesh(new THREE.PlaneGeometry(320, 520), oceanMat);
    oceanPlane.rotation.x = -Math.PI / 2;
    oceanPlane.position.set(214, -0.72, 0);
    oceanPlane.receiveShadow = true;
    oceanPlane.userData.skipInkMap = true;
    this._addToScene(oceanPlane);

    // Animated White Sea-Foam Wave Crest Ribbons rolling onto Virginia Beach!
    const foamGeo = this._trackGeo(new THREE.BoxGeometry(2.8, 0.06, 336));
    for (let i = 0; i < 5; i++) {
      const foamMat = new THREE.MeshBasicMaterial({
        color: 0xe6fbff,
        transparent: true,
        opacity: 0.65
      });
      const foam = new THREE.Mesh(foamGeo, foamMat);
      foam.position.set(58 + i * 22, -0.66, 0);
      this._addToScene(foam);
      this.oceanWaves.push({ mesh: foam, mat: foamMat, baseX: 54 + i * 24, phase: i * 1.25 });
    }

    // Atlantic Ocean Surf Water Zones (split cleanly around the SE dry sand Beach Volleyball Court at (58, 108)!)
    const surfCfg = {
      shape: 'plane',
      surfaceY: -0.65,
      depth: 0.6,
      clearance: 0.13,
      color: 0x29d4ff,
      foamColor: 0xeefbff
    };
    this.addWaterZone({ ...surfCfg, minX: 55.5, maxX: 220, minZ: -175, maxZ: 98.5 });
    this.addWaterZone({ ...surfCfg, minX: 55.5, maxX: 220, minZ: 117.5, maxZ: 175 });
    this.addWaterZone({ ...surfCfg, minX: 71.5, maxX: 220, minZ: 98.5, maxZ: 117.5 });

    // Iconic 330m Virginia Beach Timber Boardwalk Promenade & Painted Teal Bike Path!
    const boardMat = this._mat(0xc98d52, 0.88);
    const bikeLaneMat = this._mat(0x46798f, 0.86);
    const plazaStone = this._mat(0xdccbb2, 0.88);

    const centralPlaza = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 17.2, 0.08, 28), plazaStone);
    centralPlaza.position.y = 0.03;
    centralPlaza.receiveShadow = true;
    this._addToScene(centralPlaza);

    const walkLen = (maxZ - minZ) - 16;
    const mainWalk = new THREE.Mesh(new THREE.BoxGeometry(16, 0.08, walkLen), boardMat);
    mainWalk.position.set(0, 0.03, 0);
    mainWalk.receiveShadow = true;
    this._addToScene(mainWalk);

    const bikeLane = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.09, walkLen), bikeLaneMat);
    bikeLane.position.set(-10.2, 0.035, 0);
    bikeLane.receiveShadow = true;
    this._addToScene(bikeLane);

    // East-West Beach Promenade linking Bandshell -> King Neptune -> Fishing Pier Entrance
    const crossWalk = new THREE.Mesh(new THREE.BoxGeometry(84, 0.08, 9.0), boardMat);
    crossWalk.position.set(-10, 0.03, 0);
    crossWalk.receiveShadow = true;
    this._addToScene(crossWalk);

    // Terrain-Conforming Timber Perimeter Posts along West, North & South edges (East stays open to the Ocean!)
    const postMat = this._mat(0x8c592c, 0.9);
    const postGeo = this._trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 2.0, 7));
    const postSpots = [];
    const step = 8.0;

    for (let x = minX; x <= 74; x += step) {
      postSpots.push({ x, z: minZ }, { x, z: maxZ });
    }
    for (let z = minZ + step; z <= maxZ - step; z += step) {
      postSpots.push({ x: minX, z });
    }

    const postInst = new THREE.InstancedMesh(postGeo, postMat, postSpots.length);
    postInst.castShadow = true;
    for (let i = 0; i < postSpots.length; i++) {
      const p = postSpots[i];
      const gy = this.getTerrainHeight(p.x, p.z);
      this._dummy.position.set(p.x, gy + 0.95, p.z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      postInst.setMatrixAt(i, this._dummy.matrix);
    }
    postInst.instanceMatrix.needsUpdate = true;
    this._addToScene(postInst);

    // Distant Oceanfront Resort Skyline framing the far West backdrop (2 InstancedMeshes!)
    const resortColors = [0xffcad4, 0xffe5b4, 0xd4f0f7, 0xfff1d6, 0xe8d7f5];
    const resortMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, flatShading: true });
    const resortWinMat = this._glowMat(0xffe082, 0.95);
    const towerGeo = this._trackGeo(new THREE.BoxGeometry(18, 1, 16));
    const winBandGeo = this._trackGeo(new THREE.BoxGeometry(0.28, 1, 13.0));

    const resortCount = 12;
    const towerInst = new THREE.InstancedMesh(towerGeo, resortMat, resortCount);
    const winInst = new THREE.InstancedMesh(winBandGeo, resortWinMat, resortCount * 3);
    let wIdx = 0;

    for (let i = 0; i < resortCount; i++) {
      const rz = -152 + i * 28;
      const rx = minX - 24 - (i % 2) * 10;
      const gy = this.getTerrainHeight(rx, rz);
      const rh = 28 + (i % 4) * 12;

      this._dummy.position.set(rx, gy + rh * 0.5, rz);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(1, rh, 1);
      this._dummy.updateMatrix();
      towerInst.setMatrixAt(i, this._dummy.matrix);
      this._colorScratch.setHex(resortColors[i % resortColors.length]);
      towerInst.setColorAt(i, this._colorScratch);

      for (let f = 0; f < 3; f++) {
        this._dummy.position.set(rx + 9.15, gy + 7 + f * (rh * 0.25), rz);
        this._dummy.scale.set(1, 2.4, 1);
        this._dummy.updateMatrix();
        winInst.setMatrixAt(wIdx++, this._dummy.matrix);
      }
    }
    towerInst.instanceMatrix.needsUpdate = true;
    winInst.instanceMatrix.needsUpdate = true;
    if (towerInst.instanceColor) towerInst.instanceColor.needsUpdate = true;
    this._addToScene(towerInst);
    this._addToScene(winInst);

    // Warm Sunset Coastal Clouds (80 puffs batched into 1 InstancedMesh!)
    const cloudCount = 20;
    const cloudMat = this._mat(0xffdfd3, 1.0);
    const puffGeo = this._trackGeo(new THREE.DodecahedronGeometry(4.2, 0));
    this._cloudInst = new THREE.InstancedMesh(puffGeo, cloudMat, cloudCount * 4);
    this._cloudInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._cloudInst.frustumCulled = false;

    for (let i = 0; i < cloudCount; i++) {
      const cx = (Math.random() - 0.5) * 340 + 40;
      const cy = 54 + Math.random() * 20;
      const cz = (Math.random() - 0.5) * 340;
      this.clouds.push({
        x: cx,
        y: cy,
        z: cz,
        baseY: cy,
        speed: 0.75 + Math.random() * 0.85,
        phase: Math.random() * Math.PI * 2
      });
    }
    this._syncCloudInstances();
    this._addToScene(this._cloudInst);
  }

  _syncCloudInstances() {
    if (!this._cloudInst) return;
    let idx = 0;
    this._dummy.rotation.set(0, 0, 0);
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      for (let j = 0; j < 4; j++) {
        const s = j === 1 ? 1.4 : 1.0;
        this._dummy.position.set(c.x + (j - 1.5) * 3.2, c.y + (j % 2) * 0.9, c.z + (j % 2) * 1.1);
        this._dummy.scale.set(1.4 * s, 0.65 * s, 1.0 * s);
        this._dummy.updateMatrix();
        this._cloudInst.setMatrixAt(idx++, this._dummy.matrix);
      }
    }
    this._cloudInst.instanceMatrix.needsUpdate = true;
  }

  /* =========================================================================
   * 2. ICONIC CENTERPIECE: 27M VIRGINIA BEACH BRONZE KING NEPTUNE STATUE!
   * ========================================================================= */
  _buildKingNeptuneStatue() {
    const group = new THREE.Group();

    const marbleMat = this._mat(0xe6dfd5, 0.84);
    const bronzeDark = this._mat(0x4b5c4f, 0.45, 0.58);
    const bronzeWarm = this._mat(0x6e7d63, 0.42, 0.55);
    const verdigris = this._mat(0x3a9b8e, 0.52, 0.42);
    const goldTrident = this._glowMat(0xffd700, 0.95);
    const waterMat = this._mat(0x29d4ff, 0.2, 0.12, 0x00b4d8, 0.25);

    const outerBasin = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 8.4, 0.9, 20), marbleMat);
    outerBasin.position.y = 0.45;
    outerBasin.castShadow = true;
    outerBasin.receiveShadow = true;
    group.add(outerBasin);

    const waterPool = new THREE.Mesh(new THREE.CylinderGeometry(7.1, 7.1, 0.22, 20), waterMat);
    waterPool.position.y = 0.9;
    group.add(waterPool);

    const innerPlinth = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.2, 1.4, 14), marbleMat);
    innerPlinth.position.y = 0.7;
    innerPlinth.castShadow = true;
    innerPlinth.receiveShadow = true;
    group.add(innerPlinth);

    const seaRock = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4, 1), bronzeDark);
    seaRock.scale.set(1.05, 1.4, 1.05);
    seaRock.position.y = 4.6;
    seaRock.castShadow = true;
    group.add(seaRock);

    const turtleGeo = this._trackGeo(new THREE.SphereGeometry(0.95, 10, 8));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const critter = new THREE.Mesh(turtleGeo, i % 2 === 0 ? verdigris : bronzeWarm);
      critter.scale.set(1.25, 0.65, 1.6);
      critter.position.set(Math.cos(a) * 3.6, 2.3 + (i % 2) * 1.1, Math.sin(a) * 3.6);
      critter.rotation.set(-0.35, -a, 0);
      critter.castShadow = true;
      group.add(critter);
    }

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 1.75, 7.6, 12), bronzeWarm);
    torso.position.y = 11.4;
    torso.castShadow = true;
    group.add(torso);

    const chestArmor = new THREE.Mesh(new THREE.DodecahedronGeometry(2.55, 1), verdigris);
    chestArmor.scale.set(1.18, 0.95, 0.85);
    chestArmor.position.set(0, 13.6, 0.25);
    chestArmor.castShadow = true;
    group.add(chestArmor);

    const cape = new THREE.Mesh(new THREE.ConeGeometry(3.8, 10.5, 8, 1, true, 0, Math.PI * 1.15), bronzeDark);
    cape.position.set(0, 10.8, -1.6);
    cape.rotation.y = Math.PI * 0.42;
    cape.castShadow = true;
    group.add(cape);

    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 4.4, 6, 10), bronzeWarm);
    armL.position.set(-2.9, 12.2, 0.6);
    armL.rotation.set(0.3, 0, 0.42);
    armL.castShadow = true;
    group.add(armL);

    const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 4.8, 6, 10), bronzeWarm);
    armR.position.set(3.2, 16.0, 0.5);
    armR.rotation.set(-0.2, 0, -0.45);
    armR.castShadow = true;
    group.add(armR);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75, 1), bronzeWarm);
    head.position.set(0, 17.6, 0.2);
    head.castShadow = true;
    group.add(head);

    const beard = new THREE.Mesh(new THREE.ConeGeometry(1.7, 4.4, 8), verdigris);
    beard.rotation.x = Math.PI;
    beard.position.set(0, 15.0, 1.35);
    beard.castShadow = true;
    group.add(beard);

    const crownBand = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.24, 8, 18), goldTrident);
    crownBand.rotation.x = Math.PI / 2;
    crownBand.position.set(0, 19.1, 0.2);
    group.add(crownBand);

    const spikeGeo = this._trackGeo(new THREE.ConeGeometry(0.32, 1.25, 5));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(spikeGeo, goldTrident);
      sp.position.set(Math.cos(a) * 1.45, 19.8, 0.2 + Math.sin(a) * 1.45);
      group.add(sp);
    }

    const tridentGroup = new THREE.Group();
    tridentGroup.position.set(4.5, 14.5, 0.6);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 17.5, 10), goldTrident);
    shaft.castShadow = true;
    tridentGroup.add(shaft);

    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.42, 0.42), goldTrident);
    crossBar.position.y = 8.9;
    tridentGroup.add(crossBar);

    const midProng = new THREE.Mesh(new THREE.ConeGeometry(0.38, 4.2, 6), goldTrident);
    midProng.position.y = 11.2;
    tridentGroup.add(midProng);

    for (const sx of [-1.55, 1.55]) {
      const sideProng = new THREE.Mesh(new THREE.ConeGeometry(0.32, 3.2, 6), goldTrident);
      sideProng.position.set(sx, 10.6, 0);
      sideProng.rotation.z = -sx * 0.1;
      tridentGroup.add(sideProng);
    }

    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.1, 8, 24), this._glowMat(0x38e8ff, 1.5));
    halo.position.y = 10.8;
    tridentGroup.add(halo);
    this.neptuneTridentCrown = halo;

    group.add(tridentGroup);

    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.6 + i * 1.6, 0.09, 5, 22),
        new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.72 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.06;
      group.add(ring);
      this.fountainRings.push({ mesh: ring, phase: i * Math.PI });
    }

    const dropGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.15, 0));
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xd8f8ff, transparent: true, opacity: 0.85 });
    const dropCount = BOARDWALK_CONFIG.fountainDropletCount;
    for (let i = 0; i < dropCount; i++) {
      const drop = new THREE.Mesh(dropGeo, dropMat);
      group.add(drop);
      this.fountainDroplets.push({
        mesh: drop,
        angle: (i / dropCount) * Math.PI * 2,
        phase: (i / dropCount) + (i % 3) * 0.13,
        spread: 2.8 + (i % 3) * 0.85
      });
    }

    this._addToScene(group);

    // Two-tier fountain collider: ankle-deep outer water basin (topY = 1.0m) + central dry marble plinth (topY = 1.4m)
    this.addBox(0, 0.5, 0, 6.9, 0.5, 6.9, 0);
    this.addBox(0, 0.7, 0, 4.2, 0.7, 4.2, 0);
    this.addWaterZone({
      shape: 'circle',
      x: 0,
      z: 0,
      radius: 6.85,
      innerRadius: 4.35,
      surfaceY: 1.03,
      depth: 0.28,
      clearance: 0.22,
      color: 0x29d4ff,
      foamColor: 0xeefbff
    });
    this.trees.push({
      type: 'neptune',
      x: 0,
      z: 0,
      baseY: 1.4,
      radius: 2.25,
      height: 21.5,
      topY: 21.5,
      canopyY: 22.8,
      canopyRadius: 4.5
    });
  }

  /* =========================================================================
   * 3. 165M VIRGINIA BEACH FISHING PIER & TWO-STORY OCEAN PAVILION!
   * ========================================================================= */
  _buildVirginiaBeachFishingPier() {
    const pierWood = this._mat(0xa87442, 0.9);
    const pilingMat = this._mat(0x5e3e24, 0.94);
    const roofTeal = this._mat(0x1f8a9c, 0.75);
    const wallCream = this._mat(0xfff1d6, 0.84);
    const neonPink = this._glowMat(0xff4d8d, 1.35);
    const neonCyan = this._glowMat(0x38e8ff, 1.35);
    const winWarm = this._glowMat(0xffe082, 1.35);

    const g = new THREE.Group();

    // Sweeping 160m Elevated Fishing Pier Deck (x: 28..188, y = 4.5m!)
    const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(160, 0.52, 12.0), pierWood);
    pierDeck.position.set(108, 4.24, 0);
    pierDeck.castShadow = true;
    pierDeck.receiveShadow = true;
    g.add(pierDeck);

    // Mid-Pier Widened Fishing Overlook Deck (x = 112, z = 0)
    const midDeck = new THREE.Mesh(new THREE.BoxGeometry(18, 0.54, 20), pierWood);
    midDeck.position.set(112, 4.24, 0);
    midDeck.castShadow = true;
    midDeck.receiveShadow = true;
    g.add(midDeck);

    // Grand Ocean-Tip Pavilion Platform (x = 176, z = 0)
    const tipDeck = new THREE.Mesh(new THREE.BoxGeometry(24, 0.56, 24), pierWood);
    tipDeck.position.set(176, 4.24, 0);
    tipDeck.castShadow = true;
    tipDeck.receiveShadow = true;
    g.add(tipDeck);

    // Batched Timber Pilings marching out into the Atlantic Ocean!
    const pilingPositions = [];
    for (let px = 34; px <= 186; px += 12) {
      if (px >= 54 && px <= 68) continue; // Wide underpass for the beach Lifeguard Buggy!
      pilingPositions.push({ x: px, z: -5.2 }, { x: px, z: 5.2 });
    }
    const pilingGeo = this._trackGeo(new THREE.CylinderGeometry(0.34, 0.42, 5.4, 8));
    const pilingInst = new THREE.InstancedMesh(pilingGeo, pilingMat, pilingPositions.length);
    pilingInst.castShadow = true;
    for (let i = 0; i < pilingPositions.length; i++) {
      this._dummy.position.set(pilingPositions[i].x, 1.6, pilingPositions[i].z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      pilingInst.setMatrixAt(i, this._dummy.matrix);
    }
    pilingInst.instanceMatrix.needsUpdate = true;
    g.add(pilingInst);

    // Batched Timber Handrail Stanchion Posts anchoring the twin 160m Fishing Pier grind rails!
    const railPostSpots = [];
    for (let px = 30; px <= 186; px += 6.5) {
      if (px >= 169 && px <= 183) continue; // Leave Bait Shack walls unobstructed
      railPostSpots.push({ x: px, z: -5.85 }, { x: px, z: 5.85 });
    }
    const railPostGeo = this._trackGeo(new THREE.BoxGeometry(0.18, 1.15, 0.18));
    const railPostInst = new THREE.InstancedMesh(railPostGeo, pilingMat, railPostSpots.length);
    railPostInst.castShadow = true;
    for (let i = 0; i < railPostSpots.length; i++) {
      this._dummy.position.set(railPostSpots[i].x, 5.06, railPostSpots[i].z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      railPostInst.setMatrixAt(i, this._dummy.matrix);
    }
    railPostInst.instanceMatrix.needsUpdate = true;
    g.add(railPostInst);

    // Two-Story Pier Bait, Arcade & Ocean Overlook Pavilion (x = 176, y = 4.5, z = 0)
    const shack = new THREE.Group();
    shack.position.set(176, 4.5, 0);

    const sBody = new THREE.Mesh(new THREE.BoxGeometry(11.0, 5.4, 12.6), wallCream);
    sBody.position.y = 2.7;
    sBody.castShadow = true;
    sBody.receiveShadow = true;
    shack.add(sBody);

    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.45, 13.8), pierWood);
    upperDeck.position.y = 5.55;
    shack.add(upperDeck);

    const cupola = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.2, 7.2), wallCream);
    cupola.position.y = 7.3;
    cupola.castShadow = true;
    shack.add(cupola);

    const sRoof = new THREE.Mesh(new THREE.ConeGeometry(6.4, 2.8, 4), roofTeal);
    sRoof.position.y = 10.3;
    sRoof.rotation.y = Math.PI / 4;
    sRoof.castShadow = true;
    shack.add(sRoof);

    const sSign = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.05, 8.2), neonPink);
    sSign.position.set(-5.65, 4.5, 0);
    shack.add(sSign);

    const upperNeon = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.65, 5.4), neonCyan);
    upperNeon.position.set(-3.55, 8.2, 0);
    shack.add(upperNeon);

    const sWin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.8, 5.2), winWarm);
    sWin.position.set(-5.6, 2.2, 0);
    shack.add(sWin);

    g.add(shack);
    this._addToScene(g);

    // Walkable 160m Pier Deck, Mid Overlook, Tip Platform & Pavilion Colliders
    this.addBox(108, 4.24, 0, 80.0, 0.28, 6.0, 0);
    this.addBox(112, 4.24, 0, 9.0, 0.28, 10.0, 0);
    this.addBox(176, 4.24, 0, 12.0, 0.28, 12.0, 0);
    this.addBox(176, 7.2, 0, 5.6, 2.75, 6.4, 0);
    this.addBox(176, 11.8, 0, 3.6, 1.75, 3.8, 0);

    // Wide Timber Ramp leading smoothly from Boardwalk up onto the Fishing Pier!
    this.addRamp({ x: 23.5, z: 0, width: 8.0, length: 9.6, height: 4.5, yaw: Math.PI * 0.5 });

    // Pier Kicker Ramp launching straight off the Mid-Pier over the Giant Orca!
    this.addRamp({ x: 112, z: 7.5, baseY: 4.5, width: 4.4, length: 6.4, height: 2.2, yaw: 0 });

    // Giant Bouncy Inflatable Orca & Deep-Ocean Surf Buoy floating on the Atlantic waterline beside the Pier!
    this.orcaBouncer = this.addBouncer({
      kind: 'orca',
      name: 'INFLATABLE ORCA BOING',
      x: 116,
      z: 24,
      r: 3.6,
      baseY: -0.52,
      bounceVel: 31.0
    });

    this.buoyBouncer = this.addBouncer({
      kind: 'trampoline',
      name: 'OCEAN BUOY BOING',
      x: 146,
      z: -24,
      baseY: -0.45,
      r: 3.3,
      padColor: 0xffbe0b,
      bounceVel: 30.5
    });
  }

  /* =========================================================================
   * 4. CAPE HENRY STRIPED LIGHTHOUSE ATOP THE +9.5M ROCKY GRANITE CLIFF!
   * ========================================================================= */
  _buildCapeHenryLighthouseCliff() {
    const lx = 96;
    const lz = -124;
    const cliffY = this.getTerrainHeight(lx, lz);
    const root = new THREE.Group();
    root.position.set(lx, cliffY, lz);

    const blackMat = this._mat(0x1f2630, 0.72);
    const whiteMat = this._mat(0xfaf8f2, 0.78);
    const redCap = this._mat(0xd62828, 0.65);
    const glassGlow = this._glowMat(0xfff3b0, 1.85);
    const rockMat = this._mat(0x7c7b74, 0.92);

    const rocks = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.8, 2.2, 10), rockMat);
    rocks.position.y = 0.5;
    rocks.receiveShadow = true;
    root.add(rocks);

    const segGeo = this._trackGeo(new THREE.CylinderGeometry(2.6, 2.95, 3.0, 8));
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(segGeo, i % 2 === 0 ? whiteMat : blackMat);
      seg.position.y = 2.9 + i * 3.0;
      const taper = 1 - i * 0.055;
      seg.scale.set(taper, 1, taper);
      seg.castShadow = true;
      seg.receiveShadow = true;
      root.add(seg);
    }

    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.2, 0.65, 12), blackMat);
    gallery.position.y = 19.4;
    gallery.castShadow = true;
    gallery.receiveShadow = true;
    root.add(gallery);

    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.85, 2.8, 10), glassGlow);
    lantern.position.y = 21.1;
    root.add(lantern);

    const dome = new THREE.Mesh(new THREE.ConeGeometry(2.3, 2.2, 10), redCap);
    dome.position.y = 23.5;
    dome.castShadow = true;
    root.add(dome);

    const beaconPivot = new THREE.Group();
    beaconPivot.position.y = 21.1;
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff5b8,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const beamGeo = this._trackGeo(new THREE.ConeGeometry(4.2, 46, 12, 1, true));
    for (const dir of [-1, 1]) {
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.rotation.z = dir * (Math.PI / 2);
      beam.position.x = dir * 23.5;
      beam.userData.skipToon = true;
      beam.userData.skipInkOutline = true;
      beaconPivot.add(beam);
    }
    root.add(beaconPivot);
    this.lighthouseBeacon = beaconPivot;

    this._addToScene(root);

    this.addBox(lx, cliffY + 0.7, lz, 6.4, 0.85, 6.4, 0);
    this.addBox(lx, cliffY + 19.4, lz, 4.2, 0.35, 4.2, 0);
    this.trees.push({
      type: 'lighthouse',
      x: lx,
      z: lz,
      baseY: cliffY + 1.4,
      radius: 2.7,
      height: cliffY + 19.0,
      topY: cliffY + 19.0,
      canopyY: cliffY + 19.75,
      canopyRadius: 4.4
    });

    // Cliffside launch ramp firing South off the Cape Henry Headland toward the Fishing Pier!
    this.addRamp({ x: lx - 10, z: lz + 18, width: 5.0, length: 7.8, height: 2.8, yaw: 0.15 });
  }

  /* =========================================================================
   * 5. NEPTUNE'S PARK BANDSHELL & BOARDWALK SURF SHACK VILLAGE (decks[0..5])
   * ========================================================================= */
  _buildNeptunesParkBandshellAndShacks() {
    const bx = -44;
    const bz = -14;
    const band = new THREE.Group();
    band.position.set(bx, 0, bz);
    band.rotation.y = Math.PI * 0.42;

    const stageWood = this._mat(0xb87a42, 0.86);
    const shellWhite = this._mat(0xfff5e8, 0.8);
    const neonCyan = this._glowMat(0x38e8ff, 1.35);
    const speakerDark = this._mat(0x1f252e, 0.75);

    const stage = new THREE.Mesh(new THREE.BoxGeometry(13, 1.2, 9), stageWood);
    stage.position.y = 0.6;
    stage.castShadow = true;
    stage.receiveShadow = true;
    band.add(stage);

    const arch = new THREE.Mesh(
      new THREE.CylinderGeometry(6.4, 6.8, 7.6, 14, 1, false, 0, Math.PI),
      shellWhite
    );
    arch.rotation.set(0, Math.PI * 0.5, Math.PI * 0.5);
    arch.position.set(0, 1.2, -0.8);
    arch.castShadow = true;
    band.add(arch);

    const archTrim = new THREE.Mesh(
      new THREE.TorusGeometry(6.55, 0.22, 8, 24, Math.PI),
      neonCyan
    );
    archTrim.position.set(0, 1.2, 3.0);
    band.add(archTrim);

    const spkGeo = this._trackGeo(new THREE.BoxGeometry(1.6, 2.8, 1.5));
    for (const sx of [-5.2, 5.2]) {
      const spk = new THREE.Mesh(spkGeo, speakerDark);
      spk.position.set(sx, 2.6, 2.2);
      spk.castShadow = true;
      band.add(spk);
    }

    this._addToScene(band);
    this.addBox(bx, 0.6, bz, 6.5, 0.6, 4.6, Math.PI * 0.42);
    this.addBox(bx, 6.8, bz, 5.0, 0.85, 3.8, Math.PI * 0.42);

    const shacks = [
      { x: -32, z: -42, w: 10.0, h: 4.8, d: 7.6, wall: 0xffd6e0, roof: 0x38e8ff, yaw:  0.18 }, // decks[0]
      { x: -34, z:  34, w: 10.2, h: 5.0, d: 7.8, wall: 0xfff1c9, roof: 0xff6b35, yaw: -0.22 }, // decks[1]
      { x:  24, z:  42, w: 10.6, h: 5.2, d: 8.0, wall: 0xd8f3dc, roof: 0xff4d8d, yaw: -0.32 }, // decks[2]
      { x:  24, z: -42, w:  9.8, h: 4.8, d: 7.4, wall: 0xd4e4f7, roof: 0xffbe0b, yaw:  0.28 }  // decks[3]
    ];

    const winGlow = this._glowMat(0xffe082, 1.3);
    const eaveGlow = this._glowMat(0xffbe0b, 1.15);
    const winGeo = this._trackGeo(new THREE.BoxGeometry(2.4, 1.7, 0.22));
    const boardGeo = this._trackGeo(new THREE.CapsuleGeometry(0.32, 1.8, 5, 8));

    for (let i = 0; i < shacks.length; i++) {
      const s = shacks[i];
      const gy = this.getTerrainHeight(s.x, s.z);
      const g = new THREE.Group();
      g.position.set(s.x, gy, s.z);
      g.rotation.y = s.yaw;

      const body = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), this._mat(s.wall, 0.84));
      body.position.y = s.h * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(s.w + 1.0, 0.65, s.d + 1.0), this._mat(s.roof, 0.72));
      roof.position.y = s.h + 0.32;
      roof.castShadow = true;
      g.add(roof);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(s.w + 1.12, 0.2, s.d + 1.12), eaveGlow);
      trim.position.y = s.h + 0.05;
      g.add(trim);

      const win = new THREE.Mesh(winGeo, winGlow);
      win.position.set(0, s.h * 0.52, s.d * 0.5 + 0.06);
      g.add(win);

      const sb = new THREE.Mesh(boardGeo, this._mat(SURFBOARD_COLORS[i % SURFBOARD_COLORS.length], 0.4));
      sb.scale.set(1.0, 1.0, 0.28);
      sb.position.set(s.w * 0.5 + 0.45, 1.2, s.d * 0.22);
      sb.rotation.z = 0.24;
      g.add(sb);

      this._addToScene(g);
      this.addBox(s.x, gy + s.h * 0.5 + 0.3, s.z, s.w * 0.5 + 0.3, s.h * 0.5 + 0.35, s.d * 0.5 + 0.3, s.yaw);
      this.decks.push({ x: s.x, y: gy + s.h + 2.2, z: s.z, deckTopY: gy + s.h + 0.65 });
    }

    // Push Bandshell & Ocean-Tip Pier Pavilion as decks[4] & decks[5]!
    this.decks.push({ x: bx, y: 8.6, z: bz, deckTopY: 7.65 });
    this.decks.push({ x: 176, y: 14.0, z: 0, deckTopY: 13.55 });
  }

  /* =========================================================================
   * 6. WEST ELEVATED OCEANFRONT RESORT STRIP (+4.6m): PARKING GARAGE & HOTELS!
   * ========================================================================= */
  _buildWestOceanfrontResortStrip() {
    const ty = 4.6;
    const concreteMat = this._mat(0xd8d3c8, 0.85);
    const deckGrey = this._mat(0x7c8694, 0.88);
    const coralHotel = this._mat(0xffcad4, 0.8);
    const tealTrim = this._glowMat(0x38e8ff, 1.3);
    const goldTrim = this._glowMat(0xffbe0b, 1.3);
    const waterMat = this._mat(0x29d4ff, 0.18, 0.12, 0x00b4d8, 0.35);

    // 1. 3-Story Coastal Parking Garage (-94, +4.6, 48) with Open Rooftop Launch Deck!
    const gx = -94;
    const gz = 48;
    const garage = new THREE.Group();
    garage.position.set(gx, ty, gz);

    const parapetNSGeo = this._trackGeo(new THREE.BoxGeometry(18.2, 0.72, 0.45));
    const parapetEWGeo = this._trackGeo(new THREE.BoxGeometry(0.45, 0.72, 26.0));
    const roofMidCurbGeo = this._trackGeo(new THREE.BoxGeometry(0.45, 0.72, 4.8));

    for (let fl = 0; fl < 3; fl++) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(18, 0.6, 26), fl === 2 ? deckGrey : concreteMat);
      slab.position.y = fl * 3.6 + 0.3;
      slab.castShadow = true;
      slab.receiveShadow = true;
      garage.add(slab);

      // Hollow perimeter parapet curbs (leaves the 3rd-floor deck completely open & flush!)
      const pY = fl * 3.6 + 0.96;
      const pN = new THREE.Mesh(parapetNSGeo, concreteMat);
      pN.position.set(0, pY, -12.88);
      const pS = new THREE.Mesh(parapetNSGeo, concreteMat);
      pS.position.set(0, pY, 12.88);
      const pW = new THREE.Mesh(parapetEWGeo, concreteMat);
      pW.position.set(-8.88, pY, 0);
      garage.add(pN, pS, pW);

      if (fl < 2) {
        const pE = new THREE.Mesh(parapetEWGeo, concreteMat);
        pE.position.set(8.88, pY, 0);
        garage.add(pE);
      } else {
        // On the walkable roof, leave East ramp entrance (z=+8) & launch kicker (z=-5) wide open!
        const pEMid = new THREE.Mesh(roofMidCurbGeo, concreteMat);
        pEMid.position.set(8.88, pY, 2.2);
        garage.add(pEMid);
      }
    }

    const colGeo = this._trackGeo(new THREE.BoxGeometry(0.8, 7.6, 0.8));
    for (const cx of [-8.2, 0, 8.2]) {
      for (const cz of [-12, 0, 12]) {
        const col = new THREE.Mesh(colGeo, concreteMat);
        col.position.set(cx, 3.8, cz);
        garage.add(col);
      }
    }

    const garageSign = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.4, 12), tealTrim);
    garageSign.position.set(9.2, 8.6, 0);
    garage.add(garageSign);

    this._addToScene(garage);
    // Solid parking garage collider up to the walkable 3rd-floor roof (y = ty + 7.8 = 12.4m!)
    this.addBox(gx, ty + 3.9, gz, 9.1, 3.9, 13.1, 0);

    // Drive-up Concrete Ramp climbing flush onto the Parking Garage Roof + Rooftop Launch Kicker!
    this.addRamp({ x: gx + 16.2, z: gz + 8, baseY: ty - 0.32, width: 5.4, length: 14.0, height: 8.12, yaw: -Math.PI * 0.5 });
    this.addRamp({ x: gx + 4.5, z: gz - 5, baseY: ty + 7.8, width: 5.0, length: 7.4, height: 2.6, yaw: Math.PI * 0.5 });
    this.addGoldenAcorn(new THREE.Vector3(gx, ty + 11.2, gz));

    // 2. Oceanfront Boutique Resort Hotel with Rooftop Pool! (-96, +4.6, -54)
    const hx = -96;
    const hz = -54;
    const hotel = new THREE.Group();
    hotel.position.set(hx, ty, hz);

    const hBody = new THREE.Mesh(new THREE.BoxGeometry(18, 9.6, 26), coralHotel);
    hBody.position.y = 4.8;
    hBody.castShadow = true;
    hBody.receiveShadow = true;
    hotel.add(hBody);

    const hNeon = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.8, 22), goldTrim);
    hNeon.position.set(9.15, 9.2, 0);
    hotel.add(hNeon);

    // Sparkling Rooftop Infinity Pool at y = ty + 9.6 = 14.2m!
    const roofPool = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.55, 16.5), waterMat);
    roofPool.position.set(1.5, 9.85, 0);
    hotel.add(roofPool);

    this._addToScene(hotel);
    this.addBox(hx, ty + 4.9, hz, 9.1, 4.9, 13.1, 0);
    this.addWaterZone({
      shape: 'box',
      x: hx + 1.5,
      z: hz,
      hx: 5.35,
      hz: 8.1,
      surfaceY: ty + 10.13,
      depth: 0.5,
      clearance: 0.25,
      color: 0x38e8ff,
      foamColor: 0xf0fcff
    });

    // Giant Bouncy Rooftop Pool Floatie launching off the Hotel Roof!
    this.hotelPoolFloatie = this.addBouncer({
      kind: 'orca',
      name: 'ROOFTOP POOL BOING',
      x: hx + 1.5,
      z: hz,
      baseY: ty + 10.3,
      r: 3.0,
      bounceVel: 28.0
    });
    this.addGoldenAcorn(new THREE.Vector3(hx + 1.5, ty + 16.5, hz));

    // Twin wide Boulevard Stair-Ramps spanning cleanly from the Boardwalk (x=-54) to the West Terrace (x=-74)!
    this.addRamp({ x: -64, z:  16, baseY: 0, width: 6.2, length: 20.0, height: 4.6, yaw: -Math.PI * 0.5 });
    this.addRamp({ x: -64, z: -48, baseY: 0, width: 6.2, length: 20.0, height: 4.6, yaw: -Math.PI * 0.5 });
  }

  /* =========================================================================
   * 7. OUTER COASTAL DISTRICTS (PIRATE COVE, BEACH VOLLEYBALL & TIKI VILLAGE)
   * ========================================================================= */
  _buildOuterCoastalDistricts() {
    // 1. SW Shipwreck Pirate Cove Lagoon (-74, -1.4, 124)
    const px = -74;
    const pz = 124;
    const shipYaw = 0.55;
    const ship = new THREE.Group();
    ship.position.set(px, -1.2, pz);
    ship.rotation.y = shipYaw;

    const hullWood = this._mat(0x6e3f23, 0.9);
    const deckWood = this._mat(0xb87a42, 0.86);
    const sailCream = this._mat(0xfff5e4, 0.85);
    const goldMat = this._glowMat(0xffd700, 0.7);
    const coveWaterMat = this._mat(0x21b8d4, 0.2, 0.12, 0x0096c7, 0.25);

    const lagoonWater = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 0.25, 24), coveWaterMat);
    lagoonWater.position.set(px, -1.15, pz);
    this._addToScene(lagoonWater);
    this.addWaterZone({
      shape: 'circle',
      x: px,
      z: pz,
      radius: 23.5,
      surfaceY: -1.02,
      depth: 0.65,
      clearance: 0.14,
      color: 0x21b8d4,
      foamColor: 0xe6fbff
    });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 16.5), hullWood);
    hull.position.y = 1.8;
    hull.castShadow = true;
    hull.receiveShadow = true;
    ship.add(hull);

    const bow = new THREE.Mesh(new THREE.ConeGeometry(4.2, 5.2, 4), hullWood);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.position.set(0, 2.2, 10.6);
    bow.castShadow = true;
    ship.add(bow);

    const poopDeck = new THREE.Mesh(new THREE.BoxGeometry(7.0, 2.0, 5.2), deckWood);
    poopDeck.position.set(0, 4.4, -5.4);
    poopDeck.castShadow = true;
    ship.add(poopDeck);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 15.5, 8), hullWood);
    mast.position.set(0, 9.5, 0.5);
    mast.castShadow = true;
    ship.add(mast);

    const sail = new THREE.Mesh(new THREE.BoxGeometry(7.6, 5.4, 0.2), sailCream);
    sail.position.set(0, 11.2, 1.0);
    sail.castShadow = true;
    ship.add(sail);

    const crowsNest = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.2, 1.1, 8), hullWood);
    crowsNest.position.set(0, 15.2, 0.5);
    ship.add(crowsNest);

    const flagPivot = new THREE.Group();
    flagPivot.position.set(0, 17.2, 0.5);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 0.08), this._mat(0x1b1e26, 0.7));
    flag.position.x = 1.3;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), goldMat);
    skull.position.set(1.3, 0, 0.06);
    flagPivot.add(flag, skull);
    ship.add(flagPivot);
    this.pirateFlag = flagPivot;

    this._addToScene(ship);

    const sinS = Math.sin(shipYaw);
    const cosS = Math.cos(shipYaw);
    this.addBox(px, 0.6, pz, 3.7, 1.8, 8.4, shipYaw);
    // Raised stern poopDeck transformed into rotated ship world space!
    this.addBox(px + sinS * -5.4, 3.2, pz + cosS * -5.4, 3.5, 1.0, 2.6, shipYaw);
    this.addRamp({ x: px + 14, z: pz - 8, width: 4.6, length: 7.4, height: 3.4, yaw: -1.0 });
    this.addGoldenAcorn(new THREE.Vector3(px + sinS * 0.5, 15.4, pz + cosS * 0.5));

    // 2. SE Beach Volleyball & Mega Trampoline Sand Arena (58, 0, 108)
    const vx = 58;
    const vz = 108;
    const vy = this.getTerrainHeight(vx, vz);
    const court = new THREE.Mesh(
      new THREE.BoxGeometry(26, 0.14, 18),
      this._mat(0xffe4aa, 0.94)
    );
    court.position.set(vx, vy + 0.05, vz);
    court.receiveShadow = true;
    this._addToScene(court);

    this.addFence({ x: vx, z: vz, baseY: vy, length: 16.0, height: 3.6, thickness: 0.4, yaw: 0 });
    this.addBouncer({
      kind: 'trampoline',
      name: 'MEGA TRAMPOLINE',
      x: vx - 9.0,
      z: vz,
      baseY: vy,
      r: 3.4,
      padColor: 0xff4d6d,
      bounceVel: 30.0
    });
    this.addRamp({ x: vx + 9.0, z: vz, baseY: vy, width: 4.8, length: 7.2, height: 2.9, yaw: -Math.PI * 0.5 });
    this.addGoldenAcorn(new THREE.Vector3(vx, vy + 5.6, vz));

    // 3. NW Sunset Tiki Lounge & Surf Pavilion on the West Resort Terrace (-92, +4.6, -118)
    const tx = -92;
    const tz = -118;
    const ty = this.getTerrainHeight(tx, tz);
    const tiki = new THREE.Group();
    tiki.position.set(tx, ty, tz);

    const thatchMat = this._mat(0xd9a852, 0.92);
    const bambooMat = this._mat(0x9c6e38, 0.88);
    const tikiDeck = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.8, 1.0, 10), bambooMat);
    tikiDeck.position.y = 0.5;
    tikiDeck.receiveShadow = true;
    tiki.add(tikiDeck);

    const tPostGeo = this._trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 5.2, 7));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = new THREE.Mesh(tPostGeo, bambooMat);
      p.position.set(Math.cos(a) * 6.8, 3.5, Math.sin(a) * 6.8);
      p.castShadow = true;
      tiki.add(p);
    }

    const tikiRoof = new THREE.Mesh(new THREE.ConeGeometry(9.4, 3.8, 10), thatchMat);
    tikiRoof.position.y = 7.8;
    tikiRoof.castShadow = true;
    tiki.add(tikiRoof);

    this._addToScene(tiki);
    this.addBox(tx, ty + 0.5, tz, 7.6, 0.5, 7.6, 0);
    this.addBox(tx, ty + 6.8, tz, 6.0, 0.85, 6.0, 0);
    this.addRamp({ x: tx + 13.5, z: tz + 5, width: 4.6, length: 7.2, height: 2.8, yaw: -1.1 });
    this.addGoldenAcorn(new THREE.Vector3(tx, ty + 10.8, tz));
  }

  /* =========================================================================
   * 8. BOARDWALK SNACK TABLES, HANGING TIKI HOOKS & SANDCASTLE SPOTS
   * ========================================================================= */
  addBoardwalkTable(cfg) {
    if (!this._tableGeos) {
      this._tableGeos = {
        top: this._trackGeo(new THREE.BoxGeometry(3.8, 0.22, 1.9)),
        bench: this._trackGeo(new THREE.BoxGeometry(3.6, 0.16, 0.52)),
        leg: this._trackGeo(new THREE.BoxGeometry(0.18, 1.2, 0.18))
      };
    }

    const gy = Number.isFinite(cfg.baseY) ? cfg.baseY : this.getTerrainHeight(cfg.x, cfg.z);
    const rot = cfg.rot || 0;
    const woodMat = this._mat(0xd49a5e, 0.86);
    const accentMat = this._mat(0x2a9d8f, 0.78);
    const g = new THREE.Group();
    g.position.set(cfg.x, gy, cfg.z);
    g.rotation.y = rot;

    const top = new THREE.Mesh(this._tableGeos.top, accentMat);
    top.position.y = 1.15;
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);

    for (const bz of [-1.42, 1.42]) {
      const bench = new THREE.Mesh(this._tableGeos.bench, woodMat);
      bench.position.set(0, 0.62, bz);
      bench.castShadow = true;
      g.add(bench);
    }

    for (const lx of [-1.35, 1.35]) {
      for (const lz of [-0.62, 0.62]) {
        const leg = new THREE.Mesh(this._tableGeos.leg, woodMat);
        leg.position.set(lx, 0.58, lz);
        g.add(leg);
      }
    }

    this._addToScene(g);
    this.addBox(cfg.x, gy + 0.62, cfg.z, 1.92, 0.64, 1.0, rot);
    const tbl = { x: cfg.x, y: gy + 1.26, z: cfg.z, rot };
    this.picnicTables.push(tbl);
    return tbl;
  }

  addShepherdHook(h) {
    if (!this._hookGeos) {
      this._hookGeos = {
        staff: this._trackGeo(new THREE.CylinderGeometry(0.07, 0.09, 4.6, 7)),
        arc: this._trackGeo(new THREE.TorusGeometry(0.55, 0.06, 6, 12, Math.PI))
      };
    }
    const gy = this.getTerrainHeight(h.x, h.z);
    const bambooMat = this._mat(0x8c592c, 0.85);
    const g = new THREE.Group();
    g.position.set(h.x, gy, h.z);
    const staff = new THREE.Mesh(this._hookGeos.staff, bambooMat);
    staff.position.y = 2.3;
    staff.castShadow = true;
    const arc = new THREE.Mesh(this._hookGeos.arc, bambooMat);
    arc.position.set(0.55, 4.6, 0);
    g.add(staff, arc);
    this._addToScene(g);

    const hook = { x: h.x + 1.1, y: gy + 4.1, z: h.z };
    this.feederHooks.push(hook);
    return hook;
  }

  _buildBoardwalkTablesAndTikiHooks() {
    const tables = [
      { x: -18, z:   22, rot:  0.15 },
      { x: -26, z:   16, rot: -0.2  },
      { x:  16, z:   22, rot:  0.25 },
      { x:  20, z:  -22, rot: -0.18 },
      { x: -20, z:  -26, rot:  0.22 },
      { x: -80, z: -102, rot:  0.12 }
    ];
    for (let i = 0; i < tables.length; i++) this.addBoardwalkTable(tables[i]);

    const hooks = [
      { x: -16, z:  -9 },
      { x:  16, z:   9 },
      { x: -32, z: -22 },
      { x:  28, z: -24 },
      { x:  32, z:  24 },
      { x: -28, z:  46 }
    ];
    for (let i = 0; i < hooks.length; i++) this.addShepherdHook(hooks[i]);

    this.gnomeSpots.push(
      { x:  36, z: -16 }, { x:  38, z:  16 },
      { x:  42, z: -32 }, { x:  42, z:  32 },
      { x: -14, z:  14 }, { x:  14, z: -14 },
      { x: -28, z:   8 }, { x: -34, z: -28 },
      { x:  12, z:  46 }, { x: -12, z: -46 },
      { x:  44, z:  84 }, { x:  52, z: -74 },
      { x: -46, z:  96 }, { x: -46, z: -96 }
    );
  }

  /* =========================================================================
   * 9. COASTAL BOUNCERS (BEACH UMBRELLAS, TRAMPOLINES, INFLATABLE ORCA)
   * ========================================================================= */
  addBouncer(cfg) {
    const metalMat = this._mat(0xdce6f0, 0.38, 0.6);
    const gy = Number.isFinite(cfg.baseY) ? cfg.baseY : this.getTerrainHeight(cfg.x, cfg.z);

    if (cfg.kind === 'orca') {
      const root = new THREE.Group();
      root.position.set(cfg.x, 0, cfg.z);

      const baseY = cfg.baseY ?? (gy + 0.8);
      const bounceGroup = new THREE.Group();
      bounceGroup.position.y = baseY;

      const blackMat = this._mat(0x181e28, 0.26, 0.1, 0xff5a00, 0);
      const whiteMat = this._mat(0xffffff, 0.28, 0.08, 0xff5a00, 0);

      const body = new THREE.Mesh(new THREE.SphereGeometry(cfg.r, 16, 12), blackMat);
      body.scale.set(0.95, 0.58, 1.48);
      body.castShadow = true;
      bounceGroup.add(body);

      const belly = new THREE.Mesh(new THREE.SphereGeometry(cfg.r * 0.72, 12, 10), whiteMat);
      belly.scale.set(0.92, 0.45, 1.42);
      belly.position.y = -0.35;
      bounceGroup.add(belly);

      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.2, 5), blackMat);
      fin.position.set(0, 1.85, -0.4);
      fin.rotation.x = -0.25;
      bounceGroup.add(fin);

      for (const sx of [-1, 1]) {
        const patch = new THREE.Mesh(new THREE.SphereGeometry(0.58, 8, 6), whiteMat);
        patch.scale.set(0.3, 0.55, 1.15);
        patch.position.set(sx * (cfg.r * 0.72), 0.35, cfg.r * 0.78);
        bounceGroup.add(patch);
      }

      root.add(bounceGroup);
      this._addToScene(root);

      const bouncer = {
        name: cfg.name || 'INFLATABLE ORCA BOING',
        x: cfg.x,
        z: cfg.z,
        r: cfg.r,
        poleRadius: 0,
        baseY,
        canopyY: baseY + cfg.r * 0.56,
        canopyRadius: cfg.r + 0.35,
        bounceVel: cfg.bounceVel ?? 29.0,
        bounceGroup,
        visionMats: [blackMat, whiteMat],
        squish: 0,
        squishVel: 0
      };
      this.bouncers.push(bouncer);
      return bouncer;
    }

    if (cfg.kind === 'umbrella') {
      const root = new THREE.Group();
      root.position.set(cfg.x, gy, cfg.z);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, cfg.canopyY, 8), metalMat);
      pole.position.y = cfg.canopyY * 0.5;
      pole.castShadow = true;
      root.add(pole);

      const canopyGroup = new THREE.Group();
      canopyGroup.position.y = cfg.canopyY;

      const matA = this._mat(cfg.colorA, 0.58, 0.02, 0xff5a00, 0);
      const matB = this._mat(cfg.colorB, 0.58, 0.02, 0xff5a00, 0);
      const segments = 10;
      const sliceAngle = (Math.PI * 2) / segments;
      const sliceGeo = new THREE.ConeGeometry(cfg.canopyRadius, 0.95, 2, 1, false, 0, sliceAngle + 0.01);
      for (let i = 0; i < segments; i++) {
        const slice = new THREE.Mesh(sliceGeo, i % 2 === 0 ? matA : matB);
        slice.position.y = 0.25;
        slice.rotation.y = i * sliceAngle;
        slice.castShadow = true;
        canopyGroup.add(slice);
      }

      root.add(canopyGroup);
      this._addToScene(root);

      const bouncer = {
        name: cfg.name || 'UMBRELLA BOING',
        x: cfg.x,
        z: cfg.z,
        poleRadius: 0.22,
        canopyY: gy + cfg.canopyY + 0.45,
        canopyRadius: cfg.canopyRadius,
        bounceVel: cfg.bounceVel,
        bounceGroup: canopyGroup,
        visionMats: [matA, matB],
        squish: 0,
        squishVel: 0
      };
      this.bouncers.push(bouncer);
      return bouncer;
    }

    const root = new THREE.Group();
    root.position.set(cfg.x, gy, cfg.z);

    if (!this._trampLegGeo) {
      this._trampLegGeo = this._trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6));
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leg = new THREE.Mesh(this._trampLegGeo, metalMat);
      leg.position.set(Math.cos(a) * (cfg.r * 0.86), 0.55, Math.sin(a) * (cfg.r * 0.86));
      root.add(leg);
    }

    const bounceGroup = new THREE.Group();
    bounceGroup.position.y = 1.15;

    const padMat = this._mat(cfg.padColor, 0.62, 0.04, 0xff5a00, 0);
    const matBlack = this._mat(0x1f2630, 0.85, 0.04, 0xff5a00, 0);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(cfg.r, 0.28, 6, 18), padMat);
    rim.rotation.x = Math.PI / 2;
    rim.castShadow = true;
    bounceGroup.add(rim);

    const bed = new THREE.Mesh(new THREE.CylinderGeometry(cfg.r - 0.15, cfg.r - 0.15, 0.14, 16), matBlack);
    bed.receiveShadow = true;
    bounceGroup.add(bed);

    root.add(bounceGroup);
    this._addToScene(root);

    const bouncer = {
      name: cfg.name || 'TRAMPOLINE LAUNCH',
      x: cfg.x,
      z: cfg.z,
      r: cfg.r,
      poleRadius: 0,
      canopyY: gy + 1.32,
      canopyRadius: cfg.r + 0.15,
      bounceVel: cfg.bounceVel,
      bounceGroup,
      visionMats: [padMat, matBlack],
      squish: 0,
      squishVel: 0
    };
    this.bouncers.push(bouncer);
    return bouncer;
  }

  _buildCoastalBouncers() {
    const configs = [
      { kind: 'umbrella',   x:  16, z:   16, canopyY: 3.1, canopyRadius: 2.9, colorA: 0xff4d6d, colorB: 0xfff8e7, bounceVel: 25.5 },
      { kind: 'umbrella',   x: -16, z:  -18, canopyY: 3.1, canopyRadius: 2.9, colorA: 0x38e8ff, colorB: 0xffbe0b, bounceVel: 25.5 },
      { kind: 'trampoline', x: -18, z:   36, r: 3.1, padColor: 0x48e5c2, bounceVel: 26.5 },
      { kind: 'trampoline', x:  22, z:  -26, r: 3.1, padColor: 0xff6b35, bounceVel: 27.0 },
      { kind: 'umbrella',   x:  44, z:  -20, canopyY: 3.1, canopyRadius: 2.9, colorA: 0xffbe0b, colorB: 0x1982c4, bounceVel: 26.5 },
      { kind: 'umbrella',   x:  44, z:   24, canopyY: 3.1, canopyRadius: 2.9, colorA: 0xc77dff, colorB: 0xffffff, bounceVel: 26.5 },
      { kind: 'trampoline', x:  66, z:  -92, r: 3.2, padColor: 0x38e8ff, bounceVel: 31.0 }, // Launches onto Cape Henry Lighthouse Cliff!
      { kind: 'trampoline', x: -46, z:  106, r: 3.2, padColor: 0xffbe0b, bounceVel: 28.5 }, // Launches onto Pirate Ship!
      { kind: 'umbrella',   x: -44, z:  -78, canopyY: 3.1, canopyRadius: 2.9, colorA: 0xff4d8d, colorB: 0x38e8ff, bounceVel: 27.5 }
    ];
    for (let i = 0; i < configs.length; i++) this.addBouncer(configs[i]);
  }

  /* =========================================================================
   * 10. SURFBOARD WALL-RUN BILLBOARDS & WOODEN WAVE-KICKER RAMPS
   * ========================================================================= */
  addRamp(cfg) {
    const gy = Number.isFinite(cfg.baseY) ? cfg.baseY : this.getTerrainHeight(cfg.x, cfg.z);
    const woodMat = this._mat(0xdba159, 0.85);
    const lipMat = this._glowMat(0x38e8ff, 0.85);

    const group = new THREE.Group();
    group.position.set(cfg.x, gy, cfg.z);
    group.rotation.y = cfg.yaw;

    const shape = new THREE.Shape();
    shape.moveTo(-cfg.length * 0.5, 0);
    shape.lineTo(cfg.length * 0.5, 0);
    shape.lineTo(cfg.length * 0.5, cfg.height);
    shape.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth: cfg.width, bevelEnabled: false });
    extrudeGeo.translate(0, 0, -cfg.width * 0.5);
    extrudeGeo.rotateY(-Math.PI / 2);

    const mesh = new THREE.Mesh(extrudeGeo, woodMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    const slopeAngle = Math.atan2(cfg.height, cfg.length);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(cfg.width + 0.04, 0.1, 0.65), lipMat);
    lip.position.set(0, cfg.height - 0.14, cfg.length * 0.5 - 0.35);
    lip.rotation.x = -slopeAngle;
    group.add(lip);

    this._addToScene(group);

    const ramp = {
      x: cfg.x,
      z: cfg.z,
      baseY: gy,
      width: cfg.width,
      length: cfg.length,
      height: cfg.height,
      yaw: cfg.yaw,
      cos: Math.cos(cfg.yaw),
      sin: Math.sin(cfg.yaw),
      slopeAngle
    };
    this.ramps.push(ramp);
    return ramp;
  }

  addFence(cfg) {
    const gy = Number.isFinite(cfg.baseY) ? cfg.baseY : this.getTerrainHeight(cfg.x, cfg.z);
    const plankMat = this._mat(0x2a7f9c, 0.78);
    const postMat = this._mat(0x8c592c, 0.9);

    const group = new THREE.Group();
    group.position.set(cfg.x, gy, cfg.z);
    group.rotation.y = cfg.yaw;

    const mainBody = new THREE.Mesh(this._unitBox1, plankMat);
    mainBody.scale.set(cfg.thickness, cfg.height, cfg.length);
    mainBody.position.y = cfg.height * 0.5;
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    group.add(mainBody);

    const visionMat = this._mat(0xffbe0b, 0.55, 0.05, 0xff5a00, 0);
    const stripe = new THREE.Mesh(this._unitBox1, visionMat);
    stripe.scale.set(cfg.thickness + 0.06, 0.48, cfg.length - 0.3);
    stripe.position.y = cfg.height * 0.62;
    group.add(stripe);

    const postCount = Math.max(3, Math.round(cfg.length / 2.8) + 1);
    for (let i = 0; i < postCount; i++) {
      const zOff = -cfg.length * 0.5 + (i / (postCount - 1)) * cfg.length;
      const post = new THREE.Mesh(this._unitBox1, postMat);
      post.scale.set(cfg.thickness + 0.14, cfg.height + 0.25, 0.26);
      post.position.set(0, (cfg.height + 0.25) * 0.5, zOff);
      group.add(post);
    }

    const topRail = new THREE.Mesh(this._unitBox1, this._mat(0xfff5e4, 0.75));
    topRail.scale.set(cfg.thickness + 0.18, 0.22, cfg.length + 0.2);
    topRail.position.y = cfg.height + 0.08;
    group.add(topRail);

    this._addToScene(group);

    const cos = Math.cos(cfg.yaw);
    const sin = Math.sin(cfg.yaw);
    const fence = {
      id: this.fences.length,
      x: cfg.x,
      z: cfg.z,
      baseY: gy,
      halfX: cfg.thickness * 0.5,
      halfY: cfg.height * 0.5,
      height: cfg.height,
      halfZ: cfg.length * 0.5,
      yaw: cfg.yaw,
      cos,
      sin,
      normalPosX: new THREE.Vector3(cos, 0, -sin),
      tangentPosZ: new THREE.Vector3(sin, 0, cos),
      visionMat
    };
    this.fences.push(fence);
    return fence;
  }

  _buildSurfBillboardsAndWaveRamps() {
    const fences = [
      { x:   0, z: -26, length: 16, height: 3.6, thickness: 0.45, yaw: 0.05 },
      { x:  26, z:  16, length: 15, height: 3.6, thickness: 0.45, yaw: Math.PI * 0.48 },
      { x: -24, z:   4, length: 16, height: 3.6, thickness: 0.45, yaw: -Math.PI * 0.45 },
      { x:   6, z:  46, length: 15, height: 3.6, thickness: 0.45, yaw: -0.22 },
      { x: -46, z:  22, length: 15, height: 3.6, thickness: 0.45, yaw: 0.35 },
      { x:   0, z: -92, length: 18, height: 3.6, thickness: 0.45, yaw: 0.02 },
      { x:   0, z:  96, length: 18, height: 3.6, thickness: 0.45, yaw: -0.04 }
    ];
    for (let i = 0; i < fences.length; i++) this.addFence(fences[i]);

    const ramps = [
      { x:   0, z:  18, width: 4.6, length: 6.8, height: 2.5, yaw: Math.PI },
      { x: -30, z: -14, width: 4.4, length: 6.8, height: 2.6, yaw: -Math.PI * 0.5 },
      { x:  14, z: -40, width: 4.2, length: 6.8, height: 2.6, yaw: 0.35 },
      { x: -16, z: -44, width: 4.2, length: 6.5, height: 2.5, yaw: -0.4 },
      { x:  14, z:  46, width: 4.2, length: 6.8, height: 2.6, yaw: 0.4 }
    ];
    for (let i = 0; i < ramps.length; i++) this.addRamp(ramps[i]);
  }

  /* =========================================================================
   * 11. CLIMBABLE COASTAL PALM TREES (Terrain-Planted + Instanced Coconuts!)
   * ========================================================================= */
  addPalmTree(cfg) {
    const barkMat = this._mat(0x8a613c, 0.92);
    const frondMatA = this._mat(0x3eb84c, 0.84);
    const frondMatB = this._mat(0x52c74c, 0.84);
    const gy = Number.isFinite(cfg.baseY) ? cfg.baseY : this.getTerrainHeight(cfg.x, cfg.z);
    const radius = cfg.radius ?? 0.95;
    const trunkH = cfg.height ?? 18.0;
    const canopyRadius = cfg.canopyRadius ?? 5.6;

    const group = new THREE.Group();
    group.position.set(cfg.x, gy, cfg.z);

    const trunk = new THREE.Mesh(this._unitCyl10, barkMat);
    trunk.scale.set(radius, trunkH + 1.2, radius);
    trunk.position.y = trunkH * 0.5 - 0.6;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2;
      const frondPivot = new THREE.Group();
      frondPivot.position.set(0, trunkH + 0.15, 0);
      frondPivot.rotation.y = ang;

      const frond = new THREE.Mesh(this._unitFrondGeo, f % 2 === 0 ? frondMatA : frondMatB);
      frond.position.set(0, 0.3, 2.25);
      frond.rotation.x = 0.24;
      frond.castShadow = true;
      frondPivot.add(frond);
      group.add(frondPivot);
    }

    if (!this._palmDetailsBaked) {
      for (let c = 0; c < 3; c++) {
        const ca = (c / 3) * Math.PI * 2 + cfg.x;
        this._queuedPalmCoconuts.push({
          x: cfg.x + Math.cos(ca) * 0.72,
          y: gy + trunkH - 0.35,
          z: cfg.z + Math.sin(ca) * 0.72
        });
      }
    }

    this._addToScene(group);
    const treeObj = {
      type: 'palm',
      x: cfg.x,
      z: cfg.z,
      baseY: gy,
      radius,
      height: gy + trunkH,
      topY: gy + trunkH,
      canopyY: gy + trunkH + 0.85,
      canopyRadius: canopyRadius * 0.86
    };
    this.trees.push(treeObj);
    return treeObj;
  }

  _bakeQueuedPalmCoconuts() {
    this._palmDetailsBaked = true;
    const count = this._queuedPalmCoconuts.length;
    if (count === 0) return;

    const nutMat = this._mat(0x5c361e, 0.88);
    const inst = new THREE.InstancedMesh(this._coconutGeo, nutMat, count);
    inst.castShadow = true;
    for (let i = 0; i < count; i++) {
      const c = this._queuedPalmCoconuts[i];
      this._dummy.position.set(c.x, c.y, c.z);
      this._dummy.rotation.set(i, i * 0.7, 0);
      this._dummy.scale.setScalar(1);
      this._dummy.updateMatrix();
      inst.setMatrixAt(i, this._dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    this._addToScene(inst);
    this._queuedPalmCoconuts.length = 0;
  }

  _buildCoastalPalmGrove() {
    // trees[0]=Neptune, trees[1]=Cape Henry Lighthouse, trees[2..23]=Coastal Palms along the 330m Promenade!
    const palms = [
      // Inner 6 Boardwalk Palms (indices 2..7)
      { x: -20, z: -34, height: 17.5 },
      { x:  22, z: -32, height: 18.0 },
      { x:  38, z: -12, height: 17.0 },
      { x:  24, z:  46, height: 18.5 },
      { x: -24, z:  44, height: 18.0 },
      { x: -46, z:   8, height: 17.5 },

      // Extended Oceanfront Boulevard & Resort Terrace Palms (indices 8..23)
      { x: -70, z:  -92, height: 21.0 },
      { x: -20, z: -102, height: 20.5 },
      { x:  22, z: -108, height: 21.5 },
      { x:  54, z: -116, height: 20.5 },
      { x:  46, z:  -58, height: 19.5 },
      { x:  46, z:   58, height: 20.0 },
      { x:  32, z:  124, height: 21.0 },
      { x: -16, z:  128, height: 20.5 },
      { x: -46, z:   88, height: 21.0 },
      { x: -72, z:   20, height: 20.5 },
      { x: -72, z:  -24, height: 21.5 },
      { x: -72, z:  -64, height: 20.0 },
      { x: -22, z: -146, height: 20.5 },
      { x:  24, z: -148, height: 20.5 },
      { x: -20, z:  152, height: 20.5 },
      { x:  28, z:  150, height: 20.5 }
    ];

    for (let i = 0; i < palms.length; i++) this.addPalmTree(palms[i]);
  }

  /* =========================================================================
   * 12. BOARDWALK LAMP POSTS, SEASHELLS, DUNE GRASS, SEAGULLS & SEA-SPRAY MOTES
   * ========================================================================= */
  _isOpenDuneSpot(x, z, gy) {
    if (gy < -0.35 || gy > 3.2) return false;
    if (Math.abs(x) < 15.5) return false;
    if (Math.hypot(x, z) < 19.0) return false;
    if (x > 12 && Math.abs(z) < 11.5) return false; // Pier & entrance
    if (Math.hypot(x - 24, z - 42) < 9.5 || Math.hypot(x - 24, z + 42) < 9.5) return false;
    if (Math.hypot(x + 32, z + 42) < 9.5 || Math.hypot(x + 34, z - 34) < 9.5) return false;
    if (Math.hypot(x + 44, z + 14) < 11.0) return false; // Bandshell
    if (Math.abs(x - 58) < 16.0 && Math.abs(z - 108) < 12.0) return false; // Volleyball court
    if (Math.hypot(x - 44, z + 20) < 4.5 || Math.hypot(x - 44, z - 24) < 4.5) return false;
    if (Math.hypot(x - 22, z + 26) < 4.8) return false;
    if (Math.hypot(x + 74, z - 124) < 25.0) return false; // Pirate Cove lagoon
    return true;
  }

  _buildCoastalLifeAndLanterns() {
    const lampSpots = [
      { x: -12, z:  -18 }, { x:  12, z:  -18 }, { x: -12, z:  18 }, { x:  12, z:  18 },
      { x: -12, z:  -58 }, { x:  12, z:  -58 }, { x: -12, z:  58 }, { x:  12, z:  58 },
      { x: -12, z: -108 }, { x:  12, z: -108 }, { x: -12, z: 108 }, { x:  12, z: 108 },
      // 165m Fishing Pier Globe Lamps!
      { x:  46, z: -6.2 }, { x:  46, z: 6.2 }, { x:  88, z: -6.2 }, { x:  88, z: 6.2 },
      { x: 134, z: -6.2 }, { x: 134, z: 6.2 }, { x: 162, z: -6.2 }, { x: 162, z: 6.2 },
      // West Resort Terrace Streetlamps
      { x: -76, z:  -84 }, { x: -76, z: -22 }, { x: -76, z:  22 }, { x: -76, z:  76 }
    ];
    const ironMat = this._mat(0x283640, 0.5, 0.65);
    const globeMat = this._glowMat(0xffe194, 1.45);
    const postGeo = this._trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 4.4, 7));
    const globeGeo = this._trackGeo(new THREE.SphereGeometry(0.36, 10, 8));

    const lCount = lampSpots.length;
    const postInst = new THREE.InstancedMesh(postGeo, ironMat, lCount);
    const globeInst = new THREE.InstancedMesh(globeGeo, globeMat, lCount);

    for (let i = 0; i < lCount; i++) {
      const s = lampSpots[i];
      const baseY = (s.x > 30 && Math.abs(s.z) < 8) ? 4.5 : this.getTerrainHeight(s.x, s.z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(1, 1, 1);

      this._dummy.position.set(s.x, baseY + 2.2, s.z);
      this._dummy.updateMatrix();
      postInst.setMatrixAt(i, this._dummy.matrix);

      this._dummy.position.set(s.x, baseY + 4.55, s.z);
      this._dummy.updateMatrix();
      globeInst.setMatrixAt(i, this._dummy.matrix);
    }
    postInst.instanceMatrix.needsUpdate = true;
    globeInst.instanceMatrix.needsUpdate = true;
    this._addToScene(postInst);
    this._addToScene(globeInst);

    // Scattered Beach Seashells & Starfish along the golden Virginia Beach sand (1 InstancedMesh!)
    const shellCount = BOARDWALK_CONFIG.shellCount;
    const shellGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.22, 0));
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, flatShading: true });
    const shellInst = new THREE.InstancedMesh(shellGeo, shellMat, shellCount);

    let placed = 0;
    let seed = 4242;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let attempt = 0; attempt < shellCount * 5 && placed < shellCount; attempt++) {
      const sx = -52 + rand() * 106; // Beach & coastal dunes strip
      const sz = -160 + rand() * 320;
      if (Math.abs(sx) < 12) continue;
      if (Math.hypot(sx, sz) < 18) continue;
      const gy = this.getTerrainHeight(sx, sz);
      if (gy < -0.55 || gy > 2.0) continue;

      const sc = 0.65 + rand() * 0.7;
      this._dummy.position.set(sx, gy + 0.1 * sc, sz);
      this._dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
      this._dummy.scale.set(sc * 1.2, sc * 0.45, sc * 1.1);
      this._dummy.updateMatrix();
      shellInst.setMatrixAt(placed, this._dummy.matrix);
      this._colorScratch.setHex(SHELL_COLORS[placed % SHELL_COLORS.length]);
      shellInst.setColorAt(placed, this._colorScratch);
      placed += 1;
    }
    shellInst.count = placed;
    shellInst.instanceMatrix.needsUpdate = true;
    if (shellInst.instanceColor) shellInst.instanceColor.needsUpdate = true;
    this._addToScene(shellInst);

    // Subtle, Understated Borderlands Coastal Dune Sea-Oats Tufts (1 single draw call!)
    const duneCount = BOARDWALK_CONFIG.duneGrassCount;
    const duneGeo = this._createDuneGrassGeo();
    const duneMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
      side: THREE.DoubleSide
    });
    const duneInst = new THREE.InstancedMesh(duneGeo, duneMat, duneCount);
    duneInst.receiveShadow = true;

    const placeDuneTuft = (idx, dx, dz, gy, sc, colHex) => {
      const n = this.getTerrainNormal(dx, dz, this._vecScratch);
      this._dummy.position.set(dx, gy - 0.04, dz);
      this._dummy.rotation.set(
        THREE.MathUtils.clamp(n.z * 0.55, -0.35, 0.35),
        rand() * Math.PI * 2,
        THREE.MathUtils.clamp(-n.x * 0.55, -0.35, 0.35)
      );
      this._dummy.scale.set(sc * (0.85 + rand() * 0.25), sc * (0.82 + rand() * 0.36), sc * (0.85 + rand() * 0.25));
      this._dummy.updateMatrix();
      duneInst.setMatrixAt(idx, this._dummy.matrix);
      this._colorScratch.setHex(colHex);
      duneInst.setColorAt(idx, this._colorScratch);
    };

    let dunesPlaced = 0;
    for (let attempt = 0; attempt < duneCount * 8 && dunesPlaced < duneCount; attempt++) {
      // Favor the dry eastern beach dune ridge (x: 17..46), with a sparse sprinkling on sandy west fringes
      const onEastDunes = rand() < 0.78;
      const dx = onEastDunes ? (17 + rand() * 29) : (-48 + rand() * 31);
      const dz = -156 + rand() * 312;
      const gy = this.getTerrainHeight(dx, dz);
      if (!this._isOpenDuneSpot(dx, dz, gy)) continue;

      const baseScale = 0.78 + rand() * 0.54;
      const colHex = DUNE_GRASS_COLORS[dunesPlaced % DUNE_GRASS_COLORS.length];
      placeDuneTuft(dunesPlaced++, dx, dz, gy, baseScale, colHex);

      // ~32% chance for a smaller companion sea-oat tuft tucked nearby
      if (dunesPlaced < duneCount && rand() < 0.32) {
        const ang = rand() * Math.PI * 2;
        const dist = 0.45 + rand() * 0.75;
        const mx = dx + Math.cos(ang) * dist;
        const mz = dz + Math.sin(ang) * dist;
        const mgy = this.getTerrainHeight(mx, mz);
        if (this._isOpenDuneSpot(mx, mz, mgy)) {
          placeDuneTuft(
            dunesPlaced++,
            mx,
            mz,
            mgy,
            baseScale * (0.62 + rand() * 0.28),
            DUNE_GRASS_COLORS[(dunesPlaced + 1) % DUNE_GRASS_COLORS.length]
          );
        }
      }
    }
    duneInst.count = dunesPlaced;
    duneInst.instanceMatrix.needsUpdate = true;
    if (duneInst.instanceColor) duneInst.instanceColor.needsUpdate = true;
    this._addToScene(duneInst);

    // 18 Soaring Coastal Seagulls gliding over Neptune, the 165m Pier, Hotel Strip & Lighthouse!
    const gullBodyGeo = this._trackGeo(new THREE.BoxGeometry(0.28, 0.18, 0.75));
    const gullWingGeo = this._trackGeo(new THREE.BoxGeometry(0.9, 0.05, 0.3));
    const gullWhite = this._mat(0xfafafa, 0.6);
    const gullTip = this._mat(0x3a4654, 0.65);

    for (let i = 0; i < 18; i++) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(gullBodyGeo, gullWhite);
      const wingL = new THREE.Mesh(gullWingGeo, i % 2 === 0 ? gullWhite : gullTip);
      wingL.position.x = -0.45;
      const wingR = new THREE.Mesh(gullWingGeo, i % 2 === 0 ? gullWhite : gullTip);
      wingR.position.x = 0.45;
      root.add(body, wingL, wingR);
      this._addToScene(root);

      const zone = i % 4;
      this.seagulls.push({
        root,
        wingL,
        wingR,
        cx: zone === 0 ? 0 : (zone === 1 ? 128 : (zone === 2 ? 96 : -74)),
        cz: zone === 0 ? 0 : (zone === 1 ? 0 : (zone === 2 ? -124 : 36)),
        orbitR: 18 + (i % 4) * 10,
        baseY: (zone === 2 ? 28 : 18) + (i % 5) * 4.0,
        speed: (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 3) * 0.08),
        phase: (i / 18) * Math.PI * 2,
        flapSpeed: 6.5 + (i % 4) * 1.4
      });
    }

    // Drifting Ocean Sea-Spray Mist Motes
    const sprayCount = BOARDWALK_CONFIG.sprayCount;
    const sprayPos = new Float32Array(sprayCount * 3);
    for (let i = 0; i < sprayCount; i++) {
      sprayPos[i * 3]     = this.bounds.minX + rand() * (this.bounds.maxX - this.bounds.minX);
      sprayPos[i * 3 + 1] = 1.5 + rand() * 24.0;
      sprayPos[i * 3 + 2] = this.bounds.minZ + rand() * (this.bounds.maxZ - this.bounds.minZ);
    }
    const sprayGeo = new THREE.BufferGeometry();
    sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
    const sprayMat = new THREE.PointsMaterial({
      color: 0xfff5dc,
      map: this._softDotTex,
      size: 0.56,
      transparent: true,
      opacity: 0.65,
      alphaTest: 0.05,
      depthWrite: false
    });
    this.sprayPoints = new THREE.Points(sprayGeo, sprayMat);
    this.sprayPoints.frustumCulled = false;
    this._addToScene(this.sprayPoints);
  }

  _buildFloorAndMidAcorns() {
    const cliffY = this.getTerrainHeight(96, -124);
    const spots = [
      new THREE.Vector3(4.5, 28.4, 0.6),          // Atop King Neptune's Golden Trident!
      new THREE.Vector3(0, 23.8, 0),              // Above King Neptune's Crown!
      new THREE.Vector3(96, cliffY + 25.4, -124), // Above Cape Henry Lighthouse dome!
      new THREE.Vector3(176, 17.5, 0),            // Above Two-Story Pier Pavilion!
      new THREE.Vector3(112, 6.8, 0),             // Mid-Pier Overlook!
      new THREE.Vector3(64, 6.4, 0),              // Fishing Pier run!
      new THREE.Vector3(-44, 9.2, -14),           // Above Bandshell!
      ...this.bouncers.map((b) => new THREE.Vector3(b.x, b.canopyY + 5.2, b.z)),
      new THREE.Vector3(0, 4.0, 14)
    ];

    for (let i = 0; i < spots.length; i++) this.addGoldenAcorn(spots[i]);
  }

  _buildSunsetPointLights() {
    const cliffY = this.getTerrainHeight(96, -124);
    const specs = [
      { color: 0xffb703, intensity: 26, distance: 46, decay: 1.4, x:    0, y: 14.0,          z:    0, pulse: true  },
      { color: 0x38e8ff, intensity: 24, distance: 44, decay: 1.4, x:  -94, y: 14.0,          z:   48, pulse: false },
      { color: 0xff4d8d, intensity: 26, distance: 46, decay: 1.4, x:  172, y: 10.5,          z:    0, pulse: false },
      { color: 0xfff3b0, intensity: 30, distance: 56, decay: 1.4, x:   96, y: cliffY + 21.5, z: -124, pulse: true  }
    ];
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const light = new THREE.PointLight(s.color, s.intensity, s.distance, s.decay);
      light.position.set(s.x, s.y, s.z);
      this._addToScene(light);
      this.heroLights.push({ light, baseInt: s.intensity, pulse: s.pulse });
    }
  }

  addGoldenAcorn(pos) {
    const group = new THREE.Group();
    group.position.copy(pos);

    const nut = new THREE.Mesh(this._acornNutGeo, this._acornGoldMat);
    nut.scale.set(0.85, 1.15, 0.85);
    group.add(nut);

    const cap = new THREE.Mesh(this._acornCapGeo, this._acornCapMat);
    cap.position.y = 0.34;
    group.add(cap);

    const stem = new THREE.Mesh(this._acornStemGeo, this._acornCapMat);
    stem.position.y = 0.54;
    group.add(stem);

    this._addToScene(group);
    this.acorns.push({
      mesh: group,
      baseY: pos.y,
      phase: Math.random() * Math.PI * 2,
      collected: false
    });
  }

  resetAcorns() {
    this.collectedAcorns = 0;
    for (let i = 0; i < this.acorns.length; i++) {
      const a = this.acorns[i];
      a.collected = false;
      a.mesh.visible = true;
      a.mesh.position.y = a.baseY;
    }
    this._activeParticleCount = 0;
    this._particleColorDirty = false;
    this.particleMesh.count = 0;
    for (let i = 0; i < this.shockwaves.length; i++) {
      this.shockwaves[i].active = false;
      this.shockwaves[i].mesh.visible = false;
    }
  }

  collectAcorns(pos, radius = 1.65) {
    let picked = 0;
    const rSq = radius * radius;
    const px = pos.x;
    const py = pos.y;
    const pz = pos.z;

    for (let i = 0; i < this.acorns.length; i++) {
      const a = this.acorns[i];
      if (a.collected) continue;
      const ap = a.mesh.position;
      const dx = ap.x - px;
      if (dx > radius || dx < -radius) continue;
      const dz = ap.z - pz;
      if (dz > radius || dz < -radius) continue;
      const dy = ap.y - py;
      if (dx * dx + dy * dy + dz * dz <= rSq) {
        a.collected = true;
        a.mesh.visible = false;
        this.collectedAcorns += 1;
        picked += 1;
        this.spawnParticles(ap, 10, 0xffe066, 6.0, 0.45, 0.9);
      }
    }
    return picked;
  }

  spawnParticles(pos, count, color, speed = 4.5, life = 0.45, scale = 1.0) {
    const colorHex = color instanceof THREE.Color ? color.getHex() : (Number(color) || 0xffffff);
    this._colorScratch.setHex(colorHex);

    for (let i = 0; i < count; i++) {
      let slotIdx;
      if (this._activeParticleCount < this.maxParticles) {
        slotIdx = this._activeParticleCount++;
      } else {
        slotIdx = this._particleOverflowIdx;
        this._particleOverflowIdx = (this._particleOverflowIdx + 1) % this.maxParticles;
      }

      const p = this.particles[slotIdx];
      const a = Math.random() * Math.PI * 2;
      const up = 0.35 + Math.random() * 0.9;
      const spd = speed * (0.4 + Math.random() * 0.8);

      p.x = pos.x;
      p.y = pos.y;
      p.z = pos.z;
      p.vx = Math.cos(a) * spd;
      p.vy = up * spd;
      p.vz = Math.sin(a) * spd;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      p.life = life;
      p.maxLife = life;
      p.baseScale = scale * (0.65 + Math.random() * 0.7);
      p.colorHex = colorHex;

      this.particleMesh.setColorAt(slotIdx, this._colorScratch);
    }

    if (count > 0) this._particleColorDirty = true;
  }

  _allocShockwave(pos, colorHex, delay, maxAge, speed, baseScale) {
    const sw = this.shockwaves[this._shockwaveCursor];
    this._shockwaveCursor = (this._shockwaveCursor + 1) % this.shockwaves.length;

    sw.active = true;
    sw.age = -delay;
    sw.maxAge = maxAge;
    sw.speed = speed;
    sw.baseScale = baseScale;
    sw.mat.color.setHex(colorHex);
    sw.mat.opacity = 0.92;
    sw.mesh.position.set(pos.x, pos.y + 0.4, pos.z);
    sw.mesh.scale.set(baseScale, baseScale, baseScale);
    sw.mesh.visible = delay <= 0;
  }

  spawnShockwave(pos) {
    this._allocShockwave(pos, 0x38e8ff, 0.0, 0.58, 20, 1.0);
    this._allocShockwave(pos, 0xffbe0b, 0.06, 0.58, 16, 0.78);
  }

  triggerBouncerSquish(bouncer) {
    bouncer.squishVel = -11.0;
    this._vecScratch.set(bouncer.x, bouncer.canopyY + 0.35, bouncer.z);
    this.spawnParticles(this._vecScratch, 12, 0x7ee8fa, 7.5, 0.55, 1.2);
  }

  update(dt) {
    this.time += dt;
    const ambDt = dt * this.ambientSpeedScale;

    if (this.neptuneTridentCrown) {
      this.neptuneTridentCrown.rotation.y += 1.8 * dt;
      this.neptuneTridentCrown.rotation.x = Math.sin(this.time * 2.2) * 0.35;
    }
    for (let i = 0; i < this.fountainRings.length; i++) {
      const r = this.fountainRings[i];
      const p = ((this.time * 1.05 + r.phase) % 2) / 2;
      const sc = 0.55 + p * 1.45;
      r.mesh.scale.set(sc, sc, 1);
      r.mesh.material.opacity = (1 - p) * 0.72;
    }
    for (let i = 0; i < this.fountainDroplets.length; i++) {
      const d = this.fountainDroplets[i];
      const t = (this.time * 0.9 + d.phase) % 1;
      const r = 1.4 + t * d.spread;
      const arcY = 2.6 + 2.8 * t - 5.2 * t * t;
      d.mesh.position.set(Math.cos(d.angle) * r, Math.max(1.0, arcY), Math.sin(d.angle) * r);
      d.mesh.scale.setScalar(Math.max(0.01, Math.sin(t * Math.PI) * 1.1));
    }

    for (let i = 0; i < this.oceanWaves.length; i++) {
      const w = this.oceanWaves[i];
      const cycle = ((this.time * 0.42 * this.waveIntensity + w.phase) % (Math.PI * 2)) / (Math.PI * 2);
      w.mesh.position.x = w.baseX + (1 - cycle) * 18.0;
      w.mat.opacity = Math.sin(cycle * Math.PI) * 0.7;
    }
    if (this.orcaBouncer) {
      const bob = Math.sin(this.time * 2.1) * 0.16;
      this.orcaBouncer.bounceGroup.position.y = this.orcaBouncer.baseY + bob;
      this.orcaBouncer.bounceGroup.rotation.z = Math.sin(this.time * 1.4) * 0.06;
      this.orcaBouncer.canopyY = this.orcaBouncer.baseY + (this.orcaBouncer.r || 3.6) * 0.56 + bob;
    }
    if (this.hotelPoolFloatie) {
      const bob = Math.sin(this.time * 2.4 + 1.0) * 0.1;
      this.hotelPoolFloatie.bounceGroup.position.y = this.hotelPoolFloatie.baseY + bob;
      this.hotelPoolFloatie.canopyY = this.hotelPoolFloatie.baseY + (this.hotelPoolFloatie.r || 3.0) * 0.56 + bob;
    }

    if (this.lighthouseBeacon) {
      this.lighthouseBeacon.rotation.y += 0.85 * ambDt;
    }
    if (this.pirateFlag) {
      this.pirateFlag.rotation.y = Math.sin(this.time * 3.8) * 0.28;
    }
    for (let i = 0; i < this.heroLights.length; i++) {
      const hl = this.heroLights[i];
      if (hl.pulse) hl.light.intensity = hl.baseInt * (0.86 + 0.22 * Math.sin(this.time * 3.2 + i));
    }

    if (this.clouds.length > 0 && this._cloudInst) {
      this._cloudSyncAccum += ambDt;
      if (this._cloudSyncAccum >= 0.033) {
        const cDt = this._cloudSyncAccum;
        this._cloudSyncAccum = 0;
        const cloudLimit = this.bounds.maxX + 40;
        const cloudMin = this.bounds.minX - 40;
        for (let i = 0; i < this.clouds.length; i++) {
          const c = this.clouds[i];
          c.x += c.speed * cDt;
          c.y = c.baseY + Math.sin(this.time * 0.45 + c.phase) * 0.55;
          if (c.x > cloudLimit) c.x = cloudMin;
        }
        this._syncCloudInstances();
      }
    }

    for (let i = 0; i < this.seagulls.length; i++) {
      const g = this.seagulls[i];
      const ang = this.time * g.speed * this.ambientSpeedScale + g.phase;
      const nx = g.cx + Math.cos(ang) * g.orbitR;
      const nz = g.cz + Math.sin(ang) * g.orbitR;
      const ny = g.baseY + Math.sin(ang * 2.0) * 1.1;
      const vx = -Math.sin(ang) * g.speed;
      const vz = Math.cos(ang) * g.speed;
      g.root.position.set(nx, ny, nz);
      g.root.rotation.y = Math.atan2(vx, vz);

      const flap = Math.sin(this.time * g.flapSpeed + g.phase) * 0.42;
      g.wingL.rotation.z = flap;
      g.wingR.rotation.z = -flap;
    }

    if (this.sprayPoints) {
      const attr = this.sprayPoints.geometry.attributes.position;
      const arr = attr.array;
      const minX = this.bounds.minX;
      const maxX = this.bounds.maxX;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] -= 1.4 * ambDt;
        if (arr[i] < minX) arr[i] = maxX;
        arr[i + 1] += Math.sin(this.time * 0.8 + i) * 0.35 * ambDt;
        if (arr[i + 1] > 26.0) arr[i + 1] = 1.5;
        else if (arr[i + 1] < 1.0) arr[i + 1] = 24.0;
      }
      attr.needsUpdate = true;
    }

    for (let i = 0; i < this.acorns.length; i++) {
      const a = this.acorns[i];
      if (a.collected) continue;
      a.mesh.rotation.y += 2.2 * dt;
      a.mesh.position.y = a.baseY + Math.sin(this.time * 3.0 + a.phase) * 0.24;
    }

    for (let i = 0; i < this.bouncers.length; i++) {
      const b = this.bouncers[i];
      const acc = -140 * b.squish - 9.5 * b.squishVel;
      b.squishVel += acc * dt;
      b.squish = THREE.MathUtils.clamp(b.squish + b.squishVel * dt, -0.75, 0.75);
      const sy = Math.max(0.55, 1 + b.squish * 0.5);
      const sxz = 1 - b.squish * 0.28;
      b.bounceGroup.scale.set(sxz, sy, sxz);
    }

    const prevActive = this._activeParticleCount;
    for (let i = this._activeParticleCount - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        const lastIdx = this._activeParticleCount - 1;
        if (i !== lastIdx) {
          const tmp = this.particles[i];
          this.particles[i] = this.particles[lastIdx];
          this.particles[lastIdx] = tmp;
          this._colorScratch.setHex(this.particles[i].colorHex);
          this.particleMesh.setColorAt(i, this._colorScratch);
          this._particleColorDirty = true;
        }
        this._activeParticleCount -= 1;
        continue;
      }

      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += 5 * dt;
      p.ry += 4 * dt;

      const s = Math.max(0.01, (p.life / p.maxLife) * p.baseScale);
      this._dummy.position.set(p.x, p.y, p.z);
      this._dummy.rotation.set(p.rx, p.ry, 0);
      this._dummy.scale.set(s, s, s);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
    }

    this.particleMesh.count = this._activeParticleCount;
    if (this._activeParticleCount > 0 || prevActive > 0) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
    if (this._particleColorDirty && this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
      this._particleColorDirty = false;
    }

    for (let i = 0; i < this.shockwaves.length; i++) {
      const s = this.shockwaves[i];
      if (!s.active) continue;

      s.age += dt;
      if (s.age < 0) { s.mesh.visible = false; continue; }
      if (s.age >= s.maxAge) { s.active = false; s.mesh.visible = false; continue; }

      s.mesh.visible = true;
      const t = s.age / s.maxAge;
      const sc = s.baseScale * (1 + t * s.speed);
      s.mesh.scale.set(sc, sc, s.baseScale * (1 + t * 2.5));
      s.mat.opacity = (1 - t) * 0.92;
    }

    for (let i = 0; i < this._customUpdaters.length; i++) {
      this._customUpdaters[i](dt, this);
    }
  }

  dispose() {
    const geos = new Set(this._sharedGeos);
    const mats = new Set(this._matCache.values());
    if (this._acornGoldMat && !(this._acornGoldMat.userData && this._acornGoldMat.userData.sharedStyleAsset)) {
      mats.add(this._acornGoldMat);
    }

    for (let i = 0; i < this._rootObjects.length; i++) {
      const obj = this._rootObjects[i];
      this.scene.remove(obj);
      obj.traverse((child) => {
        if (child.userData && child.userData.isInkOutline) return;
        if (child.geometry) geos.add(child.geometry);
        if (child.material) {
          const list = Array.isArray(child.material) ? child.material : [child.material];
          for (let j = 0; j < list.length; j++) {
            const m = list[j];
            if (m && !(m.userData && m.userData.sharedStyleAsset)) mats.add(m);
          }
        }
      });
    }

    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (let i = 0; i < this._sharedTextures.length; i++) this._sharedTextures[i].dispose();

    this._rootObjects.length = 0;
    this._sharedGeos.length = 0;
    this._sharedTextures.length = 0;
    this._matCache.clear();
    this._customUpdaters.length = 0;
    this._queuedPalmCoconuts.length = 0;

    this.trees.length = 0;
    this.fences.length = 0;
    this.ramps.length = 0;
    this.bouncers.length = 0;
    this.boxes.length = 0;
    this.decks.length = 0;
    this.picnicTables.length = 0;
    this.feederHooks.length = 0;
    this.gnomeSpots.length = 0;
    this.waterZones.length = 0;
    this.acorns.length = 0;
    this.clouds.length = 0;
    this.seagulls.length = 0;
    this.fountainRings.length = 0;
    this.fountainDroplets.length = 0;
    this.oceanWaves.length = 0;
    this.heroLights.length = 0;
    this.particles.length = 0;
    this.shockwaves.length = 0;

    this._tableGeos = null;
    this._hookGeos = null;
    this._trampLegGeo = null;
    this._unitBox1 = null;
    this._unitCyl10 = null;
    this._unitFrondGeo = null;
    this._coconutGeo = null;
    this._softDotTex = null;
    this._acornNutGeo = null;
    this._acornCapGeo = null;
    this._acornStemGeo = null;
    this._acornGoldMat = null;
    this._acornCapMat = null;
    this.particleGeo = null;
    this._shockwaveGeo = null;
    this.particleMesh = null;
    this._cloudInst = null;
    this.neptuneTridentCrown = null;
    this.lighthouseBeacon = null;
    this.orcaBouncer = null;
    this.buoyBouncer = null;
    this.hotelPoolFloatie = null;
    this.pirateFlag = null;
    this.sprayPoints = null;
  }
}
