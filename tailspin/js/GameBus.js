/**
 * Lightweight Pub/Sub Event Bus for discrete TAILSPIN gameplay events.
 * Keep 60 FPS kinematic loops direct; use GameBus for cross-system triggers:
 *  - player:scream        { position, radius, isKaiju }
 *  - player:airTrick      { type, position }
 *  - player:landed        { position, impactVy }
 *  - player:launchRagdoll { dir, horizontalSpeed, upSpeed, reason }
 *  - grind:start          { spline, point }
 *  - grind:loopProgress   { spline, deltaT }
 *  - prop:smashed         { id, category, label, points, position }
 *  - chaos:blast          { origin, radius, power, upPower, filter, awardBonus }
 *  - combo:ended          {}
 *  - combo:banked         { payout, totalScore }
 *  - combo:bailed         { reason }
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
  }

  /**
   * Subscribe to an event. Returns an unsubscribe function.
   * @param {string} event
   * @param {Function} fn
   * @returns {Function}
   */
  on(event, fn) {
    if (typeof fn !== 'function') return () => {};
    let set = this._listeners.get(event);
    if (!set) {
      set = new Set();
      this._listeners.set(event, set);
    }
    set.add(fn);
    return () => this.off(event, fn);
  }

  /**
   * Subscribe to an event for a single firing only. Returns an unsubscribe function.
   * @param {string} event
   * @param {Function} fn
   * @returns {Function}
   */
  once(event, fn) {
    if (typeof fn !== 'function') return () => {};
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
    const set = this._listeners.get(event);
    if (!set) return;

    if (set.delete(fn)) {
      if (set.size === 0) this._listeners.delete(event);
      return;
    }

    for (const candidate of set) {
      if (candidate._original === fn) {
        set.delete(candidate);
        break;
      }
    }

    if (set.size === 0) this._listeners.delete(event);
  }

  /**
   * Emit a discrete gameplay event to all current subscribers.
   * @param {string} event
   * @param {*} payload
   */
  emit(event, payload) {
    const set = this._listeners.get(event);
    if (!set || set.size === 0) return;

    // Snapshot listeners so handlers may safely subscribe/unsubscribe during emit
    const snapshot = Array.from(set);
    for (let i = 0; i < snapshot.length; i++) {
      snapshot[i](payload);
    }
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
    }
  }
}
