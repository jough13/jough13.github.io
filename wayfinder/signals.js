// --- START OF FILE signals.js ---

// ==========================================
// --- DYNAMIC SIGNAL INTERCEPTS & USS (V3) ---
// ==========================================

(function initSignalsModule() {
    let _lastInterceptId = null;
    let _interceptResolved = false;

    // ==========================================
    // --- INTERNAL HELPERS ---
    // ==========================================

    function _sigEscapeHtml(value) {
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

    function _sigFormat(num) {
        if (typeof formatNumber === 'function') return formatNumber(num);
        return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    function _sigHasPerk(perkId) {
        if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
        if (typeof playerPerks === 'undefined' || !playerPerks) return false;
        if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
        if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
        return false;
    }

    function _sigHasScavenger() {
        return _sigHasPerk('SCAVENGER_PROTOCOL') || (typeof hasCrewPerk === 'function' && hasCrewPerk('SCAVENGER_PROTOCOL'));
    }

    function _sigSafeAddCargo(itemId, qty) {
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

    function _getSignalsLedger() {
        if (typeof worldStateDeltas === 'undefined' || !worldStateDeltas) {
            return { interceptsResolved: 0, ussResolved: 0, milestone10: false, isUnique: true };
        }
        if (!worldStateDeltas['SIGNALS_LEDGER']) {
            worldStateDeltas['SIGNALS_LEDGER'] = {
                interceptsResolved: 0,
                ussResolved: 0,
                milestone10: false,
                isUnique: true
            };
        }
        const ledger = worldStateDeltas['SIGNALS_LEDGER'];
        ledger.isUnique = true;
        return ledger;
    }

    function _recordSignalStat(kind) {
        const ledger = _getSignalsLedger();
        if (kind === 'USS') ledger.ussResolved = (ledger.ussResolved || 0) + 1;
        else ledger.interceptsResolved = (ledger.interceptsResolved || 0) + 1;

        const total = (ledger.interceptsResolved || 0) + (ledger.ussResolved || 0);
        if (total >= 10 && !ledger.milestone10) {
            ledger.milestone10 = true;
            if (typeof addMilestone === 'function') {
                addMilestone("Deep-Space Signal Analyst: Investigated 10 subspace intercepts and Unidentified Signal Sources.");
            }
        }
    }

    function _advanceActiveSurveyMissionIfAny() {
        if (typeof playerActiveMission !== 'undefined' && playerActiveMission &&
            playerActiveMission.type === "SURVEY" && !playerActiveMission.isComplete) {
            const progress = playerActiveMission.progress && (playerActiveMission.progress.survey_0 || playerActiveMission.progress.scan_object_0);
            if (progress && !progress.complete) {
                progress.scanned = true;
                progress.complete = true;
                if (typeof checkMissionObjectiveCompletion === 'function') checkMissionObjectiveCompletion();
                if (typeof renderMissionTracker === 'function') renderMissionTracker();
            }
        }
    }

    function _sigFinishModalOutcome(title, color, htmlBody, gainedXP = false) {
        const detailEl = document.getElementById('genericDetailContent');
        const actionsEl = document.getElementById('genericModalActions');

        _recordSignalStat('INTERCEPT');
        if (typeof advanceGameTime === 'function') advanceGameTime(0.05);
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');

        const leveledUp = (gainedXP && typeof checkLevelUp === 'function') ? checkLevelUp() : false;
        if (!leveledUp && detailEl && actionsEl) {
            detailEl.innerHTML = `
                <div style="text-align:center; padding: 32px 18px; animation: fadeIn 0.25s ease-out;">
                    <h3 style="color:${color}; margin:0 0 16px 0; letter-spacing:2px;">${_sigEscapeHtml(title)}</h3>
                    <div style="font-size:13px; line-height:1.65; background:rgba(0,0,0,0.35); border-left:3px solid ${color}; padding:15px; border-radius:4px; text-align:left;">
                        ${htmlBody}
                    </div>
                </div>
            `;
            actionsEl.innerHTML = `<button class="action-button full-width-btn" onclick="closeGenericModal()">RESUME COURSE</button>`;
        }
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    // ==========================================
    // --- DATA-DRIVEN SIGNAL INTERCEPTS ---
    // ==========================================

    const SIGNAL_INTERCEPTS = [
        {
            id: "MERCHANT_CONVOY",
            title: "MERCHANT CONVOY",
            icon: "🛸",
            color: "var(--success)",
            band: "121.5 MHz // OPEN TRADE",
            encryption: "NONE (CLEAR)",
            origin: "Free-Trader Guild",
            desc: "Your scanner picks up a heavily escorted Nomad merchant convoy passing through the sector. They are broadcasting an open channel for localized trading.",
            actions: [
                {
                    label: "HAIL CONVOY & TRADE",
                    styleColor: "var(--success)",
                    run: () => {
                        _recordSignalStat('INTERCEPT');
                        if (typeof interceptTradeConvoy === 'function') interceptTradeConvoy();
                        else if (typeof closeGenericModal === 'function') closeGenericModal();
                    }
                }
            ]
        },
        {
            id: "ANOMALOUS_EMISSION",
            title: "ANOMALOUS EMISSION",
            icon: "📡",
            color: "#9933FF",
            band: "74.4 kHz // SUBSPACE",
            encryption: "UNKNOWN CIPHER",
            origin: "Uncharted Drift",
            desc: "A bizarre, repeating mathematical sequence is echoing from a nearby cluster of dead asteroids. It doesn't match any known Concord or K'tharr protocol.",
            actions: [
                {
                    label: "INVESTIGATE SIGNAL",
                    styleColor: "#9933FF",
                    run: () => {
                        _recordSignalStat('INTERCEPT');
                        if (typeof investigateStrangeSignal === 'function') investigateStrangeSignal();
                        else if (typeof closeGenericModal === 'function') closeGenericModal();
                    }
                }
            ]
        },
        {
            id: "BLACK_BOX_RELAY",
            title: "ORPHAN FLIGHT RECORDER",
            icon: "📼",
            color: "var(--warning)",
            band: "406.0 MHz // DISTRESS LOOP",
            encryption: "CONCORD MARITIME",
            origin: "Lost Merchant Hull",
            desc: "An armored ship's black-box tumbles past your bow, repeating its final compressed telemetry packet on backup battery power.",
            actions: [
                {
                    label: "TRACTOR FLIGHT RECORDER",
                    styleColor: "var(--warning)",
                    run: () => {
                        const mult = _sigHasScavenger() ? 2 : 1;
                        const xp = 60;
                        const creds = (180 + Math.floor(Math.random() * 170)) * mult;
                        if (typeof playerXP !== 'undefined') playerXP += xp;
                        if (typeof playerCredits !== 'undefined') playerCredits += creds;

                        const dropId = (typeof COMMODITIES !== 'undefined' && COMMODITIES['DERELICT_BLACK_BOX'])
                            ? 'DERELICT_BLACK_BOX'
                            : 'NAVIGATION_CHARTS';
                        const added = _sigSafeAddCargo(dropId, 1);
                        const dropName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[dropId]) ? COMMODITIES[dropId].name : dropId;

                        if (typeof unlockLoreEntry === 'function') unlockLoreEntry("XENO_DERELICTS");
                        if (typeof soundManager !== 'undefined') soundManager.playGain();
                        _advanceActiveSurveyMissionIfAny();

                        const msg = `Recovered maritime insurance bounty (<b>+${_sigFormat(creds)}c</b>, <b>+${xp} XP</b>)${added > 0 ? ` and stowed <b>1x ${_sigEscapeHtml(dropName)}</b>` : ' (hold full — physical casing left adrift)'}.`;
                        if (typeof logMessage === 'function') logMessage(`<span style="color:var(--warning)">[ SIGNAL INTERCEPT ]</span> ${msg}`);
                        _sigFinishModalOutcome("FLIGHT RECORDER LOGGED", "var(--warning)", msg, true);
                    }
                }
            ]
        },
        {
            id: "PRECURSOR_HARMONIC",
            title: "SUBSPACE HARMONIC CHORD",
            icon: "💠",
            color: "#40E0D0",
            band: "0.00 Hz // GRAVIMETRIC",
            encryption: "PRECURSOR TRIAD",
            origin: "Deep Void Echo",
            desc: "Your cockpit speakers resonate with a pure three-note chord that vibrates straight through the bulkhead. Deflector capacitors are oscillating in sympathetic rhythm.",
            actions: [
                {
                    label: "SYNCHRONIZE DEFLECTOR ARRAY",
                    styleColor: "#40E0D0",
                    run: () => {
                        const xp = _sigHasPerk('VOID_DIVER') ? 130 : 80;
                        if (typeof playerXP !== 'undefined') playerXP += xp;
                        if (typeof MAX_SHIELDS !== 'undefined') playerShields = Math.max(playerShields, MAX_SHIELDS);
                        if (typeof stealthHeat !== 'undefined') stealthHeat = 0;

                        let bonusText = "";
                        if (Math.random() < (_sigHasPerk('VOID_DIVER') ? 0.65 : 0.30)) {
                            const relicId = Math.random() < 0.5 ? 'VOID_CRYSTALS' : 'ARTIFACT_SHARDS';
                            const added = _sigSafeAddCargo(relicId, 1);
                            if (added > 0 && typeof COMMODITIES !== 'undefined' && COMMODITIES[relicId]) {
                                bonusText = `<br>Harmonic resonance stabilized <b>1x ${_sigEscapeHtml(COMMODITIES[relicId].name)}</b> in your collector bay!`;
                            }
                        }

                        if (typeof unlockLoreEntry === 'function') unlockLoreEntry("PRECURSOR_ORIGINS");
                        if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
                        _advanceActiveSurveyMissionIfAny();

                        const msg = `Shields restored to <b>100%</b>, reactor heat sinks flushed, and harmonic constants archived (<b>+${xp} XP</b>).${bonusText}`;
                        if (typeof logMessage === 'function') logMessage(`<span style="color:#40E0D0">[ HARMONIC ECHO ]</span> ${msg}`);
                        _sigFinishModalOutcome("RESONANCE ARCHIVED", "#40E0D0", msg, true);
                    }
                }
            ]
        },
        {
            id: "SHADOW_DEAD_DROP",
            title: "ENCRYPTED CARTEL BURST",
            icon: "🕶️",
            color: "#FF66AA",
            band: "66.6 kHz // SHADOW WIRE",
            encryption: "ECLIPSE ROTATING KEY",
            origin: "Western Rim Relay",
            desc: "A short-range Eclipse Cartel courier packet bounced off a nearby ice boulder, leaking coordinates to an unguarded smuggler micro-pod.",
            actions: [
                {
                    label: () => _sigHasPerk('CYBER_SLICER') ? "SLICE & LOOT POD (Clean — Cyber Slicer)" : "CRACK SMUGGLER POD (Risk +2 Notoriety)",
                    styleColor: "#FF66AA",
                    run: () => {
                        const isClean = _sigHasPerk('CYBER_SLICER');
                        const mult = _sigHasScavenger() ? 2 : 1;
                        const creds = (220 + Math.floor(Math.random() * 280)) * mult;
                        const xp = isClean ? 85 : 50;

                        if (typeof playerCredits !== 'undefined') playerCredits += creds;
                        if (typeof playerXP !== 'undefined') playerXP += xp;

                        const lootPool = ['PROHIBITED_STIMS', 'SENSOR_DECOY', 'STARDUST_EXOTICA', 'SYNDICATE_LEDGER'];
                        const picked = lootPool[Math.floor(Math.random() * lootPool.length)];
                        const added = _sigSafeAddCargo(picked, 1);
                        const itemName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[picked]) ? COMMODITIES[picked].name : picked;

                        let heatNote = "";
                        if (!isClean && Math.random() < 0.45) {
                            if (typeof updatePlayerNotoriety === 'function') updatePlayerNotoriety(2);
                            heatNote = `<br><span style="color:var(--danger)">Anti-tamper beacon pinged nearby SEC-COM relays (+2 Notoriety).</span>`;
                        }

                        if (typeof unlockLoreEntry === 'function') unlockLoreEntry("FACTION_ECLIPSE_SMUGGLING");
                        if (typeof soundManager !== 'undefined') soundManager.playGain();

                        const msg = `${isClean ? 'Cyber Slicer bypassed the tracker cleanly! ' : ''}Recovered <b>+${_sigFormat(creds)}c</b>${added > 0 ? ` and <b>1x ${_sigEscapeHtml(itemName)}</b>` : ' (hold full)'} (+${xp} XP).${heatNote}`;
                        if (typeof logMessage === 'function') logMessage(`<span style="color:#FF66AA">[ SHADOW INTERCEPT ]</span> ${msg}`);
                        _sigFinishModalOutcome("DEAD-DROP EXTRACTED", "#FF66AA", msg, true);
                    }
                },
                {
                    label: "FORWARD COORDINATES TO SEC-COM (+350c, +3 Rep)",
                    styleColor: "var(--accent-color)",
                    run: () => {
                        if (typeof playerCredits !== 'undefined') playerCredits += 350;
                        if (typeof playerXP !== 'undefined') playerXP += 45;
                        if (typeof playerFactionStanding !== 'undefined') {
                            playerFactionStanding['CONCORD'] = (playerFactionStanding['CONCORD'] || 0) + 3;
                        }
                        if (typeof soundManager !== 'undefined') soundManager.playBuy();
                        const msg = `Concord Intelligence confirmed the Cartel packet and wired a <b>350c</b> informant fee (<b>+3 Concord Rep</b>, <b>+45 XP</b>).`;
                        if (typeof logMessage === 'function') logMessage(`<span style="color:var(--accent-color)">[ SEC-COM WIRE ]</span> ${msg}`);
                        _sigFinishModalOutcome("INTEL TRANSMITTED", "var(--accent-color)", msg, true);
                    }
                }
            ]
        },
        {
            id: "CYGNUS_INTERFEROMETRY",
            title: "CYGNUS ASTROMETRIC PING",
            icon: "🔭",
            color: "var(--accent-color)",
            band: "1420 MHz // HYDROGEN LINE",
            encryption: "OPEN ACADEMIC",
            origin: "University of Cygnus Prime",
            desc: "An automated long-baseline interferometry beacon from the University of Cygnus Prime requests a brief optical phase-lock to triangulate distant pulsars.",
            actions: [
                {
                    label: "SYNC OPTICAL ARRAY",
                    styleColor: "var(--accent-color)",
                    run: () => {
                        const isHighOptics = _sigHasPerk('ASTROMETRIC_SAVANT') ||
                            _sigHasPerk('LONG_RANGE_SENSORS') ||
                            (typeof playerShip !== 'undefined' && playerShip.components &&
                                (playerShip.components.scanner === 'SCANNER_NEXSTAR_4SE' || playerShip.components.scanner === 'SCANNER_CYGNUS_SPECTROMETER'));

                        const xp = isHighOptics ? 120 : 70;
                        const stipend = isHighOptics ? 300 : 150;
                        if (typeof playerXP !== 'undefined') playerXP += xp;
                        if (typeof playerCredits !== 'undefined') playerCredits += stipend;

                        let extraDrop = "";
                        if (isHighOptics) {
                            const added = _sigSafeAddCargo('PLANETARY_DATA', 1);
                            if (added > 0) extraDrop = `<br>High-gain optics compiled <b>1x Planetary Data</b> cartridge!`;
                        }

                        if (typeof unlockLoreEntry === 'function') unlockLoreEntry("LOCATION_CYGNUS_PRIME");
                        if (typeof soundManager !== 'undefined') soundManager.playScan();
                        _advanceActiveSurveyMissionIfAny();

                        const msg = `Baseline lock achieved! University of Cygnus wired a <b>${stipend}c</b> telemetry stipend (<b>+${xp} XP</b>).${extraDrop}`;
                        if (typeof logMessage === 'function') logMessage(`<span style="color:var(--accent-color)">[ CYGNUS RELAY ]</span> ${msg}`);
                        _sigFinishModalOutcome("INTERFEROMETRY COMPLETE", "var(--accent-color)", msg, true);
                    }
                }
            ]
        },
        {
            id: "FUEL_RATS_BEACON",
            title: "FUEL RATS RELAY CHECK-IN",
            icon: "🐀",
            color: "#FFAA00",
            band: "CHANNEL Z // EMERGENCY",
            encryption: "COLLECTIVE OPEN",
            origin: "Port Nomad Dispatch",
            desc: "A passing Fuel Rats auxiliary relay pings your hull: 'Wayfinder, this is Nomad Dispatch. Share your local star-scooping readings and we'll beam over spare hydrogen telemetry.'",
            actions: [
                {
                    label: "SHARE TELEMETRY (+Fuel & +3 Fuel Rats Rep)",
                    styleColor: "#FFAA00",
                    run: () => {
                        if (typeof playerFactionStanding !== 'undefined') {
                            playerFactionStanding['FUEL_RATS'] = (playerFactionStanding['FUEL_RATS'] || 0) + 3;
                        }
                        const xp = 45;
                        if (typeof playerXP !== 'undefined') playerXP += xp;

                        let fuelNote = "";
                        const maxF = typeof MAX_FUEL !== 'undefined' ? MAX_FUEL : 220;
                        if (typeof playerFuel !== 'undefined' && playerFuel < maxF - 10) {
                            playerFuel = Math.min(maxF, Math.round((playerFuel + 25) * 10) / 10);
                            fuelNote = `Optimized injector curve recovered <b>+25 Fuel</b>.`;
                        } else {
                            const added = _sigSafeAddCargo('FUEL_CELLS', 2);
                            fuelNote = added > 0
                                ? `Tanks already full—tug drone dropped off <b>${added}x Fuel Cells</b>.`
                                : `Tanks and hold full—logged a priority commendation.`;
                        }

                        if (typeof unlockLoreEntry === 'function') unlockLoreEntry("FACTION_FUEL_RATS");
                        if (typeof soundManager !== 'undefined') soundManager.playBuy();

                        const msg = `Transmitted local stellar charts (<b>+3 Fuel Rats Rep</b>, <b>+${xp} XP</b>). ${fuelNote}`;
                        if (typeof logMessage === 'function') logMessage(`<span style="color:#FFAA00">[ FUEL RATS RELAY ]</span> ${msg}`);
                        _sigFinishModalOutcome("COLLECTIVE HANDSHAKE", "#FFAA00", msg, true);
                    }
                }
            ]
        }
    ];

    // ==========================================
    // --- SIGNAL INTERCEPT UI ---
    // ==========================================

    function triggerSignalIntercept(forcedId = null) {
        if (typeof openGenericModal !== 'function') return;

        let encounter = null;
        if (forcedId) {
            encounter = SIGNAL_INTERCEPTS.find(e => e.id === forcedId) || null;
        }
        if (!encounter) {
            const pool = SIGNAL_INTERCEPTS.length > 1
                ? SIGNAL_INTERCEPTS.filter(e => e.id !== _lastInterceptId)
                : SIGNAL_INTERCEPTS;
            encounter = pool[Math.floor(Math.random() * pool.length)];
        }
        if (!encounter) return;

        _lastInterceptId = encounter.id;
        _interceptResolved = false;

        if (typeof soundManager !== 'undefined') {
            if (typeof soundManager.playTransmission === 'function') soundManager.playTransmission();
            else if (typeof soundManager.playScan === 'function') soundManager.playScan();
        }

        openGenericModal("SIGNAL INTERCEPTED");
        const detailEl = document.getElementById('genericDetailContent');
        const listEl = document.getElementById('genericModalList');
        const actionsEl = document.getElementById('genericModalActions');
        if (!detailEl || !listEl || !actionsEl) return;

        const ledger = _getSignalsLedger();
        const seed = Math.abs(((typeof playerX !== 'undefined' ? playerX : 1) * 17) ^ ((typeof playerY !== 'undefined' ? playerY : 1) * 29) ^ encounter.id.length);
        const snr = 68 + (seed % 31);
        const rangeMm = 8 + (seed % 36);

        listEl.innerHTML = `
            <div style="padding:16px;">
                <div style="font-size:10px; color:${encounter.color}; letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid #333; padding-bottom:6px; display:flex; justify-content:space-between;">
                    <span>INTERCEPT TELEMETRY</span>
                    <span>LOGGED: ${(ledger.interceptsResolved || 0) + (ledger.ussResolved || 0)}</span>
                </div>
                <div class="trade-math-area" style="text-align:left; font-size:12px;">
                    <div class="trade-stat-row"><span>Carrier Band:</span> <span style="color:${encounter.color}; font-weight:bold;">${_sigEscapeHtml(encounter.band || 'WIDEBAND')}</span></div>
                    <div class="trade-stat-row"><span>Encryption:</span> <span style="color:var(--text-color);">${_sigEscapeHtml(encounter.encryption || 'UNCLASSIFIED')}</span></div>
                    <div class="trade-stat-row"><span>Est. Origin:</span> <span style="color:var(--item-name-color);">${_sigEscapeHtml(encounter.origin || 'Deep Space')}</span></div>
                    <div class="trade-stat-row"><span>Signal Lock:</span> <span style="color:var(--success); font-weight:bold;">${snr}% SNR</span></div>
                    <div class="trade-stat-row"><span>Range Vector:</span> <span style="color:var(--accent-color);">${rangeMm} Mm</span></div>
                </div>
                <div style="margin-top:16px; padding:10px; background:rgba(0,0,0,0.3); border-left:2px solid ${encounter.color}; font-size:11px; color:var(--item-desc-color); line-height:1.5;">
                    Sensors locked onto a localized transmission while sweeping empty space. Respond below or break lock to resume course.
                </div>
            </div>
        `;

        detailEl.innerHTML = `
            <div style="text-align:center; padding: 30px 20px;">
                <div style="font-size:58px; margin-bottom:14px; filter: drop-shadow(0 0 15px ${encounter.color});">${encounter.icon}</div>
                <h3 style="color:${encounter.color}; margin:0 0 15px 0; letter-spacing: 1px;">${_sigEscapeHtml(encounter.title)}</h3>
                <p style="color:var(--text-color); font-size:14px; line-height:1.6; background: rgba(0,0,0,0.3); border-left: 2px solid ${encounter.color}; padding: 15px; text-align:left;">
                    ${_sigEscapeHtml(encounter.desc)}
                </p>
            </div>
        `;

        actionsEl.innerHTML = '';
        (encounter.actions || []).forEach(act => {
            const btn = document.createElement('button');
            btn.className = 'action-button';
            const btnColor = act.styleColor || encounter.color;
            btn.style.borderColor = btnColor;
            btn.style.color = btnColor;
            btn.textContent = typeof act.label === 'function' ? act.label() : act.label;
            btn.onclick = () => {
                if (_interceptResolved) return;
                _interceptResolved = true;
                act.run();
            };
            actionsEl.appendChild(btn);
        });

        const ignoreBtn = document.createElement('button');
        ignoreBtn.className = 'action-button';
        ignoreBtn.style.borderColor = '#888';
        ignoreBtn.style.color = '#888';
        ignoreBtn.textContent = "IGNORE SIGNAL";
        ignoreBtn.onclick = () => {
            _interceptResolved = true;
            if (typeof closeGenericModal === 'function') closeGenericModal();
        };
        actionsEl.appendChild(ignoreBtn);
    }

    // ==========================================
    // --- UNIDENTIFIED SIGNAL SOURCES (USS) ---
    // ==========================================

    const USS_OUTCOMES = [
        {
            id: "AMBUSH",
            weight: 20,
            run: () => {
                const fac = (typeof getFactionAt === 'function') ? getFactionAt(playerX, playerY) : 'INDEPENDENT';
                const wanted = typeof playerNotoriety !== 'undefined' && playerNotoriety >= 15;
                let specific = null;
                let msg = "<span style='color:var(--danger); font-weight:bold;'>[ USS CLASSIFIED ] Cartel Ambush! Weapons hot!</span>";

                if (fac === 'CONCORD' && wanted) {
                    specific = { shipClassKey: 'CONCORD_PATROL', name: "Aegis Sting Interceptor" };
                    msg = "<span style='color:var(--danger); font-weight:bold;'>[ USS CLASSIFIED ] SEC-COM Sting! Aegis interceptors decloak around your hull!</span>";
                } else if (fac === 'KTHARR') {
                    specific = { shipClassKey: 'KTHARR_SCOUT', name: "K'tharr Ambush Vanguard" };
                    msg = "<span style='color:var(--danger); font-weight:bold;'>[ USS CLASSIFIED ] K'tharr War-Vanguard decloaks from the signal buoy!</span>";
                } else if (fac === 'ECLIPSE') {
                    specific = { shipClassKey: 'STRIKER', name: "Eclipse Raider Ambush" };
                    msg = "<span style='color:var(--danger); font-weight:bold;'>[ USS CLASSIFIED ] Eclipse Cartel Striker lured you in! Weapons hot!</span>";
                }

                if (typeof logMessage === 'function') logMessage(msg);
                if (typeof startCombat === 'function') startCombat(specific);
            }
        },
        {
            id: "SALVAGE_POD",
            weight: 22,
            run: () => {
                const mult = _sigHasScavenger() ? 2 : 1;
                const salvageTable = [
                    { id: 'TECH_PARTS', qty: 4 },
                    { id: 'REFINED_ALLOY', qty: 2 },
                    { id: 'FUEL_CELLS', qty: 4 },
                    { id: 'NANO_REPAIR_KIT', qty: 1 },
                    { id: 'EMERGENCY_COOLANT_CELL', qty: 1 },
                    { id: 'MINERAL_GEODE', qty: 2 }
                ].filter(entry => typeof COMMODITIES !== 'undefined' && COMMODITIES[entry.id]);

                const pick = salvageTable.length > 0
                    ? salvageTable[Math.floor(Math.random() * salvageTable.length)]
                    : { id: 'TECH_PARTS', qty: 4 };

                const wantQty = pick.qty * mult;
                const actualQty = _sigSafeAddCargo(pick.id, wantQty);
                const itemName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[pick.id]) ? COMMODITIES[pick.id].name : pick.id;

                if (typeof playerXP !== 'undefined') playerXP += 35;

                if (actualQty > 0) {
                    if (typeof logMessage === 'function') {
                        logMessage(`<span style='color:var(--success); font-weight:bold;'>[ USS CLASSIFIED ]</span> Intact supply pod drifting in the void! Recovered <b>+${actualQty}x ${_sigEscapeHtml(itemName)}</b> (+35 XP)${actualQty < wantQty ? ' (hold full, left remainder)' : ''}.`);
                    }
                    if (typeof showToast === 'function') showToast(`SALVAGED ${actualQty}x ${itemName}`, "success");
                    if (typeof soundManager !== 'undefined') soundManager.playGain();
                } else {
                    if (typeof logMessage === 'function') {
                        logMessage(`<span style='color:var(--warning); font-weight:bold;'>[ USS CLASSIFIED ]</span> Intact ${_sigEscapeHtml(itemName)} pod found, but cargo hold is full! Logged telemetry (+35 XP).`);
                    }
                    if (typeof showToast === 'function') showToast("HOLD FULL — SALVAGE LEFT", "warning");
                }

                const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
                if (typeof renderUIStats === 'function') renderUIStats();
                if (!leveledUp && typeof render === 'function') render();
                if (typeof autoSaveGame === 'function') autoSaveGame();
            }
        },
        {
            id: "DERELICT_HULL",
            weight: 18,
            run: () => {
                if (typeof logMessage === 'function') {
                    logMessage("<span style='color:var(--warning); font-weight:bold;'>[ USS CLASSIFIED ] A derelict Concord patrol craft drifts silently ahead.</span>");
                }
                if (typeof updateWorldState === 'function') {
                    updateWorldState(playerX, playerY, {
                        char: typeof DERELICT_CHAR_VAL !== 'undefined' ? DERELICT_CHAR_VAL : 'D',
                        type: 'derelict',
                        studied: false,
                        looted: false,
                        fuelSiphoned: false,
                        lastInteraction: typeof currentGameDate !== 'undefined' ? currentGameDate : 0
                    });
                }
                if (typeof renderContextualActions === 'function' && typeof openDerelictView === 'function') {
                    renderContextualActions([{ label: 'Board Derelict', key: 'e', onclick: openDerelictView }]);
                }
                if (typeof render === 'function') render();
                if (typeof openDerelictView === 'function') openDerelictView();
                if (typeof autoSaveGame === 'function') autoSaveGame();
            }
        },
        {
            id: "SPATIAL_ANOMALY",
            weight: 16,
            run: () => {
                if (typeof logMessage === 'function') {
                    logMessage("<span style='color:#9933FF; font-weight:bold;'>[ USS CLASSIFIED ] An uncharted stellar anomaly ripples across spacetime.</span>");
                }
                if (typeof updateWorldState === 'function') {
                    updateWorldState(playerX, playerY, {
                        char: typeof ANOMALY_CHAR_VAL !== 'undefined' ? ANOMALY_CHAR_VAL : '?',
                        type: 'anomaly',
                        studied: false,
                        anomalyTargets: null,
                        phenomenonId: null,
                        savedVals: null,
                        lastResonance: 0,
                        lastInteraction: typeof currentGameDate !== 'undefined' ? currentGameDate : 0
                    });
                }
                const anomalyTile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
                if (typeof renderContextualActions === 'function' && typeof handleAnomalyEncounter === 'function') {
                    renderContextualActions([{ label: 'Investigate Anomaly', key: 'e', onclick: () => handleAnomalyEncounter(chunkManager.getTile(playerX, playerY)) }]);
                }
                if (typeof render === 'function') render();
                if (typeof handleAnomalyEncounter === 'function') {
                    handleAnomalyEncounter(anomalyTile);
                }
            }
        },
        {
            id: "DATA_BUOY",
            weight: 10,
            run: () => {
                const mult = _sigHasScavenger() ? 2 : 1;
                const creds = (200 + Math.floor(Math.random() * 200)) * mult;
                const xp = 75;
                if (typeof playerCredits !== 'undefined') playerCredits += creds;
                if (typeof playerXP !== 'undefined') playerXP += xp;

                let lootMsg = "";
                if (Math.random() < 0.50) {
                    const dropId = (typeof COMMODITIES !== 'undefined' && COMMODITIES['DERELICT_BLACK_BOX'] && Math.random() < 0.5)
                        ? 'DERELICT_BLACK_BOX'
                        : 'ENCRYPTED_DATA';
                    const added = _sigSafeAddCargo(dropId, 1);
                    if (added > 0 && typeof COMMODITIES !== 'undefined' && COMMODITIES[dropId]) {
                        lootMsg = ` Extracted <b>1x ${_sigEscapeHtml(COMMODITIES[dropId].name)}</b>!`;
                    }
                }

                _advanceActiveSurveyMissionIfAny();

                if (typeof logMessage === 'function') {
                    logMessage(`<span style='color:var(--accent-color); font-weight:bold;'>[ USS CLASSIFIED ]</span> Drifting telemetry buoy decoded! Awarded <b>+${_sigFormat(creds)}c</b> &amp; <b>+${xp} XP</b>.${lootMsg}`);
                }
                if (typeof showToast === 'function') showToast(`TELEMETRY BUOY (+${_sigFormat(creds)}c)`, "success");
                if (typeof soundManager !== 'undefined') soundManager.playScan();
                const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
                if (typeof renderUIStats === 'function') renderUIStats();
                if (!leveledUp && typeof render === 'function') render();
                if (typeof autoSaveGame === 'function') autoSaveGame();
            }
        },
        {
            id: "STRANDED_COURIER",
            weight: 8,
            run: () => {
                const mult = _sigHasScavenger() ? 2 : 1;
                const hasFuelToSpare = typeof playerFuel !== 'undefined' && playerFuel >= 18;
                const xp = 65;
                if (typeof playerXP !== 'undefined') playerXP += xp;

                if (hasFuelToSpare) {
                    playerFuel = Math.max(0, Math.round((playerFuel - 10) * 10) / 10);
                    const reward = 450 * mult;
                    if (typeof playerCredits !== 'undefined') playerCredits += reward;
                    if (typeof playerFactionStanding !== 'undefined') {
                        playerFactionStanding['FUEL_RATS'] = (playerFactionStanding['FUEL_RATS'] || 0) + 2;
                    }
                    if (typeof logMessage === 'function') {
                        logMessage(`<span style='color:var(--warning); font-weight:bold;'>[ USS CLASSIFIED ]</span> Assisted a stranded courier with 10 reserve Fuel! They wired <b>+${_sigFormat(reward)}c</b> (+${xp} XP, +2 Fuel Rats Rep).`);
                    }
                    if (typeof showToast === 'function') showToast(`COURIER AIDED (+${_sigFormat(reward)}c)`, "success");
                    if (typeof soundManager !== 'undefined') soundManager.playBuy();
                } else {
                    const reward = 200 * mult;
                    if (typeof playerCredits !== 'undefined') playerCredits += reward;
                    if (typeof logMessage === 'function') {
                        logMessage(`<span style='color:var(--accent-color); font-weight:bold;'>[ USS CLASSIFIED ]</span> Relayed a stranded courier's distress coordinates to Port Nomad! Wired <b>+${_sigFormat(reward)}c</b> (+${xp} XP).`);
                    }
                    if (typeof showToast === 'function') showToast(`BEACON RELAYED (+${_sigFormat(reward)}c)`, "success");
                    if (typeof soundManager !== 'undefined') soundManager.playHail();
                }

                const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
                if (typeof renderUIStats === 'function') renderUIStats();
                if (!leveledUp && typeof render === 'function') render();
                if (typeof autoSaveGame === 'function') autoSaveGame();
            }
        },
        {
            id: "HARMONIC_ECHO",
            weight: 6,
            run: () => {
                const xp = 100;
                if (typeof playerXP !== 'undefined') playerXP += xp;
                if (typeof MAX_SHIELDS !== 'undefined') playerShields = Math.max(playerShields, MAX_SHIELDS);
                if (typeof stealthHeat !== 'undefined') stealthHeat = 0;

                const dropId = Math.random() < 0.45 ? 'ENCRYPTED_ENGRAM' : 'VOID_CRYSTALS';
                const added = _sigSafeAddCargo(dropId, 1);
                const dropName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[dropId]) ? COMMODITIES[dropId].name : dropId;

                if (typeof unlockLoreEntry === 'function') unlockLoreEntry("XENO_PRECURSORS");
                if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
                _advanceActiveSurveyMissionIfAny();

                if (typeof logMessage === 'function') {
                    logMessage(`<span style='color:#40E0D0; font-weight:bold;'>[ USS CLASSIFIED ]</span> Luminous Precursor harmonic pocket! Shields maxed, heat flushed (+${xp} XP)${added > 0 ? `, materialized <b>1x ${_sigEscapeHtml(dropName)}</b>` : ''}!`);
                }
                if (typeof showToast === 'function') showToast("PRECURSOR RESONANCE (+100 XP)", "success");
                const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
                if (typeof renderUIStats === 'function') renderUIStats();
                if (!leveledUp && typeof render === 'function') render();
                if (typeof autoSaveGame === 'function') autoSaveGame();
            }
        }
    ];

    function resolveUSSEncounter() {
        if (typeof soundManager !== 'undefined') soundManager.playScan();
        if (typeof triggerHaptic === 'function') triggerHaptic(50);

        const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : '.';
        const ch = typeof getTileChar === 'function' ? getTileChar(tile) : tile;
        if (ch !== '.') {
            if (typeof logMessage === 'function') {
                logMessage("<span style='color:var(--item-desc-color)'>[ USS CLASSIFIED ] The signal degraded into background noise upon nearing the gravity well.</span>");
            }
            return;
        }

        _recordSignalStat('USS');

        const totalWeight = USS_OUTCOMES.reduce((sum, o) => sum + (o.weight || 1), 0);
        let roll = Math.random() * totalWeight;
        let chosen = USS_OUTCOMES[USS_OUTCOMES.length - 1];

        for (let i = 0; i < USS_OUTCOMES.length; i++) {
            roll -= (USS_OUTCOMES[i].weight || 1);
            if (roll <= 0) {
                chosen = USS_OUTCOMES[i];
                break;
            }
        }

        if (chosen && typeof chosen.run === 'function') {
            chosen.run();
        }
    }

    // ==========================================
    // --- GLOBAL & EXTENSIBLE EXPORTS ---
    // ==========================================

    window.triggerSignalIntercept = triggerSignalIntercept;
    window.resolveUSSEncounter = resolveUSSEncounter;

    window.SignalUtils = {
        triggerInterceptById: (id) => triggerSignalIntercept(id),
        registerIntercept: (def) => {
            if (!def || !def.id || !def.title || !Array.isArray(def.actions)) return false;
            const idx = SIGNAL_INTERCEPTS.findIndex(s => s.id === def.id);
            if (idx !== -1) SIGNAL_INTERCEPTS[idx] = def;
            else SIGNAL_INTERCEPTS.push(def);
            return true;
        },
        registerUSSOutcome: (def) => {
            if (!def || !def.id || typeof def.run !== 'function') return false;
            const normalized = { weight: 10, ...def };
            const idx = USS_OUTCOMES.findIndex(u => u.id === def.id);
            if (idx !== -1) USS_OUTCOMES[idx] = normalized;
            else USS_OUTCOMES.push(normalized);
            return true;
        },
        getCareerStats: () => ({ ..._getSignalsLedger() }),
        getCatalogStats: () => ({
            interceptCount: SIGNAL_INTERCEPTS.length,
            ussOutcomeCount: USS_OUTCOMES.length
        })
    };
})();

// --- END OF FILE signals.js ---
