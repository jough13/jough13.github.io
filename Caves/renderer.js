// --- START OF FILE renderer.js ---

// ==========================================
// RENDERING ENGINE & VISUAL EFFECTS
// ==========================================

const TWO_PI = Math.PI * 2;
const HALF_PI = Math.PI / 2;

// O(1) Fast-path background colors for natural terrain tiles (avoids redundant Perlin noise calls)
const BASE_BG_COLOR_MAP = Object.freeze({
    '~': '#1e3a8a',
    '🧊': '#93c5fd',
    '≈': '#422006',
    '🍄': '#4a044e',
    '💎c': '#083344',
    '^': '#57534e',
    '❄️': '#e6f0f7',
    '🌲': '#4b5d6c',
    'd': '#2d2d2d',
    'D': '#fde047',
    'F': '#14532d',
    '🌋': '#450a0a',
    '.': '#22c55e',
    '☁️': '#e0f2fe',
    ' ': '#0c4a6e'
});

// Cohesive Winter palette override for Prime Overworld terrain
const WINTER_BG_COLOR_MAP = Object.freeze({
    '~': '#0f294a',
    '🧊': '#93c5fd',
    '≈': '#1e3a4c',
    '🍄': '#3b1d54',
    '💎c': '#0c4a6e',
    '^': '#64748b',
    '❄️': '#e6f0f7',
    '🌲': '#4b5d6c',
    'd': '#334155',
    'D': '#d6c48a',
    'F': '#4b5d6c',
    '🌋': '#450a0a',
    '.': '#dce8f2',
    '☁️': '#e0f2fe',
    ' ': '#0c4a6e'
});

function _getCurrentSeasonSafe() {
    return typeof window.getCurrentSeason === 'function' ? window.getCurrentSeason() : null;
}

function _getBaseBgColor(tileType, isWinterOverworld) {
    if (isWinterOverworld && WINTER_BG_COLOR_MAP[tileType]) {
        return WINTER_BG_COLOR_MAP[tileType];
    }
    return BASE_BG_COLOR_MAP[tileType] || (isWinterOverworld ? '#dce8f2' : '#22c55e');
}

function _safeRoundRect(ctx, x, y, w, h, r) {
    if (ctx.roundRect) {
        ctx.roundRect(x, y, w, h, r);
    } else {
        ctx.rect(x, y, w, h);
    }
}

function updateThemeColors() {
    const style = getComputedStyle(document.documentElement);
    cachedThemeColors = {
        canvasBg: style.getPropertyValue('--canvas-bg').trim() || '#000000',
        mtnBase: style.getPropertyValue('--mtn-base').trim() || '#78716c',
        mtnShadow: style.getPropertyValue('--mtn-shadow').trim() || '#292524',
        mtnCap: style.getPropertyValue('--mtn-cap').trim() || '#f3f4f6'
    };
}

// --- ADVANCED PARTICLE SYSTEM ---
const ParticleSystem = {
    pool: [],
    activeParticles: [],
    MAX_PARTICLES: 1500,

    init: function() {
        for (let i = 0; i < this.MAX_PARTICLES; i++) this.pool.push({ active: false });
    },

    spawn: function(x, y, color, type = 'dust', text = '', size = 2) {
        if (this.pool.length === 0) return;

        const p = this.pool.pop();
        p.active = true;
        p.x = x + 0.5;
        p.y = y + 0.5;
        p.color = color;
        p.type = type;
        p.text = text;
        p.size = size;
        p.life = 1.0;
        p.friction = 1.0;

        if (type === 'text') {
            p.vx = (Math.random() - 0.5) * 0.02;
            p.vy = -0.04;
            p.size = 14;
            p.gravity = -0.0015;
            p.lifeFade = 0.025;
        } else if (type === 'smoke') {
            p.vx = (Math.random() - 0.5) * 0.02;
            p.vy = -0.02 - (Math.random() * 0.02);
            p.gravity = 0;
            p.lifeFade = 0.015;
            p.size = Math.random() * 4 + 2;
        } else if (type === 'sparkle') {
            p.vx = (Math.random() - 0.5) * 0.03;
            p.vy = (Math.random() - 0.5) * 0.03;
            p.gravity = -0.005;
            p.lifeFade = 0.02 + Math.random() * 0.02;
            p.friction = 0.95;
            p.size = Math.random() * 2 + 1;
        } else if (type === 'blood') {
            const angle = Math.random() * TWO_PI;
            const speed = Math.random() * 0.15 + 0.05;
            p.vx = Math.cos(angle) * speed;
            p.vy = Math.sin(angle) * speed - 0.15;
            p.gravity = 0.025;
            p.friction = 0.90;
            p.lifeFade = 0.02 + Math.random() * 0.03;
        } else {
            const angle = Math.random() * TWO_PI;
            const speed = Math.random() * 0.3 + 0.1;
            p.vx = Math.cos(angle) * speed;
            p.vy = Math.sin(angle) * speed;
            p.gravity = 0.01;
            p.friction = 0.85;
            p.lifeFade = 0.03 + Math.random() * 0.04;
        }
        this.activeParticles.push(p);
    },

    createExplosion: function(x, y, color, count = 8) {
        const type = (color === '#ef4444' || color === '#991b1b' || color === '#dc2626') ? 'blood' : 'dust';
        for (let i = 0; i < count; i++) this.spawn(x, y, color, type, '', Math.random() * 4 + 2);
    },

    createFootstep: function(x, y, color, dx, dy, count = 4) {
        for (let i = 0; i < count; i++) {
            if (this.pool.length === 0) return;
            const p = this.pool.pop();
            p.active = true;
            p.x = x + 0.5 + (Math.random() - 0.5) * 0.4;
            p.y = y + 0.5 + (Math.random() - 0.5) * 0.4;
            p.color = color;
            p.type = 'dust';
            p.text = '';
            p.size = Math.random() * 3 + 1;
            p.life = 1.0;

            const spread = 0.8;
            p.vx = (-dx * 0.08) + (Math.random() - 0.5) * spread * 0.1;
            p.vy = (-dy * 0.08) + (Math.random() - 0.5) * spread * 0.1;

            p.gravity = 0;
            p.friction = 0.85;
            p.lifeFade = 0.05 + Math.random() * 0.05;
            this.activeParticles.push(p);
        }
    },

    createFloatingText: function(x, y, text, color) {
        const offsetX = (Math.random() - 0.5) * 0.7;
        const offsetY = (Math.random() - 0.5) * 0.7;
        this.spawn(x + offsetX, y + offsetY, color, 'text', text);
    },

    createLevelUp: function(x, y) {
        this.createFloatingText(x, y, "LEVEL UP!", "#facc15");
        const colors = ['#facc15', '#ef4444', '#3b82f6', '#22c55e', '#a855f7'];
        for (let i = 0; i < 30; i++) {
            const c = colors[Math.floor(Math.random() * colors.length)];
            this.spawn(x, y, c, 'dust', '', Math.random() * 3 + 2);
            if (i % 3 === 0) this.spawn(x, y, c, 'sparkle', '', Math.random() * 2 + 1);
        }
    },

    update: function() {
        if (this.activeParticles.length === 0) return;

        const time = performance.now() / 2000;
        const windX = Math.sin(time) * 0.005;

        for (let i = 0; i < this.activeParticles.length; i++) {
            const p = this.activeParticles[i];

            p.x += p.vx;
            p.y += p.vy;
            p.vx *= p.friction;
            p.vy *= p.friction;

            if (p.gravity) p.vy += p.gravity;
            if (p.type === 'smoke' || p.type === 'text' || p.type === 'sparkle') p.x += windX;

            p.life -= p.lifeFade;

            if (p.life <= 0) {
                p.active = false;
                this.pool.push(p);

                const lastParticle = this.activeParticles[this.activeParticles.length - 1];
                this.activeParticles[i] = lastParticle;
                this.activeParticles.pop();
                i--;
            }
        }
    },

    draw: function(ctx, startX, startY) {
        const len = this.activeParticles.length;
        if (len === 0) return;

        const dpr = window.devicePixelRatio || 1;
        const minX = -TILE_SIZE;
        const maxX = (ctx.canvas.width / dpr) + TILE_SIZE;
        const minY = -TILE_SIZE;
        const maxY = (ctx.canvas.height / dpr) + TILE_SIZE;

        for (let i = 0; i < len; i++) {
            const p = this.activeParticles[i];

            const screenX = Math.trunc((p.x - startX) * TILE_SIZE);
            const screenY = Math.trunc((p.y - startY) * TILE_SIZE);

            if (screenX < minX || screenX > maxX || screenY < minY || screenY > maxY) continue;

            const alpha = p.life > 0 ? p.life : 0;

            if (p.type === 'text') {
                ctx.globalAlpha = alpha;

                const scale = 1 + (Math.sin(p.life * Math.PI) * 0.3);
                ctx.font = `bold ${Math.trunc(p.size * scale)}px monospace`;

                ctx.strokeStyle = 'rgba(0,0,0,0.85)';
                ctx.lineWidth = 3;
                ctx.lineJoin = 'miter';
                ctx.miterLimit = 2;
                ctx.strokeText(p.text, screenX, screenY);

                ctx.fillStyle = p.color;
                ctx.fillText(p.text, screenX, screenY);
                ctx.globalAlpha = 1.0;
            } else if (p.type === 'smoke') {
                ctx.globalAlpha = alpha;
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(screenX, screenY, p.size * p.life, 0, TWO_PI);
                ctx.fill();
                ctx.globalAlpha = 1.0;
            } else if (p.type === 'blood') {
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.fillStyle = p.color;
                const stretchX = Math.max(0.5, Math.abs(p.vx * 20));
                const stretchY = Math.max(0.5, Math.abs(p.vy * 20));
                ctx.translate(screenX, screenY);
                ctx.rotate(Math.atan2(p.vy, p.vx));
                ctx.fillRect(-p.size, -p.size / 2, p.size + stretchX, (p.size + stretchY) / 2);
                ctx.restore();
            } else if (p.type === 'sparkle') {
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = alpha * Math.abs(Math.sin(p.life * 15));
                ctx.fillStyle = p.color;
                ctx.fillRect(screenX, screenY, p.size, p.size);
                ctx.globalCompositeOperation = 'source-over';
                ctx.globalAlpha = 1.0;
            } else {
                ctx.save();
                ctx.globalAlpha = alpha;
                ctx.fillStyle = p.color;
                const currentSize = Math.max(0.5, p.size * p.life);
                ctx.translate(screenX, screenY);
                ctx.rotate(p.vx * 10);
                ctx.fillRect(-currentSize / 2, -currentSize / 2, currentSize, currentSize);
                ctx.restore();
            }
        }
    }
};

ParticleSystem.init();

const TileRenderer = {
    getPseudoRandom: (x, y) => {
        return Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
    },

    drawBase: (ctx, x, y, color) => {
        ctx.fillStyle = color;
        ctx.fillRect(Math.trunc(x * TILE_SIZE - 0.5), Math.trunc(y * TILE_SIZE - 0.5), TILE_SIZE + 1, TILE_SIZE + 1);
    },

    drawGrassTuft: (ctx, x, y, color) => {
        const tx = Math.trunc(x * TILE_SIZE);
        const ty = Math.trunc(y * TILE_SIZE);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tx + 4, ty + 16); ctx.lineTo(tx + 4, ty + 10);
        ctx.moveTo(tx + 8, ty + 16); ctx.lineTo(tx + 8, ty + 8);
        ctx.moveTo(tx + 12, ty + 16); ctx.lineTo(tx + 12, ty + 11);
        ctx.stroke();
    },

    drawFlower: (ctx, x, y, seedX, seedY) => {
        const tx = Math.trunc(x * TILE_SIZE);
        const ty = Math.trunc(y * TILE_SIZE);
        ctx.strokeStyle = '#166534';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(tx + 10, ty + 16); ctx.lineTo(tx + 10, ty + 8); ctx.stroke();
        ctx.fillStyle = (seedX + seedY) % 2 === 0 ? '#f472b6' : '#facc15';
        ctx.beginPath(); ctx.arc(tx + 10, ty + 8, 2.5, 0, TWO_PI); ctx.fill();
    },

    drawPebble: (ctx, x, y, color, seedX, seedY) => {
        const tx = Math.trunc(x * TILE_SIZE + (Math.abs(seedX) * 3 % 10) + 2);
        const ty = Math.trunc(y * TILE_SIZE + (Math.abs(seedY) * 7 % 10) + 5);
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(tx, ty, 2, 0, TWO_PI); ctx.fill();
    },

    drawBone: (ctx, x, y) => {
        const tx = Math.trunc(x * TILE_SIZE + 10);
        const ty = Math.trunc(y * TILE_SIZE + 10);
        ctx.strokeStyle = '#d4d4d8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx - 3, ty - 3); ctx.lineTo(tx + 3, ty + 3);
        ctx.moveTo(tx + 3, ty - 3); ctx.lineTo(tx - 3, ty + 3);
        ctx.stroke();
    },

    // Procedural Snowdrift (used for '❄️' tiles AND Winter plains blending)
    drawSnow: (ctx, x, y, mapX, mapY, baseColor) => {
        // Low-frequency Perlin drift shading so snowbanks flow naturally across neighboring tiles
        const driftNoise = typeof elevationNoise !== 'undefined' ? elevationNoise.noise(mapX / 10 + 400, mapY / 10 + 400) : 0.5;
        let tone = baseColor || '#e2edf5';
        if (driftNoise > 0.62) tone = '#eef5fb';
        else if (driftNoise < 0.38) tone = '#cfe0ee';

        TileRenderer.drawBase(ctx, x, y, tone);

        const rand = TileRenderer.getPseudoRandom(mapX, mapY);
        const tx = Math.trunc(x * TILE_SIZE);
        const ty = Math.trunc(y * TILE_SIZE);
        const s = TILE_SIZE;

        if (rand < 0.22) {
            // Soft wind-swept snowdrift ridge
            const ry = ty + Math.trunc(s * (0.4 + rand));
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(tx + 2, ry);
            ctx.quadraticCurveTo(tx + s * 0.5, ry - 3, tx + s - 2, ry);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(tx + 3, ry + 1.5);
            ctx.quadraticCurveTo(tx + s * 0.5, ry - 1.5, tx + s - 3, ry + 1.5);
            ctx.stroke();
        } else if (rand > 0.92) {
            // Delicate frost crystal glint
            const gx = tx + Math.trunc(s * 0.3 + ((rand * 100) % (s * 0.4)));
            const gy = ty + Math.trunc(s * 0.3 + ((rand * 73) % (s * 0.4)));
            ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.fillRect(gx - 1, gy, 3, 1);
            ctx.fillRect(gx, gy - 1, 1, 3);
        }
    },

    // Procedural Glazed Ice (replaces raw '🧊' emoji)
    drawIce: (ctx, x, y, mapX, mapY) => {
        const iceNoise = typeof moistureNoise !== 'undefined' ? moistureNoise.noise(mapX / 8 + 700, mapY / 8 + 700) : 0.5;
        const base = iceNoise > 0.55 ? '#a5d8ff' : '#93c5fd';
        TileRenderer.drawBase(ctx, x, y, base);

        const rand = TileRenderer.getPseudoRandom(mapX, mapY);
        const tx = Math.trunc(x * TILE_SIZE);
        const ty = Math.trunc(y * TILE_SIZE);
        const s = TILE_SIZE;

        // Subtle frost sheen patch
        if (iceNoise > 0.62) {
            ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
            ctx.fillRect(tx + 1, ty + 1, Math.trunc(s * 0.55), Math.trunc(s * 0.4));
        }

        // Diagonal glossy ice reflection streaks
        if (rand < 0.45) {
            ctx.strokeStyle = 'rgba(240, 249, 255, 0.7)';
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(tx + 3, ty + Math.trunc(s * 0.65));
            ctx.lineTo(tx + Math.trunc(s * 0.65), ty + 3);
            if (rand < 0.2) {
                ctx.moveTo(tx + Math.trunc(s * 0.45), ty + s - 3);
                ctx.lineTo(tx + s - 3, ty + Math.trunc(s * 0.45));
            }
            ctx.stroke();
        }

        // Occasional delicate ice fracture line
        if (rand > 0.78) {
            ctx.strokeStyle = 'rgba(30, 58, 138, 0.28)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(tx + 2, ty + Math.trunc(s * 0.3));
            ctx.lineTo(tx + Math.trunc(s * 0.5), ty + Math.trunc(s * 0.55));
            ctx.lineTo(tx + s - 3, ty + Math.trunc(s * 0.45));
            ctx.stroke();
        }
    },

    drawFungal: (ctx, x, y, mapX, mapY, baseColor) => {
        TileRenderer.drawBase(ctx, x, y, baseColor);
        const seed = Math.sin(mapX * 12.9898 + mapY * 78.233) * 43758.5453;
        const rand = seed - Math.floor(seed);

        const tx = x * TILE_SIZE;
        const ty = y * TILE_SIZE;

        const count = rand > 0.5 ? 2 : 1;
        for (let i = 0; i < count; i++) {
            const ox = Math.trunc(tx + 4 + (rand * 8) + (i * 6));
            const oy = Math.trunc(ty + 10 + (rand * 6) - (i * 4));

            ctx.fillStyle = '#f3f4f6';
            ctx.fillRect(ox + 2, oy, 2, 6);

            ctx.fillStyle = rand > 0.8 ? '#f0abfc' : '#d946ef';
            ctx.beginPath();
            ctx.arc(ox + 3, oy, 4, Math.PI, TWO_PI);
            ctx.fill();

            ctx.fillStyle = 'rgba(217, 70, 239, 0.2)';
            ctx.beginPath();
            ctx.arc(ox + 3, oy, 8, 0, TWO_PI);
            ctx.fill();
        }
    },

    drawPath: (ctx, x, y, mapX, mapY, baseColor) => {
        TileRenderer.drawBase(ctx, x, y, baseColor);
        const seed = Math.sin(mapX * 12.9898 + mapY * 78.233) * 43758.5453;
        const rand = seed - Math.floor(seed);

        const tx = Math.trunc(x * TILE_SIZE);
        const ty = Math.trunc(y * TILE_SIZE);

        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        if (rand > 0.1) ctx.fillRect(tx + 2, ty + 2, 6, 4);
        if (rand > 0.4) ctx.fillRect(tx + 10, ty + 8, 8, 5);
        if (rand > 0.7) ctx.fillRect(tx + 4, ty + 14, 5, 4);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        if (rand < 0.3) ctx.fillRect(tx + 12, ty + 2, 5, 5);
        if (rand > 0.3 && rand < 0.6) ctx.fillRect(tx + 2, ty + 8, 5, 4);
    },

    drawCrystal: (ctx, x, y, mapX, mapY, baseColor) => {
        TileRenderer.drawBase(ctx, x, y, baseColor);
        const seed = Math.sin(mapX * 12.9898 + mapY * 78.233) * 43758.5453;
        const rand = seed - Math.floor(seed);

        const tx = Math.trunc(x * TILE_SIZE);
        const ty = Math.trunc(y * TILE_SIZE);

        ctx.fillStyle = 'rgba(34, 211, 238, 0.2)';
        ctx.beginPath();
        ctx.arc(tx + TILE_SIZE / 2, ty + TILE_SIZE / 2, 10 + (rand * 2), 0, TWO_PI);
        ctx.fill();

        ctx.fillStyle = '#06b6d4';
        ctx.beginPath();
        ctx.moveTo(tx + 10, ty + 18);
        ctx.lineTo(tx + 6, ty + 10);
        ctx.lineTo(tx + 10, ty + 2);
        ctx.lineTo(tx + 14, ty + 10);
        ctx.fill();

        ctx.fillStyle = '#67e8f9';
        ctx.beginPath();
        ctx.moveTo(tx + 10, ty + 18);
        ctx.lineTo(tx + 6, ty + 10);
        ctx.lineTo(tx + 10, ty + 2);
        ctx.fill();
    },

    drawSwamp: (ctx, x, y, mapX, mapY, baseColor, accentColor) => {
        TileRenderer.drawBase(ctx, x, y, baseColor);

        const seed = Math.sin(mapX * 12.9898 + mapY * 78.233) * 43758.5453;
        const rand = seed - Math.floor(seed);
        const tx = Math.trunc(x * TILE_SIZE);
        const ty = Math.trunc(y * TILE_SIZE);

        ctx.fillStyle = accentColor;
        if (rand > 0.6) ctx.fillRect(tx + 3, ty + 6, 8, 2);
        if (rand < 0.4) ctx.fillRect(tx + 10, ty + 14, 6, 2);
        if (rand > 0.9) {
            ctx.beginPath();
            ctx.arc(tx + 15, ty + 5, 1.5, 0, TWO_PI);
            ctx.fill();
        }
    },

    drawForest: (ctx, x, y, mapX, mapY, baseColor, now = 0, isWinter = false) => {
        TileRenderer.drawBase(ctx, x, y, baseColor);

        const seed = Math.sin(mapX * 12.9898 + mapY * 78.233) * 43758.5453;
        const rand = seed - Math.floor(seed);

        // Subtle snow-dusted forest floor patches in Winter
        if (isWinter && rand > 0.45) {
            ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
            ctx.fillRect(Math.trunc(x * TILE_SIZE + 2), Math.trunc(y * TILE_SIZE + TILE_SIZE * 0.6), Math.trunc(TILE_SIZE * 0.65), Math.trunc(TILE_SIZE * 0.3));
        }

        const treeCount = rand > 0.7 ? 2 : 1;
        const time = (now || performance.now()) / 1500;
        const windSway = Math.sin(time + mapX * 0.1 + mapY * 0.1) * 1.5;

        for (let i = 0; i < treeCount; i++) {
            const offsetX = (i === 0) ? (TILE_SIZE / 2) : (TILE_SIZE / 2) + ((rand - 0.5) * 10);
            const offsetY = (i === 0) ? (TILE_SIZE) : (TILE_SIZE) - (rand * 5);

            const tx = (x * TILE_SIZE) + offsetX;
            const ty = (y * TILE_SIZE) + offsetY;

            const height = (TILE_SIZE * 0.8) + (rand * (TILE_SIZE * 0.4)) - (i * 5);
            const width = height * 0.6;

            ctx.fillStyle = isWinter ? 'rgba(15, 23, 42, 0.32)' : 'rgba(0,0,0,0.2)';
            ctx.beginPath();
            ctx.ellipse(tx, ty, width * 0.4, width * 0.2, 0, 0, TWO_PI);
            ctx.fill();

            ctx.fillStyle = isWinter ? '#3b2416' : '#451a03';
            ctx.fillRect(tx - 2, ty - (height * 0.2), 4, height * 0.2);

            let treeColor;
            if (isWinter) {
                // Cool wintry pine tones
                treeColor = (mapX + mapY) % 2 === 0 ? '#1b4332' : '#1e3a3a';
            } else {
                treeColor = (rand > 0.95) ? '#b45309' : ((mapX + mapY) % 2 === 0 ? '#166534' : '#15803d');
            }

            const tipX = tx + windSway;
            const tipY = ty - height;
            const baseY = ty - (height * 0.2);

            ctx.fillStyle = treeColor;
            ctx.beginPath();
            ctx.moveTo(tipX, tipY);
            ctx.lineTo(tx + (width / 2), baseY);
            ctx.lineTo(tx - (width / 2), baseY);
            ctx.fill();

            // Shaded right half of canopy
            ctx.fillStyle = 'rgba(0,0,0,0.18)';
            ctx.beginPath();
            ctx.moveTo(tipX, tipY);
            ctx.lineTo(tx + (width / 2), baseY);
            ctx.lineTo(tx, baseY);
            ctx.fill();

            // Crisp draped snow-cap on winter evergreens
            if (isWinter) {
                const capRatio = 0.42;
                const capY = tipY + (baseY - tipY) * capRatio;
                const capHalfW = (width / 2) * capRatio;
                const capCenterX = tipX + (tx - tipX) * capRatio;

                ctx.fillStyle = '#f1f5f9';
                ctx.beginPath();
                ctx.moveTo(tipX, tipY);
                ctx.lineTo(capCenterX + capHalfW, capY);
                ctx.lineTo(capCenterX + capHalfW * 0.35, capY - 1.5);
                ctx.lineTo(capCenterX, capY + 1.2);
                ctx.lineTo(capCenterX - capHalfW * 0.35, capY - 1.5);
                ctx.lineTo(capCenterX - capHalfW, capY);
                ctx.closePath();
                ctx.fill();

                // Soft cool shadow on the right slope of the snow cap
                ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
                ctx.beginPath();
                ctx.moveTo(tipX, tipY);
                ctx.lineTo(capCenterX + capHalfW, capY);
                ctx.lineTo(capCenterX, capY + 1.2);
                ctx.closePath();
                ctx.fill();
            }
        }
    },

    drawMountain: (ctx, x, y, mapX, mapY, baseColor, isCave = false, isWinter = false) => {
        const seed = Math.sin(mapX * 12.9898 + mapY * 78.233) * 43758.5453;
        const rand = seed - Math.floor(seed);

        const tx = Math.trunc(x * TILE_SIZE);
        const ty = Math.trunc(y * TILE_SIZE);

        TileRenderer.drawBase(ctx, x, y, baseColor);

        if (rand > 0.85 && !isCave) {
            ctx.fillStyle = isWinter ? '#cbd5e1' : '#44403c';
            ctx.beginPath();
            ctx.arc(tx + (TILE_SIZE * 0.3) + (rand * 5), ty + (TILE_SIZE * 0.3) + (rand * 5), 1.5, 0, TWO_PI);
            ctx.fill();
            return;
        }

        const litColor = isWinter ? '#64748b' : (cachedThemeColors.mtnBase || '#78716c');
        const shadowColor = isWinter ? '#334155' : (cachedThemeColors.mtnShadow || '#292524');
        const capColor = isWinter ? '#f8fafc' : (cachedThemeColors.mtnCap || '#f3f4f6');

        // Zero-allocation faceted peaks
        const drawPeak = (offsetX, offsetY, scaleW, scaleH) => {
            const jitterX = (rand - 0.5) * 4;
            const peakX = Math.trunc(tx + (TILE_SIZE / 2) + offsetX + jitterX);
            const peakY = Math.trunc(ty + (TILE_SIZE * 0.1) + offsetY);
            const width = TILE_SIZE * scaleW;
            const height = TILE_SIZE * scaleH;
            const baseLeft = Math.trunc(peakX - (width / 2));
            const baseRight = Math.trunc(peakX + (width / 2));
            const baseBottom = Math.trunc(ty + TILE_SIZE);

            ctx.fillStyle = shadowColor;
            ctx.beginPath();
            ctx.moveTo(peakX, peakY);
            ctx.lineTo(baseRight, baseBottom);
            ctx.lineTo(peakX, baseBottom);
            ctx.fill();

            ctx.fillStyle = litColor;
            ctx.beginPath();
            ctx.moveTo(peakX, peakY);
            ctx.lineTo(peakX, baseBottom);
            ctx.lineTo(baseLeft, baseBottom);
            ctx.fill();

            if (isWinter || scaleH > 0.85) {
                const capDepth = isWinter ? 0.42 : 0.25;
                const capWidth = isWinter ? 0.30 : 0.20;
                const snowLine = Math.trunc(peakY + (height * capDepth));
                ctx.fillStyle = capColor;
                ctx.beginPath();
                ctx.moveTo(peakX, peakY);
                ctx.lineTo(Math.trunc(peakX + (width * capWidth)), snowLine + 2);
                ctx.lineTo(peakX, snowLine - 1);
                ctx.lineTo(Math.trunc(peakX - (width * capWidth)), snowLine + 2);
                ctx.fill();
            }
        };

        if (rand < 0.45) {
            drawPeak(0, 0, 1.2, 1.0);
        } else if (rand < 0.75) {
            const side = (rand < 0.60) ? -1 : 1;
            drawPeak(side * 5, 4, 0.7, 0.6);
            drawPeak(0, 0, 1.1, 1.0);
        } else {
            drawPeak(-3, 3, 0.7, 0.8);
            drawPeak(4, 5, 0.6, 0.6);
        }
    },

    drawPlains: (ctx, x, y, mapX, mapY, baseColor, accentColor, isWinter = false) => {
        if (isWinter) {
            // Cohesive snow-covered winter meadow with organic drifts & occasional frosted grass
            TileRenderer.drawSnow(ctx, x, y, mapX, mapY, baseColor);
            const rand = TileRenderer.getPseudoRandom(mapX, mapY);
            if (rand >= 0.22 && rand < 0.32) {
                TileRenderer.drawGrassTuft(ctx, x, y, '#7c93a6');
            } else if (rand >= 0.32 && rand < 0.36) {
                TileRenderer.drawPebble(ctx, x, y, '#94a3b8', mapX, mapY);
            }
            return;
        }

        TileRenderer.drawBase(ctx, x, y, baseColor);
        const rand = TileRenderer.getPseudoRandom(mapX, mapY);

        if (rand < 0.02) {
            TileRenderer.drawFlower(ctx, x, y, mapX, mapY);
        } else if (rand < 0.25) {
            TileRenderer.drawGrassTuft(ctx, x, y, accentColor);
        } else if ((mapX * 123 + mapY * 456) % 7 === 0) {
            ctx.strokeStyle = accentColor;
            ctx.lineWidth = 1;
            const tx = Math.trunc(x * TILE_SIZE + TILE_SIZE / 2);
            const ty = Math.trunc(y * TILE_SIZE + TILE_SIZE / 2);
            ctx.beginPath(); ctx.moveTo(tx - 2, ty + 2); ctx.lineTo(tx, ty - 2); ctx.lineTo(tx + 2, ty + 2); ctx.stroke();
        }
    },

    drawDeadlands: (ctx, x, y, mapX, mapY, baseColor, isWinter = false) => {
        TileRenderer.drawBase(ctx, x, y, baseColor);
        const rand = TileRenderer.getPseudoRandom(mapX, mapY);
        if (rand < 0.03) TileRenderer.drawBone(ctx, x, y);
        else if (rand < 0.15) TileRenderer.drawPebble(ctx, x, y, isWinter ? '#94a3b8' : '#52525b', mapX, mapY);
        else if (isWinter && rand > 0.78) {
            // Frost-dusted ash patches
            const tx = Math.trunc(x * TILE_SIZE);
            const ty = Math.trunc(y * TILE_SIZE);
            ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
            ctx.fillRect(tx + 3, ty + 4, Math.trunc(TILE_SIZE * 0.5), 2);
        }
    },

    drawDesert: (ctx, x, y, mapX, mapY, baseColor, isWinter = false) => {
        TileRenderer.drawBase(ctx, x, y, baseColor);
        const rand = TileRenderer.getPseudoRandom(mapX, mapY);
        if (rand > 0.7) {
            const tx = Math.trunc(x * TILE_SIZE);
            const ty = Math.trunc(y * TILE_SIZE);
            ctx.strokeStyle = isWinter ? '#b89f5d' : '#d97706';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(tx + 4, ty + 10); ctx.lineTo(tx + 16, ty + 10); ctx.stroke();
        }
    },

    drawWater: (ctx, x, y, mapX, mapY, baseColor, accentColor, isDeep = false, now = 0) => {
        TileRenderer.drawBase(ctx, x, y, baseColor);

        const tx = Math.trunc(x * TILE_SIZE);
        const ty = Math.trunc(y * TILE_SIZE);

        const time = (now || performance.now()) / (isDeep ? 2500 : 1500);

        const wavePhase1 = time + (Math.sin(mapX * 0.2) + Math.cos(mapY * 0.2));
        const wavePhase2 = time * 1.5 + (Math.sin(mapX * 0.3) - Math.cos(mapY * 0.3));

        ctx.strokeStyle = accentColor;

        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const yOffset1 = Math.sin(wavePhase1) * (isDeep ? 4 : 2);
        ctx.moveTo(tx + 2, ty + TILE_SIZE / 2 + yOffset1);
        ctx.bezierCurveTo(tx + 8, ty + TILE_SIZE / 2 + yOffset1 - 2, tx + 12, ty + TILE_SIZE / 2 + yOffset1 + 2, tx + TILE_SIZE - 2, ty + TILE_SIZE / 2 + yOffset1);
        ctx.stroke();

        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const yOffset2 = Math.cos(wavePhase2) * 2 + 4;
        ctx.moveTo(tx + 4, ty + TILE_SIZE / 2 + yOffset2);
        ctx.bezierCurveTo(tx + 10, ty + TILE_SIZE / 2 + yOffset2 + 2, tx + 14, ty + TILE_SIZE / 2 + yOffset2 - 2, tx + TILE_SIZE - 4, ty + TILE_SIZE / 2 + yOffset2);
        ctx.stroke();
        ctx.globalAlpha = 1.0;

        const seed = Math.sin(mapX * 12.98 + mapY * 78.23);
        if (seed > 0.8) {
            const glintAlpha = (Math.sin(time * 5 + mapX) + 1) / 2;
            ctx.fillStyle = `rgba(255, 255, 255, ${glintAlpha * 0.6})`;
            ctx.fillRect(Math.trunc(tx + (seed * 10 % TILE_SIZE)), Math.trunc(ty + (seed * 20 % TILE_SIZE)), 2, 2);
        }
    },

    drawFire: (ctx, x, y, baseColor, mapX, mapY, now = 0) => {
        TileRenderer.drawBase(ctx, x, y, baseColor || '#451a03');

        const tx = Math.trunc(x * TILE_SIZE + TILE_SIZE / 2);
        const ty = Math.trunc(y * TILE_SIZE + TILE_SIZE - 2);
        const flicker = Math.sin((now || performance.now()) / 100) * 3;

        ctx.fillStyle = 'rgba(249, 115, 22, 0.4)';
        ctx.beginPath(); ctx.arc(tx, ty - 4, 8 + (flicker * 0.5), 0, TWO_PI); ctx.fill();

        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(tx, ty - 4, 4 + (flicker * 0.2), 0, TWO_PI); ctx.fill();

        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(tx, ty - 4, 2 + (flicker * 0.1), 0, TWO_PI); ctx.fill();

        if (Math.random() < 0.05 && typeof mapX !== 'undefined') {
            ParticleSystem.spawn(mapX, mapY - 0.2, 'rgba(156, 163, 175, 0.4)', 'smoke');
        }
    },

    drawVoid: (ctx, x, y, mapX, mapY, now = 0) => {
        TileRenderer.drawBase(ctx, x, y, '#000');
        const tx = Math.trunc(x * TILE_SIZE + TILE_SIZE / 2);
        const ty = Math.trunc(y * TILE_SIZE + TILE_SIZE / 2);

        const t = now || performance.now();
        const pulse = Math.sin(t / 300);
        const size = 6 + (pulse * 2);

        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate((t / 500) + (mapX * 0.1));

        ctx.fillStyle = 'rgba(168, 85, 247, 0.4)';
        ctx.beginPath(); ctx.arc(0, 0, size + 4, 0, TWO_PI); ctx.fill();

        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, size, 0, TWO_PI); ctx.stroke();

        ctx.fillStyle = '#581c87';
        ctx.beginPath(); ctx.arc(0, 0, size / 2, 0, TWO_PI); ctx.fill();

        ctx.restore();
    },

    drawWall: (ctx, x, y, baseColor, accentColor, style = 'rough') => {
        const tx = Math.trunc(x * TILE_SIZE);
        const ty = Math.trunc(y * TILE_SIZE);

        TileRenderer.drawBase(ctx, x, y, baseColor);
        ctx.fillStyle = accentColor;

        if (style === 'brick') {
            const brickH = Math.trunc(TILE_SIZE / 4);
            ctx.fillRect(tx, ty, TILE_SIZE, 1);
            ctx.fillRect(tx + Math.trunc(TILE_SIZE / 2), ty, 1, brickH);
            ctx.fillRect(tx, ty + brickH, TILE_SIZE, 1);
            ctx.fillRect(tx + Math.trunc(TILE_SIZE / 4), ty + brickH, 1, brickH);
            ctx.fillRect(tx + Math.trunc(TILE_SIZE * 0.75), ty + brickH, 1, brickH);
            ctx.fillRect(tx, ty + (brickH * 2), TILE_SIZE, 1);
            ctx.fillRect(tx + Math.trunc(TILE_SIZE / 2), ty + (brickH * 2), 1, brickH);
        } else {
            const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
            const rand = seed - Math.floor(seed);

            ctx.fillRect(tx + Math.trunc(rand * 10), ty + Math.trunc(rand * 5), 4, 4);
            ctx.fillRect(tx + Math.trunc((1 - rand) * 10), ty + Math.trunc((1 - rand) * 10) + 5, 3, 3);

            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.fillRect(tx, ty + TILE_SIZE - 2, TILE_SIZE, 2);
        }
    },

    drawTelegraph: (ctx, x, y, now = 0) => {
        const tx = Math.trunc(x * TILE_SIZE);
        const ty = Math.trunc(y * TILE_SIZE);

        const pulse = (Math.sin((now || performance.now()) / 100) + 1) / 2;
        const alpha = 0.2 + (pulse * 0.2);

        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);

        ctx.globalAlpha = 1.0;
        ctx.strokeStyle = `rgba(239, 68, 68, ${0.5 + pulse * 0.5})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(tx, ty, TILE_SIZE, TILE_SIZE);

        ctx.beginPath();
        ctx.moveTo(tx + 4, ty + 4); ctx.lineTo(tx + TILE_SIZE - 4, ty + TILE_SIZE - 4);
        ctx.moveTo(tx + TILE_SIZE - 4, ty + 4); ctx.lineTo(tx + 4, ty + TILE_SIZE - 4);
        ctx.stroke();

        ctx.globalAlpha = 1.0;
    },

    drawHealthBar: (ctx, x, y, current, max) => {
        const safeMax = (typeof max === 'number' && !isNaN(max) && max > 0) ? max : 1;
        const safeCurrent = (typeof current === 'number' && !isNaN(current)) ? current : 0;

        if (safeMax <= 0 || safeCurrent >= safeMax || safeCurrent <= 0) return;

        const percent = Math.max(0, safeCurrent / safeMax);
        const tx = Math.trunc(x * TILE_SIZE);
        const ty = Math.trunc(y * TILE_SIZE);

        const barWidth = TILE_SIZE - 2;
        const barHeight = 4;
        const yOffset = TILE_SIZE - barHeight - 1;

        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.beginPath(); _safeRoundRect(ctx, tx + 2, ty + yOffset + 1, barWidth, barHeight, 2); ctx.fill();

        ctx.fillStyle = '#111827';
        ctx.beginPath(); _safeRoundRect(ctx, tx + 1, ty + yOffset, barWidth, barHeight, 2); ctx.fill();

        let fillColor = '#22c55e';
        if (percent < 0.25) fillColor = '#ef4444';
        else if (percent < 0.5) fillColor = '#eab308';

        const fillW = (barWidth - 1) * percent;
        ctx.fillStyle = fillColor;
        ctx.beginPath();
        _safeRoundRect(ctx, tx + 1.5, ty + yOffset + 0.5, fillW, barHeight - 1, 2);
        ctx.fill();

        // Top specular highlight without gradient allocation
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(tx + 2, ty + yOffset + 0.5, Math.max(0, fillW - 1), 1);

        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1;
        ctx.beginPath(); _safeRoundRect(ctx, tx + 1, ty + yOffset, barWidth, barHeight, 2); ctx.stroke();
    },

    drawShadow: (ctx, x, y) => {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.beginPath();
        ctx.ellipse(Math.trunc(x * TILE_SIZE + TILE_SIZE / 2), Math.trunc(y * TILE_SIZE + TILE_SIZE - 3), TILE_SIZE / 3, TILE_SIZE / 6, 0, 0, TWO_PI);
        ctx.fill();
    }
};

let _cachedGradient = null;
let _cachedGradientParams = "";

function renderTerrainCache(startX, startY) {
    const padSize = TILE_SIZE * 2;
    const halfTile = TILE_SIZE / 2;
    const paddedWidth = (VIEWPORT_WIDTH + 4) * TILE_SIZE;
    const paddedHeight = (VIEWPORT_HEIGHT + 4) * TILE_SIZE;
    const now = performance.now();

    terrainCtx.clearRect(0, 0, paddedWidth, paddedHeight);

    if (!cachedThemeColors.canvasBg) updateThemeColors();
    const { canvasBg } = cachedThemeColors;

    terrainCtx.fillStyle = canvasBg;
    terrainCtx.fillRect(0, 0, paddedWidth, paddedHeight);

    gameState.visibleAnimatedTiles = [];

    terrainCtx.save();
    terrainCtx.translate(padSize, padSize);

    let currentCaveThemeObj = null;
    let currentCastleMap = null;
    let currentCaveMap = null;
    const activeMapMode = gameState.mapMode;

    const currentSeason = _getCurrentSeasonSafe();
    const isWinter = currentSeason === 'Winter';
    const isPrimeRealm = !gameState.currentRealm || gameState.currentRealm === 0;
    const isWinterOverworld = isWinter && activeMapMode === 'overworld' && isPrimeRealm;

    if (activeMapMode === 'dungeon') {
        currentCaveThemeObj = typeof CAVE_THEMES !== 'undefined' ? (CAVE_THEMES[gameState.currentCaveTheme] || CAVE_THEMES.ROCK) : { colors: { floor: '#000', wall: '#333' }, wall: '▓', floor: '.' };
        if (!currentCaveThemeObj.colors) {
            currentCaveThemeObj.colors = { floor: '#000', wall: '#333' };
        }
        currentCaveMap = typeof chunkManager !== 'undefined' ? chunkManager.caveMaps[gameState.currentCaveId] : null;
    } else if (activeMapMode === 'castle') {
        currentCastleMap = typeof chunkManager !== 'undefined' ? chunkManager.castleMaps[gameState.currentCastleId] : null;
    }

    const isWideCharCheck = typeof isWideChar === 'function' ? isWideChar : (c) => /\p{Extended_Pictographic}/u.test(c);
    const realmOffset = (typeof gameState !== 'undefined' && gameState.currentRealm) ? gameState.currentRealm * 100 : 0;
    const mutators = (typeof gameState !== 'undefined' && gameState.realmMutators) ? gameState.realmMutators : [];
    const hasLavaOceans = mutators.includes('lava_oceans');
    const hasOvergrown = mutators.includes('overgrown');
    const hasFrozenWastes = mutators.includes('frozen_wastes');
    const hasCrystalline = mutators.includes('crystalline');

    for (let y = -2; y <= VIEWPORT_HEIGHT + 2; y++) {
        for (let x = -2; x <= VIEWPORT_WIDTH + 2; x++) {
            const mapX = startX + x;
            const mapY = startY + y;

            let tile;
            let fgChar = null;
            let fgColor = '#FFFFFF';
            let bgColor = null;

            if (activeMapMode === 'dungeon') {
                tile = (currentCaveMap && currentCaveMap[mapY] && currentCaveMap[mapY][mapX]) ? currentCaveMap[mapY][mapX] : ' ';
                bgColor = currentCaveThemeObj.colors.floor;

                if (tile === currentCaveThemeObj.wall) {
                    TileRenderer.drawWall(terrainCtx, x, y, currentCaveThemeObj.colors.wall, 'rgba(0,0,0,0.2)', 'rough');
                } else if (tile === currentCaveThemeObj.floor) {
                    TileRenderer.drawBase(terrainCtx, x, y, bgColor);
                } else if (tile === '🧊') {
                    TileRenderer.drawIce(terrainCtx, x, y, mapX, mapY);
                } else if (tile === '❄️') {
                    TileRenderer.drawSnow(terrainCtx, x, y, mapX, mapY, '#e6f0f7');
                } else {
                    TileRenderer.drawBase(terrainCtx, x, y, bgColor);
                    fgChar = tile;
                }
            } else if (activeMapMode === 'castle') {
                tile = (currentCastleMap && currentCastleMap[mapY] && currentCastleMap[mapY][mapX]) ? currentCastleMap[mapY][mapX] : ' ';
                bgColor = '#44403c';

                if (tile === '▓' || tile === '▒') {
                    TileRenderer.drawWall(terrainCtx, x, y, '#78350f', '#451a03', 'brick');
                } else if (tile === 'F') {
                    TileRenderer.drawForest(terrainCtx, x, y, mapX, mapY, isWinter ? '#4b5d6c' : '#14532d', now, isWinter);
                } else if (tile === '🌲') {
                    TileRenderer.drawForest(terrainCtx, x, y, mapX, mapY, '#4b5d6c', now, true);
                } else if (tile === '🧊') {
                    TileRenderer.drawIce(terrainCtx, x, y, mapX, mapY);
                } else if (tile === '❄️') {
                    TileRenderer.drawSnow(terrainCtx, x, y, mapX, mapY, '#e6f0f7');
                } else if (tile === '=') {
                    TileRenderer.drawBase(terrainCtx, x, y, '#78350f');
                } else if (tile === '.') {
                    TileRenderer.drawBase(terrainCtx, x, y, bgColor);
                } else {
                    TileRenderer.drawBase(terrainCtx, x, y, bgColor);
                    if (tile !== ' ') fgChar = tile;
                }
            } else {
                const cX = Math.floor(mapX / 16);
                const cY = Math.floor(mapY / 16);
                const lX = ((mapX % 16) + 16) % 16;
                const lY = ((mapY % 16) + 16) % 16;
                const chunkId = `${cX},${cY}`;
                const tileKey = `${lX},${lY}`;

                let baseTerrain = '.';
                if (typeof chunkManager !== 'undefined') {
                    if (!chunkManager.loadedChunks[chunkId]) {
                        chunkManager.generateChunk(cX, cY);
                    }

                    if (chunkManager.loadedChunks[chunkId] && chunkManager.loadedChunks[chunkId][lY]) {
                        baseTerrain = chunkManager.loadedChunks[chunkId][lY][lX];
                    }

                    tile = baseTerrain;
                    if (chunkManager.worldState[chunkId] && chunkManager.worldState[chunkId][tileKey] !== undefined) {
                        const val = chunkManager.worldState[chunkId][tileKey];
                        if (typeof val === 'object' && val !== null) {
                            if (!val.expires || Date.now() <= val.expires) {
                                tile = val.t;
                            }
                        } else {
                            tile = val;
                        }
                    }
                } else {
                    tile = '.';
                }

                if (activeMapMode === 'underworld') {
                    bgColor = '#0f172a';
                    if (baseTerrain === '▓') bgColor = '#1e293b';
                    else if (baseTerrain === '🌋') bgColor = '#450a0a';
                    else if (baseTerrain === '🍄') bgColor = '#4a044e';
                    else if (baseTerrain === '💎c') bgColor = '#083344';
                } else if (activeMapMode === 'skyrealm') {
                    bgColor = (baseTerrain === ' ') ? '#0c4a6e' : '#e0f2fe';
                } else if (BASE_BG_COLOR_MAP[baseTerrain]) {
                    // O(1) Fast-path: ~95% of tiles are natural terrain and don't need Perlin noise recomputation!
                    bgColor = _getBaseBgColor(baseTerrain, isWinterOverworld);
                } else {
                    // Fallback to Perlin noise ONLY for overlaid landmarks/features/structures
                    const elev = typeof elevationNoise !== 'undefined' ? elevationNoise.noise(mapX / 70, mapY / 70, realmOffset) : 0.5;
                    const moist = typeof moistureNoise !== 'undefined' ? moistureNoise.noise(mapX / 50, mapY / 50, realmOffset) : 0.5;

                    let baseTileType = '.';
                    if (elev < 0.35) baseTileType = '~';
                    else if (elev < 0.4 && moist > 0.85) baseTileType = '🍄';
                    else if (elev < 0.4 && moist > 0.7) baseTileType = '≈';
                    else if (elev > 0.85 && moist < 0.2) baseTileType = '💎c';
                    else if (elev > 0.8) baseTileType = '^';
                    else if (elev > 0.75) baseTileType = '❄️';
                    else if (elev > 0.6 && moist < 0.3) baseTileType = 'd';
                    else if (moist < 0.15) baseTileType = 'D';
                    else if (moist > 0.55) baseTileType = 'F';

                    if (realmOffset === 0 && (mapX * mapX + mapY * mapY) <= 100) {
                        if (['^', '~', '≈', 'd'].includes(baseTileType)) {
                            baseTileType = moist > 0.5 ? 'F' : '.';
                        }
                    }

                    if (hasLavaOceans && (baseTileType === '~' || baseTileType === '≈')) baseTileType = '🌋';
                    if (hasOvergrown && (baseTileType === 'd' || baseTileType === 'D')) baseTileType = 'F';
                    if (hasFrozenWastes && (baseTileType === '~' || baseTileType === '≈')) baseTileType = '🧊';
                    if (hasFrozenWastes && (baseTileType === '.' || baseTileType === 'F')) baseTileType = '❄️';
                    if (hasCrystalline && baseTileType === '^') baseTileType = '💎c';

                    bgColor = _getBaseBgColor(baseTileType, isWinterOverworld);
                }

                TileRenderer.drawBase(terrainCtx, x, y, bgColor);

                if (['~', '≈', '🔥', 'Ω', '👻k', '#', '✨'].includes(tile) || (tile === 'D' && gameState.currentCaveTheme === 'FIRE') || (tile === '🌋' && activeMapMode === 'underworld')) {
                    gameState.visibleAnimatedTiles.push({ screenX: x, screenY: y, mapX: mapX, mapY: mapY, tile: tile });
                }

                if (!['~', '≈', '🔥', 'Ω'].includes(tile) && !(tile === 'D' && gameState.currentCaveTheme === 'FIRE')) {
                    switch (tile) {
                        case '▓': TileRenderer.drawWall(terrainCtx, x, y, '#1e293b', 'rgba(0,0,0,0.5)', 'rough'); break;
                        case '🍄': TileRenderer.drawFungal(terrainCtx, x, y, mapX, mapY, bgColor); break;
                        case '💎c': TileRenderer.drawCrystal(terrainCtx, x, y, mapX, mapY, bgColor); break;
                        case '🪜': fgChar = '🪜'; fgColor = '#fbbf24'; break;
                        case '.': if (activeMapMode === 'overworld') TileRenderer.drawPlains(terrainCtx, x, y, mapX, mapY, bgColor, '#15803d', isWinterOverworld); break;
                        case 'F': TileRenderer.drawForest(terrainCtx, x, y, mapX, mapY, bgColor, now, isWinterOverworld); break;
                        case '🌲': TileRenderer.drawForest(terrainCtx, x, y, mapX, mapY, bgColor, now, true); break;
                        case '❄️': TileRenderer.drawSnow(terrainCtx, x, y, mapX, mapY, bgColor); break;
                        case '🧊': TileRenderer.drawIce(terrainCtx, x, y, mapX, mapY); break;
                        case '^': TileRenderer.drawMountain(terrainCtx, x, y, mapX, mapY, bgColor, false, isWinterOverworld); break;
                        case 'd': TileRenderer.drawDeadlands(terrainCtx, x, y, mapX, mapY, bgColor, isWinterOverworld); break;
                        case 'D': TileRenderer.drawDesert(terrainCtx, x, y, mapX, mapY, bgColor, isWinterOverworld); break;
                        case '🧱': TileRenderer.drawWall(terrainCtx, x, y, '#78716c', '#57534e'); break;
                        case '▤': TileRenderer.drawPath(terrainCtx, x, y, mapX, mapY, '#78350f'); break;
                        case '=': TileRenderer.drawBase(terrainCtx, x, y, '#78350f'); break;
                        case '+': fgChar = '+'; fgColor = '#fbbf24'; break;
                        case '/': fgChar = '/'; fgColor = '#000'; break;
                        case '🌋': fgChar = '🌋'; break;
                        case ' ': break;
                        default:
                            fgChar = tile;
                            if (fgChar === '\uFFFD' || fgChar === '') {
                                fgChar = '❓';
                                fgColor = '#facc15';
                            }
                            break;
                    }
                }
            }

            // Strip enemy sprites from static background cache so moving enemies leave no ghost trails
            if (typeof window.ENEMY_DATA !== 'undefined' && window.ENEMY_DATA[tile]) {
                fgChar = null;
            }

            if (fgChar) {
                if (fgChar === '^' || fgChar === '⛰') {
                    const isCave = (fgChar === '⛰');
                    TileRenderer.drawMountain(terrainCtx, x, y, mapX, mapY, bgColor || '#22c55e', isCave, isWinterOverworld);
                    if (isCave) {
                        terrainCtx.fillStyle = '#1f2937';
                        terrainCtx.fillRect(Math.trunc((x * TILE_SIZE) + (TILE_SIZE * 0.4)), Math.trunc((y * TILE_SIZE) + (TILE_SIZE * 0.7)), Math.trunc(TILE_SIZE * 0.2), Math.trunc(TILE_SIZE * 0.3));
                    }
                } else {
                    terrainCtx.fillStyle = fgColor;
                    terrainCtx.font = isWideCharCheck(fgChar) ? `${TILE_SIZE}px monospace` : `bold ${TILE_SIZE}px monospace`;
                    terrainCtx.fillText(fgChar, Math.trunc(x * TILE_SIZE + halfTile), Math.trunc(y * TILE_SIZE + halfTile));
                }
            }
        }
    }

    terrainCtx.restore();
}

function render() {
    if (!gameState.mapMode) return;

    if (!cachedThemeColors.canvasBg) updateThemeColors();
    const { canvasBg } = cachedThemeColors;

    const currentSeason = _getCurrentSeasonSafe();
    const isWinter = currentSeason === 'Winter';
    const isPrimeRealm = !gameState.currentRealm || gameState.currentRealm === 0;
    const isWinterOverworld = isWinter && gameState.mapMode === 'overworld' && isPrimeRealm;

    // Automatically refresh static terrain cache if the season shifts live
    if (gameState._lastRenderedSeason !== currentSeason) {
        gameState._lastRenderedSeason = currentSeason;
        gameState.mapDirty = true;
    }

    const inv = gameState.player.inventory || [];
    const hasLens = inv.some(i => i && i.name === 'Spirit Lens');

    const now = Date.now();
    const perfNow = performance.now();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = canvasBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();

    let shakeX = 0; let shakeY = 0;
    if (gameState.screenShake > 0) {
        shakeX = (Math.random() - 0.5) * gameState.screenShake;
        shakeY = (Math.random() - 0.5) * gameState.screenShake;
        gameState.screenShake *= 0.9;
        if (gameState.screenShake < 0.5) gameState.screenShake = 0;
    }

    ctx.save();

    const p = gameState.player;
    const visX = p.visualX !== undefined ? p.visualX : p.x;
    const visY = p.visualY !== undefined ? p.visualY : p.y;

    const viewportCenterX = Math.trunc(VIEWPORT_WIDTH / 2);
    const viewportCenterY = Math.trunc(VIEWPORT_HEIGHT / 2);

    const startX = Math.trunc(visX) - viewportCenterX;
    const startY = Math.trunc(visY) - viewportCenterY;

    if (gameState.lastStartX !== startX || gameState.lastStartY !== startY) {
        gameState.mapDirty = true;
        gameState.lastStartX = startX;
        gameState.lastStartY = startY;
    }

    const offsetX = (visX - Math.trunc(visX)) * TILE_SIZE;
    const offsetY = (visY - Math.trunc(visY)) * TILE_SIZE;

    ctx.translate(Math.round(shakeX - offsetX), Math.round(shakeY - offsetY));

    if (gameState.mapDirty) {
        renderTerrainCache(startX, startY);
        gameState.mapDirty = false;
    }

    const dpr = window.devicePixelRatio || 1;
    const logicalW = (VIEWPORT_WIDTH + 4) * TILE_SIZE;
    const logicalH = (VIEWPORT_HEIGHT + 4) * TILE_SIZE;

    ctx.drawImage(terrainCanvas, -(TILE_SIZE * 2), -(TILE_SIZE * 2), logicalW, logicalH);

    // --- ANIMATED TILES ---
    if (gameState.visibleAnimatedTiles) {
        const len = gameState.visibleAnimatedTiles.length;
        for (let i = 0; i < len; i++) {
            const anim = gameState.visibleAnimatedTiles[i];
            const x = anim.screenX;
            const y = anim.screenY;
            const mapX = anim.mapX;
            const mapY = anim.mapY;
            const tile = anim.tile;

            if (tile === '👻k') {
                if (hasLens) {
                    const floatY = Math.sin(now / 500 + mapX) * 3;
                    TileRenderer.drawShadow(ctx, x, y);
                    ctx.fillStyle = 'rgba(168, 85, 247, 0.6)';
                    ctx.font = `bold ${TILE_SIZE}px monospace`;
                    ctx.fillText('👻', Math.trunc(x * TILE_SIZE + TILE_SIZE / 2), Math.trunc(y * TILE_SIZE + TILE_SIZE / 2 + floatY));
                }
            } else if (tile === '~' || tile === '≈') {
                const isDeep = tile === '~';
                let waterBase = isDeep ? '#1e3a8a' : '#422006';
                let waterAccent = isDeep ? '#3b82f6' : '#16a34a';
                if (isWinterOverworld) {
                    waterBase = isDeep ? '#0f294a' : '#1e3a4c';
                    waterAccent = isDeep ? '#7dd3fc' : '#94a3b8';
                }
                TileRenderer.drawWater(ctx, x, y, mapX, mapY, waterBase, waterAccent, isDeep, perfNow);
            } else if (tile === '🔥' || tile === 'D') {
                const flicker = ((now / 100) | 0) % 3;
                const fgColor = flicker === 0 ? '#ef4444' : (flicker === 1 ? '#f97316' : '#facc15');
                if (tile === '🔥') {
                    TileRenderer.drawFire(ctx, x, y, null, mapX, mapY, perfNow);
                } else {
                    ctx.fillStyle = fgColor;
                    ctx.fillRect(Math.trunc(x * TILE_SIZE), Math.trunc(y * TILE_SIZE), TILE_SIZE, TILE_SIZE);
                }
            } else if (tile === 'Ω') {
                TileRenderer.drawVoid(ctx, x, y, mapX, mapY, perfNow);
            } else if (tile === '#' || tile === '✨') {
                if (Math.random() < 0.03 && typeof ParticleSystem !== 'undefined') {
                    const sparkColor = tile === '#' ? '#a855f7' : '#facc15';
                    ParticleSystem.spawn(mapX, mapY, sparkColor, 'sparkle', '', 2);
                }
                ctx.fillStyle = tile === '#' ? '#a855f7' : '#facc15';
                ctx.font = `bold ${TILE_SIZE}px monospace`;
                ctx.fillText(tile, Math.trunc(x * TILE_SIZE + TILE_SIZE / 2), Math.trunc(y * TILE_SIZE + TILE_SIZE / 2));
            }
        }
    }

    // --- ATTACK TELEGRAPHS ---
    if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
        for (const key in gameState.sharedEnemies) {
            const enemy = gameState.sharedEnemies[key];
            if (enemy && enemy.pendingAttacks) {
                for (let j = 0; j < enemy.pendingAttacks.length; j++) {
                    const t = enemy.pendingAttacks[j];
                    const screenX = t.x - startX;
                    const screenY = t.y - startY;
                    if (screenX >= 0 && screenX < VIEWPORT_WIDTH && screenY >= 0 && screenY < VIEWPORT_HEIGHT) {
                        TileRenderer.drawTelegraph(ctx, screenX, screenY, perfNow);
                    }
                }
            }
        }
    } else if (gameState.instancedEnemies) {
        const len = gameState.instancedEnemies.length;
        for (let i = 0; i < len; i++) {
            const enemy = gameState.instancedEnemies[i];
            if (enemy && enemy.pendingAttacks) {
                for (let j = 0; j < enemy.pendingAttacks.length; j++) {
                    const t = enemy.pendingAttacks[j];
                    const screenX = t.x - startX;
                    const screenY = t.y - startY;
                    if (screenX >= 0 && screenX < VIEWPORT_WIDTH && screenY >= 0 && screenY < VIEWPORT_HEIGHT) {
                        TileRenderer.drawTelegraph(ctx, screenX, screenY, perfNow);
                    }
                }
            }
        }
    }

    const isWideCharCheck = typeof isWideChar === 'function' ? isWideChar : (c) => /\p{Extended_Pictographic}/u.test(c);

    const drawEntity = (entity, x, y) => {
        if (!entity) return;
        if (entity.type === 'spirit' && !hasLens) return;

        const char = entity.tile || '?';
        const isWide = isWideCharCheck(char);
        const breathOffset = Math.sin(now / 300 + (entity.x * 12.3 + entity.y * 7.1)) * (TILE_SIZE * 0.08);

        if (entity.type === 'spirit') ctx.globalAlpha = 0.6;
        if (entity.type !== 'spirit') TileRenderer.drawShadow(ctx, x, y);

        ctx.font = isWide ? `${TILE_SIZE}px monospace` : `bold ${TILE_SIZE}px monospace`;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.strokeText(char, Math.trunc(x * TILE_SIZE + TILE_SIZE / 2), Math.trunc(y * TILE_SIZE + TILE_SIZE / 2 + breathOffset));

        ctx.fillStyle = entity.color || '#ef4444';
        ctx.fillText(char, Math.trunc(x * TILE_SIZE + TILE_SIZE / 2), Math.trunc(y * TILE_SIZE + TILE_SIZE / 2 + breathOffset));

        if (entity.type === 'spirit') ctx.globalAlpha = 1.0;

        if (entity.isElite) {
            ctx.strokeStyle = entity.color || '#facc15';
            ctx.lineWidth = 1;
            ctx.strokeRect(Math.trunc(x * TILE_SIZE + 2), Math.trunc(y * TILE_SIZE + 2 + breathOffset), TILE_SIZE - 4, TILE_SIZE - 4);
        }

        TileRenderer.drawHealthBar(ctx, x, y, entity.health, entity.maxHealth);
    };

    const lerpEntity = (entity) => {
        if (!entity) return { vx: 0, vy: 0 };
        if (entity.visualX === undefined) entity.visualX = entity.x;
        if (entity.visualY === undefined) entity.visualY = entity.y;

        if (Math.abs(entity.x - entity.visualX) > 2 || Math.abs(entity.y - entity.visualY) > 2) {
            entity.visualX = entity.x;
            entity.visualY = entity.y;
        }

        entity.visualX += (entity.x - entity.visualX) * 0.4;
        entity.visualY += (entity.y - entity.visualY) * 0.4;
        return { vx: entity.visualX, vy: entity.visualY };
    };

    // --- ENEMIES ---
    if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
        const sharedKeys = Object.keys(gameState.sharedEnemies);
        for (let i = 0; i < sharedKeys.length; i++) {
            const enemy = gameState.sharedEnemies[sharedKeys[i]];
            if (!enemy || enemy.health <= 0) continue;

            const { vx, vy } = lerpEntity(enemy);
            const screenX = vx - startX;
            const screenY = vy - startY;
            if (screenX >= -2 && screenX <= VIEWPORT_WIDTH && screenY >= -2 && screenY <= VIEWPORT_HEIGHT) {
                drawEntity(enemy, screenX, screenY);
            }
        }
    } else if (gameState.instancedEnemies) {
        const len = gameState.instancedEnemies.length;
        for (let i = 0; i < len; i++) {
            const enemy = gameState.instancedEnemies[i];
            if (!enemy || enemy.health <= 0) continue;

            const { vx, vy } = lerpEntity(enemy);
            const screenX = vx - startX;
            const screenY = vy - startY;
            if (screenX >= -2 && screenX <= VIEWPORT_WIDTH && screenY >= -2 && screenY <= VIEWPORT_HEIGHT) {
                drawEntity(enemy, screenX, screenY);
            }
        }
    }

    // --- FRIENDLY CASTLE NPCs (Guards & Captain) ---
    if (gameState.mapMode === 'castle' && gameState.friendlyNpcs && gameState.friendlyNpcs.length > 0) {
        const len = gameState.friendlyNpcs.length;
        for (let i = 0; i < len; i++) {
            const npc = gameState.friendlyNpcs[i];
            if (!npc) continue;

            const { vx, vy } = lerpEntity(npc);
            const screenX = vx - startX;
            const screenY = vy - startY;
            if (screenX >= -2 && screenX <= VIEWPORT_WIDTH && screenY >= -2 && screenY <= VIEWPORT_HEIGHT) {
                const char = npc.tile || 'G';
                const isWide = isWideCharCheck(char);
                const breathOffset = Math.sin(now / 350 + (npc.x * 9.7 + npc.y * 5.3)) * (TILE_SIZE * 0.06);

                TileRenderer.drawShadow(ctx, screenX, screenY);

                ctx.font = isWide ? `${TILE_SIZE}px monospace` : `bold ${TILE_SIZE}px monospace`;
                ctx.strokeStyle = '#000000';
                ctx.lineWidth = 3;
                ctx.lineJoin = 'round';
                ctx.strokeText(char, Math.trunc(screenX * TILE_SIZE + TILE_SIZE / 2), Math.trunc(screenY * TILE_SIZE + TILE_SIZE / 2 + breathOffset));

                ctx.fillStyle = (char === '🎖️') ? '#facc15' : '#60a5fa';
                ctx.fillText(char, Math.trunc(screenX * TILE_SIZE + TILE_SIZE / 2), Math.trunc(screenY * TILE_SIZE + TILE_SIZE / 2 + breathOffset));
            }
        }
    }

    // --- OTHER ONLINE PLAYERS (Realm-Isolated) ---
    if (gameState.mapMode !== 'dungeon' && typeof otherPlayers !== 'undefined') {
        const myRealm = gameState.currentRealm || 0;
        const myMapId = gameState.currentCaveId || gameState.currentCastleId || null;
        const opKeys = Object.keys(otherPlayers);

        for (let i = 0; i < opKeys.length; i++) {
            const op = otherPlayers[opKeys[i]];
            if (!op) continue;
            if (op.mapMode !== gameState.mapMode) continue;
            if ((op.mapId || null) !== myMapId) continue;
            if ((op.currentRealm || 0) !== myRealm) continue;
            if (op.stealthTurns > 0) continue;

            const { vx, vy } = lerpEntity(op);
            const screenX = Math.trunc((vx - startX) * TILE_SIZE);
            const screenY = Math.trunc((vy - startY) * TILE_SIZE);

            if (screenX >= -TILE_SIZE && screenX < (canvas.width / dpr) && screenY >= -TILE_SIZE && screenY < (canvas.height / dpr)) {
                const opBreath = Math.sin(now / 300 + (op.x * 12.3 + op.y * 7.1)) * (TILE_SIZE * 0.08);

                TileRenderer.drawShadow(ctx, vx - startX, vy - startY);

                ctx.strokeStyle = '#000000';
                ctx.lineWidth = 3;
                ctx.lineJoin = 'round';
                ctx.font = `bold ${TILE_SIZE}px monospace`;
                ctx.strokeText('@', Math.trunc(screenX + TILE_SIZE / 2), Math.trunc(screenY + TILE_SIZE / 2 + opBreath));

                ctx.fillStyle = (op.bounty > 0) ? '#ef4444' : '#f97316';
                ctx.fillText('@', Math.trunc(screenX + TILE_SIZE / 2), Math.trunc(screenY + TILE_SIZE / 2 + opBreath));

                if (op.companion) {
                    ctx.fillStyle = '#86efac';
                    ctx.font = `bold ${Math.trunc(TILE_SIZE * 0.7)}px monospace`;
                    ctx.fillText(op.companion.tile || '?', Math.trunc(screenX + TILE_SIZE - 2), Math.trunc(screenY + 6 + opBreath));
                }

                if (op.chatBubble && Date.now() < op.chatTimer) {
                    ctx.font = `bold 12px monospace`;
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
                    const textWidth = ctx.measureText(op.chatBubble).width;
                    ctx.fillRect(Math.trunc(screenX + TILE_SIZE / 2 - textWidth / 2 - 4), Math.trunc(screenY - 20 + opBreath), textWidth + 8, 16);

                    ctx.fillStyle = 'white';
                    ctx.fillText(op.chatBubble, Math.trunc(screenX + TILE_SIZE / 2), Math.trunc(screenY - 12 + opBreath));
                }
            }
        }
    }

    // --- PLAYER'S UNMOUNTED COMPANION ---
    if (p.companion && !p.isMounted) {
        const comp = p.companion;
        if (comp.x === undefined || comp.y === undefined) {
            comp.x = p.x;
            comp.y = p.y;
        }
        const { vx, vy } = lerpEntity(comp);
        const compScreenX = vx - startX;
        const compScreenY = vy - startY;

        if (compScreenX >= -2 && compScreenX <= VIEWPORT_WIDTH && compScreenY >= -2 && compScreenY <= VIEWPORT_HEIGHT) {
            const compChar = comp.tile || '🐺';
            const isWide = isWideCharCheck(compChar);
            const compBreath = Math.sin(now / 260 + 1.5) * (TILE_SIZE * 0.08);

            TileRenderer.drawShadow(ctx, compScreenX, compScreenY);

            ctx.font = isWide ? `${TILE_SIZE}px monospace` : `bold ${TILE_SIZE}px monospace`;
            ctx.strokeStyle = '#052e16';
            ctx.lineWidth = 3;
            ctx.lineJoin = 'round';
            ctx.strokeText(compChar, Math.trunc(compScreenX * TILE_SIZE + TILE_SIZE / 2), Math.trunc(compScreenY * TILE_SIZE + TILE_SIZE / 2 + compBreath));

            ctx.fillStyle = '#4ade80';
            ctx.fillText(compChar, Math.trunc(compScreenX * TILE_SIZE + TILE_SIZE / 2), Math.trunc(compScreenY * TILE_SIZE + TILE_SIZE / 2 + compBreath));

            TileRenderer.drawHealthBar(ctx, compScreenX, compScreenY, comp.hp, comp.maxHp);
        }
    }

    // --- LOCAL PLAYER ---
    const playerChar = gameState.player.isSailing ? '⛵' : (gameState.player.isBoating ? 'c' : gameState.player.character);

    const playerBreath = Math.sin(now / 300 + (p.x * 12.3 + p.y * 7.1)) * (TILE_SIZE * 0.08);
    const pScreenX = Math.trunc((visX - startX) * TILE_SIZE + TILE_SIZE / 2);
    const pScreenY = Math.trunc((visY - startY) * TILE_SIZE + TILE_SIZE / 2 + playerBreath);

    TileRenderer.drawShadow(ctx, visX - startX, visY - startY);

    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';

    const isStealthy = gameState.player.stealthTurns > 0;
    if (isStealthy) ctx.globalAlpha = 0.4;

    if (gameState.player.isMounted && gameState.player.companion) {
        ctx.font = `bold ${TILE_SIZE}px monospace`;
        ctx.strokeText(gameState.player.companion.tile, pScreenX, pScreenY);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(gameState.player.companion.tile, pScreenX, pScreenY);

        ctx.font = `bold ${Math.trunc(TILE_SIZE * 0.6)}px monospace`;
        ctx.strokeText(playerChar, pScreenX, Math.trunc(pScreenY - (TILE_SIZE * 0.35)));
        ctx.fillStyle = '#3b82f6';
        ctx.fillText(playerChar, pScreenX, Math.trunc(pScreenY - (TILE_SIZE * 0.35)));
    } else {
        ctx.font = isWideCharCheck(playerChar) ? `${TILE_SIZE}px monospace` : `bold ${TILE_SIZE}px monospace`;
        ctx.strokeText(playerChar, pScreenX, pScreenY);
        ctx.fillStyle = '#3b82f6';
        ctx.fillText(playerChar, pScreenX, pScreenY);
    }

    if (isStealthy) ctx.globalAlpha = 1.0;

    if (gameState.player.chatBubble && Date.now() < gameState.player.chatTimer) {
        ctx.font = `bold 12px monospace`;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        const textWidth = ctx.measureText(gameState.player.chatBubble).width;
        ctx.fillRect(Math.trunc(pScreenX - textWidth / 2 - 4), Math.trunc(pScreenY - TILE_SIZE - 12), textWidth + 8, 16);

        ctx.fillStyle = 'white';
        ctx.fillText(gameState.player.chatBubble, pScreenX, Math.trunc(pScreenY - TILE_SIZE - 4));
    }

    // --- AIMING RETICLES ---
    if (gameState.isAiming) {
        const pulse = (Math.sin(now / 150) + 1) / 2;
        ctx.fillStyle = `rgba(234, 179, 8, ${0.4 + pulse * 0.4})`;
        ctx.font = `bold ${TILE_SIZE}px monospace`;

        const purePxX = Math.trunc((visX - startX) * TILE_SIZE + TILE_SIZE / 2);
        const purePxY = Math.trunc((visY - startY) * TILE_SIZE + TILE_SIZE / 2);

        ctx.fillText('✛', purePxX, purePxY - TILE_SIZE);
        ctx.fillText('✛', purePxX, purePxY + TILE_SIZE);
        ctx.fillText('✛', purePxX + TILE_SIZE, purePxY);
        ctx.fillText('✛', purePxX - TILE_SIZE, purePxY);
    }

    // --- DYNAMIC LIGHTING ENGINE ---
    p._fakeLight = Boolean(p.equipment && p.equipment.armor && p.equipment.armor.name === "Miner's Helm");

    let ambientLight = 0.0;
    let baseRadius = 10;
    const hasTorch = inv.some(item => item && (item.name === 'Torch' || item.name === 'Ever-Burning Candle'));
    const torchBonus = hasTorch ? 6 : 0;
    const candleBonus = (p.candlelightTurns > 0 || p._fakeLight) ? 8 : 0;

    let r = 255, g = 140, b = 0;
    let darkR = 0, darkG = 0, darkB = 0;

    if (gameState.mapMode === 'dungeon' || gameState.mapMode === 'underworld') {
        ambientLight = 0.85;
        baseRadius = 6 + Math.floor(p.perception / 2) + torchBonus + candleBonus;

        const themeName = typeof chunkManager !== 'undefined' ? chunkManager.caveThemes[gameState.currentCaveId] : null;
        if (themeName === 'ICE') { r = 100; g = 200; b = 255; }
        else if (themeName === 'VOID' || gameState.mapMode === 'underworld') {
            r = 168; g = 85; b = 247;
            ambientLight = 0.85 + (Math.sin(now / 800) * 0.05);
        }
    } else {
        const timeInMinutes = (gameState.time.hour * 60) + gameState.time.minute;
        const timeWave = (Math.cos((timeInMinutes / 1440) * Math.PI * 2) + 1) / 2;
        ambientLight = timeWave * 0.85;

        // Eternal Night Realm Mutator override
        if (gameState.realmMutators && gameState.realmMutators.includes('eternal_night')) {
            ambientLight = 0.85;
        }

        baseRadius = (ambientLight > 0.3) ? 8 + torchBonus + candleBonus : 25;

        // Crisp winter twilight tint (warm golden light against cold blue shadows)
        if (isWinterOverworld) {
            darkR = 12; darkG = 24; darkB = 48;
            if (!hasTorch && candleBonus === 0) {
                r = 186; g = 230; b = 253;
            } else {
                r = 255; g = 175; b = 90;
            }
        } else if (ambientLight > 0.4 && (hasTorch || candleBonus > 0) && typeof chunkManager !== 'undefined') {
            const centerTile = chunkManager.getTile(p.x, p.y);
            if (centerTile === '🍄') { r = 168; g = 85; b = 247; }
            else if (centerTile === '≈') { r = 134; g = 239; b = 172; }
            else if (centerTile === '❄️' || centerTile === '🌲') { r = 186; g = 230; b = 253; }
        }

        if (gameState.isBloodMoon) { r = 220; g = 38; b = 38; darkR = 30; darkG = 0; darkB = 0; }
        else if (gameState.weather === 'storm') { r = 100; g = 100; b = 150; }
    }

    // Storm Lightning Flashes
    let lightningFlashAlpha = 0;
    if (gameState.weather === 'storm' && Math.random() < 0.015) {
        window._lightningFlashTime = now;
    }
    if (window._lightningFlashTime && now - window._lightningFlashTime < 250) {
        lightningFlashAlpha = 1.0 - ((now - window._lightningFlashTime) / 250);
        ambientLight *= (1 - lightningFlashAlpha);
    }

    const torchFlicker = (Math.sin(now / 1000) * 0.2) + (Math.cos(now / 2500) * 0.1);
    const lightRadius = baseRadius + torchFlicker;
    const outerDarkness = ambientLight;

    if (outerDarkness > 0.0) {
        const cacheRadius = Math.round(lightRadius * 10) / 10;
        const cacheDarkness = Math.round(outerDarkness * 100) / 100;

        const lightPxRadius = cacheRadius * TILE_SIZE;
        const gradKey = `${lightPxRadius.toFixed(1)}_${cacheDarkness.toFixed(2)}_${r}_${g}_${b}_${darkR}_${darkG}_${darkB}`;

        if (_cachedGradientParams !== gradKey) {
            _cachedGradient = ctx.createRadialGradient(0, 0, lightPxRadius * 0.2, 0, 0, lightPxRadius);
            _cachedGradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.15)`);
            _cachedGradient.addColorStop(0.5, `rgba(${darkR}, ${darkG}, ${darkB}, ${cacheDarkness * 0.6})`);
            _cachedGradient.addColorStop(1, `rgba(${darkR}, ${darkG}, ${darkB}, ${cacheDarkness})`);
            _cachedGradientParams = gradKey;
        }

        ctx.save();
        ctx.translate(Math.trunc((visX - startX) * TILE_SIZE + TILE_SIZE / 2), Math.trunc((visY - startY) * TILE_SIZE + TILE_SIZE / 2));
        ctx.fillStyle = _cachedGradient;

        const coverW = VIEWPORT_WIDTH * TILE_SIZE * 2;
        const coverH = VIEWPORT_HEIGHT * TILE_SIZE * 2;
        ctx.fillRect(-coverW, -coverH, coverW * 2, coverH * 2);
        ctx.restore();
    }

    if (lightningFlashAlpha > 0) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = `rgba(255, 255, 255, ${lightningFlashAlpha * 0.45})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
    }

    // --- AMBIENT BIOME & SEASONAL PARTICLES ---
    if ((gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') && typeof chunkManager !== 'undefined') {
        const centerTile = chunkManager.getTile(p.x, p.y);
        const isNight = outerDarkness > 0.4;

        // Gentle drifting Winter flurries even on clear days
        if (isWinterOverworld && gameState.weather === 'clear' && Math.random() < 0.22 && typeof ParticleSystem !== 'undefined') {
            const sx = p.x + (Math.random() * VIEWPORT_WIDTH) - (VIEWPORT_WIDTH / 2);
            const sy = p.y - (VIEWPORT_HEIGHT / 2) - 1 + (Math.random() * VIEWPORT_HEIGHT * 0.5);
            ParticleSystem.spawn(sx, sy, '#f8fafc', 'dust', '', Math.random() * 2 + 1.2);
            const flake = ParticleSystem.activeParticles[ParticleSystem.activeParticles.length - 1];
            if (flake) {
                flake.vx = 0.015 + (Math.random() * 0.02);
                flake.vy = 0.025 + (Math.random() * 0.02);
                flake.gravity = 0;
                flake.friction = 1.0;
                flake.lifeFade = 0.008;
            }
        }

        if (Math.random() < 0.15 && typeof ParticleSystem !== 'undefined') {
            const fx = p.x + (Math.random() * VIEWPORT_WIDTH) - (VIEWPORT_WIDTH / 2);
            const fy = p.y + (Math.random() * VIEWPORT_HEIGHT) - (VIEWPORT_HEIGHT / 2);

            if (centerTile === 'F' && isNight && !isWinterOverworld) {
                ParticleSystem.spawn(fx, fy, '#86efac', 'dust', '', 2);
                const bug = ParticleSystem.activeParticles[ParticleSystem.activeParticles.length - 1];
                if (bug) {
                    bug.vy = -0.01 - (Math.random() * 0.02);
                    bug.vx = (Math.random() - 0.5) * 0.05;
                    bug.gravity = 0; bug.lifeFade = 0.01;
                }
            } else if (centerTile === 'd' || centerTile === '🌋') {
                ParticleSystem.spawn(fx, fy, '#9ca3af', 'dust', '', Math.random() * 2 + 1);
                const ash = ParticleSystem.activeParticles[ParticleSystem.activeParticles.length - 1];
                if (ash) {
                    ash.vy = -0.03 - (Math.random() * 0.03);
                    ash.vx = (Math.random() - 0.5) * 0.08;
                    ash.gravity = 0; ash.lifeFade = 0.015;
                }
            } else if (centerTile === '🍄') {
                ParticleSystem.spawn(fx, fy, '#d946ef', 'dust', '', Math.random() * 2 + 1);
                const spore = ParticleSystem.activeParticles[ParticleSystem.activeParticles.length - 1];
                if (spore) {
                    spore.vy = (Math.random() - 0.5) * 0.02;
                    spore.vx = (Math.random() - 0.5) * 0.02;
                    spore.gravity = 0; spore.lifeFade = 0.01;
                }
            } else if (centerTile === 'D') {
                ParticleSystem.spawn(fx, fy, '#fde047', 'dust', '', 1);
                const sand = ParticleSystem.activeParticles[ParticleSystem.activeParticles.length - 1];
                if (sand) {
                    sand.vy = 0;
                    sand.vx = 0.1 + (Math.random() * 0.1);
                    sand.gravity = 0; sand.lifeFade = 0.05;
                }
            }
        }
    }

    // --- WEATHER OVERLAYS (Batched single-path strokes for 60 FPS) ---
    const intensity = gameState.player.weatherIntensity || 0;
    if (intensity > 0 && gameState.weather !== 'clear' && gameState.mapMode === 'overworld') {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.scale(dpr, dpr);
        ctx.globalAlpha = intensity;

        const logicalWidth = canvas.width / dpr;
        const logicalHeight = canvas.height / dpr;
        const densityMult = logicalWidth / 800;

        if (gameState.weather === 'rain') {
            ctx.fillStyle = 'rgba(0, 0, 100, 0.2)';
            ctx.fillRect(0, 0, logicalWidth, logicalHeight);

            const dropCount = Math.floor(200 * intensity * densityMult);
            const windSlope = -0.25 + (Math.sin(perfNow / 1500) * 0.08);
            const splashes = [];
            const splashWindow = (perfNow * 0.006) % 1;

            ctx.strokeStyle = 'rgba(120, 140, 255, 0.6)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let i = 0; i < dropCount; i++) {
                const h1 = ((i * 2654435761) >>> 0) / 4294967296;
                const h2 = (((i + 17) * 2246822519) >>> 0) / 4294967296;
                const h3 = (((i + 43) * 3266489917) >>> 0) / 4294967296;
                const fallSpeed = 420 + (h3 * 260);
                const travel = perfNow * 0.001 * fallSpeed;
                const ry = ((h2 * logicalHeight) + travel) % logicalHeight;
                const rx = (((h1 * logicalWidth) + (travel * windSlope)) % logicalWidth + logicalWidth) % logicalWidth;
                const len = 10 + (h3 * 10);
                const dx = len * windSlope * 1.4;

                ctx.moveTo(rx, ry);
                ctx.lineTo(rx + dx, ry + len);

                if (i % 12 === 0 && Math.abs(h3 - splashWindow) < 0.12 * intensity) {
                    splashes.push(h1 * logicalWidth, h2 * logicalHeight);
                }
            }
            ctx.stroke();

            if (splashes.length > 0) {
                ctx.strokeStyle = 'rgba(255,255,255,0.22)';
                ctx.beginPath();
                for (let i = 0; i < splashes.length; i += 2) {
                    ctx.moveTo(splashes[i] + 4, splashes[i + 1]);
                    ctx.ellipse(splashes[i], splashes[i + 1], 4, 1.5, 0, 0, TWO_PI);
                }
                ctx.stroke();
            }
        } else if (gameState.weather === 'snow') {
            ctx.fillStyle = 'rgba(200, 200, 220, 0.15)';
            ctx.fillRect(0, 0, logicalWidth, logicalHeight);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';

            const flakeCount = Math.floor(150 * intensity * densityMult);
            for (let i = 0; i < flakeCount; i++) {
                const h1 = ((i * 2654435761) >>> 0) / 4294967296;
                const h2 = (((i + 17) * 2246822519) >>> 0) / 4294967296;
                const h3 = (((i + 43) * 3266489917) >>> 0) / 4294967296;
                const size = 1.2 + (h3 * 2.0);
                const fallSpeed = 35 + (h3 * 55);
                const windSpeed = 12 + (h3 * 16);
                const ry = ((h2 * logicalHeight) + (perfNow * 0.001 * fallSpeed)) % logicalHeight;
                const sway = Math.sin((perfNow * 0.0015) + (i * 0.7)) * (8 + (h3 * 8));
                const rx = (((h1 * logicalWidth) + (perfNow * 0.001 * windSpeed) + sway) % logicalWidth + logicalWidth) % logicalWidth;
                ctx.fillRect(rx, ry, size, size);
            }
        } else if (gameState.weather === 'storm') {
            ctx.fillStyle = 'rgba(10, 10, 30, 0.4)';
            ctx.fillRect(0, 0, logicalWidth, logicalHeight);

            const dropCount = Math.floor(300 * intensity * densityMult);
            const windSlope = -0.45 + (Math.sin(perfNow / 1000) * 0.12);

            ctx.strokeStyle = 'rgba(150, 150, 255, 0.5)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            for (let i = 0; i < dropCount; i++) {
                const h1 = ((i * 2654435761) >>> 0) / 4294967296;
                const h2 = (((i + 17) * 2246822519) >>> 0) / 4294967296;
                const h3 = (((i + 43) * 3266489917) >>> 0) / 4294967296;
                const fallSpeed = 620 + (h3 * 320);
                const travel = perfNow * 0.001 * fallSpeed;
                const ry = ((h2 * logicalHeight) + travel) % logicalHeight;
                const rx = (((h1 * logicalWidth) + (travel * windSlope)) % logicalWidth + logicalWidth) % logicalWidth;
                const len = 14 + (h3 * 8);
                ctx.moveTo(rx, ry);
                ctx.lineTo(rx + (len * windSlope * 1.2), ry + len);
            }
            ctx.stroke();
        } else if (gameState.weather === 'fog') {
            ctx.fillStyle = `rgba(200, 200, 200, ${0.5 * intensity})`;
            ctx.fillRect(0, 0, logicalWidth, logicalHeight);
        }
        ctx.restore();
    }

    if (typeof ParticleSystem !== 'undefined') {
        ParticleSystem.draw(ctx, startX, startY);
    }

    // --- BOSS HEALTH BAR ---
    if (gameState.mapMode === 'dungeon' || gameState.mapMode === 'castle') {
        const bosses = gameState.instancedEnemies.filter(e => e && e.isBoss && e.health > 0);
        if (bosses.length > 0) {
            let activeBoss = bosses[0];
            let minDist = Infinity;

            for (let i = 0; i < bosses.length; i++) {
                const b = bosses[i];
                const d = Math.sqrt(Math.pow(b.x - gameState.player.x, 2) + Math.pow(b.y - gameState.player.y, 2));
                if (d < minDist) {
                    minDist = d;
                    activeBoss = b;
                }
            }

            if (minDist < 20 || bosses.length === 1) {
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                ctx.scale(dpr, dpr);

                const barWidth = (canvas.width / dpr) * 0.6;
                const barHeight = 24;
                const safeMaxHealth = (typeof activeBoss.maxHealth === 'number' && !isNaN(activeBoss.maxHealth) && activeBoss.maxHealth > 0) ? activeBoss.maxHealth : 1;
                const healthPercent = Math.max(0, activeBoss.health / safeMaxHealth);

                if (typeof activeBoss._visualHpPct === 'undefined') activeBoss._visualHpPct = healthPercent;
                if (typeof activeBoss._catchupHpPct === 'undefined') activeBoss._catchupHpPct = healthPercent;

                let bShakeX = 0; let bShakeY = 0;
                if (healthPercent < activeBoss._visualHpPct - 0.005) {
                    bShakeX = (Math.random() - 0.5) * 6;
                    bShakeY = (Math.random() - 0.5) * 6;
                }

                const barX = ((canvas.width / dpr) - barWidth) / 2 + bShakeX;
                const barY = 40 + bShakeY;

                ctx.strokeStyle = '#facc15';
                ctx.lineWidth = 2;
                ctx.strokeRect(barX - 2, barY - 2, barWidth + 4, barHeight + 4);

                ctx.fillStyle = '#450a0a';
                ctx.fillRect(barX, barY, barWidth, barHeight);

                activeBoss._visualHpPct += (healthPercent - activeBoss._visualHpPct) * 0.2;
                activeBoss._catchupHpPct += (healthPercent - activeBoss._catchupHpPct) * 0.05;

                ctx.fillStyle = '#facc15';
                ctx.fillRect(barX, barY, barWidth * activeBoss._catchupHpPct, barHeight);

                ctx.fillStyle = '#dc2626';
                ctx.fillRect(barX, barY, barWidth * activeBoss._visualHpPct, barHeight);
                ctx.fillStyle = 'rgba(255,255,255,0.2)';
                ctx.fillRect(barX, barY, barWidth * activeBoss._visualHpPct, 6);

                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 18px monospace';
                ctx.textAlign = 'center';

                ctx.strokeStyle = 'rgba(0,0,0,0.8)';
                ctx.lineWidth = 4;
                ctx.lineJoin = 'round';
                ctx.strokeText(activeBoss.name, Math.trunc(canvas.width / dpr / 2), barY - 10);
                ctx.fillText(activeBoss.name, Math.trunc(canvas.width / dpr / 2), barY - 10);

                ctx.font = 'bold 12px monospace';
                ctx.strokeText(`${Math.trunc(activeBoss.health)} / ${Math.trunc(safeMaxHealth)}`, Math.trunc(canvas.width / dpr / 2), barY + 16);
                ctx.fillText(`${Math.trunc(activeBoss.health)} / ${Math.trunc(safeMaxHealth)}`, Math.trunc(canvas.width / dpr / 2), barY + 16);
            }
        }
    }

    if (gameState.screenShake > 8) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.scale(dpr, dpr);
        ctx.fillStyle = `rgba(220, 38, 38, ${Math.min(0.3, gameState.screenShake / 50)})`;
        ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    }

    if (typeof window.ExpansionManager !== 'undefined') {
        window.ExpansionManager.triggerHook('onRenderOverlay', {
            ctx: ctx,
            startX: startX,
            startY: startY,
            dpr: dpr,
            now: now
        });
    }

    ctx.restore();
}

function syncPlayerState() {
    if (onlinePlayerRef) {
        const stateToSync = {
            x: gameState.player.x,
            y: gameState.player.y,
            health: gameState.player.health,
            maxHealth: gameState.player.maxHealth,
            mapMode: gameState.mapMode,
            mapId: gameState.currentCaveId || gameState.currentCastleId || null,
            email: auth.currentUser ? auth.currentUser.email : "Traveler",
            level: gameState.player.level || 1,
            currentRealm: gameState.currentRealm || 0,
            stealthTurns: gameState.player.stealthTurns || 0,

            companion: gameState.player.companion ? {
                tile: gameState.player.companion.tile,
                name: gameState.player.companion.name,
                x: gameState.player.companion.x,
                y: gameState.player.companion.y
            } : null
        };

        if (typeof window.ExpansionManager !== 'undefined') {
            window.ExpansionManager.triggerHook('onSyncPlayerState', { stateToSync: stateToSync });
        }

        onlinePlayerRef.set(stateToSync).catch(() => {});
    }
}

// --- END OF FILE renderer.js ---
