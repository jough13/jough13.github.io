const DEFAULT_ITEM_CATALOG = {
  'Medkit (Half-Full)': {
    category: 'MEDICAL',
    description: 'Gauze, antiseptic wipes, and a half-used roll of surgical tape. Valuable in trade or emergencies.',
    usable: true,
    useLabel: 'USE (+10 MORALE)',
    droppable: true,
    onUse: (ctx) => {
      ctx.state.removeItem('Medkit (Half-Full)');
      ctx.state.modifyResource('morale', 10);
      ctx.log('You tend to scrapes and blisters with the medkit. (+10 Morale)', 'info');
    },
  },
  'Hand-Crank Radio': {
    category: 'GEAR',
    description: 'A scuffed shortwave transceiver with a fold-out dynamo crank. Picks up regional broadcasts.',
    usable: true,
    useLabel: 'TUNE RADIO',
    droppable: false,
    onUse: (ctx) => {
      ctx.bus.emit('ui:closeAllModals', {});
      ctx.bus.emit('ui:open:radio', {});
    },
  },
};

export const JournalDossierSystem = {
  id: 'sys-journal-dossier',
  name: 'Character, Pack & Journal Dossier',
  version: '1.0.0',
  persistent: true,
  dependencies: [],

  init(ctx) {
    let isOpen = false;
    let activeTab = 'pack'; // 'pack' | 'character' | 'journal'
    const itemCatalog = new Map(Object.entries(DEFAULT_ITEM_CATALOG));

    function getItemMeta(name) {
      return (
        itemCatalog.get(name) || {
          category: 'MISC',
          description: 'A salvaged item tucked into your pack.',
          usable: false,
          droppable: true,
        }
      );
    }

    function registerItem(name, meta) {
      if (!name || !meta) return;
      itemCatalog.set(name, {
        category: 'MISC',
        description: '',
        usable: false,
        droppable: true,
        ...meta,
      });
      if (isOpen && activeTab === 'pack') render();
    }

    function useItem(name) {
      if (!ctx.state.hasItem(name)) return false;
      const meta = getItemMeta(name);
      if (!meta.usable || typeof meta.onUse !== 'function') return false;
      meta.onUse(ctx, name);
      render();
      return true;
    }

    // Expose inventory service for chapters & narrative modules
    ctx.provideService('inventory', {
      registerItem,
      getItemMeta,
      useItem,
    });

    const overlay = document.createElement('section');
    overlay.id = 'dossier-overlay';
    overlay.className = 'modal-overlay hidden';
    overlay.innerHTML = `
      <div class="modal-box wide panel">
        <div class="modal-header">
          <span>FIELD DOSSIER // PACK, TRAITS &amp; JOURNAL</span>
          <button class="btn-small" data-action="close">CLOSE [ESC]</button>
        </div>
        <div class="modal-body">
          <div class="tab-bar">
            <button class="tab-btn active" data-tab="pack">PACK (<span id="dossier-pack-count">0</span>)</button>
            <button class="tab-btn" data-tab="character">CHARACTER &amp; TRUST</button>
            <button class="tab-btn" data-tab="journal">JOURNAL &amp; LEADS</button>
          </div>
          <div id="dossier-content"></div>
        </div>
      </div>
    `;
    ctx.mountUI(overlay);

    const contentEl = overlay.querySelector('#dossier-content');
    const packCountEl = overlay.querySelector('#dossier-pack-count');
    const tabButtons = Array.from(overlay.querySelectorAll('.tab-btn'));

    function formatTrustLabel(score) {
      if (score >= 3) return { text: `ALLIED (${score})`, cls: 'status-good' };
      if (score >= 1) return { text: `WARM (${score})`, cls: 'status-good' };
      if (score <= -2) return { text: `HOSTILE (${score})`, cls: 'status-bad' };
      return { text: `NEUTRAL (${score})`, cls: 'status-warn' };
    }

    function renderPack() {
      const grouped = ctx.state.getInventoryGrouped();
      const totalItems = ctx.state.data.inventory.length;

      let html = `
        <div class="summary-bar">
          <span>CARRIED ITEMS: <strong class="value">${totalItems}</strong></span>
          <span>SUPPLIES: <strong class="value">${ctx.state.data.supplies}</strong></span>
          <span>MORALE: <strong class="value">${ctx.state.data.morale}%</strong></span>
        </div>
      `;

      if (grouped.length === 0) {
        html += `<div class="empty-state">Your pack is empty.</div>`;
        return html;
      }

      html += `<div class="card-list">`;
      for (const { name, qty } of grouped) {
        const meta = getItemMeta(name);
        const safeName = name.replace(/"/g, '&quot;');
        html += `
          <div class="data-card">
            <div class="card-main">
              <div class="card-title">
                <span>${name}${qty > 1 ? ` x${qty}` : ''}</span>
                <span class="badge">${meta.category}</span>
              </div>
              <div class="card-sub">${meta.description}</div>
            </div>
            <div class="card-actions">
              ${
                meta.usable
                  ? `<button class="btn-small accent" data-action="use-item" data-item="${safeName}">${meta.useLabel || 'USE'}</button>`
                  : ''
              }
              ${
                meta.droppable !== false
                  ? `<button class="btn-small danger" data-action="drop-item" data-item="${safeName}">DROP</button>`
                  : ''
              }
            </div>
          </div>
        `;
      }
      html += `</div>`;
      return html;
    }

    function renderCharacter() {
      const { traits, relationships, morale, supplies } = ctx.state.data;
      const relEntries = Object.entries(relationships);

      let html = `
        <div class="summary-bar">
          <span>MORALE: <strong class="value">${morale}%</strong></span>
          <span>SUPPLIES: <strong class="value">${supplies}</strong></span>
        </div>
        <div class="setting-section-title">SURVIVOR TRAITS</div>
        <div class="card-list">
          ${Object.entries(traits)
            .map(
              ([key, val]) => `
            <div class="data-card">
              <div class="card-main">
                <div class="card-title">
                  <span>${key.toUpperCase()}</span>
                  <span class="badge status-warn">LEVEL ${val}</span>
                </div>
                <div class="card-sub">Unlocks specialized dialogue checks and narrative outcomes.</div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
        <div class="setting-section-title">RELATIONSHIPS &amp; STANDING</div>
      `;

      if (relEntries.length === 0) {
        html += `<div class="empty-state">No established contacts yet.</div>`;
      } else {
        html += `<div class="card-list">`;
        for (const [npcId, score] of relEntries) {
          const trust = formatTrustLabel(score);
          const displayName = npcId.charAt(0).toUpperCase() + npcId.slice(1);
          html += `
            <div class="data-card">
              <div class="card-main">
                <div class="card-title">
                  <span>${displayName}</span>
                  <span class="badge ${trust.cls}">${trust.text}</span>
                </div>
              </div>
            </div>
          `;
        }
        html += `</div>`;
      }
      return html;
    }

    function renderJournal() {
      const entries = [...ctx.state.data.journal];

      // Auto-surface key narrative flags if not already manually logged
      if (ctx.state.hasFlag('unlocked_railyard_lead') && !entries.some((e) => e.id === 'lead_railyard')) {
        entries.push({
          id: 'lead_railyard',
          title: 'North Rail Yard Settlement',
          status: 'ACTIVE LEAD',
          text: 'A broadcast on 9.60 MHz offered dry roofs and clean rain barrels for anyone bringing trade or steady hands.',
        });
      }
      if (ctx.state.hasFlag('traded_with_elena') && !entries.some((e) => e.id === 'intel_tunnel')) {
        entries.push({
          id: 'intel_tunnel',
          title: 'Route 9 Tunnel Catwalk',
          status: 'INTEL',
          text: 'Elena warned that the dead bottleneck at the tollbooths. Keep to the maintenance catwalk above the floodline.',
        });
      }

      if (entries.length === 0) {
        return `<div class="empty-state">No leads or field notes recorded yet.</div>`;
      }

      return `
        <div class="card-list">
          ${entries
            .map(
              (entry) => `
            <div class="data-card">
              <div class="card-main">
                <div class="card-title">
                  <span>${entry.title}</span>
                  <span class="badge status-warn">${entry.status}</span>
                </div>
                <div class="card-sub">${entry.text}</div>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      `;
    }

    function render() {
      packCountEl.textContent = String(ctx.state.data.inventory.length);
      tabButtons.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.tab === activeTab);
      });

      if (activeTab === 'pack') {
        contentEl.innerHTML = renderPack();
      } else if (activeTab === 'character') {
        contentEl.innerHTML = renderCharacter();
      } else {
        contentEl.innerHTML = renderJournal();
      }
    }

    function openModal(tab = null) {
      if (tab) activeTab = tab;
      ctx.bus.emit('ui:closeAllModals', { except: 'dossier' });
      isOpen = true;
      render();
      overlay.classList.remove('hidden');
      ctx.bus.emit('input:lock', { source: 'dossier-modal' });
    }

    function closeModal() {
      if (!isOpen) return;
      isOpen = false;
      overlay.classList.add('hidden');
      ctx.bus.emit('input:unlock', { source: 'dossier-modal' });
    }

    overlay.addEventListener('click', (e) => {
      const target = e.target;
      const action = target.dataset?.action;

      if (target === overlay || action === 'close') {
        closeModal();
        return;
      }

      if (target.dataset?.tab) {
        activeTab = target.dataset.tab;
        render();
        return;
      }

      if (action === 'use-item') {
        useItem(target.dataset.item);
      } else if (action === 'drop-item') {
        const itemName = target.dataset.item;
        if (ctx.state.removeItem(itemName)) {
          ctx.log(`Dropped ${itemName}.`, 'warning');
          render();
        }
      }
    });

    ctx.bus.on('ui:open:journal', ({ tab } = {}) => (isOpen && !tab ? closeModal() : openModal(tab)));
    ctx.bus.on('ui:closeAllModals', ({ except } = {}) => {
      if (except !== 'dossier') closeModal();
    });
    ctx.bus.on('state:updated', () => {
      if (isOpen) render();
    });
    ctx.bus.on('journal:add', (entry) => ctx.state.addJournalEntry(entry));
  },
};
