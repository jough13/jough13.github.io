import * as THREE from 'three';

const CONFETTI_COLORS = [0xff4d6d, 0xffd166, 0x38e8ff, 0x4fd153, 0xffffff, 0xc77dff];
const GUEST_COAT_COLORS = [0xe63946, 0x1982c4, 0x2a9d8f, 0x9b5de5, 0xff924c, 0xf72585, 0x3a86ff];
const GUEST_QUOTES = [
  '"MY $14 HOT COCOA!!"',
  '"HONEY, THAT SQUIRREL JUST DID A 900 OVER THE CAROUSEL!!"',
  '"IS THAT RODENT PART OF THE CHRISTMAS TOWN SHOW?!"',
  '"CALL PARK SECURITY!! IT STOLE MY GINGERBREAD!!"',
  '"BEST VACATION EVER — WAIT, MY BEANIE!!"'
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
  { id: 'naughty',  title: 'Make the Naughty List', bonus: 2000, progressText: 'Scream (E) at Santa & steal his Toy Sack' },
  { id: 'cocoa',    title: 'Cocoa Catastrophe',     bonus: 1500, progressText: 'Knock 8 market cocoa/gingerbread items in 1 combo (0/8)' },
  { id: 'coaster',  title: 'Alpen-Blitz Express',   bonus: 3000, progressText: 'Grind the full Alpen-Blitz Coaster loop (0%)' },
  { id: 'snowlava', title: 'The Snow Is Lava',      bonus: 2500, progressText: 'Off the snow 20s + 3 grinds (0.0s • 0/3)' },
  { id: 'tourists', title: 'Holiday Tourist Panic', bonus: 2000, progressText: 'Startle 6 strolling park guests (0/6)' },
  { id: 'snowhunt', title: 'Collect S-N-O-W',       bonus: 10000, progressText: 'Spell S-N-O-W across Christmas Town (0/4)' }
];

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
    this.projectiles = [];
    this.props = [];
    this.guests = [];
    this.updrafts = [];
    this.letters = [];
    this.letterState = { S: false, N: false, O: false, W: false };
    this.train = null;
    this.sleighGroup = null;
    this.toySack = null;
    this.toySackPos = new THREE.Vector3(-5.2, 0.9, -47);
    this.toySackStolen = false;
    this.santaScreamedAt = false;

    this.toastCooldown = 0;
    this.guestToastCooldown = 0;
    this.cocoaKnockedThisCombo = new Set();
    this.startledGuests = new Set();
    this.lavaTimer = 0;
    this.lavaGrinds = 0;
    this.lastLavaSplineId = -1;
    this.loopProgress = 0;

    this.goals = this._createFreshGoals();
    this._rootObjects = [];
    this._unsubs = [];
    this._projGeo = null;
    this._projMat = null;
    this._vScratch = new THREE.Vector3();
  }

  _createFreshGoals() {
    return INITIAL_CHRISTMAS_GOALS.map((g) => ({ ...g, done: false }));
  }

  _addToScene(obj) {
    this.scene.add(obj);
    this._rootObjects.push(obj);
    return obj;
  }

  _mat(color, roughness = 0.78, metalness = 0.05) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true });
  }

  _glowMat(color, intensity = 1.0) {
    return new THREE.MeshStandardMaterial({
      color,
      emissive: new THREE.Color(color),
      emissiveIntensity: intensity,
      roughness: 0.25,
      flatShading: true
    });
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

    // Register Christmas Town custom SVG portraits into HUD
    if (this.hud && typeof this.hud.registerPortrait === 'function') {
      for (const [id, svg] of Object.entries(CHRISTMAS_PORTRAITS)) {
        this.hud.registerPortrait(id, svg);
      }
      if (typeof this.hud.setHuntWord === 'function') {
        this.hud.setHuntWord('SNOW');
      }
      this.hud.setNutsLetters(this.letterState);
    }

    // Shared projectile geometry & material (zero GPU leaks!)
    this._projGeo = new THREE.BoxGeometry(0.55, 0.55, 0.55);
    this._projMat = this._glowMat(0xff4d6d, 0.75);

    this._buildSantaSleighAndToySack();
    this._buildWinterRivals();
    this._buildHolidayExpressTrain();
    this._buildStrollingGuests();
    this._buildWinterChaosProps();
    this._buildSnowCannonUpdrafts();
    this._buildSNOWLetters();

    if (this.bus) {
      this._unsubs.push(
        this.bus.on('combo:ended', () => {
          if (this.cocoaKnockedThisCombo.size > 0) {
            this.cocoaKnockedThisCombo.clear();
            const g = this.goals.find((x) => x.id === 'cocoa');
            if (g && !g.done) {
              g.progressText = 'Knock 8 market cocoa/gingerbread items in 1 combo (0/8)';
              this.bus.emit('goals:dirty', {});
            }
          }
        }),
        this.bus.on('player:scream', ({ position, radius }) => {
          this._onPlayerScream(position, radius);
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
          const g = this.goals.find((x) => x.id === 'coaster');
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

    // Sleigh runners & curved festive body
    for (const sx of [-1.25, 1.25]) {
      const runner = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 4.4), goldMat);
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

    // Glowing Rudolph & Dasher hitched in front!
    for (let d = 0; d < 2; d++) {
      const deer = new THREE.Group();
      deer.position.set(d === 0 ? -0.95 : 0.95, 0, 3.8);

      const dBody = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 1.55), deerFur);
      dBody.position.y = 1.05;
      dBody.castShadow = true;
      const dHead = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.72), deerFur);
      dHead.position.set(0, 1.68, 0.85);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), d === 0 ? redNose : this._mat(0x1b1b1e, 0.3));
      nose.position.set(0, 1.65, 1.24);

      for (const s of [-1, 1]) {
        const antler = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.65, 5), goldMat);
        antler.position.set(s * 0.2, 2.15, 0.75);
        antler.rotation.z = -s * 0.35;
        deer.add(antler);
      }

      deer.add(dBody, dHead, nose);
      sleigh.add(deer);
    }

    this._addToScene(sleigh);
    this.sleighGroup = sleigh;

    // Santa's Giant Glowing Golden Toy Sack (stealable!)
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
  _buildFloatingMarker(accentHex, heightOffset = 3.0) {
    const root = new THREE.Group();
    root.position.y = heightOffset;

    const calmGroup = new THREE.Group();
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), this._glowMat(accentHex, 0.9));
    diamond.scale.set(0.85, 1.25, 0.85);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.06, 5, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })
    );
    halo.rotation.x = Math.PI / 2;
    calmGroup.add(diamond, halo);
    root.add(calmGroup);

    const annoyedGroup = new THREE.Group();
    const warnMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.24), warnMat);
    bar.position.y = 0.24;
    const dot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), warnMat);
    dot.position.y = -0.34;
    annoyedGroup.add(bar, dot);
    annoyedGroup.visible = false;
    root.add(annoyedGroup);

    const chaseGroup = new THREE.Group();
    const sA = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), new THREE.MeshBasicMaterial({ color: 0xff2e63 }));
    const sB = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), new THREE.MeshBasicMaterial({ color: 0xfff35c }));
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

    // Boots
    for (const s of [-0.36, 0.36]) {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.45, 0.55), belt);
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
          turf:   '"HO-HO-HOLD IT, SQUIRREL! NO RAIL-GRINDING ON THE REINDEER!"',
          scream: '"DID YOU JUST SCREAM IN SANTA\'S BEARD?! STRAIGHT TO THE NAUGHTY LIST!!"',
          trick:  '"BACKFLIPS OVER MY SLEIGH?! THAT\'S COAL FOR LIFE!!"',
          steal:  '"HEY!! DROP THAT GOLDEN TOY SACK THIS INSTANT!!"',
          chase:  '"HO-HO-NO YOU DIDN\'T!! EAT GIFT-WRAPPED JUSTICE!!"'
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
          turf:   '"I\'VE HAD NINE PEPPERMINT ESPRESSOS AND I\'M WATCHING YOU!!"',
          scream: '"SCREAMING?! IN MY HOT COCOA DISTRICT?! UNACCEPTABLE!!"',
          trick:  '"WHOA COOL FLIP — WAIT NO, GET OFF THE CAROUSEL!!"',
          chase:  '"HYPER-SPEED ELF PURSUIT ACTIVATED!!"'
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
        home: new THREE.Vector3(52, 14.85, -38),
        turfRadius: 15,
        mesh: this._buildNutcrackerMesh(),
        canFlyChase: true,
        canThrow: true,
        quotes: {
          turf:   '"HALT! THIS CLOCKTOWER IS RESTRICTED HOLIDAY AIRSPACE!"',
          scream: '"INSUBORDINATION!! REPORT FOR IMMEDIATE NUT-CRACKING!!"',
          trick:  '"SHOWBOATING ABOVE THE CLOCK FACE?! PREPOSTEROUS!!"',
          chase:  '"DEPLOYING AERIAL MARCHING FORMATION!!"'
        }
      }
    ];

    for (const s of specs) {
      s.pos = s.home.clone();
      s.mesh.position.copy(s.pos);
      this._addToScene(s.mesh);

      const marker = this._buildFloatingMarker(s.accentHex, s.markerHeight);
      marker.root.position.set(s.pos.x, s.pos.y + s.markerHeight, s.pos.z);
      this._addToScene(marker.root);

      this.rivals.push({
        ...s,
        marker,
        pettiness: 0,
        chasing: false,
        chaseTimer: 0,
        turfGreeted: false,
        dialogCooldown: 0,
        throwCooldown: 1.0
      });
    }
  }

  /* =========================================================================
   * 3. PATROLLING HOLIDAY EXPRESS STEAM TRAIN (VAULTABLE + FRAUDABLE!)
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

    // Locomotive boiler & cab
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

    // Trailing Festive Passenger Coach!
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
    const wheelGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.3, 8);
    for (const wx of [-1.25, 1.25]) {
      for (const wz of [-7.0, -4.6, -1.8, 0.3, 1.7]) {
        const w = new THREE.Mesh(wheelGeo, gold);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.55, wz);
        root.add(w);
        wheels.push(w);
      }
    }

    this._addToScene(root);
    this.train = {
      root,
      shell,
      wheels,
      pos: new THREE.Vector3(71.2, 0, 0),
      angle: 0,
      orbitRadius: 71.2,
      angularSpeed: 0.16,
      hitCooldown: 0,
      squish: 0,
      squishVel: 0,
      steamTimer: 0
    };
  }

  /* =========================================================================
   * 4. 14 STROLLING BUNDLED-UP PARK GUESTS WITH HOT COCOA
   * ========================================================================= */
  _buildStrollingGuests() {
    const skinMat = this._mat(0xffd6b3, 0.8);
    const pantsMat = this._mat(0x283344, 0.88);
    const cupMat = this._mat(0xffffff, 0.6);
    const pomMat = this._mat(0xffffff, 0.9);

    const coatGeo = new THREE.CylinderGeometry(0.32, 0.44, 1.05, 7);
    const headGeo = new THREE.DodecahedronGeometry(0.28, 0);
    const hatGeo = new THREE.ConeGeometry(0.3, 0.36, 7);
    const cupGeo = new THREE.CylinderGeometry(0.09, 0.07, 0.22, 6);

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
      const legs = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.55, 0.28), pantsMat);
      legs.position.y = 0.28;
      const coat = new THREE.Mesh(coatGeo, this._mat(coatCol, 0.78));
      coat.position.y = 0.96;
      coat.castShadow = true;
      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.66;
      const beanie = new THREE.Mesh(hatGeo, this._mat(GUEST_COAT_COLORS[(i + 3) % GUEST_COAT_COLORS.length], 0.8));
      beanie.position.y = 1.98;
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 5, 5), pomMat);
      pom.position.y = 2.18;

      const cocoa = new THREE.Mesh(cupGeo, cupMat);
      cocoa.position.set(0.38, 1.15, 0.25);

      g.add(legs, coat, head, beanie, pom, cocoa);
      this._addToScene(g);

      const angle = (i / 14) * Math.PI * 2;
      this.guests.push({
        id: i,
        mesh: g,
        cocoa,
        cx: p.cx,
        cz: p.cz,
        r: p.r + (i % 3) * 2.0,
        angle,
        speed: (i % 2 === 0 ? 1 : -1) * (0.14 + (i % 4) * 0.03),
        panicTimer: 0,
        hopPhase: Math.random() * Math.PI * 2,
        pos: new THREE.Vector3(p.cx + Math.cos(angle) * p.r, 0, p.cz + Math.sin(angle) * p.r)
      });
    }
  }

  /* =========================================================================
   * 5. WINTER CHAOS PROPS (COCOA MUGS, GINGERBREAD, SNOWMEN, WREATHS, GIFTS)
   * ========================================================================= */
  _registerProp(mesh, pos, radius, label, points, category, hanging = false) {
    mesh.position.copy(pos);
    this._addToScene(mesh);
    this.props.push({
      id: this.props.length,
      mesh,
      pos: pos.clone(),
      homePos: pos.clone(),
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      radius,
      label,
      points,
      category,
      hanging,
      homeHanging: hanging,
      awake: false,
      hitCooldown: 0
    });
  }

  _buildWinterChaosProps() {
    // 1. Winter Market Hot Cocoa Mugs & Gingerbread Plates (properly rotated with tables!)
    const mugRed = this._mat(0xd62828, 0.45);
    const mugGreen = this._mat(0x2a9d8f, 0.45);
    const cocoaTop = this._mat(0x5c3218, 0.7);
    const plateMat = this._mat(0xfafafa, 0.55);
    const gingerMat = this._mat(0xb86f34, 0.85);
    const mugGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.34, 7);
    const foamGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.05, 7);
    const plateGeo = new THREE.CylinderGeometry(0.32, 0.25, 0.06, 8);
    const cookieGeo = new THREE.BoxGeometry(0.34, 0.08, 0.4);

    for (const tbl of this.world.picnicTables) {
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
          'cocoa'
        );
      }

      for (let j = 0; j < 2; j++) {
        const lx = j === 0 ? -0.65 : 0.65;
        const lz = j === 0 ? -0.15 : 0.2;
        const pl = new THREE.Mesh(plateGeo, plateMat);
        pl.castShadow = true;
        this._registerProp(pl, toWorld(lx, tbl.y + 0.05, lz), 0.3, 'GINGERBREAD SMASH', 130, 'cocoa');

        const cookie = new THREE.Mesh(cookieGeo, gingerMat);
        cookie.rotation.y = rot;
        cookie.castShadow = true;
        this._registerProp(cookie, toWorld(lx, tbl.y + 0.12, lz), 0.24, 'COOKIE CHAOS', 150, 'cocoa');
      }
    }

    // 2. 12 Knockable Snowmen at world.gnomeSpots!
    const snowMat = this._mat(0xf5fbff, 0.9);
    const carrotMat = this._mat(0xff6b35, 0.7);
    const hatMat = this._mat(0x1f252e, 0.75);
    const scarfColors = [0xd62828, 0x1982c4, 0x2a9d8f, 0xffba08];
    const botGeo = new THREE.DodecahedronGeometry(0.42, 1);
    const midGeo = new THREE.DodecahedronGeometry(0.32, 1);
    const headGeo = new THREE.DodecahedronGeometry(0.24, 1);
    const noseGeo = new THREE.ConeGeometry(0.055, 0.26, 5);
    const hatBrimGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.05, 8);
    const hatTopGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.32, 8);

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
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 5, 10), this._mat(scarfColors[i % scarfColors.length], 0.75));
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 1.1;
      const brim = new THREE.Mesh(hatBrimGeo, hatMat);
      brim.position.y = 1.52;
      const top = new THREE.Mesh(hatTopGeo, hatMat);
      top.position.y = 1.7;

      g.add(bot, mid, head, nose, scarf, brim, top);
      this._registerProp(g, new THREE.Vector3(spot.x, 0.02, spot.z), 0.52, 'SNOWMAN PUNT', 180, 'snowman');
    }

    // 3. Hanging Glowing Holiday Wreaths on feederHooks!
    const wreathGeo = new THREE.TorusGeometry(0.48, 0.14, 6, 12);
    const wreathMat = this._mat(0x1f7a44, 0.78);
    const bowGeo = new THREE.DodecahedronGeometry(0.18, 0);
    const bowMat = this._glowMat(0xff4d6d, 0.9);

    for (const h of this.world.feederHooks) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(wreathGeo, wreathMat);
      ring.castShadow = true;
      const bow = new THREE.Mesh(bowGeo, bowMat);
      bow.position.y = -0.46;
      g.add(ring, bow);
      this._registerProp(g, new THREE.Vector3(h.x, h.y, h.z), 0.55, 'WREATH SMASH', 220, 'wreath', true);
    }

    // 4. Loose Wrapped Mini-Presents around O' Tannenbaum & Villages!
    const giftGeo = new THREE.BoxGeometry(0.54, 0.54, 0.54);
    const giftColors = [0xd62828, 0x2a9d8f, 0xffba08, 0x9b5de5, 0x38e8ff];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = i < 10 ? 9.5 : 28.0;
      const box = new THREE.Mesh(giftGeo, this._mat(giftColors[i % giftColors.length], 0.5));
      box.castShadow = true;
      this._registerProp(
        box,
        new THREE.Vector3(Math.cos(a) * r, 0.28, Math.sin(a) * r),
        0.34,
        'PRESENT SCATTER',
        100,
        'gift'
      );
    }
  }

  /* =========================================================================
   * 6. SNOW-CANNON UPDRAFTS (BLAST SQUIRRELS UP TO COASTER & SKYRIDE!)
   * ========================================================================= */
  _buildSnowCannonUpdrafts() {
    const spots = [
      { x: -36, z: -26, height: 25 }, // Ferris Wheel & Skyride launch
      { x: -32, z:  34, height: 24 }, // Bavaria Village thermal
      { x:  46, z: -12, height: 25 }  // Coaster Station & Clocktower launch
    ];

    const cannonBlue = this._mat(0x1982c4, 0.45, 0.3);
    const nozzleWhite = this._mat(0xeef6ff, 0.55, 0.2);
    const flakeColors = [0xffffff, 0xb8f5ff, 0x38e8ff, 0xffe066];

    for (const s of spots) {
      const root = new THREE.Group();
      root.position.set(s.x, 0, s.z);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.9, 9), cannonBlue);
      base.position.y = 0.45;
      base.castShadow = true;
      root.add(base);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.55, 1.35, 10), nozzleWhite);
      barrel.position.y = 1.35;
      barrel.castShadow = true;
      root.add(barrel);

      const rings = [];
      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(2.2 + r * 0.55, 0.08, 5, 18),
          new THREE.MeshBasicMaterial({ color: 0xb8f5ff, transparent: true, opacity: 0.6 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 1.2 + r * 6.0;
        root.add(ring);
        rings.push({ mesh: ring, offset: r * 0.33 });
      }

      const flakes = [];
      for (let i = 0; i < 18; i++) {
        const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), this._glowMat(flakeColors[i % flakeColors.length], 0.8));
        root.add(fl);
        flakes.push({
          mesh: fl,
          phase: (i / 18) * Math.PI * 2,
          heightFrac: Math.random(),
          radius: 1.1 + (i % 4) * 0.58,
          speed: 0.34 + (i % 3) * 0.09
        });
      }

      this._addToScene(root);
      this.updrafts.push({
        root,
        x: s.x,
        z: s.z,
        radius: 4.5,
        height: s.height,
        rings,
        flakes,
        boostCooldown: 0
      });
    }
  }

  /* =========================================================================
   * 7. FESTIVE "S - N - O - W" LETTER HUNT
   * ========================================================================= */
  _createBlockLetterMesh(char) {
    const group = new THREE.Group();
    const iceGoldMat = new THREE.MeshStandardMaterial({
      color: 0x7ee8fa,
      emissive: new THREE.Color(0x00b4d8),
      emissiveIntensity: 0.72,
      roughness: 0.18,
      metalness: 0.65,
      flatShading: true
    });

    const addBar = (w, h, x, y, rotZ = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.36), iceGoldMat);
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

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.25, 0.06, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xfff35c, transparent: true, opacity: 0.72 })
    );
    group.add(ring);
    return group;
  }

  _buildSNOWLetters() {
    // S — Above the Candy-Cane Wall-Run north of O' Tannenbaum
    const posS = new THREE.Vector3(0.4, 5.1, -26);

    // N — Midpoint of a Bavaria/Plaza Garland String-Light
    const garland = this.splines.garlandSplines && this.splines.garlandSplines[0];
    const posN = garland
      ? garland.curve.getPointAt(0.5).clone().add(new THREE.Vector3(0, 1.25, 0))
      : new THREE.Vector3(-24, 11.5, -40);

    // O — High on a Skyride Cable crossing Christmas Town
    const sky = this.splines.skyrideSplines && this.splines.skyrideSplines[0];
    const posO = sky
      ? sky.curve.getPointAt(0.5).clone().add(new THREE.Vector3(0, 1.3, 0))
      : new THREE.Vector3(0, 15.5, 6);

    // W — Along the Alpen-Blitz Roller Coaster Loop!
    const loop = this.splines.perimeterLoopSpline;
    const posW = loop
      ? loop.curve.getPointAt(0.14).clone().add(new THREE.Vector3(0, 1.35, 0))
      : new THREE.Vector3(76, 24.2, -64);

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
   * DRAMA & EVENT HANDLERS
   * ========================================================================= */
  _speak(rival, quoteKey, force = false) {
    if (!force && (rival.dialogCooldown > 0 || this.toastCooldown > 0)) return;
    const quote = rival.quotes[quoteKey];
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
    }
  }

  _completeGoal(goalId) {
    const g = this.goals.find((x) => x.id === goalId);
    if (!g || g.done) return;
    g.done = true;
    this.tricks.addBonusScore(g.bonus);
    this.hud.showGoalComplete(g.title, g.bonus);
    this.sound.playGoalFanfare();
    if (this.juice) this.juice.spawnComicText('FESTIVE LEGEND!', '#7ee8fa');
    if (this.bus) this.bus.emit('goal:completed', { id: g.id, title: g.title, bonus: g.bonus });
  }

  _checkNaughtyGoal() {
    const g = this.goals.find((x) => x.id === 'naughty');
    if (!g || g.done) return;
    if (this.santaScreamedAt && this.toySackStolen) {
      this._completeGoal('naughty');
    } else if (this.santaScreamedAt) {
      g.progressText = 'Screamed! Now steal Santa\'s Golden Toy Sack!';
      this.bus.emit('goals:dirty', {});
    } else if (this.toySackStolen) {
      g.progressText = 'Toy Sack stolen! Now scream (E) at Santa!';
      this.bus.emit('goals:dirty', {});
    }
  }

  _onCocoaPropHit(propId) {
    const g = this.goals.find((x) => x.id === 'cocoa');
    if (!g || g.done) return;
    this.cocoaKnockedThisCombo.add(propId);
    const count = this.cocoaKnockedThisCombo.size;
    g.progressText = `Knock 8 market cocoa/gingerbread items in 1 combo (${count}/8)`;

    const jingles = this.rivals.find((r) => r.id === 'jingles');
    if (jingles) this._addPettiness(jingles, 0.16);

    if (count >= 8) this._completeGoal('cocoa');
    else this.bus.emit('goals:dirty', {});
  }

  _startleGuest(guest, origin) {
    if (guest.panicTimer > 0.4) return;
    guest.panicTimer = 3.2;
    guest.cocoa.visible = false;

    this.world.spawnParticles(
      this._vScratch.set(guest.pos.x, 1.4, guest.pos.z),
      8,
      0x7c4a26,
      5.2,
      0.45,
      0.75
    );
    this.tricks.addChaosBonus('SCARED A TOURIST', 160);
    this.sound.playChaosPop();

    if (this.guestToastCooldown <= 0 && this.toastCooldown <= 0) {
      this.guestToastCooldown = 7.0;
      this.toastCooldown = 2.4;
      const q = GUEST_QUOTES[guest.id % GUEST_QUOTES.length];
      this.hud.showDramaToast('guest', 'PARK TOURIST', 'CHRISTMAS TOWN VISITOR', q, '#38e8ff');
    }

    const goal = this.goals.find((x) => x.id === 'tourists');
    if (goal && !goal.done) {
      this.startledGuests.add(guest.id);
      const c = this.startledGuests.size;
      goal.progressText = `Startle 6 strolling park guests (${c}/6)`;
      if (c >= 6) this._completeGoal('tourists');
      else this.bus.emit('goals:dirty', {});
    }
  }

  _onPlayerScream(pos, radius = 12.5) {
    // 1. Trigger rivals
    for (const r of this.rivals) {
      if (r.pos.distanceTo(pos) < 14.5) {
        this._addPettiness(r, 0.55);
        this._speak(r, 'scream', true);
        if (r.id === 'santa') {
          this.santaScreamedAt = true;
          this._checkNaughtyGoal();
        }
      }
    }

    // 2. Startle nearby park guests
    for (const guest of this.guests) {
      if (guest.pos.distanceTo(pos) < radius) {
        this._startleGuest(guest, pos);
      }
    }

    // 3. Blast nearby winter chaos props
    let blasted = 0;
    const rSq = radius * radius;
    for (const p of this.props) {
      const dx = p.pos.x - pos.x;
      const dy = p.pos.y - pos.y;
      const dz = p.pos.z - pos.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < rSq) {
        const dist = Math.max(0.4, Math.sqrt(dSq));
        const power = (1 - dist / radius) * 18 + 7;
        p.hanging = false;
        p.awake = true;
        p.vel.set((dx / dist) * power, 6.5 + Math.random() * 6.5, (dz / dist) * power);
        p.angVel.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 18);
        blasted += 1;
        if (p.category === 'cocoa') this._onCocoaPropHit(p.id);
      }
    }
    if (blasted > 0) {
      this.tricks.addChaosBonus(`FESTIVE SCREAM ×${blasted}`, Math.min(600, blasted * 90));
      this.sound.playChaosPop();
    }
  }

  _onAirTrick(pos) {
    for (const r of this.rivals) {
      const horiz = Math.hypot(pos.x - r.pos.x, pos.z - r.pos.z);
      const above = pos.y - r.pos.y;
      if (horiz < 10.5 && above > 1.2 && above < 13.0) {
        this._addPettiness(r, 0.45);
        this._speak(r, 'trick', false);
        this.tricks.addTrick(`DISRESPECTED ${r.name.split(' ')[0]}`, 400, false, false);
        if (this.juice) this.juice.spawnComicText('NAUGHTY!!', '#ff4d6d');
      }
    }
  }

  _spawnRivalGift(fromPos, targetPos) {
    const mesh = new THREE.Mesh(this._projGeo, this._projMat);
    mesh.position.copy(fromPos);
    mesh.position.y += 1.5;
    this.scene.add(mesh);

    const toTarget = targetPos.clone().sub(mesh.position);
    const flightTime = THREE.MathUtils.clamp(toTarget.length() / 24, 0.45, 1.3);
    const vel = new THREE.Vector3(
      toTarget.x / flightTime,
      (toTarget.y + 0.5 * 22 * flightTime * flightTime) / flightTime,
      toTarget.z / flightTime
    );
    this.projectiles.push({ mesh, vel, life: 3.0 });
  }

  /* =========================================================================
   * EXPANSION MANAGER HOOKS
   * ========================================================================= */
  getGoals() {
    return this.goals;
  }

  getCompassTargets() {
    const list = this.rivals.map((r) => ({
      id: r.id,
      icon: r.compassIcon,
      color: r.accent,
      pos: r.pos,
      chasing: r.chasing,
      annoyed: !r.chasing && r.pettiness >= 0.25,
      clampAtEdges: r.chasing
    }));
    if (this.train) {
      list.push({
        id: 'holiday_train',
        icon: '🚂',
        color: '#ffd166',
        pos: this.train.pos,
        chasing: false,
        annoyed: false,
        clampAtEdges: false
      });
    }
    return list;
  }

  getHeatInfo() {
    let maxHeat = 0;
    let hottest = null;
    let anyChasing = false;
    for (const r of this.rivals) {
      if (r.chasing) anyChasing = true;
      if (r.pettiness > maxHeat) {
        maxHeat = r.pettiness;
        hottest = r;
      }
    }
    return {
      maxHeat,
      chaseActive: anyChasing,
      rivalName: hottest ? hottest.name.split(' ')[0] : 'SANTA'
    };
  }

  /* =========================================================================
   * PER-FRAME SIMULATION
   * ========================================================================= */
  update(dt, ctx) {
    const squirrel = ctx.squirrel;
    this.time += dt;
    this.toastCooldown = Math.max(0, this.toastCooldown - dt);
    this.guestToastCooldown = Math.max(0, this.guestToastCooldown - dt);

    this._updateToySackAndLava(dt, squirrel);
    this._updateRivals(dt, squirrel);
    this._updateTrain(dt, squirrel);
    this._updateGuests(dt, squirrel);
    this._updateProps(dt, squirrel);
    this._updateUpdrafts(dt, squirrel);
    this._updateSNOWLetters(dt, squirrel);
  }

  _updateToySackAndLava(dt, squirrel) {
    const sqPos = squirrel.position;

    if (this.toySack && !this.toySackStolen) {
      this.toySack.rotation.y += 2.2 * dt;
      this.toySack.position.y = this.toySackPos.y + Math.sin(this.time * 3.4) * 0.16;
      if (sqPos.distanceTo(this.toySackPos) < 2.3) {
        this.toySackStolen = true;
        this.toySack.visible = false;
        this.sound.playAcornPickup();
        this.world.spawnParticles(this.toySackPos, 20, 0xffd700, 8.0, 0.65, 1.2);
        this.tricks.addTrick("SANTA'S GOLDEN TOY SACK", 650, true, true);
        if (this.juice) this.juice.spawnComicText('TOY HEIST!!', '#ffd700');
        const santa = this.rivals.find((r) => r.id === 'santa');
        if (santa) {
          this._addPettiness(santa, 1.0);
          this._speak(santa, 'steal', true);
        }
        this._checkNaughtyGoal();
      }
    }

    const lavaGoal = this.goals.find((g) => g.id === 'snowlava');
    if (lavaGoal && !lavaGoal.done) {
      const onSnow = squirrel.grounded && sqPos.y < 0.35;
      if (onSnow) {
        this.lavaTimer = 0;
        this.lavaGrinds = 0;
        this.lastLavaSplineId = -1;
      } else {
        this.lavaTimer += dt;
        if (this.lavaTimer >= 20.0 && this.lavaGrinds >= 3) {
          this._completeGoal('snowlava');
        }
      }
      lavaGoal.progressText = `Off the snow 20s + 3 grinds (${this.lavaTimer.toFixed(1)}s • ${Math.min(3, this.lavaGrinds)}/3)`;
    }
  }

  _updateRivals(dt, squirrel) {
    const sqPos = squirrel.position;
    let anyChasing = false;

    for (const r of this.rivals) {
      r.dialogCooldown = Math.max(0, r.dialogCooldown - dt);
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
        }

        const chaseSpeed = r.canFlyChase ? 13.5 : 10.5;
        const targetY = r.canFlyChase ? Math.max(sqPos.y + 2.2, 5.0) : 0;
        const dx = sqPos.x - r.pos.x;
        const dz = sqPos.z - r.pos.z;
        const horizDist = Math.hypot(dx, dz);
        if (horizDist > 5.8) {
          r.pos.x += (dx / horizDist) * chaseSpeed * dt;
          r.pos.z += (dz / horizDist) * chaseSpeed * dt;
        }
        r.pos.y += (targetY - r.pos.y) * Math.min(1, dt * 8.0);
        r.mesh.rotation.y = Math.atan2(dx, dz);

        if (r.canThrow) {
          r.throwCooldown -= dt;
          if (r.throwCooldown <= 0 && dist < 36) {
            r.throwCooldown = 2.1;
            this._spawnRivalGift(r.pos, sqPos);
          }
        }
      } else {
        r.pos.lerp(r.home, Math.min(1, dt * 2.2));
        r.mesh.rotation.y = Math.atan2(sqPos.x - r.pos.x, sqPos.z - r.pos.z);
      }

      r.mesh.position.copy(r.pos);
      if (r.canFlyChase) r.mesh.position.y += Math.sin(this.time * 4.0) * 0.25;

      // Floating 3D status marker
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

    // Update thrown gift projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vel.y -= 22.0 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += 8 * dt;
      p.mesh.rotation.z += 6 * dt;

      if (p.mesh.position.distanceTo(sqPos) < 1.25 && squirrel.state !== 'RAGDOLL') {
        this.sound.playBonk(1.2);
        this.world.spawnParticles(p.mesh.position, 12, 0xffd166, 6.5, 0.45, 0.9);
        if (this.juice) this.juice.addScreenShake(0.32);
        squirrel.velocity.addScaledVector(p.vel.clone().normalize(), 8.0);
        squirrel.velocity.y = Math.max(squirrel.velocity.y, 6.5);
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.life <= 0 || p.mesh.position.y < 0.15) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  _updateTrain(dt, squirrel) {
    const tr = this.train;
    if (!tr) return;

    tr.hitCooldown = Math.max(0, tr.hitCooldown - dt);
    tr.angle += tr.angularSpeed * dt;

    const prevX = tr.pos.x;
    const prevZ = tr.pos.z;
    tr.pos.set(Math.cos(tr.angle) * tr.orbitRadius, 0, Math.sin(tr.angle) * tr.orbitRadius);

    const moveX = tr.pos.x - prevX;
    const moveZ = tr.pos.z - prevZ;
    tr.root.position.copy(tr.pos);
    tr.root.rotation.y = Math.atan2(moveX, moveZ);

    for (let i = 0; i < tr.wheels.length; i++) tr.wheels[i].rotation.x += 9.5 * dt;

    const acc = -150 * tr.squish - 10 * tr.squishVel;
    tr.squishVel += acc * dt;
    tr.squish += tr.squishVel * dt;
    const sy = Math.max(0.65, 1 + tr.squish * 0.35);
    tr.shell.scale.set(1 - tr.squish * 0.15, sy, 1 - tr.squish * 0.15);

    // Chugging steam puffs out of the smokestack!
    tr.steamTimer -= dt;
    if (tr.steamTimer <= 0) {
      tr.steamTimer = 0.16;
      this.world.spawnParticles(this._vScratch.set(tr.pos.x, 3.6, tr.pos.z), 2, 0xf2f8ff, 3.2, 0.75, 1.3);
    }

    const sqPos = squirrel.position;
    const dx = sqPos.x - tr.pos.x;
    const dz = sqPos.z - tr.pos.z;
    const horizDist = Math.hypot(dx, dz);

    if (horizDist < 3.2 && tr.hitCooldown <= 0) {
      if (squirrel.state === 'RAGDOLL' && sqPos.y <= 3.6) {
        tr.hitCooldown = 0.65;
        tr.squishVel = -8.5;
        const out = new THREE.Vector3(dx, 0, dz);
        if (out.lengthSq() < 0.01) out.set(moveX, 0, moveZ);
        out.normalize();
        squirrel.velocity.set(out.x * 17.5, Math.max(squirrel.velocity.y, 12.5), out.z * 17.5);
        const fraud = this.tricks.onRagdollImpact('mower');
        if (fraud) {
          this.world.spawnParticles(this._vScratch.set(tr.pos.x, 2.5, tr.pos.z), 22, 0xfff35c, 9.5, 0.7, 1.3);
          this.world.spawnShockwave(tr.pos);
          this.hud.showDramaToast('train', 'HOLIDAY EXPRESS', 'NORTH POLE RAILWAY', '"ALL ABOARD— WAIT, YOU LEAPT IN FRONT OF THE COWCATCHER!!"', '#c1121f');
        } else {
          this.sound.playBonk(1.3);
        }
      } else if (sqPos.y >= 1.8 && sqPos.y <= 3.8 && squirrel.velocity.y <= 3.5) {
        // POLAR EXPRESS VAULT!
        tr.hitCooldown = 0.45;
        tr.squishVel = -11.0;
        squirrel.position.y = 3.35;
        squirrel.velocity.y = 24.5;
        squirrel.grounded = false;
        squirrel.canGlide = true;
        squirrel.airDashAvailable = true;

        this.sound.playBounce(1.12);
        this.tricks.addTrick('POLAR EXPRESS VAULT', 500, true, true);
        this.world.spawnParticles(this._vScratch.set(tr.pos.x, 3.2, tr.pos.z), 16, 0xffe066, 8.0, 0.55, 1.15);
        if (this.juice) {
          this.juice.triggerHitStop(0.04);
          this.juice.addScreenShake(0.32);
          this.juice.spawnComicText('EXPRESS VAULT!!', '#ffd166');
        }
      } else if (sqPos.y < 1.8) {
        tr.hitCooldown = 1.25;
        const pushDir = new THREE.Vector3(moveX, 0, moveZ).normalize();
        pushDir.add(new THREE.Vector3(dx, 0, dz).normalize().multiplyScalar(0.6)).normalize();
        this.bus.emit('player:launchRagdoll', {
          dir: pushDir,
          horizontalSpeed: 24.0,
          upSpeed: 14.5,
          reason: 'NO TICKET!!'
        });
        this.sound.playBonk(1.5);
        this.hud.showDramaToast('train', 'HOLIDAY EXPRESS', 'NORTH POLE RAILWAY', '"CHOO-CHOO! TICKETED PASSENGERS ONLY ON THE PROMENADE!"', '#c1121f');
        if (this.juice) {
          this.juice.triggerHitStop(0.04);
          this.juice.addScreenShake(0.5);
          this.juice.spawnComicText('NO TICKET!!', '#ff4d6d');
        }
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
      const vx = nx - g.pos.x;
      const vz = nz - g.pos.z;
      g.pos.set(nx, 0, nz);

      if (g.panicTimer > 0) {
        g.panicTimer -= dt;
        if (g.panicTimer <= 0) g.cocoa.visible = true;
      }

      const hop = g.panicTimer > 0 ? Math.abs(Math.sin(g.hopPhase)) * 0.65 : Math.abs(Math.sin(g.hopPhase)) * 0.08;
      g.mesh.position.set(nx, hop, nz);
      g.mesh.rotation.y = Math.atan2(vx, vz);

      // Startle tourist if squirrel zooms right past or bumps them!
      const dSq = (sqPos.x - nx) * (sqPos.x - nx) + (sqPos.z - nz) * (sqPos.z - nz);
      if (dSq < 6.25 && sqPos.y < 3.5 && sqSpeed > 6.5) {
        this._startleGuest(g, sqPos);
      }
    }
  }

  _updateProps(dt, squirrel) {
    const sqPos = squirrel.position;
    const sqVel = squirrel.velocity;
    const sqState = squirrel.state;
    const isKaiju = Boolean(squirrel.mutators && squirrel.mutators.giantKaiju);
    const sqSpeed = sqVel.length();
    const useKaijuHit = isKaiju && sqSpeed >= 1.5;
    const sqRadius = useKaijuHit ? 1.95 : (sqState === 'RAGDOLL' ? 0.65 : 0.52);
    const sqCenterOffsetY = useKaijuHit ? 0.7 : 0.35;
    const bound = this.world.worldHalf - 0.8;

    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (p.hitCooldown > 0) p.hitCooldown -= dt;

      const dx = p.pos.x - sqPos.x;
      const dy = p.pos.y - (sqPos.y + sqCenterOffsetY);
      const dz = p.pos.z - sqPos.z;
      const minD = p.radius + sqRadius;
      const dSq = dx * dx + dy * dy + dz * dz;

      if (dSq < minD * minD && p.hitCooldown <= 0) {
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

        this.tricks.addChaosBonus(useKaijuHit ? `KAIJU ${p.label}` : p.label, p.points);
        this.sound.playChaosPop();
        this.world.spawnParticles(p.pos, 6, 0xfff35c, 4.8, 0.35, 0.72);
        if (p.category === 'cocoa') this._onCocoaPropHit(p.id);

        if (this.juice && (sqSpeed > 13.5 || p.category === 'snowman' || p.category === 'wreath')) {
          this.juice.triggerHitStop(0.04);
          this.juice.addScreenShake(0.24);
        }
      }

      if (!p.awake || p.hanging) continue;

      p.vel.y -= 24.0 * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.angVel.x * dt;
      p.mesh.rotation.y += p.angVel.y * dt;
      p.mesh.rotation.z += p.angVel.z * dt;

      if (p.pos.y < p.radius) {
        p.pos.y = p.radius;
        p.vel.y = p.vel.y < -1.8 ? -p.vel.y * 0.52 : 0;
        p.vel.x *= Math.exp(-3.4 * dt);
        p.vel.z *= Math.exp(-3.4 * dt);
        p.angVel.multiplyScalar(Math.exp(-3.2 * dt));
      }
      if (p.pos.x > bound) { p.pos.x = bound; p.vel.x *= -0.6; }
      else if (p.pos.x < -bound) { p.pos.x = -bound; p.vel.x *= -0.6; }
      if (p.pos.z > bound) { p.pos.z = bound; p.vel.z *= -0.6; }
      else if (p.pos.z < -bound) { p.pos.z = -bound; p.vel.z *= -0.6; }

      p.mesh.position.copy(p.pos);
      if (p.pos.y <= p.radius + 0.02 && p.vel.lengthSq() < 0.08 && p.angVel.lengthSq() < 0.25) {
        p.vel.set(0, 0, 0);
        p.angVel.set(0, 0, 0);
        p.awake = false;
      }
    }
  }

  _updateUpdrafts(dt, squirrel) {
    const sqPos = squirrel.position;

    for (const u of this.updrafts) {
      u.boostCooldown = Math.max(0, u.boostCooldown - dt);

      for (const r of u.rings) {
        const p = (this.time * 0.68 + r.offset) % 1;
        r.mesh.position.y = 1.0 + p * (u.height - 2.0);
        const sc = 0.75 + p * 0.65;
        r.mesh.scale.set(sc, sc, 1);
        r.mesh.material.opacity = Math.sin(p * Math.PI) * 0.58;
      }

      for (const fl of u.flakes) {
        fl.heightFrac = (fl.heightFrac + fl.speed * dt) % 1;
        const y = 1.2 + fl.heightFrac * u.height;
        const ang = this.time * 4.5 + fl.phase + fl.heightFrac * Math.PI * 4.5;
        const rad = fl.radius * (0.75 + fl.heightFrac * 0.55);
        fl.mesh.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        fl.mesh.rotation.set(ang * 0.7, ang, ang * 0.5);
      }

      const distXZ = Math.hypot(sqPos.x - u.x, sqPos.z - u.z);
      if (distXZ < u.radius && sqPos.y < u.height + 1.5 && squirrel.state !== 'GRIND' && squirrel.state !== 'CLIMB') {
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

  _updateSNOWLetters(dt, squirrel) {
    const sqPos = squirrel.position;
    const pickupRadius = 2.4 * (squirrel.getKaijuScale ? Math.min(1.6, squirrel.getKaijuScale()) : 1);
    const rSq = pickupRadius * pickupRadius;

    for (const l of this.letters) {
      if (l.collected) continue;

      l.mesh.rotation.y += 2.1 * dt;
      l.mesh.position.y = l.baseY + Math.sin(this.time * 3.0 + l.phase) * 0.28;

      if (l.mesh.position.distanceToSquared(sqPos) <= rSq) {
        l.collected = true;
        l.mesh.visible = false;
        this.letterState[l.char] = true;

        this.sound.playAcornPickup();
        this.tricks.addTrick(`LETTER "${l.char}"`, 500, true, true);
        this.hud.setNutsLetters(this.letterState);
        this.world.spawnParticles(l.mesh.position, 18, 0x7ee8fa, 7.5, 0.55, 1.15);

        if (this.juice) {
          this.juice.addScreenShake(0.2);
          this.juice.spawnComicText(`GOT "${l.char}"!`, '#7ee8fa');
        }

        const chars = ['S', 'N', 'O', 'W'];
        const count = chars.filter((c) => this.letterState[c]).length;
        const display = chars.map((c) => (this.letterState[c] ? c : '_')).join('-');
        const g = this.goals.find((x) => x.id === 'snowhunt');
        if (g) {
          g.progressText = `Spell S-N-O-W: ${display} (${count}/4)`;
          if (count >= 4 && !g.done) {
            this._completeGoal('snowhunt');
            for (const col of CONFETTI_COLORS) {
              this.world.spawnParticles(this._vScratch.set(sqPos.x, sqPos.y + 1.0, sqPos.z), 9, col, 10.5, 1.15, 1.15);
            }
            if (this.juice) {
              this.juice.triggerHitStop(0.04);
              this.juice.addScreenShake(0.42);
              this.juice.spawnComicText('S-N-O-W! +10,000!!', '#7ee8fa', 50, 28);
            }
          } else {
            this.bus.emit('goals:dirty', {});
          }
        }
      }
    }
  }

  onReset() {
    this.toastCooldown = 0;
    this.guestToastCooldown = 0;
    this.toySackStolen = false;
    this.santaScreamedAt = false;
    if (this.toySack) this.toySack.visible = true;

    this.cocoaKnockedThisCombo.clear();
    this.startledGuests.clear();
    this.lavaTimer = 0;
    this.lavaGrinds = 0;
    this.lastLavaSplineId = -1;
    this.loopProgress = 0;

    for (const r of this.rivals) {
      r.pos.copy(r.home);
      r.mesh.position.copy(r.home);
      r.pettiness = 0;
      r.chasing = false;
      r.chaseTimer = 0;
      r.turfGreeted = false;
      r.dialogCooldown = 0;
    }

    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles.length = 0;

    for (const p of this.props) {
      p.pos.copy(p.homePos);
      p.vel.set(0, 0, 0);
      p.angVel.set(0, 0, 0);
      p.hanging = p.homeHanging;
      p.awake = false;
      p.hitCooldown = 0;
      p.mesh.position.copy(p.homePos);
      p.mesh.rotation.set(0, 0, 0);
    }

    for (const g of this.guests) {
      g.panicTimer = 0;
      g.cocoa.visible = true;
    }

    if (this.train) {
      this.train.angle = 0;
      this.train.pos.set(this.train.orbitRadius, 0, 0);
      this.train.hitCooldown = 0;
    }

    this.letterState = { S: false, N: false, O: false, W: false };
    for (const l of this.letters) {
      l.collected = false;
      l.mesh.visible = true;
      l.mesh.position.y = l.baseY;
    }

    this.goals = this._createFreshGoals();
    this.tricks.setDramaMultiplier(1);
    this.hud.setNutsLetters(this.letterState);
  }

  dispose() {
    for (const unsub of this._unsubs) unsub();
    this._unsubs.length = 0;

    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles.length = 0;

    const geos = new Set();
    const mats = new Set();
    for (let i = 0; i < this._rootObjects.length; i++) {
      const obj = this._rootObjects[i];
      this.scene.remove(obj);
      obj.traverse((child) => {
        if (child.geometry) geos.add(child.geometry);
        if (child.material) {
          if (Array.isArray(child.material)) {
            for (let j = 0; j < child.material.length; j++) mats.add(child.material[j]);
          } else {
            mats.add(child.material);
          }
        }
      });
    }
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();

    if (this._projGeo) { this._projGeo.dispose(); this._projGeo = null; }
    if (this._projMat) { this._projMat.dispose(); this._projMat = null; }

    this._rootObjects.length = 0;
    this.rivals.length = 0;
    this.props.length = 0;
    this.guests.length = 0;
    this.updrafts.length = 0;
    this.letters.length = 0;
  }
}
