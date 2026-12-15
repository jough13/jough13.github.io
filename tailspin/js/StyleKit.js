import * as THREE from 'three';

/**
 * Borderlands 4-inspired Stylized Cel-Shading & Procedural Hand-Inked Texture Kit.
 * Zero external asset downloads — generates crisp toon ramps & inked tile textures once at startup.
 */
export class StyleKit {
  constructor() {
    this.toonGradient = this._createToonGradient();
    this.textures = {
      inkPaper: this._createInkHatchTexture('#ffffff', '#cfd8e3', 0.16, 18),
      woodInk:  this._createWoodInkTexture(),
      barkInk:  this._createBarkInkTexture(),
      cobbleInk: this._createCobbleInkTexture()
    };

    // Shared dark ink material for hero inverted-hull outlines
    this.heroOutlineMat = new THREE.MeshBasicMaterial({
      color: 0x11131a,
      side: THREE.BackSide
    });
  }

  /**
   * 4-band crisp graphic-novel stepped shading ramp (shadow -> mid -> lit -> bright rim).
   */
  _createToonGradient() {
    const data = new Uint8Array([
      82,  82,  96,  255,   // Deep cool comic shadow
      148, 148, 158, 255,   // Mid-tone
      214, 214, 214, 255,   // Lit diffuse
      255, 255, 255, 255    // Crisp highlight band
    ]);
    const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  _wrapRepeat(canvas, repeatX = 2, repeatY = 2) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * Subtle Borderlands-style diagonal ink hatch & comic scuff overlay (multiplies cleanly with any base color).
   */
  _createInkHatchTexture(bg, stroke, alpha = 0.16, density = 18) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Subtle paper grain variation
    ctx.fillStyle = 'rgba(20, 26, 40, 0.035)';
    for (let i = 0; i < 240; i++) {
      const x = (i * 73) % size;
      const y = (i * 137) % size;
      ctx.fillRect(x, y, 3, 2);
    }

    // Hand-inked comic hatch strokes
    ctx.strokeStyle = stroke;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 1.6;
    const step = size / density;
    for (let i = -size; i < size * 2; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size * 0.45, size);
      ctx.stroke();
    }

    // Accent short cross-scuffs
    ctx.globalAlpha = alpha * 0.7;
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 28; k++) {
      const x = ((k * 97) % (size - 24)) + 12;
      const y = ((k * 53) % (size - 24)) + 12;
      const len = 10 + (k % 5) * 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y - len * 0.35);
      ctx.stroke();
    }

    return this._wrapRepeat(c, 2, 2);
  }

  /**
   * Hand-inked wood planks for chalets, fences, decks, ramps & Santa's Workshop.
   */
  _createWoodInkTexture() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    // Subtle plank tonal bands
    const planks = 6;
    const ph = size / planks;
    for (let i = 0; i < planks; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 14, 10, 0.05)' : 'rgba(255, 255, 255, 0.0)';
      ctx.fillRect(0, i * ph, size, ph);

      // Bold comic ink plank seam
      ctx.strokeStyle = 'rgba(20, 14, 10, 0.32)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, i * ph + 1);
      ctx.lineTo(size, i * ph + 1);
      ctx.stroke();

      // Grain ink wisps
      ctx.strokeStyle = 'rgba(25, 18, 12, 0.14)';
      ctx.lineWidth = 1.2;
      for (let g = 0; g < 3; g++) {
        const gy = i * ph + 9 + g * 12;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.quadraticCurveTo(size * 0.5, gy + (g % 2 === 0 ? 4 : -4), size, gy);
        ctx.stroke();
      }
    }

    return this._wrapRepeat(c, 2, 2);
  }

  /**
   * Vertical hand-inked tree bark grooves.
   */
  _createBarkInkTexture() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    for (let x = 0; x < size; x += 16) {
      ctx.strokeStyle = 'rgba(18, 12, 8, 0.28)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(x + 2, 0);
      ctx.bezierCurveTo(x + 7, size * 0.33, x - 3, size * 0.66, x + 2, size);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(18, 12, 8, 0.13)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 9, 0);
      ctx.lineTo(x + 11, size);
      ctx.stroke();
    }

    return this._wrapRepeat(c, 2, 3);
  }

  /**
   * Hand-inked European cobblestones for walkways & plazas.
   */
  _createCobbleInkTexture() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#f2f5f9';
    ctx.fillRect(0, 0, size, size);

    const rows = 8;
    const cols = 6;
    const rw = size / cols;
    const rh = size / rows;

    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * (rw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * rw + shift;
        const y = r * rh;
        const shade = ((r * 13 + col * 7) % 3) * 0.04;
        ctx.fillStyle = `rgba(20, 28, 42, ${shade.toFixed(2)})`;
        ctx.fillRect(x + 2, y + 2, rw - 4, rh - 4);

        ctx.strokeStyle = 'rgba(18, 22, 32, 0.34)';
        ctx.lineWidth = 2.0;
        ctx.strokeRect(x + 2, y + 2, rw - 4, rh - 4);
      }
    }

    return this._wrapRepeat(c, 6, 6);
  }

  _pickInkMapForMaterial(mat) {
    // Keep glowing lights, metallic ornaments, and particle pools ultra-clean
    if ((mat.emissiveIntensity || 0) > 0.35 || (mat.metalness || 0) > 0.5) {
      return null;
    }

    const hsl = { h: 0, s: 0, l: 0 };
    mat.color.getHSL(hsl);

    // Grayish stone / cobble
    if (hsl.s < 0.18 && hsl.l > 0.25 && hsl.l < 0.72) {
      return this.textures.cobbleInk;
    }
    // Brown wood / bark
    if (hsl.h > 0.04 && hsl.h < 0.13 && hsl.s > 0.25 && hsl.l < 0.52) {
      return hsl.l < 0.32 ? this.textures.barkInk : this.textures.woodInk;
    }
    // Everything else (foliage, snow, walls, props) gets crisp Borderlands ink-hatch paper texture
    return this.textures.inkPaper;
  }

  /**
   * Converts MeshStandardMaterials in a scene into crisp Borderlands MeshToonMaterials
   * while cleanly re-linking all dynamic vision/pulse material references!
   */
  upgradeSceneToBorderlands({ scene, world, splines, expansions }) {
    if (!scene) return;

    const remap = new Map();
    const particleMat = world && world.particleMesh ? world.particleMesh.material : null;

    const convertMat = (oldMat, isInstanced = false) => {
      if (!oldMat || !oldMat.isMeshStandardMaterial) return oldMat;
      if (oldMat.userData && oldMat.userData.skipToon) return oldMat;
      if (remap.has(oldMat)) return remap.get(oldMat);

      const isGlowing = (oldMat.emissiveIntensity || 0) > 0.3;
      const map = (oldMat === particleMat || isInstanced)
        ? null
        : (oldMat.map || this._pickInkMapForMaterial(oldMat));

      const toon = new THREE.MeshToonMaterial({
        color: oldMat.color.clone(),
        emissive: oldMat.emissive ? oldMat.emissive.clone() : new THREE.Color(0x000000),
        emissiveIntensity: oldMat.emissiveIntensity || 0,
        gradientMap: isGlowing ? null : this.toonGradient,
        map,
        transparent: oldMat.transparent,
        opacity: oldMat.opacity,
        side: oldMat.side,
        vertexColors: oldMat.vertexColors
      });

      // Slight saturation boost for punchy Borderlands graphic-novel vibrancy
      if (!isGlowing && oldMat !== particleMat) {
        const hsl = { h: 0, s: 0, l: 0 };
        toon.color.getHSL(hsl);
        if (hsl.s > 0.12 && hsl.l < 0.9) {
          toon.color.setHSL(hsl.h, Math.min(1, hsl.s * 1.12), hsl.l);
        }
      }

      remap.set(oldMat, toon);
      return toon;
    };

    scene.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      if (obj.userData && obj.userData.isInkOutline) return;

      const isInst = Boolean(obj.isInstancedMesh);
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => convertMat(m, isInst));
      } else {
        obj.material = convertMat(obj.material, isInst);
      }
    });

    // Re-link all dynamic runtime material handles so Runner's Vision & ride animations stay 100% live!
    if (splines && splines.splines) {
      for (let i = 0; i < splines.splines.length; i++) {
        const s = splines.splines[i];
        if (remap.has(s.material)) s.material = remap.get(s.material);
      }
    }

    if (world) {
      if (world.fences) {
        for (let i = 0; i < world.fences.length; i++) {
          const f = world.fences[i];
          if (f.visionMat && remap.has(f.visionMat)) f.visionMat = remap.get(f.visionMat);
        }
      }
      if (world.bouncers) {
        for (let i = 0; i < world.bouncers.length; i++) {
          const b = world.bouncers[i];
          if (b.visionMats) {
            b.visionMats = b.visionMats.map((m) => remap.get(m) || m);
          }
        }
      }
      if (world.tannenbaumRings) {
        for (let i = 0; i < world.tannenbaumRings.length; i++) {
          const r = world.tannenbaumRings[i];
          if (r.mat && remap.has(r.mat)) r.mat = remap.get(r.mat);
        }
      }
    }

    if (expansions && expansions._entries) {
      for (let i = 0; i < expansions._entries.length; i++) {
        const mod = expansions._entries[i].module;
        if (mod && mod.mower && mod.mower.beaconMat && remap.has(mod.mower.beaconMat)) {
          mod.mower.beaconMat = remap.get(mod.mower.beaconMat);
        }
      }
    }

    // Dispose replaced standard materials cleanly
    for (const oldMat of remap.keys()) {
      oldMat.dispose();
    }
  }

  /**
   * Adds bold inverted-hull comic ink outlines directly to a hero character rig
   * (Squirrel, Santa, Barnaby, Mittens) so foreground characters pop like vault hunters!
   */
  addHeroInkOutlines(rootGroup, thickness = 1.075) {
    if (!rootGroup) return;
    const targets = [];

    rootGroup.traverse((child) => {
      if (!child.isMesh || !child.geometry) return;
      if (child.userData && (child.userData.isInkOutline || child.userData.hasInkOutline)) return;
      // Skip tiny eye gleams / whiskers / thin decals
      if (child.geometry.boundingSphere === null) child.geometry.computeBoundingSphere();
      if (child.geometry.boundingSphere && child.geometry.boundingSphere.radius < 0.045) return;
      targets.push(child);
    });

    for (let i = 0; i < targets.length; i++) {
      const mesh = targets[i];
      const outline = new THREE.Mesh(mesh.geometry, this.heroOutlineMat);
      outline.scale.setScalar(thickness);
      outline.userData.isInkOutline = true;
      outline.castShadow = false;
      outline.receiveShadow = false;
      mesh.add(outline);
      mesh.userData.hasInkOutline = true;
    }
  }

  dispose() {
    if (this.toonGradient) this.toonGradient.dispose();
    if (this.heroOutlineMat) this.heroOutlineMat.dispose();
    for (const tex of Object.values(this.textures)) {
      if (tex) tex.dispose();
    }
  }
}
