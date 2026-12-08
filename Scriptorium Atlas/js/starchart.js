(function (Atlas) {
    'use strict';

    const STAR_W = 1800;
    const STAR_H = 1200;
    const STAR_RS = 1.5;

    const starCanvas = document.createElement('canvas');
    starCanvas.width = Math.round(STAR_W * STAR_RS);
    starCanvas.height = Math.round(STAR_H * STAR_RS);
    const sctx = starCanvas.getContext('2d');
    const src = rough.canvas(starCanvas);

    let overlayEl = null;
    let viewEl = null;
    let vctx = null;
    let cosmos = null;
    let viewMode = 'planisphere'; // 'planisphere' | 'orrery'
    let themeMode = 'celestial';  // 'celestial' | 'world'
    let cam = { x: STAR_W / 2, y: STAR_H / 2, zoom: 0.72 };
    let selectedItem = null; // { kind: 'constellation'|'body', id }

    Atlas.isStarOpen = false;

    const CELESTIAL_THEME = {
        paperBase: '#0b1220',
        paperAlt: '#111c30',
        ink: '#ead8b1',
        accent: '#d4a656',
        highlight: '#70e8ff',
        nebulaA: 'rgba(92, 130, 205, 0.14)',
        nebulaB: 'rgba(175, 115, 210, 0.10)',
        labelHalo: 'rgba(11, 18, 32, 0.88)'
    };

    const ZODIAC_NAMES_FANTASY = [
        'The Silver Stag', 'The Sunken Crown', 'The Mariner’s Compass', 'The Ash-Serpent',
        'The Twin Lanterns', 'The Iron Anvil', 'The Pale Weaver', 'The Leviathan',
        'The Broken Sword', 'The Gilded Scales', 'The Winter Owl', 'The Star-Ship'
    ];
    const ZODIAC_NAMES_SCIFI = [
        'Sector Aries-I', 'Taurus Drift', 'Gemini Relay', 'Cancer Nebula',
        'Leo Array', 'Virgo Rift', 'Libra Corridor', 'Scorpius Void',
        'Sagitta Gate', 'Capricorn Reach', 'Aquarius Basin', 'Pisces Halo'
    ];

    const CONSTELLATION_FANTASY = [
        { name: 'Draco Borealis', glyph: '🐉', omen: 'Portends upheaval among mountain thrones and awakening wyrms.' },
        { name: 'Navis Aeterna', glyph: '⛵', omen: 'Guides lost mariners safely across tempest-tossed trenches.' },
        { name: 'Corona Argentum', glyph: '👑', omen: 'Shines brightest during coronations and the signing of grand compacts.' },
        { name: 'Hydra Abyssal', glyph: '🐍', omen: 'Rises when deep-sea currents turn cold and krakens stir.' },
        { name: 'Phoenix Cineris', glyph: '🔥', omen: 'Signals rebirth after plague, war, or volcanic winter.' },
        { name: 'Lyra Noctis', glyph: '🎵', omen: 'Favors bards, spies, and lovers meeting beneath crescent moons.' },
        { name: 'Turris Ferrum', glyph: '🗼', omen: 'Watcher of borders; glows crimson before sieges.' },
        { name: 'Speculum Astrum', glyph: '🔮', omen: 'Patron sign of seers, astronomers, and runic archivists.' },
        { name: 'Sagitta Ignis', glyph: '🏹', omen: 'A swift sign for couriers, rangers, and sudden ambushes.' },
        { name: 'Clavis Mundi', glyph: '🗝️', omen: 'Said to unlock sealed vaults when aligned at the equinox.' }
    ];

    const CONSTELLATION_SCIFI = [
        { name: 'Cygnus Relay Hub', glyph: '🛰️', omen: 'Primary deep-space tachyon routing cluster.' },
        { name: 'Valkyr Drift', glyph: '☄️', omen: 'Dense mining belt rich in platinum-group asteroids.' },
        { name: 'Aegis Sentinel', glyph: '🛡️', omen: 'Ancient automated defense satellite array.' },
        { name: 'Nyx Singularity', glyph: '🕳️', omen: 'Gravitational lensing anomaly distorting jump telemetry.' },
        { name: 'Hyperion Reach', glyph: '✨', omen: 'Bright blue-giant nursery powering regional fuel scoops.' },
        { name: 'Kestrel Corridor', glyph: '🚀', omen: 'Fastest charted hyper-lane toward the Core Worlds.' },
        { name: 'Orion Forge', glyph: '⚛️', omen: 'Heavy fusion shipyards and orbital dry-docks.' },
        { name: 'Tarsis Monolith', glyph: '🔺', omen: 'Unexplained crystalline structure orbiting a white dwarf.' },
        { name: 'Vespera Veil', glyph: '🌌', omen: 'Ionized gas cloud masking smuggler transponders.' }
    ];

    // =========================================================================
    // PROCEDURAL STAR CHART & ORRERY GENERATOR
    // =========================================================================
    function generateStarData(seedStr) {
        const world = Atlas.world;
        const isSciFi = (world?.mode === 'scifi') || (Atlas.STYLES[Atlas.el.style?.value]?.mode === 'scifi');
        const rng = Atlas.createPRNG(seedStr);
        const worldName = world?.worldName || 'Aethelgard';
        const faiths = world?.faiths || [];
        const realms = world?.realms || [];

        const cx = STAR_W / 2, cy = STAR_H / 2;
        const wheelR = 490;

        // 1. Background Starfield (750 pinpoint stars) + Milky Way Dust Positions
        const bgStars = [];
        for (let i = 0; i < 750; i++) {
            const ang = rng() * Math.PI * 2;
            const r = Math.sqrt(rng()) * (wheelR - 14);
            const mag = rng();
            bgStars.push({
                x: cx + Math.cos(ang) * r,
                y: cy + Math.sin(ang) * r,
                r: mag > 0.92 ? 1.8 : mag > 0.65 ? 1.2 : 0.7,
                alpha: 0.25 + mag * 0.65,
                tint: mag > 0.85 ? (rng() > 0.5 ? '#ffe3a8' : '#a8e4ff') : null
            });
        }

        // 2. Constellations / Star-Sectors (Clustered + Prim's MST so lines never tangle)
        const pool = [...(isSciFi ? CONSTELLATION_SCIFI : CONSTELLATION_FANTASY)].sort(() => rng() - 0.5);
        const count = 8 + Math.floor(rng() * 2);
        const constellations = [];
        const centers = [];

        for (let i = 0; i < count; i++) {
            let px, py, ok = false;
            for (let tries = 0; tries < 40; tries++) {
                const ang = rng() * Math.PI * 2;
                const rad = 75 + Math.sqrt(rng()) * (wheelR - 165);
                px = cx + Math.cos(ang) * rad;
                py = cy + Math.sin(ang) * rad;
                if (centers.every(c => Math.hypot(c.x - px, c.y - py) > 155)) { ok = true; break; }
            }
            if (!ok) continue;
            centers.push({ x: px, y: py });

            const tpl = pool[i % pool.length];
            const starCount = 5 + Math.floor(rng() * 4);
            const stars = [];
            for (let s = 0; s < starCount; s++) {
                const sa = rng() * Math.PI * 2;
                const sr = 16 + rng() * 64;
                stars.push({
                    x: px + Math.cos(sa) * sr,
                    y: py + Math.sin(sa) * sr,
                    mag: s === 0 ? 1 : (rng() > 0.5 ? 2 : 3)
                });
            }

            // Build Minimum Spanning Tree over constellation stars
            const inTree = new Set([0]);
            const edges = [];
            while (inTree.size < stars.length) {
                let bestA = 0, bestB = 0, bestD = Infinity;
                for (const a of inTree) {
                    for (let b = 0; b < stars.length; b++) {
                        if (inTree.has(b)) continue;
                        const d = Math.hypot(stars[a].x - stars[b].x, stars[a].y - stars[b].y);
                        if (d < bestD) { bestD = d; bestA = a; bestB = b; }
                    }
                }
                inTree.add(bestB);
                edges.push([bestA, bestB]);
            }

            // Optional 1 closed loop edge if close
            if (stars.length >= 4 && rng() > 0.45) {
                edges.push([1, stars.length - 1]);
            }

            const patronFaith = faiths[i % Math.max(1, faiths.length)];
            const patronRealm = realms[i % Math.max(1, realms.length)];
            const ly = Math.round(12 + rng() * 240);

            constellations.push({
                id: `const-${i}`,
                name: tpl.name,
                glyph: tpl.glyph,
                x: px, y: py,
                stars, edges,
                patron: patronFaith ? patronFaith.name : (patronRealm ? patronRealm.shortName : 'Ancient Watchers'),
                distance: isSciFi ? `${ly} ly from ${worldName}` : `Magnitude ${(1 + rng() * 2.2).toFixed(1)}`,
                lore: isSciFi
                    ? `${tpl.name} (${ly} light-years from ${worldName}): ${tpl.omen}\n\nStrategic Control: Monitored by ${patronRealm ? patronRealm.name : 'Uncharted Fleet'}.`
                    : `${tpl.name}: ${tpl.omen}\n\nSacred Patronage: Revered by ${patronFaith ? patronFaith.name : 'wandering stargazers'}, especially during festivals in ${patronRealm ? patronRealm.shortName : worldName}.`
            });
        }

        // Jump-Lanes / Celestial Alignments between adjacent constellations
        const jumpLanes = [];
        for (let i = 0; i < constellations.length; i++) {
            const a = constellations[i];
            const nearest = constellations
                .filter((b, j) => i < j && Math.hypot(a.x - b.x, a.y - b.y) < 340)
                .slice(0, 2);
            for (const b of nearest) {
                jumpLanes.push({
                    a, b,
                    ly: Math.round(Math.hypot(a.x - b.x, a.y - b.y) * 0.14)
                });
            }
        }

        // 3. System Orrery Bodies (Sun + Inner + HOME WORLD + Moons + Asteroid Belt + Gas Giant + Outer)
        const isBinary = rng() > 0.65;
        const primaryStarName = isSciFi ? `${worldName.split('-')[0]} Helios` : `Sol ${worldName}`;
        const bodies = [
            {
                id: 'body-sun',
                name: isBinary ? `${primaryStarName} A & B` : primaryStarName,
                kind: 'star',
                isBinary,
                orbitR: 0, angle: 0, radius: 34,
                color: isSciFi ? '#ffd573' : '#f0b849',
                moons: [],
                lore: isBinary
                    ? `Twin solar furnace anchoring the ${worldName} system. Casts overlapping amber and pale-ivory shadows across continents.`
                    : `Radiant G-class star warming ${worldName} and its sister spheres.`
            },
            {
                id: 'body-inner',
                name: isSciFi ? `${worldName.split('-')[0]}-I (Vulcan)` : 'Cinder-Shard',
                kind: 'rock',
                orbitR: 110, angle: rng() * Math.PI * 2, radius: 11,
                color: '#a85a44',
                moons: [],
                lore: isSciFi
                    ? 'Tidally locked iron world rich in heavy isotopes; mined by automated solar-shielded rigs.'
                    : 'A glowing ember-star visible near the horizon at dusk; omens link it to forges and war.'
            },
            {
                id: 'body-home',
                name: worldName,
                kind: 'home',
                orbitR: 215, angle: -Math.PI * 0.25 + (rng() - 0.5) * 0.8, radius: 22,
                color: '#4e8ca6',
                moons: [
                    { name: isSciFi ? 'Selene-A' : 'Lumina (The Pale Tide)', radius: 6, dist: 38, color: '#e6dec8' },
                    ...(rng() > 0.4 ? [{ name: isSciFi ? 'Phobos-Relay' : 'Ash-Moon', radius: 4, dist: 54, color: '#b58d7a' }] : [])
                ],
                lore: `Your primary world (${worldName}) orbiting cleanly inside the temperate habitable band.\n\nCosmology: ${world?.cosmology?.myth || 'Ancient worlds bound in harmony.'}\nCalendar: ${world?.cosmology?.calendar || '12 Lunar Cycles'}`
            },
            {
                id: 'body-giant',
                name: isSciFi ? `${worldName.split('-')[0]}-IV (Jovian)` : 'Aether-Crown',
                kind: 'gas',
                ringed: rng() > 0.3,
                orbitR: 355, angle: rng() * Math.PI * 2, radius: 29,
                color: '#c48f5a',
                moons: [
                    { name: isSciFi ? 'Europa-Cryo' : 'The Frost-Bead', radius: 5, dist: 48, color: '#a8d4e6' },
                    { name: isSciFi ? 'Io-Foundry' : 'The Amber Lantern', radius: 4, dist: 62, color: '#e6b86e' }
                ],
                lore: isSciFi
                    ? 'Massive ringed gas giant harvesting deuterium; its icy moons host deep-space listening posts.'
                    : 'A banded golden wanderer ringed in celestial frost, visible to astronomers as a bright amber jewel.'
            },
            {
                id: 'body-outer',
                name: isSciFi ? 'Persephone Ice-Dwarf' : 'The Pale Watchman',
                kind: 'ice',
                orbitR: 445, angle: rng() * Math.PI * 2, radius: 13,
                color: '#6b94b8',
                moons: [],
                lore: isSciFi
                    ? 'Distant Kuiper ice-world hosting a long-dormant deep-space jump beacon.'
                    : 'Slow-moving indigo star at the rim of the firmament, completing one circuit every century.'
            }
        ];

        // Asteroid Belt dots between Home World and Gas Giant
        const asteroids = [];
        for (let i = 0; i < 190; i++) {
            const ang = rng() * Math.PI * 2;
            const r = 278 + (rng() - 0.5) * 26;
            asteroids.push({ x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r, s: 1.2 + rng() * 2.2 });
        }

        // Wandering Comet
        const cometAng = rng() * Math.PI * 2;
        const comet = {
            x: cx + Math.cos(cometAng) * 310,
            y: cy + Math.sin(cometAng) * 310,
            ang: cometAng + Math.PI * 0.65,
            name: isSciFi ? 'Halley-9b Periodic' : 'The Herald’s Torch'
        };

        cosmos = {
            seed: seedStr,
            worldName,
            isSciFi,
            cx, cy, wheelR,
            nebulaAngle: (rng() - 0.5) * 1.4,
            zodiac: isSciFi ? ZODIAC_NAMES_SCIFI : ZODIAC_NAMES_FANTASY,
            bgStars,
            constellations,
            jumpLanes,
            bodies,
            asteroids,
            comet
        };
    }

    // =========================================================================
    // CELESTIAL CANVAS RENDERER
    // =========================================================================
    function getActiveColors() {
        if (themeMode === 'world') {
            const s = Atlas.STYLES[Atlas.el.style?.value || 'vellum'] || Atlas.STYLES.vellum;
            return {
                paperBase: s.paperBase,
                paperAlt: s.deepSea,
                ink: s.ink,
                accent: s.roadColor,
                highlight: s.coastInk,
                nebulaA: 'rgba(120, 145, 185, 0.16)',
                nebulaB: 'rgba(155, 120, 175, 0.12)',
                labelHalo: s.labelHalo
            };
        }
        return CELESTIAL_THEME;
    }

    function drawFourPointStar(ctx, x, y, r, color) {
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.quadraticCurveTo(r * 0.18, -r * 0.18, r, 0);
        ctx.quadraticCurveTo(r * 0.18, r * 0.18, 0, r);
        ctx.quadraticCurveTo(-r * 0.18, r * 0.18, -r, 0);
        ctx.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    function drawZodiacWheelFrame(ctx, col) {
        const { cx, cy, wheelR, zodiac, isSciFi, worldName, seed } = cosmos;
        ctx.save();

        // Outer Zodiac Brass Rings
        [wheelR + 58, wheelR + 48, wheelR, wheelR - 36].forEach((r, idx) => {
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.strokeStyle = col.ink;
            ctx.lineWidth = idx === 0 || idx === 2 ? 2.2 : 1.1;
            ctx.stroke();
        });

        // 360 Degree Ticks & 12 Zodiac House Spokes
        for (let deg = 0; deg < 360; deg += 5) {
            const rad = (deg * Math.PI) / 180;
            const inner = deg % 30 === 0 ? wheelR - 36 : deg % 10 === 0 ? wheelR + 40 : wheelR + 44;
            const outer = deg % 30 === 0 ? wheelR + 48 : wheelR + 48;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
            ctx.lineTo(cx + Math.cos(rad) * outer, cy + Math.sin(rad) * outer);
            ctx.strokeStyle = col.ink;
            ctx.globalAlpha = deg % 30 === 0 ? 0.75 : 0.45;
            ctx.lineWidth = deg % 30 === 0 ? 1.5 : 0.8;
            ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // 12 Zodiac House Labels Curved Around Ring
        const romans = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
        for (let h = 0; h < 12; h++) {
            const midAng = ((h + 0.5) * 30 * Math.PI) / 180 - Math.PI / 2;
            const lx = cx + Math.cos(midAng) * (wheelR - 18);
            const ly = cy + Math.sin(midAng) * (wheelR - 18);
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(midAng + Math.PI / 2);
            ctx.font = isSciFi ? 'bold 11px monospace' : 'bold 12px "Cinzel", serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = col.accent;
            ctx.fillText(`${romans[h]} · ${zodiac[h].toUpperCase()}`, 0, 0);
            ctx.restore();
        }

        // Map Border & Title Cartouche
        ctx.strokeStyle = col.ink;
        ctx.lineWidth = 2.6;
        ctx.strokeRect(24, 24, STAR_W - 48, STAR_H - 48);
        ctx.lineWidth = 1;
        ctx.strokeRect(32, 32, STAR_W - 64, STAR_H - 64);

        src.rectangle(50, 48, 360, 74, {
            fill: col.paperBase, fillStyle: 'solid',
            stroke: col.ink, strokeWidth: 2, roughness: 1.1
        });
        ctx.font = isSciFi ? 'bold 17px monospace' : 'bold 19px "Cinzel", serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = col.ink;
        ctx.fillText(viewMode === 'orrery' ? `SYSTEM ORRERY: ${worldName.toUpperCase()}` : `CELESTIAL PLANISPHERE: ${worldName.toUpperCase()}`, 230, 79);
        ctx.font = isSciFi ? '12px monospace' : 'italic 14px "IM Fell English", serif';
        ctx.fillStyle = col.accent;
        ctx.fillText(`Firmament Seed: ${seed}`, 230, 103);

        ctx.restore();
    }

    function renderStarArtwork() {
        if (!cosmos) return;
        const col = getActiveColors();
        const { cx, cy, wheelR, isSciFi } = cosmos;
        const showNebula = document.getElementById('chkStarNebula')?.checked !== false;
        const showLines = document.getElementById('chkStarLines')?.checked !== false;
        const showLabels = document.getElementById('chkStarLabels')?.checked !== false;

        sctx.setTransform(STAR_RS, 0, 0, STAR_RS, 0, 0);

        // 1. Background
        sctx.fillStyle = col.paperBase;
        sctx.fillRect(0, 0, STAR_W, STAR_H);

        // Clip interior sky dome inside Zodiac Wheel
        sctx.save();
        sctx.beginPath();
        sctx.arc(cx, cy, wheelR - 36, 0, Math.PI * 2);
        sctx.fillStyle = col.paperAlt;
        sctx.fill();
        sctx.clip();

        // Subtle Celestial Equator & Ecliptic Lines
        sctx.strokeStyle = col.ink;
        sctx.globalAlpha = 0.14;
        sctx.lineWidth = 1;
        sctx.beginPath();
        sctx.moveTo(cx - wheelR, cy); sctx.lineTo(cx + wheelR, cy);
        sctx.moveTo(cx, cy - wheelR); sctx.lineTo(cx, cy + wheelR);
        sctx.ellipse(cx, cy, wheelR * 0.9, wheelR * 0.42, 0.25, 0, Math.PI * 2);
        sctx.stroke();
        sctx.globalAlpha = 1;

        // 2. Astral Nebula / Milky Way Ribbon
        if (showNebula) {
            sctx.save();
            sctx.translate(cx, cy);
            sctx.rotate(cosmos.nebulaAngle);
            for (let i = -4; i <= 4; i++) {
                const gx = i * 95, gy = Math.sin(i * 0.7) * 35;
                const rad = 175 + Math.abs(i % 2) * 55;
                const g = sctx.createRadialGradient(gx, gy, 10, gx, gy, rad);
                g.addColorStop(0, i % 2 === 0 ? col.nebulaA : col.nebulaB);
                g.addColorStop(1, 'rgba(0,0,0,0)');
                sctx.fillStyle = g;
                sctx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
            }
            sctx.restore();
        }

        // 3. Background Starfield
        for (const st of cosmos.bgStars) {
            sctx.globalAlpha = st.alpha;
            sctx.fillStyle = st.tint || col.ink;
            sctx.beginPath();
            sctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
            sctx.fill();
        }
        sctx.globalAlpha = 1;

        if (viewMode === 'planisphere') {
            // 4A. Jump-Lanes / Celestial Alignments
            if (showLines) {
                sctx.save();
                sctx.strokeStyle = col.highlight;
                sctx.globalAlpha = isSciFi ? 0.34 : 0.18;
                sctx.lineWidth = 1.3;
                sctx.setLineDash([6, 6]);
                for (const jl of cosmos.jumpLanes) {
                    sctx.beginPath();
                    sctx.moveTo(jl.a.x, jl.a.y);
                    sctx.lineTo(jl.b.x, jl.b.y);
                    sctx.stroke();
                }
                sctx.restore();
            }

            // 4B. Constellations (MST Lines + Starbursts + Labels)
            for (const c of cosmos.constellations) {
                if (showLines) {
                    sctx.save();
                    sctx.strokeStyle = col.accent;
                    sctx.globalAlpha = 0.72;
                    sctx.lineWidth = 1.6;
                    for (const [a, b] of c.edges) {
                        sctx.beginPath();
                        sctx.moveTo(c.stars[a].x, c.stars[a].y);
                        sctx.lineTo(c.stars[b].x, c.stars[b].y);
                        sctx.stroke();
                    }
                    sctx.restore();
                }

                for (const st of c.stars) {
                    const r = st.mag === 1 ? 8.5 : st.mag === 2 ? 5.5 : 3.5;
                    drawFourPointStar(sctx, st.x, st.y, r, col.ink);
                }

                if (showLabels) {
                    sctx.save();
                    sctx.font = isSciFi ? 'bold 12px monospace' : 'italic 15px "IM Fell English", serif';
                    sctx.textAlign = 'center';
                    sctx.lineWidth = 4;
                    sctx.strokeStyle = col.labelHalo;
                    sctx.strokeText(`${c.glyph} ${c.name}`, c.x, c.y + 44);
                    sctx.fillStyle = col.ink;
                    sctx.fillText(`${c.glyph} ${c.name}`, c.x, c.y + 44);
                    sctx.restore();
                }
            }
        } else {
            // 5. SYSTEM ORRERY VIEW
            // Habitable Goldilocks Zone Band
            sctx.save();
            sctx.beginPath();
            sctx.arc(cx, cy, 215, 0, Math.PI * 2);
            sctx.strokeStyle = 'rgba(85, 200, 150, 0.14)';
            sctx.lineWidth = 52;
            sctx.stroke();
            sctx.restore();

            // Asteroid Belt
            sctx.save();
            sctx.fillStyle = col.ink;
            sctx.globalAlpha = 0.48;
            for (const ast of cosmos.asteroids) sctx.fillRect(ast.x, ast.y, ast.s, ast.s);
            sctx.restore();

            // Orbital Rings & Planetary Bodies
            for (const b of cosmos.bodies) {
                if (b.orbitR > 0) {
                    sctx.save();
                    sctx.beginPath();
                    sctx.arc(cx, cy, b.orbitR, 0, Math.PI * 2);
                    sctx.strokeStyle = b.kind === 'home' ? col.highlight : col.ink;
                    sctx.globalAlpha = b.kind === 'home' ? 0.55 : 0.28;
                    sctx.lineWidth = b.kind === 'home' ? 1.8 : 1.1;
                    if (b.kind !== 'home') sctx.setLineDash([5, 5]);
                    sctx.stroke();
                    sctx.restore();
                }

                const bx = cx + Math.cos(b.angle) * b.orbitR;
                const by = cy + Math.sin(b.angle) * b.orbitR;
                b.x = bx; b.y = by;

                // Glow for Star
                if (b.kind === 'star') {
                    const g = sctx.createRadialGradient(bx, by, 4, bx, by, 72);
                    g.addColorStop(0, 'rgba(255, 210, 105, 0.55)');
                    g.addColorStop(1, 'rgba(255, 210, 105, 0)');
                    sctx.fillStyle = g;
                    sctx.beginPath(); sctx.arc(bx, by, 72, 0, Math.PI * 2); sctx.fill();
                }

                // Gas Giant Ring
                if (b.ringed) {
                    sctx.save();
                    sctx.strokeStyle = col.ink;
                    sctx.lineWidth = 3;
                    sctx.globalAlpha = 0.65;
                    sctx.beginPath();
                    sctx.ellipse(bx, by, b.radius * 1.75, b.radius * 0.48, -0.35, 0, Math.PI * 2);
                    sctx.stroke();
                    sctx.restore();
                }

                // Planet Disc
                sctx.save();
                sctx.fillStyle = b.color;
                sctx.strokeStyle = col.ink;
                sctx.lineWidth = 1.8;
                sctx.beginPath();
                sctx.arc(bx, by, b.radius, 0, Math.PI * 2);
                sctx.fill(); sctx.stroke();

                // Moons
                for (let m = 0; m < b.moons.length; m++) {
                    const mn = b.moons[m];
                    const ma = b.angle + (m + 1) * 1.7;
                    sctx.beginPath();
                    sctx.arc(bx, by, mn.dist, 0, Math.PI * 2);
                    sctx.strokeStyle = col.ink; sctx.globalAlpha = 0.28; sctx.lineWidth = 0.9; sctx.stroke();
                    sctx.globalAlpha = 1;
                    sctx.fillStyle = mn.color;
                    sctx.beginPath();
                    sctx.arc(bx + Math.cos(ma) * mn.dist, by + Math.sin(ma) * mn.dist, mn.radius, 0, Math.PI * 2);
                    sctx.fill(); sctx.stroke();
                }
                sctx.restore();

                if (showLabels) {
                    sctx.save();
                    sctx.font = b.kind === 'home' ? 'bold 14px "Cinzel", serif' : '12px "IM Fell English", serif';
                    sctx.textAlign = 'center';
                    sctx.lineWidth = 4;
                    sctx.strokeStyle = col.labelHalo;
                    sctx.strokeText(b.name, bx, by + b.radius + 17);
                    sctx.fillStyle = b.kind === 'home' ? col.highlight : col.ink;
                    sctx.fillText(b.name, bx, by + b.radius + 17);
                    sctx.restore();
                }
            }

            // Wandering Comet
            const cm = cosmos.comet;
            sctx.save();
            sctx.translate(cm.x, cm.y);
            sctx.rotate(cm.ang);
            const cg = sctx.createLinearGradient(0, 0, -56, 0);
            cg.addColorStop(0, col.highlight);
            cg.addColorStop(1, 'rgba(0,0,0,0)');
            sctx.strokeStyle = cg;
            sctx.lineWidth = 4;
            sctx.beginPath(); sctx.moveTo(0, 0); sctx.lineTo(-56, -4); sctx.moveTo(0, 0); sctx.lineTo(-48, 5); sctx.stroke();
            sctx.fillStyle = col.ink;
            sctx.beginPath(); sctx.arc(0, 0, 4, 0, Math.PI * 2); sctx.fill();
            sctx.restore();
        }

        sctx.restore(); // End sky-dome clip

        // 6. Zodiac Frame & Title Cartouche
        drawZodiacWheelFrame(sctx, col);
    }

    // =========================================================================
    // INTERACTIVE STAR CHART MODAL STUDIO
    // =========================================================================
    function ensureOverlayDOM() {
        if (overlayEl) return;
        overlayEl = document.createElement('div');
        overlayEl.id = 'starStudioOverlay';
        overlayEl.innerHTML = `
            <div class="city-modal">
                <div class="city-header">
                    <div>
                        <h2 id="starTitleHeading">Celestial Star Chart</h2>
                        <span id="starSubHeading" style="font-size:0.86rem;color:var(--text-muted);font-style:italic"></span>
                    </div>
                    <div class="header-actions">
                        <button class="btn active" id="btnModePlanisphere">✨ Planisphere</button>
                        <button class="btn" id="btnModeOrrery">🪐 System Orrery</button>
                        <button class="btn" id="btnStarTheme">🎨 Theme: Deep Indigo</button>
                        <label class="toggle-item" style="padding:4px 8px"><input type="checkbox" id="chkStarNebula" checked> Nebula</label>
                        <label class="toggle-item" style="padding:4px 8px"><input type="checkbox" id="chkStarLines" checked> Lines</label>
                        <label class="toggle-item" style="padding:4px 8px"><input type="checkbox" id="chkStarLabels" checked> Labels</label>
                        <button class="btn" id="btnStarReroll">🎲 Reroll Sky</button>
                        <button class="btn" id="btnStarExportMd">📝 Wiki (.md)</button>
                        <button class="btn" id="btnStarExport">🖼 PNG</button>
                        <button class="btn btn-primary" id="btnStarClose">✕ Return to Atlas</button>
                    </div>
                </div>
                <div class="city-workspace">
                    <div class="city-canvas-wrap">
                        <canvas id="starViewCanvas"></canvas>
                        <div class="hud-pill" style="bottom:12px;left:12px">Click any Constellation or Planet to inspect · Scroll to Zoom · Drag to Pan</div>
                    </div>
                    <aside class="city-sidebar" id="starSidebar"></aside>
                </div>
            </div>`;
        document.body.appendChild(overlayEl);

        viewEl = document.getElementById('starViewCanvas');
        vctx = viewEl.getContext('2d');

        document.getElementById('btnStarClose').addEventListener('click', closeStarChart);
        document.getElementById('btnModePlanisphere').addEventListener('click', () => {
            viewMode = 'planisphere';
            selectedItem = null;
            document.getElementById('btnModePlanisphere').classList.add('active');
            document.getElementById('btnModeOrrery').classList.remove('active');
            renderStarArtwork(); drawStarViewport(); renderStarSidebar();
        });
        document.getElementById('btnModeOrrery').addEventListener('click', () => {
            viewMode = 'orrery';
            selectedItem = null;
            document.getElementById('btnModeOrrery').classList.add('active');
            document.getElementById('btnModePlanisphere').classList.remove('active');
            renderStarArtwork(); drawStarViewport(); renderStarSidebar();
        });
        document.getElementById('btnStarTheme').addEventListener('click', e => {
            themeMode = themeMode === 'celestial' ? 'world' : 'celestial';
            e.target.textContent = themeMode === 'celestial' ? '🎨 Theme: Deep Indigo' : '🎨 Theme: Match World';
            renderStarArtwork(); drawStarViewport();
        });
        ['chkStarNebula', 'chkStarLines', 'chkStarLabels'].forEach(id => {
            document.getElementById(id).addEventListener('change', () => { renderStarArtwork(); drawStarViewport(); });
        });
        document.getElementById('btnStarReroll').addEventListener('click', () => {
            if (!cosmos) return;
            generateStarData(`${cosmos.seed.split('#')[0]}#${Math.floor(Math.random() * 999)}`);
            selectedItem = null;
            renderStarArtwork(); fitStarView(); renderStarSidebar();
        });
        document.getElementById('btnStarExport').addEventListener('click', () => {
            const link = document.createElement('a');
            link.download = `${cosmos.worldName.toLowerCase()}-${viewMode}.png`;
            link.href = starCanvas.toDataURL('image/png');
            link.click();
        });
        document.getElementById('btnStarExportMd').addEventListener('click', exportStarMarkdown);

        let dragging = false, moved = false, lastX = 0, lastY = 0;
        viewEl.addEventListener('mousedown', e => { dragging = true; moved = false; lastX = e.clientX; lastY = e.clientY; });
        window.addEventListener('mousemove', e => {
            if (!dragging || !Atlas.isStarOpen) return;
            const dx = e.clientX - lastX, dy = e.clientY - lastY;
            if (Math.hypot(dx, dy) > 4) moved = true;
            cam.x -= dx / cam.zoom;
            cam.y -= dy / cam.zoom;
            lastX = e.clientX; lastY = e.clientY;
            drawStarViewport();
        });
        window.addEventListener('mouseup', e => {
            if (dragging && !moved && e.target === viewEl && Atlas.isStarOpen) {
                const rect = viewEl.getBoundingClientRect();
                const wx = (e.clientX - rect.left - rect.width / 2) / cam.zoom + cam.x;
                const wy = (e.clientY - rect.top - rect.height / 2) / cam.zoom + cam.y;
                handleStarClick(wx, wy);
            }
            dragging = false;
        });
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
            drawStarViewport();
        }, { passive: false });
        window.addEventListener('resize', () => { if (Atlas.isStarOpen) resizeStarCanvas(); });
    }

    function handleStarClick(wx, wy) {
        if (!cosmos) return;
        if (viewMode === 'planisphere') {
            const hit = cosmos.constellations.find(c => Math.hypot(c.x - wx, c.y - wy) < 62);
            selectedItem = hit ? { kind: 'constellation', id: hit.id } : null;
        } else {
            const hit = cosmos.bodies.find(b => Math.hypot((b.x || 0) - wx, (b.y || 0) - wy) < Math.max(24, b.radius + 12));
            selectedItem = hit ? { kind: 'body', id: hit.id } : null;
        }
        drawStarViewport();
        renderStarSidebar();
    }

    function resizeStarCanvas() {
        if (!viewEl) return;
        const rect = viewEl.parentElement.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        viewEl.width = rect.width * dpr;
        viewEl.height = rect.height * dpr;
        drawStarViewport();
    }

    function fitStarView() {
        if (!viewEl) return;
        const rect = viewEl.parentElement.getBoundingClientRect();
        cam.x = STAR_W / 2;
        cam.y = STAR_H / 2;
        cam.zoom = Math.min(rect.width / STAR_W, rect.height / STAR_H) * 0.94;
        drawStarViewport();
    }

    function drawStarViewport() {
        if (!cosmos || !vctx) return;
        const dpr = window.devicePixelRatio || 1;
        const vw = viewEl.width, vh = viewEl.height;
        vctx.setTransform(1, 0, 0, 1, 0, 0);
        vctx.clearRect(0, 0, vw, vh);

        vctx.save();
        vctx.translate(vw / 2, vh / 2);
        vctx.scale(cam.zoom * dpr, cam.zoom * dpr);
        vctx.translate(-cam.x, -cam.y);

        vctx.shadowColor = 'rgba(0,0,0,0.65)';
        vctx.shadowBlur = 32;
        vctx.drawImage(starCanvas, 0, 0, STAR_W, STAR_H);
        vctx.shadowBlur = 0;

        if (selectedItem) {
            const target = selectedItem.kind === 'constellation'
                ? cosmos.constellations.find(c => c.id === selectedItem.id)
                : cosmos.bodies.find(b => b.id === selectedItem.id);
            if (target) {
                vctx.beginPath();
                vctx.arc(target.x, target.y, selectedItem.kind === 'constellation' ? 58 : (target.radius || 20) + 14, 0, Math.PI * 2);
                vctx.strokeStyle = '#70e8ff';
                vctx.lineWidth = 2.5;
                vctx.setLineDash([7, 5]);
                vctx.stroke();
            }
        }
        vctx.restore();
    }

    function escapeHtml(s) {
        return String(s ?? '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
    }

    function renderStarSidebar() {
        const sb = document.getElementById('starSidebar');
        if (!sb || !cosmos) return;

        let detailHtml = '';
        if (selectedItem?.kind === 'constellation') {
            const c = cosmos.constellations.find(x => x.id === selectedItem.id);
            if (c) {
                detailHtml = `
                    <div class="panel-section">
                        <div class="lore-card" style="margin-bottom:0">
                            <div class="lore-header">
                                <div style="font-size:1.7rem">${c.glyph}</div>
                                <div style="flex:1">
                                    <input class="lore-name-input" id="editStarName" type="text" value="${escapeHtml(c.name)}">
                                    <div class="lore-subtitle">${escapeHtml(c.distance)} · Patron: ${escapeHtml(c.patron)}</div>
                                </div>
                            </div>
                            <textarea class="lore-textarea" id="editStarLore">${escapeHtml(c.lore)}</textarea>
                        </div>
                    </div>`;
            }
        } else if (selectedItem?.kind === 'body') {
            const b = cosmos.bodies.find(x => x.id === selectedItem.id);
            if (b) {
                detailHtml = `
                    <div class="panel-section">
                        <div class="lore-card" style="margin-bottom:0">
                            <div class="lore-header">
                                <div style="flex:1">
                                    <input class="lore-name-input" id="editStarName" type="text" value="${escapeHtml(b.name)}">
                                    <div class="lore-subtitle">${b.moons.length ? `Moons: ${b.moons.map(m => m.name).join(', ')}` : 'Orbital Sphere'}</div>
                                </div>
                            </div>
                            <textarea class="lore-textarea" id="editStarLore">${escapeHtml(b.lore)}</textarea>
                        </div>
                    </div>`;
            }
        }

        const listHtml = viewMode === 'planisphere'
            ? cosmos.constellations.map(c => `
                <div class="list-item" data-sc="${c.id}">
                    <div><b>${c.glyph} ${escapeHtml(c.name)}</b><div style="font-size:0.76rem;color:var(--text-muted)">${escapeHtml(c.patron)}</div></div>
                </div>`).join('')
            : cosmos.bodies.map(b => `
                <div class="list-item" data-sb="${b.id}">
                    <div><span class="swatch" style="background:${b.color}"></span><b>${escapeHtml(b.name)}</b></div>
                    <span style="font-size:0.75rem;color:var(--text-muted)">${b.moons.length ? `${b.moons.length} moons` : b.kind}</span>
                </div>`).join('');

        sb.innerHTML = detailHtml + `
            <div class="panel-section">
                <div class="panel-title">${viewMode === 'planisphere' ? 'Constellations & Sectors' : 'Planetary System Bodies'}</div>
                ${listHtml}
            </div>`;

        const editName = document.getElementById('editStarName');
        const editLore = document.getElementById('editStarLore');
        if (editName && selectedItem) {
            editName.addEventListener('change', e => {
                const obj = selectedItem.kind === 'constellation'
                    ? cosmos.constellations.find(x => x.id === selectedItem.id)
                    : cosmos.bodies.find(x => x.id === selectedItem.id);
                if (obj) { obj.name = e.target.value.trim() || obj.name; renderStarArtwork(); drawStarViewport(); renderStarSidebar(); }
            });
        }
        if (editLore && selectedItem) {
            editLore.addEventListener('input', e => {
                const obj = selectedItem.kind === 'constellation'
                    ? cosmos.constellations.find(x => x.id === selectedItem.id)
                    : cosmos.bodies.find(x => x.id === selectedItem.id);
                if (obj) obj.lore = e.target.value;
            });
        }

        sb.querySelectorAll('[data-sc]').forEach(el => {
            el.addEventListener('click', () => {
                const c = cosmos.constellations.find(x => x.id === el.dataset.sc);
                if (c) { selectedItem = { kind: 'constellation', id: c.id }; cam.x = c.x; cam.y = c.y; cam.zoom = Math.max(cam.zoom, 1.25); drawStarViewport(); renderStarSidebar(); }
            });
        });
        sb.querySelectorAll('[data-sb]').forEach(el => {
            el.addEventListener('click', () => {
                const b = cosmos.bodies.find(x => x.id === el.dataset.sb);
                if (b) { selectedItem = { kind: 'body', id: b.id }; cam.x = b.x; cam.y = b.y; cam.zoom = Math.max(cam.zoom, 1.25); drawStarViewport(); renderStarSidebar(); }
            });
        });
    }

    function exportStarMarkdown() {
        if (!cosmos) return;
        const lines = [`# Celestial Chart & Orrery: ${cosmos.worldName}`, `**Seed:** \`${cosmos.seed}\`\n`];
        lines.push(`## Constellations & Sectors`);
        cosmos.constellations.forEach(c => lines.push(`### ${c.glyph} ${c.name}\n- **Patron / Control:** ${c.patron}\n- **Telemetry:** ${c.distance}\n\n${c.lore}\n`));
        lines.push(`## Planetary System`);
        cosmos.bodies.forEach(b => lines.push(`### ${b.name} (${b.kind})\n${b.moons.length ? `- **Moons:** ${b.moons.map(m => m.name).join(', ')}\n` : ''}\n${b.lore}\n`));
        const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
        const link = document.createElement('a');
        link.download = `${cosmos.worldName.toLowerCase()}-heavens.md`;
        link.href = URL.createObjectURL(blob);
        link.click();
    }

    function closeStarChart() {
        Atlas.isStarOpen = false;
        if (overlayEl) overlayEl.style.display = 'none';
    }

    Atlas.openStarChart = function (initialMode) {
        ensureOverlayDOM();
        if (initialMode === 'orrery' || initialMode === 'planisphere') viewMode = initialMode;
        document.getElementById('btnModePlanisphere').classList.toggle('active', viewMode === 'planisphere');
        document.getElementById('btnModeOrrery').classList.toggle('active', viewMode === 'orrery');

        const seed = `${Atlas.world?.seed || Atlas.el.seed?.value || 'Aethelgard'}-heavens`;
        if (!cosmos || cosmos.seed !== seed) {
            generateStarData(seed);
            selectedItem = null;
        }

        document.getElementById('starTitleHeading').textContent = `✨ Heavens of ${cosmos.worldName}`;
        document.getElementById('starSubHeading').textContent = `${cosmos.isSciFi ? 'Orbital Astrogation & Jump-Sector Chart' : 'Celestial Planisphere & Zodiacal Orrery'}`;

        overlayEl.style.display = 'flex';
        Atlas.isStarOpen = true;
        renderStarArtwork();
        resizeStarCanvas();
        fitStarView();
        renderStarSidebar();
    };
})(window.Atlas);
