import * as THREE from 'three';
import { GameBus } from './GameBus.js';
import { ExpansionManager } from './ExpansionManager.js';
import { SoundEngine } from './SoundEngine.js';
import { HUD } from './HUD.js';
import { CompassHUD } from './CompassHUD.js';
import { WardrobeSystem } from './WardrobeSystem.js';
import { CharacterSelect } from './CharacterSelect.js';
import { MobileControls } from './MobileControls.js';
import { CanopyWorld } from './CanopyWorld.js';
import { SplineNetwork } from './SplineNetwork.js';
import { ChaosProps } from './ChaosProps.js';
import { DramaDirector } from './DramaDirector.js';
import { BackyardEvents } from './BackyardEvents.js';
import { ChristmasWorld } from './ChristmasWorld.js';
import { ChristmasSplines } from './ChristmasSplines.js';
import { ChristmasTownEvents } from './ChristmasTownEvents.js';
import { BoardwalkWorld } from './BoardwalkWorld.js';
import { BoardwalkSplines } from './BoardWalkSplines.js';
import { BoardwalkEvents } from './BoardWalkEvents.js';
import { TrickEngine } from './TrickEngine.js';
import { SquirrelController } from './SquirrelController.js';
import { JuiceFX } from './JuiceFX.js';
import { StyleKit } from './StyleKit.js';
import { BorderlandsComposer } from './BorderlandsComposer.js';

const HIGHSCORE_FREE_KEY = 'tailspin_highscore_v1';
const HIGHSCORE_ATTACK_KEY = 'tailspin_highscore_attack_v1';

const ENGINE_CONFIG = {
  scoreAttackDuration: 120.0,
  lookSensitivity: 0.0023,
  shadowMapSizeDesktop: 3072,
  shadowMapSizeMobile: 1024,
  shadowExtent: 48,
  progressSyncInterval: 0.4,
  zoomMin: -1.8,
  zoomMax: 3.2,
  autoFollowDelay: 1.15,
  photoPanSpeed: 11.0,
  photoMaxPanDist: 16.0
};

const COUNTDOWN_MARKS = new Set([10, 5, 3, 2, 1]);
const TOON_PRESET_CYCLE = ['borderlands', 'anime', 'noir', 'soft'];
const PHOTO_HIDE_IDS = ['hud', 'reticle', 'timer-pill', 'drama-toast', 'drama-banner', 'mobile-controls'];

const DEFAULT_LIGHTING_MOODS = [
  {
    id: 'morning',
    name: '☀️ MORNING',
    sky: 0x76ceff,
    fog: 0xa4e0ff,
    fogDensity: 0.0021,
    hemiSky: 0xbbeeff,
    hemiGround: 0x5ca844,
    hemiInt: 0.88,
    sunColor: 0xfff5dc,
    sunInt: 1.85,
    rimColor: 0x9be7ff,
    rimInt: 0.85,
    sunOffset: new THREE.Vector3(36, 56, 28),
    sunDiscColor: 0xfff3b0,
    sunDiscPos: new THREE.Vector3(165, 168, 125),
    exposure: 1.08,
    storm: false,
    snowIntensity: 0
  },
  {
    id: 'sakura_dawn',
    name: '🌸 SAKURA DAWN',
    sky: 0xffb3c6,
    fog: 0xffd6e0,
    fogDensity: 0.0024,
    hemiSky: 0xffd6e8,
    hemiGround: 0x6ea862,
    hemiInt: 0.94,
    sunColor: 0xffe4b8,
    sunInt: 1.95,
    rimColor: 0xff8fab,
    rimInt: 1.0,
    sunOffset: new THREE.Vector3(-52, 34, 42),
    sunDiscColor: 0xffe5ec,
    sunDiscPos: new THREE.Vector3(-185, 102, 145),
    exposure: 1.1,
    storm: false,
    snowIntensity: 0
  },
  {
    id: 'sunset',
    name: '🌅 SUNSET',
    sky: 0xff8c5a,
    fog: 0xffb17a,
    fogDensity: 0.0027,
    hemiSky: 0xffb38a,
    hemiGround: 0x6b4a6e,
    hemiInt: 0.92,
    sunColor: 0xffae52,
    sunInt: 2.25,
    rimColor: 0xff6b9d,
    rimInt: 1.05,
    sunOffset: new THREE.Vector3(62, 24, -36),
    sunDiscColor: 0xffcc66,
    sunDiscPos: new THREE.Vector3(210, 68, -135),
    exposure: 1.12,
    storm: false,
    snowIntensity: 0
  },
  {
    id: 'twilight',
    name: '🌙 TWILIGHT',
    sky: 0x1b2348,
    fog: 0x352c5c,
    fogDensity: 0.0029,
    hemiSky: 0x7b8cde,
    hemiGround: 0x26333d,
    hemiInt: 0.78,
    sunColor: 0xd8e6ff,
    sunInt: 1.35,
    rimColor: 0x7ee8fa,
    rimInt: 1.1,
    sunOffset: new THREE.Vector3(-42, 46, -24),
    sunDiscColor: 0xf4f7ff,
    sunDiscPos: new THREE.Vector3(-175, 148, -112),
    exposure: 1.14,
    storm: false,
    snowIntensity: 0
  },
  {
    id: 'storm',
    name: '⛈️ STORM',
    sky: 0x304254,
    fog: 0x3e5266,
    fogDensity: 0.004,
    hemiSky: 0x89a9c7,
    hemiGround: 0x2a4538,
    hemiInt: 0.72,
    sunColor: 0xcce2ff,
    sunInt: 1.05,
    rimColor: 0x7ee8fa,
    rimInt: 0.9,
    sunOffset: new THREE.Vector3(-28, 48, 30),
    sunDiscColor: 0x9ab4cc,
    sunDiscPos: new THREE.Vector3(-125, 145, 135),
    exposure: 0.96,
    storm: true,
    snowIntensity: 0
  }
];

const CHRISTMAS_LIGHTING_MOODS = [
  {
    id: 'xmas_eve',
    name: '🎄 XMAS EVE',
    sky: 0x0d1736,
    fog: 0x16254a,
    fogDensity: 0.0023,
    hemiSky: 0x6f8fe8,
    hemiGround: 0x2d3b59,
    hemiInt: 0.92,
    sunColor: 0xdceeff,
    sunInt: 1.45,
    rimColor: 0xffd166,
    rimInt: 1.15,
    sunOffset: new THREE.Vector3(-38, 52, -32),
    sunDiscColor: 0xf6f9ff,
    sunDiscPos: new THREE.Vector3(-175, 156, -135),
    exposure: 1.18,
    storm: false,
    snowIntensity: 1.0
  },
  {
    id: 'candlelight',
    name: '🕯️ CANDLELIGHT',
    sky: 0x241634,
    fog: 0x3b2242,
    fogDensity: 0.0025,
    hemiSky: 0xffbe76,
    hemiGround: 0x472836,
    hemiInt: 0.96,
    sunColor: 0xffd28a,
    sunInt: 1.55,
    rimColor: 0xff9f43,
    rimInt: 1.25,
    sunOffset: new THREE.Vector3(46, 32, 34),
    sunDiscColor: 0xffe08a,
    sunDiscPos: new THREE.Vector3(175, 98, 128),
    exposure: 1.16,
    storm: false,
    snowIntensity: 0.85
  },
  {
    id: 'aurora',
    name: '🌌 AURORA',
    sky: 0x0c2838,
    fog: 0x194252,
    fogDensity: 0.0026,
    hemiSky: 0x52f2c8,
    hemiGround: 0x3b2c5c,
    hemiInt: 0.95,
    sunColor: 0xa8ffe6,
    sunInt: 1.4,
    rimColor: 0x48e5c2,
    rimInt: 1.2,
    sunOffset: new THREE.Vector3(44, 48, -36),
    sunDiscColor: 0xc8ffef,
    sunDiscPos: new THREE.Vector3(170, 148, -135),
    exposure: 1.18,
    storm: false,
    snowIntensity: 0.75
  },
  {
    id: 'blizzard',
    name: '❄️ BLIZZARD',
    sky: 0x223348,
    fog: 0x3a5270,
    fogDensity: 0.0044,
    hemiSky: 0xa6c8e8,
    hemiGround: 0x526b85,
    hemiInt: 0.88,
    sunColor: 0xdceeff,
    sunInt: 1.12,
    rimColor: 0x7ee8fa,
    rimInt: 1.0,
    sunOffset: new THREE.Vector3(-28, 48, 30),
    sunDiscColor: 0xb5cee6,
    sunDiscPos: new THREE.Vector3(-125, 145, 135),
    exposure: 1.04,
    storm: false,
    snowIntensity: 2.35
  },
  {
    id: 'snow_day',
    name: '⛄ SNOW DAY',
    sky: 0x86ccff,
    fog: 0xc2e6ff,
    fogDensity: 0.0019,
    hemiSky: 0xdff5ff,
    hemiGround: 0x99b8d4,
    hemiInt: 1.05,
    sunColor: 0xfff8e6,
    sunInt: 1.9,
    rimColor: 0x7ee8fa,
    rimInt: 0.85,
    sunOffset: new THREE.Vector3(38, 54, 28),
    sunDiscColor: 0xfff6bd,
    sunDiscPos: new THREE.Vector3(165, 168, 125),
    exposure: 1.1,
    storm: false,
    snowIntensity: 1.15
  }
];

const BOARDWALK_LIGHTING_MOODS = [
  {
    id: 'vb_sunset',
    name: '🌅 VB SUNSET',
    sky: 0xff9460,
    fog: 0xffbe88,
    fogDensity: 0.0021,
    hemiSky: 0xffc899,
    hemiGround: 0x5a4c6e,
    hemiInt: 0.94,
    sunColor: 0xffbd59,
    sunInt: 2.2,
    rimColor: 0x38e8ff,
    rimInt: 1.08,
    sunOffset: new THREE.Vector3(-56, 26, -34),
    sunDiscColor: 0xffd166,
    sunDiscPos: new THREE.Vector3(-215, 72, -125),
    exposure: 1.12,
    storm: false,
    snowIntensity: 0,
    waveIntensity: 1.0
  },
  {
    id: 'ocean_noon',
    name: '☀️ OCEAN NOON',
    sky: 0x5cc8ff,
    fog: 0x9ce2ff,
    fogDensity: 0.0018,
    hemiSky: 0xc8f1ff,
    hemiGround: 0xc8a46e,
    hemiInt: 0.98,
    sunColor: 0xfff7e0,
    sunInt: 2.0,
    rimColor: 0x7ee8fa,
    rimInt: 0.9,
    sunOffset: new THREE.Vector3(38, 62, 24),
    sunDiscColor: 0xfff5bd,
    sunDiscPos: new THREE.Vector3(170, 185, 112),
    exposure: 1.08,
    storm: false,
    snowIntensity: 0,
    waveIntensity: 1.15
  },
  {
    id: 'beach_dawn',
    name: '🌴 BEACH DAWN',
    sky: 0xffb4a2,
    fog: 0xffd6c9,
    fogDensity: 0.0022,
    hemiSky: 0xffe0d6,
    hemiGround: 0x7b6d8d,
    hemiInt: 0.92,
    sunColor: 0xffe0a3,
    sunInt: 1.88,
    rimColor: 0xff758f,
    rimInt: 1.02,
    sunOffset: new THREE.Vector3(64, 22, 18),
    sunDiscColor: 0xffe8a3,
    sunDiscPos: new THREE.Vector3(230, 64, 58),
    exposure: 1.1,
    storm: false,
    snowIntensity: 0,
    waveIntensity: 0.75
  },
  {
    id: 'pier_night',
    name: '🌆 PIER NIGHT',
    sky: 0x132042,
    fog: 0x22305c,
    fogDensity: 0.0026,
    hemiSky: 0x5c7be0,
    hemiGround: 0x263547,
    hemiInt: 0.84,
    sunColor: 0xcce2ff,
    sunInt: 1.25,
    rimColor: 0xff4d8d,
    rimInt: 1.2,
    sunOffset: new THREE.Vector3(44, 48, -28),
    sunDiscColor: 0xf4f8ff,
    sunDiscPos: new THREE.Vector3(185, 152, -115),
    exposure: 1.16,
    storm: false,
    snowIntensity: 0,
    waveIntensity: 0.95
  },
  {
    id: 'noreaster',
    name: "⛈️ NOR'EASTER",
    sky: 0x25384c,
    fog: 0x344c63,
    fogDensity: 0.004,
    hemiSky: 0x7fa4c4,
    hemiGround: 0x263b47,
    hemiInt: 0.74,
    sunColor: 0xc4e0ff,
    sunInt: 1.05,
    rimColor: 0x38e8ff,
    rimInt: 1.0,
    sunOffset: new THREE.Vector3(34, 46, -24),
    sunDiscColor: 0x8faac2,
    sunDiscPos: new THREE.Vector3(145, 145, -110),
    exposure: 0.98,
    storm: true,
    snowIntensity: 0,
    waveIntensity: 2.0
  }
];

function cloneMoodList(source) {
  return source.map((m) => ({
    ...m,
    sunOffset: m.sunOffset ? m.sunOffset.clone() : new THREE.Vector3(36, 56, 28),
    sunDiscPos: m.sunDiscPos ? m.sunDiscPos.clone() : new THREE.Vector3(165, 168, 125)
  }));
}

export class GameEngine {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.clock = new THREE.Clock();

    const isCoarsePointer = Boolean(
      window.matchMedia &&
      window.matchMedia('(pointer: coarse)').matches &&
      !window.matchMedia('(pointer: fine)').matches
    );
    this._maxDpr = isCoarsePointer ? 1.5 : 2;
    this._shadowMapSize = isCoarsePointer
      ? ENGINE_CONFIG.shadowMapSizeMobile
      : ENGINE_CONFIG.shadowMapSizeDesktop;

    const initW = Math.max(1, window.innerWidth);
    const initH = Math.max(1, window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(initW, initH);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this._maxDpr));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    if (this.container) this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    // Extended 760m far plane for sweeping hand-crafted coastal, alpine & neighborhood vistas!
    this.camera = new THREE.PerspectiveCamera(66, initW / initH, 0.08, 760);
    this.camYaw = 0.4;
    this.camPitch = 0.25;
    this.camZoomOffset = 0;
    this.camCurrentPos = new THREE.Vector3(10, 8, 32);
    this.camLookTarget = new THREE.Vector3(0, 1.4, 22);
    this.camRoll = 0;
    this.camFov = 66;
    this.lookSensitivity = ENGINE_CONFIG.lookSensitivity;
    this.timeScale = 1.0;

    // Frontend & Gameplay Screen State Machine:
    // 'SPLASH' | 'MAIN_MENU' | 'PLAYING' | 'PAUSED' | 'RUN_COMPLETE'
    this.uiScreen = 'SPLASH';
    this.mainMenuPanel = 'play';
    this._sessionPreserved = false;
    this._savedSquirrelYaw = null;
    this._turntableYaw = Math.PI - 0.35;
    this._turntableDragging = false;
    this._turntableTouchId = null;
    this._turntableLastX = 0;
    this._dropInTimer = 0;

    // Cosmetic source-of-truth tracking (prevents Wardrobe mutators from stripping character signature hats)
    this._lastWardrobeHat = 'default';
    this._activeCharacterHat = 'default';

    this.isFirstPerson = false;
    this.pointerLocked = false;
    this.gameActive = false;
    this.mouseDragging = false;
    this._lastMouseX = null;
    this._lastMouseY = null;
    this._mouseOverUi = false;
    this.photoMode = false;
    this._photoSavedFirstPerson = false;
    this._photoSavedMinimal = false;
    this._photoPanOffset = new THREE.Vector3();
    this._photoDutchRoll = 0;
    this._photoKeys = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      up: false,
      down: false,
      tiltL: false,
      tiltR: false
    };
    this._hasStartedOnce = false;
    this._manualLookIdleTime = 0;

    // Extensible Park Registry ('backyard', 'christmas', 'boardwalk', plus any future plugins)
    this._parks = new Map();
    this._registerBuiltInParks();
    this.currentPark = 'backyard';
    this.christmasEvents = null;
    this.boardwalkEvents = null;

    // Extensible lighting mood presets & storm flash state
    this.lightingMoods = cloneMoodList(DEFAULT_LIGHTING_MOODS);
    this.moodIndex = 0;
    this.lightningTimer = 4.0;
    this._lightningFlash = 0;

    // Separate Free-Roam & 2-Minute Score Attack high scores
    this.scoreAttackMode = false;
    this.scoreAttackTime = ENGINE_CONFIG.scoreAttackDuration;
    this._lastCountdownSec = -1;
    this.runFinished = false;
    this.freeRoamHighScore = this._loadHighScore(HIGHSCORE_FREE_KEY);
    this.attackHighScore = this._loadHighScore(HIGHSCORE_ATTACK_KEY);
    this._runPrevAttackHigh = this.attackHighScore;
    this.progressSyncTimer = 0;

    // Rolling FPS diagnostics & reusable stats/bounds snapshots
    this._fpsSmooth = 60;
    this._perfStats = { fps: 60, calls: 0, triangles: 0, geometries: 0, textures: 0 };
    this._boundsScratch = { minX: -120, maxX: 120, minZ: -120, maxZ: 120 };

    // Pre-allocated scratch math objects (zero allocations in 60 FPS loop)
    this._camAnchor = new THREE.Vector3();
    this._camDesired = new THREE.Vector3();
    this._camFwd = new THREE.Vector3();
    this._camRight = new THREE.Vector3();
    this._camEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this._skyColor = new THREE.Color(0x76ceff);
    this._flashSkyColor = new THREE.Color(0xcce6ff);
    this._fogColor = new THREE.Color(0xa4e0ff);
    this._sceneFog = new THREE.FogExp2(0xa4e0ff, 0.0021);
    this.scene.background = this._skyColor;
    this.scene.fog = this._sceneFog;

    this._cleanupFns = [];
    this._disposed = false;
    this._rafId = 0;
    this._boundAnimate = this._animate.bind(this);

    this._ui = this._cacheUiRefs();
    this._setupLighting();

    // Event Bus & Core Systems
    this.bus = new GameBus();
    this.sound = new SoundEngine();
    if (typeof this.sound.setOnMusicStateChange === 'function') {
      this.sound.setOnMusicStateChange(() => {
        if (!this._disposed) this._syncMenuUI();
      });
    }
    this.hud = new HUD();
    this.compass = new CompassHUD();
    this.juice = new JuiceFX(this.scene, this.camera);
    this.world = new CanopyWorld(this.scene);
    this.splines = new SplineNetwork(this.scene, this.world);

    // Shared Context for Core & Modular Expansions
    this.ctx = {
      bus: this.bus,
      engine: this,
      expansions: null,
      scene: this.scene,
      camera: this.camera,
      world: this.world,
      splines: this.splines,
      squirrel: null,
      tricks: null,
      sound: this.sound,
      hud: this.hud,
      juice: this.juice
    };

    this.tricks = new TrickEngine(this.ctx);
    this.ctx.tricks = this.tricks;

    this.squirrel = new SquirrelController(this.ctx);
    this.ctx.squirrel = this.squirrel;

    // Modular Expansion Registry (batch-registered with a single bucket rebuild & HUD sync)
    this.expansions = new ExpansionManager(this.ctx);
    const [chaosProps, drama, backyardEvents] = this.expansions.registerMany([
      ['chaosProps', new ChaosProps()],
      ['drama', new DramaDirector()],
      ['backyardEvents', new BackyardEvents()]
    ]);
    this.chaosProps = chaosProps;
    this.drama = drama;
    this.backyardEvents = backyardEvents;

    // Borderlands 4 Cel-Shading, Hand-Inked Textures & Post-Processing Pipeline
    const maxAniso = this.renderer?.capabilities?.getMaxAnisotropy
      ? this.renderer.capabilities.getMaxAnisotropy()
      : 12;
    this.styleKit = new StyleKit(maxAniso);
    this.composer = new BorderlandsComposer(this.renderer, this.scene, this.camera);
    this._applyBorderlandsPass(this._parks.get('backyard'));

    this.wardrobe = new WardrobeSystem(
      (equipped, mutators) => {
        const hatChanged = equipped !== this._lastWardrobeHat;
        this._lastWardrobeHat = equipped;

        // Preserve an unlocked character's signature hat when only toggling mutators
        const resolvedHat = hatChanged
          ? equipped
          : (equipped !== 'default' ? equipped : this._activeCharacterHat);
        if (hatChanged) {
          this._activeCharacterHat = equipped;
        }

        this.bus.emit('wardrobe:changed', { equipped: resolvedHat, mutators });
        this._syncCharacterUnlocks();
      },
      () => {
        if (this.uiScreen === 'PLAYING') {
          if (!this.runFinished) this._enterPlaySession();
        } else {
          this._syncMenuUI();
          this._syncScreensUI();
        }
      }
    );

    this._lastWardrobeHat = this.wardrobe.getEquipped();

    // THPS-Style Playable Squirrel Select Roster
    this.characters = new CharacterSelect({
      onSelect: (char, { applyHat = true } = {}) => {
        this._applyCharacterLoadout(char, { isPreview: false, applySignatureHat: applyHat });
        this.squirrel._triggerSquash(4.6);
        this.sound.unlock();
        this.sound.playGrindSnap();
        this._syncMenuUI();
      },
      onPreview: (char) => {
        this._applyCharacterLoadout(char, { isPreview: true, applySignatureHat: true });
        this.squirrel._triggerSquash(3.0);
        this.sound.unlock();
        this.sound.playJump(0.9);
      },
      onDropIn: () => {
        if (this._sessionPreserved && this._hasStartedOnce && !this.runFinished) {
          this._restorePreservedSquirrelPose();
          this._enterPlaySession();
        } else {
          this._dropIn(this.scoreAttackMode);
        }
      },
      onOpenWardrobe: () => {
        this._toggleWardrobe();
      }
    });

    // Multi-Touch Mobile Controls
    this.mobile = new MobileControls(this);
    if (this.mobile.layer && this._ui.photoHideEls.indexOf(this.mobile.layer) === -1) {
      this._ui.photoHideEls.push(this.mobile.layer);
    }
    if (this.mobile.enabled && this.hud && this.hud.checklistPanel && !this.hud.checklistPanel.classList.contains('collapsed')) {
      this.hud.toggleChecklist();
    }

    // Apply initial saved wardrobe, mutators, and selected squirrel character
    this._syncCharacterUnlocks();
    const initChar = this.characters.getSelected();
    const restoredHat = initChar && typeof this.wardrobe.setSignatureHat === 'function'
      ? this.wardrobe.setSignatureHat(initChar.signatureHat || 'default', { restoreSaved: true })
      : this.wardrobe.getEquipped();
    this._lastWardrobeHat = restoredHat;
    this._activeCharacterHat = restoredHat;

    this.bus.emit('wardrobe:changed', {
      equipped: this._activeCharacterHat,
      mutators: this.wardrobe.getMutators()
    });
    if (initChar) {
      this._applyCharacterLoadout(initChar, {
        isPreview: false,
        applySignatureHat: false
      });
    }

    this._unsubScore = this.bus.on('score:changed', ({ totalScore }) => {
      const rounded = Math.round(totalScore);
      if (this.scoreAttackMode) {
        if (rounded > this.attackHighScore) {
          this.attackHighScore = rounded;
          this._saveHighScore(HIGHSCORE_ATTACK_KEY, this.attackHighScore);
          this.hud.setHighScore(this.attackHighScore);
        }
      } else if (rounded > this.freeRoamHighScore) {
        this.freeRoamHighScore = rounded;
        this._saveHighScore(HIGHSCORE_FREE_KEY, this.freeRoamHighScore);
        this.hud.setHighScore(this.freeRoamHighScore);
      }
    });

    this.hud.setAcornCount(0, this.world.acorns.length);
    this.hud.setHighScore(this.getActiveHighScore());
    if (typeof this.hud.setParkTheme === 'function') {
      this.hud.setParkTheme(false);
    }
    this._applyLightingMood(0);
    this._syncScreensUI();
    this._syncMenuUI();

    // Pose the squirrel cleanly on frame 0 for the scenic title diorama
    this.squirrel.resetPosition();
    this.squirrel.syncVisuals(0);

    this._bindEvents();
    this._rafId = requestAnimationFrame(this._boundAnimate);
  }

  /* =========================================================================
   * TERRAIN & ASYMMETRIC BOUNDS HELPERS
   * ========================================================================= */
  _getTerrainY(x, z) {
    if (this.world && typeof this.world.getTerrainHeight === 'function') {
      return this.world.getTerrainHeight(x, z);
    }
    return 0;
  }

  _getWorldBounds(margin = 1.4) {
    const b = this.world && this.world.bounds;
    if (b) {
      this._boundsScratch.minX = b.minX + margin;
      this._boundsScratch.maxX = b.maxX - margin;
      this._boundsScratch.minZ = b.minZ + margin;
      this._boundsScratch.maxZ = b.maxZ - margin;
    } else {
      const H = (this.world ? this.world.worldHalf : 128) - margin;
      this._boundsScratch.minX = -H;
      this._boundsScratch.maxX = H;
      this._boundsScratch.minZ = -H;
      this._boundsScratch.maxZ = H;
    }
    return this._boundsScratch;
  }

  _positionCameraBehindSquirrel(dist = 7.2, height = 3.6, pitch = 0.24, snapPosition = true) {
    const sq = this.squirrel;
    if (!sq) return;
    this.camYaw = sq.facingYaw + Math.PI;
    this.camPitch = pitch;
    this.camRoll = 0;

    if (snapPosition) {
      const p = sq.position;
      this.camCurrentPos.set(
        p.x + Math.sin(this.camYaw) * dist,
        p.y + height,
        p.z + Math.cos(this.camYaw) * dist
      );
      this.camLookTarget.set(p.x, p.y + 1.2, p.z);
    }
  }

  _applyCharacterLoadout(char, { isPreview = false, applySignatureHat = true } = {}) {
    if (!char || !this.characters || !this.squirrel) return;

    this.characters.applyCharacterToRig(char, {
      squirrel: this.squirrel,
      juice: this.juice,
      applyHat: false
    });

    if (isPreview) {
      this.squirrel.applyCosmetic(char.signatureHat || 'default');
      return;
    }

    let resolvedHat = this._activeCharacterHat || this.wardrobe.getEquipped();
    if (applySignatureHat) {
      const sigHat = char.signatureHat || 'default';
      if (this.wardrobe && typeof this.wardrobe.setSignatureHat === 'function') {
        resolvedHat = this.wardrobe.setSignatureHat(sigHat, { equip: true });
      } else {
        resolvedHat = sigHat;
      }
      this._activeCharacterHat = resolvedHat;
      this._lastWardrobeHat = resolvedHat;
    } else if (this.wardrobe && typeof this.wardrobe.setSignatureHat === 'function') {
      resolvedHat = this.wardrobe.setSignatureHat(char.signatureHat || 'default', { equip: false });
      this._activeCharacterHat = resolvedHat;
      this._lastWardrobeHat = resolvedHat;
    }
    this.squirrel.applyCosmetic(resolvedHat);
  }

  _restorePreservedSquirrelPose() {
    if (this._savedSquirrelYaw !== null && this.squirrel) {
      this.squirrel.facingYaw = this._savedSquirrelYaw;
      this.squirrel.visualYaw = this._savedSquirrelYaw;
      this._savedSquirrelYaw = null;
    }
  }

  _cacheUiRefs() {
    const byId = (id) => document.getElementById(id);
    const photoHideEls = [];
    for (let i = 0; i < PHOTO_HIDE_IDS.length; i++) {
      const el = byId(PHOTO_HIDE_IDS[i]);
      if (el) photoHideEls.push(el);
    }
    const musicNextBtn = byId('music-next-btn');
    return {
      splashScreen: byId('splash-screen'),
      splashBtn: byId('splash-continue-btn'),
      mainMenu: byId('main-menu'),
      pauseOverlay: byId('pause-overlay'),
      pauseBadge: byId('pause-badge'),
      pauseMeta: byId('pause-meta'),
      mmNavBtns: Array.from(document.querySelectorAll('.mm-nav-btn[data-mm-panel]')),
      mmPanels: Array.from(document.querySelectorAll('.mm-panel[data-mm-panel]')),
      mmCharIcon: byId('mm-char-icon'),
      mmCharName: byId('mm-char-name'),
      mmModeFree: byId('mm-mode-free'),
      mmModeAttack: byId('mm-mode-attack'),
      mmParkBackyard: byId('mm-park-backyard'),
      mmParkChristmas: byId('mm-park-christmas'),
      mmParkBoardwalk: byId('mm-park-boardwalk'),
      dropInBtn: byId('btn-drop-in'),
      charSpinHint: byId('char-spin-hint'),
      photoHideEls,
      styleLabel: byId('style-label'),
      musicToggleBtn: byId('music-toggle-btn'),
      musicLabel: byId('music-label'),
      musicNextVal: musicNextBtn ? musicNextBtn.querySelector('.st-val') : null,
      settingsTouchBtn: byId('settings-touch-btn'),
      settingsTouchLabel: byId('settings-touch-label'),
      settingsHudBtn: byId('settings-hud-btn'),
      settingsHudLabel: byId('settings-hud-label')
    };
  }

  _syncCharacterUnlocks() {
    if (!this.characters || !this.wardrobe) return;
    const st = this.wardrobe.getStats();
    this.characters.syncUnlocks(st.bestAcorns, st.bestGoals, st.sandboxUnlockAll);
  }

  _registerBuiltInParks() {
    this.registerPark('backyard', {
      name: '☀️ BACKYARD PARK!',
      shortName: 'BACKYARD PARK',
      bannerColor: '#ffe066',
      isChristmas: false,
      huntWord: 'NUTS',
      moods: DEFAULT_LIGHTING_MOODS,
      composerTuning: {
        isChristmas: false,
        distFadeNear: 85,
        distFadeFar: 250
      },
      createWorld: (scene) => new CanopyWorld(scene),
      createSplines: (scene, world) => new SplineNetwork(scene, world),
      mountExpansions: (engine) => {
        engine.christmasEvents = null;
        engine.boardwalkEvents = null;
        const [chaosProps, drama, backyardEvents] = engine.expansions.registerMany([
          ['chaosProps', new ChaosProps()],
          ['drama', new DramaDirector()],
          ['backyardEvents', new BackyardEvents()]
        ]);
        engine.chaosProps = chaosProps;
        engine.drama = drama;
        engine.backyardEvents = backyardEvents;
      }
    });

    this.registerPark('christmas', {
      name: '🎄 CHRISTMAS TOWN!!',
      shortName: 'CHRISTMAS TOWN',
      bannerColor: '#7ee8fa',
      isChristmas: true,
      huntWord: 'SNOW',
      moods: CHRISTMAS_LIGHTING_MOODS,
      composerTuning: {
        isChristmas: true,
        distFadeNear: 90,
        distFadeFar: 270
      },
      createWorld: (scene) => new ChristmasWorld(scene),
      createSplines: (scene, world) => new ChristmasSplines(scene, world),
      mountExpansions: (engine) => {
        engine.chaosProps = null;
        engine.drama = null;
        engine.backyardEvents = null;
        engine.boardwalkEvents = null;
        engine.christmasEvents = engine.expansions.register('christmasEvents', new ChristmasTownEvents());
      }
    });

    this.registerPark('boardwalk', {
      name: '🔱 NEPTUNE BOARDWALK!!',
      shortName: 'NEPTUNE BOARDWALK',
      bannerColor: '#ffbe0b',
      isChristmas: false,
      huntWord: 'SURF',
      themeConfig: {
        isChristmas: false,
        themeClass: 'theme-boardwalk',
        themeColor: '#ff9460',
        subtitle: 'VIRGINIA BEACH // NEPTUNE BOARDWALK',
        checklistTitle: '🔱 NEPTUNE BOARDWALK GOALS',
        parkLabel: '🔱 BOARDWALK',
        chatterPhrases: [
          'MINE!! FRIES!!', 'NEPTUNE RISES!!', 'HIGH TIDE!!', 'CHKK-CHKK!!',
          'BOARDWALK CHAOS!!', 'SHARK BAIT!!', "SURF'S UP!!", 'TAILSPIN!!'
        ]
      },
      moods: BOARDWALK_LIGHTING_MOODS,
      composerTuning: {
        isChristmas: false,
        baseInk: 0.88,
        baseHatch: 0.22,
        bloomStrength: 0.48,
        bloomThreshold: 0.85,
        distFadeNear: 95,
        distFadeFar: 280
      },
      createWorld: (scene) => new BoardwalkWorld(scene),
      createSplines: (scene, world) => new BoardwalkSplines(scene, world),
      mountExpansions: (engine) => {
        engine.chaosProps = null;
        engine.drama = null;
        engine.backyardEvents = null;
        engine.christmasEvents = null;
        engine.boardwalkEvents = engine.expansions.register('boardwalkEvents', new BoardwalkEvents());
      }
    });
  }

  /**
   * Register a custom playable park for live-swapping via `switchPark()` / `cyclePark()`.
   */
  registerPark(id, config) {
    if (typeof id !== 'string' || !id || !config || typeof config.createWorld !== 'function') {
      return false;
    }
    const displayName = String(config.name || id.toUpperCase());
    const cleanShort = String(
      config.shortName || displayName.replace(/^[^\w]+|[^\w\s-]+$/g, '').trim() || id.toUpperCase()
    );
    this._parks.set(id, {
      id,
      name: displayName,
      shortName: cleanShort,
      bannerColor: config.bannerColor || '#7ee8fa',
      isChristmas: Boolean(config.isChristmas),
      huntWord: config.huntWord || 'NUTS',
      themeConfig: config.themeConfig ? { ...config.themeConfig } : null,
      composerTuning: config.composerTuning !== undefined ? config.composerTuning : Boolean(config.isChristmas),
      moods: Array.isArray(config.moods) && config.moods.length > 0 ? config.moods : DEFAULT_LIGHTING_MOODS,
      createWorld: config.createWorld,
      createSplines: config.createSplines || ((scene, world) => new SplineNetwork(scene, world)),
      mountExpansions: config.mountExpansions || null
    });
    return true;
  }

  unregisterPark(id) {
    if (id === this.currentPark || !this._parks.has(id)) return false;
    return this._parks.delete(id);
  }

  getCurrentPark() {
    return this.currentPark;
  }

  isPaused() {
    return !this.gameActive || this.photoMode || this.runFinished || Boolean(this.wardrobe && this.wardrobe.isOpen());
  }

  getParkInfo(id = this.currentPark) {
    const p = this._parks.get(id);
    if (!p) return null;
    return {
      id: p.id,
      name: p.name,
      shortName: p.shortName,
      isChristmas: p.isChristmas,
      huntWord: p.huntWord
    };
  }

  getRegisteredParks() {
    return Array.from(this._parks.keys());
  }

  cyclePark() {
    const ids = this.getRegisteredParks();
    if (ids.length < 2) return;
    const idx = ids.indexOf(this.currentPark);
    const nextId = ids[(idx + 1) % ids.length];
    this.switchPark(nextId);
  }

  cycleToonPreset() {
    if (!this.styleKit || typeof this.styleKit.setToonPreset !== 'function') return null;
    const idx = TOON_PRESET_CYCLE.indexOf(this.styleKit.presetId);
    const nextId = TOON_PRESET_CYCLE[(idx + 1) % TOON_PRESET_CYCLE.length];
    this.styleKit.setToonPreset(nextId, this.scene);
    this.juice.spawnComicText(`TOON: ${nextId.toUpperCase()}`, '#c77dff', 50, 26);
    return nextId;
  }

  setLookSensitivity(value) {
    const num = Number(value);
    if (Number.isFinite(num)) {
      this.lookSensitivity = THREE.MathUtils.clamp(num, 0.0006, 0.008);
    }
  }

  setTimeScale(scale = 1.0) {
    const num = Number(scale);
    if (Number.isFinite(num)) {
      this.timeScale = THREE.MathUtils.clamp(num, 0.05, 2.5);
    }
  }

  _on(target, type, handler, options) {
    if (!target) return;
    target.addEventListener(type, handler, options);
    this._cleanupFns.push(() => target.removeEventListener(type, handler, options));
  }

  _isTypingTarget(target) {
    if (!target) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
  }

  _releaseActiveInputs() {
    this.mouseDragging = false;
    this._lastMouseX = null;
    this._lastMouseY = null;
    this._mouseOverUi = false;
    this._turntableDragging = false;
    this._turntableTouchId = null;
    this._clearPhotoKeys();
    if (this.squirrel && typeof this.squirrel.resetInputs === 'function') {
      this.squirrel.resetInputs();
    }
    if (this.mobile && typeof this.mobile._releaseAllInputs === 'function') {
      this.mobile._releaseAllInputs();
    }
  }

  /* =========================================================================
   * FRONTEND SCREEN STATE MACHINE (SPLASH → MAIN MENU → PLAYING / PAUSED)
   * ========================================================================= */
  _syncScreensUI() {
    const ui = this._ui;
    const wardrobeOpen = Boolean(this.wardrobe && this.wardrobe.isOpen());
    const isFrontend = this.uiScreen === 'SPLASH' || this.uiScreen === 'MAIN_MENU';

    if (this.hud && typeof this.hud.setFrontendActive === 'function') {
      this.hud.setFrontendActive(isFrontend);
    }

    if (ui.splashScreen) {
      ui.splashScreen.classList.toggle('hidden', this.uiScreen !== 'SPLASH');
    }
    if (ui.mainMenu) {
      const showMain = this.uiScreen === 'MAIN_MENU' && !wardrobeOpen;
      ui.mainMenu.classList.toggle('hidden', !showMain);
    }
    if (ui.pauseOverlay) {
      const showPause = this.uiScreen === 'PAUSED' && !wardrobeOpen && !this.runFinished;
      ui.pauseOverlay.classList.toggle('hidden', !showPause);
      ui.pauseOverlay.setAttribute('aria-hidden', String(!showPause));
    }
    if (ui.charSpinHint) {
      ui.charSpinHint.hidden = !(this.uiScreen === 'MAIN_MENU' && this.mainMenuPanel === 'characters' && !wardrobeOpen);
    }
    if (this.squirrel && typeof this.squirrel.setShowcasePose === 'function') {
      this.squirrel.setShowcasePose(this.uiScreen === 'MAIN_MENU' && this.mainMenuPanel === 'characters');
    }

    this.hud.setPointerLocked(this.gameActive, this.pointerLocked && !this.mobile?.enabled);
    if (wardrobeOpen && this.hud && this.hud.reticle) {
      this.hud.reticle.classList.remove('visible');
    }
  }

  _dismissSplash() {
    if (this.uiScreen !== 'SPLASH') return;
    this.sound.unlock();
    this.sound.playAcornPickup();
    this.openMainMenu('play', { preserveSession: false });
  }

  _setMainMenuPanel(panelName) {
    const prevPanel = this.mainMenuPanel;
    const valid = ['play', 'characters', 'settings', 'controls'].includes(panelName) ? panelName : 'play';
    this.mainMenuPanel = valid;

    if (prevPanel === 'characters' && valid !== 'characters') {
      if (this.characters) this.characters.revertPreview();
      if (this._sessionPreserved) this._restorePreservedSquirrelPose();
    }
    if (valid === 'characters') {
      if (this._sessionPreserved && this._savedSquirrelYaw === null) {
        this._savedSquirrelYaw = this.squirrel.facingYaw;
      }
      this._turntableYaw = this.squirrel.facingYaw - 0.35;
      this._syncCharacterUnlocks();
      if (this.characters) this.characters.render();
    }

    const { mmNavBtns, mmPanels } = this._ui;
    for (let i = 0; i < mmNavBtns.length; i++) {
      const active = mmNavBtns[i].dataset.mmPanel === valid;
      mmNavBtns[i].classList.toggle('active', active);
      mmNavBtns[i].setAttribute('aria-selected', String(active));
    }
    for (let i = 0; i < mmPanels.length; i++) {
      const active = mmPanels[i].dataset.mmPanel === valid;
      mmPanels[i].classList.toggle('active', active);
      mmPanels[i].hidden = !active;
    }

    this._syncScreensUI();
    this._syncMenuUI();
  }

  openMainMenu(panel = 'play', { preserveSession = false } = {}) {
    this._exitPhotoModeIfActive();
    this.wardrobe.close(false);
    this.runFinished = false;
    this.hud.hideRunComplete();
    this.gameActive = false;
    this.uiScreen = 'MAIN_MENU';
    this._sessionPreserved = Boolean(preserveSession && this._hasStartedOnce);
    this._releaseActiveInputs();

    if (document.pointerLockElement) {
      document.exitPointerLock();
    }

    // Ensure 3rd-person squirrel is visible for the live 3D showcase!
    if (this.isFirstPerson) {
      this.squirrel.setFirstPerson(false);
      this.juice.setFirstPersonVisible(false);
    }

    // Only reset to the plaza showcase when genuinely returning to the Main Menu (not pausing to open Settings!)
    if (!this._sessionPreserved) {
      this._savedSquirrelYaw = null;
      if (this._hasStartedOnce) {
        if (this.scoreAttackMode) {
          this.scoreAttackTime = ENGINE_CONFIG.scoreAttackDuration;
          this._lastCountdownSec = -1;
          this.hud.updateTimer(this.scoreAttackTime);
        }
        this._resetParkSession(this.scoreAttackMode ? 'scoreAttack' : 'freeroam', false);
      } else {
        this.squirrel.resetPosition();
        this.squirrel.syncVisuals(0);
      }
    }

    this._setMainMenuPanel(panel);
    this.bus.emit('menu:opened', { tab: panel });
  }

  openPauseMenu(initialTab = null) {
    if (this.runFinished) return;
    if (initialTab && ['play', 'characters', 'settings', 'controls'].includes(initialTab)) {
      this.openMainMenu(initialTab, { preserveSession: true });
      return;
    }

    this._exitPhotoModeIfActive();
    this.wardrobe.close(false);
    this.gameActive = false;
    this.uiScreen = 'PAUSED';
    this._releaseActiveInputs();

    if (document.pointerLockElement) {
      document.exitPointerLock();
    }

    this._syncMenuUI();
    this._syncScreensUI();
    this.bus.emit('menu:opened', { tab: 'pause' });
  }

  _dropIn(isScoreAttack = this.scoreAttackMode) {
    if (this.characters) this.characters.revertPreview();
    this._sessionPreserved = false;
    this._savedSquirrelYaw = null;
    this._dropInTimer = 0.72;
    this._startMode(isScoreAttack, true, true, true);

    // Celebratory THPS Drop-In hop & comic callout!
    this.squirrel.velocity.y = Math.max(this.squirrel.velocity.y, 7.6);
    this.squirrel.grounded = false;
    this.squirrel._triggerSquash(5.5);
    this.sound.playJump(1.22);
    this.juice.spawnComicText(isScoreAttack ? '2:00 DROP IN!!' : 'DROP IN!!', '#fff35c', 50, 34);
  }

  registerExpansion(id, module) {
    return this.expansions.register(id, module);
  }

  registerLightingMood(mood) {
    if (!mood || !mood.name) return -1;
    const entry = {
      id: mood.id || `mood_${this.lightingMoods.length}`,
      name: String(mood.name),
      sky: mood.sky ?? 0x76ceff,
      fog: mood.fog ?? 0xa4e0ff,
      fogDensity: mood.fogDensity ?? 0.0024,
      hemiSky: mood.hemiSky ?? 0xbbeeff,
      hemiGround: mood.hemiGround ?? 0x5ca844,
      hemiInt: mood.hemiInt ?? 0.85,
      sunColor: mood.sunColor ?? 0xfff5dc,
      sunInt: mood.sunInt ?? 1.75,
      rimColor: mood.rimColor ?? 0x7ee8fa,
      rimInt: mood.rimInt ?? 0.9,
      sunOffset: mood.sunOffset ? mood.sunOffset.clone() : new THREE.Vector3(36, 56, 28),
      sunDiscColor: mood.sunDiscColor ?? 0xfff3b0,
      sunDiscPos: mood.sunDiscPos ? mood.sunDiscPos.clone() : new THREE.Vector3(165, 168, 125),
      exposure: mood.exposure ?? 1.08,
      storm: Boolean(mood.storm),
      snowIntensity: Number.isFinite(mood.snowIntensity) ? mood.snowIntensity : 1.0,
      waveIntensity: Number.isFinite(mood.waveIntensity) ? mood.waveIntensity : 1.0
    };
    this.lightingMoods.push(entry);
    return this.lightingMoods.length - 1;
  }

  setLightingMood(indexOrId) {
    if (typeof indexOrId === 'string') {
      const idx = this.lightingMoods.findIndex((m) => m.id === indexOrId || m.name === indexOrId);
      if (idx !== -1) this._applyLightingMood(idx);
      return;
    }
    if (Number.isFinite(indexOrId)) {
      const len = this.lightingMoods.length;
      this._applyLightingMood(((Math.floor(indexOrId) % len) + len) % len);
    }
  }

  _applyBorderlandsPass(specOrIsChristmas) {
    if (!this.styleKit) return;

    this.styleKit.upgradeSceneToBorderlands({
      scene: this.scene,
      world: this.world,
      splines: this.splines,
      expansions: this.expansions
    });

    // Chunky hand-inked Borderlands silhouettes on the Hero Squirrel & any expansion rivals!
    this.styleKit.addHeroInkOutlines(this.squirrel.rig.torsoGroup, 1.08);
    this.expansions.forEach((mod) => {
      if (mod && Array.isArray(mod.rivals)) {
        for (let j = 0; j < mod.rivals.length; j++) {
          if (mod.rivals[j] && mod.rivals[j].mesh) {
            this.styleKit.addHeroInkOutlines(mod.rivals[j].mesh, 1.07);
          }
        }
      }
    });

    if (this.composer) {
      const tuning = specOrIsChristmas && typeof specOrIsChristmas === 'object'
        ? specOrIsChristmas.composerTuning
        : Boolean(specOrIsChristmas);
      this.composer.setParkTuning(tuning);
      if (this._ui.styleLabel) {
        this._ui.styleLabel.textContent = this.composer.getQualityMode().label;
      }
    }
  }

  /**
   * Live-swap between any registered park ('backyard', 'christmas', 'boardwalk', or custom parks).
   */
  switchPark(parkId = 'christmas') {
    const raw = String(parkId || '').toLowerCase();
    const alias =
      (raw === 'xmas' || raw === 'winter')
        ? 'christmas'
        : ((raw === 'vb' || raw === 'neptune' || raw === 'beach' || raw === 'pier') ? 'boardwalk' : raw);
    const targetPark = this._parks.has(alias) ? alias : 'backyard';
    if (this.currentPark === targetPark) return;

    const spec = this._parks.get(targetPark);
    this._exitPhotoModeIfActive();
    this._releaseActiveInputs();
    this._sessionPreserved = false;
    this._savedSquirrelYaw = null;

    if (this.runFinished) {
      this.runFinished = false;
      this.hud.hideRunComplete();
      this._syncScreensUI();
    }

    this.currentPark = targetPark;
    const isXmas = spec.isChristmas;

    // 1. Clear transient FX, old compass markers & park expansions cleanly
    if (typeof this.juice.clearTransientFX === 'function') this.juice.clearTransientFX();
    if (typeof this.compass.clearTargetNodes === 'function') this.compass.clearTargetNodes();
    this.expansions.clearAll();

    // 2. Dispose old splines & world geometry/materials cleanly
    if (this.splines && typeof this.splines.dispose === 'function') this.splines.dispose();
    if (this.world && typeof this.world.dispose === 'function') this.world.dispose();

    // 3. Build new park world & grind spline network
    this.world = spec.createWorld(this.scene);
    this.splines = spec.createSplines(this.scene, this.world);

    // Re-bind scene sky/fog references so lighting moods always stay attached
    this.scene.background = this._skyColor;
    this.scene.fog = this._sceneFog;

    // 4. Update shared references on ctx & squirrel
    this.ctx.world = this.world;
    this.ctx.splines = this.splines;
    this.squirrel.world = this.world;
    this.squirrel.splines = this.splines;

    // 5. Reset hunt word & register park-specific expansions
    if (typeof this.hud.setHuntWord === 'function') {
      this.hud.setHuntWord(spec.huntWord);
    }
    if (typeof spec.mountExpansions === 'function') {
      spec.mountExpansions(this);
    }

    // 6. Upgrade newly mounted park to Borderlands 4 cel-shaded + inked style!
    this._applyBorderlandsPass(spec);

    // 7. Switch lighting presets for the active park
    this.lightingMoods = cloneMoodList(spec.moods);
    this._applyLightingMood(0);

    // 8. Reset run, timer (if in Score Attack), squirrel, & spawn-relative entrance camera
    this.tricks.resetRun();
    if (this.scoreAttackMode) {
      this._runPrevAttackHigh = this.attackHighScore;
      this.scoreAttackTime = ENGINE_CONFIG.scoreAttackDuration;
      this._lastCountdownSec = -1;
      this.hud.updateTimer(this.scoreAttackTime);
    }

    this.squirrel.resetPosition();
    this.squirrel.syncVisuals(0);
    this._positionCameraBehindSquirrel(8.0, 4.4, 0.24, true);

    this.hud.setAcornCount(0, this.world.acorns.length);
    this.hud.setHighScore(this.getActiveHighScore());
    if (typeof this.hud.setParkTheme === 'function') {
      if (spec.themeConfig) {
        this.hud.setParkTheme({ isChristmas: isXmas, parkLabel: spec.name, ...spec.themeConfig });
      } else if (targetPark !== 'backyard' && targetPark !== 'christmas') {
        this.hud.setParkTheme({
          isChristmas: isXmas,
          parkLabel: spec.name,
          subtitle: `CUSTOM PARK // ${spec.shortName}`,
          checklistTitle: `🗺️ ${spec.shortName} GOALS`
        });
      } else {
        this.hud.setParkTheme(isXmas);
      }
    }
    this._syncMenuUI();

    this.bus.emit('park:switched', { parkId: targetPark, isChristmas: isXmas });
    if (this.uiScreen !== 'SPLASH') {
      this.juice.spawnComicText(spec.name, spec.bannerColor, 50, 26);
    }
  }

  getPerformanceStats() {
    const info = this.renderer && this.renderer.info ? this.renderer.info : null;
    const s = this._perfStats;
    s.fps = Math.round(this._fpsSmooth);
    s.calls = info ? info.render.calls : 0;
    s.triangles = info ? info.render.triangles : 0;
    s.geometries = info ? info.memory.geometries : 0;
    s.textures = info ? info.memory.textures : 0;
    return s;
  }

  applyLookDelta(dx, dy) {
    this._manualLookIdleTime = 0;
    const sensitivity = this.lookSensitivity;
    this.camYaw -= dx * sensitivity;
    const minPitch = this.isFirstPerson ? -1.1 : -0.55;
    const maxPitch = this.isFirstPerson ? 1.05 : 1.18;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sensitivity, minPitch, maxPitch);
  }

  getActiveHighScore() {
    return this.scoreAttackMode ? this.attackHighScore : this.freeRoamHighScore;
  }

  _loadHighScore(key) {
    try {
      return Number(localStorage.getItem(key)) || 0;
    } catch {
      return 0;
    }
  }

  _saveHighScore(key, val) {
    try {
      localStorage.setItem(key, String(Math.round(val)));
    } catch {
      // Ignore storage errors
    }
  }

  _setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xbbeeff, 0x5ca844, 0.88);
    this.hemiLight.position.set(0, 60, 0);
    this.scene.add(this.hemiLight);

    this.sunOffset = new THREE.Vector3(36, 56, 28);
    this.sun = new THREE.DirectionalLight(0xfff5dc, 1.85);
    this.sun.position.copy(this.sunOffset);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.width = this._shadowMapSize;
    this.sun.shadow.mapSize.height = this._shadowMapSize;
    this.sun.shadow.camera.near = 5;
    this.sun.shadow.camera.far = 210;
    const d = ENGINE_CONFIG.shadowExtent;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.00028;
    this.sun.shadow.normalBias = 0.022;
    this.sun.shadow.radius = 1.6;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    // Graphic-novel backlit Rim Light opposite the sun for crisp Borderlands silhouettes!
    this.rimLight = new THREE.DirectionalLight(0x9be7ff, 0.9);
    this.rimLight.position.set(-45, 32, -45);
    this.scene.add(this.rimLight);

    this.sunDiscMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
    this.sunDisc = new THREE.Mesh(new THREE.IcosahedronGeometry(8.5, 1), this.sunDiscMat);
    this.sunDisc.position.set(165, 168, 125);
    this.scene.add(this.sunDisc);
  }

  _applyLightingMood(idx) {
    const len = this.lightingMoods.length;
    this.moodIndex = ((idx % len) + len) % len;
    const m = this.lightingMoods[this.moodIndex];

    this._lightningFlash = 0;
    this.lightningTimer = 4.0 + Math.random() * 4.0;
    this._skyColor.setHex(m.sky);
    this._fogColor.setHex(m.fog);
    this._sceneFog.color.copy(this._fogColor);
    this._sceneFog.density = m.fogDensity;

    this.hemiLight.color.setHex(m.hemiSky);
    this.hemiLight.groundColor.setHex(m.hemiGround);
    this.hemiLight.intensity = m.hemiInt;
    this.sun.color.setHex(m.sunColor);
    this.sun.intensity = m.sunInt;
    this.sunOffset.copy(m.sunOffset);

    if (this.rimLight) {
      this.rimLight.color.setHex(m.rimColor ?? 0x7ee8fa);
      this.rimLight.intensity = m.rimInt ?? 0.95;
      this.rimLight.position.set(-m.sunOffset.x * 1.1, 32, -m.sunOffset.z * 1.1);
    }

    this.sunDiscMat.color.setHex(m.sunDiscColor);
    this.sunDisc.position.copy(m.sunDiscPos);
    this.renderer.toneMappingExposure = m.exposure;

    if (this.world && typeof this.world.setSnowIntensity === 'function') {
      this.world.setSnowIntensity(m.snowIntensity ?? 1.0);
    }
    if (this.world && typeof this.world.setNightSkyVisibility === 'function') {
      this.world.setNightSkyVisibility(m.id === 'snow_day' ? 0 : 1);
    }
    if (this.world && typeof this.world.setWaveIntensity === 'function') {
      this.world.setWaveIntensity(m.waveIntensity ?? 1.0);
    }
    this.juice.setStormMode(Boolean(m.storm));
    this.hud.setLightingLabel(m.name);

    if (this.bus) {
      this.bus.emit('mood:changed', { index: this.moodIndex, mood: m });
    }
  }

  _cycleGraphicsStyle() {
    if (!this.composer) return;
    const mode = this.composer.cycleQuality();
    if (this._ui.styleLabel) this._ui.styleLabel.textContent = mode.label;
    this.juice.spawnComicText(mode.label, '#7ee8fa', 50, 26);
  }

  _toggleFirstPerson() {
    if (this.photoMode) return;
    this.isFirstPerson = !this.isFirstPerson;
    if (this.uiScreen === 'PLAYING') {
      this.squirrel.setFirstPerson(this.isFirstPerson);
      this.juice.setFirstPersonVisible(this.isFirstPerson);
    }
    this.hud.setCameraMode(this.isFirstPerson);
    this.camPitch = THREE.MathUtils.clamp(this.camPitch, -0.45, 0.65);
  }

  _syncMenuUI() {
    const ui = this._ui;
    const park = this._parks.get(this.currentPark);
    const parkTitle = park ? park.shortName : this.currentPark.toUpperCase();
    const selChar = this.characters ? this.characters.getSelected() : null;

    if (ui.mmCharIcon && selChar) ui.mmCharIcon.textContent = selChar.icon;
    if (ui.mmCharName && selChar) ui.mmCharName.textContent = selChar.name;

    if (ui.mmModeFree) ui.mmModeFree.classList.toggle('active', !this.scoreAttackMode);
    if (ui.mmModeAttack) ui.mmModeAttack.classList.toggle('active', this.scoreAttackMode);

    const syncParkCard = (cardEl, parkId) => {
      if (!cardEl) return;
      const sel = this.currentPark === parkId;
      cardEl.classList.toggle('selected', sel);
      const cta = cardEl.querySelector('.park-card-cta');
      if (cta) cta.textContent = sel ? '★ SELECTED' : 'PREVIEW PARK';
    };

    syncParkCard(ui.mmParkBackyard, 'backyard');
    syncParkCard(ui.mmParkChristmas, 'christmas');
    syncParkCard(ui.mmParkBoardwalk, 'boardwalk');

    if (ui.dropInBtn) {
      if (this._sessionPreserved) {
        ui.dropInBtn.textContent = `▶ RESUME — ${parkTitle}`;
      } else {
        ui.dropInBtn.textContent = this.scoreAttackMode
          ? `⏱ START 2:00 RUN — ${parkTitle}`
          : `▶ DROP IN — ${parkTitle}`;
      }
    }

    if (ui.pauseBadge) ui.pauseBadge.textContent = `PAUSED • ${parkTitle}`;
    if (ui.pauseMeta) {
      const modeStr = this.scoreAttackMode ? '2-MIN SCORE ATTACK' : 'FREE-ROAM';
      ui.pauseMeta.textContent = selChar
        ? `${selChar.icon} ${selChar.name} • ${modeStr}`
        : modeStr;
    }

    if (ui.musicToggleBtn && ui.musicLabel && this.sound) {
      const musicOff = Boolean(this.sound.musicMuted);
      ui.musicToggleBtn.classList.toggle('muted', musicOff);
      ui.musicToggleBtn.classList.toggle('active', !musicOff);
      ui.musicLabel.textContent = musicOff ? '🔇 OFF' : '🎵 ON';
    }

    if (ui.musicNextVal && this.sound) {
      const cur = typeof this.sound.getCurrentTrack === 'function' ? this.sound.getCurrentTrack() : null;
      if (this.sound._musicExhausted) {
        ui.musicNextVal.textContent = '⏭ NO MP3s LOADED';
      } else if (cur && this.sound._musicStarted) {
        const shortTitle = cur.title.length > 16 ? `${cur.title.slice(0, 15)}…` : cur.title;
        ui.musicNextVal.textContent = `⏭ ${shortTitle.toUpperCase()}`;
      } else {
        ui.musicNextVal.textContent = '⏭ NEXT SONG';
      }
    }

    if (ui.settingsTouchBtn && ui.settingsTouchLabel && this.mobile) {
      const touchOn = Boolean(this.mobile.enabled);
      ui.settingsTouchBtn.classList.toggle('active', touchOn);
      ui.settingsTouchLabel.textContent = touchOn ? '📱 TOUCH ON' : '🖥️ DESKTOP';
    }

    if (ui.settingsHudBtn && ui.settingsHudLabel && this.hud) {
      const minOn = Boolean(this.hud.minimalMode);
      ui.settingsHudBtn.classList.toggle('active', minOn);
      ui.settingsHudLabel.textContent = minOn ? '✨ MINIMAL HUD' : '🖥️ FULL HUD';
    }
  }

  _clearPhotoKeys() {
    const pk = this._photoKeys;
    pk.forward = false;
    pk.backward = false;
    pk.left = false;
    pk.right = false;
    pk.up = false;
    pk.down = false;
    pk.tiltL = false;
    pk.tiltR = false;
  }

  _setPhotoViewportClean(active) {
    const vis = active ? 'hidden' : '';
    const els = this._ui.photoHideEls;
    for (let i = 0; i < els.length; i++) {
      els[i].style.visibility = vis;
    }
  }

  togglePhotoMode() {
    if (!this.gameActive || this.runFinished || this.wardrobe.isOpen()) return;
    this.photoMode = !this.photoMode;

    if (this.photoMode) {
      this._photoSavedFirstPerson = this.isFirstPerson;
      this._photoSavedMinimal = Boolean(this.hud && this.hud.minimalMode);
      this._photoPanOffset.set(0, 0, 0);
      this._photoDutchRoll = 0;
      this._releaseActiveInputs();

      if (this.isFirstPerson) {
        this.isFirstPerson = false;
        this.squirrel.setFirstPerson(false);
        this.juice.setFirstPersonVisible(false);
      }
      if (this.sound && typeof this.sound.hideMusicToast === 'function') {
        this.sound.hideMusicToast();
      }
      if (this.hud) this.hud.setMinimalMode(true);
      if (this.compass) this.compass.setVisible(false);
      this._setPhotoViewportClean(true);
      this.juice.spawnComicText('📸 PHOTO [WASD • Q/E TILT • Z TOON • R RESET • F SNAP]', '#7ee8fa', 50, 18);
    } else {
      this._photoPanOffset.set(0, 0, 0);
      this._photoDutchRoll = 0;
      this._clearPhotoKeys();

      if (this._photoSavedFirstPerson) {
        this.isFirstPerson = true;
        this.squirrel.setFirstPerson(true);
        this.juice.setFirstPersonVisible(true);
      }
      this._setPhotoViewportClean(false);
      if (this.hud) this.hud.setMinimalMode(this._photoSavedMinimal);
      if (this.compass) this.compass.setVisible(true);
      this.juice.spawnComicText('PLAY!', '#a8ff78', 50, 22);
    }

    this.bus.emit('photoMode:changed', { active: this.photoMode });
  }

  _exitPhotoModeIfActive() {
    if (!this.photoMode) return;
    this.photoMode = false;
    this._photoPanOffset.set(0, 0, 0);
    this._photoDutchRoll = 0;
    this._clearPhotoKeys();

    if (this._photoSavedFirstPerson) {
      this.isFirstPerson = true;
      this.squirrel.setFirstPerson(true);
      this.juice.setFirstPersonVisible(true);
    }
    this._setPhotoViewportClean(false);
    if (this.hud) this.hud.setMinimalMode(this._photoSavedMinimal);
    if (this.compass) this.compass.setVisible(true);
    this.bus.emit('photoMode:changed', { active: false });
  }

  /**
   * Render a fresh frame and download a clean PNG snapshot of the WebGL viewport.
   */
  captureScreenshot() {
    if (!this.renderer || !this.renderer.domElement) return;
    try {
      if (this.composer) this.composer.render();
      else this.renderer.render(this.scene, this.camera);

      const url = this.renderer.domElement.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `tailspin-${this.currentPark}-${Date.now()}.png`;
      link.href = url;
      link.click();

      this.sound.playAcornPickup();
      if (typeof this.juice.triggerImpactFlash === 'function') {
        this.juice.triggerImpactFlash('255, 255, 255', 0.32);
      }
      this.juice.spawnComicText('📸 SNAP SAVED!', '#fff35c', 50, 24);
    } catch (err) {
      console.warn('[GameEngine] Screenshot capture failed:', err);
    }
  }

  _toggleWardrobe() {
    if (this.runFinished || this.uiScreen === 'SPLASH') return;
    this.sound.unlock();
    this._exitPhotoModeIfActive();
    const completedGoals = this.expansions.getCompletedGoalCount();
    const totalGoals = this.expansions.getGoals().length;
    this.wardrobe.syncProgress(this.world.collectedAcorns, completedGoals, null, totalGoals);
    this._syncCharacterUnlocks();
    this.wardrobe.toggle();
    if (this.wardrobe.isOpen()) {
      if (!this.mobile.enabled) this.gameActive = false;
      this._releaseActiveInputs();
    }
    this._syncMenuUI();
    this._syncScreensUI();
  }

  _quickRespawnToPlaza() {
    this._exitPhotoModeIfActive();
    this.squirrel.resetPosition();

    const customPlaza = this.world && (this.world.plazaRespawnPos || this.world.spawnPos);
    const rx = customPlaza ? customPlaza.x : 0;
    const rz = customPlaza ? customPlaza.z : 12.2;
    const terrainY = this._getTerrainY(rx, rz);
    const ry = customPlaza && Number.isFinite(customPlaza.y)
      ? Math.max(customPlaza.y, terrainY + 1.8)
      : terrainY + 2.2;

    this.squirrel.position.set(rx, ry, rz);
    this.squirrel.velocity.set(0, -1.5, 0);
    if (this.world && Number.isFinite(this.world.plazaRespawnYaw)) {
      this.squirrel.facingYaw = this.world.plazaRespawnYaw;
      this.squirrel.visualYaw = this.world.plazaRespawnYaw;
    }

    this._positionCameraBehindSquirrel(6.8, 3.3, 0.24, true);
    this.world.spawnParticles(this.squirrel.position, 14, 0x7ee8fa, 5.8, 0.45, 0.95);
    this.sound.playJump(1.38);
    this.juice.spawnComicText('RELOCATED!', '#7ee8fa', 50, 38);
  }

  _resetParkSession(mode, snapCamera = true) {
    this.tricks.resetRun();
    this.squirrel.resetPosition();
    this.squirrel.syncVisuals(0);
    this.world.resetAcorns();
    this.hud.setAcornCount(0, this.world.acorns.length);
    this.expansions.resetAll({ mode });
    this._positionCameraBehindSquirrel(7.2, 4.0, mode === 'scoreAttack' ? 0.22 : 0.24, snapCamera);
  }

  _startMode(isScoreAttack, enterPlay = true, smoothCameraSwoop = false, forceReset = false) {
    const leavingScoreAttack = this.scoreAttackMode || this.runFinished;

    this._exitPhotoModeIfActive();
    this.wardrobe.close(false);
    this._sessionPreserved = false;
    this._savedSquirrelYaw = null;
    this.scoreAttackMode = Boolean(isScoreAttack);
    this.runFinished = false;
    this._lastCountdownSec = -1;
    this.hud.hideRunComplete();
    this.hud.setGameMode(this.scoreAttackMode);
    this.hud.setHighScore(this.getActiveHighScore());

    const snapCam = !smoothCameraSwoop;

    if (this.scoreAttackMode) {
      this._runPrevAttackHigh = this.attackHighScore;
      this.scoreAttackTime = ENGINE_CONFIG.scoreAttackDuration;
      this.hud.updateTimer(this.scoreAttackTime);
      this._resetParkSession('scoreAttack', snapCam);
    } else if (leavingScoreAttack || forceReset) {
      // Reset session on explicit Restart / Drop-In or when leaving Score Attack
      this._resetParkSession('freeroam', snapCam);
    } else if (enterPlay) {
      this._positionCameraBehindSquirrel(7.2, 4.0, 0.24, snapCam);
    }

    if (enterPlay) {
      this._hasStartedOnce = true;
    }
    this._syncMenuUI();
    this.bus.emit('run:started', {
      mode: this.scoreAttackMode ? 'scoreAttack' : 'freeroam',
      parkId: this.currentPark
    });

    if (enterPlay) {
      this._enterPlaySession();
    } else {
      this._syncScreensUI();
    }
  }

  _finishScoreAttack() {
    this._exitPhotoModeIfActive();
    this._releaseActiveInputs();
    this._sessionPreserved = false;
    this._savedSquirrelYaw = null;
    this.runFinished = true;
    this.gameActive = false;
    this.uiScreen = 'RUN_COMPLETE';
    if (typeof this.tricks.bankPendingDrama === 'function') {
      this.tricks.bankPendingDrama();
    }
    this.tricks.bankCombo();

    const finalScore = Math.round(this.tricks.totalScore);
    const isNewRecord = finalScore > 0 && finalScore > this._runPrevAttackHigh;
    if (finalScore > this.attackHighScore) {
      this.attackHighScore = finalScore;
      this._saveHighScore(HIGHSCORE_ATTACK_KEY, this.attackHighScore);
      this.hud.setHighScore(this.attackHighScore);
    }

    if (document.pointerLockElement) document.exitPointerLock();
    this.sound.playGoalFanfare();

    const tStats = this.tricks.getStats();
    const runStats = {
      bestCombo: tStats.bestCombo,
      longestChain: tStats.longestChain,
      goalsDone: this.expansions.getCompletedGoalCount(),
      goalsTotal: this.expansions.getGoals().length,
      acorns: this.world.collectedAcorns,
      acornsTotal: this.world.acorns.length
    };

    this._syncScreensUI();
    this.hud.showRunComplete(finalScore, this.attackHighScore, isNewRecord, runStats);
    this.bus.emit('run:finished', {
      score: finalScore,
      highScore: this.attackHighScore,
      isNewRecord,
      parkId: this.currentPark
    });
  }

  _toggleMute() {
    this.sound.unlock();
    const muted = this.sound.toggleMute();
    this.hud.setMuted(muted);
    this._syncMenuUI();
  }

  _requestCanvasPointerLock() {
    if (
      this.mobile?.enabled ||
      this.pointerLocked ||
      !this.gameActive ||
      this.wardrobe?.isOpen() ||
      this.runFinished
    ) {
      return;
    }
    if (this.renderer?.domElement?.requestPointerLock) {
      try {
        const p = this.renderer.domElement.requestPointerLock();
        if (p && p.catch) p.catch(() => this._syncScreensUI());
      } catch {
        this._syncScreensUI();
      }
    }
  }

  _enterPlaySession({ requestLock = true } = {}) {
    this.sound.unlock();
    if (this.characters) this.characters.revertPreview();
    this._restorePreservedSquirrelPose();
    this._sessionPreserved = false;

    const wasActive = this.gameActive;
    this._hasStartedOnce = true;
    this.gameActive = true;
    this.uiScreen = 'PLAYING';

    // Restore 1st-person mode if the user had Squirrel Cam selected
    if (this.isFirstPerson) {
      this.squirrel.setFirstPerson(true);
      this.juice.setFirstPersonVisible(true);
    }

    this._syncMenuUI();
    this._syncScreensUI();

    if (!wasActive) {
      this.bus.emit('menu:closed', {});
    }

    if (this.mobile.enabled || !requestLock) {
      return;
    }

    this._requestCanvasPointerLock();
  }

  _setPhotoKey(code, pressed) {
    const pk = this._photoKeys;
    if (code === 'KeyW' || code === 'ArrowUp') pk.forward = pressed;
    else if (code === 'KeyS' || code === 'ArrowDown') pk.backward = pressed;
    else if (code === 'KeyA' || code === 'ArrowLeft') pk.left = pressed;
    else if (code === 'KeyD' || code === 'ArrowRight') pk.right = pressed;
    else if (code === 'Space') pk.up = pressed;
    else if (code === 'ShiftLeft' || code === 'ShiftRight') pk.down = pressed;
    else if (code === 'KeyQ') pk.tiltL = pressed;
    else if (code === 'KeyE') pk.tiltR = pressed;
  }

  _bindEvents() {
    const byId = (id) => document.getElementById(id);
    const ui = this._ui;

    // 1. Splash Screen Dismissal (Click or Tap)
    this._on(ui.splashScreen, 'click', () => this._dismissSplash());
    this._on(ui.splashBtn, 'click', (e) => {
      e.stopPropagation();
      this._dismissSplash();
    });

    // 2. Main Menu Navigation Rail
    for (let i = 0; i < ui.mmNavBtns.length; i++) {
      const btn = ui.mmNavBtns[i];
      this._on(btn, 'click', (e) => {
        e.stopPropagation();
        this.sound.unlock();
        this.sound.playJump(1.18);
        this._setMainMenuPanel(btn.dataset.mmPanel);
      });
    }

    this._on(byId('mm-active-squirrel'), 'click', (e) => {
      e.stopPropagation();
      this.sound.unlock();
      this.sound.playJump(1.2);
      this._setMainMenuPanel('characters');
    });

    // Main Menu Mode Switcher & Park Preview Cards
    this._on(ui.mmModeFree, 'click', (e) => {
      e.stopPropagation();
      this.sound.unlock();
      this.sound.playJump(1.1);
      this._startMode(false, false);
    });
    this._on(ui.mmModeAttack, 'click', (e) => {
      e.stopPropagation();
      this.sound.unlock();
      this.sound.playJump(1.25);
      this._startMode(true, false);
    });
    this._on(ui.mmParkBackyard, 'click', (e) => {
      e.stopPropagation();
      this.sound.unlock();
      this.sound.playGrindSnap();
      this.switchPark('backyard');
    });
    this._on(ui.mmParkChristmas, 'click', (e) => {
      e.stopPropagation();
      this.sound.unlock();
      this.sound.playGrindSnap();
      this.switchPark('christmas');
    });
    this._on(ui.mmParkBoardwalk, 'click', (e) => {
      e.stopPropagation();
      this.sound.unlock();
      this.sound.playGrindSnap();
      this.switchPark('boardwalk');
    });
    this._on(ui.dropInBtn, 'click', (e) => {
      e.stopPropagation();
      if (this._sessionPreserved && this._hasStartedOnce && !this.runFinished) {
        this._enterPlaySession();
      } else {
        this._dropIn(this.scoreAttackMode);
      }
    });

    // 3. In-Game Pause Menu Controls
    this._on(byId('menu-btn'), 'click', (e) => {
      e.stopPropagation();
      this.openPauseMenu();
    });
    this._on(byId('btn-resume-play'), 'click', (e) => {
      e.stopPropagation();
      this._enterPlaySession();
    });
    this._on(byId('btn-restart-run'), 'click', (e) => {
      e.stopPropagation();
      this._dropIn(this.scoreAttackMode);
    });
    this._on(byId('btn-respawn-plaza'), 'click', (e) => {
      e.stopPropagation();
      this._quickRespawnToPlaza();
      this._enterPlaySession();
    });
    this._on(byId('btn-pause-chars'), 'click', (e) => {
      e.stopPropagation();
      this.openMainMenu('characters', { preserveSession: true });
    });
    this._on(byId('btn-pause-wardrobe'), 'click', (e) => {
      e.stopPropagation();
      this._toggleWardrobe();
    });
    this._on(byId('btn-pause-settings'), 'click', (e) => {
      e.stopPropagation();
      this.openMainMenu('settings', { preserveSession: true });
    });
    this._on(byId('btn-pause-mainmenu'), 'click', (e) => {
      e.stopPropagation();
      this.openMainMenu('play', { preserveSession: false });
    });

    // 4. Settings Grid Tiles & Live HUD Controls
    this._on(byId('park-btn'), 'click', (e) => { e.stopPropagation(); this.cyclePark(); });
    this._on(byId('style-btn'), 'click', (e) => { e.stopPropagation(); this._cycleGraphicsStyle(); });
    this._on(byId('mute-btn'), 'click', (e) => { e.stopPropagation(); this._toggleMute(); });
    this._on(byId('cam-btn'), 'click', (e) => { e.stopPropagation(); this._toggleFirstPerson(); });
    this._on(byId('light-btn'), 'click', (e) => { e.stopPropagation(); this._applyLightingMood(this.moodIndex + 1); });
    this._on(byId('mode-btn'), 'click', (e) => {
      e.stopPropagation();
      this._startMode(!this.scoreAttackMode, this.gameActive);
    });
    this._on(byId('wardrobe-btn'), 'click', (e) => { e.stopPropagation(); this._toggleWardrobe(); });
    this._on(byId('btn-open-wardrobe'), 'click', (e) => { e.stopPropagation(); this._toggleWardrobe(); });
    this._on(byId('checklist-toggle'), 'click', (e) => { e.stopPropagation(); this.hud.toggleChecklist(); });

    this._on(ui.musicToggleBtn, 'click', (e) => {
      e.stopPropagation();
      this.sound.unlock();
      this.sound.toggleMusic();
      this._syncMenuUI();
    });
    this._on(byId('music-next-btn'), 'click', (e) => {
      e.stopPropagation();
      this.sound.unlock();
      this.sound.nextTrack();
      this._syncMenuUI();
    });
    this._on(ui.settingsTouchBtn, 'click', (e) => {
      e.stopPropagation();
      this.mobile.setEnabled(!this.mobile.enabled);
      this._syncMenuUI();
      this._syncScreensUI();
    });
    this._on(ui.settingsHudBtn, 'click', (e) => {
      e.stopPropagation();
      this.hud.setMinimalMode(!this.hud.minimalMode);
      this._syncMenuUI();
    });

    // 5. Run Complete Scorecard Buttons
    this._on(byId('btn-run-again'), 'click', (e) => { e.stopPropagation(); this._dropIn(true); });
    this._on(byId('btn-run-freeroam'), 'click', (e) => { e.stopPropagation(); this._dropIn(false); });
    this._on(byId('btn-run-mainmenu'), 'click', (e) => {
      e.stopPropagation();
      this.openMainMenu('play', { preserveSession: false });
    });

    // 6. Canvas Click & Turntable Touch Spin
    const canvas = this.renderer.domElement;
    this._on(canvas, 'click', () => {
      this.sound.unlock();
      if (!this.pointerLocked && !this.runFinished && !this.wardrobe.isOpen() && !this.mobile.enabled && this.gameActive) {
        this._enterPlaySession();
      }
    });

    this._on(canvas, 'touchstart', (e) => {
      if (this.uiScreen === 'MAIN_MENU' && this.mainMenuPanel === 'characters' && !this.wardrobe.isOpen()) {
        const t = e.changedTouches[0];
        if (t) {
          this._turntableTouchId = t.identifier;
          this._turntableLastX = t.clientX;
        }
      }
    }, { passive: true });

    this._on(window, 'touchmove', (e) => {
      if (this._turntableTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this._turntableTouchId) {
          const dx = t.clientX - this._turntableLastX;
          this._turntableLastX = t.clientX;
          this._turntableYaw += dx * 0.012;
        }
      }
    }, { passive: true });

    const endTurntableTouch = (e) => {
      if (this._turntableTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this._turntableTouchId) {
          this._turntableTouchId = null;
        }
      }
    };
    this._on(window, 'touchend', endTurntableTouch);
    this._on(window, 'touchcancel', endTurntableTouch);

    this._on(window, 'contextmenu', (e) => e.preventDefault());
    this._on(window, 'blur', () => {
      this._lastMouseX = null;
      this._lastMouseY = null;
      this._clearPhotoKeys();
    });
    this._on(document, 'mouseleave', () => {
      this._lastMouseX = null;
      this._lastMouseY = null;
    });

    this._on(document, 'pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
      if (!this.mobile.enabled) {
        const wasActive = this.gameActive;
        if (!this.pointerLocked) {
          this._exitPhotoModeIfActive();
          this._releaseActiveInputs();
        }
        this.gameActive = this.pointerLocked;
        if (wasActive && !this.gameActive && !this.wardrobe.isOpen() && !this.runFinished && this.uiScreen === 'PLAYING') {
          this.uiScreen = 'PAUSED';
          this.bus.emit('menu:opened', { tab: 'pause' });
        }
        this._syncMenuUI();
        this._syncScreensUI();
      }
    });

    this._on(document, 'pointerlockerror', () => {
      if (!this.mobile.enabled && this.gameActive) {
        this._syncScreensUI();
      }
    });

    this._on(window, 'mousedown', (e) => {
      if (this.wardrobe.isOpen()) return;
      if (e.target && e.target.closest && e.target.closest('button, #checklist-panel, .mm-rail, .mm-dock, #pause-overlay, #splash-screen, #run-complete-modal, #wardrobe-modal, #mobile-controls')) {
        return;
      }
      if (this.uiScreen === 'MAIN_MENU' && this.mainMenuPanel === 'characters') {
        if (e.button === 0) this._turntableDragging = true;
        return;
      }
      if (this.photoMode) {
        if (!this.mobile.enabled) {
          this._requestCanvasPointerLock();
        } else if (e.button === 0) {
          this.mouseDragging = true;
        }
        return;
      }
      if (!this.gameActive) return;

      if (!this.mobile.enabled) {
        if (!this.pointerLocked) this._requestCanvasPointerLock();
        if (e.button === 0 || e.button === 2) this.squirrel.onMouseTrick(e.button);
      } else {
        if (e.button === 0) this.mouseDragging = true;
        if (e.button === 2) this.squirrel.onMouseTrick(2);
      }
    });

    this._on(window, 'mouseup', () => {
      this.mouseDragging = false;
      this._turntableDragging = false;
    });

    this._on(window, 'mousemove', (e) => {
      if (this.wardrobe.isOpen()) return;
      if (this._turntableDragging && this.uiScreen === 'MAIN_MENU' && this.mainMenuPanel === 'characters') {
        this._turntableYaw += e.movementX * 0.011;
        return;
      }

      if (!this.mobile.enabled) {
        if (!this.gameActive || this.runFinished) {
          this._lastMouseX = e.clientX;
          this._lastMouseY = e.clientY;
          return;
        }

        this._mouseOverUi = Boolean(
          !this.pointerLocked &&
          e.target &&
          e.target.closest &&
          e.target.closest('button, #checklist-panel')
        );

        let dx = typeof e.movementX === 'number' ? e.movementX : 0;
        let dy = typeof e.movementY === 'number' ? e.movementY : 0;

        if (!this.pointerLocked) {
          if (this._lastMouseX !== null && this._lastMouseY !== null && dx === 0 && dy === 0) {
            dx = e.clientX - this._lastMouseX;
            dy = e.clientY - this._lastMouseY;
          }
          this._lastMouseX = e.clientX;
          this._lastMouseY = e.clientY;
        }

        if (dx !== 0 || dy !== 0) {
          this.applyLookDelta(dx, dy);
        }
        return;
      }

      if (!this.pointerLocked && !this.mouseDragging) return;
      this.applyLookDelta(e.movementX, e.movementY);
    });

    this._on(window, 'wheel', (e) => {
      if (this.wardrobe.isOpen() || this.isFirstPerson || !this.gameActive) return;
      this.camZoomOffset = THREE.MathUtils.clamp(
        this.camZoomOffset + Math.sign(e.deltaY) * 0.45,
        ENGINE_CONFIG.zoomMin,
        ENGINE_CONFIG.zoomMax
      );
    }, { passive: true });

    this._on(window, 'keydown', (e) => {
      if (this._isTypingTarget(e.target)) return;

      if (this.uiScreen === 'SPLASH' && !e.repeat) {
        e.preventDefault();
        this._dismissSplash();
        return;
      }

      const inActiveGameplay = this.gameActive && !this.runFinished && !this.wardrobe.isOpen();
      if (inActiveGameplay && ['Space', 'Tab', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }

      if (e.code === 'KeyU' && !e.repeat) {
        this._toggleWardrobe();
        return;
      }
      if (e.code === 'Escape') {
        if (this.wardrobe.isOpen()) {
          if (this.uiScreen === 'PLAYING' && !this.runFinished) {
            if (this.mobile.enabled) {
              this.wardrobe.close(true);
            } else {
              this.wardrobe.close(false);
              this.openPauseMenu();
            }
          } else {
            this.wardrobe.close(false);
            this._syncMenuUI();
            this._syncScreensUI();
          }
          return;
        }
        if (this.photoMode) {
          this.togglePhotoMode();
          return;
        }
        if (!this.runFinished) {
          if (this.uiScreen === 'PLAYING') {
            this.openPauseMenu();
            return;
          }
          if (this.uiScreen === 'PAUSED') {
            this._enterPlaySession({ requestLock: false });
            return;
          }
          if (this.uiScreen === 'MAIN_MENU' && this._sessionPreserved) {
            if (this.characters) this.characters.revertPreview();
            this._restorePreservedSquirrelPose();
            this.openPauseMenu();
            return;
          }
          if (this.uiScreen === 'MAIN_MENU' && this.mainMenuPanel !== 'play') {
            if (this.characters) this.characters.revertPreview();
            this._setMainMenuPanel('play');
            return;
          }
        }
      }
      if (this.wardrobe.isOpen()) return;

      if (e.code === 'KeyM' && !e.repeat) { this._toggleMute(); return; }
      if (e.code === 'KeyH' && !e.repeat) {
        queueMicrotask(() => this._syncMenuUI());
      }

      // Block gameplay/world hotkeys while Run Complete scorecard is displayed
      if (this.runFinished) return;

      // Keyboard navigation in Squirrel Select!
      if (this.uiScreen === 'MAIN_MENU' && this.mainMenuPanel === 'characters' && !e.repeat) {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          this.characters.cycleCharacter(-1);
          return;
        }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          this.characters.cycleCharacter(1);
          return;
        }
        if (e.code === 'Enter') {
          const prev = this.characters.getPreview();
          if (prev && this.characters.isUnlocked(prev)) {
            if (this._sessionPreserved && this._hasStartedOnce) {
              this._enterPlaySession();
            } else {
              this._dropIn(this.scoreAttackMode);
            }
          }
          return;
        }
      }

      const canMutateSession =
        this.uiScreen === 'PLAYING' ||
        (this.uiScreen === 'MAIN_MENU' && !this._sessionPreserved);

      if (e.code === 'KeyL' && !e.repeat) { this._applyLightingMood(this.moodIndex + 1); return; }
      if (e.code === 'KeyK' && !e.repeat) { this._cycleGraphicsStyle(); return; }
      if (e.code === 'KeyG' && !e.repeat && canMutateSession) {
        this._startMode(!this.scoreAttackMode, this.gameActive);
        return;
      }
      if (e.code === 'KeyT' && !e.repeat && canMutateSession) { this.cyclePark(); return; }
      if (e.code === 'Tab' && !e.repeat && this.uiScreen === 'PLAYING') {
        e.preventDefault();
        this.hud.toggleChecklist();
        return;
      }
      if (e.code === 'KeyP' && !e.repeat) { this.togglePhotoMode(); return; }

      if (this.photoMode) {
        if ((e.code === 'KeyF' || e.code === 'Enter') && !e.repeat) {
          this.captureScreenshot();
          return;
        }
        if (e.code === 'KeyZ' && !e.repeat) {
          this.cycleToonPreset();
          return;
        }
        if (e.code === 'KeyR' && !e.repeat) {
          this._photoPanOffset.set(0, 0, 0);
          this._photoDutchRoll = 0;
          this.camZoomOffset = 0;
          this.juice.spawnComicText('CAMERA RESET', '#7ee8fa', 50, 22);
          return;
        }
        this._setPhotoKey(e.code, true);
        return;
      }

      if (e.code === 'KeyV' && !e.repeat) { this._toggleFirstPerson(); return; }
      if (e.code === 'Backspace' && !e.repeat && this.gameActive) {
        this._quickRespawnToPlaza();
        return;
      }

      if (this.gameActive) {
        if (!this.pointerLocked && !this.mobile.enabled && !e.repeat) {
          this._requestCanvasPointerLock();
        }
        this.squirrel.onKeyDown(e.code);
      }
    });

    this._on(window, 'keyup', (e) => {
      if (this.photoMode) {
        this._setPhotoKey(e.code, false);
      }
      this.squirrel.onKeyUp(e.code);
    });

    this._on(window, 'resize', () => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this._maxDpr));
      this.renderer.setSize(w, h);
      if (this.composer) this.composer.resize(w, h);
      this.juice.resize();
    });
  }

  _clampThirdPersonCamera(desiredPos, anchor) {
    const bounds = this._getWorldBounds(1.4);
    desiredPos.x = THREE.MathUtils.clamp(desiredPos.x, bounds.minX, bounds.maxX);
    desiredPos.z = THREE.MathUtils.clamp(desiredPos.z, bounds.minZ, bounds.maxZ);

    const minCamY = this._getTerrainY(desiredPos.x, desiredPos.z) + 0.7;
    if (desiredPos.y < minCamY) desiredPos.y = minCamY;

    const boxes = this.world.boxes;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const topY = b.y + b.hy;
      const botY = b.y - b.hy;
      if (desiredPos.y >= topY + 0.45 || desiredPos.y <= botY - 0.2) continue;

      const dx = desiredPos.x - b.x;
      const dz = desiredPos.z - b.z;
      const maxSpan = b.hx + b.hz + 0.5;
      if (Math.abs(dx) > maxSpan || Math.abs(dz) > maxSpan) continue;

      const cos = b.cos !== undefined ? b.cos : 1;
      const sin = b.sin !== undefined ? b.sin : 0;
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      const rx = b.hx + 0.45;
      const rz = b.hz + 0.45;

      if (Math.abs(lx) < rx && Math.abs(lz) < rz) {
        if (topY - desiredPos.y < 1.8) {
          desiredPos.y = topY + 0.55;
        } else {
          desiredPos.lerp(anchor, 0.42);
        }
      }
    }
  }

  _updatePhotoControls(dt) {
    const pk = this._photoKeys;
    const moveZ = (pk.forward ? 1 : 0) - (pk.backward ? 1 : 0);
    const moveX = (pk.right ? 1 : 0) - (pk.left ? 1 : 0);
    const moveY = (pk.up ? 1 : 0) - (pk.down ? 1 : 0);
    const tilt = (pk.tiltR ? 1 : 0) - (pk.tiltL ? 1 : 0);

    if (moveZ !== 0 || moveX !== 0 || moveY !== 0) {
      this._camFwd.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
      this._camRight.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
      this._photoPanOffset.addScaledVector(this._camFwd, moveZ * ENGINE_CONFIG.photoPanSpeed * dt);
      this._photoPanOffset.addScaledVector(this._camRight, moveX * ENGINE_CONFIG.photoPanSpeed * dt);
      this._photoPanOffset.y += moveY * ENGINE_CONFIG.photoPanSpeed * 0.75 * dt;

      const maxD = ENGINE_CONFIG.photoMaxPanDist;
      if (this._photoPanOffset.lengthSq() > maxD * maxD) {
        this._photoPanOffset.setLength(maxD);
      }

      const sqPos = this.squirrel.position;
      const bounds = this._getWorldBounds(2.0);
      const absX = sqPos.x + this._photoPanOffset.x;
      const absZ = sqPos.z + this._photoPanOffset.z;
      if (absX > bounds.maxX) this._photoPanOffset.x = bounds.maxX - sqPos.x;
      else if (absX < bounds.minX) this._photoPanOffset.x = bounds.minX - sqPos.x;
      if (absZ > bounds.maxZ) this._photoPanOffset.z = bounds.maxZ - sqPos.z;
      else if (absZ < bounds.minZ) this._photoPanOffset.z = bounds.minZ - sqPos.z;

      const clampedX = sqPos.x + this._photoPanOffset.x;
      const clampedZ = sqPos.z + this._photoPanOffset.z;
      const baseAnchorY = sqPos.y + 1.15 * this.squirrel.getKaijuScale();
      const minOffY = (this._getTerrainY(clampedX, clampedZ) + 0.5) - baseAnchorY;
      if (this._photoPanOffset.y < minOffY) this._photoPanOffset.y = minOffY;
    }

    if (tilt !== 0) {
      this._photoDutchRoll = THREE.MathUtils.clamp(this._photoDutchRoll + tilt * 1.15 * dt, -0.55, 0.55);
    }
  }

  _updateFlowCamera(dt) {
    const sqPos = this.squirrel.position;
    const speed = this.squirrel.velocity.length();
    const kaijuScale = this.squirrel.getKaijuScale();

    if (this._dropInTimer > 0) {
      this._dropInTimer = Math.max(0, this._dropInTimer - dt);
    }

    // 1. Dedicated Frontend Showcase Cameras (Splash Orbit, Main Menu Hero, Character Turntable!)
    if (this.uiScreen === 'SPLASH') {
      this.camYaw += dt * 0.22;
      const orbit = this.world && this.world.splashOrbit;
      const orbitR = (orbit && Number.isFinite(orbit.radius)) ? orbit.radius : 26.0;
      const centerX = (orbit && orbit.center) ? orbit.center.x : 0;
      const centerY = (orbit && orbit.center) ? orbit.center.y : 4.5;
      const centerZ = (orbit && orbit.center) ? orbit.center.z : 0;
      const orbitH = (orbit && Number.isFinite(orbit.height)) ? orbit.height : 10.5;

      this._camAnchor.set(centerX, centerY, centerZ);
      this._camDesired.set(
        centerX + Math.sin(this.camYaw) * orbitR,
        orbitH + Math.sin(this.camYaw * 0.6) * 2.0,
        centerZ + Math.cos(this.camYaw) * orbitR
      );
      this.camCurrentPos.lerp(this._camDesired, 1 - Math.exp(-3.5 * dt));
      this.camLookTarget.lerp(this._camAnchor, 1 - Math.exp(-4.5 * dt));
      this.camFov += (62 - this.camFov) * Math.min(1, dt * 6);
      if (Math.abs(this.camera.fov - this.camFov) > 0.05) {
        this.camera.fov = this.camFov;
        this.camera.updateProjectionMatrix();
      }
      this.camera.position.copy(this.camCurrentPos);
      this.camera.lookAt(this.camLookTarget);
      this._updateSunAndStorm(dt, sqPos);
      return;
    }

    if (this.uiScreen === 'MAIN_MENU') {
      const inCharSelect = this.mainMenuPanel === 'characters';
      if (inCharSelect) {
        if (!this._turntableDragging && this._turntableTouchId === null) {
          this._turntableYaw += dt * 0.42;
        }
        this.squirrel.facingYaw = this._turntableYaw;

        // Close-up hero portrait in front of the squirrel (center showcase window!)
        const dist = 2.45 * (kaijuScale > 1 ? 1.55 : 1.0);
        this._camAnchor.set(sqPos.x, sqPos.y + 0.56 * kaijuScale, sqPos.z);
        this._camDesired.set(sqPos.x + 0.12, sqPos.y + 0.92 * kaijuScale, sqPos.z + dist);
        this.camFov += (48 - this.camFov) * Math.min(1, dt * 7);
      } else {
        this.camYaw += dt * 0.12;
        const dist = 5.4 * (kaijuScale > 1 ? 1.45 : 1.0);
        this._camAnchor.set(sqPos.x, sqPos.y + 1.0 * kaijuScale, sqPos.z);
        this._camDesired.set(
          sqPos.x + Math.sin(this.camYaw) * dist,
          sqPos.y + 2.55 * kaijuScale,
          sqPos.z + Math.cos(this.camYaw) * dist
        );
        this.camFov += (60 - this.camFov) * Math.min(1, dt * 6);
      }

      this._clampThirdPersonCamera(this._camDesired, this._camAnchor);

      if (Math.abs(this.camera.fov - this.camFov) > 0.05) {
        this.camera.fov = this.camFov;
        this.camera.updateProjectionMatrix();
      }
      this.camCurrentPos.lerp(this._camDesired, 1 - Math.exp(-7.5 * dt));
      this.camLookTarget.lerp(this._camAnchor, 1 - Math.exp(-9.0 * dt));
      this.camera.position.copy(this.camCurrentPos);
      this.camera.lookAt(this.camLookTarget);
      this._updateSunAndStorm(dt, sqPos);
      return;
    }

    // 2. Active Gameplay / Photo Mode / Pause Camera
    if (
      this.gameActive &&
      !this.mobile.enabled &&
      !this.pointerLocked &&
      !this.wardrobe.isOpen() &&
      !this.runFinished &&
      !this._mouseOverUi &&
      this._lastMouseX !== null &&
      this._lastMouseY !== null
    ) {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const edgeZone = THREE.MathUtils.clamp(vw * 0.06, 24, 64);
      if (this._lastMouseY > 84 && this._lastMouseY < vh - 68) {
        if (this._lastMouseX < edgeZone) {
          const ramp = 1 - (this._lastMouseX / edgeZone);
          this.camYaw += ramp * 2.35 * dt;
          this._manualLookIdleTime = 0;
        } else if (this._lastMouseX > vw - edgeZone) {
          const ramp = (this._lastMouseX - (vw - edgeZone)) / edgeZone;
          this.camYaw -= ramp * 2.35 * dt;
          this._manualLookIdleTime = 0;
        }
      }
    }

    if (this.photoMode) {
      this._updatePhotoControls(dt);
    } else if (this.gameActive) {
      this._manualLookIdleTime += dt;
      const autoState = this.squirrel.state === 'GRIND' || this.squirrel.state === 'GLIDE';
      if (autoState && speed > 6.5 && this._manualLookIdleTime > ENGINE_CONFIG.autoFollowDelay) {
        const travelYaw = this.squirrel.facingYaw + Math.PI;
        let diff = travelYaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * Math.min(1, dt * 1.15);
        this.camPitch += (0.24 - this.camPitch) * Math.min(1, dt * 0.85);
      }
    }

    const specialFovKick = this.tricks.isSpecialActive() ? 4.0 : 0;
    const baseFov = this.isFirstPerson ? 80 : 65;
    const maxFov = this.isFirstPerson ? 110 : 98;
    const targetFov = this.photoMode
      ? 58
      : THREE.MathUtils.clamp(baseFov + speed * 1.2 + specialFovKick, baseFov, maxFov);
    this.camFov += (targetFov - this.camFov) * Math.min(1, dt * 8.0);
    if (Math.abs(this.camera.fov - this.camFov) > 0.05) {
      this.camera.fov = this.camFov;
      this.camera.updateProjectionMatrix();
    }

    const rollSmooth = 1 - Math.exp(-9.0 * dt);
    const rollMultiplier = this.isFirstPerson ? 1.55 : 1.0;
    const desiredRoll = this.photoMode ? this._photoDutchRoll : this.squirrel.targetCameraRoll * rollMultiplier;
    this.camRoll += (desiredRoll - this.camRoll) * rollSmooth;

    if (this.isFirstPerson) {
      const bob = (this.squirrel.grounded && speed > 1.5)
        ? Math.sin(this.squirrel.gaitPhase * 2) * Math.min(0.06, speed * 0.004)
        : 0;

      this.camera.position.set(
        sqPos.x + this.juice.shakeOffset.x * 0.5,
        sqPos.y + 0.68 * kaijuScale + bob + this.juice.shakeOffset.y * 0.5,
        sqPos.z + this.juice.shakeOffset.z * 0.5
      );

      let trickPitch = 0;
      let trickRoll = 0;
      let trickYaw = 0;
      const trick = this.tricks.activeTrick;
      if (trick && this.squirrel.state !== 'RAGDOLL') {
        const p = THREE.MathUtils.clamp(trick.elapsed / trick.duration, 0, 1);
        const spin = p * Math.PI * 2;
        if (trick.type === 'FRONTFLIP') trickPitch = -spin;
        else if (trick.type === 'BARRELROLL') trickRoll = -spin;
        else if (trick.type === 'TAILWHIP') trickYaw = spin;
        else if (trick.type === 'VORTEX900') { trickYaw = p * Math.PI * 5; trickRoll = spin; }
      }

      if (this.squirrel.state === 'RAGDOLL') {
        this.camera.quaternion.copy(this.squirrel.ragdollQuat);
      } else {
        this._camEuler.set(-this.camPitch + trickPitch, this.camYaw + trickYaw, this.camRoll + trickRoll, 'YXZ');
        this.camera.quaternion.setFromEuler(this._camEuler);
      }

      this.juice.updateFirstPersonPaws(dt, this.squirrel.state, speed, this.squirrel.balance);
    } else {
      const climbType = this.squirrel.climbTree && this.squirrel.climbTree.type;
      const climbingGiantLandmark =
        this.squirrel.state === 'CLIMB' &&
        (climbType === 'tannenbaum' || climbType === 'neptune' || climbType === 'lighthouse');

      const stateDist = this.photoMode
        ? 5.2
        : (climbingGiantLandmark
          ? 8.8
          : (this.squirrel.state === 'GLIDE'
            ? 7.2
            : (this.squirrel.state === 'GRIND' ? 6.5 : (this.squirrel.state === 'CLIMB' ? 6.6 : 5.8))));
      const baseDist = stateDist * (kaijuScale > 1 ? 1.42 : 1.0);
      const speedPull = this.photoMode ? 0 : Math.min(1.8, speed * 0.065);
      const armDist = Math.max(2.4, baseDist + speedPull + this.camZoomOffset);

      this._camAnchor.set(sqPos.x, sqPos.y + 1.15 * kaijuScale, sqPos.z);
      if (this.photoMode) {
        this._camAnchor.add(this._photoPanOffset);
      } else {
        this._camAnchor.addScaledVector(this.squirrel.velocity, 0.032);
      }

      const cosP = Math.cos(this.camPitch);
      const sinP = Math.sin(this.camPitch);
      this._camDesired.set(
        this._camAnchor.x + Math.sin(this.camYaw) * cosP * armDist,
        this._camAnchor.y + sinP * armDist + 0.35,
        this._camAnchor.z + Math.cos(this.camYaw) * cosP * armDist
      );

      this._clampThirdPersonCamera(this._camDesired, this._camAnchor);

      // Smooth THPS Drop-In swoop right after clicking DROP IN!
      const fastVertical = !this.photoMode && Math.abs(this.squirrel.velocity.y) > 16;
      const posRate = this._dropInTimer > 0 ? 6.2 : (this.photoMode ? 16.0 : (fastVertical ? 15.5 : 12.5));
      const posLerp = 1 - Math.exp(-posRate * dt);
      const lookLerp = 1 - Math.exp(-16.0 * dt);
      this.camCurrentPos.lerp(this._camDesired, posLerp);
      this.camLookTarget.lerp(this._camAnchor, lookLerp);

      this.camera.position.copy(this.camCurrentPos);
      if (!this.photoMode) this.camera.position.add(this.juice.shakeOffset);
      this.camera.lookAt(this.camLookTarget);
      this.camera.rotateZ(this.camRoll);
    }

    this._updateSunAndStorm(dt, sqPos);
  }

  _updateSunAndStorm(dt, sqPos) {
    // Texel-snapped sun shadow follow (tracks terrain elevation across hills, cliffs & gorges!)
    const texelSize = (ENGINE_CONFIG.shadowExtent * 2) / this._shadowMapSize;
    const snapX = Math.round(sqPos.x / texelSize) * texelSize;
    const snapZ = Math.round(sqPos.z / texelSize) * texelSize;
    const snapY = Math.round(this._getTerrainY(snapX, snapZ) / texelSize) * texelSize;
    this.sun.target.position.set(snapX, snapY, snapZ);
    this.sun.position.set(snapX + this.sunOffset.x, snapY + this.sunOffset.y, snapZ + this.sunOffset.z);

    // Storm lightning illumination & sky pulse (only active on true storm moods)
    const mood = this.lightingMoods[this.moodIndex];
    if (mood && mood.storm) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 5.5 + Math.random() * 8.0;
        this._lightningFlash = 1.0;
        this.sun.intensity = 3.4;
      } else {
        this.sun.intensity += (mood.sunInt - this.sun.intensity) * Math.min(1, dt * 8);
      }

      if (this._lightningFlash > 0.005) {
        this._lightningFlash *= Math.exp(-9.0 * dt);
        this._skyColor.setHex(mood.sky).lerp(this._flashSkyColor, this._lightningFlash * 0.45);
        this._sceneFog.color.setHex(mood.fog).lerp(this._flashSkyColor, this._lightningFlash * 0.35);
      } else if (this._lightningFlash !== 0) {
        this._lightningFlash = 0;
        this._skyColor.setHex(mood.sky);
        this._sceneFog.color.setHex(mood.fog);
      }
    }
  }

  _animate() {
    if (this._disposed) return;
    this._rafId = requestAnimationFrame(this._boundAnimate);

    // Pause GPU work cleanly while browser tab is hidden
    if (document.hidden) return;

    const rawDt = Math.min(this.clock.getDelta(), 0.05);
    if (rawDt > 0.0001) {
      this._fpsSmooth += ((1 / rawDt) - this._fpsSmooth) * 0.08;
    }

    const inHitStop = this.juice.consumeHitStop(rawDt);
    const simRunning = !inHitStop && !this.runFinished && !this.wardrobe.isOpen() && this.gameActive && !this.photoMode;
    const simDt = rawDt * this.timeScale;

    if (simRunning) {
      if (this.scoreAttackMode) {
        this.scoreAttackTime -= rawDt;
        this.hud.updateTimer(this.scoreAttackTime);

        const secLeft = Math.ceil(this.scoreAttackTime);
        if (secLeft !== this._lastCountdownSec && COUNTDOWN_MARKS.has(secLeft)) {
          this._lastCountdownSec = secLeft;
          if (typeof this.sound.playCountdownTick === 'function') {
            this.sound.playCountdownTick(secLeft <= 3);
          } else {
            this.sound.playJump(secLeft <= 3 ? 1.45 : 1.15);
          }
          this.juice.spawnComicText(
            secLeft === 10 ? '10 SECONDS!!' : `${secLeft}!!`,
            secLeft <= 3 ? '#ff2e63' : '#fff35c',
            50,
            28
          );
        }

        if (this.scoreAttackTime <= 0) {
          this.scoreAttackTime = 0;
          this.hud.updateTimer(0);
          this._finishScoreAttack();
        }
      }

      if (!this.runFinished) {
        // Deterministic frame simulation pipeline:
        // 1. Squirrel kinematics & collisions
        // 2. Modular expansions (Backyard, Christmas Town, Neptune Boardwalk, or custom parks)
        // 3. Trick engine, Runner's Vision splines, continuous audio, rig visuals & world FX
        this.squirrel.update(simDt, this.camYaw);
        this.expansions.update(simDt);
        this.tricks.update(simDt, this.squirrel.state, this.squirrel.grounded);
        const sqSpeed = this.squirrel.velocity.length();
        this.splines.update(simDt, this.squirrel.position, sqSpeed, this.squirrel.state);
        this.sound.updateContinuous(
          simDt,
          sqSpeed,
          this.squirrel.state,
          this.squirrel.activeSpline ? this.squirrel.activeSpline.type : null
        );
        this.squirrel.syncVisuals(simDt);
        this.world.update(simDt);
        this.bus.flush();

        this.progressSyncTimer += rawDt;
        if (this.progressSyncTimer >= ENGINE_CONFIG.progressSyncInterval) {
          this.progressSyncTimer = 0;
          const completedGoals = this.expansions.getCompletedGoalCount();
          const totalGoals = this.expansions.getGoals().length;
          this.wardrobe.syncProgress(this.world.collectedAcorns, completedGoals, (msg) => {
            this.juice.spawnComicText(msg, '#ffd700', 50, 26);
            this.sound.playGoalFanfare();
          }, totalGoals);
          this._syncCharacterUnlocks();
        }
      }
    } else if (!this.photoMode && !inHitStop) {
      const inShowcase = this.uiScreen === 'SPLASH' || this.uiScreen === 'MAIN_MENU';
      const wardrobeOpen = Boolean(this.wardrobe && this.wardrobe.isOpen());

      if (inShowcase) {
        // Keep ambient park scenery, coasters, gondolas & squirrel turntable alive on Splash / Main Menu!
        this.world.update(rawDt);
        if (this.splines) {
          this.splines.update(rawDt, this.squirrel.position, 0, 'IDLE');
        }
        this.squirrel.syncVisuals(rawDt);
      } else if (wardrobeOpen) {
        // Allow live hat/Kaiju/Mega-Tail previews inside Wardrobe without decaying paused trick poses
        this.squirrel.syncVisuals(rawDt);
      }

      this.sound.updateContinuous(rawDt, 0, 'IDLE', null);
    }

    const speedMph = (this.photoMode || !simRunning) ? 0 : this.squirrel.getSpeedMph();
    this.juice.update(rawDt, this.squirrel.position, speedMph);
    this._updateFlowCamera(rawDt);

    const wallRatio = this.squirrel.state === 'WALLRUN'
      ? 1 - (this.squirrel.wallTimer / this.squirrel.wallMaxTime)
      : 0;
    const trickState = this.tricks.getHudState();

    this.hud.update(
      rawDt,
      this.squirrel.state,
      speedMph,
      wallRatio,
      this.squirrel.getBalanceInfo(),
      trickState,
      this.expansions.getHeatInfo()
    );

    this.mobile.update(this.squirrel.state, trickState);

    this.compass.update(
      this.camYaw,
      this.squirrel.position,
      this.expansions.getCompassTargets(),
      this.world.acorns,
      this.scoreAttackMode
    );

    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;

    this._setPhotoViewportClean(false);

    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }

    for (let i = 0; i < this._cleanupFns.length; i++) {
      this._cleanupFns[i]();
    }
    this._cleanupFns.length = 0;

    if (this._unsubScore) {
      this._unsubScore();
      this._unsubScore = null;
    }

    if (this.expansions && typeof this.expansions.disposeAll === 'function') this.expansions.disposeAll();
    if (this.squirrel && typeof this.squirrel.dispose === 'function') this.squirrel.dispose();
    if (this.tricks && typeof this.tricks.dispose === 'function') this.tricks.dispose();
    if (this.splines && typeof this.splines.dispose === 'function') this.splines.dispose();
    if (this.world && typeof this.world.dispose === 'function') this.world.dispose();
    if (this.juice && typeof this.juice.dispose === 'function') this.juice.dispose();
    if (this.mobile && typeof this.mobile.dispose === 'function') this.mobile.dispose();
    if (this.characters && typeof this.characters.dispose === 'function') this.characters.dispose();
    if (this.wardrobe && typeof this.wardrobe.dispose === 'function') this.wardrobe.dispose();
    if (this.compass && typeof this.compass.dispose === 'function') this.compass.dispose();
    if (this.hud && typeof this.hud.dispose === 'function') this.hud.dispose();
    if (this.sound && typeof this.sound.dispose === 'function') this.sound.dispose();
    if (this.bus && typeof this.bus.clear === 'function') this.bus.clear();
    if (this.composer && typeof this.composer.dispose === 'function') this.composer.dispose();
    if (this.styleKit && typeof this.styleKit.dispose === 'function') this.styleKit.dispose();

    this._parks.clear();

    for (const light of [this.hemiLight, this.sun, this.sun && this.sun.target, this.rimLight]) {
      if (light) this.scene.remove(light);
    }

    if (this.sunDisc) {
      this.scene.remove(this.sunDisc);
      if (this.sunDisc.geometry) this.sunDisc.geometry.dispose();
      if (this.sunDiscMat) this.sunDiscMat.dispose();
    }

    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement && this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
    }
  }
}
