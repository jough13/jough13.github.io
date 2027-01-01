// --- START OF FILE worldmap.js ---

// ==========================================
// WORLD MAP SYSTEM & SETTINGS
// ==========================================

const mapModal = document.getElementById('mapModal');
const worldMapCanvas = document.getElementById('worldMapCanvas');
const worldMapCtx = worldMapCanvas ? worldMapCanvas.getContext('2d', { alpha: false }) : null;
const mapCoordsDisplay = document.getElementById('mapCoords');

const _MAP_TWO_PI = Math.PI * 2;

// Settings & State
let currentMapScale = 4;
let targetMapScale = 4;
const MAP_CHUNK_SIZE = 16;

let mapCamera = { x: 0, y: 0 };
let targetMapCamera = { x: 0, y: 0 };

let isDraggingMap = false;
let lastMouseX = 0;
let lastMouseY = 0;
let hoverWorldX = null;
let hoverWorldY = null;
let mapAnimFrame = null;
let lastMapTouchTime = 0;

// --- MINIMAP CACHE (With Device-Aware VRAM Limits) ---
const mapChunkCache = new Map();
const MAX_CACHED_CHUNKS = window.innerWidth <= 1024 ? 150 : 500;

// Pre-compiled RGB Arrays (Zero hex-parsing inside 16x16 chunk loops)
const MAP_COLORS = Object.freeze({
    WHITE: [248, 250, 252, 255],
    DARK_RED: [153, 27, 27, 255],
    CAVE: [15, 23, 42, 255],
    MAGIC: [168, 85, 247, 255],
    BUILT: [156, 163, 175, 255],
    RED: [239, 68, 68, 255],
    DIG: [133, 77, 14, 255],
    DEEP_WATER: [30, 58, 138, 255],
    VOLCANO: [234, 88, 12, 255],
    TEMPLE: [2, 132, 199, 255],
    FLOTSAM: [250, 204, 21, 255],
    MOONBLOOM: [244, 114, 182, 255],
    STAR: [56, 189, 248, 255],
    SHALLOW: [59, 130, 246, 255],
    SWAMP: [66, 32, 6, 255],
    MOUNTAIN: [87, 83, 78, 255],
    DEADLANDS: [45, 45, 45, 255],
    DESERT: [253, 224, 71, 255],
    FOREST: [20, 83, 45, 255],
    PLAINS: [34, 197, 94, 255],
    CRYSTAL: [34, 211, 238, 255],
    FUNGAL: [126, 34, 206, 255],
    UNDERWORLD_WALL: [30, 41, 59, 255],
    SKY_VOID: [12, 74, 110, 255],
    EMPTY: [0, 0, 0, 0],

    ELDER_TREE: [6, 78, 59, 255],
    FAIRY_RING: [217, 70, 239, 255],
    CLOCKWORK: [180, 83, 9, 255],
    MINE: [68, 64, 60, 255],
    VOID: [46, 2, 73, 255],
    ICE: [186, 230, 253, 255],
    BARD: [250, 204, 21, 255],
    LOST_CITY: [234, 179, 8, 255],
    BLOOD_ALTAR: [153, 27, 27, 255],
    RADIANT_SPRING: [34, 211, 238, 255]
});

// Exposed on window so all expansions can register custom minimap tile colors!
window.TILE_COLOR_MAP = window.TILE_COLOR_MAP || Object.create(null);
Object.assign(window.TILE_COLOR_MAP, {
    // Natural Biomes (O(1) lookup avoids 256 Perlin noise calls per chunk)
    '.': MAP_COLORS.PLAINS,
    'F': MAP_COLORS.FOREST,
    '🌲': MAP_COLORS.FOREST,
    'D': MAP_COLORS.DESERT,
    'd': MAP_COLORS.DEADLANDS,
    '^': MAP_COLORS.MOUNTAIN,
    '≈': MAP_COLORS.SWAMP,
    '~': MAP_COLORS.DEEP_WATER,
    '🍄': MAP_COLORS.FUNGAL,
    '▓': MAP_COLORS.UNDERWORLD_WALL,
    '☁️': MAP_COLORS.WHITE,
    ' ': MAP_COLORS.SKY_VOID,

    // Landmarks & Features
    'V': MAP_COLORS.WHITE, '🏰': MAP_COLORS.WHITE, '♛': MAP_COLORS.WHITE, '🏛️': MAP_COLORS.WHITE, '🚪': MAP_COLORS.WHITE, '🎓': MAP_COLORS.WHITE,
    '🕍': MAP_COLORS.DARK_RED,
    '⛰': MAP_COLORS.CAVE, '♣': MAP_COLORS.CAVE, '🏝️': MAP_COLORS.CAVE,
    '#': MAP_COLORS.MAGIC, '|': MAP_COLORS.MAGIC, '⛩️': MAP_COLORS.MAGIC, '⛲': MAP_COLORS.MAGIC, '✨': MAP_COLORS.MAGIC, '💬': MAP_COLORS.MAGIC,
    '🧱': MAP_COLORS.BUILT, '▤': MAP_COLORS.BUILT, '=': MAP_COLORS.BUILT, '+': MAP_COLORS.BUILT, '☒': MAP_COLORS.BUILT, '⛺': MAP_COLORS.BUILT,
    'c': MAP_COLORS.RED, '⛵': MAP_COLORS.RED,
    '∴': MAP_COLORS.DIG,
    '🧊': MAP_COLORS.ICE, '❄️': MAP_COLORS.ICE,
    '💎c': MAP_COLORS.CRYSTAL,
    '🏛️c': MAP_COLORS.LOST_CITY,
    '🩸a': MAP_COLORS.BLOOD_ALTAR,
    '⛲r': MAP_COLORS.RADIANT_SPRING,
    '🎵': MAP_COLORS.BARD, '🗡️r': MAP_COLORS.BARD,
    '⚙️g': MAP_COLORS.VOLCANO, '🌋': MAP_COLORS.VOLCANO,
    '🦹': MAP_COLORS.MAGIC, '🪦m': MAP_COLORS.MAGIC,
    '🤺w': MAP_COLORS.SHALLOW,
    '🛕': MAP_COLORS.TEMPLE,
    '🛟': MAP_COLORS.FLOTSAM, '🚢': MAP_COLORS.FLOTSAM,
    '🌺': MAP_COLORS.MOONBLOOM,
    '☄️': MAP_COLORS.STAR, '🌠': MAP_COLORS.STAR,
    '🌳e': MAP_COLORS.ELDER_TREE,
    '🍄r': MAP_COLORS.FAIRY_RING,
    '⚙️d': MAP_COLORS.CLOCKWORK,
    '⛰️m': MAP_COLORS.MINE,
    'Ω': MAP_COLORS.VOID, '🕳️': MAP_COLORS.VOID,

    // Expansion Tiles
    '🚷': MAP_COLORS.BUILT, '🛎️': MAP_COLORS.BUILT, '🏠': MAP_COLORS.BUILT, '⚒️t': MAP_COLORS.BUILT, '👩‍🌾': MAP_COLORS.BUILT, '🎸': MAP_COLORS.BARD,
    '🗼': MAP_COLORS.VOID, '📊': MAP_COLORS.BUILT, '🧞': MAP_COLORS.MAGIC, '🚪r': MAP_COLORS.MAGIC, '🩸r': MAP_COLORS.BLOOD_ALTAR, '🌀r': MAP_COLORS.MAGIC, '📦r': MAP_COLORS.FLOTSAM,
    '🐾': MAP_COLORS.DESERT, '🥩d': MAP_COLORS.RED, '🥩v': MAP_COLORS.MAGIC, '🥩b': MAP_COLORS.MOUNTAIN, '🥩s': MAP_COLORS.FOREST,
    '🐉L': MAP_COLORS.RED, '👁️L': MAP_COLORS.VOID, '🦍L': MAP_COLORS.MOUNTAIN, '🕸️L': MAP_COLORS.FOREST,
    '💎n': MAP_COLORS.CRYSTAL, '🛒b': MAP_COLORS.BUILT,
    '⚓c': MAP_COLORS.MOUNTAIN, '🚢g': MAP_COLORS.CAVE,
    '🕸️b': MAP_COLORS.CAVE, '🌲h': MAP_COLORS.FOREST, '🧊c': MAP_COLORS.ICE, '🔥s': MAP_COLORS.RED, '🏝️g': MAP_COLORS.SHALLOW, '🏰r': MAP_COLORS.CAVE,
    '🕍c': MAP_COLORS.DARK_RED, '🌠e': MAP_COLORS.STAR, '⛺e': MAP_COLORS.BUILT, '🛒d': MAP_COLORS.BUILT,
    '🏰g': MAP_COLORS.BUILT,
    '🛤️': MAP_COLORS.BUILT, '🛒': MAP_COLORS.BUILT
});

function getCachedMapChunk(cx, cy) {
    const key = `${cx},${cy}`;

    if (mapChunkCache.has(key)) {
        // LRU touch: keep active viewport chunks at the tail of insertion order
        const canvas = mapChunkCache.get(key);
        mapChunkCache.delete(key);
        mapChunkCache.set(key, canvas);
        return canvas;
    }

    if (mapChunkCache.size >= MAX_CACHED_CHUNKS) {
        const oldestKey = mapChunkCache.keys().next().value;
        const oldCanvas = mapChunkCache.get(oldestKey);
        if (oldCanvas) {
            oldCanvas.width = 0;
            oldCanvas.height = 0;
        }
        mapChunkCache.delete(oldestKey);
    }

    const c = document.createElement('canvas');
    c.width = MAP_CHUNK_SIZE;
    c.height = MAP_CHUNK_SIZE;
    const ctx = c.getContext('2d', { alpha: false });

    const imgData = ctx.createImageData(MAP_CHUNK_SIZE, MAP_CHUNK_SIZE);
    const data = imgData.data;

    for (let y = 0; y < MAP_CHUNK_SIZE; y++) {
        for (let x = 0; x < MAP_CHUNK_SIZE; x++) {
            const worldX = cx * MAP_CHUNK_SIZE + x;
            const worldY = cy * MAP_CHUNK_SIZE + y;
            const colorRGBA = getTileColorForMap(worldX, worldY);

            const index = (y * MAP_CHUNK_SIZE + x) * 4;
            data[index] = colorRGBA[0];
            data[index + 1] = colorRGBA[1];
            data[index + 2] = colorRGBA[2];
            data[index + 3] = colorRGBA[3];
        }
    }

    ctx.putImageData(imgData, 0, 0);
    mapChunkCache.set(key, c);
    return c;
}

function getTileColorForMap(worldX, worldY) {
    const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(worldX, worldY) : '.';

    // O(1) Fast-path for both landmarks and natural terrain tiles
    if (window.TILE_COLOR_MAP[tile]) return window.TILE_COLOR_MAP[tile];

    // Fallback to Perlin noise only for unmapped tiles (e.g. dropped loot or mod items)
    const realmOffset = (typeof gameState !== 'undefined' && gameState.currentRealm) ? gameState.currentRealm * 100 : 0;
    const elev = typeof elevationNoise !== 'undefined' ? elevationNoise.noise(worldX / 70, worldY / 70, realmOffset) : 0.5;
    const moist = typeof moistureNoise !== 'undefined' ? moistureNoise.noise(worldX / 50, worldY / 50, realmOffset) : 0.5;

    if (elev < 0.35) return MAP_COLORS.SHALLOW;
    if (elev < 0.4 && moist > 0.7) return MAP_COLORS.SWAMP;
    if (elev > 0.8) return MAP_COLORS.MOUNTAIN;
    if (elev > 0.6 && moist < 0.3) return MAP_COLORS.DEADLANDS;
    if (moist < 0.15) return MAP_COLORS.DESERT;
    if (moist > 0.55) return MAP_COLORS.FOREST;
    return MAP_COLORS.PLAINS;
}

// Exposed on window so ExpansionManager can invalidate on hot-load!
window._mapTileNameCache = window._mapTileNameCache || new Map();

function getMapTileName(x, y) {
    if (typeof x !== 'number' || isNaN(x) || typeof y !== 'number' || isNaN(y)) {
        return "Uncharted Wilderness";
    }

    const chunkId = `${Math.floor(x / MAP_CHUNK_SIZE)},${Math.floor(y / MAP_CHUNK_SIZE)}`;

    if (typeof gameState !== 'undefined' && gameState.exploredChunks && !gameState.exploredChunks.has(chunkId)) {
        if (gameState.currentRealm !== 0 && gameState.currentRealm) return "Unknown Dimensional Void";
        const distSq = (x * x) + (y * y);
        if (distSq > 2250000) return "The Deep Uncharted";
        return "Uncharted Wilderness";
    }

    const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(x, y) : '.';

    if (window._mapTileNameCache.has(tile)) return window._mapTileNameCache.get(tile);

    if (typeof TILE_DATA !== 'undefined' && TILE_DATA[tile] && TILE_DATA[tile].name) {
        window._mapTileNameCache.set(tile, TILE_DATA[tile].name);
        return TILE_DATA[tile].name;
    }

    const names = {
        'V': "Safe Haven (The Last Settlement)", '🏰': "Fallen Castle Ruins", '♛': "The Grand Fortress",
        '🛕': "Sunken Abyssal Temple", '🌋': "Infernal Volcanic Island",
        '⛰': "Dark Cavern Entrance", '🌳e': "Ancient Elder Tree",
        '🍄r': "Fae Territory (Fairy Ring)", '⚙️d': "Clockwork Vault (Second Age)",
        '⛰️m': "Abandoned Dwarven Mines", 'Ω': "Tear in the Firmament (Void Rift)",
        '🕳️': "Abyssal Chasm (Underworld Entrance)", '🚢': "Barnacle-Encrusted Shipwreck",
        '🛟': "Ocean Flotsam", '🌺': "Rare Moonbloom Patch", '☄️': "Star-Metal Crater",
        '🌠': "Smoking Meteorite",
        'F': "Dense Overgrown Forest", 'D': "Scorching Sand Dunes", 'd': "Ashen Deadlands",
        '^': "Impassable Mountain Peaks", '~': "The Deep Ocean", '≈': "Fetid Swamp Waters",
        '.': "Open Plains", '#': "Magical Leyline Waystone", '🗺️': "Cartographer's Guild Station",
        '🧊': "Slippery Glacial Ice", '❄️': "Deep Tundra Snow", '🌲': "Frozen Pine Forest",
        '💎c': "Crystalline Spires", '🍄': "Towering Fungal Jungle", '🕸': "Infested Spider Nest",
        '⛺k': "Abandoned Campfire", '⚰️': "Forgotten Grave", '?': "Whispering Statue",
        '|': "Ancient Obelisk", '⛲': "Wishing Well", '⛩️': "Ruined Shrine",
        '🎵': "Wandering Bard", '⛺a': "Abandoned Campsite", '🕍': "Dark Castle Ruins",
        '🏛️c': "The Lost City of the Sands", '🩸a': "Altar of Blood",
        '🤺w': "Wounded Knight", '🦹': "Shady Smuggler",
        '🗡️r': "Sword in the Stone", '⛲r': "Radiant Spring",
        '⚙️g': "Fallen Titan", '🪦m': "Whispering Monolith",
        '🚷': "Caged Prisoner", '🛎️': "Town Bell", '🏠': "Cozy House", '⚒️t': "Town Blacksmith", '👩‍🌾': "Camp Botanist", '🎸': "Camp Bard",
        '🗼': "The Infinite Spire", '📊': "Spire Leaderboard", '🧞': "Spire Vendor", '🚪r': "Raid Exit", '🩸r': "Summoning Altar", '🌀r': "Vanguard Portal", '📦r': "Vanguard Cache",
        '🐾': "Monster Tracks", '🥩d': "Slain Drake", '🥩v': "Slain Void Terror", '🥩b': "Slain Behemoth", '🥩s': "Slain Broodmother",
        '🐉L': "Scorched Roost", '👁️L': "Tear in Reality", '🦍L': "Shattered Cavern", '🕸️L': "Infested Burrow",
        '💎n': "Gemstone Vein", '🛒b': "Overturned Cart",
        '⚓c': "Pirate Cove", '🚢g': "Derelict Galleon",
        '🕸️b': "Spider Burrow", '🌲h': "Hollowed Elder Tree", '🧊c': "Glacial Crevasse", '🔥s': "Scorched Sinkhole", '🏝️g': "Oasis Grotto", '🏰r': "Forgotten Cellar",
        '🕍c': "Cultist Outpost", '🌠e': "Strange Crater", '⛺e': "Royal Emissary Camp", '🛒d': "Dwarven Steam-Cart",
        '🏰g': "Guild Stronghold",
        '🛤️': "Minecart Track", '🛒': "Minecart"
    };

    if (names[tile]) {
        window._mapTileNameCache.set(tile, names[tile]);
        return names[tile];
    }
    if (['🧱', '=', '+', '☒', '▤'].includes(tile)) {
        window._mapTileNameCache.set(tile, "Man-Made Structure");
        return "Man-Made Structure";
    }

    window._mapTileNameCache.set(tile, "Explored Wilderness");
    return "Explored Wilderness";
}

function openWorldMap() {
    if (!mapModal || !worldMapCanvas || !worldMapCtx) return;

    mapChunkCache.forEach(c => { c.width = 0; c.height = 0; });
    mapChunkCache.clear();
    window._canvasTooltipCache = null;
    _lastMapCoordsHTML = "";

    mapModal.classList.remove('hidden');

    if (typeof gameState === 'undefined' || !gameState.player) return;

    mapCamera.x = gameState.player.x;
    mapCamera.y = gameState.player.y;
    targetMapCamera.x = gameState.player.x;
    targetMapCamera.y = gameState.player.y;
    targetMapScale = currentMapScale;

    if (typeof updateExploration === 'function') updateExploration();
    fitMapCanvasToContainer();

    if (!mapAnimFrame) mapLoop();
    if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();
}

function closeWorldMap() {
    if (mapModal) mapModal.classList.add('hidden');
    if (mapAnimFrame) {
        cancelAnimationFrame(mapAnimFrame);
        mapAnimFrame = null;
    }

    mapChunkCache.forEach(c => { c.width = 0; c.height = 0; });
    mapChunkCache.clear();

    if (worldMapCanvas) {
        worldMapCanvas.width = 0;
        worldMapCanvas.height = 0;
    }

    if (typeof chunkManager !== 'undefined' && chunkManager.unloadOutOfRangeChunks && typeof gameState !== 'undefined' && gameState.player) {
        const currentChunkX = Math.floor(gameState.player.x / MAP_CHUNK_SIZE);
        const currentChunkY = Math.floor(gameState.player.y / MAP_CHUNK_SIZE);
        chunkManager.unloadOutOfRangeChunks(currentChunkX, currentChunkY);
    }
}

function fitMapCanvasToContainer() {
    if (!worldMapCanvas || !worldMapCtx) return;
    const container = worldMapCanvas.parentElement;
    if (container && container.clientWidth > 0 && container.clientHeight > 0) {
        const dpr = window.devicePixelRatio || 1;
        worldMapCanvas.width = container.clientWidth * dpr;
        worldMapCanvas.height = container.clientHeight * dpr;

        worldMapCanvas.style.width = `${container.clientWidth}px`;
        worldMapCanvas.style.height = `${container.clientHeight}px`;

        worldMapCtx.setTransform(1, 0, 0, 1, 0, 0);
        worldMapCtx.scale(dpr, dpr);
    }
}

// --- RENDERING LOOP ---
function mapLoop() {
    if (!mapModal || mapModal.classList.contains('hidden')) {
        mapAnimFrame = null;
        return;
    }

    currentMapScale += (targetMapScale - currentMapScale) * 0.3;
    if (!isDraggingMap) {
        mapCamera.x += (targetMapCamera.x - mapCamera.x) * 0.2;
        mapCamera.y += (targetMapCamera.y - mapCamera.y) * 0.2;
    }

    renderWorldMap();
    mapAnimFrame = requestAnimationFrame(mapLoop);
}

function renderWorldMap() {
    if (!worldMapCanvas || !worldMapCtx || typeof gameState === 'undefined' || !gameState.player || !gameState.exploredChunks) return;

    const logicalWidth = worldMapCanvas.clientWidth;
    const logicalHeight = worldMapCanvas.clientHeight;
    if (logicalWidth <= 0 || logicalHeight <= 0) return;

    const cullingPad = 50;

    // Thematic Cartography Background
    worldMapCtx.fillStyle = '#e7e5e4';
    worldMapCtx.fillRect(0, 0, logicalWidth, logicalHeight);
    worldMapCtx.imageSmoothingEnabled = false;

    // Panning cartography grid
    worldMapCtx.strokeStyle = 'rgba(0, 0, 0, 0.05)';
    worldMapCtx.lineWidth = 1;
    const gridSpacing = 50;
    const gridOffset_X = (mapCamera.x * currentMapScale) % gridSpacing;
    const gridOffset_Y = (mapCamera.y * currentMapScale) % gridSpacing;

    worldMapCtx.beginPath();
    for (let x = -gridOffset_X; x < logicalWidth; x += gridSpacing) {
        worldMapCtx.moveTo(x, 0);
        worldMapCtx.lineTo(x, logicalHeight);
    }
    for (let y = -gridOffset_Y; y < logicalHeight; y += gridSpacing) {
        worldMapCtx.moveTo(0, y);
        worldMapCtx.lineTo(logicalWidth, y);
    }
    worldMapCtx.stroke();

    const centerX = Math.floor(logicalWidth / 2);
    const centerY = Math.floor(logicalHeight / 2);
    const chunkSizeOnScreen = MAP_CHUNK_SIZE * currentMapScale;
    const now = Date.now();

    // O(Visible) Chunk Rendering
    const startChunkX = Math.floor((mapCamera.x - (logicalWidth / 2) / currentMapScale) / MAP_CHUNK_SIZE);
    const endChunkX = Math.floor((mapCamera.x + (logicalWidth / 2) / currentMapScale) / MAP_CHUNK_SIZE);
    const startChunkY = Math.floor((mapCamera.y - (logicalHeight / 2) / currentMapScale) / MAP_CHUNK_SIZE);
    const endChunkY = Math.floor((mapCamera.y + (logicalHeight / 2) / currentMapScale) / MAP_CHUNK_SIZE);

    for (let cy = startChunkY; cy <= endChunkY; cy++) {
        for (let cx = startChunkX; cx <= endChunkX; cx++) {
            const chunkId = `${cx},${cy}`;
            if (!gameState.exploredChunks.has(chunkId)) continue;

            const chunkWorldX = cx * MAP_CHUNK_SIZE;
            const chunkWorldY = cy * MAP_CHUNK_SIZE;

            const screenX = Math.floor((chunkWorldX - mapCamera.x) * currentMapScale + centerX);
            const screenY = Math.floor((chunkWorldY - mapCamera.y) * currentMapScale + centerY);

            const chunkCanvas = getCachedMapChunk(cx, cy);
            if (chunkCanvas) {
                worldMapCtx.drawImage(chunkCanvas, screenX, screenY, chunkSizeOnScreen, chunkSizeOnScreen);
            }

            worldMapCtx.strokeStyle = 'rgba(0, 0, 0, 0.15)';
            worldMapCtx.lineWidth = 1;
            worldMapCtx.strokeRect(screenX, screenY, chunkSizeOnScreen, chunkSizeOnScreen);

            if (currentMapScale >= 10) {
                worldMapCtx.beginPath();
                worldMapCtx.strokeStyle = 'rgba(0, 0, 0, 0.05)';
                for (let i = 1; i < MAP_CHUNK_SIZE; i++) {
                    worldMapCtx.moveTo(screenX + i * currentMapScale, screenY);
                    worldMapCtx.lineTo(screenX + i * currentMapScale, screenY + chunkSizeOnScreen);
                    worldMapCtx.moveTo(screenX, screenY + i * currentMapScale);
                    worldMapCtx.lineTo(screenX + chunkSizeOnScreen, screenY + i * currentMapScale);
                }
                worldMapCtx.stroke();
            }

            // Cartographer's Flourishes (Sea Monsters)
            if (currentMapScale < 12) {
                const seed = typeof stringToSeed === 'function' ? stringToSeed(`decor_${cx}_${cy}`) : cx * cy;
                const random = typeof Alea === 'function' ? Alea(seed) : () => 0.5;

                if (random() < 0.04) {
                    const decorType = random();
                    let icon = '🦑';
                    if (decorType < 0.2) icon = '🐋';
                    else if (decorType < 0.4) icon = '⛵';
                    else if (decorType < 0.5) icon = '🐉';
                    else if (decorType < 0.6) icon = '🏴‍☠️';
                    else if (decorType < 0.75) icon = '🧜‍♀️';
                    else icon = '👁️';

                    const centerWorldX = cx * MAP_CHUNK_SIZE + 8;
                    const centerWorldY = cy * MAP_CHUNK_SIZE + 8;
                    const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(centerWorldX, centerWorldY) : '.';

                    if (tile === '~') {
                        worldMapCtx.fillStyle = icon === '👁️' ? 'rgba(239, 68, 68, 0.3)' : 'rgba(255, 255, 255, 0.2)';
                        worldMapCtx.font = `${currentMapScale * 8}px monospace`;
                        worldMapCtx.textAlign = 'center';
                        worldMapCtx.textBaseline = 'middle';
                        worldMapCtx.fillText(icon, screenX + chunkSizeOnScreen / 2, screenY + chunkSizeOnScreen / 2);
                    }
                }
            }
        }
    }

    // Dynamic Map Weather Overlay
    if (gameState.weather !== 'clear') {
        let overlayColor = 'transparent';
        if (gameState.weather === 'rain') overlayColor = 'rgba(0, 0, 50, 0.15)';
        else if (gameState.weather === 'storm') overlayColor = 'rgba(10, 10, 30, 0.25)';
        else if (gameState.weather === 'snow') overlayColor = 'rgba(255, 255, 255, 0.2)';
        else if (gameState.weather === 'fog') overlayColor = 'rgba(200, 200, 200, 0.3)';

        worldMapCtx.fillStyle = overlayColor;
        worldMapCtx.fillRect(0, 0, logicalWidth, logicalHeight);
    }

    // Dynamic Region Watermarks
    const regSize = typeof REGION_SIZE !== 'undefined' ? REGION_SIZE : 160;
    const startWorldX = (0 - centerX) / currentMapScale + mapCamera.x;
    const endWorldX = (logicalWidth - centerX) / currentMapScale + mapCamera.x;
    const startWorldY = (0 - centerY) / currentMapScale + mapCamera.y;
    const endWorldY = (logicalHeight - centerY) / currentMapScale + mapCamera.y;

    const startRegX = Math.floor(startWorldX / regSize);
    const endRegX = Math.floor(endWorldX / regSize);
    const startRegY = Math.floor(startWorldY / regSize);
    const endRegY = Math.floor(endWorldY / regSize);

    const playerRegX = Math.floor(gameState.player.x / regSize);
    const playerRegY = Math.floor(gameState.player.y / regSize);

    worldMapCtx.font = `italic bold ${Math.max(16, currentMapScale * 6)}px "Uncial Antiqua", serif, cursive`;
    worldMapCtx.textAlign = 'center';
    worldMapCtx.textBaseline = 'middle';

    for (let ry = startRegY; ry <= endRegY; ry++) {
        for (let rx = startRegX; rx <= endRegX; rx++) {
            const centerChunkX = Math.floor((rx * regSize + (regSize / 2)) / MAP_CHUNK_SIZE);
            const centerChunkY = Math.floor((ry * regSize + (regSize / 2)) / MAP_CHUNK_SIZE);
            const centerChunkId = `${centerChunkX},${centerChunkY}`;

            if (gameState.exploredChunks.has(centerChunkId)) {
                const regName = typeof getRegionName === 'function' ? getRegionName(rx, ry) : "Wilderness";
                const regScreenX = ((rx * regSize + (regSize / 2)) - mapCamera.x) * currentMapScale + centerX;
                const regScreenY = ((ry * regSize + (regSize / 2)) - mapCamera.y) * currentMapScale + centerY;

                const isCurrentRegion = (rx === playerRegX && ry === playerRegY);
                if (isCurrentRegion) {
                    const pulse = (Math.sin(now / 400) + 1) / 2;
                    worldMapCtx.fillStyle = `rgba(217, 119, 6, ${0.4 + (pulse * 0.2)})`;
                    worldMapCtx.shadowColor = 'rgba(250, 204, 21, 0.5)';
                    worldMapCtx.shadowBlur = 10;
                } else {
                    worldMapCtx.fillStyle = 'rgba(0, 0, 0, 0.25)';
                    worldMapCtx.shadowBlur = 0;
                }

                worldMapCtx.save();
                worldMapCtx.translate(regScreenX, regScreenY);
                worldMapCtx.rotate(-0.15);
                worldMapCtx.fillText(regName, 0, 0);
                worldMapCtx.restore();

                worldMapCtx.shadowBlur = 0;
            }
        }
    }

    // THE LEYLINE NETWORK
    if (gameState.player.unlockedWaypoints && gameState.player.unlockedWaypoints.length > 0) {
        worldMapCtx.strokeStyle = 'rgba(168, 85, 247, 0.8)';
        worldMapCtx.lineWidth = Math.max(1.5, currentMapScale * 0.2);
        worldMapCtx.shadowColor = 'rgba(168, 85, 247, 0.8)';
        worldMapCtx.shadowBlur = 8;

        worldMapCtx.setLineDash([12 * currentMapScale, 6 * currentMapScale]);
        worldMapCtx.lineDashOffset = -(now / 30) % 1000;

        worldMapCtx.beginPath();
        const vX = (0 - mapCamera.x) * currentMapScale + centerX;
        const vY = (0 - mapCamera.y) * currentMapScale + centerY;

        gameState.player.unlockedWaypoints.forEach(wp => {
            if (wp && (wp.x !== 0 || wp.y !== 0)) {
                const screenX = (wp.x - mapCamera.x) * currentMapScale + centerX;
                const screenY = (wp.y - mapCamera.y) * currentMapScale + centerY;

                if ((vX >= -cullingPad && vX <= logicalWidth + cullingPad && vY >= -cullingPad && vY <= logicalHeight + cullingPad) ||
                    (screenX >= -cullingPad && screenX <= logicalWidth + cullingPad && screenY >= -cullingPad && screenY <= logicalHeight + cullingPad)) {
                    worldMapCtx.moveTo(vX, vY);
                    worldMapCtx.lineTo(screenX, screenY);
                }
            }
        });
        worldMapCtx.stroke();

        worldMapCtx.setLineDash([]);
        worldMapCtx.shadowBlur = 0;
    }

    worldMapCtx.font = `bold ${Math.max(14, currentMapScale * 2)}px monospace`;
    worldMapCtx.textAlign = 'center';
    worldMapCtx.textBaseline = 'middle';

    // Custom Player Pins
    if (gameState.player.customPins && gameState.player.customPins.length > 0) {
        const pinBob = Math.sin(now / 150) * (currentMapScale * 0.15);

        gameState.player.customPins.forEach(pin => {
            if (!pin) return;
            const screenX = (pin.x - mapCamera.x) * currentMapScale + centerX;
            const screenY = (pin.y - mapCamera.y) * currentMapScale + centerY;

            if (screenX >= -cullingPad && screenX <= logicalWidth + cullingPad && screenY >= -cullingPad && screenY <= logicalHeight + cullingPad) {
                worldMapCtx.fillStyle = 'rgba(0,0,0,0.8)';
                worldMapCtx.fillText('📌', screenX + currentMapScale / 2, (screenY + currentMapScale / 2) + 2 + pinBob);

                worldMapCtx.fillStyle = '#ffffff';
                worldMapCtx.fillText('📌', screenX + currentMapScale / 2, screenY + currentMapScale / 2 + pinBob);

                if (hoverWorldX !== null && hoverWorldY !== null && Math.abs(pin.x - hoverWorldX) < 2 && Math.abs(pin.y - hoverWorldY) < 2) {
                    const pulse = (Math.sin(now / 150) + 1) / 2;
                    worldMapCtx.strokeStyle = 'rgba(239, 68, 68, 0.8)';
                    worldMapCtx.lineWidth = 2;
                    worldMapCtx.beginPath();
                    worldMapCtx.arc(screenX + currentMapScale / 2, screenY + currentMapScale / 2 + pinBob, currentMapScale * 2 + (pulse * 8), 0, _MAP_TWO_PI);
                    worldMapCtx.stroke();
                }
            }
        });
    }

    // Unlocked Waystones
    if (gameState.player.unlockedWaypoints && gameState.player.unlockedWaypoints.length > 0) {
        const wpPulse = (Math.sin(now / 200) + 1) / 2;
        worldMapCtx.fillStyle = '#a855f7';
        worldMapCtx.globalAlpha = 0.6 + wpPulse * 0.4;

        worldMapCtx.beginPath();
        gameState.player.unlockedWaypoints.forEach(wp => {
            if (!wp) return;
            const screenX = (wp.x - mapCamera.x) * currentMapScale + centerX;
            const screenY = (wp.y - mapCamera.y) * currentMapScale + centerY;

            if (screenX >= -cullingPad && screenX <= logicalWidth + cullingPad && screenY >= -cullingPad && screenY <= logicalHeight + cullingPad) {
                worldMapCtx.moveTo(screenX + currentMapScale / 2, screenY + currentMapScale / 2);
                worldMapCtx.arc(screenX + currentMapScale / 2, screenY + currentMapScale / 2, currentMapScale * 1.5, 0, _MAP_TWO_PI);

                if (hoverWorldX !== null && hoverWorldY !== null && wp.x === hoverWorldX && wp.y === hoverWorldY) {
                    worldMapCtx.save();
                    worldMapCtx.strokeStyle = 'rgba(168, 85, 247, 0.9)';
                    worldMapCtx.lineWidth = 2;
                    worldMapCtx.beginPath();
                    worldMapCtx.arc(screenX + currentMapScale / 2, screenY + currentMapScale / 2, currentMapScale * 2 + (wpPulse * 10), 0, _MAP_TWO_PI);
                    worldMapCtx.stroke();
                    worldMapCtx.restore();
                }
            }
        });
        worldMapCtx.fill();
        worldMapCtx.globalAlpha = 1.0;
    }

    // Discovered POIs
    if (gameState.player.discoveredPOIs && gameState.player.discoveredPOIs.length > 0) {
        worldMapCtx.font = `bold ${Math.max(10, currentMapScale * 1.5)}px monospace`;
        const bobY = Math.sin(now / 300) * (currentMapScale * 0.2);

        worldMapCtx.fillStyle = 'rgba(0,0,0,0.5)';
        worldMapCtx.beginPath();
        gameState.player.discoveredPOIs.forEach(poi => {
            if (!poi) return;
            const screenX = (poi.x - mapCamera.x) * currentMapScale + centerX;
            const screenY = (poi.y - mapCamera.y) * currentMapScale + centerY;
            if (screenX >= -cullingPad && screenX <= logicalWidth + cullingPad && screenY >= -cullingPad && screenY <= logicalHeight + cullingPad) {
                worldMapCtx.moveTo(screenX + currentMapScale / 2, screenY + currentMapScale / 2);
                worldMapCtx.arc(screenX + currentMapScale / 2, screenY + currentMapScale / 2, currentMapScale, 0, _MAP_TWO_PI);
            }
        });
        worldMapCtx.fill();

        worldMapCtx.fillStyle = '#ffffff';
        gameState.player.discoveredPOIs.forEach(poi => {
            if (!poi) return;
            const screenX = (poi.x - mapCamera.x) * currentMapScale + centerX;
            const screenY = (poi.y - mapCamera.y) * currentMapScale + centerY;
            if (screenX >= -cullingPad && screenX <= logicalWidth + cullingPad && screenY >= -cullingPad && screenY <= logicalHeight + cullingPad) {
                worldMapCtx.fillText(poi.icon, screenX + currentMapScale / 2, screenY + currentMapScale / 2 + bobY);
            }
        });
    }

    // Active Treasure
    if (gameState.activeTreasure) {
        const tx = (gameState.activeTreasure.x - mapCamera.x) * currentMapScale + centerX;
        const ty = (gameState.activeTreasure.y - mapCamera.y) * currentMapScale + centerY;

        if (tx >= -cullingPad && tx <= logicalWidth + cullingPad && ty >= -cullingPad && ty <= logicalHeight + cullingPad) {
            worldMapCtx.fillStyle = '#ef4444';
            worldMapCtx.font = `bold ${Math.max(12, currentMapScale * 2)}px monospace`;
            worldMapCtx.fillText('❌', tx + currentMapScale / 2, ty + currentMapScale / 2);

            const pulse = (Math.sin(now / 200) + 1) / 2;
            worldMapCtx.strokeStyle = '#ef4444';
            worldMapCtx.globalAlpha = 1 - pulse;
            worldMapCtx.lineWidth = 2;
            worldMapCtx.beginPath();
            worldMapCtx.arc(tx + currentMapScale / 2, ty + currentMapScale / 2, currentMapScale * 2 + (pulse * 15), 0, _MAP_TWO_PI);
            worldMapCtx.stroke();
            worldMapCtx.globalAlpha = 1.0;
        }
    }

    // Active Investigation
    if (gameState.activeInvestigation) {
        const ix = (gameState.activeInvestigation.x - mapCamera.x) * currentMapScale + centerX;
        const iy = (gameState.activeInvestigation.y - mapCamera.y) * currentMapScale + centerY;

        if (ix >= -cullingPad && ix <= logicalWidth + cullingPad && iy >= -cullingPad && iy <= logicalHeight + cullingPad) {
            worldMapCtx.fillStyle = '#a855f7';
            worldMapCtx.font = `bold ${Math.max(16, currentMapScale * 2.5)}px monospace`;
            worldMapCtx.fillText('!', ix + currentMapScale / 2, iy + currentMapScale / 2);

            const pulse = (Math.sin(now / 150) + 1) / 2;
            worldMapCtx.strokeStyle = '#c084fc';
            worldMapCtx.globalAlpha = 1 - pulse;
            worldMapCtx.lineWidth = 3;
            worldMapCtx.beginPath();
            worldMapCtx.arc(ix + currentMapScale / 2, iy + currentMapScale / 2, currentMapScale * 2 + (pulse * 20), 0, _MAP_TWO_PI);
            worldMapCtx.stroke();
            worldMapCtx.globalAlpha = 1.0;
        }
    }

    // Other Online Players (Realm-Isolated, Outlaws Highlighted in Red)
    if (typeof otherPlayers !== 'undefined') {
        const myRealm = gameState.currentRealm || 0;
        const radius = Math.max(2, currentMapScale * 0.8);

        Object.values(otherPlayers).forEach(op => {
            if (!op || op.mapMode !== gameState.mapMode || (op.currentRealm || 0) !== myRealm) return;
            if (typeof op.x !== 'number' || typeof op.y !== 'number') return;

            const opX = (op.x - mapCamera.x) * currentMapScale + centerX;
            const opY = (op.y - mapCamera.y) * currentMapScale + centerY;

            if (opX >= -cullingPad && opX <= logicalWidth + cullingPad && opY >= -cullingPad && opY <= logicalHeight + cullingPad) {
                worldMapCtx.fillStyle = (op.bounty > 0) ? '#ef4444' : '#f97316';
                worldMapCtx.beginPath();
                worldMapCtx.arc(opX + currentMapScale / 2, opY + currentMapScale / 2, radius, 0, _MAP_TWO_PI);
                worldMapCtx.fill();
            }
        });
    }

    // Player Marker & Sonar Radar Pulse
    const playerScreenX = (gameState.player.x - mapCamera.x) * currentMapScale + centerX;
    const playerScreenY = (gameState.player.y - mapCamera.y) * currentMapScale + centerY;

    const playerPulse = (now % 2000) / 2000;
    const playerPulse2 = ((now + 1000) % 2000) / 2000;

    worldMapCtx.beginPath();
    worldMapCtx.arc(playerScreenX + currentMapScale / 2, playerScreenY + currentMapScale / 2, currentMapScale * 2 + (playerPulse * 30), 0, _MAP_TWO_PI);
    worldMapCtx.strokeStyle = '#3b82f6';
    worldMapCtx.globalAlpha = Math.max(0, 1 - (playerPulse * 1.5));
    worldMapCtx.lineWidth = 2;
    worldMapCtx.stroke();

    worldMapCtx.beginPath();
    worldMapCtx.arc(playerScreenX + currentMapScale / 2, playerScreenY + currentMapScale / 2, currentMapScale * 2 + (playerPulse2 * 30), 0, _MAP_TWO_PI);
    worldMapCtx.globalAlpha = Math.max(0, 1 - (playerPulse2 * 1.5));
    worldMapCtx.stroke();

    worldMapCtx.globalAlpha = 1.0;

    worldMapCtx.fillStyle = '#ef4444';
    worldMapCtx.beginPath();
    worldMapCtx.arc(playerScreenX + currentMapScale / 2, playerScreenY + currentMapScale / 2, Math.max(3, currentMapScale), 0, _MAP_TWO_PI);
    worldMapCtx.fill();
    worldMapCtx.strokeStyle = '#ffffff';
    worldMapCtx.lineWidth = 2;
    worldMapCtx.stroke();

    worldMapCtx.fillStyle = '#0f172a';
    worldMapCtx.font = `bold ${Math.max(12, currentMapScale * 1.5)}px monospace`;
    worldMapCtx.fillText('You', playerScreenX + currentMapScale / 2, playerScreenY - currentMapScale - 5);

    // Cached Bounding Box Canvas Tooltips
    if (hoverWorldX !== null && hoverWorldY !== null) {
        const hScreenX = Math.floor((hoverWorldX - mapCamera.x) * currentMapScale + centerX);
        const hScreenY = Math.floor((hoverWorldY - mapCamera.y) * currentMapScale + centerY);

        worldMapCtx.fillStyle = 'rgba(0, 0, 0, 0.2)';
        worldMapCtx.fillRect(hScreenX, hScreenY, currentMapScale, currentMapScale);
        worldMapCtx.strokeStyle = '#1e3a8a';
        worldMapCtx.lineWidth = 1;
        worldMapCtx.strokeRect(hScreenX, hScreenY, currentMapScale, currentMapScale);

        const tileName = getMapTileName(hoverWorldX, hoverWorldY);
        if (tileName && !tileName.includes("Unknown")) {
            if (!window._canvasTooltipCache || window._canvasTooltipCache.x !== hoverWorldX || window._canvasTooltipCache.y !== hoverWorldY) {
                const rawTooltip = typeof autoFormatLore === 'function' ? autoFormatLore(tileName) : tileName;
                const strippedText = typeof stripColorTags === 'function' ? stripColorTags(rawTooltip) : tileName;

                worldMapCtx.font = 'bold 12px monospace';
                const metrics = worldMapCtx.measureText(strippedText);

                window._canvasTooltipCache = {
                    x: hoverWorldX,
                    y: hoverWorldY,
                    text: strippedText,
                    width: metrics.width
                };
            }

            const cache = window._canvasTooltipCache;
            const padX = 8;
            const padY = 6;
            const boxWidth = cache.width + padX * 2;
            const boxHeight = 24 + padY * 2;

            let tooltipX = hScreenX + currentMapScale + 8;
            let tooltipY = hScreenY + currentMapScale / 2;

            if (tooltipX + boxWidth > logicalWidth) tooltipX = hScreenX - boxWidth - 8;
            if (tooltipY - 12 - padY < 0) tooltipY = hScreenY + currentMapScale + boxHeight;
            if (tooltipY + 12 + padY > logicalHeight) tooltipY = hScreenY - currentMapScale - boxHeight + 12;

            worldMapCtx.font = 'bold 12px monospace';
            worldMapCtx.fillStyle = 'rgba(255, 255, 255, 0.85)';
            worldMapCtx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
            worldMapCtx.lineWidth = 1;

            worldMapCtx.shadowColor = 'rgba(0,0,0,0.5)';
            worldMapCtx.shadowBlur = 6;
            worldMapCtx.shadowOffsetY = 2;

            worldMapCtx.beginPath();
            if (worldMapCtx.roundRect) {
                worldMapCtx.roundRect(tooltipX, tooltipY - 12 - padY, boxWidth, boxHeight, 6);
            } else {
                worldMapCtx.rect(tooltipX, tooltipY - 12 - padY, boxWidth, boxHeight);
            }
            worldMapCtx.fill();
            worldMapCtx.stroke();

            worldMapCtx.shadowBlur = 0;
            worldMapCtx.shadowOffsetY = 0;

            worldMapCtx.fillStyle = '#000000';
            worldMapCtx.textAlign = 'left';
            worldMapCtx.fillText(cache.text, tooltipX + padX, tooltipY);
            worldMapCtx.textAlign = 'center';
        }
    }

    // Map Vignette Shadow
    const grad = worldMapCtx.createRadialGradient(centerX, centerY, centerY * 0.5, centerX, centerY, centerY * 1.2);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.85)');
    worldMapCtx.fillStyle = grad;
    worldMapCtx.fillRect(0, 0, logicalWidth, logicalHeight);

    // Cartography Compass Rose & Objective Tracker
    const cx = logicalWidth - 50;
    const cy = logicalHeight - 65;

    let needleAngle = -Math.PI / 2;
    let trackerColor = 'rgba(217, 119, 6, 0.85)'; // Gold (North)

    if (gameState.activeInvestigation) {
        needleAngle = Math.atan2(gameState.activeInvestigation.y - mapCamera.y, gameState.activeInvestigation.x - mapCamera.x);
        trackerColor = 'rgba(168, 85, 247, 0.95)'; // Glowing Purple (Investigation / Outlaw Bounty)
    } else if (gameState.activeTreasure) {
        needleAngle = Math.atan2(gameState.activeTreasure.y - mapCamera.y, gameState.activeTreasure.x - mapCamera.x);
        trackerColor = 'rgba(239, 68, 68, 0.95)'; // Glowing Red (Treasure)
    }

    worldMapCtx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    worldMapCtx.lineWidth = 1;
    worldMapCtx.beginPath();
    worldMapCtx.arc(cx, cy, 30, 0, _MAP_TWO_PI);
    worldMapCtx.stroke();

    worldMapCtx.beginPath();
    worldMapCtx.arc(cx, cy, 22, 0, _MAP_TWO_PI);
    worldMapCtx.stroke();

    worldMapCtx.beginPath();
    for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6;
        const isMajor = (i % 3 === 0);
        const len = isMajor ? 6 : 3;
        worldMapCtx.moveTo(cx + Math.cos(angle) * 22, cy + Math.sin(angle) * 22);
        worldMapCtx.lineTo(cx + Math.cos(angle) * (22 + len), cy + Math.sin(angle) * (22 + len));
    }
    worldMapCtx.stroke();

    // Celestial Astrolabe (Sun & Moon Tracker)
    if (typeof gameState !== 'undefined' && gameState.time) {
        const timeInMinutes = gameState.time.hour * 60 + gameState.time.minute;
        const celestialAngle = (timeInMinutes / 1440) * _MAP_TWO_PI - (Math.PI / 2);

        worldMapCtx.shadowColor = '#facc15';
        worldMapCtx.shadowBlur = 10;
        worldMapCtx.fillStyle = '#facc15';
        worldMapCtx.beginPath();
        worldMapCtx.arc(cx + Math.cos(celestialAngle) * 30, cy + Math.sin(celestialAngle) * 30, 4, 0, _MAP_TWO_PI);
        worldMapCtx.fill();

        worldMapCtx.shadowColor = '#e2e8f0';
        worldMapCtx.shadowBlur = 8;
        worldMapCtx.fillStyle = '#e2e8f0';
        worldMapCtx.beginPath();
        worldMapCtx.arc(cx + Math.cos(celestialAngle + Math.PI) * 30, cy + Math.sin(celestialAngle + Math.PI) * 30, 3, 0, _MAP_TWO_PI);
        worldMapCtx.fill();

        worldMapCtx.shadowBlur = 0;
    }

    // Rotated Needle (Now properly uses trackerColor for Investigations, Treasure, and North!)
    worldMapCtx.save();
    worldMapCtx.translate(cx, cy);
    worldMapCtx.rotate(needleAngle + Math.PI / 2);

    worldMapCtx.fillStyle = trackerColor;
    worldMapCtx.beginPath();
    worldMapCtx.moveTo(0, -35);
    worldMapCtx.lineTo(-6, 0);
    worldMapCtx.lineTo(6, 0);
    worldMapCtx.fill();

    worldMapCtx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    worldMapCtx.beginPath();
    worldMapCtx.moveTo(0, 35);
    worldMapCtx.lineTo(-6, 0);
    worldMapCtx.lineTo(6, 0);
    worldMapCtx.fill();

    worldMapCtx.restore();

    worldMapCtx.fillStyle = '#b45309';
    worldMapCtx.font = 'bold 22px "Uncial Antiqua", cursive';
    worldMapCtx.textAlign = 'center';
    worldMapCtx.textBaseline = 'middle';
    worldMapCtx.fillText('N', cx, cy - 50);

    // Realm Banner
    if (typeof gameState !== 'undefined' && gameState.currentRealm !== 0 && gameState.currentRealm) {
        worldMapCtx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        worldMapCtx.fillRect(10, 10, 260, 30);
        worldMapCtx.fillStyle = '#a855f7';
        worldMapCtx.font = 'bold 16px monospace';
        worldMapCtx.textAlign = 'left';
        worldMapCtx.fillText(`Shattered Realm #${gameState.currentRealm}`, 20, 25);
    }

    // Dynamic Scale Bar
    const scaleBarWidth = 50 * currentMapScale;
    worldMapCtx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    worldMapCtx.lineWidth = 2;
    worldMapCtx.beginPath();
    worldMapCtx.moveTo(20, logicalHeight - 20);
    worldMapCtx.lineTo(20 + scaleBarWidth, logicalHeight - 20);
    worldMapCtx.moveTo(20, logicalHeight - 25);
    worldMapCtx.lineTo(20, logicalHeight - 15);
    worldMapCtx.moveTo(20 + scaleBarWidth, logicalHeight - 25);
    worldMapCtx.lineTo(20 + scaleBarWidth, logicalHeight - 15);
    worldMapCtx.stroke();

    worldMapCtx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    worldMapCtx.font = 'bold 10px monospace';
    worldMapCtx.textAlign = 'center';
    worldMapCtx.fillText('50m', 20 + scaleBarWidth / 2, logicalHeight - 28);

    updateMapUI();

    if (typeof window.ExpansionManager !== 'undefined') {
        window.ExpansionManager.triggerHook('onRenderWorldMap', {
            ctx: worldMapCtx,
            currentMapScale: currentMapScale,
            mapCamera: mapCamera,
            centerX: centerX,
            centerY: centerY,
            logicalWidth: logicalWidth,
            logicalHeight: logicalHeight,
            now: now
        });
    }
}

let _lastMapCoordsHTML = "";

function updateMapUI() {
    if (!mapCoordsDisplay || typeof gameState === 'undefined' || !gameState.player) return;

    let hoverText = '';
    let actionHint = ' | <span class="text-gray-400">Right-Click to Pin</span>';

    if (hoverWorldX !== null && hoverWorldY !== null) {
        const rawTileName = getMapTileName(hoverWorldX, hoverWorldY);
        const tileName = typeof stripColorTags === 'function' ? stripColorTags(rawTileName) : rawTileName;

        if (tileName === "Magical Leyline Waystone") {
            const isUnlocked = gameState.player.unlockedWaypoints && gameState.player.unlockedWaypoints.some(wp => wp.x === hoverWorldX && wp.y === hoverWorldY);
            if (isUnlocked) actionHint = ' | <span class="text-purple-400 font-bold animate-pulse">Double-Click to Travel</span>';
            else actionHint = ' | <span class="text-gray-500">Unattuned Waystone</span>';
        } else if (gameState.player.customPins && gameState.player.customPins.some(p => Math.abs(p.x - hoverWorldX) < 2 && Math.abs(p.y - hoverWorldY) < 2)) {
            actionHint = ' | <span class="text-red-400 font-bold">Right-Click to Remove Pin</span>';
        }

        const dx = hoverWorldX - gameState.player.x;
        const dy = hoverWorldY - gameState.player.y;
        const dist = Math.floor(Math.sqrt(dx * dx + dy * dy));

        let dangerTag = "";
        if (tileName === "Uncharted Wilderness" && dist > 1500) {
            dangerTag = ` <span class="text-red-500 italic text-[10px] uppercase font-serif tracking-widest">(Here Be Monsters)</span>`;
        } else if (tileName === "The Deep Ocean" && dist > 1500) {
            dangerTag = ` <span class="text-blue-500 italic text-[10px] uppercase font-serif tracking-widest">(Here Be Leviathans)</span>`;
        } else if (tileName === "Unknown Dimensional Void") {
            dangerTag = ` <span class="text-purple-500 italic text-[10px] uppercase font-serif tracking-widest">(Madness Awaits)</span>`;
        } else if (tileName.includes("Volcanic") || tileName.includes("Scorched")) {
            dangerTag = ` <span class="text-orange-500 italic text-[10px] uppercase font-serif tracking-widest">(Extreme Heat)</span>`;
        }

        const safeTileName = typeof escapeHtml === 'function' ? escapeHtml(tileName) : tileName;
        hoverText = ` | Hover: <span class="text-yellow-400 font-bold">${safeTileName}</span>${dangerTag} (${hoverWorldX}, ${-hoverWorldY}) <span class="text-gray-500">[${dist}m]</span>`;
    }

    const finalHTML = `Player: (${gameState.player.x}, ${-gameState.player.y})${hoverText}${actionHint}`;

    if (_lastMapCoordsHTML !== finalHTML) {
        mapCoordsDisplay.innerHTML = finalHTML;
        _lastMapCoordsHTML = finalHTML;
    }
}

// --- INPUT EVENTS ---
function startMapDrag(clientX, clientY) {
    isDraggingMap = true;
    lastMouseX = clientX;
    lastMouseY = clientY;
    if (worldMapCanvas) worldMapCanvas.style.cursor = 'grabbing';
}

function doMapDrag(clientX, clientY) {
    if (!isDraggingMap || currentMapScale < 0.1) return;
    const dx = clientX - lastMouseX;
    const dy = clientY - lastMouseY;

    targetMapCamera.x -= dx / currentMapScale;
    targetMapCamera.y -= dy / currentMapScale;
    mapCamera.x = targetMapCamera.x;
    mapCamera.y = targetMapCamera.y;

    lastMouseX = clientX;
    lastMouseY = clientY;
}

function stopMapDrag() {
    isDraggingMap = false;
    if (worldMapCanvas) worldMapCanvas.style.cursor = 'crosshair';
}

if (worldMapCanvas) {
    worldMapCanvas.addEventListener('mousedown', (e) => {
        if (e.button === 0) startMapDrag(e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', stopMapDrag);

    let _mapMouseFrame = null;
    worldMapCanvas.addEventListener('mousemove', (e) => {
        if (_mapMouseFrame) return;

        _mapMouseFrame = requestAnimationFrame(() => {
            _mapMouseFrame = null;
            if (isDraggingMap) {
                doMapDrag(e.clientX, e.clientY);
                hoverWorldX = null;
            } else {
                const rect = worldMapCanvas.getBoundingClientRect();
                const mouseX = e.clientX - rect.left;
                const mouseY = e.clientY - rect.top;

                const centerX = Math.floor(worldMapCanvas.clientWidth / 2);
                const centerY = Math.floor(worldMapCanvas.clientHeight / 2);

                if (currentMapScale > 0) {
                    hoverWorldX = Math.floor((mouseX - centerX) / currentMapScale + mapCamera.x);
                    hoverWorldY = Math.floor((mouseY - centerY) / currentMapScale + mapCamera.y);
                }
            }
        });
    });

    worldMapCanvas.addEventListener('dblclick', () => {
        if (hoverWorldX !== null && hoverWorldY !== null && typeof gameState !== 'undefined' && gameState.player && gameState.player.unlockedWaypoints) {
            const isUnlocked = gameState.player.unlockedWaypoints.some(wp => wp.x === hoverWorldX && wp.y === hoverWorldY);
            if (isUnlocked && typeof handleFastTravel === 'function') {
                handleFastTravel(hoverWorldX, hoverWorldY);
                closeWorldMap();
                return;
            }
        }

        if (typeof gameState !== 'undefined' && gameState.player) {
            targetMapCamera.x = gameState.player.x;
            targetMapCamera.y = gameState.player.y;
            if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();
        }
    });

    worldMapCanvas.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (hoverWorldX === null || hoverWorldY === null) return;
        if (typeof gameState === 'undefined' || !gameState.player) return;

        if (!gameState.player.customPins) gameState.player.customPins = [];

        const existingIdx = gameState.player.customPins.findIndex(p => Math.abs(p.x - hoverWorldX) < 2 && Math.abs(p.y - hoverWorldY) < 2);

        if (existingIdx > -1) {
            gameState.player.customPins.splice(existingIdx, 1);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
        } else {
            gameState.player.customPins.push({ x: hoverWorldX, y: hoverWorldY });
            if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();
        }

        if (typeof triggerDebouncedSave === 'function') {
            triggerDebouncedSave({ customPins: gameState.player.customPins });
        } else if (typeof playerRef !== 'undefined' && playerRef) {
            playerRef.update({ customPins: gameState.player.customPins });
        }
    });

    let initialPinchDist = null;
    let touchPinchCentroid = { x: 0, y: 0 };

    worldMapCanvas.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
            startMapDrag(e.touches[0].clientX, e.touches[0].clientY);

            const now = Date.now();
            if (now - lastMapTouchTime < 300) {
                if (hoverWorldX !== null && hoverWorldY !== null && typeof gameState !== 'undefined' && gameState.player && gameState.player.unlockedWaypoints) {
                    const isUnlocked = gameState.player.unlockedWaypoints.some(wp => wp.x === hoverWorldX && wp.y === hoverWorldY);
                    if (isUnlocked && typeof handleFastTravel === 'function') {
                        handleFastTravel(hoverWorldX, hoverWorldY);
                        closeWorldMap();
                        return;
                    }
                }
                if (typeof gameState !== 'undefined' && gameState.player) {
                    targetMapCamera.x = gameState.player.x;
                    targetMapCamera.y = gameState.player.y;
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();
                }
            }
            lastMapTouchTime = now;
        }

        if (e.touches.length === 2) {
            isDraggingMap = false;
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            initialPinchDist = Math.sqrt(dx * dx + dy * dy);

            const rect = worldMapCanvas.getBoundingClientRect();
            touchPinchCentroid.x = ((e.touches[0].clientX + e.touches[1].clientX) / 2) - rect.left;
            touchPinchCentroid.y = ((e.touches[0].clientY + e.touches[1].clientY) / 2) - rect.top;
        }
        hoverWorldX = null;
    }, { passive: false });

    worldMapCanvas.addEventListener('touchmove', (e) => {
        e.preventDefault();

        if (isDraggingMap && e.touches.length === 1) {
            doMapDrag(e.touches[0].clientX, e.touches[0].clientY);
        }

        if (e.touches.length === 2 && initialPinchDist !== null) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const currentDist = Math.sqrt(dx * dx + dy * dy);

            if (currentDist === 0 || initialPinchDist === 0) return;

            const zoomDelta = currentDist / initialPinchDist;
            initialPinchDist = currentDist;

            const centerX = Math.floor(worldMapCanvas.clientWidth / 2);
            const centerY = Math.floor(worldMapCanvas.clientHeight / 2);

            if (targetMapScale > 0) {
                const worldXAtPinch = (touchPinchCentroid.x - centerX) / targetMapScale + targetMapCamera.x;
                const worldYAtPinch = (touchPinchCentroid.y - centerY) / targetMapScale + targetMapCamera.y;

                const safeDelta = Math.max(0.5, Math.min(2.0, zoomDelta));
                targetMapScale *= safeDelta;
                targetMapScale = Math.max(0.5, Math.min(32, targetMapScale));

                targetMapCamera.x = worldXAtPinch - (touchPinchCentroid.x - centerX) / targetMapScale;
                targetMapCamera.y = worldYAtPinch - (touchPinchCentroid.y - centerY) / targetMapScale;
            }
        }
    }, { passive: false });

    window.addEventListener('touchend', (e) => {
        if (e.touches.length < 2) initialPinchDist = null;
        if (e.touches.length === 0) stopMapDrag();
    });

    worldMapCanvas.addEventListener('wheel', (e) => {
        e.preventDefault();

        const rect = worldMapCanvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        const centerX = Math.floor(worldMapCanvas.clientWidth / 2);
        const centerY = Math.floor(worldMapCanvas.clientHeight / 2);

        if (currentMapScale > 0) {
            const worldXAtMouse = (mouseX - centerX) / currentMapScale + mapCamera.x;
            const worldYAtMouse = (mouseY - centerY) / currentMapScale + mapCamera.y;

            if (e.deltaY < 0) targetMapScale *= 1.25;
            else targetMapScale /= 1.25;

            targetMapScale = Math.max(0.5, Math.min(32, targetMapScale));

            targetMapCamera.x = worldXAtMouse - (mouseX - centerX) / targetMapScale;
            targetMapCamera.y = worldYAtMouse - (mouseY - centerY) / targetMapScale;
        }
    }, { passive: false });
}

// --- END OF FILE worldmap.js ---
