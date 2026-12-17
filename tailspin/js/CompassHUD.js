const TWO_PI = Math.PI * 2;
const ELEVATION_THRESHOLD = 3.5;
const HEADING_EPSILON = 0.0008;
const STALE_PRUNE_FRAMES = 180;

export class CompassHUD {
  constructor() {
    this.bar = document.getElementById('compass-bar');
    this.ticksEl = document.getElementById('compass-ticks');
    this.markersEl = document.getElementById('compass-markers');

    // Visible horizontal field of view on the compass strip (±85° = 170° total)
    this.halfFovRad = (85 * Math.PI) / 180;
    this.maxRange = Infinity;
    this._visible = true;
    this._lastShifted = null;
    this._lastHeading = NaN;

    // Build cardinal, intercardinal & minor degree ticks once (every 15°)
    this.tickNodes = [];
    const labels = {
      0: 'N',
      45: 'NE',
      90: 'E',
      135: 'SE',
      180: 'S',
      '-135': 'SW',
      '-90': 'W',
      '-45': 'NW'
    };

    if (this.ticksEl) {
      this.ticksEl.textContent = '';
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

        this.ticksEl.appendChild(el);
        this.tickNodes.push({
          rad: (deg * Math.PI) / 180,
          el,
          visible: true,
          lastLeft: '',
          lastOpacity: ''
        });
      }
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
        lastLeft: '',
        lastOpacity: '',
        lastDist: '',
        lastZ: ''
      };
    }
  }

  /* =========================================================================
   * EXTENSIBILITY API (Custom Waypoints, Range, FOV & Visibility Controls)
   * ========================================================================= */
  setVisible(flag) {
    this._visible = Boolean(flag);
    if (this.bar) this.bar.style.display = this._visible ? '' : 'none';
  }

  setMaxRange(meters = Infinity) {
    const val = Number(meters);
    this.maxRange = Number.isFinite(val) && val > 0 ? val : Infinity;
  }

  setFovDegrees(totalDegrees = 170) {
    const clamped = Math.max(60, Math.min(260, Number(totalDegrees) || 170));
    this.halfFovRad = ((clamped * 0.5) * Math.PI) / 180;
    this._lastHeading = NaN; // Force tick refresh on next frame
  }

  setWaypoint(id, cfg) {
    if (!id || !cfg || !cfg.pos) return;
    this._customWaypoints.set(String(id), {
      id: `wp_${id}`,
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
    this._customWaypoints.delete(String(id));
  }

  clearWaypoints() {
    this._customWaypoints.clear();
  }

  clearTargetNodes() {
    for (const entry of this.targetNodes.values()) {
      if (entry.el && entry.el.parentNode) entry.el.parentNode.removeChild(entry.el);
    }
    this.targetNodes.clear();
  }

  /* =========================================================================
   * O(1) ANGLE WRAPPING & DIRTY-CHECKED DOM PLACEMENT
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
        lastLeft: '',
        lastOpacity: '',
        lastDist: '',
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
    const norm = relAngle / this.halfFovRad;
    if (!clampAtEdges && Math.abs(norm) > 1.04) {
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

    const clamped = Math.max(-0.96, Math.min(0.96, norm));
    const leftStr = `${(50 + clamped * 48).toFixed(1)}%`;
    if (leftStr !== entry.lastLeft) {
      entry.lastLeft = leftStr;
      entry.el.style.left = leftStr;
    }

    const edgeFade = clampAtEdges ? 1 : Math.max(0.2, Math.min(1, 1.15 - Math.abs(norm) * 0.85));
    const opStr = edgeFade.toFixed(2);
    if (opStr !== entry.lastOpacity) {
      entry.lastOpacity = opStr;
      entry.el.style.opacity = opStr;
    }

    if (entry.distEl) {
      const elev = dy > ELEVATION_THRESHOLD ? '▲' : (dy < -ELEVATION_THRESHOLD ? '▼' : '');
      const distStr = `${Math.round(distMeters)}m${elev}`;
      if (distStr !== entry.lastDist) {
        entry.lastDist = distStr;
        entry.distEl.textContent = distStr;
      }
    }
  }

  _plotTarget(target, playerPos, playerHeading) {
    if (!target || !target.pos) return;
    this._activeTargetIds.add(target.id);

    const entry = this._getTargetEntry(target);
    const dx = target.pos.x - playerPos.x;
    const dy = (target.pos.y || 0) - playerPos.y;
    const dz = target.pos.z - playerPos.z;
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

  update(camYaw, playerPos, targets, acorns, isScoreAttack) {
    if (!this._visible || !this.bar || !playerPos) return;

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
      for (let i = 0; i < this.tickNodes.length; i++) {
        const t = this.tickNodes[i];
        const rel = this._wrapAngle(t.rad - playerHeading);
        const norm = rel / this.halfFovRad;
        if (Math.abs(norm) > 1.05) {
          if (t.visible) {
            t.visible = false;
            t.el.style.display = 'none';
          }
        } else {
          if (!t.visible) {
            t.visible = true;
            t.el.style.display = 'flex';
          }
          const leftStr = `${(50 + norm * 48).toFixed(1)}%`;
          if (leftStr !== t.lastLeft) {
            t.lastLeft = leftStr;
            t.el.style.left = leftStr;
          }
          const opStr = Math.max(0, Math.min(1, 1.12 - Math.abs(norm) * 0.95)).toFixed(2);
          if (opStr !== t.lastOpacity) {
            t.lastOpacity = opStr;
            t.el.style.opacity = opStr;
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

    // 3. Plot nearest uncollected Golden Acorn (3D-weighted so reachable acorns win over high canopy ones!)
    if (!this.acornEntry) return;

    let nearestAcorn = null;
    let bestScoreSq = Infinity;
    if (acorns && acorns.length) {
      for (let i = 0; i < acorns.length; i++) {
        const a = acorns[i];
        if (!a || a.collected) continue;
        const dx = a.mesh.position.x - playerPos.x;
        const dy = a.mesh.position.y - playerPos.y;
        const dz = a.mesh.position.z - playerPos.z;
        const scoreSq = dx * dx + dz * dz + dy * dy * 0.45;
        if (scoreSq < bestScoreSq) {
          bestScoreSq = scoreSq;
          nearestAcorn = a;
        }
      }
    }

    if (nearestAcorn) {
      const dx = nearestAcorn.mesh.position.x - playerPos.x;
      const dy = nearestAcorn.mesh.position.y - playerPos.y;
      const dz = nearestAcorn.mesh.position.z - playerPos.z;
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
    this.acornEntry = null;
  }
}
