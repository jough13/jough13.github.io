import * as THREE from 'three';

export class HUD {
  constructor() {
    this.stateBadge = document.getElementById('state-badge');
    this.stateDot = document.getElementById('state-dot');
    this.stateText = document.getElementById('state-text');
    this.speedValue = document.getElementById('speed-value');
    this.speedBarFill = document.getElementById('speed-bar-fill');
    this.wallrunWrap = document.getElementById('wallrun-bar-wrap');
    this.wallrunBar = document.getElementById('wallrun-bar');
    this.chatterPop = document.getElementById('chatter-pop');
    this.reticle = document.getElementById('reticle');
    this.startOverlay = document.getElementById('start-overlay');
    this.totalScoreEl = document.getElementById('total-score');
    this.acornCountEl = document.getElementById('acorn-count');
    this.acornTotalEl = document.getElementById('acorn-total');

    this.muteBtn = document.getElementById('mute-btn');
    this.muteIcon = document.getElementById('mute-icon');
    this.muteLabel = document.getElementById('mute-label');

    this.balanceWrap = document.getElementById('balance-wrap');
    this.balanceNeedle = document.getElementById('balance-needle');
    this.comboTicker = document.getElementById('combo-ticker');
    this.comboBaseEl = document.getElementById('combo-base');
    this.comboMultEl = document.getElementById('combo-mult');
    this.comboTotalEl = document.getElementById('combo-total');
    this.comboChainEl = document.getElementById('combo-chain');
    this.linkBarWrap = document.getElementById('link-bar-wrap');
    this.linkBar = document.getElementById('link-bar');
    this.comboFlash = document.getElementById('combo-flash');
    this.dramaBanner = document.getElementById('drama-banner');
    this.dramaTitle = document.getElementById('drama-title');
    this.dramaSub = document.getElementById('drama-sub');

    this.displaySpeed = 0;
    this.displayTotalScore = 0;
    this.chatterTimer = 0;
    this.flashTimer = 0;
    this.dramaTimer = 0;
    this.pulseTimer = 0;

    this.chatterPhrases = [
      'CHKK-CHKK!!',
      'SKREEE!!',
      'MY ACORNS!!',
      'KRR-KRR-KRR!!',
      'CHAOS MODE!!'
    ];

    this.stateStyles = {
      IDLE:     { label: 'IDLE',           color: '#9ad1d4' },
      SCURRY:   { label: 'SCURRY',         color: '#48e5c2' },
      SPRINT:   { label: 'TURBO SPRINT',   color: '#ffba42' },
      AIRBORNE: { label: 'AIRBORNE',       color: '#7ee8fa' },
      GLIDE:    { label: 'FLYING GLIDE',   color: '#a8ff78' },
      CLIMB:    { label: 'TREE CLIMB',     color: '#f7b267' },
      WALLRUN:  { label: 'WALL-RUN',       color: '#ff6b4a' },
      GRIND:    { label: 'RAIL GRIND',     color: '#fff35c' },
      MANUAL:   { label: 'NOSE-MANUAL',    color: '#c77dff' },
      RAGDOLL:  { label: 'RAGDOLL CHAOS',  color: '#ff4d8d' }
    };
  }

  setPointerLocked(locked) {
    this.startOverlay.classList.toggle('hidden', locked);
    this.reticle.classList.toggle('visible', locked);
  }

  setMuted(muted) {
    this.muteBtn.classList.toggle('muted', muted);
    this.muteIcon.textContent = muted ? '🔇' : '🔊';
    this.muteLabel.textContent = muted ? 'MUTED' : 'SOUND ON';
  }

  setAcornCount(collected, total) {
    this.acornCountEl.textContent = String(collected);
    this.acornTotalEl.textContent = `/ ${total}`;
  }

  triggerChatterPop() {
    const phrase = this.chatterPhrases[Math.floor(Math.random() * this.chatterPhrases.length)];
    this.chatterPop.textContent = phrase;
    this.chatterPop.classList.add('active');
    this.chatterTimer = 0.65;
  }

  pulseCombo() {
    this.comboTicker.classList.add('pulse');
    this.pulseTimer = 0.14;
  }

  showBankFlash(points) {
    this.comboFlash.className = 'bank';
    this.comboFlash.textContent = `BANKED +${points.toLocaleString()}!`;
    this.flashTimer = 1.15;
  }

  showBailFlash(reason = 'BAIL!') {
    this.comboFlash.className = 'bail';
    this.comboFlash.textContent = reason;
    this.flashTimer = 1.05;
  }

  showInsuranceFraud(bonus, quip) {
    this.dramaTitle.textContent = 'INSURANCE FRAUD!';
    this.dramaSub.textContent = `+${bonus.toLocaleString()} PTS — "${quip}"`;
    this.dramaBanner.classList.add('active');
    this.dramaTimer = 2.2;
  }

  update(dt, state, speedMph, wallRunRatio, balanceInfo, trickState) {
    this._updateSpeedAndScore(dt, speedMph, trickState.totalScore);
    this._updateStateBadge(state, wallRunRatio);
    this._updateBalanceGauge(balanceInfo);
    this._updateComboTicker(trickState);
    this._tickPopTimers(dt);
  }

  _updateSpeedAndScore(dt, speedMph, totalScore) {
    this.displaySpeed += (speedMph - this.displaySpeed) * Math.min(1, dt * 14);
    this.speedValue.textContent = String(Math.round(this.displaySpeed));
    this.speedBarFill.style.width = `${Math.min(100, (this.displaySpeed / 48) * 100).toFixed(1)}%`;

    this.displayTotalScore += (totalScore - this.displayTotalScore) * Math.min(1, dt * 10);
    this.totalScoreEl.textContent = Math.round(this.displayTotalScore).toLocaleString();
  }

  _updateStateBadge(state, wallRunRatio) {
    const style = this.stateStyles[state] || this.stateStyles.IDLE;
    this.stateText.textContent = style.label;
    this.stateBadge.style.borderColor = style.color;
    this.stateDot.style.background = style.color;
    this.stateDot.style.boxShadow = `0 0 12px ${style.color}`;

    if (state === 'WALLRUN') {
      this.wallrunWrap.classList.add('visible');
      this.wallrunBar.style.transform = `scaleX(${Math.max(0, Math.min(1, wallRunRatio))})`;
    } else {
      this.wallrunWrap.classList.remove('visible');
    }
  }

  _updateBalanceGauge(balanceInfo) {
    if (!balanceInfo.active) {
      this.balanceWrap.classList.remove('visible');
      return;
    }

    this.balanceWrap.classList.add('visible');
    const u = THREE.MathUtils.clamp((balanceInfo.value + 1) * 0.5, 0, 1);
    const inv = 1 - u;
    const x = inv * inv * 22 + 2 * inv * u * 110 + u * u * 198;
    const y = inv * inv * 60 + 2 * inv * u * 8 + u * u * 60;
    const dx = 2 * inv * (110 - 22) + 2 * u * (198 - 110);
    const dy = 2 * inv * (8 - 60) + 2 * u * (60 - 8);
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    this.balanceNeedle.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${deg.toFixed(1)})`);
  }

  _updateComboTicker(trickState) {
    if (!trickState.active) {
      this.comboTicker.classList.remove('visible');
      this.linkBarWrap.classList.remove('visible');
      return;
    }

    this.comboTicker.classList.add('visible');
    const baseInt = Math.floor(trickState.basePoints);
    const pending = baseInt * trickState.multiplier;
    this.comboBaseEl.textContent = baseInt.toLocaleString();
    this.comboMultEl.textContent = String(trickState.multiplier);
    this.comboTotalEl.textContent = `= ${pending.toLocaleString()} PTS`;

    const tailChain = trickState.chain.slice(-5);
    const prefix = trickState.chain.length > 5 ? '... + ' : '';
    this.comboChainEl.textContent = prefix + tailChain.join(' + ');

    if (trickState.graceRatio > 0 && trickState.graceRatio < 1) {
      this.linkBarWrap.classList.add('visible');
      this.linkBar.style.transform = `scaleX(${trickState.graceRatio.toFixed(3)})`;
    } else {
      this.linkBarWrap.classList.remove('visible');
    }
  }

  _tickPopTimers(dt) {
    if (this.pulseTimer > 0) {
      this.pulseTimer -= dt;
      if (this.pulseTimer <= 0) this.comboTicker.classList.remove('pulse');
    }
    if (this.chatterTimer > 0) {
      this.chatterTimer -= dt;
      if (this.chatterTimer <= 0) this.chatterPop.classList.remove('active');
    }
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) this.comboFlash.className = '';
    }
    if (this.dramaTimer > 0) {
      this.dramaTimer -= dt;
      if (this.dramaTimer <= 0) this.dramaBanner.classList.remove('active');
    }
  }
}
