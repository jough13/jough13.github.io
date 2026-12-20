import { GameBus } from './core/GameBus.js';
import { GameState } from './core/GameState.js';
import { ExpansionManager } from './core/ExpansionManager.js';
import { IsoEngine } from './engine/IsoEngine.js';
import { DialogueSystem } from './narrative/DialogueSystem.js';
import { PilotChapter } from './expansions/PilotChapter.js';

// 1. Core Infrastructure
const bus = new GameBus();
const state = new GameState(bus);
const engine = new IsoEngine(document.getElementById('game-container'), bus);
const dialogue = new DialogueSystem(bus, state);
const expansions = new ExpansionManager({ bus, state, engine, dialogue });

// 2. DOM References
const ui = {
  morale: document.getElementById('hud-morale'),
  supplies: document.getElementById('hud-supplies'),
  traits: document.getElementById('hud-traits'),
  expansions: document.getElementById('hud-expansions'),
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

// 3. Wire UI to GameBus (zero tight coupling to engine or expansions)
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
  ui.expansions.textContent = `${activeCount} loaded`;
  bus.emit('log:entry', { text: `Module loaded: ${name} (v${version})`, type: 'info' });
});

bus.on('expansion:unloaded', ({ id, activeCount }) => {
  ui.expansions.textContent = `${activeCount} loaded`;
  bus.emit('log:entry', { text: `Module unloaded: ${id}`, type: 'warning' });
});

// 4. Register & Load Initial Expansion
expansions.register(PilotChapter);
expansions.load(PilotChapter.id);

// Sync initial HUD state
bus.emit('state:updated', { state: state.data });

// Expose debug handle in browser console for testing expansion loading/unloading
window.GAME = { bus, state, engine, dialogue, expansions };
