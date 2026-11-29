// --- START OF FILE rescue.js ---

// ==========================================
// --- FUEL RATS RESCUE & EMERGENCY OPS (V2) ---
// ==========================================

(function initRescueModule() {
    let _selfDestructPending = false;
    let _activeRescuePilot = null;
    let _lastFuelTransferred = 0;

    const FUEL_RAT_PILOTS = [
        {
            callsign: "'Rusty' Callaghan",
            tug: "RTV Nomad's Promise",
            quote: "We have fuel. You don't. Any questions?"
        },
        {
            callsign: "'Sparks' Kowalski",
            tug: "RTV Cryo-Hound",
            quote: "Magnetic clamps locked, umbilical green! Next time scoop a yellow dwarf before the gauges turn red, Captain."
        },
        {
            callsign: "'Deuterium' Vega",
            tug: "RTV Amber Lantern",
            quote: "Came in hot from the inner lanes—nothing beats the smell of fresh hydrogen in the vacuum."
        },
        {
            callsign: "'Torch' Brennan",
            tug: "RTV Last Drop",
            quote: "Hold steady while we equalize tank pressure. Nobody freezes in the black on my watch."
        },
        {
            callsign: "'Siphon' Tanaka",
            tug: "RTV Star-Skimmer",
            quote: "Funny how the tank always runs dry two clicks past the last star. Lucky for you, we listen to channel Z."
        },
        {
            callsign: "'Cold-Start' Osei",
            tug: "RTV Port Nomad IV",
            quote: "Fuel flow nominal and injectors primed. Remember—the Collective runs on goodwill and good coffee."
        }
    ];

    // ==========================================
    // --- INTERNAL HELPERS ---
    // ==========================================

    function _rescueEscapeHtml(value) {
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

    function _rescueFormat(num) {
        if (typeof formatNumber === 'function') return formatNumber(num);
        return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    function _pickRandomPilot() {
        return FUEL_RAT_PILOTS[Math.floor(Math.random() * FUEL_RAT_PILOTS.length)] || FUEL_RAT_PILOTS[0];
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

                const dx = px - loc.coords.x;
                const dy = py - loc.coords.y;
                const distSq = (dx * dx) + (dy * dy);
                if (distSq < minDistSq) {
                    minDistSq = distSq;
                    nearest = {
                        name: loc.name || key,
                        x: loc.coords.x,
                        y: loc.coords.y,
                        distance: Math.floor(Math.sqrt(distSq))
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

                const dx = px - ox;
                const dy = py - oy;
                const distSq = (dx * dx) + (dy * dy);
                if (distSq < minDistSq) {
                    minDistSq = distSq;
                    nearest = {
                        name: d.name || "Player Waystation",
                        x: ox,
                        y: oy,
                        distance: Math.floor(Math.sqrt(distSq))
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
            distance: Math.floor(Math.sqrt(Math.pow(px - fallbackX, 2) + Math.pow(py - fallbackY, 2)))
        };
    }

    // ==========================================
    // --- DISTRESS BEACON & RESCUE SEQUENCE ---
    // ==========================================

    function activateDistressBeacon() {
        const fuelThreshold = (typeof BASE_FUEL_PER_MOVE !== 'undefined' ? BASE_FUEL_PER_MOVE : 0.8) * 3;
        if (typeof playerFuel !== 'undefined' && playerFuel > fuelThreshold) {
            if (typeof logMessage === 'function') {
                logMessage("Fuel systems operational. Save the distress beacon for an actual emergency.");
            }
            if (typeof showToast === 'function') showToast("FUEL SYSTEMS NOMINAL", "info");
            return;
        }
        if (typeof currentCombatContext !== 'undefined' && currentCombatContext) {
            if (typeof logMessage === 'function') {
                logMessage("Cannot broadcast distress signal during combat! Signal jammed.");
            }
            return;
        }
        if (typeof isAwaitingRescue !== 'undefined' && isAwaitingRescue) {
            if (typeof logMessage === 'function') {
                logMessage("<span style='color:var(--warning)'>Rescue is already en route! Hold your position and wait (Space / .).</span>");
            }
            return;
        }

        // Fuel Rats standard rescues are always free—supported strictly by voluntary tips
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
            // Ensure visible approach even if stranded adjacent to a station
            spawnX = playerX + 3;
            spawnY = playerY;
        }

        _activeRescuePilot = _pickRandomPilot();
        rescueTargetStation = {
            name: nearestHub.name,
            x: spawnX,
            y: spawnY
        };
        isAwaitingRescue = true;

        // Avoid spawning duplicate tugs if one somehow lingered in EntityManager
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

        // Immediately transfer fuel on rendezvous so pressing Esc/X can never leave the player stranded
        const maxF = typeof MAX_FUEL !== 'undefined' ? MAX_FUEL : 220;
        const prevFuel = typeof playerFuel !== 'undefined' ? playerFuel : 0;
        playerFuel = maxF;
        _lastFuelTransferred = Math.max(0, Math.round((maxF - prevFuel) * 10) / 10);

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
        const originName = (typeof rescueTargetStation !== 'undefined' && rescueTargetStation && rescueTargetStation.name)
            ? rescueTargetStation.name
            : "Port Nomad";
        const ratRep = (typeof playerFactionStanding !== 'undefined' && playerFactionStanding) ? (playerFactionStanding['FUEL_RATS'] || 0) : 0;
        const isVIP = ratRep >= 5;
        const isHonorary = ratRep >= 10;
        const hasAle = typeof playerCargo !== 'undefined' && (playerCargo['FROTHY_MOON_ALE'] || 0) > 0;

        if (listEl) {
            listEl.innerHTML = `
                <div style="padding:16px;">
                    <div style="font-size:10px; color:var(--warning); letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid #333; padding-bottom:6px;">
                        COLLECTIVE DISPATCH LOG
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
                    <p style="font-size:11px; color:var(--item-desc-color); font-style:italic; margin-top:12px; line-height:1.5;">
                        "No spacer dies cold in the black while another ship still has hydrogen to spare."
                    </p>
                </div>
            `;
        }

        detailEl.innerHTML = `
            <div style="text-align:center; padding: 20px;">
                <div style="font-size:56px; margin-bottom:12px; animation: pulse-cyan 2s infinite;">🐀</div>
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
        actionsEl.innerHTML = btns;
    }

    function executeFuelRatRescue(tipAmount = 0) {
        const safeTip = Math.max(0, Math.floor(Number(tipAmount) || 0));
        if (safeTip > 0 && playerCredits < safeTip) {
            if (typeof showToast === 'function') showToast("Insufficient credits for tip!", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }

        // Ensure tanks & VIP hull repair remain maxed (in case called directly)
        playerFuel = typeof MAX_FUEL !== 'undefined' ? MAX_FUEL : 220;

        if (safeTip > 0) {
            playerCredits -= safeTip;
            const repGain = safeTip >= 500 ? 5 : 1;
            if (typeof playerFactionStanding !== 'undefined') {
                playerFactionStanding['FUEL_RATS'] = (playerFactionStanding['FUEL_RATS'] || 0) + repGain;
            }
            if (typeof logMessage === 'function') {
                logMessage(`<span style='color:var(--success)'>[ FUEL RATS ] Tipped ${_rescueFormat(safeTip)}c (+${repGain} Fuel Rats Reputation).</span>`);
            }
        }

        if (typeof playerFactionStanding !== 'undefined' && (playerFactionStanding['FUEL_RATS'] || 0) >= 5) {
            playerHull = typeof MAX_PLAYER_HULL !== 'undefined' ? MAX_PLAYER_HULL : 100;
            if (typeof GameBus !== 'undefined') GameBus.emit('UI_REFRESH_REQUESTED');
        }

        if (typeof soundManager !== 'undefined') soundManager.playBuy();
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

    function tipWithAle() {
        if (typeof playerCargo === 'undefined' || (playerCargo['FROTHY_MOON_ALE'] || 0) < 1) return;
        playerCargo['FROTHY_MOON_ALE'] -= 1;
        if (playerCargo['FROTHY_MOON_ALE'] <= 0) {
            delete playerCargo['FROTHY_MOON_ALE'];
            if (window.playerCargoCostBasis) delete window.playerCargoCostBasis['FROTHY_MOON_ALE'];
        }
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();

        if (typeof playerFactionStanding !== 'undefined') {
            playerFactionStanding['FUEL_RATS'] = (playerFactionStanding['FUEL_RATS'] || 0) + 2;
            if (playerFactionStanding['FUEL_RATS'] >= 5 && typeof MAX_PLAYER_HULL !== 'undefined') {
                playerHull = MAX_PLAYER_HULL;
            }
        }

        if (typeof soundManager !== 'undefined') soundManager.playGain();
        if (typeof showToast === 'function') showToast("GIFTED ALE (+2 FUEL RATS REP)", "success");
        if (typeof logMessage === 'function') {
            logMessage("<span style='color:var(--gold-text)'>[ FUEL RATS ]</span> The tug pilot grins as the magnetic tether hauls over a cold bottle of Frothy Moon Ale (+2 Fuel Rats Rep)!");
        }

        rescueTargetStation = null;
        _activeRescuePilot = null;
        closeFuelRatModal();
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    function closeFuelRatModal() {
        if (typeof closeGenericModal === 'function') closeGenericModal();
        if (typeof handleInteraction === 'function') handleInteraction();
        if (typeof render === 'function') render();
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

        showConfirmationModal(
            "WARNING: Initiating core overload will destroy your vessel and instantly terminate your current clone (25% credit penalty on respawn). PROCEED WITH SELF-DESTRUCT?",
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
        getRescueStatus: () => ({
            isAwaitingRescue: Boolean(typeof isAwaitingRescue !== 'undefined' && isAwaitingRescue),
            targetStation: typeof rescueTargetStation !== 'undefined' ? rescueTargetStation : null,
            activePilot: _activeRescuePilot,
            ratRep: (typeof playerFactionStanding !== 'undefined' && playerFactionStanding) ? (playerFactionStanding['FUEL_RATS'] || 0) : 0
        }),
        registerRatPilot: (pilotObj) => {
            if (!pilotObj || !pilotObj.callsign || !pilotObj.tug || !pilotObj.quote) return false;
            FUEL_RAT_PILOTS.push(pilotObj);
            return true;
        }
    };
})();

// --- END OF FILE rescue.js ---
