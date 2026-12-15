/**
 * Modular Feature / Plugin Registry for TAILSPIN expansions.
 *
 * Shared `ctx` shape:
 *  { bus, engine, expansions, scene, camera, world, splines, squirrel, tricks, sound, hud, juice }
 *
 * Supported expansion module hooks:
 *  - id                        Optional string identifier
 *  - priority                  Optional number (lower runs earlier; default 0)
 *  - init(ctx)                 Called once on registration
 *  - update(dt, ctx)           Called once per gameplay frame when enabled
 *  - onReset(ctx)              Called on fresh Score Attack / run resets
 *  - getGoals()                Optional -> Array<{ id, title, bonus, done, progressText }>
 *  - getCompassTargets()       Optional -> Array<{ id, icon, color, pos, chasing?, annoyed?, clampAtEdges? }>
 *  - getHeatInfo()             Optional -> { maxHeat, chaseActive, rivalName }
 *  - dispose(ctx)              Optional cleanup hook on unregister / teardown
 */
export class ExpansionManager {
  constructor(ctx) {
    this.ctx = ctx;
    this.ctx.expansions = this;

    this._entries = [];
    this._byId = new Map();
    this._nextAutoId = 0;

    // Pre-bucketed active hook arrays (rebuilt only on register/unregister/enable changes)
    this._updaters = [];
    this._goalProviders = [];
    this._compassProviders = [];
    this._heatProviders = [];
    this._iterScratch = [];

    // Reusable zero-GC aggregation caches
    this._goalsCache = [];
    this._compassCache = [];
    this._heatCache = { maxHeat: 0, chaseActive: false, rivalName: 'RIVAL' };

    // Rate-limit repeated runtime error logs per expansion
    this._loggedErrors = new Set();

    this._goalsDirty = true;
    this._goalRefreshTimer = 0;
    this._unsubGoalDone = null;
    this._unsubGoalsDirty = null;

    if (this.ctx.bus) {
      this._unsubGoalDone = this.ctx.bus.on('goal:completed', () => {
        this._goalsDirty = true;
        this.syncChecklistUI();
      });
      this._unsubGoalsDirty = this.ctx.bus.on('goals:dirty', () => {
        this._goalsDirty = true;
      });
    }
  }

  _reportError(id, hook, err) {
    const key = `${id}:${hook}`;
    if (!this._loggedErrors.has(key)) {
      this._loggedErrors.add(key);
      console.error(`[ExpansionManager] Error in "${id}.${hook}()":`, err);
    }
  }

  _rebuildBuckets() {
    this._updaters.length = 0;
    this._goalProviders.length = 0;
    this._compassProviders.length = 0;
    this._heatProviders.length = 0;

    const entries = this._entries;
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (!entry.enabled) continue;
      const mod = entry.module;
      if (typeof mod.update === 'function') this._updaters.push(entry);
      if (typeof mod.getGoals === 'function') this._goalProviders.push(entry);
      if (typeof mod.getCompassTargets === 'function') this._compassProviders.push(entry);
      if (typeof mod.getHeatInfo === 'function') this._heatProviders.push(entry);
    }
  }

  /**
   * Register and initialize an expansion module.
   * Supports `register('id', mod)` or `register(mod)` (using `mod.id`).
   * @param {string|Object} idOrModule
   * @param {Object} [maybeModule]
   * @returns {Object} The registered module
   */
  register(idOrModule, maybeModule) {
    let id;
    let module;

    if (typeof idOrModule === 'string') {
      id = idOrModule;
      module = maybeModule;
    } else {
      module = idOrModule;
      id = module && module.id ? String(module.id) : `expansion_${this._nextAutoId++}`;
    }

    if (!module) {
      throw new Error(`ExpansionManager.register("${id}") requires a module instance.`);
    }

    if (this._byId.has(id)) {
      this.unregister(id);
    }

    const priority = Number.isFinite(module.priority) ? module.priority : 0;
    const entry = {
      id,
      module,
      priority,
      order: this._nextAutoId++,
      enabled: true
    };

    this._entries.push(entry);
    // Keep stable priority ordering (lower priority runs earlier; ties preserve registration order)
    this._entries.sort((a, b) => (a.priority - b.priority) || (a.order - b.order));
    this._byId.set(id, entry);

    if (typeof module.init === 'function') {
      try {
        module.init(this.ctx);
      } catch (err) {
        this._reportError(id, 'init', err);
      }
    }

    this._rebuildBuckets();
    this._goalsDirty = true;
    this.syncChecklistUI();

    if (this.ctx.bus) {
      this.ctx.bus.emit('expansion:registered', { id, module });
    }
    return module;
  }

  /**
   * Unregister and dispose an expansion module by id.
   * @param {string} id
   */
  unregister(id) {
    const entry = this._byId.get(id);
    if (!entry) return;

    if (typeof entry.module.dispose === 'function') {
      try {
        entry.module.dispose(this.ctx);
      } catch (err) {
        this._reportError(id, 'dispose', err);
      }
    }

    this._byId.delete(id);
    const idx = this._entries.indexOf(entry);
    if (idx !== -1) this._entries.splice(idx, 1);

    // Clear rate-limited error keys for this expansion
    for (const key of this._loggedErrors) {
      if (key.startsWith(`${id}:`)) this._loggedErrors.delete(key);
    }

    this._rebuildBuckets();
    this._goalsDirty = true;
    this.syncChecklistUI();

    if (this.ctx.bus) {
      this.ctx.bus.emit('expansion:unregistered', { id });
    }
  }

  /**
   * Enable or pause an expansion at runtime without disposing its state.
   * @param {string} id
   * @param {boolean} enabled
   */
  setEnabled(id, enabled) {
    const entry = this._byId.get(id);
    if (!entry) return;
    const next = Boolean(enabled);
    if (entry.enabled === next) return;
    entry.enabled = next;
    this._rebuildBuckets();
    this._goalsDirty = true;
    this.syncChecklistUI();
  }

  isEnabled(id) {
    const entry = this._byId.get(id);
    return Boolean(entry && entry.enabled);
  }

  has(id) {
    return this._byId.has(id);
  }

  count() {
    return this._entries.length;
  }

  list() {
    return this._entries.map((e) => e.id);
  }

  /**
   * Retrieve a registered expansion by id.
   * @param {string} id
   * @returns {Object|null}
   */
  get(id) {
    const entry = this._byId.get(id);
    return entry ? entry.module : null;
  }

  /**
   * Tick all active expansions in priority/registration order (safe against mid-frame register/unregister).
   * @param {number} dt
   */
  update(dt) {
    const scratch = this._iterScratch;
    const updaters = this._updaters;
    const len = updaters.length;
    scratch.length = len;
    for (let i = 0; i < len; i++) scratch[i] = updaters[i];

    for (let i = 0; i < len; i++) {
      const entry = scratch[i];
      if (!entry.enabled || !this._byId.has(entry.id)) continue;
      try {
        entry.module.update(dt, this.ctx);
      } catch (err) {
        this._reportError(entry.id, 'update', err);
      }
    }
    scratch.length = 0;

    this._goalRefreshTimer += dt;
    if (this._goalsDirty || this._goalRefreshTimer >= 0.2) {
      this._goalRefreshTimer = 0;
      this._goalsDirty = false;
      this.syncChecklistUI();
    }
  }

  /**
   * Reset all registered expansions (e.g., when starting a fresh 2-Min Score Attack run).
   * @param {Object} [payload]
   */
  resetAll(payload = {}) {
    const snapshot = this._entries.slice();
    for (let i = 0; i < snapshot.length; i++) {
      const entry = snapshot[i];
      if (typeof entry.module.onReset === 'function') {
        try {
          entry.module.onReset(this.ctx);
        } catch (err) {
          this._reportError(entry.id, 'onReset', err);
        }
      }
    }

    if (this.ctx.bus) {
      this.ctx.bus.emit('run:reset', payload);
    }

    this._goalsDirty = true;
    this.syncChecklistUI();
  }

  /**
   * Unregister all active expansions while keeping ExpansionManager alive (ideal for park swaps).
   */
  clearAll() {
    for (let i = this._entries.length - 1; i >= 0; i--) {
      this.unregister(this._entries[i].id);
    }
  }

  /**
   * Aggregate Chaos Checklist goals from every enabled expansion implementing `getGoals()`.
   * @returns {Array<Object>}
   */
  getGoals() {
    this._goalsCache.length = 0;
    const providers = this._goalProviders;
    for (let i = 0; i < providers.length; i++) {
      const entry = providers[i];
      try {
        const list = entry.module.getGoals();
        if (list && list.length) {
          for (let j = 0; j < list.length; j++) {
            this._goalsCache.push(list[j]);
          }
        }
      } catch (err) {
        this._reportError(entry.id, 'getGoals', err);
      }
    }
    return this._goalsCache;
  }

  /**
   * Count completed goals across all enabled expansions.
   * @returns {number}
   */
  getCompletedGoalCount() {
    const goals = this.getGoals();
    let count = 0;
    for (let i = 0; i < goals.length; i++) {
      if (goals[i] && goals[i].done) count += 1;
    }
    return count;
  }

  /**
   * Push aggregated goals to the HUD Chaos Checklist.
   */
  syncChecklistUI() {
    if (this.ctx.hud && typeof this.ctx.hud.renderChecklist === 'function') {
      this.ctx.hud.renderChecklist(this.getGoals());
    }
  }

  /**
   * Aggregate compass markers from every enabled expansion implementing `getCompassTargets()`.
   * @returns {Array<Object>}
   */
  getCompassTargets() {
    this._compassCache.length = 0;
    const providers = this._compassProviders;
    for (let i = 0; i < providers.length; i++) {
      const entry = providers[i];
      try {
        const list = entry.module.getCompassTargets();
        if (list && list.length) {
          for (let j = 0; j < list.length; j++) {
            this._compassCache.push(list[j]);
          }
        }
      } catch (err) {
        this._reportError(entry.id, 'getCompassTargets', err);
      }
    }
    return this._compassCache;
  }

  /**
   * Aggregate highest drama / pettiness heat info across enabled expansions (zero-GC).
   * @returns {{ maxHeat: number, chaseActive: boolean, rivalName: string }}
   */
  getHeatInfo() {
    const best = this._heatCache;
    best.maxHeat = 0;
    best.chaseActive = false;
    best.rivalName = 'RIVAL';

    const providers = this._heatProviders;
    for (let i = 0; i < providers.length; i++) {
      const entry = providers[i];
      try {
        const info = entry.module.getHeatInfo();
        if (!info) continue;
        if (info.chaseActive) best.chaseActive = true;
        if (info.maxHeat > best.maxHeat) {
          best.maxHeat = info.maxHeat;
          best.rivalName = info.rivalName || best.rivalName;
        }
      } catch (err) {
        this._reportError(entry.id, 'getHeatInfo', err);
      }
    }

    return best;
  }

  /**
   * Dispose all registered expansions and clean up internal bus listeners.
   */
  disposeAll() {
    for (let i = this._entries.length - 1; i >= 0; i--) {
      const entry = this._entries[i];
      if (typeof entry.module.dispose === 'function') {
        try {
          entry.module.dispose(this.ctx);
        } catch (err) {
          this._reportError(entry.id, 'dispose', err);
        }
      }
    }
    this._entries.length = 0;
    this._byId.clear();
    this._rebuildBuckets();
    this._loggedErrors.clear();

    if (this._unsubGoalDone) {
      this._unsubGoalDone();
      this._unsubGoalDone = null;
    }
    if (this._unsubGoalsDirty) {
      this._unsubGoalsDirty();
      this._unsubGoalsDirty = null;
    }
  }
}
