/* ============================================================================
   THREADS — ENGINE / CORE GAME ENGINE
   Zero lore. Manages state, calendar & time steps, storylet resolution,
   delayed consequence queue, companion bonds, echoes, and Save/Load.
   ============================================================================ */

(function (global) {
  "use strict";

  const ThreadsCore = (global.ThreadsCore = global.ThreadsCore || {});
  const { clamp, pickRandom } = ThreadsCore.utils;

  const SAVE_KEY = "threads_save_v1";

  class GameEngine {
    constructor() {
      this.bus = new ThreadsCore.GameBus();
      this.expansions = new ThreadsCore.ExpansionManager(this.bus, this);
      this.state = null;
      this.activeStorylet = null;
      this.activeChoices = [];
      this._resolvingChoice = false;
    }

    /* ------------------------------------------------------------------------
       CHARACTER INITIALIZATION
       ------------------------------------------------------------------------ */
    createCharacter(params) {
      const realm =
        this.expansions.findInRegistry("realms", params.realmId) ||
        this.expansions.getRegistry("realms")[0];
      const lineage =
        this.expansions.findInRegistry("lineages", params.lineageId) ||
        this.expansions.getRegistry("lineages")[0];
      const upbringing =
        this.expansions.findInRegistry("upbringings", params.upbringingId) ||
        this.expansions.getRegistry("upbringings")[0];
      const spark =
        this.expansions.findInRegistry("sparks", params.sparkId) ||
        this.expansions.getRegistry("sparks")[0];
      const omen =
        this.expansions.findInRegistry("omens", params.omenId) ||
        this.expansions.getRegistry("omens")[0];

      const startAge = lineage?.startAge || 11;

      this.state = {
        alive: true,
        turn: 0,
        name: (params.name || "").trim() || this.generateRandomName(),
        age: startAge,
        calendar: { year: 814, month: 3, day: 14 },
        realmId: realm?.id || "unknown",
        lineageId: lineage?.id || "unknown",
        upbringingId: upbringing?.id || "unknown",
        sparkId: spark?.id || "unknown",
        omenId: omen?.id || "unknown",
        stats: {
          health: 100,
          wealth: 25,
          renown: 0,
          might: 15,
          lore: 15,
          guile: 15,
          grit: 15,
          conviction: 0, // -100 Ruthless <-> +100 Merciful
          affinity: 0    // -100 Dark     <-> +100 Bright
        },
        flags: {},
        scars: [],
        echoes: [],
        relationships: {},
        seenStorylets: {},
        queuedStorylets: [], // [{ id, dueTurn }] for guaranteed delayed fallout
        custom: {},          // expansion-owned persistent state buckets
        thread: [],
        pendingDeltas: []
      };

      const applyBonuses = (bonusObj) => {
        if (!bonusObj) return;
        for (const [k, v] of Object.entries(bonusObj)) {
          if (k in this.state.stats) {
            this.state.stats[k] = this._clampStat(k, this.state.stats[k] + v);
          }
        }
      };

      applyBonuses(realm?.bonuses);
      applyBonuses(lineage?.bonuses);
      applyBonuses(upbringing?.bonuses);
      applyBonuses(spark?.bonuses);
      applyBonuses(omen?.bonuses);

      this.activeStorylet = null;
      this.activeChoices = [];

      const introText = this.bus.applyFilters(
        "filter:openingText",
        `Born ${lineage?.name || "unnamed"}, ${(upbringing?.name || "common").toLowerCase()} in ${realm?.name || "the borderlands"}, with a knack for ${(spark?.name || "survival").toLowerCase()}. Folks still mention you were ${(omen?.name || "marked").toLowerCase()}. At age ${startAge}, you already know how fast a quiet street turns ugly.`,
        { state: this.state, realm, lineage, upbringing, spark, omen }
      );

      this.pushThread({
        title: "First Knot",
        text: introText,
        milestone: true
      });

      this.bus.emit("character:created", {
        state: this.state,
        summary: `${this.state.name} (${lineage?.name || "Unknown"}) in ${realm?.name || "Unknown"}`
      });

      this.presentNextStorylet();
    }

    /* ------------------------------------------------------------------------
       STATE MUTATION HELPERS (USED BY STORYLETS & EXPANSIONS)
       ------------------------------------------------------------------------ */
    _clampStat(stat, val) {
      if (stat === "renown" || stat === "conviction" || stat === "affinity") {
        return clamp(Math.round(val), -100, 100);
      }
      return clamp(Math.round(val), 0, 100);
    }

    _prettyStatName(stat) {
      const map = {
        health: "Health",
        wealth: "Coin",
        renown: "Standing",
        might: "Might",
        lore: "Lore",
        guile: "Guile",
        grit: "Grit",
        conviction: "Mercy",
        affinity: "Light"
      };
      return map[stat] || stat;
    }

    modifyStat(stat, rawDelta, source = "storylet") {
      if (!this.state || !(stat in this.state.stats)) return 0;

      const delta = this.bus.applyFilters("filter:statDelta", rawDelta, {
        stat,
        state: this.state,
        source
      });

      const before = this.state.stats[stat];
      const after = this._clampStat(stat, before + delta);
      this.state.stats[stat] = after;

      if (delta !== 0) {
        this.state.pendingDeltas.push({
          type: delta > 0 ? "pos" : "neg",
          label: `${delta > 0 ? "+" : ""}${delta} ${this._prettyStatName(stat)}`
        });
        this.bus.emit("stat:changed", {
          stat,
          before,
          after,
          delta,
          summary: `${stat} ${delta > 0 ? "+" : ""}${delta} (${after})`
        });
      }

      if (stat === "health" && after <= 0 && this.state.alive && !this._resolvingChoice) {
        this.killCharacter("Your knees buckle and don't come back up. Whatever was left to settle dies with you.");
      }
      return delta;
    }

    setFlag(key, value = true) {
      if (!this.state) return;
      this.state.flags[key] = value;
    }

    hasFlag(key) {
      return Boolean(this.state && this.state.flags[key]);
    }

    // Gives any expansion a clean persistent state bucket that auto-saves
    getPackData(packId, defaults = {}) {
      if (!this.state) return defaults;
      if (!this.state.custom[packId]) {
        this.state.custom[packId] = { ...defaults };
      }
      return this.state.custom[packId];
    }

    addTrait(scarName) {
      if (!this.state || !scarName || this.state.scars.includes(scarName)) return;
      this.state.scars.push(scarName);
      this.state.pendingDeltas.push({ type: "echo", label: `Mark: ${scarName}` });
    }

    removeTrait(scarName) {
      if (!this.state) return;
      this.state.scars = this.state.scars.filter((s) => s !== scarName);
    }

    changeRealm(realmId, reasonText = "") {
      if (!this.state) return;
      const realm = this.expansions.findInRegistry("realms", realmId);
      if (!realm || this.state.realmId === realmId) return;
      const from = this.state.realmId;
      this.state.realmId = realmId;
      this.state.pendingDeltas.push({ type: "echo", label: `Crossed into ${realm.name}` });
      this.bus.emit("region:changed", {
        from,
        to: realmId,
        realm,
        reasonText,
        summary: `Entered ${realm.name}`
      });
    }

    // Walking Dead–style companion bond & memory tracker
    updateBond(id, { name, role, trustDelta = 0, status, memory, toast } = {}) {
      if (!this.state) return;
      if (!this.state.relationships[id]) {
        const castDef = this.expansions.findInRegistry("cast", id);
        this.state.relationships[id] = {
          id,
          name: name || castDef?.name || id,
          role: role || castDef?.role || "Acquaintance",
          trust: castDef?.baseTrust || 0,
          status: "alive",
          memories: []
        };
      }
      const bond = this.state.relationships[id];
      if (name) bond.name = name;
      if (role) bond.role = role;
      if (status) bond.status = status;
      if (trustDelta) {
        bond.trust = clamp(bond.trust + trustDelta, -100, 100);
        this.state.pendingDeltas.push({
          type: trustDelta > 0 ? "pos" : "neg",
          label: `${bond.name} Trust ${trustDelta > 0 ? "+" : ""}${trustDelta}`
        });
      }
      if (memory) bond.memories.unshift(memory);
      if (toast) this.recordEcho(toast, null, false);
    }

    recordEcho(toastText, ledgerText = null, addToLedger = true) {
      if (!this.state) return;
      if (addToLedger) {
        const entry = ledgerText || toastText;
        if (!this.state.echoes.includes(entry)) {
          this.state.echoes.unshift(entry);
        }
      }
      this.bus.emit("memory:recorded", {
        text: toastText,
        summary: toastText
      });
    }

    // Schedule a guaranteed delayed consequence storylet N turns from now
    queueStorylet(storyletId, delayTurns = 1) {
      if (!this.state || !storyletId) return;
      const dueTurn = this.state.turn + Math.max(1, delayTurns);
      if (!this.state.queuedStorylets.some((q) => q.id === storyletId)) {
        this.state.queuedStorylets.push({ id: storyletId, dueTurn });
        this.bus.emit("storylet:queued", {
          id: storyletId,
          dueTurn,
          summary: `Queued "${storyletId}" for turn ${dueTurn}`
        });
      }
    }

    /* ------------------------------------------------------------------------
       DECLARATIVE REQUIREMENTS & EFFECTS (SUPPORTS BOTH JS & JSON PACKS)
       ------------------------------------------------------------------------ */
    evaluateRequires(req) {
      if (!req) return true;
      if (typeof req === "function") return Boolean(req(this.state, this));

      const s = this.state;
      if (req.minAge !== undefined && s.age < req.minAge) return false;
      if (req.maxAge !== undefined && s.age > req.maxAge) return false;
      if (req.minTurn !== undefined && s.turn < req.minTurn) return false;
      if (req.maxTurn !== undefined && s.turn > req.maxTurn) return false;
      if (req.realm && s.realmId !== req.realm) return false;
      if (req.realms && !req.realms.includes(s.realmId)) return false;
      if (req.lineage && s.lineageId !== req.lineage) return false;
      if (req.spark && s.sparkId !== req.spark) return false;
      if (req.hasFlag && !s.flags[req.hasFlag]) return false;
      if (req.notFlag && s.flags[req.notFlag]) return false;

      if (req.minStat) {
        for (const [k, v] of Object.entries(req.minStat)) {
          if ((s.stats[k] ?? 0) < v) return false;
        }
      }
      if (req.maxStat) {
        for (const [k, v] of Object.entries(req.maxStat)) {
          if ((s.stats[k] ?? 0) > v) return false;
        }
      }
      if (req.bondStatus) {
        const b = s.relationships[req.bondStatus.id];
        if (!b || b.status !== req.bondStatus.status) return false;
      }
      if (req.minTrust) {
        const b = s.relationships[req.minTrust.id];
        if (!b || b.trust < req.minTrust.value) return false;
      }
      return true;
    }

    applyDeclarativeEffects(effects) {
      if (!effects) return;
      if (effects.stats) {
        for (const [k, v] of Object.entries(effects.stats)) {
          this.modifyStat(k, v, "choice");
        }
      }
      if (effects.setFlags) {
        for (const [k, v] of Object.entries(effects.setFlags)) {
          this.setFlag(k, v);
        }
      }
      if (effects.addTrait) this.addTrait(effects.addTrait);
      if (effects.removeTrait) this.removeTrait(effects.removeTrait);
      if (effects.changeRealm) this.changeRealm(effects.changeRealm);
      if (effects.echo) this.recordEcho(effects.echo);
      if (effects.bond) this.updateBond(effects.bond.id, effects.bond);
      if (effects.queue) this.queueStorylet(effects.queue.id, effects.queue.delay ?? 1);
    }

    /* ------------------------------------------------------------------------
       TIME PROGRESSION & STORYLET RESOLUTION
       ------------------------------------------------------------------------ */
    calculateNextTimeStep() {
      const lineage = this.expansions.findInRegistry("lineages", this.state.lineageId);
      let step = { amount: lineage?.ageStep || 1, unit: "years", reason: "" };
      step = this.bus.applyFilters("filter:timeStep", step, { state: this.state, engine: this });
      return step;
    }

    advanceTime() {
      if (!this.state || !this.state.alive) return;

      this.bus.emit("turn:before", { state: this.state, turn: this.state.turn + 1 });

      const step = this.calculateNextTimeStep();
      const cal = this.state.calendar;
      let yearsPassed = 0;

      if (step.unit === "days") {
        cal.day += step.amount;
        while (cal.day > 30) { cal.day -= 30; cal.month += 1; }
        while (cal.month > 12) { cal.month -= 12; cal.year += 1; yearsPassed += 1; }
      } else if (step.unit === "months") {
        cal.month += step.amount;
        while (cal.month > 12) { cal.month -= 12; cal.year += 1; yearsPassed += 1; }
      } else {
        cal.year += step.amount;
        yearsPassed = step.amount;
      }

      this.state.age += yearsPassed;
      this.state.turn += 1;

      this.bus.emit("time:advanced", {
        step,
        age: this.state.age,
        calendar: { ...cal },
        summary: `+${step.amount} ${step.unit} (Age ${this.state.age})`
      });

      const lineage = this.expansions.findInRegistry("lineages", this.state.lineageId);
      const lifespan = lineage?.lifespan || 74;
      if (this.state.age > lifespan) {
        const deathChance = (this.state.age - lifespan) * 0.08 + 0.12;
        if (Math.random() < deathChance) {
          this.killCharacter(
            `At ${this.state.age}, the cold finally gets into your chest and stays there. ${this.state.name} leaves behind a few hard stories—and the people who lived to tell them.`
          );
          return;
        }
      }

      this.presentNextStorylet();
    }

    presentNextStorylet(forcedId = null) {
      if (!this.state || !this.state.alive) return;

      const allStorylets = this.expansions.getRegistry("storylets");
      let chosen = null;

      // 1. Explicit forced ID (e.g., resuming a saved dilemma)
      if (forcedId) {
        chosen = allStorylets.find((s) => s.id === forcedId) || null;
      }

      // 2. Check Delayed Consequence Queue first (Walking Dead guaranteed payoffs)
      if (!chosen && this.state.queuedStorylets.length > 0) {
        const dueIndex = this.state.queuedStorylets.findIndex((q) => q.dueTurn <= this.state.turn);
        if (dueIndex !== -1) {
          const [queued] = this.state.queuedStorylets.splice(dueIndex, 1);
          const match = allStorylets.find((s) => s.id === queued.id);
          if (match && this.evaluateRequires(match.requires || match.req)) {
            chosen = match;
          }
        }
      }

      // 3. Standard weighted storylet pool filtered through GameBus
      if (!chosen) {
        let candidates = allStorylets.filter((st) => {
          if (st.queuedOnly) return false;
          const seen = this.state.seenStorylets[st.id] || 0;
          if (st.once !== false && seen > 0) return false;
          if (st.maxTimes && seen >= st.maxTimes) return false;
          return this.evaluateRequires(st.requires || st.req);
        });

        candidates = this.bus.applyFilters("filter:storyletPool", candidates, {
          state: this.state,
          engine: this
        });

        if (candidates.length > 0) {
          const totalWeight = candidates.reduce((acc, s) => acc + (s.weight || 10), 0);
          let roll = Math.random() * totalWeight;
          for (const c of candidates) {
            roll -= c.weight || 10;
            if (roll <= 0) {
              chosen = c;
              break;
            }
          }
          if (!chosen) chosen = candidates[candidates.length - 1];
        } else {
          chosen = this._buildFallbackStorylet();
        }
      }

      if (!forcedId) {
        this.state.seenStorylets[chosen.id] = (this.state.seenStorylets[chosen.id] || 0) + 1;
      }

      const rawText = typeof chosen.text === "function" ? chosen.text(this.state, this) : chosen.text;
      const finalText = this.bus.applyFilters("filter:narrativeText", rawText, {
        storylet: chosen,
        state: this.state
      });

      const baseChoices = (typeof chosen.choices === "function"
        ? chosen.choices(this.state, this)
        : chosen.choices || []
      ).filter((c) => this.evaluateRequires(c.requires || c.req));

      const finalChoices = this.bus.applyFilters("filter:storyletChoices", baseChoices, {
        storylet: chosen,
        state: this.state,
        engine: this
      });

      this.activeStorylet = { ...chosen, resolvedText: finalText };
      this.activeChoices = finalChoices;

      this.bus.emit("storylet:presented", {
        storylet: this.activeStorylet,
        choices: this.activeChoices,
        summary: `${chosen.title} (${finalChoices.length} choices)`
      });
    }

    chooseOption(index) {
      if (!this.activeStorylet || !this.state.alive) return;
      const choice = this.activeChoices[index];
      if (!choice) return;

      this.state.pendingDeltas = [];
      this._resolvingChoice = true;

      let outcomeText = "";
      try {
        if (typeof choice.effect === "function") {
          outcomeText = choice.effect(this.state, this) || "";
        }
        if (choice.effects) {
          this.applyDeclarativeEffects(choice.effects);
        }
        if (!outcomeText && choice.outcome) {
          outcomeText =
            typeof choice.outcome === "function"
              ? choice.outcome(this.state, this)
              : choice.outcome;
        }
      } finally {
        this._resolvingChoice = false;
      }

      const finalOutcome = this.bus.applyFilters("filter:narrativeText", outcomeText, {
        storylet: this.activeStorylet,
        choice,
        state: this.state
      });

      this.pushThread({
        title: this.activeStorylet.title,
        text: finalOutcome || this.activeStorylet.resolvedText,
        choiceLabel: choice.label,
        deltas: [...this.state.pendingDeltas],
        milestone: Boolean(this.activeStorylet.milestone)
      });

      const resolvedStorylet = this.activeStorylet;
      this.activeStorylet = null;
      this.activeChoices = [];

      // If the choice itself dropped health to 0, append death cleanly AFTER the choice outcome
      if (this.state.stats.health <= 0 && this.state.alive) {
        this.killCharacter("Your knees buckle and don't come back up. Whatever was left to settle dies with you.");
      }

      this.bus.emit("choice:resolved", {
        storylet: resolvedStorylet,
        choice,
        outcome: finalOutcome,
        summary: `Chose: "${choice.label}"`
      });

      this.bus.emit("turn:after", { state: this.state, turn: this.state.turn });
    }

    pushThread({ title, text, choiceLabel = "", deltas = [], milestone = false, isDeath = false }) {
      const realm = this.expansions.findInRegistry("realms", this.state.realmId);
      this.state.thread.push({
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        age: this.state.age,
        dateStr: `Yr ${this.state.calendar.year}, Mo ${this.state.calendar.month}`,
        realmName: realm?.name || this.state.realmId,
        title,
        text,
        choiceLabel,
        deltas,
        milestone,
        isDeath
      });
    }

    killCharacter(epitaph) {
      if (!this.state || !this.state.alive) return;
      this.state.alive = false;
      this.activeStorylet = null;
      this.activeChoices = [];
      this.pushThread({
        title: "End of the Line",
        text: epitaph,
        isDeath: true
      });
      this.bus.emit("character:died", {
        state: this.state,
        epitaph,
        summary: `${this.state.name} died at age ${this.state.age}`
      });
    }

    _buildFallbackStorylet() {
      const realm = this.expansions.findInRegistry("realms", this.state.realmId);
      const baseFallback = {
        id: `ambient-${this.state.turn}`,
        title: `Lean Months in ${realm?.name || "the Reach"}`,
        packId: "core-threads",
        packName: "Core: Threads",
        once: false,
        text: `No banners march down your road this season, just wet wind, rising bread prices, and rumors from across the ridge. Where do you put your hours?`,
        choices: [
          {
            label: "Drill with steel and haul heavy loads",
            sub: "Harder body, thicker skin",
            effect: (s, eng) => {
              eng.modifyStat("might", 4);
              eng.modifyStat("grit", 4);
              return "You spend the cold mornings swinging dull iron until your shoulders ache and your hands turn to leather.";
            }
          },
          {
            label: "Trade favors for banned hedge-books",
            sub: "Sharper lore, darker reputation",
            effect: (s, eng) => {
              eng.modifyStat("lore", 6);
              eng.modifyStat("affinity", -5);
              return "By stub-candle you pick through brittle margins inked by dead hedge-mages. The ink still smells faintly of burnt copper.";
            }
          },
          {
            label: "Work the docks, stalls, and backrooms",
            sub: "Fill your purse and learn who bribes whom",
            effect: (s, eng) => {
              eng.modifyStat("wealth", 7);
              eng.modifyStat("guile", 5);
              return "Coin moves faster than loyalty. You come out of winter heavier in silver and lighter in illusions.";
            }
          }
        ]
      };

      return this.bus.applyFilters("filter:fallbackStorylet", baseFallback, {
        state: this.state,
        realm
      });
    }

    generateRandomName() {
      const firstPool = this.expansions.getRegistry("firstNames");
      const lastPool = this.expansions.getRegistry("lastNames");
      const first = pickRandom(firstPool.length ? firstPool : ["Maren", "Tomas", "Nora"]);
      const last = pickRandom(lastPool.length ? lastPool : ["Bramwell", "Falk", "Mercer"]);
      return `${first} ${last}`;
    }

    /* ------------------------------------------------------------------------
       SAVE / LOAD (LOCAL STORAGE)
       ------------------------------------------------------------------------ */
    hasSave() {
      try {
        return Boolean(global.localStorage.getItem(SAVE_KEY));
      } catch {
        return false;
      }
    }

    saveGame() {
      if (!this.state) return false;
      try {
        const payload = {
          version: 1,
          savedAt: new Date().toISOString(),
          enabledPacks: this.expansions.getEnabledPackIds(),
          activeStoryletId: this.activeStorylet ? this.activeStorylet.id : null,
          state: this.state
        };
        global.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
        this.bus.emit("game:saved", { summary: `Saved ${this.state.name} (Age ${this.state.age})` });
        return true;
      } catch (err) {
        console.error("[GameEngine] Save failed:", err);
        return false;
      }
    }

    loadGame() {
      try {
        const raw = global.localStorage.getItem(SAVE_KEY);
        if (!raw) return false;
        const payload = JSON.parse(raw);
        if (!payload?.state) return false;

        this.state = payload.state;
        this.activeStorylet = null;
        this.activeChoices = [];

        if (payload.activeStoryletId && this.state.alive) {
          const exists = this.expansions
            .getRegistry("storylets")
            .some((s) => s.id === payload.activeStoryletId);
          if (exists) {
            this.presentNextStorylet(payload.activeStoryletId);
          }
        }

        this.bus.emit("game:loaded", {
          state: this.state,
          summary: `Loaded ${this.state.name} (Age ${this.state.age})`
        });
        return true;
      } catch (err) {
        console.error("[GameEngine] Load failed:", err);
        return false;
      }
    }

    clearSave() {
      try {
        global.localStorage.removeItem(SAVE_KEY);
      } catch {
        /* ignore */
      }
    }
  }

  ThreadsCore.GameEngine = GameEngine;

  // Create the live global engine instance immediately so content/* & expansions/*
  // scripts can call window.Threads.expansions.register(...) as they load.
  global.Threads = new GameEngine();
})(window);
