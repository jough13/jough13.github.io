// ==========================================
// --- LEGENDARY BOUNTIES & EXOTIC LOOT ---
// ==========================================

// 1. Inject Exotic Weapons & Boss Ships into the existing Databases
if (typeof COMPONENTS_DATABASE !== 'undefined') {
    COMPONENTS_DATABASE['WEAPON_SINGULARITY_CANNON'] = {
        name: "Singularity Cannon", type: "weapon", slot: "weapon", manufacturer: "UNKNOWN",
        description: "Fires localized micro-black holes. Devastating hull damage. Prototype hardwired to ship.",
        cost: 999999, // Unbuyable in normal shops
        stats: { damage: 85, hitChance: 0.85, maxAmmo: 8 }
    };
    COMPONENTS_DATABASE['WEAPON_VOID_BEAM'] = {
        name: "K'tharr Void-Beam", type: "weapon", slot: "weapon", manufacturer: "KTHARR",
        description: "An experimental continuous beam weapon stolen by the Cartel. Melts shields instantly.",
        cost: 999999, 
        stats: { damage: 45, hitChance: 0.95, vsShieldBonus: 50, maxAmmo: 12 }
    };
}

if (typeof PIRATE_SHIP_CLASSES !== 'undefined') {
    PIRATE_SHIP_CLASSES['BOSS_VOSS'] = { id: "BOSS_VOSS", name: "The Butcher's Blade", baseHull: 400, baseShields: 150 };
    PIRATE_SHIP_CLASSES['BOSS_THORNE'] = { id: "BOSS_THORNE", name: "Rogue Aegis Interceptor", baseHull: 200, baseShields: 350 };
}

// 2. The Target Manifest
const LEGENDARY_BOUNTIES = {
    "DREAD_PIRATE_VOSS": {
        id: "DREAD_PIRATE_VOSS",
        name: "Voss 'The Butcher'",
        title: "Dread Pirate Voss",
        shipClassKey: "BOSS_VOSS", 
        description: "A ruthless Cartel enforcer wanted for the destruction of the orbital shipyards at Ceti Alpha. Highly armored. Approach with extreme caution.",
        reward: 15000,
        exclusiveDrop: "WEAPON_SINGULARITY_CANNON",
        minLevel: 1, 
        color: "#FF5555"
    },
    "RENEGADE_COMMANDER": {
        id: "RENEGADE_COMMANDER",
        name: "Cmdr. Elias Thorne",
        title: "Renegade Aegis Commander",
        shipClassKey: "BOSS_THORNE", 
        description: "A former Concord hero who went rogue after a botched first contact mission. Heavily shielded and highly dangerous.",
        reward: 12000,
        exclusiveDrop: "WEAPON_VOID_BEAM",
        minLevel: 5,
        color: "#00E0E0"
    }
};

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

// 3. The Bounty Board UI
function openLegendaryBounties() {
    openGenericModal("SEC-COM: HIGH VALUE TARGETS");
    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');

    listEl.innerHTML = `<div class="trade-list-header" style="color:var(--danger); font-size:10px; letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid #333;">MOST WANTED</div>`;

    const playerLevelEstimate = typeof playerLevel !== 'undefined' ? playerLevel : 1;

    for (const bossId in LEGENDARY_BOUNTIES) {
        const boss = LEGENDARY_BOUNTIES[bossId];
        const isTracked = _isLegendaryCurrentlyTracked(boss.id);

        if (window.defeatedLegendaries.includes(boss.id)) {
            const row = document.createElement('div');
            row.className = 'trade-item-row';
            row.style.opacity = '0.4';
            row.innerHTML = `<span style="color:#666; text-decoration:line-through;">${boss.title}</span> <span style="color:var(--success); font-size:10px;">DECEASED</span>`;
            listEl.appendChild(row);
        } else if (playerLevelEstimate >= boss.minLevel) {
            const row = document.createElement('div');
            row.className = 'trade-item-row';
            row.style.cursor = 'pointer';
            if (isTracked) {
                row.style.background = 'rgba(255, 0, 0, 0.08)';
                row.style.borderLeft = `3px solid ${boss.color}`;
            }
            row.innerHTML = `
                <div style="display:flex; flex-direction:column; gap: 4px;">
                    <span style="color:${boss.color}; font-weight:bold; font-size:12px;">${boss.name} ${isTracked ? '<span style="color:var(--warning); font-size:9px;">[TRACKED]</span>' : ''}</span>
                    <span style="color:var(--gold-text); font-size:10px;">Bounty: ${formatNumber(boss.reward)}c</span>
                </div>
            `;
            row.onclick = () => showLegendaryDetails(bossId);
            listEl.appendChild(row);
        } else {
            const row = document.createElement('div');
            row.className = 'trade-item-row';
            row.style.opacity = '0.5';
            row.innerHTML = `
                <div style="display:flex; flex-direction:column; gap: 4px;">
                    <span style="color:var(--text-color); font-weight:bold; font-size:12px;">CLASSIFIED TARGET</span>
                    <span style="color:var(--danger); font-size:10px;">Clearance Level ${boss.minLevel} Required</span>
                </div>
            `;
            listEl.appendChild(row);
        }
    }

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 40px 20px;">
            <div style="font-size:60px; margin-bottom:15px; filter: drop-shadow(0 0 15px var(--danger)); opacity:0.6;">🎯</div>
            <h3 style="color:var(--danger); margin-bottom:10px;">HIGH VALUE TARGETS</h3>
            <p style="color:var(--item-desc-color); font-size:13px; line-height:1.5;">
                These bounties represent the most dangerous individuals in the sector. Concord SEC-COM authorizes extreme prejudice. 
                Targets are known to carry exotic, black-market armaments.
            </p>
        </div>
    `;

    actionsEl.innerHTML = `<button class="action-button full-width-btn" onclick="openStationView()">RETURN TO CONCOURSE</button>`;
}

function showLegendaryDetails(bossId) {
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    const boss = LEGENDARY_BOUNTIES[bossId];
    if (!boss) return;

    const weaponName = COMPONENTS_DATABASE[boss.exclusiveDrop]?.name || "Exotic Weapon";
    const isTracked = _isLegendaryCurrentlyTracked(boss.id);

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 20px;">
            <div style="font-size:10px; color:var(--danger); letter-spacing:2px; margin-bottom:5px;">WANTED: DEAD OR ALIVE</div>
            <h3 style="color:${boss.color}; margin:0 0 15px 0; letter-spacing: 1px;">${boss.title.toUpperCase()}</h3>
            
            <div style="position:relative; display:inline-block; margin-bottom: 20px;">
                <div style="font-size:80px; filter: drop-shadow(0 0 15px ${boss.color}); opacity:0.8;">☠️</div>
            </div>

            <p style="color:var(--text-color); font-size:12px; line-height:1.5; background:rgba(0,0,0,0.3); padding:10px; border-left:2px solid ${boss.color}; margin-bottom:20px; text-align:left;">
                "${boss.description}"
            </p>

            <div class="trade-math-area" style="text-align:left; background:rgba(0,0,0,0.5);">
                <div class="trade-stat-row"><span>Bounty Reward:</span> <span style="color:var(--gold-text); font-weight:bold;">${formatNumber(boss.reward)}c</span></div>
                <div class="trade-stat-row"><span>Known Armament:</span> <span style="color:#FF33FF; font-weight:bold;">${weaponName}</span></div>
            </div>
        </div>
    `;

    actionsEl.innerHTML = isTracked
        ? `
            <button class="action-button" disabled style="border-color:var(--warning); color:var(--warning);">TARGET ALREADY TRACKED ON NAV-COMPUTER</button>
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
        activeEnemies = activeEnemies.filter(e => e && e.id !== playerActiveBounty.id);
    }

    const angle = Math.random() * Math.PI * 2;
    const dist = 5 + Math.floor(Math.random() * 5);
    const bx = Math.floor(playerX + Math.cos(angle) * dist);
    const by = Math.floor(playerY + Math.sin(angle) * dist);

    const uniqueId = boss.id + "_" + Date.now();

    activeEnemies.push({
        x: bx,
        y: by,
        id: uniqueId,
        bossId: boss.id,
        type: 'BOSS',
        char: '☠️',
        color: boss.color,
        shipClassKey: boss.shipClassKey,
        shipClass: boss.shipClassKey,
        isBoss: true,
        isBountyTarget: true,
        name: boss.title,
        isLegendary: true,
        exclusiveDrop: boss.exclusiveDrop,
        difficultyMultiplier: 1.5,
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

    logMessage(`<span style='color:${boss.color}; font-weight:bold;'>[ SEC-COM ALERT ]</span> ${boss.title} located at local coordinates [${bx}, ${-by}]. Updating Nav-Computer.`);
    if (typeof showToast === 'function') showToast("TARGET LOCATED ON MAP", "warning");

    closeGenericModal();
    if (typeof changeGameState === 'function') changeGameState(GAME_STATES.GALACTIC_MAP);
    if (typeof render === 'function') render();
    if (typeof autoSaveGame === 'function') autoSaveGame();
}
