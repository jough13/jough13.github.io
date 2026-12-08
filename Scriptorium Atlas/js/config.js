window.Atlas = window.Atlas || {};

(function (Atlas) {
    'use strict';

    Atlas.MAP_W = 2400;
    Atlas.MAP_H = 1600;
    Atlas.RENDER_SCALE = 1.5; // 3600x2400 crisp master buffer for deep 1200% zoom

    // Shared runtime state
    Atlas.world = null;
    Atlas.camera = { x: Atlas.MAP_W / 2, y: Atlas.MAP_H / 2, zoom: 0.5 };
    Atlas.selectedEntity = null;
    Atlas.activeTab = 'inspector';
    Atlas.toolMode = 'select'; // 'select' | 'pin' | 'measure'
    Atlas.measurePoints = [];
    Atlas.el = {};

    Atlas.PIN_ICONS = [
        { key: 'pin',      glyph: '📍', label: 'Waypoint' },
        { key: 'danger',   glyph: '⚔️', label: 'Danger / Battle' },
        { key: 'treasure', glyph: '💎', label: 'Relic / Vault' },
        { key: 'camp',     glyph: '⛺', label: 'Camp / Shelter' },
        { key: 'portal',   glyph: '🌀', label: 'Anomaly / Gate' },
        { key: 'note',     glyph: '📜', label: 'Chronicle Note' },
        { key: 'keep',     glyph: '🏰', label: 'Fortress / Keep' },
        { key: 'anchor',   glyph: '⚓', label: 'Harbor / Dock' },
        { key: 'dragon',   glyph: '🐉', label: 'Beast Lair' },
        { key: 'skull',    glyph: '💀', label: 'Hazard / Ruin' },
        { key: 'arcane',   glyph: '🔮', label: 'Arcane / Sensor' },
        { key: 'crown',    glyph: '👑', label: 'Royal / Capital' }
    ];

    // =========================================================================
    // REUSABLE FAST MIN-HEAP (PRIORITY QUEUE FOR FLOODS & A*)
    // =========================================================================
    Atlas.MinHeap = class MinHeap {
        constructor() { this.a = []; }
        get size() { return this.a.length; }
        push(item) {
            const a = this.a;
            a.push(item);
            let i = a.length - 1;
            while (i > 0) {
                const p = (i - 1) >> 1;
                if (a[p].p <= a[i].p) break;
                [a[p], a[i]] = [a[i], a[p]];
                i = p;
            }
        }
        pop() {
            const a = this.a;
            if (a.length === 0) return undefined;
            const top = a[0];
            const last = a.pop();
            if (a.length > 0) {
                a[0] = last;
                let i = 0;
                while (true) {
                    let l = i * 2 + 1, r = i * 2 + 2, s = i;
                    if (l < a.length && a[l].p < a[s].p) s = l;
                    if (r < a.length && a[r].p < a[s].p) s = r;
                    if (s === i) break;
                    [a[i], a[s]] = [a[s], a[i]];
                    i = s;
                }
            }
            return top;
        }
    };

    // =========================================================================
    // SEEDED PRNG & FAST 2D SIMPLEX NOISE
    // =========================================================================
    Atlas.hashString = function (str) {
        const s = String(str ?? '');
        let h = 2166136261 >>> 0;
        for (let i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    };

    Atlas.createPRNG = function (seedVal) {
        let a = typeof seedVal === 'number'
            ? (Math.floor(seedVal) >>> 0)
            : Atlas.hashString(seedVal);
        if (a === 0) a = 123456789;
        return function () {
            a |= 0; a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    };

    const SQRT3 = Math.sqrt(3);
    const SIMPLEX_F2 = 0.5 * (SQRT3 - 1);
    const SIMPLEX_G2 = (3 - SQRT3) / 6;
    const SIMPLEX_GRAD3 = new Int8Array([1,1, -1,1, 1,-1, -1,-1, 1,0, -1,0, 0,1, 0,-1]);

    Atlas.Simplex2D = class Simplex2D {
        constructor(rng) {
            const rand = typeof rng === 'function' ? rng : Atlas.createPRNG(rng);
            const p = new Uint8Array(256);
            for (let i = 0; i < 256; i++) p[i] = i;
            for (let i = 255; i > 0; i--) {
                const j = Math.floor(rand() * (i + 1));
                const tmp = p[i]; p[i] = p[j]; p[j] = tmp;
            }
            this.perm = new Uint8Array(512);
            this.permMod8 = new Uint8Array(512);
            for (let i = 0; i < 512; i++) {
                this.perm[i] = p[i & 255];
                this.permMod8[i] = (this.perm[i] & 7) << 1; // pre-multiplied by 2 for flat GRAD3 lookup
            }
        }
        noise(xin, yin) {
            let n0 = 0, n1 = 0, n2 = 0;
            const s = (xin + yin) * SIMPLEX_F2;
            const i = Math.floor(xin + s), j = Math.floor(yin + s);
            const t = (i + j) * SIMPLEX_G2;
            const x0 = xin - (i - t), y0 = yin - (j - t);
            const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
            const x1 = x0 - i1 + SIMPLEX_G2, y1 = y0 - j1 + SIMPLEX_G2;
            const x2 = x0 - 1 + 2 * SIMPLEX_G2, y2 = y0 - 1 + 2 * SIMPLEX_G2;
            const ii = i & 255, jj = j & 255;
            const perm = this.perm, mod8 = this.permMod8;

            let t0 = 0.5 - x0 * x0 - y0 * y0;
            if (t0 >= 0) {
                const g = mod8[ii + perm[jj]];
                t0 *= t0; n0 = t0 * t0 * (SIMPLEX_GRAD3[g] * x0 + SIMPLEX_GRAD3[g + 1] * y0);
            }
            let t1 = 0.5 - x1 * x1 - y1 * y1;
            if (t1 >= 0) {
                const g = mod8[ii + i1 + perm[jj + j1]];
                t1 *= t1; n1 = t1 * t1 * (SIMPLEX_GRAD3[g] * x1 + SIMPLEX_GRAD3[g + 1] * y1);
            }
            let t2 = 0.5 - x2 * x2 - y2 * y2;
            if (t2 >= 0) {
                const g = mod8[ii + 1 + perm[jj + 1]];
                t2 *= t2; n2 = t2 * t2 * (SIMPLEX_GRAD3[g] * x2 + SIMPLEX_GRAD3[g + 1] * y2);
            }
            return 70 * (n0 + n1 + n2);
        }
        fbm(x, y, octaves = 5, lacunarity = 2.0, gain = 0.5) {
            let sum = 0, amp = 1, freq = 1, max = 0;
            for (let i = 0; i < octaves; i++) {
                sum += this.noise(x * freq, y * freq) * amp;
                max += amp;
                amp *= gain;
                freq *= lacunarity;
            }
            return (sum / max) * 0.5 + 0.5;
        }
        ridged(x, y, octaves = 4) {
            let sum = 0, amp = 0.5, freq = 1, weight = 1, max = 0;
            for (let i = 0; i < octaves; i++) {
                let n = 1 - Math.abs(this.noise(x * freq, y * freq));
                n = n * n * weight;
                weight = Math.max(0, Math.min(1, n * 1.8));
                sum += n * amp;
                max += amp;
                freq *= 2.1;
                amp *= 0.5;
            }
            return sum / max;
        }
    };

    // =========================================================================
    // ARTISTIC STYLES & EXPANDABILITY REGISTRY
    // =========================================================================
    Atlas.STYLES = {
        // --- Fantasy & Historical ---
        vellum: {
            mode: 'fantasy', group: 'Fantasy & Historical',
            label: 'Illuminated Vellum (Watercolor & Ink)',
            paperBase: '#efe3c8', paperGrain: 'rgba(130, 98, 56, 0.055)',
            deepSea: '#7c9ba6', midSea: '#9db7bf', shallowSea: '#bdd0cf',
            ink: '#2d2117', coastInk: '#241911', rippleInk: 'rgba(42, 58, 66, 0.34)',
            riverColor: '#6d99ab', roadColor: '#6b472b', labelHalo: 'rgba(243, 232, 207, 0.82)',
            biomes: {
                beach: '#e6d3a7', plains: '#c6cf9b', forest: '#95ad78', jungle: '#719660',
                taiga: '#899e81', desert: '#dfbe83', hills: '#bcae84', mountain: '#a39178', snow: '#ede8dc'
            }
        },
        aged: {
            mode: 'fantasy', group: 'Fantasy & Historical',
            label: 'Aged Copperplate Parchment',
            paperBase: '#e3cfa9', paperGrain: 'rgba(105, 72, 32, 0.08)',
            deepSea: '#a69676', midSea: '#b8a888', shallowSea: '#ccbc9c',
            ink: '#2b1c10', coastInk: '#1f1208', rippleInk: 'rgba(43, 28, 16, 0.30)',
            riverColor: '#78684e', roadColor: '#59331a', labelHalo: 'rgba(227, 207, 169, 0.84)',
            biomes: {
                beach: '#dcc498', plains: '#cbb486', forest: '#ad9669', jungle: '#967f52',
                taiga: '#a38f68', desert: '#d7b77e', hills: '#b89b6d', mountain: '#9c7e54', snow: '#e8dcc2'
            }
        },
        imperial: {
            mode: 'fantasy', group: 'Fantasy & Historical',
            label: 'Imperial Crimson & Gold Folio',
            paperBase: '#f4ead2', paperGrain: 'rgba(155, 110, 45, 0.055)',
            deepSea: '#55738c', midSea: '#7492ab', shallowSea: '#9db6c9',
            ink: '#291714', coastInk: '#1c0c0a', rippleInk: 'rgba(45, 58, 78, 0.34)',
            riverColor: '#6b94b0', roadColor: '#9e2a23', labelHalo: 'rgba(244, 234, 210, 0.86)',
            biomes: {
                beach: '#ead8ad', plains: '#d5d1a3', forest: '#8da670', jungle: '#678757',
                taiga: '#849682', desert: '#e3be7d', hills: '#c7ae7c', mountain: '#9e846b', snow: '#f7f2e6'
            }
        },
        frostfell: {
            mode: 'fantasy', group: 'Fantasy & Historical',
            label: 'Boreal Ice & Frostfell Chart',
            paperBase: '#e6eef2', paperGrain: 'rgba(70, 100, 125, 0.05)',
            deepSea: '#5d7c91', midSea: '#7e9fb3', shallowSea: '#a6c4d4',
            ink: '#1a2733', coastInk: '#101b24', rippleInk: 'rgba(26, 48, 66, 0.32)',
            riverColor: '#5d8fa8', roadColor: '#694e3f', labelHalo: 'rgba(230, 238, 242, 0.88)',
            biomes: {
                beach: '#cfd9de', plains: '#c8d6cc', forest: '#849e93', jungle: '#6c8a82',
                taiga: '#738e88', desert: '#d4cfc4', hills: '#adb9c2', mountain: '#8996a3', snow: '#f7fafc'
            }
        },
        marsh: {
            mode: 'fantasy', group: 'Fantasy & Historical',
            label: 'Misty Mire & Bogwood Scroll',
            paperBase: '#e2dec8', paperGrain: 'rgba(65, 72, 42, 0.075)',
            deepSea: '#6d7a6e', midSea: '#879486', shallowSea: '#a7b3a1',
            ink: '#24261c', coastInk: '#181a11', rippleInk: 'rgba(36, 42, 28, 0.32)',
            riverColor: '#6c826d', roadColor: '#5e3d24', labelHalo: 'rgba(226, 222, 200, 0.86)',
            biomes: {
                beach: '#d1caa8', plains: '#b3ba91', forest: '#7e9168', jungle: '#5f7852',
                taiga: '#74856a', desert: '#c9b885', hills: '#9e9c78', mountain: '#7c7863', snow: '#e3e0d3'
            }
        },
        monochrome: {
            mode: 'fantasy', group: 'Fantasy & Historical',
            label: 'Pure Nib & Sepia Sketch',
            paperBase: '#f5efe2', paperGrain: 'rgba(40, 32, 24, 0.04)',
            deepSea: '#e4ddd0', midSea: '#ebe4d8', shallowSea: '#f0eadf',
            ink: '#1a1612', coastInk: '#120e0b', rippleInk: 'rgba(26, 22, 18, 0.32)',
            riverColor: '#3d362e', roadColor: '#4f463c', labelHalo: 'rgba(245, 239, 226, 0.90)',
            biomes: {
                beach: '#f5efe2', plains: '#f2ebdd', forest: '#eae2d2', jungle: '#e5dccb',
                taiga: '#eae2d2', desert: '#f4ede0', hills: '#e8dfd0', mountain: '#ddd3c2', snow: '#faf7f0'
            }
        },
        midnight: {
            mode: 'fantasy', group: 'Fantasy & Historical',
            label: 'Astral Midnight Atlas',
            paperBase: '#1b2430', paperGrain: 'rgba(180, 205, 230, 0.04)',
            deepSea: '#0f1621', midSea: '#16202e', shallowSea: '#1e2c3e',
            ink: '#e5d4b3', coastInk: '#f0dec0', rippleInk: 'rgba(150, 190, 220, 0.25)',
            riverColor: '#5b8fb9', roadColor: '#c9a363', labelHalo: 'rgba(22, 30, 42, 0.85)',
            biomes: {
                beach: '#3d454d', plains: '#2b3b3d', forest: '#223835', jungle: '#1d3630',
                taiga: '#24353a', desert: '#473e35', hills: '#363b42', mountain: '#484d57', snow: '#95a5b8'
            }
        },
        jade: {
            mode: 'fantasy', group: 'Fantasy & Historical',
            label: 'Imperial Silk & Jade Scroll',
            paperBase: '#f0e9d6', paperGrain: 'rgba(90, 82, 58, 0.05)',
            deepSea: '#8aa69e', midSea: '#a4bdb5', shallowSea: '#c2d4cd',
            ink: '#1e2421', coastInk: '#141a17', rippleInk: 'rgba(30, 46, 40, 0.30)',
            riverColor: '#5c8c85', roadColor: '#a6382b', labelHalo: 'rgba(240, 233, 214, 0.86)',
            biomes: {
                beach: '#dfd4b8', plains: '#c9d1b6', forest: '#8ea889', jungle: '#6d8f72',
                taiga: '#849987', desert: '#d9c598', hills: '#b3b89a', mountain: '#8a8f82', snow: '#f2efe4'
            }
        },
        obsidian: {
            mode: 'fantasy', group: 'Fantasy & Historical',
            label: 'Volcanic & Obsidian Hellscape',
            paperBase: '#1c1415', paperGrain: 'rgba(255, 110, 60, 0.045)',
            deepSea: '#140d0e', midSea: '#241212', shallowSea: '#471a14',
            ink: '#e8d6c3', coastInk: '#ff8a47', rippleInk: 'rgba(255, 102, 51, 0.28)',
            riverColor: '#d94e28', roadColor: '#c99c6b', labelHalo: 'rgba(24, 15, 15, 0.88)',
            biomes: {
                beach: '#3b2824', plains: '#332b29', forest: '#2b2926', jungle: '#382421',
                taiga: '#2f2d2c', desert: '#4a3028', hills: '#423634', mountain: '#544644', snow: '#c4b5ae'
            }
        },

        // --- Technical & Science Fiction ---
        blueprint: {
            mode: 'fantasy', group: 'Technical & Science Fiction',
            label: "Royal Surveyor's Cyanotype",
            paperBase: '#113152', paperGrain: 'rgba(180, 220, 255, 0.05)',
            deepSea: '#0c243d', midSea: '#113052', shallowSea: '#18426e',
            ink: '#e4f1ff', coastInk: '#ffffff', rippleInk: 'rgba(170, 218, 255, 0.35)',
            riverColor: '#7cc6ff', roadColor: '#ffd27d', labelHalo: 'rgba(15, 42, 71, 0.88)',
            biomes: {
                beach: '#2a5a8a', plains: '#1f4d7a', forest: '#1a4269', jungle: '#16395c',
                taiga: '#204870', desert: '#285682', hills: '#265380', mountain: '#326394', snow: '#8cc4f5'
            }
        },
        holotable: {
            mode: 'scifi', group: 'Technical & Science Fiction',
            label: 'Sci-Fi: Orbital Holotable',
            paperBase: '#06111a', paperGrain: 'rgba(0, 240, 255, 0.035)',
            deepSea: '#050e17', midSea: '#081926', shallowSea: '#0d293d',
            ink: '#6ef3ff', coastInk: '#a6f9ff', rippleInk: 'rgba(94, 242, 255, 0.32)',
            riverColor: '#28c7d9', roadColor: '#ffaa3b', labelHalo: 'rgba(5, 14, 23, 0.90)',
            biomes: {
                beach: '#143b4d', plains: '#102e3d', forest: '#0e383b', jungle: '#0d4240',
                taiga: '#133340', desert: '#1b3847', hills: '#163f52', mountain: '#1e5066', snow: '#62b6cc'
            }
        },
        amberterm: {
            mode: 'scifi', group: 'Technical & Science Fiction',
            label: 'Sci-Fi: Retro Amber CRT Terminal',
            paperBase: '#0e0904', paperGrain: 'rgba(255, 170, 40, 0.04)',
            deepSea: '#0b0703', midSea: '#170f06', shallowSea: '#261808',
            ink: '#ffb33b', coastInk: '#ffd480', rippleInk: 'rgba(255, 179, 59, 0.30)',
            riverColor: '#e88b23', roadColor: '#ffe09e', labelHalo: 'rgba(14, 9, 4, 0.90)',
            biomes: {
                beach: '#3b260d', plains: '#2e1e0b', forest: '#261909', jungle: '#33200a',
                taiga: '#2b1b0a', desert: '#472d0f', hills: '#3f280e', mountain: '#543714', snow: '#b87c2c'
            }
        },
        xenoworld: {
            mode: 'scifi', group: 'Technical & Science Fiction',
            label: 'Sci-Fi: Exoplanet Xenobiology',
            paperBase: '#140d21', paperGrain: 'rgba(195, 110, 255, 0.045)',
            deepSea: '#120b24', midSea: '#1f143d', shallowSea: '#2e2159',
            ink: '#e7dcff', coastInk: '#66ffd9', rippleInk: 'rgba(102, 255, 217, 0.28)',
            riverColor: '#45e6c3', roadColor: '#ffb85c', labelHalo: 'rgba(20, 13, 33, 0.88)',
            biomes: {
                beach: '#3b4f6e', plains: '#2f3d59', forest: '#235e5a', jungle: '#1e7562',
                taiga: '#363b69', desert: '#6e3b5c', hills: '#4f3566', mountain: '#67467d', snow: '#bfa6e8'
            }
        },
        synthwave: {
            mode: 'scifi', group: 'Technical & Science Fiction',
            label: 'Sci-Fi: Outrun Neon Grid',
            paperBase: '#11071f', paperGrain: 'rgba(255, 64, 210, 0.045)',
            deepSea: '#0b0417', midSea: '#170a2e', shallowSea: '#27124a',
            ink: '#48f2ff', coastInk: '#ff52d9', rippleInk: 'rgba(255, 82, 217, 0.30)',
            riverColor: '#3de0ff', roadColor: '#ffe14d', labelHalo: 'rgba(17, 7, 31, 0.90)',
            biomes: {
                beach: '#3a1d5c', plains: '#2a1547', forest: '#1e2854', jungle: '#1b355c',
                taiga: '#2c1e54', desert: '#4a1b54', hills: '#3f1e63', mountain: '#56297a', snow: '#b57dff'
            }
        },
        redplanet: {
            mode: 'scifi', group: 'Technical & Science Fiction',
            label: 'Sci-Fi: Terraformed Red Planet',
            paperBase: '#261410', paperGrain: 'rgba(235, 130, 80, 0.05)',
            deepSea: '#182229', midSea: '#23323b', shallowSea: '#324a54',
            ink: '#f2ded0', coastInk: '#f7cbb2', rippleInk: 'rgba(242, 200, 170, 0.26)',
            riverColor: '#4ea3b8', roadColor: '#ffab5e', labelHalo: 'rgba(38, 20, 16, 0.88)',
            biomes: {
                beach: '#874934', plains: '#9c4e33', forest: '#6b5c3e', jungle: '#4f6346',
                taiga: '#6e5246', desert: '#b85c38', hills: '#7d3f2d', mountain: '#5e3229', snow: '#ebe3dc'
            }
        },
        cryomoon: {
            mode: 'scifi', group: 'Technical & Science Fiction',
            label: 'Sci-Fi: Cryo-Moon Subsurface Scan',
            paperBase: '#09141f', paperGrain: 'rgba(175, 235, 255, 0.04)',
            deepSea: '#060e17', midSea: '#0c1c2b', shallowSea: '#163147',
            ink: '#cceeff', coastInk: '#ffffff', rippleInk: 'rgba(180, 235, 255, 0.30)',
            riverColor: '#66d9ff', roadColor: '#ff9e66', labelHalo: 'rgba(9, 20, 31, 0.88)',
            biomes: {
                beach: '#24455e', plains: '#1c364d', forest: '#19404f', jungle: '#174d59',
                taiga: '#223e57', desert: '#2b4761', hills: '#2a4a69', mountain: '#396285', snow: '#9fd8f5'
            }
        }
    };

    Atlas.registerStyle = function (key, styleDef) {
        if (!key || !styleDef) return;
        const base = Atlas.STYLES.vellum;
        Atlas.STYLES[key] = {
            ...base,
            ...styleDef,
            biomes: { ...base.biomes, ...(styleDef.biomes || {}) }
        };
        if (typeof Atlas.populateStyleSelect === 'function') Atlas.populateStyleSelect();
    };

    Atlas.REALM_COLORS = [
        '#b84a39', '#3d708f', '#5f8749', '#a67b2e',
        '#754e82', '#388278', '#b56338', '#4d5b96',
        '#8f3f58', '#687a38', '#428799', '#9c5a75',
        '#4c8c64', '#c27b38', '#5c528f', '#2f786c'
    ];
})(window.Atlas);
