import { GameEngine } from './GameEngine.js';
import { FUR_PALETTES } from './SquirrelMesh.js';

function hasWebGL2Support() {
  try {
    const testCanvas = document.createElement('canvas');
    const gl = window.WebGL2RenderingContext && testCanvas.getContext('webgl2');
    if (!gl) return false;

    // Immediately release the temporary probe context so we don't hold a GPU slot
    const loseExt = gl.getExtension('WEBGL_lose_context');
    if (loseExt) loseExt.loseContext();
    return true;
  } catch {
    return false;
  }
}

function showBootError(title, message) {
  const existing = document.getElementById('tailspin-boot-error');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'tailspin-boot-error';
  overlay.setAttribute('role', 'alert');
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:999',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'padding:24px',
    'background:radial-gradient(circle at center, rgba(16,26,40,0.92), rgba(8,14,24,0.98))',
    'color:#fff',
    'font-family:system-ui,-apple-system,Segoe UI,sans-serif',
    'text-align:center'
  ].join(';');

  const card = document.createElement('div');
  card.style.cssText = [
    'max-width:460px',
    'background:rgba(18,30,42,0.96)',
    'border:3px solid #ff4d6d',
    'border-radius:20px',
    'padding:26px 28px',
    'box-shadow:0 20px 60px rgba(0,0,0,0.55)'
  ].join(';');

  const badge = document.createElement('div');
  badge.textContent = 'BOOT DIAGNOSTIC';
  badge.style.cssText = [
    'display:inline-block',
    'background:#ff2e63',
    'color:#fff',
    'font-size:11px',
    'font-weight:900',
    'letter-spacing:1.6px',
    'padding:4px 12px',
    'border-radius:99px',
    'margin-bottom:12px'
  ].join(';');

  const heading = document.createElement('h1');
  heading.textContent = String(title || 'STARTUP ERROR');
  heading.style.cssText = 'font-size:26px;font-weight:900;letter-spacing:1.5px;color:#ffba42;margin:0 0 10px;';

  const body = document.createElement('p');
  body.textContent = String(message || 'An unexpected error occurred.');
  body.style.cssText = 'font-size:14px;line-height:1.55;color:#dbe9f6;margin:0 0 20px;';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'RELOAD PARK';
  btn.style.cssText = [
    'cursor:pointer',
    'border:none',
    'background:linear-gradient(135deg,#ffba42,#ff6b35)',
    'color:#151e28',
    'font-size:13px',
    'font-weight:900',
    'letter-spacing:1px',
    'padding:11px 22px',
    'border-radius:11px'
  ].join(';');
  btn.addEventListener('click', () => window.location.reload());

  card.append(badge, heading, body, btn);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
}

function setContextLostBanner(visible) {
  let banner = document.getElementById('tailspin-gpu-restore');
  if (!visible) {
    if (banner) banner.remove();
    return;
  }
  if (banner) return;

  banner = document.createElement('div');
  banner.id = 'tailspin-gpu-restore';
  banner.setAttribute('role', 'status');
  banner.textContent = '⚡ RESTORING WEBGL GRAPHICS CONTEXT...';
  banner.style.cssText = [
    'position:fixed',
    'top:50%',
    'left:50%',
    'transform:translate(-50%,-50%)',
    'z-index:950',
    'background:rgba(16,26,36,0.95)',
    'border:2.5px solid #ffba42',
    'border-radius:14px',
    'padding:14px 22px',
    'color:#fff35c',
    'font:900 13px/1.2 system-ui,sans-serif',
    'letter-spacing:1.4px',
    'box-shadow:0 12px 36px rgba(0,0,0,0.5)'
  ].join(';');
  document.body.appendChild(banner);
}

function applyFurPreset(engine, preset) {
  if (!engine || engine._disposed || !engine.squirrel || !engine.squirrel.rig) return false;
  const key = String(preset || '').toLowerCase();
  const ok = typeof engine.squirrel.rig.setFurPreset === 'function'
    && engine.squirrel.rig.setFurPreset(key);
  if (ok && engine.juice && typeof engine.juice.setPawPalette === 'function') {
    const pal = FUR_PALETTES[key];
    if (pal) engine.juice.setPawPalette(pal.main, pal.cream);
  }
  return ok;
}

function applyFurPalette(engine, main, rich, dark, cream, wing = null) {
  if (!engine || engine._disposed || !engine.squirrel || !engine.squirrel.rig) return false;
  if (typeof engine.squirrel.rig.setFurPalette === 'function') {
    engine.squirrel.rig.setFurPalette(main, rich, dark, cream, wing);
  }
  if (engine.juice && typeof engine.juice.setPawPalette === 'function') {
    engine.juice.setPawPalette(main, cream);
  }
  return true;
}

function releaseHeldInputs(engine) {
  if (!engine || engine._disposed) return;
  if (typeof engine._releaseActiveInputs === 'function') {
    engine._releaseActiveInputs();
    return;
  }

  engine.mouseDragging = false;
  if (typeof engine._clearPhotoKeys === 'function') {
    engine._clearPhotoKeys();
  }

  const sq = engine.squirrel;
  if (sq) {
    if (typeof sq.resetInputs === 'function') {
      sq.resetInputs();
    } else {
      sq.jumpHeld = false;
      sq.doubleTapSprint = false;
      if (sq.keys) {
        sq.keys.forward = false;
        sq.keys.backward = false;
        sq.keys.left = false;
        sq.keys.right = false;
        sq.keys.sprint = false;
        sq.keys.jump = false;
        sq.keys.manual = false;
      }
    }
  }

  if (engine.mobile && typeof engine.mobile._releaseAllInputs === 'function') {
    engine.mobile._releaseAllInputs();
  }
}

/* =========================================================================
 * LIGHTWEIGHT 4-HZ PERFORMANCE TELEMETRY OVERLAY (Toggle with F3 or ?perf=1)
 * ========================================================================= */
function createPerfOverlay(engine) {
  const existing = document.getElementById('tailspin-perf-hud');
  if (existing) existing.remove();

  const el = document.createElement('div');
  el.id = 'tailspin-perf-hud';
  el.style.cssText = [
    'position:fixed',
    'left:14px',
    'top:50%',
    'transform:translateY(-50%)',
    'z-index:28',
    'pointer-events:none',
    'display:none',
    'background:rgba(12,18,28,0.86)',
    'border:1.5px solid rgba(126,232,250,0.5)',
    'border-radius:10px',
    'padding:7px 11px',
    'color:#7ee8fa',
    'font:700 11px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace',
    'white-space:pre',
    'box-shadow:0 6px 20px rgba(0,0,0,0.35)'
  ].join(';');
  document.body.appendChild(el);

  let visible = false;
  let timerId = 0;
  let lastText = '';

  const refresh = () => {
    if (!visible || document.hidden || !engine || engine._disposed) return;
    if (typeof engine.getPerformanceStats !== 'function') return;

    const s = engine.getPerformanceStats();
    const parkInfo = typeof engine.getParkInfo === 'function' ? engine.getParkInfo() : null;
    const park = (parkInfo && parkInfo.shortName)
      ? parkInfo.shortName
      : String(engine.currentPark || 'backyard').toUpperCase();
    const ink = engine.composer && typeof engine.composer.getQualityMode === 'function'
      ? engine.composer.getQualityMode().id.toUpperCase()
      : 'STD';
    const voices = engine.sound && typeof engine.sound.getAudioStats === 'function'
      ? engine.sound.getAudioStats().activeVoices
      : 0;
    const pos = engine.squirrel && engine.squirrel.position;
    const posStr = pos
      ? `${pos.x.toFixed(0)}, ${pos.y.toFixed(1)}, ${pos.z.toFixed(0)}`
      : '0, 0, 0';

    const nextText =
      `FPS:  ${s.fps}\n` +
      `CALL: ${s.calls}\n` +
      `TRIS: ${s.triangles.toLocaleString()}\n` +
      `GEOS: ${s.geometries}  TEX: ${s.textures}\n` +
      `SFX:  ${voices} voices\n` +
      `POS:  ${posStr}\n` +
      `PARK: ${park}\n` +
      `GFX:  ${ink} [F3]`;

    if (nextText !== lastText) {
      lastText = nextText;
      el.textContent = nextText;
    }
  };

  const setVisible = (flag) => {
    visible = Boolean(flag);
    el.style.display = visible ? 'block' : 'none';
    if (timerId) {
      clearInterval(timerId);
      timerId = 0;
    }
    if (visible) {
      refresh();
      timerId = window.setInterval(refresh, 250);
    }
  };

  const unsubPhoto = engine && engine.bus
    ? engine.bus.on('photoMode:changed', ({ active }) => {
      el.style.visibility = active ? 'hidden' : '';
      if (active && engine.sound && typeof engine.sound.hideMusicToast === 'function') {
        engine.sound.hideMusicToast();
      }
    })
    : null;

  return {
    toggle: () => setVisible(!visible),
    setVisible,
    dispose: () => {
      setVisible(false);
      if (unsubPhoto) unsubPhoto();
      if (el.parentNode) el.parentNode.removeChild(el);
    }
  };
}

function applyUrlLaunchOptions(engine, perfOverlay) {
  let params;
  try {
    params = new URLSearchParams(window.location.search);
  } catch {
    return;
  }

  const rawPark = (params.get('park') || '').trim().toLowerCase();
  if (rawPark && typeof engine.switchPark === 'function') {
    engine.switchPark(rawPark);
  }

  const mode = (params.get('mode') || '').trim().toLowerCase();
  if (mode && typeof engine._startMode === 'function') {
    if (mode === 'attack' || mode === 'score' || mode === 'scoreattack') {
      engine._startMode(true, false);
    } else if (mode === 'free' || mode === 'freeroam') {
      engine._startMode(false, false);
    }
  }

  const mood = (params.get('mood') || '').trim();
  if (mood && typeof engine.setLightingMood === 'function') {
    engine.setLightingMood(mood);
  }

  const gfx = (params.get('gfx') || '').trim().toLowerCase();
  if (gfx && engine.composer && typeof engine.composer.setQualityMode === 'function') {
    if (engine.composer.setQualityMode(gfx)) {
      const lbl = document.getElementById('style-label');
      if (lbl) lbl.textContent = engine.composer.getQualityMode().label;
    }
  }

  const toon = (params.get('toon') || '').trim().toLowerCase();
  if (toon && engine.styleKit && typeof engine.styleKit.setToonPreset === 'function') {
    engine.styleKit.setToonPreset(toon, engine.scene);
  }

  const sandbox = (params.get('sandbox') || '').trim().toLowerCase();
  if ((sandbox === '1' || sandbox === 'true') && engine.wardrobe) {
    if (typeof engine.wardrobe.setSandboxUnlockAll === 'function') {
      engine.wardrobe.setSandboxUnlockAll(true, false);
    } else if (engine.wardrobe.state) {
      engine.wardrobe.state.sandboxUnlockAll = true;
      engine.wardrobe.render();
    }
    if (typeof engine._syncCharacterUnlocks === 'function') {
      engine._syncCharacterUnlocks();
    }
  }

  const charId = (params.get('char') || '').trim().toLowerCase();
  if (charId && engine.characters && typeof engine.characters.selectCharacter === 'function') {
    const match = engine.characters.getRoster().find((c) => c.id.toLowerCase() === charId);
    if (match) engine.characters.selectCharacter(match.id, true);
  }

  const fur = (params.get('fur') || '').trim().toLowerCase();
  if (fur) {
    applyFurPreset(engine, fur);
  }

  const timeScale = params.get('timescale');
  if (timeScale !== null && timeScale.trim() !== '' && typeof engine.setTimeScale === 'function') {
    const n = Number(timeScale);
    if (Number.isFinite(n)) engine.setTimeScale(n);
  }

  const touch = (params.get('touch') || '').trim().toLowerCase();
  if (engine.mobile && typeof engine.mobile.setEnabled === 'function') {
    if (touch === '1' || touch === 'true') engine.mobile.setEnabled(true);
    else if (touch === '0' || touch === 'false') engine.mobile.setEnabled(false);
  }

  const hudFlag = (params.get('hud') || '').trim().toLowerCase();
  if ((hudFlag === '0' || hudFlag === 'false') && engine.hud && typeof engine.hud.setMinimalMode === 'function') {
    engine.hud.setMinimalMode(true);
  }

  const mute = (params.get('mute') || '').trim().toLowerCase();
  if ((mute === '1' || mute === 'true') && typeof engine._toggleMute === 'function' && engine.sound && !engine.sound.muted) {
    engine._toggleMute();
  }

  const perf = (params.get('perf') || '').trim().toLowerCase();
  if (perf === '1' || perf === 'true') {
    perfOverlay.setVisible(true);
  }

  if (typeof engine._syncMenuUI === 'function') {
    engine._syncMenuUI();
  }
  if (typeof engine._syncScreensUI === 'function') {
    engine._syncScreensUI();
  }
}

let installedPlugins = new WeakSet();

function installSinglePlugin(engine, plugin, label = 'plugin') {
  if (!engine || engine._disposed || !plugin) return;
  if ((typeof plugin === 'object' || typeof plugin === 'function') && installedPlugins.has(plugin)) {
    return;
  }
  try {
    if (typeof plugin === 'function') {
      plugin(engine);
      installedPlugins.add(plugin);
    } else if (typeof plugin.install === 'function') {
      plugin.install(engine);
      installedPlugins.add(plugin);
    }
  } catch (err) {
    console.error(`[TAILSPIN] ${label} failed to initialize:`, err);
  }
}

function runQueuedPlugins(engine) {
  const queue = window.TAILSPIN_PLUGINS;
  if (!Array.isArray(queue) || queue.length === 0) return;

  for (let i = 0; i < queue.length; i++) {
    installSinglePlugin(engine, queue[i], `Plugin #${i}`);
  }
}

function attachRuntimeGuards(engine, perfOverlay) {
  const cleanups = [];
  const on = (target, type, fn, opts) => {
    if (!target) return;
    target.addEventListener(type, fn, opts);
    cleanups.push(() => target.removeEventListener(type, fn, opts));
  };

  let lostWasPlaying = false;
  let contextLost = false;

  // Prevent stuck movement keys on Alt-Tab / window blur / tab switches / mobile bfcache
  on(window, 'blur', () => releaseHeldInputs(engine));
  on(window, 'pagehide', () => releaseHeldInputs(engine));
  on(window, 'pageshow', (e) => {
    if (e.persisted) {
      releaseHeldInputs(engine);
      if (engine.clock && typeof engine.clock.getDelta === 'function') {
        engine.clock.getDelta();
      }
    }
  });

  on(document, 'visibilitychange', () => {
    if (document.hidden) {
      releaseHeldInputs(engine);
    } else if (engine.clock && typeof engine.clock.getDelta === 'function') {
      engine.clock.getDelta();
    }
  });

  // F3 toggles the lightweight Performance Diagnostics HUD
  on(window, 'keydown', (e) => {
    if (e.code !== 'F3' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    const tag = target && target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (target && target.isContentEditable)) return;
    e.preventDefault();
    perfOverlay.toggle();
  });

  // Guard WebGL context loss & full procedural texture restoration (GPU sleep / mobile tab switching)
  const canvas = engine.renderer && engine.renderer.domElement;
  if (canvas) {
    on(canvas, 'webglcontextlost', (e) => {
      e.preventDefault();
      if (contextLost) return;
      contextLost = true;
      lostWasPlaying = Boolean(engine.gameActive && engine.uiScreen === 'PLAYING');

      releaseHeldInputs(engine);
      engine.gameActive = false;

      // Pause RAF loop cleanly so we don't spam WebGL errors or tick timers while context is lost
      if (engine._rafId) {
        cancelAnimationFrame(engine._rafId);
        engine._rafId = 0;
      }

      setContextLostBanner(true);
      console.warn('[TAILSPIN] WebGL context lost — waiting for GPU restore.');
    });

    on(canvas, 'webglcontextrestored', () => {
      contextLost = false;
      setContextLostBanner(false);
      if (engine._disposed) return;

      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);

      if (engine.renderer) {
        engine.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, engine._maxDpr || 2));
        engine.renderer.setSize(w, h);
      }
      if (engine.styleKit) {
        if (typeof engine.styleKit.refreshTextures === 'function') {
          engine.styleKit.refreshTextures();
        } else {
          if (engine.styleKit._gradients && typeof engine.styleKit._gradients.values === 'function') {
            for (const grad of engine.styleKit._gradients.values()) {
              if (grad) grad.needsUpdate = true;
            }
          } else if (engine.styleKit.toonGradient) {
            engine.styleKit.toonGradient.needsUpdate = true;
          }
          if (engine.styleKit.textures) {
            for (const tex of Object.values(engine.styleKit.textures)) {
              if (tex) tex.needsUpdate = true;
            }
          }
        }
      }
      if (engine.world && typeof engine.world.refreshProceduralTextures === 'function') {
        engine.world.refreshProceduralTextures();
      }
      if (engine.squirrel && engine.squirrel._shadowTex) {
        engine.squirrel._shadowTex.needsUpdate = true;
      }
      if (engine.composer) {
        if (typeof engine.composer.reallocate === 'function') {
          engine.composer.reallocate(w, h);
        } else if (typeof engine.composer.resize === 'function') {
          engine.composer._rtW = 0;
          engine.composer.resize(w, h);
        }
      }
      if (engine.juice && typeof engine.juice.resize === 'function') {
        engine.juice.resize();
      }
      if (engine.clock && typeof engine.clock.getDelta === 'function') {
        engine.clock.getDelta();
      }

      // If the player was actively playing, open the Pause overlay so they resume cleanly
      if (lostWasPlaying && !engine.runFinished && typeof engine.openPauseMenu === 'function') {
        engine.openPauseMenu();
      }
      lostWasPlaying = false;

      if (!engine._rafId && typeof engine._boundAnimate === 'function') {
        engine._rafId = requestAnimationFrame(engine._boundAnimate);
      }
      console.info('[TAILSPIN] WebGL context restored.');
    });
  }

  return () => {
    for (let i = 0; i < cleanups.length; i++) cleanups[i]();
    cleanups.length = 0;
  };
}

let activePerfOverlay = null;
let detachGuards = null;

function bootTailspin() {
  if (window.__TAILSPIN__) return window.__TAILSPIN__;

  if (!hasWebGL2Support()) {
    showBootError(
      'WEBGL 2 REQUIRED',
      'Your browser or device currently has WebGL 2 disabled. Enable hardware acceleration or try a modern WebGL 2-capable browser to play TAILSPIN.'
    );
    return null;
  }

  try {
    const engine = new GameEngine();
    window.__TAILSPIN__ = engine;

    activePerfOverlay = createPerfOverlay(engine);
    detachGuards = attachRuntimeGuards(engine, activePerfOverlay);

    applyUrlLaunchOptions(engine, activePerfOverlay);
    runQueuedPlugins(engine);

    return engine;
  } catch (err) {
    console.error('[TAILSPIN] Failed to initialize GameEngine:', err);
    showBootError(
      'PARK FAILED TO LOAD',
      `An unexpected error interrupted startup (${err && err.message ? err.message : 'Unknown error'}). Try reloading the page.`
    );
    return null;
  }
}

function rebootTailspin() {
  setContextLostBanner(false);
  const bootErr = document.getElementById('tailspin-boot-error');
  if (bootErr) bootErr.remove();

  if (detachGuards) {
    detachGuards();
    detachGuards = null;
  }
  if (activePerfOverlay) {
    activePerfOverlay.dispose();
    activePerfOverlay = null;
  }
  if (window.__TAILSPIN__ && typeof window.__TAILSPIN__.dispose === 'function') {
    window.__TAILSPIN__.dispose();
  }
  window.__TAILSPIN__ = null;
  installedPlugins = new WeakSet();
  return bootTailspin();
}

// Public runtime helper API for future plugins & developer tools
window.__TAILSPIN_API__ = {
  boot: bootTailspin,
  reboot: rebootTailspin,
  releaseInputs: () => releaseHeldInputs(window.__TAILSPIN__),
  togglePerfOverlay: () => activePerfOverlay && activePerfOverlay.toggle(),
  toggleMute: () => window.__TAILSPIN__ && window.__TAILSPIN__._toggleMute(),
  openMenu: (tab = 'settings') => window.__TAILSPIN__ && window.__TAILSPIN__.openPauseMenu(tab),
  getParks: () => (window.__TAILSPIN__ && typeof window.__TAILSPIN__.getRegisteredParks === 'function')
    ? window.__TAILSPIN__.getRegisteredParks()
    : [],
  switchPark: (parkId) => window.__TAILSPIN__ && window.__TAILSPIN__.switchPark(parkId),
  cyclePark: () => window.__TAILSPIN__ && window.__TAILSPIN__.cyclePark(),
  setMood: (mood) => window.__TAILSPIN__ && window.__TAILSPIN__.setLightingMood(mood),
  setTimeScale: (scale) => window.__TAILSPIN__ && window.__TAILSPIN__.setTimeScale(scale),
  setCharacter: (id) => {
    const eng = window.__TAILSPIN__;
    if (!eng || !eng.characters) return false;
    return eng.characters.selectCharacter(id, true);
  },
  getFurPresets: () => Object.keys(FUR_PALETTES),
  setFurPreset: (preset) => applyFurPreset(window.__TAILSPIN__, preset),
  setFurPalette: (main, rich, dark, cream, wing = null) =>
    applyFurPalette(window.__TAILSPIN__, main, rich, dark, cream, wing),
  setQuality: (mode) => {
    const eng = window.__TAILSPIN__;
    if (!eng || eng._disposed || !eng.composer || typeof eng.composer.setQualityMode !== 'function') return false;
    const ok = eng.composer.setQualityMode(mode);
    if (ok) {
      const lbl = document.getElementById('style-label');
      if (lbl) lbl.textContent = eng.composer.getQualityMode().label;
    }
    return ok;
  },
  setToonPreset: (preset) => {
    const eng = window.__TAILSPIN__;
    return Boolean(eng && !eng._disposed && eng.styleKit && eng.styleKit.setToonPreset(preset, eng.scene));
  },
  getStats: () => {
    const eng = window.__TAILSPIN__;
    if (!eng || eng._disposed) return null;
    return {
      perf: typeof eng.getPerformanceStats === 'function' ? { ...eng.getPerformanceStats() } : null,
      audio: eng.sound && typeof eng.sound.getAudioStats === 'function' ? { ...eng.sound.getAudioStats() } : null,
      tricks: eng.tricks && typeof eng.tricks.getStats === 'function' ? eng.tricks.getStats() : null
    };
  },
  screenshot: () => window.__TAILSPIN__ && window.__TAILSPIN__.captureScreenshot(),
  registerPlugin: (plugin) => {
    if (!Array.isArray(window.TAILSPIN_PLUGINS)) window.TAILSPIN_PLUGINS = [];
    if (window.TAILSPIN_PLUGINS.indexOf(plugin) === -1) {
      window.TAILSPIN_PLUGINS.push(plugin);
    }
    if (window.__TAILSPIN__) {
      installSinglePlugin(window.__TAILSPIN__, plugin, 'Live plugin');
    }
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootTailspin, { once: true });
} else {
  bootTailspin();
}
