// ==========================================
// --- SUBSPACE ROUTING (WORMHOLES) ---
// ==========================================

function traverseWormhole() {
    const tile = chunkManager.getTile(playerX, playerY);
    if (getTileChar(tile) !== WORMHOLE_CHAR_VAL && getTileChar(tile) !== 'Ω') {
        logMessage("No stable wormhole detected at these coordinates.");
        return;
    }

    // 1. Register this wormhole as discovered!
    // We save it to worldStateDeltas so it permanently persists in the player's save file!
    updateWorldState(playerX, playerY, { 
        isDiscoveredWormhole: true, 
        customName: `Fracture Node [${Math.abs(playerX % 100)}-${Math.abs(playerY % 100)}]` 
    });

    // 2. Gather all known wormholes from the save state
    const knownWormholes = [];
    for (const key in worldStateDeltas) {
        if (worldStateDeltas[key].isDiscoveredWormhole) {
            // Keys are formatted as "X,Y"
            const coords = key.split('_')[0].split(',');
            const x = parseInt(coords[0], 10);
            const y = parseInt(coords[1], 10);
            
            if (!isNaN(x) && !isNaN(y)) {
                knownWormholes.push({
                    x: x, 
                    y: y, 
                    name: worldStateDeltas[key].customName || `Anomaly [${x}, ${y}]`,
                    isStargate: worldStateDeltas[key].isStargate 
                });
            }
        }
    }

    // 3. Open the UI Modal
    openGenericModal("SUBSPACE ROUTING SYSTEM");
    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');

    listEl.innerHTML = `<div class="trade-list-header" style="color:var(--accent-color); font-size:10px; letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid #333;">STABLE FRACTURES</div>`;

    if (knownWormholes.length <= 1) {
        listEl.innerHTML += `<div style="padding:15px; color:var(--item-desc-color); font-size:12px; line-height:1.5;">No other stable subspace fractures have been mapped yet. Explore the galaxy to establish a network.</div>`;
    }

    knownWormholes.forEach(wh => {
        const isCurrent = (wh.x === playerX && wh.y === playerY);
        const dist = Math.floor(Math.sqrt(Math.pow(wh.x - playerX, 2) + Math.pow(wh.y - playerY, 2)));
        
        const row = document.createElement('div');
        row.className = 'trade-item-row';
        row.style.cursor = isCurrent ? 'default' : 'pointer';
        row.style.opacity = isCurrent ? '0.5' : '1';
        
        row.innerHTML = `
            <div style="display:flex; flex-direction:column; gap: 4px;">
                <span style="color:${isCurrent ? '#888' : '#FFB800'}; font-weight:bold; font-size:12px;">${wh.name}</span>
                <span style="color:var(--item-desc-color); font-size:10px;">${isCurrent ? 'CURRENT LOCATION' : `Distance: ${dist}ly`}</span>
            </div>
        `;
        
        if (!isCurrent) {
            row.onclick = () => showWormholeDetails(wh, dist);
        }
        listEl.appendChild(row);
    });

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 40px 20px;">
            <div style="font-size:60px; margin-bottom:15px; filter: drop-shadow(0 0 15px #FFB800); opacity:0.8;">🌀</div>
            <h3 style="color:#FFB800; margin-bottom:10px;">WORMHOLE NETWORK</h3>
            <p style="color:var(--item-desc-color); font-size:13px; line-height:1.5;">
                Select a mapped subspace fracture to initiate a high-velocity transit. 
                Warning: Subspace traversal is highly unstable. Hull damage may occur based on distance.
            </p>
        </div>
    `;

    const isNaturalWormhole = getTileChar(tile) === WORMHOLE_CHAR_VAL;
    const wildFuelCost = typeof WORMHOLE_TRAVEL_FUEL_COST !== 'undefined' ? WORMHOLE_TRAVEL_FUEL_COST : 20;
    const canWildJump = playerFuel >= wildFuelCost;
    const wildJumpBtn = isNaturalWormhole
        ? `<button class="action-button" ${!canWildJump ? 'disabled' : ''} style="border-color:#9933FF; color:#DDA0DD;" onclick="closeGenericModal(); if(typeof traverseRandomWormhole === 'function') traverseRandomWormhole();">
               🌀 WILD JUMP — UNCHARTED EXIT (${wildFuelCost} Fuel)
           </button>`
        : '';

    actionsEl.innerHTML = `
        ${wildJumpBtn}
        <button class="action-button full-width-btn" onclick="closeGenericModal()">ABORT JUMP</button>
    `;
}

function showWormholeDetails(targetWh, distance) {
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');

    // Fuel cost: Flat fee + small distance scaling, highly efficient compared to normal flight
    const fuelCost = Math.floor(15 + (distance * 0.05)); 
    const canAfford = playerFuel >= fuelCost;
    
    // Stargates have 0% risk!
    const damageRisk = targetWh.isStargate ? 0 : Math.min(75, Math.floor(5 + (distance * 0.02))); 

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 20px;">
            <div style="font-size:10px; color:#FFB800; letter-spacing:2px; margin-bottom:5px;">TARGET LOCK ESTABLISHED</div>
            <h3 style="color:var(--item-name-color); margin:0 0 15px 0; letter-spacing: 1px;">${targetWh.name}</h3>
            
            <div style="position:relative; display:inline-block; margin-bottom: 20px;">
                <div style="font-size:60px; filter: drop-shadow(0 0 20px #FFB800);">🌌</div>
            </div>

            <div class="trade-math-area" style="text-align:left; background:rgba(0,0,0,0.5);">
                <div class="trade-stat-row">
                    <span>Coordinates:</span> 
                    <span style="color:var(--accent-color); font-weight:bold;">[${targetWh.x}, ${-targetWh.y}]</span>
                </div>
                <div class="trade-stat-row">
                    <span>Fuel Requirement:</span> 
                    <span style="color:${canAfford ? 'var(--success)' : 'var(--danger)'}; font-weight:bold;">${fuelCost} Units</span>
                </div>
                <div class="trade-stat-row" style="margin-top: 10px; border-top: 1px dashed #333; padding-top: 10px;">
                    <span>Structural Risk:</span> 
                    <span style="color:var(--warning); font-weight:bold;">${damageRisk}% Chance of Damage</span>
                </div>
            </div>
        </div>
    `;

    if (canAfford) {
        actionsEl.innerHTML = `
            <button class="action-button" style="border-color:#FFB800; color:#FFB800; box-shadow: 0 0 15px rgba(255, 184, 0, 0.3);" onclick="executeWormholeJump(${targetWh.x}, ${targetWh.y}, ${fuelCost}, ${damageRisk})">
                INITIATE JUMP
            </button>
            <button class="action-button" onclick="traverseWormhole()">CANCEL</button>
        `;
    } else {
        actionsEl.innerHTML = `
            <button class="action-button danger-btn" disabled>INSUFFICIENT FUEL</button>
            <button class="action-button" onclick="traverseWormhole()">BACK</button>
        `;
    }
}

function executeWormholeJump(targetX, targetY, fuelCost, damageRisk) {
    playerFuel = Math.max(0, playerFuel - fuelCost);

    // 1. Close the wormhole modal BEFORE damage/tick so any Death/Combat/Encounter UI stays intact
    closeGenericModal();

    // 2. Resolve structural damage before moving
    let damageLog = "";
    if (Math.random() * 100 < damageRisk) {
        const dmg = Math.floor(Math.random() * 25) + 10; // 10 to 35 damage
        damageLog = `<br><span style="color:var(--danger)">Subspace turbulence caused ${dmg} hull damage!</span>`;
        if (typeof GameBus !== 'undefined') GameBus.emit('HULL_DAMAGED', { amount: dmg, reason: "Wormhole Collapse" });
        else playerHull -= dmg;

        // Abort immediately if the hull collapsed during transit
        if (playerHull <= 0) return;
    } else {
        damageLog = `<br><span style="color:var(--success)">Transit completed with zero structural anomalies.</span>`;
    }

    // Trigger Visual Warp Effect
    const canvas = document.getElementById('gameCanvas');
    if (canvas) {
        canvas.classList.remove('warp-effect');
        void canvas.offsetWidth;
        canvas.classList.add('warp-effect');
    }

    // 3. Move Player & purge stale local traffic from departure sector
    playerX = targetX;
    playerY = targetY;

    currentStationRecruits = null;
    currentStationBounties = [];
    if (typeof activeNPCs !== 'undefined') activeNPCs = [];
    if (typeof EntityManager !== 'undefined') EntityManager.clear();

    // 4. Force map chunk cache clear so destination renders instantly
    chunkManager.loadedChunks = {};
    chunkManager.lastChunkKey = null;
    chunkManager.lastChunkRef = null;
    updateSectorState();

    if (typeof soundManager !== 'undefined') soundManager.playWarp();
    if (typeof showToast === 'function') showToast("SUBSPACE JUMP COMPLETE", "warning");
    logMessage(`<span style="color:#FFB800">[ SUBSPACE TRANSIT ] Arrived at destination coordinates.</span>${damageLog}`);

    // 5. Progress Time — abort map takeover if tick triggered Death, Combat, or an Encounter
    const interrupted = typeof processGameTick === 'function' ? processGameTick(0.5, true) : false;
    if (playerHull <= 0 || interrupted) {
        if (typeof renderUIStats === 'function') renderUIStats();
        return;
    }

    if (typeof changeGameState === 'function') changeGameState(GAME_STATES.GALACTIC_MAP);
    if (typeof render === 'function') render();
    if (typeof renderUIStats === 'function') renderUIStats();
    if (typeof autoSaveGame === 'function') autoSaveGame();
}

// ==========================================
// --- PLAYER OUTPOST MANAGEMENT UI ---
// ==========================================

function openPlayerOutpost(location) {
    openGenericModal(`OUTPOST: ${location.name.toUpperCase()}`);
    
    const detailEl = document.getElementById('genericDetailContent');
    const listEl = document.getElementById('genericModalList');
    const actionsEl = document.getElementById('genericModalActions');

    // Default to Tier 1 if not set
    const tier = location.outpostTier || 1;
    let tierName = "CLASS-1 WAYSTATION";
    if (tier === 2) tierName = "CLASS-2 TRADE HUB";
    if (tier === 3) tierName = "CLASS-3 FORTRESS";

    let featuresHtml = `
        <span style="color:var(--success);">[ ONLINE ] Automated Toll Collection</span><br>
        <span style="color:var(--success);">[ ONLINE ] Shield Emitter Grid</span><br>
    `;
    if (tier >= 2) featuresHtml += `<span style="color:var(--success);">[ ONLINE ] Trading Marketplace</span><br>`;
    else featuresHtml += `<span style="color:#666;">[ OFFLINE ] Trading Marketplace (Requires Tier 2)</span><br>`;
    
    if (tier >= 3) featuresHtml += `<span style="color:var(--danger); font-weight:bold;">[ ONLINE ] Automated Defense Turrets</span><br>`;
    else featuresHtml += `<span style="color:#666;">[ OFFLINE ] Defense Turrets (Requires Tier 3)</span><br>`;

    listEl.innerHTML = `
        <div style="padding:15px;">
            <h4 style="color:var(--accent-color); margin-top:0; letter-spacing:1px;">FACILITIES</h4>
            <p style="font-size:12px; color:var(--item-desc-color); line-height:1.5;">This is a ${tierName}. Upgrade your outpost to expand its operational capabilities and increase passive income.</p>
            <div style="margin-top:15px; font-size:11px; line-height: 1.8; background:rgba(0,0,0,0.3); border: 1px solid #333; padding: 15px; border-radius: 4px;">
                ${featuresHtml}
            </div>
        </div>
    `;

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 20px;">
            <div style="font-size:50px; margin-bottom:10px; color:var(--accent-color); filter: drop-shadow(0 0 10px rgba(0,224,224,0.3));">🛰️</div>
            <h3 style="color:var(--accent-color); margin:0 0 5px 0;">${location.name.toUpperCase()}</h3>
            
            <div style="display:inline-block; border:1px solid var(--accent-color); padding:4px 8px; border-radius:2px; font-size:10px; color:var(--accent-color); letter-spacing:2px; margin-bottom: 20px;">
                ${tierName}
            </div>

            <div style="background: rgba(0,0,0,0.4); border: 1px solid var(--border-color); padding: 15px; border-radius: 4px; text-align: left;">
                <div style="color:var(--gold-text); font-size:10px; font-weight:bold; letter-spacing:1px; border-bottom: 1px dashed #333; padding-bottom: 5px; margin-bottom: 10px;">FINANCIAL LEDGER</div>
                
                <div style="display:flex; justify-content:space-between; color:var(--text-color); font-size:14px; margin-bottom:10px;">
                    <span>Collected Tolls:</span> 
                    <span style="color:var(--gold-text); font-weight:bold;">${formatNumber(location.treasury || 0)}c</span>
                </div>
                <p style="font-size:11px; color:var(--item-desc-color); margin:0; font-style:italic;">Automated beacons charge a small fee to independent haulers passing through this sector.</p>
            </div>
        </div>
    `;

    // --- ACTIONS MENU ---
    let btnHtml = ``;
    
    // 👇 BUG FIX: Provide bulletproof fallback coordinates if missing from older saves
    const ox = location.x ?? (typeof playerX !== 'undefined' ? playerX : 0);
    const oy = location.y ?? (typeof playerY !== 'undefined' ? playerY : 0);

    if (location.treasury > 0) {
        btnHtml += `<button class="action-button" onclick="collectOutpostTolls(${ox}, ${oy})" style="border-color:var(--gold-text); color:var(--gold-text); box-shadow: 0 0 15px rgba(255,215,0,0.2);">COLLECT TOLLS (${formatNumber(location.treasury)}c)</button>`;
    }

    if (tier >= 2) {
        btnHtml += `<button class="action-button" onclick="openTradeModal('buy')" style="border-color:var(--accent-color); color:var(--accent-color);">ACCESS MARKETPLACE</button>`;
    }

    // Upgrade Logic
    if (tier === 1) {
        const hasAlloy = (playerCargo['REFINED_ALLOY'] || 0) >= 10;
        const hasTech = (playerCargo['TECH_PARTS'] || 0) >= 15;
        const canUpgrade = hasAlloy && hasTech;
        
        btnHtml += `<button class="action-button" ${!canUpgrade ? 'disabled' : ''} style="${canUpgrade ? 'border-color:var(--success); color:var(--success);' : ''}" onclick="executeOutpostUpgrade(${ox}, ${oy}, 2)">
            UPGRADE TO TIER 2 (10 Refined Alloy, 15 Tech Parts)
        </button>`;
    } else if (tier === 2) {
        const hasLens = (playerCargo['QUANTUM_LENS'] || 0) >= 2;
        const hasAlloy = (playerCargo['REFINED_ALLOY'] || 0) >= 20;
        const canUpgrade = hasLens && hasAlloy;
        
        btnHtml += `<button class="action-button" ${!canUpgrade ? 'disabled' : ''} style="${canUpgrade ? 'border-color:var(--danger); color:var(--danger); box-shadow: 0 0 10px rgba(255,0,0,0.3);' : ''}" onclick="executeOutpostUpgrade(${ox}, ${oy}, 3)">
            UPGRADE DEFENSES (2 Quantum Lens, 20 Refined Alloy)
        </button>`;
    } else {
        btnHtml += `<button class="action-button" disabled style="opacity:0.5;">STATION AT MAXIMUM CAPACITY</button>`;
    }

    btnHtml += `<button class="action-button" onclick="closeGenericModal(); handleInteraction();" style="margin-top:10px;">UNDOCK</button>`;
    actionsEl.innerHTML = btnHtml;
}

function executeOutpostUpgrade(x, y, newTier) {
    const tile = chunkManager.getTile(x, y);
    if (!tile || !tile.isPlayerOwned) return;

    if (newTier === 2) {
        // Consume items
        playerCargo['REFINED_ALLOY'] -= 10; if (playerCargo['REFINED_ALLOY'] <= 0) delete playerCargo['REFINED_ALLOY'];
        playerCargo['TECH_PARTS'] -= 15; if (playerCargo['TECH_PARTS'] <= 0) delete playerCargo['TECH_PARTS'];
        
        // Upgrade the station! Turn the 'h' into an 'H' and generate a marketplace!
        updateWorldState(x, y, {
            outpostTier: 2,
            char: 'H', 
            sells: [
                { id: "FUEL_CELLS", priceMod: 1.0, stock: 50 }, 
                { id: "MEDICAL_SUPPLIES", priceMod: 1.1, stock: 10 }
            ],
            buys: [
                { id: "MINERALS", priceMod: 0.8, stock: 100 }, 
                { id: "RARE_METALS", priceMod: 1.1, stock: 20 },
                { id: "TECH_PARTS", priceMod: 0.9, stock: 50 }
            ]
        });
        
        logMessage(`<span style="color:var(--success)">[ UPGRADE COMPLETE ] Station expanded to a Class-2 Trade Hub! Marketplace online.</span>`);
    } 
    else if (newTier === 3) {
        // Consume items
        playerCargo['QUANTUM_LENS'] -= 2; if (playerCargo['QUANTUM_LENS'] <= 0) delete playerCargo['QUANTUM_LENS'];
        playerCargo['REFINED_ALLOY'] -= 20; if (playerCargo['REFINED_ALLOY'] <= 0) delete playerCargo['REFINED_ALLOY'];
        
        updateWorldState(x, y, { outpostTier: 3 });
        logMessage(`<span style="color:var(--danger); font-weight:bold;">[ UPGRADE COMPLETE ] Fortress systems online. Automated defense turrets will now fire on hostiles in this sector!</span>`);
    }

    if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
    if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
    if (typeof showToast === 'function') showToast("STATION UPGRADED", "success");
    
    // Refresh UI instantly
    if (typeof renderUIStats === 'function') renderUIStats();
    if (typeof render === 'function') render(); // Force map to update the 'H'
    
    openPlayerOutpost(tile);
    autoSaveGame();
}

function collectOutpostTolls(x, y) {
    const tile = chunkManager.getTile(x, y);
    if (!tile || !tile.treasury || tile.treasury <= 0) return;

    const collected = tile.treasury;
    playerCredits += collected;
    
    // Reset the station's bank and save the map tile!
    tile.treasury = 0;
    updateWorldState(x, y, { treasury: 0 });

    logMessage(`<span style="color:var(--success)">[ OUTPOST ] Transferred ${formatNumber(collected)}c in collected tolls to your ship's ledger.</span>`);
    if (typeof showToast === 'function') showToast(`COLLECTED ${formatNumber(collected)}c`, "success");
    if (typeof soundManager !== 'undefined') soundManager.playBuy();
    
    if (typeof renderUIStats === 'function') renderUIStats();
    
    // Refresh UI instantly
    openPlayerOutpost(tile);
    autoSaveGame();
}

// ==========================================
// --- AUTOMATED MINING DRONES ---
// ==========================================

function deployMiningDrone() {
    if (currentGameState !== GAME_STATES.GALACTIC_MAP) {
        if (typeof showToast === 'function') showToast("MUST BE IN DEEP SPACE", "error");
        return false; 
    }

    // 1. Scan for the nearest asteroid (up to 15 tiles away)
    let targetAsteroid = null;
    let shortestDist = Infinity;

    for (let dy = -15; dy <= 15; dy++) {
        for (let dx = -15; dx <= 15; dx++) {
            const tile = chunkManager.getTile(playerX + dx, playerY + dy);
            if (getTileChar(tile) === ASTEROID_CHAR_VAL && !tile.minedThisVisit && !tile.mined) {
                const dist = Math.abs(dx) + Math.abs(dy);
                if (dist < shortestDist) {
                    shortestDist = dist;
                    targetAsteroid = { x: playerX + dx, y: playerY + dy, tile: tile };
                }
            }
        }
    }

    if (!targetAsteroid) {
        logMessage("<span style='color:var(--warning)'>[ DRONE ERROR ] No viable, un-mined asteroids detected in sensor range.</span>");
        if (typeof showToast === 'function') showToast("NO ASTEROIDS IN RANGE", "error");
        return false; // Don't consume the item!
    }

    // 2. Launch the drone!
    activePlayerDrones.push({
        x: playerX,
        y: playerY,
        targetX: targetAsteroid.x,
        targetY: targetAsteroid.y,
        state: 'OUTBOUND',
        payload: 0,
        targetTile: targetAsteroid.tile,
        waitTimer: 0
    });

    logMessage(`<span style="color:var(--success); font-weight:bold;">[ DRONE LAUNCHED ] Auto-Miner deployed. Intercepting asteroid at [${targetAsteroid.x}, ${-targetAsteroid.y}].</span>`);
    if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
    
    // Close cargo hold to watch it fly!
    closeGenericModal();
    return true; // Consume the item!
}

function updatePlayerDrones() {
    for (let i = activePlayerDrones.length - 1; i >= 0; i--) {
        const drone = activePlayerDrones[i];

        // Failsafe: Did the player warp across the galaxy?
        const distToPlayer = Math.abs(drone.x - playerX) + Math.abs(drone.y - playerY);
        if (distToPlayer > 100) {
            logMessage("<span style='color:var(--danger)'>[ DRONE LOST ] Telemetry severed. Mining drone ran out of fuel trying to catch your ship.</span>");
            activePlayerDrones.splice(i, 1);
            continue;
        }

        // STATE: Flying to Asteroid
        if (drone.state === 'OUTBOUND') {
            if (drone.x < drone.targetX) drone.x++; else if (drone.x > drone.targetX) drone.x--;
            if (drone.y < drone.targetY) drone.y++; else if (drone.y > drone.targetY) drone.y--;

            if (typeof spawnParticles === 'function') spawnParticles(drone.x, drone.y, 'thruster');

            if (drone.x === drone.targetX && drone.y === drone.targetY) {
                drone.state = 'MINING';
                drone.waitTimer = 3; // Takes 3 turns to mine
            }
        } 
        // STATE: Mining the rock
        else if (drone.state === 'MINING') {
            drone.waitTimer--;
            if (typeof spawnParticles === 'function') spawnParticles(drone.x, drone.y, 'mining');

            if (drone.waitTimer <= 0) {
                // Extract Loot
                drone.payload = 15 + Math.floor(Math.random() * 15); // 15 to 30 minerals!
                
                // Deplete the asteroid on the map!
                drone.targetTile.mined = true; //
                drone.targetTile.minedThisVisit = true;
                
                // 👇 BUG FIX: Add mined: true to the persistent delta
                updateWorldState(drone.x, drone.y, { mined: true, minedThisVisit: true, lastInteraction: currentGameDate });
                
                drone.state = 'INBOUND';
            }
        } 
        // STATE: Returning to Player
        else if (drone.state === 'INBOUND') {
            if (drone.x < playerX) drone.x++; else if (drone.x > playerX) drone.x--;
            if (drone.y < playerY) drone.y++; else if (drone.y > playerY) drone.y--;

            if (typeof spawnParticles === 'function') spawnParticles(drone.x, drone.y, 'thruster');

            if (drone.x === playerX && drone.y === playerY) {
                // Drone has returned!
                const spaceLeft = PLAYER_CARGO_CAPACITY - currentCargoLoad;
                const actualYield = Math.min(drone.payload, spaceLeft);

                if (actualYield > 0) {
                    playerCargo['MINERALS'] = (playerCargo['MINERALS'] || 0) + actualYield;
                    logMessage(`<span style="color:var(--success); font-weight:bold;">[ DRONE RECOVERED ] Auto-Miner returned with ${actualYield}x Minerals!</span>`);
                    if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
                    if (typeof soundManager !== 'undefined') soundManager.playGain();
                } else {
                    logMessage("<span style='color:var(--danger)'>[ DRONE RECOVERED ] Cargo hold full! Drone jettisoned its payload before docking.</span>");
                }
                
                activePlayerDrones.splice(i, 1); // Despawn
            }
        }
    }
}
