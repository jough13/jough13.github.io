import * as THREE from 'three';
import { getTerrainHeight } from './world.js';

const CRIT_MULTIPLIER = 2.5;
const MAX_ENEMY_PROJ = 24;
const MAX_ORBS = 18;
const AMBER_HEX = 0xff8c1a;

// Three distinct basin encampments with chill exploration spacing from spawn (0, 48)
const ENCOUNTER_ZONES = [
  {
    id: 'east-outpost',
    anchor: { x: 26, z: -14 },
    aggroRadius: 50,
    units: [
      { type: 'strider', dx: -8, dz: 6 },
      { type: 'wasp', dx: 6, dz: -6 },
    ],
    canisters: [
      { dx: -11, dz: 3 },
      { dx: 3, dz: -9 },
    ],
  },
  {
    id: 'west-aqueduct',
    anchor: { x: -54, z: -34 },
    aggroRadius: 54,
    units: [
      { type: 'strider', dx: 4, dz: 6 },
      { type: 'wasp', dx: -10, dz: -6 },
      { type: 'wasp', dx: 11, dz: -10 },
    ],
    canisters: [
      { dx: 0, dz: 9 },
      { dx: -12, dz: -2 },
      { dx: 9, dz: -7 },
    ],
  },
  {
    id: 'relay-spire',
    anchor: { x: -6, z: -76 },
    aggroRadius: 56,
    units: [
      { type: 'strider', dx: -14, dz: 10 },
      { type: 'strider', dx: 14, dz: 8 },
      { type: 'wasp', dx: 0, dz: 16 },
      { type: 'wasp', dx: 8, dz: -12 },
    ],
    canisters: [
      { dx: -10, dz: 13 },
      { dx: 11, dz: 12 },
      { dx: -2, dz: -8 },
    ],
  },
];

export class CombatManager {
  constructor(engine, world, player, fx, audio = null) {
    this.engine = engine;
    this.scene = engine.scene;
    this.camera = engine.camera;
    this.world = world;
    this.player = player;
    this.fx = fx;
    this.audio = audio;

    this.enemies = [];
    this.canisters = [];
    this.hitMeshes = []; // Flat list of alive raycastable hitboxes
    this.bossEnemy = null;
    this._onBossDefeated = null;

    // Pre-allocated scratch objects (zero per-frame allocations)
    this._raycaster = new THREE.Raycaster();
    this._rayHits = [];
    this._playerCenter = new THREE.Vector3();
    this._toPlayer = new THREE.Vector3();
    this._tmpA = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();
    this._elapsed = 0;

    this.hudState = {
      hostilesRemaining: 0,
      totalHostiles: 0,
      canistersRemaining: 0,
      bossActive: false,
      bossName: 'APEX WARDEN // RELIC COLOSSUS',
      bossHpPct: 0,
    };

    this._createMaterials();
    this._initEnemyProjectiles();
    this._initOverdriveOrbs();
    this._spawnEncounters();
    this._rebuildHitMeshes();
    this._syncHudState();
  }

  _createMaterials() {
    const grad = this.engine.toonGradient;
    const panelTex = this.engine.textures.industrial;

    this.matSlateArmor = new THREE.MeshToonMaterial({
      color: 0x4b5b6b,
      map: panelTex,
      gradientMap: grad,
    });

    this.matDarkFrame = new THREE.MeshToonMaterial({
      color: 0x26313c,
      map: panelTex,
      gradientMap: grad,
    });

    this.matWaspHull = new THREE.MeshToonMaterial({
      color: 0x7b8d9c,
      map: panelTex,
      gradientMap: grad,
    });

    this.matRust = new THREE.MeshToonMaterial({
      color: 0x7d4431,
      map: panelTex,
      gradientMap: grad,
    });

    this.matThrusterIce = new THREE.MeshStandardMaterial({
      color: 0x8be0ff,
      emissive: 0x45c8ff,
      emissiveIntensity: 1.8,
      roughness: 0.3,
    });

    this.matCanisterBand = new THREE.MeshStandardMaterial({
      color: AMBER_HEX,
      emissive: 0xff6e00,
      emissiveIntensity: 2.3,
      roughness: 0.25,
    });

    this.matFlashWhite = new THREE.MeshBasicMaterial({ color: 0xeaf6ff });
  }

  _initEnemyProjectiles() {
    this.projectiles = [];
    const coreGeo = new THREE.SphereGeometry(0.19, 8, 8);
    const haloGeo = new THREE.SphereGeometry(0.36, 8, 8);

    const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff0cc });
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xff5a1f,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (let i = 0; i < MAX_ENEMY_PROJ; i++) {
      const group = new THREE.Group();
      group.add(new THREE.Mesh(coreGeo, coreMat));
      group.add(new THREE.Mesh(haloGeo, haloMat));
      group.visible = false;
      this.scene.add(group);

      this.projectiles.push({
        mesh: group,
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        damage: 14,
        age: 0,
        maxAge: 3.4,
      });
    }
  }

  _initOverdriveOrbs() {
    this.orbs = [];
    const coreGeo = new THREE.OctahedronGeometry(0.32, 0);
    const ringGeo = new THREE.TorusGeometry(0.48, 0.045, 6, 16);

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xffb14a,
      emissive: 0xff7b00,
      emissiveIntensity: 2.6,
      roughness: 0.2,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd28a,
      transparent: true,
      opacity: 0.72,
    });

    for (let i = 0; i < MAX_ORBS; i++) {
      const group = new THREE.Group();
      const core = new THREE.Mesh(coreGeo, coreMat);
      const ring = new THREE.Mesh(ringGeo, ringMat);
      group.add(core, ring);
      group.visible = false;
      this.scene.add(group);

      this.orbs.push({
        mesh: group,
        ring,
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        age: 0,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  _spawnEncounters() {
    for (let zIdx = 0; zIdx < ENCOUNTER_ZONES.length; zIdx++) {
      const zone = ENCOUNTER_ZONES[zIdx];

      for (let i = 0; i < zone.units.length; i++) {
        const u = zone.units[i];
        const x = zone.anchor.x + u.dx;
        const z = zone.anchor.z + u.dz;
        if (u.type === 'strider') {
          this._spawnStrider(x, z, zone.id, zone.anchor, zone.aggroRadius);
        } else {
          this._spawnFrostWasp(x, z, zone.id, zone.anchor, zone.aggroRadius);
        }
      }

      for (let i = 0; i < zone.canisters.length; i++) {
        const c = zone.canisters[i];
        this._spawnCanister(zone.anchor.x + c.dx, zone.anchor.z + c.dz);
      }
    }

    this.hudState.totalHostiles = this.enemies.length;
  }

  _createWorldHealthBar(yOffset) {
    const group = new THREE.Group();
    group.position.y = yOffset;
    group.visible = false;

    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 0.17),
      new THREE.MeshBasicMaterial({ color: 0x0b131c, side: THREE.DoubleSide })
    );
    const fill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.66, 0.10),
      new THREE.MeshBasicMaterial({ color: AMBER_HEX, side: THREE.DoubleSide })
    );
    fill.position.z = 0.01;
    group.add(bg, fill);

    return { group, fill };
  }

  _tagHitbox(mesh, target, targetType, isWeakPoint) {
    mesh.userData.combatTarget = target;
    mesh.userData.targetType = targetType;
    mesh.userData.isWeakPoint = isWeakPoint;
    return mesh;
  }

  /**
   * STRIDER-UNIT — Bulky bipedal recon walker with glowing amber chest core & back vent.
   */
  _spawnStrider(x, z, squadId, anchor, aggroRadius) {
    const y = getTerrainHeight(x, z);
    const root = new THREE.Group();
    root.position.set(x, y, z);

    const matWeakCore = new THREE.MeshStandardMaterial({
      color: AMBER_HEX,
      emissive: 0xff6f00,
      emissiveIntensity: 2.2,
      roughness: 0.25,
    });

    const enemy = {
      type: 'strider',
      squadId,
      anchorX: anchor.x,
      anchorZ: anchor.z,
      aggroRadius,
      root,
      position: root.position,
      radius: 1.35,
      hp: 210,
      maxHp: 210,
      alive: true,
      aggro: false,
      yaw: Math.random() * Math.PI * 2,
      state: 'patrol', // patrol | chase | charge | stagger
      stateTimer: 1.4 + Math.random() * 1.4,
      fireCooldown: 1.5 + Math.random(),
      staggerTimer: 0,
      hitFlashTimer: 0,
      pingRevealTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      patrolAngle: Math.random() * Math.PI * 2,
      hitboxes: [],
      matWeakCore,
    };

    const addBox = (parent, w, h, d, mat, px, py, pz, isWeak = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(px, py, pz);
      m.castShadow = true;
      m.receiveShadow = true;
      this._tagHitbox(m, enemy, 'enemy', isWeak);
      parent.add(m);
      enemy.hitboxes.push(m);
      return m;
    };

    const upperBody = new THREE.Group();
    upperBody.position.y = 2.05;
    root.add(upperBody);

    // Heavy armored torso & sloping carapace hood
    addBox(upperBody, 1.75, 1.38, 1.35, this.matSlateArmor, 0, 0.52, 0, false);
    addBox(upperBody, 1.98, 0.45, 1.15, this.matDarkFrame, 0, 1.15, -0.05, false);
    // Shoulder pauldrons
    addBox(upperBody, 0.56, 0.72, 1.05, this.matSlateArmor, -1.16, 0.72, 0.04, false);
    addBox(upperBody, 0.56, 0.72, 1.05, this.matSlateArmor, 1.16, 0.72, 0.04, false);
    // Sensor visor head block
    addBox(upperBody, 0.72, 0.42, 0.68, this.matDarkFrame, 0, 1.45, 0.14, false);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.11, 0.12), this.matThrusterIce);
    visor.position.set(0, 1.47, 0.46);
    upperBody.add(visor);

    // WEAK POINT 1: Glowing Amber Chest Core (front)
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 1), matWeakCore);
    chestCore.position.set(0, 0.46, 0.72);
    this._tagHitbox(chestCore, enemy, 'enemy', true);
    upperBody.add(chestCore);
    enemy.hitboxes.push(chestCore);

    // WEAK POINT 2: Exposed Amber Thermal Back Vent (rear)
    const backVent = addBox(upperBody, 0.86, 0.68, 0.36, matWeakCore, 0, 0.58, -0.78, true);

    // Twin arm plasma cannons + glowing charge muzzle spheres
    const muzzleLeft = new THREE.Object3D();
    muzzleLeft.position.set(-1.18, 0.25, 1.15);
    upperBody.add(muzzleLeft);
    const muzzleRight = new THREE.Object3D();
    muzzleRight.position.set(1.18, 0.25, 1.15);
    upperBody.add(muzzleRight);

    addBox(upperBody, 0.36, 0.36, 1.25, this.matDarkFrame, -1.18, 0.25, 0.52, false);
    addBox(upperBody, 0.36, 0.36, 1.25, this.matDarkFrame, 1.18, 0.25, 0.52, false);

    const chargeOrbGeo = new THREE.SphereGeometry(0.24, 8, 8);
    const chargeMat = new THREE.MeshBasicMaterial({ color: 0xffa033 });
    const chargeOrbL = new THREE.Mesh(chargeOrbGeo, chargeMat);
    const chargeOrbR = new THREE.Mesh(chargeOrbGeo, chargeMat);
    chargeOrbL.visible = false;
    chargeOrbR.visible = false;
    muzzleLeft.add(chargeOrbL);
    muzzleRight.add(chargeOrbR);

    // Pelvis & articulated bipedal legs
    addBox(root, 1.15, 0.42, 0.86, this.matDarkFrame, 0, 1.85, 0, false);

    const legLeft = new THREE.Group();
    legLeft.position.set(-0.62, 1.72, 0);
    addBox(legLeft, 0.42, 1.05, 0.48, this.matSlateArmor, 0, -0.48, 0.08, false);
    addBox(legLeft, 0.38, 0.92, 0.42, this.matDarkFrame, 0, -1.25, -0.06, false);
    addBox(legLeft, 0.56, 0.24, 0.82, this.matDarkFrame, 0, -1.62, 0.1, false);
    root.add(legLeft);

    const legRight = new THREE.Group();
    legRight.position.set(0.62, 1.72, 0);
    addBox(legRight, 0.42, 1.05, 0.48, this.matSlateArmor, 0, -0.48, 0.08, false);
    addBox(legRight, 0.38, 0.92, 0.42, this.matDarkFrame, 0, -1.25, -0.06, false);
    addBox(legRight, 0.56, 0.24, 0.82, this.matDarkFrame, 0, -1.62, 0.1, false);
    root.add(legRight);

    const hpBar = this._createWorldHealthBar(4.05);
    root.add(hpBar.group);

    enemy.parts = {
      upperBody,
      legLeft,
      legRight,
      muzzleLeft,
      muzzleRight,
      chargeOrbL,
      chargeOrbR,
      chestCore,
      backVent,
      hpBar,
    };

    this.scene.add(root);
    this.enemies.push(enemy);
  }

  /**
   * FROST-WASP — Angular hover sentinel with thruster fins and glowing amber central optic.
   */
  _spawnFrostWasp(x, z, squadId, anchor, aggroRadius) {
    const hoverHeight = 4.2 + Math.random() * 1.6;
    const y = getTerrainHeight(x, z) + hoverHeight;

    const root = new THREE.Group();
    root.position.set(x, y, z);

    const matOptic = new THREE.MeshStandardMaterial({
      color: AMBER_HEX,
      emissive: 0xff6e00,
      emissiveIntensity: 2.4,
      roughness: 0.2,
    });

    const enemy = {
      type: 'wasp',
      squadId,
      anchorX: anchor.x,
      anchorZ: anchor.z,
      aggroRadius,
      root,
      position: root.position,
      radius: 1.15,
      hoverHeight,
      hp: 105,
      maxHp: 105,
      alive: true,
      aggro: false,
      yaw: Math.random() * Math.PI * 2,
      state: 'patrol', // patrol | reposition | charge | volley | stagger
      stateTimer: 1.5 + Math.random() * 1.2,
      fireCooldown: 1.6 + Math.random() * 0.8,
      volleyLeft: 0,
      volleyTimer: 0,
      staggerTimer: 0,
      hitFlashTimer: 0,
      pingRevealTimer: 0,
      bobPhase: Math.random() * Math.PI * 2,
      targetPos: new THREE.Vector3(x, y, z),
      hitboxes: [],
      matWeakCore: matOptic,
    };

    const body = new THREE.Group();
    root.add(body);

    const addBox = (w, h, d, mat, px, py, pz, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(px, py, pz);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      this._tagHitbox(m, enemy, 'enemy', false);
      body.add(m);
      enemy.hitboxes.push(m);
      return m;
    };

    // Angular armored central hull & side cowlings
    addBox(1.32, 0.78, 1.48, this.matWaspHull, 0, 0, 0);
    addBox(1.56, 0.34, 1.05, this.matDarkFrame, 0, 0.38, -0.08);
    // Four swept industrial thruster fins
    addBox(0.95, 0.14, 0.44, this.matDarkFrame, -1.05, 0.16, -0.22, 0, 0.22, 0.28);
    addBox(0.95, 0.14, 0.44, this.matDarkFrame, 1.05, 0.16, -0.22, 0, -0.22, -0.28);
    addBox(0.75, 0.12, 0.36, this.matWaspHull, -0.92, -0.24, -0.15, 0, 0.15, -0.32);
    addBox(0.75, 0.12, 0.36, this.matWaspHull, 0.92, -0.24, -0.15, 0, -0.15, 0.32);

    // Subtle icy hover thruster pads underneath
    const thrusterL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.14, 8), this.matThrusterIce);
    thrusterL.position.set(-0.62, -0.42, -0.1);
    const thrusterR = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.14, 8), this.matThrusterIce);
    thrusterR.position.set(0.62, -0.42, -0.1);
    body.add(thrusterL, thrusterR);

    // WEAK POINT: Glowing Amber Central Optic
    const optic = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), matOptic);
    optic.position.set(0, 0.02, 0.76);
    this._tagHitbox(optic, enemy, 'enemy', true);
    body.add(optic);
    enemy.hitboxes.push(optic);

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, -0.34, 0.88);
    body.add(muzzle);

    const hpBar = this._createWorldHealthBar(1.38);
    root.add(hpBar.group);

    enemy.parts = { body, optic, muzzle, hpBar };

    this.scene.add(root);
    this.enemies.push(enemy);
  }

  /**
   * EXPLOSIVE FUEL CANISTER — Rusted industrial tank with glowing amber hazard band.
   */
  _spawnCanister(x, z) {
    const groundY = getTerrainHeight(x, z);
    const height = 1.65;

    const group = new THREE.Group();
    group.position.set(x, groundY + height * 0.5, z);

    const canister = {
      root: group,
      position: group.position,
      alive: true,
      fuseTimer: -1,
      hitboxes: [],
    };

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.48, height, 10),
      this.matRust
    );
    body.castShadow = true;
    body.receiveShadow = true;
    this._tagHitbox(body, canister, 'canister', true);
    group.add(body);
    canister.hitboxes.push(body);

    const capGeo = new THREE.CylinderGeometry(0.51, 0.51, 0.16, 10);
    const topCap = new THREE.Mesh(capGeo, this.matDarkFrame);
    topCap.position.y = height * 0.46;
    const botCap = new THREE.Mesh(capGeo, this.matDarkFrame);
    botCap.position.y = -height * 0.46;
    group.add(topCap, botCap);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.50, 0.50, 0.34, 10),
      this.matCanisterBand
    );
    band.position.y = 0.14;
    this._tagHitbox(band, canister, 'canister', true);
    group.add(band);
    canister.hitboxes.push(band);

    this.scene.add(group);
    this.canisters.push(canister);
  }

  /**
   * CLIMACTIC SETPIECE BOSS: APEX WARDEN (RELIC COLOSSUS)
   * Heavy scaled-up guardian walker with 3 glowing amber weak points (chest reactor + twin shoulder vents),
   * telegraphed 5-orb thermal fan salvo, escort Frost-Wasps, and arena fuel canisters.
   */
  spawnVaultGuardian(x, z, onDefeated = null) {
    if (this.bossEnemy && this.bossEnemy.alive) return;
    this._onBossDefeated = onDefeated;

    const y = getTerrainHeight(x, z);
    const root = new THREE.Group();
    root.position.set(x, y, z);

    const matWeakCore = new THREE.MeshStandardMaterial({
      color: AMBER_HEX,
      emissive: 0xff6e00,
      emissiveIntensity: 2.8,
      roughness: 0.2,
    });

    const boss = {
      type: 'guardian',
      isBoss: true,
      squadId: 'vault-climax',
      anchorX: x,
      anchorZ: z,
      aggroRadius: 120,
      root,
      position: root.position,
      radius: 2.4,
      hp: 750,
      maxHp: 750,
      alive: true,
      aggro: true,
      yaw: 0,
      state: 'chase',
      stateTimer: 2.0,
      fireCooldown: 1.8,
      staggerTimer: 0,
      staggerImmunity: 0,
      hitFlashTimer: 0,
      walkPhase: 0,
      strafeDir: 1,
      pingRevealTimer: 12.0,
      hitboxes: [],
      matWeakCore,
    };

    const addBox = (parent, w, h, d, mat, px, py, pz, isWeak = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(px, py, pz);
      m.castShadow = true;
      m.receiveShadow = true;
      this._tagHitbox(m, boss, 'enemy', isWeak);
      parent.add(m);
      boss.hitboxes.push(m);
      return m;
    };

    const upperBody = new THREE.Group();
    upperBody.position.y = 3.6;
    root.add(upperBody);

    // Massive brutalist armored carapace & heavy shoulder shields
    addBox(upperBody, 3.4, 2.5, 2.5, this.matSlateArmor, 0, 1.0, 0, false);
    addBox(upperBody, 4.1, 0.9, 2.1, this.matDarkFrame, 0, 2.2, -0.1, false);
    addBox(upperBody, 1.2, 1.8, 2.2, this.matSlateArmor, -2.35, 1.3, 0.1, false);
    addBox(upperBody, 1.2, 1.8, 2.2, this.matSlateArmor, 2.35, 1.3, 0.1, false);

    // Armored head cowling with wide cyan optic visor
    addBox(upperBody, 1.4, 0.78, 1.25, this.matDarkFrame, 0, 2.75, 0.35, false);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.2, 0.2), this.matThrusterIce);
    visor.position.set(0, 2.78, 0.94);
    upperBody.add(visor);

    // WEAK POINT 1: Oversized Glowing Amber Chest Reactor Core
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 1), matWeakCore);
    chestCore.position.set(0, 0.95, 1.35);
    this._tagHitbox(chestCore, boss, 'enemy', true);
    upperBody.add(chestCore);
    boss.hitboxes.push(chestCore);

    // WEAK POINTS 2 & 3: Twin Exposed Amber Dorsal Shoulder Vents
    addBox(upperBody, 0.85, 1.05, 0.95, matWeakCore, -1.55, 2.95, -0.45, true);
    addBox(upperBody, 0.85, 1.05, 0.95, matWeakCore, 1.55, 2.95, -0.45, true);

    // Heavy twin siege cannons + charge telegraph spheres
    const muzzleLeft = new THREE.Object3D();
    muzzleLeft.position.set(-2.35, 0.45, 2.25);
    upperBody.add(muzzleLeft);
    const muzzleRight = new THREE.Object3D();
    muzzleRight.position.set(2.35, 0.45, 2.25);
    upperBody.add(muzzleRight);

    addBox(upperBody, 0.72, 0.72, 2.4, this.matDarkFrame, -2.35, 0.45, 1.05, false);
    addBox(upperBody, 0.72, 0.72, 2.4, this.matDarkFrame, 2.35, 0.45, 1.05, false);

    const orbGeo = new THREE.SphereGeometry(0.45, 10, 10);
    const orbMat = new THREE.MeshBasicMaterial({ color: 0xffa033 });
    const chargeOrbL = new THREE.Mesh(orbGeo, orbMat);
    const chargeOrbR = new THREE.Mesh(orbGeo, orbMat);
    chargeOrbL.visible = false;
    chargeOrbR.visible = false;
    muzzleLeft.add(chargeOrbL);
    muzzleRight.add(chargeOrbR);

    // Pelvis & reinforced hydraulic legs
    addBox(root, 2.3, 0.8, 1.7, this.matDarkFrame, 0, 3.25, 0, false);

    const legLeft = new THREE.Group();
    legLeft.position.set(-1.25, 3.05, 0);
    addBox(legLeft, 0.85, 1.85, 0.95, this.matSlateArmor, 0, -0.85, 0.14, false);
    addBox(legLeft, 0.76, 1.65, 0.84, this.matDarkFrame, 0, -2.2, -0.1, false);
    addBox(legLeft, 1.15, 0.44, 1.65, this.matDarkFrame, 0, -2.85, 0.18, false);
    root.add(legLeft);

    const legRight = new THREE.Group();
    legRight.position.set(1.25, 3.05, 0);
    addBox(legRight, 0.85, 1.85, 0.95, this.matSlateArmor, 0, -0.85, 0.14, false);
    addBox(legRight, 0.76, 1.65, 0.84, this.matDarkFrame, 0, -2.2, -0.1, false);
    addBox(legRight, 1.15, 0.44, 1.65, this.matDarkFrame, 0, -2.85, 0.18, false);
    root.add(legRight);

    const hpBar = this._createWorldHealthBar(7.4);
    root.add(hpBar.group);

    boss.parts = { upperBody, legLeft, legRight, muzzleLeft, muzzleRight, chargeOrbL, chargeOrbR, hpBar };

    this.scene.add(root);
    this.enemies.push(boss);
    this.bossEnemy = boss;

    // Spawn 2 flanking Frost-Wasp escorts & 3 fresh Explosive Canisters around the Vault courtyard
    this._spawnFrostWasp(x - 14, z - 6, 'vault-climax', { x, z }, 120);
    this._spawnFrostWasp(x + 14, z - 6, 'vault-climax', { x, z }, 120);
    this._spawnCanister(x - 9, z + 6);
    this._spawnCanister(x + 9, z + 6);
    this._spawnCanister(x, z - 10);

    this.hudState.totalHostiles = this.enemies.length;
    this._rebuildHitMeshes();
    this._syncHudState();
  }

  _rebuildHitMeshes() {
    this.hitMeshes.length = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (!this.enemies[i].alive) continue;
      const hb = this.enemies[i].hitboxes;
      for (let j = 0; j < hb.length; j++) this.hitMeshes.push(hb[j]);
    }
    for (let i = 0; i < this.canisters.length; i++) {
      if (!this.canisters[i].alive) continue;
      const hb = this.canisters[i].hitboxes;
      for (let j = 0; j < hb.length; j++) this.hitMeshes.push(hb[j]);
    }
  }

  /**
   * Raycasts active enemies and fuel canisters. Writes result into `outHit` with zero allocations.
   */
  raycastTarget(origin, direction, maxDist, outHit) {
    if (this.hitMeshes.length === 0) return false;

    this._raycaster.set(origin, direction);
    this._raycaster.near = 0.1;
    this._raycaster.far = maxDist;
    this._rayHits.length = 0;
    this._raycaster.intersectObjects(this.hitMeshes, false, this._rayHits);

    if (this._rayHits.length === 0) return false;

    const first = this._rayHits[0];
    const ud = first.object.userData;
    outHit.target = ud.combatTarget;
    outHit.targetType = ud.targetType;
    outHit.isWeakPoint = !!ud.isWeakPoint;
    outHit.point.copy(first.point);
    outHit.distance = first.distance;
    return true;
  }

  /**
   * Applies weapon damage, sparks, floating damage numbers, weak-point stagger, or canister blast.
   * Returns { hit: boolean, isCrit: boolean } for HUD hitmarker feedback.
   */
  applyHit(hit, baseDamage, shotDir) {
    if (!hit || !hit.target || !hit.target.alive) {
      return { hit: false, isCrit: false };
    }

    if (hit.targetType === 'canister') {
      this._detonateCanister(hit.target);
      return { hit: true, isCrit: true };
    }

    const enemy = hit.target;
    const isCrit = hit.isWeakPoint;
    const dmg = Math.round(isCrit ? baseDamage * CRIT_MULTIPLIER : baseDamage);

    this._damageEnemy(enemy, dmg, hit.point, shotDir, isCrit);
    return { hit: true, isCrit };
  }

  _damageEnemy(enemy, dmg, impactPoint, shotDir, isCrit) {
    if (!enemy.alive) return;

    enemy.hp -= dmg;
    enemy.hitFlashTimer = 0.08;
    this._alertSquad(enemy.squadId);

    this.fx.spawnHitBurst(impactPoint, shotDir, isCrit);
    this.fx.spawnDamageNumber(impactPoint, dmg, isCrit);

    if (isCrit) {
      this.audio?.playHitCrit();
    } else {
      this.audio?.playHitArmor();
    }

    // Weak-point hit staggers & interrupts charge-up (boss has brief stagger cooldown)
    if (isCrit && enemy.hp > 0) {
      const canStagger = !enemy.isBoss || enemy.staggerImmunity <= 0;
      if (canStagger) {
        enemy.state = 'stagger';
        enemy.staggerTimer = enemy.isBoss ? 0.44 : (enemy.type === 'strider' ? 0.62 : 0.48);
        if (enemy.isBoss) enemy.staggerImmunity = 3.2;
        enemy.volleyLeft = 0;
        if (enemy.type === 'strider' || enemy.isBoss) {
          enemy.parts.chargeOrbL.visible = false;
          enemy.parts.chargeOrbR.visible = false;
        }
      }
    }

    // Update world health bar
    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    enemy.parts.hpBar.group.visible = ratio < 0.999 && ratio > 0;
    enemy.parts.hpBar.fill.scale.x = Math.max(0.001, ratio);
    enemy.parts.hpBar.fill.position.x = -(1.0 - ratio) * 0.83;

    if (enemy.hp <= 0) {
      this._killEnemy(enemy, isCrit);
    }
  }

  _killEnemy(enemy, wasWeakPointKill) {
    enemy.alive = false;
    enemy.root.visible = false;

    const deathPos = this._tmpA.copy(enemy.position);
    deathPos.y += enemy.isBoss ? 3.8 : (enemy.type === 'strider' ? 2.1 : 0.2);

    this.fx.spawnExplosion(
      deathPos,
      enemy.isBoss ? 15.0 : (enemy.type === 'strider' ? 7.5 : 5.2),
      enemy.type === 'strider' || enemy.isBoss
    );
    this.audio?.playExplosion(
      enemy.type === 'strider' || enemy.isBoss,
      this.player.position.distanceTo(deathPos)
    );

    const orbCount = enemy.isBoss ? 4 : (wasWeakPointKill ? 2 : 1);
    for (let i = 0; i < orbCount; i++) {
      this._spawnOverdriveOrb(deathPos);
    }

    if (enemy.isBoss) {
      this.player.addScreenShake(0.48);
      if (this._onBossDefeated) this._onBossDefeated();
    }

    this._rebuildHitMeshes();
    this._syncHudState();
  }

  _detonateCanister(canister) {
    if (!canister.alive) return;
    canister.alive = false;
    canister.root.visible = false;

    const center = this._tmpB.copy(canister.position);
    const blastRadius = 11.5;

    this.fx.spawnExplosion(center, blastRadius, true);
    this.fx.spawnDamageNumber(center, 0, true, 'THERMAL BLAST');

    // Distance-attenuated explosion boom & screen shake
    const playerDist = this.player.position.distanceTo(center);
    this.audio?.playExplosion(true, playerDist);
    if (playerDist < 28) {
      this.player.addScreenShake((1.0 - playerDist / 28) * 0.42);
    }

    // Splash damage & stagger nearby enemies
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      const d = e.position.distanceTo(center);
      if (d <= blastRadius) {
        const falloff = 1.0 - (d / blastRadius) * 0.55;
        const splashDmg = Math.round(135 * falloff);
        const dir = this._tmpA.subVectors(e.position, center).normalize();
        const hitPos = e.position.clone();
        hitPos.y += e.isBoss ? 3.6 : (e.type === 'strider' ? 2.2 : 0.4);
        this._damageEnemy(e, splashDmg, hitPos, dir, true);
      }
    }

    // Chain-reaction fuse on adjacent canisters
    for (let i = 0; i < this.canisters.length; i++) {
      const other = this.canisters[i];
      if (!other.alive || other.fuseTimer >= 0) continue;
      if (other.position.distanceTo(center) <= blastRadius * 0.88) {
        other.fuseTimer = 0.14;
      }
    }

    this._rebuildHitMeshes();
    this._syncHudState();
  }

  _alertSquad(squadId) {
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].squadId === squadId && this.enemies[i].alive) {
        this.enemies[i].aggro = true;
      }
    }
  }

  _spawnEnemyProjectile(origin, targetPos, speed, damage) {
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.active) {
        p.active = true;
        p.age = 0;
        p.damage = damage;
        p.pos.copy(origin);
        p.vel.subVectors(targetPos, origin).normalize().multiplyScalar(speed);
        p.mesh.position.copy(origin);
        p.mesh.visible = true;
        return;
      }
    }
  }

  _spawnOverdriveOrb(origin) {
    for (let i = 0; i < this.orbs.length; i++) {
      const o = this.orbs[i];
      if (!o.active) {
        o.active = true;
        o.age = 0;
        o.pos.copy(origin);
        const angle = Math.random() * Math.PI * 2;
        const hSpd = 2.6 + Math.random() * 2.8;
        o.vel.set(Math.cos(angle) * hSpd, 5.2 + Math.random() * 2.4, Math.sin(angle) * hSpd);
        o.mesh.position.copy(origin);
        o.mesh.visible = true;
        return;
      }
    }
  }

  _pushOutOfColliders(pos, radius, checkHeight) {
    const colliders = this.world.colliders;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (
        pos.x + radius <= c.minX ||
        pos.x - radius >= c.maxX ||
        pos.z + radius <= c.minZ ||
        pos.z - radius >= c.maxZ ||
        pos.y + checkHeight <= c.minY ||
        pos.y >= c.maxY
      ) {
        continue;
      }
      const pL = (pos.x + radius) - c.minX;
      const pR = c.maxX - (pos.x - radius);
      const pF = (pos.z + radius) - c.minZ;
      const pB = c.maxZ - (pos.z - radius);
      const m = Math.min(pL, pR, pF, pB);
      if (m === pL) pos.x = c.minX - radius;
      else if (m === pR) pos.x = c.maxX + radius;
      else if (m === pF) pos.z = c.minZ - radius;
      else pos.z = c.maxZ + radius;
    }
  }

  _pointHitsCollider(pos) {
    const colliders = this.world.colliders;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (
        pos.x >= c.minX && pos.x <= c.maxX &&
        pos.y >= c.minY && pos.y <= c.maxY &&
        pos.z >= c.minZ && pos.z <= c.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  update(dt) {
    this._elapsed += dt;
    this.player.getCenterPosition(this._playerCenter);

    // 1. Chain-detonation canister fuses
    for (let i = 0; i < this.canisters.length; i++) {
      const c = this.canisters[i];
      if (c.alive && c.fuseTimer >= 0) {
        c.fuseTimer -= dt;
        if (c.fuseTimer <= 0) this._detonateCanister(c);
      }
    }

    // 2. Update alive enemies
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;

      if (e.parts.hpBar.group.visible) {
        e.parts.hpBar.group.lookAt(this.camera.position);
      }

      if (e.type === 'guardian') {
        this._updateGuardian(e, dt);
      } else if (e.type === 'strider') {
        this._updateStrider(e, dt);
      } else {
        this._updateFrostWasp(e, dt);
      }
    }

    // 3. Update enemy plasma projectiles
    this._updateProjectiles(dt);

    // 4. Update Overdrive Orbs (bounce + magnetize + pickup)
    this._updateOrbs(dt);

    // 5. Sync Boss HUD bar
    if (this.bossEnemy && this.bossEnemy.alive) {
      this.hudState.bossActive = true;
      this.hudState.bossHpPct = Math.max(0, (this.bossEnemy.hp / this.bossEnemy.maxHp) * 100);
    } else {
      this.hudState.bossActive = false;
      this.hudState.bossHpPct = 0;
    }
  }

  _updateStrider(e, dt) {
    const dx = this._playerCenter.x - e.position.x;
    const dz = this._playerCenter.z - e.position.z;
    const dist = Math.hypot(dx, dz);

    if (!e.aggro && dist < e.aggroRadius && !this.player.isRespawning) {
      this._alertSquad(e.squadId);
    }

    if (e.hitFlashTimer > 0) e.hitFlashTimer -= dt;
    let moveSpeed = 0;

    if (e.state === 'stagger') {
      e.staggerTimer -= dt;
      e.parts.upperBody.rotation.x = -0.28 * Math.sin(Math.min(1, e.staggerTimer / 0.62) * Math.PI);
      e.matWeakCore.emissiveIntensity = 1.0 + Math.sin(this._elapsed * 32) * 0.6;
      if (e.staggerTimer <= 0) {
        e.parts.upperBody.rotation.x = 0;
        e.state = 'chase';
        e.fireCooldown = 1.1;
      }
    } else if (!e.aggro || this.player.isRespawning) {
      e.patrolAngle += dt * 0.24;
      const tx = e.anchorX + Math.cos(e.patrolAngle) * 11;
      const tz = e.anchorZ + Math.sin(e.patrolAngle) * 11;
      const toX = tx - e.position.x;
      const toZ = tz - e.position.z;
      const dPatrol = Math.hypot(toX, toZ);
      if (dPatrol > 0.6) {
        moveSpeed = 2.6;
        const targetYaw = Math.atan2(toX, toZ);
        e.yaw = this._lerpAngle(e.yaw, targetYaw, dt * 3.0);
        e.position.x += (toX / dPatrol) * moveSpeed * dt;
        e.position.z += (toZ / dPatrol) * moveSpeed * dt;
      }
      e.matWeakCore.emissiveIntensity = 2.0 + Math.sin(this._elapsed * 2.5) * 0.35;
    } else {
      const targetYaw = Math.atan2(dx, dz);
      e.yaw = this._lerpAngle(e.yaw, targetYaw, dt * 4.2);

      if (e.state === 'charge') {
        e.stateTimer -= dt;
        const progress = Math.min(1.0, 1.0 - e.stateTimer / 0.88);
        e.matWeakCore.emissiveIntensity = 2.2 + progress * 3.4;
        const orbScale = 0.35 + progress * 1.1;
        e.parts.chargeOrbL.visible = true;
        e.parts.chargeOrbR.visible = true;
        e.parts.chargeOrbL.scale.setScalar(orbScale);
        e.parts.chargeOrbR.scale.setScalar(orbScale);

        if (e.stateTimer <= 0) {
          e.parts.chargeOrbL.visible = false;
          e.parts.chargeOrbR.visible = false;

          e.root.updateMatrixWorld(true);
          this._tmpB.copy(this._playerCenter).addScaledVector(this.player.velocity, 0.22);

          e.parts.muzzleLeft.getWorldPosition(this._tmpA);
          this._spawnEnemyProjectile(this._tmpA, this._tmpB, 39, 16);

          e.parts.muzzleRight.getWorldPosition(this._tmpA);
          this._spawnEnemyProjectile(this._tmpA, this._tmpB, 39, 16);

          e.state = 'chase';
          e.fireCooldown = 2.3 + Math.random() * 0.9;
        }
      } else {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.strafeDir *= -1;
          e.stateTimer = 2.4 + Math.random() * 1.8;
        }

        const dirX = dist > 0.01 ? dx / dist : 0;
        const dirZ = dist > 0.01 ? dz / dist : 1;
        let radial = 0;
        if (dist > 30) radial = 1.0;
        else if (dist < 15) radial = -0.65;

        const moveX = dirX * radial - dirZ * e.strafeDir * 0.72;
        const moveZ = dirZ * radial + dirX * e.strafeDir * 0.72;
        const mLen = Math.hypot(moveX, moveZ);
        if (mLen > 0.05) {
          moveSpeed = 3.9;
          e.position.x += (moveX / mLen) * moveSpeed * dt;
          e.position.z += (moveZ / mLen) * moveSpeed * dt;
        }

        e.matWeakCore.emissiveIntensity = 2.1 + Math.sin(this._elapsed * 3.5) * 0.35;
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && dist < 68) {
          e.state = 'charge';
          e.stateTimer = 0.88;
        }
      }
    }

    this._pushOutOfColliders(e.position, e.radius, 3.2);
    e.position.y = getTerrainHeight(e.position.x, e.position.z);
    e.root.rotation.y = e.yaw;

    if (moveSpeed > 0.2) {
      e.walkPhase += dt * moveSpeed * 1.55;
      const swing = Math.sin(e.walkPhase) * 0.42;
      e.parts.legLeft.rotation.x = swing;
      e.parts.legRight.rotation.x = -swing;
      e.parts.upperBody.position.y = 2.05 + Math.abs(Math.cos(e.walkPhase)) * 0.09;
    } else {
      e.parts.legLeft.rotation.x *= Math.exp(-8 * dt);
      e.parts.legRight.rotation.x *= Math.exp(-8 * dt);
      e.parts.upperBody.position.y = 2.05;
    }
  }

  _updateGuardian(e, dt) {
    if (e.staggerImmunity > 0) e.staggerImmunity -= dt;

    const dx = this._playerCenter.x - e.position.x;
    const dz = this._playerCenter.z - e.position.z;
    const dist = Math.hypot(dx, dz);
    let moveSpeed = 0;

    if (e.state === 'stagger') {
      e.staggerTimer -= dt;
      e.parts.upperBody.rotation.x = -0.24 * Math.sin(Math.min(1, e.staggerTimer / 0.44) * Math.PI);
      e.matWeakCore.emissiveIntensity = 1.2 + Math.sin(this._elapsed * 30) * 0.7;
      if (e.staggerTimer <= 0) {
        e.parts.upperBody.rotation.x = 0;
        e.state = 'chase';
        e.fireCooldown = 1.1;
      }
    } else if (!this.player.isRespawning) {
      const targetYaw = Math.atan2(dx, dz);
      e.yaw = this._lerpAngle(e.yaw, targetYaw, dt * 3.0);

      if (e.state === 'charge') {
        e.stateTimer -= dt;
        const p = Math.min(1, 1 - e.stateTimer / 1.05);
        e.matWeakCore.emissiveIntensity = 2.6 + p * 4.2;
        e.parts.chargeOrbL.visible = true;
        e.parts.chargeOrbR.visible = true;
        e.parts.chargeOrbL.scale.setScalar(0.4 + p * 1.25);
        e.parts.chargeOrbR.scale.setScalar(0.4 + p * 1.25);

        if (e.stateTimer <= 0) {
          e.parts.chargeOrbL.visible = false;
          e.parts.chargeOrbR.visible = false;
          e.root.updateMatrixWorld(true);

          // Readable 5-orb horizontal thermal fan (slide or jet-glide to dodge cleanly)
          const baseAngle = Math.atan2(dx, dz);
          for (let k = -2; k <= 2; k++) {
            const ang = baseAngle + k * 0.14;
            const origin = k % 2 === 0 ? e.parts.muzzleLeft : e.parts.muzzleRight;
            origin.getWorldPosition(this._tmpA);
            this._tmpB.set(
              this._tmpA.x + Math.sin(ang) * 32,
              this._playerCenter.y,
              this._tmpA.z + Math.cos(ang) * 32
            );
            this._spawnEnemyProjectile(this._tmpA, this._tmpB, 36, 17);
          }

          e.state = 'chase';
          e.fireCooldown = 2.45;
        }
      } else {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.strafeDir *= -1;
          e.stateTimer = 2.8 + Math.random() * 1.6;
        }

        const dirX = dist > 0.01 ? dx / dist : 0;
        const dirZ = dist > 0.01 ? dz / dist : 1;
        let radial = dist > 34 ? 1.0 : (dist < 18 ? -0.55 : 0);

        const moveX = dirX * radial - dirZ * e.strafeDir * 0.65;
        const moveZ = dirZ * radial + dirX * e.strafeDir * 0.65;
        const mLen = Math.hypot(moveX, moveZ);
        if (mLen > 0.05) {
          moveSpeed = 3.4;
          e.position.x += (moveX / mLen) * moveSpeed * dt;
          e.position.z += (moveZ / mLen) * moveSpeed * dt;
        }

        e.matWeakCore.emissiveIntensity = 2.5 + Math.sin(this._elapsed * 3.8) * 0.45;
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && dist < 85) {
          e.state = 'charge';
          e.stateTimer = 1.05;
        }
      }
    }

    this._pushOutOfColliders(e.position, e.radius, 5.5);
    e.position.y = getTerrainHeight(e.position.x, e.position.z);
    e.root.rotation.y = e.yaw;

    if (moveSpeed > 0.2) {
      e.walkPhase += dt * moveSpeed * 1.1;
      const swing = Math.sin(e.walkPhase) * 0.34;
      e.parts.legLeft.rotation.x = swing;
      e.parts.legRight.rotation.x = -swing;
      e.parts.upperBody.position.y = 3.6 + Math.abs(Math.cos(e.walkPhase)) * 0.14;
    } else {
      e.parts.legLeft.rotation.x *= Math.exp(-8 * dt);
      e.parts.legRight.rotation.x *= Math.exp(-8 * dt);
      e.parts.upperBody.position.y = 3.6;
    }
  }

  _updateFrostWasp(e, dt) {
    e.bobPhase += dt * 2.4;
    const dx = this._playerCenter.x - e.position.x;
    const dz = this._playerCenter.z - e.position.z;
    const dist = Math.hypot(dx, dz);

    if (!e.aggro && dist < e.aggroRadius && !this.player.isRespawning) {
      this._alertSquad(e.squadId);
    }

    if (e.state === 'stagger') {
      e.staggerTimer -= dt;
      e.parts.body.rotation.x = -0.45 * Math.sin(Math.min(1, e.staggerTimer / 0.48) * Math.PI);
      e.matWeakCore.emissiveIntensity = 1.0;
      if (e.staggerTimer <= 0) {
        e.parts.body.rotation.x = 0;
        e.state = 'reposition';
        e.fireCooldown = 1.25;
      }
    } else if (!e.aggro || this.player.isRespawning) {
      const a = e.bobPhase * 0.18;
      const tx = e.anchorX + Math.cos(a) * 12;
      const tz = e.anchorZ + Math.sin(a) * 12;
      const ty = getTerrainHeight(tx, tz) + e.hoverHeight;
      e.position.x += (tx - e.position.x) * (1 - Math.exp(-1.4 * dt));
      e.position.z += (tz - e.position.z) * (1 - Math.exp(-1.4 * dt));
      e.position.y += (ty - e.position.y) * (1 - Math.exp(-2.5 * dt));
      e.yaw = this._lerpAngle(e.yaw, Math.atan2(tx - e.position.x, tz - e.position.z), dt * 2.5);
      e.matWeakCore.emissiveIntensity = 2.2 + Math.sin(this._elapsed * 3.0) * 0.4;
    } else {
      e.yaw = this._lerpAngle(e.yaw, Math.atan2(dx, dz), dt * 5.2);

      if (e.state === 'charge') {
        e.stateTimer -= dt;
        const p = Math.min(1, 1 - e.stateTimer / 0.68);
        e.matWeakCore.emissiveIntensity = 2.4 + p * 3.8;
        if (e.stateTimer <= 0) {
          e.state = 'volley';
          e.volleyLeft = 3;
          e.volleyTimer = 0;
        }
      } else if (e.state === 'volley') {
        e.volleyTimer -= dt;
        e.matWeakCore.emissiveIntensity = 4.6;
        if (e.volleyTimer <= 0 && e.volleyLeft > 0) {
          e.root.updateMatrixWorld(true);
          e.parts.muzzle.getWorldPosition(this._tmpA);
          this._tmpB.copy(this._playerCenter).addScaledVector(this.player.velocity, 0.16);
          this._spawnEnemyProjectile(this._tmpA, this._tmpB, 36, 11);
          e.volleyLeft -= 1;
          e.volleyTimer = 0.18;
        }
        if (e.volleyLeft <= 0) {
          e.state = 'reposition';
          e.fireCooldown = 2.4 + Math.random() * 1.0;
          const angle = Math.atan2(e.position.z - this._playerCenter.z, e.position.x - this._playerCenter.x) +
            (Math.random() > 0.5 ? 0.85 : -0.85);
          const perchDist = 18 + Math.random() * 12;
          const nx = this._playerCenter.x + Math.cos(angle) * perchDist;
          const nz = this._playerCenter.z + Math.sin(angle) * perchDist;
          e.targetPos.set(nx, getTerrainHeight(nx, nz) + e.hoverHeight, nz);
        }
      } else {
        e.position.x += (e.targetPos.x - e.position.x) * (1 - Math.exp(-2.2 * dt));
        e.position.z += (e.targetPos.z - e.position.z) * (1 - Math.exp(-2.2 * dt));
        const minH = getTerrainHeight(e.position.x, e.position.z) + e.hoverHeight;
        e.position.y += (Math.max(e.targetPos.y, minH) - e.position.y) * (1 - Math.exp(-3.0 * dt));

        e.matWeakCore.emissiveIntensity = 2.3 + Math.sin(this._elapsed * 4.0) * 0.35;
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && dist < 66) {
          e.state = 'charge';
          e.stateTimer = 0.68;
        }
      }
    }

    this._pushOutOfColliders(e.position, e.radius, 1.4);
    e.root.rotation.y = e.yaw;
    e.parts.body.position.y = Math.sin(e.bobPhase) * 0.24;
  }

  _updateProjectiles(dt) {
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;

      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);

      if (p.pos.y <= getTerrainHeight(p.pos.x, p.pos.z) + 0.1 || this._pointHitsCollider(p.pos)) {
        p.active = false;
        p.mesh.visible = false;
        this._tmpA.copy(p.vel).normalize();
        this.fx.spawnHitBurst(p.pos, this._tmpA, false);
        continue;
      }

      if (!this.player.isRespawning && p.pos.distanceTo(this._playerCenter) < 1.05) {
        p.active = false;
        p.mesh.visible = false;
        this.player.takeDamage(p.damage);
      }
    }
  }

  _updateOrbs(dt) {
    for (let i = 0; i < this.orbs.length; i++) {
      const o = this.orbs[i];
      if (!o.active) continue;

      o.age += dt;
      const dist = o.pos.distanceTo(this._playerCenter);

      if (dist < 14.5 && !this.player.isRespawning) {
        this._toPlayer.subVectors(this._playerCenter, o.pos).divideScalar(Math.max(0.01, dist));
        const pull = 16.0 + (1.0 - dist / 14.5) * 26.0;
        o.vel.lerp(this._tmpA.copy(this._toPlayer).multiplyScalar(pull), 1.0 - Math.exp(-7.5 * dt));
      } else {
        o.vel.y -= 14.0 * dt;
        o.vel.x *= Math.exp(-2.2 * dt);
        o.vel.z *= Math.exp(-2.2 * dt);
      }

      o.pos.addScaledVector(o.vel, dt);

      const floorY = getTerrainHeight(o.pos.x, o.pos.z) + 0.72;
      if (o.pos.y < floorY) {
        o.pos.y = floorY;
        if (o.vel.y < -1.8) o.vel.y = -o.vel.y * 0.42;
        else o.vel.y = 0;
      }

      if (dist < 2.2 && !this.player.isRespawning) {
        o.active = false;
        o.mesh.visible = false;
        this.player.collectOverdriveOrb();
        this.fx.spawnPickupBurst(o.pos);
        continue;
      }

      o.mesh.position.set(o.pos.x, o.pos.y + Math.sin(this._elapsed * 3.8 + o.phase) * 0.14, o.pos.z);
      o.mesh.rotation.y += dt * 2.4;
      o.ring.rotation.x += dt * 3.2;
    }
  }

  _lerpAngle(current, target, t) {
    let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * Math.min(1, t);
  }

  _syncHudState() {
    let aliveEnemies = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].alive) aliveEnemies++;
    }
    let aliveCanisters = 0;
    for (let i = 0; i < this.canisters.length; i++) {
      if (this.canisters[i].alive) aliveCanisters++;
    }
    this.hudState.hostilesRemaining = aliveEnemies;
    this.hudState.canistersRemaining = aliveCanisters;
  }
}
