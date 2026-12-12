import * as THREE from 'three';

const AIR_TRICKS = {
  TAILWHIP:   { name: 'TAIL-WHIP 360',   points: 350, duration: 0.42, pitch: 1.15 },
  ACORNTUCK:  { name: 'ACORN TUCK GRAB', points: 300, duration: 0.40, pitch: 0.95 },
  FRONTFLIP:  { name: 'FRONTFLIP',       points: 450, duration: 0.46, pitch: 1.05 },
  BARRELROLL: { name: 'BARREL ROLL',     points: 400, duration: 0.42, pitch: 1.25 }
};

export class TrickEngine {
  constructor(sound, hud) {
    this.sound = sound;
    this.hud = hud;

    this.totalScore = 0;
    this.active = false;
    this.basePoints = 0;
    this.multiplier = 0;
    this.chain = [];
    this.lastTrickName = '';

    // 1.5-second Scurry Link grace window on landing
    this.graceWindow = 1.5;
    this.graceTimer = 0;

    // Active airborne trick animation state
    this.activeTrick = null;
    this.trickCooldown = 0;

    // Drama Bail ("INSURANCE FRAUD") tracking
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

  addTrick(name, points, allowRepeatMultiplier = false) {
    if (!this.active) {
      this.active = true;
      this.basePoints = 0;
      this.multiplier = 0;
      this.chain = [];
      this.lastTrickName = '';
    }

    this.graceTimer = this.graceWindow;
    this.basePoints += points;

    if (allowRepeatMultiplier || name !== this.lastTrickName) {
      this.multiplier += 1;
      this.chain.push(name);
      this.lastTrickName = name;
      this.hud.pulseCombo();
    }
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
    this.trickCooldown = 0.28;
    this.addTrick(def.name, def.points, true);
    this.sound.playTrick(def.pitch);
    return true;
  }

  onIntentionalRagdoll() {
    if (this.active && this.basePoints > 0) {
      this.dramaPendingPoints = Math.floor(this.basePoints) * Math.max(1, this.multiplier);
      this.dramaEligible = true;
      this.dramaTimer = 4.0;
      this._clearCombo();
    }
  }

  onRagdollImpact(targetType) {
    if (this.dramaEligible && (targetType === 'tree' || targetType === 'fence')) {
      const bonus = Math.round(this.dramaPendingPoints * 1.25) + 500;
      this.totalScore += bonus;
      this.dramaEligible = false;
      this.dramaPendingPoints = 0;
      const quip = this.fraudQuips[Math.floor(Math.random() * this.fraudQuips.length)];
      this.hud.showInsuranceFraud(bonus, quip);
      this.sound.playFraudJackpot();
      return true;
    }
    return false;
  }

  bailCombo(reason = 'BAIL!') {
    if (this.active) {
      this._clearCombo();
      this.hud.showBailFlash(reason);
      this.sound.playBail();
    }
    this.dramaEligible = false;
    this.activeTrick = null;
  }

  bankCombo() {
    if (!this.active) return;
    const payout = Math.floor(this.basePoints) * Math.max(1, this.multiplier);
    if (payout > 0) {
      this.totalScore += payout;
      this.hud.showBankFlash(payout);
      this.sound.playBank();
    }
    this._clearCombo();
  }

  _clearCombo() {
    this.active = false;
    this.basePoints = 0;
    this.multiplier = 0;
    this.chain = [];
    this.lastTrickName = '';
    this.graceTimer = 0;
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
      chain: this.chain,
      graceRatio: this.active ? THREE.MathUtils.clamp(this.graceTimer / this.graceWindow, 0, 1) : 0
    };
  }
}
