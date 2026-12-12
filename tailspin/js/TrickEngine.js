import * as THREE from 'three';

const AIR_TRICKS = {
  TAILWHIP:   { name: 'TAIL-WHIP 360',   points: 350, duration: 0.42, pitch: 1.15 },
  ACORNTUCK:  { name: 'ACORN TUCK GRAB', points: 300, duration: 0.40, pitch: 0.95 },
  FRONTFLIP:  { name: 'FRONTFLIP',       points: 450, duration: 0.46, pitch: 1.05 },
  BARRELROLL: { name: 'BARREL ROLL',     points: 400, duration: 0.42, pitch: 1.25 }
};

export class TrickEngine {
  constructor(sound, hud) {
    this.sound = sound;
    this.hud = hud;

    this.totalScore = 0;
    this.active = false;
    this.basePoints = 0;
    this.multiplier = 0;
    this.chain = [];
    this.lastTrickName = '';

    // 1.5-second Scurry Link grace window on landing
    this.graceWindow = 1.5;
    this.graceTimer = 0;

    // Active airborne trick animation state
    this.activeTrick = null;
    this.trickCooldown = 0;

    // Drama Bail ("INSURANCE FRAUD") tracking
    this.dramaEligible = false;
    this.dramaPendingPoints = 0;
    this.dramaTimer = 0;
    this.fraudQuips = [
      'MY SPINE!!',
      'CALL MY LAWYER!!',
      'SLIP & FALL EXPERT!!',
      'THAT TREE JUMPED OUT!!',
      'WORKERS COMP SECURED!!'
    ];
  }

  addTrick(name, points, allowRepeatMultiplier = false) {
    if (!this.active) {
      this.active = true;
      this.basePoints = 0;
      this.multiplier = 0;
      this.chain = [];
      this.lastTrickName = '';
    }

    this.graceTimer = this.graceWindow;
    this.basePoints += points;

    if (allowRepeatMultiplier || name !== this.lastTrickName) {
      this.multiplier += 1;
      this.chain.push(name);
      this.lastTrickName = name;
      this.hud.pulseCombo();
    }
  }

  addContinuousPoints(pts) {
    if (!this.active) return;
    this.basePoints += pts;
    this.graceTimer = this.graceWindow;
  }

  triggerAirTrick(type) {
    if (this.trickCooldown > 0) return false;
    const def = AIR_TRICKS[type];
    if (!def) return false;

    this.activeTrick = {
      type,
      name: def.name,
      elapsed: 0,
      duration: def.duration
    };
    this.trickCooldown = 0.28;
    this.addTrick(def.name, def.points, true);
    this.sound.playTrick(def.pitch);
    return true;
  }

  onIntentionalRagdoll() {
    if (this.active && this.basePoints > 0) {
      this.dramaPendingPoints = Math.floor(this.basePoints) * Math.max(1, this.multiplier);
      this.dramaEligible = true;
      this.dramaTimer = 4.0;
      this._clearCombo();
    }
  }

  onRagdollImpact(targetType) {
    if (this.dramaEligible && (targetType === 'tree' || targetType === 'fence')) {
      const bonus = Math.round(this.dramaPendingPoints * 1.25) + 500;
      this.totalScore += bonus;
      this.dramaEligible = false;
      this.dramaPendingPoints = 0;
      const quip = this.fraudQuips[Math.floor(Math.random() * this.fraudQuips.length)];
      this.hud.showInsuranceFraud(bonus, quip);
      this.sound.playFraudJackpot();
      return true;
    }
    return false;
  }

  bailCombo(reason = 'BAIL!') {
    if (this.active) {
      this._clearCombo();
      this.hud.showBailFlash(reason);
      this.sound.playBail();
    }
    this.dramaEligible = false;
    this.activeTrick = null;
  }

  bankCombo() {
    if (!this.active) return;
    const payout = Math.floor(this.basePoints) * Math.max(1, this.multiplier);
    if (payout > 0) {
      this.totalScore += payout;
      this.hud.showBankFlash(payout);
      this.sound.playBank();
    }
    this._clearCombo();
  }

  _clearCombo() {
    this.active = false;
    this.basePoints = 0;
    this.multiplier = 0;
    this.chain = [];
    this.lastTrickName = '';
    this.graceTimer = 0;
  }

  update(dt, state, grounded) {
    this.trickCooldown = Math.max(0, this.trickCooldown - dt);

    if (this.activeTrick) {
      this.activeTrick.elapsed += dt;
      if (this.activeTrick.elapsed >= this.activeTrick.duration || grounded) {
        this.activeTrick = null;
      }
    }

    if (this.dramaEligible) {
      this.dramaTimer -= dt;
      if (this.dramaTimer <= 0 || state !== 'RAGDOLL') {
        if (this.dramaEligible && state !== 'RAGDOLL') {
          this.hud.showBailFlash('COMBO DROPPED!');
        }
        this.dramaEligible = false;
        this.dramaPendingPoints = 0;
      }
    }

    if (!this.active) return;

    const isStuntState =
      !grounded ||
      state === 'GRIND' ||
      state === 'WALLRUN' ||
      state === 'CLIMB' ||
      state === 'MANUAL';

    if (isStuntState) {
      this.graceTimer = this.graceWindow;
    } else if (state !== 'RAGDOLL') {
      this.graceTimer -= dt;
      if (this.graceTimer <= 0) {
        this.bankCombo();
      }
    }
  }

  getHudState() {
    return {
      totalScore: this.totalScore,
      active: this.active,
      basePoints: this.basePoints,
      multiplier: Math.max(1, this.multiplier),
      chain: this.chain,
      graceRatio: this.active ? THREE.MathUtils.clamp(this.graceTimer / this.graceWindow, 0, 1) : 0
    };
  }
}
```

---

### 5. `js/TestWorld.js`

```javascript
import * as THREE from 'three';

export class TestWorld {
  constructor(scene) {
    this.scene = scene;
    this.parkRadius = 56;

    this.trees = [];
    this.fences = [];
    this.ramps = [];
    this.umbrellas = [];
    this.boxes = [];
    this.clouds = [];

    this.particles = [];
    this.shockwaves = [];
    this.particleGeo = new THREE.DodecahedronGeometry(0.13, 0);

    this._buildEnvironment();
    this._buildTrees();
    this._buildWallRunFences();
    this._buildRamps();
    this._buildUmbrellas();
    this._buildParkProps();
  }

  _mat(color, roughness = 0.85, metalness = 0.02, emissiveColor = null) {
    const opts = { color, roughness, metalness, flatShading: true };
    if (emissiveColor !== null) {
      opts.emissive = new THREE.Color(emissiveColor);
      opts.emissiveIntensity = 0;
    }
    return new THREE.MeshStandardMaterial(opts);
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x78ceff);
    this.scene.fog = new THREE.FogExp2(0x9bdcff, 0.005);

    const groundGeo = new THREE.CircleGeometry(this.parkRadius + 14, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(groundGeo, this._mat(0x63c74d, 0.92));
    ground.receiveShadow = true;
    this.scene.add(ground);

    const patchMat1 = this._mat(0x74d658, 0.94);
    const patchMat2 = this._mat(0xdcb97a, 0.95);

    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.8, 0.05, 16), patchMat2);
    plaza.position.y = 0.01;
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    const ringPath = new THREE.Mesh(new THREE.RingGeometry(21, 24.5, 32), patchMat2);
    ringPath.rotation.x = -Math.PI / 2;
    ringPath.position.y = 0.02;
    ringPath.receiveShadow = true;
    this.scene.add(ringPath);

    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const dist = 14 + (i % 3) * 11;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.04, 7), patchMat1);
      p.position.set(Math.cos(ang) * dist, 0.015, Math.sin(ang) * dist);
      p.receiveShadow = true;
      this.scene.add(p);
    }

    const curbSegments = 36;
    const curbMat = this._mat(0xc8c3b8, 0.9);
    const bushMatA = this._mat(0x3a9d3f, 0.9);
    const bushMatB = this._mat(0x4eb849, 0.9);

    for (let i = 0; i < curbSegments; i++) {
      const a = (i / curbSegments) * Math.PI * 2;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1.3, 1.2), curbMat);
      wall.position.set(Math.cos(a) * this.parkRadius, 0.65, Math.sin(a) * this.parkRadius);
      wall.rotation.y = -a + Math.PI / 2;
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.scene.add(wall);

      const bush = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.2 + (i % 3) * 0.7, 0),
        i % 2 === 0 ? bushMatA : bushMatB
      );
      bush.position.set(Math.cos(a) * (this.parkRadius + 2.8), 1.6, Math.sin(a) * (this.parkRadius + 2.8));
      bush.scale.set(1.2, 0.85, 1.2);
      bush.castShadow = true;
      this.scene.add(bush);
    }

    const cloudMat = this._mat(0xffffff, 1.0);
    for (let i = 0; i < 10; i++) {
      const group = new THREE.Group();
      const puffCount = 3 + (i % 3);
      for (let j = 0; j < puffCount; j++) {
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(2.8 + (j === 1 ? 1.2 : 0), 0), cloudMat);
        puff.position.set((j - 1) * 2.5, (j % 2) * 0.8, (j % 2) * 0.9);
        puff.scale.set(1.2, 0.72, 1.0);
        group.add(puff);
      }
      group.position.set((Math.random() - 0.5) * 110, 34 + Math.random() * 14, (Math.random() - 0.5) * 110);
      this.scene.add(group);
      this.clouds.push({ mesh: group, speed: 0.6 + Math.random() * 0.7 });
    }
  }

  _buildTrees() {
    const treeConfigs = [
      { x: -12, z: -14, radius: 1.05, height: 15.5, canopyRadius: 5.2, leafColor: 0x3eb84c },
      { x:  14, z: -16, radius: 1.15, height: 18.0, canopyRadius: 5.8, leafColor: 0x4fd153 },
      { x:  22, z:   8, radius: 1.00, height: 14.5, canopyRadius: 4.9, leafColor: 0x35a849 },
      { x: -20, z:  12, radius: 1.20, height: 19.5, canopyRadius: 6.0, leafColor: 0x57cc47 },
      { x:   0, z:  24, radius: 1.10, height: 16.5, canopyRadius: 5.4, leafColor: 0x3dbf58 }
    ];

    const barkMat = this._mat(0x7c5032, 0.95);
    const rootMat = this._mat(0x694228, 0.95);

    for (const cfg of treeConfigs) {
      const group = new THREE.Group();
      group.position.set(cfg.x, 0, cfg.z);

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(cfg.radius * 0.88, cfg.radius * 1.12, cfg.height, 9),
        barkMat
      );
      trunk.position.y = cfg.height * 0.5;
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      group.add(trunk);

      for (let r = 0; r < 5; r++) {
        const ang = (r / 5) * Math.PI * 2;
        const root = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6, 5), rootMat);
        root.position.set(Math.cos(ang) * cfg.radius * 0.95, 0.45, Math.sin(ang) * cfg.radius * 0.95);
        root.rotation.z = -Math.cos(ang) * 0.65;
        root.rotation.x = Math.sin(ang) * 0.65;
        root.castShadow = true;
        group.add(root);
      }

      const leafMatA = this._mat(cfg.leafColor, 0.86);
      const leafMatB = this._mat(new THREE.Color(cfg.leafColor).offsetHSL(0.02, 0.04, 0.08), 0.86);

      const lowerCanopy = new THREE.Mesh(new THREE.DodecahedronGeometry(cfg.canopyRadius, 1), leafMatA);
      lowerCanopy.position.y = cfg.height - 0.6;
      lowerCanopy.scale.set(1.05, 0.52, 1.05);
      lowerCanopy.castShadow = true;
      lowerCanopy.receiveShadow = true;
      group.add(lowerCanopy);

      const upperCanopy = new THREE.Mesh(new THREE.DodecahedronGeometry(cfg.canopyRadius * 0.76, 1), leafMatB);
      upperCanopy.position.y = cfg.height + 1.6;
      upperCanopy.scale.set(1.0, 0.55, 1.0);
      upperCanopy.castShadow = true;
      upperCanopy.receiveShadow = true;
      group.add(upperCanopy);

      const canopyTopY = cfg.height + cfg.canopyRadius * 0.76 * 0.55 + 1.3;
      this.scene.add(group);
      this.trees.push({
        x: cfg.x,
        z: cfg.z,
        radius: cfg.radius,
        height: cfg.height,
        canopyY: canopyTopY,
        canopyRadius: cfg.canopyRadius * 0.82
      });
    }
  }

  _buildWallRunFences() {
    const fenceConfigs = [
      { x:  0,   z: -9,  length: 15, height: 3.6, thickness: 0.45, yaw: 0.08 },
      { x:  13,  z:  0,  length: 14, height: 3.6, thickness: 0.45, yaw: Math.PI * 0.46 },
      { x: -13,  z:  1,  length: 15, height: 3.6, thickness: 0.45, yaw: -Math.PI * 0.44 },
      { x:  10,  z: 18,  length: 13, height: 3.6, thickness: 0.45, yaw: -0.35 },
      { x: -10,  z: 19,  length: 13, height: 3.6, thickness: 0.45, yaw: 0.35 }
    ];

    const plankMat = this._mat(0xc98a4b, 0.88);
    const postMat = this._mat(0x8c592c, 0.92);

    for (const cfg of fenceConfigs) {
      const group = new THREE.Group();
      group.position.set(cfg.x, 0, cfg.z);
      group.rotation.y = cfg.yaw;

      const mainBody = new THREE.Mesh(new THREE.BoxGeometry(cfg.thickness, cfg.height, cfg.length), plankMat);
      mainBody.position.y = cfg.height * 0.5;
      mainBody.castShadow = true;
      mainBody.receiveShadow = true;
      group.add(mainBody);

      const visionMat = this._mat(0xff6b35, 0.7, 0.02, 0xff5a00);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(cfg.thickness + 0.05, 0.42, cfg.length - 0.3), visionMat);
      stripe.position.y = cfg.height * 0.62;
      group.add(stripe);

      const postCount = Math.max(3, Math.round(cfg.length / 2.8) + 1);
      for (let i = 0; i < postCount; i++) {
        const zOff = -cfg.length * 0.5 + (i / (postCount - 1)) * cfg.length;
        const post = new THREE.Mesh(new THREE.BoxGeometry(cfg.thickness + 0.14, cfg.height + 0.25, 0.28), postMat);
        post.position.set(0, (cfg.height + 0.25) * 0.5, zOff);
        post.castShadow = true;
        group.add(post);
      }

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(cfg.thickness + 0.18, 0.22, cfg.length + 0.2), postMat);
      topRail.position.y = cfg.height + 0.08;
      topRail.castShadow = true;
      topRail.receiveShadow = true;
      group.add(topRail);

      this.scene.add(group);

      const cos = Math.cos(cfg.yaw);
      const sin = Math.sin(cfg.yaw);
      this.fences.push({
        id: this.fences.length,
        x: cfg.x,
        z: cfg.z,
        halfX: cfg.thickness * 0.5,
        halfY: cfg.height * 0.5,
        height: cfg.height,
        halfZ: cfg.length * 0.5,
        yaw: cfg.yaw,
        cos,
        sin,
        normalPosX: new THREE.Vector3(cos, 0, -sin),
        tangentPosZ: new THREE.Vector3(sin, 0, cos),
        visionMat
      });
    }
  }

  _buildRamps() {
    const rampConfigs = [
      { x:  0,   z:  5,   width: 4.2, length: 6.5, height: 2.3, yaw: Math.PI },
      { x:  6.5, z: -17,  width: 4.0, length: 6.5, height: 2.5, yaw: 0.45 },
      { x: -18,  z: -4,   width: 4.2, length: 6.8, height: 2.4, yaw: -0.3 },
      { x:  19,  z: -6,   width: 4.0, length: 6.2, height: 2.2, yaw: Math.PI * 0.85 }
    ];

    const woodMat = this._mat(0xdba159, 0.85);
    const trimMat = this._mat(0xffba42, 0.78);

    for (const cfg of rampConfigs) {
      const group = new THREE.Group();
      group.position.set(cfg.x, 0, cfg.z);
      group.rotation.y = cfg.yaw;

      const shape = new THREE.Shape();
      shape.moveTo(-cfg.length * 0.5, 0);
      shape.lineTo(cfg.length * 0.5, 0);
      shape.lineTo(cfg.length * 0.5, cfg.height);
      shape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, { depth: cfg.width, bevelEnabled: false });
      extrudeGeo.translate(0, 0, -cfg.width * 0.5);
      extrudeGeo.rotateY(-Math.PI / 2);

      const mesh = new THREE.Mesh(extrudeGeo, woodMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);

      const slopeLen = Math.hypot(cfg.length, cfg.height);
      const slopeAngle = Math.atan2(cfg.height, cfg.length);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(cfg.width + 0.04, 0.08, 0.65), trimMat);
      lip.position.set(0, cfg.height - 0.16, cfg.length * 0.5 - 0.35);
      lip.rotation.x = -slopeAngle;
      group.add(lip);

      this.scene.add(group);

      this.ramps.push({
        x: cfg.x,
        z: cfg.z,
        width: cfg.width,
        length: cfg.length,
        height: cfg.height,
        yaw: cfg.yaw,
        cos: Math.cos(cfg.yaw),
        sin: Math.sin(cfg.yaw),
        slopeAngle,
        slopeLen
      });
    }
  }

  _buildUmbrellas() {
    const umbrellaConfigs = [
      { x: -6.5, z: -2.5, canopyY: 3.1, canopyRadius: 2.8, colorA: 0xff4f5e, colorB: 0xfff8e7, bounceVel: 24.5 },
      { x:  7.8, z:  9.5, canopyY: 3.1, canopyRadius: 2.8, colorA: 0x00c2ba, colorB: 0xffe066, bounceVel: 25.5 }
    ];

    const poleMat = this._mat(0xd8dfe6, 0.4, 0.6);
    const baseMat = this._mat(0x525d69, 0.7, 0.3);

    for (const cfg of umbrellaConfigs) {
      const root = new THREE.Group();
      root.position.set(cfg.x, 0, cfg.z);

      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 0.25, 8), baseMat);
      stand.position.y = 0.125;
      stand.castShadow = true;
      stand.receiveShadow = true;
      root.add(stand);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, cfg.canopyY, 8), poleMat);
      pole.position.y = cfg.canopyY * 0.5;
      pole.castShadow = true;
      root.add(pole);

      const canopyGroup = new THREE.Group();
      canopyGroup.position.y = cfg.canopyY;

      const segments = 10;
      const matA = this._mat(cfg.colorA, 0.6, 0.02, 0xff5a00);
      const matB = this._mat(cfg.colorB, 0.6, 0.02, 0xff5a00);
      const sliceAngle = (Math.PI * 2) / segments;

      for (let i = 0; i < segments; i++) {
        const sliceGeo = new THREE.ConeGeometry(
          cfg.canopyRadius,
          0.95,
          2,
          1,
          false,
          i * sliceAngle,
          sliceAngle + 0.01
        );
        const slice = new THREE.Mesh(sliceGeo, i % 2 === 0 ? matA : matB);
        slice.position.y = 0.25;
        slice.castShadow = true;
        slice.receiveShadow = true;
        canopyGroup.add(slice);
      }

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), poleMat);
      finial.position.y = 0.8;
      canopyGroup.add(finial);

      root.add(canopyGroup);
      this.scene.add(root);

      this.umbrellas.push({
        x: cfg.x,
        z: cfg.z,
        poleRadius: 0.22,
        canopyY: cfg.canopyY + 0.45,
        canopyRadius: cfg.canopyRadius,
        bounceVel: cfg.bounceVel,
        canopyGroup,
        visionMats: [matA, matB],
        squish: 0,
        squishVel: 0
      });
    }
  }

  _buildParkProps() {
    const rockMat = this._mat(0x8e969e, 0.92);
    const benchWood = this._mat(0xb8763e, 0.85);
    const benchIron = this._mat(0x3a424a, 0.6, 0.4);

    const rockPositions = [
      { x: -5, z: 12, s: 1.2 },
      { x: 18, z: 16, s: 1.5 },
      { x: -24, z: -12, s: 1.7 },
      { x: 4, z: -24, s: 1.35 }
    ];

    for (const r of rockPositions) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r.s, 0), rockMat);
      rock.position.set(r.x, r.s * 0.55, r.z);
      rock.scale.set(1.2, 0.72, 1.0);
      rock.rotation.set(0.3, r.x, 0.2);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.scene.add(rock);

      this.boxes.push({ x: r.x, y: r.s * 0.45, z: r.z, hx: r.s * 0.95, hy: r.s * 0.55, hz: r.s * 0.85 });
    }

    const benches = [
      { x: -7, z: 6.5, rot: 0.4 },
      { x: 6, z: -3.5, rot: -0.6 }
    ];

    for (const b of benches) {
      const g = new THREE.Group();
      g.position.set(b.x, 0, b.z);
      g.rotation.y = b.rot;

      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.8), benchWood);
      seat.position.y = 0.65;
      seat.castShadow = true;
      seat.receiveShadow = true;
      g.add(seat);

      const back = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 0.14), benchWood);
      back.position.set(0, 1.1, -0.35);
      back.rotation.x = -0.18;
      back.castShadow = true;
      g.add(back);

      for (const lx of [-1.05, 1.05]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65, 0.75), benchIron);
        leg.position.set(lx, 0.325, 0);
        leg.castShadow = true;
        g.add(leg);
      }

      this.scene.add(g);
      this.boxes.push({ x: b.x, y: 0.45, z: b.z, hx: 1.2, hy: 0.45, hz: 0.65 });
    }
  }

  spawnParticles(pos, count, color, speed = 4.5, life = 0.45, scale = 1.0) {
    const mat = this._mat(color, 0.9);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.copy(pos);
      mesh.scale.setScalar(scale * (0.65 + Math.random() * 0.7));
      this.scene.add(mesh);

      const a = Math.random() * Math.PI * 2;
      const up = 0.35 + Math.random() * 0.9;
      const spd = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(a) * spd, up * spd, Math.sin(a) * spd),
        life,
        maxLife: life
      });
    }
  }

  spawnShockwave(pos) {
    const ringGeo = new THREE.TorusGeometry(0.55, 0.09, 6, 20);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff35c, transparent: true, opacity: 0.95 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(pos);
    ring.position.y += 0.4;
    ring.rotation.x = Math.PI / 2;
    this.scene.add(ring);

    const ring2Geo = new THREE.TorusGeometry(0.45, 0.06, 6, 16);
    const ring2Mat = new THREE.MeshBasicMaterial({ color: 0xff6b35, transparent: true, opacity: 0.9 });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.position.copy(ring.position);
    ring2.rotation.x = Math.PI / 2;
    this.scene.add(ring2);

    this.shockwaves.push(
      { mesh: ring, age: 0, maxAge: 0.55, speed: 17 },
      { mesh: ring2, age: -0.06, maxAge: 0.55, speed: 14 }
    );
  }

  triggerUmbrellaSquish(umbrella) {
    umbrella.squishVel = -10.5;
    this.spawnParticles(
      new THREE.Vector3(umbrella.x, umbrella.canopyY + 0.3, umbrella.z),
      12,
      0xffe066,
      7.5,
      0.55,
      1.25
    );
  }

  update(dt) {
    for (const c of this.clouds) {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 65) c.mesh.position.x = -65;
    }

    for (const u of this.umbrellas) {
      const acc = -140 * u.squish - 9.5 * u.squishVel;
      u.squishVel += acc * dt;
      u.squish += u.squishVel * dt;
      const sy = Math.max(0.55, 1 + u.squish * 0.5);
      const sxz = 1 - u.squish * 0.28;
      u.canopyGroup.scale.set(sxz, sy, sxz);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += 5 * dt;
      p.mesh.rotation.y += 4 * dt;
      p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.age += dt;
      if (s.age < 0) continue;
      if (s.age >= s.maxAge) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mesh.material.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = s.age / s.maxAge;
      const scale = 1 + t * s.speed;
      s.mesh.scale.set(scale, scale, 1 + t * 2.5);
      s.mesh.material.opacity = (1 - t) * 0.92;
    }
  }
}
