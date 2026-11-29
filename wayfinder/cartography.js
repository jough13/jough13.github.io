// --- START OF FILE cartography.js ---

// ==========================================
// --- ASTROPHYSICS: SPECTRAL CLASSES (V2) ---
// ==========================================

const SPECTRAL_CLASSES = [
    {
        class: "O", color: "#99BBFF", name: "Blue Supergiant",
        temp: "≥ 30,000K", mass: "16 – 90 M☉", luminosity: "≥ 30,000 L☉", lifespan: "~3–10 Myr",
        absorption: "He II, Si IV, O III (Ionized)",
        bandPositions: [14, 22, 34, 48],
        hazard: "SEVERE RADIATION", rarity: 0.02, scoopYield: 150,
        desc: "A short-lived, fiercely hot colossus emitting massive amounts of ionizing ultraviolet radiation."
    },
    {
        class: "B", color: "#BBCCFF", name: "Blue-White Giant",
        temp: "10,000K – 30,000K", mass: "2.1 – 16 M☉", luminosity: "25 – 30,000 L☉", lifespan: "~10–400 Myr",
        absorption: "He I (Neutral), H Balmer",
        bandPositions: [18, 28, 44, 62, 78],
        hazard: "HIGH RADIATION", rarity: 0.06, scoopYield: 100,
        desc: "A highly luminous star with intense stellar winds and dangerous radiation output."
    },
    {
        class: "A", color: "#FFFFFF", name: "White Star",
        temp: "7,500K – 10,000K", mass: "1.4 – 2.1 M☉", luminosity: "5 – 25 L☉", lifespan: "~0.5–2 Gyr",
        absorption: "Strong H Balmer Series (Hα–Hδ)",
        bandPositions: [22, 38, 55, 82],
        hazard: "MODERATE GLARE", rarity: 0.12, scoopYield: 75,
        desc: "A rapidly rotating, incredibly bright star with strong hydrogen absorption lines."
    },
    {
        class: "F", color: "#FFFFDD", name: "Yellow-White Dwarf",
        temp: "6,000K – 7,500K", mass: "1.04 – 1.4 M☉", luminosity: "1.5 – 5 L☉", lifespan: "~2–7 Gyr",
        absorption: "Ca II H&K, Weakening H, Ionized Metals",
        bandPositions: [16, 20, 42, 60, 82],
        hazard: "NONE", rarity: 0.15, scoopYield: 60,
        desc: "A stable, massive main-sequence star often surrounded by rich planetary systems."
    },
    {
        class: "G", color: "#FFDD00", name: "Yellow Dwarf",
        temp: "5,200K – 6,000K", mass: "0.8 – 1.04 M☉", luminosity: "0.6 – 1.5 L☉", lifespan: "~10 Gyr",
        absorption: "Ca II H&K, Fe I, Na D Doublet",
        bandPositions: [16, 21, 46, 58, 70, 82],
        hazard: "NONE", rarity: 0.20, scoopYield: 50,
        desc: "A stable, mid-sized star. Conditions in its habitable zone are ideal for terrestrial life."
    },
    {
        class: "K", color: "#FFAA00", name: "Orange Dwarf",
        temp: "3,700K – 5,200K", mass: "0.45 – 0.8 M☉", luminosity: "0.08 – 0.6 L☉", lifespan: "~20–70 Gyr",
        absorption: "Neutral Metals (Fe I, Ca I), CH Band",
        bandPositions: [25, 36, 50, 64, 72, 86],
        hazard: "NONE", rarity: 0.20, scoopYield: 40,
        desc: "A cool, long-lived star. Safe to approach, but stellar winds are sluggish."
    },
    {
        class: "M", color: "#FF5555", name: "Red Dwarf",
        temp: "≤ 3,700K", mass: "0.08 – 0.45 M☉", luminosity: "≤ 0.08 L☉", lifespan: "~100+ Gyr",
        absorption: "Dense Titanium Oxide (TiO) Molecular Bands",
        bandPositions: [30, 40, 52, 60, 68, 76, 85, 91],
        hazard: "SOLAR FLARES", rarity: 0.25, scoopYield: 25,
        desc: "The most common star type in the galaxy. Cool, dim, and prone to violent magnetic flares."
    }
];

window.SPECTRAL_CLASSES = SPECTRAL_CLASSES;

// Bounded per-seed cache for fast Observatory & Map lookups
const _starDataCache = new Map();
let _starDataCacheSeed = null;

function _cartoEscapeHtml(value) {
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

function _cartoHasPerk(perkId) {
    if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
    if (typeof playerPerks === 'undefined' || !playerPerks) return false;
    if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
    if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
    return false;
}

function _getCatalogedStarCount() {
    if (typeof discoveredLocations === 'undefined' || !discoveredLocations.forEach) return 0;
    let count = 0;
    discoveredLocations.forEach(k => {
        if (typeof k === 'string' && k.startsWith('STAR_SCAN_')) count++;
    });
    return count;
}

function _generateAbsorptionSpectrumBar(starData) {
    const lines = (starData && Array.isArray(starData.bandPositions)) ? starData.bandPositions : [20, 45, 70];
    const linesHtml = lines.map(pos => `
        <div style="position:absolute; left:${pos}%; top:0; bottom:0; width:2px; background:rgba(0,0,0,0.78); box-shadow:0 0 2px rgba(0,0,0,0.9);"></div>
    `).join('');

    return `
        <div style="margin-top:12px;">
            <div style="position:relative; width:100%; height:18px; border-radius:3px; border:1px solid var(--border-color); overflow:hidden; background:linear-gradient(90deg, #4b0082 0%, #0044ff 18%, #00ccff 35%, #00dd44 52%, #ffee00 68%, #ff6600 84%, #aa0000 100%);">
                ${linesHtml}
            </div>
            <div style="display:flex; justify-content:space-between; font-size:9px; color:var(--item-desc-color); margin-top:4px;">
                <span>380 nm (UV)</span>
                <span style="color:var(--accent-color);">${_cartoEscapeHtml(starData.absorption || 'Standard Continuum')}</span>
                <span>750 nm (IR)</span>
            </div>
        </div>
    `;
}

// ==========================================
// --- ASTROPHYSICS: DEEP SCAN UI ---
// ==========================================

function evaluateStar(starData, starId) {
    if (!starData || typeof openGenericModal !== 'function') return;

    openGenericModal("STELLAR CARTOGRAPHY");

    const container = document.getElementById('genericModalContent');
    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    if (!container || !listEl || !detailEl || !actionsEl) return;

    // --- LAYOUT ENGINE RESET ---
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.height = '75vh';
    container.style.maxHeight = '650px';
    container.style.overflow = 'hidden';

    const panelWrapper = document.createElement('div');
    panelWrapper.style.display = 'flex';
    panelWrapper.style.flexDirection = 'row';
    panelWrapper.style.flex = '1';
    panelWrapper.style.overflow = 'hidden';
    panelWrapper.style.minHeight = '0';

    container.innerHTML = '';
    container.appendChild(panelWrapper);
    panelWrapper.appendChild(listEl);
    panelWrapper.appendChild(detailEl);
    container.appendChild(actionsEl);

    listEl.style.flex = '0 0 40%';
    listEl.style.minHeight = '0';
    listEl.style.overflowY = 'auto';
    listEl.style.borderRight = '1px solid var(--border-color)';
    listEl.style.padding = '0';

    detailEl.style.flex = '1';
    detailEl.style.minHeight = '0';
    detailEl.style.overflowY = 'auto';
    detailEl.style.padding = '0 15px';
    detailEl.style.boxSizing = 'border-box';

    // --- LIGHT MODE / CONTRAST DETECTION ---
    const isLight = document.body.classList.contains('light-mode');
    let displayColor = starData.color || '#FFFFFF';
    if (isLight) {
        if (starData.class === "A") displayColor = "#444444";
        else if (starData.class === "F") displayColor = "#998800";
        else if (starData.class === "G") displayColor = "#B8860B";
        else if (starData.class === "B") displayColor = "#3355BB";
        else if (starData.class === "O") displayColor = "#0033AA";
    }

    const assetPath = `assets/${String(starData.class || 'g').toLowerCase()}_class.png`;

    // --- XP & FIRST-SCAN DISCOVERY LOGIC ---
    let xpMessage = "";
    let isNewScan = false;
    const scanKey = `STAR_SCAN_${starId}`;

    if (typeof discoveredLocations !== 'undefined' && discoveredLocations.has && !discoveredLocations.has(scanKey)) {
        discoveredLocations.add(scanKey);
        isNewScan = true;
        if (typeof playerXP !== 'undefined') playerXP += 25;
        xpMessage = `<div style="color:var(--success); font-weight:bold; margin: 10px 0; font-size: 11px;">+25 XP (FIRST-SCAN BONUS)</div>`;

        const hasVoidDiver = _cartoHasPerk('VOID_DIVER');
        const engramChance = hasVoidDiver ? 0.25 : 0.10;

        if (Math.random() < engramChance) {
            const maxCap = typeof PLAYER_CARGO_CAPACITY !== 'undefined' ? PLAYER_CARGO_CAPACITY : 50;
            const spaceLeft = maxCap - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);
            if (spaceLeft >= 1) {
                playerCargo['ENCRYPTED_ENGRAM'] = (playerCargo['ENCRYPTED_ENGRAM'] || 0) + 1;
                if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
                if (typeof logMessage === 'function') {
                    logMessage("<span style='color:#DDA0DD'>[ SENSORS ] Anomaly detected in the stellar corona. Tractor beam recovered 1x Encrypted Engram!</span>");
                }
                if (typeof soundManager !== 'undefined') soundManager.playGain();
                xpMessage += `<div style="color:#DDA0DD; font-weight:bold; margin-bottom: 10px; font-size: 11px;">+1 ENCRYPTED ENGRAM RECOVERED</div>`;
            } else if (typeof logMessage === 'function') {
                logMessage("<span style='color:var(--warning)'>[ SENSORS ] Engram detected in the stellar corona, but cargo hold is full!</span>");
            }
        }

        if (typeof showToast === 'function') showToast("STELLAR DATA RECORDED", "success");
        if (typeof soundManager !== 'undefined') soundManager.playScan();
    } else {
        xpMessage = `<div style="color:var(--item-desc-color); font-size: 10px; margin: 10px 0;">DATA PREVIOUSLY RECORDED</div>`;
    }

    const totalCataloged = _getCatalogedStarCount();

    // --- LEFT PANEL: SENSOR DATA, SPECTRUM BAR & H-R DIAGRAM ---
    listEl.innerHTML = `
        <div style="padding: 15px; border-bottom: 1px solid var(--border-color); background: rgba(0,0,0,0.1);">
            <h4 style="color:var(--accent-color); margin: 0 0 10px 0; letter-spacing: 1px;">[ SENSOR TELEMETRY ]</h4>
            <div style="font-size: 11px; color: var(--success); font-family: 'Roboto Mono', monospace; line-height: 1.65;">
                &gt; SPECTROSCOPY... <span style="float:right;">[OK]</span><br>
                &gt; PHOTOSPHERE... <span style="float:right;">[OK]</span><br>
                &gt; STELLAR MASS... <span style="float:right;">[${_cartoEscapeHtml(starData.mass || 'OK')}]</span><br>
                &gt; LUMINOSITY... <span style="float:right;">[${_cartoEscapeHtml(starData.luminosity || 'OK')}]</span><br>
                &gt; LIFESPAN EST... <span style="float:right;">[${_cartoEscapeHtml(starData.lifespan || 'OK')}]</span>
            </div>
            ${_generateAbsorptionSpectrumBar(starData)}
        </div>
        <div style="padding: 15px;">
            <h4 style="color:var(--text-color); margin: 0 0 8px 0; font-size: 12px; letter-spacing: 1px;">ARCHIVE: MORGAN-KEENAN SYSTEM</h4>
            <p style="font-size: 11px; color: var(--item-desc-color); line-height: 1.55; margin:0 0 12px 0;">
                The MK system classifies stars by photospheric temperature, luminosity, and spectral absorption bands.
            </p>
            <div style="text-align: center; margin-top: 10px;">
                ${generateHRDiagram(starData.class, displayColor, isLight)}
                <div style="font-size: 9px; margin-top: 8px; color: var(--item-desc-color); letter-spacing: 1px;">FIG 1: HERTZSPRUNG–RUSSELL DIAGRAM</div>
            </div>
            <div style="margin-top:12px; padding-top:10px; border-top:1px dashed var(--border-color); font-size:10px; color:var(--accent-color); text-align:center; letter-spacing:1px;">
                STARS CATALOGED THIS CAMPAIGN: <b>${totalCataloged}</b>
            </div>
        </div>
    `;

    const stellarReportHTML = generateStellarReport(starData, starId);

    // --- RIGHT PANEL: VISUALS & STATS ---
    detailEl.innerHTML = `
        <div style="display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 18px 0;">
            <div style="text-align: center;">
                <h3 style="color:${displayColor}; margin: 0; font-size: 20px; text-transform: uppercase;">${_cartoEscapeHtml(starData.designation)}</h3>
                <div style="color:var(--accent-color); font-size: 10px; letter-spacing: 2px;">REGION: ${_cartoEscapeHtml(starData.sectorName)} · CLASS-${_cartoEscapeHtml(starData.class)} ${_cartoEscapeHtml(starData.name.toUpperCase())}</div>
            </div>
            
            <img src="${assetPath}" alt="Star" onerror="this.style.display='none'" style="width: 185px; height: 185px; object-fit: contain; filter: drop-shadow(0 0 30px ${displayColor}); animation: starPulse 4s infinite ease-in-out;">
            
            ${xpMessage}
            
            <div style="width: 100%; background: var(--panel-bg); border: 1px solid var(--border-color); padding: 14px; border-radius: 4px; box-sizing: border-box;">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                    <div>
                        <span style="font-size:9px; color:var(--accent-color); display:block;">TEMPERATURE</span>
                        <div style="font-size:13px; font-weight:bold;">${_cartoEscapeHtml(starData.temp)}</div>
                    </div>
                    <div>
                        <span style="font-size:9px; color:var(--accent-color); display:block;">RADIATION</span>
                        <div style="font-size:13px; font-weight:bold; color:${starData.hazard === 'NONE' ? 'var(--success)' : 'var(--danger)'}">${_cartoEscapeHtml(starData.hazard)}</div>
                    </div>
                    <div>
                        <span style="font-size:9px; color:var(--accent-color); display:block;">SCOOP YIELD</span>
                        <div style="font-size:13px; font-weight:bold;">${starData.scoopYield} Units</div>
                    </div>
                    <div>
                        <span style="font-size:9px; color:var(--accent-color); display:block;">INCIDENCE</span>
                        <div style="font-size:13px; font-weight:bold;">${(starData.rarity * 100).toFixed(1)}%</div>
                    </div>
                </div>
                <hr style="border: 0; border-top: 1px solid var(--border-color); margin: 12px 0;">
                <p style="color:var(--item-desc-color); font-style:italic; margin:0; line-height:1.45; font-size: 12px;">"${_cartoEscapeHtml(starData.desc)}"</p>
            </div>

            <div style="width: 100%; text-align: left;">
                ${stellarReportHTML}
            </div>
        </div>
    `;

    const [sx, sy] = String(starId || "").split('_').map(Number);
    const isAtStar = !isNaN(sx) && !isNaN(sy) && typeof playerX !== 'undefined' && sx === playerX && sy === playerY;

    actionsEl.innerHTML = `
        <div style="display:flex; gap:10px; justify-content:center; padding:8px 15px;">
            ${isAtStar ? `
                <button class="action-button" onclick="closeGenericModal(); currentSystemData = generateStarSystem(${sx}, ${sy}); if(typeof selectedPlanetIndex!=='undefined') selectedPlanetIndex=-1; changeGameState(GAME_STATES.SYSTEM_MAP);" style="border-color: var(--success); color: var(--success); flex:1; max-width:220px; margin:0;">
                    ENTER STAR SYSTEM
                </button>
            ` : ''}
            <button class="action-button" onclick="closeGenericModal()" style="border-color: ${displayColor}; color: ${displayColor}; flex:1; max-width:220px; margin:0;">
                CLOSE SENSORS
            </button>
        </div>
    `;

    if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
    if (typeof renderUIStats === 'function') renderUIStats();

    if (isNewScan) {
        if (typeof checkLevelUp === 'function') checkLevelUp();
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }
}

function generateStellarReport(starData, starId) {
    const [x, y] = String(starId || "0_0").split('_').map(Number);
    const system = typeof generateStarSystem === 'function' ? generateStarSystem(x, y) : { planets: [] };
    const planets = Array.isArray(system.planets) ? system.planets : [];

    let hasHabitable = false;
    let hasGasGiant = false;
    let hasCrystals = false;
    let hasPrecursor = false;
    let hasMachine = false;
    let hasIrradiated = false;
    let hasDeathWorld = false;

    planets.forEach(p => {
        if (!p || !p.biome) return;
        const bId = p.biome.id || p.biomeKey;
        if ((typeof BiomeUtils !== 'undefined' && BiomeUtils.isHabitableBiome(bId)) || ['TERRAN', 'OCEANIC', 'TOXIC', 'BIOLUMINESCENT', 'MYCELIAL', 'TIDAL_LOCKED'].includes(bId)) {
            hasHabitable = true;
        }
        if (['GAS_GIANT', 'ICE_GIANT'].includes(bId)) hasGasGiant = true;
        if (bId === 'CRYSTAL') hasCrystals = true;
        if (['TOMB_WORLD', 'ARCHIVE_WORLD'].includes(bId)) hasPrecursor = true;
        if (bId === 'MACHINE_WORLD') hasMachine = true;
        if (['IRRADIATED', 'GLASS_WASTELAND'].includes(bId)) hasIrradiated = true;
        if (bId === 'DEATH_WORLD') hasDeathWorld = true;
    });

    let chemistry = "";
    if (["O", "B"].includes(starData.class)) {
        chemistry = "Heavy ultraviolet output. High metallicity in the corona indicates recent local supernova activity. Trace amounts of exotic heavy elements detected in the stellar wind.";
    } else if (["A", "F", "G"].includes(starData.class)) {
        chemistry = "Stable fusion cycle. Spectral absorption lines show distinct traces of carbon, silicates, and water vapor in the inner system. Optimal conditions for complex molecular synthesis.";
    } else {
        chemistry = "Deep convective zones churning. High probability of sudden magnetic reconnection events (flares). The local heliosphere is dense with ionized iron and sluggish plasma.";
    }

    const alerts = [];
    if (hasPrecursor) alerts.push("<span style='color:#DDA0DD; font-weight:bold;'>🏛️ PRECURSOR ARCHITECTURE:</span> Sub-surface geometric vault echoes detected on orbital bodies.");
    if (hasMachine) alerts.push("<span style='color:#00E0E0; font-weight:bold;'>💻 SYNTHETIC MEGAGRID:</span> Artificial planetary data-conduits and waste-heat radiators registered.");
    if (hasCrystals) alerts.push("<span style='color:#FF33FF; font-weight:bold;'>🔮 CRYSTALLINE RESONANCE:</span> Exotic silicon-void crystal lattices detected.");
    if (hasDeathWorld) alerts.push("<span style='color:var(--danger); font-weight:bold;'>🦴 APEX BIOSPHERE WARNING:</span> Hyper-lethal megafauna signatures detected. Marine escort advised.");
    if (hasIrradiated) alerts.push("<span style='color:var(--warning); font-weight:bold;'>☢️ RADIOLOGICAL ANOMALY:</span> Elevated Cs-137 / U-235 surface gamma flux detected.");

    let biology = "";
    if (hasHabitable) {
        biology = "<span style='color:var(--success)'>Positive Biosignatures.</span> Atmospheric spectroscopy of local planetary bodies reveals non-equilibrium oxygen/methane mixtures, strongly indicating active metabolic processes.";
    } else if (planets.length > 0) {
        if (hasGasGiant) {
            biology = "Massive gravimetric shadows detected (Gas/Ice Giants suitable for orbital Tritium skimming). Inner rocky bodies fall outside standard Goldilocks bounds.";
        } else {
            biology = "Planetary bodies detected, but environmental conditions are harsh. No complex organic compounds or viable biospheres registered on deep-range scans.";
        }
    } else {
        biology = "No distinct planetary accretion detected. The local space is likely swept clean by intense stellar winds or ancient gravitational perturbations.";
    }

    const alertHtml = alerts.length > 0
        ? `<div style="margin:8px 0 12px 0; padding:10px; background:rgba(0,0,0,0.35); border-left:3px solid var(--gold-text); font-size:11px; line-height:1.6;">${alerts.join('<br>')}</div>`
        : '';

    return `
        <h4 style="color:var(--text-color); margin: 0 0 8px 0; font-size: 12px; letter-spacing: 1px; border-bottom: 1px solid var(--border-color); padding-bottom: 5px;">ASTROCHEMISTRY</h4>
        <p style="font-size: 11px; color: var(--item-desc-color); line-height: 1.6; margin: 0 0 14px 0;">${chemistry}</p>
        
        <h4 style="color:var(--text-color); margin: 0 0 8px 0; font-size: 12px; letter-spacing: 1px; border-bottom: 1px solid var(--border-color); padding-bottom: 5px;">SYSTEM &amp; ASTROBIOLOGY</h4>
        ${alertHtml}
        <p style="font-size: 11px; color: var(--item-desc-color); line-height: 1.6; margin: 0 0 14px 0;">
            <span style="color:#888;">Orbital Bodies: <b>${planets.length}</b>${hasGasGiant ? ' (Includes Skimmable Giant)' : ''}</span><br>
            ${biology}
        </p>
    `;
}

function generateStarData(x, y) {
    const activeSeed = typeof WORLD_SEED !== 'undefined' ? WORLD_SEED : 1337;
    if (_starDataCacheSeed !== activeSeed) {
        _starDataCache.clear();
        _starDataCacheSeed = activeSeed;
    }

    const cacheKey = `${x},${y}`;
    const cached = _starDataCache.get(cacheKey);
    if (cached) return cached;

    // Seed incorporates WORLD_SEED so every campaign generates unique stellar distributions
    const seedInput = (x * 12.9898) + (y * 78.233) + ((activeSeed % 100000) * 0.0137);
    const seed = Math.abs(Math.sin(seedInput) * 43758.5453);
    const rand = seed - Math.floor(seed);

    let cumulative = 0;
    let selectedClass = SPECTRAL_CLASSES[SPECTRAL_CLASSES.length - 1];

    for (let i = 0; i < SPECTRAL_CLASSES.length; i++) {
        cumulative += SPECTRAL_CLASSES[i].rarity;
        if (rand <= cumulative) {
            selectedClass = SPECTRAL_CLASSES[i];
            break;
        }
    }

    let actualSectorPrefix = "Uncharted";
    let fullSectorName = "Deep Space";

    if (typeof SECTOR_SIZE !== 'undefined' && typeof generateSectorName === 'function') {
        const sectorX = Math.floor(x / SECTOR_SIZE);
        const sectorY = Math.floor(y / SECTOR_SIZE);
        fullSectorName = generateSectorName(sectorX, sectorY);
        actualSectorPrefix = fullSectorName.split(' ')[0];
    }

    const greekLetters = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta", "Theta", "Sigma", "Omega", "Prime"];
    const greekModifier = greekLetters[Math.floor((seed * 100) % greekLetters.length)];
    const number = Math.floor(rand * 9000) + 1000;

    const result = {
        designation: `${actualSectorPrefix.toUpperCase()}-${greekModifier.toUpperCase()} ${number}`,
        sectorName: fullSectorName,
        ...selectedClass
    };

    if (_starDataCache.size >= 500) {
        const firstKey = _starDataCache.keys().next().value;
        _starDataCache.delete(firstKey);
    }
    _starDataCache.set(cacheKey, result);
    return result;
}

// ==========================================
// --- ASTROPHYSICS: DYNAMIC H-R DIAGRAM ---
// ==========================================

function generateHRDiagram(starClass, displayColor, isLight) {
    const bg = "var(--bg-color)";
    const gridColor = "var(--border-color)";
    const textColor = "var(--item-desc-color)";

    const curve1 = isLight ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.03)";
    const curve2 = isLight ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.08)";
    const crosshair = isLight ? "rgba(0,0,0,0.2)" : "rgba(255,255,255,0.3)";

    const classCoords = {
        'O': { x: 15, y: 15 },
        'B': { x: 30, y: 30 },
        'A': { x: 45, y: 50 },
        'F': { x: 60, y: 65 },
        'G': { x: 70, y: 75 },
        'K': { x: 85, y: 85 },
        'M': { x: 95, y: 92 }
    };

    const pos = classCoords[starClass] || { x: 50, y: 50 };

    return `
        <div style="position: relative; width: 100%; height: 140px; background: ${bg}; border: 1px solid var(--border-color); overflow: hidden; font-family: 'Roboto Mono', monospace; border-radius: 4px;">
            <div style="position: absolute; bottom: 4px; right: 8px; font-size: 9px; color: ${textColor}; letter-spacing: 1px;">TEMP (K) →</div>
            <div style="position: absolute; top: 8px; left: 8px; font-size: 9px; color: ${textColor}; transform: rotate(-90deg); transform-origin: 0 0; letter-spacing: 1px;">LUMINOSITY</div>
            
            <div style="position: absolute; top: 25%; left: 0; right: 0; border-top: 1px dashed ${gridColor};"></div>
            <div style="position: absolute; top: 50%; left: 0; right: 0; border-top: 1px dashed ${gridColor};"></div>
            <div style="position: absolute; top: 75%; left: 0; right: 0; border-top: 1px dashed ${gridColor};"></div>
            <div style="position: absolute; left: 33%; top: 0; bottom: 0; border-left: 1px dashed ${gridColor};"></div>
            <div style="position: absolute; left: 66%; top: 0; bottom: 0; border-left: 1px dashed ${gridColor};"></div>

            <svg width="100%" height="100%" style="position: absolute; top: 0; left: 0;">
                <path d="M 10 10 Q 150 100 300 130" fill="none" stroke="${curve1}" stroke-width="30" stroke-linecap="round"/>
                <path d="M 10 10 Q 150 100 300 130" fill="none" stroke="${curve2}" stroke-width="10" stroke-linecap="round"/>
            </svg>
            
            <div style="position: absolute; left: ${pos.x}%; top: ${pos.y}%; transform: translate(-50%, -50%); z-index: 10;">
                <div style="position: absolute; top: -15px; left: -15px; width: 30px; height: 30px; border-radius: 50%; border: 1px solid ${displayColor}; animation: starPulse 2s infinite;"></div>
                <div style="position: absolute; top: -4px; left: -4px; width: 8px; height: 8px; border-radius: 50%; background: ${displayColor}; box-shadow: 0 0 10px ${displayColor};"></div>
                <div style="position: absolute; top: -20px; left: 0; width: 1px; height: 40px; background: ${crosshair};"></div>
                <div style="position: absolute; top: 0; left: -20px; width: 40px; height: 1px; background: ${crosshair};"></div>
            </div>
            
            <div style="position: absolute; top: 8px; right: 8px; font-size: 10px; color: ${displayColor}; text-align: right; text-shadow: 0 0 5px ${isLight ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.8)'}; font-weight: bold;">
                TARGET LOCKED<br>
                <span style="color:var(--text-color);">CLASS-${_cartoEscapeHtml(starClass)}</span>
            </div>
        </div>
    `;
}

// ==========================================
// --- PUBLIC EXPANDABILITY API ---
// ==========================================

window.CartographyUtils = {
    getSpectralClass: (letter) => SPECTRAL_CLASSES.find(c => c.class === String(letter || "").toUpperCase()) || null,
    getStarData: generateStarData,
    getCatalogedStarCount: _getCatalogedStarCount,
    clearCache: () => {
        _starDataCache.clear();
        _starDataCacheSeed = null;
    }
};

// --- END OF FILE cartography.js ---
