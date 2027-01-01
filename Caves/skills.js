// --- START OF FILE skills.js ---

/**
 * Shared tile collision helper for ranged & lunge skills.
 * Walkable forest tiles ('F') do not block projectiles or lunges.
 */
function _getSkillTileInfo(x, y) {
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
 * Handles all skill logic based on SKILL_DATA and the player's skillbook.
 * @param {string} skillId - The ID of the skill to use (e.g., "brace").
 */
async function useSkill(skillId) {
    if (typeof isProcessingMove !== 'undefined' && isProcessingMove) return;

    try {
        isProcessingMove = true;
        const player = gameState.player;
        const skillData = typeof SKILL_DATA !== 'undefined' ? SKILL_DATA[skillId] : null;

        if (!skillData) {
            logMessage("{red:Unknown skill. (No skill data found)}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        if (player.cooldowns && player.cooldowns[skillId] > 0) {
            logMessage(`{gray:That skill is not ready yet (${player.cooldowns[skillId]} turns).}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        const skillLevel = Number(player.skillbook[skillId]) || 0;

        if (skillLevel === 0 && skillId !== 'ranged_attack') {
            logMessage("{gray:You don't know that skill.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        if (player.level < skillData.requiredLevel) {
            logMessage(`{red:You must be Level ${skillData.requiredLevel} to use this skill.}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        // --- Resource Cost Check ---
        const cost = Number(skillData.cost) || 0;
        const costType = skillData.costType;

        if (costType === 'health') {
            if ((Number(player.health) || 0) <= cost) {
                logMessage("{red:You are too weak to push your body further.}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                return;
            }
        } else if ((Number(player[costType]) || 0) < cost) {
            logMessage(`{red:You don't have enough ${costType} to use that.}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();

            const displayEl = typeof statDisplays !== 'undefined' ? statDisplays[costType] : document.getElementById(`${costType}Display`);
            if (displayEl && typeof triggerStatFlash === 'function') triggerStatFlash(displayEl, false);
            return;
        }

        // --- Weapon / Offhand Requirement Verification via Tags ---
        const wpn = player.equipment.weapon || {};
        const wpnTags = Array.isArray(wpn.tags) ? wpn.tags : [];
        const offhand = player.equipment.offhand || {};
        const offhandTags = Array.isArray(offhand.tags) ? offhand.tags : [];

        if (skillId === 'deflect' && !wpnTags.includes('blade')) {
            logMessage("{red:You must equip a bladed weapon to use Deflect.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }
        if (skillId === 'channel' && !wpnTags.includes('staff')) {
            logMessage("{red:You must equip a Staff to use Channel.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }
        if (skillId === 'shieldWall' && !offhandTags.includes('shield')) {
            logMessage("{red:You must equip a Shield in your off-hand to use Shield Wall.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }
        if (skillId === 'earthquake' && !wpnTags.includes('blunt')) {
            logMessage("{red:You must equip a Hammer or blunt weapon to use Earthquake.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }
        if (skillId === 'volley') {
            if (!wpnTags.includes('bow')) {
                logMessage("{red:You must equip a Bow to use Volley.}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                return;
            }
            if (!player.equipment.ammo || player.equipment.ammo.quantity <= 0) {
                logMessage("{red:You need equipped arrows to fire a Volley!}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                return;
            }
        }

        // Auto-dismount for combat actions
        if (player.isMounted) {
            player.isMounted = false;
            logMessage(`{orange:You leap from your mount into combat!}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();
            gameState.mapDirty = true;
            if (typeof render === 'function') render();
        }

        // --- Targeting ---
        if (skillData.target === 'aimed') {
            gameState.isAiming = true;
            gameState.abilityToAim = skillId;

            const skillModal = document.getElementById('skillModal');
            if (skillModal) skillModal.classList.add('hidden');

            logMessage(`{yellow:${skillData.name}: Press an arrow key or WASD to use. (Esc) to cancel.}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playHover();
            if (typeof renderHotbar === 'function') renderHotbar();
            if (typeof render === 'function') render();
            return;

        } else if (skillData.target === 'self') {
            // Deduct cost (Health costs like Adrenaline bypass Arcane Shield)
            if (costType === 'health') {
                player.health = Math.max(1, player.health - cost);
                const hpDisp = typeof statDisplays !== 'undefined' ? statDisplays.health : document.getElementById('healthDisplay');
                if (hpDisp && typeof triggerStatFlash === 'function') triggerStatFlash(hpDisp, false);
            } else if (typeof window.modifyVital === 'function') {
                window.modifyVital(costType, -cost);
            } else {
                player[costType] -= cost;
            }

            let skillUsedSuccessfully = false;

            switch (skillId) {
                case 'brace': {
                    if (player.defenseBonusTurns > 0) {
                        logMessage("{gray:You are already bracing!}");
                        break;
                    }
                    const effCon = (Number(player.constitution) || 1) + (Number(player.constitutionBonus) || 0);
                    const defenseBonus = Math.floor((Number(skillData.baseDefense) || 1) + (effCon * 0.5 * skillLevel));

                    player.defenseBonus = defenseBonus;
                    player.defenseBonusTurns = (Number(skillData.duration) || 3) + 1; // +1 so endPlayerTurn leaves full turns

                    logMessage(`{gray:You brace for impact, gaining +${defenseBonus} Defense!}`);

                    if (typeof ParticleSystem !== 'undefined') {
                        ParticleSystem.createFloatingText(player.x, player.y, "🛡️", "#9ca3af");
                    }

                    skillUsedSuccessfully = true;
                    break;
                }

                case 'channel': {
                    const effWits = (Number(player.wits) || 1) + (Number(player.witsBonus) || 0);
                    let manaGain = 5 + (effWits * 2);

                    if (player.talents && player.talents.includes('mana_flow')) {
                        manaGain += 5;
                        logMessage("{purple:Your Mana Flow talent deepens the channel!}");
                    }

                    const actualGain = typeof window.modifyVital === 'function' ? window.modifyVital('mana', manaGain) : 0;

                    if (actualGain > 0) {
                        logMessage(`{blue:You channel energy... +${actualGain} Mana.}`);
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();
                        if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(player.x, player.y, `+${actualGain}`, '#3b82f6');
                        skillUsedSuccessfully = true;
                    } else {
                        logMessage("{gray:Your mana is already full.}");
                        skillUsedSuccessfully = false;
                    }
                    break;
                }

                case 'deflect': {
                    player.thornsValue = Math.max(Number(player.thornsValue) || 0, 100);
                    // Minimum 2 so endPlayerTurn() ticks it to 1 and it remains active for incoming enemy attacks!
                    player.thornsTurns = Math.max(Number(player.thornsTurns) || 0, Number(skillData.duration) || 2, 2);
                    logMessage("{gray:You raise your blade, ready to deflect the next blow.}");

                    if (typeof AudioSystem !== 'undefined') AudioSystem.playAttack('light');
                    if (typeof ParticleSystem !== 'undefined') {
                        ParticleSystem.createFloatingText(player.x, player.y, "STANCE", "#9ca3af");
                        for (let i = 0; i < 8; i++) {
                            const angle = (Math.PI / 4) * i;
                            ParticleSystem.spawn(player.x + Math.cos(angle) * 1.2, player.y + Math.sin(angle) * 1.2, '#93c5fd', 'dust', '', 4);
                        }
                    }

                    skillUsedSuccessfully = true;
                    break;
                }

                case 'vanish': {
                    // SKILL_DATA.vanish had duration: 0; default cleanly to 5 turns of stealth!
                    player.stealthTurns = Math.max(Number(player.stealthTurns) || 0, Number(skillData.duration) || 5);
                    logMessage("{gray:You throw a smoke bomb and vanish from sight!}");
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(player.x, player.y, '#9ca3af', 20);
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(0.3, 0.1, 800);
                    skillUsedSuccessfully = true;
                    break;
                }

                case 'stealth': {
                    player.stealthTurns = Math.max(Number(player.stealthTurns) || 0, Number(skillData.duration) || 5);
                    logMessage("{gray:You fade into the shadows... (Invisible)}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(0.2, 0.05, 400);
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(player.x, player.y, '#374151', 10);
                    skillUsedSuccessfully = true;
                    break;
                }

                case 'adrenaline': {
                    const actualGain = typeof window.modifyVital === 'function' ? window.modifyVital('stamina', 10) : 0;

                    if (actualGain > 0) {
                        logMessage(`{green:You push past the pain! (+${actualGain} Stamina)}`);
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playHeal();
                        if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(player.x, player.y, `+${actualGain}`, '#facc15');
                        skillUsedSuccessfully = true;
                    } else {
                        logMessage("{gray:You are already fully energized.}");
                        player.health = Math.min(player.maxHealth, player.health + cost);
                        skillUsedSuccessfully = false;
                    }
                    break;
                }

                case 'whirlwind': {
                    const effStr = (Number(player.strength) || 1) + (Number(player.strengthBonus) || 0);
                    const effDex = (Number(player.dexterity) || 1) + (Number(player.dexterityBonus) || 0);
                    let baseDmg = (effStr + effDex) * skillLevel;

                    if (player.equipment.weapon && player.equipment.weapon.isTwoHanded) {
                        baseDmg = Math.floor(baseDmg * 1.5);
                        logMessage("{orange:Your massive two-handed weapon creates a devastating sweep!}");
                    } else {
                        logMessage("{red:You spin in a deadly vortex!}");
                    }

                    if (typeof AudioSystem !== 'undefined') AudioSystem.playAttack('heavy');
                    gameState.screenShake = 15;

                    let currentTile = '.';
                    if (typeof chunkManager !== 'undefined') {
                        if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') currentTile = chunkManager.getTile(player.x, player.y);
                        else if (gameState.mapMode === 'dungeon') currentTile = chunkManager.caveMaps[gameState.currentCaveId]?.[player.y]?.[player.x] || '.';
                        else currentTile = chunkManager.castleMaps[gameState.currentCastleId]?.[player.y]?.[player.x] || '.';
                    }

                    let pColor = (player.equipment.weapon && player.equipment.weapon.isTwoHanded) ? '#f97316' : '#d4d4d8';
                    if (currentTile === '~' || currentTile === '≈') pColor = '#3b82f6';
                    else if (currentTile === '🔥' || currentTile === '🌋') pColor = '#ef4444';

                    if (typeof ParticleSystem !== 'undefined') {
                        for (let i = 0; i < 8; i++) {
                            const angle = (Math.PI / 4) * i;
                            ParticleSystem.spawn(player.x + Math.cos(angle) * 1.5, player.y + Math.sin(angle) * 1.5, pColor, 'dust', '', 5);
                        }
                    }

                    const whirlwindBatchedPayload = {};
                    let hitSomething = false;

                    for (let y = -1; y <= 1; y++) {
                        for (let x = -1; x <= 1; x++) {
                            if (x === 0 && y === 0) continue;
                            const tx = player.x + x;
                            const ty = player.y + y;

                            if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                                const enemyId = `overworld:${tx},${-ty}`;
                                const liveEnemy = gameState.sharedEnemies[enemyId];
                                if (liveEnemy && liveEnemy.health > 0) {
                                    const enemyData = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[liveEnemy.tile] : liveEnemy;
                                    const finalDmg = Math.max(1, baseDmg - (liveEnemy.defense || 0));
                                    if (typeof handleOverworldCombat === 'function') {
                                        const res = await handleOverworldCombat(tx, ty, enemyData, liveEnemy.tile, finalDmg, true);
                                        if (res && res.hit) {
                                            if (res.payload) Object.assign(whirlwindBatchedPayload, res.payload);
                                            hitSomething = true;
                                        }
                                    }
                                }
                            } else {
                                const enemy = gameState.instancedEnemies.find(e => e && e.x === tx && e.y === ty && e.health > 0);
                                if (enemy) {
                                    enemy.health = Number(enemy.health);
                                    if (isNaN(enemy.health)) enemy.health = Number(enemy.maxHealth) || 10;

                                    const finalDmg = Math.max(1, baseDmg - (enemy.defense || 0));
                                    enemy.health -= finalDmg;
                                    logMessage(`Whirlwind hits ${enemy.name} for {red:${finalDmg}}!`);

                                    if (typeof ParticleSystem !== 'undefined') {
                                        ParticleSystem.createExplosion(tx, ty, '#ef4444', 3);
                                        ParticleSystem.createFloatingText(tx, ty, `-${finalDmg}`, '#ef4444');
                                    }

                                    if (enemy.health <= 0) {
                                        logMessage(`You defeated ${enemy.name}!`);
                                        if (typeof handleInstancedEnemyDeath === 'function') handleInstancedEnemyDeath(enemy, tx, ty);
                                    }
                                    hitSomething = true;
                                }
                            }
                        }
                    }

                    if (Object.keys(whirlwindBatchedPayload).length > 0 && typeof rtdb !== 'undefined') {
                        rtdb.ref().update(whirlwindBatchedPayload).catch(e => console.error("Whirlwind Sync Error:", e));
                    } else if (!hitSomething) {
                        logMessage("{gray:You whirl through empty air.}");
                    }

                    skillUsedSuccessfully = true;
                    break;
                }

                case 'volley': {
                    const ammo = player.equipment.ammo;
                    const effDex = (Number(player.dexterity) || 1) + (Number(player.dexterityBonus) || 0);
                    const weaponDamage = Number(wpn.damage) || 0;
                    const ammoDamage = Number(ammo.damage) || 0;
                    const isFire = ammo.name.includes('Fire');
                    const isPoison = ammo.name.includes('Poison');
                    const arrowColor = isFire ? '#f97316' : (isPoison ? '#22c55e' : '#d4d4d8');

                    let rawPower = Math.floor((effDex + weaponDamage + ammoDamage) * (Number(skillData.baseDamageMultiplier) || 0.8)) + Math.floor(skillLevel * 1.5);
                    if (player.talents && player.talents.includes('eagle_eye')) rawPower = Math.floor(rawPower * 1.5);
                    if (player.stealthTurns > 0) {
                        player.stealthTurns = 0;
                        if (player.talents && player.talents.includes('shadow_strike')) rawPower = Math.floor(rawPower * 4);
                    }
                    const volleyDmg = Math.max(1, rawPower);

                    // Consume 1 arrow per volley
                    ammo.quantity--;
                    if (ammo.quantity <= 0) {
                        logMessage("{red:You loosed your last arrow in the volley!}");
                        const invIdx = player.inventory.findIndex(i => i && i.isEquipped && i.slot === 'ammo' && i.name === ammo.name);
                        if (invIdx > -1) player.inventory.splice(invIdx, 1);
                        player.equipment.ammo = null;
                    }

                    logMessage("{yellow:You loose a rapid Volley of arrows in every direction!}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playBow();

                    const volleyBatchedPayload = {};
                    let hitAny = false;

                    for (let y = -1; y <= 1; y++) {
                        for (let x = -1; x <= 1; x++) {
                            if (x === 0 && y === 0) continue;
                            const tx = player.x + x;
                            const ty = player.y + y;

                            if (typeof ParticleSystem !== 'undefined') {
                                ParticleSystem.spawn(tx, ty, arrowColor, 'dust', '', 3);
                            }

                            if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                                const enemyId = `overworld:${tx},${-ty}`;
                                const liveEnemy = gameState.sharedEnemies[enemyId];
                                if (liveEnemy && liveEnemy.health > 0) {
                                    const enemyData = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[liveEnemy.tile] : liveEnemy;
                                    const finalDmg = Math.max(1, volleyDmg - (liveEnemy.defense || 0));
                                    const res = await handleOverworldCombat(tx, ty, enemyData, liveEnemy.tile, finalDmg, true);
                                    if (res && res.hit) {
                                        const path = EnemyNetworkManager.getPath(tx, ty, enemyId);
                                        if (res.payload && res.payload[path]) {
                                            if (isFire) res.payload[path].burnTurns = Math.max(Number(res.payload[path].burnTurns) || 0, 3);
                                            if (isPoison) res.payload[path].poisonTurns = Math.max(Number(res.payload[path].poisonTurns) || 0, 3);
                                            if (gameState.sharedEnemies[enemyId]) gameState.sharedEnemies[enemyId] = res.payload[path];
                                        }
                                        Object.assign(volleyBatchedPayload, res.payload);
                                        hitAny = true;
                                    }
                                }
                            } else {
                                const enemy = gameState.instancedEnemies.find(e => e && e.x === tx && e.y === ty && e.health > 0);
                                if (enemy) {
                                    const finalDmg = Math.max(1, volleyDmg - (enemy.defense || 0));
                                    enemy.health -= finalDmg;
                                    logMessage(`Volley hits ${enemy.name} for {red:${finalDmg}}!`);
                                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(tx, ty, `-${finalDmg}`, '#ef4444');
                                    if (enemy.health <= 0) {
                                        logMessage(`You defeated ${enemy.name}!`);
                                        if (typeof handleInstancedEnemyDeath === 'function') handleInstancedEnemyDeath(enemy, tx, ty);
                                    } else {
                                        if (isFire) enemy.burnTurns = Math.max(enemy.burnTurns || 0, 3);
                                        if (isPoison) enemy.poisonTurns = Math.max(enemy.poisonTurns || 0, 3);
                                    }
                                    hitAny = true;
                                }
                            }
                        }
                    }

                    if (Object.keys(volleyBatchedPayload).length > 0 && typeof rtdb !== 'undefined') {
                        rtdb.ref().update(volleyBatchedPayload).catch(e => console.error("Volley Batch Error:", e));
                    } else if (!hitAny) {
                        logMessage("{gray:Your arrows whistle past empty air.}");
                    }

                    skillUsedSuccessfully = true;
                    break;
                }

                case 'shieldWall': {
                    const defBoost = 10 + Math.floor(skillLevel * 0.5);
                    player.defenseBonus = Math.max(Number(player.defenseBonus) || 0, defBoost);
                    player.defenseBonusTurns = (Number(skillData.duration) || 3) + 1;
                    logMessage(`{blue:You plant your feet and become a fortress! (+${player.defenseBonus} Def)}`);
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(player.x, player.y, "🛡️", "#3b82f6");
                    skillUsedSuccessfully = true;
                    break;
                }

                case 'earthquake': {
                    const effStr = (Number(player.strength) || 1) + (Number(player.strengthBonus) || 0);
                    const eqDmg = Math.max(1, Math.floor((effStr + (wpn.damage || 0)) * 0.5));
                    logMessage("{yellow:You slam your weapon into the ground, shattering the earth!}");
                    gameState.screenShake = 20;
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playHit();

                    const batchedPayload = {};
                    for (let y = -1; y <= 1; y++) {
                        for (let x = -1; x <= 1; x++) {
                            if (x === 0 && y === 0) continue;
                            const tx = player.x + x;
                            const ty = player.y + y;
                            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(tx, ty, '#78350f', 5);

                            if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                                const enemyId = `overworld:${tx},${-ty}`;
                                const enemyInfo = gameState.sharedEnemies[enemyId];
                                if (enemyInfo && enemyInfo.health > 0) {
                                    const enemyData = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[enemyInfo.tile] : enemyInfo;
                                    const finalDmg = Math.max(1, eqDmg - (enemyInfo.defense || 0));
                                    const res = await handleOverworldCombat(tx, ty, enemyData, enemyInfo.tile, finalDmg, true);
                                    if (res && res.hit && res.payload) {
                                        const path = EnemyNetworkManager.getPath(tx, ty, enemyId);
                                        // Guard against null payload when the enemy died from the hit!
                                        if (res.payload[path] && !enemyInfo.isBoss) {
                                            res.payload[path].stunTurns = Math.max(Number(res.payload[path].stunTurns) || 0, 2);
                                            if (gameState.sharedEnemies[enemyId]) {
                                                gameState.sharedEnemies[enemyId].stunTurns = res.payload[path].stunTurns;
                                            }
                                            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(tx, ty, "STUNNED", "#facc15");
                                        }
                                        Object.assign(batchedPayload, res.payload);
                                    }
                                }
                            } else {
                                const enemyInfo = gameState.instancedEnemies.find(e => e && e.x === tx && e.y === ty && e.health > 0);
                                if (enemyInfo) {
                                    const finalDmg = Math.max(1, eqDmg - (enemyInfo.defense || 0));
                                    enemyInfo.health -= finalDmg;
                                    if (!enemyInfo.isBoss) {
                                        enemyInfo.stunTurns = Math.max(Number(enemyInfo.stunTurns) || 0, 2);
                                        logMessage(`Earthquake hits ${enemyInfo.name} for {red:${finalDmg}} and stuns them!`);
                                        if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(tx, ty, "STUNNED", "#facc15");
                                    } else {
                                        logMessage(`Earthquake hits ${enemyInfo.name} for {red:${finalDmg}}!`);
                                    }
                                    if (enemyInfo.health <= 0 && typeof handleInstancedEnemyDeath === 'function') {
                                        handleInstancedEnemyDeath(enemyInfo, tx, ty);
                                    }
                                }
                            }
                        }
                    }

                    if (Object.keys(batchedPayload).length > 0 && typeof rtdb !== 'undefined') {
                        rtdb.ref().update(batchedPayload).catch(e => console.error("Earthquake Batch Error:", e));
                    }
                    skillUsedSuccessfully = true;
                    break;
                }
            }

            if (skillUsedSuccessfully) {
                const skillModal = document.getElementById('skillModal');
                if (skillModal) skillModal.classList.add('hidden');

                triggerAbilityCooldown(skillId);
                if (typeof endPlayerTurn === 'function') await endPlayerTurn();
                if (typeof renderEquipment === 'function') renderEquipment();
                if (typeof renderInventory === 'function') renderInventory();
            } else {
                if (costType !== 'health') {
                    if (typeof window.modifyVital === 'function') window.modifyVital(costType, cost);
                    else player[costType] += cost;
                }
                if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            }
        }
    } finally {
        isProcessingMove = false;
    }
}

async function executeMeleeSkill(skillId, dirX, dirY) {
    const player = gameState.player;
    const skillData = typeof SKILL_DATA !== 'undefined' ? SKILL_DATA[skillId] : null;
    const skillLevel = Number(player.skillbook[skillId]) || 1;

    let hit = false;
    if (!skillData) return;

    const wpn = player.equipment.weapon || {};
    const wpnTags = Array.isArray(wpn.tags) ? wpn.tags : [];
    const offhand = player.equipment.offhand || {};
    const offhandTags = Array.isArray(offhand.tags) ? offhand.tags : [];

    if (skillId === 'shieldBash' && !offhandTags.includes('shield')) {
        logMessage("{red:You must have a Shield equipped in your off-hand to use Shield Bash!}");
        gameState.isAiming = false;
        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
        return;
    }
    if (skillId === 'crush' && !wpnTags.includes('blunt') && !wpnTags.includes('axe')) {
        logMessage("{red:You must equip a Hammer, Club, or Axe to use Crush!}");
        gameState.isAiming = false;
        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
        return;
    }
    if ((skillId === 'mutilate' || skillId === 'assassinate') && !wpnTags.includes('dagger')) {
        logMessage("{red:You must have a Dagger equipped to use this technique!}");
        gameState.isAiming = false;
        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
        return;
    }
    if (skillId === 'assassinate' && player.stealthTurns <= 0) {
        logMessage("{red:You must be hidden in Stealth to Assassinate!}");
        gameState.isAiming = false;
        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
        return;
    }
    if (skillId === 'flurry' && wpn.name !== 'Fists') {
        logMessage("{red:You must be unarmed to use a Flurry of Blows!}");
        gameState.isAiming = false;
        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
        return;
    }
    if (skillId === 'pommel_strike' && !wpnTags.includes('blade') && !wpnTags.includes('blunt')) {
        logMessage("{red:You need a solid bladed or blunt weapon for a Pommel Strike!}");
        gameState.isAiming = false;
        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
        return;
    }

    if (typeof isProcessingMove !== 'undefined' && isProcessingMove) return;

    try {
        isProcessingMove = true;

        if ((Number(player[skillData.costType]) || 0) < (Number(skillData.cost) || 0)) {
            logMessage(`{red:You lack the ${skillData.costType} to execute this skill!}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        const weaponDamage = Number(wpn.damage) || 0;
        const playerStrength = (Number(player.strength) || 1) + (Number(player.strengthBonus) || 0);
        let rawPower = playerStrength + weaponDamage;

        if (typeof getPlayerDamageModifier === 'function') {
            rawPower = getPlayerDamageModifier(rawPower);
        }

        const baseDmg = rawPower * (Number(skillData.baseDamageMultiplier) || 1.0);
        const finalDmg = Math.max(1, Math.floor(baseDmg + (playerStrength * 0.5 * skillLevel)));

        const targetX = player.x + dirX;
        const targetY = player.y + dirY;

        const enemiesToHit = [{ x: targetX, y: targetY }];

        if (skillId === 'cleave') {
            if (dirX !== 0) {
                enemiesToHit.push({ x: targetX, y: targetY - 1 });
                enemiesToHit.push({ x: targetX, y: targetY + 1 });
            } else {
                enemiesToHit.push({ x: targetX - 1, y: targetY });
                enemiesToHit.push({ x: targetX + 1, y: targetY });
            }
            if (typeof ParticleSystem !== 'undefined') {
                ParticleSystem.spawn(targetX, targetY, '#e5e7eb', 'dust', '', 4);
                ParticleSystem.spawn(enemiesToHit[1].x, enemiesToHit[1].y, '#e5e7eb', 'dust', '', 3);
                ParticleSystem.spawn(enemiesToHit[2].x, enemiesToHit[2].y, '#e5e7eb', 'dust', '', 3);
            }
        }

        const isStunSkill = (skillId === 'shieldBash' || skillId === 'crush' || skillId === 'kick' || skillId === 'pommel_strike');
        const stunDuration = (skillId === 'kick' || skillId === 'pommel_strike') ? 2 : 3;
        const meleeBatchedPayload = {};

        for (const coords of enemiesToHit) {
            if (typeof chunkManager === 'undefined') break;

            const { tile } = _getSkillTileInfo(coords.x, coords.y);
            const enemyData = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[tile] : null;

            if (enemyData) {
                if (player.stealthTurns > 0) {
                    player.stealthTurns = 0;
                    logMessage("You emerge from the shadows!");
                }

                hit = true;

                if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                    const enemyId = `overworld:${coords.x},${-coords.y}`;
                    const liveEnemy = gameState.sharedEnemies[enemyId];
                    if (!liveEnemy || liveEnemy.health <= 0) continue;

                    const mitigatedDmg = Math.max(1, finalDmg - (liveEnemy.defense || 0));
                    logMessage(`You hit the ${liveEnemy.name} for {red:${mitigatedDmg}} damage!`);

                    if (typeof handleOverworldCombat === 'function') {
                        const res = await handleOverworldCombat(coords.x, coords.y, enemyData, tile, mitigatedDmg, true);
                        if (res && res.hit && res.payload) {
                            const path = EnemyNetworkManager.getPath(coords.x, coords.y, enemyId);
                            if (isStunSkill && res.payload[path]) {
                                gameState.screenShake = (skillId === 'kick' || skillId === 'pommel_strike') ? 8 : 15;
                                if (!liveEnemy.isBoss) {
                                    res.payload[path].stunTurns = Math.max(Number(res.payload[path].stunTurns) || 0, stunDuration);
                                    if (gameState.sharedEnemies[enemyId]) gameState.sharedEnemies[enemyId].stunTurns = res.payload[path].stunTurns;
                                    logMessage(`{yellow:${liveEnemy.name} is stunned!}`);
                                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(coords.x, coords.y, "STUNNED", "#facc15");
                                } else {
                                    logMessage(`{gray:The boss shrugs off your stun attempt!}`);
                                }
                            }
                            Object.assign(meleeBatchedPayload, res.payload);
                        }
                    }
                } else {
                    const enemy = gameState.instancedEnemies.find(e => e && e.x === coords.x && e.y === coords.y && e.health > 0);
                    if (enemy) {
                        enemy.health = Number(enemy.health);
                        if (isNaN(enemy.health)) enemy.health = Number(enemy.maxHealth) || 10;

                        const mitigatedDmg = Math.max(1, finalDmg - (enemy.defense || 0));
                        enemy.health -= mitigatedDmg;
                        logMessage(`You hit the ${enemy.name} for {red:${mitigatedDmg}} damage!`);

                        if (typeof ParticleSystem !== 'undefined') {
                            let pColor = '#ef4444';
                            if (skillId === 'kick' || skillId === 'pommel_strike') pColor = '#facc15';
                            else if (skillId === 'shieldBash') pColor = '#d4d4d8';

                            ParticleSystem.createExplosion(coords.x, coords.y, pColor, 6);
                            ParticleSystem.createFloatingText(coords.x, coords.y, `-${mitigatedDmg}`, '#ef4444');
                        }

                        if (isStunSkill) {
                            gameState.screenShake = (skillId === 'kick' || skillId === 'pommel_strike') ? 8 : 15;

                            if (!enemy.isBoss) {
                                enemy.stunTurns = Math.max(Number(enemy.stunTurns) || 0, stunDuration);
                                logMessage(`{yellow:${enemy.name} is stunned!}`);
                                if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(coords.x, coords.y, "STUNNED", "#facc15");
                            } else {
                                logMessage(`{gray:The boss shrugs off your stun attempt!}`);
                            }
                        }

                        if (enemy.health <= 0) {
                            logMessage(`You defeated the ${enemy.name}!`);
                            if (typeof handleInstancedEnemyDeath === 'function') handleInstancedEnemyDeath(enemy, coords.x, coords.y);
                        }
                    }
                }
            }
        }

        if (Object.keys(meleeBatchedPayload).length > 0 && typeof rtdb !== 'undefined') {
            rtdb.ref().update(meleeBatchedPayload).catch(e => console.error("Melee Batch Error:", e));
        }

        if (!hit) {
            logMessage("{gray:You swing at empty air.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playAttack('light');
        } else {
            if (typeof window.modifyVital === 'function') window.modifyVital(skillData.costType, -skillData.cost);
            else player[skillData.costType] -= skillData.cost;

            if (typeof AudioSystem !== 'undefined') {
                if (skillId === 'crush' || skillId === 'shieldBash') AudioSystem.playAttack('heavy');
                else if (skillId === 'cleave') AudioSystem.playAttack('sweep');
                else if (skillId === 'mutilate') {
                    AudioSystem.playAttack('pierce');
                    setTimeout(() => AudioSystem.playAttack('pierce'), 90);
                } else {
                    AudioSystem.playAttack('normal');
                }
            }
            triggerAbilityCooldown(skillId);
        }

        if (typeof endPlayerTurn === 'function') await endPlayerTurn();
        if (typeof render === 'function') render();

    } finally {
        isProcessingMove = false;
    }
}

/**
 * Prepares and executes a ranged attack using an equipped bow or crossbow.
 */
async function executeRangedAttack(dirX, dirY) {
    const player = gameState.player;
    const skillData = typeof SKILL_DATA !== 'undefined' ? SKILL_DATA['ranged_attack'] : null;
    if (!skillData) return;

    const ammo = player.equipment.ammo;
    if (!ammo || ammo.quantity <= 0) {
        logMessage("{red:You need to equip arrows to shoot!}");
        gameState.isAiming = false;
        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
        return;
    }

    const weapon = player.equipment.weapon || {};
    const wpnTags = Array.isArray(weapon.tags) ? weapon.tags : [];

    if (!wpnTags.includes('bow') && !wpnTags.includes('crossbow') && !wpnTags.includes('firearm')) {
        logMessage("{red:You must have a ranged weapon equipped to shoot!}");
        gameState.isAiming = false;
        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
        return;
    }

    if (typeof isProcessingMove !== 'undefined' && isProcessingMove) return;

    try {
        isProcessingMove = true;

        if (player.stamina < skillData.cost) {
            logMessage(`{red:You lack the stamina to draw the string!}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        if (typeof window.modifyVital === 'function') window.modifyVital('stamina', -skillData.cost);
        else player.stamina -= skillData.cost;

        let hitSomething = false;
        let finalTargetX = player.x;
        let finalTargetY = player.y;

        const weaponDamage = Number(weapon.damage) || 0;
        const ammoDamage = Number(ammo.damage) || 0;

        let isFire = ammo.name.includes('Fire');
        const isPoison = ammo.name.includes('Poison');
        const isHeavyCrossbow = wpnTags.includes('armor_piercing');

        let arrowColor = '#d4d4d8';
        if (isFire) arrowColor = '#f97316';
        if (isPoison) arrowColor = '#22c55e';

        let rawPower = (Number(player.dexterity) || 1) + (Number(player.dexterityBonus) || 0) + weaponDamage + ammoDamage;

        if (isHeavyCrossbow) {
            rawPower += 2;
            gameState.screenShake = 8;
        }

        if (player.talents && player.talents.includes('eagle_eye')) {
            rawPower = Math.floor(rawPower * 1.5);
        }

        if (player.stealthTurns > 0) {
            player.stealthTurns = 0;
            logMessage("{gray:You fire from the shadows!}");
            if (player.talents && player.talents.includes('shadow_strike')) {
                rawPower = Math.floor(rawPower * 4);
                logMessage("{purple:Shadow Strike! (4x Damage)}");
            }
        }

        let totalDamage = Math.max(1, rawPower);

        // Consume Ammo
        ammo.quantity--;
        if (ammo.quantity <= 0) {
            logMessage("{red:You fired your last arrow!}");
            const invIndex = player.inventory.findIndex(i => i && i.isEquipped && i.slot === 'ammo' && i.name === ammo.name);
            if (invIndex > -1) player.inventory.splice(invIndex, 1);
            player.equipment.ammo = null;
        }

        if (isHeavyCrossbow) logMessage("THWACK! You fire a heavy bolt!");
        else logMessage("You loose an arrow!");

        if (typeof AudioSystem !== 'undefined') AudioSystem.playBow();

        const maxRange = weapon.range || 4;

        for (let i = 1; i <= maxRange; i++) {
            const targetX = player.x + (dirX * i);
            const targetY = player.y + (dirY * i);

            if (typeof ParticleSystem !== 'undefined') {
                setTimeout(() => ParticleSystem.spawn(targetX, targetY, arrowColor, 'dust', '', 3), i * 40);
            }

            const { tile, isSolid } = _getSkillTileInfo(targetX, targetY);

            // Ignition Synergy
            if (!isFire && (tile === '🔥' || tile === '🌋')) {
                isFire = true;
                arrowColor = '#f97316';
                logMessage("{orange:Your arrow catches fire as it passes through the flames!}");
            }

            // Fire Arrow Environmental Interactions (Properly awaited & batched!)
            if (isFire && tile === '🛢') {
                logMessage("{orange:BOOM! Your Fire Arrow ignited an Oil Barrel!}");
                if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(targetX, targetY, '#f97316', 15);
                if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(0.4, 0.2, 200);
                gameState.screenShake = 15;

                if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') chunkManager.setWorldTile(targetX, targetY, '.');
                else if (gameState.mapMode === 'dungeon') chunkManager.caveMaps[gameState.currentCaveId][targetY][targetX] = (CAVE_THEMES[gameState.currentCaveTheme]?.floor || '.');
                else chunkManager.castleMaps[gameState.currentCastleId][targetY][targetX] = '.';
                gameState.mapDirty = true;

                const barrelPayload = {};
                for (let ey = -1; ey <= 1; ey++) {
                    for (let ex = -1; ex <= 1; ex++) {
                        if (typeof applySpellDamage === 'function') {
                            const res = await applySpellDamage(targetX + ex, targetY + ey, 15, 'fireball', true);
                            if (res && res.hit && res.payload) Object.assign(barrelPayload, res.payload);
                        }
                    }
                }
                if (Object.keys(barrelPayload).length > 0 && typeof rtdb !== 'undefined') {
                    rtdb.ref().update(barrelPayload).catch(e => console.error("Barrel Batch Error:", e));
                }
                hitSomething = true;
                break;
            } else if (isFire && tile === '≈' && Math.random() < 0.15) {
                logMessage("{orange:The arrow ignites a pocket of swamp gas!}");
                if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(targetX, targetY, '#facc15', 10);
                if (typeof applySpellDamage === 'function') await applySpellDamage(targetX, targetY, 10, 'fireball');
                hitSomething = true;
                break;
            }

            if (isFire && gameState.mapMode === 'dungeon' && tile === '🕸') {
                const map = chunkManager.caveMaps[gameState.currentCaveId];
                const theme = typeof CAVE_THEMES !== 'undefined' ? CAVE_THEMES[gameState.currentCaveTheme] : null;
                if (map && map[targetY] && theme) {
                    map[targetY][targetX] = theme.floor;
                    gameState.mapDirty = true;
                    logMessage("{orange:Your Fire Arrow burns away the spider web!}");
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(targetX, targetY, '#f97316', 3);
                    hitSomething = true;
                    break;
                }
            }

            if (isSolid) {
                logMessage("{gray:Your arrow strikes a solid object.}");
                break;
            }

            const enemyData = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[tile] : null;

            if (enemyData) {
                hitSomething = true;
                const currentHitDamage = totalDamage;

                if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                    const enemyId = `overworld:${targetX},${-targetY}`;
                    const liveEnemy = gameState.sharedEnemies[enemyId];
                    if (liveEnemy && liveEnemy.health > 0) {
                        const finalDmg = Math.max(1, currentHitDamage - (liveEnemy.defense || 0));
                        logMessage(`You shoot the ${liveEnemy.name} for {red:${finalDmg}} damage!`);

                        if (typeof handleOverworldCombat === 'function') {
                            const hitOk = await handleOverworldCombat(targetX, targetY, enemyData, tile, finalDmg);
                            if (hitOk && (isFire || isPoison) && gameState.sharedEnemies[enemyId] && typeof rtdb !== 'undefined' && typeof EnemyNetworkManager !== 'undefined') {
                                const updates = {};
                                if (isFire) {
                                    updates.burnTurns = Math.max(Number(gameState.sharedEnemies[enemyId].burnTurns) || 0, 3);
                                    gameState.sharedEnemies[enemyId].burnTurns = updates.burnTurns;
                                    logMessage(`{orange:The ${liveEnemy.name} is scorched by the flames!}`);
                                }
                                if (isPoison) {
                                    updates.poisonTurns = Math.max(Number(gameState.sharedEnemies[enemyId].poisonTurns) || 0, 3);
                                    gameState.sharedEnemies[enemyId].poisonTurns = updates.poisonTurns;
                                    logMessage(`{green:The ${liveEnemy.name} is poisoned!}`);
                                }
                                rtdb.ref(EnemyNetworkManager.getPath(targetX, targetY, enemyId)).update(updates).catch(() => {});
                            }
                        }
                    }
                } else {
                    const enemy = gameState.instancedEnemies.find(e => e && e.x === targetX && e.y === targetY && e.health > 0);
                    if (enemy) {
                        enemy.health = Number(enemy.health);
                        if (isNaN(enemy.health)) enemy.health = Number(enemy.maxHealth) || 10;

                        const finalDmg = Math.max(1, currentHitDamage - (enemy.defense || 0));
                        enemy.health -= finalDmg;
                        logMessage(`You shoot the ${enemy.name} for {red:${finalDmg}} damage!`);

                        if (typeof ParticleSystem !== 'undefined') {
                            ParticleSystem.createExplosion(targetX, targetY, arrowColor, 3);
                            ParticleSystem.createFloatingText(targetX, targetY, `-${finalDmg}`, '#ef4444');
                        }
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playHit();

                        if (isFire) {
                            logMessage(`{orange:The ${enemy.name} is scorched by the flames!}`);
                            enemy.burnTurns = (Number(enemy.burnTurns) || 0) + 3;
                        }
                        if (isPoison && (enemy.poisonTurns || 0) <= 0) {
                            enemy.poisonTurns = 3;
                            logMessage(`{green:The ${enemy.name} is poisoned!}`);
                        }

                        if (enemy.health <= 0) {
                            logMessage(`You defeated the ${enemy.name}!`);
                            if (typeof handleInstancedEnemyDeath === 'function') handleInstancedEnemyDeath(enemy, targetX, targetY);
                        }
                    }
                }

                if (isHeavyCrossbow && currentHitDamage > 1) {
                    totalDamage = Math.floor(currentHitDamage * 0.5);
                    if (totalDamage < 1) {
                        logMessage(`{gray:The heavy bolt loses its momentum and falls.}`);
                        break;
                    }
                    logMessage(`{orange:The heavy bolt pierces right through!}`);
                } else {
                    break;
                }
            }

            finalTargetX = targetX;
            finalTargetY = targetY;
        }

        if (!hitSomething) {
            logMessage("{gray:Your arrow flies off into the distance.}");
            if (typeof ParticleSystem !== 'undefined') {
                ParticleSystem.createFloatingText(finalTargetX, finalTargetY, "Miss", "#9ca3af");
            }

            if (ammo && ammo.name === 'Wooden Arrow' && Math.random() < 0.50) {
                const { tile: dropTile } = _getSkillTileInfo(finalTargetX, finalTargetY);
                const isBlockedDrop = ['~', '≈', ' ', '📦', '⚰️', '🏺', '🚪', '🔼', '▓', '▒'].includes(dropTile) ||
                    (typeof ITEM_DATA !== 'undefined' && ITEM_DATA[dropTile]) ||
                    (typeof ENEMY_DATA !== 'undefined' && ENEMY_DATA[dropTile]);

                if (!isBlockedDrop) {
                    if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                        if (typeof chunkManager !== 'undefined') chunkManager.setWorldTile(finalTargetX, finalTargetY, '➹', 2);
                    } else if (gameState.mapMode === 'dungeon') {
                        chunkManager.caveMaps[gameState.currentCaveId][finalTargetY][finalTargetX] = '➹';
                    } else if (gameState.mapMode === 'castle') {
                        chunkManager.castleMaps[gameState.currentCastleId][finalTargetY][finalTargetX] = '➹';
                    }
                    gameState.mapDirty = true;
                    logMessage("{gray:You see your arrow sticking out of the ground nearby.}");
                }
            }
        }

        if (typeof endPlayerTurn === 'function') await endPlayerTurn();
        if (typeof renderEquipment === 'function') renderEquipment();
        if (typeof renderInventory === 'function') renderInventory();
        if (typeof render === 'function') render();

    } finally {
        isProcessingMove = false;
    }
}

async function executeLunge(dirX, dirY) {
    const player = gameState.player;
    const skillId = "lunge";
    const skillData = typeof SKILL_DATA !== 'undefined' ? SKILL_DATA[skillId] : null;
    const skillLevel = Number(player.skillbook[skillId]) || 1;

    let hit = false;
    if (!skillData) return;

    if (typeof isProcessingMove !== 'undefined' && isProcessingMove) return;

    try {
        isProcessingMove = true;

        if (player.stamina < skillData.cost) {
            logMessage(`{red:You lack the stamina to lunge!}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        if (typeof window.modifyVital === 'function') window.modifyVital('stamina', -skillData.cost);
        else player.stamina -= skillData.cost;

        const weaponDamage = player.equipment.weapon ? (Number(player.equipment.weapon.damage) || 0) : 0;
        const playerStrength = (Number(player.strength) || 1) + (Number(player.strengthBonus) || 0);

        let rawPower = playerStrength + weaponDamage;
        if (typeof getPlayerDamageModifier === 'function') {
            rawPower = getPlayerDamageModifier(rawPower);
        }

        // Check tile i=1 first so Lunge cannot pierce through solid walls!
        const tile1Check = _getSkillTileInfo(player.x + dirX, player.y + dirY);
        if (tile1Check.isSolid) {
            logMessage("{gray:Your lunge is blocked by a solid object.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            if (typeof endPlayerTurn === 'function') await endPlayerTurn();
            return;
        }

        for (let i = 2; i <= 3; i++) {
            const targetX = player.x + (dirX * i);
            const targetY = player.y + (dirY * i);

            if (typeof ParticleSystem !== 'undefined') {
                ParticleSystem.spawn(player.x + (dirX * (i - 1)), player.y + (dirY * (i - 1)), '#d4d4d8', 'dust', '', 4);
            }

            const { tile, isSolid } = _getSkillTileInfo(targetX, targetY);

            if (isSolid) {
                logMessage("{gray:Your lunge is blocked by a solid object.}");
                break;
            }

            const enemyData = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[tile] : null;

            if (enemyData) {
                if (player.stealthTurns > 0) {
                    player.stealthTurns = 0;
                    logMessage("{gray:You strike from the shadows!}");
                }

                hit = true;

                const baseLungeDamage = rawPower * (Number(skillData.baseDamageMultiplier) || 1.0);
                const finalDmg = Math.max(1, Math.floor(baseLungeDamage + (playerStrength * skillLevel)));

                if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                    const enemyId = `overworld:${targetX},${-targetY}`;
                    const liveEnemy = gameState.sharedEnemies[enemyId];
                    if (liveEnemy && liveEnemy.health > 0) {
                        const totalLungeDamage = Math.max(1, finalDmg - (liveEnemy.defense || 0));
                        logMessage(`You lunge and attack the ${liveEnemy.name} for {red:${totalLungeDamage}} damage!`);

                        if (typeof handleOverworldCombat === 'function') {
                            await handleOverworldCombat(targetX, targetY, enemyData, tile, totalLungeDamage);
                        }
                    }
                } else {
                    const enemy = gameState.instancedEnemies.find(e => e && e.x === targetX && e.y === targetY && e.health > 0);
                    if (enemy) {
                        enemy.health = Number(enemy.health);
                        if (isNaN(enemy.health)) enemy.health = Number(enemy.maxHealth) || 10;

                        const totalLungeDamage = Math.max(1, finalDmg - (enemy.defense || 0));
                        enemy.health -= totalLungeDamage;
                        logMessage(`You hit the ${enemy.name} for {red:${totalLungeDamage}} damage!`);
                        if (typeof ParticleSystem !== 'undefined') {
                            ParticleSystem.createExplosion(targetX, targetY, '#ef4444', 4);
                            ParticleSystem.createFloatingText(targetX, targetY, `-${totalLungeDamage}`, '#ef4444');
                        }
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playAttack('pierce');

                        if (enemy.health <= 0) {
                            logMessage(`You defeated the ${enemy.name}!`);
                            if (typeof handleInstancedEnemyDeath === 'function') handleInstancedEnemyDeath(enemy, targetX, targetY);
                        }
                    }
                }
                break;
            }
        }

        if (!hit) {
            logMessage("{gray:You lunge... and hit nothing.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playAttack('light');
        } else {
            if (typeof AudioSystem !== 'undefined') AudioSystem.playAttack('normal');
            triggerAbilityCooldown('lunge');
        }

        if (typeof endPlayerTurn === 'function') await endPlayerTurn();
        if (typeof render === 'function') render();

    } finally {
        isProcessingMove = false;
    }
}

async function executeQuickstep(dirX, dirY) {
    const player = gameState.player;
    const skillData = typeof SKILL_DATA !== 'undefined' ? SKILL_DATA['quickstep'] : null;
    if (!skillData) return;

    if (typeof isProcessingMove !== 'undefined' && isProcessingMove) return;

    try {
        isProcessingMove = true;

        if (player.stamina < skillData.cost) {
            logMessage(`{red:You are too exhausted to quickstep!}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        let targetX = player.x;
        let targetY = player.y;
        let hitEnemy = false;

        for (let i = 1; i <= 2; i++) {
            const checkX = player.x + (dirX * i);
            const checkY = player.y + (dirY * i);
            const { tile, isSolid, hasLiveEnemy } = _getSkillTileInfo(checkX, checkY);

            if (isSolid) break;

            if (hasLiveEnemy || (typeof ENEMY_DATA !== 'undefined' && ENEMY_DATA[tile])) {
                targetX = checkX;
                targetY = checkY;
                hitEnemy = true;
                break;
            }

            targetX = checkX;
            targetY = checkY;
        }

        if (targetX === player.x && targetY === player.y) {
            logMessage("{gray:Path blocked.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            gameState.isAiming = false;
            return;
        }

        if (typeof window.modifyVital === 'function') window.modifyVital('stamina', -skillData.cost);
        else player.stamina -= skillData.cost;

        if (hitEnemy) {
            if (player.talents && player.talents.includes('shadow_strike')) {
                logMessage("{purple:You step through the shadows, unleash a flurry of strikes, and vanish back!}");
            } else {
                logMessage("{purple:You dash forward, unleashing a flurry of strikes, and bounce back!}");
            }

            gameState.screenShake = 5;

            if (typeof AudioSystem !== 'undefined') {
                AudioSystem.playAttack('light');
                setTimeout(() => AudioSystem.playAttack('pierce'), 100);
                setTimeout(() => AudioSystem.playAttack('light'), 200);
            }

            if (typeof ParticleSystem !== 'undefined') {
                ParticleSystem.createExplosion(targetX, targetY, '#d4d4d8', 8);
                ParticleSystem.createExplosion(targetX, targetY, '#ef4444', 4);
            }

            const effDex = (Number(player.dexterity) || 1) + (Number(player.dexterityBonus) || 0);
            let rawPower = Math.floor(effDex * 1.5) + (Number(player.equipment.weapon?.damage) || 0);
            if (player.talents && player.talents.includes('shadow_strike') && player.stealthTurns > 0) rawPower *= 2;

            // Properly awaited inside the engine lock!
            await new Promise(resolve => setTimeout(resolve, 50));

            const { tile } = _getSkillTileInfo(targetX, targetY);
            const enemyData = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[tile] : null;

            if (enemyData) {
                if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                    const enemyId = `overworld:${targetX},${-targetY}`;
                    const liveEnemy = gameState.sharedEnemies[enemyId];
                    if (liveEnemy && liveEnemy.health > 0) {
                        const mitigatedDmg = Math.max(1, rawPower - (liveEnemy.defense || 0));
                        logMessage(`You dash and strike the ${liveEnemy.name} for {red:${mitigatedDmg}} damage!`);

                        if (typeof handleOverworldCombat === 'function') {
                            const success = await handleOverworldCombat(targetX, targetY, enemyData, tile, mitigatedDmg, false);
                            if (success && player.equipment.weapon?.inflicts === 'poison' && gameState.sharedEnemies[enemyId] && typeof rtdb !== 'undefined' && typeof EnemyNetworkManager !== 'undefined') {
                                rtdb.ref(EnemyNetworkManager.getPath(targetX, targetY, enemyId)).transaction(curr => {
                                    if (!curr || curr.health <= 0) return undefined;
                                    curr.poisonTurns = Math.max(Number(curr.poisonTurns) || 0, 3);
                                    return curr;
                                }).catch(() => {});
                            }
                        }
                    }
                } else {
                    const enemy = gameState.instancedEnemies.find(e => e && e.x === targetX && e.y === targetY && e.health > 0);
                    if (enemy) {
                        enemy.health = Number(enemy.health);
                        if (isNaN(enemy.health)) enemy.health = Number(enemy.maxHealth) || 10;

                        const mitigatedDmg = Math.max(1, rawPower - (enemy.defense || 0));
                        enemy.health -= mitigatedDmg;
                        logMessage(`You dash and strike the ${enemy.name} for {red:${mitigatedDmg}} damage!`);

                        if (typeof ParticleSystem !== 'undefined') {
                            ParticleSystem.createFloatingText(targetX, targetY, `-${mitigatedDmg}`, '#ef4444');
                        }

                        if (player.equipment.weapon?.inflicts === 'poison') {
                            enemy.poisonTurns = Math.max(Number(enemy.poisonTurns) || 0, 3);
                        }

                        if (enemy.health <= 0) {
                            logMessage(`You defeated the ${enemy.name}!`);
                            if (typeof handleInstancedEnemyDeath === 'function') handleInstancedEnemyDeath(enemy, targetX, targetY);
                        }
                    }
                }
            }
        } else {
            player.x = targetX;
            player.y = targetY;

            if (player.talents && player.talents.includes('evasion')) {
                logMessage("{cyan:You move like smoke on the wind!}");
            } else {
                logMessage("{cyan:You dash forward with blinding speed!}");
            }

            if (typeof ParticleSystem !== 'undefined') {
                ParticleSystem.spawn(player.x - dirX, player.y - dirY, '#f8fafc', 'smoke', '', 4);
                ParticleSystem.createExplosion(player.x, player.y, '#fff', 5);
            }
            if (typeof AudioSystem !== 'undefined') AudioSystem.playAttack('light');
            gameState.mapDirty = true;
        }

        triggerAbilityCooldown('quickstep');
        if (typeof endPlayerTurn === 'function') await endPlayerTurn();
        if (typeof render === 'function') render();

    } finally {
        isProcessingMove = false;
    }
}

async function executePacify(dirX, dirY) {
    const player = gameState.player;
    const skillData = typeof SKILL_DATA !== 'undefined' ? SKILL_DATA["pacify"] : null;
    if (!skillData) return;

    if (typeof isProcessingMove !== 'undefined' && isProcessingMove) return;

    try {
        isProcessingMove = true;

        if (player.psyche < skillData.cost) {
            logMessage(`{red:Your mind is too clouded to cast this. (Not enough Psyche)}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        if (typeof window.modifyVital === 'function') window.modifyVital('psyche', -skillData.cost);
        else player.psyche -= skillData.cost;

        let hit = false;

        for (let i = 1; i <= 3; i++) {
            const targetX = player.x + (dirX * i);
            const targetY = player.y + (dirY * i);

            if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                logMessage("{red:This skill only works in dungeons and castles.}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                hit = true;
                break;
            }

            const { isSolid } = _getSkillTileInfo(targetX, targetY);
            if (isSolid) break;

            const enemy = gameState.instancedEnemies.find(e => e && e.x === targetX && e.y === targetY && e.health > 0);

            if (enemy) {
                const eData = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[enemy.tile] : null;
                const tags = eData ? (eData.tags || []) : [];

                if (enemy.isBoss || tags.includes('construct') || tags.includes('void') || tags.includes('demon') || tags.includes('undead')) {
                    logMessage(`{red:The ${enemy.name}'s mind is alien. It cannot be pacified!}`);
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                    hit = true;
                    break;
                }

                hit = true;

                const effCha = (Number(player.charisma) || 1) + (Number(player.charismaBonus) || 0);
                const successChance = Math.min(0.75, effCha * 0.05);

                if (Math.random() < successChance) {
                    logMessage(`{green:You soothe the ${enemy.name}'s rage! It becomes dazed.}`);
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(targetX, targetY, "DAZED", "#4ade80");

                    if (typeof grantXp === 'function') grantXp(Math.floor(enemy.xp * 0.8));

                    enemy.name = `Dazed ${enemy.name}`;
                    enemy.attack = 0;
                    enemy.caster = false;
                    enemy.isRanged = false;
                    enemy.color = '#9ca3af';
                } else {
                    logMessage(`{red:Your attempt to pacify the ${enemy.name} fails!}`);
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                }
                break;
            }
        }

        if (!hit) {
            logMessage("{gray:You attempt to calm... nothing.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
        }

        triggerAbilityCooldown('pacify');
        if (typeof endPlayerTurn === 'function') await endPlayerTurn();
        if (typeof render === 'function') render();

    } finally {
        isProcessingMove = false;
    }
}

async function executeTame(dirX, dirY) {
    const player = gameState.player;
    const skillData = typeof SKILL_DATA !== 'undefined' ? SKILL_DATA["tame"] : null;
    if (!skillData) return;

    if (typeof isProcessingMove !== 'undefined' && isProcessingMove) return;

    try {
        isProcessingMove = true;

        if (player.psyche < skillData.cost) {
            logMessage(`{red:Your mind is too clouded to tame this beast. (Not enough Psyche)}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        if (typeof window.modifyVital === 'function') window.modifyVital('psyche', -skillData.cost);
        else player.psyche -= skillData.cost;

        let hit = false;

        for (let i = 1; i <= 2; i++) {
            const targetX = player.x + (dirX * i);
            const targetY = player.y + (dirY * i);

            if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                logMessage("{red:The beast is too wild here. Drive it into a cave first.}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                hit = true;
                break;
            }

            const enemy = gameState.instancedEnemies.find(e => e && e.x === targetX && e.y === targetY && e.health > 0);

            if (enemy) {
                hit = true;

                const eTemplate = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[enemy.tile] : null;
                const beastTiles = ['w', '@', '🦂', '🐺', '🐗', '🐸', '🦇', '🦌', '🐻', '🐻d', 'Ø', '🧌', '🐲', '🦖', '🦅'];
                const isTameable = beastTiles.includes(enemy.tile) || Boolean(eTemplate && (eTemplate.mountable || (eTemplate.tags && eTemplate.tags.includes('beast'))));

                if (!isTameable || enemy.isBoss) {
                    logMessage("{red:You can only tame wild beasts!}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                    break;
                }

                const hpPercent = enemy.health / enemy.maxHealth;
                if (hpPercent > 0.30) {
                    logMessage(`{red:The ${enemy.name} is too healthy to tame! Weaken it below 30% HP first.}`);
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                    break;
                }

                const effCha = (Number(player.charisma) || 1) + (Number(player.charismaBonus) || 0);
                const hasWhisperer = Boolean(player.talents && player.talents.includes('beast_whisperer'));
                const tameChance = Math.min(0.95, 0.30 + (effCha * 0.05) + (hasWhisperer ? 0.20 : 0));

                if (Math.random() < tameChance) {
                    logMessage(`{green:You calm the ${enemy.name}... It accepts you as its master!}`);

                    const rideableBeasts = ['w', '🐺', '🐻', '🐻d', 'Ø', '🦖', '🐗', '@', '🕷️', '🧌', '🐲', '🦅'];
                    const isRideable = Boolean((eTemplate && eTemplate.mountable) || rideableBeasts.includes(enemy.tile));
                    if (isRideable) {
                        setTimeout(() => logMessage(`{cyan:This beast is large enough to ride! Press [Z] to Mount.}`), 500);
                    }

                    if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(targetX, targetY, "TAMED!", "#4ade80");

                    const petMaxHp = (Number(enemy.maxHealth) || 15) + (hasWhisperer ? 10 : 0);

                    player.companion = {
                        name: `Tamed ${enemy.name}`,
                        tile: enemy.tile,
                        type: "beast",
                        isRideable: isRideable,
                        hp: petMaxHp,
                        maxHp: petMaxHp,
                        attack: Number(enemy.attack) || 3,
                        defense: Number(enemy.defense) || 0,
                        level: 1,
                        xp: 0,
                        xpToNext: 50,
                        x: player.x,
                        y: player.y
                    };

                    gameState.instancedEnemies = gameState.instancedEnemies.filter(e => e && e.id !== enemy.id);

                    const map = gameState.mapMode === 'dungeon' ? chunkManager.caveMaps[gameState.currentCaveId] : chunkManager.castleMaps[gameState.currentCastleId];
                    let validFloor = '.';
                    if (gameState.mapMode === 'dungeon' && typeof CAVE_THEMES !== 'undefined' && CAVE_THEMES[gameState.currentCaveTheme]) {
                        validFloor = CAVE_THEMES[gameState.currentCaveTheme].floor;
                    }
                    if (map && map[targetY]) map[targetY][targetX] = validFloor;
                    gameState.mapDirty = true;

                    if (typeof window.renderPetUI === 'function') window.renderPetUI();
                } else {
                    logMessage(`{red:The ${enemy.name} resists your call and snaps at you!}`);
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                }
                break;
            }
        }

        if (!hit) {
            logMessage("{gray:You try to tame the empty air.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
        }

        triggerAbilityCooldown('tame');
        if (typeof endPlayerTurn === 'function') await endPlayerTurn();
        if (typeof render === 'function') render();

    } finally {
        isProcessingMove = false;
    }
}

async function executeInflictMadness(dirX, dirY) {
    const player = gameState.player;
    const skillData = typeof SKILL_DATA !== 'undefined' ? SKILL_DATA["inflictMadness"] : null;
    if (!skillData) return;

    if (typeof isProcessingMove !== 'undefined' && isProcessingMove) return;

    try {
        isProcessingMove = true;

        if (player.psyche < skillData.cost) {
            logMessage(`{red:Your mind is too clouded to assault another's. (Not enough Psyche)}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        if (typeof window.modifyVital === 'function') window.modifyVital('psyche', -skillData.cost);
        else player.psyche -= skillData.cost;

        let hit = false;

        for (let i = 1; i <= 3; i++) {
            const targetX = player.x + (dirX * i);
            const targetY = player.y + (dirY * i);

            if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                logMessage("{red:This skill only works in dungeons and castles.}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                hit = true;
                break;
            }

            const { isSolid } = _getSkillTileInfo(targetX, targetY);
            if (isSolid) break;

            const enemy = gameState.instancedEnemies.find(e => e && e.x === targetX && e.y === targetY && e.health > 0);

            if (enemy) {
                const eData = typeof ENEMY_DATA !== 'undefined' ? ENEMY_DATA[enemy.tile] : null;
                const tags = eData ? (eData.tags || []) : [];

                if (enemy.isBoss || tags.includes('construct') || tags.includes('undead')) {
                    logMessage(`{red:The ${enemy.name} has no mind to shatter!}`);
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                    hit = true;
                    break;
                }

                hit = true;

                const effCha = (Number(player.charisma) || 1) + (Number(player.charismaBonus) || 0);
                const successChance = Math.min(0.75, effCha * 0.05);

                if (Math.random() < successChance) {
                    logMessage(`{purple:You assault the ${enemy.name}'s mind! It goes mad!}`);
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(targetX, targetY, "MADNESS", "#a855f7");
                    enemy.madnessTurns = 5;
                } else {
                    logMessage(`{gray:The ${enemy.name} resists your mental assault!}`);
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                }
                break;
            }
        }

        if (!hit) {
            logMessage("{gray:You assault the minds of... nothing.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
        }

        triggerAbilityCooldown('inflictMadness');
        if (typeof endPlayerTurn === 'function') await endPlayerTurn();
        if (typeof render === 'function') render();

    } finally {
        isProcessingMove = false;
    }
}

/**
 * Throws a stick of Dwarven TNT. Raycasts cleanly against walls, deals massive AoE damage,
 * and shatters cracked walls ('🏚').
 */
async function executeThrowTNT(dirX, dirY) {
    const player = gameState.player;

    if (typeof isProcessingMove !== 'undefined' && isProcessingMove) return;

    try {
        isProcessingMove = true;

        const invIndex = player.inventory.findIndex(i => i && i.name === 'Dwarven TNT' && !i.isEquipped);
        if (invIndex > -1) {
            player.inventory[invIndex].quantity--;
            if (player.inventory[invIndex].quantity <= 0) player.inventory.splice(invIndex, 1);
            if (typeof triggerDebouncedSave === 'function') triggerDebouncedSave();
        } else {
            logMessage("{red:You are out of Dwarven TNT.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        // Raycast 1..3 tiles so TNT doesn't pass through solid walls
        let targetX = player.x;
        let targetY = player.y;
        for (let i = 1; i <= 3; i++) {
            const checkX = player.x + (dirX * i);
            const checkY = player.y + (dirY * i);
            const { tile, isSolid } = _getSkillTileInfo(checkX, checkY);
            if (tile === '🏚' || tile === '🏚️') {
                targetX = checkX; targetY = checkY;
                break;
            }
            if (isSolid) break;
            targetX = checkX; targetY = checkY;
        }

        logMessage("{orange:You lob the TNT! KABOOM!}");
        gameState.screenShake = 30;
        gameState.screenFlash = { color: '#f97316', alpha: 0.6, decay: 0.1 };

        if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(0.5, 0.4, 200);

        const tntPayload = {};

        if (Math.abs(targetX - player.x) <= 1 && Math.abs(targetY - player.y) <= 1 && !gameState.godMode) {
            logMessage("{red:You were caught in your own blast! (-15 HP)}");
            if (typeof window.modifyVital === 'function') window.modifyVital('health', -15);
            else player.health -= 15;
        }

        for (let y = targetY - 1; y <= targetY + 1; y++) {
            for (let x = targetX - 1; x <= targetX + 1; x++) {
                if (typeof applySpellDamage === 'function') {
                    const res = await applySpellDamage(x, y, 30, 'fireball', true);
                    if (res && res.hit) {
                        if (res.payload) Object.assign(tntPayload, res.payload);
                        if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(x, y, '#f97316', 5);
                    }
                }

                let tileAt;
                if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') tileAt = chunkManager.getTile(x, y);
                else if (gameState.mapMode === 'dungeon') tileAt = chunkManager.caveMaps[gameState.currentCaveId]?.[y]?.[x];
                else if (gameState.mapMode === 'castle') tileAt = chunkManager.castleMaps[gameState.currentCastleId]?.[y]?.[x];

                if (tileAt === '🏚' || tileAt === '🏚️') {
                    const roll = Math.random();
                    let loot = '$';
                    if (roll < 0.20) loot = '💠';
                    else if (roll < 0.60) loot = '💎';

                    if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') chunkManager.setWorldTile(x, y, loot, 24);
                    else if (gameState.mapMode === 'dungeon') chunkManager.caveMaps[gameState.currentCaveId][y][x] = loot;
                    else if (gameState.mapMode === 'castle') chunkManager.castleMaps[gameState.currentCastleId][y][x] = loot;

                    gameState.mapDirty = true;
                    logMessage("{yellow:The explosion shatters a cracked wall, revealing hidden treasure!}");
                }
            }
        }

        if (Object.keys(tntPayload).length > 0 && typeof rtdb !== 'undefined') {
            rtdb.ref().update(tntPayload).catch(e => console.error("TNT Batch Error:", e));
        }

        gameState.isAiming = false;

        if (player.health <= 0 || gameState.isDead) return;

        if (typeof endPlayerTurn === 'function') await endPlayerTurn();
        if (typeof render === 'function') render();
        if (typeof renderInventory === 'function') renderInventory();
        if (typeof renderHotbar === 'function') renderHotbar();

    } finally {
        isProcessingMove = false;
    }
}

// --- Event Delegation ---
function initSkillbookListeners() {
    const skillListEl = document.getElementById('skillList');
    if (skillListEl && !skillListEl.dataset.listenersBound) {
        skillListEl.addEventListener('click', (e) => {
            const skillItem = e.target.closest('.skill-item');
            if (skillItem && skillItem.dataset.skill) {
                e.stopPropagation();
                useSkill(skillItem.dataset.skill);
            }
        });
        skillListEl.dataset.listenersBound = 'true';
    }

    const closeSkillBtn = document.getElementById('closeSkillButton');
    if (closeSkillBtn && !closeSkillBtn.dataset.listenerBound) {
        closeSkillBtn.addEventListener('click', () => {
            if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
            const skillModal = document.getElementById('skillModal');
            if (skillModal) skillModal.classList.add('hidden');
            if (document.activeElement) document.activeElement.blur();
        });
        closeSkillBtn.dataset.listenerBound = 'true';
    }
}

// --- END OF FILE skills.js ---
