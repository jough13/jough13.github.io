
// ==========================================
// --- PRECURSOR PUZZLE VAULTS ---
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

// 2. The Vault Database (You can add as many of these as you want!)
const VAULT_PUZZLES = [
    {
        room: "THE VESTIBULE",
        text: "A massive door sealed by a light-matrix. An ancient inscription translates to: 'I speak without a mouth and hear without ears. I have no body, but I come alive with wind.'",
        answer: ["echo", "an echo"],
        penalty: 15,
        successText: "The light-matrix shifts from hostile red to a welcoming cyan. The heavy stone grinds open."
    },
    {
        room: "THE INNER SANCTUM",
        text: "The walls are lined with stasis pods containing terrifying, multi-limbed horrors. The console asks for the prime directive of the Architects: 'It dictates all, yet has no voice. It consumes all, yet never eats. It ends all, yet has no intent.'",
        answer: ["time", "entropy", "death"],
        penalty: 25,
        successText: "The stasis pods power down safely. A bridge of hard-light extends across the chasm."
    },
    {
        room: "THE APEX CORE",
        text: "The central vault. The final cipher shifts constantly on a floating monolith: 'The more you take, the more you leave behind.'",
        answer: ["footsteps", "footprints", "steps", "space"],
        penalty: 40,
        successText: "The ultimate mechanism unlocks, revealing the shimmering artifacts within."
    }
];

let currentVaultRoom = 0;
let vaultTransitionTimer = null;

// 3. Vault UI Engine
function enterPrecursorVault(isXerxesCore = false) {
    if (isXerxesCore && typeof xerxesVaultCleared !== 'undefined' && xerxesVaultCleared) {
        if (typeof showToast === 'function') showToast("CORE VAULT ALREADY CLEARED", "info");
        logMessage("<span style='color:#DDA0DD'>[ XERXES CORE ] The Precursor Vault is already empty.</span>");
        return;
    }

    if (vaultTransitionTimer) {
        clearTimeout(vaultTransitionTimer);
        vaultTransitionTimer = null;
    }

    if (typeof _vaultIsXerxesCore !== 'undefined') _vaultIsXerxesCore = Boolean(isXerxesCore);
    else window._vaultIsXerxesCore = Boolean(isXerxesCore);

    currentVaultRoom = 0;
    renderVaultRoom();
}

function renderVaultRoom() {
    // Check for Victory!
    if (currentVaultRoom >= VAULT_PUZZLES.length) {
        const isXerxes = (typeof _vaultIsXerxesCore !== 'undefined' && _vaultIsXerxesCore) || Boolean(window._vaultIsXerxesCore);
        if (isXerxes) {
            xerxesVaultCleared = true;
            if (typeof _vaultIsXerxesCore !== 'undefined') _vaultIsXerxesCore = false;
            window._vaultIsXerxesCore = false;
        }

        // Grant Massive Rewards
        let spaceLeft = PLAYER_CARGO_CAPACITY - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);
        const lootNotes = [];

        if (spaceLeft >= 1) {
            playerCargo['PRECURSOR_ARTIFACT'] = (playerCargo['PRECURSOR_ARTIFACT'] || 0) + 1;
            spaceLeft--;
            lootNotes.push(`<span style="color:var(--gold-text); font-weight:bold;">+1x Precursor Artifact</span>`);
        } else {
            lootNotes.push(`<span style="color:var(--warning);">Precursor Artifact left behind (Cargo Hold Full)</span>`);
        }

        if (Math.random() > 0.4) {
            if (spaceLeft >= 1) {
                playerCargo['VOID_ENGINE_CORE'] = (playerCargo['VOID_ENGINE_CORE'] || 0) + 1;
                lootNotes.push(`<span style="color:#DDA0DD; font-weight:bold;">+1x Void Engine Core</span>`);
            } else {
                lootNotes.push(`<span style="color:var(--warning);">Void Engine Core left behind (Cargo Hold Full)</span>`);
            }
        }

        playerXP += 1500;
        lootNotes.push(`<span style="color:var(--success); font-weight:bold;">+1,500 XP</span>`);

        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
        if (typeof soundManager !== 'undefined') soundManager.playGain();
        logMessage(`<span style="color:var(--success); font-weight:bold;">[ PRECURSOR VAULT SECURED ]</span> ${lootNotes.join(' | ')}`);
        if (typeof addMilestone === 'function' && isXerxes) {
            addMilestone("Cleared the Precursor Core Vault beneath Planet Xerxes.");
        }

        const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
        if (typeof autoSaveGame === 'function') autoSaveGame();

        if (!leveledUp) {
            openGenericModal("VAULT SECURED");
            document.getElementById('genericModalList').innerHTML = '';
            document.getElementById('genericDetailContent').innerHTML = `
                <div style="text-align:center; padding:40px 20px;">
                    <div style="font-size:60px; filter: drop-shadow(0 0 20px var(--success)); margin-bottom: 20px;">💠</div>
                    <h3 style="color:var(--success);">SYSTEMS OVERRIDDEN</h3>
                    <p style="color:var(--text-color); font-size:14px; line-height:1.6;">You have bypassed all security measures. The ancient technology is yours.</p>
                    <div style="margin-top:20px; padding:14px; background:rgba(0,0,0,0.4); border:1px solid var(--success); border-radius:4px; font-size:13px; line-height:1.7;">
                        ${lootNotes.join('<br>')}
                    </div>
                </div>
            `;
            document.getElementById('genericModalActions').innerHTML = `<button class="action-button full-width-btn" onclick="closeGenericModal(); if(typeof renderUIStats === 'function') renderUIStats();">EXTRACT LOOT &amp; DEPART</button>`;
        }
        return;
    }

    const room = VAULT_PUZZLES[currentVaultRoom];
    openGenericModal(`PRECURSOR VAULT: ${room.room}`);

    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');

    listEl.innerHTML = '';

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 20px;">
            <div style="font-size:50px; margin-bottom:15px; opacity:0.8; filter: drop-shadow(0 0 15px #9933FF);">🏛️</div>
            <h3 style="color:#9933FF; margin-bottom:15px; letter-spacing: 2px;">${room.room}</h3>
            
            <div style="background:rgba(0,0,0,0.5); border:1px solid #9933FF; padding:20px; border-radius:4px; text-align:left;">
                <p style="color:var(--text-color); font-size:14px; line-height:1.6; font-style:italic;">
                    "${room.text}"
                </p>
            </div>

            <div style="margin-top: 20px; text-align:left;">
                <span style="color:var(--danger); font-size:10px; letter-spacing:1px; display:block; margin-bottom:5px;">SECURITY OVERRIDE TERMINAL</span>
                <input type="text" id="vaultInput" autocomplete="off" placeholder="ENTER CIPHER..."
                    style="width:100%; background: #000; border: 1px solid #9933FF; color: #DDA0DD; padding: 10px; font-family: 'Roboto Mono', monospace; font-size: 14px; outline: none; text-transform: uppercase;" 
                    onkeydown="if(event.key === 'Enter') submitVaultCipher()">
            </div>
            <div id="vaultFeedback" style="margin-top: 15px; font-weight:bold; font-size:12px; min-height:20px;"></div>
        </div>
    `;

    actionsEl.innerHTML = `
        <button class="action-button" style="border-color:#9933FF; color:#9933FF; box-shadow: 0 0 10px rgba(153,51,255,0.2);" onclick="submitVaultCipher()">SUBMIT CIPHER</button>
        <button class="action-button danger-btn" onclick="abortVault()">EVACUATE VAULT</button>
    `;

    setTimeout(() => {
        const input = document.getElementById('vaultInput');
        if (input) input.focus();
    }, 100);
}

function submitVaultCipher() {
    const inputEl = document.getElementById('vaultInput');
    const feedbackEl = document.getElementById('vaultFeedback');
    if (!inputEl || !feedbackEl || inputEl.disabled) return;

    const guess = inputEl.value.trim().toLowerCase();
    if (guess === "") return;

    const room = VAULT_PUZZLES[currentVaultRoom];
    if (!room) return;

    let isCorrect = false;
    if (Array.isArray(room.answer)) {
        isCorrect = room.answer.includes(guess);
    } else {
        isCorrect = (guess === room.answer.toLowerCase());
    }

    if (isCorrect) {
        if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
        feedbackEl.style.color = "var(--success)";
        feedbackEl.innerHTML = `[ CIPHER ACCEPTED ]<br><span style="color:var(--text-color); font-weight:normal;">${room.successText}</span>`;
        inputEl.disabled = true;

        if (vaultTransitionTimer) clearTimeout(vaultTransitionTimer);
        vaultTransitionTimer = setTimeout(() => {
            vaultTransitionTimer = null;
            const modal = document.getElementById('genericModalOverlay');
            if (!modal || modal.style.display === 'none') return; // Player evacuated or closed via X
            currentVaultRoom++;
            renderVaultRoom();
        }, 3000);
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

        if (playerHull <= 0) return;
        if (typeof renderUIStats === 'function') renderUIStats();
    }
}

function abortVault() {
    if (vaultTransitionTimer) {
        clearTimeout(vaultTransitionTimer);
        vaultTransitionTimer = null;
    }
    if (typeof _vaultIsXerxesCore !== 'undefined') _vaultIsXerxesCore = false;
    window._vaultIsXerxesCore = false;
    logMessage("<span style='color:var(--warning)'>You retreat to your ship, leaving the vault's mysteries unsolved.</span>");
    closeGenericModal();
}
