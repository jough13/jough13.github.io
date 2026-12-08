(function (Atlas) {
    'use strict';

    const CITY_W = 1600;
    const CITY_H = 1200;
    const CITY_RS = 1.5;

    const cityCanvas = document.createElement('canvas');
    cityCanvas.width = Math.round(CITY_W * CITY_RS);
    cityCanvas.height = Math.round(CITY_H * CITY_RS);
    const cctx = cityCanvas.getContext('2d');
    const crc = rough.canvas(cityCanvas);

    let overlayEl = null;
    let viewEl = null;
    let vctx = null;
    let city = null;
    let lastOpts = null;
    let cam = { x: CITY_W / 2, y: CITY_H / 2, zoom: 0.75 };
    let selectedDistrict = null;
    let selectedPoi = null;

    Atlas.isCityOpen = false;

    function normAngle(a) {
        while (a > Math.PI) a -= Math.PI * 2;
        while (a < -Math.PI) a += Math.PI * 2;
        return a;
    }

    function angleDiff(a, b) {
        return Math.abs(normAngle(a - b));
    }

    // =========================================================================
    // EXTRACT TRUE GEOGRAPHICAL CONTEXT FROM WORLD MAP
    // =========================================================================
    function extractGeoContext(world, lm) {
        const cell = world.cells[lm.cellId];
        const realm = lm.realmId !== -1 ? world.realms[lm.realmId] : null;

        // 1. Gather 1-ring & 2-ring neighborhood cells with compass bearings
        const twoRing = new Set();
        for (const n1 of cell.neighbors) {
            twoRing.add(n1);
            for (const n2 of world.cells[n1].neighbors) {
                if (n2 !== cell.id) twoRing.add(n2);
            }
        }

        let ox = 0, oy = 0, oceanCount = 0;
        const neighborBiomes = [];
        let bestUpCell = null, bestUpFlux = -1;

        for (const nid of twoRing) {
            const nc = world.cells[nid];
            const dx = nc.x - cell.x, dy = nc.y - cell.y;
            const dist = Math.hypot(dx, dy) || 1;
            const ang = Math.atan2(dy, dx);
            const weight = cell.neighbors.includes(nid) ? 2.0 : 0.7;

            if (nc.isOcean) {
                ox += (dx / dist) * weight;
                oy += (dy / dist) * weight;
                oceanCount++;
            } else if (nc.isLand) {
                neighborBiomes.push({ angle: ang, biome: nc.biome });
            }

            if (nc.downhill === cell.id && nc.flux > bestUpFlux) {
                bestUpFlux = nc.flux;
                bestUpCell = nc;
            }
        }

        const isCoastal = !!cell.isCoastal;
        const coastAngle = (isCoastal && oceanCount > 0) ? Math.atan2(oy, ox) : Math.PI / 2;

        // 2. River inflow & outflow angles
        const hasRiver = cell.flux > 6;
        let riverDownAngle = isCoastal ? coastAngle : Math.PI * 0.15;
        if (cell.downhill !== -1) {
            const dc = world.cells[cell.downhill];
            riverDownAngle = Math.atan2(dc.y - cell.y, dc.x - cell.x);
        }
        let riverUpAngle = normAngle(riverDownAngle + Math.PI);
        if (bestUpCell) {
            riverUpAngle = Math.atan2(bestUpCell.y - cell.y, bestUpCell.x - cell.x);
        }

        // 3. Real incoming road bearings & destination names
        const roadEntries = [];
        for (const road of world.roads || []) {
            if (road.length < 2) continue;
            const pStart = road[0], pEnd = road[road.length - 1];
            const dStart = Math.hypot(pStart.x - lm.x, pStart.y - lm.y);
            const dEnd = Math.hypot(pEnd.x - lm.x, pEnd.y - lm.y);

            if (dStart < 15) {
                const probe = road[Math.min(road.length - 1, 2)];
                const destLm = world.landmarks.find(l => l.id !== lm.id && Math.hypot(l.x - pEnd.x, l.y - pEnd.y) < 25);
                roadEntries.push({
                    angle: Math.atan2(probe.y - lm.y, probe.x - lm.x),
                    dest: destLm ? destLm.name : null
                });
            } else if (dEnd < 15) {
                const probe = road[Math.max(0, road.length - 3)];
                const destLm = world.landmarks.find(l => l.id !== lm.id && Math.hypot(l.x - pStart.x, l.y - pStart.y) < 25);
                roadEntries.push({
                    angle: Math.atan2(probe.y - lm.y, probe.x - lm.x),
                    dest: destLm ? destLm.name : null
                });
            }
        }

        // 4. Local Guild & Faith
        const localFaith = (world.faiths || []).find(f => f.holySiteId === lm.id)
            || (realm ? (world.faiths || []).find(f => f.id === realm.faithId) : null)
            || (world.faiths || [])[0] || null;

        const localGuild = (world.guilds || []).find(g => g.hqId === lm.id)
            || (realm ? (world.guilds || []).find(g => g.realmId === realm.id) : null)
            || (world.guilds || [])[0] || null;

        return {
            seed: `${world.seed}-${lm.id}`,
            name: lm.name,
            type: lm.type,
            subtitle: realm ? `${lm.type.toUpperCase()} of ${realm.shortName}` : lm.type.toUpperCase(),
            population: lm.population || '12,000',
            realmColor: realm ? realm.color : '#8c4438',
            tavern: lm.tavern,
            isSciFi: world.mode === 'scifi',
            isCoastal,
            coastAngle,
            hasRiver,
            riverUpAngle,
            riverDownAngle,
            roadEntries,
            neighborBiomes,
            centerBiome: cell.biome,
            localFaith,
            localGuild
        };
    }

    // =========================================================================
    // PROCEDURAL CITY GENERATOR (DIRECTION-AWARE WARDS, WALLS, HARBOR, RIVER)
    // =========================================================================
    function generateCityData(opts) {
        const seed = opts.seed || 'Aethelgard-City';
        const rng = Atlas.createPRNG(seed);
        const isSciFi = !!opts.isSciFi;
        const isCoastal = !!opts.isCoastal;
        const hasRiver = opts.hasRiver !== undefined ? opts.hasRiver : rng() > 0.35;
        const scaleTier = opts.type === 'capital' ? 1.15 : opts.type === 'port' ? 1.0 : 0.84;

        const coastAngle = opts.coastAngle ?? Math.PI / 2;
        const cosC = Math.cos(coastAngle), sinC = Math.sin(coastAngle);
        const txC = -sinC, tyC = cosC;

        // Shift city center slightly inland away from the harbor coast
        const cx = CITY_W * 0.5 - (isCoastal ? cosC * 75 : 0);
        const cy = CITY_H * 0.5 - (isCoastal ? sinC * 75 : 0);
        const wallRadius = 345 * scaleTier;
        const shoreDist = wallRadius * 0.88;
        const coastPhase = rng() * Math.PI * 2;

        const signedDistToSea = (px, py) => {
            if (!isCoastal) return -9999;
            const dx = px - cx, dy = py - cy;
            const along = dx * cosC + dy * sinC;
            const perp = dx * txC + dy * tyC;
            const wave = Math.sin(perp * 0.009 + coastPhase) * 24 + Math.cos(perp * 0.022) * 10;
            return along - (shoreDist + wave);
        };

        // River centerline sampled from upstream angle -> offset bend -> downstream angle
        const riverSamples = [];
        if (hasRiver) {
            const upAng = opts.riverUpAngle ?? (-Math.PI * 0.85);
            const downAng = isCoastal ? coastAngle : (opts.riverDownAngle ?? (Math.PI * 0.15));
            const p0 = { x: cx + Math.cos(upAng) * 1150, y: cy + Math.sin(upAng) * 1150 };
            const p2 = { x: cx + Math.cos(downAng) * 1150, y: cy + Math.sin(downAng) * 1150 };
            // Offset mid-bend gently toward the side so the river doesn't slice right through the central plaza
            const midAng = normAngle(upAng + Math.PI * 0.5);
            const p1 = { x: cx + Math.cos(midAng) * 105, y: cy + Math.sin(midAng) * 105 };

            for (let s = 0; s <= 60; s++) {
                const t = s / 60, it = 1 - t;
                const rx = it * it * p0.x + 2 * it * t * p1.x + t * t * p2.x;
                const ry = it * it * p0.y + 2 * it * t * p1.y + t * t * p2.y;
                if (isCoastal && signedDistToSea(rx, ry) > 22) break;
                riverSamples.push({ x: rx, y: ry });
            }
        }

        const distToRiver = (px, py) => {
            if (riverSamples.length < 2) return { dist: 9999, ang: 0 };
            let bestD = Infinity, bestIdx = 0;
            for (let i = 0; i < riverSamples.length; i++) {
                const d = Math.hypot(riverSamples[i].x - px, riverSamples[i].y - py);
                if (d < bestD) { bestD = d; bestIdx = i; }
            }
            const a = riverSamples[Math.max(0, bestIdx - 1)];
            const b = riverSamples[Math.min(riverSamples.length - 1, bestIdx + 1)];
            return { dist: bestD, ang: Math.atan2(b.y - a.y, b.x - a.x) };
        };

        // Helper: find nearest directional biome from world neighbors
        const neighborBiomes = opts.neighborBiomes || [];
        const getBiomeAtAngle = ang => {
            if (!neighborBiomes.length) return opts.centerBiome || 'plains';
            let best = neighborBiomes[0].biome, bestDiff = Infinity;
            for (const nb of neighborBiomes) {
                const diff = angleDiff(ang, nb.angle);
                if (diff < bestDiff) { bestDiff = diff; best = nb.biome; }
            }
            return best;
        };

        // 1. Radial + Countryside Voronoi Sites
        const pts = [[cx, cy]];
        const totalSites = Math.round(145 * scaleTier);
        for (let i = 1; i < totalSites; i++) {
            const inner = i < totalSites * 0.74;
            const ang = rng() * Math.PI * 2;
            const r = inner
                ? Math.pow(rng(), 0.62) * wallRadius * 0.96
                : wallRadius * 1.08 + rng() * 340;
            pts.push([
                Math.max(36, Math.min(CITY_W - 36, cx + Math.cos(ang) * r * 1.12)),
                Math.max(36, Math.min(CITY_H - 36, cy + Math.sin(ang) * r * 0.94))
            ]);
        }

        let delaunay = d3.Delaunay.from(pts);
        let voronoi = delaunay.voronoi([0, 0, CITY_W, CITY_H]);
        for (let i = 1; i < pts.length; i++) {
            const poly = voronoi.cellPolygon(i);
            if (!poly) continue;
            let sx = 0, sy = 0;
            const len = poly.length - 1;
            for (let k = 0; k < len; k++) { sx += poly[k][0]; sy += poly[k][1]; }
            pts[i][0] = Math.max(20, Math.min(CITY_W - 20, sx / len));
            pts[i][1] = Math.max(20, Math.min(CITY_H - 20, sy / len));
        }
        delaunay = d3.Delaunay.from(pts);
        voronoi = delaunay.voronoi([0, 0, CITY_W, CITY_H]);

        // 2. Districts & Blocks
        const districtDefs = isSciFi ? [
            { key: 'citadel',  name: 'Command Spire',       color: '#4c7399' },
            { key: 'plaza',    name: 'Central Nexus',       color: '#5f7d8c' },
            { key: 'noble',    name: 'Executive Terrace',   color: '#6b5e99' },
            { key: 'merchant', name: 'Reactor & Trade Bay', color: '#8f6e3e' },
            { key: 'temple',   name: 'Bio-Dome Gardens',    color: '#3f8266' },
            { key: 'docks',    name: 'Shuttle Waterfront',  color: '#3b7380' },
            { key: 'slums',    name: 'Hab-Blocks Sector',   color: '#5e5652' }
        ] : [
            { key: 'citadel',  name: 'High Citadel',        color: '#8c4438' },
            { key: 'plaza',    name: 'Grand Market',        color: '#a88c58' },
            { key: 'noble',    name: 'Noble Quarter',       color: '#765780' },
            { key: 'merchant', name: 'Guild & Artisans',    color: '#9e6b3b' },
            { key: 'temple',   name: 'Temple Precinct',     color: '#597a54' },
            { key: 'docks',    name: 'Dockside Ward',       color: '#4c7580' },
            { key: 'slums',    name: 'Lowtown',             color: '#756658' }
        ];

        const blocks = [];
        for (let i = 0; i < pts.length; i++) {
            const [bx, by] = pts[i];
            const poly = voronoi.cellPolygon(i);
            if (!poly) continue;

            const d = Math.hypot((bx - cx) / 1.12, (by - cy) / 0.94);
            const seaDist = signedDistToSea(bx, by);
            const isSea = isCoastal && seaDist > 0;
            const isRiver = hasRiver && !isSea && distToRiver(bx, by).dist < 26;
            const inWall = !isSea && !isRiver && d <= wallRadius;

            let district = 'rural';
            if (isSea) district = 'sea';
            else if (isRiver) district = 'river';
            else if (inWall) {
                if (i === 0) district = 'plaza';
                else if (d < wallRadius * 0.30 && bx <= cx + 30) district = 'citadel';
                else if (isCoastal && seaDist > -130) district = 'docks';
                else if (d < wallRadius * 0.56) district = bx < cx ? 'noble' : 'temple';
                else if (by < cy) district = 'merchant';
                else district = 'slums';
            }

            blocks.push({
                id: i, x: bx, y: by, poly,
                inWall, isSea, isRiver, district,
                ruralBiome: getBiomeAtAngle(Math.atan2(by - cy, bx - cx)),
                buildings: []
            });
        }

        // 3. Street-Facing Architectural Footprints
        for (const b of blocks) {
            if (b.isSea || b.isRiver || b.district === 'plaza') continue;

            const insetScale = b.inWall ? 0.78 : 0.85;
            const insetPoly = b.poly.map(p => [
                b.x + (p[0] - b.x) * insetScale,
                b.y + (p[1] - b.y) * insetScale
            ]);

            if (!b.inWall) {
                if (rng() > 0.65 && b.ruralBiome !== 'mountain' && b.ruralBiome !== 'snow') {
                    b.buildings.push({ x: b.x, y: b.y, w: 18 + rng() * 12, h: 11 + rng() * 7, ang: rng() * Math.PI, kind: 'farm' });
                }
                continue;
            }

            if (b.district === 'citadel') {
                b.buildings.push({ x: b.x, y: b.y, w: 38, h: 28, ang: rng() * 0.4, kind: 'keep' });
                continue;
            }

            for (let k = 0; k < insetPoly.length - 1; k++) {
                const p1 = insetPoly[k], p2 = insetPoly[k + 1];
                const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
                const edgeLen = Math.hypot(dx, dy);
                if (edgeLen < 18) continue;

                const ang = Math.atan2(dy, dx);
                let nx = -dy / edgeLen, ny = dx / edgeLen;
                const mx = (p1[0] + p2[0]) * 0.5, my = (p1[1] + p2[1]) * 0.5;
                if ((b.x - mx) * nx + (b.y - my) * ny < 0) { nx = -nx; ny = -ny; }

                const step = b.district === 'slums' ? 16 : 21;
                const count = Math.max(1, Math.floor(edgeLen / step));
                for (let j = 0; j < count; j++) {
                    if (rng() < 0.14) continue;
                    const t = (j + 0.5) / count;
                    const depth = (b.district === 'noble' ? 16 : 11) + rng() * 6;
                    const width = (edgeLen / count) * (0.72 + rng() * 0.18);
                    b.buildings.push({
                        x: p1[0] + dx * t + nx * (depth * 0.52),
                        y: p1[1] + dy * t + ny * (depth * 0.52),
                        w: width, h: depth, ang, kind: b.district
                    });
                }
            }
        }

        // 4. Fortified Walls + Direction-Matched Gates + Bastion Towers
        const edgeMap = new Map();
        const qKey = p => `${Math.round(p[0] * 3)},${Math.round(p[1] * 3)}`;
        for (const b of blocks) {
            if (!b.inWall) continue;
            for (let k = 0; k < b.poly.length - 1; k++) {
                const p1 = b.poly[k], p2 = b.poly[k + 1];
                const k1 = qKey(p1), k2 = qKey(p2);
                const ek = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
                const prev = edgeMap.get(ek);
                if (prev) prev.count++;
                else edgeMap.set(ek, { p1, p2, count: 1 });
            }
        }

        const wallSegments = [];
        const towers = [];
        const towerKeys = new Set();

        for (const e of edgeMap.values()) {
            if (e.count === 1) {
                const mx = (e.p1[0] + e.p2[0]) * 0.5, my = (e.p1[1] + e.p2[1]) * 0.5;
                if (isCoastal && signedDistToSea(mx, my) > -55) continue;
                wallSegments.push(e);
                const k1 = qKey(e.p1);
                if (!towerKeys.has(k1) && rng() > 0.35) {
                    towerKeys.add(k1);
                    towers.push({ x: e.p1[0], y: e.p1[1] });
                }
            }
        }

        // Place Gates aligned to real World Road angles first, then fill cardinal angles
        const desiredGateEntries = [...(opts.roadEntries || [])];
        const fallbackAngles = [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5];
        for (const fa of fallbackAngles) {
            if (desiredGateEntries.length >= 4) break;
            if (isCoastal && angleDiff(fa, coastAngle) < 0.75) continue;
            if (desiredGateEntries.some(g => angleDiff(g.angle, fa) < 0.7)) continue;
            desiredGateEntries.push({ angle: fa, dest: null });
        }

        const gates = [];
        for (const entry of desiredGateEntries) {
            if (isCoastal && angleDiff(entry.angle, coastAngle) < 0.6) continue;
            let bestSeg = null, bestDiff = Infinity;
            for (const w of wallSegments) {
                const mx = (w.p1[0] + w.p2[0]) * 0.5, my = (w.p1[1] + w.p2[1]) * 0.5;
                const wang = Math.atan2(my - cy, mx - cx);
                const diff = angleDiff(wang, entry.angle);
                if (diff < bestDiff) { bestDiff = diff; bestSeg = w; }
            }
            if (bestSeg) {
                const mx = (bestSeg.p1[0] + bestSeg.p2[0]) * 0.5;
                const my = (bestSeg.p1[1] + bestSeg.p2[1]) * 0.5;
                if (!gates.some(g => Math.hypot(g.x - mx, g.y - my) < 95)) {
                    gates.push({
                        x: mx, y: my,
                        ang: Math.atan2(bestSeg.p2[1] - bestSeg.p1[1], bestSeg.p2[0] - bestSeg.p1[0]),
                        outAngle: entry.angle,
                        dest: entry.dest
                    });
                }
            }
        }

        // 5. Outbound Highways + River Bridges
        const highways = gates.map(g => {
            const ang = g.outAngle;
            const outX = g.x + Math.cos(ang) * 600;
            const outY = g.y + Math.sin(ang) * 600;
            return {
                pts: [{ x: cx, y: cy }, { x: g.x, y: g.y }, { x: outX, y: outY }],
                dest: g.dest,
                outAngle: ang
            };
        });

        const bridges = [];
        if (hasRiver && riverSamples.length > 2) {
            for (const hw of highways) {
                for (let s = 0; s < hw.pts.length - 1; s++) {
                    const a = hw.pts[s], b = hw.pts[s + 1];
                    for (let t = 0.05; t <= 0.95; t += 0.05) {
                        const px = a.x + (b.x - a.x) * t, py = a.y + (b.y - a.y) * t;
                        if (isCoastal && signedDistToSea(px, py) > -10) continue;
                        const rInfo = distToRiver(px, py);
                        if (rInfo.dist < 16 && !bridges.some(br => Math.hypot(br.x - px, br.y - py) < 70)) {
                            bridges.push({ x: px, y: py, ang: rInfo.ang });
                        }
                    }
                }
            }
        }

        // 6. Rotated Harbor Piers Along True Coast Angle
        const piers = [];
        if (isCoastal) {
            for (let i = 0; i < 4; i++) {
                const perp = -210 + i * 140 + (rng() - 0.5) * 24;
                const wave = Math.sin(perp * 0.009 + coastPhase) * 24 + Math.cos(perp * 0.022) * 10;
                const px = cx + cosC * (shoreDist + wave - 6) + txC * perp;
                const py = cy + sinC * (shoreDist + wave - 6) + tyC * perp;
                if (px > 40 && px < CITY_W - 40 && py > 40 && py < CITY_H - 40) {
                    piers.push({ x: px, y: py, ang: coastAngle, len: 56 + rng() * 26 });
                }
            }
        }

        // 7. Directional Countryside Stamps Outside Walls
        const countryStamps = [];
        for (let i = 0; i < 120; i++) {
            const sx = 55 + rng() * (CITY_W - 110);
            const sy = 55 + rng() * (CITY_H - 110);
            if (isCoastal && signedDistToSea(sx, sy) > -18) continue;
            if (hasRiver && distToRiver(sx, sy).dist < 34) continue;
            if (Math.hypot((sx - cx) / 1.12, (sy - cy) / 0.94) < wallRadius + 28) continue;

            const biome = getBiomeAtAngle(Math.atan2(sy - cy, sx - cx));
            countryStamps.push({ x: sx, y: sy, biome, size: 7 + rng() * 6 });
        }

        // 8. Notable POIs (Wired to Real World Faith & Guild Names!)
        const pickBlock = (distKey, fallbackIdx = 0) =>
            blocks.find(b => b.district === distKey && b.inWall) || blocks[fallbackIdx];

        const bKeep = pickBlock('citadel', 0);
        const bTavern = pickBlock('merchant', 2);
        const bTemple = pickBlock('temple', 3);
        const bGuild = pickBlock('noble', 4);
        const bDocks = isCoastal ? pickBlock('docks', 1) : null;

        const faithName = opts.localFaith ? `${opts.localFaith.name}` : (isSciFi ? 'Main Bio-Dome Conservatory' : 'Sanctum of the Silver Bell');
        const faithIcon = opts.localFaith ? opts.localFaith.symbol : (isSciFi ? '🌿' : '🕯️');
        const guildName = opts.localGuild ? `${opts.localGuild.name} Hall` : (isSciFi ? 'Syndicate Exchange Hub' : 'Chartered Guildhall');
        const guildIcon = opts.localGuild ? opts.localGuild.symbol : (isSciFi ? '🛰️' : '⚖️');

        const pois = [
            { id: 'cpoi-1', name: isSciFi ? 'Central Command Core' : 'The High Keep', x: bKeep.x, y: bKeep.y, icon: isSciFi ? '🛸' : '🏰', desc: 'Seat of local defense, archives, and garrison.' },
            { id: 'cpoi-2', name: opts.tavern || (isSciFi ? 'Dockside Cantina' : 'The Gilded Astrolabe'), x: bTavern.x, y: bTavern.y, icon: '🍺', desc: 'Famed local gathering hall for rumors, contracts, and guides.' },
            { id: 'cpoi-3', name: faithName, x: bTemple.x, y: bTemple.y, icon: faithIcon, desc: opts.localFaith ? opts.localFaith.domain : 'Principal sanctuary and hospice.' },
            { id: 'cpoi-4', name: guildName, x: bGuild.x, y: bGuild.y, icon: guildIcon, desc: opts.localGuild ? opts.localGuild.type : 'Trade tariffs, charters, and caravans.' }
        ];
        if (bDocks) {
            pois.push({ id: 'cpoi-5', name: isSciFi ? 'Orbital Shuttle Quay' : 'Harbormaster Wharf', x: bDocks.x, y: bDocks.y, icon: isSciFi ? '🚀' : '⚓', desc: 'Customs house and deepwater berths.' });
        }

        const districts = [];
        districtDefs.forEach(def => {
            const dBlocks = blocks.filter(b => b.district === def.key);
            if (!dBlocks.length) return;
            let sx = 0, sy = 0;
            dBlocks.forEach(b => { sx += b.x; sy += b.y; });
            districts.push({ ...def, x: sx / dBlocks.length, y: sy / dBlocks.length, count: dBlocks.length });
        });

        city = {
            name: opts.name || 'Aethelhaven',
            subtitle: opts.subtitle || (isSciFi ? 'Orbital Colony Sector Plan' : 'Chartered Free City'),
            population: opts.population || '18,400',
            realmColor: opts.realmColor || '#b84a39',
            seed, isSciFi, isCoastal, hasRiver,
            coastAngle, cosC, sinC, txC, tyC, shoreDist, coastPhase,
            cx, cy, wallRadius,
            blocks, riverSamples, wallSegments, towers, gates, highways, bridges, piers, countryStamps, pois, districts
        };
    }

    // =========================================================================
    // HAND-INKED ARCHITECTURAL CITY RENDERER
    // =========================================================================
    function renderCityArtwork() {
        if (!city) return;
        const styleKey = Atlas.el.style?.value || 'vellum';
        const style = Atlas.STYLES[styleKey] || Atlas.STYLES.vellum;
        const isSciFi = city.isSciFi || style.mode === 'scifi';

        cctx.setTransform(CITY_RS, 0, 0, CITY_RS, 0, 0);

        // 1. Parchment Base + Directional Biome Countryside Washes
        cctx.fillStyle = style.paperBase;
        cctx.fillRect(0, 0, CITY_W, CITY_H);

        for (const b of city.blocks) {
            if (b.isSea || b.isRiver || !b.poly) continue;
            cctx.beginPath();
            b.poly.forEach((p, idx) => idx === 0 ? cctx.moveTo(p[0], p[1]) : cctx.lineTo(p[0], p[1]));
            cctx.closePath();
            cctx.fillStyle = b.inWall ? (style.biomes.plains) : (style.biomes[b.ruralBiome] || style.biomes.plains);
            cctx.globalAlpha = b.inWall ? 0.35 : 0.62;
            cctx.fill();
            cctx.globalAlpha = 1;
        }

        // 2. Rotated Harbor Ocean & Concentric Ripples
        if (city.isCoastal) {
            const { cx, cy, cosC, sinC, txC, tyC, shoreDist, coastPhase } = city;
            const shorePt = (perp, off = 0) => {
                const wave = Math.sin(perp * 0.009 + coastPhase) * 24 + Math.cos(perp * 0.022) * 10;
                const d = shoreDist + wave + off;
                return [cx + cosC * d + txC * perp, cy + sinC * d + tyC * perp];
            };

            cctx.save();
            cctx.beginPath();
            for (let p = -1400; p <= 1400; p += 25) {
                const [sx, sy] = shorePt(p, 0);
                if (p === -1400) cctx.moveTo(sx, sy); else cctx.lineTo(sx, sy);
            }
            const [ex1, ey1] = shorePt(1400, 1800);
            const [ex2, ey2] = shorePt(-1400, 1800);
            cctx.lineTo(ex1, ey1);
            cctx.lineTo(ex2, ey2);
            cctx.closePath();
            cctx.fillStyle = style.shallowSea;
            cctx.fill();

            cctx.strokeStyle = style.rippleInk;
            cctx.lineWidth = 2;
            for (const off of [10, 22, 34]) {
                cctx.beginPath();
                for (let p = -1400; p <= 1400; p += 25) {
                    const [rx, ry] = shorePt(p, off);
                    if (p === -1400) cctx.moveTo(rx, ry); else cctx.lineTo(rx, ry);
                }
                cctx.stroke();
            }
            cctx.restore();
        }

        // 3. Winding River (along true upstream -> downstream vector)
        if (city.hasRiver && city.riverSamples.length > 1) {
            cctx.save();
            cctx.lineCap = 'round';
            cctx.lineJoin = 'round';
            cctx.beginPath();
            city.riverSamples.forEach((p, idx) => idx === 0 ? cctx.moveTo(p.x, p.y) : cctx.lineTo(p.x, p.y));
            cctx.strokeStyle = style.ink;
            cctx.lineWidth = 36;
            cctx.stroke();
            cctx.strokeStyle = style.riverColor;
            cctx.lineWidth = 31;
            cctx.stroke();
            cctx.restore();
        }

        // 4. Highways & Inner Streets
        cctx.save();
        cctx.strokeStyle = style.biomes.beach;
        cctx.lineCap = 'round';
        for (const hw of city.highways) {
            cctx.lineWidth = 14;
            cctx.beginPath();
            hw.pts.forEach((p, i) => i === 0 ? cctx.moveTo(p.x, p.y) : cctx.lineTo(p.x, p.y));
            cctx.stroke();
        }

        cctx.strokeStyle = isSciFi ? style.ink : '#d4c39e';
        cctx.globalAlpha = isSciFi ? 0.25 : 0.7;
        cctx.lineWidth = 6;
        for (const b of city.blocks) {
            if (!b.inWall || b.isSea || b.isRiver) continue;
            cctx.beginPath();
            b.poly.forEach((p, idx) => idx === 0 ? cctx.moveTo(p[0], p[1]) : cctx.lineTo(p[0], p[1]));
            cctx.closePath();
            cctx.stroke();
        }
        cctx.restore();

        // 5. Stone Arched Bridges
        for (const br of city.bridges) {
            cctx.save();
            cctx.translate(br.x, br.y);
            cctx.rotate(br.ang);
            cctx.fillStyle = style.paperBase;
            cctx.strokeStyle = style.ink;
            cctx.lineWidth = 2;
            cctx.fillRect(-13, -22, 26, 44);
            cctx.strokeRect(-13, -22, 26, 44);
            cctx.restore();
        }

        // 6. Central Plaza
        const plazaBlock = city.blocks[0];
        if (plazaBlock) {
            cctx.save();
            cctx.beginPath();
            plazaBlock.poly.forEach((p, idx) => idx === 0 ? cctx.moveTo(p[0], p[1]) : cctx.lineTo(p[0], p[1]));
            cctx.closePath();
            cctx.fillStyle = isSciFi ? style.biomes.hills : '#e3d2ab';
            cctx.fill();
            cctx.strokeStyle = style.ink;
            cctx.lineWidth = 1.6;
            cctx.stroke();
            cctx.fillStyle = style.riverColor;
            cctx.beginPath(); cctx.arc(plazaBlock.x, plazaBlock.y, 11, 0, Math.PI * 2); cctx.fill(); cctx.stroke();
            cctx.restore();
        }

        // 7. Architectural Rooftop Footprints
        for (const b of city.blocks) {
            const distObj = city.districts.find(d => d.key === b.district);
            for (const bld of b.buildings) {
                cctx.save();
                cctx.translate(bld.x, bld.y);
                cctx.rotate(bld.ang);
                cctx.fillStyle = 'rgba(20, 14, 8, 0.25)';
                cctx.fillRect(-bld.w / 2 + 2.5, -bld.h / 2 + 2.5, bld.w, bld.h);

                cctx.fillStyle = bld.kind === 'keep' ? city.realmColor : (distObj ? distObj.color : '#b08b63');
                cctx.strokeStyle = style.ink;
                cctx.lineWidth = 1.25;
                cctx.fillRect(-bld.w / 2, -bld.h / 2, bld.w, bld.h);
                cctx.strokeRect(-bld.w / 2, -bld.h / 2, bld.w, bld.h);

                if (bld.w > 12) {
                    cctx.globalAlpha = 0.45;
                    cctx.beginPath();
                    cctx.moveTo(-bld.w / 2 + 3, 0);
                    cctx.lineTo(bld.w / 2 - 3, 0);
                    cctx.stroke();
                }
                cctx.restore();
            }
        }

        // 8. Rotated Harbor Seawall & Piers
        if (city.isCoastal) {
            const { cx, cy, cosC, sinC, txC, tyC, shoreDist, coastPhase } = city;
            cctx.save();
            cctx.strokeStyle = style.coastInk;
            cctx.lineWidth = 2.6;
            cctx.beginPath();
            for (let p = -1400; p <= 1400; p += 25) {
                const wave = Math.sin(p * 0.009 + coastPhase) * 24 + Math.cos(p * 0.022) * 10;
                const d = shoreDist + wave;
                const sx = cx + cosC * d + txC * p, sy = cy + sinC * d + tyC * p;
                if (p === -1400) cctx.moveTo(sx, sy); else cctx.lineTo(sx, sy);
            }
            cctx.stroke();

            for (const p of city.piers) {
                cctx.save();
                cctx.translate(p.x, p.y);
                cctx.rotate(p.ang);
                cctx.fillStyle = isSciFi ? style.biomes.mountain : '#b58d5c';
                cctx.strokeStyle = style.ink;
                cctx.lineWidth = 1.4;
                cctx.fillRect(0, -5, p.len, 10);
                cctx.strokeRect(0, -5, p.len, 10);
                cctx.restore();
            }
            cctx.restore();
        }

        // 9. Fortified Curtain Walls, Towers & Gates
        cctx.save();
        cctx.strokeStyle = style.ink;
        cctx.lineCap = 'round';
        cctx.lineWidth = 7.5;
        cctx.beginPath();
        for (const w of city.wallSegments) { cctx.moveTo(w.p1[0], w.p1[1]); cctx.lineTo(w.p2[0], w.p2[1]); }
        cctx.stroke();

        cctx.strokeStyle = isSciFi ? style.coastInk : '#d6c7aa';
        cctx.lineWidth = 3.5;
        cctx.stroke();

        for (const t of city.towers) {
            cctx.fillStyle = style.paperBase;
            cctx.strokeStyle = style.ink;
            cctx.lineWidth = 1.6;
            cctx.beginPath(); cctx.arc(t.x, t.y, 6, 0, Math.PI * 2); cctx.fill(); cctx.stroke();
        }

        for (const g of city.gates) {
            cctx.save();
            cctx.translate(g.x, g.y);
            cctx.rotate(g.ang);
            cctx.fillStyle = city.realmColor;
            cctx.strokeStyle = style.ink;
            cctx.lineWidth = 1.8;
            cctx.fillRect(-12, -7, 24, 14);
            cctx.strokeRect(-12, -7, 24, 14);
            cctx.restore();
        }
        cctx.restore();

        // 10. Direction-Aware Countryside Terrain Stamps (Trees, Mountains, Hills, Dunes)
        cctx.save();
        for (const st of city.countryStamps) {
            cctx.strokeStyle = style.ink;
            if (st.biome === 'mountain' || st.biome === 'snow') {
                const s = st.size * 1.4;
                cctx.fillStyle = style.biomes[st.biome];
                cctx.lineWidth = 1.4;
                cctx.beginPath();
                cctx.moveTo(st.x - s, st.y + s * 0.4);
                cctx.lineTo(st.x, st.y - s);
                cctx.lineTo(st.x + s, st.y + s * 0.4);
                cctx.closePath();
                cctx.fill(); cctx.stroke();
            } else if (st.biome === 'hills') {
                cctx.lineWidth = 1.2;
                cctx.beginPath();
                cctx.moveTo(st.x - 12, st.y + 3);
                cctx.quadraticCurveTo(st.x, st.y - 8, st.x + 12, st.y + 3);
                cctx.stroke();
            } else if (st.biome === 'desert') {
                cctx.globalAlpha = 0.5;
                cctx.lineWidth = 1.1;
                cctx.beginPath();
                cctx.moveTo(st.x - 12, st.y);
                cctx.quadraticCurveTo(st.x, st.y - 5, st.x + 12, st.y + 1);
                cctx.stroke();
                cctx.globalAlpha = 1;
            } else if (st.biome === 'forest' || st.biome === 'jungle' || st.biome === 'taiga') {
                cctx.fillStyle = style.biomes[st.biome];
                cctx.lineWidth = 1.1;
                cctx.beginPath(); cctx.arc(st.x, st.y, st.size, 0, Math.PI * 2); cctx.fill(); cctx.stroke();
            }
        }
        cctx.restore();

        // 11. Destination Signposts on Real Outbound World Roads
        cctx.save();
        for (const hw of city.highways) {
            if (!hw.dest) continue;
            const lx = Math.max(130, Math.min(CITY_W - 130, hw.pts[1].x + Math.cos(hw.outAngle) * 195));
            const ly = Math.max(70, Math.min(CITY_H - 70, hw.pts[1].y + Math.sin(hw.outAngle) * 195));
            const txt = `→ To ${hw.dest}`;
            cctx.font = isSciFi ? 'bold 12px monospace' : 'italic 14px "IM Fell English", serif';
            cctx.textAlign = 'center';
            cctx.lineWidth = 4;
            cctx.strokeStyle = style.labelHalo;
            cctx.strokeText(txt, lx, ly);
            cctx.fillStyle = style.ink;
            cctx.fillText(txt, lx, ly);
        }
        cctx.restore();

        // 12. District Labels & POI Markers
        if (document.getElementById('chkCityLabels')?.checked !== false) {
            for (const d of city.districts) {
                if (d.key === 'rural') continue;
                cctx.save();
                cctx.font = isSciFi ? 'bold 13px monospace' : 'bold 15px "Cinzel", serif';
                cctx.textAlign = 'center';
                cctx.lineWidth = 4;
                cctx.strokeStyle = style.labelHalo;
                cctx.strokeText(d.name.toUpperCase(), d.x, d.y);
                cctx.fillStyle = style.ink;
                cctx.fillText(d.name.toUpperCase(), d.x, d.y);
                cctx.restore();
            }
        }

        for (const p of city.pois) {
            cctx.save();
            cctx.fillStyle = style.paperBase;
            cctx.strokeStyle = style.ink;
            cctx.lineWidth = 1.8;
            cctx.beginPath(); cctx.arc(p.x, p.y, 13, 0, Math.PI * 2); cctx.fill(); cctx.stroke();
            cctx.font = '14px sans-serif';
            cctx.textAlign = 'center';
            cctx.textBaseline = 'middle';
            cctx.fillText(p.icon, p.x, p.y + 1);
            cctx.restore();
        }

        // 13. Ornate City Frame, North Compass & Title Cartouche
        cctx.save();
        cctx.strokeStyle = style.ink;
        cctx.lineWidth = 3;
        cctx.strokeRect(20, 20, CITY_W - 40, CITY_H - 40);
        cctx.lineWidth = 1;
        cctx.strokeRect(28, 28, CITY_W - 56, CITY_H - 56);

        crc.rectangle(46, 44, 380, 74, {
            fill: style.paperBase, fillStyle: 'solid',
            stroke: style.ink, strokeWidth: 2, roughness: 1.2
        });
        cctx.font = isSciFi ? 'bold 17px monospace' : 'bold 19px "Cinzel", serif';
        cctx.textAlign = 'center';
        cctx.fillStyle = style.ink;
        cctx.fillText(city.name.toUpperCase(), 236, 75);
        cctx.font = isSciFi ? '12px monospace' : 'italic 14px "IM Fell English", serif';
        cctx.fillText(`${city.subtitle} · Pop. ${city.population}`, 236, 100);

        // Mini Compass Needle (top-right)
        const ncx = CITY_W - 76, ncy = 78;
        cctx.beginPath(); cctx.arc(ncx, ncy, 22, 0, Math.PI * 2);
        cctx.fillStyle = style.paperBase; cctx.fill(); cctx.stroke();
        cctx.beginPath(); cctx.moveTo(ncx, ncy - 18); cctx.lineTo(ncx + 6, ncy + 4); cctx.lineTo(ncx, ncy); cctx.closePath();
        cctx.fillStyle = style.ink; cctx.fill();
        cctx.beginPath(); cctx.moveTo(ncx, ncy - 18); cctx.lineTo(ncx - 6, ncy + 4); cctx.lineTo(ncx, ncy); cctx.closePath();
        cctx.stroke();
        cctx.font = 'bold 12px "Cinzel", serif';
        cctx.fillStyle = style.ink;
        cctx.fillText('N', ncx, ncy - 27);
        cctx.restore();
    }

    // =========================================================================
    // INTERACTIVE MODAL STUDIO (PAN, ZOOM, DIRECTORY & EXPORT)
    // =========================================================================
    function ensureOverlayDOM() {
        if (overlayEl) return;
        overlayEl = document.createElement('div');
        overlayEl.id = 'cityStudioOverlay';
        overlayEl.innerHTML = `
            <div class="city-modal">
                <div class="city-header">
                    <div>
                        <h2 id="cityTitleHeading">City Map Studio</h2>
                        <span id="citySubHeading" style="font-size:0.86rem;color:var(--text-muted);font-style:italic"></span>
                    </div>
                    <div class="header-actions">
                        <label class="toggle-item" style="padding:4px 9px"><input type="checkbox" id="chkCityLabels" checked> District Labels</label>
                        <button class="btn" id="btnCityReroll">🎲 Reroll Layout</button>
                        <button class="btn" id="btnCityExport">🖼 Export City PNG</button>
                        <button class="btn btn-primary" id="btnCityClose">✕ Return to Atlas</button>
                    </div>
                </div>
                <div class="city-workspace">
                    <div class="city-canvas-wrap">
                        <canvas id="cityViewCanvas"></canvas>
                        <div class="hud-pill" style="bottom:12px;left:12px">Scroll to Zoom · Drag to Pan · Orientation matches World Map</div>
                    </div>
                    <aside class="city-sidebar" id="citySidebar"></aside>
                </div>
            </div>`;
        document.body.appendChild(overlayEl);

        viewEl = document.getElementById('cityViewCanvas');
        vctx = viewEl.getContext('2d');

        document.getElementById('btnCityClose').addEventListener('click', closeCityStudio);
        document.getElementById('chkCityLabels').addEventListener('change', () => { renderCityArtwork(); drawCityViewport(); });
        document.getElementById('btnCityReroll').addEventListener('click', () => {
            if (!city || !lastOpts) return;
            const nextOpts = { ...lastOpts, seed: `${lastOpts.seed.split('#')[0]}#${Math.floor(Math.random() * 999)}` };
            lastOpts = nextOpts;
            generateCityData(nextOpts);
            renderCityArtwork();
            fitCityView();
            renderCitySidebar();
        });
        document.getElementById('btnCityExport').addEventListener('click', () => {
            const link = document.createElement('a');
            link.download = `${city.name.toLowerCase().replace(/\s+/g, '-')}-city-map.png`;
            link.href = cityCanvas.toDataURL('image/png');
            link.click();
        });

        let dragging = false, lastX = 0, lastY = 0;
        viewEl.addEventListener('mousedown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
        window.addEventListener('mousemove', e => {
            if (!dragging || !Atlas.isCityOpen) return;
            cam.x -= (e.clientX - lastX) / cam.zoom;
            cam.y -= (e.clientY - lastY) / cam.zoom;
            lastX = e.clientX; lastY = e.clientY;
            drawCityViewport();
        });
        window.addEventListener('mouseup', () => { dragging = false; });
        viewEl.addEventListener('wheel', e => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
            const rect = viewEl.getBoundingClientRect();
            const bx = (e.clientX - rect.left - rect.width / 2) / cam.zoom + cam.x;
            const by = (e.clientY - rect.top - rect.height / 2) / cam.zoom + cam.y;
            cam.zoom = Math.max(0.35, Math.min(6.0, cam.zoom * factor));
            const ax = (e.clientX - rect.left - rect.width / 2) / cam.zoom + cam.x;
            const ay = (e.clientY - rect.top - rect.height / 2) / cam.zoom + cam.y;
            cam.x += bx - ax; cam.y += by - ay;
            drawCityViewport();
        }, { passive: false });
        window.addEventListener('resize', () => { if (Atlas.isCityOpen) resizeCityCanvas(); });
    }

    function resizeCityCanvas() {
        if (!viewEl) return;
        const rect = viewEl.parentElement.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        viewEl.width = rect.width * dpr;
        viewEl.height = rect.height * dpr;
        drawCityViewport();
    }

    function fitCityView() {
        if (!viewEl) return;
        const rect = viewEl.parentElement.getBoundingClientRect();
        cam.x = CITY_W / 2;
        cam.y = CITY_H / 2;
        cam.zoom = Math.min(rect.width / CITY_W, rect.height / CITY_H) * 0.94;
        drawCityViewport();
    }

    function drawCityViewport() {
        if (!city || !vctx) return;
        const dpr = window.devicePixelRatio || 1;
        const vw = viewEl.width, vh = viewEl.height;
        vctx.setTransform(1, 0, 0, 1, 0, 0);
        vctx.clearRect(0, 0, vw, vh);

        vctx.save();
        vctx.translate(vw / 2, vh / 2);
        vctx.scale(cam.zoom * dpr, cam.zoom * dpr);
        vctx.translate(-cam.x, -cam.y);

        vctx.shadowColor = 'rgba(0,0,0,0.6)';
        vctx.shadowBlur = 28;
        vctx.drawImage(cityCanvas, 0, 0, CITY_W, CITY_H);
        vctx.shadowBlur = 0;

        if (selectedPoi) {
            vctx.beginPath();
            vctx.arc(selectedPoi.x, selectedPoi.y, 22, 0, Math.PI * 2);
            vctx.strokeStyle = '#ecc478';
            vctx.lineWidth = 3;
            vctx.stroke();
        } else if (selectedDistrict) {
            vctx.beginPath();
            vctx.arc(selectedDistrict.x, selectedDistrict.y, 46, 0, Math.PI * 2);
            vctx.strokeStyle = '#ecc478';
            vctx.lineWidth = 3;
            vctx.setLineDash([8, 5]);
            vctx.stroke();
        }
        vctx.restore();
    }

    function renderCitySidebar() {
        const sb = document.getElementById('citySidebar');
        if (!sb || !city) return;
        sb.innerHTML = `
            <div class="panel-section">
                <div class="panel-title">Key Locations</div>
                ${city.pois.map(p => `
                    <div class="list-item" data-cpoi="${p.id}">
                        <div><b>${p.icon} ${p.name}</b><div style="font-size:0.78rem;color:var(--text-muted)">${p.desc}</div></div>
                    </div>`).join('')}
            </div>
            <div class="panel-section">
                <div class="panel-title">Wards &amp; Districts</div>
                ${city.districts.filter(d => d.key !== 'rural').map(d => `
                    <div class="list-item" data-cdist="${d.key}">
                        <div><span class="swatch" style="background:${d.color}"></span><b>${d.name}</b></div>
                        <span style="font-size:0.76rem;color:var(--text-muted)">${d.count} blocks</span>
                    </div>`).join('')}
            </div>`;

        sb.querySelectorAll('[data-cpoi]').forEach(el => {
            el.addEventListener('click', () => {
                selectedDistrict = null;
                selectedPoi = city.pois.find(p => p.id === el.dataset.cpoi);
                if (selectedPoi) { cam.x = selectedPoi.x; cam.y = selectedPoi.y; cam.zoom = Math.max(cam.zoom, 1.45); }
                drawCityViewport();
            });
        });
        sb.querySelectorAll('[data-cdist]').forEach(el => {
            el.addEventListener('click', () => {
                selectedPoi = null;
                selectedDistrict = city.districts.find(d => d.key === el.dataset.cdist);
                if (selectedDistrict) { cam.x = selectedDistrict.x; cam.y = selectedDistrict.y; cam.zoom = Math.max(cam.zoom, 1.25); }
                drawCityViewport();
            });
        });
    }

    function closeCityStudio() {
        Atlas.isCityOpen = false;
        if (overlayEl) overlayEl.style.display = 'none';
    }

    Atlas.openCityStudio = function (landmarkOrNull) {
        ensureOverlayDOM();
        selectedDistrict = null;
        selectedPoi = null;

        const world = Atlas.world;
        const lm = landmarkOrNull || (world?.landmarks.find(l => l.type === 'capital') || world?.landmarks[0]);
        const styleMode = Atlas.STYLES[Atlas.el.style?.value || 'vellum']?.mode;
        const isSciFi = (world?.mode === 'scifi') || (styleMode === 'scifi');

        let opts = { seed: `standalone-${Date.now()}`, name: 'Oakhaven', isSciFi, isCoastal: true, hasRiver: true };
        if (lm && world) {
            opts = extractGeoContext(world, lm);
        }
        lastOpts = opts;

        generateCityData(opts);
        document.getElementById('cityTitleHeading').textContent = `${isSciFi ? '🚀' : '🏰'} ${city.name}`;
        document.getElementById('citySubHeading').textContent = `${city.subtitle} · Pop. ${city.population}`;

        overlayEl.style.display = 'flex';
        Atlas.isCityOpen = true;
        renderCityArtwork();
        resizeCityCanvas();
        fitCityView();
        renderCitySidebar();
    };
})(window.Atlas);
