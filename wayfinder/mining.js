// --- START OF FILE mining.js ---

// ==========================================
// --- ASTEROID MINING MINI-GAME (V3) ---
// ==========================================

(function initMiningModule() {
    // Flip `requireMiningGear` to `true` via MiningUtils.setRequireGear(true)
    // whenever you want to gate asteroid mining behind dedicated mining hardware!
    const MINING_CONFIG = {
        requireMiningGear: false,
        requireLimpetItem: null // Optional future consumable ID (e.g. 'MINING_DRONE')
    };

    // Dedicated mining hardware & hulls (automatically grant bonuses now, and satisfy requireMiningGear if enabled)
    const MINING_GEAR_BONUSES = {
        ROCK_HOPPER:                 { label: "Rock-Hopper Mining Hull",    isDedicatedRig: true,  yieldMult: 1.30, widthBonus: 8,  dmgReduction: 0.45 },
        WEAPON_FRONTIER_MINING_LASER:{ label: "Heavy Cutter Beam",          isDedicatedRig: true,  yieldMult: 1.25, widthBonus: 8,  dmgReduction: 0.25 },
        UTIL_ORBITAL_EXTRACTOR:      { label: "Orbital Deep-Core Extractor",isDedicatedRig: true,  yieldMult: 1.35, widthBonus: 6,  dmgReduction: 0.20, geodeBonus: 0.20 },
        SCANNER_FRONTIER_PROSPECTOR: { label: "Frontier Prospector Array",  isDedicatedRig: false, yieldMult: 1.10, widthBonus: 7,  rareBonus: 0.10, geodeBonus: 0.10 },
        UTIL_FRONTIER_SALVAGE_RIG:   { label: "Frontier Salvage Rig",       isDedicatedRig: false, yieldMult: 1.15, widthBonus: 3,  dmgReduction: 0.10 }
    };

    // Real-astrophysics inspired asteroid spectral classes
    const ASTEROID_CLASSES = [
        {
            id: "C_TYPE",
            name: "C-Type Carbonaceous",
            icon: "🌑",
            color: "#AAAAAA",
            desc: "Primitive carbon-rich chondrite with brittle fracture planes and trace water ice.",
            widthMod: 4,
            speedMod: 0.90,
            rareTable: ["WATER", "RARE_METALS", "MINERAL_GEODE"]
        },
        {
            id: "S_TYPE",
            name: "S-Type Silicaceous",
            icon: "🪨",
            color: "#FFAA66",
            desc: "Stony nickel-iron silicate body. Reliable bulk ore and occasional rare metal veins.",
            widthMod: 0,
            speedMod: 1.0,
            rareTable: ["RARE_METALS", "PLATINUM_ORE", "MINERAL_GEODE"]
        },
        {
            id: "M_TYPE",
            name: "M-Type Metallic Core",
            icon: "⚙️",
            color: "#FFD700",
            desc: "Dense fragment of a shattered proto-planetary iron core. Tight fault lines, rich Platinum & Gold seams.",
            widthMod: -3,
            speedMod: 1.15,
            rareTable: ["PLATINUM_ORE", "GOLD", "RARE_METALS"]
        },
        {
            id: "I_TYPE",
            name: "I-Type Cryo-Cometary",
            icon: "🧊",
            color: "#66DDFF",
            desc: "Frozen planetesimal laced with pressurized deuterium-tritium pockets and pure water ice.",
            widthMod: 2,
            speedMod: 0.95,
            rareTable: ["HYDROGEN_3", "WATER", "MINERAL_GEODE"]
        },
        {
            id: "X_TYPE",
            name: "X-Type Void-Scarred",
            icon: "🔮",
            color: "#DDA0DD",
            desc: "Anomalous deep-rim rock exhibiting resonant crystal inclusions. Volatile thermal harmonics.",
            widthMod: -4,
            speedMod: 1.22,
            minDistance: 250,
            rareTable: ["VOID_CRYSTALS", "PLATINUM_ORE", "MINERAL_GEODE"]
        }
    ];

    let _miningRafId = null;
    let _lastFrameTs = 0;
    let _modalOpenedAt = 0;
    let _extractionResolved = false;
    let _activeAsteroidClass = ASTEROID_CLASSES[1];
    let _activeRigProfile = null;
    let _activeKeyHandler = null;

    // ==========================================
    // --- INTERNAL HELPERS ---
    // ==========================================

    function _mineEscapeHtml(value) {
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

    function _mineFormat(num) {
        if (typeof formatNumber === 'function') return formatNumber(num);
        return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    function _mineHasPerk(perkId) {
        if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
        if (typeof playerPerks === 'undefined' || !playerPerks) return false;
        if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
        if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
        return false;
    }

    function _mineSafeAddCargo(itemId, qty) {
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

    function _getMiningLedger() {
        if (typeof worldStateDeltas === 'undefined' || !worldStateDeltas) {
            return { asteroidsMined: 0, perfectCuts: 0, totalMineralsExtracted: 0, overloads: 0, milestone10Perfect: false, isUnique: true };
        }
        if (!worldStateDeltas['MINING_LEDGER']) {
            worldStateDeltas['MINING_LEDGER'] = {
                asteroidsMined: 0,
                perfectCuts: 0,
                totalMineralsExtracted: 0,
                overloads: 0,
                milestone10Perfect: false,
                isUnique: true
            };
        }
        const ledger = worldStateDeltas['MINING_LEDGER'];
        ledger.isUnique = true;
        return ledger;
    }

    function _resolveBaseGearKey(key) {
        if (!key || typeof key !== 'string') return key;
        if (MINING_GEAR_BONUSES[key]) return key;
        if (key.startsWith('PROC_')) {
            // Strip PROC_ prefix and trailing _timestamp_rand suffix from procedural R&D modules
            const stripped = key.replace(/^PROC_/, '').replace(/_\d+_\d+$/, '').replace(/_\d+$/, '');
            if (MINING_GEAR_BONUSES[stripped]) return stripped;
        }
        return key;
    }

    function getActiveMiningRig() {
        const rig = {
            hasDedicatedRig: false,
            activeGearNames: [],
            yieldMult: 1.0,
            widthBonus: 0,
            dmgReduction: 0,
            rareBonus: 0,
            geodeBonus: 0
        };

        const checkKey = (rawKey) => {
            const resolved = _resolveBaseGearKey(rawKey);
            const b = resolved && MINING_GEAR_BONUSES[resolved];
            if (!b) return;
            if (b.isDedicatedRig) rig.hasDedicatedRig = true;
            const label = (rawKey !== resolved && typeof COMPONENTS_DATABASE !== 'undefined' && COMPONENTS_DATABASE[rawKey])
                ? COMPONENTS_DATABASE[rawKey].name
                : (b.label || resolved);
            rig.activeGearNames.push(label);
            if (b.yieldMult) rig.yieldMult *= b.yieldMult;
            if (b.widthBonus) rig.widthBonus += b.widthBonus;
            if (b.dmgReduction) rig.dmgReduction = Math.min(0.75, rig.dmgReduction + b.dmgReduction);
            if (b.rareBonus) rig.rareBonus += b.rareBonus;
            if (b.geodeBonus) rig.geodeBonus += b.geodeBonus;
        };

        if (typeof playerShip !== 'undefined' && playerShip) {
            checkKey(playerShip.shipClass);
            if (playerShip.components) {
                Object.values(playerShip.components).forEach(compId => checkKey(compId));
            }
        }

        if (typeof hasCrewPerk === 'function' && hasCrewPerk('ASTROMETRICS')) {
            rig.widthBonus += 10;
            rig.activeGearNames.push("Astrometrics Crew");
        }
        if (_mineHasPerk('DEEP_CORE_MINING')) {
            rig.activeGearNames.push("Deep Core Mining Perk");
        }

        return rig;
    }

    function getAsteroidClassAt(x, y) {
        const dist = Math.sqrt((x * x) + (y * y));
        const eligible = ASTEROID_CLASSES.filter(c => !c.minDistance || dist >= c.minDistance);
        const seed = Math.abs(((x * 73856093) ^ (y * 19349663) ^ (typeof WORLD_SEED !== 'undefined' ? WORLD_SEED : 1337)));
        return eligible[seed % eligible.length] || ASTEROID_CLASSES[1];
    }

    function _stopMiningLoop() {
        if (_miningRafId !== null) {
            cancelAnimationFrame(_miningRafId);
            _miningRafId = null;
        }
        if (typeof miningInterval !== 'undefined' && miningInterval) {
            clearInterval(miningInterval);
            miningInterval = null;
        }
        if (_activeKeyHandler) {
            document.removeEventListener('keydown', _activeKeyHandler, true);
            _activeKeyHandler = null;
        }
    }

    // ==========================================
    // --- CORE MINIGAME ENGINE ---
    // ==========================================

    function startMiningMiniGame() {
        const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
        const ch = typeof getTileChar === 'function' ? getTileChar(tile) : tile;
        const astChar = typeof ASTEROID_CHAR_VAL !== 'undefined' ? ASTEROID_CHAR_VAL : '%';

        if (ch !== astChar) {
            if (typeof showToast === 'function') showToast("NO ASTEROID FIELD HERE", "info");
            if (typeof logMessage === 'function') logMessage("No mineable asteroid field detected at these coordinates.");
            return;
        }

        if (tile && (tile.mined || tile.minedThisVisit)) {
            if (typeof showToast === 'function') showToast("ASTEROID DEPLETED", "info");
            if (typeof logMessage === 'function') {
                logMessage("Scanners show this asteroid has already been stripped bare.", "color:var(--item-desc-color)");
            }
            return;
        }

        _activeRigProfile = getActiveMiningRig();
        _activeAsteroidClass = getAsteroidClassAt(playerX, playerY);

        // Optional Hardware Gate (ready to enable anytime via MiningUtils.setRequireGear(true))
        if (MINING_CONFIG.requireMiningGear && !_activeRigProfile.hasDedicatedRig) {
            if (typeof openGenericModal === 'function') {
                openGenericModal("MINING RIG REQUIRED");
                const listEl = document.getElementById('genericModalList');
                const detailEl = document.getElementById('genericDetailContent');
                const actionsEl = document.getElementById('genericModalActions');
                if (listEl) listEl.innerHTML = '';
                if (detailEl) {
                    detailEl.innerHTML = `
                        <div style="text-align:center; padding:32px 20px;">
                            <div style="font-size:52px; margin-bottom:12px;">⛏️</div>
                            <h3 style="color:var(--warning); margin:0 0 10px 0;">NO MINING HARDWARE DETECTED</h3>
                            <p style="font-size:13px; color:var(--text-color); line-height:1.6; text-align:left; background:rgba(0,0,0,0.35); padding:14px; border-left:3px solid var(--warning);">
                                Standard civilian weapons lack the thermal regulation required to fracture dense asteroid cores. Equip a <b>Heavy Cutter Beam</b>, an <b>Orbital Extractor</b>, or commission a <b>Rock-Hopper</b> mining barge at a station Engineering Bay or Shipyard.
                            </p>
                        </div>
                    `;
                }
                if (actionsEl) {
                    actionsEl.innerHTML = `<button class="action-button" onclick="closeGenericModal()">CLOSE</button>`;
                }
            }
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }

        // Optional Limpet / Consumable Check (ready for future limpet mechanics)
        if (MINING_CONFIG.requireLimpetItem && (typeof playerCargo === 'undefined' || (playerCargo[MINING_CONFIG.requireLimpetItem] || 0) < 1)) {
            const reqName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[MINING_CONFIG.requireLimpetItem])
                ? COMMODITIES[MINING_CONFIG.requireLimpetItem].name
                : MINING_CONFIG.requireLimpetItem;
            if (typeof showToast === 'function') showToast(`REQUIRES 1x ${reqName.toUpperCase()}`, "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }

        if (typeof openGenericModal !== 'function') return;
        openGenericModal("ASTEROID MINING");

        _stopMiningLoop();
        _extractionResolved = false;
        _modalOpenedAt = performance.now();

        // Calculate fault-line width using rig bonuses + asteroid spectral class
        const baseWidth = Math.max(10, Math.min(40, 15 + _activeRigProfile.widthBonus + (_activeAsteroidClass.widthMod || 0)));
        const spotWidth = Math.min(44, Math.floor(Math.random() * 8) + baseWidth);
        const spotStart = Math.floor(Math.random() * (100 - spotWidth));
        const spotEnd = spotStart + spotWidth;
        const bullWidth = Math.max(4, Math.floor(spotWidth * 0.28));
        const bullStart = spotStart + Math.floor((spotWidth - bullWidth) / 2);

        miningSweetSpot = {
            start: spotStart,
            end: spotEnd,
            bullStart: bullStart,
            bullEnd: bullStart + bullWidth
        };

        miningPos = 0;
        miningDir = 1;

        renderMiningUI();

        // Bind Space / Enter to fire the mining laser for crisp keyboard play (with repeat & grace-period guards)
        _activeKeyHandler = (e) => {
            const modal = document.getElementById('genericModalOverlay');
            if (!modal || modal.style.display === 'none') {
                _stopMiningLoop();
                return;
            }
            if (_extractionResolved || e.repeat) return;
            if (e.key === ' ' || e.key === 'Enter') {
                if ((performance.now() - _modalOpenedAt) < 180) return;
                e.preventDefault();
                e.stopPropagation();
                attemptExtraction();
            } else if (e.key === 'Escape') {
                _stopMiningLoop();
            }
        };
        document.addEventListener('keydown', _activeKeyHandler, true);

        // Smooth 60/120fps delta-time animation (~95 units/sec baseline)
        const unitsPerSec = 95 * (_activeAsteroidClass.speedMod || 1.0);
        _lastFrameTs = performance.now();

        const stepCursor = (nowTs) => {
            const modal = document.getElementById('genericModalOverlay');
            const cursor = document.getElementById('miningCursor');
            if (_extractionResolved || !modal || modal.style.display === 'none' || !cursor) {
                _stopMiningLoop();
                return;
            }

            const dt = Math.min(0.08, Math.max(0, (nowTs - _lastFrameTs) / 1000));
            _lastFrameTs = nowTs;

            miningPos += miningDir * unitsPerSec * dt;
            if (miningPos >= 100) {
                miningPos = 100;
                miningDir = -1;
            } else if (miningPos <= 0) {
                miningPos = 0;
                miningDir = 1;
            }

            cursor.style.left = `${miningPos.toFixed(2)}%`;
            _miningRafId = requestAnimationFrame(stepCursor);
        };

        _miningRafId = requestAnimationFrame(stepCursor);
    }

    function renderMiningUI() {
        const detailEl = document.getElementById('genericDetailContent');
        const listEl = document.getElementById('genericModalList');
        const actionsEl = document.getElementById('genericModalActions');
        if (!detailEl || !listEl || !actionsEl) return;

        const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
        const density = tile && typeof tile.density === 'number' ? tile.density : 0.5;
        const densityLabel = density > 0.7 ? "HIGH" : (density > 0.35 ? "MODERATE" : "LOW");
        const spaceLeft = (typeof PLAYER_CARGO_CAPACITY !== 'undefined' ? PLAYER_CARGO_CAPACITY : 50) - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);
        const rig = _activeRigProfile || getActiveMiningRig();
        const ast = _activeAsteroidClass || ASTEROID_CLASSES[1];
        const ledger = _getMiningLedger();

        listEl.innerHTML = `
            <div style="padding: 18px; text-align:center;">
                <div style="font-size: 52px; margin-bottom: 8px; filter: drop-shadow(0 0 12px ${ast.color});">${ast.icon}</div>
                <div style="font-size:10px; color:${ast.color}; letter-spacing:2px; font-weight:bold; margin-bottom:4px;">SPECTRAL ASSAY</div>
                <h3 style="color:${ast.color}; margin:0 0 8px 0; font-size:15px;">${_mineEscapeHtml(ast.name.toUpperCase())}</h3>
                <p style="color:var(--item-desc-color); font-size:11px; line-height:1.5; text-align:left; background:rgba(0,0,0,0.3); padding:10px; border-left:2px solid ${ast.color}; margin:0 0 12px 0;">
                    ${_mineEscapeHtml(ast.desc)}
                </p>
                <div class="trade-math-area" style="text-align:left; font-size:11px;">
                    <div class="trade-stat-row"><span>Ore Density:</span> <span style="color:var(--gold-text); font-weight:bold;">${densityLabel} (${Math.round(density * 100)}%)</span></div>
                    <div class="trade-stat-row"><span>Hold Space Free:</span> <span style="color:${spaceLeft > 0 ? 'var(--success)' : 'var(--danger)'}; font-weight:bold;">${spaceLeft}t</span></div>
                    <div class="trade-stat-row"><span>Rig Yield Mult:</span> <span style="color:var(--accent-color); font-weight:bold;">${Math.round(rig.yieldMult * 100)}%</span></div>
                    <div class="trade-stat-row" style="margin-top:5px; border-top:1px dashed #333; padding-top:5px;">
                        <span>Mined / Perfect:</span>
                        <span style="color:var(--text-color);">${ledger.asteroidsMined || 0} / <span style="color:var(--gold-text);">${ledger.perfectCuts || 0}</span></span>
                    </div>
                </div>
                ${rig.activeGearNames.length > 0 ? `
                    <div style="margin-top:10px; font-size:10px; color:var(--success); text-align:left;">
                        <b>Active Bonuses:</b> ${_mineEscapeHtml(rig.activeGearNames.join(', '))}
                    </div>
                ` : ''}
            </div>
        `;

        const bullStart = miningSweetSpot.bullStart || miningSweetSpot.start;
        const bullWidth = (miningSweetSpot.bullEnd || miningSweetSpot.end) - bullStart;
        const fullHoldBanner = spaceLeft <= 0
            ? `<div style="margin-bottom:14px; padding:8px 10px; background:rgba(255,170,0,0.12); border:1px solid var(--warning); border-radius:4px; font-size:11px; color:var(--warning); font-weight:bold;">⚠️ CARGO HOLD FULL — Extracted ore will be discarded!</div>`
            : '';

        detailEl.innerHTML = `
            <div style="padding: 28px 20px; text-align:center;">
                <h4 style="color:var(--text-color); margin:0 0 20px 0; letter-spacing: 2px;">LASER PHASE ALIGNMENT</h4>
                ${fullHoldBanner}
                
                <div style="width: 100%; height: 42px; background: #111; border: 2px solid var(--border-color); position: relative; border-radius: 4px; overflow: hidden; box-shadow: inset 0 0 10px #000;">
                    
                    <div style="position: absolute; left: ${miningSweetSpot.start}%; width: ${miningSweetSpot.end - miningSweetSpot.start}%; height: 100%; background: rgba(0, 255, 0, 0.20); border-left: 2px solid var(--success); border-right: 2px solid var(--success);"></div>
                    <div style="position: absolute; left: ${bullStart}%; width: ${bullWidth}%; height: 100%; background: rgba(255, 215, 0, 0.35); border-left: 1px solid var(--gold-text); border-right: 1px solid var(--gold-text);"></div>
                    
                    <div id="miningCursor" style="position: absolute; left: 0%; top: -4px; width: 6px; height: 50px; transform: translateX(-50%); background: var(--danger); box-shadow: 0 0 14px var(--danger); border-radius: 3px; z-index: 10;"></div>
                </div>
                
                <p style="color:var(--item-desc-color); font-size:11px; margin-top:18px; line-height:1.5; font-style:italic;">
                    Press <b style="color:var(--accent-color);">SPACE / ENTER</b> or click <b>FIRE LASER</b> inside the <span style="color:var(--success);">green fault line</span>.<br>
                    Hit the <span style="color:var(--gold-text);">gold center seam</span> for a <b>1.5x Perfect Cut</b>!
                </p>
            </div>
        `;

        actionsEl.innerHTML = `
            <button class="action-button danger-btn" onclick="attemptExtraction()" style="font-weight:bold; font-size: 15px;">🔥 FIRE LASER (SPACE / EXTRACT) 🔥</button>
            <button class="action-button" onclick="cancelMining()">ABORT</button>
        `;
    }

    function attemptExtraction() {
        if (_extractionResolved) return;
        _extractionResolved = true;
        _stopMiningLoop();

        const detailEl = document.getElementById('genericDetailContent');
        const actionsEl = document.getElementById('genericModalActions');
        if (!detailEl || !actionsEl) return;

        // Consume optional limpet item if configured
        if (MINING_CONFIG.requireLimpetItem && typeof playerCargo !== 'undefined' && playerCargo[MINING_CONFIG.requireLimpetItem] > 0) {
            playerCargo[MINING_CONFIG.requireLimpetItem] -= 1;
            if (playerCargo[MINING_CONFIG.requireLimpetItem] <= 0) delete playerCargo[MINING_CONFIG.requireLimpetItem];
        }

        const rig = _activeRigProfile || getActiveMiningRig();
        const ast = _activeAsteroidClass || ASTEROID_CLASSES[1];
        const ledger = _getMiningLedger();
        const hitGreen = miningPos >= miningSweetSpot.start && miningPos <= miningSweetSpot.end;
        const hitBullseye = miningSweetSpot.bullStart !== undefined &&
            miningPos >= miningSweetSpot.bullStart && miningPos <= miningSweetSpot.bullEnd;

        if (hitGreen) {
            const distanceFromCenter = Math.sqrt((playerX * playerX) + (playerY * playerY));
            const richnessMultiplier = 1 + (distanceFromCenter / 1000);
            const tile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
            const density = tile && tile.density ? tile.density : 0.5;

            let baseYield = 5 + Math.floor(Math.random() * 15 * density);
            let yieldAmount = Math.floor(baseYield * richnessMultiplier * rig.yieldMult);

            if (hitBullseye) {
                yieldAmount = Math.floor(yieldAmount * 1.5);
            }

            let isCritical = false;
            if (Math.random() < 0.10) {
                yieldAmount *= 2;
                isCritical = true;
            }

            if (_mineHasPerk('DEEP_CORE_MINING')) {
                yieldAmount += 3;
            }

            if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
            const actualYield = _mineSafeAddCargo('MINERALS', yieldAmount);

            ledger.asteroidsMined = (ledger.asteroidsMined || 0) + 1;
            ledger.totalMineralsExtracted = (ledger.totalMineralsExtracted || 0) + actualYield;
            if (hitBullseye) {
                ledger.perfectCuts = (ledger.perfectCuts || 0) + 1;
                if (ledger.perfectCuts >= 10 && !ledger.milestone10Perfect) {
                    ledger.milestone10Perfect = true;
                    if (typeof addMilestone === 'function') {
                        addMilestone("Master Prospector: Executed 10 Perfect Core Fractures across deep-space asteroid belts.");
                    }
                }
            }

            let lootMessage = "";
            let toastHTML = "<strong>MINING OPERATIONS</strong><br>";

            if (hitBullseye) {
                lootMessage += `<span style="color:var(--gold-text); font-weight:bold;">★ PERFECT CORE FRACTURE (+50% Yield)!</span><br>`;
                toastHTML += `<span style="color:var(--gold-text); font-weight:bold;">★ PERFECT CUT!</span><br>`;
            }
            if (isCritical) {
                lootMessage += `<span style="color:var(--accent-color); font-weight:bold;">CRITICAL VEIN STRUCK (2x)!</span><br>`;
                toastHTML += `<span style="color:var(--accent-color); font-weight:900;">CRITICAL VEIN!</span><br>`;
            }

            if (actualYield > 0) {
                lootMessage += `Extracted <b>${_mineFormat(actualYield)}x Minerals</b>.<br>`;
                toastHTML += `+${_mineFormat(actualYield)} Minerals<br>`;
                if (actualYield < yieldAmount) {
                    lootMessage += `<span style="color:var(--warning);">Cargo full—left ${yieldAmount - actualYield} Minerals behind.</span><br>`;
                }
            } else {
                lootMessage += `<span style="color:var(--danger);">Cargo full. Minerals discarded.</span><br>`;
            }

            // Secondary rare mineral / class-specific drop
            const baseRareChance = 0.08 + rig.rareBonus + (hitBullseye ? 0.25 : 0);
            const bonusFromDensity = density * 0.12;
            const deepSpaceBonus = Math.min(0.20, distanceFromCenter / 5000);

            let rareLootHtml = "";
            let rareXP = 0;

            if (Math.random() < (baseRareChance + bonusFromDensity + deepSpaceBonus)) {
                const validRares = (ast.rareTable || ['RARE_METALS', 'PLATINUM_ORE']).filter(id => typeof COMMODITIES !== 'undefined' && COMMODITIES[id]);
                const resourceId = validRares.length > 0
                    ? validRares[Math.floor(Math.random() * validRares.length)]
                    : 'RARE_METALS';
                const rareYield = 1 + Math.floor(Math.random() * 2);
                const actualRareYield = _mineSafeAddCargo(resourceId, rareYield);

                if (actualRareYield > 0) {
                    const rareName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[resourceId])
                        ? COMMODITIES[resourceId].name
                        : resourceId.replace(/_/g, ' ');
                    rareLootHtml += `<div style="color:var(--gold-text); font-weight:bold; margin-top:8px; text-shadow: 0 0 10px rgba(255,215,0,0.45);">+${actualRareYield}x ${_mineEscapeHtml(rareName)} (${_mineEscapeHtml(ast.id.replace('_', '-'))})</div>`;
                    toastHTML += `<span style="color:#FFFF00">+${actualRareYield} ${_mineEscapeHtml(rareName)}</span><br>`;
                    rareXP += typeof XP_BONUS_RARE_MINERAL !== 'undefined' ? XP_BONUS_RARE_MINERAL : 25;
                }
            }

            // Bonus Crystalline Geode roll on Perfect Cut or with Orbital Extractor / Prospector Array
            if (typeof COMMODITIES !== 'undefined' && COMMODITIES['MINERAL_GEODE'] && (hitBullseye || rig.geodeBonus > 0)) {
                const geodeChance = (hitBullseye ? 0.45 : 0) + rig.geodeBonus;
                if (Math.random() < geodeChance) {
                    const gotGeode = _mineSafeAddCargo('MINERAL_GEODE', 1);
                    if (gotGeode > 0) {
                        rareLootHtml += `<div style="color:#DDA0DD; font-weight:bold; margin-top:6px;">+1x Crystalline Geode</div>`;
                        toastHTML += `<span style="color:#DDA0DD">+1 Crystalline Geode</span><br>`;
                    }
                }
            }

            // SCRAP_WELDER perk hook
            if (_mineHasPerk('SCRAP_WELDER') && playerHull < MAX_PLAYER_HULL) {
                playerHull = Math.min(MAX_PLAYER_HULL, playerHull + 5);
                lootMessage += `<span style="color:var(--success)">[ SCRAP WELDER ] Patched +5 Hull Integrity!</span><br>`;
                toastHTML += `<span style="color:var(--success)">+5 Hull Repaired</span><br>`;
            }

            const baseXP = (typeof XP_PER_MINING_OP !== 'undefined' ? XP_PER_MINING_OP : 15) + (hitBullseye ? 10 : 0);
            const totalXP = baseXP + rareXP;
            if (typeof playerXP !== 'undefined') playerXP += totalXP;

            if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();

            if (typeof soundManager !== 'undefined') {
                if (isCritical || hitBullseye) setTimeout(() => soundManager.playGain(), 180);
                else soundManager.playMining();
            }
            if (typeof triggerHaptic === 'function') triggerHaptic(50);
            if (typeof spawnParticles === 'function') spawnParticles(playerX, playerY, 'mining');
            if (typeof showToast === 'function') showToast(toastHTML, "success");
            if (typeof logMessage === 'function') {
                logMessage(`<span style="color:${ast.color}">[ MINING: ${_mineEscapeHtml(ast.name)} ]</span> Extracted ${actualYield}x Minerals (+${totalXP} XP)${hitBullseye ? ' — Perfect Core Cut!' : ''}.`);
            }

            let mineTime = 0.1;
            if (_mineHasPerk('LONG_RANGE_SENSORS')) mineTime *= 0.2;
            if (typeof advanceGameTime === 'function') advanceGameTime(mineTime);

            if (typeof updateWorldState === 'function') {
                updateWorldState(playerX, playerY, {
                    mined: true,
                    minedThisVisit: true,
                    lastInteraction: typeof currentGameDate !== 'undefined' ? currentGameDate : 0
                });
            } else if (tile) {
                tile.mined = true;
                tile.minedThisVisit = true;
            }

            // Refresh contextual button on the bottom deck so it immediately reflects depleted status
            if (typeof renderContextualActions === 'function') {
                renderContextualActions([{
                    label: 'Depleted',
                    key: 'm',
                    onclick: () => {
                        if (typeof logMessage === 'function') logMessage("Scanners show this asteroid has already been stripped bare.", "color:var(--item-desc-color)");
                        if (typeof showToast === 'function') showToast("ASTEROID DEPLETED", "info");
                    }
                }]);
            }

            if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');

            const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
            if (!leveledUp) {
                detailEl.innerHTML = `
                    <div style="padding: 36px 20px; text-align:center;">
                        <div style="font-size: 50px; margin-bottom: 10px;">${hitBullseye ? '🌟' : '💎'}</div>
                        <h3 style="color:var(--success); margin:0 0 10px 0;">${hitBullseye ? 'PERFECT EXTRACTION' : 'EXTRACTION SUCCESSFUL'}</h3>
                        <p style="color:var(--item-desc-color); font-size: 13px; line-height:1.5;">${lootMessage}</p>
                        ${rareLootHtml}
                        <div style="color:var(--accent-color); font-weight:bold; font-size:16px; margin-top:14px;">+${totalXP} XP</div>
                    </div>
                `;
                actionsEl.innerHTML = `<button class="action-button" onclick="cancelMining()">CLOSE</button>`;
            }
        } else {
            // --- FAILURE: LASER OVERLOAD ---
            const rawDamage = Math.floor(Math.random() * 18) + 10;
            const damage = Math.max(4, Math.floor(rawDamage * (1 - rig.dmgReduction)));
            ledger.overloads = (ledger.overloads || 0) + 1;

            if (typeof GameBus !== 'undefined') {
                GameBus.emit('HULL_DAMAGED', { amount: damage, reason: "Mining Laser Overload" });
            } else {
                playerHull -= damage;
                if (typeof triggerHaptic === 'function') triggerHaptic([100, 50, 100]);
                if (typeof triggerDamageEffect === 'function') triggerDamageEffect();
            }
            if (playerHull <= 0) return;

            if (typeof soundManager !== 'undefined' && soundManager.playExplosion) soundManager.playExplosion();
            if (typeof advanceGameTime === 'function') advanceGameTime(0.1);
            if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');

            detailEl.innerHTML = `
                <div style="padding: 36px 20px; text-align:center;">
                    <div style="font-size: 50px; margin-bottom: 10px;">💥</div>
                    <h3 style="color:var(--danger); margin:0 0 10px 0;">LASER OVERLOAD</h3>
                    <p style="color:var(--item-desc-color); font-size:13px; line-height:1.5;">
                        Phase misalignment caused a localized thermal fracture. Shrapnel struck your hull!
                        ${rig.dmgReduction > 0 ? `<br><span style="color:var(--success);">(Mining Rig armor mitigated ${Math.round(rig.dmgReduction * 100)}% of impact)</span>` : ''}
                    </p>
                    <div style="color:var(--danger); font-weight:bold; font-size:20px; margin-top:14px; text-shadow: 0 0 10px rgba(255,85,85,0.5);">-${damage} HULL DAMAGE</div>
                </div>
            `;

            actionsEl.innerHTML = `
                <button class="action-button" style="border-color:var(--warning); color:var(--warning);" onclick="startMiningMiniGame()">⟳ RETRY EXTRACTION</button>
                <button class="action-button" onclick="cancelMining()">CLOSE</button>
            `;
        }

        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof render === 'function' && typeof currentGameState !== 'undefined' && currentGameState === 'galactic_map') render();
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    function cancelMining() {
        _stopMiningLoop();
        if (typeof closeGenericModal === 'function') closeGenericModal();
    }

    // ==========================================
    // --- GLOBAL & EXPANDABILITY EXPORTS ---
    // ==========================================

    window.startMiningMiniGame = startMiningMiniGame;
    window.renderMiningUI = renderMiningUI;
    window.attemptExtraction = attemptExtraction;
    window.cancelMining = cancelMining;

    window.MiningUtils = {
        config: MINING_CONFIG,
        setRequireGear: (enabled) => {
            MINING_CONFIG.requireMiningGear = Boolean(enabled);
        },
        setRequireLimpet: (itemIdOrNull) => {
            MINING_CONFIG.requireLimpetItem = itemIdOrNull || null;
        },
        getActiveMiningRig,
        getAsteroidClassAt,
        getCareerStats: () => ({ ..._getMiningLedger() }),
        registerMiningGear: (id, bonusDef) => {
            if (!id || !bonusDef) return false;
            MINING_GEAR_BONUSES[id] = { isDedicatedRig: true, yieldMult: 1.15, widthBonus: 4, ...bonusDef };
            return true;
        },
        registerAsteroidType: (def) => {
            if (!def || !def.id || !def.name) return false;
            const idx = ASTEROID_CLASSES.findIndex(c => c.id === def.id);
            const normalized = { icon: "🪨", color: "#FFAA66", widthMod: 0, speedMod: 1.0, rareTable: ["RARE_METALS"], ...def };
            if (idx !== -1) ASTEROID_CLASSES[idx] = normalized;
            else ASTEROID_CLASSES.push(normalized);
            return true;
        }
    };
})();

// --- END OF FILE mining.js ---
