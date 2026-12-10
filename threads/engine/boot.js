/* ============================================================================
   THREADS — ENGINE / BOOTSTRAPPER
   Loaded last in index.html after all content/* and expansions/* packs register.
   ============================================================================ */

(function (global) {
  "use strict";

  function bootThreads() {
    const engine = global.Threads;
    const ThreadsCore = global.ThreadsCore;

    if (!engine || !ThreadsCore?.UIController) {
      console.error("[Threads] Boot failed: missing engine or UIController.");
      return;
    }

    engine.ui = new ThreadsCore.UIController(engine);

    const packCount = engine.expansions.getAllPacks().length;
    const storyletCount = engine.expansions.getRegistry("storylets").length;

    engine.bus.emit("engine:ready", {
      packCount,
      storyletCount,
      summary: `Threads booted (${packCount} packs, ${storyletCount} storylets)`
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootThreads);
  } else {
    bootThreads();
  }
})(window);
