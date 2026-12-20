export class ExpansionManager {
  constructor({ bus, state, engine, dialogue }) {
    this.bus = bus;
    this.state = state;
    this.engine = engine;
    this.dialogue = dialogue;

    /** @type {Map<string, object>} */
    this.registry = new Map();
    /** @type {Map<string, () => Promise<object>>} */
    this.lazyLoaders = new Map();
    /** @type {Map<string, { persistent: boolean, entityIds: string[], dialogueIds: string[], uiElements: HTMLElement[], serviceNames: string[], tickHandlers: Function[] }>} */
    this.activeAssets = new Map();
    /** @type {Map<string, object>} */
    this.services = new Map();

    // Forward engine frame ticks to active expansion tick hooks
    this.bus.on('world:tick', ({ dt }) => {
      for (const tracked of this.activeAssets.values()) {
        for (const fn of tracked.tickHandlers) {
          fn(dt);
        }
      }
    });
  }

  /** Register an already-imported expansion object */
  register(expansion) {
    if (!expansion?.id || typeof expansion.init !== 'function') {
      throw new Error('Invalid expansion: must provide an "id" and an "init(ctx)" method.');
    }
    if (this.registry.has(expansion.id)) {
      throw new Error(`Expansion "${expansion.id}" is already registered.`);
    }
    this.registry.set(expansion.id, expansion);
  }

  /**
   * Register a lazy-loaded expansion for massive worlds (e.g., Chapter 1..100).
   * Example: expansions.registerLazy('chapter-1-railyard', () => import('./expansions/Chapter1.js').then(m => m.Chapter1))
   */
  registerLazy(id, loaderFn) {
    if (!id || typeof loaderFn !== 'function') {
      throw new Error('registerLazy requires an "id" and an async loader function.');
    }
    this.lazyLoaders.set(id, loaderFn);
  }

  provideService(name, api) {
    this.services.set(name, api);
  }

  getService(name) {
    return this.services.get(name) || null;
  }

  async load(id) {
    if (this.activeAssets.has(id)) return;

    let expansion = this.registry.get(id);
    if (!expansion && this.lazyLoaders.has(id)) {
      expansion = await this.lazyLoaders.get(id)();
      this.register(expansion);
    }

    if (!expansion) {
      throw new Error(`Expansion "${id}" not found in registry or lazy loaders.`);
    }

    // Auto-load missing dependencies if they are registered
    for (const depId of expansion.dependencies || []) {
      if (!this.activeAssets.has(depId)) {
        if (this.registry.has(depId) || this.lazyLoaders.has(depId)) {
          await this.load(depId);
        } else {
          throw new Error(`Expansion "${id}" requires "${depId}" to be registered first.`);
        }
      }
    }

    const tracked = {
      persistent: Boolean(expansion.persistent),
      entityIds: [],
      dialogueIds: [],
      uiElements: [],
      serviceNames: [],
      tickHandlers: [],
    };
    this.activeAssets.set(id, tracked);

    const context = {
      id: expansion.id,
      bus: this.bus.createScope(id),
      state: this.state,
      registerSlice: (ns, defaultData) => this.state.registerSlice(ns, defaultData),
      spawnEntity: (config) => {
        const entity = this.engine.addEntity(config);
        tracked.entityIds.push(entity.id);
        return entity;
      },
      removeEntity: (entityId) => {
        this.engine.removeEntity(entityId);
        tracked.entityIds = tracked.entityIds.filter((eid) => eid !== entityId);
      },
      registerDialogue: (dialogueId, tree) => {
        this.dialogue.registerDialogue(dialogueId, tree);
        tracked.dialogueIds.push(dialogueId);
      },
      mountUI: (element, targetSelector = '#expansion-modals') => {
        const container = document.querySelector(targetSelector) || document.body;
        container.appendChild(element);
        tracked.uiElements.push(element);
        return element;
      },
      onTick: (fn) => {
        tracked.tickHandlers.push(fn);
      },
      provideService: (name, api) => {
        this.provideService(name, api);
        tracked.serviceNames.push(name);
      },
      getService: (name) => this.getService(name),
      log: (text, type = 'story') => this.bus.emit('log:entry', { text, type }),
    };

    await expansion.init(context);

    this.bus.emit('expansion:loaded', {
      id: expansion.id,
      name: expansion.name || expansion.id,
      version: expansion.version || '1.0.0',
      persistent: tracked.persistent,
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

    this.bus.offByOwner(id);
    tracked.entityIds.forEach((entityId) => this.engine.removeEntity(entityId));
    tracked.dialogueIds.forEach((dialogueId) => this.dialogue.unregisterDialogue(dialogueId));
    tracked.uiElements.forEach((el) => el.remove());
    tracked.serviceNames.forEach((name) => this.services.delete(name));
    tracked.tickHandlers.length = 0;

    this.activeAssets.delete(id);

    this.bus.emit('expansion:unloaded', {
      id,
      activeCount: this.activeAssets.size,
    });
  }

  /** Unloads all non-persistent chapter/zone expansions (used when switching maps or loading saves) */
  unloadTransient() {
    const transientIds = this.listLoadedTransient();
    for (const id of transientIds) {
      this.unload(id);
    }
  }

  listLoaded() {
    return Array.from(this.activeAssets.keys());
  }

  listLoadedTransient() {
    const ids = [];
    for (const [id, tracked] of this.activeAssets.entries()) {
      if (!tracked.persistent) ids.push(id);
    }
    return ids;
  }
}
