/**
 * Lightweight, zero-allocation Pub/Sub Event Bus for discrete TAILSPIN gameplay events.
 * Keep 60 FPS kinematic loops direct; use GameBus for cross-system triggers:
 *  - player:scream        { position, radius, isKaiju }
 *  - player:airTrick      { type, position }
 *  - player:landed        { position, impactVy }
 *  - player:ragdoll       { intentional, position }
 *  - player:launchRagdoll { dir, horizontalSpeed, upSpeed, reason }
 *  - grind:start          { spline, point }
 *  - grind:loopProgress   { spline, deltaT }
 *  - prop:smashed         { id, category, label, points, position }
 *  - chaos:blast          { origin, radius, power, upPower, filter, awardBonus }
 *  - combo:ended          {}
 *  - combo:banked         { payout, totalScore }
 *  - combo:bailed         { reason }
 *  - trick:insuranceFraud { targetType, bonus }
 *  - score:changed        { totalScore }
 *  - acorn:collected      { count, collected, total, position }
 *  - goal:completed       { id, title, bonus }
 *  - goals:dirty          {}
 *  - wardrobe:changed     { equipped, mutators }
 *  - run:reset            { mode }
 */
export class GameBus {
  constructor() {
    this._listeners = new Map();
    this._emitting = new Map();
    this._any = [];
    this._anyEmitting = 0;
    this.debug = false;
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

    if (list.indexOf(fn) === -1) {
      list.push(fn);
    }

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

    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i] === fn || list[i]._original === fn) {
        list.splice(i, 1);
      }
    }

    if (list.length === 0) {
      this._listeners.delete(event);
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
   * Emit a discrete gameplay event to all current subscribers.
   * Zero allocations on the hot path; isolates errors per subscriber.
   * @param {string} event
   * @param {*} payload
   */
  emit(event, payload) {
    if (typeof event !== 'string' || !event) return;

    if (this.debug) {
      console.debug(`[GameBus] ${event}`, payload);
    }

    const list = this._listeners.get(event);
    if (list && list.length > 0) {
      const depth = (this._emitting.get(event) || 0) + 1;
      this._emitting.set(event, depth);
      try {
        for (let i = 0; i < list.length; i++) {
          try {
            list[i](payload);
          } catch (err) {
            console.error(`[GameBus] Error in "${event}" listener:`, err);
          }
        }
      } finally {
        if (depth <= 1) this._emitting.delete(event);
        else this._emitting.set(event, depth - 1);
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
   * @returns {{ on: Function, once: Function, onAny: Function, dispose: Function }}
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
    let total = this._any.length;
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
    } else {
      this._listeners.clear();
      this._any = [];
    }
  }
}
