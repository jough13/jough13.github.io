// --- LEGACY WRAPPER (Prevents crashes from old code or events) ---
function factionAction(faction) {
    console.warn(`factionAction('${faction}') is deprecated. Routing to new modular system...`);
    
    if (faction === 'CONCORD') {
        clearConcordBounty();
    } else if (faction === 'KTHARR') {
        if (typeof openProvingGrounds === 'function') openProvingGrounds();
    } else if (faction === 'ECLIPSE') {
        fenceEclipseContraband();
    } else {
        logMessage("Faction terminal offline.");
    }
}

// --- CONCORD SECURITY OFFICE ---

function openSecurityOffice() {
    if (playerNotoriety <= 0) {
        showToast("Record Clean. Have a safe flight.", "info");
        if (typeof soundManager !== 'undefined') soundManager.playUIHover();
        return;
    }

    openGenericModal("CONCORD SECURITY OFFICE");
    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');

    // 1. Calculate Costs & Bribe Eligibility
    const standardFine = playerNotoriety * 500;
    const bribeAmount = Math.floor(standardFine * 0.5); // 50% discount
    const canBribe = playerPerks.has('SILVER_TONGUE') || hasCrewPerk('TRADE_BONUS');

    // 2. Render the Wanted Poster (Left Pane)
    listEl.innerHTML = `
        <div style="padding: 20px; text-align: center;">
            <div style="font-size: 60px; margin-bottom: 15px; animation: pulse-warning 2s infinite;">🚔</div>
            <h3 style="color:var(--danger); margin-bottom:5px; letter-spacing: 2px;">ACTIVE WARRANT</h3>
            <p style="color:var(--text-color); font-weight:bold; margin-bottom:15px;">Target: Captain ${playerName}</p>
            <div style="background:rgba(255,0,0,0.1); border:1px solid var(--danger); padding:10px; border-radius:4px;">
                <p style="color:var(--warning); margin:0; font-size:12px; text-transform:uppercase;">Threat Level: ${playerNotorietyTitle}</p>
                <p style="color:var(--danger); margin:5px 0 0 0; font-size:16px; font-weight:bold;">${playerNotoriety} Infractions</p>
            </div>
        </div>
    `;

    // 3. Render the Dialogue & Math Area (Right Pane)
    detailEl.innerHTML = `
        <div style="padding: 15px;">
            <h3 style="color:var(--accent-color); margin-top:0;">OUTSTANDING FINES</h3>
            <p style="font-size: 13px; color:var(--item-desc-color); line-height: 1.5;">"You've got a lot of red on your ledger, Commander. You can pay the official fine to clear your record, or... maybe we can come to an understanding."</p>
            
            <div class="trade-math-area" style="margin-top: 20px;">
                <div class="trade-stat-row">
                    <span>Official Fine:</span> 
                    <span style="color:var(--danger); font-weight:bold;">${formatNumber(standardFine)}c</span>
                </div>
                <div class="trade-stat-row" style="margin-top: 10px; border-top: 1px solid #333; padding-top: 10px;">
                    <span>Under-the-Table Bribe:</span> 
                    <span style="color:${canBribe ? 'var(--gold-text)' : '#555'}; font-weight:bold;">${formatNumber(bribeAmount)}c</span>
                </div>
                <div style="font-size:10px; color:#888; text-align:right; margin-top:5px; font-style:italic;">
                    ${canBribe ? 'Smuggler Crew / Silver Tongue Perk Active' : 'Requires Smuggler Crew or Silver Tongue Perk'}
                </div>
            </div>
        </div>
    `;

    // 4. Render Action Buttons
    let btnHtml = '';
    
    // Official Pay Button
    if (playerCredits >= standardFine) {
        btnHtml += `<button class="action-button" style="border-color:var(--accent-color); color:var(--accent-color);" onclick="processBountyPayment(false, ${standardFine})">PAY OFFICIAL FINE (${formatNumber(standardFine)}c)</button>`;
    } else {
        btnHtml += `<button class="action-button" disabled>INSUFFICIENT FUNDS (${formatNumber(standardFine)}c)</button>`;
    }

    // Bribe Button
    if (canBribe) {
        if (playerCredits >= bribeAmount) {
            btnHtml += `<button class="action-button" style="border-color:var(--gold-text); color:var(--gold-text); box-shadow: 0 0 10px rgba(255,215,0,0.2);" onclick="processBountyPayment(true, ${bribeAmount})">BRIBE OFFICIAL (${formatNumber(bribeAmount)}c)</button>`;
        } else {
            btnHtml += `<button class="action-button" disabled style="border-color:#555; color:#555;">CANNOT AFFORD BRIBE (${formatNumber(bribeAmount)}c)</button>`;
        }
    }

    actionsEl.innerHTML = btnHtml;
}

function processBountyPayment(isBribe, amount) {
    if (playerCredits < amount) return;
    
    // Deduct credits and clear record
    playerCredits -= amount;
    playerNotoriety = 0;
    updateNotorietyTitle();
    
    if (isBribe) {
        logMessage(`<span style="color:var(--gold-text)">[ BRIBE ACCEPTED ] Security logs corrupted. Warrants deleted for ${formatNumber(amount)}c.</span>`);
        showToast("BOUNTY CLEARED (BRIBED)", "success");
    } else {
        logMessage(`<span style="color:var(--success)">[ FINE PAID ] All outstanding warrants cleared for ${formatNumber(amount)}c.</span>`);
        showToast("BOUNTY CLEARED", "success");
    }

    if (typeof soundManager !== 'undefined') soundManager.playGain();
    
    renderUIStats();
    closeGenericModal();
}
