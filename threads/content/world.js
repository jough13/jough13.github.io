/* ============================================================================
   THREADS — CONTENT / WORLD DEFINITIONS
   Pure lore data: Homelands, Folk, Stations, Knacks, Birth Marks, Names & Cast.
   Assembled and registered by content/core-pack.js.
   ============================================================================ */

(function (global) {
  "use strict";

  const ThreadsContent = (global.ThreadsContent = global.ThreadsContent || {});

  ThreadsContent.world = {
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
      {
        id: "lowlander",
        name: "Lowlander",
        lifespan: 74,
        ageStep: 1,
        startAge: 11,
        desc: "Human stock—short-lived, loud, everywhere, always in a hurry (1 yr/step).",
        bonuses: { renown: 5 }
      },
      {
        id: "gild_elf",
        name: "Gild-Elf",
        lifespan: 220,
        ageStep: 3,
        startAge: 18,
        desc: "Long-lived heirs to broken mage-colleges; time steps in wider sweeps (3 yrs/step).",
        bonuses: { lore: 10, affinity: 10 }
      },
      {
        id: "krag_dwarf",
        name: "Krag-Dwarf",
        lifespan: 145,
        ageStep: 2,
        startAge: 16,
        desc: "Soot-knuckled quarrymen and rune-casters who remember every grudge (2 yrs/step).",
        bonuses: { might: 8, grit: 8 }
      },
      {
        id: "tuskborn",
        name: "Tuskborn",
        lifespan: 68,
        ageStep: 1,
        startAge: 11,
        desc: "Steppe-orc clans and foundry-breakers with thick skin and long oaths (1 yr/step).",
        bonuses: { might: 12, grit: 5 }
      },
      {
        id: "gravemarked",
        name: "Grave-Marked",
        lifespan: 90,
        ageStep: 1,
        startAge: 12,
        desc: "Stopped breathing once in the cradle, or born too close to an open barrow. Hounds growl when you pass.",
        bonuses: { lore: 6, guile: 6, affinity: -20, renown: -10 }
      }
    ],

    upbringings: [
      {
        id: "house",
        name: "House-Born",
        desc: "Coat of arms, cold supper tables, and cousins eyeing your chair.",
        bonuses: { wealth: 25, renown: 12 }
      },
      {
        id: "guild",
        name: "Guild-Bred",
        desc: "Ledgers, apprentice beatings, steady bread, and trade politics.",
        bonuses: { wealth: 12, guile: 5 }
      },
      {
        id: "yeoman",
        name: "Border Yeoman",
        desc: "Mud on the hem, strong backs, and early lessons in burying neighbors.",
        bonuses: { might: 6, grit: 8, wealth: -5 }
      },
      {
        id: "gutter",
        name: "Gutter Kid",
        desc: "No father's name, fast fingers, zero trust in uniforms.",
        bonuses: { guile: 10, grit: 6, wealth: -15 }
      }
    ],

    sparks: [
      {
        id: "cant",
        name: "Spellcraft",
        desc: "A knack for the old tongue, wards, and light that blisters your fingers.",
        bonuses: { lore: 12 }
      },
      {
        id: "iron",
        name: "Iron & Grit",
        desc: "Good with a haft, a shield-wall, and taking a hit without folding.",
        bonuses: { might: 12 }
      },
      {
        id: "knave",
        name: "Sleight & Nerve",
        desc: "Locks, loaded dice, and reading a room before the knives come out.",
        bonuses: { guile: 12 }
      },
      {
        id: "hedge",
        name: "Hedge-Craft",
        desc: "Salves, hounds, bog-roots, and bargains with things under stones.",
        bonuses: { grit: 8, lore: 6 }
      }
    ],

    omens: [
      {
        id: "siege_born",
        name: "Born in a Siege",
        desc: "Never sleeps deep; reaches for a weapon before waking.",
        bonuses: { might: 5, affinity: -8 }
      },
      {
        id: "smooth_jaw",
        name: "Smooth-Talker",
        desc: "Could talk a taxman out of his winter boots.",
        bonuses: { guile: 7, renown: 5 }
      },
      {
        id: "itchy_heel",
        name: "Itchy Heel",
        desc: "Never stayed two winters under the same roof.",
        bonuses: { grit: 5, guile: 4 }
      },
      {
        id: "cold_dreams",
        name: "Barrow Dreams",
        desc: "Wakes muttering names from graves you've never seen.",
        bonuses: { lore: 7, affinity: -6 }
      },
      {
        id: "stubborn_bone",
        name: "Thick-Skulled",
        desc: "Too stubborn to drop when sense says lie down.",
        bonuses: { grit: 10 }
      },
      {
        id: "salt_blessed",
        name: "Salt-Blessed",
        desc: "Lanterns burn steadier around you; priests look twice.",
        bonuses: { affinity: 15, renown: 6 }
      },
      {
        id: "bad_penny",
        name: "Bad Penny",
        desc: "Everything around you breaks, yet somehow you keep turning up.",
        bonuses: { grit: 8, wealth: -5 }
      }
    ],

    firstNames: [
      "Maren", "Tomas", "Bryn", "Hilda", "Caleb", "Nora", "Gideon", "Sabine",
      "Willem", "Tessa", "Jorah", "Edith", "Rolf", "Klara", "Corin", "Petra",
      "Alistair", "Oona", "Dax", "Greta", "Soren", "Maeve"
    ],

    lastNames: [
      "Bramwell", "Kessler", "Oakhurst", "Falk", "Mercer", "Halvors",
      "Barrow", "Tanner", "Gale", "Crowley", "Voss", "Halloway",
      "Redmayne", "Dunn", "kettle", "Vane"
    ].map((n) => n.charAt(0).toUpperCase() + n.slice(1)),

    // Reusable Cast Registry — updateBond(id, ...) auto-pulls default name & role!
    cast: [
      { id: "nora", name: "Nora", role: "Street Kid", baseTrust: 0 },
      { id: "halloway", name: "Captain Halloway", role: "Disgraced Goldwall Knight", baseTrust: 0 },
      { id: "toby", name: "Toby", role: "Runaway", baseTrust: 0 }
    ]
  };
})(window);
