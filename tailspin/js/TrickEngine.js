import * as THREE from 'three';

const AIR_TRICKS = {
  TAILWHIP:   { name: 'TAIL-WHIP 360',   points: 350, duration: 0.42 },
  ACORNTUCK:  { name: 'ACORN TUCK GRAB', points: 300, duration: 0.40 },
  FRONTFLIP:  { name: 'FRONTFLIP',       points: 450, duration: 0.46 },
  BARRELROLL: { name: 'BARREL ROLL',     points: 400, duration: 0.42 }
};

export class TrickEngine {
  constructor(sound, hud, juice = null) {
    this.sound = sound;
    this.hud = hud;
    this.juice = juice;

    this.totalScore = 0;
    this.active = false;
    this.basePoints = 0;
    this.multiplier = 0;
    this.dramaMultiplier = 1;
    this.chain = [];
    this.lastTrickName = '';
    this.comboTrickCounts = new Map(); // Tracks repeats within current combo for anti-spam diminishing returns

    this.graceWindow = 1.5;
    this.graceTimer = 0;

    this.activeTrick = null;
    this.trickCooldown = 0;

    this.onComboEnded = null;
    this.onScoreChanged = null;

    this.dramaEligible = false;
    this.dramaPendingPoints = 0;
    this.dramaTimer = 0;
    this.fraudQuips = [
      'MY SPINE!!',
      'CALL MY LAWYER!!',
      'SLIP & FALL EXPERT!!',
      'THAT TREE JUMPED OUT!!',
      'WORKERS COMP SECURED!!'
    ];
  }

  resetRun() {
    this.totalScore = 0;
    this.dramaMultiplier = 1;
    this.dramaEligible = false;
    this.dramaPendingPoints = 0;
    this.activeTrick = null;
    this._clearCombo();
  }

  setDramaMultiplier(mult) {
    this.dramaMultiplier = mult;
  }

  addBonusScore(points) {
    this.totalScore += points;
    if (this.onScoreChanged) this.onScoreChanged(this.totalScore);
  }

  addTrick(name, points, allowRepeatMultiplier = false, playChime = true) {
    if (!this.active) {
      this.active = true;
      this.basePoints = 0;
      this.multiplier = 0;
      this.chain = [];
      this.lastTrickName = '';
      this.comboTrickCounts.clear();
    }

    this.graceTimer = this.graceWindow;

    // Tony Hawk-style diminishing returns when repeating the same trick in one combo
    const prevUses = this.comboTrickCounts.get(name) || 0;
    const decayTable = [1.0, 0.65, 0.4, 0.2];
    const decay = decayTable[Math.min(prevUses, decayTable.length - 1)];
    const awardedPoints = Math.round(points * decay);
    this.comboTrickCounts.set(name, prevUses + 1);

    this.basePoints += awardedPoints;

    const isBackToBackRepeat = name === this.lastTrickName;
    if (!isBackToBackRepeat && (allowRepeatMultiplier || prevUses === 0)) {
      this.multiplier += 1;
      this.chain.push(name);
      this.lastTrickName = name;
      this.hud.pulseCombo();
      if (playChime) {
        this.sound.playComboChime(this.multiplier);
      }
      if (this.juice && this.multiplier >= 3 && this.multiplier % 2 === 1) {
        this.juice.spawnComicText();
      }
    }
  }

  addChaosBonus(label, points) {
    this.addTrick(label, points, false, true);
  }

  addContinuousPoints(pts) {
    if (!this.active) return;
    this.basePoints += pts;
    this.graceTimer = this.graceWindow;
  }

  triggerAirTrick(type) {
    if (this.trickCooldown > 0) return false;
    const def = AIR_TRICKS[type];
    if (!def) return false;

    this.activeTrick = {
      type,
      name: def.name,
      elapsed: 0,
      duration: def.duration
    };
    // Cooldown matches flip animation duration; prevents back-to-back button-mash farming!
    this.trickCooldown = 0.38;
    this.addTrick(def.name, def.points, true, true);
    return true;
  }

  onIntentionalRagdoll() {
    if (this.active && this.basePoints > 0) {
      this.dramaPendingPoints = Math.floor(this.basePoints) * Math.max(1, this.multiplier) * this.dramaMultiplier;
      this.dramaEligible = true;
      this.dramaTimer = 4.5;
      this._clearCombo();
    }
  }

  onRagdollImpact(targetType) {
    if (this.dramaEligible && (targetType === 'tree' || targetType === 'fence' || targetType === 'mittens')) {
      const mult = targetType === 'mittens' ? 1.75 : 1.25;
      const bonus = Math.round(this.dramaPendingPoints * mult) + (targetType === 'mittens' ? 1000 : 500);
      this.totalScore += bonus;
      this.dramaEligible = false;
      this.dramaPendingPoints = 0;
      const quip = targetType === 'mittens'
        ? 'MITTENS HIT ME FIRST!!'
        : this.fraudQuips[Math.floor(Math.random() * this.fraudQuips.length)];
      this.hud.showInsuranceFraud(bonus, quip);
      this.sound.playFraudJackpot();
      if (this.juice) {
        this.juice.triggerHitStop(0.04);
        this.juice.addScreenShake(0.55);
        this.juice.spawnComicText('SCANDALOUS!', '#ff4d8d');
      }
      if (this.onScoreChanged) this.onScoreChanged(this.totalScore);
      return true;
    }
    return false;
  }

  bailCombo(reason = 'BAIL!') {
    if (this.active) {
      this._clearCombo();
      this.hud.showBailFlash(reason);
      this.sound.playBail();
      if (this.juice) this.juice.addScreenShake(0.32);
    }
    this.dramaEligible = false;
    this.activeTrick = null;
  }

  bankCombo() {
    if (!this.active) return;
    const payout = Math.floor(this.basePoints) * Math.max(1, this.multiplier) * this.dramaMultiplier;
    if (payout > 0) {
      this.totalScore += payout;
      this.hud.showBankFlash(payout);
      this.sound.playBank(payout);
      if (this.juice && payout >= 1800) {
        this.juice.spawnComicText(payout >= 4000 ? 'NUTS!!' : 'WHOA!', '#a8ff78');
      }
      if (this.onScoreChanged) this.onScoreChanged(this.totalScore);
    }
    this._clearCombo();
  }

  _clearCombo() {
    this.active = false;
    this.basePoints = 0;
    this.multiplier = 0;
    this.chain = [];
    this.lastTrickName = '';
    this.comboTrickCounts.clear();
    this.graceTimer = 0;
    if (this.onComboEnded) this.onComboEnded();
  }

  update(dt, state, grounded) {
    this.trickCooldown = Math.max(0, this.trickCooldown - dt);

    if (this.activeTrick) {
      this.activeTrick.elapsed += dt;
      if (this.activeTrick.elapsed >= this.activeTrick.duration || grounded) {
        this.activeTrick = null;
      }
    }

    if (this.dramaEligible) {
      this.dramaTimer -= dt;
      if (this.dramaTimer <= 0 || state !== 'RAGDOLL') {
        if (this.dramaEligible && state !== 'RAGDOLL') {
          this.hud.showBailFlash('COMBO DROPPED!');
        }
        this.dramaEligible = false;
        this.dramaPendingPoints = 0;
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
    return {
      totalScore: this.totalScore,
      active: this.active,
      basePoints: this.basePoints,
      multiplier: Math.max(1, this.multiplier),
      dramaMultiplier: this.dramaMultiplier,
      chain: this.chain,
      graceRatio: this.active ? THREE.MathUtils.clamp(this.graceTimer / this.graceWindow, 0, 1) : 0
    };
  }
}
