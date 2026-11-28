function findNearestStation(px, py) {
    let nearest = null;
    let minDist = Infinity;

    if (typeof LOCATIONS_DATA !== 'undefined') {
        for (const key in LOCATIONS_DATA) {
            const loc = LOCATIONS_DATA[key];
            // Look for Hubs, Outposts, or Black Markets
            if (loc.type === '#' || loc.type === 'O' || loc.type === OUTPOST_CHAR_VAL) {
                const dist = Math.sqrt(Math.pow(px - loc.coords.x, 2) + Math.pow(py - loc.coords.y, 2));
                if (dist < minDist) {
                    minDist = dist;
                    nearest = { name: key, x: loc.coords.x, y: loc.coords.y };
                }
            }
        }
    }
    // Fallback to the tutorial start area if the universe is somehow empty
    return nearest || { name: "Starbase Alpha", x: MAP_WIDTH - 7, y: MAP_HEIGHT - 5 };
}

function activateDistressBeacon() {
    if (playerFuel > BASE_FUEL_PER_MOVE * 3) {
        logMessage("Fuel systems operational. Save the beacon for an actual emergency.");
        return;
    }
    if (currentCombatContext) {
        logMessage("Cannot broadcast distress signal during combat! Signal jammed.");
        return;
    }
    if (isAwaitingRescue) {
        logMessage("<span style='color:var(--warning)'>Rescue is already en route! Hold your position and wait (.).</span>");
        return;
    }

    // 1. Calculate Cost
    const standardFee = Math.max(100, Math.floor(playerCredits * 0.25));
    rescueFeePaid = standardFee;
    freebieUsed = false;

    if (playerCredits < standardFee) {
        rescueFeePaid = playerCredits;
        freebieUsed = true;
    }
    playerCredits -= rescueFeePaid;

    // 2. Find Destination & Dispatch Rat
    rescueTargetStation = findNearestStation(playerX, playerY);
    isAwaitingRescue = true;

    // Spawn the physical Fuel Rat at the station's coordinates
     EntityManager.add({
        x: rescueTargetStation.x,
        y: rescueTargetStation.y,
        name: "Fuel Rats Rescue Tug",
        char: "R",
        color: "#FFAA00",
        state: "RESCUE",
        isNPC: true,
        isFuelRat: true,
        hasSensorCone: true,
        desc: "A highly modified, extremely fast salvage tug. They have fuel, you don't."
    });

    // 3. Calculate ETA for narrative
    const dist = Math.max(1, Math.abs(playerX - rescueTargetStation.x) + Math.abs(playerY - rescueTargetStation.y));
    const eta = Math.ceil(dist / 2); // Rats move 2 tiles per turn

    logMessage(`<span style='color:var(--warning)'>Distress Signal acknowledged!</span>`);
    logMessage(`"Fuel Rats" tug dispatched from ${rescueTargetStation.name}.`);
    logMessage(`ETA: ~${eta} system cycles. Hold position and wait (.).`);
    
    renderUIStats();
    render();
}

function executeRescueSequence() {
    isAwaitingRescue = false;
    
    // Do NOT teleport the player! The Fuel Rat comes to you in deep space.
    // playerX = rescueTargetStation.x;
    // playerY = rescueTargetStation.y;

    // Setup the game state for UI interaction
    changeGameState(GAME_STATES.GALACTIC_MAP);
    renderUIStats();
    
    // Trigger the View-Screen Modal instead of a silent log drop
    showFuelRatRescueModal();
}

function executeFuelRatRescue(tipAmount) {
    if (playerCredits < tipAmount) {
        if (typeof showToast === 'function') showToast("Insufficient credits for tip!", "error");
        return;
    }
    
    playerCredits -= tipAmount;
    playerFuel = typeof MAX_FUEL !== 'undefined' ? MAX_FUEL : 220;
    
    // Process the tip reputation
    if (tipAmount > 0) {
        const repGain = tipAmount === 500 ? 5 : 1;
        playerFactionStanding['FUEL_RATS'] = (playerFactionStanding['FUEL_RATS'] || 0) + repGain;
        logMessage(`<span style='color:var(--success)'>+${repGain} Fuel Rats Reputation</span>`);
    }

    // Process the VIP Perk: Free Hull Repair!
    if ((playerFactionStanding['FUEL_RATS'] || 0) >= 5) {
        playerHull = typeof MAX_PLAYER_HULL !== 'undefined' ? MAX_PLAYER_HULL : 100;
        if (typeof GameBus !== 'undefined') GameBus.emit('UI_REFRESH_REQUESTED');
    }

    if (typeof soundManager !== 'undefined') soundManager.playBuy();
    if (typeof showToast === 'function') showToast("TANKS REFILLED", "success");
    logMessage("<span style='color:var(--warning)'>[ RESCUE ] The Fuel Rats detach and jump away. Tanks are full.</span>");
    
    // 👇 BUG FIX: Route to the orphaned UI actions so the player can actually tip!
    if (tipAmount === 0 && playerCredits >= 100) {
        renderFuelRatActions();
        document.getElementById('genericDetailContent').innerHTML += `<div style="margin-top: 15px; padding: 10px; background: rgba(0, 255, 0, 0.1); border-left: 3px solid var(--success); color: var(--success); font-size: 13px; animation: fadeIn 0.5s;">> Fuel transfer complete. Hull integrity stabilized.</div>`;
    } else {
        closeFuelRatModal();
    }
    
    if (typeof renderUIStats === 'function') renderUIStats();
}

function showFuelRatRescueModal() {
    unlockLoreEntry("FACTION_FUEL_RATS");
    openGenericModal("INCOMING TRANSMISSION");
    
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    document.getElementById('genericModalList').innerHTML = ''; // Hide the list pane

    const isVIP = (playerFactionStanding['FUEL_RATS'] || 0) >= 5;

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 20px;">
            <div style="font-size:60px; margin-bottom:15px; animation: pulse-cyan 2s infinite;">🐀</div>
            <h3 style="color:var(--warning); margin-bottom:10px;">THE FUEL RATS</h3>
            <p style="color:var(--text-color); font-size:13px; line-height:1.6;">
                "We have fuel. You don't. Any questions?"
                <br><br>
                A battered tug drops out of subspace next to your stranded vessel. They deploy a refueling umbilicus.
                ${isVIP ? "<br><br><span style='color:var(--success); font-weight:bold;'>'Hey, I know you! You're good people. We're patching your hull integrity too, on the house.'</span>" : ""}
            </p>
        </div>
    `;

    // The tipping buttons!
    actionsEl.innerHTML = `
        <button class="action-button" onclick="executeFuelRatRescue(0)">ACCEPT RESCUE (Free)</button>
        <button class="action-button" style="border-color:var(--gold-text); color:var(--gold-text);" onclick="executeFuelRatRescue(100)">TIP 100c (+1 Rep)</button>
        <button class="action-button" style="border-color:var(--gold-text); color:var(--gold-text);" onclick="executeFuelRatRescue(500)">TIP 500c (+5 Rep)</button>
    `;
}

function renderFuelRatActions() {
    const actionsEl = document.getElementById('genericModalActions');
    
    let tipBtn = "";
    if (playerCredits >= 100) {
        tipBtn = `<button class="action-button" style="border-color:var(--gold-text); color:var(--gold-text); box-shadow: 0 0 10px rgba(255, 215, 0, 0.2);" onclick="tipFuelRats()">SEND TIP (100c)</button>`;
    }

    actionsEl.innerHTML = `
        ${tipBtn}
        <button class="action-button" onclick="closeFuelRatModal()">DISCONNECT & DOCK</button>
    `;
}

function tipFuelRats() {
    if (playerCredits >= 100) {
        playerCredits -= 100;
        
        // Activate the reputation gain!
        if (typeof playerFactionStanding !== 'undefined') {
            playerFactionStanding["FUEL_RATS"] = (playerFactionStanding["FUEL_RATS"] || 0) + 1;
        }
        
        if (typeof soundManager !== 'undefined') soundManager.playBuy();
        showToast("TIPPED FUEL RATS (+1 Rep)", "success");
        
        const detailEl = document.getElementById('genericDetailContent');
        detailEl.innerHTML += `
            <div style="margin: 15px; padding: 10px; background: rgba(0, 255, 0, 0.1); border-left: 3px solid var(--success); color: var(--success); font-size: 13px; animation: fadeIn 0.5s;">
                > Tip transferred. "Thanks for the creds, Commander. Fly safe out there." (+1 Rep)
            </div>
        `;
        
        renderUIStats();
        
        // Remove the tip button so they can't spam it (one tip is plenty)
        const actionsEl = document.getElementById('genericModalActions');
        actionsEl.innerHTML = `
            <button class="action-button" onclick="closeFuelRatModal()">DISCONNECT & DOCK</button>
        `;
    }
}

function closeFuelRatModal() {
    closeGenericModal();
    // Instead of forcing the station menu open directly, we trigger the standard tile interaction.
    // This perfectly cleans up the UI buttons, runs customs checks, and then safely opens the station view!
    handleInteraction();
}

function confirmSelfDestruct() {
    if (currentCombatContext) {
        logMessage("You're already dying! Just let them shoot you.");
        return;
    }
    showConfirmationModal(
        "WARNING: Initiating core overload will destroy your vessel and instantly terminate your current clone. PROCEED WITH SELF-DESTRUCT?",
        () => {
            playerHull = 0;
            if (typeof soundManager !== 'undefined') soundManager.playExplosion();
            triggerDamageEffect();
            // Wait half a second for the explosion effect before showing Game Over
            setTimeout(() => triggerGameOver("Intentional Core Overload (Self-Destruct)"), 500);
        }
    );
}
