// --- START OF FILE probes.js ---

// ==========================================
// --- AUTONOMOUS TELEMETRY PROBES (V4) ---
// ==========================================

window.activeProbes = window.activeProbes || [];

(function initProbesModule() {
    const MAX_ACTIVE_PROBES = 10;
    const BASE_STARDATES_PER_DRIVE = 10.0;
    const BASE_MAX_BUFFER = 6;

    let _lastProbeTickDate = -999;

    // Environment profiles determine collection speed & data drops based on where the probe is anchored
    const PROBE_ENVIRONMENTS = {
        PRECURSOR_SITE: {
            id: "PRECURSOR_SITE",
            label: "Precursor Resonance Site",
            rateMult: 1.75,
            dataPool: ['DATA_QUASAR', 'DATA_SINGULARITY'],
            color: "#40E0D0",
            loreKey: "PRECURSOR_ORIGINS",
            readouts: [
                "Three-note Precursor subspace harmonics captured at 99.98% phase coherence.",
                "Geometric vacuum-metric oscillations archived for University of Cygnus cryptanalysts.",
                "Non-local gravitic echoes triangulated across seven adjacent macro-sectors."
            ]
        },
        SINGULARITY: {
            id: "SINGULARITY",
            label: "Gravitational Horizon",
            rateMult: 1.6,
            dataPool: ['DATA_SINGULARITY', 'DATA_QUASAR'],
            color: "#9933FF",
            loreKey: "PHENOMENON_BLACK_HOLE",
            readouts: [
                "Ergosphere frame-dragging harmonics logged across 4096 spectral bins.",
                "Relativistic accretion-disk Doppler shift confirmed within 0.002% variance.",
                "Hawking radiation micro-flux sampled at safe tidal standoff."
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
                "Transient Cherenkov bursts triangulated to an unmapped fracture throat.",
                "Exotic vacuum-polarization curves stored to radiation-hardened crystal."
            ]
        },
        RADIATION_BELT: {
            id: "RADIATION_BELT",
            label: "Ionized Radiation Belt",
            rateMult: 1.35,
            dataPool: ['DATA_SUPERNOVA', 'DATA_MAGNETAR', 'CYGNUS_STAR_PLATE'],
            color: "#FF8833",
            loreKey: "PHENOMENON_RADIATION_BELTS",
            readouts: [
                "Hard gamma-flux and relativistic proton storms logged across shielded dosimeters.",
                "High-energy synchrotron plasma waves mapped for Concord maritime hazard charts.",
                "Ionized particle cascades resolved cleanly through lead-lined array optics."
            ]
        },
        STELLAR_CORONA: {
            id: "STELLAR_CORONA",
            label: "Stellar Corona Perimeter",
            rateMult: 1.3,
            dataPool: ['DATA_SUPERNOVA', 'DATA_PULSAR', 'DATA_MAGNETAR', 'CYGNUS_STAR_PLATE'],
            color: "#FFDD00",
            loreKey: "PHENOMENON_STAR",
            readouts: [
                "Coronal mass ejection particle spectra and solar-wind flux archived.",
                "Heavy-isotope nucleosynthesis lines resolved in upper chromosphere.",
                "Heliospheric magnetic reconnection events cataloged across 24 cycles."
            ]
        },
        NEBULA_CLOUD: {
            id: "NEBULA_CLOUD",
            label: "Ionized Nebula Drift",
            rateMult: 1.2,
            dataPool: ['DATA_MAGNETAR', 'DATA_SUPERNOVA', 'DATA_PULSAR', 'CYGNUS_STAR_PLATE'],
            color: "#DD99FF",
            loreKey: "PHENOMENON_NEBULA",
            readouts: [
                "Magnetized plasma filaments mapped across H-alpha and O-III bands.",
                "Dense molecular cloud polarization vectors compiled for Cygnus Prime.",
                "Protostellar Bok globule thermal curves recorded cleanly."
            ]
        },
        WRECK_FIELD: {
            id: "WRECK_FIELD",
            label: "Debris & Wreck Field",
            rateMult: 1.15,
            dataPool: ['PLANETARY_DATA', 'DATA_PULSAR'],
            color: "#88AACC",
            loreKey: "XENO_DERELICTS",
            readouts: [
                "Residual hull-transponder telemetry and battle-damage vectors reconstructed.",
                "Micro-debris orbital dispersion mapped across a 40-kilometer envelope."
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

    const PROBE_CALLSIGNS = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta", "Theta", "Sigma", "Omega", "Vega"];
    const HIGH_GAIN_SCANNERS = new Set([
        'SCANNER_NEXSTAR_4SE',
        'SCANNER_CYGNUS_SPECTROMETER',
        'SCANNER_CONCORD_MILITARY',
        'SCANNER_CONCORD_AUSPEX',
        'SCANNER_ECLIPSE_PHANTOM_SUITE',
        'SCANNER_KTHARR_WAR_ARRAY',
        'SCANNER_FUELRAT_BEACON'
    ]);

    // ==========================================
    // --- INTERNAL HELPERS ---
    // ==========================================

    function _probeEscapeHtml(value) {
        if (typeof UI !== 'undefined' && typeof UI.escapeHtml === 'function') {
            return UI.escapeHtml(value);
        }
        return String(value === undefined || value === null ? "" : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function _probeEscapeJsArg(value) {
        return String(value === undefined || value === null ? "" : value)
            .replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    }

    function _probeFormat(num) {
        if (typeof formatNumber === 'function') return formatNumber(num);
        return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    function _probeBearing(dx, dy) {
        if (dx === 0 && dy === 0) return "HERE";
        const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
        const idx = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
        return dirs[(idx + 8) % 8];
    }

    function _probeHasPerk(perkId) {
        if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
        if (typeof playerPerks === 'undefined' || !playerPerks) return false;
        if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
        if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
        return false;
    }

    function _isLightMode() {
        return Boolean(document.body && document.body.classList.contains('light-mode'));
    }

    function _probeSafeColor(rawColor) {
        const col = rawColor || '#00FF88';
        if (!_isLightMode()) return col;
        const up = String(col).toUpperCase();
        if (up === '#40E0D0') return '#006B7A';
        if (up === '#FFDD00' || up === '#FFAA66') return '#9A6200';
        if (up === '#00FF88') return '#007744';
        if (up === '#DD99FF' || up === '#FF33FF' || up === '#9933FF') return '#7B1FA2';
        if (up === '#88AACC') return '#335577';
        if (up === '#FF8833') return '#B84A00';
        return col;
    }

    function _getProbeLedger() {
        if (typeof worldStateDeltas === 'undefined' || !worldStateDeltas) {
            return { probesDeployed: 0, drivesHarvested: 0, totalXP: 0, milestone15: false, isUnique: true };
        }
        if (!worldStateDeltas['PROBE_CAREER_LEDGER']) {
            worldStateDeltas['PROBE_CAREER_LEDGER'] = {
                probesDeployed: 0,
                drivesHarvested: 0,
                totalXP: 0,
                milestone15: false,
                isUnique: true
            };
        }
        worldStateDeltas['PROBE_CAREER_LEDGER'].isUnique = true;
        return worldStateDeltas['PROBE_CAREER_LEDGER'];
    }

    function _getSensorUpgradeMultiplier() {
        let mult = 1.0;
        if (_probeHasPerk('LONG_RANGE_SENSORS')) mult += 0.25;
        if (_probeHasPerk('ASTROMETRIC_SAVANT')) mult += 0.25;
        if (typeof playerShip !== 'undefined' && playerShip.components) {
            const sc = playerShip.components.scanner;
            if (sc) {
                const baseId = sc.startsWith('PROC_')
                    ? sc.replace(/^PROC_/, '').replace(/_\d+_\d+$/, '').replace(/_\d+$/, '')
                    : sc;
                const compStats = (typeof COMPONENTS_DATABASE !== 'undefined' && COMPONENTS_DATABASE[sc])
                    ? COMPONENTS_DATABASE[sc].stats
                    : null;
                if (HIGH_GAIN_SCANNERS.has(baseId) || (compStats && (compStats.scanBonus || 0) >= 0.15)) {
                    mult += 0.20;
                }
            }
        }
        return mult;
    }

    function _getMaxProbeBuffer() {
        return (_probeHasPerk('LONG_RANGE_SENSORS') || _probeHasPerk('ASTROMETRIC_SAVANT'))
            ? (BASE_MAX_BUFFER + 2)
            : BASE_MAX_BUFFER;
    }

    function _estimatePoolAvgValue(env) {
        if (!env || !Array.isArray(env.dataPool) || typeof COMMODITIES === 'undefined') return 1500;
        let sum = 0;
        let count = 0;
        env.dataPool.forEach(id => {
            if (COMMODITIES[id] && COMMODITIES[id].basePrice) {
                sum += COMMODITIES[id].basePrice;
                count++;
            }
        });
        return count > 0 ? Math.round(sum / count) : 1500;
    }

    // Inspect target tile & immediate neighbors (radius 2) to classify the probe's environment
    function getEnvironmentProfile(x, y) {
        if (typeof chunkManager === 'undefined' || typeof getTileChar !== 'function') {
            return PROBE_ENVIRONMENTS.DEEP_SPACE;
        }

        let foundSingularity = false;
        let foundAnomaly = false;
        let foundRadBelt = (typeof getHazardType === 'function' && getHazardType(x, y) === 'RADIATION_BELT');
        let foundStar = false;
        let foundNebula = false;
        let foundWreck = false;
        let foundAsteroid = false;

        const precursorChars = new Set(['&', 'Ψ', 'I', 'S', 'A', 'R', 'J', 'L', 'E']);

        for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
                const wx = x + dx;
                const wy = y + dy;
                const tile = chunkManager.getTile(wx, wy);
                const ch = getTileChar(tile);

                if (precursorChars.has(ch) || (tile && tile.displayChar === 'Ψ')) {
                    return PROBE_ENVIRONMENTS.PRECURSOR_SITE;
                }
                if (ch === (typeof BLACK_HOLE_CHAR_VAL !== 'undefined' ? BLACK_HOLE_CHAR_VAL : 'B')) {
                    foundSingularity = true;
                } else if (ch === (typeof ANOMALY_CHAR_VAL !== 'undefined' ? ANOMALY_CHAR_VAL : '?') ||
                           ch === (typeof WORMHOLE_CHAR_VAL !== 'undefined' ? WORMHOLE_CHAR_VAL : 'W') ||
                           ch === 'Ω') {
                    foundAnomaly = true;
                } else if (ch === (typeof STAR_CHAR_VAL !== 'undefined' ? STAR_CHAR_VAL : '*')) {
                    foundStar = true;
                } else if (ch === (typeof NEBULA_CHAR_VAL !== 'undefined' ? NEBULA_CHAR_VAL : '~')) {
                    foundNebula = true;
                } else if (ch === (typeof DERELICT_CHAR_VAL !== 'undefined' ? DERELICT_CHAR_VAL : 'D') || ch === 'K' || ch === 'Y' || ch === 'G') {
                    foundWreck = true;
                } else if (ch === (typeof ASTEROID_CHAR_VAL !== 'undefined' ? ASTEROID_CHAR_VAL : '%')) {
                    foundAsteroid = true;
                }
            }
        }

        if (foundSingularity) return PROBE_ENVIRONMENTS.SINGULARITY;
        if (foundAnomaly) return PROBE_ENVIRONMENTS.ANOMALY_ZONE;
        if (foundRadBelt) return PROBE_ENVIRONMENTS.RADIATION_BELT;
        if (foundStar) return PROBE_ENVIRONMENTS.STELLAR_CORONA;
        if (foundNebula) return PROBE_ENVIRONMENTS.NEBULA_CLOUD;
        if (foundWreck) return PROBE_ENVIRONMENTS.WRECK_FIELD;
        if (foundAsteroid) return PROBE_ENVIRONMENTS.ASTEROID_BELT;
        return PROBE_ENVIRONMENTS.DEEP_SPACE;
    }

    function _hydrateProbe(probe, idxFallback = 0) {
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
        if (!probe.name) {
            const callsign = PROBE_CALLSIGNS[Math.abs((probe.x ^ probe.y) + idxFallback) % PROBE_CALLSIGNS.length];
            probe.name = `Relay ${callsign}-${Math.abs((probe.x * 7 + probe.y * 3) % 90) + 10}`;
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
        const bufferPct = Math.min(100, Math.round((drivesReady / Math.max(1, maxBuffer)) * 100));
        const estValue = drivesReady * _estimatePoolAvgValue(env);

        const px = typeof playerX !== 'undefined' ? playerX : 0;
        const py = typeof playerY !== 'undefined' ? playerY : 0;
        const dx = p.x - px;
        const dy = p.y - py;
        const distance = Math.floor(Math.sqrt(dx * dx + dy * dy));
        const bearing = _probeBearing(dx, dy);

        return {
            id: p.id,
            name: p.name,
            x: p.x,
            y: p.y,
            distance,
            bearing,
            env,
            elapsed: parseFloat(elapsed.toFixed(1)),
            sdPerDrive: parseFloat(sdPerDrive.toFixed(1)),
            drivesReady,
            maxBuffer,
            bufferPct,
            isBufferFull,
            nextDriveIn,
            estValue
        };
    }

    function syncMapMarkers() {
        if (!Array.isArray(window.activeProbes)) return;
        if (typeof activeEnemies === 'undefined') window.activeEnemies = [];

        const validIds = new Set();
        window.activeProbes.forEach((rawProbe, idx) => {
            const p = _hydrateProbe(rawProbe, idx);
            if (!p) return;
            validIds.add(p.id);
            const env = PROBE_ENVIRONMENTS[p.envType] || PROBE_ENVIRONMENTS.DEEP_SPACE;
            const existing = activeEnemies.find(e => e && e.id === p.id);
            if (!existing) {
                activeEnemies.push({
                    x: p.x,
                    y: p.y,
                    id: p.id,
                    char: '📡',
                    color: env.color || '#00FF00',
                    name: `${p.name} (${env.label})`,
                    isProbe: true
                });
            }
        });

        // Clean any orphaned probe markers not in activeProbes
        activeEnemies = activeEnemies.filter(e => !e || !e.isProbe || validIds.has(e.id));
    }

    function previewCurrentLocation() {
        const px = typeof playerX !== 'undefined' ? playerX : 0;
        const py = typeof playerY !== 'undefined' ? playerY : 0;
        const env = getEnvironmentProfile(px, py);
        const loc = typeof chunkManager !== 'undefined' ? chunkManager.getTile(px, py) : null;
        const ch = typeof getTileChar === 'function' ? getTileChar(loc) : loc;
        const bhChar = typeof BLACK_HOLE_CHAR_VAL !== 'undefined' ? BLACK_HOLE_CHAR_VAL : 'B';

        const onMap = typeof currentGameState === 'undefined' || typeof GAME_STATES === 'undefined' || currentGameState === GAME_STATES.GALACTIC_MAP;
        const hasProbeItem = typeof playerCargo !== 'undefined' && (playerCargo['TELEMETRY_PROBE'] || 0) > 0;
        const alreadyHere = window.activeProbes.some(p => p && p.x === px && p.y === py);
        const atLimit = window.activeProbes.length >= MAX_ACTIVE_PROBES;
        const blockedTile = Boolean((loc && loc.type === 'location') || ch === bhChar);

        const effectiveRate = env.rateMult * _getSensorUpgradeMultiplier();
        const sdPerDrive = parseFloat(Math.max(2.5, BASE_STARDATES_PER_DRIVE / effectiveRate).toFixed(1));

        return {
            x: px,
            y: py,
            env,
            sdPerDrive,
            effectiveRatePct: Math.round(effectiveRate * 100),
            hasProbeItem,
            canDeployHere: Boolean(onMap && hasProbeItem && !alreadyHere && !atLimit && !blockedTile)
        };
    }

    function plotVectorToProbe(probeId) {
        const probe = window.activeProbes.find(p => p && p.id === probeId);
        if (!probe) return null;
        const t = getProbeTelemetry(probe);

        let estFuelText = "";
        if (typeof LocationUtils !== 'undefined' && typeof LocationUtils.getEstimatedFuelCost === 'function') {
            const estFuel = LocationUtils.getEstimatedFuelCost(playerX, playerY, t.x, t.y);
            estFuelText = ` · Est. Fuel: ~${estFuel}u`;
        }

        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:var(--accent-color); font-weight:bold;">[ PROBE VECTOR ]</span> <b>${_probeEscapeHtml(t.name)}</b> at <b>[${t.x}, ${-t.y}]</b> — ${t.distance}u <b>${t.bearing}</b>${estFuelText} (${t.drivesReady}/${t.maxBuffer} Drives ready).`);
        }
        if (typeof showToast === 'function') showToast(`VECTOR: ${t.name} (${t.distance}u ${t.bearing})`, "info");
        if (typeof soundManager !== 'undefined') soundManager.playScan();
        return t;
    }

    // ==========================================
    // --- DEPLOYMENT, HARVEST & RECOVERY ---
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
        const ch = typeof getTileChar === 'function' ? getTileChar(loc) : loc;
        const bhChar = typeof BLACK_HOLE_CHAR_VAL !== 'undefined' ? BLACK_HOLE_CHAR_VAL : 'B';
        if ((loc && loc.type === 'location') || ch === bhChar) {
            if (typeof showToast === 'function') showToast("Interference too high. Deploy in open space.", "warning");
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
        if (playerCargo['TELEMETRY_PROBE'] <= 0) {
            delete playerCargo['TELEMETRY_PROBE'];
            if (window.playerCargoCostBasis) delete window.playerCargoCostBasis['TELEMETRY_PROBE'];
        }
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();

        const env = getEnvironmentProfile(playerX, playerY);
        const probeId = "PROBE_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
        const callsign = PROBE_CALLSIGNS[window.activeProbes.length % PROBE_CALLSIGNS.length];
        const probeName = `Relay ${callsign}-${Math.floor(Math.random() * 90) + 10}`;

        window.activeProbes.push({
            x: playerX,
            y: playerY,
            id: probeId,
            name: probeName,
            deployedAt: typeof currentGameDate !== 'undefined' ? currentGameDate : 2458.0,
            dataGathered: 0,
            envType: env.id,
            envLabel: env.label,
            rateMult: env.rateMult,
            fullNotified: false
        });

        const ledger = _getProbeLedger();
        ledger.probesDeployed = (ledger.probesDeployed || 0) + 1;

        if (typeof activeEnemies === 'undefined') window.activeEnemies = [];
        activeEnemies.push({
            x: playerX,
            y: playerY,
            id: probeId,
            char: '📡',
            color: env.color || '#00FF00',
            name: `${probeName} (${env.label})`,
            isProbe: true
        });

        if (typeof unlockLoreEntry === 'function') unlockLoreEntry("TECH_AUTOMATED_DRONES");

        const ratePct = Math.round(env.rateMult * 100);
        if (typeof logMessage === 'function') {
            logMessage(`<span style='color:var(--success)'>[ PROBE DEPLOYED ]</span> <b>${_probeEscapeHtml(probeName)}</b> anchored in <b>${_probeEscapeHtml(env.label)}</b> (${ratePct}% telemetry yield). Return later to harvest data drives.`);
        }
        if (typeof showToast === 'function') showToast(`PROBE ANCHORED (${ratePct}% YIELD)`, "success");
        if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
        if (typeof render === 'function') render();
        if (typeof autoSaveGame === 'function') autoSaveGame();
        return true;
    }

    function harvestProbeBuffer(probeId, recoverHardware = false) {
        const probeIdx = window.activeProbes.findIndex(p => p && p.id === probeId);
        if (probeIdx === -1) return false;

        const probe = _hydrateProbe(window.activeProbes[probeIdx], probeIdx);
        const telemetry = getProbeTelemetry(probe);
        const env = telemetry.env;

        const maxCap = typeof PLAYER_CARGO_CAPACITY !== 'undefined' ? PLAYER_CARGO_CAPACITY : 50;
        let spaceLeft = maxCap - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);

        const probeDef = typeof COMMODITIES !== 'undefined' ? COMMODITIES['TELEMETRY_PROBE'] : null;
        const probeWeight = (probeDef && probeDef.weight !== undefined) ? probeDef.weight : 1;

        if (recoverHardware && spaceLeft < probeWeight) {
            if (typeof logMessage === 'function') {
                logMessage(`<span style='color:var(--danger)'>[ PROBE LEFT IN ORBIT ]</span> Cargo hold full! Free up at least ${probeWeight}t to retrieve this probe.`);
            }
            if (typeof showToast === 'function') showToast("CARGO FULL — PROBE LEFT IN ORBIT", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return false;
        }

        if (!recoverHardware && telemetry.drivesReady <= 0) {
            if (typeof showToast === 'function') showToast("NO DATA DRIVES READY YET", "info");
            return false;
        }

        if (recoverHardware) {
            playerCargo['TELEMETRY_PROBE'] = (playerCargo['TELEMETRY_PROBE'] || 0) + 1;
            spaceLeft -= probeWeight;
        }

        let xpEarned = 0;
        let recoveredDrives = 0;
        let baseDrivesConsumed = 0;

        if (telemetry.drivesReady > 0) {
            const hasScavenger = _probeHasPerk('SCAVENGER_PROTOCOL') || (typeof hasCrewPerk === 'function' && hasCrewPerk('SCAVENGER_PROTOCOL'));
            const bonusScav = hasScavenger ? 1 : 0;
            const totalDrives = telemetry.drivesReady + bonusScav;

            const validPool = env.dataPool.filter(id => typeof COMMODITIES !== 'undefined' && COMMODITIES[id]);
            const fallbackPool = ['DATA_PULSAR', 'DATA_MAGNETAR', 'DATA_SINGULARITY'];
            const pool = validPool.length > 0 ? validPool : fallbackPool;
            const dataId = pool[Math.floor(Math.random() * pool.length)];

            const dataDef = typeof COMMODITIES !== 'undefined' ? COMMODITIES[dataId] : null;
            const dataWeight = (dataDef && dataDef.weight !== undefined) ? dataDef.weight : 1;
            const maxDataFit = dataWeight > 0 ? Math.floor(spaceLeft / dataWeight) : totalDrives;
            const actualDataAmount = Math.max(0, Math.min(totalDrives, maxDataFit));

            if (!recoverHardware && actualDataAmount <= 0) {
                if (typeof showToast === 'function') showToast("CARGO HOLD FULL — CANNOT DOWNLOAD", "error");
                if (typeof soundManager !== 'undefined') soundManager.playError();
                return false;
            }

            if (actualDataAmount > 0) {
                playerCargo[dataId] = (playerCargo[dataId] || 0) + actualDataAmount;
                recoveredDrives = actualDataAmount;
                baseDrivesConsumed = Math.min(telemetry.drivesReady, actualDataAmount);
                xpEarned = actualDataAmount * 30;
                if (typeof playerXP !== 'undefined') playerXP += xpEarned;

                const ledger = _getProbeLedger();
                ledger.drivesHarvested = (ledger.drivesHarvested || 0) + actualDataAmount;
                ledger.totalXP = (ledger.totalXP || 0) + xpEarned;
                if (ledger.drivesHarvested >= 15 && !ledger.milestone15) {
                    ledger.milestone15 = true;
                    if (typeof addMilestone === 'function') {
                        addMilestone("Cygnus Telemetry Architect: Harvested 15 autonomous deep-space data drives across your probe network.");
                    }
                }

                const dataName = dataDef ? dataDef.name : dataId;
                const readout = (env.readouts && env.readouts.length > 0)
                    ? env.readouts[Math.floor(Math.random() * env.readouts.length)]
                    : "Deep-space telemetry buffer synced.";

                const headerTag = recoverHardware ? "PROBE RECOVERED" : "PROBE BUFFER HARVESTED";
                if (typeof logMessage === 'function') {
                    logMessage(
                        `<span style='color:var(--success); font-weight:bold;'>[ ${headerTag} ]</span> ` +
                        `Downloaded <b>${actualDataAmount}x ${_probeEscapeHtml(dataName)}</b> (+${xpEarned} XP) from <b>${_probeEscapeHtml(probe.name)}</b> (${_probeEscapeHtml(env.label)})!` +
                        `<br><span style='color:var(--item-desc-color); font-style:italic;'>"${_probeEscapeHtml(readout)}"</span>` +
                        (recoverHardware && actualDataAmount < totalDrives ? `<br><span style='color:var(--warning)'>Cargo full! Dropped ${totalDrives - actualDataAmount} excess drive(s).</span>` : '')
                    );
                }
                if (typeof showToast === 'function') showToast(`HARVESTED ${actualDataAmount}x ${dataName}`, "success");
            } else if (recoverHardware) {
                if (typeof logMessage === 'function') {
                    logMessage(`<span style='color:var(--warning)'>[ PROBE RECOVERED ]</span> ${_probeEscapeHtml(probe.name)} stowed, but cargo hold was too full to keep ${totalDrives} gathered data drive(s).`);
                }
                if (typeof showToast === 'function') showToast("PROBE STOWED (HOLD FULL)", "warning");
            }

            if (env.loreKey && typeof unlockLoreEntry === 'function') {
                unlockLoreEntry(env.loreKey);
            }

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
        } else if (recoverHardware) {
            if (typeof logMessage === 'function') {
                logMessage(`<span style='color:var(--warning)'>[ PROBE RECOVERED ]</span> ${_probeEscapeHtml(probe.name)} retrieved from ${_probeEscapeHtml(env.label)}. Buffer needed ~${telemetry.nextDriveIn} more Stardate(s) for its first drive.`);
            }
            if (typeof showToast === 'function') showToast("PROBE RETRIEVED (0 DRIVES)", "info");
        }

        if (recoverHardware) {
            window.activeProbes.splice(probeIdx, 1);
            if (typeof activeEnemies !== 'undefined') {
                activeEnemies = activeEnemies.filter(e => e && e.id !== probe.id);
            }
        } else {
            // Clamp capped buffer time before deducting consumed drives (fixes partial-download full-buffer exploit)
            const nowDate = typeof currentGameDate !== 'undefined' ? currentGameDate : probe.deployedAt;
            const rawElapsed = Math.max(0, nowDate - probe.deployedAt);
            const effectiveElapsed = Math.min(rawElapsed, telemetry.maxBuffer * telemetry.sdPerDrive);
            const remainingElapsed = Math.max(0, effectiveElapsed - (baseDrivesConsumed * telemetry.sdPerDrive));
            probe.deployedAt = nowDate - remainingElapsed;
            probe.dataGathered = (probe.dataGathered || 0) + recoveredDrives;
            probe.fullNotified = false;
        }

        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
        if (typeof soundManager !== 'undefined') soundManager.playGain();
        if (typeof closeGenericModal === 'function') closeGenericModal();

        const leveledUp = (xpEarned > 0 && typeof checkLevelUp === 'function') ? checkLevelUp() : false;
        if (!leveledUp) {
            if (typeof changeGameState === 'function' && typeof GAME_STATES !== 'undefined') {
                changeGameState(GAME_STATES.GALACTIC_MAP);
            }
            if (typeof render === 'function') render();
        }
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof autoSaveGame === 'function') autoSaveGame();
        return true;
    }

    function _openOnSiteProbeModal(probeEntity) {
        if (!probeEntity) return;

        let probeIdx = window.activeProbes.findIndex(p => p && p.id === probeEntity.id);
        if (probeIdx === -1) {
            probeIdx = window.activeProbes.findIndex(p => p && p.x === probeEntity.x && p.y === probeEntity.y);
        }

        // Clean up any orphaned map marker
        if (probeIdx === -1) {
            if (typeof activeEnemies !== 'undefined') {
                activeEnemies = activeEnemies.filter(e => e && e.id !== probeEntity.id);
            }
            if (typeof render === 'function') render();
            return;
        }

        const probe = _hydrateProbe(window.activeProbes[probeIdx], probeIdx);
        const t = getProbeTelemetry(probe);
        const safeId = _probeEscapeJsArg(probe.id);
        const safeColor = _probeSafeColor(t.env.color);

        if (typeof openGenericModal !== 'function') {
            harvestProbeBuffer(probe.id, true);
            return;
        }

        openGenericModal(`TELEMETRY PROBE : ${probe.name.toUpperCase()}`);
        const listEl = document.getElementById('genericModalList');
        const detailEl = document.getElementById('genericDetailContent');
        const actionsEl = document.getElementById('genericModalActions');
        if (!listEl || !detailEl || !actionsEl) return;

        const spaceLeft = (typeof PLAYER_CARGO_CAPACITY !== 'undefined' ? PLAYER_CARGO_CAPACITY : 50) - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);
        const poolNames = t.env.dataPool
            .filter(id => typeof COMMODITIES === 'undefined' || COMMODITIES[id])
            .map(id => (typeof COMMODITIES !== 'undefined' && COMMODITIES[id]) ? COMMODITIES[id].name : id)
            .join(', ');

        listEl.innerHTML = `
            <div style="padding:16px;">
                <div style="font-size:10px; color:${safeColor}; letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid var(--border-color); padding-bottom:6px;">
                    ARRAY DIAGNOSTICS
                </div>
                <div class="trade-math-area" style="text-align:left; font-size:12px;">
                    <div class="trade-stat-row"><span>Environment:</span> <span style="color:${safeColor}; font-weight:bold;">${_probeEscapeHtml(t.env.label)}</span></div>
                    <div class="trade-stat-row"><span>Yield Multiplier:</span> <span style="color:var(--success); font-weight:bold;">${Math.round(t.env.rateMult * 100)}%</span></div>
                    <div class="trade-stat-row"><span>Cycle Speed:</span> <span style="color:var(--text-color);">${t.sdPerDrive} SD / Drive</span></div>
                    <div class="trade-stat-row"><span>Time Anchored:</span> <span style="color:var(--item-desc-color);">${t.elapsed} SD</span></div>
                    <div class="trade-stat-row"><span>Est. Buffer Value:</span> <span style="color:var(--gold-text); font-weight:bold;">~${_probeFormat(t.estValue)}c</span></div>
                    <div class="trade-stat-row" style="margin-top:6px; border-top:1px dashed var(--border-color); padding-top:6px;">
                        <span>Your Cargo Free:</span>
                        <span style="color:${spaceLeft > 0 ? 'var(--accent-color)' : 'var(--danger)'}; font-weight:bold;">${spaceLeft}t</span>
                    </div>
                </div>
                <div style="margin-top:12px; font-size:11px; color:var(--item-desc-color); line-height:1.5;">
                    <b>Potential Telemetry Drives:</b><br>
                    <span style="color:var(--gold-text);">${_probeEscapeHtml(poolNames)}</span>
                </div>
            </div>
        `;

        detailEl.innerHTML = `
            <div style="text-align:center; padding:18px 14px;">
                <div style="font-size:52px; margin-bottom:10px; filter: drop-shadow(0 0 15px ${safeColor});">📡</div>
                <h3 style="color:${safeColor}; margin:0 0 6px 0;">${_probeEscapeHtml(probe.name.toUpperCase())}</h3>
                <div style="font-size:11px; color:var(--item-desc-color); margin-bottom:14px;">
                    Anchored at [${t.x}, ${-t.y}] · Network ${window.activeProbes.length}/${MAX_ACTIVE_PROBES}
                </div>

                <div style="background:var(--surface-2); border:1px solid ${safeColor}; padding:14px; border-radius:4px; text-align:left;">
                    <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:bold; margin-bottom:6px;">
                        <span>BUFFER STORAGE</span>
                        <span style="color:${t.isBufferFull ? 'var(--gold-text)' : 'var(--success)'};">${t.drivesReady} / ${t.maxBuffer} Drives</span>
                    </div>
                    <div style="height:10px; background:var(--surface-1); border:1px solid var(--border-color); border-radius:3px; overflow:hidden; margin-bottom:8px;">
                        <div style="height:100%; width:${t.bufferPct}%; background:${t.isBufferFull ? 'var(--gold-text)' : safeColor}; transition:width 0.3s;"></div>
                    </div>
                    <div style="font-size:11px; color:var(--item-desc-color);">
                        ${t.isBufferFull
                            ? '<span style="color:var(--gold-text); font-weight:bold;">★ BUFFER AT MAXIMUM CAPACITY — Ready for immediate download!</span>'
                            : `Next telemetry drive completes in ~<b>${t.nextDriveIn} Stardate(s)</b>.`}
                    </div>
                </div>
            </div>
        `;

        actionsEl.innerHTML = `
            <button class="action-button" ${t.drivesReady <= 0 || spaceLeft <= 0 ? 'disabled' : ''} style="border-color:var(--success); color:var(--success);" onclick="ProbeUtils.harvestProbeBuffer('${safeId}', false)">
                💾 DOWNLOAD BUFFER &amp; KEEP ANCHORED (${t.drivesReady} Drive${t.drivesReady === 1 ? '' : 's'})
            </button>
            <button class="action-button" ${spaceLeft < 1 ? 'disabled' : ''} style="border-color:var(--accent-color); color:var(--accent-color);" onclick="ProbeUtils.harvestProbeBuffer('${safeId}', true)">
                📡 RECOVER PROBE HARDWARE &amp; DATA
            </button>
            <div style="display:flex; gap:8px; margin-bottom:6px;">
                <button class="action-button" style="flex:1; margin:0; padding:8px; font-size:11px;" onclick="ProbeUtils.renameProbe('${safeId}', true)">✏️ RENAME</button>
                <button class="action-button" style="flex:1; margin:0; padding:8px; font-size:11px;" onclick="ProbeUtils.openProbeNetworkModal()">🌐 FULL NETWORK</button>
            </div>
            <button class="action-button" style="border-color:#888; color:#888;" onclick="closeGenericModal()">LEAVE IN ORBIT</button>
        `;
    }

    function renameProbe(probeId, reopenOnSite = false) {
        const probe = window.activeProbes.find(p => p && p.id === probeId);
        if (!probe) return;
        const raw = prompt("Rename Telemetry Probe (max 24 chars):", probe.name || "Telemetry Probe");
        if (raw === null) return;
        const cleaned = raw.replace(/[<>"'`&]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
        if (!cleaned) return;
        probe.name = cleaned;

        if (typeof activeEnemies !== 'undefined') {
            const marker = activeEnemies.find(e => e && e.id === probeId);
            if (marker) marker.name = `${cleaned} (${probe.envLabel || 'Deep Space'})`;
        }
        if (typeof soundManager !== 'undefined') soundManager.playUIClick();
        if (typeof showToast === 'function') showToast("PROBE RENAMED", "success");
        if (typeof autoSaveGame === 'function') autoSaveGame();

        if (reopenOnSite) _openOnSiteProbeModal({ id: probe.id, x: probe.x, y: probe.y });
        else openProbeNetworkModal(probe.id);
    }

    function decommissionProbe(probeId, skipConfirm = false) {
        const idx = window.activeProbes.findIndex(p => p && p.id === probeId);
        if (idx === -1) return;
        const probe = window.activeProbes[idx];

        if (!skipConfirm && typeof showConfirmationModal === 'function') {
            showConfirmationModal(
                `Remotely scuttle ${probe.name || 'Telemetry Probe'} at [${probe.x}, ${-probe.y}]? The hardware and any undownloaded drives will be permanently lost.`,
                () => decommissionProbe(probeId, true)
            );
            return;
        }

        window.activeProbes.splice(idx, 1);
        if (typeof activeEnemies !== 'undefined') {
            activeEnemies = activeEnemies.filter(e => e && e.id !== probeId);
        }
        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:var(--warning)">[ PROBE NETWORK ]</span> Remotely decommissioned ${_probeEscapeHtml(probe.name || 'probe')} at [${probe.x}, ${-probe.y}].`);
        }
        if (typeof showToast === 'function') showToast("PROBE DECOMMISSIONED", "info");
        if (typeof soundManager !== 'undefined') soundManager.playWarning();
        if (typeof render === 'function') render();
        if (typeof autoSaveGame === 'function') autoSaveGame();
        openProbeNetworkModal();
    }

    // ==========================================
    // --- PROBE NETWORK TELEMETRY UI ---
    // ==========================================

    function openProbeNetworkModal(selectedId = null) {
        if (typeof openGenericModal !== 'function') return;
        syncMapMarkers();
        openGenericModal("AUTONOMOUS PROBE NETWORK");

        const listEl = document.getElementById('genericModalList');
        const detailEl = document.getElementById('genericDetailContent');
        const actionsEl = document.getElementById('genericModalActions');
        if (!listEl || !detailEl || !actionsEl) return;

        const probes = window.activeProbes.map((p, idx) => getProbeTelemetry(_hydrateProbe(p, idx))).filter(Boolean);
        const totalEstValue = probes.reduce((sum, p) => sum + (p.estValue || 0), 0);
        const totalDrives = probes.reduce((sum, p) => sum + (p.drivesReady || 0), 0);
        const localSite = previewCurrentLocation();
        const ledger = _getProbeLedger();

        listEl.innerHTML = `<div class="trade-list-header" style="color:var(--accent-color); font-size:10px; letter-spacing:2px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between;"><span>DEPLOYED ARRAYS (${probes.length}/${MAX_ACTIVE_PROBES})</span><span style="color:var(--gold-text);">${totalDrives} READY</span></div>`;

        if (probes.length === 0) {
            listEl.innerHTML += `<div style="padding:15px; color:var(--item-desc-color); font-size:12px; font-style:italic;">No telemetry probes deployed. Craft or buy Telemetry Probes and activate them in deep space from your Cargo Hold (I).</div>`;
        } else {
            probes.forEach(t => {
                const isSel = selectedId === t.id;
                const safeColor = _probeSafeColor(t.env.color);
                const statusColor = t.isBufferFull ? 'var(--gold-text)' : (t.drivesReady > 0 ? 'var(--success)' : 'var(--item-desc-color)');
                const safeId = _probeEscapeJsArg(t.id);

                listEl.innerHTML += `
                    <div class="trade-item-row" onclick="ProbeUtils.openProbeNetworkModal('${safeId}')" style="cursor:pointer; border-left:3px solid ${safeColor}; background:${isSel ? 'rgba(0,224,224,0.12)' : 'transparent'};">
                        <div>
                            <div style="color:${safeColor}; font-weight:bold; font-size:12px;">📡 ${_probeEscapeHtml(t.name)}</div>
                            <div style="color:var(--item-desc-color); font-size:10px; margin-top:3px;">${_probeEscapeHtml(t.env.label)} · [${t.x}, ${-t.y}] (${t.distance}u ${t.bearing})</div>
                        </div>
                        <div style="text-align:right; font-size:11px;">
                            <div style="color:${statusColor}; font-weight:bold;">${t.drivesReady}/${t.maxBuffer}</div>
                            <div style="color:var(--item-desc-color); font-size:9px;">${t.isBufferFull ? 'FULL' : `${t.nextDriveIn} SD`}</div>
                        </div>
                    </div>
                `;
            });
        }

        const focused = selectedId ? probes.find(p => p.id === selectedId) : null;

        if (focused) {
            const safeId = _probeEscapeJsArg(focused.id);
            const safeColor = _probeSafeColor(focused.env.color);
            const atProbe = typeof playerX !== 'undefined' && playerX === focused.x && playerY === focused.y;
            detailEl.innerHTML = `
                <div style="padding:16px; text-align:center;">
                    <div style="font-size:44px; margin-bottom:8px; filter: drop-shadow(0 0 12px ${safeColor});">📡</div>
                    <h3 style="color:${safeColor}; margin:0 0 6px 0;">${_probeEscapeHtml(focused.name.toUpperCase())}</h3>
                    <div style="font-size:11px; color:var(--item-desc-color); margin-bottom:14px;">${_probeEscapeHtml(focused.env.label)} (${Math.round(focused.env.rateMult * 100)}% Yield)</div>
                    <div class="trade-math-area" style="text-align:left; font-size:12px;">
                        <div class="trade-stat-row"><span>Coordinates:</span> <span style="color:var(--accent-color); font-weight:bold;">[${focused.x}, ${-focused.y}] (${focused.distance}u ${focused.bearing})</span></div>
                        <div class="trade-stat-row"><span>Ready Drives:</span> <span style="color:${focused.isBufferFull ? 'var(--gold-text)' : 'var(--success)'}; font-weight:bold;">${focused.drivesReady} / ${focused.maxBuffer} (~${_probeFormat(focused.estValue)}c)</span></div>
                        <div class="trade-stat-row"><span>Cycle Rate:</span> <span style="color:var(--text-color);">${focused.sdPerDrive} SD / Drive</span></div>
                        <div class="trade-stat-row"><span>Next Drive:</span> <span style="color:var(--warning);">${focused.isBufferFull ? 'BUFFER FULL' : `~${focused.nextDriveIn} SD`}</span></div>
                    </div>
                </div>
            `;
            actionsEl.innerHTML = `
                ${atProbe ? `<button class="action-button" style="border-color:var(--success); color:var(--success);" onclick="ProbeUtils.harvestProbeBuffer('${safeId}', false)">💾 DOWNLOAD BUFFER HERE</button>` : ''}
                <button class="action-button" style="border-color:var(--accent-color); color:var(--accent-color);" onclick="ProbeUtils.plotVectorToProbe('${safeId}')">📍 PLOT COURSE VECTOR TO LOG</button>
                <button class="action-button" onclick="ProbeUtils.renameProbe('${safeId}', false)">✏️ RENAME PROBE</button>
                <button class="action-button danger-btn" onclick="ProbeUtils.decommissionProbe('${safeId}')">💥 REMOTE DECOMMISSION</button>
                <button class="action-button" style="border-color:#888; color:#888;" onclick="closeGenericModal()">CLOSE NETWORK</button>
            `;
        } else {
            const localColor = _probeSafeColor(localSite.env.color);
            detailEl.innerHTML = `
                <div style="padding:16px; text-align:center;">
                    <div style="font-size:44px; margin-bottom:8px;">📡</div>
                    <h3 style="color:var(--accent-color); margin:0 0 10px 0;">CYGNUS TELEMETRY NETWORK</h3>

                    <div class="trade-math-area" style="text-align:left; font-size:12px; margin-bottom:12px;">
                        <div style="font-size:9px; color:var(--accent-color); letter-spacing:1.5px; font-weight:bold; margin-bottom:6px; border-bottom:1px solid var(--border-color); padding-bottom:4px;">LOCAL DEPLOYMENT SITE [${localSite.x}, ${-localSite.y}]</div>
                        <div class="trade-stat-row"><span>Environment:</span> <span style="color:${localColor}; font-weight:bold;">${_probeEscapeHtml(localSite.env.label)}</span></div>
                        <div class="trade-stat-row"><span>Effective Speed:</span> <span style="color:var(--success); font-weight:bold;">${localSite.effectiveRatePct}% (${localSite.sdPerDrive} SD/Drive)</span></div>
                        <div class="trade-stat-row" style="margin-top:6px; border-top:1px dashed var(--border-color); padding-top:6px;">
                            <span>Network Est. Haul:</span>
                            <span style="color:var(--gold-text); font-weight:bold;">~${_probeFormat(totalEstValue)}c (${totalDrives} Drives)</span>
                        </div>
                        <div class="trade-stat-row"><span>Career Harvested:</span> <span style="color:var(--text-color);">${ledger.drivesHarvested || 0} Drives</span></div>
                    </div>

                    <p style="font-size:11px; color:var(--item-desc-color); line-height:1.55; text-align:left; background:var(--surface-1); padding:10px; border-left:2px solid var(--accent-color); margin:0;">
                        Deploy probes within 2 tiles of <b>Precursor Sites</b> (175%), <b>Black Holes</b> (160%), <b>Anomalies/Wormholes</b> (145%), <b>Radiation Belts</b> (135%), <b>Stars</b> (130%), or <b>Nebulae</b> (120%) for maximum drive yields.
                    </p>
                </div>
            `;
            actionsEl.innerHTML = `
                ${localSite.canDeployHere ? `<button class="action-button" style="border-color:var(--success); color:var(--success);" onclick="if(deployProbe()) ProbeUtils.openProbeNetworkModal();">📡 DEPLOY PROBE AT CURRENT COORDS</button>` : ''}
                <button class="action-button" onclick="closeGenericModal()">CLOSE NETWORK</button>
            `;
        }
    }

    // ==========================================
    // --- BUFFER-FULL COMMS NOTIFICATION ---
    // ==========================================

    if (typeof GameBus !== 'undefined' && !window._probesTickRegistered) {
        window._probesTickRegistered = true;
        GameBus.on('TICK_PROCESSED', (tick) => {
            if (!tick || tick.interrupt || !Array.isArray(window.activeProbes) || window.activeProbes.length === 0) return;

            const nowDate = typeof currentGameDate !== 'undefined' ? currentGameDate : 0;
            if (nowDate < _lastProbeTickDate) _lastProbeTickDate = nowDate;
            if ((nowDate - _lastProbeTickDate) < 0.25) return;
            _lastProbeTickDate = nowDate;

            for (let i = 0; i < window.activeProbes.length; i++) {
                const probe = window.activeProbes[i];
                if (!probe || probe.fullNotified) continue;
                const t = getProbeTelemetry(probe);
                if (t && t.isBufferFull) {
                    probe.fullNotified = true;
                    if (typeof logMessage === 'function') {
                        logMessage(`<span style="color:var(--gold-text)">[ PROBE NETWORK ]</span> <b>${_probeEscapeHtml(t.name)}</b> at [${t.x}, ${-t.y}] reached 100% buffer capacity (${t.drivesReady}/${t.maxBuffer} Drives ready for harvest)!`);
                    }
                }
            }
        });
    }

    // ==========================================
    // --- COMBAT INTERCEPTION & EXPORTS ---
    // ==========================================

    if (typeof window.startCombat === 'function' && !window._originalStartCombatForProbes) {
        window._originalStartCombatForProbes = window.startCombat;

        window.startCombat = function(specificEnemyEntity = null) {
            if (specificEnemyEntity && specificEnemyEntity.isProbe) {
                _openOnSiteProbeModal(specificEnemyEntity);
                return;
            }
            return window._originalStartCombatForProbes.apply(this, arguments);
        };
    }

    window.deployProbe = deployProbe;
    window.ProbeUtils = {
        getActiveProbes: () => window.activeProbes.map((p, idx) => getProbeTelemetry(_hydrateProbe(p, idx))).filter(Boolean),
        getProbeTelemetry,
        getEnvironmentProfile,
        getEnvironmentCatalog: () => Object.values(PROBE_ENVIRONMENTS),
        previewCurrentLocation,
        plotVectorToProbe,
        syncMapMarkers,
        harvestProbeBuffer,
        renameProbe,
        decommissionProbe,
        openProbeNetworkModal,
        getCareerStats: () => ({ ..._getProbeLedger() }),
        getNetworkStats: () => {
            const list = window.activeProbes.map((p, idx) => getProbeTelemetry(_hydrateProbe(p, idx))).filter(Boolean);
            return {
                active: list.length,
                max: MAX_ACTIVE_PROBES,
                totalDrivesReady: list.reduce((s, p) => s + p.drivesReady, 0),
                totalEstValue: list.reduce((s, p) => s + p.estValue, 0),
                fullCount: list.filter(p => p.isBufferFull).length
            };
        },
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
