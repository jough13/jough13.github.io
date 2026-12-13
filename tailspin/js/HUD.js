import * as THREE from 'three';

const PORTRAITS = {
  barnaby: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#3a1c28"/>
    <polygon points="10,24 18,6 26,20" fill="#7c4728"/>
    <polygon points="54,24 46,6 38,20" fill="#7c4728"/>
    <circle cx="32" cy="37" r="21" fill="#8f532d"/>
    <ellipse cx="22" cy="44" rx="9" ry="7" fill="#f3d9b1"/>
    <ellipse cx="42" cy="44" rx="9" ry="7" fill="#f3d9b1"/>
    <rect x="12" y="18" width="40" height="8" rx="3" fill="#e63946"/>
    <polygon points="48,22 61,16 58,26" fill="#e63946"/>
    <circle cx="23" cy="34" r="4" fill="#111"/>
    <circle cx="41" cy="34" r="4" fill="#111"/>
    <circle cx="41" cy="34" r="7" fill="none" stroke="#ffd700" stroke-width="2"/>
    <line x1="17" y1="27" x2="29" y2="31" stroke="#220e06" stroke-width="3.2" stroke-linecap="round"/>
    <line x1="47" y1="27" x2="35" y2="31" stroke="#220e06" stroke-width="3.2" stroke-linecap="round"/>
    <polygon points="29,40 35,40 32,44" fill="#2a160c"/>
    <path d="M 24 50 Q 32 45 40 50" fill="none" stroke="#2a160c" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,

  duchess: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#2b1940"/>
    <polygon points="12,26 19,8 27,22" fill="#d8dde6"/>
    <polygon points="52,26 45,8 37,22" fill="#d8dde6"/>
    <circle cx="32" cy="38" r="20" fill="#f2f5fa"/>
    <polygon points="20,18 25,8 32,15 39,8 44,18" fill="#ffd700" stroke="#b8860b" stroke-width="1.5"/>
    <path d="M 14 52 Q 32 62 50 52 L 50 64 L 14 64 Z" fill="#9b5de5"/>
    <path d="M 18 33 Q 23 30 28 33" fill="none" stroke="#222" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M 36 33 Q 41 30 46 33" fill="none" stroke="#222" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="23" cy="35" r="2.6" fill="#222"/>
    <circle cx="41" cy="35" r="2.6" fill="#222"/>
    <polygon points="30,41 34,41 32,44" fill="#e5989b"/>
    <path d="M 27 49 Q 32 47 37 49" fill="none" stroke="#9e2a2b" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`,

  greg: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#172a3a"/>
    <circle cx="32" cy="37" r="22" fill="#1d2229"/>
    <path d="M 14 52 Q 32 60 50 52 L 52 64 L 12 64 Z" fill="#00d4ff"/>
    <circle cx="22" cy="31" r="6.5" fill="#ffffff"/>
    <circle cx="42" cy="31" r="6.5" fill="#ffffff"/>
    <circle cx="23" cy="31" r="2.6" fill="#000000"/>
    <circle cx="41" cy="31" r="2.6" fill="#000000"/>
    <line x1="15" y1="25" x2="29" y2="25" stroke="#1d2229" stroke-width="4"/>
    <line x1="35" y1="25" x2="49" y2="25" stroke="#1d2229" stroke-width="4"/>
    <polygon points="24,38 40,38 32,53" fill="#ffbe0b" stroke="#c77d00" stroke-width="1.5"/>
  </svg>`,

  mittens: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#1f3326"/>
    <polygon points="9,28 13,7 27,20" fill="#f28c28"/>
    <polygon points="55,28 51,7 37,20" fill="#f28c28"/>
    <polygon points="13,24 16,12 24,20" fill="#ffcad4"/>
    <polygon points="51,24 48,12 40,20" fill="#ffcad4"/>
    <ellipse cx="32" cy="39" rx="23" ry="19" fill="#f28c28"/>
    <path d="M 28 20 L 30 28 M 32 19 L 32 28 M 36 20 L 34 28" stroke="#b8530b" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="22" cy="36" r="5" fill="#d9ed92"/>
    <circle cx="42" cy="36" r="5" fill="#d9ed92"/>
    <ellipse cx="22" cy="36" rx="1.6" ry="4" fill="#111"/>
    <ellipse cx="42" cy="36" rx="1.6" ry="4" fill="#111"/>
    <line x1="16" y1="30" x2="28" y2="33" stroke="#7a3204" stroke-width="2.8" stroke-linecap="round"/>
    <line x1="48" y1="30" x2="36" y2="33" stroke="#7a3204" stroke-width="2.8" stroke-linecap="round"/>
    <polygon points="29,43 35,43 32,46" fill="#ff758f"/>
    <path d="M 26 50 Q 32 47 38 50" fill="none" stroke="#5c2404" stroke-width="2.2" stroke-linecap="round"/>
    <rect x="16" y="55" width="32" height="5" rx="2" fill="#38b000"/>
    <circle cx="32" cy="59" r="4" fill="#ffd700"/>
  </svg>`
};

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
    this.startBestLine = document.getElementById('start-best-line');
    this.totalScoreEl = document.getElementById('total-score');
    this.bestScoreEl = document.getElementById('best-score');
    this.acornCountEl = document.getElementById('acorn-count');
    this.acornTotalEl = document.getElementById('acorn-total');

    this.muteBtn = document.getElementById('mute-btn');
    this.muteIcon = document.getElementById('mute-icon');
    this.muteLabel = document.getElementById('mute-label');
    this.camBtn = document.getElementById('cam-btn');
    this.camLabel = document.getElementById('cam-label');
    this.lightBtn = document.getElementById('light-btn');
    this.lightLabel = document.getElementById('light-label');
    this.modeBtn = document.getElementById('mode-btn');
    this.modeLabel = document.getElementById('mode-label');

    this.timerPill = document.getElementById('timer-pill');
    this.timerValue = document.getElementById('timer-value');
    this.runModal = document.getElementById('run-complete-modal');
    this.runBadge = document.getElementById('run-badge');
    this.runFinalScore = document.getElementById('run-final-score');
    this.runHighScore = document.getElementById('run-high-score');

    this.dramaToast = document.getElementById('drama-toast');
    this.dramaPortrait = document.getElementById('drama-portrait');
    this.dramaSpeaker = document.getElementById('drama-speaker');
    this.dramaRole = document.getElementById('drama-role');
    this.dramaQuote = document.getElementById('drama-quote');
    this.heatPanel = document.getElementById('heat-panel');
    this.heatRival = document.getElementById('heat-rival');
    this.heatBarFill = document.getElementById('heat-bar-fill');

    this.checklistPanel = document.getElementById('checklist-panel');
    this.checklistToggle = document.getElementById('checklist-toggle');
    this.checklistItemsEl = document.getElementById('checklist-items');
    this.checklistProgressEl = document.getElementById('cl-progress');

    this.balanceWrap = document.getElementById('balance-wrap');
    this.balanceNeedle = document.getElementById('balance-needle');
    this.comboTicker = document.getElementById('combo-ticker');
    this.comboBaseEl = document.getElementById('combo-base');
    this.comboMultEl = document.getElementById('combo-mult');
    this.comboDramaTag = document.getElementById('combo-drama-tag');
    this.comboTotalEl = document.getElementById('combo-total');
    this.comboChainEl = document.getElementById('combo-chain');
    this.linkBarWrap = document.getElementById('link-bar-wrap');
    this.linkBar = document.getElementById('link-bar');
    this.comboFlash = document.getElementById('combo-flash');
    this.dramaBanner = document.getElementById('drama-banner');
    this.dramaTag = document.getElementById('drama-tag');
    this.dramaTitle = document.getElementById('drama-title');
    this.dramaSub = document.getElementById('drama-sub');

    this._mountSpecialMeter();
    this._mountNutsTracker();

    this.displaySpeed = 0;
    this.displayTotalScore = 0;
    this.displaySpecial = 0;
    this.chatterTimer = 0;
    this.flashTimer = 0;
    this.dramaTimer = 0;
    this.toastTimer = 0;
    this.pulseTimer = 0;

    this.chatterPhrases = ['CHKK-CHKK!!', 'SKREEE!!', 'MY ACORNS!!', 'KRR-KRR-KRR!!', 'CHAOS MODE!!'];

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

  _mountSpecialMeter() {
    const speedPanel = document.querySelector('.speed-panel');
    if (!speedPanel || !speedPanel.parentElement) return;

    const wrap = document.createElement('div');
    wrap.className = 'right-telemetry';
    speedPanel.parentElement.insertBefore(wrap, speedPanel);

    const specialPanel = document.createElement('div');
    specialPanel.id = 'special-panel';
    specialPanel.innerHTML = `
      <div class="special-header">
        <span id="special-title">GOING NUTS</span>
        <span id="special-pct">0%</span>
      </div>
      <div class="special-bar-bg">
        <div id="special-bar-fill"></div>
      </div>
      <div id="special-hints">
        <span class="kbd">1</span> 900 Vortex &nbsp; <span class="kbd">2</span> T-Pose
      </div>
    `;

    wrap.appendChild(specialPanel);
    wrap.appendChild(speedPanel);

    this.specialPanel = specialPanel;
    this.specialTitle = document.getElementById('special-title');
    this.specialPct = document.getElementById('special-pct');
    this.specialBarFill = document.getElementById('special-bar-fill');
  }

  _mountNutsTracker() {
    const statsRow = document.querySelector('.stats-row');
    if (!statsRow || !statsRow.parentElement) return;

    const tracker = document.createElement('div');
    tracker.id = 'nuts-tracker';
    tracker.innerHTML = `
      <span class="nuts-label">HUNT</span>
      <div class="nuts-tiles">
        <span class="nuts-tile" data-letter="N">N</span>
        <span class="nuts-tile" data-letter="U">U</span>
        <span class="nuts-tile" data-letter="T">T</span>
        <span class="nuts-tile" data-letter="S">S</span>
      </div>
      <span id="nuts-reward">+10K</span>
    `;

    statsRow.insertAdjacentElement('afterend', tracker);
    this.nutsTracker = tracker;
    this.nutsTiles = {};
    tracker.querySelectorAll('.nuts-tile').forEach((el) => {
      this.nutsTiles[el.dataset.letter] = el;
    });
  }

  setNutsLetters(letterState) {
    if (!this.nutsTiles) return;
    let allDone = true;
    for (const ch of ['N', 'U', 'T', 'S']) {
      const got = Boolean(letterState[ch]);
      if (!got) allDone = false;
      if (this.nutsTiles[ch]) {
        this.nutsTiles[ch].classList.toggle('collected', got);
      }
    }
    if (this.nutsTracker) {
      this.nutsTracker.classList.toggle('complete', allDone);
    }
  }

  setPointerLocked(locked) {
    this.startOverlay.classList.toggle('hidden', locked || this.runModal.classList.contains('visible'));
    this.reticle.classList.toggle('visible', locked);
  }

  setMuted(muted) {
    this.muteBtn.classList.toggle('muted', muted);
    this.muteIcon.textContent = muted ? '🔇' : '🔊';
    this.muteLabel.textContent = muted ? 'OFF' : 'ON';
  }

  setCameraMode(isFirstPerson) {
    this.camBtn.classList.toggle('active', isFirstPerson);
    this.camLabel.textContent = isFirstPerson ? '🐿️ SQUIRREL CAM' : '🎥 3RD CAM';
  }

  setLightingLabel(label) {
    this.lightLabel.textContent = label;
  }

  setGameMode(isScoreAttack) {
    this.modeBtn.classList.toggle('active', isScoreAttack);
    this.modeLabel.textContent = isScoreAttack ? '⏱ SCORE ATTACK' : 'FREE-ROAM';
    this.timerPill.classList.toggle('visible', isScoreAttack);
  }

  updateTimer(secondsLeft) {
    const s = Math.max(0, Math.ceil(secondsLeft));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    this.timerValue.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    this.timerPill.classList.toggle('urgent', s <= 15);
  }

  setHighScore(best) {
    const formatted = Math.round(best).toLocaleString();
    this.bestScoreEl.textContent = formatted;
    this.startBestLine.textContent = `ALL-TIME HIGH SCORE: ${formatted}`;
  }

  showRunComplete(finalScore, highScore, isNewRecord) {
    this.runBadge.textContent = isNewRecord ? '🏆 NEW HIGH SCORE!' : "TIME'S UP!";
    this.runFinalScore.textContent = Math.round(finalScore).toLocaleString();
    this.runHighScore.textContent = Math.round(highScore).toLocaleString();
    this.runModal.classList.add('visible');
    this.startOverlay.classList.add('hidden');
  }

  hideRunComplete() {
    this.runModal.classList.remove('visible');
  }

  toggleChecklist() {
    this.checklistPanel.classList.toggle('collapsed');
  }

  setAcornCount(collected, total) {
    this.acornCountEl.textContent = String(collected);
    this.acornTotalEl.textContent = `/ ${total}`;
  }

  showDramaToast(rivalId, name, role, quote, accentColor = '#ffba42') {
    this.dramaPortrait.innerHTML = PORTRAITS[rivalId] || PORTRAITS.barnaby;
    this.dramaSpeaker.textContent = name;
    this.dramaRole.textContent = role;
    this.dramaRole.style.background = accentColor;
    this.dramaToast.style.borderColor = accentColor;
    this.dramaQuote.textContent = quote;
    this.dramaToast.classList.add('active');
    this.toastTimer = 3.8;
  }

  renderChecklist(goals) {
    let doneCount = 0;
    const html = goals.map((g) => {
      if (g.done) doneCount += 1;
      return `<li class="cl-item ${g.done ? 'done' : ''}">
        <span class="cl-box">${g.done ? '✓' : ''}</span>
        <span class="cl-text-wrap">
          <span class="cl-name">${g.title}</span>
          <span class="cl-sub">${g.done ? 'COMPLETE!' : g.progressText}</span>
        </span>
      </li>`;
    }).join('');
    this.checklistItemsEl.innerHTML = html;
    this.checklistProgressEl.textContent = `${doneCount}/${goals.length}`;
  }

  updateDramaHeat(heatInfo) {
    if (!heatInfo || heatInfo.maxHeat <= 0.02) {
      this.heatPanel.classList.remove('visible', 'chase');
      return;
    }
    this.heatPanel.classList.add('visible');
    this.heatPanel.classList.toggle('chase', heatInfo.chaseActive);
    this.heatRival.textContent = heatInfo.chaseActive
      ? `${heatInfo.rivalName} IS CHASING YOU!`
      : `${heatInfo.rivalName} PETTINESS`;
    this.heatBarFill.style.width = `${Math.min(100, heatInfo.maxHeat * 100).toFixed(1)}%`;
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
    this.dramaBanner.classList.remove('goal');
    this.dramaTag.textContent = 'DRAMA BAIL CONVERSION';
    this.dramaTitle.textContent = 'INSURANCE FRAUD!';
    this.dramaSub.textContent = `+${bonus.toLocaleString()} PTS — "${quip}"`;
    this.dramaBanner.classList.add('active');
    this.dramaTimer = 2.4;
  }

  showGoalComplete(title, bonus) {
    this.dramaBanner.classList.add('goal');
    this.dramaTag.textContent = 'CHAOS GOAL COMPLETE!';
    this.dramaTitle.textContent = title.toUpperCase();
    this.dramaSub.textContent = `+${bonus.toLocaleString()} BONUS PTS`;
    this.dramaBanner.classList.add('active');
    this.dramaTimer = 2.6;
  }

  update(dt, state, speedMph, wallRunRatio, balanceInfo, trickState, heatInfo) {
    this._updateSpeedAndScore(dt, speedMph, trickState.totalScore);
    this._updateSpecialMeter(dt, trickState);
    this._updateStateBadge(state, wallRunRatio);
    this._updateBalanceGauge(balanceInfo);
    this._updateComboTicker(trickState);
    this.updateDramaHeat(heatInfo);
    this._tickPopTimers(dt);
  }

  _updateSpeedAndScore(dt, speedMph, totalScore) {
    this.displaySpeed += (speedMph - this.displaySpeed) * Math.min(1, dt * 14);
    this.speedValue.textContent = String(Math.round(this.displaySpeed));
    this.speedBarFill.style.width = `${Math.min(100, (this.displaySpeed / 48) * 100).toFixed(1)}%`;

    this.displayTotalScore += (totalScore - this.displayTotalScore) * Math.min(1, dt * 10);
    this.totalScoreEl.textContent = Math.round(this.displayTotalScore).toLocaleString();
  }

  _updateSpecialMeter(dt, trickState) {
    if (!this.specialPanel) return;
    const target = trickState.specialMeter || 0;
    this.displaySpecial += (target - this.displaySpecial) * Math.min(1, dt * 12);

    const active = Boolean(trickState.specialActive);
    this.specialPanel.classList.toggle('ready', active);
    this.specialBarFill.style.width = `${THREE.MathUtils.clamp(this.displaySpecial, 0, 100).toFixed(1)}%`;

    if (active) {
      this.specialTitle.textContent = '⚡ SPECIAL READY!';
      this.specialPct.textContent = `${Math.ceil(trickState.specialTimeLeft)}s`;
    } else {
      this.specialTitle.textContent = 'GOING NUTS';
      this.specialPct.textContent = `${Math.round(this.displaySpecial)}%`;
    }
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
    const dramaMult = trickState.dramaMultiplier || 1;
    const pending = baseInt * trickState.multiplier * dramaMult;
    this.comboBaseEl.textContent = baseInt.toLocaleString();
    this.comboMultEl.textContent = String(trickState.multiplier);
    this.comboDramaTag.classList.toggle('active', dramaMult > 1);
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
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.dramaToast.classList.remove('active');
    }
  }
}
