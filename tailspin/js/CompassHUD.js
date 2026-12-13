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

    // Reusable marker DOM nodes for 4 Rivals + 1 Nearest Golden Acorn
    this.rivalNodes = new Map();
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

  _getRivalNode(rival) {
    let node = this.rivalNodes.get(rival.id);
    if (!node) {
      node = document.createElement('div');
      node.className = 'compass-marker rival';
      node.style.setProperty('--accent', rival.color);
      node.innerHTML = `<span class="cm-icon">${rival.icon}</span><span class="cm-dist"></span>`;
      this.markersEl.appendChild(node);
      this.rivalNodes.set(rival.id, node);
    }
    return node;
  }

  _placeMarker(node, relAngle, distMeters, clampAtEdges = false) {
    const norm = relAngle / this.halfFovRad; // -1..+1 across strip
    if (!clampAtEdges && Math.abs(norm) > 1.04) {
      node.style.display = 'none';
      return;
    }

    const clamped = Math.max(-0.96, Math.min(0.96, norm));
    const leftPct = 50 + clamped * 48;
    node.style.display = 'flex';
    node.style.left = `${leftPct.toFixed(2)}%`;

    // Fade gently near strip edges unless actively clamped during a chase
    const edgeFade = clampAtEdges ? 1 : Math.max(0.2, Math.min(1, 1.15 - Math.abs(norm) * 0.85));
    node.style.opacity = edgeFade.toFixed(2);

    const distEl = node.querySelector('.cm-dist');
    if (distEl) distEl.textContent = `${Math.round(distMeters)}m`;
  }

  update(camYaw, playerPos, rivalTargets, acorns, isScoreAttack) {
    if (!this.bar) return;

    // Auto-shift cleanly below the Score Attack timer when active
    this.bar.classList.toggle('shifted', Boolean(isScoreAttack));

    // Player look heading: North (-Z) = 0, East (+X) = +PI/2, South (+Z) = PI, West (-X) = -PI/2
    const playerHeading = this._wrapAngle(-camYaw);

    // 1. Scroll cardinal & degree ticks smoothly
    for (const t of this.tickNodes) {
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

    // 2. Plot all 4 Rival NPCs (pulse bright pink/gold & clamp to edge when chasing!)
    for (const r of rivalTargets) {
      const node = this._getRivalNode(r);
      const dx = r.pos.x - playerPos.x;
      const dz = r.pos.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      const bearing = Math.atan2(dx, -dz);
      const rel = this._wrapAngle(bearing - playerHeading);

      node.classList.toggle('chasing', Boolean(r.chasing));
      node.classList.toggle('annoyed', !r.chasing && r.pettiness >= 0.25);
      this._placeMarker(node, rel, dist, Boolean(r.chasing));
    }

    // 3. Plot nearest uncollected Golden Acorn
    let nearestAcorn = null;
    let bestDistSq = Infinity;
    for (const a of acorns) {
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
