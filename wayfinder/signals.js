
// ==========================================
// --- DYNAMIC SIGNAL INTERCEPTS ---
// ==========================================

function triggerSignalIntercept() {
    const events = [
        {
            title: "MERCHANT CONVOY",
            icon: "🛸",
            color: "var(--success)",
            desc: "Your scanner picks up a heavily escorted merchant convoy passing through the sector. They are broadcasting an open channel for localized trading.",
            actionLabel: "HAIL CONVOY & TRADE",
            actionFn: "interceptTradeConvoy()"
        },
        {
            title: "ANOMALOUS EMISSION",
            icon: "📡",
            color: "#9933FF",
            desc: "A bizarre, repeating mathematical sequence is echoing from a nearby cluster of dead asteroids. It doesn't match any known encryption.",
            actionLabel: "INVESTIGATE SIGNAL",
            actionFn: "investigateStrangeSignal()"
        }
    ];
    
    const encounter = events[Math.floor(Math.random() * events.length)];
    
    openGenericModal("SIGNAL INTERCEPTED");
    const detailEl = document.getElementById('genericDetailContent');
    const listEl = document.getElementById('genericModalList');
    const actionsEl = document.getElementById('genericModalActions');
    
    listEl.innerHTML = '';
    detailEl.innerHTML = `
        <div style="text-align:center; padding: 40px 20px;">
            <div style="font-size:60px; margin-bottom:15px; filter: drop-shadow(0 0 15px ${encounter.color});">${encounter.icon}</div>
            <h3 style="color:${encounter.color}; margin-bottom:15px; letter-spacing: 1px;">${encounter.title}</h3>
            <p style="color:var(--text-color); font-size:14px; line-height:1.6; background: rgba(0,0,0,0.3); border-left: 2px solid ${encounter.color}; padding: 15px;">${encounter.desc}</p>
        </div>
    `;
    
    actionsEl.innerHTML = `
        <button class="action-button" style="border-color:${encounter.color}; color:${encounter.color}; box-shadow: 0 0 10px ${encounter.color}44;" onclick="${encounter.actionFn}">${encounter.actionLabel}</button>
        <button class="action-button" onclick="closeGenericModal()">IGNORE SIGNAL</button>
    `;
}

// ==========================================
// --- UNIDENTIFIED SIGNAL SOURCES (USS) ---
// ==========================================

function resolveUSSEncounter() {
    if (typeof soundManager !== 'undefined') soundManager.playScan();
    if (typeof triggerHaptic === 'function') triggerHaptic(50);
    
    // Safety check: Don't spawn a derelict on top of a Starbase!
    const tile = chunkManager.getTile(playerX, playerY);
    if (getTileChar(tile) !== '.') {
        logMessage("<span style='color:var(--item-desc-color)'>[ USS CLASSIFIED ] The signal degraded into background noise upon nearing the gravity well.</span>");
        return;
    }

    const roll = Math.random();
    
    if (roll < 0.25) {
        // 25% Ambush
        logMessage("<span style='color:var(--danger); font-weight:bold;'>[ USS CLASSIFIED ] Cartel Ambush! Weapons hot!</span>");
        if (typeof startCombat === 'function') startCombat();
    } // Radiation check for hot stars!
        else if (roll < 0.50) {
        // 25% Salvage
        const hasScavenger = (typeof playerPerks !== 'undefined' && playerPerks.has('SCAVENGER_PROTOCOL')) || (typeof hasCrewPerk === 'function' && hasCrewPerk('SCAVENGER_PROTOCOL'));
        const salvageAmt = hasScavenger ? 10 : 5;
        
        // Check cargo space
        const spaceLeft = PLAYER_CARGO_CAPACITY - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);
        const actualQty = Math.min(salvageAmt, spaceLeft);
        
        if (actualQty > 0) {
            logMessage(`<span style='color:var(--success); font-weight:bold;'>[ USS CLASSIFIED ] Intact cargo pod drifting in the void! (+${actualQty} Tech Parts)</span>`);
            playerCargo['TECH_PARTS'] = (playerCargo['TECH_PARTS'] || 0) + actualQty;
            if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
            if (typeof showToast === 'function') showToast("SALVAGED TECH PARTS", "success");
            if (typeof soundManager !== 'undefined') soundManager.playGain();
        } else {
            logMessage(`<span style='color:var(--warning); font-weight:bold;'>[ USS CLASSIFIED ] Intact cargo pod found, but cargo hold is full! Left behind.</span>`);
        }
    }
    else if (roll < 0.75) {
        // 25% Derelict Ship
        logMessage("<span style='color:var(--warning); font-weight:bold;'>[ USS CLASSIFIED ] A derelict Concord patrol craft.</span>");
        updateWorldState(playerX, playerY, { char: 'D', type: 'derelict', studied: false });
        if (typeof openDerelictView === 'function') openDerelictView();
    } 
    else {
        // 25% Deep Space Anomaly
        logMessage("<span style='color:#9933FF; font-weight:bold;'>[ USS CLASSIFIED ] An uncharted stellar anomaly.</span>");
        
        // Convert the empty-space string '.' into a persistent anomaly tile object first
        updateWorldState(playerX, playerY, { char: '?', type: 'anomaly', studied: false });
        const anomalyTile = chunkManager.getTile(playerX, playerY);

        if (typeof handleAnomalyEncounter === 'function') {
            handleAnomalyEncounter(anomalyTile);
        }
    }
}
