import * as THREE from 'three';
import { GameBus } from './GameBus.js';
import { ExpansionManager } from './ExpansionManager.js';
import { SoundEngine } from './SoundEngine.js';
import { HUD } from './HUD.js';
import { CompassHUD } from './CompassHUD.js';
import { WardrobeSystem } from './WardrobeSystem.js';
import { MobileControls } from './MobileControls.js';
import { CanopyWorld } from './CanopyWorld.js';
import { SplineNetwork } from './SplineNetwork.js';
import { ChaosProps } from './ChaosProps.js';
import { DramaDirector } from './DramaDirector.js';
import { BackyardEvents } from './BackyardEvents.js';
import { TrickEngine } from './TrickEngine.js';
import { SquirrelController } from './SquirrelController.js';
import { JuiceFX } from './JuiceFX.js';

const HIGHSCORE_KEY = 'tailspin_highscore_v1';

const LIGHTING_MOODS = [
  {
    name: '☀️ MORNING',
    sky: 0x76ceff,
    fog: 0xa4e0ff,
    fogDensity: 0.0026,
    hemiSky: 0xbbeeff,
    hemiGround: 0x5ca844,
    hemiInt: 0.88,
    sunColor: 0xfff5dc,
    sunInt: 1.85,
    sunOffset: new THREE.Vector3(36, 56, 28),
    sunDiscColor: 0xfff3b0,
    sunDiscPos: new THREE.Vector3(110, 130, 85),
    exposure: 1.08,
    storm: false
  },
  {
    name: '🌅 SUNSET',
    sky: 0xff8c5a,
    fog: 0xffb17a,
    fogDensity: 0.0034,
    hemiSky: 0xffb38a,
    hemiGround: 0x6b4a6e,
    hemiInt: 0.92,
    sunColor: 0xffae52,
    sunInt: 2.25,
    sunOffset: new THREE.Vector3(62, 24, -36),
    sunDiscColor: 0xffcc66,
    sunDiscPos: new THREE.Vector3(155, 48, -95),
    exposure: 1.12,
    storm: false
  },
  {
    name: '⛈️ STORM',
    sky: 0x304254,
    fog: 0x3e5266,
    fogDensity: 0.0046,
    hemiSky: 0x89a9c7,
    hemiGround: 0x2a4538,
    hemiInt: 0.72,
    sunColor: 0xcce2ff,
    sunInt: 1.05,
    sunOffset: new THREE.Vector3(-28, 48, 30),
    sunDiscColor: 0x9ab4cc,
    sunDiscPos: new THREE.Vector3(-85, 115, 95),
    exposure: 0.96,
    storm: true
  }
];

export class GameEngine {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.clock = new THREE.Clock();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.08, 360);
    this.camYaw = 0;
    this.camPitch = 0.25;
    this.camCurrentPos = new THREE.Vector3(0, 5, 29);
    this.camLookTarget = new THREE.Vector3(0, 1.4, 22);
    this.camRoll = 0;
    this.camFov = 66;
    this.isFirstPerson = false;
    this.pointerLocked = false;
    this.gameActive = false; // Tracks active gameplay cleanly on both desktop & touch devices!
    this.mouseDragging = false;

    this.moodIndex = 0;
    this.lightningTimer = 4.0;
    this.scoreAttackMode = false;
    this.scoreAttackTime = 120.0;
    this.runFinished = false;
    this.highScore = this._loadHighScore();
    this.progressSyncTimer = 0;

    this._setupLighting();

    // Event Bus & Core Systems
    this.bus = new GameBus();
    this.sound = new SoundEngine();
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

    // Modular Expansion Registry
    this.expansions = new ExpansionManager(this.ctx);
    this.chaosProps = this.expansions.register('chaosProps', new ChaosProps());
    this.drama = this.expansions.register('drama', new DramaDirector());
    this.backyardEvents = this.expansions.register('backyardEvents', new BackyardEvents());

    this.wardrobe = new WardrobeSystem(
      (equipped, mutators) => {
        this.bus.emit('wardrobe:changed', { equipped, mutators });
      },
      () => {
        if (!this.runFinished) this._enterPlaySession();
      }
    );

    // Multi-Touch Mobile Controls
    this.mobile = new MobileControls(this);

    // Apply initial saved wardrobe & mutators via GameBus
    this.bus.emit('wardrobe:changed', {
      equipped: this.wardrobe.getEquipped(),
      mutators: this.wardrobe.getMutators()
    });

    this.bus.on('score:changed', ({ totalScore }) => {
      if (totalScore > this.highScore) {
        this.highScore = Math.round(totalScore);
        this._saveHighScore(this.highScore);
        this.hud.setHighScore(this.highScore);
      }
    });

    this.hud.setAcornCount(0, this.world.acorns.length);
    this.hud.setHighScore(this.highScore);
    this._applyLightingMood(0);

    this._bindEvents();
    this._animate();
  }

  applyLookDelta(dx, dy) {
    const sensitivity = 0.0023;
    this.camYaw -= dx * sensitivity;
    const minPitch = this.isFirstPerson ? -1.1 : -0.55;
    const maxPitch = this.isFirstPerson ? 1.05 : 1.18;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sensitivity, minPitch, maxPitch);
  }

  _loadHighScore() {
    try {
      return Number(localStorage.getItem(HIGHSCORE_KEY)) || 0;
    } catch {
      return 0;
    }
  }

  _saveHighScore(val) {
    try {
      localStorage.setItem(HIGHSCORE_KEY, String(Math.round(val)));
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
    this.sun.shadow.mapSize.width = 2048;
    this.sun.shadow.mapSize.height = 2048;
    this.sun.shadow.camera.near = 5;
    this.sun.shadow.camera.far = 165;
    const d = 56;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.sunDiscMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
    this.sunDisc = new THREE.Mesh(new THREE.IcosahedronGeometry(6.5, 1), this.sunDiscMat);
    this.sunDisc.position.set(110, 130, 85);
    this.scene.add(this.sunDisc);
  }

  _applyLightingMood(idx) {
    this.moodIndex = idx % LIGHTING_MOODS.length;
    const m = LIGHTING_MOODS[this.moodIndex];

    this.scene.background = new THREE.Color(m.sky);
    this.scene.fog = new THREE.FogExp2(m.fog, m.fogDensity);
    this.hemiLight.color.setHex(m.hemiSky);
    this.hemiLight.groundColor.setHex(m.hemiGround);
    this.hemiLight.intensity = m.hemiInt;
    this.sun.color.setHex(m.sunColor);
    this.sun.intensity = m.sunInt;
    this.sunOffset.copy(m.sunOffset);
    this.sunDiscMat.color.setHex(m.sunDiscColor);
    this.sunDisc.position.copy(m.sunDiscPos);
    this.renderer.toneMappingExposure = m.exposure;

    this.juice.setStormMode(m.storm);
    this.hud.setLightingLabel(m.name);
  }

  _toggleFirstPerson() {
    this.isFirstPerson = !this.isFirstPerson;
    this.squirrel.setFirstPerson(this.isFirstPerson);
    this.juice.setFirstPersonVisible(this.isFirstPerson);
    this.hud.setCameraMode(this.isFirstPerson);
    this.camPitch = THREE.MathUtils.clamp(this.camPitch, -0.45, 0.65);
  }

  _toggleWardrobe() {
    this.sound.unlock();
    const completedGoals = this.expansions.getCompletedGoalCount();
    this.wardrobe.syncProgress(this.world.collectedAcorns, completedGoals);
    this.wardrobe.toggle();
    this.hud.setPointerLocked(this.gameActive || this.wardrobe.isOpen());
  }

  _quickRespawnToPlaza() {
    this.squirrel.resetPosition();
    this.squirrel.position.set(0, 2.2, 12.2);
    this.squirrel.velocity.set(0, -1.5, 0);
    this.camYaw = 0;
    this.camPitch = 0.24;
    this.camCurrentPos.set(0, 5.5, 19);
    this.camLookTarget.set(0, 1.5, 12.2);
    this.world.spawnParticles(this.squirrel.position, 14, 0x7ee8fa, 5.8, 0.45, 0.95);
    this.sound.playJump(1.38);
    this.juice.spawnComicText('RELOCATED!', '#7ee8fa', 50, 38);
  }

  _startMode(isScoreAttack) {
    this.wardrobe.close(false);
    this.scoreAttackMode = isScoreAttack;
    this.runFinished = false;
    this.hud.hideRunComplete();
    this.hud.setGameMode(isScoreAttack);

    if (isScoreAttack) {
      this.scoreAttackTime = 120.0;
      this.hud.updateTimer(this.scoreAttackTime);
      this.tricks.resetRun();
      this.squirrel.resetPosition();
      this.world.resetAcorns();
      this.hud.setAcornCount(0, this.world.acorns.length);
      this.expansions.resetAll({ mode: 'scoreAttack' });
      this.camYaw = 0;
      this.camPitch = 0.22;
      this.camCurrentPos.set(0, 5, 29);
      this.camLookTarget.set(0, 1.4, 22);
      this.juice.spawnComicText('2:00 GO!!', '#7ee8fa', 50, 40);
    }
    this._enterPlaySession();
  }

  _finishScoreAttack() {
    this.runFinished = true;
    this.gameActive = false;
    this.tricks.bankCombo();
    const finalScore = this.tricks.totalScore;
    let isNewRecord = false;
    if (finalScore > this.highScore) {
      this.highScore = Math.round(finalScore);
      this._saveHighScore(this.highScore);
      this.hud.setHighScore(this.highScore);
      isNewRecord = true;
    }
    if (document.pointerLockElement) document.exitPointerLock();
    this.sound.playGoalFanfare();
    this.hud.showRunComplete(finalScore, this.highScore, isNewRecord);
  }

  _toggleMute() {
    this.sound.unlock();
    const muted = this.sound.toggleMute();
    this.hud.setMuted(muted);
  }

  _enterPlaySession() {
    this.sound.unlock();
    this.gameActive = true;

    // On touch/mobile devices, skip Pointer Lock and immediately enter gameplay!
    if (this.mobile.enabled) {
      this.hud.setPointerLocked(true);
      return;
    }

    if (this.renderer.domElement.requestPointerLock) {
      try {
        const p = this.renderer.domElement.requestPointerLock();
        if (p && p.catch) p.catch(() => this.hud.setPointerLocked(true));
      } catch {
        this.hud.setPointerLocked(true);
      }
    } else {
      this.hud.setPointerLocked(true);
    }
  }

  _bindEvents() {
    const muteBtn = document.getElementById('mute-btn');
    const camBtn = document.getElementById('cam-btn');
    const lightBtn = document.getElementById('light-btn');
    const modeBtn = document.getElementById('mode-btn');
    const wardrobeBtn = document.getElementById('wardrobe-btn');
    const startWardrobeBtn = document.getElementById('btn-open-wardrobe');
    const checklistBtn = document.getElementById('checklist-toggle');

    const btnPlayFree = document.getElementById('btn-play-freeroam');
    const btnPlayAttack = document.getElementById('btn-play-attack');
    const btnRunAgain = document.getElementById('btn-run-again');
    const btnRunFree = document.getElementById('btn-run-freeroam');

    muteBtn.addEventListener('click', (e) => { e.stopPropagation(); this._toggleMute(); });
    camBtn.addEventListener('click', (e) => { e.stopPropagation(); this._toggleFirstPerson(); });
    lightBtn.addEventListener('click', (e) => { e.stopPropagation(); this._applyLightingMood(this.moodIndex + 1); });
    modeBtn.addEventListener('click', (e) => { e.stopPropagation(); this._startMode(!this.scoreAttackMode); });
    wardrobeBtn.addEventListener('click', (e) => { e.stopPropagation(); this._toggleWardrobe(); });
    startWardrobeBtn.addEventListener('click', (e) => { e.stopPropagation(); this._toggleWardrobe(); });
    checklistBtn.addEventListener('click', (e) => { e.stopPropagation(); this.hud.toggleChecklist(); });

    btnPlayFree.addEventListener('click', (e) => { e.stopPropagation(); this._startMode(false); });
    btnPlayAttack.addEventListener('click', (e) => { e.stopPropagation(); this._startMode(true); });
    btnRunAgain.addEventListener('click', (e) => { e.stopPropagation(); this._startMode(true); });
    btnRunFree.addEventListener('click', (e) => { e.stopPropagation(); this._startMode(false); });

    this.renderer.domElement.addEventListener('click', () => {
      this.sound.unlock();
      if (!this.pointerLocked && !this.runFinished && !this.wardrobe.isOpen() && !this.mobile.enabled) {
        this._enterPlaySession();
      }
    });

    window.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
      if (!this.mobile.enabled) {
        this.gameActive = this.pointerLocked;
        this.hud.setPointerLocked(this.pointerLocked || this.wardrobe.isOpen());
      }
    });

    window.addEventListener('mousedown', (e) => {
      if (this.wardrobe.isOpen()) return;
      if (e.target && e.target.closest && e.target.closest('button, #checklist-panel, #start-overlay, #run-complete-modal, #wardrobe-modal, #mobile-controls')) {
        return;
      }
      if (this.pointerLocked) {
        if (e.button === 0 || e.button === 2) this.squirrel.onMouseTrick(e.button);
      } else {
        if (e.button === 0) this.mouseDragging = true;
        if (e.button === 2) this.squirrel.onMouseTrick(2);
      }
    });

    window.addEventListener('mouseup', () => {
      this.mouseDragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.wardrobe.isOpen()) return;
      if (!this.pointerLocked && !this.mouseDragging) return;
      this.applyLookDelta(e.movementX, e.movementY);
    });

    window.addEventListener('keydown', (e) => {
      if (['Space', 'Tab', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'KeyU' && !e.repeat) { this._toggleWardrobe(); return; }
      if (e.code === 'Escape' && this.wardrobe.isOpen()) {
        this.wardrobe.close(false);
        this.hud.setPointerLocked(this.gameActive);
        return;
      }
      if (this.wardrobe.isOpen()) return;

      if (e.code === 'KeyM' && !e.repeat) { this._toggleMute(); return; }
      if (e.code === 'KeyV' && !e.repeat) { this._toggleFirstPerson(); return; }
      if (e.code === 'KeyL' && !e.repeat) { this._applyLightingMood(this.moodIndex + 1); return; }
      if (e.code === 'KeyG' && !e.repeat) { this._startMode(!this.scoreAttackMode); return; }
      if (e.code === 'Tab' && !e.repeat)  { this.hud.toggleChecklist(); return; }
      if (e.code === 'Backspace' && !e.repeat && !this.runFinished) {
        this._quickRespawnToPlaza();
        return;
      }

      if (!this.runFinished) {
        this.squirrel.onKeyDown(e.code);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.squirrel.onKeyUp(e.code);
    });

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.juice.resize();
    });
  }

  _updateFlowCamera(dt) {
    const sqPos = this.squirrel.position;
    const speed = this.squirrel.velocity.length();
    const kaijuScale = this.squirrel.getKaijuScale();

    const baseFov = this.isFirstPerson ? 80 : 65;
    const maxFov = this.isFirstPerson ? 108 : 95;
    const targetFov = THREE.MathUtils.clamp(baseFov + speed * 1.2, baseFov, maxFov);
    this.camFov += (targetFov - this.camFov) * Math.min(1, dt * 8.0);
    if (Math.abs(this.camera.fov - this.camFov) > 0.05) {
      this.camera.fov = this.camFov;
      this.camera.updateProjectionMatrix();
    }

    const rollSmooth = 1 - Math.exp(-9.0 * dt);
    const rollMultiplier = this.isFirstPerson ? 1.55 : 1.0;
    this.camRoll += (this.squirrel.targetCameraRoll * rollMultiplier - this.camRoll) * rollSmooth;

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
        const euler = new THREE.Euler(-this.camPitch + trickPitch, this.camYaw + trickYaw, this.camRoll + trickRoll, 'YXZ');
        this.camera.quaternion.setFromEuler(euler);
      }

      this.juice.updateFirstPersonPaws(dt, this.squirrel.state, speed, this.squirrel.balance);
    } else {
      const baseDist = (this.squirrel.state === 'GLIDE'
        ? 7.2
        : (this.squirrel.state === 'GRIND' ? 6.5 : (this.squirrel.state === 'CLIMB' ? 6.6 : 5.8)))
        * (kaijuScale > 1 ? 1.42 : 1.0);
      const armDist = baseDist + Math.min(1.8, speed * 0.065);

      const anchor = new THREE.Vector3(sqPos.x, sqPos.y + 1.15 * kaijuScale, sqPos.z);
      anchor.addScaledVector(this.squirrel.velocity, 0.032);

      const cosP = Math.cos(this.camPitch);
      const sinP = Math.sin(this.camPitch);
      const desiredPos = new THREE.Vector3(
        anchor.x + Math.sin(this.camYaw) * cosP * armDist,
        anchor.y + sinP * armDist + 0.35,
        anchor.z + Math.cos(this.camYaw) * cosP * armDist
      );

      if (desiredPos.y < 0.7) desiredPos.y = 0.7;

      this.camCurrentPos.lerp(desiredPos, 1 - Math.exp(-12.5 * dt));
      this.camLookTarget.lerp(anchor, 1 - Math.exp(-16.0 * dt));

      this.camera.position.copy(this.camCurrentPos).add(this.juice.shakeOffset);
      this.camera.lookAt(this.camLookTarget);
      this.camera.rotateZ(this.camRoll);
    }

    this.sun.target.position.set(sqPos.x, 0, sqPos.z);
    this.sun.position.set(sqPos.x + this.sunOffset.x, this.sunOffset.y, sqPos.z + this.sunOffset.z);

    if (LIGHTING_MOODS[this.moodIndex].storm) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 5.5 + Math.random() * 8.0;
        this.sun.intensity = 3.2;
      } else {
        this.sun.intensity += (LIGHTING_MOODS[this.moodIndex].sunInt - this.sun.intensity) * Math.min(1, dt * 8);
      }
    }
  }

  _animate() {
    requestAnimationFrame(() => this._animate());

    const rawDt = Math.min(this.clock.getDelta(), 0.05);
    const inHitStop = this.juice.consumeHitStop(rawDt);

    if (!inHitStop && !this.runFinished && !this.wardrobe.isOpen()) {
      if (this.scoreAttackMode && this.gameActive) {
        this.scoreAttackTime -= rawDt;
        this.hud.updateTimer(this.scoreAttackTime);
        if (this.scoreAttackTime <= 0) {
          this.scoreAttackTime = 0;
          this.hud.updateTimer(0);
          this._finishScoreAttack();
        }
      }

      // Deterministic frame simulation pipeline:
      // 1. Squirrel kinematics & collisions
      // 2. Modular expansions (ChaosProps, DramaDirector, BackyardEvents, future Phase 6+)
      // 3. Trick engine, Runner's Vision splines, continuous audio, rig visuals & world FX
      this.squirrel.update(rawDt, this.camYaw);
      this.expansions.update(rawDt);
      this.tricks.update(rawDt, this.squirrel.state, this.squirrel.grounded);
      this.splines.update(rawDt, this.squirrel.position, this.squirrel.velocity.length(), this.squirrel.state);
      this.sound.updateContinuous(
        rawDt,
        this.squirrel.velocity.length(),
        this.squirrel.state,
        this.squirrel.activeSpline ? this.squirrel.activeSpline.type : null
      );
      this.squirrel.syncVisuals(rawDt);
      this.world.update(rawDt);

      this.progressSyncTimer += rawDt;
      if (this.progressSyncTimer >= 0.4) {
        this.progressSyncTimer = 0;
        const completedGoals = this.expansions.getCompletedGoalCount();
        this.wardrobe.syncProgress(this.world.collectedAcorns, completedGoals, (msg) => {
          this.juice.spawnComicText(msg, '#ffd700', 50, 26);
          this.sound.playGoalFanfare();
        });
      }
    }

    this.juice.update(rawDt, this.squirrel.position, this.squirrel.getSpeedMph());
    this._updateFlowCamera(rawDt);

    const wallRatio = this.squirrel.state === 'WALLRUN'
      ? 1 - (this.squirrel.wallTimer / this.squirrel.wallMaxTime)
      : 0;
    const trickState = this.tricks.getHudState();

    this.hud.update(
      rawDt,
      this.squirrel.state,
      this.squirrel.getSpeedMph(),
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

    this.renderer.render(this.scene, this.camera);
  }
}
