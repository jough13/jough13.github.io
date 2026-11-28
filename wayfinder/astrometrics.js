function handleAnomaly() { 
    openGenericModal("DEEP SPACE ASTROMETRICS");
    const listEl = document.getElementById('genericModalList');
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');

    listEl.innerHTML = ''; 

    const phenomena = [
        // ... (Original 3: Pulsar, Magnetar, Singularity)
        {
            id: 'PULSAR', title: "MILLISECOND PULSAR", icon: "💫", color: "#00E0E0",
            desc: "A rapidly rotating neutron star emitting beams of intense electromagnetic radiation.",
            science: "Because of the conservation of angular momentum, it is spinning at hundreds of revolutions per second.",
            flavor: "You calibrate your ship's optical array to filter the blinding radiation.",
            actionLabel: "RECORD TIMING DATA (Risk Shields)",
            execute: () => resolvePhenomenon('PULSAR')
        },
        {
            id: 'MAGNETAR', title: "MAGNETAR FIELD", icon: "🧲", color: "#FF00FF",
            desc: "A rare neutron star with an overwhelmingly powerful magnetic field.",
            science: "Crustal stresses cause 'starquakes', releasing massive bursts of soft gamma repeaters.",
            flavor: "The magnetic shear is already causing your ship's hull to groan.",
            actionLabel: "CAPTURE HARMONICS (Risk Hull)",
            execute: () => resolvePhenomenon('MAGNETAR')
        },
        {
            id: 'SINGULARITY', title: "MICRO-SINGULARITY", icon: "⚫", color: "#9933FF",
            desc: "A localized, rogue black hole actively feeding on the interstellar medium.",
            science: "By skimming the ergosphere, you can theoretically extract rotational energy via the Penrose process.",
            flavor: "You route all auxiliary power to your thrusters.",
            actionLabel: "SKIM ERGOSPHERE (Risk Fuel & Hull)",
            execute: () => resolvePhenomenon('SINGULARITY')
        },
        // --- NEW PHENOMENA ---
        {
            id: 'QUASAR', title: "QUASAR JET", icon: "🎇", color: "var(--warning)",
            desc: "An active galactic nucleus powered by a supermassive black hole, firing a relativistic jet of plasma directly across your flight path.",
            science: "The jet is traveling at 99.9% the speed of light. Minor misalignment will instantly vaporize your vessel.",
            flavor: "Your proximity alarms are screaming. The sheer radiation output is scrambling your HUD.",
            actionLabel: "MEASURE RELATIVISTIC JET (High Risk)",
            execute: () => resolvePhenomenon('QUASAR')
        },
        {
            id: 'SUPERNOVA', title: "SUPERNOVA REMNANT", icon: "💥", color: "var(--danger)",
            desc: "The expanding shockwave of a detonated star, creating a vast, superheated cloud of ionized gas.",
            science: "The immense heat of the blast wave is actively forging heavy, rare-earth isotopes.",
            flavor: "You can plunge into the shockwave to physically scoop the heavy isotopes, but the thermal load will be immense.",
            actionLabel: "SCOOP ISOTOPES (Risk Hull)",
            execute: () => resolvePhenomenon('SUPERNOVA')
        },
        {
            id: 'WHITE_DWARF', title: "BINARY MERGER", icon: "✨", color: "var(--gold-text)",
            desc: "Two white dwarfs locked in a decaying orbit, spiraling toward a catastrophic merger.",
            science: "The orbital decay is emitting massive gravitational waves that are distorting spacetime around your ship.",
            flavor: "Your navigation computer struggles to compensate for the shifting geometry of space.",
            actionLabel: "RECORD GRAVITY WAVES",
            execute: () => resolvePhenomenon('WHITE_DWARF')
        }
    ];

    const encounter = phenomena[Math.floor(Math.random() * phenomena.length)];

    detailEl.innerHTML = `
        <div style="text-align:center; padding: 30px 20px;">
            <div style="font-size:60px; margin-bottom:15px; filter: drop-shadow(0 0 20px ${encounter.color});">${encounter.icon}</div>
            <h3 style="color:${encounter.color}; margin-bottom:15px; letter-spacing: 2px;">${encounter.title}</h3>
            <div style="text-align:left; background:rgba(0,0,0,0.4); padding:15px; border-left:3px solid ${encounter.color}; margin-bottom:15px;">
                <p style="color:var(--text-color); font-size:13px; line-height:1.6; margin-top:0;">${encounter.desc}</p>
                <p style="color:var(--item-desc-color); font-size:12px; line-height:1.5; margin-bottom:0; font-style:italic;"><strong>Astrometrics:</strong> ${encounter.science}</p>
            </div>
            <p style="color:var(--accent-color); font-size:13px; line-height:1.5; padding: 0 10px;">${encounter.flavor}</p>
        </div>
    `;

    actionsEl.innerHTML = `
        <button class="action-button" style="border-color:${encounter.color}; color:${encounter.color}; box-shadow: 0 0 10px ${encounter.color}44;" onclick="(${encounter.execute})()">${encounter.actionLabel}</button>
        <button class="action-button" onclick="evadeAnomaly()">ABORT AND RETREAT</button>
    `;
}

function resolvePhenomenon(type) {
    const detailEl = document.getElementById('genericDetailContent');
    const actionsEl = document.getElementById('genericModalActions');
    let resultHtml = "";
    let observationSucceeded = true;

    const spaceLeft = (typeof PLAYER_CARGO_CAPACITY !== 'undefined' ? PLAYER_CARGO_CAPACITY : 50) - (typeof currentCargoLoad !== 'undefined' ? currentCargoLoad : 0);

    const hasHealthPhysicist = (typeof hasPlayerPerk === 'function' && hasPlayerPerk('HEALTH_PHYSICIST')) ||
        (typeof playerPerks !== 'undefined' && playerPerks.has && playerPerks.has('HEALTH_PHYSICIST'));
    const utilComp = (typeof playerShip !== 'undefined' && playerShip.components && typeof COMPONENTS_DATABASE !== 'undefined')
        ? COMPONENTS_DATABASE[playerShip.components.utility]
        : null;
    const hasRadShield = hasHealthPhysicist || Boolean(utilComp && utilComp.stats && utilComp.stats.radImmunity);

    if (type === 'PULSAR') {
        if (Math.random() < 0.6) {
            if (hasRadShield) {
                resultHtml += `<span style="color:var(--success)">RADIATION DEFLECTED!</span> Dosimetry shielding neutralized the pulsar burst (0 damage).<br><br>`;
            } else {
                playerShields -= 25;
                if (playerShields < 0) {
                    const spill = Math.abs(playerShields);
                    playerShields = 0;
                    if (typeof GameBus !== 'undefined') GameBus.emit('HULL_DAMAGED', { amount: spill, reason: "Radiation Burst" });
                    if (playerHull <= 0) { closeGenericModal(); return; }
                }
                resultHtml += `<span style="color:var(--danger)">RADIATION SURGE!</span> Stripped <span style="color:var(--danger)">25 Shields</span>.<br><br>`;
            }
        }
        playerXP += 100;

        if (spaceLeft >= 1) {
            playerCargo['DATA_PULSAR'] = (playerCargo['DATA_PULSAR'] || 0) + 1;
            resultHtml += `<span style="color:var(--success)">DATA ACQUIRED.</span> Gained <span style="color:var(--gold-text)">1x Pulsar Timing Data</span> and <span style="color:var(--success)">+100 XP</span>!`;
        } else {
            resultHtml += `<span style="color:var(--warning)">DATA ACQUIRED.</span> Cargo hold full! Data discarded. Gained <span style="color:var(--success)">+100 XP</span>!`;
        }
    }
    else if (type === 'MAGNETAR') {
        const dmg = 15 + Math.floor(Math.random() * 20);
        if (typeof GameBus !== 'undefined') GameBus.emit('HULL_DAMAGED', { amount: dmg, reason: "Magnetic Shear" });
        if (playerHull <= 0) { closeGenericModal(); return; }

        resultHtml += `<span style="color:var(--danger)">STARQUAKE!</span> Hull takes <span style="color:var(--danger)">${dmg} damage</span>.<br><br>`;
        playerXP += 150;

        if (spaceLeft >= 1) {
            playerCargo['DATA_MAGNETAR'] = (playerCargo['DATA_MAGNETAR'] || 0) + 1;
            resultHtml += `<span style="color:var(--success)">HARMONICS RECORDED.</span> Gained <span style="color:var(--gold-text)">1x Magnetar Harmonics</span> and <span style="color:var(--success)">+150 XP</span>!`;
        } else {
            resultHtml += `<span style="color:var(--warning)">HARMONICS RECORDED.</span> Cargo hold full! Data discarded. Gained <span style="color:var(--success)">+150 XP</span>!`;
        }
    }
    else if (type === 'SINGULARITY') {
        if (playerFuel < 50) {
            observationSucceeded = false;
            if (typeof GameBus !== 'undefined') GameBus.emit('HULL_DAMAGED', { amount: 50, reason: "Gravitational Shear" });
            if (playerHull <= 0) { closeGenericModal(); return; }
            resultHtml += `<span style="color:var(--danger)">INSUFFICIENT THRUST!</span> Failed to skim the ergosphere and took <span style="color:var(--danger)">50 damage</span>. (Requires 50 Fuel).`;
        } else {
            playerFuel -= 50;
            playerXP += 300;
            if (spaceLeft >= 1) {
                playerCargo['DATA_SINGULARITY'] = (playerCargo['DATA_SINGULARITY'] || 0) + 1;
                resultHtml += `<span style="color:var(--success)">TELEMETRY SECURED.</span> Gained <span style="color:#FF33FF">1x Singularity Telemetry</span> and <span style="color:var(--success)">+300 XP</span>!`;
            } else {
                resultHtml += `<span style="color:var(--warning)">TELEMETRY SECURED.</span> Cargo hold full! Data discarded. Gained <span style="color:var(--success)">+300 XP</span>!`;
            }
        }
    }
    else if (type === 'QUASAR') {
        if (Math.random() < 0.5) {
            observationSucceeded = false;
            const quasarDmg = hasRadShield ? 20 : 40;
            if (typeof GameBus !== 'undefined') GameBus.emit('HULL_DAMAGED', { amount: quasarDmg, reason: "Relativistic Jet" });
            if (playerHull <= 0) { closeGenericModal(); return; }
            resultHtml += `<span style="color:var(--danger)">MISALIGNMENT!</span> The relativistic jet scorches your hull for <span style="color:var(--danger)">${quasarDmg} damage</span>${hasRadShield ? ' (halved by Dosimetry shielding)' : ''}. No clean spectrography captured.`;
        } else {
            playerXP += 400;
            if (spaceLeft >= 1) {
                playerCargo['DATA_QUASAR'] = (playerCargo['DATA_QUASAR'] || 0) + 1;
                resultHtml += `<span style="color:var(--success)">PERFECT ALIGNMENT.</span> Gained <span style="color:var(--gold-text)">1x Quasar Spectrography</span> and <span style="color:var(--success)">+400 XP</span>!`;
            } else {
                resultHtml += `<span style="color:var(--warning)">PERFECT ALIGNMENT.</span> Cargo hold full! Data discarded. Gained <span style="color:var(--success)">+400 XP</span>!`;
            }
        }
    }
    else if (type === 'SUPERNOVA') {
        if (typeof GameBus !== 'undefined') GameBus.emit('HULL_DAMAGED', { amount: 20, reason: "Thermal Overload" });
        if (playerHull <= 0) { closeGenericModal(); return; }

        playerXP += 200;
        resultHtml += `<span style="color:var(--warning)">THERMAL OVERLOAD.</span> You scoop the plasma but take <span style="color:var(--danger)">20 damage</span>.<br>`;

        let obtainedSupernova = false;
        let obtainedMetals = 0;
        let tempSpace = spaceLeft;

        if (tempSpace >= 1) {
            playerCargo['DATA_SUPERNOVA'] = (playerCargo['DATA_SUPERNOVA'] || 0) + 1;
            obtainedSupernova = true;
            tempSpace--;
        }
        if (tempSpace >= 1) {
            obtainedMetals = Math.min(3, tempSpace);
            playerCargo['RARE_METALS'] = (playerCargo['RARE_METALS'] || 0) + obtainedMetals;
        }

        if (obtainedSupernova && obtainedMetals === 3) {
            resultHtml += `Gained <span style="color:var(--gold-text)">1x Supernova Data</span> and <span style="color:var(--accent-color)">3x Rare Metals</span>!`;
        } else if (obtainedSupernova || obtainedMetals > 0) {
            resultHtml += `Gained ${obtainedSupernova ? '<span style="color:var(--gold-text)">1x Supernova Data</span>' : ''}${obtainedSupernova && obtainedMetals > 0 ? ' and ' : ''}${obtainedMetals > 0 ? `<span style="color:var(--accent-color)">${obtainedMetals}x Rare Metals</span>` : ''}! (Hold full, lost remainder).`;
        } else {
            resultHtml += `Cargo hold full! Salvage discarded.`;
        }
    }
    else if (type === 'WHITE_DWARF') {
        playerXP += 250;
        resultHtml += `<span style="color:var(--success)">GRAVITATIONAL WAVES RECORDED.</span> A completely safe, but awe-inspiring observation. Gained <span style="color:var(--success)">+250 XP</span>.`;
    }

    if (typeof updateCurrentCargoLoad === 'function') updateCurrentCargoLoad();

    // Mark studied & complete SURVEY contracts ONLY when the observation actually succeeded
    if (observationSucceeded) {
        const curTile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(playerX, playerY) : null;
        if (curTile && getTileChar(curTile) === ANOMALY_CHAR_VAL) {
            updateWorldState(playerX, playerY, { studied: true, lastInteraction: currentGameDate });
        }

        if (playerActiveMission && playerActiveMission.type === "SURVEY" && !playerActiveMission.isComplete) {
            const progress = playerActiveMission.progress.survey_0;
            if (progress && !progress.complete) {
                progress.scanned = true;
                progress.complete = true;
                if (typeof checkMissionObjectiveCompletion === 'function') checkMissionObjectiveCompletion();
                if (typeof renderMissionTracker === 'function') renderMissionTracker();
            }
        }
        if (typeof soundManager !== 'undefined') soundManager.playGain();
    }

    const leveledUp = typeof checkLevelUp === 'function' ? checkLevelUp() : false;
    if (!leveledUp) {
        detailEl.innerHTML = `<div style="text-align:center; padding: 40px 20px;"><h3 style="color:var(--text-color); margin-bottom:20px;">${observationSucceeded ? 'OBSERVATION COMPLETE' : 'OBSERVATION ABORTED'}</h3><p style="font-size:14px; line-height:1.6; background:rgba(0,0,0,0.3); padding:15px; border-radius:4px;">${resultHtml}</p></div>`;
        actionsEl.innerHTML = `<button class="action-button full-width-btn" onclick="closeGenericModal(); changeGameState(GAME_STATES.GALACTIC_MAP); render();">RESUME COURSE</button>`;
    }

    if (typeof renderUIStats === 'function') renderUIStats();
    if (typeof autoSaveGame === 'function') autoSaveGame();
}

function evadeAnomaly() {
    logMessage("<span style='color:var(--warning)'>You alter your heading to avoid the stellar phenomenon.</span>");
    closeGenericModal();
    if (typeof changeGameState === 'function') changeGameState(GAME_STATES.GALACTIC_MAP);
    if (typeof render === 'function') render();
}
