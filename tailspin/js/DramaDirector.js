import * as THREE from 'three';
import { getWorldBounds } from './TerrainUtils.js';

const INITIAL_DRAMA_GOALS = [
  { id: 'picnic',    title: 'Ruin the Picnic',    bonus: 1500, progressText: 'Knock 8 picnic items in 1 combo (0/8)' },
  { id: 'barnaby',   title: 'Disrespect Barnaby', bonus: 2000, progressText: 'Scream (E) at Barnaby & steal his Acorn' },
  { id: 'lava',      title: 'The Floor Is Lava',  bonus: 2500, progressText: 'Off grass 20s + 3 grinds (0.0s • 0/3)' },
  { id: 'fraud',     title: 'Insurance Fraud',    bonus: 2500, progressText: 'Ragdoll off a high oak branch onto Mittens' },
  { id: 'powerline', title: 'Powerline Menace',   bonus: 3000, progressText: 'Grind the full perimeter loop (0%)' }
];

function noOutline(mesh) {
  mesh.userData.skipInkOutline = true;
  return mesh;
}

export class DramaDirector {
  constructor() {
    this.id = 'drama';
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
    this._projPool = [];
    this.toastCooldown = 0;
    this._wasAnyChasing = false;

    this.barnabyPile = null;
    this.barnabyAcorn = null;
    this.barnabyAcornWorldPos = null;
    this.barnabyAcornStolen = false;
    this.barnabyScreamedAt = false;

    this.picnicKnockedThisCombo = new Set();
    this.lavaTimer = 0;
    this._lastLavaTenth = -1;
    this.lavaGrinds = 0;
    this.lastLavaSplineId = -1;
    this.loopProgress = 0;
    this._lastLoopPct = -1;
    this.mittensSwatCooldown = 0;

    this._projGeo = null;
    this._projMat = null;
    this._deflectMat = null;
    this._markerAssets = null;
    this._sharedGeos = [];
    this._sharedMats = [];
    this._matCache = new Map();

    this.goals = [];
    this._goalById = new Map();
    this._customGoals = [];
    this._resetGoals();

    // Zero-GC reusable caches & scratch vectors
    this._compassCache = [];
    this._heatCache = { maxHeat: 0, chaseActive: false, rivalName: 'RIVAL' };
    this._boundsScratch = { minX: -120, maxX: 120, minZ: -120, maxZ: 120 };
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._lastQuoteIdx = new Map();

    this._unsubs = [];
  }

  _resetGoals() {
    this.goals = INITIAL_DRAMA_GOALS.map((g) => ({ ...g, done: false }));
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

  _getTerrainY(x, z) {
    if (this.world && typeof this.world.getTerrainHeight === 'function') {
      return this.world.getTerrainHeight(x, z);
    }
    return 0;
  }

  onMaterialsUpgraded(remapFn) {
    if (this._projMat) {
      this._projMat = remapFn(this._projMat);
    }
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

    this._buildRivals();
    this._buildBarnabyAcornPile();

    this._projGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.28, 0));
    this._projMat = new THREE.MeshStandardMaterial({
      color: 0xff4d6d,
      emissive: new THREE.Color(0xff2e63),
      emissiveIntensity: 0.65,
      flatShading: true
    });
    this._deflectMat = this._trackMat(new THREE.MeshBasicMaterial({ color: 0x38e8ff }));

    if (this.bus) {
      this._unsubs.push(
        this.bus.on('combo:ended', () => {
          if (this.picnicKnockedThisCombo.size > 0) {
            this.picnicKnockedThisCombo.clear();
            const goal = this._goalById.get('picnic');
            if (goal && !goal.done) {
              goal.progressText = 'Knock 8 picnic items in 1 combo (0/8)';
              this.bus.emit('goals:dirty', {});
            }
          }
        }),
        this.bus.on('prop:smashed', ({ id, category }) => {
          if (category === 'picnic') this.onPicnicPropKnocked(id);
        }),
        this.bus.on('player:scream', ({ position, radius }) => {
          this.onPlayerScream(position, radius);
        }),
        this.bus.on('player:airTrick', ({ position }) => {
          this.onAirTrick(position);
        }),
        this.bus.on('grind:start', ({ spline }) => {
          this.onSplineGrindStart(spline);
        }),
        this.bus.on('grind:loopProgress', ({ deltaT }) => {
          this.onPerimeterLoopProgress(deltaT);
        })
      );
    }
  }

  _mat(color, roughness = 0.82, metalness = 0.04) {
    const key = `${color}_${roughness}_${metalness}`;
    let mat = this._matCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: true });
      this._matCache.set(key, mat);
    }
    return mat;
  }

  /* =========================================================================
   * EXTENSIBILITY API (Register/Unregister Custom Rivals & Goals at Runtime)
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
    if (this.scene) this.scene.add(spec.mesh);

    const markerHeight = spec.markerHeight ?? 2.4;
    const marker = this._buildFloatingMarker(spec.accentHex ?? 0xffba42, markerHeight);
    marker.root.position.set(pos.x, pos.y + markerHeight, pos.z);
    if (this.scene) this.scene.add(marker.root);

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
      patrolIdx: 0,
      stunTimer: 0
    };

    this.rivals.push(rival);
    this._rivalById.set(rival.id, rival);
    this._compassCache.push({
      id: rival.id,
      icon: rival.compassIcon || '★',
      color: rival.accent || '#ffba42',
      pos: rival.pos,
      chasing: false,
      annoyed: false,
      clampAtEdges: false,
      _rivalRef: rival
    });
    return rival;
  }

  unregisterRival(id) {
    const rival = this._rivalById.get(id);
    if (!rival) return false;

    if (this.scene) {
      if (rival.mesh) this.scene.remove(rival.mesh);
      if (rival.marker && rival.marker.root) this.scene.remove(rival.marker.root);
    }
    this._rivalById.delete(id);

    const rIdx = this.rivals.indexOf(rival);
    if (rIdx !== -1) this.rivals.splice(rIdx, 1);

    const cIdx = this._compassCache.findIndex((c) => c._rivalRef === rival);
    if (cIdx !== -1) this._compassCache.splice(cIdx, 1);
    return true;
  }

  _ensureMarkerAssets() {
    if (this._markerAssets) return this._markerAssets;
    this._markerAssets = {
      diamondGeo: this._trackGeo(new THREE.OctahedronGeometry(0.42, 0)),
      haloGeo:    this._trackGeo(new THREE.TorusGeometry(0.54, 0.055, 5, 12)),
      barGeo:     this._trackGeo(new THREE.BoxGeometry(0.24, 0.78, 0.24)),
      dotGeo:     this._trackGeo(new THREE.BoxGeometry(0.24, 0.24, 0.24)),
      chaseGeo:   this._trackGeo(new THREE.OctahedronGeometry(0.55, 0)),
      haloMat:    this._trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 })),
      warnMat:    this._trackMat(new THREE.MeshBasicMaterial({ color: 0xffd166 })),
      angryMatA:  this._trackMat(new THREE.MeshBasicMaterial({ color: 0xff2e63 })),
      angryMatB:  this._trackMat(new THREE.MeshBasicMaterial({ color: 0xfff35c }))
    };
    return this._markerAssets;
  }

  _buildFloatingMarker(accentHex, heightOffset = 2.6) {
    const a = this._ensureMarkerAssets();
    const root = new THREE.Group();
    root.position.y = heightOffset;

    const calmGroup = new THREE.Group();
    const matKey = `marker_${accentHex}`;
    let diamondMat = this._matCache.get(matKey);
    if (!diamondMat) {
      diamondMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: new THREE.Color(accentHex),
        emissiveIntensity: 0.45,
        roughness: 0.3,
        flatShading: true
      });
      this._matCache.set(matKey, diamondMat);
    }

    const crownRing = new THREE.Mesh(a.diamondGeo, diamondMat);
    crownRing.scale.set(0.85, 1.25, 0.85);
    calmGroup.add(crownRing);

    const halo = new THREE.Mesh(a.haloGeo, a.haloMat);
    halo.rotation.x = Math.PI / 2;
    calmGroup.add(halo);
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
    const starA = new THREE.Mesh(a.chaseGeo, a.angryMatA);
    const starB = new THREE.Mesh(a.chaseGeo, a.angryMatB);
    starB.rotation.set(Math.PI / 4, Math.PI / 4, Math.PI / 4);
    chaseGroup.add(starA, starB);
    chaseGroup.visible = false;
    root.add(chaseGroup);

    return { root, calmGroup, annoyedGroup, chaseGroup, baseY: heightOffset };
  }

  _buildSquirrelNPC(furColor, bellyColor, bandanaColor, hasTiara = false, hasMonocle = false, scale = 1.2) {
    const group = new THREE.Group();
    const fur = this._mat(furColor, 0.82);
    const belly = this._mat(bellyColor, 0.85);
    const band = this._mat(bandanaColor, 0.65);
    const eyeMat = this._mat(0x111116, 0.15);

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), fur);
    torso.position.y = 0.44;
    torso.scale.set(0.95, 1.1, 1.25);
    torso.castShadow = true;
    group.add(torso);

    const bel = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), belly);
    bel.position.set(0, 0.4, 0.12);
    group.add(noOutline(bel));

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 1), fur);
    head.position.set(0, 0.82, 0.18);
    head.castShadow = true;
    group.add(head);

    const earGeo = this._trackGeo(new THREE.ConeGeometry(0.08, 0.24, 5));
    const eyeGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.05, 0));

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, fur);
      ear.position.set(s * 0.14, 1.05, 0.14);
      ear.rotation.z = -s * 0.2;
      group.add(ear);

      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(s * 0.13, 0.86, 0.36);
      group.add(noOutline(eye));
    }

    const bandana = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.065, 5, 10), band);
    bandana.rotation.x = Math.PI / 2;
    bandana.position.set(0, hasTiara ? 0.63 : 0.94, 0.18);
    group.add(bandana);

    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 4), band);
    knot.position.set(0.2, hasTiara ? 0.56 : 0.94, 0.06);
    knot.rotation.z = -1.1;
    group.add(knot);

    if (hasTiara) {
      const tiara = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.18, 5),
        this._mat(0xffd700, 0.25, 0.7)
      );
      tiara.position.set(0, 1.09, 0.2);
      group.add(tiara);
    }

    if (hasMonocle) {
      const monocle = new THREE.Mesh(
        new THREE.TorusGeometry(0.075, 0.016, 5, 10),
        this._mat(0xffd700, 0.2, 0.8)
      );
      monocle.position.set(0.13, 0.86, 0.4);
      group.add(noOutline(monocle));
    }

    const tail = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), fur);
    tail.position.set(0, 0.72, -0.36);
    tail.scale.set(0.75, 1.45, 0.85);
    tail.castShadow = true;
    group.add(tail);

    group.scale.setScalar(scale);
    group.userData = { head, tail };
    return group;
  }

  _buildGregCrow() {
    const group = new THREE.Group();
    const black = this._mat(0x1c2128, 0.75);
    const beakMat = this._mat(0xffbe0b, 0.55);
    const white = this._mat(0xffffff, 0.2);
    const pupil = this._mat(0x050508, 0.1);
    const band = this._mat(0x00d4ff, 0.6);

    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 1), black);
    body.position.y = 0.65;
    body.scale.set(0.95, 1.05, 1.32);
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 1), black);
    head.position.set(0, 1.18, 0.28);
    head.castShadow = true;
    group.add(head);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.45, 5), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 1.12, 0.68);
    group.add(beak);

    const scleraGeo = this._trackGeo(new THREE.SphereGeometry(0.09, 6, 6));
    const pupilGeo = this._trackGeo(new THREE.SphereGeometry(0.042, 5, 5));
    const wingGeo = this._trackGeo(new THREE.BoxGeometry(0.16, 0.5, 0.78));

    const wings = [];
    for (const s of [-1, 1]) {
      const sclera = new THREE.Mesh(scleraGeo, white);
      sclera.position.set(s * 0.16, 1.24, 0.48);
      group.add(noOutline(sclera));

      const p = new THREE.Mesh(pupilGeo, pupil);
      p.position.set(s * 0.17, 1.24, 0.55);
      group.add(noOutline(p));

      const wingPivot = new THREE.Group();
      wingPivot.position.set(s * 0.44, 0.76, -0.05);
      const wing = new THREE.Mesh(wingGeo, black);
      wing.position.set(s * 0.08, -0.1, 0);
      wing.castShadow = true;
      wingPivot.add(wing);
      group.add(wingPivot);
      wings.push(wingPivot);
    }

    const bandana = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.08, 5, 10), band);
    bandana.rotation.x = Math.PI / 2;
    bandana.position.set(0, 0.94, 0.22);
    group.add(bandana);

    group.userData = { wingL: wings[0], wingR: wings[1] };
    return group;
  }

  _buildMittensCat() {
    const group = new THREE.Group();
    const orange = this._mat(0xf28c28, 0.8);
    const stripe = this._mat(0xb8530b, 0.85);
    const cream = this._mat(0xfff1d6, 0.85);
    const collar = this._mat(0x38b000, 0.5);
    const bell = this._mat(0xffd700, 0.2, 0.7);
    const eyeBg = this._mat(0xd9ed92, 0.2);
    const pupil = this._mat(0x111111, 0.1);

    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), orange);
    body.position.set(0, 0.72, 0);
    body.scale.set(1.05, 0.82, 1.42);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const stripeGeo = this._trackGeo(new THREE.BoxGeometry(1.15, 0.14, 0.16));
    for (const sz of [-0.35, 0.0, 0.35]) {
      const st = new THREE.Mesh(stripeGeo, stripe);
      st.position.set(0, 1.22, sz);
      group.add(noOutline(st));
    }

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 1), orange);
    head.position.set(0, 1.08, 0.92);
    head.scale.set(1.1, 0.95, 0.95);
    head.castShadow = true;
    group.add(head);

    const earGeo = this._trackGeo(new THREE.ConeGeometry(0.18, 0.36, 4));
    const eyeGeo = this._trackGeo(new THREE.SphereGeometry(0.1, 6, 6));
    const pupGeo = this._trackGeo(new THREE.BoxGeometry(0.04, 0.14, 0.04));

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, orange);
      ear.position.set(s * 0.3, 1.54, 0.88);
      ear.rotation.z = -s * 0.22;
      group.add(ear);

      const eye = new THREE.Mesh(eyeGeo, eyeBg);
      eye.position.set(s * 0.22, 1.15, 1.32);
      group.add(noOutline(eye));

      const pup = new THREE.Mesh(pupGeo, pupil);
      pup.position.set(s * 0.22, 1.15, 1.41);
      group.add(noOutline(pup));
    }

    const col = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 5, 12), collar);
    col.position.set(0, 0.88, 0.65);
    col.rotation.x = 0.6;
    group.add(col);

    const bellMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), bell);
    bellMesh.position.set(0, 0.62, 1.05);
    group.add(noOutline(bellMesh));

    const pawGeo = this._trackGeo(new THREE.BoxGeometry(0.28, 0.45, 0.32));
    const paws = [];
    for (const [px, pz] of [[-0.45, 0.65], [0.45, 0.65], [-0.48, -0.65], [0.48, -0.65]]) {
      const paw = new THREE.Mesh(pawGeo, cream);
      paw.position.set(px, 0.22, pz);
      paw.castShadow = true;
      group.add(paw);
      paws.push(paw);
    }

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.9, -0.95);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.25, 6), orange);
    tail.position.set(0, 0.55, -0.25);
    tail.rotation.x = -0.45;
    tail.castShadow = true;
    tailPivot.add(tail);
    group.add(tailPivot);

    group.userData = { swatPaw: paws[1], tailPivot, swatAnim: 0, stridePhase: 0 };
    return group;
  }

  _buildRivals() {
    const eastOak = (this.world && this.world.trees && this.world.trees[2])
      || { x: 44, canopyY: 19, z: -4 };
    const gregWire = (this.splines && this.splines.splines.find((s) => s.name === 'POWERLINE GRIND'))
      || (this.splines && this.splines.perimeterLoopSpline);
    const gregPerch = gregWire ? gregWire.curve.getPointAt(0.48).clone() : new THREE.Vector3(0, 11, -10);

    const specs = [
      {
        id: 'barnaby',
        name: 'BARNABY THE HOARDER',
        role: 'GAZEBO TYRANT',
        accent: '#e63946',
        accentHex: 0xe63946,
        compassIcon: 'B',
        markerHeight: 2.3,
        home: new THREE.Vector3(-42, 1.0, -18),
        turfRadius: 14,
        mesh: this._buildSquirrelNPC(0x8a4c28, 0xf3d9b1, 0xe63946, false, true, 1.35),
        canFlyChase: false,
        canThrow: true,
        quotes: {
          turf: [
            '"WHOA THERE! THIS GAZEBO IS ZONED FOR HOARDING ONLY!"',
            '"BACK OFF THE DECK! MY ACORN PORTFOLIO IS AUDITED DAILY!"'
          ],
          scream: [
            '"DID YOU JUST SCREAM IN MY FACE?! MY LAWYER WILL HEAR ABOUT THIS!!"',
            '"NOISE ORDINANCE VIOLATION!! MY MONOCLE JUST CRACKED!!"'
          ],
          trick: [
            '"YOU THINK YOU CAN TAIL-WHIP IN MY ZIP CODE?!"',
            '"STOP DOING PARKOUR OVER MY RETIREMENT FUND!!"'
          ],
          steal: '"MY ROYAL GOLDEN ACORN!! STOP THAT RODENT!!"',
          parry: '"OW!! DID YOU JUST SCREAM MY OWN ACORN BACK AT ME?!"',
          chase: [
            '"OH IT IS ON!! EAT ARTILLERY ACORNS, PUNK!!"',
            '"I AM CHARGING YOU WITH GRAND LARCENY AND BAD VIBES!!"'
          ]
        }
      },
      {
        id: 'duchess',
        name: 'DUCHESS FLUFFINGTON',
        role: 'EAST OAK ARISTOCRAT',
        accent: '#9b5de5',
        accentHex: 0x9b5de5,
        compassIcon: '👑',
        markerHeight: 2.3,
        home: new THREE.Vector3(eastOak.x, eastOak.canopyY, eastOak.z),
        turfRadius: 15,
        mesh: this._buildSquirrelNPC(0xf2f5fa, 0xffffff, 0x9b5de5, true, false, 1.25),
        canFlyChase: true,
        canThrow: true,
        quotes: {
          turf: [
            '"UGH, COMMONERS IN THE EAST OAK? HOW SIMPLY DREADFUL."',
            '"WHO LET AN UNGROOMED PEASANT INTO THE UPPER CANOPY?!"'
          ],
          scream: [
            '"EXCUSE ME?! DO NOT RAISE YOUR PEASANT VOICE AT ROYALTY!"',
            '"MY ROYAL EARS!! GUARDS, BANISH THIS MENACE!!"'
          ],
          trick: [
            '"STUNTS OVER MY TIARA?! SECURITY!!"',
            '"HOW TACKY!! THIS BRANCH IS STRICTLY BLACK-TIE ONLY!!"'
          ],
          parry: '"GASP!! YOU DEFLECTED A ROYAL HEIRLOOM ACORN?!"',
          chase: [
            '"THAT DOES IT! I AM PERSONALLY REVOKING YOUR CANOPY VISA!!"',
            '"NOBODY UPSTAGES THE DUCHESS!! PREPARE FOR ROYAL FURY!!"'
          ]
        }
      },
      {
        id: 'greg',
        name: 'GREG',
        role: 'SUSPICIOUSLY CALM CROW',
        accent: '#00d4ff',
        accentHex: 0x00d4ff,
        compassIcon: '🐦',
        markerHeight: 2.7,
        home: gregPerch,
        turfRadius: 13,
        mesh: this._buildGregCrow(),
        canFlyChase: true,
        canThrow: true,
        quotes: {
          turf: [
            '"...hello. this is my wire. please vacate."',
            '"...i was enjoying the voltage. you are ruining the ambiance."'
          ],
          scream: [
            '"...fascinating volume. i am reporting you to the HOA."',
            '"...my ears are ringing. that was deeply unprofessional."'
          ],
          trick: [
            '"...bold flip for someone within pecking distance."',
            '"...i give that stunt a 4 out of 10. mostly out of spite."'
          ],
          parry: '"...hm. return to sender. respectable."',
          chase: [
            '"...alright. i am mildly inconvenienced now. initiating pursuit."',
            '"...you have crossed a very calm boundary. engaging glide mode."'
          ]
        }
      },
      {
        id: 'mittens',
        name: 'MITTENS',
        role: 'PICNIC ENFORCER',
        accent: '#f28c28',
        accentHex: 0xf28c28,
        compassIcon: '🐱',
        markerHeight: 2.8,
        home: new THREE.Vector3(31, 0, 26),
        turfRadius: 18,
        mesh: this._buildMittensCat(),
        canFlyChase: false,
        canThrow: false,
        patrolPoints: [
          new THREE.Vector3(24, 0, 22),
          new THREE.Vector3(38, 0, 20),
          new THREE.Vector3(36, 0, 34),
          new THREE.Vector3(25, 0, 32)
        ],
        quotes: {
          turf: [
            '"*LOW GROWL* STEP ONE PAW NEAR MY TUNA SANDWICHES..."',
            '"*TAIL TWITCH* THIS PICNIC ZONE IS UNDER FELINE JURISDICTION."'
          ],
          scream: [
            '"*HISS!!* NOBODY YELLS AT MITTENS ON LUNCH BREAK!!"',
            '"*ARCHES BACK* BIG MISTAKE, TINY SNACK!!"'
          ],
          trick: [
            '"SHOWOFF. COME DOWN HERE SO I CAN SWAT YOU INTO NEXT TUESDAY."',
            '"NICE FLIP. CAN YOU FLIP OUT OF MY CLAW RANGE?"'
          ],
          swat: [
            '"GET LAUNCHED, FUZZBALL!! *MRRROW!!*"',
            '"HOME RUN!! *PURRS EVILLY*"'
          ],
          fraud: '"WAIT— YOU JUMPED ONTO ME!! THAT WAS STAGED!!"',
          chase: [
            '"OH NOW YOU ARE DEFINITELY BECOMING A CAT TOY!!"',
            '"FORGET THE TUNA—IT IS ZOOMIES TIME!!"'
          ]
        }
      }
    ];

    for (let i = 0; i < specs.length; i++) {
      this.registerRival(specs[i]);
    }
  }

  _buildBarnabyAcornPile() {
    const pile = new THREE.Group();
    pile.position.set(-42, 1.0, -18);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      roughness: 0.22,
      metalness: 0.72,
      emissive: new THREE.Color(0xff9900),
      emissiveIntensity: 0.55,
      flatShading: true
    });
    const capMat = this._mat(0x8c4d18, 0.72);
    const smallNutGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.4, 0));

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const nut = new THREE.Mesh(smallNutGeo, goldMat);
      nut.position.set(Math.cos(a) * 0.85, 0.32, Math.sin(a) * 0.85);
      nut.castShadow = true;
      pile.add(nut);
    }

    const megaGroup = new THREE.Group();
    megaGroup.position.set(0, 1.05, 0);
    const megaNut = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), goldMat);
    megaNut.scale.set(0.88, 1.2, 0.88);
    megaNut.castShadow = true;
    const megaCap = new THREE.Mesh(new THREE.ConeGeometry(0.82, 0.55, 8), capMat);
    megaCap.position.y = 0.72;
    megaGroup.add(megaNut, megaCap);
    pile.add(megaGroup);

    this.scene.add(pile);
    this.barnabyPile = pile;
    this.barnabyAcorn = megaGroup;
    this.barnabyAcornWorldPos = new THREE.Vector3(-42, 2.05, -18);
  }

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
      if (this.juice) this.juice.spawnComicText('2× DRAMA!!', '#ff4d8d');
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
    if (this.juice) this.juice.spawnComicText('LEGENDARY!', '#a8ff78');
    if (this.bus) {
      this.bus.emit('goal:completed', { id: g.id, title: g.title, bonus: g.bonus });
    }
  }

  onPicnicPropKnocked(propId) {
    const goal = this._goalById.get('picnic');
    if (!goal || goal.done) return;
    this.picnicKnockedThisCombo.add(propId);
    const count = this.picnicKnockedThisCombo.size;
    goal.progressText = `Knock 8 picnic items in 1 combo (${count}/8)`;

    const mittens = this._rivalById.get('mittens');
    if (mittens) this._addPettiness(mittens, 0.14);

    if (count >= 8) this._completeGoal('picnic');
    else if (this.bus) this.bus.emit('goals:dirty', {});
  }

  onPlayerScream(pos, radius = 13.5) {
    if (!pos) return;
    const effRadius = Math.max(13.5, Number(radius) || 13.5);
    const effRadiusSq = effRadius * effRadius;

    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      if (r.pos.distanceToSquared(pos) < effRadiusSq) {
        this._addPettiness(r, 0.55);
        this._speak(r, 'scream', true);
        if (r.id === 'barnaby') {
          this.barnabyScreamedAt = true;
          this._checkBarnabyGoal();
        }
      }
    }

    // Skillful counterplay: Screaming deflects incoming rival artillery acorns back at them!
    let deflected = 0;
    const parryRadius = Math.max(10.5, effRadius * 0.78);
    const parryRadiusSq = parryRadius * parryRadius;
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (p.deflected) continue;
      if (p.mesh.position.distanceToSquared(pos) <= parryRadiusSq) {
        p.deflected = true;
        p.life = 2.4;
        p.mesh.material = this._deflectMat;

        const thrower = p.ownerId ? this._rivalById.get(p.ownerId) : null;
        if (thrower) {
          this._v1.copy(thrower.pos).sub(p.mesh.position);
          this._v1.y += 1.0;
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
      this.tricks.addTrick('ACORN PARRY', 450 * deflected, true, true);
      if (typeof this.sound.playParry === 'function') this.sound.playParry();
      else this.sound.playGrindSnap();
      this.world.spawnParticles(pos, 14, 0x38e8ff, 8.0, 0.45, 0.95);
      if (this.juice) {
        this.juice.triggerHitStop(0.04);
        this.juice.addScreenShake(0.24);
        this.juice.spawnComicText('PARRY!!', '#38e8ff');
      }
      if (this.bus) this.bus.emit('drama:deflect', { count: deflected });
    }
  }

  onAirTrick(pos) {
    if (!pos) return;
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      const dx = pos.x - r.pos.x;
      const dz = pos.z - r.pos.z;
      const above = pos.y - r.pos.y;
      if (dx * dx + dz * dz < 90.25 && above > 1.2 && above < 12.0) {
        this._addPettiness(r, 0.45);
        this._speak(r, 'trick', false);
        this.tricks.addTrick(`DISRESPECTED ${r.name.split(' ')[0]}`, 400, false, false);
        if (this.juice) this.juice.spawnComicText('SCANDALOUS!', '#7ee8fa');
      }
    }
  }

  onSplineGrindStart(spline) {
    if (!spline) return;
    if (spline.id !== this.lastLavaSplineId) {
      this.lastLavaSplineId = spline.id;
      this.lavaGrinds += 1;
    }
  }

  onPerimeterLoopProgress(deltaT) {
    const goal = this._goalById.get('powerline');
    if (!goal || goal.done) return;
    this.loopProgress = Math.min(1, this.loopProgress + Math.abs(deltaT));
    const pct = Math.round(this.loopProgress * 100);
    if (pct !== this._lastLoopPct) {
      this._lastLoopPct = pct;
      goal.progressText = `Grind the full perimeter loop (${pct}%)`;
    }
    if (this.loopProgress >= 0.98) this._completeGoal('powerline');
  }

  _checkBarnabyGoal() {
    const goal = this._goalById.get('barnaby');
    if (!goal || goal.done) return;
    if (this.barnabyScreamedAt && this.barnabyAcornStolen) {
      this._completeGoal('barnaby');
    } else if (this.barnabyScreamedAt) {
      goal.progressText = "Screamed! Now steal Barnaby's Giant Acorn!";
      if (this.bus) this.bus.emit('goals:dirty', {});
    } else if (this.barnabyAcornStolen) {
      goal.progressText = "Acorn stolen! Now scream (E) in Barnaby's face!";
      if (this.bus) this.bus.emit('goals:dirty', {});
    }
  }

  _spawnRivalAcorn(owner, targetPos) {
    let proj = this._projPool.pop();
    if (!proj) {
      const mesh = new THREE.Mesh(this._projGeo, this._projMat);
      proj = { mesh, vel: new THREE.Vector3(), life: 0, ownerId: null, deflected: false };
    } else {
      proj.mesh.material = this._projMat;
      proj.mesh.rotation.set(0, 0, 0);
      proj.mesh.visible = true;
    }

    proj.mesh.position.set(owner.pos.x, owner.pos.y + 1.1, owner.pos.z);
    if (!proj.mesh.parent && this.scene) this.scene.add(proj.mesh);

    this._v1.copy(targetPos).sub(proj.mesh.position);
    const flightTime = THREE.MathUtils.clamp(this._v1.length() / 24, 0.45, 1.3);
    proj.vel.set(
      this._v1.x / flightTime,
      (this._v1.y + 0.5 * 22 * flightTime * flightTime) / flightTime,
      this._v1.z / flightTime
    );
    proj.life = 3.0;
    proj.ownerId = owner.id;
    proj.deflected = false;

    this.projectiles.push(proj);
  }

  _recycleProjectile(index) {
    const p = this.projectiles[index];
    p.mesh.visible = false;
    p.ownerId = null;
    p.deflected = false;
    this._projPool.push(p);
    this.projectiles.splice(index, 1);
  }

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
    this._heatCache.rivalName = hottest ? hottest.name.split(' ')[0] : 'RIVAL';
    return this._heatCache;
  }

  update(dt, ctx) {
    const squirrel = ctx.squirrel;
    this.time += dt;
    this.toastCooldown = Math.max(0, this.toastCooldown - dt);
    this.mittensSwatCooldown = Math.max(0, this.mittensSwatCooldown - dt);

    const sqPos = squirrel.position;
    const bounds = getWorldBounds(this.world, 1.5, this._boundsScratch);

    if (this.barnabyAcorn && !this.barnabyAcornStolen) {
      this.barnabyAcorn.rotation.y += 2.6 * dt;
      this.barnabyAcorn.position.y = 1.05 + Math.sin(this.time * 3.5) * 0.16;
      if (sqPos.distanceToSquared(this.barnabyAcornWorldPos) < 4.84) {
        this.barnabyAcornStolen = true;
        this.barnabyAcorn.visible = false;
        this.sound.playAcornPickup();
        this.world.spawnParticles(this.barnabyAcornWorldPos, 18, 0xffd700, 7.5, 0.6, 1.15);
        this.tricks.addTrick("BARNABY'S MEGA ACORN", 600, true, true);
        if (this.juice) this.juice.spawnComicText('HEIST!!', '#ffe066');
        const barnaby = this._rivalById.get('barnaby');
        if (barnaby) {
          this._addPettiness(barnaby, 1.0);
          this._speak(barnaby, 'steal', true);
        }
        this._checkBarnabyGoal();
      }
    }

    const lavaGoal = this._goalById.get('lava');
    if (lavaGoal && !lavaGoal.done) {
      const onGrass = typeof squirrel.isTouchingTerrain === 'function'
        ? squirrel.isTouchingTerrain(0.35)
        : (squirrel.grounded && Math.abs(sqPos.y - this._getTerrainY(sqPos.x, sqPos.z)) < 0.35);
      if (onGrass) {
        if (this.lavaTimer !== 0 || this.lavaGrinds !== 0) {
          this.lavaTimer = 0;
          this.lavaGrinds = 0;
          this.lastLavaSplineId = -1;
          this._lastLavaTenth = -1;
          lavaGoal.progressText = 'Off grass 20s + 3 grinds (0.0s • 0/3)';
        }
      } else {
        this.lavaTimer += dt;
        if (this.lavaTimer >= 20.0 && this.lavaGrinds >= 3) {
          this._completeGoal('lava');
        } else {
          const tenth = Math.floor(this.lavaTimer * 10);
          if (tenth !== this._lastLavaTenth) {
            this._lastLavaTenth = tenth;
            lavaGoal.progressText = `Off grass 20s + 3 grinds (${this.lavaTimer.toFixed(1)}s • ${Math.min(3, this.lavaGrinds)}/3)`;
          }
        }
      }
    }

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
        this._addPettiness(r, dt * 0.055);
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
      } else if (typeof r.customUpdate === 'function') {
        r.customUpdate(r, dt, squirrel, ctx);
      } else if (r.id === 'mittens') {
        this._updateMittens(r, dt, squirrel, dist, bounds);
      } else if (r.chasing) {
        const chaseSpeed = r.canFlyChase ? 13.5 : 10.5;
        const dx = sqPos.x - r.pos.x;
        const dz = sqPos.z - r.pos.z;
        const horizDist = Math.hypot(dx, dz);
        if (horizDist > 5.5) {
          r.pos.x = THREE.MathUtils.clamp(r.pos.x + (dx / horizDist) * chaseSpeed * dt, bounds.minX, bounds.maxX);
          r.pos.z = THREE.MathUtils.clamp(r.pos.z + (dz / horizDist) * chaseSpeed * dt, bounds.minZ, bounds.maxZ);
        }

        const groundY = this._getTerrainY(r.pos.x, r.pos.z);
        let targetY;
        if (r.canFlyChase) {
          targetY = Math.max(sqPos.y + 2.2, groundY + 4.5);
        } else {
          // Stay at gazebo deck height (1.0) on the gazebo, conform to sculpted terrain outside it
          const distFromGazebo = Math.hypot(r.pos.x - r.home.x, r.pos.z - r.home.z);
          targetY = distFromGazebo <= 6.8 ? r.home.y : groundY;
        }

        r.pos.y += (targetY - r.pos.y) * Math.min(1, dt * 8.0);
        r.mesh.rotation.y = Math.atan2(dx, dz);

        if (r.canThrow) {
          r.throwCooldown -= dt;
          if (r.throwCooldown <= 0 && dist < 34) {
            r.throwCooldown = 2.1;
            this._spawnRivalAcorn(r, sqPos);
          }
        }
      } else if (r.id === 'barnaby') {
        // Smoothly jog back to Gazebo orbital patrol point (no post-chase snap teleport!)
        const orbitX = r.home.x + Math.cos(this.time * 1.4) * 2.8;
        const orbitZ = r.home.z + Math.sin(this.time * 1.4) * 2.8;
        const distHome = Math.hypot(r.pos.x - r.home.x, r.pos.z - r.home.z);
        const orbitY = distHome <= 6.8 ? r.home.y : this._getTerrainY(r.pos.x, r.pos.z);

        this._v1.set(orbitX, orbitY, orbitZ);
        const prevX = r.pos.x;
        const prevZ = r.pos.z;
        r.pos.lerp(this._v1, Math.min(1, dt * (distHome > 4.5 ? 2.4 : 6.0)));

        if (distHome > 4.5) {
          const mx = r.pos.x - prevX;
          const mz = r.pos.z - prevZ;
          if (mx * mx + mz * mz > 1e-6) {
            r.mesh.rotation.y = Math.atan2(mx, mz);
          }
        } else {
          r.mesh.rotation.y = -this.time * 1.4;
        }
      } else {
        r.pos.lerp(r.home, Math.min(1, dt * 2.2));
        r.mesh.rotation.y = Math.atan2(sqPos.x - r.pos.x, sqPos.z - r.pos.z);
      }

      // Expressive procedural animation per rival
      let strideBob = 0;
      if (r.id === 'mittens' && r.stunTimer <= 0) {
        const udM = r.mesh.userData;
        strideBob = Math.abs(Math.sin(udM.stridePhase || 0)) * (r.chasing ? 0.16 : 0.08);
      }
      const hopY = (!r.canFlyChase && r.chasing && r.id !== 'mittens' && r.stunTimer <= 0)
        ? Math.abs(Math.sin(this.time * 12.0 + i)) * 0.35
        : strideBob;
      const hoverY = r.canFlyChase ? Math.sin(this.time * (r.chasing ? 7.5 : 4.0) + i) * 0.25 : 0;

      r.mesh.position.set(r.pos.x, r.pos.y + hopY + hoverY, r.pos.z);

      const ud = r.mesh.userData;
      if (ud && ud.wingL && ud.wingR) {
        const flapAmp = r.chasing ? 0.72 : 0.12;
        const flapFreq = r.chasing ? 16.0 : 3.2;
        const flap = Math.sin(this.time * flapFreq) * flapAmp;
        ud.wingL.rotation.z = -0.18 - flap;
        ud.wingR.rotation.z = 0.18 + flap;
      } else if (ud && ud.tail && r.id !== 'mittens') {
        ud.tail.rotation.z = Math.sin(this.time * (r.chasing ? 14.0 : 4.5) + i) * 0.18;
        if (ud.head) {
          ud.head.rotation.x = Math.sin(this.time * (r.chasing ? 10.0 : 2.8) + i) * 0.08;
        }
      }

      this._updateRivalMarker(r, dt, dist);
    }

    if (anyChasing !== this._wasAnyChasing) {
      this._wasAnyChasing = anyChasing;
    }
    this.tricks.setDramaMultiplier(anyChasing ? 2 : 1);

    this._updateProjectiles(dt, squirrel, sqPos);
  }

  _updateProjectiles(dt, squirrel, sqPos) {
    const rivalHitRadSq = 1.65 * 1.65;
    const sqHitRadSq = 1.15 * 1.15;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vel.y -= 22.0 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += 9 * dt;
      p.mesh.rotation.z += 7 * dt;

      const projFloor = this._getTerrainY(p.mesh.position.x, p.mesh.position.z) + 0.12;

      if (p.deflected) {
        // Deflected acorn can bonk its thrower (or any nearby rival) for bonus drama points!
        let hitRival = false;
        for (let j = 0; j < this.rivals.length; j++) {
          const r = this.rivals[j];
          this._v1.set(r.pos.x, r.pos.y + 0.9, r.pos.z);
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
          if (!hitRival && p.mesh.position.y < projFloor) {
            this.world.spawnParticles(p.mesh.position, 4, 0x38e8ff, 3.2, 0.25, 0.55);
          }
          this._recycleProjectile(i);
        }
        continue;
      }

      if (squirrel.state !== 'RAGDOLL' && p.mesh.position.distanceToSquared(sqPos) < sqHitRadSq) {
        this.sound.playBonk(1.2);
        this.world.spawnParticles(p.mesh.position, 10, 0xff4d6d, 6.0, 0.4, 0.85);
        if (this.juice) this.juice.addScreenShake(0.3);
        this._v1.copy(p.vel);
        if (this._v1.lengthSq() > 1e-6) this._v1.normalize();
        else this._v1.set(0, 1, 0);
        squirrel.velocity.addScaledVector(this._v1, 8.0);
        squirrel.velocity.y = Math.max(squirrel.velocity.y, 6.5);
        this._recycleProjectile(i);
        continue;
      }

      if (p.life <= 0 || p.mesh.position.y < projFloor) {
        if (p.mesh.position.y < projFloor) {
          this.world.spawnParticles(p.mesh.position, 4, 0xff4d6d, 3.2, 0.25, 0.5);
        }
        this._recycleProjectile(i);
      }
    }
  }

  _updateRivalMarker(r, dt, dist) {
    const m = r.marker;
    if (!m) return;

    if (dist < 5.5) {
      m.root.visible = false;
      return;
    }

    m.root.visible = true;
    const bob = Math.sin(this.time * 3.8 + r.pos.x) * 0.24;
    const distScale = THREE.MathUtils.clamp(dist / 22, 0.72, 2.35);

    m.root.position.set(r.mesh.position.x, r.mesh.position.y + m.baseY + bob + distScale * 0.35, r.mesh.position.z);
    m.root.scale.setScalar(distScale);

    const isChasing = r.chasing;
    const isAnnoyed = !isChasing && r.pettiness >= 0.25;

    m.chaseGroup.visible = isChasing;
    m.annoyedGroup.visible = isAnnoyed;
    m.calmGroup.visible = !isChasing && !isAnnoyed;

    if (isChasing) {
      m.chaseGroup.rotation.y += 7.5 * dt;
      m.chaseGroup.rotation.x += 4.2 * dt;
      m.chaseGroup.scale.setScalar(1.0 + Math.sin(this.time * 16) * 0.18);
    } else if (isAnnoyed) {
      m.annoyedGroup.rotation.y += 3.2 * dt;
      m.annoyedGroup.scale.setScalar(1.0 + Math.sin(this.time * 10) * 0.12);
    } else {
      m.calmGroup.rotation.y += 1.6 * dt;
    }
  }

  _updateMittens(mittens, dt, squirrel, dist, bounds) {
    const ud = mittens.mesh.userData;
    const sqPos = squirrel.position;

    const sqGroundRelY = sqPos.y - this._getTerrainY(sqPos.x, sqPos.z);
    const stalking = mittens.chasing || (dist < 14.0 && sqGroundRelY < 3.5);
    ud.tailPivot.rotation.z = Math.sin(this.time * (stalking ? 9.5 : 5.2)) * (stalking ? 0.52 : 0.38);

    if (ud.swatAnim > 0) {
      ud.swatAnim = Math.max(0, ud.swatAnim - dt * 4.5);
      const wave = Math.sin(ud.swatAnim * Math.PI);
      ud.swatPaw.position.y = 0.22 + wave * 0.95;
      ud.swatPaw.position.z = 0.65 + wave * 0.7;
    } else {
      ud.swatPaw.position.set(0.45, 0.22, 0.65);
    }

    if (stalking) {
      this._v1.set(sqPos.x, 0, sqPos.z);
    } else {
      this._v1.copy(mittens.patrolPoints[mittens.patrolIdx]);
    }

    this._v2.copy(this._v1).sub(mittens.pos);
    this._v2.y = 0;
    const goalDist = this._v2.length();

    if (!stalking && goalDist < 1.2) {
      mittens.patrolIdx = (mittens.patrolIdx + 1) % mittens.patrolPoints.length;
    } else if (goalDist > 0.2) {
      this._v2.multiplyScalar(1 / goalDist);
      const spd = mittens.chasing ? 11.4 : (stalking ? 8.2 : 4.2);
      mittens.pos.x = THREE.MathUtils.clamp(mittens.pos.x + this._v2.x * spd * dt, bounds.minX, bounds.maxX);
      mittens.pos.z = THREE.MathUtils.clamp(mittens.pos.z + this._v2.z * spd * dt, bounds.minZ, bounds.maxZ);
      mittens.mesh.rotation.y = Math.atan2(this._v2.x, this._v2.z);
      ud.stridePhase = (ud.stridePhase || 0) + dt * (mittens.chasing ? 15.0 : 8.5);
    }

    const mittensGroundY = this._getTerrainY(mittens.pos.x, mittens.pos.z);
    mittens.pos.y += (mittensGroundY - mittens.pos.y) * Math.min(1, dt * 10.0);

    const horizDist = Math.hypot(sqPos.x - mittens.pos.x, sqPos.z - mittens.pos.z);
    const relY = sqPos.y - mittens.pos.y;
    if (horizDist < 2.25 && relY >= -0.8 && relY < 2.4 && this.mittensSwatCooldown <= 0) {
      this.mittensSwatCooldown = 1.6;
      ud.swatAnim = 1.0;

      const isHighBranchFraud = squirrel.state === 'RAGDOLL' && squirrel.launchedFromHighBranch;
      const isIntentionalFraud = squirrel.state === 'RAGDOLL' && this.tricks.dramaEligible;

      if (isHighBranchFraud || isIntentionalFraud) {
        const wasHighBranch = squirrel.launchedFromHighBranch;
        squirrel.launchedFromHighBranch = false;

        this._v3.set(sqPos.x - mittens.pos.x, 0, sqPos.z - mittens.pos.z);
        if (this._v3.lengthSq() < 0.01) this._v3.set(1, 0, 0);
        this._v3.normalize();
        squirrel.velocity.set(this._v3.x * 16.0, Math.max(squirrel.velocity.y, 12.0), this._v3.z * 16.0);

        const fraudPaid = this.tricks.onRagdollImpact('mittens');
        if (!fraudPaid) {
          // Ensure high-branch Mittens ragdoll always pays out & plays jackpot feedback
          this.tricks.addBonusScore(1000);
          this.hud.showInsuranceFraud(1000, 'MITTENS HIT ME FIRST!!');
          this.sound.playFraudJackpot();
          if (this.juice) {
            this.juice.triggerHitStop(0.04);
            this.juice.addScreenShake(0.5);
            this.juice.spawnComicText('SCANDALOUS!', '#ff4d8d');
          }
          if (this.bus) this.bus.emit('trick:insuranceFraud', { targetType: 'mittens', bonus: 1000 });
        }

        this._speak(mittens, 'fraud', true);
        this.world.spawnParticles(mittens.pos, 26, 0xfff35c, 10.0, 0.75, 1.35);
        this.world.spawnShockwave(mittens.pos);

        if (wasHighBranch) {
          this._completeGoal('fraud');
        }
      } else {
        this._v3.set(sqPos.x - mittens.pos.x, 0, sqPos.z - mittens.pos.z);
        if (this._v3.lengthSq() < 0.01) this._v3.set(1, 0, 0);
        this._v3.normalize();
        if (this.bus) {
          this.bus.emit('player:launchRagdoll', {
            dir: this._v3.clone(),
            horizontalSpeed: 26.0,
            upSpeed: 17.5,
            reason: 'SWATTED BY MITTENS!'
          });
        }
        this.sound.playCatSwat();
        this._speak(mittens, 'swat', true);
        this._addPettiness(mittens, 0.5);
        this.world.spawnParticles(sqPos, 16, 0xffba42, 8.0, 0.5, 1.1);
        if (this.juice) {
          this.juice.triggerHitStop(0.04);
          this.juice.addScreenShake(0.6);
          this.juice.spawnComicText('SWATTED!!', '#ff4d6d');
        }
      }
    }
  }

  onReset() {
    this.toastCooldown = 0;
    this.mittensSwatCooldown = 0;
    this.barnabyAcornStolen = false;
    this.barnabyScreamedAt = false;
    this._wasAnyChasing = false;
    if (this.barnabyAcorn) this.barnabyAcorn.visible = true;

    this.picnicKnockedThisCombo.clear();
    this._lastQuoteIdx.clear();
    this.lavaTimer = 0;
    this._lastLavaTenth = -1;
    this.lavaGrinds = 0;
    this.lastLavaSplineId = -1;
    this.loopProgress = 0;
    this._lastLoopPct = -1;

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
      r.patrolIdx = 0;
      r.stunTimer = 0;
      if (r.marker) {
        r.marker.root.position.set(r.home.x, r.home.y + r.marker.baseY, r.home.z);
        r.marker.root.scale.setScalar(1);
        r.marker.calmGroup.visible = true;
        r.marker.annoyedGroup.visible = false;
        r.marker.chaseGroup.visible = false;
      }
      if (r.mesh.userData) {
        if (r.mesh.userData.swatAnim !== undefined) {
          r.mesh.userData.swatAnim = 0;
          r.mesh.userData.stridePhase = 0;
        }
        if (r.mesh.userData.swatPaw) r.mesh.userData.swatPaw.position.set(0.45, 0.22, 0.65);
        if (r.mesh.userData.tailPivot) r.mesh.userData.tailPivot.rotation.z = 0;
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      this._recycleProjectile(i);
    }

    this._resetGoals();
    this.tricks.setDramaMultiplier(1);
  }

  _collectDisposableAssets(obj, geos, mats) {
    if (!obj) return;
    obj.traverse((child) => {
      if (child.userData && child.userData.isInkOutline) return;
      if (child.geometry) geos.add(child.geometry);
      if (child.material) {
        const list = Array.isArray(child.material) ? child.material : [child.material];
        for (let i = 0; i < list.length; i++) {
          const m = list[i];
          if (m && !(m.userData && m.userData.sharedStyleAsset)) {
            mats.add(m);
          }
        }
      }
    });
  }

  dispose() {
    for (let i = 0; i < this._unsubs.length; i++) this._unsubs[i]();
    this._unsubs.length = 0;

    if (this.tricks) this.tricks.setDramaMultiplier(1);

    const geos = new Set(this._sharedGeos);
    const mats = new Set(this._sharedMats);

    for (const m of this._matCache.values()) {
      if (m && !(m.userData && m.userData.sharedStyleAsset)) {
        mats.add(m);
      }
    }

    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      if (r.mesh) {
        if (this.scene) this.scene.remove(r.mesh);
        this._collectDisposableAssets(r.mesh, geos, mats);
      }
      if (r.marker && r.marker.root) {
        if (this.scene) this.scene.remove(r.marker.root);
        this._collectDisposableAssets(r.marker.root, geos, mats);
      }
    }
    this.rivals.length = 0;
    this._rivalById.clear();
    this._compassCache.length = 0;

    if (this.barnabyPile) {
      if (this.scene) this.scene.remove(this.barnabyPile);
      this._collectDisposableAssets(this.barnabyPile, geos, mats);
      this.barnabyPile = null;
      this.barnabyAcorn = null;
    }

    for (let i = 0; i < this.projectiles.length; i++) {
      if (this.scene) this.scene.remove(this.projectiles[i].mesh);
    }
    this.projectiles.length = 0;

    for (let i = 0; i < this._projPool.length; i++) {
      if (this.scene) this.scene.remove(this._projPool[i].mesh);
    }
    this._projPool.length = 0;

    if (this._projMat && !(this._projMat.userData && this._projMat.userData.sharedStyleAsset)) {
      mats.add(this._projMat);
    }
    this._projGeo = null;
    this._projMat = null;
    this._deflectMat = null;
    this._markerAssets = null;

    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    this._sharedGeos.length = 0;
    this._sharedMats.length = 0;
    this._matCache.clear();
  }
}
