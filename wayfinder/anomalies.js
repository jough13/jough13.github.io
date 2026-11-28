
 // --- ANOMALY SCANNING MINIGAME ---

function handleAnomalyEncounter(anomalyObject) {
    // Safety net: ensure anomalyObject is always a mutable tile object, never a '.' string
    if (!anomalyObject || typeof anomalyObject !== 'object') {
        updateWorldState(playerX, playerY, { char: '?', type: 'anomaly', studied: false });
        anomalyObject = chunkManager.getTile(playerX, playerY);
    }

    // 1. Initialize persistent puzzle data on the tile if it's new
    if (!anomalyObject.anomalyTargets) {
        anomalyObject.anomalyTargets = [
            Math.floor(Math.random() * 100),
            Math.floor(Math.random() * 100),
            Math.floor(Math.random() * 100)
        ];
        anomalyObject.stability = 4; // You get 4 test attempts before it explodes!
        anomalyObject.lastResonance = 0;
        anomalyObject.savedVals = [50, 50, 50];

        // Push the brand new puzzle to the world memory immediately
        updateWorldState(playerX, playerY, {
            anomalyTargets: anomalyObject.anomalyTargets,
            stability: 4,
            lastResonance: 0,
            savedVals: [50, 50, 50]
        });
        autoSaveGame(); // Force a hard save so they can't reroll the puzzle!
    }

    // 2. Set up the local session context (restoring prior resonance/sliders if reopened)
    const savedResonance = typeof anomalyObject.lastResonance === 'number' ? anomalyObject.lastResonance : 0;
    anomalyContext = {
        tile: anomalyObject,
        currentVals: Array.isArray(anomalyObject.savedVals) ? anomalyObject.savedVals.slice() : [50, 50, 50],
        lastResonance: savedResonance
    };

    // Unstick any legacy save where stability hit 0 without reaching extraction threshold
    if (anomalyObject.stability <= 0 && savedResonance < 85) {
        anomalyDetonates();
        return;
    }

    openGenericModal("ANOMALY CONTAINMENT FIELD");
    renderAnomalyUI();
}

function renderAnomalyUI() {
    if (!anomalyContext) return;
    
    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    const tile = anomalyContext.tile;

    // 1. Render Instructions & Stability Bar
    listEl.innerHTML = `
        <div style="padding:15px;">
            <h3 style="color:var(--danger); animation: blink 2s infinite; letter-spacing: 1px;">! UNSTABLE FIELD !</h3>
            <p style="font-size:13px; color:#aaa; line-height: 1.5;">Align the containment frequencies to match the anomaly's signature before the field collapses.</p>
            
            <div style="margin-top:25px;">
                <div style="color:var(--item-name-color); margin-bottom:8px; font-size:12px; font-weight:bold; letter-spacing:1px;">FIELD STABILITY</div>
                <div style="display:flex; gap:5px;">
                    ${Array(4).fill(0).map((_,i) => `<div style="height:12px; flex:1; border-radius:2px; background:${i < tile.stability ? 'var(--accent-color)' : '#333'}; box-shadow:${i < tile.stability ? '0 0 8px rgba(0,224,224,0.4)' : 'none'};"></div>`).join('')}
                </div>
            </div>
            
            <div style="margin-top:30px; color:#888; font-size:12px; line-height: 1.6; background: rgba(0,0,0,0.2); padding: 10px; border-left: 2px solid var(--border-color);">
                > Adjust the tuning sliders.<br>
                > Click 'TEST ALIGNMENT' to check resonance.<br>
                > Reach <span style="color:var(--success)">>85% Resonance</span> to safely extract.<br>
                > If stability hits zero, the anomaly detonates.
            </div>
        </div>
    `;

    // 2. Render Tuning Sliders & Resonance Bar
    detailEl.innerHTML = `
        <div style="padding: 15px;">
            <div style="text-align:center; font-size:40px; margin-bottom:15px; animation: spin 10s linear infinite; display: inline-block; width: 100%;">🌀</div>
            
            <div style="margin-bottom: 30px; background: rgba(0,0,0,0.3); padding: 15px; border-radius: 8px; border: 1px solid var(--border-color);">
                <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:8px; font-weight:bold;">
                    <span style="color:var(--text-color)">Current Resonance:</span>
                    <span style="color:${anomalyContext.lastResonance >= 85 ? 'var(--success)' : 'var(--warning)'}">${anomalyContext.lastResonance.toFixed(1)}%</span>
                </div>
                <div style="width:100%; height:18px; background:#111; border:1px solid #444; border-radius:4px; position:relative; overflow:hidden;">
                    <div style="height:100%; width:${anomalyContext.lastResonance}%; background:${anomalyContext.lastResonance >= 85 ? 'var(--success)' : 'var(--warning)'}; transition: width 0.4s ease-out;"></div>
                    <div style="position:absolute; top:0; left:85%; width:2px; height:100%; background:var(--danger); box-shadow: 0 0 5px red;"></div>
                </div>
            </div>

            <div style="display:flex; flex-direction:column; gap:20px;">
                ${['PHASE VARIANCE', 'AMPLITUDE MODULATION', 'HARMONIC FREQUENCY'].map((label, i) => `
                    <div>
                        <div style="display:flex; justify-content:space-between; margin-bottom: 5px;">
                            <label style="font-size:11px; color:var(--accent-color); font-weight:bold; letter-spacing:1px;">${label}</label>
                            <span id="anomVal${i}" style="font-size:11px; color:var(--text-color);">${anomalyContext.currentVals[i]}</span>
                        </div>
                        <input type="range" id="anomSlider${i}" min="0" max="100" value="${anomalyContext.currentVals[i]}" 
                            style="width:100%; accent-color: var(--accent-color); cursor: pointer;"
                            oninput="document.getElementById('anomVal${i}').textContent = this.value; anomalyContext.currentVals[${i}] = this.value;">
                    </div>
                `).join('')}
            </div>
        </div>
    `;

    const canExtract = anomalyContext.lastResonance >= 85;

    // 3. Render Actions
    actionsEl.innerHTML = `
        <button class="action-button" onclick="testAnomalyAlignment()" style="border-color:var(--warning); color:var(--warning);" ${tile.stability <= 0 ? 'disabled' : ''}>TEST ALIGNMENT</button>
        <button class="action-button" onclick="extractAnomalyData()" style="border-color:var(--success); color:var(--success); box-shadow: ${canExtract ? '0 0 15px rgba(0,255,0,0.2)' : 'none'};" ${!canExtract ? 'disabled' : ''}>EXTRACT DATA</button>
        <button class="action-button danger-btn" onclick="abortAnomaly()">ABORT</button>
    `;
}

function testAnomalyAlignment() {
    if (!anomalyContext || anomalyContext.tile.stability <= 0) return;

    const tile = anomalyContext.tile;
    const v0 = parseInt(anomalyContext.currentVals[0]);
    const v1 = parseInt(anomalyContext.currentVals[1]);
    const v2 = parseInt(anomalyContext.currentVals[2]);

    // Calculate distance from the hidden targets
    const diff0 = Math.abs(tile.anomalyTargets[0] - v0);
    const diff1 = Math.abs(tile.anomalyTargets[1] - v1);
    const diff2 = Math.abs(tile.anomalyTargets[2] - v2);
    
    const totalDiff = diff0 + diff1 + diff2;
    
    // Convert difference to a percentage (Max realistic diff is ~150)
    let resonance = 100 - (totalDiff / 1.5);
    if (resonance < 0) resonance = 0;

    anomalyContext.lastResonance = resonance;
    tile.lastResonance = resonance;
    tile.savedVals = [v0, v1, v2];
    tile.stability--;
    
    // Save state persistently so they can't exploit OR softlock by closing and reopening!
    updateWorldState(playerX, playerY, { 
        anomalyTargets: tile.anomalyTargets, 
        stability: tile.stability,
        lastResonance: resonance,
        savedVals: [v0, v1, v2]
    });

    if (typeof soundManager !== 'undefined') soundManager.playUIHover(); 

    autoSaveGame(); // Lock in the drained stability immediately!

    // Did they run out of time while still failing?
    if (tile.stability <= 0 && resonance < 85) {
        anomalyDetonates();
    } else {
        renderAnomalyUI(); // Re-render to show updated meter and drained stability bar
    }
}

function extractAnomalyData() {
    if (!anomalyContext || anomalyContext.lastResonance < 85) return;
    
    const resonance = anomalyContext.lastResonance;
    closeGenericModal();
    
    // Base rewards
    let xp = 75;
    let items = [];
    let logMsg = `<span style="color:var(--success)">Anomaly Containment Successful! (${resonance.toFixed(1)}% Resonance)</span>`;
    
    // --- PERK HOOK: SCAVENGER_PROTOCOL ---
    const hasScavenger = (typeof playerPerks !== 'undefined' && playerPerks.has('SCAVENGER_PROTOCOL')) || (typeof hasCrewPerk === 'function' && hasCrewPerk('SCAVENGER_PROTOCOL'));
    const lootMult = hasScavenger ? 2 : 1;

    // Higher resonance = exponentially better rewards
    if (resonance >= 98) {
        xp += 150;
        items.push({id: 'VOID_CRYSTALS', qty: 3 * lootMult});
        items.push({id: 'PRECURSOR_CIPHER', qty: 1 * lootMult}); // Rare drop!
        logMsg += `<br><span style="color:var(--gold-text)">PERFECT ALIGNMENT: Precursor artifacts extracted!</span>`;
    } else if (resonance >= 90) {
        xp += 50;
        items.push({id: 'VOID_CRYSTALS', qty: 1 * lootMult});
    }
    
    logMsg += `<br>Gained ${xp} XP.`;
    
    // Award items
    items.forEach(item => {
        if (currentCargoLoad + item.qty <= PLAYER_CARGO_CAPACITY) {
            playerCargo[item.id] = (playerCargo[item.id] || 0) + item.qty;
            
            // This safely triggers the GameBus CARGO_MODIFIED event!
            if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad(); 
            
            logMsg += `<br>Extracted: ${item.qty}x ${COMMODITIES[item.id].name}`;
        } else {
            logMsg += `<br>Extracted ${COMMODITIES[item.id].name}, but cargo hold is full!`;
        }
    });
    
    updateWorldState(playerX, playerY, { studied: true }); // Mark as completed
    
    // --- MISSION TRACKING HOOK ---
    if (playerActiveMission && playerActiveMission.type === "SURVEY" && !playerActiveMission.isComplete) {
        const progress = playerActiveMission.progress.survey_0;
        if (progress && !progress.complete) {
            progress.scanned = true;
            progress.complete = true;
            if (typeof checkMissionObjectiveCompletion === 'function') checkMissionObjectiveCompletion();
            if (typeof renderMissionTracker === 'function') renderMissionTracker();
        }
    }

    logMessage(logMsg);
    if (typeof showToast === 'function') showToast("ANOMALY HARVESTED", "success");
    if (typeof soundManager !== 'undefined') soundManager.playGain();
    
    // --- THE MAGIC HANDOFF ---
    // The GameBus automatically adds the XP, checks for level-ups, and refreshes the UI!
    GameBus.emit('XP_GAINED', xp);
    
    anomalyContext = null;

    autoSaveGame(); // Save immediately so they can't duplicate the rewards
}

function anomalyDetonates() {
    closeGenericModal();
    
    const dmg = 25 + Math.floor(Math.random() * 25);
    updateWorldState(playerX, playerY, { studied: true }); 
    
    logMessage(`<span style="color:var(--danger)">CONTAINMENT FAILURE! Anomaly collapses violently!</span><br>Hull takes ${dmg} damage!`);
    if (typeof showToast === 'function') showToast("ANOMALY DETONATION", "error");
    
    GameBus.emit('HULL_DAMAGED', { amount: dmg, reason: "Vaporized by Anomaly Collapse" });
    
    anomalyContext = null;
    
    // Only save if the player is still alive
    if (playerHull > 0) {
        autoSaveGame(); 
    }
}

function abortAnomaly() {
    closeGenericModal();
    logMessage("Anomaly scan aborted. The field remains unstable.");
    anomalyContext = null;
}
