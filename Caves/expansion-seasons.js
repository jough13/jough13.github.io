// --- START OF FILE expansion-seasons.js ---

window.ExpansionManager.register({
    id: "seasons_of_the_realm",
    name: "Seasons of the Realm (Dynamic Live-Ops)",
    version: "1.5", // Upgraded version!
    
    data: {
        // --- 1. SEASONAL ITEMS ---
        items: {
            '❄️c': { 
                name: 'Winter Core', type: 'trade', tile: '❄️', _rarity: 'rare',
                description: "A perpetually freezing crystal. Drops from Winter beasts.", value: 150 
            },
            '🌸s': { 
                name: 'Spring Blossom', type: 'consumable', tile: '🌸', _rarity: 'rare',
                description: "Smells of new life. {green:Fully Restores Health & Cures Poison.}", 
                effect: (state) => {
                    if (typeof window.modifyVital === 'function') window.modifyVital('health', state.player.maxHealth);
                    else state.player.health = state.player.maxHealth;
                    
                    state.player.poisonTurns = 0;
                    logMessage("{green:The Spring Blossom revitalizes your body completely!}");
                    
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playHeal();
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(state.player.x, state.player.y, '#4ade80', 20);
                    return true;
                }
            },
            '☀️e': { 
                name: 'Summer Ember', type: 'trade', tile: '☀️', _rarity: 'rare',
                description: "A chunk of raw heat. Drops from Summer beasts.", value: 150 
            },
            '🍁a': { 
                name: 'Autumn Harvest', type: 'consumable', tile: '🍁', _rarity: 'rare',
                description: "A perfect bountiful crop. {yellow:Fully Restores Hunger & Stamina.}", 
                effect: (state) => {
                    if (typeof window.modifyVital === 'function') {
                        window.modifyVital('hunger', state.player.maxHunger);
                        window.modifyVital('stamina', state.player.maxStamina);
                    } else {
                        state.player.hunger = state.player.maxHunger;
                        state.player.stamina = state.player.maxStamina;
                    }
                    
                    logMessage("{yellow:The Autumn Harvest fills your belly and restores your energy!}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playConsume();
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(state.player.x, state.player.y, '#facc15', 20);
                    return true;
                }
            },
            // NEW SEASONAL WEAPONS & ARTIFACTS
            '⚔️sun': {
                name: 'Sun-Forged Blade', type: 'weapon', tags: ['blade', 'fire'], tile: '⚔️',
                damage: 8, slot: 'weapon', statBonuses: { strength: 2 }, inflicts: 'burn', inflictChance: 0.3,
                description: "{red:+8 Dmg}, {green:+2 Str}. Radiates the intense heat of the Summer sun.", _rarity: 'epic'
            },
            '🪓gla': {
                name: 'Glacial Axe', type: 'weapon', tags: ['axe', 'frost'], tile: '🪓',
                damage: 9, isTwoHanded: true, slot: 'weapon', statBonuses: { constitution: 2 }, inflicts: 'frostbite', inflictChance: 0.3,
                description: "{red:+9 Dmg}, {green:+2 Con}. A heavy blade of never-melting ice. (Two-Handed)", _rarity: 'epic'
            },
            '🥾sp': {
                name: 'Springstep Boots', type: 'armor', tile: '👢', defense: 2, slot: 'armor',
                statBonuses: { dexterity: 4, endurance: 2 }, _rarity: 'epic',
                description: "{blue:+2 Def}, {green:+4 Dex, +2 End}. Incredibly light. {green:Passive: Grants immunity to Root and vines.}"
            },
            '🧥au': {
                name: 'Autumnal Cloak', type: 'armor', tile: '🧥', defense: 3, slot: 'armor',
                statBonuses: { endurance: 5, constitution: 2 }, _rarity: 'epic',
                description: "{blue:+3 Def}, {green:+5 End, +2 Con}. Woven from falling leaves. {gold:Passive: Rapidly restores health when resting.}"
            },
            '💍s': {
                name: 'Amulet of Seasons', type: 'accessory', tile: '💍', defense: 2, slot: 'accessory',
                statBonuses: { luck: 5 }, _rarity: 'legendary', excludeFromLoot: true,
                description: "{blue:+2 Def}, {gold:+5 Luck}. Its gemstone changes color with the turning of the world, granting powerful passive immunities matching the current season."
            }
        },

        // --- 2. SEASONAL BOSSES / ENEMIES ---
        enemies: {
            '⛄': {
                name: 'Frost Colossus', tags: ['elemental', 'frost', 'giant'], mountable: false,
                maxHealth: 80, attack: 12, defense: 4, xp: 200,
                color: '#7dd3fc', loot: '❄️c', isElite: true,
                inflicts: 'frostbite', inflictChance: 0.4,
                flavor: "A towering mass of ice and packed snow. It brings the blizzard with it."
            },
            '🌞': {
                name: 'Solar Flare', tags: ['elemental', 'fire', 'flying'], mountable: false,
                maxHealth: 60, attack: 15, defense: 1, xp: 200,
                color: '#facc15', loot: '☀️e', isElite: true,
                inflicts: 'burn', inflictChance: 0.5,
                flavor: "A blinding sphere of superheated plasma."
            },
            '🌸w': {
                name: 'Verdant Warden', tags: ['elemental', 'wood', 'magic'], mountable: false,
                maxHealth: 70, attack: 8, defense: 3, xp: 180,
                color: '#4ade80', loot: '🌸s', isElite: true,
                inflicts: 'root', inflictChance: 0.4,
                flavor: "A towering protector woven from blooming spring flora."
            },
            '🎃s': {
                name: 'Harvester Spirit', tags: ['undead', 'ethereal'], type: 'spirit', mountable: false,
                maxHealth: 50, attack: 14, defense: 0, xp: 180,
                color: '#f97316', loot: '🍁a', isElite: true,
                flavor: "A restless ghost that haunts the dying autumn fields."
            }
        },
        
        // --- 3. SEASONAL SHOPS ---
        shops: {
            trader: [
                { name: 'Spring Blossom', price: 500, stock: 1 },
                { name: 'Autumn Harvest', price: 500, stock: 1 }
            ],
            black_market: [
                { name: 'Springstep Boots', price: 1200, stock: 1 },
                { name: 'Autumnal Cloak', price: 1200, stock: 1 }
            ],
            ascendant: [
                { name: 'Amulet of Seasons', price: 5000, stock: 1 }
            ]
        },

        // --- 4. SEASONAL RECIPES ---
        craftingRecipes: {
            "Sun-Forged Blade": { materials: { "Summer Ember": 1, "Iron Sword": 1, "Arcane Dust": 5 }, xp: 150, level: 5 },
            "Glacial Axe": { materials: { "Winter Core": 1, "Greataxe": 1, "Arcane Dust": 5 }, xp: 150, level: 5 }
        }
    },

    init: function() {
        const logger = window.ExpansionManager.getLogger("Seasons");
        
        // ==========================================
        // 1. THE SEASONAL CLOCK ENGINE
        // ==========================================

        window.OVERRIDE_SEASON = null; // Use /season [name] in chat to override for testing!

        window.getCurrentSeason = function() {
            if (window.OVERRIDE_SEASON) return window.OVERRIDE_SEASON;
            
            const month = new Date().getMonth(); // 0 = Jan, 11 = Dec
            
            // Northern Hemisphere Seasons (Standard RPG Trope)
            if (month === 11 || month === 0 || month === 1) return 'Winter'; // Dec, Jan, Feb
            if (month >= 2 && month <= 4) return 'Spring'; // Mar, Apr, May
            if (month >= 5 && month <= 7) return 'Summer'; // Jun, Jul, Aug
            return 'Autumn'; // Sep, Oct, Nov
        };

        // ==========================================
        // 2. SAFE UI INJECTION (Time Panel & Chat)
        // ==========================================

        const applySafePatch = (target, method, factory) => {
            if (typeof window.ExpansionManager.patchFunction === 'function') {
                window.ExpansionManager.patchFunction(target, method, factory);
            } else {
                // Fallback for older engine versions
                const orig = target[method];
                target[method] = factory(orig ? orig.bind(target) : null);
            }
        };

        applySafePatch(window, 'renderTime', (origRenderTime) => {
            return function() {
                if (origRenderTime) origRenderTime.apply(this, arguments);
                
                const timeDisplay = document.getElementById('timeDisplay');
                if (timeDisplay) {
                    const season = window.getCurrentSeason();
                    let seasonColor = '#9ca3af';
                    let icon = '🍂';
                    
                    if (season === 'Winter') { seasonColor = '#7dd3fc'; icon = '❄️'; }
                    else if (season === 'Spring') { seasonColor = '#4ade80'; icon = '🌸'; }
                    else if (season === 'Summer') { seasonColor = '#facc15'; icon = '☀️'; }
                    else if (season === 'Autumn') { seasonColor = '#f97316'; icon = '🍁'; }

                    // Appends cleanly
                    timeDisplay.innerHTML += ` <span style="color: ${seasonColor}; font-weight: bold;" class="drop-shadow-sm ml-2 border-l border-gray-600 pl-2" title="${season} Season">${icon} ${season}</span>`;
                }
            };
        });

        applySafePatch(window, 'handleChatCommand', (originalHandleChat) => {
            return function(message) {
                const raw = message.substring(1); 
                const parts = raw.split(' ');
                const command = parts[0].toLowerCase();
                
                if (command === 'season') {
                    // Admin Guard
                    const ADMIN_EMAILS = ["your.email@gmail.com", "admin@cavesandcastles.com"];
                    if (!auth.currentUser || !ADMIN_EMAILS.includes(auth.currentUser.email)) {
                        logMessage("{red:Unauthorized. The Time Weavers ignore you.}");
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                        return; // 🚨 BUG FIX: Return early to prevent fallthrough
                    }

                    const requested = parts[1] ? parts[1].toLowerCase() : null;
                    if (requested === 'winter') window.OVERRIDE_SEASON = 'Winter';
                    else if (requested === 'spring') window.OVERRIDE_SEASON = 'Spring';
                    else if (requested === 'summer') window.OVERRIDE_SEASON = 'Summer';
                    else if (requested === 'autumn') window.OVERRIDE_SEASON = 'Autumn';
                    else if (requested === 'clear') window.OVERRIDE_SEASON = null;
                    else {
                        logMessage("{gray:Usage: /season [winter|spring|summer|autumn|clear]}");
                        return; // 🚨 BUG FIX: Return early
                    }
                    
                    logMessage(`{purple:The Time Weavers violently shift the timeline. It is now ${window.getCurrentSeason()}.}`);
                    
                    // Massive Temporal Shift Effects
                    if (typeof AudioSystem !== 'undefined' && typeof AudioSystem.playTimelineShift === 'function') {
                        AudioSystem.playTimelineShift();
                    }
                    if (typeof gameState !== 'undefined') {
                        gameState.screenShake = 30;
                        gameState.screenFlash = { color: '#a855f7', alpha: 0.6, decay: 0.02 };
                    }
                    if (typeof ParticleSystem !== 'undefined') {
                        ParticleSystem.createExplosion(gameState.player.x, gameState.player.y, '#a855f7', 40);
                    }

                    // Force complete map purge so chunks regenerate with the new season
                    if (typeof chunkManager !== 'undefined') {
                        chunkManager.loadedChunks = {};
                        chunkManager.worldState = {};
                        gameState.mapDirty = true;
                        if (typeof render === 'function') render();
                    }
                    if (typeof renderTime === 'function') renderTime();
                    
                    return; // 🚨 BUG FIX: Ensure we do NOT pass this command to the original handler!
                }
                
                if (originalHandleChat) originalHandleChat.apply(this, arguments);
            };
        });

        // ==========================================
        // 3. TERRAIN MUTATIONS (V8 Optimized)
        // ==========================================

        if (typeof chunkManager !== 'undefined') {
            applySafePatch(chunkManager, 'generateChunk', (origGenerateChunk) => {
                return function(chunkX, chunkY) {
                    if (origGenerateChunk) origGenerateChunk.call(this, chunkX, chunkY);
                    
                    // Only mutate the Prime Realm
                    if (typeof gameState !== 'undefined' && gameState.currentRealm !== 0 && gameState.currentRealm) return;

                    const chunkId = `${chunkX},${chunkY}`;
                    const chunkData = this.loadedChunks[chunkId];
                    const season = window.getCurrentSeason();
                    
                    // Deterministic PRNG
                    const random = typeof Alea !== 'undefined' ? Alea(typeof stringToSeed !== 'undefined' ? stringToSeed(`season_${season}_${chunkId}`) : 1) : Math.random;
                    
                    // 🚀 PERFORMANCE WIN: Evaluate Season once outside the 256-tile loop!
                    if (season === 'Winter') {
                        for (let y = 0; y < 16; y++) {
                            for (let x = 0; x < 16; x++) {
                                const tile = chunkData[y][x];
                                if (tile === '≈') chunkData[y][x] = '🧊'; 
                                else if (tile === '.' && random() < 0.3) chunkData[y][x] = '❄️';
                                else if (tile === 'F' && random() < 0.3) chunkData[y][x] = '🌲'; // Aesthetic Tundra Pine
                            }
                        }
                    } 
                    else if (season === 'Spring') {
                        for (let y = 0; y < 16; y++) {
                            for (let x = 0; x < 16; x++) {
                                const tile = chunkData[y][x];
                                if (tile === '.' && random() < 0.05) chunkData[y][x] = '🌺';
                            }
                        }
                    } 
                    else if (season === 'Summer') {
                        for (let y = 0; y < 16; y++) {
                            for (let x = 0; x < 16; x++) {
                                const tile = chunkData[y][x];
                                if (tile === '≈' && random() < 0.3) chunkData[y][x] = 'd';
                                if (tile === '.' && random() < 0.05) chunkData[y][x] = 'D'; 
                            }
                        }
                    } 
                    else if (season === 'Autumn') {
                        for (let y = 0; y < 16; y++) {
                            for (let x = 0; x < 16; x++) {
                                const tile = chunkData[y][x];
                                // Dying foliage
                                if (tile === 'F' && random() < 0.2) chunkData[y][x] = 'd'; 
                                
                                // Clustered Mushrooms: Common in forests/swamps, incredibly rare on open plains
                                if (tile === 'F' && random() < 0.06) chunkData[y][x] = '🍄';
                                else if (tile === '≈' && random() < 0.08) chunkData[y][x] = '🍄';
                                else if (tile === '.' && random() < 0.002) chunkData[y][x] = '🍄';
                            }
                        }
                    }
                };
            });
        }

        // ==========================================
        // 4. WEATHER SKEWING
        // ==========================================

        applySafePatch(window, 'updateWeather', (origUpdateWeather) => {
            return function() {
                // Call the original weather machine to generate the forecast first
                if (origUpdateWeather) origUpdateWeather.apply(this, arguments);
                
                const season = window.getCurrentSeason();
                const isForecastTick = (gameState.playerTurnCount % 20 === 0);
                
                // Override the local forecast on the 20-turn forecast cycle (instead of every 1.2s auto-tick!)
                if (gameState.mapMode === 'overworld' && gameState.player.weatherState === 'calm') {
                    if (season === 'Winter') {
                        // Rain becomes Snow. Clear has a periodic chance to become Snow on forecast updates.
                        if (gameState.currentForecast === 'rain') gameState.currentForecast = 'snow';
                        else if (isForecastTick && gameState.currentForecast === 'clear' && Math.random() < 0.25) gameState.currentForecast = 'snow';
                    } 
                    else if (season === 'Spring') {
                        // Snow becomes Rain. Clear has a periodic chance to become Rain on forecast updates.
                        if (gameState.currentForecast === 'snow') gameState.currentForecast = 'rain';
                        else if (isForecastTick && gameState.currentForecast === 'clear' && Math.random() < 0.30) gameState.currentForecast = 'rain';
                    }
                    else if (season === 'Summer') {
                        // Summer is almost always clear. Snow is impossible.
                        if (gameState.currentForecast === 'snow') gameState.currentForecast = 'clear';
                        else if (isForecastTick && gameState.currentForecast !== 'clear' && Math.random() < 0.60) gameState.currentForecast = 'clear';
                    }
                    else if (season === 'Autumn') {
                        // High winds and storms
                        if (isForecastTick && gameState.currentForecast === 'clear' && Math.random() < 0.20) gameState.currentForecast = 'storm';
                    }
                }
            };
        });

        // ==========================================
        // 5. SEASONAL SURVIVAL MECHANICS
        // ==========================================

        applySafePatch(window, 'endPlayerTurn', (origEndPlayerTurn) => {
            return function(updates = {}) {
                
                const p = gameState.player;
                const season = window.getCurrentSeason();

                // 🌟 LORE WIN: Amulet of Seasons & Seasonal Gear Passives
                const armor = p.equipment && p.equipment.armor;
                const amulet = p.equipment && p.equipment.accessory;
                
                // 🚨 BUG FIX & ROBUSTNESS: Strict template checking prevents name-prefix bugs
                const hasSeasonsAmulet = amulet && (amulet.name === 'Amulet of Seasons' || amulet.templateId === '💍s');
                const hasSpringBoots = armor && (armor.name.includes('Springstep') || armor.templateId === '🥾sp');
                const hasAutumnCloak = armor && (armor.name.includes('Autumnal') || armor.templateId === '🧥au');

                if (hasSeasonsAmulet) {
                    if (season === 'Winter') {
                        if (p.frostbiteTurns > 0) {
                            p.frostbiteTurns = 0;
                            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(p.x, p.y, "RESISTED", "#7dd3fc");
                        }
                    } else if (season === 'Summer') {
                        p.fireResistTurns = Math.max(p.fireResistTurns || 0, 2);
                    } else if (season === 'Spring') {
                        if (p.poisonTurns > 0) {
                            p.poisonTurns = 0;
                            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(p.x, p.y, "PURGED", "#4ade80");
                        }
                    } else if (season === 'Autumn') {
                        // Constant, slow passive regeneration of food and water!
                        if (gameState.playerTurnCount % 5 === 0) {
                            p.hunger = Math.min(p.maxHunger, p.hunger + 1);
                            p.thirst = Math.min(p.maxThirst, p.thirst + 1);
                        }
                    }
                }

                // Springstep Boots Root Immunity
                if (hasSpringBoots && p.rootTurns > 0) {
                    p.rootTurns = 0;
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(p.x, p.y, "FREE", "#4ade80");
                }

                // Only tick these overworld effects on active player turns (once every 15 turns, never during AFK auto-ticks)
                if (!updates.isAutoTick && gameState.playerTurnCount % 15 === 0 && gameState.mapMode === 'overworld') {
                    
                    if (season === 'Summer' && !hasSeasonsAmulet) {
                        // Intense Heat: Extra thirst drain
                        if (typeof window.modifyVital === 'function') window.modifyVital('thirst', -1);
                        else p.thirst = Math.max(0, p.thirst - 1);
                        
                        if (typeof triggerStatFlash === 'function') triggerStatFlash(document.getElementById('thirstDisplay'), false);
                    } 
                    else if (season === 'Winter' && !hasSeasonsAmulet) {
                        // Biting Cold: Drains stamina unless you have fire resistance or a torch!
                        const hasTorch = p.inventory.some(i => i && (i.name === 'Torch' || i.name === 'Ever-Burning Candle'));
                        if (p.fireResistTurns <= 0 && !hasTorch) {
                            if (typeof window.modifyVital === 'function') window.modifyVital('stamina', -1);
                            else p.stamina = Math.max(0, p.stamina - 1);
                            
                            if (typeof triggerStatFlash === 'function') triggerStatFlash(document.getElementById('staminaDisplay'), false);
                        }
                    } 
                    else if (season === 'Spring') {
                        // Rebirth: Passive health regeneration
                        if (p.health < p.maxHealth && p.hunger > 0 && p.thirst > 0) {
                            if (typeof window.modifyVital === 'function') window.modifyVital('health', 1);
                            else p.health = Math.min(p.maxHealth, p.health + 1);
                            
                            if (typeof triggerStatFlash === 'function') triggerStatFlash(document.getElementById('healthDisplay'), true);
                        }
                    } 
                    else if (season === 'Autumn') {
                        // The Great Harvest: Passive hunger regeneration
                        if (p.hunger < p.maxHunger) {
                            if (typeof window.modifyVital === 'function') window.modifyVital('hunger', 1);
                            else p.hunger = Math.min(p.maxHunger, p.hunger + 1);
                            
                            if (typeof triggerStatFlash === 'function') triggerStatFlash(document.getElementById('hungerDisplay'), true);
                        }
                    }
                }
                
                // 🌟 LORE WIN: Ambient Particle System (Leaves & Petals)
                if (gameState.mapMode === 'overworld' && typeof ParticleSystem !== 'undefined' && Math.random() < 0.1) {
                    const currentTile = chunkManager && chunkManager.getTile(p.x, p.y);
                    if (currentTile === 'F' || currentTile === '.') {
                        const px = p.x + (Math.random() * 16 - 8);
                        const py = p.y + (Math.random() * 16 - 8);
                        
                        if (season === 'Autumn') {
                            ParticleSystem.spawn(px, py, '#f97316', 'smoke', '', 2); // Orange leaf
                            const leaf = ParticleSystem.activeParticles[ParticleSystem.activeParticles.length - 1];
                            if (leaf) { leaf.vy = 0.02; leaf.vx = 0.05; leaf.gravity = 0; leaf.lifeFade = 0.01; }
                        } else if (season === 'Spring') {
                            ParticleSystem.spawn(px, py, '#f472b6', 'sparkle', '', 2); // Pink petal
                            const petal = ParticleSystem.activeParticles[ParticleSystem.activeParticles.length - 1];
                            if (petal) { petal.vy = 0.01; petal.vx = 0.03; petal.gravity = 0; petal.lifeFade = 0.01; }
                        }
                    }
                }
                
                // Use .apply to safely pass all original arguments forward!
                if (origEndPlayerTurn) origEndPlayerTurn.apply(this, arguments);
            };
        });

        // ==========================================
        // 6. ENEMY MIGRATIONS
        // ==========================================

        if (typeof chunkManager !== 'undefined') {
            applySafePatch(chunkManager, 'getEnemySpawn', (origGetEnemySpawn) => {
                return function(biome, distSq, random) {
                    const season = window.getCurrentSeason();
                    
                    // 15% chance to intercept the spawn table and inject a seasonal enemy!
                    if (Math.random() < 0.15) {
                        if (season === 'Winter' && (biome === '.' || biome === 'F')) return '⛄'; 
                        if (season === 'Spring' && biome === 'F') return '🌸w'; // Verdant Warden
                        if (season === 'Summer' && (biome === 'D' || biome === 'd')) return '🌞'; 
                        if (season === 'Autumn' && (biome === 'F' || biome === 'd')) return '🎃s'; // Harvester Spirit
                    }
                    
                    if (origGetEnemySpawn) return origGetEnemySpawn.apply(this, arguments);
                    return null;
                };
            });
        }

        // ==========================================
        // 7. HOMESTEAD HARVEST BONUSES
        // ==========================================

        applySafePatch(window, 'harvestPlot', (origHarvestPlot) => {
            return function(plotIndex) {
                const p = gameState.player;
                
                // 1. Capture the plot state BEFORE the original function runs and potentially wipes it
                const plotBefore = p.gardenPlots ? p.gardenPlots[plotIndex] : null;
                
                let seedData = null;
                let isFullyGrown = false;
                
                if (plotBefore) {
                    const turnsPassed = gameState.playerTurnCount - plotBefore.plantedAt;
                    seedData = typeof window.FARMING_DATA !== 'undefined' ? window.FARMING_DATA.seeds[plotBefore.seedName] : null;
                    
                    if (seedData && (turnsPassed / seedData.turnsToGrow) * 100 >= 100) {
                        isFullyGrown = true;
                    }
                }
                
                // 2. Call original logic to handle standard harvesting, XP, and inventory capacity checks
                if (origHarvestPlot) origHarvestPlot.apply(this, arguments);
                
                const plotAfter = p.gardenPlots ? p.gardenPlots[plotIndex] : null;
                
                // Infinite Harvest Prevention
                // We only grant the bonus if the original function actually SUCCEEDED and cleared the plot!
                if (plotBefore && plotAfter === null && isFullyGrown && seedData) {
                    const season = window.getCurrentSeason();
                    
                    // In Autumn, crops yield an extra clone of themselves!
                    if (season === 'Autumn') {
                        let templateId = null;
                        if (typeof getFarmItemKey === 'function') {
                            templateId = getFarmItemKey(seedData.yields);
                        } else if (typeof window.ITEM_DATA !== 'undefined') {
                            templateId = Object.keys(window.ITEM_DATA).find(k => window.ITEM_DATA[k].name === seedData.yields);
                        }
                        
                        const template = typeof window.ITEM_DATA !== 'undefined' ? window.ITEM_DATA[templateId] : null;
                        const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(p) : 9;
                        
                        // Safe Stack Checks
                        const existingStack = p.inventory.find(i => i && i.name === seedData.yields && !i.isEquipped);
                        const isStackable = typeof window.isStackableItem === 'function' ? window.isStackableItem(template ? template.type : 'ingredient') : true;

                        if (existingStack && isStackable) {
                            existingStack.quantity += 1;
                            logMessage(`{orange:Autumn Harvest Bonus! (+1 ${seedData.yields})}`);
                            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(p.x, p.y, "BONUS", "#f97316");
                            if (typeof AudioSystem !== 'undefined') AudioSystem.playLootRare();

                            if (typeof triggerDebouncedSave === 'function') {
                                triggerDebouncedSave({ inventory: typeof getSanitizedInventory === 'function' ? getSanitizedInventory() : p.inventory });
                            }
                        } 
                        else if (templateId && template && p.inventory.length < invCap) {
                            let bonusItem = typeof window.cloneItemSafely === 'function' ? window.cloneItemSafely(template) : JSON.parse(JSON.stringify(template));
                            bonusItem.templateId = templateId;
                            bonusItem.quantity = 1;
                            bonusItem.isEquipped = false;
                            
                            // Essential rebinds
                            bonusItem.effect = template.effect || null;
                            bonusItem.onHit = template.onHit || null;
                            
                            p.inventory.push(bonusItem);
                            
                            logMessage(`{orange:Autumn Harvest Bonus! (+1 ${seedData.yields})}`);
                            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(p.x, p.y, "BONUS", "#f97316");
                            if (typeof AudioSystem !== 'undefined') AudioSystem.playLootRare();

                            if (typeof triggerDebouncedSave === 'function') {
                                triggerDebouncedSave({ inventory: typeof getSanitizedInventory === 'function' ? getSanitizedInventory() : p.inventory });
                            }
                        } 
                        else {
                            // 🚨 BUG FIX & QoL WIN: Drop on floor instead of permanent deletion!
                            logMessage(`{red:Autumn Bonus lost... Your inventory is completely full! The crop falls to the ground.}`);
                            if (typeof window.EventManager !== 'undefined' && typeof window.EventManager.safeDropItem === 'function') {
                                window.EventManager.safeDropItem(gameState, p.x, p.y, template ? template.tile : '🌿');
                            }
                        }
                    }
                }
            };
        });
        
        logger.log("Seasonal Hooks applied securely.");
    }
});

// --- END OF FILE expansion-seasons.js ---
