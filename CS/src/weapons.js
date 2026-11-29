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
    fireInterval: 0.25,     // Rhythmic ~240 RPM deliberate cadence
    reloadTime: 1.5,
    maxRange: 210,
    spread: 0.0022,
    recoilPitch: 0.022,
    recoilYaw: 0.007,
    kickZ: 0.048,
    kickPitch: 0.09,
    accentHex: 0x6ee7ff,
    flashColor: 0x8be0ff,
    basePos: new THREE.Vector3(0.18, -0.155, -0.33),
  },
  {
    id: 'helios',
    code: '02',
    name: 'HELIOS-4',
    role: 'THERMAL REVOLVER',
    type: 'projectile',
    damage: 54,
    boltSpeed: 135,         // Fast visible thermal plasma bolt
    magSize: 6,
    fireInterval: 0.56,     // Heavy, punchy hand-cannon cadence
    reloadTime: 1.9,
    maxRange: 190,
    spread: 0.0028,
    recoilPitch: 0.068,
    recoilYaw: 0.022,
    kickZ: 0.072,
    kickPitch: 0.26,
    accentHex: 0xff8c1a,
    flashColor: 0xff9429,
    basePos: new THREE.Vector3(0.17, -0.15, -0.32),
  },
];

const MAX_TRACERS = 10;
const MAX_BOLTS = 8;
const MAX_PARTICLES = 180;

export class WeaponSystem {
  constructor(engine, world, player, combat = null, fx = null, audio = null) {
    this.engine = engine;
    this.scene = engine.scene;
    this.camera = engine.camera;
    this.world = world;
    this.player = player;
    this.combat = combat;
    this.fx = fx;
    this.audio = audio;

    // Ensure camera is in scene graph so child viewmodels & muzzle light render
    if (!this.camera.parent) {
      this.scene.add(this.camera);
    }

    // Per-weapon mutable runtime state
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

    // Firing, reload & hitmarker timers
    this.triggerHeld = false;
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
      emissive: 0x45d6ff,
      emissiveIntensity: 2.4,
      roughness: 0.25,
    });

    this.matAmberGlow = new THREE.MeshStandardMaterial({
      color: 0xff8c1a,
      emissive: 0xff7700,
      emissiveIntensity: 1.6,
      roughness: 0.3,
    });

    this.matHeliosCore = new THREE.MeshStandardMaterial({
      color: 0xff9e3b,
      emissive: 0xff6a00,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
  }

  _buildViewmodels() {
    // Rig hierarchy: camera -> weaponRoot -> weaponRig -> [vanguardGroup, heliosGroup]
    this.weaponRoot = new THREE.Group();
    this.weaponRig = new THREE.Group();
    this.weaponRig.scale.setScalar(0.42);
    this.weaponRoot.add(this.weaponRig);
    this.camera.add(this.weaponRoot);

    this.weapons[0].parts = this._buildVanguardModel();
    this.weapons[0].mesh = this.weapons[0].parts.group;
    this.weaponRig.add(this.weapons[0].mesh);

    this.weapons[1].parts = this._buildHeliosModel();
    this.weapons[1].mesh = this.weapons[1].parts.group;
    this.weaponRig.add(this.weapons[1].mesh);
  }

  /**
   * [1] VANGUARD-7 — Angular sci-fi kinetic scout rifle with glowing cyan sights.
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

    // Main upper receiver & shroud
    box(0.088, 0.095, 0.44, this.matLight, 0, 0.015, -0.06);
    // Lower dark chassis
    box(0.074, 0.068, 0.36, this.matDark, 0, -0.048, -0.02);
    // Rear compact stock block
    box(0.072, 0.092, 0.20, this.matDark, 0, -0.012, 0.22);
    // Angled pistol grip
    box(0.056, 0.14, 0.064, this.matDark, 0, -0.125, 0.10, 0.26);

    // Forend barrel shroud + side vent ribs
    box(0.076, 0.078, 0.26, this.matMid, 0, 0.012, -0.34);
    box(0.086, 0.022, 0.19, this.matDark, 0, 0.016, -0.34);

    // Fluted precision barrel & muzzle brake
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.022, 0.32, 8),
      this.matGunmetal
    );
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.024, -0.53);
    g.add(barrel);

    box(0.046, 0.048, 0.075, this.matDark, 0, 0.024, -0.66);

    // Reciprocating side charging bolt
    const bolt = box(0.024, 0.022, 0.075, this.matGunmetal, 0.048, 0.028, -0.02);

    // Detachable forward scout magazine (animated during reload)
    const magazine = box(0.052, 0.165, 0.082, this.matDark, 0, -0.14, -0.16, -0.14);

    // Top rail & hooded cyan iron/holo sight
    box(0.044, 0.016, 0.30, this.matDark, 0, 0.068, -0.08);
    box(0.010, 0.046, 0.075, this.matDark, -0.026, 0.092, -0.04);
    box(0.010, 0.046, 0.075, this.matDark, 0.026, 0.092, -0.04);
    box(0.062, 0.009, 0.075, this.matDark, 0, 0.114, -0.04);
    // Glowing cyan iron-sight posts & center reticle pip
    box(0.006, 0.024, 0.012, this.matCyanGlow, -0.016, 0.086, -0.04);
    box(0.006, 0.024, 0.012, this.matCyanGlow, 0.016, 0.086, -0.04);
    box(0.006, 0.006, 0.006, this.matCyanGlow, 0, 0.094, -0.04);
    // Front cyan sight blade + subtle side telemetry strip
    box(0.007, 0.026, 0.016, this.matCyanGlow, 0, 0.078, -0.44);
    box(0.008, 0.014, 0.11, this.matCyanGlow, -0.044, 0.032, -0.08);

    // Muzzle anchor & stylized flash mesh
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.024, -0.71);
    g.add(muzzle);

    const flash = this._createMuzzleFlashMesh(0x8be0ff, 0.16);
    muzzle.add(flash);

    return {
      group: g,
      muzzle,
      flash,
      bolt,
      boltBaseZ: -0.02,
      magazine,
      magBaseY: -0.14,
    };
  }

  /**
   * [2] HELIOS-4 — Brutalist thermal heavy revolver with glowing amber cylinder.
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

    // Heavy lower frame & rear receiver bridge
    box(0.082, 0.078, 0.17, this.matDark, 0, -0.018, 0.03);
    // Top strap over cylinder
    box(0.078, 0.026, 0.25, this.matMid, 0, 0.076, -0.08);
    // Chunky angled grip with amber pommel accent
    box(0.064, 0.165, 0.078, this.matDark, 0, -0.12, 0.095, 0.30);
    box(0.068, 0.02, 0.082, this.matAmberGlow, 0, -0.19, 0.115, 0.30);
    // Exposed hammer spur
    box(0.024, 0.036, 0.044, this.matGunmetal, 0, 0.056, 0.105, -0.45);

    // Swing-out cylinder pivot group (swings left on reload, rotates 60° per shot)
    const cylinderPivot = new THREE.Group();
    cylinderPivot.position.set(-0.044, 0.008, -0.095);
    g.add(cylinderPivot);

    const cylinderSpin = new THREE.Group();
    cylinderSpin.position.set(0.044, 0.01, 0);
    cylinderPivot.add(cylinderSpin);

    // Glowing thermal inner core
    const thermalCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.128, 12),
      this.matHeliosCore
    );
    thermalCore.rotation.x = Math.PI * 0.5;
    cylinderSpin.add(thermalCore);

    // Armored hexagonal cage ribs around glowing core so amber energy gleams through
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

    // Thick industrial barrel & heavy under-lug heat sink
    box(0.074, 0.082, 0.28, this.matLight, 0, 0.026, -0.32);
    box(0.058, 0.048, 0.24, this.matDark, 0, -0.036, -0.30);
    // Barrel bore recess
    const bore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.04, 8),
      this.matAmberGlow
    );
    bore.rotation.x = Math.PI * 0.5;
    bore.position.set(0, 0.036, -0.455);
    g.add(bore);

    // Side thermal cooling louvers (glowing amber strips)
    box(0.080, 0.012, 0.15, this.matHeliosCore, 0, 0.012, -0.31);
    // Rear & front glowing amber iron sights
    box(0.010, 0.020, 0.014, this.matAmberGlow, -0.020, 0.098, 0.02);
    box(0.010, 0.020, 0.014, this.matAmberGlow, 0.020, 0.098, 0.02);
    box(0.009, 0.026, 0.020, this.matAmberGlow, 0, 0.082, -0.42);

    // Heat-vent anchor above the cylinder
    const ventAnchor = new THREE.Object3D();
    ventAnchor.position.set(0, 0.085, -0.10);
    g.add(ventAnchor);

    // Muzzle anchor & bright amber flash mesh
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.036, -0.49);
    g.add(muzzle);

    const flash = this._createMuzzleFlashMesh(0xff9c33, 0.24);
    muzzle.add(flash);

    return {
      group: g,
      muzzle,
      flash,
      ventAnchor,
      cylinderPivot,
      cylinderSpin,
    };
  }

  _createMuzzleFlashMesh(colorHex, size) {
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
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
        color: 0x8be0ff,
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
      color: 0xfff0c2,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xff8c1a,
      transparent: true,
      opacity: 0.55,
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
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.triggerHeld = false;
      }
    });

    // Q is dedicated to Scanner Ping; swap weapons with 1, 2, or Mouse Wheel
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
  }

  startReload() {
    if (this.isSwapping || this.isReloading || this.player.isRespawning) return;
    const w = this.weapons[this.activeIndex];
    if (w.ammo >= w.spec.magSize) return;

    this.isReloading = true;
    this.reloadTimer = 0;
    this.audio?.playReload(w.spec.id);

    // Helios-4 dumps accumulated cylinder heat in a thermal purge burst
    if (w.spec.id === 'helios' && this.heliosHeat > 0.12) {
      this.camera.updateMatrixWorld(true);
      w.parts.ventAnchor.getWorldPosition(this._ventWorld);
      this._spawnBurst(this._ventWorld, 12, 1.0, 0.56, 0.14, 2.8, -1.6, 0.55);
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

    // Update camera/viewmodel world matrices so muzzle position is frame-exact
    this.camera.updateMatrixWorld(true);
    w.parts.muzzle.getWorldPosition(this._muzzleWorld);

    // Compute aimed shot direction with tiny crisp weapon dispersion
    this.camera.getWorldDirection(this._camDir);
    this._camRight.crossVectors(this._camDir, this.camera.up).normalize();
    this._camUp.crossVectors(this._camRight, this._camDir).normalize();

    const spreadX = (Math.random() - 0.5) * spec.spread;
    const spreadY = (Math.random() - 0.5) * spec.spread;
    this._shotDir
      .copy(this._camDir)
      .addScaledVector(this._camRight, spreadX)
      .addScaledVector(this._camUp, spreadY)
      .normalize();

    // Raycast world geometry AND combat targets from reticle center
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
      // VANGUARD-7: instant kinetic tracer + armor/weak-point hit registration
      this.audio?.playVanguardShot();
      this._spawnTracer(this._muzzleWorld, this._tmpA, spec.accentHex);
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
      // HELIOS-4: fast thermal plasma bolt aimed at crosshair target, with live flight collision
      this.audio?.playHeliosShot(this.heliosHeat);
      this._spawnPlasmaBolt(this._muzzleWorld, this._tmpA, spec.boltSpeed, hitWorld || hitCombat, spec.damage);
      this.heliosCylinderTarget += Math.PI / 3;
      this.heliosHeat = Math.min(1.0, this.heliosHeat + 0.28);
    }

    // Punchy viewmodel recoil kick + camera recoil kick
    this.recoilZ = Math.min(0.11, this.recoilZ + spec.kickZ);
    this.recoilPitch = Math.min(0.42, this.recoilPitch + spec.kickPitch);
    this.recoilRoll = (Math.random() - 0.5) * 0.08;

    const yawKick = (Math.random() - 0.5) * 2.0 * spec.recoilYaw;
    this.player.applyRecoil(spec.recoilPitch, yawKick);

    // Muzzle flash light & sprite
    this.muzzleFlashTimer = 0.048;
    this.muzzleLight.intensity = spec.id === 'helios' ? 14 : 9;
    w.parts.flash.visible = true;
    w.parts.flash.rotation.z = Math.random() * Math.PI * 2;
    const fScale = 0.85 + Math.random() * 0.35;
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
        tr.line.material.color.setHex(colorHex);
        tr.line.material.opacity = 0.9;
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

        // Compute world stop distance along the actual muzzle-to-target ray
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
        this.pBaseCol[i3] = 1.0;
        this.pBaseCol[i3 + 1] = 0.48 + hot * 0.44;
        this.pBaseCol[i3 + 2] = 0.08 + hot * 0.25;
        this.pLife[idx] = 0.28 + Math.random() * 0.28;
        this.pGravity[idx] = 13.5;
      } else {
        const bright = Math.random();
        this.pBaseCol[i3] = 0.55 + bright * 0.45;
        this.pBaseCol[i3 + 1] = 0.88 + bright * 0.12;
        this.pBaseCol[i3 + 2] = 1.0;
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
    // Timers
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.fireFlashTimer > 0) this.fireFlashTimer = Math.max(0, this.fireFlashTimer - dt);
    if (this.hitmarkerTimer > 0) this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);

    // Trigger auto-reload shortly after emptying a magazine
    if (this._autoReloadPending && this.fireCooldown <= 0.05) {
      this._autoReloadPending = false;
      this.startReload();
    }

    // Slow-auto hold support (strictly paced by fireInterval)
    if (this.triggerHeld && this.player.locked && !this.isReloading && !this.isSwapping) {
      if (this.fireCooldown <= 0) {
        this._tryFire();
      }
    }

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
        reloadDropY = -0.06 * envelope;
        reloadRoll = 0.28 * envelope;
        reloadPitch = 0.14 * envelope;
        const magOut = Math.sin(Math.max(0, Math.min(1, (reloadProg - 0.12) / 0.72)) * Math.PI);
        w.parts.magazine.position.y = w.parts.magBaseY - magOut * 0.24;
      } else {
        reloadDropY = -0.05 * envelope;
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

    // Refresh HUD state snapshot
    const h = this.hudState;
    h.activeIndex = this.activeIndex;
    h.name = w.spec.name;
    h.role = w.spec.role;
    h.ammo = w.ammo;
    h.magSize = w.spec.magSize;
    h.isReloading = this.isReloading;
    h.reloadProgress = reloadProg;
    h.heat = w.spec.id === 'helios' ? this.heliosHeat : 0;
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
    this.matHeliosCore.emissiveIntensity = 1.25 + this.heliosHeat * 2.8;

    // Emit rising thermal heat-vent wisps when Helios cylinder is hot & equipped
    if (this.activeIndex === 1 && this.heliosHeat > 0.16 && !this.isSwapping) {
      this.ventAccum += dt * (4 + this.heliosHeat * 14);
      if (this.ventAccum >= 1.0) {
        this.ventAccum -= 1.0;
        this.camera.updateMatrixWorld(true);
        helParts.ventAnchor.getWorldPosition(this._ventWorld);
        this._spawnBurst(this._ventWorld, 1, 1.0, 0.58, 0.16, 0.75, -1.8, 0.42);
      }
    }
  }

  _updateViewmodelTransform(dt, extraY, extraPitch, extraRoll) {
    const spec = this.weapons[this.activeIndex].spec;

    // 1. Mouse-look inertia sway
    this.player.consumeLookDeltas(this._lookDelta);
    const targetSwayX = Math.max(-0.032, Math.min(0.032, -this._lookDelta.x * 0.00055));
    const targetSwayY = Math.max(-0.024, Math.min(0.024, this._lookDelta.y * 0.00055));
    const swayLerp = 1.0 - Math.exp(-11.0 * dt);
    this.swayX += (targetSwayX - this.swayX) * swayLerp;
    this.swayY += (targetSwayY - this.swayY) * swayLerp;

    // 2. Smooth figure-8 walk / sprint bob
    const horizSpeed = Math.hypot(this.player.velocity.x, this.player.velocity.z);
    const bobTargetAmp = this.player.grounded && !this.player.isSliding && horizSpeed > 0.6
      ? (this.player.isSprinting ? 0.014 : 0.0075)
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
      : Math.max(-0.035, Math.min(0.03, -this.player.velocity.y * 0.0024));
    this.airOffsetY += (targetAirY - this.airOffsetY) * (1.0 - Math.exp(-9.0 * dt));

    // 4. Stylized slide cant
    const targetSlide = this.player.isSliding ? 1.0 : 0.0;
    this.slideTilt += (targetSlide - this.slideTilt) * (1.0 - Math.exp(-11.0 * dt));

    // 5. Recoil spring recovery
    const recDamp = Math.exp(-14.5 * dt);
    this.recoilZ *= recDamp;
    this.recoilPitch *= Math.exp(-12.5 * dt);
    this.recoilRoll *= recDamp;

    this.weaponRig.position.set(
      spec.basePos.x + this.swayX + bobX - this.slideTilt * 0.035,
      spec.basePos.y + this.swayY + bobY + this.airOffsetY + extraY - this.slideTilt * 0.025,
      spec.basePos.z + this.recoilZ
    );

    this.weaponRig.rotation.set(
      this.recoilPitch + extraPitch + this.swayY * 1.4,
      this.swayX * 1.8,
      this.recoilRoll + extraRoll + this.slideTilt * 0.34 - this.swayX * 1.5
    );
  }

  _updateVFX(dt) {
    // 1. Muzzle flash decay
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      this.muzzleLight.intensity *= Math.exp(-38.0 * dt);
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleLight.intensity = 0;
        this.weapons[0].parts.flash.visible = false;
        this.weapons[1].parts.flash.visible = false;
      }
    }

    // 2. Kinetic tracer beam fade
    for (let i = 0; i < this.tracers.length; i++) {
      const tr = this.tracers[i];
      if (!tr.active) continue;
      tr.age += dt;
      if (tr.age >= tr.life) {
        tr.active = false;
        tr.line.visible = false;
      } else {
        const t = 1.0 - tr.age / tr.life;
        tr.line.material.opacity = t * t * 0.9;
      }
    }

    // 3. Thermal plasma bolts in flight (live collision against enemies & canisters)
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

    // 4. Pooled impact sparks & thermal vent particles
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
