import * as THREE from 'three';

const WORLD_CONFIG = {
  worldHalf: 128, // Massive 256x256 suburban park & 4 outer backyard districts!
  maxParticles: 360,
  shockwavePoolSize: 16,
  wildflowerCount: 320,
  butterflyCount: 24,
  pollenCount: 96,
  fountainDropletCount: 14
};

const FLOWER_COLORS = [0xfff35c, 0xff6b9d, 0x7ee8fa, 0xffffff, 0xc77dff, 0xff924c];
const BUTTERFLY_COLORS = [0xffe066, 0x7ee8fa, 0xff758f, 0xc77dff, 0xffba42];
const PINWHEEL_COLORS = [0xff4d6d, 0x38e8ff, 0xffe066, 0x48e5c2, 0xc77dff];

export class CanopyWorld {
  constructor(scene) {
    this.scene = scene;
    this.worldHalf = WORLD_CONFIG.worldHalf;
    this.theme = 'backyard';

    this.trees = [];
    this.fences = [];
    this.ramps = [];
    this.bouncers = [];
    this.boxes = [];
    this.decks = [];
    this.picnicTables = [];
    this.feederHooks = [];
    this.gnomeSpots = [];

    this.acorns = [];
    this.collectedAcorns = 0;
    this.ambientSpeedScale = 1.0;

    this.clouds = [];
    this._cloudInst = null;
    this.fountainRings = [];
    this.fountainDroplets = [];
    this.poolRings = [];
    this.poolFloatie = null;
    this.treehouseLantern = null;
    this.butterflies = [];
    this.pinwheels = [];
    this.weathervane = null;
    this.pollenPoints = null;

    // Named landmark anchors for expansions & navigation
    this.landmarks = {
      fountain: new THREE.Vector3(0, 0, 0),
      gazebo: new THREE.Vector3(-42, 0, -18),
      shed: new THREE.Vector3(48, 0, -44),
      picnic: new THREE.Vector3(31, 0, 26),
      treehouse: new THREE.Vector3(-104, 0, -100),
      pool: new THREE.Vector3(104, 0, -100),
      skateBowl: new THREE.Vector3(104, 0, 100),
      greenhouse: new THREE.Vector3(-104, 0, 100)
    };

    this.time = 0;
    this._rootObjects = [];
    this._matCache = new Map();
    this._sharedGeos = [];
    this._sharedTextures = [];
    this._customUpdaters = [];
    this._queuedTreeRoots = [];
    this._rootsBaked = false;

    // Lazily created shared geometry caches
    this._tableGeos = null;
    this._trampLegGeo = null;
    this._hookGeos = null;

    // Shared scratch math objects (zero per-frame allocations)
    this._dummy = new THREE.Object3D();
    this._colorScratch = new THREE.Color();
    this._vecScratch = new THREE.Vector3();

    // Shared unit geometries (reduces GPU buffer allocations across trees, fences & hills)
    this._unitTrunkGeo = this._trackGeo(new THREE.CylinderGeometry(0.82, 1.15, 1, 9));
    this._unitCone8 = this._trackGeo(new THREE.ConeGeometry(1, 1, 8));
    this._unitDodeca1 = this._trackGeo(new THREE.DodecahedronGeometry(1, 1));
    this._unitBox1 = this._trackGeo(new THREE.BoxGeometry(1, 1, 1));
    this._rootGeo = this._trackGeo(new THREE.ConeGeometry(0.5, 1.8, 5));

    // Procedural soft sprite texture for sunlit pollen motes
    this._softDotTex = this._createRadialSpriteTexture(
      64,
      'rgba(255, 250, 195, 1)',
      'rgba(255, 232, 130, 0.55)',
      'rgba(255, 220, 100, 0)'
    );

    // Shared Golden Acorn geometries & materials
    this._acornNutGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.36, 0));
    this._acornCapGeo = this._trackGeo(new THREE.ConeGeometry(0.4, 0.3, 7));
    this._acornStemGeo = this._trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 5));
    this._acornGoldMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      roughness: 0.25,
      metalness: 0.65,
      emissive: new THREE.Color(0xff9900),
      emissiveIntensity: 0.45,
      flatShading: true
    });
    this._acornCapMat = this._mat(0x9c5a21, 0.7);

    // Pre-allocated single-draw-call InstancedMesh particle pool
    this.maxParticles = WORLD_CONFIG.maxParticles;
    this.particleGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.14, 0));
    this._initParticlePool();

    // Pre-allocated shockwave ring pool
    this._shockwaveGeo = this._trackGeo(new THREE.TorusGeometry(0.65, 0.095, 6, 22));
    this._initShockwavePool();

    // Core Suburban Park (exact indices preserved for SplineNetwork, DramaDirector & ChaosProps)
    this._buildTerrainAndPicketPerimeter();
    this._buildFountain();
    this._buildPicnicArea();
    this._buildGardenShedAndGazebo();
    this._buildBackyardDecks();
    this._buildBouncers();
    this._buildWallRunFencesAndRamps();
    this._buildShepherdHooks();
    this._buildGiantTrees();

    // Expanded 4 Outer Backyard Districts (indices appended after core assets!)
    this._buildTreehouseDistrict();
    this._buildPoolOasisDistrict();
    this._buildSkateBowlDistrict();
    this._buildGreenhouseDistrict();

    // Bake all queued tree root buttresses into 1 single draw call
    this._bakeQueuedTreeRoots();

    this._buildParkLandmarksAndLife();
    this._buildFloorAndMidAcorns();
  }

  /* =========================================================================
   * EXTENSIBILITY & QUERY API (Symmetric with ChristmasWorld)
   * ========================================================================= */
  addLandmark(id, pos) {
    if (typeof id === 'string' && id && pos) {
      this.landmarks[id] = pos.clone ? pos.clone() : new THREE.Vector3(pos.x || 0, pos.y || 0, pos.z || 0);
    }
  }

  getLandmark(id) {
    return this.landmarks[id] || null;
  }

  setAmbientSpeed(mult = 1.0) {
    const n = Number(mult);
    if (Number.isFinite(n)) {
      this.ambientSpeedScale = THREE.MathUtils.clamp(n, 0, 3.0);
    }
  }

  getStats() {
    return {
      theme: this.theme,
      trees: this.trees.length,
      bouncers: this.bouncers.length,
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

  /**
   * Query the highest walkable surface (ground, box, patio, deck, or ramp) at (x, z) below maxY.
   */
  getSurfaceHeightAt(x, z, maxY = Infinity) {
    let bestY = 0;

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
      if (r.height <= bestY) continue;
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
        const surfY = ((lz + halfL) / r.length) * r.height;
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

  _mat(color, roughness = 0.86, metalness = 0.02, emissiveColor = null) {
    // Emissive Runner's Vision materials are mutated per-object, so keep them unique
    if (emissiveColor !== null) {
      return new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        flatShading: true,
        emissive: new THREE.Color(emissiveColor),
        emissiveIntensity: 0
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

  _initParticlePool() {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.04,
      flatShading: true
    });

    this.particleMesh = new THREE.InstancedMesh(this.particleGeo, mat, this.maxParticles);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;

    this.particles = [];
    this._activeParticleCount = 0;
    this._particleOverflowIdx = 0;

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

    for (let i = 0; i < WORLD_CONFIG.shockwavePoolSize; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfff35c,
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
      x,
      y,
      z,
      hx,
      hy,
      hz,
      yaw,
      cos: Math.cos(yaw),
      sin: Math.sin(yaw)
    };
    this.boxes.push(box);
    return box;
  }

  _addBox(x, y, z, hx, hy, hz, yaw = 0) {
    return this.addBox(x, y, z, hx, hy, hz, yaw);
  }

  _buildTerrainAndPicketPerimeter() {
    const H = this.worldHalf;

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 340),
      this._mat(0x63c74d, 0.94)
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this._addToScene(ground);

    const pathMat = this._mat(0xe0c48e, 0.95);
    const grassPatchMat = this._mat(0x76d95b, 0.95);

    const centralPlaza = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 14, 0.06, 20), pathMat);
    centralPlaza.position.y = 0.02;
    centralPlaza.receiveShadow = true;
    this._addToScene(centralPlaza);

    const walkLen = H * 2 - 12;
    const walkNS = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.04, walkLen), pathMat);
    walkNS.position.y = 0.015;
    walkNS.receiveShadow = true;
    this._addToScene(walkNS);

    const walkEW = new THREE.Mesh(new THREE.BoxGeometry(walkLen, 0.04, 5.5), pathMat);
    walkEW.position.y = 0.015;
    walkEW.receiveShadow = true;
    this._addToScene(walkEW);

    // Core mower gravel ring (r = 56..61.5, matches BackyardEvents mower orbitRadius = 57.6)
    const outerLoop = new THREE.Mesh(new THREE.RingGeometry(56, 61.5, 48), pathMat);
    outerLoop.rotation.x = -Math.PI / 2;
    outerLoop.position.y = 0.025;
    outerLoop.receiveShadow = true;
    this._addToScene(outerLoop);

    // Diagonal garden connector paths leading out to the 4 corner backyard districts!
    const diagLen = 58;
    const diagGeo = this._trackGeo(new THREE.BoxGeometry(3.8, 0.04, diagLen));
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const diag = new THREE.Mesh(diagGeo, pathMat);
      diag.position.set(sx * 78, 0.018, sz * 76);
      diag.rotation.y = Math.atan2(sx, sz);
      diag.receiveShadow = true;
      this._addToScene(diag);
    }

    const patchGeo = this._trackGeo(new THREE.CylinderGeometry(5.5, 6.2, 0.03, 7));
    const patchInst = new THREE.InstancedMesh(patchGeo, grassPatchMat, 36);
    patchInst.receiveShadow = true;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const dist = 24 + (i % 5) * 21;
      this._dummy.position.set(Math.cos(a) * dist, 0.01, Math.sin(a) * dist);
      this._dummy.rotation.set(0, a, 0);
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      patchInst.setMatrixAt(i, this._dummy.matrix);
    }
    patchInst.instanceMatrix.needsUpdate = true;
    this._addToScene(patchInst);

    // White Picket Perimeter Fence at ±worldHalf (128m)
    const picketMat = this._mat(0xf7f7f2, 0.78);
    const railMat = this._mat(0xe8e8e0, 0.8);

    const buildSide = (isZ, sign) => {
      const railLen = H * 2;
      for (const ry of [0.55, 1.45]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(isZ ? railLen : 0.16, 0.16, isZ ? 0.16 : railLen),
          railMat
        );
        rail.position.set(isZ ? 0 : sign * H, ry, isZ ? sign * H : 0);
        rail.castShadow = true;
        rail.receiveShadow = true;
        this._addToScene(rail);
      }

      const step = 1.6;
      const count = Math.floor(railLen / step);
      const picketGeo = this._trackGeo(new THREE.BoxGeometry(isZ ? 0.42 : 0.12, 2.1, isZ ? 0.12 : 0.42));
      const inst = new THREE.InstancedMesh(picketGeo, picketMat, count);
      inst.castShadow = true;
      inst.receiveShadow = true;
      for (let i = 0; i < count; i++) {
        const offset = -H + i * step + 0.8;
        this._dummy.position.set(isZ ? offset : sign * H, 1.05, isZ ? sign * H : offset);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(1, 1, 1);
        this._dummy.updateMatrix();
        inst.setMatrixAt(i, this._dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      this._addToScene(inst);
    };

    buildSide(true, -1);
    buildSide(true, 1);
    buildSide(false, -1);
    buildSide(false, 1);

    // 20 Suburban Neighborhood Houses + 20 Hedges batched into 4 InstancedMeshes (saves 77 draw calls!)
    const houseColors = [0xf2d0a9, 0xd4e4f7, 0xf7d6e0, 0xd8f3dc, 0xfff1c9];
    const roofColors = [0x6e473b, 0x4a5759, 0x8d4a3a, 0x3d5a80];
    const hedgeMat = this._mat(0x3a9d3f, 0.92);
    const houseBaseMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, flatShading: true });
    const roofBaseMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true });
    const windowGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffe8a3,
      emissive: new THREE.Color(0xffba42),
      emissiveIntensity: 0.35,
      roughness: 0.4,
      flatShading: true
    });

    const houseBodyGeo = this._trackGeo(new THREE.BoxGeometry(16, 9, 12));
    const houseRoofGeo = this._trackGeo(new THREE.ConeGeometry(12.5, 5.5, 4));
    const houseWinGeo = this._trackGeo(new THREE.BoxGeometry(2.4, 2.2, 0.25));
    const hedgeGeo = this._trackGeo(new THREE.DodecahedronGeometry(3.6, 0));

    const houseBodyInst = new THREE.InstancedMesh(houseBodyGeo, houseBaseMat, 20);
    const houseRoofInst = new THREE.InstancedMesh(houseRoofGeo, roofBaseMat, 20);
    const houseWinInst = new THREE.InstancedMesh(houseWinGeo, windowGlowMat, 40);
    const hedgeInst = new THREE.InstancedMesh(hedgeGeo, hedgeMat, 20);

    const houseDist = H + 18;
    let winIdx = 0;

    for (let i = 0; i < 20; i++) {
      const side = Math.floor(i / 5);
      const t = ((i % 5) - 2) * 52;
      let hx = 0;
      let hz = 0;
      let rot = 0;
      if (side === 0) { hx = t; hz = -houseDist; rot = 0; }
      else if (side === 1) { hx = t; hz = houseDist; rot = Math.PI; }
      else if (side === 2) { hx = -houseDist; hz = t; rot = Math.PI / 2; }
      else { hx = houseDist; hz = t; rot = -Math.PI / 2; }

      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);

      this._dummy.scale.set(1, 1, 1);
      this._dummy.position.set(hx, 4.5, hz);
      this._dummy.rotation.set(0, rot, 0);
      this._dummy.updateMatrix();
      houseBodyInst.setMatrixAt(i, this._dummy.matrix);
      this._colorScratch.setHex(houseColors[i % houseColors.length]);
      houseBodyInst.setColorAt(i, this._colorScratch);

      this._dummy.position.set(hx, 11.75, hz);
      this._dummy.rotation.set(0, rot + Math.PI / 4, 0);
      this._dummy.updateMatrix();
      houseRoofInst.setMatrixAt(i, this._dummy.matrix);
      this._colorScratch.setHex(roofColors[i % roofColors.length]);
      houseRoofInst.setColorAt(i, this._colorScratch);

      this._dummy.rotation.set(0, rot, 0);
      for (const wx of [-4.2, 4.2]) {
        this._dummy.position.set(
          hx + wx * cosR + 6.08 * sinR,
          5.2,
          hz - wx * sinR + 6.08 * cosR
        );
        this._dummy.updateMatrix();
        houseWinInst.setMatrixAt(winIdx++, this._dummy.matrix);
      }

      this._dummy.position.set(hx * 0.92, 2.0, hz * 0.92);
      this._dummy.rotation.set(0, rot, 0);
      this._dummy.scale.set(1.5, 0.9, 1.5);
      this._dummy.updateMatrix();
      hedgeInst.setMatrixAt(i, this._dummy.matrix);
    }

    houseBodyInst.instanceMatrix.needsUpdate = true;
    houseRoofInst.instanceMatrix.needsUpdate = true;
    houseWinInst.instanceMatrix.needsUpdate = true;
    hedgeInst.instanceMatrix.needsUpdate = true;
    if (houseBodyInst.instanceColor) houseBodyInst.instanceColor.needsUpdate = true;
    if (houseRoofInst.instanceColor) houseRoofInst.instanceColor.needsUpdate = true;
    this._addToScene(houseBodyInst);
    this._addToScene(houseRoofInst);
    this._addToScene(houseWinInst);
    this._addToScene(hedgeInst);

    // Distant Rolling Sunny Green Horizon Hills (1 single InstancedMesh draw call!)
    const hillCount = 18;
    const hillInst = new THREE.InstancedMesh(this._unitCone8, this._mat(0x4ea854, 0.95), hillCount);
    for (let i = 0; i < hillCount; i++) {
      const a = (i / hillCount) * Math.PI * 2;
      const dist = H + 56 + (i % 3) * 14;
      const h = 22 + (i % 4) * 9;
      const r = 34 + (i % 3) * 10;
      this._dummy.position.set(Math.cos(a) * dist, h * 0.35, Math.sin(a) * dist);
      this._dummy.rotation.set(0, a * 1.3, 0);
      this._dummy.scale.set(r, h, r);
      this._dummy.updateMatrix();
      hillInst.setMatrixAt(i, this._dummy.matrix);
    }
    hillInst.instanceMatrix.needsUpdate = true;
    this._addToScene(hillInst);

    // Drifting Low-Poly Fluffy Clouds (80 puffs batched into 1 single InstancedMesh!)
    const cloudCount = 20;
    const puffsPerCloud = 4;
    const cloudMat = this._mat(0xffffff, 1.0);
    const puffGeo = this._trackGeo(new THREE.DodecahedronGeometry(3.4, 0));
    this._cloudInst = new THREE.InstancedMesh(puffGeo, cloudMat, cloudCount * puffsPerCloud);
    this._cloudInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._cloudInst.frustumCulled = false;

    for (let i = 0; i < cloudCount; i++) {
      const cx = (Math.random() - 0.5) * 270;
      const cy = 46 + Math.random() * 20;
      const cz = (Math.random() - 0.5) * 270;
      this.clouds.push({
        x: cx,
        y: cy,
        z: cz,
        baseY: cy,
        speed: 0.7 + Math.random() * 0.9,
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
        const s = j === 1 ? 1.44 : 1.0;
        this._dummy.position.set(
          c.x + (j - 1.5) * 2.8,
          c.y + (j % 2) * 1.0,
          c.z + (j % 2) * 1.1
        );
        this._dummy.scale.set(1.3 * s, 0.72 * s, 1.0 * s);
        this._dummy.updateMatrix();
        this._cloudInst.setMatrixAt(idx++, this._dummy.matrix);
      }
    }
    this._cloudInst.instanceMatrix.needsUpdate = true;
  }

  _buildFountain() {
    const stoneMat = this._mat(0xc9c6be, 0.88);
    const waterMat = this._mat(0x4dd4ff, 0.25, 0.1, 0x00b4d8);
    waterMat.emissiveIntensity = 0.2;

    const group = new THREE.Group();
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 1.1, 14), stoneMat);
    basin.position.y = 0.55;
    basin.castShadow = true;
    basin.receiveShadow = true;
    group.add(basin);

    const waterPool = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.25, 14), waterMat);
    waterPool.position.y = 1.05;
    group.add(waterPool);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.1, 3.2, 8), stoneMat);
    pillar.position.y = 2.0;
    pillar.castShadow = true;
    group.add(pillar);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 1.1, 0.65, 10), stoneMat);
    bowl.position.y = 3.5;
    bowl.castShadow = true;
    group.add(bowl);

    const jetGroup = new THREE.Group();
    jetGroup.position.y = 3.85;
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.62, 2.2, 7), waterMat);
    jet.position.y = 1.1;
    jetGroup.add(jet);
    group.add(jetGroup);

    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.4 + i * 1.2, 0.08, 5, 16),
        new THREE.MeshBasicMaterial({ color: 0xe0faff, transparent: true, opacity: 0.75 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.22;
      group.add(ring);
      this.fountainRings.push({ mesh: ring, phase: i * Math.PI });
    }

    const dropGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.14, 0));
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xd8f8ff, transparent: true, opacity: 0.82 });
    const dropCount = WORLD_CONFIG.fountainDropletCount;
    for (let i = 0; i < dropCount; i++) {
      const drop = new THREE.Mesh(dropGeo, dropMat);
      group.add(drop);
      this.fountainDroplets.push({
        mesh: drop,
        angle: (i / dropCount) * Math.PI * 2,
        phase: (i / dropCount) + (i % 3) * 0.13,
        spread: 1.9 + (i % 3) * 0.55
      });
    }

    this._addToScene(group);
    this.addBox(0, 0.55, 0, 4.9, 0.55, 4.9, 0);

    this.bouncers.push({
      name: 'FOUNTAIN GEYSER',
      x: 0,
      z: 0,
      poleRadius: 0.9,
      canopyY: 4.0,
      canopyRadius: 2.35,
      bounceVel: 23.0,
      bounceGroup: jetGroup,
      visionMats: [waterMat],
      squish: 0,
      squishVel: 0
    });
  }

  addPicnicTable(cfg) {
    if (!this._tableGeos) {
      this._tableGeos = {
        top: this._trackGeo(new THREE.BoxGeometry(3.8, 0.2, 1.9)),
        bench: this._trackGeo(new THREE.BoxGeometry(3.6, 0.16, 0.55)),
        leg: this._trackGeo(new THREE.BoxGeometry(0.18, 1.25, 0.18))
      };
    }

    const rot = cfg.rot || 0;
    const woodMat = this._mat(0xc48245, 0.88);
    const legMat = this._mat(0x8c5628, 0.92);
    const g = new THREE.Group();
    g.position.set(cfg.x, 0, cfg.z);
    g.rotation.y = rot;

    const top = new THREE.Mesh(this._tableGeos.top, woodMat);
    top.position.y = 1.15;
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);

    for (const bz of [-1.45, 1.45]) {
      const bench = new THREE.Mesh(this._tableGeos.bench, woodMat);
      bench.position.set(0, 0.62, bz);
      bench.castShadow = true;
      bench.receiveShadow = true;
      g.add(bench);
    }

    for (const lx of [-1.35, 1.35]) {
      const legA = new THREE.Mesh(this._tableGeos.leg, legMat);
      legA.position.set(lx, 0.58, -0.65);
      legA.rotation.x = 0.22;
      legA.castShadow = true;
      g.add(legA);

      const legB = new THREE.Mesh(this._tableGeos.leg, legMat);
      legB.position.set(lx, 0.58, 0.65);
      legB.rotation.x = -0.22;
      legB.castShadow = true;
      g.add(legB);
    }

    this._addToScene(g);
    this.addBox(cfg.x, 0.62, cfg.z, 1.92, 0.63, 1.02, rot);
    const tableObj = { x: cfg.x, y: 1.25, z: cfg.z, rot };
    this.picnicTables.push(tableObj);
    return tableObj;
  }

  _addPicnicTable(cfg) {
    return this.addPicnicTable(cfg);
  }

  _buildPicnicArea() {
    const tableConfigs = [
      { x: 24, z: 22, rot: 0.15 },
      { x: 34, z: 18, rot: -0.2 },
      { x: 28, z: 34, rot: 0.45 },
      { x: 40, z: 30, rot: -0.1 },
      { x: -24, z: 26, rot: 0.25 },
      { x: -34, z: 18, rot: -0.3 }
    ];

    for (let i = 0; i < tableConfigs.length; i++) {
      this.addPicnicTable(tableConfigs[i]);
    }
  }

  _buildGardenShedAndGazebo() {
    const shedX = 48;
    const shedZ = -44;
    const shedGroup = new THREE.Group();
    shedGroup.position.set(shedX, 0, shedZ);

    const shedWall = new THREE.Mesh(new THREE.BoxGeometry(9.5, 5.2, 7.5), this._mat(0xd94f3d, 0.85));
    shedWall.position.y = 2.6;
    shedWall.castShadow = true;
    shedWall.receiveShadow = true;
    shedGroup.add(shedWall);

    const trimMat = this._mat(0xfff5e4, 0.82);
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.8, 0.2), trimMat);
    door.position.set(0, 1.9, 3.8);
    shedGroup.add(door);

    const shedWinMat = new THREE.MeshStandardMaterial({
      color: 0xffe8a3,
      emissive: new THREE.Color(0xffb703),
      emissiveIntensity: 0.45,
      roughness: 0.35,
      flatShading: true
    });
    const shedWin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.5, 1.8), shedWinMat);
    shedWin.position.set(-4.78, 3.0, 0);
    shedGroup.add(shedWin);

    const roofMat = this._mat(0x4b5866, 0.82);
    const shedRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.8, 4), roofMat);
    shedRoof.position.y = 6.55;
    shedRoof.rotation.y = Math.PI / 4;
    shedRoof.scale.set(1.1, 1.0, 0.92);
    shedRoof.castShadow = true;
    shedRoof.receiveShadow = true;
    shedGroup.add(shedRoof);

    // Spinning brass weathervane atop the Garden Shed
    const brassMat = this._mat(0xffd166, 0.3, 0.7);
    const vanePost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6), brassMat);
    vanePost.position.y = 8.45;
    shedGroup.add(vanePost);

    const vanePivot = new THREE.Group();
    vanePivot.position.y = 8.95;
    const vaneArrow = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.09, 0.09), brassMat);
    const vaneTip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 4), brassMat);
    vaneTip.rotation.z = -Math.PI / 2;
    vaneTip.position.x = 0.82;
    const vaneFin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.06), brassMat);
    vaneFin.position.x = -0.62;
    vanePivot.add(vaneArrow, vaneTip, vaneFin);
    shedGroup.add(vanePivot);
    this.weathervane = vanePivot;

    this._addToScene(shedGroup);
    this.addBox(shedX, 2.8, shedZ, 4.85, 2.8, 3.85, 0);
    this.addBox(shedX, 6.1, shedZ, 3.6, 0.9, 2.9, 0);

    const gazX = -42;
    const gazZ = -18;
    const gazGroup = new THREE.Group();
    gazGroup.position.set(gazX, 0, gazZ);

    const creamMat = this._mat(0xfff3de, 0.82);
    const shingleMat = this._mat(0x3a6ea5, 0.82);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3b0,
      emissive: new THREE.Color(0xffba42),
      emissiveIntensity: 0.9,
      roughness: 0.3,
      flatShading: true
    });

    const deck = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.2, 1.0, 8), this._mat(0xb87b48, 0.88));
    deck.position.y = 0.5;
    deck.castShadow = true;
    deck.receiveShadow = true;
    gazGroup.add(deck);

    const postGeo = this._trackGeo(new THREE.BoxGeometry(0.35, 4.6, 0.35));
    const bulbGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.18, 0));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const post = new THREE.Mesh(postGeo, creamMat);
      post.position.set(Math.cos(a) * 5.8, 3.3, Math.sin(a) * 5.8);
      post.castShadow = true;
      gazGroup.add(post);

      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(Math.cos(a + Math.PI / 8) * 6.0, 5.3, Math.sin(a + Math.PI / 8) * 6.0);
      gazGroup.add(bulb);
    }

    const gazRoof = new THREE.Mesh(new THREE.ConeGeometry(7.8, 3.4, 8), shingleMat);
    gazRoof.position.y = 7.2;
    gazRoof.castShadow = true;
    gazRoof.receiveShadow = true;
    gazGroup.add(gazRoof);

    const gazCap = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.4, 8), creamMat);
    gazCap.position.y = 9.2;
    gazCap.castShadow = true;
    gazGroup.add(gazCap);

    this._addToScene(gazGroup);
    this.addBox(gazX, 0.5, gazZ, 6.2, 0.5, 6.2, 0);
    this.addBox(gazX, 6.4, gazZ, 5.2, 0.9, 5.2, 0);
    this.addBox(gazX, 7.7, gazZ, 2.6, 0.9, 2.6, 0);

    this.gnomeSpots.push(
      { x: shedX - 7, z: shedZ + 4 },
      { x: shedX + 6, z: shedZ + 5 },
      { x: gazX + 8, z: gazZ + 6 },
      { x: gazX - 8, z: gazZ - 5 },
      { x: 10, z: -12 },
      { x: -11, z: -11 },
      { x: 12, z: 12 },
      { x: -12, z: 12 },
      { x: 32, z: -24 },
      { x: -30, z: 36 },
      { x: 48, z: 16 },
      { x: -55, z: -48 }
    );
  }

  _buildBackyardDecks() {
    // Keep all 5 backyard decks at exact indices 0..4 for SplineNetwork clotheslines
    const deckConfigs = [
      { x: -64, z: -56, w: 11, d: 8, h: 3.4 },
      { x: -68, z:  16, w: 10, d: 9, h: 3.6 },
      { x: -24, z:  64, w: 11, d: 8, h: 3.4 },
      { x:  42, z:  60, w: 11, d: 8, h: 3.5 },
      { x:  66, z:   6, w: 10, d: 9, h: 3.6 }
    ];

    const deckWood = this._mat(0xb87a42, 0.88);
    const postWood = this._mat(0x7c4e28, 0.92);
    const poleSteel = this._mat(0xd5dee6, 0.45, 0.55);
    const poleGeo = this._trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 4.4, 7));
    const tbarGeo = this._trackGeo(new THREE.BoxGeometry(2.2, 0.14, 0.14));

    for (const cfg of deckConfigs) {
      const g = new THREE.Group();
      g.position.set(cfg.x, 0, cfg.z);

      const floor = new THREE.Mesh(this._unitBox1, deckWood);
      floor.scale.set(cfg.w, 0.45, cfg.d);
      floor.position.y = cfg.h;
      floor.castShadow = true;
      floor.receiveShadow = true;
      g.add(floor);

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const leg = new THREE.Mesh(this._unitBox1, postWood);
          leg.scale.set(0.42, cfg.h, 0.42);
          leg.position.set(sx * (cfg.w * 0.46), cfg.h * 0.5, sz * (cfg.d * 0.46));
          leg.castShadow = true;
          g.add(leg);
        }
      }

      const pole = new THREE.Mesh(poleGeo, poleSteel);
      pole.position.set(0, cfg.h + 2.2, 0);
      pole.castShadow = true;
      g.add(pole);

      const tbar = new THREE.Mesh(tbarGeo, poleSteel);
      tbar.position.set(0, cfg.h + 4.3, 0);
      g.add(tbar);

      this._addToScene(g);
      this.addBox(cfg.x, cfg.h * 0.5, cfg.z, cfg.w * 0.5, cfg.h * 0.5 + 0.22, cfg.d * 0.5, 0);
      this.decks.push({ x: cfg.x, y: cfg.h + 4.25, z: cfg.z, deckTopY: cfg.h + 0.22 });
    }
  }

  addBouncer(cfg) {
    const metalMat = this._mat(0xc8d2dc, 0.4, 0.6);

    if (cfg.kind === 'floatie') {
      const root = new THREE.Group();
      root.position.set(cfg.x, 0, cfg.z);

      const baseY = cfg.baseY ?? 0.92;
      const bounceGroup = new THREE.Group();
      bounceGroup.position.y = baseY;

      const matA = this._mat(cfg.colorA ?? 0xff4d8d, 0.32, 0.08, 0xff5a00);
      const matB = this._mat(cfg.colorB ?? 0xfff35c, 0.32, 0.08, 0xff5a00);

      const tube = new THREE.Mesh(new THREE.TorusGeometry(cfg.r * 0.72, cfg.r * 0.34, 10, 24), matA);
      tube.rotation.x = Math.PI / 2;
      tube.castShadow = true;
      bounceGroup.add(tube);

      const center = new THREE.Mesh(new THREE.CylinderGeometry(cfg.r * 0.62, cfg.r * 0.62, 0.22, 16), matB);
      bounceGroup.add(center);

      root.add(bounceGroup);
      this._addToScene(root);

      const bouncer = {
        name: cfg.name || 'POOL FLOATIE BOING',
        x: cfg.x,
        z: cfg.z,
        poleRadius: 0,
        baseY,
        canopyY: baseY + 0.42,
        canopyRadius: cfg.r + 0.2,
        bounceVel: cfg.bounceVel ?? 28.0,
        bounceGroup,
        visionMats: [matA, matB],
        squish: 0,
        squishVel: 0
      };
      this.bouncers.push(bouncer);
      return bouncer;
    }

    if (cfg.kind === 'umbrella') {
      const baseMat = this._mat(0x525d69, 0.7, 0.3);
      const root = new THREE.Group();
      root.position.set(cfg.x, 0, cfg.z);

      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 0.25, 8), baseMat);
      stand.position.y = 0.125;
      stand.castShadow = true;
      root.add(stand);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, cfg.canopyY, 8), metalMat);
      pole.position.y = cfg.canopyY * 0.5;
      pole.castShadow = true;
      root.add(pole);

      const canopyGroup = new THREE.Group();
      canopyGroup.position.y = cfg.canopyY;

      const matA = this._mat(cfg.colorA, 0.6, 0.02, 0xff5a00);
      const matB = this._mat(cfg.colorB, 0.6, 0.02, 0xff5a00);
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
        canopyY: cfg.canopyY + 0.45,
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

    // Default: Trampoline
    const root = new THREE.Group();
    root.position.set(cfg.x, 0, cfg.z);

    if (!this._trampLegGeo) {
      this._trampLegGeo = this._trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6));
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leg = new THREE.Mesh(this._trampLegGeo, metalMat);
      leg.position.set(Math.cos(a) * (cfg.r * 0.86), 0.55, Math.sin(a) * (cfg.r * 0.86));
      leg.castShadow = true;
      root.add(leg);
    }

    const bounceGroup = new THREE.Group();
    bounceGroup.position.y = 1.15;

    const padMat = this._mat(cfg.padColor, 0.65, 0.02, 0xff5a00);
    const matBlack = this._mat(0x22272e, 0.85, 0.02, 0xff5a00);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(cfg.r, 0.28, 6, 18), padMat);
    rim.rotation.x = Math.PI / 2;
    rim.castShadow = true;
    bounceGroup.add(rim);

    const bed = new THREE.Mesh(new THREE.CylinderGeometry(cfg.r - 0.15, cfg.r - 0.15, 0.14, 16), matBlack);
    bed.receiveShadow = true;
    bounceGroup.add(bed);

    const bullseye = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.95, 16), this._mat(0xffe066, 0.7));
    bullseye.rotation.x = -Math.PI / 2;
    bullseye.position.y = 0.08;
    bounceGroup.add(bullseye);

    root.add(bounceGroup);
    this._addToScene(root);

    const bouncer = {
      name: cfg.name || 'TRAMPOLINE LAUNCH',
      x: cfg.x,
      z: cfg.z,
      poleRadius: 0,
      canopyY: 1.32,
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

  _buildBouncers() {
    const bouncerConfigs = [
      // Core park trampolines
      { kind: 'trampoline', x: -16, z:  16, r: 3.1, padColor: 0x00b4d8, bounceVel: 25.5 },
      { kind: 'trampoline', x:  22, z: -24, r: 3.1, padColor: 0xff6b35, bounceVel: 26.5 },
      { kind: 'trampoline', x: -50, z: -38, r: 3.1, padColor: 0x9b5de5, bounceVel: 26.0 },
      { kind: 'trampoline', x:  52, z:  42, r: 3.1, padColor: 0x00c2ba, bounceVel: 26.0 },
      // Outer yard bonus bouncers (clear of mower loop r=57.6 & trees)
      { kind: 'trampoline', x: -68, z: -22, r: 3.1, padColor: 0xff4d8d, bounceVel: 26.5 },
      { kind: 'umbrella',   x:  68, z: -42, canopyY: 3.1, canopyRadius: 2.8, colorA: 0xffba42, colorB: 0x1982c4, bounceVel: 25.5 },
      // Core patio umbrellas
      { kind: 'umbrella',   x:  14, z:  16, canopyY: 3.1, canopyRadius: 2.8, colorA: 0xff4f5e, colorB: 0xfff8e7, bounceVel: 24.5 },
      { kind: 'umbrella',   x: -14, z: -20, canopyY: 3.1, canopyRadius: 2.8, colorA: 0x00c2ba, colorB: 0xffe066, bounceVel: 25.0 }
    ];

    for (const cfg of bouncerConfigs) {
      this.addBouncer(cfg);
    }
  }

  addRamp(cfg) {
    const woodMat = this._mat(0xdba159, 0.85);
    const trimMat = this._mat(0xffba42, 0.78);

    const group = new THREE.Group();
    group.position.set(cfg.x, 0, cfg.z);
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
    const lip = new THREE.Mesh(new THREE.BoxGeometry(cfg.width + 0.04, 0.08, 0.65), trimMat);
    lip.position.set(0, cfg.height - 0.16, cfg.length * 0.5 - 0.35);
    lip.rotation.x = -slopeAngle;
    group.add(lip);

    this._addToScene(group);

    const ramp = {
      x: cfg.x,
      z: cfg.z,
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
    const plankMat = this._mat(0xc98a4b, 0.88);
    const postMat = this._mat(0x8c592c, 0.92);

    const group = new THREE.Group();
    group.position.set(cfg.x, 0, cfg.z);
    group.rotation.y = cfg.yaw;

    const mainBody = new THREE.Mesh(this._unitBox1, plankMat);
    mainBody.scale.set(cfg.thickness, cfg.height, cfg.length);
    mainBody.position.y = cfg.height * 0.5;
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    group.add(mainBody);

    const visionMat = this._mat(0xff6b35, 0.7, 0.02, 0xff5a00);
    const stripe = new THREE.Mesh(this._unitBox1, visionMat);
    stripe.scale.set(cfg.thickness + 0.05, 0.42, cfg.length - 0.3);
    stripe.position.y = cfg.height * 0.62;
    group.add(stripe);

    const postCount = Math.max(3, Math.round(cfg.length / 2.8) + 1);
    for (let i = 0; i < postCount; i++) {
      const zOff = -cfg.length * 0.5 + (i / (postCount - 1)) * cfg.length;
      const post = new THREE.Mesh(this._unitBox1, postMat);
      post.scale.set(cfg.thickness + 0.14, cfg.height + 0.25, 0.28);
      post.position.set(0, (cfg.height + 0.25) * 0.5, zOff);
      post.castShadow = true;
      group.add(post);
    }

    const topRail = new THREE.Mesh(this._unitBox1, postMat);
    topRail.scale.set(cfg.thickness + 0.18, 0.22, cfg.length + 0.2);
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

  _addFence(cfg) {
    return this.addFence(cfg);
  }

  _buildWallRunFencesAndRamps() {
    // All fences & ramps cleanly clear the r=56..61.5 HOA Mower gravel loop!
    const fenceConfigs = [
      { x:   0, z: -24, length: 16, height: 3.6, thickness: 0.45, yaw: 0.06 },
      { x:  28, z:  -4, length: 16, height: 3.6, thickness: 0.45, yaw: Math.PI * 0.48 },
      { x: -24, z:   4, length: 16, height: 3.6, thickness: 0.45, yaw: -Math.PI * 0.45 },
      { x:   6, z:  38, length: 15, height: 3.6, thickness: 0.45, yaw: -0.25 },
      { x: -36, z:  30, length: 15, height: 3.6, thickness: 0.45, yaw: 0.4 },
      { x:  42, z: -19, length: 15, height: 3.6, thickness: 0.45, yaw: -0.35 }
    ];

    for (const cfg of fenceConfigs) {
      this.addFence(cfg);
    }

    const rampConfigs = [
      { x:   0, z:  16, width: 4.4, length: 6.8, height: 2.4, yaw: Math.PI },
      { x: -30, z: -18, width: 4.2, length: 6.8, height: 2.6, yaw: -Math.PI * 0.5 },
      { x:  48, z: -33, width: 4.2, length: 7.0, height: 2.7, yaw: Math.PI },
      { x: -49, z:  16, width: 4.0, length: 6.5, height: 2.5, yaw: -Math.PI * 0.5 },
      { x:  49, z:   6, width: 4.0, length: 6.5, height: 2.5, yaw: Math.PI * 0.5 },
      { x:  14, z: -38, width: 4.2, length: 6.8, height: 2.6, yaw: 0.35 },
      { x: -16, z: -42, width: 4.0, length: 6.5, height: 2.5, yaw: -0.45 },
      { x:  15, z:  42, width: 4.0, length: 6.5, height: 2.5, yaw: 0.35 }
    ];

    for (const cfg of rampConfigs) {
      this.addRamp(cfg);
    }
  }

  addShepherdHook(h) {
    if (!this._hookGeos) {
      this._hookGeos = {
        staff: this._trackGeo(new THREE.CylinderGeometry(0.06, 0.07, 4.6, 6)),
        arc: this._trackGeo(new THREE.TorusGeometry(0.55, 0.06, 5, 10, Math.PI))
      };
    }

    const ironMat = this._mat(0x2b323a, 0.55, 0.65);
    const g = new THREE.Group();
    g.position.set(h.x, 0, h.z);

    const staff = new THREE.Mesh(this._hookGeos.staff, ironMat);
    staff.position.y = 2.3;
    staff.castShadow = true;
    g.add(staff);

    const arc = new THREE.Mesh(this._hookGeos.arc, ironMat);
    arc.position.set(0.55, 4.6, 0);
    g.add(arc);

    this._addToScene(g);
    const hook = { x: h.x + 1.1, y: 4.1, z: h.z };
    this.feederHooks.push(hook);
    return hook;
  }

  _addShepherdHook(h) {
    return this.addShepherdHook(h);
  }

  _buildShepherdHooks() {
    // Clear of the r=56..61.5 HOA Mower gravel loop!
    const hookSpots = [
      { x: -18, z: -8 },
      { x:  18, z:  8 },
      { x: -34, z: -32 },
      { x:  36, z: -26 },
      { x:  31, z:  39 },
      { x: -31, z:  39 }
    ];

    for (const h of hookSpots) {
      this.addShepherdHook(h);
    }
  }

  addTree(cfg) {
    const oakBark = this._mat(0x7c5032, 0.95);
    const pineBark = this._mat(0x633b24, 0.95);
    const rootMat = this._mat(0x694228, 0.95);

    const type = cfg.type || 'oak';
    const radius = cfg.radius ?? 1.25;
    const height = cfg.height ?? 19.0;
    const canopyRadius = cfg.canopyRadius ?? 6.0;
    const leafColor = cfg.leafColor ?? (type === 'pine' ? 0x247a4c : 0x4fd153);

    const group = new THREE.Group();
    group.position.set(cfg.x, 0, cfg.z);

    const trunk = new THREE.Mesh(this._unitTrunkGeo, type === 'pine' ? pineBark : oakBark);
    trunk.scale.set(radius, height, radius);
    trunk.position.y = height * 0.5;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    for (let r = 0; r < 5; r++) {
      const ang = (r / 5) * Math.PI * 2;
      const rx = Math.cos(ang) * radius * 0.95;
      const rz = Math.sin(ang) * radius * 0.95;
      const rotX = Math.sin(ang) * 0.65;
      const rotZ = -Math.cos(ang) * 0.65;

      if (!this._rootsBaked) {
        this._queuedTreeRoots.push({ x: cfg.x + rx, y: 0.5, z: cfg.z + rz, rotX, rotZ });
      } else {
        const root = new THREE.Mesh(this._rootGeo, rootMat);
        root.position.set(rx, 0.5, rz);
        root.rotation.set(rotX, 0, rotZ);
        root.castShadow = true;
        group.add(root);
      }
    }

    let canopyTopY;
    if (type === 'pine') {
      const pineMatA = this._mat(leafColor, 0.88);
      const pineMatB = this._mat(new THREE.Color(leafColor).offsetHSL(0.01, 0.04, 0.06), 0.88);
      for (let tier = 0; tier < 4; tier++) {
        const tFrac = tier / 3;
        const coneR = canopyRadius * (1.0 - tFrac * 0.52);
        const coneH = 5.4 - tFrac * 1.2;
        const cone = new THREE.Mesh(this._unitCone8, tier % 2 === 0 ? pineMatA : pineMatB);
        cone.scale.set(coneR, coneH, coneR);
        cone.position.y = height * 0.45 + tier * 3.6;
        cone.castShadow = true;
        cone.receiveShadow = true;
        group.add(cone);
      }
      canopyTopY = height + 1.2;
    } else {
      const leafMatA = this._mat(leafColor, 0.86);
      const leafMatB = this._mat(new THREE.Color(leafColor).offsetHSL(0.02, 0.04, 0.08), 0.86);

      const lower = new THREE.Mesh(this._unitDodeca1, leafMatA);
      lower.position.y = height - 0.5;
      lower.scale.set(canopyRadius * 1.12, canopyRadius * 0.52, canopyRadius * 1.12);
      lower.castShadow = true;
      lower.receiveShadow = true;
      group.add(lower);

      const upper = new THREE.Mesh(this._unitDodeca1, leafMatB);
      upper.position.y = height + 2.0;
      upper.scale.set(canopyRadius * 0.78 * 1.02, canopyRadius * 0.78 * 0.55, canopyRadius * 0.78 * 1.02);
      upper.castShadow = true;
      upper.receiveShadow = true;
      group.add(upper);

      canopyTopY = height + canopyRadius * 0.78 * 0.55 + 1.5;
    }

    this._addToScene(group);
    const treeObj = {
      type,
      x: cfg.x,
      z: cfg.z,
      radius,
      height,
      canopyY: canopyTopY,
      canopyRadius: canopyRadius * 0.84
    };
    this.trees.push(treeObj);
    return treeObj;
  }

  _bakeQueuedTreeRoots() {
    this._rootsBaked = true;
    const count = this._queuedTreeRoots.length;
    if (count === 0) return;

    const rootMat = this._mat(0x694228, 0.95);
    const inst = new THREE.InstancedMesh(this._rootGeo, rootMat, count);
    inst.castShadow = true;
    inst.receiveShadow = true;

    for (let i = 0; i < count; i++) {
      const r = this._queuedTreeRoots[i];
      this._dummy.position.set(r.x, r.y, r.z);
      this._dummy.rotation.set(r.rotX, 0, r.rotZ);
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      inst.setMatrixAt(i, this._dummy.matrix);
    }

    inst.instanceMatrix.needsUpdate = true;
    this._addToScene(inst);
    this._queuedTreeRoots.length = 0;
  }

  _buildGiantTrees() {
    // Preserve exact indices 0..17 for SplineNetwork branches, DramaDirector Duchess perch (trees[2]), & ChaosProps acorns
    // Tree #17 sits cleanly inside the r=56..61.5 HOA Mower gravel loop!
    const treeConfigs = [
      { type: 'oak',  x: -22, z: -36, radius: 1.25, height: 18.5, canopyRadius: 6.2, leafColor: 0x3eb84c },
      { type: 'oak',  x:  26, z: -38, radius: 1.30, height: 19.5, canopyRadius: 6.4, leafColor: 0x4fd153 },
      { type: 'oak',  x:  44, z:  -4, radius: 1.20, height: 17.5, canopyRadius: 5.8, leafColor: 0x35a849 },
      { type: 'oak',  x:  24, z:  46, radius: 1.30, height: 19.0, canopyRadius: 6.2, leafColor: 0x57cc47 },
      { type: 'oak',  x: -26, z:  44, radius: 1.25, height: 18.0, canopyRadius: 6.0, leafColor: 0x3dbf58 },
      { type: 'oak',  x: -46, z:   4, radius: 1.25, height: 19.5, canopyRadius: 6.3, leafColor: 0x47c957 },

      { type: 'pine', x: -72, z: -72, radius: 1.15, height: 24.0, canopyRadius: 5.6, leafColor: 0x247a4c },
      { type: 'oak',  x: -20, z: -74, radius: 1.35, height: 21.0, canopyRadius: 6.8, leafColor: 0x44bd46 },
      { type: 'pine', x:  32, z: -74, radius: 1.15, height: 25.0, canopyRadius: 5.8, leafColor: 0x1f7347 },
      { type: 'oak',  x:  74, z: -64, radius: 1.35, height: 20.5, canopyRadius: 6.6, leafColor: 0x52c74c },
      { type: 'pine', x:  78, z: -18, radius: 1.10, height: 23.5, canopyRadius: 5.4, leafColor: 0x268251 },
      { type: 'oak',  x:  74, z:  32, radius: 1.30, height: 20.0, canopyRadius: 6.4, leafColor: 0x3eb84c },
      { type: 'pine', x:  66, z:  74, radius: 1.15, height: 24.5, canopyRadius: 5.7, leafColor: 0x1e6e44 },
      { type: 'oak',  x:  12, z:  76, radius: 1.35, height: 21.0, canopyRadius: 6.7, leafColor: 0x4fd153 },
      { type: 'pine', x: -42, z:  76, radius: 1.15, height: 24.0, canopyRadius: 5.6, leafColor: 0x247a4c },
      { type: 'oak',  x: -76, z:  54, radius: 1.30, height: 20.5, canopyRadius: 6.5, leafColor: 0x57cc47 },
      { type: 'pine', x: -78, z:  -8, radius: 1.15, height: 23.5, canopyRadius: 5.5, leafColor: 0x22784b },
      { type: 'oak',  x:   4, z: -48, radius: 1.25, height: 19.0, canopyRadius: 6.0, leafColor: 0x62cc49 }
    ];

    for (let i = 0; i < treeConfigs.length; i++) {
      this.addTree(treeConfigs[i]);
    }
  }

  /* =========================================================================
   * EXPANDED OUTER BACKYARD DISTRICTS (±94m to ±122m)
   * ========================================================================= */
  _buildTreehouseDistrict() {
    const tx = -104;
    const tz = -100;

    // Massive climbable centerpiece Treehouse Oak (trees[18..20])
    this.addTree({ type: 'oak',  x: tx,   z: tz,   radius: 1.55, height: 23.5, canopyRadius: 7.4, leafColor: 0x46c44e });
    this.addTree({ type: 'pine', x: -116, z: -64,  radius: 1.2,  height: 26.0, canopyRadius: 5.8, leafColor: 0x22784b });
    this.addTree({ type: 'oak',  x: -64,  z: -114, radius: 1.3,  height: 21.5, canopyRadius: 6.4, leafColor: 0x55cc4a });

    const woodLight = this._mat(0xc98849, 0.86);
    const woodDark = this._mat(0x7c4b24, 0.92);
    const roofBlue = this._mat(0x2a6f97, 0.8);
    const lanternMat = new THREE.MeshStandardMaterial({
      color: 0xfff3b0,
      emissive: new THREE.Color(0xffba42),
      emissiveIntensity: 1.1,
      roughness: 0.25,
      flatShading: true
    });

    const fort = new THREE.Group();
    fort.position.set(tx, 0, tz);

    // Stilted wrap-around deck (y = 5.8, 12.4x12.4) — open underneath so players can scurry through!
    const deck = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.5, 12.4), woodLight);
    deck.position.y = 5.8;
    deck.castShadow = true;
    deck.receiveShadow = true;
    fort.add(deck);

    // Corner support stilts
    const stiltGeo = this._trackGeo(new THREE.BoxGeometry(0.45, 5.8, 0.45));
    for (const sx of [-5.6, 5.6]) {
      for (const sz of [-5.6, 5.6]) {
        const stilt = new THREE.Mesh(stiltGeo, woodDark);
        stilt.position.set(sx, 2.9, sz);
        stilt.castShadow = true;
        fort.add(stilt);
      }
    }

    // Lookout cabin set cleanly in the NW corner (-3.8, -3.8) — 100% clear of the climbable trunk!
    const cabinOff = -3.8;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.8, 4.4), woodDark);
    cabin.position.set(cabinOff, 7.9, cabinOff);
    cabin.castShadow = true;
    cabin.receiveShadow = true;
    fort.add(cabin);

    const cabinRoof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 2.4, 4), roofBlue);
    cabinRoof.position.set(cabinOff, 10.95, cabinOff);
    cabinRoof.rotation.y = Math.PI / 4;
    cabinRoof.castShadow = true;
    fort.add(cabinRoof);

    const lanternPivot = new THREE.Group();
    lanternPivot.position.set(-1.3, 9.2, -1.3);
    const porchLantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), lanternMat);
    porchLantern.position.y = -0.6;
    lanternPivot.add(porchLantern);
    fort.add(lanternPivot);
    this.treehouseLantern = lanternPivot;

    this._addToScene(fort);

    // Walkable deck & cabin roof colliders (clear of the Mega-Oak trunk!)
    this.addBox(tx, 5.8, tz, 6.2, 0.28, 6.2, 0);
    this.addBox(tx + cabinOff, 7.9, tz + cabinOff, 2.2, 1.9, 2.2, 0);
    this.addBox(tx + cabinOff, 10.3, tz + cabinOff, 1.85, 0.65, 1.85, 0);

    // Trampoline + Kicker Ramp launching onto the Treehouse & back toward the powerlines
    this.addBouncer({ kind: 'trampoline', x: -94, z: -92, r: 3.1, padColor: 0xffba42, bounceVel: 27.5 });
    this.addRamp({ x: -104, z: -84, width: 4.4, length: 7.2, height: 2.8, yaw: Math.PI });

    this.gnomeSpots.push({ x: -112, z: -90 }, { x: -96, z: -112 });
    this.addGoldenAcorn(new THREE.Vector3(tx + cabinOff, 12.8, tz + cabinOff));
    this.addGoldenAcorn(new THREE.Vector3(tx + 3.6, 7.2, tz + 3.6));
  }

  _buildPoolOasisDistrict() {
    const px = 104;
    const pz = -100;

    // Trees[21..22]
    this.addTree({ type: 'oak',  x: 66,  z: -114, radius: 1.25, height: 20.5, canopyRadius: 6.2, leafColor: 0x4fd153 });
    this.addTree({ type: 'pine', x: 118, z: -64,  radius: 1.15, height: 24.5, canopyRadius: 5.6, leafColor: 0x1f7347 });

    const g = new THREE.Group();
    g.position.set(px, 0, pz);

    const tileMat = this._mat(0xebe7df, 0.84);
    const poolRimMat = this._mat(0xd5eef7, 0.7);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x29d4ff,
      emissive: new THREE.Color(0x00a8e8),
      emissiveIntensity: 0.32,
      roughness: 0.18,
      metalness: 0.1,
      flatShading: true
    });
    const boardMat = this._mat(0xffffff, 0.62);
    const railSteel = this._mat(0xc8d2dc, 0.35, 0.65);

    // Stone Pool Patio Deck (topY = 0.36)
    const patio = new THREE.Mesh(new THREE.BoxGeometry(24, 0.36, 20), tileMat);
    patio.position.y = 0.18;
    patio.receiveShadow = true;
    g.add(patio);

    // Raised Pool Coping & Glowing Turquoise Pool Water (topY = 0.75)
    const coping = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.56, 12.8), poolRimMat);
    coping.position.y = 0.42;
    coping.receiveShadow = true;
    g.add(coping);

    const water = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.62, 11.2), waterMat);
    water.position.y = 0.44;
    g.add(water);

    // Subtle expanding turquoise water ripples around the pool floatie
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.8, 0.07, 5, 22),
        new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.65 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.78;
      g.add(ring);
      this.poolRings.push({ mesh: ring, phase: i * Math.PI });
    }

    // Elevated Diving Board Tower on East Edge!
    const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.4, 3.6), tileMat);
    tower.position.set(10.2, 2.2, 0);
    tower.castShadow = true;
    tower.receiveShadow = true;
    g.add(tower);

    const board = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, 1.35), boardMat);
    board.position.set(7.6, 4.5, 0);
    board.castShadow = true;
    g.add(board);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 6), railSteel);
    post.position.set(10.6, 5.0, 1.3);
    g.add(post);

    this._addToScene(g);

    // Walkable Patio Deck (0.36m) & Pool Coping/Water (0.75m) + Diving Tower Colliders
    this.addBox(px, 0.18, pz, 12.0, 0.18, 10.0, 0);
    this.addBox(px, 0.375, pz, 8.4, 0.375, 6.4, 0);
    this.addBox(px + 10.2, 2.2, pz, 1.65, 2.2, 1.85, 0);
    this.addBox(px + 7.6, 4.5, pz, 2.2, 0.14, 0.7, 0);

    // Bouncy Pool Floatie right in the middle of the pool + poolside umbrella + ramp!
    this.poolFloatie = this.addBouncer({ kind: 'floatie', x: px, z: pz, r: 3.1, baseY: 0.94, colorA: 0xff4d8d, colorB: 0xfff35c, bounceVel: 28.5 });
    this.addBouncer({ kind: 'umbrella', x: px - 9.5, z: pz + 9.5, canopyY: 3.1, canopyRadius: 2.8, colorA: 0x38e8ff, colorB: 0xffffff, bounceVel: 26.0 });
    this.addRamp({ x: px - 12.8, z: pz, width: 4.4, length: 6.8, height: 2.5, yaw: Math.PI * 0.5 });

    this.addPicnicTable({ x: px - 2, z: pz + 13.5, rot: 0.08 });
    this.addGoldenAcorn(new THREE.Vector3(px + 7.6, 6.2, pz));
    this.addGoldenAcorn(new THREE.Vector3(px, 11.5, pz));
  }

  _buildSkateBowlDistrict() {
    const sx = 104;
    const sz = 100;

    // Trees[23..24]
    this.addTree({ type: 'oak',  x: 118, z: 62,  radius: 1.25, height: 21.0, canopyRadius: 6.2, leafColor: 0x3eb84c });
    this.addTree({ type: 'pine', x: 64,  z: 114, radius: 1.2,  height: 25.0, canopyRadius: 5.7, leafColor: 0x1e6e44 });

    // Flush Concrete Stunt Pad (prevents paw clipping at y=0)
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(28, 0.04, 28),
      this._mat(0x9aa6b2, 0.86)
    );
    pad.position.set(sx, 0.02, sz);
    pad.receiveShadow = true;
    this._addToScene(pad);

    // Twin Facing Half-Pipe Kickers + Side Launchers
    this.addRamp({ x: sx - 9.5, z: sz, width: 5.2, length: 7.4, height: 3.0, yaw: Math.PI * 0.5 });
    this.addRamp({ x: sx + 9.5, z: sz, width: 5.2, length: 7.4, height: 3.0, yaw: -Math.PI * 0.5 });

    // Twin Wall-Run Boards flanking the Skate Bowl (auto-grindable via SplineNetwork!)
    this.addFence({ x: sx, z: sz - 12.5, length: 18, height: 3.8, thickness: 0.45, yaw: Math.PI * 0.5 });
    this.addFence({ x: sx, z: sz + 12.5, length: 18, height: 3.8, thickness: 0.45, yaw: Math.PI * 0.5 });

    // Mega Trampoline dead-center of the Skate Bowl!
    this.addBouncer({
      kind: 'trampoline',
      name: 'MEGA TRAMPOLINE',
      x: sx,
      z: sz,
      r: 3.5,
      padColor: 0xff2e63,
      bounceVel: 29.5
    });

    this.addGoldenAcorn(new THREE.Vector3(sx, 14.0, sz));
    this.addGoldenAcorn(new THREE.Vector3(sx - 9.5, 4.6, sz));
    this.addGoldenAcorn(new THREE.Vector3(sx + 9.5, 4.6, sz));
  }

  _buildGreenhouseDistrict() {
    const gx = -104;
    const gz = 100;

    // Trees[25..26]
    this.addTree({ type: 'oak',  x: -116, z: 62,  radius: 1.3, height: 21.5, canopyRadius: 6.4, leafColor: 0x57cc47 });
    this.addTree({ type: 'pine', x: -64,  z: 114, radius: 1.2, height: 24.5, canopyRadius: 5.6, leafColor: 0x247a4c });

    const g = new THREE.Group();
    g.position.set(gx, 0, gz);

    const frameMat = this._mat(0xf2f7f5, 0.72);
    const brickMat = this._mat(0xb85d43, 0.88);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xa8f5e8,
      emissive: new THREE.Color(0x48e5c2),
      emissiveIntensity: 0.16,
      roughness: 0.18,
      metalness: 0.15,
      transparent: true,
      opacity: 0.62,
      flatShading: true
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(12.4, 1.3, 8.8), brickMat);
    base.position.y = 0.65;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    // Lush interior potted botanicals visible through the translucent glass walls
    const fernMat = this._mat(0x38b000, 0.85);
    const potSpots = [[-3.4, -1.8], [3.4, -1.8], [-3.4, 1.8], [3.4, 1.8]];
    for (let i = 0; i < potSpots.length; i++) {
      const [px, pz] = potSpots[i];
      const fern = new THREE.Mesh(this._unitDodeca1, fernMat);
      fern.position.set(px, 2.2, pz);
      fern.scale.set(1.15, 0.95, 1.15);
      g.add(fern);

      const bloom = new THREE.Mesh(this._unitDodeca1, this._mat(FLOWER_COLORS[i % FLOWER_COLORS.length], 0.6));
      bloom.position.set(px, 3.1, pz);
      bloom.scale.setScalar(0.45);
      g.add(bloom);
    }

    const glassWalls = new THREE.Mesh(new THREE.BoxGeometry(12.0, 3.8, 8.4), glassMat);
    glassWalls.position.y = 3.2;
    g.add(glassWalls);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(8.6, 2.8, 4), glassMat);
    roof.position.y = 6.5;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.18, 1.0, 0.85);
    g.add(roof);

    // Crisp white frame mullions
    const postGeo = this._trackGeo(new THREE.BoxGeometry(0.24, 5.2, 0.24));
    for (const sx of [-6.05, 0, 6.05]) {
      for (const sz of [-4.25, 4.25]) {
        const p = new THREE.Mesh(postGeo, frameMat);
        p.position.set(sx, 2.6, sz);
        g.add(p);
      }
    }

    this._addToScene(g);
    this.addBox(gx, 2.6, gz, 6.2, 2.6, 4.4, 0);
    this.addBox(gx, 5.9, gz, 4.4, 0.85, 3.1, 0);

    // Ramp aimed onto the Greenhouse roof + spinning garden pinwheels!
    this.addRamp({ x: gx + 12, z: gz, width: 4.4, length: 6.8, height: 2.6, yaw: -Math.PI * 0.5 });
    this.addFence({ x: gx, z: gz - 12, length: 16, height: 3.6, thickness: 0.45, yaw: Math.PI * 0.5 });

    const pinSpots = [
      { x: gx - 10, z: gz - 8 },
      { x: gx + 10, z: gz - 8 },
      { x: gx - 10, z: gz + 9 },
      { x: gx + 10, z: gz + 9 }
    ];
    const stickGeo = this._trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 2.4, 6));
    const bladeGeo = this._trackGeo(new THREE.BoxGeometry(0.95, 0.24, 0.04));
    const stickMat = this._mat(0xdba159, 0.85);

    for (let i = 0; i < pinSpots.length; i++) {
      const sp = pinSpots[i];
      const pw = new THREE.Group();
      pw.position.set(sp.x, 0, sp.z);
      const stick = new THREE.Mesh(stickGeo, stickMat);
      stick.position.y = 1.2;
      pw.add(stick);

      const rotor = new THREE.Group();
      rotor.position.set(0, 2.3, 0.1);
      const bA = new THREE.Mesh(bladeGeo, this._mat(PINWHEEL_COLORS[i % PINWHEEL_COLORS.length], 0.5));
      const bB = new THREE.Mesh(bladeGeo, this._mat(PINWHEEL_COLORS[(i + 2) % PINWHEEL_COLORS.length], 0.5));
      bB.rotation.z = Math.PI / 2;
      rotor.add(bA, bB);
      pw.add(rotor);

      this._addToScene(pw);
      this.pinwheels.push({ rotor, speed: 3.2 + (i % 3) * 0.9 });
    }

    this.addPicnicTable({ x: gx + 2, z: gz + 12, rot: -0.18 });
    this.addShepherdHook({ x: gx - 12, z: gz });
    this.addShepherdHook({ x: gx + 14, z: gz + 11 });
    this.gnomeSpots.push({ x: gx - 8, z: gz + 7 }, { x: gx + 8, z: gz - 6 });
    this.addGoldenAcorn(new THREE.Vector3(gx, 8.6, gz));
  }

  _buildParkLandmarksAndLife() {
    // 1. Warm Park Lantern Posts batched into 3 InstancedMeshes (3 draw calls total instead of 36!)
    const lanternSpots = [
      { x:   8.8, z:   8.8 },
      { x:  -8.8, z:   8.8 },
      { x:   8.8, z:  -8.8 },
      { x:  -8.8, z:  -8.8 },
      { x:  -4.2, z:  30   },
      { x:  -4.2, z: -44   },
      { x:  38,   z:   4.2 },
      { x: -36,   z:   4.2 },
      { x: -90,   z: -90   },
      { x:  90,   z: -90   },
      { x:  90,   z:  90   },
      { x: -90,   z:  90   }
    ];

    const ironMat = this._mat(0x283038, 0.5, 0.65);
    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfff3b0,
      emissive: new THREE.Color(0xffba42),
      emissiveIntensity: 0.95,
      roughness: 0.25,
      flatShading: true
    });

    const poleGeo = this._trackGeo(new THREE.CylinderGeometry(0.09, 0.14, 4.1, 7));
    const lampHeadGeo = this._trackGeo(new THREE.OctahedronGeometry(0.32, 0));
    const lampCapGeo = this._trackGeo(new THREE.ConeGeometry(0.42, 0.26, 6));

    const lCount = lanternSpots.length;
    const poleInst = new THREE.InstancedMesh(poleGeo, ironMat, lCount);
    poleInst.castShadow = true;
    const headInst = new THREE.InstancedMesh(lampHeadGeo, lanternGlowMat, lCount);
    const capInst = new THREE.InstancedMesh(lampCapGeo, ironMat, lCount);

    for (let i = 0; i < lCount; i++) {
      const s = lanternSpots[i];
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(1, 1, 1);

      this._dummy.position.set(s.x, 2.05, s.z);
      this._dummy.updateMatrix();
      poleInst.setMatrixAt(i, this._dummy.matrix);

      this._dummy.position.set(s.x, 4.25, s.z);
      this._dummy.updateMatrix();
      headInst.setMatrixAt(i, this._dummy.matrix);

      this._dummy.position.set(s.x, 4.55, s.z);
      this._dummy.updateMatrix();
      capInst.setMatrixAt(i, this._dummy.matrix);
    }

    poleInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    capInst.instanceMatrix.needsUpdate = true;
    this._addToScene(poleInst);
    this._addToScene(headInst);
    this._addToScene(capInst);

    // 2. Instanced Wildflower Blooms scattered across grassy lawns (1 draw call)
    const flowerCount = WORLD_CONFIG.wildflowerCount;
    const flowerGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.22, 0));
    const flowerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      flatShading: true
    });
    const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);

    let placed = 0;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let attempt = 0; attempt < flowerCount * 4 && placed < flowerCount; attempt++) {
      const fx = (rand() - 0.5) * (this.worldHalf * 1.88);
      const fz = (rand() - 0.5) * (this.worldHalf * 1.88);
      const r = Math.hypot(fx, fz);

      // Keep off central plaza, main cross paths, mower gravel ring, pool & skate pad
      if (r < 14.8) continue;
      if (Math.abs(fx) < 3.6 || Math.abs(fz) < 3.6) continue;
      if (r > 54.5 && r < 63.0) continue;
      if (fx > 88 && fz < -86) continue; // Pool patio
      if (fx > 88 && fz > 84) continue;  // Skate bowl concrete

      const sc = 0.65 + rand() * 0.75;
      this._dummy.position.set(fx, 0.14 * sc, fz);
      this._dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
      this._dummy.scale.set(sc * 1.15, sc * 0.62, sc * 1.15);
      this._dummy.updateMatrix();
      flowerInst.setMatrixAt(placed, this._dummy.matrix);

      this._colorScratch.setHex(FLOWER_COLORS[placed % FLOWER_COLORS.length]);
      flowerInst.setColorAt(placed, this._colorScratch);
      placed += 1;
    }

    flowerInst.count = placed;
    flowerInst.instanceMatrix.needsUpdate = true;
    if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
    this._addToScene(flowerInst);

    // 3. Ambient Flocking Park Butterflies (two-wing procedural flutter)
    const wingGeo = this._trackGeo(new THREE.BoxGeometry(0.22, 0.025, 0.16));
    const anchors = [
      { x: 0, z: 0 },
      { x: -42, z: -18 },
      { x: 28, z: 26 },
      { x: 48, z: -44 },
      { x: -24, z: 26 },
      { x: 22, z: -24 },
      { x: -104, z: 100 },
      { x: -104, z: -100 }
    ];

    for (let i = 0; i < WORLD_CONFIG.butterflyCount; i++) {
      const anchor = anchors[i % anchors.length];
      const bMat = this._mat(BUTTERFLY_COLORS[i % BUTTERFLY_COLORS.length], 0.5);

      const root = new THREE.Group();
      const wingL = new THREE.Mesh(wingGeo, bMat);
      wingL.position.x = -0.11;
      const wingR = new THREE.Mesh(wingGeo, bMat);
      wingR.position.x = 0.11;
      root.add(wingL, wingR);

      this._addToScene(root);
      this.butterflies.push({
        root,
        wingL,
        wingR,
        ax: anchor.x + (rand() - 0.5) * 14,
        az: anchor.z + (rand() - 0.5) * 14,
        baseY: 2.0 + rand() * 3.8,
        orbitR: 2.4 + rand() * 4.2,
        speed: 0.75 + rand() * 0.7,
        phase: rand() * Math.PI * 2,
        flapSpeed: 16 + rand() * 7
      });
    }

    // 4. Soft-Sprite Drifting Golden Sunlight Canopy Motes
    const pollenCount = WORLD_CONFIG.pollenCount;
    const pollenPos = new Float32Array(pollenCount * 3);
    for (let i = 0; i < pollenCount; i++) {
      pollenPos[i * 3]     = (rand() - 0.5) * (this.worldHalf * 1.85);
      pollenPos[i * 3 + 1] = 2.0 + rand() * 20.0;
      pollenPos[i * 3 + 2] = (rand() - 0.5) * (this.worldHalf * 1.85);
    }
    const pollenGeo = new THREE.BufferGeometry();
    pollenGeo.setAttribute('position', new THREE.BufferAttribute(pollenPos, 3));
    const pollenMat = new THREE.PointsMaterial({
      color: 0xfff6b8,
      map: this._softDotTex,
      size: 0.55,
      transparent: true,
      opacity: 0.72,
      alphaTest: 0.05,
      depthWrite: false
    });
    this.pollenPoints = new THREE.Points(pollenGeo, pollenMat);
    this.pollenPoints.frustumCulled = false;
    this._addToScene(this.pollenPoints);
  }

  _buildFloorAndMidAcorns() {
    const spots = [
      new THREE.Vector3(0, 7.5, 0),
      new THREE.Vector3(0, 11.2, 0),
      ...this.bouncers.slice(1).flatMap((b) => [
        new THREE.Vector3(b.x, b.canopyY + 4.5, b.z),
        new THREE.Vector3(b.x, b.canopyY + 8.5, b.z)
      ]),
      new THREE.Vector3(-42, 10.7, -18), // Cleanly above Gazebo finial cap (9.9)
      new THREE.Vector3(48, 9.7, -44),   // Cleanly above Garden Shed weathervane (9.05)
      new THREE.Vector3(0, 3.8, 12),
      new THREE.Vector3(-30, 3.8, -18),
      new THREE.Vector3(48, 4.0, -33)
    ];

    for (const p of spots) {
      this.addGoldenAcorn(p);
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

    // Clear active transient FX cleanly on fresh runs
    this._activeParticleCount = 0;
    this.particleMesh.count = 0;
    for (let i = 0; i < this.shockwaves.length; i++) {
      this.shockwaves[i].active = false;
      this.shockwaves[i].mesh.visible = false;
    }
  }

  collectAcorns(pos, radius = 1.65) {
    let picked = 0;
    const rSq = radius * radius;
    for (let i = 0; i < this.acorns.length; i++) {
      const a = this.acorns[i];
      if (a.collected) continue;
      if (a.mesh.position.distanceToSquared(pos) <= rSq) {
        a.collected = true;
        a.mesh.visible = false;
        this.collectedAcorns += 1;
        picked += 1;
        this.spawnParticles(a.mesh.position, 10, 0xffe066, 6.0, 0.45, 0.9);
      }
    }
    return picked;
  }

  spawnParticles(pos, count, color, speed = 4.5, life = 0.45, scale = 1.0) {
    const colorHex = color instanceof THREE.Color ? color.getHex() : (Number(color) || 0xffffff);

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
    }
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
    this._allocShockwave(pos, 0xfff35c, 0.0, 0.58, 20, 1.0);
    this._allocShockwave(pos, 0xff6b35, 0.06, 0.58, 16, 0.78);
  }

  triggerBouncerSquish(bouncer) {
    bouncer.squishVel = -11.0;
    this._vecScratch.set(bouncer.x, bouncer.canopyY + 0.35, bouncer.z);
    this.spawnParticles(this._vecScratch, 12, 0xffe066, 7.5, 0.55, 1.2);
  }

  update(dt) {
    this.time += dt;
    const ambDt = dt * this.ambientSpeedScale;

    // 1. Drifting instanced clouds (1 draw call!)
    if (this.clouds.length > 0 && this._cloudInst) {
      const cloudLimit = this.worldHalf + 24;
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        c.x += c.speed * ambDt;
        c.y = c.baseY + Math.sin(this.time * 0.45 + c.phase) * 0.55;
        if (c.x > cloudLimit) c.x = -cloudLimit;
      }
      this._syncCloudInstances();
    }

    // 2. Fountain ripples, arching droplets & NE Pool Oasis ripples + gentle floatie bob
    for (let i = 0; i < this.fountainRings.length; i++) {
      const r = this.fountainRings[i];
      const p = ((this.time * 1.1 + r.phase) % 2) / 2;
      const sc = 0.5 + p * 1.4;
      r.mesh.scale.set(sc, sc, 1);
      r.mesh.material.opacity = (1 - p) * 0.72;
    }

    for (let i = 0; i < this.poolRings.length; i++) {
      const r = this.poolRings[i];
      const p = ((this.time * 0.75 + r.phase) % 2) / 2;
      const sc = 0.75 + p * 1.05;
      r.mesh.scale.set(sc, sc, 1);
      r.mesh.material.opacity = (1 - p) * 0.55;
    }

    if (this.poolFloatie) {
      const bob = Math.sin(this.time * 2.2) * 0.08;
      this.poolFloatie.bounceGroup.position.y = this.poolFloatie.baseY + bob;
      this.poolFloatie.canopyY = this.poolFloatie.baseY + 0.42 + bob;
    }

    for (let i = 0; i < this.fountainDroplets.length; i++) {
      const d = this.fountainDroplets[i];
      const t = (this.time * 0.95 + d.phase) % 1;
      const r = 0.25 + t * d.spread;
      const arcY = 5.4 + 2.3 * t - 6.6 * t * t;
      d.mesh.position.set(Math.cos(d.angle) * r, Math.max(1.15, arcY), Math.sin(d.angle) * r);
      const sc = Math.sin(t * Math.PI) * 1.1;
      d.mesh.scale.setScalar(Math.max(0.01, sc));
    }

    // 3. Garden Shed weathervane, Treehouse porch lantern & Greenhouse pinwheels
    if (this.weathervane) {
      this.weathervane.rotation.y = Math.sin(this.time * 0.6) * 0.85 + Math.sin(this.time * 1.9) * 0.2;
    }
    if (this.treehouseLantern) {
      this.treehouseLantern.rotation.z = Math.sin(this.time * 2.1) * 0.14;
      this.treehouseLantern.rotation.x = Math.cos(this.time * 1.7) * 0.08;
    }
    for (let i = 0; i < this.pinwheels.length; i++) {
      this.pinwheels[i].rotor.rotation.z -= this.pinwheels[i].speed * ambDt;
    }

    // 4. Flocking park butterflies
    for (let i = 0; i < this.butterflies.length; i++) {
      const b = this.butterflies[i];
      const t = this.time * b.speed * this.ambientSpeedScale + b.phase;
      const nx = b.ax + Math.cos(t) * b.orbitR;
      const nz = b.az + Math.sin(t * 1.5) * b.orbitR * 0.75;
      const ny = b.baseY + Math.sin(t * 2.2) * 0.65;

      const vx = -Math.sin(t) * b.orbitR * b.speed;
      const vz = Math.cos(t * 1.5) * 1.5 * b.orbitR * 0.75 * b.speed;
      b.root.position.set(nx, ny, nz);
      b.root.rotation.y = Math.atan2(vx, vz);

      const flap = Math.sin(this.time * b.flapSpeed + b.phase) * 0.95;
      b.wingL.rotation.z = flap;
      b.wingR.rotation.z = -flap;
    }

    // 5. Drifting golden canopy pollen motes
    if (this.pollenPoints) {
      const attr = this.pollenPoints.geometry.attributes.position;
      const arr = attr.array;
      const limit = this.worldHalf * 0.94;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += Math.sin(this.time * 0.7 + i) * 0.45 * ambDt;
        if (arr[i] > limit) arr[i] = -limit;
        else if (arr[i] < -limit) arr[i] = limit;

        arr[i + 1] += 0.28 * ambDt;
        if (arr[i + 1] > 22.0) arr[i + 1] = 2.0;
      }
      attr.needsUpdate = true;
    }

    // 6. Spinning Golden Acorns
    for (let i = 0; i < this.acorns.length; i++) {
      const a = this.acorns[i];
      if (a.collected) continue;
      a.mesh.rotation.y += 2.2 * dt;
      a.mesh.position.y = a.baseY + Math.sin(this.time * 3.0 + a.phase) * 0.24;
    }

    // 7. Bouncer squish springs
    for (let i = 0; i < this.bouncers.length; i++) {
      const b = this.bouncers[i];
      const acc = -140 * b.squish - 9.5 * b.squishVel;
      b.squishVel += acc * dt;
      b.squish = THREE.MathUtils.clamp(b.squish + b.squishVel * dt, -0.75, 0.75);
      const sy = Math.max(0.55, 1 + b.squish * 0.5);
      const sxz = 1 - b.squish * 0.28;
      b.bounceGroup.scale.set(sxz, sy, sxz);
    }

    // 8. Pooled InstancedMesh particles (swap-remove, zero allocations)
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

      this._colorScratch.setHex(p.colorHex);
      this.particleMesh.setColorAt(i, this._colorScratch);
    }

    this.particleMesh.count = this._activeParticleCount;
    if (this._activeParticleCount > 0 || prevActive > 0) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // 9. Pooled shockwave rings
    for (let i = 0; i < this.shockwaves.length; i++) {
      const s = this.shockwaves[i];
      if (!s.active) continue;

      s.age += dt;
      if (s.age < 0) {
        s.mesh.visible = false;
        continue;
      }
      if (s.age >= s.maxAge) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }

      s.mesh.visible = true;
      const t = s.age / s.maxAge;
      const sc = s.baseScale * (1 + t * s.speed);
      s.mesh.scale.set(sc, sc, s.baseScale * (1 + t * 2.5));
      s.mat.opacity = (1 - t) * 0.92;
    }

    // 10. Custom registered expansion updaters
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
            if (m && !(m.userData && m.userData.sharedStyleAsset)) {
              mats.add(m);
            }
          }
        }
      });
    }

    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (let i = 0; i < this._sharedTextures.length; i++) {
      this._sharedTextures[i].dispose();
    }

    this._rootObjects.length = 0;
    this._sharedGeos.length = 0;
    this._sharedTextures.length = 0;
    this._matCache.clear();
    this._customUpdaters.length = 0;
    this._queuedTreeRoots.length = 0;

    this.trees.length = 0;
    this.fences.length = 0;
    this.ramps.length = 0;
    this.bouncers.length = 0;
    this.boxes.length = 0;
    this.decks.length = 0;
    this.picnicTables.length = 0;
    this.feederHooks.length = 0;
    this.gnomeSpots.length = 0;
    this.acorns.length = 0;
    this.clouds.length = 0;
    this.fountainRings.length = 0;
    this.fountainDroplets.length = 0;
    this.pinwheels.length = 0;
    this.butterflies.length = 0;
    this.poolRings.length = 0;
    this.particles.length = 0;
    this.shockwaves.length = 0;

    this._tableGeos = null;
    this._trampLegGeo = null;
    this._hookGeos = null;
    this._unitTrunkGeo = null;
    this._unitCone8 = null;
    this._unitDodeca1 = null;
    this._unitBox1 = null;
    this._rootGeo = null;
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
    this.poolFloatie = null;
    this.treehouseLantern = null;
    this.weathervane = null;
    this.pollenPoints = null;
  }
}
