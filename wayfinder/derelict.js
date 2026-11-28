
// ==========================================
// --- DERELICT VESSEL UI & HELPERS ---
// ==========================================

function openDerelictView() {
    if (typeof openGenericModal === 'function') {
        openGenericModal("DERELICT VESSEL");
    }
    
    const container = document.getElementById('genericModalContent');
    const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
    // BUG FIX: Scanning sets 'studied', but should not lock out physical salvage/breach actions
    const isLooted = tile && tile.looted;

    // --- THE IRONCLAD FLEXBOX LAYOUT ---
    container.style.cssText = "display: flex; flex-direction: column; height: 100%; overflow: hidden;";

    // The eerie cold-green/grey accent color to match your asset!
    const eerieColor = "#669988";

    // Bulletproof Image Tag
    const headerImageHTML = `
        <div style="width: 100%; height: 180px; border-radius: 4px; border: 1px solid ${eerieColor}; margin-bottom: 15px; box-shadow: 0 0 25px rgba(102, 153, 136, 0.2); flex-shrink: 0; overflow: hidden; background: rgba(0,0,0,0.8);">
            <img src="assets/derelict_banner.png" style="width: 100%; height: 100%; object-fit: cover; opacity: 0.8;" onerror="this.onerror=null; this.src='assets/derelict_banner.png';">
        </div>
    `;

    // Procedural Data for Immersion
    const pseudoRandom = Math.abs((playerX * 13) ^ (playerY * 31)); 
    const hullIntegrity = (pseudoRandom % 20) + 5; 
    const registry = "NVC-" + ((pseudoRandom % 9000) + 1000);
    const timeAdrift = (pseudoRandom % 800) + 120; 
    
    const lifeSupportColor = isLooted ? "var(--danger)" : "var(--warning)";
    const lifeSupportText = isLooted ? "OFFLINE (Vented)" : "FAILING (0.2%)";

    const desc = isLooted 
        ? "This vessel has been completely stripped of useful salvage. Only the ghosts of its former crew remain." 
        : "A ruined ship drifts aimlessly in the void. Life support is offline, and the hull is heavily scarred by plasma fire. Potential salvage detected.";

    container.innerHTML = `
        ${headerImageHTML}
        <div style="display: flex; gap: 20px; flex: 1; min-height: 0; overflow: hidden;">
            
            <div style="flex: 1.2; display: flex; flex-direction: column; overflow: hidden; border-right: 1px solid var(--border-color); padding-left: 15px; padding-right: 10px;">
                <div class="trade-list-header" style="color:${eerieColor}; font-size:10px; letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid #333; padding-bottom: 5px;">SENSOR READOUT</div>
                <div id="genericModalList" style="flex: 1; overflow-y: auto; padding-right: 10px;">
                    
                    <div style="margin-bottom: 15px; background: rgba(0,0,0,0.2); padding: 15px; border-radius: 4px; border-left: 3px solid ${eerieColor};">
                        <h4 style="color:${eerieColor}; margin:0 0 5px 0; text-transform:uppercase; letter-spacing: 1px;">UNIDENTIFIED WRECK</h4>
                        <div style="font-size:12px; color:var(--text-color); margin-top:5px;">
                            • Registry: <span style="color:var(--accent-color)">${registry}</span><br>
                            • Class: Unrecognizable<br>
                            • Est. Adrift: ~${timeAdrift} days
                        </div>
                    </div>

                    <div style="padding:15px; border: 1px solid var(--border-color); background: rgba(0,0,0,0.3); border-radius: 4px;">
                        <div style="font-size:10px; color:#888; letter-spacing:2px; margin-bottom:10px;">SYSTEM DIAGNOSTICS</div>
                        <div style="font-size:12px; color:var(--text-color); line-height: 1.8;">
                            <span style="color:${lifeSupportColor}">[ SYSTEM ]</span> Life Support: ${lifeSupportText}<br>
                            <span style="color:var(--danger)">[ CRITICAL ]</span> Main Reactor: SCRAMED<br>
                            <span style="color:var(--danger)">[ CRITICAL ]</span> Hull Integrity: ${hullIntegrity}%<br>
                            ${isLooted ? 
                                `<span style="color:var(--item-desc-color)">[ TRACE ]</span> Zero thermal emissions.` : 
                                `<span style="color:var(--success)">[ TRACE ]</span> Faint power signature detected in lower cargo bays.`
                            }
                        </div>
                    </div>

                    <div style="padding:15px; margin-top: 15px; background: rgba(255,0,0,0.05); border-left: 3px solid var(--danger); border-radius: 4px;">
                        <div style="font-size:10px; color:var(--danger); letter-spacing:2px; margin-bottom:5px;">HAZARD WARNING</div>
                        <div style="font-size:11px; color:var(--text-color); font-style: italic;">
                            "Warning. Structural collapse imminent. Micro-meteoroid impacts have compromised primary bulkheads. Boarding actions carry extreme risk."
                        </div>
                    </div>

                </div>
            </div>
            
            <div id="genericModalDetails" style="width: 340px; display: flex; flex-direction: column; overflow-y: auto; padding-left: 5px; padding-right: 10px;">
                
                <!-- 👇 BUG FIX: Removed 'overflow-y: auto' and 'flex: 1' so it combines with the buttons into one scrollable column -->
                <div id="genericDetailContent" style="flex-shrink: 0;">
                    <div style="text-align:center; padding: 20px 0;">
                        <div style="font-size:50px; margin-bottom:15px; filter: drop-shadow(0 0 15px ${eerieColor}); opacity:0.8;">👻</div>
                        <h3 style="color:${eerieColor}; margin-top:0; margin-bottom:10px; letter-spacing: 2px;">DEAD IN THE WATER</h3>
                        <p style="color:var(--text-color); font-size:13px; line-height:1.5; font-style:italic; background: rgba(0,0,0,0.3); padding: 10px; border-left: 2px solid ${eerieColor}; text-align: left;">
                            "${desc}"
                        </p>
                        <div id="derelictInfoBar" style="margin-top:15px; font-weight:bold; font-size:12px;"></div>
                    </div>
                </div>
                
                <div class="trade-btn-group" id="genericModalActions" style="margin-top: auto; flex-shrink: 0; padding-bottom: 15px;">
                </div>
                
            </div>
        </div>
    `;

    const actionsEl = document.getElementById('genericModalActions');

    if (isLooted) {
        actionsEl.innerHTML = `
            <button class="action-button full-width-btn" onclick="closeDerelictView()" style="width: 100%; padding: 10px; font-size: 12px; border-color: #888; color: #888;">LEAVE WRECKAGE</button>
        `;
    } else {
        actionsEl.innerHTML = `
            <button class="action-button" style="width: 100%; padding: 10px; font-size: 12px; border-color:var(--accent-color); color:var(--accent-color); margin-bottom: 10px;" onclick="handleDerelictAction('SCAN')">SCAN DATABANKS (+XP)</button>
            <button class="action-button" style="width: 100%; padding: 10px; font-size: 12px; border-color:var(--warning); color:var(--warning); margin-bottom: 10px;" onclick="handleDerelictAction('SALVAGE')">SALVAGE SCRAP (Risk Hull)</button>
            <button class="action-button danger-btn" style="width: 100%; padding: 10px; font-size: 12px; margin-bottom: 10px;" onclick="handleDerelictAction('BREACH')">BREACH AIRLOCK (Combat)</button>
            <button class="action-button full-width-btn" onclick="closeDerelictView()" style="width: 100%; padding: 10px; font-size: 12px; border-color: #888; color: #888;">DEPART</button>
        `;
    }
}

function closeDerelictView() {
    if (typeof closeGenericModal === 'function') closeGenericModal();
}

function logDerelict(msg, type) {
    let color = "var(--text-color)";
    if (type === "good") color = "var(--success)";
    if (type === "bad") color = "var(--danger)";
    
    // 1. Attempt to inject the message into the modal if it's open
    const infoBar = document.getElementById('derelictInfoBar');
    if (infoBar) {
        infoBar.innerHTML = `<span style="color:${color}; animation: fadeIn 0.3s;">${msg}</span>`;
    }
    
    // 2. Push to the main game log
    if (typeof logMessage === 'function') {
        logMessage(`<span style="color:${color}">[ DERELICT ] ${msg}</span>`);
    }
}

function handleDerelictAction(action) {
    const tile = chunkManager.getTile(playerX, playerY);
    if (!tile) return;

    // --- QUICK ACTION: SCAN ---
    if (action === 'SCAN') {
        if (tile.studied) {
            logDerelict("Sensors indicate no further data can be extracted.", "neutral");
            return;
        }
        const xp = 25;
        if (typeof playerXP !== 'undefined') playerXP += xp;
        logDerelict(`Scan Complete. Structural analysis recorded. +${xp} XP`, 'good');
        if (typeof checkLevelUp === 'function') checkLevelUp();
        
        // Mark as studied, but do NOT mark as looted yet!
        if (typeof updateWorldState === 'function') {
            updateWorldState(playerX, playerY, { studied: true });
        } else {
            tile.studied = true;
        }
        return;
    }

    // 1. Stop the exploit instantly for physical actions (SALVAGE / BREACH)
    if (tile.looted) {
        logDerelict("Further attempts yield no new results. The wreck is tapped out.", "neutral");
        return; 
    }

    // 2. Permanently save the looted state to the world data!
    if (typeof updateWorldState === 'function') {
        updateWorldState(playerX, playerY, { looted: true });
    } else {
        tile.looted = true;
    }

    // --- QUICK ACTION: SALVAGE ---
    if (action === 'SALVAGE') {
        if (Math.random() < 0.7) {
            let scrap = 2 + Math.floor(Math.random() * 5);
            
            // --- PERK HOOK: SCAVENGER_PROTOCOL ---
            const hasScavenger = (typeof playerPerks !== 'undefined' && playerPerks.has('SCAVENGER_PROTOCOL')) || (typeof hasCrewPerk === 'function' && hasCrewPerk('SCAVENGER_PROTOCOL'));
            if (hasScavenger) {
                scrap *= 2;
            }

            if (currentCargoLoad + scrap <= PLAYER_CARGO_CAPACITY) {
                playerCargo.TECH_PARTS = (playerCargo.TECH_PARTS || 0) + scrap;
                if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
                logDerelict(`Salvage successful. Recovered ${scrap} Tech Parts.`, 'good');
            } else {
                logDerelict("Cargo hold full! Cannot salvage. Wreck destabilized.", 'bad');
            }
        } else {
            const dmg = 5;
            logDerelict(`Accident! Debris collision. Hull -${dmg}`, 'bad');
            
            // 👇 BUG FIX: Route damage through GameBus
            if (typeof GameBus !== 'undefined') {
                GameBus.emit('HULL_DAMAGED', { amount: dmg, reason: "Crushed by Derelict Debris" });
            } else {
                playerHull -= dmg;
                if (typeof triggerDamageEffect === 'function') triggerDamageEffect();
                if (playerHull <= 0) {
                    closeDerelictView();
                    if (typeof triggerGameOver === 'function') triggerGameOver("Crushed by Derelict Debris");
                }
            }
        }
        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('derelictInfoBar');
    }
    // --- DEEP DIVE: BREACH ---
    else if (action === 'BREACH') {
        logDerelict("Airlock docking sequence initiated. Transferring control to boarding terminal...", "good");
        if (typeof soundManager !== 'undefined') soundManager.playUIHover();
        
        // Wait a brief moment for dramatic effect, then transition to the minigame!
        setTimeout(() => {
            closeDerelictView();
            if (typeof startBoardingCombat === 'function') {
                startBoardingCombat();
            }
        }, 800);
    }
}
