import * as THREE from 'three';

const DEFAULT_SPLINE_CONFIG = {
  visionRange: 34.0,
  visionSpeedThreshold: 10.0,
  visionSpeedSpan: 7.5,
  visionSmoothRate: 8.0,
  decorWhooshRadius: 2.8,
  decorWhooshRadiusSq: 2.8 * 2.8,
  decorSpringK: 42.0,
  decorDamping: 4.8
};

const DECOR_VISUAL_RANGE_SQ = 88 * 88;
const TIKI_BULB_COLORS = [0xffbe0b, 0xff4d6d, 0x38e8ff, 0x48e5c2, 0xff6b35, 0xc77dff];
const PENNANT_COLORS = [0xff4d6d, 0xffbe0b, 0x38e8ff, 0x48e5c2, 0xff6b35];
const FROND_TUFT_COLORS = [0x3eb84c, 0x4fd153, 0x52c74c, 0x2a9d8f];

export class BoardwalkSplines {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;

    this.config = { ...DEFAULT_SPLINE_CONFIG };
    this.coasterSpeedScale = 1.0;

    this.splines = [];
    this.poles = [];
    this.hangingDecor = [];
    this.coasterCars = [];
    this.coasterProgress = 0;
    this.perimeterLoopSpline = null;
    this.ziplineSplines = [];
    this.festoonSplines = [];
    this.time = 0;

    this._nextSplineId = 0;
    this._rootObjects = [];
    this._matCache = new Map();
    this._sharedGeos = [];
    this._anyGlowActive = false;
    this._detailsBaked = false;

    this._coasterTiePlacements = [];
    this._bulbPlacements = [];
    this._frondTuftPlacements = [];

    this._vA = new THREE.Vector3();
    this._vB = new THREE.Vector3();
    this._vC = new THREE.Vector3();
    this._hitPoint = new THREE.Vector3();
    this._hitTangent = new THREE.Vector3();
    this._hitScratch = { spline: null, t: 0, point: this._hitPoint, tangent: this._hitTangent, dist: 0 };
    this._lookTarget = new THREE.Vector3();
    this._dummy = new THREE.Object3D();
    this._colorScratch = new THREE.Color();

    this._initSharedAssets();

    // Build Virginia Beach Boardwalk's asymmetric oceanfront grind network!
    this._buildAtlanticCycloneCoaster();
    this._buildCoastalZiplines();
    this._buildBoardwalkTikiFestoons();
    this._buildPalmCanopyBridges();
    this._buildSurfBillboardAndPierRails();

    this._buildInstancedDetails();
    this._populateSplineFlowAcorns();

    this._syncCoasterCars(0);
  }

  /* =========================================================================
   * TERRAIN & TREE HEIGHT HELPERS
   * ========================================================================= */
  _getTerrainY(x, z) {
    if (this.world && typeof this.world.getTerrainHeight === 'function') {
      return this.world.getTerrainHeight(x, z);
    }
    return 0;
  }

  _treeY(tree, frac) {
    const baseY = tree.baseY || 0;
    const topY = tree.topY !== undefined ? tree.topY : tree.height;
    return baseY + (topY - baseY) * frac;
  }

  /* =========================================================================
   * PUBLIC QUERY & EXTENSIBILITY API
   * ========================================================================= */
  getSplineById(id) {
    for (let i = 0; i < this.splines.length; i++) {
      if (this.splines[i].id === id) return this.splines[i];
    }
    return null;
  }

  getSplineByName(name) {
    for (let i = 0; i < this.splines.length; i++) {
      if (this.splines[i].name === name) return this.splines[i];
    }
    return null;
  }

  getSplinesByType(type) {
    return this.splines.filter((s) => s.type === type);
  }

  getStats() {
    return {
      splines: this.splines.length,
      poles: this.poles.length,
      hangingDecor: this.hangingDecor.length,
      coasterCars: this.coasterCars.length
    };
  }

  setVisionConfig(opts = {}) {
    if (Number.isFinite(opts.range)) this.config.visionRange = Math.max(5, opts.range);
    if (Number.isFinite(opts.speedThreshold)) this.config.visionSpeedThreshold = Math.max(0, opts.speedThreshold);
    if (Number.isFinite(opts.speedSpan)) this.config.visionSpeedSpan = Math.max(1, opts.speedSpan);
    if (Number.isFinite(opts.smoothRate)) this.config.visionSmoothRate = Math.max(1, opts.smoothRate);
  }

  setCoasterSpeed(mult = 1.0) {
    const n = Number(mult);
    if (Number.isFinite(n)) {
      this.coasterSpeedScale = THREE.MathUtils.clamp(n, 0, 3.0);
    }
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

  _cachedMat(color, roughness = 0.78, metalness = 0.08) {
    const key = `${color}_${roughness}_${metalness}`;
    let mat = this._matCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: false });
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
        metalness: 0.1,
        flatShading: false
      });
      this._matCache.set(key, mat);
    }
    return mat;
  }

  _initSharedAssets() {
    this._geoSupportUnit = this._trackGeo(new THREE.CylinderGeometry(0.3, 0.44, 1.0, 8));
    this._geoCollar = this._trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.34, 8));
    this._geoPennant = this._trackGeo(new THREE.ConeGeometry(0.24, 0.56, 3));
    this._geoRingBuoy = this._trackGeo(new THREE.TorusGeometry(0.28, 0.09, 6, 14));
    this._geoMiniBoard = this._trackGeo(new THREE.CapsuleGeometry(0.11, 0.52, 4, 8));
    this._geoLantern = this._trackGeo(new THREE.OctahedronGeometry(0.24, 0));
  }

  _queuePalmBridgeTufts(curve, length, radius, seed = 0) {
    if (this._detailsBaked) return;
    const count = Math.max(3, Math.round(length / 5.2));
    for (let k = 1; k < count; k++) {
      const t = THREE.MathUtils.clamp(k / count, 0.1, 0.9);
      const u = curve.getUtoTmapping(t);
      curve.getPoint(u, this._vA);
      curve.getTangent(u, this._vB).normalize();

      const side = (k + seed) % 2 === 0 ? 1 : -1;
      const pLen = Math.hypot(-this._vB.z, this._vB.x) || 1;
      const nx = (-this._vB.z / pLen) * side;
      const nz = (this._vB.x / pLen) * side;
      const sc = 0.58 + (k % 3) * 0.16;

      this._frondTuftPlacements.push({
        x: this._vA.x + nx * (radius + 0.38),
        y: this._vA.y - 0.1,
        z: this._vA.z + nz * (radius + 0.38),
        rx: (k * 0.5) % Math.PI,
        ry: (k * 1.3 + seed) % (Math.PI * 2),
        rz: (k * 0.4) % Math.PI,
        sx: sc * 1.25,
        sy: sc * 0.6,
        sz: sc * 1.15,
        color: FROND_TUFT_COLORS[(k + seed) % FROND_TUFT_COLORS.length]
      });
    }
  }

  _queueFestoonBulbs(spline, count, seed = 0) {
    if (this._detailsBaked) return;
    for (let k = 1; k < count; k++) {
      const t = k / count;
      spline.curve.getPointAt(t, this._vA);
      this._bulbPlacements.push({
        x: this._vA.x,
        y: this._vA.y - 0.18,
        z: this._vA.z,
        color: TIKI_BULB_COLORS[(k + seed) % TIKI_BULB_COLORS.length]
      });
    }
  }

  _addSpline(name, type, controlPoints, radius, color, tubularSegments = 48, closed = false, emissiveHex = 0xffbe0b) {
    const curve = new THREE.CatmullRomCurve3(controlPoints, closed, 'catmullrom', 0.42);
    if (closed) curve.arcLengthDivisions = 400;
    const length = curve.getLength();
    const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, 12, closed);

    if (type === 'branch' && !this._detailsBaked) {
      this._queuePalmBridgeTufts(curve, length, radius, this._nextSplineId);
    }

    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: (type === 'powerline' || type === 'clothesline') ? 0.42 : 0.85,
      metalness: type === 'powerline' ? 0.4 : 0.06,
      flatShading: false,
      emissive: new THREE.Color(emissiveHex),
      emissiveIntensity: 0
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this._addToScene(mesh);

    const sampleCount = Math.max(40, Math.round(length * 1.9));
    const samples = new Array(sampleCount + 1);
    const box = new THREE.Box3();
    for (let i = 0; i <= sampleCount; i++) {
      const t = i / sampleCount;
      const mappedT = curve.getUtoTmapping(t);
      const pos = curve.getPoint(mappedT);
      const tan = curve.getTangent(mappedT).normalize();
      samples[i] = { t, pos, tan };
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
    if (!cfg || !Array.isArray(cfg.controlPoints) || cfg.controlPoints.length < 2) return null;
    const spline = this._addSpline(
      cfg.name || 'BOARDWALK RAIL',
      cfg.type || 'rail',
      cfg.controlPoints,
      cfg.radius ?? 0.14,
      cfg.color ?? 0x38e8ff,
      cfg.tubularSegments ?? 48,
      Boolean(cfg.closed),
      cfg.emissiveHex ?? 0x38e8ff
    );

    if (cfg.addAcorns && this.world && typeof this.world.addGoldenAcorn === 'function') {
      const count = Math.max(1, Number(cfg.acornCount) || 3);
      for (let i = 1; i <= count; i++) {
        const pt = spline.curve.getPointAt(i / (count + 1)).clone();
        pt.y += 1.0;
        this.world.addGoldenAcorn(pt);
      }
    }
    return spline;
  }

  removeSpline(id) {
    const idx = this.splines.findIndex((s) => s.id === id);
    if (idx === -1) return false;
    const s = this.splines[idx];
    if (this.scene) this.scene.remove(s.mesh);
    if (s.mesh.geometry) s.mesh.geometry.dispose();
    if (s.material && !(s.material.userData && s.material.userData.sharedStyleAsset)) s.material.dispose();
    const rootIdx = this._rootObjects.indexOf(s.mesh);
    if (rootIdx !== -1) this._rootObjects.splice(rootIdx, 1);

    // Cleanly remove any hanging pennants/buoys/lanterns attached to this spline
    for (let i = this.hangingDecor.length - 1; i >= 0; i--) {
      const d = this.hangingDecor[i];
      if (d.splineId === s.id) {
        if (this.scene) this.scene.remove(d.pivot);
        const rIdx = this._rootObjects.indexOf(d.pivot);
        if (rIdx !== -1) this._rootObjects.splice(rIdx, 1);
        this.hangingDecor.splice(i, 1);
      }
    }

    const zIdx = this.ziplineSplines.indexOf(s);
    if (zIdx !== -1) this.ziplineSplines.splice(zIdx, 1);
    const fIdx = this.festoonSplines.indexOf(s);
    if (fIdx !== -1) this.festoonSplines.splice(fIdx, 1);
    if (this.perimeterLoopSpline === s) this.perimeterLoopSpline = null;

    this.splines.splice(idx, 1);
    return true;
  }

  /* =========================================================================
   * 1. OCEAN-CORKSCREWING "ATLANTIC CYCLONE" SHARK COASTER LOOP!
   * ========================================================================= */
  _buildAtlanticCycloneCoaster() {
    const cliffY = this._getTerrainY(96, -124);

    const trackPoints = [
      new THREE.Vector3(  64, 11.5,   -8), // Sweeping over Fishing Pier entrance
      new THREE.Vector3( 116, 17.5,  -22), // Mid-Pier Atlantic Airtime Hill
      new THREE.Vector3( 176, 21.5,  -26), // High Bank past the 165m Pier Pavilion!
      new THREE.Vector3( 186, 14.5,   24), // Deep-Ocean Surf Bank around the Pier Tip!
      new THREE.Vector3( 124, 18.8,   46), // Soaring back over the Giant Inflatable Orca!
      new THREE.Vector3(  66, 20.5,  108), // High Helix above SE Beach Volleyball Arena
      new THREE.Vector3(   0, 15.2,  136), // South Boardwalk Speed Run
      new THREE.Vector3( -74, 20.0,  126), // Swooping right past SW Pirate Ship Crow's Nest!
      new THREE.Vector3( -92, 19.5,   52), // Over the 3-Story Coastal Parking Garage Roof!
      new THREE.Vector3( -84, 17.5,   -8), // West Oceanfront Resort Strip Dip
      new THREE.Vector3( -94, 22.8,  -56), // High Bank over Boutique Hotel Rooftop Pool!
      new THREE.Vector3( -92, 19.8, -118), // Sweeping past NW Sunset Tiki Lounge
      new THREE.Vector3(  -6, 17.5, -138), // North Boardwalk Camelback
      new THREE.Vector3(  54, 24.5, -136), // Steep Climb up Cape Henry Granite Headland!
      new THREE.Vector3(  96, cliffY + 24.0, -124), // Dramatic Bank around Cape Henry Lighthouse!
      new THREE.Vector3( 104, 18.5,  -62)  // Coastal Dive back toward the Fishing Pier!
    ];

    this.perimeterLoopSpline = this._addSpline(
      'ATLANTIC CYCLONE COASTER',
      'powerline',
      trackPoints,
      0.24,
      0xffbe0b,
      320,
      true,
      0xffbe0b
    );

    const spinePts = trackPoints.map((p) => new THREE.Vector3(p.x, p.y - 0.55, p.z));
    const spineCurve = new THREE.CatmullRomCurve3(spinePts, true, 'catmullrom', 0.42);
    const spineMesh = new THREE.Mesh(
      new THREE.TubeGeometry(spineCurve, 240, 0.14, 8, true),
      this._glowMat(0xff4d6d, 0.55)
    );
    this._addToScene(spineMesh);

    // Queue 190 wooden track cross-ties (batched into 1 InstancedMesh!)
    const loopCurve = this.perimeterLoopSpline.curve;
    const tieCount = 190;
    for (let i = 0; i < tieCount; i++) {
      const mappedT = loopCurve.getUtoTmapping(i / tieCount);
      loopCurve.getPoint(mappedT, this._vA);
      loopCurve.getTangent(mappedT, this._vB);
      this._coasterTiePlacements.push({
        x: this._vA.x, y: this._vA.y - 0.28, z: this._vA.z,
        tx: this._vB.x, ty: this._vB.y, tz: this._vB.z
      });
    }

    // Terrain & Ocean-Floor Conforming Timber Coaster Support Columns (2 InstancedMeshes!)
    const supportMat = this._cachedMat(0x9c683b, 0.88, 0.04);
    const collarMat = this._glowMat(0x38e8ff, 0.85);
    const validSupports = [];

    for (let i = 0; i < 36; i++) {
      loopCurve.getPointAt(i / 36, this._vA);
      const px = this._vA.x;
      const py = this._vA.y;
      const pz = this._vA.z;

      // Keep the 165m Fishing Pier deck, Parking Garage roof & Hotel roof clear of support pillars!
      if (px > 24 && px < 192 && Math.abs(pz) < 12.5) continue;
      if (px < -80 && px > -108 && (Math.abs(pz - 48) < 15 || Math.abs(pz + 54) < 15)) continue;

      const gy = this._getTerrainY(px, pz);
      const h = Math.max(2.0, py - gy - 0.45);
      validSupports.push({ x: px, z: pz, baseY: gy, h });
      this.poles.push({ x: px, z: pz, baseY: gy, radius: 0.44, height: h, topY: gy + h });
    }

    if (validSupports.length > 0) {
      const colInst = new THREE.InstancedMesh(this._geoSupportUnit, supportMat, validSupports.length);
      colInst.castShadow = true;
      colInst.receiveShadow = true;
      const collarInst = new THREE.InstancedMesh(this._geoCollar, collarMat, validSupports.length);

      for (let i = 0; i < validSupports.length; i++) {
        const s = validSupports[i];
        this._dummy.rotation.set(0, 0, 0);

        this._dummy.position.set(s.x, s.baseY + s.h * 0.5 - 0.5, s.z);
        this._dummy.scale.set(1, s.h + 1.0, 1);
        this._dummy.updateMatrix();
        colInst.setMatrixAt(i, this._dummy.matrix);

        this._dummy.position.set(s.x, s.baseY + s.h - 0.25, s.z);
        this._dummy.scale.set(1, 1, 1);
        this._dummy.updateMatrix();
        collarInst.setMatrixAt(i, this._dummy.matrix);
      }

      colInst.instanceMatrix.needsUpdate = true;
      collarInst.instanceMatrix.needsUpdate = true;
      this._addToScene(colInst);
      this._addToScene(collarInst);
    }

    // Animated 3-Car Shark-Themed Boardwalk Coaster Train + Sweeping Cyan Headlamp!
    const sharkBlue = this._cachedMat(0x1982c4, 0.35, 0.22);
    const sharkBelly = this._cachedMat(0xf4f8ff, 0.45, 0.08);
    const neonTrim = this._glowMat(0xffbe0b, 1.0);
    const lampMat = this._glowMat(0x7ee8fa, 1.9);
    const bodyGeo = this._trackGeo(new THREE.BoxGeometry(1.38, 0.78, 2.25));
    const stripeGeo = this._trackGeo(new THREE.BoxGeometry(1.44, 0.2, 2.3));
    const finGeo = this._trackGeo(new THREE.ConeGeometry(0.28, 0.78, 4));
    const carSpacingT = 2.55 / Math.max(10, this.perimeterLoopSpline.length);

    for (let c = 0; c < 3; c++) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, sharkBlue);
      body.position.y = 0.65;
      body.castShadow = true;
      car.add(body);

      const stripe = new THREE.Mesh(stripeGeo, c === 0 ? neonTrim : sharkBelly);
      stripe.position.y = 0.88;
      car.add(stripe);

      const dorsal = new THREE.Mesh(finGeo, sharkBlue);
      dorsal.position.set(0, 1.32, -0.2);
      dorsal.rotation.x = -0.35;
      car.add(dorsal);

      if (c === 0) {
        const snout = new THREE.Mesh(new THREE.ConeGeometry(0.66, 0.95, 8), sharkBlue);
        snout.rotation.x = Math.PI / 2;
        snout.position.set(0, 0.65, 1.55);
        car.add(snout);

        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), lampMat);
        lamp.position.set(0, 0.72, 1.85);
        car.add(lamp);

        const headLight = new THREE.PointLight(0x7ee8fa, 18, 26, 1.4);
        headLight.position.set(0, 0.9, 2.2);
        car.add(headLight);
      }

      this._addToScene(car);
      this.coasterCars.push({ mesh: car, offsetT: -c * carSpacingT });
    }
  }

  /* =========================================================================
   * 2. COASTAL SKYLINE ZIPLINES (CLIFF → PIER, RESORT SKYBRIDGE, NEPTUNE!)
   * ========================================================================= */
  _hangPennantsAlongSpline(spline, count) {
    for (let k = 1; k < count; k++) {
      const mappedT = spline.curve.getUtoTmapping(k / count);
      spline.curve.getPoint(mappedT, this._vA);
      spline.curve.getTangent(mappedT, this._vB);
      const mat = this._cachedMat(PENNANT_COLORS[k % PENNANT_COLORS.length], 0.65, 0.05);

      const pivot = new THREE.Group();
      pivot.position.copy(this._vA);
      pivot.rotation.y = Math.atan2(this._vB.x, this._vB.z);

      const flag = new THREE.Mesh(this._geoPennant, mat);
      flag.rotation.x = Math.PI;
      flag.position.y = -0.32;
      pivot.add(flag);

      this._addToScene(pivot);
      this.hangingDecor.push({
        splineId: spline.id,
        pivot,
        x: this._vA.x,
        y: this._vA.y,
        z: this._vA.z,
        phase: k * 0.55,
        swingAngle: 0,
        swingVel: 0,
        whooshCooldown: 0
      });
    }
  }

  _buildCoastalZiplines() {
    const cliffY = this._getTerrainY(96, -124);

    const routes = [
      {
        name: 'LIGHTHOUSE-TO-PIER ZIPLINE',
        pts: [
          new THREE.Vector3( 96, cliffY + 19.6, -124),
          new THREE.Vector3(128, 21.5,           -76),
          new THREE.Vector3(156, 17.5,           -34),
          new THREE.Vector3(176, 15.2,            -4)
        ],
        pennants: 20
      },
      {
        name: 'NEPTUNE TRIDENT ZIPLINE',
        pts: [
          new THREE.Vector3(  3.8, 18.4,  0.4),
          new THREE.Vector3(-12.0, 14.2, -5.0),
          new THREE.Vector3(-28.0, 11.4,-10.0),
          new THREE.Vector3(-44.0,  9.2,-14.0)
        ],
        pennants: 12
      },
      {
        name: 'RESORT SKYBRIDGE ZIPLINE',
        pts: [
          new THREE.Vector3(-92, 15.6, -54),
          new THREE.Vector3(-93, 13.8,   0),
          new THREE.Vector3(-94, 13.4,  48),
          new THREE.Vector3(-84, 13.8,  88),
          new THREE.Vector3(-74, 15.4, 124)
        ],
        pennants: 22
      },
      {
        name: 'HOTEL-TO-NEPTUNE SKYBRIDGE',
        pts: [
          new THREE.Vector3(-86.0, 15.0, -54),
          new THREE.Vector3(-44.0, 13.8, -28),
          new THREE.Vector3( -2.8, 15.0,   0)
        ],
        pennants: 14
      }
    ];

    for (let i = 0; i < routes.length; i++) {
      const r = routes[i];
      const sp = this._addSpline(r.name, 'powerline', r.pts, 0.1, 0x2b3644, 72, false, 0x38e8ff);
      this.ziplineSplines.push(sp);
      this._hangPennantsAlongSpline(sp, r.pennants);
    }
  }

  /* =========================================================================
   * 3. BOARDWALK TIKI FESTOON STRING-LIGHTS (SWAYING BUOYS, BOARDS & LANTERNS)
   * ========================================================================= */
  _hangBeachDecorAlongSpline(spline, itemCount, offset = 0) {
    const buoyRed = this._cachedMat(0xff4d6d, 0.55);
    const boardColors = [0x38e8ff, 0xffbe0b, 0x48e5c2, 0xff6b35];

    for (let k = 1; k < itemCount; k++) {
      const mappedT = spline.curve.getUtoTmapping(k / itemCount);
      spline.curve.getPoint(mappedT, this._vA);
      spline.curve.getTangent(mappedT, this._vB);

      const pivot = new THREE.Group();
      pivot.position.copy(this._vA);
      pivot.rotation.y = Math.atan2(this._vB.x, this._vB.z);

      const style = (k + offset) % 3;
      if (style === 0) {
        const buoy = new THREE.Mesh(this._geoRingBuoy, buoyRed);
        buoy.position.y = -0.36;
        pivot.add(buoy);
      } else if (style === 1) {
        const board = new THREE.Mesh(
          this._geoMiniBoard,
          this._cachedMat(boardColors[(k + offset) % boardColors.length], 0.4)
        );
        board.scale.set(1.0, 1.0, 0.35);
        board.position.y = -0.44;
        pivot.add(board);
      } else {
        const lantern = new THREE.Mesh(
          this._geoLantern,
          this._glowMat(TIKI_BULB_COLORS[(k + offset) % TIKI_BULB_COLORS.length], 1.35)
        );
        lantern.position.y = -0.34;
        pivot.add(lantern);
      }

      this._addToScene(pivot);
      this.hangingDecor.push({
        splineId: spline.id,
        pivot,
        x: this._vA.x,
        y: this._vA.y,
        z: this._vA.z,
        phase: Math.random() * Math.PI * 2,
        swingAngle: 0,
        swingVel: 0,
        whooshCooldown: 0
      });
    }
  }

  _buildBoardwalkTikiFestoons() {
    const d = this.world.decks;
    const pairs = [
      [0, 4, 'SURF SHOP FESTOON'],
      [4, 1, 'BANDSHELL TIKI LINE'],
      [1, 2, 'BOARDWALK ARCADE LIGHTS'],
      [2, 3, 'OCEANFRONT CAFÉ LIGHTS'],
      [3, 0, 'NORTH BOARDWALK LIGHTS']
    ];

    for (let i = 0; i < pairs.length; i++) {
      const [iA, iB, label] = pairs[i];
      if (!d[iA] || !d[iB]) continue;

      const a = new THREE.Vector3(d[iA].x, d[iA].y, d[iA].z);
      const b = new THREE.Vector3(d[iB].x, d[iB].y, d[iB].z);
      const mid = a.clone().lerp(b, 0.5);
      mid.y -= 1.5;

      const sp = this._addSpline(label, 'clothesline', [a, mid, b], 0.09, 0x3b4450, 46, false, 0xffbe0b);
      this.festoonSplines.push(sp);
      this._queueFestoonBulbs(sp, 14, i * 2);
      this._hangBeachDecorAlongSpline(sp, 8, i);
    }

    // Long festive Pier Light Garland running from Neptune Promenade out to the Pavilion upper balcony!
    const pierFestoon = this._addSpline(
      'FISHING PIER LIGHT LINE',
      'clothesline',
      [
        new THREE.Vector3( 24.0,  7.6, -42),
        new THREE.Vector3( 64.0,  9.2, -16),
        new THREE.Vector3(112.0,  8.6,   0),
        new THREE.Vector3(170.2, 10.6,   0)
      ],
      0.095,
      0x3b4450,
      78,
      false,
      0xffbe0b
    );
    this.festoonSplines.push(pierFestoon);
    this._queueFestoonBulbs(pierFestoon, 24, 3);
    this._hangBeachDecorAlongSpline(pierFestoon, 12, 2);
  }

  /* =========================================================================
   * 4. PALM CANOPY ROPE & FROND BRIDGES (Terrain-Aware!)
   * ========================================================================= */
  _buildPalmCanopyBridges() {
    const t = this.world.trees;
    if (t.length < 10) return;

    const links = [
      [2, 3, 0.82, -1.6], [3, 4, 0.82, -1.6], [4, 5, 0.82, -1.6],
      [5, 6, 0.82, -1.6], [6, 7, 0.82, -1.6], [7, 2, 0.82, -1.6],
      [2, 0, 0.84, -1.8], [4, 0, 0.84, -1.8], [6, 0, 0.84, -1.8],
      [8, 9, 0.78, -1.8], [9, 10, 0.78, -1.8], [10, 11, 0.78, -1.8],
      [11, 1, 0.80, -1.5], [12, 11, 0.78, -1.8], [12, 13, 0.78, -1.8],
      [13, 14, 0.78, -1.8], [14, 15, 0.78, -1.8], [15, 16, 0.78, -1.8],
      [16, 17, 0.78, -1.8], [17, 18, 0.78, -1.8], [18, 19, 0.78, -1.8],
      [19, 8, 0.78, -1.8],
      [2, 9, 0.80, -1.7], [5, 15, 0.80, -1.7], [7, 18, 0.80, -1.7]
    ];

    // Connect extended North & South Boardwalk Boulevard palms (20..23)
    if (t.length >= 24) {
      links.push(
        [9, 20, 0.80, -1.6],
        [20, 21, 0.80, -1.6],
        [21, 10, 0.80, -1.6],
        [15, 22, 0.80, -1.6],
        [22, 23, 0.80, -1.6],
        [23, 14, 0.80, -1.6]
      );
    }

    for (let i = 0; i < links.length; i++) {
      const [iA, iB, hFrac, droop] = links[i];
      const a = t[iA];
      const b = t[iB];
      if (!a || !b) continue;

      const p0 = new THREE.Vector3(a.x, this._treeY(a, hFrac), a.z);
      const p3 = new THREE.Vector3(b.x, this._treeY(b, hFrac), b.z);
      this._vA.copy(p3).sub(p0);
      this._vB.set(-this._vA.z, 0, this._vA.x).normalize();

      const p1 = p0.clone().lerp(p3, 0.33).addScaledVector(this._vB, 1.4);
      p1.y += droop * 0.75;
      const p2 = p0.clone().lerp(p3, 0.67).addScaledVector(this._vB, -1.2);
      p2.y += droop;

      this._addSpline('PALM CANOPY ROPE', 'branch', [p0, p1, p2, p3], 0.24, 0xc8a46e, 42, false, 0x48e5c2);
    }
  }

  /* =========================================================================
   * 5. SURFBOARD BILLBOARDS, VOLLEYBALL NET & 160M TWIN FISHING PIER RAILS!
   * ========================================================================= */
  _buildSurfBillboardAndPierRails() {
    for (let i = 0; i < this.world.fences.length; i++) {
      const f = this.world.fences[i];
      const topY = (f.baseY || 0) + f.height + 0.18;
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
      this._addSpline('SURF RAIL GRIND', 'rail', [start, mid, end], 0.13, 0x38e8ff, 24, false, 0x38e8ff);
    }

    // Twin 160m Oceanfront Fishing Pier Handrails (grind straight out over the crashing Atlantic!)
    for (const sideZ of [-5.85, 5.85]) {
      this._addSpline(
        'FISHING PIER RAIL',
        'rail',
        [
          new THREE.Vector3( 30, 5.65, sideZ),
          new THREE.Vector3( 82, 5.65, sideZ),
          new THREE.Vector3(134, 5.65, sideZ),
          new THREE.Vector3(186, 5.65, sideZ)
        ],
        0.15,
        0xd9a870,
        88,
        false,
        0x38e8ff
      );
    }
  }

  /* =========================================================================
   * 6. BATCHED INSTANCED DETAILS (Coaster Ties, Tiki Bulbs, Palm Frond Tufts)
   * ========================================================================= */
  _buildInstancedDetails() {
    this._detailsBaked = true;

    if (this._coasterTiePlacements.length > 0) {
      const geo = this._trackGeo(new THREE.BoxGeometry(0.48, 0.56, 0.16));
      const mat = this._cachedMat(0xc98d52, 0.86, 0.04);
      const inst = new THREE.InstancedMesh(geo, mat, this._coasterTiePlacements.length);
      inst.castShadow = true;

      for (let i = 0; i < this._coasterTiePlacements.length; i++) {
        const p = this._coasterTiePlacements[i];
        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.scale.set(1, 1, 1);
        this._lookTarget.set(p.x + p.tx, p.y + p.ty, p.z + p.tz);
        this._dummy.lookAt(this._lookTarget);
        this._dummy.updateMatrix();
        inst.setMatrixAt(i, this._dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      this._addToScene(inst);
    }

    if (this._bulbPlacements.length > 0) {
      const geo = this._trackGeo(new THREE.SphereGeometry(0.15, 7, 6));
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const inst = new THREE.InstancedMesh(geo, mat, this._bulbPlacements.length);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.setScalar(1);

      for (let i = 0; i < this._bulbPlacements.length; i++) {
        const p = this._bulbPlacements[i];
        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.updateMatrix();
        inst.setMatrixAt(i, this._dummy.matrix);
        this._colorScratch.setHex(p.color);
        inst.setColorAt(i, this._colorScratch);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      this._addToScene(inst);
    }

    if (this._frondTuftPlacements.length > 0) {
      const geo = this._trackGeo(new THREE.DodecahedronGeometry(0.54, 0));
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, flatShading: true });
      const inst = new THREE.InstancedMesh(geo, mat, this._frondTuftPlacements.length);
      for (let i = 0; i < this._frondTuftPlacements.length; i++) {
        const p = this._frondTuftPlacements[i];
        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.rotation.set(p.rx, p.ry, p.rz);
        this._dummy.scale.set(p.sx, p.sy, p.sz);
        this._dummy.updateMatrix();
        inst.setMatrixAt(i, this._dummy.matrix);
        this._colorScratch.setHex(p.color);
        inst.setColorAt(i, this._colorScratch);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      this._addToScene(inst);
    }

    this._coasterTiePlacements.length = 0;
    this._bulbPlacements.length = 0;
    this._frondTuftPlacements.length = 0;
  }

  _populateSplineFlowAcorns() {
    for (let i = 0; i < this.splines.length; i++) {
      const s = this.splines[i];
      if (s === this.perimeterLoopSpline) {
        for (let k = 0; k < 24; k++) {
          const pt = s.curve.getPointAt(k / 24).clone();
          pt.y += 1.1;
          this.world.addGoldenAcorn(pt);
        }
      } else if (s.name === 'FISHING PIER RAIL') {
        for (const t of [0.18, 0.42, 0.66, 0.88]) {
          const pt = s.curve.getPointAt(t).clone();
          pt.y += 0.95;
          this.world.addGoldenAcorn(pt);
        }
      } else if (this.ziplineSplines.includes(s)) {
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

  _refineSampleHit(spline, sampleIdx, px, py, pz) {
    const samples = spline.samples;
    const count = samples.length;
    const center = samples[sampleIdx];

    let bestT = center.t;
    let bestDistSq =
      (px - center.pos.x) * (px - center.pos.x) +
      (py - center.pos.y) * (py - center.pos.y) +
      (pz - center.pos.z) * (pz - center.pos.z);

    this._hitPoint.copy(center.pos);
    this._hitTangent.copy(center.tan);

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
        this._hitPoint.set(cx, cy, cz);
        this._hitTangent.copy(center.tan).lerp(nb.tan, u);
        if (this._hitTangent.lengthSq() > 1e-8) this._hitTangent.normalize();
        else this._hitTangent.copy(center.tan);
      }
    }

    const hit = this._hitScratch;
    hit.spline = spline;
    hit.t = bestT;
    hit.dist = Math.sqrt(bestDistSq);
    return hit;
  }

  findNearestPoint(pos, maxDist = 2.0, excludeId = -1) {
    if (!pos) return null;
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
        if (dx > maxDist || dx < -maxDist) continue;
        const dz = pz - sp.z;
        if (dz > maxDist || dz < -maxDist) continue;
        const dy = py - sp.y;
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

  _syncCoasterCars(dt) {
    if (!this.perimeterLoopSpline || this.coasterCars.length === 0) return;

    const curve = this.perimeterLoopSpline.curve;
    if (dt > 0 && this.coasterSpeedScale > 0) {
      const headMapped = curve.getUtoTmapping(this.coasterProgress);
      curve.getTangent(headMapped, this._vB);
      const slopeBoost = THREE.MathUtils.clamp(1.0 - this._vB.y * 1.15, 0.68, 1.52);
      const baseLoopsPerSec = 32.0 / Math.max(10, this.perimeterLoopSpline.length);
      this.coasterProgress = (this.coasterProgress + dt * baseLoopsPerSec * slopeBoost * this.coasterSpeedScale) % 1.0;
    }

    for (let i = 0; i < this.coasterCars.length; i++) {
      const car = this.coasterCars[i];
      const t = (this.coasterProgress + car.offsetT + 1.0) % 1.0;
      const mappedT = curve.getUtoTmapping(t);
      curve.getPoint(mappedT, this._vA);
      curve.getTangent(mappedT, this._vB);

      car.mesh.position.copy(this._vA);
      this._lookTarget.copy(this._vA).add(this._vB);
      car.mesh.lookAt(this._lookTarget);

      // Subtle aerodynamic banking into coastal turns
      const aheadT = (mappedT + 0.008) % 1.0;
      curve.getTangent(aheadT, this._vC);
      const turnRate = this._vB.x * this._vC.z - this._vB.z * this._vC.x;
      car.mesh.rotateZ(THREE.MathUtils.clamp(turnRate * 12.0, -0.42, 0.42));
    }
  }

  update(dt, squirrelPos, speed, activeState) {
    this.time += dt;
    this._syncCoasterCars(dt);
    if (!squirrelPos) return;

    const sqX = squirrelPos.x;
    const sqY = squirrelPos.y;
    const sqZ = squirrelPos.z;
    const whooshRad = this.config.decorWhooshRadius;
    const whooshRadSq = this.config.decorWhooshRadiusSq;

    for (let i = 0; i < this.hangingDecor.length; i++) {
      const item = this.hangingDecor[i];
      if (item.whooshCooldown > 0) item.whooshCooldown -= dt;

      const dx = sqX - item.x;
      const dz = sqZ - item.z;
      const distSqXZ = dx * dx + dz * dz;
      const hasSwing = Math.abs(item.swingAngle) > 0.001 || Math.abs(item.swingVel) > 0.001;

      // Distance-cull distant hanging decor sway when resting beyond 88m
      if (distSqXZ > DECOR_VISUAL_RANGE_SQ && !hasSwing) continue;

      if (speed > 4.0 && item.whooshCooldown <= 0 && distSqXZ < whooshRadSq) {
        const dy = sqY - item.y;
        if (distSqXZ + dy * dy < whooshRadSq) {
          item.whooshCooldown = 0.25;
          const dir = (i % 2 === 0 ? 1 : -1) * (Math.random() < 0.5 ? 1 : -1);
          item.swingVel += dir * Math.min(18.0, 6.5 + speed * 0.55);
        }
      }

      if (hasSwing || Math.abs(item.swingVel) > 0.001) {
        const acc = -this.config.decorSpringK * item.swingAngle - this.config.decorDamping * item.swingVel;
        item.swingVel += acc * dt;
        item.swingAngle = THREE.MathUtils.clamp(item.swingAngle + item.swingVel * dt, -1.55, 1.55);
        if (Math.abs(item.swingAngle) <= 0.001 && Math.abs(item.swingVel) <= 0.001) {
          item.swingAngle = 0;
          item.swingVel = 0;
        }
      }

      const breeze = Math.sin(this.time * 3.4 + item.phase) * 0.24;
      item.pivot.rotation.z = breeze + item.swingAngle;
    }

    const highSpeedFactor = THREE.MathUtils.clamp(
      (speed - this.config.visionSpeedThreshold) / this.config.visionSpeedSpan,
      0,
      1
    );
    const stuntBoost = (activeState === 'GRIND' || activeState === 'WALLRUN' || activeState === 'GLIDE') ? 0.85 : 0;
    const visionStrength = Math.max(highSpeedFactor, stuntBoost);

    if (visionStrength <= 0.02 && !this._anyGlowActive) return;

    const range = this.config.visionRange;
    const rangeSq = range * range;
    const invRange = 1 / range;
    const smooth = Math.min(1, dt * this.config.visionSmoothRate);
    let anyResidualGlow = false;

    const splines = this.splines;
    for (let i = 0; i < splines.length; i++) {
      const s = splines[i];
      if (!s.material) continue;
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
          if (dx > range || dx < -range) continue;
          const dz = sqZ - sp.z;
          if (dz > range || dz < -range) continue;
          const dy = sqY - sp.y;
          const dSq = dx * dx + dy * dy + dz * dz;
          if (dSq < minDistSq) minDistSq = dSq;
        }
        if (minDistSq < rangeSq) {
          const proximity = THREE.MathUtils.clamp(1 - Math.sqrt(minDistSq) * invRange, 0, 1);
          targetGlow = visionStrength * proximity * 1.15;
        }
      }

      const nextGlow = s.material.emissiveIntensity + (targetGlow - s.material.emissiveIntensity) * smooth;
      s.material.emissiveIntensity = nextGlow < 0.004 && targetGlow === 0 ? 0 : nextGlow;
      if (s.material.emissiveIntensity > 0) anyResidualGlow = true;
    }

    const fences = this.world && this.world.fences;
    if (fences) {
      for (let i = 0; i < fences.length; i++) {
        const f = fences[i];
        if (!f.visionMat) continue;
        let targetGlow = 0;
        if (visionStrength > 0.02) {
          const maxD = range + f.halfZ;
          const dx = sqX - f.x;
          const dz = sqZ - f.z;
          if (Math.abs(dx) < maxD && Math.abs(dz) < maxD) {
            const dSq = dx * dx + dz * dz;
            if (dSq < maxD * maxD) {
              const proximity = THREE.MathUtils.clamp(1 - (Math.sqrt(dSq) - f.halfZ) * invRange, 0, 1);
              targetGlow = visionStrength * proximity * 1.05;
            }
          }
        }
        const nextGlow = f.visionMat.emissiveIntensity + (targetGlow - f.visionMat.emissiveIntensity) * smooth;
        f.visionMat.emissiveIntensity = nextGlow < 0.004 && targetGlow === 0 ? 0 : nextGlow;
        if (f.visionMat.emissiveIntensity > 0) anyResidualGlow = true;
      }
    }

    const bouncers = this.world && this.world.bouncers;
    if (bouncers) {
      for (let i = 0; i < bouncers.length; i++) {
        const b = bouncers[i];
        let targetGlow = 0;
        if (visionStrength > 0.02) {
          const dx = sqX - b.x;
          const dz = sqZ - b.z;
          if (Math.abs(dx) < range && Math.abs(dz) < range) {
            const dSq = dx * dx + dz * dz;
            if (dSq < rangeSq) {
              const proximity = THREE.MathUtils.clamp(1 - Math.sqrt(dSq) * invRange, 0, 1);
              targetGlow = visionStrength * proximity * 0.95;
            }
          }
        }
        const mats = b.visionMats;
        for (let j = 0; j < mats.length; j++) {
          const m = mats[j];
          const nextGlow = m.emissiveIntensity + (targetGlow - m.emissiveIntensity) * smooth;
          m.emissiveIntensity = nextGlow < 0.004 && targetGlow === 0 ? 0 : nextGlow;
          if (m.emissiveIntensity > 0) anyResidualGlow = true;
        }
      }
    }

    this._anyGlowActive = anyResidualGlow;
  }

  dispose() {
    const geos = new Set(this._sharedGeos);
    const mats = new Set();

    for (const m of this._matCache.values()) {
      if (m && !(m.userData && m.userData.sharedStyleAsset)) mats.add(m);
    }

    for (let i = 0; i < this._rootObjects.length; i++) {
      const obj = this._rootObjects[i];
      if (this.scene) this.scene.remove(obj);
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

    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();

    this._rootObjects.length = 0;
    this._sharedGeos.length = 0;
    this._matCache.clear();
    this._coasterTiePlacements.length = 0;
    this._bulbPlacements.length = 0;
    this._frondTuftPlacements.length = 0;
    this.splines.length = 0;
    this.poles.length = 0;
    this.hangingDecor.length = 0;
    this.coasterCars.length = 0;
    this.ziplineSplines.length = 0;
    this.festoonSplines.length = 0;
    this.perimeterLoopSpline = null;

    this._geoSupportUnit = null;
    this._geoCollar = null;
    this._geoPennant = null;
    this._geoRingBuoy = null;
    this._geoMiniBoard = null;
    this._geoLantern = null;
  }
}
