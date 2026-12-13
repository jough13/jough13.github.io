export class SoundSynth {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.muted = false;
    this.volume = 0.85;
    this._activeVoices = 0;
    this.maxVoices = 24;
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
    filterFreq = null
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

    // 5ms soft attack prevents DC click artifacts
    const attack = Math.min(0.006, dur * 0.2);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    if (filterFreq !== null) {
      filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.max(120, filterFreq), now);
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
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, Number(vol) || 0));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  playJump(pitch = 1.0) {
    const p = this._clampPitch(pitch);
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
    const p = this._clampPitch(pitch);
    this._spawnVoice({
      type: 'sine',
      freqStart: 420 * p,
      freqEnd: 880 * p,
      freqRampTime: 0.09,
      duration: 0.11,
      volume: 0.12
    });
  }

  playGrindSnap() {
    this._spawnVoice({
      type: 'sawtooth',
      freqStart: 620,
      freqEnd: 980,
      freqRampTime: 0.07,
      duration: 0.095,
      volume: 0.11,
      filterFreq: 2600
    });
  }

  playBank() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < notes.length; i++) {
      this._spawnVoice({
        type: 'triangle',
        freqStart: notes[i],
        duration: 0.16,
        volume: 0.13,
        delay: i * 0.055
      });
    }
  }

  playFraudJackpot() {
    const notes = [587.33, 880, 1174.66, 1760];
    for (let i = 0; i < notes.length; i++) {
      this._spawnVoice({
        type: 'square',
        freqStart: notes[i],
        duration: 0.22,
        volume: 0.085,
        delay: i * 0.06,
        filterFreq: 3200
      });
    }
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

    gain.gain.setValueAtTime(0.0001, now);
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

      gain.gain.setValueAtTime(0.0001, t);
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

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
      this._activeVoices = 0;
    }
  }
}
