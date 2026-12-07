(function (Atlas) {
    'use strict';

    // =========================================================================
    // PROCEDURAL LORE & TOPONYMY GENERATOR
    // =========================================================================
    const NameGen = {
        syl1: ['Aethel','Val','Mor','Kor','Syl','Drak','Bel','Thal','Vor','Eryn','Cal','Oakh','Storm','Iron','Dun','Glim','Sol','Vyr','Kar','Nyr','Eld','Hal','Rav','Zan'],
        syl2: ['a','e','i','o','u','en','ar','or','il','an','ur','is','on','ath','er'],
        syl3: ['gard','dor','heim','vale','mar','crest','ia','os','reach','hold','moor','fell','haven','spire','thia','watch','mere','ford','wick','gate'],
        oceanPre: ['Shattered','Gilded','Whispering','Sunken','Boreal','Crimson','Tempest','Azure','Weeping','Serpent'],
        oceanPost: ['Sea','Main','Deeps','Reach','Expanse','Waters'],
        rulerPre: ['High King','Archduchess','Lord Protector','Grand Magus','Warden','Sovereign','Matriarch','Dread Thane'],
        rulerNames: ['Alaric','Seraphina','Vaelen','Isolde','Theron','Mirella','Caspian','Rowan','Kaelen','Lyra','Aldous','Freya','Balthazar','Vesper'],
        epithets: ['the Unbroken','of the Silver Quill','the Tide-Binder','Ash-Born','the Vigilant','the Star-Reader','of Seven Crowns','Ironhand'],
        mottos: [
            'By Ink and Iron, We Endure',
            'Even the Sea Must Break',
            'Light Guarded in the Deep',
            'Crown the Dawn, Remember the Ash',
            'Where Rivers Meet, Destiny Turns',
            'No Wall Higher Than Our Oath',
            'Gold Flows Where Courage Sails',
            'Stone Remembers What Kings Forget'
        ],
        makePlace(rng, coastal = false) {
            const a = this.syl1[Math.floor(rng() * this.syl1.length)];
            const b = rng() > 0.45 ? this.syl2[Math.floor(rng() * this.syl2.length)] : '';
            const c = coastal && rng() > 0.5
                ? ['haven','port','bay','quay','watch','wick'][Math.floor(rng() * 6)]
                : this.syl3[Math.floor(rng() * this.syl3.length)];
            return a + b + c;
        },
        makeRealm(rng) {
            const forms = ['Kingdom of ', 'Grand Duchy of ', 'Republic of ', 'Principality of ', 'Dominion of ', 'Freeholds of '];
            const root = this.makePlace(rng, false);
            return {
                shortName: root,
                fullName: forms[Math.floor(rng() * forms.length)] + root
            };
        },
        makeRuler(rng) {
            return `${this.rulerPre[Math.floor(rng() * this.rulerPre.length)]} ${this.rulerNames[Math.floor(rng() * this.rulerNames.length)]} ${this.epithets[Math.floor(rng() * this.epithets.length)]}`;
        },
        makeMotto(rng) {
            return this.mottos[Math.floor(rng() * this.mottos.length)];
        },
        makeOcean(rng) {
            return `${this.oceanPre[Math.floor(rng() * this.oceanPre.length)]} ${this.oceanPost[Math.floor(rng() * this.oceanPost.length)]}`;
        }
    };

    Atlas.NameGen = NameGen;

    // =========================================================================
    // CONTEXTUAL WORLD, REALM & LANDMARK LORE SYNTHESIS
    // =========================================================================
    Atlas.synthesizeWorldLore = function (world, rng) {
        const { cells, realms, landmarks } = world;
        world.worldName = NameGen.makePlace(rng, false);

        world.oceans = [
            { name: NameGen.makeOcean(rng), x: Atlas.MAP_W * 0.16, y: Atlas.MAP_H * 0.22 },
            { name: NameGen.makeOcean(rng), x: Atlas.MAP_W * 0.82, y: Atlas.MAP_H * 0.78 }
        ];

        world.worldLore = `Known to scholars as the Atlas of ${world.worldName}, this realm was shaped by ancient tectonic upheavals and divided among ${realms.length} rising powers.\n\nAge: The Fourth Era of Ink & Ember\nPrevailing Tension: Trade fleets vie for supremacy across the ${world.oceans[0].name} while old seals weaken in the highlands.`;

        realms.forEach(r => {
            const biomeCounts = {};
            let coastalCount = 0;
            r.cells.forEach(cid => {
                const b = cells[cid].biome;
                biomeCounts[b] = (biomeCounts[b] || 0) + 1;
                if (cells[cid].isCoastal) coastalCount++;
            });

            const traits = [];
            if ((biomeCounts.mountain || 0) > 14) { r.exports.push('Runed Iron & Slate'); traits.push('fortified mountain passes'); }
            if ((biomeCounts.forest || 0) + (biomeCounts.taiga || 0) > 22) { r.exports.push('Heartwood Timber & Furs'); traits.push('ancient sylvan groves'); }
            if ((biomeCounts.desert || 0) > 15) { r.exports.push('Sun-Glass & Myrrh'); traits.push('sun-bleached caravan dunes'); }
            if (coastalCount > 12) { r.exports.push('Ambergris & Spices'); traits.push('busy deepwater harbors'); }
            if (r.exports.length === 0) r.exports.push('Golden Grain & Wool');
            if (traits.length === 0) traits.push('fertile river valleys');

            const rival = realms.length > 1 ? realms[(r.id + 1) % realms.length].shortName : 'the Wilds';
            r.lore = `${r.fullName} is renowned across ${world.worldName} for its ${traits.join(' and ')}. Ruled by ${r.ruler}, its banner flies above ${r.cells.length} leagues of sovereign territory.\n\nThough its guilds prosper trading ${r.exports.join(' and ')}, scouts along the border with ${rival} whisper of restless banners and forgotten oaths buried beneath old boundary stones.`;
        });

        const hooks = [
            'A sealed brass astrolabe was dredged from the old well three nights ago.',
            'Cartographers refuse to chart the cave mouth two leagues to the north.',
            'Merchants pay triple silver for escort past the misty causeway.',
            'Bells are heard tolling beneath the foundations whenever the tide turns.'
        ];

        landmarks.forEach(lm => {
            const c = cells[lm.cellId];
            const rName = lm.realmId !== -1 ? realms[lm.realmId].shortName : 'the Unclaimed Frontier';
            const hook = hooks[Math.floor(rng() * hooks.length)];

            if (lm.type === 'capital') {
                lm.lore = `Seat of power for ${rName}, built upon ${c.biome} terrain beside ancient crossroads. Its vaulted archives hold treaties older than memory.\n\nLocal Rumor: ${hook}`;
            } else if (lm.type === 'port') {
                lm.lore = `A salt-stained maritime haven of ${rName}, where lantern-hung galleys unload exotic curiosities at midnight.\n\nLocal Rumor: ${hook}`;
            } else if (lm.type === 'ruin') {
                lm.lore = `Shattered monoliths of pre-cataclysm stone rising out of the ${c.biome}. Wayfarers swear the runes glow faintly before storms.\n\nLocal Rumor: ${hook}`;
            } else {
                lm.lore = `A timber-and-stone bastion watching over the ${c.biome} approaches of ${rName}.\n\nLocal Rumor: ${hook}`;
            }
        });
    };

    // =========================================================================
    // HERALDRY & LORE INSPECTOR UI
    // =========================================================================
    function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
    }

    function heraldrySVG(color, seedStr) {
        const h = Atlas.hashString(seedStr);
        const clipId = `shieldClip-${h}`;
        const patterns = [
            `<path d="M24,4 L24,48" stroke="#f2e8d5" stroke-width="5"/>`,
            `<path d="M4,22 L44,22 M24,4 L24,48" stroke="#f2e8d5" stroke-width="5"/>`,
            `<polygon points="24,11 33,24 24,37 15,24" fill="#ecc478"/>`,
            `<path d="M6,6 L42,42 M42,6 L6,42" stroke="#ecc478" stroke-width="4"/>`
        ];
        const pat = patterns[h % patterns.length];
        return `<svg class="heraldry-box" viewBox="0 0 48 54">
            <defs><clipPath id="${clipId}"><path d="M4,4 L44,4 L44,28 C44,40 24,50 24,50 C24,50 4,40 4,28 Z"/></clipPath></defs>
            <path d="M4,4 L44,4 L44,28 C44,40 24,50 24,50 C24,50 4,40 4,28 Z" fill="${color}" stroke="#d4a656" stroke-width="2.5"/>
            <g clip-path="url(#${clipId})">${pat}</g>
            <path d="M4,4 L44,4 L44,28 C44,40 24,50 24,50 C24,50 4,40 4,28 Z" fill="none" stroke="#d4a656" stroke-width="2"/>
        </svg>`;
    }

    Atlas.renderLorePanel = function () {
        const world = Atlas.world;
        const container = Atlas.el.loreContainer;
        if (!world || !container) return;

        document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === Atlas.activeTab));

        if (Atlas.activeTab === 'world') {
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="flex:1">
                            <input class="lore-name-input" id="editWorldName" type="text" value="${escapeHtml(world.worldName)}">
                            <div class="lore-subtitle">Chronicle of the Known World</div>
                        </div>
                    </div>
                    <div class="lore-meta">
                        <div class="meta-tag"><span>Realms</span>${world.realms.length} Sovereign Powers</div>
                        <div class="meta-tag"><span>Landmarks</span>${world.landmarks.length} Charted Sites</div>
                    </div>
                    <label class="control-label"><span>Editable World Mythos</span></label>
                    <textarea class="lore-textarea" id="editWorldLore">${escapeHtml(world.worldLore)}</textarea>
                </div>`;
            document.getElementById('editWorldName').addEventListener('change', e => {
                world.worldName = e.target.value;
                Atlas.renderMasterArtwork();
                Atlas.drawViewport();
            });
            document.getElementById('editWorldLore').addEventListener('input', e => { world.worldLore = e.target.value; });
            return;
        }

        if (Atlas.activeTab === 'realms') {
            container.innerHTML = world.realms.map(r => `
                <div class="list-item" data-realm="${r.id}">
                    <div><span class="swatch" style="background:${r.color}"></span><b>${escapeHtml(r.name)}</b></div>
                    <span style="color:var(--text-muted);font-size:0.78rem">${r.cells.length} leagues</span>
                </div>`).join('');
            container.querySelectorAll('[data-realm]').forEach(node => {
                node.addEventListener('click', () => {
                    Atlas.selectedEntity = { kind: 'realm', id: parseInt(node.dataset.realm, 10) };
                    Atlas.activeTab = 'inspector';
                    Atlas.renderLorePanel();
                });
            });
            return;
        }

        if (Atlas.activeTab === 'places') {
            container.innerHTML = world.landmarks.map(l => `
                <div class="list-item" data-lm="${l.id}">
                    <div><b>${escapeHtml(l.name)}</b></div>
                    <span style="color:var(--gold);font-size:0.76rem;text-transform:uppercase">${l.type}</span>
                </div>`).join('');
            container.querySelectorAll('[data-lm]').forEach(node => {
                node.addEventListener('click', () => {
                    const lm = world.landmarks.find(x => x.id === node.dataset.lm);
                    if (lm) {
                        Atlas.camera.x = lm.x;
                        Atlas.camera.y = lm.y;
                        Atlas.camera.zoom = Math.max(Atlas.camera.zoom, 1.15);
                        Atlas.selectedEntity = { kind: 'landmark', id: lm.id };
                        Atlas.activeTab = 'inspector';
                        Atlas.renderLorePanel();
                        Atlas.drawViewport();
                    }
                });
            });
            return;
        }

        // Inspector Tab
        const sel = Atlas.selectedEntity;
        if (sel?.kind === 'realm') {
            const r = world.realms[sel.id];
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        ${heraldrySVG(r.color, r.name)}
                        <div style="flex:1">
                            <input class="lore-name-input" id="editRealmName" type="text" value="${escapeHtml(r.name)}">
                            <div class="lore-subtitle">"${escapeHtml(r.motto)}"</div>
                        </div>
                    </div>
                    <div class="lore-meta">
                        <div class="meta-tag"><span>Sovereign</span>${escapeHtml(r.ruler)}</div>
                        <div class="meta-tag"><span>Chief Exports</span>${escapeHtml(r.exports.join(', '))}</div>
                    </div>
                    <label class="control-label"><span>Realm Chronicle (Editable)</span></label>
                    <textarea class="lore-textarea" id="editRealmLore">${escapeHtml(r.lore)}</textarea>
                </div>`;
            document.getElementById('editRealmName').addEventListener('change', e => {
                r.name = e.target.value;
                r.shortName = e.target.value.split(' ').pop();
                Atlas.renderMasterArtwork();
                Atlas.drawViewport();
            });
            document.getElementById('editRealmLore').addEventListener('input', e => { r.lore = e.target.value; });
        } else if (sel?.kind === 'landmark') {
            const lm = world.landmarks.find(l => l.id === sel.id);
            const realm = lm.realmId !== -1 ? world.realms[lm.realmId] : null;
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="flex:1">
                            <input class="lore-name-input" id="editLmName" type="text" value="${escapeHtml(lm.name)}">
                            <div class="lore-subtitle">${lm.type.toUpperCase()} · ${realm ? escapeHtml(realm.name) : 'Unclaimed Frontier'}</div>
                        </div>
                    </div>
                    <label class="control-label"><span>Site History &amp; Rumors (Editable)</span></label>
                    <textarea class="lore-textarea" id="editLmLore">${escapeHtml(lm.lore)}</textarea>
                </div>`;
            document.getElementById('editLmName').addEventListener('change', e => {
                lm.name = e.target.value;
                Atlas.renderMasterArtwork();
                Atlas.drawViewport();
            });
            document.getElementById('editLmLore').addEventListener('input', e => { lm.lore = e.target.value; });
        } else if (sel?.kind === 'pin') {
            const pin = world.pins.find(p => p.id === sel.id);
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="flex:1">
                            <input class="lore-name-input" id="editPinName" type="text" value="${escapeHtml(pin.name)}">
                            <div class="lore-subtitle">Custom Cartographer's Pin</div>
                        </div>
                    </div>
                    <textarea class="lore-textarea" id="editPinLore">${escapeHtml(pin.lore)}</textarea>
                    <button class="btn" id="btnDelPin" style="margin-top:8px;width:100%;justify-content:center">🗑 Remove Pin</button>
                </div>`;
            document.getElementById('editPinName').addEventListener('input', e => { pin.name = e.target.value; });
            document.getElementById('editPinLore').addEventListener('input', e => { pin.lore = e.target.value; });
            document.getElementById('btnDelPin').addEventListener('click', () => {
                world.pins = world.pins.filter(p => p.id !== pin.id);
                Atlas.selectedEntity = { kind: 'world' };
                Atlas.renderLorePanel();
                Atlas.drawViewport();
            });
        } else {
            Atlas.activeTab = 'world';
            Atlas.renderLorePanel();
        }
    };
})(window.Atlas);
