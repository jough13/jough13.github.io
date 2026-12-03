// --- START OF FILE exploration.js ---

let activeColonyId = null;

// ==========================================
// --- INTERNAL EXPLORATION HELPERS ---
// ==========================================

function _expEscapeHtml(value) {
    if (typeof UI !== 'undefined' && typeof UI.escapeHtml === 'function') return UI.escapeHtml(value);
    return String(value === undefined || value === null ? "" : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function _expEscapeJsArg(value) {
    return String(value === undefined || value === null ? "" : value)
        .replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function _expFormat(num) {
    if (typeof formatNumber === 'function') return formatNumber(num);
    return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function _expHasPerk(perkId) {
    if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
    if (typeof playerPerks === 'undefined' || !playerPerks) return false;
    if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
    if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
    return false;
}

function _expSafeAddCargo(itemId, qty) {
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

function _getExplorationTelemetry(wx, wy) {
    const x = wx !== undefined ? wx : (typeof playerX !== 'undefined' ? playerX : 0);
    const y = wy !== undefined ? wy : (typeof playerY !== 'undefined' ? playerY : 0);
    const distFromSol = Math.floor(Math.sqrt((x * x) + (y * y)));
    const faction = typeof getFactionAt === 'function' ? getFactionAt(x, y) : 'INDEPENDENT';
    const hazard = typeof getHazardType === 'function' ? getHazardType(x, y) : null;
    const threatRating = distFromSol > 2000 ? 'EXTREME' : (distFromSol > 1200 ? 'HIGH' : (distFromSol > 500 ? 'MODERATE' : 'LOW'));
    return { x, y, distFromSol, faction, hazard, threatRating };
}

// ==========================================
// --- PLANETARY INTERACTION UI (ORBIT) ---
// ==========================================

function openPlanetView(location) {
    if (!location || typeof openGenericModal !== 'function') return;

    openGenericModal(`ORBITING: ${(location.name || 'Planet').toUpperCase()}`);
    const container = document.getElementById('genericModalContent');
    if (!container) return;

    const biomeId = location.biome || 'BARREN_ROCK';
    const biomeData = (typeof PLANET_BIOMES !== 'undefined' && PLANET_BIOMES[biomeId])
        ? PLANET_BIOMES[biomeId]
        : { name: biomeId, description: "Unknown planet type.", landable: true, resources: ['MINERALS'], image: "assets/planet_placeholder.png" };

    if (typeof unlockLoreEntry === 'function') {
        if (biomeId === 'MACHINE_WORLD') unlockLoreEntry("XENO_MACHINE_WORLD");
        if (biomeId === 'IRRADIATED') unlockLoreEntry("PHENOMENON_IRRADIATED");
    }

    const localColonies = (typeof playerColonies !== 'undefined' && playerColonies)
        ? Object.values(playerColonies).filter(c => c && c.x === playerX && c.y === playerY)
        : [];
    const isColonyHere = localColonies.length > 0;
    const colonyHere = isColonyHere ? localColonies[0] : null;
    const colId = colonyHere ? colonyHere.id : null;

    container.style.cssText = "display: flex; flex-direction: column; height: 100%; overflow: hidden;";

    const bannerColor = location.color || "var(--accent-color)";
    const imageSrc = biomeData.image || "assets/planet_placeholder.png";
    const safeLocName = _expEscapeHtml(location.name || 'UNCHARTED PLANET');
    const safeBiomeName = _expEscapeHtml(biomeData.name || biomeId);

    const headerImageHTML = `
        <div style="width: 100%; height: 180px; border-radius: 4px; border: 1px solid ${bannerColor}; margin-bottom: 15px; box-shadow: 0 0 25px ${bannerColor}44; flex-shrink: 0; overflow: hidden; background: rgba(0,0,0,0.8); position: relative;">
            <img src="${_expEscapeHtml(imageSrc)}" style="width: 100%; height: 100%; object-fit: cover; opacity: 0.6; filter: contrast(1.2);" onerror="this.onerror=null; this.src='assets/planet_placeholder.png';">
            
            <div style="position: absolute; bottom: 10px; left: 15px; font-size: 24px; font-weight: bold; color: #FFF; text-shadow: 0 2px 4px rgba(0,0,0,1); font-family: var(--title-font); letter-spacing: 2px;">
                ${safeLocName}
            </div>
            <div style="position: absolute; top: 10px; right: 15px; font-size: 10px; color: ${bannerColor}; font-weight: bold; background: rgba(0,0,0,0.8); padding: 4px 8px; border: 1px solid ${bannerColor}; border-radius: 4px; letter-spacing: 1px;">
                CLASS: ${safeBiomeName.toUpperCase()}
            </div>
        </div>
    `;

    const resPreview = Array.isArray(biomeData.resources) && biomeData.resources.length > 0
        ? biomeData.resources.map(r => (typeof COMMODITIES !== 'undefined' && COMMODITIES[r]) ? COMMODITIES[r].name : r).join(', ')
        : 'Common Silicates';
    const hazardTag = biomeData.hazard && biomeData.hazard !== 'NONE'
        ? `<span style="color:var(--danger); font-weight:bold;">${_expEscapeHtml(biomeData.hazard)}</span>`
        : `<span style="color:var(--success); font-weight:bold;">STABLE</span>`;

    container.innerHTML = `
        ${headerImageHTML}
        <div style="display: flex; gap: 20px; flex: 1; min-height: 0; overflow: hidden;">
            
            <div style="flex: 1.2; display: flex; flex-direction: column; overflow: hidden; border-right: 1px solid var(--border-color); padding-left: 15px; padding-right: 10px;">
                <div class="trade-list-header" style="color:${bannerColor}; font-size:10px; letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid #333; padding-bottom: 5px;">PLANETARY VITALS</div>
                <div id="genericModalList" style="flex: 1; overflow-y: auto; padding-right: 10px;">
                    
                    <div style="margin-bottom: 14px; background: rgba(0,0,0,0.2); padding: 14px; border-radius: 4px; border-left: 3px solid ${isColonyHere ? 'var(--success)' : '#666'};">
                        <div style="font-size:11px; color:#888; text-transform:uppercase; letter-spacing:1px; margin-bottom:5px;">TERRITORIAL CLAIM</div>
                        ${isColonyHere
                            ? `<div style="color:var(--success); font-weight:bold; font-size:14px; letter-spacing: 1px;">SETTLED: ${_expEscapeHtml(colonyHere.name.toUpperCase())}</div>
                               <div style="color:var(--item-desc-color); font-size: 11px; margin-top: 5px;">Concord Recognized Pioneer Settlement</div>`
                            : `<div style="color:var(--danger); font-weight:bold; font-size:14px; letter-spacing: 1px;">UNCLAIMED WILDERNESS</div>
                               <div style="color:var(--item-desc-color); font-size: 11px; margin-top: 5px;">No civilized structures detected. High concentration of raw materials present in the crust.</div>`
                        }
                    </div>

                    <div class="trade-math-area" style="text-align:left; font-size:11px; margin-bottom:12px;">
                        <div class="trade-stat-row"><span>Surface Hazard:</span> ${hazardTag}</div>
                        <div class="trade-stat-row"><span>Crust Signatures:</span> <span style="color:var(--gold-text);">${_expEscapeHtml(resPreview)}</span></div>
                        <div class="trade-stat-row"><span>Orbital Veins:</span> <span style="color:${location.miningDepleted ? 'var(--danger)' : 'var(--success)'}; font-weight:bold;">${location.miningDepleted ? 'DEPLETED' : 'VIABLE'}</span></div>
                    </div>
                    
                    <div id="surfaceScanResultBox"></div>
                </div>
            </div>
            
            <div id="genericModalDetails" style="width: 340px; display: flex; flex-direction: column; overflow-y: auto; padding-left: 5px; padding-right: 10px;">
                <div id="genericDetailContent" style="flex-shrink: 0;">
                    <div style="text-align:center; padding: 10px 0 20px 0;">
                        <div style="font-size:50px; margin-bottom:15px; filter: drop-shadow(0 0 15px ${bannerColor}); opacity:0.9;">🪐</div>
                        <h3 style="color:${bannerColor}; margin-top:0; margin-bottom:10px;">ORBITAL APPROACH</h3>
                        <p style="color:var(--text-color); font-size:13px; line-height:1.5; font-style:italic; background: rgba(0,0,0,0.3); padding: 10px; border-left: 2px solid ${bannerColor}; text-align: left;">
                            "${_expEscapeHtml(biomeData.description)}"
                        </p>
                    </div>
                </div>
                
                <div class="trade-btn-group" id="genericModalActions" style="margin-top: auto; flex-shrink: 0; padding-bottom: 15px;"></div>
            </div>
        </div>
    `;

    const actionsEl = document.getElementById('genericModalActions');
    if (!actionsEl) return;

    let btnHtml = `<button class="action-button" onclick="if(typeof conductSurfaceScan === 'function') conductSurfaceScan()" style="width: 100%; padding: 10px; font-size: 12px; margin-bottom: 10px;">CONDUCT SURFACE SCAN</button>`;

    const utilId = (typeof playerShip !== 'undefined' && playerShip.components) ? playerShip.components.utility : null;
    const utilData = (typeof COMPONENTS_DATABASE !== 'undefined' && utilId) ? COMPONENTS_DATABASE[utilId] : null;
    const hasExtractor = Boolean(utilData && utilData.stats && utilData.stats.unlocksMining);
    const canOrbitalMine = hasExtractor && !location.miningDepleted;

    btnHtml += `<button class="action-button" ${canOrbitalMine ? '' : 'disabled'} onclick="if(typeof startOrbitalMining === 'function') startOrbitalMining()" style="width: 100%; padding: 10px; font-size: 12px; margin-bottom: 10px;">
        ${location.miningDepleted ? '✓ ORBITAL VEINS DEPLETED' : (hasExtractor ? 'ORBITAL EXTRACTION' : 'ORBITAL EXTRACTION <br><span style="font-size:9px; opacity:0.7;">(Requires Extractor Module)</span>')}
    </button>`;

    if (biomeData && biomeData.landable) {
        btnHtml += `<button class="action-button" onclick="landOnStandalonePlanet()" style="width: 100%; padding: 10px; font-size: 12px; margin-bottom: 10px; border-color: var(--success); color: var(--success); box-shadow: 0 0 10px rgba(0,255,0,0.2);">DESCEND TO SURFACE</button>`;
    } else {
        btnHtml += `<button class="action-button" disabled style="width: 100%; padding: 10px; font-size: 12px; margin-bottom: 10px; border-color:#444; color:#666;">UNINHABITABLE (CANNOT LAND)</button>`;
    }

    if ((playerCargo["COLONY_CHARTER"] || 0) > 0 && !isColonyHere) {
        if (biomeData && biomeData.landable) {
            btnHtml += `<button class="action-button" disabled style="width: 100%; padding: 10px; font-size: 12px; margin-bottom: 10px; border-color: var(--gold-text); color: var(--gold-text); opacity: 0.6;">🚩 LAND TO ESTABLISH COLONY</button>`;
        }
    } else if (isColonyHere) {
        btnHtml += `<button class="action-button" onclick="if(typeof openColonyManagement === 'function') openColonyManagement('${_expEscapeJsArg(colId)}')" style="width: 100%; padding: 10px; font-size: 12px; margin-bottom: 10px; border-color: #00E0E0; color: #00E0E0; box-shadow: 0 0 10px rgba(0, 224, 224, 0.4);">🏢 MANAGE COLONY</button>`;
    }

    btnHtml += `<button class="action-button" style="width: 100%; padding: 10px; font-size: 12px; border-color: #888; color: #888;" onclick="closeGenericModal()">◀ LEAVE ORBIT</button>`;

    actionsEl.innerHTML = btnHtml;
}

// --- STANDALONE PLANET ROUTING ---
function landOnStandalonePlanet() {
    if (typeof closeGenericModal === 'function') closeGenericModal();

    const location = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
    if (!location) return;

    const biomeId = location.biome || 'BARREN_ROCK';
    const sysKey = `${playerX},${playerY}_p0`;
    const savedState = (typeof worldStateDeltas !== 'undefined' && worldStateDeltas[sysKey]) ? worldStateDeltas[sysKey] : {};

    currentSystemData = {
        name: location.name || "Deep Space Rogue Planet",
        isStandalone: true,
        x: playerX,
        y: playerY,
        planets: [{
            name: "Surface",
            biomeKey: biomeId,
            biome: (typeof PLANET_BIOMES !== 'undefined' && PLANET_BIOMES[biomeId]) ? PLANET_BIOMES[biomeId] : PLANET_BIOMES['BARREN_ROCK'],
            id: `${playerX},${playerY}-0`,
            minedThisVisit: Boolean(savedState.mined),
            scannedThisVisit: Boolean(savedState.scanned),
            exploredThisVisit: Boolean(savedState.explored),
            hackedThisVisit: Boolean(savedState.hacked),
            specialUsedThisVisit: Boolean(savedState.specialUsed)
        }]
    };

    selectedPlanetIndex = 0;

    logMessage(`Initiating landing sequence for ${_expEscapeHtml(location.name || 'the planet')}...`);
    changeGameState(GAME_STATES.PLANET_VIEW);
}

// ==========================================
// --- PLANETARY SURFACE MECHANICS ---
// ==========================================

function conductSurfaceScan() {
    const location = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
    if (!location) return;

    if (typeof soundManager !== 'undefined') soundManager.playScan();

    let scanText = "Surface consists of barren rock and trace atmosphere. ";
    if (location.name && (location.name.includes("Prime") || location.name.includes("Alpha"))) {
        scanText = "Highly dense core detected. Magnetic fields are erratic. ";
    } else if (location.name && (location.name.includes("Tartarus") || location.name.includes("Volcan"))) {
        scanText = "Extreme geothermal activity. High probability of rare metals. ";
    }

    if (location.miningDepleted) {
        scanText += "<br><span style='color:var(--danger); font-weight:bold;'>Geological survey: Depleted.</span>";
    } else {
        scanText += "<br><span style='color:var(--success); font-weight:bold;'>Geological survey: Viable ore veins detected.</span>";
    }

    const scanBox = document.getElementById('surfaceScanResultBox');
    if (scanBox) {
        scanBox.innerHTML = `
            <div style="margin-top: 15px; padding: 10px; border-left: 3px solid #00E0E0; background: rgba(0, 224, 224, 0.1); font-size: 12px; color: var(--text-color); animation: fadeIn 0.5s;">
                <div style="color: #00E0E0; font-weight: bold; margin-bottom: 5px;">SCAN RESULTS:</div>
                ${scanText}
            </div>
        `;
    }
}

// Baseline fallback renderer (upgraded by biomes.js on DOMContentLoaded)
function renderPlanetView() {
    const planetView = document.getElementById('planetView');
    if (!planetView || !currentSystemData || !currentSystemData.planets) return;
    const planet = currentSystemData.planets[selectedPlanetIndex];
    if (!planet) return;

    const bioResources = planet.biome.resources.filter(r => BIOLOGICAL_RESOURCES.has(r));
    const mineralResources = planet.biome.resources.filter(r => !BIOLOGICAL_RESOURCES.has(r));

    const canMine = planet.biome.landable && mineralResources.length > 0 && !planet.minedThisVisit;
    const mineButtonState = canMine ? '' : 'disabled';
    const mineLabel = planet.minedThisVisit ? 'Minerals Depleted' : (canMine ? 'Mine Minerals' : 'No Minerals Detected');

    const canScan = planet.biome.landable && bioResources.length > 0 && !planet.scannedThisVisit;
    const scanButtonState = canScan ? '' : 'disabled';
    const scanLabel = planet.scannedThisVisit ? 'Bio-Scan Complete' : (canScan ? 'Scan Lifeforms' : 'No Bio-Signs');

    const hasDrone = (playerCargo.MINING_DRONE || 0) > 0;
    const surveyButtonState = hasDrone ? '' : 'disabled';
    const surveyLabel = hasDrone ? 'Launch Geo-Survey' : 'Geo-Survey <br><span style="font-size:10px; opacity:0.7">(Requires Drone)</span>';

    const sysKey = `${currentSystemData.x},${currentSystemData.y}_p${selectedPlanetIndex}`;
    const savedState = (typeof worldStateDeltas !== 'undefined' && worldStateDeltas[sysKey]) ? worldStateDeltas[sysKey] : {};
    if (savedState.explored) planet.exploredThisVisit = true;

    const canExplore = planet.biome.landable && !planet.exploredThisVisit;
    const exploreButtonState = canExplore ? '' : 'disabled';
    const exploreLabel = canExplore ? 'Surface Expedition' : 'Region Explored';

    let colonyButtonHtml = '';
    const colId = `${currentSystemData.x}_${currentSystemData.y}_p${selectedPlanetIndex}`;
    const colonyHere = playerColonies[colId];
    const isColonyHere = colonyHere && colonyHere.established;

    if (isColonyHere) {
        colonyButtonHtml = `
            <button class="action-button" onclick="openColonyManagement('${_expEscapeJsArg(colId)}')" style="border-color: var(--success); color: var(--success); box-shadow: 0 0 10px rgba(0, 255, 0, 0.2);">
                🏢 MANAGE COLONY
            </button>`;
    } else if ((playerCargo["COLONY_CHARTER"] || 0) > 0 && !isColonyHere) {
        if (planet.biome.landable) {
            const biomeKey = planet.biomeKey || Object.keys(PLANET_BIOMES).find(key => PLANET_BIOMES[key].name === planet.biome.name) || 'BARREN_ROCK';
            colonyButtonHtml = `
                <button class="action-button" onclick="surveyForColony('${_expEscapeJsArg(planet.name)}', '${_expEscapeJsArg(biomeKey)}', ${currentSystemData.x}, ${currentSystemData.y})" style="border-color: var(--gold-text); color: var(--gold-text);">
                    🚩 ESTABLISH COLONY
                </button>`;
        } else {
            colonyButtonHtml = `
                <button class="action-button" disabled>
                    Hostile Environment<br><span style="font-size:10px; opacity:0.7">Cannot Settle Here</span>
                </button>`;
        }
    } else {
        colonyButtonHtml = `
            <button class="action-button" disabled>
                Establish Colony<br><span style="font-size:10px; opacity:0.7">Requires Pioneer Charter</span>
            </button>`;
    }

    let specialActionHtml = '';
    if (planet.biome.name === "Machine World") {
        const canHack = !planet.hackedThisVisit;
        specialActionHtml = `
            <button class="action-button" onclick="hackMachineWorld()" style="border-color: #00E0E0; color: #00E0E0; box-shadow: 0 0 15px rgba(0,224,224,0.3);" ${!canHack ? 'disabled' : ''}>
                ${canHack ? '💻 INTERFACE WITH CORE NETWORK' : 'CORE LOCKED OUT'}
            </button>
        `;
    }

    planetView.innerHTML = `
        <div class="planet-view-content">
            <div class="planet-header">
                <img src="${_expEscapeHtml(planet.biome.image)}" alt="${_expEscapeHtml(planet.biome.name)}" class="planet-large-img" onerror="this.onerror=null; this.src='assets/barren_rock.png';">
                <h2 class="planet-title">${_expEscapeHtml(currentSystemData.name.toUpperCase())} : ${_expEscapeHtml(planet.name.toUpperCase())}</h2>
                <div style="font-size:11px; letter-spacing:2px; margin-bottom:10px; color:var(--accent-color);">
                    CLASS: ${_expEscapeHtml(planet.biome.name.toUpperCase())}
                </div>
                <p class="planet-desc">"${_expEscapeHtml(planet.biome.description)}"</p>
            </div>
            
            <div class="planet-actions-grid">
                <button class="action-button" onclick="minePlanet()" ${mineButtonState}>${mineLabel}</button>
                <button class="action-button" onclick="scanPlanetForLife()" ${scanButtonState}>${scanLabel}</button>
                <button class="action-button" onclick="performGeoSurvey()" ${surveyButtonState}>${surveyLabel}</button>
                <button class="action-button" onclick="startSurfaceExpedition()" style="border-color:#9933FF; color:#DDA0DD; box-shadow: 0 0 10px rgba(153,51,255,0.2);" ${exploreButtonState}>🏔️ ${exploreLabel}</button>
                ${colonyButtonHtml}
                ${specialActionHtml}
                <button class="action-button full-width-btn" onclick="returnToOrbit()">&lt;&lt; Return to Orbit</button>
            </div>
        </div>
    `;
    renderUIStats();
}

function startOrbitalMining() {
    const location = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
    if (!location || location.miningDepleted) return;

    if (typeof currentCargoLoad === 'undefined') window.currentCargoLoad = 0;
    if (currentCargoLoad >= PLAYER_CARGO_CAPACITY) {
        if (typeof showToast === 'function') showToast("Cargo hold is full! Cannot extract ore.", "error");
        if (typeof soundManager !== 'undefined') soundManager.playError();
        return;
    }

    if (typeof soundManager !== 'undefined') {
        soundManager.playLaser();
        setTimeout(() => soundManager.playMining(), 400);
    }

    const orbitalLootTable = [
        { id: "MINERALS", weight: 70, min: 5, max: 9 },
        { id: "PLATINUM_ORE", weight: 20, min: 1, max: 4 },
        { id: "RARE_METALS", weight: 8, min: 2, max: 4 },
        { id: "VOID_CRYSTALS", weight: 2, min: 1, max: 1 }
    ];

    const loot = generateLoot(orbitalLootTable);
    const itemId = loot.id;
    let amount = loot.qty + (_expHasPerk('DEEP_CORE_MINING') ? 2 : 0);

    const actualAdded = _expSafeAddCargo(itemId, amount);
    if (actualAdded <= 0) {
        if (typeof showToast === 'function') showToast("Cargo hold is full!", "error");
        return;
    }

    location.miningDepleted = true;
    if (typeof updateWorldState === 'function') {
        updateWorldState(playerX, playerY, {
            miningDepleted: true,
            lastInteraction: typeof currentGameDate !== 'undefined' ? currentGameDate : 0
        });
    }

    playerXP += 35;
    const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;

    const itemName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[itemId]) ? COMMODITIES[itemId].name : itemId;
    logMessage(`Deployed Orbital Extractor. <span style="color:var(--gold-text)">+${actualAdded} ${_expEscapeHtml(itemName)}</span> secured (+35 XP).`, true);
    if (typeof showToast === 'function') showToast(`Mined ${actualAdded} ${itemName}`, "success");

    if (typeof renderUIStats === 'function') renderUIStats();

    if (!leveledUp && typeof openPlanetView === 'function') {
        openPlanetView(location);
    }
    if (typeof autoSaveGame === 'function') autoSaveGame();
}

function minePlanet() {
    if (currentGameState !== GAME_STATES.PLANET_VIEW) return;
    if (!currentSystemData || !currentSystemData.planets) return;

    const planet = currentSystemData.planets[selectedPlanetIndex];
    if (!planet) return;

    if (planet.minedThisVisit) {
        logMessage("Mineral deposits in this landing zone are depleted.");
        if (typeof showToast === 'function') showToast("ZONE DEPLETED", "error");
        return;
    }

    const mineralResources = planet.biome.resources.filter(r => !BIOLOGICAL_RESOURCES.has(r));
    if (mineralResources.length === 0) {
        logMessage("No mineable mineral deposits detected.");
        return;
    }

    if (currentCargoLoad >= PLAYER_CARGO_CAPACITY) {
        logMessage("Mining operation failed: Cargo hold is completely full.");
        if (typeof showToast === 'function') showToast("CARGO FULL", "error");
        if (typeof soundManager !== 'undefined') soundManager.playError();
        return;
    }

    let minedResourcesMessage = "Mining Report:";
    let minedSomething = false;
    let spaceLeft = true;
    let toastHTML = "<span style='font-weight:bold; color:var(--accent-color);'>MINING SUCCESSFUL</span><br>";

    const hasDeepCore = _expHasPerk('DEEP_CORE_MINING');

    mineralResources.forEach(resourceId => {
        if (!spaceLeft) return;

        const yieldAmount = 5 + Math.floor(Math.random() * 11) + (hasDeepCore ? 3 : 0);
        const actualYield = _expSafeAddCargo(resourceId, yieldAmount);
        const resName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[resourceId]) ? COMMODITIES[resourceId].name : resourceId;

        if (actualYield > 0) {
            minedResourcesMessage += `\n  +${_expFormat(actualYield)} ${_expEscapeHtml(resName)}`;
            toastHTML += `+${_expFormat(actualYield)} ${_expEscapeHtml(resName)}<br>`;
            minedSomething = true;
            if (actualYield < yieldAmount) {
                minedResourcesMessage += ` (Hold full)`;
                spaceLeft = false;
            }
        } else {
            minedResourcesMessage += `\n  (Cargo full, could not collect ${_expEscapeHtml(resName)})`;
            spaceLeft = false;
        }
    });

    let leveledUp = false;
    if (minedSomething) {
        if (typeof soundManager !== 'undefined') soundManager.playMining();
        if (typeof triggerHaptic === 'function') triggerHaptic(50);

        const xpGain = (typeof XP_PER_MINING_OP !== 'undefined' ? XP_PER_MINING_OP : 3) * 2;
        playerXP += xpGain;
        minedResourcesMessage += `\n  +${_expFormat(xpGain)} XP`;

        if (_expHasPerk('SCRAP_WELDER') && playerHull < MAX_PLAYER_HULL) {
            playerHull = Math.min(MAX_PLAYER_HULL, playerHull + 5);
            minedResourcesMessage += `\n  <span style='color:var(--success)'>[ SCRAP WELDER ] Patched +5 Hull Integrity!</span>`;
            toastHTML += `<span style='color:var(--success)'>+5 Hull Repaired</span><br>`;
        }

        logMessage(minedResourcesMessage);
        if (typeof showToast === 'function') showToast(toastHTML, "success");

        planet.mined = true;
        planet.minedThisVisit = true;

        const sysKey = `${currentSystemData.x},${currentSystemData.y}_p${selectedPlanetIndex}`;
        if (!worldStateDeltas[sysKey]) worldStateDeltas[sysKey] = {};
        worldStateDeltas[sysKey].mined = true;
        worldStateDeltas[sysKey].lastInteraction = currentGameDate;

        advanceGameTime(0.15);
        leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
        if (typeof autoSaveGame === 'function') autoSaveGame();
    } else {
        logMessage("Mining operations yielded no usable resources.");
        if (typeof showToast === 'function') showToast("No Yield", "error");
    }

    renderUIStats();
    if (!leveledUp && typeof renderPlanetView === 'function') renderPlanetView();
}

function scoopHydrogen() {
    if (currentTradeContext || currentCombatContext || currentOutfitContext || currentMissionContext || currentEncounterContext) {
        logMessage("Cannot scoop fuel now.");
        return;
    }

    const cT = chunkManager.getTile(playerX, playerY);
    const tileType = getTileType(cT);

    if (tileType !== 'star' && tileType !== 'nebula') {
        logMessage("No star or nebula here to scoop from.");
        return;
    }

    if (playerFuel >= MAX_FUEL) {
        logMessage("Fuel tanks full!");
        if (typeof showToast === 'function') showToast("TANKS FULL", "info");
        return;
    }

    let fuelGained = 0;
    let logMsg = "";
    let timePassed = 0.05;

    if (tileType === 'star') {
        if (cT.scoopedThisVisit) {
            logMessage("This star's corona has been depleted for this visit.");
            if (typeof showToast === 'function') showToast("CORONA DEPLETED", "error");
            return;
        }

        const starData = generateStarData(playerX, playerY);
        fuelGained = starData.scoopYield;

        if (typeof hasCrewPerk === 'function' && hasCrewPerk('SCOOP_BONUS')) {
            fuelGained = Math.floor(fuelGained * 1.20);
        }

        cT.scoopedThisVisit = true;
        updateWorldState(playerX, playerY, { scoopedThisVisit: true, lastInteraction: currentGameDate });
        logMsg = `Initiated Deep Scoop on ${starData.class}-Class Star.`;

        // Radiation check for hot O/B supergiants
        if (starData.class === "O" || starData.class === "B") {
            const util = (typeof COMPONENTS_DATABASE !== 'undefined' && playerShip && playerShip.components)
                ? COMPONENTS_DATABASE[playerShip.components.utility || "UTIL_NONE"]
                : null;
            const hasHealthPhysicist = _expHasPerk('HEALTH_PHYSICIST');

            if ((!util || !util.stats || !util.stats.radImmunity) && !hasHealthPhysicist) {
                GameBus.emit('HULL_DAMAGED', { amount: 20, reason: "Melted in stellar corona" });
                logMessage("<span style='color:var(--danger);'>Radiation shielding breached! Hull integrity compromised while scooping.</span>");
                if (playerHull <= 0) return;
            } else if (hasHealthPhysicist) {
                logMessage("<span style='color:var(--success);'>[ HEALTH PHYSICIST ] Shield harmonics calibrated for ionizing stellar radiation. Zero hull damage taken!</span>");
            }
        }
    } else if (tileType === 'nebula') {
        fuelGained = Math.floor(MIN_SCOOP_YIELD / 2) + Math.floor(Math.random() * SCOOP_RANDOM_BONUS);
        if (typeof hasCrewPerk === 'function' && hasCrewPerk('SCOOP_BONUS')) {
            fuelGained = Math.floor(fuelGained * 1.20);
        }
        fuelGained = Math.max(1, fuelGained);
        logMsg = "Siphoned trace hydrogen from the gas cloud.";
        timePassed = 0.02;
    }

    const originalFuel = playerFuel;
    const newFuel = Math.min(MAX_FUEL, playerFuel + fuelGained);
    playerFuel = Math.round(newFuel * 10) / 10;

    const actualGained = playerFuel - originalFuel;

    if (actualGained > 0.01) {
        if (_expHasPerk('LONG_RANGE_SENSORS')) {
            timePassed *= 0.2;
        }
        advanceGameTime(timePassed);
        if (typeof soundManager !== 'undefined') soundManager.playBuy();
        logMessage(`${logMsg}\nGained ${actualGained.toFixed(1)} fuel.\nFuel: ${playerFuel.toFixed(1)}/${MAX_FUEL.toFixed(1)}`);
        if (typeof showToast === 'function') showToast(`FUEL SCOOPED<br>+${actualGained.toFixed(1)} Units`, "success");
        if (tileType === 'star' && typeof autoSaveGame === 'function') autoSaveGame();
    } else {
        logMessage("Scooping yielded no fuel. Tanks are full.");
    }
}

// Legacy non-minigame asteroid extractor (preserved for backward compatibility)
function mineAsteroid() {
    if (currentTradeContext || currentCombatContext || currentOutfitContext || currentMissionContext || currentEncounterContext) {
        logMessage("Cannot mine now.");
        return;
    }

    const asteroid = chunkManager.getTile(playerX, playerY);

    if (getTileType(asteroid) !== 'asteroid') {
        logMessage("No asteroid field here to mine.");
        return;
    }
    if (asteroid.minedThisVisit) {
        logMessage("This asteroid field has been depleted for this visit.");
        if (typeof showToast === 'function') showToast("ASTEROID DEPLETED", "error");
        return;
    }

    const distanceFromCenter = Math.sqrt((playerX * playerX) + (playerY * playerY));
    const richnessMultiplier = 1 + (distanceFromCenter / 1000);

    let minedResourcesMessage = "Mining operation yields:\n";
    let minedSomething = false;
    let gainedRareXP = false;
    let toastHTML = "<strong>MINING OPERATIONS</strong><br>";

    const density = asteroid.density || 0.5;
    const baseYield = 5 + Math.floor(Math.random() * 15 * density);
    let yieldAmount = Math.floor(baseYield * richnessMultiplier);

    if (Math.random() < 0.10) {
        yieldAmount *= 2;
        toastHTML += `<span style="color:var(--accent-color); font-weight:900;">CRITICAL VEIN STRUCK!</span><br>`;
        if (typeof soundManager !== 'undefined') setTimeout(() => soundManager.playGain(), 200);
    }

    if (_expHasPerk('DEEP_CORE_MINING')) {
        yieldAmount += 3;
    }

    if (yieldAmount > 0) {
        const actualYield = _expSafeAddCargo('MINERALS', yieldAmount);
        if (actualYield > 0) {
            minedResourcesMessage += ` ${_expFormat(actualYield)} Minerals`;
            toastHTML += `+${_expFormat(actualYield)} Minerals<br>`;
            if (richnessMultiplier > 1.2) minedResourcesMessage += " (Rich Vein!)";
            if (actualYield < yieldAmount) minedResourcesMessage += " (Hold full, left remainder)";
            minedResourcesMessage += "\n";
            minedSomething = true;
        } else {
            minedResourcesMessage += ` Not enough cargo space for Minerals.\n`;
            if (typeof showToast === 'function') showToast("CARGO FULL: Minerals Discarded", "error");
        }
    }

    const baseRareChance = 0.05;
    const bonusFromDensity = density * 0.1;
    const deepSpaceBonus = Math.min(0.2, distanceFromCenter / 5000);

    if (Math.random() < (baseRareChance + bonusFromDensity + deepSpaceBonus)) {
        const rareYield = 1 + Math.floor(Math.random() * 2);
        const resourceId = (Math.random() < 0.7) ? "RARE_METALS" : "PLATINUM_ORE";
        const actualRareYield = _expSafeAddCargo(resourceId, rareYield);

        if (actualRareYield > 0) {
            const rareName = COMMODITIES[resourceId].name;
            minedResourcesMessage += `<span style='color:#FFFF99;'>+ ${actualRareYield} ${rareName}!</span>\n`;
            toastHTML += `<span style="color:#FFFF00">+${actualRareYield} ${rareName}</span><br>`;
            playerXP += XP_BONUS_RARE_MINERAL;
            gainedRareXP = true;
            minedSomething = true;
        } else {
            minedResourcesMessage += ` Not enough cargo space for rare materials.\n`;
        }
    }

    if (minedSomething) {
        if (typeof triggerHaptic === 'function') triggerHaptic(50);
        playerXP += XP_PER_MINING_OP;
        if (typeof spawnParticles === 'function') spawnParticles(playerX, playerY, 'mining');
        minedResourcesMessage += `\n+${XP_PER_MINING_OP} XP.`;

        if (gainedRareXP) {
            minedResourcesMessage += ` +${XP_BONUS_RARE_MINERAL} XP (Rare Find)!`;
        }

        if (_expHasPerk('SCRAP_WELDER') && playerHull < MAX_PLAYER_HULL) {
            playerHull = Math.min(MAX_PLAYER_HULL, playerHull + 5);
            minedResourcesMessage += `\n<span style='color:var(--success)'>[ SCRAP WELDER ] Patched +5 Hull Integrity!</span>`;
            toastHTML += `<span style="color:var(--success)">+5 Hull Repaired</span><br>`;
        }

        if (typeof checkLevelUp === 'function') checkLevelUp();
        if (typeof showToast === 'function') showToast(toastHTML, "success");
    } else {
        minedResourcesMessage = "Mining yielded nothing of value this attempt.";
    }

    let mineTime = 0.1;
    if (_expHasPerk('LONG_RANGE_SENSORS')) {
        mineTime *= 0.2;
    }
    advanceGameTime(mineTime);

    asteroid.minedThisVisit = true;
    updateWorldState(playerX, playerY, { minedThisVisit: true, lastInteraction: currentGameDate });
    logMessage(minedResourcesMessage);
}

function scanPlanetForLife() {
    if (currentGameState !== GAME_STATES.PLANET_VIEW) return;
    if (!currentSystemData || !currentSystemData.planets) return;
    const planet = currentSystemData.planets[selectedPlanetIndex];
    if (!planet) return;

    if (planet.scannedThisVisit) {
        logMessage("This zone has already been thoroughly scanned.");
        if (typeof showToast === 'function') showToast("ALREADY SCANNED", "info");
        return;
    }

    const bioResources = planet.biome.resources.filter(r => BIOLOGICAL_RESOURCES.has(r));
    if (bioResources.length === 0) {
        logMessage("No viable biological signatures detected.");
        return;
    }

    if (currentCargoLoad >= PLAYER_CARGO_CAPACITY) {
        logMessage("Scan complete, but no cargo space to store samples.");
        if (typeof showToast === 'function') showToast("CARGO FULL", "error");
        return;
    }

    let scanMessage = "Biological scan yields:\n";
    let foundSomething = false;
    let spaceLeft = true;

    bioResources.forEach(resourceId => {
        if (!spaceLeft) return;
        const yieldAmount = 1 + Math.floor(Math.random() * 5);
        const actualYield = _expSafeAddCargo(resourceId, yieldAmount);
        const resName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[resourceId]) ? COMMODITIES[resourceId].name : resourceId;

        if (actualYield > 0) {
            scanMessage += ` +${actualYield} ${_expEscapeHtml(resName)}\n`;
            foundSomething = true;
            if (actualYield < yieldAmount) {
                scanMessage += ` (Hold full, remainder left behind)\n`;
                spaceLeft = false;
            }
        } else {
            scanMessage += ` Not enough cargo space for ${_expEscapeHtml(resName)}.\n`;
            spaceLeft = false;
        }
    });

    let leveledUp = false;
    if (foundSomething) {
        let xpGained = typeof XP_PER_MINING_OP !== 'undefined' ? XP_PER_MINING_OP : 3;
        if (_expHasPerk('XENO_BIOLOGIST')) {
            xpGained *= 2;
        }
        playerXP += xpGained;
        scanMessage += `\n+${xpGained} XP.`;
        advanceGameTime(0.10);

        planet.scannedThisVisit = true;
        const sysKey = `${currentSystemData.x},${currentSystemData.y}_p${selectedPlanetIndex}`;
        if (!worldStateDeltas[sysKey]) worldStateDeltas[sysKey] = {};
        worldStateDeltas[sysKey].scanned = true;
        worldStateDeltas[sysKey].lastInteraction = currentGameDate;

        leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
        if (typeof autoSaveGame === 'function') autoSaveGame();
    } else if (spaceLeft) {
        scanMessage = "Scan complete. No viable samples could be collected.";
    }

    logMessage(scanMessage);
    renderUIStats();
    if (!leveledUp && typeof renderPlanetView === 'function') renderPlanetView();
}

function performGeoSurvey() {
    if (currentGameState !== GAME_STATES.PLANET_VIEW) return;
    if ((playerCargo.MINING_DRONE || 0) < 1) {
        logMessage("Launch failed: No Survey Drones in cargo.");
        return;
    }

    playerCargo.MINING_DRONE = (playerCargo.MINING_DRONE || 0) - 1;
    if (playerCargo.MINING_DRONE <= 0) delete playerCargo.MINING_DRONE;
    updateCurrentCargoLoad();

    const planet = (currentSystemData && currentSystemData.planets) ? currentSystemData.planets[selectedPlanetIndex] : null;
    const bId = planet && planet.biome ? (planet.biome.id || planet.biomeKey || '') : '';

    const hasOptics = _expHasPerk('ASTROMETRIC_SAVANT') || _expHasPerk('LONG_RANGE_SENSORS');
    const xpGain = hasOptics ? 70 : 45;
    playerXP += xpGain;

    let surveyMsg = "Survey drone deployed. Sub-surface telemetry received.\n";
    surveyMsg += `<span style='color:var(--success)'>+${xpGain} XP.</span>\n`;

    const addedData = _expSafeAddCargo('PLANETARY_DATA', 1);
    if (addedData > 0) {
        surveyMsg += "Acquired: <b>1x Planetary Data</b> cartridge.\n";
    } else {
        surveyMsg += "Sensors recorded data, but cargo hold is full! Data disk ejected.\n";
    }

    // Biome-aware secondary drone discovery (25% chance)
    if (Math.random() < 0.25) {
        let bonusId = 'RARE_METALS';
        let bonusAmt = Math.floor(Math.random() * 4) + 2;

        if (bId === 'TOMB_WORLD' || bId === 'ARCHIVE_WORLD') {
            bonusId = 'ARTIFACT_SHARDS';
            bonusAmt = 1 + Math.floor(Math.random() * 2);
        } else if (bId === 'CRYSTAL' || bId === 'IRRADIATED') {
            bonusId = 'VOID_CRYSTALS';
            bonusAmt = 1;
        } else if (bId === 'KARST_CAVERN' || bId === 'FERRIC_MOON') {
            bonusId = 'MINERAL_GEODE';
            bonusAmt = 1 + Math.floor(Math.random() * 2);
        }

        const actualBonus = _expSafeAddCargo(bonusId, bonusAmt);
        if (actualBonus > 0 && typeof COMMODITIES !== 'undefined' && COMMODITIES[bonusId]) {
            surveyMsg += `<span style='color:var(--gold-text)'>Bonus: Drone recovered ${actualBonus}x ${_expEscapeHtml(COMMODITIES[bonusId].name)}!</span>`;
        }
    }

    if (typeof soundManager !== 'undefined') soundManager.playScan();
    if (typeof showToast === 'function') showToast("GEO-SURVEY COMPLETE", "success");
    advanceGameTime(0.10);

    const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
    logMessage(surveyMsg);
    renderUIStats();
    if (!leveledUp && typeof renderPlanetView === 'function') renderPlanetView();
    if (typeof autoSaveGame === 'function') autoSaveGame();
}

// ==========================================
// --- ACTIVE SENSOR SWEEP MODAL ---
// ==========================================

function scanLocation() {
    if (currentTradeContext || currentCombatContext || currentOutfitContext || currentMissionContext || currentEncounterContext) {
        logMessage("Cannot scan now.");
        return;
    }

    advanceGameTime(0.05);
    const scannerId = (typeof playerShip !== 'undefined' && playerShip.components) ? playerShip.components.scanner : null;
    const scanner = (typeof COMPONENTS_DATABASE !== 'undefined' && scannerId) ? COMPONENTS_DATABASE[scannerId] : null;
    const scanBonus = (scanner && scanner.stats && scanner.stats.scanBonus) ? scanner.stats.scanBonus : 0;
    const tileObject = chunkManager.getTile(playerX, playerY);

    if (typeof soundManager !== 'undefined' && soundManager.playScan) {
        soundManager.playScan();
    }

    const telem = _getExplorationTelemetry(playerX, playerY);

    let targetName = "DEEP SPACE";
    let targetImage = "assets/radar_scan.png";
    let threatLevel = telem.hazard === 'RADIATION_BELT' ? "HIGH (RADIATION BELT)" : `${telem.threatRating} (SECTOR)`;
    let flavorText = "Sensors detect nothing but cosmic background radiation. The void is empty here.";
    let faction = telem.faction;

    if (tileObject && tileObject.type === 'location') {
        targetName = tileObject.name || "UNCHARTED LOCATION";

        if (typeof tileObject.scanFlavor === 'object' && tileObject.scanFlavor !== null) {
            flavorText = `
                <strong style="color:var(--text-color);">Atmosphere:</strong> ${_expEscapeHtml(tileObject.scanFlavor.atmosphere || 'Unknown')}<br>
                <strong style="color:var(--text-color);">Anomalies:</strong> ${_expEscapeHtml(tileObject.scanFlavor.notableAnomalies || 'None Detected')}
            `;
            threatLevel = tileObject.scanFlavor.threatLevel || "UNKNOWN";
        } else {
            flavorText = _expEscapeHtml(tileObject.scanFlavor || "A stationary structure in deep space. No further data.");
        }

        faction = tileObject.faction || faction;
        targetImage = tileObject.isBlackMarket ? "assets/black_market.png" : "assets/concord_market.png";
        if (tileObject.char === OUTPOST_CHAR_VAL) targetImage = "assets/outpost.png";
    } else {
        const tileChar = getTileChar(tileObject);

        // Dynamic Signal Intercept on Empty Space
        if (tileChar === EMPTY_SPACE_CHAR_VAL && Math.random() < 0.15) {
            if (typeof triggerSignalIntercept === 'function') {
                triggerSignalIntercept();
                return;
            }
        }

        switch (tileChar) {
            case STAR_CHAR_VAL: {
                const sd = typeof generateStarData === 'function' ? generateStarData(playerX, playerY) : null;
                targetName = sd ? `${sd.designation} (CLASS-${sd.class})` : "STELLAR BODY";
                flavorText = sd
                    ? `${_expEscapeHtml(sd.name)} (${_expEscapeHtml(sd.temp)}). Scoop yield: ${sd.scoopYield} fuel. ${_expEscapeHtml(sd.desc)}`
                    : `Brilliant star. ${tileObject && tileObject.richness > 0.75 ? "High hydrogen concentrations detected!" : ""}`;
                targetImage = "assets/o_class.png";
                threatLevel = sd && sd.hazard !== 'NONE' ? `EXTREME (${sd.hazard})` : "HIGH (THERMAL)";
                break;
            }
            case ASTEROID_CHAR_VAL: {
                targetName = "ASTEROID FIELD";
                const densityDesc = (tileObject && tileObject.density > 0.6) ? "High" : (tileObject && tileObject.density > 0.3) ? "Moderate" : "Low";
                flavorText = `Asteroid field. Field density is ${densityDesc}. ${tileObject && (tileObject.mined || tileObject.minedThisVisit) ? "Vein status: DEPLETED." : "Rich mineral seams detected."}`;
                targetImage = "assets/asteroid.png";
                threatLevel = "MODERATE (COLLISION)";
                break;
            }
            case NEBULA_CHAR_VAL:
                targetName = "GAS NEBULA";
                flavorText = "Inside a dense ionized gas cloud. Sensors are intermittent, masking your ship from pursuers. Scoopable hydrogen isotopes present.";
                targetImage = "assets/nebula.png";
                threatLevel = "LOW (SENSOR STATIC)";
                break;
            case ANOMALY_CHAR_VAL:
                targetName = "UNKNOWN ANOMALY";
                flavorText = "Unstable subspace energy readings. Local spacetime curvature fluctuates rapidly. Proceed with caution.";
                targetImage = "assets/anomaly.png";
                threatLevel = "HIGH (EXOTIC)";
                break;
            case DERELICT_CHAR_VAL:
                targetName = "DERELICT VESSEL";
                flavorText = tileObject && tileObject.looted
                    ? "A stripped hull adrift in vacuum. No remaining power signatures detected."
                    : "A ruined ship drifts aimlessly. Life support is offline, but faint salvage power signatures persist in lower bays.";
                targetImage = "assets/derelict.png";
                threatLevel = "MODERATE (UNSTABLE HULL)";
                break;
            case BLACK_HOLE_CHAR_VAL:
                targetName = "MICRO-SINGULARITY";
                flavorText = "Extreme gravimetric horizon actively distorting background starlight. Lethal without a Precursor Nav-Core or Void Diver training.";
                targetImage = "assets/anomaly.png";
                threatLevel = "EXTREME (EVENT HORIZON)";
                break;
            case WORMHOLE_CHAR_VAL:
            case 'Ω':
                targetName = tileChar === 'Ω' ? "STABILIZED STARGATE" : "SUBSPACE WORMHOLE";
                flavorText = tileChar === 'Ω'
                    ? "A player-constructed transit ring offering zero-risk fast travel across your mapped subspace network."
                    : "An unstable tear in spacetime linking distant sectors. Structural turbulence scales with jump distance.";
                targetImage = "assets/anomaly.png";
                threatLevel = tileChar === 'Ω' ? "LOW (STABILIZED)" : "MODERATE (SHEAR)";
                break;
            case NEXUS_CHAR_VAL:
                targetName = "THE FIRST NEXUS";
                flavorText = "A colossal Precursor geometric megastructure vibrating across every known subspace harmonic.";
                targetImage = "assets/anomaly.png";
                threatLevel = "UNKNOWN (PRECURSOR)";
                break;
        }
    }

    // Enhanced sensor telemetry: count nearby notable signatures within scanner radius
    let enhancedTelemetryHtml = "";
    if (scanBonus > 0 && typeof chunkManager !== 'undefined') {
        const radius = Math.min(10, 4 + Math.round(scanBonus * 8));
        let starsNear = 0;
        let poisNear = 0;
        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                if (dx === 0 && dy === 0) continue;
                const ch = getTileChar(chunkManager.getTile(playerX + dx, playerY + dy));
                if (ch === STAR_CHAR_VAL) starsNear++;
                else if (ch !== EMPTY_SPACE_CHAR_VAL && ch !== ASTEROID_CHAR_VAL && ch !== NEBULA_CHAR_VAL) poisNear++;
            }
        }
        enhancedTelemetryHtml = `
            <div style="margin-top: 15px; padding-top: 10px; border-top: 1px dashed var(--accent-color);">
                <span style="color: var(--success); font-size: 11px; font-weight: bold; letter-spacing: 1px;">[+] ENHANCED SENSOR TELEMETRY (${radius}u SWEEP):</span>
                <p style="font-size: 12px; color: var(--text-color); margin-top: 5px; line-height: 1.55;">
                    • Distance from Sol Core: <b>${_expFormat(telem.distFromSol)}u</b><br>
                    • Radiation Belt Flux: <b style="color:${telem.hazard ? 'var(--danger)' : 'var(--success)'};">${telem.hazard ? 'ACTIVE' : 'CLEAR'}</b><br>
                    • Nearby Signatures: <b>${starsNear}</b> Star(s) · <b>${poisNear}</b> Station/POI/Anomaly contact(s)
                </p>
            </div>
        `;
    }

    openGenericModal("SENSOR SWEEP RESULTS");
    const container = document.getElementById('genericModalContent');
    if (!container) return;

    container.style.cssText = "display: flex; flex-direction: column; height: 100%; overflow: hidden; padding: 20px; box-sizing: border-box;";

    container.innerHTML = `
        <div style="display: flex; gap: 20px; flex: 1; min-height: 0; overflow: hidden;">
            
            <div style="flex: 1; display: flex; flex-direction: column; align-items: center; overflow: hidden; border-right: 1px solid var(--border-color); padding-right: 20px;">
                <div style="width: 100%; aspect-ratio: 1; max-width: 200px; border-radius: 8px; border: 1px solid var(--border-color); overflow: hidden; box-shadow: 0 0 20px rgba(0, 224, 224, 0.1); background: rgba(0,0,0,0.5);">
                    <img src="${_expEscapeHtml(targetImage)}" alt="Scan Image" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.onerror=null; this.src='assets/radar_scan.png';">
                </div>
                
                <div style="margin-top: 20px; width: 100%; background: rgba(0,0,0,0.3); border: 1px solid var(--border-color); padding: 15px 10px; border-radius: 4px; text-align: center;">
                    <div style="font-size: 10px; color: #888; letter-spacing: 2px; margin-bottom: 8px;">THREAT LEVEL</div>
                    <div style="color: ${threatLevel.includes('HIGH') || threatLevel.includes('EXTREME') ? 'var(--danger)' : 'var(--warning)'}; font-weight: bold; font-size: 14px;">
                        ${_expEscapeHtml(threatLevel)}
                    </div>
                </div>
            </div>

            <div style="flex: 1.5; display: flex; flex-direction: column; overflow: hidden;">
                <div style="flex: 1; overflow-y: auto; padding-right: 15px; display: flex; flex-direction: column;">
                    
                    <h2 style="color: var(--accent-color); margin: 0 0 5px 0; font-size: 22px; letter-spacing: 1px;">${_expEscapeHtml(targetName.toUpperCase())}</h2>
                    <div style="font-size: 10px; color: #888; letter-spacing: 2px; margin-bottom: 20px; text-transform: uppercase;">
                        FACTION ZONE: ${_expEscapeHtml(faction)} · [${playerX}, ${-playerY}]
                    </div>
                    
                    <div style="background: rgba(0,0,0,0.3); border: 1px solid var(--border-color); padding: 15px; border-radius: 4px; box-sizing: border-box; width: 100%;">
                        <h4 style="margin: 0 0 10px 0; color: var(--text-color); font-size: 12px; border-bottom: 1px solid #333; padding-bottom: 5px; letter-spacing: 1px;">TACTICAL ASSESSMENT</h4>
                        <p style="margin: 0; line-height: 1.6; color: var(--item-desc-color); font-size: 13px;">${flavorText}</p>
                        ${enhancedTelemetryHtml}
                    </div>
                    
                </div>
                
                <div id="genericModalActions" style="margin-top: 15px; flex-shrink: 0; padding-right: 15px;">
                    <button class="action-button full-width-btn" style="width: 100%; padding: 10px; font-size: 12px; border-color: #888; color: #888;" onclick="closeGenericModal()">CLOSE SENSORS</button>
                </div>
            </div>
        </div>
    `;
}

// ==========================================
// --- WILD WORMHOLE TRANSIT ---
// ==========================================

function traverseRandomWormhole() {
    if (playerFuel < WORMHOLE_TRAVEL_FUEL_COST) {
        logMessage(`Cannot traverse: Requires ${WORMHOLE_TRAVEL_FUEL_COST} fuel, you have ${playerFuel.toFixed(1)}.`);
        return;
    }

    playerFuel = Math.max(0, parseFloat((playerFuel - WORMHOLE_TRAVEL_FUEL_COST).toFixed(1)));

    let jumpX = (WORMHOLE_JUMP_MIN_DIST + Math.random() * (WORMHOLE_JUMP_MAX_DIST - WORMHOLE_JUMP_MIN_DIST)) * 100;
    let jumpY = (WORMHOLE_JUMP_MIN_DIST + Math.random() * (WORMHOLE_JUMP_MAX_DIST - WORMHOLE_JUMP_MIN_DIST)) * 100;

    if (Math.random() < 0.5) jumpX *= -1;
    if (Math.random() < 0.5) jumpY *= -1;

    playerX += Math.floor(jumpX);
    playerY += Math.floor(jumpY);

    if (typeof activeNPCs !== 'undefined') activeNPCs = [];
    if (typeof EntityManager !== 'undefined') EntityManager.clear();
    if (typeof currentStationRecruits !== 'undefined') currentStationRecruits = null;
    if (typeof currentStationBounties !== 'undefined') currentStationBounties = [];

    if (typeof chunkManager !== 'undefined') {
        chunkManager.lastChunkKey = null;
        chunkManager.lastChunkRef = null;
        const pCX = Math.floor(playerX / chunkManager.CHUNK_SIZE);
        const pCY = Math.floor(playerY / chunkManager.CHUNK_SIZE);
        chunkManager.pruneChunks(pCX, pCY);
    }

    updateSectorState();

    playerXP += XP_WORMHOLE_TRAVERSE;
    if (typeof unlockLoreEntry === 'function') unlockLoreEntry("PHENOMENON_WORMHOLE");

    let warpMessage = `The wormhole violently ejects you into an unknown region of deep space!`;
    warpMessage += `\n<span style='color:#00DD00;'>Wormhole Traversed! +${XP_WORMHOLE_TRAVERSE} XP!</span>`;
    logMessage(warpMessage);

    if (typeof soundManager !== 'undefined') soundManager.playWarp();

    const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
    if (!leveledUp && typeof handleInteraction === 'function') {
        handleInteraction();
    }
    if (typeof autoSaveGame === 'function') autoSaveGame();

    lastInputTime = Date.now() + 500;
}

// ==========================================
// --- RANDOM SPACE EVENTS (LUCKY FINDS) ---
// ==========================================

const _EXPLORATION_RANDOM_EVENTS = [
    {
        id: "DRIFTING_FUEL",
        text: "You spot a drifting reserve hydrogen canister.",
        effect: (scale, mult) => {
            const amount = Math.max(4, Math.floor((6 + Math.random() * 10) * mult));
            playerFuel = Math.min(MAX_FUEL, Math.round((playerFuel + amount) * 10) / 10);
            logMessage(`<span style="color:#00E0E0">Lucky Find:</span> Siphoned +${amount} fuel from salvage.`);
            if (typeof soundManager !== 'undefined') soundManager.playBuy();
            if (typeof spawnFloatingText === 'function') spawnFloatingText(playerX, playerY, `+${amount} FUEL`, "#00E0E0");
        }
    },
    {
        id: "CREDIT_FRAGMENT",
        text: "You intercept an unclaimed subspace credit fragment.",
        effect: (scale, mult) => {
            const amount = Math.floor((35 + Math.random() * 65) * scale * mult);
            if (typeof playerCredits !== 'undefined') playerCredits += amount;
            logMessage(`<span style="color:var(--gold-text)">Lucky Find:</span> Decrypted ${_expFormat(amount)} credits.`);
            if (typeof soundManager !== 'undefined') soundManager.playGain();
            if (typeof spawnFloatingText === 'function') spawnFloatingText(playerX, playerY, `+${amount}c`, getThemeColor('--gold-text', '#FFD700'));
        }
    },
    {
        id: "ANCIENT_BUOY",
        text: "You scan an archaic navigation buoy drifting off-lane.",
        effect: (scale, mult) => {
            const amount = Math.floor((15 + Math.random() * 15) * mult);
            if (typeof playerXP !== 'undefined') playerXP += amount;
            logMessage(`<span style="color:#00FF00">Lucky Find:</span> Downloaded pre-Concord nav telemetry. +${amount} XP.`);
            if (typeof soundManager !== 'undefined') soundManager.playScan();
            if (typeof checkLevelUp === 'function') checkLevelUp();
            if (typeof spawnFloatingText === 'function') spawnFloatingText(playerX, playerY, `+${amount} XP`, "#00FF00");
        }
    },
    {
        id: "SHIELD_HARMONIC",
        text: "Your ship glides through a faint magnetized plasma eddy.",
        effect: () => {
            const boost = 15 + Math.floor(Math.random() * 16);
            playerShields = Math.min(MAX_SHIELDS, playerShields + boost);
            logMessage(`<span style="color:var(--accent-color)">Lucky Find:</span> Deflector capacitors harmonized (+${boost} Shields).`);
            if (typeof spawnFloatingText === 'function') spawnFloatingText(playerX, playerY, `+${boost} SHLD`, "#00E0E0");
        }
    },
    {
        id: "MICRO_METEOR_ORE",
        text: "Your tractor scoop catches a dense ferric micro-meteorite.",
        effect: (scale, mult) => {
            const dropId = Math.random() < 0.25 ? 'RARE_METALS' : 'MINERALS';
            const qty = (dropId === 'RARE_METALS' ? 1 : (1 + Math.floor(Math.random() * 3))) * mult;
            const added = _expSafeAddCargo(dropId, qty);
            const name = (typeof COMMODITIES !== 'undefined' && COMMODITIES[dropId]) ? COMMODITIES[dropId].name : dropId;
            if (added > 0) {
                logMessage(`<span style="color:var(--warning)">Lucky Find:</span> Tractored +${added}x ${_expEscapeHtml(name)} into cargo.`);
                if (typeof spawnFloatingText === 'function') spawnFloatingText(playerX, playerY, `+${added} ORE`, "#FFAA00");
            } else {
                logMessage(`<span style="color:var(--item-desc-color)">Sensors tagged drifting ${_expEscapeHtml(name)}, but cargo hold is full.</span>`);
            }
        }
    },
    {
        id: "PATCH_FOAM_CANISTER",
        text: "You reel in a weathered emergency hull-sealant canister.",
        effect: () => {
            if (playerHull < MAX_PLAYER_HULL) {
                const heal = 8 + Math.floor(Math.random() * 8);
                playerHull = Math.min(MAX_PLAYER_HULL, playerHull + heal);
                logMessage(`<span style="color:var(--success)">Lucky Find:</span> Applied field sealant (+${heal} Hull Integrity).`);
                if (typeof spawnFloatingText === 'function') spawnFloatingText(playerX, playerY, `+${heal} HULL`, "#00FF88");
            } else {
                playerXP += 20;
                logMessage(`<span style="color:var(--accent-color)">Lucky Find:</span> Hull already 100%—logged beacon telemetry (+20 XP).`);
                if (typeof checkLevelUp === 'function') checkLevelUp();
            }
        }
    },
    {
        id: "FREETRADER_WIRE",
        text: "Your subspace receiver catches a passing free-trader telemetry burst.",
        effect: () => {
            const xp = 18;
            playerXP += xp;
            const tips = [
                "Frothy Moon Ale sells at a steep markup out at Valkyrie Drift.",
                "University of Cygnus Prime pays double for deep-space Quasar telemetry.",
                "Port Nomad refines Hydrogen-3 into half-price Fuel Cells."
            ];
            const tip = tips[Math.floor(Math.random() * tips.length)];
            logMessage(`<span style="color:var(--gold-text)">[ PASSING WIRE ]</span> <i>"${tip}"</i> (+${xp} XP)`);
            if (typeof checkLevelUp === 'function') checkLevelUp();
        }
    },
    {
        id: "PRECURSOR_CHORD",
        text: "A faint three-note harmonic vibrates through the cockpit glass.",
        effect: () => {
            playerXP += 25;
            let coolMsg = "";
            if (typeof stealthHeat !== 'undefined' && stealthHeat > 0) {
                stealthHeat = Math.max(0, stealthHeat - 1);
                coolMsg = " &amp; cooled 1 Stealth Heat";
            }
            logMessage(`<span style="color:#40E0D0">Lucky Find:</span> Archived subtle Precursor subspace echo (+25 XP${coolMsg}).`);
            if (typeof checkLevelUp === 'function') checkLevelUp();
            if (typeof spawnFloatingText === 'function') spawnFloatingText(playerX, playerY, `+25 XP`, "#40E0D0");
        }
    }
];

function triggerRandomEvent() {
    const lvl = typeof playerLevel !== 'undefined' ? playerLevel : 1;
    const levelScale = 1 + Math.min(1.5, (lvl - 1) * 0.12);
    const hasScav = _expHasPerk('SCAVENGER_PROTOCOL') || (typeof hasCrewPerk === 'function' && hasCrewPerk('SCAVENGER_PROTOCOL'));
    const mult = hasScav ? 2 : 1;

    const event = _EXPLORATION_RANDOM_EVENTS[Math.floor(Math.random() * _EXPLORATION_RANDOM_EVENTS.length)];
    if (!event) return;

    logMessage(event.text);
    event.effect(levelScale, mult);

    if (typeof renderUIStats === 'function') renderUIStats();
}

// ==========================================
// --- DEEP SPACE CONVOY & SIGNAL HANDLERS ---
// ==========================================

const _CONVOY_PROFILES = [
    {
        name: "Nomad Free-Trader Convoy",
        faction: "INDEPENDENT",
        hail: "\"Welcome aboard, traveler. Make it quick, we're on a tight schedule.\"",
        sells: [
            { id: "REFINED_ALLOY", priceMod: 0.80, stock: 20 },
            { id: "TECH_PARTS", priceMod: 1.05, stock: 15 },
            { id: "RARE_METALS", priceMod: 0.90, stock: 5 },
            { id: "FUEL_CELLS", priceMod: 0.95, stock: 30 }
        ],
        buys: [
            { id: "FOOD_SUPPLIES", priceMod: 1.50, stock: 50 },
            { id: "MEDICAL_SUPPLIES", priceMod: 1.35, stock: 25 },
            { id: "MINERALS", priceMod: 1.15, stock: 100 }
        ]
    },
    {
        name: "Xy-Corp Ore Hauler Convoy",
        faction: "CONCORD",
        hail: "\"Progress Through Profit, Captain. Surplus smelted ore moving cheap if you've got fresh rations or servos.\"",
        sells: [
            { id: "MINERALS", priceMod: 0.70, stock: 60 },
            { id: "PLATINUM_ORE", priceMod: 0.85, stock: 15 },
            { id: "REFINED_ALLOY", priceMod: 0.85, stock: 18 },
            { id: "MINERAL_GEODE", priceMod: 0.90, stock: 6 }
        ],
        buys: [
            { id: "WATER", priceMod: 1.55, stock: 60 },
            { id: "DROID_SERVOS", priceMod: 1.45, stock: 30 },
            { id: "FROTHY_MOON_ALE", priceMod: 1.65, stock: 25 }
        ]
    },
    {
        name: "Cygnus Survey Supply Tender",
        faction: "CONCORD",
        hail: "\"University of Cygnus resupply wing here—buying planetary scans and bio-samples at grant rates!\"",
        sells: [
            { id: "MINING_DRONE", priceMod: 0.85, stock: 10 },
            { id: "NAVIGATION_CHARTS", priceMod: 0.85, stock: 20 },
            { id: "QUANTUM_FLUID", priceMod: 0.95, stock: 10 },
            { id: "TELEMETRY_PROBE", priceMod: 0.95, stock: 3 }
        ],
        buys: [
            { id: "PLANETARY_DATA", priceMod: 1.55, stock: 15 },
            { id: "GENETIC_SAMPLES", priceMod: 1.50, stock: 20 },
            { id: "VOID_CRYSTALS", priceMod: 1.50, stock: 10 }
        ]
    },
    {
        name: "Frontier Relief Convoy",
        faction: "INDEPENDENT",
        hail: "\"Running medical and coolant drops to the outer colonies—happy to swap spare repair kits for bulk metals.\"",
        sells: [
            { id: "MEDICAL_SUPPLIES", priceMod: 0.80, stock: 25 },
            { id: "NANO_REPAIR_KIT", priceMod: 0.85, stock: 8 },
            { id: "EMERGENCY_COOLANT_CELL", priceMod: 0.85, stock: 8 },
            { id: "WATER", priceMod: 0.80, stock: 40 }
        ],
        buys: [
            { id: "TECH_PARTS", priceMod: 1.40, stock: 30 },
            { id: "REFINED_ALLOY", priceMod: 1.35, stock: 25 },
            { id: "FUEL_CELLS", priceMod: 1.45, stock: 40 }
        ]
    }
];

function interceptTradeConvoy() {
    if (typeof closeGenericModal === 'function') closeGenericModal();

    const template = _CONVOY_PROFILES[Math.floor(Math.random() * _CONVOY_PROFILES.length)] || _CONVOY_PROFILES[0];
    const cloned = JSON.parse(JSON.stringify(template));

    window.activeTradeNPC = {
        name: cloned.name,
        faction: cloned.faction,
        type: "location",
        sells: cloned.sells.map(s => ({ ...s, stock: Math.max(1, s.stock + Math.floor(Math.random() * 6) - 2) })),
        buys: cloned.buys
    };

    logMessage(`<span style='color:var(--success)'>[ COMM-LINK: ${_expEscapeHtml(cloned.name.toUpperCase())} ]</span> ${cloned.hail}`);
    if (typeof openTradeModal === 'function') openTradeModal('BUY');
}

function surveyForColony(planetName, biomeKey, x, y) {
    if ((playerCargo["COLONY_CHARTER"] || 0) < 1) {
        if (typeof showToast === 'function') showToast("Requires Colony Charter", "error");
        return;
    }
    showConfirmationModal(`Establish a permanent Concord settlement on ${planetName}? This will consume your Colony Charter.`, () => {
        establishColony(selectedPlanetIndex);
    });
}

function investigateStrangeSignal() {
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    if (!detailEl || !actionsEl) return;

    const hasSlicer = _expHasPerk('CYBER_SLICER');

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 34px 20px;">
            <div style="font-size:60px; margin-bottom:15px; filter: drop-shadow(0 0 15px #9933FF);">🛰️</div>
            <h3 style="color:#9933FF; margin-bottom:15px; letter-spacing: 1px;">DERELICT PROBE</h3>
            <p style="color:var(--text-color); font-size:14px; line-height:1.6; background: rgba(0,0,0,0.3); padding: 15px; border-left: 2px solid #9933FF; text-align: left;">
                You track the signal to an ancient, heavily modified Concord probe drifting in the void. It's completely inert, but its data core is still pulsing with the strange repeating sequence.
            </p>
        </div>
    `;

    actionsEl.innerHTML = `
        ${hasSlicer ? `<button class="action-button" style="border-color:var(--accent-color); color:var(--accent-color);" onclick="resolveStrangeSignal('SLICE')">💻 SLICE INTERLOCK (Cyber Slicer: Safe Full Loot)</button>` : ''}
        <button class="action-button" style="border-color:var(--success); color:var(--success);" onclick="resolveStrangeSignal('DOWNLOAD')">DOWNLOAD DATA (Safe)</button>
        <button class="action-button danger-btn" onclick="resolveStrangeSignal('SALVAGE')">CRACK CORE FOR PARTS (Risky)</button>
    `;
}

function resolveStrangeSignal(choice) {
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');

    let resultHtml = "";
    let gainedXP = false;

    if (choice === 'SLICE' && _expHasPerk('CYBER_SLICER')) {
        const xp = 160;
        if (typeof playerXP !== 'undefined') playerXP += xp;
        gainedXP = true;

        const gotData = _expSafeAddCargo('ENCRYPTED_DATA', 1);
        const gotTech = _expSafeAddCargo('TECH_PARTS', 4);
        const gotCore = _expSafeAddCargo('AI_CORE', 1);

        const parts = [];
        if (gotCore > 0) parts.push(`<span style="color:var(--warning)">1x A.I. Core</span>`);
        if (gotData > 0) parts.push(`<span style="color:var(--accent-color)">1x Encrypted Data</span>`);
        if (gotTech > 0) parts.push(`${gotTech}x Tech Parts`);

        resultHtml = `<span style="color:var(--accent-color); font-weight:bold;">INTERLOCK BYPASSED CLEANLY!</span><br>Disarmed the anti-tamper charge and extracted ${parts.length > 0 ? parts.join(', ') : '(hold full)'} (+${xp} XP)!`;
        if (typeof soundManager !== 'undefined') soundManager.playGain();
    } else if (choice === 'DOWNLOAD') {
        const xp = 100 + Math.floor(Math.random() * 50);
        if (typeof playerXP !== 'undefined') playerXP += xp;
        gainedXP = true;

        const added = _expSafeAddCargo('ENCRYPTED_DATA', 1);
        if (added > 0) {
            resultHtml = `<span style="color:var(--success); font-weight:bold;">DATA ACQUIRED.</span><br>You downloaded the sequence. Added <span style="color:var(--accent-color)">1x Encrypted Data</span> to cargo. (+${xp} XP)`;
        } else {
            resultHtml = `<span style="color:var(--success); font-weight:bold;">DATA ACQUIRED.</span><br>Cargo hold full! Data discarded. (+${xp} XP)`;
        }
        if (typeof soundManager !== 'undefined') soundManager.playScan();
    } else if (choice === 'SALVAGE') {
        if (Math.random() < 0.6) {
            const techAmt = _expSafeAddCargo('TECH_PARTS', 5 + Math.floor(Math.random() * 5));
            const gotCore = _expSafeAddCargo('AI_CORE', 1) > 0;

            resultHtml = `<span style="color:var(--gold-text); font-weight:bold;">CRITICAL SALVAGE!</span><br>You crack the casing and find ${gotCore ? `an intact <span style="color:var(--warning)">AI Core</span> and ` : ''}${techAmt}x Tech Parts!`;
            if (typeof soundManager !== 'undefined') soundManager.playGain();
        } else {
            const dmg = 25;
            resultHtml = `<span style="color:var(--danger); font-weight:bold;">SECURITY TRIGGERED.</span><br>The probe's anti-tamper protocol engages! It detonates, showering your hull in shrapnel. Took <span style="color:var(--danger)">${dmg} damage</span>.`;

            if (typeof GameBus !== 'undefined') {
                GameBus.emit('HULL_DAMAGED', { amount: dmg, reason: "Derelict Probe Detonation" });
            } else {
                playerHull -= dmg;
            }

            if (playerHull <= 0) {
                closeGenericModal();
                return;
            }
        }
    }

    if (typeof renderUIStats === 'function') renderUIStats();
    const leveledUp = (gainedXP && typeof checkLevelUp === 'function') ? checkLevelUp() : false;

    if (!leveledUp && detailEl && actionsEl) {
        detailEl.innerHTML = `
            <div style="text-align:center; padding: 40px 20px;">
                <h3 style="color:var(--text-color); margin-bottom:20px;">SIGNAL RESOLVED</h3>
                <p style="font-size:14px; line-height:1.6;">${resultHtml}</p>
            </div>
        `;
        actionsEl.innerHTML = `<button class="action-button" onclick="closeGenericModal(); handleInteraction();">RETURN TO NORMAL FLIGHT</button>`;
    }

    if (typeof autoSaveGame === 'function') autoSaveGame();
}

// Baseline stubs (overridden by biomes.js on DOMContentLoaded)
function startSurfaceExpedition() {
    logMessage("<span style='color:var(--warning)'>Surface expeditions require biome telemetry initialization.</span>");
    if (typeof showToast === 'function') showToast("EXPEDITIONS STANDBY", "warning");
}

function hackMachineWorld() {
    logMessage("<span style='color:var(--danger)'>Core network access denied. Ice-wall encryption too dense.</span>");
    if (typeof showToast === 'function') showToast("ACCESS DENIED", "error");
}

// ==========================================
// --- PUBLIC EXPANDABILITY API ---
// ==========================================

window.ExplorationUtils = {
    getLocalTelemetry: _getExplorationTelemetry,
    getRandomEventCount: () => _EXPLORATION_RANDOM_EVENTS.length,
    registerRandomEvent: (eventDef) => {
        if (!eventDef || !eventDef.id || !eventDef.text || typeof eventDef.effect !== 'function') return false;
        const idx = _EXPLORATION_RANDOM_EVENTS.findIndex(e => e.id === eventDef.id);
        if (idx !== -1) _EXPLORATION_RANDOM_EVENTS[idx] = eventDef;
        else _EXPLORATION_RANDOM_EVENTS.push(eventDef);
        return true;
    },
    registerConvoyProfile: (profileDef) => {
        if (!profileDef || !profileDef.name || !Array.isArray(profileDef.sells)) return false;
        _CONVOY_PROFILES.push({
            faction: "INDEPENDENT",
            hail: "\"Docking tube extended. Let's trade.\"",
            buys: [],
            ...profileDef
        });
        return true;
    }
};

// --- END OF FILE exploration.js ---
