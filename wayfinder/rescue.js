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

    // Fuel Rats standard rescues are free—surviving purely on voluntary tips
    rescueFeePaid = 0;
    freebieUsed = false;

    // Find nearest hub for flavor, but clamp spawn distance so deep-space waits stay reasonable
    rescueTargetStation = findNearestStation(playerX, playerY);
    isAwaitingRescue = true;

    const dx = rescueTargetStation.x - playerX;
    const dy = rescueTargetStation.y - playerY;
    const rawDist = Math.sqrt(dx * dx + dy * dy);
    const MAX_SPAWN_DIST = 20;

    let spawnX = rescueTargetStation.x;
    let spawnY = rescueTargetStation.y;
    if (rawDist > MAX_SPAWN_DIST) {
        const ratio = MAX_SPAWN_DIST / rawDist;
        spawnX = Math.round(playerX + dx * ratio);
        spawnY = Math.round(playerY + dy * ratio);
    }

    EntityManager.add({
        x: spawnX,
        y: spawnY,
        name: "Fuel Rats Rescue Tug",
        char: "R",
        color: "#FFAA00",
        state: "RESCUE",
        isNPC: true,
        isFuelRat: true,
        hasSensorCone: true,
        desc: "A highly modified, extremely fast salvage tug. They have fuel, you don't."
    });

    // Rats move 3 tiles per wait turn on the map
    const stepsDist = Math.max(1, Math.max(Math.abs(playerX - spawnX), Math.abs(playerY - spawnY)));
    const eta = Math.ceil(stepsDist / 3);

    logMessage(`<span style='color:var(--warning)'>Distress Signal acknowledged!</span>`);
    logMessage(`"Fuel Rats" tug dispatched from ${rescueTargetStation.name} (micro-jumping to local space).`);
    logMessage(`ETA: ~${eta} system cycle(s). Hold position and wait (Space / .).`);

    renderUIStats();
    render();
}

function executeFuelRatRescue(tipAmount) {
    if (playerCredits < tipAmount) {
        if (typeof showToast === 'function') showToast("Insufficient credits for tip!", "error");
        if (typeof soundManager !== 'undefined') soundManager.playError();
        return;
    }

    playerCredits -= tipAmount;
    playerFuel = typeof MAX_FUEL !== 'undefined' ? MAX_FUEL : 220;

    if (tipAmount > 0) {
        const repGain = tipAmount >= 500 ? 5 : 1;
        playerFactionStanding['FUEL_RATS'] = (playerFactionStanding['FUEL_RATS'] || 0) + repGain;
        logMessage(`<span style='color:var(--success)'>Tipped ${formatNumber(tipAmount)}c (+${repGain} Fuel Rats Reputation).</span>`);
    }

    // VIP Perk (5+ Rep): Free Hull Repair
    if ((playerFactionStanding['FUEL_RATS'] || 0) >= 5) {
        playerHull = typeof MAX_PLAYER_HULL !== 'undefined' ? MAX_PLAYER_HULL : 100;
        if (typeof GameBus !== 'undefined') GameBus.emit('UI_REFRESH_REQUESTED');
    }

    if (typeof soundManager !== 'undefined') soundManager.playBuy();
    if (typeof showToast === 'function') showToast("TANKS REFILLED", "success");
    logMessage("<span style='color:var(--warning)'>[ RESCUE ] The Fuel Rats detach and jump away. Tanks are full.</span>");

    closeFuelRatModal();
    if (typeof renderUIStats === 'function') renderUIStats();
    if (typeof autoSaveGame === 'function') autoSaveGame();
}

function showFuelRatRescueModal() {
    unlockLoreEntry("FACTION_FUEL_RATS");
    openGenericModal("INCOMING TRANSMISSION");

    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    document.getElementById('genericModalList').innerHTML = '';

    const isVIP = (playerFactionStanding['FUEL_RATS'] || 0) >= 5;

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 20px;">
            <div style="font-size:60px; margin-bottom:15px; animation: pulse-cyan 2s infinite;">🐀</div>
            <h3 style="color:var(--warning); margin-bottom:10px;">THE FUEL RATS</h3>
            <p style="color:var(--text-color); font-size:13px; line-height:1.6;">
                "We have fuel. You don't. Any questions?"
                <br><br>
                A battered tug drops out of subspace next to your stranded vessel and deploys a refueling umbilicus. Standard rescues are always free, though voluntary tips keep the Collective flying.
                ${isVIP ? "<br><br><span style='color:var(--success); font-weight:bold;'>'Hey, I know you! You're good people. We're patching your hull integrity too, on the house.'</span>" : ""}
            </p>
        </div>
    `;

    actionsEl.innerHTML = `
        <button class="action-button" style="border-color:var(--success); color:var(--success);" onclick="executeFuelRatRescue(0)">ACCEPT RESCUE (Free)</button>
        <button class="action-button" ${playerCredits < 100 ? 'disabled' : ''} style="border-color:var(--gold-text); color:var(--gold-text);" onclick="executeFuelRatRescue(100)">TIP 100c (+1 Rep)</button>
        <button class="action-button" ${playerCredits < 500 ? 'disabled' : ''} style="border-color:var(--gold-text); color:var(--gold-text);" onclick="executeFuelRatRescue(500)">TIP 500c (+5 Rep)</button>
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
