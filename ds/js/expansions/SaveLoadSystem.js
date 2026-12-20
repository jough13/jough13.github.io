const SAVE_PREFIX = 'dead_signals_slot_';
const SLOT_COUNT = 3;

export const SaveLoadSystem = {
  id: 'sys-save-load',
  name: 'Save & Load Persistence',
  version: '1.0.0',
  persistent: true,
  dependencies: [],

  init(ctx) {
    let isOpen = false;

    function getSlotKey(slot) {
      return `${SAVE_PREFIX}${slot}`;
    }

    function readSlot(slot) {
      try {
        const raw = localStorage.getItem(getSlotKey(slot));
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    }

    function buildPayload() {
      const world = ctx.getService('worldPersistence');
      const timeSlice = ctx.state.getSlice('timeRadio');
      return {
        version: 1,
        savedAt: new Date().toLocaleString(),
        day: timeSlice?.day ?? 1,
        state: ctx.state.serialize(),
        playerPosition: world ? world.getPlayerPosition() : { x: 0, y: 0, z: 0 },
        transientExpansions: world ? world.listLoadedTransient() : [],
      };
    }

    function saveToSlot(slot) {
      const payload = buildPayload();
      localStorage.setItem(getSlotKey(slot), JSON.stringify(payload));
      ctx.log(`Game saved to Slot ${slot}.`, 'info');
      render();
    }

    async function applyPayload(payload) {
      if (!payload?.state) {
        ctx.log('Invalid save file.', 'warning');
        return;
      }

      const world = ctx.getService('worldPersistence');
      ctx.state.deserialize(payload.state);

      if (world && Array.isArray(payload.transientExpansions)) {
        world.unloadTransient();
        for (const expId of payload.transientExpansions) {
          await world.loadExpansion(expId);
        }
      }

      if (payload.playerPosition) {
        ctx.bus.emit('player:teleport', payload.playerPosition);
      }

      ctx.log(`Loaded save from ${payload.savedAt || 'file'}.`, 'info');
      closeModal();
    }

    function exportJSON() {
      const payload = buildPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dead-signals-day-${payload.day}.json`;
      a.click();
      URL.revokeObjectURL(url);
      ctx.log('Exported save file to JSON.', 'info');
    }

    const overlay = document.createElement('section');
    overlay.id = 'saveload-overlay';
    overlay.className = 'modal-overlay hidden';
    overlay.innerHTML = `
      <div class="modal-box panel">
        <div class="modal-header">
          <span>FIELD ARCHIVE // SAVE &amp; LOAD</span>
          <button class="btn-small" data-action="close">CLOSE [ESC]</button>
        </div>
        <div class="modal-body">
          <div id="save-slots" class="card-list"></div>
          <div class="modal-footer-actions">
            <button class="btn-action" data-action="export">EXPORT JSON</button>
            <label class="btn-action file-label">
              IMPORT JSON
              <input id="save-import-input" type="file" accept=".json,application/json" class="hidden" />
            </label>
          </div>
        </div>
      </div>
    `;
    ctx.mountUI(overlay);

    const slotsEl = overlay.querySelector('#save-slots');
    const importInput = overlay.querySelector('#save-import-input');

    function render() {
      let html = '';
      for (let i = 1; i <= SLOT_COUNT; i++) {
        const data = readSlot(i);
        html += `
          <div class="data-card">
            <div class="card-main">
              <div class="card-title">
                <span>SLOT ${i}</span>
                ${data ? `<span class="badge status-good">DAY ${data.day || 1}</span>` : `<span class="badge">EMPTY</span>`}
              </div>
              <div class="card-sub">${data ? `Saved: ${data.savedAt}` : 'No saved data in this slot.'}</div>
            </div>
            <div class="card-actions">
              <button class="btn-small accent" data-action="save" data-slot="${i}">SAVE</button>
              <button class="btn-small" data-action="load" data-slot="${i}" ${data ? '' : 'disabled'}>LOAD</button>
              <button class="btn-small danger" data-action="delete" data-slot="${i}" ${data ? '' : 'disabled'}>DEL</button>
            </div>
          </div>
        `;
      }
      slotsEl.innerHTML = html;
    }

    function openModal() {
      ctx.bus.emit('ui:closeAllModals', { except: 'saveload' });
      isOpen = true;
      render();
      overlay.classList.remove('hidden');
      ctx.bus.emit('input:lock', { source: 'saveload-modal' });
    }

    function closeModal() {
      if (!isOpen) return;
      isOpen = false;
      overlay.classList.add('hidden');
      ctx.bus.emit('input:unlock', { source: 'saveload-modal' });
    }

    overlay.addEventListener('click', (e) => {
      const action = e.target.dataset?.action;
      const slot = Number(e.target.dataset?.slot);

      if (e.target === overlay || action === 'close') {
        closeModal();
      } else if (action === 'save' && slot) {
        saveToSlot(slot);
      } else if (action === 'load' && slot) {
        const data = readSlot(slot);
        if (data) applyPayload(data);
      } else if (action === 'delete' && slot) {
        localStorage.removeItem(getSlotKey(slot));
        ctx.log(`Deleted Slot ${slot}.`, 'warning');
        render();
      } else if (action === 'export') {
        exportJSON();
      }
    });

    importInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          applyPayload(JSON.parse(reader.result));
        } catch {
          ctx.log('Failed to parse save JSON.', 'warning');
        }
      };
      reader.readAsText(file);
      importInput.value = '';
    });

    ctx.bus.on('ui:open:saveload', () => (isOpen ? closeModal() : openModal()));
    ctx.bus.on('ui:closeAllModals', ({ except } = {}) => {
      if (except !== 'saveload') closeModal();
    });
  },
};
