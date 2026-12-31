const MOBILE_CONFIG = {
  deadzone: 0.2,
  lookDeadzone: 0.12,
  lookStickYawRate: 2.95,   // rad/s at full horizontal tilt
  lookStickPitchRate: 2.15, // rad/s at full vertical tilt
  sprintThreshold: 0.72,
  maxOriginShiftPx: 14,
  lookMaxOriginShiftPx: 10,
  lookBaseX: 1.35,
  lookBaseY: 1.25,
  lookAccelMax: 1.85,
  pinchZoomSensitivity: 0.014,
  doubleTapWindowMs: 280,
  doubleTapMaxMovePx: 14,
  syntheticMouseGuardMs: 600,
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
      { act: 'scream',  cls: 'chaos', label: '📢 SCREAM',  aria: 'Scream Shockwave',   haptic: 16 },
      { act: 'ragdoll', cls: 'chaos', label: '🤸 RAGDOLL', aria: 'Toggle Ragdoll',     haptic: 14 },
      { act: 'dash',    cls: 'dash',  label: '⚡ DASH',    aria: 'Sprint or Air Dash', haptic: 12 }
    ]
  },
  {
    id: '',
    className: 'mobile-primary-row',
    buttons: [
      { act: 'grind', cls: 'grind', label: 'GRIND / MANUAL', aria: 'Grind Rail or Manual', haptic: 12 },
      { act: 'jump',  cls: 'jump',  label: 'JUMP / GLIDE',   aria: 'Jump or Glide',        haptic: 14 }
    ]
  }
];

export class MobileControls {
  constructor(engine) {
    this.engine = engine;
    this.squirrel = engine.squirrel;

    this.isTouchDevice = this._detectDefaultTouchMode();

    this.enabled = this.isTouchDevice;
    this._explicitOverride = false;
    this.hapticsEnabled = MOBILE_CONFIG.hapticsEnabled;
    this.lookSensitivity = 1.0;
    this.mirrored = false;

    // Cross-browser touch timestamp to suppress synthetic mouse events on iOS Safari & Firefox
    this._lastTouchTime = -Infinity;
    this._lastUpdateMs = performance.now();

    // Runtime-tunable thumbstick thresholds
    this.deadzone = MOBILE_CONFIG.deadzone;
    this.lookDeadzone = MOBILE_CONFIG.lookDeadzone;
    this.sprintThreshold = MOBILE_CONFIG.sprintThreshold;

    // Left Movement Thumbstick tracking (supports both Touch and Mouse preview)
    this.joyTouchId = null;
    this.joyMouseActive = false;
    this.joyOrigin = { x: 0, y: 0 };
    this.joyMaxRadius = 48;
    this._joySprinting = false;
    this._lastKnobX = 0;
    this._lastKnobY = 0;

    // Right Camera Look Thumbstick tracking (independent multi-touch ID + Mouse preview)
    this.lookStickTouchId = null;
    this.lookStickMouseActive = false;
    this.lookStickOrigin = { x: 0, y: 0 };
    this.lookStickMaxRadius = 40;
    this._lookStickX = 0;
    this._lookStickY = 0;
    this._lookStickMag = 0;
    this._lastLookKnobX = 0;
    this._lastLookKnobY = 0;
    this._lookStickStart = { x: 0, y: 0 };
    this._lookStickMoved = false;
    this._lastLookStickTapTime = 0;

    // Open-screen camera look, two-finger pinch zoom & double-tap quick-center
    this.lookTouchId = null;
    this.pinchTouchId = null;
    this.lastLook = { x: 0, y: 0 };
    this._lookStart = { x: 0, y: 0 };
    this._lookMoved = false;
    this._lastCanvasTapTime = 0;
    this._pinchPos = { x: 0, y: 0 };
    this._lastPinchDist = 0;

    // Active action button state tracking (prevents stuck keys & multi-touch misfires)
    this._activeActions = new Set();
    this._actionTouchIds = new Map(); // touchId -> { btn, act }
    this._mouseAction = null;         // { btn, act } for desktop mouse-preview release safety
    this._actionButtons = new Map();  // act -> HTMLElement
    this._buttonMeta = new Map();     // act -> config entry
    this._customActions = new Map();  // act -> { onDown, onUp, haptic }
    this._dashSprintHeld = false;

    // Cached render state for zero-allocation / zero-churn 60 FPS update()
    this._lastAirborne = null;
    this._lastSpecialVisible = null;
    this._lastState = null;
    this._lastDashReady = null;
    this._lastControlsHidden = null;
    this._specialVisible = false;
    this._airborneVisible = false;

    this._cleanupFns = [];

    this._buildTouchUI();
    this._bindTouchEvents();
    this._applyEnabled(this.enabled);
  }

  /**
   * Smart initial input-mode detection:
   * Windows/macOS/Linux desktops & touchscreen laptops with a mouse/trackpad
   * (`pointer: fine` / `hover: hover`) boot into Desktop (MnK) mode, while phones
   * & tablets (`pointer: coarse` primary or mobile UA without a fine primary pointer)
   * boot into Touch mode. Hybrid devices still auto-adapt dynamically unless overridden.
   */
  _detectDefaultTouchMode() {
    if (typeof window === 'undefined') return false;
    const mq = (q) => Boolean(window.matchMedia && window.matchMedia(q).matches);

    const hasFinePrimary = mq('(pointer: fine)');
    const hasHoverPrimary = mq('(hover: hover)');
    const hasCoarsePrimary = mq('(pointer: coarse)');
    const hasTouchHardware =
      'ontouchstart' in window ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
    const uaMobile =
      Boolean(typeof navigator !== 'undefined' && navigator.userAgentData && navigator.userAgentData.mobile) ||
      /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(
        (typeof navigator !== 'undefined' && navigator.userAgent) || ''
      );

    // Desktops & touch-capable laptops with a fine primary mouse/trackpad default to MnK
    if ((hasFinePrimary || hasHoverPrimary) && !hasCoarsePrimary && !uaMobile) {
      return false;
    }
    if (hasCoarsePrimary && !hasFinePrimary) {
      return true;
    }
    if (uaMobile && hasTouchHardware) {
      return true;
    }
    return Boolean(hasTouchHardware && !hasFinePrimary && !hasHoverPrimary);
  }

  _autoSwitchMode(enableTouch) {
    if (this._explicitOverride || this.enabled === Boolean(enableTouch)) return;
    this._applyEnabled(enableTouch);
    if (this.engine && typeof this.engine._syncMenuUI === 'function') {
      this.engine._syncMenuUI();
    }
    if (this.engine && typeof this.engine._syncScreensUI === 'function') {
      this.engine._syncScreensUI();
    }
  }

  _noteTouchActivity() {
    this._lastTouchTime = performance.now();
  }

  _isSyntheticMouse(e) {
    if (e && e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return true;
    return (performance.now() - this._lastTouchTime) < MOBILE_CONFIG.syntheticMouseGuardMs;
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

  _isLookBlocked() {
    if (!this.engine) return true;
    if (this.engine.runFinished) return true;
    if (!this.engine.gameActive) return true;
    if (this.engine.wardrobe && this.engine.wardrobe.isOpen()) return true;
    return false;
  }

  _isGameplayBlocked() {
    if (this._isLookBlocked()) return true;
    if (this.engine.photoMode) return true;
    return false;
  }

  _on(target, type, handler, options) {
    if (!target) return;
    target.addEventListener(type, handler, options);
    this._cleanupFns.push(() => target.removeEventListener(type, handler, options));
  }

  _buildTouchUI() {
    const layer = document.createElement('div');
    layer.id = 'mobile-controls';
    layer.setAttribute('aria-label', 'Touch Controls');

    const renderRow = (row) => {
      const idAttr = row.id ? ` id="${row.id}"` : '';
      const clsAttr = row.className ? ` class="${row.className}"` : '';
      const btnsHtml = row.buttons.map((b) => {
        this._buttonMeta.set(b.act, b);
        return `<button class="m-btn ${b.cls}" data-act="${b.act}" type="button" aria-label="${b.aria}">${b.label}</button>`;
      }).join('');
      return `<div${idAttr}${clsAttr}>${btnsHtml}</div>`;
    };

    const [specialRowDef, trickRowDef, utilRowDef, primaryRowDef] = ACTION_ROWS;

    layer.innerHTML = `
      <div id="mobile-joy-zone">
        <div id="mobile-joy-base">
          <div id="mobile-joy-knob"></div>
        </div>
        <div class="joy-hint">PUSH EDGE TO SPRINT</div>
      </div>
      <div id="mobile-look-zone" aria-label="Camera Look Thumbstick">
        <div id="mobile-look-base">
          <span class="look-pip up" aria-hidden="true">▲</span>
          <span class="look-pip down" aria-hidden="true">▼</span>
          <span class="look-pip left" aria-hidden="true">◄</span>
          <span class="look-pip right" aria-hidden="true">►</span>
          <div id="mobile-look-knob"></div>
        </div>
        <div class="look-hint">LOOK</div>
      </div>
      ${renderRow(specialRowDef)}
      <div id="mobile-action-cluster">
        <div class="mobile-mid-row">
          ${renderRow(trickRowDef)}
          ${renderRow(utilRowDef)}
        </div>
        ${renderRow(primaryRowDef)}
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
    this.specialRow = document.getElementById('mobile-special-row');
    this.trickRow = document.getElementById('mobile-trick-row');
    this._midRow = layer.querySelector('.mobile-mid-row');
    this._primaryRow = layer.querySelector('.mobile-primary-row');

    const buttons = layer.querySelectorAll('.m-btn');
    for (let i = 0; i < buttons.length; i++) {
      const btn = buttons[i];
      this._actionButtons.set(btn.dataset.act, btn);
    }

    this._jumpBtn = this._actionButtons.get('jump') || null;
    this._grindBtn = this._actionButtons.get('grind') || null;
    this._dashBtn = this._actionButtons.get('dash') || null;
  }

  _syncControlsVisibility(hidden) {
    const isHidden = Boolean(hidden);
    if (isHidden !== this._lastControlsHidden) {
      this._lastControlsHidden = isHidden;
      if (this.layer) {
        this.layer.classList.toggle('controls-hidden', isHidden);
      }
    }
  }

  _applyEnabled(flag) {
    this.enabled = Boolean(flag);
    document.body.classList.toggle('mobile-mode', this.enabled);
    if (this.enabled && document.pointerLockElement) {
      document.exitPointerLock();
    }
    if (!this.enabled) {
      this._releaseAllInputs();
    } else {
      if (this.engine && this.engine.hud && typeof this.engine.hud.setChecklistCollapsed === 'function') {
        this.engine.hud.setChecklistCollapsed(true);
      }
      this._syncControlsVisibility(this._isGameplayBlocked());
    }
  }

  /* =========================================================================
   * PUBLIC CONFIGURATION & EXTENSIBILITY API
   * ========================================================================= */
  setEnabled(flag) {
    this._explicitOverride = true;
    this._applyEnabled(flag);
  }

  setSensitivity(mult) {
    const n = Number(mult);
    if (Number.isFinite(n)) {
      this.lookSensitivity = Math.max(0.4, Math.min(2.5, n));
    }
  }

  setJoystickConfig(opts = {}) {
    if (Number.isFinite(opts.deadzone)) {
      this.deadzone = Math.max(0.05, Math.min(0.45, opts.deadzone));
    }
    if (Number.isFinite(opts.lookDeadzone)) {
      this.lookDeadzone = Math.max(0.04, Math.min(0.35, opts.lookDeadzone));
    }
    if (Number.isFinite(opts.sprintThreshold)) {
      this.sprintThreshold = Math.max(0.45, Math.min(0.95, opts.sprintThreshold));
    }
  }

  setHapticsEnabled(flag) {
    this.hapticsEnabled = Boolean(flag);
  }

  /**
   * Swap movement thumbstick & right-hand cluster (action buttons + look stick) for left-handed ergonomics.
   * @param {boolean} flag
   */
  setMirroredLayout(flag) {
    this.mirrored = Boolean(flag);
    if (!this.joyZone || !this.actionCluster) return;
    if (this.mirrored) {
      this.joyZone.style.left = 'auto';
      this.joyZone.style.right = 'max(14px, env(safe-area-inset-right))';
      if (this.lookZone) {
        this.lookZone.style.right = 'auto';
        this.lookZone.style.left = 'max(14px, env(safe-area-inset-left))';
      }
      if (this.specialRow) {
        this.specialRow.style.right = 'auto';
        this.specialRow.style.left = 'calc(max(14px, env(safe-area-inset-left)) + 104px)';
      }
      this.actionCluster.style.right = 'auto';
      this.actionCluster.style.left = 'max(14px, env(safe-area-inset-left))';
      this.actionCluster.style.alignItems = 'flex-start';
      if (this._midRow) this._midRow.style.flexDirection = 'row-reverse';
      if (this._primaryRow) this._primaryRow.style.flexDirection = 'row-reverse';
    } else {
      this.joyZone.style.left = '';
      this.joyZone.style.right = '';
      if (this.lookZone) {
        this.lookZone.style.right = '';
        this.lookZone.style.left = '';
      }
      if (this.specialRow) {
        this.specialRow.style.right = '';
        this.specialRow.style.left = '';
      }
      this.actionCluster.style.right = '';
      this.actionCluster.style.left = '';
      this.actionCluster.style.alignItems = '';
      if (this._midRow) this._midRow.style.flexDirection = '';
      if (this._primaryRow) this._primaryRow.style.flexDirection = '';
    }
  }

  registerAction(act, handlers) {
    if (typeof act === 'string' && act && handlers) {
      this._customActions.set(act, {
        onDown: typeof handlers.onDown === 'function' ? handlers.onDown : null,
        onUp: typeof handlers.onUp === 'function' ? handlers.onUp : null,
        haptic: Number(handlers.haptic) || 10
      });
    }
  }

  unregisterAction(act) {
    return this._customActions.delete(act);
  }

  setButtonVisible(act, visible) {
    const btn = this._actionButtons.get(act);
    if (btn) btn.style.display = visible ? '' : 'none';
  }

  getConfig() {
    return {
      enabled: this.enabled,
      isTouchDevice: this.isTouchDevice,
      mirrored: this.mirrored,
      lookSensitivity: this.lookSensitivity,
      hapticsEnabled: this.hapticsEnabled,
      deadzone: this.deadzone,
      lookDeadzone: this.lookDeadzone,
      sprintThreshold: this.sprintThreshold
    };
  }

  /* =========================================================================
   * LEFT MOVEMENT THUMBSTICK
   * ========================================================================= */
  _beginJoystick(clientX, clientY) {
    // Measure un-transformed joyZone & base width so repeated touches never accumulate drift
    const zoneRect = this.joyZone.getBoundingClientRect();
    const baseCx = zoneRect.left + zoneRect.width * 0.5;
    const baseCy = zoneRect.top + zoneRect.height * 0.5;

    const ringWidth = this.joyBase.offsetWidth || zoneRect.width || 116;
    this.joyMaxRadius = Math.max(36, ringWidth * 0.41);

    // Subtle floating-stick recenter toward landing thumb, clamped inside joy-zone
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

    if (Math.abs(dx - this._lastKnobX) >= 0.4 || Math.abs(dy - this._lastKnobY) >= 0.4) {
      this._lastKnobX = dx;
      this._lastKnobY = dy;
      this.joyKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    }

    const nx = dx / maxR; // -1..+1
    const ny = dy / maxR; // -1..+1 (up is negative)
    const mag = Math.min(1, dist / maxR);
    const dead = this.deadzone;

    const k = this.squirrel.keys;
    k.left     = nx < -dead;
    k.right    = nx > dead;
    k.forward  = ny < -dead;
    k.backward = ny > dead;

    // Avoid firing sprint haptics/glow when counter-steering balance on a rail or manual
    const isBalancing = this.squirrel.state === 'GRIND' || this.squirrel.state === 'MANUAL';
    const wantSprint = !isBalancing && mag > this.sprintThreshold;
    if (wantSprint !== this._joySprinting) {
      if (wantSprint) this._vibrate(8);
      this._joySprinting = wantSprint;
      this.joyBase.classList.toggle('sprinting', wantSprint);
    }
    k.sprint = wantSprint || this._dashSprintHeld;
  }

  _releaseJoystick() {
    this.joyTouchId = null;
    this.joyMouseActive = false;
    this._joySprinting = false;
    this._lastKnobX = 0;
    this._lastKnobY = 0;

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
   * RIGHT CAMERA LOOK THUMBSTICK
   * ========================================================================= */
  _beginLookStick(clientX, clientY) {
    if (!this.lookZone || !this.lookBase) return;
    const zoneRect = this.lookZone.getBoundingClientRect();
    const baseCx = zoneRect.left + zoneRect.width * 0.5;
    const baseCy = zoneRect.top + zoneRect.height * 0.5;

    const ringWidth = this.lookBase.offsetWidth || zoneRect.width || 96;
    this.lookStickMaxRadius = Math.max(30, ringWidth * 0.41);

    const maxShift = MOBILE_CONFIG.lookMaxOriginShiftPx;
    let shiftX = clientX - baseCx;
    let shiftY = clientY - baseCy;
    const shiftDist = Math.hypot(shiftX, shiftY);
    if (shiftDist > maxShift) {
      shiftX = (shiftX / shiftDist) * maxShift;
      shiftY = (shiftY / shiftDist) * maxShift;
    }

    this.lookStickOrigin.x = baseCx + shiftX;
    this.lookStickOrigin.y = baseCy + shiftY;
    this._lookStickStart.x = clientX;
    this._lookStickStart.y = clientY;
    this._lookStickMoved = false;

    this.lookBase.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0)`;
    this.lookBase.classList.add('active');
    this._updateLookStickCoords(clientX, clientY);
  }

  _updateLookStickCoords(clientX, clientY) {
    if (!this.lookKnob) return;
    let dx = clientX - this.lookStickOrigin.x;
    let dy = clientY - this.lookStickOrigin.y;
    const dist = Math.hypot(dx, dy);
    const maxR = this.lookStickMaxRadius;

    if (!this._lookStickMoved && Math.hypot(clientX - this._lookStickStart.x, clientY - this._lookStickStart.y) > MOBILE_CONFIG.doubleTapMaxMovePx) {
      this._lookStickMoved = true;
    }

    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }

    if (Math.abs(dx - this._lastLookKnobX) >= 0.4 || Math.abs(dy - this._lastLookKnobY) >= 0.4) {
      this._lastLookKnobX = dx;
      this._lastLookKnobY = dy;
      this.lookKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    }

    this._lookStickX = dx / maxR;
    this._lookStickY = dy / maxR;
    this._lookStickMag = Math.min(1, dist / maxR);
  }

  _releaseLookStick(checkDoubleTap = false) {
    const wasTap = checkDoubleTap && !this._lookStickMoved && !this._isGameplayBlocked();
    this.lookStickTouchId = null;
    this.lookStickMouseActive = false;
    this._lookStickX = 0;
    this._lookStickY = 0;
    this._lookStickMag = 0;
    this._lastLookKnobX = 0;
    this._lastLookKnobY = 0;
    this._lookStickMoved = false;

    if (this.lookKnob) this.lookKnob.style.transform = 'translate3d(0px, 0px, 0)';
    if (this.lookBase) {
      this.lookBase.style.transform = 'translate3d(0px, 0px, 0)';
      this.lookBase.classList.remove('active');
    }

    if (wasTap) {
      const now = performance.now();
      if (now - this._lastLookStickTapTime <= MOBILE_CONFIG.doubleTapWindowMs) {
        this._lastLookStickTapTime = 0;
        this._centerCameraBehindSquirrel();
      } else {
        this._lastLookStickTapTime = now;
      }
    }
  }

  _applyLookStick(dt) {
    const mag = this._lookStickMag;
    const dead = this.lookDeadzone;
    if (mag <= dead || dt <= 0 || !this.engine) return;

    const adj = Math.min(1, (mag - dead) / Math.max(0.01, 1 - dead));
    // Smooth quadratic twin-stick curve: gentle precision near center, snappy spin at outer edge
    const curve = adj * (0.45 + 0.55 * adj);
    const invMag = 1 / Math.max(0.0001, mag);
    const dirX = this._lookStickX * invMag;
    const dirY = this._lookStickY * invMag;

    const engSens = Math.max(0.0001, this.engine.lookSensitivity || 0.0023);
    const yawRad = dirX * curve * MOBILE_CONFIG.lookStickYawRate * this.lookSensitivity * dt;
    const pitchRad = dirY * curve * MOBILE_CONFIG.lookStickPitchRate * this.lookSensitivity * dt;

    this.engine.applyLookDelta(yawRad / engSens, pitchRad / engSens);
  }

  _releaseAllInputs() {
    this._releaseJoystick();
    this._releaseLookStick(false);
    this.lookTouchId = null;
    this.pinchTouchId = null;
    this._lastPinchDist = 0;
    this._mouseAction = null;

    if (this._activeActions.size > 0) {
      for (const act of this._activeActions) {
        const btn = this._actionButtons.get(act);
        if (btn) btn.classList.remove('pressed');
        this._handleActionUp(act);
      }
      this._activeActions.clear();
    }

    this._actionTouchIds.clear();
    this._dashSprintHeld = false;
    this.squirrel.keys.sprint = false;
  }

  _clearHiddenButtonStates(actions) {
    for (let i = 0; i < actions.length; i++) {
      const act = actions[i];
      const btn = this._actionButtons.get(act);
      if (btn) btn.classList.remove('pressed');
      this._activeActions.delete(act);
      if (this._mouseAction && this._mouseAction.act === act) {
        this._mouseAction = null;
      }
      for (const [touchId, held] of this._actionTouchIds) {
        if (held.act === act) this._actionTouchIds.delete(touchId);
      }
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

  _centerCameraBehindSquirrel() {
    if (!this.engine || !this.squirrel || this.engine.photoMode) return;
    this.engine.camYaw = this.squirrel.facingYaw + Math.PI;
    this.engine.camPitch = this.engine.isFirstPerson ? 0.0 : 0.24;
    this._vibrate(10);
  }

  _isHiddenRowAction(act) {
    if ((act === 'special1' || act === 'special2') && !this._specialVisible) return true;
    if ((act === 'flip' || act === 'roll' || act === 'whip') && !this._airborneVisible) return true;
    if ((act === 'scream' || act === 'ragdoll') && this._airborneVisible) return true;
    return false;
  }

  _bindTouchEvents() {
    // 0. Smart hybrid auto-switching: real touch enables Touch UI; real physical keyboard/mouse restores MnK!
    this._on(window, 'touchstart', () => {
      this._noteTouchActivity();
      this.isTouchDevice = true;
      this._autoSwitchMode(true);
    }, { passive: true });

    this._on(window, 'keydown', (e) => {
      if (this._explicitOverride || !this.enabled || e.repeat) return;
      if (/^(Key[WASDQEFCR]|Space|ShiftLeft|ShiftRight|Arrow)/.test(e.code)) {
        this._autoSwitchMode(false);
      }
    });

    this._on(window, 'pointermove', (e) => {
      if (this._explicitOverride || !this.enabled) return;
      if (e.pointerType === 'mouse' && !this._isSyntheticMouse(e)) {
        this._autoSwitchMode(false);
      }
    }, { passive: true });

    // 1. Left Movement Thumbstick Touch & Desktop Mouse Preview
    this._on(this.joyZone, 'touchstart', (e) => {
      this._noteTouchActivity();
      if (!this.enabled || this._isGameplayBlocked()) return;
      e.preventDefault();
      this.engine.sound.unlock();
      if (this.joyTouchId !== null) return;

      const t = e.changedTouches[0];
      if (!t) return;
      this.joyTouchId = t.identifier;
      this._beginJoystick(t.clientX, t.clientY);
    }, { passive: false });

    this._on(this.joyZone, 'mousedown', (e) => {
      if (!this.enabled || this._isGameplayBlocked() || e.button !== 0 || this._isSyntheticMouse(e)) return;
      e.preventDefault();
      e.stopPropagation();
      this.engine.sound.unlock();
      this.joyMouseActive = true;
      this._beginJoystick(e.clientX, e.clientY);
    });

    // 1b. Right Camera Look Thumbstick Touch & Desktop Mouse Preview
    this._on(this.lookZone, 'touchstart', (e) => {
      this._noteTouchActivity();
      if (!this.enabled || this._isGameplayBlocked()) return;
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
      if (!this.enabled || this._isGameplayBlocked() || e.button !== 0 || this._isSyntheticMouse(e)) return;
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
      if (this.lookStickMouseActive) this._releaseLookStick(true);
      if (this._mouseAction) {
        const held = this._mouseAction;
        this._mouseAction = null;
        this._releaseActionButton(held.btn, held.act);
      }
    });

    // 2. Global Multi-Touch Move / End / Cancel
    this._on(window, 'touchmove', (e) => {
      this._noteTouchActivity();
      if (!this.enabled) return;
      const touches = e.changedTouches;
      let pinchUpdated = false;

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
          if (!this._lookMoved && Math.hypot(t.clientX - this._lookStart.x, t.clientY - this._lookStart.y) > MOBILE_CONFIG.doubleTapMaxMovePx) {
            this._lookMoved = true;
          }
          if (this.pinchTouchId !== null) {
            pinchUpdated = true;
          } else {
            this._applyAcceleratedLook(dx, dy);
          }
        } else if (t.identifier === this.pinchTouchId) {
          e.preventDefault();
          this._pinchPos.x = t.clientX;
          this._pinchPos.y = t.clientY;
          pinchUpdated = true;
        }
      }

      if (pinchUpdated && this.lookTouchId !== null && this.pinchTouchId !== null && !this.engine.isFirstPerson) {
        const dist = Math.hypot(this.lastLook.x - this._pinchPos.x, this.lastLook.y - this._pinchPos.y);
        if (this._lastPinchDist > 0) {
          const delta = (this._lastPinchDist - dist) * MOBILE_CONFIG.pinchZoomSensitivity;
          this.engine.camZoomOffset = Math.max(-1.8, Math.min(3.2, this.engine.camZoomOffset + delta));
        }
        this._lastPinchDist = dist;
      }
    }, { passive: false });

    const endTouch = (e) => {
      this._noteTouchActivity();
      const touches = e.changedTouches;
      for (let i = 0; i < touches.length; i++) {
        const id = touches[i].identifier;
        if (id === this.joyTouchId) {
          this._releaseJoystick();
        }
        if (id === this.lookStickTouchId) {
          this._releaseLookStick(e.type === 'touchend');
        }
        if (id === this.lookTouchId) {
          if (this.pinchTouchId !== null) {
            // Seamlessly hand off remaining pinch finger to camera look
            this.lookTouchId = this.pinchTouchId;
            this.pinchTouchId = null;
            this.lastLook.x = this._pinchPos.x;
            this.lastLook.y = this._pinchPos.y;
            this._lookMoved = true;
            this._lastPinchDist = 0;
          } else {
            if (!this._lookMoved && !this._isGameplayBlocked()) {
              const now = performance.now();
              if (now - this._lastCanvasTapTime <= MOBILE_CONFIG.doubleTapWindowMs) {
                this._lastCanvasTapTime = 0;
                this._centerCameraBehindSquirrel();
              } else {
                this._lastCanvasTapTime = now;
              }
            }
            this.lookTouchId = null;
            this._lastPinchDist = 0;
          }
        } else if (id === this.pinchTouchId) {
          this.pinchTouchId = null;
          this._lastPinchDist = 0;
        }
        const held = this._actionTouchIds.get(id);
        if (held) {
          this._actionTouchIds.delete(id);
          // Only release the action if no other active touch ID still holds the same button
          let stillHeld = false;
          for (const other of this._actionTouchIds.values()) {
            if (other.act === held.act) {
              stillHeld = true;
              break;
            }
          }
          if (!stillHeld) {
            this._releaseActionButton(held.btn, held.act);
          }
        }
      }
    };
    this._on(window, 'touchend', endTouch);
    this._on(window, 'touchcancel', endTouch);

    // Auto-clear held touch inputs on window blur, tab switch, or screen rotation
    this._on(window, 'blur', () => this._releaseAllInputs());
    this._on(window, 'orientationchange', () => {
      this._releaseJoystick();
      this._releaseLookStick(false);
    });
    this._on(window, 'resize', () => {
      if (this.joyTouchId !== null || this.joyMouseActive) this._releaseJoystick();
      if (this.lookStickTouchId !== null || this.lookStickMouseActive) this._releaseLookStick(false);
    });
    this._on(document, 'visibilitychange', () => {
      if (document.hidden) this._releaseAllInputs();
    });

    // 3. Open-Screen Touch-Drag Camera Look & Two-Finger Pinch Zoom (on WebGL canvas)
    const canvas = this.engine.renderer && this.engine.renderer.domElement;
    if (canvas) {
      this._on(canvas, 'touchstart', (e) => {
        this._noteTouchActivity();
        if (!this.enabled || this._isLookBlocked()) return;
        e.preventDefault();
        this.engine.sound.unlock();

        const touches = e.changedTouches;
        for (let i = 0; i < touches.length; i++) {
          const t = touches[i];
          if (this.lookTouchId === null) {
            this.lookTouchId = t.identifier;
            this.lastLook.x = t.clientX;
            this.lastLook.y = t.clientY;
            this._lookStart.x = t.clientX;
            this._lookStart.y = t.clientY;
            this._lookMoved = false;
          } else if (this.pinchTouchId === null) {
            this.pinchTouchId = t.identifier;
            this._pinchPos.x = t.clientX;
            this._pinchPos.y = t.clientY;
            this._lastPinchDist = Math.hypot(this.lastLook.x - t.clientX, this.lastLook.y - t.clientY);
            this._lookMoved = true;
          }
        }
      }, { passive: false });
    }

    // 4. Ergonomic Action Buttons (Multi-Touch ID tracked + Mouse preview fallback)
    for (const [act, btn] of this._actionButtons) {
      this._on(btn, 'touchstart', (e) => {
        this._noteTouchActivity();
        if (!this.enabled || this._isGameplayBlocked() || this._isHiddenRowAction(act)) return;
        e.preventDefault();
        e.stopPropagation();
        this.engine.sound.unlock();

        for (let i = 0; i < e.changedTouches.length; i++) {
          this._actionTouchIds.set(e.changedTouches[i].identifier, { btn, act });
        }
        this._pressActionButton(btn, act);
      }, { passive: false });

      this._on(btn, 'mousedown', (e) => {
        if (!this.enabled || this._isGameplayBlocked() || e.button !== 0 || this._isSyntheticMouse(e) || this._isHiddenRowAction(act)) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        this.engine.sound.unlock();
        this._mouseAction = { btn, act };
        this._pressActionButton(btn, act);
      });

      this._on(btn, 'mouseup', (e) => {
        if (this._isSyntheticMouse(e)) return;
        e.preventDefault();
        e.stopPropagation();
        if (this._mouseAction && this._mouseAction.act === act) this._mouseAction = null;
        this._releaseActionButton(btn, act);
      });

      this._on(btn, 'mouseleave', () => {
        if (this._mouseAction && this._mouseAction.act === act) {
          this._mouseAction = null;
          this._releaseActionButton(btn, act);
        }
      });
    }
  }

  _pressActionButton(btn, act) {
    btn.classList.add('pressed');
    if (this._activeActions.has(act)) return;
    this._activeActions.add(act);

    const custom = this._customActions.get(act);
    const meta = this._buttonMeta.get(act);
    const hapticMs = custom ? custom.haptic : (meta && meta.haptic);
    if (hapticMs) this._vibrate(hapticMs);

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
    if (custom && custom.onDown) {
      custom.onDown(this.engine, this.squirrel);
      return;
    }

    const sq = this.squirrel;
    if (act === 'jump') {
      sq.onKeyDown('Space');
    } else if (act === 'grind') {
      const horizSpeed = Math.hypot(sq.velocity.x, sq.velocity.z);
      if (sq.grounded && (horizSpeed > 1.0 || this.engine.tricks?.active)) {
        sq.onKeyDown('KeyC'); // Hold for Nose-Manual while moving on ground
      } else {
        sq.onKeyDown('KeyF'); // Snap to nearest spline (midair or standstill near a rail)
        if (sq.state !== 'GRIND') {
          sq.onKeyDown('KeyC'); // Fallback to Acorn Tuck / land-into-manual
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
    if (custom && custom.onUp) {
      custom.onUp(this.engine, this.squirrel);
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
    if (this._jumpBtn) {
      if (state === 'RAGDOLL') this._jumpBtn.textContent = 'HOP OUT';
      else if (state === 'WALLRUN') this._jumpBtn.textContent = 'WALL-KICK';
      else if (state === 'CLIMB') this._jumpBtn.textContent = 'TRUNK KICK';
      else if (state === 'GRIND') this._jumpBtn.textContent = 'RAIL HOP';
      else if (state === 'GLIDE') this._jumpBtn.textContent = 'GLIDING';
      else if (state === 'AIRBORNE') this._jumpBtn.textContent = 'HOLD GLIDE';
      else this._jumpBtn.textContent = 'JUMP / GLIDE';
    }

    if (this._grindBtn) {
      if (state === 'GRIND') this._grindBtn.textContent = 'GRINDING';
      else if (state === 'MANUAL') this._grindBtn.textContent = 'MANUAL';
      else if (state === 'AIRBORNE' || state === 'GLIDE') this._grindBtn.textContent = 'GRIND / TUCK';
      else this._grindBtn.textContent = 'HOLD MANUAL';
    }

    if (this._dashBtn) {
      const isAir = state === 'AIRBORNE' || state === 'GLIDE';
      this._dashBtn.textContent = isAir ? '⚡ AIR DASH' : '⚡ SPRINT';
      this._dashBtn.style.opacity = isAir && !dashReady ? '0.45' : '';
    }
  }

  update(state, trickState, dtArg) {
    const now = performance.now();
    const dt = Number.isFinite(dtArg)
      ? Math.max(0, Math.min(0.05, dtArg))
      : Math.max(0, Math.min(0.05, (now - this._lastUpdateMs) * 0.001));
    this._lastUpdateMs = now;

    if (!this.enabled) return;

    const blocked = this._isGameplayBlocked();
    this._syncControlsVisibility(blocked);

    if (blocked) {
      if (
        this.joyTouchId !== null ||
        this.joyMouseActive ||
        this.lookStickTouchId !== null ||
        this.lookStickMouseActive ||
        this._activeActions.size > 0
      ) {
        this._releaseJoystick();
        this._releaseLookStick(false);
        this._mouseAction = null;
        if (this._activeActions.size > 0) {
          for (const act of this._activeActions) {
            const btn = this._actionButtons.get(act);
            if (btn) btn.classList.remove('pressed');
            this._handleActionUp(act);
          }
          this._activeActions.clear();
          this._actionTouchIds.clear();
        }
      }
      if (this._isLookBlocked() && (this.lookTouchId !== null || this.pinchTouchId !== null)) {
        this.lookTouchId = null;
        this.pinchTouchId = null;
        this._lastPinchDist = 0;
      }
      return;
    }

    // Apply continuous analog camera rotation from the Right Look Thumbstick
    if (this._lookStickMag > this.lookDeadzone) {
      this._applyLookStick(dt);
    }

    // Clear sprint ring glow automatically if entering balance states while holding the stick
    if (this._joySprinting && (state === 'GRIND' || state === 'MANUAL')) {
      this._joySprinting = false;
      if (this.joyBase) this.joyBase.classList.remove('sprinting');
    }

    const isAir = state === 'AIRBORNE' || state === 'GLIDE';
    if (isAir !== this._lastAirborne) {
      this._lastAirborne = isAir;
      this._airborneVisible = isAir;
      if (this.trickRow) this.trickRow.classList.toggle('airborne', isAir);
      if (this.actionCluster) this.actionCluster.classList.toggle('airborne', isAir);
      this._clearHiddenButtonStates(isAir ? ['scream', 'ragdoll'] : ['flip', 'roll', 'whip']);
    }

    const specialReady = Boolean(trickState && trickState.specialActive);
    if (specialReady !== this._lastSpecialVisible) {
      this._lastSpecialVisible = specialReady;
      this._specialVisible = specialReady;
      if (this.specialRow) this.specialRow.classList.toggle('visible', specialReady);
      if (specialReady) {
        this._vibrate(20);
      } else {
        this._clearHiddenButtonStates(['special1', 'special2']);
      }
    }

    const sq = this.squirrel;
    const dashReady = Boolean(
      sq && (sq.mutators && sq.mutators.turboJet ? (sq.airDashCooldown || 0) <= 0 : sq.airDashAvailable)
    );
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
    this._actionButtons.clear();
    this._buttonMeta.clear();

    if (this.layer && this.layer.parentNode) {
      this.layer.parentNode.removeChild(this.layer);
    }
    document.body.classList.remove('mobile-mode');
  }
}
