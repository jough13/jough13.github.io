import * as THREE from 'three';

export class JuiceFX {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;

    // 1. Hit-Stop (40ms freeze) & Micro Screen-Shake
    this.hitStopTimer = 0;
    this.shakeIntensity = 0;
    this.shakeOffset = new THREE.Vector3();

    // 2. Floating Comic Text Layer
    this.comicLayer = document.getElementById('comic-layer');
    this.comicCooldown = 0;
    this.comicWords = ['WHOA!', 'SCANDALOUS!', 'NUTS!', 'SPICY!', 'UNHINGED!', 'CLEAN!', 'ACORN-Y!'];

    // 3. Radial Anime / Mirror's Edge Speed-Lines 2D Canvas
    this.speedCanvas = document.getElementById('speed-lines-canvas');
    this.speedCtx = this.speedCanvas.getContext('2d');
    this.speedLines = [];
    for (let i = 0; i < 42; i++) {
      this.speedLines.push({
        angle: (i / 42) * Math.PI * 2 + Math.random() * 0.12,
        len: 0.18 + Math.random() * 0.22,
        width: 1.2 + Math.random() * 2.4,
        phase: Math.random() * Math.PI * 2
      });
    }
    this.resize();

    // 4. First-Person Mirror's Edge Squirrel Paws Rig (attached directly to camera!)
    this.fpRig = this._buildFirstPersonPaws();
    this.fpRig.visible = false;
    this.camera.add(this.fpRig);
    this.scene.add(this.camera);
    this.fpPhase = 0;

    // 5. Dramatic Storm Drifting Wind / Rain Streak Particles
    this.stormActive = false;
    this.stormGroup = this._buildStormStreaks();
    this.stormGroup.visible = false;
    this.scene.add(this.stormGroup);
    this.time = 0;
  }

  _buildFirstPersonPaws() {
    const group = new THREE.Group();
    const furMain = new THREE.MeshStandardMaterial({ color: 0xd96428, roughness: 0.82, flatShading: true });
    const furDark = new THREE.MeshStandardMaterial({ color: 0xa84318, roughness: 0.85, flatShading: true });
    const pawCream = new THREE.MeshStandardMaterial({ color: 0xfff1d6, roughness: 0.85, flatShading: true });

    const makeArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.34, -0.34, -0.52);

      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.34), furMain);
      forearm.position.set(0, -0.02, 0.08);
      pivot.add(forearm);

      const paw = new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), pawCream);
      paw.scale.set(1.1, 0.65, 1.35);
      paw.position.set(0, 0.01, -0.11);
      pivot.add(paw);

      // Cute tiny claws
      for (const cx of [-0.045, 0, 0.045]) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.055, 4), furDark);
        claw.rotation.x = -Math.PI / 2;
        claw.position.set(cx, 0.0, -0.2);
        pivot.add(claw);
      }

      group.add(pivot);
      return pivot;
    };

    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);

    // Subtle tiny nose tip & whiskers at very bottom center for unmistakable Squirrel Cam charm!
    const whiskerMat = new THREE.MeshBasicMaterial({ color: 0x261812 });
    for (const side of [-1, 1]) {
      for (const ang of [-0.14, 0.08]) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.006, 0.006), whiskerMat);
        w.position.set(side * 0.14, -0.27 + ang * 0.1, -0.38);
        w.rotation.z = side * ang;
        group.add(w);
      }
    }

    group.userData = { leftArm, rightArm };
    return group;
  }

  _buildStormStreaks() {
    const count = 260;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3]     = (Math.random() - 0.5) * 60;
      positions[i * 3 + 1] = Math.random() * 34;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 60;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xd8eeff,
      size: 0.24,
      transparent: true,
      opacity: 0.65
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  }

  resize() {
    this.speedCanvas.width = window.innerWidth;
    this.speedCanvas.height = window.innerHeight;
  }

  setStormMode(active) {
    this.stormActive = active;
    this.stormGroup.visible = active;
  }

  setFirstPersonVisible(visible) {
    this.fpRig.visible = visible;
  }

  triggerHitStop(duration = 0.04) {
    this.hitStopTimer = Math.max(this.hitStopTimer, duration);
  }

  addScreenShake(amount = 0.25) {
    this.shakeIntensity = Math.min(0.85, Math.max(this.shakeIntensity, amount));
  }

  spawnComicText(text = null, color = '#fff35c', xPct = null, yPct = null) {
    if (this.comicCooldown > 0 && !text) return;
    if (!text) this.comicCooldown = 0.45;

    const el = document.createElement('div');
    el.className = 'comic-pop';
    el.textContent = text || this.comicWords[Math.floor(Math.random() * this.comicWords.length)];
    el.style.color = color;
    const px = xPct !== null ? xPct : (34 + Math.random() * 32);
    const py = yPct !== null ? yPct : (32 + Math.random() * 20);
    el.style.left = `${px}%`;
    el.style.top = `${py}%`;
    el.style.setProperty('--rot', `${(Math.random() - 0.5) * 20}deg`);
    this.comicLayer.appendChild(el);

    setTimeout(() => el.remove(), 880);
  }

  consumeHitStop(rawDt) {
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      return true;
    }
    return false;
  }

  updateFirstPersonPaws(dt, state, speed, balance) {
    if (!this.fpRig.visible) return;
    const { leftArm, rightArm } = this.fpRig.userData;

    if (state === 'GLIDE') {
      // Paws stretched wide out to the sides!
      leftArm.position.lerp(new THREE.Vector3(-0.46, -0.22, -0.48), Math.min(1, dt * 12));
      rightArm.position.lerp(new THREE.Vector3(0.46, -0.22, -0.48), Math.min(1, dt * 12));
      leftArm.rotation.set(0.15, 0.25, 0.65);
      rightArm.rotation.set(0.15, -0.25, -0.65);
    } else if (state === 'GRIND' || state === 'MANUAL') {
      const tilt = balance * 0.14;
      leftArm.position.lerp(new THREE.Vector3(-0.44, -0.26 - tilt, -0.5), Math.min(1, dt * 12));
      rightArm.position.lerp(new THREE.Vector3(0.44, -0.26 + tilt, -0.5), Math.min(1, dt * 12));
      leftArm.rotation.set(0.1, 0.15, 0.45);
      rightArm.rotation.set(0.1, -0.15, -0.45);
    } else if (state === 'CLIMB') {
      // Rapid alternating bark-climbing paw scramble!
      this.fpPhase += dt * (8 + speed * 1.4);
      const s = Math.sin(this.fpPhase);
      leftArm.position.set(-0.28, -0.24 + s * 0.14, -0.46 - Math.max(0, s) * 0.08);
      rightArm.position.set(0.28, -0.24 - s * 0.14, -0.46 - Math.max(0, -s) * 0.08);
      leftArm.rotation.set(0.55, 0, 0.12);
      rightArm.rotation.set(0.55, 0, -0.12);
    } else if (state === 'SCURRY' || state === 'SPRINT' || state === 'WALLRUN') {
      // Pumping little paws at the bottom of the screen!
      const pace = state === 'SPRINT' || state === 'WALLRUN' ? 18 : 13;
      this.fpPhase += dt * pace;
      const pump = Math.sin(this.fpPhase);
      const lift = state === 'SPRINT' ? 0.12 : 0.075;
      leftArm.position.set(-0.32, -0.32 + pump * lift, -0.48 - pump * 0.09);
      rightArm.position.set(0.32, -0.32 - pump * lift, -0.48 + pump * 0.09);
      leftArm.rotation.set(-0.15 + pump * 0.35, 0.08, 0.1);
      rightArm.rotation.set(-0.15 - pump * 0.35, -0.08, -0.1);
    } else {
      // Gentle breathing bob
      this.fpPhase += dt * 3.0;
      const b = Math.sin(this.fpPhase) * 0.015;
      leftArm.position.lerp(new THREE.Vector3(-0.34, -0.36 + b, -0.52), Math.min(1, dt * 10));
      rightArm.position.lerp(new THREE.Vector3(0.34, -0.36 + b, -0.52), Math.min(1, dt * 10));
      leftArm.rotation.set(0, 0, 0.1);
      rightArm.rotation.set(0, 0, -0.1);
    }
  }

  update(dt, sqPos, speedMph) {
    this.time += dt;
    this.comicCooldown = Math.max(0, this.comicCooldown - dt);

    // Decay micro screen-shake
    if (this.shakeIntensity > 0.002) {
      this.shakeOffset.set(
        (Math.random() - 0.5) * this.shakeIntensity,
        (Math.random() - 0.5) * this.shakeIntensity,
        (Math.random() - 0.5) * this.shakeIntensity * 0.5
      );
      this.shakeIntensity *= Math.exp(-16 * dt);
    } else {
      this.shakeIntensity = 0;
      this.shakeOffset.set(0, 0, 0);
    }

    // Update radial anime / Mirror's Edge speed lines when exceeding high speed (> 33 mph)
    this._drawSpeedLines(speedMph);

    // Update storm drifting wind particles around the squirrel
    if (this.stormActive) {
      const posAttr = this.stormGroup.geometry.attributes.position;
      const arr = posAttr.array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += 22.0 * dt;
        arr[i + 1] -= 15.0 * dt;
        arr[i + 2] += 8.0 * dt;
        if (arr[i] > 30) arr[i] -= 60;
        if (arr[i + 1] < 0) arr[i + 1] += 34;
        if (arr[i + 2] > 30) arr[i + 2] -= 60;
      }
      posAttr.needsUpdate = true;
      this.stormGroup.position.set(sqPos.x, Math.max(0, sqPos.y - 6), sqPos.z);
    }
  }

  _drawSpeedLines(speedMph) {
    const ctx = this.speedCtx;
    const w = this.speedCanvas.width;
    const h = this.speedCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const intensity = THREE.MathUtils.clamp((speedMph - 33) / 17, 0, 1);
    if (intensity <= 0.02) return;

    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.hypot(cx, cy);

    ctx.save();
    for (const line of this.speedLines) {
      const pulse = 0.55 + 0.45 * Math.sin(this.time * 28 + line.phase);
      const outerR = maxR * 1.04;
      const innerR = maxR * (1.0 - line.len * intensity * (0.75 + 0.5 * pulse));

      const cos = Math.cos(line.angle);
      const sin = Math.sin(line.angle);

      ctx.beginPath();
      ctx.moveTo(cx + cos * innerR, cy + sin * innerR);
      ctx.lineTo(cx + cos * outerR, cy + sin * outerR);
      ctx.strokeStyle = `rgba(255, 255, 255, ${(intensity * 0.48 * pulse).toFixed(3)})`;
      ctx.lineWidth = line.width * (0.7 + intensity * 0.7);
      ctx.stroke();
    }
    ctx.restore();
  }
}
