import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/**
 * Generates a crisp 3-step nearest-filter gradient texture for MeshToonMaterial.
 * Uses RGBAFormat for universal WebGL2 alignment safety.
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
 * Generates procedural offscreen <canvas> textures so the game uses zero external assets.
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
 * - Separate Viewmodel Scene & Camera (FOV 60, near 0.02, far 10, zero fog) rendered after depth clear
 * - HDR HalfFloat EffectComposer with calibrated Selective UnrealBloomPass & OutputPass
 */
export class Engine {
  constructor(container) {
    this.container = container;
    this.horizonColor = new THREE.Color(0x8ea9be);

    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio, 2);

    // WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    // Calibrated so crisp daylight snow stays below 0.88 HDR bloom threshold while reading bright post-tonemap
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

    // 2. Dedicated Viewmodel Scene & Camera (no fog, tight near/far, zero world clipping)
    this.viewmodelScene = new THREE.Scene();
    this.viewmodelCamera = new THREE.PerspectiveCamera(60, width / height, 0.02, 10);
    this.viewmodelCamera.rotation.order = 'YXZ';
    this.viewmodelScene.add(this.viewmodelCamera);

    // Shared stylized assets
    this.toonGradient = createToonGradientMap();
    this.textures = createProceduralTextures();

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
    // World lighting (calibrated below 0.88 linear on sunlit snow so only true emissives bloom)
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

    // Matching stylized lighting inside viewmodelScene (responds to player look direction & storm shift)
    this.viewmodelHemiLight = new THREE.HemisphereLight(0xaad2f2, 0x3b4d63, 0.82);
    this.viewmodelScene.add(this.viewmodelHemiLight);

    this.viewmodelSunLight = new THREE.DirectionalLight(0xfff1dc, 1.65);
    this.viewmodelSunLight.position.copy(this._sunDir).multiplyScalar(6.0);
    this.viewmodelScene.add(this.viewmodelSunLight);
  }

  _setupPostProcessing(width, height, dpr) {
    // Explicit HDR HalfFloat MSAA render target preserves emissive values > 1.0 cleanly
    const renderTarget = new THREE.WebGLRenderTarget(width * dpr, height * dpr, {
      type: THREE.HalfFloatType,
      samples: 4,
    });

    this.composer = new EffectComposer(this.renderer, renderTarget);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(width, height);

    // Pass 1: Main frontier world scene
    this.worldPass = new RenderPass(this.scene, this.camera);
    this.worldPass.clear = true;
    this.composer.addPass(this.worldPass);

    // Pass 2: Clear depth buffer ONLY, then draw first-person arms & weapons on top (zero clipping)
    this.viewmodelPass = new RenderPass(this.viewmodelScene, this.viewmodelCamera);
    this.viewmodelPass.clear = false;
    this.viewmodelPass.clearDepth = true;
    this.composer.addPass(this.viewmodelPass);

    // Pass 3: Selective HDR Bloom (high threshold keeps snow crisp; amber cores, cyan seams & sights glow)
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.45, // Subtle stylized bloom strength
      0.36, // Tight halo radius
      0.88  // High threshold for selective emissive bloom
    );
    this.composer.addPass(this.bloomPass);

    // Pass 4: ACES Filmic tone mapping + sRGB output conversion
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  /**
   * Aligns viewmodelCamera rotation with the world camera while staying at origin
   * so directional sunlight illuminates arms/weapons realistically as the player turns.
   */
  syncViewmodelCamera() {
    this.viewmodelCamera.quaternion.copy(this.camera.quaternion);
    this.viewmodelCamera.updateMatrixWorld(true);
  }

  /**
   * Maps a point in viewmodelScene space (FOV 60) onto the exact matching screen pixel
   * in world camera space (FOV 76..88) with zero allocations. Used for tracers, bolts, and grapple tether.
   */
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

    // Mirror atmospheric lighting onto first-person armored rig
    this.viewmodelHemiLight.color.copy(this.hemiLight.color);
    this.viewmodelHemiLight.groundColor.copy(this.hemiLight.groundColor);
    this.viewmodelHemiLight.intensity = 0.82 - s * 0.14;

    this.viewmodelSunLight.color.copy(this.sunLight.color);
    this.viewmodelSunLight.intensity = 1.65 - s * 0.45;
  }

  render() {
    this.syncViewmodelCamera();
    this.composer.render();
  }
}
