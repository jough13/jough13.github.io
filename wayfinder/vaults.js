// --- START OF FILE vaults.js ---

// ==========================================
// --- PRECURSOR PUZZLE VAULTS (V2) ---
// ==========================================

// 1. High-Tier Vault Loot (Fallback only; full definitions live in items.js)
if (typeof COMMODITIES !== 'undefined') {
    if (!COMMODITIES['PRECURSOR_ARTIFACT']) {
        COMMODITIES['PRECURSOR_ARTIFACT'] = { id: "PRECURSOR_ARTIFACT", name: "Precursor Artifact", basePrice: 15000, icon: "💠", weight: 1, illegal: false, category: "PRECURSOR", description: "A humming, geometric shape defying local physics." };
    }
    if (!COMMODITIES['VOID_ENGINE_CORE']) {
        COMMODITIES['VOID_ENGINE_CORE'] = { id: "VOID_ENGINE_CORE", name: "Void Engine Core", basePrice: 25000, icon: "⚛️", weight: 1, illegal: true, category: "PRECURSOR", description: "A functioning zero-point energy source." };
    }
}

// 2. Canonical Vault Database (Classic Xerxes Core sequence preserved as VAULT_PUZZLES)
const VAULT_PUZZLES = [
    {
        room: "THE VESTIBULE",
        text: "A massive door sealed by a light-matrix. An ancient inscription translates to: 'I speak without a mouth and hear without ears. I have no body, but I come alive with wind.'",
        answer: ["echo", "echoes"],
        hint: "A reflected sound—starts with the letter 'E'.",
        penalty: 15,
        successText: "The light-matrix shifts from hostile red to a welcoming cyan. The heavy stone grinds open."
    },
    {
        room: "THE INNER SANCTUM",
        text: "The walls are lined with stasis pods containing terrifying, multi-limbed horrors. The console asks for the prime directive of the Architects: 'It dictates all, yet has no voice. It consumes all, yet never eats. It ends all, yet has no intent.'",
        answer: ["time", "entropy", "death"],
        hint: "What every star and empire eventually runs out of—starts with 'T' or 'E'.",
        penalty: 25,
        successText: "The stasis pods power down safely. A bridge of hard-light extends across the chasm."
    },
    {
        room: "THE APEX CORE",
        text: "The central vault. The final cipher shifts constantly on a floating monolith: 'The more you take, the more you leave behind.'",
        answer: ["footsteps", "footstep", "footprints", "footprint", "steps", "step", "space"],
        hint: "Left in the dust whenever an explorer walks—starts with 'F' or 'S'.",
        penalty: 40,
        successText: "The ultimate mechanism unlocks, revealing the shimmering artifacts within."
    }
];

// Additional procedural chamber riddles for Tomb World / Archive Sphere vaults
const VAULT_EXTRA_POOLS = {
    0: [
        VAULT_PUZZLES[0],
        {
            room: "THE VESTIBULE",
            text: "An obsidian archway hums in vacuum. Laser-etched glyphs ask: 'I have cities, but no houses. I have stars, but no fire. I guide every captain, yet I never move.'",
            answer: ["map", "maps", "chart", "charts", "star chart", "starmap", "atlas"],
            hint: "Consulted before every hyperjump—starts with 'M' or 'C'.",
            penalty: 15,
            successText: "Holographic hyperlanes unfurl across the archway as the outer wards retract."
        },
        {
            room: "THE VESTIBULE",
            text: "Three crystal lenses focus starlight onto a sealed hatch: 'I have no weight and cannot be held, yet I cross the black between suns faster than any ship.'",
            answer: ["light", "starlight", "photon", "photons", "radiation"],
            hint: "Emitted by every star—starts with 'L'.",
            penalty: 15,
            successText: "The crystal prisms align into a blinding white beam, unlocking the vestibule gate."
        }
    ],
    1: [
        VAULT_PUZZLES[1],
        {
            room: "THE INNER SANCTUM",
            text: "Suspended over a dark reactor shaft, a harmonic console chants: 'Speak my name and you break me. Yet between the galaxies, I reign supreme.'",
            answer: ["silence", "quiet", "stillness"],
            hint: "What the Architects built their monoliths to hold back—starts with 'S'.",
            penalty: 25,
            successText: "The ambient hum softens into a resonant triad. Hard-light walkways solidify across the shaft."
        },
        {
            room: "THE INNER SANCTUM",
            text: "Rows of dormant sentinel spheres turn toward your visor: 'I swallow suns and bend time itself, yet I wear no crown and cast no light.'",
            answer: ["black hole", "blackhole", "singularity", "void", "gravity"],
            hint: "A collapsed stellar core—starts with 'B' or 'S'.",
            penalty: 25,
            successText: "The sentinels power down in unison, sealing their plasma shutters."
        }
    ],
    2: [
        VAULT_PUZZLES[2],
        {
            room: "THE APEX CORE",
            text: "A floating dodecahedron pulses beside the relic pedestal: 'Feed me and I live; give me water and I die. I forge worlds in the hearts of stars.'",
            answer: ["fire", "flame", "plasma", "fusion"],
            hint: "Burns bright without water—starts with 'F'.",
            penalty: 40,
            successText: "The geometric containment cage folds inward, lowering the ancient relics onto the plinth."
        },
        {
            room: "THE APEX CORE",
            text: "The final vault seal ripples like liquid glass: 'I follow you across every sector under starlight, yet vanish completely in pitch darkness.'",
            answer: ["shadow", "shadows", "reflection"],
            hint: "Cast wherever light strikes your hull—starts with 'S'.",
            penalty: 40,
            successText: "The obsidian seal dissolves into cold violet sparks, exposing the Precursor treasury."
        }
    ]
};

let currentVaultRoom = 0;
let activeVaultSequence = VAULT_PUZZLES.slice();
let vaultTransitionTimer = null;
let _vaultHintRevealedForRoom = -1;

// ==========================================
// --- INTERNAL HELPERS ---
// ==========================================

function _vaultEscapeHtml(value) {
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

function _vaultHasPerk(perkId) {
    if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
    if (typeof playerPerks === 'undefined' || !playerPerks) return false;
    if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
    if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
    return false;
}

function _normalizeCipherGuess(raw) {
    return String(raw || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .replace(/^(a|an|the)\s+/i, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function _isXerxesCoreRun() {
    return (typeof _vaultIsXerxesCore !== 'undefined' && _vaultIsXerxesCore) || Boolean(window._vaultIsXerxesCore);
}

function _setXerxesCoreRun(flag) {
    if (typeof _vaultIsXerxesCore !== 'undefined') _vaultIsXerxesCore = Boolean(flag);
    window._vaultIsXerxesCore = Boolean(flag);
}

function _buildVaultSchematicHtml(activeIdx, isComplete = false) {
    const hull = typeof playerHull !== 'undefined' ? Math.floor(playerHull) : 100;
    const maxHull = typeof MAX_PLAYER_HULL !== 'undefined' ? MAX_PLAYER_HULL : 100;
    const ciphers = (typeof playerCargo !== 'undefined' && playerCargo['PRECURSOR_CIPHER']) ? playerCargo['PRECURSOR_CIPHER'] : 0;
    const isXerxes = _isXerxesCoreRun();

    const roomNodes = activeVaultSequence.map((rm, idx) => {
        const cleared = isComplete || idx < activeIdx;
        const current = !isComplete && idx === activeIdx;
        const statusColor = cleared ? 'var(--success)' : (current ? '#DDA0DD' : '#555');
        const statusIcon = cleared ? '✓' : (current ? '▶' : '🔒');
        const statusTag = cleared ? 'UNSEALED' : (current ? 'ACTIVE LOCK' : `LOCKED (-${rm.penalty} HULL)`);

        return `
            <div style="padding:10px; margin-bottom:8px; border-radius:4px; border-left:3px solid ${statusColor}; background:${current ? 'rgba(153,51,255,0.12)' : 'rgba(0,0,0,0.3)'};">
                <div style="font-size:11px; font-weight:bold; color:${statusColor};">${statusIcon} LAYER ${idx + 1}: ${_vaultEscapeHtml(rm.room)}</div>
                <div style="font-size:10px; color:var(--item-desc-color); margin-top:3px;">${statusTag}</div>
            </div>
        `;
    }).join('');

    return `
        <div style="padding:16px;">
            <div style="font-size:10px; color:#DDA0DD; letter-spacing:2px; margin-bottom:10px; border-bottom:1px solid #333; padding-bottom:6px;">
                ${isXerxes ? 'XERXES CORE SCHEMATIC' : 'PRECURSOR VAULT SCHEMATIC'}
            </div>
            ${roomNodes}
            <div class="trade-math-area" style="margin-top:14px; text-align:left; font-size:11px;">
                <div class="trade-stat-row"><span>Hull Integrity:</span> <span style="color:${hull < maxHull * 0.4 ? 'var(--danger)' : 'var(--success)'}; font-weight:bold;">${hull} / ${maxHull}</span></div>
                <div class="trade-stat-row"><span>Precursor Ciphers:</span> <span style="color:${ciphers > 0 ? 'var(--gold-text)' : '#777'}; font-weight:bold;">${ciphers} Available</span></div>
                <div class="trade-stat-row"><span>Hint Sensors:</span> <span style="color:${(_vaultHasPerk('CYBER_SLICER') || _vaultHasPerk('XENO_ARCHAEOLOGIST')) ? 'var(--accent-color)' : '#777'};">${(_vaultHasPerk('CYBER_SLICER') || _vaultHasPerk('XENO_ARCHAEOLOGIST')) ? 'ONLINE' : 'OFFLINE'}</span></div>
            </div>
            <div style="font-size:10px; color:var(--item-desc-color); margin-top:10px; line-height:1.5; font-style:italic;">
                Warning: Incorrect ciphers discharge automated plasma turrets directly into your landing vessel.
            </div>
        </div>
    `;
}

// ==========================================
// --- 3. VAULT UI ENGINE ---
// ==========================================

function enterPrecursorVault(isXerxesCore = false) {
    if (isXerxesCore && typeof xerxesVaultCleared !== 'undefined' && xerxesVaultCleared) {
        if (typeof showToast === 'function') showToast("CORE VAULT ALREADY CLEARED", "info");
        if (typeof logMessage === 'function') {
            logMessage("<span style='color:#DDA0DD'>[ XERXES CORE ] The Precursor Vault is already empty.</span>");
        }
        return;
    }

    if (vaultTransitionTimer) {
        clearTimeout(vaultTransitionTimer);
        vaultTransitionTimer = null;
    }

    _setXerxesCoreRun(isXerxesCore);
    _vaultHintRevealedForRoom = -1;

    // Xerxes Core uses the canonical 3-puzzle sequence; deep-space Tomb/Archive vaults mix from pools
    if (isXerxesCore) {
        activeVaultSequence = VAULT_PUZZLES.slice();
    } else {
        activeVaultSequence = [0, 1, 2].map(tier => {
            const pool = VAULT_EXTRA_POOLS[tier] && VAULT_EXTRA_POOLS[tier].length > 0
                ? VAULT_EXTRA_POOLS[tier]
                : [VAULT_PUZZLES[tier]];
            return pool[Math.floor(Math.random() * pool.length)];
        });
    }

    currentVaultRoom = 0;
    renderVaultRoom();
}

function renderVaultRoom() {
    if (typeof openGenericModal !== 'function') return;

    // --- VICTORY SEQUENCE ---
    if (currentVaultRoom >= activeVaultSequence.length) {
        const isXerxes = _isXerxesCoreRun();
        if (isXerxes) {
            xerxesVaultCleared = true;
            _setXerxesCoreRun(false);
        }

        const maxCap = typeof PLAYER_CARGO_CAPACITY !== 'undefined' ? PLAYER_CARGO_CAPACITY : 50;
        let spaceLeft = maxCap - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);
        const lootNotes = [];

        if (spaceLeft >= 1) {
            playerCargo['PRECURSOR_ARTIFACT'] = (playerCargo['PRECURSOR_ARTIFACT'] || 0) + 1;
            spaceLeft--;
            lootNotes.push(`<span style="color:var(--gold-text); font-weight:bold;">+1x Precursor Artifact</span>`);
        } else {
            lootNotes.push(`<span style="color:var(--warning);">Precursor Artifact left behind (Cargo Hold Full)</span>`);
        }

        // Guaranteed Void Engine Core on Xerxes Core; 65% chance on procedural Tomb/Archive vaults
        if (isXerxes || Math.random() < 0.65) {
            if (spaceLeft >= 1) {
                playerCargo['VOID_ENGINE_CORE'] = (playerCargo['VOID_ENGINE_CORE'] || 0) + 1;
                spaceLeft--;
                lootNotes.push(`<span style="color:#DDA0DD; font-weight:bold;">+1x Void Engine Core</span>`);
            } else {
                lootNotes.push(`<span style="color:var(--warning);">Void Engine Core left behind (Cargo Hold Full)</span>`);
            }
        }

        // Scavenger Protocol bonus Void Crystals
        const hasScavenger = _vaultHasPerk('SCAVENGER_PROTOCOL') || (typeof hasCrewPerk === 'function' && hasCrewPerk('SCAVENGER_PROTOCOL'));
        if (hasScavenger && spaceLeft >= 1) {
            const extraCrystals = Math.min(2, spaceLeft);
            playerCargo['VOID_CRYSTALS'] = (playerCargo['VOID_CRYSTALS'] || 0) + extraCrystals;
            spaceLeft -= extraCrystals;
            lootNotes.push(`<span style="color:var(--accent-color); font-weight:bold;">+${extraCrystals}x Void Crystals (Scavenger)</span>`);
        }

        playerXP += 1500;
        lootNotes.push(`<span style="color:var(--success); font-weight:bold;">+1,500 XP</span>`);

        if (typeof unlockLoreEntry === 'function') {
            unlockLoreEntry("XENO_PRECURSORS");
            unlockLoreEntry("PRECURSOR_ORIGINS");
        }
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
        if (typeof soundManager !== 'undefined') soundManager.playGain();
        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:var(--success); font-weight:bold;">[ PRECURSOR VAULT SECURED ]</span> ${lootNotes.join(' | ')}`);
        }
        if (typeof addMilestone === 'function' && isXerxes) {
            addMilestone("Cleared the Precursor Core Vault beneath Planet Xerxes.");
        }

        const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
        if (typeof autoSaveGame === 'function') autoSaveGame();

        if (!leveledUp) {
            openGenericModal("VAULT SECURED");
            const listEl = document.getElementById('genericModalList');
            const detailEl = document.getElementById('genericDetailContent');
            const actionsEl = document.getElementById('genericModalActions');

            if (listEl) listEl.innerHTML = _buildVaultSchematicHtml(activeVaultSequence.length, true);
            if (detailEl) {
                detailEl.innerHTML = `
                    <div style="text-align:center; padding:34px 20px;">
                        <div style="font-size:60px; filter: drop-shadow(0 0 20px var(--success)); margin-bottom: 18px;">💠</div>
                        <h3 style="color:var(--success); margin:0 0 10px 0;">SYSTEMS OVERRIDDEN</h3>
                        <p style="color:var(--text-color); font-size:14px; line-height:1.6;">You have bypassed all security seals. The ancient technology is yours.</p>
                        <div style="margin-top:18px; padding:14px; background:rgba(0,0,0,0.4); border:1px solid var(--success); border-radius:4px; font-size:13px; line-height:1.75;">
                            ${lootNotes.join('<br>')}
                        </div>
                    </div>
                `;
            }
            if (actionsEl) {
                actionsEl.innerHTML = `<button class="action-button full-width-btn" onclick="closeGenericModal(); if(typeof renderUIStats === 'function') renderUIStats();">EXTRACT LOOT &amp; DEPART</button>`;
            }
        }
        return;
    }

    // --- ACTIVE CHAMBER UI ---
    const room = activeVaultSequence[currentVaultRoom];
    if (!room) return;

    openGenericModal(`PRECURSOR VAULT: ${room.room}`);

    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    if (!listEl || !detailEl || !actionsEl) return;

    const hasCipher = typeof playerCargo !== 'undefined' && (playerCargo['PRECURSOR_CIPHER'] || 0) > 0;
    const canHint = _vaultHasPerk('CYBER_SLICER') || _vaultHasPerk('XENO_ARCHAEOLOGIST');
    const hintShown = _vaultHintRevealedForRoom === currentVaultRoom;

    listEl.innerHTML = _buildVaultSchematicHtml(currentVaultRoom, false);

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 16px;">
            <div style="font-size:48px; margin-bottom:10px; opacity:0.85; filter: drop-shadow(0 0 15px #9933FF);">🏛️</div>
            <h3 style="color:#9933FF; margin:0 0 14px 0; letter-spacing: 2px;">${_vaultEscapeHtml(room.room)}</h3>
            
            <div style="background:rgba(0,0,0,0.5); border:1px solid #9933FF; padding:16px; border-radius:4px; text-align:left;">
                <p style="color:var(--text-color); font-size:13px; line-height:1.6; font-style:italic; margin:0;">
                    "${_vaultEscapeHtml(room.text)}"
                </p>
            </div>

            ${hintShown && room.hint ? `
                <div style="margin-top:12px; padding:10px; background:rgba(0,224,224,0.08); border-left:3px solid var(--accent-color); text-align:left; font-size:12px; color:var(--accent-color);">
                    <b>DECRYPTED HINT:</b> ${_vaultEscapeHtml(room.hint)}
                </div>
            ` : ''}

            <div style="margin-top: 16px; text-align:left;">
                <span style="color:var(--danger); font-size:10px; letter-spacing:1px; display:block; margin-bottom:5px;">SECURITY OVERRIDE TERMINAL (PENALTY: -${room.penalty} HULL)</span>
                <input type="text" id="vaultInput" autocomplete="off" placeholder="ENTER CIPHER..."
                    style="width:100%; background: #000; border: 1px solid #9933FF; color: #DDA0DD; padding: 10px; font-family: 'Roboto Mono', monospace; font-size: 14px; outline: none; text-transform: uppercase;" 
                    onkeydown="if(event.key === 'Enter') submitVaultCipher()">
            </div>
            <div id="vaultFeedback" style="margin-top: 12px; font-weight:bold; font-size:12px; min-height:20px;"></div>
        </div>
    `;

    let btnHtml = `<button class="action-button" style="border-color:#9933FF; color:#DDA0DD; box-shadow: 0 0 10px rgba(153,51,255,0.2);" onclick="submitVaultCipher()">SUBMIT CIPHER</button>`;

    if (hasCipher) {
        btnHtml += `<button class="action-button" style="border-color:var(--gold-text); color:var(--gold-text);" onclick="VaultUtils.bypassWithCipher()">🔑 BYPASS WITH PRECURSOR CIPHER (1x)</button>`;
    }
    if (canHint && !hintShown && room.hint) {
        btnHtml += `<button class="action-button" style="border-color:var(--accent-color); color:var(--accent-color);" onclick="VaultUtils.requestHint()">💻 DECRYPT CIPHER HINT (PERK)</button>`;
    }

    btnHtml += `<button class="action-button danger-btn" onclick="abortVault()">EVACUATE VAULT</button>`;
    actionsEl.innerHTML = btnHtml;

    setTimeout(() => {
        const input = document.getElementById('vaultInput');
        if (input) input.focus();
    }, 100);
}

function _advanceVaultAfterUnlock(successMessage) {
    const inputEl = document.getElementById('vaultInput');
    const feedbackEl = document.getElementById('vaultFeedback');
    const actionsEl = document.getElementById('genericModalActions');

    if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
    if (inputEl) inputEl.disabled = true;
    if (actionsEl) {
        actionsEl.querySelectorAll('button').forEach(b => {
            if (!b.classList.contains('danger-btn')) b.disabled = true;
        });
    }
    if (feedbackEl) {
        feedbackEl.style.color = "var(--success)";
        feedbackEl.innerHTML = `[ CIPHER ACCEPTED ]<br><span style="color:var(--text-color); font-weight:normal;">${_vaultEscapeHtml(successMessage)}</span>`;
    }

    if (vaultTransitionTimer) clearTimeout(vaultTransitionTimer);
    vaultTransitionTimer = setTimeout(() => {
        vaultTransitionTimer = null;
        const modal = document.getElementById('genericModalOverlay');
        if (!modal || modal.style.display === 'none') return;
        currentVaultRoom++;
        renderVaultRoom();
    }, 2400);
}

function submitVaultCipher() {
    const inputEl = document.getElementById('vaultInput');
    const feedbackEl = document.getElementById('vaultFeedback');
    if (!inputEl || !feedbackEl || inputEl.disabled) return;

    const guess = _normalizeCipherGuess(inputEl.value);
    if (guess === "") return;

    const room = activeVaultSequence[currentVaultRoom];
    if (!room) return;

    const accepted = Array.isArray(room.answer)
        ? room.answer.map(_normalizeCipherGuess)
        : [_normalizeCipherGuess(room.answer)];

    const isCorrect = accepted.includes(guess);

    if (isCorrect) {
        _advanceVaultAfterUnlock(room.successText);
    } else {
        if (typeof soundManager !== 'undefined') soundManager.playError();
        if (typeof triggerHaptic === 'function') triggerHaptic(300);

        feedbackEl.style.color = "var(--danger)";
        feedbackEl.innerHTML = `[ INCORRECT ] LETHAL DEFENSES ACTIVATED. HULL INTEGRITY -${room.penalty}`;
        inputEl.value = "";

        if (typeof GameBus !== 'undefined') {
            GameBus.emit('HULL_DAMAGED', { amount: room.penalty, reason: "Vault Defenses" });
        } else {
            playerHull -= room.penalty;
        }

        if (playerHull <= 0) {
            if (vaultTransitionTimer) {
                clearTimeout(vaultTransitionTimer);
                vaultTransitionTimer = null;
            }
            _setXerxesCoreRun(false);
            return;
        }

        // Refresh left schematic & modal bar so hull loss is reflected immediately
        const listEl = document.getElementById('genericModalList');
        if (listEl) listEl.innerHTML = _buildVaultSchematicHtml(currentVaultRoom, false);
        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
        if (typeof renderUIStats === 'function') renderUIStats();
    }
}

function bypassVaultWithCipher() {
    if (typeof playerCargo === 'undefined' || (playerCargo['PRECURSOR_CIPHER'] || 0) < 1) {
        if (typeof showToast === 'function') showToast("NO PRECURSOR CIPHER IN HOLD", "error");
        return;
    }
    const room = activeVaultSequence[currentVaultRoom];
    if (!room) return;

    playerCargo['PRECURSOR_CIPHER'] -= 1;
    if (playerCargo['PRECURSOR_CIPHER'] <= 0) delete playerCargo['PRECURSOR_CIPHER'];
    if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
    if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');

    if (typeof logMessage === 'function') {
        logMessage(`<span style="color:var(--gold-text)">[ VAULT BYPASS ]</span> Consumed 1x Precursor Cipher to collapse ${_vaultEscapeHtml(room.room)} wards.`);
    }
    _advanceVaultAfterUnlock("Quantum cipher resonated with the monolith. " + room.successText);
}

function requestVaultHint() {
    if (!_vaultHasPerk('CYBER_SLICER') && !_vaultHasPerk('XENO_ARCHAEOLOGIST')) return;
    _vaultHintRevealedForRoom = currentVaultRoom;
    if (typeof soundManager !== 'undefined') soundManager.playScan();
    renderVaultRoom();
}

function abortVault() {
    if (vaultTransitionTimer) {
        clearTimeout(vaultTransitionTimer);
        vaultTransitionTimer = null;
    }
    _setXerxesCoreRun(false);
    _vaultHintRevealedForRoom = -1;
    if (typeof logMessage === 'function') {
        logMessage("<span style='color:var(--warning)'>You retreat to your ship, leaving the vault's mysteries unsolved.</span>");
    }
    if (typeof closeGenericModal === 'function') closeGenericModal();
}

// ==========================================
// --- PUBLIC EXPANDABILITY API ---
// ==========================================

window.VaultUtils = {
    bypassWithCipher: bypassVaultWithCipher,
    requestHint: requestVaultHint,
    getPuzzleCount: () => (VAULT_EXTRA_POOLS[0].length + VAULT_EXTRA_POOLS[1].length + VAULT_EXTRA_POOLS[2].length),
    isActive: () => Boolean(vaultTransitionTimer || (document.getElementById('genericModalTitle') && document.getElementById('genericModalTitle').textContent.startsWith('PRECURSOR VAULT'))),
    registerPuzzle: (tierIndex, puzzleDef) => {
        const tier = Math.max(0, Math.min(2, parseInt(tierIndex, 10) || 0));
        if (!puzzleDef || !puzzleDef.text || !puzzleDef.answer) return false;
        VAULT_EXTRA_POOLS[tier].push({
            room: tier === 0 ? "THE VESTIBULE" : (tier === 1 ? "THE INNER SANCTUM" : "THE APEX CORE"),
            penalty: tier === 0 ? 15 : (tier === 1 ? 25 : 40),
            hint: "",
            successText: "The Precursor seal disengages.",
            ...puzzleDef
        });
        return true;
    }
};

// --- END OF FILE vaults.js ---
