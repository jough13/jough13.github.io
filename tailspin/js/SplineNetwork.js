import * as THREE from 'three';

export class SplineNetwork {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.splines = [];
    this.poles = [];

    this._buildOakBranches();
    this._buildPowerlines();
    this._buildFenceRails();
  }

  _addSpline(name, type, controlPoints, radius, color, tubularSegments = 48) {
    const curve = new THREE.CatmullRomCurve3(controlPoints, false, 'catmullrom', 0.45);
    const length = curve.getLength();

    const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, 7, false);
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: type === 'powerline' ? 0.5 : 0.88,
      metalness: type === 'powerline' ? 0.25 : 0.02,
      flatShading: true,
      emissive: new THREE.Color(0xff5a00),
      emissiveIntensity: 0
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    const sampleCount = Math.max(40, Math.round(length * 2.5));
    const samples = [];
    const center = new THREE.Vector3();
    for (let i = 0; i <= sampleCount; i++) {
      const t = i / sampleCount;
      const pos = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      samples.push({ t, pos, tan });
      center.add(pos);
    }
    center.divideScalar(samples.length);

    this.splines.push({
      id: this.splines.length,
      name,
      type,
      curve,
      length,
      radius,
      samples,
      mesh,
      material: mat,
      center
    });
  }

  _buildOakBranches() {
    const t = this.world.trees;
    const links = [
      [0, 1, 0.80, -1.6],
      [1, 2, 0.78, -1.5],
      [2, 4, 0.76, -1.4],
      [4, 3, 0.78, -1.7],
      [3, 0, 0.82, -1.5],
      [0, 2, 0.74, -2.4]
    ];

    for (const [idxA, idxB, heightFrac, droop] of links) {
      const a = t[idxA];
      const b = t[idxB];
      const p0 = new THREE.Vector3(a.x, a.height * heightFrac, a.z);
      const p3 = new THREE.Vector3(b.x, b.height * heightFrac, b.z);
      const dir = p3.clone().sub(p0);
      const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();

      const p1 = p0.clone().lerp(p3, 0.33).addScaledVector(perp, 1.4);
      p1.y += droop * 0.75;

      const p2 = p0.clone().lerp(p3, 0.67).addScaledVector(perp, -1.1);
      p2.y += droop;

      this._addSpline('OAK BRANCH GRIND', 'branch', [p0, p1, p2, p3], 0.32, 0x70462a, 54);
    }
  }

  _buildPowerlines() {
    const poleCoords = [
      { x: -15, z: -4,  h: 9.8 },
      { x:  12, z: -10, h: 10.4 },
      { x:  16, z:  13, h: 9.6 },
      { x: -12, z:  14, h: 10.2 }
    ];

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.92, flatShading: true });
    const insMat = new THREE.MeshStandardMaterial({ color: 0x9be7ff, roughness: 0.35, flatShading: true });
    const anchors = [];

    for (const p of poleCoords) {
      const group = new THREE.Group();
      group.position.set(p.x, 0, p.z);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, p.h, 7), poleMat);
      post.position.y = p.h * 0.5;
      post.castShadow = true;
      post.receiveShadow = true;
      group.add(post);

      const crossarm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 0.2), poleMat);
      crossarm.position.y = p.h - 0.5;
      crossarm.castShadow = true;
      group.add(crossarm);

      for (const ix of [-0.85, 0.85]) {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 6), insMat);
        ins.position.set(ix, p.h - 0.3, 0);
        group.add(ins);
      }

      this.scene.add(group);
      this.poles.push({ x: p.x, z: p.z, radius: 0.26, height: p.h });
      anchors.push(new THREE.Vector3(p.x, p.h - 0.32, p.z));
    }

    const wirePairs = [
      [0, 1, 2.3],
      [1, 2, 2.5],
      [2, 3, 2.4],
      [3, 0, 2.2],
      [0, 2, 3.0]
    ];

    for (const [iA, iB, sag] of wirePairs) {
      const a = anchors[iA];
      const b = anchors[iB];
      const mid1 = a.clone().lerp(b, 0.33);
      mid1.y -= sag * 0.85;
      const mid2 = a.clone().lerp(b, 0.67);
      mid2.y -= sag * 0.85;
      const center = a.clone().lerp(b, 0.5);
      center.y -= sag;

      this._addSpline('POWERLINE GRIND', 'powerline', [a, mid1, center, mid2, b], 0.085, 0x262c34, 48);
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

      this._addSpline('FENCE RAIL GRIND', 'rail', [start, mid, end], 0.13, 0xa86b34, 24);
    }
  }

  findNearestPoint(pos, maxDist = 2.0, excludeId = -1) {
    let best = null;
    let bestDistSq = maxDist * maxDist;

    for (const spline of this.splines) {
      if (spline.id === excludeId) continue;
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

  updateRunnersVision(dt, squirrelPos, speed, activeState) {
    const highSpeedFactor = THREE.MathUtils.clamp((speed - 10.0) / 7.5, 0, 1);
    const stuntBoost = (activeState === 'GRIND' || activeState === 'WALLRUN' || activeState === 'GLIDE') ? 0.85 : 0;
    const visionStrength = Math.max(highSpeedFactor, stuntBoost);
    const range = 27.0;
    const smooth = Math.min(1, dt * 8.0);

    for (const s of this.splines) {
      let minDist = Infinity;
      for (let i = 0; i < s.samples.length; i += 4) {
        const d = squirrelPos.distanceTo(s.samples[i].pos);
        if (d < minDist) minDist = d;
      }
      const proximity = THREE.MathUtils.clamp(1 - minDist / range, 0, 1);
      const targetGlow = visionStrength * proximity * 1.15;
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

    for (const u of this.world.umbrellas) {
      const d = Math.hypot(squirrelPos.x - u.x, squirrelPos.z - u.z);
      const proximity = THREE.MathUtils.clamp(1 - d / range, 0, 1);
      const targetGlow = visionStrength * proximity * 0.95;
      for (const m of u.visionMats) {
        m.emissiveIntensity += (targetGlow - m.emissiveIntensity) * smooth;
      }
    }
  }
}
