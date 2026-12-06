// --- START OF FILE dev_console.js ---

// ==========================================
// --- DEVELOPER DEBUG CONSOLE (V3) ---
// --- OBSIDIAN DIRECTORATE OMEGA OVERRIDE ---
// ==========================================

(function initDevConsoleModule() {
    let activeDevTab = 'PLAYER';
    let _itemSearchFilter = '';
    const _customTabs = [];
    const _auditLog = [];
    const MAX_AUDIT_ENTRIES = 40;

    // Rotating in-universe Obsidian Directorate root-backdoor intercepts
    const OMEGA_DIRECTIVES = [
        "Directive 00-Omega: Unlogged maintenance interface embedded inside Concord nav-cores prior to the 2384 Charter. Unrestricted fabrication bypasses hold mass limits and economic balance.",
        "Directive 00-Omega // Addendum IV: All synthetic commodity injections are scrubbed from Starbase Alpha customs manifests by default. Do not leave telemetry logs unencrypted.",
        "Directive 00-Omega // Black-Ops Memo: Fold-Drive coordinate overrides ignore wormhole shear and stellar gravity wells. Use strictly for sector verification and anomaly containment drills.",
        "Directive 00-Omega // Vault Clearance: Precursor harmonic lock simulations are authorized for testing outside Planet Xerxes without tainting canonical Core Vault flags."
    ];

    // ==========================================
    // --- INTERNAL HELPERS ---
    // ==========================================

    function _devEscapeHtml(value) {
        if (typeof UI !== 'undefined' && typeof UI.escapeHtml === 'function') {
            return UI.escapeHtml(value);
        }
        return String(value === undefined || value === null ? "" : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function _devFormat(num) {
        if (typeof formatNumber === 'function') return formatNumber(num);
        return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    function _recordAudit(action) {
        const sd = (typeof currentGameDate !== 'undefined' && !isNaN(currentGameDate))
            ? Number(currentGameDate).toFixed(2)
            : "0.00";
        const ts = new Date().toISOString().slice(11, 19);
        _auditLog.unshift({ time: ts, stardate: sd, action: String(action || "") });
        if (_auditLog.length > MAX_AUDIT_ENTRIES) _auditLog.pop();
    }

    function _devRefreshUI(toastMsg = null, toastType = "success", sound = "buy") {
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
        if (typeof GameBus !== 'undefined') GameBus.emit('UI_REFRESH_REQUESTED');
        else if (typeof renderUIStats === 'function') renderUIStats();

        if (typeof soundManager !== 'undefined') {
            if (sound === "buy" && typeof soundManager.playBuy === 'function') soundManager.playBuy();
            else if (sound === "ability" && typeof soundManager.playAbilityActivate === 'function') soundManager.playAbilityActivate();
            else if (sound === "click" && typeof soundManager.playUIClick === 'function') soundManager.playUIClick();
        }
        if (toastMsg && typeof showToast === 'function') {
            showToast(toastMsg, toastType);
        }
    }

    // ==========================================
    // --- SELF-CONTAINED GOD MODE HOOK ---
    // ==========================================

    window._devGodMode = Boolean(window._devGodMode);

    function _attachGodModeHooks() {
        if (typeof GameBus === 'undefined') return;

        if (!window._devGodEmitWrapped && typeof GameBus.emit === 'function') {
            const origEmit = GameBus.emit.bind(GameBus);
            GameBus.emit = function(event, data) {
                if (window._devGodMode && event === 'HULL_DAMAGED') {
                    if (typeof MAX_PLAYER_HULL !== 'undefined') playerHull = MAX_PLAYER_HULL;
                    if (typeof MAX_SHIELDS !== 'undefined') playerShields = MAX_SHIELDS;
                    return;
                }
                return origEmit(event, data);
            };
            window._devGodEmitWrapped = true;
        }

        if (!window._devGodTickWrapped && typeof GameBus.on === 'function') {
            GameBus.on('TICK_PROCESSED', () => {
                if (!window._devGodMode) return;
                if (typeof MAX_PLAYER_HULL !== 'undefined' && playerHull < MAX_PLAYER_HULL) playerHull = MAX_PLAYER_HULL;
                if (typeof MAX_SHIELDS !== 'undefined' && playerShields < MAX_SHIELDS) playerShields = MAX_SHIELDS;
                if (typeof MAX_FUEL !== 'undefined' && playerFuel < MAX_FUEL) playerFuel = MAX_FUEL;
                if (typeof stealthHeat !== 'undefined' && stealthHeat > 0) stealthHeat = 0;
            });
            window._devGodTickWrapped = true;
        }
    }

    function devToggleGodMode() {
        _attachGodModeHooks();
        window._devGodMode = !window._devGodMode;
        if (window._devGodMode) {
            devMaxStats();
        }
        _recordAudit(`God Mode ${window._devGodMode ? 'ENABLED' : 'DISABLED'}`);
        _devRefreshUI(`OMEGA GOD MODE: ${window._devGodMode ? 'ON' : 'OFF'}`, window._devGodMode ? "warning" : "info", "ability");
        openDevMenu(activeDevTab);
    }

    // ==========================================
    // --- DATA-DRIVEN COMMAND REGISTRY ---
    // ==========================================

    const DEV_COMMANDS = [
        // --- PLAYER TAB ---
        {
            id: "GIVE_CREDITS",
            tab: "PLAYER",
            title: "💰 Inject 100,000 Credits",
            desc: "Transfers 100,000c from Obsidian Directorate slush accounts.",
            color: "var(--gold-text)",
            run: () => devGiveCredits()
        },
        {
            id: "MAX_VITALS",
            tab: "PLAYER",
            title: "🛠️ Restore Ship Vitals & Ordnance",
            desc: "Max Hull, Max Shields, Max Fuel, Full Ammo, and 0 Stealth Heat.",
            color: "var(--success)",
            run: () => devMaxStats()
        },
        {
            id: "TOGGLE_GOD_MODE",
            tab: "PLAYER",
            title: () => `🛡️ Omega God Mode: ${window._devGodMode ? 'ACTIVE' : 'OFF'}`,
            desc: "Negates all hull damage, locks fuel & shields at 100%, and zeroes Stealth Heat.",
            color: "var(--danger)",
            run: () => devToggleGodMode()
        },
        {
            id: "LEVEL_UP",
            tab: "PLAYER",
            title: "⭐ Instant Level Up (+1)",
            desc: "Grants enough XP to immediately trigger the native Perk Level-Up screen.",
            color: "#CC66FF",
            run: () => devLevelUp()
        },
        {
            id: "MAX_REPUTATION",
            tab: "PLAYER",
            title: "👑 Max Factions & Clear Warrants",
            desc: "Sets Concord, Eclipse, K'tharr, and Fuel Rats to +60 Rep and wipes Notoriety.",
            color: "var(--accent-color)",
            run: () => devMaxReputation()
        },
        {
            id: "FILL_BARRACKS",
            tab: "PLAYER",
            title: "🪖 Fill Marine Barracks & Mechs",
            desc: "Tops off Marines to max troop capacity and loads +5 Goliath Assault Mechs.",
            color: "var(--warning)",
            run: () => devFillBarracks()
        },
        {
            id: "UNLOCK_CODEX",
            tab: "PLAYER",
            title: "📘 Decrypt All Galactic Codex Lore",
            desc: "Unlocks every archive entry silently and activates all Codex Mastery buffs.",
            color: "var(--accent-color)",
            run: () => devUnlockAllLore()
        },
        {
            id: "TOGGLE_DEV_HOTKEY",
            tab: "PLAYER",
            title: "🔑 Toggle '$' Quick-Cheat Hotkey",
            desc: () => `Currently ${window.DEV_MODE ? 'ENABLED' : 'DISABLED'}. When enabled, pressing '$' adds +50,000c and full hull.`,
            color: "var(--warning)",
            run: () => {
                window.DEV_MODE = !window.DEV_MODE;
                _recordAudit(`DEV_MODE hotkey ${window.DEV_MODE ? 'ON' : 'OFF'}`);
                _devRefreshUI(`DEV_MODE: ${window.DEV_MODE ? 'ENABLED' : 'DISABLED'}`, "info", "click");
                openDevMenu(activeDevTab);
            }
        },

        // --- SPAWN TAB ---
        {
            id: "COLONY_KIT",
            tab: "SPAWN",
            title: "📦 Spawn Colony Supplies",
            desc: "Adds 1 Charter, 100 Refined Alloy, 30 Tech Parts, 40 Food, 40 Water, 5 Settlers.",
            color: "var(--accent-color)",
            run: () => devGiveColonyItems()
        },
        {
            id: "PRECURSOR_KIT",
            tab: "SPAWN",
            title: "🧭 Spawn Precursor & Relic Kit",
            desc: "Adds 3 Star Map Fragments, 1 Nav-Core, 2 Engrams, 2 Ciphers, 2 Void Crystals.",
            color: "#9933FF",
            run: () => devGivePrecursorKit()
        },
        {
            id: "TACTICAL_KIT",
            tab: "SPAWN",
            title: "🛸 Spawn Field & Drone Kit",
            desc: "Adds 3 Repair Kits, 2 Auto-Miners, 2 Combat Drones, 2 Recon Beacons, 2 Overcharge Cells.",
            color: "var(--success)",
            run: () => devGiveTacticalKit()
        },
        {
            id: "ROLL_RND_MODULE",
            tab: "SPAWN",
            title: "⚗️ Synthesize Procedural R&D Module",
            desc: "Rolls a random RARE/EXOTIC custom module directly into your Cargo Hold.",
            color: "#DDA0DD",
            run: () => devSpawnProceduralModule()
        },
        {
            id: "CLEAR_CARGO",
            tab: "SPAWN",
            title: "🗑️ Purge Entire Cargo Hold",
            desc: "Empties all cargo items and resets cost basis for clean-slate inventory testing.",
            color: "var(--danger)",
            run: () => devClearCargo()
        },

        // --- WORLD TAB ---
        {
            id: "SPAWN_VAULT",
            tab: "WORLD",
            title: "🏛️ Launch Precursor Vault",
            desc: "Triggers the 3-room Vault puzzle minigame (does not flag Xerxes Core as cleared).",
            color: "#9933FF",
            run: () => {
                _recordAudit("Launched procedural Precursor Vault");
                if (typeof enterPrecursorVault === 'function') enterPrecursorVault(false);
            }
        },
        {
            id: "TRIGGER_ENCOUNTER",
            tab: "WORLD",
            title: "📡 Trigger Random Encounter",
            desc: "Fires a random deep-space sensor contact event immediately.",
            color: "var(--accent-color)",
            run: () => {
                _recordAudit("Triggered random Deep-Space Encounter");
                if (typeof closeGenericModal === 'function') closeGenericModal();
                if (typeof triggerRandomEncounter === 'function') triggerRandomEncounter();
            }
        },
        {
            id: "TRIGGER_COMBAT",
            tab: "WORLD",
            title: "⚔️ Spawn Hostile Combat",
            desc: "Launches an immediate turn-based dogfight against a scaled pirate vessel.",
            color: "var(--danger)",
            run: () => {
                _recordAudit("Spawned hostile combat");
                if (typeof closeGenericModal === 'function') closeGenericModal();
                if (typeof startCombat === 'function') startCombat();
            }
        },
        {
            id: "ADVANCE_CLOCK",
            tab: "WORLD",
            title: "⏩ Advance Clock (+10 Stardates)",
            desc: "Steps game time forward by 10.0 SD to test colonies, probes, paydays, and tolls.",
            color: "var(--warning)",
            run: () => devAdvanceClock(10.0)
        },
        {
            id: "REVEAL_NEXUS",
            tab: "WORLD",
            title: "💠 Triangulate The First Nexus",
            desc: "Locks coordinates to The First Nexus into your Nav-Computer immediately.",
            color: "#40E0D0",
            run: () => devRevealFirstNexus()
        },
        {
            id: "FORCE_GC",
            tab: "WORLD",
            title: "🧹 Run Memory & Chunk Cleanup",
            desc: "Prunes distant chunks, clears system cache, and runs worldStateDeltas GC.",
            color: "var(--success)",
            run: () => devRunCleanup()
        }
    ];

    // ==========================================
    // --- CORE CHEAT FUNCTIONS (GLOBAL API) ---
    // ==========================================

    function devGiveCredits() {
        if (typeof playerCredits === 'undefined') return;
        playerCredits += 100000;
        _recordAudit("+100,000 Credits");
        _devRefreshUI("DEV: +100,000 Credits", "success", "buy");
    }

    function devGiveColonyItems() {
        if (typeof playerCargo === 'undefined') return;
        playerCargo["COLONY_CHARTER"] = (playerCargo["COLONY_CHARTER"] || 0) + 1;
        playerCargo["REFINED_ALLOY"] = (playerCargo["REFINED_ALLOY"] || 0) + 100;
        playerCargo["TECH_PARTS"] = (playerCargo["TECH_PARTS"] || 0) + 30;
        playerCargo["FOOD_SUPPLIES"] = (playerCargo["FOOD_SUPPLIES"] || 0) + 40;
        playerCargo["WATER"] = (playerCargo["WATER"] || 0) + 40;
        playerCargo["SETTLER_MANIFEST"] = (playerCargo["SETTLER_MANIFEST"] || 0) + 5;
        _recordAudit("Spawned Colony Kit");
        _devRefreshUI("DEV: Colony Supplies Spawned", "success", "buy");
    }

    function devGivePrecursorKit() {
        if (typeof playerCargo === 'undefined') return;
        playerCargo["PRECURSOR_STAR_MAP_FRAGMENT"] = (playerCargo["PRECURSOR_STAR_MAP_FRAGMENT"] || 0) + 3;
        playerCargo["PRECURSOR_NAV_CORE"] = (playerCargo["PRECURSOR_NAV_CORE"] || 0) + 1;
        playerCargo["ENCRYPTED_ENGRAM"] = (playerCargo["ENCRYPTED_ENGRAM"] || 0) + 2;
        playerCargo["PRECURSOR_CIPHER"] = (playerCargo["PRECURSOR_CIPHER"] || 0) + 2;
        playerCargo["VOID_CRYSTALS"] = (playerCargo["VOID_CRYSTALS"] || 0) + 2;
        _recordAudit("Spawned Precursor Relic Kit");
        _devRefreshUI("DEV: Precursor Relic Kit Spawned", "success", "ability");
    }

    function devGiveTacticalKit() {
        if (typeof playerCargo === 'undefined') return;
        playerCargo["NANO_REPAIR_KIT"] = (playerCargo["NANO_REPAIR_KIT"] || 0) + 3;
        playerCargo["MINING_DRONE_MK2"] = (playerCargo["MINING_DRONE_MK2"] || 0) + 2;
        playerCargo["COMBAT_DRONE_MK1"] = (playerCargo["COMBAT_DRONE_MK1"] || 0) + 2;
        playerCargo["SUBSPACE_BEACON"] = (playerCargo["SUBSPACE_BEACON"] || 0) + 2;
        playerCargo["OVERCLOCK_CELL"] = (playerCargo["OVERCLOCK_CELL"] || 0) + 2;
        _recordAudit("Spawned Field & Drone Kit");
        _devRefreshUI("DEV: Field & Drone Kit Spawned", "success", "buy");
    }

    function devSpawnProceduralModule() {
        if (typeof generateProceduralModule !== 'function' || typeof playerCargo === 'undefined') {
            if (typeof showToast === 'function') showToast("R&D Generator Unavailable", "error");
            return;
        }
        const mod = generateProceduralModule("RANDOM");
        if (!mod) return;
        playerCargo[mod.id] = (playerCargo[mod.id] || 0) + 1;
        _recordAudit(`Synthesized R&D Module: ${mod.name}`);
        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:#DDA0DD">[ OMEGA TERMINAL ]</span> Synthesized custom module: <b>${_devEscapeHtml(mod.name)}</b> (${mod.slot.toUpperCase()}).`);
        }
        _devRefreshUI(`DEV: Spawned ${mod.name}`, "success", "ability");
    }

    function devClearCargo() {
        if (typeof playerCargo === 'undefined') return;
        Object.keys(playerCargo).forEach(k => delete playerCargo[k]);
        if (window.playerCargoCostBasis) window.playerCargoCostBasis = {};
        _recordAudit("Purged Cargo Hold");
        _devRefreshUI("DEV: Cargo Hold Purged", "warning", "click");
    }

    function devFillBarracks() {
        if (typeof playerShip === 'undefined' || !playerShip) return;
        if (!playerShip.forces) playerShip.forces = { marines: 0, heavyMechs: 0, dropDropships: 0, maxTroops: 20 };
        const cap = playerShip.forces.maxTroops || 20;
        playerShip.forces.marines = cap;
        playerShip.forces.heavyMechs = Math.min(cap, (playerShip.forces.heavyMechs || 0) + 5);
        _recordAudit(`Filled Barracks (${cap} Marines, ${playerShip.forces.heavyMechs} Mechs)`);
        _devRefreshUI(`DEV: ${cap} Marines & ${playerShip.forces.heavyMechs} Mechs`, "success", "ability");
    }

    function devSpawnCustomCommodity() {
        const selectEl = document.getElementById('devItemSelect');
        const qtyEl = document.getElementById('devItemQty');
        if (!selectEl || !qtyEl || typeof playerCargo === 'undefined') return;

        const itemId = selectEl.value;
        const qty = Math.max(1, Math.min(999, parseInt(qtyEl.value, 10) || 1));
        if (!itemId) return;

        playerCargo[itemId] = (playerCargo[itemId] || 0) + qty;
        const name = (typeof COMMODITIES !== 'undefined' && COMMODITIES[itemId]) ? COMMODITIES[itemId].name : itemId;
        _recordAudit(`Spawned ${qty}x ${itemId}`);
        _devRefreshUI(`DEV: +${qty}x ${name}`, "success", "buy");
    }

    function devSwitchShipClass(shipId) {
        if (typeof SHIP_CLASSES === 'undefined' || !SHIP_CLASSES[shipId] || typeof playerShip === 'undefined') return;
        playerShip.shipClass = shipId;
        if (typeof applyPlayerShipStats === 'function') applyPlayerShipStats();
        devMaxStats();
        const shipName = SHIP_CLASSES[shipId].name;
        _recordAudit(`Switched chassis to ${shipName}`);
        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:#DDA0DD">[ OMEGA HANGAR ]</span> Reassigned active hull to <b>${_devEscapeHtml(shipName)}</b>.`);
        }
        _devRefreshUI(`DEV: Hull -> ${shipName}`, "success", "ability");
        openDevMenu('PLAYER');
    }

    function devGrantPerk(perkId) {
        if (typeof PERKS_DATABASE === 'undefined' || !PERKS_DATABASE[perkId] || typeof playerPerks === 'undefined') return;
        if (typeof playerPerks.add === 'function') playerPerks.add(perkId);
        else if (Array.isArray(playerPerks) && !playerPerks.includes(perkId)) playerPerks.push(perkId);

        if (typeof applyPlayerShipStats === 'function') applyPlayerShipStats();
        const pName = PERKS_DATABASE[perkId].name;
        _recordAudit(`Granted perk: ${pName}`);
        _devRefreshUI(`DEV: Acquired ${pName}`, "success", "ability");
        openDevMenu('PLAYER');
    }

    function devMaxStats() {
        playerHull = typeof MAX_PLAYER_HULL !== 'undefined' ? MAX_PLAYER_HULL : 100;
        playerShields = typeof MAX_SHIELDS !== 'undefined' ? MAX_SHIELDS : 50;
        playerFuel = typeof MAX_FUEL !== 'undefined' ? MAX_FUEL : 220;

        if (typeof stealthHeat !== 'undefined') stealthHeat = 0;

        if (typeof playerShip !== 'undefined' && playerShip.components && typeof COMPONENTS_DATABASE !== 'undefined') {
            const wepId = playerShip.components.weapon;
            const wepDef = wepId ? COMPONENTS_DATABASE[wepId] : null;
            if (wepDef && wepDef.stats && wepDef.stats.maxAmmo) {
                if (!playerShip.ammo) playerShip.ammo = {};
                playerShip.ammo[wepId] = wepDef.stats.maxAmmo;
            }
        }

        _recordAudit("Restored Hull/Shields/Fuel/Ammo");
        _devRefreshUI("DEV: Vitals, Ammo & Heat Restored", "success", "ability");
    }

    function devLevelUp() {
        const needed = (typeof xpToNextLevel !== 'undefined' && xpToNextLevel > 0)
            ? Math.max(1, xpToNextLevel - (typeof playerXP !== 'undefined' ? playerXP : 0))
            : 5000;
        playerXP += needed;
        _recordAudit(`Injected +${_devFormat(needed)} XP (Level Up)`);

        if (typeof checkLevelUp === 'function') checkLevelUp();
        _devRefreshUI("DEV: Leveled Up (+1)", "success", "ability");
    }

    function devMaxReputation() {
        if (typeof playerFactionStanding !== 'undefined' && playerFactionStanding) {
            playerFactionStanding.CONCORD = Math.max(60, playerFactionStanding.CONCORD || 0);
            playerFactionStanding.ECLIPSE = Math.max(60, playerFactionStanding.ECLIPSE || 0);
            playerFactionStanding.KTHARR = Math.max(60, playerFactionStanding.KTHARR || 0);
            playerFactionStanding.FUEL_RATS = Math.max(60, playerFactionStanding.FUEL_RATS || 0);
        }
        if (typeof playerNotoriety !== 'undefined') {
            playerNotoriety = 0;
            if (typeof updateNotorietyTitle === 'function') updateNotorietyTitle();
        }
        _recordAudit("Maxed all faction standings (+60) & cleared Notoriety");
        _devRefreshUI("DEV: All Factions +60 & Clean Record", "success", "ability");
    }

    function devUnlockAllLore() {
        if (typeof LORE_DATABASE === 'undefined' || typeof unlockLoreEntry !== 'function') return;
        let count = 0;
        for (const key in LORE_DATABASE) {
            if (!key.startsWith('SPIRE') && LORE_DATABASE[key] && !LORE_DATABASE[key].unlocked) {
                unlockLoreEntry(key, true);
                count++;
            }
        }
        if (typeof applyPlayerShipStats === 'function') applyPlayerShipStats();
        _recordAudit(`Decrypted ${count} Codex entries`);
        _devRefreshUI(`DEV: Decrypted ${count} Codex Entries`, "success", "ability");
    }

    function devRevealFirstNexus() {
        if (typeof mystery_first_nexus_location === 'undefined') return;
        if (!mystery_first_nexus_location) {
            const seed = typeof WORLD_SEED !== 'undefined' ? WORLD_SEED : 1337;
            const dist = 500 + Math.floor((typeof seededRandom === 'function' ? seededRandom(seed) : Math.random()) * 500);
            const angle = (typeof seededRandom === 'function' ? seededRandom(seed + 1) : Math.random()) * Math.PI * 2;
            mystery_first_nexus_location = {
                x: Math.floor(Math.cos(angle) * dist),
                y: Math.floor(Math.sin(angle) * dist)
            };
        }
        if (typeof unlockLoreEntry === 'function') unlockLoreEntry("MYSTERY_FIRST_NEXUS");
        const nx = mystery_first_nexus_location.x;
        const ny = mystery_first_nexus_location.y;
        _recordAudit(`Triangulated First Nexus [${nx}, ${-ny}]`);
        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:#40E0D0; font-weight:bold;">[ OMEGA NAV ]</span> The First Nexus locked at [${nx}, ${-ny}].`);
        }
        _devRefreshUI(`NEXUS LOCKED: [${nx}, ${-ny}]`, "info", "ability");
        if (activeDevTab === 'WORLD') openDevMenu('WORLD');
    }

    function devAdvanceClock(stardates = 10.0) {
        const steps = Math.max(1, Math.round(stardates));
        let completed = 0;
        for (let i = 0; i < steps; i++) {
            if (typeof processGameTick === 'function') {
                const interrupted = processGameTick(1.0, false);
                completed++;
                if (interrupted) break;
            } else if (typeof advanceGameTime === 'function') {
                advanceGameTime(1.0);
                completed++;
            } else if (typeof currentGameDate !== 'undefined') {
                currentGameDate += 1.0;
                completed++;
            }
        }
        _recordAudit(`Advanced clock +${completed}.0 SD`);
        _devRefreshUI(`DEV: Advanced +${completed}.0 Stardates`, "info", "click");
        if (activeDevTab === 'TELEMETRY') openDevMenu('TELEMETRY');
    }

    function devRunCleanup() {
        if (typeof performGarbageCollection === 'function') performGarbageCollection();
        if (typeof chunkManager !== 'undefined' && typeof playerX !== 'undefined' && typeof playerY !== 'undefined') {
            const pCX = Math.floor(playerX / chunkManager.CHUNK_SIZE);
            const pCY = Math.floor(playerY / chunkManager.CHUNK_SIZE);
            chunkManager.pruneChunks(pCX, pCY);
        }
        _recordAudit("Ran memory & chunk cleanup");
        _devRefreshUI("DEV: Memory & Chunks Pruned", "success", "click");
        if (activeDevTab === 'TELEMETRY') openDevMenu('TELEMETRY');
    }

    function devTeleportTo(worldX, worldY, label = null) {
        const tx = Math.trunc(Number(worldX));
        const ty = Math.trunc(Number(worldY));
        if (isNaN(tx) || isNaN(ty)) {
            if (typeof showToast === 'function') showToast("INVALID COORDINATES", "error");
            return;
        }

        if (typeof closeGenericModal === 'function') closeGenericModal();

        playerX = tx;
        playerY = ty;

        if (typeof activeNPCs !== 'undefined') activeNPCs = [];
        if (typeof EntityManager !== 'undefined' && typeof EntityManager.clear === 'function') {
            EntityManager.clear();
        }
        if (typeof chunkManager !== 'undefined') {
            chunkManager.loadedChunks = {};
            chunkManager.lastChunkKey = null;
            chunkManager.lastChunkRef = null;
        }
        if (typeof currentStationRecruits !== 'undefined') currentStationRecruits = null;
        if (typeof currentStationBounties !== 'undefined') currentStationBounties = [];

        if (typeof updateSectorState === 'function') updateSectorState();
        if (typeof changeGameState === 'function' && typeof GAME_STATES !== 'undefined') {
            changeGameState(GAME_STATES.GALACTIC_MAP);
        }
        _recordAudit(`Teleported to ${label || 'Custom'} [${tx}, ${-ty}]`);
        if (typeof logMessage === 'function') {
            const destLabel = label ? `${_devEscapeHtml(label)} ` : '';
            logMessage(`<span style="color:#DDA0DD">[ OMEGA WARP ]</span> Folded spacetime to ${destLabel}[${tx}, ${-ty}].`);
        }
        if (typeof soundManager !== 'undefined' && typeof soundManager.playWarp === 'function') {
            soundManager.playWarp();
        }
        if (typeof handleInteraction === 'function') handleInteraction();
        if (typeof render === 'function') render();
        if (typeof renderUIStats === 'function') renderUIStats();
    }

    function devTeleportToSelectedLocation() {
        const sel = document.getElementById('devLocationSelect');
        if (!sel || !sel.value) return;

        const val = sel.value;
        if (val.startsWith('COORD:')) {
            const parts = val.slice(6).split('|');
            const [cx, cy] = parts[0].split(',').map(Number);
            devTeleportTo(cx, cy, parts[1] || 'Waypoint');
            return;
        }

        if (typeof LOCATIONS_DATA !== 'undefined' && LOCATIONS_DATA[val] && LOCATIONS_DATA[val].coords) {
            const loc = LOCATIONS_DATA[val];
            devTeleportTo(loc.coords.x, loc.coords.y, loc.name || val);
        }
    }

    function devTeleportToHudCoords() {
        const xEl = document.getElementById('devCoordX');
        const yEl = document.getElementById('devCoordY');
        if (!xEl || !yEl) return;
        const hudX = parseInt(xEl.value, 10);
        const hudY = parseInt(yEl.value, 10);
        if (isNaN(hudX) || isNaN(hudY)) {
            if (typeof showToast === 'function') showToast("ENTER VALID INTEGER COORDS", "error");
            return;
        }
        devTeleportTo(hudX, -hudY, "Custom Vector");
    }

    function devLaunchSelectedEvent() {
        const sel = document.getElementById('devEventSelect');
        if (!sel || !sel.value) return;
        const [kind, id] = sel.value.split(':');
        if (typeof closeGenericModal === 'function') closeGenericModal();

        _recordAudit(`Launched ${kind}:${id}`);
        if (kind === 'ENC' && typeof triggerRandomEncounter === 'function') {
            triggerRandomEncounter(id);
        } else if (kind === 'ASTRO' && typeof handleAnomaly === 'function') {
            handleAnomaly(id);
        } else if (kind === 'SIG' && typeof SignalUtils !== 'undefined' && typeof SignalUtils.triggerInterceptById === 'function') {
            SignalUtils.triggerInterceptById(id);
        }
    }

    // ==========================================
    // --- ENGINE TELEMETRY & INTEGRITY AUDIT ---
    // ==========================================

    function runIntegrityAudit() {
        const issues = [];
        const counts = {
            commodities: typeof COMMODITIES !== 'undefined' ? Object.keys(COMMODITIES).length : 0,
            ships: typeof SHIP_CLASSES !== 'undefined' ? Object.keys(SHIP_CLASSES).length : 0,
            components: typeof COMPONENTS_DATABASE !== 'undefined' ? Object.keys(COMPONENTS_DATABASE).length : 0,
            locations: typeof LOCATIONS_DATA !== 'undefined' ? Object.keys(LOCATIONS_DATA).filter(k => !LOCATIONS_DATA[k]?.isProcedural).length : 0,
            biomes: typeof PLANET_BIOMES !== 'undefined' ? Object.keys(PLANET_BIOMES).length : 0,
            perks: typeof PERKS_DATABASE !== 'undefined' ? Object.keys(PERKS_DATABASE).length : 0,
            lore: typeof LORE_DATABASE !== 'undefined' ? Object.keys(LORE_DATABASE).length : 0,
            encounters: typeof window.ENCOUNTER_DATABASE !== 'undefined' ? Object.keys(window.ENCOUNTER_DATABASE).length : 0,
            legendaries: typeof LEGENDARY_BOUNTIES !== 'undefined' ? Object.keys(LEGENDARY_BOUNTIES).length : 0
        };

        // 1. Validate location market items exist in COMMODITIES
        if (typeof LOCATIONS_DATA !== 'undefined' && typeof COMMODITIES !== 'undefined') {
            for (const locKey in LOCATIONS_DATA) {
                const loc = LOCATIONS_DATA[locKey];
                if (!loc || loc.isProcedural) continue;
                ['sells', 'buys'].forEach(listName => {
                    if (Array.isArray(loc[listName])) {
                        loc[listName].forEach(entry => {
                            const id = entry && entry.id ? entry.id : entry;
                            if (id && !COMMODITIES[id]) {
                                issues.push(`Location '${locKey}' ${listName} missing commodity: ${id}`);
                            }
                        });
                    }
                });
            }
        }

        // 2. Validate loreKey references across ships, components, and commodities
        if (typeof LORE_DATABASE !== 'undefined') {
            const checkLoreKeys = (db, label) => {
                if (!db) return;
                for (const id in db) {
                    const obj = db[id];
                    if (obj && obj.loreKey && !LORE_DATABASE[obj.loreKey]) {
                        issues.push(`${label} '${id}' references missing loreKey: ${obj.loreKey}`);
                    }
                }
            };
            checkLoreKeys(typeof SHIP_CLASSES !== 'undefined' ? SHIP_CLASSES : null, 'Ship');
            checkLoreKeys(typeof COMPONENTS_DATABASE !== 'undefined' ? COMPONENTS_DATABASE : null, 'Component');
            checkLoreKeys(typeof COMMODITIES !== 'undefined' ? COMMODITIES : null, 'Commodity');
        }

        // 3. Validate Legendary Boss ship classes & exclusive drops
        if (typeof LEGENDARY_BOUNTIES !== 'undefined') {
            for (const bossId in LEGENDARY_BOUNTIES) {
                const b = LEGENDARY_BOUNTIES[bossId];
                if (typeof PIRATE_SHIP_CLASSES !== 'undefined' && b.shipClassKey && !PIRATE_SHIP_CLASSES[b.shipClassKey]) {
                    issues.push(`Legendary '${bossId}' missing shipClassKey: ${b.shipClassKey}`);
                }
                if (typeof COMPONENTS_DATABASE !== 'undefined' && b.exclusiveDrop && !COMPONENTS_DATABASE[b.exclusiveDrop]) {
                    issues.push(`Legendary '${bossId}' missing exclusiveDrop: ${b.exclusiveDrop}`);
                }
            }
        }

        // 4. Validate Biome resource references
        if (typeof PLANET_BIOMES !== 'undefined' && typeof COMMODITIES !== 'undefined') {
            for (const bKey in PLANET_BIOMES) {
                const b = PLANET_BIOMES[bKey];
                if (b && Array.isArray(b.resources)) {
                    b.resources.forEach(resId => {
                        if (!COMMODITIES[resId]) issues.push(`Biome '${bKey}' references missing resource: ${resId}`);
                    });
                }
            }
        }

        _recordAudit(`Integrity Audit: ${issues.length} issue(s)`);
        return { ok: issues.length === 0, counts, issues };
    }

    function getEngineDiagnostics() {
        let storageBytes = 0;
        let saveSlots = 0;
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith('wayfinder')) {
                    const v = localStorage.getItem(k) || "";
                    storageBytes += (k.length + v.length) * 2;
                    if (k.includes('manual_') || k.includes('auto_') || k.includes('Save')) saveSlots++;
                }
            }
        } catch (e) {}

        const ecsCounts = (typeof EntityManager !== 'undefined' && typeof EntityManager.countByType === 'function')
            ? EntityManager.countByType()
            : { total: 0, npcs: 0, comets: 0, uss: 0, fuelRats: 0, haulers: 0 };

        return {
            version: typeof GAME_VERSION !== 'undefined' ? GAME_VERSION : "unknown",
            seed: typeof WORLD_SEED !== 'undefined' ? WORLD_SEED : 0,
            stardate: typeof currentGameDate !== 'undefined' ? Number(currentGameDate.toFixed(2)) : 0,
            hudCoords: [typeof playerX !== 'undefined' ? playerX : 0, typeof playerY !== 'undefined' ? -playerY : 0],
            sector: `${typeof currentSectorName !== 'undefined' ? currentSectorName : 'Unknown'} (${typeof currentSectorX !== 'undefined' ? currentSectorX : 0}, ${typeof currentSectorY !== 'undefined' ? -currentSectorY : 0})`,
            state: typeof currentGameState !== 'undefined' ? currentGameState : 'unknown',
            godMode: Boolean(window._devGodMode),
            loadedChunks: typeof chunkManager !== 'undefined' && chunkManager.loadedChunks ? Object.keys(chunkManager.loadedChunks).length : 0,
            worldDeltas: typeof worldStateDeltas !== 'undefined' && worldStateDeltas ? Object.keys(worldStateDeltas).length : 0,
            cachedSystems: typeof systemCache !== 'undefined' && systemCache ? Object.keys(systemCache).length : 0,
            activeEnemies: typeof activeEnemies !== 'undefined' ? activeEnemies.length : 0,
            activeSkirmishes: typeof activeSkirmishes !== 'undefined' ? activeSkirmishes.length : 0,
            activeProbes: typeof window.activeProbes !== 'undefined' ? window.activeProbes.length : 0,
            activeDrones: typeof activePlayerDrones !== 'undefined' ? activePlayerDrones.length : 0,
            ecs: ecsCounts,
            perksCount: typeof playerPerks !== 'undefined' && playerPerks.size !== undefined ? playerPerks.size : 0,
            coloniesCount: typeof playerColonies !== 'undefined' && playerColonies ? Object.keys(playerColonies).length : 0,
            storageKB: parseFloat((storageBytes / 1024).toFixed(1)),
            saveSlots,
            recentAudit: _auditLog.slice(0, 10)
        };
    }

    function devCopyDiagnosticsSnapshot() {
        const text = JSON.stringify(getEngineDiagnostics(), null, 2);
        const onCopied = () => {
            if (typeof showToast === 'function') showToast("DIAGNOSTICS COPIED", "success");
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(onCopied).catch(() => {
                if (window.FlightRecorder && typeof window.FlightRecorder.copyText === 'function' && window.FlightRecorder.copyText(text)) {
                    onCopied();
                }
            });
        } else if (window.FlightRecorder && typeof window.FlightRecorder.copyText === 'function' && window.FlightRecorder.copyText(text)) {
            onCopied();
        }
    }

    function _renderIntegrityAuditPane() {
        const detailEl = document.getElementById('genericDetailContent');
        if (!detailEl) return;
        const report = runIntegrityAudit();
        const c = report.counts;

        const issuesHtml = report.issues.length === 0
            ? `<div style="color:var(--success); font-weight:bold; padding:10px; background:rgba(0,255,100,0.08); border-left:3px solid var(--success); font-size:12px;">✓ ZERO DATABASE INTEGRITY FAULTS DETECTED</div>`
            : `<div style="max-height:170px; overflow-y:auto; background:rgba(255,0,0,0.08); border-left:3px solid var(--danger); padding:10px; font-size:11px; color:var(--danger); line-height:1.5;">
                   ${report.issues.map(i => `• ${_devEscapeHtml(i)}`).join('<br>')}
               </div>`;

        detailEl.innerHTML = `
            <div style="padding:16px;">
                <div style="font-size:10px; color:${report.ok ? 'var(--success)' : 'var(--danger)'}; letter-spacing:2px; margin-bottom:10px; font-weight:bold;">
                    DATABASE INTEGRITY AUDIT
                </div>
                <div class="trade-math-area" style="text-align:left; font-size:11px; margin-bottom:12px;">
                    <div class="trade-stat-row"><span>Commodities / Components:</span> <span style="color:var(--accent-color); font-weight:bold;">${c.commodities} / ${c.components}</span></div>
                    <div class="trade-stat-row"><span>Ships / Biomes / Perks:</span> <span style="color:var(--text-color); font-weight:bold;">${c.ships} / ${c.biomes} / ${c.perks}</span></div>
                    <div class="trade-stat-row"><span>Static Locations / Lore:</span> <span style="color:var(--gold-text); font-weight:bold;">${c.locations} / ${c.lore}</span></div>
                    <div class="trade-stat-row"><span>Encounters / Legendaries:</span> <span style="color:#DDA0DD; font-weight:bold;">${c.encounters} / ${c.legendaries}</span></div>
                </div>
                ${issuesHtml}
                <button class="action-button" style="margin-top:12px; padding:8px; font-size:11px;" onclick="openDevMenu('TELEMETRY')">◀ BACK TO LIVE TELEMETRY</button>
            </div>
        `;
    }

    // ==========================================
    // --- UI RENDERER ---
    // ==========================================

    const _inputStyle = "padding:8px; background:var(--bg-color); color:var(--text-color); border:1px solid var(--border-color); font-size:12px; border-radius:3px;";

    function _renderRightPaneForTab(tab) {
        const customTab = _customTabs.find(t => t.id === tab);
        if (customTab) return customTab.render();

        if (tab === 'SPAWN') {
            const filter = _itemSearchFilter.trim().toLowerCase();
            const allKeys = typeof COMMODITIES !== 'undefined'
                ? Object.keys(COMMODITIES).filter(k => COMMODITIES[k] && COMMODITIES[k].name).sort((a, b) => COMMODITIES[a].name.localeCompare(COMMODITIES[b].name))
                : [];
            const keys = filter
                ? allKeys.filter(k => k.toLowerCase().includes(filter) || COMMODITIES[k].name.toLowerCase().includes(filter))
                : allKeys;

            const optionsHtml = keys.length > 0
                ? keys.map(k => `<option value="${_devEscapeHtml(k)}">${_devEscapeHtml(COMMODITIES[k].name)} (${_devFormat(COMMODITIES[k].basePrice || 0)}c)</option>`).join('')
                : `<option value="">No matching items</option>`;

            return `
                <div style="padding: 16px;">
                    <div style="font-size:10px; color:var(--accent-color); letter-spacing:2px; margin-bottom:8px; font-weight:bold;">CUSTOM CARGO FABRICATOR</div>
                    <p style="font-size:12px; color:var(--item-desc-color); line-height:1.5; margin-top:0;">
                        Inject any registered commodity, artifact, or module directly into your ship's hold. Bypasses cargo capacity checks for QA testing.
                    </p>
                    <div class="trade-math-area" style="text-align:left;">
                        <label style="font-size:10px; color:var(--item-desc-color); display:block; margin-bottom:4px;">FILTER MANIFEST (${keys.length}/${allKeys.length} ITEMS)</label>
                        <input type="text" id="devItemFilter" value="${_devEscapeHtml(_itemSearchFilter)}" placeholder="Type to filter items..."
                            oninput="DevConsole._setItemFilter(this.value)"
                            style="width:100%; ${_inputStyle} margin-bottom:8px;">
                        <select id="devItemSelect" style="width:100%; ${_inputStyle} color:var(--accent-color); margin-bottom:10px;">
                            ${optionsHtml}
                        </select>
                        <div style="display:flex; gap:8px; align-items:center;">
                            <input type="number" id="devItemQty" value="5" min="1" max="999" style="width:80px; ${_inputStyle} text-align:center; font-size:13px;">
                            <button class="action-button" style="flex:1; margin:0; padding:8px; font-size:11px; border-color:var(--success); color:var(--success);" onclick="DevConsole.spawnSelectedCommodity()">SPAWN INTO HOLD</button>
                        </div>
                    </div>
                </div>
            `;
        }

        if (tab === 'WORLD') {
            const locKeys = typeof LOCATIONS_DATA !== 'undefined'
                ? Object.keys(LOCATIONS_DATA).filter(k => LOCATIONS_DATA[k] && LOCATIONS_DATA[k].coords && !LOCATIONS_DATA[k].isProcedural).sort()
                : [];
            let locOptions = `<optgroup label="Static Ports & Landmarks (${locKeys.length})">` +
                locKeys.map(k => {
                    const loc = LOCATIONS_DATA[k];
                    return `<option value="${_devEscapeHtml(k)}">${_devEscapeHtml(loc.name || k)} [${loc.coords.x}, ${-loc.coords.y}]</option>`;
                }).join('') + `</optgroup>`;

            // Include discovered First Nexus, Colonies, and Player Waystations in Teleporter
            const extraWaypoints = [];
            if (typeof mystery_first_nexus_location !== 'undefined' && mystery_first_nexus_location) {
                const n = mystery_first_nexus_location;
                extraWaypoints.push({ val: `COORD:${n.x},${n.y}|The First Nexus`, label: `💠 The First Nexus [${n.x}, ${-n.y}]` });
            }
            if (typeof playerColonies !== 'undefined' && playerColonies) {
                Object.values(playerColonies).forEach(c => {
                    if (c && c.established) {
                        extraWaypoints.push({ val: `COORD:${c.x},${c.y}|${c.name}`, label: `🏛️ Colony: ${c.name} [${c.x}, ${-c.y}]` });
                    }
                });
            }
            if (typeof SpaceOpsUtils !== 'undefined' && typeof SpaceOpsUtils.getPlayerOutposts === 'function') {
                SpaceOpsUtils.getPlayerOutposts().forEach(o => {
                    extraWaypoints.push({ val: `COORD:${o.x},${o.y}|${o.name}`, label: `🛰️ Waystation: ${o.name} [${o.x}, ${-o.y}]` });
                });
            }
            if (extraWaypoints.length > 0) {
                locOptions += `<optgroup label="Dynamic & Player Sites">` +
                    extraWaypoints.map(w => `<option value="${_devEscapeHtml(w.val)}">${_devEscapeHtml(w.label)}</option>`).join('') +
                    `</optgroup>`;
            }

            // Build targeted Event / Phenomenon launcher options
            let eventOptions = '';
            if (typeof window.ENCOUNTER_DATABASE !== 'undefined') {
                eventOptions += `<optgroup label="Deep-Space Encounters">` +
                    Object.keys(window.ENCOUNTER_DATABASE).sort().map(id =>
                        `<option value="ENC:${_devEscapeHtml(id)}">${_devEscapeHtml(window.ENCOUNTER_DATABASE[id].title || id)}</option>`
                    ).join('') + `</optgroup>`;
            }
            if (typeof AstrometricsUtils !== 'undefined' && typeof AstrometricsUtils.getPhenomenaCatalog === 'function') {
                eventOptions += `<optgroup label="Astrometric Phenomena">` +
                    AstrometricsUtils.getPhenomenaCatalog().map(p =>
                        `<option value="ASTRO:${_devEscapeHtml(p.id)}">${_devEscapeHtml(p.title)}</option>`
                    ).join('') + `</optgroup>`;
            }

            const curHudX = typeof playerX !== 'undefined' ? playerX : 0;
            const curHudY = typeof playerY !== 'undefined' ? -playerY : 0;

            return `
                <div style="padding: 16px;">
                    <div style="font-size:10px; color:#DDA0DD; letter-spacing:2px; margin-bottom:8px; font-weight:bold;">OMEGA FOLD-DRIVE TELEPORTER</div>
                    <div class="trade-math-area" style="text-align:left; margin-bottom:10px;">
                        <label style="font-size:10px; color:var(--item-desc-color); display:block; margin-bottom:4px;">CHARTED SITES &amp; HOLDINGS</label>
                        <select id="devLocationSelect" style="width:100%; ${_inputStyle} color:var(--accent-color); margin-bottom:8px;">
                            ${locOptions}
                        </select>
                        <button class="action-button" style="margin:0; padding:8px; font-size:11px; border-color:#9933FF; color:#DDA0DD;" onclick="DevConsole.teleportSelectedLocation()">WARP TO LOCATION</button>
                    </div>

                    <div class="trade-math-area" style="text-align:left; margin-bottom:10px;">
                        <label style="font-size:10px; color:var(--item-desc-color); display:block; margin-bottom:6px;">CUSTOM HUD COORDINATES [X, Y]</label>
                        <div style="display:flex; gap:8px; align-items:center;">
                            <input type="number" id="devCoordX" value="${curHudX}" placeholder="X" style="flex:1; ${_inputStyle} text-align:center;">
                            <input type="number" id="devCoordY" value="${curHudY}" placeholder="Y" style="flex:1; ${_inputStyle} text-align:center;">
                            <button class="action-button" style="width:auto; margin:0; padding:8px 12px; font-size:11px; border-color:var(--accent-color); color:var(--accent-color);" onclick="DevConsole.teleportHudCoords()">JUMP</button>
                        </div>
                    </div>

                    ${eventOptions ? `
                        <div class="trade-math-area" style="text-align:left;">
                            <label style="font-size:10px; color:var(--item-desc-color); display:block; margin-bottom:4px;">TARGETED EVENT LAUNCHER</label>
                            <select id="devEventSelect" style="width:100%; ${_inputStyle} color:var(--warning); margin-bottom:8px;">
                                ${eventOptions}
                            </select>
                            <button class="action-button" style="margin:0; padding:8px; font-size:11px; border-color:var(--warning); color:var(--warning);" onclick="DevConsole._launchSelectedEvent()">TRIGGER EVENT</button>
                        </div>
                    ` : ''}
                </div>
            `;
        }

        if (tab === 'TELEMETRY') {
            const d = getEngineDiagnostics();
            const auditHtml = _auditLog.length > 0
                ? _auditLog.slice(0, 6).map(a => `<div style="font-size:10px; color:var(--item-desc-color); margin-bottom:2px;"><span style="color:var(--accent-color);">[SD ${a.stardate}]</span> ${_devEscapeHtml(a.action)}</div>`).join('')
                : `<div style="font-size:10px; color:#666; font-style:italic;">No Omega commands executed this session.</div>`;

            return `
                <div style="padding: 16px;">
                    <div style="font-size:10px; color:var(--accent-color); letter-spacing:2px; margin-bottom:8px; font-weight:bold;">LIVE ENGINE TELEMETRY</div>
                    <div class="trade-math-area" style="text-align:left; font-size:12px;">
                        <div class="trade-stat-row"><span>Build / State:</span> <span style="color:var(--accent-color); font-weight:bold;">${_devEscapeHtml(d.version)} · ${_devEscapeHtml(d.state)}</span></div>
                        <div class="trade-stat-row"><span>World Seed / SD:</span> <span style="color:var(--text-color);">${d.seed} · SD ${d.stardate}</span></div>
                        <div class="trade-stat-row"><span>HUD Coords:</span> <span style="color:var(--gold-text); font-weight:bold;">[${d.hudCoords[0]}, ${d.hudCoords[1]}]</span></div>
                        <div class="trade-stat-row"><span>Sector:</span> <span style="color:var(--text-color);">${_devEscapeHtml(d.sector)}</span></div>
                        <div class="trade-stat-row" style="margin-top:6px; border-top:1px dashed #333; padding-top:6px;">
                            <span>Chunks / Deltas / SysCache:</span>
                            <span style="color:var(--success); font-weight:bold;">${d.loadedChunks} / ${d.worldDeltas} / ${d.cachedSystems}</span>
                        </div>
                        <div class="trade-stat-row"><span>Hostiles / Skirmishes:</span> <span style="color:var(--danger);">${d.activeEnemies} / ${d.activeSkirmishes}</span></div>
                        <div class="trade-stat-row"><span>ECS (NPC/Comet/USS):</span> <span style="color:var(--text-color);">${d.ecs.total} (${d.ecs.npcs}/${d.ecs.comets}/${d.ecs.uss})</span></div>
                        <div class="trade-stat-row"><span>Probes / Drones / Colonies:</span> <span style="color:var(--text-color);">${d.activeProbes} / ${d.activeDrones} / ${d.coloniesCount}</span></div>
                        <div class="trade-stat-row" style="margin-top:6px; border-top:1px dashed #333; padding-top:6px;">
                            <span>LocalStorage Archive:</span>
                            <span style="color:var(--warning); font-weight:bold;">${d.storageKB} KB (${d.saveSlots} slots)</span>
                        </div>
                    </div>

                    <div class="trade-math-area" style="text-align:left; margin-top:10px;">
                        <div style="font-size:9px; color:var(--gold-text); letter-spacing:1.5px; margin-bottom:4px; font-weight:bold;">RECENT OMEGA AUDIT LOG</div>
                        ${auditHtml}
                    </div>

                    <button class="action-button" style="margin-top:10px; padding:8px; font-size:11px; border-color:var(--accent-color); color:var(--accent-color);" onclick="DevConsole.copyDiagnostics()">📋 COPY SNAPSHOT (JSON)</button>
                </div>
            `;
        }

        // Default PLAYER tab: Lore directive + Instant Ship Switcher & Perk Injector
        const directiveIdx = Math.abs(Math.floor(typeof currentGameDate !== 'undefined' ? currentGameDate : 0)) % OMEGA_DIRECTIVES.length;
        const shipOptions = typeof SHIP_CLASSES !== 'undefined'
            ? Object.keys(SHIP_CLASSES).map(id => {
                const sel = (typeof playerShip !== 'undefined' && playerShip.shipClass === id) ? 'selected' : '';
                return `<option value="${_devEscapeHtml(id)}" ${sel}>${_devEscapeHtml(SHIP_CLASSES[id].name)} (Hull ${SHIP_CLASSES[id].baseHull})</option>`;
            }).join('')
            : '';

        const missingPerks = typeof PERKS_DATABASE !== 'undefined'
            ? Object.keys(PERKS_DATABASE)
                .filter(id => !(typeof hasPlayerPerk === 'function' && hasPlayerPerk(id)))
                .sort((a, b) => PERKS_DATABASE[a].name.localeCompare(PERKS_DATABASE[b].name))
            : [];
        const perkOptions = missingPerks.length > 0
            ? missingPerks.map(id => `<option value="${_devEscapeHtml(id)}">${_devEscapeHtml(PERKS_DATABASE[id].name)} (${_devEscapeHtml(PERKS_DATABASE[id].category)})</option>`).join('')
            : `<option value="">All perks acquired!</option>`;

        return `
            <div style="padding: 16px;">
                <div style="text-align:center; margin-bottom:12px;">
                    <div style="font-size: 10px; color: var(--danger); letter-spacing: 2px; margin-bottom: 4px; font-weight:bold;">OBSIDIAN DIRECTORATE // ROOT BACKDOOR</div>
                    <h3 style="color:var(--danger); margin: 0 0 8px 0;">OMEGA OVERRIDE ACTIVE</h3>
                    <p style="color:var(--item-desc-color); font-size:11px; line-height:1.5; text-align:left; background:var(--surface-1); padding:10px; border-left:2px solid var(--danger); font-style:italic; margin:0;">
                        "${_devEscapeHtml(OMEGA_DIRECTIVES[directiveIdx])}"
                    </p>
                </div>

                ${shipOptions ? `
                    <div class="trade-math-area" style="text-align:left; margin-bottom:10px;">
                        <label style="font-size:10px; color:var(--accent-color); letter-spacing:1px; display:block; margin-bottom:5px; font-weight:bold;">INSTANT CHASSIS REASSIGNMENT</label>
                        <div style="display:flex; gap:6px; align-items:center;">
                            <select id="devShipSelect" style="flex:1; ${_inputStyle} color:var(--accent-color);">${shipOptions}</select>
                            <button class="action-button" style="width:auto; margin:0; padding:8px 10px; font-size:10px; border-color:var(--accent-color); color:var(--accent-color);" onclick="DevConsole.switchShipClass(document.getElementById('devShipSelect').value)">EQUIP</button>
                        </div>
                    </div>
                ` : ''}

                <div class="trade-math-area" style="text-align:left;">
                    <label style="font-size:10px; color:var(--gold-text); letter-spacing:1px; display:block; margin-bottom:5px; font-weight:bold;">NEURAL PERK INJECTOR (${missingPerks.length} REMAINING)</label>
                    <div style="display:flex; gap:6px; align-items:center;">
                        <select id="devPerkSelect" style="flex:1; ${_inputStyle} color:var(--gold-text);">${perkOptions}</select>
                        <button class="action-button" ${missingPerks.length === 0 ? 'disabled' : ''} style="width:auto; margin:0; padding:8px 10px; font-size:10px; border-color:var(--gold-text); color:var(--gold-text);" onclick="DevConsole.grantPerk(document.getElementById('devPerkSelect').value)">GRANT</button>
                    </div>
                </div>
            </div>
        `;
    }

    function _setItemFilter(val) {
        _itemSearchFilter = String(val || "");
        const selectEl = document.getElementById('devItemSelect');
        if (!selectEl || typeof COMMODITIES === 'undefined') return;

        const filter = _itemSearchFilter.trim().toLowerCase();
        const allKeys = Object.keys(COMMODITIES)
            .filter(k => COMMODITIES[k] && COMMODITIES[k].name)
            .sort((a, b) => COMMODITIES[a].name.localeCompare(COMMODITIES[b].name));
        const keys = filter
            ? allKeys.filter(k => k.toLowerCase().includes(filter) || COMMODITIES[k].name.toLowerCase().includes(filter))
            : allKeys;

        selectEl.innerHTML = keys.length > 0
            ? keys.map(k => `<option value="${_devEscapeHtml(k)}">${_devEscapeHtml(COMMODITIES[k].name)} (${_devFormat(COMMODITIES[k].basePrice || 0)}c)</option>`).join('')
            : `<option value="">No matching items</option>`;
    }

    function openDevMenu(tab = null) {
        if (tab) activeDevTab = tab;
        if (typeof openGenericModal !== 'function') return;

        openGenericModal("🛠️ OMEGA OVERRIDE : DEV CONSOLE 🛠️");

        const listEl = document.getElementById('genericModalList');
        const detailEl = document.getElementById('genericDetailContent');
        const actionsEl = document.getElementById('genericModalActions');
        if (!listEl || !detailEl || !actionsEl) return;

        const isLight = document.body && document.body.classList.contains('light-mode');
        const tabs = ['PLAYER', 'SPAWN', 'WORLD', 'TELEMETRY', ..._customTabs.map(t => t.id)];

        const tabBarHtml = `
            <div style="display:flex; border-bottom:1px solid var(--border-color); position:sticky; top:0; background:var(--panel-bg); z-index:5;">
                ${tabs.map(t => {
                    const active = activeDevTab === t;
                    return `<div onclick="openDevMenu('${t}')" style="flex:1; text-align:center; padding:10px 4px; cursor:pointer; font-size:10px; font-weight:bold; letter-spacing:1px; font-family:var(--title-font); border-bottom:2px solid ${active ? 'var(--accent-color)' : 'transparent'}; color:${active ? 'var(--accent-color)' : 'var(--item-desc-color)'}; background:${active ? 'rgba(0,224,224,0.08)' : 'transparent'};">${_devEscapeHtml(t)}</div>`;
                }).join('')}
            </div>
        `;

        listEl.innerHTML = tabBarHtml;

        const tabCommands = DEV_COMMANDS.filter(c => c.tab === activeDevTab);
        if (activeDevTab === 'TELEMETRY') {
            listEl.innerHTML += `
                <div class="generic-list-item" onclick="openDevMenu('TELEMETRY')" style="cursor:pointer; border-left:3px solid var(--accent-color);">
                    <strong style="color:var(--accent-color);">⟳ Refresh Telemetry</strong>
                    <div style="font-size:11px; color:var(--item-desc-color); margin-top:4px;">Re-reads live chunk, entity, and storage counters.</div>
                </div>
                <div class="generic-list-item" onclick="DevConsole._showIntegrityAudit()" style="cursor:pointer; border-left:3px solid var(--gold-text);">
                    <strong style="color:var(--gold-text);">🔍 Run Database Integrity Audit</strong>
                    <div style="font-size:11px; color:var(--item-desc-color); margin-top:4px;">Verifies cross-references across locations, lore, ships, biomes, and bosses.</div>
                </div>
                <div class="generic-list-item" onclick="DevConsole.copyDiagnostics()" style="cursor:pointer; border-left:3px solid var(--success);">
                    <strong style="color:var(--success);">📋 Copy JSON Snapshot</strong>
                    <div style="font-size:11px; color:var(--item-desc-color); margin-top:4px;">Copies full engine state diagnostics and audit log to clipboard.</div>
                </div>
            `;
        } else {
            const frag = document.createDocumentFragment();
            tabCommands.forEach(cmd => {
                const titleText = typeof cmd.title === 'function' ? cmd.title() : cmd.title;
                const descText = typeof cmd.desc === 'function' ? cmd.desc() : cmd.desc;
                const accent = (isLight && cmd.color === '#CC66FF') ? '#8800AA' : (cmd.color || 'var(--accent-color)');

                const row = document.createElement('div');
                row.className = 'generic-list-item';
                row.style.cssText = `cursor: pointer; border-left: 3px solid ${accent};`;
                row.innerHTML = `
                    <strong style="color:${accent};">${_devEscapeHtml(titleText)}</strong>
                    <div style="font-size:11px; color:var(--item-desc-color); margin-top:4px;">${_devEscapeHtml(descText)}</div>
                `;
                row.onclick = () => {
                    try {
                        cmd.run();
                    } catch (err) {
                        console.warn(`[DevConsole] Command '${cmd.id}' failed:`, err);
                    }
                };
                frag.appendChild(row);
            });
            listEl.appendChild(frag);
        }

        detailEl.innerHTML = _renderRightPaneForTab(activeDevTab);
        actionsEl.innerHTML = `<button class="action-button danger-btn" onclick="closeGenericModal()">CLOSE DEV CONSOLE</button>`;
    }

    // ==========================================
    // --- GLOBAL & EXTENSIBLE API EXPORTS ---
    // ==========================================

    window.openDevMenu = openDevMenu;
    window.devGiveCredits = devGiveCredits;
    window.devGiveColonyItems = devGiveColonyItems;
    window.devMaxStats = devMaxStats;
    window.devLevelUp = devLevelUp;

    window.DevConsole = {
        open: openDevMenu,
        teleportTo: devTeleportTo,
        teleportSelectedLocation: devTeleportToSelectedLocation,
        teleportHudCoords: devTeleportToHudCoords,
        spawnSelectedCommodity: devSpawnCustomCommodity,
        switchShipClass: devSwitchShipClass,
        grantPerk: devGrantPerk,
        clearCargo: devClearCargo,
        toggleGodMode: devToggleGodMode,
        getDiagnostics: getEngineDiagnostics,
        copyDiagnostics: devCopyDiagnosticsSnapshot,
        runIntegrityAudit: runIntegrityAudit,
        getAuditLog: () => _auditLog.slice(),
        _setItemFilter: _setItemFilter,
        _launchSelectedEvent: devLaunchSelectedEvent,
        _showIntegrityAudit: _renderIntegrityAuditPane,
        registerCommand: (cmdDef) => {
            if (!cmdDef || !cmdDef.id || !cmdDef.title || typeof cmdDef.run !== 'function') return false;
            const normalized = {
                tab: 'PLAYER',
                desc: '',
                color: 'var(--accent-color)',
                ...cmdDef
            };
            const idx = DEV_COMMANDS.findIndex(c => c.id === normalized.id);
            if (idx !== -1) DEV_COMMANDS[idx] = normalized;
            else DEV_COMMANDS.push(normalized);
            return true;
        },
        unregisterCommand: (id) => {
            const idx = DEV_COMMANDS.findIndex(c => c.id === id);
            if (idx === -1) return false;
            DEV_COMMANDS.splice(idx, 1);
            return true;
        },
        registerTab: (tabDef) => {
            // tabDef: { id: 'CUSTOM', render: () => '<div>...</div>' }
            if (!tabDef || !tabDef.id || typeof tabDef.render !== 'function') return false;
            const idx = _customTabs.findIndex(t => t.id === tabDef.id);
            if (idx !== -1) _customTabs[idx] = tabDef;
            else _customTabs.push(tabDef);
            return true;
        }
    };
})();

// --- END OF FILE dev_console.js ---
