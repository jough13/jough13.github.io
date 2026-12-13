import * as THREE from 'three';

const SPLINE_CONFIG = {
  visionRange: 30.0,
  visionSpeedThreshold: 10.0,
  visionSpeedSpan: 7.5,
  visionSmoothRate: 8.0,
  laundryWhooshRadius: 2.8,
  laundryWhooshRadiusSq: 2.8 * 2.8,
  laundrySpringK: 42.0,
  laundryDamping: 4.8
};

const LAUNDRY_COLORS = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0xffffff, 0xff924c, 0xc77dff];
const PENNANT_COLORS = [0xff4d6d, 0xffbe0b, 0x48e5c2, 0x38e8ff, 0xff6b35];

export class SplineNetwork {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;

    this.splines = [];
    this.poles = [];
    this.laundryItems = [];
    this.time = 0;

    this._nextSplineId = 0;
    this._rootObjects = [];
    this._matCache = new Map();
    this._sharedGeos = [];
    this._anyGlowActive = false;

    // Pre-allocated scratch vectors (zero allocations in hot loops)
    this._vA = new THREE.Vector3();
    this._vB = new THREE.Vector3();
    this._vC = new THREE.Vector3();

    this._initSharedAssets();

    // Preserve exact build order so spline IDs (e.g. branch id=6 for 'T' letter,
    // first clothesline for 'U', first 'POWERLINE GRIND' for Greg) stay 100% consistent
    this._buildHighCanopyBranches();
    this._buildLowSweepingBranches();
    this._buildPerimeterPowerlineLoop();
    this._buildClotheslines();
    this._buildFenceRails();
    this._buildBackyardZiplines();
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

  _cachedMat(color, roughness = 0.85, metalness = 0.02) {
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

  _initSharedAssets() {
    const poleHeight = 13.8;
    this._geoPolePost = this._trackGeo(new THREE.CylinderGeometry(0.2, 0.28, poleHeight, 7));
    this._geoCrossarm = this._trackGeo(new THREE.BoxGeometry(2.6, 0.22, 0.22));
    this._geoInsulator = this._trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 0.26, 6));
    this._geoShirtBody = this._trackGeo(new THREE.BoxGeometry(0.1, 0.72, 0.56));
    this._geoShirtSleeve = this._trackGeo(new THREE.BoxGeometry(0.1, 0.26, 0.92));
    this._geoTowel = this._trackGeo(new THREE.BoxGeometry(0.08, 1.02, 0.54));
    this._geoSock = this._trackGeo(new THREE.BoxGeometry(0.08, 0.42, 0.22));
    this._geoPennant = this._trackGeo(new THREE.ConeGeometry(0.24, 0.56, 3));
  }

  /**
   * Internal spline constructor (keeps exact data contract for SquirrelController).
   */
  _addSpline(name, type, controlPoints, radius, color, tubularSegments = 48, closed = false) {
    const curve = new THREE.CatmullRomCurve3(controlPoints, closed, 'catmullrom', 0.42);
    const length = curve.getLength();

    const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, 7, closed);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: (type === 'powerline' || type === 'clothesline') ? 0.5 : 0.88,
      metalness: type === 'powerline' ? 0.25 : 0.02,
      flatShading: true,
      emissive: new THREE.Color(0xff5a00),
      emissiveIntensity: 0
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this._addToScene(mesh);

    const sampleCount = Math.max(36, Math.round(length * 1.9));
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

  /**
   * Public runtime API for future expansions to register new grindable splines.
   */
  addSpline(cfg) {
    if (!cfg || !Array.isArray(cfg.controlPoints) || cfg.controlPoints.length < 2) {
      return null;
    }
    const spline = this._addSpline(
      cfg.name || 'CUSTOM GRIND',
      cfg.type || 'rail',
      cfg.controlPoints,
      cfg.radius ?? 0.14,
      cfg.color ?? 0xffba42,
      cfg.tubularSegments ?? 48,
      Boolean(cfg.closed)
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

  _buildHighCanopyBranches() {
    const t = this.world.trees;
    const links = [
      // Inner 6-oak loop (ids 0..5)
      [0, 1, 0.82, -1.8], [1, 2, 0.82, -1.7], [2, 3, 0.80, -1.8],
      [3, 4, 0.82, -1.6], [4, 5, 0.80, -1.7], [5, 0, 0.82, -1.8],
      // Cross-park high branches over central fountain (id 6 = 'T' letter host!)
      [0, 3, 0.78, -3.2], [1, 4, 0.78, -3.0],
      // Outer canopy loop connecting giant oaks & pines
      [6, 7, 0.72, -2.0], [7, 8, 0.74, -2.0], [8, 9, 0.72, -2.2],
      [9, 10, 0.74, -2.0], [10, 11, 0.74, -2.0], [11, 12, 0.72, -2.2],
      [12, 13, 0.74, -2.0], [13, 14, 0.74, -2.0], [14, 15, 0.72, -2.2],
      [15, 16, 0.74, -2.0], [16, 6, 0.74, -2.2],
      // Spokes linking inner & outer rings
      [0, 17, 0.78, -1.5], [1, 17, 0.78, -1.5], [17, 7, 0.78, -1.8],
      [2, 11, 0.76, -1.8], [3, 13, 0.76, -1.8], [5, 16, 0.76, -1.8]
    ];

    for (const [idxA, idxB, heightFrac, droop] of links) {
      const a = t[idxA];
      const b = t[idxB];
      if (!a || !b) continue;

      const p0 = new THREE.Vector3(a.x, a.height * heightFrac, a.z);
      const p3 = new THREE.Vector3(b.x, b.height * heightFrac, b.z);
      const dir = p3.clone().sub(p0);
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();

      const p1 = p0.clone().lerp(p3, 0.33).addScaledVector(perp, 1.6);
      p1.y += droop * 0.75;
      const p2 = p0.clone().lerp(p3, 0.67).addScaledVector(perp, -1.3);
      p2.y += droop;

      this._addSpline('OAK BRANCH GRIND', 'branch', [p0, p1, p2, p3], 0.33, 0x70462a, 44, false);
    }
  }

  _buildLowSweepingBranches() {
    const t = this.world.trees;
    if (t.length < 6) return;

    const sweepers = [
      [
        new THREE.Vector3(t[5].x, 12.5, t[5].z),
        new THREE.Vector3(-44, 9.6, -8),
        new THREE.Vector3(-39, 8.6, -21),
        new THREE.Vector3(t[0].x, 12.5, t[0].z)
      ],
      [
        new THREE.Vector3(t[2].x, 12.5, t[2].z),
        new THREE.Vector3(48, 8.8, -24),
        new THREE.Vector3(48, 8.2, -42),
        new THREE.Vector3(t[1].x, 13.0, t[1].z)
      ],
      [
        new THREE.Vector3(t[3].x, 12.0, t[3].z),
        new THREE.Vector3(31, 7.2, 32),
        new THREE.Vector3(35, 7.6, 15),
        new THREE.Vector3(t[2].x, 12.5, t[2].z)
      ]
    ];

    for (const pts of sweepers) {
      this._addSpline('SWEEPING BRANCH GRIND', 'branch', pts, 0.28, 0x7a4e30, 42, false);
    }
  }

  _buildPerimeterPowerlineLoop() {
    const R = 84;
    const poleCoords = [
      { x: -R, z: -R }, { x:  0, z: -R }, { x:  R, z: -R },
      { x:  R, z: -28 }, { x:  R, z:  28 }, { x:  R, z:  R },
      { x:  28, z:  R }, { x: -28, z:  R }, { x: -R, z:  R },
      { x: -R, z:  28 }, { x: -R, z: -28 }
    ];

    const poleHeight = 13.8;
    const poleMat = this._cachedMat(0x6b4b32, 0.92, 0.02);
    const insMat = this._cachedMat(0x9be7ff, 0.35, 0.1);
    const loopPts = [];

    for (let i = 0; i < poleCoords.length; i++) {
      const p = poleCoords[i];
      const next = poleCoords[(i + 1) % poleCoords.length];

      const group = new THREE.Group();
      group.position.set(p.x, 0, p.z);

      const post = new THREE.Mesh(this._geoPolePost, poleMat);
      post.position.y = poleHeight * 0.5;
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);

      const crossYaw = Math.atan2(next.x - p.x, next.z - p.z) + Math.PI / 2;
      const crossarm = new THREE.Mesh(this._geoCrossarm, poleMat);
      crossarm.position.y = poleHeight - 0.55;
      crossarm.rotation.y = crossYaw;
      crossarm.castShadow = true;
      group.add(crossarm);

      // Center & flank glass insulators along the crossarm
      const insCenter = new THREE.Mesh(this._geoInsulator, insMat);
      insCenter.position.set(0, poleHeight - 0.32, 0);
      group.add(insCenter);

      for (const side of [-1, 1]) {
        const insSide = new THREE.Mesh(this._geoInsulator, insMat);
        insSide.position.set(Math.cos(crossYaw) * side * 0.95, poleHeight - 0.34, -Math.sin(crossYaw) * side * 0.95);
        group.add(insSide);
      }

      this._addToScene(group);
      this.poles.push({ x: p.x, z: p.z, radius: 0.3, height: poleHeight });

      const anchor = new THREE.Vector3(p.x, poleHeight - 0.22, p.z);
      const nextAnchor = new THREE.Vector3(next.x, poleHeight - 0.22, next.z);
      const sagMid = anchor.clone().lerp(nextAnchor, 0.5);
      sagMid.y -= 2.4;
      loopPts.push(anchor, sagMid);
    }

    // Continuous closed Perimeter Powerline Loop
    this.perimeterLoopSpline = this._addSpline(
      'PERIMETER POWERLINE LOOP',
      'powerline',
      loopPts,
      0.1,
      0x262c34,
      220,
      true
    );

    const crossA = [
      new THREE.Vector3(-R, poleHeight - 0.22, -28),
      new THREE.Vector3(-28, 10.6, -12),
      new THREE.Vector3(28, 10.4, 8),
      new THREE.Vector3(R, poleHeight - 0.22, 28)
    ];
    this._addSpline('POWERLINE GRIND', 'powerline', crossA, 0.095, 0x262c34, 72, false);

    const crossB = [
      new THREE.Vector3(0, poleHeight - 0.22, -R),
      new THREE.Vector3(-12, 10.2, -16),
      new THREE.Vector3(10, 10.2, 28),
      new THREE.Vector3(28, poleHeight - 0.22, R)
    ];
    this._addSpline('POWERLINE GRIND', 'powerline', crossB, 0.095, 0x262c34, 72, false);
  }

  _hangLaundryAlongSpline(spline, itemCount, colorOffset = 0) {
    for (let k = 1; k < itemCount; k++) {
      const t = k / itemCount;
      const pos = spline.curve.getPointAt(t);
      const tan = spline.curve.getTangentAt(t);
      const mat = this._cachedMat(LAUNDRY_COLORS[(k + colorOffset) % LAUNDRY_COLORS.length], 0.85, 0.02);

      const pivot = new THREE.Group();
      pivot.position.copy(pos);
      pivot.rotation.y = Math.atan2(tan.x, tan.z);

      const style = (k + colorOffset) % 3;
      if (style === 0) {
        // Stylized t-shirt with sleeves
        const body = new THREE.Mesh(this._geoShirtBody, mat);
        body.position.y = -0.4;
        body.castShadow = true;
        const sleeves = new THREE.Mesh(this._geoShirtSleeve, mat);
        sleeves.position.y = -0.18;
        sleeves.castShadow = true;
        pivot.add(body, sleeves);
      } else if (style === 1) {
        // Long beach towel
        const towel = new THREE.Mesh(this._geoTowel, mat);
        towel.position.y = -0.52;
        towel.castShadow = true;
        pivot.add(towel);
      } else {
        // Pair of hanging socks
        for (const sz of [-0.18, 0.18]) {
          const sock = new THREE.Mesh(this._geoSock, mat);
          sock.position.set(0, -0.24, sz);
          sock.castShadow = true;
          pivot.add(sock);
        }
      }

      this._addToScene(pivot);
      this.laundryItems.push({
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

  _hangPennantsAlongSpline(spline, count) {
    for (let k = 1; k < count; k++) {
      const t = k / count;
      const pos = spline.curve.getPointAt(t);
      const tan = spline.curve.getTangentAt(t);
      const mat = this._cachedMat(PENNANT_COLORS[k % PENNANT_COLORS.length], 0.65, 0.05);

      const pivot = new THREE.Group();
      pivot.position.copy(pos);
      pivot.rotation.y = Math.atan2(tan.x, tan.z);

      const flag = new THREE.Mesh(this._geoPennant, mat);
      flag.rotation.x = Math.PI;
      flag.position.y = -0.32;
      pivot.add(flag);

      this._addToScene(pivot);
      this.laundryItems.push({
        pivot,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        phase: k * 0.55,
        swingAngle: 0,
        swingVel: 0,
        whooshCooldown: 0
      });
    }
  }

  _buildClotheslines() {
    const d = this.world.decks;
    const pairs = [[0, 1], [1, 2], [2, 3], [3, 4]];

    for (const [iA, iB] of pairs) {
      if (!d[iA] || !d[iB]) continue;
      const a = new THREE.Vector3(d[iA].x, d[iA].y, d[iA].z);
      const b = new THREE.Vector3(d[iB].x, d[iB].y, d[iB].z);
      const mid = a.clone().lerp(b, 0.5);
      mid.y -= 1.5;

      const spline = this._addSpline('CLOTHESLINE GRIND', 'clothesline', [a, mid, b], 0.075, 0xf2f4f8, 42, false);
      this._hangLaundryAlongSpline(spline, 7, iA * 2);
    }
  }

  _buildFenceRails() {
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
      this._addSpline('FENCE RAIL GRIND', 'rail', [start, mid, end], 0.13, 0xa86b34, 24, false);
    }
  }

  _buildBackyardZiplines() {
    const d = this.world.decks;

    // 1. Festive Shed-to-Gazebo Bunting Zipline (passes over the north wall-run zone!)
    const zipPts = [
      new THREE.Vector3(48, 7.6, -44),
      new THREE.Vector3(20, 6.7, -36),
      new THREE.Vector3(-12, 7.2, -27),
      new THREE.Vector3(-42, 9.6, -18)
    ];
    const zipline = this._addSpline('SHED-TO-GAZEBO ZIPLINE', 'powerline', zipPts, 0.095, 0x3b444f, 68, false);
    this._hangPennantsAlongSpline(zipline, 18);

    // 2. Closing Mid-Layer Backyard Lines (Deck 4 -> Shed & Gazebo -> Deck 0)
    if (d[4]) {
      const pStart = new THREE.Vector3(d[4].x, d[4].y, d[4].z);
      const pEnd = new THREE.Vector3(48, 7.5, -44);
      const pMid = pStart.clone().lerp(pEnd, 0.5);
      pMid.y -= 1.4;
      const lineE = this._addSpline('GARDEN CLOTHESLINE', 'clothesline', [pStart, pMid, pEnd], 0.075, 0xf2f4f8, 44, false);
      this._hangLaundryAlongSpline(lineE, 7, 3);
    }

    if (d[0]) {
      const pStart = new THREE.Vector3(-42, 8.9, -18);
      const pEnd = new THREE.Vector3(d[0].x, d[0].y, d[0].z);
      const pMid = pStart.clone().lerp(pEnd, 0.5);
      pMid.y -= 1.3;
      const lineW = this._addSpline('GAZEBO STRING LINE', 'clothesline', [pStart, pMid, pEnd], 0.075, 0xf2f4f8, 40, false);
      this._hangLaundryAlongSpline(lineW, 6, 5);
    }
  }

  _populateSplineFlowAcorns() {
    for (let i = 0; i < this.splines.length; i++) {
      const s = this.splines[i];
      if (s === this.perimeterLoopSpline) {
        for (let k = 0; k < 16; k++) {
          const pt = s.curve.getPointAt(k / 16).clone();
          pt.y += 1.05;
          this.world.addGoldenAcorn(pt);
        }
      } else if (s.name === 'SHED-TO-GAZEBO ZIPLINE') {
        for (const t of [0.22, 0.5, 0.78]) {
          const pt = s.curve.getPointAt(t).clone();
          pt.y += 1.0;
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

    this._vA.copy(center.pos);
    this._vB.copy(center.tan);

    // Check both adjacent sub-segments for sub-centimeter snap accuracy
    for (let dir = -1; dir <= 1; dir += 2) {
      let nIdx = sampleIdx + dir;
      if (spline.closed) {
        // samples[0] and samples[count - 1] share the closed seam point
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

  update(dt, squirrelPos, speed, activeState) {
    this.time += dt;

    const sqX = squirrelPos.x;
    const sqY = squirrelPos.y;
    const sqZ = squirrelPos.z;
    const whooshRadSq = SPLINE_CONFIG.laundryWhooshRadiusSq;

    // 1. Breeze sway + squirrel slipstream spring physics on laundry & bunting pennants
    for (let i = 0; i < this.laundryItems.length; i++) {
      const item = this.laundryItems[i];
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
        const acc = -SPLINE_CONFIG.laundrySpringK * item.swingAngle - SPLINE_CONFIG.laundryDamping * item.swingVel;
        item.swingVel += acc * dt;
        item.swingAngle = THREE.MathUtils.clamp(item.swingAngle + item.swingVel * dt, -1.55, 1.55);
      }

      const breeze = Math.sin(this.time * 3.2 + item.phase) * 0.22;
      item.pivot.rotation.z = breeze + item.swingAngle;
    }

    // 2. Mirror's Edge Runner's Vision Proximity Glow (zero allocations + idle early-out)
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
    for (let i = 0; i < this._rootObjects.length; i++) {
      const obj = this._rootObjects[i];
      this.scene.remove(obj);
    }
    this._rootObjects.length = 0;

    for (let i = 0; i < this.splines.length; i++) {
      const s = this.splines[i];
      if (s.mesh && s.mesh.geometry) s.mesh.geometry.dispose();
      if (s.material) s.material.dispose();
    }
    this.splines.length = 0;

    for (let i = 0; i < this._sharedGeos.length; i++) {
      this._sharedGeos[i].dispose();
    }
    this._sharedGeos.length = 0;

    for (const mat of this._matCache.values()) {
      mat.dispose();
    }
    this._matCache.clear();

    this.poles.length = 0;
    this.laundryItems.length = 0;
    this.perimeterLoopSpline = null;
  }
}
