import * as THREE from 'three';

export class CanopyWorld {
  constructor(scene) {
    this.scene = scene;
    this.worldHalf = 98; // 200x200 suburban park enclosed by white picket fences

    this.trees = [];          // 18 giant oak & pine trees
    this.fences = [];         // Wall-run wooden parkour fences
    this.ramps = [];          // Sloped launch ramps
    this.bouncers = [];       // Trampolines, patio umbrellas, and fountain water jet
    this.boxes = [];          // Solid OBB platforms: picnic tables, shed, gazebo, decks, fountain
    this.decks = [];          // Deck anchors for mid-layer clotheslines
    this.picnicTables = [];   // Spawn points for picnic chaos props
    this.feederHooks = [];    // Shepherd's hooks holding hanging bird feeders
    this.gnomeSpots = [];     // Yard spots for lawn gnomes

    this.acorns = [];
    this.collectedAcorns = 0;
    this.clouds = [];
    this.fountainRings = [];
    this.particles = [];
    this.maxParticles = 260;
    this.particleMaterials = new Map(); // Cached shared materials by hex color (prevents WebGL leaks!)
    this.shockwaves = [];
    this.particleGeo = new THREE.DodecahedronGeometry(0.14, 0);
    this.time = 0;

    this._buildTerrainAndPicketPerimeter();
    this._buildFountain();
    this._buildPicnicArea();
    this._buildGardenShedAndGazebo();
    this._buildBackyardDecks();
    this._buildBouncers();
    this._buildWallRunFencesAndRamps();
    this._buildShepherdHooks();
    this._buildGiantTrees();
    this._buildFloorAndMidAcorns();
  }

  _mat(color, roughness = 0.86, metalness = 0.02, emissiveColor = null) {
    const opts = { color, roughness, metalness, flatShading: true };
    if (emissiveColor !== null) {
      opts.emissive = new THREE.Color(emissiveColor);
      opts.emissiveIntensity = 0;
    }
    return new THREE.MeshStandardMaterial(opts);
  }

  _getParticleMat(color) {
    let mat = this.particleMaterials.get(color);
    if (!mat) {
      mat = this._mat(color, 0.9);
      this.particleMaterials.set(color, mat);
    }
    return mat;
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
    this.scene.add(ground);

    const pathMat = this._mat(0xe0c48e, 0.95);
    const grassPatchMat = this._mat(0x76d95b, 0.95);

    const centralPlaza = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 14, 0.06, 20), pathMat);
    centralPlaza.position.y = 0.02;
    centralPlaza.receiveShadow = true;
    this.scene.add(centralPlaza);

    const walkNS = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.04, 185), pathMat);
    walkNS.position.y = 0.015;
    walkNS.receiveShadow = true;
    this.scene.add(walkNS);

    const walkEW = new THREE.Mesh(new THREE.BoxGeometry(185, 0.04, 5.5), pathMat);
    walkEW.position.y = 0.015;
    walkEW.receiveShadow = true;
    this.scene.add(walkEW);

    const outerLoop = new THREE.Mesh(new THREE.RingGeometry(56, 61.5, 48), pathMat);
    outerLoop.rotation.x = -Math.PI / 2;
    outerLoop.position.y = 0.025;
    outerLoop.receiveShadow = true;
    this.scene.add(outerLoop);

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const dist = 24 + (i % 4) * 18;
      const patch = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.2, 0.03, 7), grassPatchMat);
      patch.position.set(Math.cos(a) * dist, 0.01, Math.sin(a) * dist);
      patch.receiveShadow = true;
      this.scene.add(patch);
    }

    // White Suburban Picket Fence enclosing the entire 200x200 yard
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
        this.scene.add(rail);
      }

      const step = 1.6;
      const count = Math.floor(railLen / step);
      const picketGeo = new THREE.BoxGeometry(isZ ? 0.42 : 0.12, 2.1, isZ ? 0.12 : 0.42);
      const inst = new THREE.InstancedMesh(picketGeo, picketMat, count);
      inst.castShadow = true;
      inst.receiveShadow = true;
      const dummy = new THREE.Object3D();
      for (let i = 0; i < count; i++) {
        const offset = -H + i * step + 0.8;
        dummy.position.set(isZ ? offset : sign * H, 1.05, isZ ? sign * H : offset);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      this.scene.add(inst);
    };

    buildSide(true, -1);
    buildSide(true, 1);
    buildSide(false, -1);
    buildSide(false, 1);

    // Stylized suburban houses & hedges outside the picket fence
    const houseColors = [0xf2d0a9, 0xd4e4f7, 0xf7d6e0, 0xd8f3dc, 0xfff1c9];
    const roofColors = [0x6e473b, 0x4a5759, 0x8d4a3a, 0x3d5a80];
    const hedgeMat = this._mat(0x3a9d3f, 0.92);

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
        new THREE.BoxGeometry(16, 9, 12),
        this._mat(houseColors[i % houseColors.length], 0.88)
      );
      body.position.y = 4.5;
      house.add(body);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(12.5, 5.5, 4),
        this._mat(roofColors[i % roofColors.length], 0.85)
      );
      roof.position.y = 11.75;
      roof.rotation.y = Math.PI / 4;
      house.add(roof);

      this.scene.add(house);

      const hedge = new THREE.Mesh(new THREE.DodecahedronGeometry(3.5, 0), hedgeMat);
      hedge.position.set(hx * 0.9, 2.0, hz * 0.9);
      hedge.scale.set(1.5, 0.9, 1.5);
      this.scene.add(hedge);
    }

    const cloudMat = this._mat(0xffffff, 1.0);
    for (let i = 0; i < 16; i++) {
      const group = new THREE.Group();
      for (let j = 0; j < 4; j++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4 + (j === 1 ? 1.5 : 0), 0), cloudMat);
        puff.position.set((j - 1.5) * 2.8, (j % 2) * 1.0, (j % 2) * 1.1);
        puff.scale.set(1.3, 0.72, 1.0);
        group.add(puff);
      }
      group.position.set((Math.random() - 0.5) * 210, 44 + Math.random() * 18, (Math.random() - 0.5) * 210);
      this.scene.add(group);
      this.clouds.push({ mesh: group, speed: 0.7 + Math.random() * 0.9 });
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

    this.scene.add(group);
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

    for (const cfg of tableConfigs) {
      const g = new THREE.Group();
      g.position.set(cfg.x, 0, cfg.z);
      g.rotation.y = cfg.rot;

      const top = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.2, 1.9), woodMat);
      top.position.y = 1.15;
      top.castShadow = true;
      top.receiveShadow = true;
      g.add(top);

      for (const bz of [-1.45, 1.45]) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 0.55), woodMat);
        bench.position.set(0, 0.62, bz);
        bench.castShadow = true;
        bench.receiveShadow = true;
        g.add(bench);
      }

      for (const lx of [-1.35, 1.35]) {
        const legA = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 0.18), legMat);
        legA.position.set(lx, 0.58, -0.65);
        legA.rotation.x = 0.22;
        legA.castShadow = true;
        g.add(legA);

        const legB = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 0.18), legMat);
        legB.position.set(lx, 0.58, 0.65);
        legB.rotation.x = -0.22;
        legB.castShadow = true;
        g.add(legB);
      }

      this.scene.add(g);
      // True Oriented Bounding Box (OBB) matching each picnic table's exact rotation!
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

    const roofMat = this._mat(0x4b5866, 0.82);
    const shedRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.8, 4), roofMat);
    shedRoof.position.y = 6.55;
    shedRoof.rotation.y = Math.PI / 4;
    shedRoof.scale.set(1.1, 1.0, 0.92);
    shedRoof.castShadow = true;
    shedRoof.receiveShadow = true;
    shedGroup.add(shedRoof);

    this.scene.add(shedGroup);
    this._addBox(shedX, 2.8, shedZ, 4.85, 2.8, 3.85, 0);
    this._addBox(shedX, 6.1, shedZ, 3.6, 0.9, 2.9, 0);

    const gazX = -42;
    const gazZ = -18;
    const gazGroup = new THREE.Group();
    gazGroup.position.set(gazX, 0, gazZ);

    const creamMat = this._mat(0xfff3de, 0.82);
    const shingleMat = this._mat(0x3a6ea5, 0.82);

    const deck = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.2, 1.0, 8), this._mat(0xb87b48, 0.88));
    deck.position.y = 0.5;
    deck.castShadow = true;
    deck.receiveShadow = true;
    gazGroup.add(deck);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.6, 0.35), creamMat);
      post.position.set(Math.cos(a) * 5.8, 3.3, Math.sin(a) * 5.8);
      post.castShadow = true;
      gazGroup.add(post);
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

    this.scene.add(gazGroup);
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

      this.scene.add(g);
      this._addBox(cfg.x, cfg.h * 0.5, cfg.z, cfg.w * 0.5, cfg.h * 0.5 + 0.22, cfg.d * 0.5, 0);
      this.decks.push({ x: cfg.x, y: cfg.h + 4.25, z: cfg.z, deckTopY: cfg.h + 0.22 });
    }
  }

  _buildBouncers() {
    const trampConfigs = [
      { x: -16, z:  16, r: 3.1, padColor: 0x00b4d8, bounceVel: 25.5 },
      { x:  22, z: -24, r: 3.1, padColor: 0xff6b35, bounceVel: 26.5 },
      { x: -50, z: -38, r: 3.1, padColor: 0x9b5de5, bounceVel: 26.0 },
      { x:  52, z:  42, r: 3.1, padColor: 0x00c2ba, bounceVel: 26.0 }
    ];

    const metalMat = this._mat(0xc8d2dc, 0.4, 0.6);

    for (const cfg of trampConfigs) {
      const root = new THREE.Group();
      root.position.set(cfg.x, 0, cfg.z);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6), metalMat);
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
      this.scene.add(root);

      this.bouncers.push({
        name: 'TRAMPOLINE LAUNCH',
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
      });
    }

    const umbrellaConfigs = [
      { x:  14, z:  16, canopyY: 3.1, canopyRadius: 2.8, colorA: 0xff4f5e, colorB: 0xfff8e7, bounceVel: 24.5 },
      { x: -14, z: -20, canopyY: 3.1, canopyRadius: 2.8, colorA: 0x00c2ba, colorB: 0xffe066, bounceVel: 25.0 }
    ];

    const baseMat = this._mat(0x525d69, 0.7, 0.3);
    for (const cfg of umbrellaConfigs) {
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
      this.scene.add(root);

      this.bouncers.push({
        name: 'UMBRELLA BOING',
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
      });
    }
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
      for (let i = 0; i < postCount; i++) {
        const zOff = -cfg.length * 0.5 + (i / (postCount - 1)) * cfg.length;
        const post = new THREE.Mesh(new THREE.BoxGeometry(cfg.thickness + 0.14, cfg.height + 0.25, 0.28), postMat);
        post.position.set(0, (cfg.height + 0.25) * 0.5, zOff);
        post.castShadow = true;
        group.add(post);
      }

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(cfg.thickness + 0.18, 0.22, cfg.length + 0.2), postMat);
      topRail.position.y = cfg.height + 0.08;
      topRail.castShadow = true;
      group.add(topRail);

      this.scene.add(group);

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
      { x:  14, z: -38, width: 4.2, length: 6.8, height: 2.6, yaw: 0.35 }
    ];

    const woodMat = this._mat(0xdba159, 0.85);
    const trimMat = this._mat(0xffba42, 0.78);

    for (const cfg of rampConfigs) {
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

      this.scene.add(group);

      this.ramps.push({
        x: cfg.x,
        z: cfg.z,
        width: cfg.width,
        length: cfg.length,
        height: cfg.height,
        yaw: cfg.yaw,
        cos: Math.cos(cfg.yaw),
        sin: Math.sin(cfg.yaw),
        slopeAngle
      });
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

    for (const h of hookSpots) {
      const g = new THREE.Group();
      g.position.set(h.x, 0, h.z);

      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 4.6, 6), ironMat);
      staff.position.y = 2.3;
      staff.castShadow = true;
      g.add(staff);

      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 5, 10, Math.PI), ironMat);
      arc.position.set(0.55, 4.6, 0);
      g.add(arc);

      this.scene.add(g);
      this.feederHooks.push({ x: h.x + 1.1, y: 4.1, z: h.z });
    }
  }

  _buildGiantTrees() {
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
        const root = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.8, 5), rootMat);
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

      this.scene.add(group);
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

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      roughness: 0.25,
      metalness: 0.65,
      emissive: new THREE.Color(0xff9900),
      emissiveIntensity: 0.45,
      flatShading: true
    });
    const capMat = this._mat(0x9c5a21, 0.7);

    const nut = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), goldMat);
    nut.scale.set(0.85, 1.15, 0.85);
    group.add(nut);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.3, 7), capMat);
    cap.position.y = 0.34;
    group.add(cap);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 5), capMat);
    stem.position.y = 0.54;
    group.add(stem);

    this.scene.add(group);
    this.acorns.push({
      mesh: group,
      baseY: pos.y,
      phase: Math.random() * Math.PI * 2,
      collected: false
    });
  }

  collectAcorns(pos, radius = 1.65) {
    let picked = 0;
    const rSq = radius * radius;
    for (const a of this.acorns) {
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
    // Reuse cached material per color so zero MeshStandardMaterials are leaked!
    const mat = this._getParticleMat(color);

    for (let i = 0; i < count; i++) {
      // Enforce particle cap by evicting oldest particle cleanly
      if (this.particles.length >= this.maxParticles) {
        const oldest = this.particles.shift();
        this.scene.remove(oldest.mesh);
      }

      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.copy(pos);
      mesh.scale.setScalar(scale * (0.65 + Math.random() * 0.7));
      this.scene.add(mesh);

      const a = Math.random() * Math.PI * 2;
      const up = 0.35 + Math.random() * 0.9;
      const spd = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(a) * spd, up * spd, Math.sin(a) * spd),
        life,
        maxLife: life
      });
    }
  }

  spawnShockwave(pos) {
    const ringGeo = new THREE.TorusGeometry(0.65, 0.1, 6, 22);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff35c, transparent: true, opacity: 0.95 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(pos);
    ring.position.y += 0.4;
    ring.rotation.x = Math.PI / 2;
    this.scene.add(ring);

    const ring2Geo = new THREE.TorusGeometry(0.5, 0.07, 6, 18);
    const ring2Mat = new THREE.MeshBasicMaterial({ color: 0xff6b35, transparent: true, opacity: 0.9 });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.position.copy(ring.position);
    ring2.rotation.x = Math.PI / 2;
    this.scene.add(ring2);

    this.shockwaves.push(
      { mesh: ring, age: 0, maxAge: 0.58, speed: 20 },
      { mesh: ring2, age: -0.06, maxAge: 0.58, speed: 16 }
    );
  }

  triggerBouncerSquish(bouncer) {
    bouncer.squishVel = -11.0;
    this.spawnParticles(
      new THREE.Vector3(bouncer.x, bouncer.canopyY + 0.35, bouncer.z),
      12,
      0xffe066,
      7.5,
      0.55,
      1.2
    );
  }

  update(dt) {
    this.time += dt;

    for (const c of this.clouds) {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 115) c.mesh.position.x = -115;
    }

    for (const r of this.fountainRings) {
      const p = ((this.time * 1.1 + r.phase) % 2) / 2;
      const sc = 0.5 + p * 1.4;
      r.mesh.scale.set(sc, sc, 1);
      r.mesh.material.opacity = (1 - p) * 0.72;
    }

    for (const a of this.acorns) {
      if (a.collected) continue;
      a.mesh.rotation.y += 2.2 * dt;
      a.mesh.position.y = a.baseY + Math.sin(this.time * 3.0 + a.phase) * 0.24;
    }

    for (const b of this.bouncers) {
      const acc = -140 * b.squish - 9.5 * b.squishVel;
      b.squishVel += acc * dt;
      b.squish += b.squishVel * dt;
      const sy = Math.max(0.55, 1 + b.squish * 0.5);
      const sxz = 1 - b.squish * 0.28;
      b.bounceGroup.scale.set(sxz, sy, sxz);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += 5 * dt;
      p.mesh.rotation.y += 4 * dt;
      p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.age += dt;
      if (s.age < 0) continue;
      if (s.age >= s.maxAge) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mesh.material.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = s.age / s.maxAge;
      const scale = 1 + t * s.speed;
      s.mesh.scale.set(scale, scale, 1 + t * 2.5);
      s.mesh.material.opacity = (1 - t) * 0.92;
    }
  }
}
