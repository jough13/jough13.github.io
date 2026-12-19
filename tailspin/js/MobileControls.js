const MOBILE_CONFIG = {
  deadzone: 0.2,
  sprintThreshold: 0.72,
  maxOriginShiftPx: 14,
  lookBaseX: 1.35,
  lookBaseY: 1.25,
  lookAccelMax: 1.85,
  pinchZoomSensitivity: 0.014,
  doubleTapWindowMs: 280,
  doubleTapMaxMovePx: 14,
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

    this.isTouchDevice =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

    this.enabled = this.isTouchDevice;
    this.hapticsEnabled = MOBILE_CONFIG.hapticsEnabled;
    this.lookSensitivity = 1.0;
    this.mirrored = false;

    // Runtime-tunable thumbstick thresholds
    this.deadzone = MOBILE_CONFIG.deadzone;
    this.sprintThreshold = MOBILE_CONFIG.sprintThreshold;

    // Thumbstick tracking (supports both Touch and Mouse preview)
    this.joyTouchId = null;
    this.joyMouseActive = false;
    this.joyOrigin = { x: 0, y: 0 };
    this.joyMaxRadius = 52;
    this._joySprinting = false;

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
    this._actionButtons = new Map();  // act -> HTMLElement
    this._buttonMeta = new Map();     // act -> config entry
    this._customActions = new Map();  // act -> { onDown, onUp, haptic }
    this._dashSprintHeld = false;

    // Cached render state for zero-allocation / zero-churn 60 FPS update()
    this._lastAirborne = null;
    this._lastSpecialVisible = null;
    this._lastState = null;
    this._lastDashReady = null;
    this._specialVisible = false;

    this._cleanupFns = [];

    this._mountTogglePill();
    this._buildTouchUI();
    this._bindTouchEvents();
    this.setEnabled(this.enabled);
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

  _mountTogglePill() {
    const pills = document.querySelector('.quick-pills');
    if (!pills) return;

    const btn = document.createElement('button');
    btn.id = 'touch-toggle-btn';
    btn.className = 'hud-pill';
    btn.type = 'button';
    btn.title = 'Toggle Mobile Touch Controls';
    btn.setAttribute('aria-label', 'Toggle Mobile Touch Controls');
    btn.setAttribute('aria-pressed', String(this.enabled));
    btn.innerHTML = `<span id="touch-toggle-label">📱 TOUCH</span>`;

    this._on(btn, 'click', (e) => {
      e.stopPropagation();
      const next = !this.enabled;
      this.setEnabled(next);
      if (
        next &&
        this.engine &&
        this.engine._hasStartedOnce &&
        !this.engine.runFinished &&
        !(this.engine.wardrobe && this.engine.wardrobe.isOpen())
      ) {
        this.engine._enterPlaySession();
      }
    });

    pills.appendChild(btn);
    this.toggleBtn = btn;
  }

  _buildTouchUI() {
    const layer = document.createElement('div');
    layer.id = 'mobile-controls';
    layer.setAttribute('aria-label', 'Touch Controls');

    const rowsHtml = ACTION_ROWS.map((row) => {
      const idAttr = row.id ? ` id="${row.id}"` : '';
      const clsAttr = row.className ? ` class="${row.className}"` : '';
      const btnsHtml = row.buttons.map((b) => {
        this._buttonMeta.set(b.act, b);
        return `<button class="m-btn ${b.cls}" data-act="${b.act}" type="button" aria-label="${b.aria}">${b.label}</button>`;
      }).join('');
      return `<div${idAttr}${clsAttr}>${btnsHtml}</div>`;
    }).join('');

    layer.innerHTML = `
      <div id="mobile-joy-zone">
        <div id="mobile-joy-base">
          <div id="mobile-joy-knob"></div>
        </div>
        <div class="joy-hint">PUSH EDGE TO SPRINT</div>
      </div>
      <div id="mobile-action-cluster">
        ${rowsHtml}
      </div>
    `;

    document.body.appendChild(layer);

    this.layer = layer;
    this.joyZone = document.getElementById('mobile-joy-zone');
    this.joyBase = document.getElementById('mobile-joy-base');
    this.joyKnob = document.getElementById('mobile-joy-knob');
    this.actionCluster = document.getElementById('mobile-action-cluster');
    this.specialRow = document.getElementById('mobile-special-row');
    this.trickRow = document.getElementById('mobile-trick-row');

    const buttons = layer.querySelectorAll('.m-btn');
    for (let i = 0; i < buttons.length; i++) {
      const btn = buttons[i];
      this._actionButtons.set(btn.dataset.act, btn);
    }
  }

  /* =========================================================================
   * PUBLIC CONFIGURATION & EXTENSIBILITY API
   * ========================================================================= */
  setEnabled(flag) {
    this.enabled = Boolean(flag);
    document.body.classList.toggle('mobile-mode', this.enabled);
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
    }
  }

  setJoystickConfig(opts = {}) {
    if (Number.isFinite(opts.deadzone)) {
      this.deadzone = Math.max(0.05, Math.min(0.45, opts.deadzone));
    }
    if (Number.isFinite(opts.sprintThreshold)) {
      this.sprintThreshold = Math.max(0.45, Math.min(0.95, opts.sprintThreshold));
    }
  }

  setHapticsEnabled(flag) {
    this.hapticsEnabled = Boolean(flag);
  }

  /**
   * Swap thumbstick & action cluster for left-handed ergonomics.
   * @param {boolean} flag
   */
  setMirroredLayout(flag) {
    this.mirrored = Boolean(flag);
    if (!this.joyZone || !this.actionCluster) return;
    if (this.mirrored) {
      this.joyZone.style.left = 'auto';
      this.joyZone.style.right = 'max(16px, env(safe-area-inset-right))';
      this.actionCluster.style.right = 'auto';
      this.actionCluster.style.left = 'max(16px, env(safe-area-inset-left))';
      this.actionCluster.style.alignItems = 'flex-start';
    } else {
      this.joyZone.style.left = '';
      this.joyZone.style.right = '';
      this.actionCluster.style.right = '';
      this.actionCluster.style.left = '';
      this.actionCluster.style.alignItems = '';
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

  _beginJoystick(clientX, clientY) {
    const rect = this.joyBase.getBoundingClientRect();
    const baseCx = rect.left + rect.width * 0.5;
    const baseCy = rect.top + rect.height * 0.5;

    // Dynamically match responsive CSS ring size (122px / 102px / 98px)
    this.joyMaxRadius = Math.max(36, rect.width * 0.41);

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

    this.joyKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;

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

  _releaseAllInputs() {
    this._releaseJoystick();
    this.lookTouchId = null;
    this.pinchTouchId = null;
    this._lastPinchDist = 0;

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
    this.squirrel.keys.sprint = false;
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
    this.engine.camPitch = 0.24;
    this._vibrate(10);
  }

  _bindTouchEvents() {
    // 1. Virtual Thumbstick Touch & Desktop Mouse Preview
    this._on(this.joyZone, 'touchstart', (e) => {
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
      if (!this.enabled || this._isGameplayBlocked() || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      this.engine.sound.unlock();
      this.joyMouseActive = true;
      this._beginJoystick(e.clientX, e.clientY);
    });

    this._on(window, 'mousemove', (e) => {
      if (!this.enabled || !this.joyMouseActive) return;
      this._updateJoystickCoords(e.clientX, e.clientY);
    });

    this._on(window, 'mouseup', () => {
      if (this.joyMouseActive) this._releaseJoystick();
    });

    // 2. Global Multi-Touch Move / End / Cancel
    this._on(window, 'touchmove', (e) => {
      if (!this.enabled) return;
      const touches = e.changedTouches;
      let pinchUpdated = false;

      for (let i = 0; i < touches.length; i++) {
        const t = touches[i];
        if (t.identifier === this.joyTouchId) {
          e.preventDefault();
          this._updateJoystickCoords(t.clientX, t.clientY);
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
      const touches = e.changedTouches;
      for (let i = 0; i < touches.length; i++) {
        const id = touches[i].identifier;
        if (id === this.joyTouchId) {
          this._releaseJoystick();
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
    this._on(window, 'orientationchange', () => this._releaseJoystick());
    this._on(window, 'resize', () => {
      if (this.joyTouchId !== null || this.joyMouseActive) this._releaseJoystick();
    });
    this._on(document, 'visibilitychange', () => {
      if (document.hidden) this._releaseAllInputs();
    });

    // 3. Open-Screen Touch-Drag Camera Look & Two-Finger Pinch Zoom (on WebGL canvas)
    const canvas = this.engine.renderer && this.engine.renderer.domElement;
    if (canvas) {
      this._on(canvas, 'touchstart', (e) => {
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
        if (!this.enabled || this._isGameplayBlocked()) return;
        if ((act === 'special1' || act === 'special2') && !this._specialVisible) return;
        e.preventDefault();
        e.stopPropagation();
        this.engine.sound.unlock();

        for (let i = 0; i < e.changedTouches.length; i++) {
          this._actionTouchIds.set(e.changedTouches[i].identifier, { btn, act });
        }
        this._pressActionButton(btn, act);
      }, { passive: false });

      this._on(btn, 'mousedown', (e) => {
        if (!this.enabled || this._isGameplayBlocked() || e.button !== 0) return;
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
      if (sq.grounded) {
        sq.onKeyDown('KeyC'); // Hold for Nose-Manual on ground
      } else {
        sq.onKeyDown('KeyF'); // Snap to nearest spline midair
        if (sq.state === 'AIRBORNE' || sq.state === 'GLIDE') {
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
    const jumpBtn = this._actionButtons.get('jump');
    if (jumpBtn) {
      if (state === 'RAGDOLL') jumpBtn.textContent = 'HOP OUT';
      else if (state === 'WALLRUN') jumpBtn.textContent = 'WALL-KICK';
      else if (state === 'CLIMB') jumpBtn.textContent = 'TRUNK KICK';
      else if (state === 'GRIND') jumpBtn.textContent = 'RAIL HOP';
      else if (state === 'GLIDE') jumpBtn.textContent = 'GLIDING';
      else if (state === 'AIRBORNE') jumpBtn.textContent = 'HOLD GLIDE';
      else jumpBtn.textContent = 'JUMP / GLIDE';
    }

    const grindBtn = this._actionButtons.get('grind');
    if (grindBtn) {
      if (state === 'GRIND') grindBtn.textContent = 'GRINDING';
      else if (state === 'MANUAL') grindBtn.textContent = 'MANUAL';
      else if (state === 'AIRBORNE' || state === 'GLIDE') grindBtn.textContent = 'GRIND / TUCK';
      else grindBtn.textContent = 'HOLD MANUAL';
    }

    const dashBtn = this._actionButtons.get('dash');
    if (dashBtn) {
      const isAir = state === 'AIRBORNE' || state === 'GLIDE';
      dashBtn.textContent = isAir ? '⚡ AIR DASH' : '⚡ SPRINT';
      dashBtn.style.opacity = isAir && !dashReady ? '0.45' : '';
    }
  }

  update(state, trickState) {
    if (!this.enabled) return;

    if (this._isGameplayBlocked()) {
      if (this.joyTouchId !== null || this._activeActions.size > 0) {
        this._releaseJoystick();
        if (this._activeActions.size > 0) {
          for (const act of Array.from(this._activeActions)) {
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

    const isAir = state === 'AIRBORNE' || state === 'GLIDE';
    if (isAir !== this._lastAirborne) {
      this._lastAirborne = isAir;
      if (this.trickRow) this.trickRow.classList.toggle('airborne', isAir);
    }

    const specialReady = Boolean(trickState && trickState.specialActive);
    if (specialReady !== this._lastSpecialVisible) {
      this._lastSpecialVisible = specialReady;
      this._specialVisible = specialReady;
      if (this.specialRow) this.specialRow.classList.toggle('visible', specialReady);
      if (specialReady) this._vibrate(20);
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

    if (this.layer && this.layer.parentNode) {
      this.layer.parentNode.removeChild(this.layer);
    }
    if (this.toggleBtn && this.toggleBtn.parentNode) {
      this.toggleBtn.parentNode.removeChild(this.toggleBtn);
    }
    document.body.classList.remove('mobile-mode');
  }
}
