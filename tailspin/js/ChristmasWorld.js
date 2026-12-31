import * as THREE from 'three';
import { createTerrainMesh, computeTerrainNormal, smoothstep, createWaterZone, queryWaterZones } from './TerrainUtils.js';

const WINTER_CONFIG = {
  bounds: { minX: -170, maxX: 170, minZ: -170, maxZ: 170 },
  worldHalf: 170,
  maxParticles: 400,
  shockwavePoolSize: 16,
  snowCount: 740,
  twinkleCount: 380,
  luminariaCount: 64
};

const LIGHT_COLORS = [0xffd166, 0xff4d6d, 0x38e8ff, 0x4fd153, 0xff924c, 0xc77dff];
const GIFT_COLORS = [0xe63946, 0x2a9d8f, 0x457b9d, 0x9b5de5, 0xffba08];

function wrapRange(val, min, span) {
  const rel = (val - min) % span;
  return (rel < 0 ? rel + span : rel) + min;
}

export class ChristmasWorld {
  constructor(scene) {
    this.scene = scene;
    this.bounds = { ...WINTER_CONFIG.bounds };
    this.worldHalf = WINTER_CONFIG.worldHalf;
    this.theme = 'christmas';

    // Per-world spawn, plaza respawn & sweeping Alpine Splash Screen vista
    this.spawnPos = { x: 0, y: 0.6, z: 24 };
    this.spawnYaw = Math.PI;
    this.plazaRespawnPos = { x: 0, y: 2.2, z: 14.5 };
    this.plazaRespawnYaw = Math.PI;
    this.splashOrbit = {
      center: { x: 0, y: 11.0, z: -18 },
      radius: 52,
      height: 25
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
    this._waterHitScratch = { inWater: false, surfaceY: 0, depth: 0, color: 0x7ee8fa, foamColor: 0xeefbff };

    this.acorns = [];
    this.collectedAcorns = 0;

    // Runtime-tunable multipliers
    this.rideSpeedScale = 1.0;
    this.lightIntensityScale = 1.0;

    // Animated ride & winter atmosphere handles
    this.tannenbaumRings = [];
    this.tannenbaumStar = null;
    this.carouselTurntable = null;
    this.carouselHorses = [];
    this.ferrisRotor = null;
    this.ferrisCabins = [];
    this.ferrisHubStar = null;
    this.dropCarriage = null;
    this.dropBouncer = null;
    this.dropCrown = null;
    this.iglooSpire = null;
    this.skiJumpBeacon = null;
    this.gorgeRipples = [];
    this.clockHands = { hour: null, minute: null };
    this.chimneySmokeTimer = 0;
    this.snowPoints = null;
    this.snowIntensity = 1.0;
    this.starPoints = null;
    this._nightSkyAlpha = 1.0;
    this._nightSkyOverride = null;
    this.twinkleInst = null;
    this.twinkleMeta = [];
    this.clouds = [];
    this._cloudInst = null;
    this._cloudSyncAccum = 0;
    this.heroLights = [];
    this.auroraRibbons = [];

    this._twinkleAccum = 0;
    this._auroraAccum = 0;
    this._customUpdaters = [];
    this._queuedTreeRoots = [];
    this._queuedSnowCaps = [];
    this._treeDetailsBaked = false;

    // Named landmark anchors for ChristmasSplines & ChristmasTownEvents
    this.landmarks = {
      treeCenter: new THREE.Vector3(0, 0, 0),
      workshop: new THREE.Vector3(0, 0, -56),
      carousel: new THREE.Vector3(34, 0, 24),
      ferrisWheel: new THREE.Vector3(-48, 0, -40),
      bavaria: new THREE.Vector3(-44, 0, 22),
      clocktower: new THREE.Vector3(52, 0, -38),
      coasterStation: new THREE.Vector3(58, 0, -10),
      dropTower: new THREE.Vector3(52, 0, 58),
      skiJump: new THREE.Vector3(0, 14.5, -132),
      rhineBridge: new THREE.Vector3(-14, 0.8, 114),
      skiLodge: new THREE.Vector3(134, 7.2, 16),
      iglooPavilion: new THREE.Vector3(-124, 3.2, 134),
      gingerbreadHouse: new THREE.Vector3(-126, 11.2, -116)
    };

    this.time = 0;
    this._rootObjects = [];
    this._matCache = new Map();
    this._sharedGeos = [];
    this._sharedTextures = [];

    this._tableGeos = null;
    this._hookGeos = null;
    this._fencePostGeo = null;

    this._dummy = new THREE.Object3D();
    this._colorScratch = new THREE.Color();
    this._vecScratch = new THREE.Vector3();

    this._unitCone14 = this._trackGeo(new THREE.ConeGeometry(1, 1, 18));
    this._unitCone7 = this._trackGeo(new THREE.ConeGeometry(1, 1, 12));
    this._unitTrunk14 = this._trackGeo(new THREE.CylinderGeometry(0.78, 1.15, 1, 16));
    this._rootConeGeo = this._trackGeo(new THREE.ConeGeometry(0.48, 1.7, 10));

    this._softDotTex = this._createRadialSpriteTexture(
      64,
      'rgba(255,255,255,1)',
      'rgba(220,242,255,0.55)',
      'rgba(200,230,255,0)'
    );

    this._acornNutGeo = this._trackGeo(new THREE.SphereGeometry(0.38, 20, 16));
    this._acornCapGeo = this._trackGeo(new THREE.ConeGeometry(0.38, 0.28, 16));
    this._acornStemGeo = this._trackGeo(new THREE.TorusGeometry(0.14, 0.038, 10, 20));
    this._acornGoldMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      roughness: 0.2,
      metalness: 0.72,
      emissive: new THREE.Color(0xff9900),
      emissiveIntensity: 0.65,
      flatShading: false
    });
    this._acornCapMat = this._mat(0xd62828, 0.55, 0.15);

    this.maxParticles = WINTER_CONFIG.maxParticles;
    this.particleGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.14, 0));
    this._initParticlePool();
    this._shockwaveGeo = this._trackGeo(new THREE.TorusGeometry(0.65, 0.095, 8, 28));
    this._initShockwavePool();

    // 1. Sculpted Alpine Mountain & Frozen Rhine Gorge Terrain + Core Festival Village
    this._buildSculptedAlpineTerrainAndPerimeter();
    this._buildOTannenbaumPlaza();
    this._buildSantasWorkshopVillage();
    this._buildGrandCarousel();
    this._buildHolidayFerrisWheel();
    this._buildBavariaVillage();
    this._buildClocktowerAndCoasterStation();
    this._buildFrostbiteDropTower();
    this._buildMarketTablesAndOrnamentHooks();
    this._buildHolidayBouncers();
    this._buildCandyCaneFencesAndSkiRamps();
    this._buildSnowyAlpinePines();

    // 2. Massive Hand-Crafted Alpine Mountain Districts!
    this._buildNorthPoleSkiJumpSummit();
    this._buildFrozenRhineGorgeAndBridge();
    this._buildEastGlacierSkiLodge();
    this._buildOuterWinterAttractions();

    // 3. Bake all queued pine root buttresses & pine snow caps into 2 InstancedMeshes!
    this._bakeQueuedTreeDetails();

    this._buildTwinklingLightsAndSnowfall();
    this._buildFloorAndMidAcorns();
    this._buildHolidayPointLights();
    this._buildStarfieldAndAurora();
  }

  /* =========================================================================
   * ANALYTIC ALPINE MOUNTAIN & FROZEN RHINE GORGE HEIGHTMAP
   * ========================================================================= */
  getTerrainHeight(x, z) {
    const r = Math.hypot(x, z);
    // Keep the central Festival Plaza, Village, Rides & Holiday Express corridor (r < 75) smooth & flat at y = 0!
    if (r < 75) return 0;

    const outerMask = smoothstep(75, 92, r);
    let h = 0;

    // 1. North Pole Alpine Summit Plateau (rises dramatically to +14.5m at z = -126..-170!)
    const northSlope = smoothstep(-88, -124, z);
    const summitPeak = Math.exp(-Math.pow(x / 85, 2)) * 4.0;
    h = Math.max(h, northSlope * (10.5 + summitPeak));

    // 2. NW Gingerbread Bakery Ridge (+11.2m around (-126, -116))
    const gbDist = Math.hypot((x + 126) * 0.9, (z + 116) * 0.9);
    const gbRidge = (1 - smoothstep(18, 46, gbDist)) * 11.2;
    h = Math.max(h, gbRidge);

    // 3. East Glacier Ski-Lodge Ridge (+7.4m around (134, 16) + NE Alpine Peak +9.5m at (136, -96))
    const lodgeDist = Math.hypot((x - 134) * 0.85, (z - 16) * 0.62);
    h = Math.max(h, (1 - smoothstep(16, 48, lodgeDist)) * 7.4);

    const nePeakDist = Math.hypot((x - 136) * 0.9, (z + 96) * 0.9);
    h = Math.max(h, (1 - smoothstep(16, 46, nePeakDist)) * 9.5);

    // 4. West Bavarian Cliff Overlook (+6.5m around (-138, 12))
    const westDist = Math.hypot((x + 138) * 0.88, (z - 12) * 0.58);
    h = Math.max(h, (1 - smoothstep(14, 46, westDist)) * 6.5);

    // 5. SW Frozen Igloo Overlook Plateau (+3.2m around (-124, 134))
    const iglooDist = Math.hypot((x + 124) * 0.9, (z - 134) * 0.9);
    h = Math.max(h, (1 - smoothstep(16, 36, iglooDist)) * 3.4);

    // 6. SE Polar Glacier Mound (+4.8m around (132, 122))
    const seDist = Math.hypot((x - 132) * 0.9, (z - 122) * 0.9);
    h = Math.max(h, (1 - smoothstep(16, 42, seDist)) * 4.8);

    // 7. Gentle snowfield rolling contours
    h += (Math.sin(x * 0.03) * Math.cos(z * 0.032) + 0.5) * 1.1 * smoothstep(88, 130, r) * (1 - northSlope * 0.7);

    // 8. Diagonal Frozen Rhine River Gorge carving smoothly DOWN to -3.8m across the Southern Valley!
    const gorgeCenterZ = 114 - (x + 14) * 0.16;
    const gorgeSpanX = 1 - smoothstep(95, 148, Math.abs(x + 10));
    const gorgeCross = Math.abs(z - gorgeCenterZ);
    const gorgeCarve = (1 - smoothstep(8, 25, gorgeCross)) * gorgeSpanX * smoothstep(80, 96, r);
    if (gorgeCarve > 0.001) {
      h = THREE.MathUtils.lerp(h, -3.8, gorgeCarve);
    }

    return h * outerMask;
  }

  getTerrainNormal(x, z, outVec = null) {
    return computeTerrainNormal((px, pz) => this.getTerrainHeight(px, pz), x, z, outVec, 0.5);
  }

  _getTerrainColor(x, y, z, outColor) {
    // Frozen Rhine Gorge sparkling glacier ice channel
    if (y < -2.3) return outColor.setHex(0x7ae2ff);
    if (y < -0.9) return outColor.setHex(0xb8dcfa);

    // High Alpine Granite Cliff accent on steep mountain shoulders
    if (y > 12.2 && Math.abs(x) > 34) return outColor.setHex(0x8ba2bd);
    if (y > 8.5) return outColor.setHex(0xdceeff);

    // Sparkling winter snowfield with subtle moonlit blue contour variation
    const driftMix = 0.5 + 0.5 * Math.sin(x * 0.045) * Math.cos(z * 0.045);
    outColor.setHex(0xe8f3ff);
    if (driftMix > 0.6) outColor.offsetHSL(-0.005, 0.03, -0.025);
    return outColor;
  }

  /* =========================================================================
   * EXTENSIBILITY & QUERY API (Symmetric with CanopyWorld)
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

  setSnowIntensity(mult = 1.0) {
    const clamped = THREE.MathUtils.clamp(Number(mult) || 0, 0, 2.5);
    this.snowIntensity = clamped;
    if (this.snowPoints) {
      this.snowPoints.visible = clamped > 0.02;
      this.snowPoints.material.opacity = Math.min(0.96, 0.84 * Math.min(1.25, clamped));
      this.snowPoints.material.size = clamped > 1.5 ? 0.78 : 0.62;
    }
  }

  setRideSpeed(mult = 1.0) {
    const n = Number(mult);
    if (Number.isFinite(n)) {
      this.rideSpeedScale = THREE.MathUtils.clamp(n, 0, 3.0);
    }
  }

  setLightIntensity(mult = 1.0) {
    const n = Number(mult);
    if (Number.isFinite(n)) {
      this.lightIntensityScale = THREE.MathUtils.clamp(n, 0, 2.5);
    }
  }

  setNightSkyVisibility(factor = null) {
    if (factor === null || factor === undefined) {
      this._nightSkyOverride = null;
    } else {
      this._nightSkyOverride = THREE.MathUtils.clamp(Number(factor) || 0, 0, 1);
    }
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
        flatShading: false,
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
        flatShading: false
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
      roughness: 0.78,
      metalness: 0.05,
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

    for (let i = 0; i < WINTER_CONFIG.shockwavePoolSize; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x7ee8fa,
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
    const box = {
      x, y, z, hx, hy, hz, yaw,
      cos: Math.cos(yaw),
      sin: Math.sin(yaw)
    };
    this.boxes.push(box);
    return box;
  }

  _addBox(x, y, z, hx, hy, hz, yaw = 0) {
    return this.addBox(x, y, z, hx, hy, hz, yaw);
  }

  /* =========================================================================
   * 1. SCULPTED 340x340 ALPINE TERRAIN, PLAZA, STONE PILLARS & MOUNTAIN RING
   * ========================================================================= */
  _buildSculptedAlpineTerrainAndPerimeter() {
    const { minX, maxX, minZ, maxZ } = this.bounds;

    const terrainMesh = createTerrainMesh({
      bounds: this.bounds,
      skirt: 55,
      segmentsX: 192,
      segmentsZ: 192,
      getHeight: (x, z) => this.getTerrainHeight(x, z),
      getColor: (x, y, z, out) => this._getTerrainColor(x, y, z, out),
      uvTileMeters: 16,
      roughness: 0.92,
      flatShading: false
    });
    terrainMesh.userData.styleRole = 'terrainWorld';
    this._addToScene(terrainMesh);

    const cobbleMat = this._mat(0x6d7c8f, 0.9);
    const iceMat = this._mat(0x9be7ff, 0.22, 0.15, 0x38e8ff, 0.18);

    // Central O' Tannenbaum Grand Plaza
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(16, 16.6, 0.08, 36), cobbleMat);
    plaza.position.y = 0.025;
    plaza.receiveShadow = true;
    this._addToScene(plaza);

    const iceRing = new THREE.Mesh(new THREE.RingGeometry(11.5, 15.2, 40), iceMat);
    iceRing.rotation.x = -Math.PI / 2;
    iceRing.position.y = 0.07;
    iceRing.receiveShadow = true;
    this._addToScene(iceRing);

    const iceRim = new THREE.Mesh(
      new THREE.TorusGeometry(15.3, 0.12, 8, 48),
      this._glowMat(0x7ee8fa, 0.95)
    );
    iceRim.rotation.x = Math.PI / 2;
    iceRim.position.y = 0.13;
    this._addToScene(iceRim);

    // Core Festival Promenade & Train Ring (sit cleanly on r < 75 flat festival basin)
    const walkNS = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.05, 146), cobbleMat);
    walkNS.position.y = 0.02;
    walkNS.receiveShadow = true;
    this._addToScene(walkNS);

    const walkEW = new THREE.Mesh(new THREE.BoxGeometry(146, 0.05, 6.5), cobbleMat);
    walkEW.position.y = 0.02;
    walkEW.receiveShadow = true;
    this._addToScene(walkEW);

    const outerLoop = new THREE.Mesh(new THREE.RingGeometry(68, 74.5, 64), cobbleMat);
    outerLoop.rotation.x = -Math.PI / 2;
    outerLoop.position.y = 0.032;
    outerLoop.receiveShadow = true;
    this._addToScene(outerLoop);

    // Terrain-Conforming Snow-Capped Lantern Pillars around the 340x340 Alpine Perimeter!
    const stoneMat = this._mat(0x5b6778, 0.9);
    const lanternGlow = this._glowMat(0xffe194, 1.35);
    const pillarGeo = this._trackGeo(new THREE.BoxGeometry(1.25, 3.2, 1.25));
    const lampGeo = this._trackGeo(new THREE.SphereGeometry(0.36, 10, 8));

    const pillarSpots = [];
    const step = 16;
    for (let x = minX; x <= maxX; x += step) {
      pillarSpots.push({ x, z: minZ }, { x, z: maxZ });
    }
    for (let z = minZ + step; z <= maxZ - step; z += step) {
      pillarSpots.push({ x: minX, z }, { x: maxX, z });
    }

    const pillarInst = new THREE.InstancedMesh(pillarGeo, stoneMat, pillarSpots.length);
    const lampInst = new THREE.InstancedMesh(lampGeo, lanternGlow, pillarSpots.length);

    for (let i = 0; i < pillarSpots.length; i++) {
      const p = pillarSpots[i];
      const gy = this.getTerrainHeight(p.x, p.z);

      this._dummy.position.set(p.x, gy + 1.5, p.z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      pillarInst.setMatrixAt(i, this._dummy.matrix);

      this._dummy.position.set(p.x, gy + 3.45, p.z);
      this._dummy.updateMatrix();
      lampInst.setMatrixAt(i, this._dummy.matrix);
    }
    pillarInst.instanceMatrix.needsUpdate = true;
    lampInst.instanceMatrix.needsUpdate = true;
    this._addToScene(pillarInst);
    this._addToScene(lampInst);

    // Distant Towering Snow-Capped Alps Ring (2 InstancedMeshes)
    const mtnMat = this._mat(0x3a4e6c, 0.92);
    const mtnPeakMat = this._mat(0xdceeff, 0.92);
    const mtnCount = 22;
    const mtnBaseInst = new THREE.InstancedMesh(this._unitCone7, mtnMat, mtnCount);
    const mtnCapInst = new THREE.InstancedMesh(this._unitCone7, mtnPeakMat, mtnCount);

    for (let i = 0; i < mtnCount; i++) {
      const a = (i / mtnCount) * Math.PI * 2;
      const dist = 235 + (i % 3) * 18;
      const h = 48 + (i % 4) * 16;
      const r = 34 + (i % 3) * 9;
      const mx = Math.cos(a) * dist;
      const mz = Math.sin(a) * dist;

      this._dummy.position.set(mx, h * 0.48, mz);
      this._dummy.rotation.set(0, a, 0);
      this._dummy.scale.set(r, h, r);
      this._dummy.updateMatrix();
      mtnBaseInst.setMatrixAt(i, this._dummy.matrix);

      this._dummy.position.set(mx, h * 0.78, mz);
      this._dummy.scale.set(r * 0.42, h * 0.42, r * 0.42);
      this._dummy.updateMatrix();
      mtnCapInst.setMatrixAt(i, this._dummy.matrix);
    }
    mtnBaseInst.instanceMatrix.needsUpdate = true;
    mtnCapInst.instanceMatrix.needsUpdate = true;
    this._addToScene(mtnBaseInst);
    this._addToScene(mtnCapInst);

    // Soft Moonlit Evening Winter Clouds (80 puffs batched into 1 InstancedMesh!)
    const cloudCount = 20;
    const cloudMat = this._mat(0x526487, 1.0);
    const puffGeo = this._trackGeo(new THREE.SphereGeometry(4.8, 10, 8));
    this._cloudInst = new THREE.InstancedMesh(puffGeo, cloudMat, cloudCount * 4);
    this._cloudInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._cloudInst.frustumCulled = false;

    for (let i = 0; i < cloudCount; i++) {
      const cx = (Math.random() - 0.5) * 340;
      const cy = 58 + Math.random() * 20;
      const cz = (Math.random() - 0.5) * 340;
      this.clouds.push({
        x: cx,
        y: cy,
        z: cz,
        baseY: cy,
        speed: 0.65 + Math.random() * 0.75,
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
    this._dummy.scale.set(1.4, 0.65, 1.0);

    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      for (let j = 0; j < 4; j++) {
        this._dummy.position.set(
          c.x + (j - 1.5) * 3.2,
          c.y + (j % 2) * 0.9,
          c.z + (j % 2) * 1.1
        );
        this._dummy.updateMatrix();
        this._cloudInst.setMatrixAt(idx++, this._dummy.matrix);
      }
    }
    this._cloudInst.instanceMatrix.needsUpdate = true;
  }

  /* =========================================================================
   * 2. CENTERPIECE 26M "O' TANNENBAUM" LIGHT-SHOW CHRISTMAS TREE
   * ========================================================================= */
  _buildOTannenbaumPlaza() {
    const group = new THREE.Group();

    const stage = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.8, 1.1, 24),
      this._mat(0x8d2b2b, 0.82)
    );
    stage.position.y = 0.55;
    stage.castShadow = true;
    stage.receiveShadow = true;
    group.add(stage);

    const stageRim = new THREE.Mesh(
      new THREE.TorusGeometry(7.35, 0.22, 10, 36),
      this._glowMat(0xffd166, 0.95)
    );
    stageRim.rotation.x = Math.PI / 2;
    stageRim.position.y = 1.12;
    group.add(stageRim);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 2.0, 22, 16),
      this._mat(0x5c361e, 0.95)
    );
    trunk.position.y = 11.5;
    trunk.castShadow = true;
    group.add(trunk);

    const pineDark = this._mat(0x165b33, 0.85);
    const pineBright = this._mat(0x1f7a44, 0.85);
    const snowMat = this._mat(0xf2f8ff, 0.9);
    const ornGeo = this._trackGeo(new THREE.SphereGeometry(0.46, 12, 10));
    const ornPlacements = [];

    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const tierY = 6.4 + i * 3.35;
      const tierR = 6.6 * (1 - t * 0.7);
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(tierR, 5.0 - t * 1.3, 16),
        i % 2 === 0 ? pineDark : pineBright
      );
      cone.position.y = tierY;
      cone.castShadow = true;
      cone.receiveShadow = true;
      group.add(cone);

      const snowTrim = new THREE.Mesh(
        new THREE.TorusGeometry(tierR * 0.78, 0.24, 8, 28),
        snowMat
      );
      snowTrim.rotation.x = Math.PI / 2;
      snowTrim.position.y = tierY - 1.45;
      group.add(snowTrim);

      const ringMat = new THREE.MeshStandardMaterial({
        color: LIGHT_COLORS[i % LIGHT_COLORS.length],
        emissive: new THREE.Color(LIGHT_COLORS[i % LIGHT_COLORS.length]),
        emissiveIntensity: 1.35,
        roughness: 0.2,
        flatShading: false
      });
      const lightRing = new THREE.Mesh(
        new THREE.TorusGeometry(tierR * 0.86, 0.16, 10, 32),
        ringMat
      );
      lightRing.rotation.x = Math.PI / 2;
      lightRing.position.y = tierY - 1.05;
      group.add(lightRing);
      this.tannenbaumRings.push({ mesh: lightRing, mat: ringMat, idx: i });

      const ornCount = Math.max(4, 10 - i);
      for (let k = 0; k < ornCount; k++) {
        const a = (k / ornCount) * Math.PI * 2 + i * 0.5;
        ornPlacements.push({
          x: Math.cos(a) * (tierR * 0.85),
          y: tierY - 1.3,
          z: Math.sin(a) * (tierR * 0.85),
          color: LIGHT_COLORS[(k + i) % LIGHT_COLORS.length]
        });
      }
    }

    if (ornPlacements.length > 0) {
      const ornMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const ornInst = new THREE.InstancedMesh(ornGeo, ornMat, ornPlacements.length);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.setScalar(1);
      for (let i = 0; i < ornPlacements.length; i++) {
        const o = ornPlacements[i];
        this._dummy.position.set(o.x, o.y, o.z);
        this._dummy.updateMatrix();
        ornInst.setMatrixAt(i, this._dummy.matrix);
        this._colorScratch.setHex(o.color);
        ornInst.setColorAt(i, this._colorScratch);
      }
      ornInst.instanceMatrix.needsUpdate = true;
      if (ornInst.instanceColor) ornInst.instanceColor.needsUpdate = true;
      group.add(ornInst);
    }

    const starGroup = new THREE.Group();
    starGroup.position.y = 26.8;
    const starMat = this._glowMat(0xfff35c, 1.85);
    const starOctGeo = this._trackGeo(new THREE.OctahedronGeometry(1.75, 0));
    const sA = new THREE.Mesh(starOctGeo, starMat);
    const sB = new THREE.Mesh(starOctGeo, starMat);
    sB.rotation.set(Math.PI / 4, Math.PI / 4, Math.PI / 4);
    starGroup.add(sA, sB);
    group.add(starGroup);
    this.tannenbaumStar = starGroup;

    const unitBoxGeo = this._trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const unitBowGeo = this._trackGeo(new THREE.TorusGeometry(0.26, 0.09, 8, 16));
    const ribbonMat = this._glowMat(0xffd700, 0.4);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const h = 1.2 + (i % 2) * 0.4;
      const g = new THREE.Group();
      const box = new THREE.Mesh(unitBoxGeo, this._mat(GIFT_COLORS[i % GIFT_COLORS.length], 0.55, 0.08));
      box.scale.set(1.4, h, 1.4);
      box.position.y = h * 0.5;
      box.castShadow = true;
      box.receiveShadow = true;

      const ribA = new THREE.Mesh(unitBoxGeo, ribbonMat);
      ribA.scale.set(1.48, h + 0.06, 0.28);
      ribA.position.y = h * 0.5;

      const ribB = new THREE.Mesh(unitBoxGeo, ribbonMat);
      ribB.scale.set(0.28, h + 0.06, 1.48);
      ribB.position.y = h * 0.5;

      const bow = new THREE.Mesh(unitBowGeo, ribbonMat);
      bow.scale.setScalar(1.3);
      bow.position.y = h + 0.14;
      bow.rotation.x = Math.PI / 2;

      g.add(box, ribA, ribB, bow);
      g.position.set(Math.cos(a) * 5.2, 1.1, Math.sin(a) * 5.2);
      g.rotation.y = a;
      group.add(g);
    }

    this._addToScene(group);

    this.addBox(0, 0.55, 0, 6.8, 0.55, 6.8, 0);
    this.trees.push({
      type: 'tannenbaum',
      x: 0,
      z: 0,
      baseY: 1.1,
      radius: 1.85,
      height: 23.5,
      topY: 23.5,
      canopyY: 25.2,
      canopyRadius: 5.5
    });
  }

  /* =========================================================================
   * 3. NORTH POLE PLAZA — SANTA'S WORKSHOP & GIANT CANDY-CANE ARCHWAY
   * ========================================================================= */
  _buildSantasWorkshopVillage() {
    const wx = 0;
    const wz = -56;
    const group = new THREE.Group();
    group.position.set(wx, 0, wz);

    const logWall = this._mat(0x8d4a2b, 0.88);
    const redTrim = this._mat(0xc1121f, 0.72);
    const snowRoofMat = this._mat(0xf2f8ff, 0.9);
    const winGlow = this._glowMat(0xffdd80, 1.4);
    const goldMat = this._glowMat(0xffd700, 0.7);

    const body = new THREE.Mesh(new THREE.BoxGeometry(15, 6.2, 10), logWall);
    body.position.y = 3.1;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const beamGeo = this._trackGeo(new THREE.BoxGeometry(0.55, 6.4, 0.55));
    for (const sx of [-7.55, 7.55]) {
      for (const sz of [-5.05, 5.05]) {
        const beam = new THREE.Mesh(beamGeo, redTrim);
        beam.position.set(sx, 3.2, sz);
        group.add(beam);
      }
    }

    const roof = new THREE.Mesh(new THREE.ConeGeometry(11.4, 4.4, 4), snowRoofMat);
    roof.position.y = 8.4;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.25, 1.0, 0.88);
    roof.castShadow = true;
    roof.receiveShadow = true;
    group.add(roof);

    const winGeo = this._trackGeo(new THREE.BoxGeometry(2.4, 2.2, 0.22));
    for (const xOff of [-4.4, 4.4]) {
      const win = new THREE.Mesh(winGeo, winGlow);
      win.position.set(xOff, 3.4, 5.05);
      group.add(win);
    }

    const door = new THREE.Mesh(new THREE.BoxGeometry(3.0, 4.2, 0.28), redTrim);
    door.position.set(0, 2.1, 5.05);
    group.add(door);

    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.26, 10, 20), this._mat(0x1f7a44, 0.8));
    wreath.position.set(0, 4.9, 5.25);
    group.add(wreath);

    const wreathBow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), goldMat);
    wreathBow.position.set(0, 4.0, 5.38);
    group.add(wreathBow);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5.5, 1.8), this._mat(0x9e3434, 0.88));
    chimney.position.set(4.5, 8.2, -1.8);
    chimney.castShadow = true;
    group.add(chimney);

    const archGroup = new THREE.Group();
    archGroup.position.set(0, 0, 14);
    const whiteMat = this._mat(0xffffff, 0.65);
    const archSegGeo = this._trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 1.2, 14));
    for (const side of [-1, 1]) {
      for (let seg = 0; seg < 6; seg++) {
        const post = new THREE.Mesh(archSegGeo, seg % 2 === 0 ? redTrim : whiteMat);
        post.position.set(side * 5.6, 0.6 + seg * 1.2, 0);
        post.castShadow = true;
        archGroup.add(post);
      }
    }
    const archTop = new THREE.Mesh(
      new THREE.TorusGeometry(5.6, 0.45, 10, 28, Math.PI),
      this._glowMat(0xff4d6d, 0.65)
    );
    archTop.position.set(0, 7.2, 0);
    archGroup.add(archTop);

    const archSign = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.25, 0.42), goldMat);
    archSign.position.set(0, 12.6, 0);
    archGroup.add(archSign);

    const signBulbGeo = this._trackGeo(new THREE.SphereGeometry(0.18, 8, 6));
    const signBulbMat = this._glowMat(0xfff35c, 1.7);
    for (let b = -2; b <= 2; b++) {
      const bulb = new THREE.Mesh(signBulbGeo, signBulbMat);
      bulb.position.set(b * 1.15, 13.35, 0.15);
      archGroup.add(bulb);
    }

    const poleGroup = new THREE.Group();
    poleGroup.position.set(7.8, 0, 10.5);
    const npSegGeo = this._trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 0.72, 12));
    for (let seg = 0; seg < 5; seg++) {
      const pSeg = new THREE.Mesh(npSegGeo, seg % 2 === 0 ? redTrim : whiteMat);
      pSeg.position.y = 0.36 + seg * 0.72;
      pSeg.castShadow = true;
      poleGroup.add(pSeg);
    }
    const npGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), goldMat);
    npGlobe.position.y = 3.92;
    poleGroup.add(npGlobe);

    const arrowGeo = this._trackGeo(new THREE.BoxGeometry(1.7, 0.34, 0.12));
    const arrowA = new THREE.Mesh(arrowGeo, this._mat(0x1f7a44, 0.75));
    arrowA.position.set(-0.7, 3.15, 0);
    arrowA.rotation.y = 0.25;
    const arrowB = new THREE.Mesh(arrowGeo, redTrim);
    arrowB.position.set(0.65, 2.55, 0);
    arrowB.rotation.y = -0.35;
    poleGroup.add(arrowA, arrowB);
    group.add(poleGroup);

    group.add(archGroup);
    this._addToScene(group);

    this.addBox(wx, 3.1, wz, 7.6, 3.1, 5.1, 0);
    this.addBox(wx, 7.1, wz, 5.8, 1.1, 3.8, 0);
    this.decks.push({ x: wx, y: 9.8, z: wz + 5.2, deckTopY: 8.2 });
  }

  /* =========================================================================
   * 4. FESTA ITALIA — SPINNING GRAND CAROUSEL
   * ========================================================================= */
  _buildGrandCarousel() {
    const cx = 34;
    const cz = 24;
    const root = new THREE.Group();
    root.position.set(cx, 0, cz);

    const goldMat = this._glowMat(0xffd166, 0.6);
    const creamMat = this._mat(0xfff5e4, 0.78);
    const redMat = this._mat(0xd62828, 0.65, 0.05, 0xff5a00, 0);
    const tealMat = this._mat(0x1982c4, 0.65, 0.05, 0xff5a00, 0);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 8.2, 0.9, 32), creamMat);
    base.position.y = 0.45;
    base.castShadow = true;
    base.receiveShadow = true;
    root.add(base);

    const turntable = new THREE.Group();
    turntable.position.y = 0.9;
    root.add(turntable);
    this.carouselTurntable = turntable;

    const centerCol = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 5.0, 18), goldMat);
    centerCol.position.y = 2.5;
    centerCol.castShadow = true;
    turntable.add(centerCol);

    const horseColors = [0xffffff, 0xffd166, 0xff99c8, 0x7ee8fa];
    const poleGeo = this._trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 4.9, 10));
    const horseBodyGeo = this._trackGeo(new THREE.CapsuleGeometry(0.28, 0.85, 6, 12));
    const horseNeckGeo = this._trackGeo(new THREE.CapsuleGeometry(0.16, 0.45, 5, 10));
    const saddleGeo = this._trackGeo(new THREE.BoxGeometry(0.6, 0.18, 0.5));

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const hx = Math.cos(a) * 5.2;
      const hz = Math.sin(a) * 5.2;

      const pole = new THREE.Mesh(poleGeo, goldMat);
      pole.position.set(hx, 2.45, hz);
      turntable.add(pole);

      const horseGroup = new THREE.Group();
      horseGroup.position.set(hx, 1.5, hz);
      horseGroup.rotation.y = -a;

      const hMat = this._mat(horseColors[i % horseColors.length], 0.45, 0.15);
      const hBody = new THREE.Mesh(horseBodyGeo, hMat);
      hBody.rotation.x = Math.PI / 2;
      hBody.castShadow = true;
      const hNeck = new THREE.Mesh(horseNeckGeo, hMat);
      hNeck.position.set(0, 0.42, 0.48);
      hNeck.rotation.x = 0.25;
      const saddle = new THREE.Mesh(saddleGeo, redMat);
      saddle.position.y = 0.24;
      horseGroup.add(hBody, hNeck, saddle);

      turntable.add(horseGroup);
      this.carouselHorses.push({ mesh: horseGroup, phase: i * (Math.PI / 2) });
    }

    const canopyGroup = new THREE.Group();
    canopyGroup.position.y = 5.8;
    const slices = 20;
    const sliceAngle = (Math.PI * 2) / slices;
    const sliceGeo = this._trackGeo(new THREE.ConeGeometry(8.2, 3.2, 3, 1, false, 0, sliceAngle + 0.015));

    for (let i = 0; i < slices; i++) {
      const slice = new THREE.Mesh(sliceGeo, i % 2 === 0 ? redMat : tealMat);
      slice.position.y = 1.4;
      slice.rotation.y = i * sliceAngle;
      slice.castShadow = true;
      canopyGroup.add(slice);
    }

    const marquee = new THREE.Mesh(
      new THREE.TorusGeometry(8.1, 0.28, 10, 36),
      this._glowMat(0xffe066, 1.3)
    );
    marquee.rotation.x = Math.PI / 2;
    marquee.position.y = -0.1;
    canopyGroup.add(marquee);

    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), this._glowMat(0xfff35c, 1.55));
    finial.position.y = 3.35;
    canopyGroup.add(finial);

    root.add(canopyGroup);
    this._addToScene(root);

    this.addBox(cx, 0.45, cz, 6.8, 0.45, 6.8, 0);
    this.bouncers.push({
      name: 'CAROUSEL CANOPY BOING',
      x: cx,
      z: cz,
      poleRadius: 1.85,
      canopyY: 7.4,
      canopyRadius: 8.1,
      bounceVel: 27.0,
      bounceGroup: canopyGroup,
      visionMats: [redMat, tealMat],
      squish: 0,
      squishVel: 0
    });
  }

  /* =========================================================================
   * 5. ALPINE RIDE ZONE — 26M GLOWING HOLIDAY FERRIS WHEEL
   * ========================================================================= */
  _buildHolidayFerrisWheel() {
    const fx = -48;
    const fz = -40;
    const root = new THREE.Group();
    root.position.set(fx, 0, fz);
    root.rotation.y = 0.52;

    const steelMat = this._mat(0xdce6f0, 0.4, 0.65);
    const redGlow = this._glowMat(0xff4d6d, 1.15);
    const cyanGlow = this._glowMat(0x38e8ff, 1.15);
    const goldGlow = this._glowMat(0xffd700, 1.25);

    const hubY = 15.2;
    const wheelR = 11.4;

    const legGeo = this._trackGeo(new THREE.CylinderGeometry(0.32, 0.48, 16.5, 12));
    for (const sz of [-2.4, 2.4]) {
      for (const sx of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, steelMat);
        leg.position.set(sx * 3.8, hubY * 0.48, sz);
        leg.rotation.z = sx * 0.25;
        leg.castShadow = true;
        root.add(leg);
      }
    }

    const deck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.4, 6.2), this._mat(0x7c4e28, 0.88));
    deck.position.y = 0.7;
    deck.castShadow = true;
    deck.receiveShadow = true;
    root.add(deck);

    const rotor = new THREE.Group();
    rotor.position.set(0, hubY, 0);
    root.add(rotor);
    this.ferrisRotor = rotor;

    const outerRimGeo = this._trackGeo(new THREE.TorusGeometry(wheelR, 0.24, 10, 48));
    const innerRimGeo = this._trackGeo(new THREE.TorusGeometry(wheelR * 0.56, 0.16, 8, 36));
    for (const sz of [-1.25, 1.25]) {
      const outerRim = new THREE.Mesh(outerRimGeo, cyanGlow);
      outerRim.position.z = sz;
      rotor.add(outerRim);

      const innerRim = new THREE.Mesh(innerRimGeo, goldGlow);
      innerRim.position.z = sz;
      rotor.add(innerRim);
    }

    const hubStar = new THREE.Mesh(new THREE.OctahedronGeometry(1.6, 0), redGlow);
    rotor.add(hubStar);
    this.ferrisHubStar = hubStar;

    const spokeGeo = this._trackGeo(new THREE.CylinderGeometry(0.11, 0.11, wheelR * 2, 8));
    const cabinGeo = this._trackGeo(new THREE.BoxGeometry(1.5, 1.45, 2.1));
    const roofGeo = this._trackGeo(new THREE.ConeGeometry(1.3, 0.7, 4));
    const snowMat = this._mat(0xf2f8ff, 0.85);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI;
      for (const sz of [-1.25, 1.25]) {
        const spoke = new THREE.Mesh(spokeGeo, steelMat);
        spoke.position.z = sz;
        spoke.rotation.z = ang;
        rotor.add(spoke);
      }
    }

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const cabinPivot = new THREE.Group();
      cabinPivot.position.set(Math.cos(a) * wheelR, Math.sin(a) * wheelR, 0);

      const col = LIGHT_COLORS[i % LIGHT_COLORS.length];
      const cabinBody = new THREE.Mesh(cabinGeo, this._glowMat(col, 0.82));
      cabinBody.position.y = -0.85;
      cabinBody.castShadow = true;

      const cabinRoof = new THREE.Mesh(roofGeo, snowMat);
      cabinRoof.position.y = 0.22;
      cabinRoof.rotation.y = Math.PI / 4;

      cabinPivot.add(cabinBody, cabinRoof);
      rotor.add(cabinPivot);
      this.ferrisCabins.push(cabinPivot);
    }

    this._addToScene(root);
    this.addBox(fx, 0.7, fz, 5.2, 0.7, 3.2, 0.52);
    this.decks.push({ x: fx + 8, y: 12.2, z: fz + 8, deckTopY: 1.4 });
  }

  /* =========================================================================
   * 6. BAVARIA / OKTOBERFEST VILLAGE (HALF-TIMBERED SNOWY CHALETS)
   * ========================================================================= */
  _buildBavariaVillage() {
    const chalets = [
      { x: -46, z:  14, w: 10.5, h: 5.4, d: 8.2, wallCol: 0xfff1d6, yaw:  0.18 },
      { x: -51, z:  29, w: 11.2, h: 5.8, d: 8.5, wallCol: 0xf7d6e0, yaw:  0.42 },
      { x: -34, z:  46, w: 10.0, h: 5.2, d: 8.0, wallCol: 0xd8f3dc, yaw: -0.22 }
    ];

    const timberMat = this._mat(0x5c361e, 0.9);
    const snowRoofMat = this._mat(0xf2f8ff, 0.9);
    const winGlow = this._glowMat(0xffe082, 1.4);
    const eaveLightMat = this._glowMat(0xffba42, 1.25);
    const winGeo = this._trackGeo(new THREE.BoxGeometry(1.9, 1.8, 0.22));
    const mullionVGeo = this._trackGeo(new THREE.BoxGeometry(0.12, 1.84, 0.26));
    const mullionHGeo = this._trackGeo(new THREE.BoxGeometry(1.94, 0.12, 0.26));

    for (const c of chalets) {
      const gy = this.getTerrainHeight(c.x, c.z);
      const g = new THREE.Group();
      g.position.set(c.x, gy, c.z);
      g.rotation.y = c.yaw;

      const wall = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), this._mat(c.wallCol, 0.85));
      wall.position.y = c.h * 0.5;
      wall.castShadow = true;
      wall.receiveShadow = true;
      g.add(wall);

      const midBeam = new THREE.Mesh(new THREE.BoxGeometry(c.w + 0.16, 0.28, c.d + 0.16), timberMat);
      midBeam.position.y = c.h * 0.55;
      g.add(midBeam);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(c.w, c.d) * 0.78, 3.6, 4), snowRoofMat);
      roof.position.y = c.h + 1.8;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      g.add(roof);

      const eaveTrim = new THREE.Mesh(new THREE.BoxGeometry(c.w + 0.45, 0.22, c.d + 0.45), eaveLightMat);
      eaveTrim.position.y = c.h + 0.08;
      g.add(eaveTrim);

      for (const wx of [-c.w * 0.26, c.w * 0.26]) {
        const wy = c.h * 0.55;
        const wz = c.d * 0.5 + 0.06;
        const win = new THREE.Mesh(winGeo, winGlow);
        win.position.set(wx, wy, wz);
        const mv = new THREE.Mesh(mullionVGeo, timberMat);
        mv.position.set(wx, wy, wz);
        const mh = new THREE.Mesh(mullionHGeo, timberMat);
        mh.position.set(wx, wy, wz);
        g.add(win, mv, mh);
      }

      this._addToScene(g);
      this.addBox(c.x, gy + c.h * 0.5, c.z, c.w * 0.5 + 0.1, c.h * 0.5, c.d * 0.5 + 0.1, c.yaw);
      this.addBox(c.x, gy + c.h + 1.0, c.z, c.w * 0.36, 0.85, c.d * 0.36, c.yaw);
      this.decks.push({ x: c.x, y: gy + c.h + 3.4, z: c.z, deckTopY: gy + c.h + 1.8 });
    }
  }

  /* =========================================================================
   * 7. CLOCKTOWER & ALPINE COASTER BOARDING STATION
   * ========================================================================= */
  _buildClocktowerAndCoasterStation() {
    const tx = 52;
    const tz = -38;
    const tower = new THREE.Group();
    tower.position.set(tx, 0, tz);

    const stoneMat = this._mat(0xc9ced6, 0.86);
    const slateMat = this._mat(0x2b3e57, 0.82);
    const snowMat = this._mat(0xf2f8ff, 0.9);
    const faceGlow = this._glowMat(0xfff5cc, 1.35);
    const goldGlow = this._glowMat(0xffd700, 1.0);
    const handMat = this._mat(0x1b2028, 0.4);

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(5.6, 14.5, 5.6), stoneMat);
    shaft.position.y = 7.25;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    tower.add(shaft);

    const ledge = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.65, 7.2), snowMat);
    ledge.position.y = 14.5;
    ledge.castShadow = true;
    ledge.receiveShadow = true;
    tower.add(ledge);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.65, 6.4, 4), slateMat);
    spire.position.set(0, 18.0, -0.6);
    spire.rotation.y = Math.PI / 4;
    spire.castShadow = true;
    tower.add(spire);

    const spireFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), goldGlow);
    spireFinial.position.set(0, 21.4, -0.6);
    tower.add(spireFinial);

    const faceGeo = this._trackGeo(new THREE.CylinderGeometry(1.65, 1.65, 0.16, 24));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const face = new THREE.Mesh(faceGeo, faceGlow);
      face.position.set(Math.sin(a) * 2.82, 11.4, Math.cos(a) * 2.82);
      face.rotation.x = Math.PI / 2;
      face.rotation.z = -a;
      tower.add(face);
    }

    const hourPivot = new THREE.Group();
    hourPivot.position.set(0, 11.4, 2.94);
    const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 0.08), handMat);
    hourHand.position.y = 0.42;
    hourPivot.add(hourHand);

    const minPivot = new THREE.Group();
    minPivot.position.set(0, 11.4, 2.98);
    const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.32, 0.08), handMat);
    minHand.position.y = 0.62;
    minPivot.add(minHand);

    tower.add(hourPivot, minPivot);
    this.clockHands = { hour: hourPivot, minute: minPivot };

    this._addToScene(tower);
    this.addBox(tx, 7.25, tz, 2.95, 7.25, 2.95, 0);
    this.addBox(tx, 14.5, tz, 3.65, 0.35, 3.65, 0);
    this.decks.push({ x: tx, y: 15.2, z: tz + 2.4, deckTopY: 14.85 });

    const sx = 58;
    const sz = -10;
    const stGroup = new THREE.Group();
    stGroup.position.set(sx, 0, sz);

    const stBase = new THREE.Mesh(new THREE.BoxGeometry(10, 4.2, 14), this._mat(0x6e473b, 0.88));
    stBase.position.y = 2.1;
    stBase.castShadow = true;
    stBase.receiveShadow = true;
    stGroup.add(stBase);

    const stRoof = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.7, 15.2), snowMat);
    stRoof.position.y = 4.55;
    stRoof.castShadow = true;
    stGroup.add(stRoof);

    const stNeon = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.85, 9.5), this._glowMat(0x38e8ff, 1.45));
    stNeon.position.set(-5.2, 4.9, 0);
    stGroup.add(stNeon);

    this._addToScene(stGroup);
    this.addBox(sx, 2.45, sz, 5.4, 2.45, 7.3, 0);
    this.decks.push({ x: sx, y: 6.4, z: sz, deckTopY: 4.9 });
  }

  /* =========================================================================
   * 8. "FROSTBITE DROP" TOWER
   * ========================================================================= */
  _buildFrostbiteDropTower() {
    const dx = 52;
    const dz = 58;
    const root = new THREE.Group();
    root.position.set(dx, 0, dz);

    const redMat = this._mat(0xd62828, 0.55);
    const whiteMat = this._mat(0xf2f8ff, 0.6);
    const cyanGlow = this._glowMat(0x38e8ff, 1.35);

    const towerSegGeo = this._trackGeo(new THREE.CylinderGeometry(1.15, 1.2, 2.0, 14));
    for (let i = 0; i < 13; i++) {
      const seg = new THREE.Mesh(towerSegGeo, i % 2 === 0 ? redMat : whiteMat);
      seg.position.y = 1.0 + i * 2.0;
      seg.castShadow = true;
      root.add(seg);
    }

    const crown = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), cyanGlow);
    crown.position.y = 27.6;
    root.add(crown);
    this.dropCrown = crown;

    const carriage = new THREE.Group();
    carriage.position.y = 3.2;
    const ringMat = this._mat(0xffba08, 0.45, 0.25, 0xff5a00, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.55, 10, 28), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.castShadow = true;
    carriage.add(ring);

    const deckRing = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.75, 0.35, 24), cyanGlow);
    carriage.add(deckRing);

    root.add(carriage);
    this._addToScene(root);

    this.dropCarriage = carriage;
    this.dropBouncer = {
      name: 'FROSTBITE DROP LAUNCH',
      x: dx,
      z: dz,
      poleRadius: 1.25,
      poleTopY: 26.2,
      canopyY: 3.65,
      canopyRadius: 3.1,
      bounceVel: 29.5,
      bounceGroup: carriage,
      visionMats: [ringMat],
      squish: 0,
      squishVel: 0
    };
    this.bouncers.push(this.dropBouncer);
  }

  /* =========================================================================
   * 9. WINTER MARKET COCOA TABLES, HANGING WREATHS & SNOWMAN SPOTS
   * ========================================================================= */
  addMarketTable(cfg) {
    if (!this._tableGeos) {
      this._tableGeos = {
        top: this._trackGeo(new THREE.BoxGeometry(3.8, 0.24, 1.9)),
        runner: this._trackGeo(new THREE.BoxGeometry(3.86, 0.05, 0.6)),
        leg: this._trackGeo(new THREE.BoxGeometry(0.2, 1.15, 0.2))
      };
    }

    const gy = Number.isFinite(cfg.baseY) ? cfg.baseY : this.getTerrainHeight(cfg.x, cfg.z);
    const rot = cfg.rot || 0;
    const woodMat = this._mat(0x8d562d, 0.88);
    const clothMat = this._mat(0xc1121f, 0.78);
    const snowMat = this._mat(0xf2f8ff, 0.92);

    const g = new THREE.Group();
    g.position.set(cfg.x, gy, cfg.z);
    g.rotation.y = rot;

    const top = new THREE.Mesh(this._tableGeos.top, clothMat);
    top.position.y = 1.15;
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);

    const runner = new THREE.Mesh(this._tableGeos.runner, snowMat);
    runner.position.y = 1.28;
    g.add(runner);

    for (const lx of [-1.5, 1.5]) {
      for (const lz of [-0.65, 0.65]) {
        const leg = new THREE.Mesh(this._tableGeos.leg, woodMat);
        leg.position.set(lx, 0.58, lz);
        leg.castShadow = true;
        g.add(leg);
      }
    }

    this._addToScene(g);
    this.addBox(cfg.x, gy + 0.62, cfg.z, 1.92, 0.65, 0.98, rot);
    const tbl = { x: cfg.x, y: gy + 1.3, z: cfg.z, rot };
    this.picnicTables.push(tbl);
    return tbl;
  }

  _addMarketTable(cfg) {
    return this.addMarketTable(cfg);
  }

  addShepherdHook(h) {
    if (!this._hookGeos) {
      this._hookGeos = {
        staff: this._trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 10)),
        arc: this._trackGeo(new THREE.TorusGeometry(0.55, 0.07, 8, 16, Math.PI))
      };
    }
    const gy = this.getTerrainHeight(h.x, h.z);
    const ironMat = this._mat(0x222933, 0.5, 0.65);
    const g = new THREE.Group();
    g.position.set(h.x, gy, h.z);
    const staff = new THREE.Mesh(this._hookGeos.staff, ironMat);
    staff.position.y = 2.3;
    staff.castShadow = true;
    const arc = new THREE.Mesh(this._hookGeos.arc, ironMat);
    arc.position.set(0.55, 4.6, 0);
    g.add(staff, arc);
    this._addToScene(g);

    const hook = { x: h.x + 1.1, y: gy + 4.1, z: h.z };
    this.feederHooks.push(hook);
    return hook;
  }

  _buildMarketTablesAndOrnamentHooks() {
    const tableConfigs = [
      { x: -24, z:  22, rot:  0.2 },
      { x: -32, z:  28, rot: -0.15 },
      { x:  18, z:  30, rot:  0.3 },
      { x:  26, z:  38, rot: -0.25 },
      { x: -16, z: -32, rot:  0.12 },
      { x:  22, z: -32, rot: -0.2 }
    ];

    for (const cfg of tableConfigs) this.addMarketTable(cfg);

    const hookSpots = [
      { x: -18, z:  -8 },
      { x:  18, z:   8 },
      { x: -34, z: -20 },
      { x:  38, z: -22 },
      { x:  36, z:  46 },
      { x: -26, z:  54 }
    ];

    for (const h of hookSpots) this.addShepherdHook(h);

    this.gnomeSpots.push(
      { x: -10, z: -44 }, { x:  10, z: -44 },
      { x: -14, z:  14 }, { x:  14, z:  14 },
      { x: -36, z:  16 }, { x: -42, z:  36 },
      { x:  42, z:  12 }, { x:  44, z: -26 },
      { x: -24, z: -50 }, { x:  28, z: -52 },
      { x:  12, z:  48 }, { x: -12, z:  56 }
    );
  }

  /* =========================================================================
   * 10. FESTIVE HOLIDAY BOUNCERS (Terrain-Planted!)
   * ========================================================================= */
  addBouncer(cfg) {
    const gy = Number.isFinite(cfg.baseY) ? cfg.baseY : this.getTerrainHeight(cfg.x, cfg.z);
    const root = new THREE.Group();
    root.position.set(cfg.x, gy, cfg.z);

    if (cfg.kind === 'ornament') {
      const bounceGroup = new THREE.Group();
      bounceGroup.position.y = 1.65;

      const ballMat = this._mat(cfg.colorA, 0.25, 0.55, 0xff5a00, 0);
      const stripeMat = this._mat(cfg.colorB, 0.35, 0.35, 0xff5a00, 0);

      const orb = new THREE.Mesh(new THREE.SphereGeometry(cfg.r, 20, 16), ballMat);
      orb.scale.set(1.05, 0.62, 1.05);
      orb.castShadow = true;
      bounceGroup.add(orb);

      const band = new THREE.Mesh(new THREE.TorusGeometry(cfg.r * 0.96, 0.22, 10, 32), stripeMat);
      band.rotation.x = Math.PI / 2;
      bounceGroup.add(band);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.82, 0.36, 14), this._glowMat(0xffd700, 0.55));
      cap.position.y = cfg.r * 0.58;
      bounceGroup.add(cap);

      root.add(bounceGroup);
      this._addToScene(root);

      const bouncer = {
        name: cfg.name || 'GIANT ORNAMENT BOING',
        x: cfg.x,
        z: cfg.z,
        poleRadius: 0,
        canopyY: gy + 1.65 + cfg.r * 0.62,
        canopyRadius: cfg.r + 0.2,
        bounceVel: cfg.bounceVel,
        bounceGroup,
        visionMats: [ballMat, stripeMat],
        squish: 0,
        squishVel: 0
      };
      this.bouncers.push(bouncer);
      return bouncer;
    }

    const bounceGroup = new THREE.Group();
    bounceGroup.position.y = 1.0;

    const wrapMat = this._mat(cfg.padColor, 0.52, 0.1, 0xff5a00, 0);
    const ribbonMat = this._mat(0xffd700, 0.3, 0.6, 0xff5a00, 0);

    const box = new THREE.Mesh(new THREE.BoxGeometry(cfg.r * 1.75, 1.6, cfg.r * 1.75), wrapMat);
    box.castShadow = true;
    box.receiveShadow = true;
    bounceGroup.add(box);

    const ribA = new THREE.Mesh(new THREE.BoxGeometry(cfg.r * 1.82, 1.66, 0.65), ribbonMat);
    const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.66, cfg.r * 1.82), ribbonMat);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.22, 8, 20), ribbonMat);
    bow.rotation.x = Math.PI / 2;
    bow.position.y = 0.92;
    bounceGroup.add(ribA, ribB, bow);

    root.add(bounceGroup);
    this._addToScene(root);

    const bouncer = {
      name: cfg.name || 'GIFT BOX LAUNCH',
      x: cfg.x,
      z: cfg.z,
      poleRadius: 0,
      canopyY: gy + 1.95,
      canopyRadius: cfg.r + 0.15,
      bounceVel: cfg.bounceVel,
      bounceGroup,
      visionMats: [wrapMat, ribbonMat],
      squish: 0,
      squishVel: 0
    };
    this.bouncers.push(bouncer);
    return bouncer;
  }

  _buildHolidayBouncers() {
    const configs = [
      { kind: 'gift',     x: -16, z:  16, r: 3.1, padColor: 0xe63946, bounceVel: 26.0 },
      { kind: 'ornament', x:  16, z:  14, r: 2.9, colorA: 0x38e8ff, colorB: 0xffffff, bounceVel: 25.5 },
      { kind: 'gift',     x:  22, z: -24, r: 3.1, padColor: 0x2a9d8f, bounceVel: 27.0 },
      { kind: 'ornament', x: -20, z: -22, r: 2.9, colorA: 0xff4d6d, colorB: 0xffd700, bounceVel: 26.0 },
      { kind: 'gift',     x: -36, z: -36, r: 3.2, padColor: 0x9b5de5, bounceVel: 28.0 },
      { kind: 'ornament', x:  44, z: -26, r: 3.0, colorA: 0xffba08, colorB: 0xd62828, bounceVel: 27.5 },
      { kind: 'gift',     x: -60, z:  -6, r: 3.1, padColor: 0x1982c4, bounceVel: 26.5 }
    ];

    for (const cfg of configs) this.addBouncer(cfg);
  }

  /* =========================================================================
   * 11. CANDY-CANE WALL-RUN BOARDS & ICY SKI-JUMP KICKER RAMPS (Terrain-Aware)
   * ========================================================================= */
  addRamp(cfg) {
    const gy = Number.isFinite(cfg.baseY) ? cfg.baseY : this.getTerrainHeight(cfg.x, cfg.z);
    const iceMat = this._mat(0xb8eeff, 0.3, 0.15);
    const snowMat = this._mat(0xf2f8ff, 0.9);
    const lipMat = this._glowMat(cfg.lipColor ?? 0xff4d6d, 0.85);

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

    const mesh = new THREE.Mesh(extrudeGeo, snowMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    const slopeAngle = Math.atan2(cfg.height, cfg.length);
    const slopeLen = Math.hypot(cfg.length, cfg.height);
    const inlay = new THREE.Mesh(new THREE.BoxGeometry(cfg.width * 0.72, 0.06, slopeLen - 0.5), iceMat);
    inlay.position.set(0, cfg.height * 0.5 + 0.03, 0);
    inlay.rotation.x = -slopeAngle;
    group.add(inlay);

    const lip = new THREE.Mesh(new THREE.BoxGeometry(cfg.width + 0.06, 0.1, 0.65), lipMat);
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
    if (!this._fencePostGeo) {
      this._fencePostGeo = this._trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 3.9, 12));
    }

    const gy = Number.isFinite(cfg.baseY) ? cfg.baseY : this.getTerrainHeight(cfg.x, cfg.z);
    const timberMat = this._mat(0x6e3f23, 0.88);
    const snowMat = this._mat(0xf2f8ff, 0.9);
    const candyRed = this._mat(0xd62828, 0.65);

    const group = new THREE.Group();
    group.position.set(cfg.x, gy, cfg.z);
    group.rotation.y = cfg.yaw;

    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(cfg.thickness, cfg.height, cfg.length), timberMat);
    mainBody.position.y = cfg.height * 0.5;
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    group.add(mainBody);

    const visionMat = this._mat(0xff4d6d, 0.55, 0.05, 0xff5a00, 0);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(cfg.thickness + 0.06, 0.46, cfg.length - 0.3), visionMat);
    stripe.position.y = cfg.height * 0.62;
    group.add(stripe);

    const postCount = Math.max(3, Math.round(cfg.length / 2.8) + 1);
    for (let i = 0; i < postCount; i++) {
      const zOff = -cfg.length * 0.5 + (i / (postCount - 1)) * cfg.length;
      const post = new THREE.Mesh(this._fencePostGeo, i % 2 === 0 ? candyRed : snowMat);
      post.position.set(0, (cfg.height + 0.3) * 0.5, zOff);
      post.castShadow = true;
      group.add(post);
    }

    const topRail = new THREE.Mesh(new THREE.BoxGeometry(cfg.thickness + 0.2, 0.24, cfg.length + 0.2), snowMat);
    topRail.position.y = cfg.height + 0.08;
    topRail.castShadow = true;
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

  _buildCandyCaneFencesAndSkiRamps() {
    const fenceConfigs = [
      { x:   0, z: -26, length: 16, height: 3.6, thickness: 0.48, yaw: 0.05 },
      { x:  28, z:  -4, length: 16, height: 3.6, thickness: 0.48, yaw: Math.PI * 0.48 },
      { x: -24, z:   4, length: 16, height: 3.6, thickness: 0.48, yaw: -Math.PI * 0.45 },
      { x:   6, z:  42, length: 16, height: 3.6, thickness: 0.48, yaw: -0.22 },
      { x: -48, z:  44, length: 15, height: 3.6, thickness: 0.48, yaw: 0.38 },
      { x:  52, z: -24, length: 15, height: 3.6, thickness: 0.48, yaw: -0.3 }
    ];

    for (const cfg of fenceConfigs) this.addFence(cfg);

    const rampConfigs = [
      { x:   0, z:  16, width: 4.6, length: 6.8, height: 2.5, yaw: Math.PI },
      { x: -28, z: -16, width: 4.2, length: 6.8, height: 2.6, yaw: -Math.PI * 0.5 },
      { x:  44, z: -34, width: 4.2, length: 7.0, height: 2.8, yaw: Math.PI * 0.85 },
      { x: -58, z:  10, width: 4.2, length: 6.5, height: 2.6, yaw: -Math.PI * 0.5 },
      { x:  50, z:   8, width: 4.2, length: 6.5, height: 2.6, yaw: Math.PI * 0.5 },
      { x:  14, z: -40, width: 4.2, length: 6.8, height: 2.6, yaw: 0.35 },
      { x: -16, z: -44, width: 4.0, length: 6.5, height: 2.5, yaw: -0.4 },
      { x:  18, z:  46, width: 4.2, length: 6.8, height: 2.7, yaw: 0.42 }
    ];

    for (const cfg of rampConfigs) this.addRamp(cfg);
  }

  /* =========================================================================
   * 12. CLIMBABLE ALPINE EVERGREENS (Terrain-Planted + Instanced Roots/Caps)
   * ========================================================================= */
  addTree(cfg, idx = this.trees.length) {
    const barkMat = this._mat(0x54321c, 0.95);
    const snowMat = this._mat(0xeef6ff, 0.9);
    const pineMat = this._mat(cfg.leafColor ?? 0x1b6b3a, 0.88);
    const gy = Number.isFinite(cfg.baseY) ? cfg.baseY : this.getTerrainHeight(cfg.x, cfg.z);
    const radius = cfg.radius ?? 1.2;
    const trunkH = cfg.height ?? 21.0;
    const canopyRadius = cfg.canopyRadius ?? 5.5;

    const group = new THREE.Group();
    group.position.set(cfg.x, gy, cfg.z);

    const trunk = new THREE.Mesh(this._unitTrunk14, barkMat);
    trunk.scale.set(radius, trunkH + 1.4, radius);
    trunk.position.y = trunkH * 0.5 - 0.7;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    for (let r = 0; r < 5; r++) {
      const ang = (r / 5) * Math.PI * 2;
      const rx = Math.cos(ang) * radius * 0.95;
      const rz = Math.sin(ang) * radius * 0.95;
      const rotX = Math.sin(ang) * 0.65;
      const rotZ = -Math.cos(ang) * 0.65;

      if (!this._treeDetailsBaked) {
        this._queuedTreeRoots.push({ x: cfg.x + rx, y: gy + 0.45, z: cfg.z + rz, rotX, rotZ });
      } else {
        const root = new THREE.Mesh(this._rootConeGeo, barkMat);
        root.position.set(rx, 0.45, rz);
        root.rotation.set(rotX, 0, rotZ);
        group.add(root);
      }
    }

    for (let tier = 0; tier < 4; tier++) {
      const frac = tier / 3;
      const coneR = canopyRadius * (1.0 - frac * 0.54);
      const coneH = 5.4 - frac * 1.1;
      const tierY = trunkH * 0.44 + tier * 3.7;

      const cone = new THREE.Mesh(this._unitCone14, pineMat);
      cone.scale.set(coneR, coneH, coneR);
      cone.position.y = tierY;
      cone.castShadow = true;
      cone.receiveShadow = true;
      group.add(cone);

      const capR = coneR * 0.62;
      const capH = coneH * 0.4;
      const capY = tierY + coneH * 0.32;
      if (!this._treeDetailsBaked) {
        this._queuedSnowCaps.push({ x: cfg.x, y: gy + capY, z: cfg.z, r: capR, h: capH });
      } else {
        const cap = new THREE.Mesh(this._unitCone14, snowMat);
        cap.scale.set(capR, capH, capR);
        cap.position.y = capY;
        group.add(cap);
      }

      if (!this._treeDetailsBaked && this.twinkleMeta.length < WINTER_CONFIG.twinkleCount - 8) {
        for (let b = 0; b < 3; b++) {
          const ba = (b / 3) * Math.PI * 2 + tier * 1.1 + idx;
          this.twinkleMeta.push({
            x: cfg.x + Math.cos(ba) * (coneR * 0.88),
            y: gy + tierY - coneH * 0.32,
            z: cfg.z + Math.sin(ba) * (coneR * 0.88),
            color: LIGHT_COLORS[(idx + tier + b) % LIGHT_COLORS.length],
            phase: Math.random() * Math.PI * 2
          });
        }
      }
    }

    this._addToScene(group);
    const treeObj = {
      type: 'pine',
      x: cfg.x,
      z: cfg.z,
      baseY: gy,
      radius,
      height: gy + trunkH,
      topY: gy + trunkH,
      canopyY: gy + trunkH + 1.1,
      canopyRadius: canopyRadius * 0.84
    };
    this.trees.push(treeObj);
    return treeObj;
  }

  _bakeQueuedTreeDetails() {
    this._treeDetailsBaked = true;

    const rootCount = this._queuedTreeRoots.length;
    if (rootCount > 0) {
      const barkMat = this._mat(0x54321c, 0.95);
      const rootInst = new THREE.InstancedMesh(this._rootConeGeo, barkMat, rootCount);
      rootInst.castShadow = true;
      rootInst.receiveShadow = true;
      for (let i = 0; i < rootCount; i++) {
        const r = this._queuedTreeRoots[i];
        this._dummy.position.set(r.x, r.y, r.z);
        this._dummy.rotation.set(r.rotX, 0, r.rotZ);
        this._dummy.scale.set(1, 1, 1);
        this._dummy.updateMatrix();
        rootInst.setMatrixAt(i, this._dummy.matrix);
      }
      rootInst.instanceMatrix.needsUpdate = true;
      this._addToScene(rootInst);
      this._queuedTreeRoots.length = 0;
    }

    const capCount = this._queuedSnowCaps.length;
    if (capCount > 0) {
      const snowMat = this._mat(0xeef6ff, 0.9);
      const capInst = new THREE.InstancedMesh(this._unitCone14, snowMat, capCount);
      capInst.receiveShadow = true;
      for (let i = 0; i < capCount; i++) {
        const c = this._queuedSnowCaps[i];
        this._dummy.position.set(c.x, c.y, c.z);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(c.r, c.h, c.r);
        this._dummy.updateMatrix();
        capInst.setMatrixAt(i, this._dummy.matrix);
      }
      capInst.instanceMatrix.needsUpdate = true;
      this._addToScene(capInst);
      this._queuedSnowCaps.length = 0;
    }
  }

  _buildSnowyAlpinePines() {
    // Preserve exact core indices 1..17 for ChristmasSplines canopy bridges!
    const treeConfigs = [
      { x: -24, z: -36, radius: 1.15, height: 20.0, canopyRadius: 5.4, leafColor: 0x1b6b3a },
      { x:  26, z: -38, radius: 1.20, height: 21.5, canopyRadius: 5.6, leafColor: 0x175c32 },
      { x:  44, z:   2, radius: 1.15, height: 19.5, canopyRadius: 5.2, leafColor: 0x1f7a44 },
      { x:  24, z:  52, radius: 1.20, height: 21.0, canopyRadius: 5.5, leafColor: 0x1a6838 },
      { x: -24, z:  50, radius: 1.15, height: 20.5, canopyRadius: 5.3, leafColor: 0x165b33 },
      { x: -46, z:  -4, radius: 1.20, height: 22.0, canopyRadius: 5.6, leafColor: 0x207d45 },

      { x: -82, z: -80, radius: 1.25, height: 25.0, canopyRadius: 6.0, leafColor: 0x165830 },
      { x: -28, z: -84, radius: 1.25, height: 24.0, canopyRadius: 5.9, leafColor: 0x1c6e3c },
      { x:  32, z: -84, radius: 1.20, height: 26.0, canopyRadius: 5.8, leafColor: 0x15522d },
      { x:  84, z: -72, radius: 1.25, height: 24.5, canopyRadius: 6.0, leafColor: 0x1f7641 },
      { x:  86, z: -20, radius: 1.20, height: 24.0, canopyRadius: 5.7, leafColor: 0x175e34 },
      { x:  84, z:  34, radius: 1.25, height: 25.0, canopyRadius: 5.9, leafColor: 0x1b6b3a },
      { x:  78, z:  82, radius: 1.25, height: 26.0, canopyRadius: 6.0, leafColor: 0x144f2b },
      { x:  18, z:  86, radius: 1.25, height: 24.0, canopyRadius: 5.8, leafColor: 0x1c6e3c },
      { x: -42, z:  84, radius: 1.20, height: 25.0, canopyRadius: 5.8, leafColor: 0x165830 },
      { x: -84, z:  62, radius: 1.25, height: 24.5, canopyRadius: 6.0, leafColor: 0x1e7540 },
      { x: -86, z: -12, radius: 1.20, height: 25.5, canopyRadius: 5.7, leafColor: 0x15522d }
    ];

    for (let idx = 0; idx < treeConfigs.length; idx++) {
      this.addTree(treeConfigs[idx], idx);
    }
  }

  /* =========================================================================
   * 13. NORTH POLE OLYMPIC ALPINE SKI-JUMP SUMMIT (y = +14.5m!)
   * ========================================================================= */
  _buildNorthPoleSkiJumpSummit() {
    const sx = 0;
    const sz = -132;
    const sy = this.getTerrainHeight(sx, sz);

    const timberMat = this._mat(0x6e3f23, 0.88);
    const cyanGlow = this._glowMat(0x38e8ff, 1.45);
    const goldGlow = this._glowMat(0xffd700, 1.5);

    const g = new THREE.Group();
    g.position.set(sx, sy, sz);

    // Summit Starting Pavilion Arch & Illuminated Ski-Jump Runway!
    const deck = new THREE.Mesh(new THREE.BoxGeometry(14, 1.2, 16), timberMat);
    deck.position.set(0, 0.2, -10);
    deck.receiveShadow = true;
    g.add(deck);

    const postGeo = this._trackGeo(new THREE.CylinderGeometry(0.45, 0.55, 8.5, 10));
    for (const px of [-5.2, 5.2]) {
      const p = new THREE.Mesh(postGeo, timberMat);
      p.position.set(px, 4.2, -2);
      p.castShadow = true;
      g.add(p);
    }

    const banner = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.5, 0.55), this._mat(0xc1121f, 0.6));
    banner.position.set(0, 8.2, -2);
    g.add(banner);

    const starBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(1.35, 0), goldGlow);
    starBeacon.position.set(0, 10.6, -2);
    g.add(starBeacon);
    this.skiJumpBeacon = starBeacon;

    // Twin Glowing Cyan Side-Rails flanking the Olympic Ski-Jump Takeoff!
    const railGeo = this._trackGeo(new THREE.BoxGeometry(0.28, 0.28, 16));
    for (const px of [-4.1, 4.1]) {
      const r = new THREE.Mesh(railGeo, cyanGlow);
      r.position.set(px, 1.5, 4.5);
      g.add(r);
    }

    // Timber scaffold stilts anchoring the overhanging south ski-jump takeoff into the mountainside!
    const stiltGeo = this._trackGeo(new THREE.BoxGeometry(0.55, 7.2, 0.55));
    for (const px of [-3.3, 3.3]) {
      const stilt = new THREE.Mesh(stiltGeo, timberMat);
      stilt.position.set(px, -1.6, 18.4);
      stilt.castShadow = true;
      g.add(stilt);
    }

    this._addToScene(g);
    this.addBox(sx, sy + 0.2, sz - 10, 7.0, 0.65, 8.0, 0);

    // Colossal Olympic Ski-Jump Mega-Ramp seated flush with the +14.5m summit runway!
    const jumpBaseY = this.getTerrainHeight(0, -127.25) - 0.05;
    this.addRamp({
      x: 0,
      z: -120,
      baseY: jumpBaseY,
      width: 7.6,
      length: 14.5,
      height: 5.2,
      yaw: 0,
      lipColor: 0x38e8ff
    });

    // Twin Giant Peppermint Bouncers flanking the Summit so players can launch up easily from below!
    this.addBouncer({ kind: 'ornament', name: 'SUMMIT LAUNCH ORNAMENT', x: -24, z: -102, r: 3.2, colorA: 0x38e8ff, colorB: 0xffffff, bounceVel: 31.0 });
    this.addBouncer({ kind: 'gift', name: 'SUMMIT GIFT LAUNCH', x: 24, z: -102, r: 3.2, padColor: 0xff4d6d, bounceVel: 31.0 });

    this.addGoldenAcorn(new THREE.Vector3(0, jumpBaseY + 7.2, -110));
    this.addGoldenAcorn(new THREE.Vector3(0, jumpBaseY + 10.0, -96));
  }

  /* =========================================================================
   * 14. FROZEN RHINE RIVER GORGE (-3.8m) & GRAND ARCHED STONE VIADUCT BRIDGE!
   * ========================================================================= */
  _buildFrozenRhineGorgeAndBridge() {
    const bx = -14;
    const bz = 114;
    const gorgeAngle = Math.atan2(0.16, 1);

    // Sparkling Frozen Glacier Ice Sheet carpeting the sunken -3.8m river gorge
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0x7ee8fa,
      emissive: new THREE.Color(0x0096c7),
      emissiveIntensity: 0.32,
      roughness: 0.14,
      metalness: 0.25,
      flatShading: true
    });
    const river = new THREE.Mesh(new THREE.BoxGeometry(210, 0.3, 14.5), iceMat);
    river.position.set(-10, -3.62, 114);
    river.rotation.y = gorgeAngle;
    river.receiveShadow = true;
    this._addToScene(river);

    // Shimmering Ice-Crystal Ripples along the Frozen Gorge
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(2.0, 0.07, 6, 18),
        new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.65 })
      );
      r.rotation.x = Math.PI / 2;
      const rx = -76 + i * 44;
      const rz = 114 - (rx + 14) * 0.16;
      r.position.set(rx, -3.42, rz);
      this._addToScene(r);
      this.gorgeRipples.push({ mesh: r, phase: i * 1.55 });
    }

    // Grand Arched Stone & Timber Rhine Viaduct Bridge spanning the Gorge!
    const stoneMat = this._mat(0x7c8a99, 0.88);
    const snowMat = this._mat(0xf2f8ff, 0.9);
    const lanternGlow = this._glowMat(0xffe194, 1.5);

    const bridge = new THREE.Group();
    bridge.position.set(bx, 0.45, bz);
    bridge.rotation.y = gorgeAngle;

    const roadway = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.85, 32), stoneMat);
    roadway.castShadow = true;
    roadway.receiveShadow = true;
    bridge.add(roadway);

    // Twin Stone Bridge Piers plunging down into the Frozen Gorge
    const pierGeo = this._trackGeo(new THREE.BoxGeometry(8.8, 5.2, 3.2));
    for (const pz of [-9.5, 9.5]) {
      const pier = new THREE.Mesh(pierGeo, stoneMat);
      pier.position.set(0, -2.4, pz);
      pier.castShadow = true;
      bridge.add(pier);
    }

    // Snow-topped Parapet Walls & Glowing Bridge Lanterns!
    const wallGeo = this._trackGeo(new THREE.BoxGeometry(0.55, 1.35, 32));
    const capGeo = this._trackGeo(new THREE.BoxGeometry(0.68, 0.24, 32));
    const globeGeo = this._trackGeo(new THREE.SphereGeometry(0.36, 10, 8));
    for (const sx of [-3.9, 3.9]) {
      const wall = new THREE.Mesh(wallGeo, stoneMat);
      wall.position.set(sx, 0.95, 0);
      wall.castShadow = true;
      const cap = new THREE.Mesh(capGeo, snowMat);
      cap.position.set(sx, 1.72, 0);
      bridge.add(wall, cap);

      for (const lz of [-12, 0, 12]) {
        const lamp = new THREE.Mesh(globeGeo, lanternGlow);
        lamp.position.set(sx, 2.25, lz);
        bridge.add(lamp);
      }
    }

    this._addToScene(bridge);
    this.addBox(bx, 0.45, bz, 4.25, 0.45, 16.2, gorgeAngle);

    // Gorge Canyon Bouncers & Ice-Jump Ramps so you can rocket straight out of the canyon!
    this.addBouncer({ kind: 'ornament', name: 'GLACIER GORGE BOING', x: 34, z: 106, baseY: -3.55, r: 3.2, colorA: 0x38e8ff, colorB: 0xffd700, bounceVel: 31.0 });
    this.addBouncer({ kind: 'gift', name: 'FROZEN RIVER LAUNCH', x: -64, z: 122, baseY: -3.55, r: 3.1, padColor: 0xff4d6d, bounceVel: 30.5 });
    this.addRamp({ x: 8, z: 110, baseY: -3.55, width: 5.2, length: 8.0, height: 3.2, yaw: Math.PI * 0.5 + gorgeAngle });

    this.addGoldenAcorn(new THREE.Vector3(bx, 3.4, bz));
    this.addGoldenAcorn(new THREE.Vector3(34, 8.2, 106));
  }

  /* =========================================================================
   * 15. EAST GLACIER SKI LODGE & SLALOM RUN (+7.4m RIDGE)
   * ========================================================================= */
  _buildEastGlacierSkiLodge() {
    const lx = 134;
    const lz = 16;
    const ly = this.getTerrainHeight(lx, lz);

    const logMat = this._mat(0x7c4828, 0.88);
    const snowRoof = this._mat(0xf2f8ff, 0.9);
    const winGlow = this._glowMat(0xffe082, 1.45);
    const eaveGlow = this._glowMat(0xffba42, 1.3);

    const lodge = new THREE.Group();
    lodge.position.set(lx, ly, lz);
    lodge.rotation.y = -Math.PI * 0.5;

    const base = new THREE.Mesh(new THREE.BoxGeometry(16, 7.2, 11.5), logMat);
    base.position.y = 2.6;
    base.castShadow = true;
    base.receiveShadow = true;
    lodge.add(base);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(12.2, 4.6, 4), snowRoof);
    roof.position.y = 8.5;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.22, 1.0, 0.88);
    roof.castShadow = true;
    lodge.add(roof);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.25, 12.1), eaveGlow);
    trim.position.y = 6.2;
    lodge.add(trim);

    const winGeo = this._trackGeo(new THREE.BoxGeometry(2.8, 2.4, 0.24));
    for (const wx of [-4.5, 0, 4.5]) {
      const w = new THREE.Mesh(winGeo, winGlow);
      w.position.set(wx, 3.6, 5.82);
      lodge.add(w);
    }

    this._addToScene(lodge);
    this.addBox(lx, ly + 2.6, lz, 5.8, 3.6, 8.1, 0);
    this.addBox(lx, ly + 7.2, lz, 4.4, 1.1, 6.2, 0);

    // Downhill Slalom Ramp firing off the East Glacier Ridge straight toward the Carousel!
    this.addRamp({ x: 112, z: 16, width: 5.6, length: 8.6, height: 3.2, yaw: -Math.PI * 0.5, lipColor: 0x38e8ff });
    this.addMarketTable({ x: 120, z: 28, rot: -0.25 });
    this.addGoldenAcorn(new THREE.Vector3(lx, ly + 11.6, lz));
  }

  /* =========================================================================
   * 16. OUTER WINTER ATTRACTIONS (IGLOO PALACE, GINGERBREAD MOUNTAIN & OUTER PINES)
   * ========================================================================= */
  _buildOuterWinterAttractions() {
    // 1. SW Frozen Igloo & Ice-Slide Pavilion (-124, +3.2, 134)
    const ix = -124;
    const iz = 134;
    const iy = this.getTerrainHeight(ix, iz);
    const igloo = new THREE.Group();
    igloo.position.set(ix, iy, iz);

    const iceBlockMat = this._mat(0xb8ecff, 0.28, 0.14, 0x38e8ff, 0.18);
    const iceGlow = this._glowMat(0x7ee8fa, 0.9);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(6.6, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      iceBlockMat
    );
    dome.castShadow = true;
    dome.receiveShadow = true;
    igloo.add(dome);

    const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 4.4, 14, 1, false, 0, Math.PI), iceBlockMat);
    tunnel.rotation.set(0, 0, Math.PI * 0.5);
    tunnel.position.set(5.8, 0, 0);
    tunnel.castShadow = true;
    igloo.add(tunnel);

    const tunnelRim = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.14, 8, 18, Math.PI),
      iceGlow
    );
    tunnelRim.rotation.y = Math.PI * 0.5;
    tunnelRim.position.set(7.9, 0, 0);
    igloo.add(tunnelRim);

    const crystalSpire = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), iceGlow);
    crystalSpire.position.y = 7.6;
    igloo.add(crystalSpire);
    this.iglooSpire = crystalSpire;

    this._addToScene(igloo);
    this.addBox(ix, iy + 2.4, iz, 5.4, 2.4, 5.4, 0);
    this.addBox(ix, iy + 5.4, iz, 3.2, 0.9, 3.2, 0);

    this.addBouncer({
      kind: 'ornament',
      name: 'PEPPERMINT BOING',
      x: ix + 15,
      z: iz - 6,
      r: 3.1,
      colorA: 0xff2e63,
      colorB: 0xffffff,
      bounceVel: 29.0
    });
    this.addRamp({ x: ix + 14, z: iz - 18, width: 4.6, length: 7.2, height: 2.8, yaw: -Math.PI * 0.5 });

    // 2. NW Giant Gingerbread Bakery Mountain (-126, +11.2, -116)
    const gx = -126;
    const gz = -116;
    const gy = this.getTerrainHeight(gx, gz);
    const gHouse = new THREE.Group();
    gHouse.position.set(gx, gy, gz);

    const cookieWall = this._mat(0xa85f2e, 0.85);
    const icingMat = this._mat(0xfff9f2, 0.82);
    const winWarm = this._glowMat(0xffe082, 1.45);

    const gBody = new THREE.Mesh(new THREE.BoxGeometry(12.2, 6.2, 9.8), cookieWall);
    gBody.position.y = 2.6;
    gBody.castShadow = true;
    gBody.receiveShadow = true;
    gHouse.add(gBody);

    const gRoof = new THREE.Mesh(new THREE.ConeGeometry(9.4, 4.0, 4), icingMat);
    gRoof.position.y = 7.6;
    gRoof.rotation.y = Math.PI / 4;
    gRoof.scale.set(1.18, 1.0, 0.92);
    gRoof.castShadow = true;
    gHouse.add(gRoof);

    const gumGeo = this._trackGeo(new THREE.SphereGeometry(0.44, 10, 8));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const gum = new THREE.Mesh(gumGeo, this._glowMat(LIGHT_COLORS[i % LIGHT_COLORS.length], 0.9));
      gum.position.set(Math.cos(a) * 4.8, 6.2, Math.sin(a) * 4.0);
      gHouse.add(gum);
    }

    const gWinGeo = this._trackGeo(new THREE.BoxGeometry(2.1, 2.0, 0.22));
    for (const wx of [-3.2, 3.2]) {
      const w = new THREE.Mesh(gWinGeo, winWarm);
      w.position.set(wx, 3.0, 4.96);
      gHouse.add(w);
    }

    this._addToScene(gHouse);
    this.addBox(gx, gy + 2.6, gz, 6.2, 3.1, 5.0, 0);
    this.addBox(gx, gy + 6.4, gz, 4.4, 0.9, 3.6, 0);

    this.addRamp({ x: gx + 14, z: gz + 12, width: 4.8, length: 7.4, height: 2.8, yaw: 0.72 });
    this.addMarketTable({ x: gx + 2, z: gz + 13, rot: 0.14 });
    this.gnomeSpots.push({ x: gx - 10, z: gz + 9 }, { x: ix - 9, z: iz - 9 });

    // 8 High-Mountain Outer Alpine Pines (trees[18..25] — automatically bridged by ChristmasSplines!)
    const outerPines = [
      { x: -146, z:  -66, height: 25.0, leafColor: 0x175e34 },
      { x: -148, z:   58, height: 25.5, leafColor: 0x1c6e3c },
      { x:  136, z:  -96, height: 26.0, leafColor: 0x165830 },
      { x:  138, z:  116, height: 25.0, leafColor: 0x1f7641 },
      { x:  -52, z: -136, height: 24.5, leafColor: 0x175e34 },
      { x:   54, z: -136, height: 24.5, leafColor: 0x1c6e3c },
      { x: -142, z:   10, height: 24.0, leafColor: 0x15522d },
      { x:   72, z:  138, height: 25.0, leafColor: 0x1b6b3a }
    ];
    for (let i = 0; i < outerPines.length; i++) {
      this.addTree({ ...outerPines[i], radius: 1.25, canopyRadius: 5.9 }, 18 + i);
    }

    this.addGoldenAcorn(new THREE.Vector3(ix, iy + 9.2, iz));
    this.addGoldenAcorn(new THREE.Vector3(gx, gy + 11.2, gz));
  }

  /* =========================================================================
   * 17. PATHWAY LUMINARIAS, BATCHED LANTERNS, FAIRY BULBS & FALLING SNOW
   * ========================================================================= */
  _buildTwinklingLightsAndSnowfall() {
    const lampSpots = [
      { x:  11, z:  11 }, { x: -11, z:  11 }, { x:  11, z: -11 }, { x: -11, z: -11 },
      { x:  -5, z:  28 }, { x:   5, z:  28 }, { x:  -5, z: -38 }, { x:   5, z: -38 },
      { x:  32, z:   5 }, { x: -32, z:   5 }, { x:  32, z:  -5 }, { x: -32, z:  -5 },
      // Summit & Mountain Trail Lamps
      { x: -12, z: -128 }, { x: 12, z: -128 },
      { x: 118, z:    8 }, { x: 118, z:  24 },
      { x: -116, z: -102 }, { x: -110, z: 124 }
    ];
    const ironMat = this._mat(0x1f2630, 0.45, 0.68);
    const wreathMat = this._mat(0x1f7a44, 0.8);
    const bulbGlow = this._glowMat(0xffe194, 1.55);
    const postGeo = this._trackGeo(new THREE.CylinderGeometry(0.1, 0.15, 4.6, 10));
    const headGeo = this._trackGeo(new THREE.SphereGeometry(0.36, 12, 10));
    const wreathGeo = this._trackGeo(new THREE.TorusGeometry(0.32, 0.1, 8, 16));

    const lCount = lampSpots.length;
    const postInst = new THREE.InstancedMesh(postGeo, ironMat, lCount);
    postInst.castShadow = true;
    const headInst = new THREE.InstancedMesh(headGeo, bulbGlow, lCount);
    const wreathInst = new THREE.InstancedMesh(wreathGeo, wreathMat, lCount);

    for (let i = 0; i < lCount; i++) {
      const s = lampSpots[i];
      const gy = this.getTerrainHeight(s.x, s.z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(1, 1, 1);

      this._dummy.position.set(s.x, gy + 2.3, s.z);
      this._dummy.updateMatrix();
      postInst.setMatrixAt(i, this._dummy.matrix);

      this._dummy.position.set(s.x, gy + 4.75, s.z);
      this._dummy.updateMatrix();
      headInst.setMatrixAt(i, this._dummy.matrix);

      this._dummy.position.set(s.x, gy + 3.6, s.z + 0.18);
      this._dummy.updateMatrix();
      wreathInst.setMatrixAt(i, this._dummy.matrix);
    }

    postInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    wreathInst.instanceMatrix.needsUpdate = true;
    this._addToScene(postInst);
    this._addToScene(headInst);
    this._addToScene(wreathInst);

    const lumSpots = [];
    for (const dist of [20, 30, 40, 50, 60, 86, 104, 126]) {
      for (const side of [-3.9, 3.9]) {
        lumSpots.push({ x: side, z: dist });
        if (dist !== 50 && dist !== 60) lumSpots.push({ x: side, z: -dist });
        lumSpots.push({ x: dist, z: side });
        lumSpots.push({ x: -dist, z: side });
      }
    }
    const lumCount = Math.min(WINTER_CONFIG.luminariaCount, lumSpots.length);
    const lumGeo = this._trackGeo(new THREE.BoxGeometry(0.42, 0.56, 0.42));
    const lumMat = this._glowMat(0xffd275, 1.35);
    const lumInst = new THREE.InstancedMesh(lumGeo, lumMat, lumCount);
    for (let i = 0; i < lumCount; i++) {
      const ls = lumSpots[i];
      const gy = this.getTerrainHeight(ls.x, ls.z);
      this._dummy.position.set(ls.x, gy + 0.3, ls.z);
      this._dummy.rotation.set(0, (i % 4) * 0.2, 0);
      this._dummy.scale.setScalar(1);
      this._dummy.updateMatrix();
      lumInst.setMatrixAt(i, this._dummy.matrix);
    }
    lumInst.instanceMatrix.needsUpdate = true;
    this._addToScene(lumInst);

    const bulbCount = this.twinkleMeta.length;
    if (bulbCount > 0) {
      const bGeo = this._trackGeo(new THREE.SphereGeometry(0.24, 8, 6));
      const bMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      this.twinkleInst = new THREE.InstancedMesh(bGeo, bMat, bulbCount);
      for (let i = 0; i < bulbCount; i++) {
        const m = this.twinkleMeta[i];
        this._dummy.position.set(m.x, m.y, m.z);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.setScalar(1);
        this._dummy.updateMatrix();
        this.twinkleInst.setMatrixAt(i, this._dummy.matrix);
        this._colorScratch.setHex(m.color);
        this.twinkleInst.setColorAt(i, this._colorScratch);
      }
      this.twinkleInst.instanceMatrix.needsUpdate = true;
      if (this.twinkleInst.instanceColor) this.twinkleInst.instanceColor.needsUpdate = true;
      this._addToScene(this.twinkleInst);
    }

    const snowCount = WINTER_CONFIG.snowCount;
    const snowSpan = this.worldHalf * 2;
    const snowPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPos[i * 3]     = (Math.random() - 0.5) * snowSpan;
      snowPos[i * 3 + 1] = -4 + Math.random() * 44;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * snowSpan;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    const snowMat = new THREE.PointsMaterial({
      color: 0xffffff,
      map: this._softDotTex,
      size: 0.62,
      transparent: true,
      opacity: 0.86,
      alphaTest: 0.05,
      depthWrite: false
    });
    this.snowPoints = new THREE.Points(snowGeo, snowMat);
    this.snowPoints.frustumCulled = false;
    this._addToScene(this.snowPoints);
  }

  _buildHolidayPointLights() {
    this.heroLights = [];

    const specs = [
      { color: 0xffb703, intensity: 28, distance: 46, decay: 1.4, x:   0, y: 12.0, z:    0, pulse: true,  flicker: false },
      { color: 0xff9f43, intensity: 24, distance: 40, decay: 1.4, x:   0, y:  5.5, z:  -46, pulse: false, flicker: true  },
      { color: 0x38e8ff, intensity: 28, distance: 50, decay: 1.4, x:   0, y: 22.0, z: -124, pulse: true,  flicker: false },
      { color: 0xffe066, intensity: 24, distance: 44, decay: 1.4, x: -14, y:  4.5, z:  114, pulse: false, flicker: true  }
    ];

    for (const s of specs) {
      const light = new THREE.PointLight(s.color, s.intensity, s.distance, s.decay);
      light.position.set(s.x, s.y, s.z);
      this._addToScene(light);
      this.heroLights.push({ light, baseInt: s.intensity, pulse: s.pulse, flicker: s.flicker });
    }
  }

  _buildStarfieldAndAurora() {
    const starCount = 340;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = 0.18 + Math.random() * 1.15;
      const r = 240 + Math.random() * 30;
      starPos[i * 3]     = Math.cos(theta) * Math.cos(phi) * r;
      starPos[i * 3 + 1] = Math.sin(phi) * r;
      starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xeef6ff,
      map: this._softDotTex,
      size: 2.8,
      transparent: true,
      opacity: 0.92,
      alphaTest: 0.05,
      depthWrite: false,
      fog: false
    });
    const stars = new THREE.Points(starGeo, starMat);
    stars.frustumCulled = false;
    this._addToScene(stars);
    this.starPoints = stars;

    const auroraSpecs = [
      { color: 0x48e5c2, x:    0, y: 82, z: -195, rotY:  0.05, phase: 0.0 },
      { color: 0x7ee8fa, x: -115, y: 88, z: -148, rotY:  0.55, phase: 2.1 },
      { color: 0xc77dff, x:  118, y: 86, z: -142, rotY: -0.52, phase: 4.2 }
    ];

    for (const s of auroraSpecs) {
      const geo = new THREE.PlaneGeometry(190, 28, 24, 1);
      const basePos = new Float32Array(geo.attributes.position.array);
      const mat = new THREE.MeshBasicMaterial({
        color: s.color,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(s.x, s.y, s.z);
      mesh.rotation.y = s.rotY;
      mesh.userData.skipToon = true;
      mesh.userData.skipInkOutline = true;
      this._addToScene(mesh);
      this.auroraRibbons.push({ mesh, geo, mat, basePos, phase: s.phase });
    }
  }

  _buildFloorAndMidAcorns() {
    const spots = [
      new THREE.Vector3(0, 27.2, 0),
      new THREE.Vector3(5, 13.5, 5),
      new THREE.Vector3(-5, 17.0, -5),
      ...this.bouncers.flatMap((b) => [
        new THREE.Vector3(b.x, b.canopyY + 4.8, b.z),
        new THREE.Vector3(b.x, b.canopyY + 9.2, b.z)
      ]),
      new THREE.Vector3(0, 11.6, -56),
      new THREE.Vector3(52, 22.6, -38.6),
      new THREE.Vector3(-48, 28.0, -40),
      new THREE.Vector3(-46, 9.6, 14),
      new THREE.Vector3(0, 4.2, 11)
    ];

    for (const p of spots) this.addGoldenAcorn(p);
  }

  addGoldenAcorn(pos) {
    const group = new THREE.Group();
    group.position.copy(pos);

    const nut = new THREE.Mesh(this._acornNutGeo, this._acornGoldMat);
    nut.scale.set(0.9, 1.15, 0.9);
    group.add(nut);

    const cap = new THREE.Mesh(this._acornCapGeo, this._acornCapMat);
    cap.position.y = 0.36;
    group.add(cap);

    const loop = new THREE.Mesh(this._acornStemGeo, this._acornGoldMat);
    loop.position.y = 0.58;
    group.add(loop);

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
    this._allocShockwave(pos, 0x7ee8fa, 0.0, 0.58, 20, 1.0);
    this._allocShockwave(pos, 0xfff35c, 0.06, 0.58, 16, 0.78);
  }

  triggerBouncerSquish(bouncer) {
    bouncer.squishVel = -11.0;
    this._vecScratch.set(bouncer.x, bouncer.canopyY + 0.35, bouncer.z);
    this.spawnParticles(this._vecScratch, 14, 0xffe066, 7.5, 0.55, 1.2);
  }

  _updateNightSkyFade(dt) {
    let target = 1.0;
    if (this._nightSkyOverride !== null) {
      target = this._nightSkyOverride;
    } else if (this.scene && this.scene.background && this.scene.background.isColor) {
      const bg = this.scene.background;
      const luma = bg.r * 0.299 + bg.g * 0.587 + bg.b * 0.114;
      target = luma > 0.36 ? 0.0 : 1.0;
    }

    this._nightSkyAlpha += (target - this._nightSkyAlpha) * Math.min(1, dt * 6.0);
    if (Math.abs(target - this._nightSkyAlpha) < 0.005) this._nightSkyAlpha = target;

    const showNight = this._nightSkyAlpha > 0.01;
    if (this.starPoints) {
      this.starPoints.visible = showNight;
      if (showNight) this.starPoints.material.opacity = 0.92 * this._nightSkyAlpha;
    }

    for (let i = 0; i < this.auroraRibbons.length; i++) {
      this.auroraRibbons[i].mesh.visible = showNight;
    }
    return showNight;
  }

  update(dt) {
    this.time += dt;
    const rideDt = dt * this.rideSpeedScale;
    const lightMult = this.lightIntensityScale;

    for (let i = 0; i < this.tannenbaumRings.length; i++) {
      const r = this.tannenbaumRings[i];
      const wave = 0.5 + 0.5 * Math.sin(this.time * 4.2 - r.idx * 0.85);
      r.mat.emissiveIntensity = (0.55 + wave * 1.45) * lightMult;
    }
    for (let i = 0; i < this.heroLights.length; i++) {
      const hl = this.heroLights[i];
      if (hl.pulse) {
        hl.light.intensity = hl.baseInt * (0.85 + 0.25 * Math.sin(this.time * 3.8)) * lightMult;
      } else if (hl.flicker) {
        hl.light.intensity = hl.baseInt * (0.94 + 0.08 * Math.sin(this.time * 7.2 + i * 2.1)) * lightMult;
      } else {
        hl.light.intensity = hl.baseInt * lightMult;
      }
    }
    if (this.tannenbaumStar) {
      this.tannenbaumStar.rotation.y += 1.4 * dt;
      this.tannenbaumStar.scale.setScalar(1.0 + Math.sin(this.time * 4.0) * 0.1);
    }
    if (this.iglooSpire) {
      this.iglooSpire.rotation.y += 1.3 * dt;
      this.iglooSpire.position.y = 7.6 + Math.sin(this.time * 2.6) * 0.16;
    }
    if (this.skiJumpBeacon) {
      this.skiJumpBeacon.rotation.y += 1.6 * dt;
      this.skiJumpBeacon.scale.setScalar(1.0 + Math.sin(this.time * 3.5) * 0.12);
    }
    for (let i = 0; i < this.gorgeRipples.length; i++) {
      const r = this.gorgeRipples[i];
      const p = ((this.time * 0.72 + r.phase) % 2) / 2;
      const sc = 0.65 + p * 1.35;
      r.mesh.scale.set(sc, sc, 1);
      r.mesh.material.opacity = (1 - p) * 0.55;
    }

    const showNightSky = this._updateNightSkyFade(dt);
    if (showNightSky && this.auroraRibbons.length > 0) {
      this._auroraAccum += dt;
      if (this._auroraAccum >= 0.033) {
        this._auroraAccum = 0;
        for (let i = 0; i < this.auroraRibbons.length; i++) {
          const a = this.auroraRibbons[i];
          const posAttr = a.geo.attributes.position;
          const base = a.basePos;
          for (let v = 0; v < posAttr.count; v++) {
            const bx = base[v * 3];
            const by = base[v * 3 + 1];
            const bz = base[v * 3 + 2];
            const wave = Math.sin(this.time * 0.85 + bx * 0.055 + a.phase);
            posAttr.setXYZ(
              v,
              bx,
              by + wave * 3.4,
              bz + Math.cos(this.time * 0.65 + bx * 0.04 + a.phase) * 6.0
            );
          }
          posAttr.needsUpdate = true;
          a.mat.opacity = (0.16 + 0.1 * Math.sin(this.time * 0.9 + a.phase)) * this._nightSkyAlpha;
        }
      }
    }

    if (this.carouselTurntable) {
      this.carouselTurntable.rotation.y += 0.55 * rideDt;
    }
    for (let i = 0; i < this.carouselHorses.length; i++) {
      const h = this.carouselHorses[i];
      h.mesh.position.y = 1.55 + Math.sin(this.time * 3.0 * this.rideSpeedScale + h.phase) * 0.42;
    }

    if (this.ferrisRotor) {
      this.ferrisRotor.rotation.z += 0.2 * rideDt;
      const counterRot = -this.ferrisRotor.rotation.z;
      for (let i = 0; i < this.ferrisCabins.length; i++) {
        this.ferrisCabins[i].rotation.z = counterRot;
      }
    }
    if (this.ferrisHubStar) {
      this.ferrisHubStar.rotation.y += 1.6 * rideDt;
    }

    if (this.dropCrown) {
      this.dropCrown.rotation.y += 1.8 * dt;
    }
    if (this.dropCarriage && this.dropBouncer) {
      const cycle = (this.time * this.rideSpeedScale) % 9.0;
      let y = 3.2;
      if (cycle < 4.5) y = 3.2 + (cycle / 4.5) * 20.5;
      else if (cycle < 6.0) y = 23.7;
      else if (cycle < 7.0) {
        const dropFrac = cycle - 6.0;
        y = 23.7 - dropFrac * dropFrac * 20.5;
      } else {
        y = 3.2;
      }
      this.dropCarriage.position.y = y;
      this.dropBouncer.canopyY = y + 0.45;
    }

    if (this.clockHands.minute) this.clockHands.minute.rotation.z = -this.time * 0.35 * this.rideSpeedScale;
    if (this.clockHands.hour) this.clockHands.hour.rotation.z = -this.time * 0.03 * this.rideSpeedScale;

    this.chimneySmokeTimer -= dt;
    if (this.chimneySmokeTimer <= 0) {
      this.chimneySmokeTimer = 0.32;
      this._vecScratch.set(4.5, 11.2, -57.8);
      this.spawnParticles(this._vecScratch, 2, 0xe8f1ff, 2.2, 1.1, 1.35);
    }

    if (this.clouds.length > 0 && this._cloudInst) {
      this._cloudSyncAccum += dt;
      if (this._cloudSyncAccum >= 0.033) {
        const cDt = this._cloudSyncAccum;
        this._cloudSyncAccum = 0;
        const cloudLimit = this.worldHalf + 24;
        for (let i = 0; i < this.clouds.length; i++) {
          const c = this.clouds[i];
          c.x += c.speed * cDt;
          c.y = c.baseY + Math.sin(this.time * 0.4 + c.phase) * 0.5;
          if (c.x > cloudLimit) c.x = -cloudLimit;
        }
        this._syncCloudInstances();
      }
    }

    this._twinkleAccum += dt;
    if (this.twinkleInst && this._twinkleAccum >= 0.05) {
      this._twinkleAccum = 0;
      for (let i = 0; i < this.twinkleMeta.length; i++) {
        const m = this.twinkleMeta[i];
        const sc = 0.72 + 0.48 * Math.sin(this.time * 5.2 + m.phase);
        this._dummy.position.set(m.x, m.y, m.z);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.setScalar(sc);
        this._dummy.updateMatrix();
        this.twinkleInst.setMatrixAt(i, this._dummy.matrix);
      }
      this.twinkleInst.instanceMatrix.needsUpdate = true;
    }

    if (this.snowPoints && this.snowPoints.visible) {
      const attr = this.snowPoints.geometry.attributes.position;
      const arr = attr.array;
      const fallStep = 3.2 * this.snowIntensity * dt;
      const driftScale = 0.85 * this.snowIntensity * dt;
      const blizzardWind = this.snowIntensity > 1.35 ? (this.snowIntensity - 1.0) * 6.5 * dt : 0;
      const half = this.worldHalf;
      const span = half * 2;

      for (let i = 0; i < arr.length; i += 3) {
        let sx = arr[i] + Math.sin(this.time * 0.9 + i) * driftScale + blizzardWind;
        let sy = arr[i + 1] - fallStep;
        let sz = arr[i + 2] + Math.cos(this.time * 0.7 + i) * (0.55 * dt) + blizzardWind * 0.35;

        if (sy < -4.2) sy = 40.0;
        if (sx < -half || sx > half) sx = wrapRange(sx, -half, span);
        if (sz < -half || sz > half) sz = wrapRange(sz, -half, span);

        arr[i] = sx;
        arr[i + 1] = sy;
        arr[i + 2] = sz;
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

      p.vy -= 12 * dt;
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
    this._queuedTreeRoots.length = 0;
    this._queuedSnowCaps.length = 0;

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
    this.tannenbaumRings.length = 0;
    this.carouselHorses.length = 0;
    this.ferrisCabins.length = 0;
    this.twinkleMeta.length = 0;
    this.heroLights.length = 0;
    this.auroraRibbons.length = 0;
    this.gorgeRipples.length = 0;
    this.particles.length = 0;
    this.shockwaves.length = 0;

    this._tableGeos = null;
    this._hookGeos = null;
    this._fencePostGeo = null;
    this._unitCone14 = null;
    this._unitCone7 = null;
    this._unitTrunk14 = null;
    this._rootConeGeo = null;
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
    this.tannenbaumStar = null;
    this.carouselTurntable = null;
    this.ferrisRotor = null;
    this.ferrisHubStar = null;
    this.dropCarriage = null;
    this.dropBouncer = null;
    this.dropCrown = null;
    this.iglooSpire = null;
    this.skiJumpBeacon = null;
    this.clockHands = { hour: null, minute: null };
    this.snowPoints = null;
    this.starPoints = null;
    this.twinkleInst = null;
  }
}
