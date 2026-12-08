(function (Atlas) {
    'use strict';

    const RS = Atlas.RENDER_SCALE || 1.5;

    const masterCanvas = document.createElement('canvas');
    masterCanvas.width = Math.round(Atlas.MAP_W * RS);
    masterCanvas.height = Math.round(Atlas.MAP_H * RS);
    const mctx = masterCanvas.getContext('2d');
    const rc = rough.canvas(masterCanvas);
    Atlas.masterCanvas = masterCanvas;

    // Persistent scratch & layer-cache canvases (prevents GC spikes & speeds up toggles)
    function makeBuffer() {
        const c = document.createElement('canvas');
        c.width = masterCanvas.width;
        c.height = masterCanvas.height;
        return [c, c.getContext('2d')];
    }

    const [rippleCanvas, rctx] = makeBuffer();
    const [oceanCache, octx] = makeBuffer();
    const [landCache, lctx] = makeBuffer();
    let cachedWorldRef = null;
    let cachedOceanKey = '';
    let cachedLandKey = '';

    // =========================================================================
    // STIPPLED SHADING
    // =========================================================================
    function drawCoastalStippling(ctx, world, style, isSciFi, rng) {
        ctx.save();
        ctx.fillStyle = isSciFi ? style.coastInk : style.ink;
        for (const c of world.cells) {
            if (c.isLand) continue;
            const nearShore = c.biome === 'shallowSea' || c.isLake || c.neighbors.some(n => world.cells[n].isLand);
            if (!nearShore) continue;

            const count = c.biome === 'shallowSea' || c.isLake ? 16 : 8;
            for (let i = 0; i < count; i++) {
                const ang = rng() * Math.PI * 2;
                const dist = 4 + rng() * 24;
                const sz = rng() > 0.65 ? 1.4 : 1.0;
                ctx.globalAlpha = 0.14 + rng() * 0.22;
                ctx.fillRect(c.x + Math.cos(ang) * dist, c.y + Math.sin(ang) * dist, sz, sz);
            }
        }
        ctx.restore();
    }

    function drawTerrainStippling(ctx, world, style, isSciFi, rng) {
        ctx.save();
        ctx.fillStyle = style.ink;
        for (const c of world.cells) {
            if (!c.isLand) continue;
            if (c.biome === 'desert' || c.biome === 'beach') {
                const count = c.biome === 'desert' ? 14 : 9;
                for (let i = 0; i < count; i++) {
                    ctx.globalAlpha = 0.20 + rng() * 0.22;
                    ctx.fillRect(c.x + (rng() - 0.5) * 34, c.y + (rng() - 0.5) * 26, 1.2, 1.2);
                }
            } else if (c.biome === 'mountain' || c.biome === 'snow' || c.biome === 'hills') {
                const count = c.biome === 'hills' ? 10 : 18;
                for (let i = 0; i < count; i++) {
                    const sz = rng() > 0.6 ? 1.4 : 1.0;
                    ctx.globalAlpha = isSciFi ? (0.16 + rng() * 0.20) : (0.24 + rng() * 0.28);
                    ctx.fillRect(c.x + 2 + rng() * 24, c.y - 4 + rng() * 18, sz, sz);
                }
            }
        }
        ctx.restore();
    }

    // =========================================================================
    // SEA SERPENTS, KRAKENS, WHALES & TALL SAILING SHIPS
    // =========================================================================
    function drawWaveLines(ctx, x, y, width, style) {
        ctx.save();
        ctx.strokeStyle = style.ink;
        ctx.lineWidth = 1.1;
        ctx.globalAlpha = 0.55;
        for (let i = -1; i <= 1; i++) {
            const wy = y + i * 4;
            const w = width * (1 - Math.abs(i) * 0.25);
            ctx.beginPath();
            ctx.moveTo(x - w, wy);
            ctx.quadraticCurveTo(x, wy + 2, x + w, wy);
            ctx.stroke();
        }
        ctx.restore();
    }

    function drawSeaMonster(ctx, monster, style, isSciFi) {
        const { x, y, kind, caption } = monster;
        ctx.save();
        ctx.translate(x, y);

        if (isSciFi) {
            ctx.strokeStyle = style.coastInk;
            ctx.globalAlpha = 0.72;
            ctx.lineWidth = 1.3;
            [18, 30, 42].forEach((r, idx) => {
                ctx.beginPath();
                ctx.setLineDash(idx === 1 ? [6, 4] : []);
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.stroke();
            });
            ctx.setLineDash([]);
            ctx.fillStyle = style.coastInk;
            ctx.beginPath();
            ctx.moveTo(-24, 4); ctx.quadraticCurveTo(-8, -14, 10, 0);
            ctx.quadraticCurveTo(22, 10, 30, -4);
            ctx.quadraticCurveTo(14, 16, -4, 4);
            ctx.closePath();
            ctx.fill();
            drawHaloText(ctx, caption, 0, 54, 'bold 11px monospace', style.coastInk, style.labelHalo);
            ctx.restore();
            return;
        }

        ctx.strokeStyle = style.ink;
        ctx.fillStyle = style.paperBase;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        if (kind === 'serpent') {
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-40, 8); ctx.quadraticCurveTo(-54, -2, -58, -10);
            ctx.lineTo(-47, -5); ctx.lineTo(-50, -16);
            ctx.quadraticCurveTo(-42, -4, -33, 8);
            ctx.closePath();
            ctx.fill(); ctx.stroke();

            [-22, -1, 19].forEach((cx, idx) => {
                const h = idx === 1 ? 18 : 14;
                ctx.beginPath();
                ctx.moveTo(cx - 11, 8); ctx.quadraticCurveTo(cx, -h, cx + 11, 8); ctx.closePath();
                ctx.fill(); ctx.stroke();

                ctx.beginPath();
                ctx.moveTo(cx - 3, -h * 0.45); ctx.lineTo(cx - 1, -h * 0.85); ctx.lineTo(cx + 2, -h * 0.45);
                ctx.stroke();

                ctx.lineWidth = 0.9;
                ctx.beginPath();
                ctx.moveTo(cx - 3, 2); ctx.lineTo(cx - 1, 7);
                ctx.moveTo(cx + 2, 1); ctx.lineTo(cx + 4, 7);
                ctx.stroke();
                ctx.lineWidth = 1.6;
            });

            ctx.beginPath();
            ctx.moveTo(32, 8); ctx.quadraticCurveTo(35, -18, 45, -20);
            ctx.lineTo(57, -17); ctx.lineTo(49, -12); ctx.lineTo(56, -9);
            ctx.quadraticCurveTo(43, -6, 40, 8);
            ctx.closePath();
            ctx.fill(); ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(43, -19); ctx.lineTo(38, -28);
            ctx.moveTo(45, -19); ctx.lineTo(43, -27);
            ctx.moveTo(54, -13); ctx.lineTo(63, -13);
            ctx.lineTo(66, -15); ctx.moveTo(63, -13); ctx.lineTo(66, -11);
            ctx.stroke();

            ctx.fillStyle = style.ink;
            ctx.beginPath(); ctx.arc(47, -16, 1.4, 0, Math.PI * 2); ctx.fill();
            drawWaveLines(ctx, 2, 10, 48, style);

        } else if (kind === 'kraken') {
            ctx.lineWidth = 1.5;
            [-34, -22, -10, 10, 22, 34].forEach((ax, idx) => {
                const dir = ax < 0 ? -1 : 1;
                const peak = -12 - (idx % 2) * 8;
                ctx.beginPath();
                ctx.moveTo(dir * 6, 8); ctx.quadraticCurveTo(ax, peak, ax + dir * 7, 2);
                ctx.quadraticCurveTo(ax + dir * 2, 8, dir * 10, 10);
                ctx.fill(); ctx.stroke();
            });
            ctx.beginPath();
            ctx.moveTo(-11, 9); ctx.quadraticCurveTo(-14, -22, 0, -26);
            ctx.quadraticCurveTo(14, -22, 11, 9); ctx.closePath();
            ctx.fill(); ctx.stroke();

            ctx.fillStyle = style.ink;
            ctx.beginPath(); ctx.arc(-4, -2, 1.8, 0, Math.PI * 2); ctx.arc(4, -2, 1.8, 0, Math.PI * 2); ctx.fill();
            drawWaveLines(ctx, 0, 11, 42, style);

        } else {
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-36, 7); ctx.quadraticCurveTo(-12, -16, 26, -6);
            ctx.quadraticCurveTo(38, -2, 38, 7); ctx.closePath();
            ctx.fill(); ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(-34, 6); ctx.lineTo(-48, -6); ctx.lineTo(-42, 3); ctx.lineTo(-50, 9); ctx.closePath();
            ctx.fill(); ctx.stroke();

            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(16, -9); ctx.quadraticCurveTo(14, -24, 6, -27);
            ctx.moveTo(18, -9); ctx.quadraticCurveTo(22, -24, 30, -26);
            ctx.stroke();
            drawWaveLines(ctx, 0, 9, 44, style);
        }

        drawHaloText(ctx, caption, 0, 24, 'italic 13px "IM Fell English", serif', style.ink, style.labelHalo);
        ctx.restore();
    }

    function drawTallShip(ctx, ship, world, style, isSciFi) {
        ctx.save();
        ctx.translate(ship.x, ship.y);
        ctx.scale(ship.dir, 1);

        if (isSciFi) {
            ctx.strokeStyle = style.ink;
            ctx.fillStyle = style.paperBase;
            ctx.lineWidth = 1.5;
            ctx.globalAlpha = 0.55;
            ctx.beginPath();
            ctx.moveTo(-18, -4); ctx.lineTo(-44, -4);
            ctx.moveTo(-18, 4); ctx.lineTo(-44, 4);
            ctx.stroke();

            ctx.globalAlpha = 1;
            ctx.beginPath();
            ctx.moveTo(22, 0); ctx.lineTo(4, -8); ctx.lineTo(-18, -6);
            ctx.lineTo(-14, 0); ctx.lineTo(-18, 6); ctx.lineTo(4, 8);
            ctx.closePath();
            ctx.fill(); ctx.stroke();

            ctx.fillStyle = world.realms[ship.realmId]?.color || style.coastInk;
            ctx.fillRect(-4, -3, 10, 6);
            ctx.restore();
            return;
        }

        ctx.strokeStyle = style.ink;
        ctx.fillStyle = style.paperBase;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(-22, 9); ctx.lineTo(-42, 9);
        ctx.moveTo(-25, 13); ctx.lineTo(-38, 13);
        ctx.stroke();
        ctx.restore();

        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-20, 0); ctx.lineTo(-13, 2); ctx.lineTo(14, 2);
        ctx.lineTo(22, -3); ctx.lineTo(17, 9); ctx.lineTo(-17, 9);
        ctx.closePath();
        ctx.fill(); ctx.stroke();

        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(20, -2); ctx.lineTo(32, -8); ctx.lineTo(10, -24);
        ctx.stroke();

        const masts = [{ x: -11, h: 20, w: 7 }, { x: 0, h: 28, w: 10 }, { x: 11, h: 23, w: 8 }];
        masts.forEach((m, idx) => {
            ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(m.x, 2); ctx.lineTo(m.x, -m.h); ctx.stroke();

            ctx.fillStyle = style.paperBase;
            ctx.beginPath();
            ctx.moveTo(m.x - m.w, -m.h * 0.55);
            ctx.quadraticCurveTo(m.x + m.w * 0.5, -m.h * 0.35, m.x - m.w, -4);
            ctx.lineTo(m.x + m.w, -4);
            ctx.quadraticCurveTo(m.x + m.w * 1.4, -m.h * 0.35, m.x + m.w, -m.h * 0.55);
            ctx.closePath();
            ctx.fill(); ctx.stroke();

            if (idx > 0) {
                const tw = m.w * 0.72;
                ctx.beginPath();
                ctx.moveTo(m.x - tw, -m.h * 0.9);
                ctx.quadraticCurveTo(m.x + tw * 0.4, -m.h * 0.75, m.x - tw, -m.h * 0.58);
                ctx.lineTo(m.x + tw, -m.h * 0.58);
                ctx.quadraticCurveTo(m.x + tw * 1.3, -m.h * 0.75, m.x + tw, -m.h * 0.9);
                ctx.closePath();
                ctx.fill(); ctx.stroke();
            }
        });

        ctx.fillStyle = world.realms[ship.realmId]?.color || '#9e382e';
        ctx.beginPath();
        ctx.moveTo(0, -28); ctx.lineTo(-10, -25); ctx.lineTo(0, -22); ctx.closePath();
        ctx.fill(); ctx.stroke();

        drawWaveLines(ctx, 2, 11, 26, style);
        ctx.restore();
    }

    // =========================================================================
    // FANTASY & SCI-FI RELIEF STAMPS
    // =========================================================================
    function drawInkMountain(ctx, x, y, snow, style, rng) {
        const w = 22 + rng() * 16, h = (snow ? 28 : 20) + rng() * 14;
        const peakX = x + (rng() - 0.5) * 7, peakY = y - h;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x - w, y + 5); ctx.lineTo(peakX, peakY); ctx.lineTo(x + w, y + 5); ctx.closePath();
        ctx.fillStyle = snow ? style.biomes.snow : style.biomes.mountain;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(peakX, peakY); ctx.lineTo(x + w, y + 5); ctx.lineTo(x + (rng() - 0.3) * 5, y + 6); ctx.closePath();
        ctx.fillStyle = 'rgba(30, 20, 12, 0.24)';
        ctx.fill();

        ctx.strokeStyle = style.ink;
        ctx.lineWidth = 1.0;
        for (let i = 1; i <= 4; i++) {
            const t = i / 5;
            const sx = peakX + (x + w - peakX) * t, sy = peakY + (y + 5 - peakY) * t;
            ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 6, sy + 4); ctx.stroke();
        }

        ctx.lineWidth = 1.7;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(x - w, y + 5); ctx.lineTo(peakX, peakY); ctx.lineTo(x + w, y + 5);
        ctx.moveTo(peakX, peakY); ctx.quadraticCurveTo(peakX + 3, y - h * 0.4, x + 2, y + 5);
        ctx.stroke();
        ctx.restore();
    }

    function drawInkHill(ctx, x, y, style, rng) {
        const w = 15 + rng() * 9, h = 8 + rng() * 6;
        ctx.save();
        ctx.strokeStyle = style.ink;
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(x - w, y + 3); ctx.quadraticCurveTo(x, y - h, x + w, y + 3); ctx.stroke();
        ctx.lineWidth = 0.9;
        for (let k = 0; k < 3; k++) {
            const tx = x + 4 + k * 3.5;
            ctx.beginPath(); ctx.moveTo(tx, y - 1); ctx.lineTo(tx - 2, y + 3); ctx.stroke();
        }
        ctx.restore();
    }

    function drawInkForest(ctx, x, y, biome, style, rng) {
        const count = 3 + Math.floor(rng() * 3);
        ctx.save();
        ctx.strokeStyle = style.ink;
        ctx.lineWidth = 1.25;
        for (let i = 0; i < count; i++) {
            const tx = x + (rng() - 0.5) * 26, ty = y + (rng() - 0.5) * 16;
            if (biome === 'taiga') {
                ctx.fillStyle = style.biomes.taiga;
                ctx.beginPath(); ctx.moveTo(tx, ty - 13); ctx.lineTo(tx + 6, ty); ctx.lineTo(tx - 6, ty); ctx.closePath();
                ctx.fill(); ctx.stroke();
            } else {
                const r = 6.5 + rng() * 3.5;
                ctx.fillStyle = biome === 'jungle' ? style.biomes.jungle : style.biomes.forest;
                ctx.beginPath(); ctx.arc(tx, ty - r * 0.6, r, 0, Math.PI * 2);
                ctx.fill(); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(tx, ty + 1); ctx.lineTo(tx, ty + 5); ctx.stroke();
            }
        }
        ctx.restore();
    }

    function drawInkMarsh(ctx, x, y, style, rng) {
        ctx.save();
        ctx.strokeStyle = style.ink;
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 1.0;
        for (let i = 0; i < 2; i++) {
            const mx = x + (rng() - 0.5) * 18, my = y + (rng() - 0.5) * 10;
            ctx.beginPath();
            ctx.moveTo(mx - 6, my + 2); ctx.lineTo(mx + 6, my + 2);
            ctx.moveTo(mx - 3, my + 2); ctx.lineTo(mx - 5, my - 5);
            ctx.moveTo(mx, my + 2); ctx.lineTo(mx, my - 7);
            ctx.moveTo(mx + 3, my + 2); ctx.lineTo(mx + 5, my - 4);
            ctx.stroke();
        }
        ctx.restore();
    }

    function drawInkDune(ctx, x, y, style, rng) {
        ctx.save();
        ctx.strokeStyle = style.ink;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.quadraticCurveTo(x - 2, y - 6, x + 14, y + 1); ctx.stroke();
        ctx.restore();
    }

    function drawHexSectorGrid(ctx, style) {
        const { MAP_W, MAP_H } = Atlas;
        const r = 135, dx = r * 1.5, dy = r * Math.sqrt(3);
        ctx.save();
        ctx.strokeStyle = style.ink;
        ctx.fillStyle = style.ink;
        ctx.font = '600 11px monospace';

        let col = 0;
        for (let x = 50; x < MAP_W - 40; x += dx, col++) {
            let row = 0;
            for (let y = 50 + (col % 2 ? dy / 2 : 0); y < MAP_H - 40; y += dy, row++) {
                ctx.globalAlpha = 0.14; ctx.lineWidth = 1.1;
                ctx.beginPath();
                for (let k = 0; k < 6; k++) {
                    const ang = (k * Math.PI) / 3;
                    const hx = x + r * Math.cos(ang), hy = y + r * Math.sin(ang);
                    if (k === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
                }
                ctx.closePath(); ctx.stroke();
                if ((col + row) % 2 === 0) {
                    ctx.globalAlpha = 0.34;
                    ctx.fillText(`SEC-${String.fromCharCode(65 + (col % 26))}${row + 1}`, x - 24, y - r * 0.68);
                }
            }
        }
        ctx.restore();
    }

    function drawSciFiRidge(ctx, x, y, snow, style, rng) {
        const w = 22 + rng() * 14, h = (snow ? 28 : 20) + rng() * 12;
        ctx.save();
        ctx.fillStyle = snow ? style.biomes.snow : style.biomes.mountain;
        ctx.globalAlpha = 0.72;
        ctx.beginPath(); ctx.moveTo(x - w, y + 4); ctx.lineTo(x, y - h); ctx.lineTo(x + w, y + 4); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 0.9; ctx.strokeStyle = style.ink; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.globalAlpha = 0.55; ctx.lineWidth = 1.0;
        ctx.beginPath(); ctx.moveTo(x - w * 0.55, y + 2); ctx.lineTo(x, y - h * 0.52); ctx.lineTo(x + w * 0.55, y + 2); ctx.stroke();
        ctx.restore();
    }

    function drawSciFiCrater(ctx, x, y, style, rng) {
        const rx = 12 + rng() * 12, ry = rx * 0.52;
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = style.ink; ctx.globalAlpha = 0.72; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0.15, Math.PI - 0.15); ctx.stroke();
        ctx.globalAlpha = 0.28; ctx.lineWidth = 1.0;
        ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, Math.PI + 0.15, Math.PI * 2 - 0.15); ctx.stroke();
        if (rx > 18) {
            ctx.globalAlpha = 0.6; ctx.fillStyle = style.ink;
            ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
    }

    function drawSciFiBioDome(ctx, x, y, biome, style, rng) {
        ctx.save();
        if (rng() > 0.58) {
            const r = 10 + rng() * 5;
            ctx.fillStyle = biome === 'jungle' ? style.biomes.jungle : style.biomes.forest;
            ctx.globalAlpha = 0.55;
            ctx.beginPath(); ctx.arc(x, y, r, Math.PI, 0); ctx.closePath(); ctx.fill();
            ctx.globalAlpha = 0.9; ctx.strokeStyle = style.coastInk; ctx.lineWidth = 1.3; ctx.stroke();
            ctx.globalAlpha = 0.45; ctx.lineWidth = 0.9;
            ctx.beginPath(); ctx.ellipse(x, y, r * 0.45, r, 0, Math.PI, 0);
            ctx.moveTo(x - r * 0.85, y - r * 0.5); ctx.lineTo(x + r * 0.85, y - r * 0.5); ctx.stroke();
        } else {
            ctx.strokeStyle = style.coastInk; ctx.fillStyle = style.coastInk;
            for (let i = 0; i < 3; i++) {
                const px = x + (rng() - 0.5) * 18, py = y + (rng() - 0.5) * 12;
                ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.stroke();
                ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(px, py, 1.3, 0, Math.PI * 2); ctx.fill();
            }
        }
        ctx.restore();
    }

    function drawSciFiBasin(ctx, x, y, style, rng) {
        ctx.save();
        ctx.strokeStyle = style.ink; ctx.globalAlpha = 0.32; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(x, y, 16, 7, (rng() - 0.5) * 0.4, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
    }

    // =========================================================================
    // FAULT LINES, SEA ROUTES, ROADS, LANDMARKS & COLLISION-FREE TYPOGRAPHY
    // =========================================================================
    function drawTectonicFaults(ctx, world, style, isSciFi) {
        ctx.save();
        for (let i = 0; i < world.plateSegments.length; i++) {
            const seg = world.plateSegments[i];
            ctx.beginPath(); ctx.moveTo(seg.p1[0], seg.p1[1]); ctx.lineTo(seg.p2[0], seg.p2[1]);

            if (seg.kind === 'convergent') {
                ctx.strokeStyle = isSciFi ? '#ff5964' : '#9e2b25';
                ctx.lineWidth = 2.2; ctx.globalAlpha = 0.72; ctx.setLineDash([]); ctx.stroke();
                if (i % 2 === 0) {
                    const mx = (seg.p1[0] + seg.p2[0]) * 0.5, my = (seg.p1[1] + seg.p2[1]) * 0.5;
                    const tx = -seg.ny, ty = seg.nx;
                    ctx.fillStyle = ctx.strokeStyle;
                    ctx.beginPath();
                    ctx.moveTo(mx + tx * 4, my + ty * 4);
                    ctx.lineTo(mx - tx * 4, my - ty * 4);
                    ctx.lineTo(mx + seg.nx * 7, my + seg.ny * 7);
                    ctx.closePath(); ctx.fill();
                }
            } else if (seg.kind === 'divergent') {
                ctx.strokeStyle = isSciFi ? '#38e8ff' : '#2a6f8f';
                ctx.lineWidth = 1.8; ctx.globalAlpha = 0.68; ctx.setLineDash([5, 4]); ctx.stroke();
            } else {
                ctx.strokeStyle = style.ink; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.35; ctx.setLineDash([2, 4]); ctx.stroke();
            }
        }
        ctx.restore();
    }

    function drawSeaVesselGlyph(ctx, x, y, angle, style, isSciFi) {
        ctx.save();
        ctx.translate(x, y);
        if (isSciFi) {
            ctx.rotate(angle);
            ctx.fillStyle = style.coastInk;
            ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-5, -5); ctx.lineTo(-2, 0); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
        } else {
            ctx.strokeStyle = style.ink; ctx.fillStyle = style.paperBase; ctx.lineWidth = 1.3;
            ctx.beginPath(); ctx.moveTo(-10, 2); ctx.lineTo(10, 2); ctx.lineTo(6, 7); ctx.lineTo(-7, 7); ctx.closePath();
            ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(10, 2); ctx.lineTo(15, -1); ctx.moveTo(-2, 2); ctx.lineTo(-2, -11); ctx.moveTo(4, 2); ctx.lineTo(4, -9); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-6, -9); ctx.quadraticCurveTo(0, -6, -6, -1); ctx.lineTo(1, -1); ctx.quadraticCurveTo(4, -6, 1, -9); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(2, -7); ctx.quadraticCurveTo(6, -5, 2, -1); ctx.lineTo(7, -1); ctx.quadraticCurveTo(9, -5, 7, -7); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
    }

    function drawSeaTradeRoutes(ctx, world, style, isSciFi) {
        ctx.save();
        for (const route of world.seaRoutes) {
            if (route.length < 3) continue;
            ctx.strokeStyle = isSciFi ? style.coastInk : style.ink;
            ctx.globalAlpha = isSciFi ? 0.55 : 0.45;
            ctx.lineWidth = 1.6;
            ctx.setLineDash([8, 7]);
            ctx.beginPath();
            route.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
            ctx.stroke();

            if (route.length >= 6) {
                const mid = Math.floor(route.length / 2);
                const p0 = route[mid - 1], p1 = route[mid];
                ctx.globalAlpha = 0.90;
                ctx.setLineDash([]);
                drawSeaVesselGlyph(ctx, p1.x, p1.y, Math.atan2(p1.y - p0.y, p1.x - p0.x), style, isSciFi);
            }
        }
        ctx.restore();
    }

    function drawSmoothRoad(ctx, pts) {
        if (pts.length < 2) return;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) {
            const mx = (pts[i].x + pts[i + 1].x) * 0.5;
            const my = (pts[i].y + pts[i + 1].y) * 0.5;
            ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
    }

    function drawLandmarkStamp(ctx, lm, style, world, isSciFi) {
        ctx.save();
        ctx.translate(lm.x, lm.y);

        if (isSciFi) {
            const factionColor = world.realms[lm.realmId]?.color || style.coastInk;
            ctx.strokeStyle = style.ink; ctx.lineWidth = 1.6;
            if (lm.type === 'capital') {
                ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.setLineDash([5, 3]); ctx.stroke(); ctx.setLineDash([]);
                ctx.fillStyle = factionColor;
                ctx.beginPath();
                for (let k = 0; k < 6; k++) {
                    const a = (k * Math.PI) / 3;
                    if (k === 0) ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); else ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
                }
                ctx.closePath(); ctx.fill(); ctx.stroke();
                ctx.fillStyle = style.coastInk; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
            } else if (lm.type === 'port') {
                ctx.fillStyle = style.paperBase; ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-6, 0); ctx.moveTo(6, 0); ctx.lineTo(13, 0);
                ctx.moveTo(0, -13); ctx.lineTo(0, -6); ctx.moveTo(0, 6); ctx.lineTo(0, 13); ctx.stroke();
            } else if (lm.type === 'ruin') {
                ctx.strokeStyle = style.coastInk;
                ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(8, 6); ctx.lineTo(-8, 6); ctx.closePath(); ctx.stroke();
                ctx.fillStyle = style.coastInk; ctx.beginPath(); ctx.arc(0, 1, 2, 0, Math.PI * 2); ctx.fill();
            } else {
                ctx.fillStyle = style.paperBase;
                ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(7, 0); ctx.lineTo(0, 7); ctx.lineTo(-7, 0); ctx.closePath();
                ctx.fill(); ctx.stroke();
            }
            ctx.restore();
            return;
        }

        ctx.strokeStyle = style.ink; ctx.lineWidth = 1.8;
        if (lm.type === 'capital') {
            ctx.fillStyle = world.realms[lm.realmId]?.color || '#b84a39';
            ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#f5e8cc'; ctx.beginPath(); ctx.rect(-5, -6, 10, 10); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(-4, -12); ctx.lineTo(0, -8); ctx.lineTo(4, -12); ctx.lineTo(6, -6); ctx.stroke();
        } else if (lm.type === 'port') {
            ctx.fillStyle = '#f5e8cc'; ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 4); ctx.moveTo(-3, -1); ctx.lineTo(3, -1); ctx.stroke();
        } else if (lm.type === 'ruin') {
            ctx.beginPath(); ctx.moveTo(-5, 4); ctx.lineTo(-5, -4); ctx.lineTo(-1, -4);
            ctx.moveTo(5, 4); ctx.lineTo(5, -2); ctx.moveTo(-8, 4); ctx.lineTo(8, 4); ctx.stroke();
        } else {
            ctx.fillStyle = '#f5e8cc'; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
    }

    function drawHaloText(ctx, text, x, y, font, fill, halo, align = 'center') {
        ctx.save();
        ctx.font = font;
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = halo;
        ctx.lineWidth = 5;
        ctx.strokeText(text, x, y);
        ctx.fillStyle = fill;
        ctx.fillText(text, x, y);
        ctx.restore();
    }

    function drawAtlasTypography(ctx, style, world, isSciFi) {
        const placed = [
            { x1: 50, y1: 45, x2: 520, y2: 165 },
            { x1: 60, y1: Atlas.MAP_H - 230, x2: 240, y2: Atlas.MAP_H - 50 },
            { x1: Atlas.MAP_W - 320, y1: Atlas.MAP_H - 110, x2: Atlas.MAP_W - 40, y2: Atlas.MAP_H - 40 }
        ];
        const overlaps = b => placed.some(p => !(b.x2 < p.x1 || b.x1 > p.x2 || b.y2 < p.y1 || b.y1 > p.y2));

        function tryPlaceLabel(text, candidates, font, fontHeight, fill, skipIfCollides = false) {
            ctx.save();
            ctx.font = font;
            const w = ctx.measureText(text).width + 8;
            ctx.restore();

            let chosen = null;
            for (const c of candidates) {
                let x1 = c.x - w / 2, x2 = c.x + w / 2;
                if (c.align === 'left') { x1 = c.x; x2 = c.x + w; }
                else if (c.align === 'right') { x1 = c.x - w; x2 = c.x; }
                const box = { x1, y1: c.y - fontHeight / 2, x2, y2: c.y + fontHeight / 2 };
                if (!overlaps(box)) { chosen = { ...c, box }; break; }
            }
            if (!chosen) {
                if (skipIfCollides) return;
                const fb = candidates[0];
                chosen = {
                    ...fb,
                    box: { x1: fb.x - w / 2, y1: fb.y - fontHeight / 2, x2: fb.x + w / 2, y2: fb.y + fontHeight / 2 }
                };
            }
            placed.push(chosen.box);
            drawHaloText(ctx, text, chosen.x, chosen.y, font, fill, style.labelHalo, chosen.align || 'center');
        }

        // Priority 1: Realm / Faction Names
        for (const r of world.realms) {
            if (r.cells.length < 10) continue;
            let sx = 0, sy = 0;
            r.cells.forEach(id => { sx += world.cells[id].x; sy += world.cells[id].y; });
            const cx = sx / r.cells.length, cy = sy / r.cells.length - 28;
            const spaced = r.shortName.toUpperCase().split('').join(' ');
            const font = isSciFi ? 'bold 19px monospace' : 'bold 21px "Cinzel", serif';
            tryPlaceLabel(spaced, [{ x: cx, y: cy }, { x: cx, y: cy + 36 }, { x: cx, y: cy - 30 }], font, 24, style.ink, false);
        }

        // Priority 2: Landmarks (Capitals -> Ports/Towns -> Ruins)
        const lmOrder = { capital: 0, port: 1, town: 2, ruin: 3 };
        const sortedLms = [...world.landmarks].sort((a, b) => (lmOrder[a.type] ?? 4) - (lmOrder[b.type] ?? 4));
        for (const lm of sortedLms) {
            const isCap = lm.type === 'capital';
            const font = isSciFi
                ? (isCap ? 'bold 15px monospace' : '13px monospace')
                : (isCap ? 'bold 17px "Cinzel", serif' : '15px "IM Fell English", serif');
            const txt = isSciFi ? lm.name.toUpperCase() : lm.name;
            const dy = isCap ? 24 : 17;
            tryPlaceLabel(txt, [
                { x: lm.x, y: lm.y + dy, align: 'center' },
                { x: lm.x, y: lm.y - dy, align: 'center' },
                { x: lm.x + 16, y: lm.y, align: 'left' },
                { x: lm.x - 16, y: lm.y, align: 'right' }
            ], font, isCap ? 19 : 16, style.ink, lm.type === 'ruin');
        }

        // Priority 3: Oceans & Lakes
        for (const oc of world.oceans) {
            const font = isSciFi ? '600 22px monospace' : 'italic 28px "IM Fell English", serif';
            tryPlaceLabel(isSciFi ? oc.name.toUpperCase() : oc.name, [{ x: oc.x, y: oc.y }], font, 28, style.ink, false);
        }
        for (const lk of world.lakes || []) {
            if (lk.cells.length < 3) continue;
            const font = isSciFi ? 'italic 12px monospace' : 'italic 14px "IM Fell English", serif';
            tryPlaceLabel(lk.name, [{ x: lk.x, y: lk.y }, { x: lk.x, y: lk.y + 14 }], font, 15, style.ink, true);
        }
    }

    function drawScaleBar(ctx, style, isSciFi) {
        const { MAP_W, MAP_H } = Atlas;
        const sx = MAP_W - 290, sy = MAP_H - 72, barW = 200;
        ctx.save();
        ctx.fillStyle = style.paperBase;
        ctx.globalAlpha = 0.88;
        if (isSciFi) {
            ctx.beginPath();
            ctx.moveTo(sx - 6, sy - 22); ctx.lineTo(sx + barW + 14, sy - 22);
            ctx.lineTo(sx + barW + 14, sy + 12); ctx.lineTo(sx + barW + 4, sy + 18);
            ctx.lineTo(sx - 14, sy + 18); ctx.lineTo(sx - 14, sy - 14); ctx.closePath();
            ctx.fill();
            ctx.globalAlpha = 0.7; ctx.strokeStyle = style.ink; ctx.lineWidth = 1.2; ctx.stroke();
        } else {
            ctx.fillRect(sx - 14, sy - 22, barW + 28, 38);
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = style.ink;
        ctx.lineWidth = 1.4;

        for (let i = 0; i < 4; i++) {
            ctx.fillStyle = i % 2 === 0 ? style.ink : style.paperBase;
            ctx.fillRect(sx + i * (barW / 4), sy, barW / 4, 7);
            ctx.strokeRect(sx + i * (barW / 4), sy, barW / 4, 7);
        }
        const label = isSciFi ? '0          500         1000 KM' : '0          100         200 LEAGUES';
        drawHaloText(ctx, label, sx + barW / 2, sy - 10, isSciFi ? '11px monospace' : 'bold 11px "Cinzel", serif', style.ink, 'transparent');
        ctx.restore();
    }

    function drawSciFiFrameAndHUD(ctx, style, world) {
        const { MAP_W, MAP_H } = Atlas;
        const m = 30;
        ctx.save();
        ctx.strokeStyle = style.ink; ctx.globalAlpha = 0.7; ctx.lineWidth = 1.6;
        ctx.strokeRect(m, m, MAP_W - m * 2, MAP_H - m * 2);

        ctx.globalAlpha = 1; ctx.lineWidth = 4;
        const b = 44;
        [
            [m, m + b, m, m, m + b, m],
            [MAP_W - m - b, m, MAP_W - m, m, MAP_W - m, m + b],
            [m, MAP_H - m - b, m, MAP_H - m, m + b, MAP_H - m],
            [MAP_W - m - b, MAP_H - m, MAP_W - m, MAP_H - m, MAP_W - m, MAP_H - m - b]
        ].forEach(([x1, y1, x2, y2, x3, y3]) => {
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
        });

        ctx.lineWidth = 1.2; ctx.font = '11px monospace'; ctx.fillStyle = style.ink;
        for (let x = m + 80; x < MAP_W - m - 60; x += 120) {
            ctx.beginPath(); ctx.moveTo(x, m); ctx.lineTo(x, m + 10); ctx.moveTo(x, MAP_H - m); ctx.lineTo(x, MAP_H - m - 10); ctx.stroke();
            ctx.fillText(`${Math.round(((x - m) / (MAP_W - m * 2)) * 360)}°`, x - 12, m + 22);
        }

        const cx = 140, cy = MAP_H - 140;
        ctx.strokeStyle = style.ink; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(cx, cy, 56, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.45;
        ctx.beginPath(); ctx.arc(cx, cy, 38, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - 64, cy); ctx.lineTo(cx + 64, cy); ctx.moveTo(cx, cy - 64); ctx.lineTo(cx, cy + 64); ctx.stroke();

        ctx.globalAlpha = 0.16; ctx.fillStyle = style.coastInk;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 56, -Math.PI * 0.65, -Math.PI * 0.35); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
        drawHaloText(ctx, '000° N', cx, cy - 70, 'bold 13px monospace', style.ink, style.labelHalo);

        const bx = 66, by = 60, bw = 430, bh = 84, cut = 14;
        ctx.fillStyle = style.paperBase; ctx.globalAlpha = 0.92;
        ctx.beginPath();
        ctx.moveTo(bx + cut, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + bh - cut);
        ctx.lineTo(bx + bw - cut, by + bh); ctx.lineTo(bx, by + bh); ctx.lineTo(bx, by + cut); ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1; ctx.lineWidth = 2; ctx.strokeStyle = style.ink; ctx.stroke();

        drawHaloText(ctx, `PLANETARY SURVEY // ${world.worldName.toUpperCase()}`, bx + bw / 2, by + 30, 'bold 17px monospace', style.ink, 'transparent');
        drawHaloText(ctx, `SEED: ${world.seed}  |  ORBITAL TELEMETRY`, bx + bw / 2, by + 57, '13px monospace', style.coastInk, 'transparent');
        ctx.restore();
        drawScaleBar(ctx, style, true);
    }

    function drawMapFrameAndCompass(ctx, style, world, isSciFi) {
        if (isSciFi) { drawSciFiFrameAndHUD(ctx, style, world); return; }
        const { MAP_W, MAP_H } = Atlas;
        const m = 30;
        ctx.save();
        ctx.strokeStyle = style.ink; ctx.lineWidth = 3;
        ctx.strokeRect(m, m, MAP_W - m * 2, MAP_H - m * 2);
        ctx.lineWidth = 1.2;
        ctx.strokeRect(m + 10, m + 10, MAP_W - (m + 10) * 2, MAP_H - (m + 10) * 2);

        for (let x = m + 10; x < MAP_W - m - 10; x += 60) {
            ctx.fillStyle = ((x / 60) % 2 === 0) ? style.ink : style.paperBase;
            ctx.fillRect(x, m, Math.min(60, MAP_W - m - 10 - x), 10);
            ctx.fillRect(x, MAP_H - m - 10, Math.min(60, MAP_W - m - 10 - x), 10);
        }

        [[m, m], [MAP_W - m - 10, m], [m, MAP_H - m - 10], [MAP_W - m - 10, MAP_H - m - 10]].forEach(([fx, fy]) => {
            ctx.fillStyle = style.ink;
            ctx.fillRect(fx, fy, 10, 10);
        });

        const cx = 140, cy = MAP_H - 140;
        rc.circle(cx, cy, 110, { stroke: style.ink, strokeWidth: 1.8, roughness: 1.4 });
        rc.circle(cx, cy, 86, { stroke: style.ink, strokeWidth: 1.0, roughness: 1.2 });
        for (let i = 0; i < 8; i++) {
            const ang = (i * Math.PI) / 4, len = i % 2 === 0 ? 52 : 34;
            const px = cx + Math.cos(ang) * len, py = cy + Math.sin(ang) * len;
            const lx = cx + Math.cos(ang - 0.25) * 12, ly = cy + Math.sin(ang - 0.25) * 12;
            const rx = cx + Math.cos(ang + 0.25) * 12, ry = cy + Math.sin(ang + 0.25) * 12;
            ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(lx, ly); ctx.lineTo(px, py); ctx.closePath();
            ctx.fillStyle = style.ink; ctx.fill();
            ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(rx, ry); ctx.lineTo(px, py); ctx.closePath();
            ctx.fillStyle = style.paperBase; ctx.fill(); ctx.strokeStyle = style.ink; ctx.stroke();
        }
        drawHaloText(ctx, 'N', cx, cy - 66, 'bold 18px "Cinzel", serif', style.ink, style.labelHalo);

        const bx = 66, by = 60, bw = 390, bh = 86;
        rc.rectangle(bx, by, bw, bh, {
            fill: style.paperBase, fillStyle: 'solid',
            stroke: style.ink, strokeWidth: 2.2, roughness: 1.3
        });
        ctx.strokeStyle = style.ink; ctx.lineWidth = 1;
        ctx.strokeRect(bx + 6, by + 6, bw - 12, bh - 12);
        drawHaloText(ctx, `THE ATLAS OF ${world.worldName.toUpperCase()}`, bx + bw / 2, by + 35, 'bold 20px "Cinzel", serif', style.ink, 'transparent');
        drawHaloText(ctx, `Chronicle Seed: ${world.seed}`, bx + bw / 2, by + 61, 'italic 15px "IM Fell English", serif', style.ink, 'transparent');
        ctx.restore();
        drawScaleBar(ctx, style, false);
    }

    // =========================================================================
    // LAYER CACHES (OCEAN BASE & LAND BASE)
    // =========================================================================
    function buildOceanCache(world, style, isSciFi, showRipples, showStipple) {
        const { MAP_W, MAP_H } = Atlas;
        const rng = Atlas.createPRNG(world.seed + '-ocean');

        octx.setTransform(1, 0, 0, 1, 0, 0);
        octx.clearRect(0, 0, oceanCache.width, oceanCache.height);
        octx.setTransform(RS, 0, 0, RS, 0, 0);

        octx.fillStyle = style.paperBase;
        octx.fillRect(0, 0, MAP_W, MAP_H);

        for (let i = 0; i < 45; i++) {
            const cx = rng() * MAP_W, cy = rng() * MAP_H, rad = 160 + rng() * 380;
            const grad = octx.createRadialGradient(cx, cy, 10, cx, cy, rad);
            grad.addColorStop(0, style.paperGrain);
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            octx.fillStyle = grad;
            octx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
        }

        for (const c of world.cells) {
            if (c.isLand || !c.poly) continue;
            octx.beginPath();
            c.poly.forEach((p, idx) => idx === 0 ? octx.moveTo(p[0], p[1]) : octx.lineTo(p[0], p[1]));
            octx.closePath();
            const waterColor = c.isLake ? (style.riverColor || style.shallowSea) : style[c.biome];
            octx.fillStyle = waterColor;
            octx.fill();
            octx.strokeStyle = waterColor;
            octx.lineWidth = 1.4;
            octx.stroke();
        }

        if (showStipple) drawCoastalStippling(octx, world, style, isSciFi, rng);

        if (showRipples) {
            rctx.setTransform(1, 0, 0, 1, 0, 0);
            rctx.clearRect(0, 0, rippleCanvas.width, rippleCanvas.height);
            rctx.setTransform(RS, 0, 0, RS, 0, 0);
            rctx.lineJoin = 'round';
            rctx.lineCap = 'round';

            const drawCoastPaths = targetCtx => {
                targetCtx.beginPath();
                for (const poly of world.coastPolylines) {
                    for (let i = 0; i < poly.length; i++) {
                        if (i === 0) targetCtx.moveTo(poly[i][0], poly[i][1]);
                        else targetCtx.lineTo(poly[i][0], poly[i][1]);
                    }
                }
            };

            const rings = [{ outer: 34, inner: 31 }, { outer: 20, inner: 17.5 }, { outer: 9, inner: 6.5 }];
            for (const ring of rings) {
                rctx.globalCompositeOperation = 'source-over';
                rctx.strokeStyle = style.rippleInk; rctx.lineWidth = ring.outer;
                drawCoastPaths(rctx); rctx.stroke();

                rctx.globalCompositeOperation = 'destination-out';
                rctx.strokeStyle = '#000'; rctx.lineWidth = ring.inner;
                drawCoastPaths(rctx); rctx.stroke();
            }
            octx.drawImage(rippleCanvas, 0, 0, MAP_W, MAP_H);
        }

        // Soft Coastal Drop-Shadow beneath continents
        octx.save();
        octx.strokeStyle = style.coastInk;
        octx.globalAlpha = isSciFi ? 0.22 : 0.14;
        octx.lineWidth = 7;
        octx.lineJoin = 'round';
        octx.lineCap = 'round';
        octx.beginPath();
        for (const poly of world.coastPolylines) {
            for (let i = 0; i < poly.length; i++) {
                if (i === 0) octx.moveTo(poly[i][0], poly[i][1]);
                else octx.lineTo(poly[i][0], poly[i][1]);
            }
        }
        octx.stroke();
        octx.restore();
    }

    function buildLandCache(world, style, isSciFi, showRealms, showStipple, showRelief) {
        const rng = Atlas.createPRNG(world.seed + '-land');
        const styleKey = Atlas.el.style.value;

        lctx.setTransform(1, 0, 0, 1, 0, 0);
        lctx.clearRect(0, 0, landCache.width, landCache.height);
        lctx.setTransform(RS, 0, 0, RS, 0, 0);

        for (const c of world.cells) {
            if (!c.isLand || !c.poly) continue;
            lctx.beginPath();
            c.poly.forEach((p, idx) => idx === 0 ? lctx.moveTo(p[0], p[1]) : lctx.lineTo(p[0], p[1]));
            lctx.closePath();
            lctx.fillStyle = style.biomes[c.biome] || style.biomes.plains;
            lctx.fill();
            lctx.strokeStyle = style.biomes[c.biome] || style.biomes.plains;
            lctx.lineWidth = 1.5;
            lctx.stroke();

            if (showRealms && c.realmId !== -1) {
                lctx.save();
                lctx.globalAlpha = styleKey === 'monochrome' ? 0.10 : 0.22;
                lctx.fillStyle = world.realms[c.realmId].color;
                lctx.fill();
                lctx.restore();
            }
        }

        if (showStipple) drawTerrainStippling(lctx, world, style, isSciFi, rng);

        if (showRelief) {
            const sortedLand = world.cells.filter(c => c.isLand).sort((a, b) => a.y - b.y);
            for (const c of sortedLand) {
                if (isSciFi) {
                    if (c.biome === 'mountain' || c.biome === 'snow') drawSciFiRidge(lctx, c.x, c.y, c.biome === 'snow', style, rng);
                    else if (c.biome === 'hills') drawSciFiCrater(lctx, c.x, c.y, style, rng);
                    else if (c.biome === 'forest' || c.biome === 'jungle' || c.biome === 'taiga') drawSciFiBioDome(lctx, c.x, c.y, c.biome, style, rng);
                    else if (c.biome === 'desert' && rng() > 0.68) drawSciFiBasin(lctx, c.x, c.y, style, rng);
                } else {
                    if (c.biome === 'mountain' || c.biome === 'snow') drawInkMountain(lctx, c.x, c.y, c.biome === 'snow', style, rng);
                    else if (c.biome === 'hills') drawInkHill(lctx, c.x, c.y, style, rng);
                    else if (c.biome === 'forest' || c.biome === 'jungle' || c.biome === 'taiga') drawInkForest(lctx, c.x, c.y, c.biome, style, rng);
                    else if (c.biome === 'desert' && rng() > 0.68) drawInkDune(lctx, c.x, c.y, style, rng);
                    else if (c.biome === 'plains' && c.moist > 0.65 && c.elev < world.seaLevel + 0.055) drawInkMarsh(lctx, c.x, c.y, style, rng);
                }
            }
        }
    }

    // =========================================================================
    // MASTER ARTWORK COMPOSITOR
    // =========================================================================
    Atlas.renderMasterArtwork = function () {
        const world = Atlas.world;
        if (!world) return;

        if (world !== cachedWorldRef) {
            cachedWorldRef = world;
            cachedOceanKey = '';
            cachedLandKey = '';
        }

        const { MAP_W, MAP_H, el } = Atlas;
        const styleKey = el.style.value;
        const style = Atlas.STYLES[styleKey];
        const isSciFi = style.mode === 'scifi';
        const showStipple = !el.chkStipple || el.chkStipple.checked;
        const showRipples = el.chkRipples.checked;
        const showRealms = el.chkRealms.checked;
        const showRelief = el.chkRelief.checked;

        const oceanKey = `${styleKey}|${showRipples}|${showStipple}`;
        if (oceanKey !== cachedOceanKey) {
            buildOceanCache(world, style, isSciFi, showRipples, showStipple);
            cachedOceanKey = oceanKey;
        }

        const landKey = `${styleKey}|${showRealms}|${showStipple}|${showRelief}`;
        if (landKey !== cachedLandKey) {
            buildLandCache(world, style, isSciFi, showRealms, showStipple, showRelief);
            cachedLandKey = landKey;
        }

        const rng = Atlas.createPRNG(world.seed + '-overlay');
        mctx.setTransform(RS, 0, 0, RS, 0, 0);

        // 1. Blit Cached Ocean Base
        mctx.drawImage(oceanCache, 0, 0, MAP_W, MAP_H);

        // 2. Rhumb Lines / Hex Grid & Sea Routes & Ships / Beasts
        if (el.chkRhumb.checked) {
            if (isSciFi) {
                drawHexSectorGrid(mctx, style);
            } else {
                mctx.save();
                mctx.strokeStyle = style.ink; mctx.globalAlpha = 0.11; mctx.lineWidth = 1;
                [[260, MAP_H - 220], [MAP_W - 260, 260]].forEach(([hx, hy]) => {
                    for (let a = 0; a < 16; a++) {
                        const ang = (a / 16) * Math.PI * 2;
                        mctx.beginPath(); mctx.moveTo(hx, hy);
                        mctx.lineTo(hx + Math.cos(ang) * 2800, hy + Math.sin(ang) * 2800);
                        mctx.stroke();
                    }
                });
                mctx.restore();
            }
        }

        if (el.chkSeaRoutes && el.chkSeaRoutes.checked && world.seaRoutes) drawSeaTradeRoutes(mctx, world, style, isSciFi);
        if (!el.chkCreatures || el.chkCreatures.checked) {
            for (const monster of world.seaMonsters || []) drawSeaMonster(mctx, monster, style, isSciFi);
            for (const ship of world.ships || []) drawTallShip(mctx, ship, world, style, isSciFi);
        }

        // 3. Blit Cached Land + Biomes + Stipple + 2.5D Relief
        mctx.drawImage(landCache, 0, 0, MAP_W, MAP_H);

        // 4. Rivers
        if (el.chkRivers.checked) {
            mctx.save();
            mctx.lineCap = 'round'; mctx.lineJoin = 'round';
            for (const r of world.rivers) {
                for (let i = 0; i < r.length - 1; i++) {
                    const p0 = r[i], p1 = r[i + 1];
                    const w = Math.min(7.5, 1.0 + Math.sqrt(p0.flux) * 0.22);
                    const mx = (p0.x + p1.x) / 2 + (isSciFi ? 0 : (rng() - 0.5) * 6);
                    const my = (p0.y + p1.y) / 2 + (isSciFi ? 0 : (rng() - 0.5) * 6);
                    mctx.beginPath(); mctx.moveTo(p0.x, p0.y); mctx.quadraticCurveTo(mx, my, p1.x, p1.y);
                    mctx.strokeStyle = isSciFi ? style.paperBase : style.ink; mctx.lineWidth = w + 1.4; mctx.stroke();
                    mctx.strokeStyle = style.riverColor; mctx.lineWidth = w; mctx.stroke();
                }
            }
            mctx.restore();
        }

        // 5. Coastlines & Lake Shorelines
        mctx.save();
        mctx.strokeStyle = style.coastInk; mctx.lineCap = 'round'; mctx.lineJoin = 'round';
        for (const poly of world.coastPolylines) {
            if (poly.length < 2) continue;
            mctx.beginPath();
            mctx.moveTo(poly[0][0], poly[0][1]);
            for (let i = 0; i < poly.length - 1; i++) {
                const a = poly[i], b = poly[i + 1];
                const jitter = isSciFi ? 0 : 4.5;
                mctx.lineTo((a[0] + b[0]) * 0.5 + (rng() - 0.5) * jitter, (a[1] + b[1]) * 0.5 + (rng() - 0.5) * jitter);
                mctx.lineTo(b[0], b[1]);
            }
            mctx.lineWidth = isSciFi ? 2.2 : 2.4;
            mctx.stroke();
        }
        mctx.restore();

        // 6. Borders, Fault Lines & Smooth Trade Roads
        if (el.chkBorders.checked) {
            mctx.save();
            mctx.strokeStyle = isSciFi ? style.coastInk : style.ink;
            mctx.globalAlpha = 0.65; mctx.lineWidth = 2.1;
            mctx.setLineDash(isSciFi ? [10, 4] : [7, 5]);
            mctx.beginPath();
            for (const b of world.borderSegments) { mctx.moveTo(b.p1[0], b.p1[1]); mctx.lineTo(b.p2[0], b.p2[1]); }
            mctx.stroke();
            mctx.restore();
        }

        if (el.chkPlates && el.chkPlates.checked && world.plateSegments) drawTectonicFaults(mctx, world, style, isSciFi);

        if (el.chkRoads.checked) {
            mctx.save();
            mctx.strokeStyle = style.roadColor; mctx.lineWidth = isSciFi ? 2.4 : 2.2;
            mctx.setLineDash(isSciFi ? [12, 5] : [3, 6]); mctx.lineCap = 'round';
            for (const road of world.roads) drawSmoothRoad(mctx, road);
            mctx.restore();
        }

        // 7. Landmarks, Collision-Free Labels, Frame & Vignette
        for (const lm of world.landmarks) drawLandmarkStamp(mctx, lm, style, world, isSciFi);
        if (el.chkLabels.checked) drawAtlasTypography(mctx, style, world, isSciFi);
        drawMapFrameAndCompass(mctx, style, world, isSciFi);

        const vig = mctx.createRadialGradient(MAP_W / 2, MAP_H / 2, MAP_W * 0.36, MAP_W / 2, MAP_H / 2, MAP_W * 0.66);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, isSciFi ? 'rgba(0, 6, 12, 0.45)' : 'rgba(28,18,10,0.34)');
        mctx.fillStyle = vig;
        mctx.fillRect(0, 0, MAP_W, MAP_H);
    };
})(window.Atlas);
