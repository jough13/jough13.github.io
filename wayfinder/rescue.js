// --- START OF FILE rescue.js ---

// ==========================================
// --- FUEL RATS RESCUE & EMERGENCY OPS (V3) ---
// ==========================================

(function initRescueModule() {
    let _selfDestructPending = false;
    let _activeRescuePilot = null;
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
        }
    ];

    const SURVIVAL_TIPS = [
        "Press [H] while hovering over any Star (*) or Gas Nebula (~) to scoop free hydrogen.",
        "Enter Star Systems [E] to skim Gas Giants and Ice Giants from orbit for fuel and Hydrogen-3.",
        "Port Nomad [15, 210] sells Fuel Cells at 50% of galactic base price—and awards free VIP repairs at 5+ Rep.",
        "Keep a couple of Fuel Cells or Hydrogen-3 in Cargo [I] as an instant in-flight reserve.",
        "Press [N] anytime to ping your Nav-Computer for distance and direction to the nearest safe port."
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
        return FUEL_RAT_PILOTS[Math.floor(Math.random() * FUEL_RAT_PILOTS.length)] || FUEL_RAT_PILOTS[0];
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

    // ==========================================
    // --- NEAREST SAFE HARBOR RESOLVER ---
    // ==========================================

    function findNearestStation(px, py, options = {}) {
        const includePlayerOutposts = options.includePlayerOutposts !== false;
        const starbaseChar = typeof STARBASE_CHAR_VAL !== 'undefined' ? STARBASE_CHAR_VAL : '#';
        const planetChar = typeof PLANET_CHAR_VAL !== 'undefined' ? PLANET_CHAR_VAL : 'O';
        const outpostChar = typeof OUTPOST_CHAR_VAL !== 'undefined' ? OUTPOST_CHAR_VAL : 'H';

        let nearest = null;
        let minDistSq = Infinity;

        if (typeof LOCATIONS_DATA !== 'undefined') {
            for (const key in LOCATIONS_DATA) {
                const loc = LOCATIONS_DATA[key];
                if (!loc || !loc.coords || loc.isLandmark) continue;

                // Skip Planet Xerxes if Layer 1 is still sealed
                if (key === "Planet Xerxes" && (typeof xerxesPuzzleLevel === 'undefined' || xerxesPuzzleLevel < 1)) {
                    continue;
                }

                const isPort = loc.type === starbaseChar || loc.type === planetChar || loc.type === outpostChar || loc.isMajorHub;
                if (!isPort) continue;

                const dx = loc.coords.x - px;
                const dy = loc.coords.y - py;
                const distSq = (dx * dx) + (dy * dy);
                if (distSq < minDistSq) {
                    minDistSq = distSq;
                    nearest = {
                        name: loc.name || key,
                        x: loc.coords.x,
                        y: loc.coords.y,
                        distance: Math.floor(Math.sqrt(distSq)),
                        bearing: _rescueBearing(dx, dy)
                    };
                }
            }
        }

        // Also check player-constructed deep-space waystations
        if (includePlayerOutposts && typeof worldStateDeltas !== 'undefined' && worldStateDeltas) {
            for (const key in worldStateDeltas) {
                const d = worldStateDeltas[key];
                if (!d || !d.isPlayerOwned || !d.isTinyOutpost) continue;
                const coords = key.split('_')[0].split(',').map(Number);
                const ox = !isNaN(coords[0]) ? coords[0] : d.x;
                const oy = !isNaN(coords[1]) ? coords[1] : d.y;
                if (typeof ox !== 'number' || typeof oy !== 'number' || isNaN(ox) || isNaN(oy)) continue;

                const dx = ox - px;
                const dy = oy - py;
                const distSq = (dx * dx) + (dy * dy);
                if (distSq < minDistSq) {
                    minDistSq = distSq;
                    nearest = {
                        name: d.name || "Player Waystation",
                        x: ox,
                        y: oy,
                        distance: Math.floor(Math.sqrt(distSq)),
                        bearing: _rescueBearing(dx, dy)
                    };
                }
            }
        }

        const fallbackX = (typeof MAP_WIDTH !== 'undefined' ? MAP_WIDTH : 40) - 7;
        const fallbackY = (typeof MAP_HEIGHT !== 'undefined' ? MAP_HEIGHT : 22) - 5;
        return nearest || {
            name: "Starbase Alpha",
            x: fallbackX,
            y: fallbackY,
            distance: Math.floor(Math.sqrt(Math.pow(fallbackX - px, 2) + Math.pow(fallbackY - py, 2))),
            bearing: _rescueBearing(fallbackX - px, fallbackY - py)
        };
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

        if (typeof isAwaitingRescue !== 'undefined' && isAwaitingRescue) {
            let liveNote = "";
            if (typeof EntityManager !== 'undefined' && Array.isArray(EntityManager.entities)) {
                const tug = EntityManager.entities.find(e => e && e.isFuelRat);
                if (tug) {
                    const dx = tug.x - playerX;
                    const dy = tug.y - playerY;
                    const steps = Math.max(1, Math.max(Math.abs(dx), Math.abs(dy)));
                    liveNote = ` Tug is ${Math.ceil(steps / 3)} cycle(s) away (${_rescueBearing(dx, dy)}).`;
                }
            }
            if (typeof logMessage === 'function') {
                logMessage(`<span style='color:var(--warning)'>Rescue is already en route!${liveNote} Hold position and wait (Space / .).</span>`);
            }
            return;
        }

        // Helpful reminder if the player has usable fuel items sitting in their hold
        if (typeof playerCargo !== 'undefined' && ((playerCargo['FUEL_CELLS'] || 0) > 0 || (playerCargo['HYDROGEN_3'] || 0) > 0)) {
            if (typeof logMessage === 'function') {
                logMessage("<span style='color:var(--accent-color)'>[ REMINDER ] You also have reserve Fuel Cells / Hydrogen-3 in Cargo (I) that can be activated immediately.</span>");
            }
        }

        rescueFeePaid = 0;
        freebieUsed = false;

        const nearestHub = findNearestStation(playerX, playerY);
        const dx = nearestHub.x - playerX;
        const dy = nearestHub.y - playerY;
        const rawDist = Math.sqrt((dx * dx) + (dy * dy));
        const MAX_SPAWN_DIST = 18;

        let spawnX = nearestHub.x;
        let spawnY = nearestHub.y;

        if (rawDist > MAX_SPAWN_DIST) {
            const ratio = MAX_SPAWN_DIST / rawDist;
            spawnX = Math.round(playerX + dx * ratio);
            spawnY = Math.round(playerY + dy * ratio);
        } else if (rawDist < 2) {
            spawnX = playerX + 3;
            spawnY = playerY;
        }

        _activeRescuePilot = _pickRandomPilot();
        _lastDispatchHubName = nearestHub.name;
        rescueTargetStation = {
            name: nearestHub.name,
            x: spawnX,
            y: spawnY
        };
        isAwaitingRescue = true;

        if (typeof EntityManager !== 'undefined') {
            const alreadyActive = Array.isArray(EntityManager.entities) && EntityManager.entities.some(e => e && e.isFuelRat);
            if (!alreadyActive) {
                EntityManager.add({
                    x: spawnX,
                    y: spawnY,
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

        const stepsDist = Math.max(1, Math.max(Math.abs(playerX - spawnX), Math.abs(playerY - spawnY)));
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
        playerFuel = maxF;
        _lastFuelTransferred = Math.max(0, Math.round((maxF - prevFuel) * 10) / 10);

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
                    <b>${_rescueEscapeHtml(pilot.tug)}</b> locks umbilicals and refills your hydrogen tanks to <b>100%</b>. Standard rescues are always free, though voluntary tips build standing with Port Nomad.
                    ${isVIP ? "<br><br><span style='color:var(--success); font-weight:bold;'>VIP PERK: 'You're good people, Captain—we welded your hull back to 100% on the house!'</span>" : ""}
                    ${isHonorary ? "<br><span style='color:var(--accent-color); font-weight:bold;'>COLLECTIVE HONOR: Deflector shields maxed &amp; reactor heat flushed!</span>" : ""}
                </p>
            </div>
        `;

        let btns = `
            <button class="action-button" style="border-color:var(--success); color:var(--success);" onclick="executeFuelRatRescue(0)">THANK THEM &amp; DEPART (Free)</button>
            <button class="action-button" ${playerCredits < 100 ? 'disabled' : ''} style="border-color:var(--gold-text); color:var(--gold-text);" onclick="executeFuelRatRescue(100)">TIP 100c (+1 Rep)</button>
            <button class="action-button" ${playerCredits < 500 ? 'disabled' : ''} style="border-color:var(--gold-text); color:var(--gold-text);" onclick="executeFuelRatRescue(500)">TIP 500c (+5 Rep)</button>
        `;
        if (hasAle) {
            btns += `<button class="action-button" style="border-color:var(--warning); color:var(--warning);" onclick="RescueUtils.tipWithAle()">🍺 GIFT 1x FROTHY MOON ALE (+2 Rep)</button>`;
        }
        if (hasWine) {
            btns += `<button class="action-button" style="border-color:#DDA0DD; color:#DDA0DD;" onclick="RescueUtils.tipWithWine()">🍷 GIFT 1x ANCIENT WINE (+4 Rep)</button>`;
        }
        actionsEl.innerHTML = btns;
    }

    function executeFuelRatRescue(tipAmount = 0) {
        const safeTip = Math.max(0, Math.floor(Number(tipAmount) || 0));
        if (safeTip > 0 && playerCredits < safeTip) {
            if (typeof showToast === 'function') showToast("Insufficient credits for tip!", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }

        playerFuel = typeof MAX_FUEL !== 'undefined' ? MAX_FUEL : 220;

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

        if (typeof playerFactionStanding !== 'undefined' && (playerFactionStanding['FUEL_RATS'] || 0) >= 5) {
            playerHull = typeof MAX_PLAYER_HULL !== 'undefined' ? MAX_PLAYER_HULL : 100;
            if (typeof GameBus !== 'undefined') GameBus.emit('UI_REFRESH_REQUESTED');
        }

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

    function _giftBottleToRat(itemId, repGain, label) {
        if (typeof playerCargo === 'undefined' || (playerCargo[itemId] || 0) < 1) return;
        playerCargo[itemId] -= 1;
        if (playerCargo[itemId] <= 0) {
            delete playerCargo[itemId];
            if (window.playerCargoCostBasis) delete window.playerCargoCostBasis[itemId];
        }
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();

        if (typeof playerFactionStanding !== 'undefined') {
            playerFactionStanding['FUEL_RATS'] = (playerFactionStanding['FUEL_RATS'] || 0) + repGain;
            if (playerFactionStanding['FUEL_RATS'] >= 5 && typeof MAX_PLAYER_HULL !== 'undefined') {
                playerHull = MAX_PLAYER_HULL;
            }
        }

        const ledger = _getRescueLedger();
        ledger.giftsGiven = (ledger.giftsGiven || 0) + 1;
        _checkHonoraryMilestone();

        if (typeof soundManager !== 'undefined') soundManager.playGain();
        if (typeof showToast === 'function') showToast(`GIFTED ${label.toUpperCase()} (+${repGain} REP)`, "success");
        if (typeof logMessage === 'function') {
            logMessage(`<span style='color:var(--gold-text)'>[ FUEL RATS ]</span> The tug pilot grins as the magnetic tether hauls over 1x ${_rescueEscapeHtml(label)} (+${repGain} Fuel Rats Rep)!`);
        }

        rescueTargetStation = null;
        _activeRescuePilot = null;
        closeFuelRatModal();
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    function tipWithAle() {
        _giftBottleToRat('FROTHY_MOON_ALE', 2, 'Frothy Moon Ale');
    }

    function tipWithWine() {
        _giftBottleToRat('ANCIENT_WINE', 4, 'Ancient Wine');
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
        tipWithAle,
        tipWithWine,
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
        }
    };
})();

// --- END OF FILE rescue.js ---
