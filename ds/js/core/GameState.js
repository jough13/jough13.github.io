export class GameState {
  constructor(bus) {
    this.bus = bus;
    this.data = {
      morale: 70,
      supplies: 3,
      traits: {
        empathy: 2,
        pragmatism: 2,
        scavenging: 1,
      },
      flags: {},
      relationships: {},
      inventory: ['Medkit (Half-Full)', 'Hand-Crank Radio'],
    };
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
}
