(function (Atlas) {
    'use strict';

    function findAStarRoad(cells, startId, goalId, mountainLevel) {
        const open = [{ id: startId, f: 0 }];
        const gScore = new Map([[startId, 0]]);
        const cameFrom = new Map();
        const closed = new Set();

        while (open.length > 0) {
            open.sort((a, b) => a.f - b.f);
            const cur = open.shift().id;
            if (cur === goalId) {
                const path = [];
                let p = cur;
                while (p !== undefined) {
                    path.unshift({ x: cells[p].x, y: cells[p].y });
                    p = cameFrom.get(p);
                }
                return path;
            }
            closed.add(cur);
            if (closed.size > 450) return null;

            for (const nId of cells[cur].neighbors) {
                if (closed.has(nId)) continue;
                const nc = cells[nId];
                if (!nc.isLand) continue;

                let step = Math.hypot(nc.x - cells[cur].x, nc.y - cells[cur].y);
                if (nc.elev >= mountainLevel) step *= 4.5;
                else if (nc.biome === 'forest' || nc.biome === 'desert') step *= 1.35;

                const tg = gScore.get(cur) + step;
                if (tg < (gScore.get(nId) ?? Infinity)) {
                    cameFrom.set(nId, cur);
                    gScore.set(nId, tg);
                    const h = Math.hypot(cells[goalId].x - nc.x, cells[goalId].y - nc.y);
                    open.push({ id: nId, f: tg + h });
                }
            }
        }
        return null;
    }

    function stitchSegments(segments) {
        const adj = new Map();
        segments.forEach((s, idx) => {
            if (!adj.has(s.k1)) adj.set(s.k1, []);
            if (!adj.has(s.k2)) adj.set(s.k2, []);
            adj.get(s.k1).push({ idx, otherKey: s.k2, pOther: s.p2 });
            adj.get(s.k2).push({ idx, otherKey: s.k1, pOther: s.p1 });
        });

        const used = new Uint8Array(segments.length);
        const polylines = [];

        for (let i = 0; i < segments.length; i++) {
            if (used[i]) continue;
            used[i] = 1;
            const seg = segments[i];
            const pts = [seg.p1, seg.p2];

            let curKey = seg.k2;
            while (true) {
                const links = adj.get(curKey) || [];
                const next = links.find(l => !used[l.idx]);
                if (!next) break;
                used[next.idx] = 1;
                pts.push(next.pOther);
                curKey = next.otherKey;
            }

            curKey = seg.k1;
            while (true) {
                const links = adj.get(curKey) || [];
                const prev = links.find(l => !used[l.idx]);
                if (!prev) break;
                used[prev.idx] = 1;
                pts.unshift(prev.pOther);
                curKey = prev.otherKey;
            }
            polylines.push(pts);
        }
        return polylines;
    }

    // =========================================================================
    // WORLD GENERATION PIPELINE
    // =========================================================================
    Atlas.generateWorldData = function () {
        const { MAP_W, MAP_H, el, NameGen } = Atlas;
        const seed = el.seed.value.trim() || 'Aethelgard';
        const rng = Atlas.createPRNG(seed);
        const elevNoise = new Atlas.Simplex2D(rng);
        const moistNoise = new Atlas.Simplex2D(rng);
        const isSciFi = Atlas.STYLES[el.style.value]?.mode === 'scifi';

        const numCells = parseInt(el.cells.value, 10);
        const seaLevel = parseFloat(el.sea.value);
        const mountainLevel = parseFloat(el.mountains.value);
        const targetRealms = parseInt(el.realms.value, 10);
        const archetype = el.archetype.value;

        // 1. Voronoi Sites + Lloyd Relaxation
        const pts = [];
        const pad = 28;
        for (let i = 0; i < numCells; i++) {
            pts.push([pad + rng() * (MAP_W - pad * 2), pad + rng() * (MAP_H - pad * 2)]);
        }

        let delaunay = d3.Delaunay.from(pts);
        let voronoi = delaunay.voronoi([0, 0, MAP_W, MAP_H]);

        for (let pass = 0; pass < 2; pass++) {
            for (let i = 0; i < numCells; i++) {
                const poly = voronoi.cellPolygon(i);
                if (!poly) continue;
                let cx = 0, cy = 0;
                const len = poly.length - 1;
                for (let k = 0; k < len; k++) {
                    cx += poly[k][0];
                    cy += poly[k][1];
                }
                pts[i][0] = Math.max(4, Math.min(MAP_W - 4, cx / len));
                pts[i][1] = Math.max(4, Math.min(MAP_H - 4, cy / len));
            }
            delaunay = d3.Delaunay.from(pts);
            voronoi = delaunay.voronoi([0, 0, MAP_W, MAP_H]);
        }

        // 2. Elevation, Moisture & Biomes
        const cells = new Array(numCells);
        const aspect = MAP_W / MAP_H;

        for (let i = 0; i < numCells; i++) {
            const x = pts[i][0], y = pts[i][1];
            const nx = (x / MAP_W - 0.5) * 2 * aspect;
            const ny = (y / MAP_H - 0.5) * 2;

            const wx = (elevNoise.fbm(nx * 1.4 + 4.2, ny * 1.4 - 1.3, 3) - 0.5) * 0.65;
            const wy = (elevNoise.fbm(nx * 1.4 - 2.7, ny * 1.4 + 5.1, 3) - 0.5) * 0.65;

            const base = elevNoise.fbm((nx + wx) * 1.55, (ny + wy) * 1.55, 5);
            const ridge = elevNoise.ridged((nx + wx * 0.6) * 2.3 + 9.1, (ny + wy * 0.6) * 2.3 - 3.4, 4);

            const distCenter = Math.hypot(nx / aspect, ny);
            const edgeFade = Math.max(0, Math.min(1, (1.02 - Math.max(Math.abs(nx / aspect), Math.abs(ny))) * 4.5));
            let mask = 0;

            if (archetype === 'pangaea') {
                mask = (1 - distCenter * 0.85) * 0.45;
            } else if (archetype === 'continents') {
                const dWest = Math.hypot((nx + 0.72), ny * 1.05);
                const dEast = Math.hypot((nx - 0.72), ny * 1.05);
                mask = Math.max(1 - dWest * 1.2, 1 - dEast * 1.2) * 0.42;
            } else if (archetype === 'archipelago') {
                mask = (1 - distCenter * 0.45) * 0.14;
            } else if (archetype === 'inlandSea') {
                const ring = Math.exp(-Math.pow((distCenter - 0.54) / 0.25, 2));
                mask = ring * 0.44 - Math.exp(-Math.pow(distCenter / 0.28, 2)) * 0.35;
            }

            let elev = (base * 0.68 + ridge * 0.32 + mask) * edgeFade;
            elev = Math.max(0, Math.min(1, elev));

            const moist = moistNoise.fbm(nx * 1.9 + 12.4, ny * 1.9 + 8.7, 4);
            const temp = 1 - Math.abs(ny) * 0.85 - Math.max(0, elev - seaLevel) * 0.65;
            const isLand = elev >= seaLevel;

            let biome = 'deepSea';
            if (!isLand) {
                biome = elev > seaLevel - 0.055 ? 'shallowSea' : elev > seaLevel - 0.14 ? 'midSea' : 'deepSea';
            } else {
                if (elev >= mountainLevel + 0.12) biome = 'snow';
                else if (elev >= mountainLevel) biome = 'mountain';
                else if (elev >= mountainLevel - 0.07) biome = 'hills';
                else if (elev <= seaLevel + 0.028 && moist < 0.56) biome = 'beach';
                else if (temp < 0.26) biome = 'taiga';
                else if (moist < 0.36 && temp > 0.45) biome = 'desert';
                else if (moist > 0.64 && temp > 0.68) biome = 'jungle';
                else if (moist > 0.52) biome = 'forest';
                else biome = 'plains';
            }

            cells[i] = {
                id: i, x, y,
                poly: voronoi.cellPolygon(i),
                neighbors: Array.from(delaunay.neighbors(i)),
                elev, moist, temp, isLand,
                isCoastal: false, biome,
                realmId: -1, flux: 1, downhill: -1
            };
        }

        for (const c of cells) {
            if (!c.isLand) continue;
            for (const nId of c.neighbors) {
                if (!cells[nId].isLand) { c.isCoastal = true; break; }
            }
        }

        // 3. Priority-Flood Hydrology & Rivers
        const filledElev = cells.map(c => c.elev);
        const visited = new Uint8Array(numCells);
        const pq = [];

        function pushPQ(idx, e) {
            pq.push({ idx, e });
            let i = pq.length - 1;
            while (i > 0) {
                const p = (i - 1) >> 1;
                if (pq[p].e <= pq[i].e) break;
                [pq[p], pq[i]] = [pq[i], pq[p]];
                i = p;
            }
        }
        function popPQ() {
            const top = pq[0], last = pq.pop();
            if (pq.length > 0) {
                pq[0] = last;
                let i = 0;
                while (true) {
                    let l = i * 2 + 1, r = i * 2 + 2, s = i;
                    if (l < pq.length && pq[l].e < pq[s].e) s = l;
                    if (r < pq.length && pq[r].e < pq[s].e) s = r;
                    if (s === i) break;
                    [pq[i], pq[s]] = [pq[s], pq[i]];
                    i = s;
                }
            }
            return top;
        }

        for (const c of cells) {
            if (!c.isLand) { visited[c.id] = 1; pushPQ(c.id, filledElev[c.id]); }
        }

        const order = [];
        while (pq.length > 0) {
            const cur = popPQ();
            order.push(cur.idx);
            for (const nId of cells[cur.idx].neighbors) {
                if (visited[nId]) continue;
                visited[nId] = 1;
                if (filledElev[nId] <= cur.e) filledElev[nId] = cur.e + 0.0005;
                cells[nId].downhill = cur.idx;
                pushPQ(nId, filledElev[nId]);
            }
        }

        for (let k = order.length - 1; k >= 0; k--) {
            const c = cells[order[k]];
            if (c.isLand && c.downhill !== -1) {
                cells[c.downhill].flux += c.flux * (0.6 + c.moist * 1.4) * 0.55 + 1;
            }
        }

        const rivers = [];
        const riverStarts = cells
            .filter(c => c.isLand && c.elev > seaLevel + 0.08 && c.flux > 16)
            .sort((a, b) => b.flux - a.flux);

        const usedInRiver = new Set();
        for (const start of riverStarts) {
            if (usedInRiver.has(start.id)) continue;
            const path = [];
            let cur = start, guard = 0;
            while (cur && guard++ < 150) {
                path.push({ x: cur.x, y: cur.y, flux: cur.flux });
                if (!cur.isLand) break;
                usedInRiver.add(cur.id);
                if (cur.downhill === -1) break;
                cur = cells[cur.downhill];
            }
            if (path.length >= 4) rivers.push(path);
            if (rivers.length >= 26) break;
        }

        // 4. Realms / Planetary Factions & Capitals
        const landCells = cells.filter(c => c.isLand && c.elev < mountainLevel);
        const capitals = [];
        const candidates = landCells
            .filter(c => c.elev > seaLevel + 0.015)
            .sort((a, b) => (b.flux * 0.5 + (b.isCoastal ? 14 : 0) + b.moist * 10) - (a.flux * 0.5 + (a.isCoastal ? 14 : 0) + a.moist * 10));

        for (const cand of candidates) {
            if (capitals.length >= targetRealms) break;
            if (capitals.every(cap => Math.hypot(cap.x - cand.x, cap.y - cand.y) > 290)) capitals.push(cand);
        }

        const realms = capitals.map((cap, idx) => {
            const info = NameGen.makeRealm(rng, isSciFi);
            cap.realmId = idx;
            return {
                id: idx,
                name: info.fullName,
                shortName: info.shortName,
                color: Atlas.REALM_COLORS[idx % Atlas.REALM_COLORS.length],
                capitalCellId: cap.id,
                cells: [cap.id],
                motto: NameGen.makeMotto(rng, isSciFi),
                ruler: NameGen.makeRuler(rng, isSciFi),
                exports: [],
                lore: ''
            };
        });

        const realmCost = new Float32Array(numCells).fill(Infinity);
        const rPQ = [];
        function pushR(idx, cost, rId) {
            rPQ.push({ idx, cost, rId });
            let i = rPQ.length - 1;
            while (i > 0) {
                const p = (i - 1) >> 1;
                if (rPQ[p].cost <= rPQ[i].cost) break;
                [rPQ[p], rPQ[i]] = [rPQ[i], rPQ[p]];
                i = p;
            }
        }
        function popR() {
            const top = rPQ[0], last = rPQ.pop();
            if (rPQ.length > 0) {
                rPQ[0] = last;
                let i = 0;
                while (true) {
                    let l = i * 2 + 1, r = i * 2 + 2, s = i;
                    if (l < rPQ.length && rPQ[l].cost < rPQ[s].cost) s = l;
                    if (r < rPQ.length && rPQ[r].cost < rPQ[s].cost) s = r;
                    if (s === i) break;
                    [rPQ[i], rPQ[s]] = [rPQ[s], rPQ[i]];
                    i = s;
                }
            }
            return top;
        }

        realms.forEach((r, idx) => { realmCost[r.capitalCellId] = 0; pushR(r.capitalCellId, 0, idx); });

        while (rPQ.length > 0) {
            const cur = popR();
            if (cur.cost > realmCost[cur.idx]) continue;
            for (const nId of cells[cur.idx].neighbors) {
                const nc = cells[nId];
                let step = Math.hypot(nc.x - cells[cur.idx].x, nc.y - cells[cur.idx].y);
                if (!nc.isLand) step *= 5.5;
                else if (nc.biome === 'mountain' || nc.biome === 'snow') step *= 3.4;
                else if (nc.biome === 'forest' || nc.biome === 'desert') step *= 1.4;

                const newCost = cur.cost + step;
                if (newCost < realmCost[nId] && newCost < 950) {
                    realmCost[nId] = newCost;
                    if (nc.isLand) nc.realmId = cur.rId;
                    pushR(nId, newCost, cur.rId);
                }
            }
        }

        for (const c of cells) {
            if (c.isLand && c.realmId !== -1) realms[c.realmId].cells.push(c.id);
        }

        // 5. Landmarks & Trade / Mag-Rail Roads
        const landmarks = [];
        realms.forEach(r => {
            const cap = cells[r.capitalCellId];
            landmarks.push({
                id: `lm-${landmarks.length}`,
                name: isSciFi
                    ? `${r.shortName} ${cap.isCoastal ? 'Starport' : 'Prime'}`
                    : (cap.isCoastal ? `${r.shortName} Harbor` : `${r.shortName} Citadels`),
                type: 'capital', realmId: r.id, cellId: cap.id, x: cap.x, y: cap.y, lore: ''
            });
        });

        const poiCandidates = cells
            .filter(c => c.isLand && c.elev < mountainLevel + 0.04)
            .sort(() => rng() - 0.5);

        for (const c of poiCandidates) {
            if (landmarks.length >= targetRealms * 4 + 8) break;
            if (landmarks.some(l => Math.hypot(l.x - c.x, l.y - c.y) < 135)) continue;

            let type = 'town';
            if (c.isCoastal && rng() > 0.42) type = 'port';
            else if (c.biome === 'mountain' || c.biome === 'desert' || c.realmId === -1 || rng() > 0.72) type = 'ruin';

            landmarks.push({
                id: `lm-${landmarks.length}`,
                name: NameGen.makePlace(rng, type === 'port', isSciFi),
                type, realmId: c.realmId, cellId: c.id, x: c.x, y: c.y, lore: ''
            });
        }

        const roads = [];
        const connectedPairs = new Set();
        const hubs = landmarks.filter(l => l.type !== 'ruin');

        for (let i = 0; i < hubs.length; i++) {
            const a = hubs[i];
            const nearest = hubs
                .filter((b, j) => i !== j && Math.hypot(a.x - b.x, a.y - b.y) < 480)
                .sort((b1, b2) => Math.hypot(a.x - b1.x, a.y - b1.y) - Math.hypot(a.x - b2.x, a.y - b2.y))
                .slice(0, 2);

            for (const b of nearest) {
                const pairKey = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
                if (connectedPairs.has(pairKey)) continue;
                connectedPairs.add(pairKey);
                const path = findAStarRoad(cells, a.cellId, b.cellId, mountainLevel);
                if (path && path.length > 2) roads.push(path);
            }
        }

        // 6. Coastlines & Political Borders
        const edgeMap = new Map();
        const qKey = p => `${Math.round(p[0] * 4)},${Math.round(p[1] * 4)}`;

        for (const c of cells) {
            if (!c.poly) continue;
            for (let k = 0; k < c.poly.length - 1; k++) {
                const p1 = c.poly[k], p2 = c.poly[k + 1];
                const k1 = qKey(p1), k2 = qKey(p2);
                const ek = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
                let entry = edgeMap.get(ek);
                if (!entry) {
                    entry = { p1, p2, k1, k2, cells: [c.id] };
                    edgeMap.set(ek, entry);
                } else {
                    entry.cells.push(c.id);
                }
            }
        }

        const coastSegments = [];
        const borderSegments = [];
        for (const e of edgeMap.values()) {
            if (e.cells.length === 2) {
                const a = cells[e.cells[0]], b = cells[e.cells[1]];
                if (a.isLand !== b.isLand) coastSegments.push(e);
                else if (a.isLand && b.isLand && a.realmId !== b.realmId) borderSegments.push({ p1: e.p1, p2: e.p2 });
            }
        }

        Atlas.world = {
            seed,
            mode: isSciFi ? 'scifi' : 'fantasy',
            worldName: '',
            worldLore: '',
            seaLevel,
            mountainLevel,
            cells,
            rivers,
            roads,
            realms,
            landmarks,
            coastPolylines: stitchSegments(coastSegments),
            borderSegments,
            oceans: [],
            pins: []
        };

        Atlas.synthesizeWorldLore(Atlas.world, rng);
        Atlas.selectedEntity = { kind: 'world' };
    };
})(window.Atlas);
