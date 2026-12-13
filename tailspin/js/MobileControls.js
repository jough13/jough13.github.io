export class MobileControls {
  constructor(engine) {
    this.engine = engine;
    this.squirrel = engine.squirrel;

    this.isTouchDevice =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

    this.enabled = this.isTouchDevice;
    this.joyTouchId = null;
    this.joyOrigin = { x: 0, y: 0 };
    this.joyMaxRadius = 52;

    this.lookTouchId = null;
    this.lastLook = { x: 0, y: 0 };

    this._mountTogglePill();
    this._buildTouchUI();
    this._bindTouchEvents();
    this.setEnabled(this.enabled);
  }

  _mountTogglePill() {
    const pills = document.querySelector('.quick-pills');
    if (!pills) return;

    const btn = document.createElement('button');
    btn.id = 'touch-toggle-btn';
    btn.className = 'hud-pill';
    btn.type = 'button';
    btn.title = 'Toggle Mobile Touch Controls';
    btn.innerHTML = `<span id="touch-toggle-label">📱 TOUCH</span>`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setEnabled(!this.enabled);
    });
    pills.appendChild(btn);
    this.toggleBtn = btn;
  }

  _buildTouchUI() {
    const layer = document.createElement('div');
    layer.id = 'mobile-controls';
    layer.innerHTML = `
      <!-- Left: Virtual Analog Thumbstick -->
      <div id="mobile-joy-zone">
        <div id="mobile-joy-base">
          <div id="mobile-joy-knob"></div>
        </div>
        <div class="joy-hint">PUSH EDGE TO SPRINT</div>
      </div>

      <!-- Right: Ergonomic Action Arc -->
      <div id="mobile-action-cluster">
        <!-- Special Tricks Row (auto-pops when GOING NUTS is ready!) -->
        <div id="mobile-special-row">
          <button class="m-btn special" data-act="special1" type="button">🌀 900</button>
          <button class="m-btn special" data-act="special2" type="button">🦸 T-POSE</button>
        </div>

        <!-- Air Tricks Row (highlights when airborne!) -->
        <div id="mobile-trick-row">
          <button class="m-btn trick" data-act="flip" type="button">FLIP</button>
          <button class="m-btn trick" data-act="roll" type="button">ROLL</button>
          <button class="m-btn trick" data-act="whip" type="button">WHIP</button>
        </div>

        <!-- Chaos & Utility Mini Row -->
        <div class="mobile-util-row">
          <button class="m-btn chaos" data-act="scream" type="button">😱 SCREAM</button>
          <button class="m-btn chaos" data-act="ragdoll" type="button">💥 RAGDOLL</button>
          <button class="m-btn dash" data-act="dash" type="button">⚡ DASH</button>
        </div>

        <!-- Primary Parkour Buttons -->
        <div class="mobile-primary-row">
          <button class="m-btn grind" data-act="grind" type="button">GRIND / MANUAL</button>
          <button class="m-btn jump" data-act="jump" type="button">JUMP / GLIDE</button>
        </div>
      </div>
    `;

    document.body.appendChild(layer);

    this.layer = layer;
    this.joyZone = document.getElementById('mobile-joy-zone');
    this.joyBase = document.getElementById('mobile-joy-base');
    this.joyKnob = document.getElementById('mobile-joy-knob');
    this.specialRow = document.getElementById('mobile-special-row');
    this.trickRow = document.getElementById('mobile-trick-row');
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    document.body.classList.toggle('mobile-mode', this.enabled);
    if (this.toggleBtn) this.toggleBtn.classList.toggle('active', this.enabled);
    if (!this.enabled) this._releaseJoystick();
  }

  _bindTouchEvents() {
    // 1. Virtual Thumbstick Multi-Touch Handling
    this.joyZone.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this.engine.sound.unlock();
      if (this.joyTouchId !== null) return;

      const t = e.changedTouches[0];
      this.joyTouchId = t.identifier;
      const rect = this.joyBase.getBoundingClientRect();
      this.joyOrigin.x = rect.left + rect.width * 0.5;
      this.joyOrigin.y = rect.top + rect.height * 0.5;
      this._updateJoystickFromTouch(t);
    }, { passive: false });

    window.addEventListener('touchmove', (e) => {
      if (!this.enabled) return;
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyTouchId) {
          e.preventDefault();
          this._updateJoystickFromTouch(t);
        } else if (t.identifier === this.lookTouchId) {
          e.preventDefault();
          const dx = t.clientX - this.lastLook.x;
          const dy = t.clientY - this.lastLook.y;
          this.lastLook.x = t.clientX;
          this.lastLook.y = t.clientY;
          this.engine.applyLookDelta(dx * 1.45, dy * 1.35);
        }
      }
    }, { passive: false });

    const endTouch = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyTouchId) {
          this._releaseJoystick();
        }
        if (t.identifier === this.lookTouchId) {
          this.lookTouchId = null;
        }
      }
    };
    window.addEventListener('touchend', endTouch);
    window.addEventListener('touchcancel', endTouch);

    // 2. Open-Screen Touch-Drag Camera Look (on the WebGL canvas)
    const canvas = this.engine.renderer.domElement;
    canvas.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      if (this.engine.wardrobe.isOpen() || this.engine.runFinished) return;
      e.preventDefault();
      this.engine.sound.unlock();

      if (this.lookTouchId !== null) return;
      const t = e.changedTouches[0];
      this.lookTouchId = t.identifier;
      this.lastLook.x = t.clientX;
      this.lastLook.y = t.clientY;
    }, { passive: false });

    // 3. Ergonomic Action Buttons (supports both Touch & Click for desktop preview!)
    const buttons = this.layer.querySelectorAll('.m-btn');
    for (const btn of buttons) {
      const act = btn.dataset.act;

      const onPress = (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.engine.sound.unlock();
        btn.classList.add('pressed');
        this._handleActionDown(act);
      };

      const onRelease = (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.remove('pressed');
        this._handleActionUp(act);
      };

      btn.addEventListener('touchstart', onPress, { passive: false });
      btn.addEventListener('touchend', onRelease, { passive: false });
      btn.addEventListener('touchcancel', onRelease, { passive: false });

      // Pointer fallback so desktop users can test buttons when toggling 📱 TOUCH
      btn.addEventListener('mousedown', onPress);
      btn.addEventListener('mouseup', onRelease);
      btn.addEventListener('mouseleave', () => {
        if (btn.classList.contains('pressed')) {
          btn.classList.remove('pressed');
          this._handleActionUp(act);
        }
      });
    }
  }

  _updateJoystickFromTouch(touch) {
    let dx = touch.clientX - this.joyOrigin.x;
    let dy = touch.clientY - this.joyOrigin.y;
    const dist = Math.hypot(dx, dy);
    const maxR = this.joyMaxRadius;

    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }

    this.joyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;

    const nx = dx / maxR; // -1..+1
    const ny = dy / maxR; // -1..+1 (up is negative)
    const mag = Math.min(1, dist / maxR);
    const dead = 0.2;

    const k = this.squirrel.keys;
    k.left     = nx < -dead;
    k.right    = nx > dead;
    k.forward  = ny < -dead;
    k.backward = ny > dead;
    k.sprint   = mag > 0.72;

    this.joyBase.classList.toggle('sprinting', k.sprint);
  }

  _releaseJoystick() {
    this.joyTouchId = null;
    this.joyKnob.style.transform = 'translate(0px, 0px)';
    this.joyBase.classList.remove('sprinting');

    const k = this.squirrel.keys;
    k.forward = false;
    k.backward = false;
    k.left = false;
    k.right = false;
    k.sprint = false;
  }

  _handleActionDown(act) {
    const sq = this.squirrel;
    if (act === 'jump') {
      sq.onKeyDown('Space');
    } else if (act === 'grind') {
      if (sq.grounded) {
        sq.onKeyDown('KeyC'); // Hold for Nose-Manual on ground!
      } else {
        sq.onKeyDown('KeyF'); // Snap to nearest spline midair!
        if (sq.state === 'AIRBORNE' || sq.state === 'GLIDE') {
          sq.onKeyDown('KeyC'); // Also allows Acorn Tuck if not near a rail
        }
      }
    } else if (act === 'dash') {
      if (!sq.grounded && (sq.state === 'AIRBORNE' || sq.state === 'GLIDE')) {
        sq._triggerAirDash();
      } else {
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
    const sq = this.squirrel;
    if (act === 'jump') {
      sq.onKeyUp('Space');
    } else if (act === 'grind') {
      sq.onKeyUp('KeyC');
    } else if (act === 'dash') {
      if (this.joyTouchId === null) sq.keys.sprint = false;
    }
  }

  update(state, trickState) {
    if (!this.enabled) return;
    const isAir = state === 'AIRBORNE' || state === 'GLIDE';
    this.trickRow.classList.toggle('airborne', isAir);
    this.specialRow.classList.toggle('visible', Boolean(trickState.specialActive));
  }
}
