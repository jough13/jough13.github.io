// --- START OF FILE anomalies.js ---

// ==========================================
// --- ANOMALY CONTAINMENT MINIGAME (V2) ---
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
        }
    ];

    const CHANNEL_LABELS = ['PHASE VARIANCE', 'AMPLITUDE MODULATION', 'HARMONIC FREQUENCY'];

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

    function _getSubtypeObj(subtypeId) {
        return ANOMALY_SUBTYPES.find(s => s.id === subtypeId) || ANOMALY_SUBTYPES[0];
    }

    function _getChannelFeedback(targetVal, guessVal) {
        const diff = targetVal - guessVal; // positive => guess is too low
        const absDiff = Math.abs(diff);
        if (absDiff <= 4) return { text: "✓ LOCKED", color: "var(--success)" };
        if (absDiff <= 12) {
            return diff > 0
                ? { text: "▲ SLIGHTLY LOW", color: "var(--gold-text)" }
                : { text: "▼ SLIGHTLY HIGH", color: "var(--gold-text)" };
        }
        return diff > 0
            ? { text: "▲▲ TOO LOW", color: "var(--danger)" }
            : { text: "▼▼ TOO HIGH", color: "var(--danger)" };
    }

    function _getMaxStabilityForNewAnomaly() {
        const hasBonus = _anomHasPerk('ANOMALY_TUNER') ||
            _anomHasPerk('LONG_RANGE_SENSORS') ||
            (typeof hasCrewPerk === 'function' && hasCrewPerk('ASTROMETRICS'));
        return hasBonus ? 5 : 4;
    }

    // ==========================================
    // --- CORE MINIGAME FLOW ---
    // ==========================================

    function handleAnomalyEncounter(anomalyObject) {
        // Safety net: ensure anomalyObject is always a mutable tile object, never a '.' string
        if (!anomalyObject || typeof anomalyObject !== 'object') {
            if (typeof updateWorldState === 'function') {
                updateWorldState(playerX, playerY, { char: '?', type: 'anomaly', studied: false });
            }
            anomalyObject = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : { studied: false };
        }

        if (anomalyObject.studied) {
            if (typeof logMessage === 'function') {
                logMessage("Scanners show this phenomenon has already dissipated.");
            }
            return;
        }

        // 1. Initialize persistent puzzle data on the tile if it's new
        if (!Array.isArray(anomalyObject.anomalyTargets) || anomalyObject.anomalyTargets.length < 3) {
            const maxStab = _getMaxStabilityForNewAnomaly();
            const chosenSubtype = ANOMALY_SUBTYPES[Math.floor(Math.random() * ANOMALY_SUBTYPES.length)];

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

            if (typeof updateWorldState === 'function') {
                updateWorldState(playerX, playerY, {
                    anomalyTargets: anomalyObject.anomalyTargets,
                    maxStability: maxStab,
                    stability: maxStab,
                    lastResonance: 0,
                    savedVals: [50, 50, 50],
                    anomalySubtype: chosenSubtype.id,
                    testHistory: [],
                    lastHints: null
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

        if (typeof openGenericModal === 'function') openGenericModal("ANOMALY CONTAINMENT FIELD");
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
        const maxStab = anomalyContext.maxStability || 4;
        const curStab = Math.max(0, tile.stability || 0);

        const historyHtml = anomalyContext.testHistory.length > 0
            ? `
                <div style="margin-top:16px; background:rgba(0,0,0,0.3); border:1px solid var(--border-color); padding:10px; border-radius:4px;">
                    <div style="font-size:10px; color:var(--accent-color); letter-spacing:1px; margin-bottom:6px; font-weight:bold;">RECENT TUNING LOG</div>
                    ${anomalyContext.testHistory.slice(-3).reverse().map(h => `
                        <div style="display:flex; justify-content:space-between; font-size:11px; margin-bottom:3px; color:var(--item-desc-color);">
                            <span>[${h.vals.join(' / ')}]</span>
                            <span style="color:${h.res >= 85 ? 'var(--success)' : 'var(--warning)'}; font-weight:bold;">${h.res.toFixed(1)}%</span>
                        </div>
                    `).join('')}
                </div>
            `
            : '';

        // 1. Left Panel: Classification, Stability Bars, History & Rules
        listEl.innerHTML = `
            <div style="padding:15px;">
                <div style="font-size:10px; color:${subtype.color}; letter-spacing:2px; font-weight:bold; margin-bottom:4px;">CLASSIFICATION</div>
                <h3 style="color:${subtype.color}; margin:0 0 8px 0; letter-spacing: 1px;">${_anomEscapeHtml(subtype.name.toUpperCase())}</h3>
                <p style="font-size:12px; color:var(--item-desc-color); line-height: 1.5; margin:0 0 16px 0;">${_anomEscapeHtml(subtype.desc)}</p>
                
                <div>
                    <div style="display:flex; justify-content:space-between; color:var(--item-name-color); margin-bottom:6px; font-size:11px; font-weight:bold; letter-spacing:1px;">
                        <span>FIELD STABILITY</span>
                        <span style="color:${curStab <= 1 ? 'var(--danger)' : 'var(--accent-color)'};">${curStab} / ${maxStab}</span>
                    </div>
                    <div style="display:flex; gap:5px;">
                        ${Array(maxStab).fill(0).map((_, i) => `<div style="height:12px; flex:1; border-radius:2px; background:${i < curStab ? (curStab <= 1 ? 'var(--danger)' : 'var(--accent-color)') : '#333'}; box-shadow:${i < curStab ? '0 0 8px rgba(0,224,224,0.4)' : 'none'};"></div>`).join('')}
                    </div>
                </div>

                ${historyHtml}
                
                <div style="margin-top:18px; color:#888; font-size:11px; line-height: 1.6; background: rgba(0,0,0,0.25); padding: 10px; border-left: 2px solid var(--border-color);">
                    &gt; Tune the three harmonic channels.<br>
                    &gt; Click <b>TEST ALIGNMENT</b> for live directional feedback.<br>
                    &gt; Reach <span style="color:var(--success)">85%+ Resonance</span> to extract (<span style="color:var(--gold-text)">98%+</span> for Precursor bonus).<br>
                    &gt; If stability hits 0 below 85%, the field detonates!
                </div>
            </div>
        `;

        // 2. Right Panel: Resonance Gauge & Per-Channel Sliders + Directional Telemetry
        const resVal = anomalyContext.lastResonance;
        const resColor = resVal >= 98 ? 'var(--gold-text)' : (resVal >= 85 ? 'var(--success)' : 'var(--warning)');

        detailEl.innerHTML = `
            <div style="padding: 15px;">
                <div style="text-align:center; font-size:40px; margin-bottom:12px; animation: spin 10s linear infinite; display: inline-block; width: 100%; filter: drop-shadow(0 0 12px ${subtype.color});">${subtype.icon}</div>
                
                <div style="margin-bottom: 22px; background: rgba(0,0,0,0.3); padding: 14px; border-radius: 8px; border: 1px solid var(--border-color);">
                    <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:8px; font-weight:bold;">
                        <span style="color:var(--text-color)">Current Resonance:</span>
                        <span style="color:${resColor}">${resVal.toFixed(1)}%${resVal >= 98 ? ' ★ PERFECT' : ''}</span>
                    </div>
                    <div style="width:100%; height:18px; background:#111; border:1px solid #444; border-radius:4px; position:relative; overflow:hidden;">
                        <div style="height:100%; width:${Math.min(100, resVal)}%; background:${resColor}; transition: width 0.35s ease-out;"></div>
                        <div style="position:absolute; top:0; left:85%; width:2px; height:100%; background:var(--danger); box-shadow: 0 0 5px red;" title="85% Safe Extraction Threshold"></div>
                    </div>
                </div>

                <div style="display:flex; flex-direction:column; gap:18px;">
                    ${CHANNEL_LABELS.map((label, i) => {
                        const hint = anomalyContext.lastHints && anomalyContext.lastHints[i];
                        const hintHtml = hint
                            ? `<span style="font-size:10px; color:${hint.color}; font-weight:bold; letter-spacing:0.5px;">${hint.text}</span>`
                            : `<span style="font-size:10px; color:#666;">UNTESTED</span>`;
                        return `
                            <div>
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 5px; gap:8px;">
                                    <label style="font-size:11px; color:var(--accent-color); font-weight:bold; letter-spacing:1px;">${label}</label>
                                    <div style="display:flex; align-items:center; gap:10px;">
                                        ${hintHtml}
                                        <span id="anomVal${i}" style="font-size:12px; color:var(--item-name-color); font-weight:bold; min-width:24px; text-align:right;">${anomalyContext.currentVals[i]}</span>
                                    </div>
                                </div>
                                <input type="range" id="anomSlider${i}" min="0" max="100" value="${anomalyContext.currentVals[i]}" 
                                    style="width:100%; accent-color: ${subtype.color}; cursor: pointer;"
                                    oninput="document.getElementById('anomVal${i}').textContent = this.value; if(anomalyContext) anomalyContext.currentVals[${i}] = parseInt(this.value, 10) || 0;">
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;

        const canExtract = anomalyContext.lastResonance >= 85;

        // 3. Actions
        actionsEl.innerHTML = `
            <button class="action-button" onclick="testAnomalyAlignment()" style="border-color:var(--warning); color:var(--warning);" ${curStab <= 0 ? 'disabled' : ''}>TEST ALIGNMENT (${curStab} LEFT)</button>
            <button class="action-button" onclick="extractAnomalyData()" style="border-color:var(--success); color:var(--success); box-shadow: ${canExtract ? '0 0 15px rgba(0,255,0,0.2)' : 'none'};" ${!canExtract ? 'disabled' : ''}>EXTRACT DATA${canExtract ? ` (${resVal.toFixed(1)}%)` : ''}</button>
            <button class="action-button danger-btn" onclick="abortAnomaly()">ABORT</button>
        `;
    }

    function testAnomalyAlignment() {
        if (!anomalyContext || !anomalyContext.tile || anomalyContext.tile.stability <= 0) return;

        const tile = anomalyContext.tile;
        const v0 = Math.max(0, Math.min(100, parseInt(anomalyContext.currentVals[0], 10) || 0));
        const v1 = Math.max(0, Math.min(100, parseInt(anomalyContext.currentVals[1], 10) || 0));
        const v2 = Math.max(0, Math.min(100, parseInt(anomalyContext.currentVals[2], 10) || 0));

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

        if (typeof updateWorldState === 'function') {
            updateWorldState(playerX, playerY, {
                anomalyTargets: tile.anomalyTargets,
                maxStability: anomalyContext.maxStability,
                stability: tile.stability,
                lastResonance: resonance,
                savedVals: [v0, v1, v2],
                lastHints: hints,
                testHistory: tile.testHistory,
                anomalySubtype: anomalyContext.subtype ? anomalyContext.subtype.id : "ZERO_POINT_RIFT"
            });
        }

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
        if (!anomalyContext || anomalyContext.lastResonance < 85) return;

        const resonance = anomalyContext.lastResonance;
        const subtype = anomalyContext.subtype || ANOMALY_SUBTYPES[0];
        if (typeof closeGenericModal === 'function') closeGenericModal();

        let xp = 75;
        const items = [];
        let logMsg = `<span style="color:var(--success); font-weight:bold;">[${_anomEscapeHtml(subtype.name.toUpperCase())} CONTAINED]</span> Alignment locked at ${resonance.toFixed(1)}% Resonance!`;

        const hasScavenger = _anomHasPerk('SCAVENGER_PROTOCOL') || (typeof hasCrewPerk === 'function' && hasCrewPerk('SCAVENGER_PROTOCOL'));
        const lootMult = hasScavenger ? 2 : 1;

        if (resonance >= 98) {
            xp += 150;
            items.push({ id: subtype.midDrop || 'VOID_CRYSTALS', qty: 3 * lootMult });
            items.push({ id: subtype.perfectBonus || 'PRECURSOR_CIPHER', qty: 1 * lootMult });
            logMsg += `<br><span style="color:var(--gold-text)">★ PERFECT ALIGNMENT: Rare Precursor yield stabilized!</span>`;
        } else if (resonance >= 90) {
            xp += 50;
            items.push({ id: subtype.midDrop || 'VOID_CRYSTALS', qty: 1 * lootMult });
        }

        if (subtype.fuelBonus && typeof playerFuel !== 'undefined' && typeof MAX_FUEL !== 'undefined') {
            playerFuel = Math.min(MAX_FUEL, Math.round((playerFuel + subtype.fuelBonus) * 10) / 10);
            logMsg += `<br><span style="color:var(--accent-color)">Siphoned +${subtype.fuelBonus} Fuel from the plasma vortex.</span>`;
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

        // GameBus automatically adds XP, checks for level-ups, and refreshes the UI
        if (typeof GameBus !== 'undefined') {
            GameBus.emit('XP_GAINED', xp);
        } else if (typeof playerXP !== 'undefined') {
            playerXP += xp;
            if (typeof checkLevelUp === 'function') checkLevelUp();
        }

        anomalyContext = null;
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    function anomalyDetonates() {
        if (typeof closeGenericModal === 'function') closeGenericModal();

        let dmg = 25 + Math.floor(Math.random() * 25);
        let mitigatedNote = "";
        if (_anomHasPerk('VOID_DIVER')) {
            dmg = Math.max(8, Math.floor(dmg * 0.6));
            mitigatedNote = " (Void Diver mitigated 40% of blast!)";
        }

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

        if (typeof GameBus !== 'undefined') {
            GameBus.emit('HULL_DAMAGED', { amount: dmg, reason: "Vaporized by Anomaly Collapse" });
        } else {
            playerHull -= dmg;
        }

        anomalyContext = null;

        if (typeof playerHull !== 'undefined' && playerHull > 0 && typeof autoSaveGame === 'function') {
            autoSaveGame();
        }
    }

    function abortAnomaly() {
        if (typeof closeGenericModal === 'function') closeGenericModal();
        if (typeof logMessage === 'function') {
            logMessage("Anomaly scan aborted. The field remains unstable at your current alignment.");
        }
        anomalyContext = null;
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
        }
    };
})();

// --- END OF FILE anomalies.js ---
