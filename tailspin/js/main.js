import { GameEngine } from './GameEngine.js';

function hasWebGLSupport() {
  try {
    const testCanvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
      (testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'))
    );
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

  overlay.innerHTML = `
    <div style="max-width:460px;background:rgba(18,30,42,0.96);border:3px solid #ff4d6d;border-radius:20px;padding:26px 28px;box-shadow:0 20px 60px rgba(0,0,0,0.55);">
      <div style="display:inline-block;background:#ff2e63;color:#fff;font-size:11px;font-weight:900;letter-spacing:1.6px;padding:4px 12px;border-radius:99px;margin-bottom:12px;">
        BOOT DIAGNOSTIC
      </div>
      <h1 style="font-size:26px;font-weight:900;letter-spacing:1.5px;color:#ffba42;margin:0 0 10px;">${title}</h1>
      <p style="font-size:14px;line-height:1.55;color:#dbe9f6;margin:0 0 20px;">${message}</p>
      <button type="button" onclick="location.reload()" style="cursor:pointer;border:none;background:linear-gradient(135deg,#ffba42,#ff6b35);color:#151e28;font-size:13px;font-weight:900;letter-spacing:1px;padding:11px 22px;border-radius:11px;">
        RELOAD PARK
      </button>
    </div>
  `;

  document.body.appendChild(overlay);
}

function releaseHeldInputs(engine) {
  if (!engine) return;
  engine.mouseDragging = false;

  const sq = engine.squirrel;
  if (sq) {
    sq.jumpHeld = false;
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

function attachRuntimeGuards(engine) {
  // Prevent stuck movement keys on Alt-Tab / window blur / tab switches
  window.addEventListener('blur', () => releaseHeldInputs(engine));

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      releaseHeldInputs(engine);
    } else if (engine.clock && typeof engine.clock.getDelta === 'function') {
      // Flush elapsed background time so returning to the tab stays smooth
      engine.clock.getDelta();
    }
  });

  // Guard WebGL context loss/restoration (common on GPU sleep or mobile tab switching)
  const canvas = engine.renderer && engine.renderer.domElement;
  if (canvas) {
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      releaseHeldInputs(engine);
      console.warn('[TAILSPIN] WebGL context lost — waiting for GPU restore.');
    });

    canvas.addEventListener('webglcontextrestored', () => {
      if (engine.clock && typeof engine.clock.getDelta === 'function') {
        engine.clock.getDelta();
      }
      console.info('[TAILSPIN] WebGL context restored.');
    });
  }
}

function bootTailspin() {
  if (window.__TAILSPIN__) return;

  if (!hasWebGLSupport()) {
    showBootError(
      'WEBGL REQUIRED',
      'Your browser or device currently has WebGL disabled. Enable hardware acceleration or try a modern WebGL-capable browser to play TAILSPIN.'
    );
    return;
  }

  try {
    const engine = new GameEngine();
    window.__TAILSPIN__ = engine;
    attachRuntimeGuards(engine);
  } catch (err) {
    console.error('[TAILSPIN] Failed to initialize GameEngine:', err);
    showBootError(
      'PARK FAILED TO LOAD',
      `An unexpected error interrupted startup (${err && err.message ? err.message : 'Unknown error'}). Try reloading the page.`
    );
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootTailspin, { once: true });
} else {
  bootTailspin();
}
