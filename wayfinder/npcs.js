const NPC_SHIP_TYPES = [
    { 
        id: "CIVILIAN_HAULER", 
        name: "Civilian Hauler", 
        char: "=",
        color: "#AAAAAA", 
        desc: "A sluggish, heavily laden cargo vessel.",
        image: "assets/civ_hauler.png",
        hails: [
            "Just keeping my head down and my engines hot.",
            "If you're looking for work, Starbase Alpha is hiring.",
            "Subspace chatter says the Kepler Nebula is acting up again."
        ],
        combatProfile: "BRUISER" 
    },
    { 
        id: "INDEPENDENT_MINER", 
        name: "Independent Miner", 
        char: "m",
        color: "#C27E0E", 
        desc: "A rugged rock-hopper covered in plasma burns.",
        image: "assets/independent_miner.png",
        hails: [
            "Good hunting out there, spacer.",
            "These asteroids are stripped bare. Moving to the next sector.",
            "My sensors are picking up weird echoes today..."
        ],
        combatProfile: "RAIDER" 
    },
    { 
        id: "CONCORD_PATROL", 
        name: "Concord Patrol", 
        char: "V",
        color: "#00E0E0", 
        desc: "A heavily armed peacekeeper. Don't cause trouble.",
        image: "assets/concord_patrol.png",
        hails: [
            "Concord Security. Maintain your current vector and stay out of trouble.",
            "We are tracking known pirate activity in this sector. Be advised.",
            "Scan complete. Your registry is clean. Move along."
        ],
        combatProfile: "CONCORD_PATROL" 
    }
];

// Spawns 1-2 neutral ships dynamically just outside the player's viewport
function spawnAmbientNPCs() {
    // Cap the traffic using standard array filtering
    const currentNPCs = EntityManager.entities.filter(e => e.isNPC).length;
    if (currentNPCs >= 4) return; 

    const numNPCs = Math.floor(Math.random() * 2) + 1;

    for (let i = 0; i < numNPCs; i++) {
        if (typeof NPC_SHIP_TYPES === 'undefined') return;
        const type = NPC_SHIP_TYPES[Math.floor(Math.random() * NPC_SHIP_TYPES.length)];
        
        const spawnDist = Math.floor(VIEWPORT_WIDTH_TILES / 2) + 2;
        const angle = Math.random() * Math.PI * 2;
        
        EntityManager.add({
            x: Math.floor(playerX + Math.cos(angle) * spawnDist),
            y: Math.floor(playerY + Math.sin(angle) * spawnDist),
            isNPC: true,
            hasSensorCone: true,
            ...type
        });
    }
}

// ==========================================
// --- NPC INTERACTION & COMMS ---
// ==========================================

function interactWithNPC(npc) { 
    openGenericModal("PROXIMITY ALERT");
    const modalContent = document.getElementById('genericModalContent');

    // Override the default two-column flex layout and enable scrolling.
    modalContent.style.cssText = "display: block; overflow-y: auto;";

    // Dynamically choose between the image portrait or the ASCII character
    let imageHtml = '';
    if (npc.image) {
        imageHtml = `
            <img src="${npc.image}" alt="${npc.name}" 
                 style="width: 120px; height: 120px; border-radius: 50%; border: 2px solid ${npc.color}; 
                        object-fit: cover; object-position: top; margin-bottom: 15px; background: #000; 
                        box-shadow: 0 0 15px ${npc.color};">
        `;
    } else {
        imageHtml = `
            <div style="font-size:60px; margin-bottom:15px; color:${npc.color}; text-shadow: 0 0 15px ${npc.color};">${npc.char}</div>
        `;
    }

    const transponderId = `${npc.name.substring(0,3).toUpperCase()}-${Math.floor(Math.random()*9000)+1000}`;
    const shipClass = npc.shipClass || (npc.faction === 'CONCORD' ? 'Patrol Cruiser' : npc.faction === 'KTHARR' ? 'War Barge' : 'Modified Freighter');
    const threatLvl = npc.level || Math.floor(Math.random() * 5) + 1;
    
    let statusText = "ON PATROL";
    let statusColor = "var(--success)";
    if (npc.state === 'DOCKED') {
        statusText = "DOCKED (ENGINES COLD)";
        statusColor = "var(--item-desc-color)";
    } else if (npc.state === 'DOCKING') {
        statusText = "APPROACHING STATION";
        statusColor = "var(--accent-color)";
    } else if (npc.vx !== 0 || npc.vy !== 0) {
        statusText = "IN TRANSIT";
    }

    const commsText = (npc.dialogue && npc.dialogue.length > 0) 
        ? npc.dialogue[0] 
        : "We are transmitting our transponder codes. Please maintain safe distance.";

    // --- NEW UI: A 2x2 Button Grid ---
    modalContent.innerHTML = `
        <div style="display: flex; flex-direction: column; align-items: center; text-align: center; padding: 10px 20px;">
            
            ${imageHtml}
            
            <h3 style="color:${npc.color}; margin: 0 0 5px 0; font-size: 22px; text-transform: uppercase; letter-spacing: 1px;">${npc.name}</h3>
            <div style="color:var(--item-desc-color); font-size:11px; margin-bottom:15px; letter-spacing: 2px;">
                FACTION ALLIANCE: ${npc.faction || 'INDEPENDENT'}
            </div>

            <div style="width: 100%; text-align:left; background: var(--bg-color); border: 1px solid var(--border-color); padding: 12px; border-radius: 4px; margin-bottom: 15px; box-sizing: border-box;">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                    <div>
                        <span style="font-size:9px; color:var(--accent-color); display:block; margin-bottom:1px;">TRANSPONDER ID</span>
                        <div style="font-size:12px; font-weight:bold; color:var(--text-color);">${transponderId}</div>
                    </div>
                    <div>
                        <span style="font-size:9px; color:var(--accent-color); display:block; margin-bottom:1px;">VESSEL CLASS</span>
                        <div style="font-size:12px; font-weight:bold; color:var(--text-color);">${shipClass}</div>
                    </div>
                    <div>
                        <span style="font-size:9px; color:var(--accent-color); display:block; margin-bottom:1px;">THREAT ASSESSMENT</span>
                        <div style="font-size:12px; font-weight:bold; color:${threatLvl > 3 ? 'var(--danger)' : 'var(--warning)'};">LEVEL ${threatLvl}</div>
                    </div>
                    <div>
                        <span style="font-size:9px; color:var(--accent-color); display:block; margin-bottom:1px;">CURRENT VECTOR</span>
                        <div style="font-size:12px; font-weight:bold; color:${statusColor};">${statusText}</div>
                    </div>
                </div>
            </div>
            
            <p style="color:var(--item-desc-color); font-size:12px; line-height: 1.5; margin: 0 0 15px 0;">${npc.desc || "A standard vessel making its way through the sector."}</p>
            
            <div style="width: 100%; padding:15px; background:rgba(0,0,0,0.5); border:1px dashed ${npc.color}; border-radius:4px; font-style:italic; box-sizing: border-box;">
                "${commsText}"
            </div>

            <div id="tacticalScanResults" style="width: 100%; margin-top: 15px;"></div>

            <div class="trade-btn-group" style="margin-top: 20px; width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                <button class="action-button" onclick="closeGenericModal()">
                    MAINTAIN COURSE
                </button>
                <button class="action-button" onclick="initiateShipToShipTrade('${npc.id}')" style="border-color:var(--gold-text); color:var(--gold-text);">
                    REQUEST TRADE
                </button>
                
                ${npc.faction === 'CONCORD' ? `
                <button class="action-button danger-btn" onclick="dumpAllContraband()">
                    DUMP CONTRABAND
                </button>
                ` : `
                <button class="action-button" onclick="scanNPCCargo('${npc.id}')" style="border-color:var(--accent-color); color:var(--accent-color);">
                    TACTICAL SCAN
                </button>
                `}
                
                <button class="action-button danger-btn" onclick="commitPiracy('${npc.id}')">
                    POWER WEAPONS
                </button>
            </div>
        </div>
    `;
}

function dumpAllContraband() {
    let dumped = false;
    for (const itemID in playerCargo) {
        if (COMMODITIES[itemID] && COMMODITIES[itemID].illegal && playerCargo[itemID] > 0) {
            delete playerCargo[itemID];
            dumped = true;
        }
    }
    if (dumped) {
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
        if (typeof soundManager !== 'undefined') soundManager.playHullHit(); // Airlock thud
        showToast("CONTRABAND JETTISONED", "warning");
        logMessage("<span style='color:var(--warning)'>You flush all illegal cargo out the airlock before the patrol can scan you.</span>");
        
        // If a smuggling mission was active, it is now failed!
        if (typeof playerActiveMission !== 'undefined' && playerActiveMission && playerActiveMission.id && playerActiveMission.id.startsWith("SMUGGLE_")) {
            logMessage("<span style='color:var(--danger); font-weight:bold;'>[ CONTRACT FAILED ] You jettisoned the Tracked Contraband. The Cartel will not be pleased.</span>");
            playerActiveMission = null;
            if (typeof renderMissionTracker === 'function') renderMissionTracker();
        }

        closeGenericModal();
        renderUIStats();
    } else {
        showToast("NO CONTRABAND TO DUMP", "info");
    }
}

// --- SENSOR LOGIC ---

function scanNPCCargo(npcId) {
    const npc = EntityManager.entities.find(e => e.id === npcId);
    if (!npc) return;
    
    // 1. Check if the player has the required gear/perk to pierce civilian shields
    const hasPerk = typeof playerPerks !== 'undefined' && playerPerks.has && playerPerks.has('LONG_RANGE_SENSORS');
    const hasScanner = playerShip && playerShip.components && playerShip.components.scanner === 'SCANNER_NEXSTAR_4SE';
    
    if (!hasPerk && !hasScanner) {
        logMessage("<span style='color:var(--danger)'>[ SENSORS ] Tactical scan failed. Advanced Telemetry Array required to pierce hull plating.</span>");
        if (typeof showToast === 'function') showToast("SENSORS INSUFFICIENT", "error");
        if (typeof soundManager !== 'undefined') soundManager.playError();
        return;
    }

    const resultsContainer = document.getElementById('tacticalScanResults');
    
    if (typeof soundManager !== 'undefined') soundManager.playScan();
    logMessage(`<span style='color:var(--accent-color)'>[ SENSORS ] Penetrating hull plating of ${npc.name}...</span>`);

    // 2. Generate the manifest based on the ship type
    let cargoList = "";
    const lowerName = (npc.name || "").toLowerCase();
    
    if (lowerName.includes("miner")) {
        cargoList = `<li>MINERALS (High Yield)</li><li>RARE METALS (Trace Amounts)</li>`;
    } else if (npc.faction === 'ECLIPSE' || lowerName.includes("smuggler")) {
        cargoList = `<li style="color:var(--danger); font-weight:bold;">PROHIBITED STIMS (Contraband)</li><li style="color:var(--danger); font-weight:bold;">FORBIDDEN TEXTS (Contraband)</li><li>MEDICAL SUPPLIES</li>`;
    } else if (npc.faction === 'KTHARR') {
        cargoList = `<li>K'THARR SPICES</li><li>LIVING HULL TISSUE</li>`;
    } else if (npc.faction === 'CONCORD') {
        cargoList = `<li>WEAPONRY (Restricted)</li><li>FUEL CELLS (Standard)</li>`;
    } else {
        cargoList = `<li>FOOD SUPPLIES (Bulk)</li><li>FUEL CELLS (Standard)</li><li>TECH PARTS (Commercial)</li>`;
    }

    // 3. Inject the beautiful scan readout directly into the modal
    resultsContainer.innerHTML = `
        <div style="background:rgba(0, 224, 224, 0.1); border: 1px solid var(--accent-color); padding: 15px; border-radius: 4px; text-align: left; animation: fadeIn 0.5s;">
            <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--accent-color); padding-bottom:6px; margin-bottom:10px;">
                <div style="color:var(--accent-color); font-size:11px; letter-spacing:2px; font-weight:bold;">TACTICAL TELEMETRY</div>
                <div style="font-size:18px;">📡</div>
            </div>
            
            <div style="display:flex; justify-content:space-between; margin-bottom: 10px; font-size:12px;">
                <div style="color:var(--item-desc-color);">Shield Harmonics: <span style="color:var(--warning);">Stable</span></div>
                <div style="color:var(--item-desc-color);">Armor Plating: <span style="color:var(--success);">100%</span></div>
            </div>

            <div style="color:var(--text-color); font-size:11px; letter-spacing:1px; margin-bottom:5px;">DETECTED MANIFEST:</div>
            <ul style="color:var(--item-name-color); font-size:13px; margin:0; padding-left:20px; line-height:1.6;">
                ${cargoList}
            </ul>
        </div>
    `;

    // 4. Earned Knowledge: Unlock Codex Entries based on the successful scan!
    if (typeof unlockLoreEntry === 'function') {
        // Unlock Faction Lore
        if (npc.faction === 'CONCORD') unlockLoreEntry('FACTION_CONCORD');
        if (npc.faction === 'ECLIPSE') unlockLoreEntry('FACTION_ECLIPSE');
        if (npc.faction === 'KTHARR') unlockLoreEntry('FACTION_KTHARR');
        
        // Unlock Ship Chassis Lore
        const shipClassUpper = (npc.shipClass || "").toUpperCase();
        if (shipClassUpper.includes("FREIGHTER") || shipClassUpper.includes("HAULER")) unlockLoreEntry('LORE_SHIP_LIGHT_FREIGHTER');
        if (shipClassUpper.includes("COURIER")) unlockLoreEntry('LORE_SHIP_COURIER');
        if (shipClassUpper.includes("INTERCEPTOR") || shipClassUpper.includes("STRIKER")) unlockLoreEntry('LORE_SHIP_INTERCEPTOR');
        if (shipClassUpper.includes("SCOUT")) unlockLoreEntry('LORE_SHIP_SCOUT');
        if (shipClassUpper.includes("DREADNOUGHT") || shipClassUpper.includes("BARGE")) unlockLoreEntry('LORE_SHIP_DREADNOUGHT');
    }
}

// ==========================================
// --- NPC INTERACTION ACTIONS ---
// ==========================================

function commitPiracy(npcId) {
    const npc = EntityManager.entities.find(e => e.id === npcId);
    if (!npc) return;
    
    // Remove them from the peaceful ECS array
    EntityManager.remove(npcId);
    
    // 2. Convert them into a hostile enemy entity
    if (typeof activeEnemies === 'undefined') window.activeEnemies = [];
    
    const enemyEntity = {
        x: npc.x,
        y: npc.y,
        id: "PIRATED_" + Date.now(),
        name: npc.name,
        char: npc.char,
        color: '#FF5555', // Turn them red!
        shipClassKey: npc.combatProfile || "BRUISER",
        faction: npc.faction || 'INDEPENDENT',
        isHostile: true
    };
    
    activeEnemies.push(enemyEntity);
    
    // 3. Apply the legal consequences!
    playerNotoriety += 5;
    if (typeof updateNotorietyTitle === 'function') updateNotorietyTitle();
    
    logMessage(`<span style='color:var(--danger)'>[ HOSTILE ACTION ] Weapons locked on ${npc.name}. Concord bounties updated.</span>`);
    if (typeof soundManager !== 'undefined') soundManager.playWarning();
    
    closeGenericModal();
    
    // 4. Instantly start combat with this specific ship
    if (typeof startCombat === 'function') startCombat(enemyEntity);
}

function initiateShipToShipTrade(npcId) {
    const npc = EntityManager.entities.find(e => e.id === npcId);
    if (!npc) return;
    // We will build this in trade.js!
    if (typeof openShipTrade === 'function') {
        openShipTrade(npc);
    } else {
        logMessage(`"Sorry Commander, our manifest is locked. No trading today."`);
        closeGenericModal();
    }
}
