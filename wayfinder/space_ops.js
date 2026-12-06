// --- START OF FILE space_ops.js ---

// ==========================================
// --- INTERNAL SPACE OPS HELPERS ---
// ==========================================

function _opsEscapeHtml(value) {
    if (typeof UI !== 'undefined' && typeof UI.escapeHtml === 'function') return UI.escapeHtml(value);
    return String(value === undefined || value === null ? "" : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function _opsFormat(num) {
    if (typeof formatNumber === 'function') return formatNumber(num);
    return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function _opsSanitizeName(raw, fallback) {
    if (typeof raw !== 'string') return fallback;
    const cleaned = raw.replace(/[<>"'`&]/g, '').replace(/\s+/g, ' ').trim().slice(0, 28);
    return cleaned.length > 0 ? cleaned : fallback;
}

function _opsBearing(dx, dy) {
    if (dx === 0 && dy === 0) return "HERE";
    const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
    const idx = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
    return dirs[(idx + 8) % 8];
}

function _opsHasPerk(perkId) {
    if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
    if (typeof playerPerks === 'undefined' || !playerPerks) return false;
    if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
    if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
    return false;
}

function _opsSafeAddCargo(itemId, qty) {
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

function _opsRefreshBars() {
    if (typeof renderUIStats === 'function') renderUIStats();
    if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
    if (typeof GameBus !== 'undefined') GameBus.emit('UI_REFRESH_REQUESTED');
}

function _getMappedWormholes() {
    const knownWormholes = [];
    if (typeof worldStateDeltas === 'undefined' || !worldStateDeltas) return knownWormholes;

    for (const key in worldStateDeltas) {
        const delta = worldStateDeltas[key];
        if (delta && delta.isDiscoveredWormhole) {
            const coords = key.split('_')[0].split(',');
            const x = parseInt(coords[0], 10);
            const y = parseInt(coords[1], 10);
            if (!isNaN(x) && !isNaN(y)) {
                knownWormholes.push({
                    x,
                    y,
                    name: delta.customName || delta.name || `Anomaly [${x}, ${-y}]`,
                    isStargate: Boolean(delta.isStargate)
                });
            }
        }
    }
    return knownWormholes;
}

// ==========================================
// --- SUBSPACE ROUTING (WORMHOLES & STARGATES) ---
// ==========================================

function traverseWormhole() {
    const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
    const ch = typeof getTileChar === 'function' ? getTileChar(tile) : tile;
    if (ch !== WORMHOLE_CHAR_VAL && ch !== 'Ω') {
        logMessage("No stable wormhole detected at these coordinates.");
        return;
    }

    const curKey = `${playerX},${playerY}`;
    const existingDelta = (typeof worldStateDeltas !== 'undefined' && worldStateDeltas[curKey]) ? worldStateDeltas[curKey] : null;
    const preservedName = (existingDelta && (existingDelta.customName || existingDelta.name)) ||
        (tile && typeof tile === 'object' && (tile.customName || tile.name)) ||
        `Fracture Node [${Math.abs(playerX % 100)}-${Math.abs(playerY % 100)}]`;

    // 1. Register this wormhole/Stargate cleanly WITHOUT overwriting custom names!
    updateWorldState(playerX, playerY, {
        isDiscoveredWormhole: true,
        customName: preservedName,
        isStargate: Boolean((existingDelta && existingDelta.isStargate) || (tile && tile.isStargate) || ch === 'Ω')
    });

    if (typeof unlockLoreEntry === 'function') {
        unlockLoreEntry(ch === 'Ω' ? "TECH_STARGATE_NETWORK" : "PHENOMENON_WORMHOLE");
    }

    // 2. Gather all mapped wormholes & Stargates (sorted: current first, Stargates next, then by distance)
    const knownWormholes = _getMappedWormholes().sort((a, b) => {
        const aCur = (a.x === playerX && a.y === playerY) ? 1 : 0;
        const bCur = (b.x === playerX && b.y === playerY) ? 1 : 0;
        if (aCur !== bCur) return bCur - aCur;
        if (a.isStargate !== b.isStargate) return a.isStargate ? -1 : 1;
        const da = Math.pow(a.x - playerX, 2) + Math.pow(a.y - playerY, 2);
        const db = Math.pow(b.x - playerX, 2) + Math.pow(b.y - playerY, 2);
        return da - db;
    });

    // 3. Open the UI Modal
    openGenericModal("SUBSPACE ROUTING SYSTEM");
    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    if (!listEl || !detailEl || !actionsEl) return;

    listEl.innerHTML = `<div class="trade-list-header" style="color:var(--accent-color); font-size:10px; letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid #333; display:flex; justify-content:space-between;"><span>MAPPED NETWORK</span><span>${knownWormholes.length} NODE${knownWormholes.length === 1 ? '' : 'S'}</span></div>`;

    if (knownWormholes.length <= 1) {
        listEl.innerHTML += `<div style="padding:15px; color:var(--item-desc-color); font-size:12px; line-height:1.5;">No other subspace fractures or Stargates have been mapped yet. Explore the galaxy or deploy a Wormhole Stabilizer to expand your network.</div>`;
    }

    knownWormholes.forEach(wh => {
        const isCurrent = (wh.x === playerX && wh.y === playerY);
        const dx = wh.x - playerX;
        const dy = wh.y - playerY;
        const dist = Math.floor(Math.sqrt(dx * dx + dy * dy));
        const bearing = _opsBearing(dx, dy);

        const row = document.createElement('div');
        row.className = 'trade-item-row';
        row.style.cursor = isCurrent ? 'default' : 'pointer';
        row.style.opacity = isCurrent ? '0.7' : '1';
        if (wh.isStargate) row.style.borderLeft = '3px solid var(--gold-text)';

        const tagHtml = wh.isStargate
            ? `<span style="color:var(--success); font-size:9px; margin-left:4px;">[STARGATE · 0% RISK]</span>`
            : '';

        row.innerHTML = `
            <div style="display:flex; flex-direction:column; gap: 4px;">
                <span style="color:${isCurrent ? 'var(--accent-color)' : (wh.isStargate ? 'var(--gold-text)' : '#FFB800')}; font-weight:bold; font-size:12px;">${wh.isStargate ? 'Ω ' : '🌀 '}${_opsEscapeHtml(wh.name)}${tagHtml}</span>
                <span style="color:var(--item-desc-color); font-size:10px;">${isCurrent ? 'CURRENT LOCATION' : `[${wh.x}, ${-wh.y}] · ${dist}ly ${bearing}`}</span>
            </div>
        `;

        if (!isCurrent) {
            row.onclick = () => showWormholeDetails(wh, dist);
        }
        listEl.appendChild(row);
    });

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 30px 20px;">
            <div style="font-size:56px; margin-bottom:14px; filter: drop-shadow(0 0 15px #FFB800); opacity:0.85;">${ch === 'Ω' ? '🌌' : '🌀'}</div>
            <h3 style="color:#FFB800; margin:0 0 6px 0;">${_opsEscapeHtml(preservedName.toUpperCase())}</h3>
            <div style="font-size:10px; color:var(--accent-color); letter-spacing:1.5px; margin-bottom:14px;">
                ${ch === 'Ω' ? 'STABILIZED PLAYER STARGATE' : 'NATURAL SUBSPACE FRACTURE'} · [${playerX}, ${-playerY}]
            </div>
            <p style="color:var(--item-desc-color); font-size:13px; line-height:1.55;">
                Select a mapped subspace node on the left to initiate high-velocity transit. Natural wormholes carry distance-based turbulence unless stabilized into Stargates (Ω) or navigated with the Hyper-Lane Mapper perk.
            </p>
        </div>
    `;

    const isNaturalWormhole = ch === WORMHOLE_CHAR_VAL;
    const wildFuelCost = typeof WORMHOLE_TRAVEL_FUEL_COST !== 'undefined' ? WORMHOLE_TRAVEL_FUEL_COST : 20;
    const canWildJump = playerFuel >= wildFuelCost;
    const wildJumpBtn = isNaturalWormhole
        ? `<button class="action-button" ${!canWildJump ? 'disabled' : ''} style="border-color:#9933FF; color:#DDA0DD;" onclick="closeGenericModal(); if(typeof traverseRandomWormhole === 'function') traverseRandomWormhole();">
               🌀 WILD JUMP — UNCHARTED EXIT (${wildFuelCost} Fuel)
           </button>`
        : '';

    actionsEl.innerHTML = `
        <button class="action-button" style="border-color:var(--accent-color); color:var(--accent-color);" onclick="SpaceOpsUtils.renameWormhole(${playerX}, ${playerY})">✏️ RENAME CURRENT NODE</button>
        ${wildJumpBtn}
        <button class="action-button full-width-btn" onclick="closeGenericModal()">ABORT JUMP</button>
    `;
}

function renameWormholeNode(x, y) {
    const key = `${x},${y}`;
    const delta = (typeof worldStateDeltas !== 'undefined' && worldStateDeltas[key]) ? worldStateDeltas[key] : null;
    if (!delta || !delta.isDiscoveredWormhole) return;

    const currentName = delta.customName || delta.name || `Fracture Node [${Math.abs(x % 100)}-${Math.abs(y % 100)}]`;
    const raw = prompt("Rename subspace node (max 28 chars):", currentName);
    if (raw === null) return;

    const cleaned = _opsSanitizeName(raw, currentName);
    updateWorldState(x, y, { customName: cleaned, name: cleaned });
    if (typeof soundManager !== 'undefined') soundManager.playUIClick();
    if (typeof showToast === 'function') showToast("NODE RENAMED", "success");
    if (typeof autoSaveGame === 'function') autoSaveGame();
    traverseWormhole();
}

function showWormholeDetails(targetWh, distance) {
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    if (!detailEl || !actionsEl || !targetWh) return;

    const fuelCost = Math.floor(15 + (distance * 0.05));
    const canAfford = playerFuel >= fuelCost;
    const damageRisk = targetWh.isStargate ? 0 : Math.min(75, Math.floor(5 + (distance * 0.02)));
    const bearing = _opsBearing(targetWh.x - playerX, targetWh.y - playerY);

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 20px;">
            <div style="font-size:10px; color:#FFB800; letter-spacing:2px; margin-bottom:5px;">TARGET LOCK ESTABLISHED</div>
            <h3 style="color:var(--item-name-color); margin:0 0 15px 0; letter-spacing: 1px;">${_opsEscapeHtml(targetWh.name)}</h3>
            
            <div style="position:relative; display:inline-block; margin-bottom: 18px;">
                <div style="font-size:56px; filter: drop-shadow(0 0 20px #FFB800);">${targetWh.isStargate ? '🌌' : '🌀'}</div>
            </div>

            <div class="trade-math-area" style="text-align:left; background:rgba(0,0,0,0.5);">
                <div class="trade-stat-row">
                    <span>Destination:</span> 
                    <span style="color:var(--accent-color); font-weight:bold;">[${targetWh.x}, ${-targetWh.y}] (${distance}ly ${bearing})</span>
                </div>
                <div class="trade-stat-row">
                    <span>Node Type:</span>
                    <span style="color:${targetWh.isStargate ? 'var(--gold-text)' : '#FFB800'}; font-weight:bold;">${targetWh.isStargate ? 'Stabilized Stargate (Ω)' : 'Natural Fracture (W)'}</span>
                </div>
                <div class="trade-stat-row">
                    <span>Fuel Requirement:</span> 
                    <span style="color:${canAfford ? 'var(--success)' : 'var(--danger)'}; font-weight:bold;">${fuelCost} Units</span>
                </div>
                <div class="trade-stat-row" style="margin-top: 10px; border-top: 1px dashed #333; padding-top: 10px;">
                    <span>Structural Risk:</span> 
                    <span style="color:${damageRisk === 0 ? 'var(--success)' : 'var(--warning)'}; font-weight:bold;">${damageRisk === 0 ? '0% (STABILIZED)' : `${damageRisk}% Chance of Damage`}</span>
                </div>
            </div>
        </div>
    `;

    if (canAfford) {
        actionsEl.innerHTML = `
            <button class="action-button" style="border-color:#FFB800; color:#FFB800; box-shadow: 0 0 15px rgba(255, 184, 0, 0.3);" onclick="executeWormholeJump(${targetWh.x}, ${targetWh.y}, ${fuelCost}, ${damageRisk})">
                INITIATE JUMP (${fuelCost} Fuel)
            </button>
            <button class="action-button" onclick="traverseWormhole()">CANCEL</button>
        `;
    } else {
        actionsEl.innerHTML = `
            <button class="action-button danger-btn" disabled>INSUFFICIENT FUEL (${fuelCost} Required)</button>
            <button class="action-button" onclick="traverseWormhole()">BACK</button>
        `;
    }
}

function executeWormholeJump(targetX, targetY, fuelCost, damageRisk) {
    const safeFuelCost = Math.max(0, Number(fuelCost) || 0);
    if (playerFuel < safeFuelCost) {
        if (typeof showToast === 'function') showToast("INSUFFICIENT FUEL", "error");
        if (typeof soundManager !== 'undefined') soundManager.playError();
        return;
    }

    playerFuel = Math.max(0, Math.round((playerFuel - safeFuelCost) * 10) / 10);

    // 1. Close the wormhole modal BEFORE damage/tick so Death/Combat/Encounter UI stays intact
    if (typeof closeGenericModal === 'function') closeGenericModal();

    // 2. Resolve structural damage before moving
    let damageLog = "";
    if (Math.random() * 100 < damageRisk) {
        const dmg = Math.floor(Math.random() * 25) + 10;
        damageLog = `<br><span style="color:var(--danger)">Subspace turbulence caused ${dmg} hull damage!</span>`;
        if (typeof GameBus !== 'undefined') GameBus.emit('HULL_DAMAGED', { amount: dmg, reason: "Wormhole Collapse" });
        else playerHull -= dmg;

        if (playerHull <= 0) return;
    } else {
        damageLog = `<br><span style="color:var(--success)">Transit completed with zero structural anomalies.</span>`;
    }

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

    const jumpXP = typeof XP_WORMHOLE_TRAVERSE !== 'undefined' ? XP_WORMHOLE_TRAVERSE : 15;
    if (typeof playerXP !== 'undefined') playerXP += jumpXP;

    if (typeof soundManager !== 'undefined') soundManager.playWarp();
    if (typeof showToast === 'function') showToast("SUBSPACE JUMP COMPLETE", "warning");
    logMessage(`<span style="color:#FFB800">[ SUBSPACE TRANSIT ] Arrived at [${targetX}, ${-targetY}] (+${jumpXP} XP).</span>${damageLog}`);

    // 5. Progress Time — abort map takeover if tick triggered Death, Combat, or an Encounter
    const interrupted = typeof processGameTick === 'function' ? processGameTick(0.5, true) : false;
    if (playerHull <= 0 || interrupted) {
        if (typeof renderUIStats === 'function') renderUIStats();
        return;
    }

    const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
    if (!leveledUp) {
        if (typeof changeGameState === 'function') changeGameState(GAME_STATES.GALACTIC_MAP);
        if (typeof handleInteraction === 'function') handleInteraction();
        if (typeof render === 'function') render();
    }
    if (typeof renderUIStats === 'function') renderUIStats();
    if (typeof autoSaveGame === 'function') autoSaveGame();

    if (typeof lastInputTime !== 'undefined') {
        lastInputTime = Date.now() + 400;
    }
}

// ==========================================
// --- PLAYER OUTPOST MANAGEMENT UI ---
// ==========================================

function openPlayerOutpost(location) {
    if (!location || typeof openGenericModal !== 'function') return;

    const safeName = _opsEscapeHtml(location.name || "Waystation");
    openGenericModal(`OUTPOST: ${(location.name || "Waystation").toUpperCase()}`);

    const detailEl = document.getElementById('genericDetailContent');
    const listEl = document.getElementById('genericModalList');
    const actionsEl = document.getElementById('genericModalActions');
    if (!detailEl || !listEl || !actionsEl) return;

    const ox = location.x ?? (typeof playerX !== 'undefined' ? playerX : 0);
    const oy = location.y ?? (typeof playerY !== 'undefined' ? playerY : 0);

    const deltaKey = `${ox},${oy}`;
    if (typeof worldStateDeltas !== 'undefined' && worldStateDeltas[deltaKey] && typeof worldStateDeltas[deltaKey].treasury === 'number') {
        location.treasury = worldStateDeltas[deltaKey].treasury;
    }

    const tier = location.outpostTier || 1;
    let tierName = "CLASS-1 WAYSTATION";
    if (tier === 2) tierName = "CLASS-2 TRADE HUB";
    if (tier === 3) tierName = "CLASS-3 FORTRESS";

    const tollRangeText = `${15 * tier}–${40 * tier}c / 10 SD`;

    // Check nearby hostiles for Tier 3 defense turret telemetry
    let hostilesInPerimeter = 0;
    if (typeof activeEnemies !== 'undefined' && Array.isArray(activeEnemies)) {
        hostilesInPerimeter = activeEnemies.filter(e =>
            e && !e.isProbe && !e.isLegendary && !e.isBoss &&
            Math.max(Math.abs(e.x - ox), Math.abs(e.y - oy)) <= 5
        ).length;
    }

    let featuresHtml = `
        <span style="color:var(--success);">[ ONLINE ] Automated Toll Collection (${tollRangeText})</span><br>
        <span style="color:var(--success);">[ ONLINE ] Shield Emitter Grid &amp; Owner Drydock</span><br>
    `;
    if (tier >= 2) featuresHtml += `<span style="color:var(--success);">[ ONLINE ] Trading Marketplace</span><br>`;
    else featuresHtml += `<span style="color:#666;">[ OFFLINE ] Trading Marketplace (Requires Tier 2)</span><br>`;

    if (tier >= 3) {
        featuresHtml += `<span style="color:var(--danger); font-weight:bold;">[ ONLINE ] Automated Defense Turrets (${hostilesInPerimeter} Hostile${hostilesInPerimeter === 1 ? '' : 's'} in 5u range)</span><br>`;
    } else {
        featuresHtml += `<span style="color:#666;">[ OFFLINE ] Defense Turrets (Requires Tier 3)</span><br>`;
    }

    listEl.innerHTML = `
        <div style="padding:15px;">
            <h4 style="color:var(--accent-color); margin-top:0; letter-spacing:1px;">FACILITIES</h4>
            <p style="font-size:12px; color:var(--item-desc-color); line-height:1.5;">
                This is a ${tierName} at [${ox}, ${-oy}]. As station owner, you enjoy discounted fuel (0.75c/u) and hull welding (3c/HP).
            </p>
            <div style="margin-top:14px; font-size:11px; line-height: 1.85; background:rgba(0,0,0,0.3); border: 1px solid #333; padding: 14px; border-radius: 4px;">
                ${featuresHtml}
            </div>
        </div>
    `;

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 16px;">
            <div style="font-size:48px; margin-bottom:8px; color:var(--accent-color); filter: drop-shadow(0 0 10px rgba(0,224,224,0.3));">🛰️</div>
            <h3 style="color:var(--accent-color); margin:0 0 6px 0; cursor:pointer;" onclick="SpaceOpsUtils.renameOutpost(${ox}, ${oy})" title="Click to rename Waystation">
                ${safeName.toUpperCase()} <span style="font-size:13px; opacity:0.7;">✏️</span>
            </h3>
            
            <div style="display:inline-block; border:1px solid var(--accent-color); padding:4px 8px; border-radius:2px; font-size:10px; color:var(--accent-color); letter-spacing:2px; margin-bottom: 16px;">
                ${tierName}
            </div>

            <div style="background: rgba(0,0,0,0.4); border: 1px solid var(--border-color); padding: 14px; border-radius: 4px; text-align: left;">
                <div style="color:var(--gold-text); font-size:10px; font-weight:bold; letter-spacing:1px; border-bottom: 1px dashed #333; padding-bottom: 5px; margin-bottom: 10px;">FINANCIAL LEDGER</div>
                
                <div style="display:flex; justify-content:space-between; color:var(--text-color); font-size:14px; margin-bottom:10px;">
                    <span>Collected Tolls:</span> 
                    <span style="color:var(--gold-text); font-weight:bold;">${_opsFormat(location.treasury || 0)}c</span>
                </div>
                <p style="font-size:11px; color:var(--item-desc-color); margin:0; font-style:italic;">Automated beacons collect transit fees from independent haulers passing through this sector every 10 Stardates.</p>
            </div>
        </div>
    `;

    // Owner Drydock Quotes
    const missingFuel = Math.ceil(Math.max(0, (typeof MAX_FUEL !== 'undefined' ? MAX_FUEL : 220) - (typeof playerFuel !== 'undefined' ? playerFuel : 0)));
    const fuelCost = Math.ceil(missingFuel * 0.75);
    const missingHull = Math.ceil(Math.max(0, (typeof MAX_PLAYER_HULL !== 'undefined' ? MAX_PLAYER_HULL : 100) - (typeof playerHull !== 'undefined' ? playerHull : 100)));
    const repairCost = missingHull * 3;
    const curWepId = (typeof playerShip !== 'undefined' && playerShip.components) ? playerShip.components.weapon : null;
    const curWep = (typeof COMPONENTS_DATABASE !== 'undefined' && curWepId) ? COMPONENTS_DATABASE[curWepId] : null;
    const needsAmmo = Boolean(curWep && curWep.stats && curWep.stats.maxAmmo && (playerShip.ammo[curWepId] || 0) < curWep.stats.maxAmmo);

    let btnHtml = `
        <div style="display:flex; gap:8px; margin-bottom:8px;">
            <button class="action-button" ${missingFuel <= 0 || playerCredits < fuelCost ? 'disabled' : ''} style="flex:1; margin:0; padding:8px 5px; font-size:10px; border-color:var(--accent-color); color:var(--accent-color);" onclick="SpaceOpsUtils.outpostRefuel(${ox}, ${oy})">
                ⛽ ${missingFuel > 0 ? `REFUEL (${_opsFormat(fuelCost)}c)` : 'FUEL 100%'}
            </button>
            <button class="action-button" ${(missingHull <= 0 && !needsAmmo) || (missingHull > 0 && playerCredits < repairCost) ? 'disabled' : ''} style="flex:1; margin:0; padding:8px 5px; font-size:10px; border-color:var(--warning); color:var(--warning);" onclick="SpaceOpsUtils.outpostRepair(${ox}, ${oy})">
                🔧 ${missingHull > 0 ? `REPAIR (${_opsFormat(repairCost)}c)` : (needsAmmo ? 'REARM FREE' : 'HULL 100%')}
            </button>
        </div>
    `;

    if (location.treasury > 0) {
        btnHtml += `<button class="action-button" onclick="collectOutpostTolls(${ox}, ${oy})" style="border-color:var(--gold-text); color:var(--gold-text); box-shadow: 0 0 15px rgba(255,215,0,0.2);">COLLECT TOLLS (${_opsFormat(location.treasury)}c)</button>`;
    }

    if (tier >= 2) {
        btnHtml += `<button class="action-button" onclick="openTradeModal('buy')" style="border-color:var(--accent-color); color:var(--accent-color);">ACCESS MARKETPLACE</button>`;
    }

    const alloyHave = (typeof playerCargo !== 'undefined' && playerCargo['REFINED_ALLOY']) ? playerCargo['REFINED_ALLOY'] : 0;
    const techHave = (typeof playerCargo !== 'undefined' && playerCargo['TECH_PARTS']) ? playerCargo['TECH_PARTS'] : 0;
    const lensHave = (typeof playerCargo !== 'undefined' && playerCargo['QUANTUM_LENS']) ? playerCargo['QUANTUM_LENS'] : 0;

    if (tier === 1) {
        const canUpgrade = alloyHave >= 10 && techHave >= 15;
        btnHtml += `<button class="action-button" ${!canUpgrade ? 'disabled' : ''} style="${canUpgrade ? 'border-color:var(--success); color:var(--success);' : ''}" onclick="executeOutpostUpgrade(${ox}, ${oy}, 2)">
            UPGRADE TO TIER 2 (Alloy ${alloyHave}/10, Tech ${techHave}/15)
        </button>`;
    } else if (tier === 2) {
        const canUpgrade = lensHave >= 2 && alloyHave >= 20;
        btnHtml += `<button class="action-button" ${!canUpgrade ? 'disabled' : ''} style="${canUpgrade ? 'border-color:var(--danger); color:var(--danger); box-shadow: 0 0 10px rgba(255,0,0,0.3);' : ''}" onclick="executeOutpostUpgrade(${ox}, ${oy}, 3)">
            UPGRADE TO TIER 3 FORTRESS (Lens ${lensHave}/2, Alloy ${alloyHave}/20)
        </button>`;
    } else {
        btnHtml += `<button class="action-button" disabled style="opacity:0.5;">STATION AT MAXIMUM CAPACITY</button>`;
    }

    btnHtml += `<button class="action-button" onclick="closeGenericModal(); handleInteraction();" style="margin-top:8px;">UNDOCK</button>`;
    actionsEl.innerHTML = btnHtml;
}

function renamePlayerOutpost(x, y) {
    const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(x, y) : null;
    if (!tile || !tile.isPlayerOwned) return;

    const raw = prompt("Rename your Waystation (max 28 chars):", tile.name || "Outpost");
    if (raw === null) return;

    const cleaned = _opsSanitizeName(raw, tile.name || "Outpost");
    tile.name = cleaned;
    updateWorldState(x, y, { name: cleaned });
    if (typeof soundManager !== 'undefined') soundManager.playUIClick();
    if (typeof showToast === 'function') showToast("WAYSTATION RENAMED", "success");
    if (typeof autoSaveGame === 'function') autoSaveGame();
    openPlayerOutpost(tile);
}

function outpostOwnerRefuel(x, y) {
    const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(x, y) : null;
    if (!tile || !tile.isPlayerOwned) return;

    const missing = Math.ceil(Math.max(0, MAX_FUEL - playerFuel));
    if (missing <= 0) return;
    const cost = Math.ceil(missing * 0.75);
    if (playerCredits < cost) {
        if (typeof showToast === 'function') showToast("INSUFFICIENT CREDITS", "error");
        if (typeof soundManager !== 'undefined') soundManager.playError();
        return;
    }

    playerCredits -= cost;
    playerFuel = MAX_FUEL;
    if (typeof soundManager !== 'undefined') soundManager.playBuy();
    if (typeof showToast === 'function') showToast(`REFUELED (-${_opsFormat(cost)}c)`, "success");
    logMessage(`<span style="color:var(--accent-color)">[ WAYSTATION ]</span> Topped off hydrogen reserves at owner discount (-${_opsFormat(cost)}c).`);
    _opsRefreshBars();
    if (typeof autoSaveGame === 'function') autoSaveGame();
    openPlayerOutpost(tile);
}

function outpostOwnerRepair(x, y) {
    const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(x, y) : null;
    if (!tile || !tile.isPlayerOwned) return;

    let rearmed = false;
    const curWepId = (typeof playerShip !== 'undefined' && playerShip.components) ? playerShip.components.weapon : null;
    const curWep = (typeof COMPONENTS_DATABASE !== 'undefined' && curWepId) ? COMPONENTS_DATABASE[curWepId] : null;
    if (curWep && curWep.stats && curWep.stats.maxAmmo && (playerShip.ammo[curWepId] || 0) < curWep.stats.maxAmmo) {
        playerShip.ammo[curWepId] = curWep.stats.maxAmmo;
        rearmed = true;
    }

    const missingHull = Math.ceil(Math.max(0, MAX_PLAYER_HULL - playerHull));
    const cost = missingHull * 3;

    if (missingHull > 0) {
        if (playerCredits < cost) {
            if (typeof showToast === 'function') showToast("INSUFFICIENT CREDITS", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }
        playerCredits -= cost;
        playerHull = MAX_PLAYER_HULL;
        logMessage(`<span style="color:var(--success)">[ WAYSTATION ]</span> Automated drydock restored hull to 100% at owner rate (-${_opsFormat(cost)}c)${rearmed ? ' &amp; reloaded ordnance' : ''}.`);
        if (typeof showToast === 'function') showToast("HULL REPAIRED", "success");
    } else if (rearmed) {
        logMessage("<span style='color:var(--success)'>[ WAYSTATION ]</span> Reloaded ship ordnance magazines from station reserves.");
        if (typeof showToast === 'function') showToast("ORDNANCE RELOADED", "success");
    } else {
        return;
    }

    if (typeof soundManager !== 'undefined') soundManager.playRepair ? soundManager.playRepair() : soundManager.playBuy();
    _opsRefreshBars();
    if (typeof autoSaveGame === 'function') autoSaveGame();
    openPlayerOutpost(tile);
}

function executeOutpostUpgrade(x, y, newTier) {
    const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(x, y) : null;
    if (!tile || !tile.isPlayerOwned) return;

    const currentTier = tile.outpostTier || 1;
    if (newTier <= currentTier) return;

    if (newTier === 2) {
        if ((playerCargo['REFINED_ALLOY'] || 0) < 10 || (playerCargo['TECH_PARTS'] || 0) < 15) {
            if (typeof showToast === 'function') showToast("INSUFFICIENT MATERIALS", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }
        playerCargo['REFINED_ALLOY'] -= 10;
        if (playerCargo['REFINED_ALLOY'] <= 0) {
            delete playerCargo['REFINED_ALLOY'];
            if (window.playerCargoCostBasis) delete window.playerCargoCostBasis['REFINED_ALLOY'];
        }
        playerCargo['TECH_PARTS'] -= 15;
        if (playerCargo['TECH_PARTS'] <= 0) {
            delete playerCargo['TECH_PARTS'];
            if (window.playerCargoCostBasis) delete window.playerCargoCostBasis['TECH_PARTS'];
        }

        updateWorldState(x, y, {
            outpostTier: 2,
            char: 'H',
            sells: [
                { id: "FUEL_CELLS", priceMod: 1.0, stock: 50 },
                { id: "MEDICAL_SUPPLIES", priceMod: 1.1, stock: 10 },
                { id: "NANO_REPAIR_KIT", priceMod: 1.0, stock: 5 }
            ],
            buys: [
                { id: "MINERALS", priceMod: 0.85, stock: 100 },
                { id: "RARE_METALS", priceMod: 1.15, stock: 25 },
                { id: "TECH_PARTS", priceMod: 0.95, stock: 50 }
            ]
        });

        logMessage(`<span style="color:var(--success)">[ UPGRADE COMPLETE ] ${_opsEscapeHtml(tile.name)} expanded to a Class-2 Trade Hub! Marketplace online.</span>`);
    } else if (newTier === 3) {
        if ((playerCargo['QUANTUM_LENS'] || 0) < 2 || (playerCargo['REFINED_ALLOY'] || 0) < 20) {
            if (typeof showToast === 'function') showToast("INSUFFICIENT MATERIALS", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }
        playerCargo['QUANTUM_LENS'] -= 2;
        if (playerCargo['QUANTUM_LENS'] <= 0) {
            delete playerCargo['QUANTUM_LENS'];
            if (window.playerCargoCostBasis) delete window.playerCargoCostBasis['QUANTUM_LENS'];
        }
        playerCargo['REFINED_ALLOY'] -= 20;
        if (playerCargo['REFINED_ALLOY'] <= 0) {
            delete playerCargo['REFINED_ALLOY'];
            if (window.playerCargoCostBasis) delete window.playerCargoCostBasis['REFINED_ALLOY'];
        }

        updateWorldState(x, y, { outpostTier: 3 });
        if (typeof addMilestone === 'function') {
            addMilestone(`Fortified player waystation '${tile.name}' into a Class-3 Defense Fortress.`);
        }
        logMessage(`<span style="color:var(--danger); font-weight:bold;">[ UPGRADE COMPLETE ] ${_opsEscapeHtml(tile.name)} Fortress systems online. Automated defense turrets will now engage hostiles within 5 units!</span>`);
    }

    if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
    if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
    if (typeof showToast === 'function') showToast("STATION UPGRADED", "success");

    _opsRefreshBars();
    if (typeof render === 'function') render();

    openPlayerOutpost(tile);
    if (typeof autoSaveGame === 'function') autoSaveGame();
}

function collectOutpostTolls(x, y) {
    const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(x, y) : null;
    if (!tile || !tile.treasury || tile.treasury <= 0) return;

    const collected = tile.treasury;
    playerCredits += collected;

    tile.treasury = 0;
    updateWorldState(x, y, { treasury: 0 });

    logMessage(`<span style="color:var(--success)">[ OUTPOST ] Transferred ${_opsFormat(collected)}c in collected tolls to your ship's ledger.</span>`);
    if (typeof showToast === 'function') showToast(`COLLECTED ${_opsFormat(collected)}c`, "success");
    if (typeof soundManager !== 'undefined') soundManager.playBuy();

    _opsRefreshBars();
    openPlayerOutpost(tile);
    if (typeof autoSaveGame === 'function') autoSaveGame();
}

// ==========================================
// --- AUTOMATED MINING DRONES ---
// ==========================================

function deployMiningDrone() {
    if (currentGameState !== GAME_STATES.GALACTIC_MAP) {
        if (typeof showToast === 'function') showToast("MUST BE IN DEEP SPACE", "error");
        return false;
    }

    if (typeof activePlayerDrones !== 'undefined' && activePlayerDrones.length >= 3) {
        if (typeof showToast === 'function') showToast("MAX 3 ACTIVE DRONES DEPLOYED", "warning");
        return false;
    }

    // 1. Scan for the nearest unclaimed, un-mined asteroid (up to 15 tiles away)
    let targetAsteroid = null;
    let shortestDist = Infinity;

    for (let dy = -15; dy <= 15; dy++) {
        for (let dx = -15; dx <= 15; dx++) {
            const tx = playerX + dx;
            const ty = playerY + dy;
            const tile = chunkManager.getTile(tx, ty);
            if (getTileChar(tile) === ASTEROID_CHAR_VAL && !tile.minedThisVisit && !tile.mined) {
                // Prevent two drones from double-claiming the same asteroid
                const alreadyClaimed = activePlayerDrones.some(d => d && d.targetX === tx && d.targetY === ty);
                if (alreadyClaimed) continue;

                const dist = Math.abs(dx) + Math.abs(dy);
                if (dist < shortestDist) {
                    shortestDist = dist;
                    targetAsteroid = { x: tx, y: ty, tile: tile };
                }
            }
        }
    }

    if (!targetAsteroid) {
        logMessage("<span style='color:var(--warning)'>[ DRONE ERROR ] No viable, unclaimed asteroids detected within 15 tiles.</span>");
        if (typeof showToast === 'function') showToast("NO ASTEROIDS IN RANGE", "error");
        return false;
    }

    // 2. Launch the drone
    activePlayerDrones.push({
        x: playerX,
        y: playerY,
        targetX: targetAsteroid.x,
        targetY: targetAsteroid.y,
        state: 'OUTBOUND',
        payload: 0,
        bonusItemId: null,
        bonusQty: 0,
        targetTile: targetAsteroid.tile,
        waitTimer: 0
    });

    logMessage(`<span style="color:var(--success); font-weight:bold;">[ DRONE LAUNCHED ] Auto-Miner deployed. Intercepting asteroid at [${targetAsteroid.x}, ${-targetAsteroid.y}].</span>`);
    if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();

    if (typeof closeGenericModal === 'function') closeGenericModal();
    return true;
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

        if (drone.state === 'OUTBOUND') {
            if (drone.x < drone.targetX) drone.x++; else if (drone.x > drone.targetX) drone.x--;
            if (drone.y < drone.targetY) drone.y++; else if (drone.y > drone.targetY) drone.y--;

            if (typeof spawnParticles === 'function') spawnParticles(drone.x, drone.y, 'thruster');

            if (drone.x === drone.targetX && drone.y === drone.targetY) {
                drone.state = 'MINING';
                drone.waitTimer = 3;
            }
        } else if (drone.state === 'MINING') {
            drone.waitTimer--;
            if (typeof spawnParticles === 'function') spawnParticles(drone.x, drone.y, 'mining');

            if (drone.waitTimer <= 0) {
                const distFromSol = Math.sqrt((drone.x * drone.x) + (drone.y * drone.y));
                const deepBonus = Math.min(10, Math.floor(distFromSol / 350));
                const perkBonus = _opsHasPerk('DEEP_CORE_MINING') ? 4 : 0;

                drone.payload = 15 + Math.floor(Math.random() * 15) + deepBonus + perkBonus;

                // 25% chance (higher in deep space) to extract Rare Metals or Platinum Ore
                const rareChance = Math.min(0.45, 0.25 + (distFromSol / 6000));
                if (Math.random() < rareChance) {
                    drone.bonusItemId = Math.random() < 0.55 ? 'RARE_METALS' : 'PLATINUM_ORE';
                    drone.bonusQty = 1 + Math.floor(Math.random() * 2);
                }

                // Deplete the asteroid on the live chunk AND persistent delta
                const liveTile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(drone.x, drone.y) : drone.targetTile;
                if (liveTile && typeof liveTile === 'object') {
                    liveTile.mined = true;
                    liveTile.minedThisVisit = true;
                }
                updateWorldState(drone.x, drone.y, { mined: true, minedThisVisit: true, lastInteraction: currentGameDate });

                drone.state = 'INBOUND';
            }
        } else if (drone.state === 'INBOUND') {
            if (drone.x < playerX) drone.x++; else if (drone.x > playerX) drone.x--;
            if (drone.y < playerY) drone.y++; else if (drone.y > playerY) drone.y--;

            if (typeof spawnParticles === 'function') spawnParticles(drone.x, drone.y, 'thruster');

            if (drone.x === playerX && drone.y === playerY) {
                const addedMinerals = _opsSafeAddCargo('MINERALS', drone.payload);
                const addedRare = (drone.bonusItemId && drone.bonusQty > 0)
                    ? _opsSafeAddCargo(drone.bonusItemId, drone.bonusQty)
                    : 0;

                if (addedMinerals > 0 || addedRare > 0) {
                    const parts = [];
                    if (addedMinerals > 0) parts.push(`${addedMinerals}x Minerals`);
                    if (addedRare > 0 && typeof COMMODITIES !== 'undefined' && COMMODITIES[drone.bonusItemId]) {
                        parts.push(`<span style="color:var(--gold-text)">${addedRare}x ${_opsEscapeHtml(COMMODITIES[drone.bonusItemId].name)}</span>`);
                    }
                    const xpGain = 15;
                    if (typeof playerXP !== 'undefined') playerXP += xpGain;
                    logMessage(`<span style="color:var(--success); font-weight:bold;">[ DRONE RECOVERED ]</span> Auto-Miner returned with ${parts.join(' &amp; ')} (+${xpGain} XP)!`);
                    if (typeof soundManager !== 'undefined') soundManager.playGain();
                    if (typeof checkLevelUp === 'function') checkLevelUp();
                } else {
                    logMessage("<span style='color:var(--danger)'>[ DRONE RECOVERED ] Cargo hold full! Drone jettisoned its payload before docking.</span>");
                }

                activePlayerDrones.splice(i, 1);
            }
        }
    }
}

// ==========================================
// --- PUBLIC EXPANDABILITY API ---
// ==========================================

window.SpaceOpsUtils = {
    getWormholeNetwork: _getMappedWormholes,
    renameWormhole: renameWormholeNode,
    renameOutpost: renamePlayerOutpost,
    outpostRefuel: outpostOwnerRefuel,
    outpostRepair: outpostOwnerRepair,
    getPlayerOutposts: () => {
        const list = [];
        if (typeof worldStateDeltas === 'undefined' || !worldStateDeltas) return list;
        for (const key in worldStateDeltas) {
            const d = worldStateDeltas[key];
            if (d && d.isPlayerOwned && d.isTinyOutpost) {
                const coords = key.split('_')[0].split(',').map(Number);
                list.push({
                    x: !isNaN(coords[0]) ? coords[0] : (d.x || 0),
                    y: !isNaN(coords[1]) ? coords[1] : (d.y || 0),
                    name: d.name || "Waystation",
                    tier: d.outpostTier || 1,
                    treasury: d.treasury || 0
                });
            }
        }
        return list;
    },
    getActiveDrones: () => (typeof activePlayerDrones !== 'undefined' && Array.isArray(activePlayerDrones))
        ? activePlayerDrones.map(d => ({ x: d.x, y: d.y, targetX: d.targetX, targetY: d.targetY, state: d.state, payload: d.payload }))
        : []
};

// --- END OF FILE space_ops.js ---
