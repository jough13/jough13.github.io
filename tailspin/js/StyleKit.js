import * as THREE from 'three';

const TOON_PRESETS = {
  // 4-band crisp graphic-novel stepped shading (cool indigo shadow -> warm mid -> lit -> sunlit rim)
  borderlands: new Uint8Array([
    76,  80,  102, 255,
    144, 146, 160, 255,
    214, 214, 216, 255,
    255, 253, 247, 255
  ]),
  // 3-band punchy anime cel-shading
  anime: new Uint8Array([
    88,  92,  116, 255,
    186, 187, 196, 255,
    255, 254, 250, 255
  ]),
  // High-contrast ink-heavy graphic novel noir
  noir: new Uint8Array([
    42,  46,  64,  255,
    124, 128, 144, 255,
    210, 212, 222, 255,
    255, 255, 255, 255
  ]),
  // 5-band painterly soft-cel shading
  soft: new Uint8Array([
    92,  96,  116, 255,
    140, 143, 156, 255,
    186, 188, 196, 255,
    226, 228, 232, 255,
    255, 254, 249, 255
  ])
};

const ROLE_TO_TEXTURE_KEY = {
  terrain:      'terrainInk',
  terrainWorld: 'terrainWorldInk',
  wood:         'woodInk',
  bark:         'barkInk',
  cobble:       'cobbleInk',
  foliage:      'foliageInk',
  snow:         'snowInk',
  metal:        'metalInk',
  inkPaper:     'inkPaper'
};

const DEFAULT_OUTLINE_HEX = 0x11131a;
const NOOP_RAYCAST = () => {};

/**
 * Borderlands 4-inspired Stylized Cel-Shading & Procedural Hand-Inked Texture Kit.
 * Zero external asset downloads — generates crisp toon ramps & inked tile textures once at startup.
 */
export class StyleKit {
  constructor(maxAnisotropy = 12) {
    this._maxAnisotropy = Math.max(4, Math.min(16, Math.floor(Number(maxAnisotropy) || 12)));
    this._gradients = new Map();
    for (const [id, data] of Object.entries(TOON_PRESETS)) {
      this._gradients.set(id, this._createToonGradient(data));
    }

    this.presetId = 'borderlands';
    this.toonGradient = this._gradients.get(this.presetId);
    this._lastConvertedCount = 0;

    this.textures = {
      inkPaper:        this._createInkHatchTexture('#ffffff', '#cfd8e3', 0.16, 18, 2, 2),
      terrainInk:      this._createTerrainStippleTexture(38, 38),
      terrainWorldInk: this._createTerrainStippleTexture(1, 1),
      woodInk:         this._createWoodInkTexture(),
      barkInk:         this._createBarkInkTexture(),
      cobbleInk:       this._createCobbleInkTexture(),
      foliageInk:      this._createFoliageInkTexture(),
      snowInk:         this._createSnowInkTexture(),
      metalInk:        this._createMetalInkTexture()
    };

    // Cached shared dark ink materials for hero inverted-hull outlines (keyed by color hex)
    this._outlineMats = new Map();
    this.heroOutlineMat = this._getOutlineMaterial(DEFAULT_OUTLINE_HEX);

    // Custom material rules for future parks/plugins: Array<(mat, hsl, scaleClass, textures) => Texture|null|undefined>
    this._customRules = [];

    // Reusable scratch objects (zero per-material GC churn)
    this._hslScratch = { h: 0, s: 0, l: 0 };
    this._boxSizeScratch = new THREE.Vector3();
    this._visitedMats = new Set();
  }

  /**
   * Helper for disposal routines to avoid disposing shared StyleKit materials.
   * @param {THREE.Material} mat
   * @returns {boolean}
   */
  static isSharedMaterial(mat) {
    return Boolean(mat && mat.userData && mat.userData.sharedStyleAsset);
  }

  _getOutlineMaterial(colorHex = DEFAULT_OUTLINE_HEX) {
    let mat = this._outlineMats.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.BackSide
      });
      mat.userData.sharedStyleAsset = true;
      this._outlineMats.set(colorHex, mat);
    }
    return mat;
  }

  _createToonGradient(data) {
    const bandCount = Math.max(1, Math.floor(data.length / 4));
    // Expand discrete cel bands into a 256-texel anti-aliased stepped ramp:
    // preserves crisp flat graphic-novel shading bands while eliminating jagged stair-stepping on curved meshes!
    if (bandCount <= 16 && bandCount >= 2) {
      const width = 256;
      const ramp = new Uint8Array(width * 4);
      const edgeSoftness = 0.085; // ~4-5 texels of smooth transition at each cel boundary

      for (let x = 0; x < width; x++) {
        const u = (x / (width - 1)) * bandCount;
        const idx = Math.min(bandCount - 1, Math.floor(u));
        const frac = u - idx;

        let b0 = idx;
        let b1 = idx;
        let t = 0;

        if (frac > 1 - edgeSoftness && idx < bandCount - 1) {
          b1 = idx + 1;
          const raw = (frac - (1 - edgeSoftness)) / (edgeSoftness * 2);
          t = raw * raw * (3 - 2 * raw);
        } else if (frac < edgeSoftness && idx > 0) {
          b0 = idx - 1;
          b1 = idx;
          const raw = (frac + edgeSoftness) / (edgeSoftness * 2);
          t = raw * raw * (3 - 2 * raw);
        }

        const i0 = b0 * 4;
        const i1 = b1 * 4;
        const out = x * 4;
        ramp[out]     = Math.round(data[i0]     + (data[i1]     - data[i0])     * t);
        ramp[out + 1] = Math.round(data[i0 + 1] + (data[i1 + 1] - data[i0 + 1]) * t);
        ramp[out + 2] = Math.round(data[i0 + 2] + (data[i1 + 2] - data[i0 + 2]) * t);
        ramp[out + 3] = 255;
      }

      const tex = new THREE.DataTexture(ramp, width, 1, THREE.RGBAFormat);
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      return tex;
    }

    const tex = new THREE.DataTexture(data, bandCount, 1, THREE.RGBAFormat);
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
    tex.anisotropy = this._maxAnisotropy;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * High-definition 512px Borderlands-style diagonal ink hatch & comic paper scuff overlay.
   */
  _createInkHatchTexture(bg, stroke, alpha = 0.16, density = 20, repX = 2, repY = 2) {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = 'rgba(20, 26, 40, 0.032)';
    for (let i = 0; i < 420; i++) {
      const x = (i * 149) % size;
      const y = (i * 271) % size;
      ctx.fillRect(x, y, 4, 2 + (i % 2));
    }

    ctx.strokeStyle = stroke;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    const step = size / density;
    for (let i = -size; i < size * 2; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size * 0.45, size);
      ctx.stroke();
    }

    ctx.globalAlpha = alpha * 0.65;
    ctx.lineWidth = 1.8;
    for (let k = 0; k < 48; k++) {
      const x = ((k * 193) % (size - 40)) + 20;
      const y = ((k * 107) % (size - 40)) + 20;
      const len = 18 + (k % 6) * 7;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y - len * 0.35);
      ctx.stroke();
    }

    return this._wrapRepeat(c, repX, repY);
  }

  /**
   * 512px HD neutral comic grass/sand/snow stipple for terrain planes (never tints vertex colors!).
   */
  _createTerrainStippleTexture(repX = 38, repY = 38) {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 32; i++) {
      const x = (i * 137 + 39) % size;
      const y = (i * 229 + 61) % size;
      const r = 24 + (i % 5) * 14;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 32, 48, 0.03)' : 'rgba(255, 255, 255, 0.065)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(22, 30, 44, 0.14)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 72; i++) {
      const x = ((i * 179) % (size - 40)) + 20;
      const y = ((i * 109) % (size - 40)) + 20;
      ctx.beginPath();
      ctx.moveTo(x - 8, y + 5);
      ctx.lineTo(x - 2, y - 9);
      ctx.moveTo(x + 2, y + 7);
      ctx.lineTo(x + 8, y - 7);
      ctx.stroke();
    }

    return this._wrapRepeat(c, repX, repY);
  }

  /**
   * 512px HD hand-inked wood planks with bevel highlights & wood-knot grain.
   */
  _createWoodInkTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    const planks = 6;
    const ph = size / planks;
    for (let i = 0; i < planks; i++) {
      const y0 = i * ph;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 14, 10, 0.055)' : 'rgba(255, 255, 255, 0.0)';
      ctx.fillRect(0, y0, size, ph);

      // Subtle sunlit upper plank bevel
      ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.fillRect(0, y0 + 3, size, 4);

      // Bold comic plank seam
      ctx.strokeStyle = 'rgba(18, 12, 8, 0.36)';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(0, y0 + 1.5);
      ctx.lineTo(size, y0 + 1.5);
      ctx.stroke();

      // Vertical butt-joint seam
      const jointX = ((i * 173 + 90) % (size - 80)) + 40;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(jointX, y0 + 2);
      ctx.lineTo(jointX, y0 + ph);
      ctx.stroke();

      // Flowing wood grain & knot whorls
      ctx.strokeStyle = 'rgba(25, 18, 12, 0.15)';
      ctx.lineWidth = 1.9;
      for (let g = 0; g < 4; g++) {
        const gy = y0 + 15 + g * 18;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(
          size * 0.33, gy + (g % 2 === 0 ? 7 : -6),
          size * 0.66, gy + (g % 2 === 0 ? -6 : 7),
          size, gy
        );
        ctx.stroke();
      }

      if (i % 2 === 1) {
        const kx = ((i * 211 + 140) % (size - 120)) + 60;
        const ky = y0 + ph * 0.52;
        ctx.strokeStyle = 'rgba(22, 15, 10, 0.22)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(kx, ky, 14, 6.5, 0.08, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    return this._wrapRepeat(c, 2, 2);
  }

  /**
   * 512px HD vertical hand-inked tree bark plates & fissures.
   */
  _createBarkInkTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    for (let x = 0; x < size; x += 28) {
      ctx.fillStyle = ((x / 28) % 2 === 0) ? 'rgba(20, 12, 8, 0.045)' : 'rgba(255, 255, 255, 0.03)';
      ctx.fillRect(x, 0, 14, size);

      ctx.strokeStyle = 'rgba(16, 10, 6, 0.32)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x + 4, 0);
      ctx.bezierCurveTo(x + 14, size * 0.33, x - 6, size * 0.66, x + 4, size);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(18, 12, 8, 0.16)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x + 16, 0);
      ctx.bezierCurveTo(x + 11, size * 0.45, x + 21, size * 0.75, x + 16, size);
      ctx.stroke();

      // Bark plate cross-fissures
      const cy = ((x * 19) % (size - 60)) + 30;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(x + 3, cy);
      ctx.lineTo(x + 18, cy + 12);
      ctx.stroke();
    }

    return this._wrapRepeat(c, 2, 3);
  }

  /**
   * 512px HD hand-inked beveled cobblestones for plazas & stonework.
   */
  _createCobbleInkTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#eef2f7';
    ctx.fillRect(0, 0, size, size);

    const rows = 8;
    const cols = 6;
    const rw = size / cols;
    const rh = size / rows;

    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * (rw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * rw + shift + 4;
        const y = r * rh + 4;
        const w = rw - 8;
        const h = rh - 8;
        const shade = ((r * 13 + col * 7) % 4) * 0.032;

        ctx.fillStyle = `rgba(20, 28, 42, ${shade.toFixed(3)})`;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 9);
        ctx.fill();

        // Upper stone rim highlight
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 3);
        ctx.lineTo(x + w - 8, y + 3);
        ctx.stroke();

        // Bold inked mortar outline
        ctx.strokeStyle = 'rgba(16, 20, 30, 0.36)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 9);
        ctx.stroke();
      }
    }

    return this._wrapRepeat(c, 6, 6);
  }

  /**
   * 512px HD stylized Borderlands inked leaf clusters & veins for oaks, pines & palms.
   */
  _createFoliageInkTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    ctx.lineCap = 'round';
    for (let i = 0; i < 64; i++) {
      const x = ((i * 139) % (size - 48)) + 24;
      const y = ((i * 211) % (size - 48)) + 24;
      const r = 16 + (i % 5) * 7;
      const a0 = (i * 1.15) % (Math.PI * 2);

      ctx.fillStyle = i % 3 === 0 ? 'rgba(10, 34, 16, 0.06)' : 'rgba(255, 255, 255, 0.055)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(10, 30, 16, 0.24)';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(x, y, r, a0, a0 + Math.PI * 0.9);
      ctx.stroke();

      // Crisp inner leaf midrib stroke
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(a0) * r * 0.45, y - Math.sin(a0) * r * 0.45);
      ctx.lineTo(x + Math.cos(a0) * r * 0.55, y + Math.sin(a0) * r * 0.55);
      ctx.stroke();
    }

    return this._wrapRepeat(c, 3, 3);
  }

  /**
   * 512px HD crisp pale-blue inked snow-crust strokes for roofs, drifts & frost caps.
   */
  _createSnowInkTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(105, 152, 212, 0.22)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 48; i++) {
      const x = ((i * 163) % (size - 64)) + 32;
      const y = ((i * 113) % (size - 36)) + 18;
      const w = 28 + (i % 6) * 11;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + w * 0.5, y - 8, x + w, y + 2);
      ctx.stroke();
    }

    return this._wrapRepeat(c, 2, 2);
  }

  /**
   * 512px HD comic brushed-metal highlight scratches for coaster steel & towers.
   */
  _createMetalInkTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    ctx.lineCap = 'round';
    for (let i = 0; i < 58; i++) {
      const x = (i * 113) % size;
      const y = (i * 191) % size;
      const len = 30 + (i % 6) * 16;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.22)' : 'rgba(18, 28, 42, 0.22)';
      ctx.lineWidth = i % 3 === 0 ? 2.0 : 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y - len * 0.25);
      ctx.stroke();
    }

    return this._wrapRepeat(c, 2, 2);
  }

  /* =========================================================================
   * PUBLIC EXTENSIBILITY & RUNTIME STYLING API
   * ========================================================================= */
  registerTexture(name, texture) {
    if (typeof name === 'string' && name && texture) {
      this.textures[name] = texture;
    }
  }

  registerMaterialRule(ruleFn) {
    if (typeof ruleFn === 'function') {
      this._customRules.push(ruleFn);
    }
  }

  registerToonPreset(id, rgbaBytes) {
    if (typeof id !== 'string' || !id || !(rgbaBytes instanceof Uint8Array) || rgbaBytes.length < 4 || rgbaBytes.length % 4 !== 0) {
      return false;
    }
    const prev = this._gradients.get(id);
    if (prev) prev.dispose();
    this._gradients.set(id, this._createToonGradient(rgbaBytes));
    return true;
  }

  refreshTextures() {
    for (const grad of this._gradients.values()) {
      if (grad) grad.needsUpdate = true;
    }
    for (const tex of Object.values(this.textures)) {
      if (tex) tex.needsUpdate = true;
    }
  }

  getToonPresets() {
    return Array.from(this._gradients.keys());
  }

  getStats() {
    return {
      presetId: this.presetId,
      lastConvertedCount: this._lastConvertedCount,
      textureCount: Object.keys(this.textures).length,
      outlineMaterialCount: this._outlineMats.size
    };
  }

  setOutlineColor(colorHex) {
    if (this.heroOutlineMat) {
      this.heroOutlineMat.color.set(colorHex);
    }
  }

  setOutlineVisible(visible) {
    const flag = Boolean(visible);
    for (const mat of this._outlineMats.values()) {
      mat.visible = flag;
    }
  }

  setToonPreset(presetId, scene = null) {
    const grad = this._gradients.get(presetId);
    if (!grad) return false;
    this.presetId = presetId;
    this.toonGradient = grad;

    if (scene) {
      const visited = this._visitedMats;
      visited.clear();
      scene.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (let i = 0; i < mats.length; i++) {
          const m = mats[i];
          if (m && m.isMeshToonMaterial && m.gradientMap && !visited.has(m)) {
            visited.add(m);
            m.gradientMap = grad;
          }
        }
      });
      visited.clear();
    }
    return true;
  }

  _needsConversion(material) {
    if (!material) return false;
    if (Array.isArray(material)) {
      for (let i = 0; i < material.length; i++) {
        const m = material[i];
        if (m && m.isMeshStandardMaterial && !(m.userData && m.userData.skipToon)) return true;
      }
      return false;
    }
    return Boolean(material.isMeshStandardMaterial && !(material.userData && material.userData.skipToon));
  }

  /**
   * Orientation-independent mesh scale & role classification.
   * Handles UV-less geometries, explicit `userData.styleRole`, sculpted world-UV
   * heightmap terrains, flat ground planes, and long narrow strips without stretching ink textures.
   */
  _classifyMeshScale(mesh) {
    if (!mesh || !mesh.geometry) return 'none';
    if (mesh.userData && mesh.userData.skipInkMap) return 'none';
    if (!mesh.geometry.attributes || !mesh.geometry.attributes.uv) return 'none';
    if (mesh.userData && typeof mesh.userData.styleRole === 'string') {
      return mesh.userData.styleRole;
    }

    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    if (!bb) return 'std';

    bb.getSize(this._boxSizeScratch);
    let a = this._boxSizeScratch.x * Math.abs(mesh.scale.x);
    let b = this._boxSizeScratch.y * Math.abs(mesh.scale.y);
    let c = this._boxSizeScratch.z * Math.abs(mesh.scale.z);

    // Sort ascending: thin <= mid <= large (zero array allocations)
    if (a > b) { const t = a; a = b; b = t; }
    if (b > c) { const t = b; b = c; c = t; }
    if (a > b) { const t = a; a = b; b = t; }

    const thin = a;
    const mid = b;
    const large = c;

    // Sculpted vertex-colored world-UV heightmap terrains (CanopyWorld, ChristmasWorld, BoardwalkWorld)
    const primaryMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (large >= 120 && mid >= 120 && thin < 35 && primaryMat && primaryMat.vertexColors) {
      return 'terrainWorld';
    }

    // Giant flat 0..1-UV ground / ocean planes -> 38x38 terrainInk
    if (large >= 95 && thin < 1.0 && large / Math.max(0.01, mid) < 2.0) {
      return 'terrain';
    }

    // Long narrow boulevards, fence rails & strips -> skip stretched uniform tiling
    if (large >= 45 && large / Math.max(0.01, mid) > 4.2) {
      return 'strip';
    }

    return 'std';
  }

  _pickInkMapForMaterial(mat, scaleClass = 'std') {
    if ((mat.emissiveIntensity || 0) > 0.35) {
      return null;
    }
    if (mat.userData && mat.userData.skipInkMap) {
      return null;
    }

    const hsl = this._hslScratch;
    mat.color.getHSL(hsl);

    for (let i = 0; i < this._customRules.length; i++) {
      const customTex = this._customRules[i](mat, hsl, scaleClass, this.textures);
      if (customTex !== undefined) return customTex;
    }

    if (scaleClass === 'strip' || scaleClass === 'none') {
      return null;
    }

    if (scaleClass !== 'std') {
      const explicitKey = ROLE_TO_TEXTURE_KEY[scaleClass] || scaleClass;
      if (this.textures[explicitKey]) {
        return this.textures[explicitKey];
      }
    }

    if ((mat.metalness || 0) > 0.45) {
      return (mat.metalness || 0) > 0.72 ? null : this.textures.metalInk;
    }

    // Vertex-colored meshes use neutral white base color — never mistake them for white snow!
    if (mat.vertexColors) {
      return this.textures.inkPaper;
    }

    if (hsl.l > 0.87 && hsl.s < 0.38) {
      return this.textures.snowInk;
    }

    if (hsl.h >= 0.24 && hsl.h <= 0.46 && hsl.s > 0.22 && hsl.l < 0.66) {
      return this.textures.foliageInk;
    }

    if (hsl.s < 0.18 && hsl.l > 0.25 && hsl.l < 0.72) {
      return this.textures.cobbleInk;
    }

    if (hsl.h > 0.04 && hsl.h < 0.13 && hsl.s > 0.25 && hsl.l < 0.52) {
      return hsl.l < 0.32 ? this.textures.barkInk : this.textures.woodInk;
    }

    return this.textures.inkPaper;
  }

  _classifyInstancedScale(mesh) {
    if (!mesh || !mesh.geometry) return 'none';
    if (mesh.userData && mesh.userData.skipInkMap) return 'none';
    if (!mesh.geometry.attributes || !mesh.geometry.attributes.uv) return 'none';
    if (mesh.userData && typeof mesh.userData.styleRole === 'string') {
      return mesh.userData.styleRole;
    }
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    const r = mesh.geometry.boundingSphere ? mesh.geometry.boundingSphere.radius : 1.0;
    // Skip tiny instanced detail meshes (particles, flowers, bulbs, clothespins, seashells)
    return r < 0.36 ? 'none' : 'std';
  }

  _createToonFromStandard(oldMat, isInstanced, scaleClass, particleMat) {
    const isGlowing = (oldMat.emissiveIntensity || 0) > 0.3;
    const skipMap = oldMat === particleMat || scaleClass === 'none';
    const map = skipMap
      ? null
      : (oldMat.map || this._pickInkMapForMaterial(oldMat, scaleClass));

    const toon = new THREE.MeshToonMaterial({
      color: oldMat.color.clone(),
      emissive: oldMat.emissive ? oldMat.emissive.clone() : new THREE.Color(0x000000),
      emissiveIntensity: oldMat.emissiveIntensity || 0,
      gradientMap: isGlowing ? null : this.toonGradient,
      map,
      transparent: oldMat.transparent,
      opacity: oldMat.opacity,
      depthWrite: oldMat.depthWrite,
      alphaTest: oldMat.alphaTest,
      polygonOffset: oldMat.polygonOffset,
      polygonOffsetFactor: oldMat.polygonOffsetFactor,
      polygonOffsetUnits: oldMat.polygonOffsetUnits,
      side: oldMat.side,
      vertexColors: oldMat.vertexColors
    });

    if (!isGlowing && oldMat !== particleMat && !oldMat.vertexColors) {
      const hsl = this._hslScratch;
      toon.color.getHSL(hsl);
      if (hsl.s > 0.12 && hsl.l < 0.9) {
        toon.color.setHSL(hsl.h, Math.min(1, hsl.s * 1.12), hsl.l);
      }
    }

    return toon;
  }

  /**
   * Upgrade a single dynamically spawned Object3D / Mesh to Borderlands cel-shaded style.
   * Returns the Map of replaced StandardMaterial -> MeshToonMaterial for optional handle relinking.
   */
  upgradeObject(rootObj) {
    const primaryRemap = new Map();
    if (!rootObj) return primaryRemap;

    const variantRemap = new Map();

    rootObj.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      if (obj.userData && (obj.userData.isInkOutline || obj.userData.skipToon)) return;
      if (!this._needsConversion(obj.material)) return;

      const isInst = Boolean(obj.isInstancedMesh);
      const scaleClass = isInst ? this._classifyInstancedScale(obj) : this._classifyMeshScale(obj);
      const vKey = isInst ? `inst:${scaleClass}` : scaleClass;

      const swap = (m) => {
        if (!m || !m.isMeshStandardMaterial) return m;
        if (m.userData && m.userData.skipToon) return m;
        let variants = variantRemap.get(m);
        if (variants && variants.has(vKey)) return variants.get(vKey);

        const toon = this._createToonFromStandard(m, isInst, scaleClass, null);
        if (!variants) {
          variants = new Map();
          variantRemap.set(m, variants);
        }
        variants.set(vKey, toon);
        if (!primaryRemap.has(m) || vKey === 'std') {
          primaryRemap.set(m, toon);
        }
        return toon;
      };

      if (Array.isArray(obj.material)) obj.material = obj.material.map(swap);
      else obj.material = swap(obj.material);
    });

    for (const oldMat of primaryRemap.keys()) oldMat.dispose();
    return primaryRemap;
  }

  /**
   * Converts MeshStandardMaterials in a scene into crisp Borderlands MeshToonMaterials
   * while cleanly re-linking all dynamic vision, cache, expansion & ride material references!
   */
  upgradeSceneToBorderlands({ scene, world, splines, expansions }) {
    if (!scene) return;

    const variantRemap = new Map(); // Map<oldMat, Map<variantKey, MeshToonMaterial>>
    const primaryRemap = new Map(); // Map<oldMat, MeshToonMaterial>
    const particleMat = world && world.particleMesh ? world.particleMesh.material : null;

    const convertMat = (oldMat, isInstanced = false, scaleClass = 'std') => {
      if (!oldMat || !oldMat.isMeshStandardMaterial) return oldMat;
      if (oldMat.userData && oldMat.userData.skipToon) return oldMat;

      const variantKey = isInstanced ? `inst:${scaleClass}` : scaleClass;
      let variants = variantRemap.get(oldMat);
      if (variants && variants.has(variantKey)) {
        return variants.get(variantKey);
      }

      const toon = this._createToonFromStandard(oldMat, isInstanced, scaleClass, particleMat);

      if (!variants) {
        variants = new Map();
        variantRemap.set(oldMat, variants);
      }
      variants.set(variantKey, toon);

      if (!primaryRemap.has(oldMat) || variantKey === 'std') {
        primaryRemap.set(oldMat, toon);
      }

      return toon;
    };

    scene.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      if (obj.userData && (obj.userData.isInkOutline || obj.userData.skipToon)) return;
      if (!this._needsConversion(obj.material)) return;

      const isInst = Boolean(obj.isInstancedMesh);
      const scaleClass = isInst ? this._classifyInstancedScale(obj) : this._classifyMeshScale(obj);

      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => convertMat(m, isInst, scaleClass));
      } else {
        obj.material = convertMat(obj.material, isInst, scaleClass);
      }
    });

    const remapFn = (oldMat) => primaryRemap.get(oldMat) || oldMat;

    const remapMapCache = (cache) => {
      if (!cache || typeof cache.entries !== 'function') return;
      for (const [k, oldMat] of cache.entries()) {
        if (primaryRemap.has(oldMat)) {
          cache.set(k, primaryRemap.get(oldMat));
        }
      }
    };

    const remapSingle = (holder, prop) => {
      if (holder && holder[prop] && primaryRemap.has(holder[prop])) {
        holder[prop] = primaryRemap.get(holder[prop]);
      }
    };

    // Re-link all dynamic runtime material handles & caches
    if (splines) {
      if (splines.splines) {
        for (let i = 0; i < splines.splines.length; i++) {
          remapSingle(splines.splines[i], 'material');
        }
      }
      remapMapCache(splines._matCache);
      if (typeof splines.onMaterialsUpgraded === 'function') {
        splines.onMaterialsUpgraded(remapFn, primaryRemap);
      }
    }

    if (world) {
      if (world.fences) {
        for (let i = 0; i < world.fences.length; i++) {
          remapSingle(world.fences[i], 'visionMat');
        }
      }
      if (world.bouncers) {
        for (let i = 0; i < world.bouncers.length; i++) {
          const b = world.bouncers[i];
          if (b.visionMats) {
            b.visionMats = b.visionMats.map(remapFn);
          }
        }
      }
      if (world.tannenbaumRings) {
        for (let i = 0; i < world.tannenbaumRings.length; i++) {
          remapSingle(world.tannenbaumRings[i], 'mat');
        }
      }
      remapSingle(world, '_acornGoldMat');
      remapSingle(world, '_acornCapMat');
      remapMapCache(world._matCache);
      if (typeof world.onMaterialsUpgraded === 'function') {
        world.onMaterialsUpgraded(remapFn, primaryRemap);
      }
    }

    if (expansions) {
      const ids = typeof expansions.list === 'function'
        ? expansions.list()
        : (expansions._entries ? expansions._entries.map((e) => e.id) : []);

      for (let i = 0; i < ids.length; i++) {
        const mod = typeof expansions.get === 'function'
          ? expansions.get(ids[i])
          : expansions._entries[i].module;
        if (!mod) continue;

        remapMapCache(mod._matCache);
        remapSingle(mod, '_letterGoldMat');
        remapSingle(mod, '_snowLetterMat');
        remapSingle(mod, '_surfLetterMat');
        if (mod.mower) remapSingle(mod.mower, 'beaconMat');
        if (mod.buggy) remapSingle(mod.buggy, 'strobeMat');

        if (Array.isArray(mod.boostRings)) {
          for (let j = 0; j < mod.boostRings.length; j++) {
            remapSingle(mod.boostRings[j], 'outerMat');
          }
        }

        if (mod._projMat && mod._projMat.isMeshStandardMaterial) {
          if (primaryRemap.has(mod._projMat)) {
            mod._projMat = primaryRemap.get(mod._projMat);
          } else {
            const oldProj = mod._projMat;
            mod._projMat = this._createToonFromStandard(oldProj, false, 'std', null);
            oldProj.dispose();
          }
        }

        if (typeof mod.onMaterialsUpgraded === 'function') {
          mod.onMaterialsUpgraded(remapFn, primaryRemap);
        }
      }
    }

    this._lastConvertedCount = primaryRemap.size;

    // Dispose replaced standard materials cleanly
    for (const oldMat of primaryRemap.keys()) {
      oldMat.dispose();
    }
  }

  /**
   * Adds bold inverted-hull comic ink outlines directly to a hero character rig
   * (Squirrel, Santa, Barnaby, Mittens) so foreground characters pop like vault hunters!
   */
  addHeroInkOutlines(rootGroup, thickness = 1.075, colorHex = DEFAULT_OUTLINE_HEX) {
    if (!rootGroup) return;
    const outlineMat = this._getOutlineMaterial(colorHex);
    const targets = [];

    rootGroup.traverse((child) => {
      if (!child.isMesh || child.isInstancedMesh || !child.geometry) return;
      if (
        child.userData &&
        (child.userData.isInkOutline || child.userData.hasInkOutline || child.userData.skipInkOutline)
      ) {
        return;
      }

      // Skip translucent lenses/glass so inverted-hull black ink doesn't obscure see-through visors
      const primaryMat = Array.isArray(child.material) ? child.material[0] : child.material;
      if (primaryMat && primaryMat.transparent && (primaryMat.opacity ?? 1) < 0.85) return;

      // Skip tiny eye gleams / whiskers / thin decals
      if (child.geometry.boundingSphere === null) child.geometry.computeBoundingSphere();
      if (child.geometry.boundingSphere && child.geometry.boundingSphere.radius < 0.045) return;
      targets.push(child);
    });

    for (let i = 0; i < targets.length; i++) {
      const mesh = targets[i];
      const outline = new THREE.Mesh(mesh.geometry, outlineMat);
      outline.scale.setScalar(thickness);
      outline.userData.isInkOutline = true;
      outline.castShadow = false;
      outline.receiveShadow = false;
      outline.raycast = NOOP_RAYCAST;
      mesh.add(outline);
      mesh.userData.hasInkOutline = true;
    }
  }

  removeHeroInkOutlines(rootGroup) {
    if (!rootGroup) return;
    const toRemove = [];
    rootGroup.traverse((child) => {
      if (child.userData && child.userData.isInkOutline) {
        toRemove.push(child);
      } else if (child.userData && child.userData.hasInkOutline) {
        delete child.userData.hasInkOutline;
      }
    });
    for (let i = 0; i < toRemove.length; i++) {
      const outline = toRemove[i];
      if (outline.parent) outline.parent.remove(outline);
    }
  }

  dispose() {
    for (const grad of this._gradients.values()) {
      if (grad) grad.dispose();
    }
    this._gradients.clear();
    this.toonGradient = null;

    for (const mat of this._outlineMats.values()) {
      if (mat) mat.dispose();
    }
    this._outlineMats.clear();
    this.heroOutlineMat = null;

    for (const tex of Object.values(this.textures)) {
      if (tex) tex.dispose();
    }
    this.textures = {};
    this._customRules.length = 0;
    this._visitedMats.clear();
  }
}
