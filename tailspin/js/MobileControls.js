const PREFS_KEY = 'tailspin_mobile_prefs_v1';

const MOBILE_CONFIG = {
  deadzone: 0.2,
  lookDeadzone: 0.14,
  sprintThreshold: 0.72,
  maxOriginShiftPx: 14,
  lookBaseX: 1.35,
  lookBaseY: 1.25,
  lookAccelMax: 1.85,
  lookStickSpeedX: 680, // Virtual px/sec at full right-stick tilt
  lookStickSpeedY: 410,
  pinchZoomSensitivity: 0.015,
  zoomMin: -1.8,
  zoomMax: 3.2,
  hapticsEnabled: true
};

const ACTION_ROWS = [
  {
    id: 'mobile-special-row',
    className: '',
    buttons: [
      { act: 'special1', cls: 'special', label: '🌀 900',    aria: 'Special 900 Vortex',    haptic: 18 },
      { act: 'special2', cls: 'special', label: '🦸 T-POSE', aria: 'Special Superman Pose', haptic: 18 }
    ]
  },
  {
    id: 'mobile-trick-row',
    className: '',
    buttons: [
      { act: 'flip', cls: 'trick', label: 'FLIP', aria: 'Frontflip Trick',   haptic: 10 },
      { act: 'roll', cls: 'trick', label: 'ROLL', aria: 'Barrel Roll Trick', haptic: 10 },
      { act: 'whip', cls: 'trick', label: 'WHIP', aria: 'Tail-Whip Trick',   haptic: 10 }
    ]
  },
  {
    id: '',
    className: 'mobile-util-row',
    buttons: [
      { act: 'scream',  cls: 'chaos', label: '📢', aria: 'Scream Shockwave',   haptic: 16 },
      { act: 'ragdoll', cls: 'chaos', label: '🤸', aria: 'Toggle Ragdoll',     haptic: 14 },
      { act: 'dash',    cls: 'dash',  label: '⚡', aria: 'Sprint or Air Dash', haptic: 12 }
    ]
  }
];

const SELF_CONTAINED_CSS = `
/* Twin-Stick Right Camera Pad + Mobile Declutter Polish */
body.mobile-mode .brand-block,
body.mobile-mode .state-panel,
body.mobile-mode #special-hints,
body.mobile-mode .joy-hint {
  display: none !important;
}

body.mobile-mode .right-telemetry {
  transform: scale(0.76);
  transform-origin: top right;
  position: fixed;
  top: calc(max(10px, env(safe-area-inset-top)) + 44px);
  right: max(12px, env(safe-area-inset-right));
  bottom: auto !important;
  flex-direction: row;
  gap: 6px;
}

body.mobile-mode #special-panel,
body.mobile-mode .speed-panel {
  min-width: 112px;
  padding: 6px 10px 7px;
  border-radius: 12px;
}

body.mobile-mode #speed-value { font-size: 24px; }
body.mobile-mode .speed-unit { font-size: 10px; }

body.mobile-mode .hud-bottom {
  padding-bottom: 136px;
}

/* Collapse secondary top-right pills behind ⚙️ on mobile until tapped */
body.mobile-mode:not(.mobile-pills-open) .quick-pills > button:not(#mobile-menu-pill):not(#park-btn):not(#wardrobe-btn) {
  display: none !important;
}

#mobile-menu-pill {
  display: none;
}
body.mobile-mode #mobile-menu-pill {
  display: inline-flex;
}

/* Hide Air Trick buttons completely while on the ground — pop in cleanly when airborne! */
#mobile-trick-row {
  opacity: 0 !important;
  visibility: hidden;
  transform: translateY(8px) scale(0.9);
  pointer-events: none;
  transition: opacity 0.14s ease, transform 0.16s ease, visibility 0.14s ease;
}
#mobile-trick-row .m-btn { pointer-events: none; }

#mobile-trick-row.airborne {
  opacity: 1 !important;
  visibility: visible;
  transform: translateY(0) scale(1);
}
#mobile-trick-row.airborne .m-btn { pointer-events: auto; }

/* Compact circular utility buttons */
body.mobile-mode .mobile-util-row .m-btn {
  width: 44px;
  height: 38px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  border-radius: 12px;
}

/* Twin-Stick Primary Row: Right Look Thumbstick + Stacked Grind / Jump */
.mobile-twinstick-row {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  pointer-events: none;
}

.mobile-jump-col {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 7px;
  pointer-events: none;
}

body.mobile-mode .m-btn.jump {
  width: 84px;
  height: 64px;
  font-size: 12px;
  border-radius: 20px;
}

body.mobile-mode .m-btn.grind {
  width: 84px;
  height: 44px;
  font-size: 10.5px;
  border-radius: 14px;
}

/* Right Camera Look Thumbstick */
#mobile-look-zone {
  width: 112px;
  height: 112px;
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

#mobile-look-base {
  width: 108px;
  height: 108px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(16, 26, 36, 0.36), rgba(16, 26, 36, 0.72));
  border: 2.5px solid rgba(126, 232, 250, 0.48);
  -webkit-backdrop-filter: blur(6px);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.32);
  transition: border-color 0.14s ease, box-shadow 0.14s ease;
}

#mobile-look-base.active {
  border-color: #7ee8fa;
  box-shadow: 0 0 22px rgba(126, 232, 250, 0.55);
}

.look-chev {
  position: absolute;
  font-size: 9px;
  font-weight: 900;
  color: rgba(126, 232, 250, 0.58);
  pointer-events: none;
  line-height: 1;
}
.look-chev.up    { top: 7px; left: 50%; transform: translateX(-50%); }
.look-chev.down  { bottom: 7px; left: 50%; transform: translateX(-50%); }
.look-chev.left  { left: 7px; top: 50%; transform: translateY(-50%); }
.look-chev.right { right: 7px; top: 50%; transform: translateY(-50%); }

#mobile-look-knob {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: linear-gradient(135deg, #7ee8fa, #1982c4);
  border: 2.5px solid #e0faff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.42);
  will-change: transform;
  pointer-events: none;
}

/* Subtle Move-Stick directional chevrons too so kids instantly recognize BOTH sticks! */
#mobile-joy-base { position: relative; }
.move-chev {
  position: absolute;
  font-size: 9px;
  font-weight: 900;
  color: rgba(255, 224, 102, 0.55);
  pointer-events: none;
  line-height: 1;
}
.move-chev.up    { top: 8px; left: 50%; transform: translateX(-50%); }
.move-chev.down  { bottom: 8px; left: 50%; transform: translateX(-50%); }
.move-chev.left  { left: 8px; top: 50%; transform: translateY(-50%); }
.move-chev.right { right: 8px; top: 50%; transform: translateY(-50%); }

@media (max-width: 600px) and (orientation: portrait) {
  #mobile-look-zone { width: 96px; height: 96px; }
  #mobile-look-base { width: 92px; height: 92px; }
  #mobile-look-knob { width: 40px; height: 40px; font-size: 14px; }
  .mobile-twinstick-row { gap: 8px; }
  body.mobile-mode .m-btn.jump { width: 74px; height: 56px; font-size: 11px; }
  body.mobile-mode .m-btn.grind { width: 74px; height: 40px; font-size: 9.5px; }
}

@media (max-height: 500px) and (orientation: landscape) {
  #mobile-look-zone { width: 94px; height: 94px; }
  #mobile-look-base { width: 90px; height: 90px; }
  #mobile-look-knob { width: 38px; height: 38px; font-size: 14px; }
  body.mobile-mode .m-btn.jump { width: 74px; height: 52px; font-size: 11px; }
  body.mobile-mode .m-btn.grind { width: 74px; height: 38px; font-size: 9.5px; }
}
`;

export class MobileControls {
  constructor(engine) {
    this.engine = engine;
    this.squirrel = engine.squirrel;

    this.isTouchDevice =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

    const saved = this._loadPrefs();
    this.enabled = this.isTouchDevice;
    this.hapticsEnabled = saved.hapticsEnabled;
    this.lookSensitivity = saved.lookSensitivity;
    this.leftHanded = saved.leftHanded;

    // Left Movement Thumbstick tracking
    this.joyTouchId = null;
    this.joyMouseActive = false;
    this.joyOrigin = { x: 0, y: 0 };
    this.joyMaxRadius = 52;
    this._joySprinting = false;

    // Right Camera Look Thumbstick tracking (continuous twin-stick rotation!)
    this.lookStickTouchId = null;
    this.lookStickMouseActive = false;
    this.lookStickOrigin = { x: 0, y: 0 };
    this.lookStickMaxRadius = 42;
    this._lookStickVec = { x: 0, y: 0 };
    this._lastUpdateMs = performance.now();

    // Open-screen camera drag + 2-finger pinch-to-zoom tracking
    this.lookTouchId = null;
    this.pinchTouchId = null;
    this.lastLook = { x: 0, y: 0 };
    this.lastPinchPos = { x: 0, y: 0 };
    this.lastPinchDist = 0;

    // Active action button state tracking (multi-touch safe)
    this._activeActions = new Set();
    this._actionTouchIds = new Map();
    this._actionButtons = new Map();
    this._buttonMeta = new Map();
    this._customActions = new Map();
    this._dashSprintHeld = false;
    this._prevChecklistCollapsed = null;
    this._mobileMenuOpen = false;

    // Cached render state for zero-churn 60 FPS update()
    this._lastAirborne = null;
    this._lastSpecialVisible = null;
    this._lastState = null;
    this._lastDashReady = null;
    this._specialVisible = false;

    this._cleanupFns = [];

    this._injectStyles();
    this._mountTogglePills();
    this._buildTouchUI();
    this._applyHandedness();
    this._bindTouchEvents();
    this.setEnabled(this.enabled);
  }

  _injectStyles() {
    let styleEl = document.getElementById('mobile-twinstick-styles');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'mobile-twinstick-styles';
      styleEl.textContent = SELF_CONTAINED_CSS;
      document.head.appendChild(styleEl);
    }
    this._styleEl = styleEl;
  }

  _loadPrefs() {
    const defaults = {
      hapticsEnabled: MOBILE_CONFIG.hapticsEnabled,
      lookSensitivity: 1.0,
      leftHanded: false
    };
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        hapticsEnabled: parsed.hapticsEnabled !== undefined ? Boolean(parsed.hapticsEnabled) : defaults.hapticsEnabled,
        lookSensitivity: Number.isFinite(Number(parsed.lookSensitivity))
          ? Math.max(0.4, Math.min(2.5, Number(parsed.lookSensitivity)))
          : defaults.lookSensitivity,
        leftHanded: Boolean(parsed.leftHanded)
      };
    } catch {
      return defaults;
    }
  }

  _savePrefs() {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({
        hapticsEnabled: this.hapticsEnabled,
        lookSensitivity: this.lookSensitivity,
        leftHanded: this.leftHanded
      }));
    } catch {
      // Ignore storage errors
    }
  }

  /* =========================================================================
   * EXTENSIBILITY & ACCESSIBILITY API
   * ========================================================================= */
  registerAction(act, handlers) {
    if (typeof act === 'string' && act && handlers && typeof handlers === 'object') {
      this._customActions.set(act, handlers);
    }
  }

  setLeftHanded(flag) {
    this.leftHanded = Boolean(flag);
    this._applyHandedness();
    this._savePrefs();
  }

  _applyHandedness() {
    if (!this.joyZone || !this.actionCluster || !this.twinRow) return;
    if (this.leftHanded) {
      this.joyZone.style.left = 'auto';
      this.joyZone.style.right = 'max(18px, env(safe-area-inset-right))';
      this.actionCluster.style.right = 'auto';
      this.actionCluster.style.left = 'max(16px, env(safe-area-inset-left))';
      this.actionCluster.style.alignItems = 'flex-start';
      this.twinRow.style.flexDirection = 'row-reverse';
    } else {
      this.joyZone.style.left = '';
      this.joyZone.style.right = '';
      this.actionCluster.style.right = '';
      this.actionCluster.style.left = '';
      this.actionCluster.style.alignItems = '';
      this.twinRow.style.flexDirection = '';
    }
  }

  getConfig() {
    return {
      enabled: this.enabled,
      isTouchDevice: this.isTouchDevice,
      hapticsEnabled: this.hapticsEnabled,
      lookSensitivity: this.lookSensitivity,
      leftHanded: this.leftHanded
    };
  }

  _vibrate(ms) {
    if (!this.hapticsEnabled || !this.enabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(ms);
      } catch {
        // Ignore blocked or unsupported vibration calls
      }
    }
  }

  _isGameplayBlocked(allowPhotoOrbit = false) {
    if (!this.engine) return true;
    if (this.engine.runFinished) return true;
    if (this.engine.wardrobe && this.engine.wardrobe.isOpen()) return true;
    if (!this.engine.gameActive) return true;
    if (!allowPhotoOrbit && this.engine.photoMode) return true;
    return false;
  }

  _on(target, type, handler, options) {
    if (!target) return;
    target.addEventListener(type, handler, options);
    this._cleanupFns.push(() => target.removeEventListener(type, handler, options));
  }

  _mountTogglePills() {
    const pills = document.querySelector('.quick-pills');
    if (!pills) return;

    // Compact ⚙️ Menu toggle pill shown in Mobile Mode to reveal extra top-right buttons cleanly
    const menuBtn = document.createElement('button');
    menuBtn.id = 'mobile-menu-pill';
    menuBtn.className = 'hud-pill';
    menuBtn.type = 'button';
    menuBtn.title = 'More Options';
    menuBtn.setAttribute('aria-label', 'More HUD Options');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.textContent = '⚙️';
    this._on(menuBtn, 'click', (e) => {
      e.stopPropagation();
      this._mobileMenuOpen = !this._mobileMenuOpen;
      document.body.classList.toggle('mobile-pills-open', this._mobileMenuOpen);
      menuBtn.classList.toggle('active', this._mobileMenuOpen);
      menuBtn.setAttribute('aria-expanded', String(this._mobileMenuOpen));
    });
    pills.appendChild(menuBtn);
    this.menuBtn = menuBtn;

    const btn = document.createElement('button');
    btn.id = 'touch-toggle-btn';
    btn.className = 'hud-pill';
    btn.type = 'button';
    btn.title = 'Toggle Mobile Touch Controls (F2)';
    btn.setAttribute('aria-label', 'Toggle Mobile Touch Controls');
    btn.setAttribute('aria-pressed', String(this.enabled));
    btn.innerHTML = `<span id="touch-toggle-label">📱 TOUCH</span>`;

    this._on(btn, 'click', (e) => {
      e.stopPropagation();
      this.setEnabled(!this.enabled);
    });

    pills.appendChild(btn);
    this.toggleBtn = btn;
  }

  _buildTouchUI() {
    const layer = document.createElement('div');
    layer.id = 'mobile-controls';
    layer.setAttribute('aria-label', 'Twin-Stick Touch Controls');

    const rowsHtml = ACTION_ROWS.map((row) => {
      const idAttr = row.id ? ` id="${row.id}"` : '';
      const clsAttr = row.className ? ` class="${row.className}"` : '';
      const btnsHtml = row.buttons.map((b) => {
        this._buttonMeta.set(b.act, b);
        return `<button class="m-btn ${b.cls}" data-act="${b.act}" type="button" aria-label="${b.aria}">${b.label}</button>`;
      }).join('');
      return `<div${idAttr}${clsAttr}>${btnsHtml}</div>`;
    }).join('');

    this._buttonMeta.set('grind', { act: 'grind', haptic: 12 });
    this._buttonMeta.set('jump',  { act: 'jump',  haptic: 14 });

    layer.innerHTML = `
      <div id="mobile-joy-zone">
        <div id="mobile-joy-base">
          <span class="move-chev up">▲</span>
          <span class="move-chev down">▼</span>
          <span class="move-chev left">◄</span>
          <span class="move-chev right">►</span>
          <div id="mobile-joy-knob"></div>
        </div>
        <div class="joy-hint">MOVE</div>
      </div>

      <div id="mobile-action-cluster">
        ${rowsHtml}
        <div class="mobile-twinstick-row" id="mobile-twinstick-row">
          <div id="mobile-look-zone" aria-label="Camera Look Stick">
            <div id="mobile-look-base">
              <span class="look-chev up">▲</span>
              <span class="look-chev down">▼</span>
              <span class="look-chev left">◄</span>
              <span class="look-chev right">►</span>
              <div id="mobile-look-knob">👁️</div>
            </div>
          </div>
          <div class="mobile-jump-col">
            <button class="m-btn grind" data-act="grind" type="button" aria-label="Grind Rail or Manual">GRIND</button>
            <button class="m-btn jump"  data-act="jump"  type="button" aria-label="Jump or Glide">JUMP</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(layer);

    this.layer = layer;
    this.joyZone = document.getElementById('mobile-joy-zone');
    this.joyBase = document.getElementById('mobile-joy-base');
    this.joyKnob = document.getElementById('mobile-joy-knob');
    this.lookZone = document.getElementById('mobile-look-zone');
    this.lookBase = document.getElementById('mobile-look-base');
    this.lookKnob = document.getElementById('mobile-look-knob');
    this.actionCluster = document.getElementById('mobile-action-cluster');
    this.twinRow = document.getElementById('mobile-twinstick-row');
    this.specialRow = document.getElementById('mobile-special-row');
    this.trickRow = document.getElementById('mobile-trick-row');

    const buttons = layer.querySelectorAll('.m-btn');
    for (let i = 0; i < buttons.length; i++) {
      const btn = buttons[i];
      this._actionButtons.set(btn.dataset.act, btn);
    }
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    document.body.classList.toggle('mobile-mode', this.enabled);
    if (!this.enabled) {
      this._mobileMenuOpen = false;
      document.body.classList.remove('mobile-pills-open');
      if (this.menuBtn) this.menuBtn.classList.remove('active');
    }

    // Auto-collapse the 6-item Goals checklist in mobile mode to keep the screen clean!
    const clPanel = document.getElementById('checklist-panel');
    if (clPanel) {
      if (this.enabled) {
        if (this._prevChecklistCollapsed === null) {
          this._prevChecklistCollapsed = clPanel.classList.contains('collapsed');
        }
        clPanel.classList.add('collapsed');
      } else if (this._prevChecklistCollapsed !== null) {
        clPanel.classList.toggle('collapsed', this._prevChecklistCollapsed);
        this._prevChecklistCollapsed = null;
      }
    }

    if (this.toggleBtn) {
      this.toggleBtn.classList.toggle('active', this.enabled);
      this.toggleBtn.setAttribute('aria-pressed', String(this.enabled));
    }
    if (!this.enabled) {
      this._releaseAllInputs();
    }
  }

  setSensitivity(mult) {
    const n = Number(mult);
    if (Number.isFinite(n)) {
      this.lookSensitivity = Math.max(0.4, Math.min(2.5, n));
      this._savePrefs();
    }
  }

  setHapticsEnabled(flag) {
    this.hapticsEnabled = Boolean(flag);
    this._savePrefs();
  }

  /* =========================================================================
   * LEFT MOVEMENT THUMBSTICK
   * ========================================================================= */
  _beginJoystick(clientX, clientY) {
    const zoneRect = this.joyZone.getBoundingClientRect();
    const baseRect = this.joyBase.getBoundingClientRect();
    const baseCx = zoneRect.left + zoneRect.width * 0.5;
    const baseCy = zoneRect.top + zoneRect.height * 0.5;

    this.joyMaxRadius = Math.max(36, baseRect.width * 0.41);

    const maxShift = MOBILE_CONFIG.maxOriginShiftPx;
    let shiftX = clientX - baseCx;
    let shiftY = clientY - baseCy;
    const shiftDist = Math.hypot(shiftX, shiftY);
    if (shiftDist > maxShift) {
      shiftX = (shiftX / shiftDist) * maxShift;
      shiftY = (shiftY / shiftDist) * maxShift;
    }

    this.joyOrigin.x = baseCx + shiftX;
    this.joyOrigin.y = baseCy + shiftY;
    this.joyBase.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0)`;

    this._updateJoystickCoords(clientX, clientY);
  }

  _updateJoystickCoords(clientX, clientY) {
    let dx = clientX - this.joyOrigin.x;
    let dy = clientY - this.joyOrigin.y;
    const dist = Math.hypot(dx, dy);
    const maxR = this.joyMaxRadius;

    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }

    this.joyKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;

    const nx = dx / maxR;
    const ny = dy / maxR;
    const mag = Math.min(1, dist / maxR);
    const dead = MOBILE_CONFIG.deadzone;

    const k = this.squirrel.keys;
    k.left     = nx < -dead;
    k.right    = nx > dead;
    k.forward  = ny < -dead;
    k.backward = ny > dead;

    const wantSprint = mag > MOBILE_CONFIG.sprintThreshold;
    if (wantSprint && !this._joySprinting) {
      this._vibrate(8);
    }
    this._joySprinting = wantSprint;
    k.sprint = wantSprint || this._dashSprintHeld;

    this.joyBase.classList.toggle('sprinting', wantSprint);
  }

  _releaseJoystick() {
    this.joyTouchId = null;
    this.joyMouseActive = false;
    this._joySprinting = false;

    if (this.joyKnob) this.joyKnob.style.transform = 'translate3d(0px, 0px, 0)';
    if (this.joyBase) {
      this.joyBase.style.transform = 'translate3d(0px, 0px, 0)';
      this.joyBase.classList.remove('sprinting');
    }

    const k = this.squirrel.keys;
    k.forward = false;
    k.backward = false;
    k.left = false;
    k.right = false;
    k.sprint = this._dashSprintHeld;
  }

  /* =========================================================================
   * RIGHT CAMERA LOOK THUMBSTICK (TWIN-STICK CONTINUOUS SMOOTH ROTATION!)
   * ========================================================================= */
  _beginLookStick(clientX, clientY) {
    const zoneRect = this.lookZone.getBoundingClientRect();
    const baseRect = this.lookBase.getBoundingClientRect();
    const baseCx = zoneRect.left + zoneRect.width * 0.5;
    const baseCy = zoneRect.top + zoneRect.height * 0.5;

    this.lookStickMaxRadius = Math.max(30, baseRect.width * 0.4);
    this.lookStickOrigin.x = baseCx;
    this.lookStickOrigin.y = baseCy;
    this.lookBase.classList.add('active');

    this._updateLookStickCoords(clientX, clientY);
  }

  _updateLookStickCoords(clientX, clientY) {
    let dx = clientX - this.lookStickOrigin.x;
    let dy = clientY - this.lookStickOrigin.y;
    const dist = Math.hypot(dx, dy);
    const maxR = this.lookStickMaxRadius;

    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }

    this.lookKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;

    const nx = dx / maxR;
    const ny = dy / maxR;
    const dead = MOBILE_CONFIG.lookDeadzone;

    // Rescale past deadzone with smooth quadratic curve for fine aim + fast spin!
    const curve = (v) => {
      const a = Math.abs(v);
      if (a <= dead) return 0;
      const norm = (a - dead) / (1 - dead);
      return Math.sign(v) * (norm * 0.45 + norm * norm * 0.55);
    };

    this._lookStickVec.x = curve(nx);
    this._lookStickVec.y = curve(ny);
  }

  _releaseLookStick() {
    this.lookStickTouchId = null;
    this.lookStickMouseActive = false;
    this._lookStickVec.x = 0;
    this._lookStickVec.y = 0;

    if (this.lookKnob) this.lookKnob.style.transform = 'translate3d(0px, 0px, 0)';
    if (this.lookBase) this.lookBase.classList.remove('active');
  }

  _releaseAllInputs() {
    this._releaseJoystick();
    this._releaseLookStick();
    this.lookTouchId = null;
    this.pinchTouchId = null;
    this.lastPinchDist = 0;

    if (this._activeActions.size > 0) {
      const activeList = Array.from(this._activeActions);
      for (let i = 0; i < activeList.length; i++) {
        const act = activeList[i];
        const btn = this._actionButtons.get(act);
        if (btn) btn.classList.remove('pressed');
        this._handleActionUp(act);
      }
      this._activeActions.clear();
    }

    this._actionTouchIds.clear();
    this._dashSprintHeld = false;
    if (this.squirrel && this.squirrel.keys) {
      this.squirrel.keys.sprint = false;
    }
  }

  _applyAcceleratedLook(dx, dy) {
    const speed = Math.hypot(dx, dy);
    const accel = 1 + Math.min(MOBILE_CONFIG.lookAccelMax - 1, speed * 0.022);
    const sens = this.lookSensitivity * accel;
    this.engine.applyLookDelta(
      dx * MOBILE_CONFIG.lookBaseX * sens,
      dy * MOBILE_CONFIG.lookBaseY * sens
    );
  }

  _applyPinchZoom() {
    if (this.lookTouchId === null || this.pinchTouchId === null) return;
    if (!this.engine || this.engine.isFirstPerson) return;

    const dist = Math.hypot(
      this.lastLook.x - this.lastPinchPos.x,
      this.lastLook.y - this.lastPinchPos.y
    );
    if (this.lastPinchDist > 0) {
      const delta = this.lastPinchDist - dist;
      const nextZoom = (this.engine.camZoomOffset || 0) + delta * MOBILE_CONFIG.pinchZoomSensitivity;
      this.engine.camZoomOffset = Math.max(MOBILE_CONFIG.zoomMin, Math.min(MOBILE_CONFIG.zoomMax, nextZoom));
    }
    this.lastPinchDist = dist;
  }

  _isActionStillHeldByOtherTouch(act) {
    for (const held of this._actionTouchIds.values()) {
      if (held.act === act) return true;
    }
    return false;
  }

  _bindTouchEvents() {
    // Desktop convenience hotkey (F2) to preview/toggle Twin-Stick Touch Controls anytime
    this._on(window, 'keydown', (e) => {
      if (e.code === 'F2' && !e.repeat) {
        e.preventDefault();
        this.setEnabled(!this.enabled);
      }
    });

    // 1. Left Movement Thumbstick (Touch + Mouse Preview)
    this._on(this.joyZone, 'touchstart', (e) => {
      if (!this.enabled || this._isGameplayBlocked(false)) return;
      e.preventDefault();
      this.engine.sound.unlock();
      if (this.joyTouchId !== null) return;

      const t = e.changedTouches[0];
      if (!t) return;
      this.joyTouchId = t.identifier;
      this._beginJoystick(t.clientX, t.clientY);
    }, { passive: false });

    this._on(this.joyZone, 'mousedown', (e) => {
      if (!this.enabled || this._isGameplayBlocked(false) || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      this.engine.sound.unlock();
      this.joyMouseActive = true;
      this._beginJoystick(e.clientX, e.clientY);
    });

    // 2. Right Camera Look Thumbstick (Touch + Mouse Preview)
    this._on(this.lookZone, 'touchstart', (e) => {
      if (!this.enabled || this._isGameplayBlocked(true)) return;
      e.preventDefault();
      e.stopPropagation();
      this.engine.sound.unlock();
      if (this.lookStickTouchId !== null) return;

      const t = e.changedTouches[0];
      if (!t) return;
      this.lookStickTouchId = t.identifier;
      this._beginLookStick(t.clientX, t.clientY);
    }, { passive: false });

    this._on(this.lookZone, 'mousedown', (e) => {
      if (!this.enabled || this._isGameplayBlocked(true) || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      this.engine.sound.unlock();
      this.lookStickMouseActive = true;
      this._beginLookStick(e.clientX, e.clientY);
    });

    this._on(window, 'mousemove', (e) => {
      if (!this.enabled) return;
      if (this.joyMouseActive) this._updateJoystickCoords(e.clientX, e.clientY);
      if (this.lookStickMouseActive) this._updateLookStickCoords(e.clientX, e.clientY);
    });

    this._on(window, 'mouseup', () => {
      if (this.joyMouseActive) this._releaseJoystick();
      if (this.lookStickMouseActive) this._releaseLookStick();
    });

    // 3. Global Multi-Touch Move / End / Cancel
    this._on(window, 'touchmove', (e) => {
      if (!this.enabled) return;
      const touches = e.changedTouches;
      let pinchMoved = false;

      for (let i = 0; i < touches.length; i++) {
        const t = touches[i];
        if (t.identifier === this.joyTouchId) {
          e.preventDefault();
          this._updateJoystickCoords(t.clientX, t.clientY);
        } else if (t.identifier === this.lookStickTouchId) {
          e.preventDefault();
          this._updateLookStickCoords(t.clientX, t.clientY);
        } else if (t.identifier === this.lookTouchId) {
          e.preventDefault();
          const dx = t.clientX - this.lastLook.x;
          const dy = t.clientY - this.lastLook.y;
          this.lastLook.x = t.clientX;
          this.lastLook.y = t.clientY;
          if (this.pinchTouchId !== null) {
            pinchMoved = true;
          } else {
            this._applyAcceleratedLook(dx, dy);
          }
        } else if (t.identifier === this.pinchTouchId) {
          e.preventDefault();
          this.lastPinchPos.x = t.clientX;
          this.lastPinchPos.y = t.clientY;
          pinchMoved = true;
        }
      }

      if (pinchMoved) this._applyPinchZoom();
    }, { passive: false });

    const endTouch = (e) => {
      const touches = e.changedTouches;
      for (let i = 0; i < touches.length; i++) {
        const id = touches[i].identifier;
        if (id === this.joyTouchId) this._releaseJoystick();
        if (id === this.lookStickTouchId) this._releaseLookStick();
        if (id === this.lookTouchId) {
          if (this.pinchTouchId !== null) {
            this.lookTouchId = this.pinchTouchId;
            this.lastLook.x = this.lastPinchPos.x;
            this.lastLook.y = this.lastPinchPos.y;
            this.pinchTouchId = null;
            this.lastPinchDist = 0;
          } else {
            this.lookTouchId = null;
          }
        } else if (id === this.pinchTouchId) {
          this.pinchTouchId = null;
          this.lastPinchDist = 0;
        }
        const held = this._actionTouchIds.get(id);
        if (held) {
          this._actionTouchIds.delete(id);
          if (!this._isActionStillHeldByOtherTouch(held.act)) {
            this._releaseActionButton(held.btn, held.act);
          }
        }
      }
    };
    this._on(window, 'touchend', endTouch);
    this._on(window, 'touchcancel', endTouch);

    // Auto-clear held touch inputs on blur, tab switch, or phone rotation
    this._on(window, 'blur', () => this._releaseAllInputs());
    this._on(window, 'orientationchange', () => this._releaseAllInputs());
    this._on(window, 'resize', () => {
      if (this.joyTouchId !== null) this._releaseJoystick();
      if (this.lookStickTouchId !== null) this._releaseLookStick();
    });
    this._on(document, 'visibilitychange', () => {
      if (document.hidden) this._releaseAllInputs();
    });

    // 4. Open-Screen Touch-Drag Camera Look + 2-Finger Pinch-to-Zoom (still works alongside Look Stick!)
    const canvas = this.engine.renderer && this.engine.renderer.domElement;
    if (canvas) {
      this._on(canvas, 'touchstart', (e) => {
        if (!this.enabled || this._isGameplayBlocked(true)) return;
        e.preventDefault();
        this.engine.sound.unlock();

        const touches = e.changedTouches;
        for (let i = 0; i < touches.length; i++) {
          const t = touches[i];
          if (this.lookTouchId === null) {
            this.lookTouchId = t.identifier;
            this.lastLook.x = t.clientX;
            this.lastLook.y = t.clientY;
          } else if (this.pinchTouchId === null && t.identifier !== this.lookTouchId) {
            this.pinchTouchId = t.identifier;
            this.lastPinchPos.x = t.clientX;
            this.lastPinchPos.y = t.clientY;
            this.lastPinchDist = Math.hypot(
              this.lastLook.x - t.clientX,
              this.lastLook.y - t.clientY
            );
          }
        }
      }, { passive: false });
    }

    // 5. Ergonomic Action Buttons (Multi-Touch ID tracked + Mouse preview fallback)
    for (const [act, btn] of this._actionButtons) {
      this._on(btn, 'touchstart', (e) => {
        if (!this.enabled || this._isGameplayBlocked(false)) return;
        if ((act === 'special1' || act === 'special2') && !this._specialVisible) return;
        e.preventDefault();
        e.stopPropagation();
        this.engine.sound.unlock();

        const t = e.changedTouches[0];
        if (t) this._actionTouchIds.set(t.identifier, { btn, act });
        this._pressActionButton(btn, act);
      }, { passive: false });

      this._on(btn, 'mousedown', (e) => {
        if (!this.enabled || this._isGameplayBlocked(false) || e.button !== 0) return;
        if ((act === 'special1' || act === 'special2') && !this._specialVisible) return;
        e.preventDefault();
        e.stopPropagation();
        this.engine.sound.unlock();
        this._pressActionButton(btn, act);
      });

      this._on(btn, 'mouseup', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this._releaseActionButton(btn, act);
      });

      this._on(btn, 'mouseleave', () => {
        if (btn.classList.contains('pressed')) {
          this._releaseActionButton(btn, act);
        }
      });
    }
  }

  _pressActionButton(btn, act) {
    btn.classList.add('pressed');
    if (this._activeActions.has(act)) return;
    this._activeActions.add(act);

    const meta = this._buttonMeta.get(act);
    if (meta && meta.haptic) this._vibrate(meta.haptic);

    this._handleActionDown(act);
  }

  _releaseActionButton(btn, act) {
    btn.classList.remove('pressed');
    if (!this._activeActions.has(act)) return;
    this._activeActions.delete(act);
    this._handleActionUp(act);
  }

  _handleActionDown(act) {
    const custom = this._customActions.get(act);
    if (custom && typeof custom.onDown === 'function') {
      custom.onDown(this.squirrel, this.engine);
      return;
    }

    const sq = this.squirrel;
    if (act === 'jump') {
      sq.onKeyDown('Space');
    } else if (act === 'grind') {
      if (sq.grounded) {
        sq.onKeyDown('KeyC');
      } else {
        sq.onKeyDown('KeyF');
        if (sq.state === 'AIRBORNE' || sq.state === 'GLIDE') {
          sq.onKeyDown('KeyC');
        }
      }
    } else if (act === 'dash') {
      if (!sq.grounded && (sq.state === 'AIRBORNE' || sq.state === 'GLIDE')) {
        sq._triggerAirDash();
      } else {
        this._dashSprintHeld = true;
        sq.keys.sprint = true;
      }
    } else if (act === 'flip') {
      sq.onMouseTrick(0);
    } else if (act === 'roll') {
      sq.onMouseTrick(2);
    } else if (act === 'whip') {
      sq.onKeyDown('KeyQ');
    } else if (act === 'special1') {
      sq.onKeyDown('Digit1');
    } else if (act === 'special2') {
      sq.onKeyDown('Digit2');
    } else if (act === 'scream') {
      sq.onKeyDown('KeyE');
    } else if (act === 'ragdoll') {
      sq.onKeyDown('KeyR');
    }
  }

  _handleActionUp(act) {
    const custom = this._customActions.get(act);
    if (custom && typeof custom.onUp === 'function') {
      custom.onUp(this.squirrel, this.engine);
      return;
    }

    const sq = this.squirrel;
    if (act === 'jump') {
      sq.onKeyUp('Space');
    } else if (act === 'grind') {
      sq.onKeyUp('KeyC');
    } else if (act === 'dash') {
      this._dashSprintHeld = false;
      if (!this._joySprinting) sq.keys.sprint = false;
    }
  }

  _syncContextualLabels(state, dashReady) {
    const jumpBtn = this._actionButtons.get('jump');
    if (jumpBtn) {
      if (state === 'RAGDOLL') jumpBtn.textContent = 'HOP';
      else if (state === 'WALLRUN') jumpBtn.textContent = 'KICK';
      else if (state === 'CLIMB') jumpBtn.textContent = 'LEAP';
      else if (state === 'AIRBORNE' || state === 'GLIDE') jumpBtn.textContent = 'GLIDE';
      else jumpBtn.textContent = 'JUMP';
    }

    const grindBtn = this._actionButtons.get('grind');
    if (grindBtn) {
      if (state === 'GRIND') grindBtn.textContent = 'GRINDING';
      else if (state === 'MANUAL') grindBtn.textContent = 'MANUAL';
      else if (state === 'AIRBORNE' || state === 'GLIDE') grindBtn.textContent = 'GRIND';
      else grindBtn.textContent = 'MANUAL';
    }

    const dashBtn = this._actionButtons.get('dash');
    if (dashBtn) {
      const isAir = state === 'AIRBORNE' || state === 'GLIDE';
      dashBtn.style.opacity = isAir && !dashReady ? '0.42' : '';
    }
  }

  update(state, trickState) {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this._lastUpdateMs) * 0.001));
    this._lastUpdateMs = now;

    if (!this.enabled) return;

    // Continuous smooth camera turning from the Right Look Thumbstick (works in Photo Mode too!)
    if (!this._isGameplayBlocked(true) && (this._lookStickVec.x !== 0 || this._lookStickVec.y !== 0)) {
      const sens = this.lookSensitivity;
      this.engine.applyLookDelta(
        this._lookStickVec.x * MOBILE_CONFIG.lookStickSpeedX * sens * dt,
        this._lookStickVec.y * MOBILE_CONFIG.lookStickSpeedY * sens * dt
      );
    }

    if (this._isGameplayBlocked(false)) {
      if (this.joyTouchId !== null || this._activeActions.size > 0) {
        this._releaseJoystick();
        if (this._activeActions.size > 0) this._releaseAllInputs();
      }
      return;
    }

    const isAir = state === 'AIRBORNE' || state === 'GLIDE';
    if (isAir !== this._lastAirborne && this.trickRow) {
      this._lastAirborne = isAir;
      this.trickRow.classList.toggle('airborne', isAir);
    }

    const specialReady = Boolean(trickState && trickState.specialActive);
    if (specialReady !== this._lastSpecialVisible && this.specialRow) {
      this._lastSpecialVisible = specialReady;
      this._specialVisible = specialReady;
      this.specialRow.classList.toggle('visible', specialReady);
      if (specialReady) this._vibrate(20);
    }

    const dashReady = Boolean(this.squirrel && this.squirrel.airDashAvailable);
    if (state !== this._lastState || dashReady !== this._lastDashReady) {
      this._lastState = state;
      this._lastDashReady = dashReady;
      this._syncContextualLabels(state, dashReady);
    }
  }

  dispose() {
    this._releaseAllInputs();
    for (let i = 0; i < this._cleanupFns.length; i++) {
      this._cleanupFns[i]();
    }
    this._cleanupFns.length = 0;
    this._customActions.clear();

    if (this.layer && this.layer.parentNode) {
      this.layer.parentNode.removeChild(this.layer);
    }
    if (this.toggleBtn && this.toggleBtn.parentNode) {
      this.toggleBtn.parentNode.removeChild(this.toggleBtn);
    }
    if (this.menuBtn && this.menuBtn.parentNode) {
      this.menuBtn.parentNode.removeChild(this.menuBtn);
    }
    if (this._styleEl && this._styleEl.parentNode) {
      this._styleEl.parentNode.removeChild(this._styleEl);
    }
    document.body.classList.remove('mobile-mode', 'mobile-pills-open');
  }
}
