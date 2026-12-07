window.Atlas = window.Atlas || {};

(function (Atlas) {
    'use strict';

    Atlas.MAP_W = 2400;
    Atlas.MAP_H = 1600;

    // Shared runtime state
    Atlas.world = null;
    Atlas.camera = { x: Atlas.MAP_W / 2, y: Atlas.MAP_H / 2, zoom: 0.5 };
    Atlas.selectedEntity = null;
    Atlas.activeTab = 'inspector';
    Atlas.pinMode = false;
    Atlas.el = {};

    // =========================================================================
    // SEEDED PRNG & 2D SIMPLEX NOISE
    // =========================================================================
    Atlas.hashString = function (str) {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return h >>> 0;
    };

    Atlas.createPRNG = function (seedVal) {
        let a = typeof seedVal === 'string' ? Atlas.hashString(seedVal) : (seedVal >>> 0);
        if (a === 0) a = 123456789;
        return function () {
            a |= 0; a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    };

    Atlas.Simplex2D = class Simplex2D {
        constructor(rng) {
            this.F2 = 0.5 * (Math.sqrt(3) - 1);
            this.G2 = (3 - Math.sqrt(3)) / 6;
            this.grad3 = [[1,1],[-1,1],[1,-1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
            const p = new Uint8Array(256);
            for (let i = 0; i < 256; i++) p[i] = i;
            for (let i = 255; i > 0; i--) {
                const j = Math.floor(rng() * (i + 1));
                [p[i], p[j]] = [p[j], p[i]];
            }
            this.perm = new Uint8Array(512);
            this.permMod8 = new Uint8Array(512);
            for (let i = 0; i < 512; i++) {
                this.perm[i] = p[i & 255];
                this.permMod8[i] = this.perm[i] & 7;
            }
        }
        noise(xin, yin) {
            let n0 = 0, n1 = 0, n2 = 0;
            const s = (xin + yin) * this.F2;
            const i = Math.floor(xin + s), j = Math.floor(yin + s);
            const t = (i + j) * this.G2;
            const X0 = i - t, Y0 = j - t;
            const x0 = xin - X0, y0 = yin - Y0;
            const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
            const x1 = x0 - i1 + this.G2, y1 = y0 - j1 + this.G2;
            const x2 = x0 - 1 + 2 * this.G2, y2 = y0 - 1 + 2 * this.G2;
            const ii = i & 255, jj = j & 255;

            let t0 = 0.5 - x0*x0 - y0*y0;
            if (t0 >= 0) {
                const g = this.grad3[this.permMod8[ii + this.perm[jj]]];
                t0 *= t0; n0 = t0 * t0 * (g[0]*x0 + g[1]*y0);
            }
            let t1 = 0.5 - x1*x1 - y1*y1;
            if (t1 >= 0) {
                const g = this.grad3[this.permMod8[ii + i1 + this.perm[jj + j1]]];
                t1 *= t1; n1 = t1 * t1 * (g[0]*x1 + g[1]*y1);
            }
            let t2 = 0.5 - x2*x2 - y2*y2;
            if (t2 >= 0) {
                const g = this.grad3[this.permMod8[ii + 1 + this.perm[jj + 1]]];
                t2 *= t2; n2 = t2 * t2 * (g[0]*x2 + g[1]*y2);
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
    // ARTISTIC STYLES & PALETTES
    // =========================================================================
    Atlas.STYLES = {
        vellum: {
            paperBase: '#efe3c8',
            paperGrain: 'rgba(130, 98, 56, 0.055)',
            deepSea: '#7c9ba6',
            midSea: '#9db7bf',
            shallowSea: '#bdd0cf',
            ink: '#2d2117',
            coastInk: '#241911',
            rippleInk: 'rgba(42, 58, 66, 0.34)',
            riverColor: '#6d99ab',
            roadColor: '#6b472b',
            labelHalo: 'rgba(243, 232, 207, 0.82)',
            biomes: {
                beach: '#e6d3a7',
                plains: '#c6cf9b',
                forest: '#95ad78',
                jungle: '#719660',
                taiga: '#899e81',
                desert: '#dfbe83',
                hills: '#bcae84',
                mountain: '#a39178',
                snow: '#ede8dc'
            }
        },
        aged: {
            paperBase: '#e3cfa9',
            paperGrain: 'rgba(105, 72, 32, 0.08)',
            deepSea: '#a69676',
            midSea: '#b8a888',
            shallowSea: '#ccbc9c',
            ink: '#2b1c10',
            coastInk: '#1f1208',
            rippleInk: 'rgba(43, 28, 16, 0.30)',
            riverColor: '#78684e',
            roadColor: '#59331a',
            labelHalo: 'rgba(227, 207, 169, 0.84)',
            biomes: {
                beach: '#dcc498',
                plains: '#cbb486',
                forest: '#ad9669',
                jungle: '#967f52',
                taiga: '#a38f68',
                desert: '#d7b77e',
                hills: '#b89b6d',
                mountain: '#9c7e54',
                snow: '#e8dcc2'
            }
        },
        monochrome: {
            paperBase: '#f5efe2',
            paperGrain: 'rgba(40, 32, 24, 0.04)',
            deepSea: '#e4ddd0',
            midSea: '#ebe4d8',
            shallowSea: '#f0eadf',
            ink: '#1a1612',
            coastInk: '#120e0b',
            rippleInk: 'rgba(26, 22, 18, 0.32)',
            riverColor: '#3d362e',
            roadColor: '#4f463c',
            labelHalo: 'rgba(245, 239, 226, 0.90)',
            biomes: {
                beach: '#f5efe2',
                plains: '#f2ebdd',
                forest: '#eae2d2',
                jungle: '#e5dccb',
                taiga: '#eae2d2',
                desert: '#f4ede0',
                hills: '#e8dfd0',
                mountain: '#ddd3c2',
                snow: '#faf7f0'
            }
        },
        midnight: {
            paperBase: '#1b2430',
            paperGrain: 'rgba(180, 205, 230, 0.04)',
            deepSea: '#0f1621',
            midSea: '#16202e',
            shallowSea: '#1e2c3e',
            ink: '#e5d4b3',
            coastInk: '#f0dec0',
            rippleInk: 'rgba(150, 190, 220, 0.25)',
            riverColor: '#5b8fb9',
            roadColor: '#c9a363',
            labelHalo: 'rgba(22, 30, 42, 0.85)',
            biomes: {
                beach: '#3d454d',
                plains: '#2b3b3d',
                forest: '#223835',
                jungle: '#1d3630',
                taiga: '#24353a',
                desert: '#473e35',
                hills: '#363b42',
                mountain: '#484d57',
                snow: '#95a5b8'
            }
        }
    };

    Atlas.REALM_COLORS = [
        '#b84a39', '#3d708f', '#5f8749', '#a67b2e', '#754e82',
        '#388278', '#b56338', '#4d5b96', '#8f3f58', '#687a38', '#428799'
    ];
})(window.Atlas);
