// ==========================================
// --- SHIPBOARD SYNTHESIS (DEEP CRAFTING) ---
// ==========================================

// Safely store bonuses in a variable we KNOW gets saved to localStorage!
function getCraftingBonuses() {
    if (!worldStateDeltas['CRAFTING_BONUSES']) {
        worldStateDeltas['CRAFTING_BONUSES'] = { hull: 0, shields: 0, fuel: 0, damage: 0 };
    }
    return worldStateDeltas['CRAFTING_BONUSES'];
}

const CRAFTING_RECIPES = {
    CONSUMABLES: [
        { id: "TELEMETRY_PROBE", name: "Telemetry Probe", icon: "🛰️", desc: "A single-use sensor probe for mapping deep space anomalies.", yield: 1, type: "item", req: { TECH_PARTS: 2, MINERALS: 3 } },
        { id: "PRECURSOR_CIPHER", name: "Precursor Cipher", icon: "🔑", desc: "A quantum decryption key. Crucial for cracking Encrypted Engrams in the field.", yield: 1, type: "item", req: { TECH_PARTS: 4, RARE_METALS: 2, VOID_CRYSTALS: 1 } },
        { id: "MEDICAL_SUPPLIES", name: "Medical Supplies", icon: "⚕️", desc: "Synthesize trauma kits and stims. Highly valued during colony outbreaks.", yield: 1, type: "item", req: { GENETIC_SAMPLES: 2, FOOD_SUPPLIES: 1 } },
        { id: "FUEL_CELLS", name: "Emergency Fuel Cells", icon: "🔋", desc: "Refine raw minerals into low-grade hydrogen fuel.", yield: 10, type: "item", req: { MINERALS: 5 } },
        { id: "NANO_REPAIR_KIT", name: "Nano-Repair Kit", icon: "🔧", desc: "A portable canister of smart-matter. Use from cargo hold to repair 25 Hull.", yield: 1, type: "item", req: { MINERALS: 4, TECH_PARTS: 2 } },
        { id: "MINING_DRONE_MK2", name: "Auto-Miner Drone", icon: "🛸", desc: "Autonomous drone that finds and mines asteroids for you.", yield: 1, type: "item", req: { TECH_PARTS: 3, MINERALS: 10 } },
        { id: "COMBAT_DRONE_MK1", name: "Combat Drone", icon: "🚁", desc: "Deploys in combat to deal damage and absorb enemy fire.", yield: 1, type: "item", req: { TECH_PARTS: 5, REFINED_ALLOY: 2 } }
    ],
    REFINERY: [
        { id: "REFINED_ALLOY", name: "Refined Alloy", icon: "⚙️", desc: "Smelt common minerals into high-grade industrial alloy.", yield: 1, type: "item", req: { MINERALS: 10 } },
        { id: "QUANTUM_LENS", name: "Quantum Lens", icon: "👁️", desc: "Focus void energy through tech parts to create a stable quantum lens.", yield: 1, type: "item", req: { VOID_CRYSTALS: 3, TECH_PARTS: 5 } }
    ],
    PROTOTYPES: [
        { id: "WEAPON_VOID_CASTER", name: "Void Caster", icon: "🔫", desc: "Experimental weapon firing void energy. Automatically equips upon fabrication.", yield: 1, type: "component", slot: "weapon", req: { QUANTUM_LENS: 2, REFINED_ALLOY: 5, RARE_METALS: 5 } },
        { id: "SHIELD_AETHER_WARD", name: "Aether Ward", icon: "🛡️", desc: "Prototype shield utilizing phase-shifted tech. Automatically equips upon fabrication.", yield: 1, type: "component", slot: "shield", req: { PHASE_SHIFTED_ALLOY: 1, REFINED_ALLOY: 8, TECH_PARTS: 10 } },
        { id: "ENGINE_SLIPSTREAM", name: "Slipstream Drive", icon: "🚀", desc: "Ultimate sublight engine, reverse-engineered from precursor tech. Automatically equips.", yield: 1, type: "component", slot: "engine", req: { VOID_ENGINE_CORE: 1, REFINED_ALLOY: 10 } },
        { id: "WORMHOLE_STABILIZER", name: "Stargate Ring", icon: "🌌", desc: "Deploy in empty space to build a permanent, 0-risk fast travel point.", yield: 1, type: "item", req: { QUANTUM_LENS: 2, PHASE_SHIFTED_ALLOY: 1, TECH_PARTS: 20 } }
    ],
    UPGRADES: [
        { id: "HEAL", name: "Field Repairs", icon: "🩹", desc: "Instantly patches 25 Hull integrity.", type: "stat", yield: 25, req: { MINERALS: 10 } },
        { id: "MAX_HULL", name: "Reinforced Plating", icon: "🧱", desc: "+5 Max Hull (Permanent)", type: "stat", yield: 5, req: { REFINED_ALLOY: 3, RARE_METALS: 2 } },
        { id: "MAX_SHIELD", name: "Capacitor Overclock", icon: "⚡", desc: "+5 Max Shields (Permanent)", type: "stat", yield: 5, req: { QUANTUM_LENS: 1, TECH_PARTS: 5 } },
        { id: "MAX_FUEL", name: "Fuel Compression", icon: "🛢️", desc: "+10 Max Fuel (Permanent)", type: "stat", yield: 10, req: { TECH_PARTS: 5, VOID_CRYSTALS: 2 } },
        { id: "DAMAGE", name: "Weapon Calibration", icon: "🎯", desc: "+2 Base Damage (Permanent)", type: "stat", yield: 2, req: { GENETIC_SAMPLES: 2, QUANTUM_LENS: 2 } }
    ]
};

let activeCraftingTab = 'CONSUMABLES';

function openCraftingMenu(tab = 'CONSUMABLES') {
    activeCraftingTab = tab;
    openGenericModal("ENGINEERING WORKBENCH");
    
    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');

    // 1. Render Tabs
    let tabsHTML = `
        <div style="display:flex; border-bottom: 1px solid var(--border-color); margin-bottom: 10px; position: sticky; top: 0; background: var(--bg-color); z-index: 5;">
            ${['CONSUMABLES', 'REFINERY', 'PROTOTYPES', 'UPGRADES'].map(t => `
                <div onclick="openCraftingMenu('${t}')" style="flex:1; text-align:center; padding:12px 5px; cursor:pointer; font-size:10px; font-weight:bold; letter-spacing:1px; transition: all 0.2s; ${activeCraftingTab === t ? 'border-bottom:2px solid var(--accent-color); color:var(--accent-color); background: rgba(0,224,224,0.05);' : 'color:var(--item-desc-color);'}">${t}</div>
            `).join('')}
        </div>
    `;

    // 2. Render List for Active Tab
    let listHTML = tabsHTML;
    const recipes = CRAFTING_RECIPES[activeCraftingTab];
    
    recipes.forEach((rec, idx) => {
        let canCraft = true;
        for (const req in rec.req) {
            if ((playerCargo[req] || 0) < rec.req[req]) canCraft = false;
        }
        
        listHTML += `
            <div class="trade-item-row" style="cursor:pointer; opacity:${canCraft ? '1' : '0.4'}; border-left:3px solid ${canCraft ? 'var(--accent-color)' : 'transparent'}; transition: background 0.2s;" onclick="showCraftingDetails('${activeCraftingTab}', ${idx}, ${canCraft})">
                <div style="display:flex; align-items:center; gap:10px;">
                    <span style="font-size:18px; filter: drop-shadow(0 0 5px ${canCraft ? 'var(--accent-color)' : 'transparent'});">${rec.icon}</span>
                    <div style="display:flex; flex-direction:column; gap: 4px;">
                        <span style="color:${canCraft ? 'var(--item-name-color)' : 'var(--item-desc-color)'}; font-weight:bold; font-size:12px;">${rec.name.toUpperCase()}</span>
                        ${rec.type === 'stat' ? `<span style="color:var(--success); font-size:9px;">PERMANENT UPGRADE</span>` : ''}
                        ${rec.type === 'component' ? `<span style="color:#9933FF; font-size:9px;">PROTOTYPE GEAR</span>` : ''}
                    </div>
                </div>
            </div>
        `;
    });

    listEl.innerHTML = listHTML;

    // 3. Default Detail View
    detailEl.innerHTML = `
        <div style="text-align:center; padding: 40px 20px;">
            <div style="font-size:60px; margin-bottom:15px; opacity:0.3; filter: drop-shadow(0 0 15px var(--accent-color));">⚗️</div>
            <h3 style="color:var(--text-color); margin-bottom:10px; letter-spacing:2px;">FABRICATOR IDLE</h3>
            <p style="color:var(--item-desc-color); font-size:13px; line-height:1.6;">
                Select a schematic from the manifest to review required materials and initiate molecular synthesis.
            </p>
        </div>
    `;
    actionsEl.innerHTML = `<button class="action-button full-width-btn" onclick="closeGenericModal()">CLOSE WORKBENCH</button>`;
}

function showCraftingDetails(tab, idx, canCraft) {
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    const rec = CRAFTING_RECIPES[tab][idx];

    let reqHtml = '';
    for (const req in rec.req) {
        const need = rec.req[req];
        const have = playerCargo[req] || 0;
        const hasEnough = have >= need;
        const itemDef = typeof COMMODITIES !== 'undefined' && COMMODITIES[req] ? COMMODITIES[req] : { name: req };
        
        reqHtml += `
            <div style="display:flex; justify-content:space-between; margin-bottom:8px; font-size:13px; border-bottom:1px dashed #333; padding-bottom:4px;">
                <span style="color:var(--text-color);">${itemDef.name}</span>
                <span style="color:${hasEnough ? 'var(--success)' : 'var(--danger)'}; font-weight:bold;">${have} / ${need}</span>
            </div>
        `;
    }

    let yieldText = "";
    if (rec.type === 'item') yieldText = `<span style="color:var(--gold-text);">Yields: ${rec.yield}x ${rec.name}</span>`;
    else if (rec.type === 'stat') yieldText = `<span style="color:var(--success);">Effect: ${rec.desc.split('(')[0]}</span>`;
    else if (rec.type === 'component') yieldText = `<span style="color:#9933FF;">Effect: Installs to ${rec.slot.toUpperCase()} Slot</span>`;

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 15px;">
            <div style="font-size:50px; margin-bottom:10px; filter: drop-shadow(0 0 10px var(--accent-color));">${rec.icon}</div>
            <h3 style="color:var(--accent-color); margin:0; letter-spacing:1px;">${rec.name.toUpperCase()}</h3>
            <p style="font-size:12px; color:var(--item-desc-color); margin:15px 0; line-height:1.5;">${rec.desc}</p>
            
            <div style="background:rgba(0,0,0,0.3); border:1px solid var(--border-color); padding:15px; border-radius:4px; text-align:left;">
                <div style="color:var(--text-color); font-size:11px; margin-bottom:12px; font-weight:bold; letter-spacing:1px; border-bottom:1px solid var(--accent-color); padding-bottom:5px;">REQUIRED MATERIALS:</div>
                ${reqHtml}
                <div style="margin-top:15px; text-align:right; font-size:12px; font-weight:bold;">
                    ${yieldText}
                </div>
            </div>
        </div>
    `;

    if (canCraft) {
        // Prevent healing if hull is already full
        if (rec.id === "HEAL" && playerHull >= MAX_PLAYER_HULL) {
            actionsEl.innerHTML = `
                <button class="action-button danger-btn" disabled>HULL ALREADY AT MAXIMUM</button>
                <button class="action-button" onclick="openCraftingMenu('${tab}')">BACK</button>
            `;
        } 
        // Prevent equipping a prototype if it is already equipped!
        else if (rec.type === 'component' && playerShip.components[rec.slot] === rec.id) {
            actionsEl.innerHTML = `
                <button class="action-button danger-btn" disabled>PROTOTYPE ALREADY INSTALLED</button>
                <button class="action-button" onclick="openCraftingMenu('${tab}')">BACK</button>
            `;
        }
        else {
            actionsEl.innerHTML = `
                <button class="action-button" style="border-color:var(--success); color:var(--success); box-shadow: 0 0 15px rgba(0,255,0,0.2);" onclick="executeCrafting('${tab}', ${idx})">
                    INITIATE SYNTHESIS
                </button>
                <button class="action-button" onclick="openCraftingMenu('${tab}')">CANCEL</button>
            `;
        }
    } else {
        actionsEl.innerHTML = `
            <button class="action-button danger-btn" disabled>INSUFFICIENT MATERIALS</button>
            <button class="action-button" onclick="openCraftingMenu('${tab}')">BACK</button>
        `;
    }
}

function executeCrafting(tab, idx, skipConfirm = false) {
    const rec = CRAFTING_RECIPES[tab] && CRAFTING_RECIPES[tab][idx];
    if (!rec) return;

    // 0. Re-verify all required materials & constraints
    for (const req in rec.req) {
        if ((playerCargo[req] || 0) < rec.req[req]) {
            if (typeof showToast === 'function') showToast("INSUFFICIENT MATERIALS", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return;
        }
    }
    if (rec.id === "HEAL" && playerHull >= MAX_PLAYER_HULL) {
        if (typeof showToast === 'function') showToast("HULL ALREADY AT MAXIMUM", "info");
        return;
    }
    if (rec.type === "component" && playerShip.components[rec.slot] === rec.id) {
        if (typeof showToast === 'function') showToast("PROTOTYPE ALREADY INSTALLED", "info");
        return;
    }

    // Warn before overwriting a hardwired Legendary Boss weapon
    const oldCompId = rec.type === "component" ? playerShip.components[rec.slot] : null;
    const oldCompData = (oldCompId && typeof COMPONENTS_DATABASE !== 'undefined') ? COMPONENTS_DATABASE[oldCompId] : null;

    if (!skipConfirm && oldCompData && oldCompData.cost >= 999999 && typeof showConfirmationModal === 'function') {
        showConfirmationModal(
            `WARNING: Installing ${rec.name} will permanently destroy your hardwired exotic prototype (${oldCompData.name}). Proceed?`,
            () => executeCrafting(tab, idx, true)
        );
        return;
    }

    // Calculate NET cargo weight change for item recipes
    let weightRemoved = 0;
    for (const req in rec.req) {
        const w = (COMMODITIES[req] && COMMODITIES[req].weight !== undefined) ? COMMODITIES[req].weight : 1;
        weightRemoved += (rec.req[req] * w);
    }

    if (rec.type === "item") {
        const weightAdded = ((COMMODITIES[rec.id] && COMMODITIES[rec.id].weight !== undefined) ? COMMODITIES[rec.id].weight : 1) * rec.yield;
        const spaceLeft = PLAYER_CARGO_CAPACITY - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);
        if (spaceLeft + weightRemoved < weightAdded) {
            if (typeof showToast === 'function') showToast("CARGO HOLD FULL", "error");
            return;
        }
    }

    // 1. Deduct ingredients
    for (const req in rec.req) {
        playerCargo[req] -= rec.req[req];
        if (playerCargo[req] <= 0) delete playerCargo[req];
    }

    // 2. Grant the product based on type
    if (rec.type === "item") {
        playerCargo[rec.id] = (playerCargo[rec.id] || 0) + rec.yield;
        logMessage(`<span style="color:var(--success)">[ SYNTHESIS ] Successfully fabricated ${rec.yield}x ${rec.name}.</span>`);
        if (typeof showToast === 'function') showToast("SYNTHESIS COMPLETE", "success");
    }
    else if (rec.type === "stat") {
        if (rec.id === 'HEAL') {
            playerHull = Math.min(MAX_PLAYER_HULL, playerHull + rec.yield);
            logMessage(`<span style="color:var(--success)">[ SYNTHESIS ] Nano-sealant deployed. Hull restored by ${rec.yield}.</span>`);
        } else {
            const bonuses = getCraftingBonuses();
            if (rec.id === 'MAX_HULL') bonuses.hull += rec.yield;
            else if (rec.id === 'MAX_SHIELD') bonuses.shields += rec.yield;
            else if (rec.id === 'MAX_FUEL') bonuses.fuel += rec.yield;
            else if (rec.id === 'DAMAGE') bonuses.damage += rec.yield;

            if (typeof applyPlayerShipStats === 'function') applyPlayerShipStats();
            logMessage(`<span style="color:var(--success)">[ SYNTHESIS ] Permanent upgrade applied: ${rec.name}.</span>`);
        }
        if (typeof showToast === 'function') showToast("UPGRADE APPLIED", "success");
    }
    else if (rec.type === "component") {
        // Safely stow or refund the displaced module before swapping
        let displacedMsg = "";
        if (oldCompId && oldCompId !== 'UTIL_NONE' && oldCompData && oldCompData.cost < 999999) {
            const shouldPreserve = oldCompId.startsWith('PROC_') || oldCompData.cost > 0 || oldCompData.manufacturer === 'UNKNOWN';
            if (shouldPreserve) {
                if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
                const spaceNow = PLAYER_CARGO_CAPACITY - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);
                if (spaceNow >= 1 && typeof COMMODITIES !== 'undefined' && COMMODITIES[oldCompId]) {
                    playerCargo[oldCompId] = (playerCargo[oldCompId] || 0) + 1;
                    displacedMsg = ` (Stowed ${oldCompData.name} in Cargo Hold.)`;
                } else if (oldCompData.cost > 0) {
                    const salvageRefund = Math.floor(oldCompData.cost * 0.5);
                    playerCredits += salvageRefund;
                    displacedMsg = ` (Salvaged ${oldCompData.name} for +${formatNumber(salvageRefund)}c.)`;
                }
            }
        }

        playerShip.components[rec.slot] = rec.id;

        const newCompData = typeof COMPONENTS_DATABASE !== 'undefined' ? COMPONENTS_DATABASE[rec.id] : null;
        if (newCompData && newCompData.stats && newCompData.stats.maxAmmo) {
            playerShip.ammo[rec.id] = newCompData.stats.maxAmmo;
        }
        if (oldCompId !== rec.id && playerShip.ammo[oldCompId]) delete playerShip.ammo[oldCompId];

        if (typeof applyPlayerShipStats === 'function') applyPlayerShipStats();
        logMessage(`<span style="color:#9933FF; font-weight:bold;">[ PROTOTYPE INSTALLED ]</span> The ${rec.name} has been hardwired into your vessel!${displacedMsg}`);
        if (typeof showToast === 'function') showToast("PROTOTYPE INSTALLED", "success");
    }

    // 3. Update global UI, persist, and refresh workbench
    if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
    if (typeof renderUIStats === 'function') renderUIStats();
    if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
    if (typeof autoSaveGame === 'function') autoSaveGame();

    openCraftingMenu(tab);
}
