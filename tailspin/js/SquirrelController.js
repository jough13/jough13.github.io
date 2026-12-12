import * as THREE from 'three';
import { createSquirrelRig } from './SquirrelMesh.js';

export class SquirrelController {
  constructor(scene, world, splineNetwork, trickEngine, sound, hud) {
    this.scene = scene;
    this.world = world;
    this.splines = splineNetwork;
    this.tricks = trickEngine;
    this.sound = sound;
    this.hud = hud;

    this.position = new THREE.Vector3(0, 0.5, 13);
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

    // Tree climbing
    this.climbTree = null;
    this.climbAngle = 0;
    this.climbCooldown = 0;

    // Wall-running
    this.wallFence = null;
    this.wallSide = 1;
    this.wallDir = 1;
    this.wallTimer = 0;
    this.wallMaxTime = 1.5;
    this.wallCooldown = 0;
    this.lastWallId = -1;

    // Spline Grinding & Balance Meter
    this.activeSpline = null;
    this.splineT = 0;
    this.splineDir = 1;
    this.grindSpeed = 14;
    this.grindCooldown = 0;
    this.lastSplineId = -1;
    this.balance = 0;
    this.balanceVel = 0;
    this.balanceDriftPhase = 0;
    this.sparkTimer = 0;

    // Ragdoll & Scream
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
      jump: false
    };

    // Procedural squirrel rig
    this.tailPhase = 0;
    this.gaitPhase = 0;
    this.rig = createSquirrelRig();
    this.scene.add(this.rig.root);

    this._v1 = new THREE.Vector3();
  }

  onKeyDown(code) {
    if (code === 'KeyW' || code === 'ArrowUp')    this.keys.forward = true;
    if (code === 'KeyS' || code === 'ArrowDown')  this.keys.backward = true;
    if (code === 'KeyA' || code === 'ArrowLeft')  this.keys.left = true;
    if (code === 'KeyD' || code === 'ArrowRight') this.keys.right = true;
    if (code === 'ShiftLeft' || code === 'ShiftRight') this.keys.sprint = true;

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

    if (code === 'KeyQ' && (this.state === 'AIRBORNE' || this.state === 'GLIDE')) {
      this.tricks.triggerAirTrick('TAILWHIP');
    }
    if (code === 'KeyC' && (this.state === 'AIRBORNE' || this.state === 'GLIDE')) {
      this.tricks.triggerAirTrick('ACORNTUCK');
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
    if (code === 'Space') {
      this.keys.jump = false;
      this.jumpHeld = false;
    }
  }

  onMouseTrick(button) {
    if (this.state !== 'AIRBORNE' && this.state !== 'GLIDE') return;
    if (button === 0) this.tricks.triggerAirTrick('FRONTFLIP');
    else if (button === 2) this.tricks.triggerAirTrick('BARRELROLL');
  }

  triggerScream() {
    if (this.screamCooldown > 0) return;
    this.screamTimer = 0.45;
    this.screamCooldown = 0.55;
    this.sound.playChatter();
    this.hud.triggerChatterPop();
    this.world.spawnShockwave(this.position);
    this.world.spawnParticles(this.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 10, 0xfff35c, 6.5, 0.4, 0.95);
    if (this.tricks.active) this.tricks.addTrick('CHAOS CHATTER', 150, false);
    if (this.grounded && this.state !== 'RAGDOLL' && this.state !== 'MANUAL') {
      this.velocity.y = Math.max(this.velocity.y, 4.2);
      this.grounded = false;
    }
  }

  enterRagdoll(isIntentional = false) {
    if (isIntentional) this.tricks.onIntentionalRagdoll();
    this.state = 'RAGDOLL';
    this.climbTree = null;
    this.wallFence = null;
    this.activeSpline = null;
    this.grounded = false;
    this.rig.trickPivot.rotation.set(0, 0, 0);
    this.ragdollQuat.copy(this.rig.bodyPivot.quaternion);
    this.velocity.y = Math.max(this.velocity.y + 3.5, 5.2);
    this.ragdollAngVel.set((Math.random() - 0.5) * 14 + 6, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 14);
    this.sound.playBonk(0.8);
  }

  exitRagdoll(withHop = true) {
    this.state = 'AIRBORNE';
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
    this.splineT = THREE.MathUtils.clamp(hit.t, 0.02, 0.98);
    this.climbTree = null;
    this.wallFence = null;
    this.grounded = false;
    this.state = 'GRIND';

    const dot = this.velocity.dot(hit.tangent);
    if (Math.abs(dot) > 1.2) {
      this.splineDir = dot >= 0 ? 1 : -1;
    } else {
      const fwd = new THREE.Vector3(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
      this.splineDir = fwd.dot(hit.tangent) >= 0 ? 1 : -1;
    }

    this.grindSpeed = THREE.MathUtils.clamp(Math.hypot(this.velocity.x, this.velocity.z) * 1.05, 14.0, 24.5);
    this.balance = THREE.MathUtils.clamp((Math.random() - 0.5) * 0.25, -0.2, 0.2);
    this.balanceVel = (Math.random() < 0.5 ? -1 : 1) * 0.35;

    this.tricks.addTrick(hit.spline.name, 300, false);
    this.sound.playGrindSnap();
    this.world.spawnParticles(hit.point, 10, 0xfff35c, 5.0, 0.35, 0.85);
    return true;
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
    this.climbCooldown = Math.max(0, this.climbCooldown - dt);
    this.wallCooldown = Math.max(0, this.wallCooldown - dt);
    this.grindCooldown = Math.max(0, this.grindCooldown - dt);
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    this.screamTimer = Math.max(0, this.screamTimer - dt);
    this.screamCooldown = Math.max(0, this.screamCooldown - dt);
    this.ragdollBonkCooldown = Math.max(0, this.ragdollBonkCooldown - dt);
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

    this.tricks.update(dt, this.state, this.grounded);
    this.splines.updateRunnersVision(dt, this.position, this.velocity.length(), this.state);
    this._updateVisuals(dt);
  }

  _updateGrind(dt, steerX) {
    const spline = this.activeSpline;
    if (!spline) {
      this.state = 'AIRBORNE';
      return;
    }

    const dtParam = (this.splineDir * this.grindSpeed * dt) / Math.max(0.5, spline.length);
    this.splineT += dtParam;

    if (this.splineT <= 0.01 || this.splineT >= 0.99) {
      const endT = THREE.MathUtils.clamp(this.splineT, 0.01, 0.99);
      const tan = spline.curve.getTangentAt(endT).normalize().multiplyScalar(this.splineDir);
      this.velocity.copy(tan).multiplyScalar(this.grindSpeed);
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
    this.velocity.copy(tan).multiplyScalar(this.grindSpeed);
    this.facingYaw = Math.atan2(tan.x, tan.z);

    this.tricks.addContinuousPoints(220 * dt);

    this.balanceDriftPhase += dt * 3.1;
    const naturalDrift = Math.sin(this.balanceDriftPhase) * 0.95 + this.balance * 1.45;
    this.balanceVel += (naturalDrift + steerX * 3.9) * dt;
    this.balanceVel *= Math.exp(-2.2 * dt);
    this.balance += this.balanceVel * dt;

    this.targetCameraRoll = THREE.MathUtils.clamp(-this.balance * 0.14, -0.16, 0.16);

    this.sparkTimer -= dt;
    if (this.sparkTimer <= 0) {
      this.sparkTimer = 0.055;
      const sparkColor = spline.type === 'powerline' ? 0x7ee8fa : (spline.type === 'branch' ? 0xffba42 : 0xfff35c);
      this.world.spawnParticles(pos, 2, sparkColor, 4.2, 0.26, 0.6);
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
      this.velocity.copy(tan).multiplyScalar(this.grindSpeed * 0.96);
      this.velocity.y = Math.max(11.8, this.velocity.y + 8.5);
      this.state = 'AIRBORNE';
      this.canGlide = false;
      this.sound.playJump(1.22);
      this.world.spawnParticles(this.position, 8, 0xfff35c, 4.6, 0.35, 0.85);
    }
  }

  _updateManual(dt, steerX) {
    if (!(this.keys.sprint && this.keys.backward)) {
      this.state = 'SCURRY';
      return;
    }

    this.facingYaw -= steerX * 2.35 * dt;
    const manualSpeed = Math.max(9.8, Math.min(14.5, Math.hypot(this.velocity.x, this.velocity.z)));
    this.velocity.x = Math.sin(this.facingYaw) * manualSpeed;
    this.velocity.z = Math.cos(this.facingYaw) * manualSpeed;
    this.velocity.y -= 28.5 * dt;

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
    const maxSpeed = this.keys.sprint ? 18.8 : 11.8;
    const horizVel = new THREE.Vector3(this.velocity.x, 0, this.velocity.z);
    const horizSpeed = horizVel.length();

    if (this.grounded && this.keys.sprint && this.keys.backward && (horizSpeed > 2.5 || this.tricks.active)) {
      this.state = 'MANUAL';
      this.balance = 0;
      this.balanceVel = (Math.random() < 0.5 ? -1 : 1) * 0.25;
      this.tricks.addTrick('NOSE-MANUAL', 200, false);
      this.sound.playTrick(0.88);
      return;
    }

    const wantsGlide = !this.grounded && this.jumpHeld && this.velocity.y < 1.2 && this.position.y > 0.7;
    const isGliding = wantsGlide && this.canGlide;

    if (this.grounded) {
      this.coyoteTimer = 0.12;
      this.canGlide = false;
      this.lastWallId = -1;

      if (hasInput) {
        const targetVel = moveDir.clone().multiplyScalar(maxSpeed);
        const dot = horizSpeed > 2 ? horizVel.clone().normalize().dot(moveDir) : 1;
        const accel = dot < 0.25 ? 56 : (this.keys.sprint ? 42 : 48);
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
        const glideSpeed = Math.max(13.2, Math.min(20.0, horizSpeed + 5.5 * dt));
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
      this.velocity.y = this.keys.sprint ? 12.6 : 11.4;
      if (this.keys.sprint && hasInput) {
        this.velocity.x += moveDir.x * 2.2;
        this.velocity.z += moveDir.z * 2.2;
      }
      this.sound.playJump(1.0);
      this.world.spawnParticles(this.position, 6, 0xd8efc8, 3.2, 0.3, 0.8);
    }

    if (isGliding) {
      this.velocity.y -= 11.5 * dt;
      if (this.velocity.y < -3.2) {
        this.velocity.y += (-3.2 - this.velocity.y) * Math.min(1, dt * 10);
      }
    } else {
      const grav = (!this.jumpHeld && this.velocity.y > 0) ? 40.0 : 28.5;
      this.velocity.y -= grav * dt;
    }

    this.position.addScaledVector(this.velocity, dt);

    if (!this.grounded && this.velocity.y <= 4.5 && this.position.y > 2.2) {
      if (this._trySnapToSpline(2.0, false)) return;
    }

    let deltaYaw = this.facingYaw - prevYaw;
    while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
    while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
    this.turnRate += ((deltaYaw / Math.max(0.001, dt)) - this.turnRate) * Math.min(1, dt * 10);
    if (horizSpeed > 6) {
      this.targetCameraRoll = THREE.MathUtils.clamp(-this.turnRate * 0.016, -0.075, 0.075);
    }

    const wasGrounded = this.grounded;
    this.grounded = false;
    this._resolveWorldCollisions(moveDir, hasInput);

    if (!wasGrounded && this.grounded && this.velocity.y <= 0.1) {
      this.world.spawnParticles(this.position, 5, 0xb8e0a0, 2.8, 0.28, 0.7);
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

    const climbSpeed = this.keys.sprint ? 13.5 : 9.8;
    const dy = moveInZ * climbSpeed;
    this.position.y += dy * dt;
    this.climbAngle -= moveInX * 2.6 * dt;

    const attachR = tree.radius + 0.3;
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
      this.velocity.set(camForward.x * 8.5, 10.2, camForward.z * 8.5);
      this.state = 'AIRBORNE';
      this.canGlide = true;
      this.tricks.addTrick('CANOPY LAUNCH', 300, false);
      this.sound.playJump(1.3);
      this.world.spawnParticles(this.position, 14, 0x57cc47, 5.5, 0.55, 1.1);
      return;
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer = 0;
      const outward = new THREE.Vector3(Math.cos(this.climbAngle), 0, Math.sin(this.climbAngle));
      if (camForward.dot(outward) > 0.1) outward.lerp(camForward, 0.45).normalize();
      this.climbTree = null;
      this.climbCooldown = 0.32;
      this.velocity.set(outward.x * 13.8, 12.6, outward.z * 13.8);
      this.facingYaw = Math.atan2(outward.x, outward.z);
      this.state = 'AIRBORNE';
      this.canGlide = false;
      this.tricks.addTrick('TRUNK KICK', 250, true);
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

    this.wallTimer += dt;
    const runSpeed = Math.max(15.2, Math.hypot(this.velocity.x, this.velocity.z));

    this.velocity.y -= 5.8 * dt;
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
    this.targetCameraRoll = -this.wallSide * this.wallDir * 0.19;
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
      this.velocity.x = tangent.x * (runSpeed * 0.92) + wallNormal.x * 11.2;
      this.velocity.z = tangent.z * (runSpeed * 0.92) + wallNormal.z * 11.2;
      this.velocity.y = 11.8;
      this.facingYaw = Math.atan2(this.velocity.x, this.velocity.z);
      this.tricks.addTrick('WALL-KICK', 300, true);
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
    this.velocity.y -= 27.0 * dt;
    this.position.addScaledVector(this.velocity, dt);

    const angSpeed = this.ragdollAngVel.length();
    if (angSpeed > 0.001) {
      const axis = this._v1.copy(this.ragdollAngVel).normalize();
      const dq = new THREE.Quaternion().setFromAxisAngle(axis, angSpeed * dt);
      this.ragdollQuat.premultiply(dq).normalize();
    }

    const bounce = (normal, restitution = 0.64, impactTarget = null) => {
      const vn = this.velocity.dot(normal);
      if (vn < 0) {
        this.velocity.addScaledVector(normal, -(1 + restitution) * vn);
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
        }
      }
    };

    if (this.position.y < 0.32) {
      this.position.y = 0.32;
      bounce(new THREE.Vector3(0, 1, 0), 0.62, 'ground');
      this.velocity.x *= Math.exp(-1.1 * dt);
      this.velocity.z *= Math.exp(-1.1 * dt);
      this.ragdollAngVel.multiplyScalar(Math.exp(-1.8 * dt));
    }

    for (const u of this.world.umbrellas) {
      const distXZ = Math.hypot(this.position.x - u.x, this.position.z - u.z);
      if (distXZ < u.canopyRadius + 0.25 && Math.abs(this.position.y - u.canopyY) < 0.85 && this.velocity.y < 6) {
        this.position.y = u.canopyY + 0.55;
        this.velocity.y = u.bounceVel * 1.05;
        this.velocity.x += (Math.random() - 0.5) * 6;
        this.velocity.z += (Math.random() - 0.5) * 6;
        this.ragdollAngVel.set(16, 12, -14);
        this.world.triggerUmbrellaSquish(u);
        this.sound.playBounce();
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

    for (const r of this.world.ramps) {
      const dx = this.position.x - r.x;
      const dz = this.position.z - r.z;
      const lx = dx * r.cos - dz * r.sin;
      const lz = dx * r.sin + dz * r.cos;
      if (Math.abs(lx) < r.width * 0.5 + 0.25 && Math.abs(lz) < r.length * 0.5 + 0.25) {
        const frac = THREE.MathUtils.clamp((lz + r.length * 0.5) / r.length, 0, 1);
        const surfY = frac * r.height + 0.32;
        if (this.position.y < surfY) {
          this.position.y = surfY;
          const normalLocal = new THREE.Vector3(0, Math.cos(r.slopeAngle), -Math.sin(r.slopeAngle));
          const normalWorld = new THREE.Vector3(normalLocal.z * r.sin, normalLocal.y, normalLocal.z * r.cos).normalize();
          bounce(normalWorld, 0.72, 'ramp');
        }
      }
    }

    const distOrigin = Math.hypot(this.position.x, this.position.z);
    const maxR = this.world.parkRadius - 1.2;
    if (distOrigin > maxR) {
      const nx = -this.position.x / distOrigin;
      const nz = -this.position.z / distOrigin;
      this.position.x = -nx * maxR;
      this.position.z = -nz * maxR;
      bounce(new THREE.Vector3(nx, 0, nz), 0.75, 'wall');
    }
  }

  _resolveWorldCollisions(moveDir, hasInput) {
    const radius = 0.34;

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
              this.velocity.y = Math.max(this.velocity.y, slopeVy * 1.28 + 2.8);
              this.grounded = false;
              this.tricks.addTrick('RAMP LAUNCH', 200, false);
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

    for (const u of this.world.umbrellas) {
      const dx = this.position.x - u.x;
      const dz = this.position.z - u.z;
      const distXZ = Math.hypot(dx, dz);

      if (distXZ < u.canopyRadius + 0.15) {
        const canopySurface = u.canopyY + 0.25 * (1 - distXZ / u.canopyRadius);
        if (this.position.y <= canopySurface + 0.45 && this.position.y >= canopySurface - 0.8 && this.velocity.y <= 2.5) {
          this.position.y = canopySurface + 0.2;
          this.velocity.y = u.bounceVel;
          this.grounded = false;
          this.canGlide = true;
          this.world.triggerUmbrellaSquish(u);
          this.sound.playBounce();
          this.tricks.addTrick('UMBRELLA BOING', 350, true);
        }
      }

      if (this.position.y < u.canopyY - 0.3) {
        const minD = u.poleRadius + radius;
        if (distXZ < minD && distXZ > 0.001) {
          this.position.x = u.x + (dx / distXZ) * minD;
          this.position.z = u.z + (dz / distXZ) * minD;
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
        const crownY = t.canopyY - (distXZ / t.canopyRadius) * 0.9;
        if (this.position.y <= crownY + 0.45 && this.position.y >= crownY - 0.7 && this.velocity.y <= 0.5) {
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
            this.tricks.addTrick('FENCE WALL-RUN', 250, false);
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
      const rx = b.hx + radius;
      const rz = b.hz + radius;
      const topY = b.y + b.hy;

      if (Math.abs(dx) < rx && Math.abs(dz) < rz) {
        if (this.position.y >= topY - 0.35 && this.position.y <= topY + 0.38 && this.velocity.y <= 0.5) {
          this.position.y = topY;
          this.velocity.y = 0;
          this.grounded = true;
        } else if (this.position.y < topY - 0.25) {
          const penX = rx - Math.abs(dx);
          const penZ = rz - Math.abs(dz);
          if (penX < penZ) this.position.x = b.x + (dx >= 0 ? 1 : -1) * rx;
          else this.position.z = b.z + (dz >= 0 ? 1 : -1) * rz;
        }
      }
    }

    const distOrigin = Math.hypot(this.position.x, this.position.z);
    const maxR = this.world.parkRadius - 1.0;
    if (distOrigin > maxR) {
      const nx = this.position.x / distOrigin;
      const nz = this.position.z / distOrigin;
      this.position.x = nx * maxR;
      this.position.z = nz * maxR;
      const outward = this.velocity.x * nx + this.velocity.z * nz;
      if (outward > 0) {
        this.velocity.x -= nx * outward;
        this.velocity.z -= nz * outward;
      }
    }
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

    // Airborne trick rotations on trickPivot
    const trick = this.tricks.activeTrick;
    let tuckAmt = 0;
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

      if (this.state === 'CLIMB') {
        targetPitch = -Math.PI * 0.48;
        targetRoll = 0;
      } else if (this.state === 'WALLRUN') {
        targetPitch = -0.1;
        targetRoll = this.wallSide * this.wallDir * 0.68;
      } else if (this.state === 'GRIND') {
        targetPitch = THREE.MathUtils.clamp(-this.velocity.y * 0.04, -0.4, 0.4);
        targetRoll = -this.balance * 0.55;
      } else if (this.state === 'MANUAL') {
        targetPitch = 0.52;
        targetRoll = -this.balance * 0.45;
      } else if (this.state === 'GLIDE') {
        targetPitch = 0.14;
        targetRoll = THREE.MathUtils.clamp(-this.turnRate * 0.18, -0.55, 0.55);
      } else if (this.state === 'AIRBORNE') {
        targetPitch = THREE.MathUtils.clamp(-this.velocity.y * 0.042, -0.5, 0.55);
      } else {
        targetPitch = horizSpeed > 12 ? 0.1 : 0;
      }

      const targetQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(targetPitch, this.visualYaw, targetRoll, 'YXZ'));
      rig.bodyPivot.quaternion.slerp(targetQ, Math.min(1, dt * 15));

      const isGliding = this.state === 'GLIDE';
      const tuckScale = 1 - tuckAmt * 0.25;
      const sx = (isGliding ? 1.38 : 1.0) * screamScale * (1 + tuckAmt * 0.18);
      const sy = (isGliding ? 0.56 : 1.0) * screamScale * (1 + tuckAmt * 0.18);
      const sz = (isGliding ? 1.18 : 1.0) * screamScale * tuckScale;
      rig.torsoGroup.scale.lerp(this._v1.set(sx, sy, sz), Math.min(1, dt * 14));

      const flapTarget = isGliding ? 1.0 : 0.01;
      rig.glideFlapL.scale.x += (flapTarget - rig.glideFlapL.scale.x) * Math.min(1, dt * 14);
      rig.glideFlapR.scale.x += (flapTarget - rig.glideFlapR.scale.x) * Math.min(1, dt * 14);

      this._animateLimbs(dt, isGliding, tuckAmt, horizSpeed);

      rig.headGroup.rotation.y = THREE.MathUtils.clamp(-this.turnRate * 0.08, -0.45, 0.45);
      rig.headGroup.rotation.x = puffAmt > 0 ? -0.42 * puffAmt : (isGliding ? -0.22 : 0);
      for (let i = 0; i < rig.ears.length; i++) {
        const side = i === 0 ? -1 : 1;
        rig.ears[i].rotation.z = -side * (0.22 + puffAmt * 0.35) + Math.sin(this.tailPhase * 1.3 + i * 2) * 0.08;
      }
    }

    this._animateTail(dt, speed, puffAmt, trick);
  }

  _animateLimbs(dt, isGliding, tuckAmt, horizSpeed) {
    const rig = this.rig;
    if (isGliding) {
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
    const isTailWhip = trick && trick.type === 'TAILWHIP';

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
      seg.pivot.scale.setScalar(1 + puffAmt * 0.45 + (isTailWhip ? 0.18 : 0));
    }
  }

  _lerpAngle(a, b, t) {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }
}
```

---

### 9. `js/GameEngine.js`

```javascript
import * as THREE from 'three';
import { SoundSynth } from './SoundSynth.js';
import { HUD } from './HUD.js';
import { TestWorld } from './TestWorld.js';
import { SplineNetwork } from './SplineNetwork.js';
import { TrickEngine } from './TrickEngine.js';
import { SquirrelController } from './SquirrelController.js';

export class GameEngine {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.clock = new THREE.Clock();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this._setupLighting();

    this.camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.1, 240);
    this.camYaw = 0;
    this.camPitch = 0.26;
    this.camCurrentPos = new THREE.Vector3(0, 4, 20);
    this.camLookTarget = new THREE.Vector3(0, 1.2, 13);
    this.camRoll = 0;
    this.camFov = 66;
    this.pointerLocked = false;
    this.mouseDragging = false;

    // Modular Game Systems
    this.sound = new SoundSynth();
    this.hud = new HUD();
    this.world = new TestWorld(this.scene);
    this.splines = new SplineNetwork(this.scene, this.world);
    this.tricks = new TrickEngine(this.sound, this.hud);
    this.squirrel = new SquirrelController(this.scene, this.world, this.splines, this.tricks, this.sound, this.hud);

    this._bindEvents();
    this._animate();
  }

  _setupLighting() {
    const hemiLight = new THREE.HemisphereLight(0xbbeeff, 0x5ca844, 0.85);
    hemiLight.position.set(0, 50, 0);
    this.scene.add(hemiLight);

    const sun = new THREE.DirectionalLight(0xfff5dc, 1.85);
    sun.position.set(28, 44, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 130;
    const d = 48;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    const sunDisc = new THREE.Mesh(
      new THREE.IcosahedronGeometry(4.2, 1),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
    );
    sunDisc.position.set(62, 84, 48);
    this.scene.add(sunDisc);
  }

  _bindEvents() {
    const overlay = document.getElementById('start-overlay');

    const requestLock = () => {
      this.sound.unlock();
      if (this.renderer.domElement.requestPointerLock) {
        try {
          const p = this.renderer.domElement.requestPointerLock();
          if (p && p.catch) p.catch(() => this.hud.setPointerLocked(true));
        } catch {
          this.hud.setPointerLocked(true);
        }
      } else {
        this.hud.setPointerLocked(true);
      }
    };

    overlay.addEventListener('click', requestLock);
    this.renderer.domElement.addEventListener('click', () => {
      this.sound.unlock();
      if (!this.pointerLocked) requestLock();
    });

    window.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
      this.hud.setPointerLocked(this.pointerLocked);
    });

    window.addEventListener('mousedown', (e) => {
      if (this.pointerLocked) {
        if (e.button === 0 || e.button === 2) this.squirrel.onMouseTrick(e.button);
      } else {
        if (e.button === 0) this.mouseDragging = true;
        if (e.button === 2) this.squirrel.onMouseTrick(2);
      }
    });

    window.addEventListener('mouseup', () => {
      this.mouseDragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.pointerLocked && !this.mouseDragging) return;
      const sensitivity = 0.0023;
      this.camYaw -= e.movementX * sensitivity;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * sensitivity, -0.55, 1.18);
    });

    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      this.squirrel.onKeyDown(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.squirrel.onKeyUp(e.code);
    });

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  _updateFlowCamera(dt) {
    const sqPos = this.squirrel.position;
    const speed = this.squirrel.velocity.length();

    const targetFov = THREE.MathUtils.clamp(65 + speed * 1.15, 65, 95);
    this.camFov += (targetFov - this.camFov) * Math.min(1, dt * 7.5);
    if (Math.abs(this.camera.fov - this.camFov) > 0.05) {
      this.camera.fov = this.camFov;
      this.camera.updateProjectionMatrix();
    }

    const baseDist = this.squirrel.state === 'GLIDE'
      ? 7.0
      : (this.squirrel.state === 'GRIND' ? 6.4 : (this.squirrel.state === 'CLIMB' ? 6.6 : 5.8));
    const armDist = baseDist + Math.min(1.8, speed * 0.065);

    const anchor = new THREE.Vector3(sqPos.x, sqPos.y + 1.15, sqPos.z);
    anchor.addScaledVector(this.squirrel.velocity, 0.032);

    const cosP = Math.cos(this.camPitch);
    const sinP = Math.sin(this.camPitch);
    const desiredPos = new THREE.Vector3(
      anchor.x + Math.sin(this.camYaw) * cosP * armDist,
      anchor.y + sinP * armDist + 0.35,
      anchor.z + Math.cos(this.camYaw) * cosP * armDist
    );

    if (desiredPos.y < 0.7) desiredPos.y = 0.7;

    this.camCurrentPos.lerp(desiredPos, 1 - Math.exp(-12.5 * dt));
    this.camLookTarget.lerp(anchor, 1 - Math.exp(-16.0 * dt));

    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camLookTarget);

    this.camRoll += (this.squirrel.targetCameraRoll - this.camRoll) * (1 - Math.exp(-8.5 * dt));
    this.camera.rotateZ(this.camRoll);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);

    this.squirrel.update(dt, this.camYaw);
    this.world.update(dt);
    this._updateFlowCamera(dt);

    const wallRatio = this.squirrel.state === 'WALLRUN'
      ? 1 - (this.squirrel.wallTimer / this.squirrel.wallMaxTime)
      : 0;

    this.hud.update(
      dt,
      this.squirrel.state,
      this.squirrel.getSpeedMph(),
      wallRatio,
      this.squirrel.getBalanceInfo(),
      this.tricks.getHudState()
    );

    this.renderer.render(this.scene, this.camera);
  }
}
