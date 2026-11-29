import { Engine } from './engine.js';
import { World } from './world.js';
import { Player } from './player.js';
import { EffectsManager } from './particles.js';
import { CombatManager } from './enemies.js';
import { ViewmodelRig } from './viewmodel.js';
import { WeaponSystem } from './weapons.js';
import { POIManager } from './poi.js';
import { AudioSystem } from './audio.js';

// Bootstrap core systems
const viewport = document.getElementById('viewport');
const engine = new Engine(viewport);
const audio = new AudioSystem();
const world = new World(engine);
const player = new Player(engine, world, audio);
const fx = new EffectsManager(engine);
const combat = new CombatManager(engine, world, player, fx, audio);
const viewmodel = new ViewmodelRig(engine, player);
player.setViewmodel(viewmodel);
const poi = new POIManager(engine, world, player, combat, fx, audio, viewmodel);
const weapons = new WeaponSystem(engine, world, player, combat, fx, audio, viewmodel);

// Cache HUD & Overlay DOM references
const ui = {
  overlay: document.getElementById('overlay'),
  deployBtn: document.getElementById('deploy-btn'),
  hud: document.getElementById('hud'),
  coords: document.getElementById('hud-coords'),
  signals: document.getElementById('hud-signals'),
  alt: document.getElementById('hud-alt'),
  audioStatus: document.getElementById('hud-audio-status'),
  heading: document.getElementById('hud-heading'),
  cardinal: document.getElementById('hud-cardinal'),
  reticle: document.getElementById('reticle'),
  grappleText: document.getElementById('hud-grapple-text'),
  fuelBar: document.getElementById('hud-fuel-bar'),
  fuelPct: document.getElementById('hud-fuel-pct'),
  badgeSprint: document.getElementById('badge-sprint'),
  badgeSlide: document.getElementById('badge-slide'),
  badgeGlide: document.getElementById('badge-glide'),
  badgeGrapple: document.getElementById('badge-grapple'),
  // Vitals, Overdrive & Vignettes
  vitalsPanel: document.getElementById('hud-vitals'),
  shieldBar: document.getElementById('hud-shield-bar'),
  shieldVal: document.getElementById('hud-shield-val'),
  healthBar: document.getElementById('hud-health-bar'),
  healthVal: document.getElementById('hud-health-val'),
  overdriveRow: document.getElementById('hud-overdrive-row'),
  overdriveBar: document.getElementById('hud-overdrive-bar'),
  damageVignette: document.getElementById('damage-vignette'),
  scannerVignette: document.getElementById('scanner-vignette'),
  adsVignette: document.getElementById('ads-vignette'),
  redeployBanner: document.getElementById('redeploy-banner'),
  // Weapon HUD
  weaponPanel: document.getElementById('hud-weapon-panel'),
  slot0: document.getElementById('weapon-slot-0'),
  slot1: document.getElementById('weapon-slot-1'),
  weaponName: document.getElementById('hud-weapon-name'),
  weaponRole: document.getElementById('hud-weapon-role'),
  ammoCur: document.getElementById('hud-ammo-cur'),
  ammoMax: document.getElementById('hud-ammo-max'),
  weaponBar: document.getElementById('hud-weapon-bar'),
  weaponStatus: document.getElementById('hud-weapon-status'),
  // Objective, Scanner, Interact, Field Log & Boss Bar
  objText: document.getElementById('hud-objective-text'),
  objRelays: document.getElementById('hud-relays'),
  objLogs: document.getElementById('hud-logs'),
  scanStatus: document.getElementById('hud-scan-status'),
  interactPrompt: document.getElementById('interact-prompt'),
  interactText: document.getElementById('interact-text'),
  decryptTrack: document.getElementById('decrypt-track'),
  decryptFill: document.getElementById('decrypt-fill'),
  fieldLog: document.getElementById('field-log'),
  logCode: document.getElementById('log-code'),
  logTitle: document.getElementById('log-title'),
  logMeta: document.getElementById('log-meta'),
  logBody: document.getElementById('log-body'),
  toast: document.getElementById('signal-toast'),
  toastHeader: document.getElementById('toast-header'),
  toastDetail: document.getElementById('toast-detail'),
  bossWrap: document.getElementById('boss-bar-wrap'),
  bossName: document.getElementById('boss-name'),
  bossFill: document.getElementById('boss-fill'),
};

// Reusable audio telemetry object (zero per-frame allocations)
const audioState = {
  altitude: 0,
  speed: 0,
  isSliding: false,
  isGliding: false,
  isGrappling: false,
  atmosphereShift: 0,
};

// Cached HUD strings to avoid redundant DOM writes each frame
const hudCache = {
  coords: '',
  signals: '',
  alt: '',
  heading: '',
  cardinal: '',
  grappleText: '',
  fuelText: '',
  shieldVal: '',
  healthVal: '',
  weaponName: '',
  weaponRole: '',
  ammoCur: '',
  ammoMax: '',
  weaponStatus: '',
  objText: '',
  objRelays: '',
  objLogs: '',
  scanStatus: '',
  interactText: '',
  activeLogId: '',
  toastHeader: '',
};

function formatSignedCoord(n) {
  const sign = n < 0 ? '-' : '+';
  return sign + String(Math.abs(n)).padStart(3, '0');
}

function syncAudioBadge() {
  if (!ui.audioStatus) return;
  ui.audioStatus.textContent = audio.muted ? '[M] AUDIO MUTED' : '[M] AUDIO ON';
  ui.audioStatus.classList.toggle('muted', audio.muted);
}

function updateHUD(pState, wState, cState, poiState) {
  const coordsStr = `X ${formatSignedCoord(pState.x)} // Z ${formatSignedCoord(pState.z)}`;
  if (coordsStr !== hudCache.coords) {
    hudCache.coords = coordsStr;
    ui.coords.textContent = coordsStr;
  }

  const sigStr = cState.hostilesRemaining > 0
    ? `HOSTILES: ${String(cState.hostilesRemaining).padStart(2, '0')} / ${String(cState.totalHostiles).padStart(2, '0')}`
    : 'SECTOR CLEAR';
  if (sigStr !== hudCache.signals) {
    hudCache.signals = sigStr;
    ui.signals.textContent = sigStr;
    ui.signals.classList.toggle('clear', cState.hostilesRemaining === 0);
  }

  const altStr = `${pState.alt.toFixed(1)} M`;
  if (altStr !== hudCache.alt) {
    hudCache.alt = altStr;
    ui.alt.textContent = altStr;
  }

  const headingStr = `${String(pState.headingDeg).padStart(3, '0')}°`;
  if (headingStr !== hudCache.heading) {
    hudCache.heading = headingStr;
    ui.heading.textContent = headingStr;
  }

  if (pState.cardinal !== hudCache.cardinal) {
    hudCache.cardinal = pState.cardinal;
    ui.cardinal.textContent = pState.cardinal;
  }

  // Reticle: grapple state, firing bloom, hitmarkers, and iron-sight ADS fade
  ui.reticle.classList.toggle('grapple-ready', pState.grappleReady && !pState.isGrappling);
  ui.reticle.classList.toggle('grapple-active', pState.isGrappling);
  ui.reticle.classList.toggle('firing', wState.firingPulse);
  ui.reticle.classList.toggle('hit', wState.hitmarkerActive && !wState.hitmarkerCrit);
  ui.reticle.classList.toggle('hit-crit', wState.hitmarkerActive && wState.hitmarkerCrit);
  ui.reticle.classList.toggle('ads-active', wState.adsBlend > 0.35);

  if (ui.adsVignette) {
    ui.adsVignette.style.opacity = (wState.adsBlend * 0.72).toFixed(2);
  }

  let gText = '';
  if (pState.isGrappling) {
    gText = `[TETHER LOCKED // ${pState.grappleDist.toFixed(1)}M]`;
  } else if (pState.grappleReady) {
    gText = `[GRAPPLE ${pState.grappleDist.toFixed(1)}M]`;
  }
  if (gText !== hudCache.grappleText) {
    hudCache.grappleText = gText;
    ui.grappleText.textContent = gText;
  }

  // Jet Fuel bar
  const fuelStr = `${Math.round(pState.fuelPct)}%`;
  if (fuelStr !== hudCache.fuelText) {
    hudCache.fuelText = fuelStr;
    ui.fuelPct.textContent = fuelStr;
  }
  ui.fuelBar.style.width = `${pState.fuelPct.toFixed(1)}%`;
  ui.fuelBar.classList.toggle('low', pState.fuelPct < 25);

  // Mobility badges
  ui.badgeSprint.classList.toggle('active', pState.isSprinting);
  ui.badgeSlide.classList.toggle('active', pState.isSliding);
  ui.badgeGlide.classList.toggle('active', pState.isGliding);
  ui.badgeGrapple.classList.toggle('active', pState.isGrappling);
  ui.badgeGrapple.classList.toggle('amber', pState.isGrappling);

  // Shield, Health & Overdrive
  const shStr = String(Math.ceil(pState.shieldPct)).padStart(3, '0');
  if (shStr !== hudCache.shieldVal) {
    hudCache.shieldVal = shStr;
    ui.shieldVal.textContent = shStr;
  }
  ui.shieldBar.style.width = `${pState.shieldPct.toFixed(1)}%`;
  ui.shieldBar.classList.toggle('regen', pState.shieldRegen);

  const hpStr = String(Math.ceil(pState.healthPct)).padStart(3, '0');
  if (hpStr !== hudCache.healthVal) {
    hudCache.healthVal = hpStr;
    ui.healthVal.textContent = hpStr;
  }
  ui.healthBar.style.width = `${pState.healthPct.toFixed(1)}%`;
  ui.healthBar.classList.toggle('low', pState.healthPct < 35);

  const hasOverdrive = pState.overdrivePct > 0.5;
  ui.vitalsPanel.classList.toggle('overdrive', hasOverdrive);
  ui.overdriveRow.classList.toggle('active', hasOverdrive);
  if (hasOverdrive) {
    ui.overdriveBar.style.width = `${pState.overdrivePct.toFixed(1)}%`;
  }

  ui.damageVignette.style.opacity = pState.damageFlash.toFixed(2);
  ui.scannerVignette.style.opacity = (poiState.scanFlash * 0.65).toFixed(2);
  ui.redeployBanner.classList.toggle('visible', pState.isRespawning);

  // Weapon & Ammo HUD
  const isThermal = wState.activeIndex === 1;
  ui.weaponPanel.classList.toggle('thermal', isThermal);
  ui.slot0.classList.toggle('active', wState.activeIndex === 0);
  ui.slot1.classList.toggle('active', wState.activeIndex === 1);

  if (wState.name !== hudCache.weaponName) {
    hudCache.weaponName = wState.name;
    ui.weaponName.textContent = wState.name;
  }
  if (wState.role !== hudCache.weaponRole) {
    hudCache.weaponRole = wState.role;
    ui.weaponRole.textContent = wState.role;
  }

  const ammoCurStr = String(wState.ammo).padStart(2, '0');
  if (ammoCurStr !== hudCache.ammoCur) {
    hudCache.ammoCur = ammoCurStr;
    ui.ammoCur.textContent = ammoCurStr;
  }
  const ammoMaxStr = `/ ${String(wState.magSize).padStart(2, '0')}`;
  if (ammoMaxStr !== hudCache.ammoMax) {
    hudCache.ammoMax = ammoMaxStr;
    ui.ammoMax.textContent = ammoMaxStr;
  }
  ui.ammoCur.classList.toggle('low', wState.ammo <= Math.ceil(wState.magSize * 0.25));

  let barPct = 0;
  let statusStr = 'READY';
  if (wState.isReloading) {
    barPct = wState.reloadProgress * 100;
    statusStr = isThermal ? 'VENTING // RELOAD' : 'RELOADING';
  } else if (isThermal) {
    barPct = wState.heat * 100;
    statusStr = wState.heat > 0.65 ? 'THERMAL HOT' : 'THERMAL CELL';
  } else {
    barPct = (wState.ammo / wState.magSize) * 100;
    statusStr = wState.ammo === 0 ? 'EMPTY [R]' : 'CHAMBERED';
  }
  ui.weaponBar.style.width = `${barPct.toFixed(1)}%`;
  if (statusStr !== hudCache.weaponStatus) {
    hudCache.weaponStatus = statusStr;
    ui.weaponStatus.textContent = statusStr;
  }

  // Objective & Scanner Status
  let objStr = 'BRIDGE 3 VALLEY RELAYS TO POWER THE MONOLITH';
  if (poiState.sectorComplete) {
    objStr = 'MONOLITH SIGNAL RESTORED // FREE EXPLORATION';
  } else if (poiState.monolithAwakened) {
    objStr = 'DEFEAT THE APEX WARDEN AT THE RELIC VAULT';
  }
  if (objStr !== hudCache.objText) {
    hudCache.objText = objStr;
    ui.objText.textContent = objStr;
  }

  const relaysStr = `RELAYS ${poiState.relaysOnline}/${poiState.relaysTotal}`;
  if (relaysStr !== hudCache.objRelays) {
    hudCache.objRelays = relaysStr;
    ui.objRelays.textContent = relaysStr;
  }

  const logsStr = `LOGS ${poiState.logsFound}/${poiState.logsTotal}`;
  if (logsStr !== hudCache.objLogs) {
    hudCache.objLogs = logsStr;
    ui.objLogs.textContent = logsStr;
  }

  const scanStr = poiState.scanActive
    ? 'SCANNER: SWEEPING...'
    : (poiState.scanReadyPct >= 100 ? '[Q] SCANNER READY' : `SCANNER ${Math.round(poiState.scanReadyPct)}%`);
  if (scanStr !== hudCache.scanStatus) {
    hudCache.scanStatus = scanStr;
    ui.scanStatus.textContent = scanStr;
    ui.scanStatus.classList.toggle('ready', poiState.scanReadyPct >= 100 && !poiState.scanActive);
  }

  // Interact / Decryption Prompt
  ui.interactPrompt.classList.toggle('visible', poiState.promptVisible);
  if (poiState.promptText !== hudCache.interactText) {
    hudCache.interactText = poiState.promptText;
    ui.interactText.textContent = poiState.promptText;
  }
  ui.decryptTrack.classList.toggle('active', poiState.decrypting);
  if (poiState.decrypting) {
    ui.decryptFill.style.width = `${poiState.decryptPct.toFixed(1)}%`;
  }

  // Non-intrusive Field Log Overlay
  const log = poiState.activeLog;
  ui.fieldLog.classList.toggle('visible', !!log);
  if (log && log.id !== hudCache.activeLogId) {
    hudCache.activeLogId = log.id;
    ui.logCode.textContent = log.code;
    ui.logTitle.textContent = log.title;
    ui.logMeta.textContent = `${log.author} // ${log.timestamp}`;
    ui.logBody.innerHTML = log.body.map((p) => `<p>${p}</p>`).join('');
  } else if (!log) {
    hudCache.activeLogId = '';
  }

  // Radio Toast
  ui.toast.classList.toggle('visible', poiState.toastVisible);
  if (poiState.toastVisible && poiState.toastHeader !== hudCache.toastHeader) {
    hudCache.toastHeader = poiState.toastHeader;
    ui.toastHeader.textContent = poiState.toastHeader;
    ui.toastDetail.textContent = poiState.toastDetail;
  }

  // Climactic Guardian Boss Health Bar
  ui.bossWrap.classList.toggle('visible', cState.bossActive);
  if (cState.bossActive) {
    ui.bossName.textContent = cState.bossName;
    ui.bossFill.style.width = `${cState.bossHpPct.toFixed(1)}%`;
  }
}

// Unlock AudioContext cleanly on first pointer-lock user gesture
function deployAndUnlockAudio() {
  audio.unlock();
  syncAudioBadge();
  player.requestPointerLock();
}

ui.deployBtn.addEventListener('click', deployAndUnlockAudio);
ui.overlay.addEventListener('click', (e) => {
  if (e.target === ui.overlay) deployAndUnlockAudio();
});

// Global Mute Toggle (M)
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM' && !e.repeat) {
    audio.toggleMute();
    syncAudioBadge();
  }
});

document.addEventListener('pointerlockchange', () => {
  const isLocked = document.pointerLockElement === engine.renderer.domElement;
  ui.overlay.classList.toggle('hidden', isLocked);
  ui.hud.classList.toggle('hud-hidden', !isLocked);
});

// Main fixed-clamped loop
let lastTime = performance.now();
const MAX_DT = 0.05;

function animate(now) {
  requestAnimationFrame(animate);

  const dt = Math.min((now - lastTime) / 1000, MAX_DT);
  lastTime = now;

  // 1. Player locomotion & world camera update
  player.update(dt);
  engine.camera.updateMatrixWorld(true);
  engine.syncViewmodelCamera();

  // 2. Weapons, ADS & First-Person Armored Rig (tether anchors cleanly after left-wrist pose updates)
  weapons.update(dt);
  viewmodel.update(dt, weapons);
  player.updateTetherVisual();

  // 3. World, Combat & Atmospheric Lighting
  combat.update(dt);
  engine.updateAtmosphere(dt);
  world.update(dt, player.position, engine.atmosphereShift);
  engine.updateSunTracking(player.position);

  // 4. Procedural Wind, Drone & Movement Foley
  audioState.altitude = player.position.y;
  audioState.speed = Math.hypot(player.velocity.x, player.velocity.z);
  audioState.isSliding = player.isSliding;
  audioState.isGliding = player.isGliding;
  audioState.isGrappling = player.isGrappling;
  audioState.atmosphereShift = engine.atmosphereShift;
  audio.update(dt, audioState);

  // 5. POIs, Projected Markers, VFX & Dual-Pass Bloom Render
  poi.update(dt);
  fx.update(dt);

  updateHUD(player.hudState, weapons.hudState, combat.hudState, poi.hudState);
  engine.render();
}

syncAudioBadge();
requestAnimationFrame(animate);
