/* ============================================================================
   THREADS — EXPANSION STARTER TEMPLATE
   How to use:
     1. Copy this file to expansions/my-pack.js
     2. Change `id`, `name`, and fill in your content / bus hooks
     3. Add <script src="expansions/my-pack.js"></script> in index.html
        right above engine/boot.js
   ============================================================================ */

(function (global) {
  "use strict";

  const MY_EXPANSION_PACK = {
    id: "exp-my-pack",
    name: "Expansion: My Pack Title",
    version: "1.0.0",
    author: "Your Name",
    requiresPacks: ["core-threads"],
    description: "Short summary shown in the Expansion Manager.",

    /* ------------------------------------------------------------------------
       CONTENT BUCKETS (include only what you need; custom buckets allowed too!)
       ------------------------------------------------------------------------ */
    content: {
      // Optional new homeland (includes inline `theme` so you don't even have to edit CSS!)
      realms: [
        /*
        {
          id: "soot_basin",
          name: "The Soot Basin",
          desc: "Foundry valleys and ash-choked rail bridges.",
          bonuses: { might: 6, wealth: 8 },
          theme: {
            accent: "#d97742",
            soft: "rgba(217, 119, 66, 0.14)",
            border: "rgba(217, 119, 66, 0.38)",
            glow: "rgba(217, 119, 66, 0.10)"
          }
        }
        */
      ],

      lineages: [],
      upbringings: [],
      sparks: [],
      omens: [],
      firstNames: [],
      lastNames: [],

      // Reusable NPCs (auto-loaded by engine.updateBond("npc_id", ...))
      cast: [
        /*
        { id: "marshal_voss", name: "Marshal Voss", role: "Border Officer", baseTrust: 0 }
        */
      ],

      storylets: [
        /*
        {
          id: "mypack_first_event",
          title: "Event Title",
          milestone: false,     // true = gold left border in the chronicle
          once: true,           // false = repeatable (pair with maxTimes)
          queuedOnly: false,    // true = only triggers via engine.queueStorylet(id, delay)
          weight: 20,
          req: (state, engine) => state.turn >= 2,
          text: (state, engine) => `Dynamic prose for ${state.name}...`,
          choices: [
            {
              label: "Choice headline",
              sub: "Hint or consequence preview",
              effect: (state, engine) => {
                // Persistent per-pack storage (auto-saves with localStorage!):
                // const data = engine.getPackData("exp-my-pack", { favors: 0 });
                // data.favors += 1;

                engine.modifyStat("grit", 5);
                engine.recordEcho("Someone will remember that.");
                // engine.queueStorylet("mypack_followup", 3);
                return "Outcome paragraph logged to the chronicle.";
              }
            }
          ]
        }
        */
      ]
    },

    /* ------------------------------------------------------------------------
       DECLARATIVE CHOICE INJECTION (optional — no code needed!)
       ------------------------------------------------------------------------ */
    injectChoices: [
      /*
      {
        targetStorylet: "core_border_wagons", // or "*" for every storylet
        requires: { minStat: { guile: 20 } },
        choice: {
          label: "Injected choice label",
          sub: "Added by My Pack",
          effects: {
            stats: { wealth: 10 },
            echo: "Used a secret route"
          },
          outcome: "You slip past the toll-bars unseen."
        }
      }
      */
    ],

    /* ------------------------------------------------------------------------
       LIVE GAMEBUS HOOKS (automatically torn down when pack is toggled OFF!)
       Available Filters:
         - filter:openingText      (text, { state, realm, lineage, ... })
         - filter:timeStep         ({ amount, unit, reason }, { state, engine })
         - filter:storyletPool     (candidates[], { state, engine })
         - filter:storyletChoices  (choices[], { storylet, state, engine })
         - filter:narrativeText    (text, { storylet, choice, state })
         - filter:statDelta        (delta, { stat, state, source })
         - filter:fallbackStorylet (storylet, { state, realm })
         - filter:sidebarPanels    (panels[], { state, engine })

       Available Events:
         - engine:ready, expansion:registered, expansion:toggled
         - character:created, character:died, game:saved, game:loaded
         - turn:before, turn:after, time:advanced
         - storylet:presented, storylet:queued, choice:resolved
         - stat:changed, region:changed, memory:recorded
       ------------------------------------------------------------------------ */
    onEnable(bus, engine) {
      // Example: listen to every region crossing
      // bus.on("region:changed", ({ to }) => { ... });
    },

    onDisable(engine) {
      // Scoped bus hooks are removed automatically; use this only for custom cleanup.
    }
  };

  // Uncomment when ready to activate your copy:
  // global.Threads.expansions.register(MY_EXPANSION_PACK, { enabled: true, locked: false });
})(window);
