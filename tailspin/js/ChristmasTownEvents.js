import * as THREE from 'three';
import { createPatrolRoute, getWorldBounds } from './TerrainUtils.js';

const CONFETTI_COLORS = [0xff4d6d, 0xffd166, 0x38e8ff, 0x4fd153, 0xffffff, 0xc77dff];
const GUEST_COAT_COLORS = [0xe63946, 0x1982c4, 0x2a9d8f, 0x9b5de5, 0xff924c, 0xf72585, 0x3a86ff];
const SNOW_CHARS = ['S', 'N', 'O', 'W'];
const MAX_DOMINO_HITS_PER_FRAME = 6;

const TRAIN_PATROL_WAYPOINTS = [
  { x:   71, z: -12 },
  { x:   72, z: -48 },
  { x:   48, z: -74 },
  { x:    0, z: -76 },
  { x:  -50, z: -74 },
  { x:  -98, z: -46 },
  { x: -110, z:  16 },
  { x:  -96, z:  80 },
  { x:  -56, z:  72 },
  { x:    0, z:  74 },
  { x:   64, z:  76 },
  { x:   98, z:  46 }
];

const GUEST_QUOTES = [
  '"MY $14 HOT COCOA!!"',
  '"HONEY, THAT SQUIRREL JUST DID A 900 OVER THE CAROUSEL!!"',
  '"IS THAT RODENT PART OF THE CHRISTMAS TOWN SHOW?!"',
  '"CALL PARK SECURITY!! IT STOLE MY GINGERBREAD!!"',
  '"BEST VACATION EVER — WAIT, MY BEANIE!!"',
  '"DID IT JUST GRIND THE ALPEN-BLITZ COASTER?!"'
];

const CHRISTMAS_PORTRAITS = {
  santa: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#142b44"/>
    <polygon points="10,24 32,4 54,24" fill="#d62828"/>
    <circle cx="52" cy="14" r="6" fill="#ffffff"/>
    <rect x="10" y="21" width="44" height="8" rx="4" fill="#ffffff"/>
    <circle cx="32" cy="37" r="18" fill="#ffd6b3"/>
    <path d="M 12 38 Q 12 62 32 62 Q 52 62 52 38 Q 42 46 32 45 Q 22 46 12 38 Z" fill="#ffffff"/>
    <circle cx="24" cy="34" r="3" fill="#141820"/>
    <circle cx="40" cy="34" r="3" fill="#141820"/>
    <circle cx="24" cy="34" r="6" fill="none" stroke="#ffd700" stroke-width="1.8"/>
    <circle cx="40" cy="34" r="6" fill="none" stroke="#ffd700" stroke-width="1.8"/>
    <line x1="18" y1="27" x2="29" y2="30" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/>
    <line x1="46" y1="27" x2="35" y2="30" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="32" cy="40" r="3.6" fill="#e63946"/>
  </svg>`,

  jingles: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#143829"/>
    <polygon points="4,36 16,28 16,40" fill="#ffd6b3"/>
    <polygon points="60,36 48,28 48,40" fill="#ffd6b3"/>
    <polygon points="14,26 32,4 50,26" fill="#2a9d8f"/>
    <circle cx="32" cy="6" r="4.5" fill="#ffd700"/>
    <rect x="12" y="22" width="40" height="6" rx="3" fill="#d62828"/>
    <circle cx="32" cy="39" r="17" fill="#ffd6b3"/>
    <circle cx="25" cy="36" r="4.5" fill="#ffffff"/>
    <circle cx="39" cy="36" r="4.5" fill="#ffffff"/>
    <circle cx="25" cy="36" r="2.2" fill="#111"/>
    <circle cx="39" cy="36" r="2.2" fill="#111"/>
    <path d="M 24 47 Q 32 53 40 47" fill="none" stroke="#8d2b2b" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`,

  nutcracker: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#24193a"/>
    <rect x="16" y="6" width="32" height="18" rx="3" fill="#1c222e"/>
    <rect x="16" y="18" width="32" height="4" fill="#ffd700"/>
    <rect x="16" y="24" width="32" height="30" rx="4" fill="#ffe1c4"/>
    <circle cx="24" cy="34" r="3.2" fill="#111"/>
    <circle cx="40" cy="34" r="3.2" fill="#111"/>
    <path d="M 14 44 Q 24 38 32 43 Q 40 38 50 44" fill="none" stroke="#222" stroke-width="4" stroke-linecap="round"/>
    <rect x="24" y="48" width="16" height="6" rx="1" fill="#ffffff" stroke="#222" stroke-width="1.5"/>
  </svg>`,

  train: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#172438"/>
    <rect x="25" y="7" width="14" height="14" rx="2" fill="#1f252e"/>
    <rect x="12" y="18" width="40" height="30" rx="7" fill="#c1121f"/>
    <circle cx="32" cy="32" r="10" fill="#ffd166" stroke="#1f252e" stroke-width="3"/>
    <circle cx="32" cy="32" r="4.5" fill="#fffbe6"/>
    <polygon points="10,48 54,48 60,58 4,58" fill="#1f252e"/>
  </svg>`,

  guest: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#1c2e45"/>
    <circle cx="32" cy="10" r="5" fill="#fff"/>
    <path d="M 14 28 Q 32 6 50 28 Z" fill="#ff4d6d"/>
    <circle cx="32" cy="38" r="16" fill="#ffd6b3"/>
    <circle cx="25" cy="35" r="3.2" fill="#111"/>
    <circle cx="39" cy="35" r="3.2" fill="#111"/>
    <ellipse cx="32" cy="46" rx="4.5" ry="5.5" fill="#7a1f2b"/>
    <rect x="14" y="52" width="36" height="10" rx="4" fill="#38e8ff"/>
  </svg>`
};

const INITIAL_CHRISTMAS_GOALS = [
  { id: 'naughty',  title: 'Make the Naughty List', bonus: 2000,  progressText: 'Scream (E) at Santa & steal his Toy Sack' },
  { id: 'cocoa',    title: 'Cocoa Catastrophe',     bonus: 1500,  progressText: 'Knock 8 market cocoa/gingerbread items in 1 combo (0/8)' },
  { id: 'coaster',  title: 'Alpen-Blitz Express',   bonus: 3000,  progressText: 'Grind the full Alpen-Blitz Coaster loop (0%)' },
  { id: 'snowlava', title: 'The Snow Is Lava',      bonus: 2500,  progressText: 'Off the snow 20s + 3 grinds (0.0s • 0/3)' },
  { id: 'tourists', title: 'Holiday Tourist Panic', bonus: 2000,  progressText: 'Startle 6 strolling park guests (0/6)' },
  { id: 'snowhunt', title: 'Collect S-N-O-W',       bonus: 10000, progressText: 'Spell S-N-O-W across Christmas Town (0/4)' }
];

const PROP_PARTICLE_COLORS = {
  cocoa:   0x7c4a26,
  snowman: 0xeef6ff,
  wreath:  0x1f7a44,
  gift:    0xffd166
};

export class ChristmasTownEvents {
  constructor() {
    this.id = 'christmasEvents';
    this.ctx = null;
    this.bus = null;
    this.scene = null;
    this.world = null;
    this.splines = null;
    this.tricks = null;
    this.sound = null;
    this.hud = null;
    this.juice = null;

    this.time = 0;
    this.rivals = [];
    this._rivalById = new Map();
    this.projectiles = [];
    this.props = [];
    this.guests = [];
    this.updrafts = [];
    this.boostRings = [];
    this.letters = [];
    this.letterState = { S: false, N: false, O: false, W: false };
    this.train = null;
    this.trainEnabled = true;
    this.sleighGroup = null;
    this.rudolphNose = null;
    this.toySack = null;
    this.toySackPos = new THREE.Vector3(-5.2, 0.9, -47);
    this.toySackStolen = false;
    this.santaScreamedAt = false;

    this.toastCooldown = 0;
    this.guestToastCooldown = 0;
    this._dominoBonusCooldown = 0;
    this._nextPropId = 0;
    this.cocoaKnockedThisCombo = new Set();
    this.startledGuests = new Set();
    this.lavaTimer = 0;
    this._lastLavaTenth = -1;
    this.lavaGrinds = 0;
    this.lastLavaSplineId = -1;
    this.loopProgress = 0;

    this.goals = [];
    this._goalById = new Map();
    this._customGoals = [];
    this._resetGoals();

    this._rootObjects = [];
    this._sharedGeos = [];
    this._sharedMats = [];
    this._matCache = new Map();
    this._unsubs = [];
    this._projGeo = null;
    this._projMat = null;
    this._deflectMat = null;
    this._markerAssets = null;
    this._updraftGeos = null;
    this._ringOuterGeo = null;
    this._ringInnerGeo = null;
    this._snowLetterMat = null;
    this._letterHaloGeo = null;
    this._letterHaloMat = null;
    this._lastQuoteIdx = new Map();

    // Zero-GC reusable caches & scratch vectors
    this._compassCache = [];
    this._trainCompassEntry = null;
    this._heatCache = { maxHeat: 0, chaseActive: false, rivalName: 'SANTA' };
    this._boundsScratch = { minX: -160, maxX: 160, minZ: -160, maxZ: 160 };
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._tanScratch = new THREE.Vector3();
  }

  _resetGoals() {
    this.goals = INITIAL_CHRISTMAS_GOALS.map((g) => ({ ...g, done: false }));
    for (let i = 0; i < this._customGoals.length; i++) {
      this.goals.push({ ...this._customGoals[i], done: false });
    }
    this._goalById.clear();
    for (let i = 0; i < this.goals.length; i++) {
      this._goalById.set(this.goals[i].id, this.goals[i]);
    }
  }

  _trackGeo(geo) {
    this._sharedGeos.push(geo);
    return geo;
  }

  _trackMat(mat) {
    this._sharedMats.push(mat);
    return mat;
  }

  _addToScene(obj) {
    this.scene.add(obj);
    this._rootObjects.push(obj);
    return obj;
  }

  _mat(color, roughness = 0.78, metalness = 0.05) {
    const key = `${color}_${roughness}_${metalness}`;
    let mat = this._matCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true });
      this._matCache.set(key, mat);
    }
    return mat;
  }

  _glowMat(color, intensity = 1.0) {
    const key = `glow_${color}_${intensity}`;
    let mat = this._matCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color,
        emissive: new THREE.Color(color),
        emissiveIntensity: intensity,
        roughness: 0.25,
        flatShading: true
      });
      this._matCache.set(key, mat);
    }
    return mat;
  }

  _getTerrainY(x, z) {
    if (this.world && typeof this.world.getTerrainHeight === 'function') {
      return this.world.getTerrainHeight(x, z);
    }
    return 0;
  }

  _getSurfaceY(x, z, maxY = Infinity) {
    if (this.world && typeof this.world.getSurfaceHeightAt === 'function') {
      return this.world.getSurfaceHeightAt(x, z, maxY);
    }
    return this._getTerrainY(x, z);
  }

  _emitPropSmashed(prop, label, points) {
    if (!this.bus) return;
    if (typeof this.bus.hasListeners === 'function' && !this.bus.hasListeners('prop:smashed')) {
      return;
    }
    this.bus.emit('prop:smashed', {
      id: prop.id,
      category: prop.category,
      label,
      points,
      position: prop.pos.clone()
    });
  }

  onMaterialsUpgraded(remapFn) {
    if (this._snowLetterMat) {
      this._snowLetterMat = remapFn(this._snowLetterMat);
    }
    if (this._projMat) {
      this._projMat = remapFn(this._projMat);
    }
  }

  _rebuildCompassCache() {
    this._compassCache.length = 0;
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      this._compassCache.push({
        id: r.id,
        icon: r.compassIcon || '★',
        color: r.accent || '#ffd166',
        pos: r.pos,
        chasing: r.chasing,
        annoyed: !r.chasing && r.pettiness >= 0.25,
        clampAtEdges: r.chasing,
        _rivalRef: r
      });
    }
    if (this.trainEnabled && this._trainCompassEntry) {
      this._compassCache.push(this._trainCompassEntry);
    }
  }

  /* =========================================================================
   * PUBLIC EXTENSIBILITY API
   * ========================================================================= */
  getRival(id) {
    return this._rivalById.get(id) || null;
  }

  triggerChase(id) {
    const r = this._rivalById.get(id);
    if (r) this._addPettiness(r, 1.0);
  }

  calmAllRivals() {
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      r.pettiness = 0;
      r.chasing = false;
      r.chaseTimer = 0;
      r.stunTimer = 0;
    }
    if (this.tricks) this.tricks.setDramaMultiplier(1);
  }

  setTrainSpeed(metersPerSecond) {
    const n = Number(metersPerSecond);
    if (this.train && Number.isFinite(n)) {
      this.train.speed = n;
    }
  }

  setTrainEnabled(flag) {
    this.trainEnabled = Boolean(flag);
    if (this.train && this.train.root) {
      this.train.root.visible = this.trainEnabled;
    }
    this._rebuildCompassCache();
  }

  registerGoal(goalSpec) {
    if (!goalSpec || !goalSpec.id) return null;
    const entry = {
      id: String(goalSpec.id),
      title: String(goalSpec.title || goalSpec.id),
      bonus: Math.max(0, Number(goalSpec.bonus) || 1000),
      progressText: String(goalSpec.progressText || ''),
      done: false
    };
    this._customGoals.push({ ...entry });
    this.goals.push(entry);
    this._goalById.set(entry.id, entry);
    if (this.bus) this.bus.emit('goals:dirty', {});
    return entry;
  }

  registerRival(spec) {
    if (!spec || !spec.id || !spec.mesh || !spec.home) return null;
    if (this._rivalById.has(spec.id)) {
      this.unregisterRival(spec.id);
    }

    const home = spec.home.clone();
    const pos = home.clone();
    spec.mesh.position.copy(pos);
    this._addToScene(spec.mesh);

    const markerHeight = spec.markerHeight ?? 3.2;
    const marker = this._buildFloatingMarker(spec.accentHex ?? 0xffd166, markerHeight);
    marker.root.position.set(pos.x, pos.y + markerHeight, pos.z);
    this._addToScene(marker.root);

    const rival = {
      ...spec,
      home,
      pos,
      marker,
      pettiness: 0,
      chasing: false,
      chaseTimer: 0,
      turfGreeted: false,
      dialogCooldown: 0,
      throwCooldown: 1.0,
      stunTimer: 0
    };
    this.rivals.push(rival);
    this._rivalById.set(rival.id, rival);
    this._rebuildCompassCache();
    return rival;
  }

  unregisterRival(id) {
    const rival = this._rivalById.get(id);
    if (!rival) return false;

    if (this.scene) {
      if (rival.mesh) {
        this.scene.remove(rival.mesh);
        const mIdx = this._rootObjects.indexOf(rival.mesh);
        if (mIdx !== -1) this._rootObjects.splice(mIdx, 1);
      }
      if (rival.marker && rival.marker.root) {
        this.scene.remove(rival.marker.root);
        const mkIdx = this._rootObjects.indexOf(rival.marker.root);
        if (mkIdx !== -1) this._rootObjects.splice(mkIdx, 1);
      }
    }

    this._rivalById.delete(id);
    const rIdx = this.rivals.indexOf(rival);
    if (rIdx !== -1) this.rivals.splice(rIdx, 1);
    this._rebuildCompassCache();
    return true;
  }

  init(ctx) {
    this.ctx = ctx;
    this.bus = ctx.bus;
    this.scene = ctx.scene;
    this.world = ctx.world;
    this.splines = ctx.splines;
    this.tricks = ctx.tricks;
    this.sound = ctx.sound;
    this.hud = ctx.hud;
    this.juice = ctx.juice || null;

    if (this.hud && typeof this.hud.registerPortrait === 'function') {
      for (const [id, svg] of Object.entries(CHRISTMAS_PORTRAITS)) {
        this.hud.registerPortrait(id, svg);
      }
      if (typeof this.hud.setHuntWord === 'function') {
        this.hud.setHuntWord('SNOW');
      }
      this.hud.setNutsLetters(this.letterState);
    }

    this._projGeo = this._trackGeo(new THREE.BoxGeometry(0.55, 0.55, 0.55));
    this._projMat = new THREE.MeshStandardMaterial({
      color: 0xff4d6d,
      emissive: new THREE.Color(0xff2e63),
      emissiveIntensity: 0.75,
      roughness: 0.25,
      flatShading: true
    });
    this._deflectMat = this._trackMat(new THREE.MeshBasicMaterial({ color: 0x38e8ff }));

    this._buildSantaSleighAndToySack();
    this._buildWinterRivals();
    this._buildHolidayExpressTrain();
    this._buildStrollingGuests();
    this._buildWinterChaosProps();
    this._buildSnowCannonUpdrafts();
    this._buildFestiveBoostRings();
    this._buildSNOWLetters();

    if (this.bus) {
      this._unsubs.push(
        this.bus.on('combo:ended', () => {
          if (this.cocoaKnockedThisCombo.size > 0) {
            this.cocoaKnockedThisCombo.clear();
            const g = this._goalById.get('cocoa');
            if (g && !g.done) {
              g.progressText = 'Knock 8 market cocoa/gingerbread items in 1 combo (0/8)';
              this.bus.emit('goals:dirty', {});
            }
          }
        }),
        this.bus.on('player:scream', ({ position, radius }) => {
          this._onPlayerScream(position, radius);
        }),
        this.bus.on('chaos:blast', ({ origin, radius, power, upPower, awardBonus }) => {
          this.blastArea(origin, radius, { power, upPower, awardBonus });
        }),
        this.bus.on('player:airTrick', ({ position }) => {
          this._onAirTrick(position);
        }),
        this.bus.on('grind:start', ({ spline }) => {
          if (spline.id !== this.lastLavaSplineId) {
            this.lastLavaSplineId = spline.id;
            this.lavaGrinds += 1;
          }
        }),
        this.bus.on('grind:loopProgress', ({ deltaT }) => {
          const g = this._goalById.get('coaster');
          if (!g || g.done) return;
          this.loopProgress = Math.min(1, this.loopProgress + Math.abs(deltaT));
          g.progressText = `Grind the full Alpen-Blitz Coaster loop (${Math.round(this.loopProgress * 100)}%)`;
          if (this.loopProgress >= 0.98) this._completeGoal('coaster');
        })
      );
    }
  }

  /* =========================================================================
   * 1. SANTA'S GLOWING SLEIGH, REINDEER & GOLDEN TOY SACK
   * ========================================================================= */
  _buildSantaSleighAndToySack() {
    const sleigh = new THREE.Group();
    sleigh.position.set(2.4, 0, -47);
    sleigh.rotation.y = 0.25;

    const redMat = this._mat(0xc1121f, 0.42, 0.2);
    const goldMat = this._glowMat(0xffd700, 0.7);
    const deerFur = this._mat(0x8d5524, 0.85);
    const redNose = this._glowMat(0xff2e63, 2.0);

    const runnerGeo = this._trackGeo(new THREE.BoxGeometry(0.16, 0.22, 4.4));
    for (const sx of [-1.25, 1.25]) {
      const runner = new THREE.Mesh(runnerGeo, goldMat);
      runner.position.set(sx, 0.16, 0);
      sleigh.add(runner);
    }
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.15, 3.6), redMat);
    hull.position.set(0, 0.92, -0.1);
    hull.castShadow = true;
    sleigh.add(hull);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 0.35), goldMat);
    backrest.position.set(0, 1.75, -1.75);
    sleigh.add(backrest);

    const deerBodyGeo = this._trackGeo(new THREE.BoxGeometry(0.75, 0.72, 1.55));
    const deerHeadGeo = this._trackGeo(new THREE.BoxGeometry(0.45, 0.45, 0.72));
    const noseGeo = this._trackGeo(new THREE.SphereGeometry(0.12, 6, 6));
    const antlerGeo = this._trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 0.65, 5));

    for (let d = 0; d < 2; d++) {
      const deer = new THREE.Group();
      deer.position.set(d === 0 ? -0.95 : 0.95, 0, 3.8);

      const dBody = new THREE.Mesh(deerBodyGeo, deerFur);
      dBody.position.y = 1.05;
      dBody.castShadow = true;
      const dHead = new THREE.Mesh(deerHeadGeo, deerFur);
      dHead.position.set(0, 1.68, 0.85);
      const nose = new THREE.Mesh(noseGeo, d === 0 ? redNose : this._mat(0x1b1b1e, 0.3));
      nose.position.set(0, 1.65, 1.24);
      if (d === 0) this.rudolphNose = nose;

      for (const s of [-1, 1]) {
        const antler = new THREE.Mesh(antlerGeo, goldMat);
        antler.position.set(s * 0.2, 2.15, 0.75);
        antler.rotation.z = -s * 0.35;
        deer.add(antler);
      }

      deer.add(dBody, dHead, nose);
      sleigh.add(deer);
    }

    this._addToScene(sleigh);
    this.sleighGroup = sleigh;

    const sackGroup = new THREE.Group();
    sackGroup.position.copy(this.toySackPos);
    const bag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), this._glowMat(0xffd166, 0.55));
    bag.scale.set(1.0, 1.18, 1.0);
    bag.castShadow = true;
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.12, 6, 12), redMat);
    tie.rotation.x = Math.PI / 2;
    tie.position.y = 0.82;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.55, 7), this._glowMat(0xfff35c, 0.8));
    crown.position.y = 1.1;
    sackGroup.add(bag, tie, crown);

    this._addToScene(sackGroup);
    this.toySack = sackGroup;
  }

  /* =========================================================================
   * 2. WINTER RIVALS (SANTA CLAUS, JINGLES THE ELF, CAPTAIN NUTCRACKER)
   * ========================================================================= */
  _ensureMarkerAssets() {
    if (this._markerAssets) return this._markerAssets;
    this._markerAssets = {
      diamondGeo: this._trackGeo(new THREE.OctahedronGeometry(0.46, 0)),
      haloGeo:    this._trackGeo(new THREE.TorusGeometry(0.58, 0.06, 5, 12)),
      barGeo:     this._trackGeo(new THREE.BoxGeometry(0.24, 0.78, 0.24)),
      dotGeo:     this._trackGeo(new THREE.BoxGeometry(0.24, 0.24, 0.24)),
      chaseGeo:   this._trackGeo(new THREE.OctahedronGeometry(0.58, 0)),
      haloMat:    this._trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })),
      warnMat:    this._trackMat(new THREE.MeshBasicMaterial({ color: 0xffd166 })),
      angryMatA:  this._trackMat(new THREE.MeshBasicMaterial({ color: 0xff2e63 })),
      angryMatB:  this._trackMat(new THREE.MeshBasicMaterial({ color: 0xfff35c }))
    };
    return this._markerAssets;
  }

  _buildFloatingMarker(accentHex, heightOffset = 3.0) {
    const a = this._ensureMarkerAssets();
    const root = new THREE.Group();
    root.position.y = heightOffset;

    const calmGroup = new THREE.Group();
    const diamond = new THREE.Mesh(a.diamondGeo, this._glowMat(accentHex, 0.9));
    diamond.scale.set(0.85, 1.25, 0.85);
    const halo = new THREE.Mesh(a.haloGeo, a.haloMat);
    halo.rotation.x = Math.PI / 2;
    calmGroup.add(diamond, halo);
    root.add(calmGroup);

    const annoyedGroup = new THREE.Group();
    const bar = new THREE.Mesh(a.barGeo, a.warnMat);
    bar.position.y = 0.24;
    const dot = new THREE.Mesh(a.dotGeo, a.warnMat);
    dot.position.y = -0.34;
    annoyedGroup.add(bar, dot);
    annoyedGroup.visible = false;
    root.add(annoyedGroup);

    const chaseGroup = new THREE.Group();
    const sA = new THREE.Mesh(a.chaseGeo, a.angryMatA);
    const sB = new THREE.Mesh(a.chaseGeo, a.angryMatB);
    sB.rotation.set(Math.PI / 4, Math.PI / 4, Math.PI / 4);
    chaseGroup.add(sA, sB);
    chaseGroup.visible = false;
    root.add(chaseGroup);

    return { root, calmGroup, annoyedGroup, chaseGroup, baseY: heightOffset };
  }

  _buildSantaMesh() {
    const g = new THREE.Group();
    const red = this._mat(0xd62828, 0.65);
    const white = this._mat(0xffffff, 0.88);
    const skin = this._mat(0xffd6b3, 0.8);
    const belt = this._mat(0x1b1e26, 0.5);
    const buckle = this._glowMat(0xffd700, 0.8);

    const belly = new THREE.Mesh(new THREE.DodecahedronGeometry(0.88, 1), red);
    belly.position.y = 1.1;
    belly.scale.set(1.08, 1.15, 1.02);
    belly.castShadow = true;
    g.add(belly);

    const beltMesh = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.14, 6, 14), belt);
    beltMesh.rotation.x = Math.PI / 2;
    beltMesh.position.y = 1.05;
    const buckleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.15), buckle);
    buckleMesh.position.set(0, 1.05, 0.92);
    g.add(beltMesh, buckleMesh);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 1), skin);
    head.position.y = 2.15;
    head.castShadow = true;
    g.add(head);

    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.85, 7), white);
    beard.rotation.x = Math.PI;
    beard.position.set(0, 1.75, 0.28);
    g.add(beard);

    const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.13, 6, 12), white);
    hatRim.rotation.x = Math.PI / 2;
    hatRim.position.y = 2.5;
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.82, 7), red);
    hatCone.position.set(0, 2.95, -0.05);
    hatCone.rotation.x = -0.2;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), white);
    pom.position.set(0, 3.35, -0.2);
    g.add(hatRim, hatCone, pom);

    const bootGeo = this._trackGeo(new THREE.BoxGeometry(0.36, 0.45, 0.55));
    for (const s of [-0.36, 0.36]) {
      const boot = new THREE.Mesh(bootGeo, belt);
      boot.position.set(s, 0.22, 0.08);
      g.add(boot);
    }

    return g;
  }

  _buildElfMesh() {
    const g = new THREE.Group();
    const green = this._mat(0x2a9d8f, 0.72);
    const red = this._mat(0xd62828, 0.72);
    const skin = this._mat(0xffd6b3, 0.8);
    const gold = this._glowMat(0xffd700, 0.8);

    const body = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 7), green);
    body.position.y = 0.75;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), skin);
    head.position.y = 1.58;
    head.castShadow = true;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.78, 7), green);
    hat.position.y = 2.15;
    hat.rotation.z = 0.22;
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), gold);
    bell.position.set(-0.18, 2.5, 0);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.09, 5, 10), red);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.25;

    g.add(body, head, hat, bell, collar);
    return g;
  }

  _buildNutcrackerMesh() {
    const g = new THREE.Group();
    const jacket = this._mat(0xc1121f, 0.6);
    const pants = this._mat(0x1d3557, 0.7);
    const skin = this._mat(0xffe1c4, 0.75);
    const hatMat = this._mat(0x1b1e26, 0.55);
    const gold = this._glowMat(0xffd700, 0.9);

    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.5), pants);
    legs.position.y = 0.45;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.05, 0.65), jacket);
    torso.position.y = 1.4;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.68), skin);
    head.position.y = 2.25;
    const shako = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.75, 8), hatMat);
    shako.position.y = 2.95;
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.14), gold);
    crest.position.set(0, 2.68, 0.36);

    g.add(legs, torso, head, shako, crest);
    return g;
  }

  _buildWinterRivals() {
    const specs = [
      {
        id: 'santa',
        name: 'SANTA CLAUS',
        role: 'NORTH POLE CEO',
        accent: '#e63946',
        accentHex: 0xe63946,
        compassIcon: '🎅',
        markerHeight: 3.9,
        home: new THREE.Vector3(-1.4, 0, -47),
        turfRadius: 16,
        mesh: this._buildSantaMesh(),
        canFlyChase: false,
        canThrow: true,
        quotes: {
          turf: [
            '"HO-HO-HOLD IT, SQUIRREL! NO RAIL-GRINDING ON THE REINDEER!"',
            '"STEP AWAY FROM THE SLEIGH, LITTLE MENACE! I CHECK MY LIST TWICE!"'
          ],
          scream: [
            '"DID YOU JUST SCREAM IN SANTA\'S BEARD?! STRAIGHT TO THE NAUGHTY LIST!!"',
            '"MY COOKIES!! THAT IS LIFETIME COAL FOR YOU, RODENT!!"'
          ],
          trick: [
            '"BACKFLIPS OVER MY SLEIGH?! THAT\'S COAL FOR LIFE!!"',
            '"SHOWBOATING AT THE NORTH POLE?! RUDOLPH, FETCH THE NAUGHTY STAMP!!"'
          ],
          steal: '"HEY!! DROP THAT GOLDEN TOY SACK THIS INSTANT!!"',
          parry: '"HO-HO-OW!! YOU RE-GIFTED MY OWN PRESENT BACK AT ME?!"',
          chase: [
            '"HO-HO-NO YOU DIDN\'T!! EAT GIFT-WRAPPED JUSTICE!!"',
            '"MERRY CHRISTMAS TO ALL, EXCEPT THIS ONE VERY SPECIFIC SQUIRREL!!"'
          ]
        }
      },
      {
        id: 'jingles',
        name: 'JINGLES',
        role: 'OVER-CAFFEINATED ELF',
        accent: '#2a9d8f',
        accentHex: 0x2a9d8f,
        compassIcon: '🧝',
        markerHeight: 3.1,
        home: new THREE.Vector3(21, 0, 28),
        turfRadius: 14,
        mesh: this._buildElfMesh(),
        canFlyChase: false,
        canThrow: true,
        quotes: {
          turf: [
            '"I\'VE HAD NINE PEPPERMINT ESPRESSOS AND I\'M WATCHING YOU!!"',
            '"DON\'T TOUCH THE MARSHMALLOWS!! I CAN HEAR COLORS RIGHT NOW!!"'
          ],
          scream: [
            '"SCREAMING?! IN MY HOT COCOA DISTRICT?! UNACCEPTABLE!!"',
            '"YOU SPILLED MY 10TH MOCHA!! ENGAGING HYPER-JINGLE MODE!!"'
          ],
          trick: [
            '"WHOA COOL FLIP — WAIT NO, GET OFF THE CAROUSEL!!"',
            '"STOP DOING 900s OVER THE GINGERBREAD STAND!!"'
          ],
          parry: '"WHOA!! NICE DEFLECT — MY BELL HAT IS RINGING!!"',
          chase: [
            '"HYPER-SPEED ELF PURSUIT ACTIVATED!!"',
            '"I HAVEN\'T BLINKED SINCE NOVEMBER AND I AM COMING FOR YOU!!"'
          ]
        }
      },
      {
        id: 'nutcracker',
        name: 'CAPTAIN NUTCRACKER',
        role: 'CLOCKTOWER COMMANDER',
        accent: '#ffd166',
        accentHex: 0xffd166,
        compassIcon: '💂',
        markerHeight: 3.6,
        home: new THREE.Vector3(52, 14.85, -35.4),
        turfRadius: 15,
        mesh: this._buildNutcrackerMesh(),
        canFlyChase: true,
        canThrow: true,
        quotes: {
          turf: [
            '"HALT! THIS CLOCKTOWER IS RESTRICTED HOLIDAY AIRSPACE!"',
            '"ATTENTION!! UNAUTHORIZED RODENT DETECTED IN SECTOR TANNENBAUM!"'
          ],
          scream: [
            '"INSUBORDINATION!! REPORT FOR IMMEDIATE NUT-CRACKING!!"',
            '"YOU DARE DISRUPT THE CHIME OF THE HOUR?!"'
          ],
          trick: [
            '"SHOWBOATING ABOVE THE CLOCK FACE?! PREPOSTEROUS!!"',
            '"UNSANCTIONED AERIAL ACROBATICS!! SCRAMBLE THE TOY SOLDIERS!!"'
          ],
          parry: '"CLANG!! DIRECT HIT TO THE SHAKO HAT!!"',
          chase: [
            '"DEPLOYING AERIAL MARCHING FORMATION!!"',
            '"BY ORDER OF THE SUGAR PLUM HIGH COMMAND, HALT!!"'
          ]
        }
      }
    ];

    for (let i = 0; i < specs.length; i++) {
      this.registerRival(specs[i]);
    }
  }

  /* =========================================================================
   * 3. SPLINE-PATROLLING HOLIDAY EXPRESS STEAM TRAIN (MOUNTAIN & VALLEY LOOP!)
   * ========================================================================= */
  _buildHolidayExpressTrain() {
    const root = new THREE.Group();
    const shell = new THREE.Group();
    root.add(shell);

    const crimson = this._mat(0xc1121f, 0.45, 0.2);
    const darkIron = this._mat(0x1f252e, 0.65, 0.4);
    const gold = this._glowMat(0xffd166, 0.85);
    const headlampMat = this._glowMat(0xfff5b8, 2.0);
    const winGlow = this._glowMat(0xffe184, 1.35);

    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 3.6, 10), crimson);
    boiler.rotation.x = Math.PI / 2;
    boiler.position.set(0, 1.5, 0.7);
    boiler.castShadow = true;
    shell.add(boiler);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 2.2), crimson);
    cab.position.set(0, 1.85, -1.9);
    cab.castShadow = true;
    shell.add(cab);

    const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 2.5), darkIron);
    cabRoof.position.set(0, 3.15, -1.9);
    shell.add(cabRoof);

    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.3, 1.35, 8), darkIron);
    stack.position.set(0, 2.85, 1.65);
    shell.add(stack);

    const headlamp = new THREE.Mesh(new THREE.SphereGeometry(0.38, 7, 7), headlampMat);
    headlamp.position.set(0, 1.75, 2.58);
    shell.add(headlamp);

    const cowcatcher = new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.1, 4), darkIron);
    cowcatcher.rotation.x = Math.PI / 2;
    cowcatcher.rotation.y = Math.PI / 4;
    cowcatcher.position.set(0, 0.58, 2.75);
    shell.add(cowcatcher);

    const coach = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.1, 4.4), this._mat(0x1b6b3a, 0.55));
    coach.position.set(0, 1.65, -5.8);
    coach.castShadow = true;
    shell.add(coach);

    const coachWin = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.72, 3.4), winGlow);
    coachWin.position.set(0, 1.85, -5.8);
    shell.add(coachWin);

    const coachRoof = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.26, 4.6), this._mat(0xf2f8ff, 0.9));
    coachRoof.position.set(0, 2.8, -5.8);
    shell.add(coachRoof);

    const wheels = [];
    const wheelGeo = this._trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 8));
    for (const wx of [-1.25, 1.25]) {
      for (const wz of [-7.0, -4.6, -1.8, 0.3, 1.7]) {
        const w = new THREE.Mesh(wheelGeo, gold);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.55, wz);
        root.add(w);
        wheels.push(w);
      }
    }

    const route = createPatrolRoute(TRAIN_PATROL_WAYPOINTS, {
      closed: true,
      tension: 0.44,
      getTerrainHeight: (x, z) => this._getTerrainY(x, z),
      yOffset: 0
    });

    const pos = new THREE.Vector3();
    const initPose = route.sample(0, pos, this._tanScratch);
    root.position.copy(pos);
    root.rotation.set(initPose.pitch, initPose.yaw, 0, 'YXZ');
    this._addToScene(root);

    const coachPos = new THREE.Vector3(
      pos.x - this._tanScratch.x * 5.8,
      this._getTerrainY(pos.x - this._tanScratch.x * 5.8, pos.z - this._tanScratch.z * 5.8),
      pos.z - this._tanScratch.z * 5.8
    );

    this.train = {
      root,
      shell,
      wheels,
      route,
      pos,
      coachPos,
      progress: 0,
      speed: 12.2, // meters per second along the Alpine railway!
      hitCooldown: 0,
      squish: 0,
      squishVel: 0,
      steamTimer: 0
    };

    this._trainCompassEntry = {
      id: 'holiday_train',
      icon: '🚂',
      color: '#ffd166',
      pos,
      chasing: false,
      annoyed: false,
      clampAtEdges: false
    };
    this._rebuildCompassCache();
  }

  /* =========================================================================
   * 4. 14 STROLLING BUNDLED-UP PARK GUESTS WITH HOT COCOA
   * ========================================================================= */
  _buildStrollingGuests() {
    const skinMat = this._mat(0xffd6b3, 0.8);
    const pantsMat = this._mat(0x283344, 0.88);
    const cupMat = this._mat(0xffffff, 0.6);
    const pomMat = this._mat(0xffffff, 0.9);

    const legsGeo = this._trackGeo(new THREE.BoxGeometry(0.36, 0.55, 0.28));
    const coatGeo = this._trackGeo(new THREE.CylinderGeometry(0.32, 0.44, 1.05, 7));
    const headGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.28, 0));
    const hatGeo = this._trackGeo(new THREE.ConeGeometry(0.3, 0.36, 7));
    const pomGeo = this._trackGeo(new THREE.SphereGeometry(0.09, 5, 5));
    const cupGeo = this._trackGeo(new THREE.CylinderGeometry(0.09, 0.07, 0.22, 6));

    const paths = [
      { cx: 0, cz: 0, r: 17.5 },
      { cx: -32, cz: 22, r: 12.0 },
      { cx: 28, cz: 14, r: 13.5 },
      { cx: 0, cz: -32, r: 11.5 }
    ];

    for (let i = 0; i < 14; i++) {
      const p = paths[i % paths.length];
      const g = new THREE.Group();

      const coatCol = GUEST_COAT_COLORS[i % GUEST_COAT_COLORS.length];
      const legs = new THREE.Mesh(legsGeo, pantsMat);
      legs.position.y = 0.28;
      const coat = new THREE.Mesh(coatGeo, this._mat(coatCol, 0.78));
      coat.position.y = 0.96;
      coat.castShadow = true;
      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.66;
      const beanie = new THREE.Mesh(hatGeo, this._mat(GUEST_COAT_COLORS[(i + 3) % GUEST_COAT_COLORS.length], 0.8));
      beanie.position.y = 1.98;
      const pom = new THREE.Mesh(pomGeo, pomMat);
      pom.position.y = 2.18;

      const cocoa = new THREE.Mesh(cupGeo, cupMat);
      cocoa.position.set(0.38, 1.15, 0.25);

      g.add(legs, coat, head, beanie, pom, cocoa);

      const angle = (i / 14) * Math.PI * 2;
      const rad = p.r + (i % 3) * 2.0;
      const gx = p.cx + Math.cos(angle) * rad;
      const gz = p.cz + Math.sin(angle) * rad;
      const gy = this._getTerrainY(gx, gz);
      g.position.set(gx, gy, gz);
      this._addToScene(g);

      this.guests.push({
        id: i,
        mesh: g,
        cocoa,
        cx: p.cx,
        cz: p.cz,
        r: rad,
        angle,
        speed: (i % 2 === 0 ? 1 : -1) * (0.14 + (i % 4) * 0.03),
        panicTimer: 0,
        hopPhase: Math.random() * Math.PI * 2,
        pos: new THREE.Vector3(gx, gy, gz)
      });
    }
  }

  /* =========================================================================
   * 5. WINTER CHAOS PROPS (COCOA MUGS, GINGERBREAD, SNOWMEN, WREATHS, GIFTS)
   * ========================================================================= */
  registerProp(mesh, pos, opts = {}) {
    const homeRotY = Number(opts.homeRotY) || 0;
    const radius = opts.radius ?? 0.35;
    const category = opts.category || 'misc';

    mesh.position.copy(pos);
    if (homeRotY) mesh.rotation.y = homeRotY;
    this._addToScene(mesh);

    const prop = {
      id: this._nextPropId++,
      mesh,
      pos: pos.clone(),
      homePos: pos.clone(),
      homeRotY,
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      radius,
      restOffset: opts.restOffset ?? radius,
      label: opts.label || 'FESTIVE SMASH',
      points: opts.points ?? 120,
      category,
      hanging: Boolean(opts.hanging),
      homeHanging: Boolean(opts.hanging),
      swayPhase: Math.random() * Math.PI * 2,
      particleColor: opts.particleColor ?? (PROP_PARTICLE_COLORS[category] || 0xfff35c),
      awake: false,
      hitCooldown: 0
    };
    this.props.push(prop);
    return prop;
  }

  _registerProp(mesh, pos, radius, label, points, category, hanging = false, homeRotY = 0, restOffset = null) {
    return this.registerProp(mesh, pos, {
      radius,
      restOffset: restOffset !== null ? restOffset : radius,
      label,
      points,
      category,
      hanging,
      homeRotY
    });
  }

  _buildWinterChaosProps() {
    const mugRed = this._mat(0xd62828, 0.45);
    const mugGreen = this._mat(0x2a9d8f, 0.45);
    const cocoaTop = this._mat(0x5c3218, 0.7);
    const plateMat = this._mat(0xfafafa, 0.55);
    const gingerMat = this._mat(0xb86f34, 0.85);
    const mugGeo = this._trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.34, 7));
    const foamGeo = this._trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 7));
    const plateGeo = this._trackGeo(new THREE.CylinderGeometry(0.32, 0.25, 0.06, 8));
    const cookieGeo = this._trackGeo(new THREE.BoxGeometry(0.34, 0.08, 0.4));

    for (let t = 0; t < this.world.picnicTables.length; t++) {
      const tbl = this.world.picnicTables[t];
      const rot = tbl.rot || 0;
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      const toWorld = (lx, y, lz) => new THREE.Vector3(
        tbl.x + lx * cos + lz * sin,
        y,
        tbl.z - lx * sin + lz * cos
      );

      for (let i = 0; i < 3; i++) {
        const mugGroup = new THREE.Group();
        const mug = new THREE.Mesh(mugGeo, i % 2 === 0 ? mugRed : mugGreen);
        mug.castShadow = true;
        const foam = new THREE.Mesh(foamGeo, cocoaTop);
        foam.position.y = 0.17;
        mugGroup.add(mug, foam);
        this._registerProp(
          mugGroup,
          toWorld((i - 1) * 1.15, tbl.y + 0.18, i % 2 ? 0.45 : -0.45),
          0.22,
          'HOT COCOA SPILL',
          120,
          'cocoa',
          false,
          0,
          0.16
        );
      }

      for (let j = 0; j < 2; j++) {
        const lx = j === 0 ? -0.65 : 0.65;
        const lz = j === 0 ? -0.15 : 0.2;
        const pl = new THREE.Mesh(plateGeo, plateMat);
        pl.castShadow = true;
        this._registerProp(pl, toWorld(lx, tbl.y + 0.05, lz), 0.3, 'GINGERBREAD SMASH', 130, 'cocoa', false, 0, 0.06);

        const cookie = new THREE.Mesh(cookieGeo, gingerMat);
        cookie.castShadow = true;
        this._registerProp(cookie, toWorld(lx, tbl.y + 0.12, lz), 0.24, 'COOKIE CHAOS', 150, 'cocoa', false, rot, 0.1);
      }
    }

    const snowMat = this._mat(0xf5fbff, 0.9);
    const carrotMat = this._mat(0xff6b35, 0.7);
    const hatMat = this._mat(0x1f252e, 0.75);
    const scarfColors = [0xd62828, 0x1982c4, 0x2a9d8f, 0xffba08];
    const botGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.42, 1));
    const midGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.32, 1));
    const headGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.24, 1));
    const noseGeo = this._trackGeo(new THREE.ConeGeometry(0.055, 0.26, 5));
    const scarfGeo = this._trackGeo(new THREE.TorusGeometry(0.24, 0.07, 5, 10));
    const hatBrimGeo = this._trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 8));
    const hatTopGeo = this._trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.32, 8));

    for (let i = 0; i < this.world.gnomeSpots.length; i++) {
      const spot = this.world.gnomeSpots[i];
      const g = new THREE.Group();
      const bot = new THREE.Mesh(botGeo, snowMat);
      bot.position.y = 0.38;
      bot.castShadow = true;
      const mid = new THREE.Mesh(midGeo, snowMat);
      mid.position.y = 0.88;
      mid.castShadow = true;
      const head = new THREE.Mesh(headGeo, snowMat);
      head.position.y = 1.3;
      const nose = new THREE.Mesh(noseGeo, carrotMat);
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, 1.3, 0.28);
      const scarf = new THREE.Mesh(scarfGeo, this._mat(scarfColors[i % scarfColors.length], 0.75));
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 1.1;
      const brim = new THREE.Mesh(hatBrimGeo, hatMat);
      brim.position.y = 1.52;
      const top = new THREE.Mesh(hatTopGeo, hatMat);
      top.position.y = 1.7;

      g.add(bot, mid, head, nose, scarf, brim, top);
      const surfY = this._getSurfaceY(spot.x, spot.z, this._getTerrainY(spot.x, spot.z) + 2.5);
      this._registerProp(g, new THREE.Vector3(spot.x, surfY + 0.02, spot.z), 0.52, 'SNOWMAN PUNT', 180, 'snowman', false, 0, 0.24);
    }

    const wreathGeo = this._trackGeo(new THREE.TorusGeometry(0.48, 0.14, 6, 12));
    const wreathMat = this._mat(0x1f7a44, 0.78);
    const bowGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.18, 0));
    const bowMat = this._glowMat(0xff4d6d, 0.9);

    for (let i = 0; i < this.world.feederHooks.length; i++) {
      const h = this.world.feederHooks[i];
      const g = new THREE.Group();
      const ring = new THREE.Mesh(wreathGeo, wreathMat);
      ring.castShadow = true;
      const bow = new THREE.Mesh(bowGeo, bowMat);
      bow.position.y = -0.46;
      g.add(ring, bow);
      this._registerProp(g, new THREE.Vector3(h.x, h.y, h.z), 0.55, 'WREATH SMASH', 220, 'wreath', true, 0, 0.4);
    }

    const giftGeo = this._trackGeo(new THREE.BoxGeometry(0.54, 0.54, 0.54));
    const giftColors = [0xd62828, 0x2a9d8f, 0xffba08, 0x9b5de5, 0x38e8ff];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = i < 10 ? 9.5 : 28.0;
      const gx = Math.cos(a) * r;
      const gz = Math.sin(a) * r;
      const surfY = this._getSurfaceY(gx, gz, this._getTerrainY(gx, gz) + 2.5);
      const box = new THREE.Mesh(giftGeo, this._mat(giftColors[i % giftColors.length], 0.5));
      box.castShadow = true;
      this._registerProp(
        box,
        new THREE.Vector3(gx, surfY + 0.28, gz),
        0.34,
        'PRESENT SCATTER',
        100,
        'gift',
        false,
        0,
        0.28
      );
    }
  }

  /* =========================================================================
   * 6. TERRAIN-PLANTED SNOW-CANNON UPDRAFTS & FESTIVE STAR BOOST RINGS
   * ========================================================================= */
  addUpdraft(cfg) {
    if (!this._updraftGeos) {
      this._updraftGeos = {
        base: this._trackGeo(new THREE.CylinderGeometry(0.95, 1.15, 0.9, 9)),
        barrel: this._trackGeo(new THREE.CylinderGeometry(0.76, 0.55, 1.35, 10)),
        flake: this._trackGeo(new THREE.OctahedronGeometry(0.24, 0)),
        rings: [
          this._trackGeo(new THREE.TorusGeometry(2.2, 0.08, 5, 18)),
          this._trackGeo(new THREE.TorusGeometry(2.75, 0.08, 5, 18)),
          this._trackGeo(new THREE.TorusGeometry(3.3, 0.08, 5, 18))
        ]
      };
    }

    const gy = Number.isFinite(cfg.baseY) ? cfg.baseY : this._getTerrainY(cfg.x, cfg.z);
    const cannonBlue = this._mat(0x1982c4, 0.45, 0.3);
    const nozzleWhite = this._mat(0xeef6ff, 0.55, 0.2);
    const flakeColors = [0xffffff, 0xb8f5ff, 0x38e8ff, 0xffe066];

    const root = new THREE.Group();
    root.position.set(cfg.x, gy, cfg.z);

    const base = new THREE.Mesh(this._updraftGeos.base, cannonBlue);
    base.position.y = 0.45;
    base.castShadow = true;
    root.add(base);

    const barrel = new THREE.Mesh(this._updraftGeos.barrel, nozzleWhite);
    barrel.position.y = 1.35;
    barrel.castShadow = true;
    root.add(barrel);

    const rings = [];
    for (let r = 0; r < 3; r++) {
      const ring = new THREE.Mesh(
        this._updraftGeos.rings[r],
        new THREE.MeshBasicMaterial({ color: 0xb8f5ff, transparent: true, opacity: 0.6 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.2 + r * 6.0;
      root.add(ring);
      rings.push({ mesh: ring, offset: r * 0.33 });
    }

    const flakes = [];
    for (let i = 0; i < 16; i++) {
      const fl = new THREE.Mesh(this._updraftGeos.flake, this._glowMat(flakeColors[i % flakeColors.length], 0.8));
      root.add(fl);
      flakes.push({
        mesh: fl,
        phase: (i / 16) * Math.PI * 2,
        heightFrac: Math.random(),
        radius: 1.1 + (i % 4) * 0.58,
        speed: 0.34 + (i % 3) * 0.09
      });
    }

    this._addToScene(root);
    const entry = {
      root,
      x: cfg.x,
      z: cfg.z,
      baseY: gy,
      radius: cfg.radius ?? 4.5,
      height: cfg.height ?? 25,
      rings,
      flakes,
      boostCooldown: 0
    };
    this.updrafts.push(entry);
    return entry;
  }

  _buildSnowCannonUpdrafts() {
    const spots = [
      { x:  -36, z:  -26, height: 25 }, // Ferris Wheel & Skyride launch
      { x:  -32, z:   34, height: 24 }, // Bavaria Village thermal
      { x:   46, z:  -12, height: 25 }, // Coaster Station & Clocktower launch
      { x: -108, z: -104, height: 26 }, // NW Gingerbread Mountain ascent thermal!
      { x:  -42, z:  118, height: 30 }, // Frozen Rhine Gorge canyon-escape thermal!
      { x:   18, z:  -94, height: 28 }  // North Pole Olympic Ski-Jump Summit ascent thermal!
    ];

    for (let i = 0; i < spots.length; i++) {
      this.addUpdraft(spots[i]);
    }
  }

  addBoostRing(cfg) {
    if (!this._ringOuterGeo) {
      this._ringOuterGeo = this._trackGeo(new THREE.TorusGeometry(2.4, 0.18, 8, 26));
      this._ringInnerGeo = this._trackGeo(new THREE.TorusGeometry(1.95, 0.06, 6, 22));
    }

    const group = new THREE.Group();
    group.position.set(cfg.x, cfg.y, cfg.z);
    group.rotation.y = cfg.yaw || 0;

    const colorHex = cfg.color ?? (this.boostRings.length % 2 === 0 ? 0xffd166 : 0x38e8ff);
    const outerMat = this._glowMat(colorHex, 1.05);
    const innerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });

    const outer = new THREE.Mesh(this._ringOuterGeo, outerMat);
    const inner = new THREE.Mesh(this._ringInnerGeo, innerMat);
    group.add(outer, inner);
    this._addToScene(group);

    const entry = {
      group,
      inner,
      outerMat,
      innerMat,
      baseY: cfg.y,
      radius: cfg.radius ?? 2.75,
      cooldown: 0,
      phase: Math.random() * Math.PI * 2
    };
    this.boostRings.push(entry);
    return entry;
  }

  _buildFestiveBoostRings() {
    const dropAnchor = this.world && this.world.landmarks && this.world.landmarks.dropTower;
    const dropX = dropAnchor ? dropAnchor.x : 52;
    const dropZ = dropAnchor ? dropAnchor.z : 58;

    const configs = [
      { x:    0,   y: 15.5, z:   14,   yaw: 0.0 },        // South O' Tannenbaum approach
      { x:   34,   y: 15.5, z:   24,   yaw: -0.5 },       // Above Grand Carousel Canopy
      { x:  -36,   y: 18.0, z:   -6,   yaw: Math.PI / 2 },// Between Ferris Wheel & Bavaria
      { x:  dropX, y: 20.5, z:  dropZ, yaw: 0.4 },        // Above Frostbite Drop Tower
      { x:    0,   y: 22.0, z:  -88,   yaw: 0.0 },        // Olympic Ski-Jump midair glide hoop!
      { x:  -14,   y: 11.5, z:  114,   yaw: 0.16 },       // Above Grand Arched Rhine Bridge!
      { x:   96,   y: 15.0, z:   16,   yaw: Math.PI / 2 } // East Glacier Ski Lodge slalom jump!
    ];

    for (let i = 0; i < configs.length; i++) {
      this.addBoostRing(configs[i]);
    }
  }

  /* =========================================================================
   * 7. FESTIVE "S - N - O - W" LETTER HUNT
   * ========================================================================= */
  _createBlockLetterMesh(char) {
    const group = new THREE.Group();
    if (!this._snowLetterMat) {
      this._snowLetterMat = new THREE.MeshStandardMaterial({
        color: 0x7ee8fa,
        emissive: new THREE.Color(0x00b4d8),
        emissiveIntensity: 0.72,
        roughness: 0.18,
        metalness: 0.65,
        flatShading: true
      });
      this._letterHaloGeo = this._trackGeo(new THREE.TorusGeometry(1.25, 0.06, 6, 20));
      this._letterHaloMat = new THREE.MeshBasicMaterial({ color: 0xfff35c, transparent: true, opacity: 0.72 });
    }

    const addBar = (w, h, x, y, rotZ = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.36), this._snowLetterMat);
      m.position.set(x, y, 0);
      m.rotation.z = rotZ;
      m.castShadow = true;
      group.add(m);
    };

    if (char === 'S') {
      addBar(1.24, 0.3, 0,  0.68);
      addBar(1.24, 0.3, 0,  0.0);
      addBar(1.24, 0.3, 0, -0.68);
      addBar(0.3, 0.76, -0.47,  0.34);
      addBar(0.3, 0.76,  0.47, -0.34);
    } else if (char === 'N') {
      addBar(0.32, 1.65, -0.52, 0);
      addBar(0.32, 1.65,  0.52, 0);
      addBar(0.30, 1.85,  0.0,  0, 0.56);
    } else if (char === 'O') {
      addBar(0.32, 1.55, -0.52, 0);
      addBar(0.32, 1.55,  0.52, 0);
      addBar(1.36, 0.32,  0.0,  0.66);
      addBar(1.36, 0.32,  0.0, -0.66);
    } else if (char === 'W') {
      addBar(0.28, 1.65, -0.64, 0, 0.12);
      addBar(0.28, 1.65,  0.64, 0, -0.12);
      addBar(0.26, 1.05, -0.22, -0.26, -0.28);
      addBar(0.26, 1.05,  0.22, -0.26,  0.28);
    }

    const ring = new THREE.Mesh(this._letterHaloGeo, this._letterHaloMat);
    group.add(ring);
    return group;
  }

  _buildSNOWLetters() {
    const posS = new THREE.Vector3(0.4, 5.1, -26);

    const garland = this.splines.garlandSplines && this.splines.garlandSplines[0];
    const posN = garland
      ? garland.curve.getPointAt(0.5).clone().add(new THREE.Vector3(0, 1.25, 0))
      : new THREE.Vector3(-24, 11.5, -40);

    const sky = this.splines.skyrideSplines && this.splines.skyrideSplines[0];
    const posO = sky
      ? sky.curve.getPointAt(0.5).clone().add(new THREE.Vector3(0, 1.3, 0))
      : new THREE.Vector3(0, 15.5, 6);

    const loop = this.splines.perimeterLoopSpline;
    const posW = loop
      ? loop.curve.getPointAt(0.25).clone().add(new THREE.Vector3(0, 1.35, 0))
      : new THREE.Vector3(0, 30.5, -114);

    for (const [char, pos] of [['S', posS], ['N', posN], ['O', posO], ['W', posW]]) {
      const mesh = this._createBlockLetterMesh(char);
      mesh.position.copy(pos);
      this._addToScene(mesh);
      this.letters.push({
        char,
        mesh,
        baseY: pos.y,
        phase: Math.random() * Math.PI * 2,
        collected: false
      });
    }
  }

  /* =========================================================================
   * DRAMA, PARRY & CHAOS BLAST HANDLERS
   * ========================================================================= */
  _pickQuote(rival, quoteKey) {
    const entry = rival.quotes && rival.quotes[quoteKey];
    if (!entry) return null;
    if (typeof entry === 'string') return entry;
    if (!Array.isArray(entry) || entry.length === 0) return null;
    if (entry.length === 1) return entry[0];

    const cacheKey = `${rival.id}:${quoteKey}`;
    const prevIdx = this._lastQuoteIdx.get(cacheKey) ?? -1;
    let idx = Math.floor(Math.random() * entry.length);
    if (idx === prevIdx) idx = (idx + 1) % entry.length;
    this._lastQuoteIdx.set(cacheKey, idx);
    return entry[idx];
  }

  _speak(rival, quoteKey, force = false) {
    if (!force && (rival.dialogCooldown > 0 || this.toastCooldown > 0)) return;
    const quote = this._pickQuote(rival, quoteKey);
    if (!quote) return;
    rival.dialogCooldown = 5.5;
    this.toastCooldown = 2.6;
    this.hud.showDramaToast(rival.id, rival.name, rival.role, quote, rival.accent);
    this.sound.playDramaStinger();
  }

  _addPettiness(rival, amount) {
    const wasChasing = rival.chasing;
    rival.pettiness = Math.min(1, rival.pettiness + amount);
    if (rival.pettiness >= 1 && !wasChasing) {
      rival.chasing = true;
      rival.chaseTimer = 16.0;
      this._speak(rival, 'chase', true);
      if (this.juice) this.juice.spawnComicText('NAUGHTY LIST 2×!!', '#ff4d6d');
      if (this.bus) this.bus.emit('drama:chaseStart', { rivalId: rival.id, name: rival.name });
    }
  }

  _completeGoal(goalId) {
    const g = this._goalById.get(goalId);
    if (!g || g.done) return;
    g.done = true;
    this.tricks.addBonusScore(g.bonus);
    this.hud.showGoalComplete(g.title, g.bonus);
    this.sound.playGoalFanfare();
    if (this.juice) this.juice.spawnComicText('FESTIVE LEGEND!', '#7ee8fa');
    if (this.bus) this.bus.emit('goal:completed', { id: g.id, title: g.title, bonus: g.bonus });
  }

  _checkNaughtyGoal() {
    const g = this._goalById.get('naughty');
    if (!g || g.done) return;
    if (this.santaScreamedAt && this.toySackStolen) {
      this._completeGoal('naughty');
    } else if (this.santaScreamedAt) {
      g.progressText = "Screamed! Now steal Santa's Golden Toy Sack!";
      if (this.bus) this.bus.emit('goals:dirty', {});
    } else if (this.toySackStolen) {
      g.progressText = 'Toy Sack stolen! Now scream (E) at Santa!';
      if (this.bus) this.bus.emit('goals:dirty', {});
    }
  }

  _onCocoaPropHit(propId) {
    const g = this._goalById.get('cocoa');
    if (!g || g.done) return;
    this.cocoaKnockedThisCombo.add(propId);
    const count = this.cocoaKnockedThisCombo.size;
    g.progressText = `Knock 8 market cocoa/gingerbread items in 1 combo (${count}/8)`;

    const jingles = this._rivalById.get('jingles');
    if (jingles) this._addPettiness(jingles, 0.16);

    if (count >= 8) this._completeGoal('cocoa');
    else if (this.bus) this.bus.emit('goals:dirty', {});
  }

  _startleGuest(guest) {
    if (guest.panicTimer > 0.4) return;
    guest.panicTimer = 3.2;
    guest.cocoa.visible = false;

    this._v1.set(guest.pos.x, guest.pos.y + 1.4, guest.pos.z);
    this.world.spawnParticles(this._v1, 8, 0x7c4a26, 5.2, 0.45, 0.75);
    this.tricks.addChaosBonus('SCARED A TOURIST', 160);
    this.sound.playChaosPop();

    if (this.guestToastCooldown <= 0 && this.toastCooldown <= 0) {
      this.guestToastCooldown = 7.0;
      this.toastCooldown = 2.4;
      const q = GUEST_QUOTES[guest.id % GUEST_QUOTES.length];
      this.hud.showDramaToast('guest', 'PARK TOURIST', 'CHRISTMAS TOWN VISITOR', q, '#38e8ff');
    }

    const goal = this._goalById.get('tourists');
    if (goal && !goal.done) {
      this.startledGuests.add(guest.id);
      const c = this.startledGuests.size;
      goal.progressText = `Startle 6 strolling park guests (${c}/6)`;
      if (c >= 6) this._completeGoal('tourists');
      else if (this.bus) this.bus.emit('goals:dirty', {});
    }
  }

  blastArea(origin, radius = 16.0, opts = {}) {
    const rSq = radius * radius;
    const power = opts.power ?? 16.0;
    const upPower = opts.upPower ?? 11.5;
    const awardBonus = Boolean(opts.awardBonus);
    let blasted = 0;

    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (p.hitCooldown > 0) continue;

      const dx = p.pos.x - origin.x;
      if (Math.abs(dx) > radius) continue;
      const dz = p.pos.z - origin.z;
      if (Math.abs(dz) > radius) continue;
      const dSq = dx * dx + dz * dz;
      if (dSq < rSq) {
        const dist = Math.max(0.5, Math.sqrt(dSq));
        p.hanging = false;
        p.awake = true;
        p.hitCooldown = 0.35;
        p.vel.set((dx / dist) * power, upPower + Math.random() * 5.0, (dz / dist) * power);
        p.angVel.set((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 22);
        blasted += 1;

        if (awardBonus) {
          if (p.category === 'cocoa') this._onCocoaPropHit(p.id);
          this._emitPropSmashed(p, p.label, p.points);
        }
      }
    }

    if (awardBonus && blasted > 0) {
      this.tricks.addChaosBonus(`HOLIDAY BLAST ×${blasted}`, Math.min(600, blasted * 90));
      this.sound.playChaosPop();
    }
  }

  _onPlayerScream(pos, radius = 12.5) {
    const rivalRad = Math.max(14.5, Number(radius) || 14.5);
    const rivalRadSq = rivalRad * rivalRad;

    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      if (r.pos.distanceToSquared(pos) < rivalRadSq) {
        this._addPettiness(r, 0.55);
        this._speak(r, 'scream', true);
        if (r.id === 'santa') {
          this.santaScreamedAt = true;
          this._checkNaughtyGoal();
        }
      }
    }

    let deflected = 0;
    const parryRad = Math.max(10.5, rivalRad * 0.78);
    const parryRadSq = parryRad * parryRad;
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p.deflected) continue;
      if (p.mesh.position.distanceToSquared(pos) <= parryRadSq) {
        p.deflected = true;
        p.life = 2.4;
        p.mesh.material = this._deflectMat;

        const thrower = p.ownerId ? this._rivalById.get(p.ownerId) : null;
        if (thrower) {
          this._v1.copy(thrower.pos).sub(p.mesh.position);
          this._v1.y += 1.4;
          if (this._v1.lengthSq() > 0.01) {
            this._v1.normalize().multiplyScalar(28.0);
            p.vel.copy(this._v1);
            p.vel.y += 4.5;
          }
        } else {
          p.vel.multiplyScalar(-1.35);
          p.vel.y = Math.max(p.vel.y, 7.5);
        }
        deflected += 1;
      }
    }

    if (deflected > 0) {
      this.tricks.addTrick('GIFT PARRY', 450 * deflected, true, true);
      if (typeof this.sound.playParry === 'function') this.sound.playParry();
      else this.sound.playGrindSnap();
      this.world.spawnParticles(pos, 14, 0x38e8ff, 8.0, 0.45, 0.95);
      if (this.juice) {
        this.juice.triggerHitStop(0.04);
        this.juice.addScreenShake(0.24);
        this.juice.spawnComicText('RE-GIFTED!!', '#38e8ff');
      }
      if (this.bus) this.bus.emit('drama:deflect', { count: deflected });
    }

    const rSq = radius * radius;
    for (let i = 0; i < this.guests.length; i++) {
      if (this.guests[i].pos.distanceToSquared(pos) < rSq) {
        this._startleGuest(this.guests[i]);
      }
    }

    let blasted = 0;
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (p.hitCooldown > 0) continue;

      const dx = p.pos.x - pos.x;
      if (Math.abs(dx) > radius) continue;
      const dz = p.pos.z - pos.z;
      if (Math.abs(dz) > radius) continue;
      const dy = p.pos.y - pos.y;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < rSq) {
        const dist = Math.max(0.4, Math.sqrt(dSq));
        const power = (1 - dist / radius) * 18 + 7;
        p.hanging = false;
        p.awake = true;
        p.hitCooldown = 0.35;
        p.vel.set((dx / dist) * power, 6.5 + Math.random() * 6.5, (dz / dist) * power);
        p.angVel.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 18);
        blasted += 1;
        if (p.category === 'cocoa') this._onCocoaPropHit(p.id);
        this._emitPropSmashed(p, p.label, p.points);
      }
    }
    if (blasted > 0) {
      this.tricks.addChaosBonus(`FESTIVE SCREAM ×${blasted}`, Math.min(600, blasted * 90));
      this.sound.playChaosPop();
    }
  }

  _onAirTrick(pos) {
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      const dx = pos.x - r.pos.x;
      const dz = pos.z - r.pos.z;
      const above = pos.y - r.pos.y;
      if (dx * dx + dz * dz < 110.25 && above > 1.2 && above < 13.0) {
        this._addPettiness(r, 0.45);
        this._speak(r, 'trick', false);
        this.tricks.addTrick(`DISRESPECTED ${r.name.split(' ')[0]}`, 400, false, false);
        if (this.juice) this.juice.spawnComicText('NAUGHTY!!', '#ff4d6d');
      }
    }
  }

  _spawnRivalGift(owner, targetPos) {
    const mesh = new THREE.Mesh(this._projGeo, this._projMat);
    mesh.position.copy(owner.pos);
    mesh.position.y += 1.5;
    this.scene.add(mesh);

    this._v1.copy(targetPos).sub(mesh.position);
    const flightTime = THREE.MathUtils.clamp(this._v1.length() / 24, 0.45, 1.3);
    const vel = new THREE.Vector3(
      this._v1.x / flightTime,
      (this._v1.y + 0.5 * 22 * flightTime * flightTime) / flightTime,
      this._v1.z / flightTime
    );
    this.projectiles.push({
      mesh,
      vel,
      life: 3.0,
      ownerId: owner.id,
      deflected: false
    });
  }

  /* =========================================================================
   * EXPANSION MANAGER HOOKS (ZERO-GC)
   * ========================================================================= */
  getGoals() {
    return this.goals;
  }

  getCompassTargets() {
    for (let i = 0; i < this._compassCache.length; i++) {
      const entry = this._compassCache[i];
      const r = entry._rivalRef;
      if (!r) continue;
      entry.chasing = r.chasing;
      entry.annoyed = !r.chasing && r.pettiness >= 0.25;
      entry.clampAtEdges = r.chasing;
    }
    return this._compassCache;
  }

  getHeatInfo() {
    let maxHeat = 0;
    let hottest = null;
    let anyChasing = false;
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      if (r.chasing) anyChasing = true;
      if (r.pettiness > maxHeat) {
        maxHeat = r.pettiness;
        hottest = r;
      }
    }
    this._heatCache.maxHeat = maxHeat;
    this._heatCache.chaseActive = anyChasing;
    this._heatCache.rivalName = hottest ? hottest.name.split(' ')[0] : 'SANTA';
    return this._heatCache;
  }

  /* =========================================================================
   * PER-FRAME SIMULATION
   * ========================================================================= */
  update(dt, ctx) {
    const squirrel = ctx.squirrel;
    this.time += dt;
    this.toastCooldown = Math.max(0, this.toastCooldown - dt);
    this.guestToastCooldown = Math.max(0, this.guestToastCooldown - dt);
    this._dominoBonusCooldown = Math.max(0, this._dominoBonusCooldown - dt);

    if (this.rudolphNose) {
      this.rudolphNose.scale.setScalar(1.0 + Math.sin(this.time * 6.0) * 0.16);
    }

    this._updateToySackAndLava(dt, squirrel);
    this._updateRivals(dt, squirrel);
    if (this.trainEnabled) this._updateTrain(dt, squirrel);
    this._updateGuests(dt, squirrel);
    this._updateProps(dt, squirrel);
    this._updateUpdrafts(dt, squirrel);
    this._updateBoostRings(dt, squirrel);
    this._updateSNOWLetters(dt, squirrel);
  }

  _updateToySackAndLava(dt, squirrel) {
    const sqPos = squirrel.position;

    if (this.toySack && !this.toySackStolen) {
      this.toySack.rotation.y += 2.2 * dt;
      this.toySack.position.y = this.toySackPos.y + Math.sin(this.time * 3.4) * 0.16;
      if (sqPos.distanceToSquared(this.toySackPos) < 5.29) {
        this.toySackStolen = true;
        this.toySack.visible = false;
        this.sound.playAcornPickup();
        if (typeof this.sound.playSleighChime === 'function') this.sound.playSleighChime();
        this.world.spawnParticles(this.toySackPos, 20, 0xffd700, 8.0, 0.65, 1.2);
        this.tricks.addTrick("SANTA'S GOLDEN TOY SACK", 650, true, true);
        if (this.juice) this.juice.spawnComicText('TOY HEIST!!', '#ffd700');
        const santa = this._rivalById.get('santa');
        if (santa) {
          this._addPettiness(santa, 1.0);
          this._speak(santa, 'steal', true);
        }
        this._checkNaughtyGoal();
      }
    }

    const lavaGoal = this._goalById.get('snowlava');
    if (lavaGoal && !lavaGoal.done) {
      const onSnow = typeof squirrel.isTouchingTerrain === 'function'
        ? squirrel.isTouchingTerrain(0.35)
        : (squirrel.grounded && Math.abs(sqPos.y - this._getTerrainY(sqPos.x, sqPos.z)) < 0.35);
      if (onSnow) {
        if (this.lavaTimer !== 0 || this.lavaGrinds !== 0) {
          this.lavaTimer = 0;
          this.lavaGrinds = 0;
          this.lastLavaSplineId = -1;
          this._lastLavaTenth = -1;
          lavaGoal.progressText = 'Off the snow 20s + 3 grinds (0.0s • 0/3)';
        }
      } else {
        this.lavaTimer += dt;
        if (this.lavaTimer >= 20.0 && this.lavaGrinds >= 3) {
          this._completeGoal('snowlava');
        } else {
          const tenth = Math.floor(this.lavaTimer * 10);
          if (tenth !== this._lastLavaTenth) {
            this._lastLavaTenth = tenth;
            lavaGoal.progressText = `Off the snow 20s + 3 grinds (${this.lavaTimer.toFixed(1)}s • ${Math.min(3, this.lavaGrinds)}/3)`;
          }
        }
      }
    }
  }

  _updateRivals(dt, squirrel) {
    const sqPos = squirrel.position;
    const bounds = getWorldBounds(this.world, 1.5, this._boundsScratch);
    let anyChasing = false;

    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      r.dialogCooldown = Math.max(0, r.dialogCooldown - dt);
      if (r.stunTimer > 0) r.stunTimer = Math.max(0, r.stunTimer - dt);

      const dist = r.pos.distanceTo(sqPos);

      if (dist < r.turfRadius) {
        if (!r.turfGreeted) {
          r.turfGreeted = true;
          this._speak(r, 'turf', false);
        }
        this._addPettiness(r, dt * 0.05);
      } else if (!r.chasing) {
        r.pettiness = Math.max(0, r.pettiness - dt * 0.045);
      }

      if (r.chasing) {
        anyChasing = true;
        r.chaseTimer -= dt;
        r.pettiness = Math.max(0.15, r.chaseTimer / 16.0);
        if (r.chaseTimer <= 0) {
          r.chasing = false;
          r.pettiness = 0;
          if (this.bus) this.bus.emit('drama:chaseEnd', { rivalId: r.id });
        }
      }

      if (r.stunTimer > 0) {
        r.mesh.rotation.y += 14.0 * dt;
      } else if (r.chasing) {
        const chaseSpeed = r.canFlyChase ? 13.5 : (r.id === 'jingles' ? 11.4 : 10.2);
        const dx = sqPos.x - r.pos.x;
        const dz = sqPos.z - r.pos.z;
        const horizDist = Math.hypot(dx, dz);
        if (horizDist > 5.8) {
          r.pos.x = THREE.MathUtils.clamp(r.pos.x + (dx / horizDist) * chaseSpeed * dt, bounds.minX, bounds.maxX);
          r.pos.z = THREE.MathUtils.clamp(r.pos.z + (dz / horizDist) * chaseSpeed * dt, bounds.minZ, bounds.maxZ);
        }
        const groundY = this._getTerrainY(r.pos.x, r.pos.z);
        const targetY = r.canFlyChase ? Math.max(sqPos.y + 2.2, groundY + 5.0) : groundY;
        r.pos.y += (targetY - r.pos.y) * Math.min(1, dt * 8.0);
        r.mesh.rotation.y = Math.atan2(dx, dz);

        if (r.canThrow) {
          r.throwCooldown -= dt;
          if (r.throwCooldown <= 0 && dist < 36) {
            r.throwCooldown = 2.1;
            this._spawnRivalGift(r, sqPos);
          }
        }
      } else {
        r.pos.lerp(r.home, Math.min(1, dt * 2.2));
        r.mesh.rotation.y = Math.atan2(sqPos.x - r.pos.x, sqPos.z - r.pos.z);
      }

      const hopY = (!r.canFlyChase && r.chasing && r.stunTimer <= 0)
        ? Math.abs(Math.sin(this.time * (r.id === 'jingles' ? 17.0 : 10.0) + i)) * (r.id === 'jingles' ? 0.45 : 0.28)
        : 0;
      const hoverY = r.canFlyChase ? Math.sin(this.time * (r.chasing ? 7.0 : 4.0) + i) * 0.25 : 0;
      r.mesh.position.set(r.pos.x, r.pos.y + hopY + hoverY, r.pos.z);

      const m = r.marker;
      if (dist < 5.5) {
        m.root.visible = false;
      } else {
        m.root.visible = true;
        const bob = Math.sin(this.time * 3.8 + r.pos.x) * 0.24;
        const distScale = THREE.MathUtils.clamp(dist / 22, 0.72, 2.35);
        m.root.position.set(r.mesh.position.x, r.mesh.position.y + m.baseY + bob + distScale * 0.35, r.mesh.position.z);
        m.root.scale.setScalar(distScale);
        m.chaseGroup.visible = r.chasing;
        m.annoyedGroup.visible = !r.chasing && r.pettiness >= 0.25;
        m.calmGroup.visible = !r.chasing && r.pettiness < 0.25;
        if (r.chasing) {
          m.chaseGroup.rotation.y += 7.5 * dt;
          m.chaseGroup.rotation.x += 4.2 * dt;
        } else {
          m.calmGroup.rotation.y += 1.6 * dt;
          m.annoyedGroup.rotation.y += 3.2 * dt;
        }
      }
    }

    this.tricks.setDramaMultiplier(anyChasing ? 2 : 1);

    const rivalHitRadSq = 1.9 * 1.9;
    const sqHitRadSq = 1.25 * 1.25;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vel.y -= 22.0 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += 8 * dt;
      p.mesh.rotation.z += 6 * dt;

      const projFloor = this._getTerrainY(p.mesh.position.x, p.mesh.position.z) + 0.15;

      if (p.deflected) {
        let hitRival = false;
        for (let j = 0; j < this.rivals.length; j++) {
          const r = this.rivals[j];
          this._v1.set(r.pos.x, r.pos.y + 1.4, r.pos.z);
          if (p.mesh.position.distanceToSquared(this._v1) < rivalHitRadSq) {
            hitRival = true;
            r.stunTimer = 2.0;
            this.sound.playBonk(1.4);
            this.world.spawnParticles(this._v1, 16, 0x38e8ff, 8.0, 0.5, 1.05);
            this.tricks.addTrick(`RE-GIFTED ${r.name.split(' ')[0]}`, 500, true, true);
            this._speak(r, 'parry', true);
            if (this.juice) {
              this.juice.addScreenShake(0.28);
              this.juice.spawnComicText('RETURN TO SENDER!!', '#38e8ff');
            }
            break;
          }
        }
        if (hitRival || p.life <= 0 || p.mesh.position.y < projFloor) {
          this.scene.remove(p.mesh);
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      if (squirrel.state !== 'RAGDOLL' && p.mesh.position.distanceToSquared(sqPos) < sqHitRadSq) {
        this.sound.playBonk(1.2);
        this.world.spawnParticles(p.mesh.position, 12, 0xffd166, 6.5, 0.45, 0.9);
        if (this.juice) this.juice.addScreenShake(0.32);
        this._v1.copy(p.vel).normalize();
        squirrel.velocity.addScaledVector(this._v1, 8.0);
        squirrel.velocity.y = Math.max(squirrel.velocity.y, 6.5);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.life <= 0 || p.mesh.position.y < projFloor) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  _updateTrain(dt, squirrel) {
    const tr = this.train;
    if (!tr || !tr.route) return;

    tr.hitCooldown = Math.max(0, tr.hitCooldown - dt);
    tr.progress = (tr.progress + (tr.speed * dt) / Math.max(1, tr.route.length)) % 1.0;

    const pose = tr.route.sample(tr.progress, tr.pos, this._tanScratch);
    const fwdX = this._tanScratch.x;
    const fwdZ = this._tanScratch.z;

    tr.root.position.copy(tr.pos);
    tr.root.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');

    // World center of the trailing green passenger coach (-5.8m behind locomotive)
    const cx = tr.pos.x - fwdX * 5.8;
    const cz = tr.pos.z - fwdZ * 5.8;
    tr.coachPos.set(cx, this._getTerrainY(cx, cz), cz);

    const wheelSpin = (tr.speed / 0.55) * dt;
    for (let i = 0; i < tr.wheels.length; i++) tr.wheels[i].rotation.x += wheelSpin;

    const acc = -150 * tr.squish - 10 * tr.squishVel;
    tr.squishVel += acc * dt;
    tr.squish += tr.squishVel * dt;
    const sy = Math.max(0.65, 1 + tr.squish * 0.35);
    tr.shell.scale.set(1 - tr.squish * 0.15, sy, 1 - tr.squish * 0.15);

    tr.steamTimer -= dt;
    if (tr.steamTimer <= 0) {
      tr.steamTimer = 0.16;
      this._v1.set(tr.pos.x + fwdX * 1.65, tr.pos.y + 3.65, tr.pos.z + fwdZ * 1.65);
      this.world.spawnParticles(this._v1, 2, 0xf2f8ff, 3.2, 0.75, 1.3);
    }

    if (tr.hitCooldown > 0) return;

    const sqPos = squirrel.position;
    let hitPos = null;
    let dx = 0;
    let dz = 0;
    let isCoach = false;

    const locoDx = sqPos.x - tr.pos.x;
    if (Math.abs(locoDx) < 3.2) {
      const locoDz = sqPos.z - tr.pos.z;
      if (Math.abs(locoDz) < 3.2 && locoDx * locoDx + locoDz * locoDz < 10.24) {
        hitPos = tr.pos;
        dx = locoDx;
        dz = locoDz;
      }
    }

    if (!hitPos) {
      const coachDx = sqPos.x - tr.coachPos.x;
      if (Math.abs(coachDx) < 2.85) {
        const coachDz = sqPos.z - tr.coachPos.z;
        if (Math.abs(coachDz) < 2.85 && coachDx * coachDx + coachDz * coachDz < 8.1225) {
          hitPos = tr.coachPos;
          dx = coachDx;
          dz = coachDz;
          isCoach = true;
        }
      }
    }

    if (!hitPos) return;

    const relY = sqPos.y - hitPos.y;
    const roofTopY = isCoach ? 3.05 : 3.35;
    const roofMinY = isCoach ? 1.65 : 1.8;
    if (relY < -0.8 || relY > roofTopY + 0.6) return;

    if (squirrel.state === 'RAGDOLL' && relY <= roofTopY + 0.35) {
      tr.hitCooldown = 0.65;
      tr.squishVel = -8.5;
      this._v1.set(dx, 0, dz);
      if (this._v1.lengthSq() < 0.01) this._v1.set(fwdX, 0, fwdZ);
      this._v1.normalize();

      const pushDist = isCoach ? 2.95 : 3.3;
      squirrel.position.x = hitPos.x + this._v1.x * pushDist;
      squirrel.position.z = hitPos.z + this._v1.z * pushDist;
      squirrel.position.y = Math.max(squirrel.position.y, hitPos.y + 1.5);
      squirrel.velocity.set(this._v1.x * 17.5, Math.max(squirrel.velocity.y, 12.5), this._v1.z * 17.5);
      squirrel.ragdollAngVel.set(18, 14, -18);

      const fraud = this.tricks.onRagdollImpact('train');
      if (fraud) {
        this._v2.set(hitPos.x, hitPos.y + 2.5, hitPos.z);
        this.world.spawnParticles(this._v2, 22, 0xfff35c, 9.5, 0.7, 1.3);
        this.world.spawnShockwave(hitPos);
        this.hud.showDramaToast('train', 'HOLIDAY EXPRESS', 'NORTH POLE RAILWAY', '"ALL ABOARD— WAIT, YOU LEAPT IN FRONT OF THE COWCATCHER!!"', '#c1121f');
      } else {
        this.sound.playBonk(1.3);
      }
    } else if (relY >= roofMinY && relY <= roofTopY + 0.5 && squirrel.velocity.y <= 3.5) {
      tr.hitCooldown = 0.45;
      tr.squishVel = -11.0;
      squirrel.position.y = hitPos.y + roofTopY;
      squirrel.velocity.y = 24.5;
      squirrel.grounded = false;
      squirrel.canGlide = true;
      squirrel.airDashAvailable = true;

      this.sound.playBounce(1.12);
      if (typeof this.sound.playSleighChime === 'function') this.sound.playSleighChime();
      this.tricks.addTrick('POLAR EXPRESS VAULT', 500, true, true);
      this._v2.set(hitPos.x, hitPos.y + roofTopY, hitPos.z);
      this.world.spawnParticles(this._v2, 16, 0xffe066, 8.0, 0.55, 1.15);
      if (this.juice) {
        this.juice.triggerHitStop(0.04);
        this.juice.addScreenShake(0.32);
        this.juice.spawnComicText(isCoach ? 'CABOOSE VAULT!!' : 'EXPRESS VAULT!!', '#ffd166');
      }

      if (this.bus) {
        this.bus.emit('chaos:blast', {
          origin: hitPos.clone(),
          radius: 18.0,
          power: 15.0,
          upPower: 11.0,
          awardBonus: false
        });
      }
    } else if (relY < roofMinY) {
      tr.hitCooldown = 1.25;
      this._v1.set(fwdX, 0, fwdZ);
      this._v2.set(dx, 0, dz);
      if (this._v2.lengthSq() > 0.001) this._v2.normalize();
      this._v1.addScaledVector(this._v2, 0.6).normalize();
      if (this.bus) {
        this.bus.emit('player:launchRagdoll', {
          dir: this._v1.clone(),
          horizontalSpeed: 24.0,
          upSpeed: 14.5,
          reason: 'NO TICKET!!'
        });
      }
      this.sound.playBonk(1.5);
      this.hud.showDramaToast('train', 'HOLIDAY EXPRESS', 'NORTH POLE RAILWAY', '"CHOO-CHOO! TICKETED PASSENGERS ONLY ON THE ALPINE LINE!"', '#c1121f');
      if (this.juice) {
        this.juice.triggerHitStop(0.04);
        this.juice.addScreenShake(0.5);
        this.juice.spawnComicText('NO TICKET!!', '#ff4d6d');
      }
    }
  }

  _updateGuests(dt, squirrel) {
    const sqPos = squirrel.position;
    const sqSpeed = squirrel.velocity.length();

    for (let i = 0; i < this.guests.length; i++) {
      const g = this.guests[i];
      g.angle += g.speed * (g.panicTimer > 0 ? 1.85 : 1.0) * dt;
      g.hopPhase += dt * (g.panicTimer > 0 ? 18.0 : 6.0);

      const nx = g.cx + Math.cos(g.angle) * g.r;
      const nz = g.cz + Math.sin(g.angle) * g.r;
      const ny = this._getTerrainY(nx, nz);
      const vx = nx - g.pos.x;
      const vz = nz - g.pos.z;
      g.pos.set(nx, ny, nz);

      if (g.panicTimer > 0) {
        g.panicTimer -= dt;
        if (g.panicTimer <= 0) g.cocoa.visible = true;
      }

      const hop = g.panicTimer > 0 ? Math.abs(Math.sin(g.hopPhase)) * 0.65 : Math.abs(Math.sin(g.hopPhase)) * 0.08;
      g.mesh.position.set(nx, ny + hop, nz);
      g.mesh.rotation.y = Math.atan2(vx, vz);

      const dx = sqPos.x - nx;
      if (Math.abs(dx) < 2.5) {
        const dz = sqPos.z - nz;
        if (dx * dx + dz * dz < 6.25 && Math.abs(sqPos.y - ny) < 3.5 && sqSpeed > 6.5) {
          this._startleGuest(g);
        }
      }
    }
  }

  _updateProps(dt, squirrel) {
    const sqPos = squirrel.position;
    const sqVel = squirrel.velocity;
    const sqState = squirrel.state;
    const muts = squirrel.mutators || null;
    const isKaiju = Boolean(muts && muts.giantKaiju);
    const moonGravMult = (muts && muts.moonCanopy) ? 0.55 : 1.0;
    const angDecay = Math.exp(-3.2 * dt);

    const sqSpeed = sqVel.length();
    const useKaijuHit = isKaiju && sqSpeed >= 1.5;
    const sqRadius = useKaijuHit ? 1.95 : (sqState === 'RAGDOLL' ? 0.65 : 0.52);
    const sqCenterX = sqPos.x;
    const sqCenterY = sqPos.y + (useKaijuHit ? 0.7 : 0.35);
    const sqCenterZ = sqPos.z;
    const bounds = getWorldBounds(this.world, 0.8, this._boundsScratch);

    const props = this.props;
    const count = props.length;
    let dominoHitsThisFrame = 0;

    for (let i = 0; i < count; i++) {
      const p = props[i];
      if (p.hitCooldown > 0) p.hitCooldown -= dt;

      if (p.hanging) {
        p.mesh.rotation.z = Math.sin(this.time * 2.5 + p.swayPhase) * 0.08;
      }

      if (p.hitCooldown <= 0) {
        const minD = p.radius + sqRadius;
        const dx = p.pos.x - sqCenterX;
        if (Math.abs(dx) < minD) {
          const dz = p.pos.z - sqCenterZ;
          if (Math.abs(dz) < minD) {
            const dy = p.pos.y - sqCenterY;
            const dSq = dx * dx + dy * dy + dz * dz;
            if (dSq < minD * minD) {
              const dist = Math.max(0.1, Math.sqrt(dSq));
              const nx = dx / dist;
              const nz = dz / dist;

              p.hanging = false;
              p.awake = true;
              p.hitCooldown = 0.45;

              const kick = Math.max(8.5, sqSpeed * 1.2) * (useKaijuHit ? 1.35 : 1.0);
              p.vel.set(
                nx * kick + sqVel.x * 0.45,
                4.8 + Math.min(8.0, sqSpeed * 0.35) + Math.random() * 2.5,
                nz * kick + sqVel.z * 0.45
              );
              p.angVel.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 18);

              const label = useKaijuHit ? `KAIJU ${p.label}` : p.label;
              this.tricks.addChaosBonus(label, p.points);
              this.sound.playChaosPop();
              this.world.spawnParticles(p.pos, 6, p.particleColor, 4.8, 0.35, 0.72);
              if (p.category === 'cocoa') this._onCocoaPropHit(p.id);
              this._emitPropSmashed(p, label, p.points);

              if (this.juice && (sqSpeed > 13.5 || p.category === 'snowman' || p.category === 'wreath')) {
                this.juice.triggerHitStop(0.04);
                this.juice.addScreenShake(0.24);
              }
            }
          }
        }
      }

      if (!p.awake || p.hanging) continue;

      p.vel.y -= 24.0 * moonGravMult * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.angVel.x * dt;
      p.mesh.rotation.y += p.angVel.y * dt;
      p.mesh.rotation.z += p.angVel.z * dt;

      const surfaceY = this._getSurfaceY(p.pos.x, p.pos.z, p.pos.y + 0.65);
      const floorY = surfaceY + p.restOffset;

      if (p.pos.y < floorY) {
        p.pos.y = floorY;
        p.vel.y = p.vel.y < -1.8 ? -p.vel.y * 0.52 : 0;
        const groundDrag = Math.exp(-3.4 * dt);
        p.vel.x *= groundDrag;
        p.vel.z *= groundDrag;
        p.angVel.multiplyScalar(angDecay);
      }
      if (p.pos.x > bounds.maxX) { p.pos.x = bounds.maxX; p.vel.x *= -0.6; }
      else if (p.pos.x < bounds.minX) { p.pos.x = bounds.minX; p.vel.x *= -0.6; }
      if (p.pos.z > bounds.maxZ) { p.pos.z = bounds.maxZ; p.vel.z *= -0.6; }
      else if (p.pos.z < bounds.minZ) { p.pos.z = bounds.minZ; p.vel.z *= -0.6; }

      p.mesh.position.copy(p.pos);

      const speedSq = p.vel.lengthSq();
      if (speedSq > 22.0 && dominoHitsThisFrame < MAX_DOMINO_HITS_PER_FRAME) {
        for (let j = 0; j < count; j++) {
          if (j === i) continue;
          const q = props[j];
          if (q.hitCooldown > 0) continue;

          const sumR = p.radius + q.radius;
          const qdx = q.pos.x - p.pos.x;
          if (Math.abs(qdx) > sumR) continue;
          const qdz = q.pos.z - p.pos.z;
          if (Math.abs(qdz) > sumR) continue;
          const qdy = q.pos.y - p.pos.y;
          const qdSq = qdx * qdx + qdy * qdy + qdz * qdz;
          if (qdSq < sumR * sumR) {
            const qDist = Math.max(0.1, Math.sqrt(qdSq));
            const transfer = Math.min(14.0, Math.sqrt(speedSq) * 0.72);
            q.hanging = false;
            q.awake = true;
            q.hitCooldown = 0.45;
            q.vel.set((qdx / qDist) * transfer, 4.2 + transfer * 0.35, (qdz / qDist) * transfer);
            q.angVel.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 16);
            dominoHitsThisFrame += 1;

            if (q.category === 'cocoa') this._onCocoaPropHit(q.id);
            if (this._dominoBonusCooldown <= 0) {
              this._dominoBonusCooldown = 0.12;
              this.tricks.addChaosBonus('DOMINO CHAOS', 120);
              this.sound.playChaosPop();
            }
            this.world.spawnParticles(q.pos, 4, q.particleColor, 4.0, 0.32, 0.65);
            this._emitPropSmashed(q, q.label, q.points);
            if (dominoHitsThisFrame >= MAX_DOMINO_HITS_PER_FRAME) break;
          }
        }
      }

      if (p.pos.y <= floorY + 0.02 && speedSq < 0.08 && p.angVel.lengthSq() < 0.25) {
        p.vel.set(0, 0, 0);
        p.angVel.set(0, 0, 0);
        p.awake = false;
      }
    }
  }

  _updateUpdrafts(dt, squirrel) {
    const sqPos = squirrel.position;

    for (let i = 0; i < this.updrafts.length; i++) {
      const u = this.updrafts[i];
      u.boostCooldown = Math.max(0, u.boostCooldown - dt);

      for (let rIdx = 0; rIdx < u.rings.length; rIdx++) {
        const r = u.rings[rIdx];
        const p = (this.time * 0.68 + r.offset) % 1;
        r.mesh.position.y = 1.0 + p * (u.height - 2.0);
        const sc = 0.75 + p * 0.65;
        r.mesh.scale.set(sc, sc, 1);
        r.mesh.material.opacity = Math.sin(p * Math.PI) * 0.58;
      }

      for (let fIdx = 0; fIdx < u.flakes.length; fIdx++) {
        const fl = u.flakes[fIdx];
        fl.heightFrac = (fl.heightFrac + fl.speed * dt) % 1;
        const y = 1.2 + fl.heightFrac * u.height;
        const ang = this.time * 4.5 + fl.phase + fl.heightFrac * Math.PI * 4.5;
        const rad = fl.radius * (0.75 + fl.heightFrac * 0.55);
        fl.mesh.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        fl.mesh.rotation.set(ang * 0.7, ang, ang * 0.5);
      }

      const relY = sqPos.y - u.baseY;
      if (relY < -1.0 || relY >= u.height + 1.5 || squirrel.state === 'GRIND' || squirrel.state === 'CLIMB') continue;
      const dx = sqPos.x - u.x;
      if (Math.abs(dx) >= u.radius) continue;
      const dz = sqPos.z - u.z;
      if (Math.abs(dz) >= u.radius) continue;

      if (dx * dx + dz * dz < u.radius * u.radius) {
        const targetLift = squirrel.state === 'GLIDE' ? 24.5 : 22.0;
        if (squirrel.velocity.y < targetLift) {
          squirrel.velocity.y += (targetLift - squirrel.velocity.y) * Math.min(1, dt * 8.5);
        }
        squirrel.grounded = false;
        squirrel.canGlide = true;
        squirrel.airDashAvailable = true;

        if (u.boostCooldown <= 0) {
          u.boostCooldown = 2.4;
          this.sound.playJump(1.5);
          this.tricks.addTrick('SNOW-CANNON BOOST', 300, true, true);
          this.world.spawnParticles(sqPos, 12, 0xb8f5ff, 6.0, 0.48, 0.95);
          if (this.juice) {
            this.juice.addScreenShake(0.16);
            this.juice.spawnComicText('SNOW BLAST!!', '#7ee8fa');
          }
        }
      }
    }
  }

  _updateBoostRings(dt, squirrel) {
    const sqPos = squirrel.position;

    for (let i = 0; i < this.boostRings.length; i++) {
      const ring = this.boostRings[i];
      ring.group.position.y = ring.baseY + Math.sin(this.time * 2.2 + ring.phase) * 0.34;
      ring.inner.rotation.z += 2.8 * dt;

      if (ring.cooldown > 0) {
        ring.cooldown = Math.max(0, ring.cooldown - dt);
        ring.group.scale.setScalar(ring.cooldown <= 0 ? 1.0 : 0.72);
        ring.innerMat.opacity = ring.cooldown <= 0 ? 0.8 : 0.18;
        continue;
      }

      const rSq = ring.radius * ring.radius;
      if (ring.group.position.distanceToSquared(sqPos) <= rSq) {
        ring.cooldown = 8.0;
        ring.group.scale.setScalar(0.72);
        ring.innerMat.opacity = 0.18;

        const horiz = Math.hypot(squirrel.velocity.x, squirrel.velocity.z);
        const boostSpd = Math.max(22.5, horiz + 6.5);
        const dirX = horiz > 1.5 ? squirrel.velocity.x / horiz : Math.sin(squirrel.facingYaw);
        const dirZ = horiz > 1.5 ? squirrel.velocity.z / horiz : Math.cos(squirrel.facingYaw);

        squirrel.velocity.x = dirX * boostSpd;
        squirrel.velocity.z = dirZ * boostSpd;
        squirrel.velocity.y = Math.max(squirrel.velocity.y, 12.5);
        squirrel.grounded = false;
        squirrel.canGlide = true;
        squirrel.airDashAvailable = true;

        if (typeof this.sound.playSleighChime === 'function') this.sound.playSleighChime();
        if (typeof this.sound.playSwoop === 'function') this.sound.playSwoop();
        else this.sound.playJump(1.48);

        this.tricks.addTrick('STAR RING BOOST', 350, true, true);
        this.world.spawnParticles(ring.group.position, 16, 0xffd166, 8.2, 0.55, 1.05);
        if (this.juice) {
          this.juice.addScreenShake(0.2);
          this.juice.spawnComicText('STAR BOOST!!', '#ffd166');
        }
      }
    }
  }

  _updateSNOWLetters(dt, squirrel) {
    const sqPos = squirrel.position;
    const pickupRadius = 2.4 * (squirrel.getKaijuScale ? Math.min(1.6, squirrel.getKaijuScale()) : 1);
    const rSq = pickupRadius * pickupRadius;

    for (let i = 0; i < this.letters.length; i++) {
      const l = this.letters[i];
      if (l.collected) continue;

      l.mesh.rotation.y += 2.1 * dt;
      l.mesh.position.y = l.baseY + Math.sin(this.time * 3.0 + l.phase) * 0.28;

      if (l.mesh.position.distanceToSquared(sqPos) <= rSq) {
        l.collected = true;
        l.mesh.visible = false;
        this.letterState[l.char] = true;

        this.sound.playAcornPickup();
        if (typeof this.sound.playSleighChime === 'function') this.sound.playSleighChime();
        this.tricks.addTrick(`LETTER "${l.char}"`, 500, true, true);
        this.hud.setNutsLetters(this.letterState);
        this.world.spawnParticles(l.mesh.position, 18, 0x7ee8fa, 7.5, 0.55, 1.15);

        if (this.juice) {
          this.juice.addScreenShake(0.2);
          this.juice.spawnComicText(`GOT "${l.char}"!`, '#7ee8fa');
        }

        let count = 0;
        let display = '';
        for (let k = 0; k < SNOW_CHARS.length; k++) {
          const ch = SNOW_CHARS[k];
          if (k > 0) display += '-';
          if (this.letterState[ch]) {
            count += 1;
            display += ch;
          } else {
            display += '_';
          }
        }

        const g = this._goalById.get('snowhunt');
        if (g) {
          g.progressText = `Spell S-N-O-W: ${display} (${count}/4)`;
          if (count >= 4 && !g.done) {
            this._completeGoal('snowhunt');
            this._v3.set(sqPos.x, sqPos.y + 1.0, sqPos.z);
            for (let cIdx = 0; cIdx < CONFETTI_COLORS.length; cIdx++) {
              this.world.spawnParticles(this._v3, 9, CONFETTI_COLORS[cIdx], 10.5, 1.15, 1.15);
            }
            if (this.juice) {
              this.juice.triggerHitStop(0.04);
              this.juice.addScreenShake(0.42);
              this.juice.spawnComicText('S-N-O-W! +10,000!!', '#7ee8fa', 50, 28);
            }
          } else if (this.bus) {
            this.bus.emit('goals:dirty', {});
          }
        }
      }
    }
  }

  onReset() {
    this.toastCooldown = 0;
    this.guestToastCooldown = 0;
    this._dominoBonusCooldown = 0;
    this.toySackStolen = false;
    this.santaScreamedAt = false;
    if (this.toySack) this.toySack.visible = true;

    this.cocoaKnockedThisCombo.clear();
    this.startledGuests.clear();
    this._lastQuoteIdx.clear();
    this.lavaTimer = 0;
    this._lastLavaTenth = -1;
    this.lavaGrinds = 0;
    this.lastLavaSplineId = -1;
    this.loopProgress = 0;

    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      r.pos.copy(r.home);
      r.mesh.position.copy(r.home);
      r.mesh.rotation.y = 0;
      r.pettiness = 0;
      r.chasing = false;
      r.chaseTimer = 0;
      r.turfGreeted = false;
      r.dialogCooldown = 0;
      r.throwCooldown = 1.0;
      r.stunTimer = 0;
    }

    for (let i = 0; i < this.projectiles.length; i++) this.scene.remove(this.projectiles[i].mesh);
    this.projectiles.length = 0;

    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      p.pos.copy(p.homePos);
      p.vel.set(0, 0, 0);
      p.angVel.set(0, 0, 0);
      p.hanging = p.homeHanging;
      p.awake = false;
      p.hitCooldown = 0;
      p.mesh.position.copy(p.homePos);
      p.mesh.rotation.set(0, p.homeRotY, 0);
    }

    for (let i = 0; i < this.guests.length; i++) {
      this.guests[i].panicTimer = 0;
      this.guests[i].cocoa.visible = true;
    }

    for (let i = 0; i < this.updrafts.length; i++) {
      this.updrafts[i].boostCooldown = 0;
    }

    for (let i = 0; i < this.boostRings.length; i++) {
      this.boostRings[i].cooldown = 0;
      this.boostRings[i].group.scale.setScalar(1);
      this.boostRings[i].innerMat.opacity = 0.8;
    }

    if (this.train && this.train.route) {
      this.train.progress = 0;
      const pose = this.train.route.sample(0, this.train.pos, this._tanScratch);
      this.train.root.position.copy(this.train.pos);
      this.train.root.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');
      const cx = this.train.pos.x - this._tanScratch.x * 5.8;
      const cz = this.train.pos.z - this._tanScratch.z * 5.8;
      this.train.coachPos.set(cx, this._getTerrainY(cx, cz), cz);
      this.train.hitCooldown = 0;
      this.train.squish = 0;
      this.train.squishVel = 0;
      this.train.shell.scale.set(1, 1, 1);
    }

    this.letterState = { S: false, N: false, O: false, W: false };
    for (let i = 0; i < this.letters.length; i++) {
      this.letters[i].collected = false;
      this.letters[i].mesh.visible = true;
      this.letters[i].mesh.position.y = this.letters[i].baseY;
    }

    this._resetGoals();
    this.tricks.setDramaMultiplier(1);
    this.hud.setNutsLetters(this.letterState);
  }

  dispose() {
    for (let i = 0; i < this._unsubs.length; i++) this._unsubs[i]();
    this._unsubs.length = 0;

    if (this.tricks) this.tricks.setDramaMultiplier(1);

    for (let i = 0; i < this.projectiles.length; i++) this.scene.remove(this.projectiles[i].mesh);
    this.projectiles.length = 0;

    const geos = new Set(this._sharedGeos);
    const mats = new Set(this._sharedMats);

    for (const m of this._matCache.values()) {
      if (m && !(m.userData && m.userData.sharedStyleAsset)) {
        mats.add(m);
      }
    }

    for (let i = 0; i < this._rootObjects.length; i++) {
      const obj = this._rootObjects[i];
      this.scene.remove(obj);
      obj.traverse((child) => {
        if (child.userData && child.userData.isInkOutline) return;
        if (child.geometry) geos.add(child.geometry);
        if (child.material) {
          const list = Array.isArray(child.material) ? child.material : [child.material];
          for (let j = 0; j < list.length; j++) {
            const m = list[j];
            if (m && !(m.userData && m.userData.sharedStyleAsset)) {
              mats.add(m);
            }
          }
        }
      });
    }

    if (this._projMat && !(this._projMat.userData && this._projMat.userData.sharedStyleAsset)) {
      mats.add(this._projMat);
    }
    if (this._snowLetterMat && !(this._snowLetterMat.userData && this._snowLetterMat.userData.sharedStyleAsset)) {
      mats.add(this._snowLetterMat);
    }
    if (this._letterHaloMat && !(this._letterHaloMat.userData && this._letterHaloMat.userData.sharedStyleAsset)) {
      mats.add(this._letterHaloMat);
    }

    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();

    this._projGeo = null;
    this._projMat = null;
    this._deflectMat = null;
    this._markerAssets = null;
    this._updraftGeos = null;
    this._ringOuterGeo = null;
    this._ringInnerGeo = null;
    this._snowLetterMat = null;
    this._letterHaloGeo = null;
    this._letterHaloMat = null;
    this.train = null;
    this._trainCompassEntry = null;
    this.sleighGroup = null;
    this.rudolphNose = null;
    this.toySack = null;

    this._rootObjects.length = 0;
    this._sharedGeos.length = 0;
    this._sharedMats.length = 0;
    this._matCache.clear();
    this._compassCache.length = 0;
    this._rivalById.clear();
    this.rivals.length = 0;
    this.props.length = 0;
    this.guests.length = 0;
    this.updrafts.length = 0;
    this.boostRings.length = 0;
    this.letters.length = 0;
  }
}
