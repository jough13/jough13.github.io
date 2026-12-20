export class GameBus {
  constructor() {
    /** @type {Map<string, Array<{ handler: Function, priority: number, owner: string | null, once: boolean }>>} */
    this.listeners = new Map();
  }

  on(event, handler, { priority = 0, owner = null, once = false } = {}) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    const list = this.listeners.get(event);
    list.push({ handler, priority, owner, once });
    list.sort((a, b) => b.priority - a.priority);

    return () => this.off(event, handler);
  }

  once(event, handler, options = {}) {
    return this.on(event, handler, { ...options, once: true });
  }

  off(event, handler) {
    const list = this.listeners.get(event);
    if (!list) return;
    const filtered = list.filter((entry) => entry.handler !== handler);
    if (filtered.length > 0) {
      this.listeners.set(event, filtered);
    } else {
      this.listeners.delete(event);
    }
  }

  /** Removes every listener registered by a specific expansion or system */
  offByOwner(owner) {
    for (const [event, list] of this.listeners.entries()) {
      const remaining = list.filter((entry) => entry.owner !== owner);
      if (remaining.length > 0) {
        this.listeners.set(event, remaining);
      } else {
        this.listeners.delete(event);
      }
    }
  }

  emit(event, payload = {}) {
    const list = this.listeners.get(event);
    if (!list || list.length === 0) return;

    // Shallow copy prevents mutation issues if a handler unsubscribes mid-emit
    const snapshot = [...list];
    for (const entry of snapshot) {
      entry.handler(payload);
      if (entry.once) {
        this.off(event, entry.handler);
      }
    }
  }

  /** Creates a scoped bus handle for an expansion so cleanup is automatic */
  createScope(ownerId) {
    return {
      on: (event, handler, opts = {}) => this.on(event, handler, { ...opts, owner: ownerId }),
      once: (event, handler, opts = {}) => this.once(event, handler, { ...opts, owner: ownerId }),
      off: (event, handler) => this.off(event, handler),
      emit: (event, payload) => this.emit(event, payload),
    };
  }
}
