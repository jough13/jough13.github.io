import * as THREE from 'three';

const CONFETTI_COLORS = [0xff4d6d, 0xffbe0b, 0x48e5c2, 0x38e8ff, 0xc77dff, 0xa8ff78, 0xff6b35];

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
    this.updrafts = [];
    this.letters = [];
    this.letterState = { N: false, U: false, T: false, S: false };

    this.nutsGoal = this._createFreshNutsGoal();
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
    this._buildNUTSLetters();

    this.hud.setNutsLetters(this.letterState);
  }

  _mat(color, roughness = 0.72, metalness = 0.08, emissive = null) {
    const opts = { color, roughness, metalness, flatShading: true };
    if (emissive !== null) {
      opts.emissive = new THREE.Color(emissive);
      opts.emissiveIntensity = 0.45;
    }
    return new THREE.MeshStandardMaterial(opts);
  }

  /* =========================================================================
   * 1. PATROLLING HOA ROBOTIC LAWNMOWER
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

    // Main low-poly angry red chassis
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.72, 3.2), redBody);
    hull.position.y = 0.62;
    hull.castShadow = true;
    hull.receiveShadow = true;
    shellGroup.add(hull);

    // Sloped hood top (bouncy landing deck!)
    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.36, 2.3), redBody);
    hood.position.set(0, 1.12, -0.2);
    hood.castShadow = true;
    shellGroup.add(hood);

    // Heavy front bumper guard
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.34, 0.42), darkTrim);
    bumper.position.set(0, 0.46, 1.65);
    bumper.castShadow = true;
    shellGroup.add(bumper);

    // Angry robot eyes + furrowed brows on the front!
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.1), eyeWhite);
      eye.position.set(s * 0.56, 0.86, 1.62);
      shellGroup.add(eye);

      const pup = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.12), pupilMat);
      pup.position.set(s * 0.52, 0.84, 1.64);
      shellGroup.add(pup);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.14), darkTrim);
      brow.position.set(s * 0.56, 1.0, 1.64);
      brow.rotation.z = s * 0.34;
      shellGroup.add(brow);
    }

    // Chunky side wheels
    const wheels = [];
    for (const wx of [-1.32, 1.32]) {
      for (const wz of [-1.0, 1.0]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 8), darkTrim);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.42, wz);
        w.castShadow = true;
        root.add(w);
        wheels.push(w);
      }
    }

    // Underneath spinning rotary blades (visibly slicing just above the path!)
    const bladeGroup = new THREE.Group();
    bladeGroup.position.set(0, 0.24, 0.15);
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.06, 0.24), bladeSteel);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 2.65), bladeSteel);
    bladeGroup.add(bladeA, bladeB);
    root.add(bladeGroup);

    // Blinking orange HOA warning beacon on top
    const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.16, 8), darkTrim);
    beaconBase.position.set(0, 1.38, -0.45);
    shellGroup.add(beaconBase);

    const beaconBulb = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.34, 8), beaconMat);
    beaconBulb.position.set(0, 1.6, -0.45);
    shellGroup.add(beaconBulb);

    this.scene.add(root);

    this.mower = {
      root,
      shellGroup,
      bladeGroup,
      wheels,
      beaconMat,
      pos: new THREE.Vector3(57.6, 0, 0),
      angle: 0,
      orbitRadius: 57.6, // Rides cleanly along the outer gravel loop!
      angularSpeed: 0.21,
      hitCooldown: 0,
      squish: 0,
      squishVel: 0,
      clipTimer: 0
    };
  }

  /* =========================================================================
   * 2. BACKYARD LEAF-BLOWER UPDRAFTS (Garden Shed & Gazebo)
   * ========================================================================= */
  _buildLeafBlowerUpdrafts() {
    const spots = [
      { x:  38, z: -40, height: 22, label: 'SHED THERMAL' },   // Near Garden Shed
      { x: -34, z:  -5, height: 22, label: 'GAZEBO THERMAL' }  // Near Gazebo
    ];

    const blowerYellow = this._mat(0xffba08, 0.55, 0.2);
    const nozzleDark = this._mat(0x2b323a, 0.65, 0.35);
    const leafColors = [0x4fd153, 0x8ac926, 0xffe066, 0x7ee8fa];

    for (const s of spots) {
      const root = new THREE.Group();
      root.position.set(s.x, 0, s.z);

      // Stylized upturned backyard leaf-blower unit on ground
      const housing = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), blowerYellow);
      housing.position.set(0, 0.62, 0);
      housing.scale.set(1.25, 0.72, 1.25);
      housing.castShadow = true;
      housing.receiveShadow = true;
      root.add(housing);

      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.45, 1.25, 9), nozzleDark);
      tube.position.y = 1.2;
      tube.castShadow = true;
      root.add(tube);

      // Pulsing glowing wind base rings
      const rings = [];
      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(2.1 + r * 0.55, 0.08, 5, 18),
          new THREE.MeshBasicMaterial({ color: 0xb8f5ff, transparent: true, opacity: 0.55 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 1.2 + r * 5.5;
        root.add(ring);
        rings.push({ mesh: ring, offset: r * 0.33 });
      }

      // Rising swirling low-poly leaf ribbons spiraling up the wind tunnel
      const ribbons = [];
      for (let i = 0; i < 18; i++) {
        const mat = this._mat(leafColors[i % leafColors.length], 0.75);
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.22), mat);
        root.add(leaf);
        ribbons.push({
          mesh: leaf,
          phase: (i / 18) * Math.PI * 2,
          heightFrac: Math.random(),
          radius: 1.1 + (i % 4) * 0.58,
          speed: 0.32 + (i % 3) * 0.09
        });
      }

      this.scene.add(root);
      this.updrafts.push({
        root,
        x: s.x,
        z: s.z,
        radius: 4.3,
        height: s.height,
        rings,
        ribbons,
        boostCooldown: 0
      });
    }
  }

  /* =========================================================================
   * 3. CLASSIC TONY HAWK "N - U - T - S" LETTER HUNT
   * ========================================================================= */
  _createBlockLetterMesh(char) {
    const group = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      emissive: new THREE.Color(0xff7b00),
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.72,
      flatShading: true
    });

    const addBar = (w, h, x, y, rotZ = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.36), goldMat);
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

    // Glowing halo ring around each floating letter for crisp visibility
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.22, 0.06, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xfff35c, transparent: true, opacity: 0.68 })
    );
    group.add(ring);

    return group;
  }

  _buildNUTSLetters() {
    // 1. N — Above the central ramp-to-fence wall-run
    const posN = new THREE.Vector3(0.4, 4.9, -24);

    // 2. U — Midpoint of a Mid-Layer Clothesline
    const clothesline = this.splines.splines.find((s) => s.type === 'clothesline');
    const posU = clothesline
      ? clothesline.curve.getPointAt(0.5).clone().add(new THREE.Vector3(0, 1.2, 0))
      : new THREE.Vector3(-66, 7.8, -20);

    // 3. T — High above a cross-park Oak Branch spline over the central park
    const highBranch = this.splines.splines.find((s) => s.type === 'branch' && s.id === 6)
      || this.splines.splines.find((s) => s.type === 'branch');
    const posT = highBranch
      ? highBranch.curve.getPointAt(0.5).clone().add(new THREE.Vector3(0, 1.35, 0))
      : new THREE.Vector3(0, 14.5, 4);

    // 4. S — Along the Perimeter Powerline Loop
    const loop = this.splines.perimeterLoopSpline;
    const posS = loop
      ? loop.curve.getPointAt(0.18).clone().add(new THREE.Vector3(0, 1.3, 0))
      : new THREE.Vector3(84, 13.5, -28);

    const defs = [
      { char: 'N', pos: posN },
      { char: 'U', pos: posU },
      { char: 'T', pos: posT },
      { char: 'S', pos: posS }
    ];

    for (const d of defs) {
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
    return [this.nutsGoal];
  }

  /* =========================================================================
   * PER-FRAME SIMULATION
   * ========================================================================= */
  update(dt, ctx) {
    const squirrel = ctx.squirrel;
    this.time += dt;
    this._updateMower(dt, squirrel);
    this._updateUpdrafts(dt, squirrel);
    this._updateLetters(dt, squirrel);
  }

  _updateMower(dt, squirrel) {
    const m = this.mower;
    if (!m) return;

    m.hitCooldown = Math.max(0, m.hitCooldown - dt);
    m.angle += m.angularSpeed * dt;

    const prevX = m.pos.x;
    const prevZ = m.pos.z;
    m.pos.set(Math.cos(m.angle) * m.orbitRadius, 0, Math.sin(m.angle) * m.orbitRadius);

    const moveX = m.pos.x - prevX;
    const moveZ = m.pos.z - prevZ;
    const heading = Math.atan2(moveX, moveZ);

    m.root.position.copy(m.pos);
    m.root.rotation.y = heading;

    // Spin blades, wheels & blink angry orange beacon!
    m.bladeGroup.rotation.y += 28.0 * dt;
    for (const w of m.wheels) w.rotation.x += 11.0 * dt;
    m.beaconMat.emissiveIntensity = Math.sin(this.time * 14.0) > 0 ? 2.2 : 0.25;

    // Spring-squish animation after Mower Vault
    const acc = -150 * m.squish - 10 * m.squishVel;
    m.squishVel += acc * dt;
    m.squish += m.squishVel * dt;
    const sy = Math.max(0.55, 1 + m.squish * 0.45);
    const sxz = 1 - m.squish * 0.22;
    m.shellGroup.scale.set(sxz, sy, sxz);

    // Subtle grass clippings flying out the side
    m.clipTimer -= dt;
    if (m.clipTimer <= 0) {
      m.clipTimer = 0.22;
      this.world.spawnParticles(
        new THREE.Vector3(m.pos.x, 0.35, m.pos.z),
        1,
        0x4fd153,
        2.8,
        0.35,
        0.6
      );
    }

    // Squirrel interaction with the HOA Robotic Lawnmower!
    const sqPos = squirrel.position;
    const dx = sqPos.x - m.pos.x;
    const dz = sqPos.z - m.pos.z;
    const horizDist = Math.hypot(dx, dz);

    if (horizDist < 2.35 && m.hitCooldown <= 0) {
      if (squirrel.state === 'RAGDOLL' && sqPos.y <= 2.45) {
        // RAGDOLLING INTO/ONTO THE MOWER -> BOUNCE + INSURANCE FRAUD!
        m.hitCooldown = 0.65;
        m.squishVel = -9.5;

        const out = new THREE.Vector3(dx, 0, dz);
        if (out.lengthSq() < 0.01) out.set(moveX, 0, moveZ);
        out.normalize();

        squirrel.position.x = m.pos.x + out.x * 2.45;
        squirrel.position.z = m.pos.z + out.z * 2.45;
        squirrel.position.y = Math.max(squirrel.position.y, 1.1);
        squirrel.velocity.set(out.x * 16.5, Math.max(squirrel.velocity.y, 11.5), out.z * 16.5);
        squirrel.ragdollAngVel.set(18, 14, -18);

        const fraudTriggered = this.tricks.onRagdollImpact('mower');
        if (fraudTriggered) {
          this.world.spawnParticles(m.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 22, 0xfff35c, 9.0, 0.7, 1.3);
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
      } else if (sqPos.y >= 0.85 && sqPos.y <= 2.45 && squirrel.velocity.y <= 3.5) {
        // LANDING ON TOP -> MOWER VAULT (+500 pts) + LAUNCH NEARBY LAWN GNOMES!
        m.hitCooldown = 0.45;
        m.squishVel = -12.0;

        squirrel.position.y = 1.65;
        squirrel.velocity.y = 22.8;
        squirrel.grounded = false;
        squirrel.canGlide = true;
        squirrel.airDashAvailable = true;

        this.sound.playBounce(1.08);
        this.tricks.addTrick('MOWER VAULT', 500, true, true);
        this.world.spawnParticles(m.pos.clone().add(new THREE.Vector3(0, 1.3, 0)), 14, 0xffe066, 7.5, 0.5, 1.1);
        if (this.juice) {
          this.juice.triggerHitStop(0.04);
          this.juice.addScreenShake(0.3);
          this.juice.spawnComicText('MOWER VAULT!!', '#ffe066');
        }

        // Send nearby lawn gnomes & props flying via GameBus!
        this.bus.emit('chaos:blast', {
          origin: m.pos.clone(),
          radius: 18.0,
          power: 16.0,
          upPower: 11.5,
          filter: 'mowerVault',
          awardBonus: false
        });
      } else if (sqPos.y < 0.95) {
        // BUMPED FROM FRONT/SIDE ON FOOT -> HOA VIOLATION RAGDOLL!
        m.hitCooldown = 1.25;
        const pushDir = new THREE.Vector3(moveX, 0, moveZ).normalize();
        pushDir.add(new THREE.Vector3(dx, 0, dz).normalize().multiplyScalar(0.6)).normalize();

        this.bus.emit('player:launchRagdoll', {
          dir: pushDir,
          horizontalSpeed: 23.0,
          upSpeed: 13.8,
          reason: 'HOA VIOLATION!'
        });

        this.sound.playBonk(1.5);
        this.world.spawnParticles(sqPos, 14, 0xff4d6d, 7.5, 0.5, 1.0);
        this.hud.showDramaToast(
          'hoa',
          'HOA MOWER 9000',
          'LAWN ENFORCER',
          '"CITATION ISSUED! KEEP ALL RODENTS OFF THE TRIMMED GRAVEL LOOP!"',
          '#d62828'
        );
        if (this.juice) {
          this.juice.triggerHitStop(0.04);
          this.juice.addScreenShake(0.5);
          this.juice.spawnComicText('HOA VIOLATION!', '#ff4d6d');
        }
      }
    }
  }

  _updateUpdrafts(dt, squirrel) {
    const sqPos = squirrel.position;

    for (const u of this.updrafts) {
      u.boostCooldown = Math.max(0, u.boostCooldown - dt);

      // Animate pulsing wind rings
      for (const r of u.rings) {
        const p = (this.time * 0.65 + r.offset) % 1;
        r.mesh.position.y = 1.0 + p * (u.height - 2.0);
        const sc = 0.75 + p * 0.65;
        r.mesh.scale.set(sc, sc, 1);
        r.mesh.material.opacity = Math.sin(p * Math.PI) * 0.55;
      }

      // Animate rising swirling leaf ribbons
      for (const lf of u.ribbons) {
        lf.heightFrac = (lf.heightFrac + lf.speed * dt) % 1;
        const y = 1.2 + lf.heightFrac * u.height;
        const ang = this.time * 4.2 + lf.phase + lf.heightFrac * Math.PI * 4.5;
        const rad = lf.radius * (0.75 + lf.heightFrac * 0.55);
        lf.mesh.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        lf.mesh.rotation.set(ang * 0.7, ang, ang * 0.5);
      }

      // Apply thermal updraft lift to the squirrel!
      const distXZ = Math.hypot(sqPos.x - u.x, sqPos.z - u.z);
      if (distXZ < u.radius && sqPos.y < u.height + 1.5 && squirrel.state !== 'GRIND' && squirrel.state !== 'CLIMB') {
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
  }

  _updateLetters(dt, squirrel) {
    const sqPos = squirrel.position;
    const pickupRadius = 2.35 * (squirrel.getKaijuScale ? Math.min(1.6, squirrel.getKaijuScale()) : 1);
    const rSq = pickupRadius * pickupRadius;

    for (const l of this.letters) {
      if (l.collected) continue;

      l.mesh.rotation.y += 2.1 * dt;
      l.mesh.position.y = l.baseY + Math.sin(this.time * 3.0 + l.phase) * 0.28;

      if (l.mesh.position.distanceToSquared(sqPos) <= rSq) {
        l.collected = true;
        l.mesh.visible = false;
        this.letterState[l.char] = true;

        this.sound.playAcornPickup();
        this.tricks.addTrick(`LETTER "${l.char}"`, 500, true, true);
        this.hud.setNutsLetters(this.letterState);
        this.world.spawnParticles(l.mesh.position, 18, 0xffd700, 7.5, 0.55, 1.1);

        if (this.juice) {
          this.juice.addScreenShake(0.2);
          this.juice.spawnComicText(`GOT "${l.char}"!`, '#ffd700');
        }

        const chars = ['N', 'U', 'T', 'S'];
        const count = chars.filter((c) => this.letterState[c]).length;
        const display = chars.map((c) => (this.letterState[c] ? c : '_')).join('-');
        this.nutsGoal.progressText = `Spell N-U-T-S: ${display} (${count}/4)`;

        if (count >= 4 && !this.nutsGoal.done) {
          this.nutsGoal.done = true;
          this.tricks.addBonusScore(this.nutsGoal.bonus);
          this.hud.showGoalComplete(this.nutsGoal.title, this.nutsGoal.bonus);
          this.sound.playGoalFanfare();
          this.bus.emit('goal:completed', {
            id: this.nutsGoal.id,
            title: this.nutsGoal.title,
            bonus: this.nutsGoal.bonus
          });

          // Celebratory rainbow confetti burst for completing N-U-T-S!
          for (const col of CONFETTI_COLORS) {
            this.world.spawnParticles(sqPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 9, col, 10.5, 1.15, 1.15);
          }
          if (this.juice) {
            this.juice.triggerHitStop(0.04);
            this.juice.addScreenShake(0.42);
            this.juice.spawnComicText('N-U-T-S! +10,000!!', '#ffd700', 50, 28);
          }
        } else {
          this.bus.emit('goals:dirty', {});
        }
      }
    }
  }

  onReset() {
    if (this.mower) {
      this.mower.angle = 0;
      this.mower.pos.set(this.mower.orbitRadius, 0, 0);
      this.mower.root.position.copy(this.mower.pos);
      this.mower.root.rotation.y = 0;
      this.mower.hitCooldown = 0;
      this.mower.squish = 0;
      this.mower.squishVel = 0;
      this.mower.shellGroup.scale.set(1, 1, 1);
    }

    for (const u of this.updrafts) {
      u.boostCooldown = 0;
    }

    this.letterState = { N: false, U: false, T: false, S: false };
    for (const l of this.letters) {
      l.collected = false;
      l.mesh.visible = true;
      l.mesh.position.y = l.baseY;
    }

    this.nutsGoal = this._createFreshNutsGoal();
    this.hud.setNutsLetters(this.letterState);
  }

  dispose() {
    if (this.mower && this.mower.root) {
      this.scene.remove(this.mower.root);
      this.mower = null;
    }
    for (const u of this.updrafts) {
      if (u.root) this.scene.remove(u.root);
    }
    this.updrafts.length = 0;
    for (const l of this.letters) {
      this.scene.remove(l.mesh);
    }
    this.letters.length = 0;
  }
}
