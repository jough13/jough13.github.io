
// ==========================================
// --- ASTROPHYSICS: DEEP SCAN UI ---
// ==========================================

function evaluateStar(starData, starId) {
    // 1. Initialize the modal with your standard header
    openGenericModal("STELLAR CARTOGRAPHY");

    // 2. Target the core modal elements
    const container = document.getElementById('genericModalContent');
    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');

    // --- LAYOUT ENGINE RESET ---
    container.style.display = 'flex';
    container.style.flexDirection = 'column';
    container.style.height = '75vh'; 
    container.style.maxHeight = '650px'; // Increased height for more content
    container.style.overflow = 'hidden';

    const panelWrapper = document.createElement('div');
    panelWrapper.style.display = 'flex';
    panelWrapper.style.flexDirection = 'row';
    panelWrapper.style.flex = '1';
    panelWrapper.style.overflow = 'hidden';
    panelWrapper.style.minHeight = '0'; // THE CRITICAL FIX

    container.innerHTML = '';
    container.appendChild(panelWrapper);
    panelWrapper.appendChild(listEl);
    panelWrapper.appendChild(detailEl);
    container.appendChild(actionsEl);

    // Style the panels
    listEl.style.flex = '0 0 40%';
    listEl.style.minHeight = '0'; // Allows Flexbox to trigger scrollbars
    listEl.style.overflowY = 'auto';
    listEl.style.borderRight = '1px solid var(--border-color)';
    listEl.style.padding = '0';

    detailEl.style.flex = '1';
    detailEl.style.minHeight = '0'; // Allows Flexbox to trigger scrollbars
    detailEl.style.overflowY = 'auto';
    detailEl.style.padding = '0 15px';
    detailEl.style.boxSizing = 'border-box';

    // --- LIGHT MODE / CONTRAST DETECTION ---
    let isLight = document.body.classList.contains('light-mode');
    let displayColor = starData.color;
    if (isLight) {
        if (starData.class === "A") displayColor = "#444444";
        else if (starData.class === "F") displayColor = "#999900";
        else if (starData.class === "B") displayColor = "#3355BB";
        else if (starData.class === "O") displayColor = "#0033AA";
    }

    const assetPath = `assets/${starData.class.toLowerCase()}_class.png`;

    // --- LEFT PANEL: SENSOR DATA & H-R DIAGRAM ---
    listEl.innerHTML = `
        <div style="padding: 15px; border-bottom: 1px solid var(--border-color); background: rgba(0,0,0,0.1);">
            <h4 style="color:var(--accent-color); margin: 0 0 10px 0; letter-spacing: 1px;">[ SENSOR TELEMETRY ]</h4>
            <div style="font-size: 11px; color: var(--success); font-family: 'Roboto Mono', monospace; line-height: 1.6;">
                > SPECTROSCOPY... <span style="float:right;">[OK]</span><br>
                > PHOTOSPHERE... <span style="float:right;">[OK]</span><br>
                > STELLAR MASS... <span style="float:right;">[OK]</span><br>
                > LUMINOSITY... <span style="float:right;">[OK]</span>
            </div>
        </div>
        <div style="padding: 15px;">
            <h4 style="color:var(--text-color); margin: 0 0 10px 0; font-size: 12px; letter-spacing: 1px;">ARCHIVE: MORGAN-KEENAN SYSTEM</h4>
            <p style="font-size: 11px; color: var(--item-desc-color); line-height: 1.6; margin-bottom: 15px;">
                The MK system categorizes stars by temperature and spectrum.
            </p>
            <div style="text-align: center; margin-top: 15px;">
                ${typeof generateHRDiagram === 'function' ? generateHRDiagram(starData.class, displayColor, isLight) : '[DIAGRAM ERROR]'}
                <div style="font-size: 9px; margin-top: 8px; color: var(--item-desc-color); letter-spacing: 1px;">FIG 1: H-R DIAGRAM</div>
            </div>
        </div>
    `;

    // --- XP & DISCOVERY LOGIC ---
    let xpMessage = "";
    const scanKey = `STAR_SCAN_${starId}`;
    if (typeof discoveredLocations !== 'undefined' && !discoveredLocations.has(scanKey)) {
        discoveredLocations.add(scanKey);
        playerXP += 25;
        xpMessage = `<div style="color:var(--success); font-weight:bold; margin: 10px 0; font-size: 11px;">+25 XP (FIRST-SCAN BONUS)</div>`;
        
        // Engram Drop logic moved here so both the Hotkey (V) and UI Button can trigger it!
        const hasVoidDiver = typeof playerPerks !== 'undefined' && 
            ((playerPerks.has && playerPerks.has('VOID_DIVER')) || 
             (playerPerks.includes && playerPerks.includes('VOID_DIVER')));

        const engramChance = hasVoidDiver ? 0.25 : 0.10;
        
        if (Math.random() < engramChance) {
            // Check Cargo Capacity before dropping!
            const spaceLeft = PLAYER_CARGO_CAPACITY - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);
            if (spaceLeft >= 1) {
                playerCargo['ENCRYPTED_ENGRAM'] = (playerCargo['ENCRYPTED_ENGRAM'] || 0) + 1;
                if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
                logMessage("<span style='color:#DDA0DD'>[ SENSORS ] Anomaly detected in the stellar corona. Tractor beam recovered 1x Encrypted Engram!</span>");
                if (typeof soundManager !== 'undefined') soundManager.playGain();
                xpMessage += `<div style="color:#DDA0DD; font-weight:bold; margin-bottom: 10px; font-size: 11px;">+1 ENCRYPTED ENGRAM</div>`;
            } else {
                logMessage("<span style='color:var(--warning)'>[ SENSORS ] Engram detected in the stellar corona, but cargo hold is full!</span>");
            }
        }

        if (typeof checkLevelUp === 'function') checkLevelUp();
        if (typeof showToast === 'function') showToast("STELLAR DATA RECORDED", "success");
        if (typeof soundManager !== 'undefined') soundManager.playScan();
    } else {
        xpMessage = `<div style="color:var(--item-desc-color); font-size: 10px; margin: 10px 0;">DATA PREVIOUSLY RECORDED</div>`;
    }
    
    // --- Generate the new detailed report ---
    const stellarReportHTML = typeof generateStellarReport === 'function' ? generateStellarReport(starData, starId) : "";

    // --- RIGHT PANEL: VISUALS & STATS ---
    detailEl.innerHTML = `
        <div style="display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 20px 0;">
            <div style="text-align: center;">
                <h3 style="color:${displayColor}; margin: 0; font-size: 20px; text-transform: uppercase;">${starData.designation}</h3>
                <div style="color:var(--accent-color); font-size: 10px; letter-spacing: 2px;">REGION: ${starData.sectorName}</div>
            </div>
            
            <img src="${assetPath}" alt="Star" style="width: 200px; height: 200px; object-fit: contain; filter: drop-shadow(0 0 30px ${displayColor}); animation: starPulse 4s infinite ease-in-out;">
            
            ${xpMessage}
            
            <div style="width: 100%; background: var(--panel-bg); border: 1px solid var(--border-color); padding: 15px; border-radius: 4px; box-sizing: border-box;">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                    <div>
                        <span style="font-size:9px; color:var(--accent-color); display:block;">TEMPERATURE</span>
                        <div style="font-size:13px; font-weight:bold;">${starData.temp}</div>
                    </div>
                    <div>
                        <span style="font-size:9px; color:var(--accent-color); display:block;">RADIATION</span>
                        <div style="font-size:13px; font-weight:bold; color:${starData.hazard === 'NONE' ? 'var(--success)' : 'var(--danger)'}">${starData.hazard}</div>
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
                <p style="color:var(--item-desc-color); font-style:italic; margin:0; line-height:1.4; font-size: 12px;">"${starData.desc}"</p>
            </div>

            <!-- Inject the detailed report -->
            <div style="width: 100%; text-align: left;">
                ${stellarReportHTML}
            </div>
        </div>
    `;

    // --- BUTTONS ---
    actionsEl.innerHTML = `
        <button class="action-button" onclick="closeGenericModal()" style="border-color: ${displayColor}; color: ${displayColor}; width: 200px; margin: 10px auto;">
            CLOSE SENSORS
        </button>
    `;
}


function generateStellarReport(starData, starId) {
    // 1. Extract coordinates and peek at the system's actual generated planets
    const [x, y] = starId.split('_').map(Number);
    const system = generateStarSystem(x, y); // Safe to call, it caches the result!
    const planets = system.planets;
    
    // 2. Analyze the system composition
    let hasHabitable = false;
    let hasGasGiant = false;
    let hasCrystals = false;
    
    planets.forEach(p => {
        const bId = p.biome.id || p.biomeKey;
        // Use BiomeUtils to accurately check for all habitable environments
        if ((typeof BiomeUtils !== 'undefined' && BiomeUtils.isHabitableBiome(bId)) || ['TERRAN', 'OCEANIC', 'TOXIC'].includes(bId)) {
            hasHabitable = true; 
        }
        if (['GAS_GIANT', 'ICE_GIANT'].includes(bId)) hasGasGiant = true; 
        if (bId === 'CRYSTAL') hasCrystals = true; 
    });


    // 3. Generate Astrochemistry (Based on Star Class)
    let chemistry = "";
    if (["O", "B"].includes(starData.class)) {
        chemistry = "Heavy ultraviolet output. High metallicity in the corona indicates recent local supernova activity. Trace amounts of exotic heavy elements detected in the stellar wind.";
    } else if (["A", "F", "G"].includes(starData.class)) {
        chemistry = "Stable fusion cycle. Spectral absorption lines show distinct traces of carbon, silicates, and water vapor in the inner system. Optimal conditions for complex molecular synthesis.";
    } else { // K, M
        chemistry = "Deep convective zones churning. High probability of sudden magnetic reconnection events (flares). The local heliosphere is dense with ionized iron and sluggish plasma.";
    }

    // 4. Generate Astrobiology/System (Based on Planets)
    let biology = "";
    if (hasHabitable) {
        biology = "<span style='color:var(--success)'>Positive Biosignatures.</span> Atmospheric spectroscopy of local planetary bodies reveals non-equilibrium oxygen/methane mixtures, strongly indicating active metabolic processes.";
    } else if (hasCrystals) {
        biology = "<span style='color:#FF33FF'>Exotic Lithosphere Detected.</span> Sensors are picking up crystalline resonance patterns. Standard biological models do not apply; potential silicon-based matrices present.";
    } else if (planets.length > 0) {
        if (hasGasGiant) {
            biology = "Massive gravimetric shadows detected (Gas/Ice Giants). The planetary bodies fall outside the habitable Goldilocks zone. Lithospheric analysis shows predominantly sterile, inorganic crusts.";
        } else {
            biology = "Planetary bodies detected, but environmental conditions are harsh. No complex organic compounds or viable biospheres registered on deep-range scans.";
        }
    } else {
        biology = "No distinct planetary accretion detected. The local space is likely swept clean by intense stellar winds or ancient gravitational perturbations.";
    }

    // 5. Construct the UI HTML
    return `
        <h4 style="color:var(--text-color); margin: 0 0 10px 0; font-size: 12px; letter-spacing: 1px; border-bottom: 1px solid var(--border-color); padding-bottom: 5px;">ASTROCHEMISTRY</h4>
        <p style="font-size: 11px; color: var(--item-desc-color); line-height: 1.6; margin-bottom: 15px;">${chemistry}</p>
        
        <h4 style="color:var(--text-color); margin: 0 0 10px 0; font-size: 12px; letter-spacing: 1px; border-bottom: 1px solid var(--border-color); padding-bottom: 5px;">SYSTEM & ASTROBIOLOGY</h4>
        <p style="font-size: 11px; color: var(--item-desc-color); line-height: 1.6; margin-bottom: 15px;">
            <span style="color:#888;">Orbital Bodies: ${planets.length}</span><br>
            ${biology}
        </p>
    `;
}

// ==========================================
// --- ASTROPHYSICS: SPECTRAL CLASSES ---
// ==========================================

const SPECTRAL_CLASSES = [
    { class: "O", color: "#99BBFF", name: "Blue Supergiant", temp: "≥ 30,000K", hazard: "SEVERE RADIATION", rarity: 0.02, scoopYield: 150, desc: "A short-lived, fiercely hot colossus emitting massive amounts of ionizing ultraviolet radiation." },
    { class: "B", color: "#BBCCFF", name: "Blue-White Giant", temp: "10,000K - 30,000K", hazard: "HIGH RADIATION", rarity: 0.06, scoopYield: 100, desc: "A highly luminous star with intense stellar winds and dangerous radiation output." },
    { class: "A", color: "#FFFFFF", name: "White Star", temp: "7,500K - 10,000K", hazard: "MODERATE GLARE", rarity: 0.12, scoopYield: 75, desc: "A rapidly rotating, incredibly bright star with strong hydrogen absorption lines." },
    { class: "F", color: "#FFFFDD", name: "Yellow-White Dwarf", temp: "6,000K - 7,500K", hazard: "NONE", rarity: 0.15, scoopYield: 60, desc: "A stable, massive main-sequence star often surrounded by rich planetary systems." },
    { class: "G", color: "#FFDD00", name: "Yellow Dwarf", temp: "5,200K - 6,000K", hazard: "NONE", rarity: 0.20, scoopYield: 50, desc: "A stable, mid-sized star. Conditions in its habitable zone are ideal for terrestrial life." },
    { class: "K", color: "#FFAA00", name: "Orange Dwarf", temp: "3,700K - 5,200K", hazard: "NONE", rarity: 0.20, scoopYield: 40, desc: "A cool, long-lived star. Safe to approach, but stellar winds are sluggish." },
    { class: "M", color: "#FF5555", name: "Red Dwarf", temp: "≤ 3,700K", hazard: "SOLAR FLARES", rarity: 0.25, scoopYield: 25, desc: "The most common star type in the galaxy. Cool, dim, and prone to violent magnetic flares." }
];

function generateStarData(x, y) {
    // 1. Create a pseudo-random seed based strictly on the specific star's coordinates
    const seed = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453);
    const rand = seed - Math.floor(seed); 

    // 2. Roll against our rarity tables to pick the spectral class
    let cumulative = 0;
    let selectedClass = SPECTRAL_CLASSES[SPECTRAL_CLASSES.length - 1]; // Default to M-Class

    for (let i = 0; i < SPECTRAL_CLASSES.length; i++) {
        cumulative += SPECTRAL_CLASSES[i].rarity;
        if (rand <= cumulative) {
            selectedClass = SPECTRAL_CLASSES[i];
            break;
        }
    }

    // ==========================================
    // --- NATIVE SECTOR-BASED NAMING (FIXED) ---
    // ==========================================

    let actualSectorPrefix = "Uncharted";
    let fullSectorName = "Deep Space";

    if (typeof SECTOR_SIZE !== 'undefined' && typeof generateSectorName === 'function') {
        // Calculate which macro-sector this star belongs to
        const sectorX = Math.floor(x / SECTOR_SIZE);
        const sectorY = Math.floor(y / SECTOR_SIZE);
        
        // Generate the exact same name the Top HUD uses!
        fullSectorName = generateSectorName(sectorX, sectorY);
        
        // Extract just the first word for the prefix (e.g. "Delta Ridge" becomes "Delta")
        actualSectorPrefix = fullSectorName.split(' ')[0];
    }

    // Assign a Greek letter for flavor based on the star's unique seed
    const greekLetters = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta", "Theta", "Sigma", "Omega", "Prime"];
    const greekModifier = greekLetters[Math.floor((seed * 100) % greekLetters.length)];
    
    // Generate the final designation
    const number = Math.floor(rand * 9000) + 1000;

    return {
        // e.g., "DELTA-SIGMA 4192"
        designation: `${actualSectorPrefix.toUpperCase()}-${greekModifier.toUpperCase()} ${number}`,
        sectorName: fullSectorName,
        ...selectedClass
    };
}

// ==========================================
// --- ASTROPHYSICS: DYNAMIC H-R DIAGRAM ---
// ==========================================

function generateHRDiagram(starClass, displayColor, isLight) {
    // We use your native CSS variables so the box perfectly matches your current theme!
    const bg = "var(--bg-color)";
    const gridColor = "var(--border-color)";
    const textColor = "var(--item-desc-color)";
    
    // SVG curves still need a little hardcoded transparency to look good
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
                <span style="color:var(--text-color);">CLASS-${starClass}</span>
            </div>
        </div>
    `;
}
