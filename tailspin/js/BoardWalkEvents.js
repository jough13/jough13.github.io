import * as THREE from 'three';
import { createPatrolRoute, getWorldBounds } from './TerrainUtils.js';

const CONFETTI_COLORS = [0xffbe0b, 0xff4d6d, 0x38e8ff, 0x48e5c2, 0xff6b35, 0xc77dff];
const TOURIST_SHIRT_COLORS = [0xff4d6d, 0x38e8ff, 0xffbe0b, 0x48e5c2, 0xff6b35, 0xc77dff, 0x52c74c];
const SURF_CHARS = ['S', 'U', 'R', 'F'];
const MAX_DOMINO_HITS_PER_FRAME = 6;

// Authentic Virginia Beach Patrol: tears south down the shoreline under the Fishing Pier,
// loops around the South Boardwalk, then cruises north right up the Teal Bike Lane!
const BUGGY_PATROL_WAYPOINTS = [
  { x:  58.0, z:   -6 },
  { x:  56.0, z:   46 },
  { x:  38.0, z:   88 },
  { x:  12.0, z:  130 },
  { x:  -9.6, z:  124 },
  { x:  -9.6, z:   78 },
  { x:  -9.6, z:   32 },
  { x: -10.6, z:    0 },
  { x:  -9.6, z:  -32 },
  { x:  -9.6, z:  -92 },
  { x:  14.0, z: -134 },
  { x:  44.0, z: -104 },
  { x:  58.0, z:  -56 }
];

const TOURIST_QUOTES = [
  '"MY $16 BOARDWALK FRIES!!"',
  '"BABE, THAT SQUIRREL JUST GRINDED KING NEPTUNE\'S TRIDENT!!"',
  '"IS THAT RODENT PART OF THE NEPTUNE FESTIVAL?!"',
  '"HEY! A SEAGULL ALREADY STOLE MY FIRST CONE!!"',
  '"CALL LIFEGUARD PATROL!! IT KICKED MY SANDCASTLE!!"',
  '"VIRGINIA BEACH HAS GONE COMPLETELY FERAL!!"'
];

const BOARDWALK_PORTRAITS = {
  squawk: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#173852"/>
    <polygon points="22,18 26,8 32,14 38,8 42,18" fill="#ffd700" stroke="#b8860b" stroke-width="1.5"/>
    <circle cx="32" cy="36" r="20" fill="#ffffff"/>
    <path d="M 16 50 Q 32 60 48 50 L 50 64 L 14 64 Z" fill="#d9e4ec"/>
    <circle cx="24" cy="32" r="5" fill="#fff35c"/>
    <circle cx="40" cy="32" r="5" fill="#fff35c"/>
    <circle cx="24" cy="32" r="2.2" fill="#111"/>
    <circle cx="40" cy="32" r="2.2" fill="#111"/>
    <line x1="17" y1="25" x2="29" y2="28" stroke="#1b2630" stroke-width="3.2" stroke-linecap="round"/>
    <line x1="47" y1="25" x2="35" y2="28" stroke="#1b2630" stroke-width="3.2" stroke-linecap="round"/>
    <polygon points="24,38 40,38 32,52" fill="#ff9f1c" stroke="#c75000" stroke-width="1.5"/>
    <circle cx="32" cy="46" r="2.2" fill="#e63946"/>
  </svg>`,

  pinchy: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#12303c"/>
    <ellipse cx="32" cy="40" rx="22" ry="15" fill="#e63946"/>
    <circle cx="11" cy="24" r="9" fill="#d62828"/>
    <circle cx="53" cy="24" r="9" fill="#d62828"/>
    <rect x="14" y="29" width="16" height="10" rx="3" fill="#111622" stroke="#38e8ff" stroke-width="2"/>
    <rect x="34" y="29" width="16" height="10" rx="3" fill="#111622" stroke="#38e8ff" stroke-width="2"/>
    <line x1="30" y1="34" x2="34" y2="34" stroke="#38e8ff" stroke-width="2.5"/>
    <path d="M 24 47 Q 32 43 40 47" fill="none" stroke="#590d22" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`,

  pete: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#1f2d4d"/>
    <circle cx="32" cy="30" r="17" fill="#f7f4ea"/>
    <rect x="14" y="18" width="36" height="7" rx="3" fill="#2a9d8f"/>
    <circle cx="25" cy="29" r="3" fill="#111"/>
    <circle cx="39" cy="29" r="3" fill="#111"/>
    <path d="M 18 35 Q 32 62 46 35 Z" fill="#ffbe0b" stroke="#c97a00" stroke-width="1.6"/>
    <line x1="18" y1="35" x2="46" y2="35" stroke="#c97a00" stroke-width="2"/>
  </svg>`,

  buggy: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#242038"/>
    <rect x="27" y="8" width="10" height="8" rx="3" fill="#ff9f1c"/>
    <rect x="12" y="16" width="40" height="32" rx="8" fill="#ffbe0b" stroke="#1b2630" stroke-width="2.5"/>
    <rect x="18" y="22" width="28" height="11" rx="3" fill="#7ee8fa"/>
    <rect x="28" y="36" width="8" height="10" fill="#e63946"/>
    <rect x="25" y="39" width="14" height="4" fill="#e63946"/>
    <rect x="8" y="46" width="12" height="10" rx="3" fill="#1b2028"/>
    <rect x="44" y="46" width="12" height="10" rx="3" fill="#1b2028"/>
  </svg>`,

  tourist: `<svg viewBox="0 0 64 64" width="64" height="64">
    <rect width="64" height="64" fill="#1b3a54"/>
    <ellipse cx="32" cy="20" rx="24" ry="7" fill="#f4d35e"/>
    <path d="M 18 20 Q 32 4 46 20 Z" fill="#e6b83a"/>
    <circle cx="32" cy="36" r="15" fill="#ffbfa0"/>
    <rect x="19" y="31" width="11" height="7" rx="2" fill="#111"/>
    <rect x="34" y="31" width="11" height="7" rx="2" fill="#111"/>
    <ellipse cx="32" cy="45" rx="4.5" ry="5" fill="#7a1f2b"/>
    <rect x="14" y="51" width="36" height="11" rx="4" fill="#ff4d6d"/>
  </svg>`
};

const INITIAL_BOARDWALK_GOALS = [
  { id: 'fries',      title: 'Boardwalk Fry Heist',  bonus: 2000,  progressText: 'Scream (E) at Capt. Squawk & steal his Fry Bucket' },
  { id: 'tiki',       title: 'Boardwalk Buffet',     bonus: 1500,  progressText: 'Knock 8 fry/smoothie items in 1 combo (0/8)' },
  { id: 'cyclone',    title: 'Atlantic Cyclone',     bonus: 3000,  progressText: 'Grind the full Atlantic Cyclone loop (0%)' },
  { id: 'sandlava',   title: 'The Sand Is Lava',     bonus: 2500,  progressText: 'Stay elevated 20s + 3 grinds (0.0s • 0/3)' },
  { id: 'beachgoers', title: 'Boardwalk Panic',      bonus: 2000,  progressText: 'Startle 6 strolling beach tourists (0/6)' },
  { id: 'surfhunt',   title: 'Collect S-U-R-F',      bonus: 10000, progressText: 'Spell S-U-R-F across Neptune Boardwalk (0/4)' }
];

const PROP_PARTICLE_COLORS = {
  fries:      0xffbe0b,
  sandcastle: 0xf2d194,
  lantern:    0xff6b35,
  cooler:     0x38e8ff
};

export class BoardwalkEvents {
  constructor() {
    this.id = 'boardwalkEvents';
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
    this.tourists = [];
    this.updrafts = [];
    this.boostRings = [];
    this.letters = [];
    this.letterState = { S: false, U: false, R: false, F: false };
    this.buggy = null;
    this.buggyEnabled = true;

    this.fryBucket = null;
    this.fryBucketPos = new THREE.Vector3(-44, 2.2, -14);
    this.fryBucketStolen = false;
    this.squawkScreamedAt = false;

    this.toastCooldown = 0;
    this.touristToastCooldown = 0;
    this._dominoBonusCooldown = 0;
    this._nextPropId = 0;
    this.friesKnockedThisCombo = new Set();
    this.startledTourists = new Set();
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
    this._surfLetterMat = null;
    this._letterHaloGeo = null;
    this._letterHaloMat = null;
    this._lastQuoteIdx = new Map();

    this._compassCache = [];
    this._buggyCompassEntry = null;
    this._heatCache = { maxHeat: 0, chaseActive: false, rivalName: 'SQUAWK' };
    this._boundsScratch = { minX: -118, maxX: 198, minZ: -168, maxZ: 168 };
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._tanScratch = new THREE.Vector3();
  }

  _resetGoals() {
    this.goals = INITIAL_BOARDWALK_GOALS.map((g) => ({ ...g, done: false }));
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

  _rebuildCompassCache() {
    this._compassCache.length = 0;
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      this._compassCache.push({
        id: r.id,
        icon: r.compassIcon || '★',
        color: r.accent || '#ffbe0b',
        pos: r.pos,
        chasing: r.chasing,
        annoyed: !r.chasing && r.pettiness >= 0.25,
        clampAtEdges: r.chasing,
        _rivalRef: r
      });
    }
    if (this.buggyEnabled && this._buggyCompassEntry) {
      this._compassCache.push(this._buggyCompassEntry);
    }
  }

  onMaterialsUpgraded(remapFn) {
    if (this.buggy && this.buggy.strobeMat) {
      this.buggy.strobeMat = remapFn(this.buggy.strobeMat);
    }
    if (this._surfLetterMat) {
      this._surfLetterMat = remapFn(this._surfLetterMat);
    }
    if (this._projMat) {
      this._projMat = remapFn(this._projMat);
    }
  }

  /* =========================================================================
   * PUBLIC EXTENSIBILITY API (Full Parity with ChristmasTownEvents)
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

  setBuggySpeed(metersPerSecond) {
    const n = Number(metersPerSecond);
    if (this.buggy && Number.isFinite(n)) this.buggy.speed = n;
  }

  setBuggyEnabled(flag) {
    this.buggyEnabled = Boolean(flag);
    if (this.buggy && this.buggy.root) this.buggy.root.visible = this.buggyEnabled;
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
    const marker = this._buildFloatingMarker(spec.accentHex ?? 0xffbe0b, markerHeight);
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
      for (const [id, svg] of Object.entries(BOARDWALK_PORTRAITS)) {
        this.hud.registerPortrait(id, svg);
      }
      if (typeof this.hud.setHuntWord === 'function') this.hud.setHuntWord('SURF');
      this.hud.setNutsLetters(this.letterState);
    }

    if (this.tricks) {
      if (typeof this.tricks.registerFraudTarget === 'function') {
        this.tricks.registerFraudTarget('buggy', {
          mult: 1.5,
          flatBonus: 750,
          quip: 'CALL COASTAL INJURY LAW!!'
        });
      }
      if (typeof this.tricks.registerBouncerTrick === 'function') {
        this.tricks.registerBouncerTrick('INFLATABLE ORCA BOING');
        this.tricks.registerBouncerTrick('OCEAN BUOY BOING');
        this.tricks.registerBouncerTrick('ROOFTOP POOL BOING');
      }
      if (typeof this.tricks.registerVaultTrick === 'function') {
        this.tricks.registerVaultTrick('BUGGY VAULT');
      }
      if (typeof this.tricks.registerUpdraftTrick === 'function') {
        this.tricks.registerUpdraftTrick('BLOWHOLE BOOST');
      }
      if (typeof this.tricks.registerRingBoostTrick === 'function') {
        this.tricks.registerRingBoostTrick('SURF RING BOOST');
      }
      if (typeof this.tricks.registerParryTrick === 'function') {
        this.tricks.registerParryTrick('COCONUT PARRY');
      }
      if (typeof this.tricks.registerCollectibleTrick === 'function') {
        this.tricks.registerCollectibleTrick("SQUAWK'S GOLDEN FRY BUCKET");
      }
    }

    this._projGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.32, 0));
    this._projMat = new THREE.MeshStandardMaterial({
      color: 0x6e3f23,
      emissive: new THREE.Color(0xff6b35),
      emissiveIntensity: 0.45,
      roughness: 0.5,
      flatShading: true
    });
    this._deflectMat = this._trackMat(new THREE.MeshBasicMaterial({ color: 0x38e8ff }));

    this._buildGoldenFryBucket();
    this._buildCoastalRivals();
    this._buildLifeguardBuggy();
    this._buildStrollingTourists();
    this._buildCoastalChaosProps();
    this._buildOceanBlowholeUpdrafts();
    this._buildSunsetSurfRings();
    this._buildSURFLetters();

    if (this.bus) {
      this._unsubs.push(
        this.bus.on('combo:ended', () => {
          if (this.friesKnockedThisCombo.size > 0) {
            this.friesKnockedThisCombo.clear();
            const g = this._goalById.get('tiki');
            if (g && !g.done) {
              g.progressText = 'Knock 8 fry/smoothie items in 1 combo (0/8)';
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
          const g = this._goalById.get('cyclone');
          if (!g || g.done) return;
          this.loopProgress = Math.min(1, this.loopProgress + Math.abs(deltaT));
          g.progressText = `Grind the full Atlantic Cyclone loop (${Math.round(this.loopProgress * 100)}%)`;
          if (this.loopProgress >= 0.98) this._completeGoal('cyclone');
        })
      );
    }
  }

  /* =========================================================================
   * 1. GOLDEN BOARDWALK FRY BUCKET (ON NEPTUNE'S PARK STAGE!)
   * ========================================================================= */
  _buildGoldenFryBucket() {
    const g = new THREE.Group();
    g.position.copy(this.fryBucketPos);

    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.52, 1.1, 10),
      this._mat(0xe63946, 0.45)
    );
    cup.castShadow = true;
    g.add(cup);

    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.62, 0.28, 10),
      this._mat(0xffffff, 0.5)
    );
    g.add(stripe);

    const fryMat = this._glowMat(0xffd700, 0.95);
    const fryGeo = this._trackGeo(new THREE.BoxGeometry(0.14, 0.9, 0.14));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const r = i === 0 ? 0 : 0.36;
      const fry = new THREE.Mesh(fryGeo, fryMat);
      fry.position.set(Math.cos(a) * r, 0.65, Math.sin(a) * r);
      fry.rotation.set((Math.random() - 0.5) * 0.35, a, (Math.random() - 0.5) * 0.35);
      g.add(fry);
    }

    this._addToScene(g);
    this.fryBucket = g;
  }

  /* =========================================================================
   * 2. COASTAL RIVALS (CAPT. SQUAWK, KING PINCHY, SURFER PETE)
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

  _buildSeagullMesh() {
    const g = new THREE.Group();
    const white = this._mat(0xffffff, 0.72);
    const wingGrey = this._mat(0x9fb0bd, 0.75);
    const beakOrange = this._mat(0xff9f1c, 0.5);
    const gold = this._glowMat(0xffd700, 0.85);

    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 1), white);
    body.position.y = 0.95;
    body.scale.set(0.95, 1.05, 1.38);
    body.castShadow = true;
    g.add(body);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), white);
    head.position.set(0, 1.62, 0.42);
    head.castShadow = true;
    g.add(head);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.62, 5), beakOrange);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 1.56, 0.92);
    g.add(beak);

    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.34, 5), gold);
    crown.position.set(0, 2.08, 0.42);
    g.add(crown);

    const wingGeo = this._trackGeo(new THREE.BoxGeometry(0.22, 0.55, 0.95));
    const wings = [];
    for (const s of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(s * 0.62, 1.08, 0);
      const w = new THREE.Mesh(wingGeo, wingGrey);
      w.position.set(s * 0.1, -0.1, 0);
      w.castShadow = true;
      p.add(w);
      g.add(p);
      wings.push(p);
    }

    g.userData = { wingL: wings[0], wingR: wings[1] };
    return g;
  }

  _buildCrabMesh() {
    const g = new THREE.Group();
    const red = this._mat(0xe63946, 0.48, 0.12);
    const darkRed = this._mat(0xb81d2a, 0.52, 0.1);
    const shadesMat = this._glowMat(0x38e8ff, 1.1);
    const frameMat = this._mat(0x111622, 0.4);

    const shell = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 1), red);
    shell.scale.set(1.38, 0.68, 1.0);
    shell.position.y = 0.85;
    shell.castShadow = true;
    g.add(shell);

    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.32, 0.16), frameMat);
    bar.position.set(0, 1.28, 0.92);
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.18), shadesMat);
    lensL.position.set(-0.36, 1.28, 0.95);
    const lensR = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.18), shadesMat);
    lensR.position.set(0.36, 1.28, 0.95);
    g.add(bar, lensL, lensR);

    const clawGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.48, 0));
    const claws = [];
    for (const s of [-1, 1]) {
      const piv = new THREE.Group();
      piv.position.set(s * 1.32, 0.95, 0.85);
      const claw = new THREE.Mesh(clawGeo, darkRed);
      claw.scale.set(1.0, 0.8, 1.45);
      claw.castShadow = true;
      piv.add(claw);
      g.add(piv);
      claws.push(piv);
    }

    const legGeo = this._trackGeo(new THREE.BoxGeometry(0.75, 0.16, 0.18));
    for (const s of [-1, 1]) {
      for (const lz of [-0.55, 0, 0.55]) {
        const leg = new THREE.Mesh(legGeo, darkRed);
        leg.position.set(s * 1.45, 0.32, lz);
        leg.rotation.z = s * -0.45;
        g.add(leg);
      }
    }

    g.userData = { clawL: claws[0], clawR: claws[1] };
    return g;
  }

  _buildPelicanMesh() {
    const g = new THREE.Group();
    const cream = this._mat(0xf7f4ea, 0.78);
    const teal = this._mat(0x2a9d8f, 0.65);
    const pouchGold = this._mat(0xffbe0b, 0.55);

    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 1), cream);
    body.position.y = 1.05;
    body.scale.set(0.95, 1.1, 1.3);
    body.castShadow = true;
    g.add(body);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.44, 1), cream);
    head.position.set(0, 1.82, 0.35);
    g.add(head);

    const headband = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 6, 12), teal);
    headband.rotation.x = Math.PI / 2;
    headband.position.set(0, 2.02, 0.35);
    g.add(headband);

    const pouch = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.92, 6), pouchGold);
    pouch.rotation.x = Math.PI * 0.6;
    pouch.position.set(0, 1.64, 0.92);
    g.add(pouch);

    const wingGeo = this._trackGeo(new THREE.BoxGeometry(0.22, 0.62, 1.1));
    const wings = [];
    for (const s of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(s * 0.68, 1.15, 0);
      const w = new THREE.Mesh(wingGeo, cream);
      w.position.set(s * 0.1, -0.1, 0);
      w.castShadow = true;
      p.add(w);
      g.add(p);
      wings.push(p);
    }

    g.userData = { wingL: wings[0], wingR: wings[1] };
    return g;
  }

  _buildCoastalRivals() {
    const lh = (this.world && this.world.landmarks && this.world.landmarks.lighthouse) || { x: 96, z: -124 };
    const lhCliffY = this._getTerrainY(lh.x, lh.z);
    const pinchyY = this._getTerrainY(36, 14);

    const specs = [
      {
        id: 'squawk',
        name: 'CAPT. SQUAWK',
        role: 'FRY CARTEL BOSS',
        accent: '#ffbe0b',
        accentHex: 0xffbe0b,
        compassIcon: '🦅',
        markerHeight: 3.3,
        home: new THREE.Vector3(-40.5, 1.2, -12.5),
        turfRadius: 15,
        mesh: this._buildSeagullMesh(),
        canFlyChase: true,
        canThrow: true,
        quotes: {
          turf: [
            '"MINE!! EVERY FRY ON 31ST STREET BELONGS TO THE GULL SYNDICATE!!"',
            '"BACK OFF THE STAGE, FURBALL!! THIS VINEGAR FRY BUCKET IS MINE!!"'
          ],
          scream: [
            '"OH YOU THINK YOU CAN OUT-SQUAWK A SEAGULL?! WAR IT IS!!"',
            '"MY EARS!! NOBODY SHRIEKS LOUDER THAN CAPT. SQUAWK!!"'
          ],
          trick: [
            '"DOING 900s OVER MY FRY EMPIRE?! UNACCEPTABLE!!"',
            '"SHOWOFF!! WAIT TILL MY FLOCK DROPS COCONUTS ON YOU!!"'
          ],
          steal: '"MY GOLDEN BOARDWALK FRIES!! STOP THAT RODENT!!"',
          parry: '"SQUAWK!! YOU PARRIED MY OWN COCONUT BACK INTO MY BEAK?!"',
          chase: [
            '"SCRAMBLE THE SEAGULL SQUADRON!! DIVE-BOMB FORMATION!!"',
            '"NO ONE STEALS FRIES AT NEPTUNE\'S PARK AND WALKS AWAY!!"'
          ]
        }
      },
      {
        id: 'pinchy',
        name: 'KING PINCHY',
        role: 'BOARDWALK CRAB BOSS',
        accent: '#e63946',
        accentHex: 0xe63946,
        compassIcon: '🦀',
        markerHeight: 2.8,
        home: new THREE.Vector3(36, pinchyY, 14),
        turfRadius: 15,
        mesh: this._buildCrabMesh(),
        canFlyChase: false,
        canThrow: true,
        quotes: {
          turf: [
            '"*SNAP-SNAP* YOU\'RE STEPPING ON MY BEACH TOWEL, TINY!!"',
            '"CHECK THE SHADES — THIS PIER ENTRANCE IS CRAB TERRITORY!!"'
          ],
          scream: [
            '"*FURIOUS CLAW CLACKING* YOU JUST SCRATCHED MY SUNGLASSES!!"',
            '"BIG MISTAKE YELLING AT A 300-POUND CRAB!!"'
          ],
          trick: [
            '"FANCY FLIP! LET\'S SEE YOU DO IT SIDEWAYS!!"',
            '"STOP SHOWBOATING OVER MY SANDCASTLE REAL ESTATE!!"'
          ],
          parry: '"OW!! RIGHT IN THE CARAPACE!!"',
          chase: [
            '"ENGAGING TURBO SIDEWAYS SCUTTLE!! *SNAP SNAP!!*"',
            '"OH I AM PINCHING THAT FLUFFY TAIL TODAY!!"'
          ]
        }
      },
      {
        id: 'pete',
        name: 'SURFER PETE',
        role: 'LIGHTHOUSE PELICAN',
        accent: '#38e8ff',
        accentHex: 0x38e8ff,
        compassIcon: '🏄',
        markerHeight: 3.4,
        // Perched high atop the Cape Henry Cliff Lighthouse observation balcony!
        home: new THREE.Vector3(lh.x, lhCliffY + 19.75, lh.z + 3.2),
        turfRadius: 16,
        mesh: this._buildPelicanMesh(),
        canFlyChase: true,
        canThrow: true,
        quotes: {
          turf: [
            '"WHOA DUDE, CHILL... THIS LIGHTHOUSE CLIFF IS FOR GOOD VIBES ONLY."',
            '"EASY BRO, YOU\'RE BLOCKING MY SUNSET SWELL CHECK."'
          ],
          scream: [
            '"WHOA NOT COOL DUDE!! YOU JUST KILLED MY WHOLE ZEN!!"',
            '"ALRIGHT BRO, THAT SCREAM WAS TOTALLY UNCALLED FOR!!"'
          ],
          trick: [
            '"GNARLY STUNT, BRO — WAIT, DON\'T GRIND MY BEACON!!"',
            '"OKAY SHOWOFF, TIME TO DROP IN ON YOUR PARADE!!"'
          ],
          parry: '"GNARLY RETURN TO SENDER, BRO!!"',
          chase: [
            '"THAT\'S IT, DUDE!! ENGAGING MAX SWELL PURSUIT!!"',
            '"YOU JUST RUINED THE HIGH TIDE!! EAT TROPICAL COCONUTS!!"'
          ]
        }
      }
    ];

    for (let i = 0; i < specs.length; i++) this.registerRival(specs[i]);
  }

  /* =========================================================================
   * 3. SPLINE-PATROLLING BEACH PATROL LIFEGUARD BUGGY (SHORELINE + BIKE LANE!)
   * ========================================================================= */
  _buildLifeguardBuggy() {
    const root = new THREE.Group();
    const shell = new THREE.Group();
    root.add(shell);

    const yellow = this._mat(0xffbe0b, 0.42, 0.18);
    const redCross = this._mat(0xe63946, 0.48, 0.1);
    const darkTire = this._mat(0x1b2028, 0.85, 0.12);
    const rollBarMat = this._mat(0xdce6f0, 0.35, 0.65);
    const strobeMat = new THREE.MeshStandardMaterial({
      color: 0xff7b00,
      emissive: new THREE.Color(0xff5500),
      emissiveIntensity: 1.6,
      roughness: 0.2,
      flatShading: true
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 3.6), yellow);
    chassis.position.y = 0.92;
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    shell.add(chassis);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.42, 1.5), yellow);
    hood.position.set(0, 1.48, 0.85);
    shell.add(hood);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.36, 0.4), darkTire);
    bumper.position.set(0, 0.62, 1.88);
    shell.add(bumper);

    const board = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 2.4, 5, 8), redCross);
    board.rotation.x = Math.PI / 2;
    board.scale.set(1.0, 1.0, 0.28);
    board.position.set(0, 2.28, -0.1);
    board.castShadow = true;
    shell.add(board);

    const pillarGeo = this._trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6));
    for (const sx of [-1.05, 1.05]) {
      for (const sz of [-1.1, 0.4]) {
        const p = new THREE.Mesh(pillarGeo, rollBarMat);
        p.position.set(sx, 1.72, sz);
        shell.add(p);
      }
    }

    const strobe = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.36, 8), strobeMat);
    strobe.position.set(0, 2.55, 0.45);
    shell.add(strobe);

    const wheels = [];
    const wheelGeo = this._trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 0.45, 10));
    for (const wx of [-1.42, 1.42]) {
      for (const wz of [-1.15, 1.15]) {
        const w = new THREE.Mesh(wheelGeo, darkTire);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.56, wz);
        w.castShadow = true;
        root.add(w);
        wheels.push(w);
      }
    }

    const route = createPatrolRoute(BUGGY_PATROL_WAYPOINTS, {
      closed: true,
      tension: 0.35,
      getTerrainHeight: (x, z) => this._getTerrainY(x, z),
      yOffset: 0
    });

    const pos = new THREE.Vector3();
    const initPose = route.sample(0, pos, this._tanScratch);
    root.position.copy(pos);
    root.rotation.set(initPose.pitch, initPose.yaw, 0, 'YXZ');
    this._addToScene(root);

    this.buggy = {
      root,
      shell,
      wheels,
      strobeMat,
      route,
      pos,
      progress: 0,
      speed: 14.5, // meters per second cruising the shoreline & boardwalk bike lane!
      hitCooldown: 0,
      squish: 0,
      squishVel: 0,
      sandTimer: 0
    };

    this._buggyCompassEntry = {
      id: 'beach_buggy',
      icon: '🚙',
      color: '#ffbe0b',
      pos,
      chasing: false,
      annoyed: false,
      clampAtEdges: false
    };
    this._rebuildCompassCache();
  }

  /* =========================================================================
   * 4. 14 STROLLING SUNBURNED BOARDWALK TOURISTS WITH FRY CUPS
   * ========================================================================= */
  _buildStrollingTourists() {
    const skinMat = this._mat(0xffbfa0, 0.8);
    const shortsMat = this._mat(0x2a6f97, 0.85);
    const hatStraw = this._mat(0xf4d35e, 0.88);
    const fryCupMat = this._mat(0xe63946, 0.55);

    const legsGeo = this._trackGeo(new THREE.BoxGeometry(0.36, 0.55, 0.28));
    const shirtGeo = this._trackGeo(new THREE.CylinderGeometry(0.32, 0.4, 0.98, 7));
    const headGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.28, 0));
    const brimGeo = this._trackGeo(new THREE.CylinderGeometry(0.48, 0.48, 0.06, 9));
    const cupGeo = this._trackGeo(new THREE.CylinderGeometry(0.11, 0.08, 0.24, 6));

    // Clean, obstacle-free circuits across Neptune Plaza, North/South Boardwalk & Open Beach
    const paths = [
      { cx:  0, cz:   0, r: 11.2 }, // King Neptune Plaza ring
      { cx:  0, cz: -64, r:  6.0 }, // North Boardwalk Promenade
      { cx:  0, cz:  66, r:  6.0 }, // South Boardwalk Promenade
      { cx: 34, cz: -22, r:  5.5 }  // Open North Beach Sand
    ];

    for (let i = 0; i < 14; i++) {
      const p = paths[i % paths.length];
      const g = new THREE.Group();

      const legs = new THREE.Mesh(legsGeo, shortsMat);
      legs.position.y = 0.28;
      const shirt = new THREE.Mesh(shirtGeo, this._mat(TOURIST_SHIRT_COLORS[i % TOURIST_SHIRT_COLORS.length], 0.78));
      shirt.position.y = 0.94;
      shirt.castShadow = true;
      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.64;
      const hat = new THREE.Mesh(brimGeo, hatStraw);
      hat.position.y = 1.88;
      const fries = new THREE.Mesh(cupGeo, fryCupMat);
      fries.position.set(0.38, 1.12, 0.26);

      g.add(legs, shirt, head, hat, fries);

      const angle = (i / 14) * Math.PI * 2;
      const rad = p.r + (i % 3) * 1.05;
      const gx = p.cx + Math.cos(angle) * rad;
      const gz = p.cz + Math.sin(angle) * rad;
      const gy = this._getTerrainY(gx, gz);
      g.position.set(gx, gy, gz);
      this._addToScene(g);

      this.tourists.push({
        id: i,
        mesh: g,
        fries,
        cx: p.cx,
        cz: p.cz,
        r: rad,
        angle,
        speed: (i % 2 === 0 ? 1 : -1) * (0.15 + (i % 4) * 0.03),
        panicTimer: 0,
        hopPhase: Math.random() * Math.PI * 2,
        pos: new THREE.Vector3(gx, gy, gz)
      });
    }
  }

  /* =========================================================================
   * 5. COASTAL CHAOS PROPS (FRY CUPS, SMOOTHIES, SANDCASTLES, TIKI LANTERNS, COOLERS)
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
      label: opts.label || 'BOARDWALK SMASH',
      points: opts.points ?? 120,
      category,
      hanging: Boolean(opts.hanging),
      homeHanging: Boolean(opts.hanging),
      swayPhase: Math.random() * Math.PI * 2,
      particleColor: opts.particleColor ?? (PROP_PARTICLE_COLORS[category] || 0xffbe0b),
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

  _buildCoastalChaosProps() {
    const cupRed = this._mat(0xe63946, 0.45);
    const smoothieTeal = this._mat(0x48e5c2, 0.35);
    const fryGold = this._mat(0xffd166, 0.6);
    const plateWhite = this._mat(0xfafafa, 0.55);

    const cupGeo = this._trackGeo(new THREE.CylinderGeometry(0.17, 0.13, 0.36, 7));
    const fryTopGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.14, 0));
    const plateGeo = this._trackGeo(new THREE.CylinderGeometry(0.32, 0.25, 0.06, 8));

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
        const g = new THREE.Group();
        const cup = new THREE.Mesh(cupGeo, i % 2 === 0 ? cupRed : smoothieTeal);
        cup.castShadow = true;
        const top = new THREE.Mesh(fryTopGeo, fryGold);
        top.position.y = 0.2;
        g.add(cup, top);
        this._registerProp(
          g,
          toWorld((i - 1) * 1.15, tbl.y + 0.18, i % 2 ? 0.45 : -0.45),
          0.22,
          i % 2 === 0 ? 'FRY CUP FLIP' : 'SMOOTHIE SPILL',
          120,
          'fries',
          false,
          0,
          0.16
        );
      }

      for (let j = 0; j < 2; j++) {
        const lx = j === 0 ? -0.65 : 0.65;
        const lz = j === 0 ? -0.15 : 0.2;
        const pl = new THREE.Mesh(plateGeo, plateWhite);
        pl.castShadow = true;
        this._registerProp(pl, toWorld(lx, tbl.y + 0.05, lz), 0.3, 'BOARDWALK BUFFET', 130, 'fries', false, 0, 0.06);
      }
    }

    const sandMat = this._mat(0xe6bf7a, 0.92);
    const flagMat = this._mat(0xff4d6d, 0.65);
    const baseGeo = this._trackGeo(new THREE.BoxGeometry(0.9, 0.56, 0.9));
    const turretGeo = this._trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.72, 7));
    const roofGeo = this._trackGeo(new THREE.ConeGeometry(0.22, 0.3, 7));

    for (let i = 0; i < this.world.gnomeSpots.length; i++) {
      const spot = this.world.gnomeSpots[i];
      const g = new THREE.Group();
      const base = new THREE.Mesh(baseGeo, sandMat);
      base.position.y = 0.28;
      base.castShadow = true;
      g.add(base);

      for (const [tx, tz] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) {
        const tur = new THREE.Mesh(turretGeo, sandMat);
        tur.position.set(tx, 0.36, tz);
        const cap = new THREE.Mesh(roofGeo, flagMat);
        cap.position.set(tx, 0.86, tz);
        g.add(tur, cap);
      }

      const surfY = this._getSurfaceY(spot.x, spot.z, this._getTerrainY(spot.x, spot.z) + 2.5);
      this._registerProp(g, new THREE.Vector3(spot.x, surfY + 0.02, spot.z), 0.56, 'SANDCASTLE SMASH', 180, 'sandcastle', false, 0, 0.28);
    }

    const lanternGeo = this._trackGeo(new THREE.OctahedronGeometry(0.38, 0));
    const lanternMat = this._glowMat(0xff9f43, 1.15);
    for (let i = 0; i < this.world.feederHooks.length; i++) {
      const h = this.world.feederHooks[i];
      const lan = new THREE.Mesh(lanternGeo, lanternMat);
      lan.castShadow = true;
      this._registerProp(lan, new THREE.Vector3(h.x, h.y, h.z), 0.52, 'TIKI LANTERN SMASH', 220, 'lantern', true, 0, 0.38);
    }

    const coolerGeo = this._trackGeo(new THREE.BoxGeometry(0.75, 0.55, 0.5));
    const coolerColors = [0x38e8ff, 0xff4d6d, 0x48e5c2, 0xffbe0b];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2;
      const r = i < 8 ? 13.8 : 30.0;
      let cx = Math.cos(a) * r;
      const cz = Math.sin(a) * r;
      // Keep coolers clear of the painted Bike Lane patrol corridor (x = -12..-8)
      if (cx > -12.5 && cx < -7.5) cx = cx < -10 ? -14.0 : -6.5;
      const surfY = this._getSurfaceY(cx, cz, this._getTerrainY(cx, cz) + 2.5);
      const box = new THREE.Mesh(coolerGeo, this._mat(coolerColors[i % coolerColors.length], 0.45));
      box.castShadow = true;
      this._registerProp(box, new THREE.Vector3(cx, surfY + 0.28, cz), 0.38, 'COOLER PUNT', 110, 'cooler', false, a, 0.28);
    }
  }

  /* =========================================================================
   * 6. TERRAIN-PLANTED OCEAN BLOWHOLE UPDRAFTS & SUNSET SURF BOOST RINGS
   * ========================================================================= */
  addUpdraft(cfg) {
    if (!this._updraftGeos) {
      this._updraftGeos = {
        rock: this._trackGeo(new THREE.DodecahedronGeometry(1.15, 0)),
        vent: this._trackGeo(new THREE.CylinderGeometry(0.75, 0.95, 0.7, 9)),
        spray: this._trackGeo(new THREE.DodecahedronGeometry(0.24, 0)),
        rings: [
          this._trackGeo(new THREE.TorusGeometry(2.2, 0.08, 5, 18)),
          this._trackGeo(new THREE.TorusGeometry(2.75, 0.08, 5, 18)),
          this._trackGeo(new THREE.TorusGeometry(3.3, 0.08, 5, 18))
        ]
      };
    }

    const gy = Number.isFinite(cfg.baseY) ? cfg.baseY : this._getTerrainY(cfg.x, cfg.z);
    const rockMat = this._mat(0x6e7882, 0.9);
    const foamMat = this._glowMat(0x7ee8fa, 0.9);

    const root = new THREE.Group();
    root.position.set(cfg.x, gy, cfg.z);

    const rock = new THREE.Mesh(this._updraftGeos.rock, rockMat);
    rock.scale.set(1.4, 0.6, 1.4);
    rock.position.y = 0.45;
    rock.castShadow = true;
    root.add(rock);

    const vent = new THREE.Mesh(this._updraftGeos.vent, foamMat);
    vent.position.y = 0.95;
    root.add(vent);

    const rings = [];
    for (let r = 0; r < 3; r++) {
      const ring = new THREE.Mesh(
        this._updraftGeos.rings[r],
        new THREE.MeshBasicMaterial({ color: 0xb8f5ff, transparent: true, opacity: 0.62 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.2 + r * 6.0;
      root.add(ring);
      rings.push({ mesh: ring, offset: r * 0.33 });
    }

    const droplets = [];
    for (let i = 0; i < 16; i++) {
      const dr = new THREE.Mesh(this._updraftGeos.spray, foamMat);
      root.add(dr);
      droplets.push({
        mesh: dr,
        phase: (i / 16) * Math.PI * 2,
        heightFrac: Math.random(),
        radius: 1.0 + (i % 4) * 0.56,
        speed: 0.35 + (i % 3) * 0.09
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
      droplets,
      boostCooldown: 0
    };
    this.updrafts.push(entry);
    return entry;
  }

  _buildOceanBlowholeUpdrafts() {
    const spots = [
      { x:  36, z:  -10, height: 25 }, // Pier Entrance & Neptune thermal
      { x: -30, z:   14, height: 24 }, // Bandshell & Tiki Bar thermal
      { x:  74, z: -106, height: 28 }, // Cape Henry Cliff ascent blowhole!
      { x: -64, z:  114, height: 27 }, // Pirate Cove Lagoon mast blowhole!
      { x: 136, z:   14, height: 28 }, // Deep-Ocean Mid-Pier geyser!
      { x: -70, z:  -54, height: 24 }  // West Hotel Rooftop Pool ascent thermal!
    ];
    for (let i = 0; i < spots.length; i++) this.addUpdraft(spots[i]);
  }

  addBoostRing(cfg) {
    if (!this._ringOuterGeo) {
      this._ringOuterGeo = this._trackGeo(new THREE.TorusGeometry(2.4, 0.18, 8, 26));
      this._ringInnerGeo = this._trackGeo(new THREE.TorusGeometry(1.95, 0.06, 6, 22));
    }

    const group = new THREE.Group();
    group.position.set(cfg.x, cfg.y, cfg.z);
    group.rotation.y = cfg.yaw || 0;

    const colorHex = cfg.color ?? (this.boostRings.length % 2 === 0 ? 0xffbe0b : 0x38e8ff);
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

  _buildSunsetSurfRings() {
    const configs = [
      { x:   0, y: 14.5, z:  14, yaw: 0.0 },        // South Neptune approach
      { x:  84, y: 10.5, z:   0, yaw: Math.PI / 2 },// 165m Fishing Pier mid-span
      { x: 116, y: 15.5, z:  24, yaw: -0.4 },       // Above Giant Inflatable Orca
      { x: 176, y: 20.5, z:   0, yaw: Math.PI / 2 },// Above Two-Story Pier Pavilion!
      { x:  58, y: 17.5, z: 108, yaw: 0.5 },        // Above SE Beach Volleyball Arena
      { x: -74, y: 19.5, z: 124, yaw: -0.6 },       // Above SW Pirate Ship Mast
      { x: -76, y: 16.5, z:  42, yaw: Math.PI / 2 } // Launch off Parking Garage Roof!
    ];
    for (let i = 0; i < configs.length; i++) this.addBoostRing(configs[i]);
  }

  /* =========================================================================
   * 7. COASTAL "S - U - R - F" LETTER HUNT (+10,000 BONUS!)
   * ========================================================================= */
  _createBlockLetterMesh(char) {
    const group = new THREE.Group();
    if (!this._surfLetterMat) {
      this._surfLetterMat = new THREE.MeshStandardMaterial({
        color: 0xffbe0b,
        emissive: new THREE.Color(0xff6b35),
        emissiveIntensity: 0.72,
        roughness: 0.2,
        metalness: 0.65,
        flatShading: true
      });
      this._letterHaloGeo = this._trackGeo(new THREE.TorusGeometry(1.25, 0.06, 6, 20));
      this._letterHaloMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.75 });
    }

    const addBar = (w, h, x, y, rotZ = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.36), this._surfLetterMat);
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
    } else if (char === 'U') {
      addBar(0.32, 1.55, -0.52, 0.05);
      addBar(0.32, 1.55,  0.52, 0.05);
      addBar(1.36, 0.32,  0.0, -0.68);
    } else if (char === 'R') {
      addBar(0.32, 1.65, -0.48, 0);
      addBar(1.12, 0.3,   0.04, 0.68);
      addBar(1.06, 0.28,  0.02, 0.04);
      addBar(0.3,  0.76,  0.46, 0.36);
      addBar(0.3,  0.92,  0.22, -0.38, 0.45);
    } else if (char === 'F') {
      addBar(0.32, 1.65, -0.46, 0);
      addBar(1.22, 0.32,  0.08, 0.68);
      addBar(0.96, 0.3,  -0.04, 0.04);
    }

    const ring = new THREE.Mesh(this._letterHaloGeo, this._letterHaloMat);
    group.add(ring);
    return group;
  }

  _buildSURFLetters() {
    const posS = new THREE.Vector3(0.4, 5.1, -26);

    const fest = this.splines.festoonSplines && this.splines.festoonSplines[0];
    const posU = fest
      ? fest.curve.getPointAt(0.5).clone().add(new THREE.Vector3(0, 1.25, 0))
      : new THREE.Vector3(-38, 8.5, -26);

    const zip = this.splines.ziplineSplines && this.splines.ziplineSplines[0];
    const posR = zip
      ? zip.curve.getPointAt(0.5).clone().add(new THREE.Vector3(0, 1.3, 0))
      : new THREE.Vector3(142, 20.0, -54);

    const loop = this.splines.perimeterLoopSpline;
    const posF = loop
      ? loop.curve.getPointAt(0.14).clone().add(new THREE.Vector3(0, 1.35, 0))
      : new THREE.Vector3(176, 22.8, -26);

    for (const [char, pos] of [['S', posS], ['U', posU], ['R', posR], ['F', posF]]) {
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
      if (this.juice) this.juice.spawnComicText('HIGH TIDE 2×!!', '#ff4d6d');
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
    if (this.juice) this.juice.spawnComicText('BEACH LEGEND!', '#ffbe0b');
    if (this.bus) this.bus.emit('goal:completed', { id: g.id, title: g.title, bonus: g.bonus });
  }

  _checkFriesGoal() {
    const g = this._goalById.get('fries');
    if (!g || g.done) return;
    if (this.squawkScreamedAt && this.fryBucketStolen) {
      this._completeGoal('fries');
    } else if (this.squawkScreamedAt) {
      g.progressText = "Screamed! Now steal Capt. Squawk's Golden Fry Bucket!";
      if (this.bus) this.bus.emit('goals:dirty', {});
    } else if (this.fryBucketStolen) {
      g.progressText = 'Fries stolen! Now scream (E) at Capt. Squawk!';
      if (this.bus) this.bus.emit('goals:dirty', {});
    }
  }

  _onFriesPropHit(propId) {
    const g = this._goalById.get('tiki');
    if (!g || g.done) return;
    this.friesKnockedThisCombo.add(propId);
    const count = this.friesKnockedThisCombo.size;
    g.progressText = `Knock 8 fry/smoothie items in 1 combo (${count}/8)`;

    const pinchy = this._rivalById.get('pinchy');
    if (pinchy) this._addPettiness(pinchy, 0.16);

    if (count >= 8) this._completeGoal('tiki');
    else if (this.bus) this.bus.emit('goals:dirty', {});
  }

  _startleTourist(tourist) {
    if (tourist.panicTimer > 0.4) return;
    tourist.panicTimer = 3.2;
    tourist.fries.visible = false;

    this._v1.set(tourist.pos.x, tourist.pos.y + 1.4, tourist.pos.z);
    this.world.spawnParticles(this._v1, 8, 0xffbe0b, 5.2, 0.45, 0.75);
    this.tricks.addChaosBonus('SCARED A BEACHGOER', 160);
    this.sound.playChaosPop();

    if (this.touristToastCooldown <= 0 && this.toastCooldown <= 0) {
      this.touristToastCooldown = 7.0;
      this.toastCooldown = 2.4;
      const q = TOURIST_QUOTES[tourist.id % TOURIST_QUOTES.length];
      this.hud.showDramaToast('tourist', 'BOARDWALK TOURIST', 'VA BEACH VACATIONER', q, '#ffbe0b');
    }

    const goal = this._goalById.get('beachgoers');
    if (goal && !goal.done) {
      this.startledTourists.add(tourist.id);
      const c = this.startledTourists.size;
      goal.progressText = `Startle 6 strolling beach tourists (${c}/6)`;
      if (c >= 6) this._completeGoal('beachgoers');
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
          if (p.category === 'fries') this._onFriesPropHit(p.id);
          this._emitPropSmashed(p, p.label, p.points);
        }
      }
    }

    if (awardBonus && blasted > 0) {
      this.tricks.addChaosBonus(`BEACH BLAST ×${blasted}`, Math.min(600, blasted * 90));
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
        if (r.id === 'squawk') {
          this.squawkScreamedAt = true;
          this._checkFriesGoal();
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
          this._v1.y += 1.2;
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
      this.tricks.addTrick('COCONUT PARRY', 450 * deflected, true, true);
      if (typeof this.sound.playParry === 'function') this.sound.playParry();
      else this.sound.playGrindSnap();
      this.world.spawnParticles(pos, 14, 0x38e8ff, 8.0, 0.45, 0.95);
      if (this.juice) {
        this.juice.triggerHitStop(0.04);
        this.juice.addScreenShake(0.24);
        this.juice.spawnComicText('COCONUT PARRY!!', '#38e8ff');
      }
      if (this.bus) this.bus.emit('drama:deflect', { count: deflected });
    }

    const rSq = radius * radius;
    for (let i = 0; i < this.tourists.length; i++) {
      if (this.tourists[i].pos.distanceToSquared(pos) < rSq) {
        this._startleTourist(this.tourists[i]);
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
        if (p.category === 'fries') this._onFriesPropHit(p.id);
        this._emitPropSmashed(p, p.label, p.points);
      }
    }
    if (blasted > 0) {
      this.tricks.addChaosBonus(`BOARDWALK SCREAM ×${blasted}`, Math.min(600, blasted * 90));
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
        if (this.juice) this.juice.spawnComicText('GNARLY!!', '#ffbe0b');
      }
    }
  }

  _spawnRivalCoconut(owner, targetPos) {
    const mesh = new THREE.Mesh(this._projGeo, this._projMat);
    mesh.position.copy(owner.pos);
    mesh.position.y += 1.4;
    this.scene.add(mesh);

    this._v1.copy(targetPos).sub(mesh.position);
    const flightTime = THREE.MathUtils.clamp(this._v1.length() / 24, 0.45, 1.3);
    const vel = new THREE.Vector3(
      this._v1.x / flightTime,
      (this._v1.y + 0.5 * 22 * flightTime * flightTime) / flightTime,
      this._v1.z / flightTime
    );
    this.projectiles.push({ mesh, vel, life: 3.0, ownerId: owner.id, deflected: false });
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
    this._heatCache.rivalName = hottest ? hottest.name.split(' ')[0] : 'SQUAWK';
    return this._heatCache;
  }

  /* =========================================================================
   * PER-FRAME SIMULATION
   * ========================================================================= */
  update(dt, ctx) {
    const squirrel = ctx.squirrel;
    this.time += dt;
    this.toastCooldown = Math.max(0, this.toastCooldown - dt);
    this.touristToastCooldown = Math.max(0, this.touristToastCooldown - dt);
    this._dominoBonusCooldown = Math.max(0, this._dominoBonusCooldown - dt);

    this._updateFryBucketAndLava(dt, squirrel);
    this._updateRivals(dt, squirrel);
    if (this.buggyEnabled) this._updateBuggy(dt, squirrel);
    this._updateTourists(dt, squirrel);
    this._updateProps(dt, squirrel);
    this._updateUpdrafts(dt, squirrel);
    this._updateBoostRings(dt, squirrel);
    this._updateSURFLetters(dt, squirrel);
  }

  _updateFryBucketAndLava(dt, squirrel) {
    const sqPos = squirrel.position;

    if (this.fryBucket && !this.fryBucketStolen) {
      this.fryBucket.rotation.y += 2.3 * dt;
      this.fryBucket.position.y = this.fryBucketPos.y + Math.sin(this.time * 3.4) * 0.16;
      if (sqPos.distanceToSquared(this.fryBucketPos) < 5.29) {
        this.fryBucketStolen = true;
        this.fryBucket.visible = false;
        this.sound.playAcornPickup();
        this.world.spawnParticles(this.fryBucketPos, 20, 0xffd700, 8.0, 0.65, 1.2);
        this.tricks.addTrick("SQUAWK'S GOLDEN FRY BUCKET", 650, true, true);
        if (this.juice) this.juice.spawnComicText('FRY HEIST!!', '#ffd700');
        const squawk = this._rivalById.get('squawk');
        if (squawk) {
          this._addPettiness(squawk, 1.0);
          this._speak(squawk, 'steal', true);
        }
        this._checkFriesGoal();
      }
    }

    const lavaGoal = this._goalById.get('sandlava');
    if (lavaGoal && !lavaGoal.done) {
      const onSand = typeof squirrel.isTouchingTerrain === 'function'
        ? squirrel.isTouchingTerrain(0.35)
        : (squirrel.grounded && Math.abs(sqPos.y - this._getTerrainY(sqPos.x, sqPos.z)) < 0.35);
      if (onSand) {
        if (this.lavaTimer !== 0 || this.lavaGrinds !== 0) {
          this.lavaTimer = 0;
          this.lavaGrinds = 0;
          this.lastLavaSplineId = -1;
          this._lastLavaTenth = -1;
          lavaGoal.progressText = 'Stay elevated 20s + 3 grinds (0.0s • 0/3)';
        }
      } else {
        this.lavaTimer += dt;
        if (this.lavaTimer >= 20.0 && this.lavaGrinds >= 3) {
          this._completeGoal('sandlava');
        } else {
          const tenth = Math.floor(this.lavaTimer * 10);
          if (tenth !== this._lastLavaTenth) {
            this._lastLavaTenth = tenth;
            lavaGoal.progressText = `Stay elevated 20s + 3 grinds (${this.lavaTimer.toFixed(1)}s • ${Math.min(3, this.lavaGrinds)}/3)`;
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
        const chaseSpeed = r.canFlyChase ? 13.5 : 10.6;
        const dx = sqPos.x - r.pos.x;
        const dz = sqPos.z - r.pos.z;
        const horizDist = Math.hypot(dx, dz);
        if (horizDist > 5.8) {
          r.pos.x = THREE.MathUtils.clamp(r.pos.x + (dx / horizDist) * chaseSpeed * dt, bounds.minX, bounds.maxX);
          r.pos.z = THREE.MathUtils.clamp(r.pos.z + (dz / horizDist) * chaseSpeed * dt, bounds.minZ, bounds.maxZ);
        }
        const groundY = this._getTerrainY(r.pos.x, r.pos.z);
        const targetY = r.canFlyChase ? Math.max(sqPos.y + 2.2, groundY + 4.8) : groundY;
        r.pos.y += (targetY - r.pos.y) * Math.min(1, dt * 8.0);
        r.mesh.rotation.y = Math.atan2(dx, dz);

        if (r.canThrow) {
          r.throwCooldown -= dt;
          if (r.throwCooldown <= 0 && dist < 36) {
            r.throwCooldown = 2.1;
            this._spawnRivalCoconut(r, sqPos);
          }
        }
      } else {
        r.pos.lerp(r.home, Math.min(1, dt * 2.2));
        r.mesh.rotation.y = Math.atan2(sqPos.x - r.pos.x, sqPos.z - r.pos.z);
      }

      const ud = r.mesh.userData;
      if (ud && ud.wingL && ud.wingR) {
        const flap = Math.sin(this.time * (r.chasing ? 15.0 : 4.2) + i) * (r.chasing ? 0.72 : 0.14);
        ud.wingL.rotation.z = -0.15 - flap;
        ud.wingR.rotation.z = 0.15 + flap;
      }
      if (ud && ud.clawL && ud.clawR) {
        const snap = Math.sin(this.time * (r.chasing ? 16.0 : 5.0)) * 0.35;
        ud.clawL.rotation.y = snap;
        ud.clawR.rotation.y = -snap;
      }

      const hopY = (!r.canFlyChase && r.chasing && r.stunTimer <= 0)
        ? Math.abs(Math.sin(this.time * 13.0 + i)) * 0.34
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
          this._v1.set(r.pos.x, r.pos.y + 1.3, r.pos.z);
          if (p.mesh.position.distanceToSquared(this._v1) < rivalHitRadSq) {
            hitRival = true;
            r.stunTimer = 2.0;
            this.sound.playBonk(1.4);
            this.world.spawnParticles(this._v1, 16, 0x38e8ff, 8.0, 0.5, 1.05);
            this.tricks.addTrick(`BONKED ${r.name.split(' ')[0]}`, 500, true, true);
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
        this.world.spawnParticles(p.mesh.position, 12, 0xffbe0b, 6.5, 0.45, 0.9);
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

  _updateBuggy(dt, squirrel) {
    const b = this.buggy;
    if (!b || !b.route) return;

    b.hitCooldown = Math.max(0, b.hitCooldown - dt);
    b.progress = (b.progress + (b.speed * dt) / Math.max(1, b.route.length)) % 1.0;

    const pose = b.route.sample(b.progress, b.pos, this._tanScratch);
    const fwdX = this._tanScratch.x;
    const fwdZ = this._tanScratch.z;

    b.root.position.copy(b.pos);
    b.root.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');

    const wheelSpin = (b.speed / 0.56) * dt;
    for (let i = 0; i < b.wheels.length; i++) b.wheels[i].rotation.x += wheelSpin;
    b.strobeMat.emissiveIntensity = Math.sin(this.time * 14.0) > 0 ? 2.4 : 0.25;

    const acc = -150 * b.squish - 10 * b.squishVel;
    b.squishVel += acc * dt;
    b.squish += b.squishVel * dt;
    const sy = Math.max(0.62, 1 + b.squish * 0.4);
    b.shell.scale.set(1 - b.squish * 0.18, sy, 1 - b.squish * 0.18);

    b.sandTimer -= dt;
    if (b.sandTimer <= 0) {
      b.sandTimer = 0.2;
      this._v1.set(b.pos.x - fwdX * 1.4, b.pos.y + 0.3, b.pos.z - fwdZ * 1.4);
      this.world.spawnParticles(this._v1, 1, 0xf2d194, 3.0, 0.35, 0.65);
    }

    if (b.hitCooldown > 0) return;

    const sqPos = squirrel.position;
    const dx = sqPos.x - b.pos.x;
    if (Math.abs(dx) >= 2.7) return;
    const dz = sqPos.z - b.pos.z;
    if (Math.abs(dz) >= 2.7) return;
    if (dx * dx + dz * dz >= 2.7 * 2.7) return;

    const relY = sqPos.y - b.pos.y;
    if (relY < -0.8 || relY > 3.2) return;

    if (squirrel.state === 'RAGDOLL' && relY <= 3.0) {
      b.hitCooldown = 0.65;
      b.squishVel = -9.5;
      this._v1.set(dx, 0, dz);
      if (this._v1.lengthSq() < 0.01) this._v1.set(fwdX, 0, fwdZ);
      this._v1.normalize();

      squirrel.position.x = b.pos.x + this._v1.x * 2.8;
      squirrel.position.z = b.pos.z + this._v1.z * 2.8;
      squirrel.position.y = Math.max(squirrel.position.y, b.pos.y + 1.25);
      squirrel.velocity.set(this._v1.x * 17.5, Math.max(squirrel.velocity.y, 12.5), this._v1.z * 17.5);
      squirrel.ragdollAngVel.set(18, 14, -18);

      const fraud = this.tricks.onRagdollImpact('buggy');
      if (fraud) {
        this._v2.set(b.pos.x, b.pos.y + 1.8, b.pos.z);
        this.world.spawnParticles(this._v2, 22, 0xfff35c, 9.5, 0.7, 1.3);
        this.world.spawnShockwave(b.pos);
        this.hud.showDramaToast('buggy', 'BEACH PATROL ATV', 'VA BEACH LIFEGUARD', '"WHOA— MY BODYCAM SAW YOU DIVE ONTO MY SURF RACK!!"', '#ffbe0b');
      } else {
        this.sound.playBonk(1.3);
      }
    } else if (relY >= 1.35 && relY <= 3.1 && squirrel.velocity.y <= 3.5) {
      b.hitCooldown = 0.45;
      b.squishVel = -11.5;
      squirrel.position.y = b.pos.y + 2.65;
      squirrel.velocity.y = 24.0;
      squirrel.grounded = false;
      squirrel.canGlide = true;
      squirrel.airDashAvailable = true;

      this.sound.playBounce(1.1);
      this.tricks.addTrick('BUGGY VAULT', 500, true, true);
      this._v2.set(b.pos.x, b.pos.y + 2.3, b.pos.z);
      this.world.spawnParticles(this._v2, 16, 0xffe066, 8.0, 0.55, 1.15);
      if (this.juice) {
        this.juice.triggerHitStop(0.04);
        this.juice.addScreenShake(0.32);
        this.juice.spawnComicText('BUGGY VAULT!!', '#ffbe0b');
      }

      if (this.bus) {
        this.bus.emit('chaos:blast', {
          origin: b.pos.clone(),
          radius: 18.0,
          power: 15.0,
          upPower: 11.0,
          awardBonus: false
        });
      }
    } else if (relY < 1.35) {
      b.hitCooldown = 1.25;
      this._v1.set(fwdX, 0, fwdZ);
      this._v2.set(dx, 0, dz);
      if (this._v2.lengthSq() > 0.001) this._v2.normalize();
      this._v1.addScaledVector(this._v2, 0.6).normalize();
      if (this.bus) {
        this.bus.emit('player:launchRagdoll', {
          dir: this._v1.clone(),
          horizontalSpeed: 24.0,
          upSpeed: 14.5,
          reason: 'NO RUNNING ON THE BOARDWALK!'
        });
      }
      this.sound.playBonk(1.5);
      this.hud.showDramaToast('buggy', 'BEACH PATROL ATV', 'VA BEACH LIFEGUARD', '"WHISTLE BLOWN!! NO SQUIRREL PARKOUR IN THE BIKE LANE!"', '#ffbe0b');
      if (this.juice) {
        this.juice.triggerHitStop(0.04);
        this.juice.addScreenShake(0.5);
        this.juice.spawnComicText('LIFEGUARD WHISTLE!', '#ff4d6d');
      }
    }
  }

  _updateTourists(dt, squirrel) {
    const sqPos = squirrel.position;
    const sqSpeed = squirrel.velocity.length();

    for (let i = 0; i < this.tourists.length; i++) {
      const t = this.tourists[i];
      t.angle += t.speed * (t.panicTimer > 0 ? 1.85 : 1.0) * dt;
      t.hopPhase += dt * (t.panicTimer > 0 ? 18.0 : 6.0);

      const nx = t.cx + Math.cos(t.angle) * t.r;
      const nz = t.cz + Math.sin(t.angle) * t.r;
      const ny = this._getTerrainY(nx, nz);
      const vx = nx - t.pos.x;
      const vz = nz - t.pos.z;
      t.pos.set(nx, ny, nz);

      if (t.panicTimer > 0) {
        t.panicTimer -= dt;
        if (t.panicTimer <= 0) t.fries.visible = true;
      }

      const hop = t.panicTimer > 0 ? Math.abs(Math.sin(t.hopPhase)) * 0.65 : Math.abs(Math.sin(t.hopPhase)) * 0.08;
      t.mesh.position.set(nx, ny + hop, nz);
      t.mesh.rotation.y = Math.atan2(vx, vz);

      const dx = sqPos.x - nx;
      if (Math.abs(dx) < 2.5) {
        const dz = sqPos.z - nz;
        if (dx * dx + dz * dz < 6.25 && Math.abs(sqPos.y - ny) < 3.5 && sqSpeed > 6.5) {
          this._startleTourist(t);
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
        p.mesh.rotation.z = Math.sin(this.time * 2.5 + p.swayPhase) * 0.09;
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
              if (p.category === 'fries') this._onFriesPropHit(p.id);
              this._emitPropSmashed(p, label, p.points);

              if (this.juice && (sqSpeed > 13.5 || p.category === 'sandcastle' || p.category === 'lantern')) {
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

            if (q.category === 'fries') this._onFriesPropHit(q.id);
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

      for (let dIdx = 0; dIdx < u.droplets.length; dIdx++) {
        const dr = u.droplets[dIdx];
        dr.heightFrac = (dr.heightFrac + dr.speed * dt) % 1;
        const y = 1.2 + dr.heightFrac * u.height;
        const ang = this.time * 4.5 + dr.phase + dr.heightFrac * Math.PI * 4.5;
        const rad = dr.radius * (0.75 + dr.heightFrac * 0.55);
        dr.mesh.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        dr.mesh.rotation.set(ang * 0.7, ang, ang * 0.5);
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
          this.tricks.addTrick('BLOWHOLE BOOST', 300, true, true);
          this.world.spawnParticles(sqPos, 12, 0x7ee8fa, 6.0, 0.48, 0.95);
          if (this.juice) {
            this.juice.addScreenShake(0.16);
            this.juice.spawnComicText('BLOWHOLE LIFT!!', '#7ee8fa');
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

      const gp = ring.group.position;
      const dx = gp.x - sqPos.x;
      if (Math.abs(dx) > ring.radius) continue;
      const dz = gp.z - sqPos.z;
      if (Math.abs(dz) > ring.radius) continue;
      const dy = gp.y - sqPos.y;
      if (dx * dx + dy * dy + dz * dz <= ring.radius * ring.radius) {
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

        if (typeof this.sound.playSwoop === 'function') this.sound.playSwoop();
        else this.sound.playJump(1.48);

        this.tricks.addTrick('SURF RING BOOST', 350, true, true);
        this.world.spawnParticles(gp, 16, 0xffbe0b, 8.2, 0.55, 1.05);
        if (this.juice) {
          this.juice.addScreenShake(0.2);
          this.juice.spawnComicText('SURF BOOST!!', '#ffbe0b');
        }
      }
    }
  }

  _updateSURFLetters(dt, squirrel) {
    const sqPos = squirrel.position;
    const pickupRadius = 2.4 * (squirrel.getKaijuScale ? Math.min(1.6, squirrel.getKaijuScale()) : 1);
    const rSq = pickupRadius * pickupRadius;

    for (let i = 0; i < this.letters.length; i++) {
      const l = this.letters[i];
      if (l.collected) continue;

      l.mesh.rotation.y += 2.1 * dt;
      l.mesh.position.y = l.baseY + Math.sin(this.time * 3.0 + l.phase) * 0.28;

      const lp = l.mesh.position;
      const dx = lp.x - sqPos.x;
      if (Math.abs(dx) > pickupRadius) continue;
      const dz = lp.z - sqPos.z;
      if (Math.abs(dz) > pickupRadius) continue;
      const dy = lp.y - sqPos.y;

      if (dx * dx + dy * dy + dz * dz <= rSq) {
        l.collected = true;
        l.mesh.visible = false;
        this.letterState[l.char] = true;

        this.sound.playAcornPickup();
        this.tricks.addTrick(`LETTER "${l.char}"`, 500, true, true);
        this.hud.setNutsLetters(this.letterState);
        this.world.spawnParticles(lp, 18, 0xffbe0b, 7.5, 0.55, 1.15);

        if (this.juice) {
          this.juice.addScreenShake(0.2);
          this.juice.spawnComicText(`GOT "${l.char}"!`, '#ffbe0b');
        }

        let count = 0;
        let display = '';
        for (let k = 0; k < SURF_CHARS.length; k++) {
          const ch = SURF_CHARS[k];
          if (k > 0) display += '-';
          if (this.letterState[ch]) { count += 1; display += ch; }
          else display += '_';
        }

        const g = this._goalById.get('surfhunt');
        if (g) {
          g.progressText = `Spell S-U-R-F: ${display} (${count}/4)`;
          if (count >= 4 && !g.done) {
            this._completeGoal('surfhunt');
            this._v3.set(sqPos.x, sqPos.y + 1.0, sqPos.z);
            for (let cIdx = 0; cIdx < CONFETTI_COLORS.length; cIdx++) {
              this.world.spawnParticles(this._v3, 9, CONFETTI_COLORS[cIdx], 10.5, 1.15, 1.15);
            }
            if (this.juice) {
              this.juice.triggerHitStop(0.04);
              this.juice.addScreenShake(0.42);
              this.juice.spawnComicText('S-U-R-F! +10,000!!', '#ffbe0b', 50, 28);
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
    this.touristToastCooldown = 0;
    this._dominoBonusCooldown = 0;
    this.fryBucketStolen = false;
    this.squawkScreamedAt = false;
    if (this.fryBucket) this.fryBucket.visible = true;

    this.friesKnockedThisCombo.clear();
    this.startledTourists.clear();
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

    for (let i = 0; i < this.tourists.length; i++) {
      this.tourists[i].panicTimer = 0;
      this.tourists[i].fries.visible = true;
    }

    for (let i = 0; i < this.updrafts.length; i++) this.updrafts[i].boostCooldown = 0;

    for (let i = 0; i < this.boostRings.length; i++) {
      this.boostRings[i].cooldown = 0;
      this.boostRings[i].group.scale.setScalar(1);
      this.boostRings[i].innerMat.opacity = 0.8;
    }

    if (this.buggy && this.buggy.route) {
      this.buggy.progress = 0;
      const pose = this.buggy.route.sample(0, this.buggy.pos, this._tanScratch);
      this.buggy.root.position.copy(this.buggy.pos);
      this.buggy.root.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ');
      this.buggy.hitCooldown = 0;
      this.buggy.squish = 0;
      this.buggy.squishVel = 0;
      this.buggy.shell.scale.set(1, 1, 1);
    }

    this.letterState = { S: false, U: false, R: false, F: false };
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
      if (m && !(m.userData && m.userData.sharedStyleAsset)) mats.add(m);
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
            if (m && !(m.userData && m.userData.sharedStyleAsset)) mats.add(m);
          }
        }
      });
    }

    if (this._projMat && !(this._projMat.userData && this._projMat.userData.sharedStyleAsset)) mats.add(this._projMat);
    if (this._surfLetterMat && !(this._surfLetterMat.userData && this._surfLetterMat.userData.sharedStyleAsset)) mats.add(this._surfLetterMat);
    if (this._letterHaloMat && !(this._letterHaloMat.userData && this._letterHaloMat.userData.sharedStyleAsset)) mats.add(this._letterHaloMat);

    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();

    this._projGeo = null;
    this._projMat = null;
    this._deflectMat = null;
    this._markerAssets = null;
    this._updraftGeos = null;
    this._ringOuterGeo = null;
    this._ringInnerGeo = null;
    this._surfLetterMat = null;
    this._letterHaloGeo = null;
    this._letterHaloMat = null;
    this.buggy = null;
    this._buggyCompassEntry = null;
    this.fryBucket = null;

    this._rootObjects.length = 0;
    this._sharedGeos.length = 0;
    this._sharedMats.length = 0;
    this._matCache.clear();
    this._compassCache.length = 0;
    this._rivalById.clear();
    this.rivals.length = 0;
    this.props.length = 0;
    this.tourists.length = 0;
    this.updrafts.length = 0;
    this.boostRings.length = 0;
    this.letters.length = 0;
  }
}
