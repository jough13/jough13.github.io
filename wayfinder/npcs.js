// --- START OF FILE npcs.js ---

// ==========================================
// --- AMBIENT NPC TRAFFIC & COMMS (V3) ---
// ==========================================

const NPC_SHIP_TYPES = [
    {
        id: "CIVILIAN_HAULER",
        name: "Civilian Hauler",
        char: "=",
        color: "#AAAAAA",
        shipClass: "Light Freighter",
        faction: "INDEPENDENT",
        desc: "A sluggish, heavily laden cargo vessel.",
        image: "assets/civ_hauler.png",
        hails: [
            "Just keeping my head down and my engines hot.",
            "If you're looking for work, Starbase Alpha is hiring.",
            "Subspace chatter says the Kepler Nebula is acting up again."
        ],
        combatProfile: "BRUISER"
    },
    {
        id: "INDEPENDENT_MINER",
        name: "Independent Miner",
        char: "m",
        color: "#C27E0E",
        shipClass: "Rock-Hopper Barge",
        faction: "INDEPENDENT",
        desc: "A rugged rock-hopper covered in plasma burns.",
        image: "assets/independent_miner.png",
        hails: [
            "Good hunting out there, spacer.",
            "These asteroids are stripped bare. Moving to the next sector.",
            "My sensors are picking up weird echoes today..."
        ],
        combatProfile: "RAIDER"
    },
    {
        id: "CONCORD_PATROL",
        name: "Concord Patrol",
        char: "V",
        color: "#00E0E0",
        shipClass: "Aegis Patrol Cutter",
        faction: "CONCORD",
        desc: "A heavily armed peacekeeper. Don't cause trouble.",
        image: "assets/concord_patrol.png",
        hails: [
            "Concord Security. Maintain your current vector and stay out of trouble.",
            "We are tracking known pirate activity in this sector. Be advised.",
            "Scan complete. Your registry is clean. Move along."
        ],
        combatProfile: "CONCORD_PATROL"
    },
    {
        id: "CYGNUS_RESEARCHER",
        name: "Cygnus Survey Vessel",
        char: "s",
        color: "#66CCFF",
        shipClass: "Deep-Space Surveyor",
        faction: "CONCORD",
        desc: "A University of Cygnus astrometric ship bristling with interferometric dishes.",
        image: "assets/scientist.png",
        hails: [
            "Calibrating long-baseline optics. Please keep thruster plumes clear of our starboard array!",
            "Cygnus Prime is offering steep grants for Quasar and Pulsar spectroscopy right now.",
            "We just logged a three-note harmonic echo off the outer rim. Fascinating readings."
        ],
        combatProfile: "CONCORD_PATROL"
    },
    {
        id: "FRONTIER_COURIER",
        name: "Free-Trader Courier",
        char: "c",
        color: "#FFD700",
        shipClass: "Courier",
        faction: "INDEPENDENT",
        desc: "A sleek, fast courier running express freight and rim dispatches between frontier hubs.",
        image: "assets/courier.png",
        hails: [
            "Time is credits, Captain—got fresh Frothy Moon Ale moving east if you're buying.",
            "Watch your fuel gauge past Sector 10. Port Nomad's always a good waypoint.",
            "Clear lanes and steady burns, Wayfinder."
        ],
        combatProfile: "STRIKER"
    }
];

window.NPC_SHIP_TYPES = NPC_SHIP_TYPES;

(function initNPCsModule() {
    const HIGH_SPEC_SCANNERS = new Set([
        'SCANNER_NEXSTAR_4SE',
        'SCANNER_CONCORD_MILITARY',
        'SCANNER_CYGNUS_SPECTROMETER',
        'SCANNER_ECLIPSE_PHANTOM_SUITE',
        'SCANNER_KTHARR_WAR_ARRAY'
    ]);

    const PROTECTED_CONTRABAND_IDS = new Set([
        'WAYFINDER_CORE',
        'VOID_ENGINE_CORE'
    ]);

    function _npcEscapeHtml(value) {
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

    function _npcEscapeJsArg(value) {
        return String(value === undefined || value === null ? "" : value)
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'");
    }

    function _npcHasPerk(perkId) {
        if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
        if (typeof playerPerks === 'undefined' || !playerPerks) return false;
        if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
        if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
        return false;
    }

    function _findNpcById(npcId) {
        if (typeof EntityManager === 'undefined' || !Array.isArray(EntityManager.entities)) return null;
        return EntityManager.entities.find(e => e && e.id === npcId) || null;
    }

    function _countDumpableContraband() {
        if (typeof playerCargo === 'undefined' || typeof COMMODITIES === 'undefined') return 0;
        let total = 0;
        for (const itemID in playerCargo) {
            if (PROTECTED_CONTRABAND_IDS.has(itemID)) continue;
            if (COMMODITIES[itemID] && COMMODITIES[itemID].illegal && playerCargo[itemID] > 0) {
                total += playerCargo[itemID];
            }
        }
        return total;
    }

    // ==========================================
    // --- AMBIENT TRAFFIC SPAWNER ---
    // ==========================================

    function spawnAmbientNPCs() {
        if (typeof EntityManager === 'undefined' || !Array.isArray(EntityManager.entities)) return;
        const currentNPCs = EntityManager.entities.filter(e => e && e.isNPC && !e.isFuelRat && !e.isColonyHauler).length;
        const slotsFree = 4 - currentNPCs;
        if (slotsFree <= 0) return;

        const numNPCs = Math.min(slotsFree, Math.floor(Math.random() * 2) + 1);
        const viewW = typeof VIEWPORT_WIDTH_TILES !== 'undefined' ? VIEWPORT_WIDTH_TILES : 25;
        const localFaction = (typeof getFactionAt === 'function' && typeof playerX !== 'undefined' && typeof playerY !== 'undefined')
            ? getFactionAt(playerX, playerY)
            : 'INDEPENDENT';

        for (let i = 0; i < numNPCs; i++) {
            if (!Array.isArray(NPC_SHIP_TYPES) || NPC_SHIP_TYPES.length === 0) return;

            // Keep Concord patrols rare deep inside hostile K'tharr/Eclipse space so territory traffic feels authentic
            let pool = NPC_SHIP_TYPES;
            if ((localFaction === 'KTHARR' || localFaction === 'ECLIPSE') && Math.random() < 0.85) {
                const nonConcord = NPC_SHIP_TYPES.filter(t => t.faction !== 'CONCORD');
                if (nonConcord.length > 0) pool = nonConcord;
            }
            const type = pool[Math.floor(Math.random() * pool.length)];

            // Find a safe spawn coordinate (not inside a Black Hole or stacked on another entity)
            let sx = null;
            let sy = null;
            const spawnDist = Math.floor(viewW / 2) + 2;

            for (let attempt = 0; attempt < 6; attempt++) {
                const angle = Math.random() * Math.PI * 2;
                const candX = Math.floor(playerX + Math.cos(angle) * spawnDist);
                const candY = Math.floor(playerY + Math.sin(angle) * spawnDist);
                const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(candX, candY) : '.';
                const ch = typeof getTileChar === 'function' ? getTileChar(tile) : tile;
                const bhChar = typeof BLACK_HOLE_CHAR_VAL !== 'undefined' ? BLACK_HOLE_CHAR_VAL : 'B';

                if (ch !== bhChar && EntityManager.getAt(candX, candY).length === 0) {
                    sx = candX;
                    sy = candY;
                    break;
                }
            }
            if (sx === null || sy === null) continue;

            EntityManager.add({
                x: sx,
                y: sy,
                isNPC: true,
                hasSensorCone: true,
                ...type
            });
        }
    }

    // ==========================================
    // --- NPC INTERACTION & COMMS ---
    // ==========================================

    function interactWithNPC(npc) {
        if (!npc || typeof openGenericModal !== 'function') return;

        openGenericModal("PROXIMITY ALERT");
        const modalContent = document.getElementById('genericModalContent');
        if (!modalContent) return;

        modalContent.style.cssText = "display: block; overflow-y: auto;";

        // Persist transponder ID & threat level on this specific NPC instance
        const safeNameRaw = String(npc.name || "Vessel");
        if (!npc.transponderId) {
            npc.transponderId = `${safeNameRaw.replace(/[^A-Za-z]/g, '').substring(0, 3).toUpperCase() || 'NVC'}-${Math.floor(Math.random() * 9000) + 1000}`;
        }
        if (!npc.level) {
            npc.level = Math.floor(Math.random() * 5) + 1;
        }

        const safeName = _npcEscapeHtml(safeNameRaw);
        const safeColor = npc.color || 'var(--accent-color)';
        const safeNpcId = _npcEscapeJsArg(npc.id);

        let imageHtml = '';
        if (npc.image) {
            imageHtml = `
                <img src="${_npcEscapeHtml(npc.image)}" alt="${safeName}"
                     onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='block';"
                     style="width: 112px; height: 112px; border-radius: 50%; border: 2px solid ${safeColor};
                            object-fit: cover; object-position: top; margin-bottom: 12px; background: #000;
                            box-shadow: 0 0 15px ${safeColor};">
                <div style="display:none; font-size:56px; margin-bottom:12px; color:${safeColor}; text-shadow: 0 0 15px ${safeColor};">${_npcEscapeHtml(npc.char || 'V')}</div>
            `;
        } else {
            imageHtml = `
                <div style="font-size:56px; margin-bottom:12px; color:${safeColor}; text-shadow: 0 0 15px ${safeColor};">${_npcEscapeHtml(npc.char || 'V')}</div>
            `;
        }

        const shipClass = npc.shipClass || (npc.faction === 'CONCORD' ? 'Patrol Cruiser' : npc.faction === 'KTHARR' ? 'War Barge' : 'Modified Freighter');
        const threatLvl = npc.level;

        let statusText = "ON PATROL";
        let statusColor = "var(--success)";
        if (npc.state === 'DOCKED') {
            statusText = "DOCKED (ENGINES COLD)";
            statusColor = "var(--item-desc-color)";
        } else if (npc.state === 'DOCKING') {
            statusText = "APPROACHING STATION";
            statusColor = "var(--accent-color)";
        } else if (npc.vx !== 0 || npc.vy !== 0) {
            statusText = "IN TRANSIT";
        }

        const commsText = (npc.dialogue && npc.dialogue.length > 0)
            ? npc.dialogue[0]
            : ((npc.hails && npc.hails.length > 0) ? npc.hails[0] : "We are transmitting our transponder codes. Please maintain safe distance.");

        const contrabandUnits = _countDumpableContraband();
        const showDumpBtn = npc.faction === 'CONCORD' && contrabandUnits > 0;
        const canRequestFuelAid = npc.faction === 'FUEL_RATS' && !npc.fuelAidGiven &&
            typeof playerFuel !== 'undefined' && typeof MAX_FUEL !== 'undefined' && playerFuel < MAX_FUEL * 0.6;

        modalContent.innerHTML = `
            <div style="display: flex; flex-direction: column; align-items: center; text-align: center; padding: 10px 20px;">
                
                ${imageHtml}
                
                <h3 style="color:${safeColor}; margin: 0 0 4px 0; font-size: 20px; text-transform: uppercase; letter-spacing: 1px;">${safeName}</h3>
                <div style="color:var(--item-desc-color); font-size:11px; margin-bottom:14px; letter-spacing: 2px;">
                    FACTION ALLIANCE: ${_npcEscapeHtml(npc.faction || 'INDEPENDENT')}
                </div>

                <div style="width: 100%; text-align:left; background: var(--bg-color); border: 1px solid var(--border-color); padding: 12px; border-radius: 4px; margin-bottom: 14px; box-sizing: border-box;">
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                        <div>
                            <span style="font-size:9px; color:var(--accent-color); display:block; margin-bottom:1px;">TRANSPONDER ID</span>
                            <div style="font-size:12px; font-weight:bold; color:var(--text-color);">${_npcEscapeHtml(npc.transponderId)}</div>
                        </div>
                        <div>
                            <span style="font-size:9px; color:var(--accent-color); display:block; margin-bottom:1px;">VESSEL CLASS</span>
                            <div style="font-size:12px; font-weight:bold; color:var(--text-color);">${_npcEscapeHtml(shipClass)}</div>
                        </div>
                        <div>
                            <span style="font-size:9px; color:var(--accent-color); display:block; margin-bottom:1px;">THREAT ASSESSMENT</span>
                            <div style="font-size:12px; font-weight:bold; color:${threatLvl > 3 ? 'var(--danger)' : 'var(--warning)'};">LEVEL ${threatLvl}</div>
                        </div>
                        <div>
                            <span style="font-size:9px; color:var(--accent-color); display:block; margin-bottom:1px;">CURRENT VECTOR</span>
                            <div style="font-size:12px; font-weight:bold; color:${statusColor};">${statusText}</div>
                        </div>
                    </div>
                </div>
                
                <p style="color:var(--item-desc-color); font-size:12px; line-height: 1.5; margin: 0 0 12px 0;">${_npcEscapeHtml(npc.desc || "A standard vessel making its way through the sector.")}</p>
                
                <div style="width: 100%; padding:14px; background:rgba(0,0,0,0.5); border:1px dashed ${safeColor}; border-radius:4px; font-style:italic; box-sizing: border-box; font-size:13px;">
                    "${_npcEscapeHtml(commsText)}"
                </div>

                <div id="tacticalScanResults" style="width: 100%; margin-top: 12px;"></div>

                <div class="trade-btn-group" style="margin-top: 16px; width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                    <button class="action-button" onclick="closeGenericModal()">
                        MAINTAIN COURSE
                    </button>
                    <button class="action-button" onclick="initiateShipToShipTrade('${safeNpcId}')" style="border-color:var(--gold-text); color:var(--gold-text);">
                        REQUEST TRADE
                    </button>
                    <button class="action-button" onclick="NPCUtils.exchangeIntel('${safeNpcId}')" style="border-color:var(--success); color:var(--success);">
                        EXCHANGE INTEL
                    </button>
                    <button class="action-button" onclick="scanNPCCargo('${safeNpcId}')" style="border-color:var(--accent-color); color:var(--accent-color);">
                        TACTICAL SCAN
                    </button>

                    ${canRequestFuelAid ? `
                    <button class="action-button" style="grid-column: span 2; border-color:var(--warning); color:var(--warning);" onclick="NPCUtils.requestFuelAid('${safeNpcId}')">
                        ⛽ REQUEST COURTESY FUEL (+40 FUEL — FREE)
                    </button>
                    ` : ''}

                    ${showDumpBtn ? `
                    <button class="action-button danger-btn" style="grid-column: span 2;" onclick="dumpAllContraband()">
                        🚨 DUMP CONTRABAND (${contrabandUnits}u)
                    </button>
                    ` : ''}
                    
                    <button class="action-button danger-btn" style="grid-column: span 2;" onclick="commitPiracy('${safeNpcId}')">
                        ⚠️ POWER WEAPONS (ACT OF PIRACY)
                    </button>
                </div>
            </div>
        `;
    }

    function requestFuelRatCourtesyFuel(npcId) {
        const npc = _findNpcById(npcId);
        if (!npc || npc.faction !== 'FUEL_RATS' || npc.fuelAidGiven) return;
        if (typeof playerFuel === 'undefined' || typeof MAX_FUEL === 'undefined' || playerFuel >= MAX_FUEL) return;

        npc.fuelAidGiven = true;
        const prevFuel = playerFuel;
        playerFuel = Math.min(MAX_FUEL, Math.round((playerFuel + 40) * 10) / 10);
        const added = Math.max(0, Math.round((playerFuel - prevFuel) * 10) / 10);

        if (typeof unlockLoreEntry === 'function') unlockLoreEntry('FACTION_FUEL_RATS');
        if (typeof soundManager !== 'undefined') soundManager.playBuy();
        if (typeof showToast === 'function') showToast(`FUEL RATS TOP-OFF: +${added.toFixed(1)} FUEL`, "success");
        if (typeof logMessage === 'function') {
            logMessage(`<span style='color:var(--warning)'>[ FUEL RATS PATROL ]</span> ${_npcEscapeHtml(npc.name)} tethered a transfer line and topped off <b>+${added.toFixed(1)} Fuel</b> on the house! "Fly safe, Wayfinder!"`);
        }
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
        if (typeof autoSaveGame === 'function') autoSaveGame();
        interactWithNPC(npc);
    }

    function exchangeNPCIntel(npcId) {
        const npc = _findNpcById(npcId);
        const resultsContainer = document.getElementById('tacticalScanResults');
        if (!npc || !resultsContainer) return;

        if (typeof soundManager !== 'undefined') {
            if (typeof soundManager.playHail === 'function') soundManager.playHail();
            else soundManager.playUIHover();
        }

        let intelText = "";
        if (typeof RumorManager !== 'undefined' && typeof RumorManager.getNextRumor === 'function') {
            intelText = RumorManager.getNextRumor(true);
        } else if (typeof findNearestStation === 'function') {
            const st = findNearestStation(playerX, playerY);
            intelText = st
                ? `Nearest safe harbor is ${st.name} at [${st.x}, ${-st.y}]. Watch your fuel out here.`
                : "Quiet subspace traffic in this sector—nothing unusual on long-range scopes.";
        } else {
            intelText = "Quiet subspace traffic in this sector—safe travels, Captain.";
        }

        let xpBadge = "";
        let gainedXP = false;
        if (!npc.intelShared && typeof playerXP !== 'undefined') {
            npc.intelShared = true;
            playerXP += 15;
            gainedXP = true;
            xpBadge = `<div style="margin-top:8px; color:var(--success); font-size:11px; font-weight:bold;">+15 XP (Sector Intelligence Logged)</div>`;
        }

        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:var(--success)">[ SUBSPACE CHATTER // ${_npcEscapeHtml(npc.name)} ]</span> <i>"${_npcEscapeHtml(intelText)}"</i>${gainedXP ? ' (+15 XP)' : ''}`);
        }

        resultsContainer.innerHTML = `
            <div style="background:rgba(0, 255, 120, 0.08); border: 1px solid var(--success); padding: 14px; border-radius: 4px; text-align: left; animation: fadeIn 0.35s;">
                <div style="color:var(--success); font-size:10px; letter-spacing:2px; font-weight:bold; margin-bottom:6px;">SUBSPACE CHATTER // ${_npcEscapeHtml(npc.name.toUpperCase())}</div>
                <div style="font-size:12px; color:var(--text-color); font-style:italic; line-height:1.55;">"${_npcEscapeHtml(intelText)}"</div>
                ${xpBadge}
            </div>
        `;

        if (gainedXP) {
            if (typeof renderUIStats === 'function') renderUIStats();
            if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
            if (typeof checkLevelUp === 'function') checkLevelUp();
            if (typeof autoSaveGame === 'function') autoSaveGame();
        }
    }

    function dumpAllContraband(skipConfirm = false) {
        const totalContraband = _countDumpableContraband();
        if (totalContraband <= 0) {
            if (typeof showToast === 'function') showToast("NO CONTRABAND TO DUMP", "info");
            return;
        }

        if (!skipConfirm && typeof showConfirmationModal === 'function') {
            showConfirmationModal(
                `Flush ${totalContraband} unit(s) of contraband out the airlock? (Precursor Wayfinder & Void Engine Cores are kept safe.)`,
                () => dumpAllContraband(true)
            );
            return;
        }

        let dumpedCount = 0;
        for (const itemID in playerCargo) {
            if (PROTECTED_CONTRABAND_IDS.has(itemID)) continue;
            if (typeof COMMODITIES !== 'undefined' && COMMODITIES[itemID] && COMMODITIES[itemID].illegal && playerCargo[itemID] > 0) {
                dumpedCount += playerCargo[itemID];
                delete playerCargo[itemID];
                if (window.playerCargoCostBasis) delete window.playerCargoCostBasis[itemID];
            }
        }

        if (dumpedCount > 0) {
            if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
            if (typeof soundManager !== 'undefined') soundManager.playHullHit();
            if (typeof showToast === 'function') showToast(`JETTISONED ${dumpedCount} CONTRABAND`, "warning");
            if (typeof logMessage === 'function') {
                logMessage(`<span style='color:var(--warning)'>You flush ${dumpedCount} unit(s) of illegal cargo out the airlock before the patrol can scan you.</span>`);
            }

            if (typeof playerActiveMission !== 'undefined' && playerActiveMission && playerActiveMission.id && playerActiveMission.id.startsWith("SMUGGLE_")) {
                if (typeof logMessage === 'function') {
                    logMessage("<span style='color:var(--danger); font-weight:bold;'>[ CONTRACT FAILED ] You jettisoned the Tracked Contraband. The Cartel will not be pleased.</span>");
                }
                playerActiveMission = null;
                if (typeof renderMissionTracker === 'function') renderMissionTracker();
            }

            if (typeof closeGenericModal === 'function') closeGenericModal();
            if (typeof renderUIStats === 'function') renderUIStats();
            if (typeof autoSaveGame === 'function') autoSaveGame();
        }
    }

    // ==========================================
    // --- TACTICAL CARGO SCAN ---
    // ==========================================

    function scanNPCCargo(npcId) {
        const npc = _findNpcById(npcId);
        if (!npc) return;

        const hasPerk = _npcHasPerk('LONG_RANGE_SENSORS');
        const scannerId = (typeof playerShip !== 'undefined' && playerShip.components) ? playerShip.components.scanner : null;
        const hasScanner = Boolean(scannerId && HIGH_SPEC_SCANNERS.has(scannerId));

        if (!hasPerk && !hasScanner) {
            if (typeof logMessage === 'function') {
                logMessage("<span style='color:var(--danger)'>[ SENSORS ] Tactical scan failed. Requires Long-Range Sensors perk or a high-grade optical/military scanner.</span>");
            }
            if (typeof showToast === 'function') showToast("SENSORS INSUFFICIENT", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }

        const resultsContainer = document.getElementById('tacticalScanResults');
        if (!resultsContainer) return;

        if (typeof soundManager !== 'undefined') soundManager.playScan();
        if (typeof logMessage === 'function') {
            logMessage(`<span style='color:var(--accent-color)'>[ SENSORS ] Penetrating hull plating of ${_npcEscapeHtml(npc.name)}...</span>`);
        }

        let cargoList = "";
        if (npc.cachedTradeProfile && Array.isArray(npc.cachedTradeProfile.sells) && npc.cachedTradeProfile.sells.length > 0) {
            cargoList = npc.cachedTradeProfile.sells.map(s => {
                const def = (typeof COMMODITIES !== 'undefined' && COMMODITIES[s.id]) ? COMMODITIES[s.id] : null;
                const name = def ? def.name.toUpperCase() : s.id;
                const isIllegal = Boolean(def && def.illegal);
                return `<li style="${isIllegal ? 'color:var(--danger); font-weight:bold;' : ''}">${_npcEscapeHtml(name)} (x${s.stock || 1}${isIllegal ? ' · Contraband' : ''})</li>`;
            }).join('');
        } else {
            const lowerName = (npc.name || "").toLowerCase();
            if (lowerName.includes("miner")) {
                cargoList = `<li>MINERALS (High Yield)</li><li>PLATINUM ORE / GEODES (Trace Amounts)</li>`;
            } else if (lowerName.includes("survey") || lowerName.includes("cygnus")) {
                cargoList = `<li>PLANETARY DATA (High Priority)</li><li>QUANTUM FLUID (Cryo-Sealed)</li>`;
            } else if (lowerName.includes("courier")) {
                cargoList = `<li>FROTHY MOON ALE (Express Crates)</li><li>TECH PARTS (Commercial)</li>`;
            } else if (npc.faction === 'ECLIPSE' || lowerName.includes("smuggler") || lowerName.includes("shadow")) {
                cargoList = `<li style="color:var(--danger); font-weight:bold;">PROHIBITED STIMS (Contraband)</li><li style="color:var(--danger); font-weight:bold;">FORBIDDEN TEXTS (Contraband)</li><li>SENSOR DECOYS</li>`;
            } else if (npc.faction === 'KTHARR') {
                cargoList = `<li>K'THARR SPICES</li><li>LIVING HULL TISSUE</li>`;
            } else if (npc.faction === 'FUEL_RATS') {
                cargoList = `<li>FUEL CELLS (Emergency Reserves)</li><li>NANO-REPAIR KITS</li>`;
            } else if (npc.faction === 'CONCORD') {
                cargoList = `<li>WEAPONRY (Restricted)</li><li>FUEL CELLS (Standard)</li>`;
            } else {
                cargoList = `<li>FOOD SUPPLIES (Bulk)</li><li>FUEL CELLS (Standard)</li><li>TECH PARTS (Commercial)</li>`;
            }
        }

        const combatKey = npc.combatProfile || "BRUISER";
        const combatDef = (typeof PIRATE_SHIP_CLASSES !== 'undefined' && PIRATE_SHIP_CLASSES[combatKey])
            ? PIRATE_SHIP_CLASSES[combatKey]
            : null;
        const hullEst = combatDef ? `${combatDef.baseHull} Hull / ${combatDef.baseShields} Shld` : "Standard Hull";

        let xpLine = "";
        let gainedXP = false;
        if (!npc.tacticallyScanned && typeof playerXP !== 'undefined') {
            npc.tacticallyScanned = true;
            playerXP += 20;
            gainedXP = true;
            xpLine = `<div style="margin-top:8px; color:var(--success); font-size:11px; font-weight:bold;">+20 XP (Vessel Profile Archived)</div>`;
        }

        resultsContainer.innerHTML = `
            <div style="background:rgba(0, 224, 224, 0.1); border: 1px solid var(--accent-color); padding: 14px; border-radius: 4px; text-align: left; animation: fadeIn 0.4s;">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--accent-color); padding-bottom:6px; margin-bottom:10px;">
                    <div style="color:var(--accent-color); font-size:11px; letter-spacing:2px; font-weight:bold;">TACTICAL TELEMETRY</div>
                    <div style="font-size:18px;">📡</div>
                </div>
                
                <div style="display:flex; justify-content:space-between; margin-bottom: 10px; font-size:12px;">
                    <div style="color:var(--item-desc-color);">Combat Profile: <span style="color:var(--warning); font-weight:bold;">${_npcEscapeHtml(hullEst)}</span></div>
                    <div style="color:var(--item-desc-color);">Armor: <span style="color:var(--success);">100%</span></div>
                </div>

                <div style="color:var(--text-color); font-size:11px; letter-spacing:1px; margin-bottom:5px;">DETECTED MANIFEST:</div>
                <ul style="color:var(--item-name-color); font-size:12px; margin:0; padding-left:20px; line-height:1.6;">
                    ${cargoList}
                </ul>
                ${xpLine}
            </div>
        `;

        // Earned Knowledge: Unlock Codex Entries based on the successful scan
        if (typeof unlockLoreEntry === 'function') {
            if (npc.faction === 'CONCORD') unlockLoreEntry('FACTION_CONCORD');
            if (npc.faction === 'ECLIPSE') unlockLoreEntry('FACTION_ECLIPSE');
            if (npc.faction === 'KTHARR') unlockLoreEntry('FACTION_KTHARR');
            if (npc.faction === 'FUEL_RATS') unlockLoreEntry('FACTION_FUEL_RATS');

            const shipClassUpper = (npc.shipClass || "").toUpperCase();
            if (shipClassUpper.includes("FREIGHTER") || shipClassUpper.includes("HAULER")) unlockLoreEntry('LORE_SHIP_LIGHT_FREIGHTER');
            if (shipClassUpper.includes("ROCK-HOPPER") || shipClassUpper.includes("MINER")) unlockLoreEntry('LORE_SHIP_ROCK_HOPPER');
            if (shipClassUpper.includes("COURIER")) unlockLoreEntry('LORE_SHIP_COURIER');
            if (shipClassUpper.includes("INTERCEPTOR") || shipClassUpper.includes("STRIKER")) unlockLoreEntry('LORE_SHIP_INTERCEPTOR');
            if (shipClassUpper.includes("SCOUT") || shipClassUpper.includes("SURVEYOR")) unlockLoreEntry('LORE_SHIP_SCOUT');
            if (shipClassUpper.includes("AEGIS")) unlockLoreEntry('LORE_SHIP_AEGIS');
            if (shipClassUpper.includes("NIGHT-RUNNER") || shipClassUpper.includes("NIGHTRUNNER")) unlockLoreEntry('LORE_SHIP_NIGHTRUNNER');
            if (shipClassUpper.includes("BLOOD-BARGE") || shipClassUpper.includes("VANGUARD")) unlockLoreEntry('LORE_SHIP_BLOODBARGE');
            if (shipClassUpper.includes("DREADNOUGHT") || shipClassUpper.includes("BARGE")) unlockLoreEntry('LORE_SHIP_DREADNOUGHT');
        }

        if (gainedXP) {
            if (typeof renderUIStats === 'function') renderUIStats();
            if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
            if (typeof checkLevelUp === 'function') checkLevelUp();
            if (typeof autoSaveGame === 'function') autoSaveGame();
        }
    }

    // ==========================================
    // --- NPC INTERACTION ACTIONS ---
    // ==========================================

    function commitPiracy(npcId, skipConfirm = false) {
        const npc = _findNpcById(npcId);
        if (!npc) return;

        if (!skipConfirm && typeof showConfirmationModal === 'function') {
            const repNote = (npc.faction && npc.faction !== 'INDEPENDENT') ? `, -10 ${npc.faction} Rep` : '';
            showConfirmationModal(
                `ACT OF PIRACY: Open fire on ${npc.name}? This will incur +5 Concord Notoriety${repNote} and initiate immediate combat.`,
                () => commitPiracy(npcId, true)
            );
            return;
        }

        // Remove from peaceful ECS array (do NOT duplicate into activeEnemies when launching combat immediately)
        if (typeof EntityManager !== 'undefined' && typeof EntityManager.remove === 'function') {
            EntityManager.remove(npcId);
        }

        const enemyEntity = {
            x: npc.x,
            y: npc.y,
            id: "PIRATED_" + Date.now(),
            name: npc.name,
            char: npc.char,
            color: '#FF5555',
            shipClassKey: npc.combatProfile || "BRUISER",
            faction: npc.faction || 'INDEPENDENT',
            isHostile: true,
            isPiratedTarget: true
        };

        // Apply legal & diplomatic consequences
        if (typeof updatePlayerNotoriety === 'function') {
            updatePlayerNotoriety(5);
        } else if (typeof playerNotoriety !== 'undefined') {
            playerNotoriety += 5;
            if (typeof updateNotorietyTitle === 'function') updateNotorietyTitle();
        }

        if (npc.faction && npc.faction !== 'INDEPENDENT' && typeof playerFactionStanding !== 'undefined') {
            playerFactionStanding[npc.faction] = (playerFactionStanding[npc.faction] || 0) - 10;
        }

        if (typeof logMessage === 'function') {
            logMessage(`<span style='color:var(--danger); font-weight:bold;'>[ ACT OF PIRACY ] Weapons locked on ${_npcEscapeHtml(npc.name)}. Concord bounties updated (+5 Notoriety${npc.faction && npc.faction !== 'INDEPENDENT' ? `, -10 ${npc.faction} Rep` : ''}).</span>`);
        }
        if (typeof soundManager !== 'undefined') soundManager.playWarning();

        if (typeof closeGenericModal === 'function') closeGenericModal();

        // Temporarily bypass Eclipse Cartel Truce so intentional piracy always launches combat
        if (typeof startCombat === 'function') {
            const savedEclipseRep = (typeof playerFactionStanding !== 'undefined' && (playerFactionStanding['ECLIPSE'] || 0) >= 50)
                ? playerFactionStanding['ECLIPSE']
                : null;
            if (savedEclipseRep !== null) playerFactionStanding['ECLIPSE'] = 0;
            try {
                startCombat(enemyEntity);
            } finally {
                if (savedEclipseRep !== null) playerFactionStanding['ECLIPSE'] = savedEclipseRep;
            }
        }
    }

    function initiateShipToShipTrade(npcId) {
        const npc = _findNpcById(npcId);
        if (!npc) return;
        if (typeof openShipTrade === 'function') {
            openShipTrade(npc);
        } else {
            if (typeof logMessage === 'function') {
                logMessage(`"Sorry Commander, our manifest is locked. No trading today."`);
            }
            if (typeof closeGenericModal === 'function') closeGenericModal();
        }
    }

    // ==========================================
    // --- GLOBAL & EXTENSIBLE EXPORTS ---
    // ==========================================

    window.spawnAmbientNPCs = spawnAmbientNPCs;
    window.interactWithNPC = interactWithNPC;
    window.dumpAllContraband = dumpAllContraband;
    window.scanNPCCargo = scanNPCCargo;
    window.commitPiracy = commitPiracy;
    window.initiateShipToShipTrade = initiateShipToShipTrade;

    window.NPCUtils = {
        exchangeIntel: exchangeNPCIntel,
        requestFuelAid: requestFuelRatCourtesyFuel,
        getShipTypes: () => NPC_SHIP_TYPES.slice(),
        getActiveNPCs: () => (typeof EntityManager !== 'undefined' && Array.isArray(EntityManager.entities))
            ? EntityManager.entities.filter(e => e && e.isNPC && !e.isFuelRat && !e.isColonyHauler)
            : [],
        registerShipType: (def) => {
            if (!def || !def.id || !def.name) return false;
            const normalized = {
                char: '=',
                color: '#AAAAAA',
                shipClass: 'Modified Freighter',
                faction: 'INDEPENDENT',
                desc: 'An independent vessel crossing the sector.',
                hails: ['Clear skies, Captain.'],
                combatProfile: 'BRUISER',
                ...def
            };
            const idx = NPC_SHIP_TYPES.findIndex(t => t.id === normalized.id);
            if (idx !== -1) NPC_SHIP_TYPES[idx] = normalized;
            else NPC_SHIP_TYPES.push(normalized);
            return true;
        }
    };
})();

// --- END OF FILE npcs.js ---
