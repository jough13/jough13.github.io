import * as THREE from 'three';

const DEFAULT_SPLINE_CONFIG = {
  visionRange: 30.0,
  visionSpeedThreshold: 10.0,
  visionSpeedSpan: 7.5,
  visionSmoothRate: 8.0,
  laundryWhooshRadius: 2.8,
  laundryWhooshRadiusSq: 2.8 * 2.8,
  laundrySpringK: 42.0,
  laundryDamping: 4.8
};

const LAUNDRY_COLORS = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0xfff8e7, 0xff924c, 0xc77dff];
const PENNANT_COLORS = [0xff4d6d, 0xffbe0b, 0x48e5c2, 0x38e8ff, 0xff6b35];
const LEAF_TUFT_COLORS = [0x3eb84c, 0x4fd153, 0x57cc47, 0x35a849, 0x6cd65a];
const BLOSSOM_COLORS = [0xfff35c, 0xff6b9d, 0xc77dff, 0xff924c, 0xffffff];

const DEFAULT_VISION_EMISSIVE = {
  branch:      0xff8c24,
  powerline:   0x38e8ff,
  clothesline: 0xffca3a,
  rail:        0xff5a00,
  vine:        0x48e5c2
};

export class SplineNetwork {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;

    this.config = { ...DEFAULT_SPLINE_CONFIG };
    this.visionEmissive = { ...DEFAULT_VISION_EMISSIVE };

    this.splines = [];
    this.poles = [];
    this.laundryItems = [];
    this.perimeterLoopSpline = null;
    this.time = 0;

    this._nextSplineId = 0;
    this._rootObjects = [];
    this._matCache = new Map();
    this._sharedGeos = [];
    this._anyGlowActive = false;
    this._organicsBaked = false;

    // Deferred instanced detail placement queues (batched into 5 single-draw-call InstancedMeshes!)
    this._leafTuftPlacements = [];
    this._twigPlacements = [];
    this._bulbPlacements = [];
    this._blossomPlacements = [];
    this._clothespinPlacements = [];

    // Pre-allocated scratch math objects (zero allocations in hot loops)
    this._vA = new THREE.Vector3();
    this._vB = new THREE.Vector3();
    this._vC = new THREE.Vector3();
    this._dummy = new THREE.Object3D();
    this._colorScratch = new THREE.Color();

    this._initSharedAssets();

    // Preserve exact core build order so spline IDs (e.g. branch id=6 for 'T' letter,
    // first clothesline for 'U', first 'POWERLINE GRIND' for Greg) stay 100% consistent
    this._buildHighCanopyBranches();
    this._buildLowSweepingBranches();
    this._buildPerimeterPowerlineLoop();
    this._buildClotheslines();
    this._buildFenceRails();
    this._buildBackyardZiplines();

    // Expanded outer backyard district network (Treehouse, Pool, Skate Bowl, Greenhouse)
    this._buildOuterDistrictNetwork();

    // Batch all organic foliage tufts, fork twigs, café bulbs, blossoms & clothespins into InstancedMeshes
    this._buildOrganicDetailMeshes();
    this._populateSplineFlowAcorns();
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

  registerSplineEmissive(type, hexColor) {
    if (typeof type === 'string' && type && Number.isFinite(Number(hexColor))) {
      this.visionEmissive[type] = Number(hexColor);
    }
  }

  setVisionConfig(opts = {}) {
    if (Number.isFinite(opts.range)) this.config.visionRange = Math.max(5, opts.range);
    if (Number.isFinite(opts.speedThreshold)) this.config.visionSpeedThreshold = Math.max(0, opts.speedThreshold);
    if (Number.isFinite(opts.speedSpan)) this.config.visionSpeedSpan = Math.max(1, opts.speedSpan);
    if (Number.isFinite(opts.smoothRate)) this.config.visionSmoothRate = Math.max(1, opts.smoothRate);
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
        flatShading: false
      });
      this._matCache.set(key, mat);
    }
    return mat;
  }

  _initSharedAssets() {
    const poleHeight = 13.8;
    this._geoPolePost = this._trackGeo(new THREE.CylinderGeometry(0.2, 0.28, poleHeight, 8));
    this._geoCrossarm = this._trackGeo(new THREE.BoxGeometry(2.6, 0.22, 0.22));
    this._geoInsulator = this._trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 0.26, 7));
    this._geoShirtBody = this._trackGeo(new THREE.BoxGeometry(0.1, 0.72, 0.56));
    this._geoShirtSleeve = this._trackGeo(new THREE.BoxGeometry(0.1, 0.26, 0.92));
    this._geoTowel = this._trackGeo(new THREE.BoxGeometry(0.08, 1.02, 0.54));
    this._geoSock = this._trackGeo(new THREE.BoxGeometry(0.08, 0.42, 0.22));
    this._geoClothespin = this._trackGeo(new THREE.BoxGeometry(0.05, 0.14, 0.05));
    this._geoPennant = this._trackGeo(new THREE.ConeGeometry(0.24, 0.56, 3));
  }

  /**
   * Sculpt subtle organic trunk-collar flare, natural mid-span taper, and bark gnarl
   * directly into branch/vine TubeGeometries so limbs look living instead of tubular!
   */
  _sculptOrganicTube(geo, curve, tubularSegments, radialSegments, isVine = false, seed = 0) {
    const posAttr = geo.attributes.position;
    const ringStride = radialSegments + 1;

    for (let i = 0; i <= tubularSegments; i++) {
      const u = i / tubularSegments;
      curve.getPointAt(u, this._vA);

      // Natural flared collar where branch merges into tree trunks (u=0 and u=1)
      const endDist = 2 * u - 1; // -1..+1
      const collar = isVine ? 1.0 : (0.86 + 0.44 * endDist * endDist * endDist * endDist);

      for (let j = 0; j < ringStride; j++) {
        const idx = i * ringStride + j;
        const vx = posAttr.getX(idx) - this._vA.x;
        const vy = posAttr.getY(idx) - this._vA.y;
        const vz = posAttr.getZ(idx) - this._vA.z;

        const ang = (j / radialSegments) * Math.PI * 2;
        const gnarl = isVine
          ? (1.0 + 0.14 * Math.sin(u * 26.0 + ang * 2.0 + seed))
          : (1.0 + 0.11 * Math.sin(u * 21.0 + ang * 3.0 + seed) + 0.06 * Math.cos(u * 11.0 - ang * 2.0));

        const s = collar * gnarl;
        posAttr.setXYZ(idx, this._vA.x + vx * s, this._vA.y + vy * s, this._vA.z + vz * s);
      }
    }

    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
  }

  _queueBranchOrganics(curve, length, radius, isVine = false, seed = 0) {
    const tuftCount = Math.max(3, Math.round(length / (isVine ? 3.8 : 5.2)));

    for (let k = 1; k < tuftCount; k++) {
      const t = (k + ((k * 37 + seed) % 10) * 0.04 - 0.2) / tuftCount;
      const clampedT = THREE.MathUtils.clamp(t, 0.08, 0.92);
      const pt = curve.getPointAt(clampedT);
      const tan = curve.getTangentAt(clampedT).normalize();
      const side = (k + seed) % 2 === 0 ? 1 : -1;

      // Side perpendicular vector in XZ plane
      const px = -tan.z * side;
      const pz = tan.x * side;
      const pLen = Math.hypot(px, pz) || 1;
      const nx = px / pLen;
      const nz = pz / pLen;

      if (!isVine && k % 2 === 0) {
        // Sprouting woody fork twig stub angled outward & upward
        this._twigPlacements.push({
          x: pt.x + nx * (radius * 0.85),
          y: pt.y + 0.12,
          z: pt.z + nz * (radius * 0.85),
          rx: (Math.random() - 0.5) * 0.4,
          ry: Math.atan2(nx, nz),
          rz: side * (0.55 + (k % 3) * 0.16),
          sx: 0.9,
          sy: 0.75 + (k % 3) * 0.28,
          sz: 0.9
        });
      }

      // Lush organic leaf cluster sprouting off the side/underside (keeps top grind path clean!)
      const leafOffset = isVine ? (radius + 0.2) : (radius + 0.55);
      const leafY = isVine ? -0.05 : -0.18 + (k % 3) * 0.16;
      const sc = isVine ? (0.45 + (k % 3) * 0.14) : (0.68 + (k % 4) * 0.18);
      this._leafTuftPlacements.push({
        x: pt.x + nx * leafOffset,
        y: pt.y + leafY,
        z: pt.z + nz * leafOffset,
        rx: (k * 0.7) % Math.PI,
        ry: (k * 1.3 + seed) % (Math.PI * 2),
        rz: (k * 0.5) % Math.PI,
        sx: sc * 1.2,
        sy: sc * 0.78,
        sz: sc * 1.1,
        color: LEAF_TUFT_COLORS[(k + seed) % LEAF_TUFT_COLORS.length]
      });

      if (isVine) {
        this._blossomPlacements.push({
          x: pt.x + nx * (leafOffset + 0.22),
          y: pt.y + leafY + 0.16,
          z: pt.z + nz * (leafOffset + 0.22),
          scale: 0.16 + (k % 3) * 0.05,
          color: BLOSSOM_COLORS[(k + seed) % BLOSSOM_COLORS.length]
        });
      }
    }
  }

  _queueCafeBulbs(spline, count = 11) {
    if (this._organicsBaked) return;
    for (let k = 1; k < count; k++) {
      const t = k / count;
      const pt = spline.curve.getPointAt(t);
      this._bulbPlacements.push({ x: pt.x, y: pt.y - 0.26, z: pt.z });
    }
  }

  /**
   * Internal spline constructor (keeps exact data contract for SquirrelController).
   */
  _addSpline(name, type, controlPoints, radius, color, tubularSegments = 48, closed = false) {
    const curve = new THREE.CatmullRomCurve3(controlPoints, closed, 'catmullrom', 0.42);
    const length = curve.getLength();

    const isOrganic = type === 'branch' || type === 'vine';
    const radialSegments = isOrganic ? 9 : 8;
    const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, closed);

    if (isOrganic) {
      this._sculptOrganicTube(geo, curve, tubularSegments, radialSegments, type === 'vine', this._nextSplineId);
      if (!this._organicsBaked) {
        this._queueBranchOrganics(curve, length, radius, type === 'vine', this._nextSplineId);
      }
    }

    const emissiveHex = this.visionEmissive[type] ?? 0xff5a00;
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: (type === 'powerline' || type === 'clothesline') ? 0.52 : 0.88,
      metalness: type === 'powerline' ? 0.28 : 0.02,
      flatShading: false,
      emissive: new THREE.Color(emissiveHex),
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
      cfg.color ?? 0xc8ae82,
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
    if (s.material && !(s.material.userData && s.material.userData.sharedStyleAsset)) {
      s.material.dispose();
    }
    const rootIdx = this._rootObjects.indexOf(s.mesh);
    if (rootIdx !== -1) this._rootObjects.splice(rootIdx, 1);
    if (this.perimeterLoopSpline === s) this.perimeterLoopSpline = null;
    this.splines.splice(idx, 1);
    return true;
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
      this._vA.copy(p3).sub(p0);
      this._vB.set(-this._vA.z, 0, this._vA.x).normalize();

      const p1 = p0.clone().lerp(p3, 0.33).addScaledVector(this._vB, 1.6);
      p1.y += droop * 0.75;
      const p2 = p0.clone().lerp(p3, 0.67).addScaledVector(this._vB, -1.3);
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

    // Batch all 11 poles, 11 crossarms & 33 glass insulators into 3 InstancedMeshes (saves 52 draw calls!)
    const pCount = poleCoords.length;
    const postInst = new THREE.InstancedMesh(this._geoPolePost, poleMat, pCount);
    postInst.castShadow = true;
    postInst.receiveShadow = true;

    const crossInst = new THREE.InstancedMesh(this._geoCrossarm, poleMat, pCount);
    crossInst.castShadow = true;

    const insInst = new THREE.InstancedMesh(this._geoInsulator, insMat, pCount * 3);
    let insIdx = 0;

    for (let i = 0; i < pCount; i++) {
      const p = poleCoords[i];
      const next = poleCoords[(i + 1) % pCount];
      const crossYaw = Math.atan2(next.x - p.x, next.z - p.z) + Math.PI / 2;

      this._dummy.scale.set(1, 1, 1);

      this._dummy.position.set(p.x, poleHeight * 0.5, p.z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.updateMatrix();
      postInst.setMatrixAt(i, this._dummy.matrix);

      this._dummy.position.set(p.x, poleHeight - 0.55, p.z);
      this._dummy.rotation.set(0, crossYaw, 0);
      this._dummy.updateMatrix();
      crossInst.setMatrixAt(i, this._dummy.matrix);

      this._dummy.rotation.set(0, 0, 0);
      this._dummy.position.set(p.x, poleHeight - 0.32, p.z);
      this._dummy.updateMatrix();
      insInst.setMatrixAt(insIdx++, this._dummy.matrix);

      const cosY = Math.cos(crossYaw);
      const sinY = Math.sin(crossYaw);
      for (const side of [-1, 1]) {
        this._dummy.position.set(p.x + cosY * side * 0.95, poleHeight - 0.34, p.z - sinY * side * 0.95);
        this._dummy.updateMatrix();
        insInst.setMatrixAt(insIdx++, this._dummy.matrix);
      }

      this.poles.push({ x: p.x, z: p.z, radius: 0.3, height: poleHeight });

      const anchor = new THREE.Vector3(p.x, poleHeight - 0.22, p.z);
      const nextAnchor = new THREE.Vector3(next.x, poleHeight - 0.22, next.z);
      const sagMid = anchor.clone().lerp(nextAnchor, 0.5);
      sagMid.y -= 2.4;
      loopPts.push(anchor, sagMid);
    }

    postInst.instanceMatrix.needsUpdate = true;
    crossInst.instanceMatrix.needsUpdate = true;
    insInst.instanceMatrix.needsUpdate = true;
    this._addToScene(postInst);
    this._addToScene(crossInst);
    this._addToScene(insInst);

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
      const yaw = Math.atan2(tan.x, tan.z);
      const mat = this._cachedMat(LAUNDRY_COLORS[(k + colorOffset) % LAUNDRY_COLORS.length], 0.85, 0.02);

      const pivot = new THREE.Group();
      pivot.position.copy(pos);
      pivot.rotation.y = yaw;

      const style = (k + colorOffset) % 3;
      if (style === 0) {
        const body = new THREE.Mesh(this._geoShirtBody, mat);
        body.position.y = -0.4;
        body.castShadow = true;
        const sleeves = new THREE.Mesh(this._geoShirtSleeve, mat);
        sleeves.position.y = -0.18;
        sleeves.castShadow = true;
        pivot.add(body, sleeves);
      } else if (style === 1) {
        const towel = new THREE.Mesh(this._geoTowel, mat);
        towel.position.y = -0.52;
        towel.castShadow = true;
        pivot.add(towel);
      } else {
        for (const sz of [-0.18, 0.18]) {
          const sock = new THREE.Mesh(this._geoSock, mat);
          sock.position.set(0, -0.24, sz);
          sock.castShadow = true;
          pivot.add(sock);
        }
      }

      // Queue twin wooden clothespins stationary on the rope (batched into 1 InstancedMesh!)
      if (!this._organicsBaked) {
        const sinY = Math.sin(yaw);
        const cosY = Math.cos(yaw);
        for (const pz of [-0.19, 0.19]) {
          this._clothespinPlacements.push({
            x: pos.x + sinY * pz,
            y: pos.y + 0.03,
            z: pos.z + cosY * pz,
            yaw
          });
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

      // Warm braided hemp rope instead of stark white wire!
      const spline = this._addSpline('CLOTHESLINE GRIND', 'clothesline', [a, mid, b], 0.082, 0xc8ae82, 42, false);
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

    // 1. Festive Shed-to-Gazebo Bunting Zipline (warm hemp cable + fluttering pennants)
    const zipPts = [
      new THREE.Vector3(48, 7.6, -44),
      new THREE.Vector3(20, 6.7, -36),
      new THREE.Vector3(-12, 7.2, -27),
      new THREE.Vector3(-42, 9.6, -18)
    ];
    const zipline = this._addSpline('SHED-TO-GAZEBO ZIPLINE', 'powerline', zipPts, 0.095, 0x3b444f, 68, false);
    this._hangPennantsAlongSpline(zipline, 18);

    // 2. Cozy Patio Edison Café String-Lights (Deck 4 -> Shed & Gazebo -> Deck 0)
    if (d[4]) {
      const pStart = new THREE.Vector3(d[4].x, d[4].y, d[4].z);
      const pEnd = new THREE.Vector3(48, 7.5, -44);
      const pMid = pStart.clone().lerp(pEnd, 0.5);
      pMid.y -= 1.4;
      const lineE = this._addSpline('GARDEN CAFÉ LIGHTS', 'clothesline', [pStart, pMid, pEnd], 0.078, 0x3a4048, 44, false);
      this._queueCafeBulbs(lineE, 10);
    }

    if (d[0]) {
      const pStart = new THREE.Vector3(-42, 8.9, -18);
      const pEnd = new THREE.Vector3(d[0].x, d[0].y, d[0].z);
      const pMid = pStart.clone().lerp(pEnd, 0.5);
      pMid.y -= 1.3;
      const lineW = this._addSpline('GAZEBO CAFÉ LIGHTS', 'clothesline', [pStart, pMid, pEnd], 0.078, 0x3a4048, 40, false);
      this._queueCafeBulbs(lineW, 9);
    }
  }

  /* =========================================================================
   * EXPANDED OUTER BACKYARD DISTRICT SPLINES (Treehouse, Pool, Skate, Greenhouse)
   * ========================================================================= */
  _buildOuterDistrictNetwork() {
    const t = this.world.trees;
    if (t.length <= 18) return;

    // 1. Outer-ring organic canopy branch bridges linking the 4 corner districts into the core oak ring
    const outerBranchLinks = [
      [18, 6,  0.76, -1.8], // Treehouse Mega-Oak -> NW Core Pine
      [18, 19, 0.72, -1.6], // Treehouse -> NW Pine
      [18, 20, 0.74, -1.6], // Treehouse -> N-NW Oak
      [20, 7,  0.74, -1.7], // N-NW Oak -> North Oak
      [21, 8,  0.74, -1.8], // NE Pool Oak -> North Pine
      [21, 9,  0.74, -1.6], // NE Pool Oak -> NE Core Oak
      [22, 9,  0.72, -1.8], // East Pool Pine -> NE Core Oak
      [22, 10, 0.74, -1.7], // East Pool Pine -> East Core Pine
      [23, 11, 0.74, -1.7], // SE Skate Oak -> East Core Oak
      [23, 12, 0.72, -1.8], // SE Skate Oak -> SE Core Pine
      [24, 12, 0.74, -1.7], // South Skate Pine -> SE Core Pine
      [24, 13, 0.74, -1.7], // South Skate Pine -> South Oak
      [25, 15, 0.74, -1.7], // SW Greenhouse Oak -> SW Core Oak
      [26, 14, 0.74, -1.7]  // South Greenhouse Pine -> SW Core Pine
    ];

    for (const [idxA, idxB, heightFrac, droop] of outerBranchLinks) {
      const a = t[idxA];
      const b = t[idxB];
      if (!a || !b) continue;

      const p0 = new THREE.Vector3(a.x, a.height * heightFrac, a.z);
      const p3 = new THREE.Vector3(b.x, b.height * heightFrac, b.z);
      this._vA.copy(p3).sub(p0);
      this._vB.set(-this._vA.z, 0, this._vA.x).normalize();

      const p1 = p0.clone().lerp(p3, 0.33).addScaledVector(this._vB, 1.5);
      p1.y += droop * 0.75;
      const p2 = p0.clone().lerp(p3, 0.67).addScaledVector(this._vB, -1.3);
      p2.y += droop;

      this._addSpline('OUTER CANOPY BRANCH', 'branch', [p0, p1, p2, p3], 0.31, 0x70462a, 42, false);
    }

    // 2. NW Treehouse Fort Rope Zipline (Treehouse Lookout -> NW Powerline Pole)
    const treeZip = this._addSpline(
      'TREEHOUSE ROPE ZIPLINE',
      'clothesline',
      [
        new THREE.Vector3(-100, 10.6, -96),
        new THREE.Vector3(-92, 11.4, -90),
        new THREE.Vector3(-84, 13.6, -84)
      ],
      0.09,
      0xc8ae82,
      36,
      false
    );
    this._hangPennantsAlongSpline(treeZip, 10);

    // 3. NE Pool Oasis Café String-Lights (Diving Board Tower -> Poolside -> NE Powerline Pole)
    const poolLights = this._addSpline(
      'POOLSIDE CAFÉ LIGHTS',
      'clothesline',
      [
        new THREE.Vector3(114, 5.8, -100),
        new THREE.Vector3(102, 7.6, -94),
        new THREE.Vector3(93, 10.2, -89),
        new THREE.Vector3(84, 13.6, -84)
      ],
      0.082,
      0x3a4048,
      46,
      false
    );
    this._queueCafeBulbs(poolLights, 12);

    // 4. SE Skate Bowl High Pennant Zipline (SE Powerline Pole over Mega Trampoline -> SE Oak)
    if (t[23]) {
      const skateZip = this._addSpline(
        'SKATE BOWL ZIPLINE',
        'powerline',
        [
          new THREE.Vector3(84, 13.6, 84),
          new THREE.Vector3(104, 11.8, 100),
          new THREE.Vector3(t[23].x, 14.2, t[23].z)
        ],
        0.095,
        0x3b444f,
        48,
        false
      );
      this._hangPennantsAlongSpline(skateZip, 14);
    }

    // 5. SW Botanical Greenhouse Blooming Ivy Vine Arch + Direct SW Powerline Trellis Connector!
    if (t[25] && t[26]) {
      this._addSpline(
        'GREENHOUSE IVY VINE',
        'vine',
        [
          new THREE.Vector3(t[25].x, 12.2, t[25].z),
          new THREE.Vector3(-108, 9.2, 86),
          new THREE.Vector3(-104, 7.9, 100),
          new THREE.Vector3(-88, 9.5, 108),
          new THREE.Vector3(t[26].x, 12.8, t[26].z)
        ],
        0.24,
        0x3b8c42,
        64,
        false
      );

      this._addSpline(
        'GREENHOUSE TRELLIS VINE',
        'vine',
        [
          new THREE.Vector3(-84, 13.6, 84),
          new THREE.Vector3(-94, 10.2, 92),
          new THREE.Vector3(-104, 8.2, 100)
        ],
        0.22,
        0x3b8c42,
        40,
        false
      );
    }
  }

  /* =========================================================================
   * SINGLE-DRAW-CALL BATCHED ORGANIC & PROP DETAILS (Foliage, Twigs, Bulbs, Blooms, Pins)
   * ========================================================================= */
  _buildOrganicDetailMeshes() {
    this._organicsBaked = true;

    // 1. Leafy Canopy Foliage Tufts along all Oak Branches & Ivy Vines
    if (this._leafTuftPlacements.length > 0) {
      const geo = this._trackGeo(new THREE.DodecahedronGeometry(0.62, 0));
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.85,
        flatShading: true
      });
      const inst = new THREE.InstancedMesh(geo, mat, this._leafTuftPlacements.length);
      inst.castShadow = true;
      inst.receiveShadow = true;

      for (let i = 0; i < this._leafTuftPlacements.length; i++) {
        const p = this._leafTuftPlacements[i];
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

    // 2. Woody Side-Twig Stubs sprouting from Oak Branches
    if (this._twigPlacements.length > 0) {
      const geo = this._trackGeo(new THREE.ConeGeometry(0.11, 1.05, 5));
      const mat = this._cachedMat(0x6b4328, 0.92, 0.02);
      const inst = new THREE.InstancedMesh(geo, mat, this._twigPlacements.length);
      inst.castShadow = true;

      for (let i = 0; i < this._twigPlacements.length; i++) {
        const p = this._twigPlacements[i];
        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.rotation.set(p.rx, p.ry, p.rz);
        this._dummy.scale.set(p.sx, p.sy, p.sz);
        this._dummy.updateMatrix();
        inst.setMatrixAt(i, this._dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      this._addToScene(inst);
    }

    // 3. Glowing Warm Edison Café Bulbs hanging from Garden, Gazebo & Pool String Lines
    if (this._bulbPlacements.length > 0) {
      const geo = this._trackGeo(new THREE.SphereGeometry(0.16, 8, 6));
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfff3b0,
        emissive: new THREE.Color(0xffb703),
        emissiveIntensity: 1.35,
        roughness: 0.2,
        flatShading: false
      });
      const inst = new THREE.InstancedMesh(geo, mat, this._bulbPlacements.length);

      for (let i = 0; i < this._bulbPlacements.length; i++) {
        const p = this._bulbPlacements[i];
        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.set(1, 1.25, 1);
        this._dummy.updateMatrix();
        inst.setMatrixAt(i, this._dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      this._addToScene(inst);
    }

    // 4. Colorful Blossoms tucked along the Greenhouse Ivy Vine
    if (this._blossomPlacements.length > 0) {
      const geo = this._trackGeo(new THREE.DodecahedronGeometry(1.0, 0));
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.65,
        flatShading: true
      });
      const inst = new THREE.InstancedMesh(geo, mat, this._blossomPlacements.length);

      for (let i = 0; i < this._blossomPlacements.length; i++) {
        const p = this._blossomPlacements[i];
        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.rotation.set(i, i * 1.4, 0);
        this._dummy.scale.setScalar(p.scale);
        this._dummy.updateMatrix();
        inst.setMatrixAt(i, this._dummy.matrix);
        this._colorScratch.setHex(p.color);
        inst.setColorAt(i, this._colorScratch);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      this._addToScene(inst);
    }

    // 5. Batched Wooden Clothespins gripping the hemp clotheslines (1 draw call instead of 48!)
    if (this._clothespinPlacements.length > 0) {
      const pinMat = this._cachedMat(0xc48a47, 0.85, 0.02);
      const inst = new THREE.InstancedMesh(this._geoClothespin, pinMat, this._clothespinPlacements.length);
      for (let i = 0; i < this._clothespinPlacements.length; i++) {
        const p = this._clothespinPlacements[i];
        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.rotation.set(0, p.yaw, 0);
        this._dummy.scale.set(1, 1, 1);
        this._dummy.updateMatrix();
        inst.setMatrixAt(i, this._dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      this._addToScene(inst);
    }

    this._leafTuftPlacements.length = 0;
    this._twigPlacements.length = 0;
    this._bulbPlacements.length = 0;
    this._blossomPlacements.length = 0;
    this._clothespinPlacements.length = 0;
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
      } else if (s.name === 'SHED-TO-GAZEBO ZIPLINE' || s.name === 'SKATE BOWL ZIPLINE') {
        for (const t of [0.22, 0.5, 0.78]) {
          const pt = s.curve.getPointAt(t).clone();
          pt.y += 1.0;
          this.world.addGoldenAcorn(pt);
        }
      } else if (s.type === 'vine') {
        for (const t of [0.25, 0.5, 0.75]) {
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

    this._vA.copy(center.pos);
    this._vB.copy(center.tan);

    // Check both adjacent sub-segments for sub-centimeter snap accuracy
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

  update(dt, squirrelPos, speed, activeState) {
    this.time += dt;

    const sqX = squirrelPos.x;
    const sqY = squirrelPos.y;
    const sqZ = squirrelPos.z;
    const whooshRad = this.config.laundryWhooshRadius;
    const whooshRadSq = this.config.laundryWhooshRadiusSq;

    // 1. Breeze sway + squirrel slipstream spring physics on laundry & bunting pennants
    for (let i = 0; i < this.laundryItems.length; i++) {
      const item = this.laundryItems[i];
      if (item.whooshCooldown > 0) item.whooshCooldown -= dt;

      if (speed > 4.0 && item.whooshCooldown <= 0) {
        const dx = sqX - item.x;
        if (Math.abs(dx) < whooshRad) {
          const dz = sqZ - item.z;
          if (Math.abs(dz) < whooshRad) {
            const dy = sqY - item.y;
            if (dx * dx + dy * dy + dz * dz < whooshRadSq) {
              item.whooshCooldown = 0.25;
              const dir = (i % 2 === 0 ? 1 : -1) * (Math.random() < 0.5 ? 1 : -1);
              item.swingVel += dir * Math.min(18.0, 6.5 + speed * 0.55);
            }
          }
        }
      }

      if (Math.abs(item.swingAngle) > 0.001 || Math.abs(item.swingVel) > 0.001) {
        const acc = -this.config.laundrySpringK * item.swingAngle - this.config.laundryDamping * item.swingVel;
        item.swingVel += acc * dt;
        item.swingAngle = THREE.MathUtils.clamp(item.swingAngle + item.swingVel * dt, -1.55, 1.55);
      }

      const breeze = Math.sin(this.time * 3.2 + item.phase) * 0.22;
      item.pivot.rotation.z = breeze + item.swingAngle;
    }

    // 2. Mirror's Edge Runner's Vision Proximity Glow (zero allocations + idle early-out)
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
        const maxD = range + f.halfZ;
        const dx = sqX - f.x;
        const dz = sqZ - f.z;
        if (Math.abs(dx) < maxD && Math.abs(dz) < maxD) {
          const d = Math.hypot(dx, dz);
          const proximity = THREE.MathUtils.clamp(1 - (d - f.halfZ) / range, 0, 1);
          targetGlow = visionStrength * proximity * 1.05;
        }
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
        const dx = sqX - b.x;
        const dz = sqZ - b.z;
        if (Math.abs(dx) < range && Math.abs(dz) < range) {
          const d = Math.hypot(dx, dz);
          const proximity = THREE.MathUtils.clamp(1 - d / range, 0, 1);
          targetGlow = visionStrength * proximity * 0.95;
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

    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();

    this._rootObjects.length = 0;
    this._sharedGeos.length = 0;
    this._matCache.clear();
    this.splines.length = 0;
    this.poles.length = 0;
    this.laundryItems.length = 0;
    this.perimeterLoopSpline = null;
  }
}
