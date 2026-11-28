
// ==========================================
// --- DEVELOPER DEBUG CONSOLE ---
// ==========================================

function openDevMenu() {
    openGenericModal("🛠️ DEVELOPER CONSOLE 🛠️");
    
    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');

    // Dynamically adjust the pink text so it doesn't vanish on white backgrounds
    const isLight = document.body.classList.contains('light-mode');
    const pinkHex = isLight ? '#CC00CC' : '#FF55FF';

    // Add pointer cursors so they act like real buttons
    listEl.innerHTML = `
        <div class="generic-list-item" onclick="devGiveCredits()" style="cursor: pointer; border-left: 3px solid var(--gold-text);">
            <strong style="color:var(--gold-text);">💰 Inject 100,000 Credits</strong>
            <div style="font-size:11px; color:var(--item-desc-color); margin-top:4px;">Instantly fund your galactic empire.</div>
        </div>
        <div class="generic-list-item" onclick="devGiveColonyItems()" style="cursor: pointer; border-left: 3px solid var(--accent-color);">
            <strong style="color:var(--accent-color);">📦 Spawn Colony Supplies</strong>
            <div style="font-size:11px; color:var(--item-desc-color); margin-top:4px;">Adds 1 Charter, 5 Habs, 2 Atmos, 10 Settlers.</div>
        </div>
        <div class="generic-list-item" onclick="devMaxStats()" style="cursor: pointer; border-left: 3px solid var(--success);">
            <strong style="color:var(--success);">🛠️ Restore Ship Vitals</strong>
            <div style="font-size:11px; color:var(--item-desc-color); margin-top:4px;">Max Hull, Max Shields, Max Fuel.</div>
        </div>
        <div class="generic-list-item" onclick="devLevelUp()" style="cursor: pointer; border-left: 3px solid ${pinkHex};">
            <strong style="color:${pinkHex};">⭐ Power Level (+5)</strong>
            <div style="font-size:11px; color:var(--item-desc-color); margin-top:4px;">Grants 5,000 XP and forces a level up.</div>
        </div>
        <div class="generic-list-item" onclick="enterPrecursorVault()" style="cursor: pointer; border-left: 3px solid #9933FF;">
            <strong style="color:#9933FF;">🏛️ Spawn Precursor Vault</strong>
            <div style="font-size:11px; color:var(--item-desc-color); margin-top:4px;">Instantly trigger the Vault mini-game.</div>
        </div>
    `;

    detailEl.innerHTML = `
        <div style="padding: 40px 20px; text-align: center;">
            <div style="font-size: 50px; margin-bottom: 10px;">⚠️</div>
            <h3 style="color:var(--danger); margin-bottom: 10px;">DEBUG MODE ACTIVE</h3>
            <p style="color:var(--item-desc-color);">Use these tools to bypass the game economy and test new features. Use with caution, as excessive item spawning may exceed your cargo limits.</p>
        </div>
    `;

    actionsEl.innerHTML = `
        <button class="action-button danger-btn" onclick="closeGenericModal()">CLOSE DEV MENU</button>
    `;
}

// --- CHEAT FUNCTIONS ---

function devGiveCredits() {
    playerCredits += 100000;
    if (typeof GameBus !== 'undefined') GameBus.emit('UI_REFRESH_REQUESTED');
    if (typeof soundManager !== 'undefined' && soundManager.playBuy) soundManager.playBuy();
    if (typeof showToast === 'function') showToast("DEV: +100,000 Credits", "success");
}

function devGiveColonyItems() {
    playerCargo["COLONY_CHARTER"] = (playerCargo["COLONY_CHARTER"] || 0) + 1;
    playerCargo["REFINED_ALLOY"] = (playerCargo["REFINED_ALLOY"] || 0) + 100;
    playerCargo["TECH_PARTS"] = (playerCargo["TECH_PARTS"] || 0) + 30;
    playerCargo["FOOD_SUPPLIES"] = (playerCargo["FOOD_SUPPLIES"] || 0) + 40;
    playerCargo["WATER"] = (playerCargo["WATER"] || 0) + 40;
    playerCargo["SETTLER_MANIFEST"] = (playerCargo["SETTLER_MANIFEST"] || 0) + 5;
    if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
    if (typeof soundManager !== 'undefined' && soundManager.playBuy) soundManager.playBuy();
    if (typeof showToast === 'function') showToast("DEV: Colony Gear Spawned", "success");
}

function devMaxStats() {
    playerHull = typeof MAX_PLAYER_HULL !== 'undefined' ? MAX_PLAYER_HULL : 100;
    playerShields = typeof MAX_SHIELDS !== 'undefined' ? MAX_SHIELDS : 50;
    playerFuel = typeof MAX_FUEL !== 'undefined' ? MAX_FUEL : 220;
    if (typeof GameBus !== 'undefined') GameBus.emit('UI_REFRESH_REQUESTED');
    if (typeof showToast === 'function') showToast("DEV: Vitals Restored", "success");
}

function devLevelUp() {
    // Don't manipulate playerLevel directly! Just give enough XP to trigger the UI natively.
    if (typeof xpToNextLevel !== 'undefined') {
        playerXP += xpToNextLevel; 
    } else {
        playerXP += 5000;
    }
    
    if (typeof checkLevelUp === 'function') checkLevelUp();
    if (typeof GameBus !== 'undefined') GameBus.emit('UI_REFRESH_REQUESTED');
    if (typeof showToast === 'function') showToast("DEV: Leveled Up", "success");
}
