import * as THREE from 'three';

export class IsoEngine {
  constructor(container, bus) {
    this.container = container;
    this.bus = bus;
    this.frustumSize = 16;
    this.inputLocked = false;

    /** @type {Map<string, { id: string, name: string, mesh: THREE.Object3D, interactable: boolean, interactRadius: number, onInteract?: Function, dialogueId?: string }>} */
    this.entities = new Map();

    this.moveTarget = null;
    this.pendingInteraction = null;
    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this._initScene();
    this._initPlayer();
    this._bindEvents();
    this._animate();
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x161916);
    this.scene.fog = new THREE.Fog(0x161916, 28, 65);

    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.OrthographicCamera(
      (-this.frustumSize * aspect) / 2,
      (this.frustumSize * aspect) / 2,
      this.frustumSize / 2,
      -this.frustumSize / 2,
      0.1,
      120
    );
    this.cameraOffset = new THREE.Vector3(18, 18, 18);
    this.camera.position.copy(this.cameraOffset);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // Overcast dusk lighting
    const ambient = new THREE.AmbientLight(0x8c9689, 0.55);
    this.scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xe6d2b5, 0.95);
    sun.position.set(14, 24, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 60;
    const d = 22;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);

    // Ground plane
    const groundGeo = new THREE.PlaneGeometry(60, 60);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x2a2d26,
      roughness: 0.95,
    });
    this.ground = new THREE.Mesh(groundGeo, groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    // Subtle tactical grid overlay
    const grid = new THREE.GridHelper(60, 30, 0x3b4036, 0x232620);
    grid.position.y = 0.01;
    this.scene.add(grid);

    // Click destination ring indicator
    const ringGeo = new THREE.RingGeometry(0.25, 0.35, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd49a4a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.75,
    });
    this.marker = new THREE.Mesh(ringGeo, ringMat);
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.position.y = 0.03;
    this.marker.visible = false;
    this.scene.add(this.marker);
  }

  _initPlayer() {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.35, 0.9, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0x4f6d5a, roughness: 0.7 })
    );
    body.position.y = 0.85;
    body.castShadow = true;
    group.add(body);

    this.player = {
      mesh: group,
      speed: 5.5,
    };
    this.scene.add(group);
  }

  /** Expansions call this via context.spawnEntity() to populate the world */
  addEntity({
    id,
    name,
    position = [0, 0, 0],
    color = 0x8a7d65,
    shape = 'box',
    scale = [1, 1, 1],
    interactable = false,
    interactRadius = 2.2,
    dialogueId = null,
    onInteract = null,
    emissive = 0x000000,
    lightColor = null,
  }) {
    let geometry;
    let yOffset = scale[1] / 2;

    if (shape === 'humanoid') {
      geometry = new THREE.CapsuleGeometry(0.35, 0.9, 6, 12);
      yOffset = 0.85;
    } else if (shape === 'cylinder') {
      geometry = new THREE.CylinderGeometry(scale[0] * 0.5, scale[0] * 0.5, scale[1], 12);
    } else {
      geometry = new THREE.BoxGeometry(scale[0], scale[1], scale[2]);
    }

    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.8,
      emissive,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(position[0], position[1] + yOffset, position[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.entityId = id;

    if (lightColor) {
      const pointLight = new THREE.PointLight(lightColor, 6, 12);
      pointLight.position.set(0, 1.2, 0);
      mesh.add(pointLight);
    }

    this.scene.add(mesh);

    const entity = {
      id,
      name,
      mesh,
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
    this.scene.remove(entity.mesh);
    entity.mesh.geometry?.dispose();
    entity.mesh.material?.dispose();
    this.entities.delete(id);
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._onResize());
    this.renderer.domElement.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    this.renderer.domElement.addEventListener('pointermove', (e) => this._onPointerMove(e));

    // Lock world clicks when dialogue is active
    this.bus.on('dialogue:opened', () => {
      this.inputLocked = true;
      this.moveTarget = null;
      this.marker.visible = false;
    });
    this.bus.on('dialogue:closed', () => {
      this.inputLocked = false;
    });
  }

  _updatePointer(event) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  _getInteractableMeshes() {
    const meshes = [];
    for (const entity of this.entities.values()) {
      if (entity.interactable) meshes.push(entity.mesh);
    }
    return meshes;
  }

  _onPointerMove(event) {
    if (this.inputLocked) {
      this.renderer.domElement.style.cursor = 'default';
      return;
    }
    this._updatePointer(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this._getInteractableMeshes(), false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'crosshair';
  }

  _onPointerDown(event) {
    if (this.inputLocked || event.button !== 0) return;
    this._updatePointer(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);

    // 1. Check interactable entities first
    const entityHits = this.raycaster.intersectObjects(this._getInteractableMeshes(), false);
    if (entityHits.length > 0) {
      const entityId = entityHits[0].object.userData.entityId;
      const entity = this.entities.get(entityId);
      if (entity) {
        this.pendingInteraction = entity;
        this.moveTarget = new THREE.Vector3(entity.mesh.position.x, 0, entity.mesh.position.z);
        this.marker.position.set(this.moveTarget.x, 0.03, this.moveTarget.z);
        this.marker.visible = true;
        return;
      }
    }

    // 2. Otherwise move to clicked ground position
    const groundHits = this.raycaster.intersectObject(this.ground);
    if (groundHits.length > 0) {
      const point = groundHits[0].point;
      this.pendingInteraction = null;
      this.moveTarget = new THREE.Vector3(point.x, 0, point.z);
      this.marker.position.set(point.x, 0.03, point.z);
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

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.1);

    // Move player toward target
    if (this.moveTarget) {
      const pos = this.player.mesh.position;
      const dx = this.moveTarget.x - pos.x;
      const dz = this.moveTarget.z - pos.z;
      const dist = Math.hypot(dx, dz);

      const stopDist = this.pendingInteraction ? this.pendingInteraction.interactRadius : 0.12;

      if (dist <= stopDist) {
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
        this.player.mesh.rotation.y = Math.atan2(dx, dz);
      }
    }

    // Smooth isometric camera follow
    const desiredCamPos = this.player.mesh.position.clone().add(this.cameraOffset);
    this.camera.position.lerp(desiredCamPos, 0.08);
    this.camera.lookAt(this.player.mesh.position);

    this.renderer.render(this.scene, this.camera);
  }
}
