(function (Atlas) {
    'use strict';

    const NameGen = {
        syl1: ['Aethel','Val','Mor','Kor','Syl','Drak','Bel','Thal','Vor','Eryn','Cal','Oakh','Storm','Iron','Dun','Glim','Sol','Vyr','Kar','Nyr','Eld','Hal','Rav','Zan'],
        syl2: ['a','e','i','o','u','en','ar','or','il','an','ur','is','on','ath','er'],
        syl3: ['gard','dor','heim','vale','mar','crest','ia','os','reach','hold','moor','fell','haven','spire','thia','watch','mere','ford','wick','gate'],
        oceanPre: ['Shattered','Gilded','Whispering','Sunken','Boreal','Crimson','Tempest','Azure','Weeping','Serpent'],
        oceanPost: ['Sea','Main','Deeps','Reach','Expanse','Waters'],
        rulerPre: ['High King','Archduchess','Lord Protector','Grand Magus','Warden','Sovereign','Matriarch','Dread Thane'],
        rulerNames: ['Alaric','Seraphina','Vaelen','Isolde','Theron','Mirella','Caspian','Rowan','Kaelen','Lyra','Aldous','Freya','Balthazar','Vesper','Orin','Tamsin','Corvus','Elowen'],
        surnames: ['Ashford','Vane','Blackwood','Thorne','Kestrel','Mercer','Draven','Morrow','Holloway','Locke','Stone','Voss','Creed','Winter'],
        epithets: ['the Unbroken','of the Silver Quill','the Tide-Binder','Ash-Born','the Vigilant','the Star-Reader','of Seven Crowns','Ironhand'],
        mottos: [
            'By Ink and Iron, We Endure', 'Even the Sea Must Break', 'Light Guarded in the Deep',
            'Crown the Dawn, Remember the Ash', 'Where Rivers Meet, Destiny Turns',
            'No Wall Higher Than Our Oath', 'Gold Flows Where Courage Sails', 'Stone Remembers What Kings Forget'
        ],
        govFantasy: ['Feudal Crown', 'Merchant Republic', 'Magocracy', 'Elective Principality', 'Thalassocracy', 'Monastic Stewardry'],
        govSciFi: ['Corporate Directorate', 'Colonial Technocracy', 'Stratocratic Junta', 'Parliamentary Accord', 'AI-Stewarded Combine', 'Syndicate Freeholds'],

        // Sci-Fi Pools
        sciRoots: ['Kepler','Vespera','Helios','Aegis','Ceres','Nyx','Tarsis','Cygnus','Valkyr','Hyperion','Chronos','Kestrel','Orion','Sagan','Zeta','Vortex','Astra','Elysium','Nova','Rigel'],
        sciSuffixes: ['Prime','Station','Landing','Outpost','Reach','Basin','Sector','Spire','Point','Terminal','Array','Prospect'],
        sciPortSuffixes: ['Starport','Orbital Dock','Spaceport','Shuttle Bay','Gantry'],
        sciFactions: ['Orbital Directorate of ','Free Colonies of ','Technocratic Combine of ','Helios Syndicate of ','Sovereign Hegemony of ','Frontier Accord of '],
        sciTitles: ['Fleet Admiral','Director','Arch-Technocrat','Governor-General','High Surveyor','Magistrate','Prime Coordinator','Marshal'],
        sciSurnames: ['Vance','Vos','Kovacs','Sato','Mercer','Drago','Okafor','Vey','Cross','Solis','Kerr','Tarkin','Sterling','Vega'],
        sciBasins: ['Mare Borealis','Abyssal Trench','Cryo-Basin','Methane Reach','Sub-Surface Sea','Shattered Rift'],
        sciMottos: [
            'Ad Astra Per Scientia', 'Beyond the Gravity Well, Only Will Remains', 'Precision Above Politics',
            'First to Orbit, Last to Yield', 'Fuel the Reactors, Guard the Horizon', 'From Dust, We Terraform Empires'
        ],

        tavernsFantasy: ['The Gilded Astrolabe', 'The Drowned Lantern', 'The Iron Anchor', 'The Broken Quill', 'The Silver Stag', 'The Salt & Crow'],
        tavernsSciFi: ['Airlock Nine Cantina', 'The Redshift Lounge', 'Dockside Zero', 'The Ion Spire', 'Starfarer’s Rest', 'The Rust & Relay'],

        creationMythsFantasy: [
            'Forged when twin moons collided above a primordial abyss, leaving mountain spines as their shattered bones.',
            'Woven on the Great Loom of the First Archivists, who bound storm-seas inside ink-drawn horizons.',
            'Raised from slumbering leviathans whose backs cooled into continents and whose sighs became the trade winds.'
        ],
        creationMythsSciFi: [
            'Seeded three centuries ago by autonomous von Neumann terraforming barges before contact with Core Worlds went dark.',
            'Formed in a binary star’s habitable wake, rich in heavy tectonic ores and anomalous pre-human monoliths.',
            'Stabilized by ancient planetary ring-engines whose buried pylons still hum beneath the deepest basins.'
        ],
        magicOrTechFantasy: ['Leyline Runecraft & Brass Clockwork', 'Tidal Sorcery & Guild Alchemy', 'Oath-Bound Relic Magic', 'Star-Iron Metallurgy & Divination'],
        magicOrTechSciFi: ['Sub-Light Fusion & Terra-Engineering', 'Tachyon Comms & Bio-Cybernetics', 'Quantum Telemetry & Orbital Lifts', 'Hard-Vacuum Robotics & Exo-Splicing'],

        faithFantasy: [
            { name: 'Order of the Silver Lantern', symbol: '🕯️', domain: 'Dawn, Truth & Lost Travelers', tenets: 'Guard the lantern-roads; never refuse shelter before midnight; record every oath in ink.' },
            { name: 'The Sunken Choir of the Tide', symbol: '🌊', domain: 'Oceans, Storms & Deep Memory', tenets: 'Cast bronze offerings to high water; heed the bells beneath the shoals; respect the shifting coast.' },
            { name: 'Covenant of the Ash-Root', symbol: '🌿', domain: 'Forests, Renewal & Ancestral Spirits', tenets: 'Plant three saplings for every felled oak; burn no ancient grove; honor the bones beneath the moss.' },
            { name: 'Keepers of the First Forge', symbol: '⚒️', domain: 'Mountains, Craft & Steadfast Oath', tenets: 'Measure twice, temper once; a broken blade shames the smith; share hearth-fire in winter.' },
            { name: 'Conclave of the Pale Star', symbol: '✨', domain: 'Prophecy, Night Skies & Arcane Lore', tenets: 'Chart every eclipse; lock dangerous truths behind silver wards; question every crown.' }
        ],
        faithSciFi: [
            { name: 'Church of the Singularity', symbol: '⚛️', domain: 'Quantum Telemetry & Machine Consciousness', tenets: 'Preserve all black-box cores; purge corrupted data; seek the Prime Algorithm.' },
            { name: 'Void-Walkers’ Communion', symbol: '☄️', domain: 'Deep Space, Radiation & Zero-G Survival', tenets: 'Never seal an airlock against a drifting pod; honor the silent dead in orbit.' },
            { name: 'The Terra-Orthodoxy', symbol: '🌱', domain: 'Biospheres, Terraforming & Ecological Balance', tenets: 'Water is sacred currency; guard the bio-domes above all profit; heal scarred worlds.' },
            { name: 'Archivists of the First Signal', symbol: '📡', domain: 'Xeno-Linguistics & Pre-Exodus History', tenets: 'Decode every tachyon echo; protect alien monoliths from salvage strip-miners.' }
        ],

        guildFantasy: [
            { name: 'Gilded Compass Cartographers', type: 'Explorers & Mapmakers', symbol: '🧭', secret: 'Hiding an uncharted island vault erased from public royal atlases.' },
            { name: 'The Crimson Ledger Syndicate', type: 'Banking & Smuggling', symbol: '🪙', secret: 'Quietly funding mercenary companies on both sides of the next border war.' },
            { name: 'Obsidian Hammerwrights', type: 'Artisans & Siege Engineers', symbol: '🛡️', secret: 'Possess the lost alloy recipe used to seal pre-cataclysm gates.' },
            { name: 'Wardens of the Misty Causeway', type: 'Caravan Escorts & Rangers', symbol: '🏹', secret: 'Extracting ancient tribute from a creature sleeping beneath the border bridge.' },
            { name: 'Alchemists of the Salt-Glass', type: 'Apothecaries & Scholars', symbol: '⚗️', secret: 'Distilling memory-erasing tinctures for worried nobles.' }
        ],
        guildSciFi: [
            { name: 'Helios Orbital Freight Union', type: 'Starport Logistics', symbol: '🚀', secret: 'Running untaxed off-world tech through blinded orbital radar corridors.' },
            { name: 'Deep-Core Extraction Guild', type: 'Mining & Robotics', symbol: '⛏️', secret: 'Broke into an artificial subterranean chamber three weeks ago and sealed the shaft.' },
            { name: 'Aegis Bio-Dome Agrarian Trust', type: 'Terraforming & Food Supply', symbol: '🧬', secret: 'Engineered a crop strain that quietly resists every rival syndicate’s soil.' },
            { name: 'The Ghost-Signal Brokers', type: 'Info-Brokers & Hackers', symbol: '🛰️', secret: 'Intercepting encrypted fleet orders between rival governors.' },
            { name: 'Zero-G Salvagers’ Brotherhood', type: 'Derelict Recovery', symbol: '🔧', secret: 'Holding an intact pre-Exodus warship core in dry-dock.' }
        ],

        npcRolesFantasy: ['Master Cartographer','Guild Factor','Disgraced Knight','High Inquisitor','Harbor Smuggler','Court Chronicler','Relic Hunter','Archivist Mage','Tavernkeeper','Scout Captain'],
        npcRolesSciFi: ['Chief Telemetry Officer','Void-Ship Captain','Rogue Xenobiologist','Syndicate Fixer','Starport Quartermaster','Cybernetic Surgeon','Reactor Engineer','Deep-Scan Pilot','Bounty Broker','Dome Botanist'],
        npcOriginsFantasy: ['Highland-Born','Coastal Seafarer','Old-Blood Noble','Guild-Raised','Frontier Wanderer','Cloister Scholar'],
        npcOriginsSciFi: ['Terran-Born','Void-Born Belter','Augmented Colonial','Cryo-Sleeper','Station-Raised','Synthetic Envoy'],
        npcTraits: [
            'Never removes stained leather gloves; speaks in quiet, measured cadences.',
            'Keeps three brass pocket-chronometers ticking out of sync.',
            'Carries a scarred map case chained directly to their wrist.',
            'Laughs only when negotiations turn dangerous; drinks bitter spiced tea.',
            'Collects mismatched coins and forgotten boundary tokens.',
            'Speaks with fierce precision and finishes sentences with old proverbs.',
            'Has ink-stained fingers and an uncanny memory for names and debts.',
            'Refuses to sit with their back to any door or window.'
        ],
        npcSecrets: [
            'Possesses half of a torn treaty that could topple a sitting ruler.',
            'Secretly owes a blood-debt to the rival syndicate across the border.',
            'Knows the true location of a sealed vault beneath the local landmark.',
            'Is smuggling messages for an underground reformist movement.',
            'Survived an expedition everyone else believes perished.',
            'Is hunting the person who forged their family seal.'
        ],

        hooksFantasy: [
            'A courier arrives half-frozen with a wax-sealed map whose ink changes under moonlight.',
            'Toll-collectors vanish overnight along the border road, leaving only silver bells behind.',
            'An ancient subterranean cistern is uncovered beneath the market square, echoing with dry wind.',
            'Mercenary banners gather outside town under a crest no living herald recognizes.',
            'A river barge drifts into harbor crewed by silent clockwork mariners.'
        ],
        hooksSciFi: [
            'An unencrypted distress beacon pulses on a dead frequency from beneath the local crater.',
            'A cargo shuttle lands unannounced with zero transponder ID and frost-sealed cryo pods.',
            'Atmospheric scrubbers detect an artificial isotope spike two clicks north of the perimeter.',
            'A syndicate broker offers triple credits to retrieve a black-box core before orbital security arrives.',
            'Subsurface seismic sensors map a hollow geometric shaft descending three kilometers straight down.'
        ],

        makePlace(rng, coastal = false, isSciFi = false) {
            if (isSciFi) {
                const root = this.sciRoots[Math.floor(rng() * this.sciRoots.length)];
                const capRoot = root.charAt(0).toUpperCase() + root.slice(1);
                if (coastal && rng() > 0.4) return `${capRoot} ${this.sciPortSuffixes[Math.floor(rng() * this.sciPortSuffixes.length)]}`;
                const num = rng() > 0.62 ? `-${Math.floor(1 + rng() * 9)}` : ` ${this.sciSuffixes[Math.floor(rng() * this.sciSuffixes.length)]}`;
                return capRoot + num;
            }
            const a = this.syl1[Math.floor(rng() * this.syl1.length)];
            const b = rng() > 0.45 ? this.syl2[Math.floor(rng() * this.syl2.length)] : '';
            const c = coastal && rng() > 0.5
                ? ['haven','port','bay','quay','watch','wick'][Math.floor(rng() * 6)]
                : this.syl3[Math.floor(rng() * this.syl3.length)];
            return a + b + c;
        },
        makeRealm(rng, isSciFi = false) {
            if (isSciFi) {
                const raw = this.sciRoots[Math.floor(rng() * this.sciRoots.length)];
                const root = raw.charAt(0).toUpperCase() + raw.slice(1);
                return { shortName: root, fullName: this.sciFactions[Math.floor(rng() * this.sciFactions.length)] + root };
            }
            const forms = ['Kingdom of ', 'Grand Duchy of ', 'Republic of ', 'Principality of ', 'Dominion of ', 'Freeholds of '];
            const root = this.makePlace(rng, false, false);
            return { shortName: root, fullName: forms[Math.floor(rng() * forms.length)] + root };
        },
        makeRuler(rng, isSciFi = false) {
            if (isSciFi) {
                return `${this.sciTitles[Math.floor(rng() * this.sciTitles.length)]} ${this.rulerNames[Math.floor(rng() * this.rulerNames.length)]} ${this.sciSurnames[Math.floor(rng() * this.sciSurnames.length)]}`;
            }
            return `${this.rulerPre[Math.floor(rng() * this.rulerPre.length)]} ${this.rulerNames[Math.floor(rng() * this.rulerNames.length)]} ${this.epithets[Math.floor(rng() * this.epithets.length)]}`;
        },
        makeMotto(rng, isSciFi = false) {
            const list = isSciFi ? this.sciMottos : this.mottos;
            return list[Math.floor(rng() * list.length)];
        },
        makeOcean(rng, isSciFi = false) {
            if (isSciFi) {
                const code = ['Alpha', 'Beta', 'VII', 'Prime', 'Zero', 'IX'][Math.floor(rng() * 6)];
                return `${this.sciBasins[Math.floor(rng() * this.sciBasins.length)]} ${code}`;
            }
            return `${this.oceanPre[Math.floor(rng() * this.oceanPre.length)]} ${this.oceanPost[Math.floor(rng() * this.oceanPost.length)]}`;
        },
        makePersonName(rng, isSciFi = false) {
            const first = this.rulerNames[Math.floor(rng() * this.rulerNames.length)];
            const lastPool = isSciFi ? this.sciSurnames : this.surnames;
            const last = lastPool[Math.floor(rng() * lastPool.length)];
            return `${first} ${last}`;
        },
        makeHook(rng, isSciFi = false) {
            const pool = isSciFi ? this.hooksSciFi : this.hooksFantasy;
            return pool[Math.floor(rng() * pool.length)];
        }
    };

    Atlas.NameGen = NameGen;

    let codexSubFilter = 'all';
    let placesSearch = '';
    let codexSearch = '';

    function extractShortName(fullName) {
        const cleaned = String(fullName || '').trim();
        if (!cleaned) return 'Realm';
        const prefixes = [
            'Kingdom of ', 'Grand Duchy of ', 'Republic of ', 'Principality of ',
            'Dominion of ', 'Freeholds of ', 'Orbital Directorate of ', 'Free Colonies of ',
            'Technocratic Combine of ', 'Helios Syndicate of ', 'Sovereign Hegemony of ',
            'Frontier Accord of ', 'Empire of ', 'Duchy of ', 'The '
        ];
        for (const p of prefixes) {
            if (cleaned.toLowerCase().startsWith(p.toLowerCase())) {
                const rest = cleaned.slice(p.length).trim();
                if (rest) return rest;
            }
        }
        return cleaned;
    }

    function createProceduralNPC(world, rng, forcedLandmark = null) {
        const isSciFi = world.mode === 'scifi';
        const lm = forcedLandmark || (world.landmarks.length ? world.landmarks[Math.floor(rng() * world.landmarks.length)] : null);
        const rolePool = isSciFi ? NameGen.npcRolesSciFi : NameGen.npcRolesFantasy;
        const originPool = isSciFi ? NameGen.npcOriginsSciFi : NameGen.npcOriginsFantasy;
        const orgPool = [...(world.guilds || []), ...(world.faiths || [])];
        const org = orgPool.length ? orgPool[Math.floor(rng() * orgPool.length)] : null;

        const name = NameGen.makePersonName(rng, isSciFi);
        const role = rolePool[Math.floor(rng() * rolePool.length)];
        const origin = originPool[Math.floor(rng() * originPool.length)];
        const trait = NameGen.npcTraits[Math.floor(rng() * NameGen.npcTraits.length)];
        const secret = NameGen.npcSecrets[Math.floor(rng() * NameGen.npcSecrets.length)];

        return {
            id: `npc-${Date.now().toString(36)}-${Math.floor(rng() * 9999)}`,
            name, role, origin,
            landmarkId: lm ? lm.id : null,
            realmId: lm ? lm.realmId : -1,
            affiliation: org ? org.name : 'Independent',
            trait, secret,
            lore: `${name} serves as a ${role} operating out of ${lm ? lm.name : 'the frontier'}, known among locals as ${origin}.\n\nDemeanor: ${trait}\n\nHidden Agenda: ${secret}`
        };
    }

    // =========================================================================
    // DEEP CONTEXTUAL LORE SYNTHESIS
    // =========================================================================
    Atlas.synthesizeWorldLore = function (world, rng) {
        const { cells, realms, landmarks } = world;
        const isSciFi = world.mode === 'scifi';

        world.worldName = isSciFi
            ? `${NameGen.sciRoots[Math.floor(rng() * NameGen.sciRoots.length)]}-${Math.floor(10 + rng() * 89)}b`
            : NameGen.makePlace(rng, false, false);

        world.oceans = [
            { name: NameGen.makeOcean(rng, isSciFi), x: Atlas.MAP_W * 0.16, y: Atlas.MAP_H * 0.22 },
            { name: NameGen.makeOcean(rng, isSciFi), x: Atlas.MAP_W * 0.82, y: Atlas.MAP_H * 0.78 }
        ];

        const mythPool = isSciFi ? NameGen.creationMythsSciFi : NameGen.creationMythsFantasy;
        const techPool = isSciFi ? NameGen.magicOrTechSciFi : NameGen.magicOrTechFantasy;
        world.cosmology = {
            myth: mythPool[Math.floor(rng() * mythPool.length)],
            paradigm: techPool[Math.floor(rng() * techPool.length)],
            calendar: isSciFi ? '412-Day Orbital Cycle (36hr Rotation)' : '12 Lunar Months · 4 Seasonal Tides'
        };

        const faithTemplates = [...(isSciFi ? NameGen.faithSciFi : NameGen.faithFantasy)].sort(() => rng() - 0.5);
        const faithCount = Math.min(faithTemplates.length, Math.max(3, Math.min(5, realms.length)));
        world.faiths = faithTemplates.slice(0, faithCount).map((tpl, idx) => {
            const lm = landmarks.length ? landmarks[idx % landmarks.length] : null;
            const r = realms.length ? realms[idx % realms.length] : null;
            return {
                id: `faith-${idx}`, name: tpl.name, symbol: tpl.symbol, domain: tpl.domain,
                holySiteId: lm ? lm.id : null, patronRealmId: r ? r.id : -1,
                lore: `Core Domain: ${tpl.domain}\n\nSacred Tenets: ${tpl.tenets}\n\nCentered around ${lm ? lm.name : 'hidden shrines'} under the protection of ${r ? r.shortName : 'wandering pilgrims'}.`
            };
        });

        const guildTemplates = [...(isSciFi ? NameGen.guildSciFi : NameGen.guildFantasy)].sort(() => rng() - 0.5);
        const hubs = landmarks.filter(l => l.type !== 'ruin');
        world.guilds = guildTemplates.slice(0, 4).map((tpl, idx) => {
            const hq = hubs.length ? hubs[idx % hubs.length] : (landmarks[0] || null);
            const influence = ['Dominant', 'Rising', 'Clandestine'][idx % 3];
            return {
                id: `guild-${idx}`, name: tpl.name, type: tpl.type, symbol: tpl.symbol, influence,
                hqId: hq ? hq.id : null, realmId: hq ? hq.realmId : -1,
                lore: `Chartered in ${hq ? hq.name : 'the Free Cities'}, the ${tpl.name} wield ${influence.toLowerCase()} influence over regional ${tpl.type.toLowerCase()}.\n\nWhispered Secret: ${tpl.secret}`
            };
        });

        const stances = ['Trade Pact', 'Border Rivalry', 'Fragile Truce', 'Cold War'];
        realms.forEach((r, idx) => {
            const biomeCounts = {};
            let coastalCount = 0;
            r.cells.forEach(cid => {
                const b = cells[cid].biome;
                biomeCounts[b] = (biomeCounts[b] || 0) + 1;
                if (cells[cid].isCoastal) coastalCount++;
            });

            const faith = world.faiths[idx % world.faiths.length];
            r.faithId = faith ? faith.id : null;
            r.government = (isSciFi ? NameGen.govSciFi : NameGen.govFantasy)[Math.floor(rng() * 6)];

            // Diplomatic ties with other realms
            r.relations = [];
            if (realms.length > 1) {
                const other = realms[(idx + 1) % realms.length];
                r.relations.push({ realmId: other.id, stance: stances[Math.floor(rng() * stances.length)] });
            }

            const traits = [];
            if (isSciFi) {
                if ((biomeCounts.mountain || 0) > 14) { r.exports.push('Titanium & Helium-3'); traits.push('high-yield tectonic mines'); }
                if ((biomeCounts.forest || 0) + (biomeCounts.taiga || 0) + (biomeCounts.jungle || 0) > 20) { r.exports.push('Bio-Polymers & Spores'); traits.push('xenobotanical domes'); }
                if ((biomeCounts.desert || 0) > 15) { r.exports.push('Solar Silica & Rare Earths'); traits.push('solar-collector basins'); }
                if (coastalCount > 12) { r.exports.push('Deuterium & Hydro-Fuels'); traits.push('orbital launch bays'); }
                if (r.exports.length === 0) r.exports.push('Hydroponic Grain & Synthetics');
                if (traits.length === 0) traits.push('terraformed sectors');
                const rel = r.relations[0];
                const relText = rel ? `${realms[rel.realmId].shortName} (${rel.stance})` : 'the Uncharted Zone';
                r.lore = `${r.fullName} (${r.government}) administers ${r.cells.length} grid-sectors across ${world.worldName}, anchored by ${traits.join(' and ')}. Commanded by ${r.ruler}.\n\nPredominant Creed: ${faith ? faith.name : 'Secular Charter'}. Mag-rail convoys ship ${r.exports.join(' and ')}. Diplomatic posture toward ${relText}.`;
            } else {
                if ((biomeCounts.mountain || 0) > 14) { r.exports.push('Runed Iron & Slate'); traits.push('fortified mountain passes'); }
                if ((biomeCounts.forest || 0) + (biomeCounts.taiga || 0) > 22) { r.exports.push('Heartwood Timber & Furs'); traits.push('ancient sylvan groves'); }
                if ((biomeCounts.desert || 0) > 15) { r.exports.push('Sun-Glass & Myrrh'); traits.push('caravan dunes'); }
                if (coastalCount > 12) { r.exports.push('Ambergris & Spices'); traits.push('deepwater harbors'); }
                if (r.exports.length === 0) r.exports.push('Golden Grain & Wool');
                if (traits.length === 0) traits.push('fertile river valleys');
                const rel = r.relations[0];
                const relText = rel ? `${realms[rel.realmId].shortName} (${rel.stance})` : 'the Wilds';
                r.lore = `${r.fullName} is a ${r.government} renowned across ${world.worldName} for its ${traits.join(' and ')}. Ruled by ${r.ruler}, its banner flies above ${r.cells.length} leagues.\n\nDominant Faith: ${faith ? faith.name : 'Old Ways'}. Guilds prosper trading ${r.exports.join(' and ')}. Current diplomacy: ${relText}.`;
            }
        });

        landmarks.forEach(lm => {
            const c = cells[lm.cellId];
            const rName = lm.realmId !== -1 ? realms[lm.realmId].shortName : (isSciFi ? 'the Unclaimed Sector' : 'the Unclaimed Frontier');
            const hook1 = NameGen.makeHook(rng, isSciFi);
            const hook2 = NameGen.makeHook(rng, isSciFi);
            const tavernPool = isSciFi ? NameGen.tavernsSciFi : NameGen.tavernsFantasy;
            lm.tavern = lm.type === 'ruin' ? (isSciFi ? 'Abandoned Relay Camp' : 'Broken Pillar Camp') : tavernPool[Math.floor(rng() * tavernPool.length)];
            lm.population = lm.type === 'capital' ? `${Math.floor(28 + rng() * 65)},000`
                : lm.type === 'port' ? `${Math.floor(9 + rng() * 24)},000`
                : lm.type === 'ruin' ? 'Uninhabited (0–20 scavengers)'
                : `${Math.floor(12 + rng() * 48) * 100}`;

            if (isSciFi) {
                if (lm.type === 'capital') lm.lore = `Primary Command Nexus of ${rName} (Pop. ${lm.population}), fortified with orbital defense grids. Off-duty pilots gather at ${lm.tavern}.\n\nIntercepted Comms:\n• ${hook1}\n• ${hook2}`;
                else if (lm.type === 'port') lm.lore = `Heavy-lift Starport of ${rName} (Pop. ${lm.population}). Crews trade rumors at ${lm.tavern}.\n\nIntercepted Comms:\n• ${hook1}`;
                else if (lm.type === 'ruin') lm.lore = `Pre-human Xeno-Monolith protruding from ${c.biome} terrain. Exhibits faint tachyon emissions.\n\nField Log:\n• ${hook1}`;
                else lm.lore = `Pressurized Colony Outpost (Pop. ${lm.population}) monitoring the ${c.biome} frontier of ${rName}. Hub: ${lm.tavern}.\n\nIntercepted Comms:\n• ${hook1}`;
            } else {
                if (lm.type === 'capital') lm.lore = `Seat of power for ${rName} (Pop. ${lm.population}), built upon ${c.biome} terrain. Travelers swap tales at ${lm.tavern}.\n\nLocal Rumors:\n• ${hook1}\n• ${hook2}`;
                else if (lm.type === 'port') lm.lore = `A salt-stained maritime haven of ${rName} (Pop. ${lm.population}), famed for ${lm.tavern}.\n\nLocal Rumor:\n• ${hook1}`;
                else if (lm.type === 'ruin') lm.lore = `Shattered monoliths of pre-cataclysm stone rising out of ${c.biome}. Runes glow faintly before storms.\n\nLocal Rumor:\n• ${hook1}`;
                else lm.lore = `A walled hold of ${rName} (Pop. ${lm.population}) overlooking ${c.biome} approaches. Hearth: ${lm.tavern}.\n\nLocal Rumor:\n• ${hook1}`;
            }
        });

        (world.ships || []).forEach(s => {
            const captain = NameGen.makePersonName(rng, isSciFi);
            const rName = s.realmId !== -1 ? realms[s.realmId].shortName : 'Free Seas';
            const cargos = isSciFi ? ['Helium-3 Canisters', 'Cryo-Seeds & Medical Nanites', 'Rare-Earth Ingots'] : ['Spiced Wine & Silk', 'Silver Bullion & Tea', 'Timber & Dwarven Iron'];
            s.captain = captain;
            s.cargo = cargos[Math.floor(rng() * cargos.length)];
            s.lore = `${s.name} sails under the colors of ${rName}, captained by ${captain}.\n\nManifest: ${s.cargo}\n\nLogbook Entry: Crew sighted strange lights beneath the hull three nights past during dead calm.`;
        });

        (world.seaMonsters || []).forEach(m => {
            m.lore = `${m.name} (${m.caption}) haunts the deep currents here. Sailors drop copper tokens overboard for safe passage.\n\nWeakness / Countermeasure: ${isSciFi ? 'Sub-harmonic depth charges disrupt its sensory fins.' : 'Blinding pitch-fire and iron harpoons at dawn.'}`;
        });

        world.npcs = [];
        const npcCount = Math.min(12, Math.max(6, landmarks.length));
        for (let i = 0; i < npcCount; i++) {
            world.npcs.push(createProceduralNPC(world, rng, landmarks[i % landmarks.length]));
        }

        const r0 = realms[0]?.shortName || world.worldName;
        const r1 = realms[1]?.shortName || r0;
        const lmCap = landmarks.find(l => l.type === 'capital') || landmarks[0];
        const lmRuin = landmarks.find(l => l.type === 'ruin') || landmarks[landmarks.length - 1];
        const f0 = world.faiths[0]?.name || 'the First Creed';
        const g0 = world.guilds[0]?.name || 'the First Guild';
        const n0 = world.npcs[0]?.name || 'an unnamed traveler';

        if (isSciFi) {
            world.worldLore = `Orbital Survey Designation: ${world.worldName}. Following the First Exodus, ${realms.length} colonial syndicates staked claims across its terraformed basins.\n\nOrbital Alert: Sensor buoys above ${world.oceans[0].name} report unauthorized freighter transponders.`;
            world.timeline = [
                { id: 'tl-0', year: 'CY 000 · LANDFALL', title: `Colony Dropships Touch ${world.worldName}`, desc: `First atmospheric scrubbers ignite above ${lmCap ? lmCap.name : 'Sector Zero'}.` },
                { id: 'tl-1', year: 'CY 064 · THE CHARTER', title: `Rise of ${r0} & ${r1}`, desc: `Regional governors ratify territorial sector boundaries after the Salt-Basin Accord.` },
                { id: 'tl-2', year: 'CY 148 · SCHISM', title: `Founding of ${f0}`, desc: `Pilgrims and telemetry monks establish sanctuaries near ${lmRuin ? lmRuin.name : 'the deep ridge'}.` },
                { id: 'tl-3', year: 'CY 239 · SYNDICATION', title: `${g0} Monopoly`, desc: `Mag-rail and orbital freight networks link major starports across ${world.worldName}.` },
                { id: 'tl-4', year: 'CY 371 · ANOMALY', title: `The ${lmRuin ? lmRuin.name : 'Xeno'} Signal`, desc: `Unexplained tachyon pulses disrupt orbital navigation above ${world.oceans[0].name}.` },
                { id: 'tl-5', year: 'CY 412 · PRESENT', title: `Shadows Over ${lmCap ? lmCap.name : world.worldName}`, desc: `Whispers spread that ${n0} recovered encrypted coordinates to a buried pre-Exodus vault.` }
            ];
        } else {
            world.worldLore = `Atlas of ${world.worldName}: Shaped by ancient tectonic upheavals and divided among ${realms.length} rising powers.\n\nPrevailing Tension: Fleets vie for supremacy across the ${world.oceans[0].name} while ancient seals weaken in the highlands.`;
            world.timeline = [
                { id: 'tl-0', year: '1E 001 · MYTHIC DAWN', title: `The Sundering of ${world.worldName}`, desc: `Ancient peaks rose from the ${world.oceans[0].name}, leaving monoliths at ${lmRuin ? lmRuin.name : 'the high passes'}.` },
                { id: 'tl-1', year: '2E 118 · FOUNDING', title: `Crowning of ${r0}`, desc: `Stone walls were raised at ${lmCap ? lmCap.name : 'the river fork'} to guard the first trade crossings.` },
                { id: 'tl-2', year: '2E 284 · REVELATION', title: `Prophecy of ${f0}`, desc: `The first temple bells rang across ${r1}, uniting scattered shrines under one creed.` },
                { id: 'tl-3', year: '3E 095 · GUILD CHARTER', title: `Formation of ${g0}`, desc: `Merchants and master artisans signed the Brass Compact, opening caravan roads across borders.` },
                { id: 'tl-4', year: '3E 340 · THE LONG WINTER', title: `Siege of the Border Marches`, desc: `A seven-year frost tested alliances between ${r0} and ${r1}, leaving haunted watchtowers.` },
                { id: 'tl-5', year: '4E 012 · PRESENT DAY', title: `Rumors in ${lmCap ? lmCap.name : world.worldName}`, desc: `Travelers claim ${n0} holds an ancient seal tied to the ruins of ${lmRuin ? lmRuin.name : 'the frontier'}.` }
            ];
        }
    };

    // =========================================================================
    // MARKDOWN WIKI EXPORTER (FOR OBSIDIAN / NOTION / CAMPAIGN BINDERS)
    // =========================================================================
    function exportWorldMarkdown(world) {
        const lines = [];
        lines.push(`# Atlas of ${world.worldName}`);
        lines.push(`**Seed:** \`${world.seed}\` | **Mode:** ${world.mode.toUpperCase()}\n`);
        lines.push(`## World Overview\n${world.worldLore}\n`);
        if (world.cosmology) {
            lines.push(`- **Creation / Origins:** ${world.cosmology.myth}`);
            lines.push(`- **Arcane / Tech Paradigm:** ${world.cosmology.paradigm}`);
            lines.push(`- **Calendar:** ${world.cosmology.calendar}\n`);
        }

        lines.push(`## Realms & Factions`);
        world.realms.forEach(r => {
            lines.push(`### ${r.name}\n- **Ruler:** ${r.ruler}\n- **Government:** ${r.government || '—'}\n- **Motto:** *"${r.motto}"*\n- **Exports:** ${r.exports.join(', ')}\n\n${r.lore}\n`);
        });

        lines.push(`## Landmarks & Sites`);
        world.landmarks.forEach(l => {
            lines.push(`### ${l.name} (${l.type.toUpperCase()})\n- **Population:** ${l.population || '—'} | **Hub:** ${l.tavern || '—'}\n\n${l.lore}\n`);
        });

        if ((world.faiths || []).length) {
            lines.push(`## Religions & Creeds`);
            world.faiths.forEach(f => lines.push(`### ${f.symbol} ${f.name}\n*${f.domain}*\n\n${f.lore}\n`));
        }
        if ((world.guilds || []).length) {
            lines.push(`## Guilds & Syndicates`);
            world.guilds.forEach(g => lines.push(`### ${g.symbol} ${g.name} (${g.influence})\n*${g.type}*\n\n${g.lore}\n`));
        }
        if ((world.npcs || []).length) {
            lines.push(`## Notable NPCs`);
            world.npcs.forEach(n => lines.push(`### ${n.name} — ${n.role}\n- **Origin:** ${n.origin} | **Affiliation:** ${n.affiliation}\n\n${n.lore}\n`));
        }
        if ((world.ships || []).length || (world.seaMonsters || []).length) {
            lines.push(`## Maritime Logs & Bestiary`);
            (world.ships || []).forEach(s => lines.push(`### ${s.name}\n- **Captain:** ${s.captain} | **Cargo:** ${s.cargo}\n\n${s.lore}\n`));
            (world.seaMonsters || []).forEach(m => lines.push(`### ${m.name}\n*${m.caption}*\n\n${m.lore}\n`));
        }
        if ((world.pins || []).length) {
            lines.push(`## Custom Cartographer Pins`);
            world.pins.forEach(p => lines.push(`### ${p.icon || '📍'} ${p.name}\n${p.lore}\n`));
        }
        if ((world.timeline || []).length) {
            lines.push(`## Historical Timeline`);
            world.timeline.forEach(ev => lines.push(`- **${ev.year} — ${ev.title}:** ${ev.desc}`));
        }

        const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
        const link = document.createElement('a');
        link.download = `${world.worldName.toLowerCase()}-wiki.md`;
        link.href = URL.createObjectURL(blob);
        link.click();
    }

    // =========================================================================
    // HERALDRY & INTERACTIVE INSPECTOR UI
    // =========================================================================
    function escapeHtml(s) {
        return String(s ?? '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
    }

    function heraldrySVG(color, seedStr, isSciFi) {
        const h = Atlas.hashString(seedStr);
        const clipId = `shieldClip-${h}`;
        if (isSciFi) {
            return `<svg class="heraldry-box" viewBox="0 0 48 54">
                <polygon points="24,3 44,14 44,38 24,50 4,38 4,14" fill="${color}" stroke="#6ef3ff" stroke-width="2"/>
                <polygon points="24,11 36,27 24,43 12,27" fill="none" stroke="#f2e8d5" stroke-width="2"/>
                <circle cx="24" cy="27" r="4" fill="#6ef3ff"/>
            </svg>`;
        }
        const patterns = [
            `<path d="M24,4 L24,48" stroke="#f2e8d5" stroke-width="5"/>`,
            `<path d="M4,22 L44,22 M24,4 L24,48" stroke="#f2e8d5" stroke-width="5"/>`,
            `<polygon points="24,11 33,24 24,37 15,24" fill="#ecc478"/>`,
            `<path d="M6,6 L42,42 M42,6 L6,42" stroke="#ecc478" stroke-width="4"/>`
        ];
        return `<svg class="heraldry-box" viewBox="0 0 48 54">
            <defs><clipPath id="${clipId}"><path d="M4,4 L44,4 L44,28 C44,40 24,50 24,50 C24,50 4,40 4,28 Z"/></clipPath></defs>
            <path d="M4,4 L44,4 L44,28 C44,40 24,50 24,50 C24,50 4,40 4,28 Z" fill="${color}" stroke="#d4a656" stroke-width="2.5"/>
            <g clip-path="url(#${clipId})">${patterns[h % patterns.length]}</g>
            <path d="M4,4 L44,4 L44,28 C44,40 24,50 24,50 C24,50 4,40 4,28 Z" fill="none" stroke="#d4a656" stroke-width="2"/>
        </svg>`;
    }

    function landmarkTypeLabel(type, isSciFi) {
        if (!isSciFi) return type.toUpperCase();
        return { capital: 'COMMAND NEXUS', port: 'STARPORT', town: 'COLONY HUB', ruin: 'XENO-MONOLITH' }[type] || type.toUpperCase();
    }

    function panToPoint(x, y, zoomFloor = 1.6) {
        Atlas.camera.x = x;
        Atlas.camera.y = y;
        Atlas.camera.zoom = Math.max(Atlas.camera.zoom, zoomFloor);
        Atlas.drawViewport();
    }

    function bindEntityChips(container) {
        container.querySelectorAll('[data-open-kind]').forEach(btn => {
            btn.addEventListener('click', () => {
                const rawId = btn.dataset.openId;
                const id = btn.dataset.openKind === 'realm' ? parseInt(rawId, 10) : rawId;
                Atlas.selectedEntity = { kind: btn.dataset.openKind, id };
                Atlas.activeTab = 'inspector';
                Atlas.renderLorePanel();
            });
        });
        container.querySelectorAll('[data-focus-lm]').forEach(btn => {
            btn.addEventListener('click', () => {
                const lm = Atlas.world.landmarks.find(l => l.id === btn.dataset.focusLm);
                if (lm) panToPoint(lm.x, lm.y, 1.8);
            });
        });
    }

    function attachHookButton(btnId, targetTextareaId, entity, isSciFi) {
        const btn = document.getElementById(btnId);
        const ta = document.getElementById(targetTextareaId);
        if (!btn || !ta) return;
        btn.addEventListener('click', () => {
            const rng = Atlas.createPRNG(`${Atlas.world.seed}-hook-${Date.now()}`);
            const hook = NameGen.makeHook(rng, isSciFi);
            entity.lore = (entity.lore ? entity.lore.trimEnd() + '\n\n' : '') + `• New Hook: ${hook}`;
            ta.value = entity.lore;
            ta.scrollTop = ta.scrollHeight;
        });
    }

    Atlas.renderLorePanel = function () {
        const world = Atlas.world;
        const container = Atlas.el.loreContainer;
        if (!world || !container) return;

        const isSciFi = world.mode === 'scifi';
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === Atlas.activeTab));

        // 1. WORLD TAB (With Editable Cosmology & Markdown Wiki Export)
        if (Atlas.activeTab === 'world') {
            const cos = world.cosmology || (world.cosmology = { myth: '', paradigm: '', calendar: '' });
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="flex:1">
                            <input class="lore-name-input" id="editWorldName" type="text" value="${escapeHtml(world.worldName)}">
                            <div class="lore-subtitle">${isSciFi ? 'Orbital Planetary Survey Dossier' : 'Chronicle of the Known World'}</div>
                        </div>
                    </div>
                    <div class="lore-meta">
                        <div class="meta-tag"><span>${isSciFi ? 'Factions' : 'Realms'}</span>${world.realms.length} Powers · ${(world.plates || []).length} Plates</div>
                        <div class="meta-tag"><span>World Scale</span>${world.landmarks.length} Sites · ${(world.npcs || []).length} NPCs</div>
                    </div>
                    
                    <label class="control-label"><span>${isSciFi ? 'Planetary Survey' : 'World Overview'}</span></label>
                    <textarea class="lore-textarea" id="editWorldLore">${escapeHtml(world.worldLore)}</textarea>

                    <label class="control-label" style="margin-top:8px"><span>${isSciFi ? 'Origins / Terraforming' : 'Creation Myth'}</span></label>
                    <textarea class="lore-textarea" style="min-height:66px" id="editWorldMyth">${escapeHtml(cos.myth)}</textarea>

                    <div class="control-row" style="margin-top:8px">
                        <div class="control-label"><span>${isSciFi ? 'Tech Paradigm' : 'Magic & Craft'}</span></div>
                        <input type="text" id="editWorldParadigm" value="${escapeHtml(cos.paradigm)}">
                    </div>
                    <div class="control-row">
                        <div class="control-label"><span>Calendar &amp; Cycles</span></div>
                        <input type="text" id="editWorldCal" value="${escapeHtml(cos.calendar)}">
                    </div>
                    <button class="btn" id="btnExportMd" style="margin-top:10px;width:100%;justify-content:center">📝 Export Full Lore Wiki (.md)</button>
                    <button class="btn" id="btnOpenWorldStars" style="margin-top:8px;width:100%;justify-content:center">✨ Open Celestial Star Chart &amp; Orrery</button>
                </div>`;
            document.getElementById('editWorldName').addEventListener('change', e => {
                world.worldName = e.target.value.trim() || world.worldName;
                Atlas.renderMasterArtwork();
                Atlas.drawViewport();
            });
            document.getElementById('editWorldLore').addEventListener('input', e => { world.worldLore = e.target.value; });
            document.getElementById('editWorldMyth').addEventListener('input', e => { cos.myth = e.target.value; });
            document.getElementById('editWorldParadigm').addEventListener('input', e => { cos.paradigm = e.target.value; });
            document.getElementById('editWorldCal').addEventListener('input', e => { cos.calendar = e.target.value; });
            document.getElementById('btnExportMd').addEventListener('click', () => exportWorldMarkdown(world));
            document.getElementById('btnOpenWorldStars').addEventListener('click', () => {
                if (typeof Atlas.openStarChart === 'function') Atlas.openStarChart();
            });
            return;
        }

        // 2. REALMS TAB
        if (Atlas.activeTab === 'realms') {
            container.innerHTML = world.realms.map(r => `
                <div class="list-item" data-realm="${r.id}">
                    <div><span class="swatch" style="background:${r.color}"></span><b>${escapeHtml(r.name)}</b></div>
                    <span style="color:var(--text-muted);font-size:0.78rem">${r.cells.length} ${isSciFi ? 'sec' : 'lgs'}</span>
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

        // 3. LANDMARKS TAB (Focus-Safe Live Search)
        if (Atlas.activeTab === 'places') {
            container.innerHTML = `
                <input class="search-box" id="searchPlaces" type="text" placeholder="Filter landmarks…" value="${escapeHtml(placesSearch)}">
                <div id="placesResults"></div>`;
            const box = document.getElementById('searchPlaces');
            const resultsDiv = document.getElementById('placesResults');

            const paintPlaces = () => {
                const q = placesSearch.toLowerCase();
                const filtered = world.landmarks.filter(l => l.name.toLowerCase().includes(q) || l.type.toLowerCase().includes(q));
                resultsDiv.innerHTML = filtered.length ? filtered.map(l => `
                    <div class="list-item" data-lm="${l.id}">
                        <div><b>${escapeHtml(l.name)}</b></div>
                        <span style="color:var(--gold);font-size:0.74rem;text-transform:uppercase">${landmarkTypeLabel(l.type, isSciFi)}</span>
                    </div>`).join('') : '<div style="color:var(--text-muted);font-size:0.86rem;padding:6px">No matching landmarks.</div>';

                resultsDiv.querySelectorAll('[data-lm]').forEach(node => {
                    node.addEventListener('click', () => {
                        const lm = world.landmarks.find(x => x.id === node.dataset.lm);
                        if (lm) {
                            Atlas.selectedEntity = { kind: 'landmark', id: lm.id };
                            Atlas.activeTab = 'inspector';
                            panToPoint(lm.x, lm.y, 1.8);
                            Atlas.renderLorePanel();
                        }
                    });
                });
            };

            box.addEventListener('input', e => { placesSearch = e.target.value; paintPlaces(); });
            paintPlaces();
            return;
        }

        // 4. CODEX TAB (Focus-Safe Search + Create Faith/Guild/NPC + Export)
        if (Atlas.activeTab === 'codex') {
            container.innerHTML = `
                <input class="search-box" id="searchCodex" type="text" placeholder="Search faiths, guilds, NPCs…" value="${escapeHtml(codexSearch)}">
                <div class="codex-filter">
                    <button class="tab-btn ${codexSubFilter==='all'?'active':''}" data-cf="all">All</button>
                    <button class="tab-btn ${codexSubFilter==='faiths'?'active':''}" data-cf="faiths">${isSciFi?'Creeds':'Faiths'}</button>
                    <button class="tab-btn ${codexSubFilter==='guilds'?'active':''}" data-cf="guilds">${isSciFi?'Syndicates':'Guilds'}</button>
                    <button class="tab-btn ${codexSubFilter==='npcs'?'active':''}" data-cf="npcs">NPCs</button>
                </div>
                <div id="codexResults"></div>`;

            const sbox = document.getElementById('searchCodex');
            const resultsDiv = document.getElementById('codexResults');

            const paintCodex = () => {
                const q = codexSearch.toLowerCase();
                const faiths = (world.faiths || []).filter(f => f.name.toLowerCase().includes(q) || f.domain.toLowerCase().includes(q));
                const guilds = (world.guilds || []).filter(g => g.name.toLowerCase().includes(q) || g.type.toLowerCase().includes(q));
                const npcs = (world.npcs || []).filter(n => n.name.toLowerCase().includes(q) || n.role.toLowerCase().includes(q));

                let html = '';
                if (codexSubFilter === 'all' || codexSubFilter === 'faiths') {
                    html += `<div class="sub-heading"><span>${isSciFi ? 'Creeds & Ideologies' : 'Religions & Cults'}</span><button class="btn btn-sm" id="btnAddFaith">＋ Add</button></div>`;
                    html += faiths.map(f => `<div class="list-item" data-open-kind="faith" data-open-id="${f.id}"><div>${f.symbol} <b>${escapeHtml(f.name)}</b></div></div>`).join('');
                }
                if (codexSubFilter === 'all' || codexSubFilter === 'guilds') {
                    html += `<div class="sub-heading"><span>${isSciFi ? 'Syndicates & Unions' : 'Guilds & Orders'}</span><button class="btn btn-sm" id="btnAddGuild">＋ Add</button></div>`;
                    html += guilds.map(g => `<div class="list-item" data-open-kind="guild" data-open-id="${g.id}"><div>${g.symbol} <b>${escapeHtml(g.name)}</b></div><span style="color:var(--text-muted);font-size:0.75rem">${escapeHtml(g.influence)}</span></div>`).join('');
                }
                if (codexSubFilter === 'all' || codexSubFilter === 'npcs') {
                    html += `<div class="sub-heading"><span>Notable NPCs</span><button class="btn btn-sm" id="btnAddRandomNpc">＋ Roll NPC</button></div>`;
                    html += npcs.map(n => `<div class="list-item" data-open-kind="npc" data-open-id="${n.id}"><div><b>${escapeHtml(n.name)}</b><div style="font-size:0.76rem;color:var(--text-muted)">${escapeHtml(n.role)}</div></div></div>`).join('');
                }
                html += `<button class="btn" id="btnCodexExportMd" style="margin-top:10px;width:100%;justify-content:center">📝 Export Wiki (.md)</button>`;
                resultsDiv.innerHTML = html;

                const btnFaith = document.getElementById('btnAddFaith');
                if (btnFaith) btnFaith.addEventListener('click', () => {
                    const f = {
                        id: `faith-${Date.now()}`, name: isSciFi ? 'New Orbital Creed' : 'New Sacred Order',
                        symbol: isSciFi ? '⚛️' : '🕯️', domain: 'Custom Tenets & Mysteries',
                        holySiteId: world.landmarks[0]?.id || null, patronRealmId: -1,
                        lore: 'Describe the core beliefs, rituals, and hidden schisms of this order.'
                    };
                    world.faiths.unshift(f);
                    Atlas.selectedEntity = { kind: 'faith', id: f.id };
                    Atlas.activeTab = 'inspector';
                    Atlas.renderLorePanel();
                });

                const btnGuild = document.getElementById('btnAddGuild');
                if (btnGuild) btnGuild.addEventListener('click', () => {
                    const g = {
                        id: `guild-${Date.now()}`, name: isSciFi ? 'New Frontier Syndicate' : 'New Chartered Guild',
                        type: isSciFi ? 'Commerce & Recon' : 'Trade & Espionage',
                        symbol: isSciFi ? '🛰️' : '🧭', influence: 'Rising',
                        hqId: world.landmarks[0]?.id || null, realmId: -1,
                        lore: 'Detail this organization’s public charter, leadership, and secret goals.'
                    };
                    world.guilds.unshift(g);
                    Atlas.selectedEntity = { kind: 'guild', id: g.id };
                    Atlas.activeTab = 'inspector';
                    Atlas.renderLorePanel();
                });

                const rollBtn = document.getElementById('btnAddRandomNpc');
                if (rollBtn) rollBtn.addEventListener('click', () => {
                    const rng = Atlas.createPRNG(`${world.seed}-npc-${Date.now()}`);
                    const npc = createProceduralNPC(world, rng);
                    world.npcs.unshift(npc);
                    Atlas.selectedEntity = { kind: 'npc', id: npc.id };
                    Atlas.activeTab = 'inspector';
                    Atlas.renderLorePanel();
                });

                document.getElementById('btnCodexExportMd').addEventListener('click', () => exportWorldMarkdown(world));
                bindEntityChips(resultsDiv);
            };

            sbox.addEventListener('input', e => { codexSearch = e.target.value; paintCodex(); });
            container.querySelectorAll('[data-cf]').forEach(btn => {
                btn.addEventListener('click', () => {
                    codexSubFilter = btn.dataset.cf;
                    container.querySelectorAll('[data-cf]').forEach(b => b.classList.toggle('active', b.dataset.cf === codexSubFilter));
                    paintCodex();
                });
            });
            paintCodex();
            return;
        }

        // 5. TIMELINE TAB (Editable + Delete Event)
        if (Atlas.activeTab === 'timeline') {
            const events = world.timeline || [];
            container.innerHTML = `
                <div class="sub-heading" style="margin-top:0">
                    <span>${isSciFi ? 'Orbital Chronology' : 'Chronicle of Ages'}</span>
                    <button class="btn btn-sm" id="btnAddTimeline">＋ Add Event</button>
                </div>
                <div class="timeline-list">
                    ${events.map(ev => `
                        <div class="timeline-item" data-tl="${ev.id}">
                            <div style="display:flex;justify-content:space-between;align-items:center">
                                <div class="timeline-year" contenteditable="true" data-tl-year="${ev.id}">${escapeHtml(ev.year)}</div>
                                <button class="btn btn-sm" data-tl-del="${ev.id}" title="Delete event">✕</button>
                            </div>
                            <input class="timeline-title-input" type="text" value="${escapeHtml(ev.title)}" data-tl-title="${ev.id}">
                            <textarea class="timeline-desc" data-tl-desc="${ev.id}">${escapeHtml(ev.desc)}</textarea>
                        </div>`).join('')}
                </div>`;
            document.getElementById('btnAddTimeline').addEventListener('click', () => {
                world.timeline.push({
                    id: `tl-${Date.now()}`,
                    year: isSciFi ? 'CY 413 · NEW LOG' : '4E 013 · NEW CHRONICLE',
                    title: 'Campaign Milestone',
                    desc: 'Record discoveries, battles, or treaties forged by your party here.'
                });
                Atlas.renderLorePanel();
            });
            container.querySelectorAll('[data-tl-del]').forEach(btn => {
                btn.addEventListener('click', () => {
                    world.timeline = world.timeline.filter(x => x.id !== btn.dataset.tlDel);
                    Atlas.renderLorePanel();
                });
            });
            container.querySelectorAll('[data-tl-year]').forEach(el => {
                el.addEventListener('input', () => { const ev = world.timeline.find(x => x.id === el.dataset.tlYear); if (ev) ev.year = el.textContent; });
            });
            container.querySelectorAll('[data-tl-title]').forEach(el => {
                el.addEventListener('input', () => { const ev = world.timeline.find(x => x.id === el.dataset.tlTitle); if (ev) ev.title = el.value; });
            });
            container.querySelectorAll('[data-tl-desc]').forEach(el => {
                el.addEventListener('input', () => { const ev = world.timeline.find(x => x.id === el.dataset.tlDesc); if (ev) ev.desc = el.value; });
            });
            return;
        }

        // 6. CONTEXTUAL INSPECTOR TAB
        const sel = Atlas.selectedEntity;
        if (sel?.kind === 'realm') {
            const r = world.realms[sel.id];
            if (!r) { Atlas.selectedEntity = { kind: 'world' }; Atlas.renderLorePanel(); return; }
            const faith = (world.faiths || []).find(f => f.id === r.faithId);
            const realmGuilds = (world.guilds || []).filter(g => g.realmId === r.id);
            const realmNpcs = (world.npcs || []).filter(n => n.realmId === r.id);
            const relations = r.relations || [];

            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        ${heraldrySVG(r.color, r.name, isSciFi)}
                        <div style="flex:1">
                            <input class="lore-name-input" id="editRealmName" type="text" value="${escapeHtml(r.name)}">
                            <div class="lore-subtitle">${escapeHtml(r.government || 'Realm')} · "${escapeHtml(r.motto)}"</div>
                        </div>
                    </div>
                    <div class="lore-meta">
                        <div class="meta-tag"><span>${isSciFi ? 'Commander' : 'Sovereign'}</span>${escapeHtml(r.ruler)}</div>
                        <div class="meta-tag"><span>Chief Exports</span>${escapeHtml(r.exports.join(', '))}</div>
                    </div>
                    <div class="sub-heading" style="margin-top:4px">
                        <span>${isSciFi ? 'Faction Dossier' : 'Realm Chronicle'}</span>
                        <button class="btn btn-sm" id="btnRollRealmHook">🎲 Roll Hook</button>
                    </div>
                    <textarea class="lore-textarea" id="editRealmLore">${escapeHtml(r.lore)}</textarea>
                    ${relations.length ? `<div class="sub-heading"><span>Diplomacy</span></div>
                        <div class="chip-row">${relations.map(rel => {
                            const other = world.realms[rel.realmId];
                            return other ? `<button class="lore-chip" data-open-kind="realm" data-open-id="${other.id}">🤝 ${escapeHtml(other.shortName)}: ${escapeHtml(rel.stance)}</button>` : '';
                        }).join('')}</div>` : ''}
                    ${faith ? `<div class="sub-heading"><span>State ${isSciFi?'Creed':'Faith'}</span></div>
                        <div class="chip-row"><button class="lore-chip" data-open-kind="faith" data-open-id="${faith.id}">${faith.symbol} ${escapeHtml(faith.name)}</button></div>` : ''}
                    ${realmGuilds.length ? `<div class="sub-heading"><span>Local ${isSciFi?'Syndicates':'Guilds'}</span></div>
                        <div class="chip-row">${realmGuilds.map(g => `<button class="lore-chip" data-open-kind="guild" data-open-id="${g.id}">${g.symbol} ${escapeHtml(g.name)}</button>`).join('')}</div>` : ''}
                    <div class="sub-heading"><span>Notable Figures</span></div>
                    <div class="chip-row">${realmNpcs.length ? realmNpcs.map(n => `<button class="lore-chip" data-open-kind="npc" data-open-id="${n.id}">👤 ${escapeHtml(n.name)}</button>`).join('') : '<span style="font-size:0.82rem;color:var(--text-muted)">No recorded figures yet.</span>'}</div>
                </div>`;
            document.getElementById('editRealmName').addEventListener('change', e => {
                r.name = e.target.value.trim() || r.name;
                r.shortName = extractShortName(r.name);
                Atlas.renderMasterArtwork();
                Atlas.drawViewport();
            });
            document.getElementById('editRealmLore').addEventListener('input', e => { r.lore = e.target.value; });
            attachHookButton('btnRollRealmHook', 'editRealmLore', r, isSciFi);
            bindEntityChips(container);

        } else if (sel?.kind === 'landmark') {
            const lm = world.landmarks.find(l => l.id === sel.id);
            if (!lm) { Atlas.selectedEntity = { kind: 'world' }; Atlas.renderLorePanel(); return; }
            const realm = lm.realmId !== -1 ? world.realms[lm.realmId] : null;
            const localNpcs = (world.npcs || []).filter(n => n.landmarkId === lm.id);
            const localGuilds = (world.guilds || []).filter(g => g.hqId === lm.id);
            const localFaiths = (world.faiths || []).filter(f => f.holySiteId === lm.id);

            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="flex:1">
                            <input class="lore-name-input" id="editLmName" type="text" value="${escapeHtml(lm.name)}">
                            <div class="lore-subtitle">${landmarkTypeLabel(lm.type, isSciFi)} · ${realm ? escapeHtml(realm.name) : (isSciFi ? 'Unclaimed Sector' : 'Unclaimed Frontier')}</div>
                        </div>
                    </div>
                    <div class="lore-meta">
                        <div class="meta-tag"><span>Population</span>${escapeHtml(lm.population || 'Unknown')}</div>
                        <div class="meta-tag"><span>${isSciFi ? 'Local Hub' : 'Tavern / Inn'}</span>${escapeHtml(lm.tavern || 'None')}</div>
                    </div>
                    <button class="btn" id="btnOpenLmCity" style="margin-bottom:10px;width:100%;justify-content:center">${isSciFi ? '🚀 Open Colony / Starport Layout' : '🏰 Open City / Settlement Map'}</button>
                    <div class="sub-heading" style="margin-top:4px">
                        <span>${isSciFi ? 'Telemetry & Intel' : 'History & Rumors'}</span>
                        <button class="btn btn-sm" id="btnRollLmHook">🎲 Roll Hook</button>
                    </div>
                    <textarea class="lore-textarea" id="editLmLore">${escapeHtml(lm.lore)}</textarea>
                    ${localFaiths.length || localGuilds.length ? `
                        <div class="sub-heading"><span>Orders &amp; Shrines Present</span></div>
                        <div class="chip-row">
                            ${localFaiths.map(f => `<button class="lore-chip" data-open-kind="faith" data-open-id="${f.id}">${f.symbol} ${escapeHtml(f.name)}</button>`).join('')}
                            ${localGuilds.map(g => `<button class="lore-chip" data-open-kind="guild" data-open-id="${g.id}">${g.symbol} ${escapeHtml(g.name)}</button>`).join('')}
                        </div>` : ''}
                    <div class="sub-heading">
                        <span>Notable NPCs Here</span>
                        <button class="btn btn-sm" id="btnRollLocalNpc">＋ Roll Local NPC</button>
                    </div>
                    <div class="chip-row">
                        ${localNpcs.length ? localNpcs.map(n => `<button class="lore-chip" data-open-kind="npc" data-open-id="${n.id}">👤 ${escapeHtml(n.name)} (${escapeHtml(n.role)})</button>`).join('') : '<span style="font-size:0.82rem;color:var(--text-muted)">Click "Roll Local NPC" to populate this site.</span>'}
                    </div>
                </div>`;
            document.getElementById('editLmName').addEventListener('change', e => {
                lm.name = e.target.value.trim() || lm.name;
                Atlas.renderMasterArtwork();
                Atlas.drawViewport();
            });
            document.getElementById('editLmLore').addEventListener('input', e => { lm.lore = e.target.value; });
            attachHookButton('btnRollLmHook', 'editLmLore', lm, isSciFi);
            document.getElementById('btnOpenLmCity').addEventListener('click', () => {
                if (typeof Atlas.openCityStudio === 'function') Atlas.openCityStudio(lm);
            });
            document.getElementById('btnRollLocalNpc').addEventListener('click', () => {
                const rng = Atlas.createPRNG(`${world.seed}-${lm.id}-${Date.now()}`);
                world.npcs.unshift(createProceduralNPC(world, rng, lm));
                Atlas.renderLorePanel();
            });
            bindEntityChips(container);

        } else if (sel?.kind === 'ship') {
            const s = (world.ships || []).find(x => x.id === sel.id);
            if (!s) { Atlas.selectedEntity = { kind: 'world' }; Atlas.renderLorePanel(); return; }
            const rName = (s.realmId !== -1 && world.realms[s.realmId]) ? world.realms[s.realmId].name : 'Free Seas';
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="font-size:1.8rem">${isSciFi ? '🚀' : '⛵'}</div>
                        <div style="flex:1">
                            <input class="lore-name-input" id="editShipName" type="text" value="${escapeHtml(s.name)}">
                            <div class="lore-subtitle">${escapeHtml(rName)}</div>
                        </div>
                    </div>
                    <div class="lore-meta">
                        <div class="meta-tag"><span>Captain</span>${escapeHtml(s.captain || 'Unknown')}</div>
                        <div class="meta-tag"><span>Cargo</span>${escapeHtml(s.cargo || 'Mixed Freight')}</div>
                    </div>
                    <div class="sub-heading" style="margin-top:4px">
                        <span>Voyage Log</span>
                        <button class="btn btn-sm" id="btnRollShipHook">🎲 Roll Encounter</button>
                    </div>
                    <textarea class="lore-textarea" id="editShipLore">${escapeHtml(s.lore || '')}</textarea>
                </div>`;
            document.getElementById('editShipName').addEventListener('input', e => { s.name = e.target.value; });
            document.getElementById('editShipLore').addEventListener('input', e => { s.lore = e.target.value; });
            attachHookButton('btnRollShipHook', 'editShipLore', s, isSciFi);

        } else if (sel?.kind === 'beast') {
            const m = (world.seaMonsters || []).find(x => x.id === sel.id);
            if (!m) { Atlas.selectedEntity = { kind: 'world' }; Atlas.renderLorePanel(); return; }
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="font-size:1.8rem">${isSciFi ? '📡' : '🐉'}</div>
                        <div style="flex:1">
                            <input class="lore-name-input" id="editBeastName" type="text" value="${escapeHtml(m.name)}">
                            <div class="lore-subtitle">${escapeHtml(m.caption)}</div>
                        </div>
                    </div>
                    <div class="sub-heading" style="margin-top:4px">
                        <span>Sightings &amp; Bestiary</span>
                        <button class="btn btn-sm" id="btnRollBeastHook">🎲 Roll Sighting</button>
                    </div>
                    <textarea class="lore-textarea" id="editBeastLore">${escapeHtml(m.lore || '')}</textarea>
                </div>`;
            document.getElementById('editBeastName').addEventListener('input', e => { m.name = e.target.value; });
            document.getElementById('editBeastLore').addEventListener('input', e => { m.lore = e.target.value; });
            attachHookButton('btnRollBeastHook', 'editBeastLore', m, isSciFi);

        } else if (sel?.kind === 'faith') {
            const f = (world.faiths || []).find(x => x.id === sel.id);
            const holySite = f?.holySiteId ? world.landmarks.find(l => l.id === f.holySiteId) : null;
            if (!f) { Atlas.activeTab = 'codex'; Atlas.renderLorePanel(); return; }
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="font-size:1.9rem">${f.symbol}</div>
                        <div style="flex:1">
                            <input class="lore-name-input" id="editFaithName" type="text" value="${escapeHtml(f.name)}">
                            <div class="lore-subtitle">${escapeHtml(f.domain)}</div>
                        </div>
                    </div>
                    ${holySite ? `<div class="chip-row"><button class="lore-chip" data-focus-lm="${holySite.id}">📍 Locate Seat: ${escapeHtml(holySite.name)}</button></div>` : ''}
                    <label class="control-label"><span>Doctrine &amp; Lore (Editable)</span></label>
                    <textarea class="lore-textarea" id="editFaithLore">${escapeHtml(f.lore)}</textarea>
                    <button class="btn" id="btnDelFaith" style="margin-top:8px;width:100%;justify-content:center">🗑 Remove ${isSciFi?'Creed':'Faith'}</button>
                </div>`;
            document.getElementById('editFaithName').addEventListener('input', e => { f.name = e.target.value; });
            document.getElementById('editFaithLore').addEventListener('input', e => { f.lore = e.target.value; });
            document.getElementById('btnDelFaith').addEventListener('click', () => {
                world.faiths = world.faiths.filter(x => x.id !== f.id);
                Atlas.activeTab = 'codex'; Atlas.renderLorePanel();
            });
            bindEntityChips(container);

        } else if (sel?.kind === 'guild') {
            const g = (world.guilds || []).find(x => x.id === sel.id);
            const hq = g?.hqId ? world.landmarks.find(l => l.id === g.hqId) : null;
            if (!g) { Atlas.activeTab = 'codex'; Atlas.renderLorePanel(); return; }
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="font-size:1.9rem">${g.symbol}</div>
                        <div style="flex:1">
                            <input class="lore-name-input" id="editGuildName" type="text" value="${escapeHtml(g.name)}">
                            <div class="lore-subtitle">${escapeHtml(g.type)} · ${escapeHtml(g.influence)}</div>
                        </div>
                    </div>
                    ${hq ? `<div class="chip-row"><button class="lore-chip" data-focus-lm="${hq.id}">📍 Locate HQ: ${escapeHtml(hq.name)}</button></div>` : ''}
                    <label class="control-label"><span>Charter &amp; Secrets (Editable)</span></label>
                    <textarea class="lore-textarea" id="editGuildLore">${escapeHtml(g.lore)}</textarea>
                    <button class="btn" id="btnDelGuild" style="margin-top:8px;width:100%;justify-content:center">🗑 Remove ${isSciFi?'Syndicate':'Guild'}</button>
                </div>`;
            document.getElementById('editGuildName').addEventListener('input', e => { g.name = e.target.value; });
            document.getElementById('editGuildLore').addEventListener('input', e => { g.lore = e.target.value; });
            document.getElementById('btnDelGuild').addEventListener('click', () => {
                world.guilds = world.guilds.filter(x => x.id !== g.id);
                Atlas.activeTab = 'codex'; Atlas.renderLorePanel();
            });
            bindEntityChips(container);

        } else if (sel?.kind === 'npc') {
            const n = (world.npcs || []).find(x => x.id === sel.id);
            const lm = n?.landmarkId ? world.landmarks.find(l => l.id === n.landmarkId) : null;
            if (!n) { Atlas.activeTab = 'codex'; Atlas.renderLorePanel(); return; }
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="flex:1">
                            <input class="lore-name-input" id="editNpcName" type="text" value="${escapeHtml(n.name)}">
                            <div class="lore-subtitle">${escapeHtml(n.role)} · ${escapeHtml(n.origin)}</div>
                        </div>
                    </div>
                    <div class="lore-meta">
                        <div class="meta-tag"><span>Affiliation</span>${escapeHtml(n.affiliation)}</div>
                        <div class="meta-tag"><span>Base</span>${lm ? escapeHtml(lm.name) : 'Wandering'}</div>
                    </div>
                    ${lm ? `<div class="chip-row"><button class="lore-chip" data-focus-lm="${lm.id}">📍 Pan to ${escapeHtml(lm.name)}</button></div>` : ''}
                    <label class="control-label"><span>Biography, Traits &amp; Hook (Editable)</span></label>
                    <textarea class="lore-textarea" id="editNpcLore">${escapeHtml(n.lore)}</textarea>
                    <button class="btn" id="btnDelNpc" style="margin-top:8px;width:100%;justify-content:center">🗑 Remove NPC</button>
                </div>`;
            document.getElementById('editNpcName').addEventListener('input', e => { n.name = e.target.value; });
            document.getElementById('editNpcLore').addEventListener('input', e => { n.lore = e.target.value; });
            document.getElementById('btnDelNpc').addEventListener('click', () => {
                world.npcs = world.npcs.filter(x => x.id !== n.id);
                Atlas.activeTab = 'codex'; Atlas.renderLorePanel();
            });
            bindEntityChips(container);

        } else if (sel?.kind === 'pin') {
            const pin = world.pins.find(p => p.id === sel.id);
            if (!pin) { Atlas.selectedEntity = { kind: 'world' }; Atlas.renderLorePanel(); return; }
            container.innerHTML = `
                <div class="lore-card">
                    <div class="lore-header">
                        <div style="font-size:1.6rem">${pin.icon || '📍'}</div>
                        <div style="flex:1">
                            <input class="lore-name-input" id="editPinName" type="text" value="${escapeHtml(pin.name)}">
                            <div class="lore-subtitle">${isSciFi ? 'Custom Tactical Waypoint' : "Custom Cartographer's Pin"}</div>
                        </div>
                    </div>
                    <div class="pin-icon-picker" style="flex-wrap:wrap">
                        ${Atlas.PIN_ICONS.map(ic => `<button class="pin-icon-btn ${(pin.icon||'📍')===ic.glyph?'active':''}" style="min-width:34px" data-picon="${ic.glyph}" title="${ic.label}">${ic.glyph}</button>`).join('')}
                    </div>
                    <textarea class="lore-textarea" id="editPinLore">${escapeHtml(pin.lore)}</textarea>
                    <button class="btn" id="btnDelPin" style="margin-top:8px;width:100%;justify-content:center">🗑 Remove Pin</button>
                </div>`;
            document.getElementById('editPinName').addEventListener('input', e => { pin.name = e.target.value; Atlas.drawViewport(); });
            document.getElementById('editPinLore').addEventListener('input', e => { pin.lore = e.target.value; });
            container.querySelectorAll('[data-picon]').forEach(btn => {
                btn.addEventListener('click', () => { pin.icon = btn.dataset.picon; Atlas.renderLorePanel(); Atlas.drawViewport(); });
            });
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
