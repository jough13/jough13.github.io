const TWO_PI = Math.PI * 2;
const ELEVATION_THRESHOLD = 3.5;
const HEADING_EPSILON = 0.0008;
const STALE_PRUNE_FRAMES = 180;
const ACORN_RESCAN_INTERVAL_FRAMES = 10;
const ACORN_RESCAN_MOVE_SQ = 1.2 * 1.2;

export class CompassHUD {
  constructor() {
    this.bar = document.getElementById('compass-bar');
    this.ticksEl = document.getElementById('compass-ticks');
    this.markersEl = document.getElementById('compass-markers');

    // Visible horizontal field of view on the compass strip (±85° = 170° total)
    this.halfFovRad = (85 * Math.PI) / 180;
    this.invHalfFovRad = 1 / this.halfFovRad;
    this.maxRange = Infinity;
    this._visible = true;
    this._trackAcorns = true;
    this._lastShifted = null;
    this._lastHeading = NaN;

    // Nearest-acorn scan cache (avoids scanning 150+ acorns every single frame)
    this._cachedNearestAcorn = null;
    this._lastAcornRef = null;
    this._lastAcornLen = -1;
    this._lastAcornScanX = NaN;
    this._lastAcornScanY = NaN;
    this._lastAcornScanZ = NaN;
    this._acornScanCountdown = 0;

    // Build cardinal, intercardinal & minor degree ticks once (every 15°, batched via DocumentFragment)
    this.tickNodes = [];
    const labels = {
      0: 'N',
      45: 'NE',
      90: 'E',
      135: 'SE',
      '-180': 'S',
      '-135': 'SW',
      '-90': 'W',
      '-45': 'NW'
    };

    if (this.ticksEl) {
      this.ticksEl.textContent = '';
      const frag = document.createDocumentFragment();

      for (let deg = -180; deg < 180; deg += 15) {
        const label = labels[deg] || '';
        const isCardinal = label.length === 1;
        const isInter = label.length === 2;

        const el = document.createElement('div');
        el.className = `compass-tick ${isCardinal ? 'cardinal' : (isInter ? 'inter' : 'minor')}`;

        const mark = document.createElement('span');
        mark.className = 'tick-mark';
        el.appendChild(mark);

        if (label) {
          const lbl = document.createElement('span');
          lbl.className = 'tick-lbl';
          lbl.textContent = label;
          el.appendChild(lbl);
        }

        frag.appendChild(el);
        this.tickNodes.push({
          rad: (deg * Math.PI) / 180,
          el,
          visible: true,
          lastLeftKey: -1,
          lastOpKey: -1
        });
      }

      this.ticksEl.appendChild(frag);
    }

    // Reusable marker DOM nodes for expansion targets, custom waypoints & nearest Golden Acorn
    this.targetNodes = new Map();
    this._customWaypoints = new Map();
    this._activeTargetIds = new Set();

    this.acornEntry = null;
    if (this.markersEl) {
      this.markersEl.textContent = '';
      const el = document.createElement('div');
      el.className = 'compass-marker acorn';

      const dot = document.createElement('span');
      dot.className = 'cm-dot';
      dot.textContent = '🌰';

      const distEl = document.createElement('span');
      distEl.className = 'cm-dist';

      el.append(dot, distEl);
      this.markersEl.appendChild(el);

      this.acornEntry = {
        el,
        distEl,
        visible: true,
        lastLeftKey: -1,
        lastOpKey: -1,
        lastDistKey: -1,
        lastZ: ''
      };
    }
  }

  /* =========================================================================
   * EXTENSIBILITY API (Custom Waypoints, Range, FOV & Visibility Controls)
   * ========================================================================= */
  setVisible(flag) {
    const next = Boolean(flag);
    if (next && !this._visible) {
      this._lastHeading = NaN; // Snap ticks immediately when re-shown (e.g. exiting Photo Mode)
    }
    this._visible = next;
    if (this.bar) this.bar.style.display = this._visible ? '' : 'none';
  }

  setAcornTracking(enabled) {
    this._trackAcorns = Boolean(enabled);
    if (!this._trackAcorns && this.acornEntry) {
      this._hideEntry(this.acornEntry);
    } else if (this._trackAcorns) {
      this._acornScanCountdown = 0;
    }
  }

  setMaxRange(meters = Infinity) {
    const val = Number(meters);
    this.maxRange = Number.isFinite(val) && val > 0 ? val : Infinity;
  }

  setFovDegrees(totalDegrees = 170) {
    const clamped = Math.max(60, Math.min(260, Number(totalDegrees) || 170));
    this.halfFovRad = ((clamped * 0.5) * Math.PI) / 180;
    this.invHalfFovRad = 1 / this.halfFovRad;
    this._lastHeading = NaN; // Force tick refresh on next frame
  }

  setWaypoint(id, cfg) {
    if (!id || !cfg || !cfg.pos) return;
    const key = String(id);
    this._customWaypoints.set(key, {
      id: `wp_${key}`,
      icon: cfg.icon || '★',
      color: cfg.color || '#7ee8fa',
      pos: cfg.pos,
      chasing: Boolean(cfg.chasing),
      annoyed: Boolean(cfg.annoyed),
      clampAtEdges: cfg.clampAtEdges !== undefined ? Boolean(cfg.clampAtEdges) : true,
      isWaypoint: true
    });
  }

  removeWaypoint(id) {
    const key = String(id);
    this._customWaypoints.delete(key);
    const nodeId = `wp_${key}`;
    const entry = this.targetNodes.get(nodeId);
    if (entry) {
      if (entry.el && entry.el.parentNode) entry.el.parentNode.removeChild(entry.el);
      this.targetNodes.delete(nodeId);
    }
  }

  clearWaypoints() {
    for (const key of this._customWaypoints.keys()) {
      const nodeId = `wp_${key}`;
      const entry = this.targetNodes.get(nodeId);
      if (entry) {
        if (entry.el && entry.el.parentNode) entry.el.parentNode.removeChild(entry.el);
        this.targetNodes.delete(nodeId);
      }
    }
    this._customWaypoints.clear();
  }

  clearTargetNodes() {
    for (const entry of this.targetNodes.values()) {
      if (entry.el && entry.el.parentNode) entry.el.parentNode.removeChild(entry.el);
    }
    this.targetNodes.clear();
    this._activeTargetIds.clear();
    this._cachedNearestAcorn = null;
    this._lastAcornRef = null;
    this._lastAcornLen = -1;
    this._acornScanCountdown = 0;
  }

  getStats() {
    return {
      visible: this._visible,
      trackedTargets: this.targetNodes.size,
      customWaypoints: this._customWaypoints.size,
      trackingAcorns: this._trackAcorns
    };
  }

  /* =========================================================================
   * O(1) ANGLE WRAPPING & ZERO-GC NUMERIC DIRTY-CHECKED DOM PLACEMENT
   * ========================================================================= */
  _wrapAngle(a) {
    let r = (a + Math.PI) % TWO_PI;
    if (r < 0) r += TWO_PI;
    return r - Math.PI;
  }

  _getTargetEntry(target) {
    let entry = this.targetNodes.get(target.id);
    const nextIcon = target.icon || '★';
    const nextColor = target.color || '#ffba42';

    if (!entry) {
      const el = document.createElement('div');
      el.className = 'compass-marker rival';
      el.style.setProperty('--accent', nextColor);

      const iconEl = document.createElement('span');
      iconEl.className = 'cm-icon';
      iconEl.textContent = nextIcon;

      const distEl = document.createElement('span');
      distEl.className = 'cm-dist';

      el.append(iconEl, distEl);
      if (this.markersEl) this.markersEl.appendChild(el);

      entry = {
        el,
        iconEl,
        distEl,
        lastIcon: nextIcon,
        lastColor: nextColor,
        lastChasing: false,
        lastAnnoyed: false,
        visible: true,
        lastLeftKey: -1,
        lastOpKey: -1,
        lastDistKey: -1,
        lastZ: '',
        staleFrames: 0
      };
      this.targetNodes.set(target.id, entry);
    } else {
      entry.staleFrames = 0;
      if (entry.lastIcon !== nextIcon) {
        entry.iconEl.textContent = nextIcon;
        entry.lastIcon = nextIcon;
      }
      if (entry.lastColor !== nextColor) {
        entry.el.style.setProperty('--accent', nextColor);
        entry.lastColor = nextColor;
      }
    }
    return entry;
  }

  _hideEntry(entry) {
    if (!entry || !entry.visible) return;
    entry.visible = false;
    entry.el.style.display = 'none';
  }

  _placeEntry(entry, relAngle, distMeters, dy = 0, clampAtEdges = false, zIndex = '3') {
    const norm = relAngle * this.invHalfFovRad;
    if (!clampAtEdges && (norm > 1.04 || norm < -1.04)) {
      this._hideEntry(entry);
      return;
    }

    if (!entry.visible) {
      entry.visible = true;
      entry.el.style.display = 'flex';
    }

    if (zIndex !== entry.lastZ) {
      entry.lastZ = zIndex;
      entry.el.style.zIndex = zIndex;
    }

    const clamped = norm > 0.96 ? 0.96 : (norm < -0.96 ? -0.96 : norm);
    const leftTenths = Math.round((50 + clamped * 48) * 10);
    if (leftTenths !== entry.lastLeftKey) {
      entry.lastLeftKey = leftTenths;
      entry.el.style.left = `${(leftTenths * 0.1).toFixed(1)}%`;
    }

    const absNorm = norm < 0 ? -norm : norm;
    const edgeFade = clampAtEdges ? 1 : (1.15 - absNorm * 0.85);
    const clampedFade = edgeFade < 0.2 ? 0.2 : (edgeFade > 1 ? 1 : edgeFade);
    const opStep = Math.round(clampedFade * 50);
    if (opStep !== entry.lastOpKey) {
      entry.lastOpKey = opStep;
      entry.el.style.opacity = (opStep * 0.02).toFixed(2);
    }

    if (entry.distEl) {
      const distInt = Math.round(distMeters);
      const elevCode = dy > ELEVATION_THRESHOLD ? 1 : (dy < -ELEVATION_THRESHOLD ? -1 : 0);
      const distKey = distInt * 4 + (elevCode + 1);
      if (distKey !== entry.lastDistKey) {
        entry.lastDistKey = distKey;
        const elev = elevCode > 0 ? '▲' : (elevCode < 0 ? '▼' : '');
        entry.distEl.textContent = `${distInt}m${elev}`;
      }
    }
  }

  _plotTarget(target, playerPos, playerHeading) {
    if (!target || !target.id || !target.pos) return;
    const tx = target.pos.x;
    const tz = target.pos.z;
    if (!Number.isFinite(tx) || !Number.isFinite(tz)) return;

    this._activeTargetIds.add(target.id);

    const entry = this._getTargetEntry(target);
    const dx = tx - playerPos.x;
    const dy = (target.pos.y || 0) - playerPos.y;
    const dz = tz - playerPos.z;
    const dist = Math.hypot(dx, dz);

    const isChasing = Boolean(target.chasing);
    const isAnnoyed = target.annoyed !== undefined
      ? Boolean(target.annoyed)
      : (!isChasing && (target.pettiness || 0) >= 0.25);
    const clamp = target.clampAtEdges !== undefined ? Boolean(target.clampAtEdges) : isChasing;

    if (!isChasing && !clamp && dist > this.maxRange) {
      this._hideEntry(entry);
      return;
    }

    const rel = dist < 0.25
      ? 0
      : this._wrapAngle(Math.atan2(dx, -dz) - playerHeading);

    if (isChasing !== entry.lastChasing) {
      entry.lastChasing = isChasing;
      entry.el.classList.toggle('chasing', isChasing);
    }
    if (isAnnoyed !== entry.lastAnnoyed) {
      entry.lastAnnoyed = isAnnoyed;
      entry.el.classList.toggle('annoyed', isAnnoyed);
    }

    const zIndex = isChasing ? '6' : (isAnnoyed ? '5' : (target.isWaypoint ? '4' : '3'));
    this._placeEntry(entry, rel, dist, dy, clamp, zIndex);
  }

  _resolveNearestAcorn(acorns, playerPos) {
    if (!acorns || !acorns.length) {
      this._cachedNearestAcorn = null;
      this._lastAcornRef = acorns || null;
      this._lastAcornLen = 0;
      return null;
    }

    const px = playerPos.x;
    const py = playerPos.y;
    const pz = playerPos.z;
    const movedSq =
      (px - this._lastAcornScanX) * (px - this._lastAcornScanX) +
      (py - this._lastAcornScanY) * (py - this._lastAcornScanY) +
      (pz - this._lastAcornScanZ) * (pz - this._lastAcornScanZ);

    const needsRescan =
      acorns !== this._lastAcornRef ||
      acorns.length !== this._lastAcornLen ||
      !this._cachedNearestAcorn ||
      this._cachedNearestAcorn.collected ||
      this._acornScanCountdown <= 0 ||
      Number.isNaN(movedSq) ||
      movedSq > ACORN_RESCAN_MOVE_SQ;

    if (!needsRescan) {
      this._acornScanCountdown -= 1;
      return this._cachedNearestAcorn;
    }

    this._lastAcornRef = acorns;
    this._lastAcornLen = acorns.length;
    this._lastAcornScanX = px;
    this._lastAcornScanY = py;
    this._lastAcornScanZ = pz;
    this._acornScanCountdown = ACORN_RESCAN_INTERVAL_FRAMES;

    let nearest = null;
    let bestScoreSq = Infinity;
    for (let i = 0; i < acorns.length; i++) {
      const a = acorns[i];
      if (!a || a.collected || !a.mesh) continue;
      const ap = a.mesh.position;
      const dx = ap.x - px;
      const dy = ap.y - py;
      const dz = ap.z - pz;
      const scoreSq = dx * dx + dz * dz + dy * dy * 0.45;
      if (scoreSq < bestScoreSq) {
        bestScoreSq = scoreSq;
        nearest = a;
      }
    }

    this._cachedNearestAcorn = nearest;
    return nearest;
  }

  update(camYaw, playerPos, targets, acorns, isScoreAttack) {
    if (!this._visible || !this.bar || !playerPos || !Number.isFinite(camYaw)) return;
    if (document.body && document.body.classList.contains('frontend-active')) return;

    // Auto-shift cleanly below the Score Attack timer when active (dirty-checked)
    const shifted = Boolean(isScoreAttack);
    if (shifted !== this._lastShifted) {
      this._lastShifted = shifted;
      this.bar.classList.toggle('shifted', shifted);
    }

    // Player look heading: North (-Z) = 0, East (+X) = +PI/2, South (+Z) = PI, West (-X) = -PI/2
    const playerHeading = this._wrapAngle(-camYaw);

    // 1. Scroll cardinal & degree ticks smoothly (skip completely when heading hasn't changed!)
    if (Number.isNaN(this._lastHeading) || Math.abs(this._wrapAngle(playerHeading - this._lastHeading)) > HEADING_EPSILON) {
      this._lastHeading = playerHeading;
      const invHalf = this.invHalfFovRad;

      for (let i = 0; i < this.tickNodes.length; i++) {
        const t = this.tickNodes[i];
        const rel = this._wrapAngle(t.rad - playerHeading);
        const norm = rel * invHalf;
        if (norm > 1.05 || norm < -1.05) {
          if (t.visible) {
            t.visible = false;
            t.el.style.display = 'none';
          }
        } else {
          if (!t.visible) {
            t.visible = true;
            t.el.style.display = 'flex';
          }
          const leftTenths = Math.round((50 + norm * 48) * 10);
          if (leftTenths !== t.lastLeftKey) {
            t.lastLeftKey = leftTenths;
            t.el.style.left = `${(leftTenths * 0.1).toFixed(1)}%`;
          }
          const absNorm = norm < 0 ? -norm : norm;
          const rawOp = 1.12 - absNorm * 0.95;
          const clampedOp = rawOp < 0 ? 0 : (rawOp > 1 ? 1 : rawOp);
          const opStep = Math.round(clampedOp * 50);
          if (opStep !== t.lastOpKey) {
            t.lastOpKey = opStep;
            t.el.style.opacity = (opStep * 0.02).toFixed(2);
          }
        }
      }
    }

    // 2. Plot all aggregated expansion targets + any custom waypoints
    this._activeTargetIds.clear();
    if (targets && targets.length) {
      for (let i = 0; i < targets.length; i++) {
        this._plotTarget(targets[i], playerPos, playerHeading);
      }
    }
    if (this._customWaypoints.size > 0) {
      for (const wp of this._customWaypoints.values()) {
        this._plotTarget(wp, playerPos, playerHeading);
      }
    }

    // Hide & eventually prune stale markers removed by park swaps or dynamic expansions
    for (const [id, entry] of this.targetNodes) {
      if (!this._activeTargetIds.has(id)) {
        this._hideEntry(entry);
        entry.staleFrames += 1;
        if (entry.staleFrames >= STALE_PRUNE_FRAMES) {
          if (entry.el && entry.el.parentNode) entry.el.parentNode.removeChild(entry.el);
          this.targetNodes.delete(id);
        }
      }
    }

    // 3. Plot nearest uncollected Golden Acorn (3D-weighted + cached rescan, 60 FPS live projection!)
    if (!this.acornEntry) return;
    if (!this._trackAcorns) {
      this._hideEntry(this.acornEntry);
      return;
    }

    const nearestAcorn = this._resolveNearestAcorn(acorns, playerPos);
    if (nearestAcorn) {
      const ap = nearestAcorn.mesh.position;
      const dx = ap.x - playerPos.x;
      const dy = ap.y - playerPos.y;
      const dz = ap.z - playerPos.z;
      const horizDist = Math.hypot(dx, dz);
      const rel = horizDist < 0.25
        ? 0
        : this._wrapAngle(Math.atan2(dx, -dz) - playerHeading);
      this._placeEntry(this.acornEntry, rel, horizDist, dy, true, '3');
    } else {
      this._hideEntry(this.acornEntry);
    }
  }

  dispose() {
    if (this.ticksEl) this.ticksEl.textContent = '';
    if (this.markersEl) this.markersEl.textContent = '';
    this.tickNodes.length = 0;
    this.targetNodes.clear();
    this._customWaypoints.clear();
    this._activeTargetIds.clear();
    this._cachedNearestAcorn = null;
    this._lastAcornRef = null;
    this.acornEntry = null;
  }
}
