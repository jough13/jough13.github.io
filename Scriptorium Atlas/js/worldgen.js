(function (Atlas) {
    'use strict';

    // Reusable typed scratch buffers for zero-GC A* pathfinding
    let bufN = 0, gScore, cameFrom, closed;
    function ensureScratch(n) {
        if (bufN < n) {
            bufN = n;
            gScore = new Float32Array(n);
            cameFrom = new Int32Array(n);
            closed = new Uint8Array(n);
        }
        gScore.fill(Infinity, 0, n);
        cameFrom.fill(-1, 0, n);
        closed.fill(0, 0, n);
    }

    function findAStarRoad(cells, startId, goalId, mountainLevel) {
        if (startId === goalId) return null;
        ensureScratch(cells.length);
        const open = new Atlas.MinHeap();
        gScore[startId] = 0;
        open.push({ id: startId, p: 0 });
        let visitedCount = 0;

        while (open.size > 0) {
            const cur = open.pop().id;
            if (closed[cur]) continue;
            if (cur === goalId) {
                const path = [];
                let p = cur;
                while (p !== -1) {
                    path.unshift({ x: cells[p].x, y: cells[p].y });
                    p = cameFrom[p];
                }
                return path;
            }
            closed[cur] = 1;
            if (++visitedCount > 620) return null;

            const c = cells[cur];
            for (let i = 0; i < c.neighbors.length; i++) {
                const nId = c.neighbors[i];
                if (closed[nId]) continue;
                const nc = cells[nId];
                if (!nc.isLand) continue;

                let step = Math.hypot(nc.x - c.x, nc.y - c.y);
                if (nc.elev >= mountainLevel) step *= 4.5;
                else if (nc.biome === 'forest' || nc.biome === 'desert') step *= 1.35;

                const tg = gScore[cur] + step;
                if (tg < gScore[nId]) {
                    cameFrom[nId] = cur;
                    gScore[nId] = tg;
                    const h = Math.hypot(cells[goalId].x - nc.x, cells[goalId].y - nc.y);
                    open.push({ id: nId, p: tg + h });
                }
            }
        }
        return null;
    }

    function findSeaRoute(cells, startId, goalId) {
        if (startId === goalId) return null;
        ensureScratch(cells.length);
        const open = new Atlas.MinHeap();
        gScore[startId] = 0;
        open.push({ id: startId, p: 0 });
        let visitedCount = 0;

        while (open.size > 0) {
            const cur = open.pop().id;
            if (closed[cur]) continue;
            if (cur === goalId) {
                const raw = [];
                let p = cur;
                while (p !== -1) {
                    raw.unshift({ x: cells[p].x, y: cells[p].y });
                    p = cameFrom[p];
                }
                if (raw.length >= 4) {
                    for (let pass = 0; pass < 2; pass++) {
                        for (let i = 1; i < raw.length - 1; i++) {
                            raw[i] = {
                                x: raw[i - 1].x * 0.25 + raw[i].x * 0.5 + raw[i + 1].x * 0.25,
                                y: raw[i - 1].y * 0.25 + raw[i].y * 0.5 + raw[i + 1].y * 0.25
                            };
                        }
                    }
                }
                return raw;
            }
            closed[cur] = 1;
            if (++visitedCount > 2200) return null;

            const c = cells[cur];
            for (let i = 0; i < c.neighbors.length; i++) {
                const nId = c.neighbors[i];
                if (closed[nId]) continue;
                const nc = cells[nId];
                if (!nc.isOcean && nId !== goalId) continue;

                let step = Math.hypot(nc.x - c.x, nc.y - c.y);
                if (nc.biome === 'shallowSea') step *= 0.88;
                else if (nc.biome === 'midSea') step *= 1.12;
                else if (nc.biome === 'deepSea') step *= 1.48;

                const tg = gScore[cur] + step;
                if (tg < gScore[nId]) {
                    cameFrom[nId] = cur;
                    gScore[nId] = tg;
                    const h = Math.hypot(cells[goalId].x - nc.x, cells[goalId].y - nc.y);
                    open.push({ id: nId, p: tg + h });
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
        const plateNoise = new Atlas.Simplex2D(rng);
        const isSciFi = Atlas.STYLES[el.style.value]?.mode === 'scifi';

        const targetCells = parseInt(el.cells.value, 10);
        const seaLevel = parseFloat(el.sea.value);
        const mountainLevel = parseFloat(el.mountains.value);
        const targetRealms = parseInt(el.realms.value, 10);
        const archetype = el.archetype.value;

        // 1. Jittered-Grid Voronoi Sites + 1-Pass Lloyd Relaxation
        const pts = [];
        const pad = 26;
        const usableW = MAP_W - pad * 2;
        const usableH = MAP_H - pad * 2;
        const cols = Math.max(10, Math.round(Math.sqrt(targetCells * (usableW / usableH))));
        const rows = Math.max(10, Math.round(targetCells / cols));
        const stepX = usableW / cols;
        const stepY = usableH / rows;

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const jx = (rng() - 0.5) * stepX * 0.78;
                const jy = (rng() - 0.5) * stepY * 0.78;
                pts.push([
                    Math.max(8, Math.min(MAP_W - 8, pad + (c + 0.5) * stepX + jx)),
                    Math.max(8, Math.min(MAP_H - 8, pad + (r + 0.5) * stepY + jy))
                ]);
            }
        }

        const numCells = pts.length;
        let delaunay = d3.Delaunay.from(pts);
        let voronoi = delaunay.voronoi([0, 0, MAP_W, MAP_H]);

        // Single relaxation pass produces crisp, organic, well-balanced polygons
        for (let i = 0; i < numCells; i++) {
            const poly = voronoi.cellPolygon(i);
            if (!poly) continue;
            let cx = 0, cy = 0;
            const len = poly.length - 1;
            for (let k = 0; k < len; k++) { cx += poly[k][0]; cy += poly[k][1]; }
            pts[i][0] = Math.max(4, Math.min(MAP_W - 4, cx / len));
            pts[i][1] = Math.max(4, Math.min(MAP_H - 4, cy / len));
        }
        delaunay = d3.Delaunay.from(pts);
        voronoi = delaunay.voronoi([0, 0, MAP_W, MAP_H]);

        // 2. Archetype-Aware Tectonic Plates
        const numPlates = 8 + Math.floor(rng() * 3);
        const plates = [];
        for (let p = 0; p < numPlates; p++) {
            const px = 160 + rng() * (MAP_W - 320);
            const py = 140 + rng() * (MAP_H - 280);
            const ang = rng() * Math.PI * 2;
            const spd = 0.55 + rng() * 0.45;
            const dCenter = Math.hypot((px / MAP_W - 0.5) * 2, (py / MAP_H - 0.5) * 2);

            let continental = rng() > 0.45;
            if (archetype === 'pangaea') continental = dCenter < 0.72;
            else if (archetype === 'inlandSea') continental = dCenter > 0.36 && dCenter < 0.92;
            else if (archetype === 'archipelago') continental = rng() > 0.65;

            plates.push({ id: p, x: px, y: py, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, continental });
        }

        const cells = new Array(numCells);
        for (let i = 0; i < numCells; i++) {
            const x = pts[i][0], y = pts[i][1];
            const warpX = plateNoise.noise(x * 0.0028, y * 0.0028) * 190;
            const warpY = plateNoise.noise(x * 0.0028 + 14.3, y * 0.0028 - 7.1) * 190;

            let bestP = 0, bestD = Infinity;
            for (let p = 0; p < plates.length; p++) {
                const d = (x + warpX - plates[p].x) ** 2 + (y + warpY - plates[p].y) ** 2;
                if (d < bestD) { bestD = d; bestP = p; }
            }

            cells[i] = {
                id: i, x, y,
                poly: voronoi.cellPolygon(i),
                neighbors: Array.from(delaunay.neighbors(i)),
                plateId: bestP,
                elev: 0, moist: 0, temp: 0,
                isLand: false, isOcean: false, isLake: false,
                isCoastal: false, biome: 'deepSea',
                realmId: -1, lakeId: -1,
                flux: 1, downhill: -1
            };
        }

        let stress = new Float32Array(numCells);
        for (const c of cells) {
            const pA = plates[c.plateId];
            let maxAbs = 0, signed = 0;
            for (const nId of c.neighbors) {
                const nc = cells[nId];
                if (nc.plateId === c.plateId) continue;
                const pB = plates[nc.plateId];
                const dx = nc.x - c.x, dy = nc.y - c.y;
                const len = Math.hypot(dx, dy) || 1;
                const relV = ((pA.vx - pB.vx) * (dx / len) + (pA.vy - pB.vy) * (dy / len));
                if (Math.abs(relV) > maxAbs) { maxAbs = Math.abs(relV); signed = relV; }
            }
            stress[c.id] = signed;
        }

        for (let pass = 0; pass < 3; pass++) {
            const nextStress = new Float32Array(numCells);
            for (const c of cells) {
                let sum = stress[c.id] * 2.2, cnt = 2.2;
                for (const nId of c.neighbors) { sum += stress[nId]; cnt++; }
                nextStress[c.id] = sum / cnt;
            }
            stress = nextStress;
        }

        // 3. Elevation, Fjord Detail, Moisture & Biomes
        const aspect = MAP_W / MAP_H;
        for (let i = 0; i < numCells; i++) {
            const c = cells[i];
            const nx = (c.x / MAP_W - 0.5) * 2 * aspect;
            const ny = (c.y / MAP_H - 0.5) * 2;

            const wx = (elevNoise.fbm(nx * 1.4 + 4.2, ny * 1.4 - 1.3, 3) - 0.5) * 0.65;
            const wy = (elevNoise.fbm(nx * 1.4 - 2.7, ny * 1.4 + 5.1, 3) - 0.5) * 0.65;

            const base = elevNoise.fbm((nx + wx) * 1.55, (ny + wy) * 1.55, 5);
            const ridge = elevNoise.ridged((nx + wx * 0.6) * 2.3 + 9.1, (ny + wy * 0.6) * 2.3 - 3.4, 4);
            const fjordDetail = elevNoise.noise(nx * 5.2 - 3.1, ny * 5.2 + 7.7) * 0.035;

            const distCenter = Math.hypot(nx / aspect, ny);
            const edgeFade = Math.max(0, Math.min(1, (1.02 - Math.max(Math.abs(nx / aspect), Math.abs(ny))) * 4.5));
            let mask = 0;

            if (archetype === 'pangaea') mask = (1 - distCenter * 0.85) * 0.42;
            else if (archetype === 'continents') {
                const dWest = Math.hypot((nx + 0.72), ny * 1.05);
                const dEast = Math.hypot((nx - 0.72), ny * 1.05);
                mask = Math.max(1 - dWest * 1.2, 1 - dEast * 1.2) * 0.40;
            } else if (archetype === 'archipelago') mask = (1 - distCenter * 0.45) * 0.14;
            else if (archetype === 'inlandSea') {
                const ring = Math.exp(-Math.pow((distCenter - 0.54) / 0.25, 2));
                mask = ring * 0.42 - Math.exp(-Math.pow(distCenter / 0.28, 2)) * 0.35;
            }

            const plateBias = plates[c.plateId].continental ? 0.045 : -0.035;
            const tec = stress[i] > 0 ? stress[i] * 0.22 : stress[i] * 0.14;

            c.elev = Math.max(0, Math.min(1, (base * 0.60 + ridge * 0.28 + fjordDetail + mask + plateBias + tec) * edgeFade));
            c.moist = moistNoise.fbm(nx * 1.9 + 12.4, ny * 1.9 + 8.7, 4);
            c.temp = 1 - Math.abs(ny) * 0.85 - Math.max(0, c.elev - seaLevel) * 0.65;

            c.isLand = c.elev >= seaLevel;
            c.isOcean = !c.isLand;

            if (c.isOcean) {
                c.biome = c.elev > seaLevel - 0.055 ? 'shallowSea' : c.elev > seaLevel - 0.14 ? 'midSea' : 'deepSea';
            } else {
                if (c.elev >= mountainLevel + 0.12) c.biome = 'snow';
                else if (c.elev >= mountainLevel) c.biome = 'mountain';
                else if (c.elev >= mountainLevel - 0.07) c.biome = 'hills';
                else if (c.elev <= seaLevel + 0.028 && c.moist < 0.56) c.biome = 'beach';
                else if (c.temp < 0.26) c.biome = 'taiga';
                else if (c.moist < 0.36 && c.temp > 0.45) c.biome = 'desert';
                else if (c.moist > 0.64 && c.temp > 0.68) c.biome = 'jungle';
                else if (c.moist > 0.52) c.biome = 'forest';
                else c.biome = 'plains';
            }
        }

        // 4. Priority-Flood Hydrology
        const filledElev = cells.map(c => c.elev);
        const visited = new Uint8Array(numCells);
        const pq = new Atlas.MinHeap();

        for (const c of cells) {
            if (c.isOcean) { visited[c.id] = 1; pq.push({ id: c.id, p: filledElev[c.id] }); }
        }

        const order = [];
        while (pq.size > 0) {
            const cur = pq.pop();
            order.push(cur.id);
            for (const nId of cells[cur.id].neighbors) {
                if (visited[nId]) continue;
                visited[nId] = 1;
                if (filledElev[nId] <= cur.p) filledElev[nId] = cur.p + 0.0005;
                cells[nId].downhill = cur.id;
                pq.push({ id: nId, p: filledElev[nId] });
            }
        }

        for (let k = order.length - 1; k >= 0; k--) {
            const c = cells[order[k]];
            if (c.isLand && c.downhill !== -1) {
                cells[c.downhill].flux += c.flux * (0.6 + c.moist * 1.4) * 0.55 + 1;
            }
        }

        // 5. Inland Lakes
        const lakeSeedPool = cells.filter(c => {
            if (!c.isLand || c.elev >= mountainLevel + 0.03) return false;
            if (c.neighbors.some(n => cells[n].isOcean)) return false;
            const pitDepth = filledElev[c.id] - c.elev;
            return pitDepth > 0.008 || (c.flux > 38 && c.elev < mountainLevel - 0.04);
        }).sort((a, b) => (filledElev[b.id] - b.elev + b.flux * 0.001) - (filledElev[a.id] - a.elev + a.flux * 0.001));

        const lakes = [];
        for (const seedCell of lakeSeedPool) {
            if (lakes.length >= 7) break;
            if (seedCell.isLake) continue;
            if (lakes.some(lk => Math.hypot(lk.x - seedCell.x, lk.y - seedCell.y) < 220)) continue;

            const targetSize = 2 + Math.floor(rng() * 7);
            const cluster = [seedCell];
            const seen = new Set([seedCell.id]);
            const frontier = [...seedCell.neighbors];

            while (cluster.length < targetSize && frontier.length > 0) {
                frontier.sort((a, b) => cells[a].elev - cells[b].elev);
                const nid = frontier.shift();
                if (seen.has(nid)) continue;
                seen.add(nid);
                const nc = cells[nid];
                if (!nc.isLand || nc.isLake) continue;
                if (nc.neighbors.some(k => cells[k].isOcean)) continue;
                if (nc.elev > seedCell.elev + 0.06) continue;

                cluster.push(nc);
                for (const nn of nc.neighbors) { if (!seen.has(nn)) frontier.push(nn); }
            }

            const lakeId = lakes.length;
            let sx = 0, sy = 0;
            cluster.forEach(lc => {
                lc.isLand = false; lc.isOcean = false; lc.isLake = true;
                lc.lakeId = lakeId; lc.biome = 'lake';
                sx += lc.x; sy += lc.y;
            });

            lakes.push({
                id: lakeId,
                name: (isSciFi ? 'Hydro-Basin ' : 'Lake ') + NameGen.makePlace(rng, false, isSciFi),
                x: sx / cluster.length, y: sy / cluster.length,
                cells: cluster.map(lc => lc.id)
            });
        }

        for (const c of cells) {
            if (!c.isLand) continue;
            for (const nId of c.neighbors) { if (cells[nId].isOcean) { c.isCoastal = true; break; } }
        }

        // 6. Rivers
        const rivers = [];
        const riverStarts = cells.filter(c => c.isLand && c.elev > seaLevel + 0.07 && c.flux > 15).sort((a, b) => b.flux - a.flux);
        const usedInRiver = new Set();

        for (const start of riverStarts) {
            if (usedInRiver.has(start.id)) continue;
            let cur = start, guard = 0, currentSeg = [];
            while (cur && guard++ < 160) {
                if (cur.isOcean) { currentSeg.push({ x: cur.x, y: cur.y, flux: cur.flux }); break; }
                if (cur.downhill === -1) break;
                const next = cells[cur.downhill];
                if (cur.isLake && next.isLake) {
                    if (currentSeg.length >= 3) rivers.push(currentSeg);
                    currentSeg = [];
                } else {
                    if (currentSeg.length === 0) currentSeg.push({ x: cur.x, y: cur.y, flux: cur.flux });
                    currentSeg.push({ x: next.x, y: next.y, flux: next.flux });
                }
                if (cur.isLand) usedInRiver.add(cur.id);
                cur = next;
            }
            if (currentSeg.length >= 3) rivers.push(currentSeg);
            if (rivers.length >= 30) break;
        }

        // 7. Realms & Capitals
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
                id: idx, name: info.fullName, shortName: info.shortName,
                color: Atlas.REALM_COLORS[idx % Atlas.REALM_COLORS.length],
                capitalCellId: cap.id, cells: [cap.id],
                motto: NameGen.makeMotto(rng, isSciFi),
                ruler: NameGen.makeRuler(rng, isSciFi),
                exports: [], lore: ''
            };
        });

        const realmCost = new Float32Array(numCells).fill(Infinity);
        const rPQ = new Atlas.MinHeap();
        realms.forEach((r, idx) => { realmCost[r.capitalCellId] = 0; rPQ.push({ id: r.capitalCellId, p: 0, rId: idx }); });

        while (rPQ.size > 0) {
            const cur = rPQ.pop();
            if (cur.p > realmCost[cur.id]) continue;
            for (const nId of cells[cur.id].neighbors) {
                const nc = cells[nId];
                let step = Math.hypot(nc.x - cells[cur.id].x, nc.y - cells[cur.id].y);
                if (nc.isOcean) step *= 5.5;
                else if (nc.isLake) step *= 2.8;
                else if (nc.biome === 'mountain' || nc.biome === 'snow') step *= 3.4;
                else if (nc.biome === 'forest' || nc.biome === 'desert') step *= 1.4;

                const newCost = cur.p + step;
                if (newCost < realmCost[nId] && newCost < 950) {
                    realmCost[nId] = newCost;
                    if (nc.isLand) nc.realmId = cur.rId;
                    rPQ.push({ id: nId, p: newCost, rId: cur.rId });
                }
            }
        }

        for (const c of cells) { if (c.isLand && c.realmId !== -1) realms[c.realmId].cells.push(c.id); }

        // 8. Landmarks (including Isolated Island Guarantee), Roads & Sea Routes
        const landmarks = [];
        realms.forEach(r => {
            const cap = cells[r.capitalCellId];
            landmarks.push({
                id: `lm-${landmarks.length}`,
                name: isSciFi ? `${r.shortName} ${cap.isCoastal ? 'Starport' : 'Prime'}` : (cap.isCoastal ? `${r.shortName} Harbor` : `${r.shortName} Citadels`),
                type: 'capital', realmId: r.id, cellId: cap.id, x: cap.x, y: cap.y, lore: ''
            });
        });

        const poiCandidates = cells.filter(c => c.isLand && c.elev < mountainLevel + 0.04).sort(() => rng() - 0.5);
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

        // Guarantee every sizable island (>= 16 cells) gets at least one landmark
        const islandSeen = new Uint8Array(numCells);
        const landmarkCellSet = new Set(landmarks.map(l => l.cellId));
        for (const c of cells) {
            if (!c.isLand || islandSeen[c.id]) continue;
            const island = [];
            const q = [c.id];
            islandSeen[c.id] = 1;
            let hasLm = false;
            while (q.length > 0) {
                const cid = q.pop();
                island.push(cells[cid]);
                if (landmarkCellSet.has(cid)) hasLm = true;
                for (const nId of cells[cid].neighbors) {
                    if (!islandSeen[nId] && cells[nId].isLand) {
                        islandSeen[nId] = 1;
                        q.push(nId);
                    }
                }
            }
            if (!hasLm && island.length >= 16) {
                const spot = island.find(ic => ic.isCoastal && ic.elev < mountainLevel) || island[0];
                const type = spot.isCoastal ? 'port' : 'ruin';
                landmarks.push({
                    id: `lm-${landmarks.length}`,
                    name: NameGen.makePlace(rng, type === 'port', isSciFi),
                    type, realmId: spot.realmId, cellId: spot.id, x: spot.x, y: spot.y, lore: ''
                });
            }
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

        const seaRoutes = [];
        const seaPairs = new Set();
        const seaPorts = landmarks.filter(l => l.type === 'port' || (l.type === 'capital' && cells[l.cellId].isCoastal));

        for (let i = 0; i < seaPorts.length; i++) {
            const a = seaPorts[i];
            const targets = seaPorts
                .filter((b, j) => i !== j && Math.hypot(a.x - b.x, a.y - b.y) > 120 && Math.hypot(a.x - b.x, a.y - b.y) < 1350)
                .sort((b1, b2) => Math.hypot(a.x - b1.x, a.y - b1.y) - Math.hypot(a.x - b2.x, a.y - b2.y))
                .slice(0, 2);

            for (const b of targets) {
                const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
                if (seaPairs.has(key)) continue;
                seaPairs.add(key);
                const route = findSeaRoute(cells, a.cellId, b.cellId);
                if (route && route.length > 3) seaRoutes.push(route);
            }
        }

        // 9. Sea Monsters & Ships (Cleared of Cartouche, Compass & Scale Bar)
        const isSafeHudPos = (x, y) => {
            if (x < 120 || x > MAP_W - 120 || y < 120 || y > MAP_H - 120) return false;
            if (x < 560 && y < 200) return false;                    // Title Cartouche
            if (x < 280 && y > MAP_H - 280) return false;            // Compass Rose
            if (x > MAP_W - 360 && y > MAP_H - 140) return false;    // Scale Bar
            return true;
        };

        const openWaterPool = cells.filter(c => {
            if (!c.isOcean || c.biome === 'shallowSea') return false;
            if (!isSafeHudPos(c.x, c.y)) return false;
            return !c.neighbors.some(n => cells[n].isLand);
        }).sort(() => rng() - 0.5);

        const seaMonsters = [];
        const monsterKinds = ['serpent', 'kraken', 'whale'];
        const monsterNames = isSciFi
            ? ['Abyssal Anomaly IV', 'Tachyon Leviathan', 'The Pale Dreadnought', 'Sector-Zero Kraken']
            : ['The Pale Spine-Serpent', 'Old Maw of the Trench', 'Crimson Kraken', 'The Silver Leviathan'];

        for (const c of openWaterPool) {
            if (seaMonsters.length >= 3) break;
            if (seaMonsters.some(m => Math.hypot(m.x - c.x, m.y - c.y) < 420)) continue;
            const kind = monsterKinds[seaMonsters.length % monsterKinds.length];
            seaMonsters.push({
                id: `beast-${seaMonsters.length}`, x: c.x, y: c.y, kind,
                name: monsterNames[seaMonsters.length % monsterNames.length],
                caption: isSciFi ? 'SONAR HAZARD // CLASS-IV' : 'Hic Sunt Dracones'
            });
        }

        const ships = [];
        const shipNames = isSciFi
            ? ['CSS Horizon', 'UCS Star-Runner', 'SS Vespera', 'MV Helios Dawn', 'ISV Starlight']
            : ['HMS Dawnbreaker', 'The Gilded Gull', 'Wavecrest', 'Sea-Valkyrie', 'Golden Hind'];

        // Place first few ships near real sea trade lanes, facing along route
        for (const route of seaRoutes) {
            if (ships.length >= 3) break;
            if (route.length < 6) continue;
            const idx = Math.floor(route.length * (0.32 + rng() * 0.36));
            const p = route[idx];
            const pNext = route[Math.min(route.length - 1, idx + 1)];
            if (!isSafeHudPos(p.x, p.y)) continue;
            if (seaMonsters.some(m => Math.hypot(m.x - p.x, m.y - p.y) < 200)) continue;
            if (ships.some(s => Math.hypot(s.x - p.x, s.y - p.y) < 300)) continue;
            const homeRealm = realms.length ? realms[Math.floor(rng() * realms.length)] : null;
            ships.push({
                id: `ship-${ships.length}`,
                x: p.x + 12, y: p.y - 18,
                dir: pNext.x >= p.x ? 1 : -1,
                name: shipNames[ships.length % shipNames.length],
                realmId: homeRealm ? homeRealm.id : -1
            });
        }

        for (const c of openWaterPool) {
            if (ships.length >= 4) break;
            if (seaMonsters.some(m => Math.hypot(m.x - c.x, m.y - c.y) < 220)) continue;
            if (ships.some(s => Math.hypot(s.x - c.x, s.y - c.y) < 340)) continue;
            const homeRealm = realms.length ? realms[Math.floor(rng() * realms.length)] : null;
            ships.push({
                id: `ship-${ships.length}`, x: c.x, y: c.y, dir: rng() > 0.5 ? 1 : -1,
                name: shipNames[ships.length % shipNames.length],
                realmId: homeRealm ? homeRealm.id : -1
            });
        }

        // 10. Coastlines, Borders & Tectonic Fault Lines
        const edgeMap = new Map();
        const qKey = p => `${Math.round(p[0] * 4)},${Math.round(p[1] * 4)}`;

        for (const c of cells) {
            if (!c.poly) continue;
            for (let k = 0; k < c.poly.length - 1; k++) {
                const p1 = c.poly[k], p2 = c.poly[k + 1];
                const k1 = qKey(p1), k2 = qKey(p2);
                const ek = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
                let entry = edgeMap.get(ek);
                if (!entry) { entry = { p1, p2, k1, k2, cells: [c.id] }; edgeMap.set(ek, entry); }
                else entry.cells.push(c.id);
            }
        }

        const coastSegments = [], borderSegments = [], plateSegments = [];
        for (const e of edgeMap.values()) {
            if (e.cells.length === 2) {
                const a = cells[e.cells[0]], b = cells[e.cells[1]];
                if (a.isLand !== b.isLand) coastSegments.push(e);
                else if (a.isLand && b.isLand && a.realmId !== b.realmId) borderSegments.push({ p1: e.p1, p2: e.p2 });
                if (a.plateId !== b.plateId) {
                    const pA = plates[a.plateId], pB = plates[b.plateId];
                    const dx = b.x - a.x, dy = b.y - a.y;
                    const len = Math.hypot(dx, dy) || 1;
                    const relV = (pA.vx - pB.vx) * (dx / len) + (pA.vy - pB.vy) * (dy / len);
                    plateSegments.push({
                        p1: e.p1, p2: e.p2, nx: dx / len, ny: dy / len,
                        kind: relV > 0.14 ? 'convergent' : relV < -0.14 ? 'divergent' : 'transform'
                    });
                }
            }
        }

        Atlas.world = {
            seed,
            mode: isSciFi ? 'scifi' : 'fantasy',
            worldName: '',
            worldLore: '',
            delaunay,
            seaLevel, mountainLevel,
            cells, plates, lakes, rivers, roads, seaRoutes, seaMonsters, ships, realms, landmarks,
            coastPolylines: stitchSegments(coastSegments),
            borderSegments, plateSegments,
            oceans: [], pins: []
        };

        Atlas.synthesizeWorldLore(Atlas.world, rng);
        Atlas.selectedEntity = { kind: 'world' };
    };
})(window.Atlas);
