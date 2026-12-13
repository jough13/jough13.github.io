import * as THREE from 'three';

const AIR_TRICKS = {
  TAILWHIP:   { name: 'TAIL-WHIP 360',         points: 350,  duration: 0.42, special: false },
  ACORNTUCK:  { name: 'ACORN TUCK GRAB',       points: 300,  duration: 0.40, special: false },
  FRONTFLIP:  { name: 'FRONTFLIP',             points: 450,  duration: 0.46, special: false },
  BARRELROLL: { name: 'BARREL ROLL',           points: 400,  duration: 0.42, special: false },
  VORTEX900:  { name: 'THE 900 ACORN VORTEX',  points: 1500, duration: 0.78, special: true },
  SUPERMAN:   { name: 'SUPERMAN GLIDE T-POSE', points: 1200, duration: 0.72, special: true }
};

export class TrickEngine {
  constructor(ctx) {
    this.bus = ctx.bus;
    this.sound = ctx.sound;
    this.hud = ctx.hud;
    this.juice = ctx.juice || null;

    this.totalScore = 0;
    this.active = false;
    this.basePoints = 0;
    this.multiplier = 0;
    this.dramaMultiplier = 1;
    this.chain = [];
    this.lastTrickName = '';
    this.comboTrickCounts = new Map(); // Stale-trick decay tracker per combo

    // "GOING NUTS" Tony Hawk Special Meter (0..100)
    this.specialMeter = 0;
    this.specialActive = false;
    this.specialTimer = 0;
    this.specialDuration = 12.0;

    this.graceWindow = 1.5;
    this.graceTimer = 0;

    this.activeTrick = null;
    this.trickCooldown = 0;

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
    this.specialMeter = 0;
    this.specialActive = false;
    this.specialTimer = 0;
    this.dramaEligible = false;
    this.dramaPendingPoints = 0;
    this.activeTrick = null;
    this._clearCombo();
  }

  isSpecialActive() {
    return this.specialActive;
  }

  _addSpecialMeter(amount) {
    if (this.specialActive || amount <= 0) return;
    this.specialMeter = Math.min(100, this.specialMeter + amount);
    if (this.specialMeter >= 100) {
      this.specialActive = true;
      this.specialTimer = this.specialDuration;
      this.sound.playGoalFanfare();
      if (this.juice) {
        this.juice.addScreenShake(0.26);
        this.juice.spawnComicText('GOING NUTS!!', '#ffd700', 50, 34);
      }
    }
  }

  setDramaMultiplier(mult) {
    this.dramaMultiplier = mult;
  }

  addBonusScore(points) {
    this.totalScore += points;
    if (this.bus) this.bus.emit('score:changed', { totalScore: this.totalScore });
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

    // Avoid duplicate re-entry spam for non-repeatable continuous triggers
    if (!allowRepeatMultiplier && name === this.lastTrickName) {
      this.basePoints += Math.round(points * 0.25);
      return;
    }

    // Stale-Trick Decay:
    // 1st time: 100% pts + 1x mult
    // 2nd time: 60% pts + 1x mult
    // 3rd+ time: 25% pts, NO multiplier gain, append "(STALE)"
    const prevUses = this.comboTrickCounts.get(name) || 0;
    this.comboTrickCounts.set(name, prevUses + 1);

    let decay = 1.0;
    let grantMult = true;
    let chainLabel = name;
    let meterGain = 11;

    if (prevUses === 1) {
      decay = 0.6;
      grantMult = true;
      meterGain = 6.5;
    } else if (prevUses >= 2) {
      decay = 0.25;
      grantMult = false;
      chainLabel = `${name} (STALE)`;
      meterGain = 2.0;
    }

    this.basePoints += Math.round(points * decay);
    this.chain.push(chainLabel);
    this.lastTrickName = name;
    this._addSpecialMeter(meterGain);

    if (grantMult) {
      this.multiplier += 1;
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
    // Grinds, wall-runs & manuals steadily charge the Going Nuts Special Meter
    this._addSpecialMeter(pts * 0.045);
  }

  triggerAirTrick(type) {
    if (this.trickCooldown > 0) return false;
    const def = AIR_TRICKS[type];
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
      if (this.bus) {
        this.bus.emit('trick:insuranceFraud', { targetType, bonus });
        this.bus.emit('score:changed', { totalScore: this.totalScore });
      }
      return true;
    }
    return false;
  }

  bailCombo(reason = 'BAIL!') {
    // Bailing drains 40% of the Special Meter!
    if (this.specialActive) {
      this.specialTimer = Math.max(0, this.specialTimer - this.specialDuration * 0.4);
      this.specialMeter = (this.specialTimer / this.specialDuration) * 100;
      if (this.specialTimer <= 0) {
        this.specialActive = false;
        this.specialMeter = 0;
      }
    } else {
      this.specialMeter = Math.max(0, this.specialMeter - 40);
    }

    if (this.active) {
      this._clearCombo();
      this.hud.showBailFlash(reason);
      this.sound.playBail();
      if (this.juice) this.juice.addScreenShake(0.32);
      if (this.bus) this.bus.emit('combo:bailed', { reason });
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
      // Clean landing/banking gives a juicy Special Meter bump!
      this._addSpecialMeter(Math.min(28, 6 + this.multiplier * 3.5));
      if (this.juice && payout >= 1800) {
        this.juice.spawnComicText(payout >= 4000 ? 'NUTS!!' : 'WHOA!', '#a8ff78');
      }
      if (this.bus) {
        this.bus.emit('combo:banked', { payout, totalScore: this.totalScore });
        this.bus.emit('score:changed', { totalScore: this.totalScore });
      }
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
    if (this.bus) this.bus.emit('combo:ended', {});
  }

  update(dt, state, grounded) {
    this.trickCooldown = Math.max(0, this.trickCooldown - dt);

    // Drain active "GOING NUTS" Special Meter over 12 seconds
    if (this.specialActive) {
      this.specialTimer -= dt;
      this.specialMeter = Math.max(0, (this.specialTimer / this.specialDuration) * 100);
      if (this.specialTimer <= 0) {
        this.specialActive = false;
        this.specialTimer = 0;
        this.specialMeter = 0;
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
      graceRatio: this.active ? THREE.MathUtils.clamp(this.graceTimer / this.graceWindow, 0, 1) : 0,
      specialMeter: this.specialMeter,
      specialActive: this.specialActive,
      specialTimeLeft: this.specialTimer
    };
  }
}
