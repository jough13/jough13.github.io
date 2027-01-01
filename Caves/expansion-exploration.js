// --- START OF FILE expansion-exploration.js ---

window.ExpansionManager.register({
    id: "exploration_expanded",
    name: "Expanded Exploration",
    version: "1.7", // Upgraded version!
    
    data: {
        // --- 1. NEW ITEMS ---
        items: {
            '🕸️g': { 
                name: 'Gossamer Silk', type: 'trade', tile: '🕸️', 
                description: "Unbelievably strong and light. Dropped by giant arachnids in deep burrows.", value: 120, _rarity: 'rare' 
            },
            '🪵e': { 
                name: 'Elder Heartwood', type: 'trade', tile: '🪵', 
                description: "Wood that hums with ancient, verdant magic.", value: 150, _rarity: 'epic' 
            },
            '💧o': {
                name: 'Oasis Water', type: 'consumable', tile: '💧',
                description: "Pristine water from a deep underground spring. {blue:+50 Thirst}, {green:+5 HP}",
                _rarity: 'uncommon',
                effect: (state) => {
                    if (state.player.thirst >= state.player.maxThirst && state.player.health >= state.player.maxHealth) {
                        logMessage("{gray:You are completely refreshed.}");
                        return false;
                    }
                    if (typeof window.modifyVital === 'function') {
                        window.modifyVital('thirst', 50);
                        window.modifyVital('health', 5);
                    } else {
                        // Safe integer clamping fallback
                        state.player.thirst = Math.floor(Math.min(state.player.maxThirst, Number(state.player.thirst) + 50));
                        state.player.health = Math.floor(Math.min(state.player.maxHealth, Number(state.player.health) + 5));
                    }
                    logMessage("{blue:The water is perfectly crisp and restorative.}");
                    if (typeof triggerStatAnimation !== 'undefined') {
                        triggerStatAnimation(document.getElementById('thirstDisplay'), 'stat-pulse-blue');
                        triggerStatAnimation(document.getElementById('healthDisplay'), 'stat-pulse-green');
                    }
                    return true;
                }
            },
            '🍄l': {
                name: 'Luminous Spore', type: 'consumable', tile: '🍄',
                description: "A glowing fungus. Crush it to release a cloud of bioluminescent dust. {gold:Grants Candlelight for 50 turns and cures Void Madness.}",
                _rarity: 'uncommon',
                effect: (state) => {
                    logMessage("{yellow:You crush the spore, and glowing dust fills the air around you!}");
                    
                    state.player.candlelightTurns = (Number(state.player.candlelightTurns) || 0) + 50;
                    
                    // LORE WIN: Cures Madness!
                    if (state.player.madnessTurns > 0) {
                        state.player.madnessTurns = 0;
                        logMessage("{gold:The gentle light banishes the Void's whispers from your mind!}");
                    }
                    
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(state.player.x, state.player.y, '#facc15', 15);
                    return true;
                }
            },
            '🧊s': {
                name: 'Glacial Shard', type: 'consumable', tile: '🧊',
                description: "A piece of never-melting ice. Throw to deal 15 Frost damage and inflict {cyan:Frostbite}.",
                _rarity: 'rare',
                effect: (state) => {
                    if (typeof logMessage === 'function') logMessage("{cyan:Select a direction to hurl the Glacial Shard... (WASD/Arrows)}");
                    state.isAiming = true;
                    state.abilityToAim = 'throwPotion_Glacial Shard'; 
                    return false;
                }
            },
            // --- EXPANSION WIN: Tactical Crafted Gear ---
            '🧥gw': {
                name: "Gale-Weaver's Cloak", type: 'armor', tile: '🧥', defense: 3, slot: 'armor',
                statBonuses: { dexterity: 5, endurance: 3 }, _rarity: 'epic',
                description: "{blue:+3 Def}, {green:+5 Dex, +3 End}. Woven entirely from Gossamer Silk. {cyan:Passive: Rapid stamina recovery out of combat.}"
            },
            '💍rb': {
                name: "Root-Bound Ring", type: 'accessory', tile: '💍', defense: 1, slot: 'accessory',
                statBonuses: { intuition: 8 }, _rarity: 'epic',
                description: "{blue:+1 Def}, {green:+8 Int}. Carved from a living branch of Elder Heartwood. {green:Passive: Doubles the duration of your roots.}"
            }
        },

        // --- 2. NEW MICRO-DUNGEON ENTRANCES ---
        tiles: {
            '🕸️b': {
                type: 'dungeon_entrance', name: 'Spider Burrow',
                flavor: "A dark hole covered in thick, sticky webbing. Something chatters below.",
                getCaveId: (x, y) => `micro_spider_${x}_${y}`
            },
            '🌲h': {
                type: 'dungeon_entrance', name: 'Hollowed Elder Tree',
                flavor: "The massive roots part to reveal a hidden underground enclave.",
                getCaveId: (x, y) => `micro_hollow_${x}_${y}`
            },
            '🧊c': {
                type: 'dungeon_entrance', name: 'Glacial Crevasse',
                flavor: "A sheer drop into the freezing depths of the ice.",
                getCaveId: (x, y) => `micro_crevasse_${x}_${y}`
            },
            '🔥s': {
                type: 'dungeon_entrance', name: 'Scorched Sinkhole',
                flavor: "A collapsed sinkhole emitting waves of blistering heat.",
                getCaveId: (x, y) => `micro_scorch_${x}_${y}`
            },
            '🏝️g': {
                type: 'dungeon_entrance', name: 'Oasis Grotto',
                flavor: "A hidden underground spring surrounded by glowing desert flora.",
                getCaveId: (x, y) => `micro_oasis_${x}_${y}`
            },
            '🏰r': {
                type: 'dungeon_entrance', name: 'Forgotten Cellar',
                flavor: "Crumbling stone steps descend into a forgotten storage cellar.",
                getCaveId: (x, y) => `micro_cellar_${x}_${y}`
            }
        },

        // --- 3. CUSTOM MICRO-DUNGEON ROOMS ---
        roomTemplates: {
            "Micro Spider Den": {
                width: 5, height: 5,
                map: [
                    ['W', 'W', 'W', 'W', 'W'],
                    ['W', '🕸️', '.', '🕸️', 'W'],
                    ['W', '.', '@', '.', 'W'],
                    ['W', '🕸️', '.', '🕸️', 'W'],
                    ['W', 'W', 'W', 'W', 'W']
                ]
            },
            "Micro Elder Hollow": {
                width: 5, height: 5,
                map: [
                    ['W', 'W', 'W', 'W', 'W'],
                    ['W', '🌿', '.', '🌿', 'W'],
                    ['W', '.', '🌳c', '.', 'W'],
                    ['W', '🌿', '.', '🌿', 'W'],
                    ['W', 'W', 'W', 'W', 'W']
                ]
            },
            "Micro Glacial Rift": {
                width: 5, height: 5,
                map: [
                    ['W', 'W', 'W', 'W', 'W'],
                    ['W', '🧊', '.', '🧊', 'W'],
                    ['W', '.', 'Y', '.', 'W'],
                    ['W', '🧊', '.', '🧊', 'W'],
                    ['W', 'W', 'W', 'W', 'W']
                ]
            },
            "Micro Lava Vent": {
                width: 5, height: 5,
                map: [
                    ['W', 'W', 'W', 'W', 'W'],
                    ['W', '🔥', '.', '🔥', 'W'],
                    ['W', '.', 'f', '.', 'W'],
                    ['W', '🔥', '.', '🔥', 'W'],
                    ['W', 'W', 'W', 'W', 'W']
                ]
            },
            "Micro Oasis Grotto": {
                width: 5, height: 5,
                map: [
                    ['W', 'W', 'W', 'W', 'W'],
                    ['W', '🌿', '.', '🌿', 'W'],
                    ['W', '.', '🐸', '.', 'W'],
                    ['W', '🌿', '.', '🌿', 'W'],
                    ['W', 'W', 'W', 'W', 'W']
                ]
            },
            "Micro Forgotten Cellar": {
                width: 5, height: 5,
                map: [
                    ['W', 'W', 'W', 'W', 'W'],
                    ['W', '🛢', '.', '📦', 'W'],
                    ['W', '.', 'Z', '.', 'W'],
                    ['W', '⚰️', '.', '.', 'W'],
                    ['W', 'W', 'W', 'W', 'W']
                ]
            }
        },

        // --- 4. SHOPS & RECIPES ---
        shops: {
            black_market: [
                { name: "Gale-Weaver's Cloak", price: 3000, stock: 1 },
                { name: "Root-Bound Ring", price: 2500, stock: 1 }
            ]
        },

        craftingRecipes: {
            "Gale-Weaver's Cloak": { materials: { "Gossamer Silk": 10, "Silk Cowl": 1 }, xp: 200, level: 5 },
            "Root-Bound Ring": { materials: { "Elder Heartwood": 3, "Signet Ring": 1, "Arcane Dust": 5 }, xp: 200, level: 5 }
        },
        
        alchemyRecipes: {
            "Glacial Shard": { materials: {}, xp: 0, level: 1, yield: 1, hidden: true }
        }
    },

    init: function() {
        const logger = window.ExpansionManager.getLogger("Exploration");
        
        // 🚨 OVERRIDE: Register Glacial Shard in the Potion Engine to allow throwing
        if (typeof window.ITEM_DATA !== 'undefined' && window.ITEM_DATA['🧊s']) {
            window.ITEM_DATA['🧊s'].pColor = '#7dd3fc';
            window.ITEM_DATA['🧊s'].pSize = 25;
            
            if (!window.ITEM_DATA['Glacial Shard']) window.ITEM_DATA['Glacial Shard'] = window.ITEM_DATA['🧊s'];
        }

        const applySafePatch = (target, method, factory) => {
            if (typeof window.ExpansionManager.patchFunction === 'function') {
                window.ExpansionManager.patchFunction(target, method, factory);
            } else {
                const orig = target[method];
                target[method] = factory(orig ? orig.bind(target) : null);
            }
        };

        // ==========================================
        // FEATURE 1: MICRO-DUNGEON GENERATION
        // ==========================================

        if (typeof chunkManager !== 'undefined') {
            applySafePatch(chunkManager, 'generateCave', (origGenerateCave) => {
                return function(caveId) {
                    if (caveId.startsWith('micro_')) {
                        if (this.caveMaps[caveId]) return this.caveMaps[caveId];
                        
                        // Determine theme and room based on the ID prefix
                        let themeKey = 'ROCK';
                        let roomKey = 'Treasure Nook'; 
                        let bossTile = 'g';
                        
                        if (caveId.includes('spider')) { themeKey = 'FUNGAL'; roomKey = 'Micro Spider Den'; bossTile = '@'; } 
                        else if (caveId.includes('hollow')) { themeKey = 'OVERGROWN'; roomKey = 'Micro Elder Hollow'; bossTile = '🌳c'; } 
                        else if (caveId.includes('crevasse')) { themeKey = 'ICE'; roomKey = 'Micro Glacial Rift'; bossTile = 'Y'; } 
                        else if (caveId.includes('scorch')) { themeKey = 'FIRE'; roomKey = 'Micro Lava Vent'; bossTile = 'f'; } 
                        else if (caveId.includes('oasis')) { themeKey = 'SUNKEN'; roomKey = 'Micro Oasis Grotto'; bossTile = '🐸'; } 
                        else if (caveId.includes('cellar')) { themeKey = 'CRYPT'; roomKey = 'Micro Forgotten Cellar'; bossTile = 'Z'; }
                        
                        this.caveThemes[caveId] = themeKey;
                        const theme = (typeof window.CAVE_THEMES !== 'undefined' && window.CAVE_THEMES[themeKey]) ? window.CAVE_THEMES[themeKey] : { wall: '▓', floor: '.' };
                        
                        const room = (typeof window.CAVE_ROOM_TEMPLATES !== 'undefined' && window.CAVE_ROOM_TEMPLATES[roomKey]) 
                            ? window.CAVE_ROOM_TEMPLATES[roomKey] 
                            : { width: 5, height: 5, map: [['W','W','W','W','W'],['W','.','.','.','W'],['W','.','g','.','W'],['W','.','.','.','W'],['W','W','W','W','W']] };
                        
                        const mapHeight = room.height + 2;
                        const mapWidth = room.width + 2;
                        const map = Array.from({ length: mapHeight }, () => Array(mapWidth).fill(theme.wall));
                        
                        this.caveEnemies[caveId] = [];
                        
                        const createEntity = typeof this._createInstancedEnemy === 'function' 
                            ? this._createInstancedEnemy.bind(this) 
                            : (id, x, y, tile, scaled, template) => ({ id, x, y, tile, name: scaled.name, health: scaled.maxHealth, maxHealth: scaled.maxHealth, attack: scaled.attack, defense: scaled.defense || 0, xp: scaled.xp, loot: template.loot });

                        for(let ry = 0; ry < room.height; ry++){
                            if (!room.map[ry]) continue;
                            
                            for(let rx = 0; rx < room.width; rx++){
                                const t = room.map[ry][rx];
                                let finalTile = t;
                                
                                if (t === 'W') finalTile = theme.wall;
                                else if (t === 'F' || t === '.') finalTile = theme.floor;
                                else if (typeof window.ENEMY_DATA !== 'undefined' && window.ENEMY_DATA[t] && t !== bossTile) {
                                    finalTile = theme.floor;
                                    const tData = window.ENEMY_DATA[t];
                                    const eId = `${caveId}:${rx+1},${ry+1}`;
                                    
                                    const baseClone = typeof window.fastClone === 'function' ? window.fastClone(tData) : JSON.parse(JSON.stringify(tData));
                                    const scaled = { 
                                        ...baseClone, 
                                        maxHealth: Math.floor((Number(baseClone.maxHealth) || 10) * 1.5), 
                                        xp: Math.floor((Number(baseClone.xp) || 5) * 2) 
                                    };
                                    this.caveEnemies[caveId].push(createEntity(eId, rx+1, ry+1, t, scaled, tData));
                                }
                                
                                map[ry+1][rx+1] = finalTile;
                            }
                        }
                        
                        // Spawn the Mini-Boss!
                        map[Math.floor(mapHeight/2)][Math.floor(mapWidth/2)] = bossTile;
                        const bData = typeof window.ENEMY_DATA !== 'undefined' ? window.ENEMY_DATA[bossTile] : null;
                        if (bData) {
                            const bossClone = typeof window.fastClone === 'function' ? window.fastClone(bData) : JSON.parse(JSON.stringify(bData));
                            const bossScaled = { 
                                ...bossClone, 
                                isBoss: true, 
                                isElite: true, 
                                maxHealth: Math.floor((Number(bossClone.maxHealth) || 20) * 3), 
                                attack: Math.floor((Number(bossClone.attack) || 5) * 1.5), 
                                xp: Math.floor((Number(bossClone.xp) || 20) * 4) 
                            };
                            
                            if (themeKey === 'FUNGAL') bossScaled.loot = '🕸️g';
                            if (themeKey === 'OVERGROWN') bossScaled.loot = '🪵e';
                            if (themeKey === 'SUNKEN') bossScaled.loot = '💧o';
                            if (themeKey === 'ICE') bossScaled.loot = '🧊s';
                            if (themeKey === 'CRYPT') bossScaled.loot = 'ancient_coin';

                            this.caveEnemies[caveId].push(createEntity(`${caveId}:boss`, Math.floor(mapWidth/2), Math.floor(mapHeight/2), bossTile, bossScaled, bData));
                        }
                        
                        // Ensure a loot chest always spawns
                        if (!map.some(row => row.includes('📦'))) {
                            map[2][Math.floor(mapWidth/2)] = '📦';
                        }
                        
                        const exitX = Math.floor(mapWidth / 2);
                        map[mapHeight - 2][exitX] = theme.floor;
                        map[mapHeight - 1][exitX] = '>';
                        this.caveMaps[caveId] = map;
                        return map;
                    }
                    
                    if (origGenerateCave) return origGenerateCave.call(this, caveId);
                };
            });

            // ==========================================
            // FEATURE 2: NATURAL WORLD SPAWNING
            // ==========================================

            applySafePatch(chunkManager, 'generateChunk', (origGenerateChunk) => {
                return function(chunkX, chunkY) {
                    if (origGenerateChunk) origGenerateChunk.call(this, chunkX, chunkY);
                    
                    if (typeof gameState !== 'undefined' && gameState.currentRealm !== 0 && gameState.currentRealm) return;

                    const chunkId = `${chunkX},${chunkY}`;
                    const chunkData = this.loadedChunks[chunkId];
                    
                    const random = (typeof Alea !== 'undefined' && typeof stringToSeed !== 'undefined') 
                        ? Alea(stringToSeed(`micro_spawn_${chunkId}`)) 
                        : Math.random;
                    
                    if (random() < 0.25) { 
                        const rx = Math.floor(random() * 14) + 1;
                        const ry = Math.floor(random() * 14) + 1;
                        const tile = chunkData[ry][rx];
                        
                        const allowedTerrain = ['F', '🌳', '≈', '❄️', '🧊', 'D', 'd', '.', '🧱'];
                        
                        if (allowedTerrain.includes(tile)) {
                            if (tile === 'F' || tile === '🌳') chunkData[ry][rx] = '🌲h'; 
                            else if (tile === '≈') chunkData[ry][rx] = '🕸️b'; 
                            else if (tile === '❄️' || tile === '🧊') chunkData[ry][rx] = '🧊c'; 
                            else if (tile === 'd') chunkData[ry][rx] = '🔥s'; 
                            else if (tile === 'D') chunkData[ry][rx] = '🏝️g'; 
                            else if (tile === '.' || tile === '🧱') chunkData[ry][rx] = '🏰r'; 
                        }
                    }
                };
            });
        }

        // ==========================================
        // FEATURE 3: DYNAMIC WEATHER PHYSICS & GEAR PASSIVES
        // ==========================================

        applySafePatch(window, 'endPlayerTurn', (origEndPlayerTurn) => {
            return function(turnUpdates = {}) {
                
                if (typeof gameState !== 'undefined' && gameState.player) {
                    const p = gameState.player;
                    
                    // --- GEAR PASSIVES ---
                    const armor = p.equipment?.armor;
                    const ring = p.equipment?.accessory;
                    
                    // Gale-Weaver's Cloak: Recover stamina every 5 turns when out of combat
                    if (armor && (armor.templateId === '🧥gw' || armor.name.includes("Gale-Weaver")) && p.stamina < p.maxStamina) {
                        const now = Date.now();
                        const timeSinceCombat = now - (p.lastCombatTime || 0);
                        
                        if (gameState.playerTurnCount % 5 === 0 && timeSinceCombat > 10000) {
                            if (typeof window.modifyVital === 'function') window.modifyVital('stamina', 1);
                            else p.stamina++;
                        }
                    }
                    
                    // Root-Bound Ring: Double the duration of all inflicted roots!
                    if (ring && (ring.templateId === '💍rb' || ring.name.includes("Root-Bound"))) {
                        p._rootMultiplier = 2; // Handled dynamically in the magic engine if passed
                    } else {
                        p._rootMultiplier = 1;
                    }

                    // --- THE AURORA BOREALIS ---
                    const hour = gameState.time.hour;
                    const isNight = hour >= 20 || hour <= 5;
                    let currentTile = '.';
                    if (typeof chunkManager !== 'undefined' && gameState.mapMode === 'overworld') {
                        currentTile = chunkManager.getTile(p.x, p.y);
                    }

                    // Occasional massive atmospheric event
                    if (isNight && gameState.mapMode === 'overworld' && gameState.weather === 'clear' && Math.random() < 0.005) {
                        if (['❄️', '🧊', '🌲', '^'].includes(currentTile)) {
                            logMessage("{cyan:The night sky erupts in ribbons of ethereal green and blue light. The Aurora Borealis...}");
                            
                            // Visual Splendor
                            if (typeof ParticleSystem !== 'undefined') {
                                for(let i=0; i<30; i++) {
                                    const color = Math.random() > 0.5 ? '#86efac' : '#7dd3fc';
                                    ParticleSystem.spawn(p.x + (Math.random() * 20 - 10), p.y + (Math.random() * 20 - 10), color, 'sparkle');
                                }
                            }
                            
                            // Restores Psyche!
                            if (p.psyche < p.maxPsyche) {
                                if (typeof window.modifyVital === 'function') window.modifyVital('psyche', p.maxPsyche);
                                else p.psyche = p.maxPsyche;
                                logMessage("{purple:The cosmic display expands your mind. (Psyche Restored)}");
                                if (typeof triggerStatAnimation !== 'undefined') triggerStatAnimation(document.getElementById('psycheDisplay'), 'stat-pulse-purple');
                            }
                        }
                    }

                    // --- OASIS REGROWS NATURALLY ---
                    // If the player stands inside an Oasis Grotto for a long time, the water organically trickles back!
                    if (gameState.mapMode === 'dungeon' && gameState.currentCaveId && gameState.currentCaveId.includes('oasis')) {
                        if (gameState.playerTurnCount % 50 === 0 && Math.random() < 0.5) {
                            if (typeof chunkManager !== 'undefined' && chunkManager.caveMaps[gameState.currentCaveId]) {
                                const map = chunkManager.caveMaps[gameState.currentCaveId];
                                const cy = Math.floor(map.length / 2);
                                const cx = Math.floor(map[0].length / 2);
                                
                                // Find an empty floor spot near the center pond
                                let placed = false;
                                for (let dy = -1; dy <= 1 && !placed; dy++) {
                                    for (let dx = -1; dx <= 1 && !placed; dx++) {
                                        if (map[cy+dy] && map[cy+dy][cx+dx] === '.') {
                                            map[cy+dy][cx+dx] = '💧o';
                                            placed = true;
                                            logMessage("{cyan:Fresh water bubbles up from the subterranean spring.}");
                                            gameState.mapDirty = true;
                                            if (typeof render === 'function') render();
                                        }
                                    }
                                }
                            }
                        }
                    }
                    
                    // --- BATCHED WEATHER PHYSICS ---
                    if (gameState.mapMode === 'overworld' && gameState.weather !== 'clear' && gameState.playerTurnCount % 3 === 0) {
                        let hasLocalUpdates = false;
                        const weatherBatchPayload = {};
                        const now = Date.now();
                        
                        if (typeof chunkManager !== 'undefined') {
                            for(let dy = -3; dy <= 3; dy++) {
                                for(let dx = -3; dx <= 3; dx++) {
                                    const tx = p.x + dx;
                                    const ty = p.y + dy;
                                    const tile = chunkManager.getTile(tx, ty);
                                    let newTile = null;
                                    let ttlHours = 0;
                                    let particleColor = null;
                                    
                                    // Ice Bridges
                                    if (gameState.weather === 'snow' && (tile === '~' || tile === '≈')) {
                                        if (tx === p.x && ty === p.y && (p.isBoating || p.isSailing)) continue;
                                        newTile = '🧊';
                                        ttlHours = 1;
                                        particleColor = '#e0f2fe';
                                    }
                                    // Spring Showers
                                    else if (gameState.weather === 'rain' && tile === 'F') {
                                        let isTileOccupied = false;
                                        if (gameState.sharedEnemies[`overworld:${tx},${-ty}`]) isTileOccupied = true;
                                        const cx = Math.floor(tx / 16);
                                        const cy = Math.floor(ty / 16);
                                        const chunkId = `${cx},${cy}`;
                                        const lx = (((tx % 16) + 16) % 16);
                                        const ly = (((ty % 16) + 16) % 16);
                                        const tileKey = `${lx},${ly}`;
                                        
                                        if (chunkManager.worldState[chunkId] && chunkManager.worldState[chunkId][tileKey]) isTileOccupied = true;

                                        if (!isTileOccupied && Math.random() < 0.02) {
                                            const roll = Math.random();
                                            if (roll > 0.95) newTile = '🍄l';
                                            else if (roll > 0.70) newTile = '🌺';
                                            else newTile = '🍄';
                                            
                                            ttlHours = 4;
                                            particleColor = newTile === '🌺' ? '#f472b6' : '#d946ef';
                                        }
                                    }
                                    // Deadlands Lightning
                                    else if (gameState.weather === 'storm' && tile === 'd') {
                                        let isTileOccupied = false;
                                        if (gameState.sharedEnemies[`overworld:${tx},${-ty}`]) isTileOccupied = true;
                                        const cx = Math.floor(tx / 16); const cy = Math.floor(ty / 16);
                                        const lx = (((tx % 16) + 16) % 16); const ly = (((ty % 16) + 16) % 16);
                                        if (chunkManager.worldState[`${cx},${cy}`] && chunkManager.worldState[`${cx},${cy}`][`${lx},${ly}`]) isTileOccupied = true;
                                        
                                        if (!isTileOccupied && Math.random() < 0.01) {
                                            newTile = '🔥';
                                            ttlHours = 0.5; 
                                            particleColor = '#facc15';
                                        }
                                    }
                                    
                                    // Apply updates
                                    if (newTile) {
                                        const cx = Math.floor(tx / 16);
                                        const cy = Math.floor(ty / 16);
                                        const lx = (((tx % 16) + 16) % 16);
                                        const ly = (((ty % 16) + 16) % 16);
                                        const chunkId = `${cx},${cy}`;
                                        const tileKey = `${lx},${ly}`;
                                        
                                        if (!chunkManager.worldState[chunkId]) chunkManager.worldState[chunkId] = {};
                                        const tileData = { t: newTile, expires: now + (ttlHours * 3600000) };
                                        chunkManager.worldState[chunkId][tileKey] = tileData;
                                        
                                        let realmPrefix = '';
                                        if (gameState.currentRealm !== 0 && gameState.currentRealm) realmPrefix = `realm_${gameState.currentRealm}/`;
                                        weatherBatchPayload[`worldState/${realmPrefix}${chunkId}/${tileKey}`] = tileData;
                                        hasLocalUpdates = true;
                                        
                                        if (particleColor && typeof ParticleSystem !== 'undefined') {
                                            ParticleSystem.createExplosion(tx, ty, particleColor, 3);
                                        }
                                    }
                                }
                            }
                        }
                        
                        if (hasLocalUpdates) {
                            gameState.mapDirty = true;
                            if (typeof render === 'function') render();
                            if (typeof rtdb !== 'undefined' && Object.keys(weatherBatchPayload).length > 0) {
                                rtdb.ref().update(weatherBatchPayload).catch(e => console.error("Weather Batch Error", e));
                            }
                        }
                    }
                }

                if (origEndPlayerTurn) origEndPlayerTurn.apply(this, arguments);
            };
        });

        // ==========================================
        // 4. MINIMAP INTEGRATION
        // ==========================================
        
        if (typeof window.TILE_COLOR_MAP !== 'undefined') {
            window.TILE_COLOR_MAP['🕸️b'] = [15, 23, 42, 255];     
            window.TILE_COLOR_MAP['🌲h'] = [6, 78, 59, 255];      
            window.TILE_COLOR_MAP['🧊c'] = [186, 230, 253, 255];  
            window.TILE_COLOR_MAP['🔥s'] = [153, 27, 27, 255];    
            window.TILE_COLOR_MAP['🏝️g'] = [34, 197, 94, 255];    
            window.TILE_COLOR_MAP['🏰r'] = [68, 64, 60, 255];     
            window.TILE_COLOR_MAP['🍄l'] = [250, 204, 21, 255];   
        }
        
        logger.log("Exploration Hooks applied securely.");
    }
});

// --- END OF FILE expansion-exploration.js ---
