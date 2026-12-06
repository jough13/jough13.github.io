// --- START OF FILE rescue.js ---

// ==========================================
// --- FUEL RATS RESCUE & EMERGENCY OPS (V4) ---
// ==========================================

(function initRescueModule() {
    let _selfDestructPending = false;
    let _rescueModalResolved = false;
    let _activeRescuePilot = null;
    let _lastPilotCallsign = null;
    let _lastFuelTransferred = 0;
    let _lastDispatchHubName = "Port Nomad";

    const FUEL_RAT_PILOTS = [
        {
            callsign: "'Rusty' Callaghan",
            tug: "RTV Nomad's Promise",
            homeport: "Port Nomad",
            quote: "We have fuel. You don't. Any questions?"
        },
        {
            callsign: "'Sparks' Kowalski",
            tug: "RTV Cryo-Hound",
            homeport: "Port Nomad",
            quote: "Magnetic clamps locked, umbilical green! Next time scoop a yellow dwarf before the gauges turn red, Captain."
        },
        {
            callsign: "'Deuterium' Vega",
            tug: "RTV Amber Lantern",
            homeport: "Starbase Alpha",
            quote: "Came in hot from the inner lanes—nothing beats the smell of fresh hydrogen in the vacuum."
        },
        {
            callsign: "'Torch' Brennan",
            tug: "RTV Last Drop",
            homeport: "Valkyrie Drift",
            quote: "Hold steady while we equalize tank pressure. Nobody freezes in the black on my watch."
        },
        {
            callsign: "'Siphon' Tanaka",
            tug: "RTV Star-Skimmer",
            homeport: "Frothy Moon Outpost",
            quote: "Funny how the tank always runs dry two clicks past the last star. Lucky for you, we listen to channel Z."
        },
        {
            callsign: "'Cold-Start' Osei",
            tug: "RTV Port Nomad IV",
            homeport: "Port Nomad",
            quote: "Fuel flow nominal and injectors primed. Remember—the Collective runs on goodwill and good coffee."
        },
        {
            callsign: "'Icepick' Moreau",
            tug: "RTV Cold Vacuum",
            homeport: "Cygnus Prime",
            quote: "Pulled two survey crews out of a magnetar belt before breakfast. Your deuterium line is wide open, Captain."
        },
        {
            callsign: "'Beacon' Al-Mansoor",
            tug: "RTV Channel-Z Express",
            homeport: "Ceti Alpha Shipyards",
            quote: "Heard your distress ping bounce off Kepler Relay. Sit tight—we'll have your injectors humming in ten seconds."
        },
        {
            callsign: "'Tether' Lindqvist",
            tug: "RTV Polaris Grapple",
            homeport: "Helios Refinery",
            quote: "Ever skim an Ice Giant's cloud deck? Free Hydrogen-3 every time. Until then, drink up from our reserve tanks."
        },
        {
            callsign: "'Plume' Navarro",
            tug: "RTV Deuterium Dawn",
            homeport: "Port Nomad",
            quote: "Doesn't matter if you're Concord, Cartel, or lost past Sector 20—channel Z answers everyone."
        },
        {
            callsign: "'Greenhouse' Solis",
            tug: "RTV Vespera Dew",
            homeport: "Vespera Bio-Dome",
            quote: "Split this hydrogen straight off a cometary ice block out past Vespera. Cleanest burn in the northeast rim."
        },
        {
            callsign: "'Patchwork' Reyes",
            tug: "RTV Rust & Grit",
            homeport: "The Sunken Compass",
            quote: "She rattles past Mach ten, Captain, but her transfer pumps never quit. Topping your tanks to the brim."
        }
    ];

    const SURVIVAL_TIPS = [
        "Press [H] while hovering over any Star (*) or Gas Nebula (~) to scoop free hydrogen.",
        "Enter Star Systems [E] to skim Gas Giants and Ice Giants from orbit for fuel and Hydrogen-3.",
        "Port Nomad [15, 210] sells Fuel Cells at 50% of galactic base price—and awards free VIP repairs at 5+ Rep.",
        "Keep a couple of Fuel Cells or Hydrogen-3 in Cargo [I] as an instant in-flight reserve.",
        "Press [N] anytime to ping your Nav-Computer for distance and direction to the nearest safe port.",
        "Silent Running [Q] doubles movement fuel burn—drop out of stealth once clear of patrols to save hydrogen.",
        "Press [U] anywhere in space to refine raw Minerals into Emergency Fuel Cells on your Workbench.",
        "Abandoned Fuel Barges (F) drifting in deep space let you siphon +45 to +110 emergency fuel for free."
    ];

    // ==========================================
    // --- INTERNAL HELPERS ---
    // ==========================================

    function _rescueEscapeHtml(value) {
        if (typeof UI !== 'undefined' && typeof UI.escapeHtml === 'function') {
            return UI.escapeHtml(value);
        }
        return String(value === undefined || value === null ? "" : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _rescueFormat(num) {
        if (typeof formatNumber === 'function') return formatNumber(num);
        return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    function _rescueBearing(dx, dy) {
        if (dx === 0 && dy === 0) return "HERE";
        const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
        const idx = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
        return dirs[(idx + 8) % 8];
    }

    function _pickRandomPilot() {
        const pool = FUEL_RAT_PILOTS.length > 1
            ? FUEL_RAT_PILOTS.filter(p => p.callsign !== _lastPilotCallsign)
            : FUEL_RAT_PILOTS;
        const chosen = pool[Math.floor(Math.random() * pool.length)] || FUEL_RAT_PILOTS[0];
        _lastPilotCallsign = chosen.callsign;
        return chosen;
    }

    function _getRescueLedger() {
        if (typeof worldStateDeltas === 'undefined' || !worldStateDeltas) {
            return { totalRescues: 0, totalFuelDelivered: 0, totalTips: 0, giftsGiven: 0, honoraryMilestone: false, isUnique: true };
        }
        if (!worldStateDeltas['FUEL_RATS_LEDGER']) {
            worldStateDeltas['FUEL_RATS_LEDGER'] = {
                totalRescues: 0,
                totalFuelDelivered: 0,
                totalTips: 0,
                giftsGiven: 0,
                honoraryMilestone: false,
                isUnique: true
            };
        }
        worldStateDeltas['FUEL_RATS_LEDGER'].isUnique = true;
        return worldStateDeltas['FUEL_RATS_LEDGER'];
    }

    function _checkHonoraryMilestone() {
        const ratRep = (typeof playerFactionStanding !== 'undefined' && playerFactionStanding) ? (playerFactionStanding['FUEL_RATS'] || 0) : 0;
        const ledger = _getRescueLedger();
        if (ratRep >= 10 && !ledger.honoraryMilestone) {
            ledger.honoraryMilestone = true;
            if (typeof addMilestone === 'function') {
                addMilestone("Earned Honorary Collective Standing (10+ Rep) with The Fuel Rats.");
            }
        }
    }

    function _applyStandingPerksAfterTip() {
        const ratRep = (typeof playerFactionStanding !== 'undefined' && playerFactionStanding) ? (playerFactionStanding['FUEL_RATS'] || 0) : 0;
        if (ratRep >= 5 && typeof MAX_PLAYER_HULL !== 'undefined') {
            playerHull = MAX_PLAYER_HULL;
        }
        if (ratRep >= 10) {
            if (typeof MAX_SHIELDS !== 'undefined') playerShields = MAX_SHIELDS;
            if (typeof stealthHeat !== 'undefined') stealthHeat = 0;
        }
        if (ratRep >= 5 && typeof GameBus !== 'undefined') {
            GameBus.emit('UI_REFRESH_REQUESTED');
        }
    }

    function _findSafeTugSpawn(px, py, hubX, hubY) {
        const dx = hubX - px;
        const dy = hubY - py;
        const rawDist = Math.sqrt((dx * dx) + (dy * dy));
        const MAX_SPAWN_DIST = 18;

        let sx = hubX;
        let sy = hubY;

        if (rawDist > MAX_SPAWN_DIST) {
            const ratio = MAX_SPAWN_DIST / rawDist;
            sx = Math.round(px + dx * ratio);
            sy = Math.round(py + dy * ratio);
        } else if (rawDist < 2) {
            sx = px + 3;
            sy = py;
        }

        if (sx === px && sy === py) {
            sx = px + 3;
            sy = py;
        }

        // Nudge off micro-singularities if a black hole sits on the exact spawn tile
        const bhChar = typeof BLACK_HOLE_CHAR_VAL !== 'undefined' ? BLACK_HOLE_CHAR_VAL : 'B';
        if (typeof chunkManager !== 'undefined' && typeof getTileChar === 'function') {
            if (getTileChar(chunkManager.getTile(sx, sy)) === bhChar) {
                sx += (sx >= px ? 1 : -1);
            }
        }

        return { x: sx, y: sy };
    }

    // ==========================================
    // --- NEAREST SAFE HARBOR RESOLVER ---
    // ==========================================

    function _collectCandidateStations(px, py, options = {}) {
        const includePlayerOutposts = options.includePlayerOutposts !== false;
        const filterFaction = options.faction ? String(options.faction).toUpperCase() : null;
        const excludeBlackMarkets = Boolean(options.excludeBlackMarkets);
        const requireMajorHub = Boolean(options.requireMajorHub);

        const starbaseChar = typeof STARBASE_CHAR_VAL !== 'undefined' ? STARBASE_CHAR_VAL : '#';
        const planetChar = typeof PLANET_CHAR_VAL !== 'undefined' ? PLANET_CHAR_VAL : 'O';
        const outpostChar = typeof OUTPOST_CHAR_VAL !== 'undefined' ? OUTPOST_CHAR_VAL : 'H';

        const results = [];

        if (typeof LOCATIONS_DATA !== 'undefined') {
            for (const key in LOCATIONS_DATA) {
                const loc = LOCATIONS_DATA[key];
                if (!loc || !loc.coords || loc.isLandmark) continue;

                // Skip Planet Xerxes if Layer 1 is still sealed
                if (key === "Planet Xerxes" && (typeof xerxesPuzzleLevel === 'undefined' || xerxesPuzzleLevel < 1)) {
                    continue;
                }

                const isPort = loc.type === starbaseChar || loc.type === planetChar || loc.type === outpostChar ||
                               loc.char === starbaseChar || loc.char === planetChar || loc.char === outpostChar ||
                               Boolean(loc.isMajorHub);
                if (!isPort) continue;
                if (requireMajorHub && !loc.isMajorHub) continue;
                if (excludeBlackMarkets && loc.isBlackMarket) continue;
                if (filterFaction && String(loc.faction || 'INDEPENDENT').toUpperCase() !== filterFaction) continue;

                const dx = loc.coords.x - px;
                const dy = loc.coords.y - py;
                const distSq = (dx * dx) + (dy * dy);
                results.push({
                    name: loc.name || key,
                    x: loc.coords.x,
                    y: loc.coords.y,
                    faction: loc.faction || 'INDEPENDENT',
                    isBlackMarket: Boolean(loc.isBlackMarket),
                    distSq,
                    distance: Math.floor(Math.sqrt(distSq)),
                    bearing: _rescueBearing(dx, dy)
                });
            }
        }

        // Also check player-constructed deep-space waystations
        if (includePlayerOutposts && !requireMajorHub && typeof worldStateDeltas !== 'undefined' && worldStateDeltas) {
            for (const key in worldStateDeltas) {
                const d = worldStateDeltas[key];
                if (!d || !d.isPlayerOwned || !d.isTinyOutpost) continue;
                if (excludeBlackMarkets && d.isBlackMarket) continue;
                if (filterFaction && String(d.faction || 'INDEPENDENT').toUpperCase() !== filterFaction) continue;

                const coords = key.split('_')[0].split(',').map(Number);
                const ox = !isNaN(coords[0]) ? coords[0] : d.x;
                const oy = !isNaN(coords[1]) ? coords[1] : d.y;
                if (typeof ox !== 'number' || typeof oy !== 'number' || isNaN(ox) || isNaN(oy)) continue;

                const dx = ox - px;
                const dy = oy - py;
                const distSq = (dx * dx) + (dy * dy);
                results.push({
                    name: d.name || "Player Waystation",
                    x: ox,
                    y: oy,
                    faction: d.faction || 'INDEPENDENT',
                    isBlackMarket: Boolean(d.isBlackMarket),
                    isPlayerOwned: true,
                    distSq,
                    distance: Math.floor(Math.sqrt(distSq)),
                    bearing: _rescueBearing(dx, dy)
                });
            }
        }

        results.sort((a, b) => a.distSq - b.distSq);
        return results;
    }

    function findNearestStation(px, py, options = {}) {
        const candidates = _collectCandidateStations(px, py, options);
        if (candidates.length > 0) {
            const best = candidates[0];
            return {
                name: best.name,
                x: best.x,
                y: best.y,
                distance: best.distance,
                bearing: best.bearing
            };
        }

        const fallbackX = (typeof MAP_WIDTH !== 'undefined' ? MAP_WIDTH : 40) - 7;
        const fallbackY = (typeof MAP_HEIGHT !== 'undefined' ? MAP_HEIGHT : 22) - 5;
        return {
            name: "Starbase Alpha",
            x: fallbackX,
            y: fallbackY,
            distance: Math.floor(Math.sqrt(Math.pow(fallbackX - px, 2) + Math.pow(fallbackY - py, 2))),
            bearing: _rescueBearing(fallbackX - px, fallbackY - py)
        };
    }

    function getNearestStations(px, py, limit = 5, options = {}) {
        return _collectCandidateStations(px, py, options)
            .slice(0, Math.max(1, parseInt(limit, 10) || 5))
            .map(({ distSq, ...rest }) => rest);
    }

    // ==========================================
    // --- DISTRESS BEACON & RESCUE SEQUENCE ---
    // ==========================================

    function activateDistressBeacon() {
        if (typeof currentGameState !== 'undefined' && typeof GAME_STATES !== 'undefined' && currentGameState !== GAME_STATES.GALACTIC_MAP) {
            return;
        }
        if (typeof currentCombatContext !== 'undefined' && currentCombatContext) {
            if (typeof logMessage === 'function') {
                logMessage("Cannot broadcast distress signal during combat! Signal jammed.");
            }
            return;
        }

        const fuelThreshold = (typeof BASE_FUEL_PER_MOVE !== 'undefined' ? BASE_FUEL_PER_MOVE : 0.8) * 3;
        if (typeof playerFuel !== 'undefined' && playerFuel > fuelThreshold) {
            if (typeof logMessage === 'function') {
                logMessage("Fuel systems operational. Save the distress beacon for an actual emergency.");
            }
            if (typeof showToast === 'function') showToast("FUEL SYSTEMS NOMINAL", "info");
            return;
        }

        // Verify an active Fuel Rat tug actually exists before blocking re-dispatch (prevents soft-lock after teleport/clear)
        if (typeof isAwaitingRescue !== 'undefined' && isAwaitingRescue) {
            const liveTug = (typeof EntityManager !== 'undefined' && Array.isArray(EntityManager.entities))
                ? EntityManager.entities.find(e => e && e.isFuelRat)
                : null;

            if (liveTug) {
                const dx = liveTug.x - playerX;
                const dy = liveTug.y - playerY;
                const steps = Math.max(1, Math.max(Math.abs(dx), Math.abs(dy)));
                if (typeof logMessage === 'function') {
                    logMessage(`<span style='color:var(--warning)'>Rescue is already en route! Tug is ~${Math.ceil(steps / 3)} cycle(s) away (${_rescueBearing(dx, dy)}). Hold position and wait (Space / .).</span>`);
                }
                return;
            }

            // Stale flag with no live tug entity—reset cleanly and re-dispatch below
            isAwaitingRescue = false;
            rescueTargetStation = null;
        }

        // Helpful reminder if standing over a scoopable Star/Nebula or carrying usable reserve fuel
        if (typeof chunkManager !== 'undefined' && typeof getTileType === 'function') {
            const curTile = chunkManager.getTile(playerX, playerY);
            const tType = getTileType(curTile);
            if ((tType === 'star' && curTile && !curTile.scoopedThisVisit) || tType === 'nebula') {
                if (typeof logMessage === 'function') {
                    logMessage("<span style='color:var(--accent-color)'>[ TIP ] You are currently positioned over a scoopable Star or Nebula—press [H] to scoop free fuel immediately!</span>");
                }
            }
        }
        if (typeof playerCargo !== 'undefined' && ((playerCargo['FUEL_CELLS'] || 0) > 0 || (playerCargo['HYDROGEN_3'] || 0) > 0)) {
            if (typeof logMessage === 'function') {
                logMessage("<span style='color:var(--accent-color)'>[ REMINDER ] You also have reserve Fuel Cells / Hydrogen-3 in Cargo (I) that can be activated immediately.</span>");
            }
        }

        rescueFeePaid = 0;
        freebieUsed = false;

        const nearestHub = findNearestStation(playerX, playerY);
        const spawn = _findSafeTugSpawn(playerX, playerY, nearestHub.x, nearestHub.y);

        _activeRescuePilot = _pickRandomPilot();
        _lastDispatchHubName = nearestHub.name;
        rescueTargetStation = {
            name: nearestHub.name,
            x: spawn.x,
            y: spawn.y
        };
        isAwaitingRescue = true;

        if (typeof EntityManager !== 'undefined') {
            const alreadyActive = Array.isArray(EntityManager.entities) && EntityManager.entities.some(e => e && e.isFuelRat);
            if (!alreadyActive) {
                EntityManager.add({
                    x: spawn.x,
                    y: spawn.y,
                    name: `${_activeRescuePilot.tug} (Fuel Rats)`,
                    char: "R",
                    color: "#FFAA00",
                    glowColor: "#FFAA00",
                    state: "RESCUE",
                    isNPC: true,
                    isFuelRat: true,
                    hasSensorCone: true,
                    desc: `Piloted by ${_activeRescuePilot.callsign}. They have fuel, you don't.`
                });
            }
        }

        const stepsDist = Math.max(1, Math.max(Math.abs(playerX - spawn.x), Math.abs(playerY - spawn.y)));
        const eta = Math.ceil(stepsDist / 3);

        if (typeof soundManager !== 'undefined') {
            if (typeof soundManager.playTransmission === 'function') soundManager.playTransmission();
            else if (typeof soundManager.playHail === 'function') soundManager.playHail();
        }
        if (typeof logMessage === 'function') {
            logMessage(`<span style='color:var(--warning); font-weight:bold;'>[ CHANNEL Z ACKNOWLEDGED ]</span> ${_rescueEscapeHtml(_activeRescuePilot.callsign)} aboard <b>${_rescueEscapeHtml(_activeRescuePilot.tug)}</b> micro-jumped from ${_rescueEscapeHtml(nearestHub.name)}.`);
            logMessage(`ETA: ~${eta} cycle(s). Hold position and wait (<b>Space</b> or <b>.</b>).`);
        }
        if (typeof showToast === 'function') showToast(`FUEL RATS DISPATCHED (ETA ~${eta})`, "warning");

        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof render === 'function') render();
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    function executeRescueSequence() {
        isAwaitingRescue = false;

        if (typeof rescueTargetStation !== 'undefined' && rescueTargetStation && rescueTargetStation.name) {
            _lastDispatchHubName = rescueTargetStation.name;
        }
        rescueTargetStation = null;

        // Immediately transfer fuel on rendezvous so pressing Esc/X can never leave the player stranded
        const maxF = typeof MAX_FUEL !== 'undefined' ? MAX_FUEL : 220;
        const prevFuel = typeof playerFuel !== 'undefined' ? playerFuel : 0;
        playerFuel = Math.max(prevFuel, maxF);
        _lastFuelTransferred = Math.max(0, Math.round((playerFuel - prevFuel) * 10) / 10);

        // Update persistent Collective dispatch ledger
        const ledger = _getRescueLedger();
        ledger.totalRescues = (ledger.totalRescues || 0) + 1;
        ledger.totalFuelDelivered = Math.round(((ledger.totalFuelDelivered || 0) + _lastFuelTransferred) * 10) / 10;

        if (ledger.totalRescues === 1 && typeof addMilestone === 'function') {
            addMilestone("Rescued in deep space on Channel Z by The Fuel Rats Collective.");
        }

        // VIP Collective Perks (5+ Rep: Free Hull Repair; 10+ Rep: Full Shields & Heat Flush)
        const ratRep = (typeof playerFactionStanding !== 'undefined' && playerFactionStanding) ? (playerFactionStanding['FUEL_RATS'] || 0) : 0;
        if (ratRep >= 5 && typeof MAX_PLAYER_HULL !== 'undefined') {
            playerHull = MAX_PLAYER_HULL;
        }
        if (ratRep >= 10) {
            if (typeof MAX_SHIELDS !== 'undefined') playerShields = MAX_SHIELDS;
            if (typeof stealthHeat !== 'undefined') stealthHeat = 0;
        }

        if (typeof changeGameState === 'function' && typeof GAME_STATES !== 'undefined') {
            changeGameState(GAME_STATES.GALACTIC_MAP);
        }
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof autoSaveGame === 'function') autoSaveGame();

        showFuelRatRescueModal();
    }

    function showFuelRatRescueModal() {
        if (typeof unlockLoreEntry === 'function') unlockLoreEntry("FACTION_FUEL_RATS");
        if (typeof openGenericModal !== 'function') return;

        _rescueModalResolved = false;
        openGenericModal("INCOMING TRANSMISSION // CHANNEL Z");

        const listEl = document.getElementById('genericModalList');
        const detailEl = document.getElementById('genericDetailContent');
        const actionsEl = document.getElementById('genericModalActions');
        if (!detailEl || !actionsEl) return;

        const pilot = _activeRescuePilot || _pickRandomPilot();
        const originName = _lastDispatchHubName || pilot.homeport || "Port Nomad";
        const ledger = _getRescueLedger();
        const ratRep = (typeof playerFactionStanding !== 'undefined' && playerFactionStanding) ? (playerFactionStanding['FUEL_RATS'] || 0) : 0;
        const isVIP = ratRep >= 5;
        const isHonorary = ratRep >= 10;
        const hasAle = typeof playerCargo !== 'undefined' && (playerCargo['FROTHY_MOON_ALE'] || 0) > 0;
        const hasWine = typeof playerCargo !== 'undefined' && (playerCargo['ANCIENT_WINE'] || 0) > 0;
        const hasTech = typeof playerCargo !== 'undefined' && (playerCargo['TECH_PARTS'] || 0) >= 2;
        const isDamaged = !isVIP && typeof playerHull !== 'undefined' && typeof MAX_PLAYER_HULL !== 'undefined' && playerHull < MAX_PLAYER_HULL;
        const tipText = SURVIVAL_TIPS[Math.floor(Math.random() * SURVIVAL_TIPS.length)];

        if (listEl) {
            listEl.innerHTML = `
                <div style="padding:16px;">
                    <div style="font-size:10px; color:var(--warning); letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid #333; padding-bottom:6px; display:flex; justify-content:space-between;">
                        <span>COLLECTIVE DISPATCH</span>
                        <span>CASE #${ledger.totalRescues || 1}</span>
                    </div>
                    <div class="trade-math-area" style="text-align:left; font-size:12px;">
                        <div class="trade-stat-row"><span>Rescue Pilot:</span> <span style="color:var(--warning); font-weight:bold;">${_rescueEscapeHtml(pilot.callsign)}</span></div>
                        <div class="trade-stat-row"><span>Vessel:</span> <span style="color:var(--item-name-color);">${_rescueEscapeHtml(pilot.tug)}</span></div>
                        <div class="trade-stat-row"><span>Dispatch Hub:</span> <span style="color:var(--accent-color);">${_rescueEscapeHtml(originName)}</span></div>
                        <div class="trade-stat-row" style="margin-top:6px; border-top:1px dashed #333; padding-top:6px;">
                            <span>Fuel Transferred:</span>
                            <span style="color:var(--success); font-weight:bold;">+${_lastFuelTransferred.toFixed(1)} Units (100%)</span>
                        </div>
                        <div class="trade-stat-row"><span>Fuel Rats Standing:</span> <span style="color:var(--gold-text); font-weight:bold;">${ratRep} Rep</span></div>
                        <div class="trade-stat-row"><span>VIP Hull Patch (5+):</span> <span style="color:${isVIP ? 'var(--success)' : '#777'}; font-weight:bold;">${isVIP ? 'APPLIED FREE' : `${ratRep}/5`}</span></div>
                        <div class="trade-stat-row"><span>Salvage Tug Unlock (10+):</span> <span style="color:${isHonorary ? 'var(--success)' : '#777'}; font-weight:bold;">${isHonorary ? 'UNLOCKED' : `${ratRep}/10`}</span></div>
                    </div>
                    <div style="margin-top:10px; padding:8px 10px; background:rgba(0,224,224,0.06); border-left:2px solid var(--accent-color); font-size:11px; color:var(--item-desc-color); line-height:1.45;">
                        <b style="color:var(--accent-color); font-size:9px; letter-spacing:1px;">PILOT'S TIP:</b><br>
                        ${_rescueEscapeHtml(tipText)}
                    </div>
                </div>
            `;
        }

        detailEl.innerHTML = `
            <div style="text-align:center; padding: 18px;">
                <div style="font-size:52px; margin-bottom:10px; animation: pulse-cyan 2s infinite;">🐀</div>
                <h3 style="color:var(--warning); margin:0 0 10px 0; letter-spacing:2px;">THE FUEL RATS COLLECTIVE</h3>
                <p style="color:var(--text-color); font-size:13px; line-height:1.6; text-align:left; background:rgba(0,0,0,0.35); padding:14px; border-left:3px solid var(--warning); border-radius:4px;">
                    <i>"${_rescueEscapeHtml(pilot.quote)}"</i>
                    <br><br>
                    <b>${_rescueEscapeHtml(pilot.tug)}</b> locks umbilicals and refills your hydrogen tanks to <b>100%</b>. Standard rescues are always free, though voluntary tips or spare parts build standing with Port Nomad.
                    ${isVIP ? "<br><br><span style='color:var(--success); font-weight:bold;'>VIP PERK: 'You're good people, Captain—we welded your hull back to 100% on the house!'</span>" : ""}
                    ${isHonorary ? "<br><span style='color:var(--accent-color); font-weight:bold;'>COLLECTIVE HONOR: Deflector shields maxed &amp; reactor heat flushed!</span>" : ""}
                </p>
            </div>
        `;

        let btns = `
            <button class="action-button" style="border-color:var(--success); color:var(--success);" onclick="executeFuelRatRescue(0)">THANK THEM &amp; DEPART (Free)</button>
            <div style="display:flex; gap:8px; width:100%;">
                <button class="action-button" ${playerCredits < 100 ? 'disabled' : ''} style="flex:1; margin:0; padding:10px 6px; font-size:11px; border-color:var(--gold-text); color:var(--gold-text);" onclick="executeFuelRatRescue(100)">TIP 100c (+1 Rep)</button>
                <button class="action-button" ${playerCredits < 500 ? 'disabled' : ''} style="flex:1; margin:0; padding:10px 6px; font-size:11px; border-color:var(--gold-text); color:var(--gold-text);" onclick="executeFuelRatRescue(500)">TIP 500c (+5 Rep)</button>
            </div>
        `;
        if (isDamaged) {
            btns += `<button class="action-button" ${playerCredits < 250 ? 'disabled' : ''} style="border-color:var(--accent-color); color:var(--accent-color);" onclick="RescueUtils.fieldHullPatch()">🔧 FIELD HULL WELD (+30 Hull, 250c, +1 Rep)</button>`;
        }
        if (hasAle) {
            btns += `<button class="action-button" style="border-color:var(--warning); color:var(--warning);" onclick="RescueUtils.tipWithAle()">🍺 GIFT 1x FROTHY MOON ALE (+2 Rep)</button>`;
        }
        if (hasWine) {
            btns += `<button class="action-button" style="border-color:#DDA0DD; color:#DDA0DD;" onclick="RescueUtils.tipWithWine()">🍷 GIFT 1x ANCIENT WINE (+4 Rep)</button>`;
        }
        if (hasTech) {
            btns += `<button class="action-button" style="border-color:var(--accent-color); color:var(--accent-color);" onclick="RescueUtils.tipWithTechParts()">🔌 GIFT 2x TECH PARTS (+2 Rep)</button>`;
        }
        actionsEl.innerHTML = btns;
    }

    function executeFuelRatRescue(tipAmount = 0) {
        if (_rescueModalResolved) return;

        const safeTip = Math.max(0, Math.floor(Number(tipAmount) || 0));
        if (safeTip > 0 && playerCredits < safeTip) {
            if (typeof showToast === 'function') showToast("Insufficient credits for tip!", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }

        _rescueModalResolved = true;
        playerFuel = Math.max(playerFuel || 0, typeof MAX_FUEL !== 'undefined' ? MAX_FUEL : 220);

        if (safeTip > 0) {
            playerCredits -= safeTip;
            const repGain = safeTip >= 500 ? 5 : 1;
            if (typeof playerFactionStanding !== 'undefined') {
                playerFactionStanding['FUEL_RATS'] = (playerFactionStanding['FUEL_RATS'] || 0) + repGain;
            }
            const ledger = _getRescueLedger();
            ledger.totalTips = (ledger.totalTips || 0) + safeTip;
            _checkHonoraryMilestone();

            if (typeof logMessage === 'function') {
                logMessage(`<span style='color:var(--success)'>[ FUEL RATS ] Tipped ${_rescueFormat(safeTip)}c (+${repGain} Fuel Rats Reputation).</span>`);
            }
        }

        _applyStandingPerksAfterTip();

        if (typeof soundManager !== 'undefined') {
            if (safeTip > 0) soundManager.playBuy();
            else if (typeof soundManager.playSuccessChime === 'function') soundManager.playSuccessChime();
            else soundManager.playHail();
        }
        if (typeof showToast === 'function') showToast("TANKS REFILLED", "success");
        if (typeof logMessage === 'function') {
            logMessage("<span style='color:var(--warning)'>[ RESCUE COMPLETE ] The Fuel Rats detach umbilicals and jump back into the black. Fly safe!</span>");
        }

        rescueTargetStation = null;
        _activeRescuePilot = null;
        closeFuelRatModal();
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    function fieldHullPatch() {
        if (_rescueModalResolved) return;
        const cost = 250;
        if (typeof playerCredits === 'undefined' || playerCredits < cost) {
            if (typeof showToast === 'function') showToast("INSUFFICIENT CREDITS (250c)", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }

        _rescueModalResolved = true;
        playerCredits -= cost;
        if (typeof playerHull !== 'undefined' && typeof MAX_PLAYER_HULL !== 'undefined') {
            playerHull = Math.min(MAX_PLAYER_HULL, playerHull + 30);
        }
        if (typeof playerFactionStanding !== 'undefined') {
            playerFactionStanding['FUEL_RATS'] = (playerFactionStanding['FUEL_RATS'] || 0) + 1;
        }

        const ledger = _getRescueLedger();
        ledger.totalTips = (ledger.totalTips || 0) + cost;
        _checkHonoraryMilestone();
        _applyStandingPerksAfterTip();

        if (typeof soundManager !== 'undefined') {
            if (typeof soundManager.playRepair === 'function') soundManager.playRepair();
            else soundManager.playBuy();
        }
        if (typeof showToast === 'function') showToast("FIELD WELD COMPLETE (+30 HULL)", "success");
        if (typeof logMessage === 'function') {
            logMessage("<span style='color:var(--success)'>[ FUEL RATS ]</span> Tug mechanics ran a quick plasma-weld across your hull (+30 Hull, +1 Fuel Rats Rep, -250c).");
        }

        rescueTargetStation = null;
        _activeRescuePilot = null;
        closeFuelRatModal();
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    function _giftItemToRat(itemId, qtyNeeded, repGain, label) {
        if (_rescueModalResolved) return;
        if (typeof playerCargo === 'undefined' || (playerCargo[itemId] || 0) < qtyNeeded) return;

        _rescueModalResolved = true;
        playerCargo[itemId] -= qtyNeeded;
        if (playerCargo[itemId] <= 0) {
            delete playerCargo[itemId];
            if (window.playerCargoCostBasis) delete window.playerCargoCostBasis[itemId];
        }
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();

        if (typeof playerFactionStanding !== 'undefined') {
            playerFactionStanding['FUEL_RATS'] = (playerFactionStanding['FUEL_RATS'] || 0) + repGain;
        }

        const ledger = _getRescueLedger();
        ledger.giftsGiven = (ledger.giftsGiven || 0) + qtyNeeded;
        _checkHonoraryMilestone();
        _applyStandingPerksAfterTip();

        if (typeof soundManager !== 'undefined') soundManager.playGain();
        if (typeof showToast === 'function') showToast(`GIFTED ${label.toUpperCase()} (+${repGain} REP)`, "success");
        if (typeof logMessage === 'function') {
            logMessage(`<span style='color:var(--gold-text)'>[ FUEL RATS ]</span> The tug pilot grins as the magnetic tether hauls over ${qtyNeeded}x ${_rescueEscapeHtml(label)} (+${repGain} Fuel Rats Rep)!`);
        }

        rescueTargetStation = null;
        _activeRescuePilot = null;
        closeFuelRatModal();
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    function tipWithAle() {
        _giftItemToRat('FROTHY_MOON_ALE', 1, 2, 'Frothy Moon Ale');
    }

    function tipWithWine() {
        _giftItemToRat('ANCIENT_WINE', 1, 4, 'Ancient Wine');
    }

    function tipWithTechParts() {
        _giftItemToRat('TECH_PARTS', 2, 2, 'Tech Parts');
    }

    function closeFuelRatModal() {
        if (typeof closeGenericModal === 'function') closeGenericModal();
        if (typeof handleInteraction === 'function') handleInteraction();
        if (typeof render === 'function') render();
    }

    // ==========================================
    // --- LIVE TUG COMPASS SYNC (GAMEBUS) ---
    // ==========================================

    if (typeof GameBus !== 'undefined' && !window._rescueTickRegistered) {
        window._rescueTickRegistered = true;
        GameBus.on('TICK_PROCESSED', (tick) => {
            if (!tick || tick.interrupt) return;
            if (typeof isAwaitingRescue !== 'undefined' && isAwaitingRescue && typeof EntityManager !== 'undefined' && Array.isArray(EntityManager.entities)) {
                const liveTug = EntityManager.entities.find(e => e && e.isFuelRat);
                if (liveTug && rescueTargetStation) {
                    rescueTargetStation.x = liveTug.x;
                    rescueTargetStation.y = liveTug.y;
                }
            }
        });
    }

    // ==========================================
    // --- EMERGENCY CORE OVERLOAD ---
    // ==========================================

    function confirmSelfDestruct() {
        if (_selfDestructPending) return;
        if (typeof currentGameState !== 'undefined' && typeof GAME_STATES !== 'undefined') {
            if (currentGameState === GAME_STATES.TITLE_SCREEN || currentGameState === GAME_STATES.GAME_OVER) return;
        }
        if (typeof playerHull !== 'undefined' && playerHull <= 0) return;

        if (typeof currentCombatContext !== 'undefined' && currentCombatContext) {
            if (typeof logMessage === 'function') {
                logMessage("You're already under fire! Fight or run—reactor override is locked in combat.");
            }
            return;
        }

        if (typeof showConfirmationModal !== 'function') return;

        const safeCredits = Math.max(0, Math.floor(typeof playerCredits !== 'undefined' ? playerCredits : 0));
        const estPenalty = safeCredits - Math.floor(safeCredits * 0.75);

        showConfirmationModal(
            `WARNING: Initiating core overload will destroy your vessel and terminate your current clone (estimated respawn penalty: -${_rescueFormat(estPenalty)}c & -100 XP). PROCEED WITH SELF-DESTRUCT?`,
            () => {
                if (_selfDestructPending) return;
                _selfDestructPending = true;
                playerHull = 0;
                if (typeof soundManager !== 'undefined') soundManager.playExplosion();
                if (typeof triggerDamageEffect === 'function') triggerDamageEffect();
                setTimeout(() => {
                    _selfDestructPending = false;
                    if (typeof triggerGameOver === 'function') {
                        triggerGameOver("Intentional Core Overload (Self-Destruct)");
                    }
                }, 500);
            }
        );
    }

    // ==========================================
    // --- GLOBAL & EXTENSIBLE EXPORTS ---
    // ==========================================

    window.findNearestStation = findNearestStation;
    window.activateDistressBeacon = activateDistressBeacon;
    window.executeRescueSequence = executeRescueSequence;
    window.executeFuelRatRescue = executeFuelRatRescue;
    window.showFuelRatRescueModal = showFuelRatRescueModal;
    window.closeFuelRatModal = closeFuelRatModal;
    window.confirmSelfDestruct = confirmSelfDestruct;

    window.RescueUtils = {
        findNearestStation,
        getNearestStations,
        fieldHullPatch,
        tipWithAle,
        tipWithWine,
        tipWithTechParts,
        getCareerStats: () => ({ ..._getRescueLedger() }),
        getPilotRoster: () => FUEL_RAT_PILOTS.slice(),
        getRescueStatus: () => ({
            isAwaitingRescue: Boolean(typeof isAwaitingRescue !== 'undefined' && isAwaitingRescue),
            targetStation: typeof rescueTargetStation !== 'undefined' ? rescueTargetStation : null,
            activePilot: _activeRescuePilot,
            ratRep: (typeof playerFactionStanding !== 'undefined' && playerFactionStanding) ? (playerFactionStanding['FUEL_RATS'] || 0) : 0
        }),
        registerRatPilot: (pilotObj) => {
            if (!pilotObj || !pilotObj.callsign || !pilotObj.tug || !pilotObj.quote) return false;
            FUEL_RAT_PILOTS.push({ homeport: "Port Nomad", ...pilotObj });
            return true;
        },
        registerSurvivalTip: (tipText) => {
            if (!tipText || typeof tipText !== 'string') return false;
            const clean = tipText.trim();
            if (!clean) return false;
            SURVIVAL_TIPS.push(clean);
            return true;
        }
    };
})();

// --- END OF FILE rescue.js ---
