let activeColonyId = null;

// --- PLANETARY INTERACTION UI ---
function openPlanetView(location) {
    openGenericModal(`ORBITING: ${(location.name || 'Planet').toUpperCase()}`);
    const container = document.getElementById('genericModalContent');

    // Parse the biome data cleanly
    const biomeId = location.biome || 'BARREN_ROCK';
    const biomeData = PLANET_BIOMES && PLANET_BIOMES[biomeId] ? PLANET_BIOMES[biomeId] : { name: biomeId, description: "Unknown planet type.", landable: true, image: "assets/planet_placeholder.png" };

    if (biomeId === 'MACHINE_WORLD') unlockLoreEntry("XENO_MACHINE_WORLD");
    if (biomeId === 'IRRADIATED') unlockLoreEntry("PHENOMENON_IRRADIATED");

    // --- Generate unique ID and check dictionary ---
    const localColonies = Object.values(playerColonies).filter(c => c.x === playerX && c.y === playerY);
    const isColonyHere = localColonies.length > 0;
    const colonyHere = isColonyHere ? localColonies[0] : null;
    const colId = colonyHere ? colonyHere.id : null;
    
    // --- THE IRONCLAD FLEXBOX LAYOUT ---
    container.style.cssText = "display: flex; flex-direction: column; height: 100%; overflow: hidden;";
    
    const bannerColor = location.color || "var(--accent-color)";
    let imageSrc = biomeData.image || "assets/planet_placeholder.png";

    // THE UPGRADE: We stretch the planet's actual biome image to act as a cinematic banner!
    const headerImageHTML = `
        <div style="width: 100%; height: 180px; border-radius: 4px; border: 1px solid ${bannerColor}; margin-bottom: 15px; box-shadow: 0 0 25px ${bannerColor}44; flex-shrink: 0; overflow: hidden; background: rgba(0,0,0,0.8); position: relative;">
            <img src="${imageSrc}" style="width: 100%; height: 100%; object-fit: cover; opacity: 0.6; filter: contrast(1.2);" onerror="this.onerror=null; this.src='assets/planet_placeholder.png';">
            
            <div style="position: absolute; bottom: 10px; left: 15px; font-size: 24px; font-weight: bold; color: #FFF; text-shadow: 0 2px 4px rgba(0,0,0,1); font-family: var(--title-font); letter-spacing: 2px;">
                ${location.name || 'UNCHARTED PLANET'}
            </div>
            <div style="position: absolute; top: 10px; right: 15px; font-size: 10px; color: ${bannerColor}; font-weight: bold; background: rgba(0,0,0,0.8); padding: 4px 8px; border: 1px solid ${bannerColor}; border-radius: 4px; letter-spacing: 1px;">
                CLASS: ${biomeData.name.toUpperCase()}
            </div>
        </div>
    `;

    container.innerHTML = `
        ${headerImageHTML}
        <div style="display: flex; gap: 20px; flex: 1; min-height: 0; overflow: hidden;">
            
            <div style="flex: 1.2; display: flex; flex-direction: column; overflow: hidden; border-right: 1px solid var(--border-color); padding-left: 15px; padding-right: 10px;">
                <div class="trade-list-header" style="color:${bannerColor}; font-size:10px; letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid #333; padding-bottom: 5px;">PLANETARY VITALS</div>
                <div id="genericModalList" style="flex: 1; overflow-y: auto; padding-right: 10px;">
                    
                    <div style="margin-bottom: 20px; background: rgba(0,0,0,0.2); padding: 15px; border-radius: 4px; border-left: 3px solid ${isColonyHere ? 'var(--success)' : '#666'};">
                        <div style="font-size:11px; color:#888; text-transform:uppercase; letter-spacing:1px; margin-bottom:5px;">TERRITORIAL CLAIM</div>
                        ${isColonyHere ? 
                            `<div style="color:var(--success); font-weight:bold; font-size:14px; letter-spacing: 1px;">SETTLED: ${colonyHere.name.toUpperCase()}</div>
                             <div style="color:var(--item-desc-color); font-size: 11px; margin-top: 5px;">Concord Recognized Pioneer Settlement</div>` :
                            `<div style="color:var(--danger); font-weight:bold; font-size:14px; letter-spacing: 1px;">UNCLAIMED WILDERNESS</div>
                             <div style="color:var(--item-desc-color); font-size: 11px; margin-top: 5px;">No civilized structures detected. High concentration of raw materials present in the crust.</div>`
                        }
                    </div>
                    
                    <div id="surfaceScanResultBox"></div>
                </div>
            </div>
            
            <div id="genericModalDetails" style="width: 340px; display: flex; flex-direction: column; overflow-y: auto; padding-left: 5px; padding-right: 10px;">
                
                <!-- 👇 BUG FIX: Removed internal scroll so the text and buttons scroll together -->
                <div id="genericDetailContent" style="flex-shrink: 0;">
                    <div style="text-align:center; padding: 10px 0 20px 0;">
                        <div style="font-size:50px; margin-bottom:15px; filter: drop-shadow(0 0 15px ${bannerColor}); opacity:0.9;">🪐</div>
                        <h3 style="color:${bannerColor}; margin-top:0; margin-bottom:10px;">ORBITAL APPROACH</h3>
                        <p style="color:var(--text-color); font-size:13px; line-height:1.5; font-style:italic; background: rgba(0,0,0,0.3); padding: 10px; border-left: 2px solid ${bannerColor}; text-align: left;">
                            "${biomeData.description}"
                        </p>
                    </div>
                </div>
                
                <div class="trade-btn-group" id="genericModalActions" style="margin-top: auto; flex-shrink: 0; padding-bottom: 15px;">
                </div>
                
            </div>
        </div>
    `;

    const actionsEl = document.getElementById('genericModalActions');
    let btnHtml = ``;

    // Quick Action: Surface Scan
    btnHtml += `<button class="action-button" onclick="if(typeof conductSurfaceScan === 'function') conductSurfaceScan()" style="width: 100%; padding: 10px; font-size: 12px; margin-bottom: 10px;">CONDUCT SURFACE SCAN</button>`;
    
    // 👇 BUG FIX: Check utility slot for the orbital extractor!
    const utilId = typeof playerShip !== 'undefined' ? playerShip.components.utility : null;
    const utilData = typeof COMPONENTS_DATABASE !== 'undefined' && utilId ? COMPONENTS_DATABASE[utilId] : null;
    const hasExtractor = utilData && utilData.stats && utilData.stats.unlocksMining;
    
    btnHtml += `<button class="action-button" ${hasExtractor ? '' : 'disabled'} onclick="if(typeof startOrbitalMining === 'function') startOrbitalMining()" style="width: 100%; padding: 10px; font-size: 12px; margin-bottom: 10px;">
        ORBITAL EXTRACTION ${hasExtractor ? '' : '<br><span style="font-size:9px; opacity:0.7;">(Requires Extractor Module)</span>'}
    </button>`;

    // --- Routing to the proper Planet View ---
    if (biomeData && biomeData.landable) {
        btnHtml += `<button class="action-button" onclick="landOnStandalonePlanet()" style="width: 100%; padding: 10px; font-size: 12px; margin-bottom: 10px; border-color: var(--success); color: var(--success); box-shadow: 0 0 10px rgba(0,255,0,0.2);">DESCEND TO SURFACE</button>`;
    } else {
        btnHtml += `<button class="action-button" disabled style="width: 100%; padding: 10px; font-size: 12px; margin-bottom: 10px; border-color:#444; color:#666;">UNINHABITABLE (CANNOT LAND)</button>`;
    }

    // --- COLONY BUILDER HOOK ---
    if ((playerCargo["COLONY_CHARTER"] || 0) > 0 && !isColonyHere) {
        if (biomeData && biomeData.landable) {
            btnHtml += `<button class="action-button" disabled style="width: 100%; padding: 10px; font-size: 12px; margin-bottom: 10px; border-color: var(--gold-text); color: var(--gold-text); opacity: 0.6;">🚩 LAND TO ESTABLISH COLONY</button>`;
        }
    } else if (isColonyHere) {
        btnHtml += `<button class="action-button" onclick="if(typeof openColonyManagement === 'function') openColonyManagement('${colId}')" style="width: 100%; padding: 10px; font-size: 12px; margin-bottom: 10px; border-color: #00E0E0; color: #00E0E0; box-shadow: 0 0 10px rgba(0, 224, 224, 0.4);">🏢 MANAGE COLONY</button>`;
    }

    btnHtml += `<button class="action-button" style="width: 100%; padding: 10px; font-size: 12px; border-color: #888; color: #888;" onclick="closeGenericModal()">◀ LEAVE ORBIT</button>`;

    actionsEl.innerHTML = btnHtml;
}

// --- STANDALONE PLANET ROUTING ---
function landOnStandalonePlanet() {
    closeGenericModal();
    
    const location = chunkManager.getTile(playerX, playerY);
    if (!location) return;

    const biomeId = location.biome || 'BARREN_ROCK';
    const sysKey = `${playerX},${playerY}_p0`;
    const savedState = worldStateDeltas[sysKey] || {};

    // Generate a temporary 1-planet system in memory
    currentSystemData = {
        name: location.name || "Deep Space Rogue Planet",
        isStandalone: true,
        x: playerX,
        y: playerY,
        planets: [{
            name: "Surface",
            biome: PLANET_BIOMES[biomeId] || PLANET_BIOMES['BARREN_ROCK'],
            id: `${playerX},${playerY}-0`,
            minedThisVisit: savedState.mined || false,
            scannedThisVisit: savedState.scanned || false
        }]
    };

    // Lock onto the only planet in the array
    selectedPlanetIndex = 0;
    
    logMessage(`Initiating landing sequence for ${location.name || 'the planet'}...`);
    
    // Push the UI into the planetary exploration screen!
    changeGameState(GAME_STATES.PLANET_VIEW);
}

// --- PLANETARY MECHANICS ---

function conductSurfaceScan() {
    const location = chunkManager.getTile(playerX, playerY);
    if (!location) return;
    
    // Play a nice radar ping if sound is enabled
    if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate(); 
    
    let scanText = "Surface consists of barren rock and trace atmosphere. ";
    
    // Add some flavor text based on the planet's generated name
    if (location.name.includes("Prime") || location.name.includes("Alpha")) scanText = "Highly dense core detected. Magnetic fields are erratic. ";
    if (location.name.includes("Tartarus") || location.name.includes("Volcan")) scanText = "Extreme geothermal activity. High probability of rare metals. ";
    
    // Check our new depletion flag
    if (location.miningDepleted) {
        scanText += "<br><span style='color:var(--danger); font-weight:bold;'>Geological survey: Depleted.</span>";
    } else {
        scanText += "<br><span style='color:var(--success); font-weight:bold;'>Geological survey: Viable ore veins detected.</span>";
    }

    // Inject the scan results directly into the designated container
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

function renderPlanetView() {
    const planetView = document.getElementById('planetView');
    const planet = currentSystemData.planets[selectedPlanetIndex];

    // Logic checks for standard buttons
    const bioResources = planet.biome.resources.filter(r => BIOLOGICAL_RESOURCES.has(r));
    const mineralResources = planet.biome.resources.filter(r => !BIOLOGICAL_RESOURCES.has(r));

    // Check !planet.minedThisVisit so the button actually disables!
    const canMine = planet.biome.landable && mineralResources.length > 0 && !planet.minedThisVisit;
    const mineButtonState = canMine ? '' : 'disabled';
    const mineLabel = planet.minedThisVisit ? 'Minerals Depleted' : (canMine ? 'Mine Minerals' : 'No Minerals Detected');

    const canScan = planet.biome.landable && bioResources.length > 0 && !planet.scannedThisVisit;
    const scanButtonState = canScan ? '' : 'disabled';
    const scanLabel = planet.scannedThisVisit ? 'Bio-Scan Complete' : (canScan ? 'Scan Lifeforms' : 'No Bio-Signs');

    const hasDrone = (playerCargo.MINING_DRONE || 0) > 0;
    const surveyButtonState = hasDrone ? '' : 'disabled';
    const surveyLabel = hasDrone ? 'Launch Geo-Survey' : 'Geo-Survey <br><span style="font-size:10px; opacity:0.7">(Requires Drone)</span>';
     
    // --- SURFACE EXPEDITION BUTTON LOGIC ---
    // Fetch memory to see if we already explored this planet
    const sysKey = `${currentSystemData.x},${currentSystemData.y}_p${selectedPlanetIndex}`;
    const savedState = worldStateDeltas[sysKey] || {};
    if (savedState.explored) planet.exploredThisVisit = true;

    const canExplore = planet.biome.landable && !planet.exploredThisVisit;
    const exploreButtonState = canExplore ? '' : 'disabled';
    const exploreLabel = canExplore ? 'Surface Expedition' : 'Region Explored';

    // --- DYNAMIC COLONY BUTTON LOGIC ---
    let colonyButtonHtml = '';
    const colId = `${currentSystemData.x}_${currentSystemData.y}_p${selectedPlanetIndex}`; // [FIX]
    const colonyHere = playerColonies[colId];
    const isColonyHere = colonyHere && colonyHere.established;

    if (isColonyHere) {
        colonyButtonHtml = `
            <button class="action-button" onclick="openColonyManagement('${colId}')" style="border-color: var(--success); color: var(--success); box-shadow: 0 0 10px rgba(0, 255, 0, 0.2);">
                🏢 MANAGE COLONY
            </button>`;
    } else if (typeof playerHasColonyCharter !== 'undefined' && playerHasColonyCharter && !isColonyHere) {
        if (planet.biome.landable) {
            const biomeKey = Object.keys(PLANET_BIOMES).find(key => PLANET_BIOMES[key].name === planet.biome.name) || 'BARREN_ROCK';
            colonyButtonHtml = `
                <button class="action-button" onclick="surveyForColony('${planet.name}', '${biomeKey}', ${currentSystemData.x}, ${currentSystemData.y})" style="border-color: var(--gold-text); color: var(--gold-text);">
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

    // --- SPECIAL WORLD INTERACTIONS ---
    let specialActionHtml = '';
    if (planet.biome.name === "Machine World") {
        const canHack = !planet.hackedThisVisit;
        specialActionHtml = `
            <button class="action-button" onclick="hackMachineWorld()" style="border-color: #00E0E0; color: #00E0E0; box-shadow: 0 0 15px rgba(0,224,224,0.3);" ${!canHack ? 'disabled' : ''}>
                ${canHack ? '💻 INTERFACE WITH CORE NETWORK' : 'CORE LOCKED OUT'}
            </button>
        `;
    }

    // Clean HTML Structure
    let html = `
        <div class="planet-view-content">
            <!-- 👇 FIX: Injected Planet Header so it renders natively without relying on biomes.js patches -->
            <div class="planet-header">
                <img src="${planet.biome.image}" alt="${planet.biome.name}" class="planet-large-img" onerror="this.onerror=null; this.src='assets/barren_rock.png';">
                <h2 class="planet-title">${currentSystemData.name.toUpperCase()} : ${planet.name.toUpperCase()}</h2>
                <div style="font-size:11px; letter-spacing:2px; margin-bottom:10px; color:var(--accent-color);">
                    CLASS: ${planet.biome.name.toUpperCase()}
                </div>
                <p class="planet-desc">"${planet.biome.description}"</p>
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

    planetView.innerHTML = html;
    renderUIStats();
}

 function startOrbitalMining() {
    const location = chunkManager.getTile(playerX, playerY);
    if (!location || location.miningDepleted) return;

    // --- Use the engine's master global capacity ---
    // Prevent mining if the hold is completely full
    if (typeof currentCargoLoad === 'undefined') window.currentCargoLoad = 0; 
    if (currentCargoLoad >= PLAYER_CARGO_CAPACITY) {
        showToast("Cargo hold is full! Cannot extract ore.", "error");
        if (typeof soundManager !== 'undefined') soundManager.playError();
        return;
    }

    // 2. Play Audio FX (Laser firing, then metallic mining sound)
    if (typeof soundManager !== 'undefined') {
        soundManager.playLaser(); 
        setTimeout(() => soundManager.playMining(), 400); 
    }

    // 3. Calculate Loot Table (RNG dictates rarity)
    const orbitalLootTable = [
        { id: "MINERALS", weight: 70, min: 5, max: 9 },
        { id: "PLATINUM_ORE", weight: 20, min: 1, max: 4 },
        { id: "RARE_METALS", weight: 8, min: 2, max: 4 },
        { id: "VOID_CRYSTALS", weight: 2, min: 1, max: 1 }
    ];
    
    const loot = generateLoot(orbitalLootTable);
    let itemId = loot.id;
    let amount = loot.qty;

    // --- Cap the extracted amount against the global capacity ---
    if (currentCargoLoad + amount > PLAYER_CARGO_CAPACITY) {
        amount = PLAYER_CARGO_CAPACITY - currentCargoLoad;
    }

    // 4. Add items to Inventory
    if (!window.playerCargo) window.playerCargo = {};
    playerCargo[itemId] = (playerCargo[itemId] || 0) + amount;
    
    // --- THE FIX: Trigger the Event Bus so the UI updates flawlessly ---
    if (typeof updateCurrentCargoLoad === 'function') {
        updateCurrentCargoLoad();
    } else {
        currentCargoLoad += amount; // Safety fallback
    }

// 5. Deplete the planet & grant XP
    location.miningDepleted = true;
    
    // [FIX]: Actually save the depleted state to the world chunk memory!
    updateWorldState(playerX, playerY, { 
        miningDepleted: true, 
        lastInteraction: typeof currentGameDate !== 'undefined' ? currentGameDate : 0 
    });
    
    playerXP += 35;
    const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;

    // 6. Update all UI elements
    logMessage(`Deployed Orbital Extractor. <span style="color:var(--gold-text)">+${amount} ${COMMODITIES[itemId].name}</span> secured.`, true);
    showToast(`Mined ${amount} ${COMMODITIES[itemId].name}`, "success");
    
    if (typeof renderUIStats === 'function') renderUIStats();
    
    // Only refresh the planet view if we aren't picking a perk!
    if (!leveledUp && typeof openPlanetView === 'function') {
        openPlanetView(location);
    }
    
    if (typeof autoSaveGame === 'function') autoSaveGame(); // Lock in the loot!
}

 /**
  * Handles the logic for mining mineral resources on a planet's surface.
  */

 function minePlanet() {
    // 1. Validation: Ensure we are in the correct view
    if (currentGameState !== GAME_STATES.PLANET_VIEW) return;

    // 2. Target the specific planet we are currently landed on
    const planet = currentSystemData.planets[selectedPlanetIndex];

    // 3. Check if already mined
    if (planet.minedThisVisit) {
        logMessage("Mineral deposits in this landing zone are depleted.");
        showToast("ZONE DEPLETED", "error");
        return;
    }

    // 4. Filter for Minerals (Ignore Biology)
    // We assume BIOLOGICAL_RESOURCES is available globally from your biomes.js
    const mineralResources = planet.biome.resources.filter(r => !BIOLOGICAL_RESOURCES.has(r));

    if (mineralResources.length === 0) {
        logMessage("No mineable mineral deposits detected.");
        return;
    }

    // 5. Check Cargo Space
    // We check if we have space for at least a small yield
    const potentialYield = 5;
    if (currentCargoLoad + potentialYield > PLAYER_CARGO_CAPACITY) {
        logMessage("Mining operation failed: Not enough cargo space.");
        showToast("CARGO FULL", "error");
        return;
    }

    let minedResourcesMessage = "Mining Report:";
    let minedSomething = false;
    let spaceLeft = true;
    
    // Initialize the Toast HTML (This was the cause of the crash in the original bug!)
    let toastHTML = "<span style='font-weight:bold; color:var(--accent-color);'>MINING SUCCESSFUL</span><br>";

    // 6. Iterate through resources
    mineralResources.forEach(resourceId => {
        if (!spaceLeft) return;

        // Yield calculation: 5 to 15 units
        const yieldAmount = 5 + Math.floor(Math.random() * 11);

        const availableSpace = PLAYER_CARGO_CAPACITY - currentCargoLoad;
        const actualYield = Math.min(yieldAmount, availableSpace);

        if (actualYield > 0) {
            playerCargo[resourceId] = (playerCargo[resourceId] || 0) + actualYield;
            updateCurrentCargoLoad();
            
            // Log & Toast Updates
            const resName = COMMODITIES[resourceId].name;
            minedResourcesMessage += `\n  +${formatNumber(actualYield)} ${resName}`;
            toastHTML += `+${formatNumber(actualYield)} ${resName}<br>`;
            
            minedSomething = true;
            if (actualYield < yieldAmount) {
                 minedResourcesMessage += ` (Hold full)`;
                 spaceLeft = false; // Stop further loop iterations
            }
        } else {
            minedResourcesMessage += `\n  (Cargo full, could not collect ${COMMODITIES[resourceId].name})`;
            spaceLeft = false;
        }
    });

    if (minedSomething) {
        // Play Sound & Haptic
        if (typeof soundManager !== 'undefined') soundManager.playMining();
        if (typeof triggerHaptic === 'function') triggerHaptic(50);
        
        // XP Reward (Double that of asteroids)
        const xpGain = XP_PER_MINING_OP * 2;
        playerXP += xpGain;
        minedResourcesMessage += `\n  +${formatNumber(xpGain)} XP`;
        
        logMessage(minedResourcesMessage);
        showToast(toastHTML, "success");
        
         // 1. Update local object so UI updates instantly
        planet.mined = true;
        planet.minedThisVisit = true;

        // 2. Save to World State Deltas so it persists across saves
        const sysKey = `${currentSystemData.x},${currentSystemData.y}_p${selectedPlanetIndex}`;
        if (!worldStateDeltas[sysKey]) worldStateDeltas[sysKey] = {};
        
        worldStateDeltas[sysKey].mined = true; 
        worldStateDeltas[sysKey].lastInteraction = currentGameDate;
        
        // Advance time slightly
        advanceGameTime(0.15);
        checkLevelUp();
    } else {
        logMessage("Mining operations yielded no usable resources.");
        showToast("No Yield", "error");
    }

    // Refresh UI
    renderUIStats();
    // We do NOT call handleInteraction() here, because that would print the 
    // generic "You are on a planet" text over our nice mining report.

    if (typeof renderPlanetView === 'function') renderPlanetView();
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
         showToast("TANKS FULL", "info");
         return;
     }

     let fuelGained = 0;
     let logMsg = "";
     let timePassed = 0.05;

     if (tileType === 'star') {
         if (cT.scoopedThisVisit) {
             logMessage("This star's corona has been depleted for this visit.");
             showToast("CORONA DEPLETED", "error");
             return;
         }

         // Pull the exact yield from the Star Class data!
         const starData = generateStarData(playerX, playerY);
         fuelGained = starData.scoopYield;
         
         if (typeof hasCrewPerk === 'function' && hasCrewPerk('SCOOP_BONUS')) {
             fuelGained = Math.floor(fuelGained * 1.20); 
         }

         // Mutate the local object so the UI locks immediately
         cT.scoopedThisVisit = true;
         updateWorldState(playerX, playerY, { scoopedThisVisit: true, lastInteraction: currentGameDate });
         logMsg = `Initiated Deep Scoop on ${starData.class}-Class Star.`;

         // Radiation check for hot stars!
         if (starData.class === "O" || starData.class === "B") {
            const util = COMPONENTS_DATABASE[playerShip.components.utility || "UTIL_NONE"];
            const hasHealthPhysicist = typeof playerPerks !== 'undefined' && playerPerks.has('HEALTH_PHYSICIST');
            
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
         if (hasCrewPerk('SCOOP_BONUS')) {
             fuelGained = Math.floor(fuelGained * 1.20); 
         }
         fuelGained = Math.max(1, fuelGained);
         logMsg = "Siphoned trace hydrogen from the gas cloud.";
         timePassed = 0.02;
     }

     const originalFuel = playerFuel;
     
     // Add fuel, then multiply by 10, round, and divide by 10 to keep 1 decimal place clean.
     let newFuel = playerFuel + fuelGained;
     newFuel = Math.min(MAX_FUEL, newFuel);
     playerFuel = Math.round(newFuel * 10) / 10; 

     const actualGained = playerFuel - originalFuel;

     // Use a small epsilon for float comparison just in case, though the rounding above solves 99%
     if (actualGained > 0.01) {
         if (typeof playerPerks !== 'undefined' && playerPerks.has('LONG_RANGE_SENSORS')) {
             timePassed *= 0.2; // 80% less time consumed
         }
         advanceGameTime(timePassed);
         logMessage(`${logMsg}\nGained ${actualGained.toFixed(1)} fuel.\nFuel: ${playerFuel.toFixed(1)}/${MAX_FUEL.toFixed(1)}`);
         showToast(`FUEL SCOOPED<br>+${actualGained.toFixed(1)} Units`, "success");
     } else {
         logMessage("Scooping yielded no fuel. Tanks are full.");
     }
 }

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
         showToast("ASTEROID DEPLETED", "error"); // Toast for empty rock
         return;
     }

     // Distance Scaling
     const distanceFromCenter = Math.sqrt((playerX * playerX) + (playerY * playerY));
     const richnessMultiplier = 1 + (distanceFromCenter / 1000);

     let minedResourcesMessage = "Mining operation yields:\n";
     let minedSomething = false;
     let gainedRareXP = false;
     
     // TOAST DATA ACCUMULATOR
     let toastHTML = "<strong>MINING OPERATIONS</strong><br>";

     // Apply Scaling to Yield
     const density = asteroid.density || 0.5;
     const baseYield = 5 + Math.floor(Math.random() * 15 * density);
     
     let yieldAmount = Math.floor(baseYield * richnessMultiplier);

     if (Math.random() < 0.10) {
            yieldAmount *= 2;
            toastHTML += `<span style="color:var(--accent-color); font-weight:900;">CRITICAL VEIN STRUCK!</span><br>`;
            if (typeof soundManager !== 'undefined') setTimeout(() => soundManager.playGain(), 200);
        }

        // --- PERK HOOK ---
        if (playerPerks.has('DEEP_CORE_MINING')) {
            yieldAmount += 3;
            // visual flare logic can go here
        }

     if (yieldAmount > 0) {
         const spaceLeft = PLAYER_CARGO_CAPACITY - currentCargoLoad;
         const actualYield = Math.min(yieldAmount, spaceLeft);

         if (actualYield > 0) {
             playerCargo.MINERALS = (playerCargo.MINERALS || 0) + actualYield;
             updateCurrentCargoLoad();
             minedResourcesMessage += ` ${formatNumber(actualYield)} Minerals`;
             toastHTML += `+${formatNumber(actualYield)} Minerals<br>`;
             
             if (richnessMultiplier > 1.2) minedResourcesMessage += " (Rich Vein!)";
             if (actualYield < yieldAmount) minedResourcesMessage += " (Hold full, left remainder)";
             minedResourcesMessage += "\n";
             minedSomething = true;
         } else {
             minedResourcesMessage += ` Not enough cargo space for Minerals.\n`;
             showToast("CARGO FULL: Minerals Discarded", "error");
         }
     }

     // Increase Rare Chance in Deep Space
     const baseRareChance = 0.05;
     const bonusFromDensity = density * 0.1;
     const deepSpaceBonus = Math.min(0.2, distanceFromCenter / 5000);

     if (Math.random() < (baseRareChance + bonusFromDensity + deepSpaceBonus)) {
         const rareYield = 1 + Math.floor(Math.random() * 2);

         const rareSpaceLeft = PLAYER_CARGO_CAPACITY - currentCargoLoad;
         const actualRareYield = Math.min(rareYield, rareSpaceLeft);

         if (actualRareYield > 0) {
             const resourceId = (Math.random() < 0.7) ? "RARE_METALS" : "PLATINUM_ORE";
             playerCargo[resourceId] = (playerCargo[resourceId] || 0) + actualRareYield;
             updateCurrentCargoLoad();
             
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
         // --- HAPTIC FEEDBACK: SUCCESS ---
         triggerHaptic(50); 

         playerXP += XP_PER_MINING_OP;
         spawnParticles(playerX, playerY, 'mining'); 
         minedResourcesMessage += `\n+${XP_PER_MINING_OP} XP.`;
         
         if (gainedRareXP) {
             minedResourcesMessage += ` +${XP_BONUS_RARE_MINERAL} XP (Rare Find)!`;
         }

         // --- PERK HOOK: SCRAP_WELDER ---
         if (typeof playerPerks !== 'undefined' && playerPerks.has('SCRAP_WELDER') && playerHull < MAX_PLAYER_HULL) {
             playerHull = Math.min(MAX_PLAYER_HULL, playerHull + 5);
             minedResourcesMessage += `\n<span style='color:var(--success)'>[ SCRAP WELDER ] Patched +5 Hull Integrity!</span>`;
             toastHTML += `<span style="color:var(--success)">+5 Hull Repaired</span><br>`;
         }

         checkLevelUp();
         
         // FIRE THE TOAST!
         showToast(toastHTML, "success");
         
} else {
         minedResourcesMessage = "Mining yielded nothing of value this attempt.";
     }

     let mineTime = 0.1;
     if (typeof playerPerks !== 'undefined' && playerPerks.has('LONG_RANGE_SENSORS')) {
         mineTime *= 0.2;
     }
     advanceGameTime(mineTime);
     
     // Mutate the local object so the UI locks immediately
     asteroid.minedThisVisit = true;
     updateWorldState(playerX, playerY, { minedThisVisit: true, lastInteraction: currentGameDate });
     logMessage(minedResourcesMessage);
 }

 /**
  * Handles the logic for scanning a planet for biological lifeforms and samples.
  */

function scanPlanetForLife() {
     if (currentGameState !== GAME_STATES.PLANET_VIEW) return;
     const planet = currentSystemData.planets[selectedPlanetIndex];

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

     // Check for cargo space
     if (currentCargoLoad + 1 > PLAYER_CARGO_CAPACITY) { // Check for at least 1 unit
         logMessage("Scan complete, but no cargo space to store samples.");
         return;
     }

     let scanMessage = "Biological scan yields:\n";
     let foundSomething = false;
     let spaceLeft = true;

     bioResources.forEach(resourceId => {
         if (!spaceLeft) return;
         const yieldAmount = 1 + Math.floor(Math.random() * 5); // 1-5 units (bio scans are more precise)

         const availableSpace = PLAYER_CARGO_CAPACITY - currentCargoLoad;
         const actualYield = Math.min(yieldAmount, availableSpace);

         if (actualYield > 0) {
             playerCargo[resourceId] = (playerCargo[resourceId] || 0) + actualYield;
             updateCurrentCargoLoad();
             scanMessage += ` ${actualYield} ${COMMODITIES[resourceId].name}\n`;
             foundSomething = true;
             
             if (actualYield < yieldAmount) {
                 scanMessage += ` (Hold full, remainder left behind)\n`;
                 spaceLeft = false; 
             }
         } else {
             scanMessage += ` Not enough cargo space for ${COMMODITIES[resourceId].name}.\n`;
             spaceLeft = false;
         }
     });

     if (foundSomething) {
        let xpGained = XP_PER_MINING_OP;
    
        // --- PERK HOOK ---
        if (playerPerks.has('XENO_BIOLOGIST')) {
            xpGained *= 2; // Double XP
        }
         playerXP += xpGained;
         scanMessage += `\n+${xpGained} XP.`;
         advanceGameTime(0.10); // Scanning takes a bit of time
         checkLevelUp();
        
         planet.scannedThisVisit = true;
        
        const sysKey = `${currentSystemData.x},${currentSystemData.y}_p${selectedPlanetIndex}`;
        if (!worldStateDeltas[sysKey]) worldStateDeltas[sysKey] = {};
        worldStateDeltas[sysKey].scanned = true;
     } else if (!spaceLeft) {
         // Already logged "no cargo space"
     } else {
         scanMessage = "Scan complete. No viable samples could be collected.";
     }

    logMessage(scanMessage);
    renderUIStats();

    if (typeof renderPlanetView === 'function') renderPlanetView();

}

function performGeoSurvey() {
    // 1. Validation
    if (currentGameState !== GAME_STATES.PLANET_VIEW) return;
    if ((playerCargo.MINING_DRONE || 0) < 1) {
        logMessage("Launch failed: No Survey Drones in cargo.");
        return;
    }
     
    // 2. Consume Drone
    playerCargo.MINING_DRONE = (playerCargo.MINING_DRONE || 0) - 1;
    // Safety cleanup (optional but good practice)
    if (playerCargo.MINING_DRONE <= 0) delete playerCargo.MINING_DRONE;
    updateCurrentCargoLoad();

    // 3. Calculate Reward
    // Surveying always yields data, and sometimes finds raw resources too.
    const xpGain = 45;
    playerXP += xpGain;
     
    let surveyMsg = "Drone deployed. Telemetry received.\n";
    surveyMsg += `<span style='color:#00FF00'>+${xpGain} XP.</span>\n`;
     
    // Reward 1: Planetary Data (The main goal)
    if (currentCargoLoad + 1 <= PLAYER_CARGO_CAPACITY) {
        playerCargo.PLANETARY_DATA = (playerCargo.PLANETARY_DATA || 0) + 1;
        surveyMsg += "Acquired: 1x Planetary Data cartridge.\n";
        updateCurrentCargoLoad();
    } else {
         surveyMsg += "Sensors recorded data, but cargo hold is full! Data disk ejected.\n";
     }

     // Reward 2: Random Bonus (20% chance for extra minerals)
     if (Math.random() < 0.20) {
         const bonusAmt = Math.floor(Math.random() * 5) + 2;
         if (currentCargoLoad + bonusAmt <= PLAYER_CARGO_CAPACITY) {
             playerCargo.RARE_METALS = (playerCargo.RARE_METALS || 0) + bonusAmt;
             surveyMsg += `<span style='color:#FFFF00'>Bonus: Drone recovered ${bonusAmt}x Rare Metals!</span>`;
             updateCurrentCargoLoad();
         }
     }

     checkLevelUp();
     logMessage(surveyMsg);
     renderPlanetView(); // Re-render to update drone count button
 }

function scanLocation() {
    // 1. Prevent scanning if another menu or combat is active
    if (currentTradeContext || currentCombatContext || currentOutfitContext || currentMissionContext || currentEncounterContext) {
        logMessage("Cannot scan now.");
        return;
    }
    
    advanceGameTime(0.05); 
    const scanner = COMPONENTS_DATABASE[playerShip.components.scanner];
    const scanBonus = scanner.stats.scanBonus || 0;
    const tileObject = chunkManager.getTile(playerX, playerY);
    
    // Play sensor sweep sound
    if (typeof soundManager !== 'undefined' && soundManager.playScan) {
        soundManager.playScan();
    }

    // 2. Setup default fallback data (for empty space)
    let targetName = "DEEP SPACE";
    let targetImage = "assets/radar_scan.png"; 
    let threatLevel = "LOW";
    let flavorText = "Sensors detect nothing but the cosmic background radiation. The void is empty here.";
    let faction = getFactionAt(playerX, playerY);
    
    // 3. Determine what we are scanning and pull its specific data
    if (tileObject && tileObject.type === 'location') {
        targetName = tileObject.name;
        
        if (typeof tileObject.scanFlavor === 'object') {
            flavorText = `
                <strong style="color:var(--text-color);">Atmosphere:</strong> ${tileObject.scanFlavor.atmosphere || 'Unknown'}<br>
                <strong style="color:var(--text-color);">Anomalies:</strong> ${tileObject.scanFlavor.notableAnomalies || 'None Detected'}
            `;
            threatLevel = tileObject.scanFlavor.threatLevel || "UNKNOWN";
        } else {
            flavorText = tileObject.scanFlavor || "A stationary structure in deep space. No further data.";
        }
        
        faction = tileObject.faction || faction;
        
        // Assign dynamic images based on the location type
        targetImage = tileObject.isBlackMarket ? "assets/black_market.png" : "assets/concord_market.png";
        if (tileObject.char === OUTPOST_CHAR_VAL) targetImage = "assets/outpost.png";
        
    } else {
        const tileChar = getTileChar(tileObject);
        
        // --- DYNAMIC SIGNAL INTERCEPT ---
        if (tileChar === EMPTY_SPACE_CHAR_VAL && Math.random() < 0.15) {
            triggerSignalIntercept();
            return; // Halt the standard "Deep Space" scan screen
        }
        
        switch (tileChar) {
            case STAR_CHAR_VAL:
                targetName = "STELLAR BODY";
                flavorText = `Brilliant star. ${tileObject.richness > 0.75 ? "High hydrogen concentrations detected!" : ""}`;
                targetImage = "assets/o_class.png"; 
                threatLevel = "EXTREME (HEAT/RADIATION)";
                break;
            case ASTEROID_CHAR_VAL:
                targetName = "ASTEROID FIELD";
                let densityDesc = (tileObject.density > 0.6) ? "High" : (tileObject.density > 0.3) ? "Moderate" : "Low";
                flavorText = `Asteroid field. Field density is ${densityDesc}. Local nav hazards present.`;
                targetImage = "assets/asteroid.png"; 
                threatLevel = "MODERATE (COLLISION)";
                break;
            case NEBULA_CHAR_VAL:
                targetName = "GAS NEBULA";
                flavorText = "Inside a dense gas cloud. Sensors are intermittent. High concentration of scoopable isotopes.";
                targetImage = "assets/nebula.png";
                threatLevel = "LOW (STATIC)";
                break;
            case ANOMALY_CHAR_VAL:
                targetName = "UNKNOWN ANOMALY";
                flavorText = "Unstable energy readings. Reality seems to warp around this point. Proceed with extreme caution.";
                targetImage = "assets/anomaly.png";
                threatLevel = "UNKNOWN";
                break;
            case DERELICT_CHAR_VAL:
                targetName = "DERELICT VESSEL";
                flavorText = "A ruined ship drifts aimlessly. Life support is offline. Potential salvage opportunity detected.";
                targetImage = "assets/derelict.png";
                threatLevel = "LOW";
                break;
        }
    }

    // 4. Open the UI Modal
    openGenericModal("SENSOR SWEEP RESULTS");
    const container = document.getElementById('genericModalContent');

    // --- 5. THE IRONCLAD FLEXBOX LAYOUT ---
    container.style.cssText = "display: flex; flex-direction: column; height: 100%; overflow: hidden; padding: 20px; box-sizing: border-box;";
    
    container.innerHTML = `
        <div style="display: flex; gap: 20px; flex: 1; min-height: 0; overflow: hidden;">
            
            <div style="flex: 1; display: flex; flex-direction: column; align-items: center; overflow: hidden; border-right: 1px solid var(--border-color); padding-right: 20px;">
                <div style="width: 100%; aspect-ratio: 1; max-width: 200px; border-radius: 8px; border: 1px solid var(--border-color); overflow: hidden; box-shadow: 0 0 20px rgba(0, 224, 224, 0.1); background: rgba(0,0,0,0.5);">
                    <img src="${targetImage}" alt="Scan Image" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.onerror=null; this.src='assets/radar_scan.png';">
                </div>
                
                <div style="margin-top: 20px; width: 100%; background: rgba(0,0,0,0.3); border: 1px solid var(--border-color); padding: 15px 10px; border-radius: 4px; text-align: center;">
                    <div style="font-size: 10px; color: #888; letter-spacing: 2px; margin-bottom: 8px;">THREAT LEVEL</div>
                    <div style="color: ${threatLevel.includes('HIGH') || threatLevel.includes('EXTREME') ? 'var(--danger)' : 'var(--warning)'}; font-weight: bold; font-size: 14px;">
                        ${threatLevel}
                    </div>
                </div>
            </div>

            <div style="flex: 1.5; display: flex; flex-direction: column; overflow: hidden;">
                <div style="flex: 1; overflow-y: auto; padding-right: 15px; display: flex; flex-direction: column;">
                    
                    <h2 style="color: var(--accent-color); margin: 0 0 5px 0; font-size: 22px; letter-spacing: 1px;">${targetName.toUpperCase()}</h2>
                    <div style="font-size: 10px; color: #888; letter-spacing: 2px; margin-bottom: 20px; text-transform: uppercase;">
                        FACTION ZONE: ${faction}
                    </div>
                    
                    <div style="background: rgba(0,0,0,0.3); border: 1px solid var(--border-color); padding: 15px; border-radius: 4px; box-sizing: border-box; width: 100%;">
                        <h4 style="margin: 0 0 10px 0; color: var(--text-color); font-size: 12px; border-bottom: 1px solid #333; padding-bottom: 5px; letter-spacing: 1px;">TACTICAL ASSESSMENT</h4>
                        <p style="margin: 0; line-height: 1.6; color: var(--item-desc-color); font-size: 13px;">${flavorText}</p>
                        
                        ${scanBonus > 0 ? `
                            <div style="margin-top: 15px; padding-top: 10px; border-top: 1px dashed var(--accent-color);">
                                <span style="color: var(--success); font-size: 11px; font-weight: bold; letter-spacing: 1px;">[+] ENHANCED SENSOR DATA:</span>
                                <p style="font-size: 12px; color: #aaa; margin-top: 5px; line-height: 1.5;">Advanced telemetry processing complete. Sub-surface structural integrity mapped.</p>
                            </div>
                        ` : ''}
                    </div>
                    
                </div>
                
                <div id="genericModalActions" style="margin-top: 15px; flex-shrink: 0; padding-right: 15px;">
                    <button class="action-button full-width-btn" style="width: 100%; padding: 10px; font-size: 12px; border-color: #888; color: #888;" onclick="closeGenericModal()">CLOSE SENSORS</button>
                </div>
            </div>
        </div>
    `;
}

function traverseRandomWormhole() {
     // 1. Check if player has enough fuel
     if (playerFuel < WORMHOLE_TRAVEL_FUEL_COST) {
         logMessage(`Cannot traverse: Requires ${WORMHOLE_TRAVEL_FUEL_COST} fuel, you have ${playerFuel.toFixed(1)}.`);
         return;
     }

     // 2. Deduct Fuel
     playerFuel -= WORMHOLE_TRAVEL_FUEL_COST;
     playerFuel = parseFloat(playerFuel.toFixed(1));

     // 3. Calculate a massive jump across the universe
     // We multiply by 100 to ensure we jump many sectors away
     let jumpX = (WORMHOLE_JUMP_MIN_DIST + Math.random() * (WORMHOLE_JUMP_MAX_DIST - WORMHOLE_JUMP_MIN_DIST)) * 100;
     let jumpY = (WORMHOLE_JUMP_MIN_DIST + Math.random() * (WORMHOLE_JUMP_MAX_DIST - WORMHOLE_JUMP_MIN_DIST)) * 100;

     // Randomize direction (positive or negative coordinates)
     if (Math.random() < 0.5) jumpX *= -1;
     if (Math.random() < 0.5) jumpY *= -1;

    // 4. Update Player Coordinates
          playerX += Math.floor(jumpX);
     playerY += Math.floor(jumpY);

     // Wipe ambient traffic so the old sector's ships don't linger in memory
     if (typeof activeNPCs !== 'undefined') activeNPCs = [];
     if (typeof EntityManager !== 'undefined') EntityManager.clear();

     // 5. Update Sector State (Critical Fix for Desync)
     // This ensures the UI immediately reflects the new sector name and coordinates
     updateSectorState();

     const pCX = Math.floor(playerX / chunkManager.CHUNK_SIZE);
     const pCY = Math.floor(playerY / chunkManager.CHUNK_SIZE);
     chunkManager.pruneChunks(pCX, pCY);

     // 6. Grant XP and Unlock Lore
     playerXP += XP_WORMHOLE_TRAVERSE;
     unlockLoreEntry("PHENOMENON_WORMHOLE");

     // 7. Log the Event
     let warpMessage = `The wormhole violently ejects you into an unknown region of deep space!`;
     warpMessage += `\n<span style='color:#00DD00;'>Wormhole Traversed! +${XP_WORMHOLE_TRAVERSE} XP!</span>`;
     logMessage(warpMessage);

     soundManager.playWarp();

     // 8. Handle Post-Jump State
     checkLevelUp(); // Check if the XP gain caused a level up
     handleInteraction(); // Describe what is at the new location immediately

     // Stumble Protection: Prevent accidental movement for 500ms after transition
    lastInputTime = Date.now() + 500;
 }

 // ==========================================
// --- RANDOM SPACE EVENTS (LUCKY FINDS) ---
// ==========================================

function triggerRandomEvent() {
    let salvageMultiplier = 0.1; 

    const events = [
        {
            text: "You spot a drifting fuel canister.",
            effect: () => {
                const baseAmount = 10 + Math.floor(Math.random() * 20);
                const amount = Math.max(1, Math.floor(baseAmount * salvageMultiplier));
                playerFuel = Math.min(MAX_FUEL, playerFuel + amount);
                logMessage(`<span style="color:#00E0E0">Lucky Find:</span> Refueled ${amount} units from salvage.`);
                
                // 💸 FLOATING TEXT ON THE MAP!
                if (typeof spawnFloatingText === 'function') spawnFloatingText(playerX, playerY, `+${amount} FUEL`, "#00E0E0");
            }
        },
        {
            text: "You intercept a fragmented credit transfer.",
            effect: () => {
                const baseAmount = 25 + Math.floor(Math.random() * 75);
                const amount = Math.max(2, Math.floor(baseAmount * salvageMultiplier));
                if (typeof playerCredits !== 'undefined') playerCredits += amount;
                logMessage(`<span style="color:var(--gold-text)">Lucky Find:</span> Decrypted ${formatNumber(amount)} credits.`);
                
                // 💸 FLOATING TEXT ON THE MAP!
                if (typeof spawnFloatingText === 'function') spawnFloatingText(playerX, playerY, `+${amount} CREDITS`, getThemeColor('--gold-text', '#FFD700'));
            }
        },
        {
            text: "You scan an ancient navigation buoy.",
            effect: () => {
                const baseAmount = 15;
                const amount = Math.max(1, Math.floor(baseAmount * salvageMultiplier));
                if (typeof playerXP !== 'undefined') playerXP += amount;
                logMessage(`<span style="color:#00FF00">Lucky Find:</span> Downloaded nav data. +${amount} XP.`);
                if (typeof checkLevelUp === 'function') checkLevelUp();
                
                // 💸 FLOATING TEXT ON THE MAP!
                if (typeof spawnFloatingText === 'function') spawnFloatingText(playerX, playerY, `+${amount} XP`, "#00FF00");
            }
        }
    ];

    const event = events[Math.floor(Math.random() * events.length)];
    logMessage(event.text);
    event.effect();
    
    if (typeof renderUIStats === 'function') renderUIStats();
}

function interceptTradeConvoy() {
    closeGenericModal();
    
    // Set up a temporary NPC that Perfectly matches trade.js expectations!
    window.activeTradeNPC = {
        name: "Nomad Convoy",
        faction: "INDEPENDENT",
        type: "location", // Tricks the trade engine into working
        sells: [
            { id: "REFINED_ALLOY", priceMod: 0.8, stock: 15 + Math.floor(Math.random() * 20) }, // Cheaper alloys!
            { id: "TECH_PARTS", priceMod: 1.1, stock: 10 + Math.floor(Math.random() * 10) },
            { id: "RARE_METALS", priceMod: 0.9, stock: 2 + Math.floor(Math.random() * 5) }
        ],
        buys: [
            { id: "FOOD_SUPPLIES", priceMod: 1.5, stock: 50 }, // They pay top dollar for food!
            { id: "MEDICAL_SUPPLIES", priceMod: 1.3, stock: 25 },
            { id: "MINERALS", priceMod: 1.1, stock: 100 }
        ]
    };
    
    logMessage("<span style='color:var(--success)'>[ COMM-LINK ]</span> \"Welcome aboard, traveler. Make it quick, we're on a tight schedule.\"");
    
    // Open trade menu (this uses the global we just set)
    if (typeof openTradeModal === 'function') openTradeModal('BUY');
}

function surveyForColony(planetName, biomeKey, x, y) {
    if ((playerCargo["COLONY_CHARTER"] || 0) < 1) {
        showToast("Requires Colony Charter", "error"); return;
    }
    showConfirmationModal(`Establish a permanent Concord settlement on ${planetName}? This will consume your Colony Charter.`, () => {
        establishColony(selectedPlanetIndex); 
    });
}

function investigateStrangeSignal() {
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    
    detailEl.innerHTML = `
        <div style="text-align:center; padding: 40px 20px;">
            <div style="font-size:60px; margin-bottom:15px; filter: drop-shadow(0 0 15px #9933FF);">🛰️</div>
            <h3 style="color:#9933FF; margin-bottom:15px; letter-spacing: 1px;">DERELICT PROBE</h3>
            <p style="color:var(--text-color); font-size:14px; line-height:1.6; background: rgba(0,0,0,0.3); padding: 15px; border-left: 2px solid #9933FF; text-align: left;">
                You track the signal to an ancient, heavily modified Concord probe drifting in the void. It's completely inert, but its data core is still pulsing with the strange repeating sequence.
            </p>
        </div>
    `;
    
    actionsEl.innerHTML = `
        <button class="action-button" style="border-color:var(--success); color:var(--success);" onclick="resolveStrangeSignal('DOWNLOAD')">DOWNLOAD DATA (Safe)</button>
        <button class="action-button danger-btn" onclick="resolveStrangeSignal('SALVAGE')">CRACK CORE FOR PARTS (Risky)</button>
    `;
}

function resolveStrangeSignal(choice) {
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    
    let resultHtml = "";
    
    if (choice === 'DOWNLOAD') {
        const xp = 100 + Math.floor(Math.random() * 50);
        if (typeof playerXP !== 'undefined') playerXP += xp;
        
        // 👇 BUG FIX: Check cargo
        if (currentCargoLoad + 1 <= PLAYER_CARGO_CAPACITY) {
            playerCargo['ENCRYPTED_DATA'] = (playerCargo['ENCRYPTED_DATA'] || 0) + 1;
            resultHtml = `<span style="color:var(--success); font-weight:bold;">DATA ACQUIRED.</span><br>You downloaded the sequence. Added <span style="color:var(--accent-color)">1x Encrypted Data</span> to cargo. (+${xp} XP)`;
        } else {
            resultHtml = `<span style="color:var(--success); font-weight:bold;">DATA ACQUIRED.</span><br>Cargo hold full! Data discarded. (+${xp} XP)`;
        }
        
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
        if (typeof soundManager !== 'undefined') soundManager.playScan();
    } else if (choice === 'SALVAGE') {
        if (Math.random() < 0.6) {
            // 👇 BUG FIX: Check cargo space for Tech Parts and AI Core
            let spaceLeft = PLAYER_CARGO_CAPACITY - currentCargoLoad;
            let techAmt = Math.min(spaceLeft, 5 + Math.floor(Math.random() * 5));
            let gotCore = false;

            if (techAmt > 0) {
                playerCargo['TECH_PARTS'] = (playerCargo['TECH_PARTS'] || 0) + techAmt;
                spaceLeft -= techAmt;
            }
            if (spaceLeft >= 1) {
                playerCargo['AI_CORE'] = (playerCargo['AI_CORE'] || 0) + 1; 
                gotCore = true;
            }

            if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
            
            resultHtml = `<span style="color:var(--gold-text); font-weight:bold;">CRITICAL SALVAGE!</span><br>You crack the casing and find ${gotCore ? `an intact <span style="color:var(--warning)">AI Core</span> and ` : ''}${techAmt}x Tech Parts!`;
            if (typeof soundManager !== 'undefined') soundManager.playGain();
        } else {
            const dmg = 25;
            // Let GameBus handle the hull subtraction and effects!
            resultHtml = `<span style="color:var(--danger); font-weight:bold;">SECURITY TRIGGERED.</span><br>The probe's anti-tamper protocol engages! It detonates, showering your hull in shrapnel. Took <span style="color:var(--danger)">${dmg} damage</span>.`;
            
            if (typeof GameBus !== 'undefined') {
                GameBus.emit('HULL_DAMAGED', { amount: dmg, reason: "Derelict Probe Detonation" });
            } else {
                playerHull -= dmg;
            }

            // If the blast killed us, abort immediately so the modal doesn't overwrite the death screen
            if (playerHull <= 0) {
                closeGenericModal();
                return;
            }
        }
    }
    
    // Remove the old `if (playerHull <= 0) { triggerGameOver(...) }` block entirely!
    
    detailEl.innerHTML = `
        <div style="text-align:center; padding: 40px 20px;">
            <h3 style="color:var(--text-color); margin-bottom:20px;">SIGNAL RESOLVED</h3>
            <p style="font-size:14px; line-height:1.6;">${resultHtml}</p>
        </div>
    `;
    
    actionsEl.innerHTML = `<button class="action-button" onclick="closeGenericModal(); handleInteraction();">RETURN TO NORMAL FLIGHT</button>`;
    
    if (typeof renderUIStats === 'function') renderUIStats();
    if (typeof checkLevelUp === 'function') checkLevelUp();
    if (typeof autoSaveGame === 'function') autoSaveGame();
}

// Add these to the bottom of exploration.js to prevent crashes on unimplemented features:

function startSurfaceExpedition() {
    logMessage("<span style='color:var(--warning)'>Surface expeditions are currently disabled due to atmospheric storms. (Coming in v1.1)</span>");
    showToast("EXPEDITIONS DISABLED", "warning");
}

function hackMachineWorld() {
    logMessage("<span style='color:var(--danger)'>Core network access denied. Ice-wall encryption too dense. (Coming in v1.1)</span>");
    showToast("ACCESS DENIED", "error");
}
