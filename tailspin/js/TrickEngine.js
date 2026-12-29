const clamp = (val, min, max) => (val < min ? min : (val > max ? max : val));

const DEFAULT_TRICK_TUNING = {
  graceWindow: 1.5,
  specialDuration: 12.0,
  specialMaxExtension: 4.0,
  specialUniqueTrickBonusSec: 0.45,
  specialBailDrainPct: 0.4,
  continuousMeterRate: 0.045,
  dramaWindowSec: 4.5,
  varietyTier1Count: 4,
  varietyTier1Mult: 1.15,
  varietyTier2Count: 7,
  varietyTier2Mult: 1.3,
  maxRetainedChain: 96
};

const DEFAULT_AIR_TRICKS = {
  TAILWHIP:   { name: 'TAIL-WHIP 360',         points: 350,  duration: 0.42, special: false },
  ACORNTUCK:  { name: 'ACORN TUCK GRAB',       points: 300,  duration: 0.40, special: false },
  FRONTFLIP:  { name: 'FRONTFLIP',             points: 450,  duration: 0.46, special: false },
  BARRELROLL: { name: 'BARREL ROLL',           points: 400,  duration: 0.42, special: false },
  VORTEX900:  { name: 'THE 900 ACORN VORTEX',  points: 1500, duration: 0.78, special: true },
  SUPERMAN:   { name: 'SUPERMAN GLIDE T-POSE', points: 1200, duration: 0.72, special: true }
};

const DEFAULT_BOUNCER_TRICKS = [
  'TRAMPOLINE LAUNCH',
  'MEGA TRAMPOLINE',
  'UMBRELLA BOING',
  'FOUNTAIN GEYSER',
  'POOL FLOATIE BOING',
  'CREEK RAFT BOING',
  'CAR ROOF BOING',
  'CAMPER VAN BOUNCE',
  'CAROUSEL CANOPY BOING',
  'FROSTBITE DROP LAUNCH',
  'GIANT ORNAMENT BOING',
  'GIFT BOX LAUNCH',
  'PEPPERMINT BOING',
  'SUMMIT LAUNCH ORNAMENT',
  'SUMMIT GIFT LAUNCH',
  'GLACIER GORGE BOING',
  'FROZEN RIVER LAUNCH',
  'INFLATABLE ORCA BOING',
  'OCEAN BUOY BOING',
  'ROOFTOP POOL BOING',
  'PAW BOUNCE'
];

const DEFAULT_PARRY_TRICKS = [
  'ACORN PARRY',
  'GIFT PARRY',
  'COCONUT PARRY'
];

const DEFAULT_COLLECTIBLE_TRICKS = [
  'GOLDEN ACORN',
  "BARNABY'S MEGA ACORN",
  "SANTA'S GOLDEN TOY SACK",
  "SQUAWK'S GOLDEN FRY BUCKET"
];

const DEFAULT_FRAUD_TARGETS = {
  tree:    { mult: 1.25, flatBonus: 500,  quip: null },
  fence:   { mult: 1.25, flatBonus: 500,  quip: null },
  mower:   { mult: 1.5,  flatBonus: 750,  quip: 'SUE THE HOA!!' },
  train:   { mult: 1.5,  flatBonus: 750,  quip: 'NO TICKET, NO PROBLEM!!' },
  buggy:   { mult: 1.5,  flatBonus: 750,  quip: 'CALL COASTAL INJURY LAW!!' },
  mittens: { mult: 1.75, flatBonus: 1000, quip: 'MITTENS HIT ME FIRST!!' }
};

const DEFAULT_VAULT_TRICKS = [
  'MOWER VAULT',
  'POLAR EXPRESS VAULT',
  'BUGGY VAULT'
];

const DEFAULT_UPDRAFT_TRICKS = [
  'THERMAL BOOST',
  'SNOW-CANNON BOOST',
  'BLOWHOLE BOOST'
];

const DEFAULT_RING_BOOST_TRICKS = [
  'SKY RING BOOST',
  'STAR RING BOOST',
  'SURF RING BOOST'
];

const RECOVERY_TRICK_NAMES = new Set([
  'TECH ROLL',
  'TECH RECOVERY'
]);

const TRANSFER_TRICK_NAMES = new Set([
  'RAIL TRANSFER',
  'CANOPY TRANSFER',
  'WALL-TO-RAIL'
]);

const DEFAULT_GRIND_KEYWORDS = [
  'GRIND',
  'ZIPLINE',
  'COASTER',
  'SKYRIDE',
  'SKYBRIDGE',
  'GARLAND',
  'CAFÉ LIGHTS',
  'ARCADE LIGHTS',
  'BOARDWALK LIGHTS',
  'LIGHT STRING',
  'LIGHT LINE',
  'TIKI LINE',
  'FEEDER LINE',
  'STREET WIRE',
  'FESTOON',
  'CANOPY ROPE',
  'BOUGH',
  'BRANCH',
  'VINE',
  'LOOP',
  'RAIL'
];

const DEFAULT_MILESTONES = {
  5:  { text: '5× HOT STREAK!',         color: '#ffba42' },
  10: { text: '10× UNHINGED!!',         color: '#7ee8fa' },
  15: { text: '15× LEGENDARY!!',        color: '#c77dff' },
  20: { text: '20× CANOPY GOD!!',       color: '#ff2e63' },
  25: { text: '25× MYTHICAL SQUIRREL!', color: '#ffd700' },
  30: { text: '30× BREAKING REALITY!!', color: '#48e5c2' }
};

const FRAUD_QUIPS = [
  'MY SPINE!!',
  'CALL MY LAWYER!!',
  'SLIP & FALL EXPERT!!',
  'THAT TREE JUMPED OUT!!',
  'WORKERS COMP SECURED!!',
  'MY TAIL IS BENT!!',
  'SEE YOU IN SMALL CLAIMS!!',
  'HOA NEGLIGENCE!!',
  'NECK BRACE INBOUND!!'
];

export class TrickEngine {
  constructor(ctx) {
    this.bus = ctx.bus;
    this.sound = ctx.sound;
    this.hud = ctx.hud;
    this.juice = ctx.juice || null;

    this.tuning = { ...DEFAULT_TRICK_TUNING };

    // Instance-isolated extensible trick registries
    this.airTricks = { ...DEFAULT_AIR_TRICKS };
    this._airTrickNames = new Set(Object.values(DEFAULT_AIR_TRICKS).map((t) => t.name));
    this._specialTrickNames = new Set(
      Object.values(DEFAULT_AIR_TRICKS).filter((t) => t.special).map((t) => t.name)
    );
    this._bouncerTrickNames = new Set(DEFAULT_BOUNCER_TRICKS);
    this._parryTrickNames = new Set(DEFAULT_PARRY_TRICKS);
    this._collectibleNames = new Set(DEFAULT_COLLECTIBLE_TRICKS);
    this._vaultTrickNames = new Set(DEFAULT_VAULT_TRICKS);
    this._updraftTrickNames = new Set(DEFAULT_UPDRAFT_TRICKS);
    this._ringBoostTricks = new Set(DEFAULT_RING_BOOST_TRICKS);
    this._grindKeywords = DEFAULT_GRIND_KEYWORDS.slice();

    this._fraudTargets = new Map(
      Object.entries(DEFAULT_FRAUD_TARGETS).map(([k, v]) => [k, { ...v }])
    );
    this._milestones = new Map(
      Object.entries(DEFAULT_MILESTONES).map(([k, v]) => [Number(k), { ...v }])
    );

    this.synergies = this._createDefaultSynergies();

    this.totalScore = 0;
    this.active = false;
    this.basePoints = 0;
    this.multiplier = 0;
    this.dramaMultiplier = 1;
    this.chain = [];
    this._chainCount = 0;
    this.lastTrickName = '';
    this.comboTrickCounts = new Map(); // Stale-trick decay tracker per combo
    this._uniqueTricks = new Set();    // Distinct non-collectible tricks for variety bonus
    this._comboSynergies = new Set();  // One-per-combo synergy guard
    this._lastRawTrick = '';

    // "GOING NUTS" Tony Hawk Special Meter (0..100)
    this.specialMeter = 0;
    this.specialActive = false;
    this.specialTimer = 0;
    this.specialDuration = this.tuning.specialDuration;
    this._specialBonusUsed = 0;

    this.graceWindow = this.tuning.graceWindow;
    this.graceTimer = 0;

    this.activeTrick = null;
    this._trickScratch = { type: '', name: '', elapsed: 0, duration: 0.4, special: false };
    this.trickCooldown = 0;

    this.dramaEligible = false;
    this.dramaPendingPoints = 0;
    this.dramaTimer = 0;
    this.fraudQuips = FRAUD_QUIPS.slice();
    this._lastQuipIdx = -1;

    // Session telemetry (useful for future stats/achievements)
    this.stats = {
      bestCombo: 0,
      bestFraud: 0,
      longestChain: 0,
      totalTricksLanded: 0,
      totalBails: 0,
      totalFrauds: 0,
      specialsTriggered: 0,
      synergiesTriggered: 0
    };

    // Reusable HUD snapshot object (zero allocations per frame)
    this._hudState = {
      totalScore: 0,
      active: false,
      basePoints: 0,
      multiplier: 1,
      dramaMultiplier: 1,
      chain: this.chain,
      graceRatio: 0,
      specialMeter: 0,
      specialActive: false,
      specialTimeLeft: 0
    };
  }

  _isGrindTrickName(name) {
    if (!name) return false;
    const list = this._grindKeywords;
    for (let i = 0; i < list.length; i++) {
      if (name.indexOf(list[i]) !== -1) return true;
    }
    return false;
  }

  _createDefaultSynergies() {
    return [
      {
        id: 'skyline_showstopper',
        label: 'SKYLINE SHOWSTOPPER',
        points: 500,
        comic: 'SHOWSTOPPER!!',
        color: '#ffd700',
        match: (prev, curr) => this._bouncerTrickNames.has(prev) && this._specialTrickNames.has(curr)
      },
      {
        id: 'lawn_daredevil',
        label: 'EXPRESS DAREDEVIL',
        points: 400,
        comic: 'DAREDEVIL!!',
        color: '#ff6b35',
        match: (prev, curr) => this._vaultTrickNames.has(prev) && this._airTrickNames.has(curr)
      },
      {
        id: 'jetstream_ace',
        label: 'JETSTREAM ACE',
        points: 350,
        comic: 'JETSTREAM!!',
        color: '#7ee8fa',
        match: (prev, curr) => this._updraftTrickNames.has(prev) && curr === 'SWOOP BOOST'
      },
      {
        id: 'ring_master',
        label: 'RING MASTER',
        points: 400,
        comic: 'RING MASTER!!',
        color: '#38e8ff',
        match: (prev, curr) => this._ringBoostTricks.has(prev) && (this._airTrickNames.has(curr) || this._isGrindTrickName(curr))
      },
      {
        id: 'parkour_flow',
        label: 'PARKOUR FLOW',
        points: 350,
        comic: 'FLOW STATE!!',
        color: '#48e5c2',
        match: (prev, curr) => prev === 'WALL-KICK' && this._isGrindTrickName(curr)
      },
      {
        id: 'treetop_acrobat',
        label: 'TREETOP ACROBAT',
        points: 300,
        comic: 'ACROBAT!!',
        color: '#a8ff78',
        match: (prev, curr) => prev === 'CANOPY LAUNCH' && this._airTrickNames.has(curr)
      },
      {
        id: 'endless_flow',
        label: 'ENDLESS FLOW',
        points: 350,
        comic: 'SILKY SMOOTH!',
        color: '#c77dff',
        match: (prev, curr) => this._airTrickNames.has(prev) && curr === 'NOSE-MANUAL'
      },
      {
        id: 'counter_drama',
        label: 'COUNTER-DRAMA',
        points: 450,
        comic: 'COUNTER!!',
        color: '#38e8ff',
        match: (prev, curr) => this._parryTrickNames.has(prev) && (this._airTrickNames.has(curr) || this._isGrindTrickName(curr))
      },
      {
        id: 'tarzan_transfer',
        label: 'TARZAN TRANSFER',
        points: 400,
        comic: 'STYLISH TRANSFER!!',
        color: '#ffe066',
        match: (prev, curr) => TRANSFER_TRICK_NAMES.has(prev) && this._airTrickNames.has(curr)
      },
      {
        id: 'clean_recovery',
        label: 'CLEAN RECOVERY',
        points: 300,
        comic: 'CLEAN!!',
        color: '#48e5c2',
        match: (prev, curr) => RECOVERY_TRICK_NAMES.has(prev) && (this._airTrickNames.has(curr) || this._isGrindTrickName(curr))
      }
    ];
  }

  /* =========================================================================
   * EXTENSIBILITY API
   * ========================================================================= */
  setTuning(overrides = {}) {
    if (!overrides || typeof overrides !== 'object') return;
    for (const [k, v] of Object.entries(overrides)) {
      if (k in this.tuning && Number.isFinite(Number(v))) {
        this.tuning[k] = Number(v);
      }
    }
    this.graceWindow = this.tuning.graceWindow;
    this.specialDuration = this.tuning.specialDuration;
  }

  registerAirTrick(id, def) {
    if (typeof id !== 'string' || !id || !def) return;
    const entry = {
      name: String(def.name || id),
      points: Math.max(0, Number(def.points) || 300),
      duration: Math.max(0.15, Number(def.duration) || 0.42),
      special: Boolean(def.special)
    };
    this.airTricks[id] = entry;
    this._airTrickNames.add(entry.name);
    if (entry.special) this._specialTrickNames.add(entry.name);
  }

  registerBouncerTrick(name) {
    if (typeof name === 'string' && name) {
      this._bouncerTrickNames.add(name);
    }
  }

  registerVaultTrick(name) {
    if (typeof name === 'string' && name) {
      this._vaultTrickNames.add(name);
    }
  }

  registerUpdraftTrick(name) {
    if (typeof name === 'string' && name) {
      this._updraftTrickNames.add(name);
    }
  }

  registerRingBoostTrick(name) {
    if (typeof name === 'string' && name) {
      this._ringBoostTricks.add(name);
    }
  }

  registerGrindKeyword(keyword) {
    if (typeof keyword === 'string' && keyword && this._grindKeywords.indexOf(keyword) === -1) {
      this._grindKeywords.push(keyword);
    }
  }

  registerParryTrick(name) {
    if (typeof name === 'string' && name) {
      this._parryTrickNames.add(name);
    }
  }

  registerCollectibleTrick(name) {
    if (typeof name === 'string' && name) {
      this._collectibleNames.add(name);
    }
  }

  registerFraudTarget(targetType, { mult = 1.35, flatBonus = 600, quip = null } = {}) {
    if (typeof targetType !== 'string' || !targetType) return;
    this._fraudTargets.set(targetType, {
      mult: Math.max(1.0, Number(mult) || 1.35),
      flatBonus: Math.max(0, Number(flatBonus) || 600),
      quip: quip ? String(quip) : null
    });
  }

  registerMilestone(multiplier, text, color = '#ffba42') {
    const m = Math.floor(Number(multiplier) || 0);
    if (m > 0 && text) {
      this._milestones.set(m, { text: String(text), color: String(color) });
    }
  }

  registerSynergy(def) {
    if (!def || !def.id || typeof def.match !== 'function') return;
    const entry = {
      id: String(def.id),
      label: String(def.label || def.id),
      points: Math.max(0, Number(def.points) || 300),
      comic: def.comic || null,
      color: def.color || '#ffd700',
      match: def.match
    };
    const idx = this.synergies.findIndex((s) => s.id === entry.id);
    if (idx !== -1) this.synergies[idx] = entry;
    else this.synergies.push(entry);
  }

  unregisterSynergy(id) {
    const idx = this.synergies.findIndex((s) => s.id === id);
    if (idx === -1) return false;
    this.synergies.splice(idx, 1);
    return true;
  }

  registerFraudQuips(quips) {
    if (!Array.isArray(quips)) return;
    for (let i = 0; i < quips.length; i++) {
      const q = String(quips[i] || '').trim();
      if (q && this.fraudQuips.indexOf(q) === -1) this.fraudQuips.push(q);
    }
  }

  getPendingScore() {
    if (!this.active) return 0;
    return Math.floor(this.basePoints) * Math.max(1, this.multiplier) * this.dramaMultiplier;
  }

  getComboRank(payout) {
    const val = Number(payout) || 0;
    if (val >= 25000) return 'SSS';
    if (val >= 15000) return 'SS';
    if (val >= 8000) return 'S';
    if (val >= 4000) return 'A';
    if (val >= 2000) return 'B';
    if (val >= 800) return 'C';
    return 'D';
  }

  getStats() {
    return { ...this.stats };
  }

  _pushChainLabel(label) {
    this._chainCount += 1;
    this.chain.push(label);
    if (this.chain.length > this.tuning.maxRetainedChain) {
      this.chain.splice(0, this.chain.length - this.tuning.maxRetainedChain);
    }
  }

  _setSpecialActive(nextActive) {
    const flag = Boolean(nextActive);
    if (this.specialActive === flag) return;
    this.specialActive = flag;
    if (this.juice && typeof this.juice.setSpecialAura === 'function') {
      this.juice.setSpecialAura(flag);
    }
    if (this.bus) {
      this.bus.emit(flag ? 'special:activated' : 'special:ended', {});
    }
  }

  resetRun() {
    this.totalScore = 0;
    this.dramaMultiplier = 1;
    this.specialMeter = 0;
    this._setSpecialActive(false);
    this.specialTimer = 0;
    this._specialBonusUsed = 0;
    this.dramaEligible = false;
    this.dramaPendingPoints = 0;
    this.dramaTimer = 0;
    this.activeTrick = null;
    this.trickCooldown = 0;

    this.stats.bestCombo = 0;
    this.stats.bestFraud = 0;
    this.stats.longestChain = 0;
    this.stats.totalTricksLanded = 0;
    this.stats.totalBails = 0;
    this.stats.totalFrauds = 0;
    this.stats.specialsTriggered = 0;
    this.stats.synergiesTriggered = 0;

    this._clearCombo(false);
    if (this.bus) this.bus.emit('score:changed', { totalScore: 0 });
  }

  isSpecialActive() {
    return this.specialActive;
  }

  _addSpecialMeter(amount) {
    if (this.specialActive || amount <= 0) return;
    this.specialMeter = Math.min(100, this.specialMeter + amount);
    if (this.specialMeter >= 100) {
      this.specialTimer = this.specialDuration;
      this._specialBonusUsed = 0;
      this.stats.specialsTriggered += 1;
      this._setSpecialActive(true);
      if (this.sound) this.sound.playGoalFanfare();
      if (this.juice) {
        this.juice.addScreenShake(0.26);
        this.juice.spawnComicText('GOING NUTS!!', '#ffd700', 50, 34);
      }
    }
  }

  _extendSpecialTimer(seconds) {
    if (!this.specialActive || seconds <= 0) return;
    const remainingBudget = this.tuning.specialMaxExtension - this._specialBonusUsed;
    if (remainingBudget <= 0) return;
    const grant = Math.min(seconds, remainingBudget);
    this._specialBonusUsed += grant;
    this.specialTimer = Math.min(this.specialDuration, this.specialTimer + grant);
    this.specialMeter = clamp((this.specialTimer / this.specialDuration) * 100, 0, 100);
  }

  setDramaMultiplier(mult) {
    const n = Number(mult);
    this.dramaMultiplier = Number.isFinite(n) && n >= 1 ? n : 1;
  }

  addBonusScore(points) {
    const pts = Number(points);
    if (!Number.isFinite(pts) || pts <= 0) return;
    this.totalScore += pts;
    if (this.bus) this.bus.emit('score:changed', { totalScore: this.totalScore });
  }

  _isCollectibleName(name) {
    return this._collectibleNames.has(name) || name.startsWith('LETTER "');
  }

  _awardSynergy(syn) {
    this._comboSynergies.add(syn.id);
    this.stats.synergiesTriggered += 1;
    this.basePoints += syn.points;
    this._pushChainLabel(`★ ${syn.label}`);
    this.multiplier += 1;
    this._uniqueTricks.add(syn.label);
    this._addSpecialMeter(12);
    if (this.hud) this.hud.pulseCombo();
    if (this.sound) this.sound.playComboChime(this.multiplier);
    if (this.juice && syn.comic) {
      this.juice.spawnComicText(syn.comic, syn.color);
    }
  }

  _checkSynergies(prevName, currName) {
    if (!prevName || !currName) return;
    for (let i = 0; i < this.synergies.length; i++) {
      const syn = this.synergies[i];
      if (this._comboSynergies.has(syn.id)) continue;
      if (syn.match(prevName, currName)) {
        this._awardSynergy(syn);
        break;
      }
    }
  }

  addTrick(name, points, allowRepeatMultiplier = false, playChime = true) {
    if (!name) return;
    const safePts = Math.max(0, Number(points) || 0);

    // While tumbling in an intentional Insurance Fraud dive, fold smashed-prop / pickup
    // bonuses directly into the pending Fraud jackpot instead of opening a conflicting combo!
    if (this.dramaEligible) {
      const fraudAdd = Math.round(safePts * Math.max(1, this.dramaMultiplier));
      this.dramaPendingPoints += fraudAdd;
      this.dramaTimer = Math.max(this.dramaTimer, Math.min(this.tuning.dramaWindowSec, 1.5));
      this.stats.totalTricksLanded += 1;
      this._addSpecialMeter(5);
      if (playChime && this.sound) {
        this.sound.playComboChime(2);
      }
      return;
    }

    if (!this.active) {
      this.active = true;
      this.basePoints = 0;
      this.multiplier = 0;
      this.chain.length = 0;
      this._chainCount = 0;
      this.lastTrickName = '';
      this._lastRawTrick = '';
      this.comboTrickCounts.clear();
      this._uniqueTricks.clear();
      this._comboSynergies.clear();
    }

    this.graceTimer = this.graceWindow;

    // Avoid duplicate re-entry spam for non-repeatable continuous triggers
    if (!allowRepeatMultiplier && name === this.lastTrickName) {
      this.basePoints += Math.round(safePts * 0.25);
      return;
    }

    const prevRaw = this._lastRawTrick;
    const isCollectible = this._isCollectibleName(name);
    const prevUses = this.comboTrickCounts.get(name) || 0;
    this.comboTrickCounts.set(name, prevUses + 1);

    let decay = 1.0;
    let grantMult = true;
    let chainLabel = name;
    let meterGain = 11;

    if (isCollectible) {
      // Collectibles always grant full points (never tagged STALE),
      // while capping multiplier inflation to the first 2 pickups per combo.
      decay = 1.0;
      grantMult = prevUses < 2;
      meterGain = prevUses < 2 ? 7 : 3;
    } else if (prevUses === 1) {
      // Stale-Trick Decay: 2nd use = 60% pts + 1x mult
      decay = 0.6;
      grantMult = true;
      meterGain = 6.5;
    } else if (prevUses >= 2) {
      // 3rd+ use = 25% pts, NO multiplier gain, tagged "(STALE)"
      decay = 0.25;
      grantMult = false;
      chainLabel = `${name} (STALE)`;
      meterGain = 2.0;
    }

    const awardedPts = Math.round(safePts * decay);
    this.basePoints += awardedPts;
    this._pushChainLabel(chainLabel);
    this.lastTrickName = name;
    // Keep _lastRawTrick on real stunts so midair Golden Acorns / letters never break synergies!
    if (!isCollectible) {
      this._lastRawTrick = name;
    }
    this.stats.totalTricksLanded += 1;

    if (!isCollectible) {
      const wasNewUnique = !this._uniqueTricks.has(name);
      this._uniqueTricks.add(name);
      if (wasNewUnique && this.specialActive) {
        this._extendSpecialTimer(this.tuning.specialUniqueTrickBonusSec);
      }
    }

    this._addSpecialMeter(meterGain);

    if (grantMult) {
      this.multiplier += 1;
      if (this.hud) this.hud.pulseCombo();
      if (playChime && this.sound) {
        this.sound.playComboChime(this.multiplier);
      }

      if (this.juice) {
        const milestone = this._milestones.get(this.multiplier);
        if (milestone) {
          this.juice.spawnComicText(milestone.text, milestone.color);
        } else if (this.multiplier >= 3 && this.multiplier % 2 === 1) {
          this.juice.spawnComicText();
        }
      }
    }

    if (this.bus && typeof this.bus.hasListeners === 'function' && this.bus.hasListeners('combo:trickAdded')) {
      this.bus.emit('combo:trickAdded', {
        name,
        points: awardedPts,
        multiplier: this.multiplier,
        stale: !isCollectible && prevUses >= 2,
        uniqueCount: this._uniqueTricks.size
      });
    }

    // Check back-to-back parkour chain synergies
    if (!isCollectible) {
      this._checkSynergies(prevRaw, name);
    }
  }

  addChaosBonus(label, points) {
    this.addTrick(label, points, false, true);
  }

  addContinuousPoints(pts) {
    if (!this.active || !Number.isFinite(pts) || pts <= 0) return;
    this.basePoints += pts;
    this.graceTimer = this.graceWindow;
    // Grinds, wall-runs & manuals steadily charge the Going Nuts Special Meter
    this._addSpecialMeter(pts * this.tuning.continuousMeterRate);
  }

  triggerAirTrick(type) {
    if (this.trickCooldown > 0) return false;
    const def = this.airTricks[type];
    if (!def) return false;

    if (def.special && !this.specialActive) return false;

    const slot = this._trickScratch;
    slot.type = type;
    slot.name = def.name;
    slot.elapsed = 0;
    slot.duration = def.duration;
    slot.special = def.special;
    this.activeTrick = slot;

    this.trickCooldown = def.special ? 0.62 : 0.36;
    this.addTrick(def.name, def.points, true, true);

    if (def.special && this.juice) {
      this.juice.triggerHitStop(0.04);
      this.juice.addScreenShake(0.3);
      this.juice.spawnComicText(
        type === 'VORTEX900' ? '900 VORTEX!!' : 'T-POSE GLIDE!!',
        type === 'VORTEX900' ? '#ffd700' : '#7ee8fa'
      );
    }

    return true;
  }

  onIntentionalRagdoll() {
    this.activeTrick = null;
    if (this.active && this.basePoints > 0) {
      this.dramaPendingPoints = this.getPendingScore();
      this.dramaEligible = true;
      this.dramaTimer = this.tuning.dramaWindowSec;
      this._clearCombo(false);
    }
  }

  cancelPendingDrama(silent = false) {
    if (!this.dramaEligible) return;
    this.dramaEligible = false;
    this.dramaPendingPoints = 0;
    this.dramaTimer = 0;
    if (!silent) {
      if (this.hud) this.hud.showBailFlash('COMBO DROPPED!');
      if (this.sound) this.sound.playBail();
    }
  }

  /**
   * Rescue pending Insurance Fraud points back into an active combo on a frame-perfect Tech Recovery.
   */
  recoverPendingDrama() {
    if (!this.dramaEligible || this.dramaPendingPoints <= 0) {
      this.dramaEligible = false;
      this.dramaPendingPoints = 0;
      this.dramaTimer = 0;
      return false;
    }

    const carriedBase = Math.max(
      1,
      Math.round(this.dramaPendingPoints / Math.max(1, this.dramaMultiplier))
    );
    this.dramaEligible = false;
    this.dramaPendingPoints = 0;
    this.dramaTimer = 0;

    this.active = true;
    this.basePoints = carriedBase;
    this.multiplier = 1;
    this.chain.length = 0;
    this._chainCount = 0;
    this.lastTrickName = '';
    this._lastRawTrick = '';
    this.comboTrickCounts.clear();
    this._uniqueTricks.clear();
    this._comboSynergies.clear();
    this._pushChainLabel('DRAMA CARRY');
    this.graceTimer = this.graceWindow;
    return true;
  }

  /**
   * Bank pending Insurance Fraud points cleanly when the 2:00 Score Attack clock expires mid-dive.
   */
  bankPendingDrama() {
    if (!this.dramaEligible || this.dramaPendingPoints <= 0) {
      this.dramaEligible = false;
      this.dramaPendingPoints = 0;
      this.dramaTimer = 0;
      return 0;
    }

    const payout = Math.round(this.dramaPendingPoints);
    this.dramaEligible = false;
    this.dramaPendingPoints = 0;
    this.dramaTimer = 0;

    this.totalScore += payout;
    if (payout > this.stats.bestCombo) this.stats.bestCombo = payout;
    if (this.hud) this.hud.showBankFlash(payout);
    if (this.sound) this.sound.playBank(payout);
    if (this.bus) {
      this.bus.emit('combo:banked', {
        payout,
        rank: this.getComboRank(payout),
        totalScore: this.totalScore,
        uniqueTricks: 1
      });
      this.bus.emit('score:changed', { totalScore: this.totalScore });
    }
    return payout;
  }

  _pickFraudQuip() {
    if (this.fraudQuips.length === 0) return 'MY SPINE!!';
    let idx = Math.floor(Math.random() * this.fraudQuips.length);
    if (this.fraudQuips.length > 1 && idx === this._lastQuipIdx) {
      idx = (idx + 1) % this.fraudQuips.length;
    }
    this._lastQuipIdx = idx;
    return this.fraudQuips[idx];
  }

  onRagdollImpact(targetType) {
    const cfg = this._fraudTargets.get(targetType);
    if (this.dramaEligible && cfg) {
      const bonus = Math.round(this.dramaPendingPoints * cfg.mult) + cfg.flatBonus;

      this.totalScore += bonus;
      this.dramaEligible = false;
      this.dramaPendingPoints = 0;
      this.dramaTimer = 0;
      this.stats.totalFrauds += 1;
      if (bonus > this.stats.bestFraud) this.stats.bestFraud = bonus;
      if (bonus > this.stats.bestCombo) this.stats.bestCombo = bonus;

      const quip = cfg.quip || this._pickFraudQuip();

      if (this.hud) this.hud.showInsuranceFraud(bonus, quip);
      if (this.sound) this.sound.playFraudJackpot();
      if (this.juice) {
        this.juice.triggerHitStop(0.04);
        this.juice.addScreenShake(0.55);
        this.juice.spawnComicText('SCANDALOUS!', '#ff4d8d');
      }
      if (this.bus) {
        this.bus.emit('trick:insuranceFraud', { targetType, bonus });
        this.bus.emit('score:changed', { totalScore: this.totalScore });
      }
      return true;
    }
    return false;
  }

  bailCombo(reason = 'BAIL!') {
    // Bailing drains 40% of the Special Meter
    if (this.specialActive) {
      this.specialTimer = Math.max(0, this.specialTimer - this.specialDuration * this.tuning.specialBailDrainPct);
      this.specialMeter = (this.specialTimer / this.specialDuration) * 100;
      if (this.specialTimer <= 0) {
        this.specialMeter = 0;
        this._setSpecialActive(false);
      }
    } else {
      this.specialMeter = Math.max(0, this.specialMeter - this.tuning.specialBailDrainPct * 100);
    }

    if (this.active) {
      this.stats.totalBails += 1;
      this._clearCombo(false);
      if (this.hud) this.hud.showBailFlash(reason);
      if (this.sound) this.sound.playBail();
      if (this.juice) this.juice.addScreenShake(0.32);
      if (this.bus) this.bus.emit('combo:bailed', { reason });
    }
    this.dramaEligible = false;
    this.dramaPendingPoints = 0;
    this.dramaTimer = 0;
    this.activeTrick = null;
    this.trickCooldown = 0;
  }

  bankCombo() {
    if (!this.active) return;

    const rawPayout = this.getPendingScore();
    const uniqueCount = this._uniqueTricks.size;

    let varietyMult = 1.0;
    let varietyCallout = null;
    if (uniqueCount >= this.tuning.varietyTier2Count) {
      varietyMult = this.tuning.varietyTier2Mult;
      varietyCallout = 'STYLE MASTER +30%!!';
    } else if (uniqueCount >= this.tuning.varietyTier1Count) {
      varietyMult = this.tuning.varietyTier1Mult;
      varietyCallout = 'FRESH LINE +15%!!';
    }

    const payout = Math.round(rawPayout * varietyMult);
    if (payout > 0) {
      this.totalScore += payout;
      if (payout > this.stats.bestCombo) this.stats.bestCombo = payout;
      if (this._chainCount > this.stats.longestChain) this.stats.longestChain = this._chainCount;

      if (this.hud) this.hud.showBankFlash(payout);
      if (this.sound) this.sound.playBank(payout);

      // Clean landing/banking gives a juicy Special Meter bump
      this._addSpecialMeter(Math.min(28, 6 + this.multiplier * 3.5));

      if (this.juice) {
        if (varietyCallout) {
          this.juice.spawnComicText(varietyCallout, '#48e5c2');
        } else if (payout >= 1800) {
          this.juice.spawnComicText(payout >= 4000 ? 'NUTS!!' : 'WHOA!', '#a8ff78');
        }
      }

      if (this.bus) {
        this.bus.emit('combo:banked', {
          payout,
          rank: this.getComboRank(payout),
          totalScore: this.totalScore,
          uniqueTricks: uniqueCount
        });
        this.bus.emit('score:changed', { totalScore: this.totalScore });
      }
    }
    this._clearCombo(false);
  }

  _clearCombo(silent = false) {
    const wasActive = this.active;
    this.active = false;
    this.basePoints = 0;
    this.multiplier = 0;
    this.chain.length = 0;
    this._chainCount = 0;
    this.lastTrickName = '';
    this._lastRawTrick = '';
    this.comboTrickCounts.clear();
    this._uniqueTricks.clear();
    this._comboSynergies.clear();
    this.graceTimer = 0;
    if (!silent && wasActive && this.bus) {
      this.bus.emit('combo:ended', {});
    }
  }

  update(dt, state, grounded) {
    this.trickCooldown = Math.max(0, this.trickCooldown - dt);

    // Drain active "GOING NUTS" Special Meter over 12 seconds
    if (this.specialActive) {
      this.specialTimer -= dt;
      this.specialMeter = Math.max(0, (this.specialTimer / this.specialDuration) * 100);
      if (this.specialTimer <= 0) {
        this.specialTimer = 0;
        this.specialMeter = 0;
        this._setSpecialActive(false);
      }
    }

    if (this.activeTrick) {
      this.activeTrick.elapsed += dt;
      const landedOnStructure =
        grounded ||
        state === 'GRIND' ||
        state === 'CLIMB' ||
        state === 'WALLRUN' ||
        state === 'RAGDOLL';
      if (this.activeTrick.elapsed >= this.activeTrick.duration || landedOnStructure) {
        this.activeTrick = null;
      }
    }

    if (this.dramaEligible) {
      this.dramaTimer -= dt;
      if (this.dramaTimer <= 0 || state !== 'RAGDOLL') {
        const expiredInRagdoll = this.dramaTimer <= 0 && state === 'RAGDOLL';
        this.stats.totalBails += 1;
        if (this.hud) {
          this.hud.showBailFlash(expiredInRagdoll ? 'FRAUD EXPIRED!' : 'COMBO DROPPED!');
        }
        if (this.sound) this.sound.playBail();
        this.dramaEligible = false;
        this.dramaPendingPoints = 0;
        this.dramaTimer = 0;
      }
    }

    if (!this.active) return;

    const isStuntState =
      !grounded ||
      state === 'GRIND' ||
      state === 'WALLRUN' ||
      state === 'CLIMB' ||
      state === 'MANUAL';

    if (isStuntState) {
      this.graceTimer = this.graceWindow;
    } else if (state !== 'RAGDOLL') {
      this.graceTimer -= dt;
      if (this.graceTimer <= 0) {
        this.bankCombo();
      }
    }
  }

  getHudState() {
    const s = this._hudState;
    s.totalScore = this.totalScore;
    s.active = this.active;
    s.basePoints = this.basePoints;
    s.multiplier = Math.max(1, this.multiplier);
    s.dramaMultiplier = this.dramaMultiplier;
    s.chain = this.chain;
    s.graceRatio = this.active ? clamp(this.graceTimer / this.graceWindow, 0, 1) : 0;
    s.specialMeter = this.specialMeter;
    s.specialActive = this.specialActive;
    s.specialTimeLeft = this.specialTimer;
    return s;
  }

  dispose() {
    this._setSpecialActive(false);
    this._clearCombo(true);
    this.activeTrick = null;
    this.dramaEligible = false;
    this.dramaPendingPoints = 0;
    this.dramaTimer = 0;
  }
}
