const STORAGE_KEY = 'tailspin_wardrobe_v1';
const DEFAULT_TOTAL_GOALS = 6;

const DEFAULT_COSMETIC_CATALOG = [
  { id: 'default', icon: '🐿️', name: 'Park Menace',       reqAcorns: 0,  desc: 'Classic chaotic ginger fur' },
  { id: 'bandana', icon: '🧣', name: 'Tiny Red Bandana',  reqAcorns: 5,  desc: 'Trailing rebel knot behind head' },
  { id: 'goggles', icon: '🥽', name: 'Aviator Goggles',   reqAcorns: 10, desc: 'Glossy cyan canopy lenses' },
  { id: 'tophat',  icon: '🎩', name: "Barnaby's Top Hat", reqAcorns: 15, desc: 'Golden monocle & dapper hat' },
  { id: 'royal',   icon: '👑', name: "Duchess's Regalia", reqAcorns: 25, desc: 'Royal tiara + fluttering cape' }
];

const DEFAULT_MUTATOR_CATALOG = [
  { id: 'moonCanopy',    icon: '🌙', name: 'MOON CANOPY',          reqGoals: 1, desc: '45% gravity for absurd hang-time' },
  { id: 'megaTail',      icon: '🌀', name: 'MEGA-FLUFF TAIL',      reqGoals: 2, desc: '2.5× giant 6-segment tail' },
  { id: 'ragdollCannon', icon: '💥', name: 'TURBO RAGDOLL CANNON', reqGoals: 3, desc: 'Press R to launch like a bouncy cannonball' },
  { id: 'giantKaiju',    icon: '🦖', name: 'GIANT KAIJU SQUIRREL', reqGoals: 4, desc: '2.2× giant rig & 2× prop blast radius' }
];

export class WardrobeSystem {
  constructor(onChange, onCloseRequest) {
    this.onChange = onChange;
    this.onCloseRequest = onCloseRequest;

    this.modal = document.getElementById('wardrobe-modal');
    this.hatsGrid = document.getElementById('wardrobe-hats-grid');
    this.mutatorsGrid = document.getElementById('wardrobe-mutators-grid');
    this.statsEl = document.getElementById('wardrobe-stats');
    this.sandboxBtn = document.getElementById('sandbox-unlock-btn');
    this.closeBtn = document.getElementById('wardrobe-close');
    this.footerEl = this.modal ? this.modal.querySelector('.wardrobe-footer') : null;
    this.wardrobePill = document.getElementById('wardrobe-btn');
    this.wardrobePillLabel = this.wardrobePill ? this.wardrobePill.querySelector('span') : null;

    // Extensible catalogs
    this.cosmetics = DEFAULT_COSMETIC_CATALOG.map((item) => ({ ...item }));
    this.mutatorCatalog = DEFAULT_MUTATOR_CATALOG.map((item) => ({ ...item }));

    this.totalGoals = this._detectTotalGoals();
    this.state = this._loadState();
    this.openState = false;
    this._hasUnreadUnlock = false;

    // Pooled DOM card nodes (zero innerHTML churn on updates)
    this._cosmeticCards = new Map();
    this._mutatorCards = new Map();
    this._cleanupFns = [];
    this._extraFooterBtns = [];

    this._mountFooterHelpers();
    this._bindUI();
    this.render();
  }

  _on(target, type, handler) {
    if (!target) return;
    target.addEventListener(type, handler);
    this._cleanupFns.push(() => target.removeEventListener(type, handler));
  }

  _detectTotalGoals() {
    const progressEl = document.getElementById('cl-progress');
    if (progressEl && progressEl.textContent) {
      const match = progressEl.textContent.match(/\/\s*(\d+)/);
      if (match) {
        const parsed = Number(match[1]);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
      }
    }
    return DEFAULT_TOTAL_GOALS;
  }

  _createDefaultMutatorMap() {
    const map = {};
    for (let i = 0; i < this.mutatorCatalog.length; i++) {
      map[this.mutatorCatalog[i].id] = false;
    }
    return map;
  }

  _isCosmeticUnlocked(item) {
    return this.state.sandboxUnlockAll || this.state.bestAcorns >= item.reqAcorns;
  }

  _isMutatorUnlocked(mut) {
    return this.state.sandboxUnlockAll || this.state.bestGoals >= mut.reqGoals;
  }

  _enforceLockConstraints() {
    let changed = false;

    const equippedItem = this.cosmetics.find((c) => c.id === this.state.equipped);
    if (!equippedItem || !this._isCosmeticUnlocked(equippedItem)) {
      this.state.equipped = 'default';
      changed = true;
    }

    for (let i = 0; i < this.mutatorCatalog.length; i++) {
      const mut = this.mutatorCatalog[i];
      if (this.state.mutators[mut.id] && !this._isMutatorUnlocked(mut)) {
        this.state.mutators[mut.id] = false;
        changed = true;
      }
    }

    return changed;
  }

  _loadState() {
    const fallbackMutators = this._createDefaultMutatorMap();
    const fallback = {
      bestAcorns: 0,
      bestGoals: 0,
      sandboxUnlockAll: false,
      equipped: 'default',
      mutators: fallbackMutators
    };

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;

      const bestAcorns = Math.max(0, Math.floor(Number(parsed.bestAcorns) || 0));
      const bestGoals = Math.max(0, Math.floor(Number(parsed.bestGoals) || 0));
      const sandboxUnlockAll = Boolean(parsed.sandboxUnlockAll);

      const loadedMutators = { ...fallbackMutators };
      if (parsed.mutators && typeof parsed.mutators === 'object') {
        for (let i = 0; i < this.mutatorCatalog.length; i++) {
          const id = this.mutatorCatalog[i].id;
          loadedMutators[id] = Boolean(parsed.mutators[id]);
        }
      }

      const validEquipped = this.cosmetics.some((c) => c.id === parsed.equipped)
        ? parsed.equipped
        : 'default';

      const hydrated = {
        bestAcorns,
        bestGoals,
        sandboxUnlockAll,
        equipped: validEquipped,
        mutators: loadedMutators
      };

      // Ensure saved loadout obeys unlock constraints if sandbox mode is off
      this.state = hydrated;
      this._enforceLockConstraints();
      return this.state;
    } catch {
      return fallback;
    }
  }

  _saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  _mountFooterHelpers() {
    if (!this.footerEl) return;

    this.footerEl.style.gap = '10px';
    this.footerEl.style.flexWrap = 'wrap';
    this.footerEl.style.alignItems = 'center';

    const randBtn = document.createElement('button');
    randBtn.type = 'button';
    randBtn.id = 'wardrobe-randomize-btn';
    randBtn.className = 'sandbox-btn';
    randBtn.textContent = '🎲 RANDOMIZE';
    randBtn.title = 'Equip a random unlocked hat & mutator loadout';
    this._on(randBtn, 'click', (e) => {
      e.stopPropagation();
      this.randomizeLoadout();
    });

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.id = 'wardrobe-reset-btn';
    resetBtn.className = 'sandbox-btn';
    resetBtn.textContent = '↺ RESET LOADOUT';
    resetBtn.title = 'Revert to Park Menace with all mutators off';
    this._on(resetBtn, 'click', (e) => {
      e.stopPropagation();
      this.resetLoadout();
    });

    this.footerEl.insertBefore(randBtn, this.closeBtn || null);
    this.footerEl.insertBefore(resetBtn, this.closeBtn || null);
    this._extraFooterBtns.push(randBtn, resetBtn);
  }

  _bindUI() {
    this._on(this.closeBtn, 'click', (e) => {
      e.stopPropagation();
      this.close(true);
    });

    this._on(this.sandboxBtn, 'click', (e) => {
      e.stopPropagation();
      this.state.sandboxUnlockAll = !this.state.sandboxUnlockAll;
      if (!this.state.sandboxUnlockAll) {
        this._enforceLockConstraints();
      }
      this._saveState();
      this.render();
      this._emitChange();
    });

    // Clicking dark backdrop outside card closes modal cleanly
    this._on(this.modal, 'click', (e) => {
      if (e.target === this.modal) this.close(true);
    });
  }

  _emitChange() {
    if (this.onChange) {
      this.onChange(this.state.equipped, { ...this.state.mutators });
    }
  }

  _syncUnreadBadge() {
    if (!this.wardrobePill || !this.wardrobePillLabel) return;
    this.wardrobePill.classList.toggle('active', this._hasUnreadUnlock);
    this.wardrobePillLabel.textContent = this._hasUnreadUnlock ? '🎩 WARDROBE ★' : '🎩 WARDROBE';
  }

  registerCosmetic(item) {
    if (!item || !item.id) return;
    const entry = {
      id: String(item.id),
      icon: String(item.icon || '✨'),
      name: String(item.name || item.id),
      reqAcorns: Math.max(0, Math.floor(Number(item.reqAcorns) || 0)),
      desc: String(item.desc || '')
    };
    const idx = this.cosmetics.findIndex((c) => c.id === entry.id);
    if (idx !== -1) this.cosmetics[idx] = entry;
    else this.cosmetics.push(entry);
    this.render();
  }

  registerMutator(item) {
    if (!item || !item.id) return;
    const entry = {
      id: String(item.id),
      icon: String(item.icon || '⚡'),
      name: String(item.name || item.id),
      reqGoals: Math.max(0, Math.floor(Number(item.reqGoals) || 0)),
      desc: String(item.desc || '')
    };
    const idx = this.mutatorCatalog.findIndex((m) => m.id === entry.id);
    if (idx !== -1) this.mutatorCatalog[idx] = entry;
    else this.mutatorCatalog.push(entry);

    if (this.state.mutators[entry.id] === undefined) {
      this.state.mutators[entry.id] = false;
    }
    this.render();
  }

  getCatalog() {
    return {
      cosmetics: this.cosmetics.map((c) => ({ ...c })),
      mutators: this.mutatorCatalog.map((m) => ({ ...m }))
    };
  }

  getStats() {
    return {
      bestAcorns: this.state.bestAcorns,
      bestGoals: this.state.bestGoals,
      totalGoals: this.totalGoals,
      sandboxUnlockAll: this.state.sandboxUnlockAll
    };
  }

  randomizeLoadout() {
    const unlockedHats = this.cosmetics.filter((c) => this._isCosmeticUnlocked(c));
    if (unlockedHats.length > 0) {
      let pick = unlockedHats[Math.floor(Math.random() * unlockedHats.length)];
      if (unlockedHats.length > 1 && pick.id === this.state.equipped) {
        const altIdx = (unlockedHats.indexOf(pick) + 1) % unlockedHats.length;
        pick = unlockedHats[altIdx];
      }
      this.state.equipped = pick.id;
    }

    const unlockedMuts = this.mutatorCatalog.filter((m) => this._isMutatorUnlocked(m));
    let anyActive = false;
    for (let i = 0; i < this.mutatorCatalog.length; i++) {
      const m = this.mutatorCatalog[i];
      if (this._isMutatorUnlocked(m)) {
        const on = Math.random() < 0.45;
        this.state.mutators[m.id] = on;
        if (on) anyActive = true;
      } else {
        this.state.mutators[m.id] = false;
      }
    }

    // Ensure at least one fun mutator toggles on when any are unlocked
    if (!anyActive && unlockedMuts.length > 0) {
      const chosen = unlockedMuts[Math.floor(Math.random() * unlockedMuts.length)];
      this.state.mutators[chosen.id] = true;
    }

    this._saveState();
    this.render();
    this._emitChange();
  }

  resetLoadout() {
    this.state.equipped = 'default';
    for (let i = 0; i < this.mutatorCatalog.length; i++) {
      this.state.mutators[this.mutatorCatalog[i].id] = false;
    }
    this._saveState();
    this.render();
    this._emitChange();
  }

  isOpen() {
    return this.openState;
  }

  open() {
    this.openState = true;
    this._hasUnreadUnlock = false;
    this._syncUnreadBadge();
    this.totalGoals = Math.max(this.totalGoals, this._detectTotalGoals());
    this.render();
    if (this.modal) {
      this.modal.classList.add('visible');
      this.modal.setAttribute('aria-hidden', 'false');
    }
    if (document.pointerLockElement) document.exitPointerLock();
    if (this.closeBtn) this.closeBtn.focus({ preventScroll: true });
  }

  close(resumePlay = false) {
    this.openState = false;
    if (this.modal) {
      this.modal.classList.remove('visible');
      this.modal.setAttribute('aria-hidden', 'true');
    }
    if (resumePlay && this.onCloseRequest) this.onCloseRequest();
  }

  toggle() {
    if (this.openState) this.close(true);
    else this.open();
  }

  getEquipped() {
    return this.state.equipped;
  }

  getMutators() {
    return { ...this.state.mutators };
  }

  syncProgress(collectedAcorns, completedGoals, onUnlockToast = null, totalGoals = null) {
    const safeAcorns = Math.max(0, Math.floor(Number(collectedAcorns) || 0));
    const safeGoals = Math.max(0, Math.floor(Number(completedGoals) || 0));

    if (totalGoals !== null && Number.isFinite(Number(totalGoals)) && Number(totalGoals) > 0) {
      this.totalGoals = Math.floor(Number(totalGoals));
    } else {
      this.totalGoals = Math.max(this.totalGoals, this._detectTotalGoals(), safeGoals);
    }

    let changed = false;
    let newlyUnlocked = false;
    const prevAcorns = this.state.bestAcorns;
    const prevGoals = this.state.bestGoals;

    if (safeAcorns > this.state.bestAcorns) {
      this.state.bestAcorns = safeAcorns;
      changed = true;
      for (let i = 0; i < this.cosmetics.length; i++) {
        const c = this.cosmetics[i];
        if (c.reqAcorns > prevAcorns && c.reqAcorns <= this.state.bestAcorns) {
          newlyUnlocked = true;
          if (onUnlockToast) onUnlockToast(`UNLOCKED: ${c.name.toUpperCase()}!`);
        }
      }
    }

    if (safeGoals > this.state.bestGoals) {
      this.state.bestGoals = safeGoals;
      changed = true;
      for (let i = 0; i < this.mutatorCatalog.length; i++) {
        const m = this.mutatorCatalog[i];
        if (m.reqGoals > prevGoals && m.reqGoals <= this.state.bestGoals) {
          newlyUnlocked = true;
          if (onUnlockToast) onUnlockToast(`MUTATOR: ${m.name}!`);
        }
      }
    }

    if (newlyUnlocked && !this.openState) {
      this._hasUnreadUnlock = true;
      this._syncUnreadBadge();
    }

    if (changed) {
      this._saveState();
      if (this.openState) this.render();
    }
  }

  _buildCardDom(item, isMutator) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = isMutator ? 'wardrobe-card mutator' : 'wardrobe-card';

    const iconEl = document.createElement('span');
    iconEl.className = 'wc-icon';

    const nameEl = document.createElement('span');
    nameEl.className = 'wc-name';

    const descEl = document.createElement('span');
    descEl.className = 'wc-desc';

    const tagEl = document.createElement('span');
    tagEl.className = 'wc-tag';

    card.appendChild(iconEl);
    card.appendChild(nameEl);
    card.appendChild(descEl);
    card.appendChild(tagEl);

    const onClick = (e) => {
      e.stopPropagation();
      if (card.disabled) return;
      if (isMutator) {
        this.state.mutators[item.id] = !this.state.mutators[item.id];
      } else {
        this.state.equipped = item.id;
      }
      this._saveState();
      this.render();
      this._emitChange();
    };
    this._on(card, 'click', onClick);

    return { card, iconEl, nameEl, descEl, tagEl };
  }

  _getNextMilestoneLabel() {
    if (this.state.sandboxUnlockAll) return 'SANDBOX MODE';

    let nextAcorn = Infinity;
    for (let i = 0; i < this.cosmetics.length; i++) {
      const req = this.cosmetics[i].reqAcorns;
      if (req > this.state.bestAcorns && req < nextAcorn) nextAcorn = req;
    }

    let nextGoal = Infinity;
    for (let i = 0; i < this.mutatorCatalog.length; i++) {
      const req = this.mutatorCatalog[i].reqGoals;
      if (req > this.state.bestGoals && req < nextGoal) nextGoal = req;
    }

    const hints = [];
    if (nextAcorn < Infinity) hints.push(`NEXT HAT: 🌰 ${nextAcorn}`);
    if (nextGoal < Infinity) hints.push(`NEXT MUTATOR: 📋 ${nextGoal}`);
    return hints.length > 0 ? hints.join(' • ') : 'ALL ITEMS UNLOCKED!';
  }

  render() {
    const unlockAll = this.state.sandboxUnlockAll;

    if (this.sandboxBtn) {
      this.sandboxBtn.classList.toggle('active', unlockAll);
      this.sandboxBtn.setAttribute('aria-pressed', String(unlockAll));
      this.sandboxBtn.textContent = unlockAll
        ? '🔓 SANDBOX UNLOCK ALL: ON'
        : '🔒 SANDBOX UNLOCK ALL: OFF';
    }

    let unlockedCount = 0;
    const totalCount = this.cosmetics.length + this.mutatorCatalog.length;

    // Update Cosmetics Grid in-place
    if (this.hatsGrid) {
      for (let i = 0; i < this.cosmetics.length; i++) {
        const item = this.cosmetics[i];
        const unlocked = this._isCosmeticUnlocked(item);
        const equipped = this.state.equipped === item.id;
        if (unlocked) unlockedCount += 1;

        let entry = this._cosmeticCards.get(item.id);
        if (!entry) {
          entry = this._buildCardDom(item, false);
          this._cosmeticCards.set(item.id, entry);
          this.hatsGrid.appendChild(entry.card);
        }

        entry.iconEl.textContent = item.icon;
        entry.nameEl.textContent = item.name;
        entry.descEl.textContent = item.desc;
        entry.tagEl.textContent = equipped
          ? 'EQUIPPED'
          : (unlocked ? 'CLICK TO WEAR' : `🔒 ${item.reqAcorns} ACORNS`);

        entry.card.disabled = !unlocked;
        entry.card.classList.toggle('locked', !unlocked);
        entry.card.classList.toggle('active', equipped);
        entry.card.setAttribute('aria-pressed', String(equipped));
      }
    }

    // Update Mutators Grid in-place
    if (this.mutatorsGrid) {
      for (let i = 0; i < this.mutatorCatalog.length; i++) {
        const mut = this.mutatorCatalog[i];
        const unlocked = this._isMutatorUnlocked(mut);
        const enabled = Boolean(this.state.mutators[mut.id]);
        if (unlocked) unlockedCount += 1;

        let entry = this._mutatorCards.get(mut.id);
        if (!entry) {
          entry = this._buildCardDom(mut, true);
          this._mutatorCards.set(mut.id, entry);
          this.mutatorsGrid.appendChild(entry.card);
        }

        entry.iconEl.textContent = mut.icon;
        entry.nameEl.textContent = mut.name;
        entry.descEl.textContent = mut.desc;
        entry.tagEl.textContent = enabled
          ? 'ACTIVE ●'
          : (unlocked ? 'OFF ○' : `🔒 ${mut.reqGoals} GOAL${mut.reqGoals > 1 ? 'S' : ''}`);

        entry.card.disabled = !unlocked;
        entry.card.classList.toggle('locked', !unlocked);
        entry.card.classList.toggle('active', enabled);
        entry.card.setAttribute('aria-pressed', String(enabled));
      }
    }

    if (this.statsEl) {
      const milestone = this._getNextMilestoneLabel();
      this.statsEl.textContent =
        `BEST ACORNS: 🌰 ${this.state.bestAcorns}  •  GOALS: 📋 ${this.state.bestGoals}/${this.totalGoals}  •  UNLOCKED: ${unlockedCount}/${totalCount}  •  ${milestone}`;
    }
  }

  dispose() {
    for (let i = 0; i < this._cleanupFns.length; i++) {
      this._cleanupFns[i]();
    }
    this._cleanupFns.length = 0;

    for (let i = 0; i < this._extraFooterBtns.length; i++) {
      const btn = this._extraFooterBtns[i];
      if (btn.parentNode) btn.parentNode.removeChild(btn);
    }
    this._extraFooterBtns.length = 0;

    this._cosmeticCards.clear();
    this._mutatorCards.clear();
  }
}
