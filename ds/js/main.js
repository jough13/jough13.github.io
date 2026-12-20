import { GameBus } from './core/GameBus.js';
import { GameState } from './core/GameState.js';
import { ExpansionManager } from './core/ExpansionManager.js';
import { IsoEngine } from './engine/IsoEngine.js';
import { DialogueSystem } from './narrative/DialogueSystem.js';

import { SaveLoadSystem } from './expansions/SaveLoadSystem.js';
import { TimeRadioSystem } from './expansions/TimeRadioSystem.js';
import { CampRosterSystem } from './expansions/CampRosterSystem.js';
import { PilotChapter } from './expansions/PilotChapter.js';

// 1. Core Infrastructure
const bus = new GameBus();
const state = new GameState(bus);
const engine = new IsoEngine(document.getElementById('game-container'), bus);
const dialogue = new DialogueSystem(bus, state);
const expansions = new ExpansionManager({ bus, state, engine, dialogue });

// Expose safe world-persistence service so SaveLoadSystem stays decoupled from engine internals
expansions.provideService('worldPersistence', {
  getPlayerPosition: () => engine.getPlayerPosition(),
  listLoadedTransient: () => expansions.listLoadedTransient(),
  unloadTransient: () => expansions.unloadTransient(),
  loadExpansion: (id) => expansions.load(id),
});

// 2. DOM References
const ui = {
  clock: document.getElementById('hud-clock'),
  morale: document.getElementById('hud-morale'),
  supplies: document.getElementById('hud-supplies'),
  traits: document.getElementById('hud-traits'),
  rosterCount: document.getElementById('hud-roster-count'),
  signalCount: document.getElementById('hud-signal-count'),
  expansions: document.getElementById('hud-expansions'),
  btnCamp: document.getElementById('btn-camp'),
  btnRadio: document.getElementById('btn-radio'),
  btnSaveLoad: document.getElementById('btn-saveload'),
  btnWait: document.getElementById('btn-wait'),
  speedButtons: Array.from(document.querySelectorAll('[data-speed]')),
  log: document.getElementById('narrative-log'),
  toast: document.getElementById('memory-toast'),
  dialogueOverlay: document.getElementById('dialogue-overlay'),
  dialogueSpeaker: document.getElementById('dialogue-speaker'),
  dialogueTrust: document.getElementById('dialogue-trust'),
  dialogueText: document.getElementById('dialogue-text'),
  dialogueChoices: document.getElementById('dialogue-choices'),
};

let toastTimer = null;

function formatTrust(score) {
  if (score === null || score === undefined) return 'NARRATIVE';
  if (score >= 3) return `TRUST: ALLIED (${score})`;
  if (score >= 1) return `TRUST: WARM (${score})`;
  if (score <= -2) return `TRUST: HOSTILE (${score})`;
  return `TRUST: NEUTRAL (${score})`;
}

// 3. Wire UI -> GameBus
ui.btnCamp.addEventListener('click', () => bus.emit('ui:open:camp', {}));
ui.btnRadio.addEventListener('click', () => bus.emit('ui:open:radio', {}));
ui.btnSaveLoad.addEventListener('click', () => bus.emit('ui:open:saveload', {}));
ui.btnWait.addEventListener('click', () => bus.emit('time:advance', { minutes: 240 }));

ui.speedButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    bus.emit('time:setSpeed', { speed: Number(btn.dataset.speed) });
  });
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    bus.emit('ui:closeAllModals', {});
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
  ui.traits.textContent = `EMP ${s.traits.empathy} | PRAG ${s.traits.pragmatism}`;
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

// 5. Bootstrap Core Systems & Initial Chapter
async function bootstrap() {
  expansions.register(SaveLoadSystem);
  expansions.register(TimeRadioSystem);
  expansions.register(CampRosterSystem);
  expansions.register(PilotChapter);

  // Example pattern for scaling to dozens of lazy-loaded chapters/zones:
  // expansions.registerLazy('chapter-1-railyard', () => import('./expansions/Chapter1RailYard.js').then(m => m.Chapter1RailYard));

  await expansions.load(SaveLoadSystem.id);
  await expansions.load(TimeRadioSystem.id);
  await expansions.load(CampRosterSystem.id);
  await expansions.load(PilotChapter.id);

  bus.emit('state:updated', { state: state.data });
}

bootstrap();

window.GAME = { bus, state, engine, dialogue, expansions };
