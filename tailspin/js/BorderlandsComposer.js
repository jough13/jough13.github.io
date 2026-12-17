import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const MAX_POSTFX_DPR = 1.35;

const BORDERLANDS_INK_SHADER = {
  uniforms: {
    tDiffuse:       { value: null },
    tColor:         { value: null },
    tDepth:         { value: null },
    resolution:     { value: new THREE.Vector2(1280, 720) },
    edgeScale:      { value: 1.0 },
    cameraNear:     { value: 0.08 },
    cameraFar:      { value: 380.0 },
    inkStrength:    { value: 0.88 },
    hatchStrength:  { value: 0.24 },
    vibrance:       { value: 0.16 },
    vignetteAmt:    { value: 0.22 },
    inkColor:       { value: new THREE.Color(0x0c0e18) }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tColor;
    uniform sampler2D tDepth;
    uniform vec2 resolution;
    uniform float edgeScale;
    uniform float cameraNear;
    uniform float cameraFar;
    uniform float inkStrength;
    uniform float hatchStrength;
    uniform float vibrance;
    uniform float vignetteAmt;
    uniform vec3 inkColor;

    varying vec2 vUv;

    float linearDepth(vec2 uv) {
      float d = texture2D(tDepth, uv).x;
      float z = d * 2.0 - 1.0;
      return (2.0 * cameraNear * cameraFar) / max(0.0001, (cameraFar + cameraNear - z * (cameraFar - cameraNear)));
    }

    float toneLuma(vec3 c) {
      vec3 mapped = max(c, vec3(0.0)) / (1.0 + max(c, vec3(0.0)));
      return dot(mapped, vec3(0.299, 0.587, 0.114));
    }

    void main() {
      vec2 texel = edgeScale / resolution;
      vec4 baseSample = texture2D(tColor, vUv);
      vec3 col = max(baseSample.rgb, vec3(0.0));

      // 1. Distance-aware Laplacian depth silhouette edge (cancels flat slopes like snow/ramps!)
      float dC = linearDepth(vUv);
      float dL = linearDepth(vUv - vec2(texel.x, 0.0));
      float dR = linearDepth(vUv + vec2(texel.x, 0.0));
      float dU = linearDepth(vUv + vec2(0.0, texel.y));
      float dD = linearDepth(vUv - vec2(0.0, texel.y));

      float lapDepth = abs(dL + dR - 2.0 * dC) + abs(dU + dD - 2.0 * dC);
      float depthEdge = smoothstep(0.06, 0.24, lapDepth / max(1.2, dC * 0.22));

      // Fade depth ink smoothly over distance so expanded outer districts stay sharp & fog stays clean
      float distFade = 1.0 - smoothstep(65.0, 175.0, dC);
      depthEdge *= distFade;

      // 2. Internal graphic-novel crease lines (3x3 luminance Sobel)
      float lTL = toneLuma(texture2D(tColor, vUv + vec2(-texel.x,  texel.y)).rgb);
      float lTC = toneLuma(texture2D(tColor, vUv + vec2( 0.0,      texel.y)).rgb);
      float lTR = toneLuma(texture2D(tColor, vUv + vec2( texel.x,  texel.y)).rgb);
      float lML = toneLuma(texture2D(tColor, vUv + vec2(-texel.x,  0.0    )).rgb);
      float lMR = toneLuma(texture2D(tColor, vUv + vec2( texel.x,  0.0    )).rgb);
      float lBL = toneLuma(texture2D(tColor, vUv + vec2(-texel.x, -texel.y)).rgb);
      float lBC = toneLuma(texture2D(tColor, vUv + vec2( 0.0,     -texel.y)).rgb);
      float lBR = toneLuma(texture2D(tColor, vUv + vec2( texel.x, -texel.y)).rgb);

      float gx = -lTL - 2.0 * lML - lBL + lTR + 2.0 * lMR + lBR;
      float gy = -lTL - 2.0 * lTC - lTR + lBL + 2.0 * lBC + lBR;
      float lumaEdge = smoothstep(0.24, 0.56, length(vec2(gx, gy))) * 0.58 * distFade;

      // Preserve bright HDR emissive lights so Christmas lights, visors & neon rails bloom cleanly!
      float peakChannel = max(col.r, max(col.g, col.b));
      float emissiveGuard = 1.0 - smoothstep(0.95, 1.45, peakChannel);

      float edge = clamp(max(depthEdge, lumaEdge), 0.0, 1.0) * inkStrength * emissiveGuard;

      // 3. Subtle Borderlands diagonal ink cross-hatching in foreground/midground shadows
      float luma = toneLuma(col);
      float hatchDist = 1.0 - smoothstep(28.0, 82.0, dC);
      float shadowMask = (1.0 - smoothstep(0.08, 0.28, luma)) * hatchDist * emissiveGuard;
      float diagA = smoothstep(0.72, 0.96, sin((gl_FragCoord.x + gl_FragCoord.y) * 0.85));
      float diagB = smoothstep(0.76, 0.96, sin((gl_FragCoord.x - gl_FragCoord.y) * 0.85))
                  * (1.0 - smoothstep(0.04, 0.14, luma));
      float hatch = clamp(diagA * 0.65 + diagB * 0.65, 0.0, 1.0) * shadowMask * hatchStrength;

      // 4. Punchy comic-book vibrance (clamped >= 0 to prevent negative linear HDR halos!)
      float avg = dot(col, vec3(0.3333));
      col = max(mix(vec3(avg), col, 1.0 + vibrance * emissiveGuard), vec3(0.0));

      // Composite shadow hatching & crisp ink silhouettes
      col = mix(col, inkColor, clamp(hatch + edge, 0.0, 0.92));

      // 5. Subtle cinematic graphic-novel corner vignette
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - dot(centered, centered) * vignetteAmt * 1.6;
      col *= clamp(vig, 0.65, 1.0);

      gl_FragColor = vec4(col, baseSample.a);
    }
  `
};

const QUALITY_MODES = [
  { id: 'ultra',   label: '🎨 INK+BLOOM',  useComposer: true,  useBloom: true,  inkMult: 1.0,  hatchMult: 1.0,  vibrance: 0.16, edgeBoost: 1.0  },
  { id: 'comic',   label: '🎨 COMIC BOLD', useComposer: true,  useBloom: true,  inkMult: 1.18, hatchMult: 1.65, vibrance: 0.24, edgeBoost: 1.25 },
  { id: 'high',    label: '🎨 INK ONLY',   useComposer: true,  useBloom: false, inkMult: 1.0,  hatchMult: 1.0,  vibrance: 0.16, edgeBoost: 1.0  },
  { id: 'classic', label: '🎨 CLASSIC',    useComposer: false, useBloom: false, inkMult: 0.0,  hatchMult: 0.0,  vibrance: 0.0,  edgeBoost: 1.0  }
];

export class BorderlandsComposer {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;

    const isCoarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    this.modeIndex = isCoarse ? 2 : 0; // Desktop -> INK+BLOOM, Mobile -> INK ONLY

    this._width = window.innerWidth;
    this._height = window.innerHeight;
    this._dpr = Math.min(renderer.getPixelRatio(), MAX_POSTFX_DPR);
    this._isChristmas = false;

    // Activate WebGL2 float/half-float color buffer extension cleanly when supported
    const supportsHalfFloat =
      renderer.capabilities.isWebGL2 &&
      Boolean(
        renderer.extensions.get('EXT_color_buffer_float') ||
        renderer.extensions.get('EXT_color_buffer_half_float')
      );

    const rtType = supportsHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const rtW = Math.max(1, Math.floor(this._width * this._dpr));
    const rtH = Math.max(1, Math.floor(this._height * this._dpr));

    // Dedicated single-render HDR color + depth buffer (zero double-render overhead!)
    this.sceneTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
      type: rtType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false
    });
    this.sceneTarget.depthTexture = new THREE.DepthTexture(rtW, rtH, THREE.UnsignedIntType);

    // Post-processing composer (Ink + Cross-Hatch -> Half-Res Selective Bloom -> ToneMapped Output)
    const compTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
      type: rtType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter
    });
    this.composer = new EffectComposer(renderer, compTarget);
    this.composer.setPixelRatio(this._dpr);
    this.composer.setSize(this._width, this._height);

    this.inkPass = new ShaderPass(BORDERLANDS_INK_SHADER);
    this.inkPass.uniforms.tColor.value = this.sceneTarget.texture;
    this.inkPass.uniforms.tDepth.value = this.sceneTarget.depthTexture;
    this.inkPass.uniforms.resolution.value.set(rtW, rtH);
    this.inkPass.uniforms.cameraNear.value = camera.near;
    this.inkPass.uniforms.cameraFar.value = camera.far;
    this.composer.addPass(this.inkPass);

    // Half-resolution selective HDR Bloom (75% faster GPU fill-rate & single resize allocation!)
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(rtW * 0.5)), Math.max(1, Math.floor(rtH * 0.5))),
      0.42,
      0.45,
      0.88
    );
    const origBloomSetSize = this.bloomPass.setSize.bind(this.bloomPass);
    this.bloomPass.setSize = (w, h) => {
      origBloomSetSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    };
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this._syncTuningUniforms(rtH);
    this._applyQualityMode();
  }

  _syncTuningUniforms(rtH) {
    const mode = QUALITY_MODES[this.modeIndex];
    const baseInk = this._isChristmas ? 0.84 : 0.9;
    const baseHatch = this._isChristmas ? 0.26 : 0.22;
    const resScale = THREE.MathUtils.clamp((rtH || (this._height * this._dpr)) / 820, 0.85, 1.75);

    this.inkPass.uniforms.inkStrength.value = Math.min(1.0, baseInk * mode.inkMult);
    this.inkPass.uniforms.hatchStrength.value = Math.min(0.65, baseHatch * mode.hatchMult);
    this.inkPass.uniforms.vibrance.value = mode.vibrance;
    this.inkPass.uniforms.edgeScale.value = resScale * mode.edgeBoost;

    this.bloomPass.strength = this._isChristmas ? 0.62 : 0.36;
    this.bloomPass.threshold = this._isChristmas ? 0.82 : 0.9;
  }

  _applyQualityMode() {
    const mode = QUALITY_MODES[this.modeIndex];
    this.bloomPass.enabled = mode.useBloom;
    this._syncTuningUniforms(this._height * this._dpr);
  }

  cycleQuality() {
    this.modeIndex = (this.modeIndex + 1) % QUALITY_MODES.length;
    this._applyQualityMode();
    return this.getQualityMode();
  }

  setQualityMode(idOrIndex) {
    if (typeof idOrIndex === 'string') {
      const idx = QUALITY_MODES.findIndex((m) => m.id === idOrIndex);
      if (idx === -1) return false;
      this.modeIndex = idx;
    } else if (Number.isFinite(idOrIndex)) {
      const len = QUALITY_MODES.length;
      this.modeIndex = ((Math.floor(idOrIndex) % len) + len) % len;
    } else {
      return false;
    }
    this._applyQualityMode();
    return true;
  }

  getQualityMode() {
    return QUALITY_MODES[this.modeIndex];
  }

  /**
   * Runtime uniform override API for Photo Mode filters or future park themes.
   */
  setInkConfig(opts = {}) {
    const u = this.inkPass.uniforms;
    if (Number.isFinite(opts.inkStrength)) u.inkStrength.value = opts.inkStrength;
    if (Number.isFinite(opts.hatchStrength)) u.hatchStrength.value = opts.hatchStrength;
    if (Number.isFinite(opts.vibrance)) u.vibrance.value = opts.vibrance;
    if (Number.isFinite(opts.vignetteAmt)) u.vignetteAmt.value = opts.vignetteAmt;
    if (opts.inkColor !== undefined) u.inkColor.value.set(opts.inkColor);
  }

  /**
   * Tune Bloom & Ink mood slightly for Daytime Backyard vs Evening Christmas Town!
   */
  setParkTuning(isChristmas) {
    this._isChristmas = Boolean(isChristmas);
    this._syncTuningUniforms(this._height * this._dpr);
  }

  resize(width, height) {
    this._width = width;
    this._height = height;
    this._dpr = Math.min(this.renderer.getPixelRatio(), MAX_POSTFX_DPR);

    const rtW = Math.max(1, Math.floor(width * this._dpr));
    const rtH = Math.max(1, Math.floor(height * this._dpr));

    this.sceneTarget.setSize(rtW, rtH);
    this.composer.setPixelRatio(this._dpr);
    this.composer.setSize(width, height);

    this.inkPass.uniforms.tColor.value = this.sceneTarget.texture;
    this.inkPass.uniforms.tDepth.value = this.sceneTarget.depthTexture;
    this.inkPass.uniforms.resolution.value.set(rtW, rtH);
    this._syncTuningUniforms(rtH);
  }

  render() {
    const mode = QUALITY_MODES[this.modeIndex];
    if (!mode.useComposer) {
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.inkPass.uniforms.cameraNear.value = this.camera.near;
    this.inkPass.uniforms.cameraFar.value = this.camera.far;

    // 1. Single scene render into HDR color + depth buffer
    this.renderer.setRenderTarget(this.sceneTarget);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);

    // 2. Run Borderlands Ink + Cross-Hatch + Selective Bloom + ACES Output
    this.composer.render();
  }

  dispose() {
    if (this.sceneTarget) {
      if (this.sceneTarget.depthTexture) this.sceneTarget.depthTexture.dispose();
      this.sceneTarget.dispose();
      this.sceneTarget = null;
    }
    if (this.inkPass && typeof this.inkPass.dispose === 'function') this.inkPass.dispose();
    if (this.bloomPass && typeof this.bloomPass.dispose === 'function') this.bloomPass.dispose();
    if (this.outputPass && typeof this.outputPass.dispose === 'function') this.outputPass.dispose();
    if (this.composer && typeof this.composer.dispose === 'function') this.composer.dispose();
  }
}
