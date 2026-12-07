(function (Atlas) {
    'use strict';

    const masterCanvas = document.createElement('canvas');
    masterCanvas.width = Atlas.MAP_W;
    masterCanvas.height = Atlas.MAP_H;
    const mctx = masterCanvas.getContext('2d');
    Atlas.masterCanvas = masterCanvas;

    function drawInkMountain(ctx, x, y, snow, style, rng) {
        const w = 22 + rng() * 16;
        const h = (snow ? 28 : 20) + rng() * 14;
        const peakX = x + (rng() - 0.5) * 7;
        const peakY = y - h;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x - w, y + 5);
        ctx.lineTo(peakX, peakY);
        ctx.lineTo(x + w, y + 5);
        ctx.closePath();
        ctx.fillStyle = snow ? style.biomes.snow : style.biomes.mountain;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(peakX, peakY);
        ctx.lineTo(x + w, y + 5);
        ctx.lineTo(x + (rng() - 0.3) * 5, y + 6);
        ctx.closePath();
        ctx.fillStyle = 'rgba(30, 20, 12, 0.24)';
        ctx.fill();

        ctx.strokeStyle = style.ink;
        ctx.lineWidth = 1.0;
        for (let i = 1; i <= 4; i++) {
            const t = i / 5;
            const sx = peakX + (x + w - peakX) * t;
            const sy = peakY + (y + 5 - peakY) * t;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx - 6, sy + 4);
            ctx.stroke();
        }

        ctx.lineWidth = 1.7;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(x - w, y + 5);
        ctx.lineTo(peakX, peakY);
        ctx.lineTo(x + w, y + 5);
        ctx.moveTo(peakX, peakY);
        ctx.quadraticCurveTo(peakX + 3, y - h * 0.4, x + 2, y + 5);
        ctx.stroke();
        ctx.restore();
    }

    function drawInkHill(ctx, x, y, style, rng) {
        const w = 15 + rng() * 9;
        const h = 8 + rng() * 6;
        ctx.save();
        ctx.strokeStyle = style.ink;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(x - w, y + 3);
        ctx.quadraticCurveTo(x, y - h, x + w, y + 3);
        ctx.stroke();
        ctx.lineWidth = 0.9;
        for (let k = 0; k < 3; k++) {
            const tx = x + 4 + k * 3.5;
            ctx.beginPath();
            ctx.moveTo(tx, y - 1);
            ctx.lineTo(tx - 2, y + 3);
            ctx.stroke();
        }
        ctx.restore();
    }

    function drawInkForest(ctx, x, y, biome, style, rng) {
        const count = 3 + Math.floor(rng() * 3);
        ctx.save();
        ctx.strokeStyle = style.ink;
        ctx.lineWidth = 1.25;
        for (let i = 0; i < count; i++) {
            const tx = x + (rng() - 0.5) * 26;
            const ty = y + (rng() - 0.5) * 16;
            if (biome === 'taiga') {
                ctx.fillStyle = style.biomes.taiga;
                ctx.beginPath();
                ctx.moveTo(tx, ty - 13);
                ctx.lineTo(tx + 6, ty);
                ctx.lineTo(tx - 6, ty);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            } else {
                const r = 6.5 + rng() * 3.5;
                ctx.fillStyle = biome === 'jungle' ? style.biomes.jungle : style.biomes.forest;
                ctx.beginPath();
                ctx.arc(tx, ty - r * 0.6, r, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(tx, ty + 1);
                ctx.lineTo(tx, ty + 5);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    function drawInkDune(ctx, x, y, style, rng) {
        ctx.save();
        ctx.strokeStyle = style.ink;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x - 14, y);
        ctx.quadraticCurveTo(x - 2, y - 6, x + 14, y + 1);
        ctx.stroke();
        ctx.restore();
    }

    function drawLandmarkStamp(ctx, lm, style, world) {
        ctx.save();
        ctx.translate(lm.x, lm.y);
        ctx.strokeStyle = style.ink;
        ctx.lineWidth = 1.8;

        if (lm.type === 'capital') {
            ctx.fillStyle = world.realms[lm.realmId]?.color || '#b84a39';
            ctx.beginPath();
            ctx.arc(0, 0, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#f5e8cc';
            ctx.beginPath();
            ctx.rect(-5, -6, 10, 10);
            ctx.fill();
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(-6, -6); ctx.lineTo(-4, -12); ctx.lineTo(0, -8); ctx.lineTo(4, -12); ctx.lineTo(6, -6);
            ctx.stroke();
        } else if (lm.type === 'port') {
            ctx.fillStyle = '#f5e8cc';
            ctx.beginPath();
            ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, -4); ctx.lineTo(0, 4);
            ctx.moveTo(-3, -1); ctx.lineTo(3, -1);
            ctx.stroke();
        } else if (lm.type === 'ruin') {
            ctx.beginPath();
            ctx.moveTo(-5, 4); ctx.lineTo(-5, -4); ctx.lineTo(-1, -4);
            ctx.moveTo(5, 4); ctx.lineTo(5, -2);
            ctx.moveTo(-8, 4); ctx.lineTo(8, 4);
            ctx.stroke();
        } else {
            ctx.fillStyle = '#f5e8cc';
            ctx.beginPath();
            ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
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

    function drawAtlasTypography(ctx, style, world) {
        for (const oc of world.oceans) {
            drawHaloText(ctx, oc.name, oc.x, oc.y, 'italic 28px "IM Fell English", serif', style.ink, style.labelHalo);
        }
        for (const lm of world.landmarks) {
            const isCap = lm.type === 'capital';
            const font = isCap ? 'bold 17px "Cinzel", serif' : '15px "IM Fell English", serif';
            drawHaloText(ctx, lm.name, lm.x, lm.y + (isCap ? 22 : 16), font, style.ink, style.labelHalo);
        }
        for (const r of world.realms) {
            if (r.cells.length < 10) continue;
            let sx = 0, sy = 0;
            r.cells.forEach(id => { sx += world.cells[id].x; sy += world.cells[id].y; });
            const cx = sx / r.cells.length, cy = sy / r.cells.length - 28;
            const spaced = r.shortName.toUpperCase().split('').join(' ');
            drawHaloText(ctx, spaced, cx, cy, 'bold 21px "Cinzel", serif', style.ink, style.labelHalo);
        }
    }

    function drawMapFrameAndCompass(ctx, rc, style, world) {
        const { MAP_W, MAP_H } = Atlas;
        const m = 30;
        ctx.save();
        ctx.strokeStyle = style.ink;
        ctx.lineWidth = 3;
        ctx.strokeRect(m, m, MAP_W - m * 2, MAP_H - m * 2);
        ctx.lineWidth = 1.2;
        ctx.strokeRect(m + 10, m + 10, MAP_W - (m + 10) * 2, MAP_H - (m + 10) * 2);

        for (let x = m + 10; x < MAP_W - m - 10; x += 60) {
            ctx.fillStyle = ((x / 60) % 2 === 0) ? style.ink : style.paperBase;
            ctx.fillRect(x, m, Math.min(60, MAP_W - m - 10 - x), 10);
            ctx.fillRect(x, MAP_H - m - 10, Math.min(60, MAP_W - m - 10 - x), 10);
        }

        const cx = 140, cy = MAP_H - 140;
        rc.circle(cx, cy, 110, { stroke: style.ink, strokeWidth: 1.8, roughness: 1.4 });
        rc.circle(cx, cy, 86, { stroke: style.ink, strokeWidth: 1.0, roughness: 1.2 });
        for (let i = 0; i < 8; i++) {
            const ang = (i * Math.PI) / 4;
            const len = i % 2 === 0 ? 52 : 34;
            const px = cx + Math.cos(ang) * len, py = cy + Math.sin(ang) * len;
            const lx = cx + Math.cos(ang - 0.25) * 12, ly = cy + Math.sin(ang - 0.25) * 12;
            const rx = cx + Math.cos(ang + 0.25) * 12, ry = cy + Math.sin(ang + 0.25) * 12;
            ctx.beginPath();
            ctx.moveTo(cx, cy); ctx.lineTo(lx, ly); ctx.lineTo(px, py); ctx.closePath();
            ctx.fillStyle = style.ink; ctx.fill();
            ctx.beginPath();
            ctx.moveTo(cx, cy); ctx.lineTo(rx, ry); ctx.lineTo(px, py); ctx.closePath();
            ctx.fillStyle = style.paperBase; ctx.fill();
            ctx.strokeStyle = style.ink; ctx.stroke();
        }
        drawHaloText(ctx, 'N', cx, cy - 66, 'bold 18px "Cinzel", serif', style.ink, style.labelHalo);

        const bx = 66, by = 60, bw = 390, bh = 86;
        rc.rectangle(bx, by, bw, bh, {
            fill: style.paperBase, fillStyle: 'solid',
            stroke: style.ink, strokeWidth: 2.2, roughness: 1.3
        });
        ctx.strokeStyle = style.ink;
        ctx.lineWidth = 1;
        ctx.strokeRect(bx + 6, by + 6, bw - 12, bh - 12);
        drawHaloText(ctx, `THE ATLAS OF ${world.worldName.toUpperCase()}`, bx + bw / 2, by + 35, 'bold 20px "Cinzel", serif', style.ink, 'transparent');
        drawHaloText(ctx, `Chronicle Seed: ${world.seed}`, bx + bw / 2, by + 61, 'italic 15px "IM Fell English", serif', style.ink, 'transparent');
        ctx.restore();
    }

    // =========================================================================
    // MASTER HAND-INKED ARTWORK RENDERER
    // =========================================================================
    Atlas.renderMasterArtwork = function () {
        const world = Atlas.world;
        if (!world) return;

        const { MAP_W, MAP_H, el } = Atlas;
        const style = Atlas.STYLES[el.style.value];
        const rng = Atlas.createPRNG(world.seed + '-art');
        const rc = rough.canvas(masterCanvas);

        // 1. Paper Base & Texture
        mctx.fillStyle = style.paperBase;
        mctx.fillRect(0, 0, MAP_W, MAP_H);

        for (let i = 0; i < 45; i++) {
            const cx = rng() * MAP_W, cy = rng() * MAP_H, rad = 160 + rng() * 380;
            const grad = mctx.createRadialGradient(cx, cy, 10, cx, cy, rad);
            grad.addColorStop(0, style.paperGrain);
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            mctx.fillStyle = grad;
            mctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
        }

        // 2. Ocean Washes
        for (const c of world.cells) {
            if (c.isLand || !c.poly) continue;
            mctx.beginPath();
            c.poly.forEach((p, idx) => idx === 0 ? mctx.moveTo(p[0], p[1]) : mctx.lineTo(p[0], p[1]));
            mctx.closePath();
            mctx.fillStyle = style[c.biome];
            mctx.fill();
            mctx.strokeStyle = style[c.biome];
            mctx.lineWidth = 1.4;
            mctx.stroke();
        }

        // 3. Coastal Water Ripples
        if (el.chkRipples.checked) {
            const rippleCanvas = document.createElement('canvas');
            rippleCanvas.width = MAP_W;
            rippleCanvas.height = MAP_H;
            const rctx = rippleCanvas.getContext('2d');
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
                rctx.strokeStyle = style.rippleInk;
                rctx.lineWidth = ring.outer;
                drawCoastPaths(rctx);
                rctx.stroke();

                rctx.globalCompositeOperation = 'destination-out';
                rctx.strokeStyle = '#000';
                rctx.lineWidth = ring.inner;
                drawCoastPaths(rctx);
                rctx.stroke();
            }
            mctx.drawImage(rippleCanvas, 0, 0);
        }

        // 4. Nautical Rhumb Lines
        if (el.chkRhumb.checked) {
            mctx.save();
            mctx.strokeStyle = style.ink;
            mctx.globalAlpha = 0.11;
            mctx.lineWidth = 1;
            const hubs = [[260, MAP_H - 220], [MAP_W - 260, 260]];
            for (const [hx, hy] of hubs) {
                for (let a = 0; a < 16; a++) {
                    const ang = (a / 16) * Math.PI * 2;
                    mctx.beginPath();
                    mctx.moveTo(hx, hy);
                    mctx.lineTo(hx + Math.cos(ang) * 2800, hy + Math.sin(ang) * 2800);
                    mctx.stroke();
                }
            }
            mctx.restore();
        }

        // 5. Land Biomes & Realm Tint
        for (const c of world.cells) {
            if (!c.isLand || !c.poly) continue;
            mctx.beginPath();
            c.poly.forEach((p, idx) => idx === 0 ? mctx.moveTo(p[0], p[1]) : mctx.lineTo(p[0], p[1]));
            mctx.closePath();
            mctx.fillStyle = style.biomes[c.biome] || style.biomes.plains;
            mctx.fill();
            mctx.strokeStyle = style.biomes[c.biome] || style.biomes.plains;
            mctx.lineWidth = 1.5;
            mctx.stroke();

            if (el.chkRealms.checked && c.realmId !== -1) {
                mctx.save();
                mctx.globalAlpha = el.style.value === 'monochrome' ? 0.10 : 0.22;
                mctx.fillStyle = world.realms[c.realmId].color;
                mctx.fill();
                mctx.restore();
            }
        }

        // 6. Rivers
        if (el.chkRivers.checked) {
            mctx.save();
            mctx.lineCap = 'round';
            mctx.lineJoin = 'round';
            for (const r of world.rivers) {
                for (let i = 0; i < r.length - 1; i++) {
                    const p0 = r[i], p1 = r[i + 1];
                    const w = Math.min(7.5, 1.0 + Math.sqrt(p0.flux) * 0.22);
                    const mx = (p0.x + p1.x) / 2 + (rng() - 0.5) * 6;
                    const my = (p0.y + p1.y) / 2 + (rng() - 0.5) * 6;

                    mctx.beginPath();
                    mctx.moveTo(p0.x, p0.y);
                    mctx.quadraticCurveTo(mx, my, p1.x, p1.y);
                    mctx.strokeStyle = style.ink;
                    mctx.lineWidth = w + 1.4;
                    mctx.stroke();

                    mctx.strokeStyle = style.riverColor;
                    mctx.lineWidth = w;
                    mctx.stroke();
                }
            }
            mctx.restore();
        }

        // 7. Hand-Inked Coastlines
        mctx.save();
        mctx.strokeStyle = style.coastInk;
        mctx.lineCap = 'round';
        mctx.lineJoin = 'round';
        for (const poly of world.coastPolylines) {
            if (poly.length < 2) continue;
            mctx.beginPath();
            mctx.moveTo(poly[0][0], poly[0][1]);
            for (let i = 0; i < poly.length - 1; i++) {
                const a = poly[i], b = poly[i + 1];
                const mx = (a[0] + b[0]) * 0.5 + (rng() - 0.5) * 4.5;
                const my = (a[1] + b[1]) * 0.5 + (rng() - 0.5) * 4.5;
                mctx.lineTo(mx, my);
                mctx.lineTo(b[0], b[1]);
            }
            mctx.lineWidth = 2.4;
            mctx.stroke();
        }
        mctx.restore();

        // 8. Borders
        if (el.chkBorders.checked) {
            mctx.save();
            mctx.strokeStyle = style.ink;
            mctx.globalAlpha = 0.65;
            mctx.lineWidth = 2.1;
            mctx.setLineDash([7, 5]);
            mctx.beginPath();
            for (const b of world.borderSegments) {
                mctx.moveTo(b.p1[0], b.p1[1]);
                mctx.lineTo(b.p2[0], b.p2[1]);
            }
            mctx.stroke();
            mctx.restore();
        }

        // 9. Trade Roads
        if (el.chkRoads.checked) {
            mctx.save();
            mctx.strokeStyle = style.roadColor;
            mctx.lineWidth = 2.2;
            mctx.setLineDash([3, 6]);
            mctx.lineCap = 'round';
            for (const road of world.roads) {
                mctx.beginPath();
                road.forEach((p, idx) => idx === 0 ? mctx.moveTo(p.x, p.y) : mctx.lineTo(p.x, p.y));
                mctx.stroke();
            }
            mctx.restore();
        }

        // 10. 2.5D Hand-Inked Relief
        if (el.chkRelief.checked) {
            const sortedLand = world.cells.filter(c => c.isLand).sort((a, b) => a.y - b.y);
            for (const c of sortedLand) {
                if (c.biome === 'mountain' || c.biome === 'snow') drawInkMountain(mctx, c.x, c.y, c.biome === 'snow', style, rng);
                else if (c.biome === 'hills') drawInkHill(mctx, c.x, c.y, style, rng);
                else if (c.biome === 'forest' || c.biome === 'jungle' || c.biome === 'taiga') drawInkForest(mctx, c.x, c.y, c.biome, style, rng);
                else if (c.biome === 'desert' && rng() > 0.68) drawInkDune(mctx, c.x, c.y, style, rng);
            }
        }

        // 11. Landmarks, Labels & Frame
        for (const lm of world.landmarks) drawLandmarkStamp(mctx, lm, style, world);
        if (el.chkLabels.checked) drawAtlasTypography(mctx, style, world);
        drawMapFrameAndCompass(mctx, rc, style, world);

        // 12. Vignette Burn
        const vig = mctx.createRadialGradient(MAP_W/2, MAP_H/2, MAP_W*0.36, MAP_W/2, MAP_H/2, MAP_W*0.66);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(28,18,10,0.34)');
        mctx.fillStyle = vig;
        mctx.fillRect(0, 0, MAP_W, MAP_H);
    };
})(window.Atlas);
