import * as THREE from 'three';

export class ChaosProps {
  constructor(scene, world, tricks, sound, drama = null, juice = null) {
    this.scene = scene;
    this.world = world;
    this.tricks = tricks;
    this.sound = sound;
    this.drama = drama;
    this.juice = juice;
    this.props = [];

    this._spawnPicnicChaos();
    this._spawnLawnGnomes();
    this._spawnBirdFeeders();
    this._spawnLooseAcorns();
  }

  _mat(color, roughness = 0.78) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04, flatShading: true });
  }

  _registerProp(mesh, pos, radius, label, points, category, hanging = false) {
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.props.push({
      id: this.props.length,
      mesh,
      pos: pos.clone(),
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      radius,
      label,
      points,
      category,
      hanging,
      awake: false,
      hitCooldown: 0
    });
  }

  _spawnPicnicChaos() {
    const cupRed = this._mat(0xe63946, 0.5);
    const cupBlue = this._mat(0x219ebc, 0.5);
    const plateMat = this._mat(0xfafafa, 0.6);
    const breadMat = this._mat(0xe8b974, 0.88);
    const lettuceMat = this._mat(0x52b788, 0.85);
    const meatMat = this._mat(0x8d3b2d, 0.85);

    for (const tbl of this.world.picnicTables) {
      for (let i = 0; i < 3; i++) {
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.11, 0.36, 7),
          i % 2 === 0 ? cupRed : cupBlue
        );
        cup.castShadow = true;
        const pos = new THREE.Vector3(tbl.x + (i - 1) * 1.15, tbl.y + 0.18, tbl.z + (i % 2 ? 0.45 : -0.45));
        this._registerProp(cup, pos, 0.22, 'CUP FLIP CHAOS', 110, 'picnic');
      }

      for (let j = 0; j < 2; j++) {
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.06, 8), plateMat);
        plate.castShadow = true;
        const px = tbl.x + (j === 0 ? -0.65 : 0.65);
        const pz = tbl.z + (j === 0 ? -0.15 : 0.2);
        this._registerProp(plate, new THREE.Vector3(px, tbl.y + 0.05, pz), 0.3, 'PLATE SMASH', 120, 'picnic');

        const sGroup = new THREE.Group();
        const bot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 0.38), breadMat);
        const mid = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.36), meatMat);
        mid.position.y = 0.06;
        const letc = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), lettuceMat);
        letc.position.y = 0.11;
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 0.38), breadMat);
        top.position.y = 0.16;
        top.castShadow = true;
        sGroup.add(bot, mid, letc, top);

        this._registerProp(sGroup, new THREE.Vector3(px, tbl.y + 0.15, pz), 0.26, 'PICNIC RUINED', 150, 'picnic');
      }
    }
  }

  _spawnLawnGnomes() {
    const hatMat = this._mat(0xe63946, 0.72);
    const tunicColors = [0x1d6fb8, 0x2a9d8f, 0x6a4c93, 0xe76f51];
    const skinMat = this._mat(0xffd6b3, 0.8);
    const beardMat = this._mat(0xffffff, 0.9);

    for (let i = 0; i < this.world.gnomeSpots.length; i++) {
      const spot = this.world.gnomeSpots[i];
      const g = new THREE.Group();

      const body = new THREE.Mesh(
        new THREE.ConeGeometry(0.34, 0.72, 7),
        this._mat(tunicColors[i % tunicColors.length], 0.82)
      );
      body.position.y = 0.36;
      body.castShadow = true;
      g.add(body);

      const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), skinMat);
      head.position.y = 0.78;
      head.castShadow = true;
      g.add(head);

      const beard = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.34, 6), beardMat);
      beard.rotation.x = Math.PI;
      beard.position.set(0, 0.62, 0.14);
      g.add(beard);

      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.62, 7), hatMat);
      hat.position.y = 1.22;
      hat.castShadow = true;
      g.add(hat);

      this._registerProp(g, new THREE.Vector3(spot.x, 0.02, spot.z), 0.48, 'GNOME PUNT', 180, 'gnome');
    }
  }

  _spawnBirdFeeders() {
    const woodMat = this._mat(0xd99b52, 0.85);
    const roofMat = this._mat(0x2a9d8f, 0.78);
    const seedMat = this._mat(0xf4d35e, 0.9);

    for (const h of this.world.feederHooks) {
      const g = new THREE.Group();

      const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.14, 7), woodMat);
      tray.position.y = -0.35;
      tray.castShadow = true;
      g.add(tray);

      const seedTube = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.58, 7), seedMat);
      seedTube.castShadow = true;
      g.add(seedTube);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.36, 7), roofMat);
      roof.position.y = 0.42;
      roof.castShadow = true;
      g.add(roof);

      this._registerProp(g, new THREE.Vector3(h.x, h.y, h.z), 0.55, 'FEEDER SMASH', 220, 'feeder', true);
    }
  }

  _spawnLooseAcorns() {
    const nutMat = this._mat(0xa86428, 0.75);
    const capMat = this._mat(0x633b18, 0.85);

    for (let i = 0; i < 6; i++) {
      const tree = this.world.trees[i];
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + i;
        const dist = tree.radius + 1.8 + (k % 2) * 1.1;
        const g = new THREE.Group();
        const nut = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), nutMat);
        nut.castShadow = true;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 6), capMat);
        cap.position.y = 0.2;
        g.add(nut, cap);

        this._registerProp(
          g,
          new THREE.Vector3(tree.x + Math.cos(ang) * dist, 0.22, tree.z + Math.sin(ang) * dist),
          0.26,
          'ACORN SCATTER',
          90,
          'acorn'
        );
      }
    }
  }

  blastFromScream(origin, radius = 12.0) {
    let blasted = 0;
    const rSq = radius * radius;

    for (const p of this.props) {
      const dx = p.pos.x - origin.x;
      const dy = p.pos.y - origin.y;
      const dz = p.pos.z - origin.z;
      const dSq = dx * dx + dy * dy + dz * dz;

      if (dSq < rSq) {
        const dist = Math.max(0.4, Math.sqrt(dSq));
        const power = (1 - dist / radius) * 18 + 7;
        p.hanging = false;
        p.awake = true;
        p.vel.set((dx / dist) * power, 6.5 + Math.random() * 6.5, (dz / dist) * power);
        p.angVel.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 18);
        blasted += 1;

        if (p.category === 'picnic' && this.drama) {
          this.drama.onPicnicPropKnocked(p.id);
        }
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

  update(dt, sqPos, sqVel, sqState) {
    const sqRadius = sqState === 'RAGDOLL' ? 0.65 : 0.52;
    const sqSpeed = sqVel.length();
    const bound = this.world.worldHalf - 0.8;

    for (const p of this.props) {
      if (p.hitCooldown > 0) p.hitCooldown -= dt;

      const dx = p.pos.x - sqPos.x;
      const dy = p.pos.y - (sqPos.y + 0.35);
      const dz = p.pos.z - sqPos.z;
      const minD = p.radius + sqRadius;
      const dSq = dx * dx + dy * dy + dz * dz;

      if (dSq < minD * minD && p.hitCooldown <= 0) {
        const dist = Math.max(0.1, Math.sqrt(dSq));
        const nx = dx / dist;
        const nz = dz / dist;
        const kick = Math.max(8.5, sqSpeed * 1.15) * (sqState === 'RAGDOLL' ? 1.35 : 1.0);

        p.hanging = false;
        p.awake = true;
        p.hitCooldown = 0.45;
        p.vel.set(
          nx * kick + sqVel.x * 0.45,
          4.5 + Math.min(8.0, sqSpeed * 0.35) + Math.random() * 2.5,
          nz * kick + sqVel.z * 0.45
        );
        p.angVel.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 18);

        this.tricks.addChaosBonus(p.label, p.points);
        this.sound.playChaosPop();
        this.world.spawnParticles(p.pos, 5, 0xfff35c, 4.5, 0.35, 0.7);

        // 40ms Hit-Stop + Micro Screen-Shake on high-speed prop smashes!
        if (this.juice && (sqSpeed > 13.5 || sqState === 'RAGDOLL' || p.category === 'gnome' || p.category === 'feeder')) {
          this.juice.triggerHitStop(0.04);
          this.juice.addScreenShake(0.26);
          if (p.category === 'gnome' || p.category === 'feeder') {
            this.juice.spawnComicText('NUTS!', '#ffba42');
          }
        }

        if (p.category === 'picnic' && this.drama) {
          this.drama.onPicnicPropKnocked(p.id);
        }
      }

      if (!p.awake || p.hanging) continue;

      p.vel.y -= 24.0 * dt;
      p.pos.addScaledVector(p.vel, dt);

      p.mesh.rotation.x += p.angVel.x * dt;
      p.mesh.rotation.y += p.angVel.y * dt;
      p.mesh.rotation.z += p.angVel.z * dt;

      if (p.pos.y < p.radius) {
        p.pos.y = p.radius;
        p.vel.y = p.vel.y < -1.8 ? -p.vel.y * 0.52 : 0;
        p.vel.x *= Math.exp(-3.4 * dt);
        p.vel.z *= Math.exp(-3.4 * dt);
        p.angVel.multiplyScalar(Math.exp(-3.2 * dt));
      }

      if (p.pos.x > bound) { p.pos.x = bound; p.vel.x *= -0.6; }
      else if (p.pos.x < -bound) { p.pos.x = -bound; p.vel.x *= -0.6; }
      if (p.pos.z > bound) { p.pos.z = bound; p.vel.z *= -0.6; }
      else if (p.pos.z < -bound) { p.pos.z = -bound; p.vel.z *= -0.6; }

      p.mesh.position.copy(p.pos);

      if (p.pos.y <= p.radius + 0.02 && p.vel.lengthSq() < 0.08 && p.angVel.lengthSq() < 0.25) {
        p.vel.set(0, 0, 0);
        p.angVel.set(0, 0, 0);
        p.awake = false;
      }
    }
  }
}
