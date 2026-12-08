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
    let cam = { x: CITY_W / 2, y: CITY_H / 2, zoom: 0.75 };
    let selectedDistrict = null;
    let selectedPoi = null;

    Atlas.isCityOpen = false;

    // =========================================================================
    // PROCEDURAL CITY GENERATOR (VORONOI WARDS, WALLS, STREETS, HARBOR, RIVER)
    // =========================================================================
    function generateCityData(opts) {
        const seed = opts.seed || 'Aethelgard-City';
        const rng = Atlas.createPRNG(seed);
        const isSciFi = !!opts.isSciFi;
        const isCoastal = !!opts.isCoastal;
        const hasRiver = opts.hasRiver !== undefined ? opts.hasRiver : rng() > 0.35;
        const scaleTier = opts.type === 'capital' ? 1.15 : opts.type === 'port' ? 1.0 : 0.82;

        const cx = CITY_W * 0.5;
        const cy = isCoastal ? CITY_H * 0.44 : CITY_H * 0.5;
        const wallRadius = 350 * scaleTier;

        // 1. Scatter Radial + Countryside Voronoi Sites
        const pts = [[cx, cy]]; // Cell 0 = Central Plaza / Command Core
        const totalSites = Math.round(145 * scaleTier);

        for (let i = 1; i < totalSites; i++) {
            const inner = i < totalSites * 0.74;
            const ang = rng() * Math.PI * 2;
            const r = inner
                ? Math.pow(rng(), 0.62) * wallRadius * 0.96
                : wallRadius * 1.08 + rng() * 340;
            const px = Math.max(40, Math.min(CITY_W - 40, cx + Math.cos(ang) * r * 1.15));
            const py = Math.max(40, Math.min(CITY_H - 40, cy + Math.sin(ang) * r * 0.92));
            pts.push([px, py]);
        }

        let delaunay = d3.Delaunay.from(pts);
        let voronoi = delaunay.voronoi([0, 0, CITY_W, CITY_H]);

        // 1 Pass Lloyd Relaxation (keep center pinned)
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

        // 2. River Curve & Harbor Coastline
        const harborY = isCoastal ? CITY_H * 0.74 : CITY_H + 500;
        const coastWave = x => harborY + Math.sin(x * 0.008 + rng() * 3) * 26 + Math.cos(x * 0.02) * 12;
        const riverY = x => {
            if (!hasRiver) return -999;
            return cy + 120 + Math.sin((x - cx) * 0.0045) * 95 - (x - cx) * 0.14;
        };

        // 3. Classify Wards / Districts
        const districtDefs = isSciFi ? [
            { key: 'citadel',  name: 'Command Spire',      color: '#4c7399' },
            { key: 'plaza',    name: 'Central Nexus',      color: '#5f7d8c' },
            { key: 'noble',    name: 'Executive Terrace',  color: '#6b5e99' },
            { key: 'merchant', name: 'Reactor & Trade Bay',color: '#8f6e3e' },
            { key: 'temple',   name: 'Bio-Dome Gardens',   color: '#3f8266' },
            { key: 'docks',    name: 'Shuttle Waterfront', color: '#3b7380' },
            { key: 'slums',    name: 'Hab-Blocks Sector',  color: '#5e5652' }
        ] : [
            { key: 'citadel',  name: 'High Citadel',       color: '#8c4438' },
            { key: 'plaza',    name: 'Grand Market',       color: '#a88c58' },
            { key: 'noble',    name: 'Noble Quarter',      color: '#765780' },
            { key: 'merchant', name: 'Guild & Artisans',   color: '#9e6b3b' },
            { key: 'temple',   name: 'Temple Precinct',    color: '#597a54' },
            { key: 'docks',    name: 'Dockside Ward',      color: '#4c7580' },
            { key: 'slums',    name: 'Lowtown',            color: '#756658' }
        ];

        const blocks = [];
        for (let i = 0; i < pts.length; i++) {
            const [bx, by] = pts[i];
            const poly = voronoi.cellPolygon(i);
            if (!poly) continue;

            const d = Math.hypot((bx - cx) / 1.15, (by - cy) / 0.92);
            const isSea = isCoastal && by > coastWave(bx);
            const isRiver = hasRiver && !isSea && Math.abs(by - riverY(bx)) < 26;
            const inWall = !isSea && !isRiver && d <= wallRadius;

            let district = 'rural';
            if (isSea) district = 'sea';
            else if (isRiver) district = 'river';
            else if (inWall) {
                if (i === 0) district = 'plaza';
                else if (d < wallRadius * 0.30 && bx <= cx + 30) district = 'citadel';
                else if (isCoastal && by > harborY - 125) district = 'docks';
                else if (d < wallRadius * 0.56) district = bx < cx ? 'noble' : 'temple';
                else if (by < cy) district = 'merchant';
                else district = 'slums';
            }

            blocks.push({
                id: i, x: bx, y: by, poly,
                neighbors: Array.from(delaunay.neighbors(i)),
                inWall, isSea, isRiver, district,
                buildings: []
            });
        }

        // 4. Generate Street-Facing Architectural Building Footprints Inside Each Block
        for (const b of blocks) {
            if (b.isSea || b.isRiver || b.district === 'plaza') continue;

            const insetScale = b.inWall ? 0.78 : 0.85;
            const insetPoly = b.poly.map(p => [
                b.x + (p[0] - b.x) * insetScale,
                b.y + (p[1] - b.y) * insetScale
            ]);

            if (!b.inWall) {
                // Sparse rural farmsteads outside city walls
                if (rng() > 0.62) {
                    const w = 18 + rng() * 14, h = 11 + rng() * 8;
                    b.buildings.push({ x: b.x, y: b.y, w, h, ang: rng() * Math.PI, kind: 'farm' });
                }
                continue;
            }

            if (b.district === 'citadel') {
                b.buildings.push({ x: b.x, y: b.y, w: 38, h: 28, ang: rng() * 0.4, kind: 'keep' });
                continue;
            }

            // Place neat rowhouses/modules along each block perimeter edge facing the street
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
                    if (rng() < 0.14) continue; // occasional alley gap
                    const t = (j + 0.5) / count;
                    const depth = (b.district === 'noble' ? 16 : 11) + rng() * 6;
                    const width = (edgeLen / count) * (0.72 + rng() * 0.18);
                    const rx = p1[0] + dx * t + nx * (depth * 0.52);
                    const ry = p1[1] + dy * t + ny * (depth * 0.52);
                    b.buildings.push({ x: rx, y: ry, w: width, h: depth, ang, kind: b.district });
                }
            }
        }

        // 5. Extract Fortified City Wall Perimeter + Gates + Towers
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
        const gates = [];
        const towerKeys = new Set();

        for (const e of edgeMap.values()) {
            if (e.count === 1) {
                const mx = (e.p1[0] + e.p2[0]) * 0.5, my = (e.p1[1] + e.p2[1]) * 0.5;
                // Don't wall off the open harbor bay front if coastal—use seawall/piers instead
                const isHarborFront = isCoastal && my > harborY - 55;
                if (!isHarborFront) {
                    wallSegments.push(e);
                    const ang = Math.atan2(my - cy, mx - cx);
                    // Place 4 cardinal/diagonal fortified gatehouses
                    const nearGate = gates.some(g => Math.hypot(g.x - mx, g.y - my) < 220);
                    if (!nearGate && (Math.abs(Math.cos(ang * 2)) > 0.88)) {
                        gates.push({ x: mx, y: my, ang: Math.atan2(e.p2[1] - e.p1[1], e.p2[0] - e.p1[0]) });
                    }
                    const k1 = qKey(e.p1);
                    if (!towerKeys.has(k1) && rng() > 0.35) {
                        towerKeys.add(k1);
                        towers.push({ x: e.p1[0], y: e.p1[1] });
                    }
                }
            }
        }

        // 6. Highway Roads from Gates Outward + Harbor Piers
        const highways = gates.map(g => {
            const ang = Math.atan2(g.y - cy, g.x - cx);
            return [
                { x: cx, y: cy },
                { x: g.x, y: g.y },
                { x: g.x + Math.cos(ang) * 520 + (rng() - 0.5) * 90, y: g.y + Math.sin(ang) * 520 + (rng() - 0.5) * 90 }
            ];
        });

        const piers = [];
        if (isCoastal) {
            for (let i = 0; i < 4; i++) {
                const px = cx - 220 + i * 145 + (rng() - 0.5) * 30;
                const py = coastWave(px) - 8;
                piers.push({ x: px, y: py, len: 55 + rng() * 30 });
            }
        }

        // 7. Notable POIs Inside City (Linked to World Landmark Data!)
        const pickBlock = (distKey, fallbackIdx = 0) =>
            blocks.find(b => b.district === distKey && b.inWall) || blocks[fallbackIdx];

        const bKeep = pickBlock('citadel', 0);
        const bTavern = pickBlock('merchant', 2);
        const bTemple = pickBlock('temple', 3);
        const bGuild = pickBlock('noble', 4);
        const bDocks = isCoastal ? pickBlock('docks', 1) : null;

        const pois = [
            { id: 'cpoi-1', name: isSciFi ? 'Central Command Core' : 'The High Keep', x: bKeep.x, y: bKeep.y, icon: isSciFi ? '🛸' : '🏰', desc: 'Seat of local defense, archives, and garrison.' },
            { id: 'cpoi-2', name: opts.tavern || (isSciFi ? 'Dockside Cantina' : 'The Gilded Astrolabe'), x: bTavern.x, y: bTavern.y, icon: '🍺', desc: 'Famed local gathering hall for rumors, contracts, and guides.' },
            { id: 'cpoi-3', name: isSciFi ? 'Main Bio-Dome Conservatory' : 'Sanctum of the Silver Bell', x: bTemple.x, y: bTemple.y, icon: isSciFi ? '🌿' : '🕯️', desc: 'Principal sanctuary and healing hospice.' },
            { id: 'cpoi-4', name: isSciFi ? 'Syndicate Exchange Hub' : 'Chartered Guildhall', x: bGuild.x, y: bGuild.y, icon: isSciFi ? '🛰️' : '⚖️', desc: 'Where trade tariffs, charters, and caravans are brokered.' }
        ];
        if (bDocks) {
            pois.push({ id: 'cpoi-5', name: isSciFi ? 'Orbital Shuttle Quay' : 'Harbormaster Wharf', x: bDocks.x, y: bDocks.y, icon: isSciFi ? '🚀' : '⚓', desc: 'Customs house and deepwater berths.' });
        }

        // Compute district label centroids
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
            cx, cy, wallRadius, harborY, coastWave, riverY,
            blocks, wallSegments, towers, gates, highways, piers, pois, districts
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
        const rng = Atlas.createPRNG(city.seed + '-cityart');

        cctx.setTransform(CITY_RS, 0, 0, CITY_RS, 0, 0);

        // 1. Parchment / Deck Background
        cctx.fillStyle = style.paperBase;
        cctx.fillRect(0, 0, CITY_W, CITY_H);

        // Countryside Grass / Biome Fields
        cctx.fillStyle = style.biomes.plains;
        cctx.globalAlpha = 0.55;
        cctx.fillRect(0, 0, CITY_W, CITY_H);
        cctx.globalAlpha = 1;

        // 2. Harbor Water (if coastal)
        if (city.isCoastal) {
            cctx.save();
            cctx.beginPath();
            cctx.moveTo(0, CITY_H);
            cctx.lineTo(0, city.coastWave(0));
            for (let x = 20; x <= CITY_W; x += 20) cctx.lineTo(x, city.coastWave(x));
            cctx.lineTo(CITY_W, CITY_H);
            cctx.closePath();
            cctx.fillStyle = style.shallowSea;
            cctx.fill();

            // Harbor Ripples
            cctx.strokeStyle = style.rippleInk;
            cctx.lineWidth = 2;
            for (let off = 10; off <= 34; off += 12) {
                cctx.beginPath();
                for (let x = 0; x <= CITY_W; x += 24) {
                    const y = city.coastWave(x) + off;
                    if (x === 0) cctx.moveTo(x, y); else cctx.lineTo(x, y);
                }
                cctx.stroke();
            }
            cctx.restore();
        }

        // 3. Winding City River
        if (city.hasRiver) {
            cctx.save();
            cctx.lineCap = 'round';
            cctx.beginPath();
            for (let x = 0; x <= CITY_W; x += 20) {
                const y = city.riverY(x);
                if (city.isCoastal && y > city.coastWave(x) + 10) continue;
                if (x === 0) cctx.moveTo(x, y); else cctx.lineTo(x, y);
            }
            cctx.strokeStyle = style.ink;
            cctx.lineWidth = 36;
            cctx.stroke();
            cctx.strokeStyle = style.riverColor;
            cctx.lineWidth = 31;
            cctx.stroke();
            cctx.restore();
        }

        // 4. Radial Highways & Inner City Streets
        cctx.save();
        cctx.strokeStyle = style.biomes.beach;
        cctx.lineCap = 'round';
        for (const hw of city.highways) {
            cctx.lineWidth = 14;
            cctx.beginPath();
            hw.forEach((p, i) => i === 0 ? cctx.moveTo(p.x, p.y) : cctx.lineTo(p.x, p.y));
            cctx.stroke();
        }

        // Inner street network lines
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

        // 5. Bridges where Highways cross the River
        if (city.hasRiver) {
            cctx.save();
            for (const hw of city.highways) {
                const gx = hw[1].x, gy = hw[1].y;
                const ry = city.riverY(gx);
                if (Math.abs(gy - ry) < 120) {
                    cctx.fillStyle = style.paperBase;
                    cctx.strokeStyle = style.ink;
                    cctx.lineWidth = 2;
                    cctx.fillRect(gx - 12, ry - 20, 24, 40);
                    cctx.strokeRect(gx - 12, ry - 20, 24, 40);
                }
            }
            cctx.restore();
        }

        // 6. Central Plaza / Courtyard Square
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
            // Fountain / Obelisk in center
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

                // Drop shadow
                cctx.fillStyle = 'rgba(20, 14, 8, 0.25)';
                cctx.fillRect(-bld.w / 2 + 2.5, -bld.h / 2 + 2.5, bld.w, bld.h);

                if (bld.kind === 'keep') {
                    cctx.fillStyle = city.realmColor;
                } else if (isSciFi) {
                    cctx.fillStyle = distObj ? distObj.color : style.biomes.hills;
                } else {
                    cctx.fillStyle = distObj ? distObj.color : '#b08b63';
                }
                cctx.strokeStyle = style.ink;
                cctx.lineWidth = 1.25;
                cctx.fillRect(-bld.w / 2, -bld.h / 2, bld.w, bld.h);
                cctx.strokeRect(-bld.w / 2, -bld.h / 2, bld.w, bld.h);

                // Pitched roof ridge line (Fantasy) or tech seam (Sci-Fi)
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

        // 8. Coastal Piers & Seawall
        if (city.isCoastal) {
            cctx.save();
            cctx.strokeStyle = style.coastInk;
            cctx.lineWidth = 2.4;
            cctx.beginPath();
            for (let x = 0; x <= CITY_W; x += 20) {
                const y = city.coastWave(x);
                if (x === 0) cctx.moveTo(x, y); else cctx.lineTo(x, y);
            }
            cctx.stroke();

            for (const p of city.piers) {
                cctx.fillStyle = isSciFi ? style.biomes.mountain : '#b58d5c';
                cctx.strokeStyle = style.ink;
                cctx.lineWidth = 1.4;
                cctx.fillRect(p.x - 5, p.y, 10, p.len);
                cctx.strokeRect(p.x - 5, p.y, 10, p.len);
            }
            cctx.restore();
        }

        // 9. Fortified Curtain Walls, Bastion Towers & Gates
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

        // 10. Countryside Trees Outside Walls
        cctx.save();
        for (let i = 0; i < 65; i++) {
            const tx = 60 + rng() * (CITY_W - 120);
            const ty = 60 + rng() * (CITY_H - 120);
            if (city.isCoastal && ty > city.coastWave(tx) - 18) continue;
            if (city.hasRiver && Math.abs(ty - city.riverY(tx)) < 32) continue;
            if (Math.hypot((tx - city.cx) / 1.15, (ty - city.cy) / 0.92) < city.wallRadius + 30) continue;

            cctx.fillStyle = style.biomes.forest;
            cctx.strokeStyle = style.ink;
            cctx.lineWidth = 1.1;
            cctx.beginPath(); cctx.arc(tx, ty, 7 + rng() * 5, 0, Math.PI * 2); cctx.fill(); cctx.stroke();
        }
        cctx.restore();

        // 11. District Labels & POI Markers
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

        // 12. Ornate City Map Frame & Title Cartouche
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
                        <div class="hud-pill" style="bottom:12px;left:12px">Scroll to Zoom · Drag to Pan · Click any District or POI on right</div>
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
            if (!city) return;
            generateCityData({
                seed: `${city.seed}-${Math.floor(Math.random() * 999)}`,
                name: city.name, subtitle: city.subtitle, population: city.population,
                realmColor: city.realmColor, isCoastal: city.isCoastal, isSciFi: city.isSciFi,
                tavern: city.pois.find(p => p.id === 'cpoi-2')?.name
            });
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
            const cell = world.cells[lm.cellId];
            const realm = lm.realmId !== -1 ? world.realms[lm.realmId] : null;
            opts = {
                seed: `${world.seed}-${lm.id}`,
                name: lm.name,
                type: lm.type,
                subtitle: realm ? `${lm.type.toUpperCase()} of ${realm.shortName}` : lm.type.toUpperCase(),
                population: lm.population || '12,000',
                realmColor: realm ? realm.color : '#8c4438',
                isCoastal: !!(cell && cell.isCoastal),
                hasRiver: !!(cell && cell.flux > 6),
                tavern: lm.tavern,
                isSciFi
            };
        }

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
