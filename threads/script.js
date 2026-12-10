/* ============================================================================
   THREADS — CORE LIFE CHOICE ENGINE v0.1
   Architecture:
     1. GameBus          (Pub/Sub Events + Priority Injection Filters + Scoped Owners)
     2. ExpansionManager (Modular Packs, Live Toggle, Hot JSON/JS Import)
     3. GameEngine       (Calendar/TimeSteps, Storylets, People, Echoes)
     4. Core Content     (Base Borderlands Pack)
     5. Sample Expansion (The Redwater Ague — live Bus injection demo)
     6. UI Controller    (Purely reactive to GameBus events)
   ============================================================================ */

(function (global) {
  "use strict";

  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const escapeHTML = (str) =>
    String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  /* ==========================================================================
     1. GAMEBUS (EVENTS + FILTER INJECTION PIPELINE)
     ========================================================================== */
  class GameBus {
    constructor() {
      this.listeners = new Map(); // event -> [{ handler, priority, owner }]
      this.filters = new Map();   // hook  -> [{ handler, priority, owner }]
      this.log = [];              // rolling inspector log
      this.maxLog = 80;
    }

    _record(kind, name, detail, owner = "engine") {
      this.log.unshift({
        time: new Date().toLocaleTimeString(),
        kind,
        name,
        owner,
        detail: typeof detail === "string" ? detail : ""
      });
      if (this.log.length > this.maxLog) this.log.pop();
    }

    on(event, handler, { priority = 10, owner = "core" } = {}) {
      if (!this.listeners.has(event)) this.listeners.set(event, []);
      const list = this.listeners.get(event);
      list.push({ handler, priority, owner });
      list.sort((a, b) => a.priority - b.priority);
      return () => this.off(event, handler);
    }

    off(event, handler) {
      const list = this.listeners.get(event);
      if (!list) return;
      this.listeners.set(event, list.filter((entry) => entry.handler !== handler));
    }

    emit(event, payload = {}) {
      this._record("EVENT", event, payload?.summary || "", payload?.source || "engine");
      const list = this.listeners.get(event);
      if (!list) return;
      for (const entry of [...list]) {
        try {
          entry.handler(payload);
        } catch (err) {
          console.error(`[GameBus] Error in listener "${event}" (${entry.owner}):`, err);
        }
      }
    }

    addFilter(hook, handler, { priority = 10, owner = "core" } = {}) {
      if (!this.filters.has(hook)) this.filters.set(hook, []);
      const list = this.filters.get(hook);
      list.push({ handler, priority, owner });
      list.sort((a, b) => a.priority - b.priority);
      return () => this.removeFilter(hook, handler);
    }

    removeFilter(hook, handler) {
      const list = this.filters.get(hook);
      if (!list) return;
      this.filters.set(hook, list.filter((entry) => entry.handler !== handler));
    }

    applyFilters(hook, initialValue, context = {}) {
      const list = this.filters.get(hook);
      if (!list || list.length === 0) return initialValue;
      let val = initialValue;
      for (const entry of [...list]) {
        try {
          const next = entry.handler(val, context);
          if (next !== undefined) {
            if (next !== val) {
              this._record("INJECT", hook, `Modified by ${entry.owner}`, entry.owner);
            }
            val = next;
          }
        } catch (err) {
          console.error(`[GameBus] Error in filter "${hook}" (${entry.owner}):`, err);
        }
      }
      return val;
    }

    // Strips every listener & filter owned by an expansion pack on disable
    removeByOwner(owner) {
      for (const [event, list] of this.listeners.entries()) {
        this.listeners.set(event, list.filter((e) => e.owner !== owner));
      }
      for (const [hook, list] of this.filters.entries()) {
        this.filters.set(hook, list.filter((e) => e.owner !== owner));
      }
      this._record("CLEANUP", "owner:unbind", `Removed all hooks for ${owner}`, owner);
    }

    // Scoped proxy handed to expansions so toggling OFF never leaks hooks
    createScopedBus(owner) {
      return {
        on: (event, handler, opts = {}) => this.on(event, handler, { ...opts, owner }),
        emit: (event, payload = {}) => this.emit(event, { ...payload, source: owner }),
        addFilter: (hook, handler, opts = {}) => this.addFilter(hook, handler, { ...opts, owner })
      };
    }

    countHooksForOwner(owner) {
      let count = 0;
      for (const list of this.listeners.values()) count += list.filter((e) => e.owner === owner).length;
      for (const list of this.filters.values()) count += list.filter((e) => e.owner === owner).length;
      return count;
    }
  }

  /* ==========================================================================
     2. EXPANSION MANAGER (MODULAR PACKS + DECLARATIVE JSON SUPPORT)
     ========================================================================== */
  class ExpansionManager {
    constructor(bus, engine) {
      this.bus = bus;
      this.engine = engine;
      this.packs = new Map(); // id -> packRecord
    }

    register(packDef, { enabled = true, locked = false } = {}) {
      if (!packDef || !packDef.id || !packDef.name) {
        throw new Error("Expansion pack requires at least an 'id' and 'name'.");
      }

      if (this.packs.has(packDef.id)) {
        this.toggle(packDef.id, false);
      }

      const content = {
        realms: packDef.content?.realms || [],
        lineages: packDef.content?.lineages || [],
        upbringings: packDef.content?.upbringings || [],
        sparks: packDef.content?.sparks || [],
        omens: packDef.content?.omens || [],
        storylets: (packDef.content?.storylets || []).map((s) => ({
          ...s,
          packId: packDef.id,
          packName: packDef.name
        }))
      };

      const record = {
        id: packDef.id,
        name: packDef.name,
        version: packDef.version || "1.0.0",
        author: packDef.author || "Unknown",
        description: packDef.description || "",
        locked,
        enabled: false,
        content,
        injectChoices: packDef.injectChoices || [],
        onEnable: packDef.onEnable || null,
        onDisable: packDef.onDisable || null
      };

      this.packs.set(record.id, record);
      this.bus.emit("expansion:registered", { id: record.id, summary: record.name });

      if (enabled) {
        this.toggle(record.id, true);
      }
      return record;
    }

    toggle(packId, shouldEnable) {
      const pack = this.packs.get(packId);
      if (!pack) return false;
      if (pack.locked && !shouldEnable) return false;
      if (pack.enabled === shouldEnable) return true;

      if (shouldEnable) {
        pack.enabled = true;
        const scopedBus = this.bus.createScopedBus(pack.id);

        if (pack.injectChoices.length > 0) {
          scopedBus.addFilter("filter:storyletChoices", (choices, ctx) => {
            const added = [];
            for (const rule of pack.injectChoices) {
              const targetMatches =
                rule.targetStorylet === "*" || rule.targetStorylet === ctx.storylet.id;
              if (!targetMatches) continue;
              if (rule.requires && !this.engine.evaluateRequires(rule.requires)) continue;
              added.push({
                ...rule.choice,
                injectedBy: pack.name
              });
            }
            return added.length ? [...choices, ...added] : choices;
          });
        }

        if (typeof pack.onEnable === "function") {
          pack.onEnable(scopedBus, this.engine);
        }
      } else {
        pack.enabled = false;
        if (typeof pack.onDisable === "function") {
          pack.onDisable(this.engine);
        }
        this.bus.removeByOwner(pack.id);
      }

      this.bus.emit("expansion:toggled", {
        id: pack.id,
        enabled: pack.enabled,
        summary: `${pack.name} -> ${pack.enabled ? "ON" : "OFF"}`
      });
      return true;
    }

    getAllPacks() {
      return Array.from(this.packs.values());
    }

    getRegistry(type) {
      const result = [];
      for (const pack of this.packs.values()) {
        if (!pack.enabled) continue;
        if (pack.content[type]) result.push(...pack.content[type]);
      }
      return result;
    }

    findInRegistry(type, id) {
      return this.getRegistry(type).find((item) => item.id === id) || null;
    }

    importFromJSON(jsonText) {
      const parsed = JSON.parse(jsonText);
      return this.register(parsed, { enabled: true, locked: false });
    }
  }

  /* ==========================================================================
     3. CORE GAME ENGINE
     ========================================================================== */
  class GameEngine {
    constructor() {
      this.bus = new GameBus();
      this.expansions = new ExpansionManager(this.bus, this);
      this.state = null;
      this.activeStorylet = null;
      this.activeChoices = [];
    }

    createCharacter(params) {
      const realm = this.expansions.findInRegistry("realms", params.realmId) || this.expansions.getRegistry("realms")[0];
      const lineage = this.expansions.findInRegistry("lineages", params.lineageId) || this.expansions.getRegistry("lineages")[0];
      const upbringing = this.expansions.findInRegistry("upbringings", params.upbringingId) || this.expansions.getRegistry("upbringings")[0];
      const spark = this.expansions.findInRegistry("sparks", params.sparkId) || this.expansions.getRegistry("sparks")[0];
      const omen = this.expansions.findInRegistry("omens", params.omenId) || this.expansions.getRegistry("omens")[0];

      const startAge = lineage.startAge || 11;

      this.state = {
        alive: true,
        turn: 0,
        name: (params.name || "").trim() || this.generateRandomName(),
        age: startAge,
        calendar: { year: 814, month: 3, day: 14 },
        realmId: realm.id,
        lineageId: lineage.id,
        upbringingId: upbringing.id,
        sparkId: spark.id,
        omenId: omen.id,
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
        scars: [],          // lasting physical/reputational marks earned in play
        echoes: [],         // Walking-Dead style remembered choices
        relationships: {},  // npcId -> { id, name, role, trust, status, memories: [] }
        seenStorylets: {},  // storyletId -> count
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

      applyBonuses(realm.bonuses);
      applyBonuses(lineage.bonuses);
      applyBonuses(upbringing.bonuses);
      applyBonuses(spark.bonuses);
      applyBonuses(omen.bonuses);

      this.activeStorylet = null;
      this.activeChoices = [];

      this.pushThread({
        title: "First Knot",
        text: `Born ${lineage.name}, ${upbringing.name.toLowerCase()} in ${realm.name}, with a knack for ${spark.name.toLowerCase()}. Folks still mention you were ${omen.name.toLowerCase()}. At age ${startAge}, you already know how fast a quiet street turns ugly.`,
        milestone: true
      });

      this.bus.emit("character:created", {
        state: this.state,
        summary: `${this.state.name} (${lineage.name}) in ${realm.name}`
      });

      this.presentNextStorylet();
    }

    _clampStat(stat, val) {
      if (stat === "renown" || stat === "conviction" || stat === "affinity") {
        return clamp(Math.round(val), -100, 100);
      }
      return clamp(Math.round(val), 0, 100);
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

      if (stat === "health" && after <= 0 && this.state.alive) {
        this.killCharacter("Your knees buckle and don't come back up. Whatever was left to settle dies with you.");
      }
      return delta;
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

    setFlag(key, value = true) {
      if (!this.state) return;
      this.state.flags[key] = value;
    }

    hasFlag(key) {
      return Boolean(this.state && this.state.flags[key]);
    }

    addTrait(scarName) {
      if (!this.state || this.state.scars.includes(scarName)) return;
      this.state.scars.push(scarName);
      this.state.pendingDeltas.push({ type: "echo", label: `Mark: ${scarName}` });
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

    updateBond(id, { name, role, trustDelta = 0, status, memory, toast } = {}) {
      if (!this.state) return;
      if (!this.state.relationships[id]) {
        this.state.relationships[id] = {
          id,
          name: name || id,
          role: role || "Acquaintance",
          trust: 0,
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

    evaluateRequires(req) {
      if (!req) return true;
      if (typeof req === "function") return Boolean(req(this.state, this));

      const s = this.state;
      if (req.minAge !== undefined && s.age < req.minAge) return false;
      if (req.maxAge !== undefined && s.age > req.maxAge) return false;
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
      if (effects.changeRealm) this.changeRealm(effects.changeRealm);
      if (effects.echo) this.recordEcho(effects.echo);
      if (effects.bond) this.updateBond(effects.bond.id, effects.bond);
    }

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

    presentNextStorylet() {
      if (!this.state || !this.state.alive) return;

      const allStorylets = this.expansions.getRegistry("storylets");
      let candidates = allStorylets.filter((st) => {
        const seen = this.state.seenStorylets[st.id] || 0;
        if (st.once !== false && seen > 0) return false;
        if (st.maxTimes && seen >= st.maxTimes) return false;
        return this.evaluateRequires(st.requires || st.req);
      });

      candidates = this.bus.applyFilters("filter:storyletPool", candidates, {
        state: this.state,
        engine: this
      });

      let chosen = null;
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

      this.state.seenStorylets[chosen.id] = (this.state.seenStorylets[chosen.id] || 0) + 1;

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

      let outcomeText = "";
      if (typeof choice.effect === "function") {
        outcomeText = choice.effect(this.state, this) || "";
      }
      if (choice.effects) {
        this.applyDeclarativeEffects(choice.effects);
      }
      if (!outcomeText && choice.outcome) {
        outcomeText = typeof choice.outcome === "function"
          ? choice.outcome(this.state, this)
          : choice.outcome;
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
      return {
        id: `ambient-${this.state.turn}`,
        title: `Lean Months in ${realm?.name || "the Reach"}`,
        packId: "core-threads",
        packName: "Core: Threads",
        once: false,
        text: `No banners march down your road this season, just wet wind, rising bread prices, and tavern rumors from across the ridge. Where do you put your hours?`,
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
    }

    generateRandomName() {
      const first = ["Maren", "Tomas", "Bryn", "Hilda", "Caleb", "Nora", "Gideon", "Sabine", "Willem", "Tessa", "Jorah", "Edith", "Rolf", "Klara", "Corin", "Petra"];
      const last = ["Bramwell", "Kessler", "Oakhurst", "Falk", "Mercer", "Halvors", "Barrow", "Tanner", "Gale", "Crowley", "Voss", "Halloway", "Redmayne", "Dunn"];
      return `${pickRandom(first)} ${pickRandom(last)}`;
    }
  }

  /* ==========================================================================
     4. CORE PACK: THREADS (GROUNDED BORDERLANDS + WALKING DEAD PAYOFFS)
     ========================================================================== */
  const CORE_THREADS_PACK = {
    id: "core-threads",
    name: "Core: Threads",
    version: "0.1.0",
    author: "Core Engine",
    description: "Base world of Threads: 5 distinct borderland regions, 5 folk, recurring companions who keep score, and lasting fallout.",
    content: {
      realms: [
        {
          id: "goldwall",
          name: "The Goldwall Reach",
          desc: "High Fantasy — White-stone abbey-cities, gilded knightly chapters, bright banners over rotten vaults.",
          bonuses: { lore: 8, wealth: 8, affinity: 15 }
        },
        {
          id: "peatmarch",
          name: "The Peatmarches",
          desc: "Grimdark Frontier — Bog-iron palisades, trench fever, mercenary levies, and lantern-posts against the dark.",
          bonuses: { might: 8, grit: 8, conviction: -10 }
        },
        {
          id: "brinewatch",
          name: "Brinewatch",
          desc: "Arcane-Industrial — Coal-smoked drydocks, brass air-cranes, salt-guilds, and press-gangs.",
          bonuses: { guile: 8, wealth: 10 }
        },
        {
          id: "oldbriars",
          name: "The Old Briars",
          desc: "Mythic Wilds — Three-hundred-foot roots, antlered river-spirits, and old bargains kept in blood.",
          bonuses: { lore: 6, grit: 6, affinity: 5 }
        },
        {
          id: "coldbarrow",
          name: "Coldbarrow",
          desc: "Bleak Gothic — Chalk hills strewn with cracked royal crypts, tomb-brokers, and quiet dead.",
          bonuses: { grit: 10, guile: 5, affinity: -20 }
        }
      ],
      lineages: [
        { id: "lowlander", name: "Lowlander", lifespan: 74, ageStep: 1, startAge: 11, desc: "Human stock—short-lived, loud, everywhere, always in a hurry.", bonuses: { renown: 5 } },
        { id: "gild_elf", name: "Gild-Elf", lifespan: 220, ageStep: 3, startAge: 18, desc: "Long-lived heirs to broken mage-colleges; time steps in 3-year sweeps.", bonuses: { lore: 10, affinity: 10 } },
        { id: "krag_dwarf", name: "Krag-Dwarf", lifespan: 145, ageStep: 2, startAge: 16, desc: "Soot-knuckled quarrymen and rune-casters who remember every grudge (2 yrs/step).", bonuses: { might: 8, grit: 8 } },
        { id: "tuskborn", name: "Tuskborn", lifespan: 68, ageStep: 1, startAge: 11, desc: "Steppe-orc clans and foundry-breakers with thick skin and long oaths.", bonuses: { might: 12, grit: 5 } },
        { id: "gravemarked", name: "Grave-Marked", lifespan: 90, ageStep: 1, startAge: 12, desc: "Stopped breathing once in the cradle, or born too close to an open barrow. Hounds growl when you pass.", bonuses: { lore: 6, guile: 6, affinity: -20, renown: -10 } }
      ],
      upbringings: [
        { id: "house", name: "House-Born", desc: "Coat of arms, cold supper tables, and cousins eyeing your chair.", bonuses: { wealth: 25, renown: 12 } },
        { id: "guild", name: "Guild-Bred", desc: "Ledgers, apprentice beatings, steady bread, and trade politics.", bonuses: { wealth: 12, guile: 5 } },
        { id: "yeoman", name: "Border Yeoman", desc: "Mud on the hem, strong backs, and early lessons in burying neighbors.", bonuses: { might: 6, grit: 8, wealth: -5 } },
        { id: "gutter", name: "Gutter Kid", desc: "No father's name, fast fingers, zero trust in uniforms.", bonuses: { guile: 10, grit: 6, wealth: -15 } }
      ],
      sparks: [
        { id: "cant", name: "Spellcraft", desc: "A knack for the old tongue, wards, and light that blisters your fingers.", bonuses: { lore: 12 } },
        { id: "iron", name: "Iron & Grit", desc: "Good with a haft, a shield-wall, and taking a hit without folding.", bonuses: { might: 12 } },
        { id: "knave", name: "Sleight & Nerve", desc: "Locks, loaded dice, and reading a room before the knives come out.", bonuses: { guile: 12 } },
        { id: "hedge", name: "Hedge-Craft", desc: "Salves, hounds, bog-roots, and bargains with things under stones.", bonuses: { grit: 8, lore: 6 } }
      ],
      omens: [
        { id: "siege_born", name: "Born in a Siege", desc: "Never sleeps deep; reaches for a weapon before waking.", bonuses: { might: 5, affinity: -8 } },
        { id: "smooth_jaw", name: "Smooth-Talker", desc: "Could talk a taxman out of his winter boots.", bonuses: { guile: 7, renown: 5 } },
        { id: "itchy_heel", name: "Itchy Heel", desc: "Never stayed two winters under the same roof.", bonuses: { grit: 5, guile: 4 } },
        { id: "cold_dreams", name: "Barrow Dreams", desc: "Wakes muttering names from graves you've never seen.", bonuses: { lore: 7, affinity: -6 } },
        { id: "stubborn_bone", name: "Thick-Skulled", desc: "Too stubborn to drop when sense says lie down.", bonuses: { grit: 10 } },
        { id: "salt_blessed", name: "Salt-Blessed", desc: "Lanterns burn steadier around you; priests look twice.", bonuses: { affinity: 15, renown: 6 } },
        { id: "bad_penny", name: "Bad Penny", desc: "Everything around you breaks, yet somehow you keep turning up.", bonuses: { grit: 8, wealth: -5 } }
      ],

      storylets: [
        // 1. EARLY BOND: NORA & THE BAILIFF'S SEAL
        {
          id: "core_nora_locket",
          title: "Stolen Bread, Warm Silver",
          milestone: true,
          weight: 50,
          req: (s) => s.turn <= 2,
          text: () =>
            `By the livestock pens, a skinny kid named Nora—barely your own age—lifts a stamped silver tax-seal straight off a bailiff's belt. A watchman catches the glint and lunges. Nora locks eyes with you, clutching the seal as she bolts into a blind alley.`,
          choices: [
            {
              label: "Stick your boot out and trip the watchman",
              sub: "Make a loyal friend; put yourself on the watch's list",
              effect: (s, eng) => {
                eng.setFlag("saved_nora_youth", true);
                eng.modifyStat("guile", 6);
                eng.modifyStat("renown", -6);
                eng.modifyStat("conviction", 5);
                eng.updateBond("nora", {
                  name: "Nora",
                  role: "Alley Partner",
                  trustDelta: 35,
                  memory: "You tripped a watchman to get her clear of the stocks.",
                  toast: "Nora will remember that."
                });
                eng.recordEcho("Tripped a watchman to save Nora");
                return "Your heel catches the watchman's shin. He eats a mouthful of wet cobbles while you and Nora scramble over a tannery wall. Behind the drying racks, she splits the silver with you without being asked.";
              }
            },
            {
              label: "Shout and point down Nora's alley",
              sub: "Pocket a reward; earn someone's lifelong hatred",
              effect: (s, eng) => {
                eng.setFlag("betrayed_nora_youth", true);
                eng.modifyStat("wealth", 12);
                eng.modifyStat("renown", 8);
                eng.modifyStat("conviction", -15);
                eng.updateBond("nora", {
                  name: "Nora",
                  role: "Bitter Grudge",
                  trustDelta: -55,
                  status: "estranged",
                  memory: "You pointed the watch straight at her for a coin.",
                  toast: "Nora will remember that."
                });
                eng.recordEcho("Gave Nora up to the watch for reward coin");
                return "They drag Nora out by her collar, lip split and kicking. She doesn't beg—she just memorizes your face while the bailiff flicks a bright silver mark into your palm.";
              }
            },
            {
              label: "Keep your head down and walk past",
              sub: "Stay clean; stay alone",
              effect: (s, eng) => {
                eng.modifyStat("grit", 5);
                eng.modifyStat("conviction", -5);
                eng.updateBond("nora", {
                  name: "Nora",
                  role: "Old Street Face",
                  trustDelta: -10,
                  memory: "You saw her cornered and kept walking."
                });
                return "You pull your coat shut and drift into the sheep-sellers. A minute later, a truncheon cracks in the alley behind you. Not your mess.";
              }
            }
          ]
        },

        // 2. HIGH FANTASY <-> GRIMDARK DILEMMA: CAPTAIN HALLOWAY
        {
          id: "core_halloway_ditch",
          title: "Man in the Drainage Ditch",
          milestone: true,
          weight: 28,
          req: (s) => s.turn >= 1,
          text: () =>
            `In freezing sleet along the milestone road, you find a deserter from the Goldwall Chapter slumped in a culvert. His gilded surcoat is caked in mud; dark marsh-rot creeps in black veins up his left forearm. Up on the ridge, Warden hounds bay in the dark.`,
          choices: [
            {
              label: "Drag him under the roots and bind his arm",
              sub: "Risk rot and a hanging for mercy",
              effect: (s, eng) => {
                eng.setFlag("harbored_halloway", true);
                eng.modifyStat("health", -8);
                eng.modifyStat("conviction", 18);
                eng.modifyStat("affinity", 10);
                eng.updateBond("halloway", {
                  name: "Captain Halloway",
                  role: "Disgraced Knight",
                  trustDelta: 45,
                  memory: "You hid him from the Warden hounds despite the rot.",
                  toast: "Captain Halloway will remember that."
                });
                eng.recordEcho("Hid Captain Halloway from the Wardens");
                return "You haul him into a deadfall hollow and wrap clean rags tight over the black veins. The hounds lose the scent in the sleet. Before slipping off at first light, Halloway presses a dented Chapter signet into your fist.";
              }
            },
            {
              label: "Wave your lantern for the Wardens—rot spreads",
              sub: "Cold pragmatism; earn coin and clean standing",
              effect: (s, eng) => {
                eng.setFlag("turned_in_halloway", true);
                eng.modifyStat("wealth", 15);
                eng.modifyStat("renown", 12);
                eng.modifyStat("conviction", -18);
                eng.modifyStat("affinity", 8);
                eng.updateBond("halloway", {
                  name: "Captain Halloway",
                  role: "Disgraced Knight",
                  trustDelta: -80,
                  status: "dead",
                  memory: "Hanged in the ditch on your lantern signal."
                });
                eng.recordEcho("Signaled the Wardens to put down Halloway");
                return "Your lantern swings twice in the sleet. The Wardens don't even take him off the road. 'Pity rots whole counties,' their sergeant grunts, dropping a heavy purse into your cold hand.";
              }
            },
            {
              label: "Pry off his warded signet and leave him to the dark",
              sub: "Take the magic; leave the man",
              effect: (s, eng) => {
                eng.setFlag("robbed_halloway", true);
                eng.modifyStat("lore", 10);
                eng.modifyStat("guile", 6);
                eng.modifyStat("conviction", -22);
                eng.modifyStat("affinity", -15);
                eng.recordEcho("Robbed a dying deserter in the sleet");
                return "His fingers are too stiff to fight you off while you twist the humming brass seal from his gauntlet. By morning, only crows are left in the culvert.";
              }
            }
          ]
        },

        // 3. BORDER CROSSING (GENRE SHIFT!)
        {
          id: "core_border_wagons",
          title: "The Toll-Gate Wagons",
          milestone: true,
          weight: 26,
          req: (s) => s.turn >= 2,
          text: (s, eng) => {
            const cur = eng.expansions.findInRegistry("realms", s.realmId);
            return `A column of salt-wagons and hired crossbows stalls outside ${cur?.name}. Beyond the border posts, the country changes fast—gilded abbey hills one way, coal-smoke ports or bog-iron forts the other. The wagon-boss is short a guard.`;
          },
          choices: (s, eng) => {
            const others = eng.expansions.getRegistry("realms").filter((r) => r.id !== s.realmId);
            const destA = others[0];
            const destB = others[1] || others[0];
            const list = [];
            if (destA) {
              list.push({
                label: `Hire on and cross into ${destA.name}`,
                sub: destA.desc,
                effect: (st, e) => {
                  e.changeRealm(destA.id);
                  e.modifyStat("grit", 5);
                  return `You pack light and walk out past the toll-bars. Crossing into ${destA.name}, even the mud smells different—a new set of rules, and no one who knows your old mistakes.`;
                }
              });
            }
            if (destB && destB.id !== destA?.id) {
              list.push({
                label: `Take the other road toward ${destB.name}`,
                sub: destB.desc,
                effect: (st, e) => {
                  e.changeRealm(destB.id);
                  e.modifyStat("guile", 5);
                  return `Three weeks of bad stew and wet boots later, the milestones of ${destB.name} rise out of the fog.`;
                }
              });
            }
            list.push({
              label: "Stay put—you know the snakes here",
              sub: "Dig deeper roots in your current homeland",
              effect: (st, e) => {
                e.modifyStat("renown", 8);
                e.modifyStat("wealth", 6);
                return "Let restless fools chase greener hills. You stay behind and tighten your grip on what you already understand.";
              }
            });
            return list;
          }
        },

        // 4. PAYOFF: NORA RETURNS YEARS LATER
        {
          id: "core_nora_returns",
          title: "Old Debts in a Wet Taproom",
          milestone: true,
          weight: 45,
          req: (s) => s.turn >= 4 && (s.flags.saved_nora_youth || s.flags.betrayed_nora_youth),
          text: (s) => {
            if (s.flags.saved_nora_youth) {
              return `Years have put hard lines around Nora's eyes. She slides into your booth in a soaked wool coat—captain of a river-smuggling crew now. "Still owe you for that watchman's nose," she says, then drops her voice. "Customs trapped my boats upriver. Half my crew is feverish. Help me bust the chain-boom tonight?"`;
            }
            return `A dull click presses against the small of your back in a quiet taproom. It's Nora—older, carrying a pale lash-scar from jaw to ear courtesy of the bailiff's post years ago. "Funny who turns up," she whispers. "Give me one reason not to settle accounts before my ale gets warm."`;
          },
          choices: (s) => {
            if (s.flags.saved_nora_youth) {
              return [
                {
                  label: "Go with Nora and break the river chain",
                  sub: "Risk steel for the one person who stayed loyal",
                  effect: (st, eng) => {
                    eng.setFlag("nora_blood_oath", true);
                    eng.modifyStat("health", -12);
                    eng.modifyStat("might", 8);
                    eng.modifyStat("conviction", 12);
                    eng.updateBond("nora", {
                      role: "Sworn Friend",
                      trustDelta: 35,
                      memory: "You bled beside her to cut her crew loose.",
                      toast: "Nora won't ever forget tonight."
                    });
                    eng.recordEcho("Broke the river blockade with Nora");
                    return "Quarrels hiss off the timber pilings as you hack the winch-chain loose. A bolt grazes your shoulder, but both barges slip past the lanterns into open water.";
                  }
                },
                {
                  label: "Walk away—that boom is a death trap",
                  sub: "Keep your skin; kill your oldest bond",
                  effect: (st, eng) => {
                    eng.modifyStat("grit", 4);
                    eng.modifyStat("conviction", -10);
                    eng.updateBond("nora", {
                      status: "estranged",
                      trustDelta: -45,
                      memory: "You left her crew to rot at the chain-boom.",
                      toast: "Nora will remember that."
                    });
                    return "Her face goes flat. She sets a single worn silver mark on the damp table—your old half, paid back—and walks out into the rain without looking back.";
                  }
                }
              ];
            }
            return [
              {
                label: "Own what you did and slide half your coin across",
                sub: "Ugly, expensive shot at making it right",
                effect: (st, eng) => {
                  eng.modifyStat("wealth", -18);
                  eng.modifyStat("conviction", 14);
                  eng.updateBond("nora", {
                    status: "alive",
                    role: "Uneasy Truce",
                    trustDelta: 30,
                    memory: "You admitted the betrayal and paid blood-silver.",
                    toast: "Nora's grudge loosens—a fraction."
                  });
                  eng.recordEcho("Paid Nora blood-silver for your childhood betrayal");
                  return "The knife stays against your ribs for three slow breaths, then vanishes. She scoops the purse without smiling. 'Doesn't erase the scar,' she says, 'but you walk out.'";
                }
              },
              {
                label: "Upend the table and go for her wrist",
                sub: "Ugly taproom fight; someone bleeds out",
                effect: (st, eng) => {
                  const win = st.stats.might + st.stats.guile >= 38;
                  eng.modifyStat("health", win ? -10 : -24);
                  eng.modifyStat("conviction", -15);
                  if (win) {
                    eng.updateBond("nora", { status: "dead", trustDelta: -40, memory: "Killed in a taproom knife fight." });
                    eng.recordEcho("Killed Nora in a taproom brawl");
                    return "Chairs splinter and stoneware shatters. When the room freezes, Nora lies still in spilled stout. Nobody touches their mugs while you step over her.";
                  }
                  eng.modifyStat("wealth", -20);
                  eng.addTrait("Rib Scar");
                  return "She's meaner than you guessed. Her blade opens a neat line across your ribs, she strips your belt-purse, and slips into the alley fog.";
                }
              }
            ];
          }
        },

        // 5. PAYOFF: CAPTAIN HALLOWAY'S DEBT
        {
          id: "core_halloway_millbrook",
          title: "Smoke Over Millbrook",
          milestone: true,
          weight: 40,
          req: (s) => s.turn >= 5 && s.flags.harbored_halloway,
          text: () =>
            `At dusk, Captain Halloway rides into your camp—his left arm stiff and silver-banded where the rot finally stopped. "The Goldwall Chapter is marching at dawn to torch Millbrook," he says, voice dry as grit. "They claim two hedge-witches hide there. Eighty farmers don't care about politics. Help me get the families out, or help me burn the Chapter's supply train."`,
          choices: [
            {
              label: "Slip into Millbrook and get the families out before dawn",
              sub: "Save innocents; put your own neck on the block",
              effect: (s, eng) => {
                eng.modifyStat("health", -10);
                eng.modifyStat("conviction", 20);
                eng.modifyStat("affinity", 15);
                eng.modifyStat("renown", 15);
                eng.updateBond("halloway", {
                  trustDelta: 25,
                  memory: "Pulled the families of Millbrook out before the torches.",
                  toast: "Millbrook's survivors carry your name."
                });
                eng.recordEcho("Evacuated Millbrook before the Chapter burned it");
                return "You herd forty shivering farmers down the creek-bed while the thatch roofs go up orange behind the ridge. Every child makes it across the ford.";
              }
            },
            {
              label: "Hit the Chapter's supply wagons in the dark",
              sub: "Break the purge violently; make powerful enemies",
              effect: (s, eng) => {
                eng.setFlag("enemy_of_goldwall", true);
                eng.modifyStat("guile", 10);
                eng.modifyStat("renown", -15);
                eng.modifyStat("conviction", -12);
                eng.modifyStat("affinity", -12);
                eng.updateBond("halloway", {
                  trustDelta: 15,
                  memory: "Torched the Chapter's supply train together."
                });
                eng.recordEcho("Burned the Goldwall Chapter's supply train");
                return "Lamp-oil turns the supply camp into a furnace. Without powder or oats, the Chapter pulls back—and your description gets nailed to every Goldwall post.";
              }
            }
          ]
        },

        // 6. HIGH-MAGIC TEMPTATION: THE DROWNED BELL
        {
          id: "core_drowned_bell",
          title: "The Drowned Bell",
          weight: 22,
          req: (s) => s.turn >= 3,
          text: () =>
            `Dredgers hauling silt from a collapsed old-empire cistern drag up a cracked bronze bell covered in tiny ward-script. Even without a clapper it hums loud enough to rattle your molars—and the two men who touched it first won't stop bleeding from the nose.`,
          choices: [
            {
              label: "Lay your bare palm flat against the script",
              sub: "Raw spellcraft at a permanent bodily price",
              effect: (s, eng) => {
                eng.setFlag("touched_drowned_bell", true);
                eng.modifyStat("lore", 16);
                eng.modifyStat("health", -14);
                eng.modifyStat("affinity", -25);
                eng.addTrait("Bell-Burned Palm");
                eng.recordEcho("Took the old script from the Drowned Bell");
                return "Cold blue sparks crawl up your arm like ants. For two heartbeats you hear every ward-line humming beneath the county. When you let go, black bronze-script is branded into your skin.";
              }
            },
            {
              label: "Crack the bell with a sledge before it kills anyone else",
              sub: "Clean resolve; bury dangerous magic",
              effect: (s, eng) => {
                eng.modifyStat("might", 6);
                eng.modifyStat("grit", 10);
                eng.modifyStat("affinity", 20);
                eng.modifyStat("conviction", 10);
                return "Three heavy swings split the bronze with a wet shriek. The pressure behind everyone's eyes drops dead instantly.";
              }
            },
            {
              label: "Sell the cistern coordinates to a Brinewatch collector",
              sub: "Clean profit; somebody else's funeral",
              effect: (s, eng) => {
                eng.modifyStat("wealth", 24);
                eng.modifyStat("guile", 6);
                eng.modifyStat("conviction", -12);
                return "A veiled broker pays in heavy stamped bars. Two months later, word reaches you that his whole townhouse went quiet overnight—windows frosted shut from the inside.";
              }
            }
          ]
        },

        // 7. GRIMDARK SURVIVAL: FOUR LOAVES, SEVEN MOUTHS
        {
          id: "core_frost_cellar",
          title: "Four Loaves, Seven Mouths",
          milestone: true,
          weight: 24,
          req: (s) => s.turn >= 3,
          text: () =>
            `A black freeze locks the valley road for six weeks. Your cellar holds four days of rye bread and salt pork. Outside the barred storm-door, a baker and her little girl pound with frostbitten knuckles—while a bruised deserter inside draws a knife and swears nobody else eats his share.`,
          choices: [
            {
              label: "Unbar the door and face down the deserter",
              sub: "Risk getting cut to save strangers",
              effect: (s, eng) => {
                const tough = s.stats.might >= 25 || s.stats.grit >= 25;
                eng.modifyStat("health", tough ? -6 : -18);
                eng.modifyStat("conviction", 20);
                eng.modifyStat("renown", 12);
                eng.recordEcho("Shared the cellar rations during the Black Freeze");
                return tough
                  ? "You step nose-to-nose with him, hand steady on your belt. He blinks first and backs into the dark. Everyone starves a little, and everyone sees the thaw."
                  : "His knife catches your forearm before the others pile onto him. You ride out the freeze feverish and hollow-cheeked—but the kid makes it.";
              }
            },
            {
              label: "Leave the bar dropped; survive the week",
              sub: "Keep your health; live with the quiet",
              effect: (s, eng) => {
                eng.modifyStat("grit", 6);
                eng.modifyStat("conviction", -22);
                eng.modifyStat("affinity", -10);
                eng.recordEcho("Kept the cellar barred during the Black Freeze");
                return "The pounding slows around midnight, then stops altogether. Nobody in the cellar speaks a word until the snow melts.";
              }
            },
            {
              label: "Slip nightshade into the deserter's mug and open the door",
              sub: "Cold murder to buy a family's life",
              effect: (s, eng) => {
                eng.modifyStat("guile", 10);
                eng.modifyStat("affinity", -18);
                eng.modifyStat("conviction", -5);
                eng.recordEcho("Poisoned a cellar-mate to let a freezing family inside");
                return "He snores once and goes still. You pull the bar at midnight. The baker sobs her thanks, never asking why the man in the corner isn't breathing.";
              }
            }
          ]
        },

        // 8. LATE LIFE RECKONING
        {
          id: "core_old_bones",
          title: "Someone Asking How You Lived",
          milestone: true,
          weight: 35,
          req: (s, eng) => {
            const lin = eng.expansions.findInRegistry("lineages", s.lineageId);
            return s.age >= Math.floor((lin?.lifespan || 74) * 0.6);
          },
          text: (s) =>
            `Your knuckles swell before storms now. A runaway kid named Toby tracks you down at the edge of town, asking how you lasted so long ${s.echoes.length > 0 ? "with everything trailing behind your name" : "out here on the borders"}.`,
          choices: [
            {
              label: "Take Toby in and teach them what actually works",
              sub: "Leave something standing behind you",
              effect: (s, eng) => {
                eng.modifyStat("renown", 18);
                eng.modifyStat("conviction", 12);
                eng.updateBond("toby", {
                  name: "Toby",
                  role: "Apprentice",
                  trustDelta: 50,
                  memory: "You didn't turn them away when they asked to learn.",
                  toast: "Toby will carry what you taught them."
                });
                eng.recordEcho("Took Toby in and passed on your hard lessons");
                return "You spend the autumn showing them how to read a bad road, patch a wound, and tell the difference between a debt worth paying and a trap.";
              }
            },
            {
              label: "Show them your scars and tell them to run east",
              sub: "Blunt honesty",
              effect: (s, eng) => {
                eng.modifyStat("grit", 10);
                eng.modifyStat("conviction", -6);
                return "You roll up your sleeve, let them look at the old stitches, and shut the latch. Keeping them off your road might be the cleanest thing you ever did.";
              }
            }
          ]
        }
      ]
    }
  };

  /* ==========================================================================
     5. BUILT-IN SAMPLE EXPANSION: "THE REDWATER AGUE"
        Demonstrates:
          - New Homeland (redwater) & Mark of Birth (ague_survivor)
          - Live Choice Injection into Core's "Man in the Drainage Ditch"
          - Dynamic Clock Zooming to MONTHS (filter:timeStep)
          - Stat Delta Mutation while sick (filter:statDelta)
     ========================================================================== */
  const SAMPLE_REDWATER_EXPANSION = {
    id: "exp-redwater-ague",
    name: "Expansion: The Redwater Ague",
    version: "1.0.0",
    author: "Demo Pack",
    description:
      "Adds Redwater Basin, zooms the clock to MONTHS during a town quarantine, and injects a dark sawbones choice into Captain Halloway's event via GameBus.",
    content: {
      realms: [
        {
          id: "redwater",
          name: "Redwater Basin",
          desc: "Quarantine Horror — Chalk-crossed doors, vinegar masks, bell-carts, and black-market apothecaries.",
          bonuses: { grit: 10, lore: 6, health: -5, affinity: -15 }
        }
      ],
      omens: [
        {
          id: "ague_survivor",
          name: "Survived the Red Ague",
          desc: "Caught the fever at age three and lived; sawbones pay good coin for a drop of your blood.",
          bonuses: { grit: 8, health: 5, affinity: -10 }
        }
      ],
      storylets: [
        {
          id: "redwater_bell",
          title: "Chalk on the Doorframes",
          milestone: true,
          weight: 32,
          req: (s) => s.turn >= 2 && !s.flags.in_quarantine,
          text: () =>
            `The watch rings the brass sick-bell three times before sunrise. Heavy beams drop across the town gates—men are spitting red froth down by the tannery. Until the wardens break the seal, time slows to a crawl.`,
          choices: [
            {
              label: "Haul water and linen inside the fever house",
              sub: "Zooms clock to MONTHS · High standing, risk catching the Ague",
              effect: (s, eng) => {
                eng.setFlag("in_quarantine", true);
                eng.setFlag("infected_ague", true);
                eng.modifyStat("conviction", 15);
                eng.modifyStat("renown", 15);
                eng.addTrait("Red Ague");
                eng.recordEcho("Worked the fever house during the Redwater lockdown");
                return "You tie a vinegar rag across your nose and step into the coughing dark. By the third morning, your own spit tastes faintly of iron.";
              }
            },
            {
              label: "Hoard clean water and sell it by the cup",
              sub: "Zooms clock to MONTHS · Make a fortune off panic",
              effect: (s, eng) => {
                eng.setFlag("in_quarantine", true);
                eng.modifyStat("wealth", 25);
                eng.modifyStat("guile", 8);
                eng.modifyStat("conviction", -20);
                eng.recordEcho("Sold clean water at triple rate during quarantine");
                return "Thirsty neighbors pay in wedding bands. Your lockbox fills while the chalk crosses multiply up and down the lane.";
              }
            }
          ]
        },
        {
          id: "redwater_thaw",
          title: "Smoke From the Lime-Pits",
          milestone: true,
          weight: 60,
          req: (s) => Boolean(s.flags.in_quarantine),
          text: () =>
            `After long, bitter months behind bolted gates, the last fever cart rolls to the lime-pits and doesn't come back full. The wardens lift the iron bars—and a burnt-out apothecary offers you a bitter tonic to scour the last of the ague from your chest.`,
          choices: [
            {
              label: "Swallow the tonic and walk out the gates",
              sub: "Ends quarantine clock · Clear the Red Ague",
              effect: (s, eng) => {
                eng.setFlag("in_quarantine", false);
                eng.setFlag("infected_ague", false);
                eng.modifyStat("health", 10);
                eng.modifyStat("grit", 6);
                eng.recordEcho("Walked out alive when the Redwater quarantine broke");
                return "It tastes like lye and bitterroot, leaving you retching in the mud—then your lungs pull cold clean air for the first time in months.";
              }
            }
          ]
        }
      ]
    },

    // LIVE GAMEBUS INJECTION HOOKS (auto-cleaned when toggled OFF!)
    onEnable(bus) {
      // 1. Zoom the clock to 2-MONTH steps during lockdown
      bus.addFilter("filter:timeStep", (step, { state }) => {
        if (state.flags.in_quarantine) {
          return { amount: 2, unit: "months", reason: "Quarantine Lockdown" };
        }
        return step;
      });

      // 2. Inject a brand-new choice directly into Core's Captain Halloway event
      bus.addFilter("filter:storyletChoices", (choices, { storylet }) => {
        if (storylet.id === "core_halloway_ditch") {
          return [
            ...choices,
            {
              label: "Draw a phial of his marsh-rotted blood before slipping away",
              sub: "Injected by The Redwater Ague · Dark lore, cold pragmatism",
              injectedBy: "The Redwater Ague",
              effect: (s, eng) => {
                eng.setFlag("has_rot_phial", true);
                eng.modifyStat("lore", 14);
                eng.modifyStat("affinity", -22);
                eng.modifyStat("conviction", -15);
                eng.recordEcho("Drew a phial of living marsh-rot from Halloway");
                return "You cork the thick, dark sample in glass and vanish into the reeds. Even wrapped in wool, the phial stays uncomfortably warm against your ribs.";
              }
            }
          ];
        }
        return choices;
      });

      // 3. While infected with Red Ague, health hits sting 25% harder
      bus.addFilter("filter:statDelta", (delta, { stat, state }) => {
        if (stat === "health" && delta < 0 && state.flags.infected_ague) {
          return Math.round(delta * 1.25);
        }
        return delta;
      });
    }
  };

  /* ==========================================================================
     6. UI CONTROLLER (SUBSCRIBES TO GAMEBUS)
     ========================================================================== */
  class UIController {
    constructor(engine) {
      this.engine = engine;
      this.bus = engine.bus;
      this.el = {
        screenCreator: document.getElementById("screen-creator"),
        screenGame: document.getElementById("screen-game"),
        topbarStatus: document.getElementById("topbar-status"),
        hdrRealm: document.getElementById("hdr-realm"),
        hdrDate: document.getElementById("hdr-date"),
        btnNewLife: document.getElementById("btn-new-life"),
        expCountBadge: document.getElementById("exp-count-badge"),
        toastContainer: document.getElementById("memory-toast-container"),

        inputName: document.getElementById("input-name"),
        selectRealm: document.getElementById("select-realm"),
        selectLineage: document.getElementById("select-lineage"),
        selectUpbringing: document.getElementById("select-upbringing"),
        selectSpark: document.getElementById("select-spark"),
        selectOmen: document.getElementById("select-omen"),
        descRealm: document.getElementById("desc-realm"),
        descLineage: document.getElementById("desc-lineage"),
        descUpbringing: document.getElementById("desc-upbringing"),
        descSpark: document.getElementById("desc-spark"),
        descOmen: document.getElementById("desc-omen"),

        threadFeed: document.getElementById("thread-feed"),
        stagePanel: document.getElementById("stage-panel"),
        sbName: document.getElementById("sb-name"),
        sbAge: document.getElementById("sb-age"),
        sbMeta: document.getElementById("sb-meta"),
        sbOmen: document.getElementById("sb-omen"),
        sbVitals: document.getElementById("sb-vitals"),
        sbAttributes: document.getElementById("sb-attributes"),
        sbAxes: document.getElementById("sb-axes"),
        sbBonds: document.getElementById("sb-bonds"),
        sbEchoes: document.getElementById("sb-echoes"),

        modalExp: document.getElementById("modal-expansions"),
        expList: document.getElementById("expansion-list"),
        busLogList: document.getElementById("bus-log-list"),
        importInput: document.getElementById("import-json-input"),
        importStatus: document.getElementById("import-status")
      };

      this._bindDOM();
      this._bindBus();
      this.refreshCreatorOptions();
      this.randomizeCreator();
      this.renderExpansionModal();
    }

    _bindDOM() {
      document.getElementById("btn-random-name").addEventListener("click", () => {
        this.el.inputName.value = this.engine.generateRandomName();
      });

      document.getElementById("btn-randomize-all").addEventListener("click", () => {
        this.randomizeCreator();
      });

      document.getElementById("btn-start-life").addEventListener("click", () => {
        this.engine.createCharacter({
          name: this.el.inputName.value,
          realmId: this.el.selectRealm.value,
          lineageId: this.el.selectLineage.value,
          upbringingId: this.el.selectUpbringing.value,
          sparkId: this.el.selectSpark.value,
          omenId: this.el.selectOmen.value
        });
      });

      this.el.btnNewLife.addEventListener("click", () => {
        this.el.screenGame.hidden = true;
        this.el.topbarStatus.hidden = true;
        this.el.btnNewLife.hidden = true;
        this.el.screenCreator.hidden = false;
        this.refreshCreatorOptions();
      });

      const bindDesc = (sel, descEl, regType, updateTheme = false) => {
        sel.addEventListener("change", () => {
          const item = this.engine.expansions.findInRegistry(regType, sel.value);
          descEl.textContent = item?.desc || "";
          if (updateTheme && item) {
            document.documentElement.setAttribute("data-realm", item.id);
          }
        });
      };
      bindDesc(this.el.selectRealm, this.el.descRealm, "realms", true);
      bindDesc(this.el.selectLineage, this.el.descLineage, "lineages");
      bindDesc(this.el.selectUpbringing, this.el.descUpbringing, "upbringings");
      bindDesc(this.el.selectSpark, this.el.descSpark, "sparks");
      bindDesc(this.el.selectOmen, this.el.descOmen, "omens");

      document.getElementById("btn-open-expansions").addEventListener("click", () => {
        this.renderExpansionModal();
        this.el.modalExp.hidden = false;
      });
      document.getElementById("btn-close-expansions").addEventListener("click", () => {
        this.el.modalExp.hidden = true;
      });
      this.el.modalExp.addEventListener("click", (e) => {
        if (e.target === this.el.modalExp) this.el.modalExp.hidden = true;
      });

      document.querySelectorAll(".tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
          document.querySelectorAll(".tab-pane").forEach((p) => p.classList.remove("active"));
          btn.classList.add("active");
          document.getElementById(btn.dataset.tab).classList.add("active");
          if (btn.dataset.tab === "tab-bus") this.renderBusLog();
        });
      });

      document.getElementById("btn-clear-bus").addEventListener("click", () => {
        this.bus.log = [];
        this.renderBusLog();
      });

      document.getElementById("btn-load-sample-json").addEventListener("click", () => {
        this.el.importInput.value = JSON.stringify(
          {
            id: "pack-kettle-raiders",
            name: "Kettle-Rig Raiders of Brinewatch",
            version: "1.0.0",
            author: "You",
            description: "Adds a coal-barge raider event and injects a stowaway option into Core's Toll-Gate Wagons.",
            content: {
              storylets: [
                {
                  id: "kettle_rig_drop",
                  title: "Grapples Through the Fog",
                  weight: 35,
                  requires: { minAge: 12 },
                  text: "A soot-blackened air-barge drops out of the low cloud deck above the ridge, boiler hissing. A deckhand leans over the brass rail with a rope-ladder and a crooked grin.",
                  choices: [
                    {
                      label: "Catch the ladder and sign on with the rig",
                      sub: "Head straight for the Brinewatch docks",
                      effects: {
                        stats: { guile: 8, wealth: 12, renown: 5 },
                        changeRealm: "brinewatch",
                        echo: "Climbed aboard a Brinewatch kettle-rig mid-storm"
                      },
                      outcome: "Coal smoke stings your eyes as the barge climbs back into the overcast. Down below, every border wall looks small."
                    }
                  ]
                }
              ]
            },
            injectChoices: [
              {
                targetStorylet: "core_border_wagons",
                choice: {
                  label: "Stow away on a coal-barge bound for Brinewatch instead",
                  sub: "Injected by Kettle-Rig Raiders JSON Pack",
                  effects: {
                    stats: { guile: 6, wealth: 8 },
                    changeRealm: "brinewatch",
                    echo: "Stowed away on a Brinewatch coal-barge"
                  },
                  outcome: "You wedge yourself behind the ballast sacks while the mooring lines snap free, watching the toll-gate vanish in the fog."
                }
              }
            ]
          },
          null,
          2
        );
      });

      document.getElementById("btn-import-json").addEventListener("click", () => {
        try {
          const pack = this.engine.expansions.importFromJSON(this.el.importInput.value);
          this.el.importStatus.style.color = "var(--success)";
          this.el.importStatus.textContent = `✓ Registered & enabled "${pack.name}" (${pack.id})!`;
          this.renderExpansionModal();
        } catch (err) {
          this.el.importStatus.style.color = "var(--danger)";
          this.el.importStatus.textContent = `✕ Import failed: ${err.message}`;
        }
      });
    }

    _bindBus() {
      this.bus.on("character:created", () => {
        this.el.screenCreator.hidden = true;
        this.el.screenGame.hidden = false;
        this.el.topbarStatus.hidden = false;
        this.el.btnNewLife.hidden = false;
        this.renderAllGameUI();
      });

      this.bus.on("storylet:presented", () => this.renderAllGameUI());
      this.bus.on("choice:resolved", () => this.renderAllGameUI());
      this.bus.on("character:died", () => this.renderAllGameUI());
      this.bus.on("region:changed", ({ to }) => {
        document.documentElement.setAttribute("data-realm", to);
      });

      this.bus.on("memory:recorded", ({ text }) => {
        this.showMemoryToast(text);
      });

      this.bus.on("expansion:toggled", () => {
        this.refreshCreatorOptions();
        this.renderExpansionModal();
        if (this.engine.state) this.renderAllGameUI();
      });

      this.bus.on("expansion:registered", () => {
        this.updateExpansionBadge();
      });
    }

    refreshCreatorOptions() {
      const populate = (sel, descEl, regType) => {
        const prev = sel.value;
        const items = this.engine.expansions.getRegistry(regType);
        sel.innerHTML = items
          .map((it) => `<option value="${escapeHTML(it.id)}">${escapeHTML(it.name)}</option>`)
          .join("");
        if (items.some((i) => i.id === prev)) sel.value = prev;
        const active = items.find((i) => i.id === sel.value) || items[0];
        if (descEl) descEl.textContent = active?.desc || "";
      };

      populate(this.el.selectRealm, this.el.descRealm, "realms");
      populate(this.el.selectLineage, this.el.descLineage, "lineages");
      populate(this.el.selectUpbringing, this.el.descUpbringing, "upbringings");
      populate(this.el.selectSpark, this.el.descSpark, "sparks");
      populate(this.el.selectOmen, this.el.descOmen, "omens");
      this.updateExpansionBadge();
    }

    randomizeCreator() {
      this.el.inputName.value = this.engine.generateRandomName();
      [
        this.el.selectRealm,
        this.el.selectLineage,
        this.el.selectUpbringing,
        this.el.selectSpark,
        this.el.selectOmen
      ].forEach((sel) => {
        if (sel.options.length > 0) {
          sel.selectedIndex = Math.floor(Math.random() * sel.options.length);
          sel.dispatchEvent(new Event("change"));
        }
      });
    }

    showMemoryToast(text) {
      const toast = document.createElement("div");
      toast.className = "memory-toast";
      toast.textContent = text;
      this.el.toastContainer.appendChild(toast);
      setTimeout(() => toast.remove(), 4800);
    }

    updateExpansionBadge() {
      const enabledCount = this.engine.expansions.getAllPacks().filter((p) => p.enabled).length;
      this.el.expCountBadge.textContent = enabledCount;
    }

    renderAllGameUI() {
      const s = this.engine.state;
      if (!s) return;

      document.documentElement.setAttribute("data-realm", s.realmId);
      const realm = this.engine.expansions.findInRegistry("realms", s.realmId);
      const lineage = this.engine.expansions.findInRegistry("lineages", s.lineageId);
      const upbringing = this.engine.expansions.findInRegistry("upbringings", s.upbringingId);
      const spark = this.engine.expansions.findInRegistry("sparks", s.sparkId);
      const omen = this.engine.expansions.findInRegistry("omens", s.omenId);

      // Topbar
      this.el.hdrRealm.textContent = realm?.name || s.realmId;
      this.el.hdrDate.textContent = `Year ${s.calendar.year} · Month ${s.calendar.month} · Day ${s.calendar.day}`;

      // Sidebar Identity
      this.el.sbName.textContent = s.name;
      this.el.sbAge.textContent = s.alive ? `Age ${s.age}` : `Died at ${s.age}`;
      this.el.sbMeta.textContent = `${lineage?.name} · ${upbringing?.name} · ${spark?.name}`;
      this.el.sbOmen.textContent = `Mark: ${omen?.name}`;

      // Body & Standing
      const renownPct = clamp(((s.stats.renown + 100) / 200) * 100, 0, 100);
      this.el.sbVitals.innerHTML = `
        <div class="stat-row">
          <div class="stat-label"><span>Health</span><span>${s.stats.health}/100</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${s.stats.health}%;background:var(--danger)"></div></div>
        </div>
        <div class="stat-row">
          <div class="stat-label"><span>Coin</span><span>${s.stats.wealth}/100</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${s.stats.wealth}%;background:var(--accent)"></div></div>
        </div>
        <div class="stat-row">
          <div class="stat-label"><span>Standing</span><span>${s.stats.renown > 0 ? "+" : ""}${s.stats.renown}</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${renownPct}%;background:var(--arcane)"></div></div>
        </div>
      `;

      // Capabilities
      this.el.sbAttributes.innerHTML = [
        ["Might", s.stats.might],
        ["Lore", s.stats.lore],
        ["Guile", s.stats.guile],
        ["Grit", s.stats.grit]
      ]
        .map(([k, v]) => `<div class="attr-box"><span>${k}</span><span class="attr-val">${v}</span></div>`)
        .join("");

      // Temperament Axes
      const convPos = clamp(((s.stats.conviction + 100) / 200) * 100, 4, 96);
      const affPos = clamp(((s.stats.affinity + 100) / 200) * 100, 4, 96);
      this.el.sbAxes.innerHTML = `
        <div class="axis-item">
          <div class="axis-labels"><span>Ruthless</span><span>Merciful</span></div>
          <div class="axis-track"><div class="axis-marker" style="left:${convPos}%"></div></div>
        </div>
        <div class="axis-item">
          <div class="axis-labels"><span>Dark</span><span>Bright</span></div>
          <div class="axis-track"><div class="axis-marker" style="left:${affPos}%"></div></div>
        </div>
      `;

      // People
      const bonds = Object.values(s.relationships);
      if (bonds.length === 0) {
        this.el.sbBonds.innerHTML = `<p class="muted">No one owes you anything yet.</p>`;
      } else {
        this.el.sbBonds.innerHTML = bonds
          .map(
            (b) => `
            <div class="bond-card">
              <div class="bond-top">
                <strong>${escapeHTML(b.name)}</strong>
                <span class="bond-status ${b.status}">${escapeHTML(b.status)} · ${b.trust >= 0 ? "+" : ""}${b.trust}</span>
              </div>
              <div class="muted" style="font-size:0.75rem">${escapeHTML(b.role)}</div>
              ${b.memories[0] ? `<div class="bond-mem">"${escapeHTML(b.memories[0])}"</div>` : ""}
            </div>`
          )
          .join("");
      }

      // What Followed You (Scars + Echoes)
      const trailItems = [
        ...s.scars.map((sc) => `Scar / Mark: ${sc}`),
        ...s.echoes
      ];
      if (trailItems.length === 0) {
        this.el.sbEchoes.innerHTML = `<p class="muted">Clean hands—for now.</p>`;
      } else {
        this.el.sbEchoes.innerHTML = trailItems
          .map((item) => `<div class="echo-pill">${escapeHTML(item)}</div>`)
          .join("");
      }

      // Thread Feed
      this.el.threadFeed.innerHTML = s.thread
        .map(
          (entry) => `
          <article class="thread-entry ${entry.milestone ? "entry-milestone" : ""} ${entry.isDeath ? "entry-death" : ""}">
            <div class="entry-meta">
              <span>Age ${entry.age} · ${escapeHTML(entry.dateStr)}</span>
              <span>${escapeHTML(entry.realmName)}</span>
            </div>
            <div class="entry-title">${escapeHTML(entry.title)}</div>
            <p class="entry-text">${escapeHTML(entry.text)}</p>
            ${entry.choiceLabel ? `<div class="entry-choice-tag">Chosen: ${escapeHTML(entry.choiceLabel)}</div>` : ""}
            ${
              entry.deltas && entry.deltas.length
                ? `<div class="entry-deltas">${entry.deltas
                    .map((d) => `<span class="delta-chip ${d.type}">${escapeHTML(d.label)}</span>`)
                    .join("")}</div>`
                : ""
            }
          </article>`
        )
        .join("");

      this.el.threadFeed.scrollTop = this.el.threadFeed.scrollHeight;

      this.renderStagePanel();
    }

    renderStagePanel() {
      const s = this.engine.state;
      const st = this.engine.activeStorylet;

      if (!s.alive) {
        this.el.stagePanel.innerHTML = `
          <div class="step-box">
            <div>
              <h3 class="stage-title">Thread Snapped</h3>
              <p>Lasted ${s.turn} turns across the borderlands. Left ${s.echoes.length} echoes behind.</p>
            </div>
            <button class="btn btn-primary" id="btn-dead-restart">Start Another Thread →</button>
          </div>`;
        document.getElementById("btn-dead-restart").addEventListener("click", () => {
          this.el.btnNewLife.click();
        });
        return;
      }

      if (st) {
        this.el.stagePanel.innerHTML = `
          <div class="stage-header">
            <h3 class="stage-title">${escapeHTML(st.title)}</h3>
            <span class="stage-pack-tag">${escapeHTML(st.packName || "Core")}</span>
          </div>
          <p class="stage-body">${escapeHTML(st.resolvedText)}</p>
          <div class="choices-list" id="active-choices-list"></div>
        `;

        const listEl = document.getElementById("active-choices-list");
        this.engine.activeChoices.forEach((choice, idx) => {
          const btn = document.createElement("button");
          btn.className = `choice-btn ${choice.injectedBy ? "injected-choice" : ""}`;
          btn.innerHTML = `
            <div class="choice-label-row">
              <span>${escapeHTML(choice.label)}</span>
              ${choice.injectedBy ? `<span class="stage-pack-tag">❖ ${escapeHTML(choice.injectedBy)}</span>` : ""}
            </div>
            ${choice.sub ? `<span class="choice-sub">${escapeHTML(choice.sub)}</span>` : ""}
          `;
          btn.addEventListener("click", () => this.engine.chooseOption(idx));
          listEl.appendChild(btn);
        });
      } else {
        const nextStep = this.engine.calculateNextTimeStep();
        const reasonTag = nextStep.reason ? ` (${nextStep.reason})` : "";
        this.el.stagePanel.innerHTML = `
          <div class="step-box">
            <div>
              <h3 class="stage-title">Time Moves On</h3>
              <p>Next step: <strong>+${nextStep.amount} ${escapeHTML(nextStep.unit)}</strong>${escapeHTML(reasonTag)}</p>
            </div>
            <button class="btn btn-primary" id="btn-advance-time">Step Forward (+${nextStep.amount} ${escapeHTML(nextStep.unit)}) →</button>
          </div>
        `;
        document.getElementById("btn-advance-time").addEventListener("click", () => {
          this.engine.advanceTime();
        });
      }
    }

    renderExpansionModal() {
      this.updateExpansionBadge();
      const packs = this.engine.expansions.getAllPacks();

      this.el.expList.innerHTML = packs
        .map((p) => {
          const hooks = this.bus.countHooksForOwner(p.id);
          return `
            <div class="exp-card ${p.enabled ? "enabled" : ""}">
              <div>
                <div class="exp-title">${escapeHTML(p.name)}</div>
                <div class="exp-meta">ID: ${escapeHTML(p.id)} · v${escapeHTML(p.version)} · by ${escapeHTML(p.author)}</div>
                <p class="muted">${escapeHTML(p.description)}</p>
                <div class="exp-stats">
                  <span class="delta-chip">${p.content.storylets.length} Storylets</span>
                  <span class="delta-chip">${p.content.realms.length} Homelands</span>
                  <span class="delta-chip">${p.content.lineages.length} Folk</span>
                  <span class="delta-chip echo">${hooks} Active Bus Hooks</span>
                </div>
              </div>
              <div>
                ${
                  p.locked
                    ? `<span class="badge">Core Locked</span>`
                    : `<button class="btn btn-sm ${p.enabled ? "btn-primary" : "btn-secondary"}" data-toggle-pack="${escapeHTML(p.id)}">
                         ${p.enabled ? "Enabled" : "Disabled"}
                       </button>`
                }
              </div>
            </div>`;
        })
        .join("");

      this.el.expList.querySelectorAll("[data-toggle-pack]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.togglePack;
          const pack = this.engine.expansions.packs.get(id);
          if (pack) this.engine.expansions.toggle(id, !pack.enabled);
        });
      });

      this.renderBusLog();
    }

    renderBusLog() {
      if (this.bus.log.length === 0) {
        this.el.busLogList.innerHTML = `<p class="muted">No bus activity recorded yet.</p>`;
        return;
      }
      this.el.busLogList.innerHTML = this.bus.log
        .map(
          (entry) => `
          <div class="bus-entry">
            <span class="muted">[${escapeHTML(entry.time)}]</span>
            <span class="bus-kind">${escapeHTML(entry.kind)}</span>
            <strong>${escapeHTML(entry.name)}</strong>
            <span class="bus-owner">(${escapeHTML(entry.owner)})</span>
            ${entry.detail ? ` — ${escapeHTML(entry.detail)}` : ""}
          </div>`
        )
        .join("");
    }
  }

  /* ==========================================================================
     BOOTSTRAP & EXPOSE GLOBAL API FOR EXTERNAL EXPANSION SCRIPTS
     ========================================================================== */
  const engine = new GameEngine();

  engine.expansions.register(CORE_THREADS_PACK, { enabled: true, locked: true });
  engine.expansions.register(SAMPLE_REDWATER_EXPANSION, { enabled: true, locked: false });

  // External <script src="expansions/my-pack.js"> files register via:
  //   window.Threads.expansions.register({ ... })
  global.Threads = engine;

  document.addEventListener("DOMContentLoaded", () => {
    engine.ui = new UIController(engine);
    engine.bus.emit("engine:ready", { summary: "Threads Engine v0.1 initialized" });
  });
})(window);
