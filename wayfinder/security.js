// --- START OF FILE security.js ---

// ==========================================
// --- CONCORD SEC-COM & SECURITY OFFICE (V2) ---
// ==========================================

(function initSecurityModule() {
    const AMNESTY_COOLDOWN_SD = 30.0;

    // Quest, endgame, relic, and utility items never touched by Voluntary Contraband Amnesty
    const AMNESTY_PROTECTED_IDS = new Set([
        'HOT_CARGO',
        'WAYFINDER_CORE',
        'VOID_ENGINE_CORE',
        'PHASE_SHIFTED_ALLOY',
        'PRECURSOR_DATACUBE',
        'ANCIENT_RELICS',
        'KTHARR_ANCESTRAL_BLADE',
        'SENSOR_DECOY'
    ]);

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
            id: "DERELICT_BLACK_BOX",
            label: "File Salvaged Flight Recorder",
            desc: "Submit recovered ship black-box telemetry to Concord Maritime Safety.",
            credits: 350,
            rep: 3,
            xp: 55,
            loreKey: "XENO_DERELICTS"
        },
        {
            id: "FORBIDDEN_TEXTS",
            label: "Surrender Outlawed Texts",
            desc: "Turn over Directorate-restricted warp and AI manuscripts for archival sealing.",
            credits: 320,
            rep: 3,
            xp: 35,
            loreKey: "FACTION_OBSIDIAN_DIRECTORATE"
        },
        {
            id: "STARDUST_EXOTICA",
            label: "Surrender Stardust Narcotics",
            desc: "Turn over Void-Crystal narcotics to Concord Narcotics Enforcement for incineration.",
            credits: 700,
            rep: 4,
            xp: 40,
            loreKey: "COMMODITY_STARDUST_EXOTICA"
        },
        {
            id: "LIVING_HULL_TISSUE",
            label: "Quarantine Bio-Armor Tissue",
            desc: "Deliver illicit K'tharr bio-matter to Concord Bio-Quarantine labs.",
            credits: 720,
            rep: 4,
            xp: 45,
            loreKey: "COMMODITY_LIVING_HULL_TISSUE"
        },
        {
            id: "ILLEGAL_ORGANS",
            label: "Surrender Bio-Stasis Contraband",
            desc: "Hand over illicit medical cryo-containers to Concord Health Authority.",
            credits: 850,
            rep: 5,
            xp: 50,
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
            id: "OBSIDIAN_TEAR_PLATING",
            label: "Submit Cartel Hull Plating",
            desc: "Deliver sensor-absorbent Eclipse dreadnought armor to Aegis R&D.",
            credits: 1100,
            rep: 7,
            xp: 75,
            loreKey: "COMMODITY_OBSIDIAN_TEAR_PLATING"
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

    const OFFICER_GREETINGS = {
        CLEAN: [
            "Concord Registry shows zero active warrants on your vessel. Keep your transponder unspoofed in Core lanes, and drop by our evidence desk if you recover Cartel ledgers or outlawed AI cores.",
            "Telemetry matches your hull ID, Commander. Smooth flying out there—the rim's been noisy this cycle.",
            "All green on the SEC-COM ledger. If you pull any flight recorders or stolen Aegis medals out of deep-space wreckage, bring them straight to Desk 4.",
            "Customs reports your bay is within maritime tolerances. Thank you for keeping Core space orderly, Captain."
        ],
        VANGUARD: [
            "Desk Officer snaps a crisp salute: 'Aegis Vanguard clearance verified, Commander. All SEC-COM files and priority containment bounties are at your disposal.'",
            "'Always an honor, Vanguard. Fleet Command sends regards—let us know if you need a Class-Omega dossier pulled from the vault.'"
        ],
        WANTED: [
            "You've got red on your SEC-COM ledger, Commander. Settle the full fine, pay down individual citations, or—if you know the right channels—we can reach an understanding.",
            "Docking clamps registered an open warrant on your transponder. Clear your balance before an Aegis patrol decides to collect it in orbit.",
            "Standard maritime code is 500 credits per infraction. Pay in full for a clean slate, or chip away citations in installments.",
            "SEC-COM flagged your callsign three sectors back. Settle your account here before patrol wings escalate to lethal interdiction."
        ]
    };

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

    function _secEscapeJsArg(value) {
        return String(value === undefined || value === null ? "" : value)
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'");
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

    // Persist SEC-COM ledger cleanly inside worldStateDeltas (isUnique: true protects it from GC)
    function _getSeccomLedger() {
        if (typeof worldStateDeltas === 'undefined' || !worldStateDeltas) {
            return { lastAmnestyDate: -999, evidenceFiled: 0, finesPaid: 0, bribesPaid: 0, milestone10: false, isUnique: true };
        }
        if (!worldStateDeltas['SECCOM_LEDGER']) {
            worldStateDeltas['SECCOM_LEDGER'] = {
                lastAmnestyDate: -999,
                evidenceFiled: 0,
                finesPaid: 0,
                bribesPaid: 0,
                milestone10: false,
                isUnique: true
            };
        }
        worldStateDeltas['SECCOM_LEDGER'].isUnique = true;
        return worldStateDeltas['SECCOM_LEDGER'];
    }

    function _checkEvidenceMilestone(ledger) {
        if (!ledger || ledger.milestone10) return;
        if ((ledger.evidenceFiled || 0) >= 10) {
            ledger.milestone10 = true;
            if (typeof addMilestone === 'function') {
                addMilestone("Decorated SEC-COM Informant: Filed 10 contraband and black-box packages with Concord Security.");
            }
        }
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

    function getClearanceTier() {
        const rep = (typeof playerFactionStanding !== 'undefined' && playerFactionStanding) ? (playerFactionStanding['CONCORD'] || 0) : 0;
        const infractions = Math.max(0, typeof playerNotoriety !== 'undefined' ? playerNotoriety : 0);

        if (infractions >= 30 || rep <= -50) {
            return { label: "HOSTILE OUTLAW", color: "var(--danger)", nextHint: "Clear warrants & rebuild Concord standing." };
        }
        if (infractions > 0) {
            return { label: "UNDER WARRANT", color: "var(--warning)", nextHint: "Settle active citations to restore clean registry." };
        }
        if (rep >= 50) {
            return { label: "AEGIS VANGUARD", color: "var(--gold-text)", nextHint: "Max Tier: Dreadnought, 15% Discount & Auxiliary Waiver." };
        }
        if (rep >= 35) {
            return { label: "DEPUTIZED AUXILIARY", color: "var(--success)", nextHint: "Next: 50 Rep (Aegis Dreadnought & 15% Market Discount)." };
        }
        if (rep >= 20) {
            return { label: "ARMORY CLEARED", color: "var(--accent-color)", nextHint: "Next: 30 Rep (Gunship) · 35 Rep (Free Minor Waiver)." };
        }
        if (rep >= 0) {
            return { label: "LICENSED CAPTAIN", color: "var(--text-color)", nextHint: "Next: 20 Rep (Aegis Armory Military Hardware)." };
        }
        return { label: "PROBATIONARY", color: "var(--warning)", nextHint: "File evidence or complete Concord contracts to restore trust." };
    }

    function getFineQuote() {
        const infractions = Math.max(0, typeof playerNotoriety !== 'undefined' ? playerNotoriety : 0);
        const standardFine = infractions * 500;
        const singleCost = 500;
        const batch5Cost = 2500;
        const bribeAmount = infractions > 0 ? Math.max(250, Math.floor(standardFine * 0.5)) : 0;
        const canBribe = _secHasPerk('SILVER_TONGUE') || (typeof hasCrewPerk === 'function' && hasCrewPerk('TRADE_BONUS'));
        const hasEnvoyRebate = _secHasPerk('FACTION_ENVOY');
        const concordRep = (typeof playerFactionStanding !== 'undefined' && playerFactionStanding) ? (playerFactionStanding['CONCORD'] || 0) : 0;

        const ledger = _getSeccomLedger();
        const nowDate = typeof currentGameDate !== 'undefined' ? currentGameDate : 0;
        const elapsed = nowDate < ledger.lastAmnestyDate ? AMNESTY_COOLDOWN_SD : (nowDate - ledger.lastAmnestyDate);
        const amnestyCooldownRemaining = Math.max(0, parseFloat((AMNESTY_COOLDOWN_SD - elapsed).toFixed(1)));
        const amnestyReady = amnestyCooldownRemaining <= 0;
        const canWaive = infractions > 0 && infractions <= 5 && concordRep >= 35 && amnestyReady;

        return {
            infractions,
            standardFine,
            singleCost,
            batch5Cost,
            bribeAmount,
            canBribe,
            hasEnvoyRebate,
            concordRep,
            amnestyReady,
            amnestyCooldownRemaining,
            canWaive
        };
    }

    function _getAmnestySurrenderableItems() {
        if (typeof playerCargo === 'undefined' || typeof COMMODITIES === 'undefined') return [];
        const turnInIdSet = new Set(SECCOM_TURNIN_ITEMS.map(t => t.id));
        const result = [];
        for (const id in playerCargo) {
            if (playerCargo[id] > 0 && COMMODITIES[id] && COMMODITIES[id].illegal) {
                if (!turnInIdSet.has(id) && !AMNESTY_PROTECTED_IDS.has(id)) {
                    result.push({ id, qty: playerCargo[id], name: COMMODITIES[id].name });
                }
            }
        }
        return result;
    }

    function _buildSeccomWireHtml() {
        const alerts = [];

        if (typeof playerActiveBounty !== 'undefined' && playerActiveBounty && playerActiveBounty.targetName) {
            alerts.push(`<span style="color:var(--danger);">🎯 ACTIVE BOLO:</span> <b>${_secEscapeHtml(playerActiveBounty.targetName)}</b> last pinged near [${playerActiveBounty.x}, ${-playerActiveBounty.y}].`);
        }
        if (typeof activeSkirmishes !== 'undefined' && Array.isArray(activeSkirmishes) && activeSkirmishes.length > 0) {
            const sk = activeSkirmishes[0];
            alerts.push(`<span style="color:var(--warning);">⚔️ WARZONE:</span> Concord wing engaged with ${_secEscapeHtml(sk.factionB || 'hostiles')} at [${sk.x}, ${-sk.y}].`);
        }
        if (typeof GameState !== 'undefined' && GameState.world && GameState.world.factionOffsets) {
            const offsets = GameState.world.factionOffsets;
            alerts.push(`<span style="color:var(--accent-color);">📡 BORDER LINE:</span> Eclipse Front <b>${offsets.ECLIPSE}</b> · K'tharr Front <b>+${offsets.KTHARR}</b>`);
        }

        if (alerts.length === 0) return '';
        return `
            <div style="margin-top:12px; padding:9px 10px; background:rgba(0,170,255,0.06); border:1px solid var(--border-color); border-left:3px solid var(--accent-color); border-radius:0 4px 4px 0; text-align:left; font-size:11px; line-height:1.55;">
                <div style="font-size:9px; color:var(--accent-color); letter-spacing:1.5px; font-weight:bold; margin-bottom:4px;">SEC-COM DISPATCH WIRE</div>
                ${alerts.join('<br>')}
            </div>
        `;
    }

    function _buildClearanceRoadmapHtml(concordRep) {
        const tiers = [
            { req: 20, label: "Aegis Armory Military Requisitions" },
            { req: 30, label: "Aegis Gunship Shipyard Commission" },
            { req: 35, label: "Auxiliary Minor Warrant Waiver (≤5 Citations)" },
            { req: 50, label: "Aegis Dreadnought & 15% Concord Market Discount" }
        ];
        return `
            <div class="trade-math-area" style="margin-top:14px; text-align:left; font-size:11px;">
                <div style="font-size:9px; color:var(--accent-color); letter-spacing:1.5px; font-weight:bold; margin-bottom:6px; border-bottom:1px solid #333; padding-bottom:4px;">CONCORD CLEARANCE PRIVILEGES</div>
                ${tiers.map(t => {
                    const ok = concordRep >= t.req;
                    return `<div class="trade-stat-row" style="margin-bottom:4px;">
                        <span style="color:${ok ? 'var(--success)' : 'var(--item-desc-color)'};">${ok ? '✓' : '🔒'} ${t.req}+ Rep</span>
                        <span style="color:${ok ? 'var(--text-color)' : '#666'}; font-weight:${ok ? 'bold' : 'normal'}; text-align:right;">${t.label}</span>
                    </div>`;
                }).join('')}
            </div>
        `;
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
        const clearance = getClearanceTier();
        const ledger = _getSeccomLedger();
        const safeName = _secEscapeHtml(typeof playerName !== 'undefined' ? playerName : "Captain");
        const safeTitle = _secEscapeHtml(typeof playerNotorietyTitle !== 'undefined' ? playerNotorietyTitle : "Clean Record");

        const customsInfo = (typeof StationUtils !== 'undefined' && typeof StationUtils.getCustomsRiskEstimate === 'function')
            ? StationUtils.getCustomsRiskEstimate()
            : { exposedTypes: 0, catchPercent: 0 };

        const turnInMatches = SECCOM_TURNIN_ITEMS.filter(t =>
            typeof playerCargo !== 'undefined' && (playerCargo[t.id] || 0) > 0 &&
            typeof COMMODITIES !== 'undefined' && COMMODITIES[t.id]
        );
        const amnestyItems = _getAmnestySurrenderableItems();

        let totalBatchCreds = 0;
        let totalBatchItems = 0;
        turnInMatches.forEach(item => {
            const q = playerCargo[item.id] || 0;
            totalBatchItems += q;
            totalBatchCreds += item.credits * q;
        });

        let waiverStatusText = "Need 35+ Rep";
        let waiverColor = "#888";
        if (quote.concordRep >= 35) {
            if (!quote.amnestyReady) {
                waiverStatusText = `Cooldown (${quote.amnestyCooldownRemaining} SD)`;
                waiverColor = "var(--warning)";
            } else if (quote.infractions > 5) {
                waiverStatusText = "Max 5 Infractions";
                waiverColor = "var(--danger)";
            } else {
                waiverStatusText = "READY (≤5 Citations)";
                waiverColor = "var(--success)";
            }
        }

        // --- LEFT PANE: WARRANT / COMPLIANCE DOSSIER ---
        const isWanted = quote.infractions > 0;
        listEl.innerHTML = `
            <div style="padding: 16px; text-align: center;">
                <div style="font-size: 50px; margin-bottom: 10px; ${isWanted ? 'animation: pulse-warning 2s infinite;' : 'filter: drop-shadow(0 0 12px var(--accent-color));'}">
                    ${isWanted ? '🚔' : '⚖️'}
                </div>
                <h3 style="color:${isWanted ? 'var(--danger)' : 'var(--accent-color)'}; margin:0 0 4px 0; letter-spacing: 2px;">
                    ${isWanted ? 'ACTIVE WARRANT' : 'SEC-COM COMPLIANCE'}
                </h3>
                <p style="color:var(--text-color); font-weight:bold; margin:0 0 4px 0; font-size:13px;">Captain ${safeName}</p>
                <div style="font-size:10px; color:${clearance.color}; letter-spacing:1.5px; font-weight:bold; margin-bottom:12px;">
                    CLEARANCE: ${clearance.label}
                </div>
                
                <div style="background:${isWanted ? 'rgba(255,0,0,0.1)' : 'rgba(0,224,224,0.08)'}; border:1px solid ${isWanted ? 'var(--danger)' : 'var(--accent-color)'}; padding:10px; border-radius:4px; margin-bottom:12px;">
                    <p style="color:${isWanted ? 'var(--warning)' : 'var(--success)'}; margin:0; font-size:11px; text-transform:uppercase; letter-spacing:1px;">Status: ${safeTitle}</p>
                    <p style="color:${isWanted ? 'var(--danger)' : 'var(--accent-color)'}; margin:5px 0 0 0; font-size:15px; font-weight:bold;">
                        ${isWanted ? `${quote.infractions} Active Infraction${quote.infractions === 1 ? '' : 's'}` : 'RECORD CLEAN'}
                    </p>
                </div>

                <div class="trade-math-area" style="text-align:left; font-size:11px;">
                    <div class="trade-stat-row"><span>Concord Standing:</span> <span style="color:var(--accent-color); font-weight:bold;">${quote.concordRep} Rep</span></div>
                    <div class="trade-stat-row"><span>Auxiliary Waiver:</span> <span style="color:${waiverColor}; font-weight:bold;">${waiverStatusText}</span></div>
                    <div class="trade-stat-row"><span>Exposed Contraband:</span> <span style="color:${customsInfo.exposedTypes > 0 ? 'var(--danger)' : 'var(--success)'}; font-weight:bold;">${customsInfo.exposedTypes > 0 ? `${customsInfo.exposedTypes} Type(s) (${customsInfo.catchPercent}% Risk)` : 'None Detected'}</span></div>
                    <div class="trade-stat-row"><span>Evidence in Hold:</span> <span style="color:${turnInMatches.length > 0 ? 'var(--gold-text)' : '#888'}; font-weight:bold;">${totalBatchItems} Item(s)</span></div>
                    <div class="trade-stat-row" style="margin-top:5px; border-top:1px dashed #333; padding-top:5px;">
                        <span>Career Evidence Filed:</span>
                        <span style="color:var(--text-color);">${ledger.evidenceFiled || 0}</span>
                    </div>
                </div>

                <div style="font-size:10px; color:var(--item-desc-color); margin-top:8px; line-height:1.4; text-align:left;">
                    ${_secEscapeHtml(clearance.nextHint)}
                </div>

                ${_buildSeccomWireHtml()}
            </div>
        `;

        // --- RIGHT PANE: FINE SETTLEMENT, EVIDENCE DESK & VOLUNTARY AMNESTY ---
        let evidenceHtml = '';
        if (turnInMatches.length > 0) {
            evidenceHtml = `
                <div style="margin-top:14px; padding-top:12px; border-top:1px dashed var(--border-color);">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <span style="font-size:10px; color:var(--gold-text); letter-spacing:1.5px; font-weight:bold;">SEC-COM EVIDENCE &amp; CONTAINMENT DESK</span>
                        ${turnInMatches.length > 1 ? `<button class="icon-btn" style="padding:3px 7px; font-size:9px; border-color:var(--gold-text); color:var(--gold-text);" onclick="SecurityUtils.turnInAllEvidence()">FILE ALL (+${_secFormat(totalBatchCreds)}c)</button>` : ''}
                    </div>
                    ${turnInMatches.map(item => {
                        const qty = playerCargo[item.id] || 0;
                        const safeId = _secEscapeJsArg(item.id);
                        return `
                            <div style="background:rgba(0,0,0,0.35); border-left:3px solid var(--accent-color); padding:9px 10px; margin-bottom:8px; border-radius:0 4px 4px 0; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                <div style="text-align:left;">
                                    <div style="color:var(--item-name-color); font-weight:bold; font-size:12px;">${_secEscapeHtml(item.label)} (x${qty})</div>
                                    <div style="color:var(--item-desc-color); font-size:10px; margin-top:2px;">+${_secFormat(item.credits)}c · +${item.rep} Concord Rep · +${item.xp} XP each</div>
                                </div>
                                <div style="display:flex; gap:4px; flex-shrink:0;">
                                    ${qty > 1 ? `<button class="icon-btn" style="padding:5px 7px; font-size:10px; border-color:var(--accent-color); color:var(--accent-color);" onclick="SecurityUtils.turnInEvidence('${safeId}', 1)">1x</button>` : ''}
                                    <button class="icon-btn" style="padding:5px 8px; font-size:10px; border-color:var(--success); color:var(--success);" onclick="SecurityUtils.turnInEvidence('${safeId}', 'ALL')">${qty > 1 ? `ALL (${qty})` : 'TURN IN'}</button>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        }

        let amnestyDropHtml = '';
        if (amnestyItems.length > 0) {
            const totalUnits = amnestyItems.reduce((sum, i) => sum + i.qty, 0);
            const repYield = Math.min(3, Math.max(1, Math.ceil(totalUnits / 4)));
            amnestyDropHtml = `
                <div style="margin-top:12px; padding:10px; background:rgba(255,170,0,0.06); border:1px dashed var(--warning); border-radius:4px; text-align:left; font-size:11px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <div>
                            <div style="color:var(--warning); font-weight:bold; letter-spacing:1px; font-size:10px;">VOLUNTARY CONTRABAND AMNESTY</div>
                            <div style="color:var(--item-desc-color); margin-top:2px;">Surrender ${totalUnits} unit(s) of non-evidence contraband (${amnestyItems.map(i => _secEscapeHtml(i.name)).slice(0, 2).join(', ')}${amnestyItems.length > 2 ? '...' : ''}) with zero fine (+${repYield} Rep${isWanted ? ', -1 Notoriety' : ''}).</div>
                        </div>
                        <button class="icon-btn" style="padding:5px 8px; font-size:10px; border-color:var(--warning); color:var(--warning); flex-shrink:0;" onclick="SecurityUtils.surrenderContraband()">SURRENDER</button>
                    </div>
                </div>
            `;
        }

        const seedIdx = Math.floor(typeof currentGameDate !== 'undefined' ? currentGameDate : 0);
        const greetingPool = isWanted
            ? OFFICER_GREETINGS.WANTED
            : (quote.concordRep >= 50 ? OFFICER_GREETINGS.VANGUARD : OFFICER_GREETINGS.CLEAN);
        const greetingText = greetingPool[Math.abs(seedIdx) % greetingPool.length];

        if (isWanted) {
            detailEl.innerHTML = `
                <div style="padding: 15px;">
                    <h3 style="color:var(--accent-color); margin-top:0;">OUTSTANDING FINES</h3>
                    <p style="font-size: 13px; color:var(--item-desc-color); line-height: 1.5; font-style:italic; background:rgba(0,0,0,0.3); padding:10px; border-left:2px solid var(--accent-color);">
                        "${_secEscapeHtml(greetingText)}"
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
                        ${quote.hasEnvoyRebate ? `<div style="font-size:10px; color:var(--accent-color); text-align:right; margin-top:4px; font-weight:bold;">🤝 Concord Liaison Active: 25% fee rebate upon payment</div>` : ''}
                    </div>
                    ${evidenceHtml}
                    ${amnestyDropHtml}
                </div>
            `;
        } else {
            detailEl.innerHTML = `
                <div style="padding: 15px;">
                    <h3 style="color:var(--success); margin-top:0;">ALL CLEAR, COMMANDER</h3>
                    <p style="font-size: 13px; color:var(--item-desc-color); line-height: 1.55; background:rgba(0,0,0,0.3); padding:12px; border-left:2px solid var(--success);">
                        "${_secEscapeHtml(greetingText)}"
                    </p>
                    ${evidenceHtml || `<div style="margin-top:14px; padding:12px; border:1px dashed var(--border-color); font-size:11px; color:var(--item-desc-color); border-radius:4px; line-height:1.5;">No SEC-COM evidence items detected in your hold.<br><span style="color:var(--accent-color);">Accepts:</span> Stolen Concord Medals, Salvaged Flight Recorders, Outlawed Texts, Stardust Narcotics, Bio-Armor Tissue, Bio-Stasis Contraband, Syndicate Ledgers, Cartel Hull Plating, and Unshackled AI Cores.</div>`}
                    ${amnestyDropHtml}
                    ${_buildClearanceRoadmapHtml(quote.concordRep)}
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

            if (quote.infractions > 5) {
                const canPayOne = playerCredits >= quote.singleCost;
                const canPayFive = playerCredits >= quote.batch5Cost;
                btnHtml += `
                    <div style="display:flex; gap:8px; width:100%;">
                        <button class="action-button" ${!canPayOne ? 'disabled' : ''} style="flex:1; margin:0; padding:10px 6px; font-size:11px; border-color:var(--warning); color:var(--warning);" onclick="processBountyPayment(false, ${quote.singleCost}, 1)">PAY 1 (${_secFormat(quote.singleCost)}c)</button>
                        <button class="action-button" ${!canPayFive ? 'disabled' : ''} style="flex:1; margin:0; padding:10px 6px; font-size:11px; border-color:var(--warning); color:var(--warning);" onclick="processBountyPayment(false, ${quote.batch5Cost}, 5)">PAY 5 (${_secFormat(quote.batch5Cost)}c)</button>
                    </div>
                `;
            } else if (quote.infractions > 1) {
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

        if (typeof openLegendaryBounties === 'function') {
            btnHtml += `<button class="action-button" style="border-color:var(--danger); color:var(--danger);" onclick="openLegendaryBounties()">🎯 SEC-COM HIGH-VALUE TARGETS</button>`;
        }

        btnHtml += `<button class="action-button" style="border-color:#888; color:#888;" onclick="SecurityUtils.returnToConcourse()">◀ BACK TO CONCOURSE</button>`;
        actionsEl.innerHTML = btnHtml;
    }

    function processBountyPayment(isBribe, amount, infractionsToClear = null) {
        const prevNotoriety = typeof playerNotoriety !== 'undefined' ? playerNotoriety : 0;
        if (prevNotoriety <= 0) return;

        const quote = getFineQuote();
        const expectedAmt = isBribe
            ? quote.bribeAmount
            : (infractionsToClear && infractionsToClear < prevNotoriety ? (infractionsToClear * quote.singleCost) : quote.standardFine);
        const payAmt = Math.max(0, Math.floor(Number(amount !== undefined ? amount : expectedAmt) || expectedAmt));

        if (typeof playerCredits === 'undefined' || playerCredits < payAmt) {
            if (typeof showToast === 'function') showToast("INSUFFICIENT FUNDS", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }

        const ledger = _getSeccomLedger();
        playerCredits -= payAmt;

        if (infractionsToClear && infractionsToClear < prevNotoriety) {
            playerNotoriety = Math.max(0, prevNotoriety - infractionsToClear);
            ledger.finesPaid = (ledger.finesPaid || 0) + payAmt;
            if (typeof updateNotorietyTitle === 'function') updateNotorietyTitle();
            if (typeof logMessage === 'function') {
                logMessage(`<span style="color:var(--warning)">[ CITATION PAID ] Settled ${infractionsToClear} infraction${infractionsToClear === 1 ? '' : 's'} for ${_secFormat(payAmt)}c (${playerNotoriety} remaining).</span>`);
            }
            if (typeof showToast === 'function') showToast(`CLEARED ${infractionsToClear} INFRACTION${infractionsToClear === 1 ? '' : 'S'}`, "success");
            if (typeof soundManager !== 'undefined') soundManager.playBuy();
            _secRefreshBars();
            if (typeof autoSaveGame === 'function') autoSaveGame();
            openSecurityOffice();
            return;
        }

        playerNotoriety = 0;
        if (typeof updateNotorietyTitle === 'function') updateNotorietyTitle();

        if (isBribe) {
            ledger.bribesPaid = (ledger.bribesPaid || 0) + payAmt;
            if (typeof logMessage === 'function') {
                logMessage(`<span style="color:var(--gold-text)">[ BRIBE ACCEPTED ] Security logs corrupted. Warrants deleted for ${_secFormat(payAmt)}c.</span>`);
            }
            if (typeof showToast === 'function') showToast("BOUNTY CLEARED (BRIBED)", "success");
        } else {
            ledger.finesPaid = (ledger.finesPaid || 0) + payAmt;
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
        const ledger = _getSeccomLedger();
        ledger.lastAmnestyDate = typeof currentGameDate !== 'undefined' ? currentGameDate : 0;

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

    function turnInEvidence(itemId, count = 'ALL') {
        const def = SECCOM_TURNIN_ITEMS.find(t => t.id === itemId);
        if (!def || typeof playerCargo === 'undefined' || !playerCargo[itemId] || playerCargo[itemId] <= 0) return;

        const owned = playerCargo[itemId];
        const qty = count === 'ALL' ? owned : Math.max(1, Math.min(owned, parseInt(count, 10) || 1));

        const totalCreds = def.credits * qty;
        const totalRep = def.rep * qty;
        const totalXP = def.xp * qty;

        playerCargo[itemId] -= qty;
        if (playerCargo[itemId] <= 0) {
            delete playerCargo[itemId];
            if (window.playerCargoCostBasis) delete window.playerCargoCostBasis[itemId];
        }
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();

        if (typeof playerCredits !== 'undefined') playerCredits += totalCreds;
        if (typeof playerXP !== 'undefined') playerXP += totalXP;
        if (typeof playerFactionStanding !== 'undefined') {
            playerFactionStanding['CONCORD'] = (playerFactionStanding['CONCORD'] || 0) + totalRep;
        }
        if (def.loreKey && typeof unlockLoreEntry === 'function') {
            unlockLoreEntry(def.loreKey);
        }

        const ledger = _getSeccomLedger();
        ledger.evidenceFiled = (ledger.evidenceFiled || 0) + qty;
        _checkEvidenceMilestone(ledger);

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

    function turnInAllEvidence() {
        const matches = SECCOM_TURNIN_ITEMS.filter(t =>
            typeof playerCargo !== 'undefined' && (playerCargo[t.id] || 0) > 0 &&
            typeof COMMODITIES !== 'undefined' && COMMODITIES[t.id]
        );
        if (matches.length === 0) return;

        let grandCreds = 0;
        let grandRep = 0;
        let grandXP = 0;
        let grandCount = 0;

        matches.forEach(def => {
            const qty = playerCargo[def.id] || 0;
            if (qty <= 0) return;
            grandCount += qty;
            grandCreds += def.credits * qty;
            grandRep += def.rep * qty;
            grandXP += def.xp * qty;

            delete playerCargo[def.id];
            if (window.playerCargoCostBasis) delete window.playerCargoCostBasis[def.id];
            if (def.loreKey && typeof unlockLoreEntry === 'function') unlockLoreEntry(def.loreKey);
        });

        if (grandCount <= 0) return;
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();

        if (typeof playerCredits !== 'undefined') playerCredits += grandCreds;
        if (typeof playerXP !== 'undefined') playerXP += grandXP;
        if (typeof playerFactionStanding !== 'undefined') {
            playerFactionStanding['CONCORD'] = (playerFactionStanding['CONCORD'] || 0) + grandRep;
        }

        const ledger = _getSeccomLedger();
        ledger.evidenceFiled = (ledger.evidenceFiled || 0) + grandCount;
        _checkEvidenceMilestone(ledger);

        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:var(--accent-color); font-weight:bold;">[ SEC-COM BULK FILING ]</span> Surrendered ${grandCount} evidence item(s) for <b>+${_secFormat(grandCreds)}c</b>, <b>+${grandRep} Concord Rep</b>, and <b>+${grandXP} XP</b>!`);
        }
        if (typeof showToast === 'function') showToast(`FILED ${grandCount} EVIDENCE (+${_secFormat(grandCreds)}c)`, "success");
        if (typeof soundManager !== 'undefined') soundManager.playGain();

        const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
        _secRefreshBars();
        if (typeof autoSaveGame === 'function') autoSaveGame();
        if (!leveledUp) openSecurityOffice();
    }

    function surrenderContraband(skipConfirm = false) {
        const items = _getAmnestySurrenderableItems();
        if (items.length === 0) return;

        const totalUnits = items.reduce((sum, i) => sum + i.qty, 0);
        const repYield = Math.min(3, Math.max(1, Math.ceil(totalUnits / 4)));

        if (!skipConfirm && typeof showConfirmationModal === 'function') {
            showConfirmationModal(
                `Voluntarily surrender ${totalUnits} unit(s) of contraband to Concord Security under Amnesty Protocol? You will receive no credits, +${repYield} Concord Rep, and -1 Notoriety (if wanted).`,
                () => surrenderContraband(true)
            );
            return;
        }

        items.forEach(item => {
            delete playerCargo[item.id];
            if (window.playerCargoCostBasis) delete window.playerCargoCostBasis[item.id];
        });
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();

        if (typeof playerFactionStanding !== 'undefined') {
            playerFactionStanding['CONCORD'] = (playerFactionStanding['CONCORD'] || 0) + repYield;
        }
        let notNote = "";
        if (typeof playerNotoriety !== 'undefined' && playerNotoriety > 0 && typeof updatePlayerNotoriety === 'function') {
            updatePlayerNotoriety(-1);
            notNote = ", -1 Notoriety";
        }

        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:var(--success)">[ AMNESTY DROP ]</span> Voluntarily surrendered ${totalUnits} unit(s) of contraband to Concord Security (+${repYield} Concord Rep${notNote}).`);
        }
        if (typeof showToast === 'function') showToast("CONTRABAND SURRENDERED (AMNESTY)", "success");
        if (typeof soundManager !== 'undefined') soundManager.playBuy();

        _secRefreshBars();
        if (typeof autoSaveGame === 'function') autoSaveGame();
        openSecurityOffice();
    }

    // ==========================================
    // --- GLOBAL & EXTENSIBLE EXPORTS ---
    // ==========================================

    window.factionAction = factionAction;
    window.openSecurityOffice = openSecurityOffice;
    window.processBountyPayment = processBountyPayment;

    window.SecurityUtils = {
        getFineQuote,
        getClearanceTier,
        getSeccomRecord: () => ({ ..._getSeccomLedger() }),
        getTurnInCatalog: () => SECCOM_TURNIN_ITEMS.slice(),
        invokeAuxiliaryWaiver,
        turnInEvidence,
        turnInAllEvidence,
        surrenderContraband,
        returnToConcourse: _secReturnToConcourse,
        addProtectedAmnestyItem: (itemId) => {
            if (!itemId || typeof itemId !== 'string') return false;
            AMNESTY_PROTECTED_IDS.add(itemId);
            return true;
        },
        registerTurnInItem: (def) => {
            if (!def || !def.id || !def.label) return false;
            const normalized = { credits: 250, rep: 2, xp: 25, desc: "", ...def };
            const idx = SECCOM_TURNIN_ITEMS.findIndex(t => t.id === normalized.id);
            if (idx !== -1) SECCOM_TURNIN_ITEMS[idx] = normalized;
            else SECCOM_TURNIN_ITEMS.push(normalized);
            return true;
        },
        unregisterTurnInItem: (id) => {
            const idx = SECCOM_TURNIN_ITEMS.findIndex(t => t.id === id);
            if (idx === -1) return false;
            SECCOM_TURNIN_ITEMS.splice(idx, 1);
            return true;
        },
        registerOfficerGreeting: (kind, text) => {
            const k = String(kind || 'CLEAN').toUpperCase();
            if (!OFFICER_GREETINGS[k] || !text || typeof text !== 'string') return false;
            OFFICER_GREETINGS[k].push(text.trim());
            return true;
        }
    };
})();

// --- END OF FILE security.js ---
