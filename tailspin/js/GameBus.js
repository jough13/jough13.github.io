/**
 * Lightweight, zero-allocation Pub/Sub Event Bus for discrete TAILSPIN gameplay events.
 * Keep 60 FPS kinematic loops direct; use GameBus for cross-system triggers:
 *  - player:scream          { position, radius, isKaiju }
 *  - player:airTrick        { type, position }
 *  - player:landed          { position, impactVy }
 *  - player:ragdoll         { intentional, position }
 *  - player:launchRagdoll   { dir, horizontalSpeed, upSpeed, reason }
 *  - player:waterSplash     { type, intensity, position }
 *  - grind:start            { spline, point }
 *  - grind:loopProgress     { spline, deltaT }
 *  - prop:smashed           { id, category, label, points, position }
 *  - chaos:blast            { origin, radius, power, upPower, filter, awardBonus }
 *  - combo:ended            {}
 *  - combo:banked           { payout, rank, totalScore, uniqueTricks }
 *  - combo:bailed           { reason }
 *  - combo:trickAdded       { name, points, multiplier, stale, uniqueCount }
 *  - special:activated      {}
 *  - special:ended          {}
 *  - trick:insuranceFraud   { targetType, bonus }
 *  - drama:chaseStart       { rivalId, name }
 *  - drama:chaseEnd         { rivalId }
 *  - drama:deflect          { count }
 *  - score:changed          { totalScore }
 *  - acorn:collected        { count, collected, total, position }
 *  - goal:completed         { id, title, bonus }
 *  - goals:dirty            {}
 *  - wardrobe:changed       { equipped, mutators }
 *  - park:switched          { parkId, isChristmas }
 *  - mood:changed           { index, mood }
 *  - photoMode:changed      { active }
 *  - menu:opened            { tab }
 *  - menu:closed            {}
 *  - expansion:registered   { id, module }
 *  - expansion:unregistered { id }
 *  - run:started            { mode, parkId }
 *  - run:finished           { score, highScore, isNewRecord, parkId }
 *  - run:reset              { mode }
 */
const MAX_EMIT_DEPTH = 12;
const MAX_FLUSH_PASSES = 8;

export class GameBus {
  constructor() {
    this._listeners = new Map();
    this._emitting = new Map();
    this._muted = new Set();
    this._any = [];
    this._anyEmitting = 0;
    this._prefixes = [];
    this._prefixEmitting = 0;
    this._nextOrder = 0;

    // Truly zero-allocation double-buffered parallel deferred queues
    this._defEvents = [];
    this._defPayloads = [];
    this._defEventsSwap = [];
    this._defPayloadsSwap = [];
    this._flushing = false;

    // Rate-limiting timestamps for emitThrottled()
    this._lastThrottleEmit = new Map();

    // Active waitFor() entries ({ event, cancel }) to prevent dangling timers/promises on clear()
    this._pendingWaits = new Set();

    // Optional error handler hook
    this._errorHandler = null;

    // Optional DevTools history ring buffer & emit counter
    this.debug = false;
    this._maxHistory = 0;
    this._history = [];
    this._historyHead = 0;
    this._historyCount = 0;

    this._statsEnabled = false;
    this._stats = new Map();
  }

  setErrorHandler(fn) {
    this._errorHandler = typeof fn === 'function' ? fn : null;
  }

  _handleError(contextLabel, err) {
    if (this._errorHandler) {
      try {
        this._errorHandler(contextLabel, err);
        return;
      } catch {
        // Fallback to console.error below
      }
    }
    console.error(`[GameBus] Error in ${contextLabel}:`, err);
  }

  _ensureWritable(event) {
    let list = this._listeners.get(event);
    if (!list) return null;
    if (this._emitting.size > 0 && (this._emitting.get(event) || 0) > 0) {
      list = list.slice();
      this._listeners.set(event, list);
    }
    return list;
  }

  _addListener(event, fn, original, priority = 0) {
    let list = this._ensureWritable(event);
    if (!list) {
      list = [];
      this._listeners.set(event, list);
    }

    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (item.fn === fn || item.original === original) {
        return () => this.off(event, original);
      }
    }

    const prio = Number.isFinite(priority) ? priority : 0;
    const entry = { fn, original, priority: prio, order: this._nextOrder++ };

    // Fast path: O(1) append when priority is <= the current tail (default priority 0)
    const len = list.length;
    if (len === 0 || list[len - 1].priority >= prio) {
      list.push(entry);
    } else {
      // Insert in descending priority order; ties preserve registration order
      let idx = len;
      while (idx > 0 && list[idx - 1].priority < prio) {
        idx -= 1;
      }
      list.splice(idx, 0, entry);
    }

    return () => this.off(event, original);
  }

  _onceInternal(event, fn, opts, onFired = null) {
    if (typeof event !== 'string' || !event || typeof fn !== 'function') {
      return () => {};
    }

    const prio = opts && Number.isFinite(opts.priority) ? opts.priority : 0;
    const wrapper = (payload) => {
      this.off(event, wrapper);
      if (onFired) onFired();
      fn(payload);
    };
    return this._addListener(event, wrapper, fn, prio);
  }

  /**
   * Subscribe to an event. Returns an unsubscribe function.
   * Higher `opts.priority` executes earlier (default 0).
   * @param {string} event
   * @param {Function} fn
   * @param {{ priority?: number }} [opts]
   * @returns {Function}
   */
  on(event, fn, opts) {
    if (typeof event !== 'string' || !event || typeof fn !== 'function') {
      return () => {};
    }
    const prio = opts && Number.isFinite(opts.priority) ? opts.priority : 0;
    return this._addListener(event, fn, fn, prio);
  }

  /**
   * Subscribe to an event for a single firing only. Returns an unsubscribe function.
   * @param {string} event
   * @param {Function} fn
   * @param {{ priority?: number }} [opts]
   * @returns {Function}
   */
  once(event, fn, opts) {
    return this._onceInternal(event, fn, opts, null);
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
      const item = list[i];
      if (item.fn === fn || item.original === fn) {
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
   * Temporarily suppress an event channel without removing its subscribers.
   * @param {string} event
   */
  mute(event) {
    if (typeof event === 'string' && event) this._muted.add(event);
  }

  /**
   * Re-enable a muted event channel.
   * @param {string} event
   */
  unmute(event) {
    this._muted.delete(event);
  }

  /**
   * Check whether an event channel is currently muted.
   * @param {string} event
   * @returns {boolean}
   */
  isMuted(event) {
    return this._muted.has(event);
  }

  /**
   * Fast check for whether any direct, prefix, or wildcard listener will receive `event`.
   * Useful for skipping payload allocations when nothing is subscribed.
   * @param {string} event
   * @returns {boolean}
   */
  hasListeners(event) {
    if (typeof event !== 'string' || !event) return false;
    if (this._muted.size > 0 && this._muted.has(event)) return false;
    const list = this._listeners.get(event);
    if (list && list.length > 0) return true;
    if (this._any.length > 0) return true;
    for (let i = 0; i < this._prefixes.length; i++) {
      if (event.startsWith(this._prefixes[i].prefix)) return true;
    }
    return false;
  }

  /**
   * Emit only if at least one listener will receive `event`, evaluating `payloadFactory` lazily.
   * @param {string} event
   * @param {Function} payloadFactory
   * @returns {boolean}
   */
  emitIfListened(event, payloadFactory) {
    if (!this.hasListeners(event)) return false;
    const payload = typeof payloadFactory === 'function' ? payloadFactory() : payloadFactory;
    this.emit(event, payload);
    return true;
  }

  /**
   * Promise helper that resolves on the next matching firing of `event`.
   * Accepts either `timeoutMs` (number) or `{ timeoutMs, filter, signal }`.
   * Rejects cleanly on invalid event, timeout, AbortSignal abort, or `clear()` teardown.
   * @param {string} event
   * @param {number|{ timeoutMs?: number, filter?: Function, signal?: AbortSignal }} [timeoutOrOpts=0]
   * @returns {Promise<*>}
   */
  waitFor(event, timeoutOrOpts = 0) {
    if (typeof event !== 'string' || !event) {
      const err = new Error('[GameBus] waitFor() requires a non-empty event string');
      err.code = 'BUS_INVALID_EVENT';
      return Promise.reject(err);
    }

    const isObj = timeoutOrOpts && typeof timeoutOrOpts === 'object';
    const timeoutMs = isObj ? (Number(timeoutOrOpts.timeoutMs) || 0) : (Number(timeoutOrOpts) || 0);
    const filter = isObj && typeof timeoutOrOpts.filter === 'function' ? timeoutOrOpts.filter : null;
    const signal = isObj && timeoutOrOpts.signal ? timeoutOrOpts.signal : null;

    return new Promise((resolve, reject) => {
      if (signal && signal.aborted) {
        const err = new Error(`[GameBus] Aborted waiting for "${event}"`);
        err.code = 'BUS_ABORTED';
        reject(err);
        return;
      }

      let timerId = 0;
      let settled = false;
      let unsub = () => {};

      const cleanup = () => {
        if (timerId) {
          clearTimeout(timerId);
          timerId = 0;
        }
        if (signal && onAbort) {
          signal.removeEventListener('abort', onAbort);
        }
        unsub();
        this._pendingWaits.delete(waitEntry);
      };

      const cancel = (reason = null) => {
        if (settled) return;
        settled = true;
        cleanup();
        const err = reason instanceof Error
          ? reason
          : new Error(reason || `[GameBus] Cancelled waiting for "${event}"`);
        if (!err.code) err.code = 'BUS_CLEARED';
        reject(err);
      };

      const onAbort = () => {
        const err = new Error(`[GameBus] Aborted waiting for "${event}"`);
        err.code = 'BUS_ABORTED';
        cancel(err);
      };

      const waitEntry = { event, cancel };

      unsub = this.on(event, (payload) => {
        if (settled) return;
        if (filter) {
          try {
            if (!filter(payload)) return;
          } catch (err) {
            settled = true;
            cleanup();
            reject(err);
            return;
          }
        }
        settled = true;
        cleanup();
        resolve(payload);
      });

      this._pendingWaits.add(waitEntry);

      if (signal) {
        signal.addEventListener('abort', onAbort, { once: true });
      }

      if (timeoutMs > 0) {
        timerId = setTimeout(() => {
          const err = new Error(`[GameBus] Timed out waiting for "${event}" after ${timeoutMs}ms`);
          err.code = 'BUS_TIMEOUT';
          cancel(err);
        }, timeoutMs);
      }
    });
  }

  /**
   * Queue an event to be dispatched when `flush()` is called (zero-allocation).
   * @param {string} event
   * @param {*} payload
   */
  defer(event, payload) {
    if (typeof event !== 'string' || !event) return;
    this._defEvents.push(event);
    this._defPayloads.push(payload);
  }

  /**
   * Number of deferred events currently queued for the next `flush()`.
   * @returns {number}
   */
  pendingDeferredCount() {
    return this._defEvents.length;
  }

  /**
   * Dispatch all queued deferred events in FIFO order (zero-alloc buffer swap + cascade cap).
   */
  flush() {
    if (this._flushing || this._defEvents.length === 0) return;
    this._flushing = true;
    try {
      let passes = 0;
      while (this._defEvents.length > 0) {
        if (passes >= MAX_FLUSH_PASSES) {
          console.warn(`[GameBus] Max flush passes (${MAX_FLUSH_PASSES}) reached. Dropping ${this._defEvents.length} deferred events.`);
          this._defEvents.length = 0;
          this._defPayloads.length = 0;
          break;
        }
        passes += 1;

        const evBatch = this._defEvents;
        const plBatch = this._defPayloads;

        this._defEvents = this._defEventsSwap;
        this._defPayloads = this._defPayloadsSwap;
        this._defEvents.length = 0;
        this._defPayloads.length = 0;

        this._defEventsSwap = evBatch;
        this._defPayloadsSwap = plBatch;

        for (let i = 0; i < evBatch.length; i++) {
          this.emit(evBatch[i], plBatch[i]);
        }
        evBatch.length = 0;
        plBatch.length = 0;
      }
    } finally {
      this._flushing = false;
    }
  }

  /**
   * Emit an event at most once per `minIntervalMs` milliseconds.
   * @param {string} event
   * @param {*} payload
   * @param {number} [minIntervalMs=100]
   * @returns {boolean} True if emitted
   */
  emitThrottled(event, payload, minIntervalMs = 100) {
    if (typeof event !== 'string' || !event) return false;
    if (this._muted.size > 0 && this._muted.has(event)) return false;

    const interval = Number.isFinite(minIntervalMs) ? Math.max(0, minIntervalMs) : 100;
    const now = performance.now();
    const prev = this._lastThrottleEmit.get(event) ?? -Infinity;
    if (now - prev < interval) return false;
    this._lastThrottleEmit.set(event, now);
    this.emit(event, payload);
    return true;
  }

  /**
   * Enable (or disable with 0) an O(1) circular event history ring buffer for DevTools debugging.
   * @param {number} [maxEntries=50]
   */
  enableHistory(maxEntries = 50) {
    this._maxHistory = Math.max(0, Math.floor(Number(maxEntries) || 0));
    this._history = this._maxHistory > 0 ? new Array(this._maxHistory) : [];
    this._historyHead = 0;
    this._historyCount = 0;
  }

  getHistory() {
    if (this._historyCount === 0 || this._maxHistory === 0) return [];
    const out = new Array(this._historyCount);
    const start = (this._historyHead - this._historyCount + this._maxHistory) % this._maxHistory;
    for (let i = 0; i < this._historyCount; i++) {
      out[i] = this._history[(start + i) % this._maxHistory];
    }
    return out;
  }

  clearHistory() {
    this._historyHead = 0;
    this._historyCount = 0;
    if (this._maxHistory > 0) this._history.fill(undefined);
  }

  enableStats(enabled = true) {
    this._statsEnabled = Boolean(enabled);
    if (!this._statsEnabled) this._stats.clear();
  }

  getStats() {
    const obj = {};
    for (const [k, v] of this._stats.entries()) obj[k] = v;
    return obj;
  }

  /**
   * Emit a discrete gameplay event to all current subscribers.
   * Zero allocations on the hot path; isolates errors & guards against infinite recursion
   * across direct, prefix, and wildcard listeners.
   * @param {string} event
   * @param {*} payload
   */
  emit(event, payload) {
    if (typeof event !== 'string' || !event) return;
    if (this._muted.size > 0 && this._muted.has(event)) return;

    const list = this._listeners.get(event);
    const hasDirect = Boolean(list && list.length > 0);
    const prefixes = this._prefixes;
    const hasPrefixes = prefixes.length > 0;
    const anyList = this._any;
    const hasAny = anyList.length > 0;

    // Fast path: skip depth tracking completely when no listeners or diagnostics are active
    if (!hasDirect && !hasPrefixes && !hasAny && !this.debug && !this._statsEnabled && this._maxHistory === 0) {
      return;
    }

    const currentDepth = this._emitting.size > 0 ? (this._emitting.get(event) || 0) : 0;
    if (currentDepth >= MAX_EMIT_DEPTH) {
      console.warn(`[GameBus] Max recursion depth (${MAX_EMIT_DEPTH}) reached for "${event}". Skipping emit.`);
      return;
    }

    if (this.debug) {
      console.debug(`[GameBus] ${event}`, payload);
    }

    if (this._statsEnabled) {
      this._stats.set(event, (this._stats.get(event) || 0) + 1);
    }

    if (this._maxHistory > 0) {
      this._history[this._historyHead] = { time: performance.now(), event, payload };
      this._historyHead = (this._historyHead + 1) % this._maxHistory;
      if (this._historyCount < this._maxHistory) this._historyCount += 1;
    }

    if (!hasDirect && !hasPrefixes && !hasAny) return;

    this._emitting.set(event, currentDepth + 1);
    try {
      if (hasDirect) {
        for (let i = 0; i < list.length; i++) {
          try {
            list[i].fn(payload);
          } catch (err) {
            this._handleError(`"${event}" listener`, err);
          }
        }
      }

      if (hasPrefixes) {
        this._prefixEmitting += 1;
        try {
          for (let i = 0; i < prefixes.length; i++) {
            const entry = prefixes[i];
            if (event.startsWith(entry.prefix)) {
              try {
                entry.fn(event, payload);
              } catch (err) {
                this._handleError(`prefix("${entry.prefix}") listener for "${event}"`, err);
              }
            }
          }
        } finally {
          this._prefixEmitting -= 1;
        }
      }

      if (hasAny) {
        this._anyEmitting += 1;
        try {
          for (let i = 0; i < anyList.length; i++) {
            try {
              anyList[i](event, payload);
            } catch (err) {
              this._handleError(`wildcard listener for "${event}"`, err);
            }
          }
        } finally {
          this._anyEmitting -= 1;
        }
      }
    } finally {
      if (this._emitting.has(event)) {
        if (currentDepth === 0) this._emitting.delete(event);
        else this._emitting.set(event, currentDepth);
      }
    }
  }

  /**
   * Create a scoped subscription helper that tracks listeners & waitFor calls for one-call cleanup.
   * @returns {{ on: Function, once: Function, onPrefix: Function, onAny: Function, waitFor: Function, dispose: Function }}
   */
  createScope() {
    const unsubs = new Set();
    const controllers = new Set();
    let disposed = false;

    const track = (u) => {
      unsubs.add(u);
      return () => {
        unsubs.delete(u);
        u();
      };
    };

    return {
      on: (event, fn, opts) => {
        if (disposed) return () => {};
        return track(this.on(event, fn, opts));
      },
      once: (event, fn, opts) => {
        if (disposed) return () => {};
        let u = () => {};
        u = this._onceInternal(event, fn, opts, () => unsubs.delete(u));
        return track(u);
      },
      onPrefix: (prefix, fn) => {
        if (disposed) return () => {};
        return track(this.onPrefix(prefix, fn));
      },
      onAny: (fn) => {
        if (disposed) return () => {};
        return track(this.onAny(fn));
      },
      waitFor: (event, timeoutOrOpts = 0) => {
        if (disposed) {
          const err = new Error(`[GameBus] Scope already disposed while waiting for "${event}"`);
          err.code = 'BUS_ABORTED';
          return Promise.reject(err);
        }

        const baseOpts = timeoutOrOpts && typeof timeoutOrOpts === 'object'
          ? { ...timeoutOrOpts }
          : { timeoutMs: Number(timeoutOrOpts) || 0 };

        const extSignal = baseOpts.signal || null;
        const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
        let onExtAbort = null;

        if (ctrl) {
          controllers.add(ctrl);
          if (extSignal) {
            if (extSignal.aborted) {
              ctrl.abort();
            } else {
              onExtAbort = () => ctrl.abort();
              extSignal.addEventListener('abort', onExtAbort, { once: true });
            }
          }
          baseOpts.signal = ctrl.signal;
        }

        const cleanupWait = () => {
          if (ctrl) controllers.delete(ctrl);
          if (extSignal && onExtAbort) {
            extSignal.removeEventListener('abort', onExtAbort);
          }
        };

        const p = this.waitFor(event, baseOpts);
        p.then(cleanupWait, cleanupWait);
        return p;
      },
      dispose: () => {
        disposed = true;
        for (const u of unsubs) u();
        unsubs.clear();
        for (const ctrl of controllers) ctrl.abort();
        controllers.clear();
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
      for (const entry of Array.from(this._pendingWaits)) {
        if (entry.event === event) entry.cancel();
      }
      this._listeners.delete(event);
      this._emitting.delete(event);
      this._muted.delete(event);
      this._lastThrottleEmit.delete(event);
      if (this._defEvents.length > 0) {
        for (let i = this._defEvents.length - 1; i >= 0; i--) {
          if (this._defEvents[i] === event) {
            this._defEvents.splice(i, 1);
            this._defPayloads.splice(i, 1);
          }
        }
      }
    } else {
      for (const entry of Array.from(this._pendingWaits)) entry.cancel();
      this._pendingWaits.clear();
      this._listeners.clear();
      this._emitting.clear();
      this._muted.clear();
      this._lastThrottleEmit.clear();
      this._defEvents.length = 0;
      this._defPayloads.length = 0;
      this._defEventsSwap.length = 0;
      this._defPayloadsSwap.length = 0;
      this._prefixes = [];
      this._any = [];
      this._stats.clear();
      this.clearHistory();
    }
  }

  dispose() {
    this.clear();
  }
}
