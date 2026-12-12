// --- START OF FILE xerxes.js ---

// ==========================================
// --- XERXES ROGUE PLANET ENGINE (V3) ---
// ==========================================

// Core progression globals persisted by saves.js & vaults.js
let xerxesPuzzleLevel = 0; // 0 = Locked, 1 = Gate Open, 2 = Layer 2, etc.
let xerxesVaultCleared = false;
let _vaultIsXerxesCore = false;

(function initXerxesModule() {
    const XERXES_FUEL_RATE = 1.5; // True Black Market premium (1.5c per unit)
    const MAX_XERXES_LOG_ENTRIES = 30;

    let _spireTimers = [];
    let _artRafId = null;
    let _artActiveCanvasId = null;
    let _lastWhisperIdx = -1;
    let _spireHintShownForLevel = -1;
    let _isSpireCompleting = false;
    let _spireRejectedGuesses = [];
    let _registeredServices = [];

    // Deterministic geothermal city lights & background stars for smooth zero-allocation rendering
    const _STARFIELD = Array.from({ length: 34 }, (_, i) => {
        const s1 = Math.sin((i + 1) * 12.9898) * 43758.5453;
        const s2 = Math.sin((i + 1) * 78.233) * 43758.5453;
        const s3 = Math.sin((i + 1) * 45.164) * 43758.5453;
        return {
            x: s1 - Math.floor(s1),
            y: s2 - Math.floor(s2),
            phase: (s3 - Math.floor(s3)) * Math.PI * 2,
            size: (i % 4 === 0) ? 2 : 1
        };
    });

    const _SPIRE_LIGHTS = Array.from({ length: 32 }, (_, i) => {
        const s1 = Math.sin((i + 17) * 19.19) * 12345.67;
        const s2 = Math.sin((i + 31) * 91.73) * 54321.12;
        const ang = (s1 - Math.floor(s1)) * Math.PI * 2;
        const rad = 14 + (s2 - Math.floor(s2)) * 41;
        return {
            ang,
            rad,
            phase: i * 0.7,
            tier: i % 4
        };
    });

    // Progression-gated Spire Whispers (lore + subtle hints for stuck players)
    const _SPIRE_WHISPERS = [
        { minLayer: 0, maxLayer: 0, text: "Outcast Dockhand: 'Layer 1's cipher mocks the sunless sky above us. What rules a world with no star and grows heavier the more it hides?'" },
        { minLayer: 0, maxLayer: 0, text: "Shadow Broker Runner: 'Crack the Outer Gate and the Cartel opens its real vaults. Until then, only the Cryptarch and the fuel pumps are open.'" },
        { minLayer: 1, maxLayer: 1, text: "Exiled Cryptarch: 'Layer 2 asks what builds empires yet holds no worth until spent or shared. Every broker on Xerxes trades in it.'" },
        { minLayer: 1, maxLayer: 4, text: "Spire Resonance Log: 'Decrypting Engrams or Archives here doubles neural-yield XP. Even the University of Cygnus envies our lattice.'" },
        { minLayer: 2, maxLayer: 2, text: "Old Prospector: 'Layer 3 speaks of the invisible tether that crushes without hands and traps even starlight. Respect the pull, Captain.'" },
        { minLayer: 2, maxLayer: 4, text: "Geothermal Engineer: 'With Layer 2 open, you can siphon the Spire's capacitor lattice once a Stardate to overcharge deflectors past 125%.'" },
        { minLayer: 3, maxLayer: 3, text: "Intercepted Static: 'Layer 4 repeats the last voice of dead stars across the void's arrays—no mouth, no ears, yet alive in every transmission.'" },
        { minLayer: 3, maxLayer: 4, text: "Forger's Apprentice: 'Layer 3 unseals the backroom identity terminals. Bring credits if Concord SEC-COM has your transponder flagged.'" },
        { minLayer: 4, maxLayer: 9, text: "Whisper from the Vaults: 'Beyond the Apex Node lies the Precursor Core. Three final riddles guard an Artifact and a zero-point Void Engine Core.'" },
        { minLayer: 4, maxLayer: 9, text: "Spire Acoustic Log: 'Once the Core Vault is awakened, the geothermal lattice condenses trace deuterium alongside 135% deflector harmonics.'" },
        { minLayer: 0, maxLayer: 9, text: "Cartel Graffiti near Bay 4: 'Concord claims Xerxes is a dead rogue rock. Funny how dead rocks don't hum in three-part mathematical chords.'" },
        { minLayer: 0, maxLayer: 9, text: "Drunken Pilot: 'Lost three hull plates testing the Spire's firewall. Bring a Precursor Cipher if you want to skip a lock without getting cooked.'" },
        { minLayer: 0, maxLayer: 9, text: "Black-Market Courier: 'Heard The Archivist out at [-240, -260] pays nearly triple for Quasar telemetry and intact Precursor Datacubes.'" },
        { minLayer: 0, maxLayer: 9, text: "Encrypted Dead-Drop Note: 'Directorate black-ops cutters stopped landing here after Layer 1's countermeasure vaporized an entire survey wing.'" },
        { minLayer: 1, maxLayer: 9, text: "Exiled Astrophysicist: 'Xerxes didn't form in Sol Sector. Its isotope ratio matches a dead star ejected from the Silentium Expanse four billion years ago.'" },
        { minLayer: 1, maxLayer: 9, text: "Cantina Regular: 'Follow the 74.4 AM beacon to [39, 17] if you want to see a Precursor conduit that still remembers the First Chord.'" }
    ];

    // Subtle per-layer hints for Cyber Slicer / Xeno-Archaeologist perk holders
    const _SPIRE_LAYER_HINTS = [
        "What dominates a rogue planet with no sun—starts with 'D' or 'S'.",
        "What spies, brokers, and archivists hoard and sell—starts with 'D', 'I', or 'K'.",
        "The invisible force binding orbits and singularities—starts with 'G'.",
        "A reflected transmission or sound in the void—starts with 'E'."
    ];

    // ==========================================
    // --- INTERNAL HELPERS ---
    // ==========================================

    function _xerxesEscapeHtml(value) {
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

    function _xerxesFormat(num) {
        if (typeof formatNumber === 'function') return formatNumber(num);
        return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    function _xerxesHasPerk(perkId) {
        if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
        if (typeof playerPerks === 'undefined' || !playerPerks) return false;
        if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
        if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
        return false;
    }

    function _isLightMode() {
        return Boolean(document.body && document.body.classList.contains('light-mode'));
    }

    function _getXerxesLedger() {
        if (typeof worldStateDeltas === 'undefined' || !worldStateDeltas) {
            return { lastResonanceDate: -999, whispersHeard: 0, resonanceTaps: 0, ciphersBypassed: 0, terminalFaults: 0, isUnique: true };
        }
        if (!worldStateDeltas['XERXES_SPIRE_LEDGER']) {
            worldStateDeltas['XERXES_SPIRE_LEDGER'] = {
                lastResonanceDate: -999,
                whispersHeard: 0,
                resonanceTaps: 0,
                ciphersBypassed: 0,
                terminalFaults: 0,
                isUnique: true
            };
        }
        worldStateDeltas['XERXES_SPIRE_LEDGER'].isUnique = true;
        return worldStateDeltas['XERXES_SPIRE_LEDGER'];
    }

    function _scheduleSpireTimer(fn, ms) {
        const id = setTimeout(() => {
            _spireTimers = _spireTimers.filter(t => t !== id);
            fn();
        }, ms);
        _spireTimers.push(id);
        return id;
    }

    function _clearSpireTimers() {
        while (_spireTimers.length > 0) {
            clearTimeout(_spireTimers.pop());
        }
    }

    function _stopXerxesArtLoop() {
        if (_artRafId !== null) {
            cancelAnimationFrame(_artRafId);
            _artRafId = null;
        }
        _artActiveCanvasId = null;
    }

    function _getRefuelQuote() {
        const curFuel = typeof playerFuel !== 'undefined' ? playerFuel : 0;
        const maxF = typeof MAX_FUEL !== 'undefined' ? MAX_FUEL : 220;
        const missing = Math.max(0, maxF - curFuel);
        if (missing <= 0.05) return { missing: 0, fullCost: 0, rate: XERXES_FUEL_RATE };
        const fullCost = Math.max(10, Math.ceil(missing * XERXES_FUEL_RATE));
        return { missing: Math.ceil(missing), fullCost, rate: XERXES_FUEL_RATE };
    }

    function _isResonanceReady() {
        if (xerxesPuzzleLevel < 2) return false;
        const now = typeof currentGameDate !== 'undefined' ? currentGameDate : 0;
        const lastTap = _getXerxesLedger().lastResonanceDate;
        return (now < lastTap) || ((now - lastTap) >= 1.0);
    }

    function _refreshXerxesBars() {
        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('xerxesInfoBar');
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof GameBus !== 'undefined') GameBus.emit('UI_REFRESH_REQUESTED');
    }

    // ==========================================
    // --- XERXES MODAL LIFECYCLE ---
    // ==========================================

    function openXerxesView() {
        _clearSpireTimers();
        _isSpireCompleting = false;
        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('xerxesInfoBar');

        const overlay = document.getElementById('xerxesOverlay');
        if (!overlay) return;
        overlay.style.display = 'flex';

        // Ensure log is visible if returning from an aborted terminal
        const logEl = document.getElementById('xerxesLog');
        if (logEl) logEl.style.display = 'block';

        // Unlock Xerxes lore on arrival
        if (typeof unlockLoreEntry === 'function') {
            unlockLoreEntry("LOCATION_PLANET_XERXES");
            if (xerxesPuzzleLevel >= 1) unlockLoreEntry("XENO_THE_SPIRE");
        }
        if (typeof discoveredLocations !== 'undefined' && discoveredLocations.has && !discoveredLocations.has("Planet Xerxes")) {
            discoveredLocations.add("Planet Xerxes");
            const discXP = typeof XP_PER_LOCATION_DISCOVERY !== 'undefined' ? XP_PER_LOCATION_DISCOVERY : 10;
            if (typeof playerXP !== 'undefined') playerXP += discXP;
            if (typeof showToast === 'function') showToast(`DISCOVERED: PLANET XERXES (+${discXP} XP)`, "success");
            if (typeof checkLevelUp === 'function') checkLevelUp();
        }

        // Start animated Spire canvas
        drawXerxesArt('xerxesCanvas');

        // Render concourse menu
        renderXerxesMenu();

        if (typeof soundManager !== 'undefined' && typeof soundManager.playAirlock === 'function') {
            soundManager.playAirlock();
        }
    }

    function closeXerxesView() {
        _clearSpireTimers();
        _stopXerxesArtLoop();
        _isSpireCompleting = false;
        const overlay = document.getElementById('xerxesOverlay');
        if (overlay) overlay.style.display = 'none';
        if (typeof updateSideBorderVisibility === 'function') updateSideBorderVisibility();
    }

    // ==========================================
    // --- ANIMATED ROGUE PLANET CANVAS ART ---
    // ==========================================

    function drawXerxesArt(canvasId) {
        _stopXerxesArtLoop();
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        _artActiveCanvasId = canvasId;
        const w = canvas.width;
        const h = canvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const totalLayers = (typeof SPIRE_PUZZLES !== 'undefined' && SPIRE_PUZZLES.length) ? SPIRE_PUZZLES.length : 4;

        const renderFrame = (ts) => {
            const overlay = document.getElementById('xerxesOverlay');
            if (!overlay || overlay.style.display === 'none' || _artActiveCanvasId !== canvasId) {
                _stopXerxesArtLoop();
                return;
            }

            // Skip GPU/CPU work while browser tab is hidden or a sub-modal covers Xerxes
            const subModal = document.getElementById('genericModalOverlay');
            if (document.hidden || (subModal && subModal.style.display && subModal.style.display !== 'none')) {
                _artRafId = requestAnimationFrame(renderFrame);
                return;
            }

            const t = (ts || 0) * 0.001;
            const isLight = _isLightMode();
            const progressRatio = Math.min(1, xerxesPuzzleLevel / Math.max(1, totalLayers));

            // 1. Background Void
            ctx.fillStyle = isLight ? '#F8F0FC' : '#050010';
            ctx.fillRect(0, 0, w, h);

            // 2. Twinkling Background Starfield
            ctx.fillStyle = isLight ? '#9C27B0' : '#DDA0DD';
            for (let i = 0; i < _STARFIELD.length; i++) {
                const st = _STARFIELD[i];
                ctx.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.4 + st.phase));
                ctx.fillRect(st.x * w, st.y * h, st.size, st.size);
            }
            ctx.globalAlpha = 1.0;

            // 3. Planet Body (Sunless Obsidian World)
            const grad = ctx.createRadialGradient(cx - 14, cy - 14, 8, cx, cy, 62);
            if (isLight) {
                grad.addColorStop(0, '#6A1B9A');
                grad.addColorStop(1, '#240038');
            } else {
                grad.addColorStop(0, xerxesVaultCleared ? '#3A1166' : '#26004D');
                grad.addColorStop(1, '#070010');
            }
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(cx, cy, 58, 0, Math.PI * 2);
            ctx.fill();

            // 3.5 Subtle Geothermal Tectonic Arcs (intensify with cleared Spire layers)
            if (xerxesPuzzleLevel >= 1 || xerxesVaultCleared) {
                ctx.save();
                ctx.strokeStyle = xerxesVaultCleared ? 'rgba(64, 224, 208, 0.35)' : 'rgba(238, 136, 255, 0.28)';
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.arc(cx, cy, 34, 0.2 + t * 0.04, 1.8 + t * 0.04);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(cx, cy, 46, 3.3 - t * 0.03, 4.7 - t * 0.03);
                ctx.stroke();
                ctx.restore();
            }

            // 4. Geothermal Spire City Lights (Awakening with Puzzle Progress)
            for (let i = 0; i < _SPIRE_LIGHTS.length; i++) {
                const lt = _SPIRE_LIGHTS[i];
                const unlockedNode = lt.tier < xerxesPuzzleLevel || xerxesVaultCleared;
                const angle = lt.ang + t * 0.035;
                const lx = cx + Math.cos(angle) * lt.rad;
                const ly = cy + Math.sin(angle) * lt.rad;
                const flicker = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.2 + lt.phase));

                ctx.fillStyle = unlockedNode ? (xerxesVaultCleared ? '#40E0D0' : '#EE88FF') : '#7722BB';
                ctx.globalAlpha = unlockedNode ? flicker : flicker * 0.45;
                ctx.fillRect(lx, ly, unlockedNode ? 2.5 : 2, unlockedNode ? 2.5 : 2);
            }
            ctx.globalAlpha = 1.0;

            // 5. Central Spire Beacon (+ soft cyan pulse halo once Core Vault is cleared)
            const beaconPulse = 0.6 + 0.4 * Math.sin(t * 3.0);
            if (xerxesVaultCleared) {
                ctx.beginPath();
                ctx.arc(cx, cy, 11 + beaconPulse * 5, 0, Math.PI * 2);
                ctx.strokeStyle = 'rgba(64, 224, 208, 0.4)';
                ctx.lineWidth = 1.5;
                ctx.stroke();
            }
            ctx.beginPath();
            ctx.arc(cx, cy, 3 + progressRatio * 3.5, 0, Math.PI * 2);
            ctx.fillStyle = xerxesVaultCleared ? '#40E0D0' : (xerxesPuzzleLevel >= 1 ? '#FF66FF' : '#9933FF');
            ctx.globalAlpha = beaconPulse;
            ctx.fill();
            ctx.globalAlpha = 1.0;

            // 6. Atmospheric Halo & Rotating Subspace Decryption Rings
            ctx.strokeStyle = isLight ? '#9C27B0' : '#551188';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cy, 63, 0, Math.PI * 2);
            ctx.stroke();

            if (xerxesPuzzleLevel > 0 || xerxesVaultCleared) {
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(t * (0.25 + progressRatio * 0.35));
                ctx.strokeStyle = xerxesVaultCleared ? 'rgba(64, 224, 208, 0.7)' : 'rgba(221, 160, 221, 0.65)';
                ctx.lineWidth = 1.5;
                ctx.setLineDash([12, 8]);
                ctx.beginPath();
                ctx.ellipse(0, 0, 74, 24, 0.35, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            _artRafId = requestAnimationFrame(renderFrame);
        };

        _artRafId = requestAnimationFrame(renderFrame);
    }

    // ==========================================
    // --- XERXES CONCOURSE MENU ---
    // ==========================================

    function renderXerxesMenu() {
        const menu = document.getElementById('xerxesMenu');
        if (!menu) return;

        const isLight = _isLightMode();
        const plumAccent = isLight ? '#6A1B9A' : '#DDA0DD';
        const cyanAccent = isLight ? '#006B7A' : '#40E0D0';
        const coreAccent = isLight ? '#8E24AA' : '#FF33FF';
        const totalLayers = (typeof SPIRE_PUZZLES !== 'undefined' && SPIRE_PUZZLES.length) ? SPIRE_PUZZLES.length : 4;
        const clampedLvl = Math.max(0, Math.min(totalLayers, xerxesPuzzleLevel));
        const pct = Math.round((clampedLvl / Math.max(1, totalLayers)) * 100);
        const statusTag = xerxesVaultCleared
            ? 'CORE VAULT CLEARED'
            : (clampedLvl >= totalLayers ? 'CORE ACCESS OPEN' : `LAYER ${clampedLvl} / ${totalLayers} DECRYPTED`);

        let html = `
            <div style="grid-column: span 2; background: ${isLight ? 'rgba(156, 39, 176, 0.08)' : 'rgba(153, 51, 255, 0.08)'}; border: 1px solid ${isLight ? '#CE93D8' : '#551188'}; padding: 8px 12px; border-radius: 4px; margin-bottom: 2px;">
                <div style="display:flex; justify-content:space-between; font-size:10px; letter-spacing:1.5px; color:${plumAccent}; font-weight:bold; margin-bottom:5px;">
                    <span>SPIRE CLEARANCE</span>
                    <span style="color:${xerxesVaultCleared ? cyanAccent : 'var(--gold-text)'};">${statusTag}</span>
                </div>
                <div style="height:4px; background:${isLight ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0.5)'}; border-radius:2px; overflow:hidden;">
                    <div style="height:100%; width:${pct}%; background:${xerxesVaultCleared ? cyanAccent : '#9933FF'}; transition:width 0.3s;"></div>
                </div>
            </div>
        `;

        // 1. Standard Services (Dynamic Quotes)
        const refuel = _getRefuelQuote();
        const refuelSub = refuel.missing > 0 ? `${_xerxesFormat(refuel.fullCost)}c (1.5x Premium)` : 'Tanks Full';

        const repairRate = typeof HULL_REPAIR_COST_PER_POINT !== 'undefined' ? HULL_REPAIR_COST_PER_POINT : 5;
        const missingHull = Math.max(0, (typeof MAX_PLAYER_HULL !== 'undefined' ? MAX_PLAYER_HULL : 100) - (typeof playerHull !== 'undefined' ? playerHull : 100));
        const repairCost = Math.ceil(missingHull * repairRate);
        const curWep = (typeof COMPONENTS_DATABASE !== 'undefined' && typeof playerShip !== 'undefined' && playerShip.components)
            ? COMPONENTS_DATABASE[playerShip.components.weapon]
            : null;
        const needsAmmo = Boolean(curWep && curWep.stats && curWep.stats.maxAmmo && (playerShip.ammo[playerShip.components.weapon] || 0) < curWep.stats.maxAmmo);
        const repairSub = repairCost > 0 ? `${_xerxesFormat(repairCost)}c${needsAmmo ? ' + Rearm' : ''}` : (needsAmmo ? 'Rearm Ordnance' : 'Hull 100%');

        const stdBtns = [
            { icon: '⛽', label: 'Black Market Fuel', sub: refuelSub, action: 'xerxesRefuel' },
            { icon: '🔧', label: 'Shadow Dock', sub: repairSub, action: 'xerxesRepair' }
        ];

        stdBtns.forEach(b => {
            html += `
                <button class="station-action-btn xerxes-btn" onclick="${b.action}()">
                    <div class="btn-icon">${b.icon}</div>
                    <div>
                        <div class="btn-label">${b.label}</div>
                        <span class="btn-sub">${b.sub}</span>
                    </div>
                </button>
            `;
        });

        // 2. The Cryptarch & Spire Whispers (Always available)
        html += `
            <button class="station-action-btn xerxes-btn" style="border-left: 3px solid var(--accent-color);" onclick="visitCryptarch()">
                <div class="btn-icon">👁️</div>
                <div>
                    <div class="btn-label">The Cryptarch</div>
                    <span class="btn-sub" style="color:var(--accent-color)">2x Spire Decryption XP</span>
                </div>
            </button>
            <button class="station-action-btn xerxes-btn" style="border-left: 3px solid ${plumAccent};" onclick="XerxesUtils.listenToWhispers()">
                <div class="btn-icon">🕯️</div>
                <div>
                    <div class="btn-label">Spire Whispers</div>
                    <span class="btn-sub" style="color:${plumAccent}">Intercept Sub-City Intel</span>
                </div>
            </button>
        `;

        // 3. The Shadow Network (Unlocked at Layer 1+)
        if (xerxesPuzzleLevel >= 1) {
            html += `
                <button class="station-action-btn xerxes-btn xerxes-spire-btn" onclick="openTradeModal('buy')">
                    <div class="btn-icon">💀</div>
                    <div>
                        <div class="btn-label">Shadow Network : Buy</div>
                        <span class="btn-sub" style="color:var(--success)">Acquire Contraband</span>
                    </div>
                </button>
                <button class="station-action-btn xerxes-btn xerxes-spire-btn" onclick="openTradeModal('sell')">
                    <div class="btn-icon">💰</div>
                    <div>
                        <div class="btn-label">Shadow Network : Sell</div>
                        <span class="btn-sub" style="color:var(--success)">Fence Goods &amp; Cargo</span>
                    </div>
                </button>
            `;
            if (typeof openShadowBroker === 'function') {
                html += `
                    <button class="station-action-btn xerxes-btn xerxes-spire-btn" onclick="openShadowBroker()">
                        <div class="btn-icon">🎲</div>
                        <div>
                            <div class="btn-label">Shadow Broker</div>
                            <span class="btn-sub" style="color:${plumAccent}">300% Fence &amp; Hot Cargo</span>
                        </div>
                    </button>
                `;
            }
        } else {
            html += `
                <button class="station-action-btn xerxes-btn" disabled style="opacity:0.55; border-color:#555; grid-column: span 2;">
                    <div class="btn-icon">🔒</div>
                    <div>
                        <div class="btn-label">Shadow Network Vaults</div>
                        <span class="btn-sub" style="color:var(--item-desc-color);">Decrypt Spire Layer 1 to Unlock Markets &amp; Broker</span>
                    </div>
                </button>
            `;
        }

        // 4. Geothermal Resonance Tap (Unlocked at Layer 2+, upgrades to Apex Resonance after Core Vault!)
        if (xerxesPuzzleLevel >= 2) {
            const ready = _isResonanceReady();
            const resLabel = xerxesVaultCleared ? 'Apex Spire Resonance' : 'Spire Resonance';
            const resSub = ready
                ? (xerxesVaultCleared ? '135% Shld, +15 Fuel &amp; 0 Heat' : '125% Shields &amp; Flush Heat')
                : 'Lattice Recharging (1 SD)';
            html += `
                <button class="station-action-btn xerxes-btn" ${ready ? '' : 'disabled'} style="border-left: 3px solid ${cyanAccent}; ${ready ? '' : 'opacity:0.55;'}" onclick="XerxesUtils.tapSpireResonance()">
                    <div class="btn-icon">⚡</div>
                    <div>
                        <div class="btn-label" style="color:${cyanAccent};">${resLabel}</div>
                        <span class="btn-sub">${resSub}</span>
                    </div>
                </button>
            `;
        }

        // 4.5 The Identity Forger (Unlocked at Layer 3+)
        if (xerxesPuzzleLevel >= 3 && typeof buyFakeID === 'function') {
            html += `
                <button class="station-action-btn xerxes-btn xerxes-spire-btn" onclick="buyFakeID()">
                    <div class="btn-icon">🪪</div>
                    <div>
                        <div class="btn-label">The Forger</div>
                        <span class="btn-sub" style="color:${plumAccent}">Wipe Heat &amp; Fake IDs</span>
                    </div>
                </button>
            `;
        }

        // 5. Spire Puzzle Terminal or Core Vault
        if (typeof SPIRE_PUZZLES !== 'undefined' && xerxesPuzzleLevel < SPIRE_PUZZLES.length) {
            const pz = SPIRE_PUZZLES[xerxesPuzzleLevel];
            html += `
                <button class="station-action-btn xerxes-btn xerxes-spire-btn" onclick="enterTheSpire()">
                    <div class="btn-icon">🏯</div>
                    <div>
                        <div class="btn-label">${_xerxesEscapeHtml(pz.title)}</div>
                        <span class="btn-sub" style="color:${plumAccent}">Decrypt Layer ${xerxesPuzzleLevel + 1} / ${SPIRE_PUZZLES.length}</span>
                    </div>
                </button>
            `;
        } else if (xerxesVaultCleared) {
            html += `
                <button class="station-action-btn xerxes-btn" disabled style="opacity:0.55; border-color:#555;">
                    <div class="btn-icon">✓</div>
                    <div>
                        <div class="btn-label" style="color:var(--item-desc-color);">Core Vault Cleared</div>
                        <span class="btn-sub" style="color:var(--item-desc-color);">Sanctum artifacts extracted</span>
                    </div>
                </button>
            `;
        } else {
            html += `
                <button class="station-action-btn xerxes-btn xerxes-spire-btn" style="border-color: ${coreAccent}; box-shadow: 0 0 15px rgba(255,51,255,0.28);" onclick="closeXerxesView(); enterPrecursorVault(true);">
                    <div class="btn-icon" style="color:${coreAccent}; filter: drop-shadow(0 0 5px ${coreAccent});">🌀</div>
                    <div>
                        <div class="btn-label" style="color:${coreAccent};">Descend into the Core</div>
                        <span class="btn-sub" style="color:${plumAccent};">Enter the Precursor Vault</span>
                    </div>
                </button>
            `;
        }

        // 6. Custom Registered Expansion Services
        _registeredServices.forEach((svc, idx) => {
            if (svc.minLayer && xerxesPuzzleLevel < svc.minLayer) return;
            html += `
                <button class="station-action-btn xerxes-btn" onclick="XerxesUtils._runService(${idx})">
                    <div class="btn-icon">${svc.icon || '✦'}</div>
                    <div>
                        <div class="btn-label">${_xerxesEscapeHtml(svc.label)}</div>
                        <span class="btn-sub">${_xerxesEscapeHtml(svc.sub || '')}</span>
                    </div>
                </button>
            `;
        });

        // 7. Mission Turn-In, Delivery & Acquire Hooks for Planet Xerxes
        if (typeof playerActiveMission !== 'undefined' && playerActiveMission) {
            const obj = playerActiveMission.objectives && playerActiveMission.objectives[0] ? playerActiveMission.objectives[0] : null;
            const xerxesName = "Planet Xerxes";

            if (!playerActiveMission.isComplete && playerActiveMission.type === "DELIVERY" && obj && obj.destinationName === xerxesName) {
                const itemName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[obj.itemID]) ? COMMODITIES[obj.itemID].name : "Cargo";
                const haveQty = (typeof playerCargo !== 'undefined' && playerCargo[obj.itemID]) ? playerCargo[obj.itemID] : 0;
                html += `
                    <button class="station-action-btn xerxes-btn" style="border-color:var(--gold-text); color:var(--gold-text); grid-column: span 2;" onclick="if(typeof handleCompleteDelivery==='function') handleCompleteDelivery(); if(typeof currentGameState==='undefined'||currentGameState!=='level_up') renderXerxesMenu();">
                        <div class="btn-icon">📦</div>
                        <div><div class="btn-label">Complete Delivery</div><span class="btn-sub">Offload ${obj.count}x ${_xerxesEscapeHtml(itemName)} (Hold: ${haveQty}/${obj.count})</span></div>
                    </button>`;
            }

            if (!playerActiveMission.isComplete && playerActiveMission.type === "ACQUIRE" && obj && playerActiveMission.giver === xerxesName) {
                const itemName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[obj.itemID]) ? COMMODITIES[obj.itemID].name : "Cargo";
                const haveQty = (typeof playerCargo !== 'undefined' && playerCargo[obj.itemID]) ? playerCargo[obj.itemID] : 0;
                html += `
                    <button class="station-action-btn xerxes-btn" style="border-color:var(--gold-text); color:var(--gold-text); grid-column: span 2;" onclick="if(typeof handleTurnInAcquire==='function') handleTurnInAcquire(); if(typeof currentGameState==='undefined'||currentGameState!=='level_up') renderXerxesMenu();">
                        <div class="btn-icon">💎</div>
                        <div><div class="btn-label">Turn In Contract Goods</div><span class="btn-sub">Deliver ${obj.count}x ${_xerxesEscapeHtml(itemName)} (Hold: ${haveQty}/${obj.count})</span></div>
                    </button>`;
            }

            if (playerActiveMission.isComplete && (playerActiveMission.giver === xerxesName || playerActiveMission.giver === "Shadow Broker")) {
                html += `
                    <button class="station-action-btn xerxes-btn" style="border-color:var(--success); color:var(--success); grid-column: span 2;" onclick="if(typeof grantMissionRewards==='function') grantMissionRewards(); if(typeof currentGameState==='undefined'||currentGameState!=='level_up') renderXerxesMenu();">
                        <div class="btn-icon">🏆</div>
                        <div><div class="btn-label">Claim Reward</div><span class="btn-sub">Receive ${_xerxesFormat(playerActiveMission.rewards.credits)}c</span></div>
                    </button>`;
            }
        }

        // 8. Depart Orbit
        html += `
            <button class="station-action-btn xerxes-btn leave-btn" onclick="closeXerxesView()">
                <div class="btn-icon">🚀</div>
                <div>
                    <div class="btn-label">Depart Orbit</div>
                    <span class="btn-sub">Return to Deep Space</span>
                </div>
            </button>
        `;

        menu.innerHTML = html;
    }

    // ==========================================
    // --- XERXES SERVICES & LOGGING ---
    // ==========================================

    function xerxesRefuel() {
        const quote = _getRefuelQuote();
        if (quote.missing <= 0) {
            xerxesLog("Dockmaster: 'Tanks are already topped off, outlander.'", "neutral");
            return;
        }

        if (playerCredits >= quote.fullCost) {
            playerCredits = Math.floor(playerCredits - quote.fullCost);
            playerFuel = MAX_FUEL;
            if (typeof soundManager !== 'undefined') soundManager.playBuy();
            xerxesLog(`Refueled to 100% for ${_xerxesFormat(quote.fullCost)}c. The hydrogen smells faintly of sulfur...`, "good");
            if (typeof showToast === 'function') showToast(`REFUELED: -${_xerxesFormat(quote.fullCost)}c`, "success");
        } else {
            const affordableUnits = Math.floor(playerCredits / XERXES_FUEL_RATE);
            if (affordableUnits > 0) {
                const partialCost = Math.ceil(affordableUnits * XERXES_FUEL_RATE);
                playerCredits = Math.max(0, Math.floor(playerCredits - partialCost));
                playerFuel = Math.min(MAX_FUEL, Math.round((playerFuel + affordableUnits) * 10) / 10);
                if (typeof soundManager !== 'undefined') soundManager.playBuy();
                xerxesLog(`Partial black-market refuel: +${affordableUnits} fuel for ${_xerxesFormat(partialCost)}c.`, "neutral");
                if (typeof showToast === 'function') showToast(`PARTIAL REFUEL: +${affordableUnits} FUEL`, "warning");
            } else {
                if (typeof soundManager !== 'undefined') soundManager.playError();
                xerxesLog("Dockmaster: 'Credits first, outlander. Nothing flows here for free.'", "bad");
                return;
            }
        }

        _refreshXerxesBars();
        renderXerxesMenu();
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    function xerxesRepair() {
        const prevHull = typeof playerHull !== 'undefined' ? playerHull : 100;
        const prevCredits = typeof playerCredits !== 'undefined' ? playerCredits : 0;
        const weaponId = (typeof playerShip !== 'undefined' && playerShip.components) ? playerShip.components.weapon : null;
        const prevAmmo = (weaponId && playerShip.ammo && playerShip.ammo[weaponId] !== undefined) ? playerShip.ammo[weaponId] : null;

        if (typeof repairShip === 'function') repairShip();

        const afterAmmo = (weaponId && playerShip.ammo && playerShip.ammo[weaponId] !== undefined) ? playerShip.ammo[weaponId] : null;
        const afterHull = typeof playerHull !== 'undefined' ? playerHull : 100;
        const hullDelta = afterHull - prevHull;
        const rearmed = prevAmmo !== null && afterAmmo !== null && afterAmmo > prevAmmo;

        if (hullDelta > 0) {
            const spent = Math.max(0, prevCredits - playerCredits);
            const shownHull = hullDelta >= 1 ? Math.floor(hullDelta) : hullDelta.toFixed(1);
            xerxesLog(`Shadow Dock welders patched +${shownHull} Hull (${_xerxesFormat(spent)}c). Crude work, but solid.`, "good");
        } else if (rearmed) {
            xerxesLog("Shadow Dock loaders topped off your ordnance magazines.", "good");
        } else if (prevHull >= (typeof MAX_PLAYER_HULL !== 'undefined' ? MAX_PLAYER_HULL : 100)) {
            xerxesLog("Hull integrity and ordnance are already at peak capacity.", "neutral");
        } else {
            xerxesLog("Dockmaster: 'Not enough credits to fire up the plasma torches.'", "bad");
        }

        _refreshXerxesBars();
        renderXerxesMenu();
    }

    function listenToSpireWhispers() {
        const eligible = _SPIRE_WHISPERS.filter(w => xerxesPuzzleLevel >= w.minLayer && xerxesPuzzleLevel <= w.maxLayer);
        const pool = eligible.length > 0 ? eligible : _SPIRE_WHISPERS;
        let idx = Math.floor(Math.random() * pool.length);
        if (pool.length > 1 && idx === _lastWhisperIdx) {
            idx = (idx + 1) % pool.length;
        }
        _lastWhisperIdx = idx;

        const ledger = _getXerxesLedger();
        ledger.whispersHeard = (ledger.whispersHeard || 0) + 1;

        if (typeof soundManager !== 'undefined') soundManager.playUIHover();
        xerxesLog(pool[idx].text, "neutral");
    }

    function tapSpireResonance() {
        if (!_isResonanceReady()) {
            xerxesLog("The Spire's geothermal capacitors are still recharging (1 Stardate cooldown).", "neutral");
            return;
        }

        const ledger = _getXerxesLedger();
        ledger.lastResonanceDate = typeof currentGameDate !== 'undefined' ? currentGameDate : 0;
        ledger.resonanceTaps = (ledger.resonanceTaps || 0) + 1;

        const shieldMult = xerxesVaultCleared ? 1.35 : 1.25;
        if (typeof MAX_SHIELDS !== 'undefined') {
            playerShields = Math.max(playerShields, Math.floor(MAX_SHIELDS * shieldMult));
        }
        if (xerxesVaultCleared && typeof playerFuel !== 'undefined' && typeof MAX_FUEL !== 'undefined') {
            playerFuel = Math.min(MAX_FUEL, Math.round((playerFuel + 15) * 10) / 10);
        }
        if (typeof stealthHeat !== 'undefined') {
            stealthHeat = 0;
        }

        if (typeof soundManager !== 'undefined') {
            if (typeof soundManager.playShieldRecharge === 'function') soundManager.playShieldRecharge();
            else soundManager.playAbilityActivate();
        }

        if (xerxesVaultCleared) {
            xerxesLog("Channeled Apex Spire lattice: Deflectors overcharged to 135%, +15 geothermal Fuel condensed, & Stealth Heat flushed!", "good");
            if (typeof showToast === 'function') showToast("APEX RESONANCE: 135% SHLD & +15 FUEL", "success");
        } else {
            xerxesLog("Channeled Spire geothermal lattice: Deflectors overcharged to 125% & Stealth Heat flushed!", "good");
            if (typeof showToast === 'function') showToast("SPIRE RESONANCE: 125% SHIELDS", "success");
        }

        _refreshXerxesBars();
        renderXerxesMenu();
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    function xerxesLog(msg, type = 'neutral') {
        const log = document.getElementById('xerxesLog');
        if (!log) return;

        const isLight = _isLightMode();
        let color = isLight ? '#4A148C' : '#DDA0DD';
        if (type === 'bad') color = isLight ? '#CC0000' : '#FF5555';
        else if (type === 'good') color = isLight ? '#007700' : '#00FF00';

        const line = document.createElement('div');
        line.style.color = color;
        line.textContent = `> ${String(msg || '')}`;
        log.appendChild(line);

        while (log.children.length > MAX_XERXES_LOG_ENTRIES) {
            log.removeChild(log.firstChild);
        }
        log.scrollTop = log.scrollHeight;
    }

    // ==========================================
    // --- DYNAMIC SPIRE TERMINAL PUZZLE ---
    // ==========================================

    function _finishSpireRebootNow() {
        _clearSpireTimers();
        _isSpireCompleting = false;
        const overlay = document.getElementById('xerxesOverlay');
        if (!overlay || overlay.style.display === 'none') return;
        abortSpireHack();
        if (typeof checkLevelUp === 'function') checkLevelUp();
        if (typeof autoSaveGame === 'function') autoSaveGame();
    }

    function _completeSpireLayer(puzzle, methodNote = "") {
        if (_isSpireCompleting) return;
        _isSpireCompleting = true;

        const inputEl = document.getElementById('spireInput');
        const submitBtn = document.getElementById('spireSubmitBtn');
        const auxEl = document.getElementById('spireAuxTools');
        const output = document.getElementById('terminalOutput');
        const terminal = document.getElementById('spireTerminal');

        if (inputEl) inputEl.disabled = true;
        if (submitBtn) submitBtn.disabled = true;
        if (auxEl) {
            auxEl.innerHTML = `<button onclick="XerxesUtils.skipRebootDelay()" style="flex:1; background:rgba(0,255,120,0.12); color:var(--success); border:1px solid var(--success); cursor:pointer; padding:5px 8px; font-family:'Roboto Mono',monospace; font-size:10px; font-weight:bold;">PROCEED TO CONCOURSE ▶</button>`;
        }
        if (terminal) {
            terminal.style.borderColor = "#DDA0DD";
            terminal.style.boxShadow = "inset 0 0 50px rgba(153, 51, 255, 0.4)";
        }

        if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();

        xerxesPuzzleLevel++;
        _spireHintShownForLevel = -1;
        _spireRejectedGuesses = [];

        if (typeof unlockLoreEntry === 'function') unlockLoreEntry("XENO_THE_SPIRE");

        if (puzzle.rewardXP > 0 && typeof playerXP !== 'undefined') {
            playerXP += puzzle.rewardXP;
            if (typeof showToast === 'function') showToast(`DECRYPTED: +${puzzle.rewardXP} XP`, "success");
        }
        if (puzzle.rewardCredit > 0 && typeof playerCredits !== 'undefined') {
            playerCredits += puzzle.rewardCredit;
            if (typeof showToast === 'function') showToast(`DATA CACHE: +${_xerxesFormat(puzzle.rewardCredit)}c`, "success");
        }

        if (xerxesPuzzleLevel === 1) {
            if (typeof showToast === 'function') showToast("Layer Decrypted. Shadow Network Unlocked.", "success");
        } else if (xerxesPuzzleLevel === 3) {
            if (typeof showToast === 'function') showToast("Layer 3 Open: Identity Forger Online!", "success");
        } else if (typeof SPIRE_PUZZLES !== 'undefined' && xerxesPuzzleLevel >= SPIRE_PUZZLES.length) {
            if (typeof addMilestone === 'function') {
                addMilestone("Cracked all four encryption layers of the Xerxes Spire.");
            }
        }

        _refreshXerxesBars();

        if (output) {
            const grantCol = _isLightMode() ? '#6A1B9A' : '#DDA0DD';
            output.innerHTML += `${methodNote}<span style="color:${grantCol}; font-weight:bold; font-size:16px;">[ ACCESS GRANTED ]</span><br>${_xerxesEscapeHtml(puzzle.flavorSuccess)}<br><br>Rebooting station interfaces...`;
            output.scrollTop = output.scrollHeight;
        }

        _scheduleSpireTimer(_finishSpireRebootNow, 2600);
    }

    function enterTheSpire() {
        if (typeof SPIRE_PUZZLES === 'undefined' || xerxesPuzzleLevel >= SPIRE_PUZZLES.length) return;

        _clearSpireTimers();
        _isSpireCompleting = false;
        _spireRejectedGuesses = [];
        const puzzle = SPIRE_PUZZLES[xerxesPuzzleLevel];
        const isLight = _isLightMode();

        const log = document.getElementById('xerxesLog');
        if (log) log.style.display = "none";

        const hasCipher = typeof playerCargo !== 'undefined' && (playerCargo['PRECURSOR_CIPHER'] || 0) > 0;
        const canHint = _xerxesHasPerk('CYBER_SLICER') || _xerxesHasPerk('XENO_ARCHAEOLOGIST');

        const termBg = isLight ? '#FAF5FF' : '#020005';
        const termText = isLight ? '#4A148C' : '#DDA0DD';
        const riddleTextColor = isLight ? '#111122' : '#FFFFFF';

        const menu = document.getElementById('xerxesMenu');
        if (!menu) return;

        menu.innerHTML = `
            <div id="spireTerminal" style="grid-column: span 2; background: ${termBg}; border: 2px solid #9933FF; box-shadow: inset 0 0 30px rgba(153, 51, 255, 0.18), 0 0 15px rgba(153, 51, 255, 0.35); padding: 18px; font-family: 'Roboto Mono', monospace; color: ${termText}; height: 345px; display: flex; flex-direction: column; position: relative; border-radius: 4px; transition: all 0.3s;">
                
                <div style="font-size: 10px; letter-spacing: 2px; border-bottom: 1px solid #9933FF; margin-bottom: 10px; padding-bottom: 6px; padding-right: 120px; opacity: 0.85;">
                    SHADOW NETWORK // OVERRIDE TERMINAL (LAYER ${xerxesPuzzleLevel + 1}/${SPIRE_PUZZLES.length})
                </div>

                <div id="terminalOutput" style="flex: 1; overflow-y: auto; font-size: 13px; line-height: 1.6; white-space: pre-wrap; padding-right: 5px;"></div>
                
                <div style="display: flex; align-items: center; gap: 8px; margin-top: 10px; border-top: 1px dashed #9933FF; padding-top: 12px;">
                    <span style="font-weight: bold; font-size: 16px; color: #9933FF;">&gt;_</span>
                    <input type="text" id="spireInput" autocomplete="off" spellcheck="false" placeholder="ENTER CIPHER..."
                        style="flex: 1; background: transparent; border: none; color: ${termText}; font-family: 'Roboto Mono', monospace; font-size: 15px; outline: none; text-transform: uppercase;" 
                        onkeydown="if(event.key === 'Enter') checkSpireAnswer()">
                    <button id="spireSubmitBtn" onclick="checkSpireAnswer()" style="background: rgba(153,51,255,0.18); color: ${termText}; border: 1px solid #9933FF; cursor: pointer; padding: 5px 10px; font-family: 'Roboto Mono', monospace; font-size: 10px; font-weight: bold;">SEND</button>
                </div>

                <div id="spireAuxTools" style="display:flex; gap:8px; margin-top:8px;">
                    ${hasCipher ? `<button onclick="XerxesUtils.bypassLayerWithCipher()" style="flex:1; background:rgba(255,215,0,0.1); color:var(--gold-text); border:1px solid var(--gold-text); cursor:pointer; padding:4px 8px; font-family:'Roboto Mono',monospace; font-size:10px; font-weight:bold;">🔑 BYPASS WITH PRECURSOR CIPHER (1x)</button>` : ''}
                    ${canHint ? `<button onclick="XerxesUtils.showLayerHint()" style="flex:1; background:rgba(0,224,224,0.1); color:var(--accent-color); border:1px solid var(--accent-color); cursor:pointer; padding:4px 8px; font-family:'Roboto Mono',monospace; font-size:10px; font-weight:bold;">💻 DECRYPT CIPHER HINT</button>` : ''}
                </div>

                <button onclick="abortSpireHack()" style="position: absolute; top: 13px; right: 14px; background: transparent; color: ${termText}; border: 1px solid #9933FF; cursor: pointer; padding: 4px 10px; font-family: 'Roboto Mono', monospace; font-size: 10px;">ABORT OVERRIDE</button>
            </div>
        `;

        const input = document.getElementById('spireInput');
        if (input) input.disabled = true;

        const bootLines = [
            `ESTABLISHING SECURE HANDSHAKE... [OK]`,
            `BYPASSING OUTER FIREWALL... [OK]`,
            `ACCESSING LAYER ${xerxesPuzzleLevel + 1} MAINFRAME (${_xerxesEscapeHtml(puzzle.title)})...`,
            `<span style="color:var(--danger)">WARNING: LETHAL COUNTERMEASURES DETECTED (-15 HULL ON FAULT).</span>`,
            `\nENCRYPTION CIPHER ACTIVE:\n"<span style="color:${riddleTextColor};">${_xerxesEscapeHtml(puzzle.riddle)}</span>"\n`,
            `AWAITING DECRYPTION KEY...`
        ];

        let delay = 0;
        bootLines.forEach((line, index) => {
            _scheduleSpireTimer(() => {
                const liveOut = document.getElementById('terminalOutput');
                const liveIn = document.getElementById('spireInput');
                if (!liveOut || _isSpireCompleting) return;

                liveOut.innerHTML += line + "<br>";
                liveOut.scrollTop = liveOut.scrollHeight;

                if (typeof soundManager !== 'undefined') soundManager.playUIHover();

                if (index === bootLines.length - 1 && liveIn) {
                    liveIn.disabled = false;
                    liveIn.focus();
                }
            }, delay);

            delay += (index === bootLines.length - 2) ? 900 : 320;
        });
    }

    function showSpireLayerHint() {
        if (_isSpireCompleting) return;
        if (!_xerxesHasPerk('CYBER_SLICER') && !_xerxesHasPerk('XENO_ARCHAEOLOGIST')) return;
        const output = document.getElementById('terminalOutput');
        if (!output || _spireHintShownForLevel === xerxesPuzzleLevel) return;

        _spireHintShownForLevel = xerxesPuzzleLevel;
        const hint = _SPIRE_LAYER_HINTS[xerxesPuzzleLevel] || "Analyze the riddle's core metaphor carefully.";
        output.innerHTML += `<br><span style="color:var(--accent-color); font-weight:bold;">[ PERK DECRYPTION HINT ]</span> ${_xerxesEscapeHtml(hint)}<br>`;
        output.scrollTop = output.scrollHeight;
        if (typeof soundManager !== 'undefined') soundManager.playScan();
    }

    function bypassSpireLayerWithCipher() {
        if (_isSpireCompleting) return;
        if (typeof SPIRE_PUZZLES === 'undefined' || xerxesPuzzleLevel >= SPIRE_PUZZLES.length) return;
        if (typeof playerCargo === 'undefined' || (playerCargo['PRECURSOR_CIPHER'] || 0) < 1) {
            if (typeof showToast === 'function') showToast("NO PRECURSOR CIPHER IN HOLD", "error");
            return;
        }

        const puzzle = SPIRE_PUZZLES[xerxesPuzzleLevel];
        playerCargo['PRECURSOR_CIPHER'] -= 1;
        if (playerCargo['PRECURSOR_CIPHER'] <= 0) {
            delete playerCargo['PRECURSOR_CIPHER'];
            if (window.playerCargoCostBasis) delete window.playerCargoCostBasis['PRECURSOR_CIPHER'];
        }
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();

        const ledger = _getXerxesLedger();
        ledger.ciphersBypassed = (ledger.ciphersBypassed || 0) + 1;

        _clearSpireTimers();
        _completeSpireLayer(puzzle, `<br><span style="color:var(--gold-text)">[ PRECURSOR CIPHER CONSUMED — FIREWALL COLLAPSED ]</span><br>`);
    }

    function checkSpireAnswer() {
        if (_isSpireCompleting) return;
        if (typeof SPIRE_PUZZLES === 'undefined' || xerxesPuzzleLevel >= SPIRE_PUZZLES.length) return;

        const puzzle = SPIRE_PUZZLES[xerxesPuzzleLevel];
        const inputEl = document.getElementById('spireInput');
        const output = document.getElementById('terminalOutput');
        const terminal = document.getElementById('spireTerminal');
        if (!inputEl || !output || !terminal || inputEl.disabled) return;

        const rawAnswer = inputEl.value.trim();
        if (rawAnswer === "") return;

        const normalized = rawAnswer
            .toLowerCase()
            .replace(/[-_]+/g, ' ')
            .replace(/[^a-z0-9\s]/g, '')
            .replace(/\s+/g, ' ')
            .trim();

        inputEl.value = "";
        output.innerHTML += `<br><span style="color:#9933FF">&gt;_</span> ${_xerxesEscapeHtml(rawAnswer.toUpperCase())}<br>`;
        output.scrollTop = output.scrollHeight;

        let isCorrect = false;
        if (Array.isArray(puzzle.answers)) {
            isCorrect = puzzle.answers.some(ans => normalized.includes(ans.toLowerCase()));
        } else if (typeof puzzle.answers === 'string') {
            isCorrect = normalized.includes(puzzle.answers.toLowerCase());
        }

        if (isCorrect) {
            _clearSpireTimers();
            _completeSpireLayer(puzzle);
            return;
        }

        // Prevent duplicate penalty on accidental double-submission of the same wrong word
        if (_spireRejectedGuesses.includes(normalized)) {
            if (typeof soundManager !== 'undefined') soundManager.playUIHover();
            output.innerHTML += `<span style="color:var(--warning);">[ ALREADY REJECTED ] Cipher previously failed—try a different key.</span><br>`;
            output.scrollTop = output.scrollHeight;
            inputEl.focus();
            return;
        }

        _spireRejectedGuesses.push(normalized);
        if (_spireRejectedGuesses.length > 8) _spireRejectedGuesses.shift();

        const ledger = _getXerxesLedger();
        ledger.terminalFaults = (ledger.terminalFaults || 0) + 1;

        if (typeof soundManager !== 'undefined') soundManager.playError();
        if (typeof triggerHaptic === "function") triggerHaptic(300);

        if (typeof GameBus !== 'undefined') {
            GameBus.emit('HULL_DAMAGED', { amount: 15, reason: `Vaporized by ${puzzle.title} Protocols` });
        } else {
            playerHull -= 15;
        }

        _refreshXerxesBars();

        if (typeof playerHull !== 'undefined' && playerHull <= 0) {
            _clearSpireTimers();
            closeXerxesView();
            if (typeof currentGameState === 'undefined' || currentGameState !== 'game_over') {
                if (typeof triggerGameOver === 'function') triggerGameOver(`Vaporized by ${puzzle.title} Protocols`);
            }
            return;
        }

        const isLight = _isLightMode();
        terminal.style.backgroundColor = isLight ? "#FFE5E5" : "#220000";
        terminal.style.borderColor = "#FF0000";
        terminal.style.boxShadow = "inset 0 0 40px rgba(255, 0, 0, 0.5)";
        inputEl.style.color = "#FF0000";

        output.innerHTML += `<span style="color:var(--danger); font-weight:bold;">[ ACCESS DENIED ]<br>LETHAL COUNTERMEASURE DEPLOYED! Hull Integrity -15.</span><br>`;
        output.scrollTop = output.scrollHeight;
        inputEl.focus();

        _scheduleSpireTimer(() => {
            const liveTerm = document.getElementById('spireTerminal');
            const liveInput = document.getElementById('spireInput');
            if (!liveTerm || !liveInput) return;
            liveTerm.style.backgroundColor = isLight ? "#FAF5FF" : "#020005";
            liveTerm.style.borderColor = "#9933FF";
            liveTerm.style.boxShadow = "inset 0 0 30px rgba(153, 51, 255, 0.18)";
            liveInput.style.color = isLight ? "#4A148C" : "#DDA0DD";
        }, 400);
    }

    function abortSpireHack() {
        _clearSpireTimers();
        _isSpireCompleting = false;
        const log = document.getElementById('xerxesLog');
        if (log) log.style.display = "block";
        renderXerxesMenu();
    }

    // ==========================================
    // --- GLOBAL & EXPANDABILITY EXPORTS ---
    // ==========================================

    window.openXerxesView = openXerxesView;
    window.closeXerxesView = closeXerxesView;
    window.drawXerxesArt = drawXerxesArt;
    window.renderXerxesMenu = renderXerxesMenu;
    window.xerxesRefuel = xerxesRefuel;
    window.xerxesRepair = xerxesRepair;
    window.xerxesLog = xerxesLog;
    window.enterTheSpire = enterTheSpire;
    window.checkSpireAnswer = checkSpireAnswer;
    window.abortSpireHack = abortSpireHack;

    window.XerxesUtils = {
        getStatus: () => ({
            puzzleLevel: xerxesPuzzleLevel,
            totalLayers: (typeof SPIRE_PUZZLES !== 'undefined' && SPIRE_PUZZLES.length) ? SPIRE_PUZZLES.length : 4,
            vaultCleared: Boolean(xerxesVaultCleared),
            marketUnlocked: xerxesPuzzleLevel >= 1,
            forgerUnlocked: xerxesPuzzleLevel >= 3,
            resonanceReady: _isResonanceReady()
        }),
        getCareerStats: () => ({ ..._getXerxesLedger() }),
        getRefuelQuote: _getRefuelQuote,
        listenToWhispers: listenToSpireWhispers,
        tapSpireResonance: tapSpireResonance,
        showLayerHint: showSpireLayerHint,
        bypassLayerWithCipher: bypassSpireLayerWithCipher,
        skipRebootDelay: _finishSpireRebootNow,
        stopCanvasAnimation: _stopXerxesArtLoop,
        registerService: (serviceDef) => {
            if (!serviceDef || !serviceDef.label || typeof serviceDef.onClick !== 'function') return false;
            const idx = _registeredServices.findIndex(s => s.label === serviceDef.label);
            if (idx !== -1) _registeredServices[idx] = serviceDef;
            else _registeredServices.push(serviceDef);
            return true;
        },
        unregisterService: (label) => {
            const idx = _registeredServices.findIndex(s => s.label === label);
            if (idx === -1) return false;
            _registeredServices.splice(idx, 1);
            return true;
        },
        _runService: (idx) => {
            const svc = _registeredServices[idx];
            if (svc && typeof svc.onClick === 'function') svc.onClick();
        },
        registerWhisper: (minLayer, text, maxLayer = 9) => {
            if (!text || typeof text !== 'string') return false;
            _SPIRE_WHISPERS.push({ minLayer: Number(minLayer) || 0, maxLayer: Number(maxLayer) || 9, text: text.trim() });
            return true;
        }
    };
})();

// --- END OF FILE xerxes.js ---
