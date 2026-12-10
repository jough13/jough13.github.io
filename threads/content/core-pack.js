/* ============================================================================
   THREADS — CONTENT / CORE PACK ASSEMBLER
   Bundles all content/* modules and registers the locked base world pack.
   ============================================================================ */

(function (global) {
  "use strict";

  const ThreadsContent = global.ThreadsContent || {};
  const world = ThreadsContent.world || {};

  const CORE_PACK = {
    id: "core-threads",
    name: "Core: Threads",
    version: "0.2.0",
    author: "Core",
    description:
      "Base borderlands world: 5 homelands, 5 folk, recurring companions who keep score, and delayed Walking Dead–style fallout.",
    content: {
      realms: world.realms || [],
      lineages: world.lineages || [],
      upbringings: world.upbringings || [],
      sparks: world.sparks || [],
      omens: world.omens || [],
      firstNames: world.firstNames || [],
      lastNames: world.lastNames || [],
      cast: world.cast || [],
      storylets: [
        ...(ThreadsContent.storyletsEarly || []),
        ...(ThreadsContent.storyletsLife || [])
        // Add future core storylet files right here:
        // ...(ThreadsContent.storyletsGoldwall || []),
      ]
    }
  };

  global.Threads.expansions.register(CORE_PACK, { enabled: true, locked: true });
})(window);
