import * as THREE from 'three';

const textureCache = new Map();

export function createProceduralTexture(kind) {
  if (textureCache.has(kind)) return textureCache.get(kind);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (kind === 'suburb_ground') {
    // Muted autumn lawn with leaf scatter
    ctx.fillStyle = '#333b2d';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const tone = Math.random();
      ctx.fillStyle = tone > 0.92 ? '#6e5233' : tone > 0.5 ? '#3d4635' : '#2a3125';
      ctx.fillRect(x, y, 3, 3);
    }
  } else if (kind === 'asphalt_ground') {
    // Cracked dark wet highway asphalt
    ctx.fillStyle = '#252825';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2200; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const shade = 28 + Math.floor(Math.random() * 22);
      ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade})`;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.strokeStyle = 'rgba(12, 14, 12, 0.55)';
    ctx.lineWidth = 1.5;
    for (let c = 0; c < 6; c++) {
      ctx.beginPath();
      let cx = Math.random() * 256;
      let cy = Math.random() * 256;
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (Math.random() - 0.5) * 40;
        cy += (Math.random() - 0.5) * 40;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  } else if (kind === 'siding') {
    ctx.fillStyle = '#8b8578';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let y = 0; y < 256; y += 16) {
      ctx.fillRect(0, y, 256, 2);
    }
  } else {
    ctx.fillStyle = '#5c5549';
    ctx.fillRect(0, 0, 256, 256);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.userData.shared = true;
  textureCache.set(kind, texture);
  return texture;
}

export class PrefabRegistry {
  constructor() {
    /** @type {Map<string, (opts: object) => { group: THREE.Group, update?: (dt: number, t: number) => void }>} */
    this.builders = new Map();
    this._registerBuiltIns();
  }

  register(name, builderFn) {
    this.builders.set(name, builderFn);
  }

  unregister(name) {
    this.builders.delete(name);
  }

  build(name, opts = {}) {
    const builder = this.builders.get(name) || this.builders.get('box');
    return builder(opts);
  }

  _registerBuiltIns() {
    // 1. Stylized Survivor / NPC Humanoid with jacket, head, legs, pack, and breathing animation
    this.register('humanoid', (opts) => {
      const group = new THREE.Group();
      const coatColor = opts.color ?? 0x4f6d5a;
      const skinColor = opts.skinColor ?? 0xc8a387;
      const pantsColor = opts.pantsColor ?? 0x2d3138;
      const accentColor = opts.accentColor ?? 0x8a5b3c;

      const legs = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.65, 0.3),
        new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.9 })
      );
      legs.position.y = 0.325;
      legs.castShadow = true;
      group.add(legs);

      const upperBody = new THREE.Group();
      upperBody.position.y = 0.65;

      const torso = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.68, 0.34),
        new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.8 })
      );
      torso.position.y = 0.34;
      torso.castShadow = true;
      upperBody.add(torso);

      // Shoulders / Arms
      const armGeo = new THREE.BoxGeometry(0.16, 0.56, 0.18);
      const armMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.85 });
      const leftArm = new THREE.Mesh(armGeo, armMat);
      leftArm.position.set(-0.36, 0.32, 0);
      leftArm.castShadow = true;
      const rightArm = new THREE.Mesh(armGeo, armMat);
      rightArm.position.set(0.36, 0.32, 0);
      rightArm.castShadow = true;
      upperBody.add(leftArm, rightArm);

      // Backpack
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.45, 0.22),
        new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.9 })
      );
      pack.position.set(0, 0.35, -0.24);
      pack.castShadow = true;
      upperBody.add(pack);

      // Head + Hair Cap
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.34, 0.34),
        new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.75 })
      );
      head.position.y = 0.88;
      head.castShadow = true;
      upperBody.add(head);

      const hair = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.14, 0.36),
        new THREE.MeshStandardMaterial({ color: opts.hairColor ?? 0x2a231e, roughness: 0.9 })
      );
      hair.position.y = 1.03;
      upperBody.add(hair);

      group.add(upperBody);

      const phase = Math.random() * Math.PI * 2;
      return {
        group,
        update: (_dt, t) => {
          upperBody.position.y = 0.65 + Math.sin(t * 2.4 + phase) * 0.025;
        },
      };
    });

    // 2. Flickering Barrel Fire
    this.register('barrel_fire', () => {
      const group = new THREE.Group();
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.44, 1.05, 12),
        new THREE.MeshStandardMaterial({ color: 0x3b2c26, roughness: 0.9, metalness: 0.35 })
      );
      drum.position.y = 0.525;
      drum.castShadow = true;
      drum.receiveShadow = true;
      group.add(drum);

      const embers = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.36, 0.08, 10),
        new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xd93800, emissiveIntensity: 1.5 })
      );
      embers.position.y = 1.02;
      group.add(embers);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.65, 6),
        new THREE.MeshBasicMaterial({ color: 0xff9f38, transparent: true, opacity: 0.85 })
      );
      flame.position.y = 1.32;
      group.add(flame);

      const light = new THREE.PointLight(0xff8433, 9, 15);
      light.position.y = 1.6;
      group.add(light);

      return {
        group,
        update: (_dt, t) => {
          const flicker = Math.sin(t * 14) * 0.12 + Math.cos(t * 23) * 0.08;
          light.intensity = 8.5 + flicker * 8;
          flame.scale.set(1 + flicker * 0.4, 1 + flicker * 0.7, 1 + flicker * 0.4);
          flame.rotation.y = t * 2.5;
        },
      };
    });

    // 3. Suburban House / Shelter
    this.register('house', (opts) => {
      const group = new THREE.Group();
      const [w, h, d] = opts.scale || [6.5, 3.2, 5.2];
      const sidingTex = createProceduralTexture('siding');

      const walls = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color: opts.color ?? 0x8f8878, map: sidingTex, roughness: 0.9 })
      );
      walls.position.y = h / 2;
      walls.castShadow = true;
      walls.receiveShadow = true;
      group.add(walls);

      // Pitched Roof
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(w, d) * 0.78, 2.0, 4),
        new THREE.MeshStandardMaterial({ color: opts.roofColor ?? 0x3b3532, roughness: 0.95 })
      );
      roof.position.y = h + 1.0;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      group.add(roof);

      // Front Door
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.9, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x4a3324, roughness: 0.85 })
      );
      door.position.set(0, 0.95, d / 2 + 0.04);
      group.add(door);

      // Warm Interior Windows (lit or dark)
      const lit = opts.windowsLit !== false;
      const winMat = new THREE.MeshStandardMaterial({
        color: lit ? 0xf2d194 : 0x1d2326,
        emissive: lit ? 0xc98a32 : 0x000000,
        emissiveIntensity: lit ? 0.8 : 0,
        roughness: 0.3,
      });
      const winGeo = new THREE.BoxGeometry(1.1, 0.9, 0.1);
      const w1 = new THREE.Mesh(winGeo, winMat);
      w1.position.set(-w * 0.28, 1.6, d / 2 + 0.04);
      const w2 = new THREE.Mesh(winGeo, winMat);
      w2.position.set(w * 0.28, 1.6, d / 2 + 0.04);
      group.add(w1, w2);

      // Front Porch Deck
      const porch = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.85, 0.24, 1.6),
        new THREE.MeshStandardMaterial({ color: 0x594c3d, roughness: 0.95 })
      );
      porch.position.set(0, 0.12, d / 2 + 0.8);
      porch.receiveShadow = true;
      group.add(porch);

      return { group };
    });

    // 4. Station Wagon / Utility Vehicle
    this.register('car', (opts) => {
      const group = new THREE.Group();
      const bodyColor = opts.color ?? 0x4d5e58;

      const chassis = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.75, 4.4),
        new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.6, metalness: 0.25 })
      );
      chassis.position.y = 0.65;
      chassis.castShadow = true;
      chassis.receiveShadow = true;
      group.add(chassis);

      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.85, 0.68, 2.3),
        new THREE.MeshStandardMaterial({ color: 0x22292d, roughness: 0.3, metalness: 0.4 })
      );
      cabin.position.set(0, 1.32, -0.2);
      cabin.castShadow = true;
      group.add(cabin);

      const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12);
      wheelGeo.rotateZ(Math.PI / 2);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x161717, roughness: 0.95 });
      const offsets = [[-1.05, 0.36, 1.3], [1.05, 0.36, 1.3], [-1.05, 0.36, -1.3], [1.05, 0.36, -1.3]];
      offsets.forEach(([x, y, z]) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(x, y, z);
        w.castShadow = true;
        group.add(w);
      });

      if (opts.headlights) {
        const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff0c2 });
        const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.08), lampMat);
        l1.position.set(-0.68, 0.72, 2.21);
        const l2 = l1.clone();
        l2.position.x = 0.68;
        group.add(l1, l2);
      }

      return { group };
    });

    // 5. Autumn / Pine Tree
    this.register('tree', (opts) => {
      const group = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.28, 1.6, 8),
        new THREE.MeshStandardMaterial({ color: 0x453528, roughness: 0.95 })
      );
      trunk.position.y = 0.8;
      trunk.castShadow = true;
      group.add(trunk);

      const leafColor = opts.color ?? 0x4b5936;
      const c1 = new THREE.Mesh(
        new THREE.ConeGeometry(1.35, 2.4, 7),
        new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.9 })
      );
      c1.position.y = 2.4;
      c1.castShadow = true;

      const c2 = new THREE.Mesh(
        new THREE.ConeGeometry(1.0, 1.9, 7),
        new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.9 })
      );
      c2.position.y = 3.5;
      c2.castShadow = true;
      group.add(c1, c2);

      return { group };
    });

    // 6. Radio Table / Footlocker / Supply Crate
    this.register('radio_table', () => {
      const group = new THREE.Group();
      const table = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.75, 0.8),
        new THREE.MeshStandardMaterial({ color: 0x5e4a38, roughness: 0.9 })
      );
      table.position.y = 0.375;
      table.castShadow = true;
      group.add(table);

      const radio = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.32, 0.35),
        new THREE.MeshStandardMaterial({ color: 0x2f3530, roughness: 0.6, metalness: 0.4 })
      );
      radio.position.set(0, 0.91, 0);
      group.add(radio);

      const dial = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.1, 0.04),
        new THREE.MeshBasicMaterial({ color: 0xd49a4a })
      );
      dial.position.set(0, 0.92, 0.18);
      group.add(dial);

      const antenna = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.02, 0.9, 6),
        new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.8 })
      );
      antenna.position.set(0.2, 1.45, -0.05);
      group.add(antenna);

      return { group };
    });

    // 7. Streetlamp
    this.register('streetlamp', (opts) => {
      const group = new THREE.Group();
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.11, 4.6, 8),
        new THREE.MeshStandardMaterial({ color: 0x3b3e3b, metalness: 0.6, roughness: 0.5 })
      );
      pole.position.y = 2.3;
      pole.castShadow = true;
      group.add(pole);

      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.09, 0.09),
        new THREE.MeshStandardMaterial({ color: 0x3b3e3b, metalness: 0.6 })
      );
      arm.position.set(0.45, 4.5, 0);
      group.add(arm);

      const lit = opts.lit !== false;
      const bulb = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.14, 0.24),
        new THREE.MeshBasicMaterial({ color: lit ? 0xffe4a8 : 0x333333 })
      );
      bulb.position.set(0.95, 4.4, 0);
      group.add(bulb);

      if (lit) {
        const light = new THREE.PointLight(0xffd28a, 7, 14);
        light.position.set(0.95, 4.1, 0);
        group.add(light);
      }
      return { group };
    });

    // 8. Road Strip (flat asphalt decoration)
    this.register('road_strip', (opts) => {
      const group = new THREE.Group();
      const [w, d] = opts.scale ? [opts.scale[0], opts.scale[2]] : [5.5, 36];
      const road = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshStandardMaterial({ color: 0x262827, roughness: 0.95 })
      );
      road.rotation.x = -Math.PI / 2;
      road.position.y = 0.02;
      road.receiveShadow = true;
      group.add(road);

      const line = new THREE.Mesh(
        new THREE.PlaneGeometry(0.14, d * 0.92),
        new THREE.MeshBasicMaterial({ color: 0x998245 })
      );
      line.rotation.x = -Math.PI / 2;
      line.position.y = 0.025;
      group.add(line);

      return { group };
    });

    // 9. Zone Exit Signpost (pulsing travel beacon)
    this.register('zone_exit', () => {
      const group = new THREE.Group();
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x524b3d, roughness: 0.9 })
      );
      post.position.y = 1.1;
      post.castShadow = true;
      group.add(post);

      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.55, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x2d4a36, emissive: 0x1b3322, roughness: 0.7 })
      );
      sign.position.y = 2.05;
      sign.castShadow = true;
      group.add(sign);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 0.92, 24),
        new THREE.MeshBasicMaterial({ color: 0xd49a4a, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.05;
      group.add(ring);

      return {
        group,
        update: (_dt, t) => {
          const s = 1 + Math.sin(t * 3) * 0.08;
          ring.scale.set(s, s, 1);
        },
      };
    });

    // 10. Crate / Barricade / Generic Box fallback
    this.register('crate', (opts) => {
      const group = new THREE.Group();
      const [w, h, d] = opts.scale || [1.1, 0.8, 1.1];
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color: opts.color ?? 0x6e5d45, roughness: 0.9 })
      );
      box.position.y = h / 2;
      box.castShadow = true;
      box.receiveShadow = true;
      group.add(box);

      const strap = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.04, 0.1, d + 0.04),
        new THREE.MeshStandardMaterial({ color: 0x38342d, metalness: 0.5 })
      );
      strap.position.y = h * 0.72;
      group.add(strap);

      return { group };
    });

    this.register('box', (opts) => {
      const group = new THREE.Group();
      const [w, h, d] = opts.scale || [1, 1, 1];
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color: opts.color ?? 0x5c5549, roughness: 0.88 })
      );
      mesh.position.y = h / 2;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return { group };
    });
  }
}

export class RainSystem {
  constructor(scene, count = 420) {
    this.count = count;
    this.active = false;
    this.enabledBySetting = true;

    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 34;
      positions[i * 3 + 1] = Math.random() * 18;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 34;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: 0xaabcc9,
      size: 0.14,
      transparent: true,
      opacity: 0.45,
    });

    this.points = new THREE.Points(geometry, material);
    this.points.visible = false;
    scene.add(this.points);
  }

  setWeatherActive(isRaining) {
    this.active = Boolean(isRaining);
    this._syncVisibility();
  }

  setEnabledBySetting(enabled) {
    this.enabledBySetting = Boolean(enabled);
    this._syncVisibility();
  }

  _syncVisibility() {
    this.points.visible = this.active && this.enabledBySetting;
  }

  update(dt, centerPos) {
    if (!this.points.visible) return;
    this.points.position.set(centerPos.x, 0, centerPos.z);
    const pos = this.points.geometry.attributes.position;
    for (let i = 0; i < this.count; i++) {
      let y = pos.getY(i) - dt * 16;
      if (y < 0) y = 18;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }
}
