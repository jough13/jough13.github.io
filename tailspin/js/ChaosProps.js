import * as THREE from 'three';
import { getWorldBounds } from './TerrainUtils.js';

const DEFAULT_CATEGORY_STYLES = {
  picnic:    { particleColor: 0x7ee8fa, comicText: null,        comicColor: '#7ee8fa' },
  gnome:     { particleColor: 0xff6b6b, comicText: 'NUTS!',     comicColor: '#ffba42' },
  feeder:    { particleColor: 0xf4d35e, comicText: 'NUTS!',     comicColor: '#ffba42' },
  acorn:     { particleColor: 0xffd700, comicText: null,        comicColor: '#ffd700' },
  beachball: { particleColor: 0xff924c, comicText: null,        comicColor: '#38e8ff' },
  flowerpot: { particleColor: 0x57cc47, comicText: null,        comicColor: '#57cc47' },
  flamingo:  { particleColor: 0xff6b9d, comicText: 'PINKED!!',  comicColor: '#ff6b9d' },
  ducky:     { particleColor: 0xffe066, comicText: 'QUACK!!',   comicColor: '#ffe066' }
};

const MAX_DOMINO_HITS_PER_FRAME = 6;
const IDLE_ANIM_RANGE = 85;

export class ChaosProps {
  constructor() {
    this.id = 'chaosProps';
    this.ctx = null;
    this.bus = null;
    this.scene = null;
    this.world = null;
    this.tricks = null;
    this.sound = null;
    this.juice = null;

    this.props = [];
    this.time = 0;
    this.gravityScale = 1.0;
    this._nextPropId = 0;
    this._smashedCount = 0;
    this._dominoBonusCooldown = 0;

    this._categoryStyles = new Map();
    for (const [cat, style] of Object.entries(DEFAULT_CATEGORY_STYLES)) {
      this._categoryStyles.set(cat, { ...style });
    }

    this._stats = { total: 0, awake: 0, smashedCount: 0 };
    this._boundsScratch = { minX: -120, maxX: 120, minZ: -120, maxZ: 120 };
    this._waterScratch = { inWater: false, surfaceY: 0, depth: 0, color: 0x38e8ff, foamColor: 0xeefbff };
    this._matCache = new Map();
    this._sharedGeos = [];
    this._unsubs = [];
  }

  init(ctx) {
    this.ctx = ctx;
    this.bus = ctx.bus;
    this.scene = ctx.scene;
    this.world = ctx.world;
    this.tricks = ctx.tricks;
    this.sound = ctx.sound;
    this.juice = ctx.juice || null;

    this._spawnPicnicChaos();
    this._spawnLawnGnomes();
    this._spawnBirdFeeders();
    this._spawnLooseAcorns();
    this._spawnBeachBalls();
    this._spawnFlowerPots();
    this._spawnLawnFlamingos();
    this._spawnRubberDuckies();

    if (this.bus) {
      this._unsubs.push(
        this.bus.on('player:scream', ({ position, radius }) => {
          this.blastFromScream(position, radius);
        }),
        this.bus.on('chaos:blast', ({ origin, radius, power, upPower, filter, awardBonus }) => {
          this.blastArea(origin, radius, { power, upPower, filter, awardBonus });
        })
      );
    }
  }

  _trackGeo(geo) {
    this._sharedGeos.push(geo);
    return geo;
  }

  _mat(color, roughness = 0.78, metalness = 0.04) {
    const key = `${color}_${roughness}_${metalness}`;
    let mat = this._matCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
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

  _getGroundOrPatioY(x, z) {
    // Allow snapping onto low patios, decks, and pool water without popping onto overhead roofs
    return this._getSurfaceY(x, z, this._getTerrainY(x, z) + 2.5);
  }

  _queryWater(x, y, z) {
    if (this.world && typeof this.world.getWaterAt === 'function') {
      return this.world.getWaterAt(x, y, z, this._waterScratch);
    }
    return null;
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

  /* =========================================================================
   * PUBLIC EXTENSIBILITY & QUERY API
   * ========================================================================= */
  setGravityScale(mult = 1.0) {
    const n = Number(mult);
    if (Number.isFinite(n)) {
      this.gravityScale = THREE.MathUtils.clamp(n, 0.1, 3.0);
    }
  }

  registerCategoryStyle(category, style = {}) {
    if (typeof category !== 'string' || !category) return;
    const prev = this._categoryStyles.get(category) || {
      particleColor: 0xfff35c,
      comicText: null,
      comicColor: '#fff35c'
    };
    this._categoryStyles.set(category, {
      particleColor: style.particleColor ?? prev.particleColor,
      comicText: style.comicText !== undefined ? style.comicText : prev.comicText,
      comicColor: style.comicColor ?? prev.comicColor
    });
  }

  /**
   * Public API for registering physics-enabled chaos props (supports future expansions/plugins).
   */
  registerProp(mesh, pos, opts = {}) {
    const rotY = Number(opts.homeRotY) || 0;
    mesh.position.copy(pos);
    if (rotY) mesh.rotation.y = rotY;
    if (this.scene) this.scene.add(mesh);

    const category = opts.category || 'misc';
    const catStyle = this._categoryStyles.get(category);
    const radius = opts.radius ?? 0.35;
    const floats = Boolean(opts.floats);

    const prop = {
      id: this._nextPropId++,
      mesh,
      pos: pos.clone(),
      homePos: pos.clone(),
      homeRotY: rotY,
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      radius,
      restOffset: opts.restOffset ?? radius,
      label: opts.label || 'CHAOS SMASH',
      points: opts.points ?? 120,
      category,
      hanging: Boolean(opts.hanging),
      homeHanging: Boolean(opts.hanging),
      floats,
      homeRestingInWater: floats,
      restingInWater: floats,
      restitution: opts.restitution ?? 0.52,
      gravity: opts.gravity ?? 24.0,
      drag: opts.drag ?? 3.4,
      particleColor: opts.particleColor ?? (catStyle ? catStyle.particleColor : 0xfff35c),
      swayPhase: Math.random() * Math.PI * 2,
      awake: false,
      hitCooldown: 0
    };
    this.props.push(prop);
    return prop;
  }

  unregisterProp(id, disposeAssets = false) {
    const idx = this.props.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    const p = this.props[idx];
    if (p.mesh) {
      if (this.scene) this.scene.remove(p.mesh);
      if (disposeAssets) {
        const sharedSet = new Set(this._sharedGeos);
        const cachedMats = new Set(this._matCache.values());
        p.mesh.traverse((child) => {
          if (child.userData && child.userData.isInkOutline) return;
          if (child.geometry && !sharedSet.has(child.geometry)) child.geometry.dispose();
          if (child.material) {
            const list = Array.isArray(child.material) ? child.material : [child.material];
            for (let j = 0; j < list.length; j++) {
              const m = list[j];
              if (m && !cachedMats.has(m) && !(m.userData && m.userData.sharedStyleAsset)) {
                m.dispose();
              }
            }
          }
        });
      }
    }
    this.props.splice(idx, 1);
    return true;
  }

  _registerProp(mesh, pos, radius, label, points, category, hanging = false, extra = {}) {
    return this.registerProp(mesh, pos, {
      radius,
      label,
      points,
      category,
      hanging,
      ...extra
    });
  }

  getPropsByCategory(category) {
    return this.props.filter((p) => p.category === category);
  }

  getAwakeCount() {
    let count = 0;
    for (let i = 0; i < this.props.length; i++) {
      if (this.props[i].awake) count += 1;
    }
    return count;
  }

  getStats() {
    this._stats.total = this.props.length;
    this._stats.awake = this.getAwakeCount();
    this._stats.smashedCount = this._smashedCount;
    return this._stats;
  }

  respawnCategory(category) {
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (p.category !== category) continue;
      p.pos.copy(p.homePos);
      p.vel.set(0, 0, 0);
      p.angVel.set(0, 0, 0);
      p.hanging = p.homeHanging;
      p.restingInWater = p.homeRestingInWater;
      p.awake = false;
      p.hitCooldown = 0;
      p.mesh.position.copy(p.homePos);
      p.mesh.rotation.set(0, p.homeRotY, 0);
    }
  }

  /* =========================================================================
   * BACKYARD PROP SPAWNERS
   * ========================================================================= */
  _spawnPicnicChaos() {
    const cupRed = this._mat(0xe63946, 0.5);
    const cupBlue = this._mat(0x219ebc, 0.5);
    const plateMat = this._mat(0xfafafa, 0.6);
    const breadMat = this._mat(0xe8b974, 0.88);
    const lettuceMat = this._mat(0x52b788, 0.85);
    const meatMat = this._mat(0x8d3b2d, 0.85);

    const cupGeo = this._trackGeo(new THREE.CylinderGeometry(0.16, 0.11, 0.36, 7));
    const plateGeo = this._trackGeo(new THREE.CylinderGeometry(0.32, 0.25, 0.06, 8));
    const breadGeo = this._trackGeo(new THREE.BoxGeometry(0.38, 0.07, 0.38));
    const meatGeo = this._trackGeo(new THREE.BoxGeometry(0.36, 0.07, 0.36));
    const lettuceGeo = this._trackGeo(new THREE.BoxGeometry(0.42, 0.05, 0.42));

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
        const cup = new THREE.Mesh(cupGeo, i % 2 === 0 ? cupRed : cupBlue);
        cup.castShadow = true;
        const pos = toWorld((i - 1) * 1.15, tbl.y + 0.18, i % 2 ? 0.45 : -0.45);
        this._registerProp(cup, pos, 0.22, 'CUP FLIP CHAOS', 110, 'picnic', false, {
          restOffset: 0.16,
          particleColor: i % 2 === 0 ? 0xff4d6d : 0x7ee8fa
        });
      }

      for (let j = 0; j < 2; j++) {
        const lx = j === 0 ? -0.65 : 0.65;
        const lz = j === 0 ? -0.15 : 0.2;

        const plate = new THREE.Mesh(plateGeo, plateMat);
        plate.castShadow = true;
        this._registerProp(plate, toWorld(lx, tbl.y + 0.05, lz), 0.3, 'PLATE SMASH', 120, 'picnic', false, {
          restOffset: 0.06,
          particleColor: 0xffffff
        });

        const sGroup = new THREE.Group();
        const bot = new THREE.Mesh(breadGeo, breadMat);
        const mid = new THREE.Mesh(meatGeo, meatMat);
        mid.position.y = 0.06;
        const letc = new THREE.Mesh(lettuceGeo, lettuceMat);
        letc.position.y = 0.11;
        const top = new THREE.Mesh(breadGeo, breadMat);
        top.position.y = 0.16;
        top.castShadow = true;
        sGroup.add(bot, mid, letc, top);

        this._registerProp(sGroup, toWorld(lx, tbl.y + 0.15, lz), 0.26, 'PICNIC RUINED', 150, 'picnic', false, {
          homeRotY: rot,
          restOffset: 0.14,
          particleColor: 0x8ac926
        });
      }
    }
  }

  _spawnLawnGnomes() {
    const hatMat = this._mat(0xe63946, 0.72);
    const tunicColors = [0x1d6fb8, 0x2a9d8f, 0x6a4c93, 0xe76f51];
    const skinMat = this._mat(0xffd6b3, 0.8);
    const beardMat = this._mat(0xffffff, 0.9);

    const bodyGeo = this._trackGeo(new THREE.ConeGeometry(0.34, 0.72, 7));
    const headGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.22, 0));
    const beardGeo = this._trackGeo(new THREE.ConeGeometry(0.2, 0.34, 6));
    const hatGeo = this._trackGeo(new THREE.ConeGeometry(0.26, 0.62, 7));

    for (let i = 0; i < this.world.gnomeSpots.length; i++) {
      const spot = this.world.gnomeSpots[i];
      const g = new THREE.Group();

      const body = new THREE.Mesh(bodyGeo, this._mat(tunicColors[i % tunicColors.length], 0.82));
      body.position.y = 0.36;
      body.castShadow = true;
      g.add(body);

      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 0.78;
      head.castShadow = true;
      g.add(head);

      const beard = new THREE.Mesh(beardGeo, beardMat);
      beard.rotation.x = Math.PI;
      beard.position.set(0, 0.62, 0.14);
      g.add(beard);

      const hat = new THREE.Mesh(hatGeo, hatMat);
      hat.position.y = 1.22;
      hat.castShadow = true;
      g.add(hat);

      const surfY = this._getGroundOrPatioY(spot.x, spot.z);
      this._registerProp(g, new THREE.Vector3(spot.x, surfY + 0.02, spot.z), 0.48, 'GNOME PUNT', 180, 'gnome', false, {
        restOffset: 0.24
      });
    }
  }

  _spawnBirdFeeders() {
    const woodMat = this._mat(0xd99b52, 0.85);
    const roofMat = this._mat(0x2a9d8f, 0.78);
    const seedMat = this._mat(0xf4d35e, 0.9);

    const trayGeo = this._trackGeo(new THREE.CylinderGeometry(0.45, 0.35, 0.14, 7));
    const tubeGeo = this._trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.58, 7));
    const roofGeo = this._trackGeo(new THREE.ConeGeometry(0.55, 0.36, 7));

    for (let i = 0; i < this.world.feederHooks.length; i++) {
      const h = this.world.feederHooks[i];
      const g = new THREE.Group();

      const tray = new THREE.Mesh(trayGeo, woodMat);
      tray.position.y = -0.35;
      tray.castShadow = true;
      g.add(tray);

      const seedTube = new THREE.Mesh(tubeGeo, seedMat);
      seedTube.castShadow = true;
      g.add(seedTube);

      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.y = 0.42;
      roof.castShadow = true;
      g.add(roof);

      this._registerProp(g, new THREE.Vector3(h.x, h.y, h.z), 0.55, 'FEEDER SMASH', 220, 'feeder', true, {
        restOffset: 0.4
      });
    }
  }

  _spawnLooseAcorns() {
    const nutMat = this._mat(0xa86428, 0.75);
    const capMat = this._mat(0x633b18, 0.85);

    const nutGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.22, 0));
    const capGeo = this._trackGeo(new THREE.ConeGeometry(0.24, 0.18, 6));

    const maxTrees = Math.min(6, this.world.trees.length);
    for (let i = 0; i < maxTrees; i++) {
      const tree = this.world.trees[i];
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + i;
        const dist = tree.radius + 1.8 + (k % 2) * 1.1;
        const g = new THREE.Group();
        const nut = new THREE.Mesh(nutGeo, nutMat);
        nut.castShadow = true;
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.y = 0.2;
        g.add(nut, cap);

        const ax = tree.x + Math.cos(ang) * dist;
        const az = tree.z + Math.sin(ang) * dist;
        const surfY = this._getGroundOrPatioY(ax, az);
        this._registerProp(
          g,
          new THREE.Vector3(ax, surfY + 0.22, az),
          0.26,
          'ACORN SCATTER',
          90,
          'acorn'
        );
      }
    }
  }

  _spawnBeachBalls() {
    const spots = [
      { x:  -9, z:  14 },
      { x:  10, z: -16 },
      { x: -24, z:  -6 },
      { x:  28, z: -14 },
      { x: -46, z: -28 },
      { x:  38, z:  30 }
    ];

    if (this.world && this.world.worldHalf >= 115) {
      spots.push(
        { x: 107.0, z:  -98.0 }, // NE Pool Oasis SW stone patio corner
        { x: 128.0, z: -114.0 }, // NE Pool Oasis NE stone patio corner
        { x: 115.0, z:   99.0 }  // SE Sunken Skate Bowl concrete floor
      );
    }

    const sphereGeo = this._trackGeo(new THREE.SphereGeometry(0.56, 12, 10));
    const stripeGeo = this._trackGeo(new THREE.TorusGeometry(0.53, 0.08, 6, 16));
    const paletteA = [0xff4d6d, 0x38e8ff, 0xffbe0b];
    const paletteB = [0xffffff, 0xff6b35, 0x9b5de5];

    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      const g = new THREE.Group();

      const ball = new THREE.Mesh(sphereGeo, this._mat(paletteA[i % paletteA.length], 0.35, 0.08));
      ball.castShadow = true;
      g.add(ball);

      const bandA = new THREE.Mesh(stripeGeo, this._mat(paletteB[i % paletteB.length], 0.35, 0.08));
      const bandB = new THREE.Mesh(stripeGeo, this._mat(paletteB[(i + 1) % paletteB.length], 0.35, 0.08));
      bandB.rotation.y = Math.PI / 2;
      g.add(bandA, bandB);

      const surfY = this._getGroundOrPatioY(s.x, s.z);
      const prop = this._registerProp(g, new THREE.Vector3(s.x, surfY + 0.56, s.z), 0.58, 'BEACH BALL SPIKE', 160, 'beachball', false, {
        restOffset: 0.56,
        floats: false,
        restitution: 0.86,
        gravity: 14.5,
        drag: 1.4,
        particleColor: paletteA[i % paletteA.length]
      });
      // Beach balls bob naturally if punted into water, while resting still on dry ground
      prop.floats = true;
      prop.homeRestingInWater = false;
      prop.restingInWater = false;
    }
  }

  _spawnFlowerPots() {
    const spots = [
      { x:  42, z: -42 }, { x:  54, z: -42 },
      { x: -36, z: -14 }, { x: -48, z: -22 },
      { x:  -7, z:   9 }, { x:   7, z:   9 },
      { x:  -7, z:  -9 }, { x:   7, z:  -9 }
    ];

    if (this.world && this.world.worldHalf >= 115) {
      spots.push(
        { x: -128.5, z: 66.5 }, // SW Botanical Greenhouse corners
        { x: -143.5, z: 66.5 },
        { x: -128.5, z: 77.5 },
        { x: -143.5, z: 77.5 }
      );
    }

    const potMat = this._mat(0xc9663c, 0.86);
    const stemMat = this._mat(0x3eb84c, 0.82);
    const bloomColors = [0xfff35c, 0xff6b9d, 0xc77dff, 0xff924c];

    const potGeo = this._trackGeo(new THREE.CylinderGeometry(0.36, 0.24, 0.52, 8));
    const rimGeo = this._trackGeo(new THREE.TorusGeometry(0.35, 0.06, 5, 10));
    const bushGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.32, 0));
    const bloomGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.14, 0));

    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      const g = new THREE.Group();

      const pot = new THREE.Mesh(potGeo, potMat);
      pot.position.y = 0.26;
      pot.castShadow = true;
      g.add(pot);

      const rim = new THREE.Mesh(rimGeo, potMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.51;
      g.add(rim);

      const bush = new THREE.Mesh(bushGeo, stemMat);
      bush.position.y = 0.68;
      bush.castShadow = true;
      g.add(bush);

      const bloom = new THREE.Mesh(bloomGeo, this._mat(bloomColors[i % bloomColors.length], 0.65));
      bloom.position.set(0.08, 0.94, 0.06);
      g.add(bloom);

      const surfY = this._getGroundOrPatioY(s.x, s.z);
      this._registerProp(g, new THREE.Vector3(s.x, surfY + 0.02, s.z), 0.42, 'FLOWER POT SMASH', 140, 'flowerpot', false, {
        restOffset: 0.24,
        restitution: 0.44,
        particleColor: bloomColors[i % bloomColors.length]
      });
    }
  }

  _spawnLawnFlamingos() {
    const spots = [
      { x: -35, z: -23, rot:  0.6 },
      { x:  41, z: -48, rot: -0.8 },
      { x:  13, z:  -7, rot:  2.2 },
      { x: -13, z:   7, rot: -1.1 }
    ];

    if (this.world && this.world.worldHalf >= 115) {
      spots.push(
        { x:  106.0, z: -114.5, rot:  0.5 }, // NE Pool Oasis patio NW corner
        { x:  129.0, z:  -97.0, rot: -1.4 }, // NE Pool Oasis patio SE corner
        { x: -116.0, z: -100.0, rot:  1.1 }, // NW Treehouse Citadel bluff lawn
        { x: -127.0, z:   80.5, rot: -0.7 }  // SW Greenhouse terrace lawn
      );
    }

    const pinkMat = this._mat(0xff5d8f, 0.45, 0.05);
    const beakMat = this._mat(0x1b1f26, 0.4, 0.1);
    const wireMat = this._mat(0xcfd8e3, 0.35, 0.7);

    const legGeo = this._trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.68, 5));
    const bodyGeo = this._trackGeo(new THREE.SphereGeometry(0.24, 10, 8));
    const neckGeo = this._trackGeo(new THREE.CylinderGeometry(0.055, 0.07, 0.52, 6));
    const headGeo = this._trackGeo(new THREE.SphereGeometry(0.11, 8, 6));
    const beakGeo = this._trackGeo(new THREE.ConeGeometry(0.055, 0.18, 5));

    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      const g = new THREE.Group();

      for (const lx of [-0.06, 0.06]) {
        const leg = new THREE.Mesh(legGeo, wireMat);
        leg.position.set(lx, 0.34, 0);
        g.add(leg);
      }

      const body = new THREE.Mesh(bodyGeo, pinkMat);
      body.position.set(0, 0.72, 0);
      body.scale.set(0.82, 0.76, 1.38);
      body.castShadow = true;
      g.add(body);

      const neck = new THREE.Mesh(neckGeo, pinkMat);
      neck.position.set(0, 1.06, 0.2);
      neck.rotation.x = 0.24;
      neck.castShadow = true;
      g.add(neck);

      const head = new THREE.Mesh(headGeo, pinkMat);
      head.position.set(0, 1.34, 0.27);
      g.add(head);

      const beak = new THREE.Mesh(beakGeo, beakMat);
      beak.rotation.x = Math.PI * 0.72;
      beak.position.set(0, 1.31, 0.39);
      g.add(beak);

      const surfY = this._getGroundOrPatioY(s.x, s.z);
      this._registerProp(g, new THREE.Vector3(s.x, surfY + 0.02, s.z), 0.44, 'FLAMINGO PUNT', 190, 'flamingo', false, {
        homeRotY: s.rot,
        restOffset: 0.24,
        restitution: 0.65,
        particleColor: 0xff6b9d
      });
    }
  }

  _spawnRubberDuckies() {
    const spots = [
      { x:  5.8, z:  2.2, rot: -0.9, floats: false },
      { x: -5.8, z: -2.4, rot:  1.7, floats: false }
    ];

    if (this.world && this.world.worldHalf >= 115) {
      spots.push(
        { x: 113.0, z: -109.5, rot:  0.8, floats: true },  // Floating on turquoise NE pool water
        { x: 123.0, z: -102.5, rot: -1.6, floats: true },  // Floating near diving board
        { x: 112.0, z:  -97.5, rot:  2.5, floats: false }  // Sitting cleanly on stone pool patio
      );
    }

    const yellowMat = this._mat(0xffe066, 0.32, 0.08);
    const billMat = this._mat(0xff6b35, 0.45, 0.05);
    const eyeMat = this._mat(0x141820, 0.15, 0.1);

    const bodyGeo = this._trackGeo(new THREE.SphereGeometry(0.28, 10, 8));
    const headGeo = this._trackGeo(new THREE.SphereGeometry(0.18, 10, 8));
    const billGeo = this._trackGeo(new THREE.BoxGeometry(0.14, 0.06, 0.18));
    const wingGeo = this._trackGeo(new THREE.SphereGeometry(0.12, 6, 6));
    const eyeGeo = this._trackGeo(new THREE.SphereGeometry(0.03, 5, 5));

    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      const g = new THREE.Group();

      const body = new THREE.Mesh(bodyGeo, yellowMat);
      body.scale.set(1.0, 0.8, 1.32);
      body.castShadow = true;
      g.add(body);

      const head = new THREE.Mesh(headGeo, yellowMat);
      head.position.set(0, 0.26, 0.2);
      head.castShadow = true;
      g.add(head);

      const bill = new THREE.Mesh(billGeo, billMat);
      bill.position.set(0, 0.23, 0.38);
      g.add(bill);

      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(wingGeo, yellowMat);
        wing.scale.set(0.45, 0.8, 1.35);
        wing.position.set(side * 0.26, 0.04, -0.02);
        g.add(wing);

        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.set(side * 0.11, 0.3, 0.31);
        eye.userData.hasInkOutline = true;
        g.add(eye);
      }

      const surfY = this._getGroundOrPatioY(s.x, s.z);
      const yOffset = s.floats ? 0.16 : 0.22;
      const prop = this._registerProp(g, new THREE.Vector3(s.x, surfY + yOffset, s.z), 0.34, 'RUBBER DUCKY PUNT', 175, 'ducky', false, {
        homeRotY: s.rot,
        restOffset: 0.22,
        floats: s.floats,
        restitution: 0.78,
        gravity: 18.5,
        drag: 2.0,
        particleColor: 0xffe066
      });
      // Every ducky can float if punted into water, even if it spawned on dry stone
      prop.floats = true;
    }
  }

  /* =========================================================================
   * AREA BLASTS (SCREAM SHOCKWAVE & MOWER VAULT)
   * ========================================================================= */
  blastFromScream(origin, radius = 12.0) {
    if (!origin || !(radius > 0)) return;
    let blasted = 0;
    const rSq = radius * radius;

    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (p.hitCooldown > 0) continue;

      const dx = p.pos.x - origin.x;
      if (dx > radius || dx < -radius) continue;
      const dz = p.pos.z - origin.z;
      if (dz > radius || dz < -radius) continue;
      const dy = p.pos.y - origin.y;
      const dSq = dx * dx + dy * dy + dz * dz;

      if (dSq < rSq) {
        const dist = Math.max(0.4, Math.sqrt(dSq));
        const power = (1 - dist / radius) * 18 + 7;
        p.hanging = false;
        p.restingInWater = false;
        p.awake = true;
        p.hitCooldown = 0.35;
        p.vel.set((dx / dist) * power, 6.5 + Math.random() * 6.5, (dz / dist) * power);
        p.angVel.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 18);
        blasted += 1;
        this._smashedCount += 1;

        if (blasted <= 14) {
          this.world.spawnParticles(p.pos, 3, p.particleColor, 4.2, 0.35, 0.65);
        }

        this._emitPropSmashed(p, p.label, p.points);
      }
    }

    if (blasted > 0) {
      this.tricks.addChaosBonus(`SCREAM CHAOS ×${blasted}`, Math.min(600, blasted * 90));
      this.sound.playChaosPop();
      if (this.juice && blasted >= 3) {
        this.juice.triggerHitStop(0.04);
        this.juice.addScreenShake(0.32);
        this.juice.spawnComicText('SCANDALOUS!', '#fff35c');
      }
    }
  }

  blastArea(origin, radius = 16.0, opts = {}) {
    if (!origin || !(radius > 0)) return;
    const rSq = radius * radius;
    const power = opts.power ?? 16.0;
    const upPower = opts.upPower ?? 11.5;
    const filter = opts.filter || null;
    const awardBonus = Boolean(opts.awardBonus);
    let blasted = 0;

    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      if (p.hitCooldown > 0) continue;

      const dx = p.pos.x - origin.x;
      if (dx > radius || dx < -radius) continue;
      const dz = p.pos.z - origin.z;
      if (dz > radius || dz < -radius) continue;
      const dSq = dx * dx + dz * dz;
      if (dSq >= rSq) continue;

      if (filter === 'mowerVault' && p.category !== 'gnome' && p.category !== 'flamingo') {
        const dy = p.pos.y - origin.y;
        if (dSq + dy * dy > 64) continue;
      }

      const dist = Math.max(0.5, Math.sqrt(dSq));
      p.hanging = false;
      p.restingInWater = false;
      p.awake = true;
      p.hitCooldown = 0.35;
      p.vel.set((dx / dist) * power, upPower + Math.random() * 5.0, (dz / dist) * power);
      p.angVel.set((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 22);
      blasted += 1;
      this._smashedCount += 1;

      if (blasted <= 12) {
        this.world.spawnParticles(p.pos, 3, p.particleColor, 4.5, 0.35, 0.65);
      }

      if (awardBonus) {
        this._emitPropSmashed(p, p.label, p.points);
      }
    }

    if (awardBonus && blasted > 0) {
      this.tricks.addChaosBonus(`BLAST CHAOS ×${blasted}`, Math.min(600, blasted * 90));
      this.sound.playChaosPop();
    }
  }

  /* =========================================================================
   * PER-FRAME SIMULATION (Broad-Phase Culled + Surface-Aware + Domino Chains)
   * ========================================================================= */
  update(dt, ctx) {
    this.time += dt;
    if (this._dominoBonusCooldown > 0) this._dominoBonusCooldown -= dt;

    const squirrel = ctx.squirrel;
    const sqPos = squirrel.position;
    const sqVel = squirrel.velocity;
    const sqState = squirrel.state;
    const muts = squirrel.mutators || null;
    const isKaiju = Boolean(muts && muts.giantKaiju);
    const gravMult = ((muts && muts.moonCanopy) ? 0.55 : 1.0) * this.gravityScale;
    const angDecay = Math.exp(-3.2 * dt);
    const settledAngDecay = Math.exp(-6.5 * dt);

    const sqSpeed = sqVel.length();
    const useKaijuHit = isKaiju && sqSpeed >= 1.5;
    const sqRadius = useKaijuHit ? 1.95 : (sqState === 'RAGDOLL' ? 0.65 : 0.52);
    const sqCenterX = sqPos.x;
    const sqCenterY = sqPos.y + (useKaijuHit ? 0.7 : 0.35);
    const sqCenterZ = sqPos.z;
    const isFreeAir = sqState === 'AIRBORNE' || sqState === 'GLIDE';
    const bounds = getWorldBounds(this.world, 0.8, this._boundsScratch);

    const props = this.props;
    const count = props.length;
    let dominoHitsThisFrame = 0;

    for (let i = 0; i < count; i++) {
      const p = props[i];
      if (p.hitCooldown > 0) p.hitCooldown -= dt;

      const dxSq = p.pos.x - sqCenterX;
      const dzSq = p.pos.z - sqCenterZ;

      // Distance-cull idle sway & water bobbing for props far from the player (> 85m)
      if (p.hanging) {
        if (dxSq < IDLE_ANIM_RANGE && dxSq > -IDLE_ANIM_RANGE && dzSq < IDLE_ANIM_RANGE && dzSq > -IDLE_ANIM_RANGE) {
          p.mesh.rotation.z = Math.sin(this.time * 2.4 + p.swayPhase) * 0.08;
        }
      } else if (p.restingInWater && !p.awake) {
        if (dxSq < IDLE_ANIM_RANGE && dxSq > -IDLE_ANIM_RANGE && dzSq < IDLE_ANIM_RANGE && dzSq > -IDLE_ANIM_RANGE) {
          p.mesh.position.y = p.pos.y + Math.sin(this.time * 2.6 + p.swayPhase) * 0.045;
          p.mesh.rotation.z = Math.sin(this.time * 1.9 + p.swayPhase) * 0.07;
        }
      }

      // Fast axis-aligned broad-phase rejection before 3D squared distance
      if (p.hitCooldown <= 0) {
        const minD = p.radius + sqRadius;
        if (dxSq < minD && dxSq > -minD && dzSq < minD && dzSq > -minD) {
          const dy = p.pos.y - sqCenterY;
          const dSq = dxSq * dxSq + dy * dy + dzSq * dzSq;
          if (dSq < minD * minD) {
            const dist = Math.max(0.1, Math.sqrt(dSq));
            const nx = dxSq / dist;
            const nz = dzSq / dist;

            p.hanging = false;
            p.restingInWater = false;
            p.awake = true;
            p.hitCooldown = 0.45;
            this._smashedCount += 1;

            let awardLabel = p.label;
            let awardPoints = p.points;
            let isJuggle = false;
            const bounceBias = p.category === 'beachball' ? 1.35 : 1.0;

            // Playful midair bounce-juggle when landing onto a beach ball from free air!
            if (
              p.category === 'beachball' &&
              isFreeAir &&
              !squirrel.grounded &&
              sqVel.y < -1.0 &&
              sqPos.y > p.pos.y + 0.15
            ) {
              squirrel.velocity.y = Math.max(squirrel.velocity.y, 8.6);
              squirrel.canGlide = true;
              squirrel.airDashAvailable = true;
              awardLabel = 'BEACH BALL JUGGLE';
              awardPoints = 220;
              isJuggle = true;
            }

            if (useKaijuHit) {
              const kick = Math.max(12.5, sqSpeed * 1.45) * bounceBias;
              p.vel.set(nx * kick, (7.5 + Math.random() * 4.5) * bounceBias, nz * kick);
              p.angVel.set((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 22);
              awardLabel = `KAIJU ${awardLabel}`;
              awardPoints = Math.round(awardPoints * 1.25);
            } else {
              const kick = Math.max(8.5, sqSpeed * 1.15) * (sqState === 'RAGDOLL' ? 1.35 : 1.0) * bounceBias;
              p.vel.set(
                nx * kick + sqVel.x * 0.45,
                (4.5 + Math.min(8.0, sqSpeed * 0.35) + Math.random() * 2.5) * bounceBias,
                nz * kick + sqVel.z * 0.45
              );
              p.angVel.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 18);
            }

            this.tricks.addChaosBonus(awardLabel, awardPoints);
            if (isJuggle && typeof this.sound.playBounce === 'function') {
              this.sound.playBounce(1.35);
            } else {
              this.sound.playChaosPop();
            }
            this.world.spawnParticles(p.pos, p.category === 'feeder' ? 10 : 6, p.particleColor, 4.8, 0.38, 0.72);

            if (this.juice) {
              if (isJuggle) {
                this.juice.addScreenShake(0.16);
                this.juice.spawnComicText('BOOP!!', '#38e8ff');
              } else {
                const catStyle = this._categoryStyles.get(p.category);
                const isBigHit = sqSpeed > 13.5 || sqState === 'RAGDOLL' || Boolean(catStyle && catStyle.comicText);
                if (isBigHit) {
                  this.juice.triggerHitStop(0.04);
                  this.juice.addScreenShake(0.26);
                  if (catStyle && catStyle.comicText) {
                    this.juice.spawnComicText(catStyle.comicText, catStyle.comicColor);
                  }
                }
              }
            }

            this._emitPropSmashed(p, awardLabel, awardPoints);
          }
        }
      }

      if (!p.awake || p.hanging) continue;

      p.vel.y -= p.gravity * gravMult * dt;
      p.pos.addScaledVector(p.vel, dt);

      p.mesh.rotation.x += p.angVel.x * dt;
      p.mesh.rotation.y += p.angVel.y * dt;
      p.mesh.rotation.z += p.angVel.z * dt;

      // Surface-aware floor collision (bounces on patios, pool water, gazebo deck & ramps!)
      const surfaceY = this._getSurfaceY(p.pos.x, p.pos.z, p.pos.y + 0.65);
      const floorY = surfaceY + p.restOffset;
      let hitWater = null;

      if (p.pos.y < floorY) {
        const preImpactVy = p.vel.y;
        p.pos.y = floorY;

        hitWater = this._queryWater(p.pos.x, surfaceY, p.pos.z);
        if (hitWater && preImpactVy < -3.2 && this.juice && typeof this.juice.spawnWaterSplash === 'function') {
          const splashInt = THREE.MathUtils.clamp(0.28 + Math.abs(preImpactVy) * 0.045, 0.28, 0.85);
          this.juice.spawnWaterSplash(this.world, p.pos, hitWater.surfaceY, splashInt, hitWater);
        }

        p.vel.y = preImpactVy < -1.5 ? -preImpactVy * p.restitution : 0;
        const groundDrag = Math.exp(-p.drag * dt);
        p.vel.x *= groundDrag;
        p.vel.z *= groundDrag;
        p.angVel.multiplyScalar(p.vel.y === 0 ? settledAngDecay : angDecay);
      }

      if (p.pos.x > bounds.maxX) { p.pos.x = bounds.maxX; p.vel.x *= -0.65; }
      else if (p.pos.x < bounds.minX) { p.pos.x = bounds.minX; p.vel.x *= -0.65; }
      if (p.pos.z > bounds.maxZ) { p.pos.z = bounds.maxZ; p.vel.z *= -0.65; }
      else if (p.pos.z < bounds.minZ) { p.pos.z = bounds.minZ; p.vel.z *= -0.65; }

      p.mesh.position.copy(p.pos);

      // Prop-to-prop domino chain collisions for fast-moving projectiles (frame-budgeted!)
      const speedSq = p.vel.lengthSq();
      if (speedSq > 22.0 && dominoHitsThisFrame < MAX_DOMINO_HITS_PER_FRAME) {
        for (let j = 0; j < count; j++) {
          if (j === i) continue;
          const q = props[j];
          if (q.hitCooldown > 0) continue;

          const sumR = p.radius + q.radius;
          const qdx = q.pos.x - p.pos.x;
          if (qdx > sumR || qdx < -sumR) continue;
          const qdz = q.pos.z - p.pos.z;
          if (qdz > sumR || qdz < -sumR) continue;
          const qdy = q.pos.y - p.pos.y;
          const qdSq = qdx * qdx + qdy * qdy + qdz * qdz;
          if (qdSq < sumR * sumR) {
            const qDist = Math.max(0.1, Math.sqrt(qdSq));
            const transfer = Math.min(14.0, Math.sqrt(speedSq) * 0.72);
            q.hanging = false;
            q.restingInWater = false;
            q.awake = true;
            q.hitCooldown = 0.45;
            q.vel.set((qdx / qDist) * transfer, 4.2 + transfer * 0.35, (qdz / qDist) * transfer);
            q.angVel.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 16);
            dominoHitsThisFrame += 1;
            this._smashedCount += 1;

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

      if (p.pos.y <= floorY + 0.02 && speedSq < 0.08 && p.angVel.lengthSq() < 0.35) {
        p.vel.set(0, 0, 0);
        p.angVel.set(0, 0, 0);
        p.awake = false;
        p.restingInWater = Boolean(p.floats && (hitWater || this._queryWater(p.pos.x, surfaceY, p.pos.z)));
      }
    }
  }

  onReset() {
    this._dominoBonusCooldown = 0;
    this._smashedCount = 0;
    for (let i = 0; i < this.props.length; i++) {
      const p = this.props[i];
      p.pos.copy(p.homePos);
      p.vel.set(0, 0, 0);
      p.angVel.set(0, 0, 0);
      p.hanging = p.homeHanging;
      p.restingInWater = p.homeRestingInWater;
      p.awake = false;
      p.hitCooldown = 0;
      p.mesh.position.copy(p.homePos);
      p.mesh.rotation.set(0, p.homeRotY, 0);
    }
  }

  dispose() {
    for (let i = 0; i < this._unsubs.length; i++) this._unsubs[i]();
    this._unsubs.length = 0;

    const geos = new Set(this._sharedGeos);
    const mats = new Set();

    for (const m of this._matCache.values()) {
      if (m && !(m.userData && m.userData.sharedStyleAsset)) {
        mats.add(m);
      }
    }

    for (let i = 0; i < this.props.length; i++) {
      const mesh = this.props[i].mesh;
      if (this.scene) this.scene.remove(mesh);
      mesh.traverse((child) => {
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

    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();

    this._sharedGeos.length = 0;
    this._matCache.clear();
    this.props.length = 0;
  }
}
