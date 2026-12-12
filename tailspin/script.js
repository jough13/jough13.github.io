import * as THREE from 'three';

/* =========================================================================
 * PROCEDURAL SYNTH AUDIO HELPER (Zero external files)
 * ========================================================================= */
class SoundSynth {
  constructor() {
    this.ctx = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  playJump(pitch = 1.0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(560 * pitch, now + 0.12);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playTrick(pitch = 1.0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(880 * pitch, now + 0.09);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playGrindSnap() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.07);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playBank() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  playFraudJackpot() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 880, 1174.66, 1760];
    notes.forEach((freq, i) => {
      const t = now + i * 0.06;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  playBail() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.26);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  playBounce() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.36);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playChatter() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.062;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const base = 950 + (i % 2) * 320 + Math.random() * 140;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.025);
      osc.frequency.exponentialRampToValueAtTime(base * 0.7, t + 0.055);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.058);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    }
  }

  playBonk(intensity = 1.0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const vol = Math.min(0.2, 0.06 + intensity * 0.08);
    osc.frequency.setValueAtTime(140 + Math.random() * 60, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.11);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }
}

/* =========================================================================
 * CLASS 1: HUD (Telemetry + Curved Balance Gauge + Tony Hawk Combo Ticker)
 * ========================================================================= */
class HUD {
  constructor() {
    this.stateBadge = document.getElementById('state-badge');
    this.stateDot = document.getElementById('state-dot');
    this.stateText = document.getElementById('state-text');
    this.speedValue = document.getElementById('speed-value');
    this.speedBarFill = document.getElementById('speed-bar-fill');
    this.wallrunWrap = document.getElementById('wallrun-bar-wrap');
    this.wallrunBar = document.getElementById('wallrun-bar');
    this.chatterPop = document.getElementById('chatter-pop');
    this.reticle = document.getElementById('reticle');
    this.startOverlay = document.getElementById('start-overlay');
    this.totalScoreEl = document.getElementById('total-score');

    // Phase 2: Balance Gauge & Combo Ticker elements
    this.balanceWrap = document.getElementById('balance-wrap');
    this.balanceNeedle = document.getElementById('balance-needle');
    this.comboTicker = document.getElementById('combo-ticker');
    this.comboBaseEl = document.getElementById('combo-base');
    this.comboMultEl = document.getElementById('combo-mult');
    this.comboTotalEl = document.getElementById('combo-total');
    this.comboChainEl = document.getElementById('combo-chain');
    this.linkBarWrap = document.getElementById('link-bar-wrap');
    this.linkBar = document.getElementById('link-bar');
    this.comboFlash = document.getElementById('combo-flash');
    this.dramaBanner = document.getElementById('drama-banner');
    this.dramaTitle = document.getElementById('drama-title');
    this.dramaSub = document.getElementById('drama-sub');

    this.displaySpeed = 0;
    this.displayTotalScore = 0;
    this.chatterTimer = 0;
    this.flashTimer = 0;
    this.dramaTimer = 0;
    this.pulseTimer = 0;

    this.chatterPhrases = [
      'CHKK-CHKK!!',
      'SKREEE!!',
      'MY ACORNS!!',
      'KRR-KRR-KRR!!',
      'CHAOS MODE!!'
    ];

    this.stateStyles = {
      IDLE:     { label: 'IDLE',           color: '#9ad1d4' },
      SCURRY:   { label: 'SCURRY',         color: '#48e5c2' },
      SPRINT:   { label: 'TURBO SPRINT',   color: '#ffba42' },
      AIRBORNE: { label: 'AIRBORNE',       color: '#7ee8fa' },
      GLIDE:    { label: 'FLYING GLIDE',   color: '#a8ff78' },
      CLIMB:    { label: 'TREE CLIMB',     color: '#f7b267' },
      WALLRUN:  { label: 'WALL-RUN',       color: '#ff6b4a' },
      GRIND:    { label: 'RAIL GRIND',     color: '#fff35c' },
      MANUAL:   { label: 'NOSE-MANUAL',    color: '#c77dff' },
      RAGDOLL:  { label: 'RAGDOLL CHAOS',  color: '#ff4d8d' }
    };
  }

  setPointerLocked(locked) {
    this.startOverlay.classList.toggle('hidden', locked);
    this.reticle.classList.toggle('visible', locked);
  }

  triggerChatterPop() {
    const phrase = this.chatterPhrases[Math.floor(Math.random() * this.chatterPhrases.length)];
    this.chatterPop.textContent = phrase;
    this.chatterPop.classList.add('active');
    this.chatterTimer = 0.65;
  }

  pulseCombo() {
    this.comboTicker.classList.add('pulse');
    this.pulseTimer = 0.14;
  }

  showBankFlash(points) {
    this.comboFlash.className = 'bank';
    this.comboFlash.textContent = `BANKED +${points.toLocaleString()}!`;
    this.flashTimer = 1.15;
  }

  showBailFlash(reason = 'BAIL!') {
    this.comboFlash.className = 'bail';
    this.comboFlash.textContent = reason;
    this.flashTimer = 1.05;
  }

  showInsuranceFraud(bonus, quip) {
    this.dramaTitle.textContent = 'INSURANCE FRAUD!';
    this.dramaSub.textContent = `+${bonus.toLocaleString()} PTS — "${quip}"`;
    this.dramaBanner.classList.add('active');
    this.dramaTimer = 2.2;
  }

  update(dt, state, speedMph, wallRunRatio, balanceInfo, trickState) {
    // Smooth speed readout
    this.displaySpeed += (speedMph - this.displaySpeed) * Math.min(1, dt * 14);
    this.speedValue.textContent = String(Math.round(this.displaySpeed));
    this.speedBarFill.style.width = `${Math.min(100, (this.displaySpeed / 48) * 100).toFixed(1)}%`;

    // Smooth total score roll-up
    this.displayTotalScore += (trickState.totalScore - this.displayTotalScore) * Math.min(1, dt * 10);
    this.totalScoreEl.textContent = Math.round(this.displayTotalScore).toLocaleString();

    // Movement state badge
    const style = this.stateStyles[state] || this.stateStyles.IDLE;
    this.stateText.textContent = style.label;
    this.stateBadge.style.borderColor = style.color;
    this.stateDot.style.background = style.color;
    this.stateDot.style.boxShadow = `0 0 12px ${style.color}`;

    // Wall-run meter
    if (state === 'WALLRUN') {
      this.wallrunWrap.classList.add('visible');
      this.wallrunBar.style.transform = `scaleX(${Math.max(0, Math.min(1, wallRunRatio))})`;
    } else {
      this.wallrunWrap.classList.remove('visible');
    }

    // Curved Tony Hawk Balance Gauge (quadratic Bezier evaluation along M 22 60 Q 110 8 198 60)
    if (balanceInfo.active) {
      this.balanceWrap.classList.add('visible');
      const u = THREE.MathUtils.clamp((balanceInfo.value + 1) * 0.5, 0, 1);
      const inv = 1 - u;
      const x = inv * inv * 22 + 2 * inv * u * 110 + u * u * 198;
      const y = inv * inv * 60 + 2 * inv * u * 8 + u * u * 60;
      // Tangent angle of curve for realistic needle tilt
      const dx = 2 * inv * (110 - 22) + 2 * u * (198 - 110);
      const dy = 2 * inv * (8 - 60) + 2 * u * (60 - 8);
      const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      this.balanceNeedle.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${deg.toFixed(1)})`);
    } else {
      this.balanceWrap.classList.remove('visible');
    }

    // Tony Hawk Combo Ticker
    if (trickState.active) {
      this.comboTicker.classList.add('visible');
      const baseInt = Math.floor(trickState.basePoints);
      const pending = baseInt * trickState.multiplier;
      this.comboBaseEl.textContent = baseInt.toLocaleString();
      this.comboMultEl.textContent = String(trickState.multiplier);
      this.comboTotalEl.textContent = `= ${pending.toLocaleString()} PTS`;

      // Show last 5 tricks cleanly chained with " + "
      const tailChain = trickState.chain.slice(-5);
      const prefix = trickState.chain.length > 5 ? '... + ' : '';
      this.comboChainEl.textContent = prefix + tailChain.join(' + ');

      if (trickState.graceRatio > 0 && trickState.graceRatio < 1) {
        this.linkBarWrap.classList.add('visible');
        this.linkBar.style.transform = `scaleX(${trickState.graceRatio.toFixed(3)})`;
      } else {
        this.linkBarWrap.classList.remove('visible');
      }
    } else {
      this.comboTicker.classList.remove('visible');
      this.linkBarWrap.classList.remove('visible');
    }

    // Timers
    if (this.pulseTimer > 0) {
      this.pulseTimer -= dt;
      if (this.pulseTimer <= 0) this.comboTicker.classList.remove('pulse');
    }
    if (this.chatterTimer > 0) {
      this.chatterTimer -= dt;
      if (this.chatterTimer <= 0) this.chatterPop.classList.remove('active');
    }
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) this.comboFlash.className = '';
    }
    if (this.dramaTimer > 0) {
      this.dramaTimer -= dt;
      if (this.dramaTimer <= 0) this.dramaBanner.classList.remove('active');
    }
  }
}

/* =========================================================================
 * CLASS 2: TRICKENGINE (Airborne Tricks, Combos, Scurry Link & Drama Bail)
 * ========================================================================= */
class TrickEngine {
  constructor(sound, hud) {
    this.sound = sound;
    this.hud = hud;

    this.totalScore = 0;
    this.active = false;
    this.basePoints = 0;
    this.multiplier = 0;
    this.chain = [];
    this.lastTrickName = '';

    // 1.5s Scurry Link grace window on landing
    this.graceWindow = 1.5;
    this.graceTimer = 0;

    // Active airborne trick animation state
    this.activeTrick = null; // { name, type, elapsed, duration }
    this.trickCooldown = 0;

    // Drama Bail ("INSURANCE FRAUD") tracking
    this.dramaEligible = false;
    this.dramaPendingPoints = 0;
    this.dramaTimer = 0;
    this.fraudQuips = [
      'MY SPINE!!',
      'CALL MY LAWYER!!',
      'SLIP & FALL EXPERT!!',
      'THAT TREE JUMPED OUT!!',
      'WORKERS COMP SECURED!!'
    ];
  }

  addTrick(name, points, allowRepeatMultiplier = false) {
    if (!this.active) {
      this.active = true;
      this.basePoints = 0;
      this.multiplier = 0;
      this.chain = [];
      this.lastTrickName = '';
    }

    this.graceTimer = this.graceWindow;
    this.basePoints += points;

    if (allowRepeatMultiplier || name !== this.lastTrickName) {
      this.multiplier += 1;
      this.chain.push(name);
      this.lastTrickName = name;
      this.hud.pulseCombo();
    }
  }

  addContinuousPoints(pts) {
    if (!this.active) return;
    this.basePoints += pts;
    this.graceTimer = this.graceWindow;
  }

  triggerAirTrick(type) {
    if (this.trickCooldown > 0) return false;

    const defs = {
      TAILWHIP:   { name: 'TAIL-WHIP 360',   points: 350, duration: 0.42, pitch: 1.15 },
      ACORNTUCK:  { name: 'ACORN TUCK GRAB', points: 300, duration: 0.40, pitch: 0.95 },
      FRONTFLIP:  { name: 'FRONTFLIP',       points: 450, duration: 0.46, pitch: 1.05 },
      BARRELROLL: { name: 'BARREL ROLL',     points: 400, duration: 0.42, pitch: 1.25 }
    };

    const def = defs[type];
    if (!def) return false;

    this.activeTrick = {
      type,
      name: def.name,
      elapsed: 0,
      duration: def.duration
    };
    this.trickCooldown = 0.28;
    this.addTrick(def.name, def.points, true);
    this.sound.playTrick(def.pitch);
    return true;
  }

  onIntentionalRagdoll() {
    if (this.active && this.basePoints > 0) {
      // Stash lost combo for a potential Insurance Fraud payout!
      this.dramaPendingPoints = Math.floor(this.basePoints) * Math.max(1, this.multiplier);
      this.dramaEligible = true;
      this.dramaTimer = 4.0;
      this._clearCombo();
    }
  }

  onRagdollImpact(targetType) {
    // Slamming a tree or fence after intentional mid-combo Ragdoll -> INSURANCE FRAUD!
    if (this.dramaEligible && (targetType === 'tree' || targetType === 'fence')) {
      const bonus = Math.round(this.dramaPendingPoints * 1.25) + 500;
      this.totalScore += bonus;
      this.dramaEligible = false;
      this.dramaPendingPoints = 0;
      const quip = this.fraudQuips[Math.floor(Math.random() * this.fraudQuips.length)];
      this.hud.showInsuranceFraud(bonus, quip);
      this.sound.playFraudJackpot();
      return true;
    }
    return false;
  }

  bailCombo(reason = 'BAIL!') {
    if (this.active) {
      this._clearCombo();
      this.hud.showBailFlash(reason);
      this.sound.playBail();
    }
    this.dramaEligible = false;
    this.activeTrick = null;
  }

  bankCombo() {
    if (!this.active) return;
    const payout = Math.floor(this.basePoints) * Math.max(1, this.multiplier);
    if (payout > 0) {
      this.totalScore += payout;
      this.hud.showBankFlash(payout);
      this.sound.playBank();
    }
    this._clearCombo();
  }

  _clearCombo() {
    this.active = false;
    this.basePoints = 0;
    this.multiplier = 0;
    this.chain = [];
    this.lastTrickName = '';
    this.graceTimer = 0;
  }

  update(dt, state, grounded) {
    this.trickCooldown = Math.max(0, this.trickCooldown - dt);

    // Advance airborne trick spin animation
    if (this.activeTrick) {
      this.activeTrick.elapsed += dt;
      if (this.activeTrick.elapsed >= this.activeTrick.duration || grounded) {
        this.activeTrick = null;
      }
    }

    // Drama bail window countdown
    if (this.dramaEligible) {
      this.dramaTimer -= dt;
      if (this.dramaTimer <= 0 || state !== 'RAGDOLL') {
        if (this.dramaEligible && state !== 'RAGDOLL') {
          this.hud.showBailFlash('COMBO DROPPED!');
        }
        this.dramaEligible = false;
        this.dramaPendingPoints = 0;
      }
    }

    if (!this.active) return;

    // Keep combo alive indefinitely during active stunts & Nose-Manuals
    const isStuntState =
      !grounded ||
      state === 'GRIND' ||
      state === 'WALLRUN' ||
      state === 'CLIMB' ||
      state === 'MANUAL';

    if (isStuntState) {
      this.graceTimer = this.graceWindow;
    } else if (state !== 'RAGDOLL') {
      // 1.5s Scurry Link grace window on ground
      this.graceTimer -= dt;
      if (this.graceTimer <= 0) {
        this.bankCombo();
      }
    }
  }

  getHudState() {
    return {
      totalScore: this.totalScore,
      active: this.active,
      basePoints: this.basePoints,
      multiplier: Math.max(1, this.multiplier),
      chain: this.chain,
      graceRatio: this.active ? THREE.MathUtils.clamp(this.graceTimer / this.graceWindow, 0, 1) : 0
    };
  }
}

/* =========================================================================
 * CLASS 3: SPLINENETWORK (CatmullRom Curves, TubeGeometry, Runner's Vision)
 * ========================================================================= */
class SplineNetwork {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.splines = []; // { id, name, type, curve, length, radius, samples, mesh, material, center }
    this.poles = [];   // Utility pole trunk colliders

    this._buildOakBranches();
    this._buildPowerlines();
    this._buildFenceRails();
  }

  _addSpline(name, type, controlPoints, radius, color, tubularSegments = 48) {
    const curve = new THREE.CatmullRomCurve3(controlPoints, false, 'catmullrom', 0.45);
    const length = curve.getLength();

    const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, 7, false);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: type === 'powerline' ? 0.5 : 0.88,
      metalness: type === 'powerline' ? 0.25 : 0.02,
      flatShading: true,
      emissive: new THREE.Color(0xff5a00),
      emissiveIntensity: 0
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    // Pre-sample curve for fast magnetic snap queries
    const sampleCount = Math.max(40, Math.round(length * 2.5));
    const samples = [];
    const center = new THREE.Vector3();
    for (let i = 0; i <= sampleCount; i++) {
      const t = i / sampleCount;
      const pos = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      samples.push({ t, pos, tan });
      center.add(pos);
    }
    center.divideScalar(samples.length);

    this.splines.push({
      id: this.splines.length,
      name,
      type,
      curve,
      length,
      radius,
      samples,
      mesh,
      material: mat,
      center
    });
  }

  _buildOakBranches() {
    // Thick overhanging oak branches connecting the 5 tall trees into a canopy highway!
    const t = this.world.trees;
    const links = [
      [0, 1, 0.80, -1.6],
      [1, 2, 0.78, -1.5],
      [2, 4, 0.76, -1.4],
      [4, 3, 0.78, -1.7],
      [3, 0, 0.82, -1.5],
      [0, 2, 0.74, -2.4] // Swooping central plaza cross-branch!
    ];

    for (const [idxA, idxB, heightFrac, droop] of links) {
      const a = t[idxA];
      const b = t[idxB];
      const yA = a.height * heightFrac;
      const yB = b.height * heightFrac;

      const p0 = new THREE.Vector3(a.x, yA, a.z);
      const p3 = new THREE.Vector3(b.x, yB, b.z);
      const dir = p3.clone().sub(p0);
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();

      const p1 = p0.clone().lerp(p3, 0.33).addScaledVector(perp, 1.4);
      p1.y += droop * 0.75;

      const p2 = p0.clone().lerp(p3, 0.67).addScaledVector(perp, -1.1);
      p2.y += droop;

      this._addSpline('OAK BRANCH GRIND', 'branch', [p0, p1, p2, p3], 0.32, 0x70462a, 54);
    }
  }

  _buildPowerlines() {
    // Wooden utility poles placed near ramps, fences, and umbrellas for mid-air powerline grinds
    const poleCoords = [
      { x: -15, z: -4,  h: 9.8 },
      { x:  12, z: -10, h: 10.4 },
      { x:  16, z:  13, h: 9.6 },
      { x: -12, z:  14, h: 10.2 }
    ];

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.92, flatShading: true });
    const insMat = new THREE.MeshStandardMaterial({ color: 0x9be7ff, roughness: 0.35, flatShading: true });

    const anchors = [];

    for (const p of poleCoords) {
      const group = new THREE.Group();
      group.position.set(p.x, 0, p.z);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, p.h, 7), poleMat);
      post.position.y = p.h * 0.5;
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);

      const crossarm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 0.2), poleMat);
      crossarm.position.y = p.h - 0.5;
      crossarm.castShadow = true;
      group.add(crossarm);

      for (const ix of [-0.85, 0.85]) {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 6), insMat);
        ins.position.set(ix, p.h - 0.3, 0);
        group.add(ins);
      }

      this.scene.add(group);
      this.poles.push({ x: p.x, z: p.z, radius: 0.26, height: p.h });
      anchors.push(new THREE.Vector3(p.x, p.h - 0.32, p.z));
    }

    // String sagging powerlines in a loop + diagonal across the center!
    const wirePairs = [
      [0, 1, 2.3],
      [1, 2, 2.5],
      [2, 3, 2.4],
      [3, 0, 2.2],
      [0, 2, 3.0]
    ];

    for (const [iA, iB, sag] of wirePairs) {
      const a = anchors[iA];
      const b = anchors[iB];
      const mid1 = a.clone().lerp(b, 0.33);
      mid1.y -= sag * 0.85;
      const mid2 = a.clone().lerp(b, 0.67);
      mid2.y -= sag * 0.85;
      const center = a.clone().lerp(b, 0.5);
      center.y -= sag;

      this._addSpline('POWERLINE GRIND', 'powerline', [a, mid1, center, mid2, b], 0.085, 0x262c34, 48);
    }
  }

  _buildFenceRails() {
    // Grindable splines matched directly to the top rail of every wooden wall-run fence
    for (const f of this.world.fences) {
      const topY = f.height + 0.18;
      const start = new THREE.Vector3(
        f.x - f.tangentPosZ.x * (f.halfZ - 0.15),
        topY,
        f.z - f.tangentPosZ.z * (f.halfZ - 0.15)
      );
      const mid = new THREE.Vector3(f.x, topY, f.z);
      const end = new THREE.Vector3(
        f.x + f.tangentPosZ.x * (f.halfZ - 0.15),
        topY,
        f.z + f.tangentPosZ.z * (f.halfZ - 0.15)
      );

      this._addSpline('FENCE RAIL GRIND', 'rail', [start, mid, end], 0.13, 0xa86b34, 24);
    }
  }

  findNearestPoint(pos, maxDist = 2.0, excludeId = -1) {
    let best = null;
    let bestDistSq = maxDist * maxDist;

    for (const spline of this.splines) {
      if (spline.id === excludeId) continue;
      for (const s of spline.samples) {
        const dSq = pos.distanceToSquared(s.pos);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = {
            spline,
            t: s.t,
            point: s.pos,
            tangent: s.tan,
            dist: Math.sqrt(dSq)
          };
        }
      }
    }
    return best;
  }

  updateRunnersVision(dt, squirrelPos, speed, activeState) {
    // Mirror's Edge Runner's Vision: bright orange emissive glow on parkour interactables at high speed!
    const highSpeedFactor = THREE.MathUtils.clamp((speed - 10.0) / 7.5, 0, 1);
    const stuntBoost = (activeState === 'GRIND' || activeState === 'WALLRUN' || activeState === 'GLIDE') ? 0.85 : 0;
    const visionStrength = Math.max(highSpeedFactor, stuntBoost);
    const range = 27.0;
    const smooth = Math.min(1, dt * 8.0);

    // 1. Glow grindable splines
    for (const s of this.splines) {
      let minDist = Infinity;
      for (let i = 0; i < s.samples.length; i += 4) {
        const d = squirrelPos.distanceTo(s.samples[i].pos);
        if (d < minDist) minDist = d;
      }
      const proximity = THREE.MathUtils.clamp(1 - minDist / range, 0, 1);
      const targetGlow = visionStrength * proximity * 1.15;
      s.material.emissiveIntensity += (targetGlow - s.material.emissiveIntensity) * smooth;
    }

    // 2. Glow vaultable / wall-run fences
    for (const f of this.world.fences) {
      const d = Math.hypot(squirrelPos.x - f.x, squirrelPos.z - f.z);
      const proximity = THREE.MathUtils.clamp(1 - (d - f.halfZ) / range, 0, 1);
      const targetGlow = visionStrength * proximity * 1.05;
      if (f.visionMat) {
        f.visionMat.emissiveIntensity += (targetGlow - f.visionMat.emissiveIntensity) * smooth;
      }
    }

    // 3. Glow bouncy patio umbrellas
    for (const u of this.world.umbrellas) {
      const d = Math.hypot(squirrelPos.x - u.x, squirrelPos.z - u.z);
      const proximity = THREE.MathUtils.clamp(1 - d / range, 0, 1);
      const targetGlow = visionStrength * proximity * 0.95;
      for (const m of u.visionMats) {
        m.emissiveIntensity += (targetGlow - m.emissiveIntensity) * smooth;
      }
    }
  }
}

/* =========================================================================
 * CLASS 4: TESTWORLD (Sunlit Parkour Yard + Procedural Colliders & VFX)
 * ========================================================================= */
class TestWorld {
  constructor(scene) {
    this.scene = scene;
    this.parkRadius = 56;

    this.trees = [];
    this.fences = [];
    this.ramps = [];
    this.umbrellas = [];
    this.boxes = [];

    this.particles = [];
    this.shockwaves = [];
    this.particleGeo = new THREE.DodecahedronGeometry(0.13, 0);

    this._buildEnvironment();
    this._buildTrees();
    this._buildWallRunFences();
    this._buildRamps();
    this._buildUmbrellas();
    this._buildParkProps();
  }

  _mat(color, roughness = 0.85, metalness = 0.02, emissiveColor = null) {
    const opts = { color, roughness, metalness, flatShading: true };
    if (emissiveColor !== null) {
      opts.emissive = new THREE.Color(emissiveColor);
      opts.emissiveIntensity = 0;
    }
    return new THREE.MeshStandardMaterial(opts);
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x78ceff);
    this.scene.fog = new THREE.FogExp2(0x9bdcff, 0.005);

    const groundGeo = new THREE.CircleGeometry(this.parkRadius + 14, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(groundGeo, this._mat(0x63c74d, 0.92));
    ground.receiveShadow = true;
    this.scene.add(ground);

    const patchMat1 = this._mat(0x74d658, 0.94);
    const patchMat2 = this._mat(0xdcb97a, 0.95);

    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.8, 0.05, 16), patchMat2);
    plaza.position.y = 0.01;
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    const ringPath = new THREE.Mesh(new THREE.RingGeometry(21, 24.5, 32), patchMat2);
    ringPath.rotation.x = -Math.PI / 2;
    ringPath.position.y = 0.02;
    ringPath.receiveShadow = true;
    this.scene.add(ringPath);

    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const dist = 14 + (i % 3) * 11;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.04, 7), patchMat1);
      p.position.set(Math.cos(ang) * dist, 0.015, Math.sin(ang) * dist);
      p.receiveShadow = true;
      this.scene.add(p);
    }

    const curbSegments = 36;
    const curbMat = this._mat(0xc8c3b8, 0.9);
    const bushMatA = this._mat(0x3a9d3f, 0.9);
    const bushMatB = this._mat(0x4eb849, 0.9);

    for (let i = 0; i < curbSegments; i++) {
      const a = (i / curbSegments) * Math.PI * 2;
      const cx = Math.cos(a) * this.parkRadius;
      const cz = Math.sin(a) * this.parkRadius;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1.3, 1.2), curbMat);
      wall.position.set(cx, 0.65, cz);
      wall.rotation.y = -a + Math.PI / 2;
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.scene.add(wall);

      const bush = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.2 + (i % 3) * 0.7, 0),
        i % 2 === 0 ? bushMatA : bushMatB
      );
      bush.position.set(Math.cos(a) * (this.parkRadius + 2.8), 1.6, Math.sin(a) * (this.parkRadius + 2.8));
      bush.scale.set(1.2, 0.85, 1.2);
      bush.castShadow = true;
      this.scene.add(bush);
    }

    this.clouds = [];
    const cloudMat = this._mat(0xffffff, 1.0);
    for (let i = 0; i < 10; i++) {
      const group = new THREE.Group();
      const puffCount = 3 + (i % 3);
      for (let j = 0; j < puffCount; j++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(2.8 + (j === 1 ? 1.2 : 0), 0), cloudMat);
        puff.position.set((j - 1) * 2.5, (j % 2) * 0.8, (j % 2) * 0.9);
        puff.scale.set(1.2, 0.72, 1.0);
        group.add(puff);
      }
      group.position.set(
        (Math.random() - 0.5) * 110,
        34 + Math.random() * 14,
        (Math.random() - 0.5) * 110
      );
      this.scene.add(group);
      this.clouds.push({ mesh: group, speed: 0.6 + Math.random() * 0.7 });
    }
  }

  _buildTrees() {
    const treeConfigs = [
      { x: -12, z: -14, radius: 1.05, height: 15.5, canopyRadius: 5.2, leafColor: 0x3eb84c },
      { x:  14, z: -16, radius: 1.15, height: 18.0, canopyRadius: 5.8, leafColor: 0x4fd153 },
      { x:  22, z:   8, radius: 1.00, height: 14.5, canopyRadius: 4.9, leafColor: 0x35a849 },
      { x: -20, z:  12, radius: 1.20, height: 19.5, canopyRadius: 6.0, leafColor: 0x57cc47 },
      { x:   0, z:  24, radius: 1.10, height: 16.5, canopyRadius: 5.4, leafColor: 0x3dbf58 }
    ];

    const barkMat = this._mat(0x7c5032, 0.95);
    const rootMat = this._mat(0x694228, 0.95);

    for (const cfg of treeConfigs) {
      const group = new THREE.Group();
      group.position.set(cfg.x, 0, cfg.z);

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(cfg.radius * 0.88, cfg.radius * 1.12, cfg.height, 9),
        barkMat
      );
      trunk.position.y = cfg.height * 0.5;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      group.add(trunk);

      for (let r = 0; r < 5; r++) {
        const ang = (r / 5) * Math.PI * 2;
        const root = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6, 5), rootMat);
        root.position.set(Math.cos(ang) * cfg.radius * 0.95, 0.45, Math.sin(ang) * cfg.radius * 0.95);
        root.rotation.z = -Math.cos(ang) * 0.65;
        root.rotation.x = Math.sin(ang) * 0.65;
        root.castShadow = true;
        group.add(root);
      }

      const leafMatA = this._mat(cfg.leafColor, 0.86);
      const leafMatB = this._mat(new THREE.Color(cfg.leafColor).offsetHSL(0.02, 0.04, 0.08), 0.86);

      const lowerCanopy = new THREE.Mesh(new THREE.DodecahedronGeometry(cfg.canopyRadius, 1), leafMatA);
      lowerCanopy.position.y = cfg.height - 0.6;
      lowerCanopy.scale.set(1.05, 0.52, 1.05);
      lowerCanopy.castShadow = true;
      lowerCanopy.receiveShadow = true;
      group.add(lowerCanopy);

      const upperCanopy = new THREE.Mesh(new THREE.DodecahedronGeometry(cfg.canopyRadius * 0.76, 1), leafMatB);
      upperCanopy.position.y = cfg.height + 1.6;
      upperCanopy.scale.set(1.0, 0.55, 1.0);
      upperCanopy.castShadow = true;
      upperCanopy.receiveShadow = true;
      group.add(upperCanopy);

      const canopyTopY = cfg.height + cfg.canopyRadius * 0.76 * 0.55 + 1.3;

      this.scene.add(group);
      this.trees.push({
        x: cfg.x,
        z: cfg.z,
        radius: cfg.radius,
        height: cfg.height,
        canopyY: canopyTopY,
        canopyRadius: cfg.canopyRadius * 0.82
      });
    }
  }

  _buildWallRunFences() {
    const fenceConfigs = [
      { x:  0,   z: -9,  length: 15, height: 3.6, thickness: 0.45, yaw: 0.08 },
      { x:  13,  z:  0,  length: 14, height: 3.6, thickness: 0.45, yaw: Math.PI * 0.46 },
      { x: -13,  z:  1,  length: 15, height: 3.6, thickness: 0.45, yaw: -Math.PI * 0.44 },
      { x:  10,  z: 18,  length: 13, height: 3.6, thickness: 0.45, yaw: -0.35 },
      { x: -10,  z: 19,  length: 13, height: 3.6, thickness: 0.45, yaw: 0.35 }
    ];

    const plankMat = this._mat(0xc98a4b, 0.88);
    const postMat = this._mat(0x8c592c, 0.92);

    for (const cfg of fenceConfigs) {
      const group = new THREE.Group();
      group.position.set(cfg.x, 0, cfg.z);
      group.rotation.y = cfg.yaw;

      const mainBody = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.thickness, cfg.height, cfg.length),
        plankMat
      );
      mainBody.position.y = cfg.height * 0.5;
      mainBody.castShadow = true;
      mainBody.receiveShadow = true;
      group.add(mainBody);

      // Dedicated Runner's Vision emissive stripe per fence
      const visionMat = this._mat(0xff6b35, 0.7, 0.02, 0xff5a00);
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.thickness + 0.05, 0.42, cfg.length - 0.3),
        visionMat
      );
      stripe.position.y = cfg.height * 0.62;
      group.add(stripe);

      const postCount = Math.max(3, Math.round(cfg.length / 2.8) + 1);
      for (let i = 0; i < postCount; i++) {
        const zOff = -cfg.length * 0.5 + (i / (postCount - 1)) * cfg.length;
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(cfg.thickness + 0.14, cfg.height + 0.25, 0.28),
          postMat
        );
        post.position.set(0, (cfg.height + 0.25) * 0.5, zOff);
        post.castShadow = true;
        group.add(post);
      }

      const topRail = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.thickness + 0.18, 0.22, cfg.length + 0.2),
        postMat
      );
      topRail.position.y = cfg.height + 0.08;
      topRail.castShadow = true;
      topRail.receiveShadow = true;
      group.add(topRail);

      this.scene.add(group);

      const cos = Math.cos(cfg.yaw);
      const sin = Math.sin(cfg.yaw);
      this.fences.push({
        id: this.fences.length,
        x: cfg.x,
        z: cfg.z,
        halfX: cfg.thickness * 0.5,
        halfY: cfg.height * 0.5,
        height: cfg.height,
        halfZ: cfg.length * 0.5,
        yaw: cfg.yaw,
        cos,
        sin,
        normalPosX: new THREE.Vector3(cos, 0, -sin),
        tangentPosZ: new THREE.Vector3(sin, 0, cos),
        visionMat
      });
    }
  }

  _buildRamps() {
    const rampConfigs = [
      { x:  0,   z:  5,   width: 4.2, length: 6.5, height: 2.3, yaw: Math.PI },
      { x:  6.5, z: -17,  width: 4.0, length: 6.5, height: 2.5, yaw: 0.45 },
      { x: -18,  z: -4,   width: 4.2, length: 6.8, height: 2.4, yaw: -0.3 },
      { x:  19,  z: -6,   width: 4.0, length: 6.2, height: 2.2, yaw: Math.PI * 0.85 }
    ];

    const woodMat = this._mat(0xdba159, 0.85);
    const trimMat = this._mat(0xffba42, 0.78);

    for (const cfg of rampConfigs) {
      const group = new THREE.Group();
      group.position.set(cfg.x, 0, cfg.z);
      group.rotation.y = cfg.yaw;

      const shape = new THREE.Shape();
      shape.moveTo(-cfg.length * 0.5, 0);
      shape.lineTo(cfg.length * 0.5, 0);
      shape.lineTo(cfg.length * 0.5, cfg.height);
      shape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth: cfg.width, bevelEnabled: false });
      extrudeGeo.translate(0, 0, -cfg.width * 0.5);
      extrudeGeo.rotateY(-Math.PI / 2);

      const mesh = new THREE.Mesh(extrudeGeo, woodMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);

      const slopeLen = Math.hypot(cfg.length, cfg.height);
      const slopeAngle = Math.atan2(cfg.height, cfg.length);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(cfg.width + 0.04, 0.08, 0.65), trimMat);
      lip.position.set(0, cfg.height - 0.16, cfg.length * 0.5 - 0.35);
      lip.rotation.x = -slopeAngle;
      group.add(lip);

      this.scene.add(group);

      this.ramps.push({
        x: cfg.x,
        z: cfg.z,
        width: cfg.width,
        length: cfg.length,
        height: cfg.height,
        yaw: cfg.yaw,
        cos: Math.cos(cfg.yaw),
        sin: Math.sin(cfg.yaw),
        slopeAngle,
        slopeLen
      });
    }
  }

  _buildUmbrellas() {
    const umbrellaConfigs = [
      { x: -6.5, z: -2.5, canopyY: 3.1, canopyRadius: 2.8, colorA: 0xff4f5e, colorB: 0xfff8e7, bounceVel: 24.5 },
      { x:  7.8, z:  9.5, canopyY: 3.1, canopyRadius: 2.8, colorA: 0x00c2ba, colorB: 0xffe066, bounceVel: 25.5 }
    ];

    const poleMat = this._mat(0xd8dfe6, 0.4, 0.6);
    const baseMat = this._mat(0x525d69, 0.7, 0.3);

    for (const cfg of umbrellaConfigs) {
      const root = new THREE.Group();
      root.position.set(cfg.x, 0, cfg.z);

      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 0.25, 8), baseMat);
      stand.position.y = 0.125;
      stand.castShadow = true;
      stand.receiveShadow = true;
      root.add(stand);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, cfg.canopyY, 8), poleMat);
      pole.position.y = cfg.canopyY * 0.5;
      pole.castShadow = true;
      root.add(pole);

      const canopyGroup = new THREE.Group();
      canopyGroup.position.y = cfg.canopyY;

      const segments = 10;
      const matA = this._mat(cfg.colorA, 0.6, 0.02, 0xff5a00);
      const matB = this._mat(cfg.colorB, 0.6, 0.02, 0xff5a00);
      const sliceAngle = (Math.PI * 2) / segments;

      for (let i = 0; i < segments; i++) {
        const sliceGeo = new THREE.ConeGeometry(
          cfg.canopyRadius,
          0.95,
          2,
          1,
          false,
          i * sliceAngle,
          sliceAngle + 0.01
        );
        const slice = new THREE.Mesh(sliceGeo, i % 2 === 0 ? matA : matB);
        slice.position.y = 0.25;
        slice.castShadow = true;
        slice.receiveShadow = true;
        canopyGroup.add(slice);
      }

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), poleMat);
      finial.position.y = 0.8;
      canopyGroup.add(finial);

      root.add(canopyGroup);
      this.scene.add(root);

      this.umbrellas.push({
        x: cfg.x,
        z: cfg.z,
        poleRadius: 0.22,
        canopyY: cfg.canopyY + 0.45,
        canopyRadius: cfg.canopyRadius,
        bounceVel: cfg.bounceVel,
        canopyGroup,
        visionMats: [matA, matB],
        squish: 0,
        squishVel: 0
      });
    }
  }

  _buildParkProps() {
    const rockMat = this._mat(0x8e969e, 0.92);
    const benchWood = this._mat(0xb8763e, 0.85);
    const benchIron = this._mat(0x3a424a, 0.6, 0.4);

    const rockPositions = [
      { x: -5, z: 12, s: 1.2 },
      { x: 18, z: 16, s: 1.5 },
      { x: -24, z: -12, s: 1.7 },
      { x: 4, z: -24, s: 1.35 }
    ];

    for (const r of rockPositions) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r.s, 0), rockMat);
      rock.position.set(r.x, r.s * 0.55, r.z);
      rock.scale.set(1.2, 0.72, 1.0);
      rock.rotation.set(0.3, r.x, 0.2);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.scene.add(rock);

      this.boxes.push({
        x: r.x,
        y: r.s * 0.45,
        z: r.z,
        hx: r.s * 0.95,
        hy: r.s * 0.55,
        hz: r.s * 0.85
      });
    }

    const benches = [
      { x: -7, z: 6.5, rot: 0.4 },
      { x: 6, z: -3.5, rot: -0.6 }
    ];

    for (const b of benches) {
      const g = new THREE.Group();
      g.position.set(b.x, 0, b.z);
      g.rotation.y = b.rot;

      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.8), benchWood);
      seat.position.y = 0.65;
      seat.castShadow = true;
      seat.receiveShadow = true;
      g.add(seat);

      const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.14), benchWood);
      back.position.set(0, 1.1, -0.35);
      back.rotation.x = -0.18;
      back.castShadow = true;
      g.add(back);

      for (const lx of [-1.05, 1.05]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65, 0.75), benchIron);
        leg.position.set(lx, 0.325, 0);
        leg.castShadow = true;
        g.add(leg);
      }

      this.scene.add(g);
      this.boxes.push({ x: b.x, y: 0.45, z: b.z, hx: 1.2, hy: 0.45, hz: 0.65 });
    }
  }

  spawnParticles(pos, count, color, speed = 4.5, life = 0.45, scale = 1.0) {
    const mat = this._mat(color, 0.9);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.copy(pos);
      mesh.scale.setScalar(scale * (0.65 + Math.random() * 0.7));
      this.scene.add(mesh);

      const a = Math.random() * Math.PI * 2;
      const up = 0.35 + Math.random() * 0.9;
      const spd = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(a) * spd, up * spd, Math.sin(a) * spd),
        life,
        maxLife: life
      });
    }
  }

  spawnShockwave(pos) {
    const ringGeo = new THREE.TorusGeometry(0.55, 0.09, 6, 20);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff35c, transparent: true, opacity: 0.95 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(pos);
    ring.position.y += 0.4;
    ring.rotation.x = Math.PI / 2;
    this.scene.add(ring);

    const ring2Geo = new THREE.TorusGeometry(0.45, 0.06, 6, 16);
    const ring2Mat = new THREE.MeshBasicMaterial({ color: 0xff6b35, transparent: true, opacity: 0.9 });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.position.copy(ring.position);
    ring2.rotation.x = Math.PI / 2;
    this.scene.add(ring2);

    this.shockwaves.push(
      { mesh: ring, age: 0, maxAge: 0.55, speed: 17 },
      { mesh: ring2, age: -0.06, maxAge: 0.55, speed: 14 }
    );
  }

  triggerUmbrellaSquish(umbrella) {
    umbrella.squishVel = -10.5;
    this.spawnParticles(
      new THREE.Vector3(umbrella.x, umbrella.canopyY + 0.3, umbrella.z),
      12,
      0xffe066,
      7.5,
      0.55,
      1.25
    );
  }

  update(dt) {
    for (const c of this.clouds) {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 65) c.mesh.position.x = -65;
    }

    for (const u of this.umbrellas) {
      const acc = -140 * u.squish - 9.5 * u.squishVel;
      u.squishVel += acc * dt;
      u.squish += u.squishVel * dt;
      const sy = Math.max(0.55, 1 + u.squish * 0.5);
      const sxz = 1 - u.squish * 0.28;
      u.canopyGroup.scale.set(sxz, sy, sxz);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += 5 * dt;
      p.mesh.rotation.y += 4 * dt;
      p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.age += dt;
      if (s.age < 0) continue;
      if (s.age >= s.maxAge) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mesh.material.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = s.age / s.maxAge;
      const scale = 1 + t * s.speed;
      s.mesh.scale.set(scale, scale, 1 + t * 2.5);
      s.mesh.material.opacity = (1 - t) * 0.92;
    }
  }
}

/* =========================================================================
 * CLASS 5: SQUIRRELCONTROLLER (Parkour + Grinding + Manual + Tricks)
 * ========================================================================= */
class SquirrelController {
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

    // Phase 2: Spline Grinding & Balance Meter
    this.activeSpline = null;
    this.splineT = 0;
    this.splineDir = 1;
    this.grindSpeed = 14;
    this.grindCooldown = 0;
    this.lastSplineId = -1;
    this.balance = 0;           // -1 to +1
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
    this.tailSegments = [];
    this.tailPhase = 0;
    this.gaitPhase = 0;
    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.trickPivot = new THREE.Group(); // Dedicated pivot for crisp flips, rolls, tail-whips!
    this.root.add(this.bodyPivot);
    this.bodyPivot.add(this.trickPivot);
    this._buildProceduralSquirrel();
    this.scene.add(this.root);

    this._v1 = new THREE.Vector3();
  }

  _mat(color, roughness = 0.78) {
    return new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness: 0.02,
      flatShading: true
    });
  }

  _buildProceduralSquirrel() {
    const furMain = this._mat(0xd96428, 0.82);
    const furDark = this._mat(0xa84318, 0.85);
    const furCream = this._mat(0xfff1d6, 0.85);
    const noseMat = this._mat(0x2a1b16, 0.4);
    const eyeMat = this._mat(0x16161c, 0.15);
    const eyeShine = this._mat(0xffffff, 0.1);
    const wingMat = this._mat(0xe8945a, 0.8);

    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.set(0, 0.36, 0);
    this.trickPivot.add(this.torsoGroup);

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), furMain);
    torso.scale.set(0.88, 0.82, 1.48);
    torso.castShadow = true;
    torso.receiveShadow = true;
    this.torsoGroup.add(torso);

    const belly = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), furCream);
    belly.position.set(0, -0.09, 0.04);
    belly.scale.set(0.75, 0.65, 1.32);
    this.torsoGroup.add(belly);

    this.glideFlapL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.035, 0.56), wingMat);
    this.glideFlapL.position.set(-0.24, -0.02, 0.0);
    this.glideFlapL.scale.set(0.01, 1, 0.8);
    this.glideFlapL.castShadow = true;
    this.torsoGroup.add(this.glideFlapL);

    this.glideFlapR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.035, 0.56), wingMat);
    this.glideFlapR.position.set(0.24, -0.02, 0.0);
    this.glideFlapR.scale.set(0.01, 1, 0.8);
    this.glideFlapR.castShadow = true;
    this.torsoGroup.add(this.glideFlapR);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.16, 0.38);
    this.torsoGroup.add(this.headGroup);

    const cranium = new THREE.Mesh(new THREE.DodecahedronGeometry(0.21, 1), furMain);
    cranium.scale.set(0.95, 0.9, 1.08);
    cranium.castShadow = true;
    this.headGroup.add(cranium);

    for (const s of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), furCream);
      cheek.position.set(s * 0.12, -0.05, 0.1);
      this.headGroup.add(cheek);
    }

    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 6), furMain);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -0.03, 0.22);
    this.headGroup.add(snout);

    const nose = new THREE.Mesh(new THREE.DodecahedronGeometry(0.042, 0), noseMat);
    nose.position.set(0, -0.02, 0.31);
    this.headGroup.add(nose);

    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.DodecahedronGeometry(0.048, 1), eyeMat);
      eye.position.set(s * 0.13, 0.05, 0.13);
      this.headGroup.add(eye);

      const gleam = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.018), eyeShine);
      gleam.position.set(s * 0.15, 0.07, 0.16);
      this.headGroup.add(gleam);
    }

    this.ears = [];
    for (const s of [-1, 1]) {
      const earPivot = new THREE.Group();
      earPivot.position.set(s * 0.12, 0.16, -0.02);
      earPivot.rotation.z = -s * 0.22;

      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.22, 5), furDark);
      ear.position.y = 0.09;
      ear.castShadow = true;
      earPivot.add(ear);

      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 4), furCream);
      tuft.position.y = 0.21;
      earPivot.add(tuft);

      this.headGroup.add(earPivot);
      this.ears.push(earPivot);
    }

    const makeLeg = (isBack, side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * (isBack ? 0.2 : 0.17), -0.08, isBack ? -0.24 : 0.22);

      const upper = new THREE.Mesh(
        new THREE.BoxGeometry(isBack ? 0.13 : 0.095, isBack ? 0.28 : 0.24, isBack ? 0.18 : 0.11),
        furDark
      );
      upper.position.y = -0.12;
      upper.castShadow = true;
      pivot.add(upper);

      const paw = new THREE.Mesh(
        new THREE.BoxGeometry(isBack ? 0.12 : 0.1, 0.07, isBack ? 0.22 : 0.14),
        furCream
      );
      paw.position.set(0, -0.24, 0.05);
      paw.castShadow = true;
      pivot.add(paw);

      this.torsoGroup.add(pivot);
      return pivot;
    };

    this.legFL = makeLeg(false, -1);
    this.legFR = makeLeg(false, 1);
    this.legBL = makeLeg(true, -1);
    this.legBR = makeLeg(true, 1);

    // 6-segment dynamic fluffy tail
    const segSpecs = [
      { r: 0.16, len: 0.20, mat: furDark  },
      { r: 0.22, len: 0.23, mat: furMain  },
      { r: 0.27, len: 0.25, mat: furMain  },
      { r: 0.29, len: 0.26, mat: furMain  },
      { r: 0.25, len: 0.24, mat: furCream },
      { r: 0.16, len: 0.19, mat: furCream }
    ];

    let parent = this.torsoGroup;
    for (let i = 0; i < segSpecs.length; i++) {
      const spec = segSpecs[i];
      const segPivot = new THREE.Group();
      if (i === 0) {
        segPivot.position.set(0, 0.08, -0.34);
      } else {
        segPivot.position.set(0, 0, -segSpecs[i - 1].len);
      }

      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(spec.r, 1), spec.mat);
      puff.position.set(0, 0, -spec.len * 0.45);
      puff.scale.set(0.95, 1.05, 1.15);
      puff.castShadow = true;
      segPivot.add(puff);

      parent.add(segPivot);
      this.tailSegments.push({
        pivot: segPivot,
        rotX: 0,
        rotY: 0,
        basePitch: i < 2 ? 0.52 : (i < 4 ? 0.25 : -0.18)
      });
      parent = segPivot;
    }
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
        if (this.state === 'RAGDOLL') {
          this.exitRagdoll(true);
        }
      }
      this.keys.jump = true;
      this.jumpHeld = true;
    }

    // Active Magnetic Grind Snap ('F')
    if (code === 'KeyF' && this.state !== 'GRIND' && this.state !== 'RAGDOLL') {
      this._trySnapToSpline(2.5, true);
    }

    // Airborne Tricks: Q (Tail-Whip 360) & C (Acorn Tuck Grab)
    if (code === 'KeyQ' && (this.state === 'AIRBORNE' || this.state === 'GLIDE')) {
      this.tricks.triggerAirTrick('TAILWHIP');
    }
    if (code === 'KeyC' && (this.state === 'AIRBORNE' || this.state === 'GLIDE')) {
      this.tricks.triggerAirTrick('ACORNTUCK');
    }

    // Goat Simulator Ragdoll / Insurance Fraud Drama Bail ('R')
    if (code === 'KeyR') {
      if (this.state === 'RAGDOLL') {
        this.exitRagdoll(true);
      } else {
        this.enterRagdoll(true);
      }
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
    if (button === 0) {
      this.tricks.triggerAirTrick('FRONTFLIP');
    } else if (button === 2) {
      this.tricks.triggerAirTrick('BARRELROLL');
    }
  }

  triggerScream() {
    if (this.screamCooldown > 0) return;
    this.screamTimer = 0.45;
    this.screamCooldown = 0.55;
    this.sound.playChatter();
    this.hud.triggerChatterPop();
    this.world.spawnShockwave(this.position);
    this.world.spawnParticles(
      this.position.clone().add(new THREE.Vector3(0, 0.5, 0)),
      10,
      0xfff35c,
      6.5,
      0.4,
      0.95
    );
    if (this.tricks.active) {
      this.tricks.addTrick('CHAOS CHATTER', 150, false);
    }
    if (this.grounded && this.state !== 'RAGDOLL' && this.state !== 'MANUAL') {
      this.velocity.y = Math.max(this.velocity.y, 4.2);
      this.grounded = false;
    }
  }

  enterRagdoll(isIntentional = false) {
    if (isIntentional) {
      this.tricks.onIntentionalRagdoll();
    }
    this.state = 'RAGDOLL';
    this.climbTree = null;
    this.wallFence = null;
    this.activeSpline = null;
    this.grounded = false;
    this.trickPivot.rotation.set(0, 0, 0);
    this.ragdollQuat.copy(this.bodyPivot.quaternion);
    this.velocity.y = Math.max(this.velocity.y + 3.5, 5.2);
    this.ragdollAngVel.set(
      (Math.random() - 0.5) * 14 + 6,
      (Math.random() - 0.5) * 12,
      (Math.random() - 0.5) * 14
    );
    this.sound.playBonk(0.8);
  }

  exitRagdoll(withHop = true) {
    this.state = 'AIRBORNE';
    this.bodyPivot.quaternion.identity();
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

    // Preserve momentum along curve tangent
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

    // Update TrickEngine & Runner's Vision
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

    // Advance parameter along curve at preserved grind speed
    const dtParam = (this.splineDir * this.grindSpeed * dt) / Math.max(0.5, spline.length);
    this.splineT += dtParam;

    // Smooth exit at either end of the branch/wire/rail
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

    // Continuous grind combo points!
    this.tricks.addContinuousPoints(220 * dt);

    // Balance instability physics: natural weave + lean runaway, countered by A/D!
    this.balanceDriftPhase += dt * 3.1;
    const naturalDrift = Math.sin(this.balanceDriftPhase) * 0.95 + this.balance * 1.45;
    const playerCounter = steerX * 3.9;
    this.balanceVel += (naturalDrift + playerCounter) * dt;
    this.balanceVel *= Math.exp(-2.2 * dt);
    this.balance += this.balanceVel * dt;

    // Subtle camera roll matching balance lean
    this.targetCameraRoll = THREE.MathUtils.clamp(-this.balance * 0.14, -0.16, 0.16);

    // Grind sparks / wood splinters
    this.sparkTimer -= dt;
    if (this.sparkTimer <= 0) {
      this.sparkTimer = 0.055;
      const sparkColor = spline.type === 'powerline' ? 0x7ee8fa : (spline.type === 'branch' ? 0xffba42 : 0xfff35c);
      this.world.spawnParticles(pos, 2, sparkColor, 4.2, 0.26, 0.6);
    }

    // Losing balance triggers automatic Ragdoll bail!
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

    // Space -> Ollie cleanly off the spline to chain tricks or switch rails!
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
    // Nose-Manual (hold Shift + S): preserves combo on ground while balancing on front paws!
    if (!(this.keys.sprint && this.keys.backward)) {
      this.state = 'SCURRY';
      return;
    }

    // Gentle manual steering with A / D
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

    // Balance meter during Nose-Manual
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

    // Jump straight out of Nose-Manual to keep chaining combos!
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

    // Enter Nose-Manual when grounded & holding Shift + S!
    if (this.grounded && this.keys.sprint && this.keys.backward && (horizSpeed > 2.5 || this.tricks.active)) {
      this.state = 'MANUAL';
      this.balance = 0;
      this.balanceVel = (Math.random() < 0.5 ? -1 : 1) * 0.25;
      this.tricks.addTrick('NOSE-MANUAL', 200, false);
      this.sound.playTrick(0.88);
      return;
    }

    // Flying Squirrel Glide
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
        const friction = Math.exp(-13.5 * dt);
        horizVel.multiplyScalar(friction);
        if (horizVel.lengthSq() < 0.02) horizVel.set(0, 0, 0);
      }

      this.velocity.x = horizVel.x;
      this.velocity.z = horizVel.z;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      if (!this.jumpHeld || this.velocity.y < 0.5) {
        this.canGlide = true;
      }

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
        const airAccel = 26;
        horizVel.x += moveDir.x * airAccel * dt;
        horizVel.z += moveDir.z * airAccel * dt;
        if (horizVel.length() > airMax) horizVel.setLength(airMax);
        this.velocity.x = horizVel.x;
        this.velocity.z = horizVel.z;

        const targetYaw = Math.atan2(moveDir.x, moveDir.z);
        this.facingYaw = this._lerpAngle(this.facingYaw, targetYaw, Math.min(1, dt * 9));
      }
    }

    // Jump execution (coyote time + jump buffer)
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

    // Gravity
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

    // Passive Magnetic Grind Snap when airborne & landing near a spline (generous 2.0-unit snap radius!)
    if (!this.grounded && this.velocity.y <= 4.5 && this.position.y > 2.2) {
      if (this._trySnapToSpline(2.0, false)) {
        return;
      }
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
    const orbitSpeed = 2.6;

    const dy = moveInZ * climbSpeed;
    this.position.y += dy * dt;
    this.climbAngle -= moveInX * orbitSpeed * dt;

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
      if (camForward.dot(outward) > 0.1) {
        outward.lerp(camForward, 0.45).normalize();
      }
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
          // Check Drama Bail -> INSURANCE FRAUD conversion!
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

    // Tree trunk slam -> triggers Insurance Fraud!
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

    // Utility pole slam -> also counts as tree/pole Insurance Fraud!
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

    // Fence slam -> triggers Insurance Fraud!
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
          const normalWorld = new THREE.Vector3(
            normalLocal.z * r.sin,
            normalLocal.y,
            normalLocal.z * r.cos
          ).normalize();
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

    // 1. Ground plane
    if (this.position.y <= 0) {
      this.position.y = 0;
      if (this.velocity.y < 0) this.velocity.y = 0;
      this.grounded = true;
    }

    // 2. Sloped Ramps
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

    // 3. Bouncy Patio Umbrellas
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

    // 4. Utility Pole cylinders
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

    // 5. Climbable Trees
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

    // 6. Wooden Wall-Run Fences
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

    // 7. Park props (rocks & benches)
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
          if (penX < penZ) {
            this.position.x = b.x + (dx >= 0 ? 1 : -1) * rx;
          } else {
            this.position.z = b.z + (dz >= 0 ? 1 : -1) * rz;
          }
        }
      }
    }

    // 8. Park perimeter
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
    this.root.position.copy(this.position);

    const speed = this.velocity.length();
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    this.tailPhase += dt * (4.5 + speed * 0.72);

    const puffAmt = this.screamTimer > 0 ? Math.sin((this.screamTimer / 0.45) * Math.PI) : 0;
    const screamScale = 1 + puffAmt * 0.42;
    const screamJitter = puffAmt > 0 ? (Math.random() - 0.5) * 0.08 : 0;

    // Apply crisp airborne trick animations on dedicated trickPivot!
    const trick = this.tricks.activeTrick;
    let tuckAmt = 0;
    if (trick && this.state !== 'RAGDOLL') {
      const p = THREE.MathUtils.clamp(trick.elapsed / trick.duration, 0, 1);
      // Smooth ease-in-out full 360° rotation
      const spin = p * Math.PI * 2;
      if (trick.type === 'TAILWHIP') {
        this.trickPivot.rotation.set(0.12 * Math.sin(p * Math.PI), spin, 0);
      } else if (trick.type === 'FRONTFLIP') {
        this.trickPivot.rotation.set(spin, 0, 0);
      } else if (trick.type === 'BARRELROLL') {
        this.trickPivot.rotation.set(0, 0, spin);
      } else if (trick.type === 'ACORNTUCK') {
        tuckAmt = Math.sin(p * Math.PI);
        this.trickPivot.rotation.set(tuckAmt * 0.75, spin * 0.5, tuckAmt * 0.35);
      }
    } else {
      this.trickPivot.rotation.x *= Math.exp(-18 * dt);
      this.trickPivot.rotation.y *= Math.exp(-18 * dt);
      this.trickPivot.rotation.z *= Math.exp(-18 * dt);
    }

    if (this.state === 'RAGDOLL') {
      this.bodyPivot.position.set(0, 0.32, 0);
      this.bodyPivot.quaternion.copy(this.ragdollQuat);
      this.torsoGroup.scale.setScalar(screamScale);
      this.glideFlapL.scale.x = 0.01;
      this.glideFlapR.scale.x = 0.01;

      const flop = Math.sin(this.tailPhase * 2.2) * 1.1;
      this.legFL.rotation.set(flop, 0, 0.8);
      this.legFR.rotation.set(-flop, 0, -0.8);
      this.legBL.rotation.set(-flop, 0, 0.6);
      this.legBR.rotation.set(flop, 0, -0.6);
    } else {
      this.bodyPivot.position.set(screamJitter, 0, screamJitter);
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
        targetRoll = -this.balance * 0.55; // Squirrel visibly leans with the Balance Meter!
      } else if (this.state === 'MANUAL') {
        targetPitch = 0.52;               // Pitched forward onto front paws for Nose-Manual!
        targetRoll = -this.balance * 0.45;
      } else if (this.state === 'GLIDE') {
        targetPitch = 0.14;
        targetRoll = THREE.MathUtils.clamp(-this.turnRate * 0.18, -0.55, 0.55);
      } else if (this.state === 'AIRBORNE') {
        targetPitch = THREE.MathUtils.clamp(-this.velocity.y * 0.042, -0.5, 0.55);
      } else {
        targetPitch = horizSpeed > 12 ? 0.1 : 0;
      }

      const euler = new THREE.Euler(targetPitch, this.visualYaw, targetRoll, 'YXZ');
      const targetQ = new THREE.Quaternion().setFromEuler(euler);
      this.bodyPivot.quaternion.slerp(targetQ, Math.min(1, dt * 15));

      const isGliding = this.state === 'GLIDE';
      const tuckScale = 1 - tuckAmt * 0.25;
      const sx = (isGliding ? 1.38 : 1.0) * screamScale * (1 + tuckAmt * 0.18);
      const sy = (isGliding ? 0.56 : 1.0) * screamScale * (1 + tuckAmt * 0.18);
      const sz = (isGliding ? 1.18 : 1.0) * screamScale * tuckScale;
      this.torsoGroup.scale.lerp(this._v1.set(sx, sy, sz), Math.min(1, dt * 14));

      const flapTarget = isGliding ? 1.0 : 0.01;
      this.glideFlapL.scale.x += (flapTarget - this.glideFlapL.scale.x) * Math.min(1, dt * 14);
      this.glideFlapR.scale.x += (flapTarget - this.glideFlapR.scale.x) * Math.min(1, dt * 14);

      if (isGliding) {
        this.legFL.rotation.set(-0.25, 0, 1.35);
        this.legFR.rotation.set(-0.25, 0, -1.35);
        this.legBL.rotation.set(0.35, 0, 1.32);
        this.legBR.rotation.set(0.35, 0, -1.32);
      } else if (this.state === 'GRIND') {
        // Cool surfboard/rail-grind stance with arms out for balance!
        this.legFL.rotation.set(-0.2, 0, 1.05 + this.balance * 0.4);
        this.legFR.rotation.set(-0.2, 0, -1.05 + this.balance * 0.4);
        this.legBL.rotation.set(0.15, 0, 0.1);
        this.legBR.rotation.set(-0.15, 0, -0.1);
        this.torsoGroup.position.y = 0.34;
      } else if (this.state === 'MANUAL') {
        // Nose-manual: front paws planted, hind legs kicked up in the air!
        this.legFL.rotation.set(-0.35, 0, 0.15);
        this.legFR.rotation.set(-0.35, 0, -0.15);
        this.legBL.rotation.set(1.1, 0, 0.35);
        this.legBR.rotation.set(1.1, 0, -0.35);
        this.torsoGroup.position.y = 0.42;
      } else if (tuckAmt > 0.05) {
        // Acorn Tuck Grab: all 4 paws tucked tightly around belly!
        this.legFL.rotation.set(0.95, 0, -0.35);
        this.legFR.rotation.set(0.95, 0, 0.35);
        this.legBL.rotation.set(-0.95, 0, -0.35);
        this.legBR.rotation.set(-0.95, 0, 0.35);
      } else if (this.state === 'CLIMB' || this.state === 'SCURRY' || this.state === 'SPRINT' || this.state === 'WALLRUN') {
        const strideSpeed = this.state === 'CLIMB' ? Math.abs(this.velocity.y) * 2.2 : horizSpeed * 1.45;
        this.gaitPhase += dt * (4 + strideSpeed);
        const amp = Math.min(1.05, 0.25 + strideSpeed * 0.045);
        const s1 = Math.sin(this.gaitPhase) * amp;
        const s2 = Math.sin(this.gaitPhase + Math.PI) * amp;
        this.legFL.rotation.set(s1, 0, 0);
        this.legFR.rotation.set(s1 * 0.92, 0, 0);
        this.legBL.rotation.set(s2, 0, 0);
        this.legBR.rotation.set(s2 * 0.92, 0, 0);
        this.torsoGroup.position.y = this.grounded
          ? 0.36 + Math.abs(Math.sin(this.gaitPhase)) * Math.min(0.11, horizSpeed * 0.007)
          : 0.36;
      } else if (this.state === 'AIRBORNE') {
        this.legFL.rotation.set(-0.65, 0, 0.22);
        this.legFR.rotation.set(-0.65, 0, -0.22);
        this.legBL.rotation.set(0.75, 0, 0.18);
        this.legBR.rotation.set(0.75, 0, -0.18);
        this.torsoGroup.position.y = 0.36;
      } else {
        this.gaitPhase += dt * 3.5;
        this.legFL.rotation.set(0, 0, 0);
        this.legFR.rotation.set(0, 0, 0);
        this.legBL.rotation.set(0, 0, 0);
        this.legBR.rotation.set(0, 0, 0);
        this.torsoGroup.position.y = 0.36 + Math.sin(this.gaitPhase) * 0.018;
      }

      this.headGroup.rotation.y = THREE.MathUtils.clamp(-this.turnRate * 0.08, -0.45, 0.45);
      this.headGroup.rotation.x = puffAmt > 0 ? -0.42 * puffAmt : (this.state === 'GLIDE' ? -0.22 : 0);
      for (let i = 0; i < this.ears.length; i++) {
        const side = i === 0 ? -1 : 1;
        const twitch = Math.sin(this.tailPhase * 1.3 + i * 2) * 0.08;
        this.ears[i].rotation.z = -side * (0.22 + puffAmt * 0.35) + twitch;
      }
    }

    // Dynamic multi-segment fluffy tail trailing, balance counter-swaying & Tail-Whip flare!
    const speedNorm = THREE.MathUtils.clamp(speed / 18, 0, 1.3);
    const turnSway = THREE.MathUtils.clamp(this.turnRate * 0.14, -0.65, 0.65);
    const isTailWhip = trick && trick.type === 'TAILWHIP';

    for (let i = 0; i < this.tailSegments.length; i++) {
      const seg = this.tailSegments[i];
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

/* =========================================================================
 * CLASS 6: GAMEENGINE (Renderer, Lighting, Flow Camera, Main Loop)
 * ========================================================================= */
class GameEngine {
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

    // Core Modular Systems (Phase 1 + Phase 2)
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
          if (p && p.catch) p.catch(() => {
            this.hud.setPointerLocked(true);
          });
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

    // Prevent context menu so Right-Click cleanly triggers Barrel Roll!
    window.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
      this.hud.setPointerLocked(this.pointerLocked);
    });

    window.addEventListener('mousedown', (e) => {
      if (this.pointerLocked) {
        // Left-Click = Frontflip, Right-Click = Barrel Roll
        if (e.button === 0 || e.button === 2) {
          this.squirrel.onMouseTrick(e.button);
        }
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
      this.camPitch = THREE.MathUtils.clamp(
        this.camPitch + e.movementY * sensitivity,
        -0.55,
        1.18
      );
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

// Boot TAILSPIN Phase 2
new GameEngine();
