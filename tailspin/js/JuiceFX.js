import * as THREE from 'three';

const JUICE_CONFIG = {
  hitStopCooldown: 0.14,
  maxShake: 0.85,
  shakeDecay: 15.0,
  comicMaxActive: 8,
  comicLifetime: 0.88,
  comicAutoCooldown: 0.45,
  speedLineCount: 44,
  speedLineStartMph: 33,
  speedLineFullSpan: 17,
  speedLineTurboMph: 42,
  maxCanvasDpr: 1.5,
  maxImpactRings: 4,
  stormCount: 260,
  stormBoxX: 60,
  stormBoxY: 34,
  stormBoxZ: 60,
  stormWindX: 18.0,
  stormWindY: -26.0,
  stormWindZ: 7.0,
  stormStreakLen: 0.042,
  waterRipplePoolSize: 40,
  waterPlumePoolSize: 18
};

const DEFAULT_COMIC_WORDS = [
  'WHOA!',
  'SCANDALOUS!',
  'NUTS!',
  'SPICY!',
  'UNHINGED!',
  'CLEAN!',
  'ACORN-Y!',
  'FERAL!',
  'STYLISH!'
];

function wrapRange(val, min, span) {
  const rel = (val - min) % span;
  return (rel < 0 ? rel + span : rel) + min;
}

export class JuiceFX {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;

    // Respect user OS reduced-motion preference automatically
    this._motionQuery = window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
    this.reducedMotion = Boolean(this._motionQuery && this._motionQuery.matches);
    this._onMotionChange = (e) => {
      this.reducedMotion = Boolean(e.matches);
    };
    if (this._motionQuery) {
      if (typeof this._motionQuery.addEventListener === 'function') {
        this._motionQuery.addEventListener('change', this._onMotionChange);
      } else if (typeof this._motionQuery.addListener === 'function') {
        this._motionQuery.addListener(this._onMotionChange);
      }
    }

    // 1. Hit-Stop (40ms freeze) & Smooth Multi-Frequency Screen-Shake
    this.hitStopTimer = 0;
    this._hitStopCooldown = 0;
    this.shakeIntensity = 0;
    this.shakeScale = 1.0;
    this._shakeSeed = Math.random() * 100;
    this.shakeOffset = new THREE.Vector3();

    // Subtle radial impact vignette flash, pre-allocated impact rings & optional special aura
    this._flashAlpha = 0;
    this._flashColor = '255, 243, 92';
    this._flashGradCache = new Map();
    this._specialAura = false;
    this._specialAuraAlpha = 0;
    this._impactRings = [];
    this._activeImpactRingCount = 0;
    for (let i = 0; i < JUICE_CONFIG.maxImpactRings; i++) {
      this._impactRings.push({ active: false, age: 0, maxAge: 0.34, rgb: '255, 243, 92', maxScale: 0.55 });
    }
    this._auraGrad = null;

    // Customizable speed-line RGB triplets
    this._speedLineRgb = ['255, 255, 255', '126, 232, 250', '255, 243, 92'];

    // 2. Pooled Floating Comic Text Layer (frame-tracked lifecycle, zero DOM allocs at steady state)
    this.comicLayer = document.getElementById('comic-layer');
    this.comicCooldown = 0;
    this.comicWords = DEFAULT_COMIC_WORDS.slice();
    this._lastComicWordIdx = -1;
    this._lastComicSide = 1;
    this._activeComics = [];
    this._comicPool = [];
    this._initComicPool();

    // 3. Radial Anime / Mirror's Edge Speed-Lines 2D Canvas (precomputed cos/sin + batched buckets!)
    this.speedCanvas = document.getElementById('speed-lines-canvas');
    this.speedCtx = this.speedCanvas ? this.speedCanvas.getContext('2d') : null;
    this._canvasW = 0;
    this._canvasH = 0;
    this._canvasDpr = 0;
    this._canvasDirty = false;

    this.speedLines = [];
    for (let i = 0; i < JUICE_CONFIG.speedLineCount; i++) {
      const angle = (i / JUICE_CONFIG.speedLineCount) * Math.PI * 2 + Math.random() * 0.12;
      this.speedLines.push({
        angle,
        cos: Math.cos(angle),
        sin: Math.sin(angle),
        len: 0.18 + Math.random() * 0.22,
        width: 1.2 + Math.random() * 2.4,
        phase: Math.random() * Math.PI * 2,
        accent: i % 3,
        band: i & 1
      });
    }
    this.resize();

    // 4. Sculpted First-Person Mirror's Edge Squirrel Paws Rig (attached to camera)
    this._fpFurMeshes = [];
    this._fpPawMeshes = [];
    this.fpRig = this._buildFirstPersonPaws();
    this.fpRig.visible = false;
    this.camera.add(this.fpRig);
    if (!this.camera.parent) {
      this.scene.add(this.camera);
    }
    this.fpPhase = 0;

    // Pre-allocated scratch vectors for zero-GC paw animation, splashes & 3D projection
    this._vPosL = new THREE.Vector3();
    this._vPosR = new THREE.Vector3();
    this._vRotL = new THREE.Vector3();
    this._vRotR = new THREE.Vector3();
    this._projScratch = new THREE.Vector3();
    this._splashPosScratch = new THREE.Vector3();

    // 5. Dramatic Storm World-Anchored Slanted Rain Streaks (1 draw call)
    this.stormActive = false;
    this._stormInit = false;
    this._prevSqPos = new THREE.Vector3();
    this._stormWindX = JUICE_CONFIG.stormWindX;
    this._stormWindY = JUICE_CONFIG.stormWindY;
    this._stormWindZ = JUICE_CONFIG.stormWindZ;
    this._stormData = null;
    this.stormGroup = this._buildStormStreaks();
    this.stormGroup.visible = false;
    this.scene.add(this.stormGroup);

    // 6. Universal Pooled Animated Water Ripple Rings & 3D Splash Crowns (zero per-frame allocs!)
    this._activeRippleCount = 0;
    this._activePlumeCount = 0;
    this._initWaterSplashPools();

    this.time = 0;
  }

  _initComicPool() {
    if (!this.comicLayer) return;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < JUICE_CONFIG.comicMaxActive; i++) {
      const el = document.createElement('div');
      el.style.display = 'none';
      frag.appendChild(el);
      this._comicPool.push(el);
    }
    this.comicLayer.appendChild(frag);
  }

  _initWaterSplashPools() {
    this._waterRippleGeo = new THREE.RingGeometry(0.4, 0.56, 24);
    this._waterRippleGeo.rotateX(-Math.PI / 2);

    // Sculpted scalloped 8-point comic splash crown with aqua-to-foam vertex color gradient (origin at y = 0)
    const crownH = 0.76;
    const plumeGeo = new THREE.CylinderGeometry(0.72, 0.22, crownH, 16, 2, true);
    plumeGeo.translate(0, crownH * 0.5, 0);
    {
      const posAttr = plumeGeo.attributes.position;
      const colArr = new Float32Array(posAttr.count * 3);
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vy = posAttr.getY(i);
        const vz = posAttr.getZ(i);
        const v = THREE.MathUtils.clamp(vy / crownH, 0, 1);
        const theta = Math.atan2(vz, vx);
        const spike = 0.5 + 0.5 * Math.cos(theta * 8);

        const flare = 1 + v * v * (0.14 + spike * 0.16);
        const rimY = v > 0.75
          ? vy * (0.68 + spike * 0.52)
          : vy * (0.88 + spike * 0.14);
        posAttr.setXYZ(i, vx * flare, rimY, vz * flare);

        // Soft aqua base -> crisp bright white sea-foam tips
        const foamMix = v * v;
        colArr[i * 3]     = 0.58 + 0.42 * foamMix;
        colArr[i * 3 + 1] = 0.92 + 0.08 * foamMix;
        colArr[i * 3 + 2] = 1.0;
      }
      posAttr.needsUpdate = true;
      plumeGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
      plumeGeo.computeVertexNormals();
    }
    this._waterPlumeGeo = plumeGeo;

    this._waterRipples = [];
    this._waterRippleCursor = 0;
    for (let i = 0; i < JUICE_CONFIG.waterRipplePoolSize; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xeefbff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this._waterRippleGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 4;
      mesh.userData.skipToon = true;
      mesh.userData.skipInkOutline = true;
      this.scene.add(mesh);

      this._waterRipples.push({
        mesh,
        mat,
        active: false,
        age: 0,
        maxAge: 0.62,
        baseScale: 1.0,
        expand: 2.6,
        peakOpacity: 0.85
      });
    }

    this._waterPlumes = [];
    this._waterPlumeCursor = 0;
    for (let i = 0; i < JUICE_CONFIG.waterPlumePoolSize; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xd8f8ff,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this._waterPlumeGeo, mat);
      // 'XZY' lets random Y spin rotate the 8 scallops around the crown's own tilted symmetry axis!
      mesh.rotation.order = 'XZY';
      mesh.visible = false;
      mesh.renderOrder = 4;
      mesh.userData.skipToon = true;
      mesh.userData.skipInkOutline = true;
      this.scene.add(mesh);

      this._waterPlumes.push({
        mesh,
        mat,
        active: false,
        age: 0,
        maxAge: 0.34,
        baseWidth: 1.0,
        peakHeight: 1.2,
        peakOpacity: 0.82
      });
    }
  }

  _buildFirstPersonPaws() {
    const group = new THREE.Group();
    const furMain = new THREE.MeshStandardMaterial({ color: 0xe06726, roughness: 0.78, flatShading: false });
    const furDark = new THREE.MeshStandardMaterial({ color: 0x2d2320, roughness: 0.55, flatShading: false });
    const pawCream = new THREE.MeshStandardMaterial({ color: 0xfff1d6, roughness: 0.82, flatShading: false });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x231612, roughness: 0.3, flatShading: false });

    const forearmGeo = new THREE.CapsuleGeometry(0.056, 0.26, 6, 12);
    const pawGeo = new THREE.SphereGeometry(0.074, 12, 10);
    const clawGeo = new THREE.ConeGeometry(0.013, 0.052, 6);

    const makeArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.34, -0.34, -0.52);

      const forearm = new THREE.Mesh(forearmGeo, furMain);
      forearm.rotation.x = Math.PI / 2;
      forearm.position.set(0, -0.02, 0.08);
      this._fpFurMeshes.push(forearm);
      pivot.add(forearm);

      const paw = new THREE.Mesh(pawGeo, pawCream);
      paw.scale.set(1.05, 0.62, 1.38);
      paw.position.set(0, 0.008, -0.11);
      this._fpPawMeshes.push(paw);
      pivot.add(paw);

      for (const cx of [-0.04, 0, 0.04]) {
        const claw = new THREE.Mesh(clawGeo, furDark);
        claw.rotation.x = -Math.PI / 2;
        claw.position.set(cx, -0.005, -0.2);
        claw.userData.hasInkOutline = true;
        pivot.add(claw);
      }

      group.add(pivot);
      return pivot;
    };

    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);

    // Glossy button nose & animated whiskers at bottom center for Squirrel Cam charm
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), noseMat);
    nose.position.set(0, -0.285, -0.37);
    nose.scale.set(1.22, 0.82, 0.85);
    nose.userData.hasInkOutline = true;
    group.add(nose);

    const whiskerGeo = new THREE.CylinderGeometry(0.003, 0.0015, 0.17, 5);
    const whiskerMat = new THREE.MeshBasicMaterial({ color: 0x261812 });
    const whiskers = [];
    for (const side of [-1, 1]) {
      for (const ang of [-0.14, 0.08]) {
        const w = new THREE.Mesh(whiskerGeo, whiskerMat);
        w.position.set(side * 0.13, -0.275 + ang * 0.1, -0.38);
        w.rotation.z = Math.PI / 2 + side * ang;
        w.userData.hasInkOutline = true;
        group.add(w);
        whiskers.push({ mesh: w, baseRotZ: Math.PI / 2 + side * ang, side });
      }
    }

    group.userData = { leftArm, rightArm, nose, whiskers };
    return group;
  }

  _buildStormStreaks() {
    const count = JUICE_CONFIG.stormCount;
    const basePos = new Float32Array(count * 3);
    const speedScale = new Float32Array(count);
    const linePos = new Float32Array(count * 6);

    const bx = JUICE_CONFIG.stormBoxX;
    const by = JUICE_CONFIG.stormBoxY;
    const bz = JUICE_CONFIG.stormBoxZ;

    for (let i = 0; i < count; i++) {
      basePos[i * 3]     = (Math.random() - 0.5) * bx;
      basePos[i * 3 + 1] = Math.random() * by;
      basePos[i * 3 + 2] = (Math.random() - 0.5) * bz;
      speedScale[i] = 0.8 + Math.random() * 0.45;
    }

    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(linePos, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);

    const mat = new THREE.LineBasicMaterial({
      color: 0xd8eeff,
      transparent: true,
      opacity: 0.48
    });

    const lines = new THREE.LineSegments(geo, mat);
    lines.frustumCulled = false;

    this._stormData = { basePos, speedScale, posAttr, linePos };
    return lines;
  }

  _getFlashGradient(rgbColor) {
    let grad = this._flashGradCache.get(rgbColor);
    if (!grad && this.speedCtx) {
      if (this._flashGradCache.size >= 12) this._flashGradCache.clear();
      const cx = this._canvasW * 0.5;
      const cy = this._canvasH * 0.5;
      const maxR = Math.hypot(cx, cy);
      grad = this.speedCtx.createRadialGradient(cx, cy, maxR * 0.48, cx, cy, maxR * 1.02);
      grad.addColorStop(0, `rgba(${rgbColor}, 0)`);
      grad.addColorStop(1, `rgba(${rgbColor}, 1)`);
      this._flashGradCache.set(rgbColor, grad);
    }
    return grad;
  }

  resize() {
    if (!this.speedCanvas || !this.speedCtx) return;
    const nextW = Math.max(1, window.innerWidth);
    const nextH = Math.max(1, window.innerHeight);
    const nextDpr = Math.min(window.devicePixelRatio || 1, JUICE_CONFIG.maxCanvasDpr);

    if (
      nextW === this._canvasW &&
      nextH === this._canvasH &&
      Math.abs(nextDpr - this._canvasDpr) < 0.001 &&
      this._auraGrad !== null
    ) {
      return;
    }

    this._canvasW = nextW;
    this._canvasH = nextH;
    this._canvasDpr = nextDpr;

    this.speedCanvas.width = Math.max(1, Math.floor(nextW * nextDpr));
    this.speedCanvas.height = Math.max(1, Math.floor(nextH * nextDpr));
    this.speedCtx.setTransform(nextDpr, 0, 0, nextDpr, 0, 0);
    this.speedCtx.lineCap = 'round';

    // Pre-cache golden Special Mode radial aura gradient & invalidate flash gradient cache
    const cx = nextW * 0.5;
    const cy = nextH * 0.5;
    const maxR = Math.hypot(cx, cy);
    const grad = this.speedCtx.createRadialGradient(cx, cy, maxR * 0.56, cx, cy, maxR * 1.04);
    grad.addColorStop(0, 'rgba(255, 215, 0, 0)');
    grad.addColorStop(1, 'rgba(255, 215, 0, 1)');
    this._auraGrad = grad;
    this._flashGradCache.clear();

    this._canvasDirty = true;
  }

  /* =========================================================================
   * PUBLIC WATER SPLASH & RIPPLE API (Universal Across All Parks!)
   * ========================================================================= */
  spawnWaterRipple(x, y, z, scale = 1.0, colorHex = 0xeefbff, delay = 0, duration = 0.62, expand = 2.6) {
    if (!this._waterRipples || this._waterRipples.length === 0) return;
    const r = this._waterRipples[this._waterRippleCursor];
    this._waterRippleCursor = (this._waterRippleCursor + 1) % this._waterRipples.length;

    if (!r.active) {
      r.active = true;
      this._activeRippleCount += 1;
    }
    r.age = -Math.max(0, delay);
    r.maxAge = Math.max(0.2, duration);
    r.baseScale = Math.max(0.25, scale);
    r.expand = expand;
    r.peakOpacity = 0.85;
    r.mat.color.setHex(colorHex);
    r.mat.opacity = 0.85;
    r.mesh.position.set(x, y, z);
    r.mesh.scale.setScalar(r.baseScale);
    r.mesh.visible = delay <= 0;
  }

  _spawnWaterPlume(x, y, z, width = 1.0, height = 1.2, colorHex = 0xd8f8ff, duration = 0.34, tiltX = 0, tiltZ = 0) {
    if (!this._waterPlumes || this._waterPlumes.length === 0) return;
    const p = this._waterPlumes[this._waterPlumeCursor];
    this._waterPlumeCursor = (this._waterPlumeCursor + 1) % this._waterPlumes.length;

    if (!p.active) {
      p.active = true;
      this._activePlumeCount += 1;
    }
    p.age = 0;
    p.maxAge = Math.max(0.18, duration);
    p.baseWidth = Math.max(0.28, width);
    p.peakHeight = Math.max(0.32, height);
    p.peakOpacity = 0.84;
    p.mat.color.setHex(colorHex);
    p.mat.opacity = 0.84;
    p.mesh.position.set(x, y, z);
    p.mesh.rotation.set(tiltX, Math.random() * Math.PI * 2, tiltZ);
    p.mesh.scale.set(p.baseWidth * 0.65, 0.15, p.baseWidth * 0.65);
    p.mesh.visible = true;
  }

  /**
   * Spawn a directional V-wake stride splash & backward rooster-tail spray when running through water.
   * Zero per-frame allocations!
   */
  spawnWaterWake(world, pos, vel, surfaceY, intensity = 0.5, side = 1, waterInfo = null) {
    if (!pos) return;
    const power = THREE.MathUtils.clamp(Number(intensity) || 0.45, 0.2, 1.35);
    const aquaHex = (waterInfo && waterInfo.color) || 0x38e8ff;
    const foamHex = (waterInfo && waterInfo.foamColor) || 0xeefbff;
    const surfY = (Number.isFinite(surfaceY) ? surfaceY : pos.y) + 0.055;

    const vx = vel ? vel.x : 0;
    const vz = vel ? vel.z : 0;
    const horiz = Math.hypot(vx, vz);
    const fx = horiz > 0.1 ? vx / horiz : 0;
    const fz = horiz > 0.1 ? vz / horiz : 1;
    const rx = -fz;
    const rz = fx;

    const pawX = pos.x - fx * 0.12 + rx * side * 0.18;
    const pawZ = pos.z - fz * 0.12 + rz * side * 0.18;

    // 1. Primary expanding foam ripple at the planted paw
    this.spawnWaterRipple(
      pawX,
      surfY,
      pawZ,
      0.34 + power * 0.34,
      foamHex,
      0,
      0.44 + power * 0.22,
      2.1 + power * 1.35
    );

    // 2. Trailing opposite-flank aqua wake ring forming a crisp V-wake chevron at sprint speed
    if (power >= 0.46) {
      this.spawnWaterRipple(
        pos.x - fx * 0.34 - rx * side * 0.24,
        surfY + 0.006,
        pos.z - fz * 0.34 - rz * side * 0.24,
        0.28 + power * 0.28,
        aquaHex,
        0.04,
        0.48 + power * 0.2,
        2.35 + power * 1.25
      );
    }

    // 3. Backward-tilted scalloped rooster-tail splash crown kicking up behind the heels
    if (power >= 0.36) {
      const tiltMag = Math.min(0.46, 0.16 + power * 0.28);
      this._spawnWaterPlume(
        pawX - fx * 0.14,
        surfY - 0.02,
        pawZ - fz * 0.14,
        0.34 + power * 0.45,
        0.34 + power * 0.68,
        power >= 0.68 ? foamHex : aquaHex,
        0.2 + power * 0.1,
        -fz * tiltMag,
        fx * tiltMag
      );
    }

    // 4. V-wake sea-foam & aqua spray droplets kicking outward behind the squirrel
    if (world && typeof world.spawnParticles === 'function') {
      const sprayCount = Math.max(1, Math.round(1 + power * 3));
      this._splashPosScratch.set(
        pawX - fx * 0.2 + rx * side * 0.12,
        surfY + 0.08,
        pawZ - fz * 0.2 + rz * side * 0.12
      );
      world.spawnParticles(this._splashPosScratch, sprayCount, foamHex, 2.5 + power * 3.4, 0.26 + power * 0.16, 0.46 + power * 0.26);
      world.spawnParticles(this._splashPosScratch, Math.max(1, sprayCount - 1), aquaHex, 2.2 + power * 3.0, 0.24 + power * 0.14, 0.42 + power * 0.24);
    }
  }

  /**
   * Spawn a layered stylized water splash (expanding concentric ripples + flaring 3D crown + arcing droplets).
   * Works universally with any world implementing `spawnParticles()`.
   */
  spawnWaterSplash(world, pos, surfaceY, intensity = 0.55, waterInfo = null) {
    if (!pos) return;
    const power = THREE.MathUtils.clamp(Number(intensity) || 0.5, 0.2, 1.6);
    const aquaHex = (waterInfo && waterInfo.color) || 0x38e8ff;
    const foamHex = (waterInfo && waterInfo.foamColor) || 0xeefbff;
    const surfY = (Number.isFinite(surfaceY) ? surfaceY : pos.y) + 0.055;

    // 1. Expanding surface ripple ring(s)
    this.spawnWaterRipple(
      pos.x,
      surfY,
      pos.z,
      0.55 + power * 0.55,
      foamHex,
      0,
      0.48 + power * 0.26,
      2.2 + power * 1.4
    );

    if (power >= 0.72) {
      // Secondary concentric aqua ripple for splashdowns, jumps & high-speed wakes
      this.spawnWaterRipple(
        pos.x,
        surfY + 0.01,
        pos.z,
        0.45 + power * 0.4,
        aquaHex,
        0.07,
        0.58 + power * 0.28,
        2.9 + power * 1.5
      );
    }

    // 2. Stylized 3D flaring water crown on medium-to-heavy splashes & sprints
    if (power >= 0.48) {
      this._spawnWaterPlume(
        pos.x,
        surfY - 0.02,
        pos.z,
        0.55 + power * 0.72,
        0.52 + power * 1.05,
        power >= 0.85 ? foamHex : aquaHex,
        0.26 + power * 0.14
      );
    }

    // 3. Arcing white sea-foam & bright aqua water droplets via the world's instanced particle pool
    if (world && typeof world.spawnParticles === 'function') {
      this._splashPosScratch.set(pos.x, surfY + 0.1, pos.z);
      const foamCount = Math.max(2, Math.round(3 + power * 6));
      const aquaCount = Math.max(2, Math.round(2 + power * 5));
      world.spawnParticles(this._splashPosScratch, foamCount, foamHex, 3.2 + power * 4.2, 0.34 + power * 0.2, 0.58 + power * 0.34);
      world.spawnParticles(this._splashPosScratch, aquaCount, aquaHex, 2.8 + power * 3.8, 0.3 + power * 0.18, 0.52 + power * 0.3);
    }
  }

  /* =========================================================================
   * PUBLIC CONFIGURATION & EXTENSIBILITY API
   * ========================================================================= */
  setReducedMotion(flag) {
    this.reducedMotion = Boolean(flag);
  }

  setShakeScale(mult = 1.0) {
    const n = Number(mult);
    if (Number.isFinite(n)) {
      this.shakeScale = THREE.MathUtils.clamp(n, 0, 1.5);
    }
  }

  setStormMode(active) {
    this.stormActive = Boolean(active);
    this.stormGroup.visible = this.stormActive;
    if (this.stormActive) this._stormInit = false;
  }

  setStormConfig(opts = {}) {
    if (Number.isFinite(opts.windX)) this._stormWindX = opts.windX;
    if (Number.isFinite(opts.windY)) this._stormWindY = opts.windY;
    if (Number.isFinite(opts.windZ)) this._stormWindZ = opts.windZ;
    if (this.stormGroup && this.stormGroup.material) {
      if (opts.color !== undefined) this.stormGroup.material.color.set(opts.color);
      if (Number.isFinite(opts.opacity)) this.stormGroup.material.opacity = THREE.MathUtils.clamp(opts.opacity, 0, 1);
    }
  }

  setSpecialAura(active) {
    this._specialAura = Boolean(active);
  }

  setFirstPersonVisible(visible) {
    this.fpRig.visible = Boolean(visible);
  }

  setPawPalette(mainHex, creamHex = null) {
    if (mainHex !== undefined && mainHex !== null) {
      for (let i = 0; i < this._fpFurMeshes.length; i++) {
        const m = this._fpFurMeshes[i].material;
        if (m && m.color) m.color.set(mainHex);
      }
    }
    if (creamHex !== undefined && creamHex !== null) {
      for (let i = 0; i < this._fpPawMeshes.length; i++) {
        const m = this._fpPawMeshes[i].material;
        if (m && m.color) m.color.set(creamHex);
      }
    }
  }

  setSpeedLineColors(primaryRgb = '255, 255, 255', accentARgb = '126, 232, 250', accentBRgb = '255, 243, 92') {
    this._speedLineRgb[0] = String(primaryRgb);
    this._speedLineRgb[1] = String(accentARgb);
    this._speedLineRgb[2] = String(accentBRgb);
  }

  registerComicWords(words) {
    if (!Array.isArray(words)) return;
    for (let i = 0; i < words.length; i++) {
      const w = String(words[i] || '').trim();
      if (w && this.comicWords.indexOf(w) === -1) {
        this.comicWords.push(w);
      }
    }
  }

  triggerImpactFlash(rgbColor = '255, 243, 92', intensity = 0.24) {
    if (this.reducedMotion) return;
    this._flashColor = rgbColor;
    this._flashAlpha = Math.min(0.38, Math.max(this._flashAlpha, intensity));
  }

  triggerImpactRing(rgbColor = '255, 243, 92', maxRadiusScale = 0.55) {
    if (this.reducedMotion || this._activeImpactRingCount >= JUICE_CONFIG.maxImpactRings) return;
    for (let i = 0; i < this._impactRings.length; i++) {
      const slot = this._impactRings[i];
      if (!slot.active) {
        slot.active = true;
        slot.age = 0;
        slot.maxAge = 0.34;
        slot.rgb = rgbColor;
        slot.maxScale = maxRadiusScale;
        this._activeImpactRingCount += 1;
        return;
      }
    }
  }

  triggerHitStop(duration = 0.04) {
    if (this._hitStopCooldown > 0) return;
    const clamped = Math.max(0, Math.min(0.12, Number(duration) || 0.04));
    this.hitStopTimer = Math.max(this.hitStopTimer, clamped);
    this._hitStopCooldown = clamped + JUICE_CONFIG.hitStopCooldown;
    this.triggerImpactFlash('255, 243, 92', 0.18);
    this.triggerImpactRing('255, 243, 92', 0.48);
  }

  addScreenShake(amount = 0.25) {
    const raw = Math.max(0, Number(amount) || 0);
    const scaled = (this.reducedMotion ? raw * 0.25 : raw) * this.shakeScale;
    this.shakeIntensity = Math.min(JUICE_CONFIG.maxShake, Math.max(this.shakeIntensity, scaled));
    if (raw >= 0.42) {
      this.triggerImpactFlash('255, 77, 109', 0.24);
      this.triggerImpactRing('255, 77, 109', 0.62);
    }
  }

  clearTransientFX() {
    this.hitStopTimer = 0;
    this._hitStopCooldown = 0;
    this.shakeIntensity = 0;
    this.shakeOffset.set(0, 0, 0);
    this._flashAlpha = 0;
    this._specialAura = false;
    this._specialAuraAlpha = 0;
    this._stormInit = false;

    for (let i = 0; i < this._impactRings.length; i++) {
      this._impactRings[i].active = false;
    }
    this._activeImpactRingCount = 0;

    if (this._waterRipples) {
      for (let i = 0; i < this._waterRipples.length; i++) {
        this._waterRipples[i].active = false;
        this._waterRipples[i].mesh.visible = false;
      }
    }
    this._activeRippleCount = 0;

    if (this._waterPlumes) {
      for (let i = 0; i < this._waterPlumes.length; i++) {
        this._waterPlumes[i].active = false;
        this._waterPlumes[i].mesh.visible = false;
      }
    }
    this._activePlumeCount = 0;

    while (this._activeComics.length > 0) {
      const item = this._activeComics.pop();
      item.el.className = '';
      item.el.style.display = 'none';
      item.el.style.transform = '';
      this._comicPool.push(item.el);
    }
    if (this.speedCtx && this._canvasDirty) {
      this.speedCtx.clearRect(0, 0, this._canvasW, this._canvasH);
      this._canvasDirty = false;
    }
  }

  spawnComicText(text = null, color = '#fff35c', xPct = null, yPct = null) {
    if (!this.comicLayer) return;
    if (this.comicCooldown > 0 && !text) return;
    if (!text) this.comicCooldown = JUICE_CONFIG.comicAutoCooldown;

    let el = this._comicPool.pop();
    let recycledActive = false;
    if (!el) {
      // Recycle oldest active comic element cleanly when pool is full
      const oldest = this._activeComics.shift();
      el = oldest ? oldest.el : document.createElement('div');
      recycledActive = Boolean(oldest);
      if (!el.parentNode) this.comicLayer.appendChild(el);
    }

    let label = text;
    if (!label) {
      let idx = Math.floor(Math.random() * this.comicWords.length);
      if (this.comicWords.length > 1 && idx === this._lastComicWordIdx) {
        idx = (idx + 1) % this.comicWords.length;
      }
      this._lastComicWordIdx = idx;
      label = this.comicWords[idx];
    }

    let px = xPct;
    let py = yPct;
    if (px === null) {
      this._lastComicSide = -this._lastComicSide;
      px = 50 + this._lastComicSide * (8 + Math.random() * 12);
    }
    if (py === null) {
      py = 31 + Math.random() * 18;
    }

    // Only force reflow when restarting an animation on an already-visible recycled node
    if (recycledActive) el.className = '';
    el.style.display = 'block';
    el.textContent = label;
    el.style.color = color;
    el.style.left = `${px.toFixed(1)}%`;
    el.style.top = `${py.toFixed(1)}%`;
    el.style.transform = this.reducedMotion ? 'translate(-50%, -50%) scale(1)' : '';
    el.style.setProperty('--rot', `${((Math.random() - 0.5) * 18).toFixed(1)}deg`);
    if (recycledActive && !this.reducedMotion) void el.offsetWidth;
    el.className = 'comic-pop';

    this._activeComics.push({
      el,
      age: 0,
      maxAge: JUICE_CONFIG.comicLifetime
    });
  }

  /**
   * Project a 3D world position onto screen coordinates and spawn a comic callout there.
   */
  spawnWorldComicText(worldPos, text, color = '#fff35c') {
    if (!worldPos || !this.camera) return;
    this._projScratch.copy(worldPos).project(this.camera);
    // Ignore points behind the camera or clipped past the near/far planes
    if (this._projScratch.z > 1.0 || this._projScratch.z < -1.0) {
      this.spawnComicText(text, color);
      return;
    }
    const xPct = THREE.MathUtils.clamp((this._projScratch.x * 0.5 + 0.5) * 100, 14, 86);
    const yPct = THREE.MathUtils.clamp((-this._projScratch.y * 0.5 + 0.5) * 100, 18, 76);
    this.spawnComicText(text, color, xPct, yPct);
  }

  consumeHitStop(rawDt) {
    if (this._hitStopCooldown > 0) {
      this._hitStopCooldown = Math.max(0, this._hitStopCooldown - rawDt);
    }
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      return true;
    }
    return false;
  }

  updateFirstPersonPaws(dt, state, speed, balance) {
    if (!this.fpRig.visible) return;
    const { leftArm, rightArm, nose, whiskers } = this.fpRig.userData;
    const smooth = Math.min(1, dt * 14);

    if (state === 'GLIDE') {
      this._vPosL.set(-0.46, -0.22, -0.48);
      this._vPosR.set(0.46, -0.22, -0.48);
      this._vRotL.set(0.15, 0.25, 0.65);
      this._vRotR.set(0.15, -0.25, -0.65);
    } else if (state === 'GRIND' || state === 'MANUAL') {
      const tilt = balance * 0.14;
      this._vPosL.set(-0.44, -0.26 - tilt, -0.5);
      this._vPosR.set(0.44, -0.26 + tilt, -0.5);
      this._vRotL.set(0.1, 0.15, 0.45);
      this._vRotR.set(0.1, -0.15, -0.45);
    } else if (state === 'CLIMB') {
      this.fpPhase += dt * (8 + speed * 1.4);
      const s = Math.sin(this.fpPhase);
      this._vPosL.set(-0.28, -0.24 + s * 0.14, -0.46 - Math.max(0, s) * 0.08);
      this._vPosR.set(0.28, -0.24 - s * 0.14, -0.46 - Math.max(0, -s) * 0.08);
      this._vRotL.set(0.55, 0, 0.12);
      this._vRotR.set(0.55, 0, -0.12);
    } else if (state === 'WALLRUN') {
      this.fpPhase += dt * 18;
      const pump = Math.sin(this.fpPhase);
      this._vPosL.set(-0.36, -0.29 + pump * 0.11, -0.47 - pump * 0.09);
      this._vPosR.set(0.36, -0.29 - pump * 0.11, -0.47 + pump * 0.09);
      this._vRotL.set(-0.1 + pump * 0.32, 0.14, 0.26);
      this._vRotR.set(-0.1 - pump * 0.32, -0.14, -0.26);
    } else if (state === 'SCURRY' || state === 'SPRINT') {
      const pace = state === 'SPRINT' ? 18 : 13;
      this.fpPhase += dt * pace;
      const pump = Math.sin(this.fpPhase);
      const lift = state === 'SPRINT' ? 0.12 : 0.075;
      this._vPosL.set(-0.32, -0.32 + pump * lift, -0.48 - pump * 0.09);
      this._vPosR.set(0.32, -0.32 - pump * lift, -0.48 + pump * 0.09);
      this._vRotL.set(-0.15 + pump * 0.35, 0.08, 0.1);
      this._vRotR.set(-0.15 - pump * 0.35, -0.08, -0.1);
    } else if (state === 'AIRBORNE') {
      this.fpPhase += dt * 6.5;
      const flutter = Math.sin(this.fpPhase) * 0.035;
      this._vPosL.set(-0.36, -0.28 + flutter, -0.52);
      this._vPosR.set(0.36, -0.28 - flutter, -0.52);
      this._vRotL.set(0.28, 0.12, 0.28);
      this._vRotR.set(0.28, -0.12, -0.28);
    } else if (state === 'RAGDOLL') {
      this.fpPhase += dt * 24;
      const flail = Math.sin(this.fpPhase);
      this._vPosL.set(-0.34 + flail * 0.09, -0.24 + Math.cos(this.fpPhase) * 0.12, -0.46);
      this._vPosR.set(0.34 - flail * 0.09, -0.24 - Math.cos(this.fpPhase) * 0.12, -0.46);
      this._vRotL.set(flail * 0.8, 0.2, 0.65);
      this._vRotR.set(-flail * 0.8, -0.2, -0.65);
    } else {
      this.fpPhase += dt * 3.0;
      const b = Math.sin(this.fpPhase) * 0.015;
      this._vPosL.set(-0.34, -0.36 + b, -0.52);
      this._vPosR.set(0.34, -0.36 + b, -0.52);
      this._vRotL.set(0, 0, 0.1);
      this._vRotR.set(0, 0, -0.1);
    }

    leftArm.position.lerp(this._vPosL, smooth);
    rightArm.position.lerp(this._vPosR, smooth);

    leftArm.rotation.x += (this._vRotL.x - leftArm.rotation.x) * smooth;
    leftArm.rotation.y += (this._vRotL.y - leftArm.rotation.y) * smooth;
    leftArm.rotation.z += (this._vRotL.z - leftArm.rotation.z) * smooth;

    rightArm.rotation.x += (this._vRotR.x - rightArm.rotation.x) * smooth;
    rightArm.rotation.y += (this._vRotR.y - rightArm.rotation.y) * smooth;
    rightArm.rotation.z += (this._vRotR.z - rightArm.rotation.z) * smooth;

    // Lively squirrel button-nose sniff & whisker twitches scaled with airflow speed
    if (nose) {
      const sniff = Math.pow(Math.max(0, Math.sin(this.time * 4.2)), 8) * 0.008;
      nose.position.y = -0.285 + sniff;
    }
    if (whiskers) {
      const twitchFreq = 10 + Math.min(24, speed * 1.1);
      const twitchAmp = 0.04 + Math.min(0.11, speed * 0.005);
      for (let i = 0; i < whiskers.length; i++) {
        const w = whiskers[i];
        w.mesh.rotation.z = w.baseRotZ + Math.sin(this.time * twitchFreq + i * 1.7) * twitchAmp * w.side;
      }
    }
  }

  _updateComics(dt) {
    for (let i = this._activeComics.length - 1; i >= 0; i--) {
      const item = this._activeComics[i];
      item.age += dt;
      if (item.age >= item.maxAge) {
        item.el.className = '';
        item.el.style.display = 'none';
        item.el.style.transform = '';
        this._comicPool.push(item.el);
        this._activeComics.splice(i, 1);
      }
    }
  }

  _updateWaterSplashes(dt) {
    if (this._activeRippleCount > 0 && this._waterRipples) {
      const ripples = this._waterRipples;
      for (let i = 0; i < ripples.length; i++) {
        const r = ripples[i];
        if (!r.active) continue;
        r.age += dt;
        if (r.age < 0) {
          r.mesh.visible = false;
          continue;
        }
        if (r.age >= r.maxAge) {
          r.active = false;
          r.mesh.visible = false;
          this._activeRippleCount = Math.max(0, this._activeRippleCount - 1);
          continue;
        }
        r.mesh.visible = true;
        const t = r.age / r.maxAge;
        const ease = 1 - (1 - t) * (1 - t);
        const sc = r.baseScale * (1 + ease * r.expand);
        r.mesh.scale.setScalar(sc);
        r.mat.opacity = (1 - t) * (1 - t * 0.4) * r.peakOpacity;
      }
    }

    if (this._activePlumeCount > 0 && this._waterPlumes) {
      const plumes = this._waterPlumes;
      for (let i = 0; i < plumes.length; i++) {
        const p = plumes[i];
        if (!p.active) continue;
        p.age += dt;
        if (p.age >= p.maxAge) {
          p.active = false;
          p.mesh.visible = false;
          this._activePlumeCount = Math.max(0, this._activePlumeCount - 1);
          continue;
        }
        const t = p.age / p.maxAge;
        const rise = Math.sin(t * Math.PI);
        const flare = p.baseWidth * (0.65 + t * 1.15);
        const h = Math.max(0.08, p.peakHeight * rise);
        p.mesh.scale.set(flare, h, flare);
        p.mat.opacity = (1 - t) * p.peakOpacity;
      }
    }
  }

  _updateStormStreaks(dt, sqPos) {
    if (!this.stormActive || !this._stormData) return;

    const { basePos, speedScale, posAttr, linePos } = this._stormData;
    const bx = JUICE_CONFIG.stormBoxX;
    const by = JUICE_CONFIG.stormBoxY;
    const bz = JUICE_CONFIG.stormBoxZ;
    const halfX = bx * 0.5;
    const halfZ = bz * 0.5;

    // Track squirrel's full elevation (including sunken Creek Ravine, Skate Bowl & Rhine Gorge!)
    const baseAnchorY = sqPos.y - 8;
    let shiftX = 0;
    let shiftY = 0;
    let shiftZ = 0;

    if (this._stormInit) {
      shiftX = sqPos.x - this._prevSqPos.x;
      shiftY = baseAnchorY - this._prevSqPos.y;
      shiftZ = sqPos.z - this._prevSqPos.z;
    } else {
      this._stormInit = true;
    }
    this._prevSqPos.set(sqPos.x, baseAnchorY, sqPos.z);

    const wx = this._stormWindX;
    const wy = this._stormWindY;
    const wz = this._stormWindZ;
    const tailLen = JUICE_CONFIG.stormStreakLen;
    const count = speedScale.length;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const i6 = i * 6;
      const sp = speedScale[i];

      const x = wrapRange(basePos[i3] + wx * sp * dt - shiftX, -halfX, bx);
      const y = wrapRange(basePos[i3 + 1] + wy * sp * dt - shiftY, 0, by);
      const z = wrapRange(basePos[i3 + 2] + wz * sp * dt - shiftZ, -halfZ, bz);

      basePos[i3] = x;
      basePos[i3 + 1] = y;
      basePos[i3 + 2] = z;

      linePos[i6]     = x;
      linePos[i6 + 1] = y;
      linePos[i6 + 2] = z;
      linePos[i6 + 3] = x - wx * tailLen * sp;
      linePos[i6 + 4] = y - wy * tailLen * sp;
      linePos[i6 + 5] = z - wz * tailLen * sp;
    }

    posAttr.needsUpdate = true;
    this.stormGroup.position.set(sqPos.x, baseAnchorY, sqPos.z);
  }

  update(dt, sqPos, speedMph) {
    this.time += dt;
    this.comicCooldown = Math.max(0, this.comicCooldown - dt);

    // 1. Update pooled comic text pop lifetimes
    if (this._activeComics.length > 0) {
      this._updateComics(dt);
    }

    // 2. Update pooled water ripples & 3D splash crowns (O(1) skip when none active)
    if (this._activeRippleCount > 0 || this._activePlumeCount > 0) {
      this._updateWaterSplashes(dt);
    }

    // 3. Smooth frame-rate-independent screen shake
    if (this.shakeIntensity > 0.002) {
      const t = this.time * 54 + this._shakeSeed;
      const mag = this.shakeIntensity * 0.55;
      this.shakeOffset.set(
        (Math.sin(t) * 0.65 + Math.cos(t * 2.13) * 0.35) * mag,
        (Math.cos(t * 1.17) * 0.65 + Math.sin(t * 2.41) * 0.35) * mag,
        Math.sin(t * 1.63) * mag * 0.45
      );
      this.shakeIntensity *= Math.exp(-JUICE_CONFIG.shakeDecay * dt);
    } else {
      this.shakeIntensity = 0;
      this.shakeOffset.set(0, 0, 0);
    }

    // 4. Decay radial impact vignette flash, pooled impact rings & special aura
    if (this._flashAlpha > 0.004) {
      this._flashAlpha *= Math.exp(-11.5 * dt);
    } else {
      this._flashAlpha = 0;
    }

    const auraTarget = (this._specialAura && !this.reducedMotion) ? 0.18 : 0;
    this._specialAuraAlpha += (auraTarget - this._specialAuraAlpha) * Math.min(1, dt * 6);
    if (this._specialAuraAlpha < 0.003 && auraTarget === 0) this._specialAuraAlpha = 0;

    if (this._activeImpactRingCount > 0) {
      for (let i = 0; i < this._impactRings.length; i++) {
        const r = this._impactRings[i];
        if (!r.active) continue;
        r.age += dt;
        if (r.age >= r.maxAge) {
          r.active = false;
          this._activeImpactRingCount = Math.max(0, this._activeImpactRingCount - 1);
        }
      }
    }

    // 5. Draw 2D speed lines, impact rings & flashes (skips entirely when idle!)
    const safeSpeed = Number.isFinite(speedMph) ? speedMph : 0;
    this._drawOverlayCanvas(safeSpeed);

    // 6. Update world-anchored storm rain streaks
    if (this.stormActive && sqPos) {
      this._updateStormStreaks(dt, sqPos);
    }
  }

  _drawOverlayCanvas(speedMph) {
    const ctx = this.speedCtx;
    if (!ctx) return;

    const rawIntensity = THREE.MathUtils.clamp(
      (speedMph - JUICE_CONFIG.speedLineStartMph) / JUICE_CONFIG.speedLineFullSpan,
      0,
      1
    );
    const intensity = this.reducedMotion ? rawIntensity * 0.35 : rawIntensity;
    const hasFlash = this._flashAlpha > 0.004;
    const hasAura = this._specialAuraAlpha > 0.004;
    const hasRings = this._activeImpactRingCount > 0;

    if (intensity <= 0.02 && !hasFlash && !hasAura && !hasRings) {
      if (this._canvasDirty) {
        ctx.clearRect(0, 0, this._canvasW, this._canvasH);
        this._canvasDirty = false;
      }
      return;
    }

    const w = this._canvasW;
    const h = this._canvasH;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.hypot(cx, cy);

    ctx.clearRect(0, 0, w, h);
    this._canvasDirty = true;

    // Warm golden pulse around edges when Special Mode is active (pre-cached gradient)
    if (hasAura && this._auraGrad) {
      const pulse = 0.75 + 0.25 * Math.sin(this.time * 7.5);
      ctx.globalAlpha = this._specialAuraAlpha * pulse;
      ctx.fillStyle = this._auraGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    // Subtle radial corner flash on heavy impacts / hit-stops (pre-cached gradient!)
    if (hasFlash) {
      const flashGrad = this._getFlashGradient(this._flashColor);
      if (flashGrad) {
        ctx.globalAlpha = this._flashAlpha;
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1;
      }
    }

    // Expanding comic impact shock-rings
    if (hasRings) {
      for (let i = 0; i < this._impactRings.length; i++) {
        const ring = this._impactRings[i];
        if (!ring.active) continue;
        const p = ring.age / ring.maxAge;
        const ease = 1 - (1 - p) * (1 - p);
        const rad = maxR * (0.08 + ease * ring.maxScale);
        const alpha = (1 - p) * 0.42;

        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${ring.rgb}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, (1 - p) * 6.5);
        ctx.stroke();
      }
    }

    // Batched radial anime / Mirror's Edge speed lines above 33 MPH (max 6 stroke calls instead of 44!)
    if (intensity > 0.02) {
      const useAccents = speedMph > JUICE_CONFIG.speedLineTurboMph + 1.5;
      const accentCount = useAccents ? 3 : 1;
      const pal = this._speedLineRgb;
      const outerR = maxR * 1.04;
      const lines = this.speedLines;

      for (let a = 0; a < accentCount; a++) {
        const rgb = pal[a];
        for (let b = 0; b < 2; b++) {
          const bandPulse = 0.62 + 0.38 * Math.sin(this.time * 24 + b * 2.6 + a * 1.1);
          const alpha = (intensity * 0.44 * bandPulse).toFixed(3);
          ctx.beginPath();
          ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
          ctx.lineWidth = (b === 0 ? 1.7 : 2.6) * (0.7 + intensity * 0.68);

          for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (line.band !== b) continue;
            if (useAccents && line.accent !== a) continue;

            const pulse = 0.55 + 0.45 * Math.sin(this.time * 28 + line.phase);
            const innerR = maxR * (1.0 - line.len * intensity * (0.75 + 0.5 * pulse));
            ctx.moveTo(cx + line.cos * innerR, cy + line.sin * innerR);
            ctx.lineTo(cx + line.cos * outerR, cy + line.sin * outerR);
          }
          ctx.stroke();
        }
      }
    }
  }

  dispose() {
    if (this._motionQuery) {
      if (typeof this._motionQuery.removeEventListener === 'function') {
        this._motionQuery.removeEventListener('change', this._onMotionChange);
      } else if (typeof this._motionQuery.removeListener === 'function') {
        this._motionQuery.removeListener(this._onMotionChange);
      }
    }

    for (let i = 0; i < this._activeComics.length; i++) {
      const el = this._activeComics[i].el;
      if (el && el.parentNode) el.parentNode.removeChild(el);
    }
    this._activeComics.length = 0;

    for (let i = 0; i < this._comicPool.length; i++) {
      const el = this._comicPool[i];
      if (el && el.parentNode) el.parentNode.removeChild(el);
    }
    this._comicPool.length = 0;
    this._impactRings.length = 0;
    this._activeImpactRingCount = 0;
    this._flashGradCache.clear();
    this._auraGrad = null;
    this._fpFurMeshes.length = 0;
    this._fpPawMeshes.length = 0;

    if (this._waterRipples) {
      for (let i = 0; i < this._waterRipples.length; i++) {
        if (this.scene) this.scene.remove(this._waterRipples[i].mesh);
        this._waterRipples[i].mat.dispose();
      }
      this._waterRipples.length = 0;
    }
    this._activeRippleCount = 0;

    if (this._waterRippleGeo) {
      this._waterRippleGeo.dispose();
      this._waterRippleGeo = null;
    }
    if (this._waterPlumes) {
      for (let i = 0; i < this._waterPlumes.length; i++) {
        if (this.scene) this.scene.remove(this._waterPlumes[i].mesh);
        this._waterPlumes[i].mat.dispose();
      }
      this._waterPlumes.length = 0;
    }
    this._activePlumeCount = 0;

    if (this._waterPlumeGeo) {
      this._waterPlumeGeo.dispose();
      this._waterPlumeGeo = null;
    }

    if (this.speedCtx) {
      this.speedCtx.clearRect(0, 0, this._canvasW, this._canvasH);
    }

    if (this.fpRig) {
      if (this.camera) this.camera.remove(this.fpRig);
      const geos = new Set();
      const mats = new Set();
      this.fpRig.traverse((child) => {
        if (child.userData && child.userData.isInkOutline) return;
        if (child.geometry) geos.add(child.geometry);
        if (child.material) {
          const list = Array.isArray(child.material) ? child.material : [child.material];
          for (let j = 0; j < list.length; j++) {
            const m = list[j];
            if (m && !(m.userData && m.userData.sharedStyleAsset)) mats.add(m);
          }
        }
      });
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    }

    if (this.stormGroup) {
      if (this.scene) this.scene.remove(this.stormGroup);
      if (this.stormGroup.geometry) this.stormGroup.geometry.dispose();
      if (this.stormGroup.material) this.stormGroup.material.dispose();
    }
    this._stormData = null;
  }
}
