const STORAGE_KEY = 'tailspin_wardrobe_v1';
const DEFAULT_TOTAL_GOALS = 6;

const DEFAULT_COSMETIC_CATALOG = [
  { id: 'default',    icon: '🐿️', name: 'Park Menace',        reqAcorns: 0,  desc: 'Classic chaotic ginger fur' },
  { id: 'bandana',    icon: '🧣', name: 'Tiny Red Bandana',   reqAcorns: 5,  desc: 'Trailing rebel knot behind head' },
  { id: 'goggles',    icon: '🥽', name: 'Aviator Goggles',    reqAcorns: 10, desc: 'Glossy cyan canopy lenses' },
  { id: 'tophat',     icon: '🎩', name: "Barnaby's Top Hat",  reqAcorns: 15, desc: 'Golden monocle & dapper hat' },
  { id: 'santaHat',   icon: '🎅', name: "Santa's Pom Hat",    reqAcorns: 20, desc: 'Festive red velvet hat & fluffy pom' },
  { id: 'royal',      icon: '👑', name: "Duchess's Regalia",  reqAcorns: 25, desc: 'Royal tiara + fluttering cape' },
  { id: 'cyberVisor', icon: '🕶️', name: 'Borderlands Visor',  reqAcorns: 35, desc: 'Neon cyan cyber-shades & holo-crest' }
];

const DEFAULT_MUTATOR_CATALOG = [
  { id: 'moonCanopy',     icon: '🌙', name: 'MOON CANOPY',          reqGoals: 1, desc: '45% gravity for absurd hang-time' },
  { id: 'megaTail',       icon: '🌀', name: 'MEGA-FLUFF TAIL',      reqGoals: 2, desc: '2.5× giant 6-segment tail' },
  { id: 'ragdollCannon',  icon: '💥', name: 'TURBO RAGDOLL CANNON', reqGoals: 3, desc: 'Press R to launch like a bouncy cannonball' },
  { id: 'giantKaiju',     icon: '🦖', name: 'GIANT KAIJU SQUIRREL', reqGoals: 4, desc: '2.2× giant rig & 2× prop blast radius' },
  { id: 'turboJet',       icon: '🚀', name: 'HYPER TURBO BOOST',    reqGoals: 5, desc: '1.35× top speed & infinite midair Air Dashes' },
  { id: 'bouncySquirrel', icon: '🏀', name: 'SUPER BOUNCE PAWS',    reqGoals: 6, desc: '1.35× jump power & springy parkour hops' }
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
    this._signatureHatId = 'default';
    this._loadedRawEquipped = null;
    this.state = this._loadState();
    this.openState = false;
    this._hasUnreadUnlock = false;

    // Pooled DOM card nodes (zero innerHTML churn on updates)
    this._cosmeticCards = new Map();
    this._mutatorCards = new Map();
    this._cleanupFns = [];
    this._extraFooterBtns = [];
    this._allMutsBtn = null;

    if (this.modal) {
      this.modal.setAttribute('aria-hidden', 'true');
    }

    this._mountFooterHelpers();
    this._bindUI();
    this.render();
    this._syncPillBadge();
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

  _isCosmeticUnlocked(item, st = this.state) {
    return (
      st.sandboxUnlockAll ||
      st.bestAcorns >= item.reqAcorns ||
      (this._signatureHatId !== 'default' && item.id === this._signatureHatId)
    );
  }

  _isMutatorUnlocked(mut, st = this.state) {
    return st.sandboxUnlockAll || st.bestGoals >= mut.reqGoals;
  }

  _enforceLockConstraints(st = this.state) {
    let changed = false;

    const equippedItem = this.cosmetics.find((c) => c.id === st.equipped);
    if (!equippedItem || !this._isCosmeticUnlocked(equippedItem, st)) {
      st.equipped = 'default';
      changed = true;
    }

    for (let i = 0; i < this.mutatorCatalog.length; i++) {
      const mut = this.mutatorCatalog[i];
      if (st.mutators[mut.id] && !this._isMutatorUnlocked(mut, st)) {
        st.mutators[mut.id] = false;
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
      this._loadedRawEquipped = validEquipped;

      const loaded = {
        bestAcorns,
        bestGoals,
        sandboxUnlockAll,
        equipped: validEquipped,
        mutators: loadedMutators
      };
      this._enforceLockConstraints(loaded);
      return loaded;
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
    randBtn.textContent = '🎲 RANDOMIZE [R]';
    randBtn.title = 'Equip a random unlocked hat & mutator loadout';
    this._on(randBtn, 'click', (e) => {
      e.stopPropagation();
      this.randomizeLoadout();
    });

    const allMutsBtn = document.createElement('button');
    allMutsBtn.type = 'button';
    allMutsBtn.id = 'wardrobe-all-muts-btn';
    allMutsBtn.className = 'sandbox-btn';
    allMutsBtn.textContent = '⚡ ALL MUTATORS';
    allMutsBtn.title = 'Toggle every unlocked mutator on or off';
    this._on(allMutsBtn, 'click', (e) => {
      e.stopPropagation();
      this.toggleAllUnlockedMutators();
    });
    this._allMutsBtn = allMutsBtn;

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.id = 'wardrobe-reset-btn';
    resetBtn.className = 'sandbox-btn';
    resetBtn.textContent = '↺ RESET';
    resetBtn.title = 'Revert to Park Menace with all mutators off';
    this._on(resetBtn, 'click', (e) => {
      e.stopPropagation();
      this.resetLoadout();
    });

    this.footerEl.insertBefore(randBtn, this.closeBtn || null);
    this.footerEl.insertBefore(allMutsBtn, this.closeBtn || null);
    this.footerEl.insertBefore(resetBtn, this.closeBtn || null);
    this._extraFooterBtns.push(randBtn, allMutsBtn, resetBtn);
  }

  _bindUI() {
    this._on(this.closeBtn, 'click', (e) => {
      e.stopPropagation();
      this.close(true);
    });

    this._on(this.sandboxBtn, 'click', (e) => {
      e.stopPropagation();
      this.setSandboxUnlockAll(!this.state.sandboxUnlockAll, true);
    });

    // Clicking dark backdrop outside card closes modal cleanly
    this._on(this.modal, 'click', (e) => {
      if (e.target === this.modal) this.close(true);
    });

    // Handy keyboard shortcut while Wardrobe modal is open (R = Randomize)
    this._on(window, 'keydown', (e) => {
      if (!this.openState || e.repeat) return;
      const t = e.target;
      const tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      if (e.code === 'KeyR') {
        e.preventDefault();
        this.randomizeLoadout();
      }
    });
  }

  _emitChange() {
    if (this.onChange) {
      this.onChange(this.state.equipped, { ...this.state.mutators });
    }
  }

  _getActiveMutatorCount() {
    let count = 0;
    for (let i = 0; i < this.mutatorCatalog.length; i++) {
      if (this.state.mutators[this.mutatorCatalog[i].id]) count += 1;
    }
    return count;
  }

  _areAllUnlockedMutatorsActive() {
    let unlockedCount = 0;
    for (let i = 0; i < this.mutatorCatalog.length; i++) {
      const m = this.mutatorCatalog[i];
      if (this._isMutatorUnlocked(m)) {
        unlockedCount += 1;
        if (!this.state.mutators[m.id]) return false;
      }
    }
    return unlockedCount > 0;
  }

  _syncPillBadge() {
    if (!this.wardrobePill || !this.wardrobePillLabel) return;
    const activeMuts = this._getActiveMutatorCount();
    this.wardrobePill.classList.toggle('active', this._hasUnreadUnlock || activeMuts > 0);
    if (this._hasUnreadUnlock) {
      this.wardrobePillLabel.textContent = '🎩 WARDROBE ★';
    } else if (activeMuts > 0) {
      this.wardrobePillLabel.textContent = `🎩 WARDROBE (${activeMuts})`;
    } else {
      this.wardrobePillLabel.textContent = '🎩 WARDROBE';
    }
  }

  /* =========================================================================
   * EXTENSIBILITY & LOADOUT API
   * ========================================================================= */
  setSandboxUnlockAll(flag, persist = true) {
    this.state.sandboxUnlockAll = Boolean(flag);
    if (!this.state.sandboxUnlockAll) {
      this._enforceLockConstraints();
    }
    if (persist) this._saveState();
    this.render();
    this._syncPillBadge();
    this._emitChange();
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

  unregisterCosmetic(id) {
    if (id === 'default') return false;
    const idx = this.cosmetics.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    this.cosmetics.splice(idx, 1);

    const cardEntry = this._cosmeticCards.get(id);
    if (cardEntry) {
      if (cardEntry.card.parentNode) cardEntry.card.parentNode.removeChild(cardEntry.card);
      this._cosmeticCards.delete(id);
    }

    if (this.state.equipped === id) {
      this.state.equipped = 'default';
      this._saveState();
      this._emitChange();
    }
    this.render();
    return true;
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

  unregisterMutator(id) {
    const idx = this.mutatorCatalog.findIndex((m) => m.id === id);
    if (idx === -1) return false;
    this.mutatorCatalog.splice(idx, 1);

    const cardEntry = this._mutatorCards.get(id);
    if (cardEntry) {
      if (cardEntry.card.parentNode) cardEntry.card.parentNode.removeChild(cardEntry.card);
      this._mutatorCards.delete(id);
    }

    const wasActive = Boolean(this.state.mutators[id]);
    delete this.state.mutators[id];
    if (wasActive) {
      this._saveState();
      this._syncPillBadge();
      this._emitChange();
    }
    this.render();
    return true;
  }

  equipCosmetic(id) {
    const item = this.cosmetics.find((c) => c.id === id);
    if (!item || !this._isCosmeticUnlocked(item)) return false;
    this.state.equipped = item.id;
    this._saveState();
    this.render();
    this._emitChange();
    return true;
  }

  /**
   * Grant temporary unlock credit for the active squirrel's signature hat
   * while that character is selected, keeping Wardrobe UI & mutators in sync.
   */
  setSignatureHat(hatId = 'default', { equip = false, restoreSaved = false, emit = false } = {}) {
    const validSig = this.cosmetics.some((c) => c.id === hatId) ? hatId : 'default';
    this._signatureHatId = validSig;

    if (restoreSaved) {
      if (this._loadedRawEquipped !== null) {
        const savedItem = this.cosmetics.find((c) => c.id === this._loadedRawEquipped);
        if (savedItem && this._isCosmeticUnlocked(savedItem)) {
          this.state.equipped = savedItem.id;
        } else {
          this.state.equipped = validSig;
        }
      } else {
        this.state.equipped = validSig;
      }
    } else if (equip) {
      this.state.equipped = validSig;
    }

    this._enforceLockConstraints();
    this._saveState();
    this.render();
    if (emit) this._emitChange();
    return this.state.equipped;
  }

  setMutator(id, enabled) {
    const mut = this.mutatorCatalog.find((m) => m.id === id);
    if (!mut || (enabled && !this._isMutatorUnlocked(mut))) return false;
    this.state.mutators[mut.id] = Boolean(enabled);
    this._saveState();
    this.render();
    this._syncPillBadge();
    this._emitChange();
    return true;
  }

  enableAllUnlockedMutators() {
    let anyChanged = false;
    for (let i = 0; i < this.mutatorCatalog.length; i++) {
      const m = this.mutatorCatalog[i];
      if (this._isMutatorUnlocked(m) && !this.state.mutators[m.id]) {
        this.state.mutators[m.id] = true;
        anyChanged = true;
      }
    }
    if (anyChanged) {
      this._saveState();
      this.render();
      this._syncPillBadge();
      this._emitChange();
    }
  }

  toggleAllUnlockedMutators() {
    const turnOff = this._areAllUnlockedMutatorsActive();
    let anyChanged = false;
    for (let i = 0; i < this.mutatorCatalog.length; i++) {
      const m = this.mutatorCatalog[i];
      if (!this._isMutatorUnlocked(m)) continue;
      const next = !turnOff;
      if (Boolean(this.state.mutators[m.id]) !== next) {
        this.state.mutators[m.id] = next;
        anyChanged = true;
      }
    }
    if (anyChanged) {
      this._saveState();
      this.render();
      this._syncPillBadge();
      this._emitChange();
    }
  }

  exportLoadout() {
    return {
      equipped: this.state.equipped,
      mutators: { ...this.state.mutators }
    };
  }

  importLoadout(loadout) {
    if (!loadout || typeof loadout !== 'object') return false;
    if (typeof loadout.equipped === 'string') {
      this.state.equipped = loadout.equipped;
    }
    if (loadout.mutators && typeof loadout.mutators === 'object') {
      for (let i = 0; i < this.mutatorCatalog.length; i++) {
        const id = this.mutatorCatalog[i].id;
        if (id in loadout.mutators) {
          this.state.mutators[id] = Boolean(loadout.mutators[id]);
        }
      }
    }
    this._enforceLockConstraints();
    this._saveState();
    this.render();
    this._syncPillBadge();
    this._emitChange();
    return true;
  }

  resetProgress() {
    this.state.bestAcorns = 0;
    this.state.bestGoals = 0;
    this.state.sandboxUnlockAll = false;
    this._enforceLockConstraints();
    this._hasUnreadUnlock = false;
    this._saveState();
    this.render();
    this._syncPillBadge();
    this._emitChange();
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

    if (!anyActive && unlockedMuts.length > 0) {
      const chosen = unlockedMuts[Math.floor(Math.random() * unlockedMuts.length)];
      this.state.mutators[chosen.id] = true;
    }

    this._saveState();
    this.render();
    this._syncPillBadge();
    this._emitChange();
  }

  resetLoadout() {
    this.state.equipped = 'default';
    for (let i = 0; i < this.mutatorCatalog.length; i++) {
      this.state.mutators[this.mutatorCatalog[i].id] = false;
    }
    this._saveState();
    this.render();
    this._syncPillBadge();
    this._emitChange();
  }

  isOpen() {
    return this.openState;
  }

  open() {
    this.openState = true;
    this._hasUnreadUnlock = false;
    this._syncPillBadge();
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
    if (document.activeElement && this.modal && this.modal.contains(document.activeElement)) {
      document.activeElement.blur();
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
      this._syncPillBadge();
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

    card.append(iconEl, nameEl, descEl, tagEl);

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
      this._syncPillBadge();
      this._emitChange();
    };
    this._on(card, 'click', onClick);

    return {
      card,
      iconEl,
      nameEl,
      descEl,
      tagEl,
      lastIcon: '',
      lastName: '',
      lastDesc: '',
      lastTag: '',
      lastUnlocked: null,
      lastActive: null
    };
  }

  _syncCardEntry(entry, item, unlocked, active, tagText) {
    if (entry.lastIcon !== item.icon) {
      entry.lastIcon = item.icon;
      entry.iconEl.textContent = item.icon;
    }
    if (entry.lastName !== item.name) {
      entry.lastName = item.name;
      entry.nameEl.textContent = item.name;
    }
    if (entry.lastDesc !== item.desc) {
      entry.lastDesc = item.desc;
      entry.descEl.textContent = item.desc;
    }
    if (entry.lastTag !== tagText) {
      entry.lastTag = tagText;
      entry.tagEl.textContent = tagText;
    }
    if (entry.lastUnlocked !== unlocked) {
      entry.lastUnlocked = unlocked;
      entry.card.disabled = !unlocked;
      entry.card.classList.toggle('locked', !unlocked);
    }
    if (entry.lastActive !== active) {
      entry.lastActive = active;
      entry.card.classList.toggle('active', active);
      entry.card.setAttribute('aria-pressed', String(active));
    }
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

        const tag = equipped
          ? 'EQUIPPED'
          : (unlocked ? 'CLICK TO WEAR' : `🔒 ${item.reqAcorns} ACORNS`);
        this._syncCardEntry(entry, item, unlocked, equipped, tag);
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

        const tag = enabled
          ? 'ACTIVE ●'
          : (unlocked ? 'OFF ○' : `🔒 ${mut.reqGoals} GOAL${mut.reqGoals > 1 ? 'S' : ''}`);
        this._syncCardEntry(entry, mut, unlocked, enabled, tag);
      }
    }

    if (this._allMutsBtn) {
      const allActive = this._areAllUnlockedMutatorsActive();
      this._allMutsBtn.classList.toggle('active', allActive);
      this._allMutsBtn.textContent = allActive ? '⚡ MUTATORS: ALL ON' : '⚡ ALL MUTATORS';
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
    this._allMutsBtn = null;

    if (this.hatsGrid) this.hatsGrid.textContent = '';
    if (this.mutatorsGrid) this.mutatorsGrid.textContent = '';

    this._cosmeticCards.clear();
    this._mutatorCards.clear();
    this._hasUnreadUnlock = false;
    this._syncPillBadge();
  }
}
