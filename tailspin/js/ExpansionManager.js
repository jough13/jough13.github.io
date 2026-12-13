/**
 * Modular Feature / Plugin Registry for TAILSPIN expansions.
 *
 * Shared `ctx` shape:
 *  { bus, engine, expansions, scene, camera, world, splines, squirrel, tricks, sound, hud, juice }
 *
 * Supported expansion module hooks:
 *  - init(ctx)                 Called once on registration
 *  - update(dt, ctx)           Called once per gameplay frame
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
    this._goalsCache = [];
    this._compassCache = [];

    this._goalsDirty = true;
    this._goalRefreshTimer = 0;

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
      id = module && module.id ? module.id : `expansion_${this._entries.length}`;
    }

    if (!module) {
      throw new Error(`ExpansionManager.register("${id}") requires a module instance.`);
    }

    if (this._byId.has(id)) {
      this.unregister(id);
    }

    const entry = { id, module };
    this._entries.push(entry);
    this._byId.set(id, entry);

    if (typeof module.init === 'function') {
      module.init(this.ctx);
    }

    this._goalsDirty = true;
    this.syncChecklistUI();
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
      entry.module.dispose(this.ctx);
    }

    this._byId.delete(id);
    const idx = this._entries.indexOf(entry);
    if (idx !== -1) this._entries.splice(idx, 1);

    this._goalsDirty = true;
    this.syncChecklistUI();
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
   * Tick all registered expansions in registration order.
   * @param {number} dt
   */
  update(dt) {
    const entries = this._entries;
    for (let i = 0; i < entries.length; i++) {
      const mod = entries[i].module;
      if (typeof mod.update === 'function') {
        mod.update(dt, this.ctx);
      }
    }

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
    const entries = this._entries;
    for (let i = 0; i < entries.length; i++) {
      const mod = entries[i].module;
      if (typeof mod.onReset === 'function') {
        mod.onReset(this.ctx);
      }
    }

    if (this.ctx.bus) {
      this.ctx.bus.emit('run:reset', payload);
    }

    this._goalsDirty = true;
    this.syncChecklistUI();
  }

  /**
   * Aggregate Chaos Checklist goals from every expansion implementing `getGoals()`.
   * @returns {Array<Object>}
   */
  getGoals() {
    this._goalsCache.length = 0;
    const entries = this._entries;
    for (let i = 0; i < entries.length; i++) {
      const mod = entries[i].module;
      if (typeof mod.getGoals === 'function') {
        const list = mod.getGoals();
        if (list && list.length) {
          for (let j = 0; j < list.length; j++) {
            this._goalsCache.push(list[j]);
          }
        }
      }
    }
    return this._goalsCache;
  }

  /**
   * Count completed goals across all registered expansions.
   * @returns {number}
   */
  getCompletedGoalCount() {
    const goals = this.getGoals();
    let count = 0;
    for (let i = 0; i < goals.length; i++) {
      if (goals[i].done) count += 1;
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
   * Aggregate compass markers from every expansion implementing `getCompassTargets()`.
   * @returns {Array<Object>}
   */
  getCompassTargets() {
    this._compassCache.length = 0;
    const entries = this._entries;
    for (let i = 0; i < entries.length; i++) {
      const mod = entries[i].module;
      if (typeof mod.getCompassTargets === 'function') {
        const list = mod.getCompassTargets();
        if (list && list.length) {
          for (let j = 0; j < list.length; j++) {
            this._compassCache.push(list[j]);
          }
        }
      }
    }
    return this._compassCache;
  }

  /**
   * Aggregate highest drama / pettiness heat info across expansions.
   * @returns {{ maxHeat: number, chaseActive: boolean, rivalName: string }}
   */
  getHeatInfo() {
    let best = { maxHeat: 0, chaseActive: false, rivalName: 'RIVAL' };
    const entries = this._entries;

    for (let i = 0; i < entries.length; i++) {
      const mod = entries[i].module;
      if (typeof mod.getHeatInfo === 'function') {
        const info = mod.getHeatInfo();
        if (!info) continue;
        if (info.chaseActive) best.chaseActive = true;
        if (info.maxHeat > best.maxHeat) {
          best.maxHeat = info.maxHeat;
          best.rivalName = info.rivalName || best.rivalName;
        }
      }
    }

    return best;
  }

  /**
   * Dispose all registered expansions and clean up internal bus listeners.
   */
  disposeAll() {
    for (let i = this._entries.length - 1; i >= 0; i--) {
      const mod = this._entries[i].module;
      if (typeof mod.dispose === 'function') {
        mod.dispose(this.ctx);
      }
    }
    this._entries.length = 0;
    this._byId.clear();

    if (this._unsubGoalDone) this._unsubGoalDone();
    if (this._unsubGoalsDirty) this._unsubGoalsDirty();
  }
}
