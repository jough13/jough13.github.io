/* ============================================================================
   THREADS — ENGINE / EXPANSION MANAGER
   Zero lore. Manages modular content packs, dynamic registries, live toggles,
   scoped GameBus hooks, and runtime JSON pack imports.
   ============================================================================ */

(function (global) {
  "use strict";

  const ThreadsCore = (global.ThreadsCore = global.ThreadsCore || {});

  class ExpansionManager {
    constructor(bus, engine) {
      this.bus = bus;
      this.engine = engine;
      this.packs = new Map(); // packId -> packRecord
    }

    register(packDef, { enabled = true, locked = false } = {}) {
      if (!packDef || !packDef.id || !packDef.name) {
        throw new Error("Expansion pack requires at least an 'id' and 'name'.");
      }

      // If re-registering an existing pack, cleanly tear down its previous hooks
      if (this.packs.has(packDef.id)) {
        this.toggle(packDef.id, false);
      }

      // Dynamic content normalization: accepts any array bucket (realms, lineages,
      // storylets, cast, firstNames, factions, items, etc.)
      const normalizedContent = {};
      const rawContent = packDef.content || {};
      for (const [bucket, items] of Object.entries(rawContent)) {
        if (!Array.isArray(items)) continue;
        if (bucket === "storylets") {
          normalizedContent[bucket] = items.map((s) => ({
            ...s,
            packId: packDef.id,
            packName: packDef.name
          }));
        } else {
          normalizedContent[bucket] = [...items];
        }
      }

      const record = {
        id: packDef.id,
        name: packDef.name,
        version: packDef.version || "1.0.0",
        author: packDef.author || "Unknown",
        description: packDef.description || "",
        requiresPacks: Array.isArray(packDef.requiresPacks) ? packDef.requiresPacks : [],
        locked,
        enabled: false,
        content: normalizedContent,
        injectChoices: Array.isArray(packDef.injectChoices) ? packDef.injectChoices : [],
        onEnable: typeof packDef.onEnable === "function" ? packDef.onEnable : null,
        onDisable: typeof packDef.onDisable === "function" ? packDef.onDisable : null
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
        // Verify pack dependencies if declared
        for (const depId of pack.requiresPacks) {
          const dep = this.packs.get(depId);
          if (!dep || !dep.enabled) {
            throw new Error(`Pack "${pack.name}" requires "${depId}" to be enabled first.`);
          }
        }

        pack.enabled = true;
        const scopedBus = this.bus.createScopedBus(pack.id);

        // Bind declarative choice injections automatically (works for both JS & JSON packs)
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

        if (pack.onEnable) {
          pack.onEnable(scopedBus, this.engine);
        }
      } else {
        pack.enabled = false;
        if (pack.onDisable) {
          try {
            pack.onDisable(this.engine);
          } catch (err) {
            console.error(`[ExpansionManager] onDisable error in "${pack.id}":`, err);
          }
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

    getEnabledPackIds() {
      return this.getAllPacks()
        .filter((p) => p.enabled)
        .map((p) => p.id);
    }

    getRegistry(type) {
      const result = [];
      for (const pack of this.packs.values()) {
        if (!pack.enabled) continue;
        if (pack.content[type]) {
          result.push(...pack.content[type]);
        }
      }
      return result;
    }

    findInRegistry(type, id) {
      return this.getRegistry(type).find((item) => item.id === id) || null;
    }

    getBucketCount(packId, type) {
      const pack = this.packs.get(packId);
      return pack?.content?.[type]?.length || 0;
    }

    importFromJSON(jsonText) {
      const parsed = JSON.parse(jsonText);
      return this.register(parsed, { enabled: true, locked: false });
    }
  }

  ThreadsCore.ExpansionManager = ExpansionManager;
})(window);
