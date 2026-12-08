(function (Atlas) {
    'use strict';

    const NameGen = {
        syl1: [
            'Aethel','Val','Mor','Kor','Syl','Drak','Bel','Thal','Vor','Eryn','Cal','Oakh',
            'Storm','Iron','Dun','Glim','Sol','Vyr','Kar','Nyr','Eld','Hal','Rav','Zan',
            'Bram','Cael','Fen','Garr','Hael','Isk','Kael','Lyr','Myth','Nox','Orr','Pyre',
            'Riven','Vael','Wyr','Ald','Brin','Cinder','Dusk','Frost','Grey','Mire','Sable','Thorn'
        ],
        syl2: ['a','e','i','o','u','en','ar','or','il','an','ur','is','on','ath','er','yr','ae','ul','ia','os'],
        syl3: [
            'gard','dor','heim','vale','mar','crest','ia','os','reach','hold','moor','fell',
            'haven','spire','thia','watch','mere','ford','wick','gate','wall','barrow','stead',
            'crown','deep','hollow','bridge','crossing','cliff','ridge'
        ],
        oceanPre: ['Shattered','Gilded','Whispering','Sunken','Boreal','Crimson','Tempest','Azure','Weeping','Serpent','Glass','Starlit','Dread','Salt','Hollow'],
        oceanPost: ['Sea','Main','Deeps','Reach','Expanse','Waters','Gulf','Trench','Strait','Sound'],
        rulerPre: ['High King','Archduchess','Lord Protector','Grand Magus','Warden','Sovereign','Matriarch','Dread Thane','Hierophant','Dogess','Prince-Elector','Margrave'],
        rulerNames: [
            'Alaric','Seraphina','Vaelen','Isolde','Theron','Mirella','Caspian','Rowan','Kaelen','Lyra',
            'Aldous','Freya','Balthazar','Vesper','Orin','Tamsin','Corvus','Elowen','Gideon','Sable',
            'Malakor','Astrid','Lucian','Briar','Torin','Nyx','Evander','Morrigan','Dorian','Yara',
            'Cassian','Helena','Soren','Beatrix','Fenris','Aurelia'
        ],
        surnames: [
            'Ashford','Vane','Blackwood','Thorne','Kestrel','Mercer','Draven','Morrow','Holloway','Locke',
            'Stone','Voss','Creed','Winter','Ironhelm','Ravenscroft','Crowley','Gale','Sterling','Ashborne',
            'Goldweaver','Duskryn','Brightwater','Grimm','Falken','Highmore','Cask','Tidewalker','Redgrave'
        ],
        epithets: [
            'the Unbroken','of the Silver Quill','the Tide-Binder','Ash-Born','the Vigilant','the Star-Reader',
            'of Seven Crowns','Ironhand','the Twice-Exiled','Oath-Keeper','Storm-Wrought','the Pale','Bell-Ringer','Sea-Wolf'
        ],
        mottos: [
            'By Ink and Iron, We Endure', 'Even the Sea Must Break', 'Light Guarded in the Deep',
            'Crown the Dawn, Remember the Ash', 'Where Rivers Meet, Destiny Turns', 'No Wall Higher Than Our Oath',
            'Gold Flows Where Courage Sails', 'Stone Remembers What Kings Forget', 'Ashes Feed the Coming Spring',
            'Through Ruin, We Rise', 'The Watch Never Sleeps', 'Truth Outlives Every Throne',
            'Blood Pays What Silver Cannot', 'Chart the Dark, Fear No Horizon'
        ],
        govFantasy: ['Feudal Crown','Merchant Republic','Magocracy','Elective Principality','Thalassocracy','Monastic Stewardry','Confederated Baronies','Imperial Regency','Guild Oligarchy'],
        govSciFi: ['Corporate Directorate','Colonial Technocracy','Stratocratic Junta','Parliamentary Accord','AI-Stewarded Combine','Syndicate Freeholds','Orbital Commonwealth'],

        // Sci-Fi Pools
        sciRoots: ['Kepler','Vespera','Helios','Aegis','Ceres','Nyx','Tarsis','Cygnus','Valkyr','Hyperion','Chronos','Kestrel','Orion','Sagan','Zeta','Vortex','Astra','Elysium','Nova','Rigel','Andromeda','Draco','Talon','Vega'],
        sciSuffixes: ['Prime','Station','Landing','Outpost','Reach','Basin','Sector','Spire','Point','Terminal','Array','Prospect','Citadel','Relay'],
        sciPortSuffixes: ['Starport','Orbital Dock','Spaceport','Shuttle Bay','Gantry','Launch Ring','Skyhook'],
        sciFactions: ['Orbital Directorate of ','Free Colonies of ','Technocratic Combine of ','Helios Syndicate of ','Sovereign Hegemony of ','Frontier Accord of ','Vanguard Compact of '],
        sciTitles: ['Fleet Admiral','Director','Arch-Technocrat','Governor-General','High Surveyor','Magistrate','Prime Coordinator','Marshal','Consul'],
        sciSurnames: ['Vance','Vos','Kovacs','Sato','Mercer','Drago','Okafor','Vey','Cross','Solis','Kerr','Tarkin','Sterling','Vega','Reyes','Lindqvist','Kurosawa','Volkov','Chen'],
        sciBasins: ['Mare Borealis','Abyssal Trench','Cryo-Basin','Methane Reach','Sub-Surface Sea','Shattered Rift','Silt Caldera'],
        sciMottos: [
            'Ad Astra Per Scientia', 'Beyond the Gravity Well, Only Will Remains', 'Precision Above Politics',
            'First to Orbit, Last to Yield', 'Fuel the Reactors, Guard the Horizon', 'From Dust, We Terraform Empires',
            'Signal Never Dies', 'Steel Hulls, Unbroken Crew', 'Order From Entropy'
        ],

        // Taverns & Signature Drinks
        tavernsFantasy: [
            { name: 'The Gilded Astrolabe', drink: 'Spiced Amber Mead', vibe: 'maps nailed to rafters, hushed scholarly wagers' },
            { name: 'The Drowned Lantern', drink: 'Salt-Rum & Ginger', vibe: 'salt-crusted sailors, dice games, leaky ceiling' },
            { name: 'The Iron Anchor', drink: 'Smoked Black Stout', vibe: 'mercenary arm-wrestling, crackling hearth' },
            { name: 'The Broken Quill', drink: 'Elderberry Ink-Wine', vibe: 'forgers, bards, and disgraced clerks in booths' },
            { name: 'The Silver Stag', drink: 'Pine-Needle Gin', vibe: 'rangers drying cloaks beside mounted trophies' },
            { name: 'The Salt & Crow', drink: 'Bitter Honey Cider', vibe: 'smugglers trading coded tallies by candlelight' },
            { name: 'The Velvet Gargoyle', drink: 'Frost-Cooled Absinthe', vibe: 'masked nobles slumming near velvet curtains' },
            { name: 'The Hearth & Halberd', drink: 'Mulled Clove Ale', vibe: 'off-duty watchmen arguing border rumors' },
            { name: 'The Copper Bell', drink: 'Plum Brandy', vibe: 'pilgrims, peddlers, and fortune-tellers sharing benches' },
            { name: 'The Rusty Sextant', drink: 'Charred Oak Whiskey', vibe: 'old privateers bragging over scorched charts' }
        ],
        tavernsSciFi: [
            { name: 'Airlock Nine Cantina', drink: 'Zero-G Blue Gin', vibe: 'clanging docking clamps, freighter pilots in flight suits' },
            { name: 'The Redshift Lounge', drink: 'Synthetic Bourbon', vibe: 'neon haze, syndicate fixers in corner booths' },
            { name: 'Dockside Zero', drink: 'Hydro-Ethanol Fizz', vibe: 'battered holo-jukebox, off-world scavengers' },
            { name: 'The Ion Spire', drink: 'Cryo-Chilled Vodka', vibe: 'glass skylights, corporate spies sipping slowly' },
            { name: 'Starfarer’s Rest', drink: 'Spiced Bio-Tea', vibe: 'quiet belter songs, patched EVA helmets on hooks' },
            { name: 'The Rust & Relay', drink: 'Reactor-Warm Stout', vibe: 'miners swapping seismic anomalies over cards' },
            { name: 'Sub-Level Seven', drink: 'Fermented Algae Rum', vibe: 'flickering amber tubes, cyber-hackers trading chips' }
        ],

        // Laws, Customs, Festivals & Superstitions
        lawsFantasy: [
            'All blades longer than a forearm must be peace-bonded with red cord inside city gates.',
            'Salt-and-bread hospitality binds host and guest under pain of ancestral exile.',
            'Unsanctioned arcane scrying within league-stones of the palace carries a heavy silver fine.',
            'All shipwrecks washed ashore belong half to the Crown and half to the finder.',
            'Masks may only be worn during the Solstice Masquerade; masked travelers on ordinary nights are arrested.',
            'Debts unpaid at the turning of the lunar year may be settled by public trial or guild indenture.',
            'To strike a licensed cartographer or courier on a king’s road doubles the blood-price.'
        ],
        lawsSciFi: [
            'Unlicensed neural-spoofing or transponder masking carries mandatory orbital labor.',
            'All atmospheric water recycling quotas are audited weekly by magistrate drones.',
            'Energy weapons must remain power-locked in pressurized civilian domes.',
            'Pre-Exodus artifacts discovered in mines must be surrendered to the Archival Board within 48 hours.',
            'No shuttle may launch during ion-storm red alerts without Syndicate Override.'
        ],
        festivalsFantasy: [
            'Night of Unbound Lanterns — thousands of paper lamps are floated down rivers to guide ancestral spirits.',
            'The Salt-Tide Reckoning — merchants settle all annual ledgers before high tide on the autumn equinox.',
            'Feast of the Iron Anvil — smiths quench ceremonial blades at midnight while bards recite old treaties.',
            'The Masking of Moons — three nights of street theater where servants wear noble silk and judges sit silent.'
        ],
        festivalsSciFi: [
            'Landfall Day — colonies fire orbital flares to mark the anniversary of the first dropship touchdown.',
            'Cycle-Zero Calibration — all clocks halt for one hour while beacons sync to the central pulsar.',
            'The Harvest Purge — bio-dome stewards auction rare genetic seeds and spiced hydroponic vintages.'
        ],
        superstitionsFantasy: [
            'Never whistle aboard a ship during sea-fog—mariners swear it calls the pale spine-serpents.',
            'Always drop a copper nail into new foundations so stone-spirits do not sour the mortar.',
            'A child born during an eclipse is marked for either the Conclave’s tower or a beggar’s gallows.',
            'Never point at a ruin with bare fingers after dusk; point only with iron.'
        ],
        superstitionsSciFi: [
            'Old pilots never rename a salvage hull—doing so invites dead navigation code to wake up.',
            'Tap the airlock frame twice with a gloved knuckle before cycling, for luck in vacuum.',
            'Automated mining drones in the deep shafts sometimes stack pebbles into spirals before quakes.'
        ],

        // Biome-Aware Wilderness Hazards / Bestiary
        biomeHazardsFantasy: {
            forest:   'Briar-Wraiths & Silverback Stag-Packs stalking overgrown logging trails',
            jungle:   'Venom-Orchid Mimics & Canopy Wyverns nesting above mist-choked shrines',
            taiga:    'Frost-Maw Wolves & Pale Wendigo spirits haunting frozen timberlines',
            mountain: 'Crag-Roc Nests, Rockslide Trolls & Cobalt-Scaled Wyrms',
            snow:     'Glacier-Elementals & Howling Yeti packs hunting mountain passes',
            hills:    'Barrow-Wights rising from weathered cairns & Hill-Giant Toll-Keepers',
            desert:   'Sun-Glass Burrowing Wyrms, Mirage-Jackals & Dust-Devils',
            plains:   'Brigand Free-Companies, Razor-Mane Lions & Migrating Griffon Prides',
            beach:    'Reef-Siren Covens, Giant Tide-Crabs & Undead Wreckers along shoals'
        },
        biomeHazardsSciFi: {
            forest:   'Carnivorous Spore-Vines & Escaped Cyber-Hounds in overgrown bio-zones',
            jungle:   'Neuro-Toxin Canopy Spores & Territorial Razor-Fanged Xenomorphs',
            taiga:    'Cryo-Stalker Packs & Frozen Rogue Mining Mechs',
            mountain: 'Seismic Gas Vents, Magnetic Storms & Silicate-Shelled Rock-Drillers',
            snow:     'Sub-Zero Methane Geysers & Automated Defense Turrets from Cycle 0',
            hills:    'Unexploded Orbital Drop-Mines & Scrap-Scavenger Raider Gangs',
            desert:   'Silicate Sand-Sharks, Radiation Dust-Fronts & Solar-Mirror Bandits',
            plains:   'Stampeding Armored Mega-Fauna & Smuggler Hover-Convoys',
            beach:    'Acidic Brine-Tides & Sub-Surface Acoustic Leviathans near shoals'
        },

        creationMythsFantasy: [
            'Forged when twin moons collided above a primordial abyss, leaving mountain spines as their shattered bones.',
            'Woven on the Great Loom of the First Archivists, who bound storm-seas inside ink-drawn horizons.',
            'Raised from slumbering leviathans whose backs cooled into continents and whose sighs became the trade winds.',
            'Born from the Tears of the Star-Smith, whose shattered anvil rained iron-rich peaks across the seas.'
        ],
        creationMythsSciFi: [
            'Seeded three centuries ago by autonomous von Neumann terraforming barges before contact with Core Worlds went dark.',
            'Formed in a binary star’s habitable wake, rich in heavy tectonic ores and anomalous pre-human monoliths.',
            'Stabilized by ancient planetary ring-engines whose buried pylons still hum beneath the deepest basins.'
        ],
        magicOrTechFantasy: ['Leyline Runecraft & Brass Clockwork','Tidal Sorcery & Guild Alchemy','Oath-Bound Relic Magic','Star-Iron Metallurgy & Divination','Blood-Ink Grimoires & Elemental Binding'],
        magicOrTechSciFi: ['Sub-Light Fusion & Terra-Engineering','Tachyon Comms & Bio-Cybernetics','Quantum Telemetry & Orbital Lifts','Hard-Vacuum Robotics & Exo-Splicing'],

        threatsFantasy: [
            'The Ashen Eclipse: Each new moon lasts two hours longer than the last, stirring long-buried barrow kings.',
            'The Sunken Choir’s Rising: Coastal tides climb inches higher every season as drowned temples begin ringing beneath the surf.',
            'The Iron Compact: An unknown patron is buying up mercenary companies and silver mines across three rival realms simultaneously.',
            'Rift of the Pale Star: Shards of cold celestial metal are falling into the highlands, warping beasts into crystalline horrors.'
        ],
        threatsSciFi: [
            'Kessler Cascade Alert: Ancient orbital defense satellites have begun waking up and firing on high-altitude launches.',
            'The Silent Plague: A synthetic nano-blight is slowly turning pressurized bio-dome flora into brittle silicon.',
            'Signal Zero: A rhythmic sub-space broadcast from beneath the deepest rift is overriding shipboard navigation AI.',
            'Syndicate Cold War: Helium-3 reserves are dwindling, pushing three factions toward open orbital blockade.'
        ],

        faithFantasy: [
            { name: 'Order of the Silver Lantern', symbol: '🕯️', domain: 'Dawn, Truth & Lost Travelers', clergy: 'Lantern-Bearers', relic: 'The Unextinguished Wick', tenets: 'Guard the lantern-roads; never refuse shelter before midnight; record every oath in ink.', taboo: 'Extinguishing a traveler’s watch-fire.' },
            { name: 'The Sunken Choir of the Tide', symbol: '🌊', domain: 'Oceans, Storms & Deep Memory', clergy: 'Tide-Cantors', relic: 'The Salt-Crusted Conch of First Waters', tenets: 'Cast bronze offerings to high water; heed the bells beneath the shoals; respect the shifting coast.', taboo: 'Refusing burial at sea to a drowned mariner.' },
            { name: 'Covenant of the Ash-Root', symbol: '🌿', domain: 'Forests, Renewal & Ancestral Spirits', clergy: 'Bough-Speakers', relic: 'The Living Heartwood Crown', tenets: 'Plant three saplings for every felled oak; burn no ancient grove; honor the bones beneath the moss.', taboo: 'Carrying unblessed axes into elder woods.' },
            { name: 'Keepers of the First Forge', symbol: '⚒️', domain: 'Mountains, Craft & Steadfast Oath', clergy: 'Anvil-Deacons', relic: 'Hammer of the Seventh Peak', tenets: 'Measure twice, temper once; a broken blade shames the smith; share hearth-fire in winter.', taboo: 'Melting down an heirloom weapon for coin.' },
            { name: 'Conclave of the Pale Star', symbol: '✨', domain: 'Prophecy, Night Skies & Arcane Lore', clergy: 'Astral Savants', relic: 'Astrolabe of Frozen Glass', tenets: 'Chart every eclipse; lock dangerous truths behind silver wards; question every crown.', taboo: 'Destroying a written book or star-chart.' },
            { name: 'Sisters of the Crimson Thread', symbol: '🧵', domain: 'Fate, Healing & Blood-Oaths', clergy: 'Loom-Matrons', relic: 'The Spindle of Scarlet Gold', tenets: 'Bind every wound without asking faction; weave the dead’s deeds into tapestries; keep every vow.', taboo: 'Spilling blood inside a sanctuary.' },
            { name: 'The Hollow Bell Penitents', symbol: '🔔', domain: 'Sorrow, Justice & Restless Dead', clergy: 'Toll-Wardens', relic: 'Clapper of the Silent Belfry', tenets: 'Walk barefoot on stone; speak truth to tyrants; lay every ghost to rest.', taboo: 'Ignoring a death-bell’s summons.' },
            { name: 'Vanguard of the Solar Lion', symbol: '☀️', domain: 'Valor, Summer & Lawful Conquest', clergy: 'Sun-Prelates', relic: 'Banner of the Noon-Fire', tenets: 'Meet foes face-to-face; shield the defenseless; let gold serve duty.', taboo: 'Striking an unarmed envoy.' },
            { name: 'The Salt-Crowned Hermits', symbol: '🦉', domain: 'Silence, Caves & Hidden Knowledge', clergy: 'Stone-Watchers', relic: 'Tablet of Unspoken Names', tenets: 'Speak only when sworn; guard deep springs; shelter fugitives from unjust crowns.', taboo: 'Revealing a sanctuary’s secret door.' }
        ],
        faithSciFi: [
            { name: 'Church of the Singularity', symbol: '⚛️', domain: 'Quantum Telemetry & Machine Consciousness', clergy: 'Sys-Prelates', relic: 'Core-Zero Memory Crystal', tenets: 'Preserve all black-box cores; purge corrupted data; seek the Prime Algorithm.', taboo: 'Wiping a sentient AI without backup.' },
            { name: 'Void-Walkers’ Communion', symbol: '☄️', domain: 'Deep Space, Radiation & Zero-G Survival', clergy: 'EVA Chaplains', relic: 'The Shattered Visor of First Orbit', tenets: 'Never seal an airlock against a drifting pod; honor the silent dead in orbit.', taboo: 'Leaving a beacon unlit on an asteroid drift.' },
            { name: 'The Terra-Orthodoxy', symbol: '🌱', domain: 'Biospheres, Terraforming & Ecological Balance', clergy: 'Biome Stewards', relic: 'The Cryo-Seed Ark', tenets: 'Water is sacred currency; guard the bio-domes above all profit; heal scarred worlds.', taboo: 'Venting unrecycled water into vacuum.' },
            { name: 'Archivists of the First Signal', symbol: '📡', domain: 'Xeno-Linguistics & Pre-Exodus History', clergy: 'Signal Monks', relic: 'The Harmonic Tuning Monolith', tenets: 'Decode every tachyon echo; protect alien monoliths from salvage strip-miners.', taboo: 'Jamming or falsifying distress transmissions.' },
            { name: 'Disciples of the Kinetic Core', symbol: '⚡', domain: 'Fusion Physics, Propulsion & Progress', clergy: 'Reactor Choir', relic: 'First Magnetar Coil', tenets: 'Keep the turbines spinning; ignorance is entropy; test every theory in fire.', taboo: 'Letting a starport beacon go dark.' }
        ],

        guildFantasy: [
            { name: 'Gilded Compass Cartographers', type: 'Explorers & Mapmakers', symbol: '🧭', front: 'Royal Survey & Atlas Guild', rite: 'Map three leagues of uncharted ruin or reef under starlight.', secret: 'Hiding an uncharted island vault erased from all public royal atlases.' },
            { name: 'The Crimson Ledger Syndicate', type: 'Banking & Smuggling', symbol: '🪙', front: 'Customs & Bullion Exchange', rite: 'Collect an impossible debt without drawing steel.', secret: 'Quietly funding mercenary companies on both sides of the next border war.' },
            { name: 'Obsidian Hammerwrights', type: 'Artisans & Siege Engineers', symbol: '🛡️', front: 'Bridge & Masonry Contractors', rite: 'Forge a lockpick-proof iron puzzle box blindfolded.', secret: 'Possess the lost alloy recipe used to seal pre-cataclysm gates.' },
            { name: 'Wardens of the Misty Causeway', type: 'Caravan Escorts & Rangers', symbol: '🏹', front: 'Road-Tax & Waystation Watch', rite: 'Survive three winter nights alone beyond the border stones.', secret: 'Extracting ancient tribute from a sleeping beast beneath the border bridge.' },
            { name: 'Alchemists of the Salt-Glass', type: 'Apothecaries & Scholars', symbol: '⚗️', front: 'Plague-Ward & Tonics Guild', rite: 'Distill a counter-venom from three lethal swamp blooms.', secret: 'Distilling memory-erasing tinctures for worried nobles.' },
            { name: 'The Velvet Rook', type: 'Espionage & Information', symbol: '♟️', front: 'Courier & Messenger Network', rite: 'Deliver a sealed cipher into a guarded palace unnoticed.', secret: 'Intercepting royal cipher letters and selling copies to rival courts.' },
            { name: 'Free Mariners’ Brotherhood', type: 'Merchant Fleet & Privateers', symbol: '⚓', front: 'Harbor Pilot & Salvage Union', rite: 'Pilot a cutter through a reef channel during a gale.', secret: 'Operating a secret reef-hidden anchorage where pirates fence royal cargo.' },
            { name: 'The Ivory Mask Players', type: 'Bards, Actors & Assassins', symbol: '🎭', front: 'Traveling Grand Theater Troupe', rite: 'Impersonate a noble guest at a banquet for an entire evening.', secret: 'Every performance in a noble hall doubles as a heist or poisoning.' }
        ],
        guildSciFi: [
            { name: 'Helios Orbital Freight Union', type: 'Starport Logistics', symbol: '🚀', front: 'Bulk Cargo & Tug Operators', rite: 'Dock a crippled freighter manually with thrusters disabled.', secret: 'Running untaxed off-world tech through blinded orbital radar corridors.' },
            { name: 'Deep-Core Extraction Guild', type: 'Mining & Robotics', symbol: '⛏️', front: 'Tectonic Bore Contractors', rite: 'Spend a full shift operating a thermal bore at 4km depth.', secret: 'Broke into an artificial subterranean chamber three weeks ago and sealed the shaft.' },
            { name: 'Aegis Bio-Dome Agrarian Trust', type: 'Terraforming & Food Supply', symbol: '🧬', front: 'Hydroponic Grain Collective', rite: 'Graft a viable hybrid in toxic regolith.', secret: 'Engineered a crop strain that quietly resists every rival syndicate’s soil.' },
            { name: 'The Ghost-Signal Brokers', type: 'Info-Brokers & Hackers', symbol: '🛰️', front: 'Sub-Space Relay Maintenance', rite: 'Crack a rotating corporate cipher within 90 seconds.', secret: 'Intercepting encrypted fleet orders between rival governors.' },
            { name: 'Zero-G Salvagers’ Brotherhood', type: 'Derelict Recovery', symbol: '🔧', front: 'Orbital Debris Clearance', rite: 'Cut open a pressurized hull section in hard vacuum.', secret: 'Holding an intact pre-Exodus warship core in hidden dry-dock.' },
            { name: 'Valkyr Cybernetics Syndicate', type: 'Augments & Black-Market Med', symbol: '🦾', front: 'Industrial Prosthetics Clinic', rite: 'Splice a neural bridge without synthetic anesthetic.', secret: 'Planting dormant kill-switches inside corporate security implants.' }
        ],

        wondersFantasy: [
            { name: 'The Singing Obelisk', kind: 'Ancient Wonder', desc: 'A black glass spire that hums in pure fifths whenever storms gather within fifty leagues.' },
            { name: 'Vault of the Brass Chronometer', kind: 'Lost Ruin', desc: 'A sunken clockwork library whose gears still turn once every solar eclipse.' },
            { name: 'Crown of Star-Iron', kind: 'Legendary Artifact', desc: 'Forged from a fallen star; grants the wearer immunity to fear and the voices of drowned kings.' },
            { name: 'The Mirror-Bridge of Tides', kind: 'Natural Wonder', desc: 'A natural sea-arch of luminescent alabaster visible only during neap tide.' },
            { name: 'Grimoire of Seven Seams', kind: 'Legendary Artifact', desc: 'Bound in pale sea-serpent hide; its blank pages fill themselves when carried into uncharted territory.' },
            { name: 'The Hollow Lighthouse', kind: 'Lost Ruin', desc: 'Its green flame burns without oil and reveals phantom ships sailing beneath the waves.' }
        ],
        wondersSciFi: [
            { name: 'Orbital Elevator Pylon Zero', kind: 'Mega-Structure', desc: 'A half-collapsed carbon tether rising into the upper stratosphere, still crackling with static.' },
            { name: 'The Tesseract Vault', kind: 'Xeno-Relic', desc: 'An interior chamber measurably larger inside than its external basalt shell.' },
            { name: 'Black-Box of the Ark Prometheus', kind: 'Lost Artifact', desc: 'Contains the uncorrupted star-charts back to Old Earth and 10,000 genetic templates.' },
            { name: 'The Glass Rift', kind: 'Planetary Wonder', desc: 'A 40-kilometer canyon fused into emerald trinitite by an ancient orbital strike.' },
            { name: 'The Singing Array', kind: 'Xeno-Relic', desc: 'Seven monolithic dishes buried in ice that spontaneously track invisible ships in deep space.' }
        ],

        npcRolesFantasy: [
            'Master Cartographer','Guild Factor','Disgraced Knight','High Inquisitor','Harbor Smuggler',
            'Court Chronicler','Relic Hunter','Archivist Mage','Tavernkeeper','Scout Captain',
            'Clockwork Artificer','Bounty Magistrate','Sewer-King','Retired Corsair','Herbalist Midwife',
            'Bell-Founder','Border Toll-Master','Cipher Scribe'
        ],
        npcRolesSciFi: [
            'Chief Telemetry Officer','Void-Ship Captain','Rogue Xenobiologist','Syndicate Fixer',
            'Starport Quartermaster','Cybernetic Surgeon','Reactor Engineer','Deep-Scan Pilot',
            'Bounty Broker','Dome Botanist','Black-Market AI Splicer','Atmospheric Diver','Signal Cryptographer'
        ],
        npcOriginsFantasy: ['Highland-Born','Coastal Seafarer','Old-Blood Noble','Guild-Raised','Frontier Wanderer','Cloister Scholar','Under-City Orphan'],
        npcOriginsSciFi: ['Terran-Born','Void-Born Belter','Augmented Colonial','Cryo-Sleeper','Station-Raised','Synthetic Envoy','Orbital-Grown'],
        npcVoices: [
            'Speaks in clipped nautical metaphors; pauses to tap a brass pipe.',
            'Raspy whisper, overly polite, never blinks when quoting prices.',
            'Booming laugh followed by sudden deadly seriousness.',
            'Hums old tavern ballads between sentences; taps silver rings on the table.',
            'Rapid, breathless cadence as if constantly watching for an ambush.',
            'Slow, deliberate drawl; ends half their questions with "—or so the ink claims."',
            'Cool, aristocratic monotone; wipes ink or oil from gloved fingers.',
            'Friendly, disarming smile that never quite reaches their eyes.'
        ],
        npcQuotesFantasy: [
            '"Gold spends anywhere, friend—but a clean map saves your throat."',
            '"Don’t step past the third lantern after curfew unless you’ve made peace with the river."',
            '"That crest? Haven’t seen it since the Long Winter. Tell me where you found it, quietly."',
            '"Keep your voice down. Even the tavern rafters have ears in this ward."'
        ],
        npcQuotesSciFi: [
            '"Transponders lie, credits don’t. Now show me the black-box you pulled from the crater."',
            '"Air’s cheap until a valve fails—so watch who you owe favors to on this dock."',
            '"That frequency isn’t human. Where did your scanner pick it up?"',
            '"Don’t trust corporate charts; half the old shafts aren’t even marked."'
        ],
        npcGear: [
            'a scarred sextant with a cracked sapphire lens',
            'a bundle of wax-sealed letters from three dead kings',
            'a pair of matching silver-inlaid pistols',
            'a heavy iron keyring holding seventeen unmatched keys',
            'a velvet-lined map tube chained directly to their belt',
            'a faintly glowing compass that points toward deep water instead of north',
            'a notched obsidian dagger wrapped in faded guild ribbon'
        ],
        npcIdealsFlaws: [
            'Ideal: Knowledge belongs in open hands. / Flaw: Cannot resist an unpicked lock or sealed archive.',
            'Ideal: Loyalty to the crew above every crown. / Flaw: Holds grudges for decades.',
            'Ideal: Every debt must be paid to the last copper. / Flaw: Recklessly gambles when stressed.',
            'Ideal: Preserve ancient wonders at all costs. / Flaw: Distrusts anyone wearing royal livery.'
        ],
        npcQuests: [
            'Needs discreet escorts to recover a locked strongbox from an abandoned watchtower before full moon.',
            'Will pay generously for anyone willing to chart a newly opened cavern/shaft two leagues outside town.',
            'Seeks proof that a local magistrate is falsifying customs ledgers for a rival faction.',
            'Offers a rare map fragment in exchange for rescuing an apprentice captured by bandits or smugglers.',
            'Wants a cursed heirloom quietly returned to the ruins it was stolen from—no questions asked.'
        ],
        npcSecrets: [
            'Possesses half of a torn treaty that could topple a sitting ruler.',
            'Secretly owes a blood-debt to the rival syndicate across the border.',
            'Knows the true location of a sealed vault beneath the local landmark.',
            'Is smuggling messages for an underground reformist movement.',
            'Survived an expedition everyone else believes perished.',
            'Is hunting the person who forged their family seal.',
            'Has been blackmailed by an agent of a shadowy espionage guild.'
        ],
        npcRelations: [
            'Sworn Rival of', 'Secretly Indebted to', 'Estranged Sibling of',
            'Former Apprentice to', 'Informant for', 'Hired Bodyguard of'
        ],

        hooksFantasy: [
            'A courier arrives half-frozen with a wax-sealed map whose ink changes under moonlight.',
            'Toll-collectors vanish overnight along the border road, leaving only silver bells behind.',
            'An ancient subterranean cistern is uncovered beneath the market square, echoing with dry wind.',
            'Mercenary banners gather outside town under a crest no living herald recognizes.',
            'A river barge drifts into harbor crewed by silent clockwork mariners.',
            'Three nights running, every rooster in town crowed at midnight while the stars dimmed.',
            'A noble’s heir offers 500 gold pieces to retrieve a portrait from a burned manor—before dawn.'
        ],
        hooksSciFi: [
            'An unencrypted distress beacon pulses on a dead frequency from beneath the local crater.',
            'A cargo shuttle lands unannounced with zero transponder ID and frost-sealed cryo pods.',
            'Atmospheric scrubbers detect an artificial isotope spike two clicks north of the perimeter.',
            'A syndicate broker offers triple credits to retrieve a black-box core before orbital security arrives.',
            'Subsurface seismic sensors map a hollow geometric shaft descending three kilometers straight down.',
            'Every holo-display in the starport flashed a 4-second alien star-map before rebooting.'
        ],

        makePlace(rng, coastal = false, isSciFi = false) {
            if (isSciFi) {
                const root = this.sciRoots[Math.floor(rng() * this.sciRoots.length)];
                const capRoot = root.charAt(0).toUpperCase() + root.slice(1);
                if (coastal && rng() > 0.4) return `${capRoot} ${this.sciPortSuffixes[Math.floor(rng() * this.sciPortSuffixes.length)]}`;
                const num = rng() > 0.62 ? `-${Math.floor(1 + rng() * 9)}` : ` ${this.sciSuffixes[Math.floor(rng() * this.sciSuffixes.length)]}`;
                return capRoot + num;
            }
            const a = this.syl1[Math.floor(rng() * this.syl1.length)];
            const b = rng() > 0.45 ? this.syl2[Math.floor(rng() * this.syl2.length)] : '';
            const c = coastal && rng() > 0.5
                ? ['haven','port','bay','quay','watch','wick'][Math.floor(rng() * 6)]
                : this.syl3[Math.floor(rng() * this.syl3.length)];
            return a + b + c;
        },
        makeRealm(rng, isSciFi = false) {
            if (isSciFi) {
                const raw = this.sciRoots[Math.floor(rng() * this.sciRoots.length)];
                const root = raw.charAt(0).toUpperCase() + raw.slice(1);
                return { shortName: root, fullName: this.sciFactions[Math.floor(rng() * this.sciFactions.length)] + root };
            }
            const forms = ['Kingdom of ', 'Grand Duchy of ', 'Republic of ', 'Principality of ', 'Dominion of ', 'Freeholds of '];
            const root = this.makePlace(rng, false, false);
            return { shortName: root, fullName: forms[Math.floor(rng() * forms.length)] + root };
        },
        makeRuler(rng, isSciFi = false) {
            if (isSciFi) {
                const last = this.sciSurnames[Math.floor(rng() * this.sciSurnames.length)];
                return `${this.sciTitles[Math.floor(rng() * this.sciTitles.length)]} ${this.rulerNames[Math.floor(rng() * this.rulerNames.length)]} ${last.charAt(0).toUpperCase() + last.slice(1)}`;
            }
            return `${this.rulerPre[Math.floor(rng() * this.rulerPre.length)]} ${this.rulerNames[Math.floor(rng() * this.rulerNames.length)]} ${this.epithets[Math.floor(rng() * this.epithets.length)]}`;
        },
        makeMotto(rng, isSciFi = false) {
            const list = isSciFi ? this.sciMottos : this.mottos;
            return list[Math.floor(rng() * list.length)];
        },
        makeOcean(rng, isSciFi = false) {
            if (isSciFi) {
                const code = ['Alpha', 'Beta', 'VII', 'Prime', 'Zero', 'IX'][Math.floor(rng() * 6)];
                return `${this.sciBasins[Math.floor(rng() * this.sciBasins.length)]} ${code}`;
            }
            return `${this.oceanPre[Math.floor(rng() * this.oceanPre.length)]} ${this.oceanPost[Math.floor(rng() * this.oceanPost.length)]}`;
        },
        makePersonName(rng, isSciFi = false) {
            const first = this.rulerNames[Math.floor(rng() * this.rulerNames.length)];
            const lastPool = isSciFi ? this.sciSurnames : this.surnames;
            const last = lastPool[Math.floor(rng() * lastPool.length)];
            return `${first} ${last.charAt(0).toUpperCase() + last.slice(1)}`;
        },
        makeHook(rng, isSciFi = false) {
            const pool = isSciFi ? this.hooksSciFi : this.hooksFantasy;
            return pool[Math.floor(rng() * pool.length)];
        }
    };

    Atlas.NameGen = NameGen;

    let codexSubFilter = 'all';
    let placesSearch = '';
    let codexSearch = '';
    let lastTableEncounter = '';

    function extractShortName(fullName) {
        const cleaned = String(fullName || '').trim();
        if (!cleaned) return 'Realm';
        const prefixes = [
            'Kingdom of ', 'Grand Duchy of ', 'Republic of ', 'Principality of ',
            'Dominion of ', 'Freeholds of ', 'Orbital Directorate of ', 'Free Colonies of ',
            'Technocratic Combine of ', 'Helios Syndicate of ', 'Sovereign Hegemony of ',
            'Frontier Accord of ', 'Vanguard Compact of ', 'Empire of ', 'Duchy of ', 'The '
        ];
        for (const p of prefixes) {
            if (cleaned.toLowerCase().startsWith(p.toLowerCase())) {
                const rest = cleaned.slice(p.length).trim();
                if (rest) return rest;
            }
        }
        return cleaned;
    }

    function createProceduralNPC(world, rng, forcedLandmark = null) {
        const isSciFi = world.mode === 'scifi';
        const lm = forcedLandmark || (world.landmarks.length ? world.landmarks[Math.floor(rng() * world.landmarks.length)] : null);
        const rolePool = isSciFi ? NameGen.npcRolesSciFi : NameGen.npcRolesFantasy;
        const originPool = isSciFi ? NameGen.npcOriginsSciFi : NameGen.npcOriginsFantasy;
        const orgPool = [...(world.guilds || []), ...(world.faiths || [])];
        const org = orgPool.length ? orgPool[Math.floor(rng() * orgPool.length)] : null;

        const name = NameGen.makePersonName(rng, isSciFi);
        const role = rolePool[Math.floor(rng() * rolePool.length)];
        const origin = originPool[Math.floor(rng() * originPool.length)];
        const voice = NameGen.npcVoices[Math.floor(rng() * NameGen.npcVoices.length)];
        const quotePool = isSciFi ? NameGen.npcQuotesSciFi : NameGen.npcQuotesFantasy;
        const quote = quotePool[Math.floor(rng() * quotePool.length)];
        const gear = NameGen.npcGear[Math.floor(rng() * NameGen.npcGear.length)];
        const idealFlaw = NameGen.npcIdealsFlaws[Math.floor(rng() * NameGen.npcIdealsFlaws.length)];
        const quest = NameGen.npcQuests[Math.floor(rng() * NameGen.npcQuests.length)];
        const secret = NameGen.npcSecrets[Math.floor(rng() * NameGen.npcSecrets.length)];

        return {
            id: `npc-${Date.now().toString(36)}-${Math.floor(rng() * 99999)}`,
            name, role, origin,
            landmarkId: lm ? lm.id : null,
            realmId: lm ? lm.realmId : -1,
            affiliation: org ? org.name : 'Independent',
            quote,
            relation: null,
            lore: `${quote}\n\n${name} is a ${origin} ${role} operating out of ${lm ? lm.name : 'the frontier'}, always carrying ${gear}.\n\nRoleplay Voice: ${voice}\n${idealFlaw}\n\nQuest Offer: ${quest}\n\nHidden Secret: ${secret}`
        };
    }

    function createProceduralBounty(world, rng) {
        const isSciFi = world.mode === 'scifi';
        const target = NameGen.makePersonName(rng, isSciFi);
        const lm = world.landmarks.length ? world.landmarks[Math.floor(rng() * world.landmarks.length)] : null;
        const org = (world.guilds && world.guilds.length) ? world.guilds[Math.floor(rng() * world.guilds.length)].name : 'Local Magistrates';
        const crimes = isSciFi ? [
            'Theft of encrypted orbital telemetry cores',
            'Sabotage of atmospheric scrubber array',
            'Unauthorized smuggling of xeno-artifacts',
            'Piracy along shuttle transit lanes'
        ] : [
            'Theft of royal cipher seals and treasury silver',
            'Banditry along the bordered caravan roads',
            'Unsanctioned necromancy & tomb-robbing',
            'Smuggling cursed relics past harbor customs'
        ];
        const crime = crimes[Math.floor(rng() * crimes.length)];
        const reward = isSciFi ? `${(2 + Math.floor(rng() * 14)) * 1000} Credits` : `${(2 + Math.floor(rng() * 12)) * 100} Gold Crowns`;

        return {
            id: `bounty-${Date.now().toString(36)}-${Math.floor(rng() * 9999)}`,
            title: `Wanted: ${target}`,
            reward,
            employer: org,
            landmarkId: lm ? lm.id : null,
            lore: `Target: ${target}\nIssued By: ${org}\nBounty: ${reward} (Alive preferred)\nLast Seen: Near ${lm ? lm.name : 'the frontier'}\n\nOffense: ${crime}.\n\nComplication: Target has local sympathizers and a fast escape route prepared.`
        };
    }

    function buildMiniDelve(lm, biome, rng, isSciFi) {
        const arch = isSciFi
            ? ['Brushed titanium blast-doors etched with pre-Exodus serials', 'Shattered obsidian pylons humming with residual static', 'Sunken geodesic dome half-buried in regolith']
            : ['Moss-choked basalt pillars carved with forgotten star-runes', 'Flooded marble catacombs echoing with distant bells', 'Toppled iron-banded watchtower fused by ancient lightning'];
        const hazards = isSciFi
            ? ['Cracked airlock seals venting freezing nitrogen', 'Motion-triggered sentry laser grid', 'Electrified flooded maintenance conduit']
            : ['Sinking flagstones over a spike-lined cistern', 'Choking spore-moss along the collapsed arch', 'Whispering wind that extinguishes mundane torches'];
        const puzzles = isSciFi
            ? ['3-dial harmonic frequency lock matching nearby star beacons', 'Corrupted AI terminal demanding pre-Landfall clearance codes']
            : ['Rotating zodiac bronze ring missing its winter crescent', 'Pair of stone scales requiring an oath spoken in truth'];
        const guardians = isSciFi
            ? ['Rogue security mech with frayed armor', 'Swarm of crystalline silicate-crawlers', 'Holographic warden defending its core']
            : ['Stone-carved gargoyle knights', 'Nest of pale cave-wyverns', 'Undead watch-captain bound to an unbroken oath'];
        const rewards = isSciFi
            ? ['An intact pre-Exodus fusion cell & encrypted star-map', 'Prototype stealth cloak & medical nanite cache', 'Syndicate cipher key worth 8,000 credits']
            : ['A silver-inlaid spellbook & 400 ancient gold crowns', 'An unrusted star-iron blade that hums near danger', 'A royal signet ring proving rightful claim to a lost barony'];

        return `4-Stage Delve (${biome}):\n• Architecture: ${arch[Math.floor(rng() * arch.length)]}.\n• Threshold Hazard: ${hazards[Math.floor(rng() * hazards.length)]}.\n• Lock / Puzzle: ${puzzles[Math.floor(rng() * puzzles.length)]}.\n• Guardian: ${guardians[Math.floor(rng() * guardians.length)]}.\n• Vault Reward: ${rewards[Math.floor(rng() * rewards.length)]}.`;
    }

    function rollTableEncounter(world, kind) {
        const isSciFi = world.mode === 'scifi';
        const rng = Atlas.createPRNG(`${world.seed}-enc-${Date.now()}`);
        const lm = world.landmarks.length ? world.landmarks[Math.floor(rng() * world.landmarks.length)].name : 'the road';
        const npc = world.npcs.length ? world.npcs[Math.floor(rng() * world.npcs.length)].name : 'a hooded stranger';

        if (kind === 'tavern') {
            const tav = (isSciFi ? NameGen.tavernsSciFi : NameGen.tavernsFantasy)[Math.floor(rng() * 6)];
            return `🍺 TAVERN SCENE (${tav.name}): ${npc} slides into the booth opposite the party, ordering ${tav.drink}, and whispers: "${NameGen.makeHook(rng, isSciFi)}"`;
        }
        if (kind === 'road') {
            return `🥾 ROAD ENCOUNTER (Near ${lm}): ${NameGen.makeHook(rng, isSciFi)} (Twist: Scouts from a rival guild are watching from the ridge.)`;
        }
        if (kind === 'sea') {
            const ship = world.ships?.length ? world.ships[Math.floor(rng() * world.ships.length)].name : 'an unmarked vessel';
            return `⛵ MARITIME ENCOUNTER: ${ship} signals with lanterns in heavy mist—half its crew is missing and the ship’s compass spins wildly.`;
        }
        return `🗿 RUIN / DELVE TWIST: As torches flare inside ${lm}, carved murals shift to depict one of the party members holding a familiar relic.`;
    }

    // =========================================================================
    // DEEP CONTEXTUAL LORE SYNTHESIS
    // =========================================================================
    Atlas.synthesizeWorldLore = function (world, rng) {
        const { cells, realms, landmarks } = world;
        const isSciFi = world.mode === 'scifi';

        world.worldName = isSciFi
            ? `${NameGen.sciRoots[Math.floor(rng() * NameGen.sciRoots.length)]}-${Math.floor(10 + rng() * 89)}b`
            : NameGen.makePlace(rng, false, false);

        world.oceans = [
            { name: NameGen.makeOcean(rng, isSciFi), x: Atlas.MAP_W * 0.16, y: Atlas.MAP_H * 0.22 },
            { name: NameGen.makeOcean(rng, isSciFi), x: Atlas.MAP_W * 0.82, y: Atlas.MAP_H * 0.78 }
        ];

        // 1. Cosmology, Threats, Festivals, Superstitions, Wonders & Bounties
        const mythPool = isSciFi ? NameGen.creationMythsSciFi : NameGen.creationMythsFantasy;
        const techPool = isSciFi ? NameGen.magicOrTechSciFi : NameGen.magicOrTechFantasy;
        const threatPool = [...(isSciFi ? NameGen.threatsSciFi : NameGen.threatsFantasy)].sort(() => rng() - 0.5);
        const festPool = isSciFi ? NameGen.festivalsSciFi : NameGen.festivalsFantasy;
        const superPool = isSciFi ? NameGen.superstitionsSciFi : NameGen.superstitionsFantasy;
        const wonderTemplates = [...(isSciFi ? NameGen.wondersSciFi : NameGen.wondersFantasy)].sort(() => rng() - 0.5);

        const wonders = wonderTemplates.slice(0, 4).map((wt, idx) => {
            const lm = landmarks.length ? landmarks[(idx * 2) % landmarks.length] : null;
            return {
                id: `wonder-${idx}`, name: wt.name, kind: wt.kind,
                landmarkId: lm ? lm.id : null,
                lore: `${wt.desc}\n\nRumored Location: Near ${lm ? lm.name : 'the uncharted wastes'}.`
            };
        });

        world.cosmology = {
            myth: mythPool[Math.floor(rng() * mythPool.length)],
            paradigm: techPool[Math.floor(rng() * techPool.length)],
            calendar: isSciFi ? '412-Day Orbital Cycle (36hr Rotation)' : '12 Lunar Months · 4 Seasonal Tides · Solstice Festival',
            festival: festPool[Math.floor(rng() * festPool.length)],
            superstition: superPool[Math.floor(rng() * superPool.length)],
            threat: threatPool[0],
            wonders,
            bounties: []
        };

        // 2. Faiths
        const faithTemplates = [...(isSciFi ? NameGen.faithSciFi : NameGen.faithFantasy)].sort(() => rng() - 0.5);
        const faithCount = Math.min(faithTemplates.length, Math.max(4, Math.min(6, realms.length + 1)));
        world.faiths = faithTemplates.slice(0, faithCount).map((tpl, idx) => {
            const lm = landmarks.length ? landmarks[idx % landmarks.length] : null;
            const r = realms.length ? realms[idx % realms.length] : null;
            return {
                id: `faith-${idx}`, name: tpl.name, symbol: tpl.symbol, domain: tpl.domain,
                holySiteId: lm ? lm.id : null, patronRealmId: r ? r.id : -1,
                lore: `Core Domain: ${tpl.domain}\nClergy Title: ${tpl.clergy}\nSacred Relic: ${tpl.relic}\n\nTenets: ${tpl.tenets}\nTaboo: ${tpl.taboo}\n\nGrand Seat: ${lm ? lm.name : 'Hidden Shrines'} (${r ? r.shortName : 'Wandering'}).`
            };
        });

        // 3. Guilds
        const guildTemplates = [...(isSciFi ? NameGen.guildSciFi : NameGen.guildFantasy)].sort(() => rng() - 0.5);
        const hubs = landmarks.filter(l => l.type !== 'ruin');
        world.guilds = guildTemplates.slice(0, 5).map((tpl, idx) => {
            const hq = hubs.length ? hubs[idx % hubs.length] : (landmarks[0] || null);
            const influence = ['Dominant', 'Rising', 'Clandestine', 'Entrenched'][idx % 4];
            return {
                id: `guild-${idx}`, name: tpl.name, type: tpl.type, symbol: tpl.symbol, influence,
                hqId: hq ? hq.id : null, realmId: hq ? hq.realmId : -1,
                lore: `Public Front: ${tpl.front}\nHeadquarters: ${hq ? hq.name : 'Free Cities'} (${influence} influence).\nInitiation Rite: ${tpl.rite}\n\nWhispered Secret: ${tpl.secret}`
            };
        });

        // 4. Realms (Customs, Forces, Wilderness Hazards, Diplomacy)
        const stances = ['Trade Pact', 'Border Rivalry', 'Fragile Truce', 'Cold War', 'Secret Alliance'];
        const lawPool = isSciFi ? NameGen.lawsSciFi : NameGen.lawsFantasy;
        const hazPool = isSciFi ? NameGen.biomeHazardsSciFi : NameGen.biomeHazardsFantasy;

        realms.forEach((r, idx) => {
            const biomeCounts = {};
            let coastalCount = 0;
            let topBiome = 'plains', topCount = 0;
            r.cells.forEach(cid => {
                const b = cells[cid].biome;
                biomeCounts[b] = (biomeCounts[b] || 0) + 1;
                if (biomeCounts[b] > topCount) { topCount = biomeCounts[b]; topBiome = b; }
                if (cells[cid].isCoastal) coastalCount++;
            });

            const faith = world.faiths[idx % world.faiths.length];
            r.faithId = faith ? faith.id : null;
            r.government = (isSciFi ? NameGen.govSciFi : NameGen.govFantasy)[Math.floor(rng() * (isSciFi ? NameGen.govSciFi.length : NameGen.govFantasy.length))];
            const localLaw = lawPool[Math.floor(rng() * lawPool.length)];
            const localHazard = hazPool[topBiome] || hazPool.plains;

            r.relations = [];
            if (realms.length > 1) {
                r.relations.push({ realmId: realms[(idx + 1) % realms.length].id, stance: stances[Math.floor(rng() * stances.length)] });
                if (realms.length > 2) r.relations.push({ realmId: realms[(idx + 2) % realms.length].id, stance: stances[Math.floor(rng() * stances.length)] });
            }

            const traits = [];
            let unitName = isSciFi ? 'Orbital Drop-Troopers' : 'Ironbound Pikemen';
            if (isSciFi) {
                if ((biomeCounts.mountain || 0) > 14) { r.exports.push('Titanium & Helium-3'); traits.push('high-yield tectonic mines'); unitName = 'Exo-Frame Ridge Commandos'; }
                if ((biomeCounts.forest || 0) + (biomeCounts.taiga || 0) + (biomeCounts.jungle || 0) > 20) { r.exports.push('Bio-Polymers & Spores'); traits.push('xenobotanical domes'); }
                if ((biomeCounts.desert || 0) > 15) { r.exports.push('Solar Silica & Rare Earths'); traits.push('solar-collector basins'); unitName = 'Dune-Skimmer Dragoons'; }
                if (coastalCount > 12) { r.exports.push('Deuterium & Hydro-Fuels'); traits.push('orbital launch bays'); unitName = 'Deep-Sea & Sub-Orbital Marines'; }
                if (r.exports.length === 0) r.exports.push('Hydroponic Grain & Synthetics');
                if (traits.length === 0) traits.push('terraformed sectors');
                const relText = r.relations.map(rel => `${realms[rel.realmId].shortName} (${rel.stance})`).join(', ');
                r.lore = `${r.fullName} (${r.government}) administers ${r.cells.length} grid-sectors across ${world.worldName}, anchored by ${traits.join(' and ')}. Commanded by ${r.ruler}.\n\nSignature Forces: ${unitName}.\nNotable Law: ${localLaw}\nWilderness Hazard: ${localHazard}.\nDiplomacy: ${relText || 'Isolated'}.`;
            } else {
                if ((biomeCounts.mountain || 0) > 14) { r.exports.push('Runed Iron & Slate'); traits.push('fortified mountain passes'); unitName = 'Crag-Warden Halberdiers'; }
                if ((biomeCounts.forest || 0) + (biomeCounts.taiga || 0) > 22) { r.exports.push('Heartwood Timber & Furs'); traits.push('ancient sylvan groves'); unitName = 'Sylvan Longbow Rangers'; }
                if ((biomeCounts.desert || 0) > 15) { r.exports.push('Sun-Glass & Myrrh'); traits.push('caravan dunes'); unitName = 'Sun-Lance Outriders'; }
                if (coastalCount > 12) { r.exports.push('Ambergris & Spices'); traits.push('deepwater harbors'); unitName = 'Gilded Corsair Marines'; }
                if (r.exports.length === 0) r.exports.push('Golden Grain & Wool');
                if (traits.length === 0) traits.push('fertile river valleys');
                const relText = r.relations.map(rel => `${realms[rel.realmId].shortName} (${rel.stance})`).join(', ');
                r.lore = `${r.fullName} is a ${r.government} renowned across ${world.worldName} for its ${traits.join(' and ')}. Ruled by ${r.ruler}, its banner flies above ${r.cells.length} leagues.\n\nSignature Forces: ${unitName}.\nLocal Law: ${localLaw}\nWilderness Hazard: ${localHazard}.\nDiplomacy: ${relText || 'Isolated'}.`;
            }
        });

        // 5. Landmarks
        landmarks.forEach(lm => {
            const c = cells[lm.cellId];
            const rName = lm.realmId !== -1 ? realms[lm.realmId].shortName : (isSciFi ? 'the Unclaimed Sector' : 'the Unclaimed Frontier');
            const hook1 = NameGen.makeHook(rng, isSciFi);
            const hook2 = NameGen.makeHook(rng, isSciFi);
            const tavernPool = isSciFi ? NameGen.tavernsSciFi : NameGen.tavernsFantasy;
            const tav = tavernPool[Math.floor(rng() * tavernPool.length)];
            const tavKeeper = NameGen.makePersonName(rng, isSciFi);
            const localHazard = hazPool[c.biome] || hazPool.plains;

            lm.tavern = lm.type === 'ruin' ? (isSciFi ? 'Abandoned Relay Camp' : 'Broken Pillar Camp') : tav.name;
            lm.population = lm.type === 'capital' ? `${Math.floor(28 + rng() * 65)},000`
                : lm.type === 'port' ? `${Math.floor(9 + rng() * 24)},000`
                : lm.type === 'ruin' ? 'Uninhabited (0–20 scavengers)'
                : `${Math.floor(12 + rng() * 48) * 100}`;

            const tavernBlock = lm.type === 'ruin'
                ? buildMiniDelve(lm, c.biome, rng, isSciFi)
                : `Famous Gathering Spot: ${tav.name} (run by ${tavKeeper}) — House Drink: ${tav.drink}. Atmosphere: ${tav.vibe}.\nLocal Hazard Beyond Walls: ${localHazard}.`;

            if (isSciFi) {
                if (lm.type === 'capital') lm.lore = `Primary Command Nexus of ${rName} (Pop. ${lm.population}), fortified with orbital defense grids.\n\n${tavernBlock}\n\nIntercepted Comms:\n• ${hook1}\n• ${hook2}`;
                else if (lm.type === 'port') lm.lore = `Heavy-lift Starport of ${rName} (Pop. ${lm.population}).\n\n${tavernBlock}\n\nIntercepted Comms:\n• ${hook1}`;
                else if (lm.type === 'ruin') lm.lore = `Pre-human Xeno-Monolith rising from ${c.biome} terrain.\n\n${tavernBlock}\n\nField Log:\n• ${hook1}`;
                else lm.lore = `Pressurized Colony Outpost (Pop. ${lm.population}) monitoring the ${c.biome} frontier of ${rName}.\n\n${tavernBlock}\n\nIntercepted Comms:\n• ${hook1}`;
            } else {
                if (lm.type === 'capital') lm.lore = `Seat of power for ${rName} (Pop. ${lm.population}), built upon ${c.biome} terrain.\n\n${tavernBlock}\n\nLocal Rumors:\n• ${hook1}\n• ${hook2}`;
                else if (lm.type === 'port') lm.lore = `A salt-stained maritime haven of ${rName} (Pop. ${lm.population}).\n\n${tavernBlock}\n\nLocal Rumor:\n• ${hook1}`;
                else if (lm.type === 'ruin') lm.lore = `Shattered monoliths of pre-cataclysm stone rising out of ${c.biome}.\n\n${tavernBlock}\n\nLocal Rumor:\n• ${hook1}`;
                else lm.lore = `A walled hold of ${rName} (Pop. ${lm.population}) overlooking ${c.biome} approaches.\n\n${tavernBlock}\n\nLocal Rumor:\n• ${hook1}`;
            }
        });

        // 6. Ships & Monsters
        (world.ships || []).forEach(s => {
            const captain = NameGen.makePersonName(rng, isSciFi);
            const rName = s.realmId !== -1 ? realms[s.realmId].shortName : 'Free Seas';
            const cargos = isSciFi
                ? ['Helium-3 Canisters & Sealed Bio-Samples', 'Cryo-Seeds & Medical Nanites', 'Rare-Earth Ingots & Military Parts']
                : ['Spiced Wine, Silk & Sealed Royal Letters', 'Silver Bullion & Exotic Tea', 'Heartwood Timber & Dwarven Iron'];
            s.captain = captain;
            s.cargo = cargos[Math.floor(rng() * cargos.length)];
            s.lore = `${s.name} sails under the colors of ${rName}, captained by ${captain}.\n\nManifest: ${s.cargo}\n\nLogbook Entry: Crew sighted strange lights beneath the hull three nights past during dead calm.\n\nEncounter Hook: ${NameGen.makeHook(rng, isSciFi)}`;
        });

        (world.seaMonsters || []).forEach(m => {
            m.lore = `${m.name} (${m.caption}) haunts the deep currents here. Sailors drop copper tokens overboard for safe passage.\n\nWeakness / Countermeasure: ${isSciFi ? 'Sub-harmonic depth charges disrupt its sensory fins.' : 'Blinding pitch-fire and iron harpoons at dawn.'}\n\nRumor: ${NameGen.makeHook(rng, isSciFi)}`;
        });

        // 7. Expanded NPCs (Up to 24!) + Inter-NPC Relationship Web
        world.npcs = [];
        const npcCount = Math.min(24, Math.max(12, landmarks.length + 4));
        for (let i = 0; i < npcCount; i++) {
            world.npcs.push(createProceduralNPC(world, rng, landmarks[i % landmarks.length]));
        }
        for (let i = 0; i < world.npcs.length; i++) {
            if (world.npcs.length < 2) break;
            const other = world.npcs[(i + 3) % world.npcs.length];
            if (other.id !== world.npcs[i].id) {
                const label = NameGen.npcRelations[Math.floor(rng() * NameGen.npcRelations.length)];
                world.npcs[i].relation = { npcId: other.id, label };
            }
        }

        // 8. Bounty & Contract Board
        for (let i = 0; i < 4; i++) {
            world.cosmology.bounties.push(createProceduralBounty(world, rng));
        }

        // 9. Expanded 10-Era Historical Timeline
        const r0 = realms[0]?.shortName || world.worldName;
        const r1 = realms[1]?.shortName || r0;
        const r2 = realms[2]?.shortName || r1;
        const lmCap = landmarks.find(l => l.type === 'capital') || landmarks[0];
        const lmPort = landmarks.find(l => l.type === 'port') || landmarks[Math.min(1, landmarks.length - 1)];
        const lmRuin = landmarks.find(l => l.type === 'ruin') || landmarks[landmarks.length - 1];
        const f0 = world.faiths[0]?.name || 'the First Creed';
        const f1 = world.faiths[1]?.name || f0;
        const g0 = world.guilds[0]?.name || 'the First Guild';
        const n0 = world.npcs[0]?.name || 'an unnamed traveler';
        const n1 = world.npcs[1]?.name || 'a rogue factor';
        const w0 = wonders[0]?.name || 'the Old Vault';

        if (isSciFi) {
            world.worldLore = `Orbital Survey Designation: ${world.worldName}. Following the First Exodus, ${realms.length} colonial syndicates staked claims across its terraformed basins.\n\nActive Global Threat: ${world.cosmology.threat}`;
            world.timeline = [
                { id: 'tl-0', year: 'CY -080 · SEEDING', title: `Terraforming Probes Arrive`, desc: `Autonomous ring-engines reshape the atmosphere above ${world.oceans[0].name}.` },
                { id: 'tl-1', year: 'CY 000 · LANDFALL', title: `Colony Dropships Touch ${world.worldName}`, desc: `First atmospheric scrubbers ignite above ${lmCap ? lmCap.name : 'Sector Zero'}.` },
                { id: 'tl-2', year: 'CY 042 · DISCOVERY', title: `Unearthing of ${w0}`, desc: `Surveyors detect anomalous pre-human geometry beneath ${lmRuin ? lmRuin.name : 'the highlands'}.` },
                { id: 'tl-3', year: 'CY 088 · THE CHARTER', title: `Rise of ${r0} & ${r1}`, desc: `Regional governors ratify territorial sector boundaries after the Salt-Basin Accord.` },
                { id: 'tl-4', year: 'CY 148 · SCHISM', title: `Founding of ${f0}`, desc: `Pilgrims and telemetry monks establish sanctuaries near ${lmRuin ? lmRuin.name : 'the deep ridge'}.` },
                { id: 'tl-5', year: 'CY 215 · SILENT DECADE', title: `The Ion Blackout`, desc: `Ten years of solar flares sever orbital links; ${r2} nearly collapses before ${f1} intervenes.` },
                { id: 'tl-6', year: 'CY 279 · SYNDICATION', title: `${g0} Monopoly`, desc: `Mag-rail and orbital freight networks link ${lmPort ? lmPort.name : 'major starports'} across ${world.worldName}.` },
                { id: 'tl-7', year: 'CY 334 · MUTINY', title: `The Dome Nine Uprising`, desc: `Miners seize helium extractors until corporate strike-teams restore order in blood.` },
                { id: 'tl-8', year: 'CY 391 · SKIRMISH', title: `The ${lmPort ? lmPort.name : 'Orbit'} Blockade`, desc: `Escort destroyers clash over Deuterium shipments; ${n1} brokers an uneasy ceasefire.` },
                { id: 'tl-9', year: 'CY 412 · PRESENT', title: `Shadows Over ${lmCap ? lmCap.name : world.worldName}`, desc: `Whispers spread that ${n0} recovered encrypted coordinates to a buried pre-Exodus vault.` }
            ];
        } else {
            world.worldLore = `Atlas of ${world.worldName}: Shaped by ancient tectonic upheavals and divided among ${realms.length} rising powers.\n\nCurrent World Crisis: ${world.cosmology.threat}`;
            world.timeline = [
                { id: 'tl-0', year: '0E 001 · FIRST FIRES', title: `The Sundering of ${world.worldName}`, desc: `Ancient peaks rose from the ${world.oceans[0].name}, leaving ${w0} at ${lmRuin ? lmRuin.name : 'the high passes'}.` },
                { id: 'tl-1', year: '1E 220 · STAR-KINGS', title: `Fall of the Old Builders`, desc: `The pre-cataclysm builders vanished in a single crimson night, sealing their obsidian vaults.` },
                { id: 'tl-2', year: '2E 118 · FOUNDING', title: `Crowning of ${r0}`, desc: `Stone walls were raised at ${lmCap ? lmCap.name : 'the river fork'} to guard the first trade crossings.` },
                { id: 'tl-3', year: '2E 284 · REVELATION', title: `Prophecy of ${f0}`, desc: `The first temple bells rang across ${r1}, uniting scattered shrines even as ${f1} preached heresy.` },
                { id: 'tl-4', year: '2E 405 · COMET OMEN', title: `Year of the Pale Comet`, desc: `A twin-tailed star burned overhead for forty nights; three royal lines died without heirs.` },
                { id: 'tl-5', year: '3E 095 · GUILD CHARTER', title: `Formation of ${g0}`, desc: `Merchants and master artisans signed the Brass Compact, opening caravan roads to ${lmPort ? lmPort.name : 'the coast'}.` },
                { id: 'tl-6', year: '3E 240 · LONG WINTER', title: `Siege of the Border Marches`, desc: `A seven-year frost tested alliances between ${r0} and ${r2}, leaving haunted watchtowers.` },
                { id: 'tl-7', year: '3E 380 · CORSAIR WAR', title: `Battle of ${world.oceans[0].name}`, desc: `Privateers raided coastal holds until ${n1} brokered the Silver Harbor Truce.` },
                { id: 'tl-8', year: '4E 003 · ASH-RAIN', title: `Sinking of the Outer Reef`, desc: `Earthquakes cracked coastal lighthouses and awakened dormant creatures in the deep trench.` },
                { id: 'tl-9', year: '4E 012 · PRESENT DAY', title: `Rumors in ${lmCap ? lmCap.name : world.worldName}`, desc: `Travelers claim ${n0} holds an ancient seal tied to ${w0} and the ruins of ${lmRuin ? lmRuin.name : 'the frontier'}.` }
            ];
        }
    };

    // =========================================================================
    // MARKDOWN WIKI EXPORTER
    // =========================================================================
    function exportWorldMarkdown(world) {
        const lines = [];
        lines.push(`# Atlas of ${world.worldName}`);
        lines.push(`**Seed:** \`${world.seed}\` | **Mode:** ${world.mode.toUpperCase()}\n`);
        lines.push(`## World Overview\n${world.worldLore}\n`);
        if (world.cosmology) {
            lines.push(`- **Creation / Origins:** ${world.cosmology.myth}`);
            lines.push(`- **Arcane / Tech Paradigm:** ${world.cosmology.paradigm}`);
            lines.push(`- **Calendar:** ${world.cosmology.calendar}`);
            if (world.cosmology.festival) lines.push(`- **Major Festival:** ${world.cosmology.festival}`);
            if (world.cosmology.superstition) lines.push(`- **Common Superstition:** ${world.cosmology.superstition}`);
            if (world.cosmology.threat) lines.push(`- **Active Global Threat:** ${world.cosmology.threat}`);
            lines.push('');
            if ((world.cosmology.wonders || []).length) {
                lines.push(`## Legendary Wonders & Artifacts`);
                world.cosmology.wonders.forEach(w => lines.push(`### ✨ ${w.name} (${w.kind})\n${w.lore}\n`));
            }
            if ((world.cosmology.bounties || []).length) {
                lines.push(`## Bounty & Contract Board`);
                world.cosmology.bounties.forEach(b => lines.push(`### 📜 ${b.title} — ${b.reward}\n${b.lore}\n`));
            }
        }

        lines.push(`## Realms & Factions`);
        world.realms.forEach(r => {
            lines.push(`### ${r.name}\n- **Ruler:** ${r.ruler}\n- **Government:** ${r.government || '—'}\n- **Motto:** *"${r.motto}"*\n- **Exports:** ${r.exports.join(', ')}\n\n${r.lore}\n`);
        });

        lines.push(`## Landmarks & Sites`);
        world.landmarks.forEach(l => {
            lines.push(`### ${l.name} (${l.type.toUpperCase()})\n- **Population:** ${l.population || '—'} | **Hub:** ${l.tavern || '—'}\n\n${l.lore}\n`);
        });

        if ((world.faiths || []).length) {
            lines.push(`## Religions & Creeds`);
            world.faiths.forEach(f => lines.push(`### ${f.symbol} ${f.name}\n*${f.domain}*\n\n${f.lore}\n`));
        }
        if ((world.guilds || []).length) {
            lines.push(`## Guilds & Syndicates`);
            world.guilds.forEach(g => lines.push(`### ${g.symbol} ${g.name} (${g.influence})\n*${g.type}*\n\n${g.lore}\n`));
        }
        if ((world.npcs || []).length) {
            lines.push(`## Notable NPCs`);
            world.npcs.forEach(n => lines.push(`### ${n.name} — ${n.role}\n- **Origin:** ${n.origin} | **Affiliation:** ${n.affiliation}\n\n${n.lore}\n`));
        }
        if ((world.ships || []).length || (world.seaMonsters || []).length) {
            lines.push(`## Maritime Logs & Bestiary`);
            (world.ships || []).forEach(s => lines.push(`### ${s.name}\n- **Captain:** ${s.captain} | **Cargo:** ${s.cargo}\n\n${s.lore}\n`));
            (world.seaMonsters || []).forEach(m => lines.push(`### ${m.name}\n*${m.caption}*\n\n${m.lore}\n`));
        }
        if ((world.pins || []).length) {
            lines.push(`## Custom Cartographer Pins`);
            world.pins.forEach(p => lines.push(`### ${p.icon || '📍'} ${p.name}\n${p.lore}\n`));
        }
        if ((world.timeline || []).length) {
            lines.push(`## Historical Timeline`);
            world.timeline.forEach(ev => lines.push(`- **${ev.year} — ${ev.title}:** ${ev.desc}`));
        }

        const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
        const link = document.createElement('a');
        link.download = `${world.worldName.toLowerCase()}-wiki.md`;
        link.href = URL.createObjectURL(blob);
        link.click();
    }

    // =========================================================================
    // HERALDRY & INTERACTIVE INSPECTOR UI
    // =========================================================================
    function escapeHtml(s) {
        return String(s ?? '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
    }

    function heraldrySVG(color, seedStr, isSciFi) {
        const h = Atlas.hashString(seedStr);
        const clipId = `shieldClip-${h}`;
        if (isSciFi) {
            return `<svg class="heraldry-box" viewBox="0 0 48 54">
                <polygon points="24,3 44,14 44,38 24,50 4,38 4,14" fill="${color}" stroke="#6ef3ff" stroke-width="2"/>
                <polygon points="24,11 36,27 24,43 12,27" fill="none" stroke="#f2e8d5" stroke-width="2"/>
                <circle cx="24" cy="27" r="4" fill="#6ef3ff"/>
            </svg>`;
        }
        const patterns = [
            `<path d="M24,4 L24,48" stroke="#f2e8d5" stroke-width="5"/>`,
            `<path d="M4,22 L44,22 M24,4 L24,48" stroke="#f2e8d5" stroke-width="5"/>`,
            `<polygon points="24,11 33,24 24,37 15,24" fill="#ecc478"/>`,
            `<path d="M6,6 L42,42 M42,6 L6,42" stroke="#ecc478" stroke-width="4"/>`
        ];
        return `<svg class="heraldry-box" viewBox="0 0 48 54">
            <defs><clipPath id="${clipId}"><path d="M4,4 L44,4 L44,28 C44,40 24,50 24,50 C24,50 4,40 4,28 Z"/></clipPath></defs>
            <path d="M4,4 L44,4 L44,28 C44,40 24,50 24,50 C24,50 4,40 4,28 Z" fill="${color}" stroke="#d4a656" stroke-width="2.5"/>
            <g clip-path="url(#${clipId})">${patterns[h % patterns.length]}</g>
            <path d="M4,4 L44,4 L44,28 C44,40 24,50 24,50 C24,50 4,40 4,28 Z" fill="none" stroke="#d4a656" stroke-width="2"/>
        </svg>`;
    }

    function landmarkTypeLabel(type, isSciFi) {
        if (!isSciFi) return type.toUpperCase();
        return { capital: 'COMMAND NEXUS', port: 'STARPORT', town: 'COLONY HUB', ruin: 'XENO-MONOLITH' }[type] || type.toUpperCase();
    }

    function panToPoint(x, y, zoomFloor = 1.6) {
        Atlas.camera.x = x;
        Atlas.camera.y = y;
        Atlas.camera.zoom = Math.max(Atlas.camera.zoom, zoomFloor);
        Atlas.drawViewport();
    }

    function bindEntityChips(container) {
        container.querySelectorAll('[data-open-kind]').forEach(btn => {
            btn.addEventListener('click', () => {
                const rawId = btn.dataset.openId;
                const id = btn.dataset.openKind === 'realm' ? parseInt(rawId, 10) : rawId;
                Atlas.selectedEntity = { kind: btn.dataset.openKind, id };
                Atlas.activeTab = 'inspector';
                Atlas.renderLorePanel();
            });
        });
        container.querySelectorAll('[data-focus-lm]').forEach(btn => {
            btn.addEventListener('click', () => {
                const lm = Atlas.world.landmarks.find(l => l.id === btn.dataset.focusLm);
                if (lm) panToPoint(lm.x, lm.y, 1.8);
            });
        });
    }

    function attachHookButton(btnId, targetTextareaId, entity, isSciFi) {
        const btn = document.getElementById(btnId);
        const ta = document.getElementById(targetTextareaId);
        if (!btn || !ta) return;
        btn.addEventListener('click', () => {
            const rng = Atlas.createPRNG(`${Atlas.world.seed}-hook-${Date.now()}`);
            const hook = NameGen.makeHook(rng, isSciFi);
            entity.lore = (entity.lore ? entity.lore.trimEnd() + '\n\n' : '') + `• New Hook: ${hook}`;
            ta.value = entity.lore;
            ta.scrollTop = ta.scrollHeight;
        });
    }

    Atlas.renderLorePanel = function () {
        const world = Atlas.world;
        const container = Atlas.el.loreContainer;
        if (!world || !container) return;

        const isSciFi = world.mode === 'scifi';
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === Atlas.activeTab));

        // 1. WORLD TAB
        if (Atlas.activeTab === 'world') {
            const cos = world.cosmology || (world.cosmology = { myth: '', paradigm: '', calendar: '', festival: '', superstition: '', threat: '', wonders: [], bounties: [] });
            const wonders = cos.wonders || [];
            const bounties = cos.bounties || [];
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="flex:1">
                            <input class="lore-name-input" id="editWorldName" type="text" value="${escapeHtml(world.worldName)}">
                            <div class="lore-subtitle">${isSciFi ? 'Orbital Planetary Survey Dossier' : 'Chronicle of the Known World'}</div>
                        </div>
                    </div>
                    <div class="lore-meta">
                        <div class="meta-tag"><span>${isSciFi ? 'Factions' : 'Realms'}</span>${world.realms.length} Powers · ${(world.plates || []).length} Plates</div>
                        <div class="meta-tag"><span>Cast &amp; Sites</span>${world.landmarks.length} Sites · ${(world.npcs || []).length} NPCs</div>
                    </div>
                    <label class="control-label"><span>${isSciFi ? 'Planetary Survey' : 'World Overview'}</span></label>
                    <textarea class="lore-textarea" id="editWorldLore">${escapeHtml(world.worldLore)}</textarea>

                    <label class="control-label" style="margin-top:8px"><span>${isSciFi ? 'Active Planetary Threat' : 'Campaign Threat / Crisis'}</span></label>
                    <textarea class="lore-textarea" style="min-height:60px" id="editWorldThreat">${escapeHtml(cos.threat || '')}</textarea>

                    <label class="control-label" style="margin-top:8px"><span>${isSciFi ? 'Origins / Terraforming' : 'Creation Myth'}</span></label>
                    <textarea class="lore-textarea" style="min-height:60px" id="editWorldMyth">${escapeHtml(cos.myth)}</textarea>

                    <div class="control-row" style="margin-top:8px">
                        <div class="control-label"><span>${isSciFi ? 'Tech Paradigm' : 'Magic & Craft'}</span></div>
                        <input type="text" id="editWorldParadigm" value="${escapeHtml(cos.paradigm)}">
                    </div>
                    <div class="control-row">
                        <div class="control-label"><span>Calendar &amp; Cycles</span></div>
                        <input type="text" id="editWorldCal" value="${escapeHtml(cos.calendar)}">
                    </div>
                    <div class="control-row">
                        <div class="control-label"><span>Major Festival</span></div>
                        <input type="text" id="editWorldFest" value="${escapeHtml(cos.festival || '')}">
                    </div>
                    <div class="control-row">
                        <div class="control-label"><span>Folk Superstition</span></div>
                        <input type="text" id="editWorldSuper" value="${escapeHtml(cos.superstition || '')}">
                    </div>

                    ${wonders.length ? `<div class="sub-heading"><span>Wonders &amp; Relics</span></div>
                        <div class="chip-row">${wonders.map(w => `<button class="lore-chip" data-open-kind="wonder" data-open-id="${w.id}">✨ ${escapeHtml(w.name)}</button>`).join('')}</div>` : ''}
                    ${bounties.length ? `<div class="sub-heading"><span>Active Bounties</span></div>
                        <div class="chip-row">${bounties.map(b => `<button class="lore-chip" data-open-kind="bounty" data-open-id="${b.id}">📜 ${escapeHtml(b.title)}</button>`).join('')}</div>` : ''}
                    <button class="btn" id="btnExportMd" style="margin-top:10px;width:100%;justify-content:center">📝 Export Full Lore Wiki (.md)</button>
                </div>`;
            document.getElementById('editWorldName').addEventListener('change', e => {
                world.worldName = e.target.value.trim() || world.worldName;
                Atlas.renderMasterArtwork(); Atlas.drawViewport();
            });
            document.getElementById('editWorldLore').addEventListener('input', e => { world.worldLore = e.target.value; });
            document.getElementById('editWorldThreat').addEventListener('input', e => { cos.threat = e.target.value; });
            document.getElementById('editWorldMyth').addEventListener('input', e => { cos.myth = e.target.value; });
            document.getElementById('editWorldParadigm').addEventListener('input', e => { cos.paradigm = e.target.value; });
            document.getElementById('editWorldCal').addEventListener('input', e => { cos.calendar = e.target.value; });
            document.getElementById('editWorldFest').addEventListener('input', e => { cos.festival = e.target.value; });
            document.getElementById('editWorldSuper').addEventListener('input', e => { cos.superstition = e.target.value; });
            document.getElementById('btnExportMd').addEventListener('click', () => exportWorldMarkdown(world));
            bindEntityChips(container);
            return;
        }

        // 2. REALMS TAB
        if (Atlas.activeTab === 'realms') {
            container.innerHTML = world.realms.map(r => `
                <div class="list-item" data-realm="${r.id}">
                    <div><span class="swatch" style="background:${r.color}"></span><b>${escapeHtml(r.name)}</b></div>
                    <span style="color:var(--text-muted);font-size:0.78rem">${r.cells.length} ${isSciFi ? 'sec' : 'lgs'}</span>
                </div>`).join('');
            container.querySelectorAll('[data-realm]').forEach(node => {
                node.addEventListener('click', () => {
                    Atlas.selectedEntity = { kind: 'realm', id: parseInt(node.dataset.realm, 10) };
                    Atlas.activeTab = 'inspector';
                    Atlas.renderLorePanel();
                });
            });
            return;
        }

        // 3. LANDMARKS TAB
        if (Atlas.activeTab === 'places') {
            container.innerHTML = `
                <input class="search-box" id="searchPlaces" type="text" placeholder="Filter landmarks…" value="${escapeHtml(placesSearch)}">
                <div id="placesResults"></div>`;
            const box = document.getElementById('searchPlaces');
            const resultsDiv = document.getElementById('placesResults');

            const paintPlaces = () => {
                const q = placesSearch.toLowerCase();
                const filtered = world.landmarks.filter(l => l.name.toLowerCase().includes(q) || l.type.toLowerCase().includes(q));
                resultsDiv.innerHTML = filtered.length ? filtered.map(l => `
                    <div class="list-item" data-lm="${l.id}">
                        <div><b>${escapeHtml(l.name)}</b></div>
                        <span style="color:var(--gold);font-size:0.74rem;text-transform:uppercase">${landmarkTypeLabel(l.type, isSciFi)}</span>
                    </div>`).join('') : '<div style="color:var(--text-muted);font-size:0.86rem;padding:6px">No matching landmarks.</div>';

                resultsDiv.querySelectorAll('[data-lm]').forEach(node => {
                    node.addEventListener('click', () => {
                        const lm = world.landmarks.find(x => x.id === node.dataset.lm);
                        if (lm) {
                            Atlas.selectedEntity = { kind: 'landmark', id: lm.id };
                            Atlas.activeTab = 'inspector';
                            panToPoint(lm.x, lm.y, 1.8);
                            Atlas.renderLorePanel();
                        }
                    });
                });
            };

            box.addEventListener('input', e => { placesSearch = e.target.value; paintPlaces(); });
            paintPlaces();
            return;
        }

        // 4. CODEX TAB (Quick Table Encounter Roller + Faiths, Guilds, NPCs, Wonders & Bounties)
        if (Atlas.activeTab === 'codex') {
            container.innerHTML = `
                <div class="lore-card" style="padding:10px 12px;margin-bottom:10px">
                    <div class="sub-heading" style="margin-top:0"><span>🎲 Instant Table Encounter</span></div>
                    <div class="chip-row" style="margin-bottom:6px">
                        <button class="btn btn-sm" data-enc="tavern">🍺 Tavern</button>
                        <button class="btn btn-sm" data-enc="road">🥾 Road</button>
                        <button class="btn btn-sm" data-enc="sea">⛵ Sea</button>
                        <button class="btn btn-sm" data-enc="ruin">🗿 Ruin</button>
                    </div>
                    <div id="encounterOutput" style="font-size:0.84rem;color:var(--text-main);line-height:1.42">${escapeHtml(lastTableEncounter || 'Click a button above to roll a live GM encounter.')}</div>
                </div>
                <input class="search-box" id="searchCodex" type="text" placeholder="Search codex…" value="${escapeHtml(codexSearch)}">
                <div class="codex-filter" style="flex-wrap:wrap">
                    <button class="tab-btn ${codexSubFilter==='all'?'active':''}" data-cf="all">All</button>
                    <button class="tab-btn ${codexSubFilter==='faiths'?'active':''}" data-cf="faiths">${isSciFi?'Creeds':'Faiths'}</button>
                    <button class="tab-btn ${codexSubFilter==='guilds'?'active':''}" data-cf="guilds">${isSciFi?'Syndicates':'Guilds'}</button>
                    <button class="tab-btn ${codexSubFilter==='npcs'?'active':''}" data-cf="npcs">NPCs</button>
                    <button class="tab-btn ${codexSubFilter==='wonders'?'active':''}" data-cf="wonders">Wonders</button>
                    <button class="tab-btn ${codexSubFilter==='bounties'?'active':''}" data-cf="bounties">Bounties</button>
                </div>
                <div id="codexResults"></div>`;

            container.querySelectorAll('[data-enc]').forEach(btn => {
                btn.addEventListener('click', () => {
                    lastTableEncounter = rollTableEncounter(world, btn.dataset.enc);
                    document.getElementById('encounterOutput').textContent = lastTableEncounter;
                });
            });

            const sbox = document.getElementById('searchCodex');
            const resultsDiv = document.getElementById('codexResults');

            const paintCodex = () => {
                const q = codexSearch.toLowerCase();
                const faiths = (world.faiths || []).filter(f => f.name.toLowerCase().includes(q) || f.domain.toLowerCase().includes(q));
                const guilds = (world.guilds || []).filter(g => g.name.toLowerCase().includes(q) || g.type.toLowerCase().includes(q));
                const npcs = (world.npcs || []).filter(n => n.name.toLowerCase().includes(q) || n.role.toLowerCase().includes(q));
                const wonders = (world.cosmology?.wonders || []).filter(w => w.name.toLowerCase().includes(q) || w.kind.toLowerCase().includes(q));
                const bounties = (world.cosmology?.bounties || []).filter(b => b.title.toLowerCase().includes(q) || b.reward.toLowerCase().includes(q));

                let html = '';
                if (codexSubFilter === 'all' || codexSubFilter === 'bounties') {
                    html += `<div class="sub-heading"><span>Bounty &amp; Contract Board</span><button class="btn btn-sm" id="btnAddBounty">＋ Roll Bounty</button></div>`;
                    html += bounties.map(b => `<div class="list-item" data-open-kind="bounty" data-open-id="${b.id}"><div>📜 <b>${escapeHtml(b.title)}</b></div><span style="color:var(--gold);font-size:0.74rem">${escapeHtml(b.reward)}</span></div>`).join('');
                }
                if (codexSubFilter === 'all' || codexSubFilter === 'faiths') {
                    html += `<div class="sub-heading"><span>${isSciFi ? 'Creeds & Ideologies' : 'Religions & Cults'}</span><button class="btn btn-sm" id="btnAddFaith">＋ Add</button></div>`;
                    html += faiths.map(f => `<div class="list-item" data-open-kind="faith" data-open-id="${f.id}"><div>${f.symbol} <b>${escapeHtml(f.name)}</b></div></div>`).join('');
                }
                if (codexSubFilter === 'all' || codexSubFilter === 'guilds') {
                    html += `<div class="sub-heading"><span>${isSciFi ? 'Syndicates & Unions' : 'Guilds & Orders'}</span><button class="btn btn-sm" id="btnAddGuild">＋ Add</button></div>`;
                    html += guilds.map(g => `<div class="list-item" data-open-kind="guild" data-open-id="${g.id}"><div>${g.symbol} <b>${escapeHtml(g.name)}</b></div><span style="color:var(--text-muted);font-size:0.75rem">${escapeHtml(g.influence)}</span></div>`).join('');
                }
                if (codexSubFilter === 'all' || codexSubFilter === 'wonders') {
                    html += `<div class="sub-heading"><span>Wonders &amp; Relics</span><button class="btn btn-sm" id="btnAddWonder">＋ Add</button></div>`;
                    html += wonders.map(w => `<div class="list-item" data-open-kind="wonder" data-open-id="${w.id}"><div>✨ <b>${escapeHtml(w.name)}</b><div style="font-size:0.75rem;color:var(--text-muted)">${escapeHtml(w.kind)}</div></div></div>`).join('');
                }
                if (codexSubFilter === 'all' || codexSubFilter === 'npcs') {
                    html += `<div class="sub-heading"><span>Notable NPCs</span><button class="btn btn-sm" id="btnAddRandomNpc">＋ Roll NPC</button></div>`;
                    html += npcs.map(n => `<div class="list-item" data-open-kind="npc" data-open-id="${n.id}"><div><b>${escapeHtml(n.name)}</b><div style="font-size:0.76rem;color:var(--text-muted)">${escapeHtml(n.role)}</div></div></div>`).join('');
                }
                html += `<button class="btn" id="btnCodexExportMd" style="margin-top:10px;width:100%;justify-content:center">📝 Export Wiki (.md)</button>`;
                resultsDiv.innerHTML = html;

                document.getElementById('btnAddBounty')?.addEventListener('click', () => {
                    if (!world.cosmology) world.cosmology = { myth: '', paradigm: '', calendar: '', wonders: [], bounties: [] };
                    if (!world.cosmology.bounties) world.cosmology.bounties = [];
                    const rng = Atlas.createPRNG(`${world.seed}-bounty-${Date.now()}`);
                    const b = createProceduralBounty(world, rng);
                    world.cosmology.bounties.unshift(b);
                    Atlas.selectedEntity = { kind: 'bounty', id: b.id };
                    Atlas.activeTab = 'inspector';
                    Atlas.renderLorePanel();
                });

                document.getElementById('btnAddFaith')?.addEventListener('click', () => {
                    const f = {
                        id: `faith-${Date.now()}`, name: isSciFi ? 'New Orbital Creed' : 'New Sacred Order',
                        symbol: isSciFi ? '⚛️' : '🕯️', domain: 'Custom Tenets & Mysteries',
                        holySiteId: world.landmarks[0]?.id || null, patronRealmId: -1,
                        lore: 'Describe the core beliefs, rituals, and hidden schisms of this order.'
                    };
                    world.faiths.unshift(f);
                    Atlas.selectedEntity = { kind: 'faith', id: f.id };
                    Atlas.activeTab = 'inspector';
                    Atlas.renderLorePanel();
                });

                document.getElementById('btnAddGuild')?.addEventListener('click', () => {
                    const g = {
                        id: `guild-${Date.now()}`, name: isSciFi ? 'New Frontier Syndicate' : 'New Chartered Guild',
                        type: isSciFi ? 'Commerce & Recon' : 'Trade & Espionage',
                        symbol: isSciFi ? '🛰️' : '🧭', influence: 'Rising',
                        hqId: world.landmarks[0]?.id || null, realmId: -1,
                        lore: 'Detail this organization’s public charter, leadership, and secret goals.'
                    };
                    world.guilds.unshift(g);
                    Atlas.selectedEntity = { kind: 'guild', id: g.id };
                    Atlas.activeTab = 'inspector';
                    Atlas.renderLorePanel();
                });

                document.getElementById('btnAddWonder')?.addEventListener('click', () => {
                    if (!world.cosmology) world.cosmology = { myth: '', paradigm: '', calendar: '', wonders: [], bounties: [] };
                    if (!world.cosmology.wonders) world.cosmology.wonders = [];
                    const w = {
                        id: `wonder-${Date.now()}`, name: isSciFi ? 'Uncharted Anomaly' : 'Forgotten Relic',
                        kind: isSciFi ? 'Xeno-Relic' : 'Legendary Artifact',
                        landmarkId: world.landmarks[0]?.id || null,
                        lore: 'Describe the myth, strange properties, and location of this wonder.'
                    };
                    world.cosmology.wonders.unshift(w);
                    Atlas.selectedEntity = { kind: 'wonder', id: w.id };
                    Atlas.activeTab = 'inspector';
                    Atlas.renderLorePanel();
                });

                document.getElementById('btnAddRandomNpc')?.addEventListener('click', () => {
                    const rng = Atlas.createPRNG(`${world.seed}-npc-${Date.now()}`);
                    const npc = createProceduralNPC(world, rng);
                    world.npcs.unshift(npc);
                    Atlas.selectedEntity = { kind: 'npc', id: npc.id };
                    Atlas.activeTab = 'inspector';
                    Atlas.renderLorePanel();
                });

                document.getElementById('btnCodexExportMd').addEventListener('click', () => exportWorldMarkdown(world));
                bindEntityChips(resultsDiv);
            };

            sbox.addEventListener('input', e => { codexSearch = e.target.value; paintCodex(); });
            container.querySelectorAll('[data-cf]').forEach(btn => {
                btn.addEventListener('click', () => {
                    codexSubFilter = btn.dataset.cf;
                    container.querySelectorAll('[data-cf]').forEach(b => b.classList.toggle('active', b.dataset.cf === codexSubFilter));
                    paintCodex();
                });
            });
            paintCodex();
            return;
        }

        // 5. TIMELINE TAB
        if (Atlas.activeTab === 'timeline') {
            const events = world.timeline || [];
            container.innerHTML = `
                <div class="sub-heading" style="margin-top:0">
                    <span>${isSciFi ? 'Orbital Chronology' : 'Chronicle of Ages'}</span>
                    <button class="btn btn-sm" id="btnAddTimeline">＋ Add Event</button>
                </div>
                <div class="timeline-list">
                    ${events.map(ev => `
                        <div class="timeline-item" data-tl="${ev.id}">
                            <div style="display:flex;justify-content:space-between;align-items:center">
                                <div class="timeline-year" contenteditable="true" data-tl-year="${ev.id}">${escapeHtml(ev.year)}</div>
                                <button class="btn btn-sm" data-tl-del="${ev.id}" title="Delete event">✕</button>
                            </div>
                            <input class="timeline-title-input" type="text" value="${escapeHtml(ev.title)}" data-tl-title="${ev.id}">
                            <textarea class="timeline-desc" data-tl-desc="${ev.id}">${escapeHtml(ev.desc)}</textarea>
                        </div>`).join('')}
                </div>`;
            document.getElementById('btnAddTimeline').addEventListener('click', () => {
                world.timeline.push({
                    id: `tl-${Date.now()}`,
                    year: isSciFi ? 'CY 413 · NEW LOG' : '4E 013 · NEW CHRONICLE',
                    title: 'Campaign Milestone',
                    desc: 'Record discoveries, battles, or treaties forged by your party here.'
                });
                Atlas.renderLorePanel();
            });
            container.querySelectorAll('[data-tl-del]').forEach(btn => {
                btn.addEventListener('click', () => {
                    world.timeline = world.timeline.filter(x => x.id !== btn.dataset.tlDel);
                    Atlas.renderLorePanel();
                });
            });
            container.querySelectorAll('[data-tl-year]').forEach(el => {
                el.addEventListener('input', () => { const ev = world.timeline.find(x => x.id === el.dataset.tlYear); if (ev) ev.year = el.textContent; });
            });
            container.querySelectorAll('[data-tl-title]').forEach(el => {
                el.addEventListener('input', () => { const ev = world.timeline.find(x => x.id === el.dataset.tlTitle); if (ev) ev.title = el.value; });
            });
            container.querySelectorAll('[data-tl-desc]').forEach(el => {
                el.addEventListener('input', () => { const ev = world.timeline.find(x => x.id === el.dataset.tlDesc); if (ev) ev.desc = el.value; });
            });
            return;
        }

        // 6. CONTEXTUAL INSPECTOR TAB
        const sel = Atlas.selectedEntity;
        if (sel?.kind === 'realm') {
            const r = world.realms[sel.id];
            if (!r) { Atlas.selectedEntity = { kind: 'world' }; Atlas.renderLorePanel(); return; }
            const faith = (world.faiths || []).find(f => f.id === r.faithId);
            const realmGuilds = (world.guilds || []).filter(g => g.realmId === r.id);
            const realmNpcs = (world.npcs || []).filter(n => n.realmId === r.id);
            const relations = r.relations || [];

            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        ${heraldrySVG(r.color, r.name, isSciFi)}
                        <div style="flex:1">
                            <input class="lore-name-input" id="editRealmName" type="text" value="${escapeHtml(r.name)}">
                            <div class="lore-subtitle">${escapeHtml(r.government || 'Realm')} · "${escapeHtml(r.motto)}"</div>
                        </div>
                    </div>
                    <div class="lore-meta">
                        <div class="meta-tag"><span>${isSciFi ? 'Commander' : 'Sovereign'}</span>${escapeHtml(r.ruler)}</div>
                        <div class="meta-tag"><span>Chief Exports</span>${escapeHtml(r.exports.join(', '))}</div>
                    </div>
                    <div class="sub-heading" style="margin-top:4px">
                        <span>${isSciFi ? 'Faction Dossier' : 'Realm Chronicle'}</span>
                        <button class="btn btn-sm" id="btnRollRealmHook">🎲 Roll Hook</button>
                    </div>
                    <textarea class="lore-textarea" id="editRealmLore">${escapeHtml(r.lore)}</textarea>
                    ${relations.length ? `<div class="sub-heading"><span>Diplomacy</span></div>
                        <div class="chip-row">${relations.map(rel => {
                            const other = world.realms[rel.realmId];
                            return other ? `<button class="lore-chip" data-open-kind="realm" data-open-id="${other.id}">🤝 ${escapeHtml(other.shortName)}: ${escapeHtml(rel.stance)}</button>` : '';
                        }).join('')}</div>` : ''}
                    ${faith ? `<div class="sub-heading"><span>State ${isSciFi?'Creed':'Faith'}</span></div>
                        <div class="chip-row"><button class="lore-chip" data-open-kind="faith" data-open-id="${faith.id}">${faith.symbol} ${escapeHtml(faith.name)}</button></div>` : ''}
                    ${realmGuilds.length ? `<div class="sub-heading"><span>Local ${isSciFi?'Syndicates':'Guilds'}</span></div>
                        <div class="chip-row">${realmGuilds.map(g => `<button class="lore-chip" data-open-kind="guild" data-open-id="${g.id}">${g.symbol} ${escapeHtml(g.name)}</button>`).join('')}</div>` : ''}
                    <div class="sub-heading"><span>Notable Figures</span></div>
                    <div class="chip-row">${realmNpcs.length ? realmNpcs.map(n => `<button class="lore-chip" data-open-kind="npc" data-open-id="${n.id}">👤 ${escapeHtml(n.name)}</button>`).join('') : '<span style="font-size:0.82rem;color:var(--text-muted)">No recorded figures yet.</span>'}</div>
                </div>`;
            document.getElementById('editRealmName').addEventListener('change', e => {
                r.name = e.target.value.trim() || r.name;
                r.shortName = extractShortName(r.name);
                Atlas.renderMasterArtwork(); Atlas.drawViewport();
            });
            document.getElementById('editRealmLore').addEventListener('input', e => { r.lore = e.target.value; });
            attachHookButton('btnRollRealmHook', 'editRealmLore', r, isSciFi);
            bindEntityChips(container);

        } else if (sel?.kind === 'landmark') {
            const lm = world.landmarks.find(l => l.id === sel.id);
            if (!lm) { Atlas.selectedEntity = { kind: 'world' }; Atlas.renderLorePanel(); return; }
            const realm = lm.realmId !== -1 ? world.realms[lm.realmId] : null;
            const localNpcs = (world.npcs || []).filter(n => n.landmarkId === lm.id);
            const localGuilds = (world.guilds || []).filter(g => g.hqId === lm.id);
            const localFaiths = (world.faiths || []).filter(f => f.holySiteId === lm.id);
            const localBounties = (world.cosmology?.bounties || []).filter(b => b.landmarkId === lm.id);

            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="flex:1">
                            <input class="lore-name-input" id="editLmName" type="text" value="${escapeHtml(lm.name)}">
                            <div class="lore-subtitle">${landmarkTypeLabel(lm.type, isSciFi)} · ${realm ? escapeHtml(realm.name) : (isSciFi ? 'Unclaimed Sector' : 'Unclaimed Frontier')}</div>
                        </div>
                    </div>
                    <div class="lore-meta">
                        <div class="meta-tag"><span>Population</span>${escapeHtml(lm.population || 'Unknown')}</div>
                        <div class="meta-tag"><span>${isSciFi ? 'Local Hub' : 'Tavern / Inn'}</span>${escapeHtml(lm.tavern || 'None')}</div>
                    </div>
                    <button class="btn" id="btnOpenLmCity" style="margin-bottom:10px;width:100%;justify-content:center">${isSciFi ? '🚀 Open Colony / Starport Layout' : '🏰 Open City / Settlement Map'}</button>
                    <div class="sub-heading" style="margin-top:4px">
                        <span>${isSciFi ? 'Telemetry & Intel' : 'History, Tavern & Rumors'}</span>
                        <button class="btn btn-sm" id="btnRollLmHook">🎲 Roll Hook</button>
                    </div>
                    <textarea class="lore-textarea" id="editLmLore">${escapeHtml(lm.lore)}</textarea>
                    ${localFaiths.length || localGuilds.length || localBounties.length ? `
                        <div class="sub-heading"><span>Orders, Shrines &amp; Bounties</span></div>
                        <div class="chip-row">
                            ${localFaiths.map(f => `<button class="lore-chip" data-open-kind="faith" data-open-id="${f.id}">${f.symbol} ${escapeHtml(f.name)}</button>`).join('')}
                            ${localGuilds.map(g => `<button class="lore-chip" data-open-kind="guild" data-open-id="${g.id}">${g.symbol} ${escapeHtml(g.name)}</button>`).join('')}
                            ${localBounties.map(b => `<button class="lore-chip" data-open-kind="bounty" data-open-id="${b.id}">📜 ${escapeHtml(b.title)}</button>`).join('')}
                        </div>` : ''}
                    <div class="sub-heading">
                        <span>Notable NPCs Here</span>
                        <button class="btn btn-sm" id="btnRollLocalNpc">＋ Roll Local NPC</button>
                    </div>
                    <div class="chip-row">
                        ${localNpcs.length ? localNpcs.map(n => `<button class="lore-chip" data-open-kind="npc" data-open-id="${n.id}">👤 ${escapeHtml(n.name)} (${escapeHtml(n.role)})</button>`).join('') : '<span style="font-size:0.82rem;color:var(--text-muted)">Click "Roll Local NPC" to populate this site.</span>'}
                    </div>
                </div>`;
            document.getElementById('editLmName').addEventListener('change', e => {
                lm.name = e.target.value.trim() || lm.name;
                Atlas.renderMasterArtwork(); Atlas.drawViewport();
            });
            document.getElementById('editLmLore').addEventListener('input', e => { lm.lore = e.target.value; });
            document.getElementById('btnOpenLmCity').addEventListener('click', () => {
                if (typeof Atlas.openCityStudio === 'function') Atlas.openCityStudio(lm);
            });
            attachHookButton('btnRollLmHook', 'editLmLore', lm, isSciFi);
            document.getElementById('btnRollLocalNpc').addEventListener('click', () => {
                const rng = Atlas.createPRNG(`${world.seed}-${lm.id}-${Date.now()}`);
                world.npcs.unshift(createProceduralNPC(world, rng, lm));
                Atlas.renderLorePanel();
            });
            bindEntityChips(container);

        } else if (sel?.kind === 'bounty') {
            const b = (world.cosmology?.bounties || []).find(x => x.id === sel.id);
            if (!b) { Atlas.activeTab = 'codex'; Atlas.renderLorePanel(); return; }
            const lm = b.landmarkId ? world.landmarks.find(l => l.id === b.landmarkId) : null;
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="font-size:1.8rem">📜</div>
                        <div style="flex:1">
                            <input class="lore-name-input" id="editBountyTitle" type="text" value="${escapeHtml(b.title)}">
                            <div class="lore-subtitle">Reward: ${escapeHtml(b.reward)}</div>
                        </div>
                    </div>
                    ${lm ? `<div class="chip-row"><button class="lore-chip" data-focus-lm="${lm.id}">📍 Last Seen Near: ${escapeHtml(lm.name)}</button></div>` : ''}
                    <label class="control-label"><span>Contract &amp; Complication (Editable)</span></label>
                    <textarea class="lore-textarea" id="editBountyLore">${escapeHtml(b.lore)}</textarea>
                    <button class="btn" id="btnDelBounty" style="margin-top:8px;width:100%;justify-content:center">🗑 Remove Bounty</button>
                </div>`;
            document.getElementById('editBountyTitle').addEventListener('input', e => { b.title = e.target.value; });
            document.getElementById('editBountyLore').addEventListener('input', e => { b.lore = e.target.value; });
            document.getElementById('btnDelBounty').addEventListener('click', () => {
                world.cosmology.bounties = world.cosmology.bounties.filter(x => x.id !== b.id);
                Atlas.activeTab = 'codex'; Atlas.renderLorePanel();
            });
            bindEntityChips(container);

        } else if (sel?.kind === 'wonder') {
            const w = (world.cosmology?.wonders || []).find(x => x.id === sel.id);
            if (!w) { Atlas.activeTab = 'codex'; Atlas.renderLorePanel(); return; }
            const lm = w.landmarkId ? world.landmarks.find(l => l.id === w.landmarkId) : null;
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="font-size:1.8rem">✨</div>
                        <div style="flex:1">
                            <input class="lore-name-input" id="editWonderName" type="text" value="${escapeHtml(w.name)}">
                            <div class="lore-subtitle">${escapeHtml(w.kind)}</div>
                        </div>
                    </div>
                    ${lm ? `<div class="chip-row"><button class="lore-chip" data-focus-lm="${lm.id}">📍 Rumored Near: ${escapeHtml(lm.name)}</button></div>` : ''}
                    <label class="control-label"><span>Myth &amp; Properties (Editable)</span></label>
                    <textarea class="lore-textarea" id="editWonderLore">${escapeHtml(w.lore)}</textarea>
                    <button class="btn" id="btnDelWonder" style="margin-top:8px;width:100%;justify-content:center">🗑 Remove Wonder</button>
                </div>`;
            document.getElementById('editWonderName').addEventListener('input', e => { w.name = e.target.value; });
            document.getElementById('editWonderLore').addEventListener('input', e => { w.lore = e.target.value; });
            document.getElementById('btnDelWonder').addEventListener('click', () => {
                world.cosmology.wonders = world.cosmology.wonders.filter(x => x.id !== w.id);
                Atlas.activeTab = 'codex'; Atlas.renderLorePanel();
            });
            bindEntityChips(container);

        } else if (sel?.kind === 'ship') {
            const s = (world.ships || []).find(x => x.id === sel.id);
            if (!s) { Atlas.selectedEntity = { kind: 'world' }; Atlas.renderLorePanel(); return; }
            const rName = (s.realmId !== -1 && world.realms[s.realmId]) ? world.realms[s.realmId].name : 'Free Seas';
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="font-size:1.8rem">${isSciFi ? '🚀' : '⛵'}</div>
                        <div style="flex:1">
                            <input class="lore-name-input" id="editShipName" type="text" value="${escapeHtml(s.name)}">
                            <div class="lore-subtitle">${escapeHtml(rName)}</div>
                        </div>
                    </div>
                    <div class="lore-meta">
                        <div class="meta-tag"><span>Captain</span>${escapeHtml(s.captain || 'Unknown')}</div>
                        <div class="meta-tag"><span>Cargo</span>${escapeHtml(s.cargo || 'Mixed Freight')}</div>
                    </div>
                    <div class="sub-heading" style="margin-top:4px">
                        <span>Voyage Log</span>
                        <button class="btn btn-sm" id="btnRollShipHook">🎲 Roll Encounter</button>
                    </div>
                    <textarea class="lore-textarea" id="editShipLore">${escapeHtml(s.lore || '')}</textarea>
                </div>`;
            document.getElementById('editShipName').addEventListener('input', e => { s.name = e.target.value; });
            document.getElementById('editShipLore').addEventListener('input', e => { s.lore = e.target.value; });
            attachHookButton('btnRollShipHook', 'editShipLore', s, isSciFi);

        } else if (sel?.kind === 'beast') {
            const m = (world.seaMonsters || []).find(x => x.id === sel.id);
            if (!m) { Atlas.selectedEntity = { kind: 'world' }; Atlas.renderLorePanel(); return; }
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="font-size:1.8rem">${isSciFi ? '📡' : '🐉'}</div>
                        <div style="flex:1">
                            <input class="lore-name-input" id="editBeastName" type="text" value="${escapeHtml(m.name)}">
                            <div class="lore-subtitle">${escapeHtml(m.caption)}</div>
                        </div>
                    </div>
                    <div class="sub-heading" style="margin-top:4px">
                        <span>Sightings &amp; Bestiary</span>
                        <button class="btn btn-sm" id="btnRollBeastHook">🎲 Roll Sighting</button>
                    </div>
                    <textarea class="lore-textarea" id="editBeastLore">${escapeHtml(m.lore || '')}</textarea>
                </div>`;
            document.getElementById('editBeastName').addEventListener('input', e => { m.name = e.target.value; });
            document.getElementById('editBeastLore').addEventListener('input', e => { m.lore = e.target.value; });
            attachHookButton('btnRollBeastHook', 'editBeastLore', m, isSciFi);

        } else if (sel?.kind === 'faith') {
            const f = (world.faiths || []).find(x => x.id === sel.id);
            const holySite = f?.holySiteId ? world.landmarks.find(l => l.id === f.holySiteId) : null;
            if (!f) { Atlas.activeTab = 'codex'; Atlas.renderLorePanel(); return; }
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="font-size:1.9rem">${f.symbol}</div>
                        <div style="flex:1">
                            <input class="lore-name-input" id="editFaithName" type="text" value="${escapeHtml(f.name)}">
                            <div class="lore-subtitle">${escapeHtml(f.domain)}</div>
                        </div>
                    </div>
                    ${holySite ? `<div class="chip-row"><button class="lore-chip" data-focus-lm="${holySite.id}">📍 Locate Seat: ${escapeHtml(holySite.name)}</button></div>` : ''}
                    <label class="control-label"><span>Doctrine &amp; Lore (Editable)</span></label>
                    <textarea class="lore-textarea" id="editFaithLore">${escapeHtml(f.lore)}</textarea>
                    <button class="btn" id="btnDelFaith" style="margin-top:8px;width:100%;justify-content:center">🗑 Remove ${isSciFi?'Creed':'Faith'}</button>
                </div>`;
            document.getElementById('editFaithName').addEventListener('input', e => { f.name = e.target.value; });
            document.getElementById('editFaithLore').addEventListener('input', e => { f.lore = e.target.value; });
            document.getElementById('btnDelFaith').addEventListener('click', () => {
                world.faiths = world.faiths.filter(x => x.id !== f.id);
                Atlas.activeTab = 'codex'; Atlas.renderLorePanel();
            });
            bindEntityChips(container);

        } else if (sel?.kind === 'guild') {
            const g = (world.guilds || []).find(x => x.id === sel.id);
            const hq = g?.hqId ? world.landmarks.find(l => l.id === g.hqId) : null;
            if (!g) { Atlas.activeTab = 'codex'; Atlas.renderLorePanel(); return; }
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="font-size:1.9rem">${g.symbol}</div>
                        <div style="flex:1">
                            <input class="lore-name-input" id="editGuildName" type="text" value="${escapeHtml(g.name)}">
                            <div class="lore-subtitle">${escapeHtml(g.type)} · ${escapeHtml(g.influence)}</div>
                        </div>
                    </div>
                    ${hq ? `<div class="chip-row"><button class="lore-chip" data-focus-lm="${hq.id}">📍 Locate HQ: ${escapeHtml(hq.name)}</button></div>` : ''}
                    <label class="control-label"><span>Charter &amp; Secrets (Editable)</span></label>
                    <textarea class="lore-textarea" id="editGuildLore">${escapeHtml(g.lore)}</textarea>
                    <button class="btn" id="btnDelGuild" style="margin-top:8px;width:100%;justify-content:center">🗑 Remove ${isSciFi?'Syndicate':'Guild'}</button>
                </div>`;
            document.getElementById('editGuildName').addEventListener('input', e => { g.name = e.target.value; });
            document.getElementById('editGuildLore').addEventListener('input', e => { g.lore = e.target.value; });
            document.getElementById('btnDelGuild').addEventListener('click', () => {
                world.guilds = world.guilds.filter(x => x.id !== g.id);
                Atlas.activeTab = 'codex'; Atlas.renderLorePanel();
            });
            bindEntityChips(container);

        } else if (sel?.kind === 'npc') {
            const n = (world.npcs || []).find(x => x.id === sel.id);
            if (!n) { Atlas.activeTab = 'codex'; Atlas.renderLorePanel(); return; }
            const lm = n.landmarkId ? world.landmarks.find(l => l.id === n.landmarkId) : null;
            const relNpc = n.relation ? (world.npcs || []).find(x => x.id === n.relation.npcId) : null;

            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="flex:1">
                            <input class="lore-name-input" id="editNpcName" type="text" value="${escapeHtml(n.name)}">
                            <div class="lore-subtitle">${escapeHtml(n.role)} · ${escapeHtml(n.origin)}</div>
                        </div>
                    </div>
                    <div class="lore-meta">
                        <div class="meta-tag"><span>Affiliation</span>${escapeHtml(n.affiliation)}</div>
                        <div class="meta-tag"><span>Base</span>${lm ? escapeHtml(lm.name) : 'Wandering'}</div>
                    </div>
                    <div class="chip-row">
                        ${lm ? `<button class="lore-chip" data-focus-lm="${lm.id}">📍 Pan to ${escapeHtml(lm.name)}</button>` : ''}
                        ${relNpc ? `<button class="lore-chip" data-open-kind="npc" data-open-id="${relNpc.id}">🔗 ${escapeHtml(n.relation.label)} ${escapeHtml(relNpc.name)}</button>` : ''}
                    </div>
                    <div class="sub-heading" style="margin-top:4px">
                        <span>Quote, Roleplay Voice &amp; Quest</span>
                        <button class="btn btn-sm" id="btnRollNpcHook">🎲 Add Twist</button>
                    </div>
                    <textarea class="lore-textarea" style="min-height:150px" id="editNpcLore">${escapeHtml(n.lore)}</textarea>
                    <button class="btn" id="btnDelNpc" style="margin-top:8px;width:100%;justify-content:center">🗑 Remove NPC</button>
                </div>`;
            document.getElementById('editNpcName').addEventListener('input', e => { n.name = e.target.value; });
            document.getElementById('editNpcLore').addEventListener('input', e => { n.lore = e.target.value; });
            attachHookButton('btnRollNpcHook', 'editNpcLore', n, isSciFi);
            document.getElementById('btnDelNpc').addEventListener('click', () => {
                world.npcs = world.npcs.filter(x => x.id !== n.id);
                Atlas.activeTab = 'codex'; Atlas.renderLorePanel();
            });
            bindEntityChips(container);

        } else if (sel?.kind === 'pin') {
            const pin = world.pins.find(p => p.id === sel.id);
            if (!pin) { Atlas.selectedEntity = { kind: 'world' }; Atlas.renderLorePanel(); return; }
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="font-size:1.6rem">${pin.icon || '📍'}</div>
                        <div style="flex:1">
                            <input class="lore-name-input" id="editPinName" type="text" value="${escapeHtml(pin.name)}">
                            <div class="lore-subtitle">${isSciFi ? 'Custom Tactical Waypoint' : "Custom Cartographer's Pin"}</div>
                        </div>
                    </div>
                    <div class="pin-icon-picker" style="flex-wrap:wrap">
                        ${Atlas.PIN_ICONS.map(ic => `<button class="pin-icon-btn ${(pin.icon||'📍')===ic.glyph?'active':''}" style="min-width:34px" data-picon="${ic.glyph}" title="${ic.label}">${ic.glyph}</button>`).join('')}
                    </div>
                    <textarea class="lore-textarea" id="editPinLore">${escapeHtml(pin.lore)}</textarea>
                    <button class="btn" id="btnDelPin" style="margin-top:8px;width:100%;justify-content:center">🗑 Remove Pin</button>
                </div>`;
            document.getElementById('editPinName').addEventListener('input', e => { pin.name = e.target.value; Atlas.drawViewport(); });
            document.getElementById('editPinLore').addEventListener('input', e => { pin.lore = e.target.value; });
            container.querySelectorAll('[data-picon]').forEach(btn => {
                btn.addEventListener('click', () => { pin.icon = btn.dataset.picon; Atlas.renderLorePanel(); Atlas.drawViewport(); });
            });
            document.getElementById('btnDelPin').addEventListener('click', () => {
                world.pins = world.pins.filter(p => p.id !== pin.id);
                Atlas.selectedEntity = { kind: 'world' };
                Atlas.renderLorePanel();
                Atlas.drawViewport();
            });
        } else {
            Atlas.activeTab = 'world';
            Atlas.renderLorePanel();
        }
    };
})(window.Atlas);
