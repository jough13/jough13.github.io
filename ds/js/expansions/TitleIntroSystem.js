const SAVE_PREFIX = 'dead_signals_slot_';
const SLOT_COUNT = 3;

const ORIGINS = [
  {
    id: 'paramedic',
    title: 'County Paramedic',
    tagline: 'EMPATHY +2 // EXTRA MEDKIT // +10 MORALE',
    description:
      'Ten years on the night shift taught you how to stay calm when everyone else is panicking—and how to keep strangers breathing with whatever is in the bag.',
    prologueHook:
      'Your trauma bag was already sitting by the mudroom door from your last double shift. Habit made you check the gauze count before you even grabbed your coat.',
    traits: { empathy: 4, pragmatism: 2, scavenging: 1 },
    morale: 80,
    supplies: 5,
    extraItems: ['Medkit (Half-Full)'],
    specialty: 'Field Medic & Coordinator',
  },
  {
    id: 'engineer',
    title: 'Civil Engineer',
    tagline: 'PRAGMATISM +2 // MULTI-TOOL // +2 SUPPLIES',
    description:
      'You know how power grids fail, which bridges hold weight, and how fast polite routines unravel once the water pressure drops.',
    prologueHook:
      'You filled the bathtub and every spare jug the moment the substation hum stopped. By noon, you knew waiting for a utility truck was wishful thinking.',
    traits: { empathy: 2, pragmatism: 4, scavenging: 1 },
    morale: 70,
    supplies: 7,
    extraItems: ['Steel Multi-Tool'],
    specialty: 'Infrastructure & Logistics',
  },
  {
    id: 'courier',
    title: 'Regional Courier',
    tagline: 'SCAVENGING +2 // COUNTY ATLAS // +1 SUPPLY',
    description:
      'Loading docks, service alleys, and washed-out county roads—you knew every shortcut out of the valley before the highway backed up.',
    prologueHook:
      'When the interstate turned into a parking lot at dawn, you already had three back-road detours circled in red grease pencil on your folded atlas.',
    traits: { empathy: 2, pragmatism: 2, scavenging: 3 },
    morale: 72,
    supplies: 6,
    extraItems: ['Marked County Atlas'],
    specialty: 'Pathfinder & Scavenger',
  },
];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const TitleIntroSystem = {
  id: 'sys-title-intro',
  name: 'Title Screen, Origins & Day 0 Prologue',
  version: '1.0.0',
  persistent: true,
  dependencies: ['sys-save-load', 'sys-time-radio'],

  init(ctx) {
    ctx.registerSlice('protagonist', {
      name: 'Alex',
      originId: 'paramedic',
      originTitle: 'County Paramedic',
    });

    // Register origin-specific items with JournalDossierSystem
    const inventoryService = ctx.getService('inventory');
    if (inventoryService) {
      inventoryService.registerItem('Steel Multi-Tool', {
        category: 'TOOL',
        description: 'Needle-nose pliers, file, and locking driver bits. Handy for prying panels and quick field repairs.',
        usable: false,
        droppable: false,
      });

      inventoryService.registerItem('Marked County Atlas', {
        category: 'GEAR',
        description: 'Dog-eared highway and county-road maps annotated with culverts, depots, and dry overpasses.',
        usable: true,
        useLabel: 'STUDY ROUTES (+4 MORALE)',
        droppable: false,
        onUse: (invCtx) => {
          if (invCtx.state.hasFlag('studied_county_atlas')) {
            invCtx.log('You trace the red grease-pencil lines along Route 9 and the rail spurs.', 'story');
            return;
          }
          invCtx.state.setFlag('studied_county_atlas', true);
          invCtx.state.modifyResource('morale', 4);
          invCtx.log('Reviewing the back-road detours steadies your nerves. (+4 Morale)', 'info');
        },
      });
    }

    let isOpen = false;
    let hasActiveSession = false;
    let view = 'menu'; // 'menu' | 'origin' | 'prologue' | 'load'
    let selectedOriginId = ORIGINS[0].id;
    let survivorName = 'Alex';
    let savedClockSpeed = 1;

    const overlay = document.createElement('section');
    overlay.id = 'title-overlay';
    overlay.className = 'hidden';
    ctx.mountUI(overlay);

    function getSavedSlots() {
      const slots = [];
      for (let i = 1; i <= SLOT_COUNT; i++) {
        try {
          const raw = localStorage.getItem(`${SAVE_PREFIX}${i}`);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.state) {
              slots.push({ slot: i, data: parsed, ts: Date.parse(parsed.savedAt) || i });
            }
          }
        } catch {
          // Ignore malformed save entries
        }
      }
      return slots;
    }

    function getLatestSave() {
      const slots = getSavedSlots();
      if (slots.length === 0) return null;
      return slots.sort((a, b) => b.ts - a.ts)[0];
    }

    function getSelectedOrigin() {
      return ORIGINS.find((o) => o.id === selectedOriginId) || ORIGINS[0];
    }

    function openTitle(initialView = 'menu', activeSession = true) {
      hasActiveSession = activeSession;
      view = initialView;

      const timeSlice = ctx.state.getSlice('timeRadio');
      if (timeSlice && timeSlice.speed > 0) {
        savedClockSpeed = timeSlice.speed;
      }
      ctx.bus.emit('time:setSpeed', { speed: 0 });
      ctx.bus.emit('ui:closeAllModals', {});

      isOpen = true;
      render();
      overlay.classList.remove('hidden');
      ctx.bus.emit('input:lock', { source: 'title-overlay' });
    }

    function closeTitle(restoreSpeed = true) {
      if (!isOpen) return;
      isOpen = false;
      overlay.classList.add('hidden');
      ctx.bus.emit('input:unlock', { source: 'title-overlay' });
      if (restoreSpeed) {
        ctx.bus.emit('time:setSpeed', { speed: savedClockSpeed || 1 });
      }
    }

    async function loadSavePayload(payload) {
      if (!payload?.state) {
        ctx.log('Unable to load save data.', 'warning');
        return;
      }

      const world = ctx.getService('worldPersistence');
      closeTitle(false);

      ctx.state.deserialize(payload.state);

      if (world && Array.isArray(payload.transientExpansions) && payload.transientExpansions.length > 0) {
        world.unloadTransient();
        for (const expId of payload.transientExpansions) {
          await world.loadExpansion(expId);
        }
      }

      if (payload.playerPosition) {
        ctx.bus.emit('player:teleport', payload.playerPosition);
      }

      hasActiveSession = true;
      ctx.bus.emit('time:setSpeed', { speed: 1 });
      ctx.log(`Resumed archive from ${payload.savedAt || 'saved slot'}.`, 'info');
    }

    async function startNewStory() {
      const origin = getSelectedOrigin();
      const cleanName = survivorName.trim() || 'Alex';

      // Reset GameState cleanly to fresh defaults + origin loadout
      ctx.state.deserialize({
        morale: origin.morale,
        supplies: origin.supplies,
        traits: { ...origin.traits },
        flags: {
          started_new_game: true,
          [`origin_${origin.id}`]: true,
        },
        relationships: {},
        inventory: ['Medkit (Half-Full)', 'Hand-Crank Radio', ...origin.extraItems],
        journal: [
          {
            id: 'prologue_departure',
            title: 'Before the Signal Died',
            status: 'ACTIVE',
            text: `Left home with a packed bag and a hand-crank shortwave. Whatever happened to the regional grid, staying put was no longer an option.`,
          },
        ],
        slices: {
          protagonist: {
            name: cleanName,
            originId: origin.id,
            originTitle: origin.title,
          },
        },
      });

      // Sync protagonist name/specialty onto the Lead entry in Camp Roster
      const campSlice = ctx.state.getSlice('campRoster');
      if (campSlice?.roster) {
        const lead = campSlice.roster.find((m) => m.id === 'player');
        if (lead) {
          lead.name = `${cleanName} (Lead)`;
          lead.specialty = origin.specialty;
          lead.mood = origin.morale;
        }
        ctx.bus.emit('camp:updated', { count: campSlice.roster.length, roster: campSlice.roster });
      }

      const world = ctx.getService('worldPersistence');
      const hasCedarLane = Boolean(world?.hasExpansion?.('prologue-cedar-lane'));
      const targetZone = hasCedarLane ? 'prologue-cedar-lane' : 'chapter-0-route9';
      const fadeText = hasCedarLane
        ? 'DAY 0 // CEDAR LANE — BEFORE THE SIRENS STOPPED'
        : 'CHAPTER 0 // ROUTE 9 BARRICADE';

      hasActiveSession = true;
      closeTitle(false);

      await ctx.transitionToZone(targetZone, {
        spawnPosition: { x: 0, y: 0, z: 5 },
        fadeText,
      });

      ctx.bus.emit('time:setSpeed', { speed: 1 });
      ctx.log(`Survivor dossier initialized: ${cleanName} (${origin.title}).`, 'info');
    }

    function renderMenu() {
      const latest = getLatestSave();
      const allSaves = getSavedSlots();

      return `
        <div class="title-card panel">
          <div class="game-logo">DEAD SIGNALS</div>
          <div class="game-tagline">The grid went quiet. The people didn't.</div>

          <div class="title-menu-buttons">
            ${
              hasActiveSession
                ? `<button class="btn-action primary" data-action="resume">RESUME CURRENT SESSION</button>`
                : ''
            }
            ${
              latest && !hasActiveSession
                ? `<button class="btn-action primary" data-action="continue" data-slot="${latest.slot}">CONTINUE (SLOT ${latest.slot} // DAY ${latest.data.day || 1})</button>`
                : ''
            }
            <button class="btn-action ${!latest && !hasActiveSession ? 'primary' : ''}" data-action="go-origin">NEW STORY</button>
            <button class="btn-action" data-action="go-load" ${allSaves.length === 0 ? 'disabled' : ''}>LOAD ARCHIVE (${allSaves.length})</button>
            <button class="btn-action" data-action="open-settings">SETTINGS</button>
          </div>
        </div>
      `;
    }

    function renderOrigin() {
      const originCards = ORIGINS.map((origin) => {
        const isSelected = origin.id === selectedOriginId;
        return `
          <div class="data-card selectable ${isSelected ? 'selected' : ''}" data-action="select-origin" data-origin="${origin.id}">
            <div class="card-main">
              <div class="card-title">
                <span>${origin.title}</span>
                ${isSelected ? `<span class="badge status-good">SELECTED</span>` : ''}
              </div>
              <div class="card-meta">${origin.tagline}</div>
              <div class="card-sub">${origin.description}</div>
            </div>
          </div>
        `;
      }).join('');

      return `
        <div class="title-card panel">
          <div class="modal-header" style="padding: 0 0 10px 0;">
            <span>SURVIVOR DOSSIER // CHOOSE ORIGIN</span>
            <span class="badge">DAY 0</span>
          </div>

          <div>
            <div class="setting-section-title" style="margin-bottom: 8px;">SURVIVOR NAME</div>
            <input
              id="title-name-input"
              class="text-input"
              type="text"
              maxlength="28"
              value="${escapeHtml(survivorName)}"
              placeholder="Enter your name..."
            />
          </div>

          <div class="setting-section-title">BACKGROUND &amp; STARTING LOADOUT</div>
          <div class="card-list">${originCards}</div>

          <div class="modal-footer-actions">
            <button class="btn-action" data-action="go-menu">BACK</button>
            <button class="btn-action primary" data-action="go-prologue">CONTINUE TO PROLOGUE &rarr;</button>
          </div>
        </div>
      `;
    }

    function renderPrologue() {
      const origin = getSelectedOrigin();
      const cleanName = escapeHtml(survivorName.trim() || 'Alex');

      return `
        <div class="title-card panel">
          <div class="modal-header" style="padding: 0 0 10px 0;">
            <span>PROLOGUE // THE QUIET MORNING</span>
            <span class="badge status-warn">${origin.title.toUpperCase()}</span>
          </div>

          <div class="prologue-prose">
            <p>
              It did not start with an explosion. It started with the low hum of the refrigerator cutting out at
              4:17 AM, followed by the sudden, unnatural silence of a whole neighborhood losing power at once.
            </p>
            <p>
              By sunrise, the county alert channel had devolved into a looping chime and static. Neighboring
              porch lights stayed dark, sirens echoed faintly from the interstate two miles east, and the cell
              bars on every phone on the block dropped to zero.
            </p>
            <p>${origin.prologueHook}</p>
            <p>
              Now the rain is moving in over the valley, and a shortwave radio is the only window left into who
              is still out there, ${cleanName}.
            </p>
          </div>

          <div class="modal-footer-actions">
            <button class="btn-action" data-action="go-origin">BACK</button>
            <button class="btn-action primary" data-action="start-world">STEP OUTSIDE</button>
          </div>
        </div>
      `;
    }

    function renderLoad() {
      const saves = getSavedSlots();
      const cards =
        saves.length === 0
          ? `<div class="empty-state">No saved archives found.</div>`
          : saves
              .map(
                ({ slot, data }) => `
              <div class="data-card">
                <div class="card-main">
                  <div class="card-title">
                    <span>SLOT ${slot}</span>
                    <span class="badge status-good">DAY ${data.day || 1}</span>
                  </div>
                  <div class="card-sub">Saved: ${escapeHtml(data.savedAt || 'Unknown')}</div>
                </div>
                <div class="card-actions">
                  <button class="btn-small accent" data-action="load-slot" data-slot="${slot}">LOAD</button>
                </div>
              </div>
            `
              )
              .join('');

      return `
        <div class="title-card panel">
          <div class="modal-header" style="padding: 0 0 10px 0;">
            <span>FIELD ARCHIVE // SELECT SAVE</span>
            <button class="btn-small" data-action="go-menu">BACK</button>
          </div>
          <div class="card-list">${cards}</div>
        </div>
      `;
    }

    function render() {
      if (view === 'origin') {
        overlay.innerHTML = renderOrigin();
        const input = overlay.querySelector('#title-name-input');
        input?.addEventListener('input', (e) => {
          survivorName = e.target.value;
        });
      } else if (view === 'prologue') {
        overlay.innerHTML = renderPrologue();
      } else if (view === 'load') {
        overlay.innerHTML = renderLoad();
      } else {
        overlay.innerHTML = renderMenu();
      }
    }

    overlay.addEventListener('click', (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (!actionEl || actionEl.disabled) return;
      const action = actionEl.dataset.action;

      if (action === 'resume') {
        closeTitle(true);
      } else if (action === 'continue' || action === 'load-slot') {
        const slot = Number(actionEl.dataset.slot);
        const match = getSavedSlots().find((s) => s.slot === slot);
        if (match) loadSavePayload(match.data);
      } else if (action === 'go-menu') {
        view = 'menu';
        render();
      } else if (action === 'go-origin') {
        view = 'origin';
        render();
      } else if (action === 'go-prologue') {
        view = 'prologue';
        render();
      } else if (action === 'go-load') {
        view = 'load';
        render();
      } else if (action === 'select-origin') {
        selectedOriginId = actionEl.dataset.origin;
        render();
      } else if (action === 'open-settings') {
        ctx.bus.emit('ui:open:settings', {});
      } else if (action === 'start-world') {
        startNewStory();
      }
    });

    ctx.bus.on('ui:open:title', ({ activeSession = true } = {}) => {
      openTitle('menu', activeSession);
    });

    // Show title screen on initial boot
    openTitle('menu', false);
  },
};
