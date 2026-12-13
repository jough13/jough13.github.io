export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.initialized = false;

    this.windFilter = null;
    this.windGain = null;
    this.grindFilter = null;
    this.grindGain = null;
    this.grindOsc = null;
    this.grindOscGain = null;

    this.chimeScale = [1.0, 1.122, 1.26, 1.498, 1.682, 2.0, 2.245, 2.52, 2.997, 3.364];
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      this._initContinuousLoops();
      this.initialized = true;
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.025);
    }
    return this.muted;
  }

  _createWhiteNoiseBuffer(seconds = 2) {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * seconds;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  _initContinuousLoops() {
    const noiseBuffer = this._createWhiteNoiseBuffer(2);

    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 340;
    this.windFilter.Q.value = 2.2;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;

    windSrc.connect(this.windFilter).connect(this.windGain).connect(this.masterGain);
    windSrc.start();

    const grindSrc = this.ctx.createBufferSource();
    grindSrc.buffer = noiseBuffer;
    grindSrc.loop = true;

    this.grindFilter = this.ctx.createBiquadFilter();
    this.grindFilter.type = 'bandpass';
    this.grindFilter.frequency.value = 900;
    this.grindFilter.Q.value = 5.0;

    this.grindGain = this.ctx.createGain();
    this.grindGain.gain.value = 0;

    grindSrc.connect(this.grindFilter).connect(this.grindGain).connect(this.masterGain);
    grindSrc.start();

    this.grindOsc = this.ctx.createOscillator();
    this.grindOsc.type = 'sawtooth';
    this.grindOsc.frequency.value = 180;

    this.grindOscGain = this.ctx.createGain();
    this.grindOscGain.gain.value = 0;

    const oscFilter = this.ctx.createBiquadFilter();
    oscFilter.type = 'bandpass';
    oscFilter.frequency.value = 720;
    oscFilter.Q.value = 4.0;

    this.grindOsc.connect(oscFilter).connect(this.grindOscGain).connect(this.masterGain);
    this.grindOsc.start();
  }

  updateContinuous(dt, speed, state, splineType = null) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    const speedNorm = Math.min(1.4, Math.max(0, (speed - 3.5) / 22));
    const glideBoost = state === 'GLIDE' ? 0.055 : 0;
    const targetWindVol = Math.min(0.18, speedNorm * 0.11 + glideBoost);
    const targetWindFreq = 260 + speedNorm * 1350 + (state === 'GLIDE' ? 320 : 0);

    this.windGain.gain.setTargetAtTime(targetWindVol, now, 0.06);
    this.windFilter.frequency.setTargetAtTime(targetWindFreq, now, 0.06);

    if (state === 'GRIND') {
      const isMetal = splineType === 'powerline' || splineType === 'clothesline';
      const grindFreq = isMetal ? (1450 + speed * 42) : (560 + speed * 24);
      const grindQ = isMetal ? 9.5 : 3.2;
      const oscFreq = isMetal ? (310 + speed * 7) : (125 + speed * 3.5);

      this.grindFilter.frequency.setTargetAtTime(grindFreq, now, 0.04);
      this.grindFilter.Q.setTargetAtTime(grindQ, now, 0.04);
      this.grindGain.gain.setTargetAtTime(isMetal ? 0.11 : 0.13, now, 0.04);

      this.grindOsc.frequency.setTargetAtTime(oscFreq, now, 0.04);
      this.grindOscGain.gain.setTargetAtTime(isMetal ? 0.055 : 0.032, now, 0.04);
    } else {
      this.grindGain.gain.setTargetAtTime(0, now, 0.04);
      this.grindOscGain.gain.setTargetAtTime(0, now, 0.04);
    }
  }

  playDramaStinger() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    // Dramatic soap-opera brass chord stab (diminished/dramatic horns + timpani boom!)
    const brassFreqs = [146.83, 220.0, 277.18, 349.23];
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.08);
    filter.frequency.exponentialRampToValueAtTime(650, now + 0.62);
    filter.connect(this.masterGain);

    brassFreqs.forEach((f) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      osc.connect(gain).connect(filter);
      osc.start(now);
      osc.stop(now + 0.68);
    });

    // Low dramatic timpani hit
    const boom = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(115, now);
    boom.frequency.exponentialRampToValueAtTime(42, now + 0.35);
    bGain.gain.setValueAtTime(0.24, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    boom.connect(bGain).connect(this.masterGain);
    boom.start(now);
    boom.stop(now + 0.4);
  }

  playCatSwat() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.3);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  playGoalFanfare() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((freq, i) => {
      const t = now + i * 0.06;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(gain).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  playJump(pitch = 1.0) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(250 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(590 * pitch, now + 0.11);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playComboChime(multiplier = 1) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const idx = Math.min(this.chimeScale.length - 1, Math.max(0, multiplier - 1));
    const baseFreq = 392 * this.chimeScale[idx];

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.03, now + 0.12);
    osc2.frequency.setValueAtTime(baseFreq * 2.0, now);

    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.23);
    osc2.stop(now + 0.23);
  }

  playGrindSnap() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.065);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playAcornPickup() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    [880, 1318.5].forEach((freq, i) => {
      const t = now + i * 0.045;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  playBank(payout = 500) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const big = payout >= 2000;
    const notes = big
      ? [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98]
      : [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, i) => {
      const t = now + i * 0.045;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = big ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(big ? 0.13 : 0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.42 : 0.24));
      osc.connect(gain).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + (big ? 0.45 : 0.26));
    });
  }

  playBail() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;

    const scratch = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    scratch.type = 'sawtooth';
    scratch.frequency.setValueAtTime(980, now);
    scratch.frequency.exponentialRampToValueAtTime(240, now + 0.07);
    scratch.frequency.exponentialRampToValueAtTime(640, now + 0.12);
    scratch.frequency.exponentialRampToValueAtTime(95, now + 0.22);
    sGain.gain.setValueAtTime(0.14, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    scratch.connect(sGain).connect(this.masterGain);
    scratch.start(now);
    scratch.stop(now + 0.25);

    const thud = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(145, now + 0.06);
    thud.frequency.exponentialRampToValueAtTime(38, now + 0.26);
    tGain.gain.setValueAtTime(0.24, now + 0.06);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    thud.connect(tGain).connect(this.masterGain);
    thud.start(now + 0.06);
    thud.stop(now + 0.29);
  }

  playFraudJackpot() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    [587.33, 880, 1174.66, 1760, 2349.3].forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain).connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  playBounce(pitch = 1.0) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(700 * pitch, now + 0.13);
    osc.frequency.exponentialRampToValueAtTime(330 * pitch, now + 0.25);
    osc.frequency.exponentialRampToValueAtTime(600 * pitch, now + 0.34);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playChatter() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 5; i++) {
      const t = now + i * 0.055;
      const carrier = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      const base = 1150 + (i % 2) * 380 + Math.random() * 160;
      carrier.type = 'sawtooth';
      carrier.frequency.setValueAtTime(base, t);
      carrier.frequency.exponentialRampToValueAtTime(base * 1.4, t + 0.024);
      carrier.frequency.exponentialRampToValueAtTime(base * 0.72, t + 0.05);

      lfo.frequency.value = 55 + i * 8;
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain).connect(carrier.frequency);

      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.052);

      carrier.connect(gain).connect(this.masterGain);
      carrier.start(t);
      lfo.start(t);
      carrier.stop(t + 0.055);
      lfo.stop(t + 0.055);
    }
  }

  playChaosPop() {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const f = 300 + Math.random() * 240;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 1.8, now + 0.06);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playBonk(intensity = 1.0) {
    if (!this.initialized) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const vol = Math.min(0.2, 0.06 + intensity * 0.08);
    osc.frequency.setValueAtTime(140 + Math.random() * 60, now);
    osc.frequency.exponentialRampToValueAtTime(46, now + 0.11);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }
}
