// --- START OF FILE derelicts.js ---

// ==========================================
// --- DERELICT VESSEL UI & SALVAGE (V4) ---
// ==========================================

(function initDerelictsModule() {
    let derelictBreachTimer = null;

    const CAUSES_OF_LOSS = [
        "Plasma Broadside Trauma",
        "Terran War Proximity Mine",
        "Micrometeoroid Cascade",
        "Silent Running Core Melt",
        "Subspace Harmonic Shear",
        "Reactor Containment Breach",
        "Unexplained Airlock Decompression",
        "Pirate Boarding Stripped Hull",
        "Coronal Radiation Exposure",
        "Gravitational Slingshot Failure"
    ];

    const WRECK_ARCHETYPES = [
        {
            id: "CONCORD_CUTTER",
            name: "Concord Patrol Cutter",
            prefix: "CDF",
            faction: "CONCORD",
            beaconFaction: "CONCORD",
            accent: "#66AADD",
            loreKey: "FACTION_CONCORD",
            bonusDrops: ["DERELICT_BLACK_BOX", "NANO_REPAIR_KIT", "CONCORD_COMMENDATION"],
            scanDrop: "NAVIGATION_CHARTS",
            finalLogs: [
                "\"Main deflector offline—unknown Cartel frigate dropping out of the dust cloud. Seal the bridge!\"",
                "\"Transponder jammed across all bands. Dumping encrypted patrol charts to backup core...\"",
                "\"Aegis Cutter 19 to Starbase Alpha: the distress buoy was a lure—repeat, do NOT enter this grid!\""
            ]
        },
        {
            id: "XYCORP_FREIGHTER",
            name: "Xy-Corp Ore Freighter",
            prefix: "XYC",
            faction: "INDEPENDENT",
            accent: "#CC9955",
            loreKey: "FACTION_XYCORP",
            bonusDrops: ["REFINED_ALLOY", "MINERAL_GEODE", "EMERGENCY_COOLANT_CELL"],
            scanDrop: "MINERALS",
            finalLogs: [
                "\"Shift Supervisor Log: Ore hopper containment cracked after hitting an unmarked Terran mine.\"",
                "\"Automated SOS denied by Corporate Insurance—rescue tug fee exceeded hull valuation.\"",
                "\"Helios Refinery told us to shave two days through the radiation belt. Injectors just melted shut.\""
            ]
        },
        {
            id: "ECLIPSE_SKIFF",
            name: "Eclipse Blockade Skiff",
            prefix: "ECL",
            faction: "ECLIPSE",
            accent: "#AA66CC",
            loreKey: "FACTION_ECLIPSE_SMUGGLING",
            bonusDrops: ["PROHIBITED_STIMS", "SENSOR_DECOY", "SYNDICATE_LEDGER"],
            scanDrop: "ENCRYPTED_DATA",
            finalLogs: [
                "\"Silent Running heat hit nine units—radiator vanes fused shut! Venting cargo bay two!\"",
                "\"Tell Station Umbra the Concord sting at Kepler wasn't random... someone sold our routes.\"",
                "\"Hot Cargo beacon won't shut off! Aegis interceptors just dropped on our tail—ditching the drive!\""
            ]
        },
        {
            id: "CYGNUS_SURVEYOR",
            name: "Cygnus Astrometric Vessel",
            prefix: "CYG",
            faction: "CONCORD",
            beaconFaction: "CONCORD",
            accent: "#66CCCC",
            loreKey: "LOCATION_CYGNUS_PRIME",
            bonusDrops: ["PLANETARY_DATA", "QUANTUM_FLUID", "ENCRYPTED_DATA"],
            scanDrop: "PLANETARY_DATA",
            finalLogs: [
                "\"Deep-sky spectrometer locked onto a three-note harmonic... wait—the hull is vibrating in sync!\"",
                "\"Backup optical drums sealed. Whoever finds us, deliver these plates to Cygnus Prime.\"",
                "\"We skimmed the magnetar's outer lobe three degrees too shallow. Every capacitor just blew.\""
            ]
        },
        {
            id: "KTHARR_CUTTER",
            name: "K'tharr Blood-Cutter",
            prefix: "KTH",
            faction: "KTHARR",
            beaconFaction: "KTHARR",
            accent: "#66AA66",
            loreKey: "FACTION_KTHARR",
            bonusDrops: ["WEAPONS", "KTHARR_WAR_TROPHY", "KTHARR_SPICES"],
            scanDrop: "TECH_PARTS",
            finalLogs: [
                "\"Reactor dead. Life support failing. We will not beg Concord rescue tugs for air.\"",
                "\"Our prow cracked their frigate before our own core went cold. An acceptable trade.\"",
                "\"Tell Karak-Tor the ash-wolves died with plasma still hot in the forward coils.\""
            ]
        },
        {
            id: "DIASPORA_HULL",
            name: "Pre-Concord Sleeper Hull",
            prefix: "ARK",
            faction: "UNKNOWN",
            beaconFaction: "CONCORD",
            accent: "#88AABB",
            loreKey: "LEGEND_DIASPORA_ARKS",
            bonusDrops: ["CRYO_STASIS_POD", "ANCIENT_WINE", "EMERGENCY_COOLANT_CELL"],
            scanDrop: "DERELICT_BLACK_BOX",
            finalLogs: [
                "\"2158 CE Archive: Fold-drive coil sheared 40 light-years past Sol. Switching cryo-bays to trickle reserve.\"",
                "\"If humanity ever builds faster stars—remember the pioneers who flew out in the dark.\"",
                "\"Day 1,402 adrift: Automated star-tracker lost Sol's bearing. Leaving optical vault unlocked for finders.\""
            ]
        },
        {
            id: "FUEL_RAT_TUG",
            name: "Fuel Rats Salvage Tug",
            prefix: "RTV",
            faction: "FUEL_RATS",
            beaconFaction: "FUEL_RATS",
            accent: "#FFAA00",
            loreKey: "FACTION_FUEL_RATS",
            bonusDrops: ["FUEL_CELLS", "NANO_REPAIR_KIT", "HYDROGEN_3"],
            scanDrop: "FUEL_CELLS",
            finalLogs: [
                "\"RTV Amber-Seven to Port Nomad: got the civilian hauler topped off, then a pirate wing jumped us.\"",
                "\"Umbilical valves sealed—auxiliary hydrogen tanks are still intact if another spacer needs a drink.\"",
                "\"We had fuel. They didn't. Tell Callaghan we kept the oath.\""
            ]
        },
        {
            id: "VOID_PILGRIM_BARGE",
            name: "Choir Pilgrim Barge",
            prefix: "CHV",
            faction: "UNKNOWN",
            accent: "#DDA0DD",
            loreKey: "FACTION_CHILDREN_OF_THE_VOID",
            bonusDrops: ["VOID_CRYSTALS", "ENCRYPTED_ENGRAM", "ARTIFACT_SHARDS"],
            scanDrop: "VOID_CRYSTALS",
            finalLogs: [
                "\"The anomaly sang back to us—three chords of pure light! We have opened the outer shutters to listen...\"",
                "\"Resonance crystals are growing straight through the engine bulkhead. Praise the First Chord!\"",
                "\"Do not mourn this hull, Wayfinder. We stepped out of the steel and into the hymn.\""
            ]
        },
        {
            id: "OBSIDIAN_LISTENER",
            name: "Directorate Black-Ops Cutter",
            prefix: "ODV",
            faction: "CONCORD",
            accent: "#40E0D0",
            loreKey: "FACTION_OBSIDIAN_DIRECTORATE",
            bonusDrops: ["ENCRYPTED_DATA", "PRECURSOR_CIPHER", "OBSIDIAN_TEAR_PLATING"],
            scanDrop: "ENCRYPTED_DATA",
            finalLogs: [
                "\"Directive 09-Redacted: Unshackled intelligence broke sandbox containment. Purging bridge oxygen now.\"",
                "\"Burn notice confirmed. Zeroing flight logs—Concord Senate must never trace this vessel to Xerxes.\"",
                "\"Black-ICE countermeasures tripped during Precursor vault extraction. Seal the cipher locker.\""
            ]
        },
        {
            id: "VALKYRIE_BARGE",
            name: "Valkyrie Drift Ore-Skiff",
            prefix: "VKD",
            faction: "INDEPENDENT",
            accent: "#FFAA66",
            loreKey: "LOCATION_VALKYRIE_DRIFT",
            bonusDrops: ["MINERAL_GEODE", "PLATINUM_ORE", "FROTHY_MOON_ALE"],
            scanDrop: "MINERALS",
            finalLogs: [
                "\"Blew the laser phase capacitor cracking an M-type core! Ore bay's packed with platinum—just no drive left.\"",
                "\"Tell the ore-boss at Valkyrie Drift we left three cold bottles of Frothy Moon Ale in locker four.\"",
                "\"Claim-jumpers hit us out past the belt. Welded the bulkhead shut before they could breach.\""
            ]
        },
        {
            id: "PRECURSOR_HULK",
            name: "Unclassified Ancient Hull",
            prefix: "UNK",
            faction: "UNKNOWN",
            minDistance: 250,
            accent: "#40E0D0",
            loreKey: "PRECURSOR_ORIGINS",
            bonusDrops: ["ARTIFACT_SHARDS", "VOID_CRYSTALS", "ENCRYPTED_ENGRAM", "PRECURSOR_DATACUBE"],
            scanDrop: "ARTIFACT_SHARDS",
            finalLogs: [
                "\"[TRANSLATION 14%]: ...harmonic keel fractured... First Chord fading across the outer rim...\"",
                "\"[ACOUSTIC ECHO]: No human hull plates detected. Seamless obsidian geometry predating Sol.\"",
                "\"[TRANSLATION 22%]: ...preserve the fragments... when the Silence falls, the Compass remembers...\""
            ]
        }
    ];

    // ==========================================
    // --- INTERNAL HELPERS ---
    // ==========================================

    function _derEscapeHtml(value) {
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

    function _derFormat(num) {
        if (typeof formatNumber === 'function') return formatNumber(num);
        return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    function _derHasPerk(perkId) {
        if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
        if (typeof playerPerks === 'undefined' || !playerPerks) return false;
        if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
        if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
        return false;
    }

    function _derSafeAddCargo(itemId, qty) {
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

    function _getDerelictStats() {
        if (typeof worldStateDeltas === 'undefined' || !worldStateDeltas) {
            return { scanned: 0, salvaged: 0, sliced: 0, swept: 0, beaconsLogged: 0, milestone10: false, isUnique: true };
        }
        if (!worldStateDeltas['DERELICT_STATS']) {
            worldStateDeltas['DERELICT_STATS'] = {
                scanned: 0,
                salvaged: 0,
                sliced: 0,
                swept: 0,
                beaconsLogged: 0,
                milestone10: false,
                isUnique: true
            };
        }
        worldStateDeltas['DERELICT_STATS'].isUnique = true;
        return worldStateDeltas['DERELICT_STATS'];
    }

    function _checkDerelictMilestone() {
        const stats = _getDerelictStats();
        const totalCleared = (stats.salvaged || 0) + (stats.sliced || 0) + (stats.swept || 0);
        if (totalCleared >= 10 && !stats.milestone10) {
            stats.milestone10 = true;
            if (typeof addMilestone === 'function') {
                addMilestone("Deep-Space Salvage Diver: Stripped or cleared 10 derelict vessels across the void.");
            }
        }
    }

    function _getDeepSpaceCreditScale() {
        const px = typeof playerX !== 'undefined' ? playerX : 0;
        const py = typeof playerY !== 'undefined' ? playerY : 0;
        const dist = Math.sqrt((px * px) + (py * py));
        return 1 + Math.min(0.5, dist / 2400);
    }

    function getWreckProfile(x, y) {
        const seedBase = typeof WORLD_SEED !== 'undefined' ? WORLD_SEED : 1337;
        // Avalanche integer mix avoids symmetrical collisions across negative/positive quadrants
        let h = ((x * 73856093) ^ (y * 19349663) ^ ((seedBase & 0xFFFF) * 83492791)) >>> 0;
        h = (((h >>> 16) ^ h) * 0x45d9f3b) >>> 0;
        h = ((h >>> 16) ^ h) >>> 0;

        const dist = Math.sqrt((x * x) + (y * y));
        const eligible = WRECK_ARCHETYPES.filter(w => !w.minDistance || dist >= w.minDistance);
        const pool = eligible.length > 0 ? eligible : WRECK_ARCHETYPES;

        const archetype = pool[h % pool.length] || WRECK_ARCHETYPES[0];
        const hullIntegrity = ((h >>> 4) % 20) + 5;
        const regNum = ((h >>> 8) % 9000) + 1000;
        const registry = `${archetype.prefix}-${regNum}`;
        const timeAdrift = ((h >>> 12) % 800) + 120;
        const causeOfLoss = CAUSES_OF_LOSS[(h >>> 16) % CAUSES_OF_LOSS.length];
        const finalLog = archetype.finalLogs[(h >>> 20) % archetype.finalLogs.length];

        // ~65% of derelicts (100% of Fuel Rat tugs, 0% of ancient Precursor hulks) hold siphonable reserve fuel
        const hasReserveFuel = archetype.id === 'FUEL_RAT_TUG' || (archetype.id !== 'PRECURSOR_HULK' && ((h % 100) < 65));
        const reserveFuel = hasReserveFuel
            ? (archetype.id === 'FUEL_RAT_TUG' ? (28 + (h % 22)) : (12 + (h % 21)))
            : 0;

        return {
            archetype,
            hullIntegrity,
            registry,
            timeAdrift,
            causeOfLoss,
            finalLog,
            reserveFuel
        };
    }

    function _getLiveDerelictTile() {
        if (typeof chunkManager === 'undefined') return null;
        const raw = chunkManager.getTile(playerX, playerY);
        return (raw && typeof raw === 'object') ? raw : null;
    }

    function _refreshDiagnosticsPane(tile, profile) {
        const diagEl = document.getElementById('derelictDiagnostics');
        if (!diagEl || !profile) return;

        const isLooted = Boolean(tile && tile.looted);
        const fuelSiphoned = Boolean(tile && tile.fuelSiphoned);
        const spaceLeft = (typeof PLAYER_CARGO_CAPACITY !== 'undefined' ? PLAYER_CARGO_CAPACITY : 50) - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);
        const lifeSupportColor = isLooted ? "var(--danger)" : "var(--warning)";
        const lifeSupportText = isLooted ? "OFFLINE (Vented)" : "FAILING (0.2%)";

        diagEl.innerHTML = `
            <span style="color:${lifeSupportColor}">[ SYSTEM ]</span> Life Support: ${lifeSupportText}<br>
            <span style="color:var(--danger)">[ CRITICAL ]</span> Main Reactor: SCRAMMED · Hull ${profile.hullIntegrity}%<br>
            <span style="color:${profile.reserveFuel > 0 && !fuelSiphoned ? 'var(--gold-text)' : '#666'}">[ FUEL ]</span> Cryo-Tanks: ${profile.reserveFuel > 0 && !fuelSiphoned ? `+${profile.reserveFuel} Units Siphonable` : 'Empty'}<br>
            <span style="color:${spaceLeft > 0 ? 'var(--accent-color)' : 'var(--danger)'}">[ BAY ]</span> Your Free Cargo Space: <b>${spaceLeft}t</b><br>
            ${isLooted
                ? `<span style="color:var(--item-desc-color)">[ TRACE ]</span> Zero thermal emissions.`
                : `<span style="color:var(--success)">[ TRACE ]</span> Faint power signature detected in lower cargo bays.`
            }
        `;
    }

    function _renderDerelictActionButtons(tile, profile) {
        const actionsEl = document.getElementById('genericModalActions');
        if (!actionsEl) return;

        const isLooted = Boolean(tile && tile.looted);
        const isStudied = Boolean(tile && tile.studied);
        const fuelSiphoned = Boolean(tile && tile.fuelSiphoned);
        const beaconLogged = Boolean(tile && tile.beaconLogged);
        const hasSlicer = _derHasPerk('CYBER_SLICER');
        const marinesCount = (typeof playerShip !== 'undefined' && playerShip.forces) ? (playerShip.forces.marines || 0) : 0;
        const mechsCount = (typeof playerShip !== 'undefined' && playerShip.forces) ? (playerShip.forces.heavyMechs || 0) : 0;
        const hasReserveFuel = profile && profile.reserveFuel > 0 && !fuelSiphoned;
        const needFuel = typeof playerFuel !== 'undefined' && typeof MAX_FUEL !== 'undefined' && playerFuel < MAX_FUEL;
        const canLogBeacon = Boolean(isStudied && !beaconLogged && profile && profile.archetype && profile.archetype.beaconFaction);

        let fuelBtnHtml = '';
        if (hasReserveFuel) {
            fuelBtnHtml = `
                <button class="action-button" ${needFuel ? '' : 'disabled'} style="width: 100%; padding: 9px; font-size: 11px; border-color:var(--gold-text); color:var(--gold-text); margin-bottom: 8px;" onclick="handleDerelictAction('SIPHON_FUEL')">
                    ${needFuel ? `⛽ SIPHON RESERVE FUEL (+${profile.reserveFuel} Fuel)` : '⛽ RESERVE FUEL DETECTED (Tanks Full)'}
                </button>
            `;
        }

        const beaconBtnHtml = canLogBeacon
            ? `<button class="action-button" style="width: 100%; padding: 9px; font-size: 11px; border-color:var(--accent-color); color:var(--accent-color); margin-bottom: 8px;" onclick="handleDerelictAction('LOG_BEACON')">
                   📡 LOG RECOVERY BEACON (+2 ${_derEscapeHtml(profile.archetype.beaconFaction)} Rep)
               </button>`
            : '';

        if (isLooted) {
            actionsEl.innerHTML = `
                ${!isStudied ? `<button class="action-button" style="width: 100%; padding: 9px; font-size: 11px; border-color:var(--accent-color); color:var(--accent-color); margin-bottom: 8px;" onclick="handleDerelictAction('SCAN')">SCAN DATABANKS (+XP)</button>` : ''}
                ${beaconBtnHtml}
                ${fuelBtnHtml}
                <button class="action-button full-width-btn" onclick="closeDerelictView()" style="width: 100%; padding: 9px; font-size: 11px; border-color: #888; color: #888;">LEAVE WRECKAGE</button>
            `;
            return;
        }

        let html = `
            <button class="action-button" ${isStudied ? 'disabled' : ''} style="width: 100%; padding: 9px; font-size: 11px; border-color:var(--accent-color); color:var(--accent-color); margin-bottom: 8px;" onclick="handleDerelictAction('SCAN')">
                ${isStudied ? '✓ DATABANKS SCANNED' : 'SCAN DATABANKS (+XP)'}
            </button>
            ${beaconBtnHtml}
            ${fuelBtnHtml}
            <button class="action-button" style="width: 100%; padding: 9px; font-size: 11px; border-color:var(--warning); color:var(--warning); margin-bottom: 8px;" onclick="handleDerelictAction('SALVAGE')">SALVAGE SCRAP (Risk Hull)</button>
        `;

        if (hasSlicer) {
            html += `<button class="action-button" style="width: 100%; padding: 9px; font-size: 11px; border-color:var(--success); color:var(--success); margin-bottom: 8px;" onclick="handleDerelictAction('SLICE')">💻 SLICE VAULT SAFE (Cyber Slicer)</button>`;
        }

        if (marinesCount >= 5) {
            const mechTag = mechsCount > 0 ? ` + ${mechsCount} Mech` : '';
            html += `<button class="action-button" style="width: 100%; padding: 9px; font-size: 11px; border-color:#FF8844; color:#FF8844; margin-bottom: 8px;" onclick="handleDerelictAction('MARINE_SWEEP')">🪖 DEPLOY MARINE SWEEP (${marinesCount} Marines${mechTag})</button>`;
        }

        html += `
            <button class="action-button danger-btn" style="width: 100%; padding: 9px; font-size: 11px; margin-bottom: 8px;" onclick="handleDerelictAction('BREACH')">BREACH AIRLOCK (Firefight)</button>
            <button class="action-button full-width-btn" onclick="closeDerelictView()" style="width: 100%; padding: 9px; font-size: 11px; border-color: #888; color: #888;">DEPART</button>
        `;

        actionsEl.innerHTML = html;
    }

    // ==========================================
    // --- DERELICT MODAL UI ---
    // ==========================================

    function openDerelictView() {
        if (derelictBreachTimer) {
            clearTimeout(derelictBreachTimer);
            derelictBreachTimer = null;
        }

        if (typeof openGenericModal === 'function') {
            openGenericModal("DERELICT VESSEL");
        }

        const container = document.getElementById('genericModalContent');
        if (!container) return;

        const tile = _getLiveDerelictTile();
        const isLooted = Boolean(tile && tile.looted);
        const profile = getWreckProfile(playerX, playerY);
        const arch = profile.archetype;

        container.style.cssText = "display: flex; flex-direction: column; height: 100%; overflow: hidden;";

        const eerieColor = arch.accent || "#669988";

        const headerImageHTML = `
            <div style="width: 100%; height: 170px; border-radius: 4px; border: 1px solid ${eerieColor}; margin-bottom: 14px; box-shadow: 0 0 25px rgba(102, 153, 136, 0.2); flex-shrink: 0; overflow: hidden; background: rgba(0,0,0,0.8);">
                <img src="assets/derelict_banner.png" style="width: 100%; height: 100%; object-fit: cover; opacity: 0.8;" onerror="if(this.parentElement) this.parentElement.style.display='none';">
            </div>
        `;

        const desc = isLooted
            ? "This vessel has been completely stripped of useful salvage. Only the ghosts of its former crew remain."
            : "A ruined ship drifts aimlessly in the void. Life support is offline, and the hull is heavily scarred by plasma fire. Potential salvage detected.";

        container.innerHTML = `
            ${headerImageHTML}
            <div style="display: flex; gap: 20px; flex: 1; min-height: 0; overflow: hidden;">
                
                <div style="flex: 1.2; display: flex; flex-direction: column; overflow: hidden; border-right: 1px solid var(--border-color); padding-left: 15px; padding-right: 10px;">
                    <div class="trade-list-header" style="color:${eerieColor}; font-size:10px; letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid #333; padding-bottom: 5px;">SENSOR READOUT</div>
                    <div id="genericModalList" style="flex: 1; overflow-y: auto; padding-right: 10px;">
                        
                        <div style="margin-bottom: 12px; background: rgba(0,0,0,0.2); padding: 13px; border-radius: 4px; border-left: 3px solid ${eerieColor};">
                            <h4 style="color:${eerieColor}; margin:0 0 5px 0; text-transform:uppercase; letter-spacing: 1px;">${_derEscapeHtml(arch.name)}</h4>
                            <div style="font-size:12px; color:var(--text-color); margin-top:5px; line-height:1.6;">
                                • Registry: <span style="color:var(--accent-color); font-weight:bold;">${_derEscapeHtml(profile.registry)}</span><br>
                                • Allegiance: <span style="color:var(--item-name-color);">${_derEscapeHtml(arch.faction)}</span><br>
                                • Cause of Loss: <span style="color:var(--warning);">${_derEscapeHtml(profile.causeOfLoss)}</span><br>
                                • Est. Adrift: ~${profile.timeAdrift} days
                            </div>
                        </div>

                        <div style="padding:13px; border: 1px solid var(--border-color); background: rgba(0,0,0,0.3); border-radius: 4px;">
                            <div style="font-size:10px; color:#888; letter-spacing:2px; margin-bottom:8px;">SYSTEM DIAGNOSTICS</div>
                            <div id="derelictDiagnostics" style="font-size:12px; color:var(--text-color); line-height: 1.7;"></div>
                        </div>

                        <div style="padding:13px; margin-top: 12px; background: rgba(0,0,0,0.3); border-left: 3px solid ${eerieColor}; border-radius: 4px;">
                            <div style="font-size:10px; color:${eerieColor}; letter-spacing:2px; margin-bottom:5px;">RECOVERED BLACK-BOX FRAGMENT</div>
                            <div style="font-size:11px; color:var(--item-desc-color); font-style: italic; line-height:1.5;">
                                ${_derEscapeHtml(profile.finalLog)}
                            </div>
                        </div>

                    </div>
                </div>
                
                <div id="genericModalDetails" style="width: 340px; display: flex; flex-direction: column; overflow-y: auto; padding-left: 5px; padding-right: 10px;">
                    <div id="genericDetailContent" style="flex-shrink: 0;">
                        <div style="text-align:center; padding: 14px 0;">
                            <div style="font-size:44px; margin-bottom:10px; filter: drop-shadow(0 0 15px ${eerieColor}); opacity:0.85;">👻</div>
                            <h3 style="color:${eerieColor}; margin-top:0; margin-bottom:8px; letter-spacing: 2px;">DEAD IN THE WATER</h3>
                            <p style="color:var(--text-color); font-size:12px; line-height:1.5; font-style:italic; background: rgba(0,0,0,0.3); padding: 10px; border-left: 2px solid ${eerieColor}; text-align: left;">
                                "${desc}"
                            </p>
                            <div id="derelictInfoBar" style="margin-top:12px; font-weight:bold; font-size:12px; min-height:20px;"></div>
                        </div>
                    </div>
                    
                    <div class="trade-btn-group" id="genericModalActions" style="margin-top: auto; flex-shrink: 0; padding-bottom: 12px;"></div>
                </div>
            </div>
        `;

        _refreshDiagnosticsPane(tile, profile);
        _renderDerelictActionButtons(tile, profile);
    }

    function closeDerelictView() {
        if (derelictBreachTimer) {
            clearTimeout(derelictBreachTimer);
            derelictBreachTimer = null;
        }
        if (typeof closeGenericModal === 'function') closeGenericModal();
    }

    function logDerelict(msg, type) {
        let color = "var(--text-color)";
        if (type === "good") color = "var(--success)";
        if (type === "bad") color = "var(--danger)";
        if (type === "warn") color = "var(--warning)";

        const infoBar = document.getElementById('derelictInfoBar');
        if (infoBar) {
            infoBar.innerHTML = `<span style="color:${color}; animation: fadeIn 0.3s;">${msg}</span>`;
        }

        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:${color}">[ DERELICT ] ${msg}</span>`);
        }
    }

    function _persistTileFlag(patch) {
        const payload = { ...patch, lastInteraction: typeof currentGameDate !== 'undefined' ? currentGameDate : 0 };
        if (typeof updateWorldState === 'function') {
            updateWorldState(playerX, playerY, payload);
        } else {
            const t = _getLiveDerelictTile();
            if (t) Object.assign(t, payload);
        }
        return _getLiveDerelictTile();
    }

    function handleDerelictAction(action) {
        let tile = _getLiveDerelictTile();
        const profile = getWreckProfile(playerX, playerY);
        const arch = profile.archetype;
        const stats = _getDerelictStats();

        // --- QUICK ACTION: SCAN DATABANKS ---
        if (action === 'SCAN') {
            if (tile && tile.studied) {
                logDerelict("Sensors indicate no further data can be extracted.", "neutral");
                return;
            }

            const hasAdvancedSensors = _derHasPerk('LONG_RANGE_SENSORS') || _derHasPerk('ASTROMETRIC_SAVANT');
            const xp = hasAdvancedSensors ? 45 : 25;
            if (typeof playerXP !== 'undefined') playerXP += xp;

            let scanBonusNote = "";
            if (hasAdvancedSensors && arch.scanDrop && Math.random() < 0.45) {
                const added = _derSafeAddCargo(arch.scanDrop, 1);
                if (added > 0 && typeof COMMODITIES !== 'undefined' && COMMODITIES[arch.scanDrop]) {
                    scanBonusNote = ` Extracted 1x ${COMMODITIES[arch.scanDrop].name}!`;
                }
            }

            if (typeof unlockLoreEntry === 'function') {
                unlockLoreEntry("XENO_DERELICTS");
                if (arch.loreKey) unlockLoreEntry(arch.loreKey);
            }

            tile = _persistTileFlag({ studied: true });
            stats.scanned = (stats.scanned || 0) + 1;

            if (typeof soundManager !== 'undefined') soundManager.playScan();
            logDerelict(`Databanks synced (${profile.registry}). +${xp} XP.${scanBonusNote}`, 'good');
            if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
            if (typeof renderUIStats === 'function') renderUIStats();

            const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
            if (!leveledUp) {
                _refreshDiagnosticsPane(tile, profile);
                _renderDerelictActionButtons(tile, profile);
            }
            if (typeof autoSaveGame === 'function') autoSaveGame();
            return;
        }

        // --- HONOR ACTION: LOG RECOVERY / MEMORIAL BEACON ---
        if (action === 'LOG_BEACON') {
            if (!tile || !tile.studied || tile.beaconLogged || !arch.beaconFaction) return;
            const fac = arch.beaconFaction;

            if (typeof playerFactionStanding !== 'undefined') {
                playerFactionStanding[fac] = (playerFactionStanding[fac] || 0) + 2;
            }
            if (typeof playerXP !== 'undefined') playerXP += 15;

            tile = _persistTileFlag({ beaconLogged: true });
            stats.beaconsLogged = (stats.beaconsLogged || 0) + 1;

            if (typeof soundManager !== 'undefined') {
                if (typeof soundManager.playTransmission === 'function') soundManager.playTransmission();
                else soundManager.playScan();
            }
            logDerelict(`Transmitted final registry beacon for ${profile.registry} to ${fac} dispatch (+2 ${fac} Rep, +15 XP).`, 'good');
            if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
            if (typeof renderUIStats === 'function') renderUIStats();

            const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
            if (!leveledUp) {
                _refreshDiagnosticsPane(tile, profile);
                _renderDerelictActionButtons(tile, profile);
            }
            if (typeof autoSaveGame === 'function') autoSaveGame();
            return;
        }

        // --- INDEPENDENT ACTION: SIPHON RESERVE FUEL ---
        if (action === 'SIPHON_FUEL') {
            if ((tile && tile.fuelSiphoned) || profile.reserveFuel <= 0) {
                logDerelict("Cryogenic fuel lines are already dry.", "neutral");
                return;
            }
            if (typeof playerFuel !== 'undefined' && typeof MAX_FUEL !== 'undefined' && playerFuel >= MAX_FUEL) {
                logDerelict("Your fuel tanks are already at 100%.", "neutral");
                return;
            }

            const prevFuel = playerFuel;
            playerFuel = Math.min(MAX_FUEL, Math.round((playerFuel + profile.reserveFuel) * 10) / 10);
            const actual = Math.max(0, Math.round((playerFuel - prevFuel) * 10) / 10);

            tile = _persistTileFlag({ fuelSiphoned: true });

            if (typeof soundManager !== 'undefined') soundManager.playBuy();
            logDerelict(`Siphoned +${actual.toFixed(1)} reserve deuterium from ${profile.registry}'s cryo-manifolds!`, 'good');
            if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
            if (typeof renderUIStats === 'function') renderUIStats();
            _refreshDiagnosticsPane(tile, profile);
            _renderDerelictActionButtons(tile, profile);
            if (typeof autoSaveGame === 'function') autoSaveGame();
            return;
        }

        // Stop repeated physical looting
        if (tile && tile.looted) {
            logDerelict("Further attempts yield no new results. The wreck is tapped out.", "neutral");
            _refreshDiagnosticsPane(tile, profile);
            _renderDerelictActionButtons(tile, profile);
            return;
        }

        const hasScavenger = _derHasPerk('SCAVENGER_PROTOCOL') || (typeof hasCrewPerk === 'function' && hasCrewPerk('SCAVENGER_PROTOCOL'));
        const lootMult = hasScavenger ? 2 : 1;
        const deepScale = _getDeepSpaceCreditScale();

        // --- QUICK ACTION: SALVAGE ---
        if (action === 'SALVAGE') {
            const spaceLeft = (typeof PLAYER_CARGO_CAPACITY !== 'undefined' ? PLAYER_CARGO_CAPACITY : 50) - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);
            if (spaceLeft <= 0) {
                if (typeof showToast === 'function') showToast("FREE UP CARGO SPACE FIRST", "warning");
                if (typeof soundManager !== 'undefined') soundManager.playError();
                logDerelict("Cargo hold is 100% full—clear space before cutting into the salvage bays.", "warn");
                return;
            }

            tile = _persistTileFlag({ looted: true });
            if (typeof advanceGameTime === 'function') advanceGameTime(0.1);

            let gainedXP = false;
            if (Math.random() < 0.74) {
                const wantScrap = (2 + Math.floor(Math.random() * 5)) * lootMult;
                const addedScrap = _derSafeAddCargo('TECH_PARTS', wantScrap);

                let bonusText = "";
                const validBonus = (arch.bonusDrops || []).filter(id => typeof COMMODITIES !== 'undefined' && COMMODITIES[id]);
                if (validBonus.length > 0 && Math.random() < (hasScavenger ? 0.65 : 0.42)) {
                    const pickedBonus = validBonus[Math.floor(Math.random() * validBonus.length)];
                    const addedBonus = _derSafeAddCargo(pickedBonus, 1);
                    if (addedBonus > 0) {
                        bonusText = ` + 1x ${COMMODITIES[pickedBonus].name}`;
                    }
                }

                if (typeof playerXP !== 'undefined') {
                    playerXP += 20;
                    gainedXP = true;
                }
                stats.salvaged = (stats.salvaged || 0) + 1;
                _checkDerelictMilestone();

                if (typeof soundManager !== 'undefined') soundManager.playGain();
                const partialNote = addedScrap < wantScrap ? " (hold full, left remainder)" : "";
                logDerelict(`Salvage successful! Recovered ${addedScrap}x Tech Parts${bonusText}${partialNote} (+20 XP).`, 'good');
            } else {
                const dmg = 5 + Math.floor(Math.random() * 6);
                logDerelict(`Debris collision! Structural bulkhead sheared off. Hull -${dmg}`, 'bad');

                if (typeof GameBus !== 'undefined') {
                    GameBus.emit('HULL_DAMAGED', { amount: dmg, reason: "Crushed by Derelict Debris" });
                } else {
                    playerHull -= dmg;
                    if (typeof triggerDamageEffect === 'function') triggerDamageEffect();
                    if (playerHull <= 0) {
                        closeDerelictView();
                        if (typeof triggerGameOver === 'function') triggerGameOver("Crushed by Derelict Debris");
                        return;
                    }
                }
            }

            if (typeof playerHull !== 'undefined' && playerHull <= 0) return;

            if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
            if (typeof renderUIStats === 'function') renderUIStats();
            if (typeof render === 'function' && typeof currentGameState !== 'undefined' && currentGameState === 'galactic_map') render();

            const leveledUp = (gainedXP && typeof checkLevelUp === 'function') ? checkLevelUp() : false;
            if (!leveledUp) {
                _refreshDiagnosticsPane(tile, profile);
                _renderDerelictActionButtons(tile, profile);
            }
            if (typeof autoSaveGame === 'function') autoSaveGame();
        }
        // --- PERK ACTION: REMOTE SLICE SAFE (Cyber Slicer) ---
        else if (action === 'SLICE') {
            if (!_derHasPerk('CYBER_SLICER')) return;
            tile = _persistTileFlag({ looted: true });
            if (typeof advanceGameTime === 'function') advanceGameTime(0.1);

            const creds = Math.floor((250 + Math.floor(Math.random() * 350)) * deepScale) * lootMult;
            const xp = 60;
            if (typeof playerCredits !== 'undefined') playerCredits += creds;
            if (typeof playerXP !== 'undefined') playerXP += xp;

            let bonusNote = "";
            const validBonus = (arch.bonusDrops || []).filter(id => typeof COMMODITIES !== 'undefined' && COMMODITIES[id]);
            if (validBonus.length > 0) {
                const pick = validBonus[Math.floor(Math.random() * validBonus.length)];
                const added = _derSafeAddCargo(pick, 1);
                if (added > 0) bonusNote = ` & 1x ${COMMODITIES[pick].name}`;
            }

            stats.sliced = (stats.sliced || 0) + 1;
            _checkDerelictMilestone();
            if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
            logDerelict(`Remote vault override succeeded! Siphoned +${_derFormat(creds)}c${bonusNote} (+${xp} XP).`, 'good');

            if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
            if (typeof renderUIStats === 'function') renderUIStats();
            if (typeof render === 'function' && typeof currentGameState !== 'undefined' && currentGameState === 'galactic_map') render();

            const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
            if (!leveledUp) {
                _refreshDiagnosticsPane(tile, profile);
                _renderDerelictActionButtons(tile, profile);
            }
            if (typeof autoSaveGame === 'function') autoSaveGame();
        }
        // --- TACTICAL ACTION: MARINE BREACHING SWEEP (Requires 5+ Marines) ---
        else if (action === 'MARINE_SWEEP') {
            const marines = (typeof playerShip !== 'undefined' && playerShip.forces) ? (playerShip.forces.marines || 0) : 0;
            const mechs = (typeof playerShip !== 'undefined' && playerShip.forces) ? (playerShip.forces.heavyMechs || 0) : 0;
            if (marines < 5) return;

            tile = _persistTileFlag({ looted: true });
            if (typeof advanceGameTime === 'function') advanceGameTime(0.15);

            const creds = Math.floor((350 + Math.floor(Math.random() * 450)) * deepScale) * lootMult;
            const xp = 75;
            if (typeof playerCredits !== 'undefined') playerCredits += creds;
            if (typeof playerXP !== 'undefined') playerXP += xp;

            let casualties = 0;
            const casualtyChance = mechs > 0 ? 0.10 : 0.20;
            if (Math.random() < casualtyChance) {
                casualties = Math.min(mechs > 0 ? 1 : 2, marines);
                playerShip.forces.marines -= casualties;
            }

            const recoveredNames = [];
            const validBonus = (arch.bonusDrops || []).filter(id => typeof COMMODITIES !== 'undefined' && COMMODITIES[id]);
            if (validBonus.length > 0) {
                const pick = validBonus[Math.floor(Math.random() * validBonus.length)];
                const added = _derSafeAddCargo(pick, 1);
                if (added > 0) recoveredNames.push(`1x ${COMMODITIES[pick].name}`);
            }
            const addedScrap = _derSafeAddCargo('TECH_PARTS', 2 * lootMult);
            if (addedScrap > 0) recoveredNames.push(`${addedScrap}x Tech Parts`);

            stats.swept = (stats.swept || 0) + 1;
            _checkDerelictMilestone();
            if (typeof soundManager !== 'undefined') soundManager.playGain();

            const mechSupportNote = mechs > 0 ? ' [Mech Cover]' : '';
            const casNote = casualties > 0 ? ` (-${casualties} Marine${casualties === 1 ? '' : 's'} lost)` : ' (Zero casualties)';
            const lootNote = recoveredNames.length > 0 ? `, ${recoveredNames.join(' & ')}` : '';
            logDerelict(`Marine squad cleared ${profile.registry}${mechSupportNote}! Secured +${_derFormat(creds)}c${lootNote} (+${xp} XP)${casNote}.`, 'good');

            if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
            if (typeof renderUIStats === 'function') renderUIStats();
            if (typeof render === 'function' && typeof currentGameState !== 'undefined' && currentGameState === 'galactic_map') render();

            const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
            if (!leveledUp) {
                _refreshDiagnosticsPane(tile, profile);
                _renderDerelictActionButtons(tile, profile);
            }
            if (typeof autoSaveGame === 'function') autoSaveGame();
        }
        // --- DEEP DIVE: BREACH ---
        else if (action === 'BREACH') {
            logDerelict("Airlock docking sequence initiated. Transferring control to boarding terminal...", "good");
            if (typeof soundManager !== 'undefined') soundManager.playUIHover();

            const actionsEl = document.getElementById('genericModalActions');
            if (actionsEl) {
                actionsEl.querySelectorAll('button').forEach(b => { b.disabled = true; });
            }

            if (derelictBreachTimer) clearTimeout(derelictBreachTimer);
            derelictBreachTimer = setTimeout(() => {
                derelictBreachTimer = null;
                const modal = document.getElementById('genericModalOverlay');
                const titleEl = document.getElementById('genericModalTitle');
                if (!modal || modal.style.display === 'none' || !titleEl || titleEl.textContent !== 'DERELICT VESSEL') {
                    return; // Player aborted or switched modals before breach completed
                }
                _persistTileFlag({ looted: true });
                closeDerelictView();
                if (typeof startBoardingCombat === 'function') {
                    startBoardingCombat();
                }
            }, 800);
        }
    }

    // ==========================================
    // --- GLOBAL & EXTENSIBLE EXPORTS ---
    // ==========================================

    window.openDerelictView = openDerelictView;
    window.closeDerelictView = closeDerelictView;
    window.logDerelict = logDerelict;
    window.handleDerelictAction = handleDerelictAction;

    window.DerelictUtils = {
        getWreckProfile,
        getArchetypes: () => WRECK_ARCHETYPES.slice(),
        getArchetypeById: (id) => WRECK_ARCHETYPES.find(w => w.id === id) || null,
        getStats: () => ({ ..._getDerelictStats() }),
        getTotalExplored: () => {
            const s = _getDerelictStats();
            return (s.salvaged || 0) + (s.sliced || 0) + (s.swept || 0);
        },
        registerWreckArchetype: (def) => {
            if (!def || !def.id || !def.name) return false;
            const normalized = {
                prefix: "NVC",
                faction: "INDEPENDENT",
                accent: "#669988",
                bonusDrops: ["TECH_PARTS"],
                scanDrop: "NAVIGATION_CHARTS",
                finalLogs: ["\"[SIGNAL CORRUPTED — NO BLACK-BOX AUDIO RECOVERED]\""],
                ...def
            };
            const idx = WRECK_ARCHETYPES.findIndex(w => w.id === normalized.id);
            if (idx !== -1) WRECK_ARCHETYPES[idx] = normalized;
            else WRECK_ARCHETYPES.push(normalized);
            return true;
        }
    };
})();

// --- END OF FILE derelicts.js ---
