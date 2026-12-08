(function (Atlas) {
    'use strict';

    const viewCanvas = document.getElementById('viewCanvas');
    const vctx = viewCanvas.getContext('2d');

    Atlas.el = {
        seed: document.getElementById('inputSeed'),
        archetype: document.getElementById('selectArchetype'),
        style: document.getElementById('selectStyle'),
        sea: document.getElementById('sliderSea'),
        mountains: document.getElementById('sliderMountains'),
        realms: document.getElementById('sliderRealms'),
        cells: document.getElementById('sliderCells'),
        valSea: document.getElementById('valSea'),
        valMountains: document.getElementById('valMountains'),
        valRealms: document.getElementById('valRealms'),
        valCells: document.getElementById('valCells'),
        chkRealms: document.getElementById('chkRealms'),
        chkBorders: document.getElementById('chkBorders'),
        chkRivers: document.getElementById('chkRivers'),
        chkRoads: document.getElementById('chkRoads'),
        chkSeaRoutes: document.getElementById('chkSeaRoutes'),
        chkPlates: document.getElementById('chkPlates'),
        chkRelief: document.getElementById('chkRelief'),
        chkStipple: document.getElementById('chkStipple'),
        chkRipples: document.getElementById('chkRipples'),
        chkCreatures: document.getElementById('chkCreatures'),
        chkLabels: document.getElementById('chkLabels'),
        chkRhumb: document.getElementById('chkRhumb'),
        loreContainer: document.getElementById('loreContainer'),
        tooltip: document.getElementById('hoverTooltip'),
        loading: document.getElementById('loadingOverlay'),
        coords: document.getElementById('hudCoords'),
        zoomDisplay: document.getElementById('zoomDisplay'),
        btnPinMode: document.getElementById('btnPinMode')
    };

    const el = Atlas.el;

    // =========================================================================
    // INTERACTIVE VIEWPORT (PAN, ZOOM, PINS & SELECTION)
    // =========================================================================
    function resizeViewport() {
        const rect = viewCanvas.parentElement.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        viewCanvas.width = rect.width * dpr;
        viewCanvas.height = rect.height * dpr;
        Atlas.drawViewport();
    }

    Atlas.drawViewport = function () {
        const world = Atlas.world;
        if (!world) return;

        const dpr = window.devicePixelRatio || 1;
        const vw = viewCanvas.width, vh = viewCanvas.height;
        const cam = Atlas.camera;

        vctx.setTransform(1, 0, 0, 1, 0, 0);
        vctx.clearRect(0, 0, vw, vh);

        vctx.save();
        vctx.translate(vw / 2, vh / 2);
        vctx.scale(cam.zoom * dpr, cam.zoom * dpr);
        vctx.translate(-cam.x, -cam.y);

        vctx.shadowColor = 'rgba(0,0,0,0.65)';
        vctx.shadowBlur = 35;
        vctx.drawImage(Atlas.masterCanvas, 0, 0);
        vctx.shadowBlur = 0;

        for (const pin of world.pins) {
            const isSel = Atlas.selectedEntity?.kind === 'pin' && Atlas.selectedEntity.id === pin.id;
            vctx.save();
            vctx.translate(pin.x, pin.y);
            if (isSel) {
                vctx.beginPath();
                vctx.arc(0, 0, 18 / cam.zoom, 0, Math.PI * 2);
                vctx.strokeStyle = '#ecc478';
                vctx.lineWidth = 3 / cam.zoom;
                vctx.stroke();
            }
            vctx.fillStyle = '#9e382e';
            vctx.strokeStyle = '#f5e8cc';
            vctx.lineWidth = 2;
            vctx.beginPath();
            vctx.arc(0, -10, 8, 0, Math.PI * 2);
            vctx.fill(); vctx.stroke();
            vctx.beginPath();
            vctx.moveTo(0, -2); vctx.lineTo(0, 4);
            vctx.stroke();
            vctx.restore();
        }

        if (Atlas.selectedEntity?.kind === 'landmark') {
            const lm = world.landmarks.find(l => l.id === Atlas.selectedEntity.id);
            if (lm) {
                vctx.beginPath();
                vctx.arc(lm.x, lm.y, 18, 0, Math.PI * 2);
                vctx.strokeStyle = '#ecc478';
                vctx.lineWidth = 3;
                vctx.stroke();
            }
        }

        vctx.restore();
        el.zoomDisplay.textContent = `${Math.round(cam.zoom * 100)}%`;
    };

    function screenToWorld(clientX, clientY) {
        const rect = viewCanvas.getBoundingClientRect();
        return {
            x: (clientX - rect.left - rect.width / 2) / Atlas.camera.zoom + Atlas.camera.x,
            y: (clientY - rect.top - rect.height / 2) / Atlas.camera.zoom + Atlas.camera.y
        };
    }

    function fitAtlasToView() {
        const rect = viewCanvas.parentElement.getBoundingClientRect();
        Atlas.camera.x = Atlas.MAP_W / 2;
        Atlas.camera.y = Atlas.MAP_H / 2;
        Atlas.camera.zoom = Math.min(rect.width / Atlas.MAP_W, rect.height / Atlas.MAP_H) * 0.94;
        Atlas.drawViewport();
    }

    function findNearestCellIndex(wx, wy) {
        const cells = Atlas.world.cells;
        let best = -1, bestD = Infinity;
        for (let i = 0; i < cells.length; i++) {
            const d = (cells[i].x - wx) ** 2 + (cells[i].y - wy) ** 2;
            if (d < bestD) { bestD = d; best = i; }
        }
        return best;
    }

    function updateHoverTooltip(cx, cy, wx, wy) {
        const world = Atlas.world;
        const hitPin = world.pins.find(p => Math.hypot(p.x - wx, p.y - wy) < 20 / Atlas.camera.zoom);
        const hitLm = world.landmarks.find(l => Math.hypot(l.x - wx, l.y - wy) < 22 / Atlas.camera.zoom);
        const showCreatures = !el.chkCreatures || el.chkCreatures.checked;
        const hitBeast = showCreatures && (world.seaMonsters || []).find(m => Math.hypot(m.x - wx, m.y - wy) < 42 / Atlas.camera.zoom);
        const hitShip = showCreatures && (world.ships || []).find(s => Math.hypot(s.x - wx, s.y - wy) < 28 / Atlas.camera.zoom);

        const rect = viewCanvas.parentElement.getBoundingClientRect();
        el.tooltip.style.left = `${cx - rect.left + 14}px`;
        el.tooltip.style.top = `${cy - rect.top + 14}px`;

        if (hitPin) {
            el.tooltip.style.display = 'block';
            el.tooltip.querySelector('.tt-title').textContent = hitPin.name;
            el.tooltip.querySelector('.tt-sub').textContent = 'Custom Quest Marker';
        } else if (hitLm) {
            el.tooltip.style.display = 'block';
            el.tooltip.querySelector('.tt-title').textContent = hitLm.name;
            el.tooltip.querySelector('.tt-sub').textContent = `${hitLm.type.toUpperCase()} · Click to inspect`;
        } else if (hitBeast) {
            el.tooltip.style.display = 'block';
            el.tooltip.querySelector('.tt-title').textContent = hitBeast.name;
            el.tooltip.querySelector('.tt-sub').textContent = hitBeast.caption;
        } else if (hitShip) {
            el.tooltip.style.display = 'block';
            const rName = (hitShip.realmId !== -1 && world.realms[hitShip.realmId])
                ? world.realms[hitShip.realmId].shortName
                : 'Free Seas';
            el.tooltip.querySelector('.tt-title').textContent = hitShip.name;
            el.tooltip.querySelector('.tt-sub').textContent = `Vessel of ${rName}`;
        } else {
            const cell = world.cells[findNearestCellIndex(wx, wy)];
            if (cell) {
                el.tooltip.style.display = 'block';
                let title = 'Open Sea';
                if (cell.isLake && world.lakes?.[cell.lakeId]) {
                    title = world.lakes[cell.lakeId].name;
                } else if (cell.isLand) {
                    title = cell.realmId !== -1 ? world.realms[cell.realmId].name : 'Unclaimed Wilds';
                }
                const plateTag = cell.plateId !== undefined ? ` · Plate #${cell.plateId + 1}` : '';
                el.tooltip.querySelector('.tt-title').textContent = title;
                el.tooltip.querySelector('.tt-sub').textContent = `Biome: ${cell.biome}${plateTag}`;
            }
        }
    }

    function handleMapClick(wx, wy) {
        const world = Atlas.world;
        if (wx < 0 || wx > Atlas.MAP_W || wy < 0 || wy > Atlas.MAP_H) return;

        if (Atlas.pinMode) {
            const pin = {
                id: `pin-${Date.now()}`,
                name: 'Mysterious Waypoint',
                x: wx, y: wy,
                lore: 'Recorded by the Cartographer: Strange lights seen flickering above the ridge at dusk.'
            };
            world.pins.push(pin);
            Atlas.pinMode = false;
            el.btnPinMode.classList.remove('active');
            viewCanvas.classList.remove('pin-mode');
            Atlas.selectedEntity = { kind: 'pin', id: pin.id };
            Atlas.activeTab = 'inspector';
            Atlas.renderLorePanel();
            Atlas.drawViewport();
            return;
        }

        const hitPin = world.pins.find(p => Math.hypot(p.x - wx, p.y - wy) < 22 / Atlas.camera.zoom);
        if (hitPin) {
            Atlas.selectedEntity = { kind: 'pin', id: hitPin.id };
            Atlas.activeTab = 'inspector';
            Atlas.renderLorePanel();
            Atlas.drawViewport();
            return;
        }

        const hitLm = world.landmarks.find(l => Math.hypot(l.x - wx, l.y - wy) < 24 / Atlas.camera.zoom);
        if (hitLm) {
            Atlas.selectedEntity = { kind: 'landmark', id: hitLm.id };
            Atlas.activeTab = 'inspector';
            Atlas.renderLorePanel();
            Atlas.drawViewport();
            return;
        }

        const cell = world.cells[findNearestCellIndex(wx, wy)];
        Atlas.selectedEntity = (cell && cell.realmId !== -1)
            ? { kind: 'realm', id: cell.realmId }
            : { kind: 'world' };
        Atlas.activeTab = 'inspector';
        Atlas.renderLorePanel();
        Atlas.drawViewport();
    }

    // Mouse Pan & Zoom
    let dragging = false, moved = false, dragStart = { x: 0, y: 0 };

    viewCanvas.addEventListener('mousedown', e => {
        dragging = true;
        moved = false;
        dragStart = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mousemove', e => {
        if (dragging) {
            const dx = e.clientX - dragStart.x;
            const dy = e.clientY - dragStart.y;
            if (Math.hypot(dx, dy) > 4) moved = true;
            Atlas.camera.x -= dx / Atlas.camera.zoom;
            Atlas.camera.y -= dy / Atlas.camera.zoom;
            dragStart = { x: e.clientX, y: e.clientY };
            Atlas.drawViewport();
        }
        if (Atlas.world && e.target === viewCanvas) {
            const wp = screenToWorld(e.clientX, e.clientY);
            if (wp.x >= 0 && wp.x <= Atlas.MAP_W && wp.y >= 0 && wp.y <= Atlas.MAP_H) {
                const lat = (50 - (wp.y / Atlas.MAP_H) * 100).toFixed(1);
                const lon = ((wp.x / Atlas.MAP_W) * 180 - 90).toFixed(1);
                el.coords.textContent = `Lat ${lat}° · Lon ${lon}°`;
                updateHoverTooltip(e.clientX, e.clientY, wp.x, wp.y);
            } else {
                el.tooltip.style.display = 'none';
            }
        } else {
            el.tooltip.style.display = 'none';
        }
    });

    window.addEventListener('mouseup', e => {
        if (dragging && !moved && e.target === viewCanvas) {
            const wp = screenToWorld(e.clientX, e.clientY);
            handleMapClick(wp.x, wp.y);
        }
        dragging = false;
    });

    viewCanvas.addEventListener('wheel', e => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
        const before = screenToWorld(e.clientX, e.clientY);
        Atlas.camera.zoom = Math.max(0.22, Math.min(4.5, Atlas.camera.zoom * factor));
        const after = screenToWorld(e.clientX, e.clientY);
        Atlas.camera.x += before.x - after.x;
        Atlas.camera.y += before.y - after.y;
        Atlas.drawViewport();
    }, { passive: false });

    // =========================================================================
    // WORLD FORGING, SAVE / LOAD & EXPORT CONTROLS
    // =========================================================================
    function forgeNewWorld() {
        el.loading.style.display = 'flex';
        setTimeout(() => {
            Atlas.generateWorldData();
            Atlas.renderMasterArtwork();
            fitAtlasToView();
            Atlas.renderLorePanel();
            el.loading.style.display = 'none';
        }, 30);
    }

    function refreshArtworkOnly() {
        if (!Atlas.world) return;
        el.loading.style.display = 'flex';
        setTimeout(() => {
            Atlas.renderMasterArtwork();
            Atlas.drawViewport();
            el.loading.style.display = 'none';
        }, 20);
    }

    document.getElementById('btnForgeWorld').addEventListener('click', forgeNewWorld);
    document.getElementById('btnRandomSeed').addEventListener('click', () => {
        const words = ['Valerion','Stormreach','SunkenCrown','AshenVale','Starfall','Myrwood','CinderCoast','Thornhelm'];
        el.seed.value = `${words[Math.floor(Math.random()*words.length)]}-${Math.floor(10+Math.random()*89)}`;
        forgeNewWorld();
    });

    document.getElementById('btnResetView').addEventListener('click', fitAtlasToView);
    document.getElementById('btnZoomIn').addEventListener('click', () => {
        Atlas.camera.zoom = Math.min(4.5, Atlas.camera.zoom * 1.25);
        Atlas.drawViewport();
    });
    document.getElementById('btnZoomOut').addEventListener('click', () => {
        Atlas.camera.zoom = Math.max(0.22, Atlas.camera.zoom / 1.25);
        Atlas.drawViewport();
    });

    el.btnPinMode.addEventListener('click', () => {
        Atlas.pinMode = !Atlas.pinMode;
        el.btnPinMode.classList.toggle('active', Atlas.pinMode);
        viewCanvas.classList.toggle('pin-mode', Atlas.pinMode);
    });

    document.getElementById('btnExportPng').addEventListener('click', () => {
        const link = document.createElement('a');
        link.download = `${Atlas.world.worldName.toLowerCase()}-atlas.png`;
        link.href = Atlas.masterCanvas.toDataURL('image/png');
        link.click();
    });

    document.getElementById('btnSaveJson').addEventListener('click', () => {
        const w = Atlas.world;
        const payload = {
            seed: w.seed,
            archetype: el.archetype.value,
            style: el.style.value,
            seaLevel: w.seaLevel,
            mountainLevel: w.mountainLevel,
            numRealms: el.realms.value,
            numCells: el.cells.value,
            worldName: w.worldName,
            worldLore: w.worldLore,
            realms: w.realms.map(r => ({ id: r.id, name: r.name, shortName: r.shortName, lore: r.lore })),
            landmarks: w.landmarks.map(l => ({ id: l.id, name: l.name, lore: l.lore })),
            faiths: w.faiths,
            guilds: w.guilds,
            npcs: w.npcs,
            timeline: w.timeline,
            pins: w.pins
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        link.download = `${w.worldName.toLowerCase()}-chronicle.json`;
        link.href = URL.createObjectURL(blob);
        link.click();
    });

    document.getElementById('btnLoadJson').addEventListener('click', () => document.getElementById('fileLoadInput').click());
    document.getElementById('fileLoadInput').addEventListener('change', e => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = ev => {
            const data = JSON.parse(ev.target.result);
            el.seed.value = data.seed;
            el.archetype.value = data.archetype;
            el.style.value = data.style;
            el.sea.value = data.seaLevel; el.valSea.textContent = data.seaLevel;
            el.mountains.value = data.mountainLevel; el.valMountains.textContent = data.mountainLevel;
            el.realms.value = data.numRealms; el.valRealms.textContent = data.numRealms;
            el.cells.value = data.numCells; el.valCells.textContent = data.numCells;

            Atlas.generateWorldData();
            const w = Atlas.world;
            w.worldName = data.worldName;
            w.worldLore = data.worldLore;
            data.realms.forEach(sr => { const r = w.realms[sr.id]; if (r) { r.name = sr.name; r.shortName = sr.shortName; r.lore = sr.lore; } });
            data.landmarks.forEach(sl => { const l = w.landmarks.find(x => x.id === sl.id); if (l) { l.name = sl.name; l.lore = sl.lore; } });
            w.pins = data.pins || [];

            if (data.faiths) w.faiths = data.faiths;
            if (data.guilds) w.guilds = data.guilds;
            if (data.npcs) w.npcs = data.npcs;
            if (data.timeline) w.timeline = data.timeline;

            Atlas.renderMasterArtwork();
            fitAtlasToView();
            Atlas.renderLorePanel();
        };
        reader.readAsText(file);
    });

    [[el.sea, el.valSea], [el.mountains, el.valMountains], [el.realms, el.valRealms], [el.cells, el.valCells]].forEach(([slider, out]) => {
        slider.addEventListener('input', () => { out.textContent = slider.value; });
        slider.addEventListener('change', forgeNewWorld);
    });

    el.archetype.addEventListener('change', forgeNewWorld);
    [el.style, el.chkRealms, el.chkBorders, el.chkRivers, el.chkRoads, el.chkSeaRoutes, el.chkPlates, el.chkRelief, el.chkStipple, el.chkRipples, el.chkCreatures, el.chkLabels, el.chkRhumb]
        .forEach(node => node && node.addEventListener('change', refreshArtworkOnly));

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            Atlas.activeTab = btn.dataset.tab;
            Atlas.renderLorePanel();
        });
    });

    window.addEventListener('resize', resizeViewport);

    // Boot
    resizeViewport();
    forgeNewWorld();
})(window.Atlas);
