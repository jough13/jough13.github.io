// --- START OF FILE script.js ---

// Globals

let pendingExplicitUpdates = {};
let isSaveQueued = false;
let activeChatRef = null;        // Memory Leak Protection: Track the specific query ref
let unsubscribeTimeListener = null;
let onlinePlayersListener = null;

// Groups map coordinates into 50x50 chunk sectors for efficient Firestore Subcollections
function getSectorId(coordString) {
    try {
        if (coordString.includes(':')) {
            // It's an instanced dungeon/castle (e.g. cave_10_20:5,5)
            const parts = coordString.split(':');
            return `sec_instanced_${parts[0]}`;
        } else {
            // It's an overworld coordinate (e.g. 15,-5)
            const parts = coordString.split(',');
            const sx = Math.floor(parseInt(parts[0], 10) / 50);
            const sy = Math.floor(parseInt(parts[1], 10) / 50);
            return `sec_overworld_${sx}_${sy}`;
        }
    } catch (e) {
        return 'sec_misc';
    }
}

// Helper to identify Firestore FieldValue sentinels (e.g. FieldValue.delete())
function _isFirestoreSentinel(val) {
    if (!val || typeof val !== 'object') return false;
    if (typeof firebase !== 'undefined' && firebase.firestore && val instanceof firebase.firestore.FieldValue) return true;
    return Boolean(val._methodName || val.__isOfflineDeleteToken);
}

// --- Anti-Cheat Tracking (Secured Closure) ---
window.AntiCheat = (function() {
    let legitimateGoldDelta = 0;
    let legitimateXpDelta = 0;
    let lastValidatedState = null;

    // Burst Limiters to prevent console injection loops
    let goldTransactionsThisTick = 0;
    let xpTransactionsThisTick = 0;
    let lastTickTime = Date.now();

    const MAX_GOLD_PER_TICK = 25000;
    const MAX_XP_PER_TICK = 30000;

    return {
        trackGold: function(amount) {
            const now = Date.now();
            if (now - lastTickTime > 1000) {
                goldTransactionsThisTick = 0;
                xpTransactionsThisTick = 0;
                lastTickTime = now;
            }

            goldTransactionsThisTick++;
            if (goldTransactionsThisTick > 25) {
                console.warn("[AKASHIC ENGINE] Rate limit exceeded for gold generation.");
                return false;
            }
            if (amount > 20000) {
                console.warn("[AKASHIC ENGINE] Suspiciously large gold transaction blocked.");
                return false;
            }

            legitimateGoldDelta += amount;
            return true;
        },

        trackXp: function(amount) {
            const now = Date.now();
            if (now - lastTickTime > 1000) {
                goldTransactionsThisTick = 0;
                xpTransactionsThisTick = 0;
                lastTickTime = now;
            }

            xpTransactionsThisTick++;
            if (xpTransactionsThisTick > 25 || amount > 20000) return false;

            legitimateXpDelta += amount;
            return true;
        },

        getDeltas: () => ({ gold: legitimateGoldDelta, xp: legitimateXpDelta }),
        resetDeltas: () => { legitimateGoldDelta = 0; legitimateXpDelta = 0; },
        setLastState: (state) => { lastValidatedState = JSON.parse(JSON.stringify(state)); },

        validate: function(currentState, currentUser) {
            if (!lastValidatedState) return true; // First load is always trusted

            const ADMIN_EMAILS = [
                "your.email@gmail.com", // <-- CHANGE TO YOUR EMAIL
                "admin@cavesandcastles.com"
            ];

            if (currentUser && ADMIN_EMAILS.includes(currentUser.email)) return true;

            const goldDiff = (currentState.coins || 0) - (lastValidatedState.coins || 0) - legitimateGoldDelta;
            const xpDiff = (currentState.xp || 0) - (lastValidatedState.xp || 0) - legitimateXpDelta;
            const levelDiff = (currentState.level || 1) - (lastValidatedState.level || 1);

            if (goldDiff > MAX_GOLD_PER_TICK || xpDiff > MAX_XP_PER_TICK || levelDiff > 5) {
                console.error(`🚨 ANTI-CHEAT TRIGGERED: Impossible stat jump detected. Gold diff: ${goldDiff}, XP diff: ${xpDiff}`);
                return false;
            }
            if (currentState.health < 0 || currentState.coins < 0) {
                console.error(`🚨 ANTI-CHEAT TRIGGERED: Negative value injection detected.`);
                return false;
            }
            if (currentState.health > currentState.maxHealth + 10) {
                console.error(`🚨 ANTI-CHEAT TRIGGERED: Health exceeds maximum bounds.`);
                return false;
            }
            return true;
        }
    };
})();

// Lock the tracking functions so devtools can't overwrite them
Object.defineProperty(window, 'trackLegitimateGold', {
    value: window.AntiCheat.trackGold,
    writable: false, configurable: false, enumerable: false
});
Object.defineProperty(window, 'trackLegitimateXp', {
    value: window.AntiCheat.trackXp,
    writable: false, configurable: false, enumerable: false
});

/**
 * Queues a Firestore update. If another update comes in before the timer fires,
 * it extends the queue. State is scraped LIVE when the timer fires to prevent data staleness.
 */
function triggerDebouncedSave(updates = {}) {
    // Only retain explicit sentinel overrides (like FieldValue.delete()) or non-player keys.
    // All standard player fields are scraped LIVE in flushPendingSave() so stale values never win.
    for (const key in updates) {
        if (!Object.prototype.hasOwnProperty.call(updates, key)) continue;
        if (key === '_forceManualSave' || key === 'exploredChunks' || key === 'foundLore' || key === 'lootedTiles') continue;
        const val = updates[key];
        if (_isFirestoreSentinel(val) || !Object.prototype.hasOwnProperty.call(gameState.player, key)) {
            pendingExplicitUpdates[key] = val;
        }
    }

    if (!isSaveQueued) {
        isSaveQueued = true;

        // 15 seconds balances Firestore write quotas while preventing meaningful data loss on crash
        saveTimeout = setTimeout(() => {
            flushPendingSave();
        }, 15000);
    }
}

function flushPendingSave(immediateUpdates = {}) {
    if (saveTimeout) {
        clearTimeout(saveTimeout);
        saveTimeout = null;
    }

    const forceSave = Boolean(immediateUpdates._forceManualSave);
    const cleanImmediate = { ...immediateUpdates };
    delete cleanImmediate._forceManualSave;

    const hasPendingMapData = Boolean(
        gameState.pendingMapSaves &&
        (gameState.pendingMapSaves.chunks.size > 0 ||
         gameState.pendingMapSaves.lore.size > 0 ||
         Object.keys(gameState.pendingMapSaves.looted).length > 0)
    );

    if (!isSaveQueued && !forceSave && !hasPendingMapData && Object.keys(cleanImmediate).length === 0) return;

    const saveIcon = document.getElementById('saveIndicator');

    if (playerRef) {
        // --- 1. SCRAPE LIVE STATE ---
        // Captures all items, gold, buffs, and XP acquired during the debounce wait
        const liveState = {
            ...gameState.player,
            inventory: typeof getSanitizedInventory === 'function' ? getSanitizedInventory() : gameState.player.inventory,
            equipment: typeof getSanitizedEquipment === 'function' ? getSanitizedEquipment() : gameState.player.equipment,
            bank: typeof getSanitizedBank === 'function' ? getSanitizedBank() : (gameState.player.bank || []),

            // Root-level map & world state
            mapMode: gameState.mapMode || 'overworld',
            mapId: gameState.currentCaveId || gameState.currentCastleId || null,
            overworldExit: gameState.overworldExit || null,
            currentRealm: gameState.currentRealm || 0,
            realmMutators: gameState.realmMutators || [],
            activeTreasure: gameState.activeTreasure || null,
            activeInvestigation: gameState.activeInvestigation || null,
            weather: gameState.weather || 'clear',
            shopStates: gameState.shopStates || {},
            foundCodexEntries: gameState.foundCodexEntries ? Array.from(gameState.foundCodexEntries) : (gameState.player.foundCodexEntries || []),
            discoveredRegions: gameState.discoveredRegions ? Array.from(gameState.discoveredRegions) : []
        };

        // --- 2. MERGE COMMANDS SAFELY ---
        // liveState overrides any non-sentinel queued fields; explicit sentinels & cleanImmediate win last
        const dataToSave = { ...pendingExplicitUpdates, ...liveState };
        for (const key in pendingExplicitUpdates) {
            if (_isFirestoreSentinel(pendingExplicitUpdates[key])) {
                dataToSave[key] = pendingExplicitUpdates[key];
            }
        }
        Object.assign(dataToSave, cleanImmediate);

        // --- 3. STRIP SUBCOLLECTION ARRAYS ---
        // Handled by the subcollection batch below so the main doc never hits the 1MB Firestore limit
        delete dataToSave.exploredChunks;
        delete dataToSave.foundLore;
        delete dataToSave.lootedTiles;
        delete dataToSave._forceManualSave;

        // --- LEGACY MIGRATION CLEANUP ---
        if (gameState.needsLegacyMapCleanup) {
            const deleteField = typeof window.getFirestoreDelete === 'function'
                ? window.getFirestoreDelete()
                : (typeof firebase !== 'undefined' ? firebase.firestore.FieldValue.delete() : null);
            if (deleteField) {
                dataToSave.exploredChunks = deleteField;
                dataToSave.foundLore = deleteField;
                dataToSave.lootedTiles = deleteField;
            }
            gameState.needsLegacyMapCleanup = false;
        }

        // Dynamic Batch Generator (respects Firestore 500-op limit)
        const batches = [db.batch()];
        let opCount = 0;

        const getBatch = () => {
            if (opCount >= 450) {
                batches.push(db.batch());
                opCount = 0;
            }
            opCount++;
            return batches[batches.length - 1];
        };

        let hasMapData = false;

        // --- 4. PROCESS MAP SUBCOLLECTIONS ---
        if (hasPendingMapData) {
            hasMapData = true;
            const sectorUpdates = {};

            gameState.pendingMapSaves.chunks.forEach(chunkId => {
                const sector = getSectorId(chunkId);
                if (!sectorUpdates[sector]) sectorUpdates[sector] = { chunks: [], lore: [], looted: {} };
                sectorUpdates[sector].chunks.push(chunkId);
            });
            gameState.pendingMapSaves.lore.forEach(loreId => {
                const sector = getSectorId(loreId);
                if (!sectorUpdates[sector]) sectorUpdates[sector] = { chunks: [], lore: [], looted: {} };
                sectorUpdates[sector].lore.push(loreId);
            });
            for (const [key, val] of Object.entries(gameState.pendingMapSaves.looted)) {
                const sector = getSectorId(key);
                if (!sectorUpdates[sector]) sectorUpdates[sector] = { chunks: [], lore: [], looted: {} };
                sectorUpdates[sector].looted[key] = val;
            }

            const MAX_SPREAD = 250;

            for (const sector in sectorUpdates) {
                const docRef = playerRef.collection('map_data').doc(sector);

                const appendInChunks = (field, arr) => {
                    for (let i = 0; i < arr.length; i += MAX_SPREAD) {
                        const slice = arr.slice(i, i + MAX_SPREAD);
                        getBatch().set(docRef, { [field]: firebase.firestore.FieldValue.arrayUnion(...slice) }, { merge: true });
                    }
                };

                if (sectorUpdates[sector].chunks.length > 0) appendInChunks('exploredChunks', sectorUpdates[sector].chunks);
                if (sectorUpdates[sector].lore.length > 0) appendInChunks('foundLore', sectorUpdates[sector].lore);

                if (Object.keys(sectorUpdates[sector].looted).length > 0) {
                    const lootedTilesObj = {};
                    for (const [k, v] of Object.entries(sectorUpdates[sector].looted)) {
                        lootedTilesObj[k] = (v === null) ? firebase.firestore.FieldValue.delete() : v;
                    }
                    getBatch().set(docRef, { lootedTiles: lootedTilesObj }, { merge: true });
                }
            }

            // Clear pending buffer
            gameState.pendingMapSaves = { chunks: new Set(), lore: new Set(), looted: {} };
        }

        // --- 5. PROCESS MAIN PLAYER DATA ---
        if (Object.keys(dataToSave).length > 0) {
            const stateToVerify = { ...gameState.player, ...dataToSave };
            if (!window.AntiCheat.validate(stateToVerify, auth.currentUser)) {
                logMessage("{red:Reality destabilizes. Unnatural energies detected.}");
                setTimeout(() => location.reload(), 2000);
                return;
            }
            getBatch().update(playerRef, sanitizeForFirebase(dataToSave));
        }

        // --- 6. COMMIT BATCHES ---
        if (hasMapData || Object.keys(dataToSave).length > 0) {
            if (saveIcon) {
                saveIcon.classList.remove('opacity-0');
                saveIcon.classList.add('opacity-100');
            }

            // Execute sequentially to prevent exceeding Firestore write burst limits
            (async () => {
                try {
                    for (const batch of batches) {
                        await batch.commit();
                    }
                    window.AntiCheat.setLastState(gameState.player);
                    window.AntiCheat.resetDeltas();

                    setTimeout(() => {
                        if (saveIcon) {
                            saveIcon.classList.remove('opacity-100');
                            saveIcon.classList.add('opacity-0');
                        }
                    }, 1500);
                } catch (err) {
                    console.error("Batch save failed:", err);
                    if (saveIcon) saveIcon.classList.add('opacity-0');
                }
            })();
        }
    }

    // Reset flags
    pendingExplicitUpdates = {};
    isSaveQueued = false;
}

/**
 * Saves the complete current game state to Firestore immediately.
 * Provides user feedback on success or failure.
 */
async function manualSaveGame() {
    if (!playerRef) {
        logMessage("{red:Cannot save: Not connected to a character.}");
        return;
    }

    const saveBtn = document.getElementById('btnManualSave');
    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";
    }

    logMessage("💾 Saving game to the cloud...");

    try {
        flushPendingSave({ _forceManualSave: true });

        logMessage("{green:Game saved successfully!}");
        if (saveBtn) {
            saveBtn.textContent = "✅ Saved!";
            setTimeout(() => {
                saveBtn.textContent = "💾 Manual Save";
                saveBtn.disabled = false;
            }, 2000);
        }
    } catch (err) {
        console.error("Manual save failed:", err);
        logMessage("{red:Save failed. Check console for details.}");
        if (saveBtn) {
            saveBtn.textContent = "💾 Manual Save";
            saveBtn.disabled = false;
        }
    }
}

// --- INPUT THROTTLE & CORE CONSTANTS ---
window.lastActionTime = 0;
window.ACTION_COOLDOWN = 150;
window.SELL_MODIFIER = 0.5;
window.HEALING_AMOUNT = 3;
window.DAMAGE_AMOUNT = 2;
window.MANA_RESTORE_AMOUNT = 3;
window.STAMINA_RESTORE_AMOUNT = 4;
window.PSYCHE_RESTORE_AMOUNT = 2;
window.STAT_INCREASE_AMOUNT = 1;
window.TURN_DURATION_MINUTES = 10;
window.REGION_SIZE = 160;

const DAYS_OF_WEEK = ["Sunsday", "Moonsday", "Kingsday", "Earthday", "Watersday", "Windsday", "Firesday"];
const MONTHS_OF_YEAR = ["First Seed", "Rains Hand", "Second Seed", "Suns Height", "Last Seed", "Hearthfire", "Frostfall", "Suns Dusk", "Evening Star", "Morning Star", "Suns Dawn", "Deep Winter"];
const DAYS_IN_MONTH = 30;

// Exposed on window so ExpansionManager can seamlessly inject custom region/dungeon names
window.NAME_PREFIXES = ["Whispering", "Sunken", "Forgotten", "Broken", "Shrouded", "Glimmering", "Verdant", "Ashen"];
window.NAME_MIDDLES = ["Plains", "Forest", "Hills", "Expanse", "Valley", "Marsh", "Reach", "Woods"];
window.NAME_SUFFIXES = ["of Sorrow", "of the Ancients", "of Ash", "of the King", "of Renewal", "of Despair"];

window.CAVE_PREFIXES = ["Whispering", "Sunken", "Forgotten", "Broken", "Shrouded", "Glimmering", "Verdant", "Ashen", "Crystal", "Shadow", "Frozen", "Burning"];
window.CAVE_SUFFIXES = ["Caverns", "Grotto", "Deep", "Lair", "Tunnels", "Delve", "Hollow", "Fissure", "Pits", "Maze"];

window.CASTLE_PREFIXES = ["Broken", "Fallen", "King's", "Shadow", "Gleaming", "Iron", "Stone", "Forgotten", "Ancient", "Last", "Crimson"];
window.CASTLE_SUFFIXES = ["Spire", "Keep", "Fortress", "Hold", "Citadel", "Bastion", "Tower", "Ruin", "Reach", "Sanctum"];

const DAY_CYCLE_STOPS = [
    { time: 0,    color: [10, 10, 40],    opacity: 0.10 },
    { time: 350,  color: [20, 20, 80],    opacity: 0.12 },
    { time: 390,  color: [255, 150, 80],  opacity: 0.08 },
    { time: 430,  color: [240, 255, 255], opacity: 0.00 },
    { time: 1070, color: [240, 255, 255], opacity: 0.00 },
    { time: 1110, color: [255, 150, 80],  opacity: 0.08 },
    { time: 1150, color: [20, 20, 80],    opacity: 0.12 },
    { time: 1440, color: [10, 10, 40],    opacity: 0.10 }
];

// All temporary stat buff pairs ticked in endPlayerTurn()
const TEMP_STAT_BUFFS = [
    { bonusKey: 'strengthBonus',     turnsKey: 'strengthBonusTurns',     label: 'strength',     refreshEquip: true  },
    { bonusKey: 'witsBonus',         turnsKey: 'witsBonusTurns',         label: 'clarity',      refreshEquip: false },
    { bonusKey: 'dexterityBonus',    turnsKey: 'dexterityBonusTurns',    label: 'agility',      refreshEquip: true  },
    { bonusKey: 'constitutionBonus', turnsKey: 'constitutionBonusTurns', label: 'constitution', refreshEquip: true  },
    { bonusKey: 'luckBonus',         turnsKey: 'luckBonusTurns',         label: 'fortune',      refreshEquip: false },
    { bonusKey: 'charismaBonus',     turnsKey: 'charismaBonusTurns',     label: 'charisma',     refreshEquip: false },
    { bonusKey: 'willpowerBonus',    turnsKey: 'willpowerBonusTurns',    label: 'willpower',    refreshEquip: false },
    { bonusKey: 'perceptionBonus',   turnsKey: 'perceptionBonusTurns',   label: 'perception',   refreshEquip: false },
    { bonusKey: 'enduranceBonus',    turnsKey: 'enduranceBonusTurns',    label: 'endurance',    refreshEquip: false },
    { bonusKey: 'intuitionBonus',    turnsKey: 'intuitionBonusTurns',    label: 'intuition',    refreshEquip: false }
];

document.addEventListener('DOMContentLoaded', () => {
    const logoutBtn = document.getElementById('logoutFromSelectButton');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            auth.signOut();
            const charSelectModal = document.getElementById('characterSelectModal');
            const authCont = document.getElementById('authContainer');
            if (charSelectModal) charSelectModal.classList.add('hidden');
            if (authCont) authCont.classList.remove('hidden');
        });
    }
});

function createDefaultPlayerState() {
    return {
        x: 0,
        y: 0,
        character: '@',
        color: '#3b82f6',
        coins: 0,
        health: 5,
        maxHealth: 5,
        mana: 5,
        maxMana: 5,
        stamina: 5,
        maxStamina: 5,
        psyche: 7,
        maxPsyche: 7,

        // --- LIGHT SURVIVAL STATS ---
        hunger: 50,
        maxHunger: 100,
        thirst: 50,
        maxThirst: 100,

        bonusMaxHealth: 0,
        bonusMaxMana: 0,
        bonusMaxStamina: 0,
        bonusMaxPsyche: 0,

        unlockedWaypoints: [],
        discoveredPOIs: [],
        obeliskProgress: [],

        strength: 1, wits: 1, luck: 1, constitution: 1,
        dexterity: 1, charisma: 1, willpower: 1, perception: 1,
        endurance: 1, intuition: 1,

        equipment: {
            weapon: { name: 'Fists', damage: 0, tags: ['blunt'] },
            armor: { name: 'Simple Tunic', defense: 0 },
            offhand: null,
            accessory: null,
            ammo: null
        },

        inventory: [
            { templateId: '🍞', name: 'Hardtack', type: 'consumable', quantity: 2, tile: '🍞' },
            { templateId: '💧f', name: 'Flask of Water', type: 'consumable', quantity: 2, tile: '💧' }
        ],

        bank: [],
        talents: [],
        talentPoints: 0,
        killCounts: {},

        spellbook: { "lesserHeal": 1, "magicBolt": 1 },
        skillbook: { "brace": 1, "lunge": 1 },

        level: 1, xp: 0, xpToNextLevel: 100, statPoints: 0,
        foundLore: [],
        foundCodexEntries: [],
        completedLoreSets: [],

        defenseBonus: 0, defenseBonusTurns: 0,
        shieldValue: 0, shieldTurns: 0,
        strengthBonus: 0, strengthBonusTurns: 0,
        witsBonus: 0, witsBonusTurns: 0,
        dexterityBonus: 0, dexterityBonusTurns: 0,

        frostbiteTurns: 0, poisonTurns: 0, rootTurns: 0, burnTurns: 0, madnessTurns: 0, stunTurns: 0,
        candlelightTurns: 0, isBoating: false, isSailing: false, isMounted: false, activeTreasure: null,
        exploredChunks: [], quests: {},
        hotbar: [null, null, null, null, null],
        cooldowns: {}, stealthTurns: 0, companion: null,

        craftingLevel: 1, craftingXp: 0, craftingXpToNext: 50
    };
}

function grantLoreDiscovery(mapTileId, codexEntryId = null) {
    const player = gameState.player;

    // 1. Add map location to found set
    if (!gameState.foundLore) gameState.foundLore = new Set();
    if (gameState.foundLore.has(mapTileId)) return; // Already found this tile

    gameState.foundLore.add(mapTileId);

    // --- Route to Subcollection Buffer ---
    if (!gameState.pendingMapSaves) gameState.pendingMapSaves = { chunks: new Set(), lore: new Set(), looted: {} };
    gameState.pendingMapSaves.lore.add(mapTileId);

    if (typeof window.grantXp === 'function') window.grantXp(25);
    logMessage("New Codex Entry added.");

    // 2. Track the actual item key (e.g., "📜1") for the Library and mirror onto player state
    if (!gameState.foundCodexEntries) {
        gameState.foundCodexEntries = new Set(player.foundCodexEntries || []);
    }
    if (codexEntryId) {
        gameState.foundCodexEntries.add(codexEntryId);
    }
    player.foundCodexEntries = Array.from(gameState.foundCodexEntries);

    // 3. Check for Set Completion
    if (typeof LORE_SETS !== 'undefined') {
        for (const setKey in LORE_SETS) {
            const set = LORE_SETS[setKey];
            const allFound = set.items.every(id => gameState.foundCodexEntries.has(id));

            if (!player.completedLoreSets) player.completedLoreSets = [];

            if (allFound && !player.completedLoreSets.includes(setKey)) {
                player.completedLoreSets.push(setKey);

                // --- APPLY PERMANENT BONUS ---
                if (setKey === 'void_research') {
                    recalculateDerivedStats();
                    player.mana = Math.min(player.maxMana, player.mana + 10);
                } else if (setKey === 'deep_delver') {
                    recalculateDerivedStats();
                    player.stamina = Math.min(player.maxStamina, player.stamina + 5);
                    triggerStatAnimation(statDisplays.stamina, 'stat-pulse-yellow');
                } else if (setKey === 'beastmaster_guide') {
                    player.perception += 1;
                    triggerStatAnimation(statDisplays.perception, 'stat-pulse-green');
                }

                logMessage(`{gold:CODEX COMPLETE: ${set.name}!}`);
                logMessage(`Bonus Unlocked: ${set.bonus}`);
                triggerStatAnimation(statDisplays.level, 'stat-pulse-purple');
            }
        }
    }

    // 4. Queue Save via Debouncer
    triggerDebouncedSave({
        foundCodexEntries: player.foundCodexEntries,
        completedLoreSets: player.completedLoreSets || []
    });
}

// --- RESTART LOGIC ---
async function restartGame() {
    location.reload();
}

function getInterpolatedDayCycleColor(hour, minute) {
    const currentTimeInMinutes = hour * 60 + minute;
    let prevStop = DAY_CYCLE_STOPS[0];
    let nextStop = DAY_CYCLE_STOPS[DAY_CYCLE_STOPS.length - 1];
    for (let i = 0; i < DAY_CYCLE_STOPS.length; i++) {
        if (DAY_CYCLE_STOPS[i].time >= currentTimeInMinutes) {
            nextStop = DAY_CYCLE_STOPS[i];
            prevStop = DAY_CYCLE_STOPS[i - 1] || DAY_CYCLE_STOPS[0];
            break;
        }
    }
    const timeRange = nextStop.time - prevStop.time;
    const timeProgress = (timeRange === 0) ? 1 : (currentTimeInMinutes - prevStop.time) / timeRange;
    const lerp = (a, b, t) => a * (1 - t) + b * t;
    const r = Math.round(lerp(prevStop.color[0], nextStop.color[0], timeProgress));
    const g = Math.round(lerp(prevStop.color[1], nextStop.color[1], timeProgress));
    const b = Math.round(lerp(prevStop.color[2], nextStop.color[2], timeProgress));
    const opacity = lerp(prevStop.opacity, nextStop.opacity, timeProgress);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

function renderTime() {
    const time = gameState.time;
    const dayOfWeek = DAYS_OF_WEEK[(time.day - 1) % DAYS_OF_WEEK.length];
    const month = MONTHS_OF_YEAR[Math.floor((time.day - 1) / DAYS_IN_MONTH) % MONTHS_OF_YEAR.length];
    const dayOfMonth = ((time.day - 1) % DAYS_IN_MONTH) + 1;
    const daySuffix = getOrdinalSuffix(dayOfMonth);
    const hour12 = time.hour % 12 === 0 ? 12 : time.hour % 12;
    const ampm = time.hour < 12 ? 'AM' : 'PM';
    const minutePadded = String(time.minute).padStart(2, '0');
    if (timeDisplay) {
        timeDisplay.textContent = `${dayOfWeek}, the ${dayOfMonth}${daySuffix} of ${month}, Year ${time.year} ${time.era} | ${hour12}:${minutePadded} ${ampm}`;
    }
}

function getCaveName(caveId) {
    const seed = `${WORLD_SEED}:${caveId}`;
    const random = Alea(stringToSeed(seed));
    const prefix = window.CAVE_PREFIXES[Math.floor(random() * window.CAVE_PREFIXES.length)];
    const suffix = window.CAVE_SUFFIXES[Math.floor(random() * window.CAVE_SUFFIXES.length)];
    return `The ${prefix} ${suffix}`;
}

function getCastleName(castleId) {
    const seed = `${WORLD_SEED}:${castleId}`;
    const random = Alea(stringToSeed(seed));
    const prefix = window.CASTLE_PREFIXES[Math.floor(random() * window.CASTLE_PREFIXES.length)];
    const suffix = window.CASTLE_SUFFIXES[Math.floor(random() * window.CASTLE_SUFFIXES.length)];
    return `The ${prefix} ${suffix}`;
}

function getRegionName(regionX, regionY) {
    const seed = `${WORLD_SEED}:${regionX},${regionY}`;
    const random = Alea(stringToSeed(seed));
    const prefix = window.NAME_PREFIXES[Math.floor(random() * window.NAME_PREFIXES.length)];
    const middle = window.NAME_MIDDLES[Math.floor(random() * window.NAME_MIDDLES.length)];
    if (random() > 0.5) {
        const suffix = window.NAME_SUFFIXES[Math.floor(random() * window.NAME_SUFFIXES.length)];
        return `The ${prefix} ${middle} ${suffix}`;
    }
    return `The ${prefix} ${middle}`;
}

const TERRAIN_COST = {
    // --- Difficult Terrain ---
    '^': 2,        // Mountains
    '≈': 2,        // Swamp
    '~': Infinity, // Deep Water (Blocks movement entirely)

    // --- Standard Terrain ---
    'F': 1,   // Forest
    '.': 0,   // Plains
    'D': 1,   // Desert
    'd': 1,   // Deadlands
    '=': 0,   // Wooden Bridges
    '🧊': 0,  // Frozen Ice
    '🍄': 1,  // Fungal Jungle
    '💎c': 1, // Crystal Peaks
    '❄️': 1,  // Deep Snow
    '🌲': 1,  // Tundra Pine

    // --- Free Actions ---
    '<': 0,   // Stairs up
    '>': 0    // Stairs down
};

ctx.font = `${TILE_SIZE}px monospace`;
ctx.textAlign = 'center';
ctx.textBaseline = 'middle';

function triggerAtmosphericFlavor(tile) {
    // 5% chance to trigger flavor text on move (approx every 20 steps)
    if (Math.random() > 0.05 || typeof ATMOSPHERE_TEXT === 'undefined') return;

    let flavorOptions = [];
    const time = gameState.time;
    const weather = gameState.weather;

    if (weather === 'storm' || weather === 'rain') {
        flavorOptions = flavorOptions.concat(ATMOSPHERE_TEXT.STORM);
    }
    if (time.hour >= 20 || time.hour < 5) {
        flavorOptions = flavorOptions.concat(ATMOSPHERE_TEXT.NIGHT);
    } else if (time.hour >= 5 && time.hour < 8) {
        flavorOptions = flavorOptions.concat(ATMOSPHERE_TEXT.DAWN);
    }

    if (tile === 'F') flavorOptions = flavorOptions.concat(ATMOSPHERE_TEXT.FOREST);
    else if (tile === 'D') flavorOptions = flavorOptions.concat(ATMOSPHERE_TEXT.DESERT);
    else if (tile === '^') flavorOptions = flavorOptions.concat(ATMOSPHERE_TEXT.MOUNTAIN);
    else if (tile === '≈') flavorOptions = flavorOptions.concat(ATMOSPHERE_TEXT.SWAMP);

    if (flavorOptions.length > 0) {
        const msg = flavorOptions[Math.floor(Math.random() * flavorOptions.length)];
        logMessage(`{gray:${msg}}`);
    }
}

// ==========================================
// DETERMINISTIC HOST ELECTION (LOCALIZED)
// ==========================================
window.isServerHost = function() {
    const myId = typeof player_id !== 'undefined' ? player_id : null;
    if (!myId) return false;

    const myRealm = gameState.currentRealm || 0;
    const myMapMode = gameState.mapMode;
    const serverNow = typeof window.getServerTime === 'function' ? window.getServerTime() : Date.now();

    if (typeof otherPlayers !== 'undefined') {
        for (const id in otherPlayers) {
            const p = otherPlayers[id];
            if (!p) continue;

            // Host Migration AFK Guard (3000ms)
            if (p.lastHeartbeat && (serverNow - p.lastHeartbeat > 3000)) continue;

            const theirRealm = p.currentRealm || 0;

            if (p.mapMode === myMapMode && theirRealm === myRealm) {
                // 50-tile scanner covers overlapping 25-tile AI radii
                if (Math.abs(p.x - gameState.player.x) <= 50 && Math.abs(p.y - gameState.player.y) <= 50) {
                    if (id < myId) {
                        return false;
                    }
                }
            }
        }
    }
    return true;
};

function updateWeather() {
    const player = gameState.player;

    if (typeof player.weatherIntensity === 'undefined') player.weatherIntensity = 0;
    if (typeof player.weatherState === 'undefined') player.weatherState = 'calm';
    if (typeof player.weatherDuration === 'undefined') player.weatherDuration = 0;

    // Only sample Perlin noise once every 20 turns
    let localForecast = 'clear';
    if (gameState.mapMode === 'overworld') {
        if (gameState.playerTurnCount % 20 === 0 || !gameState.currentForecast) {
            const temp = elevationNoise.noise(player.x / 300, player.y / 300);
            const humid = moistureNoise.noise(player.x / 300 + 100, player.y / 300 + 100);

            if (humid > 0.92) {
                if (temp < 0.3) gameState.currentForecast = 'snow';
                else if (humid > 0.96) gameState.currentForecast = 'storm';
                else gameState.currentForecast = 'rain';
            } else if (humid > 0.85 && temp < 0.35) {
                gameState.currentForecast = 'fog';
            } else {
                gameState.currentForecast = 'clear';
            }
        }
        localForecast = gameState.currentForecast || 'clear';
    }

    const TRANSITION_SPEED = 0.1;

    switch (player.weatherState) {
        case 'calm':
            if (localForecast !== 'clear') {
                gameState.weather = localForecast;
                player.weatherState = 'building';
                logMessage(`The sky darkens. It looks like ${localForecast} is coming.`);
            }
            break;

        case 'building':
            player.weatherIntensity += TRANSITION_SPEED;
            if (player.weatherIntensity >= 1.0) {
                player.weatherIntensity = 1.0;
                player.weatherState = 'active';
                player.weatherDuration = 50 + Math.floor(Math.random() * 50);
                logMessage(`The ${gameState.weather} is fully upon you.`);
            }
            break;

        case 'active':
            player.weatherDuration--;

            if (localForecast === 'clear' && player.weatherDuration > 5) {
                player.weatherDuration = 5;
                logMessage("The weather seems to be clearing up.");
            }

            if (player.weatherDuration <= 0) {
                player.weatherState = 'fading';
            }
            break;

        case 'fading':
            player.weatherIntensity -= TRANSITION_SPEED;
            if (player.weatherIntensity <= 0) {
                player.weatherIntensity = 0;
                player.weatherState = 'calm';
                gameState.weather = 'clear';
                logMessage("The skies are clear again.");
            }
            break;
    }

    const hour = gameState.time.hour;
    const isNight = hour >= 20 || hour < 5;

    if (isNight && !gameState.isBloodMoon && Math.random() < 0.005) {
        gameState.isBloodMoon = true;
        logMessage(`{red:The moon turns blood red... The monsters grow frenzied!}`);

        if (window.isServerHost()) {
            if (Math.random() < 0.10) {
                triggerRaidBossSpawn(player.x, player.y);
            }
        }
    } else if (!isNight && gameState.isBloodMoon) {
        gameState.isBloodMoon = false;
        logMessage(`The sun rises, breaking the blood moon's curse.`);
    }

    // --- THE METEOR SHOWER EVENT ---
    const isClearNight = isNight && gameState.weather === 'clear';

    if (isClearNight && gameState.mapMode === 'overworld' && Math.random() < 0.005) {
        logMessage("{gold:Look up! A meteor shower illuminates the night sky!}");

        const starCount = Math.floor(Math.random() * 3) + 1;
        for (let i = 0; i < starCount; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 5 + Math.random() * 10;
            const dropX = Math.floor(player.x + Math.cos(angle) * dist);
            const dropY = Math.floor(player.y + Math.sin(angle) * dist);

            const groundTile = chunkManager.getTile(dropX, dropY);
            if (['.', 'D', 'd', 'F', '^'].includes(groundTile)) {
                chunkManager.setWorldTile(dropX, dropY, '☄️', 2);

                if (typeof ParticleSystem !== 'undefined') {
                    ParticleSystem.createExplosion(dropX, dropY, '#facc15', 20);
                }
                if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(1.0, 0.3, 100);

                logMessage(`{purple:A star crashes into the earth near (${dropX}, ${-dropY})!}`);
                gameState.screenShake = 10;
            }
        }
    }
}

function handleStatAllocation(event) {
    if (!event.target.classList.contains('stat-add-btn')) return;

    if (gameState.player.statPoints <= 0) {
        logMessage("You have no stat points to spend.");
        return;
    }

    const statToIncrease = event.target.dataset.stat;

    if (statToIncrease && Object.prototype.hasOwnProperty.call(gameState.player, statToIncrease)) {
        gameState.player.statPoints--;
        gameState.player[statToIncrease]++;

        logMessage(`You increased your ${statToIncrease}!`);
        if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();

        const oldMaxHealth = gameState.player.maxHealth;
        const oldMaxMana = gameState.player.maxMana;

        recalculateDerivedStats();

        if (gameState.player.maxHealth > oldMaxHealth) {
            gameState.player.health += (gameState.player.maxHealth - oldMaxHealth);
        }
        if (gameState.player.maxMana > oldMaxMana) {
            gameState.player.mana += (gameState.player.maxMana - oldMaxMana);
        }

        triggerDebouncedSave({
            statPoints: gameState.player.statPoints,
            [statToIncrease]: gameState.player[statToIncrease]
        });

        renderStats();
        renderEquipment();
    }
}

if (coreStatsPanel) {
    coreStatsPanel.addEventListener('click', handleStatAllocation);
}

// --- AUTH UI ELEMENTS ---
const authTitle = document.getElementById('authTitle');
const authButton = document.getElementById('authButton');
const rememberMe = document.getElementById('rememberMe');
const authToggle = document.getElementById('authToggle');
let isLoginMode = true;

if (authToggle) {
    authToggle.addEventListener('click', (e) => {
        e.preventDefault();
        isLoginMode = !isLoginMode;

        if (isLoginMode) {
            if (authTitle) authTitle.textContent = 'Login';
            if (authButton) authButton.textContent = 'LOGIN';
            authToggle.textContent = 'Create Account';
        } else {
            if (authTitle) authTitle.textContent = 'Create Account';
            if (authButton) authButton.textContent = 'SIGN UP';
            authToggle.textContent = 'Back to Login';
        }
        if (authError) authError.textContent = '';
    });
}

if (authButton) {
    authButton.addEventListener('click', async () => {
        const email = emailInput.value;
        const password = passwordInput.value;
        if (authError) authError.textContent = '';

        const persistence = (rememberMe && rememberMe.checked)
            ? firebase.auth.Auth.Persistence.LOCAL
            : firebase.auth.Auth.Persistence.SESSION;

        try {
            await auth.setPersistence(persistence);

            if (isLoginMode) {
                await auth.signInWithEmailAndPassword(email, password);
            } else {
                await auth.createUserWithEmailAndPassword(email, password);
            }
        } catch (error) {
            handleAuthError(error);
        }
    });
}

const closeMapBtn = document.getElementById('closeMapButton');
if (closeMapBtn) {
    closeMapBtn.addEventListener('click', closeWorldMap);
}

window.addEventListener('resize', () => {
    if (mapModal && !mapModal.classList.contains('hidden')) {
        fitMapCanvasToContainer();
        renderWorldMap();
    }
});

function updateExploration() {
    if (gameState.mapMode !== 'overworld') return false;

    const chunkX = Math.floor(gameState.player.x / MAP_CHUNK_SIZE);
    const chunkY = Math.floor(gameState.player.y / MAP_CHUNK_SIZE);

    if (isNaN(chunkX) || isNaN(chunkY)) return false;

    const chunkId = `${chunkX},${chunkY}`;

    if (!gameState.exploredChunks) {
        if (gameState.player && Array.isArray(gameState.player.exploredChunks)) {
            gameState.exploredChunks = new Set(gameState.player.exploredChunks);
        } else {
            gameState.exploredChunks = new Set();
        }
    }

    if (!gameState.exploredChunks.has(chunkId)) {
        gameState.exploredChunks.add(chunkId);

        if (!gameState.pendingMapSaves) gameState.pendingMapSaves = { chunks: new Set(), lore: new Set(), looted: {} };
        gameState.pendingMapSaves.chunks.add(chunkId);

        return true;
    }
    return false;
}

function grantXp(amount) {
    const player = gameState.player;

    amount = Number(amount);
    if (isNaN(amount) || amount <= 0) return;

    // --- TALENT: SCHOLAR (+20% XP) ---
    if (player.talents && player.talents.includes('scholar')) {
        amount = Math.floor(amount * 1.2);
    }

    player.xp += amount;

    if (typeof window.trackLegitimateXp === 'function') {
        window.trackLegitimateXp(amount);
    }

    logMessage(`You gained ${amount} XP!`);
    triggerStatFlash(statDisplays.xp, true);

    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(player.x, player.y, `+${amount} XP`, '#a855f7');

    // --- Level Up Loop ---
    let leveledUp = false;
    while (player.xp >= player.xpToNextLevel) {
        const needed = player.xpToNextLevel;

        if (player.xp >= needed) {
            player.xp -= needed;
            player.level++;
            player.statPoints++;
            player.xpToNextLevel = player.level * 100;
            leveledUp = true;

            if (player.metrics) {
                player.metrics.highestLevel = Math.max(player.metrics.highestLevel || 1, player.level);
            }

            // Full heal on level up
            player.health = player.maxHealth;
            player.mana = player.maxMana;
            player.stamina = player.maxStamina;
            player.hunger = player.maxHunger;
            player.thirst = player.maxThirst;

            logMessage(`LEVEL UP! You are now level ${player.level}!`);
            logMessage(`{green:You feel completely revitalized!}`);

            if (typeof ParticleSystem !== 'undefined') {
                ParticleSystem.createLevelUp(player.x, player.y);
            }

            if (player.level >= 10 && !player.classEvolved) {
                openEvolutionModal();
            }

            if (player.level % 3 === 0) {
                player.talentPoints = (player.talentPoints || 0) + 1;
                logMessage("You gained a Mastery Talent Point! Press 'P' to spend it.");
                triggerStatAnimation(statDisplays.level, 'stat-pulse-purple');
            } else {
                logMessage(`You gained 1 Stat Point.`);
                triggerStatAnimation(statDisplays.level, 'stat-pulse-blue');
            }
        } else {
            break;
        }
    }

    if (leveledUp && typeof AudioSystem !== 'undefined') {
        AudioSystem.playLevelUp();
    }

    renderStats();
}

function initMobileControls() {
    const mobileContainer = document.getElementById('mobileControls');
    if (!mobileContainer) return;

    mobileContainer.classList.remove('hidden');
    mobileContainer.classList.remove('lg:hidden');

    const newContainer = mobileContainer.cloneNode(true);
    mobileContainer.parentNode.replaceChild(newContainer, mobileContainer);

    newContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        e.preventDefault();

        if (btn && btn.dataset.key) {
            e.stopPropagation();
            handleInput(btn.dataset.key);
        }
    });

    newContainer.addEventListener('dblclick', (e) => {
        e.preventDefault();
    });
}

const stashModal = document.getElementById('stashModal');
const closeStashButton = document.getElementById('closeStashButton');
const stashPlayerList = document.getElementById('stashPlayerList');
const stashBankList = document.getElementById('stashBankList');

function openInventoryModal() {
    if (window.inputQueue) window.inputQueue.length = 0;
    if (gameState.player.inventory.length === 0) {
        logMessage("Your inventory is empty.");
        return;
    }
    renderInventory();
    inventoryModal.classList.remove('hidden');
    gameState.inventoryMode = true;
}

function closeInventoryModal() {
    inventoryModal.classList.add('hidden');
    gameState.inventoryMode = false;
}

const evolutionModal = document.getElementById('evolutionModal');
const evolutionOptionsDiv = document.getElementById('evolutionOptions');

// Called every time an enemy is killed
function updateQuestProgress(enemyTile) {
    if (!gameState.player.quests) return;

    const playerQuests = gameState.player.quests;

    for (const questId in playerQuests) {
        const playerQuest = playerQuests[questId];
        const questData = QUEST_DATA[questId];

        if (!questData) {
            console.warn(`Skipping unknown quest ID in save file: ${questId}`);
            continue;
        }

        if (!playerQuest || typeof playerQuest !== 'object') {
            console.warn(`Skipping corrupted quest data for: ${questId}`);
            continue;
        }

        if (playerQuest.status === 'active' && questData.enemy === enemyTile) {
            let currentKills = Number(playerQuest.kills);
            if (isNaN(currentKills)) currentKills = 0;

            if (currentKills < questData.needed) {
                playerQuest.kills = currentKills + 1;
                logMessage(`Bounty: (${playerQuest.kills} / ${questData.needed})`);
            }
        }
    }
}

function initQuestListeners() {
    if (closeQuestButton && !closeQuestButton.dataset.listenerBound) {
        closeQuestButton.addEventListener('click', () => {
            if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
            questModal.classList.add('hidden');
        });
        closeQuestButton.dataset.listenerBound = 'true';
    }

    if (questList && !questList.dataset.listenersBound) {
        questList.addEventListener('click', (e) => {
            const button = e.target.closest('button');
            if (!button || button.disabled) return;

            const questId = button.dataset.questId;
            const action = button.dataset.action;

            if (action === 'accept') {
                acceptQuest(questId);
            } else if (action === 'turnin') {
                turnInQuest(questId);
            }
        });
        questList.dataset.listenersBound = 'true';
    }
}

const collectionsModal = document.getElementById('collectionsModal');
const closeCollectionsButton = document.getElementById('closeCollectionsButton');
const bestiaryView = document.getElementById('bestiaryView');
const libraryView = document.getElementById('libraryView');
const tabBestiary = document.getElementById('tabBestiary');
const tabLibrary = document.getElementById('tabLibrary');

if (closeCollectionsButton) {
    closeCollectionsButton.addEventListener('click', () => {
        if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
        collectionsModal.classList.add('hidden');
    });
}

if (tabBestiary && tabLibrary && bestiaryView && libraryView) {
    tabBestiary.addEventListener('click', () => {
        if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
        bestiaryView.classList.remove('hidden');
        libraryView.classList.add('hidden');
        tabBestiary.setAttribute('aria-selected', 'true');
        tabLibrary.setAttribute('aria-selected', 'false');
        tabBestiary.classList.add('bg-blue-900', 'bg-opacity-40', 'text-blue-300', 'border-blue-700');
        tabBestiary.classList.remove('bg-black', 'bg-opacity-30', 'text-gray-500', 'border-transparent');
        tabLibrary.classList.remove('bg-blue-900', 'bg-opacity-40', 'text-blue-300', 'border-blue-700');
        tabLibrary.classList.add('bg-black', 'bg-opacity-30', 'text-gray-500', 'border-transparent');
    });

    tabLibrary.addEventListener('click', () => {
        if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
        libraryView.classList.remove('hidden');
        bestiaryView.classList.add('hidden');
        tabLibrary.setAttribute('aria-selected', 'true');
        tabBestiary.setAttribute('aria-selected', 'false');
        tabLibrary.classList.add('bg-blue-900', 'bg-opacity-40', 'text-blue-300', 'border-blue-700');
        tabLibrary.classList.remove('bg-black', 'bg-opacity-30', 'text-gray-500', 'border-transparent');
        tabBestiary.classList.remove('bg-blue-900', 'bg-opacity-40', 'text-blue-300', 'border-blue-700');
        tabBestiary.classList.add('bg-black', 'bg-opacity-30', 'text-gray-500', 'border-transparent');
    });
}

function passivePerceptionCheck() {
    const player = gameState.player;

    if (gameState.mapMode !== 'dungeon') {
        return;
    }

    const map = chunkManager.caveMaps[gameState.currentCaveId];
    if (!map) return;

    const theme = CAVE_THEMES[gameState.currentCaveTheme] || CAVE_THEMES.ROCK;
    const secretWallTile = theme.secretWall;
    if (!secretWallTile) return;

    let foundWall = false;

    for (let y = -1; y <= 1; y++) {
        for (let x = -1; x <= 1; x++) {
            if (x === 0 && y === 0) continue;

            const checkX = player.x + x;
            const checkY = player.y + y;

            if (map[checkY] && map[checkY][checkX] === secretWallTile) {
                const spotChance = Math.min(player.perception * 0.01, 0.75);

                if (Math.random() < spotChance) {
                    map[checkY][checkX] = theme.floor;
                    foundWall = true;
                }
            }
        }
    }

    if (foundWall) {
        logMessage("Your keen perception reveals a hidden passage!");
        grantXp(15);
    }
}

/**
 * Calculates the natural terrain for a specific coordinate
 * based on the world seed noises.
 */
function getBaseTerrain(worldX, worldY) {
    const elev = elevationNoise.noise(worldX / 70, worldY / 70);
    const moist = moistureNoise.noise(worldX / 50, worldY / 50);

    let tile = '.';
    if (elev < 0.35) tile = '~';
    else if (elev < 0.4 && moist > 0.7) tile = '≈';
    else if (elev > 0.8) tile = '^';
    else if (elev > 0.6 && moist < 0.3) tile = 'd';
    else if (moist < 0.15) tile = 'D';
    else if (moist > 0.55) tile = 'F';

    // Natural spawn safety override (radius 10 tiles)
    const distSq = (worldX * worldX) + (worldY * worldY);
    if (distSq <= 100) {
        if (['^', '~', '≈', 'd'].includes(tile)) {
            tile = moist > 0.5 ? 'F' : '.';
        }
    }

    return tile;
}

async function endPlayerTurn(turnUpdates = {}) {
    window._lastAutoTickTime = Date.now();

    let updates = { ...turnUpdates };
    const player = gameState.player;

    // --- LIGHT SURVIVAL MECHANICS ---
    let hungerDrain = 0.02;
    let thirstDrain = 0.05;

    if (player.level < 3) {
        hungerDrain = 0.005;
        thirstDrain = 0.01;
    }

    if (player.completedLoreSets && player.completedLoreSets.includes('adventurer_tips')) {
        hungerDrain *= 0.90;
        thirstDrain *= 0.90;
    }

    // Prevent AFK starvation during auto-ticks
    if (turnUpdates.isAutoTick) {
        hungerDrain = 0;
        thirstDrain = 0;
    }

    // --- LICH: UNDEATH ---
    if (!player.talents || !player.talents.includes('undeath')) {
        player.hunger = Math.round(Math.max(0, player.hunger - hungerDrain) * 100) / 100;
        player.thirst = Math.round(Math.max(0, player.thirst - thirstDrain) * 100) / 100;
    }

    // --- ENVIRONMENTAL HAZARDS ---
    let currentTile;
    if (gameState.mapMode === 'dungeon') {
        const map = chunkManager.caveMaps[gameState.currentCaveId];
        currentTile = (map && map[player.y]) ? map[player.y][player.x] : '.';
    } else if (gameState.mapMode === 'castle') {
        const map = chunkManager.castleMaps[gameState.currentCastleId];
        currentTile = (map && map[player.y]) ? map[player.y][player.x] : '.';
    } else {
        currentTile = chunkManager.getTile(player.x, player.y);
    }

    const inDungeon = gameState.mapMode === 'dungeon';

    // 1. LAVA (Volcano Biome)
    if (inDungeon && gameState.currentCaveTheme === 'FIRE' && (currentTile === '~' || currentTile === '≈')) {
        const hasArmor = player.equipment.armor && player.equipment.armor.name.includes('Dragonscale');
        const hasPotion = player.fireResistTurns > 0;

        if (!hasArmor && !hasPotion && !gameState.godMode) {
            logMessage("The lava burns you! (2 Dmg)");
            window.modifyVital('health', -2);
            gameState.screenShake = 10;
            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(player.x, player.y, "BURN", "#ef4444");

            if (gameState.player.health <= 0) return;
        }
    }

    // 2. DROWNING (Sunken Temple / Deep Water)
    if (currentTile === '~') {
        const hasGills = player.waterBreathingTurns > 0;
        const isBoating = player.isBoating;

        if (!hasGills && !isBoating && !player.isSailing && !gameState.godMode) {
            if (player.waterBreathingTurns === 0 && updates.waterBreathingTurns === 0) {
                logMessage("Your magical gills fade away...");
            }

            if (player.isMounted && player.companion) {
                logMessage(`{red:Your loyal ${player.companion.name} is dragged down into the depths with you!}`);
                player.isMounted = false;
                player.companion = null;

                if (typeof playerRef !== 'undefined' && playerRef) {
                    playerRef.update({ companion: null, isMounted: false }).catch(() => {});
                }
            }

            logMessage("The deep water swallows you whole!");
            logMessage("You have drowned.");

            window.modifyVital('health', -gameState.player.maxHealth);
            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(player.x, player.y, "☠️", "#1e3a8a");

            return;
        }
    }

    // --- 1. THE BONUSES (Vitality) ---
    if (player.hunger > 80 && player.health < player.maxHealth && gameState.playerTurnCount % 5 === 0) {
        window.modifyVital('health', 1);
        logMessage("Well Fed: You regenerate 1 Health.");
        if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(player.x, player.y, "♥", "#22c55e");
    }

    if (player.thirst > 80 && player.stamina < player.maxStamina && gameState.playerTurnCount % 3 === 0) {
        window.modifyVital('stamina', 1);
        logMessage("Hydrated: You regenerate 1 Stamina.");
    }

    const isMage = ['mage', 'necromancer'].includes(player.background);
    const manaRegenRate = isMage ? 3 : 5;

    if (player.hunger > 0 && player.thirst > 0 && player.mana < player.maxMana && gameState.playerTurnCount % manaRegenRate === 0) {
        window.modifyVital('mana', 1);
        if (gameState.playerTurnCount % (manaRegenRate * 3) === 0) {
            logMessage("Your magic reserves slowly replenish. (+1 Mana)");
        }
    }

    // --- 2. THE PENALTIES (Weakness) ---
    if (player.hunger <= 0 && gameState.playerTurnCount % 10 === 0) {
        logMessage("Your stomach growls. You feel weak. (No HP Regen)");
    }
    if (player.thirst <= 0 && gameState.playerTurnCount % 10 === 0) {
        logMessage("Your throat is parched. You feel sluggish. (No Stamina Regen)");
    }

    if (gameState.mapMode === 'overworld') {
        if (gameState.playerTurnCount % 3 === 0) {
            wakeUpNearbyEnemies();
        }
    }

    // --- AMBUSH LOGIC ---
    if (gameState.mapMode === 'overworld' && gameState.playerTurnCount % 150 === 0) {
        const distFromSpawn = Math.sqrt(player.x * player.x + player.y * player.y);

        if (distFromSpawn > 50 && player.level >= 2) {
            if (Math.random() < 0.05) {
                logMessage("{red:AMBUSH!} Enemies are closing in!");
                gameState.screenShake = 15;
                if (typeof AudioSystem !== 'undefined') AudioSystem.playHit();

                const tileHere = chunkManager.getTile(player.x, player.y);
                let ambushType = 'b';
                if (tileHere === 'F') ambushType = 'w';
                if (tileHere === 'd') ambushType = 's';
                if (tileHere === 'D') ambushType = '🦂';

                const offsets = [[-4, 0], [4, 0], [0, -4]];

                offsets.forEach(offset => {
                    const tx = player.x + offset[0] + Math.floor(Math.random() * 3) - 1;
                    const ty = player.y + offset[1] + Math.floor(Math.random() * 3) - 1;

                    const enemyData = window.ENEMY_DATA[ambushType];
                    const enemyId = `overworld:${tx},${-ty}`;

                    if (enemyData && !gameState.sharedEnemies[enemyId]) {
                        const scaledStats = getScaledEnemy(enemyData, tx, ty);
                        const newEnemy = {
                            ...scaledStats,
                            tile: ambushType,
                            x: tx,
                            y: ty,
                            spawnTime: Date.now()
                        };

                        if (typeof EnemyNetworkManager !== 'undefined') {
                            rtdb.ref(EnemyNetworkManager.getPath(tx, ty, enemyId)).set(newEnemy);
                        }

                        if (typeof ParticleSystem !== 'undefined') {
                            ParticleSystem.createExplosion(tx, ty, '#ef4444');
                        }
                    }
                });
            }
        }
    }

    gameState.playerTurnCount++;
    if (typeof window.updateWeather === 'function') window.updateWeather();

    // --- DISTRIBUTED ENEMY GARBAGE COLLECTION ---
    if (gameState.mapMode === 'overworld' && gameState.playerTurnCount % 50 === 0) {
        Object.entries(gameState.sharedEnemies).forEach(([enemyId, enemy]) => {
            if (!enemy) return;
            let isNearAnyone = false;

            if (Math.abs(enemy.x - gameState.player.x) < 100 && Math.abs(enemy.y - gameState.player.y) < 100) {
                isNearAnyone = true;
            }

            for (const pid in otherPlayers) {
                const op = otherPlayers[pid];
                if (op && op.mapMode === 'overworld' && Math.abs(enemy.x - op.x) < 100 && Math.abs(enemy.y - op.y) < 100) {
                    isNearAnyone = true;
                }
            }

            if (!isNearAnyone) {
                if (typeof EnemyNetworkManager !== 'undefined') {
                    rtdb.ref(EnemyNetworkManager.getPath(enemy.x, enemy.y, enemyId)).remove();
                }
                if (typeof updateSpatialMap === 'function') {
                    updateSpatialMap(enemyId, enemy.x, enemy.y, null, null);
                }
                delete gameState.sharedEnemies[enemyId];
            }
        });

        if (typeof pendingSpawnData !== 'undefined') {
            const now = Date.now();
            Object.entries(pendingSpawnData).forEach(([enemyId, enemy]) => {
                if (now - (enemy.spawnTime || 0) > 10000) {
                    delete pendingSpawnData[enemyId];
                }
            });
        }
    }

    // --- STORM LIGHTNING STRIKES ---
    if (!turnUpdates.isAutoTick && gameState.mapMode === 'overworld' && gameState.weather === 'storm') {
        if (Math.random() < 0.15) {
            const rx = gameState.player.x + Math.floor(Math.random() * 20) - 10;
            const ry = gameState.player.y + Math.floor(Math.random() * 20) - 10;

            logMessage("⚡ CRACK! Lightning strikes nearby!");
            if (typeof ParticleSystem !== 'undefined') {
                ParticleSystem.createExplosion(rx, ry, '#facc15', 10);
            }

            if (rx === gameState.player.x && ry === gameState.player.y) {
                logMessage("You were struck by lightning!! (10 Dmg)");
                window.modifyVital('health', -10);
                gameState.screenShake = 10;
            } else if (typeof applySpellDamage === 'function') {
                applySpellDamage(rx, ry, 10, 'thunderbolt');
            }
        }
    }

    // --- 3. TICK STATUS EFFECTS ---
    if (player.poisonTurns > 0) {
        player.poisonTurns--;
        window.modifyVital('health', -1);
        gameState.screenShake = 10;
        logMessage("You take 1 poison damage...");
        if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(player.x, player.y, "-1", "#22c55e");

        if (player.poisonTurns === 0) {
            logMessage("The poison has worn off.");
        }
    }

    if (player.stunTurns > 0) {
        player.stunTurns--;
        if (player.stunTurns === 0) logMessage("{yellow:You shake off the stun and regain your senses.}");
    }

    if (player.rootTurns > 0) {
        player.rootTurns--;
        if (player.rootTurns === 0) logMessage("{green:The roots binding you crumble away to dust.}");
    }

    if (player.burnTurns > 0) {
        player.burnTurns--;
        window.modifyVital('health', -2);
        gameState.screenShake = 10;
        logMessage("{orange:You take 2 burn damage...}");
        if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(player.x, player.y, "-2", "#f97316");

        if (player.burnTurns === 0) logMessage("{gray:The flames on your body extinguish.}");
    }

    if (player.madnessTurns > 0) {
        player.madnessTurns--;
        if (player.madnessTurns === 0) logMessage("{gold:The terrifying whispers fade. Your mind clears.}");
    }

    if (player.waterBreathingTurns > 0) {
        player.waterBreathingTurns--;
        if (player.waterBreathingTurns === 3) {
            logMessage("Warning: Your gills are starting to close up! (3 turns left)");
        }
        if (player.waterBreathingTurns === 0) {
            logMessage("Your gills disappear.");
        }
    }

    if (player.frostbiteTurns > 0) {
        player.frostbiteTurns--;
        window.modifyVital('stamina', -2);
        logMessage("Frostbite saps your stamina...");
        if (player.frostbiteTurns === 0) {
            logMessage("You are no longer frostbitten.");
        }
    }

    // Tick all temporary stat buffs/debuffs uniformly
    let shouldRenderEquipment = false;
    for (let i = 0; i < TEMP_STAT_BUFFS.length; i++) {
        const buff = TEMP_STAT_BUFFS[i];
        if (player[buff.turnsKey] > 0) {
            player[buff.turnsKey]--;
            if (player[buff.turnsKey] === 0) {
                player[buff.bonusKey] = 0;
                logMessage(`{gray:Your temporary ${buff.label} modifier fades.}`);
            }
            if (buff.refreshEquip) shouldRenderEquipment = true;
        }
    }

    if (player.thornsTurns > 0) {
        player.thornsTurns--;
        if (player.thornsTurns === 0) {
            player.thornsValue = 0;
            logMessage("Your thorny skin softens.");
        }
    }

    if (player.fireResistTurns > 0) {
        player.fireResistTurns--;
        if (player.fireResistTurns === 0) logMessage("Your fire resistance fades.");
    }

    if (player.defenseBonusTurns > 0) {
        player.defenseBonusTurns--;
        if (player.defenseBonusTurns === 0) {
            player.defenseBonus = 0;
            logMessage("You are no longer bracing.");
        }
        shouldRenderEquipment = true;
    }

    if (player.shieldTurns > 0) {
        player.shieldTurns--;
        if (player.shieldTurns === 0) {
            player.shieldValue = 0;
            logMessage("Your Arcane Shield fades.");
        }
    }

    if (shouldRenderEquipment && typeof renderEquipment === 'function') {
        renderEquipment();
    }

    // --- TICK COOLDOWNS ---
    if (player.cooldowns) {
        let cooldownsChanged = false;
        for (const key in player.cooldowns) {
            if (player.cooldowns[key] > 0) {
                player.cooldowns[key]--;
                cooldownsChanged = true;
            }
        }
        if (cooldownsChanged && typeof renderHotbar === 'function') {
            renderHotbar();
        }
    }

    // --- CANDLELIGHT TIMER ---
    if (player.candlelightTurns > 0) {
        player.candlelightTurns--;
        if (player.candlelightTurns === 5) {
            logMessage("Your magical light is flickering...");
        }
        if (player.candlelightTurns === 0) {
            logMessage("Your Candlelight spell extinguishes.");
        }
    }

    // --- TICK STEALTH ---
    if (player.stealthTurns > 0) {
        player.stealthTurns--;
        if (player.stealthTurns === 0) {
            logMessage("You emerge from the shadows.");
        }
    }

    // --- EXPANSION TURN-END HOOKS (Vanguard Heat, Stealth Vignette, etc.) ---
    if (typeof window.ExpansionManager !== 'undefined') {
        window.ExpansionManager.triggerHook('onTurnEnd', { gameState, updates });
    }

    // Await the pet's turn so the game state holds until Firebase resolves the damage
    if (typeof window.runCompanionTurn === 'function') {
        await window.runCompanionTurn();
    }

    // --- PASSIVE TALENTS ---
    if (player.talents && player.talents.includes('holy_aura') && player.health > 0 && !gameState.isDead) {
        if (player.companion && player.companion.hp < player.companion.maxHp) {
            player.companion.hp = Math.min(player.companion.maxHp, player.companion.hp + 2);
            if (Math.random() < 0.1) logMessage("Holy Aura heals your companion.");
        }
        if (player.health < player.maxHealth * 0.3) {
            window.modifyVital('health', 1);
        }
    }

    // If dead, abort saving so we never overwrite death state
    if (gameState.player.health <= 0 || gameState.isDead) {
        if (!gameState.isDead) {
            handlePlayerDeath();
            syncPlayerState();
        }
        return;
    }

    triggerDebouncedSave(updates);
    renderStats();
}

if (restartButton) restartButton.addEventListener('click', restartGame);

if (closeLoreButton) {
    closeLoreButton.addEventListener('click', () => {
        loreModal.classList.add('hidden');
    });
}

if (loreModal) {
    loreModal.addEventListener('click', (event) => {
        if (event.target === loreModal) {
            if (typeof EventManager !== 'undefined' && EventManager.activeEvent) return;
            loreModal.classList.add('hidden');
        }
    });
}

async function drinkFromSource() {
    const player = gameState.player;

    const offsets = [
        { x: 0, y: 0 },
        { x: 0, y: -1 },
        { x: 0, y: 1 },
        { x: -1, y: 0 },
        { x: 1, y: 0 }
    ];

    let foundWater = false;
    let waterType = null;

    for (const offset of offsets) {
        const tx = player.x + offset.x;
        const ty = player.y + offset.y;

        let tile;
        if (gameState.mapMode === 'overworld') {
            tile = chunkManager.getTile(tx, ty);
        } else if (gameState.mapMode === 'dungeon') {
            const map = chunkManager.caveMaps[gameState.currentCaveId];
            tile = (map && map[ty]) ? map[ty][tx] : null;
        } else if (gameState.mapMode === 'castle') {
            const map = chunkManager.castleMaps[gameState.currentCastleId];
            tile = (map && map[ty]) ? map[ty][tx] : null;
        }

        if (tile === '~') { waterType = 'fresh'; foundWater = true; break; }
        if (tile === '≈') { waterType = 'swamp'; foundWater = true; break; }
        if (tile === '⛲') { waterType = 'magic'; foundWater = true; break; }
    }

    if (foundWater) {
        if (waterType !== 'magic' && player.thirst >= player.maxThirst) {
            logMessage("You aren't thirsty.");
            return;
        }

        if (waterType === 'fresh') {
            window.modifyVital('thirst', 50);
            logMessage("You cup your hands and drink from the water. (+50 Thirst)");
        } else if (waterType === 'swamp') {
            window.modifyVital('thirst', 30);
            logMessage("The water tastes foul, but it helps. (+30 Thirst)");

            if (Math.random() < 0.2) {
                logMessage("Your stomach churns... (Poisoned)");
                player.poisonTurns = 5;
            }
        } else if (waterType === 'magic') {
            if (player.thirst >= player.maxThirst && player.stamina >= player.maxStamina) {
                logMessage("The fountain hums, but you are already fully revitalized.");
                return;
            }

            window.modifyVital('thirst', player.maxThirst);
            window.modifyVital('stamina', player.maxStamina);
            logMessage("The magic water revitalizes you! (Full Thirst & Stamina)");
        }

        if (typeof AudioSystem !== 'undefined') AudioSystem.playConsume();
        await endPlayerTurn();
        renderStats();
    } else {
        logMessage("There is no water nearby to drink.");
    }
}

function handleChatCommand(message) {
    const raw = message.substring(1);
    const parts = raw.split(' ');
    const command = parts[0].toLowerCase();
    const args = parts.slice(1);

    // --- SECURITY: ADMIN GUARD ---
    const ADMIN_EMAILS = [
        "your.email@gmail.com", // <-- CHANGE THIS TO YOUR ACTUAL GOOGLE/FIREBASE EMAIL
        "admin@cavesandcastles.com"
    ];

    const protectedCommands = ['purge', 'nuke', 'god', 'heal', 'tp', 'give'];

    if (protectedCommands.includes(command)) {
        if (!auth.currentUser || !ADMIN_EMAILS.includes(auth.currentUser.email)) {
            logMessage("{red:Unauthorized. You do not have permission to use this command.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }
    }

    switch (command) {
        case 'help':
        case 'commands':
            logMessage("--- Available Commands ---");
            logMessage("/who : List online players");
            logMessage("/stuck : Teleport to spawn (0,0)");
            logMessage("/dance, /cheer, /roll [dice], /flip, /petname [name]");

            if (auth.currentUser && ADMIN_EMAILS.includes(auth.currentUser.email)) {
                logMessage("--- Admin Commands ---");
                logMessage("/tp [x] [y] : Teleport to coordinates");
                logMessage("/give [item name] [qty] : Spawn an item");
                logMessage("/heal : Full restore (Cheat)");
                logMessage("/god : Toggle God Mode");
                logMessage("/nuke : Despawn all overworld enemies");
                logMessage("/purge : Force-delete current map chunk");
            }
            break;

        case 'purge': {
            chunkManager.loadedChunks = {};
            chunkManager.worldState = {};
            gameState.exploredChunks = new Set();

            logMessage("Purging current chunk...");
            const cX = Math.floor(gameState.player.x / chunkManager.CHUNK_SIZE);
            const cY = Math.floor(gameState.player.y / chunkManager.CHUNK_SIZE);
            const chunkId = `${cX},${cY}`;

            rtdb.ref('worldState/' + chunkId).remove().then(() => {
                logMessage("Current chunk purged. Regenerating...");
                gameState.mapDirty = true;
                render();
            });
            break;
        }

        case 'nuke':
            logMessage("NUKE: Wiping all enemies from the map...");
            rtdb.ref('worldEnemies').remove().then(() => {
                logMessage("Map cleared. Enemies will respawn naturally.");
                gameState.sharedEnemies = {};
                if (gameState.enemySpatialMap) gameState.enemySpatialMap.clear();
                wokenEnemyTiles.clear();
                gameState.mapDirty = true;
                render();
            });
            break;

        case 'who': {
            const buildTags = (p) => {
                let tags = "";
                if (p.guildTag) tags += ` [${typeof escapeHtml === 'function' ? escapeHtml(p.guildTag) : p.guildTag}]`;
                if (p.generation && p.generation > 0) tags += ` {gold:[Gen ${p.generation}]}`;
                if (p.activeTitle) tags += ` <${typeof escapeHtml === 'function' ? escapeHtml(p.activeTitle) : p.activeTitle}>`;
                if (p.bounty > 0) tags += ` {red:[Bounty: ${p.bounty}g]}`;
                if (p.pvpEnabled) tags += ` {orange:[PvP]}`;
                return tags;
            };

            let onlineList = [`You${buildTags(gameState.player)}`];

            for (const id in otherPlayers) {
                const p = otherPlayers[id];
                const rawName = p.email ? p.email.split('@')[0] : "Unknown";
                const safeName = typeof escapeHtml === 'function' ? escapeHtml(rawName) : rawName;
                onlineList.push(`${safeName} (Lvl ${escapeHtml(p.level) || '?'})${buildTags(p)}`);
            }
            logMessage(`Online Players (${onlineList.length}): ${onlineList.join(', ')}`);
            break;
        }

        case 'stuck':
            gameState.player.x = 0;
            gameState.player.y = 0;
            exitToOverworld("You force a teleport out of the area.");
            break;

        case 'god':
            gameState.godMode = !gameState.godMode;
            if (gameState.godMode) {
                logMessage("God Mode ENABLED. You are immortal.");
            } else {
                logMessage("God Mode DISABLED.");
            }
            break;

        case 'dance':
            logMessage(`{blue:${gameState.player.name} breaks into a dance!}`);
            if (typeof rtdb !== 'undefined') {
                rtdb.ref('chat').push().set({
                    senderId: player_id, email: auth.currentUser.email,
                    message: `{blue:* ${gameState.player.name} dances! *}`,
                    timestamp: firebase.database.ServerValue.TIMESTAMP
                });
            }
            if (typeof ParticleSystem !== 'undefined') {
                ParticleSystem.createFloatingText(gameState.player.x, gameState.player.y, "🎵", "#60a5fa");
                setTimeout(() => ParticleSystem.createFloatingText(gameState.player.x, gameState.player.y, "🎶", "#a855f7"), 300);
                setTimeout(() => ParticleSystem.createFloatingText(gameState.player.x, gameState.player.y, "🎵", "#facc15"), 600);
            }
            gameState.player.visualY -= 0.5;
            break;

        case 'cheer':
            logMessage(`{gold:${gameState.player.name} cheers victoriously!}`);
            if (typeof rtdb !== 'undefined') {
                rtdb.ref('chat').push().set({
                    senderId: player_id, email: auth.currentUser.email,
                    message: `{gold:* ${gameState.player.name} cheers! *}`,
                    timestamp: firebase.database.ServerValue.TIMESTAMP
                });
            }
            if (typeof ParticleSystem !== 'undefined') {
                ParticleSystem.createExplosion(gameState.player.x, gameState.player.y, '#facc15', 15);
            }
            if (typeof AudioSystem !== 'undefined') AudioSystem.playLevelUp();
            break;

        case 'heal':
            gameState.player.health = gameState.player.maxHealth;
            gameState.player.mana = gameState.player.maxMana;
            gameState.player.stamina = gameState.player.maxStamina;
            gameState.player.psyche = gameState.player.maxPsyche;
            gameState.player.hunger = gameState.player.maxHunger;
            gameState.player.thirst = gameState.player.maxThirst;
            triggerDebouncedSave();
            renderStats();
            logMessage("Cheater! (Vitals fully restored)");
            break;

        case 'roll': {
            const dice = args[0] || '1d20';
            const result = window.MathUtils.rollDiceString(dice);

            if (typeof rtdb !== 'undefined') {
                rtdb.ref('chat').push().set({
                    senderId: player_id, email: auth.currentUser.email,
                    message: `{cyan:🎲 ${gameState.player.name} rolled a ${result} (${dice})!}`,
                    timestamp: firebase.database.ServerValue.TIMESTAMP
                });
            }
            if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();
            break;
        }

        case 'flip': {
            const coin = Math.random() < 0.5 ? "Heads" : "Tails";
            if (typeof rtdb !== 'undefined') {
                rtdb.ref('chat').push().set({
                    senderId: player_id, email: auth.currentUser.email,
                    message: `{gold:🪙 ${gameState.player.name} flipped a coin: ${coin}!}`,
                    timestamp: firebase.database.ServerValue.TIMESTAMP
                });
            }
            if (typeof AudioSystem !== 'undefined') AudioSystem.playCoin();
            break;
        }

        case 'petname': {
            if (!gameState.player.companion) {
                logMessage("{gray:You don't have a companion to name.}");
                return;
            }
            const newName = args.join(' ').trim();
            if (!newName || newName.length > 16) {
                logMessage("{gray:Usage: /petname [name] (Max 16 chars)}");
                return;
            }
            const safePetName = typeof escapeHtml === 'function' ? escapeHtml(newName).replace(/[^a-zA-Z0-9 ]/g, '') : newName;
            gameState.player.companion.name = safePetName;

            logMessage(`{green:Your companion will now be known as ${safePetName}!}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();

            triggerDebouncedSave({ companion: gameState.player.companion });
            if (typeof renderStats === 'function') renderStats();
            if (typeof render === 'function') render();
            break;
        }

        case 'tp': {
            if (args.length < 2) {
                logMessage("Usage: /tp [x] [y]");
                return;
            }
            const tx = parseInt(args[0], 10);
            const ty = parseInt(args[1], 10);

            if (isNaN(tx) || isNaN(ty)) {
                logMessage("Invalid coordinates.");
                return;
            }

            gameState.player.x = tx;
            gameState.player.y = -ty;

            chunkManager.unloadOutOfRangeChunks(
                Math.floor(gameState.player.x / chunkManager.CHUNK_SIZE),
                Math.floor(gameState.player.y / chunkManager.CHUNK_SIZE)
            );

            logMessage(`Teleported to ${tx}, ${ty}.`);
            updateRegionDisplay();
            gameState.mapDirty = true;
            render();
            if (typeof renderWorldMap === 'function' && mapModal && !mapModal.classList.contains('hidden')) renderWorldMap();
            syncPlayerState();
            if (typeof finalizeMapTransition === 'function') finalizeMapTransition();
            break;
        }

        case 'give': {
            if (args.length < 1) {
                logMessage("Usage: /give [item name] [quantity]");
                return;
            }

            let quantity = 1;
            let itemName = "";

            const lastArg = args[args.length - 1];
            if (!isNaN(parseInt(lastArg, 10))) {
                quantity = Math.max(1, parseInt(lastArg, 10));
                itemName = args.slice(0, -1).join(' ');
            } else {
                itemName = args.join(' ');
            }

            const targetKey = Object.keys(ITEM_DATA).find(k =>
                ITEM_DATA[k].name.toLowerCase() === itemName.toLowerCase()
            );

            if (targetKey) {
                const template = ITEM_DATA[targetKey];
                const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9;

                if (gameState.player.inventory.length < invCap) {
                    const newItem = typeof window.cloneItemSafely === 'function'
                        ? window.cloneItemSafely(template)
                        : JSON.parse(JSON.stringify(template));
                    newItem.templateId = targetKey;
                    newItem.quantity = quantity;
                    newItem.tile = template.tile || targetKey;
                    newItem.isEquipped = false;
                    newItem.effect = template.effect;
                    newItem.onHit = template.onHit;

                    gameState.player.inventory.push(newItem);

                    logMessage(`Spawned ${quantity}x ${template.name}.`);
                    renderInventory();
                    triggerDebouncedSave();
                } else {
                    logMessage("{red:Inventory full!}");
                }
            } else {
                logMessage(`{gray:Item '${itemName}' not found.}`);
            }
            break;
        }

        default:
            logMessage(`Unknown command: /${command}. Type /help for list.`);
            break;
    }
}

async function restPlayer() {
    if (typeof isProcessingMove !== 'undefined' && isProcessingMove) return;

    try {
        isProcessingMove = true;

        if (gameState.player.hunger <= 0 || gameState.player.thirst <= 0) {
            logMessage("{red:You are too weak from hunger or thirst to rest effectively.}");
            if (typeof endPlayerTurn === 'function') await endPlayerTurn();
            return;
        }

        let rested = false;
        let logMsg = "You rest for a moment. ";

        let currentTile;
        if (gameState.mapMode === 'overworld') currentTile = chunkManager.getTile(gameState.player.x, gameState.player.y);
        else if (gameState.mapMode === 'dungeon') currentTile = chunkManager.caveMaps[gameState.currentCaveId]?.[gameState.player.y]?.[gameState.player.x];
        else if (gameState.mapMode === 'castle') currentTile = chunkManager.castleMaps[gameState.currentCastleId]?.[gameState.player.y]?.[gameState.player.x];

        const inSafeZone = (gameState.mapMode === 'castle');
        const byFire = (currentTile === '🔥' || currentTile === '⛺');
        const restAmount = (inSafeZone || byFire) ? 5 : 1;
        const armor = gameState.player.equipment && gameState.player.equipment.armor;
        const hasAutumnCloak = Boolean(armor && (armor.templateId === '🧥au' || (armor.name && armor.name.includes('Autumnal'))));
        const hpRestAmount = restAmount + (hasAutumnCloak ? 3 : 0);

        if (gameState.player.stamina < gameState.player.maxStamina) {
            const added = window.modifyVital('stamina', restAmount);
            if (added > 0) {
                logMsg += `Recovered ${added} stamina. `;
                rested = true;
            }
        }

        if (gameState.player.health < gameState.player.maxHealth) {
            const added = window.modifyVital('health', hpRestAmount);
            if (added > 0) {
                logMsg += `Recovered ${added} health.`;
                rested = true;
            }
        }

        if ((inSafeZone || byFire) && !rested) {
            if (gameState.player.strengthBonusTurns < 10) {
                gameState.player.strengthBonus = Math.max(gameState.player.strengthBonus || 0, 2);
                gameState.player.strengthBonusTurns = 50;
                logMessage("{gold:You feel Well Rested! (+2 Strength for 50 turns)}");
                if (typeof triggerStatAnimation === 'function') triggerStatAnimation(statDisplays.strength, 'stat-pulse-green');
                if (typeof renderEquipment === 'function') renderEquipment();
            } else {
                const hour = gameState.time.hour;
                const isNight = hour >= 20 || hour < 5;

                if (Math.random() < 0.20) {
                    if (gameState.currentRealm !== 0 || gameState.currentCaveTheme === 'VOID') {
                        const nightmares = [
                            "You close your eyes, but you only see a crown of black glass.",
                            "You try to rest, but the shadows stretch towards you like grasping hands.",
                            "A whisper echoes in your mind: 'You cannot save them.'",
                            "You dream of the sky shattering into a million purple fragments."
                        ];
                        logMessage(`{purple:Nightmare: ${nightmares[Math.floor(Math.random() * nightmares.length)]}}`);
                        gameState.player.madnessTurns = (gameState.player.madnessTurns || 0) + 1;
                    } else if (byFire && isNight) {
                        const campThoughts = [
                            "You stare into the flames. They remind you of the burning of the Mage Tower.",
                            "The crackle of the fire is the only comfort in this broken world.",
                            "You fashion a small wooden carving as you rest by the fire.",
                            "You look up at the stars. The 'Empty Throne' constellation shines brightly tonight."
                        ];
                        logMessage(`{gold:${campThoughts[Math.floor(Math.random() * campThoughts.length)]}}`);
                    } else {
                        const reflections = [
                            "You take a moment to oil your blade and check your gear.",
                            "You write down the day's events in a small, weathered journal.",
                            "You bandage a lingering scratch. It will scar.",
                            "You wonder what happened to the First King. Is he truly dead?"
                        ];
                        logMessage(`{gray:${reflections[Math.floor(Math.random() * reflections.length)]}}`);
                    }
                } else {
                    logMessage("You are already fully rested.");
                }
            }
        }

        if (rested) {
            if (inSafeZone) logMessage(`You rest comfortably in the haven. (+${restAmount} Stamina / +${hpRestAmount} HP)`);
            else if (byFire) logMessage(`The warmth of the fire soothes your wounds. (+${restAmount} Stamina / +${hpRestAmount} HP)`);
            else logMessage(logMsg);
            if (typeof ParticleSystem !== 'undefined') {
                ParticleSystem.createFloatingText(gameState.player.x, gameState.player.y, "+Rest", "#4ade80");
            }
        } else if (!inSafeZone && !byFire) {
            logMessage("{gray:You pause to catch your breath, already well rested.}");
            if (typeof ParticleSystem !== 'undefined') {
                ParticleSystem.createFloatingText(gameState.player.x, gameState.player.y, "...", "#9ca3af");
            }
        }

        if (typeof endPlayerTurn === 'function') await endPlayerTurn();
    } finally {
        isProcessingMove = false;
    }
}

function triggerRaidBossSpawn(playerX, playerY) {
    if (gameState.mapMode !== 'overworld') return;

    const spawnX = playerX + (Math.random() > 0.5 ? 1 : -1) * (10 + Math.floor(Math.random() * 10));
    const spawnY = playerY + (Math.random() > 0.5 ? 1 : -1) * (10 + Math.floor(Math.random() * 10));
    const bossId = `overworld_raid_${Date.now()}`;

    const bossPool = [
        { tile: '👾', color: '#8b5cf6', msg: '{purple:⚠️ A Void Behemoth has ripped into reality near' },
        { tile: '🦕', color: '#0284c7', msg: '{blue:⚠️ An Abyssal Leviathan has breached the surface near' },
        { tile: '🐛', color: '#d97706', msg: '{orange:⚠️ A massive Dune Thresher has erupted from the earth near' },
        { tile: '🐲', color: '#dc2626', msg: '{red:⚠️ An Ancient Drake descends from the clouds near' }
    ];

    const bossConfig = bossPool[Math.floor(Math.random() * bossPool.length)];
    const bossTemplate = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[bossConfig.tile] : null;

    if (!bossTemplate) return;

    const bossEntity = {
        name: "World Boss: " + bossTemplate.name,
        tile: bossConfig.tile,
        x: spawnX,
        y: spawnY,
        health: 10000,
        maxHealth: 10000,
        attack: bossTemplate.attack * 2,
        defense: bossTemplate.defense,
        xp: bossTemplate.xp,
        loot: bossTemplate.loot,
        isBoss: true,
        isElite: true,
        color: bossConfig.color,
        spawnTime: Date.now()
    };

    if (typeof EnemyNetworkManager !== 'undefined') {
        rtdb.ref(EnemyNetworkManager.getPath(spawnX, spawnY, bossId)).set(bossEntity);
    }

    rtdb.ref('chat').push().set({
        senderId: 'SERVER',
        email: 'SYSTEM',
        message: `${bossConfig.msg} (${spawnX}, ${-spawnY})! Gather your allies!}`,
        timestamp: firebase.database.ServerValue.TIMESTAMP
    });

    gameState.screenShake = 30;
    if (typeof AudioSystem !== 'undefined') {
        if (typeof AudioSystem.playBossSpawn === 'function') AudioSystem.playBossSpawn();
        else AudioSystem.playHit();
    }
}

function recalculateDerivedStats() {
    const player = gameState.player;

    let gearHp = 0;
    let gearMana = 0;
    let gearStam = 0;
    let gearPsyche = 0;

    if (player.equipment) {
        const slots = ['weapon', 'armor', 'offhand', 'accessory', 'ammo'];
        for (let i = 0; i < slots.length; i++) {
            const item = player.equipment[slots[i]];
            if (item && item.statBonuses) {
                gearHp += Number(item.statBonuses.maxHealth) || 0;
                gearMana += Number(item.statBonuses.maxMana) || 0;
                gearStam += Number(item.statBonuses.maxStamina) || 0;
                gearPsyche += Number(item.statBonuses.maxPsyche) || 0;
            }
        }
    }

    let calculatedMaxHealth = Math.max(1, 5 + ((Number(player.constitution) || 1) * 5)) + (Number(player.bonusMaxHealth) || 0) + gearHp;
    let calculatedMaxMana = Math.max(1, 5 + ((Number(player.wits) || 1) * 5)) + (Number(player.bonusMaxMana) || 0) + gearMana;
    let calculatedMaxStamina = Math.max(1, 5 + ((Number(player.endurance) || 1) * 5)) + (Number(player.bonusMaxStamina) || 0) + gearStam;
    let calculatedMaxPsyche = Math.max(1, 7 + ((Number(player.willpower) || 1) * 3)) + (Number(player.bonusMaxPsyche) || 0) + gearPsyche;

    if (player.completedLoreSets) {
        if (player.completedLoreSets.includes('void_research')) calculatedMaxMana += 10;
        if (player.completedLoreSets.includes('deep_delver')) calculatedMaxStamina += 5;
        if (player.completedLoreSets.includes('architects_ledger')) calculatedMaxHealth += 5;
        if (player.completedLoreSets.includes('chronicles_of_the_abyss')) calculatedMaxStamina += 5;
        if (player.completedLoreSets.includes('the_bloodline_legacy')) calculatedMaxPsyche += 10;
    }

    player.maxHealth = calculatedMaxHealth;
    player.maxMana = calculatedMaxMana;
    player.maxStamina = calculatedMaxStamina;
    player.maxPsyche = calculatedMaxPsyche;

    player.health = Math.max(1, Math.min(player.health, player.maxHealth));
    player.mana = Math.max(0, Math.min(player.mana, player.maxMana));
    player.stamina = Math.max(0, Math.min(player.stamina, player.maxStamina));
    player.psyche = Math.max(0, Math.min(player.psyche, player.maxPsyche));
}

const applyTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    if (darkModeToggle) darkModeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
    localStorage.setItem('theme', theme);
    ctx.font = `${TILE_SIZE}px monospace`;

    updateThemeColors();
    render();
};

if (darkModeToggle) {
    darkModeToggle.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
    });
}

if (helpButton && helpModal) {
    helpButton.addEventListener('click', () => {
        helpModal.classList.remove('hidden');
    });
}

if (closeHelpButton && helpModal) {
    closeHelpButton.addEventListener('click', () => {
        helpModal.classList.add('hidden');
    });
}

if (helpModal) {
    helpModal.addEventListener('click', (event) => {
        if (event.target === helpModal) {
            helpModal.classList.add('hidden');
        }
    });
}

if (chatInput) {
    chatInput.addEventListener('keydown', (event) => {
        event.stopPropagation();
        if (event.key === 'Escape') {
            chatInput.blur();
            event.preventDefault();
            return;
        }

        if (event.key === 'Enter' && chatInput.value) {
            let message = chatInput.value.trim();

            if (message.length > 255) {
                logMessage("{red:Message too long.}");
                return;
            }

            chatInput.value = '';

            if (message.startsWith('/')) {
                if (typeof window.handleChatCommand === 'function') window.handleChatCommand(message);
                chatInput.blur();
                return;
            }

            const messageRef = rtdb.ref('chat').push();
            messageRef.set({
                senderId: player_id,
                email: auth.currentUser.email,
                isBoating: gameState.player.isBoating,
                message: message,
                timestamp: firebase.database.ServerValue.TIMESTAMP
            });

            chatInput.blur();
        }
    });
}

function clearSessionState() {
    const mobileContainer = document.getElementById('mobileControls');
    if (mobileContainer) mobileContainer.classList.add('hidden');

    gameState.lootedTiles.clear();
    gameState.discoveredRegions.clear();
    wokenEnemyTiles.clear();
    pendingSpawns.clear();

    if (gameState.enemySpatialMap) gameState.enemySpatialMap.clear();

    gameState.mapMode = null;
    gameState.shopStates = {};

    if (gameState.flags) {
        gameState.flags.hasSeenForestWarning = false;
        gameState.flags.canoeEmbarkCount = 0;
    }

    chunkManager.caveMaps = {};
    chunkManager.castleMaps = {};
    chunkManager.caveEnemies = {};
    chunkManager.caveThemes = {};
    chunkManager.castleSpawnPoints = {};

    // --- LISTENER CLEANUP (Prevents duplicate Firebase listeners across relogs) ---
    if (typeof EnemyNetworkManager !== 'undefined') {
        EnemyNetworkManager.clearAll();
    }

    if (chatListener && activeChatRef) {
        activeChatRef.off('child_added', chatListener);
        chatListener = null;
        activeChatRef = null;
    }

    if (connectedListener) {
        rtdb.ref('.info/connected').off('value', connectedListener);
        connectedListener = null;
    }

    if (unsubscribeTimeListener) {
        unsubscribeTimeListener();
        unsubscribeTimeListener = null;
    }

    if (onlinePlayersListener) {
        rtdb.ref('onlinePlayers').off('value', onlinePlayersListener);
        onlinePlayersListener = null;
    }

    gameState.sharedEnemies = {};
    otherPlayers = {};
    areGlobalListenersInitialized = false;
}

if (logoutButton) {
    logoutButton.addEventListener('click', async () => {
        // 1. Flush any pending saves & map subcollections cleanly before revoking auth
        if (playerRef) {
            try {
                flushPendingSave({ _forceManualSave: true });
            } catch (err) {
                console.error("Error saving on logout:", err);
            }
        }

        // 2. Remove from Online Players list (Realtime DB)
        if (onlinePlayerRef) {
            try { await onlinePlayerRef.remove(); } catch (err) { console.error(err); }
        }

        // 3. Detach Firestore & World State Listeners
        if (unsubscribePlayerListener) {
            unsubscribePlayerListener();
            unsubscribePlayerListener = null;
        }

        Object.values(worldStateListeners).forEach(unsubscribe => unsubscribe());
        worldStateListeners = {};

        // 4. Clear Local Memory & Remaining Listeners
        clearSessionState();

        auth.signOut().then(() => {
            console.log("Signed out successfully.");
            gameContainer.classList.add('hidden');
            authContainer.classList.remove('hidden');
            document.body.classList.add('login-bg');
        });
    });
}

async function enterGame(playerData) {
    gameContainer.classList.remove('hidden');
    document.body.classList.remove('login-bg');

    applyVisualSettings();

    const loadingIndicator = document.getElementById('loadingIndicator');
    canvas.style.visibility = 'hidden';

    // 1. Sync World Time
    const timeDoc = await db.collection('world').doc('time').get();
    if (timeDoc.exists) {
        const data = timeDoc.data();
        gameState.time.day = data.day;
        gameState.time.hour = data.hour;
        gameState.time.minute = data.minute;
        renderTime();
    }

    // 2. Handle Permadeath / Respawn Logic (Preserves Bank, Upgrades, Prestige, Skills, Identity!)
    if (playerData.health <= 0) {
        logMessage("You have respawned at the village.");
        gameState.isDead = false;

        const defaultState = createDefaultPlayerState();
        const safeRespawn = playerData.respawnPoint || { x: 0, y: 0, mapMode: 'overworld', currentRealm: 0, mapId: null };
        const rx = safeRespawn.x !== undefined ? safeRespawn.x : 0;
        const ry = safeRespawn.y !== undefined ? safeRespawn.y : 0;
        const rMode = (safeRespawn.mapMode === 'dungeon') ? 'overworld' : (safeRespawn.mapMode || 'overworld');
        const rRealm = safeRespawn.currentRealm || 0;
        const rMapId = safeRespawn.mapId || null;

        // Preserve all character progression, bank, homestead, guild, prestige, codex, etc.
        // Only reset death-affected vitals, status effects, arena progress, and coordinates.
        playerData = {
            ...defaultState,
            ...playerData,
            respawnPoint: safeRespawn,
            x: rx,
            y: ry,
            currentRealm: rRealm,
            realmMutators: [],
            mapMode: rMode,
            mapId: rMapId,
            arenaWave: 0,
            isBoating: false,
            isSailing: false,
            isMounted: false,
            poisonTurns: 0,
            burnTurns: 0,
            frostbiteTurns: 0,
            madnessTurns: 0,
            rootTurns: 0,
            stunTurns: 0,
            stealthTurns: 0,
            health: playerData.maxHealth || defaultState.maxHealth,
            mana: playerData.maxMana || defaultState.maxMana,
            stamina: playerData.maxStamina || defaultState.maxStamina,
            psyche: playerData.maxPsyche || defaultState.maxPsyche,
            hunger: defaultState.maxHunger,
            thirst: defaultState.maxThirst,
            coins: playerData.coins || 0,
            inventory: playerData.inventory || [],
            equipment: playerData.equipment || {
                weapon: { name: 'Fists', damage: 0, tags: ['blunt'] },
                armor: { name: 'Tattered Rags', defense: 0 }
            }
        };

        await playerRef.set(sanitizeForFirebase(playerData), { merge: true });
    }

    // --- REHYDRATE ITEMS BEFORE APPLYING STATE ---
    if (playerData.inventory) {
        playerData.inventory = typeof window.rehydrateItemArray === 'function'
            ? window.rehydrateItemArray(playerData.inventory)
            : rehydratePlayerState(playerData);
    }

    if (playerData.bank) {
        playerData.bank = typeof window.rehydrateItemArray === 'function'
            ? window.rehydrateItemArray(playerData.bank)
            : (playerData.bank || []);
    }

    if (playerData.spireBackupInv) {
        playerData.spireBackupInv = typeof window.rehydrateItemArray === 'function'
            ? window.rehydrateItemArray(playerData.spireBackupInv)
            : (playerData.spireBackupInv || []);
    }

    // Merge everything into global gameState
    const fullPlayerData = {
        ...createDefaultPlayerState(),
        ...playerData
    };
    Object.assign(gameState.player, fullPlayerData);

    // Equipment slots must point to the specific objects in the inventory array
    if (gameState.player.equipment) {
        ['weapon', 'armor', 'offhand', 'accessory', 'ammo'].forEach(slot => {
            const invItem = gameState.player.inventory.find(i => i && i.slot === slot && i.isEquipped);
            if (invItem) {
                gameState.player.equipment[slot] = invItem;
            } else if (slot === 'offhand' || slot === 'accessory' || slot === 'ammo') {
                gameState.player.equipment[slot] = null;
            }
        });
    }

    recalculateDerivedStats();

    if (playerData.activeTreasure) {
        gameState.activeTreasure = playerData.activeTreasure;
        logMessage(`You recall a location marked on your map: (${gameState.activeTreasure.x}, ${-gameState.activeTreasure.y})`);
    } else {
        gameState.activeTreasure = null;
    }

    gameState.weather = playerData.weather || 'clear';
    gameState.mapMode = playerData.mapMode || 'overworld';
    gameState.overworldExit = playerData.overworldExit || null;

    // --- LOAD MULTIVERSE STATE & RESTORE MAP IDs ---
    gameState.currentRealm = playerData.currentRealm || 0;
    gameState.realmMutators = playerData.realmMutators || [];

    if (gameState.mapMode === 'dungeon') {
        gameState.currentCaveId = playerData.mapId;
        if (gameState.currentCaveId) {
            chunkManager.generateCave(gameState.currentCaveId);
            gameState.currentCaveTheme = chunkManager.caveThemes[gameState.currentCaveId];

            const baseEnemies = chunkManager.caveEnemies[gameState.currentCaveId] || [];
            gameState.instancedEnemies = JSON.parse(JSON.stringify(baseEnemies));
        } else {
            gameState.mapMode = 'overworld';
            gameState.player.x = playerData.overworldExit ? playerData.overworldExit.x : 0;
            gameState.player.y = playerData.overworldExit ? playerData.overworldExit.y : 0;
        }
    } else if (gameState.mapMode === 'castle') {
        gameState.currentCastleId = playerData.mapId;
        if (gameState.currentCastleId) {
            let layoutType = null;
            if (gameState.currentCastleId.includes('village')) layoutType = 'SAFE_HAVEN';
            else if (gameState.currentCastleId === 'castle_royal_prison') layoutType = 'ROYAL_PRISON';
            if (gameState.currentCastleId === 'player_camp') chunkManager.generateCampsite();
            else chunkManager.generateCastle(gameState.currentCastleId, layoutType);

            const baseCastleEnemies = chunkManager.castleEnemies?.[gameState.currentCastleId] || [];
            gameState.instancedEnemies = JSON.parse(JSON.stringify(baseCastleEnemies));
            gameState.friendlyNpcs = JSON.parse(JSON.stringify(chunkManager.friendlyNpcs?.[gameState.currentCastleId] || []));
        } else {
            gameState.mapMode = 'overworld';
            gameState.player.x = playerData.overworldExit ? playerData.overworldExit.x : 0;
            gameState.player.y = playerData.overworldExit ? playerData.overworldExit.y : 0;
        }
    }

    // Chunk Tracking
    const startChunkX = Math.floor(gameState.player.x / chunkManager.CHUNK_SIZE);
    const startChunkY = Math.floor(gameState.player.y / chunkManager.CHUNK_SIZE);
    lastPlayerChunkId = `${startChunkX},${startChunkY}`;

    // --- 1. LEGACY MIGRATION CHECK ---
    if (playerData.exploredChunks || playerData.foundLore || playerData.lootedTiles) {
        console.log("Migrating legacy map data to subcollections...");
        gameState.needsLegacyMapCleanup = true;
    }

    gameState.discoveredRegions = new Set(playerData.discoveredRegions || []);
    gameState.exploredChunks = new Set(playerData.exploredChunks || []);
    gameState.foundLore = new Set(playerData.foundLore || []);
    gameState.foundCodexEntries = new Set(playerData.foundCodexEntries || []);
    gameState.shopStates = playerData.shopStates || {};
    gameState.lootedTiles = new Map();

    const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;
    const now = Date.now();

    // --- 2. LOAD FROM SUBCOLLECTION ---
    playerRef.collection('map_data').get().then(snapshot => {
        snapshot.forEach(doc => {
            const data = doc.data();
            if (data.exploredChunks) data.exploredChunks.forEach(c => gameState.exploredChunks.add(c));
            if (data.foundLore) data.foundLore.forEach(l => gameState.foundLore.add(l));
            if (data.lootedTiles) {
                for (const [id, timestamp] of Object.entries(data.lootedTiles)) {
                    if (now - timestamp < TWENTY_FOUR_HOURS) {
                        gameState.lootedTiles.set(id, timestamp);
                    }
                }
            }
        });

        if (mapModal && !mapModal.classList.contains('hidden') && typeof renderWorldMap === 'function') {
            renderWorldMap();
        }
    }).catch(e => console.error("Failed to load map subcollection", e));

    // --- 3. POLYFILL LOOTED TILES API ---
    gameState.lootedTiles.add = function(key) { this.set(key, Date.now()); };
    gameState.lootedTiles.set = function(key, val) {
        Map.prototype.set.call(this, key, val);
        if (!gameState.pendingMapSaves) gameState.pendingMapSaves = { chunks: new Set(), lore: new Set(), looted: {} };
        gameState.pendingMapSaves.looted[key] = val;
    };
    gameState.lootedTiles.delete = function(key) {
        Map.prototype.delete.call(this, key);
        if (!gameState.pendingMapSaves) gameState.pendingMapSaves = { chunks: new Set(), lore: new Set(), looted: {} };
        gameState.pendingMapSaves.looted[key] = null;
    };

    // --- SETUP LISTENERS (Cleanly detach any previous instances first) ---
    if (sharedEnemiesListener) {
        sharedEnemiesListener();
        sharedEnemiesListener = null;
    }
    if (chatListener && activeChatRef) {
        activeChatRef.off('child_added', chatListener);
        chatListener = null;
        activeChatRef = null;
    }
    if (connectedListener) {
        rtdb.ref('.info/connected').off('value', connectedListener);
        connectedListener = null;
    }
    if (unsubscribeTimeListener) {
        unsubscribeTimeListener();
        unsubscribeTimeListener = null;
    }
    if (onlinePlayersListener) {
        rtdb.ref('onlinePlayers').off('value', onlinePlayersListener);
        onlinePlayersListener = null;
    }

    onlinePlayerRef = rtdb.ref(`onlinePlayers/${player_id}`);

    connectedListener = rtdb.ref('.info/connected').on('value', (snap) => {
        if (snap.val() === true) {
            const stateToSet = {
                x: gameState.player.x,
                y: gameState.player.y,
                health: gameState.player.health,
                maxHealth: gameState.player.maxHealth,
                mapMode: gameState.mapMode,
                mapId: gameState.currentCaveId || gameState.currentCastleId || null,
                email: auth.currentUser ? auth.currentUser.email : "Traveler",
                currentRealm: gameState.currentRealm || 0
            };
            onlinePlayerRef.set(stateToSet);
            onlinePlayerRef.onDisconnect().remove();
        }
    });

    unsubscribeTimeListener = db.collection('world').doc('time').onSnapshot((doc) => {
        if (doc.exists) {
            const serverTime = doc.data();
            gameState.time.day = serverTime.day;
            gameState.time.hour = serverTime.hour;
            gameState.time.minute = serverTime.minute;
            renderTime();
            render();
        }
    });

    onlinePlayersListener = rtdb.ref('onlinePlayers').on('value', (snapshot) => {
        const newOtherPlayers = snapshot.val() || {};
        if (newOtherPlayers[player_id]) {
            delete newOtherPlayers[player_id];
        }
        otherPlayers = newOtherPlayers;
        render();
    });

    // --- START ENEMY CHUNK LISTENER ---
    if (gameState.mapMode === 'overworld' && typeof EnemyNetworkManager !== 'undefined') {
        EnemyNetworkManager.syncChunks(gameState.player.x, gameState.player.y);
    }

    gameState.initialEnemiesLoaded = true;

    // --- PROTECTED SNAPSHOT LISTENER ---
    unsubscribePlayerListener = playerRef.onSnapshot({ includeMetadataChanges: true }, (doc) => {
        if (doc.metadata.hasPendingWrites || gameState.mapMode || isProcessingMove) {
            return;
        }
        if (doc.exists) {
            const data = doc.data();
            const statsToSync = ['coins', 'xp', 'level', 'statPoints'];
            statsToSync.forEach(stat => {
                if (data[stat] !== undefined) gameState.player[stat] = data[stat];
            });
            renderStats();
        }
    });

    // --- BUFFER FOR BURST CHAT MESSAGES ---
    let pendingChatMessages = [];

    activeChatRef = rtdb.ref('chat').orderByChild('timestamp').limitToLast(50);
    chatListener = activeChatRef.on('child_added', (snapshot) => {
        const message = snapshot.val();
        if (!message) return;

        const msgNow = Date.now();
        if (msgNow - message.timestamp < 5000) {
            if (message.senderId === player_id) {
                gameState.player.chatBubble = message.message;
                gameState.player.chatTimer = msgNow + 5000;
            } else if (otherPlayers[message.senderId]) {
                otherPlayers[message.senderId].chatBubble = message.message;
                otherPlayers[message.senderId].chatTimer = msgNow + 5000;
            }
        }

        const messageDiv = document.createElement('div');
        const date = new Date(message.timestamp);
        const timeString = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        const timeSpan = document.createElement('span');
        timeSpan.className = "muted-text text-xs";
        timeSpan.textContent = `[${timeString}] `;

        const nameStrong = document.createElement('strong');
        if (message.senderId === player_id) nameStrong.className = "highlight-text";
        const safeName = escapeHtml(message.email ? message.email.split('@')[0] : "Unknown");
        nameStrong.textContent = `${safeName}: `;

        const msgSpan = document.createElement('span');
        const safeBody = escapeHtml(message.message);
        const formattedBody = safeBody
            .replace(/{red:(.*?)}/g, '<span class="text-red-500">$1</span>')
            .replace(/{blue:(.*?)}/g, '<span class="text-blue-400">$1</span>')
            .replace(/{gold:(.*?)}/g, '<span class="text-yellow-500 font-bold">$1</span>')
            .replace(/{cyan:(.*?)}/g, '<span class="text-cyan-400">$1</span>')
            .replace(/{purple:(.*?)}/g, '<span class="text-purple-400">$1</span>');

        msgSpan.innerHTML = formattedBody;
        messageDiv.appendChild(timeSpan);
        messageDiv.appendChild(nameStrong);
        messageDiv.appendChild(msgSpan);

        pendingChatMessages.push(messageDiv);

        if (window.chatRenderTimer) clearTimeout(window.chatRenderTimer);

        window.chatRenderTimer = setTimeout(() => {
            if (pendingChatMessages.length === 0) return;

            const fragment = document.createDocumentFragment();
            for (let i = pendingChatMessages.length - 1; i >= 0; i--) {
                fragment.appendChild(pendingChatMessages[i]);
            }

            chatMessages.prepend(fragment);
            pendingChatMessages = [];

            let removedCount = 0;
            while (chatMessages.children.length > 50) {
                const staleNode = chatMessages.lastChild;
                staleNode.innerHTML = '';
                chatMessages.removeChild(staleNode);
                removedCount++;
            }

            const isScrolledToBottom = chatMessages.scrollHeight - chatMessages.clientHeight <= chatMessages.scrollTop + 10;
            if (isScrolledToBottom || removedCount > 0) {
                chatMessages.scrollTop = chatMessages.scrollHeight;
            }
        }, 50);
    });

    // --- PRE-WARM DATA LOADING ---
    const waitForWorldData = new Promise((resolve) => {
        if (gameState.mapMode === 'overworld') {
            const cX = Math.floor(gameState.player.x / chunkManager.CHUNK_SIZE);
            const cY = Math.floor(gameState.player.y / chunkManager.CHUNK_SIZE);

            let chunksLoaded = 0;
            const RADIUS = 3;
            const totalChunks = Math.pow((RADIUS * 2) + 1, 2);

            for (let y = -RADIUS; y <= RADIUS; y++) {
                for (let x = -RADIUS; x <= RADIUS; x++) {
                    const targetX = cX + x;
                    const targetY = cY + y;

                    chunkManager.getTile(targetX * chunkManager.CHUNK_SIZE, targetY * chunkManager.CHUNK_SIZE);

                    chunkManager.listenToChunkState(targetX, targetY, () => {
                        chunksLoaded++;
                        if (chunksLoaded === totalChunks) resolve();
                    });
                }
            }
            // Failsafe timeout so a dropped RTDB connection never freezes the loading screen
            setTimeout(resolve, 2500);
        } else {
            resolve();
        }
    });

    const waitForEnemies = new Promise((resolve) => {
        if (gameState.mapMode === 'overworld' && typeof EnemyNetworkManager !== 'undefined') {
            EnemyNetworkManager.syncChunks(gameState.player.x, gameState.player.y);
            setTimeout(resolve, 400);
        } else {
            resolve();
        }
    });

    Promise.all([waitForWorldData, waitForEnemies]).then(() => {
        if (gameState.mapMode === 'overworld') {
            wakeUpNearbyEnemies();

            const currentTile = chunkManager.getTile(gameState.player.x, gameState.player.y);
            const blockedTiles = ['^', '▓', '▒', '🧱'];
            if (!gameState.player.isBoating && !gameState.player.isSailing && (currentTile === '~' || currentTile === '≈')) {
                blockedTiles.push('~', '≈');
            }

            if (blockedTiles.includes(currentTile)) {
                console.warn("Player loaded inside obstacle. Finding safe spot...");
                let found = false;
                for (let r = 1; r <= 5; r++) {
                    if (found) break;
                    for (let dy = -r; dy <= r; dy++) {
                        for (let dx = -r; dx <= r; dx++) {
                            const tx = gameState.player.x + dx;
                            const ty = gameState.player.y + dy;
                            const t = chunkManager.getTile(tx, ty);
                            if (['.', 'F', 'd', 'D'].includes(t)) {
                                gameState.player.x = tx;
                                gameState.player.y = ty;
                                gameState.player.visualX = tx;
                                gameState.player.visualY = ty;
                                found = true;
                                logMessage("{gray:You woke up in a safer spot.}");
                                triggerDebouncedSave({ x: tx, y: ty });
                                break;
                            }
                        }
                        if (found) break;
                    }
                }

                if (!found) {
                    gameState.player.x = 0;
                    gameState.player.y = 0;
                    gameState.player.visualX = 0;
                    gameState.player.visualY = 0;
                    gameState.currentRealm = 0;
                    gameState.realmMutators = [];
                    logMessage("{red:The terrain collapsed around you. You awaken back at the Safe Haven.}");
                    triggerDebouncedSave({ x: 0, y: 0, currentRealm: 0, realmMutators: [] });
                }
            }
        }

        setTimeout(() => {
            renderStats();
            renderEquipment();
            renderTime();
            resizeCanvas();
            renderHotbar();
            renderInventory();

            gameState.mapDirty = true;
            render();

            canvas.style.visibility = 'visible';
            syncPlayerState();

            logMessage(`Welcome back, ${gameState.player.className || playerData.background || 'adventurer'} of level ${gameState.player.level}.`);
            updateRegionDisplay();
            updateExploration();

            if (typeof window.AntiCheat !== 'undefined') {
                window.AntiCheat.setLastState(gameState.player);
            }

            if (loadingIndicator) loadingIndicator.classList.add('hidden');

            if (!areGlobalListenersInitialized) {
                console.log("Initializing Global UI Listeners...");

                if (typeof initShopListeners === 'function') initShopListeners();
                if (typeof initSpellbookListeners === 'function') initSpellbookListeners();
                if (typeof initInventoryListeners === 'function') initInventoryListeners();
                if (typeof initSkillbookListeners === 'function') initSkillbookListeners();
                if (typeof initQuestListeners === 'function') initQuestListeners();
                if (typeof initCraftingListeners === 'function') initCraftingListeners();
                if (typeof initSkillTrainerListeners === 'function') initSkillTrainerListeners();
                if (typeof initMobileControls === 'function') initMobileControls();
                if (typeof initSettingsListeners === 'function') initSettingsListeners();
                if (typeof initStashListeners === 'function') initStashListeners();
                if (typeof initEnchantingListeners === 'function') initEnchantingListeners();
                if (typeof initCollectionsListeners === 'function') initCollectionsListeners();

                areGlobalListenersInitialized = true;
            } else {
                const mobileContainer = document.getElementById('mobileControls');
                if (mobileContainer) mobileContainer.classList.remove('hidden');
            }
        }, 100);
    });
}

auth.onAuthStateChanged((user) => {
    if (user) {
        const savedTheme = localStorage.getItem('theme');
        const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        if (savedTheme) applyTheme(savedTheme);
        else if (prefersDark) applyTheme('dark');
        else applyTheme('light');

        gameContainer.classList.add('hidden');
        initCharacterSelect(user);
    } else {
        authContainer.classList.remove('hidden');
        gameContainer.classList.add('hidden');
        characterSelectModal.classList.add('hidden');
        player_id = null;
        if (onlinePlayerRef) onlinePlayerRef.remove();
        if (unsubscribePlayerListener) {
            unsubscribePlayerListener();
            unsubscribePlayerListener = null;
        }
        Object.values(worldStateListeners).forEach(unsubscribe => unsubscribe());
        worldStateListeners = {};
        clearSessionState();
        console.log("No user is signed in.");
    }
});

let lastFrameTime = 0;
let timeSinceLastDraw = 0;
const FPS_CAP = 1000 / 60; // 16.6ms per frame (60 FPS)

function gameLoop(timestamp) {
    if (!lastFrameTime) lastFrameTime = timestamp;
    const rawDt = timestamp - lastFrameTime;
    lastFrameTime = timestamp;

    timeSinceLastDraw += rawDt;

    if (timeSinceLastDraw < FPS_CAP) {
        requestAnimationFrame(gameLoop);
        return;
    }

    const dt = timeSinceLastDraw / 1000;
    const safeDt = Math.min(dt, 0.1);
    timeSinceLastDraw = 0;

    // --- 1. LERP THE PLAYER CAMERA ---
    const p = gameState.player;
    if (p.visualX === undefined) p.visualX = p.x;
    if (p.visualY === undefined) p.visualY = p.y;

    if (Math.abs(p.x - p.visualX) > 2 || Math.abs(p.y - p.visualY) > 2) {
        p.visualX = p.x;
        p.visualY = p.y;
        gameState.lastStartX = null;
    }

    p.visualX += (p.x - p.visualX) * 8 * safeDt;
    p.visualY += (p.y - p.visualY) * 8 * safeDt;

    // 2. Update Particles smoothly
    if (typeof ParticleSystem !== 'undefined') ParticleSystem.update();

    // --- REAL-TIME MMO AI ---
    if (typeof runSharedAiTurns === 'function') runSharedAiTurns();
    if (typeof runLocalAiTurns === 'function') runLocalAiTurns();

    // --- REAL-TIME PLAYER AUTO-TICK (Properly awaited lock!) ---
    const validModes = ['overworld', 'underworld', 'dungeon', 'castle'];
    if (validModes.includes(gameState.mapMode)) {
        const now = Date.now();
        if (!window._lastAutoTickTime) window._lastAutoTickTime = now;

        if (now - window._lastAutoTickTime > 1200) {
            window._lastAutoTickTime = now;

            if (typeof _modalCache !== 'undefined' && !_modalCache.isAnyOpen() && gameState.player.health > 0) {
                if (!gameState.isAiming && typeof endPlayerTurn === 'function' && !isProcessingMove) {
                    isProcessingMove = true;
                    Promise.resolve(endPlayerTurn({ isAutoTick: true }))
                        .catch(err => console.error("Auto-tick error:", err))
                        .finally(() => { isProcessingMove = false; });
                }
            }
        }
    }

    // 3. Process Input Queue
    let currentCooldown = ACTION_COOLDOWN;

    if (gameState.player.isMounted && gameState.player.companion) {
        const mountTile = gameState.player.companion.tile;
        if (['w', '🐺', '🦌'].includes(mountTile)) {
            currentCooldown = 75;
        } else if (['🦖'].includes(mountTile)) {
            currentCooldown = 90;
        } else {
            currentCooldown = 110;
        }
    }

    if (!isProcessingMove && window.inputQueue && window.inputQueue.length > 0 && Date.now() - window.lastActionTime >= currentCooldown) {
        const key = window.inputQueue.shift();
        handleInput(key);
    }

    // 4. Smart Rendering
    if (gameState.mapMode) {
        let needsRender = false;

        if (Math.abs(p.x - p.visualX) > 0.01 || Math.abs(p.y - p.visualY) > 0.01) {
            needsRender = true;
        } else {
            if (p.visualX !== p.x || p.visualY !== p.y) {
                p.visualX = p.x;
                p.visualY = p.y;
                needsRender = true;
            }
        }

        if (typeof ParticleSystem !== 'undefined' && ParticleSystem.activeParticles.length > 0) {
            needsRender = true;
        }

        if (gameState.visibleAnimatedTiles && gameState.visibleAnimatedTiles.length > 0) {
            needsRender = true;
        }

        if (gameState.mapMode === 'overworld' && gameState.weather !== 'clear' && (gameState.player.weatherIntensity || 0) > 0) {
            needsRender = true;
        }

        if (gameState.screenShake > 0 || gameState.isAiming) {
            needsRender = true;
        }

        if (gameState.mapDirty) {
            needsRender = true;
        }

        if (needsRender) {
            render();
        }
    }

    requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);

// ==========================================
// AUTO-SAVE & LIFECYCLE MANAGEMENT
// ==========================================

function emergencySave() {
    if (typeof player_id === 'undefined' || !player_id || !playerRef || typeof gameState === 'undefined' || !gameState.player) return;

    // Force-flush both live player state and pending map subcollection sectors cleanly
    // without dumping massive exploredChunks/lootedTiles/foundLore onto the root document.
    flushPendingSave({ _forceManualSave: true });
}

window.addEventListener('beforeunload', () => {
    emergencySave();
});

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && typeof player_id !== 'undefined' && player_id) {
        console.log("App backgrounded. Forcing emergency save to local cache...");
        emergencySave();

        if (typeof onlinePlayerRef !== 'undefined' && onlinePlayerRef) {
            onlinePlayerRef.remove().catch(() => {});
        }
    } else if (document.visibilityState === 'visible' && typeof player_id !== 'undefined' && player_id) {
        if (typeof syncPlayerState === 'function') {
            syncPlayerState();
        }
    }
});

const mainMenuBtn = document.getElementById('mainMenuButton');
if (mainMenuBtn) {
    mainMenuBtn.onclick = () => {
        location.reload();
    };
}
// --- END OF FILE script.js ---
