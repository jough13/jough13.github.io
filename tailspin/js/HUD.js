const clamp = (val, min, max) => (val < min ? min : (val > max ? max : val));

const DEFAULT_PORTRAITS = {
  barnaby: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#3a1c28"/>
    <polygon points="10,24 18,6 26,20" fill="#7c4728"/>
    <polygon points="54,24 46,6 38,20" fill="#7c4728"/>
    <circle cx="32" cy="37" r="21" fill="#8f532d"/>
    <ellipse cx="22" cy="44" rx="9" ry="7" fill="#f3d9b1"/>
    <ellipse cx="42" cy="44" rx="9" ry="7" fill="#f3d9b1"/>
    <rect x="12" y="18" width="40" height="8" rx="3" fill="#e63946"/>
    <polygon points="48,22 61,16 58,26" fill="#e63946"/>
    <circle cx="23" cy="34" r="4" fill="#111"/>
    <circle cx="41" cy="34" r="4" fill="#111"/>
    <circle cx="41" cy="34" r="7" fill="none" stroke="#ffd700" stroke-width="2"/>
    <line x1="17" y1="27" x2="29" y2="31" stroke="#220e06" stroke-width="3.2" stroke-linecap="round"/>
    <line x1="47" y1="27" x2="35" y2="31" stroke="#220e06" stroke-width="3.2" stroke-linecap="round"/>
    <polygon points="29,40 35,40 32,44" fill="#2a160c"/>
    <path d="M 24 50 Q 32 45 40 50" fill="none" stroke="#2a160c" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,

  duchess: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#2b1940"/>
    <polygon points="12,26 19,8 27,22" fill="#d8dde6"/>
    <polygon points="52,26 45,8 37,22" fill="#d8dde6"/>
    <circle cx="32" cy="38" r="20" fill="#f2f5fa"/>
    <polygon points="20,18 25,8 32,15 39,8 44,18" fill="#ffd700" stroke="#b8860b" stroke-width="1.5"/>
    <path d="M 14 52 Q 32 62 50 52 L 50 64 L 14 64 Z" fill="#9b5de5"/>
    <path d="M 18 33 Q 23 30 28 33" fill="none" stroke="#222" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M 36 33 Q 41 30 46 33" fill="none" stroke="#222" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="23" cy="35" r="2.6" fill="#222"/>
    <circle cx="41" cy="35" r="2.6" fill="#222"/>
    <polygon points="30,41 34,41 32,44" fill="#e5989b"/>
    <path d="M 27 49 Q 32 47 37 49" fill="none" stroke="#9e2a2b" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`,

  greg: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#172a3a"/>
    <circle cx="32" cy="37" r="22" fill="#1d2229"/>
    <path d="M 14 52 Q 32 60 50 52 L 52 64 L 12 64 Z" fill="#00d4ff"/>
    <circle cx="22" cy="31" r="6.5" fill="#ffffff"/>
    <circle cx="42" cy="31" r="6.5" fill="#ffffff"/>
    <circle cx="23" cy="31" r="2.6" fill="#000000"/>
    <circle cx="41" cy="31" r="2.6" fill="#000000"/>
    <line x1="15" y1="25" x2="29" y2="25" stroke="#1d2229" stroke-width="4"/>
    <line x1="35" y1="25" x2="49" y2="25" stroke="#1d2229" stroke-width="4"/>
    <polygon points="24,38 40,38 32,53" fill="#ffbe0b" stroke="#c77d00" stroke-width="1.5"/>
  </svg>`,

  mittens: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#1f3326"/>
    <polygon points="9,28 13,7 27,20" fill="#f28c28"/>
    <polygon points="55,28 51,7 37,20" fill="#f28c28"/>
    <polygon points="13,24 16,12 24,20" fill="#ffcad4"/>
    <polygon points="51,24 48,12 40,20" fill="#ffcad4"/>
    <ellipse cx="32" cy="39" rx="23" ry="19" fill="#f28c28"/>
    <path d="M 28 20 L 30 28 M 32 19 L 32 28 M 36 20 L 34 28" stroke="#b8530b" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="22" cy="36" r="5" fill="#d9ed92"/>
    <circle cx="42" cy="36" r="5" fill="#d9ed92"/>
    <ellipse cx="22" cy="36" rx="1.6" ry="4" fill="#111"/>
    <ellipse cx="42" cy="36" rx="1.6" ry="4" fill="#111"/>
    <line x1="16" y1="30" x2="28" y2="33" stroke="#7a3204" stroke-width="2.8" stroke-linecap="round"/>
    <line x1="48" y1="30" x2="36" y2="33" stroke="#7a3204" stroke-width="2.8" stroke-linecap="round"/>
    <polygon points="29,43 35,43 32,46" fill="#ff758f"/>
    <path d="M 26 50 Q 32 47 38 50" fill="none" stroke="#5c2404" stroke-width="2.2" stroke-linecap="round"/>
    <rect x="16" y="55" width="32" height="5" rx="2" fill="#38b000"/>
    <circle cx="32" cy="59" r="4" fill="#ffd700"/>
  </svg>`,

  hoa: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#2b161b"/>
    <rect x="27" y="9" width="10" height="10" rx="3" fill="#ff7b00"/>
    <rect x="10" y="21" width="44" height="28" rx="8" fill="#d62828"/>
    <rect x="8" y="45" width="48" height="9" rx="3" fill="#20262e"/>
    <rect x="17" y="29" width="11" height="7" fill="#ffffff"/>
    <rect x="36" y="29" width="11" height="7" fill="#ffffff"/>
    <rect x="21" y="31" width="4" height="4" fill="#111116"/>
    <rect x="39" y="31" width="4" height="4" fill="#111116"/>
    <line x1="15" y1="25" x2="29" y2="29" stroke="#20262e" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="49" y1="25" x2="35" y2="29" stroke="#20262e" stroke-width="3.5" stroke-linecap="round"/>
  </svg>`
};

const DEFAULT_STATE_STYLES = {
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

const BACKYARD_CHATTER_PHRASES = [
  'CHKK-CHKK!!', 'SKREEE!!', 'MY ACORNS!!', 'KRR-KRR-KRR!!',
  'CHAOS MODE!!', 'NO HOA!!', 'CANOPY KING!!', 'TAILSPIN!!'
];

const CHRISTMAS_CHATTER_PHRASES = [
  'HO-HO-CHAOS!!', 'MY COCOA!!', 'NAUGHTY LIST!!', 'CHKK-CHKK!!',
  'SNOW DAY!!', 'JINGLE BELLS!!', 'COASTER KING!!', 'TAILSPIN!!'
];

const RUN_RANKS = [
  { min: 60000, title: 'CANOPY DEITY' },
  { min: 35000, title: 'APEX MENACE' },
  { min: 20000, title: 'ACORN TYCOON' },
  { min: 10000, title: 'ROOFTOP BANDIT' },
  { min: 4000,  title: 'BACKYARD RASCAL' },
  { min: 0,     title: 'PARK ROOKIE' }
];

export class HUD {
  constructor() {
    this._bindDomRefs();

    // Extensible registries
    this.portraits = { ...DEFAULT_PORTRAITS };
    this.stateStyles = { ...DEFAULT_STATE_STYLES };
    this.chatterPhrases = BACKYARD_CHATTER_PHRASES.slice();
    this.runRanks = RUN_RANKS.slice();
    this._lastChatterIdx = -1;
    this._activeCustomThemeClass = null;

    // Pooled checklist rows, reusable Set & notification queues
    this._checklistRows = new Map();
    this._seenGoalIds = new Set();
    this._lastChecklistProgress = '';
    this._lastGoalTapeSig = '';
    this._bannerQueue = [];
    this._toastQueue = [];
    this._lastPortraitId = '';
    this._cleanupFns = [];

    this.minimalMode = false;
    this._isPlaying = false;
    this._frontendActive = true;
    this._isScoreAttack = false;
    this._lastChromeMinimal = null;
    this._lastChromeBrandHidden = null;
    this._huntTiles = [];
    this._lastNutsComplete = null;
    this.nutsTilesWrap = null;

    this._mountSpecialMeter();
    this._mountNutsTracker();
    this._setupMinimalControls();

    if (this.checklistToggle && this.checklistPanel) {
      this.checklistToggle.setAttribute('aria-expanded', String(!this.checklistPanel.classList.contains('collapsed')));
    }

    this.displaySpeed = 0;
    this.displayTotalScore = 0;
    this.displaySpecial = 0;
    this.chatterTimer = 0;
    this.flashTimer = 0;
    this.dramaTimer = 0;
    this.toastTimer = 0;
    this.pulseTimer = 0;

    // Numeric dirty-checking cache for zero steady-state allocations & DOM writes at 60 FPS
    this._cache = {
      speedInt: -1,
      speedBarKey: -1,
      speedTurbo: false,
      scoreInt: -1,
      bestInt: -1,
      bestMode: null,
      acornCollected: -1,
      acornTotal: -1,
      lightLabel: '',
      specialActive: null,
      specialBarKey: -1,
      specialPctKey: -1,
      state: '',
      wallVisible: false,
      wallScaleKey: -1,
      balanceVisible: false,
      balanceKey: NaN,
      balanceDanger: false,
      comboVisible: false,
      comboBase: -1,
      comboMult: -1,
      comboDrama: null,
      comboPending: -1,
      comboChainLen: -1,
      comboChainLast: '',
      comboChainText: '',
      comboTier: 0,
      linkVisible: false,
      linkScaleKey: -1,
      heatVisible: false,
      heatChase: false,
      heatText: '',
      heatBarKey: -1,
      timerSec: -1,
      timerUrgent: null
    };
  }

  _bindDomRefs() {
    const byId = (id) => document.getElementById(id);

    this.hudRoot = byId('hud');
    this.statePanel = document.querySelector('.state-panel');
    this.stateBadge = byId('state-badge');
    this.stateDot = byId('state-dot');
    this.stateText = byId('state-text');
    this.speedValue = byId('speed-value');
    this.speedBarFill = byId('speed-bar-fill');
    this.wallrunWrap = byId('wallrun-bar-wrap');
    this.wallrunBar = byId('wallrun-bar');
    this.chatterPop = byId('chatter-pop');
    this.reticle = byId('reticle');
    this.pauseOverlay = byId('pause-overlay');
    this.startBestLine = byId('start-best-line');
    this.wardrobeModal = byId('wardrobe-modal');
    this.totalScoreEl = byId('total-score');
    this.bestScoreEl = byId('best-score');
    this.acornCountEl = byId('acorn-count');
    this.acornTotalEl = byId('acorn-total');

    this.brandBlock = document.querySelector('.brand-block');
    this.brandSub = document.querySelector('.brand-sub');
    this.quickPills = document.querySelector('.quick-pills');
    this.wardrobeBtn = byId('wardrobe-btn');
    this.menuBtn = byId('menu-btn');
    this.themeMeta = document.querySelector('meta[name="theme-color"]');

    this.muteBtn = byId('mute-btn');
    this.muteIcon = byId('mute-icon');
    this.muteLabel = byId('mute-label');
    this.camBtn = byId('cam-btn');
    this.camLabel = byId('cam-label');
    this.lightBtn = byId('light-btn');
    this.lightLabel = byId('light-label');
    this.modeBtn = byId('mode-btn');
    this.modeLabel = byId('mode-label');
    this.parkBtn = byId('park-btn');
    this.parkLabel = byId('park-label');

    this.timerPill = byId('timer-pill');
    this.timerValue = byId('timer-value');
    this.runModal = byId('run-complete-modal');
    this.runBadge = byId('run-badge');
    this.runFinalScore = byId('run-final-score');
    this.runHighScore = byId('run-high-score');
    this.runStatCombo = byId('run-stat-combo');
    this.runStatChain = byId('run-stat-chain');
    this.runStatGoals = byId('run-stat-goals');
    this.runStatAcorns = byId('run-stat-acorns');

    this.goalTapeTitle = byId('mm-goal-tape-title');
    this.goalTapeList = byId('mm-goal-tape-list');

    this.dramaToast = byId('drama-toast');
    this.dramaPortrait = byId('drama-portrait');
    this.dramaSpeaker = byId('drama-speaker');
    this.dramaRole = byId('drama-role');
    this.dramaQuote = byId('drama-quote');
    this.heatPanel = byId('heat-panel');
    this.heatRival = byId('heat-rival');
    this.heatBarFill = byId('heat-bar-fill');

    this.checklistPanel = byId('checklist-panel');
    this.checklistToggle = byId('checklist-toggle');
    this.checklistTitleEl = this.checklistToggle ? this.checklistToggle.querySelector('.cl-title') : null;
    this.checklistItemsEl = byId('checklist-items');
    this.checklistProgressEl = byId('cl-progress');

    this.balanceWrap = byId('balance-wrap');
    this.balanceNeedle = byId('balance-needle');
    this.balanceNeedlePoly = this.balanceNeedle ? this.balanceNeedle.querySelector('polygon') : null;
    this.comboTicker = byId('combo-ticker');
    this.comboBaseEl = byId('combo-base');
    this.comboMultEl = byId('combo-mult');
    this.comboDramaTag = byId('combo-drama-tag');
    this.comboTotalEl = byId('combo-total');
    this.comboChainEl = byId('combo-chain');
    this.linkBarWrap = byId('link-bar-wrap');
    this.linkBar = byId('link-bar');
    this.comboFlash = byId('combo-flash');
    this.dramaBanner = byId('drama-banner');
    this.dramaTag = byId('drama-tag');
    this.dramaTitle = byId('drama-title');
    this.dramaSub = byId('drama-sub');
  }

  _on(target, type, fn) {
    if (!target) return;
    target.addEventListener(type, fn);
    this._cleanupFns.push(() => target.removeEventListener(type, fn));
  }

  _setupMinimalControls() {
    // Pressing H during active play toggles Zen Minimal HUD Mode (keeps Score, Combo, Balance, Speed & Pause access!)
    this._on(window, 'keydown', (e) => {
      if (e.code !== 'KeyH' || e.repeat) return;
      if (!this._isPlaying || this._frontendActive) return;
      if (this.hudRoot && this.hudRoot.style.visibility === 'hidden') return; // Ignore during Photo Mode!
      const target = e.target;
      const tag = target && target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable)) return;
      if (this.wardrobeModal && this.wardrobeModal.classList.contains('visible')) return;
      if (this.runModal && this.runModal.classList.contains('visible')) return;
      if (this.pauseOverlay && !this.pauseOverlay.classList.contains('hidden')) return;

      this.setMinimalMode(!this.minimalMode);
      if (this.flashTimer <= 0) {
        this._triggerComboFlash('bank', this.minimalMode ? 'MINIMAL HUD [H]' : 'FULL HUD [H]', 0.85);
      }
    });
  }

  _syncChromeVisibility() {
    const brandHidden = this.minimalMode || this._isPlaying;
    if (brandHidden !== this._lastChromeBrandHidden) {
      this._lastChromeBrandHidden = brandHidden;
      if (this.brandBlock) {
        this.brandBlock.style.display = brandHidden ? 'none' : '';
      }
    }

    if (this.minimalMode !== this._lastChromeMinimal) {
      this._lastChromeMinimal = this.minimalMode;
      const hideMinimal = this.minimalMode ? 'none' : '';
      if (this.checklistPanel) this.checklistPanel.style.display = hideMinimal;
      if (this.wardrobeBtn) this.wardrobeBtn.style.display = hideMinimal;
      if (this.nutsTracker) this.nutsTracker.style.display = hideMinimal;
      if (this.statePanel) this.statePanel.style.display = hideMinimal;
    }
  }

  setFrontendActive(flag) {
    this._frontendActive = Boolean(flag);
    document.body.classList.toggle('frontend-active', this._frontendActive);
    if (this._frontendActive) {
      this.clearTransientNotifications();
    }
  }

  setVisible(flag) {
    if (this.hudRoot) {
      this.hudRoot.style.display = flag ? '' : 'none';
    }
  }

  setMinimalMode(flag) {
    this.minimalMode = Boolean(flag);
    this._syncChromeVisibility();
  }

  /* =========================================================================
   * EXTENSIBILITY API
   * ========================================================================= */
  registerPortrait(id, svgMarkup) {
    if (typeof id === 'string' && id && typeof svgMarkup === 'string') {
      this.portraits[id] = svgMarkup;
      if (this._lastPortraitId === id) this._lastPortraitId = '';
    }
  }

  registerStateStyle(key, label, color) {
    if (typeof key === 'string' && key) {
      this.stateStyles[key] = { label: String(label || key), color: String(color || '#ffba42') };
    }
  }

  registerChatterPhrases(phrases) {
    if (Array.isArray(phrases) && phrases.length > 0) {
      this.chatterPhrases = phrases.map((p) => String(p));
      this._lastChatterIdx = -1;
    }
  }

  registerRunRanks(ranks) {
    if (!Array.isArray(ranks) || ranks.length === 0) return;
    this.runRanks = ranks
      .filter((r) => r && Number.isFinite(Number(r.min)))
      .map((r) => ({ min: Number(r.min), title: String(r.title || 'PARK ROOKIE') }))
      .sort((a, b) => b.min - a.min);
  }

  showStatusFlash(text, style = 'bank', duration = 1.0) {
    this._triggerComboFlash(style === 'bail' ? 'bail' : 'bank', String(text || ''), duration);
  }

  clearTransientNotifications() {
    this._bannerQueue.length = 0;
    this._toastQueue.length = 0;
    this.dramaTimer = 0;
    this.toastTimer = 0;
    this.chatterTimer = 0;
    this.flashTimer = 0;
    this.pulseTimer = 0;
    if (this.dramaBanner) this.dramaBanner.classList.remove('active');
    if (this.dramaToast) this.dramaToast.classList.remove('active');
    if (this.chatterPop) this.chatterPop.classList.remove('active');
    if (this.comboFlash) this.comboFlash.className = '';
    if (this.comboTicker) this.comboTicker.classList.remove('pulse');
  }

  _mountSpecialMeter() {
    const speedPanel = document.querySelector('.speed-panel');
    const existing = document.getElementById('special-panel');
    if (existing) {
      this.specialPanel = existing;
      this.specialTitle = document.getElementById('special-title');
      this.specialPct = document.getElementById('special-pct');
      this.specialBarFill = document.getElementById('special-bar-fill');
      this._rightTelemetryWrap = existing.parentElement;
      this._speedPanelEl = speedPanel;
      return;
    }

    if (!speedPanel || !speedPanel.parentElement) return;

    const wrap = document.createElement('div');
    wrap.className = 'right-telemetry';
    speedPanel.parentElement.insertBefore(wrap, speedPanel);

    const specialPanel = document.createElement('div');
    specialPanel.id = 'special-panel';
    specialPanel.innerHTML = `
      <div class="special-header">
        <span id="special-title">GOING NUTS</span>
        <span id="special-pct">0%</span>
      </div>
      <div class="special-bar-bg">
        <div id="special-bar-fill"></div>
      </div>
      <div id="special-hints">
        <span class="kbd">1</span> 900 Vortex &nbsp; <span class="kbd">2</span> T-Pose
      </div>
    `;

    wrap.appendChild(specialPanel);
    wrap.appendChild(speedPanel);

    this._rightTelemetryWrap = wrap;
    this._speedPanelEl = speedPanel;
    this.specialPanel = specialPanel;
    this.specialTitle = document.getElementById('special-title');
    this.specialPct = document.getElementById('special-pct');
    this.specialBarFill = document.getElementById('special-bar-fill');
  }

  _mountNutsTracker() {
    const existing = document.getElementById('nuts-tracker');
    if (existing) {
      this.nutsTracker = existing;
      this.nutsRewardEl = document.getElementById('nuts-reward');
      this.nutsTilesWrap = existing.querySelector('.nuts-tiles');
      this._indexHuntTiles(existing);
      return;
    }

    const statsRow = document.querySelector('.stats-row');
    if (!statsRow || !statsRow.parentElement) return;

    const tracker = document.createElement('div');
    tracker.id = 'nuts-tracker';
    tracker.innerHTML = `
      <span class="nuts-label">HUNT</span>
      <div class="nuts-tiles">
        <span class="nuts-tile" data-letter="N">N</span>
        <span class="nuts-tile" data-letter="U">U</span>
        <span class="nuts-tile" data-letter="T">T</span>
        <span class="nuts-tile" data-letter="S">S</span>
      </div>
      <span id="nuts-reward">+10K</span>
    `;

    statsRow.insertAdjacentElement('afterend', tracker);
    this.nutsTracker = tracker;
    this.nutsRewardEl = document.getElementById('nuts-reward');
    this.nutsTilesWrap = tracker.querySelector('.nuts-tiles');
    this._indexHuntTiles(tracker);
  }

  _indexHuntTiles(tracker) {
    this._huntTiles = [];
    this.nutsTiles = {};
    this._lastNutsComplete = null;
    const els = tracker.querySelectorAll('.nuts-tile');
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      const ch = el.dataset.letter || el.textContent || '';
      this._huntTiles.push({ char: ch, el, lastGot: false });
      if (ch) this.nutsTiles[ch] = el;
    }
  }

  setHuntWord(word = 'NUTS', rewardLabel = '+10K') {
    if (!this.nutsTracker || !this.nutsTilesWrap) return;
    const chars = String(word).toUpperCase().replace(/\s+/g, '').split('').slice(0, 6);
    const tileEls = Array.from(this.nutsTilesWrap.querySelectorAll('.nuts-tile'));

    while (tileEls.length < chars.length) {
      const span = document.createElement('span');
      span.className = 'nuts-tile';
      this.nutsTilesWrap.appendChild(span);
      tileEls.push(span);
    }

    this._huntTiles = [];
    this.nutsTiles = {};
    this._lastNutsComplete = false;

    for (let i = 0; i < tileEls.length; i++) {
      const el = tileEls[i];
      const ch = chars[i] || '';
      el.dataset.letter = ch;
      el.textContent = ch;
      el.classList.remove('collected');
      el.style.display = ch ? '' : 'none';
      if (ch) {
        this._huntTiles.push({ char: ch, el, lastGot: false });
        this.nutsTiles[ch] = el;
      }
    }

    if (this.nutsRewardEl && rewardLabel) {
      this.nutsRewardEl.textContent = String(rewardLabel);
    }
    this.nutsTracker.classList.remove('complete');
  }

  setNutsLetters(letterState) {
    if (!this._huntTiles.length || !letterState) return;
    const isArray = Array.isArray(letterState);
    let allDone = true;

    for (let i = 0; i < this._huntTiles.length; i++) {
      const tile = this._huntTiles[i];
      const got = isArray ? Boolean(letterState[i]) : Boolean(letterState[tile.char]);
      if (!got) allDone = false;
      if (got !== tile.lastGot) {
        tile.lastGot = got;
        tile.el.classList.toggle('collected', got);
      }
    }

    if (this.nutsTracker && allDone !== this._lastNutsComplete) {
      this._lastNutsComplete = allDone;
      this.nutsTracker.classList.toggle('complete', allDone);
    }
  }

  /**
   * Accepts either `boolean` (isChristmas) or a custom park theme config object.
   */
  setParkTheme(themeOrIsChristmas) {
    const isConfigObj = themeOrIsChristmas && typeof themeOrIsChristmas === 'object';
    const xmas = isConfigObj ? Boolean(themeOrIsChristmas.isChristmas) : Boolean(themeOrIsChristmas);

    document.body.classList.toggle('theme-christmas', xmas);
    if (this._activeCustomThemeClass) {
      document.body.classList.remove(this._activeCustomThemeClass);
      this._activeCustomThemeClass = null;
    }
    if (isConfigObj && themeOrIsChristmas.themeClass) {
      this._activeCustomThemeClass = String(themeOrIsChristmas.themeClass);
      document.body.classList.add(this._activeCustomThemeClass);
    }

    this.clearTransientNotifications();

    const themeColor = isConfigObj && themeOrIsChristmas.themeColor
      ? themeOrIsChristmas.themeColor
      : (xmas ? '#0d1736' : '#67c5ff');
    const subtitle = isConfigObj && themeOrIsChristmas.subtitle
      ? themeOrIsChristmas.subtitle
      : (xmas ? 'WINTER WONDERLAND // CHRISTMAS TOWN' : 'DEFINITIVE // CANOPY DRAMA');
    const checklistTitle = isConfigObj && themeOrIsChristmas.checklistTitle
      ? themeOrIsChristmas.checklistTitle
      : (xmas ? '🎄 CHRISTMAS TOWN GOALS' : '📋 CANOPY DRAMA GOALS');
    const parkLabel = isConfigObj && themeOrIsChristmas.parkLabel
      ? themeOrIsChristmas.parkLabel
      : (xmas ? '🎄 XMAS TOWN' : '☀️ BACKYARD');

    if (this.themeMeta) this.themeMeta.setAttribute('content', themeColor);
    if (this.brandSub) this.brandSub.textContent = subtitle;
    if (this.checklistTitleEl) this.checklistTitleEl.textContent = checklistTitle;
    if (this.goalTapeTitle) this.goalTapeTitle.textContent = checklistTitle;
    if (this.parkLabel) this.parkLabel.textContent = parkLabel;
    if (this.parkBtn) this.parkBtn.classList.toggle('active', xmas || Boolean(this._activeCustomThemeClass));

    if (isConfigObj && Array.isArray(themeOrIsChristmas.chatterPhrases) && themeOrIsChristmas.chatterPhrases.length > 0) {
      this.chatterPhrases = themeOrIsChristmas.chatterPhrases.map((p) => String(p));
    } else {
      this.chatterPhrases = (xmas ? CHRISTMAS_CHATTER_PHRASES : BACKYARD_CHATTER_PHRASES).slice();
    }
    this._lastChatterIdx = -1;
  }

  setPointerLocked(locked, showReticle = locked) {
    this._isPlaying = Boolean(locked);
    const modalVisible = Boolean(this.runModal && this.runModal.classList.contains('visible'));
    const wardrobeVisible = Boolean(this.wardrobeModal && this.wardrobeModal.classList.contains('visible'));

    if (this.reticle) {
      this.reticle.classList.toggle(
        'visible',
        Boolean(showReticle) && !this._frontendActive && !modalVisible && !wardrobeVisible
      );
    }
    this._syncChromeVisibility();
  }

  setMuted(muted) {
    const isMuted = Boolean(muted);
    if (this.muteBtn) {
      this.muteBtn.classList.toggle('muted', isMuted);
      this.muteBtn.setAttribute('aria-pressed', String(isMuted));
    }
    if (this.muteIcon) this.muteIcon.textContent = isMuted ? '🔇' : '🔊';
    if (this.muteLabel) this.muteLabel.textContent = isMuted ? 'OFF' : 'ON';
  }

  setCameraMode(isFirstPerson) {
    const fp = Boolean(isFirstPerson);
    if (this.camBtn) {
      this.camBtn.classList.toggle('active', fp);
      this.camBtn.setAttribute('aria-pressed', String(fp));
    }
    if (this.camLabel) this.camLabel.textContent = fp ? '🐿️ SQUIRREL CAM' : '🎥 3RD CAM';
  }

  setLightingLabel(label) {
    const next = String(label || '');
    if (next === this._cache.lightLabel) return;
    this._cache.lightLabel = next;
    if (this.lightLabel) this.lightLabel.textContent = next;
  }

  setGameMode(isScoreAttack) {
    const sa = Boolean(isScoreAttack);
    this._isScoreAttack = sa;
    if (this.modeBtn) {
      this.modeBtn.classList.toggle('active', sa);
      this.modeBtn.setAttribute('aria-pressed', String(sa));
    }
    if (this.modeLabel) this.modeLabel.textContent = sa ? '⏱ SCORE ATTACK' : 'FREE-ROAM';
    if (this.timerPill) this.timerPill.classList.toggle('visible', sa);
    if (!sa) {
      this._cache.timerSec = -1;
      this._cache.timerUrgent = null;
    }
  }

  updateTimer(secondsLeft) {
    const s = Math.max(0, Math.ceil(Number.isFinite(secondsLeft) ? secondsLeft : 0));
    if (s !== this._cache.timerSec) {
      this._cache.timerSec = s;
      const mins = Math.floor(s / 60);
      const secs = s % 60;
      if (this.timerValue) {
        this.timerValue.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      }
    }
    const urgent = s <= 15;
    if (urgent !== this._cache.timerUrgent) {
      this._cache.timerUrgent = urgent;
      if (this.timerPill) this.timerPill.classList.toggle('urgent', urgent);
    }
  }

  setHighScore(best) {
    const val = Math.round(Number(best) || 0);
    const mode = this._isScoreAttack ? 'SCORE ATTACK' : 'FREE-ROAM';
    if (val === this._cache.bestInt && mode === this._cache.bestMode) return;
    this._cache.bestInt = val;
    this._cache.bestMode = mode;
    const formatted = val.toLocaleString();
    if (this.bestScoreEl) this.bestScoreEl.textContent = formatted;
    if (this.startBestLine) this.startBestLine.textContent = `${mode} HIGH SCORE: ${formatted}`;
  }

  _getRunRankTitle(score) {
    for (let i = 0; i < this.runRanks.length; i++) {
      if (score >= this.runRanks[i].min) return this.runRanks[i].title;
    }
    return 'PARK ROOKIE';
  }

  showRunComplete(finalScore, highScore, isNewRecord, runStats = null) {
    const score = Math.round(Number(finalScore) || 0);
    const rank = this._getRunRankTitle(score);
    if (this.runBadge) {
      this.runBadge.textContent = isNewRecord
        ? `🏆 NEW HIGH SCORE! • ${rank}`
        : `TIME'S UP! • ${rank}`;
    }
    if (this.runFinalScore) this.runFinalScore.textContent = score.toLocaleString();
    if (this.runHighScore) this.runHighScore.textContent = Math.round(Number(highScore) || 0).toLocaleString();

    if (runStats) {
      if (this.runStatCombo) {
        this.runStatCombo.textContent = Math.round(runStats.bestCombo || 0).toLocaleString();
      }
      if (this.runStatChain) {
        this.runStatChain.textContent = `${Math.round(runStats.longestChain || 0)} TRICKS`;
      }
      if (this.runStatGoals) {
        this.runStatGoals.textContent = `${runStats.goalsDone || 0}/${runStats.goalsTotal || 0}`;
      }
      if (this.runStatAcorns) {
        this.runStatAcorns.textContent = `🌰 ${runStats.acorns || 0}/${runStats.acornsTotal || 0}`;
      }
    }

    if (this.runModal) {
      this.runModal.classList.add('visible');
      this.runModal.setAttribute('aria-hidden', 'false');
    }
    if (this.pauseOverlay) this.pauseOverlay.classList.add('hidden');
    if (this.reticle) this.reticle.classList.remove('visible');
  }

  hideRunComplete() {
    this.clearTransientNotifications();
    if (this.runModal) {
      if (document.activeElement && this.runModal.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      this.runModal.classList.remove('visible');
      this.runModal.setAttribute('aria-hidden', 'true');
    }
  }

  setChecklistCollapsed(collapsed) {
    if (!this.checklistPanel) return;
    const isCollapsed = Boolean(collapsed);
    this.checklistPanel.classList.toggle('collapsed', isCollapsed);
    if (this.checklistToggle) {
      this.checklistToggle.setAttribute('aria-expanded', String(!isCollapsed));
    }
  }

  toggleChecklist() {
    if (!this.checklistPanel) return;
    this.setChecklistCollapsed(!this.checklistPanel.classList.contains('collapsed'));
  }

  setAcornCount(collected, total) {
    const cVal = Math.max(0, Math.floor(Number(collected) || 0));
    const tVal = Math.max(0, Math.floor(Number(total) || 0));
    if (cVal !== this._cache.acornCollected) {
      this._cache.acornCollected = cVal;
      if (this.acornCountEl) this.acornCountEl.textContent = String(cVal);
    }
    if (tVal !== this._cache.acornTotal) {
      this._cache.acornTotal = tVal;
      if (this.acornTotalEl) this.acornTotalEl.textContent = `/ ${tVal}`;
    }
  }

  showDramaToast(rivalId, name, role, quote, accentColor = '#ffba42') {
    if (!this.dramaToast || this._frontendActive) return;
    const payload = { rivalId, name, role, quote, accentColor: accentColor || '#ffba42' };
    if (this.toastTimer > 0.35 && this._toastQueue.length < 3) {
      const last = this._toastQueue[this._toastQueue.length - 1];
      if (!last || last.quote !== quote) {
        this._toastQueue.push(payload);
      }
      return;
    }
    this._displayDramaToast(payload);
  }

  _displayDramaToast({ rivalId, name, role, quote, accentColor }) {
    const resolvedId = this.portraits[rivalId] ? rivalId : 'barnaby';
    if (this.dramaPortrait && resolvedId !== this._lastPortraitId) {
      this._lastPortraitId = resolvedId;
      this.dramaPortrait.innerHTML = this.portraits[resolvedId] || '';
    }
    if (this.dramaSpeaker) this.dramaSpeaker.textContent = name;
    if (this.dramaRole) {
      this.dramaRole.textContent = role;
      this.dramaRole.style.background = accentColor;
    }
    this.dramaToast.style.borderColor = accentColor;
    if (this.dramaQuote) this.dramaQuote.textContent = quote;
    this.dramaToast.classList.add('active');
    this.toastTimer = 3.6;
  }

  _syncGoalTapePreview(goals) {
    if (!this.goalTapeList || !Array.isArray(goals)) return;
    let sig = '';
    for (let i = 0; i < goals.length; i++) {
      const g = goals[i];
      if (!g) continue;
      sig += `${g.id || i}:${g.title || ''}:${g.done ? 1 : 0}|`;
    }
    if (sig === this._lastGoalTapeSig) return;
    this._lastGoalTapeSig = sig;

    this.goalTapeList.textContent = '';
    const frag = document.createDocumentFragment();
    for (let i = 0; i < goals.length; i++) {
      const g = goals[i];
      if (!g) continue;
      const li = document.createElement('li');
      if (g.done) li.className = 'done';
      li.textContent = `${g.done ? '✓' : '▸'} ${g.title || ''}`;
      frag.appendChild(li);
    }
    this.goalTapeList.appendChild(frag);
  }

  renderChecklist(goals) {
    if (!Array.isArray(goals)) return;
    this._syncGoalTapePreview(goals);
    if (!this.checklistItemsEl) return;

    let doneCount = 0;
    const seenIds = this._seenGoalIds;
    seenIds.clear();

    for (let i = 0; i < goals.length; i++) {
      const g = goals[i];
      if (!g) continue;
      const key = g.id || `goal_${i}`;
      seenIds.add(key);

      const done = Boolean(g.done);
      if (done) doneCount += 1;

      const subText = done ? 'COMPLETE!' : String(g.progressText || '');
      const titleText = String(g.title || '');

      let entry = this._checklistRows.get(key);
      if (!entry) {
        const li = document.createElement('li');
        li.className = 'cl-item';

        const box = document.createElement('span');
        box.className = 'cl-box';

        const wrap = document.createElement('span');
        wrap.className = 'cl-text-wrap';

        const nameEl = document.createElement('span');
        nameEl.className = 'cl-name';

        const subEl = document.createElement('span');
        subEl.className = 'cl-sub';

        wrap.append(nameEl, subEl);
        li.append(box, wrap);
        this.checklistItemsEl.appendChild(li);

        entry = { li, box, nameEl, subEl, done: null, title: '', sub: '' };
        this._checklistRows.set(key, entry);
      }

      if (entry.done !== done) {
        entry.done = done;
        entry.li.classList.toggle('done', done);
        entry.box.textContent = done ? '✓' : '';
      }
      if (entry.title !== titleText) {
        entry.title = titleText;
        entry.nameEl.textContent = titleText;
      }
      if (entry.sub !== subText) {
        entry.sub = subText;
        entry.subEl.textContent = subText;
      }
    }

    if (this._checklistRows.size > seenIds.size) {
      for (const [key, entry] of this._checklistRows) {
        if (!seenIds.has(key)) {
          if (entry.li.parentNode) entry.li.parentNode.removeChild(entry.li);
          this._checklistRows.delete(key);
        }
      }
    }

    const prog = `${doneCount}/${goals.length}`;
    if (prog !== this._lastChecklistProgress) {
      this._lastChecklistProgress = prog;
      if (this.checklistProgressEl) this.checklistProgressEl.textContent = prog;
    }
  }

  updateDramaHeat(heatInfo) {
    if (!this.heatPanel) return;
    const c = this._cache;

    if (!heatInfo || heatInfo.maxHeat <= 0.02) {
      if (c.heatVisible) {
        c.heatVisible = false;
        c.heatChase = false;
        this.heatPanel.classList.remove('visible', 'chase');
      }
      return;
    }

    if (!c.heatVisible) {
      c.heatVisible = true;
      this.heatPanel.classList.add('visible');
    }

    const chase = Boolean(heatInfo.chaseActive);
    if (chase !== c.heatChase) {
      c.heatChase = chase;
      this.heatPanel.classList.toggle('chase', chase);
    }

    const label = chase
      ? `${heatInfo.rivalName} IS CHASING YOU!`
      : `${heatInfo.rivalName} PETTINESS`;
    if (label !== c.heatText) {
      c.heatText = label;
      if (this.heatRival) this.heatRival.textContent = label;
    }

    const heatKey = Math.round(clamp(heatInfo.maxHeat * 100, 0, 100) * 2);
    if (heatKey !== c.heatBarKey) {
      c.heatBarKey = heatKey;
      if (this.heatBarFill) this.heatBarFill.style.width = `${(heatKey * 0.5).toFixed(1)}%`;
    }
  }

  triggerChatterPop() {
    if (!this.chatterPop || this._frontendActive || this.chatterPhrases.length === 0) return;
    let idx = Math.floor(Math.random() * this.chatterPhrases.length);
    if (this.chatterPhrases.length > 1 && idx === this._lastChatterIdx) {
      idx = (idx + 1) % this.chatterPhrases.length;
    }
    this._lastChatterIdx = idx;

    this.chatterPop.textContent = this.chatterPhrases[idx];
    this.chatterPop.classList.add('active');
    this.chatterTimer = 0.65;
  }

  pulseCombo() {
    if (!this.comboTicker) return;
    this.comboTicker.classList.add('pulse');
    this.pulseTimer = 0.14;
  }

  _triggerComboFlash(cls, text, duration) {
    if (!this.comboFlash) return;
    if (this.flashTimer > 0 && this.comboFlash.className === cls) {
      this.comboFlash.className = '';
      void this.comboFlash.offsetWidth;
    }
    this.comboFlash.className = cls;
    this.comboFlash.textContent = text;
    this.flashTimer = duration;
  }

  showBankFlash(points) {
    const pts = Math.round(points || 0);
    let flair = '';
    if (pts >= 25000) flair = ' ★ SSS GODLIKE!';
    else if (pts >= 15000) flair = ' ★ SS UNHINGED!';
    else if (pts >= 8000) flair = ' ★ S RANK!';
    else if (pts >= 3000) flair = ' ★ SICK!';
    this._triggerComboFlash('bank', `BANKED +${pts.toLocaleString()}!${flair}`, 1.2);
  }

  showBailFlash(reason = 'BAIL!') {
    this._triggerComboFlash('bail', reason, 1.05);
  }

  _enqueueBanner(entry) {
    if (!this.dramaBanner || this._frontendActive) return;
    if (this.dramaTimer > 0.25 && this._bannerQueue.length < 4) {
      this._bannerQueue.push(entry);
      return;
    }
    this._displayBanner(entry);
  }

  _displayBanner({ isGoal, tag, title, sub, duration }) {
    this.dramaBanner.classList.toggle('goal', Boolean(isGoal));
    if (this.dramaTag) this.dramaTag.textContent = tag;
    if (this.dramaTitle) this.dramaTitle.textContent = title;
    if (this.dramaSub) this.dramaSub.textContent = sub;
    this.dramaBanner.classList.add('active');
    this.dramaTimer = duration;
  }

  showInsuranceFraud(bonus, quip) {
    this._enqueueBanner({
      isGoal: false,
      tag: 'DRAMA BAIL CONVERSION',
      title: 'INSURANCE FRAUD!',
      sub: `+${Math.round(bonus || 0).toLocaleString()} PTS — "${quip}"`,
      duration: 2.4
    });
  }

  showGoalComplete(title, bonus) {
    this._enqueueBanner({
      isGoal: true,
      tag: 'CHAOS GOAL COMPLETE!',
      title: String(title || '').toUpperCase(),
      sub: `+${Math.round(bonus || 0).toLocaleString()} BONUS PTS`,
      duration: 2.5
    });
  }

  update(dt, state, speedMph, wallRunRatio, balanceInfo, trickState, heatInfo) {
    // Skip gameplay HUD DOM work completely while on Splash Screen or Main Menu
    if (this._frontendActive) {
      this.displaySpeed = 0;
      this.displaySpecial = 0;
      const sc = trickState && Number.isFinite(trickState.totalScore) ? trickState.totalScore : 0;
      this.displayTotalScore = sc;
      return;
    }

    this._updateSpeedAndScore(dt, speedMph, trickState ? trickState.totalScore : 0);
    this._updateSpecialMeter(dt, trickState);
    this._updateStateBadge(state, wallRunRatio);
    this._updateBalanceGauge(balanceInfo);
    this._updateComboTicker(trickState);
    this.updateDramaHeat(heatInfo);
    this._tickPopTimers(dt);
  }

  _updateSpeedAndScore(dt, speedMph, totalScore) {
    const c = this._cache;
    const safeSpeed = Number.isFinite(speedMph) ? Math.max(0, speedMph) : 0;
    const safeScore = Number.isFinite(totalScore) ? Math.max(0, totalScore) : 0;

    this.displaySpeed += (safeSpeed - this.displaySpeed) * Math.min(1, dt * 14);
    if (Math.abs(safeSpeed - this.displaySpeed) < 0.05) this.displaySpeed = safeSpeed;

    const speedInt = Math.round(this.displaySpeed);
    if (speedInt !== c.speedInt) {
      c.speedInt = speedInt;
      if (this.speedValue) this.speedValue.textContent = String(speedInt);
    }

    const isTurboSpeed = speedInt >= 35;
    if (isTurboSpeed !== c.speedTurbo) {
      c.speedTurbo = isTurboSpeed;
      if (this.speedValue) {
        this.speedValue.style.color = isTurboSpeed ? '#fff35c' : '';
        this.speedValue.style.textShadow = isTurboSpeed
          ? '0 0 16px rgba(255, 243, 92, 0.72), 0 2px 10px rgba(126, 232, 250, 0.45)'
          : '';
      }
    }

    const speedBarKey = Math.round(clamp((this.displaySpeed / 48) * 100, 0, 100) * 2);
    if (speedBarKey !== c.speedBarKey) {
      c.speedBarKey = speedBarKey;
      if (this.speedBarFill) this.speedBarFill.style.width = `${(speedBarKey * 0.5).toFixed(1)}%`;
    }

    if (safeScore < this.displayTotalScore) {
      this.displayTotalScore = safeScore;
    } else {
      this.displayTotalScore += (safeScore - this.displayTotalScore) * Math.min(1, dt * 10);
      if (Math.abs(safeScore - this.displayTotalScore) < 0.5) {
        this.displayTotalScore = safeScore;
      }
    }

    const scoreInt = Math.round(this.displayTotalScore);
    if (scoreInt !== c.scoreInt) {
      c.scoreInt = scoreInt;
      if (this.totalScoreEl) this.totalScoreEl.textContent = scoreInt.toLocaleString();
    }
  }

  _updateSpecialMeter(dt, trickState) {
    if (!this.specialPanel || !trickState) return;
    const c = this._cache;

    const target = Number.isFinite(trickState.specialMeter) ? clamp(trickState.specialMeter, 0, 100) : 0;
    if (target === 0 && this.displaySpecial > 0 && !trickState.specialActive) {
      this.displaySpecial = 0;
    } else {
      this.displaySpecial += (target - this.displaySpecial) * Math.min(1, dt * 12);
      if (Math.abs(target - this.displaySpecial) < 0.1) this.displaySpecial = target;
    }

    const active = Boolean(trickState.specialActive);
    if (active !== c.specialActive) {
      c.specialActive = active;
      this.specialPanel.classList.toggle('ready', active);
      if (this.specialTitle) {
        this.specialTitle.textContent = active ? '⚡ SPECIAL READY!' : 'GOING NUTS';
      }
      c.specialPctKey = -1;
    }

    const barKey = Math.round(clamp(this.displaySpecial, 0, 100) * 2);
    if (barKey !== c.specialBarKey) {
      c.specialBarKey = barKey;
      if (this.specialBarFill) this.specialBarFill.style.width = `${(barKey * 0.5).toFixed(1)}%`;
    }

    const pctKey = active
      ? Math.max(0, Math.ceil(trickState.specialTimeLeft || 0))
      : Math.round(this.displaySpecial);
    if (pctKey !== c.specialPctKey) {
      c.specialPctKey = pctKey;
      if (this.specialPct) this.specialPct.textContent = active ? `${pctKey}s` : `${pctKey}%`;
    }
  }

  _updateStateBadge(state, wallRunRatio) {
    const c = this._cache;

    if (state !== c.state) {
      c.state = state;
      const style = this.stateStyles[state] || this.stateStyles.IDLE;
      if (this.stateText) this.stateText.textContent = style.label;
      if (this.stateBadge) this.stateBadge.style.borderColor = style.color;
      if (this.stateDot) {
        this.stateDot.style.background = style.color;
        this.stateDot.style.boxShadow = `0 0 10px ${style.color}`;
      }
    }

    const showWall = state === 'WALLRUN';
    if (showWall !== c.wallVisible) {
      c.wallVisible = showWall;
      if (this.wallrunWrap) this.wallrunWrap.classList.toggle('visible', showWall);
    }

    if (showWall && this.wallrunBar) {
      const scaleKey = Math.round(clamp(wallRunRatio || 0, 0, 1) * 500);
      if (scaleKey !== c.wallScaleKey) {
        c.wallScaleKey = scaleKey;
        this.wallrunBar.style.transform = `scaleX(${(scaleKey * 0.002).toFixed(3)})`;
      }
    }
  }

  _updateBalanceGauge(balanceInfo) {
    if (!this.balanceWrap) return;
    const c = this._cache;
    const active = Boolean(balanceInfo && balanceInfo.active);

    if (!active) {
      if (c.balanceVisible) {
        c.balanceVisible = false;
        c.balanceKey = NaN;
        this.balanceWrap.classList.remove('visible');
      }
      return;
    }

    if (!c.balanceVisible) {
      c.balanceVisible = true;
      this.balanceWrap.classList.add('visible');
    }

    const val = clamp(balanceInfo.value || 0, -1, 1);
    const key = Math.round(val * 200);
    if (key !== c.balanceKey) {
      c.balanceKey = key;
      const u = (val + 1) * 0.5;
      const inv = 1 - u;
      const x = inv * inv * 22 + 2 * inv * u * 110 + u * u * 198;
      const y = inv * inv * 60 + 2 * inv * u * 8 + u * u * 60;
      const dx = 2 * inv * (110 - 22) + 2 * u * (198 - 110);
      const dy = 2 * inv * (8 - 60) + 2 * u * (60 - 8);
      const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      const danger = Math.abs(val) > 0.72;
      const scale = danger ? ' scale(1.16)' : '';

      if (this.balanceNeedle) {
        this.balanceNeedle.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${deg.toFixed(1)})${scale}`);
      }

      if (danger !== c.balanceDanger) {
        c.balanceDanger = danger;
        if (this.balanceNeedlePoly) {
          this.balanceNeedlePoly.setAttribute('fill', danger ? '#ff3b5c' : '#ffffff');
        }
      }
    }
  }

  _updateComboTicker(trickState) {
    if (!this.comboTicker) return;
    const c = this._cache;

    if (!trickState || !trickState.active) {
      if (c.comboVisible) {
        c.comboVisible = false;
        c.comboTier = 0;
        c.comboChainLen = -1;
        c.comboChainLast = '';
        this.comboTicker.classList.remove('visible');
        this.comboTicker.style.boxShadow = '';
      }
      if (c.linkVisible) {
        c.linkVisible = false;
        if (this.linkBarWrap) this.linkBarWrap.classList.remove('visible');
      }
      return;
    }

    if (!c.comboVisible) {
      c.comboVisible = true;
      this.comboTicker.classList.add('visible');
    }

    const baseInt = Math.floor(trickState.basePoints);
    const mult = trickState.multiplier;
    const dramaMult = trickState.dramaMultiplier || 1;
    const pending = baseInt * mult * dramaMult;

    if (baseInt !== c.comboBase) {
      c.comboBase = baseInt;
      if (this.comboBaseEl) this.comboBaseEl.textContent = baseInt.toLocaleString();
    }

    if (mult !== c.comboMult) {
      c.comboMult = mult;
      if (this.comboMultEl) this.comboMultEl.textContent = String(mult);
    }

    const isDrama = dramaMult > 1;
    if (isDrama !== c.comboDrama) {
      c.comboDrama = isDrama;
      if (this.comboDramaTag) this.comboDramaTag.classList.toggle('active', isDrama);
    }

    if (pending !== c.comboPending) {
      c.comboPending = pending;
      if (this.comboTotalEl) this.comboTotalEl.textContent = `= ${pending.toLocaleString()} PTS`;

      const tier = pending >= 20000 ? 3 : (pending >= 8000 ? 2 : (pending >= 3000 ? 1 : 0));
      if (tier !== c.comboTier) {
        c.comboTier = tier;
        if (tier === 3) this.comboTicker.style.boxShadow = '0 10px 36px rgba(255, 46, 99, 0.45)';
        else if (tier === 2) this.comboTicker.style.boxShadow = '0 10px 34px rgba(126, 232, 250, 0.35)';
        else if (tier === 1) this.comboTicker.style.boxShadow = '0 10px 32px rgba(255, 215, 0, 0.3)';
        else this.comboTicker.style.boxShadow = '';
      }
    }

    const chain = trickState.chain;
    const chainLen = chain ? chain.length : 0;
    const chainLast = chainLen > 0 ? chain[chainLen - 1] : '';
    if (chainLen !== c.comboChainLen || chainLast !== c.comboChainLast) {
      c.comboChainLen = chainLen;
      c.comboChainLast = chainLast;

      const start = Math.max(0, chainLen - 5);
      let chainText = start > 0 ? '... + ' : '';
      for (let i = start; i < chainLen; i++) {
        if (i > start) chainText += ' + ';
        chainText += chain[i];
      }

      if (chainText !== c.comboChainText) {
        c.comboChainText = chainText;
        if (this.comboChainEl) this.comboChainEl.textContent = chainText;
      }
    }

    const showLink = trickState.graceRatio > 0 && trickState.graceRatio < 1;
    if (showLink !== c.linkVisible) {
      c.linkVisible = showLink;
      if (this.linkBarWrap) this.linkBarWrap.classList.toggle('visible', showLink);
    }

    if (showLink && this.linkBar) {
      const linkKey = Math.round(clamp(trickState.graceRatio, 0, 1) * 500);
      if (linkKey !== c.linkScaleKey) {
        c.linkScaleKey = linkKey;
        this.linkBar.style.transform = `scaleX(${(linkKey * 0.002).toFixed(3)})`;
      }
    }
  }

  _tickPopTimers(dt) {
    if (this.pulseTimer > 0) {
      this.pulseTimer -= dt;
      if (this.pulseTimer <= 0 && this.comboTicker) {
        this.comboTicker.classList.remove('pulse');
      }
    }

    if (this.chatterTimer > 0) {
      this.chatterTimer -= dt;
      if (this.chatterTimer <= 0 && this.chatterPop) {
        this.chatterPop.classList.remove('active');
      }
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0 && this.comboFlash) {
        this.comboFlash.className = '';
      }
    }

    if (this.dramaTimer > 0) {
      this.dramaTimer -= dt;
      if (this.dramaTimer <= 0 && this.dramaBanner) {
        if (this._bannerQueue.length > 0) {
          this._displayBanner(this._bannerQueue.shift());
        } else {
          this.dramaBanner.classList.remove('active');
        }
      }
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0 && this.dramaToast) {
        if (this._toastQueue.length > 0) {
          this._displayDramaToast(this._toastQueue.shift());
        } else {
          this.dramaToast.classList.remove('active');
        }
      }
    }
  }

  dispose() {
    for (let i = 0; i < this._cleanupFns.length; i++) {
      this._cleanupFns[i]();
    }
    this._cleanupFns.length = 0;

    this._isPlaying = false;
    this.setFrontendActive(false);
    this.setVisible(true);
    this.setMinimalMode(false);
    this.clearTransientNotifications();

    if (this.checklistItemsEl) this.checklistItemsEl.textContent = '';
    if (this.goalTapeList) this.goalTapeList.textContent = '';
    this._checklistRows.clear();
    this._seenGoalIds.clear();
    this._lastPortraitId = '';
    this._lastGoalTapeSig = '';
    this._lastChecklistProgress = '';
    document.body.classList.remove('theme-christmas');
    if (this._activeCustomThemeClass) {
      document.body.classList.remove(this._activeCustomThemeClass);
      this._activeCustomThemeClass = null;
    }

    if (this.nutsTracker && this.nutsTracker.parentNode) {
      this.nutsTracker.parentNode.removeChild(this.nutsTracker);
    }
    if (this.specialPanel && this.specialPanel.parentNode) {
      this.specialPanel.parentNode.removeChild(this.specialPanel);
    }
    if (this._rightTelemetryWrap && this._rightTelemetryWrap.parentNode) {
      if (this._speedPanelEl && this._speedPanelEl.parentNode === this._rightTelemetryWrap) {
        this._rightTelemetryWrap.parentNode.insertBefore(this._speedPanelEl, this._rightTelemetryWrap);
      }
      this._rightTelemetryWrap.parentNode.removeChild(this._rightTelemetryWrap);
    }
  }
}
