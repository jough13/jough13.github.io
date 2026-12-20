import * as THREE from 'three';
import { PrefabRegistry, createProceduralTexture, RainSystem } from './ProceduralAssets.js';

export class IsoEngine {
  constructor(container, bus) {
    this.container = container;
    this.bus = bus;
    this.frustumSize = 17;
    this.minFrustum = 10;
    this.maxFrustum = 28;

    this.inputLocks = new Set();
    this.keysPressed = new Set();
    this.panOffset = new THREE.Vector3(0, 0, 0);
    this.showHoverLabels = true;

    this.prefabs = new PrefabRegistry();
    /** @type {Map<string, object>} */
    this.entities = new Map();

    this.moveTarget = null;
    this.pendingInteraction = null;
    this.hoveredEntity = null;
    this.clock = new THREE.Clock();
    this.elapsedTime = 0;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.lastMouseScreen = { x: 0, y: 0 };

    this._initScene();
    this._initPlayer();
    this._bindEvents();
    this._animate();
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1f2521);
    this.scene.fog = new THREE.Fog(0x1f2521, 30, 68);

    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.OrthographicCamera(
      (-this.frustumSize * aspect) / 2,
      (this.frustumSize * aspect) / 2,
      this.frustumSize / 2,
      -this.frustumSize / 2,
      0.1,
      140
    );
    this.cameraOffset = new THREE.Vector3(20, 20, 20);
    this.camera.position.copy(this.cameraOffset);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.ambientLight = new THREE.AmbientLight(0x9ca69a, 0.65);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xf2eadc, 1.0);
    this.sunLight.position.set(16, 26, 12);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 70;
    const d = 26;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);

    // Textured Ground Plane
    const groundTex = createProceduralTexture('suburb_ground');
    groundTex.repeat.set(16, 16);
    const groundGeo = new THREE.PlaneGeometry(90, 90);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: groundTex,
      roughness: 0.96,
    });
    this.ground = new THREE.Mesh(groundGeo, groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    // Toggleable Tactical Grid
    this.grid = new THREE.GridHelper(90, 45, 0x424a3d, 0x272c24);
    this.grid.position.y = 0.015;
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.25;
    this.scene.add(this.grid);

    // Click destination ring
    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.26, 0.36, 24),
      new THREE.MeshBasicMaterial({ color: 0xd49a4a, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.position.y = 0.04;
    this.marker.visible = false;
    this.scene.add(this.marker);

    // Hover highlight ring beneath interactable objects
    this.hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.82, 28),
      new THREE.MeshBasicMaterial({ color: 0xe8b566, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.hoverRing.rotation.x = -Math.PI / 2;
    this.hoverRing.position.y = 0.045;
    this.hoverRing.visible = false;
    this.scene.add(this.hoverRing);

    this.rain = new RainSystem(this.scene);
  }

  _initPlayer() {
    const built = this.prefabs.build('humanoid', {
      color: 0x456352,
      accentColor: 0x7a5738,
      hairColor: 0x2e231c,
    });
    this.player = {
      mesh: built.group,
      updateFn: built.update,
      speed: 5.8,
    };
    this.scene.add(built.group);
  }

  registerPrefab(name, builderFn) {
    this.prefabs.register(name, builderFn);
  }

  unregisterPrefab(name) {
    this.prefabs.unregister(name);
  }

  configureZone({ groundPattern = 'suburb_ground', weather = 'clear', fogNear = 30, fogFar = 68 } = {}) {
    const tex = createProceduralTexture(groundPattern);
    tex.repeat.set(16, 16);
    this.ground.material.map = tex;
    this.ground.material.needsUpdate = true;
    this.scene.fog.near = fogNear;
    this.scene.fog.far = fogFar;
    this.rain.setWeatherActive(weather === 'rain');
  }

  applySettings({ shadows, rainEnabled, gridVisible, showHoverLabels, cameraZoom } = {}) {
    if (typeof shadows === 'boolean') {
      this.renderer.shadowMap.enabled = shadows;
      this.sunLight.castShadow = shadows;
    }
    if (typeof rainEnabled === 'boolean') {
      this.rain.setEnabledBySetting(rainEnabled);
    }
    if (typeof gridVisible === 'boolean') {
      this.grid.visible = gridVisible;
    }
    if (typeof showHoverLabels === 'boolean') {
      this.showHoverLabels = showHoverLabels;
      if (!showHoverLabels) this.bus.emit('world:hover', { entity: null });
    }
    if (typeof cameraZoom === 'number') {
      this.frustumSize = Math.max(this.minFrustum, Math.min(this.maxFrustum, cameraZoom));
      this._onResize();
    }
  }

  getPlayerPosition() {
    const p = this.player.mesh.position;
    return { x: Number(p.x.toFixed(3)), y: Number(p.y.toFixed(3)), z: Number(p.z.toFixed(3)) };
  }

  setPlayerPosition({ x = 0, y = 0, z = 0 } = {}) {
    this.player.mesh.position.set(x, y, z);
    this.panOffset.set(0, 0, 0);
    this.moveTarget = null;
    this.pendingInteraction = null;
    this.marker.visible = false;
    this.camera.position.copy(this.player.mesh.position).add(this.cameraOffset);
    this.camera.lookAt(this.player.mesh.position);
  }

  setLighting({ ambientColor, ambientIntensity, sunColor, sunIntensity, sunPosition, skyColor } = {}) {
    if (ambientColor !== undefined) this.ambientLight.color.setHex(ambientColor);
    if (ambientIntensity !== undefined) this.ambientLight.intensity = ambientIntensity;
    if (sunColor !== undefined) this.sunLight.color.setHex(sunColor);
    if (sunIntensity !== undefined) this.sunLight.intensity = sunIntensity;
    if (Array.isArray(sunPosition) && sunPosition.length === 3) {
      this.sunLight.position.set(sunPosition[0], sunPosition[1], sunPosition[2]);
    }
    if (skyColor !== undefined) {
      this.scene.background.setHex(skyColor);
      this.scene.fog.color.setHex(skyColor);
    }
  }

  addEntity(config) {
    const {
      id,
      name,
      subtitle = '',
      prefab,
      shape = 'box',
      position = [0, 0, 0],
      rotationY = 0,
      interactable = false,
      interactRadius = 2.4,
      dialogueId = null,
      onInteract = null,
    } = config;

    if (this.entities.has(id)) {
      this.removeEntity(id);
    }

    const prefabType = prefab || (shape === 'cylinder' ? 'barrel_fire' : shape);
    const built = this.prefabs.build(prefabType, config);
    const mesh = built.group;

    mesh.position.set(position[0], position[1], position[2]);
    mesh.rotation.y = rotationY;
    mesh.userData.entityId = id;
    mesh.traverse((child) => {
      child.userData.entityId = id;
    });

    this.scene.add(mesh);

    const entity = {
      id,
      name,
      subtitle,
      mesh,
      updateFn: built.update || null,
      interactable,
      interactRadius,
      dialogueId,
      onInteract,
    };
    this.entities.set(id, entity);
    return entity;
  }

  removeEntity(id) {
    const entity = this.entities.get(id);
    if (!entity) return;

    if (this.hoveredEntity?.id === id) {
      this._clearHover();
    }

    this.scene.remove(entity.mesh);
    entity.mesh.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (m.map && !m.map.userData?.shared) m.map.dispose();
          m.dispose();
        });
      }
    });
    this.entities.delete(id);
  }

  isInputLocked() {
    return this.inputLocks.size > 0;
  }

  _lockInput(source) {
    this.inputLocks.add(source);
    this.moveTarget = null;
    this.pendingInteraction = null;
    this.marker.visible = false;
    this._clearHover();
  }

  _unlockInput(source) {
    this.inputLocks.delete(source);
  }

  _clearHover() {
    this.hoveredEntity = null;
    this.hoverRing.visible = false;
    this.renderer.domElement.style.cursor = 'default';
    this.bus.emit('world:hover', { entity: null });
  }

  _resolveEntityFromHit(object) {
    let curr = object;
    while (curr) {
      if (curr.userData?.entityId) {
        return this.entities.get(curr.userData.entityId) || null;
      }
      curr = curr.parent;
    }
    return null;
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._onResize());
    window.addEventListener('keydown', (e) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      this.keysPressed.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => {
      this.keysPressed.delete(e.key.toLowerCase());
    });

    this.renderer.domElement.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    this.renderer.domElement.addEventListener('pointermove', (e) => this._onPointerMove(e));
    this.renderer.domElement.addEventListener('wheel', (e) => this._onWheel(e), { passive: true });

    this.bus.on('dialogue:opened', () => this._lockInput('dialogue'));
    this.bus.on('dialogue:closed', () => this._unlockInput('dialogue'));
    this.bus.on('input:lock', ({ source = 'modal' }) => this._lockInput(source));
    this.bus.on('input:unlock', ({ source = 'modal' }) => this._unlockInput(source));

    this.bus.on('world:lighting:set', (params) => this.setLighting(params));
    this.bus.on('world:zone:configure', (params) => this.configureZone(params));
    this.bus.on('settings:updated', (settings) => this.applySettings(settings));
    this.bus.on('player:teleport', (pos) => this.setPlayerPosition(pos));
  }

  _updatePointer(event) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.lastMouseScreen = { x: event.clientX, y: event.clientY };
  }

  _getInteractableMeshes() {
    const meshes = [];
    for (const entity of this.entities.values()) {
      if (entity.interactable) meshes.push(entity.mesh);
    }
    return meshes;
  }

  _onWheel(event) {
    if (this.isInputLocked()) return;
    this.frustumSize = Math.max(
      this.minFrustum,
      Math.min(this.maxFrustum, this.frustumSize + Math.sign(event.deltaY) * 1.4)
    );
    this._onResize();
  }

  _onPointerMove(event) {
    if (this.isInputLocked()) {
      this._clearHover();
      return;
    }
    this._updatePointer(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this._getInteractableMeshes(), true);

    if (hits.length > 0) {
      const entity = this._resolveEntityFromHit(hits[0].object);
      if (entity) {
        this.hoveredEntity = entity;
        this.renderer.domElement.style.cursor = 'pointer';
        this.hoverRing.position.set(entity.mesh.position.x, 0.045, entity.mesh.position.z);
        this.hoverRing.visible = true;
        if (this.showHoverLabels) {
          this.bus.emit('world:hover', {
            entity: { name: entity.name, subtitle: entity.subtitle },
            x: this.lastMouseScreen.x,
            y: this.lastMouseScreen.y,
          });
        }
        return;
      }
    }

    if (this.hoveredEntity) {
      this._clearHover();
    }
    this.renderer.domElement.style.cursor = 'crosshair';
  }

  _onPointerDown(event) {
    if (this.isInputLocked() || event.button !== 0) return;
    this._updatePointer(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const entityHits = this.raycaster.intersectObjects(this._getInteractableMeshes(), true);
    if (entityHits.length > 0) {
      const entity = this._resolveEntityFromHit(entityHits[0].object);
      if (entity) {
        this.panOffset.set(0, 0, 0);
        this.pendingInteraction = entity;
        this.moveTarget = new THREE.Vector3(entity.mesh.position.x, 0, entity.mesh.position.z);
        this.marker.position.set(this.moveTarget.x, 0.04, this.moveTarget.z);
        this.marker.visible = true;
        return;
      }
    }

    const groundHits = this.raycaster.intersectObject(this.ground);
    if (groundHits.length > 0) {
      const point = groundHits[0].point;
      this.panOffset.set(0, 0, 0);
      this.pendingInteraction = null;
      this.moveTarget = new THREE.Vector3(point.x, 0, point.z);
      this.marker.position.set(point.x, 0.04, point.z);
      this.marker.visible = true;
    }
  }

  _triggerInteraction(entity) {
    this.pendingInteraction = null;
    this.moveTarget = null;
    this.marker.visible = false;

    this.bus.emit('world:interact', { entity });
    if (typeof entity.onInteract === 'function') {
      entity.onInteract(entity);
    } else if (entity.dialogueId) {
      this.bus.emit('dialogue:start', { dialogueId: entity.dialogueId, entity });
    }
  }

  _onResize() {
    const aspect = window.innerWidth / window.innerHeight;
    this.camera.left = (-this.frustumSize * aspect) / 2;
    this.camera.right = (this.frustumSize * aspect) / 2;
    this.camera.top = this.frustumSize / 2;
    this.camera.bottom = -this.frustumSize / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  _updateCameraPan(dt) {
    if (this.isInputLocked()) return;
    const panSpeed = 12 * dt;
    // Screen-aligned isometric WASD panning
    if (this.keysPressed.has('w') || this.keysPressed.has('arrowup')) {
      this.panOffset.x -= panSpeed;
      this.panOffset.z -= panSpeed;
    }
    if (this.keysPressed.has('s') || this.keysPressed.has('arrowdown')) {
      this.panOffset.x += panSpeed;
      this.panOffset.z += panSpeed;
    }
    if (this.keysPressed.has('a') || this.keysPressed.has('arrowleft')) {
      this.panOffset.x -= panSpeed;
      this.panOffset.z += panSpeed;
    }
    if (this.keysPressed.has('d') || this.keysPressed.has('arrowright')) {
      this.panOffset.x += panSpeed;
      this.panOffset.z -= panSpeed;
    }
    this.panOffset.clampLength(0, 14);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.1);
    this.elapsedTime += dt;

    this.bus.emit('world:tick', { dt });
    this._updateCameraPan(dt);

    // Animate player & world prefabs
    if (this.player.updateFn) this.player.updateFn(dt, this.elapsedTime);
    for (const entity of this.entities.values()) {
      if (entity.updateFn) entity.updateFn(dt, this.elapsedTime);
    }

    // Move player toward destination with subtle walk bob
    if (this.moveTarget) {
      const pos = this.player.mesh.position;
      const dx = this.moveTarget.x - pos.x;
      const dz = this.moveTarget.z - pos.z;
      const dist = Math.hypot(dx, dz);

      const stopDist = this.pendingInteraction ? this.pendingInteraction.interactRadius : 0.14;

      if (dist <= stopDist) {
        pos.y = 0;
        if (this.pendingInteraction) {
          this._triggerInteraction(this.pendingInteraction);
        } else {
          this.moveTarget = null;
          this.marker.visible = false;
        }
      } else {
        const step = Math.min(dist, this.player.speed * dt);
        pos.x += (dx / dist) * step;
        pos.z += (dz / dist) * step;
        pos.y = Math.abs(Math.sin(this.elapsedTime * 11)) * 0.08;
        this.player.mesh.rotation.y = Math.atan2(dx, dz);
      }
    }

    const focusTarget = this.player.mesh.position.clone().add(this.panOffset);
    const desiredCamPos = focusTarget.clone().add(this.cameraOffset);
    this.camera.position.lerp(desiredCamPos, 0.09);
    this.camera.lookAt(focusTarget);

    this.rain.update(dt, this.player.mesh.position);
    this.renderer.render(this.scene, this.camera);
  }
}
