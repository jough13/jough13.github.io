import * as THREE from 'three';

export class SplineNetwork {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.splines = [];
    this.poles = [];
    this.laundryItems = [];
    this.time = 0;

    this._buildHighCanopyBranches();
    this._buildLowSweepingBranches();
    this._buildPerimeterPowerlineLoop();
    this._buildClotheslines();
    this._buildFenceRails();
    this._populateSplineFlowAcorns();
  }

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
    this.scene.add(mesh);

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
      id: this.splines.length,
      name,
      type,
      curve,
      length,
      radius,
      closed,
      samples,
      box,
      mesh,
      material: mat
    };
    this.splines.push(splineObj);
    return splineObj;
  }

  _buildHighCanopyBranches() {
    const t = this.world.trees;
    const links = [
      // Inner 6-oak loop
      [0, 1, 0.82, -1.8], [1, 2, 0.82, -1.7], [2, 3, 0.80, -1.8],
      [3, 4, 0.82, -1.6], [4, 5, 0.80, -1.7], [5, 0, 0.82, -1.8],
      // Cross-park high branches over central fountain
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
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.92, flatShading: true });
    const insMat = new THREE.MeshStandardMaterial({ color: 0x9be7ff, roughness: 0.35, flatShading: true });
    const loopPts = [];

    for (let i = 0; i < poleCoords.length; i++) {
      const p = poleCoords[i];
      const next = poleCoords[(i + 1) % poleCoords.length];

      const group = new THREE.Group();
      group.position.set(p.x, 0, p.z);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, poleHeight, 7), poleMat);
      post.position.y = poleHeight * 0.5;
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);

      const crossarm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.22), poleMat);
      crossarm.position.y = poleHeight - 0.55;
      crossarm.rotation.y = Math.atan2(next.x - p.x, next.z - p.z) + Math.PI / 2;
      crossarm.castShadow = true;
      group.add(crossarm);

      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.26, 6), insMat);
      ins.position.set(0, poleHeight - 0.32, 0);
      group.add(ins);

      this.scene.add(group);
      this.poles.push({ x: p.x, z: p.z, radius: 0.3, height: poleHeight });

      const anchor = new THREE.Vector3(p.x, poleHeight - 0.22, p.z);
      const nextAnchor = new THREE.Vector3(next.x, poleHeight - 0.22, next.z);
      const sagMid = anchor.clone().lerp(nextAnchor, 0.5);
      sagMid.y -= 2.4;
      loopPts.push(anchor, sagMid);
    }

    // Continuous closed Perimeter Powerline Loop!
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

  _buildClotheslines() {
    const d = this.world.decks;
    const pairs = [[0, 1], [1, 2], [2, 3], [3, 4]];
    const shirtColors = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0xffffff, 0xff924c];

    for (const [iA, iB] of pairs) {
      const a = new THREE.Vector3(d[iA].x, d[iA].y, d[iA].z);
      const b = new THREE.Vector3(d[iB].x, d[iB].y, d[iB].z);
      const mid = a.clone().lerp(b, 0.5);
      mid.y -= 1.5;

      const spline = this._addSpline('CLOTHESLINE GRIND', 'clothesline', [a, mid, b], 0.075, 0xf2f4f8, 42, false);

      const itemCount = 7;
      for (let k = 1; k < itemCount; k++) {
        const t = k / itemCount;
        const pos = spline.curve.getPointAt(t);
        const tan = spline.curve.getTangentAt(t);
        const mat = new THREE.MeshStandardMaterial({
          color: shirtColors[(k + iA * 2) % shirtColors.length],
          roughness: 0.85,
          flatShading: true
        });
        const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.65), mat);
        const pivot = new THREE.Group();
        pivot.position.copy(pos);
        pivot.rotation.y = Math.atan2(tan.x, tan.z);
        cloth.position.y = -0.45;
        cloth.castShadow = true;
        pivot.add(cloth);
        this.scene.add(pivot);
        this.laundryItems.push({ pivot, phase: Math.random() * Math.PI * 2 });
      }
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

  _populateSplineFlowAcorns() {
    for (let i = 0; i < this.splines.length; i++) {
      const s = this.splines[i];
      if (s === this.perimeterLoopSpline) {
        for (let k = 0; k < 16; k++) {
          const pt = s.curve.getPointAt(k / 16).clone();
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

  findNearestPoint(pos, maxDist = 2.0, excludeId = -1) {
    let best = null;
    let bestDistSq = maxDist * maxDist;

    for (const spline of this.splines) {
      if (spline.id === excludeId) continue;

      if (
        pos.x < spline.box.min.x - maxDist || pos.x > spline.box.max.x + maxDist ||
        pos.y < spline.box.min.y - maxDist || pos.y > spline.box.max.y + maxDist ||
        pos.z < spline.box.min.z - maxDist || pos.z > spline.box.max.z + maxDist
      ) {
        continue;
      }

      for (const s of spline.samples) {
        const dSq = pos.distanceToSquared(s.pos);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          best = {
            spline,
            t: s.t,
            point: s.pos,
            tangent: s.tan,
            dist: Math.sqrt(dSq)
          };
        }
      }
    }
    return best;
  }

  update(dt, squirrelPos, speed, activeState) {
    this.time += dt;

    for (const item of this.laundryItems) {
      item.pivot.rotation.z = Math.sin(this.time * 3.2 + item.phase) * 0.22;
    }

    const highSpeedFactor = THREE.MathUtils.clamp((speed - 10.0) / 7.5, 0, 1);
    const stuntBoost = (activeState === 'GRIND' || activeState === 'WALLRUN' || activeState === 'GLIDE') ? 0.85 : 0;
    const visionStrength = Math.max(highSpeedFactor, stuntBoost);
    const range = 30.0;
    const smooth = Math.min(1, dt * 8.0);

    for (const s of this.splines) {
      let targetGlow = 0;
      if (
        visionStrength > 0.02 &&
        squirrelPos.x >= s.box.min.x - range && squirrelPos.x <= s.box.max.x + range &&
        squirrelPos.z >= s.box.min.z - range && squirrelPos.z <= s.box.max.z + range
      ) {
        let minDist = Infinity;
        for (let i = 0; i < s.samples.length; i += 5) {
          const d = squirrelPos.distanceTo(s.samples[i].pos);
          if (d < minDist) minDist = d;
        }
        const proximity = THREE.MathUtils.clamp(1 - minDist / range, 0, 1);
        targetGlow = visionStrength * proximity * 1.15;
      }
      s.material.emissiveIntensity += (targetGlow - s.material.emissiveIntensity) * smooth;
    }

    for (const f of this.world.fences) {
      const d = Math.hypot(squirrelPos.x - f.x, squirrelPos.z - f.z);
      const proximity = THREE.MathUtils.clamp(1 - (d - f.halfZ) / range, 0, 1);
      if (f.visionMat) {
        const targetGlow = visionStrength * proximity * 1.05;
        f.visionMat.emissiveIntensity += (targetGlow - f.visionMat.emissiveIntensity) * smooth;
      }
    }

    for (const b of this.world.bouncers) {
      const d = Math.hypot(squirrelPos.x - b.x, squirrelPos.z - b.z);
      const proximity = THREE.MathUtils.clamp(1 - d / range, 0, 1);
      const targetGlow = visionStrength * proximity * 0.95;
      for (const m of b.visionMats) {
        m.emissiveIntensity += (targetGlow - m.emissiveIntensity) * smooth;
      }
    }
  }
}
