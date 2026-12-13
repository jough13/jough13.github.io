export class CompassHUD {
  constructor() {
    this.bar = document.getElementById('compass-bar');
    this.ticksEl = document.getElementById('compass-ticks');
    this.markersEl = document.getElementById('compass-markers');

    // Visible horizontal field of view on the compass strip (±85° = 170° total)
    this.halfFovRad = (85 * Math.PI) / 180;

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

    for (let deg = -180; deg < 180; deg += 15) {
      const label = labels[deg] || '';
      const isCardinal = label.length === 1;
      const isInter = label.length === 2;

      const el = document.createElement('div');
      el.className = `compass-tick ${isCardinal ? 'cardinal' : (isInter ? 'inter' : 'minor')}`;
      el.innerHTML = `<span class="tick-mark"></span>${label ? `<span class="tick-lbl">${label}</span>` : ''}`;
      this.ticksEl.appendChild(el);

      this.tickNodes.push({
        rad: (deg * Math.PI) / 180,
        el
      });
    }

    // Reusable marker DOM nodes for any expansion compass targets + nearest Golden Acorn
    this.targetNodes = new Map();
    this._activeTargetIds = new Set();

    this.acornNode = document.createElement('div');
    this.acornNode.className = 'compass-marker acorn';
    this.acornNode.innerHTML = `<span class="cm-dot">🌰</span><span class="cm-dist"></span>`;
    this.markersEl.appendChild(this.acornNode);
  }

  _wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  _getTargetNode(target) {
    let entry = this.targetNodes.get(target.id);
    if (!entry) {
      const el = document.createElement('div');
      el.className = 'compass-marker rival';
      el.style.setProperty('--accent', target.color || '#ffba42');
      el.innerHTML = `<span class="cm-icon"></span><span class="cm-dist"></span>`;
      const iconEl = el.querySelector('.cm-icon');
      const distEl = el.querySelector('.cm-dist');
      iconEl.textContent = target.icon || '★';
      this.markersEl.appendChild(el);
      entry = { el, iconEl, distEl, lastIcon: target.icon || '★', lastColor: target.color || '#ffba42' };
      this.targetNodes.set(target.id, entry);
    } else {
      const nextIcon = target.icon || '★';
      const nextColor = target.color || '#ffba42';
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

  _placeMarker(node, relAngle, distMeters, clampAtEdges = false, distEl = null) {
    const norm = relAngle / this.halfFovRad; // -1..+1 across strip
    if (!clampAtEdges && Math.abs(norm) > 1.04) {
      node.style.display = 'none';
      return;
    }

    const clamped = Math.max(-0.96, Math.min(0.96, norm));
    const leftPct = 50 + clamped * 48;
    node.style.display = 'flex';
    node.style.left = `${leftPct.toFixed(2)}%`;

    // Fade gently near strip edges unless actively clamped
    const edgeFade = clampAtEdges ? 1 : Math.max(0.2, Math.min(1, 1.15 - Math.abs(norm) * 0.85));
    node.style.opacity = edgeFade.toFixed(2);

    const targetDistEl = distEl || node.querySelector('.cm-dist');
    if (targetDistEl) targetDistEl.textContent = `${Math.round(distMeters)}m`;
  }

  update(camYaw, playerPos, targets, acorns, isScoreAttack) {
    if (!this.bar) return;

    // Auto-shift cleanly below the Score Attack timer when active
    this.bar.classList.toggle('shifted', Boolean(isScoreAttack));

    // Player look heading: North (-Z) = 0, East (+X) = +PI/2, South (+Z) = PI, West (-X) = -PI/2
    const playerHeading = this._wrapAngle(-camYaw);

    // 1. Scroll cardinal & degree ticks smoothly
    for (let i = 0; i < this.tickNodes.length; i++) {
      const t = this.tickNodes[i];
      const rel = this._wrapAngle(t.rad - playerHeading);
      const norm = rel / this.halfFovRad;
      if (Math.abs(norm) > 1.05) {
        t.el.style.display = 'none';
      } else {
        t.el.style.display = 'flex';
        t.el.style.left = `${(50 + norm * 48).toFixed(2)}%`;
        t.el.style.opacity = Math.max(0, Math.min(1, 1.12 - Math.abs(norm) * 0.95)).toFixed(2);
      }
    }

    // 2. Plot all aggregated expansion targets (Rivals + any future Phase 6+ compass markers!)
    this._activeTargetIds.clear();
    if (targets && targets.length) {
      for (let i = 0; i < targets.length; i++) {
        const target = targets[i];
        if (!target || !target.pos) continue;

        this._activeTargetIds.add(target.id);
        const entry = this._getTargetNode(target);
        const dx = target.pos.x - playerPos.x;
        const dz = target.pos.z - playerPos.z;
        const dist = Math.hypot(dx, dz);
        const bearing = Math.atan2(dx, -dz);
        const rel = this._wrapAngle(bearing - playerHeading);

        const isChasing = Boolean(target.chasing);
        const isAnnoyed = target.annoyed !== undefined
          ? Boolean(target.annoyed)
          : (!isChasing && (target.pettiness || 0) >= 0.25);
        const clamp = target.clampAtEdges !== undefined ? Boolean(target.clampAtEdges) : isChasing;

        entry.el.classList.toggle('chasing', isChasing);
        entry.el.classList.toggle('annoyed', isAnnoyed);
        this._placeMarker(entry.el, rel, dist, clamp, entry.distEl);
      }
    }

    // Hide any stale markers removed by dynamic expansions
    for (const [id, entry] of this.targetNodes) {
      if (!this._activeTargetIds.has(id)) {
        entry.el.style.display = 'none';
      }
    }

    // 3. Plot nearest uncollected Golden Acorn
    let nearestAcorn = null;
    let bestDistSq = Infinity;
    for (let i = 0; i < acorns.length; i++) {
      const a = acorns[i];
      if (a.collected) continue;
      const dx = a.mesh.position.x - playerPos.x;
      const dz = a.mesh.position.z - playerPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        nearestAcorn = a;
      }
    }

    if (nearestAcorn) {
      const dx = nearestAcorn.mesh.position.x - playerPos.x;
      const dz = nearestAcorn.mesh.position.z - playerPos.z;
      const dist = Math.sqrt(bestDistSq);
      const bearing = Math.atan2(dx, -dz);
      const rel = this._wrapAngle(bearing - playerHeading);
      this._placeMarker(this.acornNode, rel, dist, true);
    } else {
      this.acornNode.style.display = 'none';
    }
  }
}
