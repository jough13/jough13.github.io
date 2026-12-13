import * as THREE from 'three';

const WORLD_CONFIG = {
  worldHalf: 98, // 200x200 suburban park enclosed by white picket fences
  maxParticles: 320,
  shockwavePoolSize: 16,
  wildflowerCount: 220,
  butterflyCount: 18,
  pollenCount: 70,
  fountainDropletCount: 14
};

const FLOWER_COLORS = [0xfff35c, 0xff6b9d, 0x7ee8fa, 0xffffff, 0xc77dff, 0xff924c];
const BUTTERFLY_COLORS = [0xffe066, 0x7ee8fa, 0xff758f, 0xc77dff, 0xffba42];

export class CanopyWorld {
  constructor(scene) {
    this.scene = scene;
    this.worldHalf = WORLD_CONFIG.worldHalf;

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
    this.clouds = [];
    this.fountainRings = [];
    this.fountainDroplets = [];
    this.butterflies = [];
    this.weathervane = null;
    this.pollenPoints = null;

    this.time = 0;
    this._rootObjects = [];
    this._matCache = new Map();

    // Shared scratch math objects (zero per-frame allocations)
    this._dummy = new THREE.Object3D();
    this._colorScratch = new THREE.Color();
    this._vecScratch = new THREE.Vector3();

    // Shared Golden Acorn geometries & materials
    this._acornNutGeo = new THREE.DodecahedronGeometry(0.36, 0);
    this._acornCapGeo = new THREE.ConeGeometry(0.4, 0.3, 7);
    this._acornStemGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.2, 5);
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
    this.particleGeo = new THREE.DodecahedronGeometry(0.14, 0);
    this._initParticlePool();

    // Pre-allocated shockwave ring pool
    this._shockwaveGeo = new THREE.TorusGeometry(0.65, 0.095, 6, 22);
    this._initShockwavePool();

    this._buildTerrainAndPicketPerimeter();
    this._buildFountain();
    this._buildPicnicArea();
    this._buildGardenShedAndGazebo();
    this._buildBackyardDecks();
    this._buildBouncers();
    this._buildWallRunFencesAndRamps();
    this._buildShepherdHooks();
    this._buildGiantTrees();
    this._buildParkLandmarksAndLife();
    this._buildFloorAndMidAcorns();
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

  _addBox(x, y, z, hx, hy, hz, yaw = 0) {
    this.boxes.push({
      x,
      y,
      z,
      hx,
      hy,
      hz,
      yaw,
      cos: Math.cos(yaw),
      sin: Math.sin(yaw)
    });
  }

  _buildTerrainAndPicketPerimeter() {
    this.scene.background = new THREE.Color(0x76ceff);
    this.scene.fog = new THREE.FogExp2(0xa4e0ff, 0.0026);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 260),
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

    const walkNS = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.04, 185), pathMat);
    walkNS.position.y = 0.015;
    walkNS.receiveShadow = true;
    this._addToScene(walkNS);

    const walkEW = new THREE.Mesh(new THREE.BoxGeometry(185, 0.04, 5.5), pathMat);
    walkEW.position.y = 0.015;
    walkEW.receiveShadow = true;
    this._addToScene(walkEW);

    const outerLoop = new THREE.Mesh(new THREE.RingGeometry(56, 61.5, 48), pathMat);
    outerLoop.rotation.x = -Math.PI / 2;
    outerLoop.position.y = 0.025;
    outerLoop.receiveShadow = true;
    this._addToScene(outerLoop);

    const patchGeo = new THREE.CylinderGeometry(5.5, 6.2, 0.03, 7);
    const patchInst = new THREE.InstancedMesh(patchGeo, grassPatchMat, 24);
    patchInst.receiveShadow = true;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const dist = 24 + (i % 4) * 18;
      this._dummy.position.set(Math.cos(a) * dist, 0.01, Math.sin(a) * dist);
      this._dummy.rotation.set(0, a, 0);
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      patchInst.setMatrixAt(i, this._dummy.matrix);
    }
    patchInst.instanceMatrix.needsUpdate = true;
    this._addToScene(patchInst);

    const picketMat = this._mat(0xf7f7f2, 0.78);
    const railMat = this._mat(0xe8e8e0, 0.8);
    const H = this.worldHalf;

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
      const picketGeo = new THREE.BoxGeometry(isZ ? 0.42 : 0.12, 2.1, isZ ? 0.12 : 0.42);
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

    const houseColors = [0xf2d0a9, 0xd4e4f7, 0xf7d6e0, 0xd8f3dc, 0xfff1c9];
    const roofColors = [0x6e473b, 0x4a5759, 0x8d4a3a, 0x3d5a80];
    const hedgeMat = this._mat(0x3a9d3f, 0.92);
    const windowGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffe8a3,
      emissive: new THREE.Color(0xffba42),
      emissiveIntensity: 0.35,
      roughness: 0.4,
      flatShading: true
    });

    const houseBodyGeo = new THREE.BoxGeometry(16, 9, 12);
    const houseRoofGeo = new THREE.ConeGeometry(12.5, 5.5, 4);
    const houseWinGeo = new THREE.BoxGeometry(2.4, 2.2, 0.25);
    const hedgeGeo = new THREE.DodecahedronGeometry(3.5, 0);

    for (let i = 0; i < 16; i++) {
      const side = Math.floor(i / 4);
      const t = ((i % 4) - 1.5) * 46;
      let hx = 0;
      let hz = 0;
      let rot = 0;
      if (side === 0) { hx = t; hz = -114; rot = 0; }
      else if (side === 1) { hx = t; hz = 114; rot = Math.PI; }
      else if (side === 2) { hx = -114; hz = t; rot = Math.PI / 2; }
      else { hx = 114; hz = t; rot = -Math.PI / 2; }

      const house = new THREE.Group();
      house.position.set(hx, 0, hz);
      house.rotation.y = rot;

      const body = new THREE.Mesh(
        houseBodyGeo,
        this._mat(houseColors[i % houseColors.length], 0.88)
      );
      body.position.y = 4.5;
      house.add(body);

      const roof = new THREE.Mesh(
        houseRoofGeo,
        this._mat(roofColors[i % roofColors.length], 0.85)
      );
      roof.position.y = 11.75;
      roof.rotation.y = Math.PI / 4;
      house.add(roof);

      for (const wx of [-4.2, 4.2]) {
        const win = new THREE.Mesh(houseWinGeo, windowGlowMat);
        win.position.set(wx, 5.2, 6.08);
        house.add(win);
      }

      this._addToScene(house);

      const hedge = new THREE.Mesh(hedgeGeo, hedgeMat);
      hedge.position.set(hx * 0.9, 2.0, hz * 0.9);
      hedge.scale.set(1.5, 0.9, 1.5);
      this._addToScene(hedge);
    }

    const cloudMat = this._mat(0xffffff, 1.0);
    const puffGeoA = new THREE.DodecahedronGeometry(3.4, 0);
    const puffGeoB = new THREE.DodecahedronGeometry(4.9, 0);

    for (let i = 0; i < 16; i++) {
      const group = new THREE.Group();
      for (let j = 0; j < 4; j++) {
        const puff = new THREE.Mesh(j === 1 ? puffGeoB : puffGeoA, cloudMat);
        puff.position.set((j - 1.5) * 2.8, (j % 2) * 1.0, (j % 2) * 1.1);
        puff.scale.set(1.3, 0.72, 1.0);
        group.add(puff);
      }
      group.position.set((Math.random() - 0.5) * 210, 44 + Math.random() * 18, (Math.random() - 0.5) * 210);
      this._addToScene(group);
      this.clouds.push({
        mesh: group,
        speed: 0.7 + Math.random() * 0.9,
        baseY: group.position.y,
        phase: Math.random() * Math.PI * 2
      });
    }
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

    // Animated arching fountain water droplets
    const dropGeo = new THREE.DodecahedronGeometry(0.14, 0);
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
    this._addBox(0, 0.55, 0, 4.9, 0.55, 4.9, 0);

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

  _buildPicnicArea() {
    const tableConfigs = [
      { x: 24, z: 22, rot: 0.15 },
      { x: 34, z: 18, rot: -0.2 },
      { x: 28, z: 34, rot: 0.45 },
      { x: 40, z: 30, rot: -0.1 },
      { x: -24, z: 26, rot: 0.25 },
      { x: -34, z: 18, rot: -0.3 }
    ];

    const woodMat = this._mat(0xc48245, 0.88);
    const legMat = this._mat(0x8c5628, 0.92);
    const topGeo = new THREE.BoxGeometry(3.8, 0.2, 1.9);
    const benchGeo = new THREE.BoxGeometry(3.6, 0.16, 0.55);
    const legGeo = new THREE.BoxGeometry(0.18, 1.25, 0.18);

    for (const cfg of tableConfigs) {
      const g = new THREE.Group();
      g.position.set(cfg.x, 0, cfg.z);
      g.rotation.y = cfg.rot;

      const top = new THREE.Mesh(topGeo, woodMat);
      top.position.y = 1.15;
      top.castShadow = true;
      top.receiveShadow = true;
      g.add(top);

      for (const bz of [-1.45, 1.45]) {
        const bench = new THREE.Mesh(benchGeo, woodMat);
        bench.position.set(0, 0.62, bz);
        bench.castShadow = true;
        bench.receiveShadow = true;
        g.add(bench);
      }

      for (const lx of [-1.35, 1.35]) {
        const legA = new THREE.Mesh(legGeo, legMat);
        legA.position.set(lx, 0.58, -0.65);
        legA.rotation.x = 0.22;
        legA.castShadow = true;
        g.add(legA);

        const legB = new THREE.Mesh(legGeo, legMat);
        legB.position.set(lx, 0.58, 0.65);
        legB.rotation.x = -0.22;
        legB.castShadow = true;
        g.add(legB);
      }

      this._addToScene(g);
      this._addBox(cfg.x, 0.62, cfg.z, 1.92, 0.63, 1.02, cfg.rot);
      this.picnicTables.push({ x: cfg.x, y: 1.25, z: cfg.z, rot: cfg.rot });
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

    // Warm shed side window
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
    this._addBox(shedX, 2.8, shedZ, 4.85, 2.8, 3.85, 0);
    this._addBox(shedX, 6.1, shedZ, 3.6, 0.9, 2.9, 0);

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

    const postGeo = new THREE.BoxGeometry(0.35, 4.6, 0.35);
    const bulbGeo = new THREE.DodecahedronGeometry(0.18, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const post = new THREE.Mesh(postGeo, creamMat);
      post.position.set(Math.cos(a) * 5.8, 3.3, Math.sin(a) * 5.8);
      post.castShadow = true;
      gazGroup.add(post);

      // Festive eaves lantern bulbs around the Gazebo perimeter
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
    this._addBox(gazX, 0.5, gazZ, 6.2, 0.5, 6.2, 0);
    this._addBox(gazX, 6.4, gazZ, 5.2, 0.9, 5.2, 0);
    this._addBox(gazX, 7.7, gazZ, 2.6, 0.9, 2.6, 0);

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
      { x: 52, z: 16 },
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

    for (const cfg of deckConfigs) {
      const g = new THREE.Group();
      g.position.set(cfg.x, 0, cfg.z);

      const floor = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, 0.45, cfg.d), deckWood);
      floor.position.y = cfg.h;
      floor.castShadow = true;
      floor.receiveShadow = true;
      g.add(floor);

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, cfg.h, 0.42), postWood);
          leg.position.set(sx * (cfg.w * 0.46), cfg.h * 0.5, sz * (cfg.d * 0.46));
          leg.castShadow = true;
          g.add(leg);
        }
      }

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 4.4, 7), poleSteel);
      pole.position.set(0, cfg.h + 2.2, 0);
      pole.castShadow = true;
      g.add(pole);

      const tbar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.14), poleSteel);
      tbar.position.set(0, cfg.h + 4.3, 0);
      g.add(tbar);

      this._addToScene(g);
      this._addBox(cfg.x, cfg.h * 0.5, cfg.z, cfg.w * 0.5, cfg.h * 0.5 + 0.22, cfg.d * 0.5, 0);
      this.decks.push({ x: cfg.x, y: cfg.h + 4.25, z: cfg.z, deckTopY: cfg.h + 0.22 });
    }
  }

  addBouncer(cfg) {
    const metalMat = this._mat(0xc8d2dc, 0.4, 0.6);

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
      for (let i = 0; i < segments; i++) {
        const slice = new THREE.Mesh(
          new THREE.ConeGeometry(cfg.canopyRadius, 0.95, 2, 1, false, i * sliceAngle, sliceAngle + 0.01),
          i % 2 === 0 ? matA : matB
        );
        slice.position.y = 0.25;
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

    const legGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leg = new THREE.Mesh(legGeo, metalMat);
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

  _buildWallRunFencesAndRamps() {
    const fenceConfigs = [
      { x:   0, z: -24, length: 16, height: 3.6, thickness: 0.45, yaw: 0.06 },
      { x:  28, z:  -4, length: 16, height: 3.6, thickness: 0.45, yaw: Math.PI * 0.48 },
      { x: -24, z:   4, length: 16, height: 3.6, thickness: 0.45, yaw: -Math.PI * 0.45 },
      { x:   6, z:  38, length: 15, height: 3.6, thickness: 0.45, yaw: -0.25 },
      { x: -46, z:  38, length: 15, height: 3.6, thickness: 0.45, yaw: 0.4 },
      { x:  52, z: -18, length: 15, height: 3.6, thickness: 0.45, yaw: -0.35 }
    ];

    const plankMat = this._mat(0xc98a4b, 0.88);
    const postMat = this._mat(0x8c592c, 0.92);

    for (const cfg of fenceConfigs) {
      const group = new THREE.Group();
      group.position.set(cfg.x, 0, cfg.z);
      group.rotation.y = cfg.yaw;

      const mainBody = new THREE.Mesh(new THREE.BoxGeometry(cfg.thickness, cfg.height, cfg.length), plankMat);
      mainBody.position.y = cfg.height * 0.5;
      mainBody.castShadow = true;
      mainBody.receiveShadow = true;
      group.add(mainBody);

      const visionMat = this._mat(0xff6b35, 0.7, 0.02, 0xff5a00);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(cfg.thickness + 0.05, 0.42, cfg.length - 0.3), visionMat);
      stripe.position.y = cfg.height * 0.62;
      group.add(stripe);

      const postCount = Math.max(3, Math.round(cfg.length / 2.8) + 1);
      const postGeo = new THREE.BoxGeometry(cfg.thickness + 0.14, cfg.height + 0.25, 0.28);
      for (let i = 0; i < postCount; i++) {
        const zOff = -cfg.length * 0.5 + (i / (postCount - 1)) * cfg.length;
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(0, (cfg.height + 0.25) * 0.5, zOff);
        post.castShadow = true;
        group.add(post);
      }

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(cfg.thickness + 0.18, 0.22, cfg.length + 0.2), postMat);
      topRail.position.y = cfg.height + 0.08;
      topRail.castShadow = true;
      group.add(topRail);

      this._addToScene(group);

      const cos = Math.cos(cfg.yaw);
      const sin = Math.sin(cfg.yaw);
      this.fences.push({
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
      });
    }

    const rampConfigs = [
      { x:   0, z:  16, width: 4.4, length: 6.8, height: 2.4, yaw: Math.PI },
      { x: -30, z: -18, width: 4.2, length: 6.8, height: 2.6, yaw: -Math.PI * 0.5 },
      { x:  48, z: -33, width: 4.2, length: 7.0, height: 2.7, yaw: Math.PI },
      { x: -56, z:  16, width: 4.0, length: 6.5, height: 2.5, yaw: -Math.PI * 0.5 },
      { x:  55, z:   6, width: 4.0, length: 6.5, height: 2.5, yaw: Math.PI * 0.5 },
      { x:  14, z: -38, width: 4.2, length: 6.8, height: 2.6, yaw: 0.35 },
      // Extra parkour flow kickers in open zones (clear of mower loop & walkways)
      { x: -16, z: -42, width: 4.0, length: 6.5, height: 2.5, yaw: -0.45 },
      { x:  15, z:  42, width: 4.0, length: 6.5, height: 2.5, yaw: 0.35 }
    ];

    for (const cfg of rampConfigs) {
      this.addRamp(cfg);
    }
  }

  _buildShepherdHooks() {
    const hookSpots = [
      { x: -18, z: -8 },
      { x:  18, z:  8 },
      { x: -34, z: -32 },
      { x:  36, z: -26 },
      { x:  38, z:  46 },
      { x: -38, z:  46 }
    ];

    const ironMat = this._mat(0x2b323a, 0.55, 0.65);
    const staffGeo = new THREE.CylinderGeometry(0.06, 0.07, 4.6, 6);
    const arcGeo = new THREE.TorusGeometry(0.55, 0.06, 5, 10, Math.PI);

    for (const h of hookSpots) {
      const g = new THREE.Group();
      g.position.set(h.x, 0, h.z);

      const staff = new THREE.Mesh(staffGeo, ironMat);
      staff.position.y = 2.3;
      staff.castShadow = true;
      g.add(staff);

      const arc = new THREE.Mesh(arcGeo, ironMat);
      arc.position.set(0.55, 4.6, 0);
      g.add(arc);

      this._addToScene(g);
      this.feederHooks.push({ x: h.x + 1.1, y: 4.1, z: h.z });
    }
  }

  _buildGiantTrees() {
    // Preserve exact indices 0..17 for SplineNetwork branches, DramaDirector Duchess perch (trees[2]), & ChaosProps acorns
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
      { type: 'oak',  x:   4, z: -56, radius: 1.25, height: 19.0, canopyRadius: 6.0, leafColor: 0x62cc49 }
    ];

    const oakBark = this._mat(0x7c5032, 0.95);
    const pineBark = this._mat(0x633b24, 0.95);
    const rootMat = this._mat(0x694228, 0.95);
    const rootGeo = new THREE.ConeGeometry(0.5, 1.8, 5);

    for (const cfg of treeConfigs) {
      const group = new THREE.Group();
      group.position.set(cfg.x, 0, cfg.z);

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(cfg.radius * 0.82, cfg.radius * 1.15, cfg.height, 9),
        cfg.type === 'pine' ? pineBark : oakBark
      );
      trunk.position.y = cfg.height * 0.5;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      group.add(trunk);

      for (let r = 0; r < 5; r++) {
        const ang = (r / 5) * Math.PI * 2;
        const root = new THREE.Mesh(rootGeo, rootMat);
        root.position.set(Math.cos(ang) * cfg.radius * 0.95, 0.5, Math.sin(ang) * cfg.radius * 0.95);
        root.rotation.z = -Math.cos(ang) * 0.65;
        root.rotation.x = Math.sin(ang) * 0.65;
        root.castShadow = true;
        group.add(root);
      }

      let canopyTopY;
      if (cfg.type === 'pine') {
        const pineMatA = this._mat(cfg.leafColor, 0.88);
        const pineMatB = this._mat(new THREE.Color(cfg.leafColor).offsetHSL(0.01, 0.04, 0.06), 0.88);
        for (let tier = 0; tier < 4; tier++) {
          const tFrac = tier / 3;
          const coneR = cfg.canopyRadius * (1.0 - tFrac * 0.52);
          const coneH = 5.4 - tFrac * 1.2;
          const cone = new THREE.Mesh(new THREE.ConeGeometry(coneR, coneH, 8), tier % 2 === 0 ? pineMatA : pineMatB);
          cone.position.y = cfg.height * 0.45 + tier * 3.6;
          cone.castShadow = true;
          cone.receiveShadow = true;
          group.add(cone);
        }
        canopyTopY = cfg.height + 1.2;
      } else {
        const leafMatA = this._mat(cfg.leafColor, 0.86);
        const leafMatB = this._mat(new THREE.Color(cfg.leafColor).offsetHSL(0.02, 0.04, 0.08), 0.86);

        const lower = new THREE.Mesh(new THREE.DodecahedronGeometry(cfg.canopyRadius, 1), leafMatA);
        lower.position.y = cfg.height - 0.5;
        lower.scale.set(1.12, 0.52, 1.12);
        lower.castShadow = true;
        lower.receiveShadow = true;
        group.add(lower);

        const upper = new THREE.Mesh(new THREE.DodecahedronGeometry(cfg.canopyRadius * 0.78, 1), leafMatB);
        upper.position.y = cfg.height + 2.0;
        upper.scale.set(1.02, 0.55, 1.02);
        upper.castShadow = true;
        upper.receiveShadow = true;
        group.add(upper);

        canopyTopY = cfg.height + cfg.canopyRadius * 0.78 * 0.55 + 1.5;
      }

      this._addToScene(group);
      this.trees.push({
        type: cfg.type,
        x: cfg.x,
        z: cfg.z,
        radius: cfg.radius,
        height: cfg.height,
        canopyY: canopyTopY,
        canopyRadius: cfg.canopyRadius * 0.84
      });
    }
  }

  _buildParkLandmarksAndLife() {
    // 1. Warm Park Lantern Posts framing the Central Plaza & Walkways
    const lanternSpots = [
      { x:  8.8, z:  8.8 },
      { x: -8.8, z:  8.8 },
      { x:  8.8, z: -8.8 },
      { x: -8.8, z: -8.8 },
      { x: -4.2, z:  30  },
      { x: -4.2, z: -44  },
      { x:  38,  z:  4.2 },
      { x: -36,  z:  4.2 }
    ];

    const ironMat = this._mat(0x283038, 0.5, 0.65);
    const lanternGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfff3b0,
      emissive: new THREE.Color(0xffba42),
      emissiveIntensity: 0.95,
      roughness: 0.25,
      flatShading: true
    });

    const poleGeo = new THREE.CylinderGeometry(0.09, 0.14, 4.1, 7);
    const lampHeadGeo = new THREE.OctahedronGeometry(0.32, 0);
    const lampCapGeo = new THREE.ConeGeometry(0.42, 0.26, 6);

    for (const s of lanternSpots) {
      const g = new THREE.Group();
      g.position.set(s.x, 0, s.z);

      const post = new THREE.Mesh(poleGeo, ironMat);
      post.position.y = 2.05;
      post.castShadow = true;
      g.add(post);

      const glow = new THREE.Mesh(lampHeadGeo, lanternGlowMat);
      glow.position.y = 4.25;
      g.add(glow);

      const cap = new THREE.Mesh(lampCapGeo, ironMat);
      cap.position.y = 4.55;
      g.add(cap);

      this._addToScene(g);
    }

    // 2. Instanced Wildflower Blooms scattered across grassy lawns (1 draw call)
    const flowerCount = WORLD_CONFIG.wildflowerCount;
    const flowerGeo = new THREE.DodecahedronGeometry(0.22, 0);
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
      const fx = (rand() - 0.5) * (this.worldHalf * 1.85);
      const fz = (rand() - 0.5) * (this.worldHalf * 1.85);
      const r = Math.hypot(fx, fz);

      // Keep off central plaza, main cross paths, and outer gravel mower ring
      if (r < 14.8) continue;
      if (Math.abs(fx) < 3.6 || Math.abs(fz) < 3.6) continue;
      if (r > 54.5 && r < 63.0) continue;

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
    const wingGeo = new THREE.BoxGeometry(0.22, 0.025, 0.16);
    const anchors = [
      { x: 0, z: 0 },
      { x: -42, z: -18 },
      { x: 28, z: 26 },
      { x: 48, z: -44 },
      { x: -24, z: 26 },
      { x: 22, z: -24 }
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

    // 4. Drifting Golden Sunlight Canopy Motes
    const pollenCount = WORLD_CONFIG.pollenCount;
    const pollenPos = new Float32Array(pollenCount * 3);
    for (let i = 0; i < pollenCount; i++) {
      pollenPos[i * 3]     = (rand() - 0.5) * 150;
      pollenPos[i * 3 + 1] = 2.0 + rand() * 19.0;
      pollenPos[i * 3 + 2] = (rand() - 0.5) * 150;
    }
    const pollenGeo = new THREE.BufferGeometry();
    pollenGeo.setAttribute('position', new THREE.BufferAttribute(pollenPos, 3));
    const pollenMat = new THREE.PointsMaterial({
      color: 0xfff6b8,
      size: 0.24,
      transparent: true,
      opacity: 0.55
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
      new THREE.Vector3(-42, 9.6, -18),
      new THREE.Vector3(48, 8.2, -44),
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

    // 1. Drifting clouds
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.mesh.position.x += c.speed * dt;
      c.mesh.position.y = c.baseY + Math.sin(this.time * 0.45 + c.phase) * 0.55;
      if (c.mesh.position.x > 115) c.mesh.position.x = -115;
    }

    // 2. Fountain ripples & arching water droplets
    for (let i = 0; i < this.fountainRings.length; i++) {
      const r = this.fountainRings[i];
      const p = ((this.time * 1.1 + r.phase) % 2) / 2;
      const sc = 0.5 + p * 1.4;
      r.mesh.scale.set(sc, sc, 1);
      r.mesh.material.opacity = (1 - p) * 0.72;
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

    // 3. Garden Shed weathervane breeze spin
    if (this.weathervane) {
      this.weathervane.rotation.y = Math.sin(this.time * 0.6) * 0.85 + Math.sin(this.time * 1.9) * 0.2;
    }

    // 4. Flocking park butterflies
    for (let i = 0; i < this.butterflies.length; i++) {
      const b = this.butterflies[i];
      const t = this.time * b.speed + b.phase;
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
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += Math.sin(this.time * 0.7 + i) * 0.45 * dt;
        arr[i + 1] += 0.28 * dt;
        if (arr[i + 1] > 21.0) arr[i + 1] = 2.0;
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
  }

  dispose() {
    for (let i = 0; i < this._rootObjects.length; i++) {
      const obj = this._rootObjects[i];
      this.scene.remove(obj);
      obj.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) {
            for (let j = 0; j < child.material.length; j++) child.material[j].dispose();
          } else {
            child.material.dispose();
          }
        }
      });
    }
    this._rootObjects.length = 0;
    this._matCache.clear();
  }
}
