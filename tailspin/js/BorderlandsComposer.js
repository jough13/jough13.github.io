import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const DEFAULT_MAX_POSTFX_DPR_DESKTOP = 1.85;
const DEFAULT_MAX_POSTFX_DPR_MOBILE = 1.25;

const BORDERLANDS_INK_SHADER = {
  uniforms: {
    tDiffuse:       { value: null },
    tColor:         { value: null },
    tDepth:         { value: null },
    resolution:     { value: new THREE.Vector2(1280, 720) },
    invResolution:  { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    edgeTexel:      { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    edgeScale:      { value: 1.0 },
    hatchFreq:      { value: 0.85 },
    sharpness:      { value: 0.24 },
    cameraNear:     { value: 0.08 },
    cameraFar:      { value: 760.0 },
    depthParams:    { value: new THREE.Vector3(2.0 * 0.08 * 760.0, 760.08, 759.92) },
    inkStrength:    { value: 0.88 },
    hatchStrength:  { value: 0.24 },
    vibrance:       { value: 0.18 },
    vignetteAmt:    { value: 0.20 },
    distFadeRange:  { value: new THREE.Vector2(65.0, 175.0) },
    emissiveRange:  { value: new THREE.Vector2(0.95, 1.45) },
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
    uniform vec2 invResolution;
    uniform vec2 edgeTexel;
    uniform float edgeScale;
    uniform float hatchFreq;
    uniform float sharpness;
    uniform vec3 depthParams;
    uniform float inkStrength;
    uniform float hatchStrength;
    uniform float vibrance;
    uniform float vignetteAmt;
    uniform vec2 distFadeRange;
    uniform vec2 emissiveRange;
    uniform vec3 inkColor;

    varying vec2 vUv;

    // depthParams = (2 * near * far, far + near, far - near)
    float linearDepth(vec2 uv) {
      float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
      return depthParams.x / max(0.0001, depthParams.y - z * depthParams.z);
    }

    // Assumes c is already clamped >= 0.0
    float toneLuma(vec3 c) {
      return dot(c / (1.0 + c), vec3(0.299, 0.587, 0.114));
    }

    void main() {
      vec4 baseSample = texture2D(tColor, vUv);
      vec3 col = max(baseSample.rgb, vec3(0.0));
      float lC = toneLuma(col);

      // Preserve bright emissive lights so Christmas lights, visors & neon rails bloom cleanly!
      float peakChannel = max(col.r, max(col.g, col.b));
      float emissiveGuard = 1.0 - smoothstep(emissiveRange.x, emissiveRange.y, peakChannel);

      // 0. Single-pass Directional Edge Anti-Aliasing (FXAA-lite) + Contrast-Adaptive Sharpening (CAS)
      vec2 px = invResolution;
      vec3 cN = max(texture2D(tColor, vUv + vec2(0.0, px.y)).rgb, vec3(0.0));
      vec3 cS = max(texture2D(tColor, vUv - vec2(0.0, px.y)).rgb, vec3(0.0));
      vec3 cW = max(texture2D(tColor, vUv - vec2(px.x, 0.0)).rgb, vec3(0.0));
      vec3 cE = max(texture2D(tColor, vUv + vec2(px.x, 0.0)).rgb, vec3(0.0));

      float lN = toneLuma(cN);
      float lS = toneLuma(cS);
      float lW = toneLuma(cW);
      float lE = toneLuma(cE);

      float lMin = min(lC, min(min(lN, lS), min(lW, lE)));
      float lMax = max(lC, max(max(lN, lS), max(lW, lE)));
      float lRange = lMax - lMin;

      if (lRange > 0.05) {
        // Sub-pixel directional smoothing along high-contrast geometric & cel-band tangents
        float horizContrast = abs(lN + lS - 2.0 * lC);
        float vertContrast = abs(lW + lE - 2.0 * lC);
        vec3 tangentAvg = (horizContrast >= vertContrast) ? 0.5 * (cW + cE) : 0.5 * (cN + cS);
        float aaWeight = smoothstep(0.05, 0.22, lRange) * 0.40;
        col = mix(col, tangentAvg, aaWeight);
      }

      if (sharpness > 0.001 && lRange < 0.24) {
        // Halo-free micro-texture sharpening on wood grain, bark, cobblestones & fur
        vec3 neighborAvg = 0.25 * (cN + cS + cW + cE);
        float casMask = (1.0 - smoothstep(0.07, 0.24, lRange)) * emissiveGuard;
        col = max(col + (col - neighborAvg) * (sharpness * casMask), vec3(0.0));
      }

      float edge = 0.0;
      float hatch = 0.0;

      if ((inkStrength > 0.001 || hatchStrength > 0.001) && emissiveGuard > 0.001) {
        float dC = linearDepth(vUv);

        // Fade ink smoothly over distance so expanded outer districts stay sharp & fog stays clean
        float distFade = 1.0 - smoothstep(distFadeRange.x, distFadeRange.y, dC);

        // Early-out skips neighbor texture fetches on sky, far horizon & bright emissive pixels!
        if (distFade > 0.001 && inkStrength > 0.001) {
          vec2 texel = edgeTexel;

          // 1. Distance-aware Laplacian depth silhouette edge (cancels flat slopes like snow/ramps!)
          float dL = linearDepth(vUv - vec2(texel.x, 0.0));
          float dR = linearDepth(vUv + vec2(texel.x, 0.0));
          float dU = linearDepth(vUv + vec2(0.0, texel.y));
          float dD = linearDepth(vUv - vec2(0.0, texel.y));

          float lapDepth = abs(dL + dR - 2.0 * dC) + abs(dU + dD - 2.0 * dC);
          float depthEdge = smoothstep(0.055, 0.22, lapDepth / max(1.15, dC * 0.21)) * distFade;

          // 2. Internal graphic-novel crease lines (3x3 luminance Sobel)
          float lTL = toneLuma(max(texture2D(tColor, vUv + vec2(-texel.x,  texel.y)).rgb, vec3(0.0)));
          float lTR = toneLuma(max(texture2D(tColor, vUv + vec2( texel.x,  texel.y)).rgb, vec3(0.0)));
          float lBL = toneLuma(max(texture2D(tColor, vUv + vec2(-texel.x, -texel.y)).rgb, vec3(0.0)));
          float lBR = toneLuma(max(texture2D(tColor, vUv + vec2( texel.x, -texel.y)).rgb, vec3(0.0)));

          bool reuseCardinals = abs(edgeScale - 1.0) < 0.14;
          float lTC = reuseCardinals ? lN : toneLuma(max(texture2D(tColor, vUv + vec2(0.0, texel.y)).rgb, vec3(0.0)));
          float lBC = reuseCardinals ? lS : toneLuma(max(texture2D(tColor, vUv - vec2(0.0, texel.y)).rgb, vec3(0.0)));
          float lML = reuseCardinals ? lW : toneLuma(max(texture2D(tColor, vUv - vec2(texel.x, 0.0)).rgb, vec3(0.0)));
          float lMR = reuseCardinals ? lE : toneLuma(max(texture2D(tColor, vUv + vec2(texel.x, 0.0)).rgb, vec3(0.0)));

          float gx = -lTL - 2.0 * lML - lBL + lTR + 2.0 * lMR + lBR;
          float gy = -lTL - 2.0 * lTC - lTR + lBL + 2.0 * lBC + lBR;
          float lumaEdge = smoothstep(0.22, 0.54, length(vec2(gx, gy))) * 0.60 * distFade;

          edge = clamp(max(depthEdge, lumaEdge), 0.0, 1.0) * inkStrength * emissiveGuard;
        }

        // 3. Subtle Borderlands diagonal ink cross-hatching in foreground/midground shadows
        if (hatchStrength > 0.001 && dC < 82.0) {
          float luma = toneLuma(col);
          float hatchDist = 1.0 - smoothstep(28.0, 82.0, dC);
          float shadowMask = (1.0 - smoothstep(0.08, 0.28, luma)) * hatchDist * emissiveGuard;
          if (shadowMask > 0.001) {
            float diagA = smoothstep(0.72, 0.96, sin((gl_FragCoord.x + gl_FragCoord.y) * hatchFreq));
            float diagB = smoothstep(0.76, 0.96, sin((gl_FragCoord.x - gl_FragCoord.y) * hatchFreq))
                        * (1.0 - smoothstep(0.04, 0.14, luma));
            hatch = clamp(diagA * 0.65 + diagB * 0.65, 0.0, 1.0) * shadowMask * hatchStrength;
          }
        }
      }

      // 4. Punchy comic-book vibrance (clamped >= 0 to prevent negative linear HDR halos!)
      float avg = dot(col, vec3(0.3333));
      col = max(mix(vec3(avg), col, 1.0 + vibrance * emissiveGuard), vec3(0.0));

      // Composite shadow hatching & crisp ink silhouettes
      col = mix(col, inkColor, clamp(hatch + edge, 0.0, 0.93));

      // 5. Subtle cinematic graphic-novel corner vignette
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - dot(centered, centered) * vignetteAmt * 1.5;
      col *= clamp(vig, 0.68, 1.0);

      gl_FragColor = vec4(col, baseSample.a);
    }
  `
};

const DEFAULT_QUALITY_MODES = [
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
    this.enabled = true;
    this._disposed = false;

    this.qualityModes = DEFAULT_QUALITY_MODES.map((m) => ({ ...m }));

    const isCoarse = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const hasFine = Boolean(window.matchMedia && window.matchMedia('(pointer: fine)').matches);
    const useMobileCap = isCoarse && !hasFine;
    this.modeIndex = useMobileCap ? 2 : 0; // Desktop -> INK+BLOOM, Mobile -> INK ONLY

    this._maxDpr = useMobileCap ? DEFAULT_MAX_POSTFX_DPR_MOBILE : DEFAULT_MAX_POSTFX_DPR_DESKTOP;
    this._width = Math.max(1, window.innerWidth);
    this._height = Math.max(1, window.innerHeight);
    this._dpr = Math.min(renderer.getPixelRatio(), this._maxDpr);
    this._isChristmas = false;
    this._customParkTuning = null;
    this._lastNear = -1;
    this._lastFar = -1;
    this._bloomSizeDirty = false;

    // Activate WebGL2 float/half-float color buffer extension cleanly when supported
    const supportsHalfFloat =
      renderer.capabilities.isWebGL2 &&
      Boolean(
        renderer.extensions.get('EXT_color_buffer_float') ||
        renderer.extensions.get('EXT_color_buffer_half_float')
      );
    this.isHdr = supportsHalfFloat;

    const rtType = supportsHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const rtW = Math.max(1, Math.floor(this._width * this._dpr));
    const rtH = Math.max(1, Math.floor(this._height * this._dpr));
    this._rtW = rtW;
    this._rtH = rtH;

    // Dedicated single-render HDR color + depth buffer (zero double-render overhead!)
    this.sceneTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
      type: rtType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false
    });
    this.sceneTarget.depthTexture = new THREE.DepthTexture(rtW, rtH, THREE.UnsignedIntType);

    // Post-processing composer ping-pong targets (no depth buffers needed -> saves 2x VRAM!)
    const compTarget = new THREE.WebGLRenderTarget(rtW, rtH, {
      type: rtType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false
    });
    this.composer = new EffectComposer(renderer, compTarget);
    // Sync internal pixelRatio before sizing once so targets are never double-allocated on boot!
    if (typeof this.composer._pixelRatio === 'number') {
      this.composer._pixelRatio = this._dpr;
      this.composer.setSize(this._width, this._height);
    } else {
      this.composer.setPixelRatio(this._dpr);
      this.composer.setSize(this._width, this._height);
    }

    this.inkPass = new ShaderPass(BORDERLANDS_INK_SHADER);
    this.inkPass.uniforms.tColor.value = this.sceneTarget.texture;
    this.inkPass.uniforms.tDepth.value = this.sceneTarget.depthTexture;
    this._syncResolutionUniforms(rtW, rtH);
    this._syncCameraDepthUniforms();
    if (supportsHalfFloat) {
      this.inkPass.uniforms.emissiveRange.value.set(0.95, 1.45);
    } else {
      // Preserve bright lights even when render target clamps at 1.0 on LDR fallback GPUs
      this.inkPass.uniforms.emissiveRange.value.set(0.86, 0.99);
    }
    this.composer.addPass(this.inkPass);

    // Half-resolution selective HDR Bloom (75% faster GPU fill-rate + lazy resize when disabled!)
    this._lastBloomW = Math.max(1, Math.floor(rtW * 0.5));
    this._lastBloomH = Math.max(1, Math.floor(rtH * 0.5));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this._lastBloomW, this._lastBloomH),
      0.42,
      0.45,
      0.88
    );
    this._origBloomSetSize = this.bloomPass.setSize.bind(this.bloomPass);
    this.bloomPass.setSize = (w, h) => {
      const bw = Math.max(1, Math.floor(w * 0.5));
      const bh = Math.max(1, Math.floor(h * 0.5));
      if (!this.bloomPass.enabled) {
        if (bw !== this._lastBloomW || bh !== this._lastBloomH) {
          this._bloomSizeDirty = true;
        }
        return;
      }
      if (bw === this._lastBloomW && bh === this._lastBloomH && !this._bloomSizeDirty) return;
      this._lastBloomW = bw;
      this._lastBloomH = bh;
      this._bloomSizeDirty = false;
      this._origBloomSetSize(bw, bh);
    };
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // Reusable zero-GC telemetry object
    this._stats = {
      mode: 'ultra',
      rtWidth: rtW,
      rtHeight: rtH,
      dpr: this._dpr,
      isHdr: this.isHdr,
      bloomEnabled: true
    };

    this._syncTuningUniforms(rtH);
    this._applyQualityMode();
  }

  _syncResolutionUniforms(rtW, rtH) {
    if (!this.inkPass) return;
    const u = this.inkPass.uniforms;
    const invW = 1 / Math.max(1, rtW);
    const invH = 1 / Math.max(1, rtH);
    u.resolution.value.set(rtW, rtH);
    u.invResolution.value.set(invW, invH);
    const es = u.edgeScale.value;
    u.edgeTexel.value.set(es * invW, es * invH);
    u.hatchFreq.value = 0.85 / Math.max(1.0, this._dpr * 0.85);
  }

  _syncCameraDepthUniforms() {
    if (!this.inkPass || !this.camera) return;
    const near = this.camera.near;
    const far = this.camera.far;
    if (near === this._lastNear && far === this._lastFar) return;
    this._lastNear = near;
    this._lastFar = far;
    const u = this.inkPass.uniforms;
    u.cameraNear.value = near;
    u.cameraFar.value = far;
    u.depthParams.value.set(2.0 * near * far, far + near, far - near);
  }

  _syncTuningUniforms(rtH) {
    if (!this.inkPass || !this.bloomPass) return;
    const mode = this.qualityModes[this.modeIndex];
    const custom = this._customParkTuning;
    const baseInk = (custom && Number.isFinite(custom.baseInk))
      ? custom.baseInk
      : (this._isChristmas ? 0.84 : 0.9);
    const baseHatch = (custom && Number.isFinite(custom.baseHatch))
      ? custom.baseHatch
      : (this._isChristmas ? 0.26 : 0.22);
    const resScale = THREE.MathUtils.clamp((rtH || (this._height * this._dpr)) / 820, 0.85, 1.75);
    const edgeScale = resScale * mode.edgeBoost;

    const u = this.inkPass.uniforms;
    u.inkStrength.value = Math.min(1.0, baseInk * mode.inkMult);
    u.hatchStrength.value = Math.min(0.65, baseHatch * mode.hatchMult);
    u.vibrance.value = mode.vibrance;
    u.edgeScale.value = edgeScale;
    u.edgeTexel.value.set(edgeScale * u.invResolution.value.x, edgeScale * u.invResolution.value.y);
    u.vignetteAmt.value = (custom && Number.isFinite(custom.vignetteAmt)) ? custom.vignetteAmt : 0.22;

    if (custom && Number.isFinite(custom.distFadeNear) && Number.isFinite(custom.distFadeFar)) {
      u.distFadeRange.value.set(custom.distFadeNear, custom.distFadeFar);
    } else {
      u.distFadeRange.value.set(65.0, 175.0);
    }

    if (custom && custom.inkColor !== undefined) {
      u.inkColor.value.set(custom.inkColor);
    } else {
      u.inkColor.value.setHex(0x0c0e18);
    }

    this.bloomPass.strength = (custom && Number.isFinite(custom.bloomStrength))
      ? custom.bloomStrength
      : (this._isChristmas ? 0.62 : 0.36);
    this.bloomPass.threshold = (custom && Number.isFinite(custom.bloomThreshold))
      ? custom.bloomThreshold
      : (this._isChristmas ? 0.82 : 0.9);
  }

  _applyQualityMode() {
    if (this._disposed || !this.bloomPass) return;
    const mode = this.qualityModes[this.modeIndex];
    this.bloomPass.enabled = Boolean(mode.useBloom);
    if (this.bloomPass.enabled && this._bloomSizeDirty) {
      this.bloomPass.setSize(this._rtW, this._rtH);
    }
    this._syncTuningUniforms(this._rtH);
  }

  /* =========================================================================
   * PUBLIC QUALITY, FILTER & EXPANDABILITY API
   * ========================================================================= */
  setEnabled(flag) {
    this.enabled = Boolean(flag);
  }

  registerQualityMode(mode) {
    if (this._disposed || !mode || !mode.id) return false;
    const entry = {
      id: String(mode.id),
      label: String(mode.label || mode.id.toUpperCase()),
      useComposer: mode.useComposer !== false,
      useBloom: Boolean(mode.useBloom),
      inkMult: Number.isFinite(mode.inkMult) ? mode.inkMult : 1.0,
      hatchMult: Number.isFinite(mode.hatchMult) ? mode.hatchMult : 1.0,
      vibrance: Number.isFinite(mode.vibrance) ? mode.vibrance : 0.16,
      edgeBoost: Number.isFinite(mode.edgeBoost) ? mode.edgeBoost : 1.0
    };
    const idx = this.qualityModes.findIndex((m) => m.id === entry.id);
    if (idx !== -1) {
      this.qualityModes[idx] = entry;
      if (idx === this.modeIndex) this._applyQualityMode();
    } else {
      this.qualityModes.push(entry);
    }
    return true;
  }

  cycleQuality() {
    if (this._disposed) return this.getQualityMode();
    this.modeIndex = (this.modeIndex + 1) % this.qualityModes.length;
    this._applyQualityMode();
    return this.getQualityMode();
  }

  setQualityMode(idOrIndex) {
    if (this._disposed) return false;
    if (typeof idOrIndex === 'string') {
      const idx = this.qualityModes.findIndex((m) => m.id === idOrIndex);
      if (idx === -1) return false;
      this.modeIndex = idx;
    } else if (Number.isFinite(idOrIndex)) {
      const len = this.qualityModes.length;
      this.modeIndex = ((Math.floor(idOrIndex) % len) + len) % len;
    } else {
      return false;
    }
    this._applyQualityMode();
    return true;
  }

  getQualityMode() {
    return this.qualityModes[this.modeIndex];
  }

  /**
   * Runtime uniform override API for Photo Mode filters or future park themes.
   */
  setInkConfig(opts = {}) {
    if (this._disposed || !this.inkPass) return;
    const u = this.inkPass.uniforms;
    if (Number.isFinite(opts.inkStrength)) u.inkStrength.value = opts.inkStrength;
    if (Number.isFinite(opts.hatchStrength)) u.hatchStrength.value = opts.hatchStrength;
    if (Number.isFinite(opts.vibrance)) u.vibrance.value = opts.vibrance;
    if (Number.isFinite(opts.vignetteAmt)) u.vignetteAmt.value = opts.vignetteAmt;
    if (Number.isFinite(opts.edgeScale)) {
      u.edgeScale.value = opts.edgeScale;
      u.edgeTexel.value.set(opts.edgeScale * u.invResolution.value.x, opts.edgeScale * u.invResolution.value.y);
    }
    if (Number.isFinite(opts.sharpness)) u.sharpness.value = opts.sharpness;
    if (opts.inkColor !== undefined) u.inkColor.value.set(opts.inkColor);
  }

  setDistFadeRange(near = 65.0, far = 175.0) {
    if (this._disposed || !this.inkPass) return;
    const n = Number(near);
    const f = Number(far);
    if (Number.isFinite(n) && Number.isFinite(f) && f > n) {
      this.inkPass.uniforms.distFadeRange.value.set(n, f);
    }
  }

  setEmissiveRange(low = 0.95, high = 1.45) {
    if (this._disposed || !this.inkPass) return;
    const lo = Number(low);
    const hi = Number(high);
    if (Number.isFinite(lo) && Number.isFinite(hi) && hi > lo) {
      this.inkPass.uniforms.emissiveRange.value.set(lo, hi);
    }
  }

  resetInkConfig() {
    if (this._disposed || !this.inkPass) return;
    this._syncTuningUniforms(this._rtH);
  }

  setBloomConfig(opts = {}) {
    if (this._disposed || !this.bloomPass) return;
    if (Number.isFinite(opts.strength)) this.bloomPass.strength = opts.strength;
    if (Number.isFinite(opts.radius)) this.bloomPass.radius = opts.radius;
    if (Number.isFinite(opts.threshold)) this.bloomPass.threshold = opts.threshold;
  }

  setDprCap(maxDpr = DEFAULT_MAX_POSTFX_DPR_DESKTOP) {
    if (this._disposed) return;
    const clamped = THREE.MathUtils.clamp(Number(maxDpr) || DEFAULT_MAX_POSTFX_DPR_DESKTOP, 0.5, 2.0);
    if (Math.abs(clamped - this._maxDpr) < 0.01) return;
    this._maxDpr = clamped;
    this.resize(this._width, this._height);
  }

  /**
   * Tune Bloom & Ink mood for Daytime Backyard, Evening Christmas Town, or a custom park config.
   */
  setParkTuning(isChristmasOrConfig) {
    if (this._disposed) return;
    if (isChristmasOrConfig && typeof isChristmasOrConfig === 'object') {
      this._isChristmas = Boolean(isChristmasOrConfig.isChristmas);
      this._customParkTuning = { ...isChristmasOrConfig };
    } else {
      this._isChristmas = Boolean(isChristmasOrConfig);
      this._customParkTuning = null;
    }
    this._syncTuningUniforms(this._rtH);
  }

  getStats() {
    const mode = this.getQualityMode();
    const s = this._stats;
    s.mode = mode.id;
    s.rtWidth = this._rtW;
    s.rtHeight = this._rtH;
    s.dpr = this._dpr;
    s.isHdr = this.isHdr;
    s.bloomEnabled = Boolean(this.bloomPass && this.bloomPass.enabled);
    return s;
  }

  /**
   * Force full GPU render target & FBO reallocation (including UnrealBloomPass mip targets)
   * after a WebGL context loss/restore event—even when viewport dimensions did not change.
   */
  reallocate(width = this._width, height = this._height) {
    if (this._disposed) return;
    if (this.sceneTarget) {
      this.sceneTarget.dispose();
    }
    if (this.composer) {
      if (this.composer.renderTarget1) this.composer.renderTarget1.dispose();
      if (this.composer.renderTarget2) this.composer.renderTarget2.dispose();
    }
    this._rtW = 0;
    this._rtH = 0;
    this._lastBloomW = 0;
    this._lastBloomH = 0;
    this._bloomSizeDirty = true;
    this.resize(width, height);
  }

  resize(width, height) {
    if (this._disposed) return;
    const safeW = Math.max(1, Math.floor(Number(width) || window.innerWidth || 1));
    const safeH = Math.max(1, Math.floor(Number(height) || window.innerHeight || 1));
    const nextDpr = Math.min(this.renderer.getPixelRatio(), this._maxDpr);

    const rtW = Math.max(1, Math.floor(safeW * nextDpr));
    const rtH = Math.max(1, Math.floor(safeH * nextDpr));

    if (this._rtW === 0) {
      this._lastBloomW = 0;
      this._lastBloomH = 0;
    }

    if (
      safeW === this._width &&
      safeH === this._height &&
      rtW === this._rtW &&
      rtH === this._rtH &&
      Math.abs(nextDpr - this._dpr) < 0.001
    ) {
      return;
    }

    const dprChanged = Math.abs(nextDpr - this._dpr) >= 0.001;
    this._width = safeW;
    this._height = safeH;
    this._dpr = nextDpr;
    this._rtW = rtW;
    this._rtH = rtH;

    this.sceneTarget.setSize(rtW, rtH);

    // Update composer pixelRatio + size in a single allocation pass (no double bloom resize!)
    if (typeof this.composer._pixelRatio === 'number') {
      this.composer._pixelRatio = this._dpr;
      this.composer.setSize(safeW, safeH);
    } else {
      if (dprChanged) this.composer.setPixelRatio(this._dpr);
      this.composer.setSize(safeW, safeH);
    }

    this.inkPass.uniforms.tColor.value = this.sceneTarget.texture;
    this.inkPass.uniforms.tDepth.value = this.sceneTarget.depthTexture;
    this._syncResolutionUniforms(rtW, rtH);
    this._syncTuningUniforms(rtH);
  }

  render() {
    if (this._disposed) return;
    const mode = this.qualityModes[this.modeIndex];
    if (!this.enabled || !mode.useComposer) {
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this._syncCameraDepthUniforms();

    // 1. Single scene render into HDR color + depth buffer
    this.renderer.setRenderTarget(this.sceneTarget);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);

    // 2. Run Borderlands Ink + Cross-Hatch + Selective Bloom + ACES Output
    this.composer.render();
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;

    if (this.renderer) {
      this.renderer.setRenderTarget(null);
    }
    if (this.sceneTarget) {
      if (this.sceneTarget.depthTexture) this.sceneTarget.depthTexture.dispose();
      this.sceneTarget.dispose();
      this.sceneTarget = null;
    }
    if (this.inkPass && typeof this.inkPass.dispose === 'function') this.inkPass.dispose();
    if (this.bloomPass && typeof this.bloomPass.dispose === 'function') this.bloomPass.dispose();
    if (this.outputPass && typeof this.outputPass.dispose === 'function') this.outputPass.dispose();
    if (this.composer && typeof this.composer.dispose === 'function') this.composer.dispose();

    this._origBloomSetSize = null;
    this.inkPass = null;
    this.bloomPass = null;
    this.outputPass = null;
    this.composer = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
  }
}
