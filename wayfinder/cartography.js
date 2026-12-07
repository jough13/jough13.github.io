// --- START OF FILE cartography.js ---

// ==========================================
// --- ASTROPHYSICS: SPECTRAL CLASSES (V4) ---
// ==========================================

const SPECTRAL_CLASSES = [
    {
        class: "O", color: "#99BBFF", name: "Blue Supergiant",
        lumClasses: ["Ia", "Ib", "III"],
        temp: "≥ 30,000K", peakNm: "≤ 97 nm (Extreme UV)", hzAU: "120 – 260 AU",
        mass: "16 – 90 M☉", radius: "6.6 – 18 R☉", luminosity: "≥ 30,000 L☉", lifespan: "~3–10 Myr",
        absorption: "He II, Si IV, O III (Ionized)",
        bandPositions: [14, 22, 34, 48],
        hazard: "SEVERE RADIATION", rarity: 0.02, scoopYield: 150,
        desc: "A short-lived, fiercely hot colossus emitting massive amounts of ionizing ultraviolet radiation.",
        fieldNote: "Requires a Lead-Lined Dosimetry Array or Health Physicist training for safe hydrogen scooping. Legends whisper of luminous 'Coronal Shepherds' inside their magnetic loops."
    },
    {
        class: "B", color: "#BBCCFF", name: "Blue-White Giant",
        lumClasses: ["II", "III", "V"],
        temp: "10,000K – 30,000K", peakNm: "97 – 290 nm (UV)", hzAU: "8 – 45 AU",
        mass: "2.1 – 16 M☉", radius: "1.8 – 6.6 R☉", luminosity: "25 – 30,000 L☉", lifespan: "~10–400 Myr",
        absorption: "He I (Neutral), H Balmer",
        bandPositions: [18, 28, 44, 62, 78],
        hazard: "HIGH RADIATION", rarity: 0.06, scoopYield: 100,
        desc: "A highly luminous star with intense stellar winds and dangerous radiation output.",
        fieldNote: "Dense ionized stellar winds refill deuterium tanks quickly, but unshielded hulls suffer severe ionizing flux during close coronal passes."
    },
    {
        class: "A", color: "#FFFFFF", name: "White Star",
        lumClasses: ["IV", "V"],
        temp: "7,500K – 10,000K", peakNm: "290 – 386 nm (Near UV)", hzAU: "2.2 – 5.4 AU",
        mass: "1.4 – 2.1 M☉", radius: "1.4 – 1.8 R☉", luminosity: "5 – 25 L☉", lifespan: "~0.5–2 Gyr",
        absorption: "Strong H Balmer Series (Hα–Hδ)",
        bandPositions: [22, 38, 55, 82],
        hazard: "MODERATE GLARE", rarity: 0.12, scoopYield: 75,
        desc: "A rapidly rotating, incredibly bright star with strong hydrogen absorption lines.",
        fieldNote: "Safe to scoop without radiological armor and generous in hydrogen output, though short stellar lifespans rarely allow complex biospheres to mature."
    },
    {
        class: "F", color: "#FFFFDD", name: "Yellow-White Dwarf",
        lumClasses: ["IV", "V"],
        temp: "6,000K – 7,500K", peakNm: "386 – 483 nm (Blue-White)", hzAU: "1.2 – 2.5 AU",
        mass: "1.04 – 1.4 M☉", radius: "1.15 – 1.4 R☉", luminosity: "1.5 – 5 L☉", lifespan: "~2–7 Gyr",
        absorption: "Ca II H&K, Weakening H, Ionized Metals",
        bandPositions: [16, 20, 42, 60, 82],
        hazard: "NONE", rarity: 0.15, scoopYield: 60,
        desc: "A stable, massive main-sequence star often surrounded by rich planetary systems.",
        fieldNote: "Wide habitable zones and zero coronal radiation hazards make F-class systems prime waypoints for pioneer colonies and long-haul traders."
    },
    {
        class: "G", color: "#FFDD00", name: "Yellow Dwarf",
        lumClasses: ["V"],
        temp: "5,200K – 6,000K", peakNm: "483 – 557 nm (Visible)", hzAU: "0.95 – 1.38 AU",
        mass: "0.8 – 1.04 M☉", radius: "0.96 – 1.15 R☉", luminosity: "0.6 – 1.5 L☉", lifespan: "~10 Gyr",
        absorption: "Ca II H&K, Fe I, Na D Doublet",
        bandPositions: [16, 21, 46, 58, 70, 82],
        hazard: "NONE", rarity: 0.20, scoopYield: 50,
        desc: "A stable, mid-sized star. Conditions in its habitable zone are ideal for terrestrial life.",
        fieldNote: "The Sol benchmark. Balanced luminosity, calm heliospheres, and steady hydrogen coronae favored by Fuel Rats dispatch guides."
    },
    {
        class: "K", color: "#FFAA00", name: "Orange Dwarf",
        lumClasses: ["III", "V"],
        temp: "3,700K – 5,200K", peakNm: "557 – 783 nm (Amber-Red)", hzAU: "0.45 – 0.85 AU",
        mass: "0.45 – 0.8 M☉", radius: "0.70 – 0.96 R☉", luminosity: "0.08 – 0.6 L☉", lifespan: "~20–70 Gyr",
        absorption: "Neutral Metals (Fe I, Ca I), CH Band",
        bandPositions: [25, 36, 50, 64, 72, 86],
        hazard: "NONE", rarity: 0.20, scoopYield: 40,
        desc: "A cool, long-lived star. Safe to approach, but stellar winds are sluggish.",
        fieldNote: "Considered 'Goldilocks-Plus' by Cygnus exobiologists: billions of years of calm output with minimal flare activity."
    },
    {
        class: "M", color: "#FF5555", name: "Red Dwarf",
        lumClasses: ["V"],
        temp: "≤ 3,700K", peakNm: "≥ 783 nm (Near IR)", hzAU: "0.08 – 0.25 AU",
        mass: "0.08 – 0.45 M☉", radius: "0.12 – 0.70 R☉", luminosity: "≤ 0.08 L☉", lifespan: "~100+ Gyr",
        absorption: "Dense Titanium Oxide (TiO) Molecular Bands",
        bandPositions: [30, 40, 52, 60, 68, 76, 85, 91],
        hazard: "SOLAR FLARES", rarity: 0.25, scoopYield: 25,
        desc: "The most common star type in the galaxy. Cool, dim, and prone to violent magnetic flares.",
        fieldNote: "Planets within the narrow habitable zone are frequently tidally locked into permanent twilight rings."
    }
];

window.SPECTRAL_CLASSES = SPECTRAL_CLASSES;

// Bounded per-seed cache & cached rarity sum for fast Observatory / Map lookups
const _starDataCache = new Map();
let _starDataCacheSeed = null;
let _cachedTotalRarity = null;

function _getTotalSpectralRarity() {
    if (_cachedTotalRarity !== null) return _cachedTotalRarity;
    let sum = 0;
    for (let i = 0; i < SPECTRAL_CLASSES.length; i++) {
        sum += Math.max(0, SPECTRAL_CLASSES[i].rarity || 0);
    }
    _cachedTotalRarity = sum > 0 ? sum : 1;
    return _cachedTotalRarity;
}

function _cartoEscapeHtml(value) {
    if (typeof UI !== 'undefined' && typeof UI.escapeHtml === 'function') {
        return UI.escapeHtml(value);
    }
    return String(value === undefined || value === null ? "" : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function _cartoHasPerk(perkId) {
    if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
    if (typeof playerPerks === 'undefined' || !playerPerks) return false;
    if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
    if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
    return false;
}

function _cartoSafeAddCargo(itemId, qty) {
    if (!itemId || qty <= 0 || typeof playerCargo === 'undefined') return 0;
    const maxCap = typeof PLAYER_CARGO_CAPACITY !== 'undefined' ? PLAYER_CARGO_CAPACITY : 50;
    const curLoad = typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0;
    const def = (typeof COMMODITIES !== 'undefined' && COMMODITIES[itemId]) ? COMMODITIES[itemId] : null;
    const wt = (def && def.weight !== undefined) ? def.weight : 1;

    const maxFit = wt > 0 ? Math.floor((maxCap - curLoad) / wt) : qty;
    const actual = Math.max(0, Math.min(qty, maxFit));
    if (actual > 0) {
        playerCargo[itemId] = (playerCargo[itemId] || 0) + actual;
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
    }
    return actual;
}

function _isScoopSafeForPlayer(starData) {
    if (!starData) return { safe: true, label: "NOMINAL", color: "var(--success)" };
    if (starData.class !== "O" && starData.class !== "B") {
        return { safe: true, label: "SAFE CORONA", color: "var(--success)" };
    }
    const utilId = (typeof playerShip !== 'undefined' && playerShip.components) ? playerShip.components.utility : null;
    const utilObj = (typeof COMPONENTS_DATABASE !== 'undefined' && utilId) ? COMPONENTS_DATABASE[utilId] : null;
    const hasDosimetry = Boolean(utilObj && utilObj.stats && utilObj.stats.radImmunity);
    const hasPhysicist = _cartoHasPerk('HEALTH_PHYSICIST');

    if (hasDosimetry || hasPhysicist) {
        return { safe: true, label: "SHIELDED (DOSIMETRY)", color: "var(--success)" };
    }
    return { safe: false, label: "UNSHIELDED (-20 HULL)", color: "var(--danger)" };
}

function _getCartographyLedger() {
    if (typeof worldStateDeltas === 'undefined' || !worldStateDeltas) {
        return { scannedClasses: [], fellowshipAwarded: false, milestone10: false, milestone25: false, isUnique: true };
    }
    if (!worldStateDeltas['CARTOGRAPHY_LEDGER']) {
        worldStateDeltas['CARTOGRAPHY_LEDGER'] = {
            scannedClasses: [],
            fellowshipAwarded: false,
            milestone10: false,
            milestone25: false,
            isUnique: true
        };
    }
    const ledger = worldStateDeltas['CARTOGRAPHY_LEDGER'];
    if (!Array.isArray(ledger.scannedClasses)) ledger.scannedClasses = [];
    ledger.isUnique = true;
    return ledger;
}

function _getCatalogedStarCount() {
    if (typeof discoveredLocations === 'undefined' || !discoveredLocations.forEach) return 0;
    let count = 0;
    discoveredLocations.forEach(k => {
        if (typeof k === 'string' && k.startsWith('STAR_SCAN_')) count++;
    });
    return count;
}

function _getContrastColorForClass(starClass, rawColor, isLight) {
    let displayColor = rawColor || '#FFFFFF';
    if (isLight) {
        if (starClass === "A") displayColor = "#444444";
        else if (starClass === "F") displayColor = "#998800";
        else if (starClass === "G") displayColor = "#B8860B";
        else if (starClass === "B") displayColor = "#3355BB";
        else if (starClass === "O") displayColor = "#0033AA";
    }
    return displayColor;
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

function _generateSpectralProgressStrip(activeClass, isLight) {
    const ledger = _getCartographyLedger();
    const scannedSet = new Set(ledger.scannedClasses || []);
    const coreClasses = ['O', 'B', 'A', 'F', 'G', 'K', 'M'];

    const pills = coreClasses.map(letter => {
        const spec = SPECTRAL_CLASSES.find(s => s.class === letter) || { color: '#FFFFFF' };
        const col = _getContrastColorForClass(letter, spec.color, isLight);
        const hasIt = scannedSet.has(letter);
        const isCurrent = letter === activeClass;
        return `
            <span title="Class-${letter} (${hasIt ? 'Cataloged' : 'Unscanned'})" style="
                flex:1; text-align:center; padding:3px 0; font-size:10px; font-weight:bold;
                border-radius:3px; font-family:var(--title-font);
                border:1px solid ${isCurrent ? col : (hasIt ? col : 'var(--border-color)')};
                background:${hasIt ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.25)'};
                color:${hasIt ? col : '#555'};
                box-shadow:${isCurrent ? `0 0 8px ${col}` : 'none'};
            ">${letter}</span>
        `;
    }).join('');

    return `
        <div style="margin-top:12px; padding-top:10px; border-top:1px dashed var(--border-color);">
            <div style="display:flex; justify-content:space-between; font-size:9px; color:var(--item-desc-color); letter-spacing:1px; margin-bottom:6px;">
                <span>MK FELLOWSHIP SURVEY</span>
                <span style="color:${ledger.fellowshipAwarded ? 'var(--gold-text)' : 'var(--accent-color)'}; font-weight:bold;">
                    ${ledger.fellowshipAwarded ? '★ COMPLETE' : `${scannedSet.size} / 7 CLASSES`}
                </span>
            </div>
            <div style="display:flex; gap:4px;">${pills}</div>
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

    // --- RESPONSIVE LAYOUT ENGINE ---
    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;

    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.height = isMobile ? '82vh' : '75vh';
    container.style.maxHeight = '650px';
    container.style.overflow = 'hidden';

    const panelWrapper = document.createElement('div');
    panelWrapper.style.display = 'flex';
    panelWrapper.style.flexDirection = isMobile ? 'column' : 'row';
    panelWrapper.style.flex = '1';
    panelWrapper.style.overflow = 'hidden';
    panelWrapper.style.minHeight = '0';

    container.innerHTML = '';
    container.appendChild(panelWrapper);
    panelWrapper.appendChild(listEl);
    panelWrapper.appendChild(detailEl);
    container.appendChild(actionsEl);

    listEl.style.flex = isMobile ? '0 0 42%' : '0 0 40%';
    listEl.style.minHeight = '0';
    listEl.style.overflowY = 'auto';
    listEl.style.borderRight = isMobile ? 'none' : '1px solid var(--border-color)';
    listEl.style.borderBottom = isMobile ? '1px solid var(--border-color)' : 'none';
    listEl.style.padding = '0';

    detailEl.style.flex = '1';
    detailEl.style.minHeight = '0';
    detailEl.style.overflowY = 'auto';
    detailEl.style.padding = '0 15px';
    detailEl.style.boxSizing = 'border-box';

    // --- LIGHT MODE / CONTRAST DETECTION ---
    const isLight = document.body.classList.contains('light-mode');
    const displayColor = _getContrastColorForClass(starData.class, starData.color, isLight);
    const assetPath = `assets/${String(starData.class || 'g').toLowerCase()}_class.png`;
    const scoopSafety = _isScoopSafeForPlayer(starData);

    // --- XP, FIRST-SCAN DISCOVERY & MK FELLOWSHIP LOGIC ---
    let xpMessage = "";
    let isNewScan = false;
    const scanKey = `STAR_SCAN_${starId}`;
    const ledger = _getCartographyLedger();

    if (starData.class && !ledger.scannedClasses.includes(starData.class)) {
        ledger.scannedClasses.push(starData.class);
    }

    if (typeof discoveredLocations !== 'undefined' && discoveredLocations.has && !discoveredLocations.has(scanKey)) {
        discoveredLocations.add(scanKey);
        isNewScan = true;
        if (typeof playerXP !== 'undefined') playerXP += 25;
        xpMessage = `<div style="color:var(--success); font-weight:bold; margin: 8px 0; font-size: 11px;">+25 XP (FIRST-SCAN BONUS)</div>`;

        const hasVoidDiver = _cartoHasPerk('VOID_DIVER');
        const engramChance = hasVoidDiver ? 0.25 : 0.10;

        if (Math.random() < engramChance) {
            if (_cartoSafeAddCargo('ENCRYPTED_ENGRAM', 1) > 0) {
                if (typeof logMessage === 'function') {
                    logMessage("<span style='color:#DDA0DD'>[ SENSORS ] Anomaly detected in the stellar corona. Tractor beam recovered 1x Encrypted Engram!</span>");
                }
                if (typeof soundManager !== 'undefined') soundManager.playGain();
                xpMessage += `<div style="color:#DDA0DD; font-weight:bold; margin-bottom: 8px; font-size: 11px;">+1 ENCRYPTED ENGRAM RECOVERED</div>`;
            } else if (typeof logMessage === 'function') {
                logMessage("<span style='color:var(--warning)'>[ SENSORS ] Engram detected in the stellar corona, but cargo hold is full!</span>");
            }
        }

        // Check Morgan-Keenan 7-Class Fellowship Completion (O-B-A-F-G-K-M)
        const allSeven = ['O', 'B', 'A', 'F', 'G', 'K', 'M'].every(c => ledger.scannedClasses.includes(c));
        if (allSeven && !ledger.fellowshipAwarded) {
            ledger.fellowshipAwarded = true;
            if (typeof playerXP !== 'undefined') playerXP += 500;
            if (typeof playerCredits !== 'undefined') playerCredits += 2500;
            const gotData = _cartoSafeAddCargo('PLANETARY_DATA', 1);

            if (typeof addMilestone === 'function') {
                addMilestone("Cataloged all seven Morgan-Keenan spectral classes (O–M) for the University of Cygnus Prime.");
            }
            if (typeof logMessage === 'function') {
                logMessage(`<span style="color:var(--gold-text); font-weight:bold;">★ MORGAN-KEENAN FELLOWSHIP AWARDED ★</span> All 7 spectral classes cataloged! Cygnus Prime wired <b>+2,500c</b>, <b>+500 XP</b>${gotData > 0 ? ', and <b>1x Planetary Data</b>' : ''}!`);
            }
            xpMessage += `<div style="color:var(--gold-text); font-weight:bold; margin-bottom:8px; font-size:11px;">★ MK FELLOWSHIP COMPLETE (+2,500c, +500 XP)</div>`;
            if (typeof showToast === 'function') showToast("MK FELLOWSHIP: +2,500c & +500 XP!", "success");
            if (typeof soundManager !== 'undefined') soundManager.playGain();
        } else {
            if (typeof showToast === 'function') showToast("STELLAR DATA RECORDED", "success");
            if (typeof soundManager !== 'undefined') soundManager.playScan();
        }

        const catCount = _getCatalogedStarCount();
        if (catCount >= 10 && !ledger.milestone10) {
            ledger.milestone10 = true;
            if (typeof addMilestone === 'function') addMilestone("Cataloged 10 distinct star systems via Deep Stellar Spectroscopy.");
        } else if (catCount >= 25 && !ledger.milestone25) {
            ledger.milestone25 = true;
            if (typeof addMilestone === 'function') addMilestone("Cataloged 25 star systems—recognized as a Master Astrometrist.");
        }
    } else {
        xpMessage = `<div style="color:var(--item-desc-color); font-size: 10px; margin: 8px 0;">DATA PREVIOUSLY RECORDED</div>`;
    }

    const totalCataloged = _getCatalogedStarCount();
    const mkCode = starData.mkCode || `${starData.class}V`;
    const fullMkLabel = starData.companionMk ? `${mkCode} + ${starData.companionMk}` : mkCode;

    // --- LEFT PANEL: SENSOR DATA, SPECTRUM BAR, H-R DIAGRAM & FELLOWSHIP TRACKER ---
    listEl.innerHTML = `
        <div style="padding: 15px; border-bottom: 1px solid var(--border-color); background: rgba(0,0,0,0.1);">
            <h4 style="color:var(--accent-color); margin: 0 0 10px 0; letter-spacing: 1px;">[ SENSOR TELEMETRY ]</h4>
            <div style="font-size: 11px; color: var(--success); font-family: 'Roboto Mono', monospace; line-height: 1.65;">
                &gt; MK SPECTRAL... <span style="float:right; color:${displayColor}; font-weight:bold;">[${_cartoEscapeHtml(fullMkLabel)}]</span><br>
                &gt; PEAK WAVE... <span style="float:right;">[${_cartoEscapeHtml(starData.peakNm || 'Visible')}]</span><br>
                &gt; MASS / RADIUS... <span style="float:right;">[${_cartoEscapeHtml(starData.mass || 'OK')} · ${_cartoEscapeHtml(starData.radius || '1 R☉')}]</span><br>
                &gt; LUMINOSITY... <span style="float:right;">[${_cartoEscapeHtml(starData.luminosity || 'OK')}]</span><br>
                &gt; HABITABLE ZONE... <span style="float:right;">[${_cartoEscapeHtml(starData.hzAU || 'N/A')}]</span><br>
                &gt; METALLICITY... <span style="float:right;">[${_cartoEscapeHtml(starData.metallicity || '+0.00')} Fe/H]</span><br>
                &gt; LIFESPAN EST... <span style="float:right;">[${_cartoEscapeHtml(starData.lifespan || 'OK')}]</span><br>
                &gt; SCOOP SAFETY... <span style="float:right; color:${scoopSafety.color}; font-weight:bold;">[${scoopSafety.label}]</span>
            </div>
            ${_generateAbsorptionSpectrumBar(starData)}
        </div>
        <div style="padding: 15px;">
            <h4 style="color:var(--text-color); margin: 0 0 8px 0; font-size: 12px; letter-spacing: 1px;">ARCHIVE: MORGAN-KEENAN SYSTEM</h4>
            <p style="font-size: 11px; color: var(--item-desc-color); line-height: 1.55; margin:0 0 10px 0;">
                The MK system classifies stars by photospheric temperature, luminosity class, and spectral absorption lines.
            </p>
            <div style="text-align: center; margin-top: 8px;">
                ${generateHRDiagram(starData.class, displayColor, isLight, mkCode)}
                <div style="font-size: 9px; margin-top: 6px; color: var(--item-desc-color); letter-spacing: 1px;">FIG 1: HERTZSPRUNG–RUSSELL DIAGRAM</div>
            </div>
            ${_generateSpectralProgressStrip(starData.class, isLight)}
            <div style="margin-top:10px; font-size:10px; color:var(--accent-color); text-align:center; letter-spacing:1px;">
                TOTAL STARS CATALOGED: <b>${totalCataloged}</b>
            </div>
        </div>
    `;

    const stellarReportHTML = generateStellarReport(starData, starId);

    // --- RIGHT PANEL: VISUALS & STATS ---
    detailEl.innerHTML = `
        <div style="display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 18px 0;">
            <div style="text-align: center;">
                <h3 style="color:${displayColor}; margin: 0; font-size: 20px; text-transform: uppercase;">${_cartoEscapeHtml(starData.designation)}</h3>
                <div style="color:var(--accent-color); font-size: 10px; letter-spacing: 2px;">REGION: ${_cartoEscapeHtml(starData.sectorName)} · ${_cartoEscapeHtml(fullMkLabel)} ${_cartoEscapeHtml(starData.name.toUpperCase())}${starData.companionMk ? ' (BINARY)' : ''}</div>
            </div>
            
            <img src="${assetPath}" alt="Star" onerror="this.style.display='none'" style="width: 175px; height: 175px; object-fit: contain; filter: drop-shadow(0 0 30px ${displayColor}); animation: starPulse 4s infinite ease-in-out;">
            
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
                <p style="color:var(--text-color); font-style:italic; margin:0; line-height:1.45; font-size: 12px;">"${_cartoEscapeHtml(starData.desc)}"</p>
                ${starData.fieldNote ? `<p style="color:var(--item-desc-color); margin:8px 0 0 0; line-height:1.45; font-size:11px;"><b>Cygnus Note:</b> ${_cartoEscapeHtml(starData.fieldNote)}</p>` : ''}
            </div>

            <div style="width: 100%; text-align: left;">
                ${stellarReportHTML}
            </div>
        </div>
    `;

    const [sx, sy] = String(starId || "").split('_').map(Number);
    const isAtStar = !isNaN(sx) && !isNaN(sy) && typeof playerX !== 'undefined' && sx === playerX && sy === playerY;
    const starTile = (isAtStar && typeof chunkManager !== 'undefined') ? chunkManager.getTile(sx, sy) : null;
    const canScoopNow = Boolean(
        isAtStar &&
        starTile &&
        !starTile.scoopedThisVisit &&
        typeof scoopHydrogen === 'function' &&
        typeof playerFuel !== 'undefined' &&
        typeof MAX_FUEL !== 'undefined' &&
        playerFuel < MAX_FUEL
    );

    const scoopBtnColor = scoopSafety.safe ? 'var(--warning)' : 'var(--danger)';
    const scoopBtnLabel = scoopSafety.safe
        ? `⛽ SCOOP CORONA (${starData.scoopYield})`
        : `☢️ SCOOP CORONA (${starData.scoopYield} · -20 HULL)`;

    actionsEl.innerHTML = `
        <div style="display:flex; gap:10px; justify-content:center; padding:8px 15px; flex-wrap:wrap;">
            ${isAtStar ? `
                <button class="action-button" onclick="closeGenericModal(); currentSystemData = generateStarSystem(${sx}, ${sy}); if(typeof selectedPlanetIndex!=='undefined') selectedPlanetIndex=-1; changeGameState(GAME_STATES.SYSTEM_MAP);" style="border-color: var(--success); color: var(--success); flex:1; min-width:150px; max-width:220px; margin:0;">
                    ENTER STAR SYSTEM
                </button>
            ` : ''}
            ${canScoopNow ? `
                <button class="action-button" onclick="closeGenericModal(); scoopHydrogen();" style="border-color: ${scoopBtnColor}; color: ${scoopBtnColor}; flex:1; min-width:150px; max-width:240px; margin:0;">
                    ${scoopBtnLabel}
                </button>
            ` : ''}
            <button class="action-button" onclick="closeGenericModal()" style="border-color: ${displayColor}; color: ${displayColor}; flex:1; min-width:140px; max-width:220px; margin:0;">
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

    const planetPills = [];

    planets.forEach((p, idx) => {
        if (!p || !p.biome) return;
        const bId = p.biome.id || p.biomeKey;
        let pillColor = 'var(--item-desc-color)';
        let pillIcon = '🪐';

        const colId = `${x}_${y}_p${idx}`;
        const hasColony = typeof playerColonies !== 'undefined' && playerColonies && playerColonies[colId] && playerColonies[colId].established;

        if ((typeof BiomeUtils !== 'undefined' && BiomeUtils.isHabitableBiome(bId)) || ['TERRAN', 'OCEANIC', 'TOXIC', 'BIOLUMINESCENT', 'MYCELIAL', 'TIDAL_LOCKED'].includes(bId)) {
            hasHabitable = true;
            pillColor = 'var(--success)';
            pillIcon = '🌍';
        }
        if (['GAS_GIANT', 'ICE_GIANT'].includes(bId)) {
            hasGasGiant = true;
            pillColor = 'var(--accent-color)';
            pillIcon = '💨';
        }
        if (bId === 'CRYSTAL') {
            hasCrystals = true;
            pillColor = '#FF33FF';
            pillIcon = '🔮';
        }
        if (['TOMB_WORLD', 'ARCHIVE_WORLD'].includes(bId)) {
            hasPrecursor = true;
            pillColor = '#DDA0DD';
            pillIcon = '🏛️';
        }
        if (bId === 'MACHINE_WORLD') {
            hasMachine = true;
            pillColor = '#00E0E0';
            pillIcon = '💻';
        }
        if (['IRRADIATED', 'GLASS_WASTELAND'].includes(bId)) {
            hasIrradiated = true;
            pillColor = 'var(--warning)';
            pillIcon = '☢️';
        }
        if (bId === 'DEATH_WORLD') {
            hasDeathWorld = true;
            pillColor = 'var(--danger)';
            pillIcon = '🦴';
        }
        if (hasColony) {
            pillColor = 'var(--gold-text)';
            pillIcon = '🏢';
        }

        planetPills.push(
            `<span style="display:inline-block; font-size:10px; color:${pillColor}; border:1px solid ${pillColor}; background:rgba(0,0,0,0.35); padding:2px 7px; border-radius:10px; margin:2px 4px 2px 0;">${pillIcon} P${idx + 1}: ${_cartoEscapeHtml(p.biome.name)}${hasColony ? ' ★' : ''}</span>`
        );
    });

    let chemistry = "";
    if (["O", "B"].includes(starData.class)) {
        chemistry = "Heavy ultraviolet output. High metallicity in the corona indicates recent local supernova activity. Trace amounts of exotic heavy elements detected in the stellar wind.";
    } else if (["A", "F", "G"].includes(starData.class)) {
        chemistry = "Stable fusion cycle. Spectral absorption lines show distinct traces of carbon, silicates, and water vapor in the inner system. Optimal conditions for complex molecular synthesis.";
    } else {
        chemistry = "Deep convective zones churning. High probability of sudden magnetic reconnection events (flares). The local heliosphere is dense with ionized iron and sluggish plasma.";
    }
    if (starData.companionMk) {
        chemistry += ` <span style="color:var(--accent-color);">Spectroscopic Doppler shifts confirm a close ${_cartoEscapeHtml(starData.companionMk)} binary companion perturbing outer asteroid orbits.</span>`;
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

    const orbitalStripHtml = planetPills.length > 0
        ? `<div style="margin:8px 0 10px 0; line-height:1.8;">${planetPills.join('')}</div>`
        : '';

    return `
        <h4 style="color:var(--text-color); margin: 0 0 8px 0; font-size: 12px; letter-spacing: 1px; border-bottom: 1px solid var(--border-color); padding-bottom: 5px;">ASTROCHEMISTRY</h4>
        <p style="font-size: 11px; color: var(--item-desc-color); line-height: 1.6; margin: 0 0 14px 0;">${chemistry}</p>
        
        <h4 style="color:var(--text-color); margin: 0 0 8px 0; font-size: 12px; letter-spacing: 1px; border-bottom: 1px solid var(--border-color); padding-bottom: 5px;">SYSTEM &amp; ASTROBIOLOGY</h4>
        ${alertHtml}
        <p style="font-size: 11px; color: var(--item-desc-color); line-height: 1.6; margin: 0 0 6px 0;">
            <span style="color:#888;">Orbital Bodies: <b>${planets.length}</b>${hasGasGiant ? ' (Includes Skimmable Giant)' : ''}</span>
        </p>
        ${orbitalStripHtml}
        <p style="font-size: 11px; color: var(--item-desc-color); line-height: 1.6; margin: 0 0 14px 0;">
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

    // Normalize roll by total weight so registered custom spectral classes are always reachable
    const roll = rand * _getTotalSpectralRarity();
    let cumulative = 0;
    let selectedClass = SPECTRAL_CLASSES[SPECTRAL_CLASSES.length - 1];

    for (let i = 0; i < SPECTRAL_CLASSES.length; i++) {
        cumulative += Math.max(0, SPECTRAL_CLASSES[i].rarity || 0);
        if (roll <= cumulative) {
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

    // Deterministic MK sub-digit (0–9), luminosity class, metallicity [Fe/H], and optional binary companion
    const subDigit = Math.floor((seed * 1000) % 10);
    const lumPool = Array.isArray(selectedClass.lumClasses) && selectedClass.lumClasses.length > 0
        ? selectedClass.lumClasses
        : ["V"];
    const lumClass = lumPool[Math.floor((seed * 10000) % lumPool.length)];
    const mkCode = `${selectedClass.class}${subDigit}${lumClass}`;

    const metalRaw = (((seed * 73) % 1) * 0.90) - 0.55; // -0.55 to +0.35 dex
    const metallicity = `${metalRaw >= 0 ? '+' : ''}${metalRaw.toFixed(2)}`;

    // ~22% spectroscopic binary systems (cooler companion star)
    let companionMk = null;
    if (((seed * 137) % 1) < 0.22) {
        const compClasses = ["K", "M", "M"];
        const compLetter = compClasses[Math.floor((seed * 311) % compClasses.length)];
        const compSub = Math.floor((seed * 521) % 10);
        companionMk = `${compLetter}${compSub}V`;
    }

    const result = {
        designation: `${actualSectorPrefix.toUpperCase()}-${greekModifier.toUpperCase()} ${number}`,
        sectorName: fullSectorName,
        mkCode,
        subDigit,
        lumClass,
        metallicity,
        companionMk,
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

function generateHRDiagram(starClass, displayColor, isLight, mkCode = null) {
    const bg = "var(--bg-color)";
    const gridColor = "var(--border-color)";
    const textColor = "var(--item-desc-color)";

    const curve1 = isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.04)";
    const curve2 = isLight ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.10)";
    const branchStroke = isLight ? "rgba(180,100,0,0.18)" : "rgba(255,180,80,0.16)";
    const crosshair = isLight ? "rgba(0,0,0,0.22)" : "rgba(255,255,255,0.32)";

    const classCoords = {
        'O': { x: 14, y: 18 },
        'B': { x: 28, y: 31 },
        'A': { x: 43, y: 48 },
        'F': { x: 58, y: 63 },
        'G': { x: 70, y: 74 },
        'K': { x: 83, y: 84 },
        'M': { x: 92, y: 90 }
    };

    const basePos = classCoords[starClass] || { x: 50, y: 50 };
    let posX = basePos.x;
    let posY = basePos.y;

    // Fine-tune position by MK sub-digit (0-9) and lift Supergiants/Giants above Main Sequence
    if (mkCode) {
        const m = String(mkCode).match(/^[A-Z](\d)?(Ia|Ib|II|III|IV|V)?/i);
        if (m) {
            const sub = m[1] !== undefined ? parseInt(m[1], 10) : 5;
            const lum = m[2] || 'V';
            posX = Math.max(8, Math.min(95, posX + ((sub - 5) * 0.7)));
            if (lum === 'Ia') posY = Math.max(12, posY - 26);
            else if (lum === 'Ib') posY = Math.max(15, posY - 20);
            else if (lum === 'II') posY = Math.max(18, posY - 16);
            else if (lum === 'III') posY = Math.max(24, posY - 18);
            else if (lum === 'IV') posY = Math.max(28, posY - 6);
        }
    }

    const badgeLabel = mkCode ? mkCode : `CLASS-${starClass}`;

    return `
        <div style="position: relative; width: 100%; height: 140px; background: ${bg}; border: 1px solid var(--border-color); overflow: hidden; font-family: 'Roboto Mono', monospace; border-radius: 4px;">
            <div style="position: absolute; bottom: 4px; left: 8px; right: 8px; display:flex; justify-content:space-between; font-size: 8px; color: ${textColor}; letter-spacing: 1px;">
                <span>← HOTTER (K)</span>
                <span>COOLER →</span>
            </div>
            <div style="position: absolute; top: 8px; left: 8px; font-size: 9px; color: ${textColor}; transform: rotate(-90deg); transform-origin: 0 0; letter-spacing: 1px;">LUMINOSITY</div>
            
            <div style="position: absolute; top: 25%; left: 0; right: 0; border-top: 1px dashed ${gridColor};"></div>
            <div style="position: absolute; top: 50%; left: 0; right: 0; border-top: 1px dashed ${gridColor};"></div>
            <div style="position: absolute; top: 75%; left: 0; right: 0; border-top: 1px dashed ${gridColor};"></div>
            <div style="position: absolute; left: 33%; top: 0; bottom: 0; border-left: 1px dashed ${gridColor};"></div>
            <div style="position: absolute; left: 66%; top: 0; bottom: 0; border-left: 1px dashed ${gridColor};"></div>

            <svg viewBox="0 0 300 140" preserveAspectRatio="none" width="100%" height="100%" style="position: absolute; top: 0; left: 0;">
                <!-- Main Sequence Band -->
                <path d="M 18 14 Q 145 86 285 130" fill="none" stroke="${curve1}" stroke-width="28" stroke-linecap="round"/>
                <path d="M 18 14 Q 145 86 285 130" fill="none" stroke="${curve2}" stroke-width="9" stroke-linecap="round"/>
                <!-- Giant & Supergiant Branches -->
                <path d="M 165 70 Q 225 46 282 38" fill="none" stroke="${branchStroke}" stroke-width="10" stroke-linecap="round"/>
                <path d="M 55 16 Q 170 18 278 20" fill="none" stroke="${branchStroke}" stroke-width="6" stroke-dasharray="6 4" stroke-linecap="round"/>
            </svg>
            
            <div style="position: absolute; left: ${posX.toFixed(1)}%; top: ${posY.toFixed(1)}%; transform: translate(-50%, -50%); z-index: 10;">
                <div style="position: absolute; top: -15px; left: -15px; width: 30px; height: 30px; border-radius: 50%; border: 1px solid ${displayColor}; animation: starPulse 2s infinite;"></div>
                <div style="position: absolute; top: -4px; left: -4px; width: 8px; height: 8px; border-radius: 50%; background: ${displayColor}; box-shadow: 0 0 10px ${displayColor};"></div>
                <div style="position: absolute; top: -20px; left: 0; width: 1px; height: 40px; background: ${crosshair};"></div>
                <div style="position: absolute; top: 0; left: -20px; width: 40px; height: 1px; background: ${crosshair};"></div>
            </div>
            
            <div style="position: absolute; top: 8px; right: 8px; font-size: 10px; color: ${displayColor}; text-align: right; text-shadow: 0 0 5px ${isLight ? 'rgba(255,255,255,0.8)' : 'rgba(0,0,0,0.8)'}; font-weight: bold;">
                TARGET LOCKED<br>
                <span style="color:var(--text-color);">${_cartoEscapeHtml(badgeLabel)}</span>
            </div>
        </div>
    `;
}

// ==========================================
// --- PUBLIC EXPANDABILITY API ---
// ==========================================

window.CartographyUtils = {
    getSpectralClass: (letter) => SPECTRAL_CLASSES.find(c => c.class === String(letter || "").toUpperCase()) || null,
    getAllSpectralClasses: () => SPECTRAL_CLASSES.slice(),
    getStarData: generateStarData,
    isScoopSafeForPlayer: _isScoopSafeForPlayer,
    isStarScanned: (x, y) => Boolean(
        typeof discoveredLocations !== 'undefined' &&
        discoveredLocations.has &&
        discoveredLocations.has(`STAR_SCAN_${x}_${y}`)
    ),
    getCatalogedStarCount: _getCatalogedStarCount,
    getScannedClasses: () => _getCartographyLedger().scannedClasses.slice(),
    getSurveyProgress: () => {
        const ledger = _getCartographyLedger();
        return {
            scannedClasses: ledger.scannedClasses.slice(),
            totalClasses: 7,
            starsCataloged: _getCatalogedStarCount(),
            fellowshipAwarded: Boolean(ledger.fellowshipAwarded)
        };
    },
    clearCache: () => {
        _starDataCache.clear();
        _starDataCacheSeed = null;
        _cachedTotalRarity = null;
    },
    registerSpectralClass: (def) => {
        if (!def || !def.class || !def.name) return false;
        const normalized = {
            color: "#FFFFFF",
            lumClasses: ["V"],
            temp: "5,000K",
            peakNm: "550 nm",
            hzAU: "1.0 AU",
            mass: "1.0 M☉",
            radius: "1.0 R☉",
            luminosity: "1.0 L☉",
            lifespan: "~10 Gyr",
            absorption: "Standard Continuum",
            bandPositions: [20, 50, 80],
            hazard: "NONE",
            rarity: 0.01,
            scoopYield: 50,
            desc: "An unusual stellar classification.",
            ...def
        };
        const idx = SPECTRAL_CLASSES.findIndex(c => c.class === normalized.class);
        if (idx !== -1) SPECTRAL_CLASSES[idx] = normalized;
        else SPECTRAL_CLASSES.push(normalized);
        _starDataCache.clear();
        _cachedTotalRarity = null;
        return true;
    }
};

// --- END OF FILE cartography.js ---
