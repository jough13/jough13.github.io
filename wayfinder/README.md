# Wayfinder: Echoes of the Void

**Version:** `v0.9.7`  
**Engine:** Vanilla HTML5 Canvas, CSS3 & Modular ES6 JavaScript (Zero External Frameworks)

**Wayfinder: Echoes of the Void** is a browser-based, retro-futuristic ASCII space exploration, trading, colony-building, and tactical combat RPG. Pilot a customizable starship across a seeded, infinite procedural galaxy—navigating shifting faction borders, dynamic trade economies, planetary surface operations, deep-space anomalies, and ancient Precursor mysteries.

---

## 🌠 Galactic Lore Primer (Stardate 2458.0)

Nearly three centuries after the first Terran diaspora arks folded spacetime past Sol, humanity's frontier is divided between uneasy powers. At the center stands the **Concord Dominion**—a heavily armed bureaucracy policing the Core trade lanes from **Starbase Alpha** and the **Aegis Dyson Sphere**. Beyond its borders, the **Eclipse Cartel** operates an encrypted **Shadow Network** across the western rim, while the martial **K'tharr Ascendancy** tempers war-hulks in the volcanic forges of the east.

Scattered across the dark between stars lie the silent ruins of an older civilization—the **Architects of the First Chord**, known today only as the **Precursors**. Before they vanished in the face of an entropic cataclysm called **The Silence**, they left behind encrypted spires beneath rogue worlds like **Planet Xerxes**, crystalline monoliths, and shattered **Star Map Fragments** pointing toward a dormant construct: **The First Nexus**.

### Known Galactic Chronology
* **Pre-History:** The *Architects of the First Chord* seed the spiral arms with harmonic monoliths, Archive Spheres, and Wayfinder relays before retreating into **The First Nexus**.
* **2144 CE:** Launch of the Terran Diaspora generation arks—including the sleeper ships *CSS Hesperia* and *CSS Mnemosyne*—marking humanity's first folded-spacetime jumps beyond Sol.
* **2219 CE:** Height of the **Terran Resource Wars**; automated proximity mines and scarred dreadnoughts like the *CSV Valiant* are left adrift across outer shipping corridors.
* **2298–2362 CE:** Formation of the **Concord Dominion** and founding of the **University of Cygnus Prime** to study Precursor ruins—shadowed by the clandestine **Obsidian Directorate**.
* **2341 CE:** Tug Captain *"Rusty" Callaghan* drafts the **Fuel Rats Founding Charter** at Port Nomad: *"We have fuel. You don't. Any questions?"*
* **2384–2449 CE:** K'tharr border clashes, rise of the **Eclipse Shadow Network** across Station Umbra and Port Erebus, Dread Pirate Voss's raid on Ceti Alpha Shipyards, and the disappearance of the *SSV Wayfarer-Zero* beyond Sector 25 in the **Silentium Expanse**.
* **Stardate 2458.0 (Present):** You undock in Sol Sector with a Light Freighter, 1,000 credits, and an open star-chart. How you survive the black is up to you.

---

## ▶️ Running Locally

Wayfinder requires no build step, package manager, or backend server:

1. Clone or download the repository folder (preserving the `assets/` directory).
2. Open `index.html` directly in any modern desktop or mobile browser—or serve the folder via a lightweight local static server (e.g., `npx serve .` or `python -m http.server`) for optimal audio/video autoplay handling.
3. Choose a **Captain Name**, **Portrait**, and optional **World Seed** (or click **Roll Lore Seed**) to initialize your galaxy.

---

## 📖 Commander's Survival Guide (Quickstart)

Space beyond Sol Sector is unforgiving. Keep these fundamentals in mind on your first flights out of **Starbase Alpha**:

1. **Watch Your Fuel:** Moving across space, evasive maneuvers, orbital bombardments, and wormhole jumps all consume hydrogen. Scoop fuel from **Stars (`*`)** or **Nebulae (`~`)** with **`H`**, skim **Gas/Ice Giants** inside star systems, or press **`N`** (Nav-Computer Ping) to locate the nearest safe harbor. If you run completely dry, press **`Z`** to summon **The Fuel Rats**.
2. **Scan Everything:** Press **`V`** on stars for spectroscopic Deep Scans (Morgan-Keenan classification, absorption lines & H-R Diagram), **`O`** for the Astrometric Observatory (long-exposure sector plates), and **`P`** for a 5–10 tile Active Sensor Ping. Scanning grants XP, Codex entries, Planetary Data, and occasional **Encrypted Engrams**.
3. **Know the Factions & Customs:** Concord hubs run contraband sweeps when you dock. Use **Silent Running (`Q`)**, **Sensor Decoys**, shielded **Eclipse Cargo Bays**, or **The Forger** to manage Concord Notoriety—and fence foreign contraband at **Shadow Brokers** for up to **300% street value**.
4. **Build Synergies & Masteries:** Equip **3+ ship components** from the same manufacturer (`CONCORD`, `KTHARR`, `ECLIPSE`, or `FRONTIER`) to activate a **Set Synergy Bonus**, and pick **3+ Captain Perks** in the same discipline to unlock a permanent **Discipline Mastery Doctrine**.
5. **Respect Stealth Heat & Radiation:** Silent Running (`Q`) hides you from patrols and ambushes, but builds Reactor Heat; exceeding **5 Heat** scorches your own hull. Hot **O/B-Class Stars**, **Radiation Belts**, and **Irradiated Worlds** require a **Radiological Dosimeter** or the **Health Physicist** perk for safe passage.

---

## 🌌 Galactic Factions & Standing Milestones

| Faction | Region / Static Ports | Philosophy & Perks |
| :--- | :--- | :--- |
| **Concord Dominion** (Blue) | Sol Core (`Starbase Alpha`, `Aegis Dyson Sphere`, `Cygnus Prime`, `Ceti Alpha Shipyards`, `Kepler Listening Post`, `Helios Refinery`, `Solitude Research Platform`) | Central interstellar government enforcing customs and SEC-COM warrants.<br>**20+ Rep:** Aegis Armory · **30+ Rep:** Aegis Gunship · **35+ Rep:** Auxiliary Waiver · **50+ Rep:** Aegis Dreadnought & 15% market discount. |
| **Eclipse Cartel** (Purple) | Western Rim (`Station Umbra`, `Port Erebus`) | Decentralized smuggling syndicate running Shadow Brokers, Identity Forgers, and Mercenary Dens.<br>**15+ Rep:** Eclipse Corsair · **30+ Rep:** Night-Runner · **50+ Rep:** Cartel Pirate Truce & 15% discount. |
| **K'tharr Ascendancy** (Green) | Eastern Frontier (`Karak-Tor`, `Fortress Drakon`, `Ironclad Anchorage`) | Martial warrior empire centered on volcanic forges, Blood Pits, and gladiatorial Proving Grounds.<br>**15+ Rep:** Heavy Disruptors · **30+ Rep:** K'tharr Blood-Barge · **50+ Rep:** Living Hull Biotech. |
| **The Fuel Rats Collective** (Amber) | Nomadic / Northern Frontier (`Port Nomad`) | Neutral rescue pilots sworn to aid stranded captains anywhere in the void.<br>**5+ Rep:** Free VIP hull repairs & sanctuary servicing · **10+ Rep:** Fuel Rats Salvage Tug & full shield/heat restore on rescue. |
| **Free Systems** (Gold) | Scattered Frontier (`The Rusty Anchor`, `Planet Xerxes`, `Valkyrie Drift`, `Frothy Moon Outpost`, `Vespera Bio-Dome`, `The Sunken Compass`, `The Archivist's Vault`) | Independent ports, hydroponic domes, lunar observatories, salvage bazaars, and lawless outposts beyond major-power jurisdiction. |

---

## ⌨️ Flight Controls & Hotkeys

### Navigation (Galactic Map)
* **`W` / `A` / `S` / `D`** or **Arrow Keys**: Move Starship
* **`Spacebar`** or **`.` (Period)**: Hold Position / Wait Turn (cycles shields, stealth cooling, and incoming rescue tugs)

### Sensors, Mining & Space Operations
* **`E` / `Enter`**: Interact / Dock at Station / Enter Star System / Land on Planet / Board Derelict / Activate Landmark or POI
* **`H`**: Scoop Hydrogen (at Stars `*` or Nebulae `~`)
* **`M`**: Launch Asteroid Mining Laser Minigame (`Space` or `Enter` fires laser inside the green/gold seam)
* **`T`**: Access Subspace Routing (at Wormholes `W` or Stabilized Stargates `Ω`)
* **`V`**: Deep Stellar Scan (at Stars `*` — spectroscopy, absorption spectrum, H-R Diagram, MK Fellowship progress, XP & Engram chance)
* **`O`**: Open Deep Space Astrometric Observatory (long-range optical scan & deep-sky plates)
* **`P`**: Active Telemetry Ping (costs 5 Fuel; reveals nearby Derelicts, Wormholes & Cartel Outposts)
* **`N`**: Smart Nav-Computer Ping (prioritizes Rescues → Bounties → Contracts → Nearest Safe Harbor)
* **`Q`**: Toggle Silent Running (Stealth Mode — watch Reactor Heat!)
* **`U`**: Open Shipboard Engineering Workbench (Crafting, Batch Synthesis, Prototypes & Permanent Upgrades)
* **`1`–`9`**: Quick-open Colony Management when hovering over a Star System containing your settlements
* **`Z`**: Broadcast Fuel Rats Distress Beacon (when critically low on fuel)
* **`X`**: Self-Destruct (or contextual secondary action on Precursor Nexus & deep-space POIs/landmarks)

### Subspace Radio & Audio
* **`R`**: Cycle Subspace Radio Stations (while in open flight on the Galactic Map)
* **`Shift + R`**: Skip Track (on multi-track music stations)
* **`Alt + R`**: Open Interactive Subspace Radio Receiver & 3-Channel Audio Mixer

### Docked Station Shortcuts
* **`B`**: Open Marketplace (Buy)
* **`S`**: Open Marketplace (Sell)
* **`R`**: Repair Hull & Reload Ordnance
* **`K`**: Open Contracts / Mission Board
* **`Y`**: Open Shipyard (Major Hubs)
* **`V`**: Visit Cantina (Rumors, Pazaak, Drinks & Crew Recruitment)

### Combat Controls
* **`F`**: Fire Equipped Weapon
* **`C`**: Charge Weapon (2.5x damage on next shot)
* **`E`**: Evasive Maneuvers (burns fuel for 75% dodge chance)
* **`R`**: Attempt Escape (boosted by Asteroid Fields +25% and Nebulae +35%)
* **`I`**: Open Tactical Cargo Manifest (deploy Combat Swarm Drones, Neural Injectors, Stims, or Reload Crates)
* **`Z`**: Emergency Distress Signal (jammed in combat)

### System, Menus & Utility
* **`I`**: Open Cargo Manifest (sort, filter, activate items, deploy drones, field-decrypt)
* **`J`**: Open Galactic Codex & Lore Archives (searchable, with Category Mastery buffs)
* **`L`** / **`Escape`**: Leave System Map / Return to Orbit / Close Active Modal
* **`F6` / `F7`**: Quick Manual Save / Load Manual Save
* **`` ` `` (Backtick)**: Open Omega Override Developer Debug Console

---

## 🗺️ Deep-Space ASCII Symbol Legend

| Symbol | Object | Interaction |
| :---: | :--- | :--- |
| **`@`** | Player Starship | Dims when Silent Running (`Q`) is active. |
| **`#`** | Major Starbase / Faction Hub | Full concourse, markets, shipyard, outfitting, contracts & faction services. |
| **`H` / `h`** | Frontier Outpost / Player Waystation | Trade, repair, tolls, and Tier 1–3 waystation upgrades. |
| **`§`** | Black Market / Shadow Node | Lawless ports, Shadow Brokers, and illicit goods. |
| **`O`** | Planet / Megastructure | Orbit, scan, orbital extract, land, or manage settlements. |
| **`*`** | Star System | Enter solar system (`E`), Deep Scan (`V`), or Fuel Scoop (`H`). |
| **`%`** | Asteroid Field | Laser phase-alignment mining (`M`) across 5 spectral asteroid classes. |
| **`~`** | Gas Nebula | Fuel scoop (`H`), slip pursuers, and trigger nebula anomalies. |
| **`B`** | Micro-Singularity (Black Hole) | Lethal gravity well—slingshot safely with a Precursor Nav-Core or Void Diver. |
| **`W` / `Ω`** | Wormhole / Player Stargate | Fast-travel network (`T`). Stargates offer 0% structural risk. |
| **`?`** | Spatial Anomaly | 9-subtype frequency containment minigame or deep-space astrophysics observation. |
| **`D`** | Derelict Vessel | 9 wreck archetypes—scan databanks, siphon fuel, salvage, slice safe, marine sweep, or breach airlock. |
| **`^`** | Hidden Cartel Outpost | Marine & Mech planetary ground assault—raze for loot or claim as a Shadow Port. |
| **`Ψ` `❖` `◈` `✧`** | Unique Deep-Space Landmarks | 9 landmarks: Obsidian Obelisk, Sanctuary of the Void, Choir Spire Alpha, Silentium Relay Zero, CSS Hesperia, K'tharr Blood-Cairn, Whispering Prism, The Frozen Choir, and CSV Valiant. |
| **`&`** | The First Nexus | Endgame Precursor megastructure located via the **Wayfinder Core**. |
| **`P` `$` `C` `M` `N` `¤` `F` `T` `+` `!` `E`** | Deep-Space POIs | Escape Pod, Wagering Relay, Cargo Cache, Space Mine, Nav-Buoy, Research Sat, Fuel Barge, Time Capsule, Repair Buoy, Dead-Drop, Echo Beacon. |
| **`V` / `☠️` / `⚔️`** | Hostiles / Bosses / Warzones | Roaming patrols/pirates, 7 Legendary Bounties, and multi-phase Sector Warzones. |
| **`R` / `d` / `📡`** | Friendly Craft & Probes | Fuel Rats Rescue Tug, Automated Mining Drone, and Autonomous Telemetry Probe. |
| **`✧` / `❄️`** | USS / Cryo-Comet | Unidentified Signal Sources and harvestable interstellar comets. |

---

## 🚀 Core Gameplay Systems

* **Infinite Procedural Universe:** Seeded chunk generation (`chunkManager`) with dynamic macro-sector naming, shifting Faction War Fronts, radiation belts, **20 static ports**, **9 interactive deep-space landmarks**, and memory-safe garbage collection.
* **Dynamic Economy & Smuggling:** Time-gated station restocks, local refinery supply chains, galactic Boom/Surplus market trends, cost-basis profit tracking, bulk legal cargo liquidation, charted Galactic Trade Intel, Shadow Broker smuggling runs, Cryptarch decryption & relic appraisal, Identity Forger services, and Ship-to-Ship NPC trading.
* **Modular Ship Outfitting & R&D:** **15 playable ship classes** with unique Chassis Traits and Combat Protocols, **60+ components** across 5 slots, 3-piece Manufacturer Set Synergies, procedural `PROC_` module crafting at the R&D Calibration Bench, and **7 hardwired Legendary Boss exotic weapon drops** (with post-defeat re-fabrication at SEC-COM).
* **Tactical Combat, Subsystems & Ground Raids:** Turn-based space combat with enemy intent telegraphing, subsystem targeting (Hull / Weapons / Engines), Combat Swarm Drones, Aegis Escort Wings, close-quarters marine boarding for 3x salvage, derelict airlock firefights, multi-turn Sector Warzones, and planetary outpost ground assaults.
* **Planetary Exploration & 23 Biomes:** Multi-planet star systems featuring **23 distinct biomes** (21 landable biomes—each with a unique surface operation and 100% Planetary Survey completion bonus—plus 2 skimmable Gas/Ice Giants), orbital extraction, data-driven Surface Expeditions, and Machine World Core hacking.
* **4-Phase Colony Builder:** Claim habitable worlds with a Pioneer Charter and grow settlements from **Outpost → Settlement → Metropolis → Sector Capital** across **55 buildings**, 9 governor policies, demographic census tracking, automated Colony Trade Convoys, and Tier 4 megastructures.
* **Captain Perks & Crew Loyalty:** **42 Level-Up Captain Perks** across 7 disciplines (unlocking 7 permanent **Discipline Mastery Doctrines** at 3+ perks per discipline) paired with standard, Legendary, and Eclipse Mercenary crew featuring Loyalty, Shore Leave & cargo treats, Specialist Briefings, and context-aware Intercom banter.
* **Subspace Radio & Terminal Modes:** Procedural Web Audio SFX, faction-adaptive hull drones, **11 Subspace Radio frequencies** (MP3 playlists, procedural Void Synthwave, Pulsar Telemetry, live Concord News, Eclipse Shadow Dispatch, and Precursor Numbers Station), plus **Deep Void**, **Phosphor Green**, **Amber CRT**, **High-Contrast**, and **Light Mode** display themes.
* **Narrative Mysteries & Codex Mastery:** Crack the 4-layer encryption terminal at **Planet Xerxes** (with Spire Whispers, Geothermal Resonance, and Cipher bypasses), descend into the **Precursor Vault** (18 riddles with Flawless Breach rewards), assemble **3 Star Map Fragments** into a **Wayfinder Core** to awaken **The First Nexus**, and complete Codex categories for permanent ship-wide Mastery buffs.
* **Multi-Profile Saves & Save Vault:** Independent manual and auto-save slots per commander in `localStorage`, quota-aware emergency pruning, optional Auto-Login, and a built-in **Save Vault** (`SYS → Save Vault`) to export, copy, or restore portable `.json` campaign archives.

---

## 📂 Project Architecture & Developer Documentation

All scripts load cleanly via `<script>` tags in `index.html` in a strict dependency order: **Configuration & Data → UI & Core Gameplay Modules → Core Engine & Saves → Specialized Space Systems → Background ECS & Audio Hooks**.

### 🖥️ Shell, Styling & Core Engine
* **`index.html`**: Master entry point, DOM layout, HUD, modals, responsive mobile D-Pad, **Flight Recorder v4.6** (global error/rejection diagnostics with `.txt` crash export), **Command Reference**, and **Save Vault** (portable JSON backup/restore).
* **`style.css`**: Complete CSS design system with custom properties, CRT scanline filter, Light Mode, retro palettes (`phosphor-mode`, `amber-mode`, `high-contrast-mode`), animations, and responsive mobile breakpoints.
* **`config.js`**: Initializes **`GameBus`** (decoupled pub/sub event bus), global constants, tile symbols, faction definitions, `DEEP_SPACE_POI_TABLE`, `TILE_INTERACTIONS`, Display Palette Manager, **Astrometric Observatory (`O`)**, and `ConfigRegistry`.
* **`script.js`**: Core runtime—`GameState` + `bindState` reactive bridge + `playerCargo` Proxy, `chunkManager`, 2D Canvas renderer, `processGameTick` master clock, input routing, level-up perk flow, Codex mastery, and dynamic market trends.
* **`saves.js`**: Multi-profile `localStorage` Save/Load system, quota-aware emergency garbage collection, campaign auto-login, clone respawn/Game Over flow, milestone logging, and universal modal backdrop closing.
* **`mechanics.js`**: Background simulation module—**`EntityManager`** (unified ECS tick loop for USS, Comets, ambient NPCs, Fuel Rats, and Colony Trade Convoys), Modular War Fronts, Crew Payday payroll, Nebula Events, Deep Space Encounters, and `MechanicsUtils`.
* **`audio.js`**: `SoundManager` (Web Audio API synthesizer, dynamics compressor, white/pink noise buffers, 24-voice polyphony cap, procedural SFX library, faction-adaptive hull drone, 11-station Subspace Radio, and interactive Radio Receiver modal).
* **`dev_console.js`**: Tabbed Omega Override Developer Debug Console (`` ` ``)—Player cheats, custom commodity & R&D module spawner, Fold-Drive teleporter, clock stepper, and live Engine Telemetry JSON exporter (`DevConsole`).

### ⚙️ Interface & Core Gameplay Modules
* **`ui.js`**: Cross-system UI engine (`window.UI`), self-repairing `GenericModal`, Modal Info Bar, Toast notifications, scroll-preserving Log Panel, Galactic Codex V3 (search, mastery cards, redacted leads), Vessel Renaming, Commander Datapad (extensible tabs), and Visual Cargo Manifest.
* **`combat.js`**: Space combat loop, enemy AI intent profiles, subsystem targeting, ship ability execution, boarding actions, derelict airlock firefights, planetary outpost ground raids, pirate extortion/truce, Combat Drones, and multi-phase Sector Warzones.
* **`trade.js`**: Marketplace Buy/Sell UI, time-gated restock & refinery buffers, live price breakdown & cost-basis profit telemetry, bulk legal cargo sell, charted Galactic Trade Intel, Shadow Broker, Cryptarch, Identity Forger, Ship-to-Ship trading, and `TradeUtils`.
* **`missions.js`**: Procedural Contract Board (Bounty, Delivery, Acquire, Survey, and faction-exclusive templates), Bounty Board & target tracking, `MissionUtils`, and `GameBus`/DOM hooks keeping bounty targets alive and synced.
* **`outfitting.js`**: Starbase Shipyard (chassis comparison, trade-in valuation, prototype preservation), Engineering Bay (slot deltas, Manufacturer Synergy tracker, module unmounting), Experimental R&D Calibration Bench, Repair/Refuel, centralized `applyPlayerShipStats()`, and `OutfittingUtils`.
* **`stations.js`**: Station Concourse hub UI, Port Nomad Fuel Rats Sanctuary, persistent Cantina banners & amenities, Concord Customs scans, Aegis Armory, Naval Escort Command, Marine Barracks, K'tharr Proving Grounds & Blood Pits, Rite of Combat Warlord boss, Eclipse Mercenary Den, and `StationUtils`.
* **`crew.js`**: Cantina Recruitment Board, Crew Manifest/Roster, Loyalty & Shore Leave rewards, Specialist Briefings, context-aware Intercom & cross-crew pair banter, severance dismissal, Eclipse Mercenary drawbacks, Devoted crew passive bonuses, and `CrewUtils`.
* **`colonies.js`**: Data-driven Colony Simulation Engine (`COLONY_PHASES`, **55 `COLONY_BUILDINGS`**), Governor's Desk UI (Overview, Logistics, Engineering), demographic census, 9 policies, random colony events, Stardate production ticks, and `ColonyUtils`.

### 🛸 Exploration, Space Operations & Specialized Encounters
* **`exploration.js`**: Standalone planet orbits, surface mining & bio-scans, Geo-Survey drones, hydrogen fuel scooping, active sensor sweeps, wild wormhole jumps, lucky space finds, trade convoy intercepts, and `ExplorationUtils`.
* **`mining.js`**: 60fps delta-time Asteroid Mining Laser Minigame with 5 spectral asteroid classes, gold center-seam Perfect Cuts, rig/gear bonuses, keyboard controls, and `MiningUtils`.
* **`cartography.js`**: Morgan-Keenan Stellar Cartography (`SPECTRAL_CLASSES`), absorption spectrum visualization, dynamic H-R Diagram, MK 7-Class Fellowship tracking, astrobiology reports, first-scan XP/Engrams, and `CartographyUtils`.
* **`anomalies.js`**: 9-subtype Spatial Anomaly Frequency Containment Minigame with live HTML5 canvas oscilloscope, persistent tile targets, per-channel directional telemetry, tuning log, and `AnomalyUtils`.
* **`astrometrics.js`**: Deep Space Astrometrics engine featuring 9 cosmic phenomena (Pulsars, Magnetars, Micro-Singularities, Quasars, Supernovae, Binary Mergers, Brown Dwarfs, Gamma-Ray Afterglows, Einstein Rings), passive stand-off scans, countermeasure readiness, Cygnus Fellowship tracking, and `AstrometricsUtils`.
* **`probes.js`**: Autonomous Telemetry Probe deployment, **8 environmental yield profiles**, Stardate data harvesting, Probe Network telemetry modal, and `ProbeUtils`.
* **`signals.js`**: Dynamic Signal Intercepts (7 carrier types) and weighted Unidentified Signal Source (`✧` USS) encounter resolution (`SignalUtils`).
* **`derelicts.js`**: Derelict Vessel salvage modal featuring **9 faction wreck archetypes**, deterministic black-box fragments, reserve fuel siphoning, Cyber Slicer remote vault slicing, marine sweeps, airlock breaches, and `DerelictUtils`.
* **`space_ops.js`**: Mapped Wormhole & Stargate subspace routing network, Player-Owned Waystation Tier 1–3 management & toll collection, Automated Mining Drone flight AI, and `SpaceOpsUtils`.
* **`crafting.js`**: Shipboard Engineering Workbench (`CRAFTING_RECIPES`) across Consumables, Refinery, Prototypes, and Permanent Stat Upgrades with batch synthesis (`CraftingUtils`).
* **`vaults.js`**: 3-chamber Precursor Puzzle Vault engine with canonical Xerxes Core sequence, **18 procedural Tomb/Archive riddles**, Flawless Breach bonuses, Precursor Cipher bypasses, perk hints, and `VaultUtils`.
* **`xerxes.js`**: Planet Xerxes rogue world hub—animated progress-reactive Spire canvas, 4-layer encryption terminal with cipher bypass & perk hints, Spire Whispers, Geothermal Resonance overcharge, Shadow Broker access, and `XerxesUtils`.
* **`legendaries.js`**: SEC-COM High-Value Target Bounty Board featuring **7 Legendary Bosses**, non-enumerable boss ship classes, hardwired exotic weapon prototypes with 5,000c re-fabrication, and `LegendaryUtils`.
* **`npcs.js`**: Ambient NPC traffic spawner (5 ship archetypes + territory localization), proximity comms modal, Intel Exchange, Tactical Cargo Scans, Fuel Rats courtesy refuels, contraband dumping, piracy escalation, and `NPCUtils`.
* **`rescue.js`**: Nearest safe-harbor resolver, Fuel Rats distress dispatch (`Z`) with 10 named tug pilots & voluntary tip/ale/wine standing rewards, emergency core self-destruct (`X`), and `RescueUtils`.
* **`security.js`**: Concord Security Office—warrant settlement, single-citation paydowns, under-the-table bribes, Auxiliary Standing Waivers, Voluntary Contraband Amnesty, SEC-COM Evidence Turn-In Desk, and `SecurityUtils`.

### 📚 Data Dictionaries & Content Modules
* **`items.js`**: `COMMODITIES`, `LOOT_TABLES`, `ItemUtils`, field decryption logic, and activatable `onUse` handlers for consumables, drones, geodes, relics, megastructures, and quest items.
* **`ships.js`**: `MANUFACTURER_PROFILES`, `SHIP_CLASSES` (15 hulls with Chassis Traits & Abilities), `PIRATE_SHIP_CLASSES` (standard + non-enumerable Bosses), `COMPONENTS_DATABASE` (60+ modules), `generateProceduralModule()`, and `ShipUtils`.
* **`locations.js`**: `LOCATIONS_DATA` (**20 static ports + 9 unique interactive deep-space landmarks**), O(1) chunk-indexed delta persistence, `LocationUtils`, and the **Star Atlas** Commander Datapad tab.
* **`biomes.js`**: `PLANET_BIOMES` (23 planetary classes with astrophysical telemetry, hazards, colony traits, and field notes), `BiomeUtils`, Gas/Ice Giant atmospheric skimming, 21 biome-specific surface operations, 100% Planetary Survey bonuses, data-driven Surface Expeditions, and Machine World Core hacking.
* **`lore.js`**: `LORE_DATABASE` (Galactic Codex archives), `SPIRE_PUZZLES`, `ENCOUNTER_DATABASE`, `LoreUtils`, and automatic `GameBus`/gameplay lore unlock hooks.
* **`perks.js`**: `PERKS_DATABASE` (42 Captain Perks across 7 disciplines), `PERK_MASTERY_DOCTRINES`, `hasPlayerPerk()`, `PerkUtils`, the **Captain Perks** Datapad tab, and self-contained passive/combat/trade/exploration perk wrappers.
* **`rumors.js`**: `RUMORS`, `STATION_RUMORS`, and `RumorManager` (non-repeating shuffled deck, live-state market/bounty/colony/war-front intel, 50+ automatic Codex lore hooks, and Overheard Log history).

---

## 🛠️ Core Engine Architecture & Modding / Extension APIs

* **Event Bus (`window.GameBus`):** Decoupled pub/sub (`on`, `once`, `off`, `emit`) coordinating `TICK_PROCESSED`, `CARGO_MODIFIED`, `UI_REFRESH_REQUESTED`, `XP_GAINED`, `HULL_DAMAGED`, and `HULL_REPAIRED`.
* **State Proxy Bridge (`GameState`):** Centralizes player, ship, world, and UI state while binding reactive getters/setters and a `playerCargo` Proxy so mutations automatically keep HUD readouts and quest hooks synchronized.
* **Memory & Persistence:** `chunkManager` dynamically generates and prunes 16×16 world chunks around the player; `worldStateDeltas` stores persistent changes (colonies, waystations, stargates, wormholes, mined nodes, cleared pirate bases, career ledgers) with automatic quota-aware garbage collection and multi-profile `localStorage` saves.
* **Built-In Extension Registries:** Every major module exposes a self-contained registration and query API on `window`:
  * **Core & UI:** `window.ConfigRegistry` (POIs, tile interactions, time-capsule logs, CRT palettes), `window.UI` (`registerProfileTab`, modal/Codex queries), `window.DevConsole` (`registerCommand`, diagnostics), `window.FlightRecorder` (crash telemetry).
  * **Content & Data:** `window.ShipUtils`, `window.LocationUtils`, `window.BiomeUtils`, `window.LoreUtils`, `window.PerkUtils`, `window.ItemUtils`, `window.RumorManager`, `window.MissionUtils`, `window.LegendaryUtils`.
  * **Space Systems & Audio:** `window.MiningUtils`, `window.CartographyUtils`, `window.AnomalyUtils`, `window.AstrometricsUtils`, `window.ProbeUtils`, `window.SignalUtils`, `window.DerelictUtils`, `window.SpaceOpsUtils`, `window.CraftingUtils`, `window.VaultUtils`, `window.XerxesUtils`, `window.NPCUtils`, `window.RescueUtils`, `window.SecurityUtils`, `window.OutfittingUtils`, `window.StationUtils`, `window.TradeUtils`, `window.CrewUtils`, `window.ColonyUtils`, `window.MechanicsUtils`, `window.ExplorationUtils`, and `soundManager.registerStation` / `soundManager.registerSfx`.

### Quick Extension Example (Drop-In Mod Pattern)
Because every subsystem exposes a runtime registry, new content can be added cleanly from any custom `<script>` loaded after the core modules:

```js
// Register a new commodity, recipe, rumor, and Commander Datapad tab at runtime:
ItemUtils.registerCommodity("QUANTUM_TEA", {
    name: "Cygnus Nebula Tea",
    basePrice: 140,
    icon: "🍵",
    category: "LUXURY",
    description: "Steeped in cryo-distilled cometary meltwater."
});

RumorManager.registerStationRumor("Cygnus Prime", "Fellows in the observatory lounge swear by Cygnus Nebula Tea during long pulsar runs.");

UI.registerProfileTab({
    id: "CUSTOM_NOTES",
    name: "Captain's Notes",
    icon: "📝",
    render: () => `<div class="panel-card">Custom Datapad extension loaded!</div>`
});
