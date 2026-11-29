// --- START OF FILE crafting.js ---

// ==========================================
// --- SHIPBOARD SYNTHESIS (DEEP CRAFTING V2) ---
// ==========================================

// Safely store permanent bonuses inside worldStateDeltas so they persist across saves
function getCraftingBonuses() {
    if (typeof worldStateDeltas === 'undefined') return { hull: 0, shields: 0, fuel: 0, damage: 0 };
    if (!worldStateDeltas['CRAFTING_BONUSES']) {
        worldStateDeltas['CRAFTING_BONUSES'] = { hull: 0, shields: 0, fuel: 0, damage: 0 };
    }
    return worldStateDeltas['CRAFTING_BONUSES'];
}

const CRAFTING_RECIPES = {
    CONSUMABLES: [
        { id: "TELEMETRY_PROBE", name: "Telemetry Probe", icon: "🛰️", desc: "A single-use sensor probe for mapping deep space anomalies over time.", yield: 1, type: "item", xp: 12, req: { TECH_PARTS: 2, MINERALS: 3 } },
        { id: "PRECURSOR_CIPHER", name: "Precursor Cipher", icon: "🔑", desc: "A quantum decryption key. Crucial for cracking Encrypted Engrams or bypassing Vault locks.", yield: 1, type: "item", xp: 20, req: { TECH_PARTS: 4, RARE_METALS: 2, VOID_CRYSTALS: 1 } },
        { id: "MEDICAL_SUPPLIES", name: "Medical Supplies", icon: "⚕️", desc: "Synthesize trauma kits and stims. Highly valued during colony outbreaks or emergency patching.", yield: 1, type: "item", xp: 10, req: { GENETIC_SAMPLES: 2, FOOD_SUPPLIES: 1 } },
        { id: "FUEL_CELLS", name: "Emergency Fuel Cells", icon: "🔋", desc: "Refine raw minerals into reserve hydrogen fuel cells.", yield: 10, type: "item", xp: 8, req: { MINERALS: 5 } },
        { id: "NANO_REPAIR_KIT", name: "Nano-Repair Kit", icon: "🔧", desc: "A portable canister of smart-matter. Use from cargo hold to repair 35 Hull.", yield: 1, type: "item", xp: 10, req: { MINERALS: 4, TECH_PARTS: 2 } },
        { id: "EMERGENCY_COOLANT_CELL", name: "Cryo-Coolant Cartridge", icon: "🧊", desc: "Pressurized helium flush canister. Zeros out Stealth Heat and patches +10 Hull.", yield: 1, type: "item", xp: 10, req: { WATER: 4, TECH_PARTS: 1 } },
        { id: "OVERCLOCK_CELL", name: "Capacitor Overcharge Cell", icon: "⚡", desc: "High-density plasma capacitor. Instantly restores +60 Shields and vents Stealth Heat.", yield: 1, type: "item", xp: 15, req: { TECH_PARTS: 3, QUANTUM_FLUID: 1 } },
        { id: "SUBSPACE_BEACON", name: "Subspace Recon Beacon", icon: "📡", desc: "Disposable sensor buoy for zero-fuel 12-tile deep-space radar sweeps.", yield: 1, type: "item", xp: 12, req: { TECH_PARTS: 3, MINERALS: 2 } },
        { id: "SENSOR_DECOY", name: "Sensor Decoy", icon: "🛰️", desc: "Spoofing buoy that drops Concord Notoriety by 1 and shakes nearby pursuers.", yield: 1, type: "item", xp: 15, req: { TECH_PARTS: 4, REFINED_ALLOY: 1 } },
        { id: "MINING_DRONE_MK2", name: "Auto-Miner Drone", icon: "🛸", desc: "Autonomous drone that finds, mines, and returns asteroid ore automatically.", yield: 1, type: "item", xp: 18, req: { TECH_PARTS: 3, MINERALS: 10 } },
        { id: "COMBAT_DRONE_MK1", name: "Combat Drone", icon: "🚁", desc: "Deploys in combat to deal passive damage and intercept enemy fire.", yield: 1, type: "item", xp: 20, req: { TECH_PARTS: 5, REFINED_ALLOY: 2 } }
    ],
    REFINERY: [
        { id: "REFINED_ALLOY", name: "Refined Alloy", icon: "⚙️", desc: "Smelt common minerals into high-grade industrial alloy.", yield: 1, type: "item", xp: 10, req: { MINERALS: 10 } },
        { id: "TECH_PARTS", name: "Tech Parts Assembly", icon: "🔌", desc: "Fabricate commercial-grade circuitry from raw ores and rare metals.", yield: 3, type: "item", xp: 12, req: { MINERALS: 6, RARE_METALS: 2 } },
        { id: "HYDROGEN_3", name: "Tritium Enrichment", icon: "❄️", desc: "Concentrate heavy Hydrogen-3 isotopes from purified water and mineral catalysts.", yield: 2, type: "item", xp: 12, req: { WATER: 6, MINERALS: 4 } },
        { id: "QUANTUM_FLUID", name: "Cryo-Gel Condensation", icon: "🧪", desc: "Stabilize super-cooled conductive Quantum Fluid using void crystal lattices.", yield: 2, type: "item", xp: 15, req: { WATER: 4, VOID_CRYSTALS: 1 } },
        { id: "QUANTUM_LENS", name: "Quantum Lens", icon: "👁️", desc: "Focus void energy through tech parts to create a stable quantum lens.", yield: 1, type: "item", xp: 20, req: { VOID_CRYSTALS: 3, TECH_PARTS: 5 } },
        { id: "PHASE_SHIFTED_ALLOY", name: "Phase-Shifted Alloy", icon: "🪞", desc: "Sinter refined alloys under focused void optics to induce quantum phase-shifting.", yield: 1, type: "item", xp: 35, req: { REFINED_ALLOY: 4, VOID_CRYSTALS: 3, QUANTUM_LENS: 1 } }
    ],
    PROTOTYPES: [
        { id: "WEAPON_VOID_CASTER", name: "Void Caster", icon: "🔫", desc: "Experimental weapon firing coherent void energy. Automatically equips upon fabrication.", yield: 1, type: "component", slot: "weapon", xp: 150, req: { QUANTUM_LENS: 2, REFINED_ALLOY: 5, RARE_METALS: 5 } },
        { id: "SHIELD_AETHER_WARD", name: "Aether Ward", icon: "🛡️", desc: "Prototype shield utilizing phase-shifted tech. Automatically equips upon fabrication.", yield: 1, type: "component", slot: "shield", xp: 150, req: { PHASE_SHIFTED_ALLOY: 1, REFINED_ALLOY: 8, TECH_PARTS: 10 } },
        { id: "ENGINE_SLIPSTREAM", name: "Slipstream Drive", icon: "🚀", desc: "Ultimate sublight engine, reverse-engineered from Precursor tech. Automatically equips.", yield: 1, type: "component", slot: "engine", xp: 200, req: { VOID_ENGINE_CORE: 1, REFINED_ALLOY: 10 } },
        { id: "WORMHOLE_STABILIZER", name: "Stargate Ring", icon: "🌌", desc: "Deploy in empty space to anchor a permanent, 0-risk fast travel Stargate.", yield: 1, type: "item", xp: 200, req: { QUANTUM_LENS: 2, PHASE_SHIFTED_ALLOY: 1, TECH_PARTS: 20 } },
        { id: "STATION_CORE", name: "Waystation Core", icon: "🛰️", desc: "Self-assembling orbital core. Deploy in empty space to construct your own Waystation.", yield: 1, type: "item", xp: 180, req: { REFINED_ALLOY: 25, TECH_PARTS: 20, AI_CORE: 1 } }
    ],
    UPGRADES: [
        { id: "HEAL", name: "Field Repairs", icon: "🩹", desc: "Instantly patches 25 Hull integrity.", type: "stat", yield: 25, xp: 5, req: { MINERALS: 10 } },
        { id: "MAX_HULL", name: "Reinforced Plating", icon: "🧱", desc: "+5 Max Hull (Permanent)", type: "stat", yield: 5, xp: 25, req: { REFINED_ALLOY: 3, RARE_METALS: 2 } },
        { id: "MAX_SHIELD", name: "Capacitor Overclock", icon: "⚡", desc: "+5 Max Shields (Permanent)", type: "stat", yield: 5, xp: 25, req: { QUANTUM_LENS: 1, TECH_PARTS: 5 } },
        { id: "MAX_FUEL", name: "Fuel Compression", icon: "🛢️", desc: "+10 Max Fuel (Permanent)", type: "stat", yield: 10, xp: 25, req: { TECH_PARTS: 5, VOID_CRYSTALS: 2 } },
        { id: "DAMAGE", name: "Weapon Calibration", icon: "🎯", desc: "+2 Base Damage (Permanent)", type: "stat", yield: 2, xp: 30, req: { GENETIC_SAMPLES: 2, QUANTUM_LENS: 2 } }
    ]
};

window.CRAFTING_RECIPES = CRAFTING_RECIPES;

let activeCraftingTab = 'CONSUMABLES';
let _selectedCraftingIdx = null;
let _suppressCraftingUiRefresh = false;

// ==========================================
// --- INTERNAL HELPERS ---
// ==========================================

function _craftEscapeHtml(value) {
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

function _getRecipeNetWeightDelta(rec) {
    if (!rec || rec.type !== 'item') return 0;
    let weightRemoved = 0;
    for (const req in rec.req) {
        const w = (typeof COMMODITIES !== 'undefined' && COMMODITIES[req] && COMMODITIES[req].weight !== undefined) ? COMMODITIES[req].weight : 1;
        weightRemoved += (rec.req[req] * w);
    }
    const prodW = (typeof COMMODITIES !== 'undefined' && COMMODITIES[rec.id] && COMMODITIES[rec.id].weight !== undefined) ? COMMODITIES[rec.id].weight : 1;
    return (prodW * (rec.yield || 1)) - weightRemoved;
}

function getMaxCraftableCount(rec) {
    if (!rec || !rec.req || typeof playerCargo === 'undefined') return 0;

    let maxByIngredients = Infinity;
    for (const req in rec.req) {
        const need = rec.req[req];
        const have = playerCargo[req] || 0;
        if (need > 0) {
            maxByIngredients = Math.min(maxByIngredients, Math.floor(have / need));
        }
    }
    if (!isFinite(maxByIngredients) || maxByIngredients <= 0) return 0;

    if (rec.type === 'item') {
        const netDelta = _getRecipeNetWeightDelta(rec);
        if (netDelta > 0) {
            const spaceLeft = (typeof PLAYER_CARGO_CAPACITY !== 'undefined' ? PLAYER_CARGO_CAPACITY : 50) - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);
            const maxBySpace = Math.floor(Math.max(0, spaceLeft) / netDelta);
            return Math.min(maxByIngredients, maxBySpace);
        }
    }
    return maxByIngredients;
}

// ==========================================
// --- WORKBENCH UI ---
// ==========================================

function openCraftingMenu(tab = 'CONSUMABLES', keepSelectionIdx = null) {
    activeCraftingTab = CRAFTING_RECIPES[tab] ? tab : 'CONSUMABLES';
    _selectedCraftingIdx = keepSelectionIdx;

    if (typeof openGenericModal !== 'function') return;
    openGenericModal("ENGINEERING WORKBENCH");

    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    if (!listEl || !detailEl || !actionsEl) return;

    const tabsHTML = `
        <div style="display:flex; border-bottom: 1px solid var(--border-color); margin-bottom: 10px; position: sticky; top: 0; background: var(--bg-color); z-index: 5;">
            ${['CONSUMABLES', 'REFINERY', 'PROTOTYPES', 'UPGRADES'].map(t => `
                <div onclick="openCraftingMenu('${t}')" style="flex:1; text-align:center; padding:12px 4px; cursor:pointer; font-size:10px; font-weight:bold; letter-spacing:1px; transition: all 0.2s; ${activeCraftingTab === t ? 'border-bottom:2px solid var(--accent-color); color:var(--accent-color); background: rgba(0,224,224,0.06);' : 'color:var(--item-desc-color);'}">${t}</div>
            `).join('')}
        </div>
    `;

    let listHTML = tabsHTML;
    const recipes = CRAFTING_RECIPES[activeCraftingTab] || [];

    recipes.forEach((rec, idx) => {
        const maxCraft = getMaxCraftableCount(rec);
        const canCraft = maxCraft > 0;
        const isSelected = _selectedCraftingIdx === idx;
        const isInstalledProto = rec.type === 'component' && typeof playerShip !== 'undefined' && playerShip.components && playerShip.components[rec.slot] === rec.id;

        listHTML += `
            <div class="trade-item-row" style="cursor:pointer; opacity:${canCraft || isInstalledProto ? '1' : '0.45'}; background:${isSelected ? 'rgba(0,224,224,0.1)' : 'transparent'}; border-left:3px solid ${isInstalledProto ? 'var(--success)' : (canCraft ? 'var(--accent-color)' : 'transparent')}; transition: background 0.2s;" onclick="showCraftingDetails('${activeCraftingTab}', ${idx})">
                <div style="display:flex; align-items:center; justify-content:space-between; width:100%; gap:10px;">
                    <div style="display:flex; align-items:center; gap:10px;">
                        <span style="font-size:18px; filter: drop-shadow(0 0 5px ${canCraft ? 'var(--accent-color)' : 'transparent'});">${rec.icon}</span>
                        <div style="display:flex; flex-direction:column; gap: 3px;">
                            <span style="color:${canCraft ? 'var(--item-name-color)' : 'var(--item-desc-color)'}; font-weight:bold; font-size:12px;">${_craftEscapeHtml(rec.name.toUpperCase())}</span>
                            ${rec.type === 'stat' ? `<span style="color:var(--success); font-size:9px;">PERMANENT UPGRADE</span>` : ''}
                            ${rec.type === 'component' ? `<span style="color:#DDA0DD; font-size:9px;">${isInstalledProto ? '✓ INSTALLED' : 'PROTOTYPE GEAR'}</span>` : ''}
                        </div>
                    </div>
                    ${(rec.type === 'item' && maxCraft > 0) ? `<span style="color:var(--success); font-size:10px; font-weight:bold;">x${maxCraft}</span>` : ''}
                </div>
            </div>
        `;
    });

    listEl.innerHTML = listHTML;

    if (keepSelectionIdx !== null && recipes[keepSelectionIdx]) {
        showCraftingDetails(activeCraftingTab, keepSelectionIdx);
        return;
    }

    const bonuses = getCraftingBonuses();
    const bonusSummaryHtml = (activeCraftingTab === 'UPGRADES' || bonuses.hull || bonuses.shields || bonuses.fuel || bonuses.damage)
        ? `
            <div class="trade-math-area" style="text-align:left; margin-top:16px; font-size:11px;">
                <div style="font-size:10px; color:var(--success); letter-spacing:1px; margin-bottom:6px; border-bottom:1px solid #333; padding-bottom:4px;">INSTALLED WORKBENCH AUGMENTATIONS</div>
                <div class="trade-stat-row"><span>Bonus Max Hull:</span> <span style="color:var(--success); font-weight:bold;">+${bonuses.hull || 0}</span></div>
                <div class="trade-stat-row"><span>Bonus Max Shields:</span> <span style="color:var(--accent-color); font-weight:bold;">+${bonuses.shields || 0}</span></div>
                <div class="trade-stat-row"><span>Bonus Max Fuel:</span> <span style="color:var(--warning); font-weight:bold;">+${bonuses.fuel || 0}</span></div>
                <div class="trade-stat-row"><span>Bonus Base Damage:</span> <span style="color:var(--danger); font-weight:bold;">+${bonuses.damage || 0}</span></div>
            </div>
        `
        : '';

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 32px 20px;">
            <div style="font-size:56px; margin-bottom:12px; opacity:0.35; filter: drop-shadow(0 0 15px var(--accent-color));">⚗️</div>
            <h3 style="color:var(--text-color); margin:0 0 10px 0; letter-spacing:2px;">FABRICATOR IDLE</h3>
            <p style="color:var(--item-desc-color); font-size:13px; line-height:1.6;">
                Select a schematic from the manifest to review required materials and initiate molecular synthesis.
            </p>
            ${bonusSummaryHtml}
        </div>
    `;
    actionsEl.innerHTML = `<button class="action-button full-width-btn" onclick="closeGenericModal()">CLOSE WORKBENCH</button>`;
}

function showCraftingDetails(tab, idx) {
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    const rec = CRAFTING_RECIPES[tab] && CRAFTING_RECIPES[tab][idx];
    if (!detailEl || !actionsEl || !rec) return;

    _selectedCraftingIdx = idx;

    let hasAllIngredients = true;
    let reqHtml = '';
    for (const req in rec.req) {
        const need = rec.req[req];
        const have = (typeof playerCargo !== 'undefined' && playerCargo[req]) ? playerCargo[req] : 0;
        const hasEnough = have >= need;
        if (!hasEnough) hasAllIngredients = false;
        const itemDef = (typeof COMMODITIES !== 'undefined' && COMMODITIES[req]) ? COMMODITIES[req] : { name: req };

        reqHtml += `
            <div style="display:flex; justify-content:space-between; margin-bottom:8px; font-size:13px; border-bottom:1px dashed #333; padding-bottom:4px;">
                <span style="color:var(--text-color);">${_craftEscapeHtml(itemDef.name)}</span>
                <span style="color:${hasEnough ? 'var(--success)' : 'var(--danger)'}; font-weight:bold;">${have} / ${need}</span>
            </div>
        `;
    }

    const maxCraftable = getMaxCraftableCount(rec);
    const spaceBlocked = hasAllIngredients && maxCraftable <= 0 && rec.type === 'item';

    let yieldText = "";
    if (rec.type === 'item') yieldText = `<span style="color:var(--gold-text);">Yields: ${rec.yield}x ${_craftEscapeHtml(rec.name)}</span>`;
    else if (rec.type === 'stat') yieldText = `<span style="color:var(--success);">Effect: ${_craftEscapeHtml(rec.desc.split('(')[0])}</span>`;
    else if (rec.type === 'component') yieldText = `<span style="color:#DDA0DD;">Effect: Installs to ${rec.slot.toUpperCase()} Slot (stows/refunds old gear)</span>`;

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 15px;">
            <div style="font-size:48px; margin-bottom:10px; filter: drop-shadow(0 0 10px var(--accent-color));">${rec.icon}</div>
            <h3 style="color:var(--accent-color); margin:0; letter-spacing:1px;">${_craftEscapeHtml(rec.name.toUpperCase())}</h3>
            <p style="font-size:12px; color:var(--item-desc-color); margin:12px 0; line-height:1.5;">${_craftEscapeHtml(rec.desc)}</p>
            
            <div style="background:rgba(0,0,0,0.3); border:1px solid var(--border-color); padding:14px; border-radius:4px; text-align:left;">
                <div style="color:var(--text-color); font-size:11px; margin-bottom:10px; font-weight:bold; letter-spacing:1px; border-bottom:1px solid var(--accent-color); padding-bottom:5px;">REQUIRED MATERIALS:</div>
                ${reqHtml}
                <div style="margin-top:12px; text-align:right; font-size:12px; font-weight:bold;">
                    ${yieldText}
                </div>
                ${rec.xp ? `<div style="margin-top:4px; text-align:right; font-size:10px; color:var(--accent-color);">Engineering Bonus: +${rec.xp} XP</div>` : ''}
            </div>
        </div>
    `;

    if (rec.id === "HEAL" && typeof playerHull !== 'undefined' && typeof MAX_PLAYER_HULL !== 'undefined' && playerHull >= MAX_PLAYER_HULL) {
        actionsEl.innerHTML = `
            <button class="action-button danger-btn" disabled>HULL ALREADY AT MAXIMUM</button>
            <button class="action-button" onclick="openCraftingMenu('${tab}')">BACK</button>
        `;
    } else if (rec.type === 'component' && typeof playerShip !== 'undefined' && playerShip.components && playerShip.components[rec.slot] === rec.id) {
        actionsEl.innerHTML = `
            <button class="action-button danger-btn" disabled>PROTOTYPE ALREADY INSTALLED</button>
            <button class="action-button" onclick="openCraftingMenu('${tab}')">BACK</button>
        `;
    } else if (spaceBlocked) {
        actionsEl.innerHTML = `
            <button class="action-button danger-btn" disabled>INSUFFICIENT CARGO SPACE</button>
            <button class="action-button" onclick="openCraftingMenu('${tab}')">BACK</button>
        `;
    } else if (hasAllIngredients && maxCraftable > 0) {
        let batchHtml = '';
        if (rec.type === 'item' && maxCraftable > 1) {
            const batch5 = Math.min(5, maxCraftable);
            batchHtml = `
                <div style="display:flex; gap:8px; width:100%; margin-bottom:4px;">
                    ${maxCraftable >= 2 ? `<button class="action-button" style="flex:1; margin:0; padding:8px; font-size:11px; border-color:var(--accent-color); color:var(--accent-color);" onclick="CraftingUtils.craftBatch('${tab}', ${idx}, ${batch5})">SYNTHESIZE x${batch5}</button>` : ''}
                    ${maxCraftable > batch5 ? `<button class="action-button" style="flex:1; margin:0; padding:8px; font-size:11px; border-color:var(--gold-text); color:var(--gold-text);" onclick="CraftingUtils.craftBatch('${tab}', ${idx}, ${maxCraftable})">MAX (x${maxCraftable})</button>` : ''}
                </div>
            `;
        }

        actionsEl.innerHTML = `
            <button class="action-button" style="border-color:var(--success); color:var(--success); box-shadow: 0 0 15px rgba(0,255,0,0.2);" onclick="executeCrafting('${tab}', ${idx})">
                INITIATE SYNTHESIS (x1)
            </button>
            ${batchHtml}
            <button class="action-button" onclick="openCraftingMenu('${tab}')">BACK</button>
        `;
    } else {
        actionsEl.innerHTML = `
            <button class="action-button danger-btn" disabled>INSUFFICIENT MATERIALS</button>
            <button class="action-button" onclick="openCraftingMenu('${tab}')">BACK</button>
        `;
    }
}

function executeCrafting(tab, idx, skipConfirm = false) {
    const rec = CRAFTING_RECIPES[tab] && CRAFTING_RECIPES[tab][idx];
    if (!rec) return false;

    // 0. Re-verify all required materials & constraints
    for (const req in rec.req) {
        if ((playerCargo[req] || 0) < rec.req[req]) {
            if (typeof showToast === 'function') showToast("INSUFFICIENT MATERIALS", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return false;
        }
    }
    if (rec.id === "HEAL" && playerHull >= MAX_PLAYER_HULL) {
        if (typeof showToast === 'function') showToast("HULL ALREADY AT MAXIMUM", "info");
        return false;
    }
    if (rec.type === "component" && playerShip.components[rec.slot] === rec.id) {
        if (typeof showToast === 'function') showToast("PROTOTYPE ALREADY INSTALLED", "info");
        return false;
    }

    const oldCompId = rec.type === "component" ? playerShip.components[rec.slot] : null;
    const oldCompData = (oldCompId && typeof COMPONENTS_DATABASE !== 'undefined') ? COMPONENTS_DATABASE[oldCompId] : null;

    if (!skipConfirm && oldCompData && oldCompData.cost >= 999999 && typeof showConfirmationModal === 'function') {
        showConfirmationModal(
            `WARNING: Installing ${rec.name} will permanently destroy your hardwired exotic prototype (${oldCompData.name}). Proceed?`,
            () => executeCrafting(tab, idx, true)
        );
        return false;
    }

    // Net cargo capacity verification
    if (rec.type === "item") {
        const netDelta = _getRecipeNetWeightDelta(rec);
        const spaceLeft = (typeof PLAYER_CARGO_CAPACITY !== 'undefined' ? PLAYER_CARGO_CAPACITY : 50) - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);
        if (spaceLeft < netDelta) {
            if (typeof showToast === 'function') showToast("CARGO HOLD FULL", "error");
            if (typeof soundManager !== 'undefined') soundManager.playError();
            return false;
        }
    }

    // 1. Deduct ingredients
    for (const req in rec.req) {
        playerCargo[req] -= rec.req[req];
        if (playerCargo[req] <= 0) {
            delete playerCargo[req];
            if (window.playerCargoCostBasis) delete window.playerCargoCostBasis[req];
        }
    }

    // 2. Grant the product
    if (rec.type === "item") {
        playerCargo[rec.id] = (playerCargo[rec.id] || 0) + rec.yield;
        if (!_suppressCraftingUiRefresh) {
            logMessage(`<span style="color:var(--success)">[ SYNTHESIS ] Successfully fabricated ${rec.yield}x ${_craftEscapeHtml(rec.name)}.</span>`);
            if (typeof showToast === 'function') showToast("SYNTHESIS COMPLETE", "success");
        }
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

            // Top off the newly added maximum capacity cleanly
            if (rec.id === 'MAX_HULL') playerHull = Math.min(MAX_PLAYER_HULL, playerHull + rec.yield);
            else if (rec.id === 'MAX_SHIELD') playerShields = Math.min(MAX_SHIELDS, playerShields + rec.yield);
            else if (rec.id === 'MAX_FUEL') playerFuel = Math.min(MAX_FUEL, playerFuel + rec.yield);

            logMessage(`<span style="color:var(--success)">[ SYNTHESIS ] Permanent upgrade applied: ${_craftEscapeHtml(rec.name)}.</span>`);
        }
        if (typeof showToast === 'function') showToast("UPGRADE APPLIED", "success");
    }
    else if (rec.type === "component") {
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
        if (rec.slot === 'shield') playerShields = MAX_SHIELDS;
        logMessage(`<span style="color:#9933FF; font-weight:bold;">[ PROTOTYPE INSTALLED ]</span> The ${_craftEscapeHtml(rec.name)} has been hardwired into your vessel!${_craftEscapeHtml(displacedMsg)}`);
        if (typeof showToast === 'function') showToast("PROTOTYPE INSTALLED", "success");
    }

    // Grant Engineering XP
    if (rec.xp && typeof playerXP !== 'undefined') {
        playerXP += rec.xp;
    }

    // 3. Update global UI & persist
    if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
    if (typeof renderUIStats === 'function') renderUIStats();

    if (!_suppressCraftingUiRefresh) {
        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
        if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
        const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
        if (typeof autoSaveGame === 'function') autoSaveGame();
        if (!leveledUp) {
            openCraftingMenu(tab, idx);
        }
    }
    return true;
}

function craftBatch(tab, idx, count) {
    const rec = CRAFTING_RECIPES[tab] && CRAFTING_RECIPES[tab][idx];
    if (!rec || rec.type !== 'item') return;

    const iterations = Math.max(1, Math.min(count, getMaxCraftableCount(rec)));
    let craftedBatches = 0;

    _suppressCraftingUiRefresh = true;
    try {
        for (let i = 0; i < iterations; i++) {
            // Route through window.executeCrafting so perks.js REFINERY_EFFICIENCY triggers on every unit!
            const ok = window.executeCrafting(tab, idx, true);
            if (!ok) break;
            craftedBatches++;
        }
    } finally {
        _suppressCraftingUiRefresh = false;
    }

    if (craftedBatches > 0) {
        const totalYield = craftedBatches * (rec.yield || 1);
        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:var(--success)">[ BATCH SYNTHESIS ] Fabricated ${totalYield}x ${_craftEscapeHtml(rec.name)} (${craftedBatches} batch${craftedBatches === 1 ? '' : 'es'}).</span>`);
        }
        if (typeof showToast === 'function') showToast(`CRAFTED ${totalYield}x ${rec.name}`, "success");
        if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
        if (typeof renderUIStats === 'function') renderUIStats();

        const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
        if (typeof autoSaveGame === 'function') autoSaveGame();
        if (!leveledUp) {
            openCraftingMenu(tab, idx);
        }
    }
}

// ==========================================
// --- PUBLIC EXPANDABILITY API ---
// ==========================================

window.CraftingUtils = {
    getPermanentBonuses: getCraftingBonuses,
    getMaxCraftableCount,
    craftBatch,
    registerRecipe: (tab, recipeDef) => {
        if (!tab || !CRAFTING_RECIPES[tab] || !recipeDef || !recipeDef.id || !recipeDef.req) return false;
        const normalized = {
            name: recipeDef.id,
            icon: "⚗️",
            desc: "",
            yield: 1,
            type: "item",
            xp: 10,
            ...recipeDef
        };
        const idx = CRAFTING_RECIPES[tab].findIndex(r => r.id === normalized.id);
        if (idx !== -1) CRAFTING_RECIPES[tab][idx] = normalized;
        else CRAFTING_RECIPES[tab].push(normalized);
        return true;
    }
};

// --- END OF FILE crafting.js ---
