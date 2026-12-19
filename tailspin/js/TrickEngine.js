const clamp = (val, min, max) => (val < min ? min : (val > max ? max : val));

const TRICK_TUNING = {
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
  varietyTier2Mult: 1.3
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
  'CAROUSEL CANOPY BOING',
  'FROSTBITE DROP LAUNCH',
  'GIANT ORNAMENT BOING',
  'GIFT BOX LAUNCH',
  'PEPPERMINT BOING',
  'PAW BOUNCE'
];

const DEFAULT_PARRY_TRICKS = [
  'ACORN PARRY',
  'GIFT PARRY'
];

const VAULT_TRICK_NAMES = new Set([
  'MOWER VAULT',
  'POLAR EXPRESS VAULT'
]);

const UPDRAFT_TRICK_NAMES = new Set([
  'THERMAL BOOST',
  'SNOW-CANNON BOOST'
]);

const RING_BOOST_TRICKS = new Set([
  'SKY RING BOOST',
  'STAR RING BOOST'
]);

const RECOVERY_TRICK_NAMES = new Set([
  'TECH ROLL',
  'TECH RECOVERY'
]);

const TRANSFER_TRICK_NAMES = new Set([
  'RAIL TRANSFER',
  'CANOPY TRANSFER',
  'WALL-TO-RAIL'
]);

const GRIND_KEYWORDS = [
  'GRIND',
  'ZIPLINE',
  'COASTER',
  'SKYRIDE',
  'GARLAND',
  'CAFÉ LIGHTS',
  'LIGHT STRING',
  'FESTOON',
  'BOUGH',
  'BRANCH',
  'VINE',
  'LOOP',
  'RAIL'
];

const MILESTONE_CALLOUTS = {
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

function isGrindTrickName(name) {
  if (!name) return false;
  for (let i = 0; i < GRIND_KEYWORDS.length; i++) {
    if (name.indexOf(GRIND_KEYWORDS[i]) !== -1) return true;
  }
  return false;
}

export class TrickEngine {
  constructor(ctx) {
    this.bus = ctx.bus;
    this.sound = ctx.sound;
    this.hud = ctx.hud;
    this.juice = ctx.juice || null;

    // Instance-isolated extensible trick registries
    this.airTricks = { ...DEFAULT_AIR_TRICKS };
    this._airTrickNames = new Set(Object.values(DEFAULT_AIR_TRICKS).map((t) => t.name));
    this._specialTrickNames = new Set(
      Object.values(DEFAULT_AIR_TRICKS).filter((t) => t.special).map((t) => t.name)
    );
    this._bouncerTrickNames = new Set(DEFAULT_BOUNCER_TRICKS);
    this._parryTrickNames = new Set(DEFAULT_PARRY_TRICKS);

    this.synergies = this._createDefaultSynergies();

    this.totalScore = 0;
    this.active = false;
    this.basePoints = 0;
    this.multiplier = 0;
    this.dramaMultiplier = 1;
    this.chain = [];
    this.lastTrickName = '';
    this.comboTrickCounts = new Map(); // Stale-trick decay tracker per combo
    this._uniqueTricks = new Set();    // Distinct non-collectible tricks for variety bonus
    this._comboSynergies = new Set();  // One-per-combo synergy guard
    this._lastRawTrick = '';

    // "GOING NUTS" Tony Hawk Special Meter (0..100)
    this.specialMeter = 0;
    this.specialActive = false;
    this.specialTimer = 0;
    this.specialDuration = TRICK_TUNING.specialDuration;
    this._specialBonusUsed = 0;

    this.graceWindow = TRICK_TUNING.graceWindow;
    this.graceTimer = 0;

    this.activeTrick = null;
    this.trickCooldown = 0;

    this.dramaEligible = false;
    this.dramaPendingPoints = 0;
    this.dramaTimer = 0;
    this.fraudQuips = FRAUD_QUIPS.slice();
    this._lastQuipIdx = -1;

    // Session telemetry (useful for future stats/achievements)
    this.stats = {
      bestCombo: 0,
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
        match: (prev, curr) => VAULT_TRICK_NAMES.has(prev) && this._airTrickNames.has(curr)
      },
      {
        id: 'jetstream_ace',
        label: 'JETSTREAM ACE',
        points: 350,
        comic: 'JETSTREAM!!',
        color: '#7ee8fa',
        match: (prev, curr) => UPDRAFT_TRICK_NAMES.has(prev) && curr === 'SWOOP BOOST'
      },
      {
        id: 'ring_master',
        label: 'RING MASTER',
        points: 400,
        comic: 'RING MASTER!!',
        color: '#38e8ff',
        match: (prev, curr) => RING_BOOST_TRICKS.has(prev) && (this._airTrickNames.has(curr) || isGrindTrickName(curr))
      },
      {
        id: 'parkour_flow',
        label: 'PARKOUR FLOW',
        points: 350,
        comic: 'FLOW STATE!!',
        color: '#48e5c2',
        match: (prev, curr) => prev === 'WALL-KICK' && isGrindTrickName(curr)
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
        match: (prev, curr) => this._parryTrickNames.has(prev) && (this._airTrickNames.has(curr) || isGrindTrickName(curr))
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
        match: (prev, curr) => RECOVERY_TRICK_NAMES.has(prev) && (this._airTrickNames.has(curr) || isGrindTrickName(curr))
      }
    ];
  }

  /* =========================================================================
   * EXTENSIBILITY API
   * ========================================================================= */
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

  registerParryTrick(name) {
    if (typeof name === 'string' && name) {
      this._parryTrickNames.add(name);
    }
  }

  registerSynergy(def) {
    if (!def || !def.id || typeof def.match !== 'function') return;
    this.synergies.push({
      id: String(def.id),
      label: String(def.label || def.id),
      points: Math.max(0, Number(def.points) || 300),
      comic: def.comic || null,
      color: def.color || '#ffd700',
      match: def.match
    });
  }

  registerFraudQuips(quips) {
    if (!Array.isArray(quips)) return;
    for (let i = 0; i < quips.length; i++) {
      const q = String(quips[i] || '').trim();
      if (q && this.fraudQuips.indexOf(q) === -1) this.fraudQuips.push(q);
    }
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
    this.stats.longestChain = 0;
    this.stats.totalTricksLanded = 0;
    this.stats.totalBails = 0;
    this.stats.totalFrauds = 0;
    this.stats.specialsTriggered = 0;
    this.stats.synergiesTriggered = 0;

    this._clearCombo();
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
    const remainingBudget = TRICK_TUNING.specialMaxExtension - this._specialBonusUsed;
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
    return (
      name === 'GOLDEN ACORN' ||
      name === "BARNABY'S MEGA ACORN" ||
      name === "SANTA'S GOLDEN TOY SACK" ||
      name.startsWith('LETTER "')
    );
  }

  _awardSynergy(syn) {
    this._comboSynergies.add(syn.id);
    this.stats.synergiesTriggered += 1;
    this.basePoints += syn.points;
    this.chain.push(`★ ${syn.label}`);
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

    if (!this.active) {
      this.active = true;
      this.basePoints = 0;
      this.multiplier = 0;
      this.chain.length = 0;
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

    this.basePoints += Math.round(safePts * decay);
    this.chain.push(chainLabel);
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
        this._extendSpecialTimer(TRICK_TUNING.specialUniqueTrickBonusSec);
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
        const milestone = MILESTONE_CALLOUTS[this.multiplier];
        if (milestone) {
          this.juice.spawnComicText(milestone.text, milestone.color);
        } else if (this.multiplier >= 3 && this.multiplier % 2 === 1) {
          this.juice.spawnComicText();
        }
      }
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
    this._addSpecialMeter(pts * TRICK_TUNING.continuousMeterRate);
  }

  triggerAirTrick(type) {
    if (this.trickCooldown > 0) return false;
    const def = this.airTricks[type];
    if (!def) return false;

    if (def.special && !this.specialActive) return false;

    this.activeTrick = {
      type,
      name: def.name,
      elapsed: 0,
      duration: def.duration,
      special: def.special
    };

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
      this.dramaPendingPoints = Math.floor(this.basePoints) * Math.max(1, this.multiplier) * this.dramaMultiplier;
      this.dramaEligible = true;
      this.dramaTimer = TRICK_TUNING.dramaWindowSec;
      this._clearCombo();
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
    const validTarget =
      targetType === 'tree' ||
      targetType === 'fence' ||
      targetType === 'mittens' ||
      targetType === 'mower' ||
      targetType === 'train';

    if (this.dramaEligible && validTarget) {
      const mult = targetType === 'mittens' ? 1.75 : ((targetType === 'mower' || targetType === 'train') ? 1.5 : 1.25);
      const flatBonus = targetType === 'mittens' ? 1000 : ((targetType === 'mower' || targetType === 'train') ? 750 : 500);
      const bonus = Math.round(this.dramaPendingPoints * mult) + flatBonus;

      this.totalScore += bonus;
      this.dramaEligible = false;
      this.dramaPendingPoints = 0;
      this.dramaTimer = 0;
      this.stats.totalFrauds += 1;

      const quip = targetType === 'mittens'
        ? 'MITTENS HIT ME FIRST!!'
        : (targetType === 'train'
          ? 'NO TICKET, NO PROBLEM!!'
          : (targetType === 'mower' ? 'SUE THE HOA!!' : this._pickFraudQuip()));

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
      this.specialTimer = Math.max(0, this.specialTimer - this.specialDuration * TRICK_TUNING.specialBailDrainPct);
      this.specialMeter = (this.specialTimer / this.specialDuration) * 100;
      if (this.specialTimer <= 0) {
        this.specialMeter = 0;
        this._setSpecialActive(false);
      }
    } else {
      this.specialMeter = Math.max(0, this.specialMeter - TRICK_TUNING.specialBailDrainPct * 100);
    }

    if (this.active) {
      this.stats.totalBails += 1;
      this._clearCombo();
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

    const rawPayout = Math.floor(this.basePoints) * Math.max(1, this.multiplier) * this.dramaMultiplier;
    const uniqueCount = this._uniqueTricks.size;

    let varietyMult = 1.0;
    let varietyCallout = null;
    if (uniqueCount >= TRICK_TUNING.varietyTier2Count) {
      varietyMult = TRICK_TUNING.varietyTier2Mult;
      varietyCallout = 'STYLE MASTER +30%!!';
    } else if (uniqueCount >= TRICK_TUNING.varietyTier1Count) {
      varietyMult = TRICK_TUNING.varietyTier1Mult;
      varietyCallout = 'FRESH LINE +15%!!';
    }

    const payout = Math.round(rawPayout * varietyMult);
    if (payout > 0) {
      this.totalScore += payout;
      if (payout > this.stats.bestCombo) this.stats.bestCombo = payout;
      if (this.chain.length > this.stats.longestChain) this.stats.longestChain = this.chain.length;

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
    this._clearCombo();
  }

  _clearCombo() {
    this.active = false;
    this.basePoints = 0;
    this.multiplier = 0;
    this.chain.length = 0;
    this.lastTrickName = '';
    this._lastRawTrick = '';
    this.comboTrickCounts.clear();
    this._uniqueTricks.clear();
    this._comboSynergies.clear();
    this.graceTimer = 0;
    if (this.bus) this.bus.emit('combo:ended', {});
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
      if (this.activeTrick.elapsed >= this.activeTrick.duration || grounded) {
        this.activeTrick = null;
      }
    }

    if (this.dramaEligible) {
      this.dramaTimer -= dt;
      if (this.dramaTimer <= 0 || state !== 'RAGDOLL') {
        const expiredInRagdoll = this.dramaTimer <= 0 && state === 'RAGDOLL';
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
    this._clearCombo();
    this.activeTrick = null;
    this.dramaEligible = false;
    this.dramaPendingPoints = 0;
  }
}
