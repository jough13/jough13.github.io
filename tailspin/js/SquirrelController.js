
import * as THREE from 'three';
import { createSquirrelRig } from './SquirrelMesh.js';

const RAINBOW_COLORS = [0xff4d6d, 0xff924c, 0xffe066, 0x4fd153, 0x38e8ff, 0x9b5de5];
const TRAIL_SEGMENTS = 16;

const DEFAULT_TUNING = {
  spawnPos: { x: 0, y: 0.5, z: 22 },
  baseSpeed: 12.2,
  sprintSpeed: 19.5,
  specialSpeedMult: 1.12,
  turboJetSpeedMult: 1.35,
  turboJetDashCooldown: 0.35,
  bouncyJumpMult: 1.35,
  gravity: 28.5,
  shortHopGravity: 40.0,
  jumpVel: 11.6,
  sprintJumpVel: 12.8,
  coyoteTime: 0.14,
  jumpBufferTime: 0.14,
  wallMaxTime: 1.5,
  doubleTapWindow: 0.26,
  techRollWindow: 0.24,
  ragdollToggleCooldown: 0.22,
  stepUpHeight: 0.58,
  downhillSnapHeight: 0.62,
  manualTurnRate: 0.72,
  grindMinSpeed: 15.0,
  grindMaxSpeed: 28.5,
  glideMinSpeed: 14.0,
  glideMaxSpeed: 21.5,
  diveMaxSpeed: 27.5,
  glideFloor: -3.0,
  moonGlideFloor: -1.8,
  diveFloor: -9.0
};

const DEFAULT_AIR_TRICK_KEYS = {
  KeyQ:   { type: 'TAILWHIP',  popVy: 0 },
  KeyC:   { type: 'ACORNTUCK', popVy: 0 },
  Digit1: { type: 'VORTEX900', popVy: 6.2 },
  Digit2: { type: 'SUPERMAN',  popVy: 4.5 }
};

export class SquirrelController {
  constructor(ctx) {
    this.bus = ctx.bus;
    this.scene = ctx.scene;
    this.world = ctx.world;
    this.splines = ctx.splines;
    this.tricks = ctx.tricks;
    this.sound = ctx.sound;
    this.hud = ctx.hud;
    this.juice = ctx.juice;

    this.tuning = { ...DEFAULT_TUNING, spawnPos: { ...DEFAULT_TUNING.spawnPos } };

    this.position = new THREE.Vector3(this.tuning.spawnPos.x, this.tuning.spawnPos.y, this.tuning.spawnPos.z);
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.facingYaw = Math.PI;
    this.visualYaw = Math.PI;
    this.state = 'IDLE';

    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jumpHeld = false;
    this.canGlide = false;
    this.turnRate = 0;
    this.dustTimer = 0;
    this.leafBurstCooldown = 0;
    this._groundSlopePitch = 0;

    // Advanced flow & aerial movement states
    this.airDashAvailable = true;
    this.airDashCooldown = 0;
    this.diveEnergy = 0;
    this.swoopCooldown = 0;
    this.diveParticleTimer = 0;
    this.techRollWindow = 0;
    this.techRollAnim = 0;
    this.ragdollBounceWindow = 0;
    this.ragdollToggleCooldown = 0;
    this.airOrigin = 'ground';
    this.airOriginSplineId = -1;

    // Double-tap W quick-sprint state
    this.lastForwardTapTime = -10;
    this.doubleTapSprint = false;

    // Special VFX & procedural squash-and-stretch spring
    this.specialTrailTimer = 0;
    this.specialAuraTimer = 0;
    this.rainbowIdx = 0;
    this.squash = 0;
    this.squashVel = 0;
    this.idleGlanceTimer = 1.6;
    this.idleGlanceTarget = 0;
    this._kaijuVisualScale = 1.0;
    this._megaTailScale = 1.0;
    this.trailEnabled = true;
    this.showcaseOverride = false;

    // Extensible registries (future powerups, zones, custom tricks & cosmetics)
    this.airTrickKeys = { ...DEFAULT_AIR_TRICK_KEYS };
    this._physicsModifiers = new Map();
    this._cosmeticHooks = new Map();
    this._modSpeedMult = 1.0;
    this._modJumpMult = 1.0;
    this._modGravMult = 1.0;
    this._modFrictionMult = 1.0;

    // Live Wardrobe Cosmetics & Goat Simulator Mutators
    this.equippedCosmetic = 'default';
    this.mutators = {
      moonCanopy: false,
      megaTail: false,
      ragdollCannon: false,
      giantKaiju: false,
      turboJet: false,
      bouncySquirrel: false
    };

    this.climbTree = null;
    this.climbAngle = 0;
    this.climbCooldown = 0;

    this.wallFence = null;
    this.wallSide = 1;
    this.wallDir = 1;
    this.wallTimer = 0;
    this.wallMaxTime = this.tuning.wallMaxTime;
    this.wallCooldown = 0;
    this.lastWallId = -1;

    this.activeSpline = null;
    this.splineT = 0;
    this.splineDir = 1;
    this.grindSpeed = 15;
    this.grindCooldown = 0;
    this.lastSplineId = -1;
    this.balance = 0;
    this.balanceVel = 0;
    this.balanceDriftPhase = 0;
    this.sparkTimer = 0;

    this.launchedFromHighBranch = false;

    this.ragdollQuat = new THREE.Quaternion();
    this.ragdollAngVel = new THREE.Vector3();
    this.ragdollBonkCooldown = 0;
    this.screamTimer = 0;
    this.screamCooldown = 0;

    this.targetCameraRoll = 0;

    this.keys = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      sprint: false,
      jump: false,
      manual: false
    };

    this.tailPhase = 0;
    this.gaitPhase = 0;
    this.rig = createSquirrelRig();
    this.scene.add(this.rig.root);

    // 1. Soft Radial Gradient Aerial Contact Drop-Shadow (projects onto terrain, roofs, ramps, bouncers & canopies!)
    this._shadowTex = this._createSoftShadowTexture();
    this.dropShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({
        map: this._shadowTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false
      })
    );
    this.dropShadow.rotation.x = -Math.PI / 2;
    this.dropShadow.position.y = 0.06;
    this.dropShadow.userData.skipToon = true;
    this.dropShadow.userData.skipInkOutline = true;
    this.scene.add(this.dropShadow);

    // 2. 1-Draw-Call Kinetic Speed / Glide Trail Ribbon
    this._initTrailRibbon();

    // Universal water contact, V-wake & splashdown state (zero-GC)
    this.inWater = false;
    this._waterWakeTimer = 0;
    this._waterAudioTimer = 0;
    this._waterIdleRippleTimer = 0;
    this._waterSplashCooldown = 0;
    this._waterSkimTimer = 0;
    this._waterWakeSide = 1;
    this._lastWaterSurfaceY = 0;
    this._waterScratch = { inWater: false, surfaceY: 0, depth: 0, color: 0x38e8ff, foamColor: 0xeefbff };
    this._lastWaterInfo = { color: 0x38e8ff, foamColor: 0xeefbff };

    // Reusable HUD / telemetry snapshots & bounds scratch (zero allocations at 60 FPS)
    this._balanceInfo = { active: false, value: 0 };
    this._boundsScratch = { minX: -120, maxX: 120, minZ: -120, maxZ: 120 };
    this._telemetry = {
      state: 'IDLE',
      grounded: false,
      inWater: false,
      speedMph: 0,
      airDashAvailable: true,
      diveEnergy: 0,
      position: this.position,
      velocity: this.velocity
    };

    // Pre-allocated scratch math objects (zero-GC hot path)
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._v4 = new THREE.Vector3();
    this._vCamFwd = new THREE.Vector3();
    this._vCamRight = new THREE.Vector3();
    this._vMoveDir = new THREE.Vector3();
    this._vHorizVel = new THREE.Vector3();
    this._vNormal = new THREE.Vector3();
    this._vTangent = new THREE.Vector3();
    this._vFxPos = new THREE.Vector3();
    this._qScratch = new THREE.Quaternion();
    this._eScratch = new THREE.Euler(0, 0, 0, 'YXZ');

    this.lastCameraYaw = 0;

    this._unsubs = [];
    if (this.bus) {
      this._unsubs.push(
        this.bus.on('wardrobe:changed', ({ equipped, mutators }) => {
          this.applyCosmetic(equipped);
          this.setMutators(mutators);
        }),
        this.bus.on('player:launchRagdoll', ({ dir, horizontalSpeed, upSpeed, reason }) => {
          this.launchTurboRagdoll(dir, horizontalSpeed, upSpeed, reason);
        })
      );
    }
  }

  /* =========================================================================
   * TERRAIN, SURFACE, BOUNDS & ZERO-GC EVENT HELPERS
   * ========================================================================= */
  _getTerrainY(x, z) {
    if (this.world && typeof this.world.getTerrainHeight === 'function') {
      return this.world.getTerrainHeight(x, z);
    }
    return 0;
  }

  _getSurfaceBelowY(x, z, maxY) {
    if (this.world && typeof this.world.getSurfaceHeightAt === 'function') {
      return this.world.getSurfaceHeightAt(x, z, maxY);
    }
    return this._getTerrainY(x, z);
  }

  _getTerrainNormal(x, z, outVec) {
    if (this.world && typeof this.world.getTerrainNormal === 'function') {
      return this.world.getTerrainNormal(x, z, outVec);
    }
    if (this.world && typeof this.world.getTerrainHeight === 'function') {
      const eps = 0.45;
      const hL = this.world.getTerrainHeight(x - eps, z);
      const hR = this.world.getTerrainHeight(x + eps, z);
      const hD = this.world.getTerrainHeight(x, z - eps);
      const hU = this.world.getTerrainHeight(x, z + eps);
      return outVec.set(hL - hR, 2 * eps, hD - hU).normalize();
    }
    return outVec.set(0, 1, 0);
  }

  _getWorldBounds(margin = 0.7) {
    const b = this.world && this.world.bounds;
    if (b) {
      this._boundsScratch.minX = b.minX + margin;
      this._boundsScratch.maxX = b.maxX - margin;
      this._boundsScratch.minZ = b.minZ + margin;
      this._boundsScratch.maxZ = b.maxZ - margin;
    } else {
      const H = (this.world ? this.world.worldHalf : 128) - margin;
      this._boundsScratch.minX = -H;
      this._boundsScratch.maxX = H;
      this._boundsScratch.minZ = -H;
      this._boundsScratch.maxZ = H;
    }
    return this._boundsScratch;
  }

  _emit(event, payloadFactory) {
    if (!this.bus) return;
    if (typeof this.bus.hasListeners === 'function' && !this.bus.hasListeners(event)) return;
    this.bus.emit(event, typeof payloadFactory === 'function' ? payloadFactory() : payloadFactory);
  }

  /* =========================================================================
   * EXTENSIBILITY API (Self-Contained Hooks for Future Expansions / Powerups)
   * ========================================================================= */
  setTuning(overrides = {}) {
    if (!overrides || typeof overrides !== 'object') return;
    for (const [k, v] of Object.entries(overrides)) {
      if (k === 'spawnPos' && v && typeof v === 'object') {
        this.tuning.spawnPos = {
          x: Number(v.x) || 0,
          y: Number(v.y) || 0.5,
          z: Number(v.z) || 22
        };
      } else if (k in this.tuning && Number.isFinite(Number(v))) {
        this.tuning[k] = Number(v);
      }
    }
    this.wallMaxTime = this.tuning.wallMaxTime;
  }

  setSpawnPosition(x, y, z) {
    if (Number.isFinite(Number(x))) this.tuning.spawnPos.x = Number(x);
    if (Number.isFinite(Number(y))) this.tuning.spawnPos.y = Number(y);
    if (Number.isFinite(Number(z))) this.tuning.spawnPos.z = Number(z);
  }

  setTrailEnabled(flag) {
    this.trailEnabled = Boolean(flag);
    if (!this.trailEnabled && this.trailMesh) {
      this.trailMesh.visible = false;
      this._trailOpacity = 0;
      this._trailInitialized = false;
    }
  }

  registerAirTrickKey(code, type, popVy = 0) {
    if (!code || !type) return;
    this.airTrickKeys[code] = { type: String(type), popVy: Number(popVy) || 0 };
  }

  registerCosmeticHook(id, applyFn) {
    if (typeof id === 'string' && typeof applyFn === 'function') {
      this._cosmeticHooks.set(id, applyFn);
    }
  }

  setPhysicsModifier(id, mod = {}) {
    if (!id) return;
    this._physicsModifiers.set(id, {
      speedMult: Number.isFinite(mod.speedMult) ? mod.speedMult : 1.0,
      jumpMult: Number.isFinite(mod.jumpMult) ? mod.jumpMult : 1.0,
      gravityMult: Number.isFinite(mod.gravityMult) ? mod.gravityMult : 1.0,
      frictionMult: Number.isFinite(mod.frictionMult) ? mod.frictionMult : 1.0
    });
    this._recomputePhysicsModifiers();
  }

  removePhysicsModifier(id) {
    if (this._physicsModifiers.delete(id)) {
      this._recomputePhysicsModifiers();
    }
  }

  clearPhysicsModifiers() {
    this._physicsModifiers.clear();
    this._recomputePhysicsModifiers();
  }

  _recomputePhysicsModifiers() {
    let sp = 1.0;
    let jp = 1.0;
    let gr = 1.0;
    let fr = 1.0;
    for (const m of this._physicsModifiers.values()) {
      sp *= m.speedMult;
      jp *= m.jumpMult;
      gr *= m.gravityMult;
      fr *= m.frictionMult;
    }
    this._modSpeedMult = sp;
    this._modJumpMult = jp;
    this._modGravMult = gr;
    this._modFrictionMult = fr;
  }

  applyImpulse(vx = 0, vy = 0, vz = 0, allowAirControl = true) {
    this.velocity.x += vx;
    this.velocity.y += vy;
    this.velocity.z += vz;
    if (vy > 0.5) {
      this.grounded = false;
      if (allowAirControl) {
        this.canGlide = true;
        this.airDashAvailable = true;
      }
    }
  }

  teleport(x, y, z, yaw = null) {
    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
    if (yaw !== null && Number.isFinite(yaw)) {
      this.facingYaw = yaw;
      this.visualYaw = yaw;
    }
    this.state = 'AIRBORNE';
    this.grounded = false;
    this.inWater = false;
    this._waterWakeTimer = 0;
    this._waterAudioTimer = 0;
    this._waterIdleRippleTimer = 0;
    this._waterSplashCooldown = 0;
    this._waterSkimTimer = 0;
    this.climbTree = null;
    this.wallFence = null;
    this.activeSpline = null;
    this.diveEnergy = 0;
    this.launchedFromHighBranch = false;
    this.rig.bodyPivot.quaternion.identity();
    this.rig.trickPivot.rotation.set(0, 0, 0);

    this._trailInitialized = false;
    this._trailOpacity = 0;
    if (this.trailMesh) this.trailMesh.visible = false;
    for (let i = 0; i < this._trailPoints.length; i++) {
      this._trailPoints[i].copy(this.position);
    }
  }

  getSpeedMult() {
    const special = this.tricks.isSpecialActive() ? this.tuning.specialSpeedMult : 1.0;
    const turbo = this.mutators.turboJet ? this.tuning.turboJetSpeedMult : 1.0;
    return special * turbo * this._modSpeedMult;
  }

  getJumpMult() {
    const bounce = this.mutators.bouncySquirrel ? this.tuning.bouncyJumpMult : 1.0;
    return bounce * this._modJumpMult;
  }

  getTelemetry() {
    const t = this._telemetry;
    t.state = this.state;
    t.grounded = this.grounded;
    t.inWater = this.inWater;
    t.speedMph = this.getSpeedMph();
    t.airDashAvailable = this.airDashAvailable || (this.mutators.turboJet && this.airDashCooldown <= 0);
    t.diveEnergy = this.diveEnergy;
    return t;
  }

  resetInputs() {
    this.jumpHeld = false;
    this.doubleTapSprint = false;
    this.jumpBufferTimer = 0;
    this.keys.forward = false;
    this.keys.backward = false;
    this.keys.left = false;
    this.keys.right = false;
    this.keys.sprint = false;
    this.keys.jump = false;
    this.keys.manual = false;
  }

  /* =========================================================================
   * PROCEDURAL VFX HELPERS (Soft Drop Shadow & 1-Draw-Call Kinetic Ribbon)
   * ========================================================================= */
  _createSoftShadowTexture() {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const half = size * 0.5;
    const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
    grad.addColorStop(0.0, 'rgba(8, 12, 22, 0.92)');
    grad.addColorStop(0.55, 'rgba(8, 12, 22, 0.52)');
    grad.addColorStop(1.0, 'rgba(8, 12, 22, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  _initTrailRibbon() {
    this._trailPoints = [];
    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      this._trailPoints.push(this.position.clone());
    }
    this._trailInitialized = false;
    this._trailSampleTimer = 0;
    this._trailOpacity = 0;
    this._trailColorTarget = new THREE.Color(0x38e8ff);

    const positions = new Float32Array(TRAIL_SEGMENTS * 2 * 3);
    const indices = [];
    for (let i = 0; i < TRAIL_SEGMENTS - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setIndex(indices);

    this.trailMat = new THREE.MeshBasicMaterial({
      color: 0x38e8ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.trailMesh = new THREE.Mesh(geo, this.trailMat);
    this.trailMesh.frustumCulled = false;
    this.trailMesh.visible = false;
    this.trailMesh.userData.skipToon = true;
    this.trailMesh.userData.skipInkOutline = true;
    this.scene.add(this.trailMesh);
  }

  _isSprinting() {
    return this.keys.sprint || (this.doubleTapSprint && this.keys.forward);
  }

  _triggerSquash(impulse) {
    this.squashVel += impulse;
  }

  _cancelInwardVelocity(nx, nz) {
    const vn = this.velocity.x * nx + this.velocity.z * nz;
    if (vn < 0) {
      this.velocity.x -= nx * vn;
      this.velocity.z -= nz * vn;
    }
  }

  applyCosmetic(id) {
    this.equippedCosmetic = id || 'default';
    const c = this.rig.cosmetics;
    for (const key in c) {
      const obj = c[key];
      if (!obj) continue;
      if (key === 'royalHead' || key === 'royalCape') {
        obj.visible = this.equippedCosmetic === 'royal';
      } else {
        obj.visible = this.equippedCosmetic === key;
      }
    }

    for (const [hookId, fn] of this._cosmeticHooks) {
      fn(this.equippedCosmetic === hookId, this.rig);
    }
  }

  setMutators(mutators) {
    const prevKaiju = this.mutators.giantKaiju;
    this.mutators = { ...this.mutators, ...mutators };
    if (prevKaiju !== this.mutators.giantKaiju) {
      this._triggerSquash(this.mutators.giantKaiju ? 5.0 : -4.0);
    }
    if (this.mutators.turboJet) {
      this.airDashAvailable = true;
    }
  }

  getGravityScale() {
    return (this.mutators.moonCanopy ? 0.45 : 1.0) * this._modGravMult;
  }

  getKaijuScale() {
    return this.mutators.giantKaiju ? 2.2 : 1.0;
  }

  setFirstPerson(enabled) {
    this.rig.root.visible = !enabled;
  }

  resetPosition() {
    const worldSpawn = this.world && this.world.spawnPos;
    const sx = worldSpawn ? worldSpawn.x : this.tuning.spawnPos.x;
    const sz = worldSpawn ? worldSpawn.z : this.tuning.spawnPos.z;
    const terrainY = this._getTerrainY(sx, sz);
    const sy = worldSpawn && Number.isFinite(worldSpawn.y)
      ? Math.max(worldSpawn.y, terrainY + 0.2)
      : Math.max(this.tuning.spawnPos.y, terrainY + 0.5);
    const yaw = (this.world && Number.isFinite(this.world.spawnYaw)) ? this.world.spawnYaw : Math.PI;

    this.position.set(sx, sy, sz);
    this.velocity.set(0, 0, 0);
    this.facingYaw = yaw;
    this.visualYaw = yaw;
    this.state = 'IDLE';
    this.grounded = false;
    this.inWater = false;
    this._waterWakeTimer = 0;
    this._waterAudioTimer = 0;
    this._waterIdleRippleTimer = 0;
    this._waterSplashCooldown = 0;
    this._waterSkimTimer = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.canGlide = false;
    this.airDashAvailable = true;
    this.airDashCooldown = 0;
    this.diveEnergy = 0;
    this.swoopCooldown = 0;
    this.techRollWindow = 0;
    this.techRollAnim = 0;
    this.ragdollBounceWindow = 0;
    this.ragdollToggleCooldown = 0;
    this.airOrigin = 'ground';
    this.airOriginSplineId = -1;
    this.doubleTapSprint = false;
    this.turnRate = 0;
    this._groundSlopePitch = 0;
    this.balance = 0;
    this.balanceVel = 0;
    this.climbTree = null;
    this.climbCooldown = 0;
    this.wallFence = null;
    this.wallTimer = 0;
    this.wallCooldown = 0;
    this.lastWallId = -1;
    this.activeSpline = null;
    this.grindCooldown = 0;
    this.lastSplineId = -1;
    this.launchedFromHighBranch = false;
    this.screamTimer = 0;
    this.screamCooldown = 0;
    this.ragdollBonkCooldown = 0;
    this.squash = 0;
    this.squashVel = 0;
    this._kaijuVisualScale = this.getKaijuScale();
    this._megaTailScale = this.mutators.megaTail ? 2.5 : 1.0;
    this.rig.root.scale.setScalar(this._kaijuVisualScale);
    this._eScratch.set(0, this.facingYaw, 0, 'YXZ');
    this.rig.bodyPivot.quaternion.setFromEuler(this._eScratch);
    this.rig.trickPivot.rotation.set(0, 0, 0);

    // Reset speed trail cleanly so park swaps / respawns never stretch a ribbon across the map
    this._trailInitialized = false;
    this._trailOpacity = 0;
    if (this.trailMesh) this.trailMesh.visible = false;
    for (let i = 0; i < this._trailPoints.length; i++) {
      this._trailPoints[i].copy(this.position);
    }
  }

  dispose() {
    for (let i = 0; i < this._unsubs.length; i++) {
      this._unsubs[i]();
    }
    this._unsubs.length = 0;
    this._physicsModifiers.clear();
    this._cosmeticHooks.clear();

    this.climbTree = null;
    this.wallFence = null;
    this.activeSpline = null;

    if (this.dropShadow) {
      this.scene.remove(this.dropShadow);
      this.dropShadow.geometry.dispose();
      this.dropShadow.material.dispose();
      this.dropShadow = null;
    }
    if (this._shadowTex) {
      this._shadowTex.dispose();
      this._shadowTex = null;
    }

    if (this.trailMesh) {
      this.scene.remove(this.trailMesh);
      this.trailMesh.geometry.dispose();
      this.trailMat.dispose();
      this.trailMesh = null;
      this.trailMat = null;
    }

    if (this.rig && this.rig.root && this.scene) {
      this.scene.remove(this.rig.root);
      const geos = new Set();
      const mats = new Set();
      this.rig.root.traverse((child) => {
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
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    }
  }

  onKeyDown(code) {
    if (code === 'KeyW' || code === 'ArrowUp') {
      if (!this.keys.forward) {
        const now = performance.now() * 0.001;
        if (now - this.lastForwardTapTime <= this.tuning.doubleTapWindow) {
          this.doubleTapSprint = true;
        }
        this.lastForwardTapTime = now;
      }
      this.keys.forward = true;
    }
    if (code === 'KeyS' || code === 'ArrowDown')  this.keys.backward = true;
    if (code === 'KeyA' || code === 'ArrowLeft')  this.keys.left = true;
    if (code === 'KeyD' || code === 'ArrowRight') this.keys.right = true;
    if (code === 'KeyC') this.keys.manual = true;

    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      if (!this.keys.sprint && !this.grounded && (this.state === 'AIRBORNE' || this.state === 'GLIDE')) {
        this._triggerAirDash();
      }
      this.keys.sprint = true;
    }

    if (code === 'Space') {
      if (!this.keys.jump) {
        if (this.state === 'RAGDOLL') {
          this.exitRagdoll(true);
        } else {
          this.jumpBufferTimer = this.tuning.jumpBufferTime;
          if (!this.grounded && this.state === 'AIRBORNE' && this.velocity.y < 3.5) {
            this.canGlide = true;
          }
        }
      }
      this.keys.jump = true;
      this.jumpHeld = true;
    }

    if (code === 'KeyF' && this.state !== 'GRIND' && this.state !== 'RAGDOLL') {
      this._trySnapToSpline(2.5, true);
    }

    if (this.state === 'AIRBORNE' || this.state === 'GLIDE') {
      const trickDef = this.airTrickKeys[code];
      if (trickDef && this.tricks.triggerAirTrick(trickDef.type)) {
        if (trickDef.popVy > 0) {
          this.velocity.y = Math.max(this.velocity.y, trickDef.popVy);
        }
        this.canGlide = true;
        this._triggerSquash(3.5);
        this._emit('player:airTrick', () => ({ type: trickDef.type, position: this.position.clone() }));
      }
    }

    if (code === 'KeyR' && this.ragdollToggleCooldown <= 0) {
      this.ragdollToggleCooldown = this.tuning.ragdollToggleCooldown;
      if (this.state === 'RAGDOLL') this.exitRagdoll(true);
      else this.enterRagdoll(true);
    }

    if (code === 'KeyE') {
      this.triggerScream();
    }
  }

  onKeyUp(code) {
    if (code === 'KeyW' || code === 'ArrowUp') {
      this.keys.forward = false;
      this.doubleTapSprint = false;
    }
    if (code === 'KeyS' || code === 'ArrowDown')  this.keys.backward = false;
    if (code === 'KeyA' || code === 'ArrowLeft')  this.keys.left = false;
    if (code === 'KeyD' || code === 'ArrowRight') this.keys.right = false;
    if (code === 'ShiftLeft' || code === 'ShiftRight') this.keys.sprint = false;
    if (code === 'KeyC') this.keys.manual = false;
    if (code === 'Space') {
      this.keys.jump = false;
      this.jumpHeld = false;
    }
  }

  onMouseTrick(button) {
    if (this.state !== 'AIRBORNE' && this.state !== 'GLIDE') return;
    if (button === 0 && this.tricks.triggerAirTrick('FRONTFLIP')) {
      this.canGlide = true;
      this._triggerSquash(3.0);
      this._emit('player:airTrick', () => ({ type: 'FRONTFLIP', position: this.position.clone() }));
    } else if (button === 2 && this.tricks.triggerAirTrick('BARRELROLL')) {
      this.canGlide = true;
      this._triggerSquash(3.0);
      this._emit('player:airTrick', () => ({ type: 'BARRELROLL', position: this.position.clone() }));
    }
  }

  _triggerAirDash() {
    const infiniteJet = Boolean(this.mutators.turboJet);
    if (infiniteJet) {
      if (this.airDashCooldown > 0) return;
      this.airDashCooldown = this.tuning.turboJetDashCooldown;
    } else {
      if (!this.airDashAvailable) return;
      this.airDashAvailable = false;
    }

    const moveInX = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    const moveInZ = (this.keys.forward ? 1 : 0) - (this.keys.backward ? 1 : 0);

    const camFwd = this._v1.set(-Math.sin(this.lastCameraYaw), 0, -Math.cos(this.lastCameraYaw));
    const camRight = this._v2.set(Math.cos(this.lastCameraYaw), 0, -Math.sin(this.lastCameraYaw));
    const dashDir = this._v3.set(0, 0, 0)
      .addScaledVector(camFwd, moveInZ)
      .addScaledVector(camRight, moveInX);

    if (dashDir.lengthSq() < 0.01) {
      dashDir.set(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
    }
    dashDir.normalize();

    const speedMult = this.getSpeedMult();
    const dashSpeed = Math.max(20.5 * speedMult, Math.hypot(this.velocity.x, this.velocity.z) + 5.5);
    this.velocity.x = dashDir.x * dashSpeed;
    this.velocity.z = dashDir.z * dashSpeed;
    this.velocity.y = Math.max(this.velocity.y, infiniteJet ? 7.0 : 5.4);
    this.facingYaw = Math.atan2(dashDir.x, dashDir.z);
    this.canGlide = true;
    this._triggerSquash(5.2);

    this.sound.playJump(infiniteJet ? 1.52 : 1.42);
    this.world.spawnParticles(this.position, 12, infiniteJet ? 0xff6b35 : 0x7ee8fa, 6.2, 0.35, 0.85);
    if (this.juice) this.juice.addScreenShake(0.18);
    if (this.tricks.active) {
      this.tricks.addTrick(infiniteJet ? 'HYPER JET DASH' : 'CANOPY AIR DASH', 175, false, true);
    }
  }

  triggerScream() {
    if (this.screamCooldown > 0) return;
    this.screamTimer = 0.45;
    this.screamCooldown = 0.55;
    this.sound.playChatter();
    this.hud.triggerChatterPop();
    this.world.spawnShockwave(this.position);
    this._vFxPos.copy(this.position).y += 0.5;
    this.world.spawnParticles(this._vFxPos, 12, 0xfff35c, 6.8, 0.42, 0.95);
    if (this.inWater && this.juice) {
      this.juice.spawnWaterSplash(this.world, this.position, this._lastWaterSurfaceY, 0.95, this._lastWaterInfo);
      if (this.sound && typeof this.sound.playWaterSplash === 'function') this.sound.playWaterSplash(0.82);
    }
    this._triggerSquash(4.2);
    if (this.juice) this.juice.addScreenShake(this.mutators.giantKaiju ? 0.34 : 0.14);

    // GIANT KAIJU SQUIRREL doubles chaos prop blast radius (25.0 vs 12.5)
    const blastRadius = this.mutators.giantKaiju ? 25.0 : 12.5;
    this._emit('player:scream', () => ({
      position: this.position.clone(),
      radius: blastRadius,
      isKaiju: this.mutators.giantKaiju
    }));

    if (this.tricks.active) this.tricks.addTrick('CHAOS CHATTER', 150, false, false);
    if (this.grounded && this.state !== 'RAGDOLL' && this.state !== 'MANUAL') {
      this.velocity.y = Math.max(this.velocity.y, 4.2);
      this.grounded = false;
    }
  }

  enterRagdoll(isIntentional = false) {
    const heightAboveTerrain = this.position.y - this._getTerrainY(this.position.x, this.position.z);
    if (this.activeSpline && this.activeSpline.type === 'branch' && heightAboveTerrain > 7.0) {
      this.launchedFromHighBranch = true;
    }
    if (isIntentional) this.tricks.onIntentionalRagdoll();
    this.state = 'RAGDOLL';
    this.climbTree = null;
    this.wallFence = null;
    this.activeSpline = null;
    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.techRollWindow = 0;
    this.diveEnergy = 0;
    this.ragdollBounceWindow = 0;
    this.rig.trickPivot.rotation.set(0, 0, 0);
    this.ragdollQuat.copy(this.rig.bodyPivot.quaternion);

    if (isIntentional && this.mutators.ragdollCannon) {
      const fwd = this._v1.set(-Math.sin(this.lastCameraYaw), 0, -Math.cos(this.lastCameraYaw)).normalize();
      this.velocity.set(fwd.x * 34.0, 14.5, fwd.z * 34.0);
      this.ragdollAngVel.set(22, 16, -24);
      this.sound.playBounce(0.75);
      this.world.spawnParticles(this.position, 18, 0xff6b35, 9.0, 0.5, 1.2);
      if (this.juice) {
        this.juice.triggerHitStop(0.04);
        this.juice.addScreenShake(0.45);
        this.juice.spawnComicText('CANNONBALL!!', '#ff6b35');
      }
    } else {
      this.velocity.y = Math.max(this.velocity.y + 3.5, 5.2);
      this.ragdollAngVel.set((Math.random() - 0.5) * 14 + 6, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 14);
      this.sound.playBonk(0.8);
    }

    this._emit('player:ragdoll', () => ({
      intentional: isIntentional,
      position: this.position.clone()
    }));
  }

  launchTurboRagdoll(dirVec, horizontalSpeed = 26.0, upSpeed = 17.5, bailReason = 'SWATTED BY MITTENS!') {
    this.tricks.bailCombo(bailReason);
    this.enterRagdoll(false);
    this.velocity.set(dirVec.x * horizontalSpeed, upSpeed, dirVec.z * horizontalSpeed);
    this.ragdollAngVel.set(22, 18, -20);
  }

  exitRagdoll(withHop = true) {
    const isTechRecovery = withHop && this.ragdollBounceWindow > 0;
    this.ragdollBounceWindow = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.techRollWindow = 0;
    this.state = 'AIRBORNE';
    this.launchedFromHighBranch = false;
    this.rig.bodyPivot.quaternion.identity();

    if (withHop) {
      const jumpMult = this.getJumpMult();
      if (isTechRecovery) {
        if (typeof this.tricks.recoverPendingDrama === 'function') {
          this.tricks.recoverPendingDrama();
        } else if (typeof this.tricks.cancelPendingDrama === 'function') {
          this.tricks.cancelPendingDrama(true);
        }
        const horizSpeed = Math.max(13.5, Math.hypot(this.velocity.x, this.velocity.z) * 0.95);
        this.velocity.x = Math.sin(this.facingYaw) * horizSpeed;
        this.velocity.z = Math.cos(this.facingYaw) * horizSpeed;
        this.velocity.y = Math.max(this.velocity.y, 10.6 * jumpMult);
        this.techRollAnim = 0.35;
        this.canGlide = true;
        this.airDashAvailable = true;
        this._triggerSquash(6.0);
        this.tricks.addTrick('TECH RECOVERY', 200, false, true);
        this.sound.playJump(1.38);
        this.world.spawnParticles(this.position, 14, 0x48e5c2, 6.2, 0.42, 0.95);
        if (this.juice) this.juice.spawnComicText('TECH RECOVERY!', '#48e5c2');
      } else {
        this.velocity.y = Math.max(this.velocity.y, 8.2 * jumpMult);
        this.velocity.x *= 0.65;
        this.velocity.z *= 0.65;
        this._triggerSquash(4.5);
        this.sound.playJump(1.25);
        this.world.spawnParticles(this.position, 8, 0xffffff, 4.0, 0.35, 0.85);
      }
    }
  }

  setShowcasePose(active) {
    const next = Boolean(active);
    if (this.showcaseOverride === next) return;
    this.showcaseOverride = next;
    if (next) {
      this.visualYaw = this.facingYaw;
    }
    this.syncVisuals(0);
  }

  /**
   * True whenever the squirrel is resting on or skimming terrain ground level,
   * including while ragdolled or scaled up by Giant Kaiju.
   */
  isTouchingTerrain(clearance = 0.35) {
    const terrainY = this._getTerrainY(this.position.x, this.position.z);
    if (this.state === 'RAGDOLL') {
      const ragFloorAllowance = 0.32 * this.getKaijuScale() + 0.18;
      return (this.position.y - terrainY) <= Math.max(clearance, ragFloorAllowance);
    }
    return this.grounded && Math.abs(this.position.y - terrainY) < clearance;
  }

  _trySnapToSpline(radius = 2.0, ignoreCooldown = false) {
    if (!ignoreCooldown && this.grindCooldown > 0) return false;
    const exclude = this.grindCooldown > 0 ? this.lastSplineId : -1;
    const hit = this.splines.findNearestPoint(this.position, radius, exclude);
    if (!hit) return false;

    const wasClimbing = this.state === 'CLIMB';
    const wasWallRunning = this.state === 'WALLRUN';
    const prevOrigin = wasClimbing ? 'climb' : (wasWallRunning ? 'wall' : this.airOrigin);
    const prevSplineId = this.airOriginSplineId;

    this.activeSpline = hit.spline;
    this.lastSplineId = hit.spline.id;
    this.lastWallId = -1;
    this.splineT = hit.spline.closed
      ? (((hit.t % 1.0) + 1.0) % 1.0)
      : THREE.MathUtils.clamp(hit.t, 0.02, 0.98);
    this.climbTree = null;
    this.wallFence = null;
    this.grounded = false;
    this.techRollWindow = 0;
    this.diveEnergy = 0;
    this.airDashAvailable = true;
    this.airOrigin = 'spline';
    this.airOriginSplineId = hit.spline.id;
    this.state = 'GRIND';
    this._triggerSquash(-4.5);

    if (hit.spline.type === 'branch' && (hit.point.y - this._getTerrainY(hit.point.x, hit.point.z)) > 7.0) {
      this.launchedFromHighBranch = true;
    }

    const dot = this.velocity.dot(hit.tangent);
    if (Math.abs(dot) > 1.2) {
      this.splineDir = dot >= 0 ? 1 : -1;
    } else {
      this._v1.set(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
      this.splineDir = this._v1.dot(hit.tangent) >= 0 ? 1 : -1;
    }

    const speedMult = this.getSpeedMult();
    this.grindSpeed = THREE.MathUtils.clamp(
      Math.hypot(this.velocity.x, this.velocity.z) * 1.06,
      this.tuning.grindMinSpeed * speedMult,
      26.0 * speedMult
    );
    this.balance = THREE.MathUtils.clamp((Math.random() - 0.5) * 0.25, -0.2, 0.2);
    this.balanceVel = (Math.random() < 0.5 ? -1 : 1) * 0.35;

    this.tricks.addTrick(hit.spline.name, 300, false, true);

    if (prevOrigin === 'spline' && prevSplineId !== -1 && prevSplineId !== hit.spline.id) {
      this.tricks.addTrick('RAIL TRANSFER', 350, true, true);
      if (this.juice) this.juice.spawnComicText('TRANSFER!!', '#38e8ff');
    } else if (prevOrigin === 'climb') {
      this.tricks.addTrick('CANOPY TRANSFER', 300, true, true);
    } else if (prevOrigin === 'wall') {
      this.tricks.addTrick('WALL-TO-RAIL', 300, true, true);
    }

    this._emit('grind:start', () => ({ spline: hit.spline, point: hit.point.clone() }));
    this.sound.playGrindSnap();

    const snapColor = hit.spline.type === 'powerline'
      ? 0x38e8ff
      : (hit.spline.type === 'vine' ? 0x66ff66 : 0xfff35c);
    this.world.spawnParticles(hit.point, 12, snapColor, 5.5, 0.38, 0.9);
    if (this.juice) this.juice.addScreenShake(0.14);
    return true;
  }

  /**
   * Universal zero-GC water interaction: entry splashdowns, continuous running V-wakes,
   * jump-out rooster tails, ragdoll cannonballs/skips & low-altitude glide skimming across all parks!
   */
  _updateWaterEffects(dt, preVy, preSpeed) {
    if (!this.world || typeof this.world.getWaterAt !== 'function') {
      this.inWater = false;
      return;
    }

    if (this.state === 'CLIMB' || this.state === 'GRIND' || this.state === 'WALLRUN') {
      if (this.inWater) {
        this.inWater = false;
        if (this.juice && this._waterSplashCooldown <= 0) {
          this._waterSplashCooldown = 0.1;
          this.juice.spawnWaterSplash(this.world, this.position, this._lastWaterSurfaceY, 0.48, this._lastWaterInfo);
        }
      }
      return;
    }

    const kaijuScale = this.getKaijuScale();
    const kaijuBoost = this.mutators.giantKaiju ? 1.25 : 1.0;
    const contactY = this.state === 'RAGDOLL'
      ? (this.position.y - 0.30 * kaijuScale)
      : this.position.y;

    const water = this.world.getWaterAt(this.position.x, contactY, this.position.z, this._waterScratch);

    if (water) {
      const renderSurfY = Math.max(water.surfaceY, contactY);
      this._lastWaterSurfaceY = renderSurfY;
      this._lastWaterInfo.color = water.color;
      this._lastWaterInfo.foamColor = water.foamColor;

      const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);

      // 1. Entry Splashdown or Ragdoll Cannonball!
      if (!this.inWater) {
        this.inWater = true;
        const downSpeed = Math.max(0, -preVy);
        const isCannonball = this.state === 'RAGDOLL' && (downSpeed > 7.5 || preSpeed > 15.5);
        const intensity = THREE.MathUtils.clamp(
          (0.36 + downSpeed * 0.055 + horizSpeed * 0.015 + (isCannonball ? 0.34 : 0)) * kaijuBoost,
          0.34,
          1.55
        );

        if (this._waterSplashCooldown <= 0) {
          this._waterSplashCooldown = 0.12;
          this._waterWakeTimer = 0.085;
          this._waterAudioTimer = 0.14;
          this._waterIdleRippleTimer = 0.65;

          if (this.juice) {
            this.juice.spawnWaterSplash(this.world, this.position, renderSurfY, intensity, water);
            if (isCannonball || downSpeed > 17.0) {
              this.juice.addScreenShake(isCannonball ? 0.28 : 0.16);
              this.juice.spawnComicText(isCannonball ? 'CANNONBALL!!' : 'SPLASHDOWN!', '#38e8ff');
            }
          }
          if (this.sound && typeof this.sound.playWaterSplash === 'function') {
            this.sound.playWaterSplash(intensity);
          }
          this._emit('player:waterSplash', () => ({
            type: isCannonball ? 'cannonball' : 'enter',
            intensity,
            position: this.position.clone()
          }));
        }
        return;
      }

      // 2. Skipping Ragdoll Bounces Across Water
      if (this.state === 'RAGDOLL' && preVy < -4.2 && this.velocity.y > 1.2 && this._waterSplashCooldown <= 0) {
        this._waterSplashCooldown = 0.13;
        const skipInt = THREE.MathUtils.clamp((0.46 + Math.abs(preVy) * 0.05) * kaijuBoost, 0.45, 1.35);
        if (this.juice) this.juice.spawnWaterSplash(this.world, this.position, renderSurfY, skipInt, water);
        if (this.sound && typeof this.sound.playWaterSplash === 'function') this.sound.playWaterSplash(skipInt);
        return;
      }

      // 3. Continuous Running / Sprinting V-Wake & Rhythmic Paw-Splash Patters
      if (horizSpeed > 1.35) {
        const speedNorm = THREE.MathUtils.clamp(horizSpeed / 19.5, 0, 1.35);
        this._waterWakeTimer -= dt;
        if (this._waterWakeTimer <= 0) {
          this._waterWakeTimer = THREE.MathUtils.lerp(0.155, 0.066, Math.min(1, speedNorm));
          this._waterWakeSide = -this._waterWakeSide;
          const wakeInt = THREE.MathUtils.clamp((0.26 + speedNorm * 0.48) * kaijuBoost, 0.26, 0.98);
          if (this.juice && typeof this.juice.spawnWaterWake === 'function') {
            this.juice.spawnWaterWake(
              this.world,
              this.position,
              this.velocity,
              renderSurfY,
              wakeInt,
              this._waterWakeSide,
              water
            );
          } else if (this.juice) {
            this.juice.spawnWaterSplash(this.world, this.position, renderSurfY, wakeInt, water);
          }
        }

        this._waterAudioTimer -= dt;
        if (this._waterAudioTimer <= 0) {
          this._waterAudioTimer = THREE.MathUtils.lerp(0.22, 0.125, Math.min(1, speedNorm));
          if (this.sound && typeof this.sound.playWaterSplash === 'function') {
            this.sound.playWaterSplash(THREE.MathUtils.clamp((0.22 + speedNorm * 0.26) * kaijuBoost, 0.2, 0.58));
          }
        }
      } else if (this.grounded) {
        // 4. Gentle Ambient Concentric Ripple While Standing Idle in Shallow Water
        this._waterIdleRippleTimer -= dt;
        if (this._waterIdleRippleTimer <= 0) {
          this._waterIdleRippleTimer = 0.85;
          if (this.juice) {
            this.juice.spawnWaterRipple(
              this.position.x,
              renderSurfY + 0.055,
              this.position.z,
              0.4 * kaijuScale,
              water.foamColor,
              0,
              0.78,
              1.85
            );
          }
        }
      }
      return;
    }

    // 5. Jump-Out / Exit Rooster Tail
    if (this.inWater) {
      this.inWater = false;
      const launchVy = Math.max(this.velocity.y, preVy);
      if (launchVy > 3.0 && this._waterSplashCooldown <= 0) {
        this._waterSplashCooldown = 0.1;
        const exitInt = THREE.MathUtils.clamp((0.46 + launchVy * 0.025) * kaijuBoost, 0.45, 0.92);
        if (this.juice) {
          this.juice.spawnWaterSplash(this.world, this.position, this._lastWaterSurfaceY, exitInt, this._lastWaterInfo);
        }
        if (this.sound && typeof this.sound.playWaterSplash === 'function') {
          this.sound.playWaterSplash(exitInt * 0.82);
        }
        this._emit('player:waterSplash', () => ({
          type: 'exit',
          intensity: exitInt,
          position: this.position.clone()
        }));
      }
      return;
    }

    // 6. Low-Altitude Glide Water-Skimming Wake (carves a surface ripple trail when wingsuiting inches over water!)
    if (this.state === 'GLIDE') {
      const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (horizSpeed > 10.5) {
        const skimWater =
          this.world.getWaterAt(this.position.x, this.position.y - 0.42, this.position.z, this._waterScratch) ||
          this.world.getWaterAt(this.position.x, this.position.y - 0.82, this.position.z, this._waterScratch);
        if (skimWater && this.position.y > skimWater.surfaceY && (this.position.y - skimWater.surfaceY) <= 1.05) {
          this._waterSkimTimer -= dt;
          if (this._waterSkimTimer <= 0) {
            this._waterSkimTimer = 0.075;
            this._waterWakeSide = -this._waterWakeSide;
            const closeness = 1 - THREE.MathUtils.clamp((this.position.y - skimWater.surfaceY) / 1.05, 0, 1);
            if (this.juice && typeof this.juice.spawnWaterWake === 'function') {
              this.juice.spawnWaterWake(
                this.world,
                this.position,
                this.velocity,
                skimWater.surfaceY,
                0.24 + closeness * 0.26,
                this._waterWakeSide,
                skimWater
              );
            }
          }
        }
      }
    }
  }

  _checkCanopyLeafBurst() {
    if (this.leafBurstCooldown > 0 || this.grounded) return;
    if (this.velocity.lengthSq() < 25) return;

    const px = this.position.x;
    const py = this.position.y;
    const pz = this.position.z;
    const trees = this.world.trees;

    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      const tTopY = t.topY !== undefined ? t.topY : t.height;
      if (py <= tTopY - 4.0 || py >= t.canopyY + 1.5) continue;
      const r = t.canopyRadius + 0.6;
      const dx = px - t.x;
      if (Math.abs(dx) > r) continue;
      const dz = pz - t.z;
      if (Math.abs(dz) > r) continue;
      if (dx * dx + dz * dz < r * r) {
        this.leafBurstCooldown = 0.28;
        const isXmas = this.world.theme === 'christmas';
        this.world.spawnParticles(this.position, 11, isXmas ? 0xeef6ff : 0x4fd153, 5.8, 0.65, 1.05);
        this.world.spawnParticles(this.position, 6, isXmas ? 0x1f7a44 : 0x8ac926, 4.6, 0.55, 0.85);
        break;
      }
    }
  }

  _emitSpecialTrickVFX(dt) {
    const trick = this.tricks.activeTrick;

    if (this.tricks.isSpecialActive() && this.velocity.lengthSq() > 64) {
      this.specialAuraTimer -= dt;
      if (this.specialAuraTimer <= 0) {
        this.specialAuraTimer = 0.085;
        this._vFxPos.set(
          this.position.x + (Math.random() - 0.5) * 0.6,
          this.position.y + 0.35 + Math.random() * 0.35,
          this.position.z + (Math.random() - 0.5) * 0.6
        );
        this.world.spawnParticles(this._vFxPos, 1, 0xffd700, 2.2, 0.32, 0.58);
      }
    }

    if (!trick || !trick.special) return;

    this.specialTrailTimer -= dt;
    if (this.specialTrailTimer > 0) return;

    if (trick.type === 'VORTEX900') {
      this.specialTrailTimer = 0.025;
      const angle = (trick.elapsed / trick.duration) * Math.PI * 10;
      this._vFxPos.set(
        this.position.x + Math.cos(angle) * 0.95,
        this.position.y + 0.4 + Math.sin(angle * 0.5) * 0.35,
        this.position.z + Math.sin(angle) * 0.95
      );
      this.world.spawnParticles(this._vFxPos, 2, 0xffd700, 3.2, 0.42, 0.85);
    } else if (trick.type === 'SUPERMAN') {
      this.specialTrailTimer = 0.028;
      const color = RAINBOW_COLORS[this.rainbowIdx % RAINBOW_COLORS.length];
      this.rainbowIdx += 1;
      this._vFxPos.set(this.position.x, this.position.y + 0.35, this.position.z);
      this.world.spawnParticles(this._vFxPos, 3, color, 3.0, 0.52, 0.95);
    }
  }

  getSpeedMph() {
    return this.velocity.length() * 2.15;
  }

  getBalanceInfo() {
    this._balanceInfo.active = this.state === 'GRIND' || this.state === 'MANUAL';
    this._balanceInfo.value = this.balance;
    return this._balanceInfo;
  }

  update(dt, cameraYaw) {
    this.lastCameraYaw = cameraYaw;
    this.climbCooldown = Math.max(0, this.climbCooldown - dt);
    this.wallCooldown = Math.max(0, this.wallCooldown - dt);
    this.grindCooldown = Math.max(0, this.grindCooldown - dt);
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    this.airDashCooldown = Math.max(0, this.airDashCooldown - dt);
    this.screamTimer = Math.max(0, this.screamTimer - dt);
    this.screamCooldown = Math.max(0, this.screamCooldown - dt);
    this.ragdollBonkCooldown = Math.max(0, this.ragdollBonkCooldown - dt);
    this.ragdollBounceWindow = Math.max(0, this.ragdollBounceWindow - dt);
    this.ragdollToggleCooldown = Math.max(0, this.ragdollToggleCooldown - dt);
    this.leafBurstCooldown = Math.max(0, this.leafBurstCooldown - dt);
    this.swoopCooldown = Math.max(0, this.swoopCooldown - dt);
    this.techRollWindow = Math.max(0, this.techRollWindow - dt);
    this.techRollAnim = Math.max(0, this.techRollAnim - dt);
    this._waterSplashCooldown = Math.max(0, this._waterSplashCooldown - dt);
    this.targetCameraRoll = 0;

    const preMoveVy = this.velocity.y;
    const preMoveSpeed = this.velocity.length();

    const moveInX = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    const moveInZ = (this.keys.forward ? 1 : 0) - (this.keys.backward ? 1 : 0);

    const camForward = this._vCamFwd.set(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    const camRight = this._vCamRight.set(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
    const moveDir = this._vMoveDir.set(0, 0, 0)
      .addScaledVector(camForward, moveInZ)
      .addScaledVector(camRight, moveInX);
    const hasInput = moveDir.lengthSq() > 0.001;
    if (hasInput) moveDir.normalize();

    if (this.state === 'RAGDOLL') {
      this._updateRagdoll(dt);
    } else if (this.state === 'GRIND') {
      this._updateGrind(dt, moveInX);
    } else if (this.state === 'MANUAL') {
      this._updateManual(dt, moveInX);
    } else if (this.state === 'CLIMB') {
      this._updateClimb(dt, moveInX, moveInZ, camForward);
    } else if (this.state === 'WALLRUN') {
      this._updateWallRun(dt);
    } else {
      this._updateStandardMovement(dt, moveDir, hasInput);
    }

    this._updateWaterEffects(dt, preMoveVy, preMoveSpeed);
    this._checkCanopyLeafBurst();
    this._emitSpecialTrickVFX(dt);

    const specialMagnet = this.tricks.isSpecialActive() ? 0.8 : 0;
    const pickupRadius = (this.mutators.giantKaiju ? 2.8 : 1.7) + specialMagnet;
    const picked = this.world.collectAcorns(this.position, pickupRadius);
    if (picked > 0) {
      this.sound.playAcornPickup();
      this.tricks.addTrick('GOLDEN ACORN', 200 * picked, false, false);
      this.hud.setAcornCount(this.world.collectedAcorns, this.world.acorns.length);
      this._emit('acorn:collected', () => ({
        count: picked,
        collected: this.world.collectedAcorns,
        total: this.world.acorns.length,
        position: this.position.clone()
      }));
    }
  }

  /**
   * Sync visual rig pose after physics + expansion interactions have finished for this frame.
   */
  syncVisuals(dt) {
    this._updateVisuals(dt);
  }

  _updateGrind(dt, steerX) {
    const spline = this.activeSpline;
    if (!spline) {
      this.state = 'AIRBORNE';
      return;
    }

    this.airDashAvailable = true;
    const speedMult = this.getSpeedMult();
    const effectiveGrindSpeed = this.grindSpeed * (speedMult > 1 ? 1.04 : 1.0);

    const dtParam = (this.splineDir * effectiveGrindSpeed * dt) / Math.max(0.5, spline.length);
    this.splineT += dtParam;

    if (spline === this.splines.perimeterLoopSpline) {
      this._emit('grind:loopProgress', () => ({ spline, deltaT: dtParam }));
    }

    if (spline.closed) {
      this.splineT = ((this.splineT % 1.0) + 1.0) % 1.0;
    } else if (this.splineT <= 0.01 || this.splineT >= 0.99) {
      const endT = THREE.MathUtils.clamp(this.splineT, 0.01, 0.99);
      spline.curve.getTangentAt(endT, this._vTangent).normalize().multiplyScalar(this.splineDir);
      this.velocity.copy(this._vTangent).multiplyScalar(effectiveGrindSpeed);
      this.velocity.y = Math.max(this.velocity.y, 4.8);
      this.activeSpline = null;
      this.grindCooldown = 0.28;
      this.coyoteTimer = this.tuning.coyoteTime;
      this.airOrigin = 'spline';
      this.airOriginSplineId = spline.id;
      this.state = 'AIRBORNE';
      this.canGlide = true;
      this._triggerSquash(3.8);
      this.sound.playJump(1.05);
      return;
    }

    const pos = spline.curve.getPointAt(this.splineT, this._v3);
    const tan = spline.curve.getTangentAt(this.splineT, this._vTangent).normalize().multiplyScalar(this.splineDir);

    // Subtle downhill slope acceleration makes coaster & branch drops feel fast and weighty
    if (tan.y < -0.08) {
      this.grindSpeed = Math.min(
        this.tuning.grindMaxSpeed * speedMult,
        this.grindSpeed + (-tan.y) * 9.5 * dt
      );
    } else if (tan.y > 0.12 && this.grindSpeed > this.tuning.grindMinSpeed * speedMult) {
      this.grindSpeed = Math.max(
        this.tuning.grindMinSpeed * speedMult,
        this.grindSpeed - tan.y * 4.2 * dt
      );
    }

    this.position.set(pos.x, pos.y + spline.radius + 0.04, pos.z);
    this.velocity.copy(tan).multiplyScalar(effectiveGrindSpeed);
    this.facingYaw = Math.atan2(tan.x, tan.z);

    this.tricks.addContinuousPoints(220 * dt);

    this.balanceDriftPhase += dt * 3.1;
    const naturalDrift = Math.sin(this.balanceDriftPhase) * 0.9 + this.balance * 1.38;
    this.balanceVel += (naturalDrift + steerX * 3.95) * dt;
    this.balanceVel *= Math.exp(-2.25 * dt);
    this.balance += this.balanceVel * dt;

    this.targetCameraRoll = THREE.MathUtils.clamp(-this.balance * 0.16, -0.18, 0.18);

    this.sparkTimer -= dt;
    if (this.sparkTimer <= 0) {
      if (spline.type === 'powerline') {
        this.sparkTimer = 0.035;
        this.world.spawnParticles(pos, 3, 0x38e8ff, 6.2, 0.24, 0.58);
        if (Math.random() < 0.45) {
          this.world.spawnParticles(pos, 1, 0xffffff, 7.5, 0.18, 0.5);
        }
      } else {
        this.sparkTimer = 0.055;
        const sparkColor = spline.type === 'vine'
          ? 0x66ff66
          : (spline.type === 'branch' ? 0xffba42 : 0xfff35c);
        this.world.spawnParticles(pos, 2, sparkColor, 4.2, 0.26, 0.6);
      }
    }

    if (Math.abs(this.balance) >= 1.0) {
      const side = Math.sign(this.balance);
      const right = this._v1.set(-tan.z, 0, tan.x).normalize();
      this.velocity.addScaledVector(right, side * 7.5);
      this.velocity.y = 5.5;
      this.activeSpline = null;
      this.grindCooldown = 0.55;
      this.tricks.bailCombo('LOST BALANCE!');
      this.enterRagdoll(false);
      return;
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = 0;
      this.activeSpline = null;
      this.grindCooldown = 0.26;
      this.airOrigin = 'spline';
      this.airOriginSplineId = spline.id;
      this.velocity.copy(tan).multiplyScalar(effectiveGrindSpeed * 0.96);
      this.velocity.y = Math.max(12.2 * this.getJumpMult(), this.velocity.y + 8.5);
      this.state = 'AIRBORNE';
      this.canGlide = false;
      this._triggerSquash(5.5);
      this.sound.playJump(1.22);
      const jumpColor = spline.type === 'powerline'
        ? 0x38e8ff
        : (spline.type === 'vine' ? 0x66ff66 : 0xfff35c);
      this.world.spawnParticles(this.position, 8, jumpColor, 4.6, 0.35, 0.85);
    }
  }

  _updateManual(dt, steerX) {
    if (!this.keys.manual) {
      this.balance = 0;
      this.balanceVel = 0;
      this.state = 'SCURRY';
      return;
    }

    this.airDashAvailable = true;
    const speedMult = this.getSpeedMult();

    this.facingYaw -= steerX * this.tuning.manualTurnRate * dt;
    const manualSpeed = Math.max(9.8 * speedMult, Math.min(14.5 * speedMult, Math.hypot(this.velocity.x, this.velocity.z)));
    this.velocity.x = Math.sin(this.facingYaw) * manualSpeed;
    this.velocity.z = Math.cos(this.facingYaw) * manualSpeed;
    this.velocity.y -= this.tuning.gravity * this.getGravityScale() * dt;

    const prevX = this.position.x;
    const prevY = this.position.y;
    const prevZ = this.position.z;
    this.position.addScaledVector(this.velocity, dt);

    const fwdDir = this._v1.set(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
    this.grounded = false;
    this._resolveWorldCollisions(fwdDir, true, prevX, prevY, prevZ, true);

    if (this.state !== 'MANUAL') return;

    if (!this.grounded) {
      this.balance = 0;
      this.balanceVel = 0;
      this.coyoteTimer = this.tuning.coyoteTime;
      this.state = 'AIRBORNE';
      return;
    }

    this.balanceDriftPhase += dt * 2.8;
    const naturalDrift = Math.sin(this.balanceDriftPhase * 1.1) * 0.85 + this.balance * 1.25;
    this.balanceVel += (naturalDrift + steerX * 3.6) * dt;
    this.balanceVel *= Math.exp(-2.3 * dt);
    this.balance += this.balanceVel * dt;

    this.tricks.addContinuousPoints(140 * dt);
    this.targetCameraRoll = THREE.MathUtils.clamp(-this.balance * 0.1, -0.12, 0.12);

    if (Math.abs(this.balance) >= 1.0) {
      this.tricks.bailCombo('MANUAL BAIL!');
      this.enterRagdoll(false);
      return;
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = 0;
      this.balance = 0;
      this.balanceVel = 0;
      this.grounded = false;
      this.canGlide = false;
      this.airOrigin = 'ground';
      this.velocity.y = 12.2 * this.getJumpMult();
      this.state = 'AIRBORNE';
      this._triggerSquash(5.2);
      this.sound.playJump(1.12);
      this.world.spawnParticles(this.position, 6, 0xc77dff, 3.6, 0.32, 0.8);
    }
  }

  _updateStandardMovement(dt, moveDir, hasInput) {
    const prevYaw = this.facingYaw;
    const sprinting = this._isSprinting();
    const speedMult = this.getSpeedMult();
    const jumpMult = this.getJumpMult();
    const gravScale = this.getGravityScale();
    const maxSpeed = (sprinting ? this.tuning.sprintSpeed : this.tuning.baseSpeed) * speedMult;

    const terrainYNow = this._getTerrainY(this.position.x, this.position.z);
    const heightAboveTerrain = this.position.y - terrainYNow;

    const horizVel = this._vHorizVel.set(this.velocity.x, 0, this.velocity.z);
    const horizSpeed = horizVel.length();

    const wantsManual = this.grounded && this.keys.manual && (horizSpeed > 1.0 || this.tricks.active);

    if (wantsManual) {
      this.state = 'MANUAL';
      this.techRollWindow = 0;
      this.balance = 0;
      this.balanceVel = (Math.random() < 0.5 ? -1 : 1) * 0.25;
      this.tricks.addTrick('NOSE-MANUAL', 200, false, true);
      return;
    }

    // Measure height above the actual surface beneath us (pier, roof, bridge, ramp, or terrain)
    // so gliding/diving doesn't trigger prematurely 1cm above elevated piers or rooftops!
    let heightAboveSurface = heightAboveTerrain;
    if (!this.grounded && this.jumpHeld && this.velocity.y < 1.2) {
      heightAboveSurface = this.position.y - this._getSurfaceBelowY(this.position.x, this.position.z, this.position.y + 0.15);
    }

    const wantsGlide = !this.grounded && this.jumpHeld && this.velocity.y < 1.2 && heightAboveSurface > 0.7;
    const isGliding = wantsGlide && this.canGlide;
    const isDiving = isGliding && this.keys.forward && heightAboveSurface > 2.0;

    if (this.grounded) {
      this.coyoteTimer = this.tuning.coyoteTime;
      this.canGlide = false;
      this.diveEnergy = 0;
      this.airDashAvailable = true;
      this.lastWallId = -1;
      this.airOrigin = 'ground';
      this.airOriginSplineId = -1;
      if (heightAboveTerrain < 6.0) this.launchedFromHighBranch = false;

      if (hasInput) {
        const targetVel = this._v1.copy(moveDir).multiplyScalar(maxSpeed);
        let dot = 1;
        if (horizSpeed > 2) {
          dot = (horizVel.x * moveDir.x + horizVel.z * moveDir.z) / horizSpeed;
        }
        const accel = (dot < 0.25 ? 56 : (sprinting ? 44 : 48)) * this._modFrictionMult;
        horizVel.lerp(targetVel, Math.min(1, (accel / Math.max(8, maxSpeed)) * dt * 2.4));

        // Fun downhill momentum boost on sculpted hills, beach dunes & alpine ski slopes!
        if (Math.abs(heightAboveTerrain) < 0.28 && this.world && typeof this.world.getTerrainHeight === 'function') {
          const tn = this._getTerrainNormal(this.position.x, this.position.z, this._vNormal);
          const slopeDownDot = tn.x * moveDir.x + tn.z * moveDir.z;
          if (slopeDownDot > 0.14) {
            const downhillCap = maxSpeed * 1.42;
            const boosted = Math.min(downhillCap, horizVel.length() + slopeDownDot * 14.0 * dt);
            if (horizVel.lengthSq() > 0.1) horizVel.setLength(boosted);
          }
        }

        if (!this.inWater) {
          const dustColor = this.world.theme === 'christmas' ? 0xeef6ff : 0xe0c89a;
          if (dot < 0.35 && horizSpeed > 8.5) {
            this.dustTimer -= dt;
            if (this.dustTimer <= 0) {
              this.dustTimer = 0.06;
              this.world.spawnParticles(this.position, 2, dustColor, 2.8, 0.32, 0.75);
            }
          } else if (sprinting && horizSpeed > 15.0) {
            this.dustTimer -= dt;
            if (this.dustTimer <= 0) {
              this.dustTimer = 0.11;
              this.world.spawnParticles(this.position, 1, dustColor, 2.1, 0.26, 0.55);
            }
          }
        }

        const targetYaw = Math.atan2(moveDir.x, moveDir.z);
        this.facingYaw = this._lerpAngle(this.facingYaw, targetYaw, Math.min(1, dt * 16));
      } else {
        horizVel.multiplyScalar(Math.exp(-13.5 * this._modFrictionMult * dt));
        if (horizVel.lengthSq() < 0.02) horizVel.set(0, 0, 0);
      }

      this.velocity.x = horizVel.x;
      this.velocity.z = horizVel.z;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      if (!this.jumpHeld || this.velocity.y < 0.5) this.canGlide = true;

      if (isGliding) {
        if (isDiving) {
          this.diveEnergy = Math.min(1, this.diveEnergy + dt * 0.85);
          this.diveParticleTimer -= dt;
          if (this.diveParticleTimer <= 0) {
            this.diveParticleTimer = 0.055;
            this.world.spawnParticles(this.position, 2, 0xb8f5ff, 4.8, 0.28, 0.65);
          }
        } else if (
          this.diveEnergy >= 0.45 &&
          this.swoopCooldown <= 0 &&
          (this.keys.backward || !this.keys.forward)
        ) {
          const power = 0.5 + 0.5 * this.diveEnergy;
          const boostSpeed = Math.min(this.tuning.diveMaxSpeed * speedMult, horizSpeed + 4.8 * power);
          const fx = Math.sin(this.facingYaw);
          const fz = Math.cos(this.facingYaw);
          horizVel.set(fx * boostSpeed, 0, fz * boostSpeed);
          this.velocity.y = Math.max(this.velocity.y, 7.2 + power * 5.0);
          this.diveEnergy = 0;
          this.swoopCooldown = 1.25;
          this.canGlide = true;
          this._triggerSquash(5.0);
          if (typeof this.sound.playSwoop === 'function') this.sound.playSwoop();
          else this.sound.playJump(1.32);
          this.tricks.addTrick('SWOOP BOOST', 250, true, true);
          this.world.spawnParticles(this.position, 14, 0x7ee8fa, 6.8, 0.45, 0.95);
          if (this.juice) {
            this.juice.addScreenShake(0.16);
            this.juice.spawnComicText('SWOOP!!', '#7ee8fa');
          }
        } else {
          this.diveEnergy = Math.max(0, this.diveEnergy - dt * 0.6);
        }

        const targetMaxGlide = (isDiving ? this.tuning.diveMaxSpeed : this.tuning.glideMaxSpeed) * speedMult;
        const speedGain = isDiving ? 11.5 : 6.0;
        const glideSpeed = Math.max(
          this.tuning.glideMinSpeed * speedMult,
          Math.min(targetMaxGlide, horizSpeed + speedGain * dt)
        );
        if (hasInput) {
          const targetYaw = Math.atan2(moveDir.x, moveDir.z);
          this.facingYaw = this._lerpAngle(this.facingYaw, targetYaw, Math.min(1, dt * 4.8));
        }
        const fwd = this._v1.set(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw)).multiplyScalar(glideSpeed);
        horizVel.lerp(fwd, Math.min(1, dt * 5.2));
        this.velocity.x = horizVel.x;
        this.velocity.z = horizVel.z;
      } else {
        this.diveEnergy = Math.max(0, this.diveEnergy - dt * 1.4);
        if (hasInput) {
          const airMax = Math.max(maxSpeed, horizSpeed);
          horizVel.x += moveDir.x * 26 * dt;
          horizVel.z += moveDir.z * 26 * dt;
          if (horizVel.length() > airMax) horizVel.setLength(airMax);
          this.velocity.x = horizVel.x;
          this.velocity.z = horizVel.z;

          const targetYaw = Math.atan2(moveDir.x, moveDir.z);
          this.facingYaw = this._lerpAngle(this.facingYaw, targetYaw, Math.min(1, dt * 9));
        }
      }
    }

    if (this.jumpBufferTimer > 0 && (this.grounded || this.coyoteTimer > 0)) {
      const isTechRoll = this.grounded && this.techRollWindow > 0;
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.techRollWindow = 0;
      this.grounded = false;
      this.canGlide = false;
      this.velocity.y = ((sprinting ? this.tuning.sprintJumpVel : this.tuning.jumpVel) + (isTechRoll ? 1.5 : 0)) * jumpMult;

      if (isTechRoll) {
        const rollDirX = hasInput ? moveDir.x : Math.sin(this.facingYaw);
        const rollDirZ = hasInput ? moveDir.z : Math.cos(this.facingYaw);
        this.velocity.x += rollDirX * 3.8;
        this.velocity.z += rollDirZ * 3.8;
        this.techRollAnim = 0.36;
        this._triggerSquash(6.4);
        this.tricks.addTrick('TECH ROLL', 200, false, true);
        this.sound.playJump(1.34);
        this.world.spawnParticles(this.position, 12, 0x48e5c2, 5.4, 0.38, 0.9);
        if (this.juice) this.juice.spawnComicText('TECH ROLL!', '#48e5c2');
      } else {
        if (sprinting && hasInput) {
          this.velocity.x += moveDir.x * 2.2;
          this.velocity.z += moveDir.z * 2.2;
        }
        this._triggerSquash(5.4);
        this.sound.playJump(this.mutators.bouncySquirrel ? 1.18 : 1.0);
        if (!this.inWater) {
          this.world.spawnParticles(this.position, 6, this.world.theme === 'christmas' ? 0xeef6ff : 0xd8efc8, 3.2, 0.3, 0.8);
        }
      }
    }

    const isSupermanPose = this.tricks.activeTrick && this.tricks.activeTrick.type === 'SUPERMAN';
    if (isSupermanPose) {
      this.velocity.y -= 5.5 * gravScale * dt;
      if (this.velocity.y < -1.2) this.velocity.y = -1.2;
    } else if (isGliding) {
      const glideGrav = isDiving ? 21.0 : 11.5;
      this.velocity.y -= glideGrav * gravScale * dt;
      const glideFloor = isDiving
        ? this.tuning.diveFloor * gravScale
        : (this.mutators.moonCanopy ? this.tuning.moonGlideFloor : this.tuning.glideFloor);
      if (this.velocity.y < glideFloor) {
        this.velocity.y += (glideFloor - this.velocity.y) * Math.min(1, dt * 10);
      }
    } else {
      const grav = ((!this.jumpHeld && this.velocity.y > 0) ? this.tuning.shortHopGravity : this.tuning.gravity) * gravScale;
      this.velocity.y -= grav * dt;
    }

    const prevX = this.position.x;
    const prevY = this.position.y;
    const prevZ = this.position.z;
    const impactVy = this.velocity.y;
    this.position.addScaledVector(this.velocity, dt);

    if (!this.grounded && this.velocity.y <= 4.5) {
      const surfaceYAfter = this._getSurfaceBelowY(this.position.x, this.position.z, this.position.y + 0.15);
      if ((this.position.y - surfaceYAfter) > 0.65) {
        if (this._trySnapToSpline(2.0, false)) return;
      }
    }

    let deltaYaw = this.facingYaw - prevYaw;
    while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    this.turnRate += ((deltaYaw / Math.max(0.001, dt)) - this.turnRate) * Math.min(1, dt * 10);
    if (horizSpeed > 6) {
      this.targetCameraRoll = THREE.MathUtils.clamp(-this.turnRate * 0.016, -0.085, 0.085);
    }

    const wasGrounded = this.grounded;
    this.grounded = false;
    this._resolveWorldCollisions(moveDir, hasInput, prevX, prevY, prevZ, wasGrounded);

    if (!wasGrounded && this.grounded) {
      // SUPER BOUNCE PAWS mutator: holding Space on a high landing springs straight back up!
      if (this.mutators.bouncySquirrel && this.jumpHeld && impactVy < -12.5) {
        this.grounded = false;
        this.canGlide = true;
        this.airDashAvailable = true;
        this.velocity.y = Math.min(26.0, Math.abs(impactVy) * 0.92 + 5.5);
        this._triggerSquash(7.5);
        this.sound.playBounce(1.18);
        this.tricks.addTrick('PAW BOUNCE', 200, true, true);
        this.world.spawnParticles(this.position, 14, 0xffbe0b, 6.8, 0.45, 0.95);
        if (this.juice) this.juice.spawnComicText('BOUNCE!!', '#ffbe0b');
      } else {
        if (impactVy < -14.0) {
          this.techRollWindow = this.tuning.techRollWindow;
        }

        const landedInWater = Boolean(
          this.world &&
          typeof this.world.getWaterAt === 'function' &&
          this.world.getWaterAt(this.position.x, this.position.y, this.position.z, this._waterScratch)
        );
        const landDust = this.world.theme === 'christmas' ? 0xeef6ff : 0xe8d4ad;

        if (impactVy < -17.5) {
          this._triggerSquash(-10.5);
          if (!landedInWater) {
            this.world.spawnParticles(this.position, 18, landDust, 6.8, 0.55, 1.15);
            this.sound.playBonk(1.1);
          }
          if (this.juice) {
            this.juice.triggerHitStop(0.04);
            this.juice.addScreenShake(0.36);
            if (!landedInWater) this.juice.spawnComicText('WHOA!', '#fff35c');
          }
        } else if (impactVy < -9.5) {
          this._triggerSquash(-7.0);
          if (!landedInWater) {
            this.world.spawnParticles(this.position, 10, landDust, 4.4, 0.4, 0.85);
          }
          if (this.juice) this.juice.addScreenShake(0.14);
        } else {
          this._triggerSquash(-4.0);
          if (!landedInWater) {
            this.world.spawnParticles(this.position, 4, landDust, 2.5, 0.25, 0.65);
          }
        }

        this._emit('player:landed', () => ({
          position: this.position.clone(),
          impactVy
        }));
      }
    }

    if (this.state !== 'CLIMB' && this.state !== 'WALLRUN' && this.state !== 'GRIND') {
      const postHorizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (!this.grounded) {
        this.state = isGliding ? 'GLIDE' : 'AIRBORNE';
      } else if (postHorizSpeed < 0.7) {
        this.state = 'IDLE';
      } else if (sprinting && postHorizSpeed > 13.0) {
        this.state = 'SPRINT';
      } else {
        this.state = 'SCURRY';
      }
    }
  }

  _updateClimb(dt, moveInX, moveInZ, camForward) {
    const tree = this.climbTree;
    if (!tree) {
      this.state = 'AIRBORNE';
      return;
    }

    this.airDashAvailable = true;
    this.lastWallId = -1;
    this.techRollWindow = 0;
    const speedMult = this.getSpeedMult();
    const jumpMult = this.getJumpMult();
    const climbSpeed = (this._isSprinting() ? 14.5 : 10.4) * speedMult;
    const baseY = Number.isFinite(tree.baseY)
      ? tree.baseY
      : (tree.type === 'tannenbaum' ? 1.1 : this._getTerrainY(tree.x, tree.z));
    const topY = tree.topY !== undefined ? tree.topY : tree.height;

    const dy = moveInZ * climbSpeed;
    this.position.y = Math.max(baseY, this.position.y + dy * dt);
    this.climbAngle -= moveInX * 2.6 * dt;

    const attachR = tree.radius + 0.3 * this.getKaijuScale();
    this.position.x = tree.x + Math.cos(this.climbAngle) * attachR;
    this.position.z = tree.z + Math.sin(this.climbAngle) * attachR;
    this.velocity.set(0, dy, 0);
    this.facingYaw = Math.atan2(tree.x - this.position.x, tree.z - this.position.z);

    if (Math.abs(dy) > 1) {
      this.dustTimer -= dt;
      if (this.dustTimer <= 0) {
        this.dustTimer = 0.1;
        this.world.spawnParticles(this.position, 2, 0x8f5d38, 2.2, 0.35, 0.65);
      }
    }

    if (this.position.y <= baseY + 0.15 && moveInZ < 0) {
      this.position.y = baseY;
      this.climbTree = null;
      this.climbCooldown = 0.25;
      this.grounded = true;
      this.state = 'IDLE';
      return;
    }

    if (this.position.y >= topY - 0.3) {
      this.climbTree = null;
      this.climbCooldown = 0.45;
      this.position.y = tree.canopyY + 0.35;
      this.velocity.set(camForward.x * 9.0, 10.5 * jumpMult, camForward.z * 9.0);
      this.state = 'AIRBORNE';
      this.airOrigin = 'climb';
      this.canGlide = true;
      this.launchedFromHighBranch = true;
      this._triggerSquash(6.0);
      this.tricks.addTrick('CANOPY LAUNCH', 300, false, true);
      this.sound.playJump(1.3);
      this.world.spawnParticles(this.position, 18, this.world.theme === 'christmas' ? 0xeef6ff : 0x57cc47, 6.5, 0.6, 1.15);
      return;
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = 0;
      const outward = this._v1.set(Math.cos(this.climbAngle), 0, Math.sin(this.climbAngle));
      if (camForward.dot(outward) > 0.1) outward.lerp(camForward, 0.45).normalize();
      this.climbTree = null;
      this.climbCooldown = 0.32;
      this.velocity.set(outward.x * 14.2, 12.8 * jumpMult, outward.z * 14.2);
      this.facingYaw = Math.atan2(outward.x, outward.z);
      this.state = 'AIRBORNE';
      this.airOrigin = 'climb';
      this.canGlide = false;
      this._triggerSquash(5.5);
      if (this.position.y > baseY + 7.5) this.launchedFromHighBranch = true;
      this.tricks.addTrick('TRUNK KICK', 250, true, true);
      this.sound.playJump(1.18);
      this.world.spawnParticles(this.position, 8, 0xb88652, 4.2, 0.38, 0.85);
    }
  }

  _updateWallRun(dt) {
    const fence = this.wallFence;
    if (!fence) {
      this.state = 'AIRBORNE';
      return;
    }

    this.airDashAvailable = true;
    this.techRollWindow = 0;
    this.wallTimer += dt;
    const speedMult = this.getSpeedMult();
    const runSpeed = Math.max(15.6 * speedMult, Math.hypot(this.velocity.x, this.velocity.z));

    this.velocity.y -= 5.8 * this.getGravityScale() * dt;
    if (this.velocity.y < -1.8) this.velocity.y = -1.8;

    const tangent = this._vTangent.copy(fence.tangentPosZ).multiplyScalar(this.wallDir);
    const wallNormal = this._vNormal.copy(fence.normalPosX).multiplyScalar(this.wallSide);

    this.velocity.x = tangent.x * runSpeed;
    this.velocity.z = tangent.z * runSpeed;
    this.position.addScaledVector(this.velocity, dt);

    const dx = this.position.x - fence.x;
    const dz = this.position.z - fence.z;
    const localZ = dx * fence.sin + dz * fence.cos;

    const wallOffset = 0.34 * (this.mutators.giantKaiju ? 1.55 : 1.0);
    const clampedX = this.wallSide * (fence.halfX + wallOffset);
    this.position.x = fence.x + clampedX * fence.cos + localZ * fence.sin;
    this.position.z = fence.z - clampedX * fence.sin + localZ * fence.cos;

    this.facingYaw = Math.atan2(tangent.x, tangent.z);
    this.targetCameraRoll = -this.wallSide * this.wallDir * 0.24;
    this.tricks.addContinuousPoints(160 * dt);

    this.dustTimer -= dt;
    if (this.dustTimer <= 0) {
      this.dustTimer = 0.08;
      this.world.spawnParticles(this.position, 2, 0xdcb97a, 2.5, 0.3, 0.65);
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = 0;
      this.wallFence = null;
      this.wallCooldown = 0.28;
      this.state = 'AIRBORNE';
      this.airOrigin = 'wall';
      this.canGlide = false;
      this.velocity.x = tangent.x * (runSpeed * 0.92) + wallNormal.x * 11.4;
      this.velocity.z = tangent.z * (runSpeed * 0.92) + wallNormal.z * 11.4;
      this.velocity.y = 12.0 * this.getJumpMult();
      this.facingYaw = Math.atan2(this.velocity.x, this.velocity.z);
      this._triggerSquash(5.5);
      this.tricks.addTrick('WALL-KICK', 300, true, true);
      this.sound.playJump(1.26);
      this.world.spawnParticles(this.position, 9, 0xffba42, 4.6, 0.38, 0.85);
      return;
    }

    const fBaseY = fence.baseY || 0;
    const fTopY = fBaseY + fence.height;
    const outOfBounds = Math.abs(localZ) > fence.halfZ + 0.25 || this.position.y < fBaseY + 0.35 || this.position.y > fTopY + 0.4;
    if (this.wallTimer >= this.wallMaxTime || outOfBounds) {
      this.wallFence = null;
      this.wallCooldown = 0.35;
      this.coyoteTimer = this.tuning.coyoteTime;
      this.state = 'AIRBORNE';
      this.airOrigin = 'wall';
      this.canGlide = true;
      this.velocity.x = tangent.x * runSpeed + wallNormal.x * 6.5;
      this.velocity.z = tangent.z * runSpeed + wallNormal.z * 6.5;
      this.velocity.y = Math.max(this.velocity.y, 5.2);
      this.sound.playJump(0.95);
    }
  }

  _updateRagdoll(dt) {
    this.velocity.y -= 27.0 * this.getGravityScale() * dt;
    this.position.addScaledVector(this.velocity, dt);

    const angSpeed = this.ragdollAngVel.length();
    if (angSpeed > 0.001) {
      const axis = this._v1.copy(this.ragdollAngVel).normalize();
      this._qScratch.setFromAxisAngle(axis, angSpeed * dt);
      this.ragdollQuat.premultiply(this._qScratch).normalize();
    }

    const cannonRestitution = this.mutators.ragdollCannon ? 0.88 : (this.mutators.bouncySquirrel ? 0.8 : 0.64);

    const bounce = (nx, ny, nz, restitution = cannonRestitution, impactTarget = null) => {
      const vn = this.velocity.x * nx + this.velocity.y * ny + this.velocity.z * nz;
      if (vn < 0) {
        const effRest = this.mutators.ragdollCannon ? Math.max(restitution, 0.86) : restitution;
        const impulse = -(1 + effRest) * vn;
        this.velocity.x += nx * impulse;
        this.velocity.y += ny * impulse;
        this.velocity.z += nz * impulse;

        this.ragdollAngVel.set(
          (Math.random() - 0.5) * Math.min(18, Math.abs(vn) * 1.4),
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * Math.min(18, Math.abs(vn) * 1.4)
        );
        if (Math.abs(vn) > 3.2) {
          this.ragdollBounceWindow = 0.24;
        }
        if (impactTarget && Math.abs(vn) > 2.2) {
          if (this.tricks.onRagdollImpact(impactTarget)) {
            this.world.spawnParticles(this.position, 22, 0xfff35c, 9.0, 0.7, 1.3);
            this.world.spawnShockwave(this.position);
          }
        }
        if (Math.abs(vn) > 3.5 && this.ragdollBonkCooldown <= 0) {
          this.ragdollBonkCooldown = 0.12;
          this.sound.playBonk(Math.min(1.5, Math.abs(vn) / 10));
          this.world.spawnParticles(this.position, 5, 0xfff1d6, 3.8, 0.35, 0.75);
          if (this.juice && Math.abs(vn) > 9) this.juice.addScreenShake(0.24);
        }
      }
    };

    // Sculpted terrain bounce along surface normal (tumbles realistically down hills & dunes!)
    const terrainY = this._getTerrainY(this.position.x, this.position.z);
    const floorY = terrainY + 0.32 * this.getKaijuScale();
    if (this.position.y < floorY) {
      this.position.y = floorY;
      const tn = this._getTerrainNormal(this.position.x, this.position.z, this._vNormal);
      bounce(tn.x, tn.y, tn.z, cannonRestitution, 'ground');
      const drag = this.mutators.ragdollCannon ? 0.55 : 1.1;
      const damp = Math.exp(-drag * dt);
      this.velocity.x *= damp;
      this.velocity.z *= damp;
      this.ragdollAngVel.multiplyScalar(Math.exp(-1.6 * dt));
      if (this.velocity.lengthSq() < 2.5) this.launchedFromHighBranch = false;
    }

    const ragR = 0.38 * Math.min(1.55, this.getKaijuScale());

    const bouncers = this.world.bouncers;
    for (let i = 0; i < bouncers.length; i++) {
      const b = bouncers[i];
      const maxR = Math.max(b.canopyRadius + 0.25, (b.poleRadius || 0) + ragR);
      const dx = this.position.x - b.x;
      if (Math.abs(dx) > maxR) continue;
      const dz = this.position.z - b.z;
      if (Math.abs(dz) > maxR) continue;
      const dSq = dx * dx + dz * dz;

      if (Math.abs(this.position.y - b.canopyY) < 0.95 && this.velocity.y < 6 && dSq < (b.canopyRadius + 0.25) * (b.canopyRadius + 0.25)) {
        this.position.y = b.canopyY + 0.55;
        this.velocity.y = b.bounceVel * 1.05;
        this.velocity.x += (Math.random() - 0.5) * 6;
        this.velocity.z += (Math.random() - 0.5) * 6;
        this.ragdollAngVel.set(16, 12, -14);
        this.ragdollBounceWindow = 0.24;
        this.world.triggerBouncerSquish(b);
        this.sound.playBounce(1.05);
        continue;
      }

      const poleTop = Number.isFinite(b.poleTopY) ? b.poleTopY : (b.canopyY - 0.35);
      if (b.poleRadius > 0 && this.position.y < poleTop) {
        const minD = b.poleRadius + ragR;
        if (dSq < minD * minD && dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const nz = dz / d;
          this.position.x = b.x + nx * minD;
          this.position.z = b.z + nz * minD;
          bounce(nx, 0, nz, 0.75, 'tree');
        }
      }
    }

    const trees = this.world.trees;
    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      const tTopY = t.topY !== undefined ? t.topY : t.height;
      const tBaseY = t.baseY || 0;
      if (this.position.y >= tTopY + 0.5 || this.position.y < tBaseY - 0.5) continue;
      const minD = t.radius + 0.42;
      const dx = this.position.x - t.x;
      if (Math.abs(dx) > minD) continue;
      const dz = this.position.z - t.z;
      if (Math.abs(dz) > minD) continue;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        this.position.x = t.x + nx * minD;
        this.position.z = t.z + nz * minD;
        bounce(nx, 0, nz, 0.75, 'tree');
      }
    }

    const poles = this.splines.poles;
    for (let i = 0; i < poles.length; i++) {
      const p = poles[i];
      const pBaseY = p.baseY || 0;
      const pTopY = p.topY !== undefined ? p.topY : pBaseY + p.height;
      if (this.position.y >= pTopY + 0.3 || this.position.y < pBaseY - 0.5) continue;
      const minD = p.radius + 0.38;
      const dx = this.position.x - p.x;
      if (Math.abs(dx) > minD) continue;
      const dz = this.position.z - p.z;
      if (Math.abs(dz) > minD) continue;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        this.position.x = p.x + nx * minD;
        this.position.z = p.z + nz * minD;
        bounce(nx, 0, nz, 0.75, 'tree');
      }
    }

    const fences = this.world.fences;
    for (let i = 0; i < fences.length; i++) {
      const f = fences[i];
      const fBaseY = f.baseY || 0;
      const fTopY = fBaseY + f.height;
      if (this.position.y >= fTopY + 0.35 || this.position.y < fBaseY - 0.4) continue;
      const maxSpan = f.halfX + f.halfZ + 0.5;
      const dx = this.position.x - f.x;
      if (Math.abs(dx) > maxSpan) continue;
      const dz = this.position.z - f.z;
      if (Math.abs(dz) > maxSpan) continue;

      const lx = dx * f.cos - dz * f.sin;
      const lz = dx * f.sin + dz * f.cos;
      const rx = f.halfX + 0.42;
      const rz = f.halfZ + 0.42;
      if (Math.abs(lx) < rx && Math.abs(lz) < rz) {
        const penX = rx - Math.abs(lx);
        const penZ = rz - Math.abs(lz);
        if (penX <= penZ) {
          const side = lx >= 0 ? 1 : -1;
          const clampedX = side * rx;
          this.position.x = f.x + clampedX * f.cos + lz * f.sin;
          this.position.z = f.z - clampedX * f.sin + lz * f.cos;
          bounce(f.normalPosX.x * side, 0, f.normalPosX.z * side, 0.72, 'fence');
        } else {
          const end = lz >= 0 ? 1 : -1;
          const clampedZ = end * rz;
          this.position.x = f.x + lx * f.cos + clampedZ * f.sin;
          this.position.z = f.z - lx * f.sin + clampedZ * f.cos;
          bounce(f.tangentPosZ.x * end, 0, f.tangentPosZ.z * end, 0.72, 'fence');
        }
      }
    }

    const boxes = this.world.boxes;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const dy = this.position.y - b.y;
      const ry = b.hy + ragR;
      if (Math.abs(dy) >= ry) continue;

      const maxSpan = b.hx + b.hz + ragR + 0.1;
      const dx = this.position.x - b.x;
      if (Math.abs(dx) > maxSpan) continue;
      const dz = this.position.z - b.z;
      if (Math.abs(dz) > maxSpan) continue;

      const cos = b.cos !== undefined ? b.cos : 1;
      const sin = b.sin !== undefined ? b.sin : 0;

      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      const rx = b.hx + ragR;
      const rz = b.hz + ragR;

      if (Math.abs(lx) < rx && Math.abs(lz) < rz) {
        const penX = rx - Math.abs(lx);
        const penY = ry - Math.abs(dy);
        const penZ = rz - Math.abs(lz);

        if (penY <= penX && penY <= penZ) {
          const sideY = dy >= 0 ? 1 : -1;
          this.position.y = b.y + sideY * ry;
          bounce(0, sideY, 0, sideY > 0 ? 0.62 : 0.72, sideY > 0 ? 'ground' : 'fence');
          if (sideY > 0) {
            const drag = this.mutators.ragdollCannon ? 0.55 : 1.1;
            const damp = Math.exp(-drag * dt);
            this.velocity.x *= damp;
            this.velocity.z *= damp;
            if (this.velocity.lengthSq() < 2.5) this.launchedFromHighBranch = false;
          }
        } else if (penX <= penZ) {
          const sideX = lx >= 0 ? 1 : -1;
          const nlx = sideX * rx;
          this.position.x = b.x + nlx * cos + lz * sin;
          this.position.z = b.z - nlx * sin + lz * cos;
          bounce(sideX * cos, 0, -sideX * sin, 0.72, 'fence');
        } else {
          const sideZ = lz >= 0 ? 1 : -1;
          const nlz = sideZ * rz;
          this.position.x = b.x + lx * cos + nlz * sin;
          this.position.z = b.z - lx * sin + nlz * cos;
          bounce(sideZ * sin, 0, sideZ * cos, 0.72, 'fence');
        }
      }
    }

    const ramps = this.world.ramps;
    for (let i = 0; i < ramps.length; i++) {
      const r = ramps[i];
      const rBaseY = r.baseY || 0;
      if (this.position.y > rBaseY + r.height + ragR + 0.4 || this.position.y < rBaseY - 0.5) continue;
      const halfW = r.width * 0.5;
      const halfL = r.length * 0.5;
      const maxSpan = halfW + halfL + ragR + 0.2;
      const dx = this.position.x - r.x;
      if (Math.abs(dx) > maxSpan) continue;
      const dz = this.position.z - r.z;
      if (Math.abs(dz) > maxSpan) continue;

      const lx = dx * r.cos - dz * r.sin;
      const lz = dx * r.sin + dz * r.cos;

      if (Math.abs(lx) < halfW + ragR && lz >= -halfL - ragR && lz <= halfL + ragR) {
        const frac = THREE.MathUtils.clamp((lz + halfL) / r.length, 0, 1);
        const surfY = rBaseY + frac * r.height;

        if (this.position.y < surfY + ragR && this.position.y >= surfY - 0.75) {
          this.position.y = surfY + ragR;
          const cosA = Math.cos(r.slopeAngle);
          const sinA = Math.sin(r.slopeAngle);
          bounce(-sinA * r.sin, cosA, -sinA * r.cos, 0.68, 'ground');
        } else if (this.position.y < surfY - 0.75) {
          const penX = (halfW + ragR) - Math.abs(lx);
          const penBack = (halfL + ragR) - lz;
          if (penX < penBack) {
            const sideX = lx >= 0 ? 1 : -1;
            const nlx = sideX * (halfW + ragR);
            this.position.x = r.x + nlx * r.cos + lz * r.sin;
            this.position.z = r.z - nlx * r.sin + lz * r.cos;
            bounce(sideX * r.cos, 0, -sideX * r.sin, 0.72, 'fence');
          } else if (lz > 0) {
            const nlz = halfL + ragR;
            this.position.x = r.x + lx * r.cos + nlz * r.sin;
            this.position.z = r.z - lx * r.sin + nlz * r.cos;
            bounce(r.sin, 0, r.cos, 0.72, 'fence');
          }
        }
      }
    }

    const bounds = this._getWorldBounds(0.8);
    if (this.position.x > bounds.maxX) { this.position.x = bounds.maxX; bounce(-1, 0, 0, 0.75, 'fence'); }
    else if (this.position.x < bounds.minX) { this.position.x = bounds.minX; bounce(1, 0, 0, 0.75, 'fence'); }
    if (this.position.z > bounds.maxZ) { this.position.z = bounds.maxZ; bounce(0, 0, -1, 0.75, 'fence'); }
    else if (this.position.z < bounds.minZ) { this.position.z = bounds.minZ; bounce(0, 0, 1, 0.75, 'fence'); }
  }

  _resolveWorldCollisions(moveDir, hasInput, prevX = this.position.x, prevY = this.position.y, prevZ = this.position.z, wasGrounded = false) {
    const kaijuScale = this.getKaijuScale();
    const radius = 0.34 * (this.mutators.giantKaiju ? 1.55 : 1.0);
    const headClear = 0.35 * Math.min(1.6, kaijuScale);

    // Sculpted terrain floor collision + silky downhill ground-sticking
    const terrainY = this._getTerrainY(this.position.x, this.position.z);
    const prevTerrainY = this._getTerrainY(prevX, prevZ);
    const wasOnTerrain = wasGrounded && Math.abs(prevY - prevTerrainY) < 0.28;

    if (this.position.y <= terrainY) {
      this.position.y = terrainY;
      if (this.velocity.y < 0) this.velocity.y = 0;
      this.grounded = true;
    } else if (wasOnTerrain && this.velocity.y <= 0.5 && (this.position.y - terrainY) <= this.tuning.downhillSnapHeight) {
      this.position.y = terrainY;
      this.velocity.y = 0;
      this.grounded = true;
    }

    const ramps = this.world.ramps;
    for (let i = 0; i < ramps.length; i++) {
      const r = ramps[i];
      const rBaseY = r.baseY || 0;
      if (this.position.y > rBaseY + r.height + 0.85 || this.position.y < rBaseY - 0.5) continue;
      const halfW = r.width * 0.5;
      const halfL = r.length * 0.5;
      const maxSpan = halfW + halfL + radius + 0.3;
      const dx = this.position.x - r.x;
      if (Math.abs(dx) > maxSpan) continue;
      const dz = this.position.z - r.z;
      if (Math.abs(dz) > maxSpan) continue;

      const lx = dx * r.cos - dz * r.sin;
      const lz = dx * r.sin + dz * r.cos;

      if (Math.abs(lx) < halfW + radius * 0.6 && lz >= -halfL - 0.15 && lz <= halfL + 0.15) {
        const frac = THREE.MathUtils.clamp((lz + halfL) / r.length, 0, 1);
        const surfY = rBaseY + frac * r.height;
        const fwdLocalZ = this.velocity.x * r.sin + this.velocity.z * r.cos;
        const expectedSlopeVy = Math.max(0, fwdLocalZ) * (r.height / r.length);
        const maxSnapVy = Math.max(9.0, expectedSlopeVy + 3.2);

        const crossedRamp = prevY >= surfY - 0.72 && this.position.y <= surfY + 0.48;
        const insideRampSlab = this.position.y <= surfY + 0.48 && this.position.y >= surfY - 1.15;

        if ((crossedRamp || insideRampSlab) && this.velocity.y <= maxSnapVy) {
          this.position.y = surfY;
          this.grounded = true;
          if (fwdLocalZ > 0.5) {
            this.velocity.y = Math.max(this.velocity.y, expectedSlopeVy);
            if (frac > 0.9 && fwdLocalZ > 9.5) {
              this.velocity.y = Math.max(this.velocity.y, expectedSlopeVy * 1.3 + 3.0);
              this.grounded = false;
              this.coyoteTimer = this.tuning.coyoteTime;
              this.canGlide = true;
              this._triggerSquash(5.2);
              this.tricks.addTrick('RAMP LAUNCH', 200, false, true);
            }
          } else if (this.velocity.y < 0) {
            this.velocity.y = 0;
          }
        } else if (this.position.y < surfY - 0.45) {
          const penX = (halfW + radius) - Math.abs(lx);
          const penZ = (halfL + radius) - Math.abs(lz);
          if (penX < penZ) {
            const sideX = lx >= 0 ? 1 : -1;
            const nlx = sideX * (halfW + radius);
            this.position.x = r.x + nlx * r.cos + lz * r.sin;
            this.position.z = r.z - nlx * r.sin + lz * r.cos;
            this._cancelInwardVelocity(sideX * r.cos, -sideX * r.sin);
          } else if (lz > 0) {
            const nlz = halfL + radius;
            this.position.x = r.x + lx * r.cos + nlz * r.sin;
            this.position.z = r.z - lx * r.sin + nlz * r.cos;
            this._cancelInwardVelocity(r.sin, r.cos);
          }
        }
      }
    }

    const bouncers = this.world.bouncers;
    for (let i = 0; i < bouncers.length; i++) {
      const b = bouncers[i];
      const maxR = Math.max(b.canopyRadius + 0.15, b.poleRadius + radius);
      const dx = this.position.x - b.x;
      if (Math.abs(dx) > maxR) continue;
      const dz = this.position.z - b.z;
      if (Math.abs(dz) > maxR) continue;
      const distXZ = Math.hypot(dx, dz);

      if (distXZ < b.canopyRadius + 0.15) {
        const surf = b.canopyY + 0.2 * (1 - distXZ / b.canopyRadius);
        const crossedBouncer = prevY >= surf - 0.45 && this.position.y <= surf + 0.55;
        const insideBouncerSlab = this.position.y <= surf + 0.55 && this.position.y >= surf - 0.85;
        if ((crossedBouncer || insideBouncerSlab) && this.velocity.y <= 3.0) {
          this.position.y = surf + 0.25;
          this.velocity.y = b.bounceVel * (this.mutators.bouncySquirrel ? 1.15 : 1.0);
          this.grounded = false;
          this.canGlide = true;
          this.airDashAvailable = true;
          this.lastWallId = -1;
          this.airOrigin = 'bouncer';
          this._triggerSquash(7.0);
          this.world.triggerBouncerSquish(b);
          this.sound.playBounce(b.name.includes('TRAMPOLINE') ? 0.92 : 1.1);
          this.tricks.addTrick(b.name, 350, true, false);
          if (this.juice) {
            this.juice.addScreenShake(0.2);
            this.juice.spawnComicText('BOING!!', '#7ee8fa');
          }
        }
      }

      const poleTop = Number.isFinite(b.poleTopY) ? b.poleTopY : (b.canopyY - 0.35);
      if (b.poleRadius > 0 && this.position.y < poleTop) {
        const minD = b.poleRadius + radius;
        if (distXZ < minD && distXZ > 0.001) {
          const nx = dx / distXZ;
          const nz = dz / distXZ;
          this.position.x = b.x + nx * minD;
          this.position.z = b.z + nz * minD;
          this._cancelInwardVelocity(nx, nz);
        }
      }
    }

    const poles = this.splines.poles;
    for (let i = 0; i < poles.length; i++) {
      const p = poles[i];
      const pBaseY = p.baseY || 0;
      const pTopY = p.topY !== undefined ? p.topY : pBaseY + p.height;
      if (this.position.y >= pTopY || this.position.y < pBaseY - 0.4) continue;
      const minD = p.radius + radius;
      const dx = this.position.x - p.x;
      if (Math.abs(dx) > minD) continue;
      const dz = this.position.z - p.z;
      if (Math.abs(dz) > minD) continue;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        this.position.x = p.x + nx * minD;
        this.position.z = p.z + nz * minD;
        this._cancelInwardVelocity(nx, nz);
      }
    }

    const trees = this.world.trees;
    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      const tBaseY = t.baseY || 0;
      const tTopY = t.topY !== undefined ? t.topY : t.height;
      const maxR = Math.max(t.canopyRadius, t.radius + radius);
      const dx = this.position.x - t.x;
      if (Math.abs(dx) > maxR) continue;
      const dz = this.position.z - t.z;
      if (Math.abs(dz) > maxR) continue;
      const distXZ = Math.hypot(dx, dz);

      if (distXZ < t.canopyRadius) {
        const crownY = t.canopyY - (distXZ / t.canopyRadius) * 0.95;
        const crossedCrown = prevY >= crownY - 0.45 && this.position.y <= crownY + 0.5;
        const insideCrownSlab = this.position.y <= crownY + 0.5 && this.position.y >= crownY - 0.75;
        if ((crossedCrown || insideCrownSlab) && this.velocity.y <= 0.5) {
          this.position.y = crownY;
          this.velocity.y = 0;
          this.grounded = true;
        }
      }

      if (this.position.y >= tBaseY - 0.35 && this.position.y < tTopY - 0.4) {
        const minD = t.radius + radius;
        if (distXZ < minD && distXZ > 0.001) {
          const nx = dx / distXZ;
          const nz = dz / distXZ;
          this.position.x = t.x + nx * minD;
          this.position.z = t.z + nz * minD;

          const approach = hasInput ? (moveDir.x * -nx + moveDir.z * -nz) : 0;
          const velApproach = -(this.velocity.x * nx + this.velocity.z * nz);
          if (this.climbCooldown <= 0 && (approach > 0.42 || velApproach > 4.2)) {
            this.climbTree = t;
            this.climbAngle = Math.atan2(dz, dx);
            this.state = 'CLIMB';
            this.grounded = false;
            this.techRollWindow = 0;
            this.diveEnergy = 0;
            this.velocity.set(0, 0, 0);
            this.sound.playJump(1.35);
            return;
          }

          this._cancelInwardVelocity(nx, nz);
        }
      }
    }

    const fences = this.world.fences;
    for (let i = 0; i < fences.length; i++) {
      const f = fences[i];
      const fBaseY = f.baseY || 0;
      const fTopY = fBaseY + f.height;
      if (this.position.y > fTopY + 0.55 || this.position.y < fBaseY - 0.5) continue;
      const maxSpan = f.halfX + f.halfZ + radius + 0.5;
      const dx = this.position.x - f.x;
      if (Math.abs(dx) > maxSpan) continue;
      const dz = this.position.z - f.z;
      if (Math.abs(dz) > maxSpan) continue;

      const lx = dx * f.cos - dz * f.sin;
      const lz = dx * f.sin + dz * f.cos;
      const rx = f.halfX + radius;
      const rz = f.halfZ + radius;

      if (Math.abs(lx) < rx + 0.35 && Math.abs(lz) < rz) {
        const crossedFenceTop = prevY >= fTopY - 0.25 && this.position.y <= fTopY + 0.42;
        const insideFenceTop = this.position.y >= fTopY - 0.25 && this.position.y <= fTopY + 0.42;

        if (Math.abs(lx) < rx && (crossedFenceTop || insideFenceTop) && this.velocity.y <= 0.5) {
          this.position.y = fTopY + 0.16;
          this.velocity.y = 0;
          this.grounded = true;
          continue;
        }

        if (this.position.y < fTopY) {
          const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
          const velAlongTangent = this.velocity.x * f.tangentPosZ.x + this.velocity.z * f.tangentPosZ.z;
          const angleCos = horizSpeed > 0.1 ? Math.abs(velAlongTangent) / horizSpeed : 0;

          if (
            !this.grounded &&
            this.wallCooldown <= 0 &&
            this.lastWallId !== f.id &&
            this.position.y > fBaseY + 0.45 &&
            this.position.y < fTopY - 0.2 &&
            Math.abs(lz) < f.halfZ - 0.4 &&
            Math.abs(lx) < rx + 0.28 &&
            horizSpeed > 5.5 &&
            angleCos > 0.42
          ) {
            this.wallFence = f;
            this.lastWallId = f.id;
            this.wallSide = lx >= 0 ? 1 : -1;
            this.wallDir = velAlongTangent >= 0 ? 1 : -1;
            this.wallTimer = 0;
            this.techRollWindow = 0;
            this.diveEnergy = 0;
            this.velocity.y = Math.max(this.velocity.y * 0.4, 2.2);
            this.state = 'WALLRUN';
            this.tricks.addTrick('FENCE WALL-RUN', 250, false, true);
            this.sound.playJump(1.12);
            return;
          }

          if (Math.abs(lx) < rx && Math.abs(lz) < rz) {
            const penX = rx - Math.abs(lx);
            const penZ = rz - Math.abs(lz);
            if (penX < penZ) {
              const side = lx >= 0 ? 1 : -1;
              const nlx = side * rx;
              this.position.x = f.x + nlx * f.cos + lz * f.sin;
              this.position.z = f.z - nlx * f.sin + lz * f.cos;
              this._cancelInwardVelocity(f.normalPosX.x * side, f.normalPosX.z * side);
            } else {
              const end = lz >= 0 ? 1 : -1;
              const nlz = end * rz;
              this.position.x = f.x + lx * f.cos + nlz * f.sin;
              this.position.z = f.z - lx * f.sin + nlz * f.cos;
              this._cancelInwardVelocity(f.tangentPosZ.x * end, f.tangentPosZ.z * end);
            }
          }
        }
      }
    }

    const boxes = this.world.boxes;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const topY = b.y + b.hy;
      const botY = b.y - b.hy;
      if (this.position.y > topY + 0.55 || this.position.y < botY - headClear - 0.1) continue;

      const maxSpan = b.hx + b.hz + radius + 0.1;
      const dx = this.position.x - b.x;
      if (Math.abs(dx) > maxSpan) continue;
      const dz = this.position.z - b.z;
      if (Math.abs(dz) > maxSpan) continue;

      const cos = b.cos !== undefined ? b.cos : 1;
      const sin = b.sin !== undefined ? b.sin : 0;

      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;

      const rx = b.hx + radius;
      const rz = b.hz + radius;

      if (Math.abs(lx) < rx && Math.abs(lz) < rz) {
        const crossedTop = prevY >= topY - 0.35 && this.position.y <= topY + 0.45;
        const insideTopSlab = this.position.y >= topY - 0.55 && this.position.y <= topY + 0.45;
        const canStepUp = this.grounded && topY > this.position.y && (topY - this.position.y) <= this.tuning.stepUpHeight;
        const hitCeiling = botY > terrainY + 0.6 && prevY <= botY - headClear * 0.45 && this.position.y > botY - headClear && this.velocity.y > 0;

        if (((crossedTop || insideTopSlab) && this.velocity.y <= 0.5) || canStepUp) {
          this.position.y = topY;
          if (this.velocity.y < 0) this.velocity.y = 0;
          this.grounded = true;
        } else if (hitCeiling) {
          this.position.y = botY - headClear;
          this.velocity.y = 0;
        } else if (this.position.y < topY - 0.15 && this.position.y > botY - headClear) {
          const penX = rx - Math.abs(lx);
          const penZ = rz - Math.abs(lz);
          let nlx = lx;
          let nlz = lz;
          if (penX < penZ) {
            const sideX = lx >= 0 ? 1 : -1;
            nlx = sideX * rx;
            this._cancelInwardVelocity(sideX * cos, -sideX * sin);
          } else {
            const sideZ = lz >= 0 ? 1 : -1;
            nlz = sideZ * rz;
            this._cancelInwardVelocity(sideZ * sin, sideZ * cos);
          }

          this.position.x = b.x + nlx * cos + nlz * sin;
          this.position.z = b.z - nlx * sin + nlz * cos;
        }
      }
    }

    const bounds = this._getWorldBounds(0.7);
    if (this.position.x > bounds.maxX) { this.position.x = bounds.maxX; if (this.velocity.x > 0) this.velocity.x = 0; }
    else if (this.position.x < bounds.minX) { this.position.x = bounds.minX; if (this.velocity.x < 0) this.velocity.x = 0; }
    if (this.position.z > bounds.maxZ) { this.position.z = bounds.maxZ; if (this.velocity.z > 0) this.velocity.z = 0; }
    else if (this.position.z < bounds.minZ) { this.position.z = bounds.minZ; if (this.velocity.z < 0) this.velocity.z = 0; }
  }

  _updateDropShadow() {
    if (!this.dropShadow) return;
    if (!this.rig.root.visible) {
      this.dropShadow.visible = false;
      return;
    }

    const px = this.position.x;
    const pz = this.position.z;

    // Fast path: when grounded on any surface, skip all 5 aerial projection loops!
    if (this.grounded && this.state !== 'RAGDOLL') {
      this.dropShadow.visible = true;
      this.dropShadow.position.set(px, this.position.y + 0.06, pz);
      this.dropShadow.scale.setScalar(this._kaijuVisualScale);
      this.dropShadow.material.opacity = 0.56;
      return;
    }

    let groundY = this._getTerrainY(px, pz);
    const py = this.position.y + 0.18;

    const boxes = this.world.boxes;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const topY = b.y + b.hy;
      if (topY > py || topY <= groundY) continue;
      const maxSpan = b.hx + b.hz;
      const dx = px - b.x;
      if (Math.abs(dx) > maxSpan) continue;
      const dz = pz - b.z;
      if (Math.abs(dz) > maxSpan) continue;

      const cos = b.cos !== undefined ? b.cos : 1;
      const sin = b.sin !== undefined ? b.sin : 0;
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) < b.hx && Math.abs(lz) < b.hz) {
        groundY = topY;
      }
    }

    const ramps = this.world.ramps;
    for (let i = 0; i < ramps.length; i++) {
      const r = ramps[i];
      const rBaseY = r.baseY || 0;
      if (rBaseY + r.height <= groundY) continue;
      const halfW = r.width * 0.5;
      const halfL = r.length * 0.5;
      const maxSpan = halfW + halfL;
      const dx = px - r.x;
      if (Math.abs(dx) > maxSpan) continue;
      const dz = pz - r.z;
      if (Math.abs(dz) > maxSpan) continue;

      const lx = dx * r.cos - dz * r.sin;
      const lz = dx * r.sin + dz * r.cos;
      if (Math.abs(lx) < halfW && Math.abs(lz) <= halfL) {
        const surfY = rBaseY + ((lz + halfL) / r.length) * r.height;
        if (surfY <= py && surfY > groundY) groundY = surfY;
      }
    }

    const bouncers = this.world.bouncers;
    for (let i = 0; i < bouncers.length; i++) {
      const b = bouncers[i];
      if (b.canopyY > py || b.canopyY <= groundY) continue;
      const dx = px - b.x;
      if (Math.abs(dx) > b.canopyRadius) continue;
      const dz = pz - b.z;
      if (Math.abs(dz) > b.canopyRadius) continue;
      if (dx * dx + dz * dz < b.canopyRadius * b.canopyRadius) {
        groundY = b.canopyY;
      }
    }

    const trees = this.world.trees;
    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      if (t.canopyY <= groundY) continue;
      const dx = px - t.x;
      if (Math.abs(dx) > t.canopyRadius) continue;
      const dz = pz - t.z;
      if (Math.abs(dz) > t.canopyRadius) continue;
      const dSq = dx * dx + dz * dz;
      if (dSq < t.canopyRadius * t.canopyRadius) {
        const crownY = t.canopyY - (Math.sqrt(dSq) / t.canopyRadius) * 0.95;
        if (crownY <= py && crownY > groundY) groundY = crownY;
      }
    }

    const fences = this.world.fences;
    for (let i = 0; i < fences.length; i++) {
      const f = fences[i];
      const topY = (f.baseY || 0) + f.height + 0.16;
      if (topY > py || topY <= groundY) continue;
      const maxSpan = f.halfX + f.halfZ + 0.3;
      const dx = px - f.x;
      if (Math.abs(dx) > maxSpan) continue;
      const dz = pz - f.z;
      if (Math.abs(dz) > maxSpan) continue;

      const lx = dx * f.cos - dz * f.sin;
      const lz = dx * f.sin + dz * f.cos;
      if (Math.abs(lx) < f.halfX + 0.25 && Math.abs(lz) < f.halfZ) groundY = topY;
    }

    const h = Math.max(0, this.position.y - groundY);
    if (h > 20) {
      this.dropShadow.visible = false;
      return;
    }

    const scale = Math.max(0.35, (1 - h * 0.042) * this._kaijuVisualScale);
    this.dropShadow.visible = true;
    this.dropShadow.position.set(px, groundY + 0.06, pz);
    this.dropShadow.scale.setScalar(scale);
    this.dropShadow.material.opacity = Math.max(0.1, 0.56 - h * 0.024);
  }

  _updateTrailRibbon(dt, speed, vState = this.state) {
    if (!this.trailMesh || dt <= 0) return;

    const isSpecial = this.tricks.isSpecialActive();
    const highSpeed = speed > 13.0 || vState === 'GLIDE' || vState === 'GRIND' || vState === 'WALLRUN';
    const wantTrail = !this.showcaseOverride && this.trailEnabled && this.rig.root.visible && vState !== 'RAGDOLL' && (highSpeed || (isSpecial && speed > 6.5));
    const targetOp = wantTrail ? (isSpecial ? 0.72 : (vState === 'GLIDE' || vState === 'GRIND' ? 0.56 : 0.42)) : 0;

    this._trailOpacity += (targetOp - this._trailOpacity) * Math.min(1, dt * 10);
    if (this._trailOpacity < 0.015) {
      this.trailMesh.visible = false;
      this._trailInitialized = false;
      return;
    }

    if (isSpecial) this._trailColorTarget.setHex(0xffd700);
    else if (vState === 'GRIND' && this.activeSpline && this.activeSpline.type === 'vine') {
      this._trailColorTarget.setHex(0x66ff66);
    } else if (vState === 'GLIDE' || (vState === 'GRIND' && this.activeSpline && this.activeSpline.type === 'powerline')) {
      this._trailColorTarget.setHex(0x38e8ff);
    } else if (this.mutators.turboJet) {
      this._trailColorTarget.setHex(0xff6b35);
    } else {
      this._trailColorTarget.setHex(0xffba42);
    }
    this.trailMat.color.lerp(this._trailColorTarget, Math.min(1, dt * 10));
    this.trailMat.opacity = this._trailOpacity;

    const kaiju = this._kaijuVisualScale;
    const headPos = this._v1.set(this.position.x, this.position.y + 0.42 * kaiju, this.position.z);

    if (!this._trailInitialized || headPos.distanceToSquared(this._trailPoints[0]) > 64) {
      for (let i = 0; i < TRAIL_SEGMENTS; i++) this._trailPoints[i].copy(headPos);
      this._trailInitialized = true;
      this._trailSampleTimer = 0;
    } else {
      this._trailSampleTimer -= Math.min(dt, 0.1);
      let steps = 0;
      while (this._trailSampleTimer <= 0 && steps < 4) {
        this._trailSampleTimer += 0.018;
        steps += 1;
        for (let i = TRAIL_SEGMENTS - 1; i > 0; i--) {
          this._trailPoints[i].copy(this._trailPoints[i - 1]);
        }
        this._trailPoints[0].copy(headPos);
      }
      if (this._trailSampleTimer < 0) this._trailSampleTimer = 0;
      this._trailPoints[0].copy(headPos);
    }

    const posAttr = this.trailMesh.geometry.attributes.position;
    const arr = posAttr.array;
    const specialPulse = isSpecial ? (1.12 + 0.14 * Math.sin(this.tailPhase * 2.4)) : 1.0;
    const baseHalfW = 0.24 * kaiju * specialPulse;

    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const p = this._trailPoints[i];
      const next = i < TRAIL_SEGMENTS - 1 ? this._trailPoints[i + 1] : p;
      const prev = i > 0 ? this._trailPoints[i - 1] : p;

      const tx = prev.x - next.x;
      const tz = prev.z - next.z;
      const len = Math.hypot(tx, tz);
      let rx, rz;
      if (len > 0.001) {
        rx = -tz / len;
        rz = tx / len;
      } else {
        rx = Math.cos(this.facingYaw);
        rz = -Math.sin(this.facingYaw);
      }

      const taper = (1 - i / (TRAIL_SEGMENTS - 1)) * baseHalfW;
      const vIdx = i * 6;
      arr[vIdx]     = p.x + rx * taper;
      arr[vIdx + 1] = p.y;
      arr[vIdx + 2] = p.z + rz * taper;
      arr[vIdx + 3] = p.x - rx * taper;
      arr[vIdx + 4] = p.y;
      arr[vIdx + 5] = p.z - rz * taper;
    }

    posAttr.needsUpdate = true;
    this.trailMesh.visible = true;
  }

  _updateVisuals(dt) {
    const rig = this.rig;
    const snap = dt <= 0;
    rig.root.position.copy(this.position);

    const targetKaiju = this.getKaijuScale();
    if (snap) {
      this._kaijuVisualScale = targetKaiju;
      rig.root.scale.setScalar(targetKaiju);
    } else if (Math.abs(this._kaijuVisualScale - targetKaiju) > 0.002) {
      this._kaijuVisualScale += (targetKaiju - this._kaijuVisualScale) * Math.min(1, dt * 10);
      rig.root.scale.setScalar(this._kaijuVisualScale);
    } else if (this._kaijuVisualScale !== targetKaiju) {
      this._kaijuVisualScale = targetKaiju;
      rig.root.scale.setScalar(targetKaiju);
    }

    const targetMega = this.mutators.megaTail ? 2.5 : 1.0;
    this._megaTailScale = snap ? targetMega : (this._megaTailScale + (targetMega - this._megaTailScale) * Math.min(1, dt * 10));

    const inShowcase = this.showcaseOverride;
    const vState = inShowcase ? 'IDLE' : this.state;
    const speed = inShowcase ? 0 : this.velocity.length();
    const horizSpeed = inShowcase ? 0 : Math.hypot(this.velocity.x, this.velocity.z);
    this.tailPhase += dt * (4.5 + speed * 0.72);

    // Update volume-preserving squash-and-stretch spring
    if (!snap) {
      const sqAcc = -185 * this.squash - 14.5 * this.squashVel;
      this.squashVel += sqAcc * dt;
      this.squash = THREE.MathUtils.clamp(this.squash + this.squashVel * dt, -0.32, 0.35);
    }
    const stretchY = 1 + this.squash;
    const stretchXZ = 1 / Math.sqrt(Math.max(0.55, stretchY));

    const puffAmt = this.screamTimer > 0 ? Math.sin((this.screamTimer / 0.45) * Math.PI) : 0;
    const screamScale = 1 + puffAmt * 0.42;
    const screamJitter = puffAmt > 0 ? (Math.random() - 0.5) * 0.08 : 0;

    // Dynamic secondary animations on equipped cosmetics
    if (rig.capePivot && rig.capePivot.visible) {
      const flutter = Math.sin(this.tailPhase * 2.1) * (0.08 + Math.min(0.28, speed * 0.015));
      rig.capePivot.rotation.x = THREE.MathUtils.clamp(0.18 + speed * 0.022, 0.15, 0.78) + flutter;
      rig.capePivot.rotation.z = inShowcase ? 0 : THREE.MathUtils.clamp(-this.turnRate * 0.1, -0.35, 0.35);
    }
    if (rig.bandanaRibbonPivot && rig.cosmetics.bandana && rig.cosmetics.bandana.visible) {
      const wave = Math.sin(this.tailPhase * 2.8) * (0.1 + Math.min(0.32, speed * 0.018));
      rig.bandanaRibbonPivot.rotation.x = THREE.MathUtils.clamp(speed * 0.02, 0, 0.5) + wave * 0.5;
      rig.bandanaRibbonPivot.rotation.y = (inShowcase ? 0 : THREE.MathUtils.clamp(-this.turnRate * 0.12, -0.4, 0.4)) + wave;
    }
    if (rig.santaPomPivot && rig.cosmetics.santaHat && rig.cosmetics.santaHat.visible) {
      const bob = Math.sin(this.tailPhase * 1.8) * (0.08 + Math.min(0.25, speed * 0.012));
      rig.santaPomPivot.rotation.x = (inShowcase ? 0 : THREE.MathUtils.clamp(-this.velocity.y * 0.025, -0.45, 0.45)) + bob;
      rig.santaPomPivot.rotation.z = inShowcase ? 0 : THREE.MathUtils.clamp(-this.turnRate * 0.12, -0.4, 0.4);
    }

    // Expressive Borderlands eyebrows (furrow furiously when screaming/diving, widen on ragdoll!)
    if (rig.brows) {
      const fury = inShowcase ? 0 : (puffAmt * 0.35 + this.diveEnergy * 0.2);
      const shock = vState === 'RAGDOLL' ? 0.022 : 0;
      for (let i = 0; i < rig.brows.length; i++) {
        const b = rig.brows[i];
        b.mesh.rotation.z = b.baseRotZ + b.side * (fury - (vState === 'RAGDOLL' ? 0.25 : 0));
        b.mesh.position.y = b.baseY + shock - fury * 0.02;
      }
    }

    const trick = inShowcase ? null : this.tricks.activeTrick;
    let tuckAmt = 0;
    let supermanAmt = 0;

    if (inShowcase) {
      rig.trickPivot.rotation.set(0, 0, 0);
    } else if (trick && vState !== 'RAGDOLL') {
      const p = THREE.MathUtils.clamp(trick.elapsed / trick.duration, 0, 1);
      const spin = p * Math.PI * 2;
      if (trick.type === 'TAILWHIP') {
        rig.trickPivot.rotation.set(0.12 * Math.sin(p * Math.PI), spin, 0);
      } else if (trick.type === 'FRONTFLIP') {
        rig.trickPivot.rotation.set(spin, 0, 0);
      } else if (trick.type === 'BARRELROLL') {
        rig.trickPivot.rotation.set(0, 0, spin);
      } else if (trick.type === 'ACORNTUCK') {
        tuckAmt = Math.sin(p * Math.PI);
        rig.trickPivot.rotation.set(tuckAmt * 0.75, spin * 0.5, tuckAmt * 0.35);
      } else if (trick.type === 'VORTEX900') {
        const spin900 = p * Math.PI * 5;
        rig.trickPivot.rotation.set(spin * 2, spin900, spin * 2);
      } else if (trick.type === 'SUPERMAN') {
        supermanAmt = Math.sin(p * Math.PI);
        rig.trickPivot.rotation.set(-0.22 * supermanAmt, 0, 0);
      }
    } else if (this.techRollAnim > 0 && vState !== 'RAGDOLL') {
      const rp = 1 - (this.techRollAnim / 0.36);
      rig.trickPivot.rotation.set(rp * Math.PI * 2, 0, 0);
    } else if (!snap) {
      const decay = Math.exp(-18 * dt);
      rig.trickPivot.rotation.x *= decay;
      rig.trickPivot.rotation.y *= decay;
      rig.trickPivot.rotation.z *= decay;
    }

    if (vState === 'RAGDOLL') {
      rig.bodyPivot.position.set(0, 0.32, 0);
      rig.bodyPivot.quaternion.copy(this.ragdollQuat);
      rig.torsoGroup.scale.setScalar(screamScale);
      rig.glideFlapL.scale.x = 0.01;
      rig.glideFlapR.scale.x = 0.01;

      const flop = Math.sin(this.tailPhase * 2.2) * 1.1;
      rig.legFL.rotation.set(flop, 0, 0.8);
      rig.legFR.rotation.set(-flop, 0, -0.8);
      rig.legBL.rotation.set(-flop, 0, 0.6);
      rig.legBR.rotation.set(flop, 0, -0.6);
    } else {
      rig.bodyPivot.position.set(screamJitter, 0, screamJitter);
      this.visualYaw = snap ? this.facingYaw : this._lerpAngle(this.visualYaw, this.facingYaw, Math.min(1, dt * 18));

      // Smooth terrain slope pitch when scurrying over sculpted hills & dunes
      let desiredSlopePitch = 0;
      if (
        !inShowcase &&
        this.grounded &&
        vState !== 'MANUAL' &&
        this.world &&
        typeof this.world.getTerrainHeight === 'function'
      ) {
        const ty = this._getTerrainY(this.position.x, this.position.z);
        if (Math.abs(this.position.y - ty) < 0.28) {
          const tn = this._getTerrainNormal(this.position.x, this.position.z, this._vNormal);
          const fwdX = Math.sin(this.visualYaw);
          const fwdZ = Math.cos(this.visualYaw);
          desiredSlopePitch = Math.asin(THREE.MathUtils.clamp(tn.x * fwdX + tn.z * fwdZ, -0.52, 0.52));
        }
      }
      this._groundSlopePitch = snap
        ? desiredSlopePitch
        : this._groundSlopePitch + (desiredSlopePitch - this._groundSlopePitch) * Math.min(1, dt * 12);

      let targetPitch = 0;
      let targetRoll = inShowcase ? 0 : THREE.MathUtils.clamp(-this.turnRate * 0.09, -0.35, 0.35);

      if (vState === 'CLIMB') { targetPitch = -Math.PI * 0.48; targetRoll = 0; }
      else if (vState === 'WALLRUN') { targetPitch = -0.1; targetRoll = this.wallSide * this.wallDir * 0.68; }
      else if (vState === 'GRIND') { targetPitch = THREE.MathUtils.clamp(-this.velocity.y * 0.04, -0.4, 0.4); targetRoll = -this.balance * 0.55; }
      else if (vState === 'MANUAL') { targetPitch = 0.52; targetRoll = -this.balance * 0.45; }
      else if (vState === 'GLIDE') {
        targetPitch = 0.14 + this.diveEnergy * 0.48;
        targetRoll = THREE.MathUtils.clamp(-this.turnRate * 0.18, -0.55, 0.55);
      }
      else if (vState === 'AIRBORNE') { targetPitch = THREE.MathUtils.clamp(-this.velocity.y * 0.042, -0.5, 0.55); }
      else { targetPitch = (horizSpeed > 12 ? 0.1 : 0) + this._groundSlopePitch; }

      this._eScratch.set(targetPitch, this.visualYaw, targetRoll, 'YXZ');
      this._qScratch.setFromEuler(this._eScratch);
      if (snap) rig.bodyPivot.quaternion.copy(this._qScratch);
      else rig.bodyPivot.quaternion.slerp(this._qScratch, Math.min(1, dt * 15));

      const isGliding = vState === 'GLIDE' || supermanAmt > 0.1;
      const tuckScale = 1 - tuckAmt * 0.25;
      const sx = (isGliding ? 1.38 - this.diveEnergy * 0.22 : 1.0) * screamScale * (1 + tuckAmt * 0.18) * stretchXZ;
      const sy = (isGliding ? 0.56 : 1.0) * screamScale * (1 + tuckAmt * 0.18) * stretchY;
      const sz = (isGliding ? 1.18 + this.diveEnergy * 0.14 : 1.0) * screamScale * tuckScale * stretchXZ;
      if (snap) rig.torsoGroup.scale.set(sx, sy, sz);
      else rig.torsoGroup.scale.lerp(this._v1.set(sx, sy, sz), Math.min(1, dt * 14));

      const flapTarget = isGliding ? (1.0 - this.diveEnergy * 0.38) : 0.01;
      const flapAlpha = snap ? 1 : Math.min(1, dt * 14);
      rig.glideFlapL.scale.x += (flapTarget - rig.glideFlapL.scale.x) * flapAlpha;
      rig.glideFlapR.scale.x += (flapTarget - rig.glideFlapR.scale.x) * flapAlpha;
      const wingFlutter = isGliding ? Math.sin(this.tailPhase * 3.8) * (0.04 + this.diveEnergy * 0.05) : 0;
      rig.glideFlapL.rotation.z = wingFlutter;
      rig.glideFlapR.rotation.z = -wingFlutter;

      this._animateLimbs(dt, isGliding, tuckAmt, supermanAmt, horizSpeed, vState);

      if (vState === 'IDLE') {
        this.idleGlanceTimer -= dt;
        if (this.idleGlanceTimer <= 0) {
          this.idleGlanceTimer = 1.4 + Math.random() * 2.2;
          this.idleGlanceTarget = (Math.random() - 0.5) * 0.7;
        }
        rig.headGroup.rotation.y += (this.idleGlanceTarget - rig.headGroup.rotation.y) * Math.min(1, dt * 6);
      } else {
        const targetHeadYaw = THREE.MathUtils.clamp(-this.turnRate * 0.08, -0.45, 0.45);
        rig.headGroup.rotation.y = snap
          ? targetHeadYaw
          : rig.headGroup.rotation.y + (targetHeadYaw - rig.headGroup.rotation.y) * Math.min(1, dt * 12);
      }

      rig.headGroup.rotation.x = puffAmt > 0 ? -0.42 * puffAmt : (isGliding ? -0.22 - this.diveEnergy * 0.16 : 0);
      for (let i = 0; i < rig.ears.length; i++) {
        const side = i === 0 ? -1 : 1;
        const idleTwitch = vState === 'IDLE' ? Math.pow(Math.max(0, Math.sin(this.tailPhase * 1.9 + i * 3.1)), 12) * 0.28 : 0;
        rig.ears[i].rotation.z = -side * (0.22 + puffAmt * 0.35 + idleTwitch) + Math.sin(this.tailPhase * 1.3 + i * 2) * 0.08;
      }
    }

    this._animateTail(dt, speed, puffAmt, trick, vState);
    this._updateDropShadow();
    this._updateTrailRibbon(dt, speed, vState);
  }

  _animateLimbs(dt, isGliding, tuckAmt, supermanAmt, horizSpeed, vState = this.state) {
    const rig = this.rig;
    if (supermanAmt > 0.1) {
      rig.legFL.rotation.set(0, 0, Math.PI * 0.5);
      rig.legFR.rotation.set(0, 0, -Math.PI * 0.5);
      rig.legBL.rotation.set(1.4, 0, 0.05);
      rig.legBR.rotation.set(1.4, 0, -0.05);
      rig.torsoGroup.position.y = 0.4;
    } else if (isGliding) {
      const sweep = this.diveEnergy * 0.42;
      rig.legFL.rotation.set(-0.25 + sweep, 0, 1.35 - sweep * 0.5);
      rig.legFR.rotation.set(-0.25 + sweep, 0, -1.35 + sweep * 0.5);
      rig.legBL.rotation.set(0.35 + sweep, 0, 1.32 - sweep * 0.5);
      rig.legBR.rotation.set(0.35 + sweep, 0, -1.32 + sweep * 0.5);
    } else if (vState === 'GRIND') {
      rig.legFL.rotation.set(-0.2, 0, 1.05 + this.balance * 0.4);
      rig.legFR.rotation.set(-0.2, 0, -1.05 + this.balance * 0.4);
      rig.legBL.rotation.set(0.15, 0, 0.1);
      rig.legBR.rotation.set(-0.15, 0, -0.1);
      rig.torsoGroup.position.y = 0.34;
    } else if (vState === 'MANUAL') {
      rig.legFL.rotation.set(-0.35, 0, 0.15);
      rig.legFR.rotation.set(-0.35, 0, -0.15);
      rig.legBL.rotation.set(1.1, 0, 0.35);
      rig.legBR.rotation.set(1.1, 0, -0.35);
      rig.torsoGroup.position.y = 0.42;
    } else if (tuckAmt > 0.05) {
      rig.legFL.rotation.set(0.95, 0, -0.35);
      rig.legFR.rotation.set(0.95, 0, 0.35);
      rig.legBL.rotation.set(-0.95, 0, -0.35);
      rig.legBR.rotation.set(-0.95, 0, 0.35);
    } else if (vState === 'CLIMB' || vState === 'SCURRY' || vState === 'SPRINT' || vState === 'WALLRUN') {
      const strideSpeed = vState === 'CLIMB' ? Math.abs(this.velocity.y) * 2.2 : horizSpeed * 1.45;
      this.gaitPhase += dt * (4 + strideSpeed);
      const amp = Math.min(1.05, 0.25 + strideSpeed * 0.045);
      const s1 = Math.sin(this.gaitPhase) * amp;
      const s2 = Math.sin(this.gaitPhase + Math.PI) * amp;
      rig.legFL.rotation.set(s1, 0, 0);
      rig.legFR.rotation.set(s1 * 0.92, 0, 0);
      rig.legBL.rotation.set(s2, 0, 0);
      rig.legBR.rotation.set(s2 * 0.92, 0, 0);
      rig.torsoGroup.position.y = this.grounded
        ? 0.36 + Math.abs(Math.sin(this.gaitPhase)) * Math.min(0.11, horizSpeed * 0.007)
        : 0.36;
    } else if (vState === 'AIRBORNE') {
      rig.legFL.rotation.set(-0.65, 0, 0.22);
      rig.legFR.rotation.set(-0.65, 0, -0.22);
      rig.legBL.rotation.set(0.75, 0, 0.18);
      rig.legBR.rotation.set(0.75, 0, -0.18);
      rig.torsoGroup.position.y = 0.36;
    } else {
      this.gaitPhase += dt * 3.5;
      rig.legFL.rotation.set(0, 0, 0);
      rig.legFR.rotation.set(0, 0, 0);
      rig.legBL.rotation.set(0, 0, 0);
      rig.legBR.rotation.set(0, 0, 0);
      rig.torsoGroup.position.y = 0.36 + Math.sin(this.gaitPhase) * 0.018;
    }
  }

  _animateTail(dt, speed, puffAmt, trick, vState = this.state) {
    const inShowcase = this.showcaseOverride;
    const speedNorm = THREE.MathUtils.clamp(speed / 18, 0, 1.3);
    const turnSway = inShowcase ? 0 : THREE.MathUtils.clamp(this.turnRate * 0.14, -0.65, 0.65);
    const diveDamp = inShowcase ? 0 : this.diveEnergy * 0.55;
    const isTailWhip = trick && (trick.type === 'TAILWHIP' || trick.type === 'VORTEX900');

    const megaRootScale = this._megaTailScale;
    const segments = this.rig.tailSegments;
    const snap = dt <= 0;

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const delay = i * 0.58;
      const streamFactor = (vState === 'GLIDE' || isTailWhip) ? 0.95 : speedNorm * 0.78;
      const waveY = Math.sin(this.tailPhase - delay) * (0.09 + speedNorm * 0.08) * (1 - diveDamp);
      const waveX = Math.cos(this.tailPhase * 0.85 - delay) * (0.07 + speedNorm * 0.06) * (1 - diveDamp);

      const balanceCounter = (vState === 'GRIND' || vState === 'MANUAL') ? this.balance * 0.45 : 0;
      const whipFlare = isTailWhip ? 0.45 : 0;

      const targetX = THREE.MathUtils.lerp(seg.basePitch, 0.04, Math.min(1, streamFactor))
        + waveX
        + (vState === 'AIRBORNE' ? THREE.MathUtils.clamp(this.velocity.y * 0.018, -0.25, 0.25) : 0)
        + (vState === 'MANUAL' ? 0.25 : 0)
        + (puffAmt * 0.25);

      const targetY = -turnSway * (0.35 + i * 0.12) + balanceCounter + whipFlare + waveY;

      const stiffness = snap ? 1 : Math.min(1, dt * (14 - i * 1.2));
      seg.rotX += (targetX - seg.rotX) * stiffness;
      seg.rotY += (targetY - seg.rotY) * stiffness;

      seg.pivot.rotation.x = seg.rotX;
      seg.pivot.rotation.y = seg.rotY;

      const baseSegScale = 1 + puffAmt * 0.45 + (isTailWhip ? 0.18 : 0);
      seg.pivot.scale.setScalar(i === 0 ? baseSegScale * megaRootScale : baseSegScale);
    }
  }

  _lerpAngle(a, b, t) {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }
}
