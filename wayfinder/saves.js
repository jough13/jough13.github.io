// ==========================================
// === SAVE SYSTEM & AUTO-LOGIN LOGIC ===
// ==========================================

let currentCampaignId = null;

// --- START GAME (Starts Autosave Timer) ---
function startGame(seedString) {
     playerName = document.getElementById('playerNameInput').value || "Captain";

     // Generate a unique ID for this specific character/playthrough
     currentCampaignId = "cmp_" + Date.now();

     if (seedString && !isNaN(parseInt(seedString))) {
         WORLD_SEED = parseInt(seedString);
     } else if (seedString) {
         let hash = 0;
         for (let i = 0; i < seedString.length; i++) {
             const char = seedString.charCodeAt(i);
             hash = ((hash << 5) - hash) + char;
             hash |= 0;
         }
         WORLD_SEED = hash;
     } else {
         WORLD_SEED = Math.floor(Math.random() * 99999999);
     }

     const titleOverlay = document.getElementById('titleOverlay');
     titleOverlay.style.opacity = '0';
     setTimeout(() => { titleOverlay.style.display = 'none'; }, 500);

     currentGameState = GAME_STATES.GALACTIC_MAP;

    visitedSectors.add(`${currentSectorX},${currentSectorY}`);
    if (typeof handleInteraction === 'function') handleInteraction();

     logMessage(`World Seed: ${WORLD_SEED}`);
     logMessage('Welcome, Wayfinder! Use WASD to move.');

     // --- Start Autosave Timer ---
     if (autoSaveInterval) clearInterval(autoSaveInterval);
     autoSaveInterval = setInterval(autoSaveGame, AUTOSAVE_DELAY);
     autoSaveGame(); // Initial save so "Continue" works immediately
 }

// --- SAVE FUNCTIONS ---

// 1. Manual Save
function saveGame() {
    performSave('MANUAL');
    logMessage("Game Saved Manually.");
    showToast("GAME PROGRESS SAVED", "success");
}

// 2. Auto Save
function autoSaveGame() {
    if (currentGameState === GAME_STATES.TITLE_SCREEN || playerHull <= 0) return;
    performSave('AUTO');
    console.log("Autosave complete.");
}

// 3. Shared Save Logic (Multi-Profile Support)
function performSave(saveType) {
    if (typeof performGarbageCollection === 'function') performGarbageCollection();
    if (!currentCampaignId) currentCampaignId = "cmp_" + Date.now();
    const safeSaveType = (saveType === 'MANUAL') ? 'MANUAL' : 'AUTO';

    // BUG FIX: Extract dynamically generated components and commodities (IDs end with _numbers)
    let customComponents = {};
    if (typeof COMPONENTS_DATABASE !== 'undefined') {
        Object.keys(COMPONENTS_DATABASE).forEach(k => {
            if (k.match(/_\d+$/)) customComponents[k] = COMPONENTS_DATABASE[k];
        });
    }
    let customCommodities = {};
    if (typeof COMMODITIES !== 'undefined') {
        Object.keys(COMMODITIES).forEach(k => {
            if (k.match(/_\d+$/)) customCommodities[k] = COMMODITIES[k];
        });
    }

    const saveFile = {
        version: GAME_VERSION,
        realTimestamp: Date.now(),
        campaignId: currentCampaignId, 
        saveType: safeSaveType,
        
        coreState: GameState,
        
        // Metadata / Collections
        playerName, playerPfp, playerLevel, currentSectorName, playerCrew,
        playerFactionStanding,
        playerPerks: Array.from(playerPerks),
        concordEscortJumps: window.concordEscortJumps || 0, 
        playerHasColonyCharter: typeof playerHasColonyCharter !== 'undefined' ? playerHasColonyCharter : false,
        playerColonies: typeof playerColonies !== 'undefined' ? playerColonies : {},
        playerActiveMission, playerActiveBounty, currentStationBounties, activeMarketTrend, 
        mystery_wayfinder_progress, mystery_wayfinder_finalLocation,
        mystery_first_nexus_location, mystery_nexus_activated, xerxesPuzzleLevel, xerxesVaultCleared,
        worldStateDeltas: worldStateDeltas || {},
        activeProbes: window.activeProbes || [],
        
        // Inject missing progression flags and procedural databases
        defeatedLegendaries: window.defeatedLegendaries || [],
        hasEclipseMerc: window.hasEclipseMerc || false,
        isAwaitingRescue: typeof isAwaitingRescue !== 'undefined' ? isAwaitingRescue : false,
        rescueTargetStation: typeof rescueTargetStation !== 'undefined' ? rescueTargetStation : null,
        rescueFeePaid: typeof rescueFeePaid !== 'undefined' ? rescueFeePaid : 0,
        freebieUsed: typeof freebieUsed !== 'undefined' ? freebieUsed : false,
        
        // 👇 BUG FIX: Save Trade and Mission session globals!
        playerCargoCostBasis: window.playerCargoCostBasis || {},
        MISSIONS_DATABASE: typeof MISSIONS_DATABASE !== 'undefined' ? MISSIONS_DATABASE : {},
        _stationMissionLastRefresh: window._stationMissionLastRefresh || {},
        
        customComponents: customComponents,
        customCommodities: customCommodities,
        
        // Sets
        visitedSectors: Array.from(visitedSectors),
        scannedObjectTypes: Array.from(scannedObjectTypes),
        discoveredLocations: Array.from(discoveredLocations),
        playerCompletedMissions: Array.from(playerCompletedMissions),
        discoveredLoreEntries: Array.from(discoveredLoreEntries)
    };

    try {
        const slotPrefix = safeSaveType === 'MANUAL' ? 'wayfinder_manual_' : 'wayfinder_auto_';
        localStorage.setItem(slotPrefix + currentCampaignId, JSON.stringify(saveFile));
    } catch (error) {
        // Did we hit the 5MB browser limit?
        if (error.name === 'QuotaExceededError' || error.message.toLowerCase().includes('quota')) {
            console.warn("Storage quota exceeded! Forcing aggressive garbage collection...");
            logMessage("<span style='color:var(--warning)'>WARNING: Memory banks full. Purging old navigational data to save game...</span>");
            
            // Force aggressive purge of non-critical tiles
            const keys = Object.keys(worldStateDeltas);
            
            // Sort by oldest interaction time so we delete the oldest memories first
            keys.sort((a, b) => (worldStateDeltas[a].lastInteraction || 0) - (worldStateDeltas[b].lastInteraction || 0));
            
            let purged = 0;
            for(let i = 0; i < keys.length; i++) {
                const key = keys[i];
                const delta = worldStateDeltas[key];
                
                if (key === 'CRAFTING_BONUSES' || delta.activated || delta.isUnique || delta.hasColony || delta.isDiscoveredWormhole || delta.isPlayerOwned || delta.cleared) continue;
                
                delete worldStateDeltas[key];
                purged++;
                
                // Delete up to 50% of stored tiles to free up massive space
                if (purged > keys.length / 2) break; 
            }
            
            try { 
                // Try saving one more time with the slimmed-down data
                saveFile.worldStateDeltas = worldStateDeltas;
                localStorage.setItem(slotPrefix + currentCampaignId, JSON.stringify(saveFile));
                logMessage("<span style='color:var(--success)'>Emergency purge successful. Game saved.</span>");
            } catch (e) {
                console.warn("Emergency save failed:", e);
                logMessage("<span style='color:var(--danger)'>CRITICAL ERROR: Save failed. Storage completely full.</span>");
            }
        } else {
            console.warn("Save failed:", error);
            logMessage("<span style='color:var(--danger)'>Save Failed: Unknown Error</span>");
        }
    }
}

// --- GAME OVER LOGIC ---

function _clearActiveModalsAndEncounters() {
    window.activeHostileEncounter = false;
    currentEncounterContext = null;
    anomalyContext = null;
    boardingContext = null;
    if (typeof raidContext !== 'undefined') raidContext = null;
    if (typeof pendingExtortionEnemy !== 'undefined') pendingExtortionEnemy = null;

    if (typeof closeGenericModal === 'function') closeGenericModal();
    if (typeof closeStationView === 'function') closeStationView();
    if (typeof closeXerxesView === 'function') closeXerxesView();

    const confirmOverlay = document.getElementById('confirmationOverlay');
    if (confirmOverlay) confirmOverlay.style.display = 'none';
}

function triggerGameOver(reason) {
    if (currentGameState === GAME_STATES.GAME_OVER) return;

    // 1. Force-close any locked encounter/modal overlays before showing Game Over
    _clearActiveModalsAndEncounters();

    // 2. Calculate exact 25% clone penalty (matching respawnPlayer)
    const safeCredits = Math.max(0, Math.floor(typeof playerCredits !== 'undefined' ? playerCredits : 0));
    const creditPenalty = safeCredits - Math.floor(safeCredits * 0.75);

    // 3. Stop the game loop / interaction
    changeGameState(GAME_STATES.GAME_OVER);
    
    // 4. Update UI
    document.getElementById('deathReason').innerHTML = `Cause of Death: <span style="color:#ff5555">${_scriptEscapeHtml(reason || "Unknown")}</span>`;
    document.getElementById('deathLevel').textContent = playerLevel;
    document.getElementById('deathCreditPenalty').textContent = `-${typeof formatNumber === 'function' ? formatNumber(creditPenalty) : creditPenalty}c`;
    
    // 5. Show Screen
    document.getElementById('gameOverOverlay').style.display = 'flex';
}

function respawnPlayer() {
    // 0. Guarantee no locked encounter or stale modal survives respawn
    _clearActiveModalsAndEncounters();

    // 1. Apply Penalty
    playerCredits = Math.floor(playerCredits * 0.75);
    playerXP = Math.max(0, playerXP - 100); 

    // 2. Reset Stats
    playerHull = typeof MAX_PLAYER_HULL !== 'undefined' ? MAX_PLAYER_HULL : 100;
    playerShields = typeof MAX_SHIELDS !== 'undefined' ? MAX_SHIELDS : 50;
    playerFuel = typeof MAX_FUEL !== 'undefined' ? MAX_FUEL : 220;

    playerAbilityCooldown = 0;
    
    // Purge stealth state so you don't instantly melt on respawn
    isSilentRunning = false;
    stealthHeat = 0;

    // 3. Move to Starbase Alpha (Safe Zone)
    // We use the coordinates defined in your locations.js
    playerX = MAP_WIDTH - 7;
    playerY = MAP_HEIGHT - 5;
    
    // --- RESET WORLD CACHE ---
    // This forces the map to stop looking at your death-site and load the Starbase area
    chunkManager.loadedChunks = {}; 
    chunkManager.lastChunkKey = null;
    chunkManager.lastChunkRef = null;

    currentSectorX = Math.floor(playerX / SECTOR_SIZE);
    currentSectorY = Math.floor(playerY / SECTOR_SIZE);
    currentSectorName = generateSectorName(currentSectorX, currentSectorY);

    // 4. Clear Enemies, Combat & Active Rescue State 
    activeEnemies = []; // Wipe the galaxy map clean of old pursuers
    if (typeof EntityManager !== 'undefined') EntityManager.clear(); // Wipe neutral traffic from the death site
    currentCombatContext = null; // Tell the game the fight is over!

    playerActiveBounty = null;
    isAwaitingRescue = false;
    rescueTargetStation = null;
    rescueFeePaid = 0;
    freebieUsed = false;

    currentStationRecruits = null;
    currentStationBounties = [];

    // 5. Reset UI and State
    document.getElementById('gameOverOverlay').style.display = 'none';
    
    // Ensure we switch back to the map state
    changeGameState(GAME_STATES.GALACTIC_MAP);
    
    logMessage(`<span style="color:#00FF00">CLONE ACTIVATED. Welcome back, Commander.</span>`);
    
    // Force immediate render and interaction check
    handleInteraction(); 
    render();
    
     autoSaveGame();

    // Stumble Protection: Prevent accidental movement for 500ms after transition
    lastInputTime = Date.now() + 500;
}

function quitToTitle() {
    location.reload(); // Simplest way to "Quit"
}

function addMilestone(message) {
    if (typeof currentGameDate === 'undefined') return;
    const dateStr = currentGameDate.toFixed(2);
    GameState.player.milestones.unshift(`[SD ${dateStr}] ${message}`); // Newest at top
    // Keep it from getting too massive in the save file
    if (GameState.player.milestones.length > 100) GameState.player.milestones.pop();
}

// --- LOAD LOGIC ---

function loadGame() {
    // Look for the current campaign's specific manual save first
    let savedString = localStorage.getItem('wayfinder_manual_' + currentCampaignId);

    // Legacy fallback just in case
    if (!savedString) savedString = localStorage.getItem('wayfinderSaveData');

    if (savedString) {
        loadGameData(savedString);
    } else {
        logMessage("No manual save found for this campaign.");
    }
}

// --- LOAD LOGIC ---

function loadGameData(jsonString) {
    if (!jsonString) return;

    try {
        const savedState = JSON.parse(jsonString);

        // Close any active modals/overlays from the current session before loading
        _clearActiveModalsAndEncounters();
        ['codexOverlay', 'levelUpOverlay', 'gameOverOverlay'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = 'none';
        });

        // Reset static hubs, cached star systems, & scrub procedural outposts from the previous session
        chunkManager.initializeStaticLocations();
        systemCache = {};

        // Purge current session memory before unpacking the save file!
        // This prevents entities and lore from the aborted session leaking into the loaded game.
        if (typeof activeEnemies !== 'undefined') activeEnemies = [];
        if (typeof EntityManager !== 'undefined') EntityManager.clear();
        if (typeof activePlayerDrones !== 'undefined') activePlayerDrones = [];
        if (typeof activeDistressCalls !== 'undefined') activeDistressCalls = [];
        if (typeof window.activeSkirmishes !== 'undefined') window.activeSkirmishes = [];

        // Reset stealth and heat
        isSilentRunning = false;
        stealthHeat = 0;

        // Lock all lore entries (the save file will re-unlock them below)
        if (typeof LORE_DATABASE !== 'undefined') {
            Object.keys(LORE_DATABASE).forEach(k => {
                if (LORE_DATABASE[k]) LORE_DATABASE[k].unlocked = false;
            });
        }

        currentCampaignId = savedState.campaignId || ("cmp_" + Date.now());

        if (savedState.version !== GAME_VERSION) {
            console.warn(`Version mismatch: ${savedState.version} vs ${GAME_VERSION}`);
        }

        // --- 1. CORE STATE RESTORATION (Defer playerCargo Proxy until metadata & lore are restored) ---
        let loadedCargoObj = {};
        if (savedState.coreState) {
            Object.assign(GameState.player, savedState.coreState.player);
            Object.assign(GameState.ship, savedState.coreState.ship);
            Object.assign(GameState.world, savedState.coreState.world);
            Object.assign(GameState.ui, savedState.coreState.ui);

            loadedCargoObj = GameState.ship.cargo || {};
        } else {
            if (savedState.playerShip) playerShip = savedState.playerShip;
            loadedCargoObj = savedState.playerCargo || {};

            playerX = savedState.playerX || 0;
            playerY = savedState.playerY || 0;
            playerFuel = savedState.playerFuel || 220;
            playerCredits = savedState.playerCredits || 1000;
            playerShields = savedState.playerShields || 50;
            playerHull = savedState.playerHull || 100;
            playerNotoriety = savedState.playerNotoriety || 0;
            playerLevel = savedState.playerLevel || 1;
            playerXP = savedState.playerXP || 0;
            lastNotorietyDecayTime = savedState.lastNotorietyDecayTime || savedState.currentGameDate || 2458.0;
            WORLD_SEED = savedState.WORLD_SEED;
            currentGameDate = savedState.currentGameDate || 2458.0;
        }

        // Guard legacy saves missing ship.forces
        if (!playerShip.forces) {
            playerShip.forces = { marines: 0, heavyMechs: 0, dropDropships: 0, maxTroops: 20 };
        }

        // Reset session-scoped timers so loading an earlier save never freezes tolls or notoriety decay
        window.lastTollTick = currentGameDate;
        if (!lastNotorietyDecayTime || currentGameDate < lastNotorietyDecayTime) {
            lastNotorietyDecayTime = currentGameDate;
        }

        // --- 2. METADATA, CUSTOM DATABASES & ARRAYS ---
        playerName = savedState.playerName || "Captain";
        playerPfp = savedState.playerPfp || "assets/pfp_01.png";
        playerCrew = savedState.playerCrew || [];
        playerFactionStanding = savedState.playerFactionStanding || {};
        playerPerks = new Set(savedState.playerPerks || []);
        window.concordEscortJumps = savedState.concordEscortJumps || 0;

        GameState.player.milestones = savedState.coreState?.player?.milestones || [];
        GameState.world.factionOffsets = savedState.coreState?.world?.factionOffsets || { ECLIPSE: -22, KTHARR: 22 };

        isAwaitingRescue = savedState.isAwaitingRescue || false;
        rescueTargetStation = savedState.rescueTargetStation || null;
        rescueFeePaid = savedState.rescueFeePaid || 0;
        freebieUsed = savedState.freebieUsed || false;

        window.defeatedLegendaries = savedState.defeatedLegendaries || [];
        window.hasEclipseMerc = savedState.hasEclipseMerc || false;

        window.playerCargoCostBasis = savedState.playerCargoCostBasis || {};
        window.MISSIONS_DATABASE = savedState.MISSIONS_DATABASE || {};
        window._stationMissionLastRefresh = savedState._stationMissionLastRefresh || {};

        if (savedState.customComponents && typeof COMPONENTS_DATABASE !== 'undefined') {
            Object.assign(COMPONENTS_DATABASE, savedState.customComponents);
        }
        if (savedState.customCommodities && typeof COMMODITIES !== 'undefined') {
            Object.assign(COMMODITIES, savedState.customCommodities);
        }

        xerxesPuzzleLevel = savedState.xerxesPuzzleLevel || 0;
        xerxesVaultCleared = Boolean(savedState.xerxesVaultCleared);
        mystery_wayfinder_progress = savedState.mystery_wayfinder_progress || 0;
        mystery_wayfinder_finalLocation = savedState.mystery_wayfinder_finalLocation || null;
        mystery_first_nexus_location = savedState.mystery_first_nexus_location || null;
        mystery_nexus_activated = savedState.mystery_nexus_activated || false;

        playerActiveMission = savedState.playerActiveMission || null;
        playerActiveBounty = savedState.playerActiveBounty || null;
        currentStationBounties = savedState.currentStationBounties || [];
        activeMarketTrend = savedState.activeMarketTrend || null;

        // --- 3. COLONIES ---
        playerHasColonyCharter = savedState.playerHasColonyCharter || false;
        playerColonies = savedState.playerColonies || {};

        if (savedState.playerColony && savedState.playerColony.established && Object.keys(playerColonies).length === 0) {
            const oldCol = savedState.playerColony;
            const safeName = oldCol.planetName ? oldCol.planetName.replace(/\s+/g, '') : 'Unknown';
            const oldId = `${oldCol.x}_${oldCol.y}_${safeName}`;
            oldCol.id = oldId;
            playerColonies[oldId] = oldCol;
        }

        // --- 4. MAPS, SETS & LORE (Restored BEFORE binding playerCargo Proxy) ---
        visitedSectors = new Set(savedState.visitedSectors || []);
        scannedObjectTypes = new Set(savedState.scannedObjectTypes || []);
        discoveredLocations = new Set(savedState.discoveredLocations || []);
        playerCompletedMissions = new Set(savedState.playerCompletedMissions || []);
        discoveredLoreEntries = new Set(savedState.discoveredLoreEntries || []);

        discoveredLoreEntries.forEach(loreId => {
            if (LORE_DATABASE[loreId]) {
                LORE_DATABASE[loreId].unlocked = true;
            }
        });

        worldStateDeltas = savedState.worldStateDeltas || {};

        // Now safely bind the cargo Proxy without falsely re-firing Charter/Engram unlock popups
        playerCargo = loadedCargoObj;

        // --- 5. ACTIVE PROBES ---
        window.activeProbes = savedState.activeProbes || [];
        if (typeof activeEnemies !== 'undefined') {
            window.activeProbes.forEach(probe => {
                activeEnemies = activeEnemies.filter(e => e.id !== probe.id);
                activeEnemies.push({
                    x: probe.x, y: probe.y, id: probe.id,
                    char: '📡', color: '#00FF00', name: "Active Probe", isProbe: true
                });
            });
        }

        // --- 6. RESET LOGIC & RECALCULATION ---
        chunkManager.loadedChunks = {};
        chunkManager.lastChunkKey = null;
        chunkManager.lastChunkRef = null;

        currentStationRecruits = null;

        currentSectorX = Math.floor(playerX / SECTOR_SIZE);
        currentSectorY = Math.floor(playerY / SECTOR_SIZE);
        currentSectorName = generateSectorName(currentSectorX, currentSectorY);

        applyPlayerShipStats();
        updateNotorietyTitle();
        updateCurrentCargoLoad();
        xpToNextLevel = calculateXpToNextLevel(playerLevel);

        // --- 7. RE-INJECT ACTIVE BOUNTY SHIP ---
        if (playerActiveBounty) {
            if (typeof spawnBountyEntityOnMap === 'function') {
                spawnBountyEntityOnMap(playerActiveBounty);
            } else if (typeof activeEnemies !== 'undefined') {
                const diff = playerActiveBounty.difficulty || 1;
                activeEnemies = activeEnemies.filter(e => e.id !== playerActiveBounty.id);
                activeEnemies.push({
                    id: playerActiveBounty.id,
                    x: playerActiveBounty.x,
                    y: playerActiveBounty.y,
                    name: playerActiveBounty.targetName,
                    shipClassKey: playerActiveBounty.shipClassKey || playerActiveBounty.shipClass || "STRIKER",
                    shipClass: playerActiveBounty.shipClassKey || playerActiveBounty.shipClass || "STRIKER",
                    faction: playerActiveBounty.faction || "ECLIPSE",
                    isBountyTarget: true,
                    level: diff,
                    hp: diff * 50,
                    maxHp: diff * 50,
                    shields: diff * 25,
                    maxShields: diff * 25,
                    char: 'V',
                    color: getThemeColor('--danger', '#FF5555')
                });
            }
        }

        // --- 8. FUEL RAT RELOAD PROTECTION ---
        if (isAwaitingRescue && rescueTargetStation) {
            if (typeof EntityManager !== 'undefined') {
                EntityManager.add({
                    x: playerX + 10,
                    y: playerY + 10,
                    name: "Fuel Rats Rescue Tug",
                    char: "R",
                    color: "#FFAA00",
                    state: "RESCUE",
                    isNPC: true,
                    isFuelRat: true,
                    hasSensorCone: true
                });
            }
            logMessage("<span style='color:var(--warning)'>Sensors picking up the Fuel Rat tug. They are almost here.</span>");
        }

        // --- 9. RESUME GAME ---

        // Clear ALL contexts to prevent soft-locks on auto-login
        currentTradeContext = null;
        currentCombatContext = null;
        currentOutfitContext = null;
        currentMissionContext = null;
        currentEncounterContext = null;
        currentShipyardContext = null;
        window.activeHostileEncounter = false;

        changeGameState(GAME_STATES.GALACTIC_MAP);
        handleInteraction();
        if (typeof renderMissionTracker === 'function') renderMissionTracker();
        render();

        // START AUTOSAVE TIMER
        if (typeof autoSaveInterval !== 'undefined' && autoSaveInterval) clearInterval(autoSaveInterval);
        window.autoSaveInterval = setInterval(autoSaveGame, typeof AUTOSAVE_DELAY !== 'undefined' ? AUTOSAVE_DELAY : 60000);

    } catch (error) {
        console.warn("Load failed:", error);
        logMessage("Error loading save file.");
    }
}

// --- INITIALIZATION & EVENT LISTENERS ---

document.addEventListener('DOMContentLoaded', () => {
    // 1. Initialize Managers
    chunkManager.initializeStaticLocations();

    // 2. Setup Canvas
    setupCanvas(); 

    // 3. Setup DOM
    initializeDOMElements();

    // 4. Apply Theme
    const savedTheme = localStorage.getItem('wayfinderTheme');
    if (savedTheme === 'light') {
        document.body.classList.add('light-mode');
        document.getElementById('themeButton').textContent = "Dark Mode";
    }

    cachedAccentColor = getThemeColor('--accent-color', '#00E0E0');

    // 5. Setup Auto-Login
    setupAutoLoginUI();

    // 6. Check Save State
    checkSaveStateAndRenderTitle();

    // --- 7. FIX: REVEAL THE GAME (ANTI-FLASH) ---
    // Small timeout ensures the browser has painted the styles before we fade in
    setTimeout(() => {
        document.body.classList.add('loaded');
    }, 50); 
});

// --- HELPER FUNCTIONS ---

// Updated function accepts 'forceMenu' to prevent auto-login after deleting a save
function checkSaveStateAndRenderTitle(forceMenu = false) {
    const autoLoginEnabled = localStorage.getItem('wayfinderAutoLogin') === 'true';

    // 1. Gather ALL saves from the browser
    let allSaves = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        // Includes legacy keys to seamlessly migrate your current game!
        if (key.startsWith('wayfinder_manual_') || key.startsWith('wayfinder_auto_') || key.startsWith('wayfinder_save_') || key === 'wayfinderSaveData' || key === 'wayfinderAutoSave') {
            try {
                const parsed = JSON.parse(localStorage.getItem(key));
                allSaves.push({ key: key, raw: localStorage.getItem(key), data: parsed });
            } catch(e) {}
        }
    }

    // 2. Sort by most recently played
    allSaves.sort((a, b) => (b.data.realTimestamp || 0) - (a.data.realTimestamp || 0));

    // Get Elements
    const titleOverlay = document.getElementById('titleOverlay');
    const newGameCont = document.getElementById('newGameContainer');
    const saveSelectCont = document.getElementById('saveSelectContainer');
    const bootEl = document.getElementById('systemBoot');

    // 3. AUTO-LOGIN (Loads the most recently played character)
    if (!forceMenu && autoLoginEnabled && allSaves.length > 0) {
        console.log("Auto-login enabled. Loading most recent commander...");
        try {
            initializeGame();
            loadGameData(allSaves[0].raw); 
            if (titleOverlay) {
                titleOverlay.style.display = 'none';
                titleOverlay.style.opacity = '0';
            }
            return; 
        } catch (e) {
            console.warn("Auto-login failed. Disabling.", e);
            localStorage.setItem('wayfinderAutoLogin', 'false');
        }
    }

    const loadingDelay = forceMenu ? 2000 : 3000;

    setTimeout(() => {
        if (bootEl) bootEl.style.display = 'none';

        if (allSaves.length > 0) {
            if (newGameCont) newGameCont.style.display = 'none';
            if (saveSelectCont) {
                saveSelectCont.style.display = 'block';
                renderSaveSlots(allSaves);
            }
        } else {
            if (saveSelectCont) saveSelectCont.style.display = 'none';
            if (typeof playIntroVideo === 'function') playIntroVideo(); 
        }
    }, loadingDelay);
}

function deleteSave(key) {
    showConfirmationModal(
        "WARNING: Protocol 77-Alpha. Deleting this save file is permanent and cannot be undone. Proceed?",
        () => {
            // This code only runs if they click "CONFIRM DELETION"
            localStorage.removeItem(key);
            logMessage("Save file purge complete.");
            checkSaveStateAndRenderTitle(true);
        }
    );
}

function renderSaveSlots(savesArray) {
    const list = document.getElementById('saveList');
    list.innerHTML = '';

    savesArray.forEach(saveObj => {
        const data = saveObj.data;
        const type = data.saveType || 'AUTO';
        
        const card = document.createElement('div');
        card.className = 'save-slot-card';
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'save-card-content';
        
        const typeLabel = type === 'AUTO' ? '<span class="save-type-badge auto-badge">AUTOSAVE</span>' : '<span class="save-type-badge">MANUAL</span>';
        const dateStr = new Date(data.realTimestamp || Date.now()).toLocaleDateString() + " " + new Date(data.realTimestamp || Date.now()).toLocaleTimeString();
        const pfpSrc = data.playerPfp || 'assets/pfp_01.png';

        contentDiv.innerHTML = `
            <img src="${pfpSrc}" class="save-pfp-icon" alt="Cmdr">
            <div class="save-info">
                <div class="save-name">${data.playerName} ${typeLabel}</div>
                <div class="save-meta">Lvl ${data.playerLevel} | ${data.currentSectorName || 'Deep Space'}</div>
                <div class="save-meta">${dateStr}</div>
            </div>
        `;
        
        contentDiv.onclick = () => {
            // 👇 BUG FIX: Explicitly apply the player's preference on user interaction!
            if (typeof soundManager !== 'undefined') {
                const savedPref = localStorage.getItem('wayfinder_audio_pref');
                const wantsAudio = savedPref === null ? true : (savedPref === 'true');
                soundManager.setMuteState(wantsAudio);
            }
            
            initializeGame();
            loadGameData(saveObj.raw);
            if (typeof hideTitleScreen === 'function') hideTitleScreen();
        };

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'save-delete-btn';
        deleteBtn.innerHTML = '&times;'; 
        deleteBtn.title = "Delete Save";
        
        deleteBtn.onclick = (e) => {
            e.stopPropagation(); 
            if (typeof deleteSave === 'function') deleteSave(saveObj.key);
        };

        card.appendChild(contentDiv);
        card.appendChild(deleteBtn);
        list.appendChild(card);
    });
}

function setupAutoLoginUI() {
    const checkbox = document.getElementById('autoLoginCheck');
    if (checkbox) {
        checkbox.checked = localStorage.getItem('wayfinderAutoLogin') === 'true';
        checkbox.addEventListener('change', (e) => {
            localStorage.setItem('wayfinderAutoLogin', e.target.checked);
        });
    }

    // UI Buttons
    document.getElementById('showNewGameBtn').addEventListener('click', () => {
        document.getElementById('saveSelectContainer').style.display = 'none';
        document.getElementById('newGameContainer').style.display = 'block';
        document.getElementById('backToSavesBtn').style.display = 'inline-block';
    });

    document.getElementById('backToSavesBtn').addEventListener('click', () => {
        document.getElementById('newGameContainer').style.display = 'none';
        document.getElementById('saveSelectContainer').style.display = 'block';
    });
    
    // Main Menu Button (In System Menu)
    const mainMenuBtn = document.getElementById('mainMenuButton');
    if (mainMenuBtn) {
        mainMenuBtn.addEventListener('click', () => {
            location.reload(); // Simplest way to return to title logic
        });
    }
}

// --- CUSTOM CONFIRMATION MODAL LOGIC ---
function showConfirmationModal(message, onConfirm) {
    const overlay = document.getElementById('confirmationOverlay');
    const msgEl = document.getElementById('confirmMessage');
    const yesBtn = document.getElementById('confirmYesBtn');
    const noBtn = document.getElementById('confirmNoBtn');

    // Set the text
    msgEl.textContent = message;
    
    // Show the modal
    overlay.style.display = 'flex';

    // Define Button Actions
    // Note: We overwrite .onclick to ensure we don't stack multiple listeners
    yesBtn.onclick = () => {
        onConfirm(); // Run the delete logic
        overlay.style.display = 'none'; // Close modal
    };

    noBtn.onclick = () => {
        overlay.style.display = 'none'; // Just close
    };
}

function hideTitleScreen() {
    const titleOverlay = document.getElementById('titleOverlay');
    titleOverlay.style.opacity = '0';
    setTimeout(() => {
        titleOverlay.style.display = 'none';
    }, 500);
}

// --- UNIVERSAL OVERLAY CLOSER ---
['tradeOverlay', 'cargoOverlay', 'codexOverlay', 'levelUpOverlay', 'genericModalOverlay', 'stationOverlay'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
        el.addEventListener('click', (e) => {
            // Only close if clicking the dark background itself
            if (e.target === el) {
                if (id === 'tradeOverlay' || id === 'genericModalOverlay') closeGenericModal();
                else if (id === 'cargoOverlay') closeCargoModal();
                else if (id === 'codexOverlay') toggleCodex(false);
                else if (id === 'stationOverlay') closeStationView();
                // levelUpOverlay intentionally excluded; player MUST pick a perk!
            }
        });
    }
});
