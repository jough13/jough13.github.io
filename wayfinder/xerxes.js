// --- XERXES ROGUE PLANET LOGIC ---

let xerxesPuzzleLevel = 0; // 0 = Locked, 1 = Gate Open, 2 = Level 2, etc.
let xerxesVaultCleared = false;
let _vaultIsXerxesCore = false;

function openXerxesView() {
    updateModalInfoBar('xerxesInfoBar');
    document.getElementById('xerxesOverlay').style.display = 'flex';
    
    // Draw the art
    drawXerxesArt('xerxesCanvas');
    
    // Render the menu
    renderXerxesMenu();
}

function closeXerxesView() {
    document.getElementById('xerxesOverlay').style.display = 'none';
    updateSideBorderVisibility();
}

function drawXerxesArt(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width; const h = canvas.height;
    
    ctx.fillStyle = '#050010'; // Deep dark void
    ctx.fillRect(0,0,w,h);
    
    // Draw the Planet
    const cx = w/2, cy = h/2;
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 70);
    grad.addColorStop(0, '#220044');
    grad.addColorStop(1, '#080010');
    
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(cx, cy, 60, 0, Math.PI*2); ctx.fill();
    
    // Draw the "Spire" lights (City)
    ctx.fillStyle = '#9933FF';
    for(let i=0; i<30; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 20 + Math.random() * 35;
        const lx = cx + Math.cos(ang)*rad;
        const ly = cy + Math.sin(ang)*rad;
        ctx.globalAlpha = Math.random() * 0.8;
        ctx.fillRect(lx, ly, 2, 2);
    }
    ctx.globalAlpha = 1.0;
    
    // Atmosphere Ring
    ctx.strokeStyle = '#551188';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 65, 0, Math.PI*2); ctx.stroke();
}

function renderXerxesMenu() {
    const menu = document.getElementById('xerxesMenu');
    menu.innerHTML = '';
    
    // 1. Standard Services (Always Available)
    const stdBtns = [
        { icon: '⛽', label: 'Black Market Fuel', sub: 'Refuel (Premium)', action: 'xerxesRefuel' },
        { icon: '🔧', label: 'Shadow Dock', sub: 'Repair Hull', action: 'xerxesRepair' }
    ];
    
    stdBtns.forEach(b => {
        menu.innerHTML += `
            <button class="station-action-btn xerxes-btn" onclick="${b.action}()">
                <div class="btn-icon">${b.icon}</div>
                <div>
                    <div class="btn-label">${b.label}</div>
                    <span class="btn-sub">${b.sub}</span>
                </div>
            </button>
        `;
    });

    // --- THE CRYPTARCH (Always available at the Spire) ---
    menu.innerHTML += `
        <button class="station-action-btn xerxes-btn" style="border-left: 3px solid var(--accent-color);" onclick="visitCryptarch()">
            <div class="btn-icon">👁️</div>
            <div>
                <div class="btn-label">The Cryptarch</div>
                <span class="btn-sub" style="color:var(--accent-color)">Decrypt Ancient Engrams</span>
            </div>
        </button>
    `;

    // --- 2. THE BLACK MARKET (Shadow Network) ---
    if (typeof xerxesPuzzleLevel !== 'undefined' && xerxesPuzzleLevel >= 1) {
        // BUY BUTTON
        menu.innerHTML += `
            <button class="station-action-btn xerxes-btn xerxes-spire-btn" onclick="openTradeModal('buy')">
                <div class="btn-icon">💀</div>
                <div>
                    <div class="btn-label">Shadow Network : Buy</div>
                    <span class="btn-sub" style="color:var(--success)">Acquire Contraband</span>
                </div>
            </button>
        `;
        // SELL BUTTON
        menu.innerHTML += `
            <button class="station-action-btn xerxes-btn xerxes-spire-btn" onclick="openTradeModal('sell')">
                <div class="btn-icon">💰</div>
                <div>
                    <div class="btn-label">Shadow Network : Sell</div>
                    <span class="btn-sub" style="color:var(--success)">Fence Goods & Cargo</span>
                </div>
            </button>
        `;
    } else {
        menu.innerHTML += `
            <button class="station-action-btn xerxes-btn" disabled style="opacity:0.5; border-color:#555;">
                <div class="btn-icon">🔒</div>
                <div>
                    <div class="btn-label">Shadow Network</div>
                    <span class="btn-sub" style="color:#888;">Complete Spire Layer 1 to Unlock</span>
                </div>
            </button>
        `;
    }

    // --- 3. THE SPIRE PUZZLE & VAULT INJECTION ---
    if (typeof xerxesPuzzleLevel !== 'undefined' && typeof SPIRE_PUZZLES !== 'undefined' && xerxesPuzzleLevel < SPIRE_PUZZLES.length) {
        const pz = SPIRE_PUZZLES[xerxesPuzzleLevel];
        menu.innerHTML += `
            <button class="station-action-btn xerxes-btn xerxes-spire-btn" onclick="enterTheSpire()">
                <div class="btn-icon">🏯</div>
                <div>
                    <div class="btn-label">${pz.title}</div>
                    <span class="btn-sub" style="color:#DDA0DD">Decrypt Layer ${xerxesPuzzleLevel + 1}</span>
                </div>
            </button>
        `;
    } else if (typeof xerxesVaultCleared !== 'undefined' && xerxesVaultCleared) {
        menu.innerHTML += `
            <button class="station-action-btn xerxes-btn" disabled style="opacity:0.5; border-color:#555;">
                <div class="btn-icon">✓</div>
                <div>
                    <div class="btn-label" style="color:#888;">Core Vault Cleared</div>
                    <span class="btn-sub" style="color:#666;">Sanctum artifacts already extracted</span>
                </div>
            </button>
        `;
    } else {
        // --- THE CORE VAULT (One-time clear) ---
        menu.innerHTML += `
            <button class="station-action-btn xerxes-btn xerxes-spire-btn" style="border-color: #FF33FF; box-shadow: 0 0 15px rgba(255,51,255,0.3);" onclick="closeXerxesView(); enterPrecursorVault(true);">
                <div class="btn-icon" style="color:#FF33FF; filter: drop-shadow(0 0 5px #FF33FF);">🌀</div>
                <div>
                    <div class="btn-label" style="color:#FF33FF;">Descend into the Core</div>
                    <span class="btn-sub" style="color:#DDA0DD;">Enter the Precursor Vault</span>
                </div>
            </button>
        `;
    }
    
   // ... [Spire and Core Vault Code] ...

    // Inject Mission Turn-in & Delivery buttons for Planet Xerxes!
    if (typeof playerActiveMission !== 'undefined' && playerActiveMission) {
        const obj = playerActiveMission.objectives && playerActiveMission.objectives[0] ? playerActiveMission.objectives[0] : null;
        const xerxesName = "Planet Xerxes";
        
        if (!playerActiveMission.isComplete && playerActiveMission.type === "DELIVERY" && obj && obj.destinationName === xerxesName) {
            menu.innerHTML += `
                <button class="station-action-btn xerxes-btn" style="border-color:var(--gold-text); color:var(--gold-text);" onclick="if(typeof handleCompleteDelivery==='function') handleCompleteDelivery(); closeXerxesView();">
                    <div class="btn-icon">📦</div>
                    <div><div class="btn-label">Complete Delivery</div><span class="btn-sub">Offload ${obj.count}x Contraband</span></div>
                </button>`;
        }
        
        if (playerActiveMission.isComplete && (playerActiveMission.giver === xerxesName || playerActiveMission.giver === "Shadow Broker")) {
            menu.innerHTML += `
                <button class="station-action-btn xerxes-btn" style="border-color:var(--success); color:var(--success);" onclick="if(typeof grantMissionRewards==='function') grantMissionRewards(); closeXerxesView();">
                    <div class="btn-icon">🏆</div>
                    <div><div class="btn-label">Claim Reward</div><span class="btn-sub">Receive ${formatNumber(playerActiveMission.rewards.credits)}c</span></div>
                </button>`;
        }
    }

    // --- 4. LEAVE ---
    menu.innerHTML += `
        <button class="station-action-btn xerxes-btn" onclick="closeXerxesView()">
            <div class="btn-icon">🚀</div>
            <div>
                <div class="btn-label">Depart Orbit</div>
                <span class="btn-sub">Return to Deep Space</span>
            </div>
        </button>
    `;
}

function xerxesRefuel() {
    if(playerCredits < 50) { xerxesLog("Dockmaster: 'Credits first, outlander.'", "bad"); return; }
    if(playerFuel >= MAX_FUEL) { xerxesLog("Tanks already full.", "neutral"); return; }
    playerCredits -= 50;
    playerFuel = MAX_FUEL;
    soundManager.playUIHover();
    xerxesLog("Refueled. The fuel smells like sulfur...", "good");
    updateModalInfoBar('xerxesInfoBar');
}

function xerxesRepair() {
    repairShip(); // Reuse standard logic, but it will log to main console behind modal. 
    // Let's add a local log too:
    xerxesLog("Hull plates welded. Crude work, but solid.", "good");
    updateModalInfoBar('xerxesInfoBar');
}

function xerxesLog(msg, type) {
    const log = document.getElementById('xerxesLog');
    const color = type === 'bad' ? '#FF5555' : (type === 'good' ? '#00FF00' : '#DDA0DD');
    log.innerHTML += `<div style="color:${color}">> ${msg}</div>`;
    log.scrollTop = log.scrollHeight;
}

// --- DYNAMIC PUZZLE LOGIC ---

function enterTheSpire() {
    // Safety check: Are we out of puzzles?
    if (xerxesPuzzleLevel >= SPIRE_PUZZLES.length) return;

    const puzzle = SPIRE_PUZZLES[xerxesPuzzleLevel];

    // Hide the standard log to make room for the terminal
    const log = document.getElementById('xerxesLog');
    if (log) log.style.display = "none"; 
    
    // Build the Terminal UI (Now in Shadow Network Purple!)
    const menu = document.getElementById('xerxesMenu');
    menu.innerHTML = `
        <div id="spireTerminal" style="grid-column: span 2; background: #020005; border: 2px solid #9933FF; box-shadow: inset 0 0 30px rgba(153, 51, 255, 0.2), 0 0 15px rgba(153, 51, 255, 0.4); padding: 20px; font-family: 'Roboto Mono', monospace; color: #DDA0DD; height: 340px; display: flex; flex-direction: column; position: relative; border-radius: 4px; transition: all 0.3s;">
            
            <div style="font-size: 10px; letter-spacing: 2px; border-bottom: 1px solid #9933FF; margin-bottom: 10px; padding-bottom: 5px; opacity: 0.8;">
                SHADOW NETWORK // OVERRIDE TERMINAL
            </div>

            <div id="terminalOutput" style="flex: 1; overflow-y: auto; font-size: 13px; line-height: 1.6; text-shadow: 0 0 5px rgba(221, 160, 221, 0.5); white-space: pre-wrap; padding-right: 5px;"></div>
            
            <div style="display: flex; align-items: center; margin-top: 10px; border-top: 1px dashed #9933FF; padding-top: 15px;">
                <span style="margin-right: 10px; font-weight: bold; font-size: 16px; color: #9933FF;">>_</span>
                <input type="text" id="spireInput" autocomplete="off" spellcheck="false"
                    style="flex: 1; background: transparent; border: none; color: #DDA0DD; font-family: 'Roboto Mono', monospace; font-size: 16px; outline: none; text-shadow: 0 0 5px rgba(221, 160, 221, 0.8); text-transform: uppercase;" 
                    onkeydown="if(event.key === 'Enter') checkSpireAnswer()">
            </div>

            <button onclick="abortSpireHack()" style="position: absolute; top: 15px; right: 15px; background: transparent; color: #DDA0DD; border: 1px solid #9933FF; cursor: pointer; padding: 4px 10px; font-family: 'Roboto Mono', monospace; font-size: 10px; transition: 0.2s;">ABORT OVERRIDE</button>
        </div>
    `;
    
    const output = document.getElementById('terminalOutput');
    const input = document.getElementById('spireInput');
    input.disabled = true; // Lock input during boot sequence

    // --- Simulated Boot Sequence Animation ---
    const bootLines = [
        `ESTABLISHING SECURE HANDSHAKE... [OK]`,
        `BYPASSING OUTER FIREWALL... [OK]`,
        `ACCESSING LAYER ${xerxesPuzzleLevel + 1} MAINFRAME...`,
        `<span style="color:#FF5555">WARNING: LETHAL COUNTERMEASURES DETECTED.</span>`,
        `\nENCRYPTION CIPHER ACTIVE:\n"<span style="color:#FFF;">${puzzle.riddle}</span>"\n`,
        `AWAITING DECRYPTION KEY...`
    ];

    let delay = 0;
    bootLines.forEach((line, index) => {
        setTimeout(() => {
            output.innerHTML += line + "<br>";
            output.scrollTop = output.scrollHeight;
            
            // Beep sound for every line of code loaded
            if (typeof soundManager !== 'undefined') soundManager.playUIHover(); 
            
            // Once the boot sequence finishes, unlock the input
            if (index === bootLines.length - 1) {
                input.disabled = false;
                input.focus();
            }
        }, delay);
        
        // Add a dramatic pause right before the riddle displays
        delay += (index === bootLines.length - 2) ? 1200 : 400; 
    });
}

function checkSpireAnswer() {
    if (xerxesPuzzleLevel >= SPIRE_PUZZLES.length) return;

    const puzzle = SPIRE_PUZZLES[xerxesPuzzleLevel];
    const inputEl = document.getElementById('spireInput');
    const output = document.getElementById('terminalOutput');
    const terminal = document.getElementById('spireTerminal');
    
    const answer = inputEl.value.trim().toLowerCase();
    if (answer === "") return;

    // Echo the user's input to the terminal screen
    inputEl.value = "";
    output.innerHTML += `<br><span style="color:#9933FF">>_</span> ${answer.toUpperCase()}<br>`;
    output.scrollTop = output.scrollHeight;

    // --- THE FIX: FORGIVING EVALUATION ---
    let isCorrect = false;
    if (Array.isArray(puzzle.answers)) {
        // Check if the user's typed string CONTAINS any of the accepted answers
        isCorrect = puzzle.answers.some(ans => answer.includes(ans.toLowerCase()));
    } else if (typeof puzzle.answers === 'string') {
        isCorrect = answer.includes(puzzle.answers.toLowerCase());
    }
    
    if (isCorrect) {
        // --- SUCCESS SEQUENCE ---
        inputEl.disabled = true;
        terminal.style.borderColor = "#DDA0DD";
        terminal.style.boxShadow = "inset 0 0 50px rgba(153, 51, 255, 0.4)";
        
        if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
        
        xerxesPuzzleLevel++;

        if (typeof unlockLoreEntry === 'function') unlockLoreEntry("XENO_THE_SPIRE");
        
        // Give Rewards
        if (puzzle.rewardXP > 0) {
            playerXP += puzzle.rewardXP;
            if (typeof showToast === 'function') showToast(`DECRYPTED: +${puzzle.rewardXP} XP`, "success");
        }
        if (puzzle.rewardCredit > 0) {
            playerCredits += puzzle.rewardCredit;
            if (typeof showToast === 'function') showToast(`DATA CACHE: +${puzzle.rewardCredit}c`, "success");
        }

        if (xerxesPuzzleLevel === 1) {
            if (typeof showToast === 'function') showToast("Layer Decrypted. Shadow Network Unlocked.", "success");
        }

        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('xerxesInfoBar');

        // --- BUG FIX: We removed the premature checkLevelUp() from here! ---

        output.innerHTML += `<span style="color:#DDA0DD; font-weight:bold; font-size:16px;">[ ACCESS GRANTED ]</span><br>${puzzle.flavorSuccess}<br><br>Rebooting station interfaces...`;
        output.scrollTop = output.scrollHeight;

        // Auto-close terminal and return to menu after 3 seconds
        setTimeout(() => {
            if (typeof abortSpireHack === 'function') abortSpireHack();
            
            // --- Trigger the Level Up and Auto-Save SAFELY after the terminal closes ---
            if (typeof checkLevelUp === 'function') checkLevelUp();
            if (typeof autoSaveGame === 'function') autoSaveGame(); 
        }, 3000); 
        
    } else {
        // --- FAILURE SEQUENCE ---
        if (typeof soundManager !== 'undefined') soundManager.playError();
        if (typeof triggerHaptic === "function") triggerHaptic(300);
        
        // Route to GameBus so audio/haptics fire properly
        if (typeof GameBus !== 'undefined') {
            GameBus.emit('HULL_DAMAGED', { amount: 15, reason: "Xerxes Spire Defenses" });
        } else {
            playerHull -= 15;
        }
        
        updateModalInfoBar('xerxesInfoBar');
        
        // Visual Red Flash on the Terminal
        terminal.style.backgroundColor = "#220000";
        terminal.style.borderColor = "#FF0000";
        terminal.style.boxShadow = "inset 0 0 40px rgba(255, 0, 0, 0.6)";
        inputEl.style.color = "#FF0000";
        
        output.innerHTML += `<span style="color:#FF5555; font-weight:bold;">[ ACCESS DENIED ]<br>LETHAL COUNTERMEASURE DEPLOYED! Hull Integrity -15.</span><br>`;
        output.scrollTop = output.scrollHeight;

        // Reset colors back to purple after the flash
        setTimeout(() => {
            terminal.style.backgroundColor = "#020005";
            terminal.style.borderColor = "#9933FF";
            terminal.style.boxShadow = "inset 0 0 30px rgba(153, 51, 255, 0.2)";
            inputEl.style.color = "#DDA0DD";
        }, 400);

        if (playerHull <= 0) {
            if (typeof closeXerxesView === 'function') closeXerxesView();
            triggerGameOver(`Vaporized by ${puzzle.title} Protocols`);
        }
    }
}

// Helper to safely exit the hacking minigame
function abortSpireHack() {
    // Restore the standard layout
    const log = document.getElementById('xerxesLog');
    if (log) log.style.display = "block"; 
    
    renderXerxesMenu();
}
