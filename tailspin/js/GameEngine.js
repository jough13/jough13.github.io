import * as THREE from 'three';
import { SoundEngine } from './SoundEngine.js';
import { HUD } from './HUD.js';
import { CanopyWorld } from './CanopyWorld.js';
import { SplineNetwork } from './SplineNetwork.js';
import { ChaosProps } from './ChaosProps.js';
import { DramaDirector } from './DramaDirector.js';
import { TrickEngine } from './TrickEngine.js';
import { SquirrelController } from './SquirrelController.js';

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
    this._setupLighting();

    this.camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.1, 360);
    this.camYaw = 0;
    this.camPitch = 0.25;
    this.camCurrentPos = new THREE.Vector3(0, 5, 29);
    this.camLookTarget = new THREE.Vector3(0, 1.4, 22);
    this.camRoll = 0;
    this.camFov = 66;
    this.pointerLocked = false;
    this.mouseDragging = false;

    // Phase 4 Modular Systems
    this.sound = new SoundEngine();
    this.hud = new HUD();
    this.world = new CanopyWorld(this.scene);
    this.splines = new SplineNetwork(this.scene, this.world);
    this.tricks = new TrickEngine(this.sound, this.hud);
    this.drama = new DramaDirector(this.scene, this.world, this.splines, this.tricks, this.sound, this.hud);
    this.chaosProps = new ChaosProps(this.scene, this.world, this.tricks, this.sound, this.drama);
    this.squirrel = new SquirrelController(
      this.scene,
      this.world,
      this.splines,
      this.chaosProps,
      this.drama,
      this.tricks,
      this.sound,
      this.hud
    );

    this.hud.setAcornCount(0, this.world.acorns.length);

    this._bindEvents();
    this._animate();
  }

  _setupLighting() {
    const hemiLight = new THREE.HemisphereLight(0xbbeeff, 0x5ca844, 0.88);
    hemiLight.position.set(0, 60, 0);
    this.scene.add(hemiLight);

    this.sunOffset = new THREE.Vector3(36, 56, 28);
    this.sun = new THREE.DirectionalLight(0xfff5dc, 1.85);
    this.sun.position.copy(this.sunOffset);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.width = 2048;
    this.sun.shadow.mapSize.height = 2048;
    this.sun.shadow.camera.near = 5;
    this.sun.shadow.camera.far = 160;
    const d = 56;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    const sunDisc = new THREE.Mesh(
      new THREE.IcosahedronGeometry(6.5, 1),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
    );
    sunDisc.position.set(110, 130, 85);
    this.scene.add(sunDisc);
  }

  _toggleMute() {
    this.sound.unlock();
    const muted = this.sound.toggleMute();
    this.hud.setMuted(muted);
  }

  _bindEvents() {
    const overlay = document.getElementById('start-overlay');
    const muteBtn = document.getElementById('mute-btn');
    const checklistBtn = document.getElementById('checklist-toggle');

    muteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this._toggleMute();
    });

    checklistBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.hud.toggleChecklist();
    });

    const requestLock = () => {
      this.sound.unlock();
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
    };

    overlay.addEventListener('click', requestLock);
    this.renderer.domElement.addEventListener('click', () => {
      this.sound.unlock();
      if (!this.pointerLocked) requestLock();
    });

    window.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
      this.hud.setPointerLocked(this.pointerLocked);
    });

    window.addEventListener('mousedown', (e) => {
      if (e.target && e.target.closest && (e.target.closest('#mute-btn') || e.target.closest('#checklist-panel'))) {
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
      if (!this.pointerLocked && !this.mouseDragging) return;
      const sensitivity = 0.0023;
      this.camYaw -= e.movementX * sensitivity;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * sensitivity, -0.55, 1.18);
    });

    window.addEventListener('keydown', (e) => {
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'KeyM' && !e.repeat) {
        this._toggleMute();
        return;
      }
      if (e.code === 'Tab' && !e.repeat) {
        this.hud.toggleChecklist();
        return;
      }
      this.squirrel.onKeyDown(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.squirrel.onKeyUp(e.code);
    });

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  _updateFlowCamera(dt) {
    const sqPos = this.squirrel.position;
    const speed = this.squirrel.velocity.length();

    const targetFov = THREE.MathUtils.clamp(65 + speed * 1.15, 65, 95);
    this.camFov += (targetFov - this.camFov) * Math.min(1, dt * 7.5);
    if (Math.abs(this.camera.fov - this.camFov) > 0.05) {
      this.camera.fov = this.camFov;
      this.camera.updateProjectionMatrix();
    }

    const baseDist = this.squirrel.state === 'GLIDE'
      ? 7.2
      : (this.squirrel.state === 'GRIND' ? 6.5 : (this.squirrel.state === 'CLIMB' ? 6.6 : 5.8));
    const armDist = baseDist + Math.min(1.8, speed * 0.065);

    const anchor = new THREE.Vector3(sqPos.x, sqPos.y + 1.15, sqPos.z);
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

    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camLookTarget);

    this.camRoll += (this.squirrel.targetCameraRoll - this.camRoll) * (1 - Math.exp(-8.5 * dt));
    this.camera.rotateZ(this.camRoll);

    this.sun.target.position.set(sqPos.x, 0, sqPos.z);
    this.sun.position.set(sqPos.x + this.sunOffset.x, this.sunOffset.y, sqPos.z + this.sunOffset.z);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);

    this.squirrel.update(dt, this.camYaw);
    this.world.update(dt);
    this._updateFlowCamera(dt);

    const wallRatio = this.squirrel.state === 'WALLRUN'
      ? 1 - (this.squirrel.wallTimer / this.squirrel.wallMaxTime)
      : 0;

    this.hud.update(
      dt,
      this.squirrel.state,
      this.squirrel.getSpeedMph(),
      wallRatio,
      this.squirrel.getBalanceInfo(),
      this.tricks.getHudState(),
      this.drama.getHeatInfo()
    );

    this.renderer.render(this.scene, this.camera);
  }
}
