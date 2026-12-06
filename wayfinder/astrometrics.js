// --- START OF FILE astrometrics.js ---

// ==========================================
// --- DEEP SPACE ASTROMETRICS ENGINE (V3) ---
// ==========================================

(function initAstrometricsModule() {
    let _modalResolved = false;

    const PHENOMENA_CATALOG = [
        {
            id: 'PULSAR',
            title: "MILLISECOND PULSAR",
            icon: "💫",
            color: "#00E0E0",
            band: "Radio / X-Ray Pulse",
            threat: "MODERATE (RADIATION)",
            dataItem: "DATA_PULSAR",
            loreKey: "PHENOMENON_BINARY_MERGERS",
            desc: "A rapidly rotating neutron star emitting beams of intense electromagnetic radiation.",
            science: "Because of the conservation of angular momentum, it is spinning at hundreds of revolutions per second.",
            flavor: "You calibrate your ship's optical array to filter the blinding radiation.",
            actionLabel: "RECORD TIMING DATA (Risk Shields)",
            passiveXP: 75
        },
        {
            id: 'MAGNETAR',
            title: "MAGNETAR FIELD",
            icon: "🧲",
            color: "#FF00FF",
            band: "Soft Gamma Repeater",
            threat: "HIGH (MAGNETIC SHEAR)",
            dataItem: "DATA_MAGNETAR",
            loreKey: "PHENOMENON_BINARY_MERGERS",
            desc: "A rare neutron star with an overwhelmingly powerful magnetic field.",
            science: "Crustal stresses cause 'starquakes', releasing massive bursts of soft gamma repeaters.",
            flavor: "The magnetic shear is already causing your ship's hull to groan.",
            actionLabel: "CAPTURE HARMONICS (Risk Hull)",
            passiveXP: 85
        },
        {
            id: 'SINGULARITY',
            title: "MICRO-SINGULARITY",
            icon: "⚫",
            color: "#9933FF",
            band: "Gravitational Horizon",
            threat: "SEVERE (REQUIRES 50 FUEL OR NAV-CORE)",
            dataItem: "DATA_SINGULARITY",
            loreKey: "PHENOMENON_BLACK_HOLE",
            desc: "A localized, rogue black hole actively feeding on the interstellar medium.",
            science: "By skimming the ergosphere, you can theoretically extract rotational energy via the Penrose process.",
            flavor: "You route all auxiliary power to your thrusters.",
            actionLabel: "SKIM ERGOSPHERE (50 Fuel / Free w/ Nav-Core)",
            passiveXP: 95
        },
        {
            id: 'QUASAR',
            title: "QUASAR JET",
            icon: "🎇",
            color: "var(--warning)",
            band: "Relativistic Plasma Beam",
            threat: "EXTREME (ALIGNMENT RISK)",
            dataItem: "DATA_QUASAR",
            loreKey: "PHENOMENON_BLACK_HOLE",
            desc: "An active galactic nucleus powered by a supermassive black hole, firing a relativistic jet of plasma directly across your flight path.",
            science: "The jet is traveling at 99.9% the speed of light. Minor misalignment will severely scorch your vessel.",
            flavor: "Your proximity alarms are screaming. The sheer radiation output is scrambling your HUD.",
            actionLabel: "MEASURE RELATIVISTIC JET (High Risk / Huge Payout)",
            passiveXP: 100
        },
        {
            id: 'SUPERNOVA',
            title: "SUPERNOVA REMNANT",
            icon: "💥",
            color: "var(--danger)",
            band: "Ionized Shockwave Front",
            threat: "HIGH (THERMAL LOAD)",
            dataItem: "DATA_SUPERNOVA",
            loreKey: "PHENOMENON_BINARY_MERGERS",
            desc: "The expanding shockwave of a detonated star, creating a vast, superheated cloud of ionized gas.",
            science: "The immense heat of the blast wave is actively forging heavy, rare-earth isotopes.",
            flavor: "You can plunge into the shockwave to physically scoop the heavy isotopes, but the thermal load will be immense.",
            actionLabel: "SCOOP ISOTOPES (Risk Hull + Rare Metals)",
            passiveXP: 85
        },
        {
            id: 'WHITE_DWARF',
            title: "BINARY MERGER",
            icon: "✨",
            color: "var(--gold-text)",
            band: "Gravitational Wave Ripple",
            threat: "LOW (SAFE)",
            dataItem: null,
            loreKey: "PHENOMENON_BINARY_MERGERS",
            desc: "Two white dwarfs locked in a decaying orbit, spiraling toward a catastrophic merger.",
            science: "The orbital decay is emitting massive gravitational waves that are distorting spacetime around your ship.",
            flavor: "Your navigation computer struggles to compensate for the shifting geometry of space.",
            actionLabel: "RECORD GRAVITY WAVES (Safe +250 XP)",
            passiveXP: 100
        },
        {
            id: 'BROWN_DWARF',
            title: "ROGUE BROWN DWARF",
            icon: "🟤",
            color: "#CC7744",
            band: "Infrared / Methane Band",
            threat: "LOW (TURBULENCE)",
            dataItem: "HYDROGEN_3",
            loreKey: "XENO_ANOMALIES",
            desc: "A failed sub-stellar giant drifting untethered between star systems, glowing dimly in deep infrared.",
            science: "Too cool for sustained hydrogen fusion, its upper cloud decks still harbor vast reserves of heavy deuterium and tritium.",
            flavor: "Your fuel intake scoops hum eagerly as you match its sluggish orbital velocity.",
            actionLabel: "SKIM DEUTERIUM DECK (+60 Fuel & H-3)",
            passiveXP: 70
        },
        {
            id: 'GAMMA_RAY_BURST',
            title: "GAMMA-RAY AFTERGLOW",
            icon: "☢️",
            color: "#00FF88",
            band: "Hard Gamma / Synchrotron",
            threat: "EXTREME (RADIATION)",
            dataItem: "DATA_SUPERNOVA",
            loreKey: "PHENOMENON_RADIATION_BELTS",
            desc: "The fading relativistic afterglow of a distant hypernova collapse sweeping across this sector.",
            science: "Synchronized gamma-ray spectrometry reveals the exact collapse geometry of hyper-massive progenitor stars.",
            flavor: "Your dosimetry panel lights up bright amber—unshielded hulls will take heavy ionizing damage.",
            actionLabel: "LOG GAMMA SPECTRUM (High Rad Risk)",
            passiveXP: 95
        },
        {
            id: 'GRAVITATIONAL_LENS',
            title: "EINSTEIN RING LENS",
            icon: "⭕",
            color: "#66CCFF",
            band: "Optical / Dark-Matter Arc",
            threat: "LOW (SAFE)",
            dataItem: "PLANETARY_DATA",
            loreKey: "XENO_ANOMALIES",
            desc: "A colossal halo of invisible dark matter bending the light of a background galaxy into a luminous blue ring.",
            science: "Gravitational lensing acts as a natural cosmic telescope, magnifying structures millions of light-years away.",
            flavor: "Even the bridge crew falls silent watching the impossible blue halo rotate across the viewport.",
            actionLabel: "CAPTURE LENS TELEMETRY (Safe +XP & Data)",
            passiveXP: 90
        }
    ];

    // ==========================================
    // --- INTERNAL HELPERS ---
    // ==========================================

    function _astroEscapeHtml(value) {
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

    function _astroFormat(num) {
        if (typeof formatNumber === 'function') return formatNumber(num);
        return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    function _astroHasPerk(perkId) {
        if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
        if (typeof playerPerks === 'undefined' || !playerPerks) return false;
        if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
        if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
        return false;
    }

    function _astroSafeAddCargo(itemId, qty) {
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

    function _getAstrometricsLedger() {
        if (typeof worldStateDeltas === 'undefined' || !worldStateDeltas) {
            return { catalogedIds: [], observations: 0, fellowshipAwarded: false, isUnique: true };
        }
        if (!worldStateDeltas['ASTROMETRICS_LEDGER']) {
            worldStateDeltas['ASTROMETRICS_LEDGER'] = {
                catalogedIds: [],
                observations: 0,
                fellowshipAwarded: false,
                isUnique: true
            };
        }
        const ledger = worldStateDeltas['ASTROMETRICS_LEDGER'];
        if (!Array.isArray(ledger.catalogedIds)) ledger.catalogedIds = [];
        ledger.isUnique = true;
        return ledger;
    }

    function _recordCatalogObservation(phenomId) {
        const ledger = _getAstrometricsLedger();
        ledger.observations = (ledger.observations || 0) + 1;

        if (phenomId && !ledger.catalogedIds.includes(phenomId)) {
            ledger.catalogedIds.push(phenomId);
        }

        const coreIds = PHENOMENA_CATALOG.map(p => p.id);
        const allCataloged = coreIds.length > 0 && coreIds.every(id => ledger.catalogedIds.includes(id));

        if (allCataloged && !ledger.fellowshipAwarded) {
            ledger.fellowshipAwarded = true;
            if (typeof playerCredits !== 'undefined') playerCredits += 2000;
            if (typeof playerXP !== 'undefined') playerXP += 400;
            if (typeof addMilestone === 'function') {
                addMilestone("Cataloged all deep-space astrometric phenomena for the University of Cygnus Prime.");
            }
            if (typeof logMessage === 'function') {
                logMessage(`<span style="color:var(--gold-text); font-weight:bold;">★ CYGNUS ASTROMETRICS FELLOWSHIP ★</span> All ${coreIds.length} cosmic phenomena cataloged! University of Cygnus wired <b>+2,000c</b> &amp; <b>+400 XP</b>!`);
            }
            if (typeof showToast === 'function') showToast("ASTROMETRICS FELLOWSHIP (+2,000c)", "success");
            return true;
        }
        return false;
    }

    function _getShipAstrometricReadiness() {
        const utilId = (typeof playerShip !== 'undefined' && playerShip.components) ? playerShip.components.utility : null;
        const scannerId = (typeof playerShip !== 'undefined' && playerShip.components) ? playerShip.components.scanner : null;
        const utilComp = (typeof COMPONENTS_DATABASE !== 'undefined' && utilId) ? COMPONENTS_DATABASE[utilId] : null;

        return {
            hasRadShield: _astroHasPerk('HEALTH_PHYSICIST') || Boolean(utilComp && utilComp.stats && utilComp.stats.radImmunity),
            hasThermalShield: _astroHasPerk('QUANTUM_NAVIGATOR') || utilId === 'UTIL_THERMAL_BAFFLES',
            hasGravNav: _astroHasPerk('VOID_DIVER') || (typeof playerCargo !== 'undefined' && (playerCargo['PRECURSOR_NAV_CORE'] || 0) > 0),
            hasHighOptics: _astroHasPerk('ASTROMETRIC_SAVANT') || _astroHasPerk('LONG_RANGE_SENSORS') ||
                scannerId === 'SCANNER_NEXSTAR_4SE' || scannerId === 'SCANNER_CYGNUS_SPECTROMETER',
            hasShieldHarmonics: _astroHasPerk('SHIELD_HARMONICS'),
            hasScavenger: _astroHasPerk('SCAVENGER_PROTOCOL') || (typeof hasCrewPerk === 'function' && hasCrewPerk('SCAVENGER_PROTOCOL'))
        };
    }

    function _pickDeterministicPhenomenon(forcedId = null) {
        if (forcedId) {
            const matched = PHENOMENA_CATALOG.find(p => p.id === forcedId);
            if (matched) return matched;
        }
        const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
        if (tile && tile.phenomenonId) {
            const saved = PHENOMENA_CATALOG.find(p => p.id === tile.phenomenonId);
            if (saved) return saved;
        }

        const px = typeof playerX !== 'undefined' ? playerX : 0;
        const py = typeof playerY !== 'undefined' ? playerY : 0;
        const seed = Math.abs((px * 73856093) ^ (py * 19349663) ^ (typeof WORLD_SEED !== 'undefined' ? WORLD_SEED : 1337));
        const chosen = PHENOMENA_CATALOG[seed % PHENOMENA_CATALOG.length] || PHENOMENA_CATALOG[0];

        const anomChar = typeof ANOMALY_CHAR_VAL !== 'undefined' ? ANOMALY_CHAR_VAL : '?';
        if (tile && typeof tile === 'object') {
            tile.phenomenonId = chosen.id;
            if (typeof getTileChar === 'function' && getTileChar(tile) === anomChar && typeof updateWorldState === 'function') {
                updateWorldState(px, py, { phenomenonId: chosen.id });
            }
        }
        return chosen;
    }

    function _markAnomalyStudiedAndSurvey(encounter = null) {
        const curTile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
        const anomChar = typeof ANOMALY_CHAR_VAL !== 'undefined' ? ANOMALY_CHAR_VAL : '?';
        if (curTile && typeof getTileChar === 'function' && getTileChar(curTile) === anomChar) {
            if (typeof updateWorldState === 'function') {
                updateWorldState(playerX, playerY, {
                    studied: true,
                    lastInteraction: typeof currentGameDate !== 'undefined' ? currentGameDate : 0
                });
            }
        }

        if (typeof unlockLoreEntry === 'function') {
            unlockLoreEntry("XENO_ANOMALIES");
            if (encounter && encounter.loreKey) unlockLoreEntry(encounter.loreKey);
        }

        if (encounter && encounter.id) {
            _recordCatalogObservation(encounter.id);
        }

        if (typeof playerActiveMission !== 'undefined' && playerActiveMission && playerActiveMission.type === "SURVEY" && !playerActiveMission.isComplete) {
            const progress = playerActiveMission.progress && (playerActiveMission.progress.survey_0 || playerActiveMission.progress.scan_object_0);
            if (progress && !progress.complete) {
                progress.scanned = true;
                progress.complete = true;
                if (typeof checkMissionObjectiveCompletion === 'function') checkMissionObjectiveCompletion();
                if (typeof renderMissionTracker === 'function') renderMissionTracker();
            }
        }
    }

    // ==========================================
    // --- ASTROMETRICS UI ---
    // ==========================================

    function handleAnomaly(forcedId = null) {
        if (typeof openGenericModal !== 'function') return;

        // Guard against re-farming an already studied anomaly tile
        if (!forcedId && typeof chunkManager !== 'undefined') {
            const curTile = chunkManager.getTile(playerX, playerY);
            if (curTile && curTile.studied) {
                if (typeof logMessage === 'function') {
                    logMessage("Scanners show this phenomenon has already dissipated.");
                }
                return;
            }
        }

        _modalResolved = false;
        openGenericModal("DEEP SPACE ASTROMETRICS");

        const listEl = document.getElementById('genericModalList');
        const detailEl = document.getElementById('genericDetailContent');
        const actionsEl = document.getElementById('genericModalActions');
        if (!listEl || !detailEl || !actionsEl) return;

        const encounter = _pickDeterministicPhenomenon(forcedId);
        const ready = _getShipAstrometricReadiness();
        const ledger = _getAstrometricsLedger();
        const spaceLeft = (typeof PLAYER_CARGO_CAPACITY !== 'undefined' ? PLAYER_CARGO_CAPACITY : 50) - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);

        const dataDef = (encounter.dataItem && typeof COMMODITIES !== 'undefined') ? COMMODITIES[encounter.dataItem] : null;
        const dataGrantText = dataDef ? `${_astroEscapeHtml(dataDef.name)} (~${_astroFormat(dataDef.basePrice)}c base)` : "Pure Telemetry (+XP)";
        const isAlreadyCataloged = ledger.catalogedIds.includes(encounter.id);

        // Build left-pane telemetry, ship readiness & catalog progress briefing
        listEl.innerHTML = `
            <div style="padding:16px;">
                <div style="font-size:10px; color:${encounter.color}; letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid #333; padding-bottom:6px; display:flex; justify-content:space-between;">
                    <span>SPECTROSCOPY BRIEFING</span>
                    <span style="color:${ledger.fellowshipAwarded ? 'var(--gold-text)' : 'var(--accent-color)'};">${ledger.catalogedIds.length}/${PHENOMENA_CATALOG.length}</span>
                </div>
                <div class="trade-math-area" style="text-align:left; font-size:12px; margin-bottom:14px;">
                    <div class="trade-stat-row"><span>Band:</span> <span style="color:${encounter.color}; font-weight:bold;">${_astroEscapeHtml(encounter.band)}</span></div>
                    <div class="trade-stat-row"><span>Threat Rating:</span> <span style="color:${encounter.threat.includes('LOW') ? 'var(--success)' : 'var(--danger)'}; font-weight:bold;">${_astroEscapeHtml(encounter.threat)}</span></div>
                    <div class="trade-stat-row"><span>Est. Yield:</span> <span style="color:var(--gold-text);">${dataGrantText}</span></div>
                    <div class="trade-stat-row"><span>Catalog Status:</span> <span style="color:${isAlreadyCataloged ? 'var(--item-desc-color)' : 'var(--success)'}; font-weight:bold;">${isAlreadyCataloged ? 'RECORDED' : '★ NEW CLASS'}</span></div>
                    <div class="trade-stat-row"><span>Hold Free:</span> <span style="color:${spaceLeft > 0 ? 'var(--success)' : 'var(--danger)'}; font-weight:bold;">${spaceLeft}t</span></div>
                </div>

                <div style="font-size:10px; color:var(--accent-color); letter-spacing:1.5px; margin-bottom:8px; font-weight:bold;">COUNTERMEASURE READINESS</div>
                <div class="trade-math-area" style="text-align:left; font-size:11px;">
                    <div class="trade-stat-row"><span>Dosimetry / Rad-Shield:</span> <span style="color:${ready.hasRadShield ? 'var(--success)' : '#777'}; font-weight:bold;">${ready.hasRadShield ? 'ONLINE' : 'NONE'}</span></div>
                    <div class="trade-stat-row"><span>Thermal Mitigation:</span> <span style="color:${ready.hasThermalShield ? 'var(--success)' : '#777'}; font-weight:bold;">${ready.hasThermalShield ? 'ONLINE' : 'NONE'}</span></div>
                    <div class="trade-stat-row"><span>Grav-Slingshot Nav:</span> <span style="color:${ready.hasGravNav ? 'var(--success)' : '#777'}; font-weight:bold;">${ready.hasGravNav ? 'ONLINE' : 'NONE'}</span></div>
                    <div class="trade-stat-row"><span>High-Gain Optics:</span> <span style="color:${ready.hasHighOptics ? 'var(--success)' : '#777'}; font-weight:bold;">${ready.hasHighOptics ? 'ONLINE' : 'STANDARD'}</span></div>
                </div>

                <p style="font-size:11px; color:var(--item-desc-color); margin-top:12px; line-height:1.5; font-style:italic;">
                    University of Cygnus Prime pays 160%–200% of galactic base value for intact astrometric telemetry drives.
                </p>
            </div>
        `;

        detailEl.innerHTML = `
            <div style="text-align:center; padding: 26px 20px;">
                <div style="font-size:58px; margin-bottom:14px; filter: drop-shadow(0 0 20px ${encounter.color});">${encounter.icon}</div>
                <h3 style="color:${encounter.color}; margin:0 0 14px 0; letter-spacing: 2px;">${_astroEscapeHtml(encounter.title)}</h3>
                <div style="text-align:left; background:rgba(0,0,0,0.4); padding:15px; border-left:3px solid ${encounter.color}; margin-bottom:14px; border-radius:0 4px 4px 0;">
                    <p style="color:var(--text-color); font-size:13px; line-height:1.6; margin-top:0;">${_astroEscapeHtml(encounter.desc)}</p>
                    <p style="color:var(--item-desc-color); font-size:12px; line-height:1.5; margin-bottom:0; font-style:italic;"><strong>Astrometrics:</strong> ${_astroEscapeHtml(encounter.science)}</p>
                </div>
                <p style="color:var(--accent-color); font-size:13px; line-height:1.5; padding: 0 10px;">${_astroEscapeHtml(encounter.flavor)}</p>
            </div>
        `;

        const isSafeMain = encounter.id === 'WHITE_DWARF' || encounter.id === 'GRAVITATIONAL_LENS';
        const passiveBtnHtml = !isSafeMain
            ? `<button class="action-button" style="border-color:var(--accent-color); color:var(--accent-color);" onclick="AstrometricsUtils.resolvePassiveScan('${encounter.id}')">PASSIVE LONG-RANGE SCAN (Safe, +${encounter.passiveXP || 80} XP)</button>`
            : '';

        let primaryLabel = encounter.actionLabel;
        let primaryColor = encounter.color;
        if (encounter.id === 'SINGULARITY' && !ready.hasGravNav && typeof playerFuel !== 'undefined' && playerFuel < 50) {
            primaryLabel = "SKIM ERGOSPHERE (⚠️ LOW FUEL: WILL FAIL — 50 DMG!)";
            primaryColor = "var(--danger)";
        }

        actionsEl.innerHTML = `
            <button class="action-button" style="border-color:${primaryColor}; color:${primaryColor}; box-shadow: 0 0 10px rgba(0,224,224,0.18);" onclick="resolvePhenomenon('${encounter.id}')">${_astroEscapeHtml(primaryLabel)}</button>
            ${passiveBtnHtml}
            <button class="action-button" style="border-color:#888; color:#888;" onclick="evadeAnomaly()">ABORT AND RETREAT</button>
        `;
    }

    function resolvePassiveScan(type) {
        if (_modalResolved) return;
        _modalResolved = true;

        const encounter = PHENOMENA_CATALOG.find(p => p.id === type) || PHENOMENA_CATALOG[0];
        const ready = _getShipAstrometricReadiness();
        const xpGain = Math.floor((encounter.passiveXP || 80) * (ready.hasHighOptics ? 1.5 : 1.0));

        if (typeof playerXP !== 'undefined') playerXP += xpGain;
        if (typeof advanceGameTime === 'function') advanceGameTime(0.10);
        _markAnomalyStudiedAndSurvey(encounter);

        if (typeof soundManager !== 'undefined') soundManager.playScan();
        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:var(--accent-color)">[ ASTROMETRICS ]</span> Completed safe stand-off spectroscopy of ${_astroEscapeHtml(encounter.title)} (+${xpGain} XP).`);
        }

        const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
        if (!leveledUp) {
            const detailEl = document.getElementById('genericDetailContent');
            const actionsEl = document.getElementById('genericModalActions');
            if (detailEl) {
                detailEl.innerHTML = `
                    <div style="text-align:center; padding:36px 20px;">
                        <h3 style="color:var(--accent-color); margin-bottom:16px;">PASSIVE SCAN COMPLETE</h3>
                        <p style="font-size:13px; line-height:1.6; background:rgba(0,0,0,0.35); padding:15px; border-radius:4px;">
                            Kept safe stand-off distance from ${_astroEscapeHtml(encounter.title)}. Logged baseline spectral curves for <span style="color:var(--success); font-weight:bold;">+${xpGain} XP</span> with zero hull stress.
                        </p>
                    </div>
                `;
            }
            if (actionsEl) {
                actionsEl.innerHTML = `<button class="action-button full-width-btn" onclick="closeGenericModal(); changeGameState(GAME_STATES.GALACTIC_MAP); render();">RESUME COURSE</button>`;
            }
        }

        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    function resolvePhenomenon(type) {
        if (_modalResolved) return;
        _modalResolved = true;

        const encounter = PHENOMENA_CATALOG.find(p => p.id === type) || null;
        const detailEl = document.getElementById('genericDetailContent');
        const actionsEl = document.getElementById('genericModalActions');
        let resultHtml = "";
        let observationSucceeded = true;

        const ready = _getShipAstrometricReadiness();
        const lootMult = ready.hasScavenger ? 2 : 1;

        if (typeof advanceGameTime === 'function') advanceGameTime(0.15);

        if (type === 'PULSAR') {
            if (Math.random() < 0.6) {
                if (ready.hasRadShield) {
                    resultHtml += `<span style="color:var(--success)">RADIATION DEFLECTED!</span> Dosimetry shielding neutralized the pulsar burst (0 damage).<br><br>`;
                } else {
                    playerShields -= 25;
                    if (playerShields < 0) {
                        const spill = Math.abs(playerShields);
                        playerShields = 0;
                        if (typeof GameBus !== 'undefined') GameBus.emit('HULL_DAMAGED', { amount: spill, reason: "Radiation Burst" });
                        if (playerHull <= 0) { closeGenericModal(); return; }
                    } else {
                        if (typeof soundManager !== 'undefined') soundManager.playShieldHit();
                        if (typeof triggerDamageEffect === 'function') triggerDamageEffect();
                        if (typeof triggerHaptic === 'function') triggerHaptic(80);
                    }
                    resultHtml += `<span style="color:var(--danger)">RADIATION SURGE!</span> Stripped <span style="color:var(--danger)">25 Shields</span>.<br><br>`;
                }
            }
            playerXP += 100;
            const added = _astroSafeAddCargo('DATA_PULSAR', 1);
            resultHtml += added > 0
                ? `<span style="color:var(--success)">DATA ACQUIRED.</span> Gained <span style="color:var(--gold-text)">1x Pulsar Timing Data</span> and <span style="color:var(--success)">+100 XP</span>!`
                : `<span style="color:var(--warning)">DATA ACQUIRED.</span> Cargo hold full! Data discarded. Gained <span style="color:var(--success)">+100 XP</span>!`;
        }
        else if (type === 'MAGNETAR') {
            let dmg = 15 + Math.floor(Math.random() * 20);
            if (ready.hasShieldHarmonics && playerShields > 0) {
                const absorbed = Math.min(playerShields, Math.floor(dmg * 0.5));
                playerShields -= absorbed;
                dmg -= absorbed;
            }
            if (dmg > 0) {
                if (typeof GameBus !== 'undefined') GameBus.emit('HULL_DAMAGED', { amount: dmg, reason: "Magnetic Shear" });
                if (playerHull <= 0) { closeGenericModal(); return; }
            }
            resultHtml += `<span style="color:var(--danger)">STARQUAKE!</span> Hull takes <span style="color:var(--danger)">${dmg} damage</span>${ready.hasShieldHarmonics ? ' (Shield Harmonics absorbed part of the shear)' : ''}.<br><br>`;
            playerXP += 150;

            const added = _astroSafeAddCargo('DATA_MAGNETAR', 1);
            resultHtml += added > 0
                ? `<span style="color:var(--success)">HARMONICS RECORDED.</span> Gained <span style="color:var(--gold-text)">1x Magnetar Harmonics</span> and <span style="color:var(--success)">+150 XP</span>!`
                : `<span style="color:var(--warning)">HARMONICS RECORDED.</span> Cargo hold full! Data discarded. Gained <span style="color:var(--success)">+150 XP</span>!`;
        }
        else if (type === 'SINGULARITY') {
            if (!ready.hasGravNav && playerFuel < 50) {
                observationSucceeded = false;
                if (typeof GameBus !== 'undefined') GameBus.emit('HULL_DAMAGED', { amount: 50, reason: "Gravitational Shear" });
                if (playerHull <= 0) { closeGenericModal(); return; }
                resultHtml += `<span style="color:var(--danger)">INSUFFICIENT THRUST!</span> Failed to skim the ergosphere and took <span style="color:var(--danger)">50 damage</span>. (Requires 50 Fuel, Void Diver, or Precursor Nav-Core).`;
            } else {
                if (!ready.hasGravNav) playerFuel = Math.max(0, Math.round((playerFuel - 50) * 10) / 10);
                playerXP += 300;
                const added = _astroSafeAddCargo('DATA_SINGULARITY', 1);
                const navNote = ready.hasGravNav ? ` <span style="color:var(--accent-color)">(0 Fuel burned via Grav-Slingshot!)</span>` : '';
                resultHtml += added > 0
                    ? `<span style="color:var(--success)">TELEMETRY SECURED.</span>${navNote} Gained <span style="color:#FF33FF">1x Singularity Telemetry</span> and <span style="color:var(--success)">+300 XP</span>!`
                    : `<span style="color:var(--warning)">TELEMETRY SECURED.</span>${navNote} Cargo hold full! Data discarded. Gained <span style="color:var(--success)">+300 XP</span>!`;
            }
        }
        else if (type === 'QUASAR') {
            const successChance = ready.hasHighOptics ? 0.75 : 0.50;
            if (Math.random() >= successChance) {
                observationSucceeded = false;
                const quasarDmg = ready.hasRadShield ? 20 : 40;
                if (typeof GameBus !== 'undefined') GameBus.emit('HULL_DAMAGED', { amount: quasarDmg, reason: "Relativistic Jet" });
                if (playerHull <= 0) { closeGenericModal(); return; }
                resultHtml += `<span style="color:var(--danger)">MISALIGNMENT!</span> The relativistic jet scorches your hull for <span style="color:var(--danger)">${quasarDmg} damage</span>${ready.hasRadShield ? ' (halved by Dosimetry shielding)' : ''}. No clean spectrography captured.`;
            } else {
                playerXP += 400;
                const added = _astroSafeAddCargo('DATA_QUASAR', 1);
                resultHtml += added > 0
                    ? `<span style="color:var(--success)">PERFECT ALIGNMENT.</span> Gained <span style="color:var(--gold-text)">1x Quasar Spectrography</span> and <span style="color:var(--success)">+400 XP</span>!`
                    : `<span style="color:var(--warning)">PERFECT ALIGNMENT.</span> Cargo hold full! Data discarded. Gained <span style="color:var(--success)">+400 XP</span>!`;
            }
        }
        else if (type === 'SUPERNOVA') {
            const thermalDmg = ready.hasThermalShield ? 10 : 20;
            if (typeof GameBus !== 'undefined') GameBus.emit('HULL_DAMAGED', { amount: thermalDmg, reason: "Thermal Overload" });
            if (playerHull <= 0) { closeGenericModal(); return; }

            playerXP += 200;
            resultHtml += `<span style="color:var(--warning)">THERMAL OVERLOAD.</span> You scoop the plasma and take <span style="color:var(--danger)">${thermalDmg} damage</span>${ready.hasThermalShield ? ' (mitigated by Thermal Baffles)' : ''}.<br>`;

            const addedSupernova = _astroSafeAddCargo('DATA_SUPERNOVA', 1);
            const wantMetals = 3 * lootMult;
            const addedMetals = _astroSafeAddCargo('RARE_METALS', wantMetals);

            if (addedSupernova > 0 && addedMetals > 0) {
                resultHtml += `Gained <span style="color:var(--gold-text)">1x Supernova Data</span> and <span style="color:var(--accent-color)">${addedMetals}x Rare Metals</span>${addedMetals < wantMetals ? ' (hold full, left remainder)' : ''}!`;
            } else if (addedSupernova > 0) {
                resultHtml += `Gained <span style="color:var(--gold-text)">1x Supernova Data</span> (hold full for Rare Metals).`;
            } else if (addedMetals > 0) {
                resultHtml += `Gained <span style="color:var(--accent-color)">${addedMetals}x Rare Metals</span>!`;
            } else {
                resultHtml += `Cargo hold full! Salvage discarded.`;
            }
        }
        else if (type === 'WHITE_DWARF') {
            playerXP += 250;
            resultHtml += `<span style="color:var(--success)">GRAVITATIONAL WAVES RECORDED.</span> A completely safe, awe-inspiring observation. Gained <span style="color:var(--success)">+250 XP</span>.`;
        }
        else if (type === 'BROWN_DWARF') {
            let fuelGain = 60;
            if (typeof hasCrewPerk === 'function' && hasCrewPerk('SCOOP_BONUS')) fuelGain = Math.floor(fuelGain * 1.20);
            if (_astroHasPerk('QUANTUM_NAVIGATOR')) {
                fuelGain = Math.floor(fuelGain * 1.25);
                if (typeof stealthHeat !== 'undefined' && stealthHeat > 0) stealthHeat = Math.max(0, stealthHeat - 2);
            }
            if (typeof playerFuel !== 'undefined' && typeof MAX_FUEL !== 'undefined') {
                playerFuel = Math.min(MAX_FUEL, Math.round((playerFuel + fuelGain) * 10) / 10);
            }
            playerXP += 140;
            const addedH3 = _astroSafeAddCargo('HYDROGEN_3', 2 * lootMult);
            resultHtml += `<span style="color:var(--success)">ATMOSPHERIC SKIM COMPLETE.</span> Condensed <span style="color:var(--accent-color)">+${fuelGain} Fuel</span>${addedH3 > 0 ? `, <span style="color:var(--gold-text)">${addedH3}x Hydrogen-3</span>,` : ''} and <span style="color:var(--success)">+140 XP</span>!`;
        }
        else if (type === 'GAMMA_RAY_BURST') {
            if (!ready.hasRadShield) {
                const radDmg = 30;
                if (typeof GameBus !== 'undefined') GameBus.emit('HULL_DAMAGED', { amount: radDmg, reason: "Gamma-Ray Afterglow" });
                if (playerHull <= 0) { closeGenericModal(); return; }
                resultHtml += `<span style="color:var(--danger)">HARD GAMMA FLUX!</span> Hull took <span style="color:var(--danger)">${radDmg} damage</span>.<br><br>`;
            } else {
                resultHtml += `<span style="color:var(--success)">DOSIMETRY LOCK!</span> Zero ionizing damage sustained.<br><br>`;
            }
            playerXP += 350;
            const dropId = Math.random() < 0.45 ? 'DATA_QUASAR' : 'DATA_SUPERNOVA';
            const added = _astroSafeAddCargo(dropId, 1);
            const dropName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[dropId]) ? COMMODITIES[dropId].name : dropId;
            resultHtml += added > 0
                ? `<span style="color:var(--success)">SYNCHROTRON SPECTRUM LOGGED.</span> Gained <span style="color:var(--gold-text)">1x ${_astroEscapeHtml(dropName)}</span> and <span style="color:var(--success)">+350 XP</span>!`
                : `<span style="color:var(--warning)">SYNCHROTRON SPECTRUM LOGGED.</span> Cargo hold full! Gained <span style="color:var(--success)">+350 XP</span>!`;
        }
        else if (type === 'GRAVITATIONAL_LENS') {
            playerXP += 220;
            if (typeof MAX_SHIELDS !== 'undefined') playerShields = Math.max(playerShields, MAX_SHIELDS);
            const dropId = ready.hasHighOptics ? 'DATA_PULSAR' : 'PLANETARY_DATA';
            const added = _astroSafeAddCargo(dropId, 1);
            const dropName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[dropId]) ? COMMODITIES[dropId].name : dropId;
            resultHtml += `<span style="color:var(--success)">EINSTEIN RING IMAGED.</span> Deflector optics harmonized to 100% Shields! Gained ${added > 0 ? `<span style="color:var(--gold-text)">1x ${_astroEscapeHtml(dropName)}</span> and ` : ''}<span style="color:var(--success)">+220 XP</span>!`;
        }
        else if (encounter) {
            // Support dynamically registered custom phenomena via AstrometricsUtils.registerPhenomenon()
            if (typeof encounter.onResolve === 'function') {
                const customRes = encounter.onResolve({ ready, lootMult, addCargo: _astroSafeAddCargo });
                if (customRes && typeof customRes === 'object') {
                    if (customRes.succeeded === false) observationSucceeded = false;
                    resultHtml += customRes.html || "Observation recorded.";
                } else if (typeof customRes === 'string') {
                    resultHtml += customRes;
                }
            } else {
                const xp = encounter.xp || 150;
                if (typeof playerXP !== 'undefined') playerXP += xp;
                let itemMsg = "";
                if (encounter.dataItem && _astroSafeAddCargo(encounter.dataItem, 1) > 0) {
                    const def = typeof COMMODITIES !== 'undefined' ? COMMODITIES[encounter.dataItem] : null;
                    itemMsg = ` Gained <span style="color:var(--gold-text)">1x ${_astroEscapeHtml(def ? def.name : encounter.dataItem)}</span> and`;
                }
                resultHtml += `<span style="color:var(--success)">OBSERVATION LOGGED.</span>${itemMsg} <span style="color:var(--success)">+${xp} XP</span>!`;
            }
        }

        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();

        if (observationSucceeded) {
            _markAnomalyStudiedAndSurvey(encounter);
            if (typeof soundManager !== 'undefined') soundManager.playGain();
            if (typeof logMessage === 'function') {
                logMessage(`<span style="color:var(--accent-color)">[ ASTROMETRICS ]</span> ${resultHtml.replace(/<br\s*\/?>/gi, ' ')}`);
            }
        } else {
            if (typeof soundManager !== 'undefined') soundManager.playError();
            if (typeof showToast === 'function') showToast("OBSERVATION ABORTED", "error");
            if (typeof logMessage === 'function') {
                logMessage(`<span style="color:var(--danger)">[ ASTROMETRICS ABORTED ]</span> ${resultHtml.replace(/<br\s*\/?>/gi, ' ')}`);
            }
        }

        const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
        if (!leveledUp && detailEl && actionsEl) {
            detailEl.innerHTML = `<div style="text-align:center; padding: 36px 20px;"><h3 style="color:var(--text-color); margin-bottom:18px;">${observationSucceeded ? 'OBSERVATION COMPLETE' : 'OBSERVATION ABORTED'}</h3><p style="font-size:14px; line-height:1.6; background:rgba(0,0,0,0.35); padding:15px; border-radius:4px;">${resultHtml}</p></div>`;
            actionsEl.innerHTML = `<button class="action-button full-width-btn" onclick="closeGenericModal(); changeGameState(GAME_STATES.GALACTIC_MAP); render();">RESUME COURSE</button>`;
        }

        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    function evadeAnomaly() {
        _modalResolved = true;
        if (typeof logMessage === 'function') {
            logMessage("<span style='color:var(--warning)'>You alter your heading to avoid the stellar phenomenon.</span>");
        }
        if (typeof closeGenericModal === 'function') closeGenericModal();
        if (typeof changeGameState === 'function' && typeof GAME_STATES !== 'undefined') {
            changeGameState(GAME_STATES.GALACTIC_MAP);
        }
        if (typeof render === 'function') render();
    }

    // ==========================================
    // --- GLOBAL & EXTENSIBLE EXPORTS ---
    // ==========================================

    window.handleAnomaly = handleAnomaly;
    window.resolvePhenomenon = resolvePhenomenon;
    window.evadeAnomaly = evadeAnomaly;

    window.AstrometricsUtils = {
        getPhenomenaCatalog: () => PHENOMENA_CATALOG.slice(),
        triggerPhenomenonById: (id) => handleAnomaly(id),
        resolvePassiveScan,
        getSurveyProgress: () => {
            const ledger = _getAstrometricsLedger();
            return {
                catalogedIds: ledger.catalogedIds.slice(),
                catalogedCount: ledger.catalogedIds.length,
                totalClasses: PHENOMENA_CATALOG.length,
                observations: ledger.observations || 0,
                fellowshipAwarded: Boolean(ledger.fellowshipAwarded)
            };
        },
        registerPhenomenon: (def) => {
            if (!def || !def.id || !def.title) return false;
            const normalized = {
                icon: "✨",
                color: "var(--accent-color)",
                band: "Wideband",
                threat: "UNKNOWN",
                dataItem: null,
                passiveXP: 80,
                actionLabel: "OBSERVE PHENOMENON",
                ...def
            };
            const idx = PHENOMENA_CATALOG.findIndex(p => p.id === normalized.id);
            if (idx !== -1) PHENOMENA_CATALOG[idx] = normalized;
            else PHENOMENA_CATALOG.push(normalized);
            return true;
        }
    };
})();

// --- END OF FILE astrometrics.js ---
