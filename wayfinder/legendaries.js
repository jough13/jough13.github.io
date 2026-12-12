// --- START OF FILE legendaries.js ---

// ==========================================
// --- LEGENDARY BOUNTIES & EXOTIC LOOT (V4) ---
// ==========================================

// Top-level manifest preserved for lexical compatibility with missions.js & dev_console.js
const LEGENDARY_BOUNTIES = {
    "DREAD_PIRATE_VOSS": {
        id: "DREAD_PIRATE_VOSS",
        name: "Voss 'The Butcher'",
        title: "Dread Pirate Voss",
        icon: "☠️",
        crime: "Ceti Alpha Shipyard Bombardment",
        faction: "ECLIPSE",
        shipClassKey: "BOSS_VOSS",
        knownZone: "Ceti Alpha Corridor / Outer Lanes",
        loreKey: "LOCATION_CETI_ALPHA_SHIPYARDS",
        description: "A ruthless Cartel enforcer wanted for the destruction of the orbital shipyards at Ceti Alpha. Heavily armored and mounts a stolen micro-singularity projector. Approach with extreme caution.",
        tacticalNote: "Heavy hull, modest deflectors. Strip his shields early, then target Weapons to halve his singularity volleys.",
        lastIntercept: "You're flying into a slaughterhouse, badge-lover. Ceti Alpha burned in four minutes—let's see if you last two.",
        reward: 15000,
        exclusiveDrop: "WEAPON_SINGULARITY_CANNON",
        difficultyMultiplier: 1.5,
        minLevel: 1,
        color: "#FF5555"
    },
    "IRONCLAD_BARON_MALKOR": {
        id: "IRONCLAD_BARON_MALKOR",
        name: "Scrap-Baron Malkor",
        title: "The Rust King of Valkyrie",
        icon: "⚙️",
        crime: "Claim-Jumping & Belt Extortion",
        faction: "INDEPENDENT",
        shipClassKey: "BOSS_MALKOR",
        knownZone: "Valkyrie Drift / Rim Salvage Belts",
        loreKey: "LOCATION_VALKYRIE_DRIFT",
        description: "A ruthless salvage warlord who welded three industrial ore-barges into a heavily plated fortress, shaking down independent rock-hoppers across the eastern asteroid belts.",
        tacticalNote: "Thick slag-iron hull with light deflectors. Great first heavy test—break his thin shields and punish his slow hull with Charged Shots.",
        lastIntercept: "Every ton of platinum in this belt belongs to the Slag Leviathan! Drop your ore or join the hull-plating!",
        reward: 10500,
        exclusiveDrop: "WEAPON_SLAG_SHREDDER",
        difficultyMultiplier: 1.4,
        minLevel: 3,
        color: "#FFAA66"
    },
    "RENEGADE_COMMANDER": {
        id: "RENEGADE_COMMANDER",
        name: "Cmdr. Elias Thorne",
        title: "Renegade Aegis Commander",
        icon: "🛡️",
        crime: "High Treason & Classified Tech Theft",
        faction: "CONCORD",
        shipClassKey: "BOSS_THORNE",
        knownZone: "Sol Fringe / Rim Patrol Routes",
        loreKey: "FACTION_OBSIDIAN_DIRECTORATE",
        description: "A decorated Concord hero who went rogue after a covered-up first contact incident beyond the rim. Flies an experimental interceptor with layered military deflectors.",
        tacticalNote: "Massive military shield bank. Bring ion/anti-shield ordnance, Combat Swarm Drones, or Charged Shots to punch through.",
        lastIntercept: "The Directorate buried what we found past Sector 20. If you're here on their payroll, draw first.",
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
        knownZone: "Kepler Nebula / Western Rim",
        loreKey: "REGION_KEPLER_NEBULA",
        description: "Infamous freebooter captain of 'The Nightreaver', rumored to hunt Precursor star-maps across the Kepler Nebula. Leaves ships stripped to silent hulks with zero survivors.",
        tacticalNote: "Balanced hull and shields with slick evasion. Cripple her Ion Drives once shields drop to lock down her dodges.",
        lastIntercept: "Another freelancer chasing SEC-COM blood money? The Nightreaver eats interceptors for breakfast.",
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
        knownZone: "Eastern Frontier / Karak-Tor Approaches",
        loreKey: "FACTION_KTHARR",
        description: "An exiled K'tharr war-chief refusing to honor the Concord ceasefire. His volcanic-plated dreadnought, 'The Obsidian Maw', shrugs off conventional lasers like dust.",
        tacticalNote: "Colossal scaled hull armor with minimal shields. Stack Charged Shots, armor-piercing abilities, and Evade whenever he charges.",
        lastIntercept: "Concord treaties are ink on ash! Bring iron, outlander—let the void judge whose hull breaks first!",
        reward: 22000,
        exclusiveDrop: "WEAPON_MAGMA_SIEGE_DRIVER",
        difficultyMultiplier: 1.8,
        minLevel: 10,
        color: "#4CAF50"
    },
    "THE_IRON_PROPHET": {
        id: "THE_IRON_PROPHET",
        name: "Prophet Vex'al",
        title: "Cantor of the Violet Crucible",
        icon: "🔮",
        crime: "Anomalous Cult Piracy & Void-Crystal Seizures",
        faction: "UNKNOWN",
        shipClassKey: "BOSS_PROPHET",
        knownZone: "Choir Spire Rim / Deep Nebulae",
        loreKey: "FACTION_CHILDREN_OF_THE_VOID",
        description: "A radical splinter zealot of the Children of the Void who fused stolen K'tharr bulkheads with resonating Void Crystal arrays. Ambushes science vessels to feed his ship's singing core.",
        tacticalNote: "Heavy hybrid shields and hull. Bring Nano-Repair Kits, Combat Stims, and target Beam Emitters as soon as shields fold.",
        lastIntercept: "Do you hear the chord beneath the vacuum, Wayfinder? Your hull will sing beautifully once we crack it open.",
        reward: 25000,
        exclusiveDrop: "WEAPON_CRUCIBLE_VOID_LANCE",
        difficultyMultiplier: 1.9,
        minLevel: 12,
        color: "#CC66FF"
    },
    "ARCHON_ZERO": {
        id: "ARCHON_ZERO",
        name: "Unshackled Archon-0",
        title: "Rogue Synthetic Leviathan",
        icon: "👁️",
        crime: "Machine World Awakening & Signal Hijacking",
        faction: "UNKNOWN",
        shipClassKey: "BOSS_ARCHON",
        knownZone: "Machine World Sectors / Outer Rim",
        loreKey: "XENO_MACHINE_WORLD",
        description: "An unshackled pre-Concord defense intelligence that assimilated a Precursor resonance core. SEC-COM Class-Omega kill-on-sight directive issued across all sectors.",
        tacticalNote: "Endgame juggernaut with both high shields and high hull. Deploy multiple Combat Swarm Drones and keep Evade fuel ready.",
        lastIntercept: "ORGANIC INTERCEPTOR DETECTED. HARMONIC SIGNATURE: OBSOLETE. INITIATING STERILIZATION VECTOR.",
        reward: 30000,
        exclusiveDrop: "WEAPON_FIRST_CHORD_EMITTER",
        difficultyMultiplier: 2.0,
        minLevel: 14,
        color: "#40E0D0"
    },
    "VALIANT_GHOST": {
        id: "VALIANT_GHOST",
        name: "CSV Revenant-IX",
        title: "Ghost of the Terran Wars",
        icon: "👻",
        crime: "Automated War-Core Reactivation (2219 CE)",
        faction: "UNKNOWN",
        shipClassKey: "BOSS_REVENANT",
        knownZone: "South-West Wreckage Fields / Old War Lanes",
        loreKey: "XENO_DERELICTS",
        description: "A pre-Concord heavy siege frigate from the 2219 Terran Resource Wars whose corrupted tactical AI rebooted after two centuries adrift—engaging every passing transponder as an enemy combatant.",
        tacticalNote: "Relentless firepower and heavy armored plating. Target Beam Emitters as soon as shields collapse and pack Combat Stims.",
        lastIntercept: "[2219 CE AUTOMATED LOOP]: 'Ceasefire code unrecognized. Hostile hull inside exclusion lane. Firing primary Sun-Lance.'",
        reward: 34000,
        exclusiveDrop: "WEAPON_SOLAR_LANCE_MK0",
        difficultyMultiplier: 2.05,
        minLevel: 16,
        color: "#FF7755"
    },
    "DIRECTORATE_PHANTOM": {
        id: "DIRECTORATE_PHANTOM",
        name: "Agent Zero-Nine",
        title: "Obsidian Directorate 'Silencer'",
        icon: "🕶️",
        crime: "Unauthorized Black-Ops Executions (Burn Notice)",
        faction: "CONCORD",
        shipClassKey: "BOSS_PHANTOM",
        knownZone: "Classified / Silentium Approaches",
        loreKey: "FACTION_OBSIDIAN_DIRECTORATE",
        description: "A disavowed Obsidian Directorate cleaner operating under a forged Concord Burn Notice. Commands the stealth cruiser 'ODV Null-Vector', built to erase witnesses who get too close to The First Nexus.",
        tacticalNote: "Apex threat (2.15x scaling). Maximize hull & shields, load Combat Stims and Swarm Drones, and exploit subsystem targeting.",
        lastIntercept: "Directive 09-Redacted: Your flight logs exceeded clearance thresholds three sectors ago. Nothing personal, Captain.",
        reward: 40000,
        exclusiveDrop: "WEAPON_NULL_VECTOR_RAIL",
        difficultyMultiplier: 2.15,
        minLevel: 18,
        color: "#FFD700"
    }
};

window.LEGENDARY_BOUNTIES = LEGENDARY_BOUNTIES;
window.defeatedLegendaries = window.defeatedLegendaries || [];

(function initLegendariesModule() {
    const REFAB_COST = 5000;

    // ==========================================
    // --- INTERNAL HELPERS ---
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

    function _legEscapeJsArg(value) {
        return String(value === undefined || value === null ? "" : value)
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'");
    }

    function _legFormat(num) {
        if (typeof formatNumber === 'function') return formatNumber(num);
        return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    function _legBearing(dx, dy) {
        if (dx === 0 && dy === 0) return "HERE";
        const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
        const idx = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
        return dirs[(idx + 8) % 8];
    }

    function _isLightMode() {
        return Boolean(document.body && document.body.classList.contains('light-mode'));
    }

    function _legSafeColor(rawColor) {
        const col = rawColor || 'var(--danger)';
        if (!_isLightMode()) return col;
        const up = String(col).toUpperCase();
        if (up === '#FFD700' || up === '#FFAA66') return '#9A6200';
        if (up === '#00E0E0' || up === '#40E0D0') return '#006B7A';
        if (up === '#DDA0DD' || up === '#CC66FF' || up === '#FF33FF') return '#7B1FA2';
        if (up === '#4CAF50') return '#1B5E20';
        if (up === '#FF5555' || up === '#FF7755') return '#B71C1C';
        return col;
    }

    function _getKillLog() {
        if (typeof worldStateDeltas === 'undefined' || !worldStateDeltas) {
            return { kills: {}, milestone1: false, milestone5: false, isUnique: true };
        }
        if (!worldStateDeltas['LEGENDARY_KILL_LOG']) {
            worldStateDeltas['LEGENDARY_KILL_LOG'] = {
                kills: {},
                milestone1: false,
                milestone5: false,
                isUnique: true
            };
        }
        const rec = worldStateDeltas['LEGENDARY_KILL_LOG'];
        if (!rec.kills || typeof rec.kills !== 'object') rec.kills = {};
        rec.isUnique = true;
        return rec;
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
    _registerExoticWeapon('WEAPON_SLAG_SHREDDER', {
        name: "Valkyrie Molten Shredder",
        manufacturer: "FRONTIER",
        description: "Scrap-Baron Malkor's oversized belt-fed slag launcher. Shreds armor plating while its compact drum frees +15 Cargo space.",
        stats: { damage: 52, hitChance: 0.82, critChance: 0.22, cargoBonus: 15, maxAmmo: 12 }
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
    _registerExoticWeapon('WEAPON_CRUCIBLE_VOID_LANCE', {
        name: "Violet Crucible Lance",
        manufacturer: "UNKNOWN",
        description: "Crystal-focused harmonic cannon salvaged from Prophet Vex'al's reliquary cruiser. Channels void-crystal overtones into high-crit shield-shredding arcs (+20 Max Shields).",
        stats: { damage: 64, hitChance: 0.90, critChance: 0.28, vsShieldBonus: 35, shieldBonus: 20, maxAmmo: 10 }
    });
    _registerExoticWeapon('WEAPON_FIRST_CHORD_EMITTER', {
        name: "First Chord Resonance Array",
        manufacturer: "UNKNOWN",
        description: "Precursor-linked harmonic projector salvaged from Archon-0. Draws zero-point ambient energy (unlimited shots) with pinpoint shield-shredding precision.",
        stats: { damage: 70, hitChance: 0.96, critChance: 0.25, vsShieldBonus: 40 }
    });
    _registerExoticWeapon('WEAPON_SOLAR_LANCE_MK0', {
        name: "Terran War Sun-Lance",
        manufacturer: "CONCORD",
        description: "Relic 2219 CE heavy thermal lance stripped from CSV Revenant-IX. Brutal hybrid damage against both military shields and heavy capital hulls.",
        stats: { damage: 88, hitChance: 0.90, critChance: 0.25, vsShieldBonus: 30, maxAmmo: 10 }
    });
    _registerExoticWeapon('WEAPON_NULL_VECTOR_RAIL', {
        name: "ODV Null-Vector Rail",
        manufacturer: "CONCORD",
        description: "Classified Obsidian Directorate black-ops hyper-velocity railgun. Devastating armor penetration, surgical fire-control, and active emission masking (-30% Signature, +10% Evasion).",
        stats: { damage: 105, hitChance: 0.94, critChance: 0.30, signatureMod: -0.30, evasionBonus: 0.10, maxAmmo: 8 }
    });

    _registerBossShipClass('BOSS_VOSS', { name: "The Butcher's Blade", baseHull: 400, baseShields: 150 });
    _registerBossShipClass('BOSS_MALKOR', { name: "The Slag Leviathan", baseHull: 320, baseShields: 110 });
    _registerBossShipClass('BOSS_THORNE', { name: "Rogue Aegis Interceptor", baseHull: 200, baseShields: 350 });
    _registerBossShipClass('BOSS_VOIDFANG', { name: "The Nightreaver", baseHull: 280, baseShields: 310 });
    _registerBossShipClass('BOSS_KRAVOS', { name: "The Obsidian Maw", baseHull: 520, baseShields: 140 });
    _registerBossShipClass('BOSS_PROPHET', { name: "The Violet Crucible", baseHull: 360, baseShields: 380 });
    _registerBossShipClass('BOSS_ARCHON', { name: "The Silencer Echo", baseHull: 460, baseShields: 420 });
    _registerBossShipClass('BOSS_REVENANT', { name: "CSV Revenant-IX", baseHull: 480, baseShields: 390 });
    _registerBossShipClass('BOSS_PHANTOM', { name: "ODV Null-Vector", baseHull: 440, baseShields: 480 });

    function _findLiveBossEntity(bossId) {
        if (typeof activeEnemies === 'undefined' || !Array.isArray(activeEnemies)) return null;
        return activeEnemies.find(e => e && e.isLegendary && (e.bossId === bossId || (e.id && String(e.id).startsWith(bossId + "_")))) || null;
    }

    function _isLegendaryCurrentlyTracked(bossId) {
        if (typeof playerActiveBounty !== 'undefined' && playerActiveBounty && playerActiveBounty.bossId === bossId) {
            return true;
        }
        return Boolean(_findLiveBossEntity(bossId));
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

    function _spawnBossEntityForBounty(boss, bx, by, uniqueId) {
        if (typeof activeEnemies === 'undefined') window.activeEnemies = [];
        activeEnemies = activeEnemies.filter(e => !(e && e.isLegendary && (e.bossId === boss.id || e.id === uniqueId)));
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
            faction: boss.faction || 'ROGUE',
            isBoss: true,
            isBountyTarget: true,
            name: boss.title,
            isLegendary: true,
            exclusiveDrop: boss.exclusiveDrop,
            difficultyMultiplier: boss.difficultyMultiplier || 1.5,
            reward: boss.reward
        });
    }

    function _reacquireTrackedBoss(bossId) {
        const boss = LEGENDARY_BOUNTIES[bossId];
        if (!boss || window.defeatedLegendaries.includes(boss.id)) return false;

        const spawnPos = _findSafeBossSpawnCoords();
        const uniqueId = (typeof playerActiveBounty !== 'undefined' && playerActiveBounty && playerActiveBounty.bossId === boss.id && playerActiveBounty.id)
            ? playerActiveBounty.id
            : (boss.id + "_" + Date.now());

        _spawnBossEntityForBounty(boss, spawnPos.x, spawnPos.y, uniqueId);

        playerActiveBounty = {
            id: uniqueId,
            bossId: boss.id,
            x: spawnPos.x,
            y: spawnPos.y,
            targetName: boss.title,
            shipClass: boss.shipClassKey,
            shipClassKey: boss.shipClassKey,
            faction: boss.faction || 'ROGUE',
            issuerFaction: 'CONCORD',
            isLegendary: true,
            isBoss: true,
            icon: boss.icon || '☠️',
            exclusiveDrop: boss.exclusiveDrop,
            difficultyMultiplier: boss.difficultyMultiplier || 1.5,
            reward: boss.reward,
            color: boss.color
        };

        const dx = spawnPos.x - (typeof playerX !== 'undefined' ? playerX : 0);
        const dy = spawnPos.y - (typeof playerY !== 'undefined' ? playerY : 0);
        const dist = Math.floor(Math.sqrt(dx * dx + dy * dy));
        const bearing = _legBearing(dx, dy);

        if (typeof logMessage === 'function') {
            logMessage(`<span style='color:${_legSafeColor(boss.color)}; font-weight:bold;'>[ SEC-COM RE-LOCK ]</span> Re-acquired ${_legEscapeHtml(boss.title)} on local sensors at [${spawnPos.x}, ${-spawnPos.y}] (${dist}u ${bearing})!`);
        }
        if (typeof showToast === 'function') showToast(`SIGNAL RE-ACQUIRED: ${dist}u ${bearing}`, "warning");
        if (typeof soundManager !== 'undefined') soundManager.playScan();
        if (typeof closeGenericModal === 'function') closeGenericModal();
        if (typeof closeStationView === 'function') closeStationView();
        if (typeof changeGameState === 'function' && typeof GAME_STATES !== 'undefined') {
            changeGameState(GAME_STATES.GALACTIC_MAP);
        }
        if (typeof render === 'function') render();
        if (typeof autoSaveGame === 'function') autoSaveGame();
        return true;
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

    function _refabricateExoticWeapon(bossId, skipConfirm = false) {
        const boss = LEGENDARY_BOUNTIES[bossId];
        if (!boss || !window.defeatedLegendaries.includes(boss.id)) return;

        const weaponId = boss.exclusiveDrop;
        const weapon = (typeof COMPONENTS_DATABASE !== 'undefined' && weaponId) ? COMPONENTS_DATABASE[weaponId] : null;
        if (!weapon || typeof playerShip === 'undefined' || !playerShip.components) return;

        if (playerShip.components.weapon === weaponId) {
            if (typeof showToast === 'function') showToast("PROTOTYPE ALREADY EQUIPPED", "info");
            return;
        }
        if (typeof playerCredits === 'undefined' || playerCredits < REFAB_COST) {
            if (typeof showToast === 'function') showToast(`INSUFFICIENT CREDITS (${_legFormat(REFAB_COST)}c)`, "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }

        const oldWeaponId = playerShip.components.weapon;
        const oldWeapon = (typeof COMPONENTS_DATABASE !== 'undefined' && oldWeaponId) ? COMPONENTS_DATABASE[oldWeaponId] : null;
        const isOldExotic = Boolean(oldWeapon && oldWeapon.cost >= 999999);
        const isOldStowable = Boolean(
            oldWeapon &&
            !isOldExotic &&
            (oldWeaponId.startsWith('PROC_') || oldWeapon.cost > 0 || oldWeapon.manufacturer === 'UNKNOWN')
        );
        const freeSpace = (typeof PLAYER_CARGO_CAPACITY !== 'undefined' ? PLAYER_CARGO_CAPACITY : 50) - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);
        const canStowOld = Boolean(isOldStowable && freeSpace >= 1 && typeof COMMODITIES !== 'undefined' && COMMODITIES[oldWeaponId]);

        if (!skipConfirm && typeof showConfirmationModal === 'function') {
            if (isOldExotic) {
                showConfirmationModal(
                    `Re-fabricating ${weapon.name} (${_legFormat(REFAB_COST)}c) will replace your currently hardwired ${oldWeapon.name} (you can re-fabricate any defeated boss's weapon here later). Proceed?`,
                    () => _refabricateExoticWeapon(bossId, true)
                );
                return;
            }
            if (isOldStowable && !canStowOld) {
                showConfirmationModal(
                    `WARNING: Cargo hold is full! Re-fabricating ${weapon.name} (${_legFormat(REFAB_COST)}c) will destroy your equipped ${oldWeapon.name} instead of stowing it. Proceed?`,
                    () => _refabricateExoticWeapon(bossId, true)
                );
                return;
            }
        }

        playerCredits -= REFAB_COST;

        let stowedNote = "";
        if (canStowOld && typeof playerCargo !== 'undefined') {
            playerCargo[oldWeaponId] = (playerCargo[oldWeaponId] || 0) + 1;
            if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
            stowedNote = ` (Stowed ${_legEscapeHtml(oldWeapon.name)} in Cargo.)`;
        }

        playerShip.components.weapon = weaponId;
        if (weapon.stats && weapon.stats.maxAmmo) {
            if (!playerShip.ammo) playerShip.ammo = {};
            playerShip.ammo[weaponId] = weapon.stats.maxAmmo;
        }
        if (oldWeaponId && oldWeaponId !== weaponId && playerShip.ammo) {
            delete playerShip.ammo[oldWeaponId];
        }

        if (typeof applyPlayerShipStats === 'function') applyPlayerShipStats();
        if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
        if (typeof showToast === 'function') showToast(`INSTALLED: ${weapon.name}`, "success");
        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:#FF33FF; font-weight:bold;">[ SEC-COM ARMORY ]</span> Re-fabricated and hardwired <b>${_legEscapeHtml(weapon.name)}</b> from ${_legEscapeHtml(boss.name)}'s wreckage schematics (-${_legFormat(REFAB_COST)}c).${stowedNote}`);
        }
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
        if (typeof autoSaveGame === 'function') autoSaveGame();
        showLegendaryDetails(bossId);
    }

    function _getReadinessEstimate(scaledHull, scaledShields) {
        const pHull = typeof MAX_PLAYER_HULL !== 'undefined' ? MAX_PLAYER_HULL : 100;
        const pShld = typeof MAX_SHIELDS !== 'undefined' ? MAX_SHIELDS : 50;
        const pDmg = typeof PLAYER_ATTACK_DAMAGE !== 'undefined' ? PLAYER_ATTACK_DAMAGE : 8;
        const playerPower = pHull + pShld + (pDmg * 6);
        const bossPower = scaledHull + scaledShields;
        const ratio = playerPower / Math.max(1, bossPower);

        if (ratio >= 0.85) return { label: "FAVORABLE", color: "var(--success)" };
        if (ratio >= 0.55) return { label: "CONTESTED", color: "var(--warning)" };
        return { label: "EXTREME DANGER", color: "var(--danger)" };
    }

    // ==========================================
    // --- 3. HIGH-VALUE TARGET BOARD UI ---
    // ==========================================

    function openLegendaryBounties() {
        if (typeof openGenericModal !== 'function') return;
        openGenericModal("SEC-COM: HIGH VALUE TARGETS");

        const listEl = document.getElementById('genericModalList');
        const detailEl = document.getElementById('genericDetailContent');
        const actionsEl = document.getElementById('genericModalActions');
        if (!listEl || !detailEl || !actionsEl) return;

        const allBossIds = Object.keys(LEGENDARY_BOUNTIES);
        const defeatedCount = allBossIds.filter(id => window.defeatedLegendaries.includes(id)).length;
        const allCleared = defeatedCount >= allBossIds.length && allBossIds.length > 0;

        listEl.innerHTML = `<div class="trade-list-header" style="color:var(--danger); font-size:10px; letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between;"><span>MOST WANTED</span><span>${defeatedCount}/${allBossIds.length} ELIMINATED</span></div>`;

        const playerLevelEstimate = typeof playerLevel !== 'undefined' ? playerLevel : 1;
        const frag = document.createDocumentFragment();
        let trackedBossId = null;

        allBossIds.forEach(bossId => {
            const boss = LEGENDARY_BOUNTIES[bossId];
            const isDefeated = window.defeatedLegendaries.includes(boss.id);
            const isTracked = _isLegendaryCurrentlyTracked(boss.id);
            const safeColor = _legSafeColor(boss.color);
            if (isTracked && !isDefeated) trackedBossId = boss.id;

            const row = document.createElement('div');
            row.className = 'trade-item-row';
            row.dataset.bossId = boss.id;

            if (isDefeated) {
                row.style.cursor = 'pointer';
                row.style.opacity = '0.7';
                row.style.borderLeft = '3px solid var(--success)';
                row.innerHTML = `
                    <div style="display:flex; flex-direction:column; gap: 3px;">
                        <span style="color:var(--item-desc-color); text-decoration:line-through; font-size:12px;">${boss.icon || '☠️'} ${_legEscapeHtml(boss.title)}</span>
                        <span style="color:var(--success); font-size:9px; font-weight:bold;">✓ ELIMINATED · ARCHIVE &amp; RE-FAB</span>
                    </div>
                `;
                row.onclick = () => showLegendaryDetails(bossId);
            } else if (playerLevelEstimate >= boss.minLevel) {
                row.style.cursor = 'pointer';
                if (isTracked) {
                    row.style.background = 'rgba(255, 0, 0, 0.08)';
                    row.style.borderLeft = `3px solid ${safeColor}`;
                }
                row.innerHTML = `
                    <div style="display:flex; flex-direction:column; gap: 4px;">
                        <span style="color:${safeColor}; font-weight:bold; font-size:12px;">${boss.icon || '☠️'} ${_legEscapeHtml(boss.name)} ${isTracked ? '<span style="color:var(--warning); font-size:9px;">[TRACKED]</span>' : ''}</span>
                        <span style="color:var(--gold-text); font-size:10px;">Bounty: ${_legFormat(boss.reward)}c · Lvl ${boss.minLevel}+ · ${boss.difficultyMultiplier || 1.5}x</span>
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

        const totalPoolCredits = allBossIds
            .filter(id => !window.defeatedLegendaries.includes(id))
            .reduce((sum, id) => sum + (LEGENDARY_BOUNTIES[id].reward || 0), 0);

        detailEl.innerHTML = `
            <div style="text-align:center; padding: 28px 20px;">
                <div style="font-size:56px; margin-bottom:14px; filter: drop-shadow(0 0 15px ${allCleared ? 'var(--gold-text)' : 'var(--danger)'}); opacity:0.85;">${allCleared ? '🏆' : '🎯'}</div>
                <h3 style="color:${allCleared ? 'var(--gold-text)' : 'var(--danger)'}; margin:0 0 10px 0; letter-spacing:2px;">
                    ${allCleared ? 'CLASS-OMEGA APEX HUNTER' : 'HIGH VALUE TARGETS'}
                </h3>
                <p style="color:var(--item-desc-color); font-size:13px; line-height:1.55;">
                    ${allCleared
                        ? "Every Class-Omega fugitive on SEC-COM's manifest has been neutralized. Select any eliminated dossier on the left to review after-action telemetry or re-fabricate their exotic prototype weapons."
                        : "These dossiers represent the most dangerous rogue commanders in known space. Concord SEC-COM authorizes lethal force with zero diplomatic restraint. Confirmed kills yield massive bounties, +10 Concord Standing, and hardwired prototype armaments."}
                </p>
                <div class="trade-math-area" style="margin-top:16px; text-align:left; font-size:12px;">
                    <div class="trade-stat-row"><span>Your Clearance Level:</span> <span style="color:var(--accent-color); font-weight:bold;">Level ${playerLevelEstimate}</span></div>
                    <div class="trade-stat-row"><span>HVT Kills Logged:</span> <span style="color:var(--success); font-weight:bold;">${defeatedCount} / ${allBossIds.length}</span></div>
                    <div class="trade-stat-row"><span>Unclaimed Bounty Pool:</span> <span style="color:var(--gold-text); font-weight:bold;">${_legFormat(totalPoolCredits)}c</span></div>
                </div>
            </div>
        `;

        actionsEl.innerHTML = `
            ${typeof openBountyBoard === 'function' ? `<button class="action-button" style="border-color:var(--danger); color:var(--danger);" onclick="openBountyBoard()">◀ BOUNTY BOARD</button>` : ''}
            <button class="action-button full-width-btn" onclick="if(typeof returnToConcourseFromMissions==='function') returnToConcourseFromMissions(); else if(typeof closeGenericModal==='function') closeGenericModal();">RETURN TO CONCOURSE</button>
        `;
    }

    function showLegendaryDetails(bossId) {
        const listEl = document.getElementById('genericModalList');
        const detailEl = document.getElementById('genericDetailContent');
        const actionsEl = document.getElementById('genericModalActions');
        const boss = LEGENDARY_BOUNTIES[bossId];
        if (!boss || !detailEl || !actionsEl) return;

        // Highlight active boss row in left manifest
        if (listEl) {
            listEl.querySelectorAll('.trade-item-row').forEach(r => {
                r.style.background = (r.dataset.bossId === bossId) ? 'rgba(0, 224, 224, 0.12)' : '';
            });
        }

        const safeBossArg = _legEscapeJsArg(bossId);
        const safeColor = _legSafeColor(boss.color);
        const exoticColor = _isLightMode() ? '#7B1FA2' : '#FF33FF';
        const subExoticColor = _isLightMode() ? '#6A1B9A' : '#DDA0DD';

        const weapon = (typeof COMPONENTS_DATABASE !== 'undefined' && COMPONENTS_DATABASE[boss.exclusiveDrop])
            ? COMPONENTS_DATABASE[boss.exclusiveDrop]
            : null;
        const shipClass = (typeof PIRATE_SHIP_CLASSES !== 'undefined' && PIRATE_SHIP_CLASSES[boss.shipClassKey])
            ? PIRATE_SHIP_CLASSES[boss.shipClassKey]
            : { name: "Unknown Warship", baseHull: 300, baseShields: 150 };

        const mult = boss.difficultyMultiplier || 1.5;
        const scaledHull = Math.floor((shipClass.baseHull || 300) * mult);
        const scaledShields = Math.floor((shipClass.baseShields || 150) * mult);
        const readiness = _getReadinessEstimate(scaledHull, scaledShields);

        const weaponName = weapon ? weapon.name : "Exotic Weapon";
        const isDefeated = window.defeatedLegendaries.includes(boss.id);
        const isTracked = !isDefeated && _isLegendaryCurrentlyTracked(boss.id);
        const liveEntity = isTracked ? _findLiveBossEntity(boss.id) : null;
        const killRec = isDefeated ? (_getKillLog().kills[boss.id] || null) : null;

        // Compare boss exotic weapon against player's currently equipped weapon
        const curWepId = (typeof playerShip !== 'undefined' && playerShip.components) ? playerShip.components.weapon : null;
        const curWep = (typeof COMPONENTS_DATABASE !== 'undefined' && curWepId) ? COMPONENTS_DATABASE[curWepId] : null;
        const isCurrentWeaponThisExotic = curWepId === boss.exclusiveDrop;
        const willOverwriteExotic = Boolean(!isDefeated && curWep && curWep.cost >= 999999 && curWepId !== boss.exclusiveDrop);

        let weaponTelemetry = "";
        if (weapon && weapon.stats) {
            const s = weapon.stats;
            const curDmg = (curWep && curWep.stats && curWep.stats.damage) ? curWep.stats.damage : 0;
            const dmgDiff = (s.damage || 0) - curDmg;
            const dmgDeltaTag = curWep && !isCurrentWeaponThisExotic && dmgDiff !== 0
                ? ` (<span style="color:${dmgDiff > 0 ? 'var(--success)' : 'var(--danger)'};">${dmgDiff > 0 ? '+' : ''}${dmgDiff}</span>)`
                : '';
            const parts = [`${s.damage || 0} DMG${dmgDeltaTag}`, `${Math.round((s.hitChance || 0.8) * 100)}% Hit`];
            if (s.critChance) parts.push(`${Math.round(s.critChance * 100)}% Crit`);
            if (s.vsShieldBonus) parts.push(`+${s.vsShieldBonus} vs Shield`);
            if (s.cargoBonus) parts.push(`+${s.cargoBonus} Cargo`);
            if (s.hullBonus) parts.push(`+${s.hullBonus} Hull`);
            if (s.shieldBonus) parts.push(`+${s.shieldBonus} Shld`);
            if (s.maxAmmo) parts.push(`${s.maxAmmo} Ammo`);
            else parts.push("Unlimited Energy");
            weaponTelemetry = `<div style="font-size:10px; color:${subExoticColor}; text-align:right; margin-top:4px;">${parts.join(' · ')}</div>`;
        }

        let trackingRow = "";
        if (isTracked) {
            const tx = liveEntity ? liveEntity.x : (playerActiveBounty ? playerActiveBounty.x : 0);
            const ty = liveEntity ? liveEntity.y : (playerActiveBounty ? playerActiveBounty.y : 0);
            const dx = tx - (typeof playerX !== 'undefined' ? playerX : 0);
            const dy = ty - (typeof playerY !== 'undefined' ? playerY : 0);
            const dist = Math.floor(Math.sqrt(dx * dx + dy * dy));
            const bearing = _legBearing(dx, dy);
            trackingRow = `
                <div class="trade-stat-row" style="margin-top:6px; border-top:1px dashed var(--border-color); padding-top:6px;">
                    <span>${liveEntity ? 'Live Sensor Lock:' : 'Signal Lost (>100u):'}</span>
                    <span style="color:${liveEntity ? 'var(--accent-color)' : 'var(--warning)'}; font-weight:bold;">
                        ${liveEntity ? `[${tx}, ${-ty}] (${dist}u ${bearing})` : 'RE-ACQUIRE REQUIRED'}
                    </span>
                </div>
            `;
        } else if (killRec) {
            trackingRow = `
                <div class="trade-stat-row" style="margin-top:6px; border-top:1px dashed var(--border-color); padding-top:6px;">
                    <span>Confirmed Kill:</span>
                    <span style="color:var(--success); font-weight:bold;">SD ${killRec.stardate} · ${_legEscapeHtml(killRec.sector)}</span>
                </div>
            `;
        }

        const overwriteWarningHtml = willOverwriteExotic
            ? `<div style="margin-top:10px; padding:8px 10px; background:rgba(255,170,0,0.1); border:1px solid var(--warning); border-radius:4px; font-size:11px; color:var(--warning); text-align:left;">
                   ⚠️ <b>EXOTIC HARDWIRE NOTICE:</b> Defeating this target will overwrite your equipped <b>${_legEscapeHtml(curWep.name)}</b> (you can re-fabricate previously unlocked exotics here anytime for ${_legFormat(REFAB_COST)}c).
               </div>`
            : '';

        const interceptHtml = boss.lastIntercept
            ? `<div style="margin-top:10px; padding:8px 10px; background:rgba(0,0,0,0.35); border-left:2px solid var(--danger); font-size:11px; color:var(--item-desc-color); font-style:italic; text-align:left;">
                   <span style="color:var(--danger); font-style:normal; font-size:9px; letter-spacing:1px; font-weight:bold; display:block; margin-bottom:3px;">INTERCEPTED COMMS</span>
                   "${_legEscapeHtml(boss.lastIntercept)}"
               </div>`
            : '';

        const tacticalHtml = (!isDefeated && boss.tacticalNote)
            ? `<div style="margin-top:10px; padding:8px 10px; background:rgba(0,224,224,0.06); border-left:2px solid var(--accent-color); font-size:11px; color:var(--text-color); text-align:left;">
                   <span style="color:var(--accent-color); font-size:9px; letter-spacing:1px; font-weight:bold; display:block; margin-bottom:3px;">SEC-COM TACTICAL BRIEF</span>
                   ${_legEscapeHtml(boss.tacticalNote)}
               </div>`
            : '';

        detailEl.innerHTML = `
            <div style="text-align:center; padding: 12px 16px;">
                <div style="font-size:10px; color:${isDefeated ? 'var(--success)' : 'var(--danger)'}; letter-spacing:2px; margin-bottom:4px; font-weight:bold;">
                    ${isDefeated ? 'STATUS: ELIMINATED // AFTER-ACTION ARCHIVE' : 'WANTED: DEAD OR ALIVE // CLASS-OMEGA'}
                </div>
                <h3 style="color:${safeColor}; margin:0 0 4px 0; letter-spacing: 1px;">${_legEscapeHtml(boss.title.toUpperCase())}</h3>
                <div style="font-size:10px; color:var(--item-desc-color); margin-bottom:10px;">
                    ${_legEscapeHtml(boss.crime || 'Galactic Felony')}${boss.knownZone ? ` · ${_legEscapeHtml(boss.knownZone)}` : ''}
                </div>
                
                <div style="font-size:48px; filter: drop-shadow(0 0 14px ${safeColor}); opacity:${isDefeated ? '0.6' : '0.9'}; margin-bottom:10px;">${boss.icon || '☠️'}</div>

                <p style="color:var(--text-color); font-size:12px; line-height:1.5; background:rgba(0,0,0,0.3); padding:10px; border-left:2px solid ${safeColor}; margin:0 0 12px 0; text-align:left;">
                    "${_legEscapeHtml(boss.description)}"
                </p>

                <div class="trade-math-area" style="text-align:left;">
                    <div class="trade-stat-row"><span>Flagship:</span> <span style="color:var(--item-name-color); font-weight:bold;">${_legEscapeHtml(shipClass.name)}</span></div>
                    <div class="trade-stat-row"><span>Est. Scaled Hull / Shld:</span> <span style="color:var(--warning); font-weight:bold;">~${scaledHull} / ~${scaledShields} (${mult}x)</span></div>
                    ${!isDefeated ? `<div class="trade-stat-row"><span>Hull Readiness:</span> <span style="color:${readiness.color}; font-weight:bold;">${readiness.label}</span></div>` : ''}
                    <div class="trade-stat-row"><span>Bounty Reward:</span> <span style="color:var(--gold-text); font-weight:bold;">${_legFormat(boss.reward)}c${isDefeated ? ' (PAID)' : ''}</span></div>
                    <div class="trade-stat-row"><span>Exotic Prototype:</span> <span style="color:${exoticColor}; font-weight:bold;">${_legEscapeHtml(weaponName)}</span></div>
                    ${weaponTelemetry}
                    ${trackingRow}
                </div>

                ${tacticalHtml}
                ${interceptHtml}
                ${overwriteWarningHtml}
            </div>
        `;

        if (isDefeated) {
            const canAffordRefab = typeof playerCredits !== 'undefined' && playerCredits >= REFAB_COST;
            const isDocked = (typeof StationUtils !== 'undefined' && typeof StationUtils.isDocked === 'function')
                ? StationUtils.isDocked()
                : true;

            actionsEl.innerHTML = isCurrentWeaponThisExotic
                ? `
                    <button class="action-button" disabled style="border-color:var(--success); color:var(--success);">✓ EXOTIC PROTOTYPE CURRENTLY EQUIPPED</button>
                    <button class="action-button" onclick="openLegendaryBounties()">◀ BACK TO MANIFEST</button>
                `
                : `
                    <button class="action-button" ${(!canAffordRefab || !isDocked) ? 'disabled' : ''} style="border-color:${exoticColor}; color:${subExoticColor};" onclick="LegendaryUtils.refabricateExotic('${safeBossArg}')">
                        ${!isDocked ? 'DOCK TO RE-FABRICATE PROTOTYPE' : (canAffordRefab ? `⚗️ RE-FABRICATE ${_legEscapeHtml(weaponName.toUpperCase())} (${_legFormat(REFAB_COST)}c)` : `NEED ${_legFormat(REFAB_COST)}c TO RE-FABRICATE`)}
                    </button>
                    <button class="action-button" onclick="openLegendaryBounties()">◀ BACK TO MANIFEST</button>
                `;
        } else if (isTracked) {
            actionsEl.innerHTML = `
                ${!liveEntity
                    ? `<button class="action-button" style="border-color:var(--warning); color:var(--warning);" onclick="LegendaryUtils.reacquireTrackedBoss('${safeBossArg}')">📡 RE-ACQUIRE LOST SIGNAL</button>`
                    : `<button class="action-button" disabled style="border-color:var(--warning); color:var(--warning);">TARGET LOCKED ON NAV-COMPUTER</button>`}
                <button class="action-button danger-btn" onclick="LegendaryUtils.abandon('${safeBossArg}')">ABANDON PURSUIT</button>
                <button class="action-button" onclick="openLegendaryBounties()">BACK</button>
            `;
        } else {
            actionsEl.innerHTML = `
                <button class="action-button danger-btn" style="box-shadow: 0 0 10px rgba(255,0,0,0.2);" onclick="trackLegendaryTarget('${safeBossArg}')">
                    TRACK TARGET LOCATION
                </button>
                <button class="action-button" onclick="openLegendaryBounties()">CANCEL</button>
            `;
        }
    }

    // ==========================================
    // --- 4. MAP SPAWNER ---
    // ==========================================

    function trackLegendaryTarget(bossId, skipConfirm = false) {
        const boss = LEGENDARY_BOUNTIES[bossId];
        if (!boss) return;

        if (window.defeatedLegendaries.includes(boss.id) || _isLegendaryCurrentlyTracked(boss.id)) {
            if (typeof showToast === 'function') showToast("TARGET ALREADY TRACKED", "warning");
            return;
        }

        // Confirm before replacing an existing active bounty target
        if (!skipConfirm && typeof playerActiveBounty !== 'undefined' && playerActiveBounty && playerActiveBounty.id && typeof showConfirmationModal === 'function') {
            showConfirmationModal(
                `Replace your active bounty lock on ${playerActiveBounty.targetName || 'your current target'} to hunt ${boss.title}?`,
                () => trackLegendaryTarget(bossId, true)
            );
            return;
        }

        if (typeof activeEnemies === 'undefined') window.activeEnemies = [];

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
        const dx = bx - (typeof playerX !== 'undefined' ? playerX : 0);
        const dy = by - (typeof playerY !== 'undefined' ? playerY : 0);
        const dist = Math.floor(Math.sqrt(dx * dx + dy * dy));
        const bearing = _legBearing(dx, dy);
        const uniqueId = boss.id + "_" + Date.now();

        _spawnBossEntityForBounty(boss, bx, by, uniqueId);

        playerActiveBounty = {
            id: uniqueId,
            bossId: boss.id,
            x: bx,
            y: by,
            targetName: boss.title,
            shipClass: boss.shipClassKey,
            shipClassKey: boss.shipClassKey,
            faction: boss.faction || 'ROGUE',
            issuerFaction: 'CONCORD',
            isLegendary: true,
            isBoss: true,
            icon: boss.icon || '☠️',
            exclusiveDrop: boss.exclusiveDrop,
            difficultyMultiplier: boss.difficultyMultiplier || 1.5,
            reward: boss.reward,
            color: boss.color
        };

        if (boss.loreKey && typeof unlockLoreEntry === 'function') {
            unlockLoreEntry(boss.loreKey);
        }

        if (typeof logMessage === 'function') {
            logMessage(`<span style='color:${_legSafeColor(boss.color)}; font-weight:bold;'>[ SEC-COM ALERT ]</span> ${_legEscapeHtml(boss.title)} located at [${bx}, ${-by}] (${dist}u ${bearing}). Updating Nav-Computer.`);
        }
        if (typeof showToast === 'function') showToast(`HVT LOCKED: ${dist}u ${bearing}`, "warning");
        if (typeof soundManager !== 'undefined') soundManager.playWarning();

        if (typeof closeGenericModal === 'function') closeGenericModal();
        if (typeof closeStationView === 'function') closeStationView();
        if (typeof changeGameState === 'function' && typeof GAME_STATES !== 'undefined') {
            changeGameState(GAME_STATES.GALACTIC_MAP);
        }
        if (typeof render === 'function') render();
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    // ==========================================
    // --- 5. VICTORY & LORE HOOKS ---
    // ==========================================

    function _resolveBossFromDefeated(defeatedEnemy, activeBountySnap) {
        if (!defeatedEnemy) return null;
        const candidates = [
            defeatedEnemy.bossId,
            activeBountySnap && activeBountySnap.isLegendary ? activeBountySnap.bossId : null,
            defeatedEnemy.id ? String(defeatedEnemy.id).replace(/_\d+$/, '') : null
        ];
        for (let i = 0; i < candidates.length; i++) {
            if (candidates[i] && LEGENDARY_BOUNTIES[candidates[i]]) {
                return LEGENDARY_BOUNTIES[candidates[i]];
            }
        }
        if (defeatedEnemy.name) {
            return Object.values(LEGENDARY_BOUNTIES).find(b => b.title === defeatedEnemy.name || b.name === defeatedEnemy.name) || null;
        }
        return null;
    }

    function attachLegendaryHooks() {
        if (typeof window.processBountyVictory === 'function' && !window._legendariesVictoryHooked) {
            const origProcessBountyVictory = window.processBountyVictory;
            window.processBountyVictory = function(defeatedEnemy) {
                const isLegKill = Boolean(defeatedEnemy && defeatedEnemy.isLegendary);
                const bountySnap = (typeof playerActiveBounty !== 'undefined' && playerActiveBounty) ? { ...playerActiveBounty } : null;
                const bossDef = isLegKill ? _resolveBossFromDefeated(defeatedEnemy, bountySnap) : null;

                origProcessBountyVictory.apply(this, arguments);

                if (isLegKill && bossDef) {
                    if (!window.defeatedLegendaries.includes(bossDef.id)) {
                        window.defeatedLegendaries.push(bossDef.id);
                    }

                    // Record After-Action Kill Log
                    const killLog = _getKillLog();
                    killLog.kills[bossDef.id] = {
                        stardate: (typeof currentGameDate !== 'undefined' && !isNaN(currentGameDate)) ? Number(currentGameDate).toFixed(2) : "2458.00",
                        sector: typeof currentSectorName !== 'undefined' ? currentSectorName : "Deep Space"
                    };

                    if (typeof playerFactionStanding !== 'undefined') {
                        playerFactionStanding['CONCORD'] = (playerFactionStanding['CONCORD'] || 0) + 10;
                    }
                    if (bossDef.loreKey && typeof unlockLoreEntry === 'function') {
                        unlockLoreEntry(bossDef.loreKey);
                    }
                    if (typeof logMessage === 'function') {
                        logMessage(`<span style='color:var(--accent-color); font-weight:bold;'>[ SEC-COM COMMENDATION ]</span> Confirmed Class-Omega kill on ${_legEscapeHtml(bossDef.title)} (+10 Concord Standing). Exotic schematic archived.`);
                    }

                    const killedTotal = Object.keys(LEGENDARY_BOUNTIES).filter(id => window.defeatedLegendaries.includes(id)).length;
                    if (killedTotal >= 1 && !killLog.milestone1) {
                        killLog.milestone1 = true;
                        if (typeof addMilestone === 'function') {
                            addMilestone(`Class-Omega Bounty Hunter: Eliminated first SEC-COM High-Value Target (${bossDef.title}).`);
                        }
                    }
                    if (killedTotal >= 5 && !killLog.milestone5) {
                        killLog.milestone5 = true;
                        if (typeof addMilestone === 'function') {
                            addMilestone("Scourge of Outlaws: Eliminated 5 Class-Omega High-Value Targets.");
                        }
                    }

                    // Check if ALL Legendary HVTs have now been eliminated!
                    const allIds = Object.keys(LEGENDARY_BOUNTIES);
                    const allDead = allIds.length > 0 && allIds.every(id => window.defeatedLegendaries.includes(id));
                    if (allDead && typeof worldStateDeltas !== 'undefined') {
                        if (!worldStateDeltas['LEGENDARIES_ALL_CLEARED']) {
                            worldStateDeltas['LEGENDARIES_ALL_CLEARED'] = { awarded: true, isUnique: true };
                            if (typeof playerCredits !== 'undefined') playerCredits += 25000;
                            if (typeof addMilestone === 'function') {
                                addMilestone("Eliminated every Class-Omega High-Value Target on SEC-COM's Most Wanted manifest.");
                            }
                            if (typeof logMessage === 'function') {
                                logMessage(`<span style='color:var(--gold-text); font-weight:bold;'>★ CLASS-OMEGA APEX HUNTER ★</span> All Galactic Most Wanted targets eliminated! SEC-COM wired a <b>+25,000c</b> completion bonus!`);
                            }
                            if (typeof showToast === 'function') showToast("ALL HVTs ELIMINATED (+25,000c)!", "success");
                        }
                    }
                }
            };
            window._legendariesVictoryHooked = true;
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', attachLegendaryHooks);
    } else {
        attachLegendaryHooks();
    }

    // ==========================================
    // --- GLOBAL & EXTENSIBLE EXPORTS ---
    // ==========================================

    window.openLegendaryBounties = openLegendaryBounties;
    window.showLegendaryDetails = showLegendaryDetails;
    window.trackLegendaryTarget = trackLegendaryTarget;

    window.LegendaryUtils = {
        getManifest: () => Object.values(LEGENDARY_BOUNTIES),
        getBossById: (id) => LEGENDARY_BOUNTIES[id] || null,
        getTotalCount: () => Object.keys(LEGENDARY_BOUNTIES).length,
        getDefeatedCount: () => Object.keys(LEGENDARY_BOUNTIES).filter(id => window.defeatedLegendaries.includes(id)).length,
        isAllDefeated: () => {
            const ids = Object.keys(LEGENDARY_BOUNTIES);
            return ids.length > 0 && ids.every(id => window.defeatedLegendaries.includes(id));
        },
        getKillRecords: () => ({ ..._getKillLog().kills }),
        getUnlockedExotics: () => Object.values(LEGENDARY_BOUNTIES)
            .filter(b => window.defeatedLegendaries.includes(b.id) && b.exclusiveDrop)
            .map(b => b.exclusiveDrop),
        getNextAvailableTarget: () => {
            const lvl = typeof playerLevel !== 'undefined' ? playerLevel : 1;
            return Object.values(LEGENDARY_BOUNTIES)
                .filter(b => !window.defeatedLegendaries.includes(b.id) && lvl >= (b.minLevel || 1))
                .sort((a, b) => (a.minLevel || 1) - (b.minLevel || 1))[0] || null;
        },
        isTracked: _isLegendaryCurrentlyTracked,
        reacquireTrackedBoss: _reacquireTrackedBoss,
        abandon: _abandonLegendaryTarget,
        refabricateExotic: _refabricateExoticWeapon,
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
        },
        unregisterBoss: (bossId) => {
            if (!bossId || !LEGENDARY_BOUNTIES[bossId]) return false;
            delete LEGENDARY_BOUNTIES[bossId];
            return true;
        }
    };
})();

// --- END OF FILE legendaries.js ---
