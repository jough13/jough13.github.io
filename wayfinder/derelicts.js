// --- START OF FILE derelicts.js ---

// ==========================================
// --- DERELICT VESSEL UI & SALVAGE (V2) ---
// ==========================================

(function initDerelictsModule() {
    let derelictBreachTimer = null;

    const WRECK_ARCHETYPES = [
        {
            id: "CONCORD_CUTTER",
            name: "Concord Patrol Cutter",
            prefix: "CDF",
            faction: "CONCORD",
            accent: "#66AADD",
            loreKey: "FACTION_CONCORD",
            bonusDrops: ["DERELICT_BLACK_BOX", "NANO_REPAIR_KIT", "CONCORD_COMMENDATION"],
            scanDrop: "NAVIGATION_CHARTS",
            finalLogs: [
                "\"Main deflector offline—unknown Cartel frigate dropping out of the dust cloud. Seal the bridge!\"",
                "\"Transponder jammed across all bands. Dumping encrypted patrol charts to backup core...\""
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
                "\"Automated SOS denied by Corporate Insurance—rescue tug fee exceeded hull valuation.\""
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
                "\"Tell Station Umbra the Concord sting at Kepler wasn't random... someone sold our routes.\""
            ]
        },
        {
            id: "CYGNUS_SURVEYOR",
            name: "Cygnus Astrometric Vessel",
            prefix: "CYG",
            faction: "CONCORD",
            accent: "#66CCCC",
            loreKey: "LOCATION_CYGNUS_PRIME",
            bonusDrops: ["PLANETARY_DATA", "QUANTUM_FLUID", "ENCRYPTED_DATA"],
            scanDrop: "PLANETARY_DATA",
            finalLogs: [
                "\"Deep-sky spectrometer locked onto a three-note harmonic... wait—the hull is vibrating in sync!\"",
                "\"Backup optical drums sealed. Whoever finds us, deliver these plates to Cygnus Prime.\""
            ]
        },
        {
            id: "KTHARR_CUTTER",
            name: "K'tharr Blood-Cutter",
            prefix: "KTH",
            faction: "KTHARR",
            accent: "#66AA66",
            loreKey: "FACTION_KTHARR",
            bonusDrops: ["WEAPONS", "KTHARR_WAR_TROPHY", "KTHARR_SPICES"],
            scanDrop: "TECH_PARTS",
            finalLogs: [
                "\"Reactor dead. Life support failing. We will not beg Concord rescue tugs for air.\"",
                "\"Our prow cracked their frigate before our own core went cold. An acceptable trade.\""
            ]
        },
        {
            id: "DIASPORA_HULL",
            name: "Pre-Concord Sleeper Hull",
            prefix: "ARK",
            faction: "UNKNOWN",
            accent: "#88AABB",
            loreKey: "LEGEND_DIASPORA_ARKS",
            bonusDrops: ["CRYO_STASIS_POD", "ANCIENT_WINE", "EMERGENCY_COOLANT_CELL"],
            scanDrop: "DERELICT_BLACK_BOX",
            finalLogs: [
                "\"2158 CE Archive: Fold-drive coil sheared 40 light-years past Sol. Switching cryo-bays to trickle reserve.\"",
                "\"If humanity ever builds faster stars—remember the pioneers who flew out in the dark.\""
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

    function getWreckProfile(x, y) {
        const seedBase = typeof WORLD_SEED !== 'undefined' ? WORLD_SEED : 1337;
        const hash = Math.abs((x * 13) ^ (y * 31) ^ (seedBase & 0xFFFF));
        const archetype = WRECK_ARCHETYPES[hash % WRECK_ARCHETYPES.length] || WRECK_ARCHETYPES[0];
        const hullIntegrity = (hash % 20) + 5;
        const regNum = ((hash * 7) % 9000) + 1000;
        const registry = `${archetype.prefix}-${regNum}`;
        const timeAdrift = (hash % 800) + 120;
        const finalLog = archetype.finalLogs[hash % archetype.finalLogs.length];

        return {
            archetype,
            hullIntegrity,
            registry,
            timeAdrift,
            finalLog
        };
    }

    function _renderDerelictActionButtons(tile) {
        const actionsEl = document.getElementById('genericModalActions');
        if (!actionsEl) return;

        const isLooted = Boolean(tile && tile.looted);
        const isStudied = Boolean(tile && tile.studied);
        const hasSlicer = _derHasPerk('CYBER_SLICER');

        if (isLooted) {
            actionsEl.innerHTML = `
                ${!isStudied ? `<button class="action-button" style="width: 100%; padding: 10px; font-size: 12px; border-color:var(--accent-color); color:var(--accent-color); margin-bottom: 10px;" onclick="handleDerelictAction('SCAN')">SCAN DATABANKS (+XP)</button>` : ''}
                <button class="action-button full-width-btn" onclick="closeDerelictView()" style="width: 100%; padding: 10px; font-size: 12px; border-color: #888; color: #888;">LEAVE WRECKAGE</button>
            `;
            return;
        }

        let html = `
            <button class="action-button" ${isStudied ? 'disabled' : ''} style="width: 100%; padding: 10px; font-size: 12px; border-color:var(--accent-color); color:var(--accent-color); margin-bottom: 10px;" onclick="handleDerelictAction('SCAN')">
                ${isStudied ? '✓ DATABANKS SCANNED' : 'SCAN DATABANKS (+XP)'}
            </button>
            <button class="action-button" style="width: 100%; padding: 10px; font-size: 12px; border-color:var(--warning); color:var(--warning); margin-bottom: 10px;" onclick="handleDerelictAction('SALVAGE')">SALVAGE SCRAP (Risk Hull)</button>
        `;

        if (hasSlicer) {
            html += `<button class="action-button" style="width: 100%; padding: 10px; font-size: 12px; border-color:var(--success); color:var(--success); margin-bottom: 10px;" onclick="handleDerelictAction('SLICE')">💻 SLICE VAULT SAFE (Cyber Slicer)</button>`;
        }

        html += `
            <button class="action-button danger-btn" style="width: 100%; padding: 10px; font-size: 12px; margin-bottom: 10px;" onclick="handleDerelictAction('BREACH')">BREACH AIRLOCK (Firefight)</button>
            <button class="action-button full-width-btn" onclick="closeDerelictView()" style="width: 100%; padding: 10px; font-size: 12px; border-color: #888; color: #888;">DEPART</button>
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

        const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
        const isLooted = Boolean(tile && tile.looted);
        const profile = getWreckProfile(playerX, playerY);
        const arch = profile.archetype;

        container.style.cssText = "display: flex; flex-direction: column; height: 100%; overflow: hidden;";

        const eerieColor = arch.accent || "#669988";

        const headerImageHTML = `
            <div style="width: 100%; height: 180px; border-radius: 4px; border: 1px solid ${eerieColor}; margin-bottom: 15px; box-shadow: 0 0 25px rgba(102, 153, 136, 0.2); flex-shrink: 0; overflow: hidden; background: rgba(0,0,0,0.8);">
                <img src="assets/derelict_banner.png" style="width: 100%; height: 100%; object-fit: cover; opacity: 0.8;" onerror="if(this.parentElement) this.parentElement.style.display='none';">
            </div>
        `;

        const lifeSupportColor = isLooted ? "var(--danger)" : "var(--warning)";
        const lifeSupportText = isLooted ? "OFFLINE (Vented)" : "FAILING (0.2%)";

        const desc = isLooted
            ? "This vessel has been completely stripped of useful salvage. Only the ghosts of its former crew remain."
            : "A ruined ship drifts aimlessly in the void. Life support is offline, and the hull is heavily scarred by plasma fire. Potential salvage detected.";

        container.innerHTML = `
            ${headerImageHTML}
            <div style="display: flex; gap: 20px; flex: 1; min-height: 0; overflow: hidden;">
                
                <div style="flex: 1.2; display: flex; flex-direction: column; overflow: hidden; border-right: 1px solid var(--border-color); padding-left: 15px; padding-right: 10px;">
                    <div class="trade-list-header" style="color:${eerieColor}; font-size:10px; letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid #333; padding-bottom: 5px;">SENSOR READOUT</div>
                    <div id="genericModalList" style="flex: 1; overflow-y: auto; padding-right: 10px;">
                        
                        <div style="margin-bottom: 14px; background: rgba(0,0,0,0.2); padding: 14px; border-radius: 4px; border-left: 3px solid ${eerieColor};">
                            <h4 style="color:${eerieColor}; margin:0 0 5px 0; text-transform:uppercase; letter-spacing: 1px;">${_derEscapeHtml(arch.name)}</h4>
                            <div style="font-size:12px; color:var(--text-color); margin-top:5px; line-height:1.6;">
                                • Registry: <span style="color:var(--accent-color); font-weight:bold;">${_derEscapeHtml(profile.registry)}</span><br>
                                • Allegiance: <span style="color:var(--item-name-color);">${_derEscapeHtml(arch.faction)}</span><br>
                                • Est. Adrift: ~${profile.timeAdrift} days
                            </div>
                        </div>

                        <div style="padding:14px; border: 1px solid var(--border-color); background: rgba(0,0,0,0.3); border-radius: 4px;">
                            <div style="font-size:10px; color:#888; letter-spacing:2px; margin-bottom:8px;">SYSTEM DIAGNOSTICS</div>
                            <div style="font-size:12px; color:var(--text-color); line-height: 1.75;">
                                <span style="color:${lifeSupportColor}">[ SYSTEM ]</span> Life Support: ${lifeSupportText}<br>
                                <span style="color:var(--danger)">[ CRITICAL ]</span> Main Reactor: SCRAMMED<br>
                                <span style="color:var(--danger)">[ CRITICAL ]</span> Hull Integrity: ${profile.hullIntegrity}%<br>
                                ${isLooted
                                    ? `<span style="color:var(--item-desc-color)">[ TRACE ]</span> Zero thermal emissions.`
                                    : `<span style="color:var(--success)">[ TRACE ]</span> Faint power signature detected in lower cargo bays.`
                                }
                            </div>
                        </div>

                        <div style="padding:14px; margin-top: 14px; background: rgba(0,0,0,0.3); border-left: 3px solid ${eerieColor}; border-radius: 4px;">
                            <div style="font-size:10px; color:${eerieColor}; letter-spacing:2px; margin-bottom:5px;">RECOVERED BLACK-BOX FRAGMENT</div>
                            <div style="font-size:11px; color:var(--item-desc-color); font-style: italic; line-height:1.5;">
                                ${_derEscapeHtml(profile.finalLog)}
                            </div>
                        </div>

                    </div>
                </div>
                
                <div id="genericModalDetails" style="width: 340px; display: flex; flex-direction: column; overflow-y: auto; padding-left: 5px; padding-right: 10px;">
                    <div id="genericDetailContent" style="flex-shrink: 0;">
                        <div style="text-align:center; padding: 18px 0;">
                            <div style="font-size:48px; margin-bottom:12px; filter: drop-shadow(0 0 15px ${eerieColor}); opacity:0.85;">👻</div>
                            <h3 style="color:${eerieColor}; margin-top:0; margin-bottom:10px; letter-spacing: 2px;">DEAD IN THE WATER</h3>
                            <p style="color:var(--text-color); font-size:13px; line-height:1.5; font-style:italic; background: rgba(0,0,0,0.3); padding: 10px; border-left: 2px solid ${eerieColor}; text-align: left;">
                                "${desc}"
                            </p>
                            <div id="derelictInfoBar" style="margin-top:14px; font-weight:bold; font-size:12px; min-height:20px;"></div>
                        </div>
                    </div>
                    
                    <div class="trade-btn-group" id="genericModalActions" style="margin-top: auto; flex-shrink: 0; padding-bottom: 15px;"></div>
                </div>
            </div>
        `;

        _renderDerelictActionButtons(tile);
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

    function handleDerelictAction(action) {
        const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
        if (!tile) return;

        const profile = getWreckProfile(playerX, playerY);
        const arch = profile.archetype;

        // --- QUICK ACTION: SCAN ---
        if (action === 'SCAN') {
            if (tile.studied) {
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

            if (typeof updateWorldState === 'function') {
                updateWorldState(playerX, playerY, {
                    studied: true,
                    lastInteraction: typeof currentGameDate !== 'undefined' ? currentGameDate : 0
                });
            } else {
                tile.studied = true;
            }

            if (typeof soundManager !== 'undefined') soundManager.playScan();
            logDerelict(`Databanks synced (${profile.registry}). +${xp} XP.${scanBonusNote}`, 'good');
            if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
            if (typeof renderUIStats === 'function') renderUIStats();

            const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
            if (!leveledUp) _renderDerelictActionButtons(tile);
            if (typeof autoSaveGame === 'function') autoSaveGame();
            return;
        }

        // Stop repeated physical looting
        if (tile.looted) {
            logDerelict("Further attempts yield no new results. The wreck is tapped out.", "neutral");
            _renderDerelictActionButtons(tile);
            return;
        }

        // Permanently mark wreck as physically looted
        if (typeof updateWorldState === 'function') {
            updateWorldState(playerX, playerY, {
                looted: true,
                lastInteraction: typeof currentGameDate !== 'undefined' ? currentGameDate : 0
            });
        } else {
            tile.looted = true;
        }

        const hasScavenger = _derHasPerk('SCAVENGER_PROTOCOL') || (typeof hasCrewPerk === 'function' && hasCrewPerk('SCAVENGER_PROTOCOL'));
        const lootMult = hasScavenger ? 2 : 1;

        // --- QUICK ACTION: SALVAGE ---
        if (action === 'SALVAGE') {
            if (typeof advanceGameTime === 'function') advanceGameTime(0.1);

            if (Math.random() < 0.72) {
                const wantScrap = (2 + Math.floor(Math.random() * 5)) * lootMult;
                const addedScrap = _derSafeAddCargo('TECH_PARTS', wantScrap);

                // 40% chance (65% with Scavenger) for an archetype-specific bonus recovery
                let bonusText = "";
                const validBonus = (arch.bonusDrops || []).filter(id => typeof COMMODITIES !== 'undefined' && COMMODITIES[id]);
                if (validBonus.length > 0 && Math.random() < (hasScavenger ? 0.65 : 0.40)) {
                    const pickedBonus = validBonus[Math.floor(Math.random() * validBonus.length)];
                    const addedBonus = _derSafeAddCargo(pickedBonus, 1);
                    if (addedBonus > 0) {
                        bonusText = ` + 1x ${COMMODITIES[pickedBonus].name}`;
                    }
                }

                if (addedScrap > 0 || bonusText) {
                    if (typeof soundManager !== 'undefined') soundManager.playGain();
                    const partialNote = addedScrap < wantScrap ? " (hold full, left remainder)" : "";
                    logDerelict(`Salvage successful! Recovered ${addedScrap}x Tech Parts${bonusText}${partialNote}.`, 'good');
                } else {
                    logDerelict("Cargo hold full! Wreck destabilized before anything could be stowed.", 'bad');
                }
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
            _renderDerelictActionButtons(tile);
            if (typeof autoSaveGame === 'function') autoSaveGame();
        }
        // --- PERK ACTION: REMOTE SLICE SAFE (Cyber Slicer) ---
        else if (action === 'SLICE') {
            if (typeof advanceGameTime === 'function') advanceGameTime(0.1);
            const creds = (250 + Math.floor(Math.random() * 350)) * lootMult;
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

            if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
            logDerelict(`Remote vault override succeeded! Siphoned +${_derFormat(creds)}c${bonusNote} (+${xp} XP).`, 'good');

            if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
            if (typeof renderUIStats === 'function') renderUIStats();
            if (typeof render === 'function' && typeof currentGameState !== 'undefined' && currentGameState === 'galactic_map') render();

            const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
            if (!leveledUp) _renderDerelictActionButtons(tile);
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
                if (!modal || modal.style.display === 'none') return; // Player already departed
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
