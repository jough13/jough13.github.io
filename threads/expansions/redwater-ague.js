/* ============================================================================
   THREADS — EXPANSION PACK: THE REDWATER AGUE
   Standalone drop-in expansion demonstrating:
     - Adding a new Homeland & Mark of Birth
     - Queued multi-turn story arc (queueStorylet)
     - Clock Zooming to MONTHS (filter:timeStep)
     - Injecting choices into Core storylets (filter:storyletChoices)
     - Mutating stat losses while sick (filter:statDelta)
     - Injecting a custom sidebar status widget (filter:sidebarPanels)
   ============================================================================ */

(function (global) {
  "use strict";

  const REDWATER_PACK = {
    id: "exp-redwater-ague",
    name: "Expansion: The Redwater Ague",
    version: "1.1.0",
    author: "Demo Pack",
    requiresPacks: ["core-threads"],
    description:
      "Adds Redwater Basin, zooms the clock to MONTHS during a town lockdown, injects a sawbones choice into Captain Halloway's event, and mounts a live Contagion widget in the sidebar.",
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
          weight: 30,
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
                eng.queueStorylet("redwater_thaw", 2);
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
                eng.queueStorylet("redwater_thaw", 2);
                return "Thirsty neighbors pay in wedding bands. Your lockbox fills while the chalk crosses multiply up and down the lane.";
              }
            }
          ]
        },
        {
          id: "redwater_thaw",
          title: "Smoke From the Lime-Pits",
          milestone: true,
          queuedOnly: true,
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
                eng.removeTrait("Red Ague");
                eng.modifyStat("health", 10);
                eng.modifyStat("grit", 6);
                eng.recordEcho("Walked out alive when the Redwater quarantine broke");
                return "It tastes like lye and bitterroot, leaving you retching in the mud—then your lungs pull cold clean air for the first time in months.";
              }
            },
            {
              label: "Refuse the apothecary's brew and walk out anyway",
              sub: "Ends quarantine clock · Keep the fever simmering in your lungs",
              effect: (s, eng) => {
                eng.setFlag("in_quarantine", false);
                eng.modifyStat("grit", 8);
                return "You don't trust anything boiled in a cracked copper pot. You shoulder past the wardens, coughing into your sleeve as the open road stretches ahead.";
              }
            }
          ]
        }
      ]
    },

    // LIVE GAMEBUS HOOKS — auto-removed by owner when toggled OFF!
    onEnable(bus) {
      // 1. Zoom engine clock to 2-MONTH steps during lockdown
      bus.addFilter("filter:timeStep", (step, { state }) => {
        if (state.flags.in_quarantine) {
          return { amount: 2, unit: "months", reason: "Quarantine Lockdown" };
        }
        return step;
      });

      // 2. Inject a choice into Core's Captain Halloway event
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

      // 3. Health hits sting 25% harder while infected with Red Ague
      bus.addFilter("filter:statDelta", (delta, { stat, state }) => {
        if (stat === "health" && delta < 0 && state.flags.infected_ague) {
          return Math.round(delta * 1.25);
        }
        return delta;
      });

      // 4. Inject a live Quarantine & Contagion sidebar widget when relevant!
      bus.addFilter("filter:sidebarPanels", (panels, { state }) => {
        const show =
          state.flags.in_quarantine ||
          state.flags.infected_ague ||
          state.flags.has_rot_phial;
        if (!show) return panels;

        const lines = [];
        if (state.flags.in_quarantine) {
          lines.push(`<div class="echo-pill"><strong>Lockdown Active:</strong> Gates sealed (2-month steps)</div>`);
        }
        if (state.flags.infected_ague) {
          lines.push(`<div class="echo-pill" style="border-left-color:var(--danger)"><strong>Red Ague:</strong> Health losses +25% harsher</div>`);
        }
        if (state.flags.has_rot_phial) {
          lines.push(`<div class="echo-pill"><strong>Carrying:</strong> Warm Phial of Marsh-Rot</div>`);
        }

        return [
          ...panels,
          {
            id: "panel-redwater-status",
            title: "Contagion & Lockdown",
            badge: "Redwater",
            html: `<div class="echoes-list">${lines.join("")}</div>`
          }
        ];
      });
    }
  };

  global.Threads.expansions.register(REDWATER_PACK, { enabled: true, locked: false });
})(window);
