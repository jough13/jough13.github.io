import * as THREE from 'three';
import { SoundSynth } from './SoundSynth.js';
import { HUD } from './HUD.js';
import { TestWorld } from './TestWorld.js';
import { SplineNetwork } from './SplineNetwork.js';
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

    this.camera = new THREE.PerspectiveCamera(66, window.innerWidth / window.innerHeight, 0.1, 240);
    this.camYaw = 0;
    this.camPitch = 0.26;
    this.camCurrentPos = new THREE.Vector3(0, 4, 20);
    this.camLookTarget = new THREE.Vector3(0, 1.2, 13);
    this.camRoll = 0;
    this.camFov = 66;
    this.pointerLocked = false;
    this.mouseDragging = false;

    // Modular Game Systems
    this.sound = new SoundSynth();
    this.hud = new HUD();
    this.world = new TestWorld(this.scene);
    this.splines = new SplineNetwork(this.scene, this.world);
    this.tricks = new TrickEngine(this.sound, this.hud);
    this.squirrel = new SquirrelController(this.scene, this.world, this.splines, this.tricks, this.sound, this.hud);

    this._bindEvents();
    this._animate();
  }

  _setupLighting() {
    const hemiLight = new THREE.HemisphereLight(0xbbeeff, 0x5ca844, 0.85);
    hemiLight.position.set(0, 50, 0);
    this.scene.add(hemiLight);

    const sun = new THREE.DirectionalLight(0xfff5dc, 1.85);
    sun.position.set(28, 44, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 130;
    const d = 48;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    const sunDisc = new THREE.Mesh(
      new THREE.IcosahedronGeometry(4.2, 1),
      new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
    );
    sunDisc.position.set(62, 84, 48);
    this.scene.add(sunDisc);
  }

  _bindEvents() {
    const overlay = document.getElementById('start-overlay');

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
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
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
      ? 7.0
      : (this.squirrel.state === 'GRIND' ? 6.4 : (this.squirrel.state === 'CLIMB' ? 6.6 : 5.8));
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
      this.tricks.getHudState()
    );

    this.renderer.render(this.scene, this.camera);
  }
}
