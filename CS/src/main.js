import { Engine } from './engine.js';
import { World } from './world.js';
import { Player } from './player.js';
import { WeaponSystem } from './weapons.js';

// Bootstrap core systems
const viewport = document.getElementById('viewport');
const engine = new Engine(viewport);
const world = new World(engine);
const player = new Player(engine, world);
const weapons = new WeaponSystem(engine, world, player);

// Cache HUD & Overlay DOM references
const ui = {
  overlay: document.getElementById('overlay'),
  deployBtn: document.getElementById('deploy-btn'),
  hud: document.getElementById('hud'),
  coords: document.getElementById('hud-coords'),
  alt: document.getElementById('hud-alt'),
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
};

// Cached HUD strings to prevent redundant DOM writes each frame
const hudCache = {
  coords: '',
  alt: '',
  heading: '',
  cardinal: '',
  grappleText: '',
  fuelText: '',
  weaponName: '',
  weaponRole: '',
  ammoCur: '',
  ammoMax: '',
  weaponStatus: '',
};

function formatSignedCoord(n) {
  const sign = n < 0 ? '-' : '+';
  return sign + String(Math.abs(n)).padStart(3, '0');
}

function updateHUD(pState, wState) {
  const coordsStr = `X ${formatSignedCoord(pState.x)} // Z ${formatSignedCoord(pState.z)}`;
  if (coordsStr !== hudCache.coords) {
    hudCache.coords = coordsStr;
    ui.coords.textContent = coordsStr;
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

  // Reticle: grapple state + subtle firing kick bloom
  ui.reticle.classList.toggle('grapple-ready', pState.grappleReady && !pState.isGrappling);
  ui.reticle.classList.toggle('grapple-active', pState.isGrappling);
  ui.reticle.classList.toggle('firing', wState.firingPulse);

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
  const pctInt = Math.round(pState.fuelPct);
  const fuelStr = `${pctInt}%`;
  if (fuelStr !== hudCache.fuelText) {
    hudCache.fuelText = fuelStr;
    ui.fuelPct.textContent = fuelStr;
  }
  ui.fuelBar.style.width = `${pState.fuelPct.toFixed(1)}%`;
  ui.fuelBar.classList.toggle('low', pState.fuelPct < 25);

  // Mobility state badges
  ui.badgeSprint.classList.toggle('active', pState.isSprinting);
  ui.badgeSlide.classList.toggle('active', pState.isSliding);
  ui.badgeGlide.classList.toggle('active', pState.isGliding);
  ui.badgeGrapple.classList.toggle('active', pState.isGrappling);
  ui.badgeGrapple.classList.toggle('amber', pState.isGrappling);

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

  // Secondary bar shows Reload Progress while reloading, Thermal Heat on Helios, or Ammo ratio on Vanguard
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
}

// Pointer lock triggers
ui.deployBtn.addEventListener('click', () => player.requestPointerLock());
ui.overlay.addEventListener('click', (e) => {
  if (e.target === ui.overlay) player.requestPointerLock();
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

  player.update(dt);
  weapons.update(dt);
  world.update(dt, player.position);
  engine.updateSunTracking(player.position);

  updateHUD(player.hudState, weapons.hudState);
  engine.render();
}

requestAnimationFrame(animate);
