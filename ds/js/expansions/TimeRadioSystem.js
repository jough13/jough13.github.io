const LIGHTING_PHASES = {
  DAWN: {
    ambientColor: 0x8f8a96,
    ambientIntensity: 0.55,
    sunColor: 0xf2b980,
    sunIntensity: 0.85,
    sunPosition: [20, 14, 10],
    skyColor: 0x26252c,
  },
  DAY: {
    ambientColor: 0x9ca69a,
    ambientIntensity: 0.65,
    sunColor: 0xf2eadc,
    sunIntensity: 1.0,
    sunPosition: [16, 26, 12],
    skyColor: 0x1f2521,
  },
  DUSK: {
    ambientColor: 0x7a6560,
    ambientIntensity: 0.5,
    sunColor: 0xd97b48,
    sunIntensity: 0.75,
    sunPosition: [-18, 12, -10],
    skyColor: 0x241d1c,
  },
  NIGHT: {
    ambientColor: 0x3b4859,
    ambientIntensity: 0.38,
    sunColor: 0x7b96b8,
    sunIntensity: 0.42,
    sunPosition: [-12, 22, -14],
    skyColor: 0x10141a,
  },
};

export const TimeRadioSystem = {
  id: 'sys-time-radio',
  name: 'Time, Lighting & Shortwave Radio',
  version: '1.0.0',
  persistent: true,
  dependencies: [],

  init(ctx) {
    const slice = ctx.registerSlice('timeRadio', {
      day: 1,
      minutesOfDay: 8 * 60 + 30, // 08:30
      speed: 1,
      heardEvents: [],
    });

    /** @type {Map<string, object>} */
    const registeredEvents = new Map();
    let isOpen = false;
    let minuteAccumulator = 0;
    let lastPhase = null;

    function getState() {
      return ctx.state.getSlice('timeRadio') || slice;
    }

    function getPhase(minutesOfDay) {
      const hour = minutesOfDay / 60;
      if (hour >= 5 && hour < 8) return 'DAWN';
      if (hour >= 8 && hour < 17) return 'DAY';
      if (hour >= 17 && hour < 20) return 'DUSK';
      return 'NIGHT';
    }

    function formatClock(minutesOfDay) {
      const total = Math.floor(minutesOfDay) % 1440;
      const hrs = String(Math.floor(total / 60)).padStart(2, '0');
      const mins = String(total % 60).padStart(2, '0');
      return `${hrs}:${mins}`;
    }

    function getActiveSignals() {
      const data = getState();
      const heard = new Set(data.heardEvents || []);
      const list = [];
      for (const evt of registeredEvents.values()) {
        if (evt.repeatable || !heard.has(evt.id)) {
          list.push(evt);
        }
      }
      return list;
    }

    function syncLighting(force = false) {
      const data = getState();
      const phase = getPhase(data.minutesOfDay);
      if (!force && phase === lastPhase) return;
      lastPhase = phase;
      ctx.bus.emit('world:lighting:set', LIGHTING_PHASES[phase]);
    }

    function emitTimeUpdate() {
      const data = getState();
      const phase = getPhase(data.minutesOfDay);
      const signals = getActiveSignals();
      ctx.bus.emit('time:updated', {
        day: data.day,
        clock: formatClock(data.minutesOfDay),
        phase,
        speed: data.speed,
        signalCount: signals.length,
      });
      syncLighting();
    }

    function advanceMinutes(minutes) {
      if (!minutes || minutes <= 0) return;
      const data = getState();
      data.minutesOfDay += minutes;

      while (data.minutesOfDay >= 1440) {
        data.minutesOfDay -= 1440;
        data.day += 1;
        ctx.log(`Day ${data.day} dawns over the valley.`, 'info');
        ctx.bus.emit('time:dayPassed', { day: data.day });
      }

      emitTimeUpdate();
    }

    // Modal UI
    const overlay = document.createElement('section');
    overlay.id = 'radio-overlay';
    overlay.className = 'modal-overlay hidden';
    overlay.innerHTML = `
      <div class="modal-box panel">
        <div class="modal-header">
          <span>SHORTWAVE TRANSCEIVER // ACTIVE FREQUENCIES</span>
          <button class="btn-small" data-action="close">CLOSE [ESC]</button>
        </div>
        <div class="modal-body">
          <div class="radio-toolbar">
            <span>SIGNAL BAND: <strong class="value">HF 3.0 – 15.0 MHz</strong></span>
            <button class="btn-small" data-action="scan">SCAN STATIC</button>
          </div>
          <div id="radio-list" class="card-list"></div>
        </div>
      </div>
    `;
    ctx.mountUI(overlay);

    const listEl = overlay.querySelector('#radio-list');

    function render() {
      const signals = getActiveSignals();
      if (signals.length === 0) {
        listEl.innerHTML = `<div class="empty-state">Nothing but white noise and distant atmospheric crackle.</div>`;
        return;
      }

      listEl.innerHTML = signals
        .map(
          (sig) => `
          <div class="data-card">
            <div class="card-main">
              <div class="card-title">
                <span>${sig.title}</span>
                <span class="badge status-warn">${sig.frequency || 'UNKNOWN'}</span>
              </div>
              <div class="card-sub">${sig.repeatable ? 'Repeating automated loop.' : 'Live transmission — tune in before it fades.'}</div>
            </div>
            <div class="card-actions">
              <button class="btn-small accent" data-action="tune" data-id="${sig.id}">TUNE IN</button>
            </div>
          </div>
        `
        )
        .join('');
    }

    function openModal() {
      ctx.bus.emit('ui:closeAllModals', { except: 'radio' });
      isOpen = true;
      render();
      overlay.classList.remove('hidden');
      ctx.bus.emit('input:lock', { source: 'radio-modal' });
    }

    function closeModal() {
      if (!isOpen) return;
      isOpen = false;
      overlay.classList.add('hidden');
      ctx.bus.emit('input:unlock', { source: 'radio-modal' });
    }

    overlay.addEventListener('click', (e) => {
      const action = e.target.dataset?.action;
      if (e.target === overlay || action === 'close') {
        closeModal();
      } else if (action === 'scan') {
        advanceMinutes(15);
        ctx.log('You sweep the dial across empty bands for 15 minutes. Only static.', 'story');
        render();
      } else if (action === 'tune') {
        const id = e.target.dataset.id;
        const sig = registeredEvents.get(id);
        if (!sig) return;

        const data = getState();
        if (!sig.repeatable && !data.heardEvents.includes(sig.id)) {
          data.heardEvents.push(sig.id);
        }
        closeModal();
        emitTimeUpdate();

        if (sig.dialogueId) {
          ctx.bus.emit('dialogue:start', { dialogueId: sig.dialogueId });
        }
      }
    });

    // Tick clock (2 in-game minutes per real second at 1x speed)
    ctx.onTick((dt) => {
      const data = getState();
      if (data.speed <= 0) return;

      const dialogueVisible = !document.getElementById('dialogue-overlay')?.classList.contains('hidden');
      const modalVisible = document.querySelectorAll('.modal-overlay:not(.hidden)').length > 0;
      if (dialogueVisible || modalVisible) return;

      minuteAccumulator += dt * 2 * data.speed;
      if (minuteAccumulator >= 1) {
        const wholeMinutes = Math.floor(minuteAccumulator);
        minuteAccumulator -= wholeMinutes;
        advanceMinutes(wholeMinutes);
      }
    });

    ctx.bus.on('time:setSpeed', ({ speed }) => {
      const data = getState();
      data.speed = Number(speed) || 0;
      emitTimeUpdate();
    });

    ctx.bus.on('time:advance', ({ minutes }) => {
      advanceMinutes(Number(minutes) || 0);
    });

    ctx.bus.on('radio:registerEvent', (evt) => {
      if (!evt?.id) return;
      registeredEvents.set(evt.id, evt);
      emitTimeUpdate();
      if (isOpen) render();
    });

    ctx.bus.on('expansion:unloaded', ({ id }) => {
      let removed = false;
      for (const [evtId, evt] of registeredEvents.entries()) {
        if (evt.owner === id) {
          registeredEvents.delete(evtId);
          removed = true;
        }
      }
      if (removed) {
        emitTimeUpdate();
        if (isOpen) render();
      }
    });

    ctx.bus.on('ui:open:radio', () => (isOpen ? closeModal() : openModal()));
    ctx.bus.on('ui:closeAllModals', ({ except } = {}) => {
      if (except !== 'radio') closeModal();
    });
    ctx.bus.on('state:updated', () => {
      emitTimeUpdate();
      if (isOpen) render();
    });

    syncLighting(true);
    emitTimeUpdate();
  },
};
