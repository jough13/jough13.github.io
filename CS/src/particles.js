import * as THREE from 'three';

const MAX_FX_PARTICLES = 420;
const MAX_SHOCKWAVES = 6;
const MAX_FLASH_LIGHTS = 3;
const MAX_DAMAGE_NUMS = 24;

/**
 * Zero-allocation combat VFX manager:
 * - Pooled additive particles (metallic armor sparks, amber crit bursts, explosions, pickup motes)
 * - Expanding stylized shockwave rings
 * - Brief explosion point-lights that tint the snow amber
 * - Projected crisp monospace floating damage numbers
 */
export class EffectsManager {
  constructor(engine) {
    this.engine = engine;
    this.scene = engine.scene;
    this.camera = engine.camera;

    this._projVec = new THREE.Vector3();

    this._initParticlePool();
    this._initShockwaves();
    this._initFlashLights();
    this._initDamageNumbers();
  }

  _initParticlePool() {
    this.pPos = new Float32Array(MAX_FX_PARTICLES * 3);
    this.pVel = new Float32Array(MAX_FX_PARTICLES * 3);
    this.pCol = new Float32Array(MAX_FX_PARTICLES * 3);
    this.pBaseCol = new Float32Array(MAX_FX_PARTICLES * 3);
    this.pAge = new Float32Array(MAX_FX_PARTICLES);
    this.pLife = new Float32Array(MAX_FX_PARTICLES);
    this.pGrav = new Float32Array(MAX_FX_PARTICLES);
    this.pDrag = new Float32Array(MAX_FX_PARTICLES);
    this.pCursor = 0;

    for (let i = 0; i < MAX_FX_PARTICLES; i++) {
      this.pPos[i * 3 + 1] = -9999;
      this.pLife[i] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.42,
      map: this.engine.textures.particle,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.scene.add(this.points);
  }

  _initShockwaves() {
    this.shockwaves = [];
    const ringGeo = new THREE.RingGeometry(0.72, 1.0, 28);
    ringGeo.rotateX(-Math.PI * 0.5);

    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff9829,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);

      this.shockwaves.push({
        mesh,
        active: false,
        age: 0,
        life: 0.45,
        maxRadius: 11,
      });
    }
  }

  _initFlashLights() {
    this.flashLights = [];
    for (let i = 0; i < MAX_FLASH_LIGHTS; i++) {
      const light = new THREE.PointLight(0xff8c1a, 0, 32, 1.6);
      this.scene.add(light);
      this.flashLights.push({ light, age: 0, life: 0, peak: 0 });
    }
    this.lightCursor = 0;
  }

  _initDamageNumbers() {
    this.damageLayer = document.getElementById('damage-layer');
    this.damageNums = [];
    this.dmgCursor = 0;

    for (let i = 0; i < MAX_DAMAGE_NUMS; i++) {
      const el = document.createElement('div');
      el.className = 'dmg-num';
      el.style.display = 'none';
      if (this.damageLayer) this.damageLayer.appendChild(el);

      this.damageNums.push({
        el,
        active: false,
        worldPos: new THREE.Vector3(),
        driftX: 0,
        age: 0,
        life: 0.78,
      });
    }
  }

  _emitParticle(x, y, z, vx, vy, vz, r, g, b, life, gravity, drag) {
    const idx = this.pCursor;
    this.pCursor = (this.pCursor + 1) % MAX_FX_PARTICLES;
    const i3 = idx * 3;

    this.pPos[i3] = x;
    this.pPos[i3 + 1] = y;
    this.pPos[i3 + 2] = z;

    this.pVel[i3] = vx;
    this.pVel[i3 + 1] = vy;
    this.pVel[i3 + 2] = vz;

    this.pBaseCol[i3] = r;
    this.pBaseCol[i3 + 1] = g;
    this.pBaseCol[i3 + 2] = b;
    this.pCol[i3] = r;
    this.pCol[i3 + 1] = g;
    this.pCol[i3 + 2] = b;

    this.pAge[idx] = 0;
    this.pLife[idx] = life;
    this.pGrav[idx] = gravity;
    this.pDrag[idx] = drag;
  }

  _triggerLight(point, colorHex, peakIntensity, life) {
    const slot = this.flashLights[this.lightCursor];
    this.lightCursor = (this.lightCursor + 1) % MAX_FLASH_LIGHTS;
    slot.light.color.setHex(colorHex);
    slot.light.position.copy(point);
    slot.light.intensity = peakIntensity;
    slot.peak = peakIntensity;
    slot.age = 0;
    slot.life = life;
  }

  /**
   * Armor hit (crisp metallic white-cyan sparks) or Weak-Point Crit (bright amber burst).
   */
  spawnHitBurst(point, incomingDir, isCrit) {
    const count = isCrit ? 28 : 14;
    const bx = -incomingDir.x * 0.65;
    const by = Math.max(0.35, -incomingDir.y * 0.4 + 0.5);
    const bz = -incomingDir.z * 0.65;

    for (let i = 0; i < count; i++) {
      const spd = (isCrit ? 9.5 : 6.4) * (0.4 + Math.random() * 0.9);
      const vx = (bx + (Math.random() - 0.5) * 1.7) * spd;
      const vy = (by + (Math.random() - 0.15) * 1.3) * spd;
      const vz = (bz + (Math.random() - 0.5) * 1.7) * spd;

      if (isCrit) {
        const hot = Math.random();
        this._emitParticle(
          point.x, point.y, point.z,
          vx, vy, vz,
          1.0, 0.48 + hot * 0.46, 0.06 + hot * 0.28,
          0.26 + Math.random() * 0.28,
          12.0, 3.0
        );
      } else {
        const v = 0.72 + Math.random() * 0.28;
        this._emitParticle(
          point.x, point.y, point.z,
          vx, vy, vz,
          v * 0.85, v * 0.95, v,
          0.18 + Math.random() * 0.2,
          16.0, 3.6
        );
      }
    }

    if (isCrit) {
      this._triggerLight(point, 0xff8c1a, 34, 0.16);
    }
  }

  /**
   * Chunky Lost-Planet-style amber thermal explosion + expanding shockwave ring.
   */
  spawnExplosion(point, radius = 11.0, isBig = true) {
    const count = isBig ? 72 : 44;

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = (isBig ? 14.5 : 10.5) * (0.28 + Math.random() * 0.95);

      const vx = Math.sin(phi) * Math.cos(theta) * spd;
      const vy = Math.abs(Math.cos(phi)) * spd * 0.9 + (isBig ? 3.2 : 1.8);
      const vz = Math.sin(phi) * Math.sin(theta) * spd;

      const coreHeat = Math.random();
      const r = 1.0;
      const g = coreHeat > 0.72 ? 0.92 : 0.36 + coreHeat * 0.48;
      const b = coreHeat > 0.82 ? 0.58 : 0.05;

      this._emitParticle(
        point.x + (Math.random() - 0.5) * 0.6,
        point.y + 0.3 + Math.random() * 0.4,
        point.z + (Math.random() - 0.5) * 0.6,
        vx, vy, vz,
        r, g, b,
        (isBig ? 0.45 : 0.32) + Math.random() * 0.45,
        isBig ? 9.5 : 11.5,
        2.1
      );
    }

    // Shockwave ring
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) {
        sw.active = true;
        sw.age = 0;
        sw.life = isBig ? 0.46 : 0.34;
        sw.maxRadius = radius;
        sw.mesh.position.set(point.x, point.y + 0.35, point.z);
        sw.mesh.scale.setScalar(0.6);
        sw.mesh.material.opacity = 0.9;
        sw.mesh.visible = true;
        break;
      }
    }

    this._triggerLight(point, 0xff8c1a, isBig ? 85 : 52, isBig ? 0.42 : 0.28);
  }

  /**
   * Subtle golden-amber burst when absorbing an Overdrive Orb.
   */
  spawnPickupBurst(point) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 3.8;
      this._emitParticle(
        point.x, point.y, point.z,
        Math.cos(a) * spd, 1.8 + Math.random() * 2.6, Math.sin(a) * spd,
        1.0, 0.72, 0.22,
        0.3 + Math.random() * 0.24,
        2.0, 3.2
      );
    }
  }

  /**
   * Spawns a floating monospace damage number projected from 3D world space.
   */
  spawnDamageNumber(worldPos, amount, isCrit = false, customText = null) {
    if (!this.damageLayer) return;

    const slot = this.damageNums[this.dmgCursor];
    this.dmgCursor = (this.dmgCursor + 1) % MAX_DAMAGE_NUMS;

    slot.active = true;
    slot.age = 0;
    slot.life = isCrit ? 0.92 : 0.68;
    slot.worldPos.copy(worldPos);
    slot.worldPos.y += 0.35;
    slot.driftX = (Math.random() - 0.5) * 34;

    const el = slot.el;
    el.textContent = customText || (isCrit ? `${Math.round(amount)}!` : String(Math.round(amount)));
    el.className = isCrit ? 'dmg-num crit' : 'dmg-num';
    el.style.display = 'block';
    el.style.opacity = '1';
  }

  update(dt) {
    // 1. Update particles
    let anyActive = false;
    for (let i = 0; i < MAX_FX_PARTICLES; i++) {
      const life = this.pLife[i];
      if (life <= 0) continue;

      anyActive = true;
      this.pAge[i] += dt;
      const i3 = i * 3;

      if (this.pAge[i] >= life) {
        this.pLife[i] = 0;
        this.pPos[i3 + 1] = -9999;
        this.pCol[i3] = 0;
        this.pCol[i3 + 1] = 0;
        this.pCol[i3 + 2] = 0;
        continue;
      }

      const damp = Math.exp(-this.pDrag[i] * dt);
      this.pVel[i3] *= damp;
      this.pVel[i3 + 1] = this.pVel[i3 + 1] * damp - this.pGrav[i] * dt;
      this.pVel[i3 + 2] *= damp;

      this.pPos[i3] += this.pVel[i3] * dt;
      this.pPos[i3 + 1] += this.pVel[i3 + 1] * dt;
      this.pPos[i3 + 2] += this.pVel[i3 + 2] * dt;

      const fade = 1.0 - this.pAge[i] / life;
      const f2 = fade * fade;
      this.pCol[i3] = this.pBaseCol[i3] * f2;
      this.pCol[i3 + 1] = this.pBaseCol[i3 + 1] * f2;
      this.pCol[i3 + 2] = this.pBaseCol[i3 + 2] * f2;
    }

    if (anyActive) {
      this.points.geometry.attributes.position.needsUpdate = true;
      this.points.geometry.attributes.color.needsUpdate = true;
    }

    // 2. Update shockwave rings
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      if (!sw.active) continue;
      sw.age += dt;
      if (sw.age >= sw.life) {
        sw.active = false;
        sw.mesh.visible = false;
      } else {
        const t = sw.age / sw.life;
        const ease = 1.0 - Math.pow(1.0 - t, 3);
        sw.mesh.scale.setScalar(0.8 + ease * sw.maxRadius);
        sw.mesh.material.opacity = (1.0 - t) * (1.0 - t) * 0.9;
      }
    }

    // 3. Decay flash point-lights
    for (let i = 0; i < this.flashLights.length; i++) {
      const fl = this.flashLights[i];
      if (fl.life <= 0) continue;
      fl.age += dt;
      if (fl.age >= fl.life) {
        fl.life = 0;
        fl.light.intensity = 0;
      } else {
        const t = 1.0 - fl.age / fl.life;
        fl.light.intensity = fl.peak * t * t;
      }
    }

    // 4. Project floating damage numbers into screen coordinates
    const halfW = window.innerWidth * 0.5;
    const halfH = window.innerHeight * 0.5;

    for (let i = 0; i < this.damageNums.length; i++) {
      const d = this.damageNums[i];
      if (!d.active) continue;

      d.age += dt;
      if (d.age >= d.life) {
        d.active = false;
        d.el.style.display = 'none';
        continue;
      }

      d.worldPos.y += dt * 1.55;
      this._projVec.copy(d.worldPos).project(this.camera);

      // Hide if behind camera
      if (this._projVec.z > 1.0) {
        d.el.style.opacity = '0';
        continue;
      }

      const t = d.age / d.life;
      const sx = (this._projVec.x * halfW) + halfW + d.driftX * t;
      const sy = (-this._projVec.y * halfH) + halfH - t * 22;
      const pop = t < 0.14 ? 0.85 + (t / 0.14) * 0.35 : 1.2 - ((t - 0.14) / 0.86) * 0.25;

      d.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${pop.toFixed(2)})`;
      d.el.style.opacity = String(t > 0.6 ? Math.max(0, 1.0 - (t - 0.6) / 0.4) : 1);
    }
  }
}
