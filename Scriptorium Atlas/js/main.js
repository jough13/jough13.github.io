(function (Atlas) {
    'use strict';

    const MIN_ZOOM = 0.15;
    const MAX_ZOOM = 12.0;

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
        measureHud: document.getElementById('hudMeasure'),
        zoomDisplay: document.getElementById('zoomDisplay'),
        btnPinMode: document.getElementById('btnPinMode'),
        btnMeasureMode: document.getElementById('btnMeasureMode')
    };

    const el = Atlas.el;

    // Auto-populate artistic styles dropdown from Atlas.STYLES
    Atlas.populateStyleSelect = function () {
        const current = el.style.value || 'vellum';
        const groups = {};
        Object.entries(Atlas.STYLES).forEach(([key, def]) => {
            const g = def.group || 'Other Styles';
            if (!groups[g]) groups[g] = [];
            groups[g].push({ key, label: def.label || key });
        });
        el.style.innerHTML = Object.entries(groups).map(([gName, items]) => `
            <optgroup label="${gName}">
                ${items.map(it => `<option value="${it.key}">${it.label}</option>`).join('')}
            </optgroup>`).join('');
        if (Atlas.STYLES[current]) el.style.value = current;
    };

    function setToolMode(mode) {
        Atlas.toolMode = (Atlas.toolMode === mode) ? 'select' : mode;
        if (Atlas.toolMode !== 'measure') {
            Atlas.measurePoints = [];
            el.measureHud.style.display = 'none';
        }
        el.btnPinMode.classList.toggle('active', Atlas.toolMode === 'pin');
        el.btnMeasureMode.classList.toggle('active', Atlas.toolMode === 'measure');
        viewCanvas.classList.toggle('crosshair-mode', Atlas.toolMode !== 'select');
        Atlas.drawViewport();
    }

    function clampCamera() {
        const pad = 220;
        Atlas.camera.x = Math.max(-pad, Math.min(Atlas.MAP_W + pad, Atlas.camera.x));
        Atlas.camera.y = Math.max(-pad, Math.min(Atlas.MAP_H + pad, Atlas.camera.y));
    }

    // =========================================================================
    // INTERACTIVE VIEWPORT
    // =========================================================================
    function resizeViewport() {
        const rect = viewCanvas.parentElement.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        viewCanvas.width = rect.width * dpr;
        viewCanvas.height = rect.height * dpr;
        Atlas.drawViewport();
    }

    function drawPinsOnContext(ctx, camZoom, isExport = false) {
        const world = Atlas.world;
        const scale = isExport ? 1 : Math.min(1.25, Math.max(0.38, 1 / Math.sqrt(camZoom)));
        for (const pin of world.pins) {
            const isSel = !isExport && Atlas.selectedEntity?.kind === 'pin' && Atlas.selectedEntity.id === pin.id;
            ctx.save();
            ctx.translate(pin.x, pin.y);
            ctx.scale(scale, scale);
            if (isSel) {
                ctx.beginPath();
                ctx.arc(0, 0, 18, 0, Math.PI * 2);
                ctx.strokeStyle = '#ecc478';
                ctx.lineWidth = 3;
                ctx.stroke();
            }
            ctx.fillStyle = '#9e382e';
            ctx.strokeStyle = '#f5e8cc';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, -10, 10, 0, Math.PI * 2);
            ctx.fill(); ctx.stroke();
            ctx.font = '12px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(pin.icon || '📍', 0, -10);
            ctx.beginPath();
            ctx.moveTo(0, 0); ctx.lineTo(0, 5);
            ctx.stroke();
            ctx.restore();
        }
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

        // Draw high-res 3600x2400 masterCanvas into 2400x1600 world coordinates
        vctx.shadowColor = 'rgba(0,0,0,0.65)';
        vctx.shadowBlur = 35;
        vctx.drawImage(Atlas.masterCanvas, 0, 0, Atlas.MAP_W, Atlas.MAP_H);
        vctx.shadowBlur = 0;

        drawPinsOnContext(vctx, cam.zoom, false);

        // Selection Ring on Landmark / Ship / Beast
        const sel = Atlas.selectedEntity;
        let ringPos = null;
        if (sel?.kind === 'landmark') ringPos = world.landmarks.find(l => l.id === sel.id);
        else if (sel?.kind === 'ship') ringPos = (world.ships || []).find(s => s.id === sel.id);
        else if (sel?.kind === 'beast') ringPos = (world.seaMonsters || []).find(m => m.id === sel.id);

        if (ringPos) {
            vctx.beginPath();
            vctx.arc(ringPos.x, ringPos.y, sel.kind === 'beast' ? 38 : 20, 0, Math.PI * 2);
            vctx.strokeStyle = '#ecc478';
            vctx.lineWidth = Math.max(1.5, 3 / Math.sqrt(cam.zoom));
            vctx.stroke();
        }

        // Cartographer's Dividers (Measurement Overlay)
        if (Atlas.measurePoints.length > 0) {
            const pts = Atlas.measurePoints;
            vctx.save();
            vctx.strokeStyle = '#ecc478';
            vctx.fillStyle = '#ecc478';
            vctx.lineWidth = Math.max(1.2, 2.5 / cam.zoom);
            vctx.setLineDash([8 / cam.zoom, 5 / cam.zoom]);
            if (pts.length === 2) {
                vctx.beginPath();
                vctx.moveTo(pts[0].x, pts[0].y);
                vctx.lineTo(pts[1].x, pts[1].y);
                vctx.stroke();
            }
            vctx.setLineDash([]);
            pts.forEach(p => {
                vctx.beginPath();
                vctx.arc(p.x, p.y, Math.max(3, 6 / cam.zoom), 0, Math.PI * 2);
                vctx.fill();
            });
            vctx.restore();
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
        const world = Atlas.world;
        if (world.delaunay) return world.delaunay.find(wx, wy);
        const cells = world.cells;
        let best = -1, bestD = Infinity;
        for (let i = 0; i < cells.length; i++) {
            const d = (cells[i].x - wx) ** 2 + (cells[i].y - wy) ** 2;
            if (d < bestD) { bestD = d; best = i; }
        }
        return best;
    }

    function updateMeasureHud(p1, p2) {
        const distPx = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const isSciFi = Atlas.world.mode === 'scifi';
        el.measureHud.style.display = 'block';
        if (isSciFi) {
            const km = Math.round(distPx * 5);
            const roverDays = (km / 180).toFixed(1);
            const shuttleMins = Math.max(1, Math.round(km / 45));
            el.measureHud.textContent = `📏 ${km.toLocaleString()} km · Rover: ${roverDays}d · Shuttle: ${shuttleMins}m`;
        } else {
            const leagues = Math.round(distPx);
            const footDays = (leagues / 8).toFixed(1);
            const horseDays = (leagues / 16).toFixed(1);
            const shipDays = (leagues / 28).toFixed(1);
            el.measureHud.textContent = `📏 ${leagues} leagues (~${leagues * 3} mi) · Foot: ${footDays}d · Horse: ${horseDays}d · Ship: ${shipDays}d`;
        }
    }

    function updateHoverTooltip(cx, cy, wx, wy) {
        const world = Atlas.world;
        const z = Atlas.camera.zoom;
        const hitPin = world.pins.find(p => Math.hypot(p.x - wx, p.y - wy) < Math.max(12, 20 / z));
        const hitLm = world.landmarks.find(l => Math.hypot(l.x - wx, l.y - wy) < Math.max(14, 22 / z));
        const showCreatures = !el.chkCreatures || el.chkCreatures.checked;
        const hitBeast = showCreatures && (world.seaMonsters || []).find(m => Math.hypot(m.x - wx, m.y - wy) < Math.max(28, 42 / z));
        const hitShip = showCreatures && (world.ships || []).find(s => Math.hypot(s.x - wx, s.y - wy) < Math.max(18, 28 / z));

        const rect = viewCanvas.parentElement.getBoundingClientRect();
        el.tooltip.style.left = `${cx - rect.left + 14}px`;
        el.tooltip.style.top = `${cy - rect.top + 14}px`;

        if (hitPin) {
            el.tooltip.style.display = 'block';
            el.tooltip.querySelector('.tt-title').textContent = `${hitPin.icon || '📍'} ${hitPin.name}`;
            el.tooltip.querySelector('.tt-sub').textContent = 'Custom Quest Marker';
        } else if (hitLm) {
            el.tooltip.style.display = 'block';
            el.tooltip.querySelector('.tt-title').textContent = hitLm.name;
            el.tooltip.querySelector('.tt-sub').textContent = `${hitLm.type.toUpperCase()} · Click to inspect`;
        } else if (hitBeast) {
            el.tooltip.style.display = 'block';
            el.tooltip.querySelector('.tt-title').textContent = hitBeast.name;
            el.tooltip.querySelector('.tt-sub').textContent = `${hitBeast.caption} · Click for lore`;
        } else if (hitShip) {
            el.tooltip.style.display = 'block';
            const rName = (hitShip.realmId !== -1 && world.realms[hitShip.realmId]) ? world.realms[hitShip.realmId].shortName : 'Free Seas';
            el.tooltip.querySelector('.tt-title').textContent = hitShip.name;
            el.tooltip.querySelector('.tt-sub').textContent = `Vessel of ${rName} · Click for log`;
        } else {
            const cell = world.cells[findNearestCellIndex(wx, wy)];
            if (cell) {
                el.tooltip.style.display = 'block';
                let title = 'Open Sea';
                if (cell.isLake && world.lakes?.[cell.lakeId]) title = world.lakes[cell.lakeId].name;
                else if (cell.isLand) title = cell.realmId !== -1 ? world.realms[cell.realmId].name : 'Unclaimed Wilds';
                const plateTag = cell.plateId !== undefined ? ` · Plate #${cell.plateId + 1}` : '';
                el.tooltip.querySelector('.tt-title').textContent = title;
                el.tooltip.querySelector('.tt-sub').textContent = `Biome: ${cell.biome}${plateTag}`;
            }
        }
    }

    function handleMapClick(wx, wy) {
        const world = Atlas.world;
        if (wx < 0 || wx > Atlas.MAP_W || wy < 0 || wy > Atlas.MAP_H) return;

        if (Atlas.toolMode === 'measure') {
            if (Atlas.measurePoints.length >= 2) Atlas.measurePoints = [];
            Atlas.measurePoints.push({ x: wx, y: wy });
            if (Atlas.measurePoints.length === 2) updateMeasureHud(Atlas.measurePoints[0], Atlas.measurePoints[1]);
            else el.measureHud.style.display = 'none';
            Atlas.drawViewport();
            return;
        }

        if (Atlas.toolMode === 'pin') {
            const pin = {
                id: `pin-${Date.now()}`,
                icon: '📍',
                name: 'Mysterious Waypoint',
                x: wx, y: wy,
                lore: 'Recorded by the Cartographer: Strange lights seen flickering above the ridge at dusk.'
            };
            world.pins.push(pin);
            setToolMode('select');
            Atlas.selectedEntity = { kind: 'pin', id: pin.id };
            Atlas.activeTab = 'inspector';
            Atlas.renderLorePanel();
            Atlas.drawViewport();
            return;
        }

        const z = Atlas.camera.zoom;
        const hitPin = world.pins.find(p => Math.hypot(p.x - wx, p.y - wy) < Math.max(12, 22 / z));
        if (hitPin) {
            Atlas.selectedEntity = { kind: 'pin', id: hitPin.id };
            Atlas.activeTab = 'inspector';
            Atlas.renderLorePanel();
            Atlas.drawViewport();
            return;
        }

        const hitLm = world.landmarks.find(l => Math.hypot(l.x - wx, l.y - wy) < Math.max(14, 24 / z));
        if (hitLm) {
            Atlas.selectedEntity = { kind: 'landmark', id: hitLm.id };
            Atlas.activeTab = 'inspector';
            Atlas.renderLorePanel();
            Atlas.drawViewport();
            return;
        }

        const showCreatures = !el.chkCreatures || el.chkCreatures.checked;
        const hitBeast = showCreatures && (world.seaMonsters || []).find(m => Math.hypot(m.x - wx, m.y - wy) < Math.max(28, 42 / z));
        if (hitBeast) {
            Atlas.selectedEntity = { kind: 'beast', id: hitBeast.id };
            Atlas.activeTab = 'inspector';
            Atlas.renderLorePanel();
            Atlas.drawViewport();
            return;
        }

        const hitShip = showCreatures && (world.ships || []).find(s => Math.hypot(s.x - wx, s.y - wy) < Math.max(18, 28 / z));
        if (hitShip) {
            Atlas.selectedEntity = { kind: 'ship', id: hitShip.id };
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
            clampCamera();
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
        const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
        const before = screenToWorld(e.clientX, e.clientY);
        Atlas.camera.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Atlas.camera.zoom * factor));
        const after = screenToWorld(e.clientX, e.clientY);
        Atlas.camera.x += before.x - after.x;
        Atlas.camera.y += before.y - after.y;
        clampCamera();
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
        const isSciFi = Atlas.STYLES[el.style.value]?.mode === 'scifi';
        const words = isSciFi
            ? ['Kepler','Helios','Vespera','Cygnus','Tarsis','Hyperion','Nyx','Aegis']
            : ['Valerion','Stormreach','SunkenCrown','AshenVale','Starfall','Myrwood','CinderCoast','Thornhelm'];
        el.seed.value = `${words[Math.floor(Math.random()*words.length)]}-${Math.floor(10+Math.random()*89)}`;
        forgeNewWorld();
    });

    document.getElementById('btnResetView').addEventListener('click', fitAtlasToView);
    document.getElementById('btnZoomIn').addEventListener('click', () => {
        Atlas.camera.zoom = Math.min(MAX_ZOOM, Atlas.camera.zoom * 1.35);
        Atlas.drawViewport();
    });
    document.getElementById('btnZoomOut').addEventListener('click', () => {
        Atlas.camera.zoom = Math.max(MIN_ZOOM, Atlas.camera.zoom / 1.35);
        Atlas.drawViewport();
    });

    el.btnPinMode.addEventListener('click', () => setToolMode('pin'));
    el.btnMeasureMode.addEventListener('click', () => setToolMode('measure'));

    // Export Hi-Res PNG (including custom pins!)
    document.getElementById('btnExportPng').addEventListener('click', () => {
        const exp = document.createElement('canvas');
        exp.width = Atlas.masterCanvas.width;
        exp.height = Atlas.masterCanvas.height;
        const ectx = exp.getContext('2d');
        ectx.drawImage(Atlas.masterCanvas, 0, 0);
        ectx.scale(Atlas.RENDER_SCALE, Atlas.RENDER_SCALE);
        drawPinsOnContext(ectx, 1, true);

        const link = document.createElement('a');
        link.download = `${Atlas.world.worldName.toLowerCase()}-atlas.png`;
        link.href = exp.toDataURL('image/png');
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
            ships: w.ships,
            seaMonsters: w.seaMonsters,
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
            try {
                const data = JSON.parse(ev.target.result);
                if (!data.seed) throw new Error('Invalid chronicle file.');
                el.seed.value = data.seed;
                el.archetype.value = data.archetype || 'continents';
                if (Atlas.STYLES[data.style]) el.style.value = data.style;
                el.sea.value = data.seaLevel ?? 0.44; el.valSea.textContent = el.sea.value;
                el.mountains.value = data.mountainLevel ?? 0.72; el.valMountains.textContent = el.mountains.value;
                el.realms.value = data.numRealms ?? 6; el.valRealms.textContent = el.realms.value;
                el.cells.value = data.numCells ?? 2800; el.valCells.textContent = el.cells.value;

                Atlas.generateWorldData();
                const w = Atlas.world;
                w.worldName = data.worldName || w.worldName;
                w.worldLore = data.worldLore || w.worldLore;
                (data.realms || []).forEach(sr => {
                    const r = w.realms[sr.id];
                    if (r) { r.name = sr.name; r.shortName = sr.shortName; r.lore = sr.lore; }
                });
                (data.landmarks || []).forEach(sl => {
                    const l = w.landmarks.find(x => x.id === sl.id);
                    if (l) { l.name = sl.name; l.lore = sl.lore; }
                });
                w.pins = data.pins || [];

                if (data.ships) w.ships = data.ships;
                if (data.seaMonsters) w.seaMonsters = data.seaMonsters;
                if (data.faiths) w.faiths = data.faiths;
                if (data.guilds) w.guilds = data.guilds;
                if (data.npcs) w.npcs = data.npcs;
                if (data.timeline) w.timeline = data.timeline;

                Atlas.renderMasterArtwork();
                fitAtlasToView();
                Atlas.renderLorePanel();
            } catch (err) {
                alert('Could not load chronicle file: ' + err.message);
            } finally {
                e.target.value = '';
            }
        };
        reader.readAsText(file);
    });

    [[el.sea, el.valSea], [el.mountains, el.valMountains], [el.realms, el.valRealms], [el.cells, el.valCells]].forEach(([slider, out]) => {
        slider.addEventListener('input', () => { out.textContent = slider.value; });
        slider.addEventListener('change', forgeNewWorld);
    });

    el.archetype.addEventListener('change', forgeNewWorld);
    [
        el.style, el.chkRealms, el.chkBorders, el.chkRivers, el.chkRoads,
        el.chkSeaRoutes, el.chkPlates, el.chkRelief, el.chkStipple,
        el.chkRipples, el.chkCreatures, el.chkLabels, el.chkRhumb
    ].forEach(node => node && node.addEventListener('change', refreshArtworkOnly));

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            Atlas.activeTab = btn.dataset.tab;
            Atlas.renderLorePanel();
        });
    });

    // Keyboard shortcuts (ignored while typing inside inputs/textareas)
    window.addEventListener('keydown', e => {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable) return;

        if (e.key === 'Escape') {
            Atlas.toolMode = 'select';
            Atlas.measurePoints = [];
            el.measureHud.style.display = 'none';
            el.btnPinMode.classList.remove('active');
            el.btnMeasureMode.classList.remove('active');
            viewCanvas.classList.remove('crosshair-mode');
            Atlas.drawViewport();
        } else if (e.key === 'p' || e.key === 'P') {
            setToolMode('pin');
        } else if (e.key === 'm' || e.key === 'M') {
            setToolMode('measure');
        } else if (e.key === 'r' || e.key === 'R') {
            fitAtlasToView();
        } else if (e.key === '=' || e.key === '+') {
            Atlas.camera.zoom = Math.min(MAX_ZOOM, Atlas.camera.zoom * 1.25);
            Atlas.drawViewport();
        } else if (e.key === '-' || e.key === '_') {
            Atlas.camera.zoom = Math.max(MIN_ZOOM, Atlas.camera.zoom / 1.25);
            Atlas.drawViewport();
        }
    });

    window.addEventListener('resize', resizeViewport);

    // Boot
    Atlas.populateStyleSelect();
    resizeViewport();
    forgeNewWorld();
})(window.Atlas);
