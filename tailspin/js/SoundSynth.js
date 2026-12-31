/**
 * Lightweight standalone procedural Web Audio synthesizer (legacy companion to `SoundEngine.js`).
 * Kept API-compatible with `SoundEngine` so custom parks or plugins importing `SoundSynth`
 * never hit missing-method errors. Prefer `SoundEngine` for full continuous loops & music ducking.
 */
export class SoundSynth {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.muted = false;
    this.musicMuted = true;
    this._musicStarted = false;
    this._musicExhausted = true;
    this.volume = 0.85;
    this._activeVoices = 0;
    this.maxVoices = 24;
    this._noiseBuffer = null;
    this._lastSplashTime = 0;

    this._customSounds = new Map();
    this._chimeScale = [1.0, 1.122, 1.26, 1.498, 1.682, 2.0, 2.245, 2.52, 2.997, 3.364];

    this._onVisibilityChange = this._handleVisibilityChange.bind(this);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onVisibilityChange);
    }
  }

  _handleVisibilityChange() {
    if (!this.ctx || this.ctx.state === 'closed') return;
    if (document.hidden) {
      if (this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
    } else if (!this.muted && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      // Soft limiter prevents digital clipping when multiple SFX overlap
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.12;

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _isReady() {
    return Boolean(
      this.ctx &&
      this.masterGain &&
      !this.muted &&
      this.ctx.state === 'running' &&
      this._activeVoices < this.maxVoices
    );
  }

  _clampPitch(pitch) {
    const n = Number(pitch);
    if (!Number.isFinite(n)) return 1.0;
    return Math.max(0.25, Math.min(4.0, n));
  }

  _jitter(amount = 0.03) {
    return 1 + (Math.random() * 2 - 1) * amount;
  }

  /* =========================================================================
   * EXTENSIBILITY API (Custom Procedural SFX Registry & Sequence Builder)
   * ========================================================================= */
  registerSound(name, fn) {
    if (typeof name === 'string' && name && typeof fn === 'function') {
      this._customSounds.set(name, fn);
    }
  }

  play(name, ...args) {
    const custom = this._customSounds.get(name);
    if (custom) return custom(this, ...args);
    const method = this[name];
    if (typeof method === 'function') return method.apply(this, args);
    return null;
  }

  playSequence(freqs, {
    type = 'triangle',
    duration = 0.2,
    volume = 0.12,
    step = 0.055,
    filterFreq = null
  } = {}) {
    if (!Array.isArray(freqs) || !this._isReady()) return;
    for (let i = 0; i < freqs.length; i++) {
      this._spawnVoice({
        type,
        freqStart: freqs[i],
        duration,
        volume,
        delay: i * step,
        filterFreq
      });
    }
  }

  /**
   * Public alias for click-free, auto-disconnecting voice synthesis.
   */
  spawnVoice(opts) {
    return this._spawnVoice(opts || {});
  }

  /**
   * Internal click-free, auto-disconnecting voice builder.
   */
  _spawnVoice({
    type = 'sine',
    freqStart = 440,
    freqEnd = null,
    freqRampTime = null,
    duration = 0.14,
    volume = 0.12,
    delay = 0,
    filterType = 'lowpass',
    filterFreq = null,
    filterQ = 1.0
  }) {
    if (!this._isReady()) return null;

    const now = this.ctx.currentTime + Math.max(0, delay);
    const dur = Math.max(0.025, duration);
    const f0 = Math.max(20, freqStart);
    const peak = Math.max(0.001, volume);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    let filter = null;

    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    if (freqEnd !== null) {
      const f1 = Math.max(20, freqEnd);
      const rampEnd = now + (freqRampTime !== null ? Math.max(0.01, freqRampTime) : dur * 0.85);
      osc.frequency.exponentialRampToValueAtTime(f1, rampEnd);
    }

    // Soft attack prevents DC click artifacts
    const attack = Math.min(0.006, dur * 0.2);
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    if (filterFreq !== null) {
      filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(Math.max(80, filterFreq), now);
      filter.Q.value = filterQ;
      osc.connect(filter).connect(gain).connect(this.masterGain);
    } else {
      osc.connect(gain).connect(this.masterGain);
    }

    this._activeVoices += 1;
    osc.onended = () => {
      this._activeVoices = Math.max(0, this._activeVoices - 1);
      try {
        osc.disconnect();
        if (filter) filter.disconnect();
        gain.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
    };

    osc.start(now);
    osc.stop(now + dur + 0.015);
    return { osc, gain, now };
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx && this.ctx.state !== 'closed') {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, now, 0.02);
    }
    return this.muted;
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, Number(vol) || 0));
    if (this.masterGain && this.ctx && this.ctx.state !== 'closed' && !this.muted) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.volume, now, 0.02);
    }
  }

  // No-op stub for full SoundEngine drop-in interface parity
  updateContinuous() {}

  /* =========================================================================
   * PROCEDURAL SFX SUITE
   * ========================================================================= */
  playJump(pitch = 1.0) {
    const p = this._clampPitch(pitch) * this._jitter(0.03);
    this._spawnVoice({
      type: 'triangle',
      freqStart: 240 * p,
      freqEnd: 560 * p,
      freqRampTime: 0.12,
      duration: 0.14,
      volume: 0.14
    });
  }

  playTrick(pitch = 1.0) {
    const p = this._clampPitch(pitch) * this._jitter(0.03);
    this._spawnVoice({
      type: 'sine',
      freqStart: 420 * p,
      freqEnd: 880 * p,
      freqRampTime: 0.09,
      duration: 0.11,
      volume: 0.12
    });
  }

  playComboChime(multiplier = 1) {
    if (!this._isReady()) return;
    const idx = Math.min(this._chimeScale.length - 1, Math.max(0, Math.floor(multiplier) - 1));
    const base = 392 * this._chimeScale[idx];
    this._spawnVoice({ type: 'triangle', freqStart: base, freqEnd: base * 1.03, duration: 0.2, volume: 0.11 });
    this._spawnVoice({ type: 'sine', freqStart: base * 2, duration: 0.18, volume: 0.06 });
  }

  playGrindSnap() {
    const j = this._jitter(0.04);
    this._spawnVoice({
      type: 'sawtooth',
      freqStart: 620 * j,
      freqEnd: 980 * j,
      freqRampTime: 0.07,
      duration: 0.095,
      volume: 0.11,
      filterFreq: 2600
    });
  }

  playBank(payout = 500) {
    const big = payout >= 2000;
    const notes = big
      ? [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98]
      : [523.25, 659.25, 783.99, 1046.5];
    this.playSequence(notes, { type: 'triangle', duration: big ? 0.3 : 0.16, volume: 0.13, step: 0.05 });
  }

  playGoalFanfare() {
    this.playSequence([523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98], {
      type: 'triangle',
      duration: 0.34,
      volume: 0.13,
      step: 0.055
    });
  }

  playDramaStinger() {
    this.playSequence([146.83, 220.0, 277.18, 349.23], {
      type: 'sawtooth',
      duration: 0.45,
      volume: 0.075,
      step: 0,
      filterFreq: 1600
    });
    this._spawnVoice({ type: 'sine', freqStart: 115, freqEnd: 42, duration: 0.34, volume: 0.22 });
  }

  playCatSwat() {
    this._spawnVoice({
      type: 'sawtooth',
      freqStart: 540,
      freqEnd: 960,
      freqRampTime: 0.09,
      duration: 0.24,
      volume: 0.14,
      filterFreq: 2400
    });
  }

  playFraudJackpot() {
    this.playSequence([587.33, 880, 1174.66, 1760], {
      type: 'square',
      duration: 0.22,
      volume: 0.085,
      step: 0.06,
      filterFreq: 3200
    });
  }

  playBail() {
    this._spawnVoice({
      type: 'sawtooth',
      freqStart: 220,
      freqEnd: 75,
      freqRampTime: 0.26,
      duration: 0.28,
      volume: 0.14,
      filterFreq: 1400
    });
  }

  playBounce(pitch = 1.0) {
    if (!this._isReady()) return;
    const p = this._clampPitch(pitch);
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160 * p, now);
    osc.frequency.exponentialRampToValueAtTime(720 * p, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(340 * p, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(620 * p, now + 0.36);

    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.38);

    osc.connect(gain).connect(this.masterGain);
    this._activeVoices += 1;
    osc.onended = () => {
      this._activeVoices = Math.max(0, this._activeVoices - 1);
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Ignore
      }
    };

    osc.start(now);
    osc.stop(now + 0.4);
  }

  playChatter() {
    if (!this._isReady()) return;
    const baseNow = this.ctx.currentTime;

    for (let i = 0; i < 4; i++) {
      if (this._activeVoices >= this.maxVoices) break;
      const t = baseNow + i * 0.062;
      const base = 950 + (i % 2) * 320 + Math.random() * 140;

      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, t + 0.025);
      osc.frequency.exponentialRampToValueAtTime(base * 0.7, t + 0.055);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(base * 1.15, t);
      filter.Q.value = 1.6;

      gain.gain.setValueAtTime(0.0005, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.058);

      osc.connect(filter).connect(gain).connect(this.masterGain);
      this._activeVoices += 1;
      osc.onended = () => {
        this._activeVoices = Math.max(0, this._activeVoices - 1);
        try {
          osc.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch {
          // Ignore
        }
      };

      osc.start(t);
      osc.stop(t + 0.064);
    }
  }

  playBonk(intensity = 1.0) {
    const safeIntensity = Math.max(0.05, Math.min(2.5, Number(intensity) || 1.0));
    const vol = Math.min(0.2, 0.06 + safeIntensity * 0.08);
    this._spawnVoice({
      type: 'sine',
      freqStart: 140 + Math.random() * 60,
      freqEnd: 48,
      freqRampTime: 0.11,
      duration: 0.12,
      volume: vol
    });
  }

  playWaterSplash(intensity = 0.55) {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    if (now - this._lastSplashTime < 0.04) return;
    this._lastSplashTime = now;

    const power = Math.max(0.18, Math.min(1.5, Number(intensity) || 0.55));
    const jit = this._jitter(0.08);

    if (!this._noiseBuffer) {
      const len = Math.floor(this.ctx.sampleRate * 1.0);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this._noiseBuffer = buf;
    }

    if (this._activeVoices < this.maxVoices) {
      const dur = Math.min(0.34, 0.09 + power * 0.16);
      const src = this.ctx.createBufferSource();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      src.buffer = this._noiseBuffer;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((1800 - power * 400) * jit, now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(420, (1120 - power * 360) * jit), now + dur * 0.9);
      filter.Q.value = Math.max(0.9, 1.8 - power * 0.45);

      const sprayVol = Math.min(0.17, 0.036 + power * 0.09);
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(sprayVol, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

      src.connect(filter).connect(gain).connect(this.masterGain);
      this._activeVoices += 1;
      src.onended = () => {
        this._activeVoices = Math.max(0, this._activeVoices - 1);
        try {
          src.disconnect();
          filter.disconnect();
          gain.disconnect();
        } catch {
          // Ignore
        }
      };

      const maxOffset = Math.max(0, this._noiseBuffer.duration - dur - 0.04);
      src.start(now, Math.random() * maxOffset, dur + 0.02);
    }

    this._spawnVoice({
      type: 'sine',
      freqStart: (power >= 0.8 ? 220 : 340) * jit,
      freqEnd: (power >= 0.8 ? 540 : 760) * jit,
      freqRampTime: 0.065 + power * 0.04,
      duration: 0.085 + power * 0.05,
      volume: Math.min(0.14, 0.035 + power * 0.065)
    });

    if (power >= 0.72) {
      this._spawnVoice({
        type: 'sine',
        freqStart: 165 * jit,
        freqEnd: 62,
        freqRampTime: 0.14,
        duration: 0.16,
        volume: Math.min(0.16, power * 0.09)
      });
    }
  }

  playAcornPickup() {
    this._spawnVoice({ type: 'sine', freqStart: 880, duration: 0.15, volume: 0.11, delay: 0 });
    this._spawnVoice({ type: 'sine', freqStart: 1318.5, duration: 0.17, volume: 0.11, delay: 0.045 });
  }

  playChaosPop() {
    const f = 300 + Math.random() * 240;
    this._spawnVoice({
      type: 'triangle',
      freqStart: f,
      freqEnd: f * 1.8,
      freqRampTime: 0.06,
      duration: 0.08,
      volume: 0.11
    });
  }

  playParry() {
    this._spawnVoice({ type: 'triangle', freqStart: 920, freqEnd: 1680, duration: 0.12, volume: 0.14 });
    this._spawnVoice({ type: 'sine', freqStart: 1380, freqEnd: 2120, duration: 0.16, volume: 0.11, delay: 0.03 });
  }

  playSleighChime() {
    const notes = [1046.5, 1318.5, 1568.0, 2093.0];
    for (let i = 0; i < notes.length; i++) {
      this._spawnVoice({ type: 'sine', freqStart: notes[i], duration: 0.22, volume: 0.09, delay: i * 0.045 });
    }
  }

  playSwoop(pitch = 1.0) {
    const p = Math.max(0.4, Math.min(2.5, Number(pitch) || 1.0));
    this._spawnVoice({ type: 'sine', freqStart: 220 * p, freqEnd: 620 * p, duration: 0.22, volume: 0.13 });
  }

  playCountdownTick(urgent = false) {
    this._spawnVoice({
      type: urgent ? 'triangle' : 'sine',
      freqStart: urgent ? 880 : 587.33,
      duration: urgent ? 0.14 : 0.1,
      volume: urgent ? 0.15 : 0.11
    });
  }

  updateContinuous() {}
  toggleMusic() { this.musicMuted = !this.musicMuted; return this.musicMuted; }
  nextTrack() { return null; }
  prevTrack() { return null; }
  getCurrentTrack() { return null; }
  hideMusicToast() {}

  getAudioStats() {
    return {
      initialized: Boolean(this.ctx),
      muted: this.muted,
      musicMuted: this.musicMuted,
      activeVoices: this._activeVoices,
      maxVoices: this.maxVoices,
      currentTrack: null
    };
  }

  dispose() {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
    }
    this._customSounds.clear();

    if (this.ctx) {
      if (this.ctx.state !== 'closed') {
        this.ctx.close().catch(() => {});
      }
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this._noiseBuffer = null;
      this._activeVoices = 0;
    }
  }
}
