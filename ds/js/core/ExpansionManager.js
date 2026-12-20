export class ExpansionManager {
  constructor({ bus, state, engine, dialogue }) {
    this.bus = bus;
    this.state = state;
    this.engine = engine;
    this.dialogue = dialogue;

    this.registry = new Map();
    this.lazyLoaders = new Map();
    this.activeAssets = new Map();
    this.services = new Map();
    this.isTransitioning = false;

    this.bus.on('world:tick', ({ dt }) => {
      for (const tracked of this.activeAssets.values()) {
        for (const fn of tracked.tickHandlers) {
          fn(dt);
        }
      }
    });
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
      prefabNames: [],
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
      registerPrefab: (name, builderFn) => {
        this.engine.registerPrefab(name, builderFn);
        tracked.prefabNames.push(name);
      },
      spawnEntity: (config) => {
        const entity = this.engine.addEntity(config);
        tracked.entityIds.push(entity.id);
        return entity;
      },
      removeEntity: (entityId) => {
        this.engine.removeEntity(entityId);
        tracked.entityIds = tracked.entityIds.filter((eid) => eid !== entityId);
      },
      configureZone: (zoneConfig) => {
        this.bus.emit('world:zone:configure', zoneConfig);
        if (zoneConfig.zoneTitle) {
          this.bus.emit('zone:changed', { title: zoneConfig.zoneTitle, id: expansion.id });
        }
      },
      transitionToZone: (targetId, options) => this.transitionToZone(targetId, options),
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
    tracked.prefabNames.forEach((prefabName) => this.engine.unregisterPrefab(prefabName));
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

  unloadTransient() {
    for (const id of this.listLoadedTransient()) {
      this.unload(id);
    }
  }

  /** Smoothly streams out current zone expansion and loads the next zone */
  async transitionToZone(targetExpansionId, { spawnPosition = { x: 0, y: 0, z: 0 }, fadeText = 'TRAVELING...', advanceMinutes = 0 } = {}) {
    if (this.isTransitioning) return;
    this.isTransitioning = true;

    this.bus.emit('dialogue:forceClose', {});
    this.bus.emit('ui:closeAllModals', {});
    this.bus.emit('input:lock', { source: 'zone-transition' });
    this.bus.emit('zone:transition:start', { fadeText });

    await new Promise((r) => setTimeout(r, 500));

    this.unloadTransient();
    if (advanceMinutes > 0) {
      this.bus.emit('time:advance', { minutes: advanceMinutes });
    }

    await this.load(targetExpansionId);
    this.engine.setPlayerPosition(spawnPosition);

    await new Promise((r) => setTimeout(r, 350));

    this.bus.emit('zone:transition:end', {});
    this.bus.emit('input:unlock', { source: 'zone-transition' });
    this.isTransitioning = false;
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
