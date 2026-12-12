// ==========================================
// --- SHARED MODULE UI & GAME STATES ---
// ==========================================

let visitedSectors;

let playerActiveBounty = null;
let currentStationBounties = []; // Temporarily holds the bounties available at the current station

let currentStationRecruits = null;

function _scriptEscapeHtml(value) {
    if (typeof UI !== 'undefined' && typeof UI.escapeHtml === 'function') return UI.escapeHtml(value);
    return String(value === undefined || value === null ? "" : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

let miningInterval = null;
let miningPos = 0;
let miningDir = 1;
let miningSweetSpot = { start: 40, end: 60 }; 
let anomalyContext = null;

let boardingContext = null;

let selectedCargoIndex = -1;

let cachedAccentColor = '#00E0E0';

let activeEnemies = []; 
let activeComets = []; 

let activePlayerDrones = []; 

// --- RESCUE TRACKING ---
let isAwaitingRescue = false;
let rescueTargetStation = null;
let rescueFeePaid = 0;
let freebieUsed = false;

let activeDistressCalls = [];

// --- AMBIENT TRAFFIC SYSTEM ---
let activeNPCs = [];

// Universal Helper Function to fetch any piece of data safely
function getDef(category, id) {
    if (!GameRegistry[category]) return null;
    return GameRegistry[category][id] || null;
}

// --- COLONY BUILDER STATE ---
let playerHasColonyCharter = false; 

// Dictionary to store multiple colonies
let playerColonies = {};

// --- CORE SYSTEM LISTENERS ---
// Whenever cargo changes, automatically recalculate the load and update the UI
GameBus.on('CARGO_MODIFIED', () => {
    // 1. Calculate actual cargo weight using the database values
    currentCargoLoad = 0;
    for (const cID in playerCargo) {
        if (playerCargo[cID] > 0) {
            const itemData = typeof COMMODITIES !== 'undefined' ? COMMODITIES[cID] : null;
            const weightPerUnit = itemData && itemData.weight !== undefined ? itemData.weight : 1;
            
            currentCargoLoad += (playerCargo[cID] * weightPerUnit);
        }
    }
    
    // 2. The Invisible Quest Hooks & Lore Unlocks
    // If they have the charter in their hold, but haven't formally started the quest:
    if (playerCargo["COLONY_CHARTER"] > 0 && !playerHasColonyCharter) {
        playerHasColonyCharter = true;
        
        // Fire off the ceremonial Pioneer notifications!
        if (typeof showToast === 'function') showToast("CONCORD PIONEER STATUS GRANTED", "success");
        logMessage("<span style='color:var(--gold-text); font-weight:bold;'>QUEST UPDATE:</span> You are now a legally recognized Pioneer of the Concord Dominion. Find a habitable world to establish your settlement.");
        if (typeof soundManager !== 'undefined' && soundManager.playBuy) soundManager.playBuy();
        
        // Unlock the lore!
        unlockLoreEntry("TECH_COLONY_CHARTER");
    }

    // Check for Encrypted Engrams
    if (playerCargo["ENCRYPTED_ENGRAM"] > 0 && typeof discoveredLoreEntries !== 'undefined' && !discoveredLoreEntries.has("COMMODITY_ENCRYPTED_ENGRAM")) {
        unlockLoreEntry("COMMODITY_ENCRYPTED_ENGRAM");
    }

    // 3. Update the UI
    GameBus.emit('UI_REFRESH_REQUESTED');
});

// --- NEW GAMEBUS LISTENERS ---

// 1. Centralized XP Handler
GameBus.on('XP_GAINED', (amount) => {
    if (amount <= 0) return;
    
    playerXP += amount;
    
    // Automatically check for level up
    if (typeof checkLevelUp === 'function') checkLevelUp();
    
    // Auto-refresh the UI
    GameBus.emit('UI_REFRESH_REQUESTED');
});

// 2. Centralized Damage Handler
GameBus.on('HULL_DAMAGED', (data) => {
    // data = { amount: 15, reason: "Asteroid Collision" }
    playerHull -= data.amount;
    
    // Trigger all the universal juice (screen shake, sounds, red flash)
    if (typeof triggerDamageEffect === 'function') triggerDamageEffect();
    if (typeof triggerHaptic === 'function') triggerHaptic([100, 50, 100]);
    
    // Death Check
    if (playerHull <= 0) {
        if (typeof triggerGameOver === 'function') {
            triggerGameOver(data.reason || "Catastrophic Hull Breach");
        }
    } else {
        GameBus.emit('UI_REFRESH_REQUESTED');
    }
});

// 3. Centralized Healing Handler
GameBus.on('HULL_REPAIRED', (amount) => {
    playerHull = Math.min(MAX_PLAYER_HULL, playerHull + amount);
    GameBus.emit('UI_REFRESH_REQUESTED');
});

// Whenever vitals, credits, or stats change, refresh the UI
let _uiUpdatePending = false;
GameBus.on('UI_REFRESH_REQUESTED', () => {
    if (!_uiUpdatePending) {
        _uiUpdatePending = true;
        // Wait until the browser is ready to draw the next frame, then update the UI ONCE.
        requestAnimationFrame(() => {
            if (typeof renderUIStats === 'function') renderUIStats();
            _uiUpdatePending = false;
        });
    }
});

// --- NPC CREW SYSTEM GLOBALS ---
let playerCrew = []; 
const MAX_CREW = 3;

// The unique sidekicks available in the galaxy
const CREW_DATABASE = {
    "JAX_VANE": { id: "JAX_VANE", name: "Jax Vane", role: "Gunner", cost: 1500, icon: "🎯", desc: "Ex-pirate with a steady hand. Adds +15% to all ship weapon damage.", perk: "COMBAT_DAMAGE" },
    "ELARA_VOSS": { id: "ELARA_VOSS", name: "Elara Voss", role: "Smuggler", cost: 2000, icon: "🪙", desc: "Smooth talker with underworld ties. Negotiates 10% better prices at all markets.", perk: "TRADE_BONUS" },
    "KORG_MAH": { id: "KORG_MAH", name: "Korg'Mah", role: "Mechanic", cost: 1800, icon: "🔧", desc: "A rugged K'tharr engineer. Passively repairs hull damage while you travel.", perk: "PASSIVE_REPAIR" },
    "T3_SPARK": { id: "T3_SPARK", name: "T3-Spark", role: "Science Bot", cost: 2500, icon: "🤖", desc: "Advanced automated logic core. Increases fuel scooping yields by 20%.", perk: "SCOOP_BONUS" }
};

const ECLIPSE_MERCENARIES = [
    { 
        id: "MERC_VOIDFANG", name: "Kaelen 'Voidfang'", role: "Enforcer", cost: 4500, 
        desc: "Brutal, highly illegal combat augmentations. Will shoot first and ask questions never.", 
        stats: { damageBonus: 12 }, 
        drawback: { type: "STEAL_CREDITS", chance: 0.1, amount: 250 } 
    },
    { 
        id: "MERC_GHOST", name: "The Ghost", role: "Evasion Pilot", cost: 6000, 
        desc: "Can outfly a Concord tracking missile. Known to occasionally 'misplace' cargo.", 
        stats: { evasionBonus: 0.25 }, 
        drawback: { type: "STEAL_CARGO", chance: 0.05, amount: 2 } 
    }
];

// ==========================================
// --- CENTRALIZED GAME REGISTRY ---
// ==========================================

// Bundles all hardcoded data files into a single accessible engine object.
// This allows for easy modding, expansions, and data lookups.

const GameRegistry = {
    ships: typeof SHIP_CLASSES !== 'undefined' ? SHIP_CLASSES : {},
    items: typeof COMMODITIES !== 'undefined' ? COMMODITIES : {}, // Note: Check if your items.js uses COMMODITIES or LOOT_TABLES
    lore: typeof LORE_DATABASE !== 'undefined' ? LORE_DATABASE : {},
    perks: typeof PERKS_DATABASE !== 'undefined' ? PERKS_DATABASE : {},
    biomes: typeof PLANET_BIOMES !== 'undefined' ? PLANET_BIOMES : {},
    locations: typeof LOCATIONS_DATA !== 'undefined' ? LOCATIONS_DATA : {},
    rumors: typeof RUMORS !== 'undefined' ? RUMORS : [],
    crew: typeof CREW_DATABASE !== 'undefined' ? CREW_DATABASE : {}
};

// --- COMPONENT SYNERGY GLOBALS ---
let activeSynergy = null;

const SYNERGIES_DATABASE = {
    "CONCORD": { id: "CONCORD", name: "Concord Authority", req: 3, desc: "+20 Max Shields", effect: () => { MAX_SHIELDS += 20; } },
    "KTHARR": { id: "KTHARR", name: "K'tharr Blood-Iron", req: 3, desc: "+5 Weapon Damage", effect: () => { PLAYER_ATTACK_DAMAGE += 5; } },

    "ECLIPSE": {
        id: "ECLIPSE",
        name: "Eclipse Shadow",
        req: 3,
        desc: "+15% Evasion",
        effect: () => { PLAYER_EVASION = Math.min(0.85, (PLAYER_EVASION || 0) + 0.15); }
    },
    
    "FRONTIER": { id: "FRONTIER", name: "Scrapper's Luck", req: 3, desc: "+50 Max Fuel", effect: () => { MAX_FUEL += 50; } }
};

// Helper function to easily check if we have a specific crew member perk active
function hasCrewPerk(perkName) {
    return playerCrew.some(c => c.perk === perkName);
}

// A sector resets after this much "time" has passed since you last touched it.
// 50.0 stardate units is roughly 5000 moves or several jumps.
const RESOURCE_RESPAWN_TIME = 50.0;

let playerPerks = new Set(); // Stores IDs like "DEEP_CORE_MINING"

// --- ECONOMY GLOBALS ---
let activeMarketTrend = null; // Stores the current "Hot Tip" { station: "Name", item: "ID", expiry: 0 }

 // --- PARTICLE SYSTEM GLOBALS ---
let activeParticles = [];
let lastParticleTime = 0;
let particleAnimationId = null;

let floatingTexts = [];

function spawnFloatingText(x, y, text, color) {
    floatingTexts.push({ x: x + 0.5, y: y + 0.5, text, color, life: 1.0, offsetY: 0 });
    if (!particleAnimationId) animateParticles();
}

function getThemeColor(varName, fallback) {
    return getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || fallback;
}

/**
 * Spawns subtle particles at a specific world coordinate.
 * @param {number} x - World Grid X
 * @param {number} y - World Grid Y
 * @param {string} type - 'thruster', 'mining', 'explosion', 'gain'
 * @param {object} dir - Optional direction vector {x, y} for thrusters
 */

function spawnParticles(x, y, type, dir = { x: 0, y: 0 }) {
    let count = 0;
    let color = '#FFF';
    let speed = 0.1;
    let life = 1.0; // 1.0 = 100% opacity start

    // Center the particle on the tile
    const startX = x + 0.5;
    const startY = y + 0.5;

    switch (type) {
        case 'thruster':
            count = 3; 
            color = '#88CCFF'; // Cyan-ish engine glow
            speed = 0.05;
            break;
        case 'mining':
            count = 5;
            color = '#AAAAAA'; // Grey dust
            speed = 0.1;
            break;
        case 'explosion':
            count = 8;
            color = '#FF5555'; // Red sparks
            speed = 0.2;
            break;
        case 'gain':
            count = 6;
            color = '#FFFF00'; // Gold/Credit glint
            speed = 0.15;
            break;
    }

    for (let i = 0; i < count; i++) {
        // Random spread
        const angle = Math.random() * Math.PI * 2;
        let velX = Math.cos(angle) * speed * Math.random();
        let velY = Math.sin(angle) * speed * Math.random();

        // If thruster, push opposite to movement direction
        if (type === 'thruster') {
            velX = (dir.x * -0.1) + (Math.random() * 0.05 - 0.025);
            velY = (dir.y * -0.1) + (Math.random() * 0.05 - 0.025);
        }

        activeParticles.push({
            x: startX,
            y: startY,
            vx: velX,
            vy: velY,
            life: 1.0,
            decay: 0.02 + Math.random() * 0.03, // Fade speed
            color: color,
            size: Math.random() < 0.5 ? 2 : 1 // Minimalist pixels
        });
    }

    // Start the animation loop if it's not running
    if (!particleAnimationId) {
        animateParticles();
    }
}

function animateParticles() {
    // Stop the loop if there are no particles, no pulse, AND no floating text
    if (activeParticles.length === 0 && !sensorPulseActive && floatingTexts.length === 0) {
        particleAnimationId = null;
        if (currentGameState === GAME_STATES.GALACTIC_MAP) render(); 
        return;
    }

    // --- THE FIX: KILL LOOP IF NOT ON MAP ---
    if (currentGameState !== GAME_STATES.GALACTIC_MAP) {
        particleAnimationId = null; 
        return; 
    }

    // Update Particles (Movement & Decay)
    for (let i = activeParticles.length - 1; i >= 0; i--) {
        const p = activeParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;

        if (p.life <= 0) {
            activeParticles.splice(i, 1);
        }
    }

    render(); 
    particleAnimationId = requestAnimationFrame(animateParticles);
}

 const chunkManager = {
     CHUNK_SIZE: 16,
     loadedChunks: {},
     staticLocations: new Map(),

     // --- Performance Optimization: Cache the last accessed chunk ---
     // This prevents thousands of string key generations/lookups per frame during rendering.
     lastChunkKey: null,
     lastChunkRef: null,

     initializeStaticLocations() {
         this.staticLocations.clear();
         
         if (typeof LOCATIONS_DATA === 'undefined') {
             console.warn("locations.js failed to load or is missing.");
             return; 
         }

         // 👇 FIX: Scrub any procedural outposts leaking over from previously loaded saves/seeds!
         for (const key in LOCATIONS_DATA) {
             if (LOCATIONS_DATA[key].isProcedural) {
                 delete LOCATIONS_DATA[key];
             }
         }

         for (const name in LOCATIONS_DATA) {
             const location = LOCATIONS_DATA[name];
             
             // DEEP CLONE nested arrays/objects (like 'sells' and 'buys') 
             // so trading doesn't permanently deplete the master file across save slots!
             const deepClonedData = JSON.parse(JSON.stringify(location));
             
             // Restore any functions that JSON.parse stripped out (like Alien Obelisk interactions)
             for (const prop in location) {
                 if (typeof location[prop] === 'function') {
                     deepClonedData[prop] = location[prop];
                 }
             }

             const key = `${deepClonedData.coords.x},${deepClonedData.coords.y}`;
             this.staticLocations.set(key, {
                 name,
                 ...deepClonedData
             });
         }
     },

     generateChunk(chunkX, chunkY) {
         const chunkKey = `${chunkX},${chunkY}`;
         let chunkData = Array.from({
             length: this.CHUNK_SIZE
         }, () => Array(this.CHUNK_SIZE).fill(null));

         const representativeWorldX = chunkX * this.CHUNK_SIZE;
         const representativeWorldY = chunkY * this.CHUNK_SIZE;
         const sectorX = Math.floor(representativeWorldX / SECTOR_SIZE);
         const sectorY = Math.floor(representativeWorldY / SECTOR_SIZE);
         const sectorName = generateSectorName(sectorX, sectorY);

         let starChance = STAR_SPAWN_CHANCE;
         let asteroidChance = ASTEROID_SPAWN_CHANCE;
         let nebulaChance = 0.0; // Start at 0, only add in nebula sectors

         if (sectorName.includes("Belt") || sectorName.includes("Fields") || sectorName.includes("Reach")) {
             asteroidChance = ASTEROID_BELT_CHANCE;
         } else if (sectorName.includes("Nebula") || sectorName.includes("Veil") || sectorName.includes("Shroud")) {
             nebulaChance = NEBULA_SPAWN_CHANCE;
             starChance = STAR_SPAWN_CHANCE / 2;
         } else if (sectorName.includes("Badlands") || sectorName.includes("Peril") || sectorName.includes("Hazard")) {
             asteroidChance = 0.025;
         }

         for (let y = 0; y < this.CHUNK_SIZE; y++) {
             for (let x = 0; x < this.CHUNK_SIZE; x++) {
                 const worldX = chunkX * this.CHUNK_SIZE + x;
                 const worldY = chunkY * this.CHUNK_SIZE + y;
                 const locationKey = `${worldX},${worldY}`;

                 // NEW: SPAWN NEXUS ---
                 if (mystery_first_nexus_location && 
                     worldX === mystery_first_nexus_location.x && 
                     worldY === mystery_first_nexus_location.y) {
                     
                     chunkData[y][x] = {
                         char: NEXUS_CHAR_VAL,
                         type: 'nexus',
                         name: "The First Nexus",
                         activated: mystery_nexus_activated
                     };
                     continue; // Skip standard generation for this tile
                 }

                 if (this.staticLocations.has(locationKey)) {
                     const location = this.staticLocations.get(locationKey);
                     chunkData[y][x] = {
                         ...location,       
                         // 🚨 Prioritize custom characters over the type string!
                         char: location.char || location.displayChar || location.type, 
                         type: 'location'   
                     };
                 } else {
                     let tile = EMPTY_SPACE_CHAR_VAL;
                     const tileSeed = WORLD_SEED ^ (worldX * 73856093) ^ (worldY * 19349663);

                     if (seededRandom(tileSeed) < starChance) {
                         tile = {
                             char: STAR_CHAR_VAL,
                             type: 'star',
                             richness: seededRandom(tileSeed + 1),
                             scoopedThisVisit: false
                         };
                     } else if (seededRandom(tileSeed + 2) < asteroidChance) {
                         tile = {
                             char: ASTEROID_CHAR_VAL,
                             type: 'asteroid',
                             density: seededRandom(tileSeed + 3),
                             minedThisVisit: false
                         };
                     } else if (seededRandom(tileSeed + 4) < nebulaChance) {
                         tile = {
                             char: NEBULA_CHAR_VAL,
                             type: 'nebula'
                         };
                    } else if (seededRandom(tileSeed + 10) < 0.0005) { // Extremely rare
                        tile = {
                            char: PIRATE_BASE_CHAR_VAL,
                            type: 'location',
                            name: "Hidden Cartel Outpost",
                            isPirateBase: true,
                            cleared: false
                        };
                     } else if (seededRandom(tileSeed + 5) < WORMHOLE_SPAWN_CHANCE) {
                         tile = {
                             char: WORMHOLE_CHAR_VAL,
                             type: 'wormhole'
                         };
                     } else if (seededRandom(tileSeed + 6) < OUTPOST_SPAWN_CHANCE) {
                        const outpostSeed = tileSeed + 7;
                        const outpostName = `Outpost ${String.fromCharCode(65 + Math.floor(seededRandom(outpostSeed) * 26))}-${Math.floor(seededRandom(outpostSeed+1) * 999)}`;
                        
                        // 1. Create the Map Tile
                        tile = {
                            char: OUTPOST_CHAR_VAL,
                            type: 'location',
                            name: outpostName,
                            faction: "INDEPENDENT",
                            isMajorHub: false,
                            sells: [{
                                id: "FUEL_CELLS",
                                priceMod: 1.5,
                                stock: 20 + Math.floor(seededRandom(outpostSeed + 2) * 30)
                            }, {
                                id: "TECH_PARTS",
                                priceMod: 1.3,
                                stock: 5 + Math.floor(seededRandom(outpostSeed + 3) * 10)
                            }],
                            buys: [{
                                id: "MINERALS",
                                priceMod: 0.9,
                                stock: 30 + Math.floor(seededRandom(outpostSeed + 4) * 50)
                            }, {
                                id: "FOOD_SUPPLIES",
                                priceMod: 0.8,
                                stock: 20 + Math.floor(seededRandom(outpostSeed + 5) * 40)
                            }],
                            scanFlavor: "A small, automated independent outpost. It offers basic supplies at a markup and buys local resources."
                        };

                        // 2. Register in Global LOCATIONS_DATA
                        // This makes the outpost valid for Cantina Rumors and Delivery Missions!
                        if (typeof LOCATIONS_DATA !== 'undefined' && !LOCATIONS_DATA[outpostName]) {
                            LOCATIONS_DATA[outpostName] = {
                                coords: { x: worldX, y: worldY },
                                type: OUTPOST_CHAR_VAL, // Matches structure in locations.js
                                isMajorHub: false,
                                faction: "INDEPENDENT",
                                sells: tile.sells, // Reference the same trade data
                                buys: tile.buys,
                                scanFlavor: tile.scanFlavor,
                                isProcedural: true // 👇 FIX: Tag as procedural so it can be scrubbed on new game/seed!
                            };
                            this.staticLocations.set(locationKey, tile);
                        }

                    } else if (seededRandom(tileSeed + 8) < ANOMALY_SPAWN_CHANCE) {
                         tile = {
                             char: ANOMALY_CHAR_VAL,
                             type: 'anomaly',
                             subtype: 'unstable warp pocket',
                             studied: false
                         };
                     } else if (seededRandom(tileSeed + 9) < DERELICT_SPAWN_CHANCE) {
                         tile = {
                             char: DERELICT_CHAR_VAL,
                             type: 'derelict',
                             studied: false
                         };
                     }
                    // Check if we have saved changes for this specific coordinate
                    const deltaKey = `${worldX},${worldY}`;
                    if (worldStateDeltas[deltaKey]) {
                        // [FIX]: Convert primitive string to an object before merging
                        if (typeof tile === 'string') {
                            tile = { char: tile };
                        }
                        // Merge the saved flags into the generated tile
                        Object.assign(tile, worldStateDeltas[deltaKey]);
                    }
                    chunkData[y][x] = tile;
                 }
             }
         }
         this.loadedChunks[chunkKey] = chunkData;
         return chunkData;
     },

     pruneChunks(playerChunkX, playerChunkY) {
         const MAX_CHUNK_DIST = 7; // Slightly increased to account for Manhattan math
         const keys = Object.keys(this.loadedChunks);
         let prunedCount = 0;

         keys.forEach(key => {
             const [cx, cy] = key.split(',').map(Number);
             
             // Use Manhattan Distance instead of square root!
             const dist = Math.abs(cx - playerChunkX) + Math.abs(cy - playerChunkY);

             if (dist > MAX_CHUNK_DIST) {
                 delete this.loadedChunks[key];
                 prunedCount++;
             }
         });

         if (prunedCount > 0) {
             // Optional: console.log(`Memory Manager: Unloaded ${prunedCount} distant chunks.`);
         }
     },

     getTile(worldX, worldY) {
         const chunkX = Math.floor(worldX / this.CHUNK_SIZE);
         const chunkY = Math.floor(worldY / this.CHUNK_SIZE);
         const chunkKey = `${chunkX},${chunkY}`;

         // --- OPTIMIZATION START ---
         // 1. Check if the requested chunk is the same as the last one accessed.
         // This is extremely common during the render loop (reading 256 tiles in a row).
         if (this.lastChunkKey === chunkKey && this.lastChunkRef) {
             const localX = (worldX % this.CHUNK_SIZE + this.CHUNK_SIZE) % this.CHUNK_SIZE;
             const localY = (worldY % this.CHUNK_SIZE + this.CHUNK_SIZE) % this.CHUNK_SIZE;
             return this.lastChunkRef[localY][localX];
         }
         // --- OPTIMIZATION END ---

         // 2. If not in cache, perform standard lookup or generation
         const chunk = this.loadedChunks[chunkKey] || this.generateChunk(chunkX, chunkY);

         // 3. Update the cache for next time
         this.lastChunkKey = chunkKey;
         this.lastChunkRef = chunk;

         const localX = (worldX % this.CHUNK_SIZE + this.CHUNK_SIZE) % this.CHUNK_SIZE;
         const localY = (worldY % this.CHUNK_SIZE + this.CHUNK_SIZE) % this.CHUNK_SIZE;

         return chunk[localY][localX];
     }
 };

 let playerName = "Captain"; // Default name
 let playerPfp = "assets/pfp_01.png"; // Default profile picture

 const GAME_STATES = {
     TITLE_SCREEN: 'title_screen',
     GALACTIC_MAP: 'galactic_map',
     SYSTEM_MAP: 'system_map',
     PLANET_VIEW: 'planet_view',
     COMBAT: 'combat',
     GAME_OVER: 'game_over',
     LEVEL_UP: 'level_up'
 };

 // ==========================================
// --- CENTRALIZED GAME STATE MANAGER ---
// ==========================================

const GameState = {
    player: {
        x: 0,
        y: 0,
        fuel: 220,
        credits: 1000,
        hull: 100,
        shields: 50,
        xp: 0,
        level: 1,
        notoriety: 0,
        abilityCooldown: 0,
        isChargingAttack: false,
        isEvading: false,
        notorietyTitle: "Rookie Spacer",
        lastNotorietyDecayTime: 0,
        pendingPerkPicks: 0,
        milestones: []
    },
    ship: {
        shipClass: "LIGHT_FREIGHTER",
        components: {
            weapon: "WEAPON_PULSE_LASER_MK1",
            shield: "SHIELD_BASIC_ARRAY_A",
            engine: "ENGINE_STD_DRIVE_MK1",
            scanner: "SCANNER_BASIC_SUITE",
            utility: "UTIL_NONE"
        },
        ammo: {},
        cargo: {},
        cargoLoad: 0,
        
        // 🔮 FUTURE EXPANSION: GROUND FORCES (v1.1)
        // Used for Planetary Raids, Base Defense, and Boarding Actions.
        // LLM NOTE: When implementing, consider adding a "Barracks" utility module to increase maxTroops.
        forces: {
            marines: 0,         
            heavyMechs: 0,      
            dropDropships: 0,   
            maxTroops: 20
        }
    },
    world: {
        seed: 0,
        date: 2458.0,
        sectorX: 0,
        sectorY: 0,
        sectorName: "Sol Sector",
        factionOffsets: { ECLIPSE: -22, KTHARR: 22 }
    },
    ui: {
        currentState: 'title_screen', // Replaces currentGameState
        tradeContext: null,
        combatContext: null,
        outfitContext: null,
        missionContext: null,
        encounterContext: null,
        shipyardContext: null
    }
};

// --- THE STATE BRIDGE ---
// This safely maps your old global variables to the new GameState object.
// Legacy code (like combat.js) can still say `playerFuel -= 10`, but it will 
// secretly update `GameState.player.fuel` AND automatically refresh the UI!

function bindState(globalVarName, category, propName, autoRender = false) {
    Object.defineProperty(window, globalVarName, {
        get: () => GameState[category][propName],
        set: (val) => {
            GameState[category][propName] = val;
            // Automatically update the HUD if this is a visual stat!
            if (autoRender && typeof GameBus !== 'undefined') {
                GameBus.emit('UI_REFRESH_REQUESTED');
            }
        }
    });
}

// 1. Vitals & Wealth (Auto-Renders UI when changed!)
bindState('playerFuel', 'player', 'fuel', true);
bindState('playerCredits', 'player', 'credits', true);
bindState('playerHull', 'player', 'hull', true);
bindState('playerShields', 'player', 'shields', true);
bindState('playerXP', 'player', 'xp', true);
bindState('playerLevel', 'player', 'level', true);
bindState('playerNotoriety', 'player', 'notoriety', true);
bindState('currentCargoLoad', 'ship', 'cargoLoad', true);

bindState('playerNotorietyTitle', 'player', 'notorietyTitle', true);
bindState('lastNotorietyDecayTime', 'player', 'lastNotorietyDecayTime');

// 2. Position & World
bindState('playerX', 'player', 'x');
bindState('playerY', 'player', 'y');
bindState('currentSectorX', 'world', 'sectorX');
bindState('currentSectorY', 'world', 'sectorY');
bindState('currentSectorName', 'world', 'sectorName');
bindState('currentGameDate', 'world', 'date');
bindState('WORLD_SEED', 'world', 'seed');

bindState('factionOffsets', 'world', 'factionOffsets');

// 3. Combat States
bindState('playerAbilityCooldown', 'player', 'abilityCooldown');
bindState('playerIsChargingAttack', 'player', 'isChargingAttack');
bindState('playerIsEvading', 'player', 'isEvading');

// 4. UI Contexts
bindState('currentGameState', 'ui', 'currentState');
bindState('currentTradeContext', 'ui', 'tradeContext');
bindState('currentCombatContext', 'ui', 'combatContext');
bindState('currentOutfitContext', 'ui', 'outfitContext');
bindState('currentMissionContext', 'ui', 'missionContext');
bindState('currentEncounterContext', 'ui', 'encounterContext');
bindState('currentShipyardContext', 'ui', 'shipyardContext');

// 5. Complex Objects (References)
Object.defineProperty(window, 'playerShip', {
    get: () => GameState.ship,
    set: (val) => { GameState.ship = val; }
});

// 1. Define the handler logic once to keep the code clean
const cargoProxyHandler = {
    set: function(target, property, value) {
        target[property] = value;
        if (typeof GameBus !== 'undefined') GameBus.emit('CARGO_MODIFIED');
        return true;
    },
    deleteProperty: function(target, property) {
        delete target[property];
        if (typeof GameBus !== 'undefined') GameBus.emit('CARGO_MODIFIED');
        return true;
    }
};

// 2. Create the initial cached Proxy
let _cachedCargoProxy = new Proxy(GameState.ship.cargo, cargoProxyHandler);

// 3. Define the property using the cached Proxy
Object.defineProperty(window, 'playerCargo', {
    get: () => _cachedCargoProxy,
    set: (val) => { 
        // If the game overwrites the whole inventory (e.g. loading a save file)
        GameState.ship.cargo = val; 
        
        // Rebuild the Proxy so it wraps the newly loaded inventory object
        _cachedCargoProxy = new Proxy(GameState.ship.cargo, cargoProxyHandler);
        
        if (typeof GameBus !== 'undefined') GameBus.emit('CARGO_MODIFIED');
    }
});

let xpToNextLevel; // Calculated dynamically, so we leave it loose for now

let worldStateDeltas = {};

function performGarbageCollection() {
    const keys = Object.keys(worldStateDeltas);
    let cleanedCount = 0;
    
    // We don't need to keep thousands of star systems in RAM. 
    // The seeded generator will flawlessly recreate them if you revisit!
    const sysCount = Object.keys(systemCache).length;
    if (sysCount > 25) {
        systemCache = {};
        // Optional: console.log(`Memory Manager: Cleared ${sysCount} solar systems from RAM.`);
    }
    
    // --- Thresholds for Memory Management ---
    const MAX_DELTAS = 1000;
    const isBloated = keys.length > MAX_DELTAS;

    keys.forEach(key => {
        // SAFETY CHECK 1: Never delete critical global system data!
        if (key === 'CRAFTING_BONUSES') return;
        
        const delta = worldStateDeltas[key];

        // Never delete critical story flags, player-built colonies, or mapped wormhole networks.
        if (delta.activated || delta.studied || delta.isUnique || delta.hasColony || delta.isDiscoveredWormhole || delta.isPlayerOwned) {
            return; 
        }
        // 1. Standard Time Check
        // If it's been a long time since the player touched this tile, it's safe to let resources respawn.
        const isOld = delta.lastInteraction && (currentGameDate - delta.lastInteraction > RESOURCE_RESPAWN_TIME);

        // 2. Distance Check (Only run if memory is getting bloated)
        let isDistant = false;
        if (isBloated) {
            // Keys are formatted as "X,Y" or "X,Y_p1" (for planets). Split by '_' then ','
            const coords = key.split('_')[0].split(',');
            if (coords.length === 2) {
                const dX = parseInt(coords[0], 10);
                const dY = parseInt(coords[1], 10);
                
                if (!isNaN(dX) && !isNaN(dY)) {
                    // Calculate distance. If it's > 300 tiles away, we can safely forget it.
                    const dist = Math.sqrt(Math.pow(playerX - dX, 2) + Math.pow(playerY - dY, 2));
                    if (dist > 300) isDistant = true;
                }
            }
        }

        // 3. Execute Cleanup
        // If the tile is old, or we are bloated and it's far away, wipe it.
        if (isOld || isDistant) {
            delete worldStateDeltas[key];
            cleanedCount++;
        }
    });

    if (cleanedCount > 0) {
        console.log(`Universe Cleanup: ${cleanedCount} sectors regenerated.`);
    }
}

/**
 * Helper to update both the current loaded tile AND the saveable delta.
 * @param {number} x - World X coordinate
 * @param {number} y - World Y coordinate
 * @param {object} changes - Object containing flags to set (e.g. { minedThisVisit: true })
 */

function updateWorldState(x, y, changes, exactKey = null) {
    // 1. Update the in-memory tile so the UI reacts immediately
    const chunkX = Math.floor(x / chunkManager.CHUNK_SIZE);
    const chunkY = Math.floor(y / chunkManager.CHUNK_SIZE);
    const chunkKey = `${chunkX},${chunkY}`;

    if (chunkManager.loadedChunks[chunkKey]) {
        const localX = (x % chunkManager.CHUNK_SIZE + chunkManager.CHUNK_SIZE) % chunkManager.CHUNK_SIZE;
        const localY = (y % chunkManager.CHUNK_SIZE + chunkManager.CHUNK_SIZE) % chunkManager.CHUNK_SIZE;
        let tile = chunkManager.loadedChunks[chunkKey][localY][localX];

        // [FIX]: Convert primitive string to object before assigning properties!
        if (typeof tile === 'string') {
            tile = { char: tile };
            chunkManager.loadedChunks[chunkKey][localY][localX] = tile;
        }

        if (!exactKey) Object.assign(tile, changes);
    }

    // 2. Save to the persistent delta object
    const key = exactKey ? exactKey : `${x},${y}`;
    if (!worldStateDeltas[key]) worldStateDeltas[key] = {};
    Object.assign(worldStateDeltas[key], changes);
}

const SECTOR_SIZE = 480; // Let's say a sector is a 160x160 tile area.

const TILE_SIZE = 32;

let gameCanvas, ctx; // For our new canvas

const MAX_LOG_MESSAGES = 50; // The maximum number of messages to keep in the log
let messageLog = []; // This array will hold our message history

let currentTradeItemIndex = -1;
let currentTradeQty = 1;

let playerActiveMission = null;
let missionsAvailableAtStation = [];
 
// 👇 BUG FIX: Using 'window.' natively prevents lexical shadowing when loadGameData() sets it!
window.MISSIONS_DATABASE = window.MISSIONS_DATABASE || {};

 let scannedObjectTypes;
 let discoveredLocations;
 let playerCompletedMissions;


 let currentQuantityInput = "";

 let discoveredLoreEntries;

 // Mystery State

 let mystery_wayfinder_progress;
 let mystery_wayfinder_finalLocation;
 let mystery_first_nexus_location;
 let mystery_nexus_activated = false;

 const MYSTERY_WAYFINDER_TARGET_SECTOR_VOLATILITY = 5;
 const MYSTERY_WAYFINDER_ANOMALY_HINT_TYPE = 'unstable warp pocket';
 const MYSTERY_WAYFINDER_DERELICT_HINT_TYPE = 'Concord patrol craft';
 const MYSTERY_WAYFINDER_DERELICT_SECTOR_QUADRANT_X_MIN = -5;
 const MYSTERY_WAYFINDER_DERELICT_SECTOR_QUADRANT_X_MAX = -1;
 const MYSTERY_WAYFINDER_DERELICT_SECTOR_QUADRANT_Y_MIN = 1;
 const MYSTERY_WAYFINDER_DERELICT_SECTOR_QUADRANT_Y_MAX = 5;

 // --- Mission Data ---

 const MISSION_TEMPLATES = [{
         id_prefix: "BOUNTY_PIRATE_",
         type: "BOUNTY",
         weight: 4,
         title_template: "Pirate Cull in {sectorName}",
         briefing_template: "Concord Security is offering a bounty for pirate vessels in the {sectorName} sector.",
         description_template: "Increased pirate activity in the {sectorName} ({sectorCoords}) sector is disrupting trade. Eliminate {count} pirate threats to secure the area and claim your reward.",
        objective_templates: [{
             type: "BOUNTY",
             targetName: "Pirate",
             count: [2, 4],
             targetSectorKey: "CURRENT"
         }],
         rewards_template: {
             credits: [250, 500],
             xp: [40, 75],
             notoriety: [-3, -1]
         },
         prerequisites: {
             minLevel: 1
         }
     },
     {
         id_prefix: "DELIVERY_",
         type: "DELIVERY",
         weight: 4,
         title_template: "Urgent Delivery to {destinationName}",
         briefing_template: "{destinationName} requires an immediate shipment of {itemName}.",
         description_template: "A priority one request from {destinationName}. They need {count} units of {itemName} for critical operations. Deliver the goods and return here for payment.",
         objective_templates: [{
             type: "DELIVERY",
             itemID: "ANY_LEGAL",
             count: [5, 15],
             destinationType: ["PLANET", "OUTPOST"]
         }],
                  rewards_template: {
             credits: [150, 400],
             xp: [30, 60],
             notoriety: [-2, -1]
         },
         prerequisites: {
             minLevel: 1
         }
     },
     {
         id_prefix: "SURVEY_ANOMALY_",
         type: "SURVEY",
         weight: 2,
         title_template: "Investigate {subtype} Anomaly",
         briefing_template: "Concord Science Division requires scan data on a nearby anomaly.",
         description_template: "We've detected a faint {subtype} signature. We need a ship on-site to perform a detailed scan. The anomaly could be anywhere, so keep your sensors active. Return here with the data.",
         objective_templates: [{
             type: "SURVEY",
             targetType: "anomaly",
             subtype: "ANY_ANOMALY",
             sectorKey: "ANY"
         }],
         rewards_template: {
             credits: [200, 350],
             xp: [50, 80],
             notoriety: [-2, -1]
         },
         prerequisites: {
             minLevel: 2
         }
     },
     {
         id_prefix: "ACQUIRE_RESOURCES_",
         type: "ACQUIRE", // New type
         weight: 1, // <-- ADD THIS
         title_template: "Resource Acquisition: {itemName}",
         briefing_template: "We need a contractor to acquire a shipment of {itemName}.",
         description_template: "Our operations require {count} units of {itemName}. We don't care where you get it - mine it, trade for it, or 'find' it. Just bring the specified amount back here for a generous reward.",
         objective_templates: [{
             type: "ACQUIRE",
             itemID: "ANY_RARE",
             count: [3, 8]
         }],
         rewards_template: {
             credits: [500, 1200],
             xp: [70, 150],
             notoriety: [-3, -1]
         },
         prerequisites: {
             minLevel: 3
         }
     }
 ];

 // --- DOM Elements ---

 let menuLevelElement;
let menuXPElement;
let menuShipElement;
let menuRepElement;

let fuelBarElement;
let shieldBarElement;
let hullBarElement;

let fuelValElement;
let shieldValElement;
let hullValElement;

let hudLevelStatElement;
let hudXpStatElement;
let statusOverlayElement;

 let gameMapElement;
 let messageAreaElement;
 let fuelStatElement;
 let creditsStatElement;
 let cargoStatElement;
 let shieldsStatElement;
 let hullStatElement;
 let sectorNameStatElement;
 let sectorCoordsStatElement;
 let levelXpStatElement;
 let shipClassStatElement;
 let notorietyStatElement;
 let codexOverlayElement;
 let codexCategoriesElement;
 let codexEntriesElement;
 let codexEntryTextElement;

 let saveButtonElement;
 let loadButtonElement;

 let stardateStatElement;

 function getTileChar(tile) {
     if (typeof tile === 'object' && tile !== null && tile.char) return tile.char;
     return tile;
 }

 function getTileType(tile) {
     if (typeof tile === 'object' && tile !== null && tile.type) return tile.type;
     return null;
 }

 /**
  * Initiates the state change to land on a selected planet.
  * @param {number} index - The index of the planet to land on.
  */

function landOnPlanet(index) {
     if (currentGameState !== GAME_STATES.SYSTEM_MAP) return;

     selectedPlanetIndex = index;
     const planet = currentSystemData.planets[selectedPlanetIndex];

     if (!planet.biome.landable) {
         logMessage(`Cannot land on ${planet.biome.name}. Environment too hostile.`);
         return;
     }

     logMessage(`Initiating landing sequence for ${planet.biome.name}...`);
     changeGameState(GAME_STATES.PLANET_VIEW);
 }

function returnToOrbit() {
     logMessage("Leaving planetary surface. Returning to orbit.");
     
     if (currentSystemData && (currentSystemData.isStandalone || currentSystemData.name.includes("Rogue Planet"))) {
         changeGameState(GAME_STATES.GALACTIC_MAP);
         handleInteraction();
     } else {
         changeGameState(GAME_STATES.SYSTEM_MAP);
     }
 }

 function calculateXpToNextLevel(level) {
     // Ensure XP requirement is at least 1 to prevent infinite loops
     const xp = Math.floor(BASE_XP_TO_LEVEL * Math.pow(level, XP_LEVEL_EXPONENT));
     return Math.max(1, xp);
 }

 let isSilentRunning = false;
 let stealthHeat = 0;

/**
 * A helper function to render just the shared UI stats.
 */

function renderUIStats() {
    // 0. Update the System Menu Stats
    if (menuLevelElement) menuLevelElement.textContent = playerLevel;
    if (menuXPElement) menuXPElement.textContent = Math.floor(playerXP) + " / " + xpToNextLevel;
    
    // --- SYNERGY UI DISPLAY ---
    let shipText = SHIP_CLASSES[playerShip.shipClass].name;
    if (activeSynergy) {
        shipText += `<br><span style="color:var(--gold-text); font-size:10px; letter-spacing:1px;">★ SET: ${activeSynergy.name.toUpperCase()} ★</span>`;
    }
    if (menuShipElement) menuShipElement.innerHTML = shipText;
    
    // --- Display Faction Standing ---
    const concordRep = playerFactionStanding["CONCORD"] || 0;
    const ktharrRep = playerFactionStanding["KTHARR"] || 0;
    
    if (menuRepElement) {
        menuRepElement.textContent = `Concord: ${concordRep} | K'tharr: ${ktharrRep}`;
        menuRepElement.style.fontSize = "10px";
    }

    // 1. Calculate Percentages for Bars (Clamped to 100% to prevent CSS overflow!)
    const fuelPct = Math.min(100, Math.max(0, (playerFuel / MAX_FUEL) * 100));
    const shieldPct = Math.min(100, Math.max(0, (playerShields / MAX_SHIELDS) * 100));
    const hullPct = Math.min(100, Math.max(0, (playerHull / MAX_PLAYER_HULL) * 100));

    // 2. Update Bar Widths
    if (fuelBarElement) fuelBarElement.style.width = `${fuelPct}%`;
    if (shieldBarElement) shieldBarElement.style.width = `${shieldPct}%`;
    if (hullBarElement) hullBarElement.style.width = `${hullPct}%`;

    // 3. Update Text Values
    if (fuelValElement) fuelValElement.textContent = Math.floor(playerFuel);
    if (shieldValElement) shieldValElement.textContent = `${Math.floor(playerShields)}`;
    if (hullValElement) hullValElement.textContent = `${Math.floor(playerHull)}`;

    // 4. Update HUD Text Stats
    if (creditsStatElement) creditsStatElement.textContent = formatNumber(playerCredits);
    if (cargoStatElement) cargoStatElement.textContent = `${currentCargoLoad}/${PLAYER_CARGO_CAPACITY}`;

    if (hudLevelStatElement) hudLevelStatElement.textContent = playerLevel;
    if (hudXpStatElement) hudXpStatElement.textContent = `${formatNumber(Math.floor(playerXP))} / ${formatNumber(xpToNextLevel)}`;
     
    // 5. Update Header Info (DYNAMIC FACTION & THREAT)
    const exactFaction = getFactionAt(playerX, playerY);
    let factionName = "Independent";
    const isLightMode = document.body.classList.contains('light-mode');
    let fColor = isLightMode ? "#888899" : "#FFFFFF";

    // --- MINI-MAP DISTANCE VISUALIZER ---
    // Creates a text-based "radar line" showing how far from Sector 0,0 the player is!
    const distToCore = Math.floor(Math.sqrt((currentSectorX * currentSectorX) + (currentSectorY * currentSectorY)));
    
    // Scale the distance so 50 sectors out fills the bar
    let mapString = "[";
    const maxDots = 15;
    const playerPos = Math.min(maxDots - 1, Math.floor((distToCore / 50) * maxDots));
    
    for (let i = 0; i < maxDots; i++) {
        if (i === playerPos) mapString += `<span style='color:${fColor}; font-weight:bold;'>@</span>`; // You (Draw this first!)
        else if (i === 0) mapString += "<span style='color:#00AAFF'>O</span>"; // Sol (Core)
        else mapString += "<span style='color:#444'>-</span>"; // Empty space
    }
    mapString += "]";
     
    if (exactFaction === "KTHARR") { factionName = "Hegemony"; fColor = "#00FF44"; }
    else if (exactFaction === "CONCORD") { factionName = "Concord"; fColor = "#00AAFF"; }
    else if (exactFaction === "ECLIPSE") { factionName = "Cartel"; fColor = "#FF4444"; }

    const dist = Math.sqrt((playerX * playerX) + (playerY * playerY));
    let threat = "SAFE";
    let threatColor = "#00FF00"; 
     
    if (dist > 2000) { threat = "DEADLY"; threatColor = "#FF0000"; } 
    else if (dist > 1200) { threat = "HIGH"; threatColor = "#FF5555"; } 
// --- NEW: TACTICAL RADAR OVERRIDE ---
    // If an enemy is actively hunting you (within 2 tiles), override the zone threat!
    if (typeof activeEnemies !== 'undefined' && activeEnemies.length > 0) {
        const nearEnemy = activeEnemies.find(e => Math.abs(e.x - playerX) <= 2 && Math.abs(e.y - playerY) <= 2 && !e.isProbe);
        if (nearEnemy) {
            threat = "HOSTILE DETECTED";
            threatColor = "var(--danger)";
        }
    }
    // Also override if the player has active Concord heat!
    if (playerNotoriety > 0) {
        threat = `WANTED (${playerNotoriety})`;
        threatColor = getThemeColor('--warning', '#FFAA00');
    }

    // 🚨 Stealth UI Override!
    if (isSilentRunning) {
        if (stealthHeat <= 3) {
            threat = `SILENT RUNNING (HEAT: ${stealthHeat}/5)`;
            threatColor = "#555555";
        } else if (stealthHeat <= 5) {
            threat = `SILENT RUNNING (HEAT: ${stealthHeat}/5)`;
            threatColor = getThemeColor('--warning', '#FFAA00'); // Turns Orange!
        } else {
            threat = `CORE OVERHEATING!`;
            threatColor = getThemeColor('--danger', '#FF5555'); // Turns Red!
        }
    } else if (stealthHeat > 0) {
        threat = `VENTING HEAT (${stealthHeat})`;
        threatColor = getThemeColor('--warning', '#FFAA00');
    }

        if (sectorNameStatElement) {
        sectorNameStatElement.innerHTML = `${currentSectorName} <span style="color:${fColor}; opacity:0.9;">[${factionName}]</span> <span style="font-family: monospace; letter-spacing: 2px; margin-left: 10px;">${mapString}</span> <span style="color:${threatColor}; font-size: 0.8em; margin-left: 8px;">[${threat}]</span>`;
        sectorNameStatElement.style.color = ""; // Let style.css theme variables control sector title color
    }
     
    if (sectorCoordsStatElement) sectorCoordsStatElement.textContent = `[${playerX}, ${-playerY}]`;

    // 6. Log Handling
    if (messageAreaElement) {
        messageAreaElement.innerHTML = messageLog.join('<br>');
    }

    // --- 7. Visual Warning System ---
    if (statusOverlayElement) {
        statusOverlayElement.className = 'status-overlay'; 
        
        if (playerHull < (MAX_PLAYER_HULL * 0.25)) {
            statusOverlayElement.classList.add('critical-hull');
            statusOverlayElement.style.opacity = '1';
        } else if (playerFuel < (MAX_FUEL * 0.20)) {
            statusOverlayElement.classList.add('critical-fuel');
            statusOverlayElement.style.opacity = '1';
        } else {
            statusOverlayElement.style.opacity = '0';
        }
    }
}

 
 /**
  * Handles switching between different game views.
  * @param {string} newState - The state to switch to, from GAME_STATES.
  */

function changeGameState(newState) {
     // 1. Hide all main view containers
     document.getElementById('gameCanvas').style.display = 'none';
     document.getElementById('systemView').style.display = 'none';
     document.getElementById('planetView').style.display = 'none';
     document.getElementById('combatView').style.display = 'none';

     // 2. Show the correct container for the new state
     if (newState === GAME_STATES.GALACTIC_MAP) {
         document.getElementById('gameCanvas').style.display = 'block';
     } else if (newState === GAME_STATES.SYSTEM_MAP) {
         document.getElementById('systemView').style.display = 'block';
     } else if (newState === GAME_STATES.PLANET_VIEW) {
         document.getElementById('planetView').style.display = 'block';
     } else if (newState === GAME_STATES.COMBAT) {
         document.getElementById('combatView').style.display = 'flex';
     }

     // Hide the Mobile D-Pad when not actively flying
     const dPad = document.getElementById('mobileControls');
     if (dPad) {
         // Only show if we are on the map AND the screen is small enough to need it
         dPad.style.display = (newState === GAME_STATES.GALACTIC_MAP && window.innerWidth <= 768) ? 'flex' : 'none';
     }

     currentGameState = newState;
     
     // 3. Update Border Visibility
     if (typeof updateSideBorderVisibility === "function") {
        updateSideBorderVisibility();
     }

     render();
 }
 
function updatePlayerNotoriety(amount) {
     // Safe math: Never let Notoriety drop below zero
     playerNotoriety = Math.max(0, playerNotoriety + amount);
     updateNotorietyTitle();

     GameBus.emit('UI_REFRESH_REQUESTED');
 }

 function updateNotorietyTitle() {
     let currentTitle = "Unknown"; // A default fallback
     // Loop backwards from the highest possible score to the lowest
     for (let i = NOTORIETY_TITLES.length - 1; i >= 0; i--) {
         // If the player's score is greater than or equal to the score for this title...
         if (playerNotoriety >= NOTORIETY_TITLES[i].score) {
             // ...we've found the correct title.
             currentTitle = NOTORIETY_TITLES[i].title;
             break; // Exit the loop immediately
         }
     }
     playerNotorietyTitle = currentTitle;
 }

// ==========================================
// --- CODEX COMPLETIONIST SYSTEM ---
// ==========================================

function unlockLoreEntry(key, isSilent = false) {
    if (typeof LORE_DATABASE === 'undefined' || !LORE_DATABASE[key]) return;
    
    if (!LORE_DATABASE[key].unlocked) {
        LORE_DATABASE[key].unlocked = true;
        const category = LORE_DATABASE[key].category;
        
        // --- BUG FIX: ADD TO THE SAVE FILE SET ---
        if (typeof discoveredLoreEntries !== 'undefined') {
            discoveredLoreEntries.add(key);
        }
        
        // Only push to the UI and play sounds if this was earned during active gameplay!
        if (!isSilent) {
            logMessage(`<span style="color:#00E0E0">[ CODEX ] New archive entry decrypted: ${LORE_DATABASE[key].title}</span>`);
            if (typeof showToast === 'function') showToast(`CODEX UPDATED: ${LORE_DATABASE[key].title}`, "info");
            if (typeof soundManager !== 'undefined') soundManager.playUIHover();
        }
        
        checkCodexCompletion(category, isSilent);
        
        // Re-apply stats to immediately grant any newly unlocked buffs to the HUD
        if (typeof applyPlayerShipStats === 'function') applyPlayerShipStats();
        if (typeof renderUIStats === 'function') renderUIStats();
    }
}

function checkCodexCompletion(categoryToCheck, isSilent = false) {
    let total = 0;
    let unlocked = 0;

    for (const key in LORE_DATABASE) {
        if (LORE_DATABASE[key].category === categoryToCheck) {
            total++;
            if (LORE_DATABASE[key].unlocked) unlocked++;
        }
    }

    if (total > 0 && unlocked === total) {
        const storageKey = (typeof currentCampaignId !== 'undefined' && currentCampaignId)
            ? `wayfinder_codex_mastery_${currentCampaignId}`
            : 'wayfinder_codex_mastery';

        let masteryStorage = {};
        try {
            masteryStorage = JSON.parse(localStorage.getItem(storageKey)) || {};
        } catch (e) {}

        if (masteryStorage[categoryToCheck]) return;

        masteryStorage[categoryToCheck] = true;
        localStorage.setItem(storageKey, JSON.stringify(masteryStorage));

        if (!isSilent) {
            let buffText = "Systems optimized.";
            if (categoryToCheck === "Starships") buffText = "+5 Max Hull Integrity";
            else if (categoryToCheck === "Phenomena") buffText = "+10 Max Fuel Capacity";
            else if (categoryToCheck === "Locations") buffText = "+2% Ship Evasion";
            else if (categoryToCheck === "Factions") buffText = "+5 Max Shields";
            else buffText = "+2 Cargo Capacity";

            if (typeof soundManager !== 'undefined') soundManager.playGain();
            if (typeof logMessage === 'function') {
                logMessage(`<span style="color:var(--gold-text); font-weight:bold;">🏆 CODEX MASTERY: ${_scriptEscapeHtml(categoryToCheck.toUpperCase())}</span> — All entries decrypted! Passive Buff Acquired: <b>${buffText}</b>.`);
            }
            if (typeof showToast === 'function') {
                showToast(`CODEX MASTERY: ${categoryToCheck.toUpperCase()}<br>${buffText}`, "success");
            }

            // Never hijack an active hostile encounter, combat/level-up state, or open modal
            const modalBusy = Boolean(
                window.activeHostileEncounter ||
                (typeof currentGameState !== 'undefined' && currentGameState !== GAME_STATES.GALACTIC_MAP) ||
                (typeof UI !== 'undefined' && typeof UI.isAnyModalOpen === 'function' && UI.isAnyModalOpen())
            );
            if (modalBusy) return;

            openGenericModal("CODEX MASTERY ACHIEVED");

            const detailEl = document.getElementById('genericDetailContent');
            const listEl = document.getElementById('genericModalList');
            const actionsEl = document.getElementById('genericModalActions');

            if (listEl) listEl.innerHTML = '';
            if (detailEl) detailEl.innerHTML = `
                <div style="text-align:center; padding: 40px 20px;">
                    <div style="font-size:60px; margin-bottom:15px; filter: drop-shadow(0 0 20px var(--gold-text));">🏆</div>
                    <h3 style="color:var(--gold-text); margin-bottom:10px; letter-spacing:2px;">KNOWLEDGE IS POWER</h3>
                    <p style="color:var(--text-color); font-size:13px; line-height:1.6; margin-bottom: 20px;">
                        You have successfully uncovered all archived data within the <strong>${_scriptEscapeHtml(categoryToCheck)}</strong> category.
                        Your ship's computer has integrated this complete dataset, optimizing operational parameters.
                    </p>
                    <div style="background:rgba(255,215,0,0.1); border:1px solid var(--gold-text); padding:15px; border-radius:4px; font-weight:bold; color:var(--success);">
                        PASSIVE BUFF ACQUIRED: ${buffText}
                    </div>
                </div>
            `;
            if (actionsEl) actionsEl.innerHTML = `<button class="action-button full-width-btn" style="border-color:var(--gold-text); color:var(--gold-text);" onclick="closeGenericModal()">ACKNOWLEDGE</button>`;
        }
    }
}

 let systemCache = {};
 let currentSystemData;

 let selectedPlanetIndex = -1;

  /**
  * Procedurally generates a unique and persistent star system based on its coordinates.
  * @param {number} starX - The world X coordinate of the star.
  * @param {number} starY - The world Y coordinate of the star.
  * @returns {object} The generated star system data.
  */

 function generateStarSystem(starX, starY) {
     const systemKey = `${starX},${starY}`;
     if (systemCache[systemKey]) {
         return systemCache[systemKey]; // Return from cache if we've already been here
     }

     const systemSeed = WORLD_SEED ^ (starX * 19349663) ^ (starY * 73856093);
     const biomeKeys = Object.keys(PLANET_BIOMES);

     const numPlanets = 2 + Math.floor(seededRandom(systemSeed) * 6); // 2 to 7 planets
     const planets = [];

     for (let i = 0; i < numPlanets; i++) {
         const planetSeed = systemSeed + i * 101; // Unique seed for each planet

         // --- Weighted Procedural Biome Selection ---
        let totalWeight = 0;
        for (const k in PLANET_BIOMES) totalWeight += (PLANET_BIOMES[k].weight || 10);
        
        let randomVal = seededRandom(planetSeed) * totalWeight;
        let biomeKey = "BARREN_ROCK"; // Fallback
        
        for (const k in PLANET_BIOMES) {
            randomVal -= (PLANET_BIOMES[k].weight || 10);
            if (randomVal <= 0) { 
                biomeKey = k; 
                break; 
            }
        }

        // --- PERSISTENCE CHECK ---
         const sysKey = `${starX},${starY}_p${i}`;
         const savedState = worldStateDeltas[sysKey] || {};

            planets.push({
             name: `Planet ${i + 1}`, 
             biome: PLANET_BIOMES[biomeKey],
             biomeKey: biomeKey, // 👈 FIX: Expose biomeKey directly
             id: `${systemKey}-${i}`,
             // Apply saved flags
             minedThisVisit: savedState.mined || false,
             scannedThisVisit: savedState.scanned || false
         });
     }

     const systemData = {
         name: `${currentSectorName} System`,
         x: starX,
         y: starY,
         planets: planets
     };

     systemCache[systemKey] = systemData; // Save to cache
     return systemData;
 }

 function initializeGame() {
    menuLevelElement = document.getElementById('menuLevel');
    menuXPElement = document.getElementById('menuXP');
    menuShipElement = document.getElementById('menuShip');
    menuRepElement = document.getElementById('menuRep');

    fuelBarElement = document.getElementById('fuelBar');
    shieldBarElement = document.getElementById('shieldBar');
    hullBarElement = document.getElementById('hullBar');

    fuelValElement = document.getElementById('fuelVal');
    shieldValElement = document.getElementById('shieldVal');
    hullValElement = document.getElementById('hullVal');

    hudLevelStatElement = document.getElementById('hudLevelStat');
    hudXpStatElement = document.getElementById('hudXpStat');
    statusOverlayElement = document.getElementById('statusOverlay');

    // 1. Reset Game Logic Systems & Collections
    chunkManager.initializeStaticLocations();
    
    // Clear Sets and Arrays
    visitedSectors = new Set();
    scannedObjectTypes = new Set();
    discoveredLocations = new Set();
    playerCompletedMissions = new Set();
    discoveredLoreEntries = new Set();
    missionsAvailableAtStation = [];

        setRandomPlayerPortrait();

    playerPerks = new Set();

    playerCrew = [];

    // Reset campaign-level globals cleanly
    playerColonies = {};
    playerHasColonyCharter = false;
    playerActiveMission = null;
    playerActiveBounty = null;
    activeMarketTrend = null;
    window.defeatedLegendaries = [];
    window.hasEclipseMerc = false;
    window.concordEscortJumps = 0;
    window.playerCargoCostBasis = {};
    window.MISSIONS_DATABASE = {};
    window._stationMissionLastRefresh = {};
    isAwaitingRescue = false;
    rescueTargetStation = null;
    rescueFeePaid = 0;
    freebieUsed = false;
    isSilentRunning = false;
    stealthHeat = 0;
    messageLog = [];
    xerxesVaultCleared = false;
    GameState.player.milestones = [];
    GameState.player.pendingPerkPicks = 0;
    GameState.world.factionOffsets = { ECLIPSE: -22, KTHARR: 22 };

    // Re-lock all Codex entries before applying starting unlocks
    if (typeof LORE_DATABASE !== 'undefined') {
        Object.keys(LORE_DATABASE).forEach(k => {
            if (LORE_DATABASE[k]) LORE_DATABASE[k].unlocked = false;
        });
    }

    currentStationRecruits = null;
    currentStationBounties = [];
    
    // Clean up all active entities and contextual encounters
    if (typeof EntityManager !== 'undefined') EntityManager.clear();
    activeEnemies = [];
    activePlayerDrones = [];
    activeDistressCalls = [];
    window.activeSkirmishes = [];
    window.activeProbes = [];
    
    // Clear Caches
    systemCache = {}; 
    playerFactionStanding = typeof getStartingFactionStanding === 'function' ? getStartingFactionStanding() : { CONCORD: 0, ECLIPSE: -10, KTHARR: -50 };

    // --- Reset World State Deltas & Chunk Cache ---
    worldStateDeltas = {}; 
    chunkManager.loadedChunks = {}; 
    chunkManager.lastChunkKey = null;
    chunkManager.lastChunkRef = null;

    // 2. Refresh DOM Elements References
    // (We re-fetch these to ensure references are fresh if the DOM was manipulated)
    messageAreaElement = document.getElementById('messageArea');
    fuelStatElement = document.getElementById('fuelStat');
    creditsStatElement = document.getElementById('creditsStat');
    cargoStatElement = document.getElementById('cargoStat');
    shieldsStatElement = document.getElementById('shieldsStat');
    hullStatElement = document.getElementById('hullStat');
    sectorNameStatElement = document.getElementById('sectorNameStat');
    sectorCoordsStatElement = document.getElementById('sectorCoordsStat');
    levelXpStatElement = document.getElementById('levelXpStat');
    shipClassStatElement = document.getElementById('shipClassStat');
    notorietyStatElement = document.getElementById('notorietyStat');
    codexOverlayElement = document.getElementById('codexOverlay');
    codexCategoriesElement = document.getElementById('codexCategories');
    codexEntriesElement = document.getElementById('codexEntries');
    codexEntryTextElement = document.getElementById('codexEntryText');
    stardateStatElement = document.getElementById('stardateStat');
    saveButtonElement = document.getElementById('saveButton');

    // 3. Player State Reset via GameState
    playerX = Math.floor(MAP_WIDTH / 2);
    playerY = Math.floor(MAP_HEIGHT / 2);

    currentSectorX = Math.floor(playerX / SECTOR_SIZE);
    currentSectorY = Math.floor(playerY / SECTOR_SIZE);
    currentSectorName = generateSectorName(currentSectorX, currentSectorY);

    // Reset Ship
    playerShip = {
        shipClass: "LIGHT_FREIGHTER",
        components: {
            weapon: "WEAPON_PULSE_LASER_MK1",
            shield: "SHIELD_BASIC_ARRAY_A",
            engine: "ENGINE_STD_DRIVE_MK1",
            scanner: "SCANNER_BASIC_SUITE",
            utility: "UTIL_NONE"
        },
        ammo: {},
        cargo: {},
        cargoLoad: 0,
        forces: {
            marines: 0,         
            heavyMechs: 0,      
            dropDropships: 0,   
            maxTroops: 20 
        }
    };

    // --- INITIALIZE CARGO PROXY AFTER SHIP ---
    // Now that GameState.ship is fresh, we can safely bind the proxy to it
    playerCargo = {};
    
    // The inventory system automatically creates keys when items are acquired. 
    // Pre-populating it with 0s just bloats the save file and spams the proxy!

    // Initialize Ammo if applicable
    const startingWeapon = COMPONENTS_DATABASE[playerShip.components.weapon];
    if (startingWeapon.stats.maxAmmo) {
        playerShip.ammo[playerShip.components.weapon] = startingWeapon.stats.maxAmmo;
    }

    applyPlayerShipStats(); // Calculates MAX values based on components
    
    // Using the bridged variables automatically updates GameState and fires the UI event!
    playerFuel = MAX_FUEL;
    playerCredits = INITIAL_CREDITS;
    playerHull = MAX_PLAYER_HULL;
    playerShields = MAX_SHIELDS;
    playerNotoriety = 0;
    playerLevel = 1;
    playerXP = 0;
    currentGameDate = 2458.0;

    xpToNextLevel = calculateXpToNextLevel(playerLevel);

    // 4. Unlock Default Lore (Silently)
    unlockLoreEntry("FACTION_CONCORD", true);
    unlockLoreEntry("XENO_PRECURSORS", true);
    unlockLoreEntry("MYSTERY_WAYFINDER_QUEST", true);
    unlockLoreEntry("REGION_SOL_SECTOR", true);

    // Only unlock Codex entries for the player's starting hull & equipped starting modules
    const startingShipDef = SHIP_CLASSES[playerShip.shipClass];
    if (startingShipDef && startingShipDef.loreKey) {
        unlockLoreEntry(startingShipDef.loreKey, true);
    }
    Object.values(playerShip.components).forEach(compId => {
        const compDef = COMPONENTS_DATABASE[compId];
        if (compDef && compDef.loreKey) {
            unlockLoreEntry(compDef.loreKey, true);
        }
    });

    // 5. Reset Mystery / Quest State
    mystery_wayfinder_progress = 0;
    mystery_wayfinder_finalLocation = null;
    mystery_first_nexus_location = null;
    mystery_nexus_activated = false;
    xerxesPuzzleLevel = 0;

    updateCurrentCargoLoad();

    // 6. Clear all blocking UI contexts
    currentTradeContext = null;
    currentCombatContext = null;
    currentOutfitContext = null;
    currentEncounterContext = null;
    currentShipyardContext = null;

    // 7. Set State
    currentGameState = GAME_STATES.TITLE_SCREEN;
}

/**
  * A simple seeded random number generator.
  * Ensures that the same input 'seed' always produces the same output number.
  * @param {number} seed - The seed for the generator.
  * @returns {number} A pseudo-random number between 0 and 1.
  */
 function seededRandom(seed) {
     // A simple algorithm to create a predictable pseudo-random number.
     let x = Math.sin(seed) * 10000;
     return x - Math.floor(x);
 }

 /**
  * Generates a procedural and deterministic name for a sector based on its coordinates.
  * Now includes Faction Territory suffixes.
  */

 function generateSectorName(sectorX, sectorY) {
     if (sectorX === 0 && sectorY === 0) {
         return "Sol Sector"; // Cleaned up so it doesn't double-print Concord
     }

     // Create a unique seed for this specific sector coordinate pair.
     const seed = WORLD_SEED + (sectorX * 10000) + sectorY;
     const distance = Math.sqrt(sectorX * sectorX + sectorY * sectorY);

     let prefixPool, rootPool;

     if (distance < 10) { 
         prefixPool = SECTOR_NAME_PARTS.TIER1_PREFIX;
         rootPool = SECTOR_NAME_PARTS.TIER1_ROOT;
     } else if (distance < 30) { 
         prefixPool = SECTOR_NAME_PARTS.TIER2_PREFIX;
         rootPool = SECTOR_NAME_PARTS.TIER2_ROOT;
     } else { 
         prefixPool = SECTOR_NAME_PARTS.TIER3_PREFIX;
         rootPool = SECTOR_NAME_PARTS.TIER3_ROOT;
     }

     const prefix = prefixPool[Math.floor(seededRandom(seed) * prefixPool.length)];
     const root = rootPool[Math.floor(seededRandom(seed + 1) * rootPool.length)];
     
     return `${prefix} ${root}`;
 }

const SECTOR_NAME_PARTS = {
     // TIER 1: Core Worlds (0-10 distance) - Orderly, Mythological, Scientific
     TIER1_PREFIX: [
         "Nova", "Kepler", "Orion", "Cygnus", "Lyra", "Terra", "Sol", "Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta", "Eta", "Theta", "Iota", "Kappa", "Lambda", "Mu", "Nu", "Xi", "Omicron", "Pi", "Rho", "Sigma", "Tau", "Upsilon", "Phi", "Chi", "Psi", "Omega", "Centauri", "Proxima", "Sirius", "Vega", "Altair", "Regulus", "Spica", "Arcturus", "Capella", "Rigel", "Betelgeuse", "Aldebaran", "Pollux", "Castor", "Deneb", "Fomalhaut", "Antares", "Canopus",
         // NEW ADDS:
         "Helios", "Chronos", "Atlas", "Hyperion", "Prometheus", "Daedalus", "Icarus", "Ares", "Athena", "Hermes", "Apollo"
     ],
     TIER1_ROOT: [
         "Reach", "Spur", "Arm", "Belt", "Cluster", "Expanse", "Frontier", "Verge", "Fields", "Plains", "Depths", "Shallows", "Haven", "Port", "Gate", "Passage", "Crossing", "Junction", "Nexus", "Hub", "Core", "Heart", "Prime", "Minor", "Major", "Central", "Inner", "Outer", "Drift", "Currents", "Flow", "Stream", "Shoals", "Banks", "Flats", "Heights", "Ridge", "Valley", "Canyon", "Basin"
     ],

     // TIER 2: The Frontier (10-30 distance) - Wild, Dangerous, Descriptive
     TIER2_PREFIX: [
         "Serpentis", "Draco", "Hydra", "Lupus", "Corvus", "Volans", "Crux", "Carina", "Vela", "Pictor", "Indus", "Pavo", "Tucana", "Grus", "Phoenix", "Horologium", "Reticulum", "Dorado", "Mensa", "Chamaeleon", "Apus", "Musca", "Circinus", "Triangulum", "Norma", "Ara", "Telescopium", "Corona", "Fornax", "Sculptor", "Caelum", "Eridanus", "Cetus", "Aquarius", "Capricornus", "Sagittarius", "Scorpius", "Libra", "Virgo", "Leo", "Cancer", "Gemini", "Taurus", "Aries", "Pisces", "Ophiuchus", "Lyra Minor", "Ursa Major", "Ursa Minor", "Canis Major", "Canis Minor", "Perseus", "Andromeda", "Cassiopeia", "Cepheus", "Lacerta", "Pegasus", "Delphinus", "Equuleus", "Aquila", "Sagitta", "Vulpecula", "Cygnus Minor"
     ],
     TIER2_ROOT: [
         "Void", "Abyss", "Chasm", "Gulf", "Maelstrom", "Nebula", "Wastes", "Badlands", "Peril", "Hazard", "Brink", "Edge", "Terminus", "Limit", "Maw", "Jaws", "Teeth", "Claws", "Fangs", "Spines", "Thorns", "Barrens", "Wilds", "Expanse", "Deeps", "Shroud", "Veil", "Mist", "Gloom", "Shadow", "Dark", "Grim", "Bleak", "Despair", "Sorrow", "Fear", "Dread", "Terror", "Whispers", "Echoes", "Silence", "Stillness", "Emptiness",
         // NEW ADDS:
         "Marches", "Hollows", "Thicket", "Boneyard", "Graveyard", "Sanctuary", "Refuge", "Outlands", "Tangle", "Drifts", "Shatter"
     ],

     // TIER 3: Deep Space (>30 distance) - Alien, Ancient, Ominous
     TIER3_PREFIX: [
         "Xylos", "Zylos", "Varkos", "Kryll", "Ghor", "Thrax", "Zargon", "Vorlag", "Nyx", "Erebus", "Tartarus", "Styx", "Acheron", "Phlegethon", "Cocytus", "Lethe", "Hades", "Gehenna", "Sheol", "Abaddon", "Apollyon", "Azrael", "Thanatos", "Moros", "Ker", "Keres", "Yama", "Hel", "Niflheim", "Muspelheim", "Jotunheim", "Svartalfheim", "Yomi", "Kur", "Irkalla", "Duat", "Xibalba", "Mictlan", "Naraka", "Patala", "Annwn", "Tuonela", "Adlivun", "Ukhu Pacha", "Chinvat", "Hamistagan", "Pescha", "Arqa", "Diyu",
         // NEW ADDS:
         "Xoth", "Yog", "K'n-Yan", "Leng", "Kadath", "R'lyeh", "Sarnath", "Ib", "Zul", "Azath", "Dagon"
     ],
     TIER3_ROOT: [
         "Oblivion", "Annihilation", "Desolation", "Ruin", "Terror", "Horror", "Madness", "Silence", "Emptiness", "Nothingness", "End", "Omega", "Ultima", "Finality", "Doom", "Blight", "Scourge", "Plague", "Curse", "Hex", "Bane", "Wrath", "Fury", "Storm", "Tempest", "Vortex", "Singularity", "Anomaly", "Paradox", "Enigma", "Labyrinth", "Maze", "Prison", "Tomb", "Crypt", "Sepulcher", "Citadel", "Fortress", "Bastion", "Stronghold", "Domain", "Realm", "Kingdom", "Empire", "Cataclysm", "Apocalypse", "Judgement", "Nadir", "Zero"
     ]
 };

 function leaveSystem() {
    soundManager.playWarp();
    changeGameState(GAME_STATES.GALACTIC_MAP);
    selectedPlanetIndex = -1; // Deselect planets
    handleInteraction(); // Refresh the text log for the sector you are in
}

function renderSystemMap() {
    const systemView = document.getElementById('systemView');
    if (!currentSystemData) return;

    // --- 1. GENERATE FLAVOR DATA ---
    // Create a deterministic seed from coordinates for consistent flavor text
    const flavorSeed = Math.abs((currentSystemData.x * 73856093) ^ (currentSystemData.y * 19349663));
    
    const starTypes = [
        "G2V Yellow Dwarf (Stable)", "M-Type Red Dwarf (Volatile)", 
        "K-Type Orange Star", "F-Type White Star", 
        "Binary Star System", "Neutron Star Remnant", "Protostar Nebula"
    ];
    const starType = starTypes[flavorSeed % starTypes.length];

    const descriptions = [
        "Sensors indicate optimal orbital trajectories. No immediate hazards detected.",
        "System is rich in heavy metals. Asteroid density is higher than average.",
        "Stellar radiation levels are fluctuating. Caution advised during EVA.",
        "A quiet system on the fringes of the sector. Long-range comms are static-heavy.",
        "Traces of ancient ion trails detected. This system was once a trade lane.",
        "Gravitational anomalies detected near the outer planets."
    ];
    const flavorText = descriptions[flavorSeed % descriptions.length];

    // --- THEME CHECK FOR READABILITY ---
    const isLightMode = document.body.classList.contains('light-mode');
    const titleColor = isLightMode ? '#111122' : '#E0FFFF'; 
    const titleShadow = isLightMode ? 'none' : '0 0 15px rgba(0, 224, 224, 0.5)';

    // --- 2. BUILD HTML ---
    // We use the new .system-header-panel class to constrain width
    let html = `
        <div class="system-header-panel">
            <h1 class="sys-title-large" style="color: ${titleColor}; text-shadow: ${titleShadow};">${currentSystemData.name}</h1>
            <div class="sys-meta-row">
                <span>Class: ${starType}</span>
                <span>//</span>
                <span>Bodies: ${currentSystemData.planets.length}</span>
                <span>//</span>
                <!-- 👇 FIX: Pass the raw coordinates, not multiplied by SECTOR_SIZE! -->
                <span>Dominion: ${getFactionAt(currentSystemData.x, currentSystemData.y)}</span>
            </div>
            <div class="sys-flavor-text">"${flavorText}"</div>
        </div>
    `;
    
    // --- 3. THE PLANET GRID ---
    // (This uses the class we added in the previous step)
    html += '<div class="system-planet-grid">';

    currentSystemData.planets.forEach((planet, index) => {
        const borderStyle = (index === selectedPlanetIndex) ? '2px solid #00E0E0' : '1px solid #303060';
        const bgStyle = (index === selectedPlanetIndex) ? 'rgba(0, 224, 224, 0.1)' : 'rgba(0,0,0,0.5)';
       
        const landButtonHTML = planet.biome.landable ?
            `<button class="action-button" style="margin-top: 10px;" onclick="landOnPlanet(${index})">LAND</button>` :
            `<button class="action-button" disabled style="margin-top: 10px; border-color:#444; color:#666;">UNINHABITABLE</button>`;

        // Visually tag planets the player has already explored!
        let statusBadge = "";
        if (planet.scannedThisVisit || planet.minedThisVisit || planet.exploredThisVisit) {
            statusBadge = `<div style="position:absolute; top:-10px; right:-10px; background:var(--success); color:#000; font-size:10px; font-weight:bold; padding:2px 6px; border-radius:10px; box-shadow: 0 0 10px var(--success);">SCANNED</div>`;
        }

        html += `
           <div onclick="selectPlanet(${index})" ondblclick="examinePlanet(${index})" 
                style="border: ${borderStyle}; background: ${bgStyle}; padding: 15px; border-radius: 8px; text-align: center; flex: 1; min-width: 140px; max-width: 220px; cursor: pointer; display: flex; flex-direction: column; justify-content: space-between; transition: all 0.2s;">

                 ${statusBadge}
               
               <div>
                   <div style="font-size: 14px; font-weight:bold; color: #8888AA; margin-bottom: 8px;">PLANET ${index + 1}</div>
                   <img src="${planet.biome.image}" alt="${planet.biome.name}" class="planet-icon-img">
                   <div style="font-weight: bold; color: #00E0E0; margin-top: 5px;">${planet.biome.name}</div>
               </div>
               ${landButtonHTML}
           </div>
       `;
    });
    html += '</div>';

    // --- 4. NAVIGATION FOOTER ---
    html += `
       <div style="margin-top: 40px; width: 100%; max-width: 400px; margin-left: auto; margin-right: auto;">
            <div style="text-align:center; margin-bottom:10px; font-size:12px; color:#666;">(Double-Click a planet to Scan)</div>
            
            <button class="action-button full-width-btn" onclick="leaveSystem()">
               &lt;&lt; ENGAGE HYPERDRIVE (LEAVE SYSTEM)
           </button>
       </div>
    `;

    systemView.innerHTML = html;
    renderUIStats();
}

 function render() {
     // 1. CRITICAL SAFETY CHECK
     // If the game hasn't started yet (Title Screen), do not attempt to render.
     // This prevents errors where the code tries to access player properties (like ship/fuel)
     // that haven't been initialized yet.
     if (currentGameState === GAME_STATES.TITLE_SCREEN) return;

     // 2. State Dispatcher
     // Route the render call to the specific function for the current view.
     switch (currentGameState) {
         case GAME_STATES.GALACTIC_MAP:
             renderGalacticMap(); // Draws the canvas, particles, and map UI
             break;
         case GAME_STATES.SYSTEM_MAP:
             renderSystemMap(); // Draws the DOM-based solar system view
             break;
         case GAME_STATES.PLANET_VIEW:
             renderPlanetView(); // Draws the surface operations view
             break;
         case GAME_STATES.COMBAT:
             renderCombatView(); // Draws the combat UI
             break;
     }
 }

 /* Handles selecting a planet via a mouse click.
  * @param {number} index - The index of the planet that was clicked.
  */
 function selectPlanet(index) {
     if (currentGameState !== GAME_STATES.SYSTEM_MAP) return;
     selectedPlanetIndex = index;
     render(); // Re-render to show the new highlight.
 }

 /**
  * Handles examining a planet via a double-click.
  * @param {number} index - The index of the planet that was double-clicked.
  */

 function examinePlanet(index) {
     if (index < 0 || !currentSystemData || !currentSystemData.planets[index]) {
         logMessage("No target selected.");
         return;
     }
     if (currentGameState !== GAME_STATES.SYSTEM_MAP) return;

     selectedPlanetIndex = index;
     const planet = currentSystemData.planets[index];
     
     // --- NEW: BEAUTIFUL MODAL SCAN ---
     if (typeof openGenericModal === 'function') {
         openGenericModal(`PLANETARY SCAN: ${planet.biome.name.toUpperCase()}`);
         
         const listEl = document.getElementById('genericModalList');
         const detailEl = document.getElementById('genericDetailContent');
         const actionsEl = document.getElementById('genericModalActions');

         listEl.innerHTML = ''; // Hide left pane for full-screen view
         
         const resourcesHtml = planet.biome.resources && planet.biome.resources.length > 0 
            ? planet.biome.resources.map(r => `<span style="color:var(--gold-text); background:rgba(255,215,0,0.1); border:1px solid var(--gold-text); padding:4px 8px; border-radius:4px; font-size:11px; margin-right:5px; display:inline-block; margin-bottom:5px;">${r}</span>`).join('') 
            : "<span style='color:#666;'>No valuable resources detected.</span>";

         detailEl.innerHTML = `
            <div style="text-align:center; padding: 20px;">
                <img src="${planet.biome.image}" style="width:140px; height:140px; object-fit:cover; border-radius:50%; border:2px solid var(--accent-color); margin-bottom:15px; box-shadow: 0 0 25px rgba(0,224,224,0.3);">
                <h3 style="color:var(--accent-color); margin-bottom:10px; letter-spacing: 2px;">${planet.biome.name}</h3>
                
                <div style="background:rgba(0,0,0,0.5); border:1px solid var(--border-color); padding:15px; border-radius:4px; text-align:left; margin-bottom:20px;">
                    <p style="color:var(--text-color); font-size:13px; line-height:1.6; margin:0;">
                        ${planet.biome.description}
                    </p>
                </div>
                
                <div style="text-align:left; background:rgba(0,0,0,0.3); padding: 15px; border-left: 3px solid var(--accent-color);">
                    <div style="font-size:10px; color:var(--accent-color); letter-spacing:1px; margin-bottom:10px;">DETECTED SIGNATURES:</div>
                    ${resourcesHtml}
                </div>
            </div>
         `;
         
         actionsEl.innerHTML = `
            <button class="action-button full-width-btn" style="border-color:var(--accent-color); color:var(--accent-color);" onclick="closeGenericModal(); if(typeof render === 'function') render();">CLOSE SCANNER</button>
         `;
     } else {
         // Fallback just in case
         let scanReport = `Scan of Planet ${index + 1} (${planet.biome.name}):\n`;
         scanReport += `${planet.biome.description}\n`;
         scanReport += `Potential Resources: ${planet.biome.resources.join(', ')}`;
         logMessage(scanReport);
     }
     
     if (typeof render === 'function') render();
 }

function renderGalacticMap() {
    // --- 1. Check Theme & Hardware Status ---
    const isLightMode = document.body.classList.contains('light-mode');
    
    // Performance & Visual Fix: Disable glows on mobile, OR if Light Mode is active!
    const useHighGraphics = window.innerWidth > 768; 

    // --- 2. Calculate Camera Position ---
    const halfViewW = Math.floor(VIEWPORT_WIDTH_TILES / 2);
    const halfViewH = Math.floor(VIEWPORT_HEIGHT_TILES / 2);
    let camX = playerX - halfViewW;
    let camY = playerY - halfViewH;

    // --- 3. Define the logical dimensions of the map (THE ZOOM FIX) ---
    const logicalWidth = VIEWPORT_WIDTH_TILES * TILE_SIZE;
    const logicalHeight = VIEWPORT_HEIGHT_TILES * TILE_SIZE;

    // --- 4. Clear Canvas & Reset Alignment ---
    ctx.clearRect(0, 0, logicalWidth, logicalHeight);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `bold ${TILE_SIZE}px 'Roboto Mono', monospace`;
    
    // --- 5A. DRAW FACTION BACKGROUNDS (LAYER 0) ---
    if (sensorPulseActive) {
        const pulseIntensity = (1 - (sensorPulseRadius / MAX_PULSE_RADIUS)) * 0.2;
        ctx.fillStyle = isLightMode 
            ? `rgba(0, 119, 119, ${0.05 + pulseIntensity})` 
            : `rgba(0, 40, 40, ${0.4 + pulseIntensity})`;
        ctx.fillRect(0, 0, logicalWidth, logicalHeight);
    } else {
        ctx.fillStyle = isLightMode ? '#FFFFFF' : '#000000';
        ctx.fillRect(0, 0, logicalWidth, logicalHeight);
    }

    const tileSize = TILE_SIZE;
    
    for (let y = 0; y < VIEWPORT_HEIGHT_TILES; y++) {
        for (let x = 0; x < VIEWPORT_WIDTH_TILES; x++) {
            const worldX = Math.floor(camX + x);
            const worldY = Math.floor(camY + y);
            
            // 🚨 THE FIX: Calculate faction/hazard directly. 
            // We cannot cache this on the tileData because empty space is a primitive string!
            const factionKey = getFactionAt(worldX, worldY);
            const hazard = getHazardType(worldX, worldY);
            
            // --- FACTION LAYER ---
            const faction = FACTIONS[factionKey];
            
            if (faction && factionKey !== 'INDEPENDENT') {
                let factionBg = faction.bg;
                if (!isLightMode) {
                    factionBg = factionBg.replace('0.08', '0.15'); 
                }
                
                ctx.fillStyle = factionBg;
                ctx.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
            }

            // --- HAZARD LAYER ---
            if (hazard === 'RADIATION_BELT') {
                // Upped the opacity and brightness so it looks like a distinct hazard zone
                ctx.fillStyle = isLightMode ? 'rgba(255, 120, 0, 0.25)' : 'rgba(255, 165, 0, 0.25)';
                ctx.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
                
                // Draw harsh radioactive static sparks
                if (Math.random() < 0.15) {
                    ctx.fillStyle = isLightMode ? '#FF3300' : '#FFAA00';
                    ctx.fillRect((x * tileSize) + Math.random()*tileSize, (y * tileSize) + Math.random()*tileSize, 3, 3);
                }
            }
        }
    }

    // --- 5B. DRAW TILES & OBJECTS (LAYER 1) ---
    for (let y = 0; y < VIEWPORT_HEIGHT_TILES; y++) {
        for (let x = 0; x < VIEWPORT_WIDTH_TILES; x++) {
            const worldX = Math.floor(camX + x);
            const worldY = Math.floor(camY + y);

            const tileData = chunkManager.getTile(worldX, worldY);
            const tileChar = getTileChar(tileData);

            // --- XERXES SPECIAL RENDER ---
            if (tileData && tileData.name && tileData.name.includes("Xerxes")) {
                ctx.save();
                if (useHighGraphics && !isLightMode) { 
                    const pulse = (Math.sin(Date.now() / 500) + 1) / 2;
                    ctx.shadowBlur = 20 + (pulse * 10);
                    ctx.shadowColor = '#8A2BE2'; 
                }
                ctx.fillStyle = '#9933FF';
                ctx.font = `bold ${TILE_SIZE * 1.2}px 'Orbitron', monospace`;
                ctx.fillText("●", x * TILE_SIZE + TILE_SIZE/2, y * TILE_SIZE + TILE_SIZE/2);
                ctx.restore();
                continue; 
            }

            // --- AEGIS DYSON SPHERE RENDER ---
            if (tileData && tileData.name === "Aegis Dyson Sphere") {
                ctx.save();
                const pulse = (Math.sin(Date.now() / 800) + 1) / 2;
                if (useHighGraphics && !isLightMode) { 
                    ctx.shadowBlur = 25 + (pulse * 15);
                    ctx.shadowColor = '#FFD700';
                }
                ctx.fillStyle = '#FFAA00'; 
                const sizeMod = 1.1 + (pulse * 0.1);
                ctx.font = `bold ${TILE_SIZE * sizeMod}px 'Orbitron', monospace`;
                ctx.fillText(tileChar, x * TILE_SIZE + TILE_SIZE/2, y * TILE_SIZE + TILE_SIZE/2);
                ctx.restore();
                continue; 
            }

            // Custom colored tiles (Colonies, etc)
            if (tileData && tileData.customColor) {
                ctx.save();
                if (useHighGraphics && !isLightMode) { 
                    const pulse = (Math.sin(Date.now() / 600) + 1) / 2;
                    ctx.shadowBlur = 12 + (pulse * 8);
                    ctx.shadowColor = tileData.customColor;
                }
                ctx.fillStyle = tileData.customColor;
                ctx.font = `bold ${TILE_SIZE * 1.2}px 'Orbitron', monospace`;
                const charToDraw = tileData.displayChar || tileChar;
                ctx.fillText(charToDraw, x * TILE_SIZE + TILE_SIZE/2, y * TILE_SIZE + TILE_SIZE/2);
                ctx.restore();
                continue; 
            }

            // Standard Tile Colors
            switch (tileChar) {

                case BLACK_HOLE_CHAR_VAL:
                    ctx.save();
                    // 1. Draw Event Horizon (The dark center)
                    ctx.beginPath();
                    ctx.arc(x * TILE_SIZE + TILE_SIZE/2, y * TILE_SIZE + TILE_SIZE/2, TILE_SIZE * 0.4, 0, Math.PI*2);
                    ctx.fillStyle = '#000';
                    ctx.fill();
                    
                    // 2. Draw Accretion Disk (The glowing purple ring)
                    const rot = Date.now() / 500; // Constantly rotating
                    if (useHighGraphics && !isLightMode) {
                        ctx.shadowBlur = 30;
                        ctx.shadowColor = '#9933FF';
                    }
                    ctx.beginPath();
                    ctx.ellipse(x * TILE_SIZE + TILE_SIZE/2, y * TILE_SIZE + TILE_SIZE/2, TILE_SIZE, TILE_SIZE * 0.3, rot, 0, Math.PI*2);
                    ctx.strokeStyle = '#9933FF';
                    ctx.lineWidth = 2;
                    ctx.stroke();
                    ctx.restore();
                    continue; // Skip the standard text render below so it doesn't draw the "B" on top!

                case STAR_CHAR_VAL: 
                    const phase = worldX + (worldY * 3); 
                    ctx.globalAlpha = 0.85 + (Math.sin((Date.now() / 2000) + phase) * 0.15);
                    
                    if (!tileData.visualStarData) {
                        tileData.visualStarData = generateStarData(worldX, worldY);
                    }
                    const visualStarData = tileData.visualStarData;
                    
                    let starColor = visualStarData.color;
                    if (isLightMode) {
                        if (visualStarData.class === "A") starColor = "#444444";       
                        else if (visualStarData.class === "F") starColor = "#999900";  
                        else if (visualStarData.class === "B") starColor = "#3355BB";  
                        else if (visualStarData.class === "O") starColor = "#0033AA";  
                    }
                    
                    ctx.fillStyle = starColor; 
                    
                    // 🚨 Bypassing the browser ghost-box bug by completely isolating the shadow rendering
                    if (useHighGraphics && !isLightMode) {
                        ctx.save(); // Lock the canvas state
                        ctx.shadowBlur = (visualStarData.class === "O" || visualStarData.class === "B") ? 15 : 5;
                        ctx.shadowColor = starColor;
                        ctx.fillText(tileChar, x * TILE_SIZE + TILE_SIZE / 2, y * TILE_SIZE + TILE_SIZE / 2);
                        ctx.restore(); // Instantly wipe the shadow state clean

                        ctx.globalAlpha = 1.0;

                        continue; // Skip the standard text rendering below since we just drew it!
                    } 
                    break;
                case PLANET_CHAR_VAL: ctx.fillStyle = isLightMode ? '#0066CC' : '#88CCFF'; break;
                case STARBASE_CHAR_VAL: 
                    ctx.save();
                    const pulse = (Math.sin(Date.now() / 300) + 1) / 2; 
                    if (useHighGraphics && !isLightMode) { 
                        ctx.shadowBlur = 15 + (pulse * 15); 
                        ctx.shadowColor = isLightMode ? '#008888' : '#00FFFF'; 
                    }
                    ctx.fillStyle = isLightMode ? '#008888' : '#00FFFF';
                    const sizeMod = 1.0 + (pulse * 0.1); 
                    ctx.font = `bold ${TILE_SIZE * 1.3 * sizeMod}px 'Orbitron', monospace`;
                    ctx.fillText(tileChar, x * TILE_SIZE + TILE_SIZE / 2, y * TILE_SIZE + TILE_SIZE / 2);
                    ctx.restore(); 
                    continue; // Skip standard render so we don't draw it twice!
                case OUTPOST_CHAR_VAL: ctx.fillStyle = isLightMode ? '#228822' : '#AADD99'; break;
                case 'h': ctx.fillStyle = isLightMode ? '#0088AA' : '#00FFFF'; break;
                case ASTEROID_CHAR_VAL: 
                    ctx.fillStyle = (tileData && tileData.mined) ? '#555555' : (isLightMode ? '#CC6600' : '#FFAA66'); 
                    break;
                case NEBULA_CHAR_VAL: ctx.fillStyle = isLightMode ? '#8822BB' : '#DD99FF'; break;
                case DERELICT_CHAR_VAL: 
                    // 👇 BUG FIX: Changed .studied to .looted so it only turns grey when fully stripped of physical salvage!
                    ctx.fillStyle = (tileData && tileData.looted) ? '#555555' : (isLightMode ? '#336699' : '#88AACC'); 
                    break;
                case ANOMALY_CHAR_VAL: ctx.fillStyle = isLightMode ? '#CC00CC' : '#FF33FF'; break;
                case WORMHOLE_CHAR_VAL: ctx.fillStyle = isLightMode ? '#CC8800' : '#FFB800'; break;
                
                // Render the Stargate!
                case 'Ω': 
                    ctx.save();
                    const gatePulse = (Math.sin(Date.now() / 400) + 1) / 2;
                    if (useHighGraphics && !isLightMode) {
                        ctx.shadowBlur = 15 + (gatePulse * 15);
                        ctx.shadowColor = '#FFD700'; // Glowing Gold!
                    }
                    ctx.fillStyle = '#FFD700';
                    ctx.font = `bold ${TILE_SIZE * 1.3}px 'Orbitron', monospace`;
                    ctx.fillText(tileChar, x * TILE_SIZE + TILE_SIZE/2, y * TILE_SIZE + TILE_SIZE/2);
                    ctx.restore();
                    continue; // Skip standard text render
                case NEXUS_CHAR_VAL: ctx.fillStyle = isLightMode ? '#008888' : '#40E0D0'; break;
                case PIRATE_CHAR_VAL: ctx.fillStyle = isLightMode ? '#CC0000' : '#FF5555'; break;
                case EMPTY_SPACE_CHAR_VAL:
                default:
                    ctx.fillStyle = isLightMode ? '#444455' : '#909090';
                    break;
            }

            // Standard render for non-glowing objects
            ctx.fillText(tileChar, x * TILE_SIZE + TILE_SIZE / 2, y * TILE_SIZE + TILE_SIZE / 2);
            
            // Clean slate for the next tile
            ctx.globalAlpha = 1.0;
            ctx.shadowBlur = 0; 
            ctx.shadowColor = 'transparent'; 
        } 
    } 

    // --- 6. Draw Dynamic Entities (LAYER 2) ---
    const playerScreenX = (playerX - camX) * TILE_SIZE + TILE_SIZE / 2;
    const playerScreenY = (playerY - camY) * TILE_SIZE + TILE_SIZE / 2;

    // Draw Pulse Ring
    if (sensorPulseActive) {
        ctx.beginPath();
        ctx.arc(playerScreenX, playerScreenY - (TILE_SIZE/4), sensorPulseRadius, 0, 2 * Math.PI);
        ctx.strokeStyle = cachedAccentColor;
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    // --- BOUNTY TRACKING RETICLE ---
    if (typeof playerActiveBounty !== 'undefined' && playerActiveBounty !== null) {
        const screenX = playerActiveBounty.x - camX;
        const screenY = playerActiveBounty.y - camY;

        if (screenX >= 0 && screenX < VIEWPORT_WIDTH_TILES && screenY >= 0 && screenY < VIEWPORT_HEIGHT_TILES) {
            const pixelX = screenX * TILE_SIZE;
            const pixelY = screenY * TILE_SIZE;
            
            ctx.save();
            const pulse = Math.abs(Math.sin(Date.now() / 300));
            ctx.strokeStyle = `rgba(255, 50, 50, ${0.4 + (pulse * 0.6)})`;
            ctx.lineWidth = 2;
            
            if (useHighGraphics && !isLightMode) { 
                ctx.shadowBlur = 10;
                ctx.shadowColor = getThemeColor('--danger', '#FF5555');
            }
            
            const m = 4; 
            const s = TILE_SIZE;
            ctx.beginPath();
            ctx.moveTo(pixelX - m + 8, pixelY - m); ctx.lineTo(pixelX - m, pixelY - m); ctx.lineTo(pixelX - m, pixelY - m + 8);
            ctx.moveTo(pixelX - m, pixelY + s + m - 8); ctx.lineTo(pixelX - m, pixelY + s + m); ctx.lineTo(pixelX - m + 8, pixelY + s + m);
            ctx.moveTo(pixelX + s + m - 8, pixelY - m); ctx.lineTo(pixelX + s + m, pixelY - m); ctx.lineTo(pixelX + s + m, pixelY - m + 8);
            ctx.moveTo(pixelX + s + m, pixelY + s + m - 8); ctx.lineTo(pixelX + s + m, pixelY + s + m); ctx.lineTo(pixelX + s + m - 8, pixelY + s + m);
            ctx.stroke();
            ctx.restore();
        }
    }

    // Draw Particles
    activeParticles.forEach(p => {
        const screenX = (p.x - camX) * TILE_SIZE;
        const screenY = (p.y - camY) * TILE_SIZE;
        if (screenX >= -TILE_SIZE && screenX <= logicalWidth && screenY >= -TILE_SIZE) {
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.life; 
            ctx.fillRect(screenX, screenY, p.size, p.size);
            ctx.globalAlpha = 1.0; 
        }
    });

    // --- 6. DRAW UNIFIED ENTITIES (LAYER 2) ---
    // Build a unified render list from Native ECS and Legacy Arrays
    let renderList = [...EntityManager.entities]; 
    
    if (typeof activeEnemies !== 'undefined') activeEnemies.forEach(e => renderList.push({ ...e, char: e.char || 'V', color: e.color || '#FF5555', hasSensorCone: !e.isProbe }));
    if (typeof activeNPCs !== 'undefined') activeNPCs.forEach(e => renderList.push({ ...e, hasSensorCone: true }));
    
    if (typeof activePlayerDrones !== 'undefined') activePlayerDrones.forEach(e => renderList.push({ ...e, char: e.state === 'MINING' ? '⛏' : 'd', color: '#00FF00', glowColor: '#00FF00', fontSize: 0.7 }));
    if (typeof activeDistressCalls !== 'undefined') activeDistressCalls.forEach(e => renderList.push({ ...e, char: '?', color: '#FFAA00', glowColor: '#FFAA00', pulseSpeed: 150, showTimerBar: true, timerMax: 60, timerCurrent: e.turnsRemaining }));
    if (typeof activeSkirmishes !== 'undefined') activeSkirmishes.forEach(e => renderList.push({ ...e, char: '⚔️', color: 'rgba(255, 100, 0, 0.8)', glowColor: '#FF4400', pulseSpeed: 200, fontSize: 1.2 }));

    // This draws EVERYTHING using the new advanced parameters!
    renderList.forEach(entity => {
        const screenX = (entity.x - camX) * TILE_SIZE + TILE_SIZE / 2;
        const screenY = (entity.y - camY) * TILE_SIZE + TILE_SIZE / 2;
        
        if (screenX >= -TILE_SIZE && screenX <= logicalWidth && screenY >= -TILE_SIZE && screenY <= logicalHeight) {
            ctx.save();
            
            // 1. Draw Auras / Sensor Cones / Glows
            if (entity.glowColor) {
                const pulse = entity.pulseSpeed ? (Math.sin(Date.now() / entity.pulseSpeed) + 1) / 2 : 1;
                if (useHighGraphics && !isLightMode) {
                    ctx.shadowBlur = (entity.glowRadius || 15) + (pulse * 5);
                    ctx.shadowColor = entity.glowColor;
                }
                
                if (entity.hasSensorCone && useHighGraphics && !isLightMode) {
                    ctx.beginPath();
                    ctx.arc(screenX, screenY, TILE_SIZE * 3.5, 0, Math.PI * 2);
                    ctx.fillStyle = entity.color + '11'; 
                    ctx.fill();
                    ctx.strokeStyle = entity.color + '44'; 
                    ctx.stroke();
                }
            }

            // 2. Draw the Entity Character
            ctx.fillStyle = entity.color || '#FFFFFF';
            const fontSize = entity.fontSize ? (TILE_SIZE * entity.fontSize) : TILE_SIZE;
            ctx.font = `bold ${fontSize}px 'Orbitron', monospace`;
            ctx.fillText(entity.char || '?', screenX, screenY);
            
            // 3. Draw UI Bars (e.g., Distress Call Timers)
            if (entity.showTimerBar && entity.timerMax && entity.timerCurrent) {
                ctx.fillStyle = entity.color;
                const barWidth = (entity.timerCurrent / entity.timerMax) * TILE_SIZE;
                ctx.fillRect(screenX - (TILE_SIZE/2), screenY - (TILE_SIZE/2) - 4, barWidth, 2);
            }

            ctx.restore();
        }
    });

    // Draw Player (GHOST MODE)
    if (currentCombatContext) {
        ctx.fillStyle = '#FF5555';
        ctx.fillText(PLAYER_CHAR_VAL, playerScreenX, playerScreenY);
    } else if (isSilentRunning) {
        ctx.fillStyle = '#555555'; 
        ctx.fillText(PLAYER_CHAR_VAL, playerScreenX, playerScreenY);
        ctx.beginPath();
        ctx.arc(playerScreenX, playerScreenY, TILE_SIZE/2, 0, Math.PI*2);
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.stroke();
    } else {
        ctx.fillStyle = isLightMode ? '#000000' : '#FFFFFF'; 
        ctx.fillText(PLAYER_CHAR_VAL, playerScreenX, playerScreenY);
    }

    // 🚨 Draw Active Escort Wingman!
    if (window.concordEscortJumps && window.concordEscortJumps > 0) {
        // Use Date.now() to make the ship continuously orbit the player smoothly!
        const time = Date.now() / 600; 
        const escortX = playerScreenX + Math.cos(time) * (TILE_SIZE * 1.2);
        const escortY = playerScreenY + Math.sin(time) * (TILE_SIZE * 1.2);
        
        ctx.save();
        ctx.fillStyle = '#00AAFF'; // Concord Blue
        ctx.font = `bold ${TILE_SIZE * 0.8}px 'Orbitron', monospace`;
        if (useHighGraphics && !isLightMode) {
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#00AAFF';
        }
        ctx.fillText('V', escortX, escortY); // 'V' represents a military gunship
        ctx.restore();
    }

    // Draw Floating Text
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        const screenX = (ft.x - camX) * TILE_SIZE;
        const screenY = (ft.y - camY) * TILE_SIZE + ft.offsetY;
        
        ctx.save(); // 🚨 Lock the canvas state so font sizes don't leak!
        
        ctx.fillStyle = ft.color;
        ctx.globalAlpha = ft.life;
        ctx.font = `bold 14px 'Orbitron', monospace`;
        if (useHighGraphics && !isLightMode) { ctx.shadowBlur = 5; ctx.shadowColor = ft.color; }
        ctx.fillText(ft.text, screenX, screenY);
        
        ctx.restore(); // 🚨 Revert the canvas back to normal sizes!
        
        if (currentGameState === GAME_STATES.GALACTIC_MAP) {
            ft.offsetY -= 0.5; // Float up
            ft.life -= 0.02;   // Fade out
            if (ft.life <= 0) floatingTexts.splice(i, 1);
        }
    }

    // --- 7. Update UI Stats ---
    if (!particleAnimationId) {
        document.getElementById('versionInfo').textContent = `Wayfinder: Echoes of the Void - ${GAME_VERSION}`;
        if (typeof renderUIStats === 'function') renderUIStats();
    }

    // Check if the player turned off the compass!
    if (window.navAssistEnabled === false) return;

    // --- DYNAMIC WAYPOINT COMPASS ---
    // Look for an active target (Bounty, Rescue, or Delivery Mission)
    let targetPoint = null;
    let targetColor = "var(--accent-color)";
    let targetLabel = "NAV";

    if (isAwaitingRescue && rescueTargetStation) {
        targetPoint = { x: rescueTargetStation.x, y: rescueTargetStation.y };
        targetColor = getThemeColor('--warning', '#FFAA00');
        targetLabel = "TUG";
    } else if (playerActiveBounty) {
        targetPoint = { x: playerActiveBounty.x, y: playerActiveBounty.y };
        targetColor = getThemeColor('--danger', '#FF5555');
        targetLabel = "KILL";
    } else if (typeof mystery_first_nexus_location !== 'undefined' && mystery_first_nexus_location && playerCargo['WAYFINDER_CORE'] > 0) {
        targetPoint = { x: mystery_first_nexus_location.x, y: mystery_first_nexus_location.y, name: "The First Nexus" };
        targetColor = "#40E0D0";
        targetLabel = "NEXUS";
    } else if (playerActiveMission && playerActiveMission.type === "DELIVERY" && !playerActiveMission.isComplete) {
        const destName = playerActiveMission.objectives[0].destinationName;
        if (LOCATIONS_DATA[destName]) {
            targetPoint = { x: LOCATIONS_DATA[destName].coords.x, y: LOCATIONS_DATA[destName].coords.y };
            targetColor = getThemeColor('--gold-text', '#FFD700');
            targetLabel = "DROP";
        }
    } else if (playerActiveMission && playerActiveMission.isComplete && LOCATIONS_DATA[playerActiveMission.giver]) {
        targetPoint = { x: LOCATIONS_DATA[playerActiveMission.giver].coords.x, y: LOCATIONS_DATA[playerActiveMission.giver].coords.y };
        targetColor = getThemeColor('--success', '#00FF00');
        targetLabel = "TURN-IN";
    }

    // If we have a target, draw the compass pointer on the edge of the screen!
    if (targetPoint) {
        const dx = targetPoint.x - playerX;
        const dy = targetPoint.y - playerY;
        const dist = Math.sqrt(dx * dx + dy * dy);

        // Only draw the compass if the target is off-screen (further than half the viewport)
        if (dist > Math.min(VIEWPORT_WIDTH_TILES, VIEWPORT_HEIGHT_TILES) / 2) {
            const angle = Math.atan2(dy, dx);
            
            // Calculate screen edge intersection
            const padding = TILE_SIZE; // Keep it inside the canvas edge
            const cx = logicalWidth / 2;
            const cy = logicalHeight / 2;
            
            // Map the angle to the boundaries of the canvas
            let edgeX = cx + Math.cos(angle) * (cx - padding);
            let edgeY = cy + Math.sin(angle) * (cy - padding);
            
            // Clamp to a rectangle instead of an oval
            edgeX = Math.max(padding, Math.min(logicalWidth - padding, edgeX));
            edgeY = Math.max(padding, Math.min(logicalHeight - padding, edgeY));

            ctx.save();
            ctx.translate(edgeX, edgeY);
            ctx.rotate(angle);

            // Draw the Holographic Arrow
            ctx.beginPath();
            ctx.moveTo(10, 0);
            ctx.lineTo(-10, -8);
            ctx.lineTo(-5, 0);
            ctx.lineTo(-10, 8);
            ctx.closePath();
            
            ctx.fillStyle = targetColor;
            if (useHighGraphics && !isLightMode) {
                ctx.shadowBlur = 10;
                ctx.shadowColor = targetColor;
            }
            ctx.fill();
            
            // Pulse opacity based on distance (Flashes faster as you get closer)
            const pulseSpd = Math.max(200, dist * 10);
            ctx.globalAlpha = 0.5 + (Math.sin(Date.now() / pulseSpd) * 0.5);

            ctx.restore(); // Un-rotate to draw text perfectly flat

            // Draw the Distance/Label Text
            ctx.save();
            ctx.fillStyle = targetColor;
            ctx.font = `bold 10px 'Orbitron', monospace`;
            
            // Nudge text away from the arrow so they don't overlap
            const textOffsetX = Math.cos(angle) * -25; 
            const textOffsetY = Math.sin(angle) * -25;
            
            ctx.fillText(`${Math.floor(dist)}u`, edgeX + textOffsetX, edgeY + textOffsetY - 6);
            ctx.fillText(targetLabel, edgeX + textOffsetX, edgeY + textOffsetY + 6);
            
            ctx.restore();
        }
    }
}

// ==========================================
// --- QoL: RE-ENTER / DOCK AT CURRENT TILE ---
// ==========================================

function reEnterCurrentTile() {
    if (typeof currentGameState !== 'undefined' && currentGameState !== 'galactic_map') {
        return;
    }

    const tileData = chunkManager.getTile(playerX, playerY);
    const tileChar = getTileChar(tileData);

    if (tileChar === '#' || tileChar === 'O' || tileChar === OUTPOST_CHAR_VAL || (tileData && tileData.name)) {
        if (typeof soundManager !== 'undefined') soundManager.playUIClick();
        if (typeof showToast === 'function') showToast("DOCKING SEQUENCE INITIATED", "info");

        // handleInteraction() already runs performCustomsScan() and routes to Station / Xerxes / Planet / Waystation UI
        if (typeof handleInteraction === 'function') {
            handleInteraction();
        }
    } else {
        if (typeof showToast === 'function') showToast("NO DOCKING TARGET DETECTED", "warning");
        logMessage("Sensors detect only empty space here. Nothing to interact with.");
    }
}

// Universal Loot Generator
function generateLoot(lootTable) {
    // Expected format: [ { id: 'IRON', weight: 50, min: 1, max: 5 }, { id: 'GOLD', weight: 5, min: 1, max: 2 } ]
    const roll = Math.random() * lootTable.reduce((sum, item) => sum + item.weight, 0);
    let cumulative = 0;
    
    for (const item of lootTable) {
        cumulative += item.weight;
        if (roll <= cumulative) {
            // Found our item! Calculate the random quantity
            const qty = item.min + Math.floor(Math.random() * (item.max - item.min + 1));
            return { id: item.id, qty: qty };
        }
    }
    // Fallback to the most common item if rounding errors occur
    const fallback = lootTable[0];
    return { id: fallback.id, qty: fallback.min };
}

function processLootTable(tableName) {
    const table = LOOT_TABLES[tableName];
    if (!table) return;

    const outcome = getWeightedRandomOutcome(table);
    logMessage(outcome.text);

    // Handle specific outcome types
    if (outcome.type === "ITEM") {
        const itemDef = typeof COMMODITIES !== 'undefined' ? COMMODITIES[outcome.id] : null;
        const weightPerUnit = (itemDef && itemDef.weight !== undefined) ? itemDef.weight : 1;
        
        const qty = outcome.min + Math.floor(Math.random() * (outcome.max - outcome.min + 1));
        const spaceLeft = PLAYER_CARGO_CAPACITY - currentCargoLoad;
        
        // BUG FIX: Calculate how many we can ACTUALLY fit based on the item's weight!
        const maxFit = Math.floor(spaceLeft / weightPerUnit);
        const actualQty = Math.min(qty, maxFit);

        if (actualQty > 0) {
            playerCargo[outcome.id] = (playerCargo[outcome.id] || 0) + actualQty;
            updateCurrentCargoLoad();
            logMessage(`Received: ${actualQty} x ${itemDef ? itemDef.name : outcome.id}`, true);
            if (actualQty < qty) logMessage("Cargo full! Left remainder behind.", true);
        } else {
            logMessage("Cargo full! Item discarded.", true);
        }
    }
    else if (outcome.type === "CREDITS") {
        const amt = outcome.min + Math.floor(Math.random() * (outcome.max - outcome.min + 1));
        playerCredits += amt;
        logMessage(`Credits +${amt}`, true);
    }
    else if (outcome.type === "XP") {
        playerXP += outcome.amount;
        checkLevelUp();
    }
    else if (outcome.type === "HEAL") {
        playerShields = MAX_SHIELDS;
        logMessage("Shields restored to 100%.", true);
    }
    else if (outcome.type === "TRAP_PLASMA") {
        // Route this through the master GameBus so it triggers Game Over screens and haptics properly!
        if (typeof GameBus !== 'undefined') {
            GameBus.emit('HULL_DAMAGED', { amount: outcome.damage, reason: "Derelict Plasma Trap" });
        } else {
            playerHull -= outcome.damage;
        }
    }
    else if (outcome.type === "TRAP_PIRATE") {
        if (typeof startCombat === 'function') startCombat();
    }
    
    if (typeof renderUIStats === 'function') renderUIStats();
}

 function triggerSensorPulse() {
     if (sensorPulseActive) return; // Prevent spamming
     sensorPulseActive = true;
     sensorPulseRadius = 0;

     function animatePulse() {
         if (!sensorPulseActive) return;

         // Stop animating if we switch views (e.g. to Codex or Combat)
         if (currentGameState !== GAME_STATES.GALACTIC_MAP) {
             sensorPulseActive = false;
             return;
         }

         sensorPulseRadius += 5; // Speed of the pulse

         if (sensorPulseRadius >= MAX_PULSE_RADIUS) {
             sensorPulseActive = false;
             render(); // Final clear
         } else {
             render(); // Redraw frame
             requestAnimationFrame(animatePulse);
         }
     }
     animatePulse();
 }

 /**
  * Selects a random outcome from a list of weighted outcomes.
  * Each outcome object must have a 'weight' property (number).
  * @param {Array<object>} outcomes - The array of weighted outcome objects.
  * @returns {object} The chosen outcome.
  */

 function getWeightedRandomOutcome(outcomes) {
     const totalWeight = outcomes.reduce((sum, o) => sum + (o.weight || 1), 0);
     let random = Math.random() * totalWeight;

     for (const outcome of outcomes) {
         const weight = outcome.weight || 1; // Default to 1 if no weight is given
         if (random < weight) {
             return outcome;
         }
         random -= weight;
     }
     // Fallback in case of rounding errors
     return outcomes[outcomes.length - 1];
 }

function getCombinedLocationData(x, y) {
     const tileObject = chunkManager.getTile(x, y);

     // Check if the tile is a location type (starbase, planet, etc.)
     if (tileObject && tileObject.type === 'location') {
         return tileObject; // Return the location data object
     }

     // If it's not a location, return null
     return null;
 }

// ==========================================
// --- MASTER GAME TICK ENGINE (DECOUPLED) ---
// ==========================================

function processGameTick(timeAmount, isMovement = false) {
    // 1. Advance the universal clock (Shields, Regen, etc.)
    if (typeof advanceGameTime === 'function') advanceGameTime(timeAmount);

    // 2. Broadcast the Tick Event to all modular systems
    // The 'interrupt' flag solves the "Time Stop Combat Bug"!
    let tickState = { timeAmount, isMovement, interrupt: false };
    
    if (typeof GameBus !== 'undefined') {
        GameBus.emit('TICK_PROCESSED', tickState);
    }

    // 3. Returns true ONLY if combat/death interrupted the movement step
    return tickState.interrupt; 
}

// ==========================================
// --- TICK LISTENERS (MODULAR SYSTEMS) ---
// ==========================================

// --- SYSTEM 1: HAZARDS, STEALTH & COMBAT ---
GameBus.on('TICK_PROCESSED', (tick) => {
    if (tick.interrupt) return;
    const { isMovement } = tick;

    // 1. STEALTH HEAT MECHANIC (Left intact - this is a player-driven action consequence)
    if (isSilentRunning) {
        stealthHeat++;
        if (stealthHeat > 5) {
            const dmg = 5 + ((stealthHeat - 5) * 2); 
            if (playerShields > 0) {
        playerShields -= dmg;
            if (playerShields < 0) { 
                const spill = Math.abs(playerShields);
                playerShields = 0; 
                GameBus.emit('HULL_DAMAGED', { amount: spill, reason: "Melted by Stealth Core Overload" });
            }
        } else { 
            GameBus.emit('HULL_DAMAGED', { amount: dmg, reason: "Melted by Stealth Core Overload" }); 
        }
            
            if (Math.random() < 0.5 || !isMovement) {
                logMessage(`<span style='color:var(--danger)'>[ STEALTH ] Heat sinks overloaded! Core melting! Took ${dmg} damage.</span>`);
                if (typeof triggerDamageEffect === 'function') triggerDamageEffect(); 
                if (typeof soundManager !== 'undefined') soundManager.playShieldHit();
            }
            if (playerHull <= 0) {
                if (typeof GameBus !== 'undefined') GameBus.emit('HULL_DAMAGED', { amount: 0, reason: "Melted by Stealth Core Overload" });
                tick.interrupt = true; return; 
            }
        }
    } else if (stealthHeat > 0) {
        stealthHeat = Math.max(0, stealthHeat - 2); 
        if (stealthHeat === 0) logMessage("<span style='color:var(--success)'>[ STEALTH ] Heat sinks fully flushed. Temperatures nominal.</span>");
    }

    // 2. RADIATION HAZARDS (Left intact - environmental hazard)
    const hazard = getHazardType(playerX, playerY);
    
    // Check the HEALTH_PHYSICIST perk BEFORE applying damage!
    const hasRadShield = (playerShip.components.utility === 'UTIL_DOSIMETRY_ARRAY') || 
                         (typeof hasPlayerPerk === 'function' && hasPlayerPerk('HEALTH_PHYSICIST'));
                         
    if (hazard === 'RADIATION_BELT' && !hasRadShield) {
        if (playerShields > 0) {
            playerShields = Math.max(0, playerShields - 5.0);
            if (isMovement && Math.random() < 0.40) logMessage("<span style='color:var(--warning)'>Dosimeters detect Ionized Radiation Belt. Shields degrading rapidly!</span>");
        } else {
            playerFuel = Math.max(0, playerFuel - 3.0); 
            if (isMovement && Math.random() < 0.40) logMessage("<span style='color:var(--danger)'>Radiation interfering with plasma injectors. Excess fuel consumed!</span>");
        }
        if (Math.random() < 0.25) {
            if (typeof triggerDamageEffect === 'function') triggerDamageEffect();
            if (typeof spawnParticles === 'function') spawnParticles(playerX, playerY, 'explosion');
        }
    }

    // 3. GRAVITY WELLS (BLACK HOLES)
    if (isMovement) {
        let pulledByBlackHole = false;
        for (let dy = -3; dy <= 3; dy++) {
            for (let dx = -3; dx <= 3; dx++) {
                if (dx === 0 && dy === 0) continue;
                const tile = chunkManager.getTile(playerX + dx, playerY + dy);
                if (getTileChar(tile) === BLACK_HOLE_CHAR_VAL) {
                    
                    // Safely unlock lore upon getting pulled, not just dying!
                    if (typeof unlockLoreEntry === 'function') unlockLoreEntry("PHENOMENON_BLACK_HOLE");

                    const hasNavCore = playerCargo['PRECURSOR_NAV_CORE'] > 0;
                    const hasVoidDiver = typeof playerPerks !== 'undefined' && playerPerks.has('VOID_DIVER');
                    if (hasNavCore || hasVoidDiver) {
                        if (Math.random() < 0.3) {
                            logMessage("<span style='color:var(--accent-color); font-weight:bold;'>[ SLINGSHOT ] You rode the gravity well, launching forward with 0 fuel cost!</span>");
                            playerFuel += 1.0; 
                        }
                    } else {
                        // Clamp fuel to 0 so it doesn't go negative!
                        playerX += Math.sign(dx); playerY += Math.sign(dy); 
                        playerFuel = Math.max(0, playerFuel - 1.0); 
                        
                        logMessage("<span style='color:var(--danger); font-weight:bold;'>[ EVENT HORIZON ] Massive gravity well detected! Ship is being pulled in!</span>");
                        if (typeof triggerHaptic === 'function') triggerHaptic([50, 100]);
                        if (typeof triggerDamageEffect === 'function') triggerDamageEffect();
                    }
                    pulledByBlackHole = true; break;
                }
            }
            if (pulledByBlackHole) break;
        }
        const currentTile = chunkManager.getTile(playerX, playerY);
        if (getTileChar(currentTile) === BLACK_HOLE_CHAR_VAL) {
            playerHull = 0;
            logMessage("<span style='color:var(--danger)'>[ SPAGHETTIFICATION ] Crushed by the singularity.</span>");
            if (typeof triggerGameOver === 'function') triggerGameOver("Crushed by a Black Hole");
            tick.interrupt = true; return;
        }
    }

    // 4. HOT CARGO PURSUITS (Reduced from 8% to 0.8%, Stealth tracking from 10% to 1%)
    if (playerCargo['HOT_CARGO'] > 0 && isMovement) {
        if (!isSilentRunning && Math.random() < 0.008) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 5 + Math.floor(Math.random() * 3);
            const eX = Math.floor(playerX + Math.cos(angle) * dist);
            const eY = Math.floor(playerY + Math.sin(angle) * dist);
            if (typeof activeEnemies !== 'undefined') {
                activeEnemies.push({
                    x: eX, y: eY, id: "HUNTER_" + Date.now(), type: "CONCORD_HUNTER",
                    name: "Aegis Pursuit Craft", char: "V", color: "#00AAFF",
                    shipClassKey: "CONCORD_ENFORCER", difficultyMultiplier: 1.5
                });
                logMessage("<span style='color:var(--danger); font-weight:bold;'>[ WARNING ] Slip-space rupture detected! Concord Pursuit Craft has locked onto your contraband signal!</span>");
                if (typeof triggerDamageEffect === 'function') triggerDamageEffect(); 
                if (typeof soundManager !== 'undefined') soundManager.playWarning();
            }
        } else if (isSilentRunning && Math.random() < 0.01) {
            logMessage("<span style='color:#555'>[ STEALTH ] Sensors detect Aegis interceptors searching the nearby sector, but your signature is masked.</span>");
        }
    }

    // 5. IMMEDIATE COMBAT COLLISIONS
    if (typeof activeEnemies !== 'undefined') {
        const enemyAtLoc = activeEnemies.find(e => e.x === playerX && e.y === playerY);
        if (enemyAtLoc) {
            // 👇 FIX: Prevent instantaneous self-recovery of probes if the player triggers a Wait tick
            if (enemyAtLoc.isProbe && !isMovement) return; 

            if (typeof triggerHaptic === 'function') triggerHaptic(200);
            
            // Do NOT delete Probes immediately! 
            // Exploration.js will handle removing them only if you actually have cargo space.
            if (!enemyAtLoc.isProbe && typeof removeEnemyAt === 'function') {
                removeEnemyAt(playerX, playerY);
            }
            
            if (enemyAtLoc.isLegendary || enemyAtLoc.isProbe || (enemyAtLoc.shipClassKey && (enemyAtLoc.shipClassKey.includes('CONCORD') || enemyAtLoc.shipClassKey.includes('KTHARR')))) {
                if (typeof startCombat === 'function') startCombat(enemyAtLoc);
            } else {
                if (typeof initiatePirateExtortion === 'function') initiatePirateExtortion(enemyAtLoc);
                else if (typeof startCombat === 'function') startCombat(enemyAtLoc);
            }
            tick.interrupt = true; return; 
        }
    }
});

// --- SYSTEM 2: WORLD EVENTS, TRAFFIC, & MEMORY ---
GameBus.on('TICK_PROCESSED', (tick) => {
    if (tick.interrupt) return;
    const { isMovement } = tick;

    if (isMovement) {
        // Trigger the advanced mercenary theft logic (from crew.js)
        if (typeof processMercenaryDrawbacks === 'function') processMercenaryDrawbacks();
        
        // Trigger the escort countdown logic (from script.js)
        if (typeof processConcordEscort === 'function') processConcordEscort();
    }

    if (typeof playerNotoriety !== 'undefined' && playerNotoriety > 0) {
        if (!window.lastNotorietyDecayTime || currentGameDate < window.lastNotorietyDecayTime) {
            window.lastNotorietyDecayTime = currentGameDate;
        }
        if (currentGameDate - window.lastNotorietyDecayTime >= 15.0) {
            if (typeof updatePlayerNotoriety === 'function') updatePlayerNotoriety(-1); 
            window.lastNotorietyDecayTime = currentGameDate;
            if (playerNotoriety === 0) {
                logMessage("<span style='color:var(--success)'>Concord warrants have expired. Your record is clean.</span>");
                if (typeof showToast === 'function') showToast("WARRANTS EXPIRED", "success");
            } else {
                logMessage("<span style='color:var(--item-desc-color)'>Heat fading. Concord patrols are scaling back their search.</span>");
            }
        }
    }

    if (typeof updateSectorState === 'function') updateSectorState();
    if (typeof chunkManager !== 'undefined') {
        const pCX = Math.floor(playerX / chunkManager.CHUNK_SIZE);
        const pCY = Math.floor(playerY / chunkManager.CHUNK_SIZE);
        chunkManager.pruneChunks(pCX, pCY);
    }

    if (typeof updateEnemies === "function") updateEnemies();

    // If updateEnemies triggered combat or extortion, halt the tick immediately!
    // This prevents Step 6 (handleInteraction) from firing on top of the combat screen.
    if ((typeof currentGameState !== 'undefined' && currentGameState === 'combat') || 
        (typeof pendingExtortionEnemy !== 'undefined' && pendingExtortionEnemy)) {
        tick.interrupt = true;
        return;
    }

    if (typeof updatePlayerDrones === "function") updatePlayerDrones();

    // COMET CHASING (Reduced from 1% to 0.1%)
    if (isMovement && typeof EntityManager !== 'undefined') {
        const activeCometCount = EntityManager.entities.filter(e => e.isComet).length;
        if (activeCometCount === 0 && Math.random() < 0.001) {
            const angle = Math.random() * Math.PI * 2;
            const dist = Math.floor(VIEWPORT_WIDTH_TILES); 
            const cx = Math.floor(playerX + Math.cos(angle) * dist);
            const cy = Math.floor(playerY + Math.sin(angle) * dist);
            const vx = Math.sign(playerX - cx + (Math.random() * 10 - 5)) || 1;
            const vy = Math.sign(playerY - cy + (Math.random() * 10 - 5)) || 1;

            EntityManager.add({ 
                x: cx, y: cy, vx: vx, vy: vy,
                char: '❄️', color: '#00FFFF', glowColor: '#00FFFF', pulseSpeed: 400,
                isComet: true 
            });

            logMessage("<span style='color:var(--accent-color); font-weight:bold;'>[ SENSORS ] High-velocity icy body detected entering local space. Intercept for rare isotopes!</span>");
            if (typeof soundManager !== 'undefined') soundManager.playScan();
        }
    }

    // AMBIENT TRAFFIC (Reduced from 5% to 1%)
    if (Math.random() < 0.01 && typeof spawnAmbientNPCs === "function") spawnAmbientNPCs();

    // ACTIVE SECTOR WARZONES (Reduced from 1.5% to 0.15%)
    if (typeof activeSkirmishes === 'undefined') window.activeSkirmishes = [];
    if (isMovement && Math.random() < 0.0015 && activeSkirmishes.length < 1) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 4 + Math.floor(Math.random() * 4); 
        const sx = Math.floor(playerX + Math.cos(angle) * dist);
        const sy = Math.floor(playerY + Math.sin(angle) * dist);
        const factionB = Math.random() > 0.5 ? 'KTHARR' : 'ECLIPSE';
        
        activeSkirmishes.push({ x: sx, y: sy, timer: 15, factionA: 'CONCORD', factionB: factionB });
        logMessage(`<span style='color:var(--warning); font-weight:bold'>[ SENSOR ALERT ]</span> Fleet skirmish detected between Concord and ${factionB} forces at [${sx}, ${-sy}]!`);
        if (typeof soundManager !== 'undefined') soundManager.playWarning();
    }

    if (typeof activeSkirmishes !== 'undefined') {
        for (let i = activeSkirmishes.length - 1; i >= 0; i--) {
            let sk = activeSkirmishes[i];
            sk.timer--;
            if (typeof spawnParticles === 'function' && Math.random() < 0.6) spawnParticles(sk.x, sk.y, 'explosion');
            
            if (sk.timer <= 0) {
                logMessage(`<span style="color:#888">[ SENSORS ] The skirmish at [${sk.x}, ${-sk.y}] has concluded. Wreckage detected.</span>`);
                if (typeof updateWorldState === 'function') updateWorldState(sk.x, sk.y, { char: 'D', type: 'derelict', studied: false });
                activeSkirmishes.splice(i, 1);
            }
        }
    }
});

// --- SYSTEM 3: ECONOMY, COLONIES, & OUTPOSTS ---
GameBus.on('TICK_PROCESSED', (tick) => {
    if (tick.interrupt) return;

    // --- OUTPOST AUTOMATION ---
        if (window.lastTollTick === undefined || currentGameDate < window.lastTollTick) {
        window.lastTollTick = currentGameDate;
    }
    if (typeof worldStateDeltas !== 'undefined' && currentGameDate - window.lastTollTick >= 10.0) {
        window.lastTollTick = currentGameDate;
        
        for (const key in worldStateDeltas) {
            const tile = worldStateDeltas[key];
            if (tile.isPlayerOwned && tile.isTinyOutpost) {
                const tier = tile.outpostTier || 1;
                const baseToll = Math.floor(Math.random() * 25) + 15;
                const newTreasury = (tile.treasury || 0) + (baseToll * tier);
                tile.treasury = newTreasury;

                const coords = key.split('_')[0].split(',');
                const sx = parseInt(coords[0], 10), sy = parseInt(coords[1], 10);

                if (!isNaN(sx) && !isNaN(sy)) {
                    // Sync toll accrual to the loaded chunk tile so returning immediately shows it
                    updateWorldState(sx, sy, { treasury: newTreasury });
                }

                if (tier === 3 && typeof activeEnemies !== 'undefined') {
                    if (!isNaN(sx) && !isNaN(sy)) {
                        for (let i = activeEnemies.length - 1; i >= 0; i--) {
                            const enemy = activeEnemies[i];

                            // Don't shoot probes, bounty targets, or legendary quest bosses
                            if (enemy.isProbe || enemy.isBountyTarget || enemy.isLegendary || enemy.isBoss) continue;

                            const dist = Math.max(Math.abs(enemy.x - sx), Math.abs(enemy.y - sy));
                            if (dist <= 5) {
                                const dmg = 25;
                                
                                // Initialize HP for standard pirates spawned by combat.js
                                enemy.hp = enemy.hp || 50; 
                                
                                if (enemy.shields && enemy.shields > 0) enemy.shields -= dmg; 
                                else enemy.hp -= dmg; 
                                
                                if (typeof spawnParticles === 'function') spawnParticles(enemy.x, enemy.y, 'explosion');
                                
                                // Safe evaluation (evaluates exactly against 0 rather than relying on truthiness)
                                if (enemy.hp <= 0 || (enemy.hull !== undefined && enemy.hull <= 0)) {
                                    logMessage(`<span style='color:var(--success); font-weight:bold;'>[ STATION DEFENSE ]</span> ${tile.name} automated turrets destroyed a hostile ${enemy.name || 'vessel'}!`);
                                    activeEnemies.splice(i, 1);
                                } else if (Math.random() < 0.20) {
                                    logMessage(`<span style='color:var(--warning)'>[ STATION DEFENSE ]</span> ${tile.name} is firing on hostiles in Sector [${sx}, ${-sy}]!`);
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // ECONOMY SHIFTS (Deterministically occurs when trend expires)
    if (typeof activeMarketTrend === 'undefined' || !activeMarketTrend || currentGameDate > activeMarketTrend.expiry) {
        if (typeof generateMarketTrend === 'function') generateMarketTrend();
    }
});

 function movePlayer(dx, dy) {

    // Wipe station-specific memory on departure
    currentStationRecruits = null;

    // 1. UI & State Blocks
    if (currentTradeContext || currentOutfitContext || currentMissionContext || currentEncounterContext || currentShipyardContext) {
        logMessage("Complete current action first.");
        return;
    }
    if (currentCombatContext) {
        logMessage("In combat! (F)ight or (R)un.");
        return;
    }

    // 2. Fuel Math
    const currentEngine = COMPONENTS_DATABASE[playerShip.components.engine];
    let actualFuelPerMove = typeof BASE_FUEL_PER_MOVE !== 'undefined' ? BASE_FUEL_PER_MOVE : 1.0;
    
    // 👇 BUG FIX: Use the aggregated global efficiency, not just the engine's raw stat
    actualFuelPerMove *= (window.PLAYER_FUEL_EFFICIENCY || 1.0);
    
    if (playerPerks.has('EFFICIENT_THRUSTERS')) actualFuelPerMove *= 0.8; 
    if (typeof hasCrewPerk === 'function' && hasCrewPerk('FUEL_EFFICIENCY')) {
        actualFuelPerMove *= 0.75; 
    }

    if (isSilentRunning) actualFuelPerMove *= 2.0;

    // 3. Fuel Check (Stranded)
    if (playerFuel < actualFuelPerMove && (dx !== 0 || dy !== 0)) {
        triggerHaptic(200);
        logMessage("<span style='color:red'>CRITICAL: OUT OF FUEL! Engines offline.</span>");
        
        const strandedActions = [
            { label: 'Distress Beacon', key: 'z', onclick: activateDistressBeacon },
            { label: 'Drift & Wait', key: '.', onclick: playerWaitTurn },
            { label: 'Self Destruct', key: 'x', onclick: confirmSelfDestruct }
        ];
        renderContextualActions(strandedActions);
        return;
    }

    // 4. Update Coordinates
    playerX += dx;
    playerY += dy;

    // 5. Execute Movement Logic
    if (dx !== 0 || dy !== 0) {
        currentStationRecruits = null; 
        currentStationBounties = []; // Wipe old bounties
        
        playerFuel = Math.max(0, playerFuel - actualFuelPerMove);
        
        spawnParticles(playerX - dx, playerY - dy, 'thruster', { x: dx, y: dy });

        // ==========================================
        // --- DYNAMIC DISTRESS CALL SYSTEM ---
        // ==========================================
        
        // 1. Roll to spawn a new event (0.05% chance per step, max 2 active at a time)
        if (Math.random() < 0.0005 && activeDistressCalls.length < 2) {
            // Spawn it 8 to 15 tiles away from the player
            const dist = 8 + Math.floor(Math.random() * 7);
            const angle = Math.random() * Math.PI * 2;
            
            const eventX = Math.floor(playerX + Math.cos(angle) * dist);
            const eventY = Math.floor(playerY + Math.sin(angle) * dist);
            
            activeDistressCalls.push({
                x: eventX,
                y: eventY,
                turnsRemaining: 60, // Player has 60 movement steps to reach it
                type: Math.random() > 0.5 ? 'AMBUSH' : 'RESCUE' 
            });
            
            if (typeof showToast === 'function') showToast("DISTRESS SIGNAL DETECTED", "warning");
            if (typeof soundManager !== 'undefined') soundManager.playUIHover(); // A soft blip sound
        }

        // 2. Tick down existing events and check for collisions
        for (let i = activeDistressCalls.length - 1; i >= 0; i--) {
            let ev = activeDistressCalls[i];
            ev.turnsRemaining--;
            
            // Did the player reach the exact coordinates?
            if (playerX === ev.x && playerY === ev.y) {
                if (ev.type === 'AMBUSH') {
                    logMessage("<span style='color:var(--danger)'>It was a trap! Pirates decloak!</span>");
                    // Trigger your existing combat system!
                    if (typeof startCombat === 'function') startCombat(); 
                } else {
                    logMessage("<span style='color:var(--success)'>You rescued a stranded pilot. They transfer 500c in gratitude.</span>");
                    playerCredits += 500;
                    if (typeof renderUIStats === 'function') renderUIStats();
                    if (typeof soundManager !== 'undefined') soundManager.playBuy();
                }
                // Remove the event since it was resolved
                activeDistressCalls.splice(i, 1); 
            } 
            // Did the timer hit zero?
            else if (ev.turnsRemaining <= 0) {
                logMessage("<span style='color:#666'>A nearby distress signal faded to static...</span>");
                activeDistressCalls.splice(i, 1);
            }
        }

        // 3. 🚨 CHECK FOR ACTIVE SKIRMISHES 
        if (typeof activeSkirmishes !== 'undefined') {
            const skirmishIdx = activeSkirmishes.findIndex(s => s.x === playerX && s.y === playerY);
            if (skirmishIdx > -1) {
                const sk = activeSkirmishes[skirmishIdx];
                if (typeof openSkirmishUI === 'function') {
                    openSkirmishUI(sk, skirmishIdx);
                    return; // Stop the movement tick! We are in combat!
                }
            }
        }

        // --- THE MAGIC HANDOFF ---
        // Let the Tick Engine handle the rest!
        const combatStarted = processGameTick(0.01, true);
        
        // If the tick resulted in combat, stop processing interaction!
        if (combatStarted) return; 
    }

    // 6. Handle Random Events / Tile Interaction
    const landedTile = chunkManager.getTile(playerX, playerY);
    const landedChar = getTileChar(landedTile);
    const isOpenSpace = landedChar === EMPTY_SPACE_CHAR_VAL && (!landedTile || landedTile.type !== 'location');

    if (isOpenSpace) {
        let encounterChance = PIRATE_ENCOUNTER_CHANCE;

        // 85% less likely to be ambushed while stealthed
        if (isSilentRunning) encounterChance *= 0.15;

        const encounterRoll = Math.random();
        if (encounterRoll < encounterChance) {
            if (typeof spawnPirateNearPlayer === "function") spawnPirateNearPlayer();
            else startCombat();
        } else if (encounterRoll < encounterChance + 0.015) {
            triggerRandomEvent();
        }
    }

    // Always resolve tile interaction & refresh contextual actions unless combat/level-up took over
    if (currentGameState === GAME_STATES.GALACTIC_MAP && !currentCombatContext) {
        handleInteraction();
    }
}

function handleInteraction(options = {}) {
    const fromLoad = Boolean(options && options.fromLoad);
    const currentFaction = getFactionAt(playerX, playerY);
    const standing = playerFactionStanding[currentFaction] || 0;
    
    // Hostile Territory Warning (skip on initial save load)
    if (!fromLoad && standing < -20 && Math.random() < 0.05 && !currentCombatContext) { 
        let shipKey = "STRIKER"; 
        if (currentFaction === 'ECLIPSE') shipKey = "STRIKER"; 
        if (currentFaction === 'KTHARR') shipKey = "KTHARR_SCOUT";
        if (currentFaction === 'CONCORD') shipKey = "CONCORD_PATROL";
        
        const factionName = FACTIONS[currentFaction] ? FACTIONS[currentFaction].name : currentFaction;
        logMessage(`<span style='color:#FF5555'>WARNING: Entered hostile ${factionName} space! Interceptors launching!</span>`);
        startCombat({ shipClassKey: shipKey }); 
        return;
    }

    const tileObject = chunkManager.getTile(playerX, playerY);
    const tileChar = getTileChar(tileObject);

    // ==========================================
    // --- UNIVERSAL ON-INTERACT HOOK ---
    // ==========================================

    // If the data file defines a custom interaction for this specific tile,
    // run it immediately and skip the rest of the hardcoded engine logic!
    if (tileObject && typeof tileObject.onInteract === 'function') {
        tileObject.onInteract(tileObject);
        return; 
    }

    let bM = ""; 
    let availableActions = [];

    if (tileObject && tileObject.type === 'location') {
        const location = tileObject;
         
        // --- 1. XERXES INTERCEPT ---
        if (location.name.includes("Xerxes")) {
            // NATIVE FIX: Render the button before opening the view!
            availableActions.push({ label: 'Access Shadow Network', key: 'e', onclick: openXerxesView });
            if (typeof renderContextualActions === 'function') renderContextualActions(availableActions);
            
            openXerxesView();
            return; 
        }

        // --- COLONY INTERCEPT ---
        if (location.isColony) {
            if (typeof soundManager !== 'undefined') soundManager.playUIHover();
            if (typeof showToast === 'function') showToast(`WELCOME TO ${location.name.toUpperCase()}`, "success");

            // 👇 BUG FIX: Wrapped in an arrow function so the MouseEvent isn't passed as colonyId
            availableActions.push({ label: `Manage Colony`, key: 'e', onclick: () => openColonyManagement() });
            if (typeof renderContextualActions === 'function') renderContextualActions(availableActions);

            openColonyManagement();
            return; 
        }

        // 1.5 PLAYER TINY OUTPOST INTERCEPT
        if (location.isPlayerOwned && location.isTinyOutpost) {
            if (typeof soundManager !== 'undefined') soundManager.playUIHover();
            if (typeof showToast === 'function') showToast(`DOCKED: ${location.name.toUpperCase()}`, "success");
            
            playerShields = MAX_SHIELDS; // Still gives you the safety of recharging shields
            
            // Inject the actual world coordinates so the colonies.js upgrade system can target the correct tile
            location.x = playerX;
            location.y = playerY;
            
            availableActions.push({ label: `Manage Waystation`, key: 'e', onclick: () => openPlayerOutpost(location) });
            if (typeof renderContextualActions === 'function') renderContextualActions(availableActions);

            openPlayerOutpost(location);
            autoSaveGame();
            return; 
        }

        // STARGATE INTERCEPT
        if (tileChar === 'Ω') {
            if (typeof soundManager !== 'undefined') soundManager.playUIHover();
            
            availableActions.push({ label: `Access Stargate Network`, key: 'e', onclick: traverseWormhole });
            if (typeof renderContextualActions === 'function') renderContextualActions(availableActions);
            
            logMessage(`<span style='color:var(--gold-text)'>You approach ${location.name || 'a Stargate'}. The transit ring is humming with stabilized void energy.</span>`);
            return; 
        }

        // --- 2. STATION & OUTPOST INTERCEPT ---
        if (location.isMajorHub || location.char === OUTPOST_CHAR_VAL) {
            if (!fromLoad && location.isMajorHub && currentFaction === 'CONCORD') {
                const cleared = performCustomsScan();
                if (!cleared) return; 
            }

            if (typeof soundManager !== 'undefined') soundManager.playUIHover();
            if (typeof showToast === 'function') showToast(`DOCKED: ${location.name.toUpperCase()}`, "success");

            playerShields = MAX_SHIELDS;
            
            const EMERGENCY_FUEL = 40; 
            if (playerFuel < EMERGENCY_FUEL) {
                playerFuel = EMERGENCY_FUEL;
                logMessage("<span style='color:var(--warning)'>Station port authority provided a courtesy emergency fuel reserve.</span>");
            }
            
            applyPlayerShipStats();

            if (!discoveredLocations.has(location.name)) {
                discoveredLocations.add(location.name);
                playerXP += XP_PER_LOCATION_DISCOVERY;
                if (typeof showToast === 'function') showToast(`Discovered: ${location.name}! +${XP_PER_LOCATION_DISCOVERY} XP`, "success");
                unlockLoreEntry(`LOCATION_${location.name.replace(/[\s-]+/g, '_').toUpperCase()}`);
                checkLevelUp();
            }

            availableActions.push({ label: `Dock (${location.name})`, key: 'e', onclick: openStationView });
            if (typeof renderContextualActions === 'function') renderContextualActions(availableActions);

            openStationView();
            if (!fromLoad) autoSaveGame();
            return; 
        }

        // --- 3. PLANETARY LANDING INTERCEPT ---
        // Catches generic planets and opens the mining/scan UI
        if (location.char === 'O' || (location.name && location.name.toLowerCase().includes("planet")) || location.biome) {
            // NATIVE FIX: Render the button before opening the view!
            availableActions.push({ label: `Land (${location.name || 'Planet'})`, key: 'e', onclick: () => openPlanetView(location) });
            if (typeof renderContextualActions === 'function') renderContextualActions(availableActions);

            openPlanetView(location);
            return;
        }

        // --- 4. PIRATE BASE INTERCEPT ---
        if (location.isPirateBase) {
            if (location.cleared) {
                logMessage("The outpost is a smoking ruin. Nothing left to salvage.");
                return;
            }
            
            availableActions.push({ label: `RAID OUTPOST`, key: 'e', onclick: () => startOutpostRaid(location) });
            if (typeof renderContextualActions === 'function') renderContextualActions(availableActions);
            
            logMessage("<span style='color:var(--danger)'>WARNING: Heavily armed pirate stronghold detected.</span>");
            return; 
        }

        // --- 5. GENERIC LOCATION FALLBACK ---
        // Anything that isn't a planet or station drops down here to use your classic menus
        bM = `Arrived at ${location.name}.`;

        if ((location.sells && location.sells.length > 0) || (location.buys && location.buys.length > 0)) {
            availableActions.push({ label: 'Buy', onclick: () => openTradeModal('buy') });
            availableActions.push({ label: 'Sell', onclick: () => openTradeModal('sell') });
        }

        if (playerHull < MAX_PLAYER_HULL) {
            const hullToRepair = MAX_PLAYER_HULL - playerHull;
            const repairCost = hullToRepair * HULL_REPAIR_COST_PER_POINT;
            availableActions.push({ label: `Repair Hull (${formatNumber(repairCost)}c)`, onclick: repairShip });
        }

        // Mission turn-ins
        if (playerActiveMission && playerActiveMission.type === "DELIVERY" && !playerActiveMission.isComplete && location.name === playerActiveMission.objectives[0].destinationName) {
            availableActions.push({ label: 'Complete Delivery', onclick: handleCompleteDelivery });
        }
        if (playerActiveMission && playerActiveMission.isComplete && location.name === playerActiveMission.giver) {
            availableActions.push({ label: 'Get Reward', onclick: grantMissionRewards });
        }
        if (playerActiveMission && playerActiveMission.type === "ACQUIRE" && !playerActiveMission.isComplete && location.name === playerActiveMission.giver) {
            availableActions.push({ label: 'Turn in Resources', onclick: handleTurnInAcquire });
        }

        if (!discoveredLocations.has(location.name)) {
            discoveredLocations.add(location.name);
            playerXP += XP_PER_LOCATION_DISCOVERY;
            bM += `\n<span style='color:var(--success);'>Location Discovered: ${location.name}! +${formatNumber(XP_PER_LOCATION_DISCOVERY)} XP!</span>`;
            
            // 👇 BUG FIX: Added hyphen to regex here too!
            unlockLoreEntry(`LOCATION_${location.name.replace(/[\s-]+/g, '_').toUpperCase()}`);
            
            checkLevelUp();
        }

    } else {
        // --- 6. DEEP SPACE PHENOMENA ---

        // ==========================================
        // --- DATA-DRIVEN TILE OVERRIDE HOOK ---
        // ==========================================

        // If the tile character exists in our custom interactions dictionary, 
        // run that logic and completely skip the hardcoded engine switch below!

        if (typeof TILE_INTERACTIONS !== 'undefined' && TILE_INTERACTIONS[tileChar]) {
            const customInteraction = TILE_INTERACTIONS[tileChar];
            
            if (customInteraction.log) logMessage(customInteraction.log);
            if (customInteraction.actions) {
                // If actions are provided as a function (for dynamic buttons), execute it
                if (typeof customInteraction.actions === 'function') {
                    renderContextualActions(customInteraction.actions(tileObject));
                } else {
                    renderContextualActions(customInteraction.actions);
                }
            }
            return; // Skip the rest of the hardcoded interactions!
        }

        switch (tileChar) {

            case STAR_CHAR_VAL:
                const starData = generateStarData(playerX, playerY);
                const starId = `${playerX}_${playerY}`; 
                
                // --- LIGHT MODE CONTRAST FIX FOR GAME LOG ---
                let logColor = starData.color;
                let isLight = false;
                if (typeof isLightMode !== 'undefined' && isLightMode === true) {
                    isLight = true;
                } else if (document.body.classList.contains('light-mode') || document.body.classList.contains('light-theme')) {
                    isLight = true;
                }
                
                // Darken the bright stars for the text log
                if (isLight) {
                    if (starData.class === "A") logColor = "#444444";
                    else if (starData.class === "F") logColor = "#999900";
                    else if (starData.class === "B") logColor = "#3355BB";
                    else if (starData.class === "O") logColor = "#0033AA";
                }
                
                // Build the log message using the contrast-safe logColor!
                bM = `<span style="color:${logColor}; font-size:16px; font-weight:bold;">SYSTEM: ${starData.designation.toUpperCase()}</span>\n`;
                
                // Hazard Warning
                if (starData.hazard !== "NONE") {
                    bM += `<span style="color:var(--danger); font-weight:bold;">WARNING: ${starData.hazard} DETECTED.</span>`;
                }

                // --- MULTI-COLONY BIFURCATION ---
                const localColonies = Object.values(playerColonies).filter(c => c.x === playerX && c.y === playerY);

                if (localColonies.length > 0) {
                    bM += `\n<span style="color:var(--success); font-weight:bold;">[!] SETTLEMENTS DETECTED: ${localColonies.length}</span>`;
                    localColonies.forEach((col, idx) => {
                        availableActions.push({ 
                            label: `Manage: ${col.name}`, 
                            // Bind the first colony to '1', the second to '2', etc.
                            key: (idx + 1).toString(), 
                            onclick: () => openColonyManagement(col.id) 
                        });
                    });
                }

                // 1. Evaluate / Scan Star 
                const hasScanned = typeof discoveredLocations !== 'undefined' && discoveredLocations.has(`STAR_SCAN_${starId}`);
                availableActions.push({ 
                    label: hasScanned ? 'Review Scan Data' : 'Run Deep Scan', 
                    key: 'v', 
                    onclick: () => evaluateStar(starData, starId) 
                });

                // 2. Enter System
                availableActions.push({ 
                    label: 'Enter System', 
                    key: 'e', 
                    onclick: () => { 
                        currentSystemData = generateStarSystem(playerX, playerY); 
                        changeGameState(GAME_STATES.SYSTEM_MAP); 
                    } 
                });
                
                // 3. Fuel Scoop
                availableActions.push({ 
                    label: `Fuel Scoop (${starData.scoopYield} Fuel)`, 
                    key: 'h', 
                    onclick: scoopHydrogen
                });
                
                unlockLoreEntry("PHENOMENON_STAR");
                break;

            case NEXUS_CHAR_VAL:
                bM = "You are hovering before a colossus of shifting geometry. The First Nexus.";
                if (typeof mystery_nexus_activated !== 'undefined' && mystery_nexus_activated) bM += "\nIt pulses with a silent, rhythmic light. It knows you are here.";
                else bM += "\nIt is dormant, but the Wayfinder Core in your hold is vibrating in unison.";
                availableActions.push({ label: 'Commune', key: 'x', onclick: handleNexusEncounter });
                unlockLoreEntry("MYSTERY_FIRST_NEXUS");
                break;
            case ASTEROID_CHAR_VAL:
                bM = `Asteroid field.`;
                const tile = chunkManager.getTile(playerX, playerY);
                
                // Check if the asteroid was already blown open by the mini-game!
                if (tile && (tile.mined || tile.minedThisVisit)) {
                    bM += ` Scanners show this rock is completely depleted.`;
                    availableActions.push({ 
                        label: 'Depleted', 
                        key: 'm', 
                        onclick: () => {
                            logMessage("Scanners show this asteroid has already been stripped bare.", "color:var(--item-desc-color)");
                            if (typeof showToast === 'function') showToast("ASTEROID DEPLETED", "info");
                        } 
                    });
                } else {
                    // Hook up our brand new mini-game!
                    availableActions.push({ label: 'Mine Asteroid', key: 'm', onclick: startMiningMiniGame });
                }
                
                unlockLoreEntry("PHENOMENON_ASTEROID");
                break;
            case NEBULA_CHAR_VAL:
                bM = `Inside a dense gas cloud. Sensors are intermittent.`;
                availableActions.push({ label: 'Scoop Fuel', key: 'h', onclick: scoopHydrogen });
                unlockLoreEntry("PHENOMENON_NEBULA");
                break;
            case WORMHOLE_CHAR_VAL:
                bM = `Near a swirling vortex in spacetime.`;
                availableActions.push({ label: 'Traverse', key: 't', onclick: traverseWormhole });
                unlockLoreEntry("PHENOMENON_WORMHOLE");
                break;
            case ANOMALY_CHAR_VAL:
                if (tileObject && tileObject.studied) {
                    bM = "Scanners show this phenomenon has already dissipated.";
                } else {
                    bM = "";
                    const hasSavedContainment = Boolean(tileObject && Array.isArray(tileObject.anomalyTargets));
                    const hasSavedPhenomenon = Boolean(tileObject && tileObject.phenomenonId);

                    const openAnomalyFn = () => {
                        const liveTile = chunkManager.getTile(playerX, playerY);
                        if (liveTile && liveTile.studied) {
                            logMessage("Scanners show this phenomenon has already dissipated.");
                            return;
                        }
                        if (liveTile && Array.isArray(liveTile.anomalyTargets)) {
                            if (typeof handleAnomalyEncounter === 'function') handleAnomalyEncounter(liveTile);
                        } else if (liveTile && liveTile.phenomenonId) {
                            if (typeof handleAnomaly === 'function') handleAnomaly(liveTile.phenomenonId);
                        } else if (Math.random() > 0.5 && typeof handleAnomalyEncounter === 'function') {
                            handleAnomalyEncounter(liveTile);
                        } else if (typeof handleAnomaly === 'function') {
                            handleAnomaly();
                        }
                    };

                    availableActions.push({ label: 'Investigate Anomaly', key: 'e', onclick: openAnomalyFn });

                    if (!fromLoad) {
                        if (hasSavedContainment && typeof handleAnomalyEncounter === 'function') {
                            handleAnomalyEncounter(tileObject);
                        } else if (hasSavedPhenomenon && typeof handleAnomaly === 'function') {
                            handleAnomaly(tileObject.phenomenonId);
                        } else if (Math.random() > 0.5 && typeof handleAnomalyEncounter === 'function') {
                            handleAnomalyEncounter(tileObject);
                        } else if (typeof handleAnomaly === 'function') {
                            handleAnomaly();
                        }
                    }
                }
                unlockLoreEntry("XENO_ANOMALIES");
                break;
            case DERELICT_CHAR_VAL:
                // Changed .studied to .looted so scanning the databanks doesn't prematurely kill the wreck!
                if (tileObject && tileObject.looted) {
                    bM = "Scanners show this derelict has already been stripped of useful salvage.";
                    availableActions.push({ label: 'Inspect Wreckage', key: 'e', onclick: openDerelictView });
                } else {
                    if (typeof unlockLoreEntry === 'function') unlockLoreEntry("XENO_DERELICTS");
                    availableActions.push({ label: 'Board Derelict', key: 'e', onclick: openDerelictView });
                }
                
                setTimeout(() => {
                    if (typeof renderContextualActions === 'function') {
                        renderContextualActions(availableActions);
                    }
                }, 10);
                
                break;
        }
    }

    if (bM) logMessage(bM);
    
    // ALWAYS run this, even if empty, so it clears the old buttons out!
    if (typeof renderContextualActions === 'function') {
        renderContextualActions(availableActions);
    }
    
    if (!fromLoad && tileObject && tileObject.type === 'location') {
        autoSaveGame();
    }
}

 function handleNexusEncounter() {
     // Check if we have the key
     if (!playerCargo.WAYFINDER_CORE && !mystery_nexus_activated) {
         logMessage("The Nexus is silent. You feel you lack the 'key' to wake it.");
         return;
     }

     if (mystery_nexus_activated) {
         logMessage("The Nexus whispers to you... 'Wait for the Cycle to turn.' (Content TBD in v1.0)");
         return;
     }

     // ACTIVATE THE NEXUS
     mystery_nexus_activated = true;
     playerXP += 5000; // Massive XP boost
     playerCredits += 50000; // Massive Wealth
     
     // Update the world tile to reflect activation
     updateWorldState(playerX, playerY, { activated: true });

     // FX
     spawnParticles(playerX, playerY, 'explosion'); 
     setTimeout(() => spawnParticles(playerX, playerY, 'gain'), 500);

     let msg = "<span style='color:#40E0D0'>THE NEXUS AWAKENS.</span>\n";
     msg += "A beam of pure information blasts into your mind. You see the birth of stars, the death of galaxies, and the path of the Precursors.\n";
     msg += "Your ship's computer is flooded with ancient data algorithms.\n";
     msg += "\n<span style='color:#FFD700'>REWARD: +5000 XP, +50,000 Credits.</span>";
     msg += "\n(You have reached the current end of the story content.)";

     logMessage(msg);
     checkLevelUp();
 }

  function startEncounter(tileObject) {
     switch (tileObject.type) {
         case 'anomaly':
             handleAnomalyEncounter(tileObject);
             break;
             // You could add a case for 'derelict' here in the future
         default:
             logMessage("Your sensors can't get a clear reading.");
             break;
     }

 }

 /**
  * Handles the random outcomes of salvaging a derelict ship using a weighted system.
  * This function now depends on the 'getWeightedRandomOutcome' helper function.
  * @param {object} derelictObject - The tile data for the derelict.
  */

function handleDerelictEncounter(derelictObject) {
    logMessage("Boarding derelict vessel...");
    
    // Simple logic: Is it a dangerous sector? Use the "Rare/Dangerous" table.
    // Otherwise use the "Common" table.
    const dist = Math.sqrt(playerX**2 + playerY**2);
    const tableToUse = (dist > 500 && Math.random() > 0.5) ? 'DERELICT_RARE' : 'DERELICT_COMMON';
    
    processLootTable(tableToUse);

    updateWorldState(playerX, playerY, { studied: true });
}

 /**
  * Regenerates the player's shields based on time passed and equipped shield.
  * Does not run in combat or when shields are full.
  * @param {number} timePassed - The amount of stardate that has passed.
  */

 function regenerateShields(timePassed) {
    // No regen in combat or when already full
    if (currentGameState === GAME_STATES.COMBAT || playerShields >= MAX_SHIELDS) {
        return;
    }

    // Get the equipped shield's stats
    const shield = COMPONENTS_DATABASE[playerShip.components.shield];
    const rechargeRate = shield.stats.rechargeRate || 1; // e.g., "1" point per 0.1 stardate

    // Calculate regen. A rate of 1 means 1 point per 0.1 stardate.
    let regenAmount = ((rechargeRate / 0.1) * timePassed) * 6;

    // --- PERK HOOK: SHIELD_HARMONICS (+50% faster shield regen) ---
    if (typeof playerPerks !== 'undefined' && playerPerks.has('SHIELD_HARMONICS')) {
        regenAmount *= 1.5;
    }

    playerShields = Math.min(MAX_SHIELDS, playerShields + regenAmount);
}

 /**
  * Advances the game clock and triggers time-based events like shield regen.
  * This is our new "master" function for passing time.
  * @param {number} timeAmount - The amount of stardate to pass (e.g., 0.01 for one move).
  */

function advanceGameTime(timeAmount) {
    currentGameDate += timeAmount;

    // Existing per-tick updates (like shield regeneration)
    if (typeof regenerateShields === 'function') {
        regenerateShields(timeAmount);
    }

    // --- K'THARR BIO-REGEN ---
    // Safely check if the player has a ship and a utility item equipped
    if (typeof playerShip !== 'undefined' && playerShip.components && playerShip.components.utility) {
        
        const utilId = playerShip.components.utility;
        
        // We look up the equipped item in your components database
        if (typeof COMPONENTS_DATABASE !== 'undefined') {
            const utilItem = COMPONENTS_DATABASE[utilId];

            // If the item exists and has the passiveRegen flag turned on...
            if (utilItem && utilItem.stats && utilItem.stats.passiveRegen) {
                if (playerHull < MAX_PLAYER_HULL) {
                    
                    // Heal 2.0 hull points per 1.0 stardate passed. 
                    // Since moving 1 tile usually takes ~0.01 stardates, this equates 
                    // to roughly 1 hull point every 50 tiles moved. Slow, but free!
                    const healAmount = timeAmount * 2.0; 
                    
                    playerHull = Math.min(MAX_PLAYER_HULL, playerHull + healAmount);
                }
            }
        }
    }
    // --- CREW BIO-REGEN ---
    if (hasCrewPerk('PASSIVE_REPAIR') && playerHull < MAX_PLAYER_HULL) {
        // Heals roughly 1 hull per 10 tiles moved (fast enough to be useful, not overpowered)
        const healAmount = timeAmount * 10.0; 
        playerHull = Math.min(MAX_PLAYER_HULL, playerHull + healAmount);
    }
}

function _resolvePostLevelUpState() {
    const combatStillActive = (currentGameState === GAME_STATES.COMBAT) &&
        currentCombatContext &&
        currentCombatContext.pirateHull > 0;
    if (combatStillActive) return GAME_STATES.COMBAT;
    return (currentGameState === GAME_STATES.COMBAT) ? GAME_STATES.GALACTIC_MAP : currentGameState;
}

function resumePendingLevelUpIfNeeded() {
    if (GameState.player.pendingPerkPicks > 0 && currentGameState !== GAME_STATES.LEVEL_UP) {
        window.previousGameState = _resolvePostLevelUpState();
        if (typeof changeGameState === 'function') changeGameState(GAME_STATES.LEVEL_UP);
        if (typeof renderLevelUpScreen === 'function') renderLevelUpScreen();
        return true;
    }
    return typeof checkLevelUp === 'function' ? checkLevelUp() : false;
}

function checkLevelUp() {
    // Guard against double-fires overwriting previousGameState with 'level_up'
    if (currentGameState === GAME_STATES.LEVEL_UP) return true;

    // 1. Check Threshold
    if (playerXP < xpToNextLevel) return false;

    // 2. Consume XP, increment Level, and record an unspent Perk Pick
    playerXP -= xpToNextLevel;
    playerLevel++;
    GameState.player.pendingPerkPicks = (GameState.player.pendingPerkPicks || 0) + 1;
    xpToNextLevel = calculateXpToNextLevel(playerLevel);

    // 3. Heal Player (Standard Reward)
    playerShields = MAX_SHIELDS;
    playerFuel = MAX_FUEL;
    playerHull = Math.min(MAX_PLAYER_HULL, playerHull + 25);

    // 4. Trigger Perk Selection UI
    if (typeof soundManager !== 'undefined') {
        soundManager.playTone(600, 'sine', 0.1);
        setTimeout(() => soundManager.playTone(800, 'sine', 0.2), 100);
    }

    if (typeof spawnParticles === 'function') {
        spawnParticles(playerX, playerY, 'gain');
        setTimeout(() => spawnParticles(playerX, playerY, 'gain'), 100);
        setTimeout(() => spawnParticles(playerX, playerY, 'gain'), 200);
    }

    if (typeof closeGenericModal === 'function') closeGenericModal();

    const oldTradeModal = document.getElementById('tradeOverlay');
    if (oldTradeModal) oldTradeModal.style.display = 'none';

    const xerxesModal = document.getElementById('xerxesOverlay');
    if (xerxesModal) xerxesModal.style.display = 'none';

    const stationModal = document.getElementById('stationOverlay');
    if (stationModal) stationModal.style.display = 'none';

    window.previousGameState = _resolvePostLevelUpState();

    if (typeof changeGameState === 'function') changeGameState(GAME_STATES.LEVEL_UP);
    if (typeof renderLevelUpScreen === 'function') renderLevelUpScreen();

    return true;
}

function renderLevelUpScreen() {
    const overlay = document.getElementById('levelUpOverlay');
    const container = document.getElementById('perkCardsContainer');
    container.innerHTML = '';
    
    // 1. Get Random Perks (that we don't already have)
    const availablePerks = Object.values(PERKS_DATABASE).filter(p => !playerPerks.has(p.id));
    
    // --- VETERAN REWARD ANTI-LOOP ---
    // If the player has acquired every single perk in the game, 
    // grant them a generic "Veteran" bonus to prevent a menu soft-lock.
    if (availablePerks.length === 0) {
        GameState.player.pendingPerkPicks = Math.max(0, (GameState.player.pendingPerkPicks || 1) - 1);
        playerCredits += 5000;
        playerHull = MAX_PLAYER_HULL;

        logMessage("<span style='color:#FFD700'>VETERAN RANK ACHIEVED: Granted 5,000c and full hull repair!</span>");
        if (typeof showToast === 'function') showToast("MAXIMUM LEVEL REACHED", "success");

        changeGameState(window.previousGameState || GAME_STATES.GALACTIC_MAP);
        renderUIStats();
        autoSaveGame();

        setTimeout(() => {
            resumePendingLevelUpIfNeeded();
        }, 250);

        return;
    }

    // Shuffle
    const shuffled = availablePerks.sort(() => 0.5 - Math.random());
    const choices = shuffled.slice(0, 3);
    
    // 2. Render Cards (Using CSS Classes)
    choices.forEach(perk => {
        const card = document.createElement('div');
        card.className = 'perk-card'; 
        
        card.innerHTML = `
            <div class="perk-icon">${perk.icon}</div>
            <h3 class="perk-title">${perk.name}</h3>
            <p class="perk-desc">${perk.description}</p>
            <div class="perk-category">${perk.category} Class</div>
        `;
        
        // Click Logic
        card.onclick = () => selectPerk(perk.id);
        
        container.appendChild(card);
    });
    
    overlay.style.display = 'flex';
}

function selectPerk(perkId) {
    playerPerks.add(perkId);
    GameState.player.pendingPerkPicks = Math.max(0, (GameState.player.pendingPerkPicks || 1) - 1);

    // Lore Unlock Hook
    unlockLoreEntry("TECH_CYBER_AUGMENTATION");

    logMessage(`<span style="color:#FFD700">UPGRADE INSTALLED: ${PERKS_DATABASE[perkId].name}</span>`);
    showToast(`${PERKS_DATABASE[perkId].name} Acquired!`, 'success');

    document.getElementById('levelUpOverlay').style.display = 'none';

    if (typeof changeGameState === 'function') {
        changeGameState(window.previousGameState || GAME_STATES.GALACTIC_MAP);
    }

    renderUIStats();
    autoSaveGame(); // Auto-save on level up

    setTimeout(() => {
        resumePendingLevelUpIfNeeded();
    }, 250);
}

/**
 * Procedurally generates environmental hazards using continuous wave noise.
 */

function getHazardType(worldX, worldY) {
    // --- SPAWN PROTECTION ---
    // Ensure the protection is centered on Starbase Alpha, not the middle of the grid!
    const spawnX = MAP_WIDTH - 7;
    const spawnY = MAP_HEIGHT - 5;
    const distFromSpawn = Math.sqrt(Math.pow(worldX - spawnX, 2) + Math.pow(worldY - spawnY, 2));
    
    // Guarantees a completely clear 25-tile radius around the starting point
    if (distFromSpawn < 25) {
        return null; 
    }

    const scale = 0.08; 
    const noise = Math.sin(worldX * scale) + Math.cos(worldY * scale) + Math.sin((worldX + worldY) * scale * 0.5);
    
    if (noise > 2.4) {
        return 'RADIATION_BELT';
    }
    
    return null; 
}

/**
 * Determines the faction controlling a specific sector.
 * Uses Sector Coordinates (e.g. 0,0 or -20, 5), NOT World/Tile Coordinates.
 */

function getFactionAt(worldX, worldY) {
    // 1. Scale coordinates for "Macro Geography" (1 unit = 50 tiles)
    const macroX = worldX / 50; 
    const macroY = worldY / 50;

    const dist = Math.sqrt(macroX*macroX + macroY*macroY);
    
    // 2. Concord Core (8 macro units = 400 tiles safe zone)
    const safeRadius = (typeof FACTIONS !== 'undefined' && FACTIONS.CONCORD && FACTIONS.CONCORD.homeRadius) ? FACTIONS.CONCORD.homeRadius : 8;
    if (dist <= safeRadius) return 'CONCORD'; 

    // 3. Wavy Borders
    const noise = Math.sin(macroX * 0.12) + Math.cos(macroY * 0.18); 
    const distortion = noise * 12; 
    const effectiveX = macroX + distortion;

    // 4. Territory Check (DYNAMIC BORDERS)
    // Read the shifting borders directly from the save file!
    if (effectiveX < factionOffsets.ECLIPSE) return 'ECLIPSE';
    if (effectiveX > factionOffsets.KTHARR) return 'KTHARR';
    
    // 5. Islands
    const islandNoise = Math.sin(macroX * 0.4) * Math.cos(macroY * 0.4);
    if (islandNoise > 0.92) return 'ECLIPSE'; 
    if (islandNoise < -0.92) return 'KTHARR'; 

    return 'INDEPENDENT';
}

 function updateSectorState() {
     const newSectorX = Math.floor(playerX / SECTOR_SIZE);
     const newSectorY = Math.floor(playerY / SECTOR_SIZE);

     if (newSectorX !== currentSectorX || newSectorY !== currentSectorY) {
         currentSectorX = newSectorX;
         currentSectorY = newSectorY;
         currentSectorName = generateSectorName(currentSectorX, currentSectorY);

         // Run cleanup when entering a new sector
         performGarbageCollection();

         logMessage(`Now entering the ${currentSectorName} sector.`);

         const sectorKey = `${currentSectorX},${currentSectorY}`;
         if (!visitedSectors.has(sectorKey)) {
             visitedSectors.add(sectorKey);
             playerXP += XP_PER_NEW_SECTOR_DISCOVERY;
             logMessage(`<span style='color:#00DD00;'>New Sector Discovered! +${XP_PER_NEW_SECTOR_DISCOVERY} XP!</span>`);
             checkLevelUp();

             autoSaveGame();
         }
     }
 }

 // --- LORE PROGRESSION SYSTEM ---

function unlockLore(loreId) {
    // Redirect any old legacy triggers to the new, unified silent-capable function!
    unlockLoreEntry(loreId);
}

// --- Codex Functions ---

let currentCodexCategory = null;

// Placeholder Hooks for the buttons

function foundColony() { logMessage("<span style='color:var(--success)'>COLONY ESTABLISHED. Welcome to the frontier.</span>", true); }

function playerWaitTurn() {
    logMessage("Systems cycling. You drift silently in the void...");
    
    // --- THE MAGIC HANDOFF ---
    // Pass 0.15 time (15x longer than a normal move), and flag isMovement as FALSE
    const combatStarted = processGameTick(0.15, false);

    // If waiting caused an enemy to catch us, stop!
    if (combatStarted) return; 
    
    // Risk of Ambush while waiting (especially bad if stranded!)
    if (Math.random() < PIRATE_ENCOUNTER_CHANCE) {
        if (typeof spawnPirateNearPlayer === "function") spawnPirateNearPlayer();
    }

    renderUIStats();
    render();
}

function handleCodexInput(key) {
    if (key === 'escape' || key === 'j') {
        toggleCodex(false);
    }
    // We always "handle" input when the codex is open
    return true;
}

 function handleOutfitInput(key) {
     if (currentOutfitContext.step === 'selectSlot') {
         if (key === '1') displayComponentsForSlot('weapon');
         else if (key === '2') displayComponentsForSlot('shield');
         else if (key === '3') displayComponentsForSlot('engine');
         else if (key === '4') displayComponentsForSlot('scanner');
         else if (key === '5') displayComponentsForSlot('utility');
         else if (key === 'l') {
             currentOutfitContext = null;
             handleInteraction();
         }
     } else if (currentOutfitContext.step === 'selectComponent') {
         const selection = parseInt(key);
         if (!isNaN(selection) && selection > 0 && selection <= currentOutfitContext.availableComponents.length) {
             buyComponent(currentOutfitContext.availableComponents[selection - 1].id);
         } else if (key === 'l' || key === 'escape') {
             displayOutfittingScreen();
         }
     }
     // We always "handle" input when the outfitter is open
     return true;
 }

function handleTradeInput(key) {
    // 1. Check for Exit Keys
    // We allow 'Escape' or 'l' (Leave) to close the modal instantly
    if (key === 'escape' || key === 'l') {
        closeTradeModal();
        return true;
    }

    // 2. Block Other Inputs
    // Since the actual trading (typing numbers, clicking buy) happens via 
    // HTML clicks and inputs, we don't need to handle keys here.
    // We simply return true to tell the game: 
    // "We are in a menu, do NOT move the ship with WASD."
    return true;
}

function handleCombatInput(key) {
     if (!currentCombatContext) return false;

     // Map keys to actions
     switch (key) {
         case 'i': // Tactical Cargo / Combat Consumables
             if (typeof openCargoModal === 'function') openCargoModal();
             return true;
         case 'z':
             activateDistressBeacon();
             return true;
         case 'f': // Fight
             handleCombatAction('fight');
             return true;
         case 'c': // Charge
             // Only allow if not already charging
             if (!playerIsChargingAttack) handleCombatAction('charge');
             else logMessage("Weapon already charged!");
             return true;
         case 'e': // Evade
             // Check fuel locally to give feedback, or just let handleCombatAction do it
             if (playerFuel >= EVASION_FUEL_COST) handleCombatAction('evade');
             else logMessage("Not enough fuel to evade!");
             return true;
         case 'r': // Run
             if (playerFuel >= RUN_FUEL_COST) handleCombatAction('run');
             else logMessage("Not enough fuel to run!");
             return true;
     }
     return false;
 }

 function handleGalacticMapInput(key) {
    // --- 1. DOCKED / LOCATION INTERACT (E / ENTER ONLY) ---
    // Note: Docked B/S/R/K/Y/V shortcuts are handled in keydown while stationOverlay is open,
    // so WASD movement (especially 'S' South) and Xerxes Spire locks are never bypassed on the map.
    const currentLocation = getCombinedLocationData(playerX, playerY);
    if (currentLocation && (key === 'e' || key === 'enter')) {
        const currentTileForE = chunkManager.getTile(playerX, playerY);
        if (!currentTileForE) return true;

        // --- THE ROUTING ORDER ---
        if (currentTileForE.name && currentTileForE.name.includes("Xerxes")) {
            if (typeof openXerxesView === 'function') openXerxesView();
        }
        else if (currentTileForE.isColony) {
            if (typeof openColonyManagement === 'function') openColonyManagement(currentTileForE.id);
        }
        else if (currentTileForE.isPlayerOwned && currentTileForE.isTinyOutpost) {
            if (typeof openPlayerOutpost === 'function') openPlayerOutpost(currentTileForE);
        }
        else if (currentTileForE.isPirateBase) {
            if (currentTileForE.cleared) logMessage("The outpost is a smoking ruin. Nothing left to salvage.");
            else if (typeof startOutpostRaid === 'function') startOutpostRaid(currentTileForE);
        }
        else if (currentTileForE.char === 'Ω') {
            if (typeof traverseWormhole === 'function') traverseWormhole();
        }
        else if (currentTileForE.isMajorHub || currentTileForE.char === OUTPOST_CHAR_VAL) {
            if (typeof performCustomsScan === 'function' && currentTileForE.isMajorHub) {
                if (!performCustomsScan()) return true;
            }
            openStationView();
        }
        else if (currentTileForE.char === 'O' || (currentTileForE.name && currentTileForE.name.toLowerCase().includes("planet")) || currentTileForE.biome) {
            openPlanetView(currentTileForE);
        }
        else if (typeof TILE_INTERACTIONS !== 'undefined' && TILE_INTERACTIONS[currentTileForE.char]) {
            const customDef = TILE_INTERACTIONS[currentTileForE.char];
            const acts = typeof customDef.actions === 'function' ? customDef.actions(currentTileForE) : (customDef.actions || []);
            const matched = acts.find(a => a.key && a.key.toLowerCase() === 'e');
            if (matched && typeof matched.onclick === 'function') matched.onclick();
        }
        return true;
    }

// --- 2. IN-SPACE & GLOBAL ACTIONS ---
    let dx = 0, dy = 0;
    switch (key) {
        case 'q':
        case 'Q':
            isSilentRunning = !isSilentRunning;
            if (isSilentRunning) {
                if (typeof showToast === 'function') showToast("SILENT RUNNING: ONLINE", "warning");
                logMessage("<span style='color:#888'>[ STEALTH ] Radar signature minimized. Heat sinks engaged. Watch your temperature.</span>");
                if (typeof soundManager !== 'undefined') soundManager.playUIHover();
            } else {
                if (typeof showToast === 'function') showToast("SILENT RUNNING: OFFLINE", "info");
                logMessage("<span style='color:var(--accent-color)'>[ STEALTH ] Main reactor online. Venting accumulated heat.</span>");
                if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
            }
            if (typeof render === 'function') render();
            if (typeof renderUIStats === 'function') renderUIStats(); // Force UI update
            return true;

        case 'w':
        case 'arrowup':
            dy = -1;
            break;
        case 's':
        case 'arrowdown':
            dy = 1;
            break;
        case 'a':
        case 'arrowleft':
            dx = -1;
            break;
        case 'd':
        case 'arrowright':
            dx = 1;
            break;

        case '`':
            openDevMenu();
            return true;
            
        case 'e':
        case 'enter': {
            const currentTile = chunkManager.getTile(playerX, playerY);
            let tileChar = '.';
            if (typeof getTileChar === 'function') tileChar = getTileChar(currentTile);
            else if (currentTile && currentTile.char) tileChar = currentTile.char;

            triggerSensorPulse();

            if (tileChar === STAR_CHAR_VAL) {
                currentSystemData = generateStarSystem(playerX, playerY);
                if (typeof selectedPlanetIndex !== 'undefined') selectedPlanetIndex = -1;

                changeGameState(GAME_STATES.SYSTEM_MAP);
                logMessage(`Entering ${currentSystemData.name}...`);
                if (typeof showToast === 'function') showToast(`SYSTEM ORBIT:<br>${currentSystemData.name.toUpperCase()}`, "info");

            } else if (tileChar === 'D' || (typeof DERELICT_CHAR_VAL !== 'undefined' && tileChar === DERELICT_CHAR_VAL)) {
                if (typeof openDerelictView === 'function') openDerelictView();

            } else if (tileChar === ANOMALY_CHAR_VAL) {
                if (currentTile && currentTile.studied) {
                    logMessage("Scanners show this phenomenon has already dissipated.");
                } else if (currentTile && Array.isArray(currentTile.anomalyTargets) && typeof handleAnomalyEncounter === 'function') {
                    handleAnomalyEncounter(currentTile);
                } else if (currentTile && currentTile.phenomenonId && typeof handleAnomaly === 'function') {
                    handleAnomaly(currentTile.phenomenonId);
                } else if (Math.random() > 0.5 && typeof handleAnomalyEncounter === 'function') {
                    handleAnomalyEncounter(currentTile);
                } else if (typeof handleAnomaly === 'function') {
                    handleAnomaly();
                }

            } else {
                setTimeout(() => {
                    if (typeof scanLocation === 'function') scanLocation();
                }, 300);
            }
            return true;
        }
        
        case 'v': { 
            const currentTile = chunkManager.getTile(playerX, playerY);
            let tileChar = '.';
            if (typeof getTileChar === 'function') tileChar = getTileChar(currentTile);
            else if (currentTile && currentTile.char) tileChar = currentTile.char;
            
            // 📡 FIRE THE BLUE RADAR RING!
            if (typeof triggerSensorPulse === 'function') triggerSensorPulse();
            
            if (tileChar === STAR_CHAR_VAL) {
                const starData = generateStarData(playerX, playerY);
                const starId = `${playerX}_${playerY}`;
                
                if (typeof soundManager !== 'undefined') soundManager.playUIHover();
                
                evaluateStar(starData, starId);
            } else {
                logMessage("Deep scanners read nothing but the void.");
            }
            return true;
        }

        // --- HOTKEY: SMART NAV-COMPUTER PING (N) ---
        case 'n': 
        case 'N': {
            let targetPoint = null;
            let targetLabel = "";
            let targetColor = "var(--accent-color)";

            // 1. Prioritize Emergency Rescues
            if (typeof isAwaitingRescue !== 'undefined' && isAwaitingRescue && rescueTargetStation) {
                targetPoint = rescueTargetStation;
                targetLabel = "Fuel Rat Rescue Tug";
                targetColor = "var(--warning)";
            } 
            // 2. Prioritize Bounties
            else if (typeof playerActiveBounty !== 'undefined' && playerActiveBounty) {
                targetPoint = { x: playerActiveBounty.x, y: playerActiveBounty.y, name: playerActiveBounty.targetName };
                targetLabel = "Bounty Target";
                targetColor = "var(--danger)";
            } 
            // 3. Prioritize Active Delivery Missions
            else if (typeof playerActiveMission !== 'undefined' && playerActiveMission && playerActiveMission.type === "DELIVERY" && !playerActiveMission.isComplete) {
                const destName = playerActiveMission.objectives[0].destinationName;
                if (LOCATIONS_DATA[destName]) {
                    targetPoint = { x: LOCATIONS_DATA[destName].coords.x, y: LOCATIONS_DATA[destName].coords.y, name: destName };
                    targetLabel = "Delivery Destination";
                    targetColor = "var(--gold-text)";
                }
            } 
            // 4. Prioritize Mission Turn-ins
            else if (typeof playerActiveMission !== 'undefined' && playerActiveMission && playerActiveMission.isComplete) {
                if (LOCATIONS_DATA[playerActiveMission.giver]) {
                    targetPoint = { x: LOCATIONS_DATA[playerActiveMission.giver].coords.x, y: LOCATIONS_DATA[playerActiveMission.giver].coords.y, name: playerActiveMission.giver };
                    targetLabel = "Contract Turn-In";
                    targetColor = "var(--success)";
                }
            } 
            // 5. Fallback to Nearest Station
            else {
                targetPoint = findNearestStation(playerX, playerY);
                targetLabel = "Nearest Safe Harbor";
            }

            // Output the ping to the log!
            if (targetPoint) {
                let dirY = targetPoint.y < playerY ? "North" : targetPoint.y > playerY ? "South" : "";
                let dirX = targetPoint.x > playerX ? "East" : targetPoint.x < playerX ? "West" : "";
                let direction = `${dirY}${dirX}` || "Here";
                
                const dist = Math.floor(Math.sqrt(Math.pow(targetPoint.x - playerX, 2) + Math.pow(targetPoint.y - playerY, 2)));
                
                logMessage(`<span style='color:${targetColor}'>[ NAV-COMPUTER ]</span> ${targetLabel}: <b>${targetPoint.name}</b> is approx ${dist} units <b>${direction}</b>.`);
                if (typeof soundManager !== 'undefined') soundManager.playScan();
                
                // Fire the visual blue pulse!
                if (typeof triggerSensorPulse === 'function') triggerSensorPulse();
            } else {
                logMessage("<span style='color:var(--item-desc-color)'>[ NAV-COMPUTER ] No significant targets detected in this quadrant.</span>");
            }
            return true;
        }
        
        case 'h':
            if (typeof scoopHydrogen === 'function') scoopHydrogen();
            return true;
        case 'm':
            const tile = chunkManager.getTile(playerX, playerY);
            if (getTileChar(tile) === ASTEROID_CHAR_VAL) {
                if (tile && tile.mined) {
                    if (typeof showToast === 'function') showToast("ASTEROID DEPLETED", "info");
                    logMessage("Scanners show this asteroid has already been stripped bare.", "color:var(--item-desc-color)");
                } else {
                    if (typeof startMiningMiniGame === 'function') startMiningMiniGame();
                }
            }
            return true;
        case 'j':
            if (typeof toggleCodex === 'function') toggleCodex(true);
            return true;
        case 'i':
            if (typeof openCargoModal === 'function') openCargoModal();
            return true;
            
        case 'p':
        case 'P':
            // Active Sensor Ping
            fireSensorPing();
            return true;

        case 'u':
        case 'U':
            if (typeof openCraftingMenu === 'function') openCraftingMenu();
            return true;
            
        case 'o':
        case 'O':
            if (typeof openObservatory === 'function') openObservatory();
            return true;
            
        case 't': { 
            const tileForWh = chunkManager.getTile(playerX, playerY);
            const charForWh = typeof getTileChar === 'function' ? getTileChar(tileForWh) : '.';
            
            // 👇 BUG FIX: Unify hotkey logic to check for 'W' or 'Ω' and trigger the Subspace UI!
            if (charForWh === WORMHOLE_CHAR_VAL || charForWh === 'Ω') {
                if (typeof traverseWormhole === 'function') traverseWormhole();
            } else {
                logMessage("No stable wormhole or Stargate here.");
            }
            return true;
        }
        
        case 'z': 
            activateDistressBeacon();
            return true;
        case 'x': {
            const tileForX = chunkManager.getTile(playerX, playerY);
            if (getTileChar(tileForX) === NEXUS_CHAR_VAL && typeof handleNexusEncounter === 'function') {
                handleNexusEncounter();
            } else {
                confirmSelfDestruct();
            }
            return true;
        }
        case '1': case '2': case '3': case '4': case '5': case '6': case '7': case '8': case '9': {
            const starTile = chunkManager.getTile(playerX, playerY);
            if (getTileChar(starTile) === STAR_CHAR_VAL && typeof playerColonies !== 'undefined') {
                const localCols = Object.values(playerColonies).filter(c => c && c.x === playerX && c.y === playerY);
                const targetCol = localCols[parseInt(key, 10) - 1];
                if (targetCol && typeof openColonyManagement === 'function') {
                    openColonyManagement(targetCol.id);
                    return true;
                }
            }
            return false;
        }
            
        // Bind Spacebar correctly to match the UI Command Reference!
        case ' ':
        case '.': 
            if (typeof playerWaitTurn === 'function') playerWaitTurn();
            return true;
            
        case 'f6':
            if (typeof saveGame === 'function') saveGame();
            return true;
        case 'f7':
            if (typeof loadGame === 'function') loadGame();
            return true;
        default:
            if (dx === 0 && dy === 0) return false; 
    }

    if (dx !== 0 || dy !== 0) {
        if (typeof movePlayer === 'function') movePlayer(dx, dy);
    }
    return true; 
}

 function handleSystemMapInput(key) {
     if (key === 'e') {
         if (selectedPlanetIndex !== -1) {
             examinePlanet(selectedPlanetIndex);
         } else {
             logMessage("No planet selected. Click one to select it.");
         }
     } else if (key === 'l' || key === 'escape') {
         // Use the centralized function
         changeGameState(GAME_STATES.GALACTIC_MAP);

         selectedPlanetIndex = -1;
         handleInteraction();
     }
     return true;
 }

 function handlePlanetViewInput(key) {
     if (key === 'l' || key === 'escape') {
    returnToOrbit();
    }
     // We always "handle" input in the planet view
     return true;
 }

 function fireSensorPing() {
    // 1. Costs Fuel
    if (playerFuel < 5) {
        if (typeof showToast === 'function') showToast("INSUFFICIENT FUEL", "error");
        return;
    }
    playerFuel -= 5;
    
    // 2. Visual/Audio Feedback
    if (typeof soundManager !== 'undefined') soundManager.playScan();
    triggerSensorPulse(); // The cool blue expanding ring!
    
    // 3. Scan the grid!
    // Base radius is 5, but the Long Range Sensors perk boosts it to 10!
    let scanRadius = 5;
    if (typeof playerPerks !== 'undefined' && 
        ((playerPerks.has && playerPerks.has('LONG_RANGE_SENSORS')) || 
         (playerPerks.includes && playerPerks.includes('LONG_RANGE_SENSORS')))) {
        scanRadius = 10;
    }

    let foundSomething = false;
    let scanLog = `<span style='color:var(--accent-color); font-weight:bold;'>[ ACTIVE PING ]</span> Sector scan complete. Fuel consumed (-5).<br>`;

    for (let dy = -scanRadius; dy <= scanRadius; dy++) {
        for (let dx = -scanRadius; dx <= scanRadius; dx++) {
            if (dx === 0 && dy === 0) continue; // Don't scan yourself
            
            const scanX = playerX + dx;
            const scanY = playerY + dy;
            const tile = chunkManager.getTile(scanX, scanY);
            const char = getTileChar(tile);
            
            // What are we looking for?
            if (char === DERELICT_CHAR_VAL) {
                foundSomething = true;
                const dirY = dy < 0 ? "North" : "South";
                const dirX = dx > 0 ? "East" : "West";
                scanLog += `> Anomalous signature (Derelict): ${Math.abs(dy)} ${dirY}, ${Math.abs(dx)} ${dirX}.<br>`;
            }
            if (char === WORMHOLE_CHAR_VAL) {
                foundSomething = true;
                scanLog += `> <span style="color:#FFB800;">Gravimetric Shear (Wormhole)</span> detected nearby.<br>`;
            }
            if (tile && tile.isPirateBase && !tile.cleared) {
                foundSomething = true;
                scanLog += `> <span style="color:var(--danger);">WARNING: heavily shielded compound detected nearby.</span><br>`;
            }
        }
    }

    if (!foundSomething) {
        scanLog += "> Only cosmic background radiation detected.";
    }
    
    logMessage(scanLog);
    if (typeof GameBus !== 'undefined') GameBus.emit('UI_REFRESH_REQUESTED');
}

// --- INPUT HANDLING WITH SMOOTHING ---
let lastInputTime = 0;
const INPUT_DELAY = 120; 

document.addEventListener('keydown', function(event) {
    if (event.repeat) return;

    // Never hijack browser shortcuts (Ctrl+R, Ctrl+S, Ctrl+W, Alt+R Radio Tuner, etc.)
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const now = Date.now();
    if (now - lastInputTime < INPUT_DELAY) {
        return;
    }

    // Block input while typing in inputs/textareas (except Escape)
    if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') {
        if (event.key !== 'Escape') {
            return;
        }
    }
    
    const key = event.key.toLowerCase();
    const isMovementKey = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key);

    if (currentGameState === GAME_STATES.TITLE_SCREEN) return;

    // Dev Cheat Hotkey — gated by DEV_MODE toggle in dev_console.js
    if (key === '$' && window.DEV_MODE) {
        playerCredits += 50000;
        playerHull = MAX_PLAYER_HULL;
        logMessage("<span style='color:#00FF00'>DEV OVERRIDE: Funds injected, Hull stabilized.</span>");
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof soundManager !== 'undefined') soundManager.playUIClick();
        return;
    }

    let inputHandled = false;

    // --- Top-level Blocking Contexts ---
    const isModalOpen = typeof UI !== 'undefined' && typeof UI.isAnyModalOpen === 'function' && UI.isAnyModalOpen();

    if (isModalOpen) {
        const isOpen = (id) => {
            const el = document.getElementById(id);
            return Boolean(el && el.style.display && el.style.display !== 'none');
        };

        if (isOpen('levelUpOverlay') || isOpen('gameOverOverlay')) {
            event.preventDefault();
            return;
        }

        if (isOpen('confirmationOverlay')) {
            if (key === 'escape') document.getElementById('confirmationOverlay').style.display = 'none';
            event.preventDefault();
            return;
        }

        if (isOpen('codexOverlay')) {
            handleCodexInput(key);
            event.preventDefault();
            return;
        }

        if (isOpen('genericModalOverlay')) {
            if (key === 'escape') closeGenericModal();
            event.preventDefault();
            return;
        }

        if (isOpen('cargoOverlay')) {
            if (key === 'escape' && typeof closeCargoModal === 'function') closeCargoModal();
            event.preventDefault();
            return;
        }

        if (isOpen('xerxesOverlay')) {
            if (key === 'escape' && typeof closeXerxesView === 'function') closeXerxesView();
            event.preventDefault();
            return;
        }

        if (isOpen('stationOverlay')) {
            if (key === 'escape') {
                if (typeof closeStationView === 'function') closeStationView();
            } else {
                const loc = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
                if (key === 'b') { if (typeof openTradeModal === 'function') openTradeModal('buy'); }
                else if (key === 's') { if (typeof openTradeModal === 'function') openTradeModal('sell'); }
                else if (key === 'r') { if (typeof repairShip === 'function') { repairShip(); openStationView(); } }
                else if (key === 'k') { if (typeof displayMissionBoard === 'function') displayMissionBoard(); }
                else if (key === 'y' && loc && loc.isMajorHub) { if (typeof displayShipyard === 'function') displayShipyard(); }
                else if (key === 'v') { if (typeof visitCantina === 'function') visitCantina(); }
            }
            event.preventDefault();
            return;
        }

        event.preventDefault();
        return;
    }

    // --- Game State Contexts ---
    if (currentGameState === GAME_STATES.COMBAT) {
        inputHandled = handleCombatInput(key);
    } else if (currentGameState === GAME_STATES.GALACTIC_MAP) {
        inputHandled = handleGalacticMapInput(key);
    } else if (currentGameState === GAME_STATES.SYSTEM_MAP) {
        inputHandled = handleSystemMapInput(key);
    } else if (currentGameState === GAME_STATES.PLANET_VIEW) {
        inputHandled = handlePlanetViewInput(key);
    }

    if (inputHandled) {
        event.preventDefault();
        if (isMovementKey) lastInputTime = now;
    }
});

 // --- Theme Toggle Function ---
function toggleTheme() {
     const body = document.body;
     const isLight = body.classList.toggle('light-mode');
     const themeBtn = document.getElementById('themeButton');

     // Update button text
     themeBtn.textContent = isLight ? "Dark Mode" : "Light Mode";

     // Save preference
     localStorage.setItem('wayfinderTheme', isLight ? 'light' : 'dark');

     // --- UPDATE CACHED COLOR ---
     cachedAccentColor = getThemeColor('--accent-color', '#00E0E0');

     // --- FORCE RENDER IMMEDIATELY ---
     if (typeof render === 'function') {
         render();
     }
 }

// --- INITIALIZATION HELPERS ---

// --- GLOBALS FOR VIEWPORT ---
let VIEWPORT_WIDTH_TILES = MAP_WIDTH;
let VIEWPORT_HEIGHT_TILES = MAP_HEIGHT;

function setupCanvas() {
    gameCanvas = document.getElementById('gameCanvas');
    ctx = gameCanvas.getContext('2d');

    // We wrap the logic in a sub-function so we can call it on resize!
    function updateCanvasSize() {
        const dpr = window.devicePixelRatio || 1;
        const isMobile = window.innerWidth <= 768;

        if (isMobile) {
            // Mobile stays locked to a portrait-friendly view
            // Reduced width to 11 to fit standard phones (11 * 32px = 352px)
            VIEWPORT_WIDTH_TILES = 11; 
            VIEWPORT_HEIGHT_TILES = 15;
        } else {
            // --- DYNAMIC DESKTOP VIEWPORT ---
            // Calculate how many tiles can fit in the available screen space.
            // We subtract 100px for side margins, and 250px for the Top HUD and Bottom Deck.
            let tilesX = Math.floor((window.innerWidth - 100) / TILE_SIZE);
            let tilesY = Math.floor((window.innerHeight - 250) / TILE_SIZE);

            // Ensure the grid is always an ODD number so the player is perfectly centered
            if (tilesX % 2 === 0) tilesX--;
            if (tilesY % 2 === 0) tilesY--;

            // Set safe minimums so the map doesn't break if the window is tiny
            VIEWPORT_WIDTH_TILES = Math.max(21, tilesX); 
            VIEWPORT_HEIGHT_TILES = Math.max(11, tilesY);
        }

        // Calculate exact pixel dimensions
        const physicalWidth = VIEWPORT_WIDTH_TILES * TILE_SIZE;
        const physicalHeight = VIEWPORT_HEIGHT_TILES * TILE_SIZE;

        // 1. Set Internal Canvas Resolution
        gameCanvas.width = physicalWidth * dpr;
        gameCanvas.height = physicalHeight * dpr;
        
        // 2. Set CSS Display Size (Prevents weird stretching/squishing)
        gameCanvas.style.width = `${physicalWidth}px`;
        gameCanvas.style.height = `${physicalHeight}px`;

        // 3. MAGIC TRICK: Tell CSS exactly how wide the map is!
        document.documentElement.style.setProperty('--canvas-width', `${physicalWidth}px`);

        // Apply rendering contexts
        ctx.scale(dpr, dpr);
        ctx.font = `bold ${TILE_SIZE}px 'Roboto Mono', monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle'; 
        gameCanvas.style.imageRendering = "pixelated";

        // Force a redraw if we resize while looking at the map
        if (typeof currentGameState !== 'undefined' && currentGameState === GAME_STATES.GALACTIC_MAP) {
            render();
        }
    }

    // Run it immediately on load
    updateCanvasSize();

    // Re-run it automatically whenever the user resizes their browser window!
    window.addEventListener('resize', updateCanvasSize);
}

function setRandomPlayerPortrait() {
    const portraitEl = document.getElementById('playerPortrait'); // Ensure your HTML <img> has this ID
    if (portraitEl && PLAYER_PORTRAITS.length > 0) {
        const randomIndex = Math.floor(Math.random() * PLAYER_PORTRAITS.length);
        portraitEl.src = PLAYER_PORTRAITS[randomIndex];
    }
}

function initializeDOMElements() {

    menuLevelElement = document.getElementById('menuLevel');
    menuXPElement = document.getElementById('menuXP');
    menuShipElement = document.getElementById('menuShip');
    menuRepElement = document.getElementById('menuRep');

    fuelBarElement = document.getElementById('fuelBar');
    shieldBarElement = document.getElementById('shieldBar');
    hullBarElement = document.getElementById('hullBar');

    fuelValElement = document.getElementById('fuelVal');
    shieldValElement = document.getElementById('shieldVal');
    hullValElement = document.getElementById('hullVal');

    hudLevelStatElement = document.getElementById('hudLevelStat');
    hudXpStatElement = document.getElementById('hudXpStat');
    statusOverlayElement = document.getElementById('statusOverlay');

    // Global Click Listener for UI Sounds
    document.addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON') {
            soundManager.playUIClick();
        }
    });

    // 1. Map ID References
    messageAreaElement = document.getElementById('messageArea');
    fuelStatElement = document.getElementById('fuelStat');
    creditsStatElement = document.getElementById('creditsStat');
    cargoStatElement = document.getElementById('cargoStat');
    shieldsStatElement = document.getElementById('shieldsStat');
    hullStatElement = document.getElementById('hullStat');
    sectorNameStatElement = document.getElementById('sectorNameStat');
    sectorCoordsStatElement = document.getElementById('sectorCoordsStat');
    levelXpStatElement = document.getElementById('levelXpStat');
    shipClassStatElement = document.getElementById('shipClassStat');
    notorietyStatElement = document.getElementById('notorietyStat');
    codexOverlayElement = document.getElementById('codexOverlay');
    codexCategoriesElement = document.getElementById('codexCategories');
    codexEntriesElement = document.getElementById('codexEntries');
    codexEntryTextElement = document.getElementById('codexEntryText');
    stardateStatElement = document.getElementById('stardateStat');
    
    // 2. Button Listeners & Start Game Logic
    saveButtonElement = document.getElementById('saveButton');
    if (saveButtonElement) saveButtonElement.onclick = saveGame;

    // --- Define variables BEFORE using them ---
    const seedInput = document.getElementById('seedInput');
    const startButton = document.getElementById('startButton');

    if (startButton) {
        startButton.addEventListener('click', () => {
            // 👇 BUG FIX: Explicitly apply the player's preference on user interaction!
            if (typeof soundManager !== 'undefined') {
                const savedPref = localStorage.getItem('wayfinder_audio_pref');
                const wantsAudio = savedPref === null ? true : (savedPref === 'true');
                soundManager.setMuteState(wantsAudio);
            }
            
            initializeGame(); 
            startGame(seedInput ? seedInput.value : "");
            hideTitleScreen();
        });
    }

    createLevelUpDOM();
    
    // Enter key support for seed input
    if (seedInput) {
        seedInput.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                // 👇 BUG FIX: Explicitly apply the player's preference on Enter key press!
                if (typeof soundManager !== 'undefined') {
                    const savedPref = localStorage.getItem('wayfinder_audio_pref');
                    const wantsAudio = savedPref === null ? true : (savedPref === 'true');
                    soundManager.setMuteState(wantsAudio);
                }
                
                initializeGame();
                startGame(seedInput.value);
                hideTitleScreen();
            }
        });
    }

    const soundBtn = document.getElementById('soundButton');
    if (soundBtn) {
        soundBtn.addEventListener('click', () => {
            const isEnabled = soundManager.toggleMute();
            soundBtn.textContent = isEnabled ? "Mute Audio" : "Enable Audio";
        });
    }

     // Nav-Computer Toggle Logic
    window.navAssistEnabled = localStorage.getItem('wayfinder_nav_assist') !== 'false'; // Default to true
    const navBtn = document.getElementById('navToggleButton');
    
    if (navBtn) {
        // Set initial button text based on saved preference
        navBtn.textContent = window.navAssistEnabled ? "Disable Nav-Assist" : "Enable Nav-Assist";
        
        navBtn.addEventListener('click', () => {
            window.navAssistEnabled = !window.navAssistEnabled;
            localStorage.setItem('wayfinder_nav_assist', window.navAssistEnabled ? 'true' : 'false');
            navBtn.textContent = window.navAssistEnabled ? "Disable Nav-Assist" : "Enable Nav-Assist";
            
            if (typeof soundManager !== 'undefined') soundManager.playUIClick();
            if (typeof render === 'function') render(); // Force map to hide/show the arrow instantly
        });
    }

    // --- Mobile D-Pad Listeners (Safe Version) ---
    const btnUp = document.getElementById('btnUp');
    const btnDown = document.getElementById('btnDown');
    const btnLeft = document.getElementById('btnLeft');
    const btnRight = document.getElementById('btnRight');

    if (btnUp) {
        // Shared flag to prevent double-firing (Touch + Click)
        let lastTouchTime = 0;

        const bindMove = (btn, key) => {
            // 1. Handle Touch (Instant response)
            btn.addEventListener('touchstart', (e) => {
                e.preventDefault(); // Stop zooming/scrolling
                lastTouchTime = Date.now(); // Record time
                
                if (currentGameState === GAME_STATES.GALACTIC_MAP) {
                    handleGalacticMapInput(key);
                    if (typeof triggerHaptic === 'function') triggerHaptic(10);
                }
            }, { passive: false });

            // 2. Handle Mouse Click (Desktop/Fallback)
            btn.addEventListener('click', (e) => {
                // If a touch event happened less than 500ms ago, ignore this click
                // (This prevents the "Ghost Click" that happens after a tap)
                if (Date.now() - lastTouchTime < 500) return;

                if (currentGameState === GAME_STATES.GALACTIC_MAP) {
                    handleGalacticMapInput(key);
                }
            });
        };

        bindMove(btnUp, 'w');
        bindMove(btnDown, 's');
        bindMove(btnLeft, 'a');
        bindMove(btnRight, 'd');
    }

    const btnWait = document.getElementById('btnWait');
    if (btnWait) {
        btnWait.addEventListener('click', (e) => {
            if (currentGameState === GAME_STATES.GALACTIC_MAP) {
                // Route directly to playerWaitTurn to trigger ECS traffic correctly
                if (typeof playerWaitTurn === 'function') playerWaitTurn();
            }
        });
    }
    
    const loadBtn = document.getElementById('loadButton');
    if (loadBtn) loadBtn.onclick = loadGame; 

    document.getElementById('themeButton').addEventListener('click', toggleTheme);
    document.getElementById("codexCloseButton").addEventListener("click", () => toggleCodex(false));
    
    const closeTradeBtn = document.getElementById('closeTradeBtn');
    if(closeTradeBtn) closeTradeBtn.addEventListener('click', closeTradeModal);

    const closeCargoBtn = document.getElementById('closeCargoBtn');
    if(closeCargoBtn) closeCargoBtn.addEventListener('click', closeCargoModal);

    // 4. System Menu Toggle
    const menuBtn = document.getElementById('menuToggle');
    const sysMenu = document.getElementById('systemMenu');
    if (menuBtn && sysMenu) {
        menuBtn.addEventListener('click', () => {
            sysMenu.classList.toggle('hidden');
        });
        document.addEventListener('click', (e) => {
            if (!sysMenu.contains(e.target) && e.target !== menuBtn) {
                sysMenu.classList.add('hidden');
            }
        });
    }

    // 5. Save on Window Close
    window.addEventListener('beforeunload', () => {
        if (window._skipSaveOnUnload) return;
        if (typeof currentGameState !== 'undefined' &&
            currentGameState !== GAME_STATES.TITLE_SCREEN &&
            currentGameState !== GAME_STATES.GAME_OVER &&
            currentGameState !== GAME_STATES.COMBAT &&
            currentGameState !== GAME_STATES.LEVEL_UP &&
            typeof playerHull !== 'undefined' && playerHull > 0) {
            performSave('AUTO');
        }
    });

    // PFP Logic
    const pfpImage = document.getElementById('pfpImage');
    const prevPfpBtn = document.getElementById('prevPfpBtn');
    const nextPfpBtn = document.getElementById('nextPfpBtn');

    // NEW: Start with a random index instead of 0
    let currentPfpIndex = Math.floor(Math.random() * PLAYER_PORTRAITS.length);

    function updatePfp() {
        // Use the list from config.js
        playerPfp = PLAYER_PORTRAITS[currentPfpIndex];
        if(pfpImage) pfpImage.src = playerPfp;
    }
    
    if (prevPfpBtn) {
        prevPfpBtn.addEventListener('click', () => {
            currentPfpIndex = (currentPfpIndex - 1 + PLAYER_PORTRAITS.length) % PLAYER_PORTRAITS.length;
            updatePfp();
        });
    }
    
    if (nextPfpBtn) {
        nextPfpBtn.addEventListener('click', () => {
            currentPfpIndex = (currentPfpIndex + 1) % PLAYER_PORTRAITS.length;
            updatePfp();
        });
    }
    
    // Apply the random face immediately
    updatePfp();
}

function createLevelUpDOM() {
    // Create the overlay container if it doesn't exist
    if (!document.getElementById('levelUpOverlay')) {
        const div = document.createElement('div');
        div.id = 'levelUpOverlay';
        // Note: Styles are now handled in style.css!
        div.innerHTML = `
            <div style="text-align:center; margin-bottom:30px;">
                <h1 style="color:#FFD700; font-family:'Orbitron', sans-serif; font-size:40px; margin:0; text-shadow: 0 0 10px #FFaa00;">LEVEL UP!</h1>
                <p style="color:#FFF; font-family:'Roboto Mono', monospace;">Select a specialized upgrade for your captain.</p>
            </div>
            <div id="perkCardsContainer" style="display:flex; gap:20px; flex-wrap:wrap; justify-content:center;"></div>
        `;
        if (document.body) {
            document.body.appendChild(div);
        } else {
            window.addEventListener('DOMContentLoaded', () => document.body.appendChild(div));
        }
    }
}

function closeTradeModal() {
    // Just redirect to the generic closer, since Trade now uses the Generic Modal
    closeGenericModal();
}

// --- INTRO VIDEO LOGIC ---
function playIntroVideo() {
    const videoCont = document.getElementById('introVideoContainer');
    const video = document.getElementById('introVideo');
    
    // Fallback if the HTML isn't set up
    if (!videoCont || !video) {
        skipIntroVideo();
        return;
    }

    // --- THEME-MATCHING LOGIC ---
    const isLightMode = document.body.classList.contains('light-mode');
    
    // Swap the video source based on the theme
    video.src = isLightMode ? 'assets/intro_white.mp4' : 'assets/intro_black.mp4';
    
    // Match the container's background color to the fade color 
    // so the edges of the video blend seamlessly into the screen!
    videoCont.style.backgroundColor = isLightMode ? '#FFFFFF' : '#050510';

    videoCont.style.display = 'flex';

    // Attempt to play the video
    video.play().catch(error => {
        console.warn("Autoplay prevented by browser. Skipping intro.", error);
        skipIntroVideo();
    });

    // When the video finishes naturally, move to character creation
    video.onended = () => {
        skipIntroVideo();
    };
}

function skipIntroVideo() {
    const videoCont = document.getElementById('introVideoContainer');
    const video = document.getElementById('introVideo');
    const newGameCont = document.getElementById('newGameContainer');

    // Stop the video and rewind it
    if (video) {
        video.pause();
        video.currentTime = 0;
    }

    // Hide the video container and show the Character Creation screen
    if (videoCont) videoCont.style.display = 'none';
    
    // Add a slight fade-in effect to the new game container for polish
    if (newGameCont) {
        newGameCont.style.opacity = '0';
        newGameCont.style.display = 'block';
        setTimeout(() => newGameCont.style.opacity = '1', 50);
    }
}

// --- AMBIENT MAP ANIMATION ---
// Gives the galactic map a heartbeat so stars twinkle naturally without player movement
setInterval(() => {
    // Only run if we are looking at the map, and no fast-animations (particles/pulse) are already rendering it
    if (typeof currentGameState !== 'undefined' && 
        currentGameState === 'galactic_map' && 
        !particleAnimationId && 
        typeof sensorPulseActive !== 'undefined' && !sensorPulseActive) {
        
        render();
    }
}, 200); // 5 FPS is perfectly smooth for a slow twinkle, while keeping browser CPU usage extremely low.

// ==========================================
// --- DYNAMIC ECONOMY ENGINE ---
// ==========================================

function generateMarketTrend() {
    if (typeof LOCATIONS_DATA === 'undefined' || typeof COMMODITIES === 'undefined') return;

    // Grab all valid stations and legal commodities
    const stations = Object.keys(LOCATIONS_DATA).filter(k => LOCATIONS_DATA[k].isMajorHub || LOCATIONS_DATA[k].type === 'O');
    const items = Object.keys(COMMODITIES).filter(k => !COMMODITIES[k].illegal);
    
    if (stations.length === 0 || items.length === 0) return;

    const targetStation = stations[Math.floor(Math.random() * stations.length)];
    const targetItem = items[Math.floor(Math.random() * items.length)];
    const isBoom = Math.random() > 0.5; // 50% chance for Boom (High Demand), 50% for Bust (Surplus)

    activeMarketTrend = {
        station: targetStation,
        item: targetItem,
        isBoom: isBoom,
        expiry: currentGameDate + 60.0 // Lasts for roughly 60 stardates
    };

    // 20% chance the player casually intercepts this news on the comms channel while flying!
    if (Math.random() < 0.20) {
        const trendType = isBoom ? "<span style='color:var(--warning)'>CRITICAL SHORTAGE</span>" : "<span style='color:var(--success)'>MARKET SURPLUS</span>";
        logMessage(`<span style="color:#A2D2FF">[ GALACTIC NEWS ]</span> ${trendType} of <span style="color:var(--gold-text)">${COMMODITIES[targetItem].name}</span> reported at ${targetStation}.`);
    }
}

// ==========================================
// --- FACTION HIRELING PASSIVES ---
// ==========================================

function processConcordEscort() {
    // Concord Escort Jump Tracking
    if (window.concordEscortJumps && window.concordEscortJumps > 0) {
        window.concordEscortJumps--;
        if (window.concordEscortJumps <= 0) {
            logMessage("<span style='color:var(--accent-color); font-weight:bold;'>[ AEGIS COMMAND ]</span> Escort contract concluded. The gunship breaks formation and jumps away.");
            if (typeof showToast === 'function') showToast("ESCORT DEPARTED", "info");
        } else {
            // 10% chance to hear your escort checking in on the comms!
            if (Math.random() < 0.1) {
                logMessage("<span style='color:var(--accent-color);'>[ AEGIS WING ]</span> <i>'We have your six, Commander. Proceed to next waypoint.'</i>");
            }
        }
    }
}
