import { Engine } from './engine.js';
import { World } from './world.js';
import { Player } from './player.js';

// Bootstrap core systems
const viewport = document.getElementById('viewport');
const engine = new Engine(viewport);
const world = new World(engine);
const player = new Player(engine, world);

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
};

// Cached HUD strings to prevent redundant DOM writes each frame
const hudCache = {
  coords: '',
  alt: '',
  heading: '',
  cardinal: '',
  grappleText: '',
  fuelText: '',
};

function formatSignedCoord(n) {
  const sign = n < 0 ? '-' : '+';
  return sign + String(Math.abs(n)).padStart(3, '0');
}

function updateHUD(state) {
  const coordsStr = `X ${formatSignedCoord(state.x)} // Z ${formatSignedCoord(state.z)}`;
  if (coordsStr !== hudCache.coords) {
    hudCache.coords = coordsStr;
    ui.coords.textContent = coordsStr;
  }

  const altStr = `${state.alt.toFixed(1)} M`;
  if (altStr !== hudCache.alt) {
    hudCache.alt = altStr;
    ui.alt.textContent = altStr;
  }

  const headingStr = `${String(state.headingDeg).padStart(3, '0')}°`;
  if (headingStr !== hudCache.heading) {
    hudCache.heading = headingStr;
    ui.heading.textContent = headingStr;
  }

  if (state.cardinal !== hudCache.cardinal) {
    hudCache.cardinal = state.cardinal;
    ui.cardinal.textContent = state.cardinal;
  }

  // Reticle & Grapple range feedback
  ui.reticle.classList.toggle('grapple-ready', state.grappleReady && !state.isGrappling);
  ui.reticle.classList.toggle('grapple-active', state.isGrappling);

  let gText = '';
  if (state.isGrappling) {
    gText = `[TETHER LOCKED // ${state.grappleDist.toFixed(1)}M]`;
  } else if (state.grappleReady) {
    gText = `[GRAPPLE ${state.grappleDist.toFixed(1)}M]`;
  }
  if (gText !== hudCache.grappleText) {
    hudCache.grappleText = gText;
    ui.grappleText.textContent = gText;
  }

  // Jet Fuel bar
  const pctInt = Math.round(state.fuelPct);
  const fuelStr = `${pctInt}%`;
  if (fuelStr !== hudCache.fuelText) {
    hudCache.fuelText = fuelStr;
    ui.fuelPct.textContent = fuelStr;
  }
  ui.fuelBar.style.width = `${state.fuelPct.toFixed(1)}%`;
  ui.fuelBar.classList.toggle('low', state.fuelPct < 25);

  // Mobility state badges
  ui.badgeSprint.classList.toggle('active', state.isSprinting);
  ui.badgeSlide.classList.toggle('active', state.isSliding);
  ui.badgeGlide.classList.toggle('active', state.isGliding);
  ui.badgeGrapple.classList.toggle('active', state.isGrappling);
  ui.badgeGrapple.classList.toggle('amber', state.isGrappling);
}

// Pointer lock triggers (clicking deploy button or anywhere on overlay)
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
const MAX_DT = 0.05; // Prevents physics tunneling on tab-switch or lag spikes

function animate(now) {
  requestAnimationFrame(animate);

  const dt = Math.min((now - lastTime) / 1000, MAX_DT);
  lastTime = now;

  // Player movement updates when pointer is locked; snow & beacons stay alive on title screen
  player.update(dt);
  world.update(dt, player.position);
  engine.updateSunTracking(player.position);

  updateHUD(player.hudState);
  engine.render();
}

requestAnimationFrame(animate);
