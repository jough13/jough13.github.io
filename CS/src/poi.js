import * as THREE from 'three';
import { getTerrainHeight, POI_SITES } from './world.js';
import { LORE_ENTRIES, CLIMAX_LOG, RELAY_TRANSMISSIONS } from './lore.js';

const AMBER_HEX = 0xff8c1a;
const CYAN_HEX = 0x5be3ff;

const SCAN_DURATION = 3.0;
const SCAN_COOLDOWN = 4.2;
const SCAN_MAX_RADIUS = 175.0;
const PING_REVEAL_TIME = 7.5;
const INTERACT_RANGE = 5.4;
const DECRYPT_DURATION = 0.85;
const MAX_MARKERS = 22;

/**
 * Phase 4 Manager:
 * - Handcrafted Setpiece POIs (Crashed Orbital Freighter, Frozen Relay Tower, Sunken Relic Vault)
 * - 5 Interactive Data Beacons + Non-intrusive Field Log Decryption
 * - 3 Relay Terminals -> Central Monolith Activation -> Twilight Shift + Guardian Climax
 * - Expanding Wireframe Scanner Ping (Q / Tab) + Projected HUD Diamond Markers
 */
export class POIManager {
  constructor(engine, world, player, combat, fx) {
    this.engine = engine;
    this.scene = engine.scene;
    this.camera = engine.camera;
    this.world = world;
    this.player = player;
    this.combat = combat;
    this.fx = fx;

    this.elapsed = 0;

    // Interactive world objects
    this.dataBeacons = [];
    this.relayTerminals = [];
    this.flickerLights = [];
    this.monolithParts = null;
    this.monolithPos = new THREE.Vector3();

    // Core loop progression
    this.relaysActivated = 0;
    this.logsDecrypted = 0;
    this.monolithAwakened = false;
    this.sectorComplete = false;

    // Interaction & decryption state
    this.nearestInteractable = null;
    this.decryptingTarget = null;
    this.decryptTimer = 0;

    // Non-intrusive field log overlay state
    this.activeLog = null;
    this.logAutoFadeTimer = 0;
    this.toastHeader = '';
    this.toastDetail = '';
    this.toastTimer = 0;

    // Scanner Ping state (Q or Tab)
    this.scanActive = false;
    this.scanTimer = 0;
    this.scanCooldown = 0;
    this.scanRadius = 0;
    this.scanOrigin = new THREE.Vector3();
    this.scanScreenFlash = 0;

    // Pre-allocated scratch vectors (zero per-frame allocations)
    this._tmpA = new THREE.Vector3();
    this._tmpB = new THREE.Vector3();
    this._projVec = new THREE.Vector3();

    // Reusable HUD snapshot
    this.hudState = {
      relaysOnline: 0,
      relaysTotal: 3,
      logsFound: 0,
      logsTotal: LORE_ENTRIES.length,
      monolithAwakened: false,
      sectorComplete: false,
      promptVisible: false,
      promptKey: 'F',
      promptText: '',
      decrypting: false,
      decryptPct: 0,
      scanReadyPct: 100,
      scanActive: false,
      scanFlash: 0,
      activeLog: null,
      toastVisible: false,
      toastHeader: '',
      toastDetail: '',
    };

    this._createMaterials();
    this._buildCrashedFreighter();
    this._buildFrozenRelayTower();
    this._buildSunkenRelicVault();
    this._placeDataBeacons();
    this._placeRelayTerminals();
    this._initScannerVisuals();
    this._initMarkerPool();
    this._bindEvents();
  }

  _createMaterials() {
    const grad = this.engine.toonGradient;
    const panelTex = this.engine.textures.industrial;

    this.matHullRust = new THREE.MeshToonMaterial({
      color: 0x6b4638,
      map: panelTex,
      gradientMap: grad,
    });

    this.matHullSlate = new THREE.MeshToonMaterial({
      color: 0x3a4754,
      map: panelTex,
      gradientMap: grad,
    });

    this.matHullLight = new THREE.MeshToonMaterial({
      color: 0x9aa9b6,
      map: panelTex,
      gradientMap: grad,
    });

    this.matRelicObsidian = new THREE.MeshToonMaterial({
      color: 0x222d3a,
      gradientMap: grad,
    });

    this.matIceFrost = new THREE.MeshToonMaterial({
      color: 0xb7d4e6,
      gradientMap: grad,
    });

    this.matAmber = new THREE.MeshStandardMaterial({
      color: AMBER_HEX,
      emissive: 0xff6e00,
      emissiveIntensity: 2.3,
      roughness: 0.28,
    });

    this.matCyan = new THREE.MeshStandardMaterial({
      color: CYAN_HEX,
      emissive: 0x2ec4ff,
      emissiveIntensity: 2.2,
      roughness: 0.25,
    });
  }

  /**
   * Registers a static mesh for grapple-raycast and optionally adds a world-space AABB collider.
   */
  _registerStructure(mesh, addCollider = true) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.world.grappleMeshes.push(mesh);

    if (addCollider) {
      mesh.updateWorldMatrix(true, false);
      const box = new THREE.Box3().setFromObject(mesh);
      this.world.colliders.push({
        minX: box.min.x,
        maxX: box.max.x,
        minY: box.min.y,
        maxY: box.max.y,
        minZ: box.min.z,
        maxZ: box.max.z,
      });
    }
    return mesh;
  }

  _addBox(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0, addCollider = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    parent.add(mesh);
    if (addCollider) {
      this._registerStructure(mesh, true);
    } else {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.world.grappleMeshes.push(mesh);
    }
    return mesh;
  }

  /**
   * SETPIECE 1: CRASHED ORBITAL FREIGHTER ("ISV PALE HARVEST")
   * Tilted giant hull sliced into the eastern snow flat with grappleable ribcage & flickering amber hazard lights.
   */
  _buildCrashedFreighter() {
    const site = POI_SITES.freighter;
    const baseY = getTerrainHeight(site.x, site.z);

    const root = new THREE.Group();
    root.position.set(site.x, baseY, site.z);
    root.rotation.y = -0.58; // Angled dramatically toward the basin center
    this.scene.add(root);

    // Tilted main hull spine (grappleable; walkable deck colliders added below as clean steps)
    const hullTilt = new THREE.Group();
    hullTilt.position.set(0, 3.2, 0);
    hullTilt.rotation.z = 0.24;
    hullTilt.rotation.x = -0.14;
    root.add(hullTilt);

    // Massive lower keel & torn bulkheads
    this._addBox(hullTilt, 10.5, 4.2, 34, this.matHullSlate, 0, -1.6, 0, 0, 0, 0, false);
    this._addBox(hullTilt, 11.4, 3.2, 12, this.matHullRust, 0, 1.8, -10.5, 0, 0, 0, false);
    this._addBox(hullTilt, 10.0, 6.2, 9.5, this.matHullLight, 0, 3.4, 11.5, 0, 0, 0, false);

    // Exposed grappleable giant cargo ribcage arching over the split mid-deck
    for (let i = 0; i < 6; i++) {
      const zOff = -4.5 + i * 3.1;
      const archH = 7.4 + (i % 2) * 0.7;
      // Left rib & right rib curving inward
      this._addBox(hullTilt, 1.0, archH, 0.95, this.matHullRust, -5.2, 3.0, zOff, 0, 0, -0.22, false);
      this._addBox(hullTilt, 1.0, archH, 0.95, this.matHullRust, 5.2, 3.0, zOff, 0, 0, 0.22, false);
      // Cross-beam overhead (prime grapple anchor!)
      if (i !== 2) {
        this._addBox(hullTilt, 9.2, 0.85, 0.9, this.matHullSlate, 0, 6.4, zOff, 0, 0, 0, false);
      }
    }

    // Sheared dorsal engine nacelle buried beside the main hull
    this._addBox(root, 4.8, 4.2, 10.5, this.matHullSlate, -11.5, 1.4, 4.0, 0.12, 0.35, -0.28, true);

    // Stepped walkable interior deck platforms (clean AABBs so player can climb/slide inside the wreck)
    const deckSteps = [
      { z: -13.5, y: 1.2, w: 7.4, h: 2.8, d: 6.0 },
      { z: -7.5,  y: 2.3, w: 7.6, h: 3.2, d: 6.5 },
      { z: -1.0,  y: 3.4, w: 7.6, h: 3.6, d: 6.8 },
      { z: 5.5,   y: 4.5, w: 7.6, h: 4.0, d: 6.8 },
      { z: 12.0,  y: 6.2, w: 8.6, h: 4.8, d: 7.2 }, // Elevated bow overlook where Beacon #2 sits
    ];
    for (const s of deckSteps) {
      this._addBox(root, s.w, s.h, s.d, this.matHullSlate, 0, s.y - s.h * 0.5, s.z, 0, 0, 0, true);
    }

    // Flickering amber hazard strobes along the wreck
    const hazardPositions = [
      { x: -4.2, y: 6.8, z: -4.5, phase: 0.4 },
      { x: 4.4,  y: 7.4, z: 5.0,  phase: 2.1 },
      { x: 0.0,  y: 9.2, z: 12.0, phase: 4.0 },
    ];
    for (const hp of hazardPositions) {
      const mat = this.matAmber.clone();
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.65), mat);
      lamp.position.set(hp.x, hp.y, hp.z);
      root.add(lamp);

      const light = new THREE.PointLight(AMBER_HEX, 24, 30, 1.7);
      light.position.set(hp.x, hp.y + 0.5, hp.z);
      root.add(light);

      this.flickerLights.push({ light, mat, phase: hp.phase, baseIntensity: 24 });
    }
  }

  /**
   * SETPIECE 2: FROZEN RELAY TOWER ("RELAY ALPHA-09")
   * Tall industrial lattice tower with tiered grappleable platforms and a frost-encrusted dish.
   */
  _buildFrozenRelayTower() {
    const site = POI_SITES.relayTower;
    const baseY = getTerrainHeight(site.x, site.z);

    const root = new THREE.Group();
    root.position.set(site.x, baseY, site.z);
    this.scene.add(root);

    // Armored concrete/steel plinth
    this._addBox(root, 12.5, 3.0, 12.5, this.matHullSlate, 0, 1.0, 0, 0, 0, 0, true);

    // Four vertical corner lattice legs rising 34m
    const legOffsets = [
      [-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4],
    ];
    for (const [lx, lz] of legOffsets) {
      this._addBox(root, 1.15, 34, 1.15, this.matHullSlate, lx, 17, lz, 0, 0, 0, true);
    }

    // Central insulated cable conduit
    this._addBox(root, 1.8, 36, 1.8, this.matHullLight, 0, 18, 0, 0, 0, 0, true);

    // Tiered grappleable steel catwalk platforms (with glowing amber edge strips for readability)
    const tiers = [
      { y: 8.5,  size: 10.6 },
      { y: 16.5, size: 9.8 },
      { y: 24.0, size: 9.4 },
      { y: 31.5, size: 7.8 },
    ];
    for (const t of tiers) {
      this._addBox(root, t.size, 0.9, t.size, this.matHullLight, 0, t.y, 0, 0, 0, 0, true);
      // Frost drift cap on north side + amber guide beacon trim
      const trim = new THREE.Mesh(new THREE.BoxGeometry(t.size + 0.2, 0.25, 0.35), this.matAmber);
      trim.position.set(0, t.y + 0.2, t.size * 0.5);
      root.add(trim);
    }

    // Giant angled relay dish near the summit
    const dishGroup = new THREE.Group();
    dishGroup.position.set(0, 35.8, 0);
    dishGroup.rotation.set(0.32, 0.72, 0);
    root.add(dishGroup);

    const dish = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 1.8, 1.6, 10), this.matHullLight);
    dish.rotation.x = Math.PI * 0.5;
    dishGroup.add(dish);
    this.world.grappleMeshes.push(dish);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 7.5, 6), this.matHullSlate);
    mast.position.set(0, 3.5, 2.2);
    mast.rotation.x = Math.PI * 0.5;
    dishGroup.add(mast);

    // Summit aviation strobe
    const summitMat = this.matAmber.clone();
    const summitBulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), summitMat);
    summitBulb.position.set(0, 39.2, 0);
    root.add(summitBulb);

    const summitLight = new THREE.PointLight(AMBER_HEX, 30, 48, 1.5);
    summitLight.position.set(0, 39.5, 0);
    root.add(summitLight);
    this.flickerLights.push({ light: summitLight, mat: summitMat, phase: 1.2, baseIntensity: 30 });
  }

  /**
   * SETPIECE 3: SUNKEN RELIC VAULT ("MONOLITH VAULT 00")
   * Strange geometric monolith half-buried in snow emitting a low cyan pulse.
   * Powers up dramatically when all 3 Relay Terminals are activated.
   */
  _buildSunkenRelicVault() {
    const site = POI_SITES.relicVault;
    const baseY = getTerrainHeight(site.x, site.z);
    this.monolithPos.set(site.x, baseY, site.z);

    const root = new THREE.Group();
    root.position.set(site.x, baseY, site.z);
    this.scene.add(root);

    // Stepped concentric basalt-obsidian excavation apron
    this._addBox(root, 20, 1.4, 20, this.matRelicObsidian, 0, -0.3, 0, 0, 0, 0, true);
    this._addBox(root, 13, 1.5, 13, this.matHullSlate, 0, 0.7, 0, 0, 0, 0, true);

    // Four flanking angular vault buttress pylons (great cover + grapple perches for the climax!)
    const buttresses = [
      { x: -12.5, z: -10.5, ry: 0.75 },
      { x: 12.5,  z: -10.5, ry: -0.75 },
      { x: -12.5, z: 10.5,  ry: -0.75 },
      { x: 12.5,  z: 10.5,  ry: 0.75 },
    ];
    for (const b of buttresses) {
      this._addBox(root, 3.2, 9.5, 2.8, this.matRelicObsidian, b.x, 4.2, b.z, 0, b.ry, 0, true);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.6, 3.0), this.matCyan);
      strip.position.set(b.x, 4.4, b.z);
      strip.rotation.y = b.ry;
      root.add(strip);
    }

    // Half-buried tilted geometric central monolith spire
    const spireMat = this.matRelicObsidian;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 3.8, 22, 6), spireMat);
    spire.position.set(0, 9.2, 0);
    spire.rotation.set(0.08, 0.25, -0.11);
    root.add(spire);
    this._registerStructure(spire, true);

    // Glowing cyan pulse seams carved into the monolith
    const matPulse = new THREE.MeshStandardMaterial({
      color: CYAN_HEX,
      emissive: 0x22c8ff,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });

    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.22, 8, 6), matPulse);
    coreRing.position.set(0, 11.5, 0);
    coreRing.rotation.x = Math.PI * 0.48;
    root.add(coreRing);

    const upperRing = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.16, 8, 6), matPulse);
    upperRing.position.set(0, 17.5, 0);
    upperRing.rotation.x = Math.PI * 0.52;
    root.add(upperRing);

    // Floating geometric capstone octahedron hovering above the monolith
    const capstone = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), matPulse);
    capstone.position.set(0, 23.2, 0);
    root.add(capstone);

    // Towering skyward light pillar (ignites when all 3 relays come online)
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x62e8ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const skyBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.4, 420, 12, 1, true), beamMat);
    skyBeam.position.set(0, 220, 0);
    skyBeam.visible = false;
    root.add(skyBeam);

    // Monolith ambient pulse light
    const vaultLight = new THREE.PointLight(CYAN_HEX, 32, 55, 1.5);
    vaultLight.position.set(0, 14, 0);
    root.add(vaultLight);

    // Three relay conduit beams (invisible until each corresponding relay activates)
    const conduitBeams = [];
    for (let i = 0; i < 3; i++) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(),
      ]);
      const mat = new THREE.LineBasicMaterial({
        color: CYAN_HEX,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      this.scene.add(line);
      conduitBeams.push(line);
    }

    this.monolithParts = {
      root,
      matPulse,
      coreRing,
      upperRing,
      capstone,
      skyBeam,
      beamMat,
      vaultLight,
      conduitBeams,
      pingRevealTimer: 0,
    };
  }

  /**
   * Places 5 interactive Data Beacons across the POIs & landmarks.
   */
  _placeDataBeacons() {
    const fSite = POI_SITES.freighter;
    const tSite = POI_SITES.relayTower;
    const vSite = POI_SITES.relicVault;

    // Exact world placements (including elevated grapple decks on Freighter & Relay Tower)
    const freighterBowX = fSite.x + Math.sin(-0.58) * 11.2;
    const freighterBowZ = fSite.z + Math.cos(-0.58) * 11.2;

    const specs = [
      { x: 6.5,  z: 14.0, yOffset: 0.0,  entry: LORE_ENTRIES[0] }, // 1. Near Gateway Arch
      { x: freighterBowX, z: freighterBowZ, yOffset: 6.2, entry: LORE_ENTRIES[1] }, // 2. Crashed Freighter Bow Deck
      { x: tSite.x + 2.2, z: tSite.z + 2.2, yOffset: 24.45, entry: LORE_ENTRIES[2] }, // 3. Frozen Relay Tower Upper Deck
      { x: -11.5, z: -64.0, yOffset: 0.0, entry: LORE_ENTRIES[3] }, // 4. Ruined Relay Spire Approach
      { x: vSite.x, z: vSite.z + 11.5, yOffset: 0.4, entry: LORE_ENTRIES[4] }, // 5. Sunken Relic Vault Steps
    ];

    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const baseY = getTerrainHeight(s.x, s.z) + s.yOffset;
      const group = new THREE.Group();
      group.position.set(s.x, baseY, s.z);

      const matCore = new THREE.MeshStandardMaterial({
        color: CYAN_HEX,
        emissive: 0x2ec8ff,
        emissiveIntensity: 2.4,
        roughness: 0.25,
      });

      // Sleek tripod data pylon
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 0.9, 6), this.matHullSlate);
      base.position.y = 0.45;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), matCore);
      core.position.y = 1.45;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 6, 16), matCore);
      ring.position.y = 1.45;
      const light = new THREE.PointLight(CYAN_HEX, 10, 16, 1.8);
      light.position.y = 1.6;

      group.add(base, core, ring, light);
      this.scene.add(group);

      this.dataBeacons.push({
        type: 'beacon',
        index: i,
        entry: s.entry,
        group,
        position: group.position,
        core,
        ring,
        matCore,
        light,
        decrypted: false,
        pingRevealTimer: 0,
      });
    }
  }

  /**
   * Places 3 Relay Terminals across the valley to power up the Central Monolith Beacon.
   */
  _placeRelayTerminals() {
    const fSite = POI_SITES.freighter;
    const tSite = POI_SITES.relayTower;

    const specs = [
      { id: 0, label: 'RELAY 01 // PALE HARVEST', x: fSite.x - 12.5, z: fSite.z - 8.0, yOffset: 0.0 },
      { id: 1, label: 'RELAY 02 // ALPHA-09',     x: tSite.x + 8.5,  z: tSite.z + 2.0, yOffset: 0.0 },
      { id: 2, label: 'RELAY 03 // NORTH SPIRE',  x: -16.5,          z: -74.0,         yOffset: 0.0 },
    ];

    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const y = getTerrainHeight(s.x, s.z) + s.yOffset;
      const group = new THREE.Group();
      group.position.set(s.x, y, s.z);

      // Heavy industrial relay console pedestal
      const pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 1.1), this.matHullSlate);
      pedestal.position.y = 1.1;
      pedestal.castShadow = true;
      pedestal.receiveShadow = true;

      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 4.2, 8), this.matHullLight);
      antenna.position.set(0, 3.2, -0.2);

      const matLamp = new THREE.MeshStandardMaterial({
        color: AMBER_HEX,
        emissive: 0xff7700,
        emissiveIntensity: 2.5,
        roughness: 0.25,
      });

      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.14), matLamp);
      screen.position.set(0, 1.55, 0.55);

      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), matLamp);
      orb.position.set(0, 5.4, -0.2);

      const light = new THREE.PointLight(AMBER_HEX, 16, 22, 1.7);
      light.position.set(0, 4.8, 0);

      group.add(pedestal, antenna, screen, orb, light);
      this.scene.add(group);

      // Register console collider so player doesn't clip through it
      this.world.colliders.push({
        minX: s.x - 0.85, maxX: s.x + 0.85,
        minY: y, maxY: y + 2.3,
        minZ: s.z - 0.75, maxZ: s.z + 0.75,
      });

      this.relayTerminals.push({
        type: 'relay',
        id: s.id,
        label: s.label,
        group,
        position: group.position,
        orb,
        matLamp,
        light,
        activated: false,
        pingRevealTimer: 0,
      });
    }
  }

  _initScannerVisuals() {
    // Expanding translucent cyan wireframe pulse sphere
    const sphereGeo = new THREE.IcosahedronGeometry(1, 2);
    this.scanSphereMat = new THREE.MeshBasicMaterial({
      color: CYAN_HEX,
      wireframe: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.scanSphere = new THREE.Mesh(sphereGeo, this.scanSphereMat);
    this.scanSphere.visible = false;
    this.scanSphere.frustumCulled = false;
    this.scene.add(this.scanSphere);

    // Expanding warm amber horizontal ground-sweep ring
    const ringGeo = new THREE.RingGeometry(0.96, 1.0, 64);
    ringGeo.rotateX(-Math.PI * 0.5);
    this.scanRingMat = new THREE.MeshBasicMaterial({
      color: AMBER_HEX,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.scanRing = new THREE.Mesh(ringGeo, this.scanRingMat);
    this.scanRing.visible = false;
    this.scanRing.frustumCulled = false;
    this.scene.add(this.scanRing);
  }

  _initMarkerPool() {
    this.markerLayer = document.getElementById('scanner-layer');
    this.markers = [];

    for (let i = 0; i < MAX_MARKERS; i++) {
      const el = document.createElement('div');
      el.className = 'scan-marker';
      el.style.display = 'none';
      el.innerHTML = '<div class="scan-diamond"></div><div class="scan-meta"><span class="scan-tag"></span><span class="scan-dist"></span></div>';
      if (this.markerLayer) this.markerLayer.appendChild(el);

      this.markers.push({
        el,
        tagEl: el.querySelector('.scan-tag'),
        distEl: el.querySelector('.scan-dist'),
        lastKind: '',
        lastTag: '',
        lastDist: '',
      });
    }
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (!this.player.locked) return;

      if ((e.code === 'KeyQ' || e.code === 'Tab') && !e.repeat) {
        e.preventDefault();
        this.triggerScannerPing();
      } else if (e.code === 'KeyF' && !e.repeat) {
        this._handleInteractPress();
      }
    });
  }

  triggerScannerPing() {
    if (this.scanCooldown > 0 || this.player.isRespawning) return;

    this.scanActive = true;
    this.scanTimer = 0;
    this.scanCooldown = SCAN_COOLDOWN;
    this.scanRadius = 1.0;
    this.scanScreenFlash = 1.0;
    this.scanOrigin.copy(this.player.position);
    this.scanOrigin.y += 1.2;

    this.scanSphere.position.copy(this.scanOrigin);
    this.scanSphere.scale.setScalar(1.0);
    this.scanSphere.visible = true;

    this.scanRing.position.set(this.scanOrigin.x, this.player.position.y + 0.65, this.scanOrigin.z);
    this.scanRing.scale.setScalar(1.0);
    this.scanRing.visible = true;
  }

  _handleInteractPress() {
    if (this.decryptingTarget) return;

    const target = this.nearestInteractable;
    if (target) {
      // If looking at the same already-decrypted log currently open, F dismisses it cleanly
      if (target.type === 'beacon' && this.activeLog && this.activeLog.id === target.entry.id) {
        this.activeLog = null;
        return;
      }
      // Begin brief decryption / override sequence
      this.decryptingTarget = target;
      this.decryptTimer = 0;
      return;
    }

    // Anywhere else: pressing F dismisses the open field log without interrupting movement
    if (this.activeLog) {
      this.activeLog = null;
    }
  }

  _completeInteraction(target) {
    if (target.type === 'beacon') {
      if (!target.decrypted) {
        target.decrypted = true;
        this.logsDecrypted += 1;
        target.matCore.color.setHex(0x9ff2ff);
        target.matCore.emissiveIntensity = 1.0;
        target.light.intensity = 5;
        this.fx.spawnPickupBurst(target.position);
      }
      this.activeLog = target.entry;
      this.logAutoFadeTimer = 28.0;
    } else if (target.type === 'relay' && !target.activated) {
      target.activated = true;
      this.relaysActivated += 1;

      // Switch relay visuals from amber standby to locked ice-cyan
      target.matLamp.color.setHex(CYAN_HEX);
      target.matLamp.emissive.setHex(0x28c8ff);
      target.matLamp.emissiveIntensity = 3.0;
      target.light.color.setHex(CYAN_HEX);
      target.light.intensity = 28;
      this.fx.spawnHitBurst(target.position, this._tmpA.set(0, -1, 0), true);

      // Connect glowing conduit beam straight to the Central Monolith
      const beam = this.monolithParts.conduitBeams[target.id];
      const arr = beam.geometry.attributes.position.array;
      arr[0] = target.position.x;
      arr[1] = target.position.y + 5.4;
      arr[2] = target.position.z;
      arr[3] = this.monolithPos.x;
      arr[4] = this.monolithPos.y + 23.2;
      arr[5] = this.monolithPos.z;
      beam.geometry.attributes.position.needsUpdate = true;
      beam.visible = true;

      // Radio toast feedback
      const tx = RELAY_TRANSMISSIONS[Math.min(2, this.relaysActivated - 1)];
      this._showToast(tx.header, tx.detail, 5.5);

      // All 3 relays bridged -> Awaken Central Monolith + Twilight Shift + Guardian Climax!
      if (this.relaysActivated >= 3 && !this.monolithAwakened) {
        this._awakenMonolith();
      }
    }
  }

  _awakenMonolith() {
    this.monolithAwakened = true;
    this.monolithParts.skyBeam.visible = true;
    this.monolithParts.pingRevealTimer = 14.0;

    // Dramatic sky & lighting shift into electric arctic twilight
    this.engine.setAtmosphereTarget(1.0);
    this.player.addScreenShake(0.35);

    // Burst energy at the monolith
    this._tmpA.set(this.monolithPos.x, this.monolithPos.y + 12, this.monolithPos.z);
    this.fx.spawnExplosion(this._tmpA, 18.0, true);

    // Spawn the climactic Apex Warden guardian setpiece in front of the Sunken Relic Vault
    this.combat.spawnVaultGuardian(this.monolithPos.x, this.monolithPos.z + 18, () => {
      this.onGuardianDefeated();
    });
  }

  onGuardianDefeated() {
    this.sectorComplete = true;
    this.engine.setAtmosphereTarget(0.35); // Calm post-storm aurora twilight
    this._showToast('VAULT WARDEN NEUTRALIZED', 'MONOLITH CARRIER WAVE STABILIZED', 6.5);
    this.activeLog = CLIMAX_LOG;
    this.logAutoFadeTimer = 34.0;
  }

  _showToast(header, detail, duration = 4.5) {
    this.toastHeader = header;
    this.toastDetail = detail;
    this.toastTimer = duration;
  }

  update(dt) {
    this.elapsed += dt;

    if (this.scanCooldown > 0) this.scanCooldown = Math.max(0, this.scanCooldown - dt);
    if (this.scanScreenFlash > 0) this.scanScreenFlash = Math.max(0, this.scanScreenFlash - dt * 2.2);
    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
    if (this.activeLog) {
      this.logAutoFadeTimer -= dt;
      if (this.logAutoFadeTimer <= 0) this.activeLog = null;
    }

    // 1. Animate setpiece ambience (flickering freighter lights, monolith rings, beacons)
    this._updateSetpieceAnimations(dt);

    // 2. Update expanding Scanner Ping wave & sweep reveal timers
    this._updateScannerWave(dt);

    // 3. Find nearest interactable Data Beacon or Relay Terminal
    this._updateInteractions(dt);

    // 4. Project highlighted HUD diamond markers
    this._updateHudMarkers();

    // 5. Refresh HUD snapshot
    const h = this.hudState;
    h.relaysOnline = this.relaysActivated;
    h.logsFound = this.logsDecrypted;
    h.monolithAwakened = this.monolithAwakened;
    h.sectorComplete = this.sectorComplete;
    h.scanReadyPct = this.scanCooldown <= 0 ? 100 : (1.0 - this.scanCooldown / SCAN_COOLDOWN) * 100;
    h.scanActive = this.scanActive;
    h.scanFlash = this.scanScreenFlash;
    h.activeLog = this.activeLog;
    h.toastVisible = this.toastTimer > 0;
    h.toastHeader = this.toastHeader;
    h.toastDetail = this.toastDetail;
  }

  _updateSetpieceAnimations(dt) {
    // Freighter & tower hazard light flicker
    for (let i = 0; i < this.flickerLights.length; i++) {
      const fl = this.flickerLights[i];
      const t = this.elapsed * 3.4 + fl.phase;
      const strobe = Math.sin(t) > 0.25 ? 1.0 : 0.14;
      const jitter = Math.sin(t * 7.3) > 0.82 ? 0.35 : 1.0;
      fl.light.intensity = fl.baseIntensity * strobe * jitter;
      fl.mat.emissiveIntensity = 0.4 + 2.4 * strobe * jitter;
    }

    // Sunken Relic Vault Monolith pulse (accelerates as more relays come online)
    if (this.monolithParts) {
      const mp = this.monolithParts;
      const power = this.monolithAwakened ? 2.6 : 0.65 + this.relaysActivated * 0.45;
      mp.coreRing.rotation.z += dt * 0.38 * power;
      mp.upperRing.rotation.z -= dt * 0.55 * power;
      mp.capstone.rotation.y += dt * 0.8 * power;
      mp.capstone.position.y = 23.2 + Math.sin(this.elapsed * 2.1 * power) * 0.55;

      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 2.6 * power);
      mp.matPulse.emissiveIntensity = (this.monolithAwakened ? 2.6 : 1.1 + this.relaysActivated * 0.4) + pulse * 0.9;
      mp.vaultLight.intensity = (this.monolithAwakened ? 68 : 26 + this.relaysActivated * 10) + pulse * 14;

      if (this.monolithAwakened) {
        const targetOpacity = this.sectorComplete ? 0.28 : 0.42 + pulse * 0.14;
        mp.beamMat.opacity += (targetOpacity - mp.beamMat.opacity) * (1.0 - Math.exp(-2.5 * dt));
      }
      if (mp.pingRevealTimer > 0) mp.pingRevealTimer = Math.max(0, mp.pingRevealTimer - dt);
    }

    // Data Beacons float & spin
    for (let i = 0; i < this.dataBeacons.length; i++) {
      const b = this.dataBeacons[i];
      b.core.rotation.y += dt * (b.decrypted ? 0.6 : 1.9);
      b.ring.rotation.x += dt * 1.4;
      b.core.position.y = 1.45 + Math.sin(this.elapsed * 2.8 + i) * 0.12;
      b.ring.position.y = b.core.position.y;
      if (b.pingRevealTimer > 0) b.pingRevealTimer = Math.max(0, b.pingRevealTimer - dt);
    }

    // Relay Terminals pulse
    for (let i = 0; i < this.relayTerminals.length; i++) {
      const r = this.relayTerminals[i];
      r.orb.rotation.y += dt * (r.activated ? 2.6 : 0.9);
      r.orb.position.y = 5.4 + Math.sin(this.elapsed * 2.4 + i) * 0.15;
      if (r.pingRevealTimer > 0) r.pingRevealTimer = Math.max(0, r.pingRevealTimer - dt);
    }
  }

  _updateScannerWave(dt) {
    // Decrement enemy ping timers
    const enemies = this.combat.enemies;
    for (let i = 0; i < enemies.length; i++) {
      if (enemies[i].pingRevealTimer > 0) {
        enemies[i].pingRevealTimer = Math.max(0, enemies[i].pingRevealTimer - dt);
      }
    }

    if (!this.scanActive) return;

    this.scanTimer += dt;
    const prevRadius = this.scanRadius;
    const t = Math.min(1.0, this.scanTimer / SCAN_DURATION);
    const ease = 1.0 - Math.pow(1.0 - t, 2.2);
    this.scanRadius = 1.0 + ease * SCAN_MAX_RADIUS;

    // Expand wireframe sphere & terrain-hugging amber ring
    this.scanSphere.scale.setScalar(this.scanRadius);
    this.scanRing.scale.setScalar(this.scanRadius * 1.03);

    const fade = t < 0.15 ? t / 0.15 : 1.0 - (t - 0.15) / 0.85;
    this.scanSphereMat.opacity = Math.max(0, fade * 0.34);
    this.scanRingMat.opacity = Math.max(0, fade * 0.65);

    // Sweep-reveal targets as the scanner ring passes over them
    const sweepCheck = (pos, obj) => {
      const d = pos.distanceTo(this.scanOrigin);
      if (d >= prevRadius - 4 && d <= this.scanRadius) {
        obj.pingRevealTimer = PING_REVEAL_TIME;
      }
    };

    for (let i = 0; i < this.dataBeacons.length; i++) {
      sweepCheck(this.dataBeacons[i].position, this.dataBeacons[i]);
    }
    for (let i = 0; i < this.relayTerminals.length; i++) {
      sweepCheck(this.relayTerminals[i].position, this.relayTerminals[i]);
    }
    if (this.monolithParts) {
      sweepCheck(this.monolithPos, this.monolithParts);
    }
    for (let i = 0; i < enemies.length; i++) {
      if (enemies[i].alive) {
        sweepCheck(enemies[i].position, enemies[i]);
      }
    }

    if (this.scanTimer >= SCAN_DURATION) {
      this.scanActive = false;
      this.scanSphere.visible = false;
      this.scanRing.visible = false;
    }
  }

  _updateInteractions(dt) {
    // Find closest Beacon or unactivated Relay within INTERACT_RANGE
    let best = null;
    let bestDist = INTERACT_RANGE;

    for (let i = 0; i < this.dataBeacons.length; i++) {
      const b = this.dataBeacons[i];
      const d = b.position.distanceTo(this.player.position);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }

    for (let i = 0; i < this.relayTerminals.length; i++) {
      const r = this.relayTerminals[i];
      if (r.activated) continue;
      const d = r.position.distanceTo(this.player.position);
      if (d < bestDist) {
        bestDist = d;
        best = r;
      }
    }

    this.nearestInteractable = best;

    // Progress active decryption / override bar
    if (this.decryptingTarget) {
      const d = this.decryptingTarget.position.distanceTo(this.player.position);
      if (d > INTERACT_RANGE + 2.2) {
        // Walked away before completion
        this.decryptingTarget = null;
        this.decryptTimer = 0;
      } else {
        this.decryptTimer += dt;
        if (this.decryptTimer >= DECRYPT_DURATION) {
          const done = this.decryptingTarget;
          this.decryptingTarget = null;
          this.decryptTimer = 0;
          this._completeInteraction(done);
        }
      }
    }

    const h = this.hudState;
    if (this.decryptingTarget) {
      h.promptVisible = true;
      h.decrypting = true;
      h.decryptPct = Math.min(100, (this.decryptTimer / DECRYPT_DURATION) * 100);
      h.promptText = this.decryptingTarget.type === 'relay'
        ? `BRIDGING ${this.decryptingTarget.label}...`
        : `DECRYPTING ${this.decryptingTarget.entry.title}...`;
    } else if (best) {
      h.promptVisible = true;
      h.decrypting = false;
      h.decryptPct = 0;
      h.promptText = best.type === 'relay'
        ? `ACTIVATE ${best.label}`
        : (best.decrypted ? `RE-READ: ${best.entry.title}` : `DECRYPT DATA BEACON`);
    } else {
      h.promptVisible = false;
      h.decrypting = false;
      h.decryptPct = 0;
      h.promptText = '';
    }
  }

  _updateHudMarkers() {
    if (!this.markerLayer) return;

    const halfW = window.innerWidth * 0.5;
    const halfH = window.innerHeight * 0.5;
    let cursor = 0;

    const pushMarker = (worldX, worldY, worldZ, kind, label, alpha = 1.0) => {
      if (cursor >= MAX_MARKERS) return;

      this._projVec.set(worldX, worldY, worldZ);
      const dist = this._projVec.distanceTo(this.player.position);
      this._projVec.project(this.camera);

      // Skip markers behind camera or outside viewport bounds
      if (
        this._projVec.z > 1.0 ||
        this._projVec.x < -0.96 || this._projVec.x > 0.96 ||
        this._projVec.y < -0.92 || this._projVec.y > 0.92
      ) {
        return;
      }

      const m = this.markers[cursor++];
      const sx = (this._projVec.x * halfW) + halfW;
      const sy = (-this._projVec.y * halfH) + halfH;

      m.el.style.display = 'flex';
      m.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      m.el.style.opacity = alpha.toFixed(2);

      if (m.lastKind !== kind) {
        m.lastKind = kind;
        m.el.className = `scan-marker ${kind}`;
      }
      if (m.lastTag !== label) {
        m.lastTag = label;
        m.tagEl.textContent = label;
      }
      const dStr = `${Math.round(dist)}M`;
      if (m.lastDist !== dStr) {
        m.lastDist = dStr;
        m.distEl.textContent = dStr;
      }
    };

    // 1. Pinged Data Beacons
    for (let i = 0; i < this.dataBeacons.length; i++) {
      const b = this.dataBeacons[i];
      if (b.pingRevealTimer <= 0) continue;
      const alpha = Math.min(1, b.pingRevealTimer / 1.2) * (b.decrypted ? 0.52 : 1.0);
      pushMarker(
        b.position.x, b.position.y + 2.3, b.position.z,
        'kind-lore',
        b.decrypted ? 'LOG [READ]' : `DATA BEACON 0${i + 1}`,
        alpha
      );
    }

    // 2. Pinged Relay Terminals
    for (let i = 0; i < this.relayTerminals.length; i++) {
      const r = this.relayTerminals[i];
      if (r.pingRevealTimer <= 0 || r.activated) continue;
      const alpha = Math.min(1, r.pingRevealTimer / 1.2);
      pushMarker(
        r.position.x, r.position.y + 6.2, r.position.z,
        'kind-relay',
        `RELAY 0${i + 1}`,
        alpha
      );
    }

    // 3. Pinged (or freshly awakened) Central Monolith
    if (this.monolithParts && this.monolithParts.pingRevealTimer > 0) {
      const alpha = Math.min(1, this.monolithParts.pingRevealTimer / 1.5);
      pushMarker(
        this.monolithPos.x, this.monolithPos.y + 24.5, this.monolithPos.z,
        'kind-monolith',
        this.monolithAwakened ? 'MONOLITH ACTIVE' : 'RELIC VAULT',
        alpha
      );
    }

    // 4. Pinged Alive Enemies
    const enemies = this.combat.enemies;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.alive || !e.pingRevealTimer || e.pingRevealTimer <= 0) continue;
      const alpha = Math.min(1, e.pingRevealTimer / 1.2);
      const yOff = e.type === 'guardian' ? 6.2 : (e.type === 'strider' ? 3.8 : 1.5);
      const label = e.type === 'guardian' ? 'APEX WARDEN' : (e.type === 'strider' ? 'STRIDER' : 'FROST-WASP');
      pushMarker(e.position.x, e.position.y + yOff, e.position.z, 'kind-hostile', label, alpha);
    }

    // Hide unused pooled markers
    for (let i = cursor; i < MAX_MARKERS; i++) {
      this.markers[i].el.style.display = 'none';
    }
  }
}
