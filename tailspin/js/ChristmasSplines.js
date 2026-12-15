import * as THREE from 'three';

const SPLINE_CONFIG = {
  visionRange: 32.0,
  visionSpeedThreshold: 10.0,
  visionSpeedSpan: 7.5,
  visionSmoothRate: 8.0,
  decorWhooshRadius: 2.8,
  decorWhooshRadiusSq: 2.8 * 2.8,
  decorSpringK: 42.0,
  decorDamping: 4.8
};

const ORNAMENT_COLORS = [0xff4d6d, 0xffd166, 0x38e8ff, 0x4fd153, 0xc77dff, 0xff924c];
const GONDOLA_COLORS = [0xd62828, 0x1982c4, 0x2a9d8f, 0xffba08, 0x9b5de5];

export class ChristmasSplines {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;

    this.splines = [];
    this.poles = [];
    this.hangingDecor = [];
    this.skyrideGondolas = [];
    this.coasterCars = [];
    this.coasterProgress = 0;
    this.perimeterLoopSpline = null;
    this.skyrideSplines = [];
    this.garlandSplines = [];
    this.time = 0;

    this._nextSplineId = 0;
    this._rootObjects = [];
    this._matCache = new Map();
    this._sharedGeos = [];
    this._anyGlowActive = false;

    // Pre-allocated scratch math objects (zero allocations in 60 FPS loop)
    this._vA = new THREE.Vector3();
    this._vB = new THREE.Vector3();
    this._vC = new THREE.Vector3();
    this._lookTarget = new THREE.Vector3();

    this._initSharedAssets();

    // Build Christmas Town's multi-layered grind network!
    this._buildAlpenBlitzCoaster();
    this._buildSkyrideCableNetwork();
    this._buildTwinklingGarlandLines();
    this._buildSnowyPineCanopyBridges();
    this._buildCandyCaneFenceRails();
    this._populateSplineFlowAcorns();
  }

  _trackGeo(geo) {
    this._sharedGeos.push(geo);
    return geo;
  }

  _addToScene(obj) {
    this.scene.add(obj);
    this._rootObjects.push(obj);
    return obj;
  }

  _cachedMat(color, roughness = 0.72, metalness = 0.12) {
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

  _glowMat(color, intensity = 1.0) {
    const key = `glow_${color}_${intensity}`;
    let mat = this._matCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color,
        emissive: new THREE.Color(color),
        emissiveIntensity: intensity,
        roughness: 0.25,
        metalness: 0.12,
        flatShading: true
      });
      this._matCache.set(key, mat);
    }
    return mat;
  }

  _initSharedAssets() {
    this._geoOrnament = this._trackGeo(new THREE.DodecahedronGeometry(0.24, 0));
    this._geoStockingLeg = this._trackGeo(new THREE.BoxGeometry(0.14, 0.44, 0.22));
    this._geoStockingFoot = this._trackGeo(new THREE.BoxGeometry(0.14, 0.2, 0.36));
    this._geoStockingCuff = this._trackGeo(new THREE.BoxGeometry(0.18, 0.12, 0.26));
    this._geoStar = this._trackGeo(new THREE.OctahedronGeometry(0.26, 0));
    this._geoGondolaHanger = this._trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 5));
    this._geoGondolaCabin = this._trackGeo(new THREE.BoxGeometry(1.5, 1.35, 1.85));
    this._geoGondolaWindow = this._trackGeo(new THREE.BoxGeometry(1.56, 0.52, 1.25));
    this._geoGondolaRoof = this._trackGeo(new THREE.ConeGeometry(1.35, 0.55, 4));
    this._geoTowerCrossbar = this._trackGeo(new THREE.BoxGeometry(3.2, 0.32, 0.32));
    this._geoTowerLamp = this._trackGeo(new THREE.OctahedronGeometry(0.32, 0));
  }

  _addSpline(name, type, controlPoints, radius, color, tubularSegments = 52, closed = false, emissiveHex = 0xff5a00) {
    const curve = new THREE.CatmullRomCurve3(controlPoints, closed, 'catmullrom', 0.42);
    const length = curve.getLength();

    const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, 7, closed);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: (type === 'powerline' || type === 'clothesline') ? 0.38 : 0.82,
      metalness: type === 'powerline' ? 0.45 : 0.08,
      flatShading: true,
      emissive: new THREE.Color(emissiveHex),
      emissiveIntensity: 0
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this._addToScene(mesh);

    const sampleCount = Math.max(40, Math.round(length * 1.9));
    const samples = [];
    const box = new THREE.Box3();
    for (let i = 0; i <= sampleCount; i++) {
      const t = i / sampleCount;
      const pos = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      samples.push({ t, pos, tan });
      box.expandByPoint(pos);
    }

    const splineObj = {
      id: this._nextSplineId++,
      name,
      type,
      curve,
      length,
      radius,
      closed,
      samples,
      box,
      minX: box.min.x,
      maxX: box.max.x,
      minY: box.min.y,
      maxY: box.max.y,
      minZ: box.min.z,
      maxZ: box.max.z,
      mesh,
      material: mat
    };
    this.splines.push(splineObj);
    return splineObj;
  }

  addSpline(cfg) {
    if (!cfg || !Array.isArray(cfg.controlPoints) || cfg.controlPoints.length < 2) {
      return null;
    }
    return this._addSpline(
      cfg.name || 'HOLIDAY RAIL',
      cfg.type || 'rail',
      cfg.controlPoints,
      cfg.radius ?? 0.14,
      cfg.color ?? 0x38e8ff,
      cfg.tubularSegments ?? 48,
      Boolean(cfg.closed)
    );
  }

  removeSpline(id) {
    const idx = this.splines.findIndex((s) => s.id === id);
    if (idx === -1) return false;
    const s = this.splines[idx];
    this.scene.remove(s.mesh);
    if (s.mesh.geometry) s.mesh.geometry.dispose();
    if (s.material) s.material.dispose();
    const rootIdx = this._rootObjects.indexOf(s.mesh);
    if (rootIdx !== -1) this._rootObjects.splice(rootIdx, 1);
    this.splines.splice(idx, 1);
    return true;
  }

  getSplinesByType(type) {
    return this.splines.filter((s) => s.type === type);
  }

  /* =========================================================================
   * 1. "ALPEN-BLITZ" ILLUMINATED ALPINE COASTER LOOP (CLOSED PERIMETER LOOP)
   * ========================================================================= */
  _buildAlpenBlitzCoaster() {
    // Sweeping roller coaster circuit looping through the Coaster Station & around all 4 villages!
    const trackPoints = [
      new THREE.Vector3( 58,  6.4, -10), // Coaster Boarding Station
      new THREE.Vector3( 72, 13.5, -34), // Lift Hill ascent past Clocktower
      new THREE.Vector3( 76, 23.0, -64), // Alpine Summit Peak!
      new THREE.Vector3( 36, 17.5, -78), // North Ridge drop
      new THREE.Vector3(  0, 14.2, -76), // Swoop behind Santa's Workshop
      new THREE.Vector3(-42, 19.5, -74), // North-West Camelback
      new THREE.Vector3(-76, 21.5, -56), // Overlooking Holiday Ferris Wheel
      new THREE.Vector3(-80, 13.5, -16), // West Valley Dip
      new THREE.Vector3(-78, 17.0,  26), // Over Bavaria Village
      new THREE.Vector3(-68, 19.5,  66), // South-West Helix Bank
      new THREE.Vector3(-26, 14.0,  80), // South Promenade Speed Run
      new THREE.Vector3( 22, 17.5,  80), // South-East Airtime Hill
      new THREE.Vector3( 70, 20.5,  68), // Sweeping past Frostbite Drop Tower
      new THREE.Vector3( 76, 12.0,  26)  // Final Bank back into Coaster Station!
    ];

    this.perimeterLoopSpline = this._addSpline(
      'ALPEN-BLITZ COASTER',
      'powerline',
      trackPoints,
      0.24,
      0x29c7ff,
      260,
      true,
      0x38e8ff
    );

    // Secondary glowing gold spine rail tucked right beneath the main steel coaster track
    const spinePts = trackPoints.map((p) => new THREE.Vector3(p.x, p.y - 0.55, p.z));
    const spineCurve = new THREE.CatmullRomCurve3(spinePts, true, 'catmullrom', 0.42);
    const spineMesh = new THREE.Mesh(
      new THREE.TubeGeometry(spineCurve, 180, 0.14, 5, true),
      this._glowMat(0xffd166, 0.45)
    );
    this._addToScene(spineMesh);

    // Steel Coaster Support Columns + Base Footings (registered in this.poles!)
    const supportMat = this._cachedMat(0xdce6f0, 0.45, 0.6);
    const collarMat = this._glowMat(0xff4d6d, 0.75);
    const supportCount = 26;

    for (let i = 0; i < supportCount; i++) {
      const t = i / supportCount;
      const pt = this.perimeterLoopSpline.curve.getPointAt(t);

      // Keep the Coaster Station building footprint clean
      if (Math.hypot(pt.x - 58, pt.z + 10) < 9.5) continue;

      const h = Math.max(2.0, pt.y - 0.45);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, h, 7), supportMat);
      col.position.set(pt.x, h * 0.5, pt.z);
      col.castShadow = true;
      col.receiveShadow = true;
      this._addToScene(col);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.36, 7), collarMat);
      collar.position.set(pt.x, h - 0.25, pt.z);
      this._addToScene(collar);

      this.poles.push({ x: pt.x, z: pt.z, radius: 0.46, height: h });
    }

    // Animated 3-Car Illuminated Holiday Coaster Train zipping along the loop!
    const sledRed = this._cachedMat(0xd62828, 0.42, 0.25);
    const sledGold = this._glowMat(0xffd700, 0.9);
    const headlightMat = this._glowMat(0xfff5b8, 1.8);

    for (let c = 0; c < 3; c++) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.78, 2.2), sledRed);
      body.position.y = 0.65;
      body.castShadow = true;
      car.add(body);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.2, 2.28), sledGold);
      trim.position.y = 0.92;
      car.add(trim);

      if (c === 0) {
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.9, 5), sledRed);
        nose.rotation.x = Math.PI / 2;
        nose.position.set(0, 0.65, 1.5);
        car.add(nose);

        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), headlightMat);
        lamp.position.set(0, 0.72, 1.82);
        car.add(lamp);
      }

      this._addToScene(car);
      this.coasterCars.push({ mesh: car, offsetT: -c * 0.0065 });
    }
  }

  /* =========================================================================
   * 2. BUSCH GARDENS SKYRIDE CABLE-CAR NETWORK (WITH GLIDING GONDOLAS!)
   * ========================================================================= */
  _buildSkyrideTower(x, z, height) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const steelMat = this._cachedMat(0x364457, 0.5, 0.6);
    const lampMat = this._glowMat(0xffe066, 1.4);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, height, 7), steelMat);
    post.position.y = height * 0.5;
    post.castShadow = true;
    g.add(post);

    const crossbar = new THREE.Mesh(this._geoTowerCrossbar, steelMat);
    crossbar.position.y = height - 0.35;
    g.add(crossbar);

    for (const sx of [-1.45, 0, 1.45]) {
      const lamp = new THREE.Mesh(this._geoTowerLamp, lampMat);
      lamp.position.set(sx, height + 0.15, 0);
      g.add(lamp);
    }

    this._addToScene(g);
    this.poles.push({ x, z, radius: 0.44, height });
  }

  _buildSkyrideCableNetwork() {
    const routes = [
      {
        name: 'SKYRIDE CABLE (BAVARIA → STATION)',
        pts: [
          new THREE.Vector3(-54, 15.8,  20),
          new THREE.Vector3(-16, 14.0,  11),
          new THREE.Vector3( 22, 14.2,   0),
          new THREE.Vector3( 58, 15.8, -10)
        ]
      },
      {
        name: 'SKYRIDE CABLE (NORTH POLE → CAROUSEL)',
        pts: [
          new THREE.Vector3(  4, 16.0, -52),
          new THREE.Vector3( 16, 14.4, -24),
          new THREE.Vector3( 26, 14.4,   2),
          new THREE.Vector3( 34, 16.0,  24)
        ]
      },
      {
        name: 'SKYRIDE CABLE (FERRIS → FROSTBITE)',
        pts: [
          new THREE.Vector3(-46, 17.5, -34),
          new THREE.Vector3(-24, 15.4,  10),
          new THREE.Vector3( 14, 15.8,  34),
          new THREE.Vector3( 50, 17.5,  50)
        ]
      }
    ];

    const cableMat = this._cachedMat(0x28323e, 0.45, 0.55);
    const windowGlow = this._glowMat(0xfff1a8, 1.25);
    const snowMat = this._cachedMat(0xf2f8ff, 0.85, 0.02);

    for (let rIdx = 0; rIdx < routes.length; rIdx++) {
      const r = routes[rIdx];
      const first = r.pts[0];
      const last = r.pts[r.pts.length - 1];
      this._buildSkyrideTower(first.x, first.z, first.y);
      this._buildSkyrideTower(last.x, last.z, last.y);

      const spline = this._addSpline(r.name, 'powerline', r.pts, 0.11, 0x2c3642, 72, false, 0x38e8ff);
      this.skyrideSplines.push(spline);

      // Attach 3 slowly gliding illuminated Christmas Skyride Gondolas per route!
      for (let gIdx = 0; gIdx < 3; gIdx++) {
        const pivot = new THREE.Group();

        const hanger = new THREE.Mesh(this._geoGondolaHanger, cableMat);
        hanger.position.y = -0.68;
        pivot.add(hanger);

        const body = new THREE.Mesh(
          this._geoGondolaCabin,
          this._cachedMat(GONDOLA_COLORS[(rIdx * 3 + gIdx) % GONDOLA_COLORS.length], 0.5, 0.15)
        );
        body.position.y = -1.9;
        body.castShadow = true;
        pivot.add(body);

        const win = new THREE.Mesh(this._geoGondolaWindow, windowGlow);
        win.position.y = -1.78;
        pivot.add(win);

        const roof = new THREE.Mesh(this._geoGondolaRoof, snowMat);
        roof.position.y = -1.05;
        roof.rotation.y = Math.PI / 4;
        pivot.add(roof);

        this._addToScene(pivot);
        this.skyrideGondolas.push({
          spline,
          pivot,
          t: (gIdx + 0.5) / 3,
          dir: gIdx % 2 === 0 ? 1 : -1,
          speed: 0.032 + (rIdx % 2) * 0.008,
          phase: Math.random() * Math.PI * 2
        });
      }
    }
  }

  /* =========================================================================
   * 3. TWINKLING LIGHT-GARLAND FESTOONS (WITH SWAYING STOCKINGS & ORNAMENTS)
   * ========================================================================= */
  _hangHolidayDecorAlongSpline(spline, itemCount, colorOffset = 0) {
    const cuffMat = this._cachedMat(0xffffff, 0.85, 0.02);
    const stockingMat = this._cachedMat(0xd62828, 0.72, 0.04);

    for (let k = 1; k < itemCount; k++) {
      const t = k / itemCount;
      const pos = spline.curve.getPointAt(t);
      const tan = spline.curve.getTangentAt(t);

      const pivot = new THREE.Group();
      pivot.position.copy(pos);
      pivot.rotation.y = Math.atan2(tan.x, tan.z);

      const style = (k + colorOffset) % 3;
      if (style === 0) {
        // Glowing Christmas Ornament bulb
        const orb = new THREE.Mesh(
          this._geoOrnament,
          this._glowMat(ORNAMENT_COLORS[(k + colorOffset) % ORNAMENT_COLORS.length], 1.15)
        );
        orb.position.y = -0.34;
        pivot.add(orb);
      } else if (style === 1) {
        // Hanging Holiday Stocking with snowy white cuff
        const leg = new THREE.Mesh(this._geoStockingLeg, stockingMat);
        leg.position.y = -0.34;
        const foot = new THREE.Mesh(this._geoStockingFoot, stockingMat);
        foot.position.set(0, -0.5, 0.1);
        const cuff = new THREE.Mesh(this._geoStockingCuff, cuffMat);
        cuff.position.y = -0.14;
        pivot.add(leg, foot, cuff);
      } else {
        // Glowing Golden Star pendant
        const star = new THREE.Mesh(this._geoStar, this._glowMat(0xfff35c, 1.35));
        star.position.y = -0.36;
        pivot.add(star);
      }

      this._addToScene(pivot);
      this.hangingDecor.push({
        pivot,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        phase: Math.random() * Math.PI * 2,
        swingAngle: 0,
        swingVel: 0,
        whooshCooldown: 0
      });
    }
  }

  _buildTwinklingGarlandLines() {
    const d = this.world.decks;
    // Connect Santa's Workshop, Ferris Deck, Bavaria Chalets, Clocktower & Coaster Station!
    const pairs = [
      [0, 1, 'NORTH POLE GARLAND'],
      [1, 2, 'BAVARIA LIGHT STRING'],
      [2, 3, 'OKTOBERFEST GARLAND'],
      [3, 4, 'CHALET FESTOON LINE'],
      [0, 5, 'CLOCKTOWER LIGHT LINE'],
      [5, 6, 'STATION GARLAND LINE']
    ];

    for (let idx = 0; idx < pairs.length; idx++) {
      const [iA, iB, label] = pairs[idx];
      if (!d[iA] || !d[iB]) continue;

      const a = new THREE.Vector3(d[iA].x, d[iA].y, d[iA].z);
      const b = new THREE.Vector3(d[iB].x, d[iB].y, d[iB].z);
      const mid = a.clone().lerp(b, 0.5);
      mid.y -= 1.8;

      const spline = this._addSpline(label, 'clothesline', [a, mid, b], 0.11, 0x1f7a44, 46, false, 0xffd166);
      this.garlandSplines.push(spline);
      this._hangHolidayDecorAlongSpline(spline, 9, idx * 2);
    }

    // Bonus Low Holiday Light Archway Line across Central Plaza (Bavaria Chalet -> Grand Carousel)
    const plazaSpan = [
      new THREE.Vector3(-40, 8.6, 16),
      new THREE.Vector3(-12, 7.6, 26),
      new THREE.Vector3( 12, 7.8, 28),
      new THREE.Vector3( 34, 8.6, 24)
    ];
    const plazaLine = this._addSpline('PLAZA LIGHT GARLAND', 'clothesline', plazaSpan, 0.1, 0xffd166, 56, false, 0xffd166);
    this.garlandSplines.push(plazaLine);
    this._hangHolidayDecorAlongSpline(plazaLine, 12, 1);
  }

  /* =========================================================================
   * 4. SNOWY ALPINE PINE CANOPY BRIDGES (INCLUDING O' TANNENBAUM SPOKES!)
   * ========================================================================= */
  _buildSnowyPineCanopyBridges() {
    const t = this.world.trees;
    if (t.length < 8) return;

    // t[0] = O' Tannenbaum centerpiece; t[1..6] = inner ring; t[7..17] = outer woodland ring
    const links = [
      // Inner Alpine canopy loop
      [1, 2, 0.78, -1.6], [2, 3, 0.78, -1.6], [3, 4, 0.78, -1.6],
      [4, 5, 0.78, -1.6], [5, 6, 0.78, -1.6], [6, 1, 0.78, -1.6],
      // Direct frosted boughs into O' Tannenbaum!
      [1, 0, 0.80, -2.0], [3, 0, 0.80, -2.0], [5, 0, 0.80, -2.0],
      // Outer snowy woodland loop
      [7, 8, 0.72, -2.0], [8, 9, 0.72, -2.0], [9, 10, 0.72, -2.0],
      [10, 11, 0.72, -2.0], [11, 12, 0.72, -2.0], [12, 13, 0.72, -2.0],
      [13, 14, 0.72, -2.0], [14, 15, 0.72, -2.0], [15, 16, 0.72, -2.0],
      [16, 17, 0.72, -2.0], [17, 7, 0.72, -2.0],
      // Connecting spokes
      [1, 8, 0.76, -1.8], [2, 9, 0.76, -1.8], [4, 14, 0.76, -1.8], [6, 17, 0.76, -1.8]
    ];

    for (const [iA, iB, hFrac, droop] of links) {
      const a = t[iA];
      const b = t[iB];
      if (!a || !b) continue;

      const p0 = new THREE.Vector3(a.x, a.height * hFrac, a.z);
      const p3 = new THREE.Vector3(b.x, b.height * hFrac, b.z);
      const dir = p3.clone().sub(p0);
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();

      const p1 = p0.clone().lerp(p3, 0.33).addScaledVector(perp, 1.5);
      p1.y += droop * 0.75;
      const p2 = p0.clone().lerp(p3, 0.67).addScaledVector(perp, -1.2);
      p2.y += droop;

      this._addSpline('FROSTED PINE BOUGH', 'branch', [p0, p1, p2, p3], 0.3, 0xd8ecff, 42, false, 0x7ee8fa);
    }
  }

  /* =========================================================================
   * 5. CANDY-CANE FENCE TOP RAILS
   * ========================================================================= */
  _buildCandyCaneFenceRails() {
    for (const f of this.world.fences) {
      const topY = f.height + 0.18;
      const start = new THREE.Vector3(
        f.x - f.tangentPosZ.x * (f.halfZ - 0.15),
        topY,
        f.z - f.tangentPosZ.z * (f.halfZ - 0.15)
      );
      const mid = new THREE.Vector3(f.x, topY, f.z);
      const end = new THREE.Vector3(
        f.x + f.tangentPosZ.x * (f.halfZ - 0.15),
        topY,
        f.z + f.tangentPosZ.z * (f.halfZ - 0.15)
      );
      this._addSpline('CANDY-CANE RAIL GRIND', 'rail', [start, mid, end], 0.13, 0xff4d6d, 24, false, 0xff4d6d);
    }
  }

  _populateSplineFlowAcorns() {
    for (let i = 0; i < this.splines.length; i++) {
      const s = this.splines[i];
      if (s === this.perimeterLoopSpline) {
        for (let k = 0; k < 20; k++) {
          const pt = s.curve.getPointAt(k / 20).clone();
          pt.y += 1.1;
          this.world.addGoldenAcorn(pt);
        }
      } else if (this.skyrideSplines.includes(s)) {
        for (const t of [0.22, 0.5, 0.78]) {
          const pt = s.curve.getPointAt(t).clone();
          pt.y += 1.05;
          this.world.addGoldenAcorn(pt);
        }
      } else if (s.type === 'clothesline') {
        for (const t of [0.3, 0.5, 0.7]) {
          const pt = s.curve.getPointAt(t).clone();
          pt.y += 0.95;
          this.world.addGoldenAcorn(pt);
        }
      } else if (s.type === 'branch' && i % 2 === 0) {
        const pt = s.curve.getPointAt(0.5).clone();
        pt.y += 1.05;
        this.world.addGoldenAcorn(pt);
      } else if (s.type === 'rail') {
        const pt = s.curve.getPointAt(0.5).clone();
        pt.y += 0.95;
        this.world.addGoldenAcorn(pt);
      }
    }
  }

  /* =========================================================================
   * NEAREST SPLINE SNAP QUERY (Sub-segment precision + closed-loop seam wrap)
   * ========================================================================= */
  _refineSampleHit(spline, sampleIdx, px, py, pz) {
    const samples = spline.samples;
    const count = samples.length;
    const center = samples[sampleIdx];

    let bestT = center.t;
    let bestDistSq =
      (px - center.pos.x) * (px - center.pos.x) +
      (py - center.pos.y) * (py - center.pos.y) +
      (pz - center.pos.z) * (pz - center.pos.z);

    this._vA.copy(center.pos);
    this._vB.copy(center.tan);

    for (let dir = -1; dir <= 1; dir += 2) {
      let nIdx = sampleIdx + dir;
      if (spline.closed) {
        if (nIdx < 0) nIdx = count - 2;
        else if (nIdx >= count) nIdx = 1;
      } else if (nIdx < 0 || nIdx >= count) {
        continue;
      }

      const nb = samples[nIdx];
      const sx = nb.pos.x - center.pos.x;
      const sy = nb.pos.y - center.pos.y;
      const sz = nb.pos.z - center.pos.z;
      const segLenSq = sx * sx + sy * sy + sz * sz;
      if (segLenSq < 1e-6) continue;

      let u = ((px - center.pos.x) * sx + (py - center.pos.y) * sy + (pz - center.pos.z) * sz) / segLenSq;
      if (u <= 0) continue;
      if (u > 1) u = 1;

      const cx = center.pos.x + sx * u;
      const cy = center.pos.y + sy * u;
      const cz = center.pos.z + sz * u;
      const dSq = (px - cx) * (px - cx) + (py - cy) * (py - cy) + (pz - cz) * (pz - cz);

      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        let dt = nb.t - center.t;
        if (spline.closed) {
          if (dt > 0.5) dt -= 1.0;
          else if (dt < -0.5) dt += 1.0;
        }
        bestT = center.t + dt * u;
        if (spline.closed) {
          if (bestT >= 1.0) bestT -= 1.0;
          else if (bestT < 0.0) bestT += 1.0;
        }
        this._vA.set(cx, cy, cz);
        this._vB.copy(center.tan).lerp(nb.tan, u).normalize();
      }
    }

    return {
      spline,
      t: bestT,
      point: this._vA.clone(),
      tangent: this._vB.clone(),
      dist: Math.sqrt(bestDistSq)
    };
  }

  findNearestPoint(pos, maxDist = 2.0, excludeId = -1) {
    const px = pos.x;
    const py = pos.y;
    const pz = pos.z;

    let bestSpline = null;
    let bestSampleIdx = -1;
    let bestDistSq = maxDist * maxDist;

    const splines = this.splines;
    for (let i = 0; i < splines.length; i++) {
      const spline = splines[i];
      if (spline.id === excludeId) continue;

      if (
        px < spline.minX - maxDist || px > spline.maxX + maxDist ||
        py < spline.minY - maxDist || py > spline.maxY + maxDist ||
        pz < spline.minZ - maxDist || pz > spline.maxZ + maxDist
      ) {
        continue;
      }

      const samples = spline.samples;
      for (let j = 0; j < samples.length; j++) {
        const sp = samples[j].pos;
        const dx = px - sp.x;
        const dy = py - sp.y;
        const dz = pz - sp.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestSpline = spline;
          bestSampleIdx = j;
        }
      }
    }

    if (!bestSpline) return null;
    return this._refineSampleHit(bestSpline, bestSampleIdx, px, py, pz);
  }

  /* =========================================================================
   * PER-FRAME RIDE ANIMATION, DECOR PHYSICS & RUNNER'S VISION PROXIMITY GLOW
   * ========================================================================= */
  update(dt, squirrelPos, speed, activeState) {
    this.time += dt;

    // 1. Animate the 3-Car Alpen-Blitz Coaster Train around the closed loop!
    if (this.perimeterLoopSpline && this.coasterCars.length > 0) {
      this.coasterProgress = (this.coasterProgress + dt * 0.042) % 1.0;
      const curve = this.perimeterLoopSpline.curve;
      for (let i = 0; i < this.coasterCars.length; i++) {
        const car = this.coasterCars[i];
        const t = (this.coasterProgress + car.offsetT + 1.0) % 1.0;
        curve.getPointAt(t, this._vA);
        curve.getTangentAt(t, this._vB);
        car.mesh.position.copy(this._vA);
        this._lookTarget.copy(this._vA).add(this._vB);
        car.mesh.lookAt(this._lookTarget);
      }
    }

    // 2. Animate gliding Skyride Gondolas back & forth along their cables!
    for (let i = 0; i < this.skyrideGondolas.length; i++) {
      const g = this.skyrideGondolas[i];
      g.t += g.dir * g.speed * dt;
      if (g.t >= 0.94) { g.t = 0.94; g.dir = -1; }
      else if (g.t <= 0.06) { g.t = 0.06; g.dir = 1; }

      g.spline.curve.getPointAt(g.t, this._vA);
      g.spline.curve.getTangentAt(g.t, this._vB);
      g.pivot.position.copy(this._vA);
      g.pivot.rotation.y = Math.atan2(this._vB.x, this._vB.z);
      g.pivot.rotation.z = Math.sin(this.time * 1.9 + g.phase) * 0.08;
    }

    // 3. Breeze + slipstream spring sway on hanging garland stockings & ornaments
    const sqX = squirrelPos.x;
    const sqY = squirrelPos.y;
    const sqZ = squirrelPos.z;
    const whooshRadSq = SPLINE_CONFIG.decorWhooshRadiusSq;

    for (let i = 0; i < this.hangingDecor.length; i++) {
      const item = this.hangingDecor[i];
      if (item.whooshCooldown > 0) item.whooshCooldown -= dt;

      if (speed > 4.0 && item.whooshCooldown <= 0) {
        const dx = sqX - item.x;
        const dy = sqY - item.y;
        const dz = sqZ - item.z;
        if (dx * dx + dy * dy + dz * dz < whooshRadSq) {
          item.whooshCooldown = 0.25;
          const dir = (i % 2 === 0 ? 1 : -1) * (Math.random() < 0.5 ? 1 : -1);
          item.swingVel += dir * Math.min(18.0, 6.5 + speed * 0.55);
        }
      }

      if (Math.abs(item.swingAngle) > 0.001 || Math.abs(item.swingVel) > 0.001) {
        const acc = -SPLINE_CONFIG.decorSpringK * item.swingAngle - SPLINE_CONFIG.decorDamping * item.swingVel;
        item.swingVel += acc * dt;
        item.swingAngle = THREE.MathUtils.clamp(item.swingAngle + item.swingVel * dt, -1.55, 1.55);
      }

      const breeze = Math.sin(this.time * 3.0 + item.phase) * 0.2;
      item.pivot.rotation.z = breeze + item.swingAngle;
    }

    // 4. Mirror's Edge Runner's Vision Proximity Glow (zero allocations + idle early-out)
    const highSpeedFactor = THREE.MathUtils.clamp(
      (speed - SPLINE_CONFIG.visionSpeedThreshold) / SPLINE_CONFIG.visionSpeedSpan,
      0,
      1
    );
    const stuntBoost = (activeState === 'GRIND' || activeState === 'WALLRUN' || activeState === 'GLIDE') ? 0.85 : 0;
    const visionStrength = Math.max(highSpeedFactor, stuntBoost);

    if (visionStrength <= 0.02 && !this._anyGlowActive) return;

    const range = SPLINE_CONFIG.visionRange;
    const rangeSq = range * range;
    const smooth = Math.min(1, dt * SPLINE_CONFIG.visionSmoothRate);
    let anyResidualGlow = false;

    const splines = this.splines;
    for (let i = 0; i < splines.length; i++) {
      const s = splines[i];
      let targetGlow = 0;

      if (
        visionStrength > 0.02 &&
        sqX >= s.minX - range && sqX <= s.maxX + range &&
        sqY >= s.minY - range && sqY <= s.maxY + range &&
        sqZ >= s.minZ - range && sqZ <= s.maxZ + range
      ) {
        let minDistSq = rangeSq;
        const samples = s.samples;
        for (let j = 0; j < samples.length; j += 5) {
          const sp = samples[j].pos;
          const dx = sqX - sp.x;
          const dy = sqY - sp.y;
          const dz = sqZ - sp.z;
          const dSq = dx * dx + dy * dy + dz * dz;
          if (dSq < minDistSq) minDistSq = dSq;
        }
        if (minDistSq < rangeSq) {
          const proximity = THREE.MathUtils.clamp(1 - Math.sqrt(minDistSq) / range, 0, 1);
          targetGlow = visionStrength * proximity * 1.15;
        }
      }

      const nextGlow = s.material.emissiveIntensity + (targetGlow - s.material.emissiveIntensity) * smooth;
      s.material.emissiveIntensity = nextGlow < 0.004 && targetGlow === 0 ? 0 : nextGlow;
      if (s.material.emissiveIntensity > 0) anyResidualGlow = true;
    }

    const fences = this.world.fences;
    for (let i = 0; i < fences.length; i++) {
      const f = fences[i];
      if (!f.visionMat) continue;
      let targetGlow = 0;
      if (visionStrength > 0.02) {
        const d = Math.hypot(sqX - f.x, sqZ - f.z);
        const proximity = THREE.MathUtils.clamp(1 - (d - f.halfZ) / range, 0, 1);
        targetGlow = visionStrength * proximity * 1.05;
      }
      const nextGlow = f.visionMat.emissiveIntensity + (targetGlow - f.visionMat.emissiveIntensity) * smooth;
      f.visionMat.emissiveIntensity = nextGlow < 0.004 && targetGlow === 0 ? 0 : nextGlow;
      if (f.visionMat.emissiveIntensity > 0) anyResidualGlow = true;
    }

    const bouncers = this.world.bouncers;
    for (let i = 0; i < bouncers.length; i++) {
      const b = bouncers[i];
      let targetGlow = 0;
      if (visionStrength > 0.02) {
        const d = Math.hypot(sqX - b.x, sqZ - b.z);
        const proximity = THREE.MathUtils.clamp(1 - d / range, 0, 1);
        targetGlow = visionStrength * proximity * 0.95;
      }
      const mats = b.visionMats;
      for (let j = 0; j < mats.length; j++) {
        const m = mats[j];
        const nextGlow = m.emissiveIntensity + (targetGlow - m.emissiveIntensity) * smooth;
        m.emissiveIntensity = nextGlow < 0.004 && targetGlow === 0 ? 0 : nextGlow;
        if (m.emissiveIntensity > 0) anyResidualGlow = true;
      }
    }

    this._anyGlowActive = anyResidualGlow;
  }

  dispose() {
    const geos = new Set(this._sharedGeos);
    const mats = new Set(this._matCache.values());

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

    this._rootObjects.length = 0;
    this._sharedGeos.length = 0;
    this._matCache.clear();
    this.splines.length = 0;
    this.poles.length = 0;
    this.hangingDecor.length = 0;
    this.skyrideGondolas.length = 0;
    this.coasterCars.length = 0;
    this.skyrideSplines.length = 0;
    this.garlandSplines.length = 0;
    this.perimeterLoopSpline = null;
  }
}
