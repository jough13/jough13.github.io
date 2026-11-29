import * as THREE from 'three';

const WEAPON_SPECS = [
  {
    id: 'vanguard',
    code: '01',
    name: 'VANGUARD-7',
    role: 'KINETIC SCOUT',
    type: 'hitscan',
    damage: 24,
    magSize: 16,
    fireInterval: 0.25,
    reloadTime: 1.5,
    maxRange: 210,
    spread: 0.0024,
    adsSpreadMult: 0.15,    // Razor-sharp weak-point precision when zoomed
    recoilPitch: 0.022,
    recoilYaw: 0.007,
    kickZ: 0.048,
    kickPitch: 0.09,
    accentHex: 0x6ee7ff,
    flashColor: 0x8be0ff,
    basePos: new THREE.Vector3(0.175, -0.155, -0.355),
    adsPos: new THREE.Vector3(0.0, -0.0414, -0.245), // Aligns hooded cyan reticle pip dead-center
    adsFov: 52,             // ~1.46x scout magnification
    adsVmFov: 50,
  },
  {
    id: 'helios',
    code: '02',
    name: 'HELIOS-4',
    role: 'THERMAL REVOLVER',
    type: 'projectile',
    damage: 54,
    boltSpeed: 135,
    magSize: 6,
    fireInterval: 0.56,
    reloadTime: 1.9,
    maxRange: 190,
    spread: 0.003,
    adsSpreadMult: 0.2,
    recoilPitch: 0.068,
    recoilYaw: 0.022,
    kickZ: 0.072,
    kickPitch: 0.26,
    accentHex: 0xff8c1a,
    flashColor: 0xff9429,
    basePos: new THREE.Vector3(0.168, -0.15, -0.345),
    adsPos: new THREE.Vector3(0.0, -0.0442, -0.275), // Aligns glowing amber rear/front posts
    adsFov: 60,             // ~1.27x crisp revolver focus
    adsVmFov: 54,
  },
];

const MAX_TRACERS = 10;
const MAX_BOLTS = 8;
const MAX_PARTICLES = 180;

export class WeaponSystem {
  constructor(engine, world, player, combat = null, fx = null, audio = null, viewmodel = null) {
    this.engine = engine;
    this.scene = engine.scene;
    this.camera = engine.camera;
    this.world = world;
    this.player = player;
    this.combat = combat;
    this.fx = fx;
    this.audio = audio;
    this.viewmodel = viewmodel;

    this.weapons = WEAPON_SPECS.map((spec) => ({
      spec,
      ammo: spec.magSize,
      mesh: null,
      parts: null,
    }));

    this.activeIndex = 0;
    this.pendingIndex = 0;
    this.isSwapping = false;
    this.swapProgress = 0;
    this.swapDuration = 0.28;

    // Firing, ADS, reload & hitmarker state
    this.triggerHeld = false;
    this.adsHeld = false;
    this.isAiming = false;
    this.adsBlend = 0;
    this.fireCooldown = 0;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.fireFlashTimer = 0;
    this.hitmarkerTimer = 0;
    this.hitmarkerCrit = false;
    this._autoReloadPending = false;

    // Helios-4 thermal state
    this.heliosHeat = 0;
    this.heliosCylinderAngle = 0;
    this.heliosCylinderTarget = 0;
    this.ventAccum = 0;
    this.boltReciprocate = 0;

    // Procedural viewmodel motion state
    this.swayX = 0;
    this.swayY = 0;
    this.bobPhase = 0;
    this.bobAmp = 0;
    this.airOffsetY = 0;
    this.slideTilt = 0;
    this.recoilZ = 0;
    this.recoilPitch = 0;
    this.recoilRoll = 0;
    this.muzzleFlashTimer = 0;
    this.wheelLockUntil = 0;

    // Pre-allocated scratch objects (zero per-frame allocations)
    this._lookDelta = { x: 0, y: 0 };
    this._camDir = new THREE.Vector3();
    this._camRight = new THREE.Vector3();
    this._camUp = new THREE.Vector3();
    this._shotDir = new THREE.Vector3();
    this._vmPos = new THREE.Vector3();
    this._muzzleWorld = new THREE.Vector3();
    this._ventWorld = new THREE.Vector3();
    this._tmpA = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();
    this._prevBoltPos = new THREE.Vector3();
    this._rayHit = { point: new THREE.Vector3(), distance: 0 };
    this._combatHit = {
      target: null,
      targetType: '',
      isWeakPoint: false,
      point: new THREE.Vector3(),
      distance: 0,
    };

    // Reusable HUD snapshot
    this.hudState = {
      activeIndex: 0,
      name: WEAPON_SPECS[0].name,
      role: WEAPON_SPECS[0].role,
      ammo: WEAPON_SPECS[0].magSize,
      magSize: WEAPON_SPECS[0].magSize,
      isReloading: false,
      reloadProgress: 0,
      heat: 0,
      adsBlend: 0,
      firingPulse: false,
      hitmarkerActive: false,
      hitmarkerCrit: false,
    };

    this._createMaterials();
    this._buildViewmodels();
    this._initMuzzleLight();
    this._initTracerPool();
    this._initBoltPool();
    this._initParticlePool();
    this._bindEvents();
    this._setVisibleWeapon(0);
  }

  _createMaterials() {
    const grad = this.engine.toonGradient;
    const panelTex = this.engine.textures.industrial;

    this.matDark = new THREE.MeshToonMaterial({
      color: 0x26313d,
      map: panelTex,
      gradientMap: grad,
    });

    this.matMid = new THREE.MeshToonMaterial({
      color: 0x5c6e7f,
      map: panelTex,
      gradientMap: grad,
    });

    this.matLight = new THREE.MeshToonMaterial({
      color: 0xc2d0dc,
      map: panelTex,
      gradientMap: grad,
    });

    this.matGunmetal = new THREE.MeshToonMaterial({
      color: 0x3b4652,
      gradientMap: grad,
    });

    this.matCyanGlow = new THREE.MeshStandardMaterial({
      color: 0x6ee7ff,
      emissive: 0x38d4ff,
      emissiveIntensity: 2.8,
      roughness: 0.25,
    });

    this.matAmberGlow = new THREE.MeshStandardMaterial({
      color: 0xff8c1a,
      emissive: 0xff7700,
      emissiveIntensity: 2.2,
      roughness: 0.3,
    });

    this.matHeliosCore = new THREE.MeshStandardMaterial({
      color: 0xff9e3b,
      emissive: 0xff6a00,
      emissiveIntensity: 1.8,
      roughness: 0.25,
    });
  }

  _buildViewmodels() {
    if (this.viewmodel) {
      this.weaponRig = this.viewmodel.weaponRig;
    } else {
      this.weaponRig = new THREE.Group();
      this.weaponRig.scale.setScalar(0.44);
      this.engine.viewmodelCamera.add(this.weaponRig);
    }

    this.weapons[0].parts = this._buildVanguardModel();
    this.weapons[0].mesh = this.weapons[0].parts.group;
    this.engine.applyCelOutline(this.weapons[0].mesh, {
      thickness: 0.0032,
      useFog: false,
      edgeLines: true,
      edgeThreshold: 28,
    });
    this.weaponRig.add(this.weapons[0].mesh);

    this.weapons[1].parts = this._buildHeliosModel();
    this.weapons[1].mesh = this.weapons[1].parts.group;
    this.engine.applyCelOutline(this.weapons[1].mesh, {
      thickness: 0.0032,
      useFog: false,
      edgeLines: true,
      edgeThreshold: 28,
    });
    this.weaponRig.add(this.weapons[1].mesh);
  }

  /**
   * [1] VANGUARD-7 — Angular sci-fi kinetic scout rifle with optically aligned hooded cyan sights.
   */
  _buildVanguardModel() {
    const g = new THREE.Group();

    const box = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      g.add(m);
      return m;
    };

    box(0.088, 0.095, 0.44, this.matLight, 0, 0.015, -0.06);
    box(0.074, 0.068, 0.36, this.matDark, 0, -0.048, -0.02);
    box(0.072, 0.092, 0.20, this.matDark, 0, -0.012, 0.22);
    box(0.056, 0.14, 0.064, this.matDark, 0, -0.125, 0.10, 0.26);

    box(0.076, 0.078, 0.26, this.matMid, 0, 0.012, -0.34);
    box(0.086, 0.022, 0.19, this.matDark, 0, 0.016, -0.34);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.022, 0.32, 8),
      this.matGunmetal
    );
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.024, -0.53);
    g.add(barrel);

    box(0.046, 0.048, 0.075, this.matDark, 0, 0.024, -0.66);

    const bolt = box(0.024, 0.022, 0.075, this.matGunmetal, 0.048, 0.028, -0.02);
    const magazine = box(0.052, 0.165, 0.082, this.matDark, 0, -0.14, -0.16, -0.14);

    const foregripAnchor = new THREE.Object3D();
    foregripAnchor.position.set(-0.025, -0.042, -0.33);
    g.add(foregripAnchor);

    // Top rail & wide-aperture hooded cyan iron/holo sight (clean ADS window)
    box(0.044, 0.016, 0.30, this.matDark, 0, 0.068, -0.08);
    box(0.008, 0.048, 0.072, this.matDark, -0.031, 0.094, -0.04);
    box(0.008, 0.048, 0.072, this.matDark, 0.031, 0.094, -0.04);
    box(0.070, 0.008, 0.072, this.matDark, 0, 0.118, -0.04);

    // Precision cyan reticle wings + leveled center pip (y = 0.094)
    box(0.005, 0.014, 0.010, this.matCyanGlow, -0.020, 0.094, -0.04);
    box(0.005, 0.014, 0.010, this.matCyanGlow, 0.020, 0.094, -0.04);
    box(0.0045, 0.0045, 0.005, this.matCyanGlow, 0, 0.094, -0.04);

    // Front cyan sight blade leveled cleanly to y = 0.094 top
    box(0.006, 0.022, 0.014, this.matCyanGlow, 0, 0.083, -0.44);
    box(0.008, 0.014, 0.11, this.matCyanGlow, -0.044, 0.032, -0.08);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.024, -0.71);
    g.add(muzzle);

    const flash = this._createMuzzleFlashMesh(0x8be0ff, 0.18);
    muzzle.add(flash);

    return {
      group: g,
      muzzle,
      flash,
      bolt,
      boltBaseZ: -0.02,
      magazine,
      magBaseY: -0.14,
      foregripAnchor,
    };
  }

  /**
   * [2] HELIOS-4 — Brutalist thermal heavy revolver with optically aligned amber iron sights.
   */
  _buildHeliosModel() {
    const g = new THREE.Group();

    const box = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      g.add(m);
      return m;
    };

    box(0.082, 0.078, 0.17, this.matDark, 0, -0.018, 0.03);
    box(0.078, 0.026, 0.25, this.matMid, 0, 0.076, -0.08);
    box(0.064, 0.165, 0.078, this.matDark, 0, -0.12, 0.095, 0.30);
    box(0.068, 0.02, 0.082, this.matAmberGlow, 0, -0.19, 0.115, 0.30);
    box(0.024, 0.036, 0.044, this.matGunmetal, 0, 0.056, 0.105, -0.45);

    const cylinderPivot = new THREE.Group();
    cylinderPivot.position.set(-0.044, 0.008, -0.095);
    g.add(cylinderPivot);

    const cylinderSpin = new THREE.Group();
    cylinderSpin.position.set(0.044, 0.01, 0);
    cylinderPivot.add(cylinderSpin);

    const thermalCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.128, 12),
      this.matHeliosCore
    );
    thermalCore.rotation.x = Math.PI * 0.5;
    cylinderSpin.add(thermalCore);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.024, 0.145),
        this.matDark
      );
      rib.position.set(Math.cos(a) * 0.048, Math.sin(a) * 0.048, 0);
      rib.rotation.z = a;
      cylinderSpin.add(rib);
    }

    box(0.074, 0.082, 0.28, this.matLight, 0, 0.026, -0.32);
    box(0.058, 0.048, 0.24, this.matDark, 0, -0.036, -0.30);

    const bore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.04, 8),
      this.matAmberGlow
    );
    bore.rotation.x = Math.PI * 0.5;
    bore.position.set(0, 0.036, -0.455);
    g.add(bore);

    box(0.080, 0.012, 0.15, this.matHeliosCore, 0, 0.012, -0.31);

    // Leveled amber 3-post revolver iron sights (notch & front tip aligned at y = 0.100)
    box(0.009, 0.018, 0.014, this.matAmberGlow, -0.022, 0.098, 0.02);
    box(0.009, 0.018, 0.014, this.matAmberGlow, 0.022, 0.098, 0.02);
    box(0.007, 0.024, 0.018, this.matAmberGlow, 0, 0.090, -0.42);

    const supportAnchor = new THREE.Object3D();
    supportAnchor.position.set(-0.085, -0.145, 0.06);
    g.add(supportAnchor);

    const ventAnchor = new THREE.Object3D();
    ventAnchor.position.set(0, 0.085, -0.10);
    g.add(ventAnchor);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.036, -0.49);
    g.add(muzzle);

    const flash = this._createMuzzleFlashMesh(0xff9c33, 0.26);
    muzzle.add(flash);

    return {
      group: g,
      muzzle,
      flash,
      ventAnchor,
      cylinderPivot,
      cylinderSpin,
      supportAnchor,
    };
  }

  _createMuzzleFlashMesh(colorHex, size) {
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(2.4),
      map: this.engine.textures.particle,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.65, size * 1.65), mat);
    p2.rotation.y = Math.PI * 0.5;
    p2.position.z = -size * 0.35;

    group.add(p1, p2);
    group.visible = false;
    return group;
  }

  _initMuzzleLight() {
    this.muzzleLight = new THREE.PointLight(0x8be0ff, 0, 14, 1.8);
    this.muzzleLight.position.set(0.18, -0.12, -0.62);
    this.camera.add(this.muzzleLight);
  }

  _initTracerPool() {
    this.tracers = [];
    for (let i = 0; i < MAX_TRACERS; i++) {
      const positions = new Float32Array(6);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

      const mat = new THREE.LineBasicMaterial({
        color: new THREE.Color(0x8be0ff).multiplyScalar(1.9),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      this.scene.add(line);

      this.tracers.push({ line, age: 0, life: 0.11, active: false });
    }
  }

  _initBoltPool() {
    this.bolts = [];
    const coreGeo = new THREE.CylinderGeometry(0.055, 0.032, 1.45, 6);
    coreGeo.rotateX(Math.PI * 0.5);
    const haloGeo = new THREE.CylinderGeometry(0.115, 0.06, 1.85, 6);
    haloGeo.rotateX(Math.PI * 0.5);

    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xfff0c2).multiplyScalar(2.4),
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xff8c1a).multiplyScalar(1.8),
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (let i = 0; i < MAX_BOLTS; i++) {
      const group = new THREE.Group();
      group.add(new THREE.Mesh(coreGeo, coreMat));
      group.add(new THREE.Mesh(haloGeo, haloMat));
      group.visible = false;
      this.scene.add(group);

      this.bolts.push({
        mesh: group,
        active: false,
        pos: new THREE.Vector3(),
        dir: new THREE.Vector3(),
        target: new THREE.Vector3(),
        speed: 135,
        distTraveled: 0,
        maxDist: 100,
        willHit: false,
        damage: 54,
      });
    }
  }

  _initParticlePool() {
    this.pPos = new Float32Array(MAX_PARTICLES * 3);
    this.pVel = new Float32Array(MAX_PARTICLES * 3);
    this.pCol = new Float32Array(MAX_PARTICLES * 3);
    this.pBaseCol = new Float32Array(MAX_PARTICLES * 3);
    this.pAge = new Float32Array(MAX_PARTICLES);
    this.pLife = new Float32Array(MAX_PARTICLES);
    this.pGravity = new Float32Array(MAX_PARTICLES);
    this.pCursor = 0;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pPos[i * 3 + 1] = -9999;
      this.pLife[i] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.26,
      map: this.engine.textures.particle,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.particlePoints = new THREE.Points(geo, mat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
  }

  _bindEvents() {
    window.addEventListener('mousedown', (e) => {
      if (!this.player.locked) return;
      if (e.button === 0) {
        this.triggerHeld = true;
        this._tryFire();
      } else if (e.button === 2) {
        e.preventDefault();
        this.adsHeld = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.triggerHeld = false;
      } else if (e.button === 2) {
        this.adsHeld = false;
      }
    });

    window.addEventListener('keydown', (e) => {
      if (!this.player.locked) return;
      if (e.code === 'Digit1') this.switchWeapon(0);
      else if (e.code === 'Digit2') this.switchWeapon(1);
      else if (e.code === 'KeyR' && !e.repeat) this.startReload();
    });

    window.addEventListener('wheel', (e) => {
      if (!this.player.locked) return;
      const now = performance.now();
      if (now < this.wheelLockUntil || Math.abs(e.deltaY) < 4) return;
      this.wheelLockUntil = now + 220;
      const next = (this.activeIndex + (e.deltaY > 0 ? 1 : -1) + this.weapons.length) % this.weapons.length;
      this.switchWeapon(next);
    }, { passive: true });

    document.addEventListener('pointerlockchange', () => {
      if (!this.player.locked) {
        this.triggerHeld = false;
        this.adsHeld = false;
      }
    });
  }

  switchWeapon(index) {
    if (index === this.activeIndex && !this.isSwapping) return;
    if (index === this.pendingIndex && this.isSwapping) return;

    this.pendingIndex = index;
    this.isSwapping = true;
    this.swapProgress = 0;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.audio?.playWeaponSwap();
  }

  _setVisibleWeapon(index) {
    this.activeIndex = index;
    for (let i = 0; i < this.weapons.length; i++) {
      this.weapons[i].mesh.visible = i === index;
    }
    const spec = this.weapons[index].spec;
    this.muzzleLight.color.setHex(spec.flashColor);
    if (this.viewmodel) {
      this.viewmodel.vmMuzzleLight.color.setHex(spec.flashColor);
      this.viewmodel.setActiveWeapon(spec.id);
    }
  }

  startReload() {
    if (this.isSwapping || this.isReloading || this.player.isRespawning) return;
    const w = this.weapons[this.activeIndex];
    if (w.ammo >= w.spec.magSize) return;

    this.isReloading = true;
    this.reloadTimer = 0;
    this.audio?.playReload(w.spec.id);

    if (w.spec.id === 'helios' && this.heliosHeat > 0.12) {
      this.engine.syncViewmodelCamera();
      w.parts.ventAnchor.getWorldPosition(this._vmPos);
      this.engine.viewmodelToWorld(this._vmPos, this._ventWorld);
      this._spawnBurst(this._ventWorld, 12, 1.4, 0.78, 0.20, 2.8, -1.6, 0.55);
      this.heliosHeat *= 0.25;
    }
  }

  _tryFire() {
    if (
      !this.player.locked ||
      this.player.isRespawning ||
      this.isSwapping ||
      this.isReloading ||
      this.fireCooldown > 0
    ) {
      return;
    }

    const w = this.weapons[this.activeIndex];
    if (w.ammo <= 0) {
      this.startReload();
      return;
    }

    const spec = w.spec;
    w.ammo -= 1;
    this.fireCooldown = spec.fireInterval;
    this.fireFlashTimer = 0.085;

    this.camera.updateMatrixWorld(true);
    this.engine.syncViewmodelCamera();
    w.parts.muzzle.getWorldPosition(this._vmPos);
    this.engine.viewmodelToWorld(this._vmPos, this._muzzleWorld);

    this.camera.getWorldDirection(this._camDir);
    this._camRight.crossVectors(this._camDir, this.camera.up).normalize();
    this._camUp.crossVectors(this._camRight, this._camDir).normalize();

    // Tighter precision spread when aiming down iron sights
    const effectiveSpread = spec.spread * (1.0 - this.adsBlend * (1.0 - spec.adsSpreadMult));
    const spreadX = (Math.random() - 0.5) * effectiveSpread;
    const spreadY = (Math.random() - 0.5) * effectiveSpread;
    this._shotDir
      .copy(this._camDir)
      .addScaledVector(this._camRight, spreadX)
      .addScaledVector(this._camUp, spreadY)
      .normalize();

    const hitWorld = this.world.raycastSurface(
      this.camera.position,
      this._shotDir,
      spec.maxRange,
      this._rayHit
    );
    const worldDist = hitWorld ? this._rayHit.distance : spec.maxRange;

    const hitCombat = this.combat
      ? this.combat.raycastTarget(this.camera.position, this._shotDir, worldDist, this._combatHit)
      : false;

    if (hitCombat) {
      this._tmpA.copy(this._combatHit.point);
    } else if (hitWorld) {
      this._tmpA.copy(this._rayHit.point);
    } else {
      this._tmpA.copy(this.camera.position).addScaledVector(this._shotDir, spec.maxRange);
    }

    if (spec.type === 'hitscan') {
      this._spawnTracer(this._muzzleWorld, this._tmpA, spec.accentHex);
      this.audio?.playVanguardShot();
      if (hitCombat) {
        const res = this.combat.applyHit(this._combatHit, spec.damage, this._shotDir);
        if (res.hit) {
          this.hitmarkerTimer = res.isCrit ? 0.19 : 0.11;
          this.hitmarkerCrit = res.isCrit;
        }
      } else if (hitWorld) {
        this._spawnImpactSparks(this._tmpA, this._shotDir, false);
      }
      this.boltReciprocate = 1.0;
    } else {
      this._spawnPlasmaBolt(this._muzzleWorld, this._tmpA, spec.boltSpeed, hitWorld || hitCombat, spec.damage);
      this.audio?.playHeliosShot(this.heliosHeat);
      this.heliosCylinderTarget += Math.PI / 3;
      this.heliosHeat = Math.min(1.0, this.heliosHeat + 0.28);
    }

    // Controlled viewmodel & camera recoil kick (tighter pitch kick when ADS so sight stays readable)
    const adsPitchScale = 1.0 - this.adsBlend * 0.45;
    const adsCamScale = 1.0 - this.adsBlend * 0.25;
    this.recoilZ = Math.min(0.11, this.recoilZ + spec.kickZ * (1.0 - this.adsBlend * 0.28));
    this.recoilPitch = Math.min(0.42, this.recoilPitch + spec.kickPitch * adsPitchScale);
    this.recoilRoll = (Math.random() - 0.5) * 0.08 * (1.0 - this.adsBlend * 0.65);

    const yawKick = (Math.random() - 0.5) * 2.0 * spec.recoilYaw * adsCamScale;
    this.player.applyRecoil(spec.recoilPitch * adsCamScale, yawKick);

    this.muzzleFlashTimer = 0.05;
    this.muzzleLight.intensity = spec.id === 'helios' ? 14 : 9;
    if (this.viewmodel) {
      this.viewmodel.vmMuzzleLight.intensity = spec.id === 'helios' ? 7.5 : 5.0;
    }
    w.parts.flash.visible = true;
    w.parts.flash.rotation.z = Math.random() * Math.PI * 2;
    const fScale = (0.85 + Math.random() * 0.35) * (1.0 - this.adsBlend * 0.25);
    w.parts.flash.scale.setScalar(fScale);

    if (w.ammo === 0) {
      this._autoReloadPending = true;
    }
  }

  _spawnTracer(start, end, colorHex) {
    for (let i = 0; i < this.tracers.length; i++) {
      const tr = this.tracers[i];
      if (!tr.active) {
        tr.active = true;
        tr.age = 0;
        tr.life = 0.11;
        const arr = tr.line.geometry.attributes.position.array;
        arr[0] = start.x; arr[1] = start.y; arr[2] = start.z;
        arr[3] = end.x;   arr[4] = end.y;   arr[5] = end.z;
        tr.line.geometry.attributes.position.needsUpdate = true;
        tr.line.material.color.setHex(colorHex).multiplyScalar(1.9);
        tr.line.material.opacity = 0.92;
        tr.line.visible = true;
        return;
      }
    }
  }

  _spawnPlasmaBolt(start, target, speed, willHit, damage = 54) {
    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      if (!b.active) {
        b.active = true;
        b.pos.copy(start);
        b.target.copy(target);
        b.dir.subVectors(target, start);
        const aimDist = b.dir.length();
        if (aimDist < 0.01) {
          b.active = false;
          return;
        }
        b.dir.divideScalar(aimDist);

        const hitW = this.world.raycastSurface(start, b.dir, 190, this._rayHit);
        b.maxDist = hitW ? this._rayHit.distance : 190;
        b.willHit = hitW;
        if (hitW) b.target.copy(this._rayHit.point);

        b.speed = speed;
        b.damage = damage;
        b.distTraveled = 0;

        b.mesh.position.copy(start);
        b.mesh.lookAt(target);
        b.mesh.visible = true;
        return;
      }
    }
  }

  _spawnImpactSparks(point, incomingDir, isThermal) {
    const count = isThermal ? 20 : 12;
    const baseSpeed = isThermal ? 8.2 : 6.2;

    const bx = -incomingDir.x * 0.65;
    const by = Math.max(0.35, -incomingDir.y * 0.5 + 0.55);
    const bz = -incomingDir.z * 0.65;

    for (let i = 0; i < count; i++) {
      const idx = this.pCursor;
      this.pCursor = (this.pCursor + 1) % MAX_PARTICLES;
      const i3 = idx * 3;

      this.pPos[i3] = point.x;
      this.pPos[i3 + 1] = point.y;
      this.pPos[i3 + 2] = point.z;

      const spd = baseSpeed * (0.45 + Math.random() * 0.85);
      this.pVel[i3] = (bx + (Math.random() - 0.5) * 1.5) * spd;
      this.pVel[i3 + 1] = (by + Math.random() * 1.1) * spd;
      this.pVel[i3 + 2] = (bz + (Math.random() - 0.5) * 1.5) * spd;

      if (isThermal) {
        const hot = Math.random();
        this.pBaseCol[i3] = 1.5;
        this.pBaseCol[i3 + 1] = 0.72 + hot * 0.66;
        this.pBaseCol[i3 + 2] = 0.12 + hot * 0.35;
        this.pLife[idx] = 0.28 + Math.random() * 0.28;
        this.pGravity[idx] = 13.5;
      } else {
        const bright = Math.random();
        this.pBaseCol[i3] = 0.75 + bright * 0.65;
        this.pBaseCol[i3 + 1] = 1.15 + bright * 0.25;
        this.pBaseCol[i3 + 2] = 1.45;
        this.pLife[idx] = 0.20 + Math.random() * 0.22;
        this.pGravity[idx] = 16.0;
      }

      this.pCol[i3] = this.pBaseCol[i3];
      this.pCol[i3 + 1] = this.pBaseCol[i3 + 1];
      this.pCol[i3 + 2] = this.pBaseCol[i3 + 2];
      this.pAge[idx] = 0;
    }
  }

  _spawnBurst(origin, count, r, g, b, speed, gravity, life) {
    for (let i = 0; i < count; i++) {
      const idx = this.pCursor;
      this.pCursor = (this.pCursor + 1) % MAX_PARTICLES;
      const i3 = idx * 3;

      this.pPos[i3] = origin.x + (Math.random() - 0.5) * 0.06;
      this.pPos[i3 + 1] = origin.y + (Math.random() - 0.5) * 0.04;
      this.pPos[i3 + 2] = origin.z + (Math.random() - 0.5) * 0.06;

      this.pVel[i3] = (Math.random() - 0.5) * speed;
      this.pVel[i3 + 1] = (0.4 + Math.random() * 0.8) * speed;
      this.pVel[i3 + 2] = (Math.random() - 0.5) * speed;

      this.pBaseCol[i3] = r;
      this.pBaseCol[i3 + 1] = g;
      this.pBaseCol[i3 + 2] = b;
      this.pCol[i3] = r;
      this.pCol[i3 + 1] = g;
      this.pCol[i3 + 2] = b;

      this.pAge[idx] = 0;
      this.pLife[idx] = life * (0.65 + Math.random() * 0.5);
      this.pGravity[idx] = gravity;
    }
  }

  update(dt) {
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.fireFlashTimer > 0) this.fireFlashTimer = Math.max(0, this.fireFlashTimer - dt);
    if (this.hitmarkerTimer > 0) this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);

    if (this._autoReloadPending && this.fireCooldown <= 0.05) {
      this._autoReloadPending = false;
      this.startReload();
    }

    if (this.triggerHeld && this.player.locked && !this.isReloading && !this.isSwapping) {
      if (this.fireCooldown <= 0) {
        this._tryFire();
      }
    }

    // Smooth Iron-Sight ADS state (auto-yields during reload, swap, grapple, or respawn)
    const canAds =
      this.adsHeld &&
      this.player.locked &&
      !this.player.isRespawning &&
      !this.player.isGrappling &&
      !this.isReloading &&
      !this.isSwapping;

    if (canAds !== this.isAiming) {
      this.isAiming = canAds;
      this.audio?.playAdsToggle(canAds);
    }

    const adsTarget = canAds ? 1.0 : 0.0;
    this.adsBlend += (adsTarget - this.adsBlend) * (1.0 - Math.exp(-15.5 * dt));
    if (this.adsBlend < 0.002) this.adsBlend = 0;
    else if (this.adsBlend > 0.998) this.adsBlend = 1;

    const activeSpec = this.weapons[this.activeIndex].spec;
    this.player.setAdsState(this.adsBlend, activeSpec.adsFov);
    this.engine.setViewmodelFov(60 + (activeSpec.adsVmFov - 60) * this.adsBlend);

    // Update swap state machine
    let swapDropY = 0;
    let swapTiltX = 0;
    if (this.isSwapping) {
      const prev = this.swapProgress;
      this.swapProgress += dt / this.swapDuration;
      if (prev < 0.5 && this.swapProgress >= 0.5) {
        this._setVisibleWeapon(this.pendingIndex);
      }
      if (this.swapProgress >= 1.0) {
        this.isSwapping = false;
        this.swapProgress = 0;
      } else {
        const arc = Math.sin(this.swapProgress * Math.PI);
        swapDropY = -0.26 * arc;
        swapTiltX = -0.45 * arc;
      }
    }

    // Update reload animation
    const w = this.weapons[this.activeIndex];
    let reloadDropY = 0;
    let reloadRoll = 0;
    let reloadPitch = 0;
    let reloadProg = 0;

    if (this.isReloading) {
      this.reloadTimer += dt;
      reloadProg = Math.min(1.0, this.reloadTimer / w.spec.reloadTime);
      const envelope = Math.sin(reloadProg * Math.PI);

      if (w.spec.id === 'vanguard') {
        reloadDropY = -0.055 * envelope;
        reloadRoll = 0.28 * envelope;
        reloadPitch = 0.14 * envelope;
        const magOut = Math.sin(Math.max(0, Math.min(1, (reloadProg - 0.12) / 0.72)) * Math.PI);
        w.parts.magazine.position.y = w.parts.magBaseY - magOut * 0.24;
      } else {
        reloadDropY = -0.045 * envelope;
        reloadRoll = 0.52 * envelope;
        reloadPitch = 0.18 * envelope;
        const swing = Math.sin(Math.max(0, Math.min(1, (reloadProg - 0.10) / 0.78)) * Math.PI);
        w.parts.cylinderPivot.rotation.z = swing * 0.85;
        this.heliosCylinderTarget += dt * 7.5 * swing;
      }

      if (this.reloadTimer >= w.spec.reloadTime) {
        w.ammo = w.spec.magSize;
        this.isReloading = false;
        this.reloadTimer = 0;
        if (w.spec.id === 'vanguard') {
          w.parts.magazine.position.y = w.parts.magBaseY;
        } else {
          w.parts.cylinderPivot.rotation.z = 0;
        }
      }
    }

    this._updateWeaponMechanics(dt);
    this._updateViewmodelTransform(dt, swapDropY + reloadDropY, swapTiltX + reloadPitch, reloadRoll);
    this._updateVFX(dt);

    // Refresh HUD snapshot
    const h = this.hudState;
    h.activeIndex = this.activeIndex;
    h.name = w.spec.name;
    h.role = w.spec.role;
    h.ammo = w.ammo;
    h.magSize = w.spec.magSize;
    h.isReloading = this.isReloading;
    h.reloadProgress = reloadProg;
    h.heat = w.spec.id === 'helios' ? this.heliosHeat : 0;
    h.adsBlend = this.adsBlend;
    h.firingPulse = this.fireFlashTimer > 0;
    h.hitmarkerActive = this.hitmarkerTimer > 0;
    h.hitmarkerCrit = this.hitmarkerCrit;
  }

  _updateWeaponMechanics(dt) {
    const vanParts = this.weapons[0].parts;
    if (this.boltReciprocate > 0.001) {
      this.boltReciprocate *= Math.exp(-20.0 * dt);
      vanParts.bolt.position.z = vanParts.boltBaseZ + this.boltReciprocate * 0.085;
    } else {
      vanParts.bolt.position.z = vanParts.boltBaseZ;
    }

    const helParts = this.weapons[1].parts;
    this.heliosCylinderAngle += (this.heliosCylinderTarget - this.heliosCylinderAngle) * (1.0 - Math.exp(-16.0 * dt));
    helParts.cylinderSpin.rotation.z = this.heliosCylinderAngle;

    if (this.heliosHeat > 0) {
      this.heliosHeat = Math.max(0, this.heliosHeat - dt * 0.22);
    }
    this.matHeliosCore.emissiveIntensity = 1.65 + this.heliosHeat * 3.0;

    if (this.activeIndex === 1 && this.heliosHeat > 0.16 && !this.isSwapping) {
      this.ventAccum += dt * (4 + this.heliosHeat * 14);
      if (this.ventAccum >= 1.0) {
        this.ventAccum -= 1.0;
        this.engine.syncViewmodelCamera();
        helParts.ventAnchor.getWorldPosition(this._vmPos);
        this.engine.viewmodelToWorld(this._vmPos, this._ventWorld);
        this._spawnBurst(this._ventWorld, 1, 1.35, 0.78, 0.20, 0.75, -1.8, 0.42);
      }
    }
  }

  _updateViewmodelTransform(dt, extraY, extraPitch, extraRoll) {
    const spec = this.weapons[this.activeIndex].spec;
    const adsDamp = 1.0 - this.adsBlend * 0.78; // Rock-steady sights when zoomed

    // 1. Mouse-look inertia sway
    this.player.consumeLookDeltas(this._lookDelta);
    const targetSwayX = Math.max(-0.032, Math.min(0.032, -this._lookDelta.x * 0.00055)) * adsDamp;
    const targetSwayY = Math.max(-0.024, Math.min(0.024, this._lookDelta.y * 0.00055)) * adsDamp;
    const swayLerp = 1.0 - Math.exp(-11.0 * dt);
    this.swayX += (targetSwayX - this.swayX) * swayLerp;
    this.swayY += (targetSwayY - this.swayY) * swayLerp;

    // 2. Smooth figure-8 walk / sprint bob
    const horizSpeed = Math.hypot(this.player.velocity.x, this.player.velocity.z);
    const bobTargetAmp = this.player.grounded && !this.player.isSliding && horizSpeed > 0.6
      ? (this.player.isSprinting ? 0.014 : 0.0075) * adsDamp
      : 0;
    this.bobAmp += (bobTargetAmp - this.bobAmp) * (1.0 - Math.exp(-10.0 * dt));
    if (bobTargetAmp > 0) {
      this.bobPhase += dt * (this.player.isSprinting ? 11.8 : 8.4);
    }
    const bobX = Math.cos(this.bobPhase * 0.5) * this.bobAmp;
    const bobY = Math.abs(Math.sin(this.bobPhase * 0.5)) * -this.bobAmp * 1.15;

    // 3. Jump / fall vertical inertia
    const targetAirY = this.player.grounded
      ? 0
      : Math.max(-0.035, Math.min(0.03, -this.player.velocity.y * 0.0024)) * adsDamp;
    this.airOffsetY += (targetAirY - this.airOffsetY) * (1.0 - Math.exp(-9.0 * dt));

    // 4. Stylized slide cant (softens cleanly if aiming mid-slide)
    const targetSlide = this.player.isSliding ? (1.0 - this.adsBlend * 0.72) : 0.0;
    this.slideTilt += (targetSlide - this.slideTilt) * (1.0 - Math.exp(-11.0 * dt));

    // 5. Recoil spring recovery
    const recDamp = Math.exp(-14.5 * dt);
    this.recoilZ *= recDamp;
    this.recoilPitch *= Math.exp(-12.5 * dt);
    this.recoilRoll *= recDamp;

    // Blend smoothly between hip-fire rest position and optically centered iron-sight ADS position
    const a = this.adsBlend;
    const baseX = spec.basePos.x + (spec.adsPos.x - spec.basePos.x) * a;
    const baseY = spec.basePos.y + (spec.adsPos.y - spec.basePos.y) * a;
    const baseZ = spec.basePos.z + (spec.adsPos.z - spec.basePos.z) * a;

    this.weaponRig.position.set(
      baseX + this.swayX + bobX - this.slideTilt * 0.035,
      baseY + this.swayY + bobY + this.airOffsetY + extraY - this.slideTilt * 0.025,
      baseZ + this.recoilZ
    );

    this.weaponRig.rotation.set(
      this.recoilPitch + extraPitch + this.swayY * 1.4,
      this.swayX * 1.8,
      this.recoilRoll + extraRoll + this.slideTilt * 0.34 - this.swayX * 1.5
    );
  }

  _updateVFX(dt) {
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      const decay = Math.exp(-38.0 * dt);
      this.muzzleLight.intensity *= decay;
      if (this.viewmodel) this.viewmodel.vmMuzzleLight.intensity *= decay;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleLight.intensity = 0;
        if (this.viewmodel) this.viewmodel.vmMuzzleLight.intensity = 0;
        this.weapons[0].parts.flash.visible = false;
        this.weapons[1].parts.flash.visible = false;
      }
    }

    for (let i = 0; i < this.tracers.length; i++) {
      const tr = this.tracers[i];
      if (!tr.active) continue;
      tr.age += dt;
      if (tr.age >= tr.life) {
        tr.active = false;
        tr.line.visible = false;
      } else {
        const t = 1.0 - tr.age / tr.life;
        tr.line.material.opacity = t * t * 0.92;
      }
    }

    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i];
      if (!b.active) continue;

      const step = b.speed * dt;
      this._prevBoltPos.copy(b.pos);

      if (this.combat && this.combat.raycastTarget(this._prevBoltPos, b.dir, step + 0.55, this._combatHit)) {
        b.active = false;
        b.mesh.visible = false;
        const res = this.combat.applyHit(this._combatHit, b.damage, b.dir);
        if (res.hit) {
          this.hitmarkerTimer = res.isCrit ? 0.22 : 0.13;
          this.hitmarkerCrit = res.isCrit;
        }
        this._spawnImpactSparks(this._combatHit.point, b.dir, true);
        continue;
      }

      b.distTraveled += step;
      if (b.distTraveled >= b.maxDist) {
        b.active = false;
        b.mesh.visible = false;
        if (b.willHit) {
          this._spawnImpactSparks(b.target, b.dir, true);
        }
      } else {
        b.pos.addScaledVector(b.dir, step);
        b.mesh.position.copy(b.pos);
      }
    }

    let anyActive = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const life = this.pLife[i];
      if (life <= 0) continue;

      anyActive = true;
      this.pAge[i] += dt;
      const i3 = i * 3;

      if (this.pAge[i] >= life) {
        this.pLife[i] = 0;
        this.pPos[i3 + 1] = -9999;
        this.pCol[i3] = 0;
        this.pCol[i3 + 1] = 0;
        this.pCol[i3 + 2] = 0;
        continue;
      }

      const drag = Math.exp(-3.2 * dt);
      this.pVel[i3] *= drag;
      this.pVel[i3 + 1] = this.pVel[i3 + 1] * drag - this.pGravity[i] * dt;
      this.pVel[i3 + 2] *= drag;

      this.pPos[i3] += this.pVel[i3] * dt;
      this.pPos[i3 + 1] += this.pVel[i3 + 1] * dt;
      this.pPos[i3 + 2] += this.pVel[i3 + 2] * dt;

      const fade = 1.0 - this.pAge[i] / life;
      this.pCol[i3] = this.pBaseCol[i3] * fade;
      this.pCol[i3 + 1] = this.pBaseCol[i3 + 1] * fade;
      this.pCol[i3 + 2] = this.pBaseCol[i3 + 2] * fade;
    }

    if (anyActive) {
      this.particlePoints.geometry.attributes.position.needsUpdate = true;
      this.particlePoints.geometry.attributes.color.needsUpdate = true;
    }
  }
}
