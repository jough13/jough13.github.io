// --- START OF FILE crafting.js ---

// ==========================================
// --- SHIPBOARD SYNTHESIS (DEEP CRAFTING V4) ---
// ==========================================

// Safely store permanent bonuses & career stats inside worldStateDeltas so they persist across saves
function getCraftingBonuses() {
    if (typeof worldStateDeltas === 'undefined') {
        return { hull: 0, shields: 0, fuel: 0, damage: 0, totalSynthesized: 0, prototypesBuilt: 0, permanentUpgrades: 0, milestone10Upgrades: false, isUnique: true };
    }
    if (!worldStateDeltas['CRAFTING_BONUSES']) {
        worldStateDeltas['CRAFTING_BONUSES'] = {
            hull: 0,
            shields: 0,
            fuel: 0,
            damage: 0,
            totalSynthesized: 0,
            prototypesBuilt: 0,
            permanentUpgrades: 0,
            milestone10Upgrades: false,
            isUnique: true
        };
    }
    const b = worldStateDeltas['CRAFTING_BONUSES'];
    b.isUnique = true;
    if (typeof b.totalSynthesized !== 'number') b.totalSynthesized = 0;
    if (typeof b.prototypesBuilt !== 'number') b.prototypesBuilt = 0;
    if (typeof b.permanentUpgrades !== 'number') b.permanentUpgrades = 0;
    return b;
}

const CRAFTING_RECIPES = {
    CONSUMABLES: [
        { id: "FUEL_CELLS", name: "Emergency Fuel Cells", icon: "🔋", desc: "Refine raw minerals into reserve hydrogen fuel cells.", yield: 10, type: "item", xp: 8, req: { MINERALS: 5 } },
        { id: "NANO_REPAIR_KIT", name: "Nano-Repair Kit", icon: "🔧", desc: "A portable canister of smart-matter. Use from cargo hold to repair 35 Hull.", yield: 1, type: "item", xp: 10, req: { MINERALS: 4, TECH_PARTS: 2 } },
        { id: "FUEL_RATS_PATCH_KIT", name: "Nomad Emergency Kit", icon: "🧰", desc: "Combine fuel cells and a repair kit into a compact 1t survival canister (+35 Fuel & +20 Hull).", yield: 1, type: "item", xp: 14, req: { FUEL_CELLS: 4, NANO_REPAIR_KIT: 1 } },
        { id: "EMERGENCY_COOLANT_CELL", name: "Cryo-Coolant Cartridge", icon: "🧊", desc: "Pressurized helium flush canister. Zeros out Stealth Heat and patches +10 Hull.", yield: 1, type: "item", xp: 10, req: { WATER: 4, TECH_PARTS: 1 } },
        { id: "MEDICAL_SUPPLIES", name: "Medical Supplies", icon: "⚕️", desc: "Synthesize trauma kits and stims. Highly valued during colony outbreaks or emergency patching.", yield: 1, type: "item", xp: 10, req: { GENETIC_SAMPLES: 2, FOOD_SUPPLIES: 1 } },
        { id: "XENO_SPORE_VIAL", name: "Bio-Sealant Spore Vial", icon: "🧪", desc: "Distill illicit Sentient Mycelium into a legal extremophile hull-sealant vial (+25 Hull, +30 XP).", yield: 1, type: "item", xp: 16, req: { SENTIENT_MYCELIUM: 1, WATER: 2 } },
        { id: "MINING_DRONE", name: "Survey Drone", icon: "🛰️", desc: "Single-use planetary geo-survey probe for compiling high-value Planetary Data.", yield: 1, type: "item", xp: 8, req: { TECH_PARTS: 1, MINERALS: 2 } },
        { id: "WEAPONS", name: "Ordnance Munitions Crate", icon: "🔫", desc: "Press fresh kinetic slugs and missile charges. Activate in Cargo to reload ammo weapons.", yield: 2, type: "item", xp: 12, req: { REFINED_ALLOY: 1, MINERALS: 4 } },
        { id: "TELEMETRY_PROBE", name: "Telemetry Probe", icon: "📡", desc: "Autonomous deep-space relay probe that passively harvests rare astrometric drives over time.", yield: 1, type: "item", xp: 12, req: { TECH_PARTS: 2, MINERALS: 3 } },
        { id: "SUBSPACE_BEACON", name: "Subspace Recon Beacon", icon: "📶", desc: "Disposable sensor buoy for zero-fuel 12-tile deep-space radar sweeps.", yield: 1, type: "item", xp: 12, req: { TECH_PARTS: 3, MINERALS: 2 } },
        { id: "OVERCLOCK_CELL", name: "Capacitor Overcharge Cell", icon: "⚡", desc: "High-density plasma capacitor. Instantly restores +60 Shields and vents Stealth Heat.", yield: 1, type: "item", xp: 15, req: { TECH_PARTS: 3, QUANTUM_FLUID: 1 } },
        { id: "SENSOR_DECOY", name: "Sensor Decoy", icon: "🛰️", desc: "Spoofing buoy that drops Concord Notoriety by 1 and shakes nearby pursuers.", yield: 1, type: "item", xp: 15, req: { TECH_PARTS: 4, REFINED_ALLOY: 1 } },
        { id: "NEURAL_STIM_PACK", name: "Neural Reflex Injector", icon: "💉", desc: "Refined illicit neuro-accelerant. Resets Combat Ability CD, engages Evade, and locks next shot.", yield: 1, type: "item", xp: 20, req: { PROHIBITED_STIMS: 1, QUANTUM_FLUID: 1 } },
        { id: "PRECURSOR_CIPHER", name: "Precursor Cipher", icon: "🔑", desc: "A quantum decryption key. Crucial for cracking Encrypted Engrams or bypassing Vault locks.", yield: 1, type: "item", xp: 20, req: { TECH_PARTS: 4, RARE_METALS: 2, VOID_CRYSTALS: 1 } },
        { id: "LIVING_HULL_TISSUE", name: "Bio-Regen Hull Graft", icon: "🥩", desc: "Culture illicit bio-armor symbiote. Activate in Cargo for +60 emergency Hull repair.", yield: 1, type: "item", xp: 22, req: { GENETIC_SAMPLES: 3, MEDICAL_SUPPLIES: 2 } },
        { id: "MINING_DRONE_MK2", name: "Auto-Miner Drone", icon: "🛸", desc: "Autonomous drone that finds, mines, and returns asteroid ore automatically.", yield: 1, type: "item", xp: 18, req: { TECH_PARTS: 3, MINERALS: 10 } },
        { id: "COMBAT_DRONE_MK1", name: "Combat Swarm Drone", icon: "🚁", desc: "Deploys in combat to deal passive damage and intercept enemy fire.", yield: 1, type: "item", xp: 20, req: { TECH_PARTS: 5, REFINED_ALLOY: 2 } }
    ],
    REFINERY: [
        { id: "REFINED_ALLOY", name: "Refined Alloy", icon: "⚙️", desc: "Smelt common minerals into high-grade industrial alloy.", yield: 1, type: "item", xp: 10, req: { MINERALS: 10 } },
        { id: "TECH_PARTS", name: "Tech Parts Assembly", icon: "🔌", desc: "Fabricate commercial-grade circuitry from raw ores and rare metals.", yield: 3, type: "item", xp: 12, req: { MINERALS: 6, RARE_METALS: 2 } },
        { id: "WATER", name: "Ice & Slag Reclamation", icon: "💧", desc: "Extract potable Purified Water from mineral oxides and heavy hydrogen catalysts.", yield: 8, type: "item", xp: 10, req: { MINERALS: 4, HYDROGEN_3: 1 } },
        { id: "FOOD_SUPPLIES", name: "Hydroponic Ration Synthesis", icon: "🥫", desc: "Culture nutrient-dense frontier colony rations from Purified Water and Genetic Samples.", yield: 6, type: "item", xp: 10, req: { WATER: 4, GENETIC_SAMPLES: 1 } },
        { id: "RARE_METALS", name: "Isotope Sifting", icon: "✨", desc: "Extract concentrated platinum-group Rare Metals from raw Platinum Ore and ferric slag.", yield: 2, type: "item", xp: 14, req: { PLATINUM_ORE: 2, MINERALS: 4 } },
        { id: "HYDROGEN_3", name: "Tritium Enrichment", icon: "❄️", desc: "Concentrate heavy Hydrogen-3 isotopes from purified water and mineral catalysts.", yield: 2, type: "item", xp: 12, req: { WATER: 6, MINERALS: 4 } },
        { id: "QUANTUM_FLUID", name: "Cryo-Gel Condensation", icon: "🧪", desc: "Stabilize super-cooled conductive Quantum Fluid using void crystal lattices.", yield: 2, type: "item", xp: 15, req: { WATER: 4, VOID_CRYSTALS: 1 } },
        { id: "HAB_MODULE", name: "Prefab Habitation Module", icon: "🏗️", desc: "Weld pressurized colonial living quarters for outer-rim settlement expansion.", yield: 1, type: "item", xp: 18, req: { REFINED_ALLOY: 2, TECH_PARTS: 2 } },
        { id: "QUANTUM_LENS", name: "Quantum Lens", icon: "👁️", desc: "Focus void energy through tech parts to create a stable quantum lens.", yield: 1, type: "item", xp: 20, req: { VOID_CRYSTALS: 3, TECH_PARTS: 5 } },
        { id: "OBSIDIAN_TEAR_PLATING", name: "Obsidian Armor Sintering", icon: "🛡️", desc: "Compress refined alloys and void dust into sensor-absorbent stealth hull plating.", yield: 1, type: "item", xp: 28, req: { REFINED_ALLOY: 3, TECH_PARTS: 4, VOID_CRYSTALS: 1 } },
        { id: "PHASE_SHIFTED_ALLOY", name: "Phase-Shifted Alloy", icon: "🪞", desc: "Sinter refined alloys under focused void optics to induce quantum phase-shifting.", yield: 1, type: "item", xp: 35, req: { REFINED_ALLOY: 4, VOID_CRYSTALS: 3, QUANTUM_LENS: 1 } },
        { id: "AI_CORE", name: "Neural Logic Matrix", icon: "🧠", desc: "Assemble a Concord-compliant AI Core for Station Cores and Tier 3–4 Colony Megastructures.", yield: 1, type: "item", xp: 45, req: { TECH_PARTS: 10, QUANTUM_FLUID: 3, RARE_METALS: 4 } }
    ],
    PROTOTYPES: [
        { id: "WEAPON_VOID_CASTER", name: "Void Caster", icon: "🔫", desc: "Experimental weapon firing coherent void energy. Automatically equips upon fabrication.", yield: 1, type: "component", slot: "weapon", xp: 150, req: { QUANTUM_LENS: 2, REFINED_ALLOY: 5, RARE_METALS: 5 } },
        { id: "SHIELD_AETHER_WARD", name: "Aether Ward", icon: "🛡️", desc: "Prototype shield utilizing phase-shifted tech. Automatically equips upon fabrication.", yield: 1, type: "component", slot: "shield", xp: 150, req: { PHASE_SHIFTED_ALLOY: 1, REFINED_ALLOY: 8, TECH_PARTS: 10 } },
        { id: "ENGINE_SLIPSTREAM", name: "Slipstream Drive", icon: "🚀", desc: "Ultimate sublight engine, reverse-engineered from Precursor tech. Automatically equips.", yield: 1, type: "component", slot: "engine", xp: 200, req: { VOID_ENGINE_CORE: 1, REFINED_ALLOY: 10 } },
        { id: "ATMOS_PROCESSOR", name: "Compact Atmos-Processor Core", icon: "🌪️", desc: "Fabricate a heavy atmospheric scrubber core for frontier terraforming colonies.", yield: 1, type: "item", xp: 35, req: { REFINED_ALLOY: 3, TECH_PARTS: 4, QUANTUM_FLUID: 1 } },
        { id: "WAYFINDER_CORE", name: "Wayfinder Core Assembly", icon: "🧭", desc: "Align three shattered Star Map Fragments through a Quantum Lens to restore an intact Wayfinder Core.", yield: 1, type: "item", xp: 250, req: { PRECURSOR_STAR_MAP_FRAGMENT: 3, QUANTUM_LENS: 1 } },
        { id: "PREFAB_COLONY_CORE", name: "Prefab Colony Core", icon: "🏙️", desc: "Self-unpacking frontier citadel. Deploy at any established Colony for instant buildings, supplies & +100 settlers.", yield: 1, type: "item", xp: 140, req: { REFINED_ALLOY: 20, TECH_PARTS: 12, FOOD_SUPPLIES: 15, WATER: 15 } },
        { id: "STATION_CORE", name: "Waystation Core", icon: "🛰️", desc: "Self-assembling orbital core. Deploy in empty space to construct your own Waystation.", yield: 1, type: "item", xp: 180, req: { REFINED_ALLOY: 25, TECH_PARTS: 20, AI_CORE: 1 } },
        { id: "WORMHOLE_STABILIZER", name: "Stargate Ring", icon: "🌌", desc: "Deploy in empty space to anchor a permanent, 0-risk fast travel Stargate.", yield: 1, type: "item", xp: 200, req: { QUANTUM_LENS: 2, PHASE_SHIFTED_ALLOY: 1, TECH_PARTS: 20 } }
    ],
    UPGRADES: [
        { id: "HEAL", name: "Field Repairs", icon: "🩹", desc: "Instantly patches 25 Hull integrity.", type: "stat", yield: 25, xp: 5, req: { MINERALS: 10 } },
        { id: "DIRECT_REFUEL", name: "Direct Tank Synthesis", icon: "⛽", desc: "Cracks Minerals and Water straight into your drive tanks (+40 Fuel, requires zero free cargo space).", type: "stat", yield: 40, xp: 6, req: { MINERALS: 4, WATER: 2 } },
        { id: "SHIELD_RECHARGE", name: "Shield & Heat Flush", icon: "❄️", desc: "Instantly restores Shields to 100% and flushes Stealth Heat to 0.", type: "stat", yield: 100, xp: 8, req: { WATER: 4, TECH_PARTS: 2 } },
        { id: "AMMO_RELOAD", name: "Field Magazine Press", icon: "🧨", desc: "Fabricates a full magazine reload for your currently equipped ammo weapon.", type: "stat", yield: 1, xp: 8, req: { MINERALS: 6, TECH_PARTS: 1 } },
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
let _craftingReadyOnly = false;
let _craftingSearchQuery = '';

// ==========================================
// --- INTERNAL HELPERS ---
// ==========================================

function _craftEscapeHtml(value) {
    if (typeof UI !== 'undefined' && typeof UI.escapeHtml === 'function') {
        return UI.escapeHtml(value);
    }
    return String(value === undefined || value === null ? "" : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function _craftFormat(num) {
    if (typeof formatNumber === 'function') return formatNumber(num);
    return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function _craftBearing(dx, dy) {
    if (dx === 0 && dy === 0) return "HERE";
    const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
    const idx = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
    return dirs[(idx + 8) % 8];
}

function _craftProtoColor() {
    return (document.body && document.body.classList.contains('light-mode')) ? '#7B1FA2' : '#DDA0DD';
}

function _craftClampAdd(cur, add, max) {
    return Math.min(max, Math.round((cur + add) * 10) / 10);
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

function _getEquippedAmmoState() {
    if (typeof playerShip === 'undefined' || !playerShip.components || typeof COMPONENTS_DATABASE === 'undefined') {
        return { usesAmmo: false, needsAmmo: false, cur: 0, max: 0, weaponId: null };
    }
    const weaponId = playerShip.components.weapon;
    const def = weaponId ? COMPONENTS_DATABASE[weaponId] : null;
    if (!def || !def.stats || !def.stats.maxAmmo) {
        return { usesAmmo: false, needsAmmo: false, cur: 0, max: 0, weaponId };
    }
    const max = def.stats.maxAmmo;
    const cur = (playerShip.ammo && playerShip.ammo[weaponId] !== undefined) ? playerShip.ammo[weaponId] : max;
    return { usesAmmo: true, needsAmmo: cur < max, cur, max, weaponId };
}

function _getRecipeBlockReason(rec) {
    if (!rec) return "INVALID RECIPE";
    if (rec.id === "HEAL" && typeof playerHull !== 'undefined' && typeof MAX_PLAYER_HULL !== 'undefined' && playerHull >= MAX_PLAYER_HULL) {
        return "HULL ALREADY AT MAXIMUM";
    }
    if (rec.id === "DIRECT_REFUEL" && typeof playerFuel !== 'undefined' && typeof MAX_FUEL !== 'undefined' && playerFuel >= MAX_FUEL) {
        return "FUEL TANKS ALREADY FULL";
    }
    if (rec.id === "SHIELD_RECHARGE") {
        const shldFull = typeof playerShields !== 'undefined' && typeof MAX_SHIELDS !== 'undefined' && playerShields >= MAX_SHIELDS;
        const heatClear = typeof stealthHeat === 'undefined' || stealthHeat <= 0;
        if (shldFull && heatClear) return "SHIELDS FULL & HEAT NOMINAL";
    }
    if (rec.id === "AMMO_RELOAD") {
        const ammo = _getEquippedAmmoState();
        if (!ammo.usesAmmo) return "EQUIPPED WEAPON USES ENERGY";
        if (!ammo.needsAmmo) return "ORDNANCE MAGAZINES FULL";
    }
    if (rec.type === 'component' && typeof playerShip !== 'undefined' && playerShip.components && playerShip.components[rec.slot] === rec.id) {
        return "PROTOTYPE ALREADY INSTALLED";
    }
    return null;
}

function getMaxCraftableCount(rec) {
    if (!rec || !rec.req || typeof playerCargo === 'undefined') return 0;
    if (_getRecipeBlockReason(rec) !== null) return 0;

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

function _countCraftableInTab(tab) {
    const list = CRAFTING_RECIPES[tab] || [];
    let n = 0;
    for (let i = 0; i < list.length; i++) {
        if (getMaxCraftableCount(list[i]) > 0) n++;
    }
    return n;
}

function _recipeMatchesSearch(rec, q) {
    if (!q) return true;
    if (String(rec.name || '').toLowerCase().includes(q)) return true;
    if (String(rec.desc || '').toLowerCase().includes(q)) return true;
    if (String(rec.id || '').toLowerCase().includes(q)) return true;
    if (rec.req) {
        for (const reqId in rec.req) {
            if (reqId.toLowerCase().includes(q)) return true;
            const itemDef = typeof COMMODITIES !== 'undefined' ? COMMODITIES[reqId] : null;
            if (itemDef && String(itemDef.name || '').toLowerCase().includes(q)) return true;
        }
    }
    return false;
}

function _buildPrototypeStatsHtml(rec) {
    if (!rec || rec.type !== 'component' || typeof COMPONENTS_DATABASE === 'undefined') return '';
    const comp = COMPONENTS_DATABASE[rec.id];
    if (!comp || !comp.stats) return '';
    const s = comp.stats;
    const parts = [];
    if (s.damage) parts.push(`${s.damage} DMG`);
    if (s.hitChance) parts.push(`${Math.round(s.hitChance * 100)}% Hit`);
    if (s.critChance) parts.push(`${Math.round(s.critChance * 100)}% Crit`);
    if (s.vsShieldBonus) parts.push(`+${s.vsShieldBonus} vs Shield`);
    if (s.maxShields) parts.push(`${s.maxShields} Max Shields`);
    if (s.rechargeRate) parts.push(`${s.rechargeRate} Regen`);
    if (s.maxFuel) parts.push(`${s.maxFuel} Max Fuel`);
    if (s.fuelEfficiency) parts.push(`${Math.round(s.fuelEfficiency * 100)}% Burn`);
    if (s.evasionBonus) parts.push(`+${Math.round(s.evasionBonus * 100)}% Evasion`);
    if (parts.length === 0) return '';

    const pCol = _craftProtoColor();
    return `
        <div style="margin-top:8px; padding:7px 10px; background:rgba(153,51,255,0.1); border-left:2px solid ${pCol}; border-radius:3px; font-size:11px; color:${pCol}; text-align:left;">
            <b>SPECIFICATION (${rec.slot.toUpperCase()}):</b> ${parts.join(' · ')}
        </div>
    `;
}

function _buildStatUpgradeTelemetryHtml(rec) {
    if (!rec || rec.type !== 'stat') return '';
    const b = getCraftingBonuses();
    let label = '';
    let value = '';
    if (rec.id === 'HEAL') {
        label = 'Current Hull Integrity';
        value = `${Math.floor(typeof playerHull !== 'undefined' ? playerHull : 0)} / ${typeof MAX_PLAYER_HULL !== 'undefined' ? MAX_PLAYER_HULL : 100}`;
    } else if (rec.id === 'DIRECT_REFUEL') {
        label = 'Current Fuel Tanks';
        value = `${Math.floor(typeof playerFuel !== 'undefined' ? playerFuel : 0)} / ${typeof MAX_FUEL !== 'undefined' ? MAX_FUEL : 220}`;
    } else if (rec.id === 'SHIELD_RECHARGE') {
        label = 'Shields / Stealth Heat';
        value = `${Math.floor(typeof playerShields !== 'undefined' ? playerShields : 0)}/${typeof MAX_SHIELDS !== 'undefined' ? MAX_SHIELDS : 50} · Heat ${typeof stealthHeat !== 'undefined' ? stealthHeat : 0}`;
    } else if (rec.id === 'AMMO_RELOAD') {
        const ammo = _getEquippedAmmoState();
        label = 'Weapon Magazine';
        value = ammo.usesAmmo ? `${ammo.cur} / ${ammo.max} Rounds` : 'Energy Weapon (Unlimited)';
    } else if (rec.id === 'MAX_HULL') {
        label = 'Permanent Workbench Bonus';
        value = `+${b.hull || 0} Max Hull`;
    } else if (rec.id === 'MAX_SHIELD') {
        label = 'Permanent Workbench Bonus';
        value = `+${b.shields || 0} Max Shields`;
    } else if (rec.id === 'MAX_FUEL') {
        label = 'Permanent Workbench Bonus';
        value = `+${b.fuel || 0} Max Fuel`;
    } else if (rec.id === 'DAMAGE') {
        label = 'Permanent Workbench Bonus';
        value = `+${b.damage || 0} Base Damage`;
    }
    if (!label) return '';
    return `
        <div style="margin-top:8px; padding:7px 10px; background:var(--surface-1); border-left:2px solid var(--success); border-radius:3px; font-size:11px; display:flex; justify-content:space-between;">
            <span style="color:var(--item-desc-color);">${label}:</span>
            <span style="color:var(--success); font-weight:bold;">${value}</span>
        </div>
    `;
}

// ==========================================
// --- WORKBENCH UI ---
// ==========================================

function toggleCraftingReadyFilter() {
    _craftingReadyOnly = !_craftingReadyOnly;
    if (typeof soundManager !== 'undefined' && typeof soundManager.playUIHover === 'function') {
        soundManager.playUIHover();
    }
    openCraftingMenu(activeCraftingTab, _selectedCraftingIdx);
}

function setCraftingSearchQuery(val) {
    _craftingSearchQuery = String(val || '');
    const listBody = document.getElementById('craftingRecipeRows');
    if (!listBody) {
        openCraftingMenu(activeCraftingTab, _selectedCraftingIdx);
        return;
    }
    listBody.innerHTML = _buildRecipeRowsHtml(activeCraftingTab);
}

function _buildRecipeRowsHtml(tab) {
    const recipes = CRAFTING_RECIPES[tab] || [];
    const q = _craftingSearchQuery.trim().toLowerCase();
    const pCol = _craftProtoColor();
    let rowsHtml = '';
    let visibleCount = 0;

    recipes.forEach((rec, idx) => {
        const maxCraft = getMaxCraftableCount(rec);
        const canCraft = maxCraft > 0;
        const isSelected = _selectedCraftingIdx === idx;
        const isInstalledProto = rec.type === 'component' && typeof playerShip !== 'undefined' && playerShip.components && playerShip.components[rec.slot] === rec.id;

        if (_craftingReadyOnly && !canCraft) return;
        if (q && !_recipeMatchesSearch(rec, q)) return;
        visibleCount++;

        const isFieldService = rec.id === 'HEAL' || rec.id === 'DIRECT_REFUEL' || rec.id === 'SHIELD_RECHARGE' || rec.id === 'AMMO_RELOAD';
        const subBadge = rec.type === 'stat'
            ? `<span style="color:var(--success); font-size:9px;">${isFieldService ? 'FIELD SERVICE' : 'PERMANENT UPGRADE'}</span>`
            : (rec.type === 'component'
                ? `<span style="color:${pCol}; font-size:9px;">${isInstalledProto ? '✓ INSTALLED' : 'PROTOTYPE GEAR'}</span>`
                : '');

        rowsHtml += `
            <div class="trade-item-row" data-craft-idx="${idx}" style="cursor:pointer; opacity:${canCraft || isInstalledProto ? '1' : '0.45'}; background:${isSelected ? 'rgba(0,224,224,0.12)' : 'transparent'}; border-left:3px solid ${isInstalledProto ? 'var(--success)' : (canCraft ? 'var(--accent-color)' : 'transparent')}; transition: background 0.2s;" onclick="showCraftingDetails('${tab}', ${idx})">
                <div style="display:flex; align-items:center; justify-content:space-between; width:100%; gap:10px;">
                    <div style="display:flex; align-items:center; gap:10px;">
                        <span style="font-size:18px; filter: drop-shadow(0 0 5px ${canCraft ? 'var(--accent-color)' : 'transparent'});">${rec.icon}</span>
                        <div style="display:flex; flex-direction:column; gap: 3px;">
                            <span style="color:${canCraft ? 'var(--item-name-color)' : 'var(--item-desc-color)'}; font-weight:bold; font-size:12px;">${_craftEscapeHtml(rec.name.toUpperCase())}</span>
                            ${subBadge}
                        </div>
                    </div>
                    ${(rec.type === 'item' && maxCraft > 0) ? `<span style="color:var(--success); font-size:10px; font-weight:bold;">x${maxCraft}</span>` : ''}
                </div>
            </div>
        `;
    });

    if (visibleCount === 0) {
        rowsHtml = `<div style="padding:18px 12px; color:var(--item-desc-color); font-size:11px; font-style:italic; text-align:center;">No schematics match in ${tab}. Clear the search or toggle <b>READY ONLY</b> to view all blueprints.</div>`;
    }
    return rowsHtml;
}

function openCraftingMenu(tab = 'CONSUMABLES', keepSelectionIdx = null) {
    const prevList = document.getElementById('genericModalList');
    const savedScroll = prevList ? prevList.scrollTop : 0;

    activeCraftingTab = CRAFTING_RECIPES[tab] ? tab : 'CONSUMABLES';
    _selectedCraftingIdx = keepSelectionIdx;

    if (typeof openGenericModal !== 'function') return;
    openGenericModal("ENGINEERING WORKBENCH", "assets/workbench_banner.png");

    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    if (!listEl || !detailEl || !actionsEl) return;

    const tabNames = ['CONSUMABLES', 'REFINERY', 'PROTOTYPES', 'UPGRADES'];
    const tabsHTML = `
        <div style="position: sticky; top: 0; background: var(--panel-bg); z-index: 5; border-bottom: 1px solid var(--border-color); margin-bottom: 6px;">
            <div style="display:flex;">
                ${tabNames.map(t => {
                    const readyCount = _countCraftableInTab(t);
                    const isAct = activeCraftingTab === t;
                    const shortLabel = t === 'CONSUMABLES' ? 'ITEMS' : (t === 'PROTOTYPES' ? 'PROTOS' : t);
                    return `<div onclick="openCraftingMenu('${t}')" style="flex:1; text-align:center; padding:10px 3px; cursor:pointer; font-size:10px; font-weight:bold; letter-spacing:1px; transition: all 0.2s; ${isAct ? 'border-bottom:2px solid var(--accent-color); color:var(--accent-color); background: var(--accent-soft);' : 'color:var(--item-desc-color);'}">
                        ${shortLabel}${readyCount > 0 ? ` <span style="color:var(--success); font-size:9px;">(${readyCount})</span>` : ''}
                    </div>`;
                }).join('')}
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; padding:6px 8px; background:var(--surface-1); font-size:10px;">
                <input type="text" id="craftSearchInput" value="${_craftEscapeHtml(_craftingSearchQuery)}" placeholder="Filter schematics..."
                    oninput="CraftingUtils.setSearchQuery(this.value)"
                    style="flex:1; min-width:0; padding:3px 6px; font-size:10px; background:var(--bg-color); color:var(--text-color); border:1px solid var(--border-color); border-radius:3px;">
                <button type="button" onclick="CraftingUtils.toggleReadyOnly()" style="padding:3px 7px; font-size:9px; font-family:var(--title-font); cursor:pointer; border-radius:3px; font-weight:bold; flex-shrink:0; background:${_craftingReadyOnly ? 'rgba(0,255,100,0.15)' : 'transparent'}; border:1px solid ${_craftingReadyOnly ? 'var(--success)' : 'var(--border-color)'}; color:${_craftingReadyOnly ? 'var(--success)' : 'var(--item-desc-color)'};">
                    ${_craftingReadyOnly ? '✓ READY' : 'ALL'}
                </button>
            </div>
        </div>
    `;

    listEl.innerHTML = tabsHTML + `<div id="craftingRecipeRows">${_buildRecipeRowsHtml(activeCraftingTab)}</div>`;
    if (savedScroll > 0) listEl.scrollTop = savedScroll;

    const recipes = CRAFTING_RECIPES[activeCraftingTab] || [];
    if (keepSelectionIdx !== null && recipes[keepSelectionIdx]) {
        showCraftingDetails(activeCraftingTab, keepSelectionIdx);
        return;
    }

    const bonuses = getCraftingBonuses();
    const bonusSummaryHtml = `
        <div class="trade-math-area" style="text-align:left; margin-top:16px; font-size:11px;">
            <div style="font-size:10px; color:var(--success); letter-spacing:1px; margin-bottom:6px; border-bottom:1px solid var(--border-color); padding-bottom:4px; display:flex; justify-content:space-between;">
                <span>WORKBENCH AUGMENTATIONS</span>
                <span style="color:var(--accent-color);">SYNTHESIZED: ${bonuses.totalSynthesized || 0}</span>
            </div>
            <div class="trade-stat-row"><span>Bonus Max Hull:</span> <span style="color:var(--success); font-weight:bold;">+${bonuses.hull || 0}</span></div>
            <div class="trade-stat-row"><span>Bonus Max Shields:</span> <span style="color:var(--accent-color); font-weight:bold;">+${bonuses.shields || 0}</span></div>
            <div class="trade-stat-row"><span>Bonus Max Fuel:</span> <span style="color:var(--warning); font-weight:bold;">+${bonuses.fuel || 0}</span></div>
            <div class="trade-stat-row"><span>Bonus Base Damage:</span> <span style="color:var(--danger); font-weight:bold;">+${bonuses.damage || 0}</span></div>
        </div>
    `;

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 26px 18px;">
            <div style="font-size:52px; margin-bottom:10px; opacity:0.38; filter: drop-shadow(0 0 15px var(--accent-color));">⚗️</div>
            <h3 style="color:var(--text-color); margin:0 0 8px 0; letter-spacing:2px;">FABRICATOR IDLE</h3>
            <p style="color:var(--item-desc-color); font-size:12px; line-height:1.55;">
                Select a schematic from the manifest to review required materials and initiate molecular synthesis.
            </p>
            ${bonusSummaryHtml}
        </div>
    `;
    actionsEl.innerHTML = `<button class="action-button full-width-btn" onclick="closeGenericModal()">CLOSE WORKBENCH</button>`;
}

function showCraftingDetails(tab, idx) {
    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    const rec = CRAFTING_RECIPES[tab] && CRAFTING_RECIPES[tab][idx];
    if (!detailEl || !actionsEl || !rec) return;

    _selectedCraftingIdx = idx;

    // Live-update active row highlight on the left pane without losing scroll position
    if (listEl) {
        listEl.querySelectorAll('.trade-item-row').forEach(row => {
            row.style.background = (Number(row.dataset.craftIdx) === idx) ? 'var(--accent-soft)' : 'transparent';
        });
    }

    let hasAllIngredients = true;
    let reqHtml = '';
    for (const req in rec.req) {
        const need = rec.req[req];
        const have = (typeof playerCargo !== 'undefined' && playerCargo[req]) ? playerCargo[req] : 0;
        const hasEnough = have >= need;
        if (!hasEnough) hasAllIngredients = false;
        const itemDef = (typeof COMMODITIES !== 'undefined' && COMMODITIES[req]) ? COMMODITIES[req] : { name: req };

        reqHtml += `
            <div style="display:flex; justify-content:space-between; margin-bottom:8px; font-size:13px; border-bottom:1px dashed var(--border-color); padding-bottom:4px;">
                <span style="color:var(--text-color);">${_craftEscapeHtml(itemDef.name)}</span>
                <span style="color:${hasEnough ? 'var(--success)' : 'var(--danger)'}; font-weight:bold;">${have} / ${need}</span>
            </div>
        `;
    }

    const blockReason = _getRecipeBlockReason(rec);
    const maxCraftable = getMaxCraftableCount(rec);
    const spaceBlocked = !blockReason && hasAllIngredients && maxCraftable <= 0 && rec.type === 'item';
    const pCol = _craftProtoColor();

    let yieldText = "";
    if (rec.type === 'item') yieldText = `<span style="color:var(--gold-text);">Yields: ${rec.yield}x ${_craftEscapeHtml(rec.name)}</span>`;
    else if (rec.type === 'stat') yieldText = `<span style="color:var(--success);">Effect: ${_craftEscapeHtml(rec.desc.split('(')[0])}</span>`;
    else if (rec.type === 'component') yieldText = `<span style="color:${pCol};">Effect: Installs to ${rec.slot.toUpperCase()} Slot (stows/refunds old gear)</span>`;

    const protoSpecHtml = _buildPrototypeStatsHtml(rec);
    const statDiagHtml = _buildStatUpgradeTelemetryHtml(rec);

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 14px;">
            <div style="font-size:46px; margin-bottom:8px; filter: drop-shadow(0 0 10px var(--accent-color));">${rec.icon}</div>
            <h3 style="color:var(--accent-color); margin:0; letter-spacing:1px;">${_craftEscapeHtml(rec.name.toUpperCase())}</h3>
            <p style="font-size:12px; color:var(--item-desc-color); margin:10px 0; line-height:1.5;">${_craftEscapeHtml(rec.desc)}</p>
            ${protoSpecHtml}
            ${statDiagHtml}
            
            <div style="background:var(--surface-1); border:1px solid var(--border-color); padding:13px; border-radius:4px; text-align:left; margin-top:10px;">
                <div style="color:var(--text-color); font-size:11px; margin-bottom:10px; font-weight:bold; letter-spacing:1px; border-bottom:1px solid var(--accent-color); padding-bottom:5px;">REQUIRED MATERIALS:</div>
                ${reqHtml}
                <div style="margin-top:10px; text-align:right; font-size:12px; font-weight:bold;">
                    ${yieldText}
                </div>
                ${rec.xp ? `<div style="margin-top:4px; text-align:right; font-size:10px; color:var(--accent-color);">Engineering Bonus: +${rec.xp} XP</div>` : ''}
            </div>
        </div>
    `;

    if (blockReason) {
        actionsEl.innerHTML = `
            <button class="action-button danger-btn" disabled>${_craftEscapeHtml(blockReason)}</button>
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

    const blockReason = _getRecipeBlockReason(rec);
    if (blockReason) {
        if (typeof showToast === 'function') showToast(blockReason, "info");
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

    const bonuses = getCraftingBonuses();
    bonuses.totalSynthesized = (bonuses.totalSynthesized || 0) + 1;

    // 2. Grant the product
    if (rec.type === "item") {
        playerCargo[rec.id] = (playerCargo[rec.id] || 0) + rec.yield;

        if (typeof COMMODITIES !== 'undefined' && COMMODITIES[rec.id] && COMMODITIES[rec.id].loreKey && typeof unlockLoreEntry === 'function') {
            unlockLoreEntry(COMMODITIES[rec.id].loreKey);
        }

        // Special Nexus lock when assembling a Wayfinder Core on the Workbench
        if (rec.id === 'WAYFINDER_CORE' && typeof mystery_first_nexus_location !== 'undefined' && !mystery_first_nexus_location) {
            const seed = typeof WORLD_SEED !== 'undefined' ? WORLD_SEED : 1337;
            const dist = 500 + Math.floor((typeof seededRandom === 'function' ? seededRandom(seed) : Math.random()) * 500);
            const angle = (typeof seededRandom === 'function' ? seededRandom(seed + 1) : Math.random()) * Math.PI * 2;
            mystery_first_nexus_location = {
                x: Math.floor(Math.cos(angle) * dist),
                y: Math.floor(Math.sin(angle) * dist)
            };
            const nx = mystery_first_nexus_location.x;
            const ny = mystery_first_nexus_location.y;
            const dx = nx - (typeof playerX !== 'undefined' ? playerX : 0);
            const dy = ny - (typeof playerY !== 'undefined' ? playerY : 0);
            const distToNexus = Math.floor(Math.sqrt(dx * dx + dy * dy));
            const bearing = _craftBearing(dx, dy);

            if (typeof unlockLoreEntry === 'function') unlockLoreEntry("MYSTERY_WAYFINDER_QUEST_COMPLETED");
            if (typeof addMilestone === 'function') addMilestone("Assembled an intact Wayfinder Core at the shipboard Engineering Workbench.");
            if (typeof logMessage === 'function') {
                logMessage(`<span style="color:#40E0D0; font-weight:bold;">! WAYFINDER CORE ASSEMBLED !</span> Coordinates to The First Nexus locked at [${nx}, ${-ny}] (${_craftFormat(distToNexus)}u ${bearing})!`);
            }
        }

        if (!_suppressCraftingUiRefresh) {
            if (typeof logMessage === 'function') {
                logMessage(`<span style="color:var(--success)">[ SYNTHESIS ] Successfully fabricated ${rec.yield}x ${_craftEscapeHtml(rec.name)}.</span>`);
            }
            if (typeof showToast === 'function') showToast("SYNTHESIS COMPLETE", "success");
        }
    }
    else if (rec.type === "stat") {
        if (rec.id === 'HEAL') {
            playerHull = _craftClampAdd(playerHull, rec.yield, MAX_PLAYER_HULL);
            if (typeof logMessage === 'function') logMessage(`<span style="color:var(--success)">[ SYNTHESIS ] Nano-sealant deployed. Hull restored by ${rec.yield}.</span>`);
        } else if (rec.id === 'DIRECT_REFUEL') {
            playerFuel = _craftClampAdd(playerFuel, rec.yield, MAX_FUEL);
            if (typeof logMessage === 'function') logMessage(`<span style="color:var(--warning)">[ SYNTHESIS ] Cracked hydrogen slurry straight into drive tanks (+${rec.yield} Fuel).</span>`);
        } else if (rec.id === 'SHIELD_RECHARGE') {
            if (typeof MAX_SHIELDS !== 'undefined') playerShields = MAX_SHIELDS;
            if (typeof stealthHeat !== 'undefined') stealthHeat = 0;
            if (typeof logMessage === 'function') logMessage(`<span style="color:var(--accent-color)">[ SYNTHESIS ] Deflector capacitors surged to 100% Shields and Stealth Heat flushed.</span>`);
        } else if (rec.id === 'AMMO_RELOAD') {
            const ammo = _getEquippedAmmoState();
            if (ammo.usesAmmo && ammo.weaponId) {
                if (!playerShip.ammo) playerShip.ammo = {};
                playerShip.ammo[ammo.weaponId] = ammo.max;
                if (typeof logMessage === 'function') logMessage(`<span style="color:var(--warning)">[ SYNTHESIS ] Pressed fresh ordnance rounds (${ammo.max}/${ammo.max}).</span>`);
            }
        } else {
            bonuses.permanentUpgrades = (bonuses.permanentUpgrades || 0) + 1;
            if (rec.id === 'MAX_HULL') bonuses.hull += rec.yield;
            else if (rec.id === 'MAX_SHIELD') bonuses.shields += rec.yield;
            else if (rec.id === 'MAX_FUEL') bonuses.fuel += rec.yield;
            else if (rec.id === 'DAMAGE') bonuses.damage += rec.yield;

            if (typeof applyPlayerShipStats === 'function') applyPlayerShipStats();

            // Top off the newly added maximum capacity cleanly
            if (rec.id === 'MAX_HULL') playerHull = _craftClampAdd(playerHull, rec.yield, MAX_PLAYER_HULL);
            else if (rec.id === 'MAX_SHIELD') playerShields = _craftClampAdd(playerShields, rec.yield, MAX_SHIELDS);
            else if (rec.id === 'MAX_FUEL') playerFuel = _craftClampAdd(playerFuel, rec.yield, MAX_FUEL);

            if (bonuses.permanentUpgrades >= 10 && !bonuses.milestone10Upgrades) {
                bonuses.milestone10Upgrades = true;
                if (typeof addMilestone === 'function') {
                    addMilestone("Custom-Tuned Hull: Applied 10 permanent Workbench engineering upgrades to your starship.");
                }
            }

            if (typeof logMessage === 'function') {
                logMessage(`<span style="color:var(--success)">[ SYNTHESIS ] Permanent upgrade applied: ${_craftEscapeHtml(rec.name)}.</span>`);
            }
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
                    displacedMsg = ` (Salvaged ${oldCompData.name} for +${_craftFormat(salvageRefund)}c.)`;
                }
            }
        }

        playerShip.components[rec.slot] = rec.id;

        if (!playerShip.ammo) playerShip.ammo = {};
        const newCompData = typeof COMPONENTS_DATABASE !== 'undefined' ? COMPONENTS_DATABASE[rec.id] : null;
        if (newCompData && newCompData.stats && newCompData.stats.maxAmmo) {
            playerShip.ammo[rec.id] = newCompData.stats.maxAmmo;
        }
        if (newCompData && newCompData.loreKey && typeof unlockLoreEntry === 'function') {
            unlockLoreEntry(newCompData.loreKey);
        }
        if (oldCompId !== rec.id && playerShip.ammo[oldCompId]) delete playerShip.ammo[oldCompId];

        bonuses.prototypesBuilt = (bonuses.prototypesBuilt || 0) + 1;
        if (bonuses.prototypesBuilt === 1 && typeof addMilestone === 'function') {
            addMilestone(`Fabricated and installed experimental ship prototype: ${rec.name}.`);
        }

        if (typeof applyPlayerShipStats === 'function') applyPlayerShipStats();
        if (rec.slot === 'shield') playerShields = MAX_SHIELDS;
        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:#9933FF; font-weight:bold;">[ PROTOTYPE INSTALLED ]</span> The ${_craftEscapeHtml(rec.name)} has been hardwired into your vessel!${_craftEscapeHtml(displacedMsg)}`);
        }
        if (typeof showToast === 'function') showToast("PROTOTYPE INSTALLED", "success");
    }

    if (bonuses.totalSynthesized === 25 && typeof addMilestone === 'function') {
        addMilestone("Master Shipboard Engineer: Completed 25 molecular synthesis operations.");
    }

    // Grant Engineering XP
    if (rec.xp && typeof playerXP !== 'undefined') {
        playerXP += rec.xp;
    }

    // 3. Update cargo load immediately so subsequent batch iterations see accurate free capacity
    if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();

    if (!_suppressCraftingUiRefresh) {
        if (typeof renderUIStats === 'function') renderUIStats();
        if (typeof updateModalInfoBar === 'function') {
            updateModalInfoBar('genericInfoBar');
            updateModalInfoBar('stationInfoBar');
        }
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
        if (typeof updateModalInfoBar === 'function') {
            updateModalInfoBar('genericInfoBar');
            updateModalInfoBar('stationInfoBar');
        }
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
    toggleReadyOnly: toggleCraftingReadyFilter,
    setSearchQuery: setCraftingSearchQuery,
    getTotalCraftableCount: () => ['CONSUMABLES', 'REFINERY', 'PROTOTYPES', 'UPGRADES'].reduce((sum, t) => sum + _countCraftableInTab(t), 0),
    getAllRecipes: () => {
        const out = [];
        for (const tab in CRAFTING_RECIPES) {
            (CRAFTING_RECIPES[tab] || []).forEach(r => out.push({ tab, ...r }));
        }
        return out;
    },
    findRecipesUsing: (ingredientId) => {
        if (!ingredientId) return [];
        const matches = [];
        for (const tab in CRAFTING_RECIPES) {
            (CRAFTING_RECIPES[tab] || []).forEach((r, idx) => {
                if (r && r.req && r.req[ingredientId] > 0) {
                    matches.push({ tab, idx, recipe: r });
                }
            });
        }
        return matches;
    },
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
    },
    unregisterRecipe: (tab, id) => {
        if (!tab || !CRAFTING_RECIPES[tab]) return false;
        const idx = CRAFTING_RECIPES[tab].findIndex(r => r.id === id);
        if (idx === -1) return false;
        CRAFTING_RECIPES[tab].splice(idx, 1);
        return true;
    }
};

// --- END OF FILE crafting.js ---
