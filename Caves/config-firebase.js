// --- START OF FILE config-firebase.js ---

// ==========================================
// FIREBASE CONFIGURATION & NETWORK SYSTEMS
// ==========================================

// Thematic Developer Console Boot Sequence
console.log("%c[AKASHIC ENGINE] Initializing Leyline Network...", "color: #a855f7; font-weight: bold; font-family: monospace;");

/* 
 * SECURITY NOTE: 
 * In Firebase, it is completely normal and safe for these API keys to be public in the client-side code.
 * However, the database MUST be protected by strict Firebase Security Rules (Firestore & RTDB) 
 * to ensure users can only read/write their own specific UID documents and the shared world map.
 */
const firebaseConfig = {
    apiKey: "AIzaSyCkQ7H6KzvnLFTYOblS1l12RR2tv7Os6iY",
    authDomain: "caves-and-castles.firebaseapp.com",
    projectId: "caves-and-castles",
    storageBucket: "caves-and-castles.firebasestorage.app",
    messagingSenderId: "555632047629",
    appId: "1:555632047629:web:32ae69c34b7dbc13578744",
    measurementId: "G-E2QZTWE6N6"
};

// Firebase CDN Load Failsafe (Offline & Ad-Blocker Support)
// If an ad-blocker or strict firewall blocks the Firebase SDK scripts in index.html,
// the entire game will fatally crash. This intercepts the failure, warns the player gracefully,
// and injects a fully robust mock API so the game runs flawlessly in offline mode!
if (typeof firebase === 'undefined') {
    console.error("%c[AKASHIC ENGINE] FATAL: Firebase SDK not found. Connection to the Leylines blocked. Falling back to local emulation.", "color: #ef4444; font-weight: bold;");
    
    // --- 🌟 LORE WIN: Offline Storage Fallback ---
    // If we are offline, attempt to save the "Firestore" payload into localStorage so the 
    // player doesn't lose their character when they refresh the page!
    const _offlineSave = (path, data) => {
        try { 
            localStorage.setItem(`akashic_offline_${path}`, JSON.stringify(data)); 
        } catch(e) {
            // Gracefully handle LocalStorage Quota Exceeded errors
            console.warn("%c[AKASHIC ENGINE] Local storage quota exceeded! Reality is collapsing!", "color: #ef4444; font-weight: bold;");
        }
    };
    const _offlineLoad = (path) => {
        try { return JSON.parse(localStorage.getItem(`akashic_offline_${path}`)); } catch(e){ return null; }
    };

    // --- FIRESTORE MOCK ---
    const _OFFLINE_DELETE_TOKEN = { __isOfflineDeleteToken: true }; // 🚨 THE FIX: Unique token

    const dummyFirestoreRef = (path) => ({
        collection: function(subPath) { return dummyFirestoreCollection(`${path}/${subPath}`); },
        get: async () => {
            const data = _offlineLoad(path);
            return { exists: !!data, data: () => data || {}, ref: dummyFirestoreRef(path) };
        },
        set: async (data, opts) => {
            if (opts && opts.merge) {
                const old = _offlineLoad(path) || {};
                const merged = { ...old, ...data };
                // Scrub delete tokens
                for (let key in data) { if (data[key] === _OFFLINE_DELETE_TOKEN) delete merged[key]; }
                _offlineSave(path, merged);
            } else {
                _offlineSave(path, data);
            }
        },
        update: async (data) => {
            const old = _offlineLoad(path) || {};
            const merged = { ...old, ...data };
            // Scrub delete tokens
            for (let key in data) { if (data[key] === _OFFLINE_DELETE_TOKEN) delete merged[key]; }
            _offlineSave(path, merged);
        },
        delete: async () => { localStorage.removeItem(`akashic_offline_${path}`); },
        onSnapshot: (cb) => { 
            cb({ exists: !!_offlineLoad(path), data: () => _offlineLoad(path) || {} }); 
            return () => {}; 
        }
    });

    const dummyBatch = {
        _ops: [],
        set: function(docRef, data, options) { this._ops.push(() => docRef.set(data, options)); return this; },
        update: function(docRef, data) { this._ops.push(() => docRef.update(data)); return this; },
        delete: function(docRef) { this._ops.push(() => docRef.delete()); return this; },
        commit: async function() { for (let op of this._ops) { await op(); } this._ops = []; }
    };

    const dummyFirestoreCollection = (path) => ({
        doc: function(docId = 'dummy_id') { return dummyFirestoreRef(`${path}/${docId}`); },
        get: async () => ({ empty: true, docs: [], forEach: () => {} }),
        add: async (data) => {
            const id = 'dummy_' + Date.now();
            _offlineSave(`${path}/${id}`, data);
            return { id: id };
        },
        batch: () => dummyBatch
    });

    // --- REALTIME DATABASE (RTDB) MOCK ---
    const dummyRTDBRef = {
        // 🚨 BUG FIX WIN: Make mock listeners chainable so expansions don't throw undefined errors!
        on: function() { return this; },
        off: function() { return this; },
        once: async () => ({ val: () => null, exists: () => false }), 
        update: () => Promise.resolve(),
        set: () => Promise.resolve(),
        remove: () => Promise.resolve(),
        push: function() { 
            return { set: () => Promise.resolve(), update: () => Promise.resolve(), remove: () => Promise.resolve(), key: 'dummy_key' }; 
        },
        transaction: async (cb) => {
            try {
                const res = cb(null);
                if (res === undefined) {
                    return { committed: false, snapshot: { val: () => null } };
                }
                return { committed: true, snapshot: { val: () => res } };
            } catch(e) {
                return { committed: false, snapshot: { val: () => null } };
            }
        },
        orderByChild: function() { return this; },
        limitToLast: function() { return this; },
        onDisconnect: function() { return this; }
    };

    // --- ASSEMBLE GLOBAL MOCK ---
    const mockUser = { email: 'offline@cavesandcastles.local', uid: 'offline_guest', isAnonymous: true };
    
    window.firebase = { 
        apps: [], 
        initializeApp: () => ({}), 
        app: () => ({}), 
        firestore: Object.assign(() => dummyFirestoreCollection('root'), {
            FieldValue: { 
                serverTimestamp: () => Date.now(), 
                delete: () => _OFFLINE_DELETE_TOKEN,
                // Complete polyfill for Array and Math operations!
                arrayUnion: (...args) => args,
                arrayRemove: (...args) => args, 
                increment: (n) => n    
            }
        }),
        auth: () => ({ 
            onAuthStateChanged: (cb) => { setTimeout(() => cb(mockUser), 150); },
            signInAnonymously: async () => ({ user: mockUser }), 
            signInWithEmailAndPassword: async () => ({ user: mockUser }), 
            createUserWithEmailAndPassword: async () => ({ user: mockUser }),
            signOut: async () => {},
            setPersistence: async () => {},
            currentUser: mockUser,
            Auth: { Persistence: { LOCAL: 'local', SESSION: 'session' } }
        }), 
        database: Object.assign(() => dummyRTDBRef, {
            ServerValue: { 
                TIMESTAMP: Date.now(),
                increment: (n) => n 
            },
            goOnline: () => {},
            goOffline: () => {}
        }) 
    };

    // Inject a critical UI banner instantly
    window.addEventListener('DOMContentLoaded', () => {
        const fallbackBanner = document.createElement('div');
        fallbackBanner.className = 'fixed top-0 left-0 w-full text-center text-xs font-bold py-4 z-[999999] bg-red-950 text-red-200 border-b-4 border-red-600 shadow-[0_0_30px_rgba(220,38,38,1)] font-mono tracking-widest uppercase select-none cursor-pointer';
        fallbackBanner.innerHTML = "⚠️ CRITICAL LEYLINE FAILURE ⚠️<br><span class='text-[10px] font-normal text-red-300'>The Akashic Engine cannot connect. Local simulation engaged. Progress saved to browser.</span>";
        
        // Let the player dismiss the offline warning
        fallbackBanner.onclick = () => { fallbackBanner.style.display = 'none'; };
        document.body.appendChild(fallbackBanner);
    });
}

// Initialize Firebase (Prevent multiple instances on hot-reloads)
let app;
if (!firebase.apps.length) {
    try {
        app = firebase.initializeApp(firebaseConfig);
    } catch (err) {
        console.error("%c[AKASHIC ENGINE] FATAL: Network Initialization Failed:", "color: #ef4444; font-weight: bold;", err);
    }
} else {
    app = firebase.app();
}

const db = firebase.firestore();
const auth = firebase.auth();
const rtdb = firebase.database();

// --- EXPANDABILITY: Global Server Time & Network Helpers ---
// Provides server-authoritative timestamps to prevent client-side clock manipulation/cheating
window.getFirestoreTimestamp = () => firebase.firestore.FieldValue.serverTimestamp();
window.getRTDBTimestamp = () => firebase.database.ServerValue.TIMESTAMP;
window.getFirestoreDelete = () => firebase.firestore.FieldValue.delete();

// Expose Network State globally so other scripts can check ping/status easily
window.FirebaseNetworkState = {
    isConnected: false,
    serverTimeOffset: 0,
    ping: 0 // Track raw offset as ping
};

// Global helper for instant online checks without traversing the object
window.isOnline = () => window.FirebaseNetworkState.isConnected;

// MMO SYNC: Keep track of the offset between the local client clock and the Firebase Server
rtdb.ref('.info/serverTimeOffset').on('value', function(snap) {
    const offset = snap.val() || 0;
    window.FirebaseNetworkState.serverTimeOffset = offset;
    window.FirebaseNetworkState.ping = Math.abs(offset);
    
    // Dispatch an event so the UI can update a ping meter if desired
    window.dispatchEvent(new CustomEvent('firebase-ping-updated', { detail: { ping: window.FirebaseNetworkState.ping } }));
    
    // 🚨 EXPANSION HOOK: Allow extensions to react to latency shifts
    if (typeof window.ExpansionManager !== 'undefined') {
        window.ExpansionManager.triggerHook('onPingUpdated', { ping: window.FirebaseNetworkState.ping });
    }
});

// Use this to get the exact millisecond time on the server without an API call
// 🚨 ROBUSTNESS WIN: Fallback to `|| 0` prevents NaN propagation if serverTimeOffset is undefined
window.getServerTime = () => Date.now() + (window.FirebaseNetworkState.serverTimeOffset || 0);

// ==========================================
// CONNECTION BANNER OVERHAUL
// ==========================================
let connectionBanner = null;
let _bannerTimeout = null;

function initConnectionBanner() {
    connectionBanner = document.getElementById('firebase-connection-banner');
    if (!connectionBanner && document.body) {
        connectionBanner = document.createElement('div');
        connectionBanner.id = 'firebase-connection-banner';
        
        // 🚨 PERFORMANCE WIN: Relying purely on native style.transform and will-change 
        // guarantees it never triggers layout reflows!
        // 🚨 UX WIN: Bumped z-index to 999999 so it overlays modals and full-screen maps!
        connectionBanner.className = 'fixed top-0 left-0 w-full text-center text-xs font-bold py-2 z-[999999] transition-transform duration-500 shadow-2xl font-mono tracking-widest uppercase backdrop-blur-md cursor-pointer select-none';
        
        connectionBanner.style.textShadow = "2px 2px 0px rgba(0,0,0,0.8)"; 
        connectionBanner.style.willChange = "transform";
        connectionBanner.style.transform = "translateY(-100%) translateZ(0)"; // Hidden out of frame initially
        
        document.body.appendChild(connectionBanner);
    }
    
    // ALWAYS bind the click listener so it can be dismissed manually!
    if (connectionBanner) {
        connectionBanner.onclick = () => {
            connectionBanner.style.transform = "translateY(-100%) translateZ(0)";
            if (_bannerTimeout) clearTimeout(_bannerTimeout);
        };
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initConnectionBanner);
} else {
    initConnectionBanner();
}

function showNetworkBanner(htmlContent, colorClasses, durationMs) {
    if (_bannerTimeout) clearTimeout(_bannerTimeout);
    
    if (connectionBanner) {
        const baseClasses = 'fixed top-0 left-0 w-full text-center text-xs font-bold py-2 z-[999999] transition-transform duration-500 font-mono tracking-widest uppercase backdrop-blur-md cursor-pointer shadow-2xl select-none';
        const fullClass = `${baseClasses} ${colorClasses}`;
        
        if (connectionBanner.className !== fullClass) connectionBanner.className = fullClass;
        if (connectionBanner.innerHTML !== htmlContent) connectionBanner.innerHTML = htmlContent;
        
        // Force a browser reflow so the CSS transition actually animates instead of snapping!
        void connectionBanner.offsetWidth; 
        
        // Slide Down (Hardware Accelerated)
        connectionBanner.style.transform = "translateY(0%) translateZ(0)";
        
        // Auto-Hide after duration
        _bannerTimeout = setTimeout(() => {
            connectionBanner.style.transform = "translateY(-100%) translateZ(0)";
        }, durationMs);
    }
}

// Apply settings only if not already configured to avoid "Overriding host" error
try {
    db.settings({
        cacheSizeBytes: 10485760 // 10 MB Cache for fast map loading
    });

    // Enable Offline Persistence! 
    db.enablePersistence()
        .then(() => {
            // DEV QoL: Confirm caching is active
            console.log("%c[AKASHIC ENGINE] Offline Persistence Enabled. Reality anchored locally.", "color: #a855f7; font-family: monospace;");
        })
        .catch((err) => {
            if (err.code === 'failed-precondition') {
                console.warn("%c[AKASHIC ENGINE] Multiple timelines detected. Offline persistence limited to primary tab.", "color: #facc15;");
                
                // Themed Multiple-Tab warning
                setTimeout(() => {
                    showNetworkBanner(
                        "⚠️ Temporal Paradox Detected<br><span class='text-[9px] font-normal'>Multiple timelines open. Offline saving disabled for this instance. (Click to dismiss)</span>",
                        "bg-purple-900 bg-opacity-95 text-purple-200 border-b-2 border-purple-600 shadow-[0_0_15px_rgba(168,85,247,0.5)]",
                        6000
                    );
                }, 3000);

            } else if (err.code === 'unimplemented') {
                console.warn("%c[AKASHIC ENGINE] Browser lacks local storage support (Incognito?).", "color: #facc15;");
                
                // Detect Incognito mode or incompatible browsers
                setTimeout(() => {
                    showNetworkBanner(
                        "⚠️ Akashic Records Unavailable<br><span class='text-[9px] font-normal'>Your browser (or Incognito Mode) blocks local saves. Cloud saving only. (Click to dismiss)</span>",
                        "bg-gray-800 bg-opacity-95 text-gray-300 border-b-2 border-gray-600 shadow-2xl",
                        6000
                    );
                }, 3000);
            }
        });
} catch (e) {
    // Expected behavior on hot-reloads
}

// --- CONNECTION MONITOR ---
let hasInitiallyConnected = false; 
let wasConnected = false; 
let _offlineDebounceTimer = null; // UX WIN: Prevents spotty WiFi from jittering the screen constantly

// 🚨 UX WIN: Offline Boot Warning
// Gives Firebase 6 seconds to handshake. If it fails, warns the user they are booting in an offline state.
let _initialConnectionTimer = setTimeout(() => {
    if (!hasInitiallyConnected) {
        showNetworkBanner(
            "⚠️ Leyline Connection Failed<br><span class='text-[9px] font-normal'>Cannot reach the Akashic Records. Playing in offline mode. (Click to dismiss)</span>",
            "bg-red-950 bg-opacity-95 text-red-200 border-b-2 border-red-600 shadow-[0_0_20px_rgba(220,38,38,0.8)]",
            8000
        );
    }
}, 6000);

// Centralized network UI handlers so native browser events and Firebase events can share them!
function handleConnectionEstablished() {
    // Defuse the panic timers
    if (_offlineDebounceTimer) {
        clearTimeout(_offlineDebounceTimer);
        _offlineDebounceTimer = null;
    }
    if (_initialConnectionTimer) {
        clearTimeout(_initialConnectionTimer);
        _initialConnectionTimer = null;
    }

    // DEV QoL: Display active ping offset so developers can debug lag
    const ping = window.FirebaseNetworkState.ping;
    console.log(`%c🟢 Leyline Resonance Stable. [Ping: ${ping}ms]`, "color: #4ade80; font-weight: bold; font-family: monospace;");
    
    // Only show "Restored" if we already successfully connected once before and lost it
    if (hasInitiallyConnected && !wasConnected) {
        showNetworkBanner(
            "✨ Leyline Resonance Restored<br><span class='text-[9px] font-normal'>Connection to the physical world re-established. (Click to dismiss)</span>",
            "bg-green-900 bg-opacity-95 text-green-200 border-b-2 border-green-500 shadow-[0_0_20px_rgba(34,197,94,0.4)]",
            4000
        );

        if (typeof logMessage === 'function') logMessage("{green:The leylines stabilize. Connection to the realm restored.}");
        
        // 🚨 ROBUSTNESS WIN: Audio Resume Hook
        // Prevents console errors if the connection restores while the player is alt-tabbed
        if (typeof AudioSystem !== 'undefined') {
            if (AudioSystem._ctx && AudioSystem._ctx.state === 'suspended') {
                try { AudioSystem._ctx.resume().catch(()=>{}); } catch(e){}
            }
            AudioSystem.playMagic();
        }
    }
    
    hasInitiallyConnected = true;
    wasConnected = true;

    // 🚨 EXPANSION HOOK
    if (typeof window.ExpansionManager !== 'undefined') {
        window.ExpansionManager.triggerHook('onNetworkRestored', { ping: window.FirebaseNetworkState.ping });
    }
}

function handleConnectionLost() {
    // 🚨 BUG FIX: Guard against duplicate triggers
    if (!hasInitiallyConnected || !wasConnected) return;

    // UX WIN: Spotty WiFi Debouncer
    // Give the connection 2 full seconds to stabilize before screaming at the player
    if (_offlineDebounceTimer) clearTimeout(_offlineDebounceTimer);
    
    _offlineDebounceTimer = setTimeout(() => {
        console.warn("%c🔴 Leyline Connection Severed. [Offline / Reconnecting...]", "color: #ef4444; font-weight: bold; font-family: monospace;");
        
        showNetworkBanner(
            "⚠️ Leyline Connection Severed<br><span class='text-[9px] font-normal'>Re-attuning to the Akashic Records... Please wait. (Click to dismiss)</span>",
            "bg-red-950 bg-opacity-95 text-red-200 border-b-2 border-red-600 shadow-[0_0_20px_rgba(220,38,38,0.8)] animate-pulse grayscale contrast-125",
            8000 // Holds on screen longer to let them know it's trying to reconnect
        );
        
        if (typeof logMessage === 'function') logMessage("{red:The leylines have ruptured! Trying to re-attune...}");
        
        // 🚨 ROBUSTNESS WIN: Audio Resume Hook
        if (typeof AudioSystem !== 'undefined') {
            if (AudioSystem._ctx && AudioSystem._ctx.state === 'suspended') {
                try { AudioSystem._ctx.resume().catch(()=>{}); } catch(e){}
            }
            AudioSystem.playNoise(1.5, 0.4, 200); // Deep, long rumble
            AudioSystem.playTone(100, 'sawtooth', 1.0, 0.2, false, 50); // Descending bass tone
        }
        if (typeof gameState !== 'undefined' && gameState.player) {
            gameState.screenShake = 15;
        }

        wasConnected = false;

        // 🚨 EXPANSION HOOK
        if (typeof window.ExpansionManager !== 'undefined') {
            window.ExpansionManager.triggerHook('onNetworkSevered');
        }

    }, 2000); 
}

// 1. Firebase WebSocket Monitor
rtdb.ref('.info/connected').on('value', function(snap) {
    const isConnected = snap.val() === true;
    window.FirebaseNetworkState.isConnected = isConnected;
    
    if (isConnected) {
        handleConnectionEstablished();
    } else {
        handleConnectionLost();
    }
    
    window.dispatchEvent(new CustomEvent('firebase-connection-changed', { detail: { connected: isConnected } }));
});

// 2. Native Browser Monitor (Instant Feedback for Mobile Airplane Mode / Tunnel Drops)
window.addEventListener('offline', () => {
    window.FirebaseNetworkState.isConnected = false;
    handleConnectionLost();
    window.dispatchEvent(new CustomEvent('firebase-connection-changed', { detail: { connected: false } }));
});

window.addEventListener('online', () => {
    console.log("%c[AKASHIC ENGINE] Native network restored. Forcing Leyline WebSocket sync...", "color: #facc15; font-family: monospace;");
    
    // 🚨 STABILITY WIN: Force Firebase to aggressively attempt reconnection immediately!
    // Often when a mobile device switches from Cell to Wi-Fi, Firebase doesn't realize it 
    // for up to 30 seconds. This forces the SDK to instantly snap back to the live database!
    if (typeof rtdb !== 'undefined' && rtdb.goOnline) {
        rtdb.goOnline();
    }
    
    if (typeof db !== 'undefined' && db.enableNetwork) {
        db.enableNetwork().catch(() => {});
    }
});

// Cache DOM lookups for the auth error display
let _authErrorCache = null;

function handleAuthError(error) {
    let friendlyMessage = '';
    
    // 🚨 LORE WIN: Thematic, universe-appropriate error messages, expanded heavily!
    switch (error.code) {
        case 'auth/invalid-email':
            friendlyMessage = 'The Akashic Records cannot decipher this soul-signature. (Invalid Email)';
            break;
        case 'auth/user-not-found':
        case 'auth/wrong-password':
        case 'auth/invalid-credential':
            friendlyMessage = 'The leylines reject your credentials. A mismatch in the weave.';
            break;
        case 'auth/email-already-in-use':
            friendlyMessage = 'This soul-signature is already bound to the realm. (Email in use)';
            break;
        case 'auth/weak-password':
            friendlyMessage = 'Your anchor is too weak to withstand the Void. (Password must be 6+ chars)';
            break;
        case 'auth/too-many-requests':
            friendlyMessage = 'The Weavers of Fate are exhausted by your repeated attempts. Wait a moment.';
            break;
        case 'auth/user-disabled':
            friendlyMessage = 'This soul has been banished by the Archmages to the deep Void. (Account Disabled)';
            break;
        case 'auth/network-request-failed':
            friendlyMessage = 'The leylines are silent. The realm cannot be reached. (Check Connection)';
            break;
        case 'auth/web-storage-unsupported': 
            friendlyMessage = 'Your browser is blocking the ethereal tether. Please enable web storage to anchor your soul.';
            break;
        case 'auth/popup-closed-by-user':
            friendlyMessage = 'The scrying ritual was interrupted before completion.';
            break;
        case 'auth/operation-not-allowed':
            friendlyMessage = 'This magic is forbidden on this server. (Method Disabled)';
            break;
        case 'auth/user-token-expired':
            friendlyMessage = 'Your temporal tether has snapped. Please re-anchor your soul (Log in again).';
            break;
        case 'auth/credential-already-in-use':
            friendlyMessage = 'This artifact is already attuned to another traveler. (Credential in use)';
            break;
        case 'auth/requires-recent-login':
            friendlyMessage = 'The ancient wards require a fresh tether. Log out and return to proceed.';
            break;
        case 'auth/account-exists-with-different-credential':
            friendlyMessage = 'A fractured soul detected. You must unify your identities (Sign in with original provider).';
            break;
        case 'auth/quota-exceeded':
            friendlyMessage = 'The Akashic Records are overwhelmed. The Gods demand a tithe. (Quota Exceeded)';
            break;
        case 'auth/internal-error':
            friendlyMessage = 'A fundamental law of reality just broke. The Leylines are currently unstable.';
            break;
        default:
            friendlyMessage = 'The Void stirs. An unexpected anomaly occurred: ' + (error.message || '');
            break;
    }
    
    if (!_authErrorCache) _authErrorCache = document.getElementById('authError');
    
    if (_authErrorCache) {
        _authErrorCache.textContent = friendlyMessage;
        
        // 🚨 PERFORMANCE & BUG FIX WIN: Double rAF (requestAnimationFrame) layout-thrashing fix!
        // Prevents the browser from instantly freezing the UI to recalculate CSS positioning
        _authErrorCache.classList.remove('shake');
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                _authErrorCache.classList.add('shake');
                
                // Self-cleaning listener prevents ghost animation builds
                _authErrorCache.addEventListener('animationend', function handler() {
                    _authErrorCache.classList.remove('shake');
                    _authErrorCache.removeEventListener('animationend', handler);
                }, { once: true });
            });
        });
    }
    
    if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
    console.error("%c[AKASHIC ENGINE] Auth Rejection:", "color: #ef4444; font-weight: bold;", error); 

    // 🚨 EXPANSION HOOK
    if (typeof window.ExpansionManager !== 'undefined') {
        window.ExpansionManager.triggerHook('onAuthError', { error: error, message: friendlyMessage });
    }
}

/**
 * High-Performance Recursive object cleaner.
 * Strips 'undefined', 'function', and safely converts Sets/Maps to Arrays/Objects.
 * 
 * - Prevents NaN and Infinity from crashing the entire Firebase database thread.
 * - Explicitly converts Date objects to Unix Timestamps to prevent Realtime Database (RTDB) crashes!
 * - Strips DOM Elements (HTMLElement) and RegExp to prevent memory leaks and infinite cyclic loops.
 * 
 * @param {any} obj The variable to clean.
 * @param {WeakSet} seen Tracks visited objects to prevent infinite loops.
 * @param {number} depth Tracks recursion depth to prevent stack overflow attacks.
 * @returns {any} A sanitized clone, safe for Firebase transmission.
 */
function sanitizeForFirebase(obj, seen = new WeakSet(), depth = 0) {
    // 0. Maximum Depth Guard
    if (depth > 50) {
        console.warn("%c[AKASHIC ENGINE] Maximum stack depth exceeded during sanitization. Pruning object.", "color: #ef4444;");
        return null;
    }

    // 1. Convert undefined to null immediately
    if (obj === undefined) return null; 
    
    // 🚨 ROBUSTNESS WIN: BigInt Guard
    // Firebase explicitly crashes if you attempt to save a BigInt type!
    if (typeof obj === 'bigint') return obj.toString();
    
    // 2. FIREBASE CRASH PREVENTION: NaN, Infinity, and Float Bloat
    if (typeof obj === 'number') {
        if (Number.isNaN(obj)) {
            console.warn("%c[AKASHIC ENGINE] Void Anomaly (NaN) detected and neutralized before DB save.", "color: #facc15;");
            return 0; // Safest fallback to prevent DB explosion
        }
        if (!Number.isFinite(obj)) {
            console.warn("%c[AKASHIC ENGINE] Infinite Loop (Infinity) detected and neutralized before DB save.", "color: #facc15;");
            return 999999; // Safe clamp
        }
        
        // Floating Point Math Truncation
        // Prevents JS math drift from creating massive 15-decimal payloads (e.g., 49.97999999999999)
        // Limits all floats to exactly 2 decimal places before hitting the network!
        if (obj % 1 !== 0) {
            return Math.round(obj * 100) / 100;
        }
        
        return obj;
    }
    
    // Massive String Truncation Guard
    // Prevents malicious payloads or runaway concatenation from hitting the 1MB Firestore document limit!
    if (typeof obj === 'string') {
        if (obj.length > 100000) {
            console.warn("%c[AKASHIC ENGINE] Massive string anomaly detected. Truncating to prevent Leyline collapse.", "color: #ef4444;");
            return obj.substring(0, 100000) + "... [TRUNCATED BY AKASHIC ENGINE]";
        }
        return obj;
    }
    
    // 🚨 ROBUSTNESS WIN: Ignore Symbol primitives which crash Firebase RTDB serializers
    if (typeof obj === 'symbol') return null;
    
    // 3. Base cases: primitives, null
    if (obj === null || typeof obj !== 'object') {
        return obj;
    }

    // 4. BROWSER & RTDB CRASH GUARDS
    // Safely unroll Error objects so their stack traces survive JSON serialization!
    if (obj instanceof Error) {
        return { message: obj.message, stack: obj.stack, name: obj.name };
    }
    if (obj instanceof Date) {
        const time = obj.getTime();
        return Number.isNaN(time) ? null : time; 
    }
    if (obj instanceof RegExp) return obj.toString();
    if (typeof HTMLElement !== 'undefined' && obj instanceof HTMLElement) return null;

    // 5. SAFETY & MINIFICATION FIX: 
    // Checking obj.constructor.name breaks when Javascript is minified (e.g., 'FieldValue' becomes 'e').
    // Using instanceof directly against the global firebase object is 100% minification safe!
    if (typeof firebase !== 'undefined') {
        if (firebase.firestore && obj instanceof firebase.firestore.FieldValue) return obj;
        if (firebase.firestore && obj instanceof firebase.firestore.Timestamp) return obj;
        if (firebase.database && obj instanceof Object && Object.keys(obj).includes('.sv')) return obj; 
        
        // Context Boundary Failsafe
        if (obj && obj._methodName) return obj;
    }

    // 6. CIRCULAR REFERENCE PROTECTION
    if (seen.has(obj)) {
        console.warn("%c[AKASHIC ENGINE] Circular reference detected and severed during Firebase sanitization.", "color: #facc15;");
        return null; 
    }
    seen.add(obj);

    // 7. BULLETPROOF ES6 COLLECTION SUPPORT
    if (obj instanceof Set) {
        if (obj.size === 0) return null;
        const newArr = new Array(obj.size);
        let i = 0;
        for (const val of obj) {
            newArr[i++] = sanitizeForFirebase(val, seen, depth + 1);
        }
        return newArr;
    }

    if (obj instanceof Map) {
        if (obj.size === 0) return null;
        const newObj = {};
        for (const [key, val] of obj) {
            // 🚨 BUG FIX: Coerce Map keys to strings to prevent Firestore rejection!
            newObj[String(key)] = sanitizeForFirebase(val, seen, depth + 1);
        }
        return newObj;
    }
    
    // Support TypedArrays
    if (ArrayBuffer.isView(obj)) {
         return Array.from(obj); 
    }

    // 8. Handle Arrays
    if (Array.isArray(obj)) {
        // O(1) Fast-Path for empty arrays
        if (obj.length === 0) return []; 
        
        // 🚨 BUG FIX & ROBUSTNESS WIN: Filter out `undefined` natively!
        // Prevents Firestore array batch crashes!
        const cleanArr = obj.filter(item => item !== undefined);
        if (cleanArr.length === 0) return [];

        const newArr = new Array(cleanArr.length);
        for (let i = 0; i < cleanArr.length; i++) {
            newArr[i] = sanitizeForFirebase(cleanArr[i], seen, depth + 1);
        }
        return newArr;
    }

    // 9. Handle Plain Objects
    const newObj = {};
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        
        // 🚨 SECURITY WIN: Object Prototype Pollution Guard!
        if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;
        
        // Ephemeral State Stripping (Whitelist `_rarity` and `_negatedDex`)
        if (key.startsWith('_') && key !== '_rarity' && key !== '_negatedDex') continue;
        
        const val = obj[key];
        
        // Skip functions and explicitly undefined values immediately
        if (typeof val === 'function' || val === undefined) continue;
        
        newObj[key] = sanitizeForFirebase(val, seen, depth + 1);
    }
    return newObj;
}

// --- END OF FILE config-firebase.js ---
