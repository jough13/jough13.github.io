// --- START OF FILE legendaries.js ---

// ==========================================
// --- LEGENDARY BOUNTIES & EXOTIC LOOT (V2) ---
// ==========================================

function _legEscapeHtml(value) {
    if (typeof UI !== 'undefined' && typeof UI.escapeHtml === 'function') {
        return UI.escapeHtml(value);
    }
    return String(value === undefined || value === null ? "" : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function _legFormat(num) {
    if (typeof formatNumber === 'function') return formatNumber(num);
    return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

// Helper to safely register a non-enumerable Boss ship class (never leaks into random pirate rolls)
function _registerBossShipClass(key, def) {
    if (typeof PIRATE_SHIP_CLASSES === 'undefined' || !key || !def) return;
    const normalized = { id: key, weight: 0, isBoss: true, ...def };
    Object.defineProperty(PIRATE_SHIP_CLASSES, key, {
        value: normalized,
        enumerable: false,
        writable: true,
        configurable: true
    });
}

// Helper to safely register a hardwired exotic weapon prototype
function _registerExoticWeapon(key, def) {
    if (typeof COMPONENTS_DATABASE === 'undefined' || !key || !def) return;
    COMPONENTS_DATABASE[key] = {
        id: key,
        type: "weapon",
        slot: "weapon",
        cost: 999999,
        ...def
    };
}

// 1. Register Exotic Weapons & Non-Enumerable Boss Ships
_registerExoticWeapon('WEAPON_SINGULARITY_CANNON', {
    name: "Singularity Cannon",
    manufacturer: "UNKNOWN",
    description: "Fires localized micro-black holes. Devastating hull damage. Prototype hardwired to ship.",
    stats: { damage: 85, hitChance: 0.85, critChance: 0.20, maxAmmo: 8 }
});
_registerExoticWeapon('WEAPON_VOID_BEAM', {
    name: "K'tharr Void-Beam",
    manufacturer: "KTHARR",
    description: "An experimental continuous beam weapon stolen by the Cartel. Melts shields instantly.",
    stats: { damage: 45, hitChance: 0.95, critChance: 0.12, vsShieldBonus: 50, maxAmmo: 12 }
});
_registerExoticWeapon('WEAPON_NIGHTREAVER_PHASER', {
    name: "Nightreaver Phase-Lance",
    manufacturer: "ECLIPSE",
    description: "Captain Voidfang's bespoke phase-shifted ambush emitter. Razor-sharp accuracy, lethal crits, and suppressed radar emissions (-20% Signature).",
    stats: { damage: 58, hitChance: 0.92, critChance: 0.25, signatureMod: -0.20, maxAmmo: 10 }
});
_registerExoticWeapon('WEAPON_MAGMA_SIEGE_DRIVER', {
    name: "Karak-Tor Magma Driver",
    manufacturer: "KTHARR",
    description: "Spinal volcanic rail-mortar ripped from Blood-Admiral Kra'vos's dreadnought. Catastrophic kinetic impact and reinforced recoil bulkheads (+25 Hull).",
    stats: { damage: 95, hitChance: 0.78, critChance: 0.30, hullBonus: 25, maxAmmo: 6 }
});
_registerExoticWeapon('WEAPON_FIRST_CHORD_EMITTER', {
    name: "First Chord Resonance Array",
    manufacturer: "UNKNOWN",
    description: "Precursor-linked harmonic projector salvaged from Archon-0. Draws zero-point ambient energy (unlimited shots) with pinpoint shield-shredding precision.",
    stats: { damage: 70, hitChance: 0.96, critChance: 0.25, vsShieldBonus: 40 }
});

_registerBossShipClass('BOSS_VOSS', {
    name: "The Butcher's Blade",
    baseHull: 400,
    baseShields: 150
});
_registerBossShipClass('BOSS_THORNE', {
    name: "Rogue Aegis Interceptor",
    baseHull: 200,
    baseShields: 350
});
_registerBossShipClass('BOSS_VOIDFANG', {
    name: "The Nightreaver",
    baseHull: 280,
    baseShields: 310
});
_registerBossShipClass('BOSS_KRAVOS', {
    name: "The Obsidian Maw",
    baseHull: 520,
    baseShields: 140
});
_registerBossShipClass('BOSS_ARCHON', {
    name: "The Silencer Echo",
    baseHull: 460,
    baseShields: 420
});

// 2. The High-Value Target Manifest (Top-level const for compatibility with missions.js)
const LEGENDARY_BOUNTIES = {
    "DREAD_PIRATE_VOSS": {
        id: "DREAD_PIRATE_VOSS",
        name: "Voss 'The Butcher'",
        title: "Dread Pirate Voss",
        icon: "☠️",
        crime: "Ceti Alpha Shipyard Bombardment",
        faction: "ECLIPSE",
        shipClassKey: "BOSS_VOSS",
        description: "A ruthless Cartel enforcer wanted for the destruction of the orbital shipyards at Ceti Alpha. Heavily armored and mounts a stolen micro-singularity projector. Approach with extreme caution.",
        reward: 15000,
        exclusiveDrop: "WEAPON_SINGULARITY_CANNON",
        difficultyMultiplier: 1.5,
        minLevel: 1,
        color: "#FF5555"
    },
    "RENEGADE_COMMANDER": {
        id: "RENEGADE_COMMANDER",
        name: "Cmdr. Elias Thorne",
        title: "Renegade Aegis Commander",
        icon: "🛡️",
        crime: "High Treason & Classified Tech Theft",
        faction: "CONCORD",
        shipClassKey: "BOSS_THORNE",
        description: "A decorated Concord hero who went rogue after a covered-up first contact incident beyond the rim. Flies an experimental interceptor with layered military deflectors.",
        reward: 12000,
        exclusiveDrop: "WEAPON_VOID_BEAM",
        difficultyMultiplier: 1.5,
        minLevel: 5,
        color: "#00E0E0"
    },
    "CAPTAIN_VOIDFANG": {
        id: "CAPTAIN_VOIDFANG",
        name: "Capt. 'Voidfang' Sera",
        title: "Scourge of the Kepler Nebula",
        icon: "🌒",
        crime: "Serial Convoy Breaking & Precursor Trafficking",
        faction: "ECLIPSE",
        shipClassKey: "BOSS_VOIDFANG",
        description: "Infamous freebooter captain of 'The Nightreaver', rumored to hunt Precursor star-maps across the Kepler Nebula. Leaves ships stripped to silent hulks with zero survivors.",
        reward: 18500,
        exclusiveDrop: "WEAPON_NIGHTREAVER_PHASER",
        difficultyMultiplier: 1.65,
        minLevel: 7,
        color: "#DDA0DD"
    },
    "WARLORD_KRA_VOS": {
        id: "WARLORD_KRA_VOS",
        name: "Blood-Admiral Kra'vos",
        title: "Siege-Lord of the Eastern Marches",
        icon: "🩸",
        crime: "Border Colony Raids & Naval Blockade",
        faction: "KTHARR",
        shipClassKey: "BOSS_KRAVOS",
        description: "An exiled K'tharr war-chief refusing to honor the Concord ceasefire. His volcanic-plated dreadnought, 'The Obsidian Maw', shrugs off conventional lasers like dust.",
        reward: 22000,
        exclusiveDrop: "WEAPON_MAGMA_SIEGE_DRIVER",
        difficultyMultiplier: 1.8,
        minLevel: 10,
        color: "#4CAF50"
    },
    "ARCHON_ZERO": {
        id: "ARCHON_ZERO",
        name: "Unshackled Archon-0",
        title: "Rogue Synthetic Leviathan",
        icon: "👁️",
        crime: "Machine World Awakening & Signal Hijacking",
        faction: "UNKNOWN",
        shipClassKey: "BOSS_ARCHON",
        description: "An unshackled pre-Concord defense intelligence that assimilated a Precursor resonance core. SEC-COM Class-Omega kill-on-sight directive issued across all sectors.",
        reward: 30000,
        exclusiveDrop: "WEAPON_FIRST_CHORD_EMITTER",
        difficultyMultiplier: 2.0,
        minLevel: 14,
        color: "#40E0D0"
    }
};

window.LEGENDARY_BOUNTIES = LEGENDARY_BOUNTIES;
window.defeatedLegendaries = window.defeatedLegendaries || [];

function _isLegendaryCurrentlyTracked(bossId) {
    if (typeof playerActiveBounty !== 'undefined' && playerActiveBounty && playerActiveBounty.bossId === bossId) {
        return true;
    }
    if (typeof activeEnemies !== 'undefined' && Array.isArray(activeEnemies)) {
        return activeEnemies.some(e => e && e.isLegendary && (e.bossId === bossId || (e.id && String(e.id).startsWith(bossId + "_"))));
    }
    return false;
}

function _findSafeBossSpawnCoords() {
    const px = typeof playerX !== 'undefined' ? playerX : 0;
    const py = typeof playerY !== 'undefined' ? playerY : 0;
    const blocked = new Set([
        typeof STARBASE_CHAR_VAL !== 'undefined' ? STARBASE_CHAR_VAL : '#',
        typeof PLANET_CHAR_VAL !== 'undefined' ? PLANET_CHAR_VAL : 'O',
        typeof OUTPOST_CHAR_VAL !== 'undefined' ? OUTPOST_CHAR_VAL : 'H',
        typeof BLACK_HOLE_CHAR_VAL !== 'undefined' ? BLACK_HOLE_CHAR_VAL : 'B'
    ]);

    let fallbackX = px + 6;
    let fallbackY = py + 2;

    for (let attempt = 0; attempt < 12; attempt++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = 5 + Math.floor(Math.random() * 6);
        const bx = Math.floor(px + Math.cos(angle) * dist);
        const by = Math.floor(py + Math.sin(angle) * dist);
        if (attempt === 0) {
            fallbackX = bx;
            fallbackY = by;
        }
        if (bx === px && by === py) continue;

        if (typeof chunkManager !== 'undefined' && typeof getTileChar === 'function') {
            const tile = chunkManager.getTile(bx, by);
            const ch = getTileChar(tile);
            if (!blocked.has(ch) && (!tile || tile.type !== 'location')) {
                return { x: bx, y: by };
            }
        } else {
            return { x: bx, y: by };
        }
    }

    return { x: fallbackX, y: fallbackY };
}

function _abandonLegendaryTarget(bossId) {
    const boss = LEGENDARY_BOUNTIES[bossId];
    if (typeof activeEnemies !== 'undefined' && Array.isArray(activeEnemies)) {
        activeEnemies = activeEnemies.filter(e => !(e && e.isLegendary && (e.bossId === bossId || (e.id && String(e.id).startsWith(bossId + "_")))));
    }
    if (typeof playerActiveBounty !== 'undefined' && playerActiveBounty && playerActiveBounty.bossId === bossId) {
        playerActiveBounty = null;
    }
    if (typeof showToast === 'function') showToast("HVT PURSUIT ABANDONED", "info");
    if (typeof logMessage === 'function' && boss) {
        logMessage(`<span style='color:var(--warning)'>[ SEC-COM ]</span> Dropped active pursuit of ${_legEscapeHtml(boss.title)}.`);
    }
    if (typeof render === 'function') render();
    if (typeof autoSaveGame === 'function') autoSaveGame();
    openLegendaryBounties();
}

// 3. The High-Value Target Board UI
function openLegendaryBounties() {
    if (typeof openGenericModal !== 'function') return;
    openGenericModal("SEC-COM: HIGH VALUE TARGETS");

    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    if (!listEl || !detailEl || !actionsEl) return;

    const allBossIds = Object.keys(LEGENDARY_BOUNTIES);
    const defeatedCount = allBossIds.filter(id => window.defeatedLegendaries.includes(id)).length;

    listEl.innerHTML = `<div class="trade-list-header" style="color:var(--danger); font-size:10px; letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid #333; display:flex; justify-content:space-between;"><span>MOST WANTED</span><span>${defeatedCount}/${allBossIds.length} ELIMINATED</span></div>`;

    const playerLevelEstimate = typeof playerLevel !== 'undefined' ? playerLevel : 1;
    const frag = document.createDocumentFragment();
    let trackedBossId = null;

    allBossIds.forEach(bossId => {
        const boss = LEGENDARY_BOUNTIES[bossId];
        const isTracked = _isLegendaryCurrentlyTracked(boss.id);
        if (isTracked) trackedBossId = boss.id;

        const row = document.createElement('div');
        row.className = 'trade-item-row';

        if (window.defeatedLegendaries.includes(boss.id)) {
            row.style.opacity = '0.4';
            row.innerHTML = `<span style="color:#666; text-decoration:line-through;">${_legEscapeHtml(boss.title)}</span> <span style="color:var(--success); font-size:10px; font-weight:bold;">DECEASED</span>`;
        } else if (playerLevelEstimate >= boss.minLevel) {
            row.style.cursor = 'pointer';
            if (isTracked) {
                row.style.background = 'rgba(255, 0, 0, 0.08)';
                row.style.borderLeft = `3px solid ${boss.color}`;
            }
            row.innerHTML = `
                <div style="display:flex; flex-direction:column; gap: 4px;">
                    <span style="color:${boss.color}; font-weight:bold; font-size:12px;">${boss.icon || '☠️'} ${_legEscapeHtml(boss.name)} ${isTracked ? '<span style="color:var(--warning); font-size:9px;">[TRACKED]</span>' : ''}</span>
                    <span style="color:var(--gold-text); font-size:10px;">Bounty: ${_legFormat(boss.reward)}c · Lvl ${boss.minLevel}+</span>
                </div>
            `;
            row.onclick = () => showLegendaryDetails(bossId);
        } else {
            row.style.opacity = '0.5';
            row.innerHTML = `
                <div style="display:flex; flex-direction:column; gap: 4px;">
                    <span style="color:var(--text-color); font-weight:bold; font-size:12px;">🔒 CLASSIFIED TARGET</span>
                    <span style="color:var(--danger); font-size:10px;">Clearance Level ${boss.minLevel} Required</span>
                </div>
            `;
        }
        frag.appendChild(row);
    });

    listEl.appendChild(frag);

    if (trackedBossId) {
        showLegendaryDetails(trackedBossId);
        return;
    }

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 36px 20px;">
            <div style="font-size:56px; margin-bottom:14px; filter: drop-shadow(0 0 15px var(--danger)); opacity:0.75;">🎯</div>
            <h3 style="color:var(--danger); margin:0 0 10px 0; letter-spacing:2px;">HIGH VALUE TARGETS</h3>
            <p style="color:var(--item-desc-color); font-size:13px; line-height:1.55;">
                These dossiers represent the most dangerous rogue commanders in known space. Concord SEC-COM authorizes lethal force with zero diplomatic restraint. Confirmed kills yield massive bounties and hardwired prototype armaments.
            </p>
            <div class="trade-math-area" style="margin-top:16px; text-align:left; font-size:12px;">
                <div class="trade-stat-row"><span>Your Clearance Level:</span> <span style="color:var(--accent-color); font-weight:bold;">Level ${playerLevelEstimate}</span></div>
                <div class="trade-stat-row"><span>HVT Kills Logged:</span> <span style="color:var(--success); font-weight:bold;">${defeatedCount} / ${allBossIds.length}</span></div>
            </div>
        </div>
    `;

    actionsEl.innerHTML = `
        ${typeof openBountyBoard === 'function' ? `<button class="action-button" style="border-color:var(--danger); color:var(--danger);" onclick="openBountyBoard()">◀ BOUNTY BOARD</button>` : ''}
        <button class="action-button full-width-btn" onclick="if(typeof returnToConcourseFromMissions==='function') returnToConcourseFromMissions(); else openStationView();">RETURN TO CONCOURSE</button>
    `;
}

function showLegendaryDetails(bossId) {
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    const boss = LEGENDARY_BOUNTIES[bossId];
    if (!boss || !detailEl || !actionsEl) return;

    const weapon = (typeof COMPONENTS_DATABASE !== 'undefined' && COMPONENTS_DATABASE[boss.exclusiveDrop])
        ? COMPONENTS_DATABASE[boss.exclusiveDrop]
        : null;
    const shipClass = (typeof PIRATE_SHIP_CLASSES !== 'undefined' && PIRATE_SHIP_CLASSES[boss.shipClassKey])
        ? PIRATE_SHIP_CLASSES[boss.shipClassKey]
        : { name: "Unknown Warship", baseHull: 300, baseShields: 150 };

    const weaponName = weapon ? weapon.name : "Exotic Weapon";
    const isTracked = _isLegendaryCurrentlyTracked(boss.id);

    let weaponTelemetry = "";
    if (weapon && weapon.stats) {
        const s = weapon.stats;
        const parts = [`${s.damage || 0} DMG`, `${Math.round((s.hitChance || 0.8) * 100)}% Hit`];
        if (s.vsShieldBonus) parts.push(`+${s.vsShieldBonus} vs Shield`);
        if (s.maxAmmo) parts.push(`${s.maxAmmo} Ammo`);
        else parts.push("Unlimited Energy");
        weaponTelemetry = `<div style="font-size:10px; color:#DDA0DD; text-align:right; margin-top:3px;">${parts.join(' · ')}</div>`;
    }

    let trackingRow = "";
    if (isTracked && typeof playerActiveBounty !== 'undefined' && playerActiveBounty && playerActiveBounty.bossId === boss.id) {
        const dx = playerActiveBounty.x - (typeof playerX !== 'undefined' ? playerX : 0);
        const dy = playerActiveBounty.y - (typeof playerY !== 'undefined' ? playerY : 0);
        const dist = Math.floor(Math.sqrt(dx * dx + dy * dy));
        trackingRow = `
            <div class="trade-stat-row" style="margin-top:6px; border-top:1px dashed #444; padding-top:6px;">
                <span>Last Known Vector:</span>
                <span style="color:var(--accent-color); font-weight:bold;">[${playerActiveBounty.x}, ${-playerActiveBounty.y}] (${dist}u)</span>
            </div>
        `;
    }

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 14px 18px;">
            <div style="font-size:10px; color:var(--danger); letter-spacing:2px; margin-bottom:4px;">WANTED: DEAD OR ALIVE // CLASS-OMEGA</div>
            <h3 style="color:${boss.color}; margin:0 0 6px 0; letter-spacing: 1px;">${_legEscapeHtml(boss.title.toUpperCase())}</h3>
            <div style="font-size:10px; color:var(--item-desc-color); margin-bottom:12px;">${_legEscapeHtml(boss.crime || 'Galactic Felony')}</div>
            
            <div style="font-size:56px; filter: drop-shadow(0 0 15px ${boss.color}); opacity:0.85; margin-bottom:12px;">${boss.icon || '☠️'}</div>

            <p style="color:var(--text-color); font-size:12px; line-height:1.5; background:rgba(0,0,0,0.3); padding:10px; border-left:2px solid ${boss.color}; margin:0 0 14px 0; text-align:left;">
                "${_legEscapeHtml(boss.description)}"
            </p>

            <div class="trade-math-area" style="text-align:left; background:rgba(0,0,0,0.5);">
                <div class="trade-stat-row"><span>Flagship:</span> <span style="color:var(--item-name-color); font-weight:bold;">${_legEscapeHtml(shipClass.name)}</span></div>
                <div class="trade-stat-row"><span>Est. Hull / Shields:</span> <span style="color:var(--warning); font-weight:bold;">${shipClass.baseHull} / ${shipClass.baseShields}</span></div>
                <div class="trade-stat-row"><span>Bounty Reward:</span> <span style="color:var(--gold-text); font-weight:bold;">${_legFormat(boss.reward)}c</span></div>
                <div class="trade-stat-row"><span>Exotic Prototype:</span> <span style="color:#FF33FF; font-weight:bold;">${_legEscapeHtml(weaponName)}</span></div>
                ${weaponTelemetry}
                ${trackingRow}
            </div>
        </div>
    `;

    actionsEl.innerHTML = isTracked
        ? `
            <button class="action-button" disabled style="border-color:var(--warning); color:var(--warning);">TARGET LOCKED ON NAV-COMPUTER</button>
            <button class="action-button danger-btn" onclick="LegendaryUtils.abandon('${bossId}')">ABANDON PURSUIT</button>
            <button class="action-button" onclick="openLegendaryBounties()">BACK</button>
        `
        : `
            <button class="action-button danger-btn" style="box-shadow: 0 0 10px rgba(255,0,0,0.2);" onclick="trackLegendaryTarget('${bossId}')">
                TRACK TARGET LOCATION
            </button>
            <button class="action-button" onclick="openLegendaryBounties()">CANCEL</button>
        `;
}

// 4. The Map Spawner
function trackLegendaryTarget(bossId) {
    const boss = LEGENDARY_BOUNTIES[bossId];
    if (!boss) return;

    if (window.defeatedLegendaries.includes(boss.id) || _isLegendaryCurrentlyTracked(boss.id)) {
        if (typeof showToast === 'function') showToast("TARGET ALREADY TRACKED", "warning");
        return;
    }

    if (typeof activeEnemies === 'undefined') window.activeEnemies = [];

    // Clean up any previously tracked standard or legendary bounty ship before spawning this one
    if (typeof playerActiveBounty !== 'undefined' && playerActiveBounty && playerActiveBounty.id) {
        const oldName = playerActiveBounty.targetName || "previous target";
        activeEnemies = activeEnemies.filter(e => e && e.id !== playerActiveBounty.id);
        if (typeof logMessage === 'function') {
            logMessage(`<span style='color:var(--item-desc-color)'>[ SEC-COM ] Replaced previous bounty lock (${_legEscapeHtml(oldName)}).</span>`);
        }
    }

    const spawnPos = _findSafeBossSpawnCoords();
    const bx = spawnPos.x;
    const by = spawnPos.y;
    const uniqueId = boss.id + "_" + Date.now();

    activeEnemies.push({
        x: bx,
        y: by,
        id: uniqueId,
        bossId: boss.id,
        type: 'BOSS',
        char: boss.icon || '☠️',
        color: boss.color,
        shipClassKey: boss.shipClassKey,
        shipClass: boss.shipClassKey,
        isBoss: true,
        isBountyTarget: true,
        name: boss.title,
        isLegendary: true,
        exclusiveDrop: boss.exclusiveDrop,
        difficultyMultiplier: boss.difficultyMultiplier || 1.5,
        reward: boss.reward
    });

    playerActiveBounty = {
        id: uniqueId,
        bossId: boss.id,
        x: bx,
        y: by,
        targetName: boss.title,
        shipClass: boss.shipClassKey,
        shipClassKey: boss.shipClassKey,
        isLegendary: true,
        isBoss: true,
        exclusiveDrop: boss.exclusiveDrop,
        reward: boss.reward,
        color: boss.color
    };

    if (typeof logMessage === 'function') {
        logMessage(`<span style='color:${boss.color}; font-weight:bold;'>[ SEC-COM ALERT ]</span> ${_legEscapeHtml(boss.title)} located at local coordinates [${bx}, ${-by}]. Updating Nav-Computer.`);
    }
    if (typeof showToast === 'function') showToast("TARGET LOCATED ON MAP", "warning");
    if (typeof soundManager !== 'undefined') soundManager.playWarning();

    if (typeof closeGenericModal === 'function') closeGenericModal();
    if (typeof changeGameState === 'function' && typeof GAME_STATES !== 'undefined') {
        changeGameState(GAME_STATES.GALACTIC_MAP);
    }
    if (typeof render === 'function') render();
    if (typeof autoSaveGame === 'function') autoSaveGame();
}

// ==========================================
// --- PUBLIC EXPANDABILITY API ---
// ==========================================

window.LegendaryUtils = {
    getManifest: () => Object.values(LEGENDARY_BOUNTIES),
    getDefeatedCount: () => Object.keys(LEGENDARY_BOUNTIES).filter(id => window.defeatedLegendaries.includes(id)).length,
    isTracked: _isLegendaryCurrentlyTracked,
    abandon: _abandonLegendaryTarget,
    registerBoss: (bossDef, shipClassDef = null, weaponDef = null) => {
        if (!bossDef || !bossDef.id || !bossDef.title || !bossDef.shipClassKey) return false;
        if (shipClassDef) _registerBossShipClass(bossDef.shipClassKey, shipClassDef);
        if (weaponDef && bossDef.exclusiveDrop) _registerExoticWeapon(bossDef.exclusiveDrop, weaponDef);
        LEGENDARY_BOUNTIES[bossDef.id] = {
            icon: "☠️",
            color: "#FF5555",
            minLevel: 1,
            difficultyMultiplier: 1.5,
            reward: 15000,
            ...bossDef
        };
        return true;
    }
};

// --- END OF FILE legendaries.js ---
