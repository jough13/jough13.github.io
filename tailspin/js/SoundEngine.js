const AUDIO_CONFIG = {
  masterVolume: 0.85,
  sfxVolume: 0.95,
  musicVolume: 0.38,
  maxVoices: 28,
  duckLevel: 0.34,
  normalFilterHz: 18000,
  ragdollFilterHz: 680
};

// Point these URLs to your music files inside assets/ (missing files are skipped cleanly)
const DEFAULT_MUSIC_TRACKS = [
  { id: 'skate_punk', title: 'Canopy Skate Punk',   url: 'assets/audio/music/Concrete_and_Kickflips.mp3' },
  { id: 'ska_sprint', title: 'Suburban Ska Sprint', url: 'assets/audio/music/Half_Pipe_High_Score.mp3' },
  { id: 'heist_funk', title: 'Acorn Heist Funk',    url: 'assets/audio/music/Over_the_Lawn.mp3' },
  { id: 'lofi_glide', title: 'Sunset Lo-Fi Glide',  url: 'assets/audio/music/Sundial_Promenade.mp3' }
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.musicDuckGain = null;
    this.musicFilter = null;

    this.muted = false;
    this.musicMuted = false;
    this.initialized = false;
    this._disposed = false;
    this.masterVolume = AUDIO_CONFIG.masterVolume;
    this.sfxVolume = AUDIO_CONFIG.sfxVolume;
    this.musicVolume = AUDIO_CONFIG.musicVolume;

    this._activeVoices = 0;
    this.maxVoices = AUDIO_CONFIG.maxVoices;
    this._noiseBuffer = null;
    this._lastSplashTime = 0;

    // Continuous procedural loops
    this.windSrc = null;
    this.windFilter = null;
    this.windGain = null;
    this.grindSrc = null;
    this.grindFilter = null;
    this.grindGain = null;
    this.grindOsc = null;
    this.grindOscFilter = null;
    this.grindOscGain = null;

    // Cached continuous targets to minimize Web Audio param scheduling
    this._lastWindVol = -1;
    this._lastWindFreq = -1;
    this._lastGrindActive = false;
    this._lastGrindFreq = -1;
    this._lastGrindSurface = '';
    this._lastMusicMuffled = false;

    // Adaptive MP3 Music Jukebox
    this.tracks = DEFAULT_MUSIC_TRACKS.map((t) => ({ ...t }));
    this.currentTrackIdx = 0;
    this._failedTracks = new Set();
    this._loadingTrackUrl = '';
    this._musicExhausted = false;
    this._musicStarted = false;
    this._musicAudio = null;
    this._musicSourceNode = null;
    this._musicUsesWebAudio = false;
    this._musicPauseTimer = 0;
    this._duckTimer = 0;
    this._duckFactor = 1.0;
    this._onMusicStateChange = null;

    // Bound media element handlers for clean teardown
    this._onMusicPlaying = null;
    this._onMusicEnded = null;
    this._onMusicError = null;

    // Lightweight self-contained Now-Playing toast & cached DOM refs
    this.toastEnabled = true;
    this._musicToastEl = null;
    this._musicToastTimer = 0;
    this._hudEl = null;
    this._wardrobeEl = null;
    this._splashEl = null;
    this._runCompleteEl = null;

    // Reusable zero-GC telemetry snapshot
    this._audioStats = {
      initialized: false,
      muted: false,
      musicMuted: false,
      activeVoices: 0,
      maxVoices: AUDIO_CONFIG.maxVoices,
      currentTrack: null
    };

    // Custom procedural sound registry (extensible by parks & plugins)
    this._customSounds = new Map();
    this.chimeScale = [1.0, 1.122, 1.26, 1.498, 1.682, 2.0, 2.245, 2.52, 2.997, 3.364];

    this._onVisibilityChange = this._handleVisibilityChange.bind(this);
    this._onKeyDown = this._handleMusicHotkeys.bind(this);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown);
    }
  }

  _clampPitch(pitch, min = 0.25, max = 4.0) {
    const n = Number(pitch);
    if (!Number.isFinite(n)) return 1.0;
    return Math.max(min, Math.min(max, n));
  }

  _jitter(amount = 0.04) {
    return 1 + (Math.random() * 2 - 1) * amount;
  }

  _isReady() {
    return Boolean(
      !this._disposed &&
      this.initialized &&
      this.ctx &&
      this.sfxGain &&
      !this.muted &&
      this.ctx.state === 'running' &&
      this._activeVoices < this.maxVoices
    );
  }

  _isHudHidden() {
    if (!this._hudEl && typeof document !== 'undefined') {
      this._hudEl = document.getElementById('hud');
    }
    return Boolean(this._hudEl && this._hudEl.style.visibility === 'hidden');
  }

  setOnMusicStateChange(fn) {
    this._onMusicStateChange = typeof fn === 'function' ? fn : null;
  }

  _notifyMusicState() {
    if (!this._onMusicStateChange || this._disposed) return;
    try {
      this._onMusicStateChange(this.getCurrentTrack(), this._musicExhausted, this.musicMuted);
    } catch {
      // Ignore UI sync errors
    }
  }

  setToastEnabled(flag) {
    this.toastEnabled = Boolean(flag);
    if (!this.toastEnabled) this.hideMusicToast();
  }

  hideMusicToast() {
    if (this._musicToastTimer) {
      clearTimeout(this._musicToastTimer);
      this._musicToastTimer = 0;
    }
    if (this._musicToastEl) {
      this._musicToastEl.style.opacity = '0';
      this._musicToastEl.style.transform = 'translateY(8px)';
    }
  }

  _showMusicToast(text) {
    if (this._disposed || !this.toastEnabled || typeof document === 'undefined' || !document.body) return;
    if (this._isHudHidden()) return;
    if (!this._splashEl) this._splashEl = document.getElementById('splash-screen');
    if (this._splashEl && !this._splashEl.classList.contains('hidden')) return;

    if (!this._musicToastEl) {
      const el = document.createElement('div');
      el.id = 'tailspin-music-toast';
      el.setAttribute('role', 'status');
      el.style.cssText = [
        'position:fixed',
        'left:18px',
        'bottom:74px',
        'z-index:26',
        'pointer-events:none',
        'background:rgba(13,21,31,0.88)',
        'border:2px solid #7ee8fa',
        'border-radius:10px',
        'padding:6px 12px',
        'color:#fffbe6',
        'font:800 11px/1.25 "Segoe UI",system-ui,sans-serif',
        'letter-spacing:0.8px',
        'box-shadow:0 4px 16px rgba(0,0,0,0.35)',
        'opacity:0',
        'transform:translateY(8px)',
        'transition:opacity 0.18s ease, transform 0.2s ease'
      ].join(';');
      document.body.appendChild(el);
      this._musicToastEl = el;
    }

    const isMobile = document.body.classList.contains('mobile-mode');
    this._musicToastEl.style.bottom = isMobile ? '168px' : '74px';
    this._musicToastEl.textContent = text;
    this._musicToastEl.style.opacity = '1';
    this._musicToastEl.style.transform = 'translateY(0)';

    if (this._musicToastTimer) clearTimeout(this._musicToastTimer);
    this._musicToastTimer = window.setTimeout(() => {
      if (this._musicToastEl) {
        this._musicToastEl.style.opacity = '0';
        this._musicToastEl.style.transform = 'translateY(8px)';
      }
      this._musicToastTimer = 0;
    }, 2600);
  }

  _clearMusicPauseTimer() {
    if (this._musicPauseTimer) {
      clearTimeout(this._musicPauseTimer);
      this._musicPauseTimer = 0;
    }
  }

  _scheduleMusicPause() {
    this._clearMusicPauseTimer();
    if (!this._musicAudio || this._musicAudio.paused) return;
    if (!this._musicUsesWebAudio) {
      this._musicAudio.pause();
      return;
    }
    this._musicPauseTimer = window.setTimeout(() => {
      this._musicPauseTimer = 0;
      if (!this._disposed && this._musicAudio && (this.muted || this.musicMuted) && !this._musicAudio.paused) {
        this._musicAudio.pause();
      }
    }, 120);
  }

  unlock() {
    if (this._disposed) return;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;

      // Soft limiter prevents digital clipping when big combos & chaos SFX overlap
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.12;

      // Separate SFX and Music sub-buses
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;

      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = AUDIO_CONFIG.normalFilterHz;
      this.musicFilter.Q.value = 0.7;

      this.musicDuckGain = this.ctx.createGain();
      this.musicDuckGain.gain.value = 1.0;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicMuted ? 0 : this.musicVolume;

      this.sfxGain.connect(this.masterGain);
      this.musicFilter.connect(this.musicDuckGain).connect(this.musicGain).connect(this.masterGain);
      this.masterGain.connect(this.compressor).connect(this.ctx.destination);

      this._initContinuousLoops();
      this.initialized = true;
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this._musicStarted && !this._musicExhausted && this.tracks.length > 0) {
      this._musicStarted = true;
      this._startMusicTrack(this.currentTrackIdx);
    } else if (this._musicAudio && !this.muted && !this.musicMuted && this._musicAudio.paused && !this._musicExhausted) {
      this._clearMusicPauseTimer();
      this._musicAudio.play().catch(() => {});
    }
  }

  _handleVisibilityChange() {
    if (this._disposed || !this.ctx) return;
    if (document.hidden) {
      this._clearMusicPauseTimer();
      if (this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
      if (this._musicAudio && !this._musicAudio.paused) this._musicAudio.pause();
    } else if (!this.muted) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this._musicAudio && !this.musicMuted && !this._musicExhausted && this._musicStarted) {
        this._musicAudio.play().catch(() => {});
      }
    }
  }

  _handleMusicHotkeys(e) {
    if (this._disposed || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    const tag = target && target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable)) return;

    if (!this._splashEl) this._splashEl = document.getElementById('splash-screen');
    if (this._splashEl && !this._splashEl.classList.contains('hidden')) return;

    if (!this._wardrobeEl) this._wardrobeEl = document.getElementById('wardrobe-modal');
    if (this._wardrobeEl && this._wardrobeEl.classList.contains('visible')) return;

    if (!this._runCompleteEl) this._runCompleteEl = document.getElementById('run-complete-modal');
    if (this._runCompleteEl && this._runCompleteEl.classList.contains('visible')) return;

    if (e.code === 'KeyN') {
      this.unlock();
      const track = e.shiftKey ? this.prevTrack() : this.nextTrack();
      if (track) {
        this._showMusicToast(`🎵 ${track.title.toUpperCase()} [N/B]`);
      } else {
        this._showMusicToast('🎵 NO MUSIC FILES FOUND IN assets/audio/music/');
      }
    } else if (e.code === 'KeyB') {
      this.unlock();
      const isOff = this.toggleMusic();
      const cur = this.getCurrentTrack();
      this._showMusicToast(
        isOff
          ? '🎵 MUSIC: OFF [B]'
          : (cur ? `🎵 MUSIC: ON — ${cur.title.toUpperCase()}` : '🎵 MUSIC: ON [B]')
      );
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      if (!this.muted && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.025);
    }
    this._syncFallbackMusicVolume();
    if (this.muted) {
      this._scheduleMusicPause();
    } else if (!this.musicMuted && this._musicAudio && this._musicAudio.paused && !this._musicExhausted && this._musicStarted) {
      this._clearMusicPauseTimer();
      this._musicAudio.play().catch(() => {});
    }
    this._notifyMusicState();
    return this.muted;
  }

  toggleMusic() {
    this.musicMuted = !this.musicMuted;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicMuted ? 0 : this.musicVolume, this.ctx.currentTime, 0.035);
    }
    this._syncFallbackMusicVolume();
    if (this.musicMuted) {
      this._scheduleMusicPause();
    } else if (!this.muted && this._musicAudio && this._musicAudio.paused && !this._musicExhausted) {
      this._clearMusicPauseTimer();
      this._musicAudio.play().catch(() => {});
    }
    this._notifyMusicState();
    return this.musicMuted;
  }

  setMasterVolume(vol) {
    const n = Number(vol);
    if (!Number.isFinite(n)) return;
    this.masterVolume = Math.max(0, Math.min(1, n));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.025);
    }
    this._syncFallbackMusicVolume();
  }

  setSfxVolume(vol) {
    const n = Number(vol);
    if (!Number.isFinite(n)) return;
    this.sfxVolume = Math.max(0, Math.min(1, n));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.025);
    }
  }

  setMusicVolume(vol) {
    const n = Number(vol);
    if (!Number.isFinite(n)) return;
    this.musicVolume = Math.max(0, Math.min(1, n));
    if (this.musicGain && this.ctx && !this.musicMuted) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.04);
    }
    this._syncFallbackMusicVolume();
  }

  getAudioStats() {
    const s = this._audioStats;
    s.initialized = this.initialized;
    s.muted = this.muted;
    s.musicMuted = this.musicMuted;
    s.activeVoices = this._activeVoices;
    s.maxVoices = this.maxVoices;
    s.currentTrack = this.getCurrentTrack();
    return s;
  }

  /* =========================================================================
   * EXTENSIBILITY API (Custom Sound Registry & Note Sequence Builder)
   * ========================================================================= */
  registerSound(name, fn) {
    if (typeof name === 'string' && name && typeof fn === 'function') {
      this._customSounds.set(name, fn);
    }
  }

  unregisterSound(name) {
    return this._customSounds.delete(name);
  }

  play(name, ...args) {
    const custom = this._customSounds.get(name);
    if (custom) return custom(this, ...args);
    const method = this[name];
    if (typeof method === 'function') return method.apply(this, args);
    return null;
  }

  spawnVoice(opts) {
    return this._spawnVoice(opts || {});
  }

  playSequence(freqs, {
    type = 'triangle',
    duration = 0.2,
    volume = 0.12,
    step = 0.055,
    filterType = null,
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
        filterType,
        filterFreq
      });
    }
  }

  /* =========================================================================
   * ADAPTIVE MP3 MUSIC JUKEBOX (Graceful fallback if MP3s are not added yet)
   * ========================================================================= */
  setTracks(trackList) {
    if (!Array.isArray(trackList)) return;
    this.tracks = trackList
      .filter((t) => t && t.url)
      .map((t, i) => ({ id: t.id || `track_${i}`, title: t.title || t.id || `Track ${i + 1}`, url: t.url }));
    this.currentTrackIdx = 0;
    this._failedTracks.clear();
    this._musicExhausted = this.tracks.length === 0;
    if (this._musicStarted && !this._musicExhausted) {
      this._startMusicTrack(0);
    } else {
      this._notifyMusicState();
    }
  }

  registerTrack(track) {
    if (!track || !track.url) return;
    const id = track.id || `track_${this.tracks.length}`;
    const existing = this.tracks.findIndex((t) => t.id === id);
    const entry = { id, title: track.title || id, url: track.url };
    if (existing !== -1) this.tracks[existing] = entry;
    else this.tracks.push(entry);

    this._failedTracks.delete(entry.url);
    this._musicExhausted = false;
    this._notifyMusicState();
  }

  retryFailedTracks() {
    this._failedTracks.clear();
    this._musicExhausted = this.tracks.length === 0;
    if (this._musicStarted && !this._musicExhausted) {
      this._startMusicTrack(this.currentTrackIdx);
    } else {
      this._notifyMusicState();
    }
  }

  getCurrentTrack() {
    if (this._musicExhausted || this.tracks.length === 0) return null;
    return this.tracks[this.currentTrackIdx] || null;
  }

  playTrackById(id) {
    const idx = this.tracks.findIndex((t) => t.id === id);
    if (idx === -1) return false;
    this._startMusicTrack(idx);
    return true;
  }

  nextTrack() {
    if (this._disposed || this.tracks.length === 0 || this._musicExhausted) return null;
    const nextIdx = (this.currentTrackIdx + 1) % this.tracks.length;
    this._startMusicTrack(nextIdx);
    return this.getCurrentTrack();
  }

  prevTrack() {
    if (this._disposed || this.tracks.length === 0 || this._musicExhausted) return null;
    const prevIdx = (this.currentTrackIdx - 1 + this.tracks.length) % this.tracks.length;
    this._startMusicTrack(prevIdx);
    return this.getCurrentTrack();
  }

  _duckMusic(duration = 0.85, level = AUDIO_CONFIG.duckLevel) {
    this._duckTimer = Math.max(this._duckTimer, duration);
    this._duckFactor = Math.min(this._duckFactor, level);
    if (this.musicDuckGain && this.ctx) {
      this.musicDuckGain.gain.setTargetAtTime(this._duckFactor, this.ctx.currentTime, 0.04);
    }
    this._syncFallbackMusicVolume();
  }

  _syncFallbackMusicVolume() {
    if (!this._musicAudio || this._musicUsesWebAudio) return;
    const eff = (this.muted || this.musicMuted)
      ? 0
      : this.masterVolume * this.musicVolume * this._duckFactor;
    this._musicAudio.volume = Math.max(0, Math.min(1, eff));
  }

  _ensureMusicElement() {
    if (this._musicAudio) return this._musicAudio;

    const audio = new Audio();
    audio.preload = 'auto';
    audio.loop = false;

    const isFileProtocol = typeof window !== 'undefined' && window.location && window.location.protocol === 'file:';
    if (!isFileProtocol) {
      audio.crossOrigin = 'anonymous';
    }

    this._onMusicPlaying = () => {
      if (this._disposed) return;
      this._notifyMusicState();
      if (this.muted || this.musicMuted) return;
      const cur = this.getCurrentTrack();
      if (cur) this._showMusicToast(`🎵 ${cur.title.toUpperCase()} [N/B]`);
    };

    this._onMusicEnded = () => {
      if (this._disposed || this._musicExhausted) return;
      this.nextTrack();
    };

    this._onMusicError = () => {
      if (this._disposed) return;
      const current = this.tracks[this.currentTrackIdx];
      // Ignore stale error events from an earlier track after a rapid skip
      if (current && current.url !== this._loadingTrackUrl) return;
      if (current) this._failedTracks.add(current.url);

      // Find the next track that hasn't failed yet; if all are missing, log a clear hint once
      for (let step = 1; step <= this.tracks.length; step++) {
        const candidateIdx = (this.currentTrackIdx + step) % this.tracks.length;
        if (!this._failedTracks.has(this.tracks[candidateIdx].url)) {
          this._startMusicTrack(candidateIdx);
          return;
        }
      }
      this._musicExhausted = true;
      this._notifyMusicState();
      console.info(
        '[SoundEngine] No music tracks loaded. Update DEFAULT_MUSIC_TRACKS URLs in SoundEngine.js or place MP3s in assets/audio/music/.'
      );
    };

    audio.addEventListener('playing', this._onMusicPlaying);
    audio.addEventListener('ended', this._onMusicEnded);
    audio.addEventListener('error', this._onMusicError);

    // Route through Web Audio filter & ducking bus when served over http(s)
    if (!isFileProtocol && this.ctx && this.musicFilter) {
      try {
        this._musicSourceNode = this.ctx.createMediaElementSource(audio);
        this._musicSourceNode.connect(this.musicFilter);
        this._musicUsesWebAudio = true;
      } catch {
        this._musicUsesWebAudio = false;
      }
    }

    this._musicAudio = audio;
    this._syncFallbackMusicVolume();
    return audio;
  }

  _startMusicTrack(index) {
    if (this._disposed || this.tracks.length === 0) return;

    let chosenIdx = -1;
    for (let step = 0; step < this.tracks.length; step++) {
      const idx = (index + step) % this.tracks.length;
      if (!this._failedTracks.has(this.tracks[idx].url)) {
        chosenIdx = idx;
        break;
      }
    }

    if (chosenIdx === -1) {
      this._musicExhausted = true;
      this._notifyMusicState();
      return;
    }

    this._clearMusicPauseTimer();
    this._musicStarted = true;
    this.currentTrackIdx = chosenIdx;
    const track = this.tracks[chosenIdx];
    this._loadingTrackUrl = track.url;
    const audio = this._ensureMusicElement();

    audio.src = track.url;
    this._syncFallbackMusicVolume();
    this._notifyMusicState();

    if (!this.musicMuted && !this.muted) {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Browser autoplay block or missing asset; handled silently
        });
      }
    }
  }

  /* =========================================================================
   * INTERNAL CLICK-FREE, AUTO-DISCONNECTING VOICE BUILDER
   * ========================================================================= */
  _spawnVoice({
    type = 'sine',
    freqStart = 440,
    freqEnd = null,
    freqRampTime = null,
    duration = 0.14,
    volume = 0.12,
    delay = 0,
    filterType = null,
    filterFreq = null,
    filterQ = 1.0,
    destination = null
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
    const attack = Math.min(0.005, dur * 0.2);
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + dur);

    const targetDest = destination || this.sfxGain;
    if (filterType && filterFreq !== null) {
      filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(Math.max(80, filterFreq), now);
      filter.Q.value = filterQ;
      osc.connect(filter).connect(gain).connect(targetDest);
    } else {
      osc.connect(gain).connect(targetDest);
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

  _createWhiteNoiseBuffer(seconds = 2) {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * seconds;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  _initContinuousLoops() {
    this._noiseBuffer = this._createWhiteNoiseBuffer(2);

    this.windSrc = this.ctx.createBufferSource();
    this.windSrc.buffer = this._noiseBuffer;
    this.windSrc.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 340;
    this.windFilter.Q.value = 2.2;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;

    this.windSrc.connect(this.windFilter).connect(this.windGain).connect(this.sfxGain);
    this.windSrc.start();

    this.grindSrc = this.ctx.createBufferSource();
    this.grindSrc.buffer = this._noiseBuffer;
    this.grindSrc.loop = true;

    this.grindFilter = this.ctx.createBiquadFilter();
    this.grindFilter.type = 'bandpass';
    this.grindFilter.frequency.value = 900;
    this.grindFilter.Q.value = 5.0;

    this.grindGain = this.ctx.createGain();
    this.grindGain.gain.value = 0;

    this.grindSrc.connect(this.grindFilter).connect(this.grindGain).connect(this.sfxGain);
    this.grindSrc.start();

    this.grindOsc = this.ctx.createOscillator();
    this.grindOsc.type = 'sawtooth';
    this.grindOsc.frequency.value = 180;

    this.grindOscGain = this.ctx.createGain();
    this.grindOscGain.gain.value = 0;

    this.grindOscFilter = this.ctx.createBiquadFilter();
    this.grindOscFilter.type = 'bandpass';
    this.grindOscFilter.frequency.value = 720;
    this.grindOscFilter.Q.value = 4.0;

    this.grindOsc.connect(this.grindOscFilter).connect(this.grindOscGain).connect(this.sfxGain);
    this.grindOsc.start();
  }

  updateContinuous(dt, speed, state, splineType = null) {
    if (this._disposed || !this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    if (!Number.isFinite(dt) || !Number.isFinite(speed)) return;
    const now = this.ctx.currentTime;

    // 1. Recover smooth music ducking envelope
    if (this._duckTimer > 0) {
      this._duckTimer -= dt;
      if (this._duckTimer <= 0) {
        this._duckTimer = 0;
        this._duckFactor = 1.0;
        if (this.musicDuckGain) {
          this.musicDuckGain.gain.setTargetAtTime(1.0, now, 0.18);
        }
        this._syncFallbackMusicVolume();
      }
    }

    // 2. Dynamic ragdoll muffle on music bus (classic skate/arcade bail feel)
    const shouldMuffle = state === 'RAGDOLL';
    if (shouldMuffle !== this._lastMusicMuffled) {
      this._lastMusicMuffled = shouldMuffle;
      if (this.musicFilter) {
        this.musicFilter.frequency.setTargetAtTime(
          shouldMuffle ? AUDIO_CONFIG.ragdollFilterHz : AUDIO_CONFIG.normalFilterHz,
          now,
          0.08
        );
      }
    }

    // Silence continuous loops cleanly while muted so unmuting later never blasts stale grind/wind audio
    if (this.muted) {
      if (this._lastWindVol > 0) {
        this._lastWindVol = 0;
        this.windGain.gain.setTargetAtTime(0, now, 0.03);
      }
      if (this._lastGrindActive) {
        this._lastGrindActive = false;
        this._lastGrindFreq = -1;
        this._lastGrindSurface = '';
        this.grindGain.gain.setTargetAtTime(0, now, 0.03);
        this.grindOscGain.gain.setTargetAtTime(0, now, 0.03);
      }
      return;
    }

    // 3. Speed & glide airflow loop (snaps cleanly to 0 when idle, skips tiny deltas)
    const speedNorm = Math.min(1.4, Math.max(0, (speed - 3.5) / 22));
    const glideBoost = state === 'GLIDE' ? 0.055 : 0;
    const targetWindVol = Math.min(0.18, speedNorm * 0.11 + glideBoost);
    const targetWindFreq = 260 + speedNorm * 1350 + (state === 'GLIDE' ? 320 : 0);

    if ((targetWindVol === 0 && this._lastWindVol !== 0) || Math.abs(targetWindVol - this._lastWindVol) > 0.002) {
      this._lastWindVol = targetWindVol;
      this.windGain.gain.setTargetAtTime(targetWindVol, now, 0.06);
    }
    if (Math.abs(targetWindFreq - this._lastWindFreq) > 12) {
      this._lastWindFreq = targetWindFreq;
      this.windFilter.frequency.setTargetAtTime(targetWindFreq, now, 0.06);
    }

    // 4. 3-surface continuous grind synthesizer (metal powerline vs braided rope vs wood/vine)
    if (state === 'GRIND') {
      const surface = splineType === 'powerline'
        ? 'metal'
        : (splineType === 'clothesline' ? 'rope' : 'wood');

      let grindFreq, grindQ, grindVol, oscFreq, oscVol;
      if (surface === 'metal') {
        grindFreq = 1450 + speed * 42;
        grindQ = 9.5;
        grindVol = 0.11;
        oscFreq = 310 + speed * 7;
        oscVol = 0.055;
      } else if (surface === 'rope') {
        grindFreq = 980 + speed * 30;
        grindQ = 5.5;
        grindVol = 0.10;
        oscFreq = 215 + speed * 4.8;
        oscVol = 0.038;
      } else {
        grindFreq = 540 + speed * 24;
        grindQ = 3.0;
        grindVol = 0.13;
        oscFreq = 125 + speed * 3.5;
        oscVol = 0.032;
      }

      if (!this._lastGrindActive || surface !== this._lastGrindSurface || Math.abs(grindFreq - this._lastGrindFreq) > 18) {
        this._lastGrindActive = true;
        this._lastGrindSurface = surface;
        this._lastGrindFreq = grindFreq;
        this.grindFilter.frequency.setTargetAtTime(grindFreq, now, 0.04);
        this.grindFilter.Q.setTargetAtTime(grindQ, now, 0.04);
        this.grindGain.gain.setTargetAtTime(grindVol, now, 0.04);

        this.grindOsc.frequency.setTargetAtTime(oscFreq, now, 0.04);
        this.grindOscGain.gain.setTargetAtTime(oscVol, now, 0.04);
      }
    } else if (this._lastGrindActive) {
      this._lastGrindActive = false;
      this._lastGrindFreq = -1;
      this._lastGrindSurface = '';
      this.grindGain.gain.setTargetAtTime(0, now, 0.04);
      this.grindOscGain.gain.setTargetAtTime(0, now, 0.04);
    }
  }

  /* =========================================================================
   * PROCEDURAL SFX SUITE
   * ========================================================================= */
  playDramaStinger() {
    if (!this._isReady()) return;
    this._duckMusic(0.9, 0.36);

    const now = this.ctx.currentTime;
    const brassFreqs = [146.83, 220.0, 277.18, 349.23];

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.08);
    filter.frequency.exponentialRampToValueAtTime(650, now + 0.62);
    filter.connect(this.sfxGain);

    let remaining = 0;
    for (let i = 0; i < brassFreqs.length; i++) {
      if (this._activeVoices >= this.maxVoices) break;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(brassFreqs[i], now);
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.65);

      osc.connect(gain).connect(filter);
      this._activeVoices += 1;
      remaining += 1;
      osc.onended = () => {
        this._activeVoices = Math.max(0, this._activeVoices - 1);
        remaining -= 1;
        try {
          osc.disconnect();
          gain.disconnect();
          if (remaining <= 0) filter.disconnect();
        } catch {
          // Ignore
        }
      };

      osc.start(now);
      osc.stop(now + 0.68);
    }

    if (remaining === 0) {
      try { filter.disconnect(); } catch { /* Ignore */ }
    }

    // Low dramatic timpani boom
    this._spawnVoice({
      type: 'sine',
      freqStart: 115,
      freqEnd: 42,
      freqRampTime: 0.35,
      duration: 0.38,
      volume: 0.24
    });
  }

  playCatSwat() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.3);

    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.32);

    osc.connect(gain).connect(this.sfxGain);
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
    osc.stop(now + 0.34);
  }

  playGoalFanfare() {
    if (!this._isReady()) return;
    this._duckMusic(1.1, 0.32);
    this.playSequence([523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98], {
      type: 'triangle',
      duration: 0.38,
      volume: 0.14,
      step: 0.06
    });
  }

  playJump(pitch = 1.0) {
    const p = this._clampPitch(pitch) * this._jitter(0.03);
    this._spawnVoice({
      type: 'triangle',
      freqStart: 250 * p,
      freqEnd: 590 * p,
      freqRampTime: 0.11,
      duration: 0.13,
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

  playSwoop() {
    this._spawnVoice({
      type: 'sine',
      freqStart: 220,
      freqEnd: 780,
      freqRampTime: 0.18,
      duration: 0.22,
      volume: 0.13
    });
    this._spawnVoice({
      type: 'triangle',
      freqStart: 440,
      freqEnd: 1120,
      freqRampTime: 0.16,
      duration: 0.19,
      volume: 0.075,
      delay: 0.03
    });
  }

  playParry() {
    this._spawnVoice({
      type: 'triangle',
      freqStart: 920,
      freqEnd: 1840,
      freqRampTime: 0.09,
      duration: 0.16,
      volume: 0.14
    });
    this._spawnVoice({
      type: 'sine',
      freqStart: 2200,
      freqEnd: 1600,
      duration: 0.18,
      volume: 0.08,
      delay: 0.02
    });
  }

  playSleighChime() {
    this.playSequence([1567.98, 2093.0, 2637.02], {
      type: 'sine',
      duration: 0.24,
      volume: 0.085,
      step: 0.035
    });
  }

  playCountdownTick(urgent = false) {
    this._spawnVoice({
      type: urgent ? 'triangle' : 'sine',
      freqStart: urgent ? 880 : 620,
      freqEnd: urgent ? 940 : 620,
      duration: urgent ? 0.14 : 0.09,
      volume: urgent ? 0.14 : 0.1
    });
  }

  playComboChime(multiplier = 1) {
    if (!this._isReady()) return;
    const idx = Math.min(this.chimeScale.length - 1, Math.max(0, Math.floor(multiplier) - 1));
    const baseFreq = 392 * this.chimeScale[idx];

    this._spawnVoice({
      type: 'triangle',
      freqStart: baseFreq,
      freqEnd: baseFreq * 1.03,
      freqRampTime: 0.12,
      duration: 0.22,
      volume: 0.11
    });
    this._spawnVoice({
      type: 'sine',
      freqStart: baseFreq * 2.0,
      duration: 0.2,
      volume: 0.065
    });
  }

  playGrindSnap() {
    this._spawnVoice({
      type: 'sawtooth',
      freqStart: 640 * this._jitter(0.04),
      freqEnd: 1120,
      freqRampTime: 0.065,
      duration: 0.085,
      volume: 0.1,
      filterType: 'lowpass',
      filterFreq: 2800
    });
  }

  playAcornPickup() {
    this._spawnVoice({ type: 'sine', freqStart: 880, duration: 0.15, volume: 0.12, delay: 0 });
    this._spawnVoice({ type: 'sine', freqStart: 1318.5, duration: 0.17, volume: 0.12, delay: 0.045 });
  }

  playBank(payout = 500) {
    if (!this._isReady()) return;
    const big = payout >= 2000;
    if (big) this._duckMusic(0.75, 0.45);
    const notes = big
      ? [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98]
      : [523.25, 659.25, 783.99, 1046.5];

    this.playSequence(notes, {
      type: big ? 'triangle' : 'sine',
      duration: big ? 0.42 : 0.24,
      volume: big ? 0.13 : 0.11,
      step: 0.045
    });
  }

  playBail() {
    if (!this._isReady()) return;
    const now = this.ctx.currentTime;

    const scratch = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    scratch.type = 'sawtooth';
    scratch.frequency.setValueAtTime(980, now);
    scratch.frequency.exponentialRampToValueAtTime(240, now + 0.07);
    scratch.frequency.exponentialRampToValueAtTime(640, now + 0.12);
    scratch.frequency.exponentialRampToValueAtTime(95, now + 0.22);

    sGain.gain.setValueAtTime(0.0005, now);
    sGain.gain.linearRampToValueAtTime(0.14, now + 0.006);
    sGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.24);

    scratch.connect(sGain).connect(this.sfxGain);
    this._activeVoices += 1;
    scratch.onended = () => {
      this._activeVoices = Math.max(0, this._activeVoices - 1);
      try {
        scratch.disconnect();
        sGain.disconnect();
      } catch {
        // Ignore
      }
    };
    scratch.start(now);
    scratch.stop(now + 0.25);

    this._spawnVoice({
      type: 'sine',
      freqStart: 145,
      freqEnd: 38,
      freqRampTime: 0.2,
      duration: 0.22,
      volume: 0.24,
      delay: 0.06
    });
  }

  playFraudJackpot() {
    if (!this._isReady()) return;
    this._duckMusic(1.0, 0.32);
    this.playSequence([587.33, 880, 1174.66, 1760, 2349.3], {
      type: 'square',
      duration: 0.24,
      volume: 0.085,
      step: 0.055,
      filterType: 'lowpass',
      filterFreq: 3400
    });
  }

  playBounce(pitch = 1.0) {
    if (!this._isReady()) return;
    const p = this._clampPitch(pitch);
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155 * p, now);
    osc.frequency.exponentialRampToValueAtTime(700 * p, now + 0.13);
    osc.frequency.exponentialRampToValueAtTime(330 * p, now + 0.25);
    osc.frequency.exponentialRampToValueAtTime(600 * p, now + 0.34);

    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.36);

    osc.connect(gain).connect(this.sfxGain);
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
    osc.stop(now + 0.38);
  }

  playChatter() {
    if (!this._isReady()) return;
    this._duckMusic(0.55, 0.5);
    const baseNow = this.ctx.currentTime;

    for (let i = 0; i < 5; i++) {
      if (this._activeVoices >= this.maxVoices) break;
      const t = baseNow + i * 0.055;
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

      gain.gain.setValueAtTime(0.0005, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0005, t + 0.052);

      carrier.connect(gain).connect(this.sfxGain);
      this._activeVoices += 1;
      carrier.onended = () => {
        this._activeVoices = Math.max(0, this._activeVoices - 1);
        try {
          carrier.disconnect();
          lfo.disconnect();
          lfoGain.disconnect();
          gain.disconnect();
        } catch {
          // Ignore
        }
      };

      carrier.start(t);
      lfo.start(t);
      carrier.stop(t + 0.055);
      lfo.stop(t + 0.055);
    }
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

  playBonk(intensity = 1.0) {
    const safeInt = Math.max(0.05, Math.min(2.5, Number(intensity) || 1.0));
    const vol = Math.min(0.2, 0.06 + safeInt * 0.08);
    this._spawnVoice({
      type: 'sine',
      freqStart: 140 + Math.random() * 60,
      freqEnd: 46,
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

    // 1. Bandpass-filtered white-noise spray burst
    if (this._noiseBuffer && this._activeVoices < this.maxVoices) {
      const dur = Math.min(0.36, 0.09 + power * 0.17);
      const src = this.ctx.createBufferSource();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      src.buffer = this._noiseBuffer;
      filter.type = 'bandpass';
      const fStart = Math.max(80, (1850 - power * 420) * jit);
      const fEnd = Math.max(80, Math.max(420, (1150 - power * 380) * jit));
      filter.frequency.setValueAtTime(fStart, now);
      filter.frequency.exponentialRampToValueAtTime(fEnd, now + dur * 0.9);
      filter.Q.value = Math.max(0.9, 1.8 - power * 0.45);

      const sprayVol = Math.min(0.18, 0.038 + power * 0.095);
      gain.gain.setValueAtTime(0.0005, now);
      gain.gain.linearRampToValueAtTime(sprayVol, now + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + dur);

      src.connect(filter).connect(gain).connect(this.sfxGain);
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

      const maxOffset = Math.max(0, this._noiseBuffer.duration - dur - 0.05);
      src.start(now, Math.random() * maxOffset, dur + 0.02);
    }

    // 2. Bubbly upward water droplet plop
    const plopStart = (power >= 0.8 ? 220 : 340) * jit;
    const plopEnd = (power >= 0.8 ? 540 : 760) * jit;
    this._spawnVoice({
      type: 'sine',
      freqStart: plopStart,
      freqEnd: plopEnd,
      freqRampTime: 0.065 + power * 0.04,
      duration: 0.085 + power * 0.05,
      volume: Math.min(0.14, 0.035 + power * 0.065)
    });

    // 3. Hollow cavity plunge + trailing bubble pop on big splashdowns & cannonballs
    if (power >= 0.72) {
      this._spawnVoice({
        type: 'sine',
        freqStart: 165 * jit,
        freqEnd: 62,
        freqRampTime: 0.14,
        duration: 0.16,
        volume: Math.min(0.16, power * 0.095)
      });
      this._spawnVoice({
        type: 'sine',
        freqStart: 420 * jit,
        freqEnd: 940 * jit,
        freqRampTime: 0.055,
        duration: 0.075,
        volume: Math.min(0.085, power * 0.05),
        delay: 0.055
      });
    }
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this._onMusicStateChange = null;

    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown);
    }
    this._customSounds.clear();
    this._clearMusicPauseTimer();

    if (this._musicToastTimer) {
      clearTimeout(this._musicToastTimer);
      this._musicToastTimer = 0;
    }
    if (this._musicToastEl && this._musicToastEl.parentNode) {
      this._musicToastEl.parentNode.removeChild(this._musicToastEl);
      this._musicToastEl = null;
    }

    if (this._musicAudio) {
      if (this._onMusicPlaying) this._musicAudio.removeEventListener('playing', this._onMusicPlaying);
      if (this._onMusicEnded) this._musicAudio.removeEventListener('ended', this._onMusicEnded);
      if (this._onMusicError) this._musicAudio.removeEventListener('error', this._onMusicError);
      this._musicAudio.pause();
      this._musicAudio.removeAttribute('src');
      this._musicAudio.load();
      this._musicAudio = null;
    }
    this._onMusicPlaying = null;
    this._onMusicEnded = null;
    this._onMusicError = null;

    for (const node of [
      this.windSrc, this.windFilter, this.windGain,
      this.grindSrc, this.grindFilter, this.grindGain,
      this.grindOsc, this.grindOscFilter, this.grindOscGain,
      this._musicSourceNode
    ]) {
      if (node) {
        if (typeof node.stop === 'function') {
          try { node.stop(); } catch { /* Ignore */ }
        }
        try { node.disconnect(); } catch { /* Ignore */ }
      }
    }

    this.windSrc = null;
    this.windFilter = null;
    this.windGain = null;
    this.grindSrc = null;
    this.grindFilter = null;
    this.grindGain = null;
    this.grindOsc = null;
    this.grindOscFilter = null;
    this.grindOscGain = null;
    this._musicSourceNode = null;
    this._noiseBuffer = null;

    if (this.ctx) {
      if (this.ctx.state !== 'closed') {
        this.ctx.close().catch(() => {});
      }
      this.ctx = null;
    }

    this.masterGain = null;
    this.compressor = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.musicDuckGain = null;
    this.musicFilter = null;

    this._hudEl = null;
    this._wardrobeEl = null;
    this._splashEl = null;
    this._runCompleteEl = null;
    this._audioStats.currentTrack = null;
    this.initialized = false;
    this._activeVoices = 0;
  }
}
