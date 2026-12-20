export class ExpansionManager {
  constructor({ bus, state, engine, dialogue }) {
    this.bus = bus;
    this.state = state;
    this.engine = engine;
    this.dialogue = dialogue;

    /** @type {Map<string, object>} */
    this.registry = new Map();
    /** @type {Map<string, { entityIds: string[], dialogueIds: string[] }>} */
    this.activeAssets = new Map();
  }

  register(expansion) {
    if (!expansion?.id || typeof expansion.init !== 'function') {
      throw new Error('Invalid expansion: must provide an "id" and an "init(ctx)" method.');
    }
    if (this.registry.has(expansion.id)) {
      throw new Error(`Expansion "${expansion.id}" is already registered.`);
    }
    this.registry.set(expansion.id, expansion);
  }

  load(id) {
    const expansion = this.registry.get(id);
    if (!expansion) {
      throw new Error(`Expansion "${id}" not found in registry.`);
    }
    if (this.activeAssets.has(id)) return;

    // Validate dependencies
    for (const depId of expansion.dependencies || []) {
      if (!this.activeAssets.has(depId)) {
        throw new Error(`Expansion "${id}" requires "${depId}" to be loaded first.`);
      }
    }

    const tracked = { entityIds: [], dialogueIds: [] };
    this.activeAssets.set(id, tracked);

    // Scoped context prevents expansions from leaking listeners or orphaned world objects
    const context = {
      bus: this.bus.createScope(id),
      state: this.state,
      spawnEntity: (config) => {
        const entity = this.engine.addEntity(config);
        tracked.entityIds.push(entity.id);
        return entity;
      },
      registerDialogue: (dialogueId, tree) => {
        this.dialogue.registerDialogue(dialogueId, tree);
        tracked.dialogueIds.push(dialogueId);
      },
      log: (text, type = 'story') => this.bus.emit('log:entry', { text, type }),
    };

    expansion.init(context);

    this.bus.emit('expansion:loaded', {
      id: expansion.id,
      name: expansion.name || expansion.id,
      version: expansion.version || '1.0.0',
      activeCount: this.activeAssets.size,
    });
  }

  unload(id) {
    const expansion = this.registry.get(id);
    const tracked = this.activeAssets.get(id);
    if (!expansion || !tracked) return;

    if (typeof expansion.destroy === 'function') {
      expansion.destroy();
    }

    // Automatic teardown of scoped listeners, 3D entities, and dialogues
    this.bus.offByOwner(id);
    tracked.entityIds.forEach((entityId) => this.engine.removeEntity(entityId));
    tracked.dialogueIds.forEach((dialogueId) => this.dialogue.unregisterDialogue(dialogueId));
    this.activeAssets.delete(id);

    this.bus.emit('expansion:unloaded', {
      id,
      activeCount: this.activeAssets.size,
    });
  }

  listLoaded() {
    return Array.from(this.activeAssets.keys());
  }
}
