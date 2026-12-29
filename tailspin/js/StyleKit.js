import * as THREE from 'three';

const TOON_PRESETS = {
  // 4-band crisp graphic-novel stepped shading (shadow -> mid -> lit -> bright rim)
  borderlands: new Uint8Array([
    82,  82,  96,  255,
    148, 148, 158, 255,
    214, 214, 214, 255,
    255, 255, 255, 255
  ]),
  // 3-band punchy anime cel-shading
  anime: new Uint8Array([
    92,  94,  112, 255,
    186, 186, 194, 255,
    255, 255, 255, 255
  ]),
  // High-contrast ink-heavy graphic novel noir
  noir: new Uint8Array([
    46,  48,  62,  255,
    126, 128, 140, 255,
    210, 212, 220, 255,
    255, 255, 255, 255
  ]),
  // 5-band painterly soft-cel shading
  soft: new Uint8Array([
    96,  98,  112, 255,
    142, 144, 154, 255,
    186, 188, 194, 255,
    226, 228, 232, 255,
    255, 255, 255, 255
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
  constructor() {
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
    const tex = new THREE.DataTexture(data, data.length / 4, 1, THREE.RGBAFormat);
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
    tex.anisotropy = 4;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * Subtle Borderlands-style diagonal ink hatch & comic scuff overlay (multiplies cleanly with any base color).
   */
  _createInkHatchTexture(bg, stroke, alpha = 0.16, density = 18, repX = 2, repY = 2) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = 'rgba(20, 26, 40, 0.035)';
    for (let i = 0; i < 240; i++) {
      const x = (i * 73) % size;
      const y = (i * 137) % size;
      ctx.fillRect(x, y, 3, 2);
    }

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

    return this._wrapRepeat(c, repX, repY);
  }

  /**
   * Neutral comic grass/sand/snow stipple for terrain planes (never tints vertex colors!).
   */
  _createTerrainStippleTexture(repX = 38, repY = 38) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 18; i++) {
      const x = (i * 67 + 19) % size;
      const y = (i * 113 + 31) % size;
      const r = 16 + (i % 4) * 9;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 32, 48, 0.032)' : 'rgba(255, 255, 255, 0.06)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(22, 30, 44, 0.13)';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    for (let i = 0; i < 42; i++) {
      const x = ((i * 89) % (size - 24)) + 12;
      const y = ((i * 53) % (size - 24)) + 12;
      ctx.beginPath();
      ctx.moveTo(x - 5, y + 3);
      ctx.lineTo(x - 1, y - 5);
      ctx.moveTo(x + 1, y + 4);
      ctx.lineTo(x + 5, y - 4);
      ctx.stroke();
    }

    return this._wrapRepeat(c, repX, repY);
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

    const planks = 6;
    const ph = size / planks;
    for (let i = 0; i < planks; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 14, 10, 0.05)' : 'rgba(255, 255, 255, 0.0)';
      ctx.fillRect(0, i * ph, size, ph);

      ctx.strokeStyle = 'rgba(20, 14, 10, 0.32)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, i * ph + 1);
      ctx.lineTo(size, i * ph + 1);
      ctx.stroke();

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
   * Hand-inked European cobblestones for plazas & stonework.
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

  /**
   * Stylized Borderlands inked leaf clusters for oaks, pines & hedges.
   */
  _createFoliageInkTexture() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(12, 32, 18, 0.22)';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 44; i++) {
      const x = ((i * 71) % (size - 28)) + 14;
      const y = ((i * 109) % (size - 28)) + 14;
      const r = 10 + (i % 4) * 4;
      const a0 = (i * 1.1) % (Math.PI * 2);

      ctx.fillStyle = i % 3 === 0 ? 'rgba(12, 36, 18, 0.055)' : 'rgba(255, 255, 255, 0.04)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, r, a0, a0 + Math.PI * 0.85);
      ctx.stroke();
    }

    return this._wrapRepeat(c, 3, 3);
  }

  /**
   * Crisp pale-blue inked snow-crust strokes for roofs, drifts & frost caps.
   */
  _createSnowInkTexture() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(110, 155, 210, 0.2)';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    for (let i = 0; i < 30; i++) {
      const x = ((i * 83) % (size - 32)) + 16;
      const y = ((i * 59) % (size - 20)) + 10;
      const w = 16 + (i % 5) * 6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + w * 0.5, y - 4, x + w, y + 1);
      ctx.stroke();
    }

    return this._wrapRepeat(c, 2, 2);
  }

  /**
   * Comic brushed-metal highlight scratches for coaster steel & towers.
   */
  _createMetalInkTexture() {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(18, 28, 42, 0.2)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 36; i++) {
      const x = (i * 59) % size;
      const y = (i * 97) % size;
      const len = 18 + (i % 5) * 10;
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
   * Handles explicit `userData.styleRole`, sculpted world-UV heightmap terrains,
   * flat ground planes, and long narrow strips without stretching ink textures.
   */
  _classifyMeshScale(mesh) {
    if (!mesh || !mesh.geometry) return 'std';
    if (mesh.userData && mesh.userData.skipInkMap) return 'none';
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

  _createToonFromStandard(oldMat, isInstanced, scaleClass, particleMat) {
    const isGlowing = (oldMat.emissiveIntensity || 0) > 0.3;
    const map = (oldMat === particleMat || isInstanced)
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
      if (obj.userData && obj.userData.isInkOutline) return;
      if (!this._needsConversion(obj.material)) return;

      const isInst = Boolean(obj.isInstancedMesh);
      const scaleClass = isInst ? 'std' : this._classifyMeshScale(obj);
      const vKey = isInst ? 'inst' : scaleClass;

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

      const variantKey = isInstanced ? 'inst' : scaleClass;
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
      if (obj.userData && obj.userData.isInkOutline) return;
      if (!this._needsConversion(obj.material)) return;

      const isInst = Boolean(obj.isInstancedMesh);
      const scaleClass = isInst ? 'std' : this._classifyMeshScale(obj);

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
