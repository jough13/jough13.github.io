import * as THREE from 'three';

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
      homePos: pos.clone(),
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      radius,
      label,
      points,
      category,
      hanging,
      homeHanging: hanging,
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
      const rot = tbl.rot || 0;
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      const toWorld = (lx, y, lz) => new THREE.Vector3(
        tbl.x + lx * cos + lz * sin,
        y,
        tbl.z - lx * sin + lz * cos
      );

      for (let i = 0; i < 3; i++) {
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.11, 0.36, 7),
          i % 2 === 0 ? cupRed : cupBlue
        );
        cup.castShadow = true;
        const pos = toWorld((i - 1) * 1.15, tbl.y + 0.18, i % 2 ? 0.45 : -0.45);
        this._registerProp(cup, pos, 0.22, 'CUP FLIP CHAOS', 110, 'picnic');
      }

      for (let j = 0; j < 2; j++) {
        const lx = j === 0 ? -0.65 : 0.65;
        const lz = j === 0 ? -0.15 : 0.2;

        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.06, 8), plateMat);
        plate.castShadow = true;
        this._registerProp(plate, toWorld(lx, tbl.y + 0.05, lz), 0.3, 'PLATE SMASH', 120, 'picnic');

        const sGroup = new THREE.Group();
        sGroup.rotation.y = rot;
        const bot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 0.38), breadMat);
        const mid = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.36), meatMat);
        mid.position.y = 0.06;
        const letc = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), lettuceMat);
        letc.position.y = 0.11;
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 0.38), breadMat);
        top.position.y = 0.16;
        top.castShadow = true;
        sGroup.add(bot, mid, letc, top);

        this._registerProp(sGroup, toWorld(lx, tbl.y + 0.15, lz), 0.26, 'PICNIC RUINED', 150, 'picnic');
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

        this.bus.emit('prop:smashed', {
          id: p.id,
          category: p.category,
          label: p.label,
          points: p.points,
          position: p.pos.clone()
        });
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
    const rSq = radius * radius;
    const power = opts.power ?? 16.0;
    const upPower = opts.upPower ?? 11.5;
    const filter = opts.filter || null;

    for (const p of this.props) {
      if (filter === 'mowerVault' && p.category !== 'gnome' && p.pos.distanceToSquared(origin) > 64) {
        continue;
      }

      const dx = p.pos.x - origin.x;
      const dz = p.pos.z - origin.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < rSq) {
        const dist = Math.max(0.5, Math.sqrt(dSq));
        p.hanging = false;
        p.awake = true;
        p.vel.set((dx / dist) * power, upPower + Math.random() * 5.0, (dz / dist) * power);
        p.angVel.set((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 22);
      }
    }
  }

  update(dt, ctx) {
    const squirrel = ctx.squirrel;
    const sqPos = squirrel.position;
    const sqVel = squirrel.velocity;
    const sqState = squirrel.state;
    const isKaiju = Boolean(squirrel.mutators && squirrel.mutators.giantKaiju);

    const sqSpeed = sqVel.length();
    const useKaijuHit = isKaiju && sqSpeed >= 1.5;
    const sqRadius = useKaijuHit ? 1.95 : (sqState === 'RAGDOLL' ? 0.65 : 0.52);
    const sqCenterOffsetY = useKaijuHit ? 0.7 : 0.35;
    const bound = this.world.worldHalf - 0.8;

    for (const p of this.props) {
      if (p.hitCooldown > 0) p.hitCooldown -= dt;

      const dx = p.pos.x - sqPos.x;
      const dy = p.pos.y - (sqPos.y + sqCenterOffsetY);
      const dz = p.pos.z - sqPos.z;
      const minD = p.radius + sqRadius;
      const dSq = dx * dx + dy * dy + dz * dz;

      if (dSq < minD * minD && p.hitCooldown <= 0) {
        const dist = Math.max(0.1, Math.sqrt(dSq));
        const nx = dx / dist;
        const nz = dz / dist;

        p.hanging = false;
        p.awake = true;
        p.hitCooldown = 0.45;

        let awardLabel = p.label;
        let awardPoints = p.points;

        if (useKaijuHit) {
          const kick = Math.max(12.5, sqSpeed * 1.45);
          p.vel.set(nx * kick, 7.5 + Math.random() * 4.5, nz * kick);
          p.angVel.set((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 22);
          awardLabel = `KAIJU ${p.label}`;
          awardPoints = Math.round(p.points * 1.25);
        } else {
          const kick = Math.max(8.5, sqSpeed * 1.15) * (sqState === 'RAGDOLL' ? 1.35 : 1.0);
          p.vel.set(
            nx * kick + sqVel.x * 0.45,
            4.5 + Math.min(8.0, sqSpeed * 0.35) + Math.random() * 2.5,
            nz * kick + sqVel.z * 0.45
          );
          p.angVel.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 18);
        }

        this.tricks.addChaosBonus(awardLabel, awardPoints);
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

        this.bus.emit('prop:smashed', {
          id: p.id,
          category: p.category,
          label: awardLabel,
          points: awardPoints,
          position: p.pos.clone()
        });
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

  onReset() {
    for (const p of this.props) {
      p.pos.copy(p.homePos);
      p.vel.set(0, 0, 0);
      p.angVel.set(0, 0, 0);
      p.hanging = p.homeHanging;
      p.awake = false;
      p.hitCooldown = 0;
      p.mesh.position.copy(p.homePos);
      p.mesh.rotation.set(0, 0, 0);
    }
  }

  dispose() {
    for (const unsub of this._unsubs) unsub();
    this._unsubs.length = 0;
    for (const p of this.props) {
      this.scene.remove(p.mesh);
    }
    this.props.length = 0;
  }
}
