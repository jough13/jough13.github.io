const SETTINGS_KEY = 'dead_signals_settings_v1';

const DEFAULT_SETTINGS = {
  theme: 'amber',        // 'amber' | 'phosphor' | 'paper'
  textSize: 'normal',    // 'normal' | 'large' | 'xlarge'
  shadows: true,
  rainEnabled: true,
  gridVisible: true,
  showHoverLabels: true,
  cameraZoom: 17,
};

export const SettingsSystem = {
  id: 'sys-settings',
  name: 'Settings & Escape Pause Menu',
  version: '1.0.0',
  persistent: true,
  dependencies: [],

  init(ctx) {
    let settings = loadSavedSettings();
    let isOpen = false;

    function loadSavedSettings() {
      try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (!raw) return { ...DEFAULT_SETTINGS };
        return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
      } catch {
        return { ...DEFAULT_SETTINGS };
      }
    }

    function saveAndApply() {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      document.body.dataset.theme = settings.theme;
      document.body.dataset.textSize = settings.textSize;
      ctx.bus.emit('settings:updated', { ...settings });
    }

    const overlay = document.createElement('section');
    overlay.id = 'settings-overlay';
    overlay.className = 'modal-overlay top-layer hidden';
    overlay.innerHTML = `
      <div class="modal-box panel">
        <div class="modal-header">
          <span>SYSTEM MENU // PAUSED</span>
          <button class="btn-small" data-action="close">RESUME [ESC]</button>
        </div>
        <div class="modal-body">
          <div class="setting-section-title">INTERFACE & ACCESSIBILITY</div>
          <div class="setting-row">
            <label for="opt-theme">Visual Theme</label>
            <select id="opt-theme" class="role-select">
              <option value="amber">Weathered Amber (Dark)</option>
              <option value="phosphor">Old-School Phosphor (CRT Green)</option>
              <option value="paper">Field Journal (High-Contrast Light)</option>
            </select>
          </div>
          <div class="setting-row">
            <label for="opt-text-size">Narrative Text Size</label>
            <select id="opt-text-size" class="role-select">
              <option value="normal">Standard</option>
              <option value="large">Large</option>
              <option value="xlarge">Extra Large</option>
            </select>
          </div>
          <div class="setting-row">
            <label for="opt-hover-labels">Show Hover Object Labels</label>
            <input id="opt-hover-labels" type="checkbox" />
          </div>

          <div class="setting-section-title">GRAPHICS & CAMERA</div>
          <div class="setting-row">
            <label for="opt-shadows">Dynamic 3D Shadows</label>
            <input id="opt-shadows" type="checkbox" />
          </div>
          <div class="setting-row">
            <label for="opt-rain">Atmospheric Rain Particles</label>
            <input id="opt-rain" type="checkbox" />
          </div>
          <div class="setting-row">
            <label for="opt-grid">Tactical Ground Grid</label>
            <input id="opt-grid" type="checkbox" />
          </div>
          <div class="setting-row">
            <label for="opt-zoom">Default Camera Distance (<span id="opt-zoom-val">17</span>)</label>
            <input id="opt-zoom" type="range" min="11" max="26" step="1" />
          </div>

          <div class="modal-footer-actions">
            <button class="btn-action primary" data-action="close">RESUME GAME</button>
            <button class="btn-action" data-action="open-save">SAVE / LOAD</button>
            <button class="btn-action" data-action="reset-defaults">RESET DEFAULTS</button>
            <button class="btn-action danger" data-action="return-title">TITLE SCREEN</button>
          </div>
        </div>
      </div>
    `;
    ctx.mountUI(overlay);

    const els = {
      theme: overlay.querySelector('#opt-theme'),
      textSize: overlay.querySelector('#opt-text-size'),
      hoverLabels: overlay.querySelector('#opt-hover-labels'),
      shadows: overlay.querySelector('#opt-shadows'),
      rain: overlay.querySelector('#opt-rain'),
      grid: overlay.querySelector('#opt-grid'),
      zoom: overlay.querySelector('#opt-zoom'),
      zoomVal: overlay.querySelector('#opt-zoom-val'),
    };

    function syncControls() {
      els.theme.value = settings.theme;
      els.textSize.value = settings.textSize;
      els.hoverLabels.checked = settings.showHoverLabels;
      els.shadows.checked = settings.shadows;
      els.rain.checked = settings.rainEnabled;
      els.grid.checked = settings.gridVisible;
      els.zoom.value = String(settings.cameraZoom);
      els.zoomVal.textContent = String(settings.cameraZoom);
    }

    function openModal() {
      ctx.bus.emit('ui:closeAllModals', { except: 'settings' });
      isOpen = true;
      syncControls();
      overlay.classList.remove('hidden');
      ctx.bus.emit('input:lock', { source: 'settings-modal' });
    }

    function closeModal() {
      if (!isOpen) return;
      isOpen = false;
      overlay.classList.add('hidden');
      ctx.bus.emit('input:unlock', { source: 'settings-modal' });
    }

    // Bind live controls
    els.theme.addEventListener('change', () => { settings.theme = els.theme.value; saveAndApply(); });
    els.textSize.addEventListener('change', () => { settings.textSize = els.textSize.value; saveAndApply(); });
    els.hoverLabels.addEventListener('change', () => { settings.showHoverLabels = els.hoverLabels.checked; saveAndApply(); });
    els.shadows.addEventListener('change', () => { settings.shadows = els.shadows.checked; saveAndApply(); });
    els.rain.addEventListener('change', () => { settings.rainEnabled = els.rain.checked; saveAndApply(); });
    els.grid.addEventListener('change', () => { settings.gridVisible = els.grid.checked; saveAndApply(); });
    els.zoom.addEventListener('input', () => {
      settings.cameraZoom = Number(els.zoom.value);
      els.zoomVal.textContent = String(settings.cameraZoom);
      saveAndApply();
    });

    overlay.addEventListener('click', (e) => {
      const action = e.target.dataset?.action;
      if (e.target === overlay || action === 'close') {
        closeModal();
      } else if (action === 'open-save') {
        closeModal();
        ctx.bus.emit('ui:open:saveload', {});
      } else if (action === 'reset-defaults') {
        settings = { ...DEFAULT_SETTINGS };
        syncControls();
        saveAndApply();
        ctx.log('Settings restored to defaults.', 'info');
      } else if (action === 'return-title') {
        closeModal();
        ctx.bus.emit('ui:open:title', {});
      }
    });

    // Intelligent Escape Key Orchestrator
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;

      const titleVisible = !document.getElementById('title-overlay')?.classList.contains('hidden');
      const dialogueVisible = !document.getElementById('dialogue-overlay')?.classList.contains('hidden');

      if (isOpen) {
        closeModal();
        return;
      }

      if (titleVisible || dialogueVisible) return;

      // If any other sub-modal (Camp, Radio, Save/Load, Dossier) is open, close it first
      const openSubModals = Array.from(document.querySelectorAll('.modal-overlay:not(.hidden)'))
        .filter((el) => el.id !== 'settings-overlay');

      if (openSubModals.length > 0) {
        ctx.bus.emit('ui:closeAllModals', {});
      } else {
        openModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    ctx.bus.on('ui:open:settings', () => (isOpen ? closeModal() : openModal()));
    ctx.bus.on('ui:closeAllModals', ({ except } = {}) => {
      if (except !== 'settings') closeModal();
    });

    saveAndApply();
  },
};
