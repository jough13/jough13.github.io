/* ============================================================================
   THREADS — ENGINE / GAMEBUS
   Zero lore. Pure event + priority injection pipeline with scoped cleanup.
   ============================================================================ */

(function (global) {
  "use strict";

  const ThreadsCore = (global.ThreadsCore = global.ThreadsCore || {});

  /* Shared tiny utilities for engine & content modules */
  ThreadsCore.utils = {
    clamp(n, min, max) {
      return Math.max(min, Math.min(max, n));
    },
    pickRandom(arr) {
      if (!arr || arr.length === 0) return null;
      return arr[Math.floor(Math.random() * arr.length)];
    },
    escapeHTML(str) {
      return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    },
    deepClone(obj) {
      return JSON.parse(JSON.stringify(obj));
    }
  };

  class GameBus {
    constructor() {
      this.listeners = new Map(); // event -> [{ handler, priority, owner, once }]
      this.filters = new Map();   // hook  -> [{ handler, priority, owner }]
      this.log = [];              // rolling inspector log
      this.maxLog = 100;
    }

    _record(kind, name, detail = "", owner = "engine") {
      this.log.unshift({
        time: new Date().toLocaleTimeString(),
        kind,
        name,
        owner,
        detail: typeof detail === "string" ? detail : ""
      });
      if (this.log.length > this.maxLog) this.log.pop();
    }

    clearLog() {
      this.log = [];
    }

    on(event, handler, { priority = 10, owner = "core", once = false } = {}) {
      if (typeof handler !== "function") return () => {};
      if (!this.listeners.has(event)) this.listeners.set(event, []);
      const list = this.listeners.get(event);
      list.push({ handler, priority, owner, once });
      list.sort((a, b) => a.priority - b.priority);
      return () => this.off(event, handler);
    }

    once(event, handler, opts = {}) {
      return this.on(event, handler, { ...opts, once: true });
    }

    off(event, handler) {
      const list = this.listeners.get(event);
      if (!list) return;
      this.listeners.set(
        event,
        list.filter((entry) => entry.handler !== handler)
      );
    }

    emit(event, payload = {}) {
      this._record("EVENT", event, payload?.summary || "", payload?.source || "engine");

      const runList = (eventKey, arg) => {
        const list = this.listeners.get(eventKey);
        if (!list || list.length === 0) return;
        for (const entry of [...list]) {
          try {
            entry.handler(arg);
          } catch (err) {
            console.error(`[GameBus] Listener error on "${eventKey}" (${entry.owner}):`, err);
          }
          if (entry.once) this.off(eventKey, entry.handler);
        }
      };

      runList(event, payload);
      if (event !== "*") {
        runList("*", { event, payload });
      }
    }

    addFilter(hook, handler, { priority = 10, owner = "core" } = {}) {
      if (typeof handler !== "function") return () => {};
      if (!this.filters.has(hook)) this.filters.set(hook, []);
      const list = this.filters.get(hook);
      list.push({ handler, priority, owner });
      list.sort((a, b) => a.priority - b.priority);
      return () => this.removeFilter(hook, handler);
    }

    removeFilter(hook, handler) {
      const list = this.filters.get(hook);
      if (!list) return;
      this.filters.set(
        hook,
        list.filter((entry) => entry.handler !== handler)
      );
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
          console.error(`[GameBus] Filter error on "${hook}" (${entry.owner}):`, err);
        }
      }
      return val;
    }

    // Strips every listener & filter owned by an expansion pack when disabled
    removeByOwner(owner) {
      for (const [event, list] of this.listeners.entries()) {
        this.listeners.set(
          event,
          list.filter((e) => e.owner !== owner)
        );
      }
      for (const [hook, list] of this.filters.entries()) {
        this.filters.set(
          hook,
          list.filter((e) => e.owner !== owner)
        );
      }
      this._record("CLEANUP", "owner:unbind", `Removed all hooks for ${owner}`, owner);
    }

    // Scoped proxy handed to expansions so toggling OFF never leaks hooks
    createScopedBus(owner) {
      return {
        on: (event, handler, opts = {}) => this.on(event, handler, { ...opts, owner }),
        once: (event, handler, opts = {}) => this.once(event, handler, { ...opts, owner }),
        emit: (event, payload = {}) => this.emit(event, { ...payload, source: owner }),
        addFilter: (hook, handler, opts = {}) => this.addFilter(hook, handler, { ...opts, owner })
      };
    }

    countHooksForOwner(owner) {
      let count = 0;
      for (const list of this.listeners.values()) {
        count += list.filter((e) => e.owner === owner).length;
      }
      for (const list of this.filters.values()) {
        count += list.filter((e) => e.owner === owner).length;
      }
      return count;
    }
  }

  ThreadsCore.GameBus = GameBus;
})(window);
