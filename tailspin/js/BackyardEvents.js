import * as THREE from 'three';
import { createPatrolRoute } from './TerrainUtils.js';

const CONFETTI_COLORS = [0xff4d6d, 0xffbe0b, 0x48e5c2, 0x38e8ff, 0xc77dff, 0xa8ff78, 0xff6b35];
const UPDRAFT_LEAF_COLORS = [0x4fd153, 0x8ac926, 0xffe066, 0x7ee8fa];
const NUTS_CHARS = ['N', 'U', 'T', 'S'];
const UPDRAFT_LEAF_COUNT = 16;
const UPDRAFT_VISUAL_RANGE_SQ = 95 * 95;
const MOWER_CLIP_RANGE_SQ = 75 * 75;

const MOWER_PATROL_WAYPOINTS = [
  { x:   58.0, z:   24 },
  { x:   58.0, z:  -24 },
  { x:   62.0, z:  -64 },
  { x:   54.0, z:  -96 },
  { x:   14.0, z: -102 },
  { x:  -22.0, z: -100 },
  { x:  -58.0, z: -100 },
  { x:  -96.0, z:  -86 },
  { x: -108.0, z:  -34 },
  { x: -102.0, z:   26 },
  { x:  -56.0, z:   42 },
  { x:  -12.0, z:   55 },
  { x:   24.0, z:   57 },
  { x:   44.0, z:   51 },
  { x:   60.0, z:   44 }
];

export class BackyardEvents {
  constructor() {
    this.id = 'backyardEvents';
    this.ctx = null;
    this.bus = null;
    this.scene = null;
    this.world = null;
    this.splines = null;
    this.tricks = null;
    this.sound = null;
    this.hud = null;
    this.juice = null;

    this.time = 0;
    this.mower = null;
    this.mowerEnabled = true;
    this.updrafts = [];
    this.boostRings = [];
    this.letters = [];
    this.letterState = { N: false, U: false, T: false, S: false };

    this.nutsGoal = this._createFreshNutsGoal();
    this._goalsCache = [this.nutsGoal];

    // Shared caches & zero-GC scratch objects
    this._matCache = new Map();
    this._sharedGeos = [];
    this._updraftGeos = null;
    this._updraftLeafMat = null;
    this._updraftRingMats = null;
    this._ringGeo = null;
    this._ringInnerGeo = null;
    this._letterGoldMat = null;
    this._letterHaloGeo = null;
    this._letterHaloMat = null;
    this._compassCache = [];
    this._emptyCompass = [];
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._tanScratch = new THREE.Vector3();
    this._leafDummy = new THREE.Object3D();
    this._colorScratch = new THREE.Color();
  }

  _createFreshNutsGoal() {
    return {
      id: 'nuts',
      title: 'Collect N-U-T-S',
      bonus: 10000,
      done: false,
      progressText: 'Spell N-U-T-S across the canopy (0/4)'
    };
  }

  _getTerrainY(x, z) {
    if (this.world && typeof this.world.getTerrainHeight === 'function') {
      return this.world.getTerrainHeight(x, z);
    }
    return 0;
  }

  onMaterialsUpgraded(remapFn) {
    if (this.mower && this.mower.beaconMat) {
      this.mower.beaconMat = remapFn(this.mower.beaconMat);
    }
    if (this._letterGoldMat) {
      this._letterGoldMat = remapFn(this._letterGoldMat);
    }
    if (this._updraftLeafMat) {
      this._updraftLeafMat = remapFn(this._updraftLeafMat);
    }
    for (let i = 0; i < this.boostRings.length; i++) {
      if (this.boostRings[i].outerMat) {
        this.boostRings[i].outerMat = remapFn(this.boostRings[i].outerMat);
      }
    }
  }

  init(ctx) {
    this.ctx = ctx;
    this.bus = ctx.bus;
    this.scene = ctx.scene;
    this.world = ctx.world;
    this.splines = ctx.splines;
    this.tricks = ctx.tricks;
    this.sound = ctx.sound;
    this.hud = ctx.hud;
    this.juice = ctx.juice || null;

    this._buildHOAMower();
    this._buildLeafBlowerUpdrafts();
    this._buildAerialBoostRings();
    this._buildNUTSLetters();

    if (this.hud) this.hud.setNutsLetters(this.letterState);
  }

  _trackGeo(geo) {
    this._sharedGeos.push(geo);
    return geo;
  }

  _mat(color, roughness = 0.72, metalness = 0.08, emissive = null) {
    if (emissive !== null) {
      const eKey = `em_${color}_${emissive}_${roughness}_${metalness}`;
      let eMat = this._matCache.get(eKey);
      if (!eMat) {
        eMat = new THREE.MeshStandardMaterial({
          color,
          roughness,
          metalness,
          emissive: new THREE.Color(emissive),
          emissiveIntensity: 0.45,
          flatShading: true
        });
        this._matCache.set(eKey, eMat);
      }
      return eMat;
    }
    const key = `${color}_${roughness}_${metalness}`;
    let mat = this._matCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true });
      this._matCache.set(key, mat);
    }
    return mat;
  }

  /* =========================================================================
   * PUBLIC EXTENSIBILITY CONTROLS
   * ========================================================================= */
  setMowerSpeed(metersPerSecond) {
    const n = Number(metersPerSecond);
    if (this.mower && Number.isFinite(n)) {
      this.mower.speed = THREE.MathUtils.clamp(n, -40, 40);
    }
  }

  setMowerEnabled(flag) {
    this.mowerEnabled = Boolean(flag);
    if (this.mower && this.mower.root) {
      this.mower.root.visible = this.mowerEnabled;
    }
  }

  resetMower() {
    if (!this.mower) return;
    this.mower.progress = 0;
    const pose = this.mower.route.sample(0, this.mower.pos, this._tanScratch);
    this.mower.root.position.copy(this.mower.pos);
    this.mower.root.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');
    this.mower.hitCooldown = 0;
    this.mower.clipTimer = 0;
    this.mower.squish = 0;
    this.mower.squishVel = 0;
    this.mower.shellGroup.scale.set(1, 1, 1);
  }

  getStats() {
    let lettersCollected = 0;
    for (let i = 0; i < NUTS_CHARS.length; i++) {
      if (this.letterState[NUTS_CHARS[i]]) lettersCollected += 1;
    }
    return {
      mowerEnabled: this.mowerEnabled,
      updrafts: this.updrafts.length,
      boostRings: this.boostRings.length,
      lettersCollected,
      lettersTotal: NUTS_CHARS.length
    };
  }

  /* =========================================================================
   * 1. SPLINE-PATROLLING HOA ROBOTIC LAWNMOWER 9000 (Terrain-Conforming!)
   * ========================================================================= */
  _buildHOAMower() {
    const root = new THREE.Group();
    const shellGroup = new THREE.Group();
    root.add(shellGroup);

    const redBody = this._mat(0xd62828, 0.45, 0.2);
    const darkTrim = this._mat(0x20262e, 0.75, 0.25);
    const bladeSteel = this._mat(0xdce6f0, 0.28, 0.8);
    const eyeWhite = this._mat(0xffffff, 0.2);
    const pupilMat = this._mat(0x111116, 0.1);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xff7b00,
      emissive: new THREE.Color(0xff5500),
      emissiveIntensity: 1.4,
      roughness: 0.2,
      flatShading: true
    });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.72, 3.2), redBody);
    hull.position.y = 0.62;
    hull.castShadow = true;
    hull.receiveShadow = true;
    shellGroup.add(hull);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.36, 2.3), redBody);
    hood.position.set(0, 1.12, -0.2);
    hood.castShadow = true;
    shellGroup.add(hood);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.34, 0.42), darkTrim);
    bumper.position.set(0, 0.46, 1.65);
    bumper.castShadow = true;
    shellGroup.add(bumper);

    const eyeGeo = this._trackGeo(new THREE.BoxGeometry(0.42, 0.22, 0.1));
    const pupGeo = this._trackGeo(new THREE.BoxGeometry(0.16, 0.16, 0.12));
    const browGeo = this._trackGeo(new THREE.BoxGeometry(0.56, 0.1, 0.14));

    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeWhite);
      eye.position.set(s * 0.56, 0.86, 1.62);
      eye.userData.hasInkOutline = true;
      shellGroup.add(eye);

      const pup = new THREE.Mesh(pupGeo, pupilMat);
      pup.position.set(s * 0.52, 0.84, 1.64);
      pup.userData.hasInkOutline = true;
      shellGroup.add(pup);

      const brow = new THREE.Mesh(browGeo, darkTrim);
      brow.position.set(s * 0.56, 1.0, 1.64);
      brow.rotation.z = s * 0.34;
      shellGroup.add(brow);
    }

    const wheels = [];
    const wheelGeo = this._trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 8));
    for (const wx of [-1.32, 1.32]) {
      for (const wz of [-1.0, 1.0]) {
        const w = new THREE.Mesh(wheelGeo, darkTrim);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.42, wz);
        w.castShadow = true;
        root.add(w);
        wheels.push(w);
      }
    }

    const bladeGroup = new THREE.Group();
    bladeGroup.position.set(0, 0.24, 0.15);
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.06, 0.24), bladeSteel);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 2.65), bladeSteel);
    bladeGroup.add(bladeA, bladeB);
    root.add(bladeGroup);

    const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.16, 8), darkTrim);
    beaconBase.position.set(0, 1.38, -0.45);
    shellGroup.add(beaconBase);

    const beaconBulb = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.34, 8), beaconMat);
    beaconBulb.position.set(0, 1.6, -0.45);
    shellGroup.add(beaconBulb);

    const route = createPatrolRoute(MOWER_PATROL_WAYPOINTS, {
      closed: true,
      tension: 0.38,
      getTerrainHeight: (x, z) => this._getTerrainY(x, z),
      yOffset: 0
    });

    const pos = new THREE.Vector3();
    const initPose = route.sample(0, pos, this._tanScratch);
    root.position.copy(pos);
    root.rotation.set(initPose.pitch, initPose.yaw, 0, 'YXZ');
    this.scene.add(root);

    this.mower = {
      root,
      shellGroup,
      bladeGroup,
      wheels,
      beaconMat,
      route,
      pos,
      progress: 0,
      speed: 13.5, // meters per second across the neighborhood spline!
      hitCooldown: 0,
      squish: 0,
      squishVel: 0,
      clipTimer: 0
    };

    this._compassCache = [{
      id: 'hoa_mower',
      icon: '🤖',
      color: '#d62828',
      pos,
      chasing: false,
      annoyed: false,
      clampAtEdges: false
    }];
  }

  /* =========================================================================
   * 2. TERRAIN-PLANTED BACKYARD LEAF-BLOWER UPDRAFTS (Instanced Swirling Leaves!)
   * ========================================================================= */
  _syncUpdraftLeaves(u, dt) {
    const dummy = this._leafDummy;
    const leaves = u.leaves;
    const tSpin = this.time * 4.2;

    for (let i = 0; i < leaves.length; i++) {
      const lf = leaves[i];
      if (dt > 0) {
        lf.heightFrac = (lf.heightFrac + lf.speed * dt) % 1;
      }
      const y = 1.2 + lf.heightFrac * u.height;
      const ang = tSpin + lf.phase + lf.heightFrac * Math.PI * 4.5;
      const rad = lf.radius * (0.75 + lf.heightFrac * 0.55);
      dummy.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
      dummy.rotation.set(ang * 0.7, ang, ang * 0.5);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      u.leafInst.setMatrixAt(i, dummy.matrix);
    }
    u.leafInst.instanceMatrix.needsUpdate = true;
  }

  addUpdraft(cfg) {
    if (!cfg || !Number.isFinite(Number(cfg.x)) || !Number.isFinite(Number(cfg.z))) return null;

    if (!this._updraftGeos) {
      this._updraftGeos = {
        housing: this._trackGeo(new THREE.DodecahedronGeometry(0.95, 0)),
        tube: this._trackGeo(new THREE.CylinderGeometry(0.68, 0.45, 1.25, 9)),
        leaf: this._trackGeo(new THREE.BoxGeometry(0.46, 0.08, 0.22)),
        rings: [
          this._trackGeo(new THREE.TorusGeometry(2.1, 0.08, 5, 18)),
          this._trackGeo(new THREE.TorusGeometry(2.65, 0.08, 5, 18)),
          this._trackGeo(new THREE.TorusGeometry(3.2, 0.08, 5, 18))
        ]
      };
      this._updraftLeafMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.75,
        metalness: 0.04,
        flatShading: true
      });
      this._updraftRingMats = [0, 1, 2].map(() => (
        new THREE.MeshBasicMaterial({ color: 0xb8f5ff, transparent: true, opacity: 0.55 })
      ));
    }

    const gy = Number.isFinite(cfg.baseY) ? cfg.baseY : this._getTerrainY(cfg.x, cfg.z);
    const blowerYellow = this._mat(0xffba08, 0.55, 0.2);
    const nozzleDark = this._mat(0x2b323a, 0.65, 0.35);

    const root = new THREE.Group();
    root.position.set(cfg.x, gy, cfg.z);

    const housing = new THREE.Mesh(this._updraftGeos.housing, blowerYellow);
    housing.position.set(0, 0.62, 0);
    housing.scale.set(1.25, 0.72, 1.25);
    housing.castShadow = true;
    housing.receiveShadow = true;
    root.add(housing);

    const tube = new THREE.Mesh(this._updraftGeos.tube, nozzleDark);
    tube.position.y = 1.2;
    tube.castShadow = true;
    root.add(tube);

    const rings = [];
    for (let r = 0; r < 3; r++) {
      const ring = new THREE.Mesh(this._updraftGeos.rings[r], this._updraftRingMats[r]);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.2 + r * 5.5;
      root.add(ring);
      rings.push({ mesh: ring, offset: r * 0.33 });
    }

    // Batch all 16 swirling leaves into 1 draw call per updraft!
    const leafInst = new THREE.InstancedMesh(this._updraftGeos.leaf, this._updraftLeafMat, UPDRAFT_LEAF_COUNT);
    leafInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    leafInst.frustumCulled = false;

    const leaves = [];
    for (let i = 0; i < UPDRAFT_LEAF_COUNT; i++) {
      leaves.push({
        phase: (i / UPDRAFT_LEAF_COUNT) * Math.PI * 2,
        heightFrac: Math.random(),
        radius: 1.1 + (i % 4) * 0.58,
        speed: 0.32 + (i % 3) * 0.09
      });
      this._colorScratch.setHex(UPDRAFT_LEAF_COLORS[i % UPDRAFT_LEAF_COLORS.length]);
      leafInst.setColorAt(i, this._colorScratch);
    }
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    root.add(leafInst);

    this.scene.add(root);
    const radius = Number.isFinite(Number(cfg.radius)) ? Math.max(0.5, Number(cfg.radius)) : 4.3;
    const entry = {
      root,
      x: Number(cfg.x),
      z: Number(cfg.z),
      baseY: gy,
      radius,
      radiusSq: radius * radius,
      height: Number.isFinite(Number(cfg.height)) ? Math.max(4, Number(cfg.height)) : 22,
      rings,
      leafInst,
      leaves,
      boostCooldown: 0
    };

    // Pose leaves on frame 0 so updrafts look lush immediately on Splash Screen / Main Menu
    this._syncUpdraftLeaves(entry, 0);

    this.updrafts.push(entry);
    return entry;
  }

  _buildLeafBlowerUpdrafts() {
    const spots = [
      { x:   38, z:  -40, height: 22 }, // Garden Shed thermal
      { x:  -34, z:   -5, height: 22 }, // Gazebo thermal
      { x:  -92, z: -104, height: 26 }, // NW Treehouse Citadel Bluff ascent thermal!
      { x:   92, z:  100, height: 25 }, // SE Skate Bowl rim thermal!
      { x: -100, z:  112, height: 28 }, // SW Sunken Creek Ravine canyon-escape thermal!
      { x:  -42, z: -120, height: 24 }  // North Hillside Cul-de-Sac thermal!
    ];

    for (let i = 0; i < spots.length; i++) {
      this.addUpdraft(spots[i]);
    }
  }

  /* =========================================================================
   * 3. FLOATING AERIAL BOOST RINGS (GLIDE & LAUNCH FLOW HOOPS!)
   * ========================================================================= */
  addBoostRing(cfg) {
    if (!cfg || !Number.isFinite(Number(cfg.x)) || !Number.isFinite(Number(cfg.y)) || !Number.isFinite(Number(cfg.z))) {
      return null;
    }

    if (!this._ringGeo) {
      this._ringGeo = this._trackGeo(new THREE.TorusGeometry(2.3, 0.18, 8, 26));
      this._ringInnerGeo = this._trackGeo(new THREE.TorusGeometry(1.9, 0.06, 6, 22));
    }

    const group = new THREE.Group();
    group.position.set(cfg.x, cfg.y, cfg.z);
    group.rotation.y = cfg.yaw || 0;

    const ringColor = cfg.color ?? 0x38e8ff;
    const emissiveHex = cfg.emissive ?? 0x00b4d8;
    const outerKey = `ring_${ringColor}_${emissiveHex}`;
    let outerMat = this._matCache.get(outerKey);
    if (!outerMat) {
      outerMat = new THREE.MeshStandardMaterial({
        color: ringColor,
        emissive: new THREE.Color(emissiveHex),
        emissiveIntensity: 0.95,
        roughness: 0.2,
        metalness: 0.5,
        flatShading: false
      });
      this._matCache.set(outerKey, outerMat);
    }

    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xfff35c,
      transparent: true,
      opacity: 0.8
    });

    const outer = new THREE.Mesh(this._ringGeo, outerMat);
    const inner = new THREE.Mesh(this._ringInnerGeo, innerMat);
    group.add(outer, inner);
    this.scene.add(group);

    const radius = Number.isFinite(Number(cfg.radius)) ? Math.max(0.5, Number(cfg.radius)) : 2.65;
    const entry = {
      group,
      inner,
      outerMat,
      innerMat,
      pos: new THREE.Vector3(cfg.x, cfg.y, cfg.z),
      baseY: cfg.y,
      radius,
      radiusSq: radius * radius,
      cooldown: 0,
      phase: Math.random() * Math.PI * 2
    };
    this.boostRings.push(entry);
    return entry;
  }

  _buildAerialBoostRings() {
    const poolY = this._getTerrainY(118, -106);
    const bowlY = this._getTerrainY(122, 106);

    const rings = [
      { x:    0, y: 12.8,         z:    0, yaw: 0.0 },        // Above Central Fountain Geyser
      { x:    6, y: 11.2,         z:  -32, yaw: Math.PI / 2 },// Over Shed-to-Gazebo Zipline
      { x:  -22, y: 13.8,         z: -100, yaw: 0.0 },        // Launch off North Cul-de-Sac Street Ramp!
      { x:  118, y: poolY + 13.5, z: -106, yaw: 0.6 },        // Above NE Pool Oasis Floatie
      { x:  122, y: bowlY + 16.5, z:  106, yaw: -0.6 },       // Above SE Sunken Skate Bowl Mega Trampoline
      { x:  -98, y:  9.5,         z:  112, yaw: 0.3 }         // Above SW Creek Ravine Raft Boing!
    ];

    for (let i = 0; i < rings.length; i++) {
      this.addBoostRing(rings[i]);
    }
  }

  /* =========================================================================
   * 4. CLASSIC TONY HAWK "N - U - T - S" LETTER HUNT
   * ========================================================================= */
  _createBlockLetterMesh(char) {
    const group = new THREE.Group();
    if (!this._letterGoldMat) {
      this._letterGoldMat = new THREE.MeshStandardMaterial({
        color: 0xffd700,
        emissive: new THREE.Color(0xff7b00),
        emissiveIntensity: 0.55,
        roughness: 0.22,
        metalness: 0.72,
        flatShading: true
      });
      this._letterHaloGeo = this._trackGeo(new THREE.TorusGeometry(1.22, 0.06, 6, 20));
      this._letterHaloMat = new THREE.MeshBasicMaterial({ color: 0xfff35c, transparent: true, opacity: 0.68 });
    }

    const addBar = (w, h, x, y, rotZ = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.36), this._letterGoldMat);
      m.position.set(x, y, 0);
      m.rotation.z = rotZ;
      m.castShadow = true;
      group.add(m);
    };

    if (char === 'N') {
      addBar(0.32, 1.65, -0.52, 0);
      addBar(0.32, 1.65,  0.52, 0);
      addBar(0.30, 1.85,  0.0,  0, 0.56);
    } else if (char === 'U') {
      addBar(0.32, 1.55, -0.52, 0.05);
      addBar(0.32, 1.55,  0.52, 0.05);
      addBar(1.36, 0.32,  0.0, -0.68);
    } else if (char === 'T') {
      addBar(1.42, 0.34,  0.0,  0.66);
      addBar(0.34, 1.52,  0.0, -0.06);
    } else if (char === 'S') {
      addBar(1.24, 0.30,  0.0,  0.68);
      addBar(1.24, 0.30,  0.0,  0.0);
      addBar(1.24, 0.30,  0.0, -0.68);
      addBar(0.30, 0.76, -0.47,  0.34);
      addBar(0.30, 0.76,  0.47, -0.34);
    }

    const ring = new THREE.Mesh(this._letterHaloGeo, this._letterHaloMat);
    group.add(ring);
    return group;
  }

  _buildNUTSLetters() {
    const posN = new THREE.Vector3(0.4, 4.9, -24);
    const splineList = (this.splines && this.splines.splines) ? this.splines.splines : [];

    const clothesline = splineList.find((s) => s.type === 'clothesline');
    const posU = clothesline
      ? clothesline.curve.getPointAt(0.5).clone().add(new THREE.Vector3(0, 1.2, 0))
      : new THREE.Vector3(-66, 7.8, -20);

    const highBranch = splineList.find((s) => s.type === 'branch' && s.id === 6)
      || splineList.find((s) => s.type === 'branch');
    const posT = highBranch
      ? highBranch.curve.getPointAt(0.5).clone().add(new THREE.Vector3(0, 1.35, 0))
      : new THREE.Vector3(0, 14.5, 4);

    const loop = this.splines && this.splines.perimeterLoopSpline;
    const posS = loop
      ? loop.curve.getPointAt(0.18).clone().add(new THREE.Vector3(0, 1.3, 0))
      : new THREE.Vector3(84, 13.5, -28);

    const defs = [
      { char: 'N', pos: posN },
      { char: 'U', pos: posU },
      { char: 'T', pos: posT },
      { char: 'S', pos: posS }
    ];

    for (let i = 0; i < defs.length; i++) {
      const d = defs[i];
      const mesh = this._createBlockLetterMesh(d.char);
      mesh.position.copy(d.pos);
      this.scene.add(mesh);
      this.letters.push({
        char: d.char,
        mesh,
        baseY: d.pos.y,
        phase: Math.random() * Math.PI * 2,
        collected: false
      });
    }
  }

  getGoals() {
    this._goalsCache[0] = this.nutsGoal;
    return this._goalsCache;
  }

  getCompassTargets() {
    return this.mowerEnabled ? this._compassCache : this._emptyCompass;
  }

  /* =========================================================================
   * PER-FRAME SIMULATION
   * ========================================================================= */
  update(dt, ctx) {
    const squirrel = ctx.squirrel;
    this.time += dt;
    if (this.mowerEnabled) this._updateMower(dt, squirrel);
    this._updateUpdrafts(dt, squirrel);
    this._updateBoostRings(dt, squirrel);
    this._updateLetters(dt, squirrel);
  }

  _updateMower(dt, squirrel) {
    const m = this.mower;
    if (!m || !m.route) return;

    m.hitCooldown = Math.max(0, m.hitCooldown - dt);
    const deltaProg = (m.speed * dt) / Math.max(1, m.route.length);
    m.progress = (((m.progress + deltaProg) % 1.0) + 1.0) % 1.0;

    const pose = m.route.sample(m.progress, m.pos, this._tanScratch);
    const fwdX = this._tanScratch.x;
    const fwdZ = this._tanScratch.z;

    m.root.position.copy(m.pos);
    m.root.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');

    const sqPos = squirrel.position;
    const dx = sqPos.x - m.pos.x;
    const dz = sqPos.z - m.pos.z;
    const distSqXZ = dx * dx + dz * dz;
    const nearPlayer = distSqXZ < 324; // 18m proximity alert!

    m.bladeGroup.rotation.y += (nearPlayer ? 36.0 : 28.0) * dt;
    const wheelSpin = (m.speed / 0.42) * dt;
    for (let i = 0; i < m.wheels.length; i++) m.wheels[i].rotation.x += wheelSpin;
    m.beaconMat.emissiveIntensity = Math.sin(this.time * (nearPlayer ? 22.0 : 14.0)) > 0 ? 2.2 : 0.25;

    const acc = -150 * m.squish - 10 * m.squishVel;
    m.squishVel += acc * dt;
    m.squish = THREE.MathUtils.clamp(m.squish + m.squishVel * dt, -0.75, 0.75);
    const sy = Math.max(0.55, 1 + m.squish * 0.45);
    const sxz = 1 - m.squish * 0.22;
    m.shellGroup.scale.set(sxz, sy, sxz);

    // Only spend particle pool slots on grass clippings when Mower is visible near player
    if (distSqXZ < MOWER_CLIP_RANGE_SQ) {
      m.clipTimer -= dt;
      if (m.clipTimer <= 0) {
        m.clipTimer = 0.22;
        this._v1.set(m.pos.x, m.pos.y + 0.35, m.pos.z);
        this.world.spawnParticles(this._v1, 1, 0x4fd153, 2.8, 0.35, 0.6);
      }
    }

    if (m.hitCooldown > 0 || distSqXZ >= 2.35 * 2.35) return;

    // Terrain-relative vertical height over the Mower chassis!
    const relY = sqPos.y - m.pos.y;
    if (relY < -0.8 || relY > 2.6) return;

    if (squirrel.state === 'RAGDOLL' && relY <= 2.45) {
      m.hitCooldown = 0.65;
      m.squishVel = -9.5;

      this._v1.set(dx, 0, dz);
      if (this._v1.lengthSq() < 0.01) this._v1.set(fwdX, 0, fwdZ);
      this._v1.normalize();

      squirrel.position.x = m.pos.x + this._v1.x * 2.45;
      squirrel.position.z = m.pos.z + this._v1.z * 2.45;
      squirrel.position.y = Math.max(squirrel.position.y, m.pos.y + 1.1);
      squirrel.velocity.set(this._v1.x * 16.5, Math.max(squirrel.velocity.y, 11.5), this._v1.z * 16.5);
      squirrel.ragdollAngVel.set(18, 14, -18);

      const fraudTriggered = this.tricks.onRagdollImpact('mower');
      if (fraudTriggered) {
        this._v2.set(m.pos.x, m.pos.y + 1.2, m.pos.z);
        this.world.spawnParticles(this._v2, 22, 0xfff35c, 9.0, 0.7, 1.3);
        this.world.spawnShockwave(m.pos);
        this.hud.showDramaToast(
          'hoa',
          'HOA MOWER 9000',
          'LAWN ENFORCER',
          '"WAIT— MY DASHCAM SAW YOU THROW YOURSELF ONTO MY BUMPER!!"',
          '#d62828'
        );
      } else {
        this.sound.playBonk(1.3);
        this.world.spawnParticles(sqPos, 10, 0xffba42, 6.5, 0.45, 0.9);
        if (this.juice) this.juice.addScreenShake(0.32);
      }
    } else if (relY >= 0.85 && relY <= 2.45 && squirrel.velocity.y <= 3.5) {
      m.hitCooldown = 0.45;
      m.squishVel = -12.0;

      squirrel.position.y = m.pos.y + 1.65;
      squirrel.velocity.y = 22.8;
      squirrel.grounded = false;
      squirrel.canGlide = true;
      squirrel.airDashAvailable = true;

      this.sound.playBounce(1.08);
      this.tricks.addTrick('MOWER VAULT', 500, true, true);
      this._v2.set(m.pos.x, m.pos.y + 1.3, m.pos.z);
      this.world.spawnParticles(this._v2, 14, 0xffe066, 7.5, 0.5, 1.1);
      if (this.juice) {
        this.juice.triggerHitStop(0.04);
        this.juice.addScreenShake(0.3);
        this.juice.spawnComicText('MOWER VAULT!!', '#ffe066');
      }

      if (this.bus) {
        this.bus.emit('chaos:blast', {
          origin: m.pos.clone(),
          radius: 18.0,
          power: 16.0,
          upPower: 11.5,
          filter: 'mowerVault',
          awardBonus: false
        });
      }
    } else if (relY < 0.85) {
      m.hitCooldown = 1.25;
      this._v1.set(fwdX, 0, fwdZ);
      if (this._v1.lengthSq() > 0.0001) this._v1.normalize();
      this._v2.set(dx, 0, dz);
      if (this._v2.lengthSq() > 0.001) {
        this._v2.normalize();
        this._v1.addScaledVector(this._v2, 0.6);
      }
      if (this._v1.lengthSq() < 0.01) this._v1.set(1, 0, 0);
      this._v1.normalize();

      if (this.bus) {
        this.bus.emit('player:launchRagdoll', {
          dir: this._v1.clone(),
          horizontalSpeed: 23.0,
          upSpeed: 13.8,
          reason: 'HOA VIOLATION!'
        });
      }

      this.sound.playBonk(1.5);
      this.world.spawnParticles(sqPos, 14, 0xff4d6d, 7.5, 0.5, 1.0);
      this.hud.showDramaToast(
        'hoa',
        'HOA MOWER 9000',
        'LAWN ENFORCER',
        '"CITATION ISSUED! KEEP ALL RODENTS OFF THE NEIGHBORHOOD LAWNS!"',
        '#d62828'
      );
      if (this.juice) {
        this.juice.triggerHitStop(0.04);
        this.juice.addScreenShake(0.5);
        this.juice.spawnComicText('HOA VIOLATION!', '#ff4d6d');
      }
    }
  }

  _updateUpdrafts(dt, squirrel) {
    if (this.updrafts.length === 0) return;

    // Update the 3 shared updraft ring opacities once per frame instead of 18 times
    const ringMats = this._updraftRingMats;
    if (ringMats) {
      for (let r = 0; r < 3; r++) {
        const p = (this.time * 0.65 + r * 0.33) % 1;
        ringMats[r].opacity = Math.sin(p * Math.PI) * 0.55;
      }
    }

    const sqPos = squirrel.position;
    const canLiftState = squirrel.state !== 'GRIND' && squirrel.state !== 'CLIMB';

    for (let i = 0; i < this.updrafts.length; i++) {
      const u = this.updrafts[i];
      if (u.boostCooldown > 0) u.boostCooldown = Math.max(0, u.boostCooldown - dt);

      const dx = sqPos.x - u.x;
      const dz = sqPos.z - u.z;
      const distSq = dx * dx + dz * dz;

      // Distance-cull visual animation for far-away updrafts (> 95m)
      if (distSq < UPDRAFT_VISUAL_RANGE_SQ) {
        for (let rIdx = 0; rIdx < u.rings.length; rIdx++) {
          const r = u.rings[rIdx];
          const p = (this.time * 0.65 + r.offset) % 1;
          r.mesh.position.y = 1.0 + p * (u.height - 2.0);
          const sc = 0.75 + p * 0.65;
          r.mesh.scale.set(sc, sc, 1);
        }
        this._syncUpdraftLeaves(u, dt);
      }

      if (!canLiftState || distSq >= u.radiusSq) continue;
      const relY = sqPos.y - u.baseY;
      if (relY < -1.0 || relY >= u.height + 1.5) continue;

      const targetLift = squirrel.state === 'GLIDE' ? 23.5 : 21.0;
      if (squirrel.velocity.y < targetLift) {
        squirrel.velocity.y += (targetLift - squirrel.velocity.y) * Math.min(1, dt * 8.5);
      }
      squirrel.grounded = false;
      squirrel.canGlide = true;
      squirrel.airDashAvailable = true;

      if (u.boostCooldown <= 0) {
        u.boostCooldown = 2.4;
        this.sound.playJump(1.48);
        this.tricks.addTrick('THERMAL BOOST', 300, true, true);
        this.world.spawnParticles(sqPos, 10, 0x7ee8fa, 5.5, 0.45, 0.9);
        if (this.juice) {
          this.juice.addScreenShake(0.16);
          this.juice.spawnComicText('THERMAL BOOST!!', '#7ee8fa');
        }
      }
    }
  }

  _updateBoostRings(dt, squirrel) {
    const sqPos = squirrel.position;

    for (let i = 0; i < this.boostRings.length; i++) {
      const ring = this.boostRings[i];
      const bobY = ring.baseY + Math.sin(this.time * 2.2 + ring.phase) * 0.32;
      ring.group.position.y = bobY;
      ring.pos.y = bobY;
      ring.inner.rotation.z += 2.6 * dt;

      if (ring.cooldown > 0) {
        ring.cooldown = Math.max(0, ring.cooldown - dt);
        if (ring.cooldown <= 0) {
          ring.group.scale.setScalar(1.0);
          ring.innerMat.opacity = 0.8;
        } else if (ring.cooldown < 0.45) {
          const recharge = 1 - (ring.cooldown / 0.45);
          ring.group.scale.setScalar(0.72 + recharge * 0.28);
          ring.innerMat.opacity = 0.18 + recharge * 0.62;
        }
        continue;
      }

      const gp = ring.group.position;
      const dx = gp.x - sqPos.x;
      if (dx > ring.radius || dx < -ring.radius) continue;
      const dz = gp.z - sqPos.z;
      if (dz > ring.radius || dz < -ring.radius) continue;
      const dy = gp.y - sqPos.y;
      if (dx * dx + dy * dy + dz * dz <= ring.radiusSq) {
        ring.cooldown = 8.0;
        ring.group.scale.setScalar(0.72);
        ring.innerMat.opacity = 0.18;

        const horiz = Math.hypot(squirrel.velocity.x, squirrel.velocity.z);
        const boostSpd = Math.max(22.0, horiz + 6.5);
        const dirX = horiz > 1.5 ? squirrel.velocity.x / horiz : Math.sin(squirrel.facingYaw);
        const dirZ = horiz > 1.5 ? squirrel.velocity.z / horiz : Math.cos(squirrel.facingYaw);

        squirrel.velocity.x = dirX * boostSpd;
        squirrel.velocity.z = dirZ * boostSpd;
        squirrel.velocity.y = Math.max(squirrel.velocity.y, 12.0);
        squirrel.grounded = false;
        squirrel.canGlide = true;
        squirrel.airDashAvailable = true;

        if (typeof this.sound.playSwoop === 'function') this.sound.playSwoop();
        else this.sound.playJump(1.45);

        this.tricks.addTrick('SKY RING BOOST', 350, true, true);
        this.world.spawnParticles(gp, 16, 0x38e8ff, 8.2, 0.55, 1.05);
        if (this.juice) {
          this.juice.addScreenShake(0.2);
          this.juice.spawnComicText('RING BOOST!!', '#38e8ff');
        }
      }
    }
  }

  _updateLetters(dt, squirrel) {
    const sqPos = squirrel.position;
    const pickupRadius = 2.35 * (squirrel.getKaijuScale ? Math.min(1.6, squirrel.getKaijuScale()) : 1);
    const rSq = pickupRadius * pickupRadius;

    for (let i = 0; i < this.letters.length; i++) {
      const l = this.letters[i];
      if (l.collected) continue;

      l.mesh.rotation.y += 2.1 * dt;
      l.mesh.position.y = l.baseY + Math.sin(this.time * 3.0 + l.phase) * 0.28;

      const lp = l.mesh.position;
      const dx = lp.x - sqPos.x;
      if (dx > pickupRadius || dx < -pickupRadius) continue;
      const dz = lp.z - sqPos.z;
      if (dz > pickupRadius || dz < -pickupRadius) continue;
      const dy = lp.y - sqPos.y;

      if (dx * dx + dy * dy + dz * dz <= rSq) {
        l.collected = true;
        l.mesh.visible = false;
        this.letterState[l.char] = true;

        this.sound.playAcornPickup();
        this.tricks.addTrick(`LETTER "${l.char}"`, 500, true, true);
        this.hud.setNutsLetters(this.letterState);
        this.world.spawnParticles(lp, 18, 0xffd700, 7.5, 0.55, 1.1);

        if (this.juice) {
          this.juice.addScreenShake(0.2);
          this.juice.spawnComicText(`GOT "${l.char}"!`, '#ffd700');
        }

        let count = 0;
        let display = '';
        for (let k = 0; k < NUTS_CHARS.length; k++) {
          const ch = NUTS_CHARS[k];
          if (k > 0) display += '-';
          if (this.letterState[ch]) {
            count += 1;
            display += ch;
          } else {
            display += '_';
          }
        }
        this.nutsGoal.progressText = `Spell N-U-T-S: ${display} (${count}/4)`;

        if (count >= 4 && !this.nutsGoal.done) {
          this.nutsGoal.done = true;
          this.tricks.addBonusScore(this.nutsGoal.bonus);
          this.hud.showGoalComplete(this.nutsGoal.title, this.nutsGoal.bonus);
          this.sound.playGoalFanfare();
          if (this.bus) {
            this.bus.emit('goal:completed', {
              id: this.nutsGoal.id,
              title: this.nutsGoal.title,
              bonus: this.nutsGoal.bonus
            });
          }

          this._v3.set(sqPos.x, sqPos.y + 1.0, sqPos.z);
          for (let cIdx = 0; cIdx < CONFETTI_COLORS.length; cIdx++) {
            this.world.spawnParticles(this._v3, 9, CONFETTI_COLORS[cIdx], 10.5, 1.15, 1.15);
          }
          if (this.juice) {
            this.juice.triggerHitStop(0.04);
            this.juice.addScreenShake(0.42);
            this.juice.spawnComicText('N-U-T-S! +10,000!!', '#ffd700', 50, 28);
          }
        } else if (this.bus) {
          this.bus.emit('goals:dirty', {});
        }
      }
    }
  }

  onReset() {
    this.resetMower();

    for (let i = 0; i < this.updrafts.length; i++) {
      this.updrafts[i].boostCooldown = 0;
    }

    for (let i = 0; i < this.boostRings.length; i++) {
      const ring = this.boostRings[i];
      ring.cooldown = 0;
      ring.group.scale.setScalar(1);
      ring.group.position.y = ring.baseY;
      ring.pos.y = ring.baseY;
      ring.innerMat.opacity = 0.8;
    }

    this.letterState = { N: false, U: false, T: false, S: false };
    for (let i = 0; i < this.letters.length; i++) {
      const l = this.letters[i];
      l.collected = false;
      l.mesh.visible = true;
      l.mesh.position.y = l.baseY;
    }

    this.nutsGoal = this._createFreshNutsGoal();
    this._goalsCache[0] = this.nutsGoal;
    if (this.hud) this.hud.setNutsLetters(this.letterState);
  }

  _collectDisposable(obj, geos, mats) {
    if (!obj) return;
    obj.traverse((child) => {
      if (child.userData && child.userData.isInkOutline) return;
      if (child.geometry) geos.add(child.geometry);
      if (child.material) {
        const list = Array.isArray(child.material) ? child.material : [child.material];
        for (let i = 0; i < list.length; i++) {
          const m = list[i];
          if (m && !(m.userData && m.userData.sharedStyleAsset)) mats.add(m);
        }
      }
    });
  }

  dispose() {
    const geos = new Set(this._sharedGeos);
    const mats = new Set();

    for (const m of this._matCache.values()) {
      if (m && !(m.userData && m.userData.sharedStyleAsset)) mats.add(m);
    }

    if (this.mower && this.mower.root) {
      if (this.scene) this.scene.remove(this.mower.root);
      this._collectDisposable(this.mower.root, geos, mats);
      this.mower = null;
    }
    for (let i = 0; i < this.updrafts.length; i++) {
      if (this.updrafts[i].root) {
        if (this.scene) this.scene.remove(this.updrafts[i].root);
        this._collectDisposable(this.updrafts[i].root, geos, mats);
      }
    }
    this.updrafts.length = 0;

    for (let i = 0; i < this.boostRings.length; i++) {
      if (this.scene) this.scene.remove(this.boostRings[i].group);
      this._collectDisposable(this.boostRings[i].group, geos, mats);
    }
    this.boostRings.length = 0;

    for (let i = 0; i < this.letters.length; i++) {
      if (this.scene) this.scene.remove(this.letters[i].mesh);
      this._collectDisposable(this.letters[i].mesh, geos, mats);
    }
    this.letters.length = 0;

    if (this._updraftLeafMat && !(this._updraftLeafMat.userData && this._updraftLeafMat.userData.sharedStyleAsset)) {
      mats.add(this._updraftLeafMat);
    }
    if (this._updraftRingMats) {
      for (let i = 0; i < this._updraftRingMats.length; i++) {
        const m = this._updraftRingMats[i];
        if (m && !(m.userData && m.userData.sharedStyleAsset)) mats.add(m);
      }
    }
    if (this._letterGoldMat && !(this._letterGoldMat.userData && this._letterGoldMat.userData.sharedStyleAsset)) {
      mats.add(this._letterGoldMat);
    }
    if (this._letterHaloMat && !(this._letterHaloMat.userData && this._letterHaloMat.userData.sharedStyleAsset)) {
      mats.add(this._letterHaloMat);
    }

    this._updraftLeafMat = null;
    this._updraftRingMats = null;
    this._letterGoldMat = null;
    this._letterHaloMat = null;

    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();

    this._updraftGeos = null;
    this._ringGeo = null;
    this._ringInnerGeo = null;
    this._letterHaloGeo = null;
    this._sharedGeos.length = 0;
    this._matCache.clear();
    this._compassCache.length = 0;
  }
}
