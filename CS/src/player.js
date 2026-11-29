import * as THREE from 'three';
import { getTerrainHeight, getTerrainNormal } from './world.js';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

// Movement & mobility tuning (weighty, slick, Destiny + Lost Planet feel)
const CFG = {
  eyeStanding: 1.85,
  eyeSliding: 0.96,
  radius: 0.48,
  heightStanding: 2.0,
  heightSliding: 1.15,

  walkSpeed: 9.2,
  sprintSpeed: 14.8,
  slideInitialBoost: 19.5,
  slideMinSpeed: 5.5,
  slideSlopeAccel: 18.0,

  groundAccel: 58.0,
  groundFriction: 9.5,
  slideFriction: 1.45,
  airAccel: 18.0,
  airDrag: 0.55,

  gravity: 25.0,
  jumpVelocity: 10.6,
  coyoteTime: 0.13,
  jumpBufferTime: 0.13,

  // Jet-glide thruster
  jetMaxFuel: 100,
  jetDrainRate: 46.0,
  jetRechargeRate: 30.0,
  jetRechargeDelay: 0.45,
  jetLiftAccel: 31.5,
  jetMaxUpSpeed: 5.2,
  jetMinFallSpeed: -1.4,
  jetHorizBoost: 11.5,

  // Grapple hook
  grappleRange: 45.0,
  grapplePullSpeed: 29.0,
  grappleAccel: 68.0,
  grappleMaxTime: 2.5,
  grappleCooldown: 0.3,
  grappleDetachDist: 3.1,
  grappleVaultBoost: 11.2,

  baseFov: 76,
  sprintFov: 82,
  slideFov: 86,
  grappleFov: 88,
};

export class Player {
  constructor(engine, world, audio = null) {
    this.engine = engine;
    this.camera = engine.camera;
    this.world = world;
    this.audio = audio;
    this.viewmodel = null;

    // Spatial state (feet position)
    const startX = 0;
    const startZ = 48;
    const startY = getTerrainHeight(startX, startZ);
    this.position = new THREE.Vector3(startX, startY, startZ);
    this.velocity = new THREE.Vector3();

    // Look state (yaw = 0 faces -Z toward the outpost gateway & orbital ring)
    this.yaw = 0;
    this.pitch = 0.04;
    this.mouseSensitivity = 0.0021;

    // Ground & posture state
    this.grounded = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.airTime = 0;
    this.currentEyeHeight = CFG.eyeStanding;
    this.isSprinting = false;
    this.isSliding = false;
    this.slideCooldown = 0;

    // Jet-glide state
    this.jetFuel = CFG.jetMaxFuel;
    this.jetRechargeTimer = 0;
    this.isGliding = false;
    this.spaceHeld = false;

    // Grapple state
    this.isGrappling = false;
    this.grappleTimer = 0;
    this.grappleCooldown = 0;
    this.grappleAnchor = new THREE.Vector3();
    this.grappleTargetInRange = false;
    this.grappleTargetDist = 0;

    // Camera polish state
    this.currentFov = CFG.baseFov;
    this.currentRoll = 0;
    this.bobPhase = 0;
    this.landDip = 0;

    // ADS optical zoom & sensitivity state
    this.adsBlend = 0;
    this.adsTargetFov = CFG.baseFov;

    // Weapon sway & camera recoil recovery state
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.recoilVelPitch = 0;
    this.recoilVelYaw = 0;

    // Zero-survival Shield / Health & Overdrive Momentum state
    this.maxShield = 100;
    this.shield = 100;
    this.maxHealth = 100;
    this.health = 100;
    this.timeSinceDamage = 99;
    this.shieldRegenActive = false;
    this.overdriveTimer = 0;
    this.overdriveDuration = 6.0;
    this.damageFlash = 0;
    this.screenShake = 0;
    this.isRespawning = false;
    this.respawnTimer = 0;

    // Input state
    this.keys = Object.create(null);
    this.locked = false;

    // Pre-allocated scratch vectors (zero per-frame GC allocations)
    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._wishDir = new THREE.Vector3();
    this._camDir = new THREE.Vector3();
    this._camRight = new THREE.Vector3();
    this._camUp = new THREE.Vector3();
    this._terrainNormal = new THREE.Vector3();
    this._toAnchor = new THREE.Vector3();
    this._tetherStart = new THREE.Vector3();
    this._tetherTip = new THREE.Vector3();
    this._rayHit = { point: new THREE.Vector3(), distance: 0 };

    // Reusable HUD snapshot object
    this.hudState = {
      x: 0,
      z: 0,
      alt: 0,
      headingDeg: 0,
      cardinal: 'N',
      fuelPct: 100,
      isSprinting: false,
      isSliding: false,
      isGliding: false,
      isGrappling: false,
      grappleReady: false,
      grappleDist: 0,
      shieldPct: 100,
      healthPct: 100,
      shieldRegen: false,
      overdrivePct: 0,
      damageFlash: 0,
      isRespawning: false,
    };

    this._createGrappleVisuals();
    this._bindEvents();
    this._syncCamera(0);
  }

  setViewmodel(viewmodel) {
    this.viewmodel = viewmodel;
  }

  setAdsState(adsBlend, adsFov) {
    this.adsBlend = adsBlend;
    this.adsTargetFov = adsFov;
  }

  _createGrappleVisuals() {
    // 12-segment tether cable for subtle tension whip animation (HDR cyan boost for selective bloom)
    this.tetherSegments = 12;
    const positions = new Float32Array((this.tetherSegments + 1) * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const mat = new THREE.LineBasicMaterial({
      color: new THREE.Color(0x8be0ff).multiplyScalar(1.65),
      transparent: true,
      opacity: 0.94,
    });

    this.tetherLine = new THREE.Line(geo, mat);
    this.tetherLine.frustumCulled = false;
    this.tetherLine.visible = false;
    this.engine.scene.add(this.tetherLine);

    // Glowing amber grapple anchor node at the impact point
    const nodeGeo = new THREE.OctahedronGeometry(0.28, 0);
    const nodeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xff8c1a).multiplyScalar(2.1),
    });
    this.anchorMarker = new THREE.Mesh(nodeGeo, nodeMat);
    this.anchorMarker.visible = false;
    this.engine.scene.add(this.anchorMarker);
  }

  _bindEvents() {
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.engine.renderer.domElement;
      if (!this.locked) {
        this._clearInputs();
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      const sensScale = 1.0 - this.adsBlend * 0.42;
      this.lookDeltaX += e.movementX;
      this.lookDeltaY += e.movementY;
      this.yaw -= e.movementX * this.mouseSensitivity * sensScale;
      this.pitch -= e.movementY * this.mouseSensitivity * sensScale;
      const maxPitch = 85 * DEG_TO_RAD;
      if (this.pitch > maxPitch) this.pitch = maxPitch;
      if (this.pitch < -maxPitch) this.pitch = -maxPitch;
    });

    window.addEventListener('keydown', (e) => {
      if (!this.locked) return;

      const code = e.code;
      if (code === 'Space') {
        e.preventDefault();
        if (!this.spaceHeld) {
          this.spaceHeld = true;
          if (this.isGrappling) {
            this._releaseGrapple(true); // Vault-cancel grapple!
          } else {
            this.jumpBufferTimer = CFG.jumpBufferTime;
          }
        }
      } else if (code === 'KeyE' && !e.repeat) {
        this._toggleGrapple();
      } else if ((code === 'KeyC' || code === 'ControlLeft' || code === 'ControlRight') && !e.repeat) {
        this._tryStartSlide();
      }

      this.keys[code] = true;
    });

    window.addEventListener('keyup', (e) => {
      const code = e.code;
      this.keys[code] = false;
      if (code === 'Space') {
        this.spaceHeld = false;
        this.isGliding = false;
      }
      if (code === 'KeyC' || code === 'ControlLeft' || code === 'ControlRight') {
        this.isSliding = false;
      }
    });

    // Middle-click (or E) fires/cancels Grapple Hook; Right-click is dedicated to Iron-Sight ADS
    window.addEventListener('mousedown', (e) => {
      if (!this.locked) return;
      if (e.button === 1) {
        e.preventDefault();
        this._toggleGrapple();
      }
    });

    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _clearInputs() {
    for (const k in this.keys) this.keys[k] = false;
    this.spaceHeld = false;
    this.isSliding = false;
    this.isGliding = false;
    if (this.isGrappling) this._releaseGrapple(false);
  }

  requestPointerLock() {
    try {
      const res = this.engine.renderer.domElement.requestPointerLock();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Ignore rapid re-lock SecurityErrors right after ESC
    }
  }

  applyRecoil(pitchKick, yawKick) {
    this.recoilVelPitch += pitchKick * 18.0;
    this.recoilVelYaw += yawKick * 18.0;
  }

  consumeLookDeltas(out) {
    out.x = this.lookDeltaX;
    out.y = this.lookDeltaY;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
  }

  getCenterPosition(outVec) {
    return outVec.set(this.position.x, this.position.y + 1.15, this.position.z);
  }

  addScreenShake(intensity) {
    this.screenShake = Math.min(0.55, this.screenShake + intensity);
  }

  takeDamage(amount) {
    if (this.isRespawning) return;

    this.timeSinceDamage = 0;
    this.damageFlash = Math.min(1.0, this.damageFlash + 0.65);
    this.addScreenShake(0.18);
    this.applyRecoil(0.015, (Math.random() - 0.5) * 0.02);

    const prevShield = this.shield;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, amount);
      this.shield -= absorbed;
      const overflow = amount - absorbed;
      if (overflow > 0) this.health = Math.max(0, this.health - overflow);
    } else {
      this.health = Math.max(0, this.health - amount);
    }
    this.audio?.playPlayerHit(prevShield > 0 && this.shield <= 0);

    if (this.health <= 0) {
      this.isRespawning = true;
      this.respawnTimer = 2.0;
      if (this.isGrappling) this._releaseGrapple(false);
    }
  }

  collectOverdriveOrb() {
    this.timeSinceDamage = 99;
    this.shield = Math.min(this.maxShield, this.shield + 25);
    this.overdriveTimer = this.overdriveDuration;
    this.audio?.playOrbPickup();
  }

  _tryStartSlide() {
    if (!this.grounded || this.isSliding || this.slideCooldown > 0) return;

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    const wantsSprint = this.keys['ShiftLeft'] || this.keys['ShiftRight'];

    if (wantsSprint || horizSpeed > CFG.walkSpeed * 0.85) {
      this.isSliding = true;
      this.audio?.playSlideStart();

      if (horizSpeed > 0.5) {
        const boost = Math.max(horizSpeed + 3.2, CFG.slideInitialBoost);
        const scale = boost / horizSpeed;
        this.velocity.x *= scale;
        this.velocity.z *= scale;
      } else {
        this.velocity.x = -Math.sin(this.yaw) * CFG.slideInitialBoost;
        this.velocity.z = -Math.cos(this.yaw) * CFG.slideInitialBoost;
      }
    }
  }

  _toggleGrapple() {
    if (this.isRespawning) return;
    if (this.isGrappling) {
      this._releaseGrapple(false);
      return;
    }
    if (this.grappleCooldown > 0) return;

    this.camera.getWorldDirection(this._camDir);
    if (this.world.raycastSurface(this.camera.position, this._camDir, CFG.grappleRange, this._rayHit)) {
      this.isGrappling = true;
      this.isSliding = false;
      this.isGliding = false;
      this.grounded = false;
      this.grappleTimer = 0;
      this.grappleAnchor.copy(this._rayHit.point);

      if (this.velocity.y < 3.5) this.velocity.y = 3.5;

      this.tetherLine.visible = true;
      this.anchorMarker.position.copy(this.grappleAnchor);
      this.anchorMarker.visible = true;
      this.audio?.playGrappleFire();
    }
  }

  _releaseGrapple(withVaultBoost) {
    this.isGrappling = false;
    this.grappleCooldown = this.overdriveTimer > 0
      ? CFG.grappleCooldown * 0.45
      : CFG.grappleCooldown;
    this.tetherLine.visible = false;
    this.anchorMarker.visible = false;
    this.audio?.playGrappleRelease(withVaultBoost);

    if (withVaultBoost) {
      this.velocity.y = Math.max(this.velocity.y + 4.5, CFG.grappleVaultBoost);
      this.airTime = 0.05;
    }
  }

  update(dt) {
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 1.9);
    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);

    if (this.isRespawning) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.isRespawning = false;
        this.shield = this.maxShield;
        this.health = this.maxHealth;
        this.jetFuel = CFG.jetMaxFuel;
        this.velocity.set(0, 0, 0);
        this.position.set(0, getTerrainHeight(0, 48), 48);
        this.yaw = 0;
        this.pitch = 0.04;
      }
      this._syncCamera(dt, 0);
      this._updateHudSnapshot();
      return;
    }

    // Auto-regenerating Shield & Health after 4.0s out of damage
    this.timeSinceDamage += dt;
    if (this.timeSinceDamage >= 4.0 && (this.shield < this.maxShield || this.health < this.maxHealth)) {
      this.shieldRegenActive = true;
      const regenBoost = this.overdriveTimer > 0 ? 1.45 : 1.0;
      if (this.shield < this.maxShield) {
        this.shield = Math.min(this.maxShield, this.shield + 28.0 * regenBoost * dt);
      } else {
        this.health = Math.min(this.maxHealth, this.health + 18.0 * dt);
      }
    } else {
      this.shieldRegenActive = false;
    }

    if (!this.locked) {
      this._updateHudSnapshot();
      return;
    }

    if (this.grappleCooldown > 0) this.grappleCooldown -= dt;
    if (this.slideCooldown > 0) this.slideCooldown -= dt;
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;

    // 1. Check grapple target availability in front of reticle
    this.camera.getWorldDirection(this._camDir);
    if (!this.isGrappling) {
      this.grappleTargetInRange = this.world.raycastSurface(
        this.camera.position,
        this._camDir,
        CFG.grappleRange,
        this._rayHit
      );
      this.grappleTargetDist = this.grappleTargetInRange ? this._rayHit.distance : 0;
    } else {
      this.grappleTargetInRange = false;
      this.grappleTargetDist = this.position.distanceTo(this.grappleAnchor);
    }

    // 2. Compute horizontal basis from yaw
    this._forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const moveF = (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 1 : 0);
    const moveR = (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0);

    this._wishDir
      .set(0, 0, 0)
      .addScaledVector(this._forward, moveF)
      .addScaledVector(this._right, moveR);
    if (this._wishDir.lengthSq() > 0.0001) {
      this._wishDir.normalize();
    }

    const shiftHeld = !!(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    const crouchHeld = !!(this.keys['KeyC'] || this.keys['ControlLeft'] || this.keys['ControlRight']);
    this.isSprinting = shiftHeld && moveF > 0 && !this.isSliding && !this.isGrappling && this.adsBlend < 0.2;

    // 3. Movement Modes: Grapple vs Standard Ground/Air
    if (this.isGrappling) {
      this._updateGrapplePhysics(dt);
    } else {
      this._updateLocomotion(dt, crouchHeld);
    }

    // 4. Integrate Position & Resolve World Collisions
    const prevVelY = this.velocity.y;
    const wasGrounded = this.grounded;

    this.position.addScaledVector(this.velocity, dt);
    this._resolveCollisions();

    if (!wasGrounded && this.grounded && prevVelY < -6.5) {
      this.landDip = Math.min(0.28, -prevVelY * 0.015);
      this.audio?.playLand(Math.min(1, -prevVelY / 18));
    }

    // 5. Recharge Jet Fuel when not actively gliding
    if (!this.isGliding) {
      if (this.jetRechargeTimer > 0) {
        this.jetRechargeTimer -= dt;
      } else {
        const baseRate = this.grounded ? CFG.jetRechargeRate : CFG.jetRechargeRate * 0.38;
        const rate = this.overdriveTimer > 0 ? baseRate * 1.85 : baseRate;
        this.jetFuel = Math.min(CFG.jetMaxFuel, this.jetFuel + rate * dt);
      }
    }

    // 6. Sync world camera (tether mesh updates after ViewmodelRig so it locks to the left wrist winch)
    this._syncCamera(dt, moveR);
    this._updateHudSnapshot();
  }

  /**
   * Called after ViewmodelRig.update() so the grapple tether locks cleanly to the left wrist winch
   * on the exact same frame with zero lag.
   */
  updateTetherVisual() {
    if (!this.isGrappling) return;

    if (this.viewmodel) {
      this.viewmodel.getWinchWorldPosition(this._tetherStart);
    } else {
      this.camera.getWorldDirection(this._camDir);
      this._camRight.crossVectors(this._camDir, this.camera.up).normalize();
      this._camUp.crossVectors(this._camRight, this._camDir).normalize();

      this._tetherStart
        .copy(this.camera.position)
        .addScaledVector(this._camRight, -0.34)
        .addScaledVector(this._camUp, -0.24)
        .addScaledVector(this._camDir, 0.45);
    }

    const extendT = Math.min(1.0, this.grappleTimer / 0.08);
    this._tetherTip.lerpVectors(this._tetherStart, this.grappleAnchor, extendT);

    const whipAmp = Math.max(0, 1.0 - this.grappleTimer * 4.5) * 0.25;
    const attr = this.tetherLine.geometry.attributes.position;

    for (let i = 0; i <= this.tetherSegments; i++) {
      const t = i / this.tetherSegments;
      const x = this._tetherStart.x + (this._tetherTip.x - this._tetherStart.x) * t;
      const y = this._tetherStart.y + (this._tetherTip.y - this._tetherStart.y) * t;
      const z = this._tetherStart.z + (this._tetherTip.z - this._tetherStart.z) * t;

      const wave = Math.sin(t * Math.PI) * Math.sin(t * 14.0 - this.grappleTimer * 42.0) * whipAmp;
      attr.setXYZ(i, x, y + wave, z);
    }

    attr.needsUpdate = true;
    this.anchorMarker.rotation.y += 0.12;
  }

  _updateGrapplePhysics(dt) {
    this.grappleTimer += dt;
    this.isGliding = false;

    this._toAnchor.subVectors(this.grappleAnchor, this.position);
    this._toAnchor.y -= 1.0;
    const dist = this._toAnchor.length();

    if (dist < CFG.grappleDetachDist || this.grappleTimer >= CFG.grappleMaxTime) {
      this._releaseGrapple(true);
      return;
    }

    this._toAnchor.divideScalar(dist);

    const desiredVx = this._toAnchor.x * CFG.grapplePullSpeed;
    const desiredVy = this._toAnchor.y * CFG.grapplePullSpeed + 2.4;
    const desiredVz = this._toAnchor.z * CFG.grapplePullSpeed;

    const blend = 1.0 - Math.exp(-8.5 * dt);
    this.velocity.x += (desiredVx - this.velocity.x) * blend;
    this.velocity.y += (desiredVy - this.velocity.y) * blend;
    this.velocity.z += (desiredVz - this.velocity.z) * blend;

    this.velocity.x += this._wishDir.x * 8.0 * dt;
    this.velocity.z += this._wishDir.z * 8.0 * dt;
  }

  _updateLocomotion(dt, crouchHeld) {
    if (this.grounded) {
      this.coyoteTimer = CFG.coyoteTime;
      this.airTime = 0;
      this.isGliding = false;

      if (this.isSliding) {
        const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
        getTerrainNormal(this.position.x, this.position.z, this._terrainNormal);

        this.velocity.x += this._terrainNormal.x * CFG.slideSlopeAccel * dt;
        this.velocity.z += this._terrainNormal.z * CFG.slideSlopeAccel * dt;

        this.velocity.x += this._wishDir.x * 9.0 * dt;
        this.velocity.z += this._wishDir.z * 9.0 * dt;

        const damp = Math.exp(-CFG.slideFriction * dt);
        this.velocity.x *= damp;
        this.velocity.z *= damp;

        if (!crouchHeld || horizSpeed < CFG.slideMinSpeed) {
          this.isSliding = false;
          this.slideCooldown = 0.28;
        }
      } else {
        const walkSteadied = CFG.walkSpeed * (1.0 - this.adsBlend * 0.24);
        const targetSpeed = this.isSprinting ? CFG.sprintSpeed : walkSteadied;
        const targetVx = this._wishDir.x * targetSpeed;
        const targetVz = this._wishDir.z * targetSpeed;

        const hasInput = this._wishDir.lengthSq() > 0.01;
        const rate = hasInput ? CFG.groundAccel / targetSpeed * 1.4 : CFG.groundFriction;
        const blend = 1.0 - Math.exp(-rate * dt);

        this.velocity.x += (targetVx - this.velocity.x) * blend;
        this.velocity.z += (targetVz - this.velocity.z) * blend;
      }
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      this.airTime += dt;
      this.isSliding = false;

      this.velocity.x += this._wishDir.x * CFG.airAccel * dt;
      this.velocity.z += this._wishDir.z * CFG.airAccel * dt;

      const airDamp = Math.exp(-CFG.airDrag * dt);
      this.velocity.x *= airDamp;
      this.velocity.z *= airDamp;

      const canEngageGlide = this.spaceHeld && this.airTime > 0.16 && this.jetFuel > 0.5;
      if (canEngageGlide) {
        this.isGliding = true;
        const drainMult = this.overdriveTimer > 0 ? 0.62 : 1.0;
        this.jetFuel = Math.max(0, this.jetFuel - CFG.jetDrainRate * drainMult * dt);
        this.jetRechargeTimer = CFG.jetRechargeDelay;

        if (this.velocity.y < CFG.jetMinFallSpeed) {
          this.velocity.y += CFG.jetLiftAccel * 1.45 * dt;
        } else {
          this.velocity.y += (CFG.jetLiftAccel - CFG.gravity) * dt;
        }
        if (this.velocity.y > CFG.jetMaxUpSpeed) {
          this.velocity.y = CFG.jetMaxUpSpeed;
        }

        this.velocity.x += this._wishDir.x * CFG.jetHorizBoost * dt;
        this.velocity.z += this._wishDir.z * CFG.jetHorizBoost * dt;
      } else {
        this.isGliding = false;
        this.velocity.y -= CFG.gravity * dt;
      }
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.velocity.y = CFG.jumpVelocity;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.airTime = 0;
      this.audio?.playJump();

      if (this.isSliding) {
        this.isSliding = false;
        this.velocity.x *= 1.08;
        this.velocity.z *= 1.08;
      }
    }
  }

  _resolveCollisions() {
    const b = this.world.bounds;
    if (this.position.x < -b) { this.position.x = -b; this.velocity.x = Math.max(0, this.velocity.x); }
    else if (this.position.x > b) { this.position.x = b; this.velocity.x = Math.min(0, this.velocity.x); }

    if (this.position.z < -b) { this.position.z = -b; this.velocity.z = Math.max(0, this.velocity.z); }
    else if (this.position.z > b) { this.position.z = b; this.velocity.z = Math.min(0, this.velocity.z); }

    let supportY = getTerrainHeight(this.position.x, this.position.z);
    const r = CFG.radius;
    const h = this.isSliding ? CFG.heightSliding : CFG.heightStanding;

    const colliders = this.world.colliders;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];

      if (
        this.position.x + r <= c.minX ||
        this.position.x - r >= c.maxX ||
        this.position.z + r <= c.minZ ||
        this.position.z - r >= c.maxZ
      ) {
        continue;
      }

      const feetY = this.position.y;
      const headY = feetY + h;

      if (feetY >= c.maxY - 0.55 && this.velocity.y <= 0.1) {
        if (c.maxY > supportY) supportY = c.maxY;
        continue;
      }

      if (headY <= c.minY || feetY >= c.maxY) continue;

      if (this.velocity.y > 0 && headY - c.minY < 0.5) {
        this.position.y = c.minY - h;
        this.velocity.y = 0;
        continue;
      }

      const penLeft = (this.position.x + r) - c.minX;
      const penRight = c.maxX - (this.position.x - r);
      const penFront = (this.position.z + r) - c.minZ;
      const penBack = c.maxZ - (this.position.z - r);

      const minPen = Math.min(penLeft, penRight, penFront, penBack);
      if (minPen === penLeft) {
        this.position.x = c.minX - r;
        if (this.velocity.x > 0) this.velocity.x = 0;
      } else if (minPen === penRight) {
        this.position.x = c.maxX + r;
        if (this.velocity.x < 0) this.velocity.x = 0;
      } else if (minPen === penFront) {
        this.position.z = c.minZ - r;
        if (this.velocity.z > 0) this.velocity.z = 0;
      } else {
        this.position.z = c.maxZ + r;
        if (this.velocity.z < 0) this.velocity.z = 0;
      }
    }

    const groundSnapMargin = this.grounded && this.velocity.y <= 0 ? 0.32 : 0.04;
    if (this.position.y <= supportY + groundSnapMargin && this.velocity.y <= 0.1) {
      this.position.y = supportY;
      this.velocity.y = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }
  }

  _syncCamera(dt, moveR = 0) {
    const targetEye = this.isSliding ? CFG.eyeSliding : CFG.eyeStanding;
    const eyeLerp = dt > 0 ? 1.0 - Math.exp(-14.0 * dt) : 1.0;
    this.currentEyeHeight += (targetEye - this.currentEyeHeight) * eyeLerp;

    if (this.landDip > 0.001) {
      this.landDip *= Math.exp(-12.0 * dt);
    } else {
      this.landDip = 0;
    }

    // Subtle grounded head-bob (heavily steadied during ADS) + stride-synced snow footsteps
    let bobOffset = 0;
    if (this.grounded && !this.isSliding) {
      const speed = Math.hypot(this.velocity.x, this.velocity.z);
      if (speed > 0.6) {
        const prevStep = Math.floor((this.bobPhase + Math.PI * 0.5) / (Math.PI * 2));
        this.bobPhase += dt * (this.isSprinting ? 11.8 : 8.4);
        const nextStep = Math.floor((this.bobPhase + Math.PI * 0.5) / (Math.PI * 2));
        if (nextStep !== prevStep) {
          this.audio?.playFootstep(this.isSprinting);
        }
        bobOffset = Math.sin(this.bobPhase) * (this.isSprinting ? 0.065 : 0.038) * (1.0 - this.adsBlend * 0.85);
      }
    }

    // Dynamic FOV blending between mobility modes and iron-sight ADS zoom
    let baseFov = CFG.baseFov;
    if (this.isGrappling) baseFov = CFG.grappleFov;
    else if (this.isSliding) baseFov = CFG.slideFov;
    else if (this.isSprinting) baseFov = CFG.sprintFov;
    const targetFov = baseFov + (this.adsTargetFov - baseFov) * this.adsBlend;

    if (dt > 0) {
      this.currentFov += (targetFov - this.currentFov) * (1.0 - Math.exp(-12.0 * dt));
      if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
        this.camera.fov = this.currentFov;
        this.camera.updateProjectionMatrix();
      }
    }

    const targetRoll = this.isSliding ? -0.042 : -moveR * 0.016 * (1.0 - this.adsBlend * 0.75);
    if (dt > 0) {
      this.currentRoll += (targetRoll - this.currentRoll) * (1.0 - Math.exp(-10.0 * dt));
    }

    if (dt > 0) {
      const k = 95.0;
      const d = 16.5;
      this.recoilVelPitch += (-k * this.recoilPitch - d * this.recoilVelPitch) * dt;
      this.recoilVelYaw += (-k * this.recoilYaw - d * this.recoilVelYaw) * dt;
      this.recoilPitch += this.recoilVelPitch * dt;
      this.recoilYaw += this.recoilVelYaw * dt;
    }

    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake * 0.08 : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake * 0.08 : 0;
    const finalPitch = Math.max(-85 * DEG_TO_RAD, Math.min(85 * DEG_TO_RAD, this.pitch + this.recoilPitch + shakeX));

    this.camera.position.set(
      this.position.x,
      this.position.y + this.currentEyeHeight - this.landDip + bobOffset,
      this.position.z
    );
    this.camera.rotation.set(finalPitch, this.yaw + this.recoilYaw + shakeY, this.currentRoll, 'YXZ');
  }

  _updateHudSnapshot() {
    let deg = ((-this.yaw * RAD_TO_DEG) % 360 + 360) % 360;
    const cardinalIdx = Math.round(deg / 45) % 8;

    const h = this.hudState;
    h.x = Math.round(this.position.x);
    h.z = Math.round(this.position.z);
    h.alt = this.position.y;
    h.headingDeg = Math.round(deg) % 360;
    h.cardinal = CARDINALS[cardinalIdx];
    h.fuelPct = (this.jetFuel / CFG.jetMaxFuel) * 100;
    h.isSprinting = this.isSprinting;
    h.isSliding = this.isSliding;
    h.isGliding = this.isGliding;
    h.isGrappling = this.isGrappling;
    h.grappleReady = this.grappleTargetInRange;
    h.grappleDist = this.grappleTargetDist;
    h.shieldPct = (this.shield / this.maxShield) * 100;
    h.healthPct = (this.health / this.maxHealth) * 100;
    h.shieldRegen = this.shieldRegenActive;
    h.overdrivePct = (this.overdriveTimer / this.overdriveDuration) * 100;
    h.damageFlash = this.damageFlash;
    h.isRespawning = this.isRespawning;
  }
}
