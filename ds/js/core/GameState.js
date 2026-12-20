export class GameState {
  constructor(bus) {
    this.bus = bus;
    this.sliceDefaults = new Map();
    this.data = this._createDefaultData();
  }

  _createDefaultData() {
    return {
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
      journal: [],
      slices: {},
    };
  }

  get(path) {
    return path.split('.').reduce((obj, key) => obj?.[key], this.data);
  }

  /** Allows expansions (Camp, Time/Radio, etc.) to register persistent state namespaces */
  registerSlice(namespace, defaultData = {}) {
    this.sliceDefaults.set(namespace, structuredClone(defaultData));
    if (!this.data.slices[namespace]) {
      this.data.slices[namespace] = structuredClone(defaultData);
    }
    return this.data.slices[namespace];
  }

  getSlice(namespace) {
    return this.data.slices[namespace] || null;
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

  addItem(itemName, count = 1) {
    for (let i = 0; i < count; i++) {
      this.data.inventory.push(itemName);
    }
    this.bus.emit('inventory:changed', { added: itemName, count, inventory: this.data.inventory });
    this.bus.emit('state:updated', { state: this.data });
  }

  removeItem(itemName, count = 1) {
    let removed = 0;
    for (let i = 0; i < count; i++) {
      const idx = this.data.inventory.indexOf(itemName);
      if (idx === -1) break;
      this.data.inventory.splice(idx, 1);
      removed++;
    }
    if (removed === 0) return false;
    this.bus.emit('inventory:changed', { removed: itemName, count: removed, inventory: this.data.inventory });
    this.bus.emit('state:updated', { state: this.data });
    return true;
  }

  hasItem(itemName, minCount = 1) {
    return this.getItemCount(itemName) >= minCount;
  }

  getItemCount(itemName) {
    return this.data.inventory.filter((item) => item === itemName).length;
  }

  getInventoryGrouped() {
    const counts = new Map();
    for (const item of this.data.inventory) {
      counts.set(item, (counts.get(item) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, qty]) => ({ name, qty }));
  }

  addJournalEntry(entry) {
    if (!entry?.id) return;
    const exists = this.data.journal.some((e) => e.id === entry.id);
    if (exists) return;
    this.data.journal.unshift({
      id: entry.id,
      title: entry.title || 'Field Note',
      status: entry.status || 'ACTIVE',
      text: entry.text || '',
    });
    this.bus.emit('journal:updated', { journal: this.data.journal });
    this.bus.emit('state:updated', { state: this.data });
  }

  serialize() {
    return structuredClone(this.data);
  }

  deserialize(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return;
    const base = this._createDefaultData();
    this.data = {
      ...base,
      ...structuredClone(snapshot),
      traits: { ...base.traits, ...(snapshot.traits || {}) },
      flags: { ...(snapshot.flags || {}) },
      relationships: { ...(snapshot.relationships || {}) },
      inventory: Array.isArray(snapshot.inventory) ? [...snapshot.inventory] : [...base.inventory],
      journal: Array.isArray(snapshot.journal) ? structuredClone(snapshot.journal) : [],
      slices: { ...(snapshot.slices || {}) },
    };

    for (const [ns, def] of this.sliceDefaults.entries()) {
      if (!this.data.slices[ns]) {
        this.data.slices[ns] = structuredClone(def);
      }
    }

    this.bus.emit('inventory:changed', { inventory: this.data.inventory });
    this.bus.emit('state:updated', { state: this.data });
  }
}
