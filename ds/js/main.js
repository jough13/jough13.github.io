import { GameBus } from './core/GameBus.js';
import { GameState } from './core/GameState.js';
import { ExpansionManager } from './core/ExpansionManager.js';
import { IsoEngine } from './engine/IsoEngine.js';
import { DialogueSystem } from './narrative/DialogueSystem.js';

import { SettingsSystem } from './expansions/SettingsSystem.js';
import { JournalDossierSystem } from './expansions/JournalDossierSystem.js';
import { SaveLoadSystem } from './expansions/SaveLoadSystem.js';
import { TimeRadioSystem } from './expansions/TimeRadioSystem.js';
import { CampRosterSystem } from './expansions/CampRosterSystem.js';
import { TitleIntroSystem } from './expansions/TitleIntroSystem.js';
import { PilotChapter } from './expansions/PilotChapter.js';

// 1. Core Infrastructure
const bus = new GameBus();
const state = new GameState(bus);
const engine = new IsoEngine(document.getElementById('game-container'), bus);
const dialogue = new DialogueSystem(bus, state);
const expansions = new ExpansionManager({ bus, state, engine, dialogue });

// Expose safe world-persistence service so SaveLoadSystem and TitleIntroSystem stay decoupled
expansions.provideService('worldPersistence', {
  getPlayerPosition: () => engine.getPlayerPosition(),
  listLoadedTransient: () => expansions.listLoadedTransient(),
  unloadTransient: () => expansions.unloadTransient(),
  loadExpansion: (id) => expansions.load(id),
  hasExpansion: (id) => expansions.registry.has(id) || expansions.lazyLoaders.has(id),
});

// 2. DOM References
const ui = {
  zone: document.getElementById('hud-zone'),
  clock: document.getElementById('hud-clock'),
  morale: document.getElementById('hud-morale'),
  supplies: document.getElementById('hud-supplies'),
  rosterCount: document.getElementById('hud-roster-count'),
  signalCount: document.getElementById('hud-signal-count'),
  expansions: document.getElementById('hud-expansions'),
  btnJournal: document.getElementById('btn-journal'),
  btnCamp: document.getElementById('btn-camp'),
  btnRadio: document.getElementById('btn-radio'),
  btnSaveLoad: document.getElementById('btn-saveload'),
  btnSettings: document.getElementById('btn-settings'),
  btnWait: document.getElementById('btn-wait'),
  speedButtons: Array.from(document.querySelectorAll('[data-speed]')),
  tooltip: document.getElementById('world-tooltip'),
  curtain: document.getElementById('zone-curtain'),
  curtainText: document.getElementById('zone-curtain-text'),
  log: document.getElementById('narrative-log'),
  toast: document.getElementById('memory-toast'),
  dialogueOverlay: document.getElementById('dialogue-overlay'),
  dialogueSpeaker: document.getElementById('dialogue-speaker'),
  dialogueTrust: document.getElementById('dialogue-trust'),
  dialogueText: document.getElementById('dialogue-text'),
  dialogueChoices: document.getElementById('dialogue-choices'),
};

let toastTimer = null;
let curtainTimer = null;

function formatTrust(score) {
  if (score === null || score === undefined) return 'NARRATIVE';
  if (score >= 3) return `TRUST: ALLIED (${score})`;
  if (score >= 1) return `TRUST: WARM (${score})`;
  if (score <= -2) return `TRUST: HOSTILE (${score})`;
  return `TRUST: NEUTRAL (${score})`;
}

// 3. Wire UI -> GameBus
ui.btnJournal.addEventListener('click', () => bus.emit('ui:open:journal', {}));
ui.btnCamp.addEventListener('click', () => bus.emit('ui:open:camp', {}));
ui.btnRadio.addEventListener('click', () => bus.emit('ui:open:radio', {}));
ui.btnSaveLoad.addEventListener('click', () => bus.emit('ui:open:saveload', {}));
ui.btnSettings.addEventListener('click', () => bus.emit('ui:open:settings', {}));
ui.btnWait.addEventListener('click', () => bus.emit('time:advance', { minutes: 240 }));

ui.speedButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    bus.emit('time:setSpeed', { speed: Number(btn.dataset.speed) });
  });
});

// Keyboard Shortcuts (Escape is orchestrated by SettingsSystem)
window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  const dialogueVisible = !ui.dialogueOverlay.classList.contains('hidden');
  const titleVisible = !document.getElementById('title-overlay')?.classList.contains('hidden');
  if (dialogueVisible || titleVisible) return;

  const key = e.key.toLowerCase();
  if (key === 'j' || key === 'i') {
    bus.emit('ui:open:journal', {});
  } else if (key === 'c') {
    bus.emit('ui:open:camp', {});
  } else if (key === 'r') {
    bus.emit('ui:open:radio', {});
  }
});

// 4. Wire GameBus -> UI
bus.on('log:entry', ({ text, type = 'story' }) => {
  const entry = document.createElement('div');
  entry.className = `log-entry ${type}`;
  entry.textContent = `> ${text}`;
  ui.log.appendChild(entry);
  ui.log.scrollTop = ui.log.scrollHeight;
});

bus.on('state:updated', ({ state: s }) => {
  ui.morale.textContent = `${s.morale}%`;
  ui.supplies.textContent = s.supplies;
});

bus.on('zone:changed', ({ title }) => {
  if (title) ui.zone.textContent = title.toUpperCase();
});

bus.on('zone:transition:start', ({ fadeText = 'TRAVELING...' }) => {
  clearTimeout(curtainTimer);
  ui.curtainText.textContent = fadeText;
  ui.curtain.classList.remove('hidden');
  requestAnimationFrame(() => ui.curtain.classList.add('visible'));
});

bus.on('zone:transition:end', () => {
  ui.curtain.classList.remove('visible');
  clearTimeout(curtainTimer);
  curtainTimer = setTimeout(() => ui.curtain.classList.add('hidden'), 450);
});

bus.on('world:hover', ({ entity, x, y }) => {
  if (!entity) {
    ui.tooltip.classList.add('hidden');
    return;
  }
  ui.tooltip.textContent = entity.name;
  if (entity.subtitle) {
    const sub = document.createElement('span');
    sub.className = 'tip-sub';
    sub.textContent = `[${entity.subtitle}]`;
    ui.tooltip.appendChild(sub);
  }
  ui.tooltip.style.left = `${x}px`;
  ui.tooltip.style.top = `${y}px`;
  ui.tooltip.classList.remove('hidden');
});

bus.on('time:updated', ({ day, clock, phase, speed, signalCount }) => {
  ui.clock.textContent = `${day} // ${clock} ${phase}`;
  ui.signalCount.textContent = signalCount;
  ui.btnRadio.classList.toggle('alert', signalCount > 0);
  ui.speedButtons.forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.speed) === speed);
  });
});

bus.on('camp:updated', ({ count }) => {
  ui.rosterCount.textContent = count;
});

bus.on('relationship:changed', ({ note }) => {
  if (!note) return;
  bus.emit('log:entry', { text: note, type: 'memory' });
  ui.toast.textContent = note;
  ui.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.add('hidden'), 4000);
});

bus.on('dialogue:render', ({ speaker, trustScore, text, choices }) => {
  ui.dialogueOverlay.classList.remove('hidden');
  ui.dialogueSpeaker.textContent = speaker;
  ui.dialogueTrust.textContent = formatTrust(trustScore);
  ui.dialogueText.textContent = text;
  ui.dialogueChoices.innerHTML = '';

  choices.forEach((choice) => {
    const btn = document.createElement('button');
    btn.className = 'choice-btn';
    btn.disabled = !choice.unlocked;

    if (choice.tag) {
      const tag = document.createElement('span');
      tag.className = 'choice-tag';
      tag.textContent = choice.tag;
      btn.appendChild(tag);
    }

    btn.appendChild(document.createTextNode(choice.label));
    btn.addEventListener('click', () => bus.emit('dialogue:select', { choiceIndex: choice.index }));
    ui.dialogueChoices.appendChild(btn);
  });
});

bus.on('dialogue:closed', () => {
  ui.dialogueOverlay.classList.add('hidden');
});

bus.on('expansion:loaded', ({ name, version, activeCount }) => {
  ui.expansions.textContent = activeCount;
  bus.emit('log:entry', { text: `Module loaded: ${name} (v${version})`, type: 'info' });
});

bus.on('expansion:unloaded', ({ id, activeCount }) => {
  ui.expansions.textContent = activeCount;
  bus.emit('log:entry', { text: `Module unloaded: ${id}`, type: 'warning' });
});

// 5. Bootstrap Core Systems & Register Playable Zones
async function bootstrap() {
  // Persistent Core Systems
  expansions.register(SettingsSystem);
  expansions.register(JournalDossierSystem);
  expansions.register(SaveLoadSystem);
  expansions.register(TimeRadioSystem);
  expansions.register(CampRosterSystem);
  expansions.register(TitleIntroSystem);

  // Playable Story Zones & Chapters
  expansions.registerLazy('prologue-cedar-lane', () =>
    import('./expansions/PrologueCedarLane.js').then((m) => m.PrologueCedarLane)
  );
  expansions.register(PilotChapter);

  // Future chapters can be lazy-loaded using the same pattern:
  // expansions.registerLazy('chapter-1-railyard', () =>
  //   import('./expansions/Chapter1RailYard.js').then((m) => m.Chapter1RailYard)
  // );

  // Load persistent systems in service-dependency order
  // (JournalDossier before TitleIntro so origin items register cleanly on boot)
  await expansions.load(SettingsSystem.id);
  await expansions.load(JournalDossierSystem.id);
  await expansions.load(SaveLoadSystem.id);
  await expansions.load(TimeRadioSystem.id);
  await expansions.load(CampRosterSystem.id);
  await expansions.load(TitleIntroSystem.id);

  bus.emit('state:updated', { state: state.data });
}

bootstrap().catch((err) => {
  console.error('[Dead Signals] Bootstrap failed:', err);
});

window.GAME = { bus, state, engine, dialogue, expansions };
