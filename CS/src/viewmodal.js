import * as THREE from 'three';

const RIG_SCALE = 0.44;
const AMBER_HEX = 0xff8c1a;
const CYAN_HEX = 0x5be3ff;

/**
 * Procedural First-Person Armored Rig (rendered in Engine.viewmodelScene):
 * - Right Arm & Gloved Hand: locked cleanly to weaponRig grip across bob, sway, recoil & swap.
 * - Left Arm & Utility Gauntlet: wrist-mounted Grapple Winch (amber) + Scanner Emitter (cyan).
 *   Dynamically blends between Rifle Forend Hold, Revolver Support, Reload Interactions,
 *   Grapple Launch Alignment, and Scanner Ping Wrist Flick.
 */
export class ViewmodelRig {
  constructor(engine, player) {
    this.engine = engine;
    this.vmCamera = engine.viewmodelCamera;
    this.player = player;

    // Root mounts directly on viewmodelCamera
    this.root = new THREE.Group();
    this.vmCamera.add(this.root);

    // Weapon + Right Arm group (WeaponSystem mounts weapons into weaponRig and animates its transform)
    this.weaponRig = new THREE.Group();
    this.weaponRig.scale.setScalar(RIG_SCALE);
    this.root.add(this.weaponRig);

    // Subtle viewmodel-local muzzle flash light (illuminates armored gloves & receiver on fire)
    this.vmMuzzleLight = new THREE.PointLight(0x8be0ff, 0, 2.4, 2.0);
    this.vmMuzzleLight.position.set(0.18, -0.10, -0.58);
    this.root.add(this.vmMuzzleLight);

    // State timers
    this.activeWeaponId = 'vanguard';
    this.scannerTimer = 0;
    this.scannerDuration = 0.78;
    this.grappleBlend = 0;

    // Pre-allocated scratch objects (zero per-frame GC allocations)
    this._targetPos = new THREE.Vector3(-0.12, -0.20, -0.44);
    this._targetRot = new THREE.Euler(0, 0, 0, 'YXZ');
    this._anchorWorld = new THREE.Vector3();
    this._anchorLocal = new THREE.Vector3();
    this._winchWorldVm = new THREE.Vector3();

    this._createMaterials();
    this._buildRightArm();
    this._buildLeftArm();
  }

  _createMaterials() {
    const grad = this.engine.toonGradient;
    const panelTex = this.engine.textures.industrial;

    this.matArmorSlate = new THREE.MeshToonMaterial({
      color: 0x465666,
      map: panelTex,
      gradientMap: grad,
    });

    this.matArmorTrim = new THREE.MeshToonMaterial({
      color: 0x9aaab8,
      map: panelTex,
      gradientMap: grad,
    });

    this.matUnderSuit = new THREE.MeshToonMaterial({
      color: 0x1e2731,
      gradientMap: grad,
    });

    this.matGlove = new THREE.MeshToonMaterial({
      color: 0x2a3440,
      gradientMap: grad,
    });

    this.matGunmetal = new THREE.MeshToonMaterial({
      color: 0x35404c,
      gradientMap: grad,
    });

    // Dedicated emissive materials for selective bloom flares
    this.matWinchAmber = new THREE.MeshStandardMaterial({
      color: AMBER_HEX,
      emissive: 0xff6e00,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });

    this.matScannerCyan = new THREE.MeshStandardMaterial({
      color: CYAN_HEX,
      emissive: 0x28c8ff,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });
  }

  _box(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  }

  /**
   * Builds the Right Armored Arm & Gloved Hand inside weaponRig (local weapon coordinates).
   */
  _buildRightArm() {
    this.rightArm = new THREE.Group();
    this.weaponRig.add(this.rightArm);

    // Armored palm wrapping the weapon pistol grip
    this._box(this.rightArm, 0.088, 0.076, 0.092, this.matGlove, 0.012, -0.105, 0.108, 0.26, 0, 0);
    // Heavy dorsal knuckle armor plate
    this._box(this.rightArm, 0.094, 0.028, 0.068, this.matArmorSlate, 0.016, -0.072, 0.095, 0.28, 0, -0.12);

    // Segmented gripping fingers curled around front of grip
    for (let i = 0; i < 3; i++) {
      const yOff = -0.102 - i * 0.025;
      const zOff = 0.066 + i * 0.008;
      this._box(this.rightArm, 0.076, 0.020, 0.032, this.matGlove, -0.004, yOff, zOff, 0.25, 0, 0);
      this._box(this.rightArm, 0.048, 0.016, 0.014, this.matArmorTrim, 0.024, yOff, zOff - 0.012, 0.25, 0, 0);
    }

    // Trigger finger reaching forward alongside lower receiver
    this._box(this.rightArm, 0.020, 0.020, 0.082, this.matGlove, 0.042, -0.064, 0.048, 0.05, -0.08, 0);

    // Armored thumb wrapping inner left side of grip
    this._box(this.rightArm, 0.026, 0.030, 0.078, this.matGlove, -0.042, -0.078, 0.086, 0.16, 0.18, 0.24);
    this._box(this.rightArm, 0.022, 0.018, 0.042, this.matArmorSlate, -0.046, -0.068, 0.092, 0.16, 0.18, 0.24);

    // Wrist seal cuff
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.058, 0.095, 8),
      this.matUnderSuit
    );
    cuff.position.set(0.032, -0.128, 0.195);
    cuff.rotation.set(Math.PI * 0.5 + 0.24, 0, -0.22);
    this.rightArm.add(cuff);

    // Armored right forearm extending back offscreen toward lower-right shoulder
    const forearm = new THREE.Group();
    forearm.position.set(0.068, -0.155, 0.26);
    forearm.rotation.set(-0.24, 0.28, -0.14);
    this.rightArm.add(forearm);

    this._box(forearm, 0.125, 0.122, 0.56, this.matUnderSuit, 0, 0, 0.24);
    // Outer slate vambrace armor plate
    this._box(forearm, 0.142, 0.082, 0.44, this.matArmorSlate, 0.012, 0.036, 0.20);
    // Raised angled trim ridge + subtle wrist status pip
    this._box(forearm, 0.068, 0.030, 0.34, this.matArmorTrim, 0.028, 0.078, 0.18);
    this._box(forearm, 0.022, 0.016, 0.068, this.matScannerCyan, -0.042, 0.068, 0.06);
  }

  /**
   * Builds the Left Armored Arm & Utility Gauntlet (Grapple Winch + Scanner Emitter).
   * Pivot origin (0, 0, 0) sits at the center of the left gloved palm for effortless anchor tracking.
   */
  _buildLeftArm() {
    this.leftArmPivot = new THREE.Group();
    this.leftArmPivot.scale.setScalar(RIG_SCALE);
    this.leftArmPivot.position.set(-0.14, -0.22, -0.44);
    this.root.add(this.leftArmPivot);

    // Gloved support palm & armored back-of-hand plate
    this._box(this.leftArmPivot, 0.088, 0.052, 0.102, this.matGlove, 0, 0, 0);
    this._box(this.leftArmPivot, 0.094, 0.024, 0.078, this.matArmorSlate, -0.008, -0.022, 0.01);

    // Four curled fingers gripping forward/upward (cradles Vanguard forend cleanly)
    for (let i = 0; i < 4; i++) {
      const xOff = -0.030 + i * 0.020;
      this._box(this.leftArmPivot, 0.017, 0.022, 0.058, this.matGlove, xOff, 0.016, -0.068, -0.46, 0, 0);
      this._box(this.leftArmPivot, 0.016, 0.016, 0.038, this.matArmorTrim, xOff, 0.040, -0.084, -1.05, 0, 0);
    }

    // Articulated armored thumb along inner right edge
    this._box(this.leftArmPivot, 0.026, 0.024, 0.072, this.matGlove, 0.050, 0.020, -0.022, -0.22, -0.35, -0.25);

    // Wrist cuff seal
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.058, 0.09, 8),
      this.matUnderSuit
    );
    cuff.position.set(-0.024, -0.024, 0.085);
    cuff.rotation.set(Math.PI * 0.5 - 0.18, 0, 0.22);
    this.leftArmPivot.add(cuff);

    // Left forearm & Utility Gauntlet extending toward lower-left offscreen shoulder
    const forearm = new THREE.Group();
    forearm.position.set(-0.055, -0.055, 0.145);
    forearm.rotation.set(-0.18, -0.30, 0.16);
    this.leftArmPivot.add(forearm);

    // Undersuit core + bulky armored gauntlet shell
    this._box(forearm, 0.128, 0.124, 0.62, this.matUnderSuit, 0, 0, 0.27);
    this._box(forearm, 0.146, 0.090, 0.48, this.matArmorSlate, -0.010, 0.026, 0.22);
    this._box(forearm, 0.078, 0.028, 0.36, this.matArmorTrim, -0.022, 0.074, 0.20);

    // -------------------------------------------------------------
    // UTILITY 1: WRIST-MOUNTED GRAPPLE WINCH (Outer-Top Forearm)
    // -------------------------------------------------------------
    const winchGroup = new THREE.Group();
    winchGroup.position.set(-0.068, 0.058, 0.085);
    forearm.add(winchGroup);

    // Winch armored housing + tension rail
    this._box(winchGroup, 0.072, 0.062, 0.165, this.matGunmetal, 0, 0, 0);
    this._box(winchGroup, 0.078, 0.022, 0.115, this.matArmorSlate, 0, 0.032, 0.01);

    // Rotating motorized tether spool drum
    this.winchSpool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.078, 10),
      this.matArmorTrim
    );
    this.winchSpool.rotation.z = Math.PI * 0.5;
    this.winchSpool.position.set(0, 0.002, 0.02);
    winchGroup.add(this.winchSpool);

    // Glowing amber grapple launch muzzle & side status bar
    this._box(winchGroup, 0.044, 0.040, 0.036, this.matWinchAmber, 0, 0.004, -0.086);
    this._box(winchGroup, 0.014, 0.016, 0.095, this.matWinchAmber, -0.038, 0.012, -0.01);

    // Exact world-projected anchor for the grapple tether cable
    this.winchAnchor = new THREE.Object3D();
    this.winchAnchor.position.set(0, 0.004, -0.108);
    winchGroup.add(this.winchAnchor);

    // -------------------------------------------------------------
    // UTILITY 2: SCANNER EMITTER MODULE (Inner-Top Forearm)
    // -------------------------------------------------------------
    const scannerGroup = new THREE.Group();
    scannerGroup.position.set(0.054, 0.066, 0.095);
    scannerGroup.rotation.z = -0.35;
    forearm.add(scannerGroup);

    this._box(scannerGroup, 0.054, 0.026, 0.145, this.matGunmetal, 0, 0, 0);
    // Glowing cyan LED strip + front lens emitter (blooms intensely on Q/Tab)
    this._box(scannerGroup, 0.034, 0.012, 0.112, this.matScannerCyan, 0, 0.015, 0);
    this._box(scannerGroup, 0.026, 0.018, 0.024, this.matScannerCyan, 0, 0.008, -0.074);
  }

  setActiveWeapon(weaponId) {
    this.activeWeaponId = weaponId;
    if (weaponId === 'helios') {
      // Shift right hand slightly to seat flush on the chunky Helios revolver grip
      this.rightArm.position.set(0.0, 0.006, -0.006);
    } else {
      this.rightArm.position.set(0.0, 0.0, 0.0);
    }
  }

  /**
   * Triggers the left-wrist Scanner Emitter flick gesture & cyan bloom flare.
   */
  triggerScannerPing() {
    this.scannerTimer = this.scannerDuration;
  }

  /**
   * Computes the exact world-space position of the left-wrist Grapple Winch
   * mapped from viewmodelCamera (FOV 60) to world camera space. Zero allocations.
   */
  getWinchWorldPosition(outVec) {
    this.vmCamera.updateMatrixWorld(true);
    this.winchAnchor.getWorldPosition(this._winchWorldVm);
    return this.engine.viewmodelToWorld(this._winchWorldVm, outVec);
  }

  /**
   * Drives left-arm procedural pose blending, wrist winch spool spin, and scanner LED flash.
   */
  update(dt, weaponSystem) {
    // 1. Update Scanner Emitter flick timer & cyan bloom flare
    if (this.scannerTimer > 0) {
      this.scannerTimer = Math.max(0, this.scannerTimer - dt);
    }
    const scanNorm = this.scannerTimer > 0 ? this.scannerTimer / this.scannerDuration : 0;
    const scanFlare = Math.sin(scanNorm * Math.PI);
    this.matScannerCyan.emissiveIntensity = 1.2 + scanFlare * 4.4;

    // 2. Update Grapple Winch spool rotation & amber flare
    const isGrappling = this.player.isGrappling;
    const grappleTarget = isGrappling ? 1.0 : 0.0;
    this.grappleBlend += (grappleTarget - this.grappleBlend) * (1.0 - Math.exp(-16.0 * dt));

    if (isGrappling) {
      this.winchSpool.rotation.x += dt * 28.0;
    } else if (this.player.grappleTargetInRange) {
      // Subtle ready pulse when grapple target is locked in range
      this.matWinchAmber.emissiveIntensity = 2.4;
    } else {
      this.matWinchAmber.emissiveIntensity = 1.35;
    }
    if (this.grappleBlend > 0.05) {
      this.matWinchAmber.emissiveIntensity = 1.6 + this.grappleBlend * 3.0;
    }

    // 3. Determine target pose for Left Arm in viewmodelCamera local space
    this.vmCamera.updateMatrixWorld(true);
    let blendSpeed = 16.0;

    if (isGrappling) {
      // PRIORITY 1: Snap left arm forward-left to aim the Grapple Winch along the tether
      this._targetPos.set(-0.20, -0.145, -0.35);
      this._targetRot.set(0.18, -0.24, -0.22, 'YXZ');
      blendSpeed = 24.0;
    } else if (this.scannerTimer > 0) {
      // PRIORITY 2: Flick left wrist up & tilted inward so cyan Scanner Emitter LED flashes across view
      const lift = Math.sin(scanNorm * Math.PI);
      this._targetPos.set(-0.155, -0.155 + lift * 0.068, -0.345 + lift * 0.035);
      this._targetRot.set(0.24 * lift, 0.58 * lift, -0.78 * lift, 'YXZ');
      blendSpeed = 22.0;
    } else if (weaponSystem && weaponSystem.isSwapping) {
      // PRIORITY 3: Dip left arm out of the way cleanly during weapon swaps
      const dip = Math.sin(weaponSystem.swapProgress * Math.PI);
      this._targetPos.set(-0.16, -0.24 - dip * 0.16, -0.34);
      this._targetRot.set(-0.35 * dip, 0.15, 0.25, 'YXZ');
      blendSpeed = 18.0;
    } else if (weaponSystem && weaponSystem.isReloading) {
      // PRIORITY 4: Tactile weapon-specific reload hand choreography
      const active = weaponSystem.weapons[weaponSystem.activeIndex];
      const p = weaponSystem.hudState.reloadProgress;

      if (active.spec.id === 'vanguard') {
        // Track the Vanguard's magazine directly as it drops out and seats back in!
        active.parts.magazine.getWorldPosition(this._anchorWorld);
        this._anchorLocal.copy(this._anchorWorld);
        this.root.worldToLocal(this._anchorLocal);

        const pullDip = Math.sin(Math.max(0, Math.min(1, (p - 0.14) / 0.70)) * Math.PI);
        this._targetPos.set(
          this._anchorLocal.x - 0.015,
          this._anchorLocal.y - 0.02 - pullDip * 0.055,
          this._anchorLocal.z + 0.015
        );
        this._targetRot.set(0.18, 0.28, -0.38, 'YXZ');
        blendSpeed = 22.0;
      } else {
        // Helios-4: Left hand sweeps up to vent & slap the glowing amber cylinder shut
        const slapArc = Math.sin(Math.max(0, Math.min(1, (p - 0.12) / 0.76)) * Math.PI);
        const snapClose = p > 0.68 ? Math.sin(((p - 0.68) / 0.24) * Math.PI) : 0;
        active.parts.cylinderPivot.getWorldPosition(this._anchorWorld);
        this._anchorLocal.copy(this._anchorWorld);
        this.root.worldToLocal(this._anchorLocal);

        this._targetPos.set(
          this._anchorLocal.x - 0.045 + snapClose * 0.05,
          this._anchorLocal.y - 0.025 + slapArc * 0.02,
          this._anchorLocal.z + 0.01
        );
        this._targetRot.set(0.14, 0.42, -0.58 * slapArc, 'YXZ');
        blendSpeed = 20.0;
      }
    } else if (weaponSystem) {
      // PRIORITY 5: Standard weapon hold (locked to active weapon's foregrip / support anchor)
      const active = weaponSystem.weapons[weaponSystem.activeIndex];

      if (active.spec.id === 'vanguard') {
        active.parts.foregripAnchor.getWorldPosition(this._anchorWorld);
        this._anchorLocal.copy(this._anchorWorld);
        this.root.worldToLocal(this._anchorLocal);
        this._targetPos.copy(this._anchorLocal);
        this._targetRot.set(0.06, 0.34, -0.18, 'YXZ');
        blendSpeed = 30.0; // Tight tracking so left hand stays glued to rifle forend during recoil
      } else {
        // Helios-4: Rugged two-handed support grip (drops slightly lower while sprinting/sliding)
        active.parts.supportAnchor.getWorldPosition(this._anchorWorld);
        this._anchorLocal.copy(this._anchorWorld);
        this.root.worldToLocal(this._anchorLocal);

        const relaxDrop = (this.player.isSprinting || this.player.isSliding) ? -0.055 : 0.0;
        const relaxLeft = (this.player.isSprinting || this.player.isSliding) ? -0.055 : 0.0;
        this._targetPos.set(
          this._anchorLocal.x + relaxLeft,
          this._anchorLocal.y + relaxDrop,
          this._anchorLocal.z
        );
        this._targetRot.set(0.10, 0.44, -0.34, 'YXZ');
        blendSpeed = 22.0;
      }
    }

    // Smooth exponential interpolation (zero allocations)
    const k = 1.0 - Math.exp(-blendSpeed * dt);
    this.leftArmPivot.position.lerp(this._targetPos, k);
    this.leftArmPivot.rotation.x += (this._targetRot.x - this.leftArmPivot.rotation.x) * k;
    this.leftArmPivot.rotation.y += (this._targetRot.y - this.leftArmPivot.rotation.y) * k;
    this.leftArmPivot.rotation.z += (this._targetRot.z - this.leftArmPivot.rotation.z) * k;
  }
}
