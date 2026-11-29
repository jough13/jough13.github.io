// --- START OF FILE dev_console.js ---

// ==========================================
// --- DEVELOPER DEBUG CONSOLE (V2) ---
// --- OBSIDIAN DIRECTORATE OMEGA OVERRIDE ---
// ==========================================

(function initDevConsoleModule() {
    let activeDevTab = 'PLAYER';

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

        // --- WORLD TAB ---
        {
            id: "SPAWN_VAULT",
            tab: "WORLD",
            title: "🏛️ Launch Precursor Vault",
            desc: "Triggers the 3-room Vault puzzle minigame (does not flag Xerxes Core as cleared).",
            color: "#9933FF",
            run: () => {
                if (typeof enterPrecursorVault === 'function') enterPrecursorVault(false);
            }
        },
        {
            id: "TRIGGER_ENCOUNTER",
            tab: "WORLD",
            title: "📡 Trigger Deep-Space Encounter",
            desc: "Fires a random deep-space sensor contact event immediately.",
            color: "var(--accent-color)",
            run: () => {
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
        _devRefreshUI("DEV: Colony Supplies Spawned", "success", "buy");
    }

    function devGivePrecursorKit() {
        if (typeof playerCargo === 'undefined') return;
        playerCargo["PRECURSOR_STAR_MAP_FRAGMENT"] = (playerCargo["PRECURSOR_STAR_MAP_FRAGMENT"] || 0) + 3;
        playerCargo["PRECURSOR_NAV_CORE"] = (playerCargo["PRECURSOR_NAV_CORE"] || 0) + 1;
        playerCargo["ENCRYPTED_ENGRAM"] = (playerCargo["ENCRYPTED_ENGRAM"] || 0) + 2;
        playerCargo["PRECURSOR_CIPHER"] = (playerCargo["PRECURSOR_CIPHER"] || 0) + 2;
        playerCargo["VOID_CRYSTALS"] = (playerCargo["VOID_CRYSTALS"] || 0) + 2;
        _devRefreshUI("DEV: Precursor Relic Kit Spawned", "success", "ability");
    }

    function devGiveTacticalKit() {
        if (typeof playerCargo === 'undefined') return;
        playerCargo["NANO_REPAIR_KIT"] = (playerCargo["NANO_REPAIR_KIT"] || 0) + 3;
        playerCargo["MINING_DRONE_MK2"] = (playerCargo["MINING_DRONE_MK2"] || 0) + 2;
        playerCargo["COMBAT_DRONE_MK1"] = (playerCargo["COMBAT_DRONE_MK1"] || 0) + 2;
        playerCargo["SUBSPACE_BEACON"] = (playerCargo["SUBSPACE_BEACON"] || 0) + 2;
        playerCargo["OVERCLOCK_CELL"] = (playerCargo["OVERCLOCK_CELL"] || 0) + 2;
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
        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:#DDA0DD">[ OMEGA TERMINAL ]</span> Synthesized custom module: <b>${_devEscapeHtml(mod.name)}</b> (${mod.slot.toUpperCase()}).`);
        }
        _devRefreshUI(`DEV: Spawned ${mod.name}`, "success", "ability");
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
        _devRefreshUI(`DEV: +${qty}x ${name}`, "success", "buy");
    }

    function devMaxStats() {
        playerHull = typeof MAX_PLAYER_HULL !== 'undefined' ? MAX_PLAYER_HULL : 100;
        playerShields = typeof MAX_SHIELDS !== 'undefined' ? MAX_SHIELDS : 50;
        playerFuel = typeof MAX_FUEL !== 'undefined' ? MAX_FUEL : 220;

        if (typeof stealthHeat !== 'undefined') stealthHeat = 0;

        // Refill ammo for currently equipped weapon if ammo-based
        if (typeof playerShip !== 'undefined' && playerShip.components && typeof COMPONENTS_DATABASE !== 'undefined') {
            const wepId = playerShip.components.weapon;
            const wepDef = wepId ? COMPONENTS_DATABASE[wepId] : null;
            if (wepDef && wepDef.stats && wepDef.stats.maxAmmo) {
                if (!playerShip.ammo) playerShip.ammo = {};
                playerShip.ammo[wepId] = wepDef.stats.maxAmmo;
            }
        }

        _devRefreshUI("DEV: Vitals, Ammo & Heat Restored", "success", "ability");
    }

    function devLevelUp() {
        // Trigger native level-up flow cleanly without corrupting playerLevel directly
        if (typeof xpToNextLevel !== 'undefined' && xpToNextLevel > 0) {
            playerXP += xpToNextLevel;
        } else {
            playerXP += 5000;
        }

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
        _devRefreshUI(`DEV: Decrypted ${count} Codex Entries`, "success", "ability");
    }

    function devAdvanceClock(stardates = 10.0) {
        const steps = Math.max(1, Math.round(stardates));
        for (let i = 0; i < steps; i++) {
            if (typeof processGameTick === 'function') {
                const interrupted = processGameTick(1.0, false);
                if (interrupted) break;
            } else if (typeof advanceGameTime === 'function') {
                advanceGameTime(1.0);
            } else if (typeof currentGameDate !== 'undefined') {
                currentGameDate += 1.0;
            }
        }
        _devRefreshUI(`DEV: Advanced +${steps}.0 Stardates`, "info", "click");
        if (activeDevTab === 'TELEMETRY') openDevMenu('TELEMETRY');
    }

    function devRunCleanup() {
        if (typeof performGarbageCollection === 'function') performGarbageCollection();
        if (typeof chunkManager !== 'undefined' && typeof playerX !== 'undefined' && typeof playerY !== 'undefined') {
            const pCX = Math.floor(playerX / chunkManager.CHUNK_SIZE);
            const pCY = Math.floor(playerY / chunkManager.CHUNK_SIZE);
            chunkManager.pruneChunks(pCX, pCY);
        }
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
        if (!sel || !sel.value || typeof LOCATIONS_DATA === 'undefined') return;
        const loc = LOCATIONS_DATA[sel.value];
        if (!loc || !loc.coords) return;
        devTeleportTo(loc.coords.x, loc.coords.y, loc.name || sel.value);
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
        // Invert HUD Y back to internal world Y
        devTeleportTo(hudX, -hudY, "Custom Vector");
    }

    // ==========================================
    // --- ENGINE TELEMETRY SNAPSHOT ---
    // ==========================================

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
            saveSlots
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

    // ==========================================
    // --- UI RENDERER ---
    // ==========================================

    function _renderRightPaneForTab(tab) {
        if (tab === 'SPAWN') {
            const keys = typeof COMMODITIES !== 'undefined'
                ? Object.keys(COMMODITIES).filter(k => COMMODITIES[k] && COMMODITIES[k].name).sort((a, b) => COMMODITIES[a].name.localeCompare(COMMODITIES[b].name))
                : [];
            const optionsHtml = keys.map(k => `<option value="${_devEscapeHtml(k)}">${_devEscapeHtml(COMMODITIES[k].name)} (${COMMODITIES[k].basePrice || 0}c)</option>`).join('');

            return `
                <div style="padding: 16px;">
                    <div style="font-size:10px; color:var(--accent-color); letter-spacing:2px; margin-bottom:8px; font-weight:bold;">CUSTOM CARGO FABRICATOR</div>
                    <p style="font-size:12px; color:var(--item-desc-color); line-height:1.5; margin-top:0;">
                        Inject any registered commodity, artifact, or module directly into your ship's hold. Bypasses cargo capacity checks for QA testing.
                    </p>
                    <div class="trade-math-area" style="text-align:left;">
                        <label style="font-size:10px; color:#888; display:block; margin-bottom:4px;">ITEM MANIFEST (${keys.length} REGISTERED)</label>
                        <select id="devItemSelect" style="width:100%; padding:8px; background:#000; color:var(--accent-color); border:1px solid var(--border-color); margin-bottom:10px; font-size:12px;">
                            ${optionsHtml}
                        </select>
                        <div style="display:flex; gap:8px; align-items:center;">
                            <input type="number" id="devItemQty" value="5" min="1" max="999" style="width:80px; padding:8px; background:#000; color:#FFF; border:1px solid var(--border-color); text-align:center; font-size:13px;">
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
            const locOptions = locKeys.map(k => {
                const loc = LOCATIONS_DATA[k];
                return `<option value="${_devEscapeHtml(k)}">${_devEscapeHtml(loc.name || k)} [${loc.coords.x}, ${-loc.coords.y}]</option>`;
            }).join('');

            const curHudX = typeof playerX !== 'undefined' ? playerX : 0;
            const curHudY = typeof playerY !== 'undefined' ? -playerY : 0;

            return `
                <div style="padding: 16px;">
                    <div style="font-size:10px; color:#DDA0DD; letter-spacing:2px; margin-bottom:8px; font-weight:bold;">OMEGA FOLD-DRIVE TELEPORTER</div>
                    <p style="font-size:12px; color:var(--item-desc-color); line-height:1.5; margin-top:0;">
                        Jump directly to any static port, deep-space landmark, or HUD coordinate pair without spending fuel.
                    </p>
                    <div class="trade-math-area" style="text-align:left; margin-bottom:12px;">
                        <label style="font-size:10px; color:#888; display:block; margin-bottom:4px;">STATIC PORTS &amp; LANDMARKS (${locKeys.length})</label>
                        <select id="devLocationSelect" style="width:100%; padding:8px; background:#000; color:var(--accent-color); border:1px solid var(--border-color); margin-bottom:8px; font-size:12px;">
                            ${locOptions}
                        </select>
                        <button class="action-button" style="margin:0; padding:8px; font-size:11px; border-color:#9933FF; color:#DDA0DD;" onclick="DevConsole.teleportSelectedLocation()">WARP TO LOCATION</button>
                    </div>

                    <div class="trade-math-area" style="text-align:left;">
                        <label style="font-size:10px; color:#888; display:block; margin-bottom:6px;">CUSTOM HUD COORDINATES [X, Y]</label>
                        <div style="display:flex; gap:8px; align-items:center;">
                            <input type="number" id="devCoordX" value="${curHudX}" placeholder="X" style="flex:1; padding:8px; background:#000; color:#FFF; border:1px solid var(--border-color); text-align:center; font-size:12px;">
                            <input type="number" id="devCoordY" value="${curHudY}" placeholder="Y" style="flex:1; padding:8px; background:#000; color:#FFF; border:1px solid var(--border-color); text-align:center; font-size:12px;">
                            <button class="action-button" style="width:auto; margin:0; padding:8px 12px; font-size:11px; border-color:var(--accent-color); color:var(--accent-color);" onclick="DevConsole.teleportHudCoords()">JUMP</button>
                        </div>
                    </div>
                </div>
            `;
        }

        if (tab === 'TELEMETRY') {
            const d = getEngineDiagnostics();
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
                        <div class="trade-stat-row"><span>ECS Entities (NPC/Comet/USS):</span> <span style="color:var(--text-color);">${d.ecs.total} (${d.ecs.npcs}/${d.ecs.comets}/${d.ecs.uss})</span></div>
                        <div class="trade-stat-row"><span>Probes / Drones / Colonies:</span> <span style="color:var(--text-color);">${d.activeProbes} / ${d.activeDrones} / ${d.coloniesCount}</span></div>
                        <div class="trade-stat-row" style="margin-top:6px; border-top:1px dashed #333; padding-top:6px;">
                            <span>LocalStorage Archive:</span>
                            <span style="color:var(--warning); font-weight:bold;">${d.storageKB} KB (${d.saveSlots} slots)</span>
                        </div>
                    </div>
                    <button class="action-button" style="margin-top:10px; padding:8px; font-size:11px; border-color:var(--accent-color); color:var(--accent-color);" onclick="DevConsole.copyDiagnostics()">📋 COPY SNAPSHOT (JSON)</button>
                </div>
            `;
        }

        // Default PLAYER tab lore & advisory panel
        return `
            <div style="padding: 26px 18px; text-align: center;">
                <div style="font-size: 46px; margin-bottom: 10px; filter: drop-shadow(0 0 12px var(--danger));">⚠️</div>
                <div style="font-size: 10px; color: var(--danger); letter-spacing: 2px; margin-bottom: 4px;">OBSIDIAN DIRECTORATE // ROOT BACKDOOR</div>
                <h3 style="color:var(--danger); margin: 0 0 12px 0;">OMEGA OVERRIDE ACTIVE</h3>
                <p style="color:var(--item-desc-color); font-size:12px; line-height:1.6; text-align:left; background:rgba(0,0,0,0.35); padding:12px; border-left:2px solid var(--danger); font-style:italic;">
                    "Directive 00-Omega: Unlogged maintenance interface embedded inside Concord nav-cores prior to the 2384 Charter. Use with caution—unrestricted fabrication bypasses hold mass limits and economic balance."
                </p>
                <div style="font-size:11px; color:var(--item-desc-color); margin-top:14px;">
                    Switch tabs on the left to spawn items, warp across the galaxy, or inspect live engine memory.
                </div>
            </div>
        `;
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
        const tabs = ['PLAYER', 'SPAWN', 'WORLD', 'TELEMETRY'];

        const tabBarHtml = `
            <div style="display:flex; border-bottom:1px solid var(--border-color); position:sticky; top:0; background:var(--panel-bg); z-index:5;">
                ${tabs.map(t => {
                    const active = activeDevTab === t;
                    return `<div onclick="openDevMenu('${t}')" style="flex:1; text-align:center; padding:10px 4px; cursor:pointer; font-size:10px; font-weight:bold; letter-spacing:1px; font-family:var(--title-font); border-bottom:2px solid ${active ? 'var(--accent-color)' : 'transparent'}; color:${active ? 'var(--accent-color)' : 'var(--item-desc-color)'}; background:${active ? 'rgba(0,224,224,0.08)' : 'transparent'};">${t}</div>`;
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
                <div class="generic-list-item" onclick="DevConsole.copyDiagnostics()" style="cursor:pointer; border-left:3px solid var(--success);">
                    <strong style="color:var(--success);">📋 Copy JSON Snapshot</strong>
                    <div style="font-size:11px; color:var(--item-desc-color); margin-top:4px;">Copies full engine state diagnostics to clipboard.</div>
                </div>
            `;
        } else {
            const frag = document.createDocumentFragment();
            tabCommands.forEach(cmd => {
                const descText = typeof cmd.desc === 'function' ? cmd.desc() : cmd.desc;
                const accent = (isLight && cmd.color === '#CC66FF') ? '#8800AA' : (cmd.color || 'var(--accent-color)');

                const row = document.createElement('div');
                row.className = 'generic-list-item';
                row.style.cssText = `cursor: pointer; border-left: 3px solid ${accent};`;
                row.innerHTML = `
                    <strong style="color:${accent};">${_devEscapeHtml(cmd.title)}</strong>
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
        getDiagnostics: getEngineDiagnostics,
        copyDiagnostics: devCopyDiagnosticsSnapshot,
        registerCommand: (cmdDef) => {
            // cmdDef: { id, tab: 'PLAYER'|'SPAWN'|'WORLD'|'TELEMETRY', title, desc, color, run: () => {} }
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
        }
    };
})();

// --- END OF FILE dev_console.js ---
