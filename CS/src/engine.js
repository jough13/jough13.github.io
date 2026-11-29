import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const OUTLINE_VERT = /* glsl */ `
  attribute vec3 aSmoothNormal;
  uniform float uThickness;
  uniform float uDistScale;
  varying float vFogDepth;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vec3 worldNormal = normalize(mat3(modelMatrix) * aSmoothNormal);
    vec4 mvOrigin = viewMatrix * worldPos;
    float camDist = max(0.0, -mvOrigin.z);

    // Distance-aware world extrusion keeps silhouettes readable across the basin
    float thickness = uThickness * (1.0 + camDist * uDistScale);
    worldPos.xyz += worldNormal * thickness;

    vec4 mvPosition = viewMatrix * worldPos;
    vFogDepth = -mvPosition.z;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const OUTLINE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uUseFog;
  varying float vFogDepth;

  void main() {
    vec3 col = uColor;
    if (uUseFog > 0.5) {
      float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
      col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Generates a crisp 3-step nearest-filter gradient texture for MeshToonMaterial.
 */
export function createToonGradientMap() {
  const data = new Uint8Array([
    76,  76,  76,  255, // Deep icy shadow band
    162, 162, 162, 255, // Stylized midtone band
    255, 255, 255, 255, // Crisp sunlit highlight band
  ]);

  const texture = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates procedural offscreen <canvas> textures (zero external assets).
 */
export function createProceduralTextures() {
  return {
    snow: createSnowTexture(),
    industrial: createIndustrialPanelTexture(),
    particle: createSoftParticleTexture(),
  };
}

function createSnowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#efefef';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 10 + Math.random() * 34;
    const h = 1 + Math.random() * 2.5;
    const shade = Math.random() > 0.5 ? 255 : 220;
    ctx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${0.08 + Math.random() * 0.12})`;
    ctx.fillRect(x, y, w, h);
  }

  for (let i = 0; i < 1200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 1 + Math.random() * 2;
    const v = 195 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.18)`;
    ctx.fillRect(x, y, s, s);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 34);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createIndustrialPanelTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#c9d2da';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(20, 30, 42, 0.08)';
  ctx.fillRect(0, 0, size * 0.5, size * 0.5);
  ctx.fillRect(size * 0.5, size * 0.5, size * 0.5, size * 0.5);

  ctx.strokeStyle = 'rgba(24, 32, 42, 0.65)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.5);
  ctx.lineTo(size, size * 0.5);
  ctx.moveTo(size * 0.5, 0);
  ctx.lineTo(size * 0.5, size);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, size * 0.5 + 3);
  ctx.lineTo(size - 4, size * 0.5 + 3);
  ctx.moveTo(size * 0.5 + 3, 4);
  ctx.lineTo(size * 0.5 + 3, size - 4);
  ctx.stroke();

  ctx.fillStyle = 'rgba(30, 40, 52, 0.7)';
  const offsets = [14, size * 0.5 - 14, size * 0.5 + 14, size - 14];
  for (const ox of offsets) {
    for (const oy of offsets) {
      ctx.beginPath();
      ctx.arc(ox, oy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (let i = 0; i < 85; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const h = 12 + Math.random() * 48;
    ctx.fillStyle = Math.random() > 0.35
      ? 'rgba(38, 48, 58, 0.12)'
      : 'rgba(240, 248, 255, 0.16)';
    ctx.fillRect(x, y, 2 + Math.random() * 3, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftParticleTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(
    size * 0.5, size * 0.5, 2,
    size * 0.5, size * 0.5, size * 0.5
  );
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.45, 'rgba(225, 240, 252, 0.7)');
  grad.addColorStop(1.0, 'rgba(200, 225, 245, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Core rendering engine:
 * - World Scene + FogExp2 + Shadow-tracking Sun
 * - Separate Viewmodel Scene & Camera (FOV 60, near 0.02, far 10, zero fog)
 * - HDR HalfFloat EffectComposer with Selective UnrealBloomPass & OutputPass
 * - Borderlands-style Smooth-Normal Inverted-Hull Cel Outline & Ink Crease System
 */
export class Engine {
  constructor(container) {
    this.container = container;
    this.horizonColor = new THREE.Color(0x8ea9be);

    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio, 2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.autoClear = false;
    container.appendChild(this.renderer.domElement);

    // 1. Main World Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = this.horizonColor;
    this.scene.fog = new THREE.FogExp2(this.horizonColor.getHex(), 0.0036);

    this.camera = new THREE.PerspectiveCamera(76, width / height, 0.15, 2400);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // 2. Dedicated Viewmodel Scene & Camera
    this.viewmodelScene = new THREE.Scene();
    this.viewmodelCamera = new THREE.PerspectiveCamera(60, width / height, 0.02, 10);
    this.viewmodelCamera.rotation.order = 'YXZ';
    this.viewmodelScene.add(this.viewmodelCamera);

    // Shared stylized assets
    this.toonGradient = createToonGradientMap();
    this.textures = createProceduralTextures();

    // Cel-outline caches (shared GPU buffers + auto-synced fog uniforms)
    this._outlineGeoCache = new WeakMap();
    this._edgeGeoCache = new WeakMap();
    this._outlineMatCache = new Map();
    this._fogOutlineMats = [];
    this._worldEdgeMat = new THREE.LineBasicMaterial({
      color: 0x0f1722,
      transparent: true,
      opacity: 0.48,
      fog: true,
    });
    this._vmEdgeMat = new THREE.LineBasicMaterial({
      color: 0x0b1119,
      transparent: true,
      opacity: 0.58,
      fog: false,
    });

    // Scratch vectors (zero per-frame allocations)
    this._sunDir = new THREE.Vector3(0.58, 0.62, 0.52).normalize();
    this._sunOffset = this._sunDir.clone().multiplyScalar(140);
    this._projScratch = new THREE.Vector3();

    // Atmospheric shift state (0 = arctic daylight, 1 = Monolith twilight storm)
    this.atmosphereShift = 0;
    this.atmosphereTarget = 0;
    this._dayFogColor = new THREE.Color(0x8ea9be);
    this._stormFogColor = new THREE.Color(0x1f3147);
    this._dayHemiSky = new THREE.Color(0xaad2f2);
    this._stormHemiSky = new THREE.Color(0x3b7aa6);
    this._dayHemiGround = new THREE.Color(0x3b4d63);
    this._stormHemiGround = new THREE.Color(0x17212e);
    this._daySunColor = new THREE.Color(0xfff1dc);
    this._stormSunColor = new THREE.Color(0x9bd4ff);

    this._setupLighting();
    this._setupPostProcessing(width, height, dpr);
    window.addEventListener('resize', () => this.onResize());
  }

  _setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xaad2f2, 0x3b4d63, 0.76);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1dc, 1.72);
    this.sunLight.position.copy(this._sunOffset);
    this.sunLight.castShadow = true;

    const shadowExtent = 82;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 340;
    this.sunLight.shadow.camera.left = -shadowExtent;
    this.sunLight.shadow.camera.right = shadowExtent;
    this.sunLight.shadow.camera.top = shadowExtent;
    this.sunLight.shadow.camera.bottom = -shadowExtent;
    this.sunLight.shadow.bias = -0.00055;
    this.sunLight.shadow.normalBias = 0.04;

    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.viewmodelHemiLight = new THREE.HemisphereLight(0xaad2f2, 0x3b4d63, 0.82);
    this.viewmodelScene.add(this.viewmodelHemiLight);

    this.viewmodelSunLight = new THREE.DirectionalLight(0xfff1dc, 1.65);
    this.viewmodelSunLight.position.copy(this._sunDir).multiplyScalar(6.0);
    this.viewmodelScene.add(this.viewmodelSunLight);
  }

  _setupPostProcessing(width, height, dpr) {
    const renderTarget = new THREE.WebGLRenderTarget(width * dpr, height * dpr, {
      type: THREE.HalfFloatType,
      samples: 4,
    });

    this.composer = new EffectComposer(this.renderer, renderTarget);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);

    this.worldPass = new RenderPass(this.scene, this.camera);
    this.worldPass.clear = true;
    this.composer.addPass(this.worldPass);

    this.viewmodelPass = new RenderPass(this.viewmodelScene, this.viewmodelCamera);
    this.viewmodelPass.clear = false;
    this.viewmodelPass.clearDepth = true;
    this.composer.addPass(this.viewmodelPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.45,
      0.36,
      0.88
    );
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  // =========================================================================
  // BORDERLANDS-STYLE CEL OUTLINE & INK CREASE SYSTEM
  // =========================================================================

  /**
   * Computes averaged smooth normals per shared spatial vertex so inverted-hull extrusion
   * NEVER splits hard box/cylinder corners. Cached per source BufferGeometry.
   */
  _getSmoothOutlineGeometry(sourceGeo) {
    let cached = this._outlineGeoCache.get(sourceGeo);
    if (cached) return cached;

    const geo = sourceGeo.clone();
    const pos = geo.attributes.position;
    let norm = geo.attributes.normal;
    if (!norm) {
      geo.computeVertexNormals();
      norm = geo.attributes.normal;
    }

    const sums = new Map();
    const count = pos.count;
    const keys = new Array(count);

    for (let i = 0; i < count; i++) {
      const kx = Math.round(pos.getX(i) * 1000);
      const ky = Math.round(pos.getY(i) * 1000);
      const kz = Math.round(pos.getZ(i) * 1000);
      const key = `${kx},${ky},${kz}`;
      keys[i] = key;

      let acc = sums.get(key);
      if (!acc) {
        acc = [0, 0, 0];
        sums.set(key, acc);
      }
      acc[0] += norm.getX(i);
      acc[1] += norm.getY(i);
      acc[2] += norm.getZ(i);
    }

    const smooth = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const acc = sums.get(keys[i]);
      const len = Math.hypot(acc[0], acc[1], acc[2]) || 1.0;
      smooth[i * 3] = acc[0] / len;
      smooth[i * 3 + 1] = acc[1] / len;
      smooth[i * 3 + 2] = acc[2] / len;
    }

    geo.setAttribute('aSmoothNormal', new THREE.BufferAttribute(smooth, 3));
    this._outlineGeoCache.set(sourceGeo, geo);
    return geo;
  }

  _getEdgeGeometry(sourceGeo, thresholdAngle = 24) {
    let cached = this._edgeGeoCache.get(sourceGeo);
    if (cached) return cached;

    cached = new THREE.EdgesGeometry(sourceGeo, thresholdAngle);
    this._edgeGeoCache.set(sourceGeo, cached);
    return cached;
  }

  _getOutlineMaterial(thickness, useFog, distScale, colorHex = 0x0c131d) {
    const key = `${thickness.toFixed(4)}_${useFog ? 1 : 0}_${distScale.toFixed(4)}_${colorHex}`;
    let mat = this._outlineMatCache.get(key);
    if (mat) return mat;

    mat = new THREE.ShaderMaterial({
      vertexShader: OUTLINE_VERT,
      fragmentShader: OUTLINE_FRAG,
      side: THREE.BackSide,
      uniforms: {
        uThickness: { value: thickness },
        uDistScale: { value: distScale },
        uColor: { value: new THREE.Color(colorHex) },
        uFogColor: { value: this.scene.fog.color.clone() },
        uFogDensity: { value: this.scene.fog.density },
        uUseFog: { value: useFog ? 1.0 : 0.0 },
      },
    });

    this._outlineMatCache.set(key, mat);
    if (useFog) this._fogOutlineMats.push(mat);
    return mat;
  }

  /**
   * Applies Borderlands-style silhouette outlines (+ optional hard-edge ink creases) to a mesh or group.
   * Automatically skips emissive cores, sights, transparent effects, and weak points (unless included).
   * Attached as child meshes so non-recursive weapon/grapple raycasts remain untouched.
   */
  applyCelOutline(root, options = {}) {
    const {
      thickness = 0.04,
      useFog = true,
      distScale = useFog ? 0.016 : 0.0,
      color = 0x0c131d,
      edgeLines = true,
      edgeThreshold = 26,
      includeWeakPoints = false,
      hull = true,
    } = options;

    const targets = [];
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry || !obj.material) return;
      if (obj.userData.isOutline || obj.userData.noOutline) return;
      if (obj.userData.isWeakPoint && !includeWeakPoints) return;

      const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      if (!mat || mat.transparent) return;
      if (mat.emissiveIntensity && mat.emissiveIntensity > 0.5) return;

      targets.push(obj);
    });

    const outlineMat = hull ? this._getOutlineMaterial(thickness, useFog, distScale, color) : null;
    const lineMat = edgeLines ? (useFog ? this._worldEdgeMat : this._vmEdgeMat) : null;

    for (let i = 0; i < targets.length; i++) {
      const mesh = targets[i];

      if (hull && outlineMat) {
        const outGeo = this._getSmoothOutlineGeometry(mesh.geometry);
        const outMesh = new THREE.Mesh(outGeo, outlineMat);
        outMesh.userData.isOutline = true;
        outMesh.castShadow = false;
        outMesh.receiveShadow = false;
        mesh.add(outMesh);
      }

      if (edgeLines && lineMat) {
        const edgeGeo = this._getEdgeGeometry(mesh.geometry, edgeThreshold);
        const lines = new THREE.LineSegments(edgeGeo, lineMat);
        lines.userData.isOutline = true;
        lines.scale.setScalar(1.002);
        mesh.add(lines);
      }
    }
  }

  setViewmodelFov(fov) {
    if (Math.abs(this.viewmodelCamera.fov - fov) > 0.04) {
      this.viewmodelCamera.fov = fov;
      this.viewmodelCamera.updateProjectionMatrix();
    }
  }

  syncViewmodelCamera() {
    this.viewmodelCamera.quaternion.copy(this.camera.quaternion);
    this.viewmodelCamera.updateMatrixWorld(true);
  }

  viewmodelToWorld(vmWorldPos, outWorldPos) {
    const dist = Math.max(0.25, vmWorldPos.length());
    this._projScratch.copy(vmWorldPos).project(this.viewmodelCamera);
    this._projScratch.z = 0.5;
    this._projScratch.unproject(this.camera);
    this._projScratch.sub(this.camera.position).normalize();
    return outWorldPos.copy(this.camera.position).addScaledVector(this._projScratch, dist);
  }

  updateSunTracking(focusPos) {
    const snap = 2.0;
    const sx = Math.round(focusPos.x / snap) * snap;
    const sy = Math.round(focusPos.y / snap) * snap;
    const sz = Math.round(focusPos.z / snap) * snap;

    this.sunLight.target.position.set(sx, sy, sz);
    this.sunLight.position.set(
      sx + this._sunOffset.x,
      sy + this._sunOffset.y,
      sz + this._sunOffset.z
    );
  }

  onResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.viewmodelCamera.aspect = width / height;
    this.viewmodelCamera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
  }

  setAtmosphereTarget(value) {
    this.atmosphereTarget = Math.max(0, Math.min(1, value));
  }

  updateAtmosphere(dt) {
    if (Math.abs(this.atmosphereShift - this.atmosphereTarget) < 0.0005) return;
    this.atmosphereShift += (this.atmosphereTarget - this.atmosphereShift) * (1.0 - Math.exp(-0.9 * dt));
    const s = this.atmosphereShift;

    this.scene.fog.color.copy(this._dayFogColor).lerp(this._stormFogColor, s);
    this.scene.background.copy(this.scene.fog.color);
    this.scene.fog.density = 0.0036 + s * 0.0014;

    this.hemiLight.color.copy(this._dayHemiSky).lerp(this._stormHemiSky, s);
    this.hemiLight.groundColor.copy(this._dayHemiGround).lerp(this._stormHemiGround, s);
    this.hemiLight.intensity = 0.76 - s * 0.14;

    this.sunLight.color.copy(this._daySunColor).lerp(this._stormSunColor, s);
    this.sunLight.intensity = 1.72 - s * 0.48;

    this.viewmodelHemiLight.color.copy(this.hemiLight.color);
    this.viewmodelHemiLight.groundColor.copy(this.hemiLight.groundColor);
    this.viewmodelHemiLight.intensity = 0.82 - s * 0.14;

    this.viewmodelSunLight.color.copy(this.sunLight.color);
    this.viewmodelSunLight.intensity = 1.65 - s * 0.45;

    // Keep distant cel outlines synced with atmospheric storm fog
    for (let i = 0; i < this._fogOutlineMats.length; i++) {
      const u = this._fogOutlineMats[i].uniforms;
      u.uFogColor.value.copy(this.scene.fog.color);
      u.uFogDensity.value = this.scene.fog.density;
    }
  }

  render() {
    this.syncViewmodelCamera();
    this.composer.render();
  }
}
