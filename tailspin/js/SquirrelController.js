import * as THREE from 'three';
import { createSquirrelRig } from './SquirrelMesh.js';

const RAINBOW_COLORS = [0xff4d6d, 0xff924c, 0xffe066, 0x4fd153, 0x38e8ff, 0x9b5de5];

export class SquirrelController {
  constructor(scene, world, splineNetwork, chaosProps, dramaDirector, trickEngine, sound, hud, juice) {
    this.scene = scene;
    this.world = world;
    this.splines = splineNetwork;
    this.chaosProps = chaosProps;
    this.drama = dramaDirector;
    this.tricks = trickEngine;
    this.sound = sound;
    this.hud = hud;
    this.juice = juice;

    this.position = new THREE.Vector3(0, 0.5, 22);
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

    this.airDashAvailable = true;
    this.specialTrailTimer = 0;
    this.rainbowIdx = 0;

    // Live Wardrobe Cosmetics & Goat Simulator Mutators
    this.equippedCosmetic = 'default';
    this.mutators = {
      moonCanopy: false,
      megaTail: false,
      ragdollCannon: false,
      giantKaiju: false
    };

    this.climbTree = null;
    this.climbAngle = 0;
    this.climbCooldown = 0;

    this.wallFence = null;
    this.wallSide = 1;
    this.wallDir = 1;
    this.wallTimer = 0;
    this.wallMaxTime = 1.5;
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

    this._v1 = new THREE.Vector3();
    this.lastCameraYaw = 0;
  }

  applyCosmetic(id) {
    this.equippedCosmetic = id || 'default';
    const c = this.rig.cosmetics;
    c.bandana.visible = id === 'bandana';
    c.goggles.visible = id === 'goggles';
    c.tophat.visible = id === 'tophat';
    c.royalHead.visible = id === 'royal';
    c.royalCape.visible = id === 'royal';
  }

  setMutators(mutators) {
    this.mutators = { ...this.mutators, ...mutators };
    const kaijuScale = this.mutators.giantKaiju ? 2.2 : 1.0;
    this.rig.root.scale.setScalar(kaijuScale);
  }

  getGravityScale() {
    return this.mutators.moonCanopy ? 0.45 : 1.0;
  }

  getKaijuScale() {
    return this.mutators.giantKaiju ? 2.2 : 1.0;
  }

  setFirstPerson(enabled) {
    this.rig.root.visible = !enabled;
  }

  resetPosition() {
    this.position.set(0, 0.5, 22);
    this.velocity.set(0, 0, 0);
    this.facingYaw = Math.PI;
    this.visualYaw = Math.PI;
    this.state = 'IDLE';
    this.grounded = false;
    this.airDashAvailable = true;
    this.climbTree = null;
    this.wallFence = null;
    this.activeSpline = null;
    this.launchedFromHighBranch = false;
    this.rig.bodyPivot.quaternion.identity();
    this.rig.trickPivot.rotation.set(0, 0, 0);
  }

  onKeyDown(code) {
    if (code === 'KeyW' || code === 'ArrowUp')    this.keys.forward = true;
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
        this.jumpBufferTimer = 0.14;
        if (this.state === 'RAGDOLL') this.exitRagdoll(true);
      }
      this.keys.jump = true;
      this.jumpHeld = true;
    }

    if (code === 'KeyF' && this.state !== 'GRIND' && this.state !== 'RAGDOLL') {
      this._trySnapToSpline(2.5, true);
    }

    if (this.state === 'AIRBORNE' || this.state === 'GLIDE') {
      if (code === 'KeyQ' && this.tricks.triggerAirTrick('TAILWHIP')) {
        this.drama.onAirTrick(this.position);
      }
      if (code === 'KeyC' && this.tricks.triggerAirTrick('ACORNTUCK')) {
        this.drama.onAirTrick(this.position);
      }
      if (code === 'Digit1' && this.tricks.triggerAirTrick('VORTEX900')) {
        this.drama.onAirTrick(this.position);
        this.velocity.y = Math.max(this.velocity.y, 6.2);
      }
      if (code === 'Digit2' && this.tricks.triggerAirTrick('SUPERMAN')) {
        this.drama.onAirTrick(this.position);
        this.velocity.y = Math.max(this.velocity.y, 4.5);
      }
    }

    if (code === 'KeyR') {
      if (this.state === 'RAGDOLL') this.exitRagdoll(true);
      else this.enterRagdoll(true);
    }

    if (code === 'KeyE') {
      this.triggerScream();
    }
  }

  onKeyUp(code) {
    if (code === 'KeyW' || code === 'ArrowUp')    this.keys.forward = false;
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
      this.drama.onAirTrick(this.position);
    } else if (button === 2 && this.tricks.triggerAirTrick('BARRELROLL')) {
      this.drama.onAirTrick(this.position);
    }
  }

  _triggerAirDash() {
    if (!this.airDashAvailable) return;
    this.airDashAvailable = false;

    const moveInX = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    const moveInZ = (this.keys.forward ? 1 : 0) - (this.keys.backward ? 1 : 0);
    const camFwd = new THREE.Vector3(-Math.sin(this.lastCameraYaw), 0, -Math.cos(this.lastCameraYaw));
    const camRight = new THREE.Vector3(Math.cos(this.lastCameraYaw), 0, -Math.sin(this.lastCameraYaw));

    const dashDir = new THREE.Vector3()
      .addScaledVector(camFwd, moveInZ)
      .addScaledVector(camRight, moveInX);

    if (dashDir.lengthSq() < 0.01) {
      dashDir.set(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
    }
    dashDir.normalize();

    const specialBoost = this.tricks.isSpecialActive() ? 1.12 : 1.0;
    const dashSpeed = Math.max(20.5 * specialBoost, Math.hypot(this.velocity.x, this.velocity.z) + 5.5);
    this.velocity.x = dashDir.x * dashSpeed;
    this.velocity.z = dashDir.z * dashSpeed;
    this.velocity.y = Math.max(this.velocity.y, 5.4);
    this.facingYaw = Math.atan2(dashDir.x, dashDir.z);

    this.sound.playJump(1.42);
    this.world.spawnParticles(this.position, 12, 0x7ee8fa, 6.2, 0.35, 0.85);
    if (this.juice) this.juice.addScreenShake(0.18);
    if (this.tricks.active) {
      this.tricks.addTrick('CANOPY AIR DASH', 175, false, true);
    }
  }

  triggerScream() {
    if (this.screamCooldown > 0) return;
    this.screamTimer = 0.45;
    this.screamCooldown = 0.55;
    this.sound.playChatter();
    this.hud.triggerChatterPop();
    this.world.spawnShockwave(this.position);
    this.world.spawnParticles(this.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 12, 0xfff35c, 6.8, 0.42, 0.95);
    if (this.juice) this.juice.addScreenShake(this.mutators.giantKaiju ? 0.34 : 0.14);

    // GIANT KAIJU SQUIRREL doubles chaos prop blast radius (25.0 vs 12.5)!
    const blastRadius = this.mutators.giantKaiju ? 25.0 : 12.5;
    this.chaosProps.blastFromScream(this.position, blastRadius);
    this.drama.onPlayerScream(this.position);

    if (this.tricks.active) this.tricks.addTrick('CHAOS CHATTER', 150, false, false);
    if (this.grounded && this.state !== 'RAGDOLL' && this.state !== 'MANUAL') {
      this.velocity.y = Math.max(this.velocity.y, 4.2);
      this.grounded = false;
    }
  }

  enterRagdoll(isIntentional = false) {
    if (this.activeSpline && this.activeSpline.type === 'branch' && this.position.y > 7.0) {
      this.launchedFromHighBranch = true;
    }
    if (isIntentional) this.tricks.onIntentionalRagdoll();
    this.state = 'RAGDOLL';
    this.climbTree = null;
    this.wallFence = null;
    this.activeSpline = null;
    this.grounded = false;
    this.rig.trickPivot.rotation.set(0, 0, 0);
    this.ragdollQuat.copy(this.rig.bodyPivot.quaternion);

    if (isIntentional && this.mutators.ragdollCannon) {
      // TURBO RAGDOLL CANNON: launches forward like a high-speed bouncy cannonball!
      const fwd = new THREE.Vector3(-Math.sin(this.lastCameraYaw), 0, -Math.cos(this.lastCameraYaw)).normalize();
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
  }

  launchTurboRagdoll(dirVec, horizontalSpeed = 26.0, upSpeed = 17.5) {
    this.tricks.bailCombo('SWATTED BY MITTENS!');
    this.enterRagdoll(false);
    this.velocity.set(dirVec.x * horizontalSpeed, upSpeed, dirVec.z * horizontalSpeed);
    this.ragdollAngVel.set(22, 18, -20);
  }

  exitRagdoll(withHop = true) {
    this.state = 'AIRBORNE';
    this.launchedFromHighBranch = false;
    this.rig.bodyPivot.quaternion.identity();
    if (withHop) {
      this.velocity.y = Math.max(this.velocity.y, 8.2);
      this.velocity.x *= 0.65;
      this.velocity.z *= 0.65;
      this.sound.playJump(1.25);
      this.world.spawnParticles(this.position, 8, 0xffffff, 4.0, 0.35, 0.85);
    }
  }

  _trySnapToSpline(radius = 2.0, ignoreCooldown = false) {
    if (!ignoreCooldown && this.grindCooldown > 0) return false;
    const exclude = this.grindCooldown > 0 ? this.lastSplineId : -1;
    const hit = this.splines.findNearestPoint(this.position, radius, exclude);
    if (!hit) return false;

    this.activeSpline = hit.spline;
    this.lastSplineId = hit.spline.id;
    this.splineT = hit.spline.closed ? hit.t : THREE.MathUtils.clamp(hit.t, 0.02, 0.98);
    this.climbTree = null;
    this.wallFence = null;
    this.grounded = false;
    this.airDashAvailable = true;
    this.state = 'GRIND';

    if (hit.spline.type === 'branch' && hit.point.y > 7.0) {
      this.launchedFromHighBranch = true;
    }

    const dot = this.velocity.dot(hit.tangent);
    if (Math.abs(dot) > 1.2) {
      this.splineDir = dot >= 0 ? 1 : -1;
    } else {
      const fwd = new THREE.Vector3(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
      this.splineDir = fwd.dot(hit.tangent) >= 0 ? 1 : -1;
    }

    const specialBoost = this.tricks.isSpecialActive() ? 1.12 : 1.0;
    this.grindSpeed = THREE.MathUtils.clamp(Math.hypot(this.velocity.x, this.velocity.z) * 1.06, 15.0 * specialBoost, 26.0 * specialBoost);
    this.balance = THREE.MathUtils.clamp((Math.random() - 0.5) * 0.25, -0.2, 0.2);
    this.balanceVel = (Math.random() < 0.5 ? -1 : 1) * 0.35;

    this.tricks.addTrick(hit.spline.name, 300, false, true);
    this.drama.onSplineGrindStart(hit.spline);
    this.sound.playGrindSnap();

    const snapColor = hit.spline.type === 'powerline' ? 0x38e8ff : 0xfff35c;
    this.world.spawnParticles(hit.point, 12, snapColor, 5.5, 0.38, 0.9);
    if (this.juice) this.juice.addScreenShake(0.14);
    return true;
  }

  _checkCanopyLeafBurst() {
    if (this.leafBurstCooldown > 0 || this.grounded) return;
    if (this.velocity.lengthSq() < 25) return;

    for (const t of this.world.trees) {
      const distXZ = Math.hypot(this.position.x - t.x, this.position.z - t.z);
      if (distXZ < t.canopyRadius + 0.6 && this.position.y > t.height - 4.0 && this.position.y < t.canopyY + 1.5) {
        this.leafBurstCooldown = 0.28;
        this.world.spawnParticles(this.position, 11, 0x4fd153, 5.8, 0.65, 1.05);
        this.world.spawnParticles(this.position, 6, 0x8ac926, 4.6, 0.55, 0.85);
        break;
      }
    }
  }

  _kaijuStompProps() {
    if (!this.mutators.giantKaiju) return;
    const sqSpeed = this.velocity.length();
    if (sqSpeed < 1.5) return;

    const kaijuRadius = 1.95;
    for (const p of this.chaosProps.props) {
      if (p.hitCooldown > 0) continue;
      const dx = p.pos.x - this.position.x;
      const dy = p.pos.y - (this.position.y + 0.7);
      const dz = p.pos.z - this.position.z;
      const minD = p.radius + kaijuRadius;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < minD * minD) {
        const dist = Math.max(0.1, Math.sqrt(dSq));
        const kick = Math.max(12.5, sqSpeed * 1.45);
        p.hanging = false;
        p.awake = true;
        p.hitCooldown = 0.45;
        p.vel.set((dx / dist) * kick, 7.5 + Math.random() * 4.5, (dz / dist) * kick);
        p.angVel.set((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 22);
        this.tricks.addChaosBonus(`KAIJU ${p.label}`, Math.round(p.points * 1.25));
        this.sound.playChaosPop();
        if (p.category === 'picnic') this.drama.onPicnicPropKnocked(p.id);
      }
    }
  }

  _emitSpecialTrickVFX(dt) {
    const trick = this.tricks.activeTrick;
    if (!trick || !trick.special) return;

    this.specialTrailTimer -= dt;
    if (this.specialTrailTimer > 0) return;

    if (trick.type === 'VORTEX900') {
      this.specialTrailTimer = 0.025;
      const angle = (trick.elapsed / trick.duration) * Math.PI * 10;
      const spiralPos = new THREE.Vector3(
        this.position.x + Math.cos(angle) * 0.95,
        this.position.y + 0.4 + Math.sin(angle * 0.5) * 0.35,
        this.position.z + Math.sin(angle) * 0.95
      );
      this.world.spawnParticles(spiralPos, 2, 0xffd700, 3.2, 0.42, 0.85);
    } else if (trick.type === 'SUPERMAN') {
      this.specialTrailTimer = 0.028;
      const color = RAINBOW_COLORS[this.rainbowIdx % RAINBOW_COLORS.length];
      this.rainbowIdx += 1;
      const trailPos = this.position.clone().add(new THREE.Vector3(0, 0.35, 0));
      this.world.spawnParticles(trailPos, 3, color, 3.0, 0.52, 0.95);
    }
  }

  getSpeedMph() {
    return this.velocity.length() * 2.15;
  }

  getBalanceInfo() {
    return {
      active: this.state === 'GRIND' || this.state === 'MANUAL',
      value: this.balance
    };
  }

  update(dt, cameraYaw) {
    this.lastCameraYaw = cameraYaw;
    this.climbCooldown = Math.max(0, this.climbCooldown - dt);
    this.wallCooldown = Math.max(0, this.wallCooldown - dt);
    this.grindCooldown = Math.max(0, this.grindCooldown - dt);
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    this.screamTimer = Math.max(0, this.screamTimer - dt);
    this.screamCooldown = Math.max(0, this.screamCooldown - dt);
    this.ragdollBonkCooldown = Math.max(0, this.ragdollBonkCooldown - dt);
    this.leafBurstCooldown = Math.max(0, this.leafBurstCooldown - dt);
    this.targetCameraRoll = 0;

    const moveInX = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    const moveInZ = (this.keys.forward ? 1 : 0) - (this.keys.backward ? 1 : 0);

    const camForward = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
    const camRight = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
    const moveDir = new THREE.Vector3()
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

    this._checkCanopyLeafBurst();
    this._emitSpecialTrickVFX(dt);
    this._kaijuStompProps();

    const pickupRadius = this.mutators.giantKaiju ? 2.8 : 1.7;
    const picked = this.world.collectAcorns(this.position, pickupRadius);
    if (picked > 0) {
      this.sound.playAcornPickup();
      this.tricks.addTrick('GOLDEN ACORN', 200 * picked, false, false);
      this.hud.setAcornCount(this.world.collectedAcorns, this.world.acorns.length);
    }

    this.chaosProps.update(dt, this.position, this.velocity, this.state);
    this.drama.update(dt, this);
    this.tricks.update(dt, this.state, this.grounded);
    this.splines.update(dt, this.position, this.velocity.length(), this.state);
    this.sound.updateContinuous(dt, this.velocity.length(), this.state, this.activeSpline ? this.activeSpline.type : null);

    this._updateVisuals(dt);
  }

  _updateGrind(dt, steerX) {
    const spline = this.activeSpline;
    if (!spline) {
      this.state = 'AIRBORNE';
      return;
    }

    this.airDashAvailable = true;
    const specialBoost = this.tricks.isSpecialActive() ? 1.12 : 1.0;
    const effectiveGrindSpeed = this.grindSpeed * (specialBoost > 1 ? 1.04 : 1.0);

    const dtParam = (this.splineDir * effectiveGrindSpeed * dt) / Math.max(0.5, spline.length);
    this.splineT += dtParam;

    if (spline === this.splines.perimeterLoopSpline) {
      this.drama.onPerimeterLoopProgress(dtParam);
    }

    if (spline.closed) {
      if (this.splineT >= 1.0) this.splineT -= 1.0;
      else if (this.splineT < 0.0) this.splineT += 1.0;
    } else if (this.splineT <= 0.01 || this.splineT >= 0.99) {
      const endT = THREE.MathUtils.clamp(this.splineT, 0.01, 0.99);
      const tan = spline.curve.getTangentAt(endT).normalize().multiplyScalar(this.splineDir);
      this.velocity.copy(tan).multiplyScalar(effectiveGrindSpeed);
      this.velocity.y = Math.max(this.velocity.y, 4.8);
      this.activeSpline = null;
      this.grindCooldown = 0.28;
      this.state = 'AIRBORNE';
      this.canGlide = true;
      this.sound.playJump(1.05);
      return;
    }

    const pos = spline.curve.getPointAt(this.splineT);
    const tan = spline.curve.getTangentAt(this.splineT).normalize().multiplyScalar(this.splineDir);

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
        const sparkColor = spline.type === 'branch' ? 0xffba42 : 0xfff35c;
        this.world.spawnParticles(pos, 2, sparkColor, 4.2, 0.26, 0.6);
      }
    }

    if (Math.abs(this.balance) >= 1.0) {
      const side = Math.sign(this.balance);
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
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
      this.velocity.copy(tan).multiplyScalar(effectiveGrindSpeed * 0.96);
      this.velocity.y = Math.max(12.2, this.velocity.y + 8.5);
      this.state = 'AIRBORNE';
      this.canGlide = false;
      this.sound.playJump(1.22);
      this.world.spawnParticles(this.position, 8, spline.type === 'powerline' ? 0x38e8ff : 0xfff35c, 4.6, 0.35, 0.85);
    }
  }

  _updateManual(dt, steerX) {
    const holdingManual = this.keys.manual || (this.keys.sprint && this.keys.backward && this.tricks.active);
    if (!holdingManual) {
      this.state = 'SCURRY';
      return;
    }

    this.airDashAvailable = true;
    const specialBoost = this.tricks.isSpecialActive() ? 1.12 : 1.0;

    this.facingYaw -= steerX * 2.35 * dt;
    const manualSpeed = Math.max(9.8 * specialBoost, Math.min(14.5 * specialBoost, Math.hypot(this.velocity.x, this.velocity.z)));
    this.velocity.x = Math.sin(this.facingYaw) * manualSpeed;
    this.velocity.z = Math.cos(this.facingYaw) * manualSpeed;
    this.velocity.y -= 28.5 * this.getGravityScale() * dt;

    this.position.addScaledVector(this.velocity, dt);

    const fwdDir = new THREE.Vector3(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
    this.grounded = false;
    this._resolveWorldCollisions(fwdDir, true);

    if (!this.grounded) {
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
      this.grounded = false;
      this.canGlide = false;
      this.velocity.y = 12.2;
      this.state = 'AIRBORNE';
      this.sound.playJump(1.12);
      this.world.spawnParticles(this.position, 6, 0xc77dff, 3.6, 0.32, 0.8);
    }
  }

  _updateStandardMovement(dt, moveDir, hasInput) {
    const prevYaw = this.facingYaw;
    const specialBoost = this.tricks.isSpecialActive() ? 1.12 : 1.0;
    const gravScale = this.getGravityScale();
    const maxSpeed = (this.keys.sprint ? 19.5 : 12.2) * specialBoost;
    const horizVel = new THREE.Vector3(this.velocity.x, 0, this.velocity.z);
    const horizSpeed = horizVel.length();

    const wantsManual =
      this.grounded &&
      ((this.keys.manual && horizSpeed > 3.5) || (this.keys.sprint && this.keys.backward && this.tricks.active));

    if (wantsManual) {
      this.state = 'MANUAL';
      this.balance = 0;
      this.balanceVel = (Math.random() < 0.5 ? -1 : 1) * 0.25;
      this.tricks.addTrick('NOSE-MANUAL', 200, false, true);
      return;
    }

    const wantsGlide = !this.grounded && this.jumpHeld && this.velocity.y < 1.2 && this.position.y > 0.7;
    const isGliding = wantsGlide && this.canGlide;

    if (this.grounded) {
      this.coyoteTimer = 0.12;
      this.canGlide = false;
      this.airDashAvailable = true;
      this.lastWallId = -1;
      if (this.position.y < 0.5) this.launchedFromHighBranch = false;

      if (hasInput) {
        const targetVel = moveDir.clone().multiplyScalar(maxSpeed);
        const dot = horizSpeed > 2 ? horizVel.clone().normalize().dot(moveDir) : 1;
        const accel = dot < 0.25 ? 56 : (this.keys.sprint ? 44 : 48);
        horizVel.lerp(targetVel, Math.min(1, (accel / Math.max(8, maxSpeed)) * dt * 2.4));

        if (dot < 0.35 && horizSpeed > 8.5) {
          this.dustTimer -= dt;
          if (this.dustTimer <= 0) {
            this.dustTimer = 0.06;
            this.world.spawnParticles(this.position, 2, 0xe0c89a, 2.8, 0.32, 0.75);
          }
        }

        const targetYaw = Math.atan2(moveDir.x, moveDir.z);
        this.facingYaw = this._lerpAngle(this.facingYaw, targetYaw, Math.min(1, dt * 16));
      } else {
        horizVel.multiplyScalar(Math.exp(-13.5 * dt));
        if (horizVel.lengthSq() < 0.02) horizVel.set(0, 0, 0);
      }

      this.velocity.x = horizVel.x;
      this.velocity.z = horizVel.z;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      if (!this.jumpHeld || this.velocity.y < 0.5) this.canGlide = true;

      if (isGliding) {
        const glideSpeed = Math.max(14.0 * specialBoost, Math.min(21.5 * specialBoost, horizSpeed + 6.0 * dt));
        if (hasInput) {
          const targetYaw = Math.atan2(moveDir.x, moveDir.z);
          this.facingYaw = this._lerpAngle(this.facingYaw, targetYaw, Math.min(1, dt * 4.8));
        }
        const fwd = new THREE.Vector3(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
        horizVel.lerp(fwd.multiplyScalar(glideSpeed), Math.min(1, dt * 5.2));
        this.velocity.x = horizVel.x;
        this.velocity.z = horizVel.z;
      } else if (hasInput) {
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

    if (this.jumpBufferTimer > 0 && (this.grounded || this.coyoteTimer > 0)) {
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.grounded = false;
      this.canGlide = false;
      this.velocity.y = this.keys.sprint ? 12.8 : 11.6;
      if (this.keys.sprint && hasInput) {
        this.velocity.x += moveDir.x * 2.2;
        this.velocity.z += moveDir.z * 2.2;
      }
      this.sound.playJump(1.0);
      this.world.spawnParticles(this.position, 6, 0xd8efc8, 3.2, 0.3, 0.8);
    }

    const isSupermanPose = this.tricks.activeTrick && this.tricks.activeTrick.type === 'SUPERMAN';
    if (isSupermanPose) {
      this.velocity.y -= 5.5 * gravScale * dt;
      if (this.velocity.y < -1.2) this.velocity.y = -1.2;
    } else if (isGliding) {
      this.velocity.y -= 11.5 * gravScale * dt;
      const glideFloor = this.mutators.moonCanopy ? -1.8 : -3.0;
      if (this.velocity.y < glideFloor) {
        this.velocity.y += (glideFloor - this.velocity.y) * Math.min(1, dt * 10);
      }
    } else {
      const grav = ((!this.jumpHeld && this.velocity.y > 0) ? 40.0 : 28.5) * gravScale;
      this.velocity.y -= grav * dt;
    }

    const impactVy = this.velocity.y;
    this.position.addScaledVector(this.velocity, dt);

    if (!this.grounded && this.velocity.y <= 4.5 && this.position.y > 2.2) {
      if (this._trySnapToSpline(2.0, false)) return;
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
    this._resolveWorldCollisions(moveDir, hasInput);

    if (!wasGrounded && this.grounded) {
      if (impactVy < -17.5) {
        this.world.spawnParticles(this.position, 18, 0xe8d4ad, 6.8, 0.55, 1.15);
        this.sound.playBonk(1.1);
        if (this.juice) {
          this.juice.triggerHitStop(0.04);
          this.juice.addScreenShake(0.36);
          this.juice.spawnComicText('WHOA!', '#fff35c');
        }
      } else if (impactVy < -9.5) {
        this.world.spawnParticles(this.position, 10, 0xd8c9a8, 4.4, 0.4, 0.85);
        if (this.juice) this.juice.addScreenShake(0.14);
      } else {
        this.world.spawnParticles(this.position, 4, 0xb8e0a0, 2.5, 0.25, 0.65);
      }
    }

    if (this.state !== 'CLIMB' && this.state !== 'WALLRUN' && this.state !== 'GRIND') {
      if (!this.grounded) {
        this.state = isGliding ? 'GLIDE' : 'AIRBORNE';
      } else if (horizSpeed < 0.7) {
        this.state = 'IDLE';
      } else if (this.keys.sprint && horizSpeed > 13.0) {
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
    const specialBoost = this.tricks.isSpecialActive() ? 1.12 : 1.0;
    const climbSpeed = (this.keys.sprint ? 14.5 : 10.4) * specialBoost;
    const dy = moveInZ * climbSpeed;
    this.position.y += dy * dt;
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

    if (this.position.y <= 0.15 && moveInZ < 0) {
      this.position.y = 0;
      this.climbTree = null;
      this.climbCooldown = 0.25;
      this.grounded = true;
      this.state = 'IDLE';
      return;
    }

    if (this.position.y >= tree.height - 0.3) {
      this.climbTree = null;
      this.climbCooldown = 0.45;
      this.position.y = tree.canopyY + 0.35;
      this.velocity.set(camForward.x * 9.0, 10.5, camForward.z * 9.0);
      this.state = 'AIRBORNE';
      this.canGlide = true;
      this.launchedFromHighBranch = true;
      this.tricks.addTrick('CANOPY LAUNCH', 300, false, true);
      this.sound.playJump(1.3);
      this.world.spawnParticles(this.position, 18, 0x57cc47, 6.5, 0.6, 1.15);
      return;
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = 0;
      const outward = new THREE.Vector3(Math.cos(this.climbAngle), 0, Math.sin(this.climbAngle));
      if (camForward.dot(outward) > 0.1) outward.lerp(camForward, 0.45).normalize();
      this.climbTree = null;
      this.climbCooldown = 0.32;
      this.velocity.set(outward.x * 14.2, 12.8, outward.z * 14.2);
      this.facingYaw = Math.atan2(outward.x, outward.z);
      this.state = 'AIRBORNE';
      this.canGlide = false;
      if (this.position.y > 7.5) this.launchedFromHighBranch = true;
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
    this.wallTimer += dt;
    const specialBoost = this.tricks.isSpecialActive() ? 1.12 : 1.0;
    const runSpeed = Math.max(15.6 * specialBoost, Math.hypot(this.velocity.x, this.velocity.z));

    this.velocity.y -= 5.8 * this.getGravityScale() * dt;
    if (this.velocity.y < -1.8) this.velocity.y = -1.8;

    const tangent = fence.tangentPosZ.clone().multiplyScalar(this.wallDir);
    const wallNormal = fence.normalPosX.clone().multiplyScalar(this.wallSide);

    this.velocity.x = tangent.x * runSpeed;
    this.velocity.z = tangent.z * runSpeed;
    this.position.addScaledVector(this.velocity, dt);

    const dx = this.position.x - fence.x;
    const dz = this.position.z - fence.z;
    const localZ = dx * fence.sin + dz * fence.cos;

    const clampedX = this.wallSide * (fence.halfX + 0.34);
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
      this.canGlide = false;
      this.velocity.x = tangent.x * (runSpeed * 0.92) + wallNormal.x * 11.4;
      this.velocity.z = tangent.z * (runSpeed * 0.92) + wallNormal.z * 11.4;
      this.velocity.y = 12.0;
      this.facingYaw = Math.atan2(this.velocity.x, this.velocity.z);
      this.tricks.addTrick('WALL-KICK', 300, true, true);
      this.sound.playJump(1.26);
      this.world.spawnParticles(this.position, 9, 0xffba42, 4.6, 0.38, 0.85);
      return;
    }

    const outOfBounds = Math.abs(localZ) > fence.halfZ + 0.25 || this.position.y < 0.35 || this.position.y > fence.height + 0.4;
    if (this.wallTimer >= this.wallMaxTime || outOfBounds) {
      this.wallFence = null;
      this.wallCooldown = 0.35;
      this.state = 'AIRBORNE';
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
      const dq = new THREE.Quaternion().setFromAxisAngle(axis, angSpeed * dt);
      this.ragdollQuat.premultiply(dq).normalize();
    }

    const cannonRestitution = this.mutators.ragdollCannon ? 0.88 : 0.64;

    const bounce = (normal, restitution = cannonRestitution, impactTarget = null) => {
      const vn = this.velocity.dot(normal);
      if (vn < 0) {
        const effRest = this.mutators.ragdollCannon ? Math.max(restitution, 0.86) : restitution;
        this.velocity.addScaledVector(normal, -(1 + effRest) * vn);
        this.ragdollAngVel.set(
          (Math.random() - 0.5) * Math.min(18, Math.abs(vn) * 1.4),
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * Math.min(18, Math.abs(vn) * 1.4)
        );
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

    const floorY = 0.32 * this.getKaijuScale();
    if (this.position.y < floorY) {
      this.position.y = floorY;
      bounce(new THREE.Vector3(0, 1, 0), 0.62, 'ground');
      const drag = this.mutators.ragdollCannon ? 0.55 : 1.1;
      this.velocity.x *= Math.exp(-drag * dt);
      this.velocity.z *= Math.exp(-drag * dt);
      this.ragdollAngVel.multiplyScalar(Math.exp(-1.6 * dt));
      if (this.velocity.lengthSq() < 2.5) this.launchedFromHighBranch = false;
    }

    for (const b of this.world.bouncers) {
      const distXZ = Math.hypot(this.position.x - b.x, this.position.z - b.z);
      if (distXZ < b.canopyRadius + 0.25 && Math.abs(this.position.y - b.canopyY) < 0.95 && this.velocity.y < 6) {
        this.position.y = b.canopyY + 0.55;
        this.velocity.y = b.bounceVel * 1.05;
        this.velocity.x += (Math.random() - 0.5) * 6;
        this.velocity.z += (Math.random() - 0.5) * 6;
        this.ragdollAngVel.set(16, 12, -14);
        this.world.triggerBouncerSquish(b);
        this.sound.playBounce(1.05);
      }
    }

    for (const t of this.world.trees) {
      if (this.position.y < t.height + 0.5) {
        const dx = this.position.x - t.x;
        const dz = this.position.z - t.z;
        const d = Math.hypot(dx, dz);
        const minD = t.radius + 0.42;
        if (d < minD && d > 0.001) {
          const nx = dx / d;
          const nz = dz / d;
          this.position.x = t.x + nx * minD;
          this.position.z = t.z + nz * minD;
          bounce(new THREE.Vector3(nx, 0, nz), 0.75, 'tree');
        }
      }
    }

    for (const p of this.splines.poles) {
      if (this.position.y < p.height + 0.3) {
        const dx = this.position.x - p.x;
        const dz = this.position.z - p.z;
        const d = Math.hypot(dx, dz);
        const minD = p.radius + 0.38;
        if (d < minD && d > 0.001) {
          const nx = dx / d;
          const nz = dz / d;
          this.position.x = p.x + nx * minD;
          this.position.z = p.z + nz * minD;
          bounce(new THREE.Vector3(nx, 0, nz), 0.75, 'tree');
        }
      }
    }

    for (const f of this.world.fences) {
      if (this.position.y < f.height + 0.35) {
        const dx = this.position.x - f.x;
        const dz = this.position.z - f.z;
        const lx = dx * f.cos - dz * f.sin;
        const lz = dx * f.sin + dz * f.cos;
        const rx = f.halfX + 0.42;
        const rz = f.halfZ + 0.42;
        if (Math.abs(lx) < rx && Math.abs(lz) < rz) {
          const side = lx >= 0 ? 1 : -1;
          const clampedX = side * rx;
          this.position.x = f.x + clampedX * f.cos + lz * f.sin;
          this.position.z = f.z - clampedX * f.sin + lz * f.cos;
          bounce(f.normalPosX.clone().multiplyScalar(side), 0.72, 'fence');
        }
      }
    }

    const H = this.world.worldHalf - 0.8;
    if (this.position.x > H) { this.position.x = H; bounce(new THREE.Vector3(-1, 0, 0), 0.75, 'fence'); }
    else if (this.position.x < -H) { this.position.x = -H; bounce(new THREE.Vector3(1, 0, 0), 0.75, 'fence'); }
    if (this.position.z > H) { this.position.z = H; bounce(new THREE.Vector3(0, 0, -1), 0.75, 'fence'); }
    else if (this.position.z < -H) { this.position.z = -H; bounce(new THREE.Vector3(0, 0, 1), 0.75, 'fence'); }
  }

  _resolveWorldCollisions(moveDir, hasInput) {
    const radius = 0.34 * (this.mutators.giantKaiju ? 1.55 : 1.0);

    if (this.position.y <= 0) {
      this.position.y = 0;
      if (this.velocity.y < 0) this.velocity.y = 0;
      this.grounded = true;
    }

    for (const r of this.world.ramps) {
      const dx = this.position.x - r.x;
      const dz = this.position.z - r.z;
      const lx = dx * r.cos - dz * r.sin;
      const lz = dx * r.sin + dz * r.cos;
      const halfW = r.width * 0.5;
      const halfL = r.length * 0.5;

      if (Math.abs(lx) < halfW + radius * 0.6 && lz >= -halfL - 0.15 && lz <= halfL + 0.15) {
        const frac = THREE.MathUtils.clamp((lz + halfL) / r.length, 0, 1);
        const surfY = frac * r.height;

        if (this.position.y <= surfY + 0.38 && this.position.y >= surfY - 1.1 && this.velocity.y <= 9.0) {
          this.position.y = surfY;
          this.grounded = true;
          const fwdLocalZ = this.velocity.x * r.sin + this.velocity.z * r.cos;
          if (fwdLocalZ > 0.5) {
            const slopeVy = fwdLocalZ * (r.height / r.length);
            this.velocity.y = Math.max(this.velocity.y, slopeVy);
            if (frac > 0.9 && fwdLocalZ > 9.5) {
              this.velocity.y = Math.max(this.velocity.y, slopeVy * 1.3 + 3.0);
              this.grounded = false;
              this.tricks.addTrick('RAMP LAUNCH', 200, false, true);
            }
          } else if (this.velocity.y < 0) {
            this.velocity.y = 0;
          }
        } else if (this.position.y < surfY - 0.4) {
          const penX = (halfW + radius) - Math.abs(lx);
          const penZ = (halfL + radius) - Math.abs(lz);
          if (penX < penZ) {
            const nlx = (lx >= 0 ? 1 : -1) * (halfW + radius);
            this.position.x = r.x + nlx * r.cos + lz * r.sin;
            this.position.z = r.z - nlx * r.sin + lz * r.cos;
          } else if (lz > 0) {
            const nlz = halfL + radius;
            this.position.x = r.x + lx * r.cos + nlz * r.sin;
            this.position.z = r.z - lx * r.sin + nlz * r.cos;
          }
        }
      }
    }

    for (const b of this.world.bouncers) {
      const dx = this.position.x - b.x;
      const dz = this.position.z - b.z;
      const distXZ = Math.hypot(dx, dz);

      if (distXZ < b.canopyRadius + 0.15) {
        const surf = b.canopyY + 0.2 * (1 - distXZ / b.canopyRadius);
        if (this.position.y <= surf + 0.55 && this.position.y >= surf - 0.85 && this.velocity.y <= 3.0) {
          this.position.y = surf + 0.25;
          this.velocity.y = b.bounceVel;
          this.grounded = false;
          this.canGlide = true;
          this.airDashAvailable = true;
          this.world.triggerBouncerSquish(b);
          this.sound.playBounce(b.name.includes('TRAMPOLINE') ? 0.92 : 1.1);
          this.tricks.addTrick(b.name, 350, true, false);
          if (this.juice) {
            this.juice.addScreenShake(0.2);
            this.juice.spawnComicText('BOING!!', '#7ee8fa');
          }
        }
      }

      if (b.poleRadius > 0 && this.position.y < b.canopyY - 0.35) {
        const minD = b.poleRadius + radius;
        if (distXZ < minD && distXZ > 0.001) {
          this.position.x = b.x + (dx / distXZ) * minD;
          this.position.z = b.z + (dz / distXZ) * minD;
        }
      }
    }

    for (const p of this.splines.poles) {
      if (this.position.y < p.height) {
        const dx = this.position.x - p.x;
        const dz = this.position.z - p.z;
        const d = Math.hypot(dx, dz);
        const minD = p.radius + radius;
        if (d < minD && d > 0.001) {
          this.position.x = p.x + (dx / d) * minD;
          this.position.z = p.z + (dz / d) * minD;
        }
      }
    }

    for (const t of this.world.trees) {
      const dx = this.position.x - t.x;
      const dz = this.position.z - t.z;
      const distXZ = Math.hypot(dx, dz);

      if (distXZ < t.canopyRadius) {
        const crownY = t.canopyY - (distXZ / t.canopyRadius) * 0.95;
        if (this.position.y <= crownY + 0.5 && this.position.y >= crownY - 0.75 && this.velocity.y <= 0.5) {
          this.position.y = crownY;
          this.velocity.y = 0;
          this.grounded = true;
        }
      }

      if (this.position.y < t.height - 0.4) {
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
            this.velocity.set(0, 0, 0);
            this.sound.playJump(1.35);
            return;
          }
        }
      }
    }

    for (const f of this.world.fences) {
      const dx = this.position.x - f.x;
      const dz = this.position.z - f.z;
      const lx = dx * f.cos - dz * f.sin;
      const lz = dx * f.sin + dz * f.cos;
      const rx = f.halfX + radius;
      const rz = f.halfZ + radius;

      if (Math.abs(lx) < rx + 0.35 && Math.abs(lz) < rz) {
        if (
          Math.abs(lx) < rx &&
          this.position.y >= f.height - 0.25 &&
          this.position.y <= f.height + 0.42 &&
          this.velocity.y <= 0.5
        ) {
          this.position.y = f.height + 0.16;
          this.velocity.y = 0;
          this.grounded = true;
          continue;
        }

        if (this.position.y < f.height) {
          const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
          const velAlongTangent = this.velocity.x * f.tangentPosZ.x + this.velocity.z * f.tangentPosZ.z;
          const angleCos = horizSpeed > 0.1 ? Math.abs(velAlongTangent) / horizSpeed : 0;

          if (
            !this.grounded &&
            this.wallCooldown <= 0 &&
            this.lastWallId !== f.id &&
            this.position.y > 0.45 &&
            this.position.y < f.height - 0.2 &&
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
              const normal = f.normalPosX.clone().multiplyScalar(side);
              const vn = this.velocity.dot(normal);
              if (vn < 0) this.velocity.addScaledVector(normal, -vn);
            } else {
              const end = lz >= 0 ? 1 : -1;
              const nlz = end * rz;
              this.position.x = f.x + lx * f.cos + nlz * f.sin;
              this.position.z = f.z - lx * f.sin + nlz * f.cos;
            }
          }
        }
      }
    }

    for (const b of this.world.boxes) {
      const dx = this.position.x - b.x;
      const dz = this.position.z - b.z;
      const cos = b.cos !== undefined ? b.cos : 1;
      const sin = b.sin !== undefined ? b.sin : 0;

      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;

      const rx = b.hx + radius;
      const rz = b.hz + radius;
      const topY = b.y + b.hy;
      const botY = b.y - b.hy;

      if (Math.abs(lx) < rx && Math.abs(lz) < rz) {
        if (this.position.y >= topY - 0.55 && this.position.y <= topY + 0.45 && this.velocity.y <= 0.5) {
          this.position.y = topY;
          this.velocity.y = 0;
          this.grounded = true;
        } else if (this.position.y < topY - 0.4 && this.position.y > botY - 0.3) {
          const penX = rx - Math.abs(lx);
          const penZ = rz - Math.abs(lz);
          let nlx = lx;
          let nlz = lz;
          if (penX < penZ) nlx = (lx >= 0 ? 1 : -1) * rx;
          else nlz = (lz >= 0 ? 1 : -1) * rz;

          this.position.x = b.x + nlx * cos + nlz * sin;
          this.position.z = b.z - nlx * sin + nlz * cos;
        }
      }
    }

    const H = this.world.worldHalf - 0.7;
    if (this.position.x > H) { this.position.x = H; if (this.velocity.x > 0) this.velocity.x = 0; }
    else if (this.position.x < -H) { this.position.x = -H; if (this.velocity.x < 0) this.velocity.x = 0; }
    if (this.position.z > H) { this.position.z = H; if (this.velocity.z > 0) this.velocity.z = 0; }
    else if (this.position.z < -H) { this.position.z = -H; if (this.velocity.z < 0) this.velocity.z = 0; }
  }

  _updateVisuals(dt) {
    const rig = this.rig;
    rig.root.position.copy(this.position);

    const speed = this.velocity.length();
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    this.tailPhase += dt * (4.5 + speed * 0.72);

    const puffAmt = this.screamTimer > 0 ? Math.sin((this.screamTimer / 0.45) * Math.PI) : 0;
    const screamScale = 1 + puffAmt * 0.42;
    const screamJitter = puffAmt > 0 ? (Math.random() - 0.5) * 0.08 : 0;

    // Flutter Duchess's Royal Purple Cape dynamically with speed!
    if (rig.capePivot.visible) {
      const flutter = Math.sin(this.tailPhase * 2.1) * (0.08 + Math.min(0.28, speed * 0.015));
      rig.capePivot.rotation.x = THREE.MathUtils.clamp(0.18 + speed * 0.022, 0.15, 0.78) + flutter;
      rig.capePivot.rotation.z = THREE.MathUtils.clamp(-this.turnRate * 0.1, -0.35, 0.35);
    }

    const trick = this.tricks.activeTrick;
    let tuckAmt = 0;
    let supermanAmt = 0;

    if (trick && this.state !== 'RAGDOLL') {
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
    } else {
      rig.trickPivot.rotation.x *= Math.exp(-18 * dt);
      rig.trickPivot.rotation.y *= Math.exp(-18 * dt);
      rig.trickPivot.rotation.z *= Math.exp(-18 * dt);
    }

    if (this.state === 'RAGDOLL') {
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
      this.visualYaw = this._lerpAngle(this.visualYaw, this.facingYaw, Math.min(1, dt * 18));

      let targetPitch = 0;
      let targetRoll = THREE.MathUtils.clamp(-this.turnRate * 0.09, -0.35, 0.35);

      if (this.state === 'CLIMB') { targetPitch = -Math.PI * 0.48; targetRoll = 0; }
      else if (this.state === 'WALLRUN') { targetPitch = -0.1; targetRoll = this.wallSide * this.wallDir * 0.68; }
      else if (this.state === 'GRIND') { targetPitch = THREE.MathUtils.clamp(-this.velocity.y * 0.04, -0.4, 0.4); targetRoll = -this.balance * 0.55; }
      else if (this.state === 'MANUAL') { targetPitch = 0.52; targetRoll = -this.balance * 0.45; }
      else if (this.state === 'GLIDE') { targetPitch = 0.14; targetRoll = THREE.MathUtils.clamp(-this.turnRate * 0.18, -0.55, 0.55); }
      else if (this.state === 'AIRBORNE') { targetPitch = THREE.MathUtils.clamp(-this.velocity.y * 0.042, -0.5, 0.55); }
      else { targetPitch = horizSpeed > 12 ? 0.1 : 0; }

      const targetQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(targetPitch, this.visualYaw, targetRoll, 'YXZ'));
      rig.bodyPivot.quaternion.slerp(targetQ, Math.min(1, dt * 15));

      const isGliding = this.state === 'GLIDE' || supermanAmt > 0.1;
      const tuckScale = 1 - tuckAmt * 0.25;
      const sx = (isGliding ? 1.38 : 1.0) * screamScale * (1 + tuckAmt * 0.18);
      const sy = (isGliding ? 0.56 : 1.0) * screamScale * (1 + tuckAmt * 0.18);
      const sz = (isGliding ? 1.18 : 1.0) * screamScale * tuckScale;
      rig.torsoGroup.scale.lerp(this._v1.set(sx, sy, sz), Math.min(1, dt * 14));

      const flapTarget = isGliding ? 1.0 : 0.01;
      rig.glideFlapL.scale.x += (flapTarget - rig.glideFlapL.scale.x) * Math.min(1, dt * 14);
      rig.glideFlapR.scale.x += (flapTarget - rig.glideFlapR.scale.x) * Math.min(1, dt * 14);

      this._animateLimbs(dt, isGliding, tuckAmt, supermanAmt, horizSpeed);

      rig.headGroup.rotation.y = THREE.MathUtils.clamp(-this.turnRate * 0.08, -0.45, 0.45);
      rig.headGroup.rotation.x = puffAmt > 0 ? -0.42 * puffAmt : (isGliding ? -0.22 : 0);
      for (let i = 0; i < rig.ears.length; i++) {
        const side = i === 0 ? -1 : 1;
        rig.ears[i].rotation.z = -side * (0.22 + puffAmt * 0.35) + Math.sin(this.tailPhase * 1.3 + i * 2) * 0.08;
      }
    }

    this._animateTail(dt, speed, puffAmt, trick);
  }

  _animateLimbs(dt, isGliding, tuckAmt, supermanAmt, horizSpeed) {
    const rig = this.rig;
    if (supermanAmt > 0.1) {
      rig.legFL.rotation.set(0, 0, Math.PI * 0.5);
      rig.legFR.rotation.set(0, 0, -Math.PI * 0.5);
      rig.legBL.rotation.set(1.4, 0, 0.05);
      rig.legBR.rotation.set(1.4, 0, -0.05);
      rig.torsoGroup.position.y = 0.4;
    } else if (isGliding) {
      rig.legFL.rotation.set(-0.25, 0, 1.35);
      rig.legFR.rotation.set(-0.25, 0, -1.35);
      rig.legBL.rotation.set(0.35, 0, 1.32);
      rig.legBR.rotation.set(0.35, 0, -1.32);
    } else if (this.state === 'GRIND') {
      rig.legFL.rotation.set(-0.2, 0, 1.05 + this.balance * 0.4);
      rig.legFR.rotation.set(-0.2, 0, -1.05 + this.balance * 0.4);
      rig.legBL.rotation.set(0.15, 0, 0.1);
      rig.legBR.rotation.set(-0.15, 0, -0.1);
      rig.torsoGroup.position.y = 0.34;
    } else if (this.state === 'MANUAL') {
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
    } else if (this.state === 'CLIMB' || this.state === 'SCURRY' || this.state === 'SPRINT' || this.state === 'WALLRUN') {
      const strideSpeed = this.state === 'CLIMB' ? Math.abs(this.velocity.y) * 2.2 : horizSpeed * 1.45;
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
    } else if (this.state === 'AIRBORNE') {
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

  _animateTail(dt, speed, puffAmt, trick) {
    const speedNorm = THREE.MathUtils.clamp(speed / 18, 0, 1.3);
    const turnSway = THREE.MathUtils.clamp(this.turnRate * 0.14, -0.65, 0.65);
    const isTailWhip = trick && (trick.type === 'TAILWHIP' || trick.type === 'VORTEX900');

    // MEGA-FLUFF TAIL mutator scales the 6-segment tail root to 2.5x size!
    const megaRootScale = this.mutators.megaTail ? 2.5 : 1.0;

    for (let i = 0; i < this.rig.tailSegments.length; i++) {
      const seg = this.rig.tailSegments[i];
      const delay = i * 0.58;
      const streamFactor = (this.state === 'GLIDE' || isTailWhip) ? 0.95 : speedNorm * 0.78;
      const waveY = Math.sin(this.tailPhase - delay) * (0.09 + speedNorm * 0.08);
      const waveX = Math.cos(this.tailPhase * 0.85 - delay) * (0.07 + speedNorm * 0.06);

      const balanceCounter = (this.state === 'GRIND' || this.state === 'MANUAL') ? this.balance * 0.45 : 0;
      const whipFlare = isTailWhip ? 0.45 : 0;

      const targetX = THREE.MathUtils.lerp(seg.basePitch, 0.04, Math.min(1, streamFactor))
        + waveX
        + (this.state === 'AIRBORNE' ? THREE.MathUtils.clamp(this.velocity.y * 0.018, -0.25, 0.25) : 0)
        + (this.state === 'MANUAL' ? 0.25 : 0)
        + (puffAmt * 0.25);

      const targetY = -turnSway * (0.35 + i * 0.12) + balanceCounter + whipFlare + waveY;

      const stiffness = Math.min(1, dt * (14 - i * 1.2));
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
