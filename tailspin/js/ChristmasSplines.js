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
const ORNAMENT_COLORS = [0xff4d6d, 0xffd166, 0x38e8ff, 0x4fd153, 0xc77dff, 0xff924c];
const GONDOLA_COLORS = [0xd62828, 0x1982c4, 0x2a9d8f, 0xffba08, 0x9b5de5];
const PINE_TUFT_COLORS = [0x1b6b3a, 0x1f7a44, 0x24824b, 0xe8f4ff, 0xd8ecff];

export class ChristmasSplines {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;

    this.config = { ...DEFAULT_SPLINE_CONFIG };
    this.coasterSpeedScale = 1.0;
    this.gondolaSpeedScale = 1.0;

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
    this._detailsBaked = false;

    // Deferred instanced detail placement queues (batched into minimal draw calls!)
    this._pineTuftPlacements = [];
    this._iciclePlacements = [];
    this._garlandBulbPlacements = [];
    this._coasterTiePlacements = [];

    // Pre-allocated scratch math & hit objects (zero allocations in 60 FPS loop)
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

    // Build Christmas Town's multi-layered Alpine Mountain grind network!
    this._buildAlpenBlitzCoaster();
    this._buildSkyrideCableNetwork();
    this._buildTwinklingGarlandLines();
    this._buildSnowyPineCanopyBridges();
    this._buildCandyCaneAndBridgeRails();

    // Batch all coaster cross-ties, frosted pine tufts, icicles & garland bulbs!
    this._buildInstancedHolidayDetails();
    this._populateSplineFlowAcorns();

    // Pose animated coaster cars & skyride gondolas cleanly on frame 0 (Title / Pause safe!)
    this._syncCoasterCars(0);
    this._syncSkyrideGondolas(0);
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
      skyrideGondolas: this.skyrideGondolas.length,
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

  setGondolaSpeed(mult = 1.0) {
    const n = Number(mult);
    if (Number.isFinite(n)) {
      this.gondolaSpeedScale = THREE.MathUtils.clamp(n, 0, 3.0);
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

  _cachedMat(color, roughness = 0.72, metalness = 0.12) {
    const key = `${color}_${roughness}_${metalness}`;
    let mat = this._matCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        flatShading: false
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
        flatShading: false
      });
      this._matCache.set(key, mat);
    }
    return mat;
  }

  _initSharedAssets() {
    this._geoOrnament = this._trackGeo(new THREE.SphereGeometry(0.24, 12, 10));
    this._geoStockingLeg = this._trackGeo(new THREE.BoxGeometry(0.14, 0.44, 0.22));
    this._geoStockingFoot = this._trackGeo(new THREE.BoxGeometry(0.14, 0.2, 0.36));
    this._geoStockingCuff = this._trackGeo(new THREE.BoxGeometry(0.18, 0.12, 0.26));
    this._geoStar = this._trackGeo(new THREE.OctahedronGeometry(0.26, 0));
    this._geoGondolaHanger = this._trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 8));
    this._geoGondolaCabin = this._trackGeo(new THREE.BoxGeometry(1.5, 1.35, 1.85));
    this._geoGondolaWindow = this._trackGeo(new THREE.BoxGeometry(1.56, 0.52, 1.25));
    this._geoGondolaRoof = this._trackGeo(new THREE.ConeGeometry(1.35, 0.55, 4));
    this._geoTowerCrossbar = this._trackGeo(new THREE.BoxGeometry(3.2, 0.32, 0.32));
    this._geoTowerLamp = this._trackGeo(new THREE.SphereGeometry(0.3, 10, 8));

    this._geoSupportUnit = this._trackGeo(new THREE.CylinderGeometry(0.32, 0.48, 1.0, 10));
    this._geoCollar = this._trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.36, 10));
    this._geoTowerPostUnit = this._trackGeo(new THREE.CylinderGeometry(0.28, 0.45, 1.0, 12));
  }

  _sculptOrganicBranch(geo, curve, tubularSegments, radialSegments, seed = 0) {
    const posAttr = geo.attributes.position;
    const ringStride = radialSegments + 1;

    for (let i = 0; i <= tubularSegments; i++) {
      const u = i / tubularSegments;
      curve.getPointAt(u, this._vA);

      const endDist = 2 * u - 1;
      const collar = 0.86 + 0.42 * endDist * endDist * endDist * endDist;

      for (let j = 0; j < ringStride; j++) {
        const idx = i * ringStride + j;
        const vx = posAttr.getX(idx) - this._vA.x;
        const vy = posAttr.getY(idx) - this._vA.y;
        const vz = posAttr.getZ(idx) - this._vA.z;

        const ang = (j / radialSegments) * Math.PI * 2;
        const gnarl = 1.0 + 0.1 * Math.sin(u * 21.0 + ang * 3.0 + seed) + 0.05 * Math.cos(u * 11.0 - ang * 2.0);
        const s = collar * gnarl;
        posAttr.setXYZ(idx, this._vA.x + vx * s, this._vA.y + vy * s, this._vA.z + vz * s);
      }
    }

    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
  }

  _queuePineBoughDetails(curve, length, radius, seed = 0) {
    if (this._detailsBaked) return;
    const count = Math.max(4, Math.round(length / 4.6));
    for (let k = 1; k < count; k++) {
      const t = THREE.MathUtils.clamp((k + ((k * 31 + seed) % 10) * 0.03 - 0.15) / count, 0.08, 0.92);
      const mappedT = curve.getUtoTmapping(t);
      curve.getPoint(mappedT, this._vA);
      curve.getTangent(mappedT, this._vB).normalize();
      const side = (k + seed) % 2 === 0 ? 1 : -1;

      const px = -this._vB.z * side;
      const pz = this._vB.x * side;
      const pLen = Math.hypot(px, pz) || 1;
      const nx = px / pLen;
      const nz = pz / pLen;

      const sc = 0.65 + (k % 4) * 0.16;
      this._pineTuftPlacements.push({
        x: this._vA.x + nx * (radius + 0.42),
        y: this._vA.y - 0.12 + (k % 2) * 0.14,
        z: this._vA.z + nz * (radius + 0.42),
        rx: (k * 0.6) % Math.PI,
        ry: (k * 1.4 + seed) % (Math.PI * 2),
        rz: (k * 0.5) % Math.PI,
        sx: sc * 1.18,
        sy: sc * 0.72,
        sz: sc * 1.08,
        color: PINE_TUFT_COLORS[(k + seed) % PINE_TUFT_COLORS.length]
      });

      if (k % 2 === 0) {
        this._iciclePlacements.push({
          x: this._vA.x + nx * (radius * 0.4),
          y: this._vA.y - radius - 0.34,
          z: this._vA.z + nz * (radius * 0.4),
          sx: 0.75 + (k % 3) * 0.15,
          sy: 0.7 + (k % 4) * 0.22,
          sz: 0.75 + (k % 3) * 0.15
        });
      }
    }
  }

  _queueGarlandFoliageAndBulbs(spline, count, seed = 0) {
    if (this._detailsBaked) return;
    for (let k = 1; k < count; k++) {
      spline.curve.getPointAt(k / count, this._vA);
      this._pineTuftPlacements.push({
        x: this._vA.x,
        y: this._vA.y - 0.04,
        z: this._vA.z,
        rx: k * 0.5,
        ry: k * 1.1,
        rz: k * 0.4,
        sx: 0.38,
        sy: 0.32,
        sz: 0.38,
        color: k % 4 === 0 ? 0xe8f4ff : 0x1f7a44
      });
      this._garlandBulbPlacements.push({
        x: this._vA.x,
        y: this._vA.y - 0.16,
        z: this._vA.z,
        color: ORNAMENT_COLORS[(k + seed) % ORNAMENT_COLORS.length]
      });
    }
  }

  _addSpline(name, type, controlPoints, radius, color, tubularSegments = 52, closed = false, emissiveHex = 0xff5a00) {
    const curve = new THREE.CatmullRomCurve3(controlPoints, closed, 'catmullrom', 0.42);
    if (closed) curve.arcLengthDivisions = 400;
    const length = curve.getLength();

    const radialSegments = type === 'branch' ? 14 : 12;
    const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, closed);

    if (type === 'branch') {
      this._sculptOrganicBranch(geo, curve, tubularSegments, radialSegments, this._nextSplineId);
      if (!this._detailsBaked) {
        this._queuePineBoughDetails(curve, length, radius, this._nextSplineId);
      }
    }

    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: (type === 'powerline' || type === 'clothesline') ? 0.38 : 0.82,
      metalness: type === 'powerline' ? 0.45 : 0.08,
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
    if (!cfg || !Array.isArray(cfg.controlPoints) || cfg.controlPoints.length < 2) {
      return null;
    }
    const spline = this._addSpline(
      cfg.name || 'HOLIDAY RAIL',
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
    if (s.material && !(s.material.userData && s.material.userData.sharedStyleAsset)) {
      s.material.dispose();
    }
    const rootIdx = this._rootObjects.indexOf(s.mesh);
    if (rootIdx !== -1) this._rootObjects.splice(rootIdx, 1);

    for (let i = this.skyrideGondolas.length - 1; i >= 0; i--) {
      if (this.skyrideGondolas[i].spline === s) {
        const piv = this.skyrideGondolas[i].pivot;
        if (this.scene) this.scene.remove(piv);
        const rIdx = this._rootObjects.indexOf(piv);
        if (rIdx !== -1) this._rootObjects.splice(rIdx, 1);
        this.skyrideGondolas.splice(i, 1);
      }
    }

    for (let i = this.hangingDecor.length - 1; i >= 0; i--) {
      const d = this.hangingDecor[i];
      if (d.splineId === s.id) {
        if (this.scene) this.scene.remove(d.pivot);
        const rIdx = this._rootObjects.indexOf(d.pivot);
        if (rIdx !== -1) this._rootObjects.splice(rIdx, 1);
        this.hangingDecor.splice(i, 1);
      }
    }

    const skyIdx = this.skyrideSplines.indexOf(s);
    if (skyIdx !== -1) this.skyrideSplines.splice(skyIdx, 1);
    const garIdx = this.garlandSplines.indexOf(s);
    if (garIdx !== -1) this.garlandSplines.splice(garIdx, 1);
    if (this.perimeterLoopSpline === s) this.perimeterLoopSpline = null;

    this.splines.splice(idx, 1);
    return true;
  }

  /* =========================================================================
   * 1. "ALPEN-BLITZ" MOUNTAIN-SPANNING ALPINE COASTER LOOP (WITH GORGE DIVE!)
   * ========================================================================= */
  _buildAlpenBlitzCoaster() {
    const trackPoints = [
      new THREE.Vector3(  58,  6.6,  -10), // Coaster Boarding Station
      new THREE.Vector3(  86, 15.8,  -46), // Lift Hill past Clocktower
      new THREE.Vector3( 116, 28.5,  -88), // NE Alpine Glacier Summit Peak!
      new THREE.Vector3(  56, 26.5, -114), // North Ridge High Bank
      new THREE.Vector3(   0, 29.2, -114), // Soaring above Olympic Ski-Jump Summit!
      new THREE.Vector3( -62, 26.0, -112), // North-West Mountain Camelback
      new THREE.Vector3(-112, 27.5, -100), // Sweeping around Gingerbread Bakery Mountain!
      new THREE.Vector3(-116, 18.5,  -28), // West Cliff Drop past Ferris Wheel
      new THREE.Vector3(-112, 19.5,   36), // Over West Bavarian Cliff Overlook
      new THREE.Vector3(-104, 18.2,  112), // High Bank past Frozen Igloo Palace!
      new THREE.Vector3( -52, 12.2,  116), // Diving into the Frozen Rhine Gorge!
      new THREE.Vector3( -14, 10.2,  114), // Skimming right above the Arched Stone Viaduct Bridge!
      new THREE.Vector3(  44, 14.5,  104), // Pulling up out of the Ice Canyon!
      new THREE.Vector3(  98, 22.8,   88), // High Helix past Frostbite Drop Tower
      new THREE.Vector3( 114, 19.8,   18), // Sweeping past East Glacier Ski Lodge!
      new THREE.Vector3(  84, 11.2,    4)  // Final Dive back into Coaster Station!
    ];

    this.perimeterLoopSpline = this._addSpline(
      'ALPEN-BLITZ COASTER',
      'powerline',
      trackPoints,
      0.24,
      0x29c7ff,
      300,
      true,
      0x38e8ff
    );

    // Secondary glowing gold spine rail tucked right beneath the main steel coaster track
    const spinePts = trackPoints.map((p) => new THREE.Vector3(p.x, p.y - 0.55, p.z));
    const spineCurve = new THREE.CatmullRomCurve3(spinePts, true, 'catmullrom', 0.42);
    const spineMesh = new THREE.Mesh(
      new THREE.TubeGeometry(spineCurve, 240, 0.14, 8, true),
      this._glowMat(0xffd166, 0.55)
    );
    this._addToScene(spineMesh);

    // Queue 180 track cross-ties linking main rail to lower spine (batched into 1 InstancedMesh!)
    const loopCurve = this.perimeterLoopSpline.curve;
    const tieCount = 180;
    for (let i = 0; i < tieCount; i++) {
      const mappedT = loopCurve.getUtoTmapping(i / tieCount);
      loopCurve.getPoint(mappedT, this._vA);
      loopCurve.getTangent(mappedT, this._vB);
      this._coasterTiePlacements.push({
        x: this._vA.x,
        y: this._vA.y - 0.28,
        z: this._vA.z,
        tx: this._vB.x,
        ty: this._vB.y,
        tz: this._vB.z
      });
    }

    // Terrain-Conforming Steel Coaster Support Columns & Glowing Collars (2 InstancedMeshes!)
    const supportMat = this._cachedMat(0xdce6f0, 0.45, 0.6);
    const collarMat = this._glowMat(0xff4d6d, 0.8);
    const supportCount = 34;
    const validSupports = [];

    for (let i = 0; i < supportCount; i++) {
      loopCurve.getPointAt(i / supportCount, this._vA);
      const px = this._vA.x;
      const py = this._vA.y;
      const pz = this._vA.z;

      // Keep Coaster Station, Rhine Bridge roadway & inner Holiday Express corridor clear!
      if (Math.hypot(px - 58, pz + 10) < 9.5) continue;
      if (Math.abs(px + 14) < 10 && Math.abs(pz - 114) < 18) continue;
      const radialDist = Math.hypot(px, pz);
      if (radialDist > 68.0 && radialDist < 74.5) continue;

      const gy = this._getTerrainY(px, pz);
      const h = Math.max(2.0, py - gy - 0.45);
      validSupports.push({ x: px, z: pz, baseY: gy, h });
      this.poles.push({ x: px, z: pz, baseY: gy, radius: 0.46, height: h, topY: gy + h });
    }

    if (validSupports.length > 0) {
      const colInst = new THREE.InstancedMesh(this._geoSupportUnit, supportMat, validSupports.length);
      colInst.castShadow = true;
      colInst.receiveShadow = true;

      const collarInst = new THREE.InstancedMesh(this._geoCollar, collarMat, validSupports.length);

      for (let i = 0; i < validSupports.length; i++) {
        const s = validSupports[i];
        this._dummy.rotation.set(0, 0, 0);

        this._dummy.position.set(s.x, s.baseY + s.h * 0.5 - 0.4, s.z);
        this._dummy.scale.set(1, s.h + 0.8, 1);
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

    // Animated 3-Car Illuminated Holiday Coaster Train + Sweeping Headlamp!
    const sledRed = this._cachedMat(0xd62828, 0.42, 0.25);
    const sledGold = this._glowMat(0xffd700, 0.95);
    const headlightMat = this._glowMat(0xfff5b8, 1.85);
    const bodyGeo = this._trackGeo(new THREE.BoxGeometry(1.35, 0.78, 2.2));
    const trimGeo = this._trackGeo(new THREE.BoxGeometry(1.44, 0.2, 2.28));
    const carSpacingT = 2.5 / Math.max(10, this.perimeterLoopSpline.length);

    for (let c = 0; c < 3; c++) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, sledRed);
      body.position.y = 0.65;
      body.castShadow = true;
      car.add(body);

      const trim = new THREE.Mesh(trimGeo, sledGold);
      trim.position.y = 0.92;
      car.add(trim);

      if (c === 0) {
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.9, 10), sledRed);
        nose.rotation.x = Math.PI / 2;
        nose.position.set(0, 0.65, 1.5);
        car.add(nose);

        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), headlightMat);
        lamp.position.set(0, 0.72, 1.82);
        car.add(lamp);

        const headLight = new THREE.PointLight(0xfff3b0, 18, 24, 1.4);
        headLight.position.set(0, 0.9, 2.2);
        car.add(headLight);
      }

      this._addToScene(car);
      this.coasterCars.push({ mesh: car, offsetT: -c * carSpacingT });
    }
  }

  /* =========================================================================
   * 2. BUSCH GARDENS SKYRIDE CABLE-CAR NETWORK (4 ROUTES + SUMMIT EXPRESS!)
   * ========================================================================= */
  _buildSkyrideCableNetwork() {
    const summitY = this._getTerrainY(0, -124);

    const routes = [
      {
        name: 'SKYRIDE CABLE (BAVARIA → STATION)',
        pts: [
          new THREE.Vector3(-54.0, 15.8,  20.0),
          new THREE.Vector3(-18.0, 14.0,  13.0),
          new THREE.Vector3( 18.0, 14.2,   5.5),
          new THREE.Vector3( 51.5, 15.8,  -1.0)
        ]
      },
      {
        name: 'SKYRIDE CABLE (NORTH POLE → CAROUSEL)',
        pts: [
          new THREE.Vector3( 11.5, 16.0, -48.0),
          new THREE.Vector3( 23.0, 14.4, -24.0),
          new THREE.Vector3( 34.0, 14.4,   0.0),
          new THREE.Vector3( 45.0, 16.0,  24.0)
        ]
      },
      {
        name: 'SKYRIDE CABLE (FERRIS → FROSTBITE)',
        pts: [
          new THREE.Vector3(-34.0, 17.5, -48.0),
          new THREE.Vector3(-16.0, 15.4, -12.0),
          new THREE.Vector3( 16.0, 15.8,  18.0),
          new THREE.Vector3( 44.0, 17.5,  44.0)
        ]
      },
      {
        name: 'ALPINE SUMMIT EXPRESS SKYRIDE',
        pts: [
          new THREE.Vector3( -12.0, 15.5,  -46.0),
          new THREE.Vector3( -12.0, 18.2,  -74.0),
          new THREE.Vector3( -11.0, 22.4, -100.0),
          new THREE.Vector3( -10.5, summitY + 11.0, -124.0)
        ]
      }
    ];

    const steelMat = this._cachedMat(0x364457, 0.5, 0.6);
    const towerLampMat = this._glowMat(0xffe066, 1.45);
    const cableMat = this._cachedMat(0x28323e, 0.45, 0.55);
    const windowGlow = this._glowMat(0xfff1a8, 1.3);
    const snowMat = this._cachedMat(0xf2f8ff, 0.85, 0.02);

    const towerSpecs = [];

    for (let rIdx = 0; rIdx < routes.length; rIdx++) {
      const r = routes[rIdx];
      const first = r.pts[0];
      const last = r.pts[r.pts.length - 1];
      const routeYaw = Math.atan2(last.x - first.x, last.z - first.z);

      const firstGy = this._getTerrainY(first.x, first.z);
      const lastGy = this._getTerrainY(last.x, last.z);
      const firstH = Math.max(4.0, first.y - firstGy);
      const lastH = Math.max(4.0, last.y - lastGy);

      towerSpecs.push(
        { x: first.x, z: first.z, baseY: firstGy, height: firstH, topY: first.y, yaw: routeYaw },
        { x: last.x, z: last.z, baseY: lastGy, height: lastH, topY: last.y, yaw: routeYaw }
      );
      this.poles.push(
        { x: first.x, z: first.z, baseY: firstGy, radius: 0.44, height: firstH, topY: first.y },
        { x: last.x, z: last.z, baseY: lastGy, radius: 0.44, height: lastH, topY: last.y }
      );

      const spline = this._addSpline(r.name, 'powerline', r.pts, 0.11, 0x2c3642, 72, false, 0x38e8ff);
      this.skyrideSplines.push(spline);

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

    if (towerSpecs.length > 0) {
      const tCount = towerSpecs.length;
      const postInst = new THREE.InstancedMesh(this._geoTowerPostUnit, steelMat, tCount);
      postInst.castShadow = true;
      postInst.receiveShadow = true;

      const crossInst = new THREE.InstancedMesh(this._geoTowerCrossbar, steelMat, tCount);
      const lampInst = new THREE.InstancedMesh(this._geoTowerLamp, towerLampMat, tCount * 3);
      let lampIdx = 0;

      for (let i = 0; i < tCount; i++) {
        const tw = towerSpecs[i];

        this._dummy.position.set(tw.x, tw.baseY + tw.height * 0.5 - 0.4, tw.z);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(1, tw.height + 0.8, 1);
        this._dummy.updateMatrix();
        postInst.setMatrixAt(i, this._dummy.matrix);

        this._dummy.position.set(tw.x, tw.topY - 0.35, tw.z);
        this._dummy.rotation.set(0, tw.yaw, 0);
        this._dummy.scale.set(1, 1, 1);
        this._dummy.updateMatrix();
        crossInst.setMatrixAt(i, this._dummy.matrix);

        const cosY = Math.cos(tw.yaw);
        const sinY = Math.sin(tw.yaw);
        this._dummy.rotation.set(0, 0, 0);
        for (const sx of [-1.45, 0, 1.45]) {
          this._dummy.position.set(tw.x + cosY * sx, tw.topY + 0.15, tw.z - sinY * sx);
          this._dummy.updateMatrix();
          lampInst.setMatrixAt(lampIdx++, this._dummy.matrix);
        }
      }

      postInst.instanceMatrix.needsUpdate = true;
      crossInst.instanceMatrix.needsUpdate = true;
      lampInst.instanceMatrix.needsUpdate = true;
      this._addToScene(postInst);
      this._addToScene(crossInst);
      this._addToScene(lampInst);
    }
  }

  /* =========================================================================
   * 3. TWINKLING LIGHT-GARLAND FESTOONS (WITH MOUNTAIN & SKI LODGE LINES!)
   * ========================================================================= */
  _hangHolidayDecorAlongSpline(spline, itemCount, colorOffset = 0) {
    const cuffMat = this._cachedMat(0xffffff, 0.85, 0.02);
    const stockingMat = this._cachedMat(0xd62828, 0.72, 0.04);

    for (let k = 1; k < itemCount; k++) {
      const mappedT = spline.curve.getUtoTmapping(k / itemCount);
      spline.curve.getPoint(mappedT, this._vA);
      spline.curve.getTangent(mappedT, this._vB);

      const pivot = new THREE.Group();
      pivot.position.copy(this._vA);
      pivot.rotation.y = Math.atan2(this._vB.x, this._vB.z);

      const style = (k + colorOffset) % 3;
      if (style === 0) {
        const orb = new THREE.Mesh(
          this._geoOrnament,
          this._glowMat(ORNAMENT_COLORS[(k + colorOffset) % ORNAMENT_COLORS.length], 1.2)
        );
        orb.position.y = -0.34;
        pivot.add(orb);
      } else if (style === 1) {
        const leg = new THREE.Mesh(this._geoStockingLeg, stockingMat);
        leg.position.y = -0.34;
        const foot = new THREE.Mesh(this._geoStockingFoot, stockingMat);
        foot.position.set(0, -0.5, 0.1);
        const cuff = new THREE.Mesh(this._geoStockingCuff, cuffMat);
        cuff.position.y = -0.14;
        pivot.add(leg, foot, cuff);
      } else {
        const star = new THREE.Mesh(this._geoStar, this._glowMat(0xfff35c, 1.4));
        star.position.y = -0.36;
        pivot.add(star);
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

  _buildTwinklingGarlandLines() {
    const d = this.world.decks;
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

      const spline = this._addSpline(label, 'clothesline', [a, mid, b], 0.11, 0x1a6838, 46, false, 0xffd166);
      this.garlandSplines.push(spline);
      this._queueGarlandFoliageAndBulbs(spline, 14, idx * 3);
      this._hangHolidayDecorAlongSpline(spline, 9, idx * 2);
    }

    const plazaSpan = [
      new THREE.Vector3(-40, 8.6, 16),
      new THREE.Vector3(-12, 7.6, 26),
      new THREE.Vector3( 12, 7.8, 28),
      new THREE.Vector3( 34, 8.6, 24)
    ];
    const plazaLine = this._addSpline('PLAZA LIGHT GARLAND', 'clothesline', plazaSpan, 0.1, 0x1f7a44, 56, false, 0xffd166);
    this.garlandSplines.push(plazaLine);
    this._queueGarlandFoliageAndBulbs(plazaLine, 20, 2);
    this._hangHolidayDecorAlongSpline(plazaLine, 12, 1);

    // Sculpted Outer Alpine Mountain Garlands (Gingerbread Ridge, Frozen Igloo & East Ski Lodge!)
    if (this.world.landmarks) {
      const gb = this.world.landmarks.gingerbreadHouse;
      if (gb) {
        const gbY = this._getTerrainY(gb.x, gb.z);
        const gbLine = this._addSpline(
          'GINGERBREAD GARLAND',
          'clothesline',
          [
            new THREE.Vector3(gb.x, gbY + 9.2, gb.z),
            new THREE.Vector3(gb.x + 12, gbY + 11.2, gb.z + 10),
            new THREE.Vector3(-112, 27.5, -100)
          ],
          0.1,
          0x1f7a44,
          44,
          false,
          0xffd166
        );
        this.garlandSplines.push(gbLine);
        this._queueGarlandFoliageAndBulbs(gbLine, 12, 4);
        this._hangHolidayDecorAlongSpline(gbLine, 7, 3);
      }

      const igloo = this.world.landmarks.iglooPavilion;
      if (igloo) {
        const igY = this._getTerrainY(igloo.x, igloo.z);
        const iglooLine = this._addSpline(
          'IGLOO FROST GARLAND',
          'clothesline',
          [
            new THREE.Vector3(igloo.x, igY + 8.0, igloo.z),
            new THREE.Vector3(igloo.x + 12, igY + 11.5, igloo.z - 12),
            new THREE.Vector3(-104, 18.2, 112)
          ],
          0.1,
          0x1f7a44,
          44,
          false,
          0x7ee8fa
        );
        this.garlandSplines.push(iglooLine);
        this._queueGarlandFoliageAndBulbs(iglooLine, 12, 5);
        this._hangHolidayDecorAlongSpline(iglooLine, 7, 4);
      }

      const lodge = this.world.landmarks.skiLodge;
      if (lodge) {
        const lgY = this._getTerrainY(lodge.x, lodge.z);
        const lodgeLine = this._addSpline(
          'SKI LODGE SLALOM GARLAND',
          'clothesline',
          [
            new THREE.Vector3(lodge.x - 4, lgY + 9.0, lodge.z),
            new THREE.Vector3(96, lgY + 3.2, 6),
            new THREE.Vector3(58, 6.6, -10)
          ],
          0.11,
          0x1f7a44,
          56,
          false,
          0xffd166
        );
        this.garlandSplines.push(lodgeLine);
        this._queueGarlandFoliageAndBulbs(lodgeLine, 18, 1);
        this._hangHolidayDecorAlongSpline(lodgeLine, 10, 2);
      }
    }
  }

  /* =========================================================================
   * 4. ORGANIC SNOW-LADEN ALPINE PINE CANOPY BRIDGES (Terrain-Aware!)
   * ========================================================================= */
  _buildSnowyPineCanopyBridges() {
    const t = this.world.trees;
    if (t.length < 8) return;

    const links = [
      [1, 2, 0.78, -1.6], [2, 3, 0.78, -1.6], [3, 4, 0.78, -1.6],
      [4, 5, 0.78, -1.6], [5, 6, 0.78, -1.6], [6, 1, 0.78, -1.6],
      [1, 0, 0.80, -2.0], [3, 0, 0.80, -2.0], [5, 0, 0.80, -2.0],
      [7, 8, 0.72, -2.0], [8, 9, 0.72, -2.0], [9, 10, 0.72, -2.0],
      [10, 11, 0.72, -2.0], [11, 12, 0.72, -2.0], [12, 13, 0.72, -2.0],
      [13, 14, 0.72, -2.0], [14, 15, 0.72, -2.0], [15, 16, 0.72, -2.0],
      [16, 17, 0.72, -2.0], [17, 7, 0.72, -2.0],
      [1, 8, 0.76, -1.8], [2, 9, 0.76, -1.8], [4, 14, 0.76, -1.8], [6, 17, 0.76, -1.8]
    ];

    // Connect every outer mountain pine (18+) to its nearest outer-ring neighbor!
    const ringEnd = Math.min(18, t.length);
    if (t.length > 18) {
      for (let i = 18; i < t.length; i++) {
        let bestIdx = 7;
        let bestDistSq = Infinity;
        for (let j = 7; j < ringEnd; j++) {
          const dx = t[i].x - t[j].x;
          const dz = t[i].z - t[j].z;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = j;
          }
        }
        links.push([i, bestIdx, 0.74, -1.8]);
      }
      // Also link the twin North Pole Summit flanking pines (trees[22] & trees[23])!
      if (t.length >= 24) {
        links.push([22, 23, 0.72, -2.2]);
      }
    }

    for (const [iA, iB, hFrac, droop] of links) {
      const a = t[iA];
      const b = t[iB];
      if (!a || !b) continue;

      const p0 = new THREE.Vector3(a.x, this._treeY(a, hFrac), a.z);
      const p3 = new THREE.Vector3(b.x, this._treeY(b, hFrac), b.z);
      this._vA.copy(p3).sub(p0);
      this._vB.set(-this._vA.z, 0, this._vA.x).normalize();

      const p1 = p0.clone().lerp(p3, 0.33).addScaledVector(this._vB, 1.5);
      p1.y += droop * 0.75;
      const p2 = p0.clone().lerp(p3, 0.67).addScaledVector(this._vB, -1.2);
      p2.y += droop;

      this._addSpline('FROSTED PINE BOUGH', 'branch', [p0, p1, p2, p3], 0.31, 0x5c3c26, 44, false, 0x7ee8fa);
    }
  }

  /* =========================================================================
   * 5. CANDY-CANE FENCE RAILS & GRAND ARCHED RHINE BRIDGE PARAPET RAILS!
   * ========================================================================= */
  _buildCandyCaneAndBridgeRails() {
    for (const f of this.world.fences) {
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
      this._addSpline('CANDY-CANE RAIL GRIND', 'rail', [start, mid, end], 0.13, 0xff4d6d, 24, false, 0xff4d6d);
    }

    // Grindable Snow-Capped Parapet Rails along BOTH sides of the Grand Arched Rhine Bridge!
    const bx = -14;
    const bz = 114;
    const bridgeYaw = Math.atan2(0.16, 1);
    const cosB = Math.cos(bridgeYaw);
    const sinB = Math.sin(bridgeYaw);
    const toBridge = (lx, ly, lz) => new THREE.Vector3(
      bx + lx * cosB + lz * sinB,
      ly,
      bz - lx * sinB + lz * cosB
    );

    for (const sideX of [-3.9, 3.9]) {
      this._addSpline(
        'RHINE BRIDGE RAIL',
        'rail',
        [
          toBridge(sideX, 2.38, -15.6),
          toBridge(sideX, 2.38, 0),
          toBridge(sideX, 2.38, 15.6)
        ],
        0.15,
        0x7ee8fa,
        28,
        false,
        0x38e8ff
      );
    }
  }

  /* =========================================================================
   * 6. SINGLE-DRAW-CALL BATCHED HOLIDAY DETAILS (Ties, Pine Tufts, Icicles, Bulbs)
   * ========================================================================= */
  _buildInstancedHolidayDetails() {
    this._detailsBaked = true;

    if (this._coasterTiePlacements.length > 0) {
      const geo = this._trackGeo(new THREE.BoxGeometry(0.46, 0.56, 0.15));
      const mat = this._cachedMat(0xb8d4eb, 0.42, 0.55);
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

    if (this._pineTuftPlacements.length > 0) {
      const geo = this._trackGeo(new THREE.DodecahedronGeometry(0.58, 0));
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.84,
        flatShading: true
      });
      const inst = new THREE.InstancedMesh(geo, mat, this._pineTuftPlacements.length);
      inst.castShadow = true;

      for (let i = 0; i < this._pineTuftPlacements.length; i++) {
        const p = this._pineTuftPlacements[i];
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

    if (this._iciclePlacements.length > 0) {
      const geo = this._trackGeo(new THREE.ConeGeometry(0.11, 0.72, 5));
      geo.rotateX(Math.PI);
      const mat = this._glowMat(0x9be7ff, 0.65);
      const inst = new THREE.InstancedMesh(geo, mat, this._iciclePlacements.length);

      for (let i = 0; i < this._iciclePlacements.length; i++) {
        const p = this._iciclePlacements[i];
        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.rotation.set(0, i * 0.9, 0);
        this._dummy.scale.set(p.sx, p.sy, p.sz);
        this._dummy.updateMatrix();
        inst.setMatrixAt(i, this._dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      this._addToScene(inst);
    }

    if (this._garlandBulbPlacements.length > 0) {
      const geo = this._trackGeo(new THREE.SphereGeometry(0.14, 7, 6));
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const inst = new THREE.InstancedMesh(geo, mat, this._garlandBulbPlacements.length);

      for (let i = 0; i < this._garlandBulbPlacements.length; i++) {
        const p = this._garlandBulbPlacements[i];
        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.setScalar(1);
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
    this._pineTuftPlacements.length = 0;
    this._iciclePlacements.length = 0;
    this._garlandBulbPlacements.length = 0;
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
      const baseLoopsPerSec = 30.0 / Math.max(10, this.perimeterLoopSpline.length);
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

      // Subtle dynamic banking into Alpine Glacier & Frozen Gorge curves
      const aheadT = (mappedT + 0.008) % 1.0;
      curve.getTangent(aheadT, this._vC);
      const turnRate = this._vB.x * this._vC.z - this._vB.z * this._vC.x;
      car.mesh.rotateZ(THREE.MathUtils.clamp(turnRate * 12.0, -0.42, 0.42));
    }
  }

  _syncSkyrideGondolas(dt) {
    const scale = this.gondolaSpeedScale;
    for (let i = 0; i < this.skyrideGondolas.length; i++) {
      const g = this.skyrideGondolas[i];
      if (dt > 0 && scale > 0) {
        g.t += g.dir * g.speed * scale * dt;
        if (g.t >= 0.94) { g.t = 0.94; g.dir = -1; }
        else if (g.t <= 0.06) { g.t = 0.06; g.dir = 1; }
      }

      const curve = g.spline.curve;
      const mappedT = curve.getUtoTmapping(g.t);
      curve.getPoint(mappedT, this._vA);
      curve.getTangent(mappedT, this._vB);
      g.pivot.position.copy(this._vA);
      g.pivot.rotation.y = Math.atan2(this._vB.x, this._vB.z);
      g.pivot.rotation.z = Math.sin(this.time * 1.9 + g.phase) * 0.08;
    }
  }

  update(dt, squirrelPos, speed, activeState) {
    this.time += dt;

    this._syncCoasterCars(dt);
    this._syncSkyrideGondolas(dt);
    if (!squirrelPos) return;

    const sqX = squirrelPos.x;
    const sqY = squirrelPos.y;
    const sqZ = squirrelPos.z;
    const whooshRadSq = this.config.decorWhooshRadiusSq;

    for (let i = 0; i < this.hangingDecor.length; i++) {
      const item = this.hangingDecor[i];
      if (item.whooshCooldown > 0) item.whooshCooldown -= dt;

      const dx = sqX - item.x;
      const dz = sqZ - item.z;
      const distSqXZ = dx * dx + dz * dz;
      const hasSwing = Math.abs(item.swingAngle) > 0.001 || Math.abs(item.swingVel) > 0.001;

      // Distance-cull distant holiday decor sway when resting beyond 88m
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

      const breeze = Math.sin(this.time * 3.0 + item.phase) * 0.2;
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
      if (m && !(m.userData && m.userData.sharedStyleAsset)) {
        mats.add(m);
      }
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
            if (m && !(m.userData && m.userData.sharedStyleAsset)) {
              mats.add(m);
            }
          }
        }
      });
    }

    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();

    this._rootObjects.length = 0;
    this._sharedGeos.length = 0;
    this._matCache.clear();
    this._pineTuftPlacements.length = 0;
    this._iciclePlacements.length = 0;
    this._garlandBulbPlacements.length = 0;
    this._coasterTiePlacements.length = 0;
    this.splines.length = 0;
    this.poles.length = 0;
    this.hangingDecor.length = 0;
    this.skyrideGondolas.length = 0;
    this.coasterCars.length = 0;
    this.skyrideSplines.length = 0;
    this.garlandSplines.length = 0;
    this.perimeterLoopSpline = null;

    this._geoOrnament = null;
    this._geoStockingLeg = null;
    this._geoStockingFoot = null;
    this._geoStockingCuff = null;
    this._geoStar = null;
    this._geoGondolaHanger = null;
    this._geoGondolaCabin = null;
    this._geoGondolaWindow = null;
    this._geoGondolaRoof = null;
    this._geoTowerCrossbar = null;
    this._geoTowerLamp = null;
    this._geoSupportUnit = null;
    this._geoCollar = null;
    this._geoTowerPostUnit = null;
  }
}
