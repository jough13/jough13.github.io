import { FUR_PALETTES } from './SquirrelMesh.js';

const CHAR_STORAGE_KEY = 'tailspin_character_v1';

export const DEFAULT_SQUIRREL_ROSTER = [
  {
    id: 'nutmeg',
    name: 'NUTMEG',
    title: 'THE PARK MENACE',
    icon: '🐿️',
    fur: 'ginger',
    swatch: '#e06726',
    accent: '#ffba42',
    signatureHat: 'default',
    bio: 'Neighborhood troublemaker with balanced speed, crisp air control, and zero respect for HOA rules.',
    perk: 'ALL-ROUNDER • BALANCED FLOW',
    stats: { speed: 4, air: 4, balance: 4 },
    modifiers: { speedMult: 1.0, jumpMult: 1.0, gravityMult: 1.0, frictionMult: 1.0 },
    reqAcorns: 0,
    reqGoals: 0
  },
  {
    id: 'bandit',
    name: 'BANDIT',
    title: 'ROOFTOP REBEL',
    icon: '🧣',
    fur: 'midnight',
    swatch: '#2b2d42',
    accent: '#ff4d6d',
    signatureHat: 'bandana',
    bio: 'Midnight-furred speed demon built for blistering powerline sprints and tight rooftop transfers.',
    perk: '+9% TOP SPEED • RAZOR CARVE',
    stats: { speed: 5, air: 4, balance: 3 },
    modifiers: { speedMult: 1.09, jumpMult: 1.0, gravityMult: 1.0, frictionMult: 1.08 },
    reqAcorns: 0,
    reqGoals: 0
  },
  {
    id: 'ace',
    name: 'ACE',
    title: 'CANOPY PILOT',
    icon: '🥽',
    fur: 'silver',
    swatch: '#8d99ae',
    accent: '#38e8ff',
    signatureHat: 'goggles',
    bio: 'High-altitude glide specialist who treats every trampoline, thermal, and ski ramp like a runway.',
    perk: '+9% JUMP AIR • LIGHTER GLIDE',
    stats: { speed: 4, air: 5, balance: 3 },
    modifiers: { speedMult: 1.02, jumpMult: 1.09, gravityMult: 0.94, frictionMult: 1.0 },
    reqAcorns: 0,
    reqGoals: 0
  },
  {
    id: 'blizzard',
    name: 'BLIZZARD',
    title: 'ALPINE LEGEND',
    icon: '🎅',
    fur: 'snow',
    swatch: '#e6f2ff',
    accent: '#7ee8fa',
    signatureHat: 'santaHat',
    bio: 'Frost-coated veteran of Christmas Town with ultra-snappy ground control and steady rail tech.',
    perk: '+14% CARVE GRIP • STABLE AIR',
    stats: { speed: 3, air: 4, balance: 5 },
    modifiers: { speedMult: 0.97, jumpMult: 1.03, gravityMult: 0.96, frictionMult: 1.14 },
    reqAcorns: 0,
    reqGoals: 0
  },
  {
    id: 'sakura',
    name: 'SAKURA',
    title: 'VORTEX QUEEN',
    icon: '🕶️',
    fur: 'sakura',
    swatch: '#ff8fab',
    accent: '#c77dff',
    signatureHat: 'cyberVisor',
    bio: 'Neon-visored stunt prodigy tuned for monstrous combo chains and relentless aerial speed.',
    perk: '+8% SPEED • +8% JUMP POWER',
    stats: { speed: 5, air: 5, balance: 4 },
    modifiers: { speedMult: 1.08, jumpMult: 1.08, gravityMult: 0.95, frictionMult: 1.05 },
    reqAcorns: 0,
    reqGoals: 2
  },
  {
    id: 'kingAcorn',
    name: 'KING ACORN',
    title: 'THE GOLDEN MYTH',
    icon: '👑',
    fur: 'golden',
    swatch: '#ffbe0b',
    accent: '#fff35c',
    signatureHat: 'royal',
    bio: 'Whispered of in gazebo legends. Blinding golden fur, royal cape, and maxed-out parkour stats.',
    perk: '+12% SPEED • +11% AIR • MAXED',
    stats: { speed: 5, air: 5, balance: 5 },
    modifiers: { speedMult: 1.12, jumpMult: 1.11, gravityMult: 0.92, frictionMult: 1.12 },
    reqAcorns: 15,
    reqGoals: 0
  }
];

function hexToCss(hex) {
  return `#${(Number(hex) >>> 0).toString(16).padStart(6, '0')}`;
}

export class CharacterSelect {
  constructor({ onSelect = null, onPreview = null, onDropIn = null, onOpenWardrobe = null } = {}) {
    this.onSelect = onSelect;
    this.onPreview = onPreview;
    this.onDropIn = onDropIn;
    this.onOpenWardrobe = onOpenWardrobe;

    this.roster = DEFAULT_SQUIRREL_ROSTER.map((c) => ({
      ...c,
      stats: { ...c.stats },
      modifiers: { ...c.modifiers }
    }));

    this.bestAcorns = 0;
    this.bestGoals = 0;
    this.sandboxUnlockAll = false;
    this._unlocksSynced = false;

    this.selectedId = this._loadSelectedId();
    this.previewId = this.selectedId;

    this._rosterEl = document.getElementById('char-roster-list');
    this._nameEl = document.getElementById('char-name');
    this._titleEl = document.getElementById('char-title');
    this._bioEl = document.getElementById('char-bio');
    this._perkEl = document.getElementById('char-perk');
    this._statSpeedEl = document.getElementById('char-stat-speed');
    this._statAirEl = document.getElementById('char-stat-air');
    this._statBalEl = document.getElementById('char-stat-balance');
    this._lockBannerEl = document.getElementById('char-lock-banner');
    this._dropInBtn = document.getElementById('btn-char-dropin');
    this._wardrobeBtn = document.getElementById('btn-char-wardrobe');

    this._cardNodes = new Map();
    this._cleanupFns = [];

    this._bindEvents();
    this.render();
  }

  _on(target, type, fn) {
    if (!target) return;
    target.addEventListener(type, fn);
    this._cleanupFns.push(() => target.removeEventListener(type, fn));
  }

  _loadSelectedId() {
    try {
      const saved = localStorage.getItem(CHAR_STORAGE_KEY);
      if (saved && this.roster.some((c) => c.id === saved)) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return this.roster[0].id;
  }

  _saveSelectedId() {
    try {
      localStorage.setItem(CHAR_STORAGE_KEY, this.selectedId);
    } catch {
      // Ignore storage errors
    }
  }

  _bindEvents() {
    this._on(this._dropInBtn, 'click', (e) => {
      e.stopPropagation();
      const previewChar = this.getById(this.previewId);
      if (previewChar && this.isUnlocked(previewChar)) {
        if (this.selectedId !== previewChar.id) {
          this.selectCharacter(previewChar.id, true);
        }
        if (this.onDropIn) this.onDropIn(previewChar);
      }
    });

    this._on(this._wardrobeBtn, 'click', (e) => {
      e.stopPropagation();
      if (this.onOpenWardrobe) this.onOpenWardrobe();
    });
  }

  /* =========================================================================
   * PUBLIC QUERY & EXTENSIBILITY API
   * ========================================================================= */
  getRoster() {
    return this.roster;
  }

  getById(id) {
    for (let i = 0; i < this.roster.length; i++) {
      if (this.roster[i].id === id) return this.roster[i];
    }
    return this.roster[0] || null;
  }

  getSelected() {
    return this.getById(this.selectedId);
  }

  getPreview() {
    return this.getById(this.previewId);
  }

  isUnlocked(char) {
    if (!char) return false;
    if (this.sandboxUnlockAll) return true;
    const acornsOk = !char.reqAcorns || this.bestAcorns >= char.reqAcorns;
    const goalsOk = !char.reqGoals || this.bestGoals >= char.reqGoals;
    return acornsOk && goalsOk;
  }

  getUnlockRequirementText(char) {
    if (!char || this.isUnlocked(char)) return '';
    const reqs = [];
    if (char.reqGoals > 0 && this.bestGoals < char.reqGoals) {
      reqs.push(`CLEAR ${char.reqGoals} CHAOS GOAL${char.reqGoals > 1 ? 'S' : ''}`);
    }
    if (char.reqAcorns > 0 && this.bestAcorns < char.reqAcorns) {
      reqs.push(`COLLECT ${char.reqAcorns} GOLDEN ACORNS`);
    }
    return reqs.length > 0 ? `🔒 ${reqs.join(' & ')} (OR SANDBOX UNLOCK)` : '';
  }

  registerCharacter(spec) {
    if (!spec || !spec.id) return false;
    const furKey = FUR_PALETTES[spec.fur] ? spec.fur : 'ginger';
    const pal = FUR_PALETTES[furKey];

    const entry = {
      id: String(spec.id),
      name: String(spec.name || spec.id).toUpperCase(),
      title: String(spec.title || 'CUSTOM SQUIRREL').toUpperCase(),
      icon: String(spec.icon || '🐿️'),
      fur: furKey,
      swatch: spec.swatch || hexToCss(pal.main),
      accent: spec.accent || '#ffba42',
      signatureHat: spec.signatureHat || 'default',
      bio: String(spec.bio || ''),
      perk: String(spec.perk || 'CUSTOM LOADOUT'),
      stats: {
        speed: Math.max(1, Math.min(5, Math.round(spec.stats?.speed ?? 4))),
        air: Math.max(1, Math.min(5, Math.round(spec.stats?.air ?? 4))),
        balance: Math.max(1, Math.min(5, Math.round(spec.stats?.balance ?? 4)))
      },
      modifiers: {
        speedMult: Number.isFinite(spec.modifiers?.speedMult) ? spec.modifiers.speedMult : 1.0,
        jumpMult: Number.isFinite(spec.modifiers?.jumpMult) ? spec.modifiers.jumpMult : 1.0,
        gravityMult: Number.isFinite(spec.modifiers?.gravityMult) ? spec.modifiers.gravityMult : 1.0,
        frictionMult: Number.isFinite(spec.modifiers?.frictionMult) ? spec.modifiers.frictionMult : 1.0
      },
      reqAcorns: Math.max(0, Math.floor(Number(spec.reqAcorns) || 0)),
      reqGoals: Math.max(0, Math.floor(Number(spec.reqGoals) || 0))
    };

    const idx = this.roster.findIndex((c) => c.id === entry.id);
    if (idx !== -1) this.roster[idx] = entry;
    else this.roster.push(entry);

    this.render();
    return true;
  }

  unregisterCharacter(id) {
    if (this.roster.length <= 1) return false;
    const idx = this.roster.findIndex((c) => c.id === id);
    if (idx === -1) return false;

    this.roster.splice(idx, 1);

    const node = this._cardNodes.get(id);
    if (node) {
      if (node.btn && node.btn.parentNode) node.btn.parentNode.removeChild(node.btn);
      this._cardNodes.delete(id);
    }

    if (this.selectedId === id) {
      this.selectedId = this.roster[0].id;
      this.previewId = this.selectedId;
      this._saveSelectedId();
      if (this.onSelect) this.onSelect(this.getSelected(), { applyHat: true });
    } else if (this.previewId === id) {
      this.previewId = this.selectedId;
    }

    this.render();
    return true;
  }

  syncUnlocks(bestAcorns, bestGoals, sandboxUnlockAll = false) {
    const nextAcorns = Math.max(0, Math.floor(Number(bestAcorns) || 0));
    const nextGoals = Math.max(0, Math.floor(Number(bestGoals) || 0));
    const nextSandbox = Boolean(sandboxUnlockAll);

    if (
      this._unlocksSynced &&
      nextAcorns === this.bestAcorns &&
      nextGoals === this.bestGoals &&
      nextSandbox === this.sandboxUnlockAll
    ) {
      return;
    }

    this._unlocksSynced = true;
    this.bestAcorns = nextAcorns;
    this.bestGoals = nextGoals;
    this.sandboxUnlockAll = nextSandbox;

    // If current selected squirrel is locked (e.g. boot after progress reset or turning Sandbox off), fall back cleanly
    const cur = this.getSelected();
    if (cur && !this.isUnlocked(cur)) {
      this.selectedId = this.roster[0].id;
      this.previewId = this.selectedId;
      this._saveSelectedId();
      if (this.onSelect) this.onSelect(this.getSelected(), { applyHat: true });
    }

    this.render();
  }

  previewCharacter(id) {
    const char = this.getById(id);
    if (!char) return false;
    this.previewId = char.id;

    if (this.isUnlocked(char)) {
      const changed = this.selectedId !== char.id;
      this.selectedId = char.id;
      if (changed) this._saveSelectedId();
      if (this.onSelect) this.onSelect(char, { applyHat: true });
    } else if (this.onPreview) {
      this.onPreview(char);
    }

    this.render();
    return true;
  }

  selectCharacter(id, emit = true) {
    const char = this.getById(id);
    if (!char || !this.isUnlocked(char)) return false;
    const changed = this.selectedId !== char.id;
    this.selectedId = char.id;
    this.previewId = char.id;
    if (changed) this._saveSelectedId();
    this.render();
    if (emit && this.onSelect) {
      this.onSelect(char, { applyHat: true });
    }
    return true;
  }

  cycleCharacter(dir = 1) {
    const len = this.roster.length;
    if (len === 0) return null;
    const curIdx = this.roster.findIndex((c) => c.id === this.previewId);
    const nextIdx = (((curIdx === -1 ? 0 : curIdx) + dir) % len + len) % len;
    const nextChar = this.roster[nextIdx];
    this.previewCharacter(nextChar.id);
    return nextChar;
  }

  /**
   * Restores the 3D squirrel back to the equipped unlocked character if the player was previewing a locked one.
   */
  revertPreview() {
    if (this.previewId !== this.selectedId) {
      this.previewId = this.selectedId;
      const selected = this.getSelected();
      if (this.onSelect && selected) {
        this.onSelect(selected, { applyHat: false, isRevert: true });
      }
      this.render();
    }
  }

  /**
   * Apply a character's fur palette, 1st-person paw palette, optional signature hat & physics modifiers.
   */
  applyCharacterToRig(char, { squirrel, juice, applyHat = true } = {}) {
    if (!char || !squirrel || !squirrel.rig) return;
    const pal = FUR_PALETTES[char.fur] || FUR_PALETTES.ginger;

    if (typeof squirrel.rig.setFurPreset === 'function') {
      squirrel.rig.setFurPreset(char.fur);
    }
    if (juice && typeof juice.setPawPalette === 'function') {
      juice.setPawPalette(pal.main, pal.cream);
    }
    if (applyHat && typeof squirrel.applyCosmetic === 'function') {
      squirrel.applyCosmetic(char.signatureHat || 'default');
    }
    if (typeof squirrel.setPhysicsModifier === 'function') {
      squirrel.setPhysicsModifier('character', char.modifiers);
    }
  }

  /* =========================================================================
   * POOLED DOM RENDERING
   * ========================================================================= */
  _createCard(char) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'char-card';
    btn.style.setProperty('--char-accent', char.accent);

    const swatch = document.createElement('span');
    swatch.className = 'char-swatch';
    swatch.style.background = char.swatch;
    swatch.textContent = char.icon;

    const meta = document.createElement('span');
    meta.className = 'char-card-meta';

    const nameEl = document.createElement('span');
    nameEl.className = 'char-card-name';
    nameEl.textContent = char.name;

    const titleEl = document.createElement('span');
    titleEl.className = 'char-card-title';
    titleEl.textContent = char.title;

    meta.append(nameEl, titleEl);

    const badge = document.createElement('span');
    badge.className = 'char-card-badge';

    btn.append(swatch, meta, badge);

    this._on(btn, 'click', (e) => {
      e.stopPropagation();
      this.previewCharacter(char.id);
    });

    return {
      btn,
      swatch,
      nameEl,
      titleEl,
      badge,
      lastAccent: char.accent,
      lastSwatch: char.swatch,
      lastIcon: char.icon,
      lastName: char.name,
      lastTitle: char.title
    };
  }

  render() {
    if (this._rosterEl) {
      for (let i = 0; i < this.roster.length; i++) {
        const char = this.roster[i];
        let node = this._cardNodes.get(char.id);
        if (!node) {
          node = this._createCard(char);
          this._cardNodes.set(char.id, node);
          this._rosterEl.appendChild(node.btn);
        } else {
          if (node.lastAccent !== char.accent) {
            node.lastAccent = char.accent;
            node.btn.style.setProperty('--char-accent', char.accent);
          }
          if (node.lastSwatch !== char.swatch) {
            node.lastSwatch = char.swatch;
            node.swatch.style.background = char.swatch;
          }
          if (node.lastIcon !== char.icon) {
            node.lastIcon = char.icon;
            node.swatch.textContent = char.icon;
          }
          if (node.lastName !== char.name) {
            node.lastName = char.name;
            node.nameEl.textContent = char.name;
          }
          if (node.lastTitle !== char.title) {
            node.lastTitle = char.title;
            node.titleEl.textContent = char.title;
          }
        }

        const unlocked = this.isUnlocked(char);
        const isPreview = this.previewId === char.id;
        const isSelected = this.selectedId === char.id;

        node.btn.classList.toggle('active', isPreview);
        node.btn.classList.toggle('selected', isSelected);
        node.btn.classList.toggle('locked', !unlocked);
        node.btn.setAttribute('aria-pressed', String(isPreview));
        node.btn.setAttribute('aria-label', `${char.name}, ${char.title}${unlocked ? '' : ', locked'}`);

        if (!unlocked) {
          node.badge.textContent = char.reqGoals > 0
            ? `🔒 ${char.reqGoals}G`
            : `🔒 🌰${char.reqAcorns}`;
        } else if (isSelected) {
          node.badge.textContent = '★ READY';
        } else {
          node.badge.textContent = 'SELECT';
        }
      }
    }

    const active = this.getPreview();
    if (!active) return;

    const unlocked = this.isUnlocked(active);
    if (this._nameEl) {
      this._nameEl.textContent = active.name;
      this._nameEl.style.color = active.accent;
    }
    if (this._titleEl) this._titleEl.textContent = active.title;
    if (this._bioEl) this._bioEl.textContent = active.bio;
    if (this._perkEl) this._perkEl.textContent = active.perk;

    const pct = (v) => `${Math.max(0, Math.min(100, ((Number(v) || 0) / 5) * 100))}%`;
    if (this._statSpeedEl) this._statSpeedEl.style.width = pct(active.stats.speed);
    if (this._statAirEl) this._statAirEl.style.width = pct(active.stats.air);
    if (this._statBalEl) this._statBalEl.style.width = pct(active.stats.balance);

    if (this._lockBannerEl) {
      const lockText = this.getUnlockRequirementText(active);
      this._lockBannerEl.textContent = lockText;
      this._lockBannerEl.hidden = unlocked;
    }

    if (this._dropInBtn) {
      this._dropInBtn.disabled = !unlocked;
      this._dropInBtn.textContent = unlocked
        ? `▶ DROP IN AS ${active.name}`
        : '🔒 LOCKED SQUIRREL';
    }
  }

  dispose() {
    for (let i = 0; i < this._cleanupFns.length; i++) {
      this._cleanupFns[i]();
    }
    this._cleanupFns.length = 0;
    if (this._rosterEl) this._rosterEl.textContent = '';
    this._cardNodes.clear();
  }
}
