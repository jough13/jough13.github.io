/**
 * Lightweight, zero-allocation Pub/Sub Event Bus for discrete TAILSPIN gameplay events.
 * Keep 60 FPS kinematic loops direct; use GameBus for cross-system triggers:
 *  - player:scream         { position, radius, isKaiju }
 *  - player:airTrick       { type, position }
 *  - player:landed         { position, impactVy }
 *  - player:ragdoll        { intentional, position }
 *  - player:launchRagdoll  { dir, horizontalSpeed, upSpeed, reason }
 *  - grind:start           { spline, point }
 *  - grind:loopProgress    { spline, deltaT }
 *  - prop:smashed          { id, category, label, points, position }
 *  - chaos:blast           { origin, radius, power, upPower, filter, awardBonus }
 *  - combo:ended           {}
 *  - combo:banked          { payout, totalScore, uniqueTricks }
 *  - combo:bailed          { reason }
 *  - trick:insuranceFraud  { targetType, bonus }
 *  - score:changed         { totalScore }
 *  - acorn:collected       { count, collected, total, position }
 *  - goal:completed        { id, title, bonus }
 *  - goals:dirty           {}
 *  - wardrobe:changed      { equipped, mutators }
 *  - expansion:registered  { id, module }
 *  - expansion:unregistered { id }
 *  - run:reset             { mode }
 */
const MAX_EMIT_DEPTH = 12;

export class GameBus {
  constructor() {
    this._listeners = new Map();
    this._emitting = new Map();
    this._any = [];
    this._anyEmitting = 0;
    this._prefixes = [];
    this._prefixEmitting = 0;

    this.debug = false;
    this._maxHistory = 0;
    this._history = [];
  }

  _ensureWritable(event) {
    let list = this._listeners.get(event);
    if (!list) return null;
    if ((this._emitting.get(event) || 0) > 0) {
      list = list.slice();
      this._listeners.set(event, list);
    }
    return list;
  }

  /**
   * Subscribe to an event. Returns an unsubscribe function.
   * @param {string} event
   * @param {Function} fn
   * @returns {Function}
   */
  on(event, fn) {
    if (typeof event !== 'string' || !event || typeof fn !== 'function') {
      return () => {};
    }

    let list = this._ensureWritable(event);
    if (!list) {
      list = [];
      this._listeners.set(event, list);
    }

    const original = fn._original || fn;
    for (let i = 0; i < list.length; i++) {
      if (list[i] === fn || list[i] === original || list[i]._original === original) {
        return () => this.off(event, fn);
      }
    }

    list.push(fn);
    return () => this.off(event, fn);
  }

  /**
   * Subscribe to an event for a single firing only. Returns an unsubscribe function.
   * @param {string} event
   * @param {Function} fn
   * @returns {Function}
   */
  once(event, fn) {
    if (typeof event !== 'string' || !event || typeof fn !== 'function') {
      return () => {};
    }

    const wrapper = (payload) => {
      this.off(event, wrapper);
      fn(payload);
    };
    wrapper._original = fn;
    return this.on(event, wrapper);
  }

  /**
   * Unsubscribe a handler (works for both `on` and `once` listeners).
   * @param {string} event
   * @param {Function} fn
   */
  off(event, fn) {
    if (typeof event !== 'string' || !event || typeof fn !== 'function') return;
    const list = this._ensureWritable(event);
    if (!list) return;

    const target = fn._original || fn;
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i] === fn || list[i] === target || list[i]._original === target) {
        list.splice(i, 1);
      }
    }

    if (list.length === 0) {
      this._listeners.delete(event);
    }
  }

  /**
   * Subscribe to all events matching a namespace prefix (e.g., `'player:'`, `'combo:'`).
   * Invoked as `fn(event, payload)`. Returns an unsubscribe function.
   * @param {string} prefix
   * @param {Function} fn
   * @returns {Function}
   */
  onPrefix(prefix, fn) {
    if (typeof prefix !== 'string' || !prefix || typeof fn !== 'function') {
      return () => {};
    }
    if (this._prefixEmitting > 0) this._prefixes = this._prefixes.slice();
    for (let i = 0; i < this._prefixes.length; i++) {
      if (this._prefixes[i].prefix === prefix && this._prefixes[i].fn === fn) {
        return () => this.offPrefix(prefix, fn);
      }
    }
    this._prefixes.push({ prefix, fn });
    return () => this.offPrefix(prefix, fn);
  }

  /**
   * Unsubscribe a namespace prefix listener.
   * @param {string} prefix
   * @param {Function} fn
   */
  offPrefix(prefix, fn) {
    if (typeof prefix !== 'string' || typeof fn !== 'function' || this._prefixes.length === 0) return;
    if (this._prefixEmitting > 0) this._prefixes = this._prefixes.slice();
    for (let i = this._prefixes.length - 1; i >= 0; i--) {
      if (this._prefixes[i].prefix === prefix && this._prefixes[i].fn === fn) {
        this._prefixes.splice(i, 1);
      }
    }
  }

  /**
   * Subscribe a wildcard listener invoked for every emitted event: fn(event, payload).
   * @param {Function} fn
   * @returns {Function}
   */
  onAny(fn) {
    if (typeof fn !== 'function') return () => {};
    if (this._anyEmitting > 0) this._any = this._any.slice();
    if (this._any.indexOf(fn) === -1) {
      this._any.push(fn);
    }
    return () => this.offAny(fn);
  }

  /**
   * Unsubscribe a wildcard listener.
   * @param {Function} fn
   */
  offAny(fn) {
    if (typeof fn !== 'function' || this._any.length === 0) return;
    if (this._anyEmitting > 0) this._any = this._any.slice();
    for (let i = this._any.length - 1; i >= 0; i--) {
      if (this._any[i] === fn) this._any.splice(i, 1);
    }
  }

  /**
   * Promise helper that resolves on the next firing of `event` (with optional timeout).
   * @param {string} event
   * @param {number} [timeoutMs=0]
   * @returns {Promise<*>}
   */
  waitFor(event, timeoutMs = 0) {
    return new Promise((resolve, reject) => {
      let timerId = 0;
      const unsub = this.once(event, (payload) => {
        if (timerId) clearTimeout(timerId);
        resolve(payload);
      });

      if (timeoutMs > 0) {
        timerId = setTimeout(() => {
          unsub();
          reject(new Error(`[GameBus] Timed out waiting for "${event}" after ${timeoutMs}ms`));
        }, timeoutMs);
      }
    });
  }

  /**
   * Enable (or disable with 0) an event history ring buffer for DevTools debugging.
   * @param {number} [maxEntries=50]
   */
  enableHistory(maxEntries = 50) {
    this._maxHistory = Math.max(0, Math.floor(Number(maxEntries) || 0));
    if (this._maxHistory === 0) {
      this._history.length = 0;
    } else if (this._history.length > this._maxHistory) {
      this._history.splice(0, this._history.length - this._maxHistory);
    }
  }

  getHistory() {
    return this._history.slice();
  }

  clearHistory() {
    this._history.length = 0;
  }

  /**
   * Emit a discrete gameplay event to all current subscribers.
   * Zero allocations on the hot path; isolates errors & guards against infinite recursion.
   * @param {string} event
   * @param {*} payload
   */
  emit(event, payload) {
    if (typeof event !== 'string' || !event) return;

    const currentDepth = this._emitting.get(event) || 0;
    if (currentDepth >= MAX_EMIT_DEPTH) {
      console.warn(`[GameBus] Max recursion depth (${MAX_EMIT_DEPTH}) reached for "${event}". Skipping emit.`);
      return;
    }

    if (this.debug) {
      console.debug(`[GameBus] ${event}`, payload);
    }

    if (this._maxHistory > 0) {
      this._history.push({ time: performance.now(), event, payload });
      if (this._history.length > this._maxHistory) {
        this._history.shift();
      }
    }

    const list = this._listeners.get(event);
    if (list && list.length > 0) {
      this._emitting.set(event, currentDepth + 1);
      try {
        for (let i = 0; i < list.length; i++) {
          try {
            list[i](payload);
          } catch (err) {
            console.error(`[GameBus] Error in "${event}" listener:`, err);
          }
        }
      } finally {
        this._emitting.set(event, currentDepth);
      }
    }

    const prefixes = this._prefixes;
    if (prefixes.length > 0) {
      this._prefixEmitting += 1;
      try {
        for (let i = 0; i < prefixes.length; i++) {
          const entry = prefixes[i];
          if (event.startsWith(entry.prefix)) {
            try {
              entry.fn(event, payload);
            } catch (err) {
              console.error(`[GameBus] Error in prefix("${entry.prefix}") listener for "${event}":`, err);
            }
          }
        }
      } finally {
        this._prefixEmitting -= 1;
      }
    }

    const anyList = this._any;
    if (anyList.length > 0) {
      this._anyEmitting += 1;
      try {
        for (let i = 0; i < anyList.length; i++) {
          try {
            anyList[i](event, payload);
          } catch (err) {
            console.error(`[GameBus] Error in wildcard listener for "${event}":`, err);
          }
        }
      } finally {
        this._anyEmitting -= 1;
      }
    }
  }

  /**
   * Create a scoped subscription helper that tracks listeners for one-call cleanup.
   * @returns {{ on: Function, once: Function, onPrefix: Function, onAny: Function, dispose: Function }}
   */
  createScope() {
    const unsubs = [];
    return {
      on: (event, fn) => {
        const u = this.on(event, fn);
        unsubs.push(u);
        return u;
      },
      once: (event, fn) => {
        const u = this.once(event, fn);
        unsubs.push(u);
        return u;
      },
      onPrefix: (prefix, fn) => {
        const u = this.onPrefix(prefix, fn);
        unsubs.push(u);
        return u;
      },
      onAny: (fn) => {
        const u = this.onAny(fn);
        unsubs.push(u);
        return u;
      },
      dispose: () => {
        for (let i = 0; i < unsubs.length; i++) unsubs[i]();
        unsubs.length = 0;
      }
    };
  }

  /**
   * Count active listeners for a specific event (or total across all events if omitted).
   * @param {string} [event]
   * @returns {number}
   */
  listenerCount(event) {
    if (event !== undefined) {
      const list = this._listeners.get(event);
      return list ? list.length : 0;
    }
    let total = this._any.length + this._prefixes.length;
    for (const list of this._listeners.values()) total += list.length;
    return total;
  }

  /**
   * Return all currently registered event names.
   * @returns {string[]}
   */
  eventNames() {
    return Array.from(this._listeners.keys());
  }

  /**
   * Remove all listeners for a specific event, or clear the entire bus if omitted.
   * @param {string} [event]
   */
  clear(event) {
    if (event !== undefined) {
      this._listeners.delete(event);
      this._emitting.delete(event);
    } else {
      this._listeners.clear();
      this._emitting.clear();
      this._prefixes = [];
      this._any = [];
      this._history.length = 0;
    }
  }
}
