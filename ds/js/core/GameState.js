function cloneData(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export class GameState {
  static SCHEMA_VERSION = 1;

  constructor(bus) {
    this.bus = bus;
    /** @type {Map<string, object>} */
    this.sliceDefaults = new Map();
    this.data = this._createDefaultCoreData();
  }

  _createDefaultCoreData() {
    return {
      schemaVersion: GameState.SCHEMA_VERSION,
      morale: 70,
      supplies: 5,
      traits: {
        empathy: 2,
        pragmatism: 2,
        scavenging: 1,
      },
      flags: {},
      relationships: {},
      inventory: ['Medkit (Half-Full)', 'Hand-Crank Radio'],
      slices: {},
    };
  }

  /** Expansions register isolated state namespaces here */
  registerSlice(namespace, defaultData) {
    this.sliceDefaults.set(namespace, cloneData(defaultData));
    if (!this.data.slices[namespace]) {
      this.data.slices[namespace] = cloneData(defaultData);
    } else {
      // Backfill any newly introduced fields without overwriting saved data
      this.data.slices[namespace] = {
        ...cloneData(defaultData),
        ...this.data.slices[namespace],
      };
    }
    return this.data.slices[namespace];
  }

  getSlice(namespace) {
    return this.data.slices[namespace];
  }

  updateSlice(namespace, updater) {
    const current = this.data.slices[namespace];
    if (current === undefined) {
      throw new Error(`State slice "${namespace}" is not registered.`);
    }
    const next = typeof updater === 'function' ? updater(current) : { ...current, ...updater };
    if (next !== undefined) {
      this.data.slices[namespace] = next;
    }
    this.bus.emit(`state:slice:${namespace}`, { slice: this.data.slices[namespace] });
    this.bus.emit('state:updated', { state: this.data });
    return this.data.slices[namespace];
  }

  get(path) {
    return path.split('.').reduce((obj, key) => obj?.[key], this.data);
  }

  setFlag(flag, value = true) {
    this.data.flags[flag] = value;
    this.bus.emit('state:flag', { flag, value });
    this.bus.emit('state:updated', { state: this.data });
  }

  hasFlag(flag) {
    return Boolean(this.data.flags[flag]);
  }

  modifyResource(key, delta) {
    if (typeof this.data[key] !== 'number') return;
    this.data[key] = Math.max(0, this.data[key] + delta);
    if (key === 'morale') {
      this.data.morale = Math.min(100, this.data.morale);
    }
    this.bus.emit('state:updated', { state: this.data });
  }

  modifyTrait(trait, delta) {
    if (typeof this.data.traits[trait] !== 'number') {
      this.data.traits[trait] = 0;
    }
    this.data.traits[trait] += delta;
    this.bus.emit('state:updated', { state: this.data });
  }

  modifyRelationship(npcId, name, delta, memoryNote = null) {
    const current = this.data.relationships[npcId] ?? 0;
    const updated = Math.max(-10, Math.min(10, current + delta));
    this.data.relationships[npcId] = updated;

    this.bus.emit('relationship:changed', {
      npcId,
      name,
      delta,
      total: updated,
      note: memoryNote,
    });
    this.bus.emit('state:updated', { state: this.data });
  }

  getRelationship(npcId) {
    return this.data.relationships[npcId] ?? 0;
  }

  addItem(itemName) {
    this.data.inventory.push(itemName);
    this.bus.emit('inventory:changed', { added: itemName, inventory: this.data.inventory });
    this.bus.emit('state:updated', { state: this.data });
  }

  removeItem(itemName) {
    const idx = this.data.inventory.indexOf(itemName);
    if (idx === -1) return false;
    this.data.inventory.splice(idx, 1);
    this.bus.emit('inventory:changed', { removed: itemName, inventory: this.data.inventory });
    this.bus.emit('state:updated', { state: this.data });
    return true;
  }

  hasItem(itemName) {
    return this.data.inventory.includes(itemName);
  }

  /** Serializes full core + expansion slice state for Save/Load */
  serialize() {
    return cloneData({
      ...this.data,
      schemaVersion: GameState.SCHEMA_VERSION,
    });
  }

  /** Restores state cleanly while preserving defaults for any newly added slices */
  deserialize(savedData) {
    if (!savedData || typeof savedData !== 'object') {
      throw new Error('Invalid save state payload.');
    }

    const migrated = this._migrate(cloneData(savedData));
    const defaults = this._createDefaultCoreData();

    const restoredSlices = {};
    const savedSlices = migrated.slices || {};

    // Ensure every registered slice exists with safe defaults merged beneath saved values
    for (const [ns, defaultSlice] of this.sliceDefaults.entries()) {
      restoredSlices[ns] = {
        ...cloneData(defaultSlice),
        ...(savedSlices[ns] || {}),
      };
    }

    // Preserve unregistered slices too (e.g., from chapters not yet lazy-loaded)
    for (const [ns, sliceVal] of Object.entries(savedSlices)) {
      if (!(ns in restoredSlices)) {
        restoredSlices[ns] = sliceVal;
      }
    }

    this.data = {
      ...defaults,
      ...migrated,
      traits: { ...defaults.traits, ...(migrated.traits || {}) },
      flags: { ...(migrated.flags || {}) },
      relationships: { ...(migrated.relationships || {}) },
      inventory: Array.isArray(migrated.inventory) ? migrated.inventory : [...defaults.inventory],
      slices: restoredSlices,
      schemaVersion: GameState.SCHEMA_VERSION,
    };

    this.bus.emit('state:updated', { state: this.data });
  }

  /** Hook for future schema version migrations as the game grows */
  _migrate(data) {
    const version = data.schemaVersion || 1;
    if (version < GameState.SCHEMA_VERSION) {
      // Future migrations go here sequentially (v1 -> v2 -> v3...)
      data.schemaVersion = GameState.SCHEMA_VERSION;
    }
    return data;
  }
}
