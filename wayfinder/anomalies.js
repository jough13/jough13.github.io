// --- START OF FILE anomalies.js ---

// ==========================================
// --- ANOMALY CONTAINMENT MINIGAME (V4) ---
// ==========================================

(function initAnomaliesModule() {
    const ANOMALY_SUBTYPES = [
        {
            id: "ZERO_POINT_RIFT",
            name: "Zero-Point Rift",
            icon: "🌀",
            color: "#9933FF",
            desc: "A swirling vacuum-energy fracture bleeding exotic matter into normal space.",
            midDrop: "VOID_CRYSTALS",
            perfectBonus: "PRECURSOR_CIPHER",
            loreKey: "XENO_ANOMALIES"
        },
        {
            id: "CHRONO_SHEAR",
            name: "Chrono-Shear Pocket",
            icon: "⏳",
            color: "#00E0E0",
            desc: "Localized temporal distortion replaying fragmented ship telemetry from decades past.",
            midDrop: "ENCRYPTED_DATA",
            perfectBonus: "PRECURSOR_CIPHER",
            loreKey: "XENO_ANOMALIES"
        },
        {
            id: "GRAVIMETRIC_WELL",
            name: "Gravimetric Micro-Well",
            icon: "⚫",
            color: "#FF66FF",
            desc: "An invisible tidal knot bending starlight and condensing cryogenic quantum fluid.",
            midDrop: "QUANTUM_FLUID",
            perfectBonus: "VOID_CRYSTALS",
            loreKey: "PHENOMENON_BLACK_HOLE"
        },
        {
            id: "HARMONIC_ECHO",
            name: "Subspace Harmonic Echo",
            icon: "💠",
            color: "#40E0D0",
            desc: "A resonant Precursor wave-pocket pulsing in three-part mathematical symmetry.",
            midDrop: "VOID_CRYSTALS",
            perfectBonus: "ENCRYPTED_ENGRAM",
            loreKey: "PRECURSOR_ORIGINS"
        },
        {
            id: "PLASMA_EDDY",
            name: "Ionized Plasma Eddy",
            icon: "⚡",
            color: "#FFAA00",
            desc: "A turbulent magnetic vortex trapping superheated deuterium-tritium filaments.",
            midDrop: "HYDROGEN_3",
            perfectBonus: "VOID_CRYSTALS",
            fuelBonus: 25,
            loreKey: "XENO_ANOMALIES"
        },
        {
            id: "MYCELIAL_SPORE_VORTEX",
            name: "Bioluminescent Spore Rift",
            icon: "🍄",
            color: "#00FFAA",
            desc: "A luminous ribbon of vacuum-adapted mycelial filaments suspended inside a subspace eddy.",
            midDrop: "SENTIENT_MYCELIUM",
            perfectBonus: "XENO_SPORE_VIAL",
            hullBonus: 15,
            loreKey: "LEGEND_SENTIENT_MYCELIUM_NETWORK"
        },
        {
            id: "DARK_MATTER_FILAMENT",
            name: "Dark-Matter Filament",
            icon: "🕸️",
            color: "#7799FF",
            desc: "A hair-thin gravitational thread of unseen mass refracting background starlight into crisp blue arcs.",
            midDrop: "QUANTUM_LENS",
            perfectBonus: "DATA_SINGULARITY",
            shieldRestore: true,
            loreKey: "XENO_ANOMALIES"
        },
        {
            id: "TACHYON_BACKWASH",
            name: "Tachyon Slipstream Eddy",
            icon: "✨",
            color: "#FFEE55",
            desc: "Residual wake of an ancient hyper-velocity transit, humming with faster-than-light Cherenkov echoes.",
            midDrop: "NAVIGATION_CHARTS",
            perfectBonus: "DATA_QUASAR",
            fuelBonus: 20,
            flushHeat: true,
            loreKey: "TECH_FTL_DRIVES"
        },
        {
            id: "SOLAR_FILAMENT_KNOT",
            name: "Coronal Flux Knot",
            icon: "☀️",
            color: "#FF8833",
            desc: "A detached magnetic prominence twisted into a self-sustaining loop of glowing ionized hydrogen.",
            midDrop: "CYGNUS_STAR_PLATE",
            perfectBonus: "DATA_SUPERNOVA",
            fuelBonus: 30,
            loreKey: "PHENOMENON_STAR"
        },
        {
            id: "DERELICT_DATA_GHOST",
            name: "Subspace Memory Echo",
            icon: "📼",
            color: "#88CCFF",
            desc: "A standing electromagnetic mirage replaying compressed black-box telemetry from lost frontier hulls.",
            midDrop: "DERELICT_BLACK_BOX",
            perfectBonus: "ANCIENT_ARCHIVE",
            loreKey: "XENO_DERELICTS"
        },
        {
            id: "PRECURSOR_PHASE_KNOT",
            name: "Precursor Phase-Knot",
            icon: "🔮",
            color: "#DDA0DD",
            desc: "A rare deep-rim geometric fold where matter flickers across multiple quantum states simultaneously.",
            minDistance: 250,
            midDrop: "PHASE_SHIFTED_ALLOY",
            perfectBonus: "PRECURSOR_STAR_MAP_FRAGMENT",
            loreKey: "TECH_PHASE_SHIFT_ALLOY"
        },
        {
            id: "SILENTIUM_STATIC_WELL",
            name: "Silentium Null-Pocket",
            icon: "🌌",
            color: "#66AAFF",
            desc: "An uncanny starless void-well bordering the Silentium Expanse where background radiation falls completely silent.",
            minDistance: 350,
            midDrop: "VOID_CRYSTALS",
            perfectBonus: "PRECURSOR_DATACUBE",
            shieldRestore: true,
            flushHeat: true,
            loreKey: "REGION_SILENTIUM_EXPANSE"
        }
    ];

    const CHANNEL_LABELS = ['PHASE VARIANCE', 'AMPLITUDE MODULATION', 'HARMONIC FREQUENCY'];

    let _scopeRafId = null;
    let _anomKeyHandler = null;

    // ==========================================
    // --- INTERNAL HELPERS ---
    // ==========================================

    function _anomEscapeHtml(value) {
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

    function _anomHasPerk(perkId) {
        if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
        if (typeof playerPerks === 'undefined' || !playerPerks) return false;
        if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
        if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
        return false;
    }

    function _isLightMode() {
        return Boolean(document.body && document.body.classList.contains('light-mode'));
    }

    function _anomSafeColor(rawColor) {
        const col = rawColor || '#9933FF';
        if (!_isLightMode()) return col;
        const up = String(col).toUpperCase();
        if (up === '#00E0E0' || up === '#40E0D0' || up === '#88CCFF' || up === '#66AAFF') return '#006B7A';
        if (up === '#00FFAA') return '#007744';
        if (up === '#FFEE55' || up === '#FFAA00') return '#9A6200';
        if (up === '#FF8833') return '#B84A00';
        if (up === '#DDA0DD' || up === '#FF66FF' || up === '#9933FF') return '#7B1FA2';
        if (up === '#7799FF') return '#284B99';
        return col;
    }

    function _anomSafeAddCargo(itemId, qty) {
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

    function _getAnomalyLedger() {
        if (typeof worldStateDeltas === 'undefined' || !worldStateDeltas) {
            return { contained: 0, perfectAlignments: 0, detonations: 0, bestResonance: 0, milestone10: false, isUnique: true };
        }
        if (!worldStateDeltas['ANOMALY_CAREER_LEDGER']) {
            worldStateDeltas['ANOMALY_CAREER_LEDGER'] = {
                contained: 0,
                perfectAlignments: 0,
                detonations: 0,
                bestResonance: 0,
                milestone10: false,
                isUnique: true
            };
        }
        worldStateDeltas['ANOMALY_CAREER_LEDGER'].isUnique = true;
        return worldStateDeltas['ANOMALY_CAREER_LEDGER'];
    }

    function _getSubtypeObj(subtypeId) {
        return ANOMALY_SUBTYPES.find(s => s.id === subtypeId) || ANOMALY_SUBTYPES[0];
    }

    function _pickSubtypeForLocation() {
        const px = typeof playerX !== 'undefined' ? playerX : 0;
        const py = typeof playerY !== 'undefined' ? playerY : 0;
        const dist = Math.sqrt((px * px) + (py * py));
        const eligible = ANOMALY_SUBTYPES.filter(s => !s.minDistance || dist >= s.minDistance);
        const pool = eligible.length > 0 ? eligible : ANOMALY_SUBTYPES;
        return pool[Math.floor(Math.random() * pool.length)];
    }

    function _getChannelFeedback(targetVal, guessVal) {
        const diff = targetVal - guessVal; // positive => guess is too low
        const absDiff = Math.abs(diff);
        if (absDiff <= 4) return { text: "✓ LOCKED", color: "var(--success)", locked: true };
        if (absDiff <= 12) {
            return diff > 0
                ? { text: "▲ SLIGHTLY LOW", color: "var(--gold-text)", locked: false }
                : { text: "▼ SLIGHTLY HIGH", color: "var(--gold-text)", locked: false };
        }
        return diff > 0
            ? { text: "▲▲ TOO LOW", color: "var(--danger)", locked: false }
            : { text: "▼▼ TOO HIGH", color: "var(--danger)", locked: false };
    }

    function _getMaxStabilityForNewAnomaly() {
        const hasBonus = _anomHasPerk('ANOMALY_TUNER') ||
            _anomHasPerk('LONG_RANGE_SENSORS') ||
            (typeof hasCrewPerk === 'function' && hasCrewPerk('ASTROMETRICS'));
        return hasBonus ? 5 : 4;
    }

    function _getNextUnlockedChannelIndex() {
        if (!anomalyContext || !anomalyContext.tile) return 0;
        const targets = anomalyContext.tile.anomalyTargets || [50, 50, 50];
        const vals = anomalyContext.currentVals || [50, 50, 50];
        const hints = anomalyContext.lastHints;

        for (let i = 0; i < 3; i++) {
            const hintLocked = Boolean(hints && hints[i] && (hints[i].locked || String(hints[i].text || '').includes('LOCKED')));
            if (!hintLocked && Math.abs(targets[i] - vals[i]) > 4) {
                return i;
            }
        }
        return 0;
    }

    function _getBestHistoryEntry() {
        if (!anomalyContext || !Array.isArray(anomalyContext.testHistory) || anomalyContext.testHistory.length === 0) {
            return null;
        }
        let best = anomalyContext.testHistory[0];
        for (let i = 1; i < anomalyContext.testHistory.length; i++) {
            if (anomalyContext.testHistory[i].res > best.res) {
                best = anomalyContext.testHistory[i];
            }
        }
        return best;
    }

    function _stopOscilloscopeAndKeys() {
        if (_scopeRafId !== null) {
            cancelAnimationFrame(_scopeRafId);
            _scopeRafId = null;
        }
        if (_anomKeyHandler) {
            document.removeEventListener('keydown', _anomKeyHandler);
            _anomKeyHandler = null;
        }
    }

    function _persistAnomalyTileState() {
        if (!anomalyContext || !anomalyContext.tile) return;
        const tile = anomalyContext.tile;
        tile.savedVals = anomalyContext.currentVals.slice();
        if (typeof updateWorldState === 'function') {
            updateWorldState(playerX, playerY, {
                anomalyTargets: tile.anomalyTargets,
                maxStability: anomalyContext.maxStability,
                stability: tile.stability,
                lastResonance: anomalyContext.lastResonance,
                savedVals: anomalyContext.currentVals.slice(),
                lastHints: anomalyContext.lastHints,
                testHistory: anomalyContext.testHistory.slice(),
                reinforcedUsed: Boolean(tile.reinforcedUsed),
                snapUsed: Boolean(tile.snapUsed),
                anomalySubtype: anomalyContext.subtype ? anomalyContext.subtype.id : "ZERO_POINT_RIFT"
            });
        }
    }

    // Procedural live HTML5 canvas dual-trace harmonic waveform visualizer
    function _startOscilloscope() {
        if (_scopeRafId !== null) {
            cancelAnimationFrame(_scopeRafId);
            _scopeRafId = null;
        }

        const renderWave = (ts) => {
            const modal = document.getElementById('genericModalOverlay');
            const canvas = document.getElementById('anomalyScopeCanvas');
            if (!anomalyContext || !modal || modal.style.display === 'none' || !canvas) {
                _stopOscilloscopeAndKeys();
                return;
            }

            if (document.hidden) {
                _scopeRafId = requestAnimationFrame(renderWave);
                return;
            }

            const ctx = canvas.getContext('2d');
            if (!ctx) {
                _scopeRafId = null;
                return;
            }

            const w = canvas.width;
            const h = canvas.height;
            const midY = h / 2;
            const t = (ts || 0) * 0.003;

            const vals = anomalyContext.currentVals || [50, 50, 50];
            const res = anomalyContext.lastResonance || 0;
            const subtype = anomalyContext.subtype || ANOMALY_SUBTYPES[0];
            const waveColor = res >= 98 ? '#FFD700' : (res >= 85 ? '#00FF88' : (subtype.color || '#00E0E0'));

            // Clear & subtle radar grid
            ctx.fillStyle = '#050510';
            ctx.fillRect(0, 0, w, h);

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, midY);
            ctx.lineTo(w, midY);
            for (let gx = 40; gx < w; gx += 40) {
                ctx.moveTo(gx, 0);
                ctx.lineTo(gx, h);
            }
            ctx.stroke();

            // User's live tuning wave (Phase = vals[0], Amplitude = vals[1], Frequency = vals[2])
            const phase = (vals[0] / 100) * Math.PI * 2;
            const amp = 6 + (vals[1] / 100) * (midY - 10);
            const freq = 0.015 + (vals[2] / 100) * 0.065;
            const jitter = Math.max(0, (100 - res) / 100) * 5.5;

            // Faint secondary harmonic carrier trace (tightens as resonance climbs)
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            const offsetPhase = (1 - Math.min(1, res / 100)) * 1.4;
            for (let x = 0; x <= w; x += 4) {
                const y = midY + Math.sin(x * freq + phase + offsetPhase + t) * (amp * 0.82);
                if (x === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.restore();

            // Primary signal wave
            ctx.save();
            ctx.strokeStyle = waveColor;
            ctx.lineWidth = 2;
            ctx.shadowBlur = 8;
            ctx.shadowColor = waveColor;
            ctx.beginPath();

            for (let x = 0; x <= w; x += 3) {
                const noise = jitter > 0.2 ? (Math.sin(x * 0.37 + t * 5.2) * jitter) : 0;
                const y = midY + Math.sin(x * freq + phase + t) * amp + noise;
                if (x === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.restore();

            // Corner HUD telemetry stamp
            ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
            ctx.font = '9px monospace';
            ctx.fillText(`RES ${res.toFixed(0)}%`, 6, 11);

            _scopeRafId = requestAnimationFrame(renderWave);
        };

        _scopeRafId = requestAnimationFrame(renderWave);
    }

    // ==========================================
    // --- CORE MINIGAME FLOW ---
    // ==========================================

    function handleAnomalyEncounter(anomalyObject, forcedSubtypeId = null) {
        _stopOscilloscopeAndKeys();

        // Safety net: ensure anomalyObject is always a mutable tile object, never a '.' string
        if (!anomalyObject || typeof anomalyObject !== 'object') {
            if (typeof updateWorldState === 'function') {
                updateWorldState(playerX, playerY, { char: '?', type: 'anomaly', studied: false });
            }
            anomalyObject = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : { studied: false };
        }

        if (anomalyObject.studied && !forcedSubtypeId) {
            if (typeof logMessage === 'function') {
                logMessage("Scanners show this phenomenon has already dissipated.");
            }
            return;
        }

        // 1. Initialize persistent puzzle data on the tile if it's new (or forced by dev/quest)
        if (forcedSubtypeId || !Array.isArray(anomalyObject.anomalyTargets) || anomalyObject.anomalyTargets.length < 3) {
            const maxStab = _getMaxStabilityForNewAnomaly();
            const chosenSubtype = forcedSubtypeId ? _getSubtypeObj(forcedSubtypeId) : _pickSubtypeForLocation();

            anomalyObject.studied = false;
            anomalyObject.anomalyTargets = [
                Math.floor(Math.random() * 101),
                Math.floor(Math.random() * 101),
                Math.floor(Math.random() * 101)
            ];
            anomalyObject.maxStability = maxStab;
            anomalyObject.stability = maxStab;
            anomalyObject.lastResonance = 0;
            anomalyObject.savedVals = [50, 50, 50];
            anomalyObject.anomalySubtype = chosenSubtype.id;
            anomalyObject.testHistory = [];
            anomalyObject.lastHints = null;
            anomalyObject.reinforcedUsed = false;
            anomalyObject.snapUsed = false;

            if (typeof updateWorldState === 'function') {
                updateWorldState(playerX, playerY, {
                    studied: false,
                    anomalyTargets: anomalyObject.anomalyTargets,
                    maxStability: maxStab,
                    stability: maxStab,
                    lastResonance: 0,
                    savedVals: [50, 50, 50],
                    anomalySubtype: chosenSubtype.id,
                    testHistory: [],
                    lastHints: null,
                    reinforcedUsed: false,
                    snapUsed: false
                });
            }
            if (typeof autoSaveGame === 'function') autoSaveGame(); // Lock puzzle against rerolling
        }

        const savedResonance = typeof anomalyObject.lastResonance === 'number' ? anomalyObject.lastResonance : 0;
        const maxStab = typeof anomalyObject.maxStability === 'number' ? anomalyObject.maxStability : 4;

        anomalyContext = {
            tile: anomalyObject,
            maxStability: maxStab,
            subtype: _getSubtypeObj(anomalyObject.anomalySubtype),
            currentVals: Array.isArray(anomalyObject.savedVals) ? anomalyObject.savedVals.map(v => parseInt(v, 10) || 0) : [50, 50, 50],
            lastResonance: savedResonance,
            lastHints: Array.isArray(anomalyObject.lastHints) ? anomalyObject.lastHints : null,
            testHistory: Array.isArray(anomalyObject.testHistory) ? anomalyObject.testHistory.slice() : []
        };

        // Unstick any legacy save where stability hit 0 without reaching extraction threshold
        if (anomalyObject.stability <= 0 && savedResonance < 85) {
            anomalyDetonates();
            return;
        }

        if (typeof openGenericModal === 'function') {
            openGenericModal("ANOMALY CONTAINMENT FIELD", "assets/anomaly_banner.png");
        }

        // Bind Enter key for snappy testing / extraction while the containment modal is open
        _anomKeyHandler = (e) => {
            if (!anomalyContext) {
                _stopOscilloscopeAndKeys();
                return;
            }
            const modal = document.getElementById('genericModalOverlay');
            const confirmOverlay = document.getElementById('confirmationOverlay');
            if (!modal || modal.style.display === 'none') {
                _stopOscilloscopeAndKeys();
                return;
            }
            if (confirmOverlay && confirmOverlay.style.display && confirmOverlay.style.display !== 'none') {
                return;
            }
            if (e.key === 'Enter' && !e.repeat) {
                e.preventDefault();
                if (anomalyContext.tile.stability <= 0 && anomalyContext.lastResonance >= 85) {
                    window.extractAnomalyData();
                } else if (anomalyContext.tile.stability > 0) {
                    testAnomalyAlignment();
                }
            }
        };
        document.addEventListener('keydown', _anomKeyHandler);

        renderAnomalyUI();
    }

    function nudgeAnomalyChannel(idx, delta) {
        if (!anomalyContext || idx < 0 || idx > 2) return;
        const nextVal = Math.max(0, Math.min(100, (parseInt(anomalyContext.currentVals[idx], 10) || 0) + delta));
        anomalyContext.currentVals[idx] = nextVal;

        const slider = document.getElementById(`anomSlider${idx}`);
        const readout = document.getElementById(`anomVal${idx}`);
        if (slider) slider.value = String(nextVal);
        if (readout) readout.textContent = String(nextVal);
        if (typeof soundManager !== 'undefined' && typeof soundManager.playUIHover === 'function') {
            soundManager.playUIHover();
        }
    }

    function loadBestAlignment() {
        const best = _getBestHistoryEntry();
        if (!anomalyContext || !best || !Array.isArray(best.vals)) return;

        for (let i = 0; i < 3; i++) {
            const v = Math.max(0, Math.min(100, parseInt(best.vals[i], 10) || 50));
            anomalyContext.currentVals[i] = v;
            const slider = document.getElementById(`anomSlider${i}`);
            const readout = document.getElementById(`anomVal${i}`);
            if (slider) slider.value = String(v);
            if (readout) readout.textContent = String(v);
        }
        if (typeof soundManager !== 'undefined') soundManager.playUIClick();
        if (typeof showToast === 'function') showToast(`LOADED BEST (${best.res.toFixed(1)}%)`, "info");
    }

    function reinforceContainmentField() {
        if (!anomalyContext || !anomalyContext.tile || anomalyContext.tile.reinforcedUsed) return;
        const tile = anomalyContext.tile;

        const hasShields = typeof playerShields !== 'undefined' && playerShields >= 20;
        const hasFuel = typeof playerFuel !== 'undefined' && playerFuel >= 15;
        if (!hasShields && !hasFuel) {
            if (typeof showToast === 'function') showToast("NEED 20 SHIELDS OR 15 FUEL", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }

        if (hasShields) {
            playerShields = Math.max(0, playerShields - 20);
            if (typeof logMessage === 'function') {
                logMessage("<span style='color:var(--accent-color)'>[ CONTAINMENT BOOST ]</span> Diverted 20 Shield energy to stabilize the anomaly (+1 Stability).");
            }
        } else {
            playerFuel = Math.max(0, Math.round((playerFuel - 15) * 10) / 10);
            if (typeof logMessage === 'function') {
                logMessage("<span style='color:var(--warning)'>[ CONTAINMENT BOOST ]</span> Burned 15 Fuel in thruster coils to hold the anomaly steady (+1 Stability).");
            }
        }

        tile.reinforcedUsed = true;
        tile.stability = (tile.stability || 0) + 1;
        anomalyContext.maxStability = Math.max(anomalyContext.maxStability, tile.stability);
        _persistAnomalyTileState();

        if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
        if (typeof showToast === 'function') showToast("CONTAINMENT STABILIZED (+1)", "success");
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
        if (typeof autoSaveGame === 'function') autoSaveGame();
        renderAnomalyUI();
    }

    function snapChannelWithPerk() {
        if (!anomalyContext || !anomalyContext.tile || anomalyContext.tile.snapUsed) return;
        if (!_anomHasPerk('VOID_DIVER') && !_anomHasPerk('ASTROMETRIC_SAVANT')) return;

        const tile = anomalyContext.tile;
        const chIdx = _getNextUnlockedChannelIndex();
        const targetVal = tile.anomalyTargets[chIdx];
        const jitter = Math.floor(Math.random() * 5) - 2; // within ±2 (guaranteed LOCKED)
        const snapped = Math.max(0, Math.min(100, targetVal + jitter));

        anomalyContext.currentVals[chIdx] = snapped;
        if (!Array.isArray(tile.savedVals)) tile.savedVals = [50, 50, 50];
        tile.savedVals[chIdx] = snapped;
        tile.snapUsed = true;

        if (!Array.isArray(anomalyContext.lastHints)) {
            anomalyContext.lastHints = [null, null, null];
        }
        anomalyContext.lastHints[chIdx] = { text: "✓ PERK LOCKED", color: "var(--success)", locked: true };
        tile.lastHints = anomalyContext.lastHints.slice();
        _persistAnomalyTileState();

        if (typeof soundManager !== 'undefined') soundManager.playScan();
        if (typeof showToast === 'function') showToast(`CHANNEL ${chIdx + 1} LOCKED!`, "success");
        if (typeof autoSaveGame === 'function') autoSaveGame();
        renderAnomalyUI();
    }

    function renderAnomalyUI() {
        if (!anomalyContext) return;

        const listEl = document.getElementById('genericModalList');
        const detailEl = document.getElementById('genericDetailContent');
        const actionsEl = document.getElementById('genericModalActions');
        if (!listEl || !detailEl || !actionsEl) return;

        const tile = anomalyContext.tile;
        const subtype = anomalyContext.subtype || ANOMALY_SUBTYPES[0];
        const safeColor = _anomSafeColor(subtype.color);
        const maxStab = anomalyContext.maxStability || 4;
        const curStab = Math.max(0, tile.stability || 0);
        const ledger = _getAnomalyLedger();
        const bestHist = _getBestHistoryEntry();

        const historyHtml = anomalyContext.testHistory.length > 0
            ? `
                <div style="margin-top:14px; background:var(--surface-1); border:1px solid var(--border-color); padding:10px; border-radius:4px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                        <span style="font-size:10px; color:var(--accent-color); letter-spacing:1px; font-weight:bold;">RECENT TUNING LOG</span>
                        ${bestHist ? `<button type="button" class="icon-btn" style="padding:2px 6px; font-size:9px;" onclick="AnomalyUtils.loadBestAlignment()" title="Load highest-resonance slider positions">⟳ LOAD BEST</button>` : ''}
                    </div>
                    ${anomalyContext.testHistory.slice(-3).reverse().map(h => `
                        <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:3px; color:var(--item-desc-color);">
                            <span>[${h.vals.join(' / ')}]</span>
                            <span style="color:${h.res >= 98 ? 'var(--gold-text)' : (h.res >= 85 ? 'var(--success)' : 'var(--warning)')}; font-weight:bold;">${h.res.toFixed(1)}%</span>
                        </div>
                    `).join('')}
                </div>
            `
            : '';

        const midName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[subtype.midDrop]) ? COMMODITIES[subtype.midDrop].name : subtype.midDrop;
        const perfName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[subtype.perfectBonus]) ? COMMODITIES[subtype.perfectBonus].name : subtype.perfectBonus;

        // 1. Left Panel: Classification, Stability Bars, Yield Forecast, History & Rules
        listEl.innerHTML = `
            <div style="padding:15px;">
                <div style="font-size:10px; color:${safeColor}; letter-spacing:2px; font-weight:bold; margin-bottom:4px; display:flex; justify-content:space-between;">
                    <span>CLASSIFICATION</span>
                    <span>CONTAINED: ${ledger.contained || 0}</span>
                </div>
                <h3 style="color:${safeColor}; margin:0 0 8px 0; letter-spacing: 1px;">${_anomEscapeHtml(subtype.name.toUpperCase())}</h3>
                <p style="font-size:12px; color:var(--item-desc-color); line-height: 1.5; margin:0 0 14px 0;">${_anomEscapeHtml(subtype.desc)}</p>
                
                <div>
                    <div style="display:flex; justify-content:space-between; color:var(--item-name-color); margin-bottom:6px; font-size:11px; font-weight:bold; letter-spacing:1px;">
                        <span>FIELD STABILITY</span>
                        <span style="color:${curStab <= 1 ? 'var(--danger)' : 'var(--accent-color)'};">${curStab} / ${maxStab}</span>
                    </div>
                    <div style="display:flex; gap:5px;">
                        ${Array(maxStab).fill(0).map((_, i) => `<div style="height:12px; flex:1; border-radius:2px; background:${i < curStab ? (curStab <= 1 ? 'var(--danger)' : 'var(--accent-color)') : 'var(--border-color)'}; box-shadow:${i < curStab ? '0 0 8px var(--accent-glow)' : 'none'};"></div>`).join('')}
                    </div>
                </div>

                <div class="trade-math-area" style="margin-top:12px; text-align:left; font-size:11px;">
                    <div class="trade-stat-row"><span>85%+ Safe Extract:</span> <span style="color:var(--success); font-weight:bold;">+75 XP + Site Effect</span></div>
                    <div class="trade-stat-row"><span>90%+ Yield:</span> <span style="color:var(--accent-color); font-weight:bold;">${_anomEscapeHtml(midName)}</span></div>
                    <div class="trade-stat-row"><span>98%+ Perfect Bonus:</span> <span style="color:var(--gold-text); font-weight:bold;">${_anomEscapeHtml(perfName)}</span></div>
                </div>

                ${historyHtml}
                
                <div style="margin-top:14px; color:var(--item-desc-color); font-size:11px; line-height: 1.55; background: var(--surface-1); padding: 10px; border-left: 2px solid var(--border-color);">
                    &gt; Tune the three harmonic channels.<br>
                    &gt; Click <b>TEST ALIGNMENT</b> (or press <b>Enter</b>) for live feedback.<br>
                    &gt; Reach <span style="color:var(--success)">85%+ Resonance</span> to extract (<span style="color:var(--gold-text)">98%+</span> for Perfect Bonus).<br>
                    &gt; If stability hits 0 below 85%, the field detonates!
                </div>
            </div>
        `;

        // 2. Right Panel: Live Oscilloscope, Resonance Gauge & Precision Sliders
        const resVal = anomalyContext.lastResonance;
        const resColor = resVal >= 98 ? 'var(--gold-text)' : (resVal >= 85 ? 'var(--success)' : 'var(--warning)');
        const perfBadge = resVal >= 100 ? ' ★ HARMONIC LOCK' : (resVal >= 98 ? ' ★ PERFECT' : '');

        detailEl.innerHTML = `
            <div style="padding: 12px 14px;">
                <div style="display:flex; align-items:center; gap:12px; margin-bottom:12px;">
                    <div style="font-size:32px; animation: spin 10s linear infinite; filter: drop-shadow(0 0 10px ${safeColor}); flex-shrink:0;">${subtype.icon}</div>
                    <canvas id="anomalyScopeCanvas" width="260" height="60" style="flex:1; width:100%; height:60px; border:1px solid ${safeColor}; border-radius:4px; background:#050510;"></canvas>
                </div>
                
                <div style="margin-bottom: 16px; background: var(--surface-1); padding: 12px; border-radius: 6px; border: 1px solid var(--border-color);">
                    <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:6px; font-weight:bold;">
                        <span style="color:var(--text-color)">Current Resonance:</span>
                        <span style="color:${resColor}">${resVal.toFixed(1)}%${perfBadge}</span>
                    </div>
                    <div style="width:100%; height:16px; background:#111; border:1px solid var(--border-color); border-radius:4px; position:relative; overflow:hidden;">
                        <div style="height:100%; width:${Math.min(100, resVal)}%; background:${resColor}; transition: width 0.35s ease-out;"></div>
                        <div style="position:absolute; top:0; left:85%; width:2px; height:100%; background:var(--danger); box-shadow: 0 0 5px red;" title="85% Safe Extraction Threshold"></div>
                    </div>
                </div>

                <div style="display:flex; flex-direction:column; gap:14px;">
                    ${CHANNEL_LABELS.map((label, i) => {
                        const hint = anomalyContext.lastHints && anomalyContext.lastHints[i];
                        const hintHtml = hint
                            ? `<span style="font-size:10px; color:${hint.color}; font-weight:bold; letter-spacing:0.5px;">${hint.text}</span>`
                            : `<span style="font-size:10px; color:#666;">UNTESTED</span>`;
                        return `
                            <div>
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 4px; gap:6px;">
                                    <label style="font-size:10px; color:var(--accent-color); font-weight:bold; letter-spacing:1px;">${label}</label>
                                    <div style="display:flex; align-items:center; gap:8px;">
                                        ${hintHtml}
                                        <span id="anomVal${i}" style="font-size:12px; color:var(--item-name-color); font-weight:bold; min-width:24px; text-align:right;">${anomalyContext.currentVals[i]}</span>
                                    </div>
                                </div>
                                <div style="display:flex; align-items:center; gap:5px;">
                                    <button type="button" class="icon-btn" style="padding:2px 5px; font-size:9px;" onclick="AnomalyUtils.nudgeChannel(${i}, -5)">-5</button>
                                    <button type="button" class="icon-btn" style="padding:2px 5px; font-size:9px;" onclick="AnomalyUtils.nudgeChannel(${i}, -1)">-1</button>
                                    <input type="range" id="anomSlider${i}" min="0" max="100" value="${anomalyContext.currentVals[i]}" 
                                        style="flex:1; accent-color: ${safeColor}; cursor: pointer;"
                                        oninput="document.getElementById('anomVal${i}').textContent = this.value; if(anomalyContext) anomalyContext.currentVals[${i}] = parseInt(this.value, 10) || 0;">
                                    <button type="button" class="icon-btn" style="padding:2px 5px; font-size:9px;" onclick="AnomalyUtils.nudgeChannel(${i}, 1)">+1</button>
                                    <button type="button" class="icon-btn" style="padding:2px 5px; font-size:9px;" onclick="AnomalyUtils.nudgeChannel(${i}, 5)">+5</button>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;

        const canExtract = anomalyContext.lastResonance >= 85;
        const canSnapPerk = (_anomHasPerk('VOID_DIVER') || _anomHasPerk('ASTROMETRIC_SAVANT')) && !tile.snapUsed;
        const nextSnapCh = canSnapPerk ? (_getNextUnlockedChannelIndex() + 1) : 1;
        const canReinforce = !tile.reinforcedUsed && ((typeof playerShields !== 'undefined' && playerShields >= 20) || (typeof playerFuel !== 'undefined' && playerFuel >= 15));
        const reinforceLabel = (typeof playerShields !== 'undefined' && playerShields >= 20)
            ? '⚡ REINFORCE (+1 Stability, -20 Shld)'
            : '⚡ REINFORCE (+1 Stability, -15 Fuel)';

        // 3. Actions
        actionsEl.innerHTML = `
            <button class="action-button" onclick="testAnomalyAlignment()" style="border-color:var(--warning); color:var(--warning);" ${curStab <= 0 ? 'disabled' : ''}>TEST ALIGNMENT (${curStab} LEFT)</button>
            <button class="action-button" onclick="extractAnomalyData()" style="border-color:var(--success); color:var(--success); box-shadow: ${canExtract ? '0 0 15px rgba(0,255,0,0.2)' : 'none'};" ${!canExtract ? 'disabled' : ''}>EXTRACT DATA${canExtract ? ` (${resVal.toFixed(1)}%)` : ''}</button>
            <div style="display:flex; gap:6px; width:100%;">
                ${!tile.reinforcedUsed ? `<button class="action-button" ${canReinforce ? '' : 'disabled'} style="flex:1; margin:0; padding:7px 4px; font-size:10px; border-color:var(--accent-color); color:var(--accent-color);" onclick="AnomalyUtils.reinforceField()">${reinforceLabel}</button>` : ''}
                ${canSnapPerk ? `<button class="action-button" style="flex:1; margin:0; padding:7px 4px; font-size:10px; border-color:${safeColor}; color:${safeColor};" onclick="AnomalyUtils.snapChannel()">🎯 PERK SNAP CH-${nextSnapCh}</button>` : ''}
            </div>
            <button class="action-button danger-btn" style="margin-top:4px;" onclick="abortAnomaly()">ABORT</button>
        `;

        _startOscilloscope();
    }

    function testAnomalyAlignment() {
        if (!anomalyContext || !anomalyContext.tile || anomalyContext.tile.stability <= 0) return;

        const tile = anomalyContext.tile;
        const v0 = Math.max(0, Math.min(100, parseInt(anomalyContext.currentVals[0], 10) || 0));
        const v1 = Math.max(0, Math.min(100, parseInt(anomalyContext.currentVals[1], 10) || 0));
        const v2 = Math.max(0, Math.min(100, parseInt(anomalyContext.currentVals[2], 10) || 0));

        // Guard against accidental double-testing identical slider values and wasting Stability
        const lastTest = anomalyContext.testHistory.length > 0
            ? anomalyContext.testHistory[anomalyContext.testHistory.length - 1]
            : null;
        if (lastTest && lastTest.vals[0] === v0 && lastTest.vals[1] === v1 && lastTest.vals[2] === v2) {
            if (typeof showToast === 'function') showToast("ADJUST CHANNELS BEFORE RE-TESTING", "warning");
            if (typeof soundManager !== 'undefined') soundManager.playUIHover();
            return;
        }

        const diff0 = Math.abs(tile.anomalyTargets[0] - v0);
        const diff1 = Math.abs(tile.anomalyTargets[1] - v1);
        const diff2 = Math.abs(tile.anomalyTargets[2] - v2);
        const totalDiff = diff0 + diff1 + diff2;

        let resonance = 100 - (totalDiff / 1.5);
        if (resonance < 0) resonance = 0;

        const hints = [
            _getChannelFeedback(tile.anomalyTargets[0], v0),
            _getChannelFeedback(tile.anomalyTargets[1], v1),
            _getChannelFeedback(tile.anomalyTargets[2], v2)
        ];

        anomalyContext.lastResonance = resonance;
        anomalyContext.lastHints = hints;
        anomalyContext.testHistory.push({ vals: [v0, v1, v2], res: resonance });
        if (anomalyContext.testHistory.length > 6) anomalyContext.testHistory.shift();

        tile.lastResonance = resonance;
        tile.savedVals = [v0, v1, v2];
        tile.lastHints = hints;
        tile.testHistory = anomalyContext.testHistory.slice();
        tile.stability--;

        _persistAnomalyTileState();

        if (typeof soundManager !== 'undefined') {
            if (resonance >= 85 && typeof soundManager.playSuccessChime === 'function') soundManager.playSuccessChime();
            else soundManager.playUIHover();
        }
        if (typeof autoSaveGame === 'function') autoSaveGame();

        if (tile.stability <= 0 && resonance < 85) {
            anomalyDetonates();
        } else {
            renderAnomalyUI();
        }
    }

    function extractAnomalyData() {
        if (!anomalyContext || !anomalyContext.tile || anomalyContext.tile.studied || anomalyContext.lastResonance < 85) return;

        const resonance = anomalyContext.lastResonance;
        const subtype = anomalyContext.subtype || ANOMALY_SUBTYPES[0];
        anomalyContext.tile.studied = true;

        _stopOscilloscopeAndKeys();
        if (typeof closeGenericModal === 'function') closeGenericModal();

        let xp = 75;
        const items = [];
        let logMsg = `<span style="color:var(--success); font-weight:bold;">[${_anomEscapeHtml(subtype.name.toUpperCase())} CONTAINED]</span> Alignment locked at ${resonance.toFixed(1)}% Resonance!`;

        const hasScavenger = _anomHasPerk('SCAVENGER_PROTOCOL') || (typeof hasCrewPerk === 'function' && hasCrewPerk('SCAVENGER_PROTOCOL'));
        const lootMult = hasScavenger ? 2 : 1;
        const ledger = _getAnomalyLedger();
        ledger.contained = (ledger.contained || 0) + 1;
        ledger.bestResonance = Math.max(ledger.bestResonance || 0, parseFloat(resonance.toFixed(1)));

        if (ledger.contained >= 10 && !ledger.milestone10) {
            ledger.milestone10 = true;
            if (typeof addMilestone === 'function') {
                addMilestone("Subspace Harmonics Specialist: Safely contained and extracted 10 spatial anomalies across the frontier.");
            }
        }

        if (resonance >= 98) {
            xp += 150;
            ledger.perfectAlignments = (ledger.perfectAlignments || 0) + 1;
            items.push({ id: subtype.midDrop || 'VOID_CRYSTALS', qty: 3 * lootMult });
            items.push({ id: subtype.perfectBonus || 'PRECURSOR_CIPHER', qty: 1 * lootMult });
            logMsg += `<br><span style="color:var(--gold-text)">★ PERFECT ALIGNMENT: Rare Precursor yield stabilized!</span>`;
            if (ledger.perfectAlignments === 1 && typeof addMilestone === 'function') {
                addMilestone(`Achieved 98%+ Perfect Harmonic Alignment inside a ${subtype.name}.`);
            }
        } else if (resonance >= 90) {
            xp += 50;
            items.push({ id: subtype.midDrop || 'VOID_CRYSTALS', qty: 1 * lootMult });
        }

        // Subtype-specific environmental bonus effects
        if (subtype.fuelBonus && typeof playerFuel !== 'undefined' && typeof MAX_FUEL !== 'undefined') {
            playerFuel = Math.min(MAX_FUEL, Math.round((playerFuel + subtype.fuelBonus) * 10) / 10);
            logMsg += `<br><span style="color:var(--accent-color)">Siphoned +${subtype.fuelBonus} Fuel from the vortex.</span>`;
        }
        if (subtype.hullBonus && typeof playerHull !== 'undefined' && typeof MAX_PLAYER_HULL !== 'undefined') {
            playerHull = Math.min(MAX_PLAYER_HULL, Math.round((playerHull + subtype.hullBonus) * 10) / 10);
            logMsg += `<br><span style="color:var(--success)">Bio-resins knitted +${subtype.hullBonus} Hull Integrity.</span>`;
        }
        if (subtype.shieldRestore && typeof MAX_SHIELDS !== 'undefined') {
            playerShields = Math.max(playerShields, MAX_SHIELDS);
            logMsg += `<br><span style="color:var(--accent-color)">Gravitational lensing harmonized Shields to 100%.</span>`;
        }
        if (subtype.flushHeat && typeof stealthHeat !== 'undefined') {
            stealthHeat = 0;
            logMsg += `<br><span style="color:#66DDFF">Tachyon wash flushed reactor Stealth Heat to 0.</span>`;
        }

        logMsg += `<br>Gained <b>+${xp} XP</b>.`;

        // Award items with weight-safe partial cargo clamping
        items.forEach(item => {
            if (typeof COMMODITIES === 'undefined' || !COMMODITIES[item.id]) return;
            const actualAdded = _anomSafeAddCargo(item.id, item.qty);
            const itemName = COMMODITIES[item.id].name;
            if (actualAdded > 0) {
                logMsg += `<br>Extracted: <b>${actualAdded}x ${_anomEscapeHtml(itemName)}</b>${actualAdded < item.qty ? ' (hold full, left remainder)' : ''}`;
            } else {
                logMsg += `<br><span style="color:var(--warning)">Extracted ${_anomEscapeHtml(itemName)}, but cargo hold is full!</span>`;
            }
        });

        if (typeof updateWorldState === 'function') {
            updateWorldState(playerX, playerY, {
                studied: true,
                lastInteraction: typeof currentGameDate !== 'undefined' ? currentGameDate : 0
            });
        }
        if (typeof advanceGameTime === 'function') advanceGameTime(0.15);
        if (typeof unlockLoreEntry === 'function') {
            unlockLoreEntry("XENO_ANOMALIES");
            if (subtype.loreKey) unlockLoreEntry(subtype.loreKey);
        }

        // Mission Tracking Hook (syncs both survey_0 and scan_object_0)
        if (typeof playerActiveMission !== 'undefined' && playerActiveMission && playerActiveMission.type === "SURVEY" && !playerActiveMission.isComplete) {
            const progress = playerActiveMission.progress && (playerActiveMission.progress.survey_0 || playerActiveMission.progress.scan_object_0);
            if (progress && !progress.complete) {
                progress.scanned = true;
                progress.complete = true;
                if (typeof checkMissionObjectiveCompletion === 'function') checkMissionObjectiveCompletion();
                if (typeof renderMissionTracker === 'function') renderMissionTracker();
            }
        }

        if (typeof logMessage === 'function') logMessage(logMsg);
        if (typeof showToast === 'function') showToast("ANOMALY HARVESTED", "success");
        if (typeof soundManager !== 'undefined') soundManager.playGain();

        anomalyContext = null;

        // GameBus automatically adds XP, checks for level-ups, and refreshes the UI
        if (typeof GameBus !== 'undefined') {
            GameBus.emit('XP_GAINED', xp);
        } else if (typeof playerXP !== 'undefined') {
            playerXP += xp;
            if (typeof checkLevelUp === 'function') checkLevelUp();
        }

        if (typeof currentGameState === 'undefined' || currentGameState === 'galactic_map') {
            if (typeof handleInteraction === 'function') handleInteraction();
            if (typeof render === 'function') render();
        }
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    function anomalyDetonates() {
        if (anomalyContext && anomalyContext.tile) {
            anomalyContext.tile.studied = true;
        }
        _stopOscilloscopeAndKeys();
        if (typeof closeGenericModal === 'function') closeGenericModal();

        let dmg = 25 + Math.floor(Math.random() * 25);
        let mitigatedNote = "";
        if (_anomHasPerk('VOID_DIVER')) {
            dmg = Math.max(8, Math.floor(dmg * 0.6));
            mitigatedNote = " (Void Diver mitigated 40% of blast!)";
        }

        const ledger = _getAnomalyLedger();
        ledger.detonations = (ledger.detonations || 0) + 1;

        if (typeof updateWorldState === 'function') {
            updateWorldState(playerX, playerY, {
                studied: true,
                lastInteraction: typeof currentGameDate !== 'undefined' ? currentGameDate : 0
            });
        }
        if (typeof advanceGameTime === 'function') advanceGameTime(0.15);

        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:var(--danger); font-weight:bold;">CONTAINMENT FAILURE! Anomaly collapses violently!</span><br>Hull takes ${dmg} damage!${mitigatedNote}`);
        }
        if (typeof showToast === 'function') showToast("ANOMALY DETONATION", "error");
        if (typeof soundManager !== 'undefined' && typeof soundManager.playExplosion === 'function') {
            soundManager.playExplosion();
        }

        anomalyContext = null;

        if (typeof GameBus !== 'undefined') {
            GameBus.emit('HULL_DAMAGED', { amount: dmg, reason: "Vaporized by Anomaly Collapse" });
        } else {
            playerHull -= dmg;
            if (playerHull <= 0 && typeof triggerGameOver === 'function') {
                triggerGameOver("Vaporized by Anomaly Collapse");
                return;
            }
        }

        if (typeof playerHull !== 'undefined' && playerHull > 0) {
            if (typeof currentGameState === 'undefined' || currentGameState === 'galactic_map') {
                if (typeof handleInteraction === 'function') handleInteraction();
                if (typeof render === 'function') render();
            }
            if (typeof autoSaveGame === 'function') autoSaveGame();
        }
    }

    function abortAnomaly() {
        if (anomalyContext && anomalyContext.tile && !anomalyContext.tile.studied) {
            _persistAnomalyTileState();
        }
        _stopOscilloscopeAndKeys();
        if (typeof closeGenericModal === 'function') closeGenericModal();
        if (typeof logMessage === 'function') {
            logMessage("Anomaly scan aborted. The field remains unstable at your current alignment.");
        }
        anomalyContext = null;
    }

    // Hook closeGenericModal once so closing via X / Escape / Backdrop cleans up rAF, keydown & saves slider state
    function _attachAnomalyCloseHook() {
        if (typeof window.closeGenericModal === 'function' && !window._anomCloseHooked) {
            const origClose = window.closeGenericModal;
            window.closeGenericModal = function() {
                if (typeof anomalyContext !== 'undefined' && anomalyContext && anomalyContext.tile && !anomalyContext.tile.studied) {
                    _persistAnomalyTileState();
                }
                _stopOscilloscopeAndKeys();
                return origClose.apply(this, arguments);
            };
            window._anomCloseHooked = true;
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', _attachAnomalyCloseHook);
    } else {
        _attachAnomalyCloseHook();
    }

    // ==========================================
    // --- GLOBAL & EXPANDABILITY EXPORTS ---
    // ==========================================

    window.handleAnomalyEncounter = handleAnomalyEncounter;
    window.renderAnomalyUI = renderAnomalyUI;
    window.testAnomalyAlignment = testAnomalyAlignment;
    window.extractAnomalyData = extractAnomalyData;
    window.anomalyDetonates = anomalyDetonates;
    window.abortAnomaly = abortAnomaly;

    window.AnomalyUtils = {
        getSubtypes: () => ANOMALY_SUBTYPES.slice(),
        getCareerStats: () => ({ ..._getAnomalyLedger() }),
        nudgeChannel: nudgeAnomalyChannel,
        loadBestAlignment: loadBestAlignment,
        reinforceField: reinforceContainmentField,
        snapChannel: snapChannelWithPerk,
        triggerBySubtype: (subtypeId) => {
            const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
            handleAnomalyEncounter(tile, subtypeId);
        },
        isActive: () => Boolean(typeof anomalyContext !== 'undefined' && anomalyContext),
        registerSubtype: (def) => {
            if (!def || !def.id || !def.name) return false;
            const normalized = {
                icon: "🌀",
                color: "#9933FF",
                desc: "Unclassified spatial phenomenon.",
                midDrop: "VOID_CRYSTALS",
                perfectBonus: "PRECURSOR_CIPHER",
                loreKey: "XENO_ANOMALIES",
                ...def
            };
            const idx = ANOMALY_SUBTYPES.findIndex(s => s.id === normalized.id);
            if (idx !== -1) ANOMALY_SUBTYPES[idx] = normalized;
            else ANOMALY_SUBTYPES.push(normalized);
            return true;
        },
        unregisterSubtype: (id) => {
            const idx = ANOMALY_SUBTYPES.findIndex(s => s.id === id);
            if (idx === -1) return false;
            ANOMALY_SUBTYPES.splice(idx, 1);
            return true;
        }
    };
})();

// --- END OF FILE anomalies.js ---
