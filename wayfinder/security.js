// --- START OF FILE security.js ---

// ==========================================
// --- CONCORD SEC-COM & SECURITY OFFICE ---
// ==========================================

(function initSecurityModule() {
    let _lastAmnestyDate = -999;

    // Data-driven SEC-COM Evidence & Containment Turn-Ins
    const SECCOM_TURNIN_ITEMS = [
        {
            id: "STOLEN_CONCORD_MEDALS",
            label: "Return Stolen Concord Medals",
            desc: "Return fallen patrol officers' service decorations to Aegis Command.",
            credits: 250,
            rep: 3,
            xp: 25,
            loreKey: "FACTION_CONCORD"
        },
        {
            id: "SYNDICATE_LEDGER",
            label: "Surrender Cartel Ledger",
            desc: "Hand over encrypted Eclipse smuggling routes to SEC-COM analysts.",
            credits: 950,
            rep: 6,
            xp: 60,
            loreKey: "FACTION_ECLIPSE_SMUGGLING"
        },
        {
            id: "DERELICT_BLACK_BOX",
            label: "File Salvaged Flight Recorder",
            desc: "Submit recovered ship black-box telemetry to Concord Maritime Safety.",
            credits: 350,
            rep: 3,
            xp: 55,
            loreKey: "XENO_DERELICTS"
        },
        {
            id: "UNSHACKLED_AI",
            label: "Surrender Unshackled AI Core",
            desc: "Deliver an outlawed unshackled AI core for immediate containment.",
            credits: 1400,
            rep: 10,
            xp: 100,
            loreKey: "TECH_UNSHACKLED_AI"
        }
    ];

    // ==========================================
    // --- INTERNAL HELPERS ---
    // ==========================================

    function _secEscapeHtml(value) {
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

    function _secFormat(num) {
        if (typeof formatNumber === 'function') return formatNumber(num);
        return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    function _secHasPerk(perkId) {
        if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
        if (typeof playerPerks === 'undefined' || !playerPerks) return false;
        if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
        if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
        return false;
    }

    function _secRefreshBars() {
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof updateModalInfoBar === 'function') {
            updateModalInfoBar('genericInfoBar');
            updateModalInfoBar('stationInfoBar');
        }
        if (typeof GameBus !== 'undefined') GameBus.emit('UI_REFRESH_REQUESTED');
    }

    function _secReturnToConcourse() {
        if (typeof closeGenericModal === 'function') closeGenericModal();
        const stationEl = document.getElementById('stationOverlay');
        if (stationEl && stationEl.style.display === 'flex' && typeof openStationView === 'function') {
            openStationView();
        }
    }

    function getFineQuote() {
        const infractions = Math.max(0, typeof playerNotoriety !== 'undefined' ? playerNotoriety : 0);
        const standardFine = infractions * 500;
        const singleCost = 500;
        const bribeAmount = Math.floor(standardFine * 0.5);
        const canBribe = _secHasPerk('SILVER_TONGUE') || (typeof hasCrewPerk === 'function' && hasCrewPerk('TRADE_BONUS'));
        const concordRep = (typeof playerFactionStanding !== 'undefined' && playerFactionStanding) ? (playerFactionStanding['CONCORD'] || 0) : 0;
        const nowDate = typeof currentGameDate !== 'undefined' ? currentGameDate : 0;
        const amnestyReady = (nowDate < _lastAmnestyDate) || ((nowDate - _lastAmnestyDate) >= 30.0);
        const canWaive = infractions > 0 && infractions <= 5 && concordRep >= 35 && amnestyReady;

        return {
            infractions,
            standardFine,
            singleCost,
            bribeAmount,
            canBribe,
            concordRep,
            canWaive
        };
    }

    // ==========================================
    // --- LEGACY WRAPPER ---
    // ==========================================

    function factionAction(faction) {
        console.warn(`factionAction('${faction}') is deprecated. Routing to new modular system...`);

        if (faction === 'CONCORD') {
            if (typeof clearConcordBounty === 'function') clearConcordBounty();
            else openSecurityOffice();
        } else if (faction === 'KTHARR') {
            if (typeof openProvingGrounds === 'function') openProvingGrounds();
        } else if (faction === 'ECLIPSE') {
            if (typeof fenceEclipseContraband === 'function') fenceEclipseContraband();
        } else if (typeof logMessage === 'function') {
            logMessage("Faction terminal offline.");
        }
    }

    // ==========================================
    // --- CONCORD SECURITY OFFICE UI ---
    // ==========================================

    function openSecurityOffice() {
        if (typeof openGenericModal !== 'function') return;
        openGenericModal("CONCORD SECURITY OFFICE");

        const listEl = document.getElementById('genericModalList');
        const detailEl = document.getElementById('genericDetailContent');
        const actionsEl = document.getElementById('genericModalActions');
        if (!listEl || !detailEl || !actionsEl) return;

        const quote = getFineQuote();
        const safeName = _secEscapeHtml(typeof playerName !== 'undefined' ? playerName : "Captain");
        const safeTitle = _secEscapeHtml(typeof playerNotorietyTitle !== 'undefined' ? playerNotorietyTitle : "Clean Record");

        // Check customs risk telemetry if StationUtils is available
        const customsInfo = (typeof StationUtils !== 'undefined' && typeof StationUtils.getCustomsRiskEstimate === 'function')
            ? StationUtils.getCustomsRiskEstimate()
            : { exposedTypes: 0, catchPercent: 0 };

        // Check available SEC-COM evidence turn-in items in cargo
        const turnInMatches = SECCOM_TURNIN_ITEMS.filter(t =>
            typeof playerCargo !== 'undefined' && (playerCargo[t.id] || 0) > 0 &&
            typeof COMMODITIES !== 'undefined' && COMMODITIES[t.id]
        );

        // --- LEFT PANE: WARRANT / COMPLIANCE DOSSIER ---
        const isWanted = quote.infractions > 0;
        listEl.innerHTML = `
            <div style="padding: 18px; text-align: center;">
                <div style="font-size: 54px; margin-bottom: 12px; ${isWanted ? 'animation: pulse-warning 2s infinite;' : 'filter: drop-shadow(0 0 12px var(--accent-color));'}">
                    ${isWanted ? '🚔' : '⚖️'}
                </div>
                <h3 style="color:${isWanted ? 'var(--danger)' : 'var(--accent-color)'}; margin:0 0 5px 0; letter-spacing: 2px;">
                    ${isWanted ? 'ACTIVE WARRANT' : 'SEC-COM COMPLIANCE'}
                </h3>
                <p style="color:var(--text-color); font-weight:bold; margin:0 0 14px 0; font-size:13px;">Captain ${safeName}</p>
                
                <div style="background:${isWanted ? 'rgba(255,0,0,0.1)' : 'rgba(0,224,224,0.08)'}; border:1px solid ${isWanted ? 'var(--danger)' : 'var(--accent-color)'}; padding:10px; border-radius:4px; margin-bottom:14px;">
                    <p style="color:${isWanted ? 'var(--warning)' : 'var(--success)'}; margin:0; font-size:11px; text-transform:uppercase; letter-spacing:1px;">Status: ${safeTitle}</p>
                    <p style="color:${isWanted ? 'var(--danger)' : 'var(--accent-color)'}; margin:5px 0 0 0; font-size:15px; font-weight:bold;">
                        ${isWanted ? `${quote.infractions} Active Infraction${quote.infractions === 1 ? '' : 's'}` : 'RECORD CLEAN'}
                    </p>
                </div>

                <div class="trade-math-area" style="text-align:left; font-size:11px;">
                    <div class="trade-stat-row"><span>Concord Standing:</span> <span style="color:var(--accent-color); font-weight:bold;">${quote.concordRep} Rep</span></div>
                    <div class="trade-stat-row"><span>Exposed Contraband:</span> <span style="color:${customsInfo.exposedTypes > 0 ? 'var(--danger)' : 'var(--success)'}; font-weight:bold;">${customsInfo.exposedTypes > 0 ? `${customsInfo.exposedTypes} Type(s) (${customsInfo.catchPercent}% Risk)` : 'None Detected'}</span></div>
                    <div class="trade-stat-row"><span>Evidence in Hold:</span> <span style="color:${turnInMatches.length > 0 ? 'var(--gold-text)' : '#888'}; font-weight:bold;">${turnInMatches.length} Claimable</span></div>
                </div>
            </div>
        `;

        // --- RIGHT PANE: FINE SETTLEMENT OR EVIDENCE DESK ---
        let evidenceHtml = '';
        if (turnInMatches.length > 0) {
            evidenceHtml = `
                <div style="margin-top:16px; padding-top:12px; border-top:1px dashed var(--border-color);">
                    <div style="font-size:10px; color:var(--gold-text); letter-spacing:1.5px; margin-bottom:8px; font-weight:bold;">SEC-COM EVIDENCE &amp; CONTAINMENT DESK</div>
                    ${turnInMatches.map(item => {
                        const qty = playerCargo[item.id] || 0;
                        return `
                            <div style="background:rgba(0,0,0,0.35); border-left:3px solid var(--accent-color); padding:9px 10px; margin-bottom:8px; border-radius:0 4px 4px 0; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                <div style="text-align:left;">
                                    <div style="color:var(--item-name-color); font-weight:bold; font-size:12px;">${_secEscapeHtml(item.label)} (x${qty})</div>
                                    <div style="color:var(--item-desc-color); font-size:10px; margin-top:2px;">+${_secFormat(item.credits)}c · +${item.rep} Concord Rep · +${item.xp} XP</div>
                                </div>
                                <button class="icon-btn" style="padding:5px 8px; font-size:10px; border-color:var(--success); color:var(--success); flex-shrink:0;" onclick="SecurityUtils.turnInEvidence('${item.id}')">TURN IN</button>
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        }

        if (isWanted) {
            detailEl.innerHTML = `
                <div style="padding: 15px;">
                    <h3 style="color:var(--accent-color); margin-top:0;">OUTSTANDING FINES</h3>
                    <p style="font-size: 13px; color:var(--item-desc-color); line-height: 1.5; font-style:italic; background:rgba(0,0,0,0.3); padding:10px; border-left:2px solid var(--accent-color);">
                        "You've got red on your SEC-COM ledger, Commander. Settle the full fine, pay down individual citations, or—if you know the right channels—we can reach an understanding."
                    </p>
                    
                    <div class="trade-math-area" style="margin-top: 14px;">
                        <div class="trade-stat-row">
                            <span>Full Official Fine (${quote.infractions}x):</span> 
                            <span style="color:var(--danger); font-weight:bold;">${_secFormat(quote.standardFine)}c</span>
                        </div>
                        <div class="trade-stat-row">
                            <span>Single Citation Reduction (-1):</span> 
                            <span style="color:var(--warning); font-weight:bold;">${_secFormat(quote.singleCost)}c</span>
                        </div>
                        <div class="trade-stat-row" style="margin-top: 8px; border-top: 1px dashed #333; padding-top: 8px;">
                            <span>Under-the-Table Bribe:</span> 
                            <span style="color:${quote.canBribe ? 'var(--gold-text)' : '#555'}; font-weight:bold;">${_secFormat(quote.bribeAmount)}c</span>
                        </div>
                        <div style="font-size:10px; color:#888; text-align:right; margin-top:4px; font-style:italic;">
                            ${quote.canBribe ? 'Smuggler Crew / Silver Tongue Perk Active' : 'Requires Smuggler Crew or Silver Tongue Perk'}
                        </div>
                    </div>
                    ${evidenceHtml}
                </div>
            `;
        } else {
            detailEl.innerHTML = `
                <div style="padding: 15px;">
                    <h3 style="color:var(--success); margin-top:0;">ALL CLEAR, COMMANDER</h3>
                    <p style="font-size: 13px; color:var(--item-desc-color); line-height: 1.55; background:rgba(0,0,0,0.3); padding:12px; border-left:2px solid var(--success);">
                        "Concord Registry shows zero active warrants on your vessel. Keep your transponder unspoofed in Core lanes, and drop by our evidence desk if you recover Cartel ledgers, stolen medals, or outlawed AI cores."
                    </p>
                    ${evidenceHtml || `<div style="margin-top:16px; padding:12px; border:1px dashed var(--border-color); font-size:11px; color:var(--item-desc-color); border-radius:4px;">No SEC-COM evidence items detected in your hold (accepts Stolen Concord Medals, Syndicate Ledgers, Salvaged Flight Recorders, and Unshackled AI Cores).</div>`}
                </div>
            `;
        }

        // --- ACTION BUTTONS ---
        let btnHtml = '';
        if (isWanted) {
            if (quote.canWaive) {
                btnHtml += `<button class="action-button" style="border-color:var(--success); color:var(--success);" onclick="SecurityUtils.invokeAuxiliaryWaiver()">🎖️ INVOKE AUXILIARY WAIVER (FREE — 35+ REP)</button>`;
            }

            if (playerCredits >= quote.standardFine) {
                btnHtml += `<button class="action-button" style="border-color:var(--accent-color); color:var(--accent-color);" onclick="processBountyPayment(false, ${quote.standardFine})">PAY FULL FINE (${_secFormat(quote.standardFine)}c)</button>`;
            } else {
                btnHtml += `<button class="action-button" disabled>INSUFFICIENT FUNDS FOR FULL FINE (${_secFormat(quote.standardFine)}c)</button>`;
            }

            if (quote.infractions > 1) {
                const canPayOne = playerCredits >= quote.singleCost;
                btnHtml += `<button class="action-button" ${!canPayOne ? 'disabled' : ''} style="border-color:var(--warning); color:var(--warning);" onclick="processBountyPayment(false, ${quote.singleCost}, 1)">PAY 1 CITATION (${_secFormat(quote.singleCost)}c)</button>`;
            }

            if (quote.canBribe) {
                if (playerCredits >= quote.bribeAmount) {
                    btnHtml += `<button class="action-button" style="border-color:var(--gold-text); color:var(--gold-text); box-shadow: 0 0 10px rgba(255,215,0,0.2);" onclick="processBountyPayment(true, ${quote.bribeAmount})">BRIBE OFFICIAL (${_secFormat(quote.bribeAmount)}c)</button>`;
                } else {
                    btnHtml += `<button class="action-button" disabled style="border-color:#555; color:#555;">CANNOT AFFORD BRIBE (${_secFormat(quote.bribeAmount)}c)</button>`;
                }
            }
        }

        btnHtml += `<button class="action-button" style="border-color:#888; color:#888;" onclick="SecurityUtils.returnToConcourse()">◀ BACK TO CONCOURSE</button>`;
        actionsEl.innerHTML = btnHtml;
    }

    function processBountyPayment(isBribe, amount, infractionsToClear = null) {
        const payAmt = Math.max(0, Math.floor(Number(amount) || 0));
        if (typeof playerCredits === 'undefined' || playerCredits < payAmt) {
            if (typeof showToast === 'function') showToast("INSUFFICIENT FUNDS", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }

        const prevNotoriety = typeof playerNotoriety !== 'undefined' ? playerNotoriety : 0;
        if (prevNotoriety <= 0) return;

        playerCredits -= payAmt;

        if (infractionsToClear && infractionsToClear < prevNotoriety) {
            playerNotoriety = Math.max(0, prevNotoriety - infractionsToClear);
            if (typeof updateNotorietyTitle === 'function') updateNotorietyTitle();
            if (typeof logMessage === 'function') {
                logMessage(`<span style="color:var(--warning)">[ CITATION PAID ] Settled ${infractionsToClear} infraction for ${_secFormat(payAmt)}c (${playerNotoriety} remaining).</span>`);
            }
            if (typeof showToast === 'function') showToast(`CLEARED ${infractionsToClear} INFRACTION`, "success");
            if (typeof soundManager !== 'undefined') soundManager.playBuy();
            _secRefreshBars();
            if (typeof autoSaveGame === 'function') autoSaveGame();
            openSecurityOffice();
            return;
        }

        playerNotoriety = 0;
        if (typeof updateNotorietyTitle === 'function') updateNotorietyTitle();

        if (isBribe) {
            if (typeof logMessage === 'function') {
                logMessage(`<span style="color:var(--gold-text)">[ BRIBE ACCEPTED ] Security logs corrupted. Warrants deleted for ${_secFormat(payAmt)}c.</span>`);
            }
            if (typeof showToast === 'function') showToast("BOUNTY CLEARED (BRIBED)", "success");
        } else {
            const repBonus = Math.min(5, Math.floor(prevNotoriety / 5));
            if (repBonus > 0 && typeof playerFactionStanding !== 'undefined') {
                playerFactionStanding['CONCORD'] = (playerFactionStanding['CONCORD'] || 0) + repBonus;
            }
            if (typeof logMessage === 'function') {
                logMessage(`<span style="color:var(--success)">[ FINE PAID ] All outstanding warrants cleared for ${_secFormat(payAmt)}c.${repBonus > 0 ? ` Honest settlement earned +${repBonus} Concord Rep.` : ''}</span>`);
            }
            if (typeof showToast === 'function') showToast("BOUNTY CLEARED", "success");
        }

        if (typeof soundManager !== 'undefined') soundManager.playGain();
        _secRefreshBars();
        if (typeof autoSaveGame === 'function') autoSaveGame();
        _secReturnToConcourse();
    }

    function invokeAuxiliaryWaiver() {
        const quote = getFineQuote();
        if (!quote.canWaive) {
            if (typeof showToast === 'function') showToast("WAIVER REQUIREMENTS NOT MET", "error");
            return;
        }
        _lastAmnestyDate = typeof currentGameDate !== 'undefined' ? currentGameDate : 0;
        playerNotoriety = 0;
        if (typeof updateNotorietyTitle === 'function') updateNotorietyTitle();
        if (typeof logMessage === 'function') {
            logMessage("<span style='color:var(--success)'>[ AUXILIARY WAIVER ]</span> Concord Desk Officer honored your high Aegis standing and expunged all minor citations.");
        }
        if (typeof showToast === 'function') showToast("MINOR WARRANTS WAIVED", "success");
        if (typeof soundManager !== 'undefined') soundManager.playGain();
        _secRefreshBars();
        if (typeof autoSaveGame === 'function') autoSaveGame();
        openSecurityOffice();
    }

    function turnInEvidence(itemId) {
        const def = SECCOM_TURNIN_ITEMS.find(t => t.id === itemId);
        if (!def || typeof playerCargo === 'undefined' || !playerCargo[itemId] || playerCargo[itemId] <= 0) return;

        const qty = playerCargo[itemId];
        const totalCreds = def.credits * qty;
        const totalRep = def.rep * qty;
        const totalXP = def.xp * qty;

        delete playerCargo[itemId];
        if (window.playerCargoCostBasis) delete window.playerCargoCostBasis[itemId];
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();

        if (typeof playerCredits !== 'undefined') playerCredits += totalCreds;
        if (typeof playerXP !== 'undefined') playerXP += totalXP;
        if (typeof playerFactionStanding !== 'undefined') {
            playerFactionStanding['CONCORD'] = (playerFactionStanding['CONCORD'] || 0) + totalRep;
        }
        if (def.loreKey && typeof unlockLoreEntry === 'function') {
            unlockLoreEntry(def.loreKey);
        }

        const itemName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[itemId]) ? COMMODITIES[itemId].name : itemId;
        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:var(--accent-color); font-weight:bold;">[ SEC-COM EVIDENCE ]</span> Surrendered ${qty}x ${_secEscapeHtml(itemName)} for <b>+${_secFormat(totalCreds)}c</b>, <b>+${totalRep} Concord Rep</b>, and <b>+${totalXP} XP</b>.`);
        }
        if (typeof showToast === 'function') showToast(`EVIDENCE FILED: +${_secFormat(totalCreds)}c`, "success");
        if (typeof soundManager !== 'undefined') soundManager.playGain();

        const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
        _secRefreshBars();
        if (typeof autoSaveGame === 'function') autoSaveGame();
        if (!leveledUp) openSecurityOffice();
    }

    // ==========================================
    // --- GLOBAL & EXTENSIBLE EXPORTS ---
    // ==========================================

    window.factionAction = factionAction;
    window.openSecurityOffice = openSecurityOffice;
    window.processBountyPayment = processBountyPayment;

    window.SecurityUtils = {
        getFineQuote,
        invokeAuxiliaryWaiver,
        turnInEvidence,
        returnToConcourse: _secReturnToConcourse,
        registerTurnInItem: (def) => {
            if (!def || !def.id || !def.label) return false;
            const normalized = { credits: 250, rep: 2, xp: 25, desc: "", ...def };
            const idx = SECCOM_TURNIN_ITEMS.findIndex(t => t.id === normalized.id);
            if (idx !== -1) SECCOM_TURNIN_ITEMS[idx] = normalized;
            else SECCOM_TURNIN_ITEMS.push(normalized);
            return true;
        }
    };
})();

// --- END OF FILE security.js ---
