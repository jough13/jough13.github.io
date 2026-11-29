/**
 * Procedural Web Audio API Engine for COLD SIGNAL (zero external audio files).
 * - Dynamic pink/brown noise arctic wind (responds to altitude, speed, and storm shift)
 * - Sparse, moody low-volume sci-fi synth drone
 * - Stride-synced snow footsteps, slide scrape, jet-glide hum, grapple clank & motorized zip
 * - Distinct weapon synthesis, crystalline crit chimes, armor clinks, explosions & sonar ping
 */
export class AudioSystem {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.unlocked = false;
    this.muted = false;
    this.masterVolume = 0.72;

    // Pre-generated noise buffers (created once on unlock)
    this.whiteBuf = null;
    this.pinkBuf = null;
    this.brownBuf = null;

    // Continuous ambient & foley voice handles
    this.windGain = null;
    this.windFilter = null;
    this.howlGain = null;
    this.howlFilter = null;

    this.droneGain = null;
    this.droneFilter = null;
    this.droneOscA = null;
    this.droneOscB = null;
    this.droneSub = null;

    this.slideGain = null;
    this.slideFilter = null;

    this.glideGain = null;
    this.glideOsc = null;
    this.glideFilter = null;

    this.grappleGain = null;
    this.grappleOsc = null;

    this._elapsed = 0;
  }

  /**
   * Must be called inside a user gesture (e.g., Deploy click / pointer lock).
   */
  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();

      // Gentle master limiter so layered explosions + shots never clip
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.16;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0.0001 : this.masterVolume;

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this._createNoiseBuffers();
      this._initAmbientSoundscape();
      this._initContinuousFoley();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0.0 : this.masterVolume, now, 0.03);
    }
    return this.muted;
  }

  _ready() {
    return !!(this.ctx && this.unlocked && !this.muted && this.ctx.state === 'running');
  }

  _createNoiseBuffers() {
    const sr = this.ctx.sampleRate;

    // 1. White noise (2s)
    const wLen = sr * 2;
    this.whiteBuf = this.ctx.createBuffer(1, wLen, sr);
    const wData = this.whiteBuf.getChannelData(0);
    for (let i = 0; i < wLen; i++) {
      wData[i] = Math.random() * 2 - 1;
    }

    // 2. Pink noise via Paul Kellet filter (4s seamless)
    const pLen = sr * 4;
    this.pinkBuf = this.ctx.createBuffer(1, pLen, sr);
    const pData = this.pinkBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < pLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }

    // 3. Brown noise (4s deep low-end rumble & wind bed)
    const bLen = sr * 4;
    this.brownBuf = this.ctx.createBuffer(1, bLen, sr);
    const bData = this.brownBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      bData[i] = last * 3.2;
    }
  }

  _makeLoopingNoise(buffer) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.start();
    return src;
  }

  _initAmbientSoundscape() {
    // 1. Wide brown-noise arctic wind bed
    const windSrc = this._makeLoopingNoise(this.brownBuf);
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 340;
    this.windFilter.Q.value = 0.8;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.11;

    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.compressor);

    // 2. High-altitude howling pink-noise whistle band
    const howlSrc = this._makeLoopingNoise(this.pinkBuf);
    this.howlFilter = this.ctx.createBiquadFilter();
    this.howlFilter.type = 'bandpass';
    this.howlFilter.frequency.value = 620;
    this.howlFilter.Q.value = 5.5;

    this.howlGain = this.ctx.createGain();
    this.howlGain.gain.value = 0.035;

    howlSrc.connect(this.howlFilter);
    this.howlFilter.connect(this.howlGain);
    this.howlGain.connect(this.compressor);

    // 3. Sparse, lonely sci-fi synth drone (open D2 + A2 fifth + subtle sub-octave)
    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 240;
    this.droneFilter.Q.value = 2.2;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.048;

    this.droneSub = this.ctx.createOscillator();
    this.droneSub.type = 'sine';
    this.droneSub.frequency.value = 55.0; // A1 sub floor

    this.droneOscA = this.ctx.createOscillator();
    this.droneOscA.type = 'triangle';
    this.droneOscA.frequency.value = 110.0; // A2
    this.droneOscA.detune.value = -5;

    this.droneOscB = this.ctx.createOscillator();
    this.droneOscB.type = 'sine';
    this.droneOscB.frequency.value = 164.81; // E3 open fifth
    this.droneOscB.detune.value = 6;

    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.55;
    const fifthGain = this.ctx.createGain();
    fifthGain.gain.value = 0.38;

    this.droneSub.connect(subGain);
    subGain.connect(this.droneFilter);
    this.droneOscA.connect(this.droneFilter);
    this.droneOscB.connect(fifthGain);
    fifthGain.connect(this.droneFilter);

    this.droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.compressor);

    this.droneSub.start();
    this.droneOscA.start();
    this.droneOscB.start();
  }

  _initContinuousFoley() {
    // 1. Snow-slide hiss bed
    const slideSrc = this._makeLoopingNoise(this.pinkBuf);
    this.slideFilter = this.ctx.createBiquadFilter();
    this.slideFilter.type = 'bandpass';
    this.slideFilter.frequency.value = 1650;
    this.slideFilter.Q.value = 1.1;

    this.slideGain = this.ctx.createGain();
    this.slideGain.gain.value = 0;

    slideSrc.connect(this.slideFilter);
    this.slideFilter.connect(this.slideGain);
    this.slideGain.connect(this.compressor);

    // 2. Jet-glide thruster hum + air rush
    const glideNoise = this._makeLoopingNoise(this.brownBuf);
    this.glideFilter = this.ctx.createBiquadFilter();
    this.glideFilter.type = 'bandpass';
    this.glideFilter.frequency.value = 420;
    this.glideFilter.Q.value = 1.4;

    this.glideOsc = this.ctx.createOscillator();
    this.glideOsc.type = 'sawtooth';
    this.glideOsc.frequency.value = 92;

    const oscMix = this.ctx.createGain();
    oscMix.gain.value = 0.16;

    this.glideGain = this.ctx.createGain();
    this.glideGain.gain.value = 0;

    glideNoise.connect(this.glideFilter);
    this.glideOsc.connect(oscMix);
    oscMix.connect(this.glideFilter);
    this.glideFilter.connect(this.glideGain);
    this.glideGain.connect(this.compressor);
    this.glideOsc.start();

    // 3. Grapple motorized tether zip
    this.grappleOsc = this.ctx.createOscillator();
    this.grappleOsc.type = 'sawtooth';
    this.grappleOsc.frequency.value = 260;

    const grappleFilter = this.ctx.createBiquadFilter();
    grappleFilter.type = 'bandpass';
    grappleFilter.frequency.value = 880;
    grappleFilter.Q.value = 2.4;

    this.grappleGain = this.ctx.createGain();
    this.grappleGain.gain.value = 0;

    this.grappleOsc.connect(grappleFilter);
    grappleFilter.connect(this.grappleGain);
    this.grappleGain.connect(this.compressor);
    this.grappleOsc.start();
  }

  /**
   * Smoothly modulates continuous wind, sci-fi drone, slide hiss, jet-glide, and grapple zip.
   */
  update(dt, state) {
    if (!this.ctx || !this.unlocked || this.ctx.state !== 'running') return;

    this._elapsed += dt;
    const now = this.ctx.currentTime;

    // 1. Dynamic howling frontier wind (scales with altitude, speed, and Monolith storm shift)
    const altNorm = Math.max(0, Math.min(1, (state.altitude + 2) / 36));
    const speedNorm = Math.max(0, Math.min(1, state.speed / 22));
    const gust = 0.5 + 0.5 * Math.sin(this._elapsed * 0.27) * Math.cos(this._elapsed * 0.13);
    const storm = state.atmosphereShift || 0;

    const windVol = 0.085 + altNorm * 0.095 + speedNorm * 0.075 + gust * 0.045 + storm * 0.06;
    const windCutoff = 260 + altNorm * 320 + speedNorm * 420 + gust * 140 + storm * 180;
    this.windGain.gain.setTargetAtTime(windVol, now, 0.18);
    this.windFilter.frequency.setTargetAtTime(windCutoff, now, 0.18);

    const howlVol = (0.014 + altNorm * 0.042 + gust * 0.025 + storm * 0.03) * (0.65 + speedNorm * 0.5);
    const howlFreq = 460 + altNorm * 280 + Math.sin(this._elapsed * 0.42) * 140 + storm * 110;
    this.howlGain.gain.setTargetAtTime(howlVol, now, 0.22);
    this.howlFilter.frequency.setTargetAtTime(howlFreq, now, 0.25);

    // 2. Sparse breathing sci-fi drone (fades gently in and out for lonely frontier mood)
    const breath = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(this._elapsed * 0.16));
    const droneVol = (0.024 + storm * 0.032) * breath;
    const droneCut = 175 + breath * 135 + storm * 120;
    this.droneGain.gain.setTargetAtTime(droneVol, now, 0.35);
    this.droneFilter.frequency.setTargetAtTime(droneCut, now, 0.35);

    // 3. Snow-slide hiss
    const slideTarget = state.isSliding ? Math.min(0.24, 0.06 + speedNorm * 0.22) : 0;
    this.slideGain.gain.setTargetAtTime(slideTarget, now, 0.04);
    this.slideFilter.frequency.setTargetAtTime(1150 + speedNorm * 1350, now, 0.06);

    // 4. Jet-glide thruster
    const glideTarget = state.isGliding ? 0.17 : 0;
    this.glideGain.gain.setTargetAtTime(glideTarget, now, 0.05);
    this.glideOsc.frequency.setTargetAtTime(state.isGliding ? 96 + speedNorm * 34 : 78, now, 0.08);
    this.glideFilter.frequency.setTargetAtTime(state.isGliding ? 520 + speedNorm * 260 : 300, now, 0.08);

    // 5. Grapple motorized tether zip
    const grappleTarget = state.isGrappling ? 0.11 : 0;
    this.grappleGain.gain.setTargetAtTime(grappleTarget, now, 0.03);
    this.grappleOsc.frequency.setTargetAtTime(state.isGrappling ? 290 + speedNorm * 220 : 180, now, 0.05);
  }

  // =========================================================================
  // FOLEY & MOVEMENT SFX
  // =========================================================================

  playFootstep(isSprinting = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const pitchVar = 0.88 + Math.random() * 0.24;

    // Crisp granular snow crunch (bandpass pink noise burst)
    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime((isSprinting ? 1480 : 1180) * pitchVar, now);
    filter.frequency.exponentialRampToValueAtTime(520 * pitchVar, now + 0.085);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    const vol = isSprinting ? 0.18 : 0.115;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    src.start(now, Math.random() * 2.5, 0.11);

    // Subtle heavy boot heel thump
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime((isSprinting ? 98 : 82) * pitchVar, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.065);

    const thudGain = this.ctx.createGain();
    thudGain.gain.setValueAtTime(isSprinting ? 0.11 : 0.065, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);

    osc.connect(thudGain);
    thudGain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playLand(intensity = 0.5) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const clamped = Math.max(0.25, Math.min(1, intensity));

    // Heavy snow impact crunch + boot thud
    const src = this.ctx.createBufferSource();
    src.buffer = this.brownBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680 + clamped * 500, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.18);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24 * clamped, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    src.start(now, Math.random() * 2.0, 0.21);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(0.22 * clamped, now);
    oGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    osc.connect(oGain);
    oGain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playJump() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(245, now + 0.1);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playSlideStart() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1850, now);
    filter.frequency.exponentialRampToValueAtTime(900, now + 0.16);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    src.start(now, Math.random() * 2.0, 0.2);
  }

  playGrappleFire() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    // 1. Metallic claw clank (inharmonic square + triangle transient)
    const freqs = [540, 815, 1340];
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(freqs[i], now);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.78, now + 0.09);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.085 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.1);
    }

    // 2. Pneumatic cable launch snap
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1400, now);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.16, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.compressor);
    src.start(now, Math.random(), 0.12);
  }

  playGrappleRelease(vaulted = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(vaulted ? 220 : 340, now);
    osc.frequency.exponentialRampToValueAtTime(vaulted ? 480 : 140, now + 0.11);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vaulted ? 0.11 : 0.06, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  // =========================================================================
  // WEAPON SFX
  // =========================================================================

  /**
   * [1] VANGUARD-7 — Crisp, punchy mechanical kinetic crack + bolt clack.
   */
  playVanguardShot() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const pv = 0.96 + Math.random() * 0.08;

    // Layer 1: High-punch bandpass muzzle crack
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.whiteBuf;
    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(2100 * pv, now);
    crackFilter.frequency.exponentialRampToValueAtTime(420, now + 0.12);
    crackFilter.Q.value = 0.85;

    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.36, now);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(this.compressor);
    crack.start(now, Math.random() * 0.8, 0.15);

    // Layer 2: Tight mid-low kinetic body punch
    const body = this.ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(230 * pv, now);
    body.frequency.exponentialRampToValueAtTime(52, now + 0.085);

    const bodyGain = this.ctx.createGain();
    bodyGain.gain.setValueAtTime(0.34, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    body.connect(bodyGain);
    bodyGain.connect(this.compressor);
    body.start(now);
    body.stop(now + 0.1);

    // Layer 3: Delayed metallic bolt reciprocation click
    const bolt = this.ctx.createOscillator();
    bolt.type = 'square';
    bolt.frequency.setValueAtTime(1650 * pv, now + 0.04);
    bolt.frequency.exponentialRampToValueAtTime(920, now + 0.075);

    const boltGain = this.ctx.createGain();
    boltGain.gain.setValueAtTime(0.0001, now);
    boltGain.gain.setValueAtTime(0.055, now + 0.04);
    boltGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

    bolt.connect(boltGain);
    boltGain.connect(this.compressor);
    bolt.start(now + 0.038);
    bolt.stop(now + 0.085);
  }

  /**
   * [2] HELIOS-4 — Deep resonant thermal sci-fi thump + plasma discharge + cylinder tick.
   */
  playHeliosShot(heat = 0) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const pv = 0.96 + Math.random() * 0.07;

    // Layer 1: Massive resonant sub-bass thump
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(175 * pv, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.28);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.55, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.31);

    sub.connect(subGain);
    subGain.connect(this.compressor);
    sub.start(now);
    sub.stop(now + 0.32);

    // Layer 2: Resonant thermal sawtooth harmonic sweep
    const plasma = this.ctx.createOscillator();
    plasma.type = 'sawtooth';
    plasma.frequency.setValueAtTime((420 + heat * 160) * pv, now);
    plasma.frequency.exponentialRampToValueAtTime(78, now + 0.22);

    const pFilter = this.ctx.createBiquadFilter();
    pFilter.type = 'lowpass';
    pFilter.frequency.setValueAtTime(2400 + heat * 900, now);
    pFilter.frequency.exponentialRampToValueAtTime(220, now + 0.24);
    pFilter.Q.value = 3.5;

    const pGain = this.ctx.createGain();
    pGain.gain.setValueAtTime(0.24, now);
    pGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

    plasma.connect(pFilter);
    pFilter.connect(pGain);
    pGain.connect(this.compressor);
    plasma.start(now);
    plasma.stop(now + 0.26);

    // Layer 3: Sizzling thermal burst noise
    const sizzle = this.ctx.createBufferSource();
    sizzle.buffer = this.pinkBuf;
    const sFilter = this.ctx.createBiquadFilter();
    sFilter.type = 'bandpass';
    sFilter.frequency.setValueAtTime(1250 + heat * 650, now);
    sFilter.Q.value = 1.2;

    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime(0.26, now);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    sizzle.connect(sFilter);
    sFilter.connect(sGain);
    sGain.connect(this.compressor);
    sizzle.start(now, Math.random() * 2.0, 0.24);
  }

  playReload(weaponId = 'vanguard') {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    if (weaponId === 'helios') {
      // Thermal pressure hiss + cylinder latch clicks
      const steam = this.ctx.createBufferSource();
      steam.buffer = this.pinkBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1900, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      steam.connect(filter);
      filter.connect(g);
      g.connect(this.compressor);
      steam.start(now, Math.random() * 2.0, 0.5);

      this._click(now + 0.05, 620, 0.08);
      this._click(now + 1.55, 880, 0.11);
    } else {
      // Mag eject click -> mag seat clack -> bolt rack
      this._click(now + 0.12, 520, 0.08);
      this._click(now + 0.92, 680, 0.11);
      this._click(now + 1.22, 1180, 0.09);
    }
  }

  playWeaponSwap() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    this._click(now, 440, 0.06);
    this._click(now + 0.09, 760, 0.07);
  }

  _click(time, freq, vol) {
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, time + 0.045);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);

    osc.connect(g);
    g.connect(this.compressor);
    osc.start(time);
    osc.stop(time + 0.055);
  }

  // =========================================================================
  // COMBAT, EXPLOSION & DISCOVERY SFX
  // =========================================================================

  /**
   * Metallic clink on armored enemy hits.
   */
  playHitArmor() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const pv = 0.92 + Math.random() * 0.18;

    const partials = [1180, 1890];
    for (let i = 0; i < partials.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(partials[i] * pv, now);
      osc.frequency.exponentialRampToValueAtTime(partials[i] * 0.85 * pv, now + 0.08);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.09);
    }
  }

  /**
   * Crisp crystalline chime on glowing amber weak-point crits!
   */
  playHitCrit() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const pv = 0.98 + Math.random() * 0.05;

    // Sparkling harmonic crystal bell (E6 + B6 + subtle shimmer)
    const tones = [
      { f: 1318.5 * pv, vol: 0.16, dur: 0.24 },
      { f: 1975.5 * pv, vol: 0.12, dur: 0.30 },
      { f: 2637.0 * pv, vol: 0.07, dur: 0.18 },
    ];

    for (let i = 0; i < tones.length; i++) {
      const t = tones[i];
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(t.f, now);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(t.vol, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + t.dur);

      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + t.dur + 0.02);
    }
  }

  /**
   * Distance-attenuated chunky thermal explosion for canisters and destroyed mechs.
   */
  playExplosion(isBig = true, distance = 12) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const atten = Math.max(0.14, Math.min(1.0, 1.0 - distance / 110));
    const dur = isBig ? 0.95 : 0.55;

    // Deep brown-noise shock boom
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.brownBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isBig ? 950 : 720, now);
    filter.frequency.exponentialRampToValueAtTime(75, now + dur);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime((isBig ? 0.62 : 0.38) * atten, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.compressor);
    noise.start(now, Math.random() * 2.0, dur + 0.05);

    // Sub-bass pressure punch
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isBig ? 96 : 112, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + (isBig ? 0.55 : 0.32));

    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime((isBig ? 0.52 : 0.32) * atten, now);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + (isBig ? 0.58 : 0.34));

    sub.connect(sGain);
    sGain.connect(this.compressor);
    sub.start(now);
    sub.stop(now + 0.62);
  }

  /**
   * Warm ascending harmonic chime when collecting Overdrive Orbs.
   */
  playOrbPickup() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880]; // A major shimmer

    for (let i = 0; i < notes.length; i++) {
      const t = now + i * 0.048;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i], t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.095, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);

      osc.connect(g);
      g.connect(this.compressor);
      osc.start(t);
      osc.stop(t + 0.36);
    }
  }

  playPlayerHit(shieldBroke = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(shieldBroke ? 320 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(shieldBroke ? 55 : 65, now + (shieldBroke ? 0.34 : 0.16));

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = shieldBroke ? 1400 : 620;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(shieldBroke ? 0.28 : 0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (shieldBroke ? 0.36 : 0.18));

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  /**
   * Deep sonar sweep on Scanner Ping (Q / Tab).
   */
  playScannerPing() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    // Deep resonant ping carrier
    const main = this.ctx.createOscillator();
    main.type = 'sine';
    main.frequency.setValueAtTime(290, now);
    main.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    main.frequency.exponentialRampToValueAtTime(165, now + 1.35);

    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.001, now);
    g1.gain.linearRampToValueAtTime(0.24, now + 0.03);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

    main.connect(g1);
    g1.connect(this.compressor);
    main.start(now);
    main.stop(now + 1.5);

    // Ethereal high sonar shimmer echo
    const ping = this.ctx.createOscillator();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(1046.5, now + 0.08);
    ping.frequency.exponentialRampToValueAtTime(784, now + 0.9);

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.001, now + 0.08);
    g2.gain.linearRampToValueAtTime(0.075, now + 0.12);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

    ping.connect(g2);
    g2.connect(this.compressor);
    ping.start(now + 0.08);
    ping.stop(now + 1.0);
  }

  playDecryptComplete() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const seq = [587.33, 880, 1174.66]; // D5 -> A5 -> D6 clean data chime
    for (let i = 0; i < seq.length; i++) {
      const t = now + i * 0.075;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(seq[i], t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(t);
      osc.stop(t + 0.38);
    }
  }

  playRelayActivate(relaysOnline = 1) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const base = 110 * Math.pow(1.12, relaysOnline - 1);
    const chord = [base, base * 1.5, base * 2.0, base * 3.0];

    for (let i = 0; i < chord.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = i < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(chord[i] * 0.96, now);
      osc.frequency.exponentialRampToValueAtTime(chord[i], now + 0.25);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11 / (i * 0.4 + 1), now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);

      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 1.45);
    }
  }

  playMonolithAwaken() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;

    // Deep sci-fi horn resonance swell across the valley
    const freqs = [55, 82.41, 110.2, 220.4];
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = i === 1 ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freqs[i], now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(160, now);
      filter.frequency.exponentialRampToValueAtTime(720, now + 0.9);
      filter.frequency.exponentialRampToValueAtTime(180, now + 3.2);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16 / (i * 0.4 + 1), now + 0.65);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 3.5);
    }
  }
}
