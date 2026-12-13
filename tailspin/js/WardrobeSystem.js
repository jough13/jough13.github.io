const STORAGE_KEY = 'tailspin_wardrobe_v1';

const COSMETIC_CATALOG = [
  { id: 'default', icon: '🐿️', name: 'Park Menace',        reqAcorns: 0,  desc: 'Classic chaotic ginger fur' },
  { id: 'bandana', icon: '🧣', name: 'Tiny Red Bandana',   reqAcorns: 5,  desc: 'Trailing rebel knot behind head' },
  { id: 'goggles', icon: '🥽', name: 'Aviator Goggles',    reqAcorns: 10, desc: 'Glossy cyan canopy lenses' },
  { id: 'tophat',  icon: '🎩', name: "Barnaby's Top Hat",  reqAcorns: 15, desc: 'Golden monocle & dapper hat' },
  { id: 'royal',   icon: '👑', name: "Duchess's Regalia",  reqAcorns: 25, desc: 'Royal tiara + fluttering cape' }
];

const MUTATOR_CATALOG = [
  { id: 'moonCanopy',    icon: '🌙', name: 'MOON CANOPY',         reqGoals: 1, desc: '45% gravity for absurd hang-time' },
  { id: 'megaTail',      icon: '🌀', name: 'MEGA-FLUFF TAIL',     reqGoals: 2, desc: '2.5× giant 6-segment tail' },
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

    this.state = this._loadState();
    this.openState = false;

    this._bindUI();
    this.render();
  }

  _loadState() {
    const fallback = {
      bestAcorns: 0,
      bestGoals: 0,
      sandboxUnlockAll: false,
      equipped: 'default',
      mutators: {
        moonCanopy: false,
        megaTail: false,
        ragdollCannon: false,
        giantKaiju: false
      }
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        ...fallback,
        ...parsed,
        mutators: { ...fallback.mutators, ...(parsed.mutators || {}) }
      };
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

  _bindUI() {
    this.closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.close(true);
    });

    this.sandboxBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.state.sandboxUnlockAll = !this.state.sandboxUnlockAll;
      this._saveState();
      this.render();
      this._emitChange();
    });

    // Clicking dark backdrop outside card closes modal cleanly
    this.modal.addEventListener('click', (e) => {
      if (e.target === this.modal) this.close(true);
    });
  }

  _emitChange() {
    if (this.onChange) {
      this.onChange(this.state.equipped, { ...this.state.mutators });
    }
  }

  isOpen() {
    return this.openState;
  }

  open() {
    this.openState = true;
    this.render();
    this.modal.classList.add('visible');
    if (document.pointerLockElement) document.exitPointerLock();
  }

  close(resumePlay = false) {
    this.openState = false;
    this.modal.classList.remove('visible');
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

  syncProgress(collectedAcorns, completedGoals, onUnlockToast = null) {
    let changed = false;
    const prevAcorns = this.state.bestAcorns;
    const prevGoals = this.state.bestGoals;

    if (collectedAcorns > this.state.bestAcorns) {
      this.state.bestAcorns = collectedAcorns;
      changed = true;
      if (onUnlockToast) {
        for (const c of COSMETIC_CATALOG) {
          if (c.reqAcorns > prevAcorns && c.reqAcorns <= this.state.bestAcorns) {
            onUnlockToast(`UNLOCKED: ${c.name.toUpperCase()}!`);
          }
        }
      }
    }

    if (completedGoals > this.state.bestGoals) {
      this.state.bestGoals = completedGoals;
      changed = true;
      if (onUnlockToast) {
        for (const m of MUTATOR_CATALOG) {
          if (m.reqGoals > prevGoals && m.reqGoals <= this.state.bestGoals) {
            onUnlockToast(`MUTATOR: ${m.name}!`);
          }
        }
      }
    }

    if (changed) {
      this._saveState();
      if (this.openState) this.render();
    }
  }

  render() {
    const unlockAll = this.state.sandboxUnlockAll;
    this.sandboxBtn.classList.toggle('active', unlockAll);
    this.sandboxBtn.textContent = unlockAll ? '🔓 SANDBOX UNLOCK ALL: ON' : '🔒 SANDBOX UNLOCK ALL: OFF';

    this.statsEl.textContent = `BEST ACORNS: 🌰 ${this.state.bestAcorns}  •  GOALS CLEARED: 📋 ${this.state.bestGoals}/5`;

    // Render Cosmetics Grid
    this.hatsGrid.innerHTML = '';
    for (const item of COSMETIC_CATALOG) {
      const unlocked = unlockAll || this.state.bestAcorns >= item.reqAcorns;
      const equipped = this.state.equipped === item.id;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `wardrobe-card ${unlocked ? '' : 'locked'} ${equipped ? 'active' : ''}`;
      card.disabled = !unlocked;
      card.innerHTML = `
        <span class="wc-icon">${item.icon}</span>
        <span class="wc-name">${item.name}</span>
        <span class="wc-desc">${item.desc}</span>
        <span class="wc-tag">${equipped ? 'EQUIPPED' : (unlocked ? 'CLICK TO WEAR' : `🔒 ${item.reqAcorns} ACORNS`)}</span>
      `;
      if (unlocked) {
        card.addEventListener('click', (e) => {
          e.stopPropagation();
          this.state.equipped = item.id;
          this._saveState();
          this.render();
          this._emitChange();
        });
      }
      this.hatsGrid.appendChild(card);
    }

    // Render Mutators Grid
    this.mutatorsGrid.innerHTML = '';
    for (const mut of MUTATOR_CATALOG) {
      const unlocked = unlockAll || this.state.bestGoals >= mut.reqGoals;
      const enabled = Boolean(this.state.mutators[mut.id]);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `wardrobe-card mutator ${unlocked ? '' : 'locked'} ${enabled ? 'active' : ''}`;
      card.disabled = !unlocked;
      card.innerHTML = `
        <span class="wc-icon">${mut.icon}</span>
        <span class="wc-name">${mut.name}</span>
        <span class="wc-desc">${mut.desc}</span>
        <span class="wc-tag">${enabled ? 'ACTIVE ●' : (unlocked ? 'OFF ○' : `🔒 ${mut.reqGoals} GOAL${mut.reqGoals > 1 ? 'S' : ''}`)}</span>
      `;
      if (unlocked) {
        card.addEventListener('click', (e) => {
          e.stopPropagation();
          this.state.mutators[mut.id] = !this.state.mutators[mut.id];
          this._saveState();
          this.render();
          this._emitChange();
        });
      }
      this.mutatorsGrid.appendChild(card);
    }
  }
}
