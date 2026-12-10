/* ============================================================================
   THREADS — CONTENT / WORLD DEFINITIONS (EXPANDED)
   Homelands, Folk, Stations, Knacks, Marks of Birth, Name Pools, and Cast.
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
        desc: "High Fantasy — White-stone abbey-cities, gilded knightly chapters, choir bells at noon, and quiet executions in the cellar vaults.",
        bonuses: { lore: 8, wealth: 8, affinity: 15 }
      },
      {
        id: "peatmarch",
        name: "The Peatmarches",
        desc: "Grimdark Frontier — Bog-iron palisades, trench rot, hired levies, and tallow lanterns hung high to keep marsh-hounds off the timber.",
        bonuses: { might: 8, grit: 8, conviction: -10 }
      },
      {
        id: "brinewatch",
        name: "Brinewatch",
        desc: "Arcane-Industrial — Coal-smoked drydocks, brass air-cranes, salt-guilds, press-gangs, and a price tag on every oath.",
        bonuses: { guile: 8, wealth: 10 }
      },
      {
        id: "oldbriars",
        name: "The Old Briars",
        desc: "Mythic Wilds — Three-hundred-foot canopy roots, antlered river-spirits, and old bargains paid in salt, silver, or fingers.",
        bonuses: { lore: 6, grit: 6, affinity: 5 }
      },
      {
        id: "coldbarrow",
        name: "Coldbarrow",
        desc: "Bleak Gothic — Chalk downs littered with cracked royal crypts, relic-brokers, and quiet dead who still remember their landlords.",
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
        desc: "Human stock—short-lived, loud, everywhere, always building fast before the next winter hits (1 yr/step).",
        bonuses: { renown: 5 }
      },
      {
        id: "gild_elf",
        name: "Gild-Elf",
        lifespan: 220,
        ageStep: 3,
        startAge: 18,
        desc: "Long-lived heirs to broken mage-colleges; slow to trust, slower to forget a slight (3 yrs/step).",
        bonuses: { lore: 10, affinity: 10 }
      },
      {
        id: "krag_dwarf",
        name: "Krag-Dwarf",
        lifespan: 145,
        ageStep: 2,
        startAge: 16,
        desc: "Soot-knuckled quarrymen and rune-casters who carve every debt into brass plates (2 yrs/step).",
        bonuses: { might: 8, grit: 8 }
      },
      {
        id: "tuskborn",
        name: "Tuskborn",
        lifespan: 68,
        ageStep: 1,
        startAge: 11,
        desc: "Steppe-orc clans and foundry-breakers with thick skin, sharp pride, and oaths nobody breaks twice (1 yr/step).",
        bonuses: { might: 12, grit: 5 }
      },
      {
        id: "gravemarked",
        name: "Grave-Marked",
        lifespan: 90,
        ageStep: 1,
        startAge: 12,
        desc: "Stopped breathing once in the cradle, or born too close to an open barrow. Hounds whine when you walk past.",
        bonuses: { lore: 6, guile: 6, affinity: -20, renown: -10 }
      }
    ],

    upbringings: [
      {
        id: "house",
        name: "House-Born",
        desc: "Coat of arms, cold supper tables, tutors with willow switches, and cousins eyeing your chair.",
        bonuses: { wealth: 25, renown: 12 }
      },
      {
        id: "guild",
        name: "Guild-Bred",
        desc: "Ink-stained ledgers, apprentice beatings, steady bread, and ruthless trade-hall politics.",
        bonuses: { wealth: 12, guile: 5 }
      },
      {
        id: "yeoman",
        name: "Border Yeoman",
        desc: "Mud on the hem, strong backs, and early lessons in burying neighbors before the thaw.",
        bonuses: { might: 6, grit: 8, wealth: -5 }
      },
      {
        id: "gutter",
        name: "Gutter Kid",
        desc: "No father's name, fast fingers, a sharp ear for footsteps, and zero faith in uniforms.",
        bonuses: { guile: 10, grit: 6, wealth: -15 }
      },
      {
        id: "chapel",
        name: "Abbey Ward",
        desc: "Raised on thin broth, Latin wards, and candle-wax by monks who watched your hands closely.",
        bonuses: { lore: 10, affinity: 10, wealth: -8 }
      },
      {
        id: "camp",
        name: "Camp-Follower",
        desc: "Grew up behind mercenary baggage trains—mending boots, boiling turnips, and looting saddles after dusk.",
        bonuses: { grit: 8, guile: 6, might: 4, renown: -6 }
      }
    ],

    sparks: [
      {
        id: "cant",
        name: "Spellcraft",
        desc: "A knack for the old tongue, wards, and bright fire that leaves blisters on your knuckles.",
        bonuses: { lore: 12 }
      },
      {
        id: "iron",
        name: "Iron & Grit",
        desc: "Good with a haft, a shield-wall, and taking a clean hit without folding.",
        bonuses: { might: 12 }
      },
      {
        id: "knave",
        name: "Sleight & Nerve",
        desc: "Locks, loaded dice, forged seals, and reading a room before the knives come out.",
        bonuses: { guile: 12 }
      },
      {
        id: "hedge",
        name: "Hedge-Craft",
        desc: "Salves, hounds, bog-roots, and quiet bargains with things living under flat stones.",
        bonuses: { grit: 8, lore: 6 }
      },
      {
        id: "sawbones",
        name: "Sawbones",
        desc: "Steady hands with needle, bone-saw, and vinegar rags. People owe their breath to you.",
        bonuses: { lore: 7, grit: 7, health: 5 }
      },
      {
        id: "ink",
        name: "Ink & Ledger",
        desc: "Contracts, blackmail, supply tallies, and knowing which signature moves an army.",
        bonuses: { guile: 8, wealth: 10, renown: 5 }
      }
    ],

    omens: [
      {
        id: "siege_born",
        name: "Born in a Siege",
        desc: "Never sleeps deep; reaches for a weapon before your eyes finish opening.",
        bonuses: { might: 5, affinity: -8 }
      },
      {
        id: "smooth_jaw",
        name: "Smooth-Talker",
        desc: "Could talk a border taxman out of his winter boots.",
        bonuses: { guile: 7, renown: 5 }
      },
      {
        id: "itchy_heel",
        name: "Itchy Heel",
        desc: "Never stayed two winters under the same roof without getting restless.",
        bonuses: { grit: 5, guile: 4 }
      },
      {
        id: "cold_dreams",
        name: "Barrow Dreams",
        desc: "Wakes muttering names from graves you have never laid eyes on.",
        bonuses: { lore: 7, affinity: -6 }
      },
      {
        id: "stubborn_bone",
        name: "Thick-Skulled",
        desc: "Too stubborn to drop when plain sense says lie down.",
        bonuses: { grit: 10 }
      },
      {
        id: "salt_blessed",
        name: "Salt-Blessed",
        desc: "Lanterns burn steadier around you; abbey priests look twice when you pass.",
        bonuses: { affinity: 15, renown: 6 }
      },
      {
        id: "bad_penny",
        name: "Bad Penny",
        desc: "Everything around you breaks, yet somehow you keep turning up intact.",
        bonuses: { grit: 8, wealth: -5 }
      },
      {
        id: "surviving_twin",
        name: "Surviving Twin",
        desc: "Your sibling never made it past the first frost. You still catch yourself setting two bowls.",
        bonuses: { grit: 6, conviction: 10 }
      },
      {
        id: "debt_born",
        name: "Born to a Debt",
        desc: "Your parents owed a Brinewatch syndicate before you could walk; you learned the weight of coin early.",
        bonuses: { guile: 6, wealth: -10, grit: 5 }
      },
      {
        id: "iron_stomach",
        name: "Gut of Iron",
        desc: "Bad well-water, moldy rye, and cheap rotgut barely slow you down.",
        bonuses: { health: 8, grit: 5 }
      },
      {
        id: "quiet_foot",
        name: "Quiet Foot",
        desc: "People startle when you speak because they never heard you cross the floor.",
        bonuses: { guile: 8 }
      },
      {
        id: "frost_whelp",
        name: "Winter Whelp",
        desc: "Delivered during the hardest freeze in forty years; cold sits easy in your bones.",
        bonuses: { grit: 7, might: 4 }
      }
    ],

    firstNames: [
      "Maren", "Tomas", "Bryn", "Hilda", "Caleb", "Nora", "Gideon", "Sabine",
      "Willem", "Tessa", "Jorah", "Edith", "Rolf", "Klara", "Corin", "Petra",
      "Oona", "Dax", "Greta", "Maeve", "Hal", "Fenna", "Oswald", "Marta",
      "Bram", "Vera", "Ivo", "Linnea", "Ewan", "Astrid", "Kaspar", "Ruth",
      "Torin", "Agata", "Milo", "Freya", "Conrad", "Silla", "Leif", "Hannah",
      "Garret", "Yvette", "Ulric", "Berta", "Harlan", "Nell", "Soren", "Dora"
    ],

    lastNames: [
      "Bramwell", "Kessler", "Oakhurst", "Falk", "Mercer", "Halvors",
      "Barrow", "Tanner", "Gale", "Crowley", "Voss", "Halloway",
      "Redmayne", "Dunn", "Kettle", "Vane", "Whitaker", "Stoddard",
      "Bracken", "Millwright", "Carver", "Fenwick", "Griggs", "Hargrave",
      "Kestrel", "Lomax", "Marsh", "Pickford", "Rook", "Sawyer",
      "Thorne", "Upchurch", "Ward", "Yarrow", "Bates", "Caldwell"
    ],

    /* Recurring Cast Registry — auto-supplies default name & role to updateBond() */
    cast: [
      {
        id: "nora",
        name: "Nora",
        role: "Street Kid",
        personality: "Sharp-tongued, fiercely loyal until crossed, keeps receipts for decades.",
        baseTrust: 0
      },
      {
        id: "halloway",
        name: "Captain Halloway",
        role: "Disgraced Goldwall Knight",
        personality: "Guilt-ridden, dry-humored, still carries a broken paladin's conscience.",
        baseTrust: 0
      },
      {
        id: "bess",
        name: "Sister Bess",
        role: "Abbey Chirurgeon",
        personality: "Chain-smokes clove-leaf, swears like a sailor, stitches up heretics behind locked doors.",
        baseTrust: 0
      },
      {
        id: "varn",
        name: "Varn the Cooper",
        role: "Brinewatch Dock-Fixer",
        personality: "Heavy-handed union boss with brass knuckles and a strict code about who gets squeezed.",
        baseTrust: 0
      },
      {
        id: "dunn",
        name: "Sergeant Dunn",
        role: "Peatmarch Veteran",
        personality: "Dead-eyed trench survivor who carves a notch on his pike for every recruit he couldn't drag home.",
        baseTrust: 0
      },
      {
        id: "kett",
        name: "Kett of the Briars",
        role: "One-Eyed Hedge-Guide",
        personality: "Smells like pine tar and wet hound; laughs at town laws, terrified of breaking a forest oath.",
        baseTrust: 0
      },
      {
        id: "marrow",
        name: "Old Marrow",
        role: "Coldbarrow Grave-Tender",
        personality: "Speaks to the restless dead like irritable tenants behind on their rent.",
        baseTrust: 0
      },
      {
        id: "toby",
        name: "Toby",
        role: "Runaway",
        personality: "Stubborn, hungry to survive, watches your hands more closely than your speeches.",
        baseTrust: 0
      }
    ]
  };
})(window);
