// --- START OF FILE vaults.js ---

// ==========================================
// --- PRECURSOR PUZZLE VAULTS (V4) ---
// ==========================================

// 1. High-Tier Vault Loot (Fallback only; full definitions live in items.js)
if (typeof COMMODITIES !== 'undefined') {
    if (!COMMODITIES['PRECURSOR_ARTIFACT']) {
        COMMODITIES['PRECURSOR_ARTIFACT'] = {
            id: "PRECURSOR_ARTIFACT",
            name: "Precursor Artifact",
            basePrice: 15000,
            icon: "💠",
            weight: 1,
            illegal: false,
            category: "PRECURSOR",
            description: "A humming, geometric shape defying local physics."
        };
    }
    if (!COMMODITIES['VOID_ENGINE_CORE']) {
        COMMODITIES['VOID_ENGINE_CORE'] = {
            id: "VOID_ENGINE_CORE",
            name: "Void Engine Core",
            basePrice: 25000,
            icon: "⚛️",
            weight: 1,
            illegal: true,
            category: "PRECURSOR",
            description: "A functioning zero-point energy source."
        };
    }
}

(function initVaultsModule() {
    // 2. Canonical Vault Database (Classic Xerxes Core sequence preserved as VAULT_PUZZLES)
    const VAULT_PUZZLES = [
        {
            room: "THE VESTIBULE",
            epigraph: "First Chord, Verse I — 'What returns from the void proves we were heard.'",
            text: "A massive door sealed by a light-matrix. An ancient inscription translates to: 'I speak without a mouth and hear without ears. I have no body, but I come alive with wind.'",
            answer: ["echo", "echoes"],
            hint: "A reflected sound—starts with the letter 'E'.",
            penalty: 15,
            successText: "The light-matrix shifts from hostile red to a welcoming cyan. The heavy stone grinds open."
        },
        {
            room: "THE INNER SANCTUM",
            epigraph: "First Chord, Verse IV — 'Even stars surrender their fire to the patient dark.'",
            text: "The walls are lined with stasis pods containing terrifying, multi-limbed horrors. The console asks for the prime directive of the Architects: 'It dictates all, yet has no voice. It consumes all, yet never eats. It ends all, yet has no intent.'",
            answer: ["time", "entropy", "death"],
            hint: "What every star and empire eventually runs out of—starts with 'T' or 'E'.",
            penalty: 25,
            successText: "The stasis pods power down safely. A bridge of hard-light extends across the chasm."
        },
        {
            room: "THE APEX CORE",
            epigraph: "First Chord, Verse IX — 'Every traveler leaves a wake across the dust of worlds.'",
            text: "The central vault. The final cipher shifts constantly on a floating monolith: 'The more you take, the more you leave behind.'",
            answer: ["footsteps", "footstep", "footprints", "footprint", "steps", "step", "space"],
            hint: "Left in the dust whenever an explorer walks—starts with 'F' or 'S'.",
            penalty: 40,
            successText: "The ultimate mechanism unlocks, revealing the shimmering artifacts within."
        }
    ];

    // Expanded procedural chamber pools (27 total riddles: 9 per tier) for Tomb Worlds & Archive Spheres
    const VAULT_EXTRA_POOLS = {
        0: [
            VAULT_PUZZLES[0],
            {
                room: "THE VESTIBULE",
                epigraph: "Archive Gate II — 'Before the first fold-drive, there was the line between stars.'",
                text: "An obsidian archway hums in vacuum. Laser-etched glyphs ask: 'I have cities, but no houses. I have stars, but no fire. I guide every captain, yet I never move.'",
                answer: ["map", "maps", "chart", "charts", "star chart", "starmap", "atlas"],
                hint: "Consulted before every hyperjump—starts with 'M' or 'C'.",
                penalty: 15,
                successText: "Holographic hyperlanes unfurl across the archway as the outer wards retract."
            },
            {
                room: "THE VESTIBULE",
                epigraph: "Archive Gate III — 'The fastest messenger in creation carries no mass.'",
                text: "Three crystal lenses focus starlight onto a sealed hatch: 'I have no weight and cannot be held, yet I cross the black between suns faster than any ship.'",
                answer: ["light", "starlight", "photon", "photons", "radiation"],
                hint: "Emitted by every star—starts with 'L'.",
                penalty: 15,
                successText: "The crystal prisms align into a blinding white beam, unlocking the vestibule gate."
            },
            {
                room: "THE VESTIBULE",
                epigraph: "Archive Gate IV — 'To cross the dark, name the pointer that never sleeps.'",
                text: "A bronze-and-crystal astrolabe spins inside the airlock wall: 'I have no eyes to see the shore, yet I point every wanderer home through storm and void alike.'",
                answer: ["compass", "wayfinder", "beacon", "north", "sextant"],
                hint: "A directional navigation instrument—starts with 'C' or 'W'.",
                penalty: 15,
                successText: "The astrolabe locks onto galactic north and the outer vault seals retract smoothly."
            },
            {
                room: "THE VESTIBULE",
                epigraph: "Archive Gate V — 'The vacuum remembers nothing, yet we carved it into stone.'",
                text: "Cold blue glyphs cascade down a basalt door: 'The more of me you gather in the black, the less you can see with your own eyes.'",
                answer: ["darkness", "dark", "night", "shadow", "void"],
                hint: "The absence of light between the stars—starts with 'D'.",
                penalty: 15,
                successText: "Luminous conduits flare along the floor, banishing the vestibule gloom as the hatch unseals."
            },
            {
                room: "THE VESTIBULE",
                epigraph: "Archive Gate VI — 'An orbit is merely a fall that never ends.'",
                text: "A suspended silver sphere circles a glowing core: 'I race without legs around a burning throne, returning every cycle yet never touching the flame.'",
                answer: ["planet", "planets", "world", "orbit", "moon", "satellite", "comet"],
                hint: "A celestial body circling a star—starts with 'P' or 'O'.",
                penalty: 15,
                successText: "The silver sphere halts in midair, disengaging the vestibule's magnetic locks."
            },
            {
                room: "THE VESTIBULE",
                epigraph: "Archive Gate VII — 'From frozen ice, a silver tail salutes the sun.'",
                text: "Frost-etched runes shimmer along an outer bulkhead: 'I wander the cold dark unseen for centuries, yet grow a burning white tail whenever I bow before a star.'",
                answer: ["comet", "comets", "ice", "meteor"],
                hint: "An icy wanderer that sprouts a luminous tail near stars—starts with 'C'.",
                penalty: 15,
                successText: "Cryogenic frost sublimates off the seal bolts as the vestibule hatch swings inward."
            },
            {
                room: "THE VESTIBULE",
                epigraph: "Archive Gate VIII — 'Between every atom lies a wider ocean than between worlds.'",
                text: "A seamless obsidian ring frames an empty threshold: 'I hold every star and galaxy inside me, weigh nothing at all, and kill any spacer whose hull lets me in.'",
                answer: ["vacuum", "space", "void", "emptiness", "nothing", "nothingness"],
                hint: "What fills the empty gulf outside your airlock—starts with 'V' or 'S'.",
                penalty: 15,
                successText: "Atmospheric containment fields hum alive, equalizing pressure across the vestibule."
            },
            {
                room: "THE VESTIBULE",
                epigraph: "Archive Gate IX — 'No lock endures forever against the shape cut to fit it.'",
                text: "A geometric prism projects a rotating lattice: 'I turn once and cities open, yet without a lock to meet me I am only cold metal or forgotten code.'",
                answer: ["key", "keys", "cipher", "code", "password"],
                hint: "Used to unlock a door or encryption—starts with 'K' or 'C'.",
                penalty: 15,
                successText: "The rotating prism snaps into phase, retracting the vestibule's outer ward."
            }
        ],
        1: [
            VAULT_PUZZLES[1],
            {
                room: "THE INNER SANCTUM",
                epigraph: "Sanctum Seal II — 'We built the monoliths to hold back the quiet.'",
                text: "Suspended over a dark reactor shaft, a harmonic console chants: 'Speak my name and you break me. Yet between the galaxies, I reign supreme.'",
                answer: ["silence", "quiet", "stillness"],
                hint: "What the Architects built their monoliths to hold back—starts with 'S'.",
                penalty: 25,
                successText: "The ambient hum softens into a resonant triad. Hard-light walkways solidify across the shaft."
            },
            {
                room: "THE INNER SANCTUM",
                epigraph: "Sanctum Seal III — 'Respect the horizon from which no signal returns.'",
                text: "Rows of dormant sentinel spheres turn toward your visor: 'I swallow suns and bend time itself, yet I wear no crown and cast no light.'",
                answer: ["black hole", "blackhole", "singularity", "void", "gravity"],
                hint: "A collapsed stellar core—starts with 'B' or 'S'.",
                penalty: 25,
                successText: "The sentinels power down in unison, sealing their plasma shutters."
            },
            {
                room: "THE INNER SANCTUM",
                epigraph: "Sanctum Seal IV — 'Every empire is a rumor told in dead starlight.'",
                text: "A library of cracked optical drums hums softly: 'You can keep me only after you give me to another, yet once spoken to a crowd I vanish forever.'",
                answer: ["secret", "secrets", "promise", "word", "whisper"],
                hint: "Something concealed from everyone else—starts with 'S'.",
                penalty: 25,
                successText: "The optical drums spin up in golden harmony, opening the inner blast doors."
            },
            {
                room: "THE INNER SANCTUM",
                epigraph: "Sanctum Seal V — 'We weighed the cosmos on an invisible chain.'",
                text: "Heavy basalt pillars float inches above the deck plates: 'I have no hands to grasp a ship, yet I anchor oceans, bind galaxies, and crush careless captains.'",
                answer: ["gravity", "gravitation", "mass", "pull"],
                hint: "The fundamental force keeping worlds in orbit—starts with 'G'.",
                penalty: 25,
                successText: "The floating pillars settle softly onto the floor as the sanctum forcefield drops."
            },
            {
                room: "THE INNER SANCTUM",
                epigraph: "Sanctum Seal VI — 'What outlives the builder is the record they leave.'",
                text: "Twin holographic obelisks pulse across the corridor: 'I have no flesh and breathe no air, yet I hold the voices of the dead and awaken whenever a mind reads me.'",
                answer: ["memory", "memories", "history", "archive", "data", "book", "record", "knowledge"],
                hint: "Preserved in databanks and minds long after an event—starts with 'M', 'H', or 'A'.",
                penalty: 25,
                successText: "The obelisks project a luminous bridge across the inner sanctum chasm."
            },
            {
                room: "THE INNER SANCTUM",
                epigraph: "Sanctum Seal VII — 'Out of stellar ash, new nurseries ignite.'",
                text: "Violet filaments drift behind a crystalline viewing wall: 'I am a painted storm of dust and fire where dead stars scatter and infant suns draw their first breath.'",
                answer: ["nebula", "nebulae", "cloud", "gas cloud", "nursery"],
                hint: "A vast interstellar cloud of gas and dust—starts with 'N'.",
                penalty: 25,
                successText: "The crystalline wall parts smoothly, revealing the inner sanctum conduit."
            },
            {
                room: "THE INNER SANCTUM",
                epigraph: "Sanctum Seal VIII — 'Why cross the ocean when you can fold the shore?'",
                text: "Two mirrored rings spin in opposite directions above a void pit: 'I have two mouths separated by a thousand light-years, yet a single fearless step joins them.'",
                answer: ["wormhole", "wormholes", "stargate", "portal", "rift", "gate", "bridge"],
                hint: "A shortcut tunnel folded through spacetime—starts with 'W' or 'S'.",
                penalty: 25,
                successText: "The mirrored rings lock into alignment, stabilizing the inner sanctum floor."
            },
            {
                room: "THE INNER SANCTUM",
                epigraph: "Sanctum Seal IX — 'A lens reveals only what already crossed the dark.'",
                text: "A polished silver monolith reflects your visor back at you: 'I show you every face that looks upon me, reverse your left to right, and shatter if struck in anger.'",
                answer: ["mirror", "mirrors", "reflection", "glass"],
                hint: "A reflective surface—starts with 'M' or 'R'.",
                penalty: 25,
                successText: "Your reflection dissolves into cyan geometry as the sanctum gate unseals."
            }
        ],
        2: [
            VAULT_PUZZLES[2],
            {
                room: "THE APEX CORE",
                epigraph: "Core Seal II — 'Every heavy atom in your hull was forged in a dying heart.'",
                text: "A floating dodecahedron pulses beside the relic pedestal: 'Feed me and I live; give me water and I die. I forge worlds in the hearts of stars.'",
                answer: ["fire", "flame", "plasma", "fusion"],
                hint: "Burns bright without water—starts with 'F'.",
                penalty: 40,
                successText: "The geometric containment cage folds inward, lowering the ancient relics onto the plinth."
            },
            {
                room: "THE APEX CORE",
                epigraph: "Core Seal III — 'Where starlight falls, a twin walks beside it.'",
                text: "The final vault seal ripples like liquid glass: 'I follow you across every sector under starlight, yet vanish completely in pitch darkness.'",
                answer: ["shadow", "shadows", "reflection"],
                hint: "Cast wherever light strikes your hull—starts with 'S'.",
                penalty: 40,
                successText: "The obsidian seal dissolves into cold violet sparks, exposing the Precursor treasury."
            },
            {
                room: "THE APEX CORE",
                epigraph: "Core Seal IV — 'When a giant dies, it seeds a thousand tomorrows.'",
                text: "A crystalline prism projects a collapsing blue giant: 'I live in silence for a million years, yet in my single final breath I outshine an entire galaxy.'",
                answer: ["supernova", "nova", "star", "hypernova", "quasar"],
                hint: "The cataclysmic explosion of a massive dying star—starts with 'S'.",
                penalty: 40,
                successText: "The prism splits into a spectrum of cyan light, unsealing the central relic cradle."
            },
            {
                room: "THE APEX CORE",
                epigraph: "Core Seal V — 'No blade can sever what has not yet arrived.'",
                text: "The apex monolith hums with temporal distortion: 'I am always coming toward you across the stars, yet the moment I arrive, I am gone.'",
                answer: ["tomorrow", "future", "next", "destiny"],
                hint: "The day after today—starts with 'T' or 'F'.",
                penalty: 40,
                successText: "Temporal wards collapse cleanly, unveiling the untouched Precursor pedestal."
            },
            {
                room: "THE APEX CORE",
                epigraph: "Core Seal VI — 'One chord binds the void; name the vessel that hears it.'",
                text: "A three-tone harmonic vibrates through your helmet: 'I can be broken without being touched, stolen without leaving a vault, and shared without growing smaller.'",
                answer: ["trust", "hope", "heart", "knowledge", "truth", "promise", "silence", "love"],
                hint: "Something fragile between captains or minds—starts with 'T', 'K', or 'P'.",
                penalty: 40,
                successText: "The three-tone chord resolves into crystalline stillness as the treasury vault opens."
            },
            {
                room: "THE APEX CORE",
                epigraph: "Core Seal VII — 'Before words were carved, three notes steadied the dark.'",
                text: "Three luminous tuning forks orbit the relic dais: 'I have no hull and no weight, yet I travel through stone and mind alike. Three of my notes built the Nexus.'",
                answer: ["music", "song", "sound", "chord", "harmony", "note", "melody", "hymn", "first chord"],
                hint: "Audible harmony—what the Architects of the First Chord shaped—starts with 'M', 'C', or 'H'.",
                penalty: 40,
                successText: "The tuning forks ring in pure C-minor resonance as the containment spire retracts."
            },
            {
                room: "THE APEX CORE",
                epigraph: "Core Seal VIII — 'Every number bows before the circle that holds nothing.'",
                text: "A ring of pale gold floats above the final console: 'Alone I am worth nothing, yet stand me behind a single spark and I multiply empires tenfold.'",
                answer: ["zero", "0", "nothing", "nought", "cipher"],
                hint: "The digit representing emptiness—starts with 'Z'.",
                penalty: 40,
                successText: "The golden ring opens like an iris, presenting the untouched Precursor vault."
            },
            {
                room: "THE APEX CORE",
                epigraph: "Core Seal IX — 'What is seen in the night sky is already a ghost.'",
                text: "Starlight pours through an overhead oculus onto the monolith: 'I left my home ten thousand years before you were born, only to reach your eyes tonight.'",
                answer: ["starlight", "star", "stars", "light", "past", "memory"],
                hint: "Ancient illumination arriving from distant suns—starts with 'S' or 'L'.",
                penalty: 40,
                successText: "The overhead oculus dims to calm indigo, releasing the final treasury clasps."
            }
        ]
    };

    // Procedural Precursor site archetypes (zero new assets; adds thematic flavor & bonus drop)
    const VAULT_SITE_ARCHETYPES = [
        {
            id: "HARMONIC_RELIQUARY",
            label: "HARMONIC RELIQUARY",
            icon: "🏛️",
            accentDark: "#DDA0DD",
            accentLight: "#6A1B9A",
            borderCol: "#9933FF",
            bonusItem: "ARTIFACT_SHARDS",
            bonusQty: 2,
            loreKey: "PRECURSOR_ORIGINS",
            atmosphere: "Crystalline acoustic vaults tuned to preserve the First Chord across geological epochs."
        },
        {
            id: "OBSIDIAN_ARCHIVE",
            label: "OBSIDIAN ARCHIVE",
            icon: "💠",
            accentDark: "#40E0D0",
            accentLight: "#00695C",
            borderCol: "#00BFA5",
            bonusItem: "ENCRYPTED_DATA",
            bonusQty: 1,
            loreKey: "XENO_PRECURSORS",
            atmosphere: "Rows of cold basalt optical drums humming with pre-human star atlases."
        },
        {
            id: "CHRONO_SANCTUARY",
            label: "CHRONO-SANCTUARY",
            icon: "⏳",
            accentDark: "#88CCFF",
            accentLight: "#1565C0",
            borderCol: "#3399FF",
            bonusItem: "QUANTUM_FLUID",
            bonusQty: 2,
            loreKey: "LEGEND_THE_SILENCERS",
            atmosphere: "Dust motes hang frozen in midair along the edges of decaying temporal stasis fields."
        },
        {
            id: "FIRST_CHORD_OBSERVATORY",
            label: "FIRST CHORD OBSERVATORY",
            icon: "🔭",
            accentDark: "#FFD700",
            accentLight: "#8D6E00",
            borderCol: "#CC9900",
            bonusItem: "DATA_PULSAR",
            bonusQty: 1,
            loreKey: "PRECURSOR_ORIGINS",
            atmosphere: "An ancient subterranean planetarium aligned to pulsars that burned out millennia ago."
        }
    ];

    const XERXES_SITE_ARCHETYPE = {
        id: "XERXES_CORE",
        label: "XERXES CORE SANCTUM",
        icon: "🌀",
        accentDark: "#DDA0DD",
        accentLight: "#6A1B9A",
        borderCol: "#9933FF",
        bonusItem: null,
        bonusQty: 0,
        loreKey: "XENO_THE_SPIRE",
        atmosphere: "Deep beneath Planet Xerxes' geothermal crust lies the original Precursor vault."
    };

    let currentVaultRoom = 0;
    let activeVaultSequence = VAULT_PUZZLES.slice();
    let activeSiteArchetype = XERXES_SITE_ARCHETYPE;
    let activeCustomOptions = null;
    let vaultTransitionTimer = null;
    let _vaultFocusTimer = null;
    let _vaultHintRevealedForRoom = -1;
    let _vaultIsAdvancing = false;
    let _vaultFaultsThisRun = 0;
    let _vaultCiphersUsedThisRun = 0;
    let _vaultRejectedGuesses = [];
    let _vaultRunId = 0;
    const _recentVaultRiddleTexts = new Set();

    // ==========================================
    // --- INTERNAL HELPERS ---
    // ==========================================

    function _vaultEscapeHtml(value) {
        if (typeof UI !== 'undefined' && typeof UI.escapeHtml === 'function') {
            return UI.escapeHtml(value);
        }
        return String(value === undefined || value === null ? "" : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function _vaultFormat(num) {
        if (typeof formatNumber === 'function') return formatNumber(num);
        return String(Math.trunc(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    }

    function _vaultHasPerk(perkId) {
        if (typeof hasPlayerPerk === 'function') return hasPlayerPerk(perkId);
        if (typeof playerPerks === 'undefined' || !playerPerks) return false;
        if (typeof playerPerks.has === 'function') return playerPerks.has(perkId);
        if (Array.isArray(playerPerks)) return playerPerks.includes(perkId);
        return false;
    }

    function _isLightMode() {
        return Boolean(document.body && document.body.classList.contains('light-mode'));
    }

    function _getAccentColor() {
        const site = activeSiteArchetype || XERXES_SITE_ARCHETYPE;
        return _isLightMode() ? (site.accentLight || '#6A1B9A') : (site.accentDark || '#DDA0DD');
    }

    function _vaultSafeAddCargo(itemId, qty) {
        if (!itemId || qty <= 0 || typeof playerCargo === 'undefined') return 0;
        const maxCap = typeof PLAYER_CARGO_CAPACITY !== 'undefined' ? PLAYER_CARGO_CAPACITY : 50;
        const curLoad = typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0;
        const def = (typeof COMMODITIES !== 'undefined' && COMMODITIES[itemId]) ? COMMODITIES[itemId] : null;
        const wt = (def && def.weight !== undefined) ? def.weight : 1;

        const maxFit = wt > 0 ? Math.floor((maxCap - curLoad) / wt) : qty;
        const actual = Math.max(0, Math.min(qty, maxFit));
        if (actual > 0) {
            playerCargo[itemId] = (playerCargo[itemId] || 0) + actual;
            if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
        }
        return actual;
    }

    function _getVaultLedger() {
        if (typeof worldStateDeltas === 'undefined' || !worldStateDeltas) {
            return {
                vaultsCleared: 0,
                flawlessClears: 0,
                pureScholarClears: 0,
                riddlesSolved: 0,
                ciphersUsed: 0,
                artifactsRecovered: 0,
                milestone5: false,
                isUnique: true
            };
        }
        if (!worldStateDeltas['PRECURSOR_VAULT_LEDGER']) {
            worldStateDeltas['PRECURSOR_VAULT_LEDGER'] = {
                vaultsCleared: 0,
                flawlessClears: 0,
                pureScholarClears: 0,
                riddlesSolved: 0,
                ciphersUsed: 0,
                artifactsRecovered: 0,
                milestone5: false,
                isUnique: true
            };
        }
        const ledger = worldStateDeltas['PRECURSOR_VAULT_LEDGER'];
        ledger.isUnique = true;
        return ledger;
    }

    function _clearVaultTimers() {
        if (vaultTransitionTimer) {
            clearTimeout(vaultTransitionTimer);
            vaultTransitionTimer = null;
        }
        if (_vaultFocusTimer) {
            clearTimeout(_vaultFocusTimer);
            _vaultFocusTimer = null;
        }
    }

    function _normalizeCipherGuess(raw) {
        return String(raw || "")
            .trim()
            .toLowerCase()
            .replace(/[-_]+/g, ' ')
            .replace(/[^a-z0-9\s]/g, '')
            .replace(/^(a|an|the|my|your|our)\s+/i, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function _getAcceptedAnswerSet(room) {
        if (!room) return new Set();
        if (room._normalizedAnswers instanceof Set) return room._normalizedAnswers;
        const list = Array.isArray(room.answer) ? room.answer : [room.answer];
        const set = new Set();
        for (let i = 0; i < list.length; i++) {
            const norm = _normalizeCipherGuess(list[i]);
            if (norm) set.add(norm);
        }
        room._normalizedAnswers = set;
        return set;
    }

    function _isXerxesCoreRun() {
        return (typeof _vaultIsXerxesCore !== 'undefined' && _vaultIsXerxesCore) || Boolean(window._vaultIsXerxesCore);
    }

    function _setXerxesCoreRun(flag) {
        if (typeof _vaultIsXerxesCore !== 'undefined') _vaultIsXerxesCore = Boolean(flag);
        window._vaultIsXerxesCore = Boolean(flag);
    }

    function _isVaultModalOpen() {
        const modal = document.getElementById('genericModalOverlay');
        const titleEl = document.getElementById('genericModalTitle');
        if (!modal || modal.style.display === 'none' || !titleEl) return false;
        return titleEl.textContent.startsWith('PRECURSOR VAULT') || titleEl.textContent === 'VAULT SECURED';
    }

    function _resetTransientVaultState() {
        _clearVaultTimers();
        _vaultRunId++;
        _vaultIsAdvancing = false;
        _setXerxesCoreRun(false);
        _vaultHintRevealedForRoom = -1;
        _vaultRejectedGuesses = [];
        activeCustomOptions = null;
    }

    function _pickNonRepeatingRiddle(tier) {
        const pool = (VAULT_EXTRA_POOLS[tier] && VAULT_EXTRA_POOLS[tier].length > 0)
            ? VAULT_EXTRA_POOLS[tier]
            : [VAULT_PUZZLES[tier]];

        const unseen = pool.filter(r => r && !_recentVaultRiddleTexts.has(r.text));
        const candidates = unseen.length > 0 ? unseen : pool;
        const picked = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];

        if (picked && picked.text) {
            _recentVaultRiddleTexts.add(picked.text);
            if (_recentVaultRiddleTexts.size > 18) {
                const oldest = _recentVaultRiddleTexts.values().next().value;
                _recentVaultRiddleTexts.delete(oldest);
            }
        }
        return picked;
    }

    function _pickSiteArchetype() {
        if (VAULT_SITE_ARCHETYPES.length === 0) return XERXES_SITE_ARCHETYPE;
        const px = typeof playerX !== 'undefined' ? playerX : 0;
        const py = typeof playerY !== 'undefined' ? playerY : 0;
        const seed = Math.abs((px * 73856093) ^ (py * 19349663) ^ (typeof WORLD_SEED !== 'undefined' ? WORLD_SEED : 1337));
        return VAULT_SITE_ARCHETYPES[seed % VAULT_SITE_ARCHETYPES.length] || VAULT_SITE_ARCHETYPES[0];
    }

    function _buildVaultSchematicHtml(activeIdx, isComplete = false) {
        const hull = typeof playerHull !== 'undefined' ? Math.floor(playerHull) : 100;
        const maxHull = typeof MAX_PLAYER_HULL !== 'undefined' ? MAX_PLAYER_HULL : 100;
        const shields = typeof playerShields !== 'undefined' ? Math.floor(playerShields) : 0;
        const fuel = typeof playerFuel !== 'undefined' ? Math.floor(playerFuel) : 0;
        const ciphers = (typeof playerCargo !== 'undefined' && playerCargo['PRECURSOR_CIPHER']) ? playerCargo['PRECURSOR_CIPHER'] : 0;
        const site = activeSiteArchetype || XERXES_SITE_ARCHETYPE;
        const accent = _getAccentColor();
        const isLight = _isLightMode();
        const ledger = _getVaultLedger();
        const hasFreeHints = _vaultHasPerk('CYBER_SLICER') || _vaultHasPerk('XENO_ARCHAEOLOGIST');

        let hintProtocolText = 'OFFLINE (LOW SHLD/FUEL)';
        let hintProtocolColor = 'var(--danger)';
        if (hasFreeHints) {
            hintProtocolText = 'PERK (FREE)';
            hintProtocolColor = 'var(--accent-color)';
        } else if (shields >= 15) {
            hintProtocolText = 'GLYPH SCAN (-15 SHLD)';
            hintProtocolColor = 'var(--item-desc-color)';
        } else if (fuel >= 10) {
            hintProtocolText = 'GLYPH SCAN (-10 FUEL)';
            hintProtocolColor = 'var(--warning)';
        }

        const roomNodes = activeVaultSequence.map((rm, idx) => {
            const cleared = isComplete || idx < activeIdx;
            const current = !isComplete && idx === activeIdx;
            const statusColor = cleared ? 'var(--success)' : (current ? accent : '#666');
            const statusIcon = cleared ? '✓' : (current ? '▶' : '🔒');
            const statusTag = cleared ? 'UNSEALED' : (current ? 'ACTIVE LOCK' : `LOCKED (-${rm.penalty} HULL)`);
            const rowBg = current
                ? (isLight ? 'rgba(106,27,154,0.10)' : 'rgba(153,51,255,0.12)')
                : (isLight ? 'rgba(0,0,0,0.04)' : 'rgba(0,0,0,0.3)');

            return `
                <div style="padding:10px; margin-bottom:8px; border-radius:4px; border-left:3px solid ${statusColor}; background:${rowBg};">
                    <div style="font-size:11px; font-weight:bold; color:${statusColor};">${statusIcon} LAYER ${idx + 1}: ${_vaultEscapeHtml(rm.room)}</div>
                    <div style="font-size:10px; color:var(--item-desc-color); margin-top:3px;">${statusTag}</div>
                </div>
            `;
        }).join('');

        let runStatusBadge;
        if (_vaultFaultsThisRun === 0 && _vaultCiphersUsedThisRun === 0) {
            runStatusBadge = `<span style="color:var(--gold-text); font-weight:bold;">PURE SCHOLAR (+750 XP)</span>`;
        } else if (_vaultFaultsThisRun === 0) {
            runStatusBadge = `<span style="color:var(--gold-text); font-weight:bold;">FLAWLESS (+500 XP)</span>`;
        } else {
            runStatusBadge = `<span style="color:var(--warning);">${_vaultFaultsThisRun} Fault${_vaultFaultsThisRun === 1 ? '' : 's'}</span>`;
        }

        const rejectedHtml = (!isComplete && _vaultRejectedGuesses.length > 0)
            ? `<div style="margin-top:10px; padding:8px 10px; background:rgba(255,0,0,0.08); border-left:2px solid var(--danger); border-radius:3px; font-size:10px; color:var(--item-desc-color);">
                   <span style="color:var(--danger); font-weight:bold; letter-spacing:1px;">REJECTED CIPHERS:</span><br>
                   ${_vaultRejectedGuesses.map(g => _vaultEscapeHtml(g.toUpperCase())).join(', ')}
               </div>`
            : '';

        return `
            <div style="padding:16px;">
                <div style="font-size:10px; color:${accent}; letter-spacing:2px; margin-bottom:8px; border-bottom:1px solid var(--border-color); padding-bottom:6px; display:flex; justify-content:space-between;">
                    <span>${_vaultEscapeHtml(site.label)}</span>
                    <span>CLEARED: ${ledger.vaultsCleared || 0}</span>
                </div>
                ${site.atmosphere ? `<div style="font-size:10px; color:var(--item-desc-color); margin-bottom:10px; line-height:1.45; font-style:italic;">${_vaultEscapeHtml(site.atmosphere)}</div>` : ''}
                ${roomNodes}
                <div class="trade-math-area" style="margin-top:12px; text-align:left; font-size:11px;">
                    <div class="trade-stat-row"><span>Hull / Shields:</span> <span style="color:${hull < maxHull * 0.4 ? 'var(--danger)' : 'var(--success)'}; font-weight:bold;">${hull}/${maxHull} · ${shields} SHLD</span></div>
                    <div class="trade-stat-row"><span>Precursor Ciphers:</span> <span style="color:${ciphers > 0 ? 'var(--gold-text)' : '#777'}; font-weight:bold;">${ciphers} Available</span></div>
                    <div class="trade-stat-row"><span>Breach Rating:</span> ${runStatusBadge}</div>
                    <div class="trade-stat-row"><span>Hint Protocol:</span> <span style="color:${hintProtocolColor};">${hintProtocolText}</span></div>
                </div>
                ${rejectedHtml}
                <div style="font-size:10px; color:var(--item-desc-color); margin-top:10px; line-height:1.5; font-style:italic;">
                    Warning: Incorrect ciphers discharge automated plasma turrets directly into your landing vessel.
                </div>
            </div>
        `;
    }

    // ==========================================
    // --- 3. VAULT UI ENGINE ---
    // ==========================================

    function enterPrecursorVault(isXerxesCore = false) {
        if (isXerxesCore && typeof xerxesVaultCleared !== 'undefined' && xerxesVaultCleared) {
            if (typeof showToast === 'function') showToast("CORE VAULT ALREADY CLEARED", "info");
            if (typeof logMessage === 'function') {
                logMessage("<span style='color:#DDA0DD'>[ XERXES CORE ] The Precursor Vault is already empty.</span>");
            }
            return;
        }

        _resetTransientVaultState();
        _setXerxesCoreRun(isXerxesCore);
        _vaultFaultsThisRun = 0;
        _vaultCiphersUsedThisRun = 0;

        // Xerxes Core uses the canonical 3-puzzle sequence; deep-space Tomb/Archive vaults pull non-repeating riddles
        if (isXerxesCore) {
            activeVaultSequence = VAULT_PUZZLES.slice();
            activeSiteArchetype = XERXES_SITE_ARCHETYPE;
        } else {
            activeVaultSequence = [0, 1, 2].map(tier => _pickNonRepeatingRiddle(tier));
            activeSiteArchetype = _pickSiteArchetype();
        }

        currentVaultRoom = 0;
        renderVaultRoom();
    }

    function launchCustomVault(sequenceArray, options = {}) {
        if (!Array.isArray(sequenceArray) || sequenceArray.length === 0) return false;
        _resetTransientVaultState();
        _setXerxesCoreRun(Boolean(options.isXerxesCore));
        _vaultFaultsThisRun = 0;
        _vaultCiphersUsedThisRun = 0;

        activeVaultSequence = sequenceArray.map((r, i) => ({
            room: r.room || `CHAMBER ${i + 1}`,
            epigraph: r.epigraph || "",
            text: r.text || "An ancient lock awaits its cipher.",
            answer: r.answer || ["echo"],
            hint: r.hint || "",
            penalty: typeof r.penalty === 'number' ? r.penalty : 20,
            successText: r.successText || "The Precursor seal disengages."
        }));
        activeSiteArchetype = options.archetype || _pickSiteArchetype();
        activeCustomOptions = options;
        currentVaultRoom = 0;
        renderVaultRoom();
        return true;
    }

    function _renderVaultVictory() {
        _clearVaultTimers();
        _vaultIsAdvancing = false;

        const isXerxes = _isXerxesCoreRun();
        const isFlawless = _vaultFaultsThisRun === 0;
        const isPureScholar = isFlawless && _vaultCiphersUsedThisRun === 0;
        const site = activeSiteArchetype || XERXES_SITE_ARCHETYPE;
        const customOpts = activeCustomOptions;
        activeCustomOptions = null;

        if (isXerxes) {
            xerxesVaultCleared = true;
            _setXerxesCoreRun(false);
        }

        const ledger = _getVaultLedger();
        ledger.vaultsCleared = (ledger.vaultsCleared || 0) + 1;
        if (isFlawless) ledger.flawlessClears = (ledger.flawlessClears || 0) + 1;
        if (isPureScholar) ledger.pureScholarClears = (ledger.pureScholarClears || 0) + 1;

        const lootNotes = [];

        if (_vaultSafeAddCargo('PRECURSOR_ARTIFACT', 1) > 0) {
            ledger.artifactsRecovered = (ledger.artifactsRecovered || 0) + 1;
            lootNotes.push(`<span style="color:var(--gold-text); font-weight:bold;">+1x Precursor Artifact</span>`);
        } else {
            lootNotes.push(`<span style="color:var(--warning);">Precursor Artifact left behind (Cargo Hold Full)</span>`);
        }

        // Guaranteed Void Engine Core on Xerxes Core; 65% chance on procedural Tomb/Archive vaults
        if (isXerxes || Math.random() < 0.65) {
            if (_vaultSafeAddCargo('VOID_ENGINE_CORE', 1) > 0) {
                ledger.artifactsRecovered = (ledger.artifactsRecovered || 0) + 1;
                lootNotes.push(`<span style="color:${_getAccentColor()}; font-weight:bold;">+1x Void Engine Core</span>`);
            } else {
                lootNotes.push(`<span style="color:var(--warning);">Void Engine Core left behind (Cargo Hold Full)</span>`);
            }
        }

        // Site Archetype Thematic Bonus Drop (for procedural Tomb/Archive vaults)
        if (!isXerxes && site.bonusItem && site.bonusQty > 0 && typeof COMMODITIES !== 'undefined' && COMMODITIES[site.bonusItem]) {
            const addedSiteBonus = _vaultSafeAddCargo(site.bonusItem, site.bonusQty);
            if (addedSiteBonus > 0) {
                lootNotes.push(`<span style="color:var(--accent-color); font-weight:bold;">+${addedSiteBonus}x ${_vaultEscapeHtml(COMMODITIES[site.bonusItem].name)} (${_vaultEscapeHtml(site.label)})</span>`);
            }
        }

        // Scavenger Protocol bonus Void Crystals
        const hasScavenger = _vaultHasPerk('SCAVENGER_PROTOCOL') || (typeof hasCrewPerk === 'function' && hasCrewPerk('SCAVENGER_PROTOCOL'));
        if (hasScavenger) {
            const addedCrystals = _vaultSafeAddCargo('VOID_CRYSTALS', 2);
            if (addedCrystals > 0) {
                lootNotes.push(`<span style="color:var(--accent-color); font-weight:bold;">+${addedCrystals}x Void Crystals (Scavenger)</span>`);
            }
        }

        // Flawless & Pure Scholar Breach Bonuses
        let totalXP = (customOpts && typeof customOpts.baseXP === 'number') ? customOpts.baseXP : 1500;
        if (isFlawless) {
            totalXP += 500;
            if (typeof MAX_SHIELDS !== 'undefined') playerShields = Math.max(playerShields, MAX_SHIELDS);
            const bonusId = Math.random() < 0.45 ? 'PRECURSOR_STAR_MAP_FRAGMENT' : 'ENCRYPTED_ENGRAM';
            const gotBonus = _vaultSafeAddCargo(bonusId, 1);
            const bonusName = (typeof COMMODITIES !== 'undefined' && COMMODITIES[bonusId]) ? COMMODITIES[bonusId].name : bonusId;
            lootNotes.push(`<span style="color:var(--gold-text); font-weight:bold;">★ FLAWLESS BREACH: +500 Bonus XP, 100% Shields${gotBonus > 0 ? ` &amp; +1x ${_vaultEscapeHtml(bonusName)}` : ''}</span>`);
        }
        if (isPureScholar) {
            totalXP += 250;
            lootNotes.push(`<span style="color:var(--accent-color); font-weight:bold;">✦ PURE SCHOLAR (0 Ciphers Used): +250 Bonus XP</span>`);
        }

        if (typeof playerXP !== 'undefined') playerXP += totalXP;
        lootNotes.push(`<span style="color:var(--success); font-weight:bold;">+${_vaultFormat(totalXP)} Total XP</span>`);

        if (typeof unlockLoreEntry === 'function') {
            unlockLoreEntry("XENO_PRECURSORS");
            unlockLoreEntry("PRECURSOR_ORIGINS");
            if (site.loreKey) unlockLoreEntry(site.loreKey);
        }
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
        if (typeof soundManager !== 'undefined') soundManager.playGain();
        if (typeof showToast === 'function') {
            showToast(isPureScholar ? "PURE SCHOLAR BREACH!" : (isFlawless ? "FLAWLESS VAULT BREACH!" : "PRECURSOR VAULT SECURED!"), "success");
        }
        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:var(--success); font-weight:bold;">[ ${_vaultEscapeHtml(site.label)} SECURED ]</span> ${lootNotes.join(' | ')}`);
        }
        if (typeof addMilestone === 'function') {
            if (isXerxes) {
                addMilestone("Cleared the Precursor Core Vault beneath Planet Xerxes.");
            } else if (ledger.vaultsCleared === 1) {
                addMilestone("Breached an ancient Precursor Puzzle Vault and extracted its sanctum relics.");
            }
            if (isFlawless && ledger.flawlessClears === 1) {
                addMilestone("Completed a Flawless Precursor Vault breach with zero security faults.");
            }
            if (isPureScholar && ledger.pureScholarClears === 1) {
                addMilestone("Earned Pure Scholar distinction by solving a Precursor Vault without cipher bypasses or faults.");
            }
            if (ledger.vaultsCleared >= 5 && !ledger.milestone5) {
                ledger.milestone5 = true;
                addMilestone("Architect of the Deep: Breached 5 Precursor Puzzle Vaults across the void.");
            }
        }

        if (customOpts && typeof customOpts.onComplete === 'function') {
            try {
                customOpts.onComplete({ isFlawless, isPureScholar, totalXP, faults: _vaultFaultsThisRun });
            } catch (e) {
                console.warn("[Vaults] Custom onComplete callback error:", e);
            }
        }

        if (typeof renderUIStats === 'function') renderUIStats();
        const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
        if (typeof autoSaveGame === 'function') autoSaveGame();

        if (!leveledUp) {
            openGenericModal("VAULT SECURED", "assets/vault_banner.png");
            const listEl = document.getElementById('genericModalList');
            const detailEl = document.getElementById('genericDetailContent');
            const actionsEl = document.getElementById('genericModalActions');

            const headline = isPureScholar
                ? 'PURE SCHOLAR OVERRIDE'
                : (isFlawless ? 'FLAWLESS OVERRIDE' : 'SYSTEMS OVERRIDDEN');
            const headColor = isFlawless ? 'var(--gold-text)' : 'var(--success)';

            if (listEl) listEl.innerHTML = _buildVaultSchematicHtml(activeVaultSequence.length, true);
            if (detailEl) {
                detailEl.innerHTML = `
                    <div style="text-align:center; padding:28px 20px;">
                        <div style="font-size:60px; filter: drop-shadow(0 0 20px ${headColor}); margin-bottom: 14px;">${isFlawless ? '🏆' : '💠'}</div>
                        <h3 style="color:${headColor}; margin:0 0 10px 0;">${headline}</h3>
                        <p style="color:var(--text-color); font-size:14px; line-height:1.6;">
                            You have bypassed all security seals across ${activeVaultSequence.length} ${_vaultEscapeHtml(site.label)} chambers. The ancient technology is yours.
                        </p>
                        <div style="margin-top:16px; padding:14px; background:${_isLightMode() ? 'rgba(0,0,0,0.05)' : 'rgba(0,0,0,0.4)'}; border:1px solid ${headColor}; border-radius:4px; font-size:13px; line-height:1.75;">
                            ${lootNotes.join('<br>')}
                        </div>
                    </div>
                `;
            }
            if (actionsEl) {
                actionsEl.innerHTML = `<button class="action-button full-width-btn" onclick="closeGenericModal(); if(typeof renderUIStats === 'function') renderUIStats();">EXTRACT LOOT &amp; DEPART</button>`;
            }
        }
    }

    function renderVaultRoom(preservedInput = "") {
        if (typeof openGenericModal !== 'function') return;

        // --- VICTORY SEQUENCE ---
        if (currentVaultRoom >= activeVaultSequence.length) {
            _renderVaultVictory();
            return;
        }

        // --- ACTIVE CHAMBER UI ---
        const room = activeVaultSequence[currentVaultRoom];
        if (!room) return;

        const site = activeSiteArchetype || XERXES_SITE_ARCHETYPE;
        const isLight = _isLightMode();
        const accent = _getAccentColor();
        const borderCol = site.borderCol || '#9933FF';
        const boxBg = isLight ? 'rgba(106,27,154,0.06)' : 'rgba(0,0,0,0.5)';
        const inputBg = isLight ? '#FAF5FF' : '#000000';

        openGenericModal(`PRECURSOR VAULT: ${room.room}`, "assets/vault_banner.png");

        const listEl = document.getElementById('genericModalList');
        const detailEl = document.getElementById('genericDetailContent');
        const actionsEl = document.getElementById('genericModalActions');
        if (!listEl || !detailEl || !actionsEl) return;

        const hasCipher = typeof playerCargo !== 'undefined' && (playerCargo['PRECURSOR_CIPHER'] || 0) > 0;
        const hasFreeHintPerk = _vaultHasPerk('CYBER_SLICER') || _vaultHasPerk('XENO_ARCHAEOLOGIST');
        const hintShown = _vaultHintRevealedForRoom === currentVaultRoom;
        const canShieldScan = typeof playerShields !== 'undefined' && playerShields >= 15;
        const canFuelScan = typeof playerFuel !== 'undefined' && playerFuel >= 10;

        listEl.innerHTML = _buildVaultSchematicHtml(currentVaultRoom, false);

        const epigraphHtml = room.epigraph
            ? `<div style="font-size:10px; color:${accent}; opacity:0.88; letter-spacing:1px; margin-bottom:12px; font-style:italic;">${_vaultEscapeHtml(room.epigraph)}</div>`
            : '';

        detailEl.innerHTML = `
            <div style="text-align:center; padding: 14px 16px;">
                <div style="font-size:44px; margin-bottom:8px; opacity:0.9; filter: drop-shadow(0 0 14px ${borderCol});">${site.icon || '🏛️'}</div>
                <h3 style="color:${accent}; margin:0 0 6px 0; letter-spacing: 2px;">${_vaultEscapeHtml(room.room)}</h3>
                ${epigraphHtml}
                
                <div style="background:${boxBg}; border:1px solid ${borderCol}; padding:15px; border-radius:4px; text-align:left;">
                    <p style="color:var(--text-color); font-size:13px; line-height:1.6; font-style:italic; margin:0;">
                        "${_vaultEscapeHtml(room.text)}"
                    </p>
                </div>

                ${hintShown && room.hint ? `
                    <div style="margin-top:12px; padding:10px; background:rgba(0,224,224,0.08); border-left:3px solid var(--accent-color); text-align:left; font-size:12px; color:var(--accent-color);">
                        <b>DECRYPTED HINT:</b> ${_vaultEscapeHtml(room.hint)}
                    </div>
                ` : ''}

                <div style="margin-top: 14px; text-align:left;">
                    <span style="color:var(--danger); font-size:10px; letter-spacing:1px; display:block; margin-bottom:5px;">SECURITY OVERRIDE TERMINAL (PENALTY: -${room.penalty} HULL)</span>
                    <input type="text" id="vaultInput" autocomplete="off" spellcheck="false" value="${_vaultEscapeHtml(preservedInput)}" placeholder="ENTER CIPHER..."
                        style="width:100%; background:${inputBg}; border:1px solid ${borderCol}; color:${accent}; padding:10px; font-family:'Roboto Mono', monospace; font-size:14px; outline:none; text-transform:uppercase; box-sizing:border-box;" 
                        onkeydown="if(event.key === 'Enter') submitVaultCipher()">
                </div>
                <div id="vaultFeedback" style="margin-top: 12px; font-weight:bold; font-size:12px; min-height:20px;"></div>
            </div>
        `;

        let btnHtml = `<button class="action-button" style="border-color:${borderCol}; color:${accent}; box-shadow: 0 0 10px rgba(153,51,255,0.2);" onclick="submitVaultCipher()">SUBMIT CIPHER</button>`;

        if (hasCipher) {
            btnHtml += `<button class="action-button" style="border-color:var(--gold-text); color:var(--gold-text);" onclick="VaultUtils.bypassWithCipher()">🔑 BYPASS WITH PRECURSOR CIPHER (1x)</button>`;
        }
        if (!hintShown && room.hint) {
            if (hasFreeHintPerk) {
                btnHtml += `<button class="action-button" style="border-color:var(--accent-color); color:var(--accent-color);" onclick="VaultUtils.requestHint()">💻 DECRYPT CIPHER HINT (FREE — PERK)</button>`;
            } else {
                const scanLabel = canShieldScan
                    ? '📡 SCAN GLYPH MATRIX (-15 Shields for Hint)'
                    : (canFuelScan ? '📡 SCAN GLYPH MATRIX (-10 Fuel for Hint)' : '📡 GLYPH SCAN (Needs 15 Shld or 10 Fuel)');
                btnHtml += `<button class="action-button" ${(canShieldScan || canFuelScan) ? '' : 'disabled'} style="border-color:var(--accent-color); color:var(--accent-color);" onclick="VaultUtils.requestHint()">${scanLabel}</button>`;
            }
        }

        btnHtml += `<button class="action-button danger-btn" onclick="abortVault()">EVACUATE VAULT</button>`;
        actionsEl.innerHTML = btnHtml;

        if (_vaultFocusTimer) clearTimeout(_vaultFocusTimer);
        const focusRunId = _vaultRunId;
        _vaultFocusTimer = setTimeout(() => {
            _vaultFocusTimer = null;
            if (focusRunId !== _vaultRunId || !_isVaultModalOpen()) return;
            const input = document.getElementById('vaultInput');
            if (input && !input.disabled) input.focus();
        }, 80);
    }

    function _proceedToNextChamber(expectedRunId) {
        if (expectedRunId !== _vaultRunId) return;
        _clearVaultTimers();
        _vaultIsAdvancing = false;
        if (!_isVaultModalOpen()) return;
        currentVaultRoom++;
        _vaultRejectedGuesses = [];
        renderVaultRoom();
    }

    function _advanceVaultAfterUnlock(successMessage, solvedByRiddle = true) {
        if (_vaultIsAdvancing) return;
        _vaultIsAdvancing = true;

        const runId = _vaultRunId;
        const inputEl = document.getElementById('vaultInput');
        const feedbackEl = document.getElementById('vaultFeedback');
        const actionsEl = document.getElementById('genericModalActions');

        if (solvedByRiddle) {
            const ledger = _getVaultLedger();
            ledger.riddlesSolved = (ledger.riddlesSolved || 0) + 1;
        }

        if (typeof soundManager !== 'undefined') soundManager.playAbilityActivate();
        if (inputEl) inputEl.disabled = true;

        const isFinalChamber = (currentVaultRoom + 1) >= activeVaultSequence.length;
        if (actionsEl) {
            actionsEl.innerHTML = `
                <button class="action-button" style="border-color:var(--success); color:var(--success);" onclick="VaultUtils._proceedNow(${runId})">
                    ${isFinalChamber ? 'OPEN TREASURY VAULT ▶' : 'ENTER NEXT CHAMBER ▶'}
                </button>
                <button class="action-button danger-btn" onclick="abortVault()">EVACUATE VAULT</button>
            `;
        }
        if (feedbackEl) {
            feedbackEl.style.color = "var(--success)";
            feedbackEl.innerHTML = `[ CIPHER ACCEPTED ]<br><span style="color:var(--text-color); font-weight:normal;">${_vaultEscapeHtml(successMessage)}</span>`;
        }

        if (vaultTransitionTimer) clearTimeout(vaultTransitionTimer);
        vaultTransitionTimer = setTimeout(() => _proceedToNextChamber(runId), 2000);
    }

    function submitVaultCipher() {
        if (_vaultIsAdvancing) return;

        const inputEl = document.getElementById('vaultInput');
        const feedbackEl = document.getElementById('vaultFeedback');
        if (!inputEl || !feedbackEl || inputEl.disabled) return;

        const guess = _normalizeCipherGuess(inputEl.value);
        if (guess === "") return;

        const room = activeVaultSequence[currentVaultRoom];
        if (!room) return;

        const accepted = _getAcceptedAnswerSet(room);
        const singularS = (guess.endsWith('s') && guess.length > 3) ? guess.slice(0, -1) : guess;
        const singularEs = (guess.endsWith('es') && guess.length > 4) ? guess.slice(0, -2) : guess;
        const isCorrect = accepted.has(guess) || accepted.has(singularS) || accepted.has(singularEs);

        if (isCorrect) {
            _advanceVaultAfterUnlock(room.successText, true);
            return;
        }

        // Prevent accidental double-penalty when re-submitting an already rejected cipher
        if (_vaultRejectedGuesses.includes(guess)) {
            if (typeof soundManager !== 'undefined') soundManager.playUIHover();
            feedbackEl.style.color = "var(--warning)";
            feedbackEl.textContent = `[ ALREADY REJECTED ] "${guess.toUpperCase()}" was already tested. Try another cipher.`;
            inputEl.value = "";
            inputEl.focus();
            return;
        }

        _vaultFaultsThisRun++;
        _vaultRejectedGuesses.push(guess);
        if (_vaultRejectedGuesses.length > 6) _vaultRejectedGuesses.shift();

        if (typeof soundManager !== 'undefined') soundManager.playError();
        if (typeof triggerHaptic === 'function') triggerHaptic(300);

        feedbackEl.style.color = "var(--danger)";
        feedbackEl.innerHTML = `[ INCORRECT ] LETHAL DEFENSES ACTIVATED. HULL INTEGRITY -${room.penalty}`;
        inputEl.value = "";

        if (typeof GameBus !== 'undefined') {
            GameBus.emit('HULL_DAMAGED', { amount: room.penalty, reason: "Vault Defenses" });
        } else if (typeof playerHull !== 'undefined') {
            playerHull -= room.penalty;
            if (playerHull <= 0) {
                _resetTransientVaultState();
                if (typeof closeGenericModal === 'function') closeGenericModal();
                if (typeof triggerGameOver === 'function') triggerGameOver("Vault Defenses");
                return;
            }
        }

        if (typeof playerHull !== 'undefined' && playerHull <= 0) {
            _resetTransientVaultState();
            return;
        }

        // Refresh left schematic & modal bar so hull loss and rejected ciphers show immediately
        const listEl = document.getElementById('genericModalList');
        if (listEl) listEl.innerHTML = _buildVaultSchematicHtml(currentVaultRoom, false);
        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');
        if (typeof renderUIStats === 'function') renderUIStats();

        const liveInput = document.getElementById('vaultInput');
        if (liveInput && !liveInput.disabled) liveInput.focus();
    }

    function bypassVaultWithCipher() {
        if (_vaultIsAdvancing) return;
        if (typeof playerCargo === 'undefined' || (playerCargo['PRECURSOR_CIPHER'] || 0) < 1) {
            if (typeof showToast === 'function') showToast("NO PRECURSOR CIPHER IN HOLD", "error");
            return;
        }
        const room = activeVaultSequence[currentVaultRoom];
        if (!room) return;

        playerCargo['PRECURSOR_CIPHER'] -= 1;
        if (playerCargo['PRECURSOR_CIPHER'] <= 0) {
            delete playerCargo['PRECURSOR_CIPHER'];
            if (window.playerCargoCostBasis) delete window.playerCargoCostBasis['PRECURSOR_CIPHER'];
        }
        if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();
        if (typeof updateModalInfoBar === 'function') updateModalInfoBar('genericInfoBar');

        _vaultCiphersUsedThisRun++;
        const ledger = _getVaultLedger();
        ledger.ciphersUsed = (ledger.ciphersUsed || 0) + 1;

        if (typeof logMessage === 'function') {
            logMessage(`<span style="color:var(--gold-text)">[ VAULT BYPASS ]</span> Consumed 1x Precursor Cipher to collapse ${_vaultEscapeHtml(room.room)} wards.`);
        }
        _advanceVaultAfterUnlock("Quantum cipher resonated with the monolith. " + room.successText, false);
    }

    function requestVaultHint() {
        if (_vaultIsAdvancing || _vaultHintRevealedForRoom === currentVaultRoom) return;

        const inputEl = document.getElementById('vaultInput');
        const draft = inputEl ? inputEl.value : "";
        const hasFreePerk = _vaultHasPerk('CYBER_SLICER') || _vaultHasPerk('XENO_ARCHAEOLOGIST');

        if (!hasFreePerk) {
            if (typeof playerShields !== 'undefined' && playerShields >= 15) {
                playerShields = Math.max(0, playerShields - 15);
                if (typeof logMessage === 'function') {
                    logMessage("<span style='color:var(--accent-color)'>[ GLYPH SCAN ]</span> Channeled 15 Shield energy into the chamber's linguistic matrix.");
                }
            } else if (typeof playerFuel !== 'undefined' && playerFuel >= 10) {
                playerFuel = Math.max(0, Math.round((playerFuel - 10) * 10) / 10);
                if (typeof logMessage === 'function') {
                    logMessage("<span style='color:var(--accent-color)'>[ GLYPH SCAN ]</span> Burned 10 Fuel to power auxiliary spectroscopy arrays.");
                }
            } else {
                if (typeof showToast === 'function') showToast("NEED 15 SHIELDS OR 10 FUEL TO SCAN", "error");
                if (typeof soundManager !== 'undefined') soundManager.playError();
                return;
            }
            if (typeof renderUIStats === 'function') renderUIStats();
        }

        _vaultHintRevealedForRoom = currentVaultRoom;
        if (typeof soundManager !== 'undefined') soundManager.playScan();
        renderVaultRoom(draft);
    }

    function abortVault() {
        _resetTransientVaultState();
        if (typeof logMessage === 'function') {
            logMessage("<span style='color:var(--warning)'>You retreat to your ship, leaving the vault's mysteries unsolved.</span>");
        }
        if (typeof closeGenericModal === 'function') closeGenericModal();
    }

    // Hook closeGenericModal once so closing a vault via X / Escape / Backdrop cleans up timers cleanly
    function _attachVaultModalCleanupHook() {
        if (typeof window.closeGenericModal === 'function' && !window._vaultCloseHooked) {
            const origClose = window.closeGenericModal;
            window.closeGenericModal = function() {
                if (_isVaultModalOpen() || vaultTransitionTimer || _vaultFocusTimer) {
                    _resetTransientVaultState();
                }
                return origClose.apply(this, arguments);
            };
            window._vaultCloseHooked = true;
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', _attachVaultModalCleanupHook);
    } else {
        _attachVaultModalCleanupHook();
    }

    // ==========================================
    // --- GLOBAL & EXPANDABILITY EXPORTS ---
    // ==========================================

    window.VAULT_PUZZLES = VAULT_PUZZLES;
    window.enterPrecursorVault = enterPrecursorVault;
    window.renderVaultRoom = renderVaultRoom;
    window.submitVaultCipher = submitVaultCipher;
    window.abortVault = abortVault;

    window.VaultUtils = {
        bypassWithCipher: bypassVaultWithCipher,
        requestHint: requestVaultHint,
        launchCustomVault: launchCustomVault,
        _proceedNow: (runId) => _proceedToNextChamber(runId),
        getPuzzleCount: () => (VAULT_EXTRA_POOLS[0].length + VAULT_EXTRA_POOLS[1].length + VAULT_EXTRA_POOLS[2].length),
        getPoolsSummary: () => ({
            vestibule: VAULT_EXTRA_POOLS[0].length,
            sanctum: VAULT_EXTRA_POOLS[1].length,
            apex: VAULT_EXTRA_POOLS[2].length,
            total: VAULT_EXTRA_POOLS[0].length + VAULT_EXTRA_POOLS[1].length + VAULT_EXTRA_POOLS[2].length
        }),
        getCareerStats: () => ({ ..._getVaultLedger() }),
        getSiteArchetypes: () => VAULT_SITE_ARCHETYPES.slice(),
        previewActiveSequence: () => activeVaultSequence.map(r => ({ room: r.room, penalty: r.penalty })),
        isActive: () => Boolean(vaultTransitionTimer || _isVaultModalOpen()),
        registerPuzzle: (tierIndex, puzzleDef) => {
            const tier = Math.max(0, Math.min(2, parseInt(tierIndex, 10) || 0));
            if (!puzzleDef || !puzzleDef.text || !puzzleDef.answer) return false;
            VAULT_EXTRA_POOLS[tier].push({
                room: tier === 0 ? "THE VESTIBULE" : (tier === 1 ? "THE INNER SANCTUM" : "THE APEX CORE"),
                epigraph: "",
                penalty: tier === 0 ? 15 : (tier === 1 ? 25 : 40),
                hint: "",
                successText: "The Precursor seal disengages.",
                ...puzzleDef
            });
            return true;
        },
        registerSiteArchetype: (def) => {
            if (!def || !def.id || !def.label) return false;
            const normalized = {
                icon: "🏛️",
                accentDark: "#DDA0DD",
                accentLight: "#6A1B9A",
                borderCol: "#9933FF",
                bonusItem: null,
                bonusQty: 0,
                loreKey: "XENO_PRECURSORS",
                atmosphere: "An ancient Precursor subterranean vault.",
                ...def
            };
            const idx = VAULT_SITE_ARCHETYPES.findIndex(a => a.id === normalized.id);
            if (idx !== -1) VAULT_SITE_ARCHETYPES[idx] = normalized;
            else VAULT_SITE_ARCHETYPES.push(normalized);
            return true;
        }
    };
})();

// --- END OF FILE vaults.js ---
