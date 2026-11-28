
// ==========================================
// --- ASTEROID MINING MINI-GAME ---
// ==========================================

function startMiningMiniGame() {
    openGenericModal("ASTEROID MINING");
    
    // Randomize the sweet spot size and location based on player perks (if any)
    let baseWidth = 15;
    if (hasCrewPerk('ASTROMETRICS')) baseWidth += 10; // Scientists make mining easier!
    
    const spotWidth = Math.floor(Math.random() * 10) + baseWidth; // 15% to 25% width
    const spotStart = Math.floor(Math.random() * (100 - spotWidth));
    miningSweetSpot = { start: spotStart, end: spotStart + spotWidth };

    miningPos = 0;
    miningDir = 1;

    renderMiningUI();

    clearInterval(miningInterval);
    // The cursor moves back and forth. Faster = harder!
    miningInterval = setInterval(() => {
        miningPos += miningDir * 4; 
        if (miningPos >= 100) { miningPos = 100; miningDir = -1; }
        if (miningPos <= 0) { miningPos = 0; miningDir = 1; }
        
        const cursor = document.getElementById('miningCursor');
        if (cursor) cursor.style.left = `${miningPos}%`;
    }, 40);
}

function renderMiningUI() {
    const detailEl = document.getElementById('genericDetailContent');
    const listEl = document.getElementById('genericModalList');
    const actionsEl = document.getElementById('genericModalActions');

    listEl.innerHTML = `
        <div style="padding: 20px; text-align:center;">
            <div style="font-size: 60px; margin-bottom: 10px; color: #FFAA66;">🌑</div>
            <h3 style="color:var(--warning); margin-bottom: 5px;">DENSE ASTEROID</h3>
            <p style="color:var(--item-desc-color); font-size:12px;">High-yield minerals detected. Align the mining laser phase to extract without overloading the rock's structural integrity.</p>
        </div>
    `;

    detailEl.innerHTML = `
        <div style="padding: 40px 20px; text-align:center;">
            <h4 style="color:var(--text-color); margin-bottom: 30px; letter-spacing: 2px;">LASER PHASE ALIGNMENT</h4>
            
            <div style="width: 100%; height: 40px; background: #111; border: 2px solid var(--border-color); position: relative; border-radius: 4px; overflow: hidden; box-shadow: inset 0 0 10px #000;">
                
                <div style="position: absolute; left: ${miningSweetSpot.start}%; width: ${miningSweetSpot.end - miningSweetSpot.start}%; height: 100%; background: rgba(0, 255, 0, 0.2); border-left: 2px solid var(--success); border-right: 2px solid var(--success);"></div>
                
                <div id="miningCursor" style="position: absolute; left: 0%; top: -5px; width: 6px; height: 50px; background: var(--danger); box-shadow: 0 0 15px var(--danger); border-radius: 3px; z-index: 10;"></div>
            </div>
            
            <p style="color:var(--item-desc-color); font-size:11px; margin-top:20px; font-style:italic;">Hit [EXTRACT] when the laser aligns with the green structural fault line.</p>
        </div>
    `;

    actionsEl.innerHTML = `
        <button class="action-button danger-btn" onclick="attemptExtraction()" style="font-weight:bold; font-size: 16px;">🔥 FIRE LASER (EXTRACT) 🔥</button>
        <button class="action-button" onclick="cancelMining()">ABORT</button>
    `;
}

function attemptExtraction() {
    clearInterval(miningInterval); // Stop the cursor!
    
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');

    // Did they hit the sweet spot?
    if (miningPos >= miningSweetSpot.start && miningPos <= miningSweetSpot.end) {
        // ==========================================
        // --- SUCCESS: ADVANCED LOOT SIMULATION ---
        // ==========================================
        
        // 1. Calculate Distance & Scaling
        const distanceFromCenter = Math.sqrt((playerX * playerX) + (playerY * playerY));
        const richnessMultiplier = 1 + (distanceFromCenter / 1000);
        const tile = chunkManager.getTile(playerX, playerY);
        const density = tile && tile.density ? tile.density : 0.5;

        // 2. Base Yield & Perks
        let baseYield = 5 + Math.floor(Math.random() * 15 * density);
        let yieldAmount = Math.floor(baseYield * richnessMultiplier);

        let isCritical = false;
        if (Math.random() < 0.10) {
            yieldAmount *= 2;
            isCritical = true;
        }

        // --- PERK HOOK ---
        if (typeof playerPerks !== 'undefined' && playerPerks.has('DEEP_CORE_MINING')) {
            yieldAmount += 3;
        }

        // 3. Cargo Check (Standard Minerals)
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
        let spaceLeft = PLAYER_CARGO_CAPACITY - currentCargoLoad;
        let actualYield = Math.min(yieldAmount, spaceLeft);
        
        let lootMessage = "";
        let toastHTML = "<strong>MINING OPERATIONS</strong><br>";
        
        if (actualYield > 0) {
            playerCargo.MINERALS = (playerCargo.MINERALS || 0) + actualYield;
            lootMessage += `Extracted ${formatNumber(actualYield)} Minerals.<br>`;
            toastHTML += `+${formatNumber(actualYield)} Minerals<br>`;
            if (isCritical) toastHTML += `<span style="color:var(--accent-color); font-weight:900;">CRITICAL VEIN STRUCK!</span><br>`;
        } else {
            lootMessage += `<span style="color:var(--danger)">Cargo full. Minerals discarded.</span><br>`;
        }

        // 4. Rare Drops (Rare Metals / Platinum)
        const baseRareChance = 0.05;
        const bonusFromDensity = density * 0.1;
        const deepSpaceBonus = Math.min(0.2, distanceFromCenter / 5000);
        
        let rareLootHtml = "";
        let rareXP = 0;

        if (Math.random() < (baseRareChance + bonusFromDensity + deepSpaceBonus)) {
            const rareYield = 1 + Math.floor(Math.random() * 2);
            spaceLeft = PLAYER_CARGO_CAPACITY - currentCargoLoad;
            const actualRareYield = Math.min(rareYield, spaceLeft);

            if (actualRareYield > 0) {
                const resourceId = (Math.random() < 0.7) ? "RARE_METALS" : "PLATINUM_ORE";
                playerCargo[resourceId] = (playerCargo[resourceId] || 0) + actualRareYield;
                
                const rareName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[resourceId]) ? COMMODITIES[resourceId].name : resourceId.replace('_', ' ');
                
                rareLootHtml = `<div style="color:var(--gold-text); font-weight:bold; margin-top:10px; text-shadow: 0 0 10px rgba(255,215,0,0.5);">+${actualRareYield} ${rareName} (RARE)</div>`;
                toastHTML += `<span style="color:#FFFF00">+${actualRareYield} ${rareName}</span><br>`; 
                
                rareXP = typeof XP_BONUS_RARE_MINERAL !== 'undefined' ? XP_BONUS_RARE_MINERAL : 25;
            }
        }

        // --- PERK HOOK: SCRAP_WELDER ---
        if (typeof playerPerks !== 'undefined' && playerPerks.has('SCRAP_WELDER') && playerHull < MAX_PLAYER_HULL) {
            playerHull = Math.min(MAX_PLAYER_HULL, playerHull + 5);
            lootMessage += `<span style="color:var(--success)">[ SCRAP WELDER ] Patched +5 Hull Integrity!</span><br>`;
            toastHTML += `<span style="color:var(--success)">+5 Hull Repaired</span><br>`;
        }

        // 5. XP & State Updates
        const baseXP = typeof XP_PER_MINING_OP !== 'undefined' ? XP_PER_MINING_OP : 15;
        const totalXP = baseXP + rareXP;
        if (typeof playerXP !== 'undefined') playerXP += totalXP;
        
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();

        // 6. Game Engine Juice (Sound, Haptics, Particles, Toasts)
        if (typeof soundManager !== 'undefined') {
            if (isCritical) setTimeout(() => soundManager.playGain(), 200);
            else soundManager.playBuy();
        }
        if (typeof triggerHaptic === 'function') triggerHaptic(50);
        if (typeof spawnParticles === 'function') spawnParticles(playerX, playerY, 'mining'); 
        if (typeof showToast === 'function') showToast(toastHTML, "success");
        
        // 7. Time & World State
        let mineTime = 0.1;
        if (typeof playerPerks !== 'undefined' && playerPerks.has('LONG_RANGE_SENSORS')) {
            mineTime *= 0.2;
        }
        if (typeof advanceGameTime === 'function') advanceGameTime(mineTime);
        if (typeof updateWorldState === 'function') {
            // 👇 BUG FIX: Added mined: true to the persistent delta
            updateWorldState(playerX, playerY, { mined: true, minedThisVisit: true, lastInteraction: typeof currentGameDate !== 'undefined' ? currentGameDate : 0 });
        } else if (tile) {
            tile.mined = true; 
            tile.minedThisVisit = true;
        }

        // 8. Render the Victory UI
        detailEl.innerHTML = `
            <div style="padding: 40px 20px; text-align:center;">
                <div style="font-size: 50px; margin-bottom: 10px;">💎</div>
                <h3 style="color:var(--success); margin-bottom: 10px;">EXTRACTION SUCCESSFUL</h3>
                <p style="color:var(--item-desc-color); font-size: 13px;">${lootMessage}</p>
                ${rareLootHtml}
                <div style="color:var(--accent-color); font-weight:bold; font-size:16px; margin-top:15px;">+${totalXP} XP</div>
            </div>
        `;
        
    } else {
        // ==========================================
        // --- FAILURE: LASER OVERLOAD ---
        // ==========================================
        const damage = Math.floor(Math.random() * 20) + 10;
        
        // Route damage to GameBus instead of subtracting directly to trigger death immediately
        if (typeof GameBus !== 'undefined') {
            GameBus.emit('HULL_DAMAGED', { amount: damage, reason: "Mining Laser Overload" });
        } else {
            playerHull -= damage;
        }
        if (playerHull <= 0) return;

        if (typeof soundManager !== 'undefined' && soundManager.playExplosion) soundManager.playExplosion();
        if (typeof triggerHaptic === 'function') triggerHaptic([100, 50, 100]); // Heavier failure haptic

        detailEl.innerHTML = `
            <div style="padding: 40px 20px; text-align:center;">
                <div style="font-size: 50px; margin-bottom: 10px;">💥</div>
                <h3 style="color:var(--danger); margin-bottom: 10px;">LASER OVERLOAD</h3>
                <p style="color:var(--item-desc-color);">The phase misalignment caused a localized thermal explosion. Shrapnel struck your hull!</p>
                <div style="color:var(--danger); font-weight:bold; font-size:20px; margin-top:15px; text-shadow: 0 0 10px rgba(255,85,85,0.5);">-${damage} HULL DAMAGE</div>
            </div>
        `;
        
        if (typeof triggerDamageEffect === 'function') triggerDamageEffect();
        if (typeof advanceGameTime === 'function') advanceGameTime(0.1); // Time passes even if you fail!
        
        // Removed the redundant if (playerHull <= 0) setTimeout triggerGameOver check here!
    }

    actionsEl.innerHTML = `
        <button class="action-button" onclick="cancelMining()">CLOSE</button>
    `;
    
    if (typeof renderUIStats === 'function') renderUIStats();
    if (typeof checkLevelUp === 'function') checkLevelUp();
    if (typeof autoSaveGame === 'function') autoSaveGame();
}

function cancelMining() {
    clearInterval(miningInterval);
    closeGenericModal();
}
