// --- START OF FILE world.js ---

// Cache room templates globally to prevent expensive object parsing during cave generation
window.CACHED_ROOM_TEMPLATES = null;

// 🚀 PERFORMANCE WIN: Global frozen Set for O(1) terrain smoothing lookups
// Prevents array reallocation 256 times per chunk generation!
const _NATURAL_TERRAIN = Object.freeze(new Set(['.', 'F', 'd', 'D', '^', '~', '≈', '🌋', '🍄', '💎c', '🕸', '▤']));

// ==========================================
// UNDERWORLD GENERATION (Z-AXIS)
// ==========================================

function getUnderworldTerrain(worldX, worldY) {
    // Offset noise so the underground doesn't match the surface exactly
    const elev = typeof elevationNoise !== 'undefined' ? elevationNoise.noise(worldX / 40 + 1000, worldY / 40 + 1000) : 0.5; 
    const moist = typeof moistureNoise !== 'undefined' ? moistureNoise.noise(worldX / 50 + 2000, worldY / 50 + 2000) : 0.5;

    // "Ridge Noise" creates continuous, winding cave tunnels
    const ridge = Math.abs(elev - 0.5);

    if (ridge < 0.08) return '▓'; // Thick Cave Walls

    // Extreme elevations become Magma Lakes
    if (elev < 0.15) return '🌋'; 
    
    // Expanded Underworld Biomes & Ecosystems
    if (elev > 0.85) return '🕸'; // Deep Spider Nests
    if (ridge > 0.45 && moist > 0.4 && moist < 0.6) return '🏛️'; // Sunken Abyssal Ruins
    
    // 🌟 LORE WIN: New Underworld Micro-Biomes!
    if (moist > 0.85 && ridge < 0.2) return '≈'; // Fetid underground swamps
    if (elev > 0.80 && moist < 0.15) return '🦴d'; // Fossilized titan bone-fields

    // Magma Rivers and Underground Lakes
    const liquidNoise = Math.abs(moist - 0.5);
    if (liquidNoise < 0.03) {
        if (elev < 0.4) return '🔥'; // Magma vents/rivers
        if (elev > 0.6) return '~'; // Icy underground rivers
    }

    // Open Cavern Floor
    if (moist > 0.75) return '🍄'; // Fungal Forest
    if (moist < 0.25 && ridge > 0.3) return '💎c'; // Crystal Clusters

    return '.'; // Standard cavern floor
}

function getSkyTerrain(worldX, worldY) {
    const cloudNoise = typeof elevationNoise !== 'undefined' ? elevationNoise.noise(worldX / 30 + 5000, worldY / 30 + 5000) : 0;
    const structureNoise = typeof moistureNoise !== 'undefined' ? moistureNoise.noise(worldX / 20 + 6000, worldY / 20 + 6000) : 0;
    const magicNoise = typeof elevationNoise !== 'undefined' ? elevationNoise.noise(worldX / 10 + 7000, worldY / 10 + 7000) : 0;

    // If noise is high, it's a solid cloud. Otherwise, empty sky (' ')
    if (cloudNoise > 0.65) {
        // CONTENT WIN: Populated Sky Realm
        if (structureNoise > 0.85) return '🏛️'; // Marble ruins in the clouds
        if (structureNoise > 0.80) return '⛲'; // Sky Fountain
        if (magicNoise > 0.90) return '✨'; // Star Fragment
        if (magicNoise < 0.10) return '⛅'; // Storm Cloud
        return '☁️'; // Walkable Cloud
    }
    return ' '; // Deadly empty sky
}

const chunkManager = {
    CHUNK_SIZE: 16,
    loadedChunks: {},
    worldState: {},
    caveMaps: {},
    caveThemes: {},
    castleMaps: {},
    caveEnemies: {},
    _maxTierCache: {}, // PERFORMANCE WIN: Cache for O(1) enemy tier lookups
    _cachedCommonFeatures: null, // PERFORMANCE WIN: Pre-filtered array of generic spawns
    
    // 🚨 V8 PERFORMANCE & ROBUSTNESS WIN: Centralized Instancing Factory
    // Enforces strict typing (Number/Boolean) to guarantee that typo'd Expansion JSONs 
    // don't corrupt the database or cause NaN string-concatenation combat bugs!
    _createInstancedEnemy(id, x, y, tile, scaledStats, template, overrideSpellDmg = null) {
        return {
            id: String(id),
            x: Number(x),
            y: Number(y),
            tile: tile,
            name: scaledStats.name || "Unknown",
            isElite: Boolean(scaledStats.isElite),
            color: scaledStats.color || template.color || null,
            health: Number(scaledStats.maxHealth) || 10,
            maxHealth: Number(scaledStats.maxHealth) || 10,
            attack: Number(scaledStats.attack) || 1,
            defense: Number(template.defense) || 0,
            xp: Number(scaledStats.xp) || 0,
            loot: template.loot || '$',
            caster: Boolean(template.caster),
            castRange: Number(template.castRange) || 0,
            spellDamage: overrideSpellDmg !== null ? Number(overrideSpellDmg) : (Number(template.spellDamage) || 0),
            isRanged: Boolean(template.isRanged),
            range: Number(template.range) || 0,
            inflicts: template.inflicts || null,
            inflictChance: Number(template.inflictChance) || 0,
            teleporter: Boolean(template.teleporter),
            mountable: Boolean(template.mountable),
            isBoss: Boolean(template.isBoss),
            excludeFromLoot: Boolean(template.excludeFromLoot),
            tags: Array.isArray(template.tags) ? [...template.tags] : [],
            madnessTurns: 0,
            frostbiteTurns: 0,
            poisonTurns: 0,
            rootTurns: 0
        };
    },
    
    generateCave(caveId) {
        if (this.caveMaps[caveId]) return this.caveMaps[caveId];

        // --- 1. Setup Variables (Dynamic Scaling & Z-Axis) ---
        let chosenThemeKey;
        
        // Bulletproof Coordinate & Floor Depth Extraction
        const parts = caveId.split('_');
        let floorZ = 1;
        let cX = 0, cY = 0;
        
        const lastPart = parts[parts.length - 1];
        const secondToLast = parts[parts.length - 2];
        const thirdToLast = parts[parts.length - 3];
        
        if (!isNaN(parseInt(thirdToLast)) && !isNaN(parseInt(secondToLast)) && !isNaN(parseInt(lastPart))) {
            // It has X, Y, Z (e.g. cave_10_20_2)
            cX = parseInt(thirdToLast);
            cY = parseInt(secondToLast);
            floorZ = parseInt(lastPart);
        } else if (!isNaN(parseInt(secondToLast)) && !isNaN(parseInt(lastPart))) {
            // It has X, Y (e.g. sunken_whirlpool_10_20)
            cX = parseInt(secondToLast);
            cY = parseInt(lastPart);
            floorZ = 1;
        }

        // PERFORMANCE: Use Squared Distance to avoid Math.sqrt() costs
        const distSq = (cX * cX) + (cY * cY);
        const SAFE_ZONE_SQ = 150 * 150; // 22500

        // JUICE & LORE WIN: Randomize cave aspect ratio so they aren't perfect squares!
        // Caves will now be organic rectangles (e.g. long vertical shafts or wide horizontal caverns)
        const randomSize = typeof Alea !== 'undefined' ? Alea(stringToSeed(caveId + ':size')) : Math.random;
        
        // Base size scales slightly with depth, making deep caves more sprawling
        const depthBonus = Math.min(30, floorZ * 5); 
        let CAVE_WIDTH = 80 + depthBonus + Math.floor(randomSize() * 60);
        let CAVE_HEIGHT = 80 + depthBonus + Math.floor(randomSize() * 60);
        
        // Deeper floors = More enemies
        let enemyCount = 30 + (floorZ * 10); 

        // Safe Zone Density Nerf (Fewer enemies near spawn)
        if (distSq < SAFE_ZONE_SQ && floorZ === 1) { 
            enemyCount = 10; 
            CAVE_WIDTH = 70; 
            CAVE_HEIGHT = 70; // Keep newbie caves small
        }

        // --- THEME SELECTION LOGIC ---
        if (caveId === 'cave_landmark' || floorZ >= 5) {
            chosenThemeKey = 'ABYSS'; // Floor 5+ is always the Abyss
            CAVE_WIDTH = 150;  // Huge map
            CAVE_HEIGHT = 150; // Huge map
            enemyCount = 80;   // Triple the enemies
        } else if (caveId.startsWith('volcano_')) {
            chosenThemeKey = 'FIRE'; // Force Fire Theme
            enemyCount = Math.max(enemyCount, 40); // Volcanoes are highly populated!
        } else if (caveId.startsWith('void_')) {
            chosenThemeKey = 'VOID'; // Force Void Theme
            enemyCount = Math.max(enemyCount, 25);   
        } else if (caveId.startsWith('sunken_')) {
            chosenThemeKey = 'SUNKEN'; 
            enemyCount = Math.max(enemyCount, 25);   
        } else if (caveId.startsWith('mine_')) {
            chosenThemeKey = 'DWARVEN_MINE'; 
            enemyCount = Math.max(enemyCount, 30);
        } else if (caveId.startsWith('arena_')) {
            chosenThemeKey = 'ARENA';
            CAVE_WIDTH = 15;
            CAVE_HEIGHT = 15;
            enemyCount = 0; // No random spawns!
        } else {
            // Normal procedural cave
            const randomTheme = typeof Alea !== 'undefined' ? Alea(stringToSeed(caveId + ':theme')) : Math.random;
            // Exclude ARENA so it doesn't get picked for normal caves!
            const themeKeys = Object.keys(typeof CAVE_THEMES !== 'undefined' ? CAVE_THEMES : {}).filter(k => k !== 'ABYSS' && k !== 'VOID' && k !== 'ARENA');
            chosenThemeKey = themeKeys.length > 0 ? themeKeys[Math.floor(randomTheme() * themeKeys.length)] : 'ROCK';
        }

        const theme = (typeof CAVE_THEMES !== 'undefined' && CAVE_THEMES[chosenThemeKey]) ? CAVE_THEMES[chosenThemeKey] : { wall: '▓', floor: '.' };
        this.caveThemes[caveId] = chosenThemeKey; // Remember the theme

        // 2. Generate the map layout
        const map = Array.from({ length: CAVE_HEIGHT }, () => Array(CAVE_WIDTH).fill(theme.wall));
        const random = typeof Alea !== 'undefined' ? Alea(stringToSeed(caveId)) : Math.random;
        const startPos = { x: Math.floor(CAVE_WIDTH / 2), y: Math.floor(CAVE_HEIGHT / 2) };

        // --- ARENA CUSTOM LAYOUT OVERRIDE ---
        if (chosenThemeKey === 'ARENA') {
            // Hollow out a 13x13 square inside the 15x15 map
            for(let ry = 1; ry < CAVE_HEIGHT - 1; ry++) {
                for(let rx = 1; rx < CAVE_WIDTH - 1; rx++) {
                    map[ry][rx] = theme.floor;
                }
            }
            map[7][7] = '🚩'; // Center Banner
            map[13][7] = '<'; // Exit Stairs at the bottom
            startPos.x = 7; 
            startPos.y = 12; // Spawn player in front of exit
            
            // Reset player wave counter upon entering a fresh instance
            if (typeof gameState !== 'undefined' && gameState.player) {
                gameState.player.arenaWave = 0;
            }
        } 
        else {
            // --- STANDARD PROCEDURAL CAVE (Random Walk) ---
            let x = startPos.x;
            let y = startPos.y;
            
            // Bigger maps need more carving steps
            let steps = Math.floor((CAVE_WIDTH * CAVE_HEIGHT) * 0.45);
            
            // Variable brush size for more organic caves
            while (steps > 0) {
                map[y][x] = theme.floor; 
                
                // 15% chance to carve a 2x2 room instead of a 1x1 path
                if (random() < 0.15 && y < CAVE_HEIGHT - 2 && x < CAVE_WIDTH - 2) {
                    map[y+1][x] = theme.floor;
                    map[y][x+1] = theme.floor;
                    map[y+1][x+1] = theme.floor;
                }

                const direction = Math.floor(random() * 4);
                if (direction === 0 && x > 2) x--;
                else if (direction === 1 && x < CAVE_WIDTH - 3) x++;
                else if (direction === 2 && y > 2) y--;
                else if (direction === 3 && y < CAVE_HEIGHT - 3) y++;
                steps--;
            }

            // --- AESTHETIC WIN: Cellular Automata Organic Smoothing ---
            // Dissolves annoying 1x1 pillars, fills useless 1x1 potholes, and removes jagged corners!
            for (let sy = 1; sy < CAVE_HEIGHT - 1; sy++) {
                for (let sx = 1; sx < CAVE_WIDTH - 1; sx++) {
                    if (map[sy][sx] === theme.wall) {
                        let floorNeighbors = 0;
                        if (map[sy-1][sx] === theme.floor) floorNeighbors++;
                        if (map[sy+1][sx] === theme.floor) floorNeighbors++;
                        if (map[sy][sx-1] === theme.floor) floorNeighbors++;
                        if (map[sy][sx+1] === theme.floor) floorNeighbors++;
                        
                        // Pillar Dissolve
                        if (floorNeighbors >= 3) {
                            map[sy][sx] = theme.floor;
                        } 
                        // Smooth out harsh diagonal corners for better pathfinding and visuals
                        else if (floorNeighbors === 2) {
                            if ((map[sy-1][sx] === theme.floor && map[sy][sx+1] === theme.floor) ||
                                (map[sy-1][sx] === theme.floor && map[sy][sx-1] === theme.floor) ||
                                (map[sy+1][sx] === theme.floor && map[sy][sx+1] === theme.floor) ||
                                (map[sy+1][sx] === theme.floor && map[sy][sx-1] === theme.floor)) {
                                if (random() < 0.5) map[sy][sx] = theme.floor;
                            }
                        }
                    } 
                    else if (map[sy][sx] === theme.floor) {
                        let wallNeighbors = 0;
                        if (map[sy-1][sx] === theme.wall) wallNeighbors++;
                        if (map[sy+1][sx] === theme.wall) wallNeighbors++;
                        if (map[sy][sx-1] === theme.wall) wallNeighbors++;
                        if (map[sy][sx+1] === theme.wall) wallNeighbors++;
                        
                        // Pothole Fill (Protect the exact spawn point!)
                        if (wallNeighbors >= 4 && (sx !== startPos.x || sy !== startPos.y)) {
                            map[sy][sx] = theme.wall;
                        } 
                        // 🌟 LORE & JUICE WIN: Stalagmite Generation
                        // If it's a wide open room (0 walls touching), 2% chance to spawn an organic rock pillar!
                        else if (wallNeighbors === 0 && random() < 0.02) {
                            // Seed the PRNG securely so it matches the cave seed perfectly
                            const stalagRand = typeof Alea !== 'undefined' ? Alea(stringToSeed(`${caveId}:stalag:${sx},${sy}`)) : Math.random;
                            if (stalagRand() < 0.5) map[sy][sx] = (chosenThemeKey === 'ICE' || chosenThemeKey === 'FROZEN_RUIN') ? '🧊' : '🪨';
                        }
                    }
                }
            }
        }

        // --- 3. STAMP THEMED ROOMS ---
        // Initialize the enemy list here
        this.caveEnemies[caveId] = [];

        // Cache room templates
        if (!window.CACHED_ROOM_TEMPLATES) {
            window.CACHED_ROOM_TEMPLATES = Object.values(typeof CAVE_ROOM_TEMPLATES !== 'undefined' ? CAVE_ROOM_TEMPLATES : {});
        }
        const roomTemplates = window.CACHED_ROOM_TEMPLATES;
        const roomAttempts = 8; // Increased attempts for bigger maps

        // Only attempt to stamp if we actually have templates!
        if (roomTemplates.length > 0 && chosenThemeKey !== 'ARENA') {
            for (let i = 0; i < roomAttempts; i++) {
                // Pick a random room template
                const room = roomTemplates[Math.floor(random() * roomTemplates.length)];

                // SAFETY CHECK 1: Ensure the room is valid and actually contains a map
                if (!room || !room.map || !room.width || !room.height) continue;

                // Pick a random top-left corner for the room
                const roomX = Math.floor(random() * (CAVE_WIDTH - room.width - 2)) + 1;
                const roomY = Math.floor(random() * (CAVE_HEIGHT - room.height - 2)) + 1;

                // Stamp the room
                for (let ry = 0; ry < room.height; ry++) {
                    
                    // SAFETY CHECK 2: Ensure this specific row exists before reading tiles!
                    if (room.map[ry] === undefined) continue;

                    for (let rx = 0; rx < room.width; rx++) {

                        const mapX = roomX + rx;
                        const mapY = roomY + ry;
                        
                        // ROBUSTNESS WIN: Absolute bounds checking to prevent array out-of-bounds crashes
                        if (mapY < 0 || mapY >= CAVE_HEIGHT || mapX < 0 || mapX >= CAVE_WIDTH) continue;

                        const templateTile = room.map[ry][rx];

                        // Skip empty spaces or undefined tiles
                        if (!templateTile || templateTile === ' ') continue; 

                        let tileToPlace = null;

                        // FIX: Ensure floors inherit the biome theme!
                        if (templateTile === 'W') {
                            tileToPlace = theme.wall;
                        } else if (templateTile === 'F' || templateTile === '.') {
                            tileToPlace = theme.floor;
                        } else {
                            tileToPlace = templateTile; // It's an item or enemy
                        }

                        // --- GHOST TILE LOGIC ---
                        if (typeof ENEMY_DATA !== 'undefined' && ENEMY_DATA[tileToPlace]) {
                            // 🚨 BUG FIX: Leave the enemy tile on the map so the PRNG doesn't stack multiple enemies here!
                            map[mapY][mapX] = tileToPlace;

                            // 2. Create the Entity
                            const enemyTemplate = ENEMY_DATA[tileToPlace];
                            
                            // Convert chunk coords to world coords so dungeon enemies scale properly!
                            const worldCaveX = cX * this.CHUNK_SIZE;
                            const worldCaveY = cY * this.CHUNK_SIZE;
                            let scaledStats = typeof getScaledEnemy === 'function' ? getScaledEnemy(enemyTemplate, worldCaveX, worldCaveY) : { ...enemyTemplate };
                            
                            let overrideDmg = enemyTemplate.spellDamage || 0;
                            
                            // Dynamic Depth Scaling!
                            // Deeper floors organically generate much harder enemies and better XP!
                            if (floorZ > 1) {
                                scaledStats.maxHealth = Math.floor(scaledStats.maxHealth * (1 + (floorZ * 0.2)));
                                scaledStats.attack += floorZ;
                                scaledStats.xp = Math.floor((scaledStats.xp || 1) * (1 + (floorZ * 0.5)));
                                scaledStats.name = `Deep ${scaledStats.name}`; // Prefix for deep enemies
                                
                                // 🚨 BUG FIX WIN: Ensure spell damage also scales with the deep floor multipliers!
                                overrideDmg = Math.floor(overrideDmg * (1 + (floorZ * 0.2)));
                            }

                            const uniqueId = `${caveId}:${mapX},${mapY}`;
                            
                            this.caveEnemies[caveId].push(
                                this._createInstancedEnemy(uniqueId, mapX, mapY, tileToPlace, scaledStats, enemyTemplate, overrideDmg)
                            );
                        } else {
                            // Not an enemy? Stamp the tile normally (Walls, Items, Floor)
                            map[mapY][mapX] = tileToPlace;
                        }
                    }
                }

                // --- 🚨 ROBUSTNESS WIN: WIDE CORRIDOR CARVER (ANTI-SOFTLOCK) ---
                // Guarantees that every stamped room is physically connected to the spawn point!
                // Upgraded to carve a 2-tile wide path so large mounts and followers never get stuck!
                let currX = roomX + Math.floor(room.width / 2);
                let currY = roomY + Math.floor(room.height / 2);
                
                let carvingFailsafe = 0;
                while ((currX !== startPos.x || currY !== startPos.y) && carvingFailsafe < CAVE_WIDTH * CAVE_HEIGHT) {
                    if (random() < 0.5) {
                        if (currX !== startPos.x) currX += Math.sign(startPos.x - currX);
                    } else {
                        if (currY !== startPos.y) currY += Math.sign(startPos.y - currY);
                    }
                    
                    // Carve a 2x2 area to ensure wide pathways
                    for (let pathY = 0; pathY <= 1; pathY++) {
                        for (let pathX = 0; pathX <= 1; pathX++) {
                            const carveX = Math.min(CAVE_WIDTH - 2, currX + pathX);
                            const carveY = Math.min(CAVE_HEIGHT - 2, currY + pathY);
                            // Only overwrite walls, preserve existing items/enemies
                            if (map[carveY][carveX] === theme.wall) {
                                map[carveY][carveX] = theme.floor;
                            }
                        }
                    }
                    carvingFailsafe++;
                }
            }
        }

        // --- 3b. THEME SPECIFIC TERRAIN GENERATION (LAKES & PITS) ---
        if (chosenThemeKey !== 'ARENA') {
            // GAMEPLAY WIN: Sub-biomes inside caves!
            for (let y = 1; y < CAVE_HEIGHT - 1; y++) {
                for (let x = 1; x < CAVE_WIDTH - 1; x++) {
                    if (map[y][x] === theme.floor) {
                        // Use perlin noise to generate organic patches of hazards
                        const noise = typeof elevationNoise !== 'undefined' ? elevationNoise.noise(x / 10, y / 10, floorZ) : 1; 
                        
                        if (chosenThemeKey === 'FIRE' && noise < 0.35) {
                            map[y][x] = '~'; // Lava pools
                        } 
                        else if (chosenThemeKey === 'SUNKEN' || chosenThemeKey === 'GROTTO') {
                            if (noise < 0.25) map[y][x] = '~'; // Deep Water
                            else if (noise < 0.45) map[y][x] = '≈'; // Shallow Water
                        }
                        else if (chosenThemeKey === 'ABYSS' && noise < 0.30) {
                            map[y][x] = '🕳️'; // Bottomless pits!
                        }
                        else if ((chosenThemeKey === 'ROCK' || chosenThemeKey === 'CRYSTAL') && noise < 0.25) {
                            map[y][x] = '~'; // Underground Lakes
                        }
                        else if (chosenThemeKey === 'ICE' && noise < 0.30) {
                            map[y][x] = '🧊'; // Solid Ice patches
                        }
                    }
                }
            }
        }
        
        // Ensure Start Area is perfectly safe from generated hazards
        for(let sy = -2; sy <= 2; sy++) {
            for(let sx = -2; sx <= 2; sx++) {
                if (map[startPos.y + sy] && map[startPos.y + sy][startPos.x + sx]) {
                    // Don't overwrite the banner in the Arena!
                    if (map[startPos.y + sy][startPos.x + sx] !== '🚩') {
                        map[startPos.y + sy][startPos.x + sx] = theme.floor;
                    }
                }
            }
        }

        // --- 4. Place procedural loot and decorations ---
        if (chosenThemeKey !== 'ARENA') {
            const CAVE_LOOT_TABLE = ['♥', '🔮', '💜', 'S', '$', '📜', '🍄', '📦', '✨'];
            const lootQuantity = Math.floor(random() * 8) + 2; // More loot in bigger caves
            
            for (let i = 0; i < lootQuantity; i++) {
                const itemToPlace = CAVE_LOOT_TABLE[Math.floor(random() * CAVE_LOOT_TABLE.length)];
                let placed = false;
                for (let attempt = 0; attempt < 5 && !placed; attempt++) {
                    const randY = Math.floor(random() * (CAVE_HEIGHT - 2)) + 1;
                    const randX = Math.floor(random() * (CAVE_WIDTH - 2)) + 1;

                    const lootId = `${caveId}:${randX},${-randY}`;

                    if (typeof gameState !== 'undefined' && gameState.lootedTiles && gameState.lootedTiles.has(lootId)) {
                        continue; // Skip placing loot here, it's already taken
                    }

                    if (map[randY][randX] === theme.floor) {
                        map[randY][randX] = itemToPlace;
                        placed = true;
                    }
                }
            }

            // --- Safety check for themes without decorations ---
            const themeDecorations = theme.decorations || [];
            const specialItems = themeDecorations.filter(item => !CAVE_LOOT_TABLE.includes(item));

            for (const itemToPlace of specialItems) {
                let placed = false;
                for (let attempt = 0; attempt < 5 && !placed; attempt++) {
                    const randY = Math.floor(random() * (CAVE_HEIGHT - 2)) + 1;
                    const randX = Math.floor(random() * (CAVE_WIDTH - 2)) + 1;
                    if (map[randY][randX] === theme.floor) {
                        map[randY][randX] = itemToPlace;
                        placed = true;
                    }
                }
            }

            // --- 4b. Place Phase Walls (Only in Void) ---
            if (chosenThemeKey === 'VOID') {
                for (let i = 0; i < 40; i++) {
                    const randY = Math.floor(random() * (CAVE_HEIGHT - 4)) + 2;
                    const randX = Math.floor(random() * (CAVE_WIDTH - 4)) + 2;
                    // Turn a normal wall into a phase wall
                    if (map[randY][randX] === theme.wall) {
                        map[randY][randX] = theme.phaseWall;
                    }
                }
            }
        }

        // --- 5. Place procedural enemies ---
        if (chosenThemeKey !== 'ARENA') {
            // Ensure the array actually has items in it before accepting it!
            let enemyTypes = (theme.enemies && theme.enemies.length > 0) ? theme.enemies : (typeof ENEMY_DATA !== 'undefined' ? Object.keys(ENEMY_DATA) : []);

            // --- SAFE ZONE CAVE NERF ---
            // If within 250 tiles of spawn, remove "Hard" enemies from the spawn pool
            if (distSq < SAFE_ZONE_SQ && floorZ === 1) {
                const hardEnemies =['C', 'm', 'o', 'Ø', 'Y', 'D', '🐲', '🧙', 'v', 'f', '🧌', 'Z', '🦂', '@'];
                enemyTypes = enemyTypes.filter(e => !hardEnemies.includes(e));
                
                // Safety fallback: If we filtered everything out, add basics
                if (enemyTypes.length === 0) enemyTypes = ['r', 'b', 'g'];
            }
            
            for (let i = 0; i < enemyCount; i++) {
                const randY = Math.floor(random() * (CAVE_HEIGHT - 2)) + 1;
                const randX = Math.floor(random() * (CAVE_WIDTH - 2)) + 1;

                if (map[randY][randX] === theme.floor && (randX !== startPos.x || randY !== startPos.y)) {
                    const enemyTile = enemyTypes[Math.floor(random() * enemyTypes.length)];
                    const enemyTemplate = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[enemyTile] : null;

                    if (enemyTemplate) {
                        // Convert chunk coords to world coords
                        const worldCaveX = cX * this.CHUNK_SIZE;
                        const worldCaveY = cY * this.CHUNK_SIZE;
                        
                        // 🚨 ROBUSTNESS WIN: Check if the combat engine loaded before attempting to scale
                        let scaledStats = typeof getScaledEnemy === 'function' ? getScaledEnemy(enemyTemplate, worldCaveX, worldCaveY) : { ...enemyTemplate };
                        
                        let overrideDmg = enemyTemplate.spellDamage || 0;

                        // Boost stats based on Floor Depth!
                        if (floorZ > 1) {
                            scaledStats.maxHealth = Math.floor(scaledStats.maxHealth * (1 + (floorZ * 0.2)));
                            scaledStats.attack += floorZ;
                            scaledStats.xp = Math.floor((scaledStats.xp || 1) * (1 + (floorZ * 0.5)));
                            scaledStats.name = `Deep ${scaledStats.name}`; // Prefix for deep enemies
                            
                            // 🚨 BUG FIX WIN: Ensure spell damage also scales with the deep floor multipliers!
                            overrideDmg = Math.floor(overrideDmg * (1 + (floorZ * 0.2)));
                        }

                        const uniqueId = `${caveId}:${randX},${randY}`;
                        this.caveEnemies[caveId].push(
                            this._createInstancedEnemy(uniqueId, randX, randY, enemyTile, scaledStats, enemyTemplate, overrideDmg)
                        );
                        
                        // Stamp the enemy onto the physical map!
                        map[randY][randX] = enemyTile;
                    }
                }
            }
        }

        // --- 6. Place the Exit ---
        map[startPos.y][startPos.x] = '>';

        if (chosenThemeKey !== 'ARENA') {
            // PERFORMANCE FIX: Dungeon Stairs Fallback
            // Guaranteed to find a spot for stairs, preventing unbeatable dungeons.
            let stairsPlaced = false;
            let stairsAttempts = 0;
            let minStairsDistSq = 30 * 30; // Starts requiring distance > 30 tiles

            while (!stairsPlaced && stairsAttempts < 1000) {
                const sx = Math.floor(random() * (CAVE_WIDTH - 2)) + 1;
                const sy = Math.floor(random() * (CAVE_HEIGHT - 2)) + 1;
                
                const dx = sx - startPos.x;
                const dy = sy - startPos.y;
                const distFromStartSq = (dx * dx) + (dy * dy);

                // Place stairs if it's an open floor and meets distance criteria
                if (map[sy][sx] === theme.floor && distFromStartSq >= minStairsDistSq) {
                    map[sy][sx] = '<';
                    stairsPlaced = true;
                }
                stairsAttempts++;

                // Gradually relax constraints if the map is too tight to prevent infinite lock
                if (stairsAttempts > 500) minStairsDistSq = 15 * 15;
                if (stairsAttempts > 800) minStairsDistSq = 0;
            }
            
            // 🚨 CRITICAL BUG FIX: Safe Fallback Array Search
            // Ensure we don't accidentally throw undefined errors if startPos is against a wall
            if (!stairsPlaced) {
                for(let oy=-1; oy<=1; oy++) {
                    for(let ox=-1; ox<=1; ox++) {
                        if (oy===0 && ox===0) continue;
                        
                        // Strict Bounds Checking
                        if (startPos.y + oy >= 0 && startPos.y + oy < CAVE_HEIGHT && startPos.x + ox >= 0 && startPos.x + ox < CAVE_WIDTH) {
                            if (map[startPos.y + oy][startPos.x + ox] === theme.floor) {
                                map[startPos.y + oy][startPos.x + ox] = '<';
                                stairsPlaced = true;
                                break;
                            }
                        }
                    }
                    if (stairsPlaced) break;
                }
                
                // Absolute Last Resort: Overwrite whatever is directly beneath the player
                if (!stairsPlaced && map[startPos.y + 1] !== undefined) {
                    map[startPos.y + 1][startPos.x] = '<';
                }
            }

            // --- 7. Secret Wall Generation ---
            const secretWallTile = theme.secretWall;

            if (secretWallTile) {
                for (let y = 2; y < CAVE_HEIGHT - 2; y++) {
                    for (let x = 2; x < CAVE_WIDTH - 2; x++) {

                        if (map[y][x] === theme.floor) {
                            // Check if this is a "dead end" (3 walls)
                            let wallCount = 0;
                            let floorDir = null; // 0:North, 1:South, 2:West, 3:East

                            if (map[y - 1][x] === theme.wall) wallCount++;
                            else floorDir = 0;
                            if (map[y + 1][x] === theme.wall) wallCount++;
                            else floorDir = 1;
                            if (map[y][x - 1] === theme.wall) wallCount++;
                            else floorDir = 2;
                            if (map[y][x + 1] === theme.wall) wallCount++;
                            else floorDir = 3;

                            // If it's a dead end and we roll the dice (5% chance)
                            if (wallCount === 3 && random() > 0.95) {

                                // Find the wall opposite the entrance and carve
                                if (floorDir === 0 && map[y + 2] && map[y + 2][x] === theme.wall) {
                                    map[y + 1][x] = secretWallTile;
                                    map[y + 2][x] = '$';
                                } else if (floorDir === 1 && map[y - 2] && map[y - 2][x] === theme.wall) {
                                    map[y - 1][x] = secretWallTile;
                                    map[y - 2][x] = '$';
                                } else if (floorDir === 2 && map[y][x + 2] === theme.wall) {
                                    map[y][x + 1] = secretWallTile;
                                    map[y][x + 2] = '$';
                                } else if (floorDir === 3 && map[y][x - 2] === theme.wall) {
                                    map[y][x - 1] = secretWallTile;
                                    map[y][x - 2] = '$';
                                }
                            }
                        }
                    }
                }
            }
        }

        // --- 8. Landmark Boss Placement ---
        if (caveId === 'cave_landmark') {
            let bossPlaced = false;
            let attempts = 0;
            let minBossDistSq = 30 * 30;

            while (!bossPlaced && attempts < 1000) {
                // Pick a random spot
                const bx = Math.floor(random() * (CAVE_WIDTH - 2)) + 1;
                const by = Math.floor(random() * (CAVE_HEIGHT - 2)) + 1;

                const dx = bx - startPos.x;
                const dy = by - startPos.y;
                const distFromStartSq = (dx * dx) + (dy * dy);

                // Make sure we don't drop the boss exactly on the stairs!
                if (map[by][bx] === theme.floor && map[by][bx] !== '<' && distFromStartSq >= minBossDistSq) {
                    const bossTile = '🧙';
                    const bossTemplate = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[bossTile] : null;

                    if (bossTemplate) {
                        map[by][bx] = bossTile;
                        const uniqueId = `${caveId}:BOSS`;
                        this.caveEnemies[caveId].push(
                            this._createInstancedEnemy(uniqueId, bx, by, bossTile, bossTemplate, bossTemplate)
                        );
                        bossPlaced = true;
                    }
                }
                attempts++;
                
                // Relax constraints
                if (attempts > 500) minBossDistSq = 15 * 15;
                if (attempts > 800) minBossDistSq = 0;
            }

            // ROBUSTNESS WIN: Safe Arena Fallback
            if (!bossPlaced) {
                console.warn("⚠️ Boss placement RNG failed. Forcing spawn at center.");
                const bx = Math.floor(CAVE_WIDTH / 2) + 2;
                const by = Math.floor(CAVE_HEIGHT / 2) + 2;

                // FIX: Carve an arena safely so the boss doesn't spawn entombed in walls, 
                // and protect the stairs from being overwritten!
                for(let oy=-4; oy<=4; oy++) {
                    for(let ox=-4; ox<=4; ox++) {
                        // Check bounds to be absolutely safe
                        if(by+oy >= 0 && by+oy < CAVE_HEIGHT && bx+ox >= 0 && bx+ox < CAVE_WIDTH) {
                            if (map[by+oy][bx+ox] !== '<') {
                                map[by+oy][bx+ox] = theme.floor;
                            }
                        }
                    }
                }

                const bossTile = '🧙';
                map[by][bx] = bossTile;
                const bossTemplate = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[bossTile] : null;

                if (bossTemplate) {
                    const uniqueId = `${caveId}:BOSS`;
                    this.caveEnemies[caveId].push(
                        this._createInstancedEnemy(uniqueId, bx, by, bossTile, bossTemplate, bossTemplate)
                    );
                }
            }
        }

        this.caveMaps[caveId] = map;
        return map;
    },

    generateCampsite() {
        const upgrades = typeof gameState !== 'undefined' && gameState.player.campsiteUpgrades ? gameState.player.campsiteUpgrades : [];
        
        // Base Campsite Layout
        const map = [
            '🌳🌳🌳🌳🌳🌳🌳🌳🌳🌳🌳',
            '🌳.........🌳',
            '🌳.........🌳',
            '🌳.........🌳',
            '🌳....🔥....🌳',
            '🌳.........🌳',
            '🌳.........🌳',
            '🌳....X....🌳',
            '🌳🌳🌳🌳🌳🌳🌳🌳🌳🌳🌳'
        ].map(row => row.split('')); 

        // Default Features
        map[4][3] = '🛏️'; 
        map[3][2] = '📋'; 

        // Dynamic Upgrades
        if (upgrades.includes('stash')) map[3][8] = '☒';
        if (upgrades.includes('workbench')) map[5][2] = 'W';
        if (upgrades.includes('enchanter')) map[4][8] = '🔮';
        if (upgrades.includes('waystone')) map[5][8] = '#';
        if (upgrades.includes('tent')) {
            map[2][4] = '⛺'; map[2][5] = '⛺'; map[2][6] = '⛺';
            map[3][4] = '⛺'; map[3][5] = '⛺'; map[3][6] = '⛺';
        }

        this.castleMaps['player_camp'] = map;
        return map;
    },

    generateCastle(castleId, forcedLayoutKey = null) { 
        if (this.castleMaps[castleId]) return this.castleMaps[castleId];

        const isDark = castleId.includes('landmark') || castleId.includes('darkcastle');
        const random = typeof Alea !== 'undefined' ? Alea(stringToSeed(castleId)) : Math.random; 

        // 1. Layout Selection: Dark castles get Fortresses, Safe castles get civilian layouts
        let chosenLayoutKey;
        if (forcedLayoutKey && typeof CASTLE_LAYOUTS !== 'undefined' && CASTLE_LAYOUTS[forcedLayoutKey]) {
            chosenLayoutKey = forcedLayoutKey; 
        } else {
            // EXPANSION WIN: Dynamically read available safe layouts instead of hardcoding
            const safeLayouts = typeof CASTLE_LAYOUTS !== 'undefined' ? Object.keys(CASTLE_LAYOUTS).filter(k => k !== 'FORTRESS' && k !== 'GRAND_FORTRESS') : [];
            chosenLayoutKey = safeLayouts.length > 0 ? safeLayouts[Math.floor(random() * safeLayouts.length)] : 'COURTYARD';
        }
        
        const layout = (typeof CASTLE_LAYOUTS !== 'undefined' && CASTLE_LAYOUTS[chosenLayoutKey]) ? CASTLE_LAYOUTS[chosenLayoutKey] : { map: ['▓▓', '▓▓'], spawn: { x: 0, y: 0 } };
        const baseMap = layout.map;
        
        this.castleSpawnPoints = this.castleSpawnPoints || {};
        this.castleSpawnPoints[castleId] = layout.spawn;

        const map = baseMap.map(row => [...row]);

        // 🚨 MEMORY LEAK & PERFORMANCE WIN: Optimized Array Padding (V8 Memory Friendly)
        // Completely bypasses mapping the entire grid to a new array just to find the max length!
        let maxWidth = 0;
        for (let i = 0; i < map.length; i++) {
            if (map[i].length > maxWidth) maxWidth = map[i].length;
        }

        for (let y = 0; y < map.length; y++) {
            const oldLen = map[y].length;
            if (oldLen < maxWidth) {
                map[y].length = maxWidth;
                // Correctly fill from the old end to the new end!
                map[y].fill('▓', oldLen, maxWidth); 
            }
        }

        // --- ONLY SPAWN MERCHANTS/VILLAGERS IN SAFE CASTLES ---
        if (!isDark) {
            const npcTypesToSpawn = ['N', 'N']; 
            let hasShop = baseMap.some(row => row.includes('§'));
            let hasHealer = baseMap.some(row => row.includes('H'));
            
            if (!hasShop) npcTypesToSpawn.push('§');
            if (!hasHealer) npcTypesToSpawn.push('H');
            
            for (const npcTile of npcTypesToSpawn) {
                let placed = false;
                for (let i = 0; i < 50 && !placed; i++) {
                    const randY = Math.floor(random() * (map.length - 2)) + 1;
                    const randX = Math.floor(random() * (map[0].length - 2)) + 1;
                    if (map[randY][randX] === '.') {
                        map[randY][randX] = npcTile; 
                        placed = true;
                    }
                }
            }
        }

        // Ensure the tiles adjacent to spawn are walkable
        const spawnX = layout.spawn.x;
        const spawnY = layout.spawn.y;
        const adjacentCoords = [[spawnY - 1, spawnX], [spawnY + 1, spawnX], [spawnY, spawnX - 1],[spawnY, spawnX + 1]];
        const protectedTiles = ['▓', 'X', 'B', '📖'];

        for (const[y, x] of adjacentCoords) {
            if (map[y] && map[y][x]) {
                const originalTile = (baseMap[y] && baseMap[y][x]) ? baseMap[y][x] : '▓';
                if (!protectedTiles.includes(originalTile)) map[y][x] = '.';
            }
        }
        if (map[spawnY] && map[spawnY][spawnX] !== undefined && map[spawnY][spawnX] !== 'X') map[spawnY][spawnX] = '.';

        // Extract Guards and Enemies to Entities
        this.friendlyNpcs = this.friendlyNpcs || {};
        this.friendlyNpcs[castleId] =[];
        
        this.castleEnemies = this.castleEnemies || {};
        this.castleEnemies[castleId] =[];

        const parts = castleId.split('_');
        const cX = parseInt(parts[parts.length - 2]) || 0;
        const cY = parseInt(parts[parts.length - 1]) || 0;

        // --- NEW: LIGHT VS DARK FILTERING ---
        for (let y = 0; y < map.length; y++) {
            for (let x = 0; x < map[0].length; x++) {
                const tile = map[y][x];

                if (tile === 'G' || tile === '🎖️') {
                    map[y][x] = '.'; // Always clear the static tile
                    if (!isDark) {
                        // Only add guards to safe castles
                        this.friendlyNpcs[castleId].push({
                            id: `guard_${x}_${y}`, 
                            x: x, y: y, 
                            name: tile === '🎖️' ? "Captain" : "Castle Guard", 
                            tile: tile, 
                            role: 'guard',
                            dialogue:["The night shift is quiet.", "Keep your weapons sheathed.", "Nothing to report."]
                        });
                    }
                } 
                else if (typeof ENEMY_DATA !== 'undefined' && ENEMY_DATA[tile]) {
                    map[y][x] = '.'; // Always clear the static tile
                    if (isDark) {
                        // Only spawn monsters in Dark Castles!
                        const enemyTemplate = ENEMY_DATA[tile];
                        const scaledStats = typeof getScaledEnemy === 'function' ? getScaledEnemy(enemyTemplate, cX, cY) : { ...enemyTemplate };
                        
                        const uniqueId = `${castleId}:enemy_${x}_${y}`;
                        this.castleEnemies[castleId].push(
                            this._createInstancedEnemy(uniqueId, x, y, tile, scaledStats, enemyTemplate)
                        );
                    }
                }
            }
        }

        // --- PROCEDURAL ENEMY SPAWNING FOR DARK CASTLES ---
        if (isDark) {
            // Pool of monsters suited for a ruined/dark castle
            const darkEnemies = ['s', 'Z', 'a', 'c', 'b', '🦇', 'v', 'M', 'C'];
            
            // Spawn ~40 to 60 enemies depending on the random seed
            const enemyCount = 40 + Math.floor(random() * 20); 
            
            for (let i = 0; i < enemyCount; i++) {
                const randY = Math.floor(random() * (map.length - 2)) + 1;
                const randX = Math.floor(random() * (map[0].length - 2)) + 1;

                // Ensure it's a floor tile, and keep a safe radius of 3 tiles around the spawn point!
                if (map[randY][randX] === '.' && (Math.abs(randX - spawnX) > 3 || Math.abs(randY - spawnY) > 3)) {
                    
                    const enemyTile = darkEnemies[Math.floor(random() * darkEnemies.length)];
                    const enemyTemplate = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[enemyTile] : null;

                    if (enemyTemplate) {
                        // Convert chunk coords to world coords
                        const worldCastleX = cX * this.CHUNK_SIZE;
                        const worldCastleY = cY * this.CHUNK_SIZE;
                        const scaledStats = typeof getScaledEnemy === 'function' ? getScaledEnemy(enemyTemplate, worldCastleX, worldCastleY) : { ...enemyTemplate };

                        const uniqueId = `${castleId}:proc_enemy_${randX}_${randY}_${i}`;
                        this.castleEnemies[castleId].push(
                            this._createInstancedEnemy(uniqueId, randX, randY, enemyTile, scaledStats, enemyTemplate)
                        );
                        
                        // Stamp the enemy onto the map to prevent stacking!
                        map[randY][randX] = enemyTile;
                    }
                }
            }

            // Dark Castles are now extremely rewarding to raid!
            // Scatter 2-4 Loot Chests in the dark castle!
            const chestCount = 2 + Math.floor(random() * 3);
            for(let c = 0; c < chestCount; c++) {
                let placed = false;
                for(let attempts = 0; attempts < 50 && !placed; attempts++) {
                    const cy = Math.floor(random() * (map.length - 2)) + 1;
                    const cx = Math.floor(random() * (map[0].length - 2)) + 1;
                    if (map[cy][cx] === '.' && Math.abs(cx - spawnX) > 5 && Math.abs(cy - spawnY) > 5) {
                        map[cy][cx] = '📦';
                        placed = true;
                    }
                }
            }
            
            // 🚨 BUG FIX & CONTENT WIN: Safe Dynamic Secret Treasure Vaults
            // Wrapped in a map size check to mathematically prevent out-of-bounds crashes on tiny custom castles!
            if (map.length > 8 && map[0].length > 8) {
                let carved = false;
                for(let attempt = 0; attempt < 50 && !carved; attempt++) {
                    const cx = Math.floor(random() * (map[0].length - 6)) + 3;
                    const cy = Math.floor(random() * (map.length - 6)) + 3;
                    
                    // Check if 5x5 area is purely solid walls
                    let allWalls = true;
                    for(let dy=-2; dy<=2; dy++) {
                        for(let dx=-2; dx<=2; dx++) {
                            if (map[cy+dy][cx+dx] !== '▓' && map[cy+dy][cx+dx] !== '▒') {
                                allWalls = false; break;
                            }
                        }
                        if(!allWalls) break;
                    }
                    
                    if (allWalls) {
                        // Carve 3x3 vault
                        for(let dy=-1; dy<=1; dy++) {
                            for(let dx=-1; dx<=1; dx++) {
                                map[cy+dy][cx+dx] = '.';
                            }
                        }
                        // Place Treasures
                        map[cy][cx] = '📦'; 
                        map[cy-1][cx] = '$';
                        map[cy+1][cx] = '💎';
                        
                        // Create a cracked wall '🏚' entrance so players can bomb into it
                        const dir = Math.floor(random() * 4);
                        if (dir===0) map[cy-2][cx] = '🏚';
                        if (dir===1) map[cy+2][cx] = '🏚';
                        if (dir===2) map[cy][cx-2] = '🏚';
                        if (dir===3) map[cy][cx+2] = '🏚';
                        carved = true;
                    }
                }
            }
        }

        this.castleMaps[castleId] = map;
        return map;
    },

    listenToChunkState(chunkX, chunkY, onInitialLoad = null) { 
        if (isNaN(chunkX) || isNaN(chunkY)) return; 
        
        const chunkId = `${chunkX},${chunkY}`;

        // If we are already listening, just fire the callback immediately
        if (typeof worldStateListeners !== 'undefined' && worldStateListeners[chunkId]) {
            if (onInitialLoad) onInitialLoad();
            return;
        }

        // --- LAYER & MULTIVERSE PATH ISOLATION ---
        let realmPrefix = '';
        if (typeof gameState !== 'undefined' && gameState.currentRealm !== 0 && gameState.currentRealm) {
            realmPrefix = `realm_${gameState.currentRealm}/`;
        }
        if (typeof gameState !== 'undefined' && gameState.mapMode === 'underworld') {
            realmPrefix += 'underworld/';
        }
        
        if (typeof rtdb === 'undefined') return;
        const ref = rtdb.ref(`worldState/${realmPrefix}${chunkId}`);

        const listener = ref.on('value', snapshot => {
            const data = snapshot.val() || {};
            let needsCleanup = false;
            const cleanupUpdates = {};
            const now = Date.now();

            // PERFORMANCE WIN: Fast-path garbage collection loop (O(1) keys)
            const keys = Object.keys(data);
            for (let i = 0; i < keys.length; i++) {
                const key = keys[i];
                const val = data[key];
                
                // 🚨 BUG FIX: Ensure val is an object before checking `val.expires` to prevent TypeError crashes!
                if (typeof val === 'object' && val !== null && val.expires) {
                    if (now > val.expires) {
                        needsCleanup = true;
                        cleanupUpdates[key] = null; // In RTDB, setting a key to null deletes it!
                        delete data[key]; // Erase locally
                    }
                }
            }

            this.worldState[chunkId] = data;

            // If this client found expired items, tell Firebase to delete them for everyone!
            if (needsCleanup) {
                ref.update(cleanupUpdates).catch(console.error);
            }

            if (onInitialLoad) {
                onInitialLoad();
                onInitialLoad = null; 
            }

            if (typeof gameState !== 'undefined') gameState.mapDirty = true;
            if (typeof render === 'function') render();
        });

        // Store the unsubscribe function
        if (typeof worldStateListeners !== 'undefined') {
            worldStateListeners[chunkId] = () => ref.off('value', listener);
        }
    },

    setWorldTile(worldX, worldY, newTile, ttlHours = 0) {
        // PERFORMANCE WIN: Math.floor correctly handles negative values (unlike `| 0`)
        const chunkX = Math.floor(worldX / this.CHUNK_SIZE);
        const chunkY = Math.floor(worldY / this.CHUNK_SIZE);
        
        if (isNaN(chunkX) || isNaN(chunkY)) return;
        
        const chunkId = `${chunkX},${chunkY}`;
        const localX = (((worldX % this.CHUNK_SIZE) + this.CHUNK_SIZE) % this.CHUNK_SIZE);
        const localY = (((worldY % this.CHUNK_SIZE) + this.CHUNK_SIZE) % this.CHUNK_SIZE);
        const tileKey = `${localX},${localY}`;
        
        if (!this.worldState[chunkId]) this.worldState[chunkId] = {};
        
        // --- Time-To-Live (TTL) Logic ---
        let tileData = newTile;
        // Only apply TTL to actual items, not deletions
        if (ttlHours > 0 && newTile !== null) {
            tileData = { t: newTile, expires: Date.now() + (ttlHours * 60 * 60 * 1000) };
        }
        
        // Delete local key if null so we fall back to procedural terrain
        if (newTile === null) {
            delete this.worldState[chunkId][tileKey];
        } else {
            this.worldState[chunkId][tileKey] = tileData;
        }

        if (typeof gameState !== 'undefined') gameState.mapDirty = true;

        // If tileData is null, Firebase natively deletes it!
        const updateObj = {};
        updateObj[tileKey] = tileData; 

        // --- LAYER & MULTIVERSE PATH ISOLATION ---
        let realmPrefix = '';
        if (typeof gameState !== 'undefined' && gameState.currentRealm !== 0 && gameState.currentRealm) {
            realmPrefix = `realm_${gameState.currentRealm}/`;
        }
        if (typeof gameState !== 'undefined' && gameState.mapMode === 'underworld') {
            realmPrefix += 'underworld/';
        }

        if (typeof rtdb !== 'undefined') {
            rtdb.ref(`worldState/${realmPrefix}${chunkId}`).update(updateObj)
                .catch(err => console.error("Map update failed:", err));
        }
    },

    getEnemySpawn(biome, distSq, random) {
        // PERFORMANCE: Using pre-squared thresholds (500^2, 1500^2, etc.)
        const TIER_THRESHOLDS_SQ = [250000, 2250000, 9000000, 36000000];

        let tier = 0;
        for (let i = 0; i < TIER_THRESHOLDS_SQ.length; i++) {
            if (distSq > TIER_THRESHOLDS_SQ[i]) tier = i + 1;
            else break;
        }

        const spawns = {
            '.': { 0: ['r', 'r', 'b'], 1: ['b', 'w', '👺m'], 2: ['o', 'C', '🐺'], 3: ['o', '🐺', 'Ø'], 4: ['Ø', '🦖', '🤖'] },
            'F': { 0: ['🐍', '🦌', '🐗'], 1: ['w', '🐗', '🐻'], 2: ['🐻', '🐺', '@'], 3: ['🐺', '🐻', '🌲'], 4: ['🌲', '🧛', '👾'] },
            '^': { 0: ['🦇', 'g', 'R'], 1: ['g', 's', '👺m'], 2: ['s', '🧌', 'Y'], 3: ['Y', '🧌', '🐲'], 4: ['🐲', '🦖', '🤖'] },
            '≈': { 0: ['🦟', '🐸', '🐍'], 1: ['🐍', 'l', 'Z'], 2: ['Z', 'l', 'a'], 3: ['Z', 'a', '🐉h'], 4: ['🐉h', '👾', '🧛'] },
            'D': { 0: ['🦂s', '🐍', '🌵'], 1: ['🦂', '🐍c', '🌵'], 2: ['🦂', 'm', 'a'], 3: ['m', 'a', '🔥e'], 4: ['🔥e', '🦖', '🤖'] },
            'd': { 0: ['s', 'b', 'R'], 1: ['s', 'Z', 'a'], 2: ['Z', 'a', '😈d'], 3: ['😈d', 'v', '🧙'], 4: ['🧙', '👾', '🧛'] },
            '~': { 0: ['🐸', '🦈'], 1: ['🦈', 'l'], 2: ['🦈', '🧜‍♀️', '🦑'], 3: ['🧜‍♀️', '🦑', '🐉h'], 4: ['🦑', '🦕', '👾'] },
            '🍄': { 0: ['🦟', '🐸', '🐍'], 1: ['🐸', '🧟', 'l'], 2: ['🧟', '@', 'a'], 3: ['🧟', '🐉h', 'a'] }, // Fungal Jungle
            '💎c': { 0: ['k', '🦇', 'r'], 1: ['k', '🪨c', 'm'], 2: ['🪨c', 'v', 'Y'], 3: ['v', '🧌', '🐲'] } // Crystal Peaks
        };

        const table = spawns[biome];
        if (!table) return null;

        // PERFORMANCE WIN: O(1) Cache lookup instead of expensive Object.keys mapping
        if (this._maxTierCache[biome] === undefined) {
            this._maxTierCache[biome] = Math.max(...Object.keys(table).map(Number));
        }

        const safeTier = Math.min(tier, this._maxTierCache[biome]);
        const tierList = table[safeTier];
        if (!tierList) return null;

        const roll = random();
        if (roll < 0.60) return tierList[0];
        if (roll < 0.90) return tierList[1];
        return tierList[2];
    },

    generateChunk(chunkX, chunkY) {
        // --- DIMENSIONAL OVERRIDE ---
        // If we are in Realm 0, use the base seed. Otherwise, use the realm seed!
        const realmState = (typeof gameState !== 'undefined' ? gameState.currentRealm : 0) || 0;
        const realmSeed = (realmState === 0) ? WORLD_SEED : `realm_${realmState}`;
        const chunkKey = `${chunkX},${chunkY}`;
        const random = typeof Alea !== 'undefined' ? Alea(typeof stringToSeed !== 'undefined' ? stringToSeed(realmSeed + ':' + chunkKey) : 1) : Math.random;

        let chunkData = Array.from({ length: this.CHUNK_SIZE }, () => Array(this.CHUNK_SIZE));

        const DETERMINISTIC_SPAWNS = {
            "0,-50": "⬆️", "50,0": "➡️", "-50,0": "⬅️", "0,50": "⬇️", "35,35": "🚪" 
        };

        const mapMode = typeof gameState !== 'undefined' ? gameState.mapMode : 'overworld';
        const isUnderworld = mapMode === 'underworld';

        // 🚨 PERFORMANCE WIN: Pre-filter common features array to bypass O(N) scanning inside the hot loop!
        if (!this._cachedCommonFeatures) {
            this._cachedCommonFeatures = Object.keys(typeof TILE_DATA !== 'undefined' ? TILE_DATA : {}).filter(f => {
                const data = TILE_DATA[f];
                const allowedTypes = ['lore', 'lore_statue', 'loot_container', 'campsite', 'decoration'];
                // Exclude boats, homes, and tracks from dropping randomly in the wild
                return allowedTypes.includes(data.type) && !['🚢', '🛟', '🏠', '🛤️'].includes(f); 
            });
        }

        for (let y = 0; y < this.CHUNK_SIZE; y++) {
            for (let x = 0; x < this.CHUNK_SIZE; x++) {
                const worldX = chunkX * this.CHUNK_SIZE + x;
                const worldY = chunkY * this.CHUNK_SIZE + y;

                // --- 1. DETERMINISTIC SPAWNS (Realm 0 Only) ---
                if (realmState === 0) {
                    const dSpawn = DETERMINISTIC_SPAWNS[`${worldX},${worldY}`];
                    if (dSpawn) {
                        chunkData[y][x] = dSpawn;
                        continue; 
                    }
                }

                const distSq = (worldX * worldX) + (worldY * worldY);
                let tile = '.';
                
                // Define realmOffset globally for this whole tile loop!
                const realmOffset = realmState * 100;

                // --- LAYER ROUTING ---
                if (isUnderworld) {
                    tile = typeof getUnderworldTerrain === 'function' ? getUnderworldTerrain(worldX, worldY) : '.';
                } else if (mapMode === 'skyrealm') {
                    tile = typeof getSkyTerrain === 'function' ? getSkyTerrain(worldX, worldY) : ' ';
                } else {

                    // --- OVERWORLD BIOME GENERATION ---
                    if (typeof elevationNoise !== 'undefined' && typeof moistureNoise !== 'undefined') {
                        const elev = elevationNoise.noise(worldX / 70, worldY / 70, realmOffset);
                        const moist = moistureNoise.noise(worldX / 50, worldY / 50, realmOffset);
                        
                        if (elev < 0.35) tile = '~';
                        else if (elev < 0.4 && moist > 0.85) tile = '🍄'; // Fungal Jungle (Wet/Low)
                        else if (elev < 0.4 && moist > 0.7) tile = '≈';
                        else if (elev > 0.85 && moist < 0.2) tile = '💎c'; // Crystal Peaks (High/Dry)
                        else if (elev > 0.75 && moist > 0.6) tile = '🌲'; // Tundra Pine Forest
                        else if (elev > 0.75 && moist <= 0.6) tile = '❄️'; // Snow Plains
                        else if (elev > 0.85) tile = '^';
                        else if (elev > 0.6 && moist < 0.3) tile = 'd';
                        else if (moist < 0.15) tile = 'D';
                        else if (moist > 0.55) tile = 'F';

                        // --- NATURAL SPAWN SAFETY OVERRIDE (Realm 0 Only) ---
                        if (realmState === 0 && distSq <= 100) { 
                            if (['^', '~', '≈', 'd'].includes(tile)) {
                                tile = moist > 0.5 ? 'F' : '.'; 
                            }
                        }
                    }
                }

                // --- APPLY REALM MUTATORS ---
                if (realmState !== 0 && typeof gameState !== 'undefined' && gameState.realmMutators) {
                    gameState.realmMutators.forEach(mutatorKey => {
                        const mutator = window.REALM_MUTATORS ? window.REALM_MUTATORS[mutatorKey] : null;
                        if (mutator && typeof mutator.apply === 'function') {
                            tile = mutator.apply(tile);
                        }
                    });
                }

                const featureRoll = random();

                if (isUnderworld) {

                    // ==================================================
                    // UNDERWORLD FEATURES & SPAWNING
                    // ==================================================

                    if (tile === '.' && featureRoll < 0.005) {
                        chunkData[y][x] = '•'; // Iron Ore is more common underground
                    } else if (tile === '▓' && featureRoll < 0.001) {
                        chunkData[y][x] = '▲'; // Obsidian in the walls
                    } else if (tile === '💎c' && featureRoll < 0.005) {
                        chunkData[y][x] = '💎'; // Raw Gems inside crystal clusters
                    } else if (tile === '.' && featureRoll < 0.001) {
                        chunkData[y][x] = '⚰️'; // Ancient Grave
                    } else if (tile === '.' && featureRoll > 0.001 && featureRoll < 0.002) {
                        chunkData[y][x] = '🏺'; // Dusty Urn
                    } else if (tile === '.' && featureRoll > 0.002 && featureRoll < 0.0025) {
                        chunkData[y][x] = '🏚️'; // Ruined dwarven outpost
                    } else if (tile === '.' && featureRoll < 0.0035) {
                        chunkData[y][x] = '🔮'; // Raw mana orb!
                    } else {
                        const hostileRoll = random();
                        let spawnChance = 0.003;
                        if (tile === '🍄') spawnChance = 0.005; // Fungal forests are dangerous
                        if (tile === '🕸') spawnChance = 0.015; // Spider nests are swarming
                        
                        // Increase spawn chances in alternate dimensions!
                        if (realmState !== 0) spawnChance *= 2.0;

                        if (hostileRoll < spawnChance) {
                            let proxyBiome = '^'; // Default to mountain enemies for stone caves
                            if (tile === '🍄') proxyBiome = '≈'; // Swamp enemies in fungus
                            if (tile === '🌋') proxyBiome = 'D'; // Desert/Fire enemies near magma
                            if (tile === '🕸') proxyBiome = '🍄'; // Poisonous enemies in nests
                            
                            const enemyTile = this.getEnemySpawn(proxyBiome, distSq, random);
                            
                            // 🚨 BUG FIX: Ensure it stamps the tile cleanly, but does NOT treat it as a hardcoded enemy
                            // The `wakeUpNearbyEnemies` scanner will pick it up organically!
                            if (enemyTile && typeof ENEMY_DATA !== 'undefined' && ENEMY_DATA[enemyTile]) {
                                chunkData[y][x] = enemyTile;
                            } else {
                                chunkData[y][x] = tile;
                            }
                        } else {
                            chunkData[y][x] = tile;
                        }
                    }
                } else if (mapMode === 'skyrealm') {
                    
                    // ==================================================
                    // SKYREALM FEATURES & SPAWNING
                    // ==================================================
                    if (tile === '☁️' && featureRoll < 0.002) {
                        chunkData[y][x] = '🗺️'; // Cartographer checking the stars
                    } else if (tile === '☁️' && featureRoll > 0.002 && featureRoll < 0.004) {
                        chunkData[y][x] = '⛩️'; // Ruined shrine
                    } else if (tile === '☁️' && featureRoll > 0.004 && featureRoll < 0.005) {
                        chunkData[y][x] = '🌠'; // Falling star
                    } else {
                        const hostileRoll = random();
                        if (hostileRoll < 0.003 && tile === '☁️') {
                            // Skyrealm enemies: Wraiths, Birds, Elementals
                            const skyEnemies = ['🦅', '👻', 'f', '👾'];
                            chunkData[y][x] = skyEnemies[Math.floor(random() * skyEnemies.length)];
                        } else {
                            chunkData[y][x] = tile;
                        }
                    }

                } else {

                    // ==================================================
                    // OVERWORLD FEATURES & SPAWNING
                    // ==================================================

                    // --- 1. LEGENDARY LANDMARKS (Unique, Very Rare) ---
                    // Force the Grand Fortress to spawn far away from the village (dist > 1500)
                    if (tile === '.' && featureRoll < 0.000001 && distSq > 2250000) { 
                        chunkData[y][x] = '♛';
                    }
                    else if ((tile === 'd' || tile === '^') && featureRoll < 0.000001) {
                        chunkData[y][x] = '🕳️';
                    }
                    // --- 2. BIOME ANOMALIES (Very Rare) ---
                    // The Wandering Bard! (Very rare spawn in open terrain)
                    else if ((tile === '.' || tile === 'F') && featureRoll < 0.00005) {
                        chunkData[y][x] = '🎵';
                    }
                    else if (tile === 'F' && featureRoll >= 0.00005 && featureRoll < 0.0001) {
                        chunkData[y][x] = '🌳e';
                    }
                    else if (tile === 'F' && featureRoll > 0.0001 && featureRoll < 0.00015) {
                        chunkData[y][x] = '🍄r';
                    }
                    else if (tile === '^' && featureRoll < 0.0001) {
                        chunkData[y][x] = '🗿k';
                    }
                    else if (tile === 'D' && featureRoll < 0.0001) {
                        chunkData[y][x] = '🦴d';
                    }
                    // --- Smoking Meteorites ---
                    else if ((tile === '^' || tile === 'd') && featureRoll > 0.0004 && featureRoll < 0.00045) {
                        chunkData[y][x] = '🌠'; 
                    }

                    // ==================================================
                    // --- PROCEDURAL LANDMARKS ---
                    // ==================================================

                    // Sword in the Stone (Rare in Plains/Forests)
                    else if ((tile === '.' || tile === 'F') && featureRoll > 0.00015 && featureRoll < 0.0002) {
                        chunkData[y][x] = '🗡️r';
                    }
                    // Radiant Spring (Very Rare in Forests/Mountains)
                    else if ((tile === 'F' || tile === '^') && featureRoll > 0.0002 && featureRoll < 0.00022) {
                        chunkData[y][x] = '⛲r';
                    }
                    // Fallen Titan Gear (Rare in Deadlands/Deserts/Mountains)
                    else if ((tile === 'd' || tile === 'D' || tile === '^') && featureRoll > 0.00022 && featureRoll < 0.00026) {
                        chunkData[y][x] = '⚙️g';
                    }
                    // Whispering Monolith (Extremely Rare in Deadlands/Swamps)
                    else if ((tile === 'd' || tile === '≈') && featureRoll > 0.00026 && featureRoll < 0.00028) {
                        chunkData[y][x] = '🪦m';
                    }
                    // --- DYNAMIC WORLD EVENTS (NPCs & Altars) ---
                    // Lost City (Only in the deep Desert)
                    else if (tile === 'D' && featureRoll < 0.0001 && distSq > 1000000) {
                        chunkData[y][x] = '🏛️c';
                    }
                    // Blood Altar (Rare in Deadlands or Swamps)
                    else if ((tile === 'd' || tile === '≈') && featureRoll > 0.0001 && featureRoll < 0.00015) {
                        chunkData[y][x] = '🩸a';
                    }
                    // Wounded Knight (Plains or Forests)
                    else if ((tile === '.' || tile === 'F') && featureRoll > 0.00015 && featureRoll < 0.0002) {
                        chunkData[y][x] = '🤺w';
                    }
                    // Shady Smuggler (Anywhere but water)
                    else if (tile !== '~' && tile !== '≈' && featureRoll > 0.0002 && featureRoll < 0.00025) {
                        chunkData[y][x] = '🦹';
                    }
                    // --- Minor Environment Additions ---
                    else if (tile === '.' && featureRoll > 0.0003 && featureRoll < 0.0004) {
                        chunkData[y][x] = '⛺a'; // Tragic Abandoned Campsite
                    }
                    else if (tile === 'F' && featureRoll > 0.0004 && featureRoll < 0.0005) {
                        chunkData[y][x] = '⛺k'; // Abandoned campfire (Shifted roll slightly to prevent overlap)
                    }
                    else if (tile === 'd' && featureRoll > 0.0005 && featureRoll < 0.0007) {
                        chunkData[y][x] = '⚰️'; // Ancient Grave
                    }
                    else if (tile === '^' && featureRoll > 0.0003 && featureRoll < 0.0004) {
                        chunkData[y][x] = '⛏️'; // Lost Pickaxe
                    }
                    // --- NIGHT-TIME ANOMALIES ---
                    else if (tile === 'F' && featureRoll > 0.0004 && featureRoll < 0.0006) {
                        chunkData[y][x] = '🌺'; // Moonblooms in forests
                    }
                    else if (tile === '^' && featureRoll > 0.0004 && featureRoll < 0.0006) {
                        chunkData[y][x] = '☄️'; // Star-metal in mountains
                    }
                    // --- EXPLORATION EXPANSION ---
                    else if (tile === '🍄' && featureRoll < 0.005) {
                        chunkData[y][x] = '🍄b'; // Bouncy mushrooms in Fungal Jungles
                    }
                    else if (tile === 'D' && featureRoll < 0.0005) {
                        chunkData[y][x] = '⚙️d'; // Clockwork Dungeons buried in the Desert!
                    }
                    else if ((tile === 'd' || tile === 'D') && featureRoll < 0.000005) { // Void Rift
                        chunkData[y][x] = 'Ω';
                    }
                    // --- 3. RARE STRUCTURES (Scaled by Distance) ---
                    else if (tile === '.' && featureRoll < 0.000005) { // Safe Haven
                        chunkData[y][x] = 'V';
                    }
                    else if (tile === '~' && featureRoll < 0.00005) { // Whirlpool in deep ocean
                        chunkData[y][x] = '🌀';
                    }
                    else if (tile === '~' && featureRoll > 0.00005 && featureRoll < 0.0005) {
                        chunkData[y][x] = '🛟'; // Ocean Flotsam
                    }
                    else if (tile === '.' && featureRoll < 0.00003) { // Shrine
                        chunkData[y][x] = '⛩️';
                    }
                    else if (tile === '.' && featureRoll < 0.0003) { // Forgotten Letter (Lore)
                        chunkData[y][x] = '📜l';
                    }
                    else if (tile === '.' && featureRoll < 0.00004) { // Obelisk
                        chunkData[y][x] = '|';
                    }
                    else if (tile === '.' && featureRoll < 0.00005) { // Wishing Well
                        chunkData[y][x] = '⛲';
                    }
                    else if ((tile === 'd' || tile === 'D') && featureRoll < 0.000005) { // Void Rift
                        chunkData[y][x] = 'Ω';
                    }
                    // --- 4. MAJOR STRUCTURES (Explicit Spawn Rates) ---
                    else if (tile === '~' && featureRoll < 0.0005 && distSq > 4000000) {
                        // Far out in the ocean (> 2000 tiles from spawn)
                        if (random() < 0.5) chunkData[y][x] = '🌋'; // Volcano Island
                        else chunkData[y][x] = '🛕'; // Abyssal Temple
                    }
                    else if (tile === '^' && featureRoll < 0.008) {
                        chunkData[y][x] = '⛰';
                    }
                    else if (tile === '^' && featureRoll >= 0.008 && featureRoll < 0.012) {
                        chunkData[y][x] = '⛰️m'; // Dwarven Mines
                    }
                    else if (tile === 'd' && featureRoll > 0.0005 && featureRoll < 0.002) {
                        chunkData[y][x] = '🏟️'; // Colosseum spawns in Deadlands
                    }
                    else if (tile === 'd' && featureRoll < 0.004) {
                        chunkData[y][x] = '⛰';
                    }
                    else if ((tile === '.' || tile === 'F') && featureRoll > 0.0005 && featureRoll < 0.0015) {
                        // 50% chance for a castle to be Dark/Ruined if you are far from home!
                        if (distSq > 640000 && random() < 0.5) { // dist > 800
                            chunkData[y][x] = '🕍'; // Dark Castle
                        } else {
                            chunkData[y][x] = '🏰'; // Safe Castle
                        }
                    }
                    else if ((tile === '.' || tile === 'F') && featureRoll > 0.0015 && featureRoll < 0.0020) {
                        chunkData[y][x] = '⛰';
                    }
                    // --- 5. COMMON FEATURES ---
                    else if (tile === '.' && featureRoll < 0.0005 && this._cachedCommonFeatures.length > 0) {
                        // 🚀 PERFORMANCE WIN: High speed array picker
                        const featureTile = this._cachedCommonFeatures[Math.floor(random() * this._cachedCommonFeatures.length)];
                        chunkData[y][x] = featureTile;
                    }
                    // --- SHIPWRECKS (Water & Shorelines) ---
                    else if (featureRoll > 0.0020 && featureRoll < 0.0024) {
                        let isShipwreckSpot = false;
                        
                        // 1. Valid if it's already in the water
                        if (tile === '~' || tile === '≈') {
                            isShipwreckSpot = true; 
                        } 
                        // 2. If it's on land, check if it's on a beach/shoreline
                        else if (['.', 'D', 'd', 'F'].includes(tile)) {
                            // Check the elevation noise 1 tile in every direction to see if it drops below sea level (< 0.35)
                            if (typeof elevationNoise !== 'undefined') {
                                const eN = elevationNoise.noise(worldX / 70, (worldY - 1) / 70, realmOffset);
                                const eS = elevationNoise.noise(worldX / 70, (worldY + 1) / 70, realmOffset);
                                const eE = elevationNoise.noise((worldX + 1) / 70, worldY / 70, realmOffset);
                                const eW = elevationNoise.noise((worldX - 1) / 70, worldY / 70, realmOffset);
                                
                                if (eN < 0.35 || eS < 0.35 || eE < 0.35 || eW < 0.35) {
                                    isShipwreckSpot = true; // It's a shore!
                                }
                            }
                        }

                        if (isShipwreckSpot) {
                            chunkData[y][x] = '🚢';
                        } else {
                            // It rolled the number but wasn't near water, just leave the terrain alone
                            chunkData[y][x] = tile; 
                        }
                    }
                    // --- 6. RIDDLE STATUES ---
                    else if (tile === '.' && featureRoll < 0.00008) {
                        chunkData[y][x] = '?';
                    }
                    // --- 7. GENERIC STRUCTURES ---
                    else if (tile !== '~' && tile !== '≈' && featureRoll < 0.0001) {
                        chunkData[y][x] = '🏛️';
                    }
                    else if (tile !== '~' && tile !== '≈' && featureRoll < 0.0002) {
                        chunkData[y][x] = '⛺';
                    }
                    // --- NIGHT-TIME GHOSTS (Echoes of the Fall) ---
                    else if ((tile === '.' || tile === 'd') && featureRoll > 0.0002 && featureRoll < 0.0004) {
                        // In chunk generation we don't have access to active state time safely, 
                        // so we just place them and let the interaction layer handle night/day rendering
                        chunkData[y][x] = '👻p';
                    }
                    // --- 8. ARCHAEOLOGY SPOTS ---
                    else if (['.', 'd', 'D', 'F'].includes(tile) && featureRoll < (tile === 'd' || tile === 'D' ? 0.0015 : 0.0005)) {
                        chunkData[y][x] = '∴';
                    }
                    else if (tile === 'D' && featureRoll < 0.008) {
                        chunkData[y][x] = '🌴';
                    }
                    else {
                        // --- 9. ENEMY & RESOURCE SPAWNING ---
                        const hostileRoll = random();

                        let spawnChance = 0.0015;
                        if (tile === 'F') spawnChance = 0.0025;
                        if (tile === 'd') spawnChance = 0.0040;
                        if (tile === '^') spawnChance = 0.0020;
                        if (tile === '~') spawnChance = 0.0015; // Sea monsters spawn rate
                        
                        // Increase spawn chances in alternate dimensions!
                        if (realmState !== 0) spawnChance *= 2.0;

                        if (hostileRoll < spawnChance) {
                            // If in realm 0 and dist < 200, effective dist is 0 (safe zone). Else true dist.
                            const effectiveDistSq = (realmState === 0 && distSq < 40000) ? 0 : distSq; 
                            const enemyTile = this.getEnemySpawn(tile, effectiveDistSq, random);

                            // 🚨 BUG FIX: Ensure it stamps the tile cleanly, but does NOT treat it as a hardcoded enemy
                            // The `wakeUpNearbyEnemies` scanner will pick it up organically!
                            if (enemyTile && typeof ENEMY_DATA !== 'undefined' && ENEMY_DATA[enemyTile]) {
                                chunkData[y][x] = enemyTile;
                            } else {
                                chunkData[y][x] = tile;
                            }
                        }
                        // --- 10. RESOURCE FALLBACKS ---
                        else if (tile === '^' && hostileRoll < 0.03) {
                            chunkData[y][x] = '🏚';
                        }
                        else if (tile === 'F' && hostileRoll < 0.03) {
                            chunkData[y][x] = '🌳';
                        }
                        else if (tile === '🌋' && hostileRoll < 0.02) {
                            chunkData[y][x] = '☄️'; // Let Star Metal spawn rarely in Infernal realms!
                        }
                        else {
                            chunkData[y][x] = tile;
                        }
                    }
                }
            }
        }

        // --- ZERO-ALLOCATION SMOOTHING PASS ---
        // Instead of allocating new arrays, we safely modify in place based on cached original neighbors
        // This removes harsh jagged diagonals and turns them into clean blocks, rendering much better in ASCII
        for (let y = 1; y < this.CHUNK_SIZE - 1; y++) {
            for (let x = 1; x < this.CHUNK_SIZE - 1; x++) {
                const currentTile = chunkData[y][x];
                if (!_NATURAL_TERRAIN.has(currentTile)) continue;

                const nN = chunkData[y - 1][x];
                const nS = chunkData[y + 1][x];
                const nW = chunkData[y][x - 1];
                const nE = chunkData[y][x + 1];

                // If 3 adjacent tiles share the same natural terrain type, assimilate to it
                if (_NATURAL_TERRAIN.has(nN)) {
                    if ((nN === nS && nN === nE) || (nN === nS && nN === nW) || (nN === nE && nN === nW)) {
                        chunkData[y][x] = nN;
                        continue;
                    }
                }
                if (_NATURAL_TERRAIN.has(nS) && nS === nE && nS === nW) {
                    chunkData[y][x] = nS;
                }
            }
        }

        this.loadedChunks[chunkKey] = chunkData;
    },

    getTile(worldX, worldY) {
        // PERFORMANCE WIN: Math.floor correctly maps negative coordinates over bitwise shifts
        const chunkX = Math.floor(worldX / this.CHUNK_SIZE);
        const chunkY = Math.floor(worldY / this.CHUNK_SIZE);
        const chunkId = `${chunkX},${chunkY}`;

        const localX = (((worldX % this.CHUNK_SIZE) + this.CHUNK_SIZE) % this.CHUNK_SIZE);
        const localY = (((worldY % this.CHUNK_SIZE) + this.CHUNK_SIZE) % this.CHUNK_SIZE);
        const tileKey = `${localX},${localY}`;
        
        // Always check WorldState first (Diff overrides procedural)
        if (this.worldState[chunkId] && this.worldState[chunkId][tileKey] !== undefined) {
            const val = this.worldState[chunkId][tileKey];
            
            // THE FIX: Check if it's a TTL object, and explicitly hide it if it expired
            if (typeof val === 'object' && val !== null) {
                if (val.expires && Date.now() > val.expires) {
                    return '.'; // Fallback if expired but Firebase hasn't purged it yet
                }
                return val.t;
            }
            return val;
        }
        
        if (!this.loadedChunks[chunkId]) {
            this.generateChunk(chunkX, chunkY);
        }
        
        // 🚨 ROBUSTNESS WIN: Check if the array structure exists before reading the index
        if (this.loadedChunks[chunkId] && this.loadedChunks[chunkId][localY]) {
            return this.loadedChunks[chunkId][localY][localX] || '.';
        }
        
        return '.'; // Absolute fallback
    },
    
    unloadOutOfRangeChunks: function (playerChunkX, playerChunkY) {
        const VIEW_RADIUS_CHUNKS = 3;
        const visibleChunkIds = new Set();
        
        for (let y = -VIEW_RADIUS_CHUNKS; y <= VIEW_RADIUS_CHUNKS; y++) {
            for (let x = -VIEW_RADIUS_CHUNKS; x <= VIEW_RADIUS_CHUNKS; x++) {
                visibleChunkIds.add(`${playerChunkX + x},${playerChunkY + y}`);
            }
        }

        // PERFORMANCE WIN & MEMORY LEAK PREVENTION: 
        // Only delete the data from memory, but do NOT delete the worldStateListeners reference 
        // unless you actually unsubscribe the listener!
        if (typeof worldStateListeners !== 'undefined') {
            for (const chunkId in worldStateListeners) {
                if (!visibleChunkIds.has(chunkId)) {
                    // Call the unsubscribe function to sever the Firebase connection
                    worldStateListeners[chunkId]();
                    delete worldStateListeners[chunkId];

                    // Free the memory locally
                    if (this.loadedChunks[chunkId]) delete this.loadedChunks[chunkId];
                    if (this.worldState[chunkId]) delete this.worldState[chunkId];
                }
            }
        }
    }
};

// --- SPATIAL PARTITIONING HELPERS ---
const SPATIAL_CHUNK_SIZE = 16; 

// THE FIX: Using Math.floor directly correctly maps negative coordinates into distinct buckets!
function getSpatialKey(x, y) {
    const cx = Math.floor(x / SPATIAL_CHUNK_SIZE);
    const cy = Math.floor(y / SPATIAL_CHUNK_SIZE);
    return `${cx},${cy}`;
}

function updateSpatialMap(enemyId, oldX, oldY, newX, newY) {
    // 1. Remove from old bucket if it exists
    if (oldX !== null && oldY !== null && oldX !== undefined && oldY !== undefined) {
        const oldKey = getSpatialKey(oldX, oldY);
        if (typeof gameState !== 'undefined' && gameState.enemySpatialMap && gameState.enemySpatialMap.has(oldKey)) {
            const set = gameState.enemySpatialMap.get(oldKey);
            set.delete(enemyId);
            if (set.size === 0) gameState.enemySpatialMap.delete(oldKey); 
        }
    }

    // 2. Add to new bucket
    if (newX !== null && newY !== null && newX !== undefined && newY !== undefined) {
        const newKey = getSpatialKey(newX, newY);
        if (typeof gameState !== 'undefined' && gameState.enemySpatialMap) {
            if (!gameState.enemySpatialMap.has(newKey)) {
                gameState.enemySpatialMap.set(newKey, new Set());
            }
            gameState.enemySpatialMap.get(newKey).add(enemyId);
        }
    }
}

// --- END OF FILE world.js ---
