// --- START OF FILE magic.js ---

/**
 * Shared raycast & tile lookup helper for spells.
 * Prevents duplicating map-mode branching across every aimed spell and ensures
 * walkable forest tiles ('F') don't block projectiles.
 */
function _getSpellTileInfo(x, y) {
    let tile = '.';
    let isSolid = false;
    let hasLiveEnemy = false;

    if (gameState.mapMode === 'dungeon') {
        const map = typeof chunkManager !== 'undefined' ? chunkManager.caveMaps[gameState.currentCaveId] : null;
        tile = map?.[y]?.[x] || ' ';
        const theme = typeof CAVE_THEMES !== 'undefined' ? CAVE_THEMES[gameState.currentCaveTheme] : null;
        const wallTile = theme ? theme.wall : '▓';
        hasLiveEnemy = Boolean(gameState.instancedEnemies && gameState.instancedEnemies.some(e => e && e.x === x && e.y === y && e.health > 0));
        if (!hasLiveEnemy && (tile === wallTile || tile === '▓' || tile === '▒' || tile === '+' || tile === '🔒' || tile === ' ')) {
            isSolid = true;
        }
    } else if (gameState.mapMode === 'castle') {
        const map = typeof chunkManager !== 'undefined' ? chunkManager.castleMaps[gameState.currentCastleId] : null;
        tile = map?.[y]?.[x] || ' ';
        hasLiveEnemy = Boolean(gameState.instancedEnemies && gameState.instancedEnemies.some(e => e && e.x === x && e.y === y && e.health > 0));
        if (!hasLiveEnemy && (tile === '▓' || tile === '▒' || tile === '🧱' || tile === '+' || tile === '🔒' || tile === ' ')) {
            isSolid = true;
        }
    } else {
        const enemyId = `overworld:${x},${-y}`;
        const liveEnemy = gameState.sharedEnemies ? gameState.sharedEnemies[enemyId] : null;
        hasLiveEnemy = Boolean(liveEnemy && liveEnemy.health > 0);
        tile = hasLiveEnemy ? liveEnemy.tile : (typeof chunkManager !== 'undefined' ? chunkManager.getTile(x, y) : '.');
        if (!hasLiveEnemy && ['^', '▓', '▒', '🧱', '+', '☒', '🔒'].includes(tile)) {
            isSolid = true;
        }
    }

    return { tile, isSolid, hasLiveEnemy };
}

/**
 * Resolves spell definitions across both core SPELL_DATA and Rune-Weaving custom spells.
 */
function _resolveSpellData(spellId) {
    if (typeof SPELL_DATA !== 'undefined' && SPELL_DATA[spellId]) return SPELL_DATA[spellId];
    if (typeof gameState !== 'undefined' && gameState.player && gameState.player.customSpells && gameState.player.customSpells[spellId]) {
        return gameState.player.customSpells[spellId];
    }
    return null;
}

/**
 * Applies spell-inflicted status effects to an enemy object (works for both instanced & overworld).
 */
function _applySpellStatusToEnemy(enemy, spellData, spellId, player, x, y) {
    if (!enemy || enemy.health <= 0 || !spellData) return false;
    let mutated = false;

    const rootMult = Number(player._rootMultiplier) || 1;

    if (spellData.inflicts && Math.random() < (Number(spellData.inflictChance) || 0.25)) {
        if (spellData.inflicts === 'frostbite' && (enemy.frostbiteTurns || 0) <= 0) {
            logMessage(`{cyan:The ${enemy.name} is afflicted with Frostbite!}`);
            enemy.frostbiteTurns = 5;
            mutated = true;
        } else if (spellData.inflicts === 'poison' && (enemy.poisonTurns || 0) <= 0) {
            logMessage(`{green:The ${enemy.name} is poisoned!}`);
            enemy.poisonTurns = 3;
            mutated = true;
        } else if (spellData.inflicts === 'root' && (enemy.rootTurns || 0) <= 0) {
            const dur = 3 * rootMult;
            logMessage(`{green:Roots burst from the ground, trapping the ${enemy.name}!}`);
            enemy.rootTurns = dur;
            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(x, y, "ROOTED", "#4ade80");
            mutated = true;
        } else if (spellData.inflicts === 'burn' && (enemy.burnTurns || 0) <= 0) {
            logMessage(`{orange:The ${enemy.name} catches fire!}`);
            enemy.burnTurns = 3;
            mutated = true;
        } else if (spellData.inflicts === 'stun' && !enemy.isBoss && (enemy.stunTurns || 0) <= 0) {
            logMessage(`{yellow:The ${enemy.name} is stunned!}`);
            enemy.stunTurns = 2;
            mutated = true;
        }
    }

    // Fireball has a natural chance to ignite surviving foes
    if (spellId === 'fireball' && (enemy.burnTurns || 0) <= 0 && Math.random() < 0.35) {
        logMessage(`{orange:The ${enemy.name} is scorched by flames!}`);
        enemy.burnTurns = 3;
        mutated = true;
    }

    return mutated;
}

/**
 * Handles all spellcasting logic based on SPELL_DATA
 * and the player's spellbook.
 * @param {string} spellId - The ID of the spell to cast (e.g., "lesserHeal").
 */
async function castSpell(spellId) {
    if (typeof isProcessingMove !== 'undefined' && isProcessingMove) return;

    try {
        isProcessingMove = true;

        if (typeof gameState === 'undefined' || !gameState.player || gameState.player.health <= 0) return;

        if (gameState.player.isMounted) {
            gameState.player.isMounted = false;
            logMessage(`{orange:You leap from your mount to cast a spell!}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();
            gameState.mapDirty = true;
            if (typeof render === 'function') render();
        }

        const player = gameState.player;
        const spellData = _resolveSpellData(spellId);

        if (!spellData) {
            logMessage("{red:Unknown spell. (No spell data found)}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        if (player.cooldowns && player.cooldowns[spellId] > 0) {
            logMessage(`{blue:The arcane energies are still gathering! (${player.cooldowns[spellId]} turns left)}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        const spellLevel = Number(player.spellbook[spellId]) || 0;

        if (spellLevel === 0) {
            logMessage("{gray:You don't know that spell.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        // --- 1. Check Resource Cost ---
        let cost = Number(spellData.cost) || 0;

        // ARCHMAGE: MANA FLOW
        if (spellData.costType === 'mana' && player.talents && player.talents.includes('mana_flow')) {
            cost = Math.floor(cost * 0.8);
        }

        const costType = spellData.costType;

        if (costType === 'health') {
            if ((Number(player.health) || 0) <= cost) {
                logMessage("{red:You are too weak to sacrifice your life-force.}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                return;
            }
        } else if ((Number(player[costType]) || 0) < cost) {
            logMessage(`{red:You don't have enough ${costType} to cast that.}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();

            const displayEl = typeof statDisplays !== 'undefined' ? statDisplays[costType] : document.getElementById(`${costType}Display`);
            if (displayEl && typeof triggerStatFlash === 'function') {
                triggerStatFlash(displayEl, false);
            }
            return;
        }

        // --- 2. Handle Targeting ---
        if (spellData.target === 'aimed') {
            gameState.isAiming = true;
            gameState.abilityToAim = spellId;

            const spellModal = document.getElementById('spellModal');
            if (spellModal) spellModal.classList.add('hidden');

            logMessage(`{blue:${spellData.name}: Press an arrow key or WASD to fire. (Esc) to cancel.}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playHover();
            if (typeof renderHotbar === 'function') renderHotbar();
            if (typeof render === 'function') render();
            return;

        } else if (spellData.target === 'self') {
            // Deduct cost (Blood magic bypasses Arcane Shield to prevent infinite-mana exploit)
            if (costType === 'health') {
                player.health = Math.max(1, player.health - cost);
                const hpDisp = typeof statDisplays !== 'undefined' ? statDisplays.health : document.getElementById('healthDisplay');
                if (hpDisp && typeof triggerStatFlash === 'function') triggerStatFlash(hpDisp, false);
            } else if (typeof window.modifyVital === 'function') {
                window.modifyVital(costType, -cost);
            } else {
                player[costType] = Math.max(0, player[costType] - cost);
            }

            let spellCastSuccessfully = false;
            let equipmentNeedsRender = false;
            let updates = {};

            // --- 3. Execute Spell Effect ---
            switch (spellId) {
                case 'stoneSkin': {
                    const effCon = (Number(player.constitution) || 1) + (Number(player.constitutionBonus) || 0);
                    const skinBonus = 3 + Math.floor(effCon * 0.2 * spellLevel);

                    // Non-stacking: refresh duration and take the higher defense value
                    player.defenseBonus = Math.max(Number(player.defenseBonus) || 0, skinBonus);
                    player.defenseBonusTurns = Math.max(Number(player.defenseBonusTurns) || 0, Number(spellData.duration) || 15);

                    logMessage(`{gray:Your skin turns to granite! (+${player.defenseBonus} Defense)}`);
                    if (typeof triggerStatAnimation !== 'undefined' && typeof statDisplays !== 'undefined') {
                        triggerStatAnimation(statDisplays.health, 'stat-pulse-blue');
                    }
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(player.x, player.y, "🛡️", "#9ca3af");

                    updates.defenseBonus = player.defenseBonus;
                    updates.defenseBonusTurns = player.defenseBonusTurns;
                    equipmentNeedsRender = true;
                    spellCastSuccessfully = true;
                    break;
                }

                case 'thornSkin': {
                    const effInt = (Number(player.intuition) || 1) + (Number(player.intuitionBonus) || 0);
                    const reflectAmount = (Number(spellData.baseReflect) || 2) + (effInt * spellLevel);
                    player.thornsValue = Math.max(Number(player.thornsValue) || 0, reflectAmount);
                    player.thornsTurns = Math.max(Number(player.thornsTurns) || 0, Number(spellData.duration) || 5);

                    logMessage(`{green:Your skin hardens into iron-like thorns! (Reflect ${player.thornsValue} dmg)}`);
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(player.x, player.y, "🌿", "#4ade80");

                    updates.thornsValue = player.thornsValue;
                    updates.thornsTurns = player.thornsTurns;
                    spellCastSuccessfully = true;
                    break;
                }

                case 'candlelight': {
                    if (player.candlelightTurns > 0) {
                        logMessage("{yellow:You renew the magical light.}");
                    } else {
                        logMessage("{yellow:A warm, floating orb of light appears above you.}");
                    }

                    player.candlelightTurns = Math.max(Number(player.candlelightTurns) || 0, Number(spellData.duration) || 100);

                    if (typeof triggerStatAnimation !== 'undefined' && typeof statDisplays !== 'undefined') {
                        triggerStatAnimation(statDisplays.mana, 'stat-pulse-yellow');
                    }
                    if (typeof ParticleSystem !== 'undefined') {
                        ParticleSystem.createFloatingText(player.x, player.y, "💡", "#facc15");
                    }

                    updates.candlelightTurns = player.candlelightTurns;
                    spellCastSuccessfully = true;
                    break;
                }

                case 'haste': {
                    // Non-stacking so spamming Haste doesn't grant infinite Dexterity
                    player.dexterityBonus = Math.max(Number(player.dexterityBonus) || 0, 10);
                    player.dexterityBonusTurns = Math.max(Number(player.dexterityBonusTurns) || 0, Number(spellData.duration) || 15);
                    logMessage(`{green:Time slows down around you! (+10 Dexterity)}`);
                    if (typeof triggerStatAnimation !== 'undefined' && typeof statDisplays !== 'undefined') {
                        triggerStatAnimation(statDisplays.dexterity, 'stat-pulse-green');
                    }
                    updates.dexterityBonus = player.dexterityBonus;
                    updates.dexterityBonusTurns = player.dexterityBonusTurns;
                    equipmentNeedsRender = true;
                    spellCastSuccessfully = true;
                    break;
                }

                case 'bloodSacrifice': {
                    const actualRestore = typeof window.modifyVital === 'function' ? window.modifyVital('stamina', Number(spellData.baseRestore) || 15) : 0;
                    if (actualRestore > 0) {
                        logMessage(`{green:You sacrifice your blood for energy! (+${actualRestore} Stamina)}`);
                        if (typeof ParticleSystem !== 'undefined') {
                            ParticleSystem.createExplosion(player.x, player.y, '#be123c', 15);
                            ParticleSystem.createFloatingText(player.x, player.y, `+${actualRestore}`, '#22c55e');
                        }
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playHit();
                        spellCastSuccessfully = true;
                    } else {
                        logMessage("{gray:Your stamina is already full.}");
                        player.health = Math.min(player.maxHealth, player.health + cost);
                        spellCastSuccessfully = false;
                    }
                    break;
                }

                case 'bloodBoil': {
                    const effWill = (Number(player.willpower) || 1) + (Number(player.willpowerBonus) || 0);
                    const boilDamage = (Number(spellData.baseDamage) || 12) + (effWill * spellLevel);
                    logMessage("{red:Your blood turns to superheated vapor and erupts!}");
                    gameState.screenShake = 15;
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(player.x, player.y, '#991b1b', 30);

                    const batchedPayload = {};
                    for (let y = player.y - 1; y <= player.y + 1; y++) {
                        for (let x = player.x - 1; x <= player.x + 1; x++) {
                            if (x === player.x && y === player.y) continue;
                            const res = await applySpellDamage(x, y, boilDamage, spellId, true);
                            if (res && res.hit && res.payload) Object.assign(batchedPayload, res.payload);
                        }
                    }
                    if (Object.keys(batchedPayload).length > 0 && typeof rtdb !== 'undefined') {
                        rtdb.ref().update(batchedPayload).catch(e => console.error("Blood Boil Batch Error:", e));
                    }
                    spellCastSuccessfully = true;
                    break;
                }

                case 'holyNova': {
                    const effWits = (Number(player.wits) || 1) + (Number(player.witsBonus) || 0);
                    const novaDmg = (Number(spellData.baseDamage) || 8) + (effWits * spellLevel);
                    logMessage("{gold:A blinding flash of holy energy erupts from you!}");
                    gameState.screenShake = 10;
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(player.x, player.y, '#facc15', 25);

                    const batchedPayload = {};
                    for (let y = player.y - 1; y <= player.y + 1; y++) {
                        for (let x = player.x - 1; x <= player.x + 1; x++) {
                            if (x === player.x && y === player.y) continue;
                            const res = await applySpellDamage(x, y, novaDmg, spellId, true);
                            if (res && res.hit && res.payload) Object.assign(batchedPayload, res.payload);
                        }
                    }
                    if (Object.keys(batchedPayload).length > 0 && typeof rtdb !== 'undefined') {
                        rtdb.ref().update(batchedPayload).catch(e => console.error("Holy Nova Batch Error:", e));
                    }
                    spellCastSuccessfully = true;
                    break;
                }

                case 'divineLight': {
                    // Check if any unholy targets are in range before deciding whether to refund
                    const novaRadius = Number(spellData.radius) || 2;
                    const unholyTargets = [];
                    for (let y = player.y - novaRadius; y <= player.y + novaRadius; y++) {
                        for (let x = player.x - novaRadius; x <= player.x + novaRadius; x++) {
                            if (x === player.x && y === player.y) continue;
                            const { tile } = _getSpellTileInfo(x, y);
                            const eData = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[tile] : null;
                            const tags = eData && Array.isArray(eData.tags) ? eData.tags : [];
                            if (eData && (tags.includes("undead") || tags.includes("demon") || tags.includes("void"))) {
                                unholyTargets.push({ x, y });
                            }
                        }
                    }

                    const hasAilments = (player.madnessTurns > 0 || player.poisonTurns > 0 || player.frostbiteTurns > 0 || player.burnTurns > 0 || player.rootTurns > 0);
                    const needsPlayerHeal = player.health < player.maxHealth;
                    const needsCompHeal = Boolean(player.companion && player.companion.hp < player.companion.maxHp);

                    if (!needsPlayerHeal && !hasAilments && !needsCompHeal && unholyTargets.length === 0) {
                        logMessage("{gray:The Light shines brightly, but you and your allies are already perfectly whole.}");
                        spellCastSuccessfully = false;
                        break;
                    }

                    if (player.madnessTurns > 0) logMessage("{gold:The maddening whispers are banished from your mind.}");
                    if (player.poisonTurns > 0) logMessage("{gold:The foul toxins are purged from your blood.}");
                    if (player.frostbiteTurns > 0) logMessage("{gold:The supernatural chill leaves your bones.}");
                    if (player.burnTurns > 0) logMessage("{gold:The searing flames are extinguished.}");

                    if (typeof window.modifyVital === 'function') window.modifyVital('health', player.maxHealth);
                    else player.health = player.maxHealth;

                    player.poisonTurns = 0;
                    player.frostbiteTurns = 0;
                    player.madnessTurns = 0;
                    player.rootTurns = 0;
                    player.burnTurns = 0;

                    logMessage("{gold:A holy light bathes you. You are fully restored!}");

                    if (typeof ParticleSystem !== 'undefined') {
                        ParticleSystem.createExplosion(player.x, player.y, '#facc15', 30);
                        ParticleSystem.createLevelUp(player.x, player.y);
                    }

                    if (needsCompHeal) {
                        player.companion.hp = player.companion.maxHp;
                        logMessage(`{gold:Your ${player.companion.name} is fully restored by the light!}`);
                        if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(player.companion.x, player.companion.y, "♥", "#facc15");
                    }

                    // Scorch nearby undead, demons, and void entities
                    if (unholyTargets.length > 0) {
                        const effWits = (Number(player.wits) || 1) + (Number(player.witsBonus) || 0);
                        const holyDamage = 20 + (effWits * spellLevel);
                        let hitUnholy = false;
                        const batchedPayload = {};

                        const novaPromises = unholyTargets.map(({ x, y }) =>
                            applySpellDamage(x, y, holyDamage, 'divineLight', true).then(res => {
                                if (res && res.hit) {
                                    if (res.payload) Object.assign(batchedPayload, res.payload);
                                    hitUnholy = true;
                                }
                            }).catch(e => console.error("Nova damage calculation failed:", e))
                        );

                        await Promise.all(novaPromises);

                        if (hitUnholy) logMessage("{gold:The blinding light sears the nearby darkness!}");
                        if (Object.keys(batchedPayload).length > 0 && typeof rtdb !== 'undefined') {
                            rtdb.ref().update(batchedPayload).catch(e => console.error("Nova Batch Error:", e));
                        }
                    }

                    spellCastSuccessfully = true;
                    break;
                }

                case 'lesserHeal': {
                    const effectiveWits = (Number(player.wits) || 1) + (Number(player.witsBonus) || 0);
                    const healAmount = (Number(spellData.baseHeal) || 5) + (effectiveWits * spellLevel);
                    const healedFor = typeof window.modifyVital === 'function' ? window.modifyVital('health', healAmount) : 0;

                    let compHealedFor = 0;
                    if (player.companion && player.companion.hp < player.companion.maxHp) {
                        const oldCompHp = player.companion.hp;
                        player.companion.hp = Math.min(player.companion.maxHp, player.companion.hp + healAmount);
                        compHealedFor = player.companion.hp - oldCompHp;
                    }

                    if (healedFor > 0 || compHealedFor > 0) {
                        if (healedFor > 0) {
                            logMessage(`You cast Lesser Heal and recover {green:${healedFor} health}.`);
                            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(player.x, player.y, `+${healedFor}`, '#22c55e');
                        }
                        if (compHealedFor > 0) {
                            logMessage(`{green:Your ${player.companion.name} is also healed! (+${compHealedFor} HP)}`);
                            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(player.companion.x, player.companion.y, `+${compHealedFor}`, '#22c55e');
                        }
                        spellCastSuccessfully = true;
                    } else {
                        logMessage("{gray:You cast Lesser Heal, but everyone is already at full health.}");
                        spellCastSuccessfully = false;
                    }
                    break;
                }

                case 'arcaneShield': {
                    if (player.shieldTurns > 0) {
                        logMessage("{gray:You already have an active shield!}");
                        spellCastSuccessfully = false;
                        break;
                    }

                    const effWitsShield = (Number(player.wits) || 1) + (Number(player.witsBonus) || 0);
                    const shieldAmount = (Number(spellData.baseShield) || 5) + (effWitsShield * spellLevel);

                    player.shieldValue = shieldAmount;
                    player.shieldTurns = Number(spellData.duration) || 5;

                    logMessage(`{blue:You conjure an Arcane Shield, absorbing ${shieldAmount} damage!}`);
                    if (typeof triggerStatAnimation !== 'undefined' && typeof statDisplays !== 'undefined') {
                        triggerStatAnimation(statDisplays.health, 'stat-pulse-blue');
                    }
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(player.x, player.y, "💠", "#3b82f6");

                    updates.shieldValue = player.shieldValue;
                    updates.shieldTurns = player.shieldTurns;
                    spellCastSuccessfully = true;
                    break;
                }

                case 'clarity': {
                    if (gameState.mapMode !== 'dungeon') {
                        if (gameState.currentRealm !== 0) {
                            logMessage("{purple:You cast your senses into the Void... Something vast and cold looks back.}");
                            logMessage("{red:You are afflicted with Madness!}");
                            player.madnessTurns = (Number(player.madnessTurns) || 0) + 2;

                            gameState.screenShake = 15;
                            if (typeof AudioSystem !== 'undefined') AudioSystem.playWarning();
                            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(player.x, player.y, '#a855f7', 20);
                            spellCastSuccessfully = true;
                            break;
                        } else {
                            logMessage("{gray:You can only feel for secret walls in enclosed caves.}");
                            spellCastSuccessfully = false;
                            break;
                        }
                    }

                    const map = typeof chunkManager !== 'undefined' ? chunkManager.caveMaps[gameState.currentCaveId] : null;
                    const theme = (typeof CAVE_THEMES !== 'undefined' ? CAVE_THEMES[gameState.currentCaveTheme] : null) || { floor: '.' };
                    const secretWallTile = theme.secretWall;
                    let foundWall = false;

                    if (gameState.currentCaveTheme === 'VOID') {
                        logMessage("{purple:Your mind brushes against the walls of this place... it feels alive.}");
                        player.madnessTurns = (Number(player.madnessTurns) || 0) + 1;
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playWarning();
                    }

                    if (map && secretWallTile) {
                        for (let y = -1; y <= 1; y++) {
                            for (let x = -1; x <= 1; x++) {
                                if (x === 0 && y === 0) continue;
                                const checkX = player.x + x;
                                const checkY = player.y + y;

                                if (map[checkY] && map[checkY][checkX] === secretWallTile) {
                                    map[checkY][checkX] = theme.floor;
                                    foundWall = true;
                                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(checkX, checkY, '#a855f7', 10);
                                }
                            }
                        }
                    }

                    if (foundWall) {
                        logMessage("{purple:You focus your mind... and a hidden passage is revealed!}");
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playLevelUp();
                        gameState.mapDirty = true;
                        if (typeof render === 'function') render();
                    } else {
                        logMessage("{gray:You focus, but the stone around you holds no secrets.}");
                    }

                    if (typeof triggerStatAnimation !== 'undefined' && typeof statDisplays !== 'undefined') {
                        triggerStatAnimation(statDisplays.psyche, 'stat-pulse-purple');
                    }
                    spellCastSuccessfully = true;
                    break;
                }

                case 'darkPact': {
                    const effWill = (Number(player.willpower) || 1) + (Number(player.willpowerBonus) || 0);
                    const manaRestored = (Number(spellData.baseRestore) || 10) + (effWill * spellLevel);
                    const actualRestore = typeof window.modifyVital === 'function' ? window.modifyVital('mana', manaRestored) : 0;

                    if (actualRestore > 0) {
                        logMessage(`You sacrifice {red:${cost} health} to restore {blue:${actualRestore} mana}.`);

                        if (typeof triggerStatAnimation !== 'undefined' && typeof statDisplays !== 'undefined') {
                            triggerStatAnimation(statDisplays.health, 'stat-pulse-red');
                        }

                        gameState.screenShake = 12;
                        if (typeof ParticleSystem !== 'undefined') {
                            ParticleSystem.createExplosion(player.x, player.y, '#be123c', 15);
                            ParticleSystem.createFloatingText(player.x, player.y, `-${cost}`, '#ef4444');
                        }
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playHit();
                        spellCastSuccessfully = true;
                    } else {
                        logMessage("{gray:You cast Dark Pact, but your mana is already full.}");
                        player.health = Math.min(player.maxHealth, player.health + cost);
                        spellCastSuccessfully = false;
                    }
                    break;
                }
            }

            // --- 4. Finalize Self-Cast Turn ---
            if (spellCastSuccessfully) {
                if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();

                if (!player.metrics) player.metrics = {};
                player.metrics.spellsCast = (player.metrics.spellsCast || 0) + 1;

                const spellModal = document.getElementById('spellModal');
                if (spellModal) spellModal.classList.add('hidden');

                if (typeof triggerAbilityCooldown === 'function') triggerAbilityCooldown(spellId);
                if (equipmentNeedsRender && typeof renderEquipment === 'function') renderEquipment();
                if (typeof endPlayerTurn === 'function') await endPlayerTurn(updates);
                if (typeof renderStats === 'function') renderStats();
            } else {
                // Refund cost if self-cast failed (health-cost failures refunded themselves above)
                if (costType !== 'health') {
                    player[costType] = Math.min(player['max' + costType.charAt(0).toUpperCase() + costType.slice(1)] || Infinity, player[costType] + cost);
                }

                const displayEl = typeof statDisplays !== 'undefined' ? statDisplays[costType] : document.getElementById(`${costType}Display`);
                if (displayEl && typeof triggerStatFlash === 'function') {
                    triggerStatFlash(displayEl, false);
                }
                if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                if (typeof renderStats === 'function') renderStats();
            }
        }
    } finally {
        isProcessingMove = false;
    }
}

/**
 * Universal helper function to apply spell damage to a target.
 * Handles both overworld (Firebase) and instanced enemies, elemental synergies,
 * and on-hit effects like Siphon Life and status ailments.
 *
 * Return Contract:
 * - When `isBatched === true`: ALWAYS returns `{ hit: boolean, payload: Object }`.
 * - When `isBatched === false`: Returns `boolean` (whether an enemy was damaged).
 */
async function applySpellDamage(targetX, targetY, damage, spellId, isBatched = false) {
    const emptyReturn = isBatched ? { hit: false, payload: {} } : false;

    const player = gameState.player;
    const spellData = _resolveSpellData(spellId);
    if (!spellData) return emptyReturn;

    const weather = gameState.weather;
    let finalDamage = Math.max(1, Math.floor(Number(damage) || 1));

    // --- TALENT: ARCANE POTENCY ---
    if (player.talents && player.talents.includes('arcane_potency')) {
        finalDamage += 2;
    }

    // Determine the tile and enemy data
    let tile = '.';
    let enemyInfo = null;
    let liveEnemy = null;

    if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
        const enemyId = `overworld:${targetX},${-targetY}`;
        liveEnemy = gameState.sharedEnemies ? gameState.sharedEnemies[enemyId] : null;
        tile = (liveEnemy && liveEnemy.health > 0) ? liveEnemy.tile : (typeof chunkManager !== 'undefined' ? chunkManager.getTile(targetX, targetY) : '.');
        enemyInfo = (liveEnemy && liveEnemy.health > 0) ? liveEnemy : (typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[tile] : null);
    } else {
        const map = (gameState.mapMode === 'dungeon' && typeof chunkManager !== 'undefined')
            ? chunkManager.caveMaps[gameState.currentCaveId]
            : (typeof chunkManager !== 'undefined' ? chunkManager.castleMaps[gameState.currentCastleId] : null);
        tile = (map && map[targetY] && map[targetY][targetX]) ? map[targetY][targetX] : ' ';
        enemyInfo = gameState.instancedEnemies ? gameState.instancedEnemies.find(e => e && e.x === targetX && e.y === targetY && e.health > 0) : null;
    }

    const enemyData = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[tile] : null;
    const tags = enemyData && Array.isArray(enemyData.tags) ? enemyData.tags : [];
    const isTargetInWater = (tile === '~' || tile === '≈');
    let extraStunFromLightning = false;

    // --- ELEMENTAL SYNERGY (ENVIRONMENT & ENEMY TYPES) ---
    if (spellData.element === 'lightning') {
        if (isTargetInWater || weather === 'rain' || weather === 'storm') {
            finalDamage = Math.floor(finalDamage * 2.0);
            if (enemyData) logMessage(`{yellow:The electricity conducts through the water/rain! (Critical Damage)}`);
            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(targetX, targetY, '#facc15', 5);
        }
        if (tags.includes('metal') || tags.includes('construct')) {
            finalDamage = Math.floor(finalDamage * 1.5);
            logMessage(`{yellow:The metallic enemy short-circuits! (Critical Damage & Stunned)}`);
            extraStunFromLightning = true;
        }
    } else if (spellData.element === 'fire') {
        // Environmental Fire Interactions: Spider Webs & Oil Barrels
        if (tile === '🕸') {
            logMessage("{orange:The flames burn away the spider web!}");
            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(targetX, targetY, '#f97316', 6);
            if (typeof chunkManager !== 'undefined') {
                if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') chunkManager.setWorldTile(targetX, targetY, '.');
                else if (gameState.mapMode === 'dungeon') {
                    const theme = typeof CAVE_THEMES !== 'undefined' ? CAVE_THEMES[gameState.currentCaveTheme] : null;
                    chunkManager.caveMaps[gameState.currentCaveId][targetY][targetX] = theme ? theme.floor : '.';
                } else if (gameState.mapMode === 'castle') {
                    chunkManager.castleMaps[gameState.currentCastleId][targetY][targetX] = '.';
                }
                gameState.mapDirty = true;
            }
        } else if (tile === '🛢') {
            logMessage("{orange:BOOM! Your fire spell detonates an Oil Barrel!}");
            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(targetX, targetY, '#f97316', 18);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(0.4, 0.25, 200);
            gameState.screenShake = Math.max(gameState.screenShake || 0, 15);
            if (typeof chunkManager !== 'undefined') {
                if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') chunkManager.setWorldTile(targetX, targetY, '.');
                else if (gameState.mapMode === 'dungeon') {
                    const theme = typeof CAVE_THEMES !== 'undefined' ? CAVE_THEMES[gameState.currentCaveTheme] : null;
                    chunkManager.caveMaps[gameState.currentCaveId][targetY][targetX] = theme ? theme.floor : '.';
                } else if (gameState.mapMode === 'castle') {
                    chunkManager.castleMaps[gameState.currentCastleId][targetY][targetX] = '.';
                }
                gameState.mapDirty = true;
            }
        }

        if (weather === 'rain' || weather === 'storm') {
            finalDamage = Math.max(1, Math.floor(finalDamage * 0.5));
        } else if (tile === '≈' && Math.random() < 0.15) {
            logMessage(`{orange:The fire ignites a pocket of swamp gas! BOOM!}`);
            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(targetX, targetY, '#facc15', 10);
            finalDamage = Math.floor(finalDamage * 1.5);
        }

        if (isTargetInWater) {
            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(targetX, targetY, '#f3f4f6', 6);
            if (Math.random() < 0.3) logMessage("{gray:The water boils and hisses, releasing a cloud of steam.}");
        }

        // Toxic Combustion Synergy
        if (enemyInfo && enemyInfo.poisonTurns > 0) {
            finalDamage = Math.floor(finalDamage * 1.5);
            const safeName = typeof escapeHtml === 'function' ? escapeHtml(enemyInfo.name || "enemy") : (enemyInfo.name || "enemy");
            logMessage(`{orange:The fire ignites the toxic fumes surrounding the ${safeName}! (Critical Damage)}`);
            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(targetX, targetY, '#facc15', 8);
            enemyInfo.poisonTurns = 0;
        }

        if (tags.includes('frost')) {
            finalDamage = Math.floor(finalDamage * 1.5);
            logMessage(`{orange:The fiery blast shatters the frozen enemy! (Critical Damage)}`);
        }
    } else if (spellData.element === 'frost') {
        if (weather === 'snow') finalDamage = Math.floor(finalDamage * 1.5);

        if (tags.includes('fire')) {
            finalDamage = Math.floor(finalDamage * 1.5);
            logMessage(`{cyan:The fiery entity recoils from the biting cold! (Critical Damage)}`);
        }

        // ICE BRIDGE SYNERGY
        if (isTargetInWater && gameState.mapMode === 'overworld' && typeof chunkManager !== 'undefined') {
            chunkManager.setWorldTile(targetX, targetY, '❄️', 1);
            logMessage(`{cyan:The water freezes into a solid path!}`);
            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(targetX, targetY, '#e0f2fe', 8);
        }

        if (tile === '🌋') {
            logMessage(`{cyan:The intense cold solidifies the magma into Obsidian!}`);
            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(targetX, targetY, '#1f2937', 15);
            if ((gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') && typeof chunkManager !== 'undefined') {
                chunkManager.setWorldTile(targetX, targetY, '▲', 2);
                gameState.mapDirty = true;
            }
        }
        if (tile === '🔥') {
            logMessage(`{cyan:The frost extinguishes the flames.}`);
            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(targetX, targetY, '#d4d4d8', 8);
            if ((gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') && typeof chunkManager !== 'undefined') {
                chunkManager.setWorldTile(targetX, targetY, '.');
                gameState.mapDirty = true;
            } else if (gameState.mapMode === 'dungeon' && typeof chunkManager !== 'undefined') {
                const theme = typeof CAVE_THEMES !== 'undefined' ? CAVE_THEMES[gameState.currentCaveTheme] : null;
                if (theme) chunkManager.caveMaps[gameState.currentCaveId][targetY][targetX] = theme.floor;
            }
        }
    } else if (spellData.element === 'poison') {
        if (tags.includes('bug') || tags.includes('wood') || tags.includes('plant')) {
            finalDamage = Math.floor(finalDamage * 1.5);
            logMessage(`{green:The corrosive acid melts through the organic shell! (Critical Damage)}`);
        }
        if (tags.includes('construct') || tags.includes('stone') || tags.includes('elemental')) {
            finalDamage = Math.max(1, Math.floor(finalDamage * 0.5));
            logMessage(`{gray:The poison splashes harmlessly off the inorganic surface. (Resisted)}`);
        }
    } else if (spellData.element === 'holy') {
        if (tags.includes('undead') || tags.includes('demon') || tags.includes('void')) {
            finalDamage = Math.floor(finalDamage * 2.0);
            logMessage(`{gold:The divine light sears the abomination! (Critical Damage)}`);
        }
    } else if (spellData.element === 'dark' || spellData.element === 'psychic') {
        if (tags.includes('holy') || (enemyData && enemyData.name && enemyData.name.includes('Luminous'))) {
            finalDamage = Math.floor(finalDamage * 1.5);
            logMessage(`{purple:The void devours the light! (Critical Damage)}`);
        }
    }

    if (!enemyData) return emptyReturn;

    let damageDealt = 0;
    let colorClass = '#3b82f6';
    if (spellData.element === 'fire') colorClass = '#f97316';
    else if (spellData.element === 'poison') colorClass = '#4ade80';
    else if (spellData.element === 'frost') colorClass = '#7dd3fc';
    else if (spellData.element === 'holy') colorClass = '#facc15';
    else if (spellData.element === 'lightning') colorClass = '#facc15';
    else if (spellData.element === 'dark' || spellData.element === 'psychic') colorClass = '#c084fc';

    const batchedResultPayload = {};

    if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
        const enemyId = `overworld:${targetX},${-targetY}`;

        if (typeof EnemyNetworkManager === 'undefined' || typeof rtdb === 'undefined') return emptyReturn;
        if (!liveEnemy) return emptyReturn; // Only damage live networked enemies; avoid ghost spawns

        const enemyRef = rtdb.ref(EnemyNetworkManager.getPath(targetX, targetY, enemyId));

        // --- BATCHED AOE LOGIC ---
        if (isBatched) {
            let enemy = typeof window.fastClone === 'function' ? window.fastClone(liveEnemy) : JSON.parse(JSON.stringify(liveEnemy));
            enemy.health = Number(enemy.health);
            if (isNaN(enemy.health)) enemy.health = Number(enemy.maxHealth) || 10;

            damageDealt = Math.max(1, finalDamage);
            enemy.health -= damageDealt;

            if (extraStunFromLightning && !enemy.isBoss) {
                enemy.stunTurns = Math.max(Number(enemy.stunTurns) || 0, 2);
            }

            if (typeof ParticleSystem !== 'undefined') {
                ParticleSystem.createExplosion(targetX, targetY, colorClass);
                ParticleSystem.createFloatingText(targetX, targetY, `-${damageDealt}`, colorClass);
            }

            if (enemy.health <= 0) {
                logMessage(`The ${enemy.name} was vanquished!`);
                if (typeof registerKill === 'function') registerKill(enemy);

                // Clean local shared enemy cache & spatial bucket immediately
                delete gameState.sharedEnemies[enemyId];
                if (typeof updateSpatialMap === 'function') updateSpatialMap(enemyId, targetX, targetY, null, null);

                // Drop loot safely onto overworld/underworld
                const lootData = { ...enemyData, isElite: enemy.isElite, x: targetX, y: targetY, tile: enemy.tile, raidInstanceId: enemy.raidInstanceId };
                const droppedLoot = typeof generateEnemyLoot === 'function' ? generateEnemyLoot(player, lootData) : '$';
                if (droppedLoot && typeof chunkManager !== 'undefined') {
                    const currentTerrain = chunkManager.getTile(targetX, targetY);
                    const isProtectedTile = ['📦', '⚰️', '🏺', '🚪', '✨', '∴', 'c', '⛵'].includes(currentTerrain);
                    const isItemTile = typeof ITEM_DATA !== 'undefined' && ITEM_DATA[currentTerrain];
                    if (!isProtectedTile && !isItemTile) {
                        const ttl = (currentTerrain === '~' || currentTerrain === '🌋') ? 0.25 : 2;
                        chunkManager.setWorldTile(targetX, targetY, droppedLoot, ttl);
                    }
                    gameState.mapDirty = true;
                }

                batchedResultPayload[EnemyNetworkManager.getPath(targetX, targetY, enemyId)] = null;
            } else {
                logMessage(`You hit the ${enemy.name} for ${damageDealt} magic damage!`);
                _applySpellStatusToEnemy(enemy, spellData, spellId, player, targetX, targetY);
                gameState.sharedEnemies[enemyId] = enemy; // Keep local cache consistent across multi-hits
                batchedResultPayload[EnemyNetworkManager.getPath(targetX, targetY, enemyId)] = enemy;
            }
        } else {
            // --- SINGLE-TARGET OVERWORLD TRANSACTION ---
            try {
                const transactionResult = await window.withTimeout(
                    enemyRef.transaction(currentData => {
                        if (currentData === null) return null;

                        const enemy = Object.assign({}, currentData);
                        enemy.health = Number(enemy.health);
                        if (isNaN(enemy.health)) enemy.health = Number(enemy.maxHealth) || 10;

                        damageDealt = Math.max(1, finalDamage);
                        enemy.health -= damageDealt;

                        if (enemy.health > 0) {
                            if (extraStunFromLightning && !enemy.isBoss) {
                                enemy.stunTurns = Math.max(Number(enemy.stunTurns) || 0, 2);
                            }
                            _applySpellStatusToEnemy(enemy, spellData, spellId, player, targetX, targetY);
                        }

                        return enemy;
                    }),
                    3000
                );

                if (transactionResult && transactionResult.committed) {
                    const finalEnemyState = transactionResult.snapshot.val();

                    if (finalEnemyState === null) {
                        if (gameState.sharedEnemies && gameState.sharedEnemies[enemyId]) {
                            delete gameState.sharedEnemies[enemyId];
                            if (typeof updateSpatialMap === 'function') updateSpatialMap(enemyId, targetX, targetY, null, null);
                        }
                        return emptyReturn;
                    }

                    if (typeof ParticleSystem !== 'undefined') {
                        ParticleSystem.createExplosion(targetX, targetY, colorClass);
                        ParticleSystem.createFloatingText(targetX, targetY, `-${damageDealt}`, colorClass);
                    }

                    if (finalEnemyState.health <= 0) {
                        logMessage(`The ${liveEnemy.name} was vanquished!`);
                        if (typeof registerKill === 'function') registerKill(liveEnemy);

                        if (gameState.sharedEnemies && gameState.sharedEnemies[enemyId]) {
                            delete gameState.sharedEnemies[enemyId];
                            if (typeof updateSpatialMap === 'function') updateSpatialMap(enemyId, targetX, targetY, null, null);
                        }

                        const lootData = { ...enemyData, isElite: liveEnemy.isElite, x: targetX, y: targetY, tile: liveEnemy.tile, raidInstanceId: liveEnemy.raidInstanceId };
                        const droppedLoot = typeof generateEnemyLoot === 'function' ? generateEnemyLoot(player, lootData) : '$';
                        if (droppedLoot && typeof chunkManager !== 'undefined') {
                            const currentTerrain = chunkManager.getTile(targetX, targetY);
                            const isProtectedTile = ['📦', '⚰️', '🏺', '🚪', '✨', '∴', 'c', '⛵'].includes(currentTerrain);
                            const isItemTile = typeof ITEM_DATA !== 'undefined' && ITEM_DATA[currentTerrain];
                            if (!isProtectedTile && !isItemTile) {
                                const ttl = (currentTerrain === '~' || currentTerrain === '🌋') ? 0.25 : 2;
                                chunkManager.setWorldTile(targetX, targetY, droppedLoot, ttl);
                            }
                            gameState.mapDirty = true;
                        }

                        enemyRef.remove();
                    } else {
                        logMessage(`You hit the ${liveEnemy.name} for ${damageDealt} magic damage!`);
                        gameState.sharedEnemies[enemyId] = finalEnemyState;
                    }
                } else {
                    if (gameState.sharedEnemies && gameState.sharedEnemies[enemyId]) {
                        delete gameState.sharedEnemies[enemyId];
                        if (typeof updateSpatialMap === 'function') updateSpatialMap(enemyId, targetX, targetY, null, null);
                    }
                }
            } catch (error) {
                console.error("Spell damage transaction failed: ", error);
            }
        }
    } else {
        // --- INSTANCED COMBAT (DUNGEON / CASTLE) ---
        const enemy = enemyInfo;
        if (enemy) {
            damageDealt = Math.max(1, finalDamage);
            enemy.health -= damageDealt;
            logMessage(`You hit the ${enemy.name} for ${damageDealt} magic damage!`);

            if (typeof ParticleSystem !== 'undefined') {
                ParticleSystem.createExplosion(targetX, targetY, colorClass, 4);
                ParticleSystem.createFloatingText(targetX, targetY, `-${damageDealt}`, colorClass);
            }

            if (enemy.health <= 0) {
                logMessage(`You defeated the ${enemy.name}!`);
                if (typeof handleInstancedEnemyDeath === 'function') handleInstancedEnemyDeath(enemy, targetX, targetY);
            } else {
                if (extraStunFromLightning && !enemy.isBoss) {
                    enemy.stunTurns = Math.max(Number(enemy.stunTurns) || 0, 2);
                }
                _applySpellStatusToEnemy(enemy, spellData, spellId, player, targetX, targetY);
            }
        }
    }

    // --- Handle On-Hit Player Effects (Siphon Life) ---
    if (damageDealt > 0 && spellId === 'siphonLife') {
        const healedAmount = Math.floor(damageDealt * (Number(spellData.healPercent) || 0.5));
        if (healedAmount > 0) {
            const actualHeal = typeof window.modifyVital === 'function' ? window.modifyVital('health', healedAmount) : 0;
            if (actualHeal > 0) {
                logMessage(`You drain {green:${actualHeal} health} from the target.`);
                if (typeof ParticleSystem !== 'undefined') {
                    ParticleSystem.createFloatingText(player.x, player.y, `+${actualHeal}`, '#22c55e');
                }
            }
        }
    }

    if (isBatched) {
        return { hit: damageDealt > 0, payload: batchedResultPayload };
    }
    return damageDealt > 0;
}

/**
 * Executes an aimed spell (Magic Bolt, Fireball, Siphon Life, Meteor, etc.)
 * after the player chooses a direction.
 */
async function executeAimedSpell(spellId, dirX, dirY) {
    const player = gameState.player;
    const spellData = _resolveSpellData(spellId);
    if (!spellData) return;
    const spellLevel = Number(player.spellbook[spellId]) || 1;

    if (typeof isProcessingMove !== 'undefined' && isProcessingMove) return;

    try {
        isProcessingMove = true;

        // --- 1. Re-verify Cost ---
        let cost = Number(spellData.cost) || 0;
        if (spellData.costType === 'mana' && player.talents && player.talents.includes('mana_flow')) {
            cost = Math.floor(cost * 0.8);
        }

        if ((Number(player[spellData.costType]) || 0) < cost) {
            logMessage(`{red:You no longer have the ${spellData.costType} required to cast this!}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();

            const displayEl = typeof statDisplays !== 'undefined' ? statDisplays[spellData.costType] : document.getElementById(`${spellData.costType}Display`);
            if (displayEl && typeof triggerStatFlash === 'function') {
                triggerStatFlash(displayEl, false);
            }
            return;
        }

        // Deduct cost immediately
        if (typeof window.modifyVital === 'function') window.modifyVital(spellData.costType, -cost);
        else player[spellData.costType] -= cost;

        if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();

        let hitSomething = false;
        let finalTargetX = player.x;
        let finalTargetY = player.y;

        const effectiveWits = (Number(player.wits) || 1) + (Number(player.witsBonus) || 0);
        const effectiveWill = (Number(player.willpower) || 1) + (Number(player.willpowerBonus) || 0);
        const effectiveInt = (Number(player.intuition) || 1) + (Number(player.intuitionBonus) || 0);

        // --- 2. Execute Spell Logic ---
        switch (spellId) {

            // --- FIREBALL (Raycast + 3x3 Explosive AoE) ---
            case 'fireball': {
                const fireballDmg = (Number(spellData.baseDamage) || 8) + (effectiveWits * spellLevel);
                let fx = player.x;
                let fy = player.y;

                // Raycast up to 5 tiles; detonate on first enemy/barrel/web or tile right before a wall
                for (let i = 1; i <= 5; i++) {
                    const checkX = player.x + (dirX * i);
                    const checkY = player.y + (dirY * i);

                    if (typeof ParticleSystem !== 'undefined') {
                        setTimeout(() => ParticleSystem.spawn(checkX, checkY, '#f97316', 'dust', '', 4), i * 35);
                    }

                    const { tile, isSolid, hasLiveEnemy } = _getSpellTileInfo(checkX, checkY);

                    if (isSolid) {
                        break; // Detonate right in front of the solid wall
                    }

                    fx = checkX;
                    fy = checkY;

                    if (hasLiveEnemy || (typeof ENEMY_DATA !== 'undefined' && ENEMY_DATA[tile]) || tile === '🛢' || tile === '🕸') {
                        break;
                    }
                }

                logMessage("{orange:BOOM! Your Fireball erupts in a blazing inferno!}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(0.4, 0.25, 250);
                gameState.screenShake = Math.max(gameState.screenShake || 0, 12);
                gameState.screenFlash = { color: '#f97316', alpha: 0.35, decay: 0.05 };

                if (typeof ParticleSystem !== 'undefined') {
                    ParticleSystem.createExplosion(fx, fy, '#f97316', 24);
                }

                const batchedPayload = {};
                const radius = Number(spellData.radius) || 1;

                for (let y = fy - radius; y <= fy + radius; y++) {
                    for (let x = fx - radius; x <= fx + radius; x++) {
                        if (x === player.x && y === player.y) {
                            if (!gameState.godMode && (player.fireResistTurns || 0) <= 0) {
                                const selfDmg = Math.max(2, Math.floor(fireballDmg * 0.4));
                                logMessage(`{red:You are scorched by your own Fireball! (-${selfDmg} HP)}`);
                                if (typeof window.modifyVital === 'function') window.modifyVital('health', -selfDmg);
                                else player.health -= selfDmg;
                            }
                            continue;
                        }
                        if (player.health <= 0 || gameState.isDead) break;

                        const res = await applySpellDamage(x, y, fireballDmg, 'fireball', true);
                        if (res && res.hit) {
                            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(x, y, '#f97316', 6);
                            if (res.payload) Object.assign(batchedPayload, res.payload);
                        }
                    }
                    if (player.health <= 0 || gameState.isDead) break;
                }

                if (Object.keys(batchedPayload).length > 0 && typeof rtdb !== 'undefined') {
                    rtdb.ref().update(batchedPayload).catch(e => console.error("Fireball Batch Error:", e));
                }

                hitSomething = true;
                break;
            }

            // --- ENTANGLE ---
            case 'entangle': {
                let currentTile = '.';
                if (typeof chunkManager !== 'undefined' && (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld')) {
                    currentTile = chunkManager.getTile(player.x, player.y);
                }

                let vineMsg = "Vines burst from the ground!";
                let vineColor = '#4ade80';

                if (currentTile === 'D') { vineMsg = "Thorny roots erupt from the sand!"; vineColor = '#ca8a04'; }
                else if (currentTile === '❄️' || currentTile === '🧊') { vineMsg = "Frozen roots shatter the ice!"; vineColor = '#7dd3fc'; }
                else if (currentTile === 'd') { vineMsg = "Ashen, dead vines snare the target!"; vineColor = '#57534e'; }

                logMessage(`{green:${vineMsg}}`);
                const entangleDmg = (Number(spellData.baseDamage) || 2) + (effectiveInt * spellLevel);

                for (let i = 1; i <= 3; i++) {
                    const tx = player.x + (dirX * i);
                    const ty = player.y + (dirY * i);

                    const { isSolid } = _getSpellTileInfo(tx, ty);
                    if (isSolid) {
                        logMessage("{gray:Your vines hit solid stone.}");
                        break;
                    }

                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.spawn(tx, ty, vineColor, 'dust', '', 3);

                    if (await applySpellDamage(tx, ty, entangleDmg, spellId)) {
                        hitSomething = true;
                        break;
                    }
                    finalTargetX = tx;
                    finalTargetY = ty;
                }
                break;
            }

            // --- STANDARD PROJECTILES ---
            case 'magicBolt':
            case 'siphonLife':
            case 'psychicBlast':
            case 'frostBolt':
            case 'poisonBolt': {
                const damageStat = (spellId === 'siphonLife' || spellId === 'psychicBlast' || spellId === 'poisonBolt' || spellId === 'frostBolt')
                    ? effectiveWill
                    : effectiveWits;

                const spellDamage = (Number(spellData.baseDamage) || 5) + (damageStat * spellLevel);

                let logMsg = "You cast your spell!";
                let trailColor = '#d4d4d8';

                if (spellId === 'magicBolt') { logMsg = "You hurl a bolt of energy!"; trailColor = '#60a5fa'; }
                else if (spellId === 'siphonLife') { logMsg = "You cast Siphon Life!"; trailColor = '#c084fc'; }
                else if (spellId === 'psychicBlast') { logMsg = "You unleash a blast of mental energy!"; trailColor = '#c084fc'; }
                else if (spellId === 'frostBolt') { logMsg = "You launch a shard of ice!"; trailColor = '#7dd3fc'; }
                else if (spellId === 'poisonBolt') { logMsg = "You hurl a bolt of acid!"; trailColor = '#4ade80'; }

                logMessage(logMsg);

                for (let i = 1; i <= 5; i++) {
                    const targetX = player.x + (dirX * i);
                    const targetY = player.y + (dirY * i);

                    if (typeof ParticleSystem !== 'undefined') {
                        setTimeout(() => {
                            ParticleSystem.spawn(targetX, targetY, trailColor, 'dust', '', 3);
                        }, i * 40);
                    }

                    const { isSolid } = _getSpellTileInfo(targetX, targetY);
                    if (isSolid) {
                        logMessage("{gray:Your spell strikes a solid object.}");
                        break;
                    }

                    if (await applySpellDamage(targetX, targetY, spellDamage, spellId)) {
                        hitSomething = true;
                        break;
                    }
                    finalTargetX = targetX;
                    finalTargetY = targetY;
                }
                break;
            }

            // --- THUNDERBOLT ---
            case 'thunderbolt': {
                const thunderDmg = (Number(spellData.baseDamage) || 12) + (effectiveWits * spellLevel);
                logMessage("{yellow:CRACK! Lightning strikes!}");
                gameState.screenShake = 15;

                for (let i = 1; i <= 6; i++) {
                    const tx = player.x + (dirX * i);
                    const ty = player.y + (dirY * i);

                    const { isSolid } = _getSpellTileInfo(tx, ty);
                    if (isSolid) {
                        logMessage("{gray:The lightning grounds into a solid barrier.}");
                        break;
                    }

                    if (typeof ParticleSystem !== 'undefined') {
                        setTimeout(() => ParticleSystem.spawn(tx, ty, '#facc15', 'sparkle', '', 3), i * 25);
                    }

                    if (await applySpellDamage(tx, ty, thunderDmg, spellId)) {
                        if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(tx, ty, '#facc15', 12);
                        hitSomething = true;
                        break;
                    }
                    finalTargetX = tx;
                    finalTargetY = ty;
                }
                break;
            }

            // --- METEOR ---
            case 'meteor': {
                const meteorDmg = (Number(spellData.baseDamage) || 10) + (effectiveWits * spellLevel);
                let mx = player.x;
                let my = player.y;

                for (let i = 1; i <= 5; i++) {
                    mx = player.x + (dirX * i);
                    my = player.y + (dirY * i);

                    const { tile: tileAt, isSolid, hasLiveEnemy } = _getSpellTileInfo(mx, my);

                    if (tileAt === '^') {
                        if (Math.random() < 0.05) {
                            logMessage("{gold:The meteor shatters the mountain, revealing a glowing core!}");
                            if (gameState.mapMode === 'overworld' && typeof chunkManager !== 'undefined') chunkManager.setWorldTile(mx, my, '☄️');
                        }
                        break;
                    }
                    if (tileAt === '🌳') {
                        logMessage("{orange:The thicket goes up in flames!}");
                        if (gameState.mapMode === 'overworld' && typeof chunkManager !== 'undefined') chunkManager.setWorldTile(mx, my, '🔥', 0.5);
                        break;
                    }

                    if (hasLiveEnemy || (typeof ENEMY_DATA !== 'undefined' && ENEMY_DATA[tileAt]) || isSolid) {
                        break;
                    }
                }

                logMessage("{orange:A meteor crashes down from the heavens!}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(0.8, 0.5, 100);
                gameState.screenShake = 25;
                gameState.screenFlash = { color: '#f97316', alpha: 0.6, decay: 0.05 };

                if (typeof ParticleSystem !== 'undefined') {
                    for (let i = 0; i < 30; i++) {
                        ParticleSystem.spawn(mx, my, '#f97316', 'dust', '', Math.random() * 6 + 4);
                    }
                }

                const batchedPayload = {};
                const radius = Number(spellData.radius) || 2;

                for (let y = my - radius; y <= my + radius; y++) {
                    for (let x = mx - radius; x <= mx + radius; x++) {
                        if (x === player.x && y === player.y) {
                            if (!gameState.godMode && (player.fireResistTurns || 0) <= 0) {
                                logMessage("{red:You were caught in your own meteor strike! (-15 HP)}");
                                if (typeof window.modifyVital === 'function') window.modifyVital('health', -15);
                                else player.health -= 15;
                            }
                            continue;
                        }

                        if (player.health <= 0 || gameState.isDead) break;

                        const res = await applySpellDamage(x, y, meteorDmg, spellId, true);
                        if (res && res.hit) {
                            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(x, y, '#f97316');
                            if (res.payload) Object.assign(batchedPayload, res.payload);
                        }
                    }
                    if (player.health <= 0 || gameState.isDead) break;
                }

                if (Object.keys(batchedPayload).length > 0 && typeof rtdb !== 'undefined') {
                    rtdb.ref().update(batchedPayload).catch(e => console.error("Meteor Batch Error:", e));
                }

                hitSomething = true;
                break;
            }

            // --- RAISE DEAD ---
            case 'raiseDead': {
                const targetX = player.x + dirX;
                const targetY = player.y + dirY;

                const { tile: tileType } = _getSpellTileInfo(targetX, targetY);

                if (tileType === '(' || tileType === '⚰️') {
                    if (gameState.player.companion) {
                        logMessage("{gray:You already have a companion! Dismiss them first.}");
                        if (typeof window.modifyVital === 'function') window.modifyVital(spellData.costType, cost);
                        else player[spellData.costType] += cost;
                        return;
                    } else {
                        logMessage("{purple:You chant the words of unlife... The bones assemble and rise to serve you!}");

                        if (typeof chunkManager !== 'undefined') {
                            if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') chunkManager.setWorldTile(targetX, targetY, null);
                            else if (gameState.mapMode === 'dungeon') {
                                const theme = typeof CAVE_THEMES !== 'undefined' ? CAVE_THEMES[gameState.currentCaveTheme] : null;
                                chunkManager.caveMaps[gameState.currentCaveId][targetY][targetX] = theme ? theme.floor : '.';
                            } else {
                                chunkManager.castleMaps[gameState.currentCastleId][targetY][targetX] = '.';
                            }
                        }

                        let minionName = "Risen Skeleton";
                        if (tileType === '⚰️') minionName = "Awakened Warrior";
                        else if (gameState.mapMode === 'underworld') minionName = "Abyssal Thrall";
                        else if (gameState.currentRealm !== 0) minionName = "Void-Tethered Husk";
                        else if (typeof chunkManager !== 'undefined' && chunkManager.getTile(targetX, targetY) === 'D') minionName = "Desiccated Mummy";

                        const minionHp = Math.floor(15 + (effectiveWill * 5));
                        gameState.player.companion = {
                            name: minionName,
                            tile: "s",
                            type: "undead",
                            hp: minionHp,
                            maxHp: minionHp,
                            attack: 3 + Math.floor(effectiveWits / 2),
                            defense: 1,
                            level: 1,
                            xp: 0,
                            xpToNext: 50,
                            x: targetX,
                            y: targetY
                        };

                        hitSomething = true;
                        gameState.mapDirty = true;
                        if (typeof window.renderPetUI === 'function') window.renderPetUI();
                    }
                } else {
                    logMessage("{gray:You need a pile of bones '(' or a grave '⚰️' to raise the dead.}");
                    if (typeof window.modifyVital === 'function') window.modifyVital(spellData.costType, cost);
                    else player[spellData.costType] += cost;
                    return;
                }
                break;
            }

            // --- CHAIN LIGHTNING (Raycast 1-5 + Arc Jumps) ---
            case 'chainLightning': {
                const lightningDmg = (Number(spellData.baseDamage) || 6) + (effectiveWits * spellLevel);
                logMessage("{yellow:A bolt of lightning arcs from your hands!}");

                let primaryX = null;
                let primaryY = null;

                for (let i = 1; i <= 5; i++) {
                    const tx = player.x + (dirX * i);
                    const ty = player.y + (dirY * i);

                    const { isSolid } = _getSpellTileInfo(tx, ty);
                    if (isSolid) {
                        logMessage("{gray:The lightning grounds into a solid barrier.}");
                        break;
                    }

                    if (typeof ParticleSystem !== 'undefined') {
                        setTimeout(() => ParticleSystem.spawn(tx, ty, '#facc15', 'sparkle', '', 3), i * 30);
                    }

                    if (await applySpellDamage(tx, ty, lightningDmg, spellId)) {
                        hitSomething = true;
                        primaryX = tx;
                        primaryY = ty;
                        if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(tx, ty, '#facc15', 10);
                        break;
                    }
                    finalTargetX = tx;
                    finalTargetY = ty;
                }

                if (hitSomething && primaryX !== null) {
                    const jumpRadius = 3;
                    const potentialJumpTargets = [];

                    for (let y = primaryY - jumpRadius; y <= primaryY + jumpRadius; y++) {
                        for (let x = primaryX - jumpRadius; x <= primaryX + jumpRadius; x++) {
                            if (x === primaryX && y === primaryY) continue;
                            const { hasLiveEnemy } = _getSpellTileInfo(x, y);
                            if (hasLiveEnemy) potentialJumpTargets.push({ x, y });
                        }
                    }

                    const maxJumps = 2 + Math.floor(spellLevel / 2);
                    if (typeof window.MathUtils !== 'undefined' && typeof window.MathUtils.shuffle === 'function') {
                        window.MathUtils.shuffle(potentialJumpTargets);
                    } else {
                        potentialJumpTargets.sort(() => Math.random() - 0.5);
                    }

                    const jumpsToMake = Math.min(potentialJumpTargets.length, maxJumps);
                    if (jumpsToMake > 0) {
                        setTimeout(() => logMessage(`{cyan:The lightning arcs to ${jumpsToMake} nearby enemies!}`), 200);

                        const batchedLightningPayload = {};
                        const lightningPromises = [];

                        for (let i = 0; i < jumpsToMake; i++) {
                            const jumpTgt = potentialJumpTargets[i];
                            const jumpDmg = Math.max(1, Math.floor(lightningDmg * 0.75));

                            lightningPromises.push(
                                new Promise(resolve => {
                                    setTimeout(async () => {
                                        try {
                                            const res = await applySpellDamage(jumpTgt.x, jumpTgt.y, jumpDmg, spellId, true);
                                            if (res && res.hit) {
                                                if (res.payload) Object.assign(batchedLightningPayload, res.payload);
                                                if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(jumpTgt.x, jumpTgt.y, '#93c5fd');
                                            }
                                        } catch (e) {
                                            console.error("Chain jump failed:", e);
                                        }
                                        resolve();
                                    }, i * 150);
                                })
                            );
                        }

                        await Promise.all(lightningPromises);

                        if (Object.keys(batchedLightningPayload).length > 0 && typeof rtdb !== 'undefined') {
                            rtdb.ref().update(batchedLightningPayload).catch(e => console.error("Chain Lightning Batch Error:", e));
                        }
                    }
                }
                break;
            }

            // --- VOID STEP ---
            case 'voidStep': {
                let targetX = player.x;
                let targetY = player.y;

                for (let i = 1; i <= 3; i++) {
                    const checkX = player.x + (dirX * i);
                    const checkY = player.y + (dirY * i);
                    const { isSolid, hasLiveEnemy } = _getSpellTileInfo(checkX, checkY);

                    if (isSolid || hasLiveEnemy) break;
                    targetX = checkX;
                    targetY = checkY;
                }

                if (targetX === player.x && targetY === player.y) {
                    logMessage("{gray:Your path through the Void is blocked.}");
                    break;
                }

                if (typeof ParticleSystem !== 'undefined') {
                    ParticleSystem.createExplosion(player.x, player.y, '#a855f7', 15);
                    ParticleSystem.createExplosion(targetX, targetY, '#c084fc', 15);
                }

                player.x = targetX;
                player.y = targetY;
                player.stealthTurns = Math.max(player.stealthTurns || 0, 1);
                logMessage("{purple:You fold space and vanish into the shadows!}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();
                gameState.mapDirty = true;
                hitSomething = true;
                break;
            }

            // --- EARTH SPIKE ---
            case 'earthSpike': {
                const spikeDmg = (Number(spellData.baseDamage) || 6) + (effectiveInt * spellLevel);
                logMessage("{yellow:A massive stone stalagmite erupts from the earth!}");
                gameState.screenShake = 10;

                for (let i = 1; i <= 3; i++) {
                    const tx = player.x + (dirX * i);
                    const ty = player.y + (dirY * i);

                    const { isSolid } = _getSpellTileInfo(tx, ty);
                    if (isSolid) break;

                    if (await applySpellDamage(tx, ty, spikeDmg, spellId)) {
                        if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(tx, ty, '#78350f', 15);
                        hitSomething = true;
                        break;
                    }
                    finalTargetX = tx;
                    finalTargetY = ty;
                }
                break;
            }

            // --- BLIZZARD ---
            case 'blizzard': {
                const blizzDmg = (Number(spellData.baseDamage) || 6) + (effectiveWits * spellLevel);
                let mx = player.x;
                let my = player.y;

                // Raycast 1..3 tiles stopping before walls or on enemies
                for (let i = 1; i <= 3; i++) {
                    const checkX = player.x + (dirX * i);
                    const checkY = player.y + (dirY * i);
                    const { isSolid, hasLiveEnemy } = _getSpellTileInfo(checkX, checkY);
                    if (isSolid) break;
                    mx = checkX;
                    my = checkY;
                    if (hasLiveEnemy) break;
                }

                logMessage("{cyan:A raging blizzard engulfs the area!}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(0.5, 0.3, 1000);
                gameState.screenShake = 15;
                if (typeof ParticleSystem !== 'undefined') {
                    for (let i = 0; i < 20; i++) ParticleSystem.spawn(mx, my, '#e0f2fe', 'smoke', '', Math.random() * 5 + 2);
                }

                const batchedPayload = {};
                const radius = Number(spellData.radius) || 1;

                for (let y = my - radius; y <= my + radius; y++) {
                    for (let x = mx - radius; x <= mx + radius; x++) {
                        if (x === player.x && y === player.y && !gameState.godMode) {
                            if (typeof window.modifyVital === 'function') window.modifyVital('health', -5);
                            player.frostbiteTurns = Math.max(player.frostbiteTurns || 0, 2);
                            logMessage("{cyan:You are caught in the freezing wind! (-5 HP)}");
                            continue;
                        }
                        if (player.health <= 0 || gameState.isDead) break;
                        const res = await applySpellDamage(x, y, blizzDmg, spellId, true);
                        if (res && res.hit) {
                            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(x, y, '#7dd3fc');
                            if (res.payload) Object.assign(batchedPayload, res.payload);
                        }
                    }
                    if (player.health <= 0 || gameState.isDead) break;
                }

                if (Object.keys(batchedPayload).length > 0 && typeof rtdb !== 'undefined') {
                    rtdb.ref().update(batchedPayload).catch(e => console.error("Blizzard Batch Error:", e));
                }
                hitSomething = true;
                break;
            }
        }

        // Refund if aimed projectile hit nothing
        if (!hitSomething && spellData.target === 'aimed') {
            logMessage("{gray:Your spell fizzles without hitting a target.}");
            if (typeof ParticleSystem !== 'undefined') {
                ParticleSystem.createFloatingText(finalTargetX, finalTargetY, "Fizzle...", "#9ca3af");
            }
            if (typeof window.modifyVital === 'function') window.modifyVital(spellData.costType, cost);
            else player[spellData.costType] += cost;

            if (typeof renderStats === 'function') renderStats();
            if (typeof renderHotbar === 'function') renderHotbar();
            return;
        }

        // Prevent rendering alive UI if self-damage killed you
        if (player.health <= 0 || gameState.isDead) return;

        if (!player.metrics) player.metrics = {};
        player.metrics.spellsCast = (player.metrics.spellsCast || 0) + 1;

        if (spellData.costType === 'mana' && typeof statDisplays !== 'undefined') {
            if (typeof triggerStatAnimation === 'function') triggerStatAnimation(statDisplays.mana, 'stat-pulse-blue');
        } else if (spellData.costType === 'psyche' && typeof statDisplays !== 'undefined') {
            if (typeof triggerStatAnimation === 'function') triggerStatAnimation(statDisplays.psyche, 'stat-pulse-purple');
        }

        if (typeof triggerAbilityCooldown === 'function') triggerAbilityCooldown(spellId);
        if (typeof endPlayerTurn === 'function') await endPlayerTurn();
        if (typeof renderHotbar === 'function') renderHotbar();
        if (typeof render === 'function') render();

    } finally {
        isProcessingMove = false;
    }
}

// --- Event Delegation ---
function initSpellbookListeners() {
    const spellListEl = document.getElementById('spellList');
    if (spellListEl && !spellListEl.dataset.listenersBound) {
        spellListEl.addEventListener('click', (e) => {
            const spellItem = e.target.closest('.spell-item');
            if (spellItem && spellItem.dataset.spell) {
                e.stopPropagation();
                castSpell(spellItem.dataset.spell);
            }
        });
        spellListEl.dataset.listenersBound = 'true';
    }

    const closeSpellBtn = document.getElementById('closeSpellButton');
    if (closeSpellBtn && !closeSpellBtn.dataset.listenerBound) {
        closeSpellBtn.addEventListener('click', () => {
            if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
            const spellModal = document.getElementById('spellModal');
            if (spellModal) spellModal.classList.add('hidden');
            if (document.activeElement) document.activeElement.blur();
        });
        closeSpellBtn.dataset.listenerBound = 'true';
    }
}

// --- END OF FILE magic.js ---
