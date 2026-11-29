// --- START OF FILE probes.js ---

// ==========================================
// --- AUTONOMOUS TELEMETRY PROBES (V2) ---
// ==========================================

window.activeProbes = window.activeProbes || [];

(function initProbesModule() {
    const MAX_ACTIVE_PROBES = 10;
    const BASE_STARDATES_PER_DRIVE = 10.0;
    const BASE_MAX_BUFFER = 6;

    // Environment profiles determine collection speed & data drops based on where the probe is anchored
    const PROBE_ENVIRONMENTS = {
        SINGULARITY: {
            id: "SINGULARITY",
            label: "Gravitational Horizon",
            rateMult: 1.6,
            dataPool: ['DATA_SINGULARITY', 'DATA_QUASAR'],
            color: "#9933FF",
            loreKey: "PHENOMENON_BLACK_HOLE",
            readouts: [
                "Ergosphere frame-dragging harmonics logged across 4096 spectral bins.",
                "Relativistic accretion-disk Doppler shift confirmed within 0.002% variance."
            ]
        },
        ANOMALY_ZONE: {
            id: "ANOMALY_ZONE",
            label: "Subspace Fracture Zone",
            rateMult: 1.45,
            dataPool: ['DATA_QUASAR', 'DATA_SINGULARITY', 'DATA_MAGNETAR'],
            color: "#FF33FF",
            loreKey: "XENO_ANOMALIES",
            readouts: [
                "Non-Euclidean metric drift recorded along local subspace fault lines.",
                "Transient Cherenkov bursts triangulated to an unmapped fracture throat."
            ]
        },
        STELLAR_CORONA: {
            id: "STELLAR_CORONA",
            label: "Stellar Corona Perimeter",
            rateMult: 1.3,
            dataPool: ['DATA_SUPERNOVA', 'DATA_PULSAR', 'DATA_MAGNETAR'],
            color: "#FFDD00",
            loreKey: "PHENOMENON_STAR",
            readouts: [
                "Coronal mass ejection particle spectra and solar-wind flux archived.",
                "Heavy-isotope nucleosynthesis lines resolved in upper chromosphere."
            ]
        },
        NEBULA_CLOUD: {
            id: "NEBULA_CLOUD",
            label: "Ionized Nebula Drift",
            rateMult: 1.2,
            dataPool: ['DATA_MAGNETAR', 'DATA_SUPERNOVA', 'DATA_PULSAR'],
            color: "#DD99FF",
            loreKey: "PHENOMENON_NEBULA",
            readouts: [
                "Magnetized plasma filaments mapped across H-alpha and O-III bands.",
                "Dense molecular cloud polarization vectors compiled for Cygnus Prime."
            ]
        },
        ASTEROID_BELT: {
            id: "ASTEROID_BELT",
            label: "Mineral Belt Survey",
            rateMult: 1.1,
            dataPool: ['PLANETARY_DATA', 'DATA_PULSAR'],
            color: "#FFAA66",
            loreKey: "PHENOMENON_ASTEROID",
            readouts: [
                "Gravimetric mass-distribution map of surrounding ferric planetesimals complete.",
                "Spectral reflectance signatures cataloged across 148 orbital bodies."
            ]
        },
        DEEP_SPACE: {
            id: "DEEP_SPACE",
            label: "Deep-Space Baseline",
            rateMult: 1.0,
            dataPool: ['DATA_PULSAR', 'DATA_MAGNETAR', 'DATA_SINGULARITY'],
            color: "#00FF88",
            loreKey: "TECH_AUTOMATED_DRONES",
            readouts: [
                "Millisecond pulsar timing array synchronized to galactic coordinate frame.",
                "Background cosmic microwave and radio-interferometry baseline recorded."
            ]
        }
    };

    // ==========================================
    // --- INTERNAL HELPERS ---
    // ==========================================

    function _probeEscapeHtml(value) {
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

    function _probeHasPerk(perkId) {
        if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
        if (typeof playerPerks === 'undefined' || !playerPerks) return false;
        if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
        if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
        return false;
    }

    function _getSensorUpgradeMultiplier() {
        let mult = 1.0;
        if (_probeHasPerk('LONG_RANGE_SENSORS')) mult += 0.25;
        if (_probeHasPerk('ASTROMETRIC_SAVANT')) mult += 0.25;
        if (typeof playerShip !== 'undefined' && playerShip.components) {
            const sc = playerShip.components.scanner;
            if (sc === 'SCANNER_NEXSTAR_4SE' || sc === 'SCANNER_CYGNUS_SPECTROMETER' || sc === 'SCANNER_CONCORD_MILITARY') {
                mult += 0.20;
            }
        }
        return mult;
    }

    function _getMaxProbeBuffer() {
        return (_probeHasPerk('LONG_RANGE_SENSORS') || _probeHasPerk('ASTROMETRIC_SAVANT'))
            ? (BASE_MAX_BUFFER + 2)
            : BASE_MAX_BUFFER;
    }

    // Inspect the target tile & immediate neighbors (radius 2) to classify the probe's environment
    function getEnvironmentProfile(x, y) {
        if (typeof chunkManager === 'undefined' || typeof getTileChar !== 'function') {
            return PROBE_ENVIRONMENTS.DEEP_SPACE;
        }

        let foundAnomaly = false;
        let foundStar = false;
        let foundNebula = false;
        let foundAsteroid = false;

        for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
                const tile = chunkManager.getTile(x + dx, y + dy);
                const ch = getTileChar(tile);

                if (ch === (typeof BLACK_HOLE_CHAR_VAL !== 'undefined' ? BLACK_HOLE_CHAR_VAL : 'B')) {
                    return PROBE_ENVIRONMENTS.SINGULARITY;
                }
                if (ch === (typeof ANOMALY_CHAR_VAL !== 'undefined' ? ANOMALY_CHAR_VAL : '?') ||
                    ch === (typeof WORMHOLE_CHAR_VAL !== 'undefined' ? WORMHOLE_CHAR_VAL : 'W') ||
                    ch === 'Ω' || ch === 'Ψ' || ch === 'E') {
                    foundAnomaly = true;
                } else if (ch === (typeof STAR_CHAR_VAL !== 'undefined' ? STAR_CHAR_VAL : '*')) {
                    foundStar = true;
                } else if (ch === (typeof NEBULA_CHAR_VAL !== 'undefined' ? NEBULA_CHAR_VAL : '~')) {
                    foundNebula = true;
                } else if (ch === (typeof ASTEROID_CHAR_VAL !== 'undefined' ? ASTEROID_CHAR_VAL : '%')) {
                    foundAsteroid = true;
                }
            }
        }

        if (foundAnomaly) return PROBE_ENVIRONMENTS.ANOMALY_ZONE;
        if (foundStar) return PROBE_ENVIRONMENTS.STELLAR_CORONA;
        if (foundNebula) return PROBE_ENVIRONMENTS.NEBULA_CLOUD;
        if (foundAsteroid) return PROBE_ENVIRONMENTS.ASTEROID_BELT;
        return PROBE_ENVIRONMENTS.DEEP_SPACE;
    }

    function _hydrateProbe(probe) {
        if (!probe) return null;
        if (!probe.envType || !PROBE_ENVIRONMENTS[probe.envType]) {
            const prof = getEnvironmentProfile(probe.x, probe.y);
            probe.envType = prof.id;
            probe.envLabel = prof.label;
            probe.rateMult = prof.rateMult;
        }
        if (typeof probe.deployedAt !== 'number' || isNaN(probe.deployedAt)) {
            probe.deployedAt = typeof currentGameDate !== 'undefined' ? currentGameDate : 2458.0;
        }
        return probe;
    }

    function getProbeTelemetry(probe) {
        const p = _hydrateProbe(probe);
        if (!p) return null;

        const nowDate = typeof currentGameDate !== 'undefined' ? currentGameDate : p.deployedAt;
        const elapsed = Math.max(0, nowDate - p.deployedAt);
        const env = PROBE_ENVIRONMENTS[p.envType] || PROBE_ENVIRONMENTS.DEEP_SPACE;
        const effectiveRate = (p.rateMult || env.rateMult || 1.0) * _getSensorUpgradeMultiplier();
        const sdPerDrive = Math.max(2.5, BASE_STARDATES_PER_DRIVE / effectiveRate);
        const maxBuffer = _getMaxProbeBuffer();

        const rawDrives = Math.floor(elapsed / sdPerDrive);
        const drivesReady = Math.min(maxBuffer, rawDrives);
        const isBufferFull = drivesReady >= maxBuffer;
        const nextDriveIn = isBufferFull ? 0 : parseFloat((sdPerDrive - (elapsed % sdPerDrive)).toFixed(1));

        return {
            id: p.id,
            x: p.x,
            y: p.y,
            env,
            elapsed: parseFloat(elapsed.toFixed(1)),
            sdPerDrive: parseFloat(sdPerDrive.toFixed(1)),
            drivesReady,
            maxBuffer,
            isBufferFull,
            nextDriveIn
        };
    }

    // ==========================================
    // --- DEPLOYMENT & RECOVERY ---
    // ==========================================

    function deployProbe() {
        if (typeof currentGameState !== 'undefined' && typeof GAME_STATES !== 'undefined' && currentGameState !== GAME_STATES.GALACTIC_MAP) {
            if (typeof showToast === 'function') showToast("DEPLOY PROBES ON GALACTIC MAP", "warning");
            return false;
        }

        if (typeof playerCargo === 'undefined' || !playerCargo['TELEMETRY_PROBE'] || playerCargo['TELEMETRY_PROBE'] <= 0) {
            if (typeof showToast === 'function') showToast("No Probes in Cargo Hold!", "error");
            return false;
        }

        const loc = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
        if (loc && loc.type === 'location') {
            if (typeof showToast === 'function') showToast("Interference too high. Deploy in Deep Space.", "warning");
            return false;
        }

        if (window.activeProbes.some(p => p && p.x === playerX && p.y === playerY)) {
            if (typeof showToast === 'function') showToast("PROBE ALREADY ACTIVE AT THESE COORDS", "warning");
            return false;
        }

        if (window.activeProbes.length >= MAX_ACTIVE_PROBES) {
            if (typeof showToast === 'function') showToast(`PROBE TELEMETRY LIMIT (${MAX_ACTIVE_PROBES} MAX)`, "warning");
            return false;
        }

        playerCargo['TELEMETRY_PROBE']--;
        if (playerCargo['TELEMETRY_PROBE'] <= 0) delete playerCargo['TELEMETRY_PROBE'];
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();

        const env = getEnvironmentProfile(playerX, playerY);
        const probeId = "PROBE_" + Date.now() + "_" + Math.floor(Math.random() * 1000);

        window.activeProbes.push({
            x: playerX,
            y: playerY,
            id: probeId,
            deployedAt: typeof currentGameDate !== 'undefined' ? currentGameDate : 2458.0,
            dataGathered: 0,
            envType: env.id,
            envLabel: env.label,
            rateMult: env.rateMult
        });

        if (typeof activeEnemies === 'undefined') window.activeEnemies = [];
        activeEnemies.push({
            x: playerX,
            y: playerY,
            id: probeId,
            char: '📡',
            color: env.color || '#00FF00',
            name: `Active Probe (${env.label})`,
            isProbe: true
        });

        if (typeof unlockLoreEntry === 'function') unlockLoreEntry("TECH_AUTOMATED_DRONES");

        const ratePct = Math.round(env.rateMult * 100);
        if (typeof logMessage === 'function') {
            logMessage(`<span style='color:var(--success)'>[ PROBE DEPLOYED ]</span> Anchored in <b>${_probeEscapeHtml(env.label)}</b> (${ratePct}% telemetry yield). Return later to harvest data drives.`);
        }
        if (typeof showToast === 'function') showToast(`PROBE ANCHORED (${ratePct}% YIELD)`, "success");
        if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
        if (typeof render === 'function') render();
        if (typeof autoSaveGame === 'function') autoSaveGame();
        return true;
    }

    function _recoverProbeEntity(probeEntity) {
        if (!probeEntity) return;

        // Match by exact ID first, then fall back to coordinates
        let probeIdx = window.activeProbes.findIndex(p => p && p.id === probeEntity.id);
        if (probeIdx === -1) {
            probeIdx = window.activeProbes.findIndex(p => p && p.x === probeEntity.x && p.y === probeEntity.y);
        }

        // Clean up any orphaned map marker cleanly
        if (probeIdx === -1) {
            if (typeof activeEnemies !== 'undefined') {
                activeEnemies = activeEnemies.filter(e => e && e.id !== probeEntity.id);
            }
            if (typeof render === 'function') render();
            return;
        }

        const probe = _hydrateProbe(window.activeProbes[probeIdx]);
        const telemetry = getProbeTelemetry(probe);
        const env = telemetry.env;

        const maxCap = typeof PLAYER_CARGO_CAPACITY !== 'undefined' ? PLAYER_CARGO_CAPACITY : 50;
        let spaceLeft = maxCap - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);

        const probeDef = typeof COMMODITIES !== 'undefined' ? COMMODITIES['TELEMETRY_PROBE'] : null;
        const probeWeight = (probeDef && probeDef.weight !== undefined) ? probeDef.weight : 1;

        if (spaceLeft < probeWeight) {
            if (typeof logMessage === 'function') {
                logMessage(`<span style='color:var(--danger)'>[ PROBE LEFT IN ORBIT ]</span> Cargo hold full! Free up at least ${probeWeight}t to retrieve this probe.`);
            }
            if (typeof showToast === 'function') showToast("CARGO FULL — PROBE LEFT IN ORBIT", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }

        // Retrieve probe hardware
        playerCargo['TELEMETRY_PROBE'] = (playerCargo['TELEMETRY_PROBE'] || 0) + 1;
        spaceLeft -= probeWeight;

        let xpEarned = 0;
        let recoveredDrives = 0;

        if (telemetry.drivesReady > 0) {
            const hasScavenger = _probeHasPerk('SCAVENGER_PROTOCOL') || (typeof hasCrewPerk === 'function' && hasCrewPerk('SCAVENGER_PROTOCOL'));
            const totalDrives = telemetry.drivesReady + (hasScavenger ? 1 : 0);

            const validPool = env.dataPool.filter(id => typeof COMMODITIES !== 'undefined' && COMMODITIES[id]);
            const fallbackPool = ['DATA_PULSAR', 'DATA_MAGNETAR', 'DATA_SINGULARITY'];
            const pool = validPool.length > 0 ? validPool : fallbackPool;
            const dataId = pool[Math.floor(Math.random() * pool.length)];

            const dataDef = typeof COMMODITIES !== 'undefined' ? COMMODITIES[dataId] : null;
            const dataWeight = (dataDef && dataDef.weight !== undefined) ? dataDef.weight : 1;
            const maxDataFit = dataWeight > 0 ? Math.floor(spaceLeft / dataWeight) : totalDrives;
            const actualDataAmount = Math.max(0, Math.min(totalDrives, maxDataFit));

            if (actualDataAmount > 0) {
                playerCargo[dataId] = (playerCargo[dataId] || 0) + actualDataAmount;
                recoveredDrives = actualDataAmount;
                xpEarned = actualDataAmount * 30;
                if (typeof playerXP !== 'undefined') playerXP += xpEarned;

                const dataName = dataDef ? dataDef.name : dataId;
                const readout = (env.readouts && env.readouts.length > 0)
                    ? env.readouts[Math.floor(Math.random() * env.readouts.length)]
                    : "Deep-space telemetry buffer synced.";

                if (typeof logMessage === 'function') {
                    logMessage(
                        `<span style='color:var(--success); font-weight:bold;'>[ PROBE RECOVERED ]</span> ` +
                        `Harvested <b>${actualDataAmount}x ${_probeEscapeHtml(dataName)}</b> (+${xpEarned} XP) from ${_probeEscapeHtml(env.label)}!` +
                        `<br><span style='color:var(--item-desc-color); font-style:italic;'>"${_probeEscapeHtml(readout)}"</span>` +
                        (actualDataAmount < totalDrives ? `<br><span style='color:var(--warning)'>Cargo full! Dropped ${totalDrives - actualDataAmount} excess drive(s).</span>` : '')
                    );
                }
                if (typeof showToast === 'function') showToast(`HARVESTED ${actualDataAmount}x ${dataName}`, "success");
            } else {
                if (typeof logMessage === 'function') {
                    logMessage(`<span style='color:var(--warning)'>[ PROBE RECOVERED ]</span> Probe stowed, but cargo hold was too full to keep ${totalDrives} gathered data drive(s).`);
                }
                if (typeof showToast === 'function') showToast("PROBE STOWED (HOLD FULL)", "warning");
            }

            if (env.loreKey && typeof unlockLoreEntry === 'function') {
                unlockLoreEntry(env.loreKey);
            }

            // Progress active SURVEY contract if player harvested real astrometric data
            if (recoveredDrives > 0 && typeof playerActiveMission !== 'undefined' && playerActiveMission &&
                playerActiveMission.type === "SURVEY" && !playerActiveMission.isComplete) {
                const progress = playerActiveMission.progress && (playerActiveMission.progress.survey_0 || playerActiveMission.progress.scan_object_0);
                if (progress && !progress.complete) {
                    progress.scanned = true;
                    progress.complete = true;
                    if (typeof checkMissionObjectiveCompletion === 'function') checkMissionObjectiveCompletion();
                    if (typeof renderMissionTracker === 'function') renderMissionTracker();
                }
            }
        } else {
            if (typeof logMessage === 'function') {
                logMessage(`<span style='color:var(--warning)'>[ PROBE RECOVERED ]</span> Hardware retrieved from ${_probeEscapeHtml(env.label)}. Buffer needed ~${telemetry.nextDriveIn} more Stardate(s) for its first drive.`);
            }
            if (typeof showToast === 'function') showToast("PROBE RETRIEVED (0 DRIVES)", "info");
        }

        window.activeProbes.splice(probeIdx, 1);
        if (typeof activeEnemies !== 'undefined') {
            activeEnemies = activeEnemies.filter(e => e && e.id !== probeEntity.id);
        }

        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
        if (typeof soundManager !== 'undefined') soundManager.playGain();

        const leveledUp = (xpEarned > 0 && typeof checkLevelUp === 'function') ? checkLevelUp() : false;
        if (!leveledUp) {
            if (typeof changeGameState === 'function' && typeof GAME_STATES !== 'undefined') {
                changeGameState(GAME_STATES.GALACTIC_MAP);
            }
            if (typeof render === 'function') render();
        }
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    // ==========================================
    // --- OPTIONAL PROBE NETWORK TELEMETRY UI ---
    // ==========================================

    function openProbeNetworkModal() {
        if (typeof openGenericModal !== 'function') return;
        openGenericModal("AUTONOMOUS PROBE NETWORK");

        const listEl = document.getElementById('genericModalList');
        const detailEl = document.getElementById('genericDetailContent');
        const actionsEl = document.getElementById('genericModalActions');
        if (!listEl || !detailEl || !actionsEl) return;

        const probes = window.activeProbes.map(p => getProbeTelemetry(p)).filter(Boolean);

        listEl.innerHTML = `<div class="trade-list-header" style="color:var(--accent-color); font-size:10px; letter-spacing:2px; border-bottom:1px solid #333;">DEPLOYED ARRAYS (${probes.length}/${MAX_ACTIVE_PROBES})</div>`;

        if (probes.length === 0) {
            listEl.innerHTML += `<div style="padding:15px; color:#888; font-size:12px; font-style:italic;">No telemetry probes deployed. Craft or buy Telemetry Probes and activate them in deep space from your Cargo Hold (I).</div>`;
        } else {
            probes.forEach(t => {
                const dx = t.x - (typeof playerX !== 'undefined' ? playerX : 0);
                const dy = t.y - (typeof playerY !== 'undefined' ? playerY : 0);
                const dist = Math.floor(Math.sqrt(dx * dx + dy * dy));
                const statusColor = t.isBufferFull ? 'var(--gold-text)' : (t.drivesReady > 0 ? 'var(--success)' : 'var(--item-desc-color)');

                listEl.innerHTML += `
                    <div class="trade-item-row" style="border-left:3px solid ${t.env.color};">
                        <div>
                            <div style="color:${t.env.color}; font-weight:bold; font-size:12px;">📡 ${_probeEscapeHtml(t.env.label)}</div>
                            <div style="color:var(--item-desc-color); font-size:10px; margin-top:3px;">[${t.x}, ${-t.y}] · ${dist}u away</div>
                        </div>
                        <div style="text-align:right; font-size:11px;">
                            <div style="color:${statusColor}; font-weight:bold;">${t.drivesReady}/${t.maxBuffer} Drives</div>
                            <div style="color:#777; font-size:9px;">${t.isBufferFull ? 'BUFFER FULL' : `Next: ${t.nextDriveIn} SD`}</div>
                        </div>
                    </div>
                `;
            });
        }

        detailEl.innerHTML = `
            <div style="padding:20px; text-align:center;">
                <div style="font-size:48px; margin-bottom:10px;">📡</div>
                <h3 style="color:var(--accent-color); margin:0 0 10px 0;">CYGNUS TELEMETRY TIPS</h3>
                <p style="font-size:12px; color:var(--item-desc-color); line-height:1.6; text-align:left; background:rgba(0,0,0,0.3); padding:12px; border-left:2px solid var(--accent-color);">
                    Deploy probes within 2 tiles of <b>Black Holes</b> (160% yield), <b>Anomalies/Wormholes</b> (145%), <b>Stars</b> (130%), or <b>Nebulae</b> (120%) to harvest rare Singularity, Quasar, and Supernova data drives faster. Fly back onto a probe's tile to recover both the probe and its buffer.
                </p>
            </div>
        `;
        actionsEl.innerHTML = `<button class="action-button" onclick="closeGenericModal()">CLOSE NETWORK</button>`;
    }

    // ==========================================
    // --- COMBAT INTERCEPTION & EXPORTS ---
    // ==========================================

    if (typeof window.startCombat === 'function' && !window._originalStartCombatForProbes) {
        window._originalStartCombatForProbes = window.startCombat;

        window.startCombat = function(specificEnemyEntity = null) {
            if (specificEnemyEntity && specificEnemyEntity.isProbe) {
                _recoverProbeEntity(specificEnemyEntity);
                return;
            }
            return window._originalStartCombatForProbes.apply(this, arguments);
        };
    }

    window.deployProbe = deployProbe;
    window.ProbeUtils = {
        getActiveProbes: () => window.activeProbes.map(p => getProbeTelemetry(p)).filter(Boolean),
        getProbeTelemetry,
        getEnvironmentProfile,
        openProbeNetworkModal,
        registerEnvironmentProfile: (key, def) => {
            if (!key || !def || !def.label || !Array.isArray(def.dataPool)) return false;
            PROBE_ENVIRONMENTS[key] = {
                id: key,
                rateMult: 1.0,
                color: '#00FF88',
                readouts: ["Telemetry buffer downloaded."],
                ...def
            };
            return true;
        }
    };
})();

// --- END OF FILE probes.js ---
