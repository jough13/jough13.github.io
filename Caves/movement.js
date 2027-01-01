// --- START OF FILE movement.js ---

// ==========================================
// MOVEMENT & MAP TRANSITIONS
// ==========================================

const RIDEABLE_BEAST_TILES = Object.freeze(['w', '🐺', '🐻', '🐻d', 'Ø', '🦖', '🐗', '@', '🕷️', '🧌', '🐲', '🦅']);

// Helper to record map-tile lore discoveries into the subcollection buffer without bloating the root doc
function _recordLoreDiscovery(id) {
    if (!gameState.foundLore) gameState.foundLore = new Set();
    if (gameState.foundLore.has(id)) return false;
    gameState.foundLore.add(id);
    if (!gameState.pendingMapSaves) gameState.pendingMapSaves = { chunks: new Set(), lore: new Set(), looted: {} };
    gameState.pendingMapSaves.lore.add(id);
    return true;
}

// Helper to ensure the Whispering Statue riddle input stays hidden on normal NPC/lore modals
function _hideRiddleInput() {
    const riddleContainer = document.getElementById('riddleContainer');
    if (riddleContainer) riddleContainer.classList.add('hidden');
}

window.toggleMount = function() {
    const p = gameState.player;

    // Dismount
    if (p.isMounted) {
        p.isMounted = false;

        if (p.companion && p.companion.name) {
            logMessage(`You dismount your ${p.companion.name}.`);
        } else {
            logMessage(`You return to your feet.`);
        }

        if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();
        if (typeof triggerDebouncedSave === 'function') triggerDebouncedSave({ isMounted: false });
        gameState.mapDirty = true;
        if (typeof render === 'function') render();
        return;
    }

    // Mount Checks
    if (!p.companion) {
        logMessage("{gray:You don't have a companion to ride.}");
        return;
    }

    const canRide = Boolean(
        p.companion.isRideable ||
        (typeof ENEMY_DATA !== 'undefined' && ENEMY_DATA[p.companion.tile]?.mountable) ||
        RIDEABLE_BEAST_TILES.includes(p.companion.tile)
    );

    if (!canRide) {
        logMessage("{gray:Your companion is too small to ride.}");
        return;
    }
    if (p.isBoating || p.isSailing) {
        logMessage("{gray:You can't mount up while on a boat.}");
        return;
    }

    if (gameState.mapMode === 'dungeon' || gameState.mapMode === 'castle') {
        logMessage("{gray:It is too cramped to ride your mount indoors.}");
        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
        return;
    }

    p.isMounted = true;
    logMessage(`{green:You mount your ${p.companion.name}!}`);
    if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();
    if (typeof triggerDebouncedSave === 'function') triggerDebouncedSave({ isMounted: true });
    gameState.mapDirty = true;
    if (typeof render === 'function') render();
};

/**
 * Helper function to execute critical chunk loading, enemy syncing, and saving
 * when a player teleports, enters a dungeon, or shifts between world layers.
 */
async function finalizeMapTransition() {
    if (gameState.mapMode === 'dungeon' || gameState.mapMode === 'castle') {
        if (gameState.player.isMounted) {
            gameState.player.isMounted = false;
            logMessage("{gray:You dismount your companion to fit through the entrance.}");
        }
    }

    if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
        const currentChunkX = Math.floor(gameState.player.x / chunkManager.CHUNK_SIZE);
        const currentChunkY = Math.floor(gameState.player.y / chunkManager.CHUNK_SIZE);

        for (let y = -3; y <= 3; y++) {
            for (let x = -3; x <= 3; x++) {
                chunkManager.listenToChunkState(currentChunkX + x, currentChunkY + y);
            }
        }

        chunkManager.unloadOutOfRangeChunks(currentChunkX, currentChunkY);

        if (typeof EnemyNetworkManager !== 'undefined') {
            EnemyNetworkManager.syncChunks(gameState.player.x, gameState.player.y);
        }

        if (typeof wakeUpNearbyEnemies === 'function') wakeUpNearbyEnemies();
    }

    if (typeof updateExploration === 'function') updateExploration();

    const updates = {
        x: gameState.player.x,
        y: gameState.player.y,
        mapMode: gameState.mapMode,
        mapId: gameState.currentCaveId || gameState.currentCastleId || null,
        overworldExit: gameState.overworldExit || null,
        currentRealm: gameState.currentRealm || 0
    };

    if (typeof endPlayerTurn === 'function') {
        await endPlayerTurn(updates);
    }
}

/**
 * Claims a world tile (like an item or chest) using a Firebase Transaction.
 * Prevents duplication exploits when multiple players try to grab the same object.
 */
async function claimWorldTile(x, y, expectedTile) {
    if (gameState.mapMode !== 'overworld' && gameState.mapMode !== 'underworld') {
        return true;
    }

    const chunkX = Math.floor(x / chunkManager.CHUNK_SIZE);
    const chunkY = Math.floor(y / chunkManager.CHUNK_SIZE);
    const chunkId = `${chunkX},${chunkY}`;
    const localX = ((x % chunkManager.CHUNK_SIZE) + chunkManager.CHUNK_SIZE) % chunkManager.CHUNK_SIZE;
    const localY = ((y % chunkManager.CHUNK_SIZE) + chunkManager.CHUNK_SIZE) % chunkManager.CHUNK_SIZE;
    const tileKey = `${localX},${localY}`;

    let realmPrefix = '';
    if (gameState.currentRealm !== 0 && gameState.currentRealm) {
        realmPrefix = `realm_${gameState.currentRealm}/`;
    }
    if (gameState.mapMode === 'underworld') {
        realmPrefix += 'underworld/';
    }

    const tileRef = rtdb.ref(`worldState/${realmPrefix}${chunkId}/${tileKey}`);
    const baseTerrain = typeof getBaseTerrain === 'function' ? getBaseTerrain(x, y) : '.';

    try {
        const txResult = await window.withTimeout(tileRef.transaction(currentData => {
            const currentVal = (typeof currentData === 'object' && currentData !== null) ? currentData.t : currentData;
            if (currentData !== null && currentVal !== expectedTile) return undefined;
            return { t: baseTerrain };
        }), 3000);

        if (txResult && txResult.committed) {
            if (!chunkManager.worldState[chunkId]) chunkManager.worldState[chunkId] = {};
            chunkManager.worldState[chunkId][tileKey] = { t: baseTerrain };
            return true;
        }
        return false;
    } catch (e) {
        console.warn("[AKASHIC ENGINE] Failed to claim tile or network timed out:", e.message);
        return false;
    }
}

async function attemptMovePlayer(newX, newY) {
    if (isProcessingMove) return;

    const isStationaryLoot = (newX === gameState.player.x && newY === gameState.player.y);

    try {
        isProcessingMove = true;
        const prevX = gameState.player.x;
        const prevY = gameState.player.y;

        const dx = newX - prevX;
        const dy = newY - prevY;

        // --- DIAGONAL CLIPPING CHECK ---
        if (!isStationaryLoot && Math.abs(dx) === 1 && Math.abs(dy) === 1) {
            const getTileAt = (tx, ty) => {
                if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') return chunkManager.getTile(tx, ty);
                if (gameState.mapMode === 'dungeon') return chunkManager.caveMaps[gameState.currentCaveId]?.[ty]?.[tx] || ' ';
                if (gameState.mapMode === 'castle') return chunkManager.castleMaps[gameState.currentCastleId]?.[ty]?.[tx] || ' ';
                return ' ';
            };

            const t1 = getTileAt(prevX + dx, prevY);
            const t2 = getTileAt(prevX, prevY + dy);

            const isHardBlock = (t) => {
                if (TILE_DATA[t] && TILE_DATA[t].type === 'obstacle') return true;
                if (['▓', '▒', '🧱', '^', '🔒'].includes(t)) return true;
                if ((t === '~' || t === '≈') && !gameState.player.isBoating && !gameState.player.isSailing && gameState.player.waterBreathingTurns <= 0) return true;
                return false;
            };

            if (isHardBlock(t1) && isHardBlock(t2)) {
                logMessage("{gray:The gap is too tight to squeeze through.}");
                return;
            }
        }

        let newTile;

        // --- SKY REALM FALL HAZARD ---
        if (!isStationaryLoot && gameState.mapMode === 'skyrealm') {
            const checkTile = chunkManager.getTile(newX, newY);
            if (checkTile === ' ') {
                logMessage("{red:You step off the edge and plummet to the earth!}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(1.0, 0.2, 300);

                gameState.screenShake = 30;
                window.modifyVital('health', -25);

                gameState.mapMode = 'overworld';
                gameState.mapDirty = true;
                render();

                if (gameState.player.health <= 0) return;
                await finalizeMapTransition();
                return;
            }
        }

        // --- CHECK FOR LIVE ENEMIES FIRST (Combat Priority) ---
        if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
            const enemyKey = `overworld:${newX},${-newY}`;
            const overlayEnemy = !isStationaryLoot ? gameState.sharedEnemies[enemyKey] : null;

            if (overlayEnemy) {
                newTile = overlayEnemy.tile;
            } else {
                newTile = chunkManager.getTile(newX, newY);
            }
        } else if (gameState.mapMode === 'dungeon') {
            const map = chunkManager.caveMaps[gameState.currentCaveId];
            newTile = (map && map[newY] && map[newY][newX]) ? map[newY][newX] : ' ';
        } else {
            const map = chunkManager.castleMaps[gameState.currentCastleId];
            newTile = (map && map[newY] && map[newY][newX]) ? map[newY][newX] : ' ';
        }

        // If stationary ('G' key), only proceed if there is an actual item at the player's feet
        if (isStationaryLoot && newTile !== '✨' && !(typeof ITEM_DATA !== 'undefined' && ITEM_DATA[newTile])) {
            return;
        }

        let inventoryWasUpdated = false;
        let tileData = TILE_DATA[newTile];

        let tileId;
        if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
            tileId = `${newX},${-newY}`;
        } else {
            const mapId = gameState.currentCaveId || gameState.currentCastleId;
            tileId = `${mapId}:${newX},${-newY}`;
        }

        // --- OBELISK PUZZLE LOGIC ---
        if (!isStationaryLoot && tileData && tileData.type === 'obelisk_puzzle') {
            const dir = tileData.direction;
            const requiredOrder = ['north', 'east', 'west', 'south'];
            const currentStep = gameState.player.obeliskProgress.length;

            logMessage(tileData.flavor);

            if (dir === requiredOrder[currentStep]) {
                if (!gameState.player.obeliskProgress.includes(dir)) {
                    gameState.player.obeliskProgress.push(dir);

                    logMessage(`{cyan:The Obelisk hums violently! (${gameState.player.obeliskProgress.length}/4 activated)}`);
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(newX, newY, '#3b82f6', 15);
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();

                    const templateId = `🧩${dir.charAt(0).toLowerCase()}`;
                    const fragmentName = `Tablet of the ${dir.charAt(0).toUpperCase() + dir.slice(1)}`;
                    const fragmentItem = { templateId: templateId, name: fragmentName, type: 'junk', quantity: 1, tile: '🧩', isEquipped: false };

                    if (gameState.player.inventory.length < (typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9)) {
                        gameState.player.inventory.push(fragmentItem);
                        logMessage(`{purple:A stone fragment falls from the obelisk: ${fragmentName}}`);
                    } else {
                        logMessage(`{red:A stone fragment falls from the obelisk, but your inventory is full!}`);
                        chunkManager.setWorldTile(newX, newY, '🧩', 2);
                        gameState.mapDirty = true;
                    }

                    if (typeof triggerDebouncedSave === 'function') triggerDebouncedSave();
                    if (typeof renderInventory === 'function') renderInventory();
                } else {
                    logMessage("This obelisk is already active.");
                }
            } else if (!gameState.player.obeliskProgress.includes(dir)) {
                logMessage("{red:The Obelisk shrieks! A shockwave knocks you back!}");
                logMessage("{red:PUZZLE FAILED. Sequence Reset.}");

                gameState.player.obeliskProgress = [];

                if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(gameState.player.x, gameState.player.y, '#ef4444', 10);

                window.modifyVital('health', -5);
                if (typeof triggerDebouncedSave === 'function') triggerDebouncedSave();
            }
            return;
        }

        if (!isStationaryLoot && tileData && tileData.type === 'spirit_npc') {
            const requiredItem = tileData.requiresItem;
            const hasItem = gameState.player.inventory.some(i => i && i.name === requiredItem);

            if (!hasItem) {
                logMessage(`{gray:${tileData.invisibleMessage || "You walk through a patch of unnaturally cold air."}}`);
                gameState.player.x = newX;
                gameState.player.y = newY;
                gameState.mapDirty = true;
                if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(0.5, 0.1, 400);
                await endPlayerTurn();
                render();
                return;
            }

            const seed = stringToSeed(tileId + gameState.playerTurnCount);
            const random = Alea(seed);
            const msg = tileData.dialogue[Math.floor(random() * tileData.dialogue.length)];

            _hideRiddleInput();
            loreTitle.textContent = tileData.name;
            loreContent.textContent = `The ghostly figure shimmers into view through your lens.\n\n"${msg}"`;
            loreModal.classList.remove('hidden');

            if (_recordLoreDiscovery(tileId)) {
                grantXp(50);
                triggerDebouncedSave();
            }
            return;
        }

        // --- SEALED DOOR LOGIC ---
        if (!isStationaryLoot && tileData && tileData.type === 'sealed_door') {
            const hasKey = gameState.player.inventory.some(i => i && i.name === 'Ancient Key');

            if (hasKey) {
                logMessage("{yellow:You insert the Ancient Key. The massive doors grind open...}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();

                gameState.mapMode = 'dungeon';
                gameState.currentCaveId = 'vault_kings_treasure';
                gameState.currentCaveTheme = 'GOLDEN';
                gameState.overworldExit = { x: gameState.player.x, y: gameState.player.y };

                const vaultMap = chunkManager.generateCave(gameState.currentCaveId);
                let spawnX = Math.floor(vaultMap[0].length / 2);
                let spawnY = Math.floor(vaultMap.length / 2);
                for (let ry = 0; ry < vaultMap.length; ry++) {
                    const rx = vaultMap[ry].indexOf('>');
                    if (rx !== -1) { spawnX = rx; spawnY = ry; break; }
                }
                gameState.player.x = spawnX;
                gameState.player.y = spawnY;

                const baseEnemies = chunkManager.caveEnemies[gameState.currentCaveId] || [];
                gameState.instancedEnemies = JSON.parse(JSON.stringify(baseEnemies));

                updateRegionDisplay();
                gameState.mapDirty = true;
                render();
                syncPlayerState();
                await finalizeMapTransition();
                return;
            } else {
                logMessage("The door is sealed tight. There is a keyhole shaped like four joined stone fragments.");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            }
            return;
        }

        // Overlay Ghost Enemy Sanity Check
        if (!isStationaryLoot && (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld')) {
            const enemyKey = `overworld:${newX},${-newY}`;
            const overlayEnemy = gameState.sharedEnemies[enemyKey];

            if (overlayEnemy) {
                if (ENEMY_DATA[overlayEnemy.tile]) {
                    newTile = overlayEnemy.tile;
                    tileData = TILE_DATA[newTile];
                } else {
                    logMessage("{gray:Dissipating a phantom signal...}");
                    if (typeof EnemyNetworkManager !== 'undefined') {
                        rtdb.ref(EnemyNetworkManager.getPath(newX, newY, enemyKey)).remove();
                    }
                    if (typeof updateSpatialMap === 'function') updateSpatialMap(enemyKey, newX, newY, null, null);
                    delete gameState.sharedEnemies[enemyKey];

                    newTile = chunkManager.getTile(newX, newY);
                    tileData = TILE_DATA[newTile];
                    render();
                }
            }
        }

        // --- COMBAT CHECK ---
        const enemyData = !isStationaryLoot ? ENEMY_DATA[newTile] : null;
        if (enemyData) {
            const hitChance = calculateHitChance(gameState.player, enemyData);

            if (Math.random() > hitChance) {
                logMessage(`You swing at the ${enemyData.name} but miss!`);

                if (typeof ParticleSystem !== 'undefined') {
                    ParticleSystem.createFloatingText(newX, newY, "MISS", "#9ca3af");
                }
                if (typeof AudioSystem !== 'undefined') AudioSystem.playAttack('light');

                await endPlayerTurn();
                return;
            }

            const weaponDamage = gameState.player.equipment.weapon ? (Number(gameState.player.equipment.weapon.damage) || 0) : 0;
            const playerStrength = (Number(gameState.player.strength) || 1) + (Number(gameState.player.strengthBonus) || 0);

            let rawDamage = playerStrength + weaponDamage;
            rawDamage = getPlayerDamageModifier(rawDamage);

            if (gameState.player.stealthTurns > 0) {
                gameState.player.stealthTurns = 0;
                logMessage("{gray:You emerge from the shadows.}");
                if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(gameState.player.x, gameState.player.y, '#374151', 10);
            }

            const critChance = 0.05 + (((Number(gameState.player.luck) || 1) + (Number(gameState.player.luckBonus) || 0)) * 0.005);
            let isCrit = false;

            if (Math.random() < critChance) {
                const mult = (gameState.player.talents && gameState.player.talents.includes('backstab')) ? 3.0 : 1.5;
                rawDamage = Math.floor(rawDamage * mult);
                isCrit = true;
            }

            if (gameState.mapMode === 'dungeon' || gameState.mapMode === 'castle') {
                const enemy = gameState.instancedEnemies.find(e => e && e.health > 0 && e.x === newX && e.y === newY);

                if (enemy) {
                    let playerDamage = Math.max(1, rawDamage - (enemy.defense || 0));

                    if (gameState.player.level < 4 && enemyData.maxHealth <= 10) {
                        const graceFloor = Math.ceil(gameState.player.strength / 2);
                        playerDamage = Math.max(playerDamage, graceFloor);
                    }

                    enemy.health -= playerDamage;

                    const equippedWeapon = gameState.player.equipment.weapon;
                    if (equippedWeapon && equippedWeapon.onHit && Math.random() < equippedWeapon.procChance) {
                        logMessage(`{blue:Your ${equippedWeapon.name} surges with power!}`);
                        const spellId = equippedWeapon.onHit;
                        const spellData = SPELL_DATA[spellId];
                        if (spellData) {
                            const procDmg = (spellData.baseDamage || 4) + (gameState.player.wits * 0.5);
                            await applySpellDamage(newX, newY, procDmg, spellId);
                        }
                    }

                    if (isCrit && typeof AudioSystem !== 'undefined' && typeof AudioSystem.playCrit === 'function') {
                        AudioSystem.playCrit();
                    } else if (typeof AudioSystem !== 'undefined') {
                        AudioSystem.playAttack();
                    }

                    if (isCrit) {
                        logMessage(`{gold:CRITICAL HIT! You strike the ${enemy.name} for ${playerDamage} damage!}`);
                        if (typeof ParticleSystem !== 'undefined') {
                            ParticleSystem.createExplosion(newX, newY, '#facc15');
                            ParticleSystem.createFloatingText(newX, newY, "CRIT!", "#facc15");
                        }
                    } else {
                        logMessage(`You attack the ${enemy.name} for {red:${playerDamage}} damage!`);
                        if (typeof ParticleSystem !== 'undefined') {
                            ParticleSystem.createExplosion(newX, newY, '#ef4444');
                            ParticleSystem.createFloatingText(newX, newY, `-${playerDamage}`, '#fff');
                        }
                    }

                    const weapon = gameState.player.equipment.weapon;
                    if (weapon && weapon.inflicts === 'poison' && (enemy.poisonTurns || 0) <= 0 && Math.random() < (weapon.inflictChance || 0.25)) {
                        logMessage(`{green:Your weapon poisons the ${enemy.name}!}`);
                        enemy.poisonTurns = 3;
                    }

                    if (enemy.health <= 0) {
                        logMessage(`You defeated the ${enemy.name}!`);
                        handleInstancedEnemyDeath(enemy, newX, newY);
                    }

                    await endPlayerTurn();
                    render();
                    return;
                } else {
                    logMessage(`You see the corpse of a ${enemyData.name}.`);
                }
            } else if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                let playerDamage = Math.max(1, rawDamage - (enemyData.defense || 0));

                if (gameState.player.level < 4 && enemyData.maxHealth <= 10) {
                    const graceFloor = Math.ceil(gameState.player.strength / 2);
                    playerDamage = Math.max(playerDamage, graceFloor);
                }

                const enemyId = `overworld:${newX},${-newY}`;
                const liveEnemy = gameState.sharedEnemies[enemyId];
                const targetName = liveEnemy ? liveEnemy.name : enemyData.name;

                if (isCrit && typeof AudioSystem !== 'undefined' && typeof AudioSystem.playCrit === 'function') {
                    AudioSystem.playCrit();
                } else if (typeof AudioSystem !== 'undefined') {
                    AudioSystem.playAttack();
                }

                if (isCrit) {
                    logMessage(`{gold:CRITICAL HIT! You strike the ${targetName} for ${playerDamage} damage!}`);
                    if (typeof ParticleSystem !== 'undefined') {
                        ParticleSystem.createFloatingText(newX, newY, "CRIT!", "#facc15");
                    }
                } else {
                    logMessage(`You attack the ${targetName} for {red:${playerDamage}} damage!`);
                }

                try {
                    const hitSuccess = await handleOverworldCombat(newX, newY, enemyData, newTile, playerDamage);
                    if (hitSuccess === false) {
                        return;
                    }
                } catch (err) {
                    console.error("Combat transaction failed or timed out:", err);
                }

                await endPlayerTurn();
                render();
                return;
            }
        }

        // --- CAMP ENCHANTING ALTAR INTERCEPT ---
        // Prevents walking onto the camp Enchanting Altar ('🔮') from consuming it as a Mana Orb!
        if (!isStationaryLoot && newTile === '🔮' && gameState.mapMode === 'castle' && gameState.currentCastleId === 'player_camp') {
            if (typeof openEnchantingModal === 'function') {
                openEnchantingModal();
            } else {
                logMessage("{purple:The Enchanting Altar hums with dormant arcane power.}");
            }
            return;
        }

        // --- DATA-DRIVEN INTERACTION CHECK ---
        if (!isStationaryLoot && tileData && tileData.eventId && typeof EventManager !== 'undefined') {
            _hideRiddleInput();
            EventManager.startEvent(tileData.eventId, newX, newY);
            await endPlayerTurn();
            return;
        } else if (!isStationaryLoot && tileData && typeof tileData.onInteract === 'function') {
            _hideRiddleInput();
            const updatesToSave = tileData.onInteract(gameState, newX, newY);

            if (updatesToSave !== false) {
                if (updatesToSave && typeof updatesToSave === 'object') {
                    delete updatesToSave.lootedTiles;
                    if (typeof triggerDebouncedSave === 'function') triggerDebouncedSave(updatesToSave);
                    renderStats();
                }
                await endPlayerTurn();
                return;
            }
        }

        // --- ACTIVE INVESTIGATION LOGIC ---
        if (!isStationaryLoot && gameState.activeInvestigation && newX === gameState.activeInvestigation.x && newY === gameState.activeInvestigation.y) {
            if (gameState.activeInvestigation.eventId && typeof EventManager !== 'undefined') {
                _hideRiddleInput();
                EventManager.startEvent(gameState.activeInvestigation.eventId, newX, newY);
                await endPlayerTurn();
                return;
            }
        }

        // --- ACTIVE TREASURE MAP LOGIC ---
        if (!isStationaryLoot && gameState.activeTreasure && newX === gameState.activeTreasure.x && newY === gameState.activeTreasure.y) {
            const hasShovel = gameState.player.inventory.some(i => i && i.name === 'Shovel');

            if (hasShovel) {
                logMessage("{gold:You hit something solid! You unearthed the hidden treasure!}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playLootRare();
                if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(newX, newY, '#facc15', 25);

                const goldFound = 500 + Math.floor(Math.random() * 500);
                gameState.player.coins += goldFound;
                if (typeof window.trackLegitimateGold === 'function') window.trackLegitimateGold(goldFound);
                logMessage(`{yellow:You found ${goldFound} Gold!}`);

                const treasureLoot = ['💎b', '💎r', '👑', '💍', '🏺a', '✨', '✨'];
                const numItems = 2 + Math.floor(Math.random() * 2);

                for (let i = 0; i < numItems; i++) {
                    const itemKey = treasureLoot[Math.floor(Math.random() * treasureLoot.length)];
                    const template = ITEM_DATA[itemKey];
                    const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9;

                    if (template && gameState.player.inventory.length < invCap) {
                        const newItem = typeof window.cloneItemSafely === 'function' ? window.cloneItemSafely(template) : JSON.parse(JSON.stringify(template));
                        newItem.templateId = itemKey;
                        newItem.quantity = 1;
                        newItem.tile = template.tile || itemKey;
                        newItem.isEquipped = false;
                        newItem.effect = template.effect || null;
                        newItem.onHit = template.onHit || null;
                        gameState.player.inventory.push(newItem);
                        logMessage(`{purple:You unearthed a ${template.name}!}`);
                    } else if (template) {
                        logMessage(`{red:You unearthed a ${template.name}, but your pack is full!}`);
                        const dropTile = template.tile || itemKey;
                        if (gameState.mapMode === 'overworld') chunkManager.setWorldTile(newX, newY, dropTile, 24);
                        gameState.mapDirty = true;
                    }
                }

                gameState.activeTreasure = null;
                window.modifyVital('stamina', -2);

                if (typeof triggerDebouncedSave === 'function') triggerDebouncedSave({ activeTreasure: null });
                if (typeof renderInventory === 'function') renderInventory();
                if (typeof renderStats === 'function') renderStats();

                gameState.mapDirty = true;
                render();
                await endPlayerTurn();
                return;
            } else {
                logMessage("{gray:X marks the spot... but you need a Shovel to dig here.}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                return;
            }
        }

        // --- ARCHAEOLOGY LOGIC ---
        if (!isStationaryLoot && newTile === '∴') {
            const hasShovel = gameState.player.inventory.some(i => i && i.name === 'Shovel');

            if (hasShovel) {
                logMessage("You dig into the loose soil...");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playDig(newX);
                if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(newX, newY, '#78350f', 15);

                window.modifyVital('stamina', -2);
                const roll = Math.random();

                if (roll < 0.15) {
                    logMessage("{red:You disturbed a grave! A Skeleton crawls out!}");
                    const baseTerrain = typeof getBaseTerrain === 'function' ? getBaseTerrain(newX, newY) : '.';
                    chunkManager.setWorldTile(newX, newY, baseTerrain);

                    const skelData = ENEMY_DATA['s'];
                    const enemyId = `overworld:${newX},${-newY}`;
                    const scaledStats = getScaledEnemy(skelData, newX, newY);
                    const newSkel = { ...scaledStats, tile: 's', x: newX, y: newY, spawnTime: Date.now() };
                    gameState.sharedEnemies[enemyId] = newSkel;
                    if (typeof updateSpatialMap === 'function') updateSpatialMap(enemyId, null, null, newX, newY);
                    if (typeof EnemyNetworkManager !== 'undefined' && typeof rtdb !== 'undefined') {
                        rtdb.ref(EnemyNetworkManager.getPath(newX, newY, enemyId)).set(newSkel);
                    }

                    gameState.mapDirty = true;
                    render();
                    await endPlayerTurn();
                    return;
                } else if (roll < 0.50) {
                    const artifacts = ['🏺a', '🗿h', '🦴d', 'ancient_coin', 'gold_dust', '💍', '💎b'];
                    const key = artifacts[Math.floor(Math.random() * artifacts.length)];
                    const template = ITEM_DATA[key];
                    const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9;

                    if (template && gameState.player.inventory.length < invCap) {
                        gameState.player.inventory.push({
                            templateId: key,
                            name: template.name,
                            type: template.type,
                            quantity: 1,
                            tile: template.tile || key,
                            isEquipped: false
                        });
                        logMessage(`{purple:You unearthed a ${template.name}!}`);
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playLootRare();
                        grantXp(25);
                    } else if (template) {
                        logMessage(`{red:You unearthed a ${template.name}, but your inventory is full! It drops to the ground.}`);
                        const dropTile = template.tile || key;
                        if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') chunkManager.setWorldTile(newX, newY, dropTile, 24);
                        else if (gameState.mapMode === 'dungeon') chunkManager.caveMaps[gameState.currentCaveId][newY][newX] = dropTile;
                        else chunkManager.castleMaps[gameState.currentCastleId][newY][newX] = dropTile;
                        gameState.mapDirty = true;
                    }
                } else {
                    logMessage("{gray:Just dirt and rocks.}");
                }

                const baseTerrain = typeof getBaseTerrain === 'function' ? getBaseTerrain(newX, newY) : '.';
                chunkManager.setWorldTile(newX, newY, baseTerrain);
                if (typeof triggerDebouncedSave === 'function') triggerDebouncedSave();
                if (typeof renderInventory === 'function') renderInventory();
                gameState.mapDirty = true;
                render();
                await endPlayerTurn();
                return;
            } else {
                logMessage("{gray:The soil is loose here. If only you had a Shovel...}");
            }
        }

        // --- FRIENDLY CASTLE NPCs ---
        if (!isStationaryLoot && gameState.mapMode === 'castle' && gameState.friendlyNpcs) {
            const npc = gameState.friendlyNpcs.find(n => n && n.x === newX && n.y === newY);
            if (npc) {
                const seed = stringToSeed(gameState.playerTurnCount + npc.id);
                const random = Alea(seed);
                const dialogue = npc.dialogue[Math.floor(random() * npc.dialogue.length)];

                _hideRiddleInput();
                loreTitle.textContent = npc.name || "Villager";
                loreContent.textContent = `The ${npc.role} stops to address you.\n\n"${dialogue}"`;
                loreModal.classList.remove('hidden');
                return;
            }
        }

        // --- STATIC NPCs ---
        if (!isStationaryLoot && newTile === 'O') {
            if (_recordLoreDiscovery(tileId)) {
                logMessage("{gold:You listen to the Sage's ramblings. +10 XP}");
                if (typeof grantXp === 'function') grantXp(10);
                triggerDebouncedSave();
            }

            let message = "The Void watches.";
            if (typeof LORE_STONE_MESSAGES !== 'undefined' && LORE_STONE_MESSAGES.length > 0) {
                const seed = stringToSeed(tileId);
                const random = Alea(seed);
                message = LORE_STONE_MESSAGES[Math.floor(random() * LORE_STONE_MESSAGES.length)];
            }

            _hideRiddleInput();
            loreTitle.textContent = "Sage";
            loreContent.innerHTML = `<p class="italic muted-text mb-2">The old Sage is staring at a tapestry, muttering to themself.</p><p class="font-serif leading-relaxed text-blue-500">"...yes, yes... ${message}..."</p>`;
            loreModal.classList.remove('hidden');
            if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
            return;
        }

        if (!isStationaryLoot && newTile === 'T') {
            if (_recordLoreDiscovery(tileId)) {
                if (typeof grantXp === 'function') grantXp(15);
                triggerDebouncedSave();
            }
            if (typeof openSkillTrainerModal === 'function') openSkillTrainerModal();
            return;
        }

        if (!isStationaryLoot && newTile === '🎓') {
            const player = gameState.player;
            const inv = player.inventory;
            player.relicQuestStage = player.relicQuestStage || 0;

            _hideRiddleInput();
            loreTitle.textContent = "Royal Historian";
            let dialogueHtml = "";

            const crownIndex = inv.findIndex(i => i && i.name === 'Shattered Crown');
            if (crownIndex > -1) {
                loreTitle.textContent = "The Historian Gasps";
                loreContent.innerHTML = `
                    <p class="muted-text">The Historian drops his quill when he sees the crown in your bag.</p>
                    <p class="font-serif leading-relaxed">"By the ancestors... that is the diadem of Alaric himself! It is shattered, but I can repair it using my tools."</p>
                    <button id="restoreCrownBtn" class="mt-4 bg-yellow-600 hover:bg-yellow-500 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95 border-b-4 border-yellow-800 active:border-b-0 active:mt-1">Restore the Crown</button>
                `;
                loreModal.classList.remove('hidden');

                setTimeout(() => {
                    const btn = document.getElementById('restoreCrownBtn');
                    if (btn) btn.onclick = () => {
                        const liveIdx = inv.findIndex(i => i && i.name === 'Shattered Crown');
                        if (liveIdx === -1) return;
                        inv.splice(liveIdx, 1);
                        inv.push({
                            templateId: "👑_restored",
                            name: "Crown of the First King",
                            type: "armor",
                            tile: "👑",
                            quantity: 1,
                            defense: 2,
                            slot: "armor",
                            isEquipped: false,
                            statBonuses: { charisma: 10, luck: 5, maxMana: 20 },
                            description: "Restored to its former glory. You act with the authority of the Old World."
                        });

                        logMessage("{gold:The Historian restores the crown. It shines like the sun!}");
                        if (typeof triggerStatAnimation !== 'undefined') triggerStatAnimation(document.getElementById('levelDisplay'), 'stat-pulse-purple');
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playLevelUp();

                        triggerDebouncedSave();
                        if (typeof renderInventory === 'function') renderInventory();
                        loreModal.classList.add('hidden');
                    };
                }, 0);
                return;
            }

            if (player.relicQuestStage === 0) {
                dialogueHtml = `<p class="font-serif leading-relaxed">"Ah, a traveler! I am researching the fall of the Old King. Legend says his power was sealed in three gems."</p><p class="font-serif leading-relaxed mt-2">"Bring me the <b>Sun Shard</b> from the deserts to the south. I will reward you."</p>`;
                player.relicQuestStage = 1;
            } else if (player.relicQuestStage === 1) {
                const hasShardIndex = inv.findIndex(i => i && i.name === 'Sun Shard');
                if (hasShardIndex > -1) {
                    inv.splice(hasShardIndex, 1);
                    player.relicQuestStage = 2;
                    if (typeof grantXp === 'function') grantXp(200);
                    dialogueHtml = `<p class="font-serif leading-relaxed">"Magnificent! It is warm to the touch. Next, seek the <b>Moon Tear</b>. It is said to be lost in the deep swamps."</p>`;
                } else {
                    dialogueHtml = `<p class="font-serif leading-relaxed">"The <b>Sun Shard</b> is hidden in the scorching sands of the Desert. Please hurry."</p>`;
                }
            } else if (player.relicQuestStage === 2) {
                const hasShardIndex = inv.findIndex(i => i && i.name === 'Moon Tear');
                if (hasShardIndex > -1) {
                    inv.splice(hasShardIndex, 1);
                    player.relicQuestStage = 3;
                    if (typeof grantXp === 'function') grantXp(300);
                    dialogueHtml = `<p class="font-serif leading-relaxed">"Incredible. One remains. The <b>Void Crystal</b>. It lies in the highest peaks of the Mountains, guarded by ancient beasts."</p>`;
                } else {
                    dialogueHtml = `<p class="font-serif leading-relaxed">"The <b>Moon Tear</b> is in the Swamp. Beware the poison."</p>`;
                }
            } else if (player.relicQuestStage === 3) {
                const hasShardIndex = inv.findIndex(i => i && i.name === 'Void Crystal');
                if (hasShardIndex > -1) {
                    const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(player) : 9;
                    if (inv.length < invCap) {
                        inv.splice(hasShardIndex, 1);
                        player.relicQuestStage = 4;
                        if (typeof grantXp === 'function') grantXp(500);

                        const reward = typeof window.ITEM_DATA !== 'undefined' ? window.ITEM_DATA['⚡'] : { name: 'Stormbringer', type: 'weapon' };
                        let newWeapon = typeof window.cloneItemSafely === 'function' ? window.cloneItemSafely(reward) : JSON.parse(JSON.stringify(reward));
                        newWeapon.templateId = '⚡';
                        newWeapon.quantity = 1;
                        newWeapon.isEquipped = false;
                        newWeapon.effect = reward.effect || null;
                        newWeapon.onHit = reward.onHit || null;

                        inv.push(newWeapon);
                        dialogueHtml = `<p class="font-serif leading-relaxed">"You have done it! The trinity is restored. As promised, take this... The King's own blade, <b class="text-yellow-500">Stormbringer</b>."</p>`;
                    } else {
                        dialogueHtml = `<p class="font-serif leading-relaxed">"I have your reward, but your pack is full! Make space and return to me."</p>`;
                    }
                } else {
                    dialogueHtml = `<p class="font-serif leading-relaxed">"The <b>Void Crystal</b> is in the Mountains. It is the most dangerous journey."</p>`;
                }
            } else {
                dialogueHtml = `<p class="font-serif leading-relaxed">"The history books will remember your name, hero."</p>`;
            }

            const shardIndex = inv.findIndex(i => i && i.name === 'Memory Shard');
            let tradeHtml = "";

            if (shardIndex > -1) {
                const shardCount = inv[shardIndex].quantity;
                tradeHtml = `
                    <hr class="my-4 border-gray-600">
                    <p class="text-sm italic muted-text">"I see you have found <b class="text-purple-400">${shardCount} Memory Shards</b>. I can trade for them."</p>
                    <button id="tradeShardXP" class="mt-3 bg-purple-600 hover:bg-purple-500 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95 border-b-4 border-purple-800 active:border-b-0 active:mt-1">Trade 1 Shard for 100 XP</button>
                    <button id="tradeShardStat" class="mt-3 bg-yellow-600 hover:bg-yellow-500 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95 border-b-4 border-yellow-800 active:border-b-0 active:mt-1">Trade 3 Shards for Stat Tome</button>
                `;
            }

            loreContent.innerHTML = dialogueHtml + tradeHtml;
            loreModal.classList.remove('hidden');

            if (shardIndex > -1) {
                setTimeout(() => {
                    const btnXP = document.getElementById('tradeShardXP');
                    const btnStat = document.getElementById('tradeShardStat');

                    if (btnXP) {
                        btnXP.onclick = () => {
                            const currentShardIdx = gameState.player.inventory.findIndex(i => i && i.name === 'Memory Shard');
                            if (currentShardIdx > -1) {
                                gameState.player.inventory[currentShardIdx].quantity--;
                                if (gameState.player.inventory[currentShardIdx].quantity <= 0) gameState.player.inventory.splice(currentShardIdx, 1);

                                if (typeof grantXp === 'function') grantXp(100);
                                logMessage("{purple:The Historian shares ancient secrets with you.}");
                                if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();
                                loreModal.classList.add('hidden');
                                triggerDebouncedSave();
                                if (typeof renderInventory === 'function') renderInventory();
                            }
                        };
                    }

                    if (btnStat) {
                        btnStat.onclick = () => {
                            const currentShardIdx = gameState.player.inventory.findIndex(i => i && i.name === 'Memory Shard');
                            if (currentShardIdx > -1 && gameState.player.inventory[currentShardIdx].quantity >= 3) {
                                const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9;
                                const freesSlot = (gameState.player.inventory[currentShardIdx].quantity === 3) ? 1 : 0;

                                if (gameState.player.inventory.length - freesSlot < invCap) {
                                    gameState.player.inventory[currentShardIdx].quantity -= 3;
                                    if (gameState.player.inventory[currentShardIdx].quantity <= 0) gameState.player.inventory.splice(currentShardIdx, 1);

                                    const stats = ['strength', 'wits', 'constitution', 'dexterity', 'luck'];
                                    const rndStat = stats[Math.floor(Math.random() * stats.length)];
                                    const tomeItem = {
                                        templateId: '💪',
                                        name: `Tome of ${rndStat.charAt(0).toUpperCase() + rndStat.slice(1)}`,
                                        type: 'tome',
                                        quantity: 1,
                                        tile: '📖',
                                        stat: rndStat,
                                        isEquipped: false
                                    };
                                    gameState.player.inventory.push(tomeItem);
                                    logMessage(`{gold:Received ${tomeItem.name}!}`);
                                    if (typeof AudioSystem !== 'undefined') AudioSystem.playLootRare();
                                } else {
                                    logMessage("{red:Inventory full! Make space first.}");
                                    if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                                }

                                loreModal.classList.add('hidden');
                                triggerDebouncedSave();
                                if (typeof renderInventory === 'function') renderInventory();
                            } else {
                                logMessage("{gray:Not enough shards.}");
                            }
                        };
                    }
                }, 0);
            }

            triggerDebouncedSave();
            if (typeof renderInventory === 'function') renderInventory();
            return;
        }

        if (!isStationaryLoot && newTile === '👻') {
            const echoes = [
                "I saw the King... his eyes were black as the void.",
                "We sealed the doors, but the shadows came through the walls.",
                "The mages promised power. They only brought ruin.",
                "My sword passed right through them. We never stood a chance.",
                "Run... while you still can."
            ];
            const msg = echoes[Math.floor(Math.random() * echoes.length)];

            logMessage(`{gray:The ghost whispers: "${msg}"}`);
            logMessage("{purple:It fades away, leaving a Memory Shard.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(0.5, 0.1, 400);

            const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9;
            const existingShard = gameState.player.inventory.find(i => i && i.name === 'Memory Shard' && !i.isEquipped);

            if (existingShard) {
                existingShard.quantity++;
            } else if (gameState.player.inventory.length < invCap) {
                gameState.player.inventory.push({
                    templateId: '👻s',
                    name: 'Memory Shard',
                    type: 'junk',
                    quantity: 1,
                    tile: '👻',
                    isEquipped: false
                });
            } else {
                logMessage("{red:Your inventory is full, the shard falls to the ground.}");
            }

            chunkManager.setWorldTile(newX, newY, '.');
            triggerDebouncedSave();
            if (typeof renderInventory === 'function') renderInventory();
            return;
        }

        if (!isStationaryLoot && newTile === '?') {
            if (gameState.lootedTiles.has(tileId)) {
                logMessage("{gray:The statue stands silent. Its riddle is solved.}");
                return;
            }

            const seed = stringToSeed(tileId);
            const riddleIndex = Math.abs(seed) % RIDDLE_DATA.length;
            const riddle = RIDDLE_DATA[riddleIndex];

            loreTitle.textContent = "The Whispering Statue";
            loreContent.textContent = `A voice echoes in your mind:\n\n"${riddle.question}"`;

            const riddleContainer = document.getElementById('riddleContainer');
            const riddleInput = document.getElementById('riddleInput');
            const submitBtn = document.getElementById('submitRiddle');

            if (riddleContainer) riddleContainer.classList.remove('hidden');
            if (riddleInput) riddleInput.value = '';
            loreModal.classList.remove('hidden');

            if (submitBtn) {
                submitBtn.onclick = () => {
                    const answer = riddleInput.value.toLowerCase().trim();
                    if (riddle.answers.includes(answer)) {
                        logMessage(`{green:${riddle.message}}`);
                        gameState.player[riddle.reward]++;
                        if (typeof recalculateDerivedStats === 'function') recalculateDerivedStats();
                        if (typeof statDisplays !== 'undefined' && statDisplays[riddle.reward]) {
                            triggerStatAnimation(statDisplays[riddle.reward], 'stat-pulse-green');
                        }
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();

                        gameState.lootedTiles.add(tileId);
                        triggerDebouncedSave();

                        _hideRiddleInput();
                        loreModal.classList.add('hidden');
                        renderStats();
                    } else {
                        logMessage("{red:The statue remains silent. That is not the answer.}");
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                        _hideRiddleInput();
                        loreModal.classList.add('hidden');

                        window.modifyVital('health', -2);
                        renderStats();

                        if (gameState.player.health <= 0) {
                            if (typeof syncPlayerState === 'function') syncPlayerState();
                            return;
                        }
                    }
                };
            }
            return;
        }

        if (!isStationaryLoot && newTile === '¥') {
            const shopId = `trader_${newX}_${newY}`;

            if (!gameState.shopStates) gameState.shopStates = {};
            if (!gameState.shopStates[shopId]) {
                gameState.shopStates[shopId] = JSON.parse(JSON.stringify(TRADER_INVENTORY));
            }

            activeShopInventory = gameState.shopStates[shopId];

            logMessage("You meet a Wandering Trader. 'Rare goods, for a price...'");
            if (typeof renderShop === 'function') renderShop();
            shopModal.classList.remove('hidden');
            return;
        }

        // --- DUNGEON WALL CHECK ---
        if (!isStationaryLoot && gameState.mapMode === 'dungeon') {
            const theme = CAVE_THEMES[gameState.currentCaveTheme];
            const secretWallTile = theme ? theme.secretWall : null;
            const phaseWallTile = theme ? theme.phaseWall : null;

            if (secretWallTile && newTile === secretWallTile) {
                logMessage("{cyan:The wall sounds hollow... You break through!}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();
                if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(newX, newY, '#9ca3af', 10);

                chunkManager.caveMaps[gameState.currentCaveId][newY][newX] = theme.floor;
                grantXp(15);
                gameState.mapDirty = true;
                render();
                return;
            }
            if (phaseWallTile && newTile === phaseWallTile) {
                logMessage("{purple:You step into the wall... and pass right through it like smoke.}");
                if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(newX, newY, '#a855f7', 15);
            } else if (theme && (newTile === theme.wall || newTile === ' ')) {
                logMessage("{gray:The wall is solid.}");
                return;
            }
        }

        // --- CASTLE WALL CHECK ---
        if (!isStationaryLoot && gameState.mapMode === 'castle' && (newTile === '▓' || newTile === '▒' || newTile === ' ')) {
            logMessage("{gray:You bump into the castle wall.}");
            return;
        }

        if (!isStationaryLoot && tileData && tileData.type === 'shrine') {
            const player = gameState.player;

            if (gameState.lootedTiles.has(tileId)) {
                logMessage("{gray:The shrine's power is spent.}");
                return;
            }

            _hideRiddleInput();
            loreTitle.textContent = "An Ancient Shrine";
            loreContent.innerHTML = `
                <p>The shrine hums with a faint energy. You feel you can ask for one boon.</p>
                <button id="shrineStr" class="mt-4 bg-green-500 hover:bg-green-600 text-white font-bold py-2 px-4 rounded w-full shadow-md">Pray for Strength (+5 Str for 500 turns)</button>
                <button id="shrineWits" class="mt-2 bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded w-full shadow-md">Pray for Wits (+5 Wits for 500 turns)</button>
            `;
            loreModal.classList.remove('hidden');

            const strBtn = document.getElementById('shrineStr');
            const witsBtn = document.getElementById('shrineWits');

            if (strBtn) {
                strBtn.addEventListener('click', () => {
                    logMessage("{green:You pray for Strength. You feel a surge of power that will last for days!}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(gameState.player.x, gameState.player.y, '#facc15', 30);

                    player.strengthBonus = Math.max(player.strengthBonus || 0, 5);
                    player.strengthBonusTurns = Math.max(player.strengthBonusTurns || 0, 500);
                    gameState.lootedTiles.add(tileId);
                    triggerDebouncedSave();
                    if (typeof renderEquipment === 'function') renderEquipment();
                    loreModal.classList.add('hidden');
                }, { once: true });
            }

            if (witsBtn) {
                witsBtn.addEventListener('click', () => {
                    logMessage("{blue:You pray for Wits. Your mind expands with ancient knowledge!}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(gameState.player.x, gameState.player.y, '#facc15', 30);

                    player.witsBonus = Math.max(player.witsBonus || 0, 5);
                    player.witsBonusTurns = Math.max(player.witsBonusTurns || 0, 500);
                    gameState.lootedTiles.add(tileId);
                    triggerDebouncedSave();
                    renderStats();
                    loreModal.classList.add('hidden');
                }, { once: true });
            }
            return;
        }

        if (!isStationaryLoot && newTile === '⛲') {
            if (gameState.player.coins >= 50) {
                logMessage("You toss 50 gold into the well...");
                gameState.player.coins -= 50;

                if (typeof AudioSystem !== 'undefined') AudioSystem.playCoin();
                setTimeout(() => { if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(0.2, 0.05, 500); }, 300);

                const roll = Math.random();
                if (roll < 0.05) {
                    if (Math.random() > 0.5) {
                        gameState.player.bonusMaxHealth = (gameState.player.bonusMaxHealth || 0) + 1;
                        if (typeof recalculateDerivedStats === 'function') recalculateDerivedStats();
                        logMessage("{green:Permanent Effect: +1 Max HP!}");
                        window.modifyVital('health', gameState.player.maxHealth);
                    } else {
                        gameState.player.bonusMaxMana = (gameState.player.bonusMaxMana || 0) + 1;
                        if (typeof recalculateDerivedStats === 'function') recalculateDerivedStats();
                        logMessage("{blue:Permanent Effect: +1 Max Mana!}");
                        window.modifyVital('mana', gameState.player.maxMana);
                    }
                } else if (roll < 0.35) {
                    logMessage("{green:...and receive a Healing Potion!}");

                    const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9;
                    const existingPot = gameState.player.inventory.find(i => i && i.name === 'Healing Potion' && !i.isEquipped);
                    if (existingPot) {
                        existingPot.quantity++;
                    } else if (gameState.player.inventory.length < invCap) {
                        gameState.player.inventory.push({
                            templateId: '♥',
                            name: 'Healing Potion',
                            type: 'consumable',
                            quantity: 1,
                            tile: '♥',
                            effect: ITEM_DATA['♥'].effect,
                            isEquipped: false
                        });
                    } else {
                        logMessage("{red:But your inventory is full! The potion drops to the ground.}");
                        if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') chunkManager.setWorldTile(gameState.player.x, gameState.player.y, '♥', 24);
                        else if (gameState.mapMode === 'dungeon') chunkManager.caveMaps[gameState.currentCaveId][gameState.player.y][gameState.player.x] = '♥';
                        else chunkManager.castleMaps[gameState.currentCastleId][gameState.player.y][gameState.player.x] = '♥';
                        gameState.mapDirty = true;
                    }
                } else if (roll < 0.7) {
                    logMessage("{cyan:...and feel refreshed! (Full Heal)}");
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(gameState.player.x, gameState.player.y, '#22c55e', 15);
                    window.modifyVital('health', gameState.player.maxHealth);
                    window.modifyVital('mana', gameState.player.maxMana);
                } else {
                    logMessage("{gray:...splash. Nothing happens.}");
                }
                triggerDebouncedSave();
                renderStats();
                if (typeof renderInventory === 'function') renderInventory();
            } else {
                logMessage("{red:You need 50 gold to make a wish.}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            }
            return;
        }

        // --- VOID RIFT AUTO-TELEPORT ---
        if (!isStationaryLoot && newTile === 'Ω') {
            const keyIndex = gameState.player.inventory.findIndex(i => i && i.name === 'Void Key');

            if (keyIndex > -1) {
                logMessage("{purple:The Void Key resonates! Reality tears open and pulls you inside!}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();
                if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(newX, newY, '#a855f7', 30);

                gameState.player.inventory[keyIndex].quantity--;
                if (gameState.player.inventory[keyIndex].quantity <= 0) {
                    gameState.player.inventory.splice(keyIndex, 1);
                }

                gameState.mapMode = 'dungeon';
                gameState.currentCaveId = `void_${newX}_${newY}`;
                gameState.overworldExit = { x: gameState.player.x, y: gameState.player.y };

                const voidMap = chunkManager.generateCave(gameState.currentCaveId);
                gameState.currentCaveTheme = 'VOID';

                for (let y = 0; y < voidMap.length; y++) {
                    const x = voidMap[y].indexOf('>');
                    if (x !== -1) { gameState.player.x = x; gameState.player.y = y; break; }
                }

                const baseEnemies = chunkManager.caveEnemies[gameState.currentCaveId] || [];
                gameState.instancedEnemies = JSON.parse(JSON.stringify(baseEnemies));

                updateRegionDisplay();
                gameState.mapDirty = true;
                render();
                syncPlayerState();
                await finalizeMapTransition();
                return;
            } else {
                logMessage("{gray:A tear in reality. It is unstable.}");
                logMessage("{red:You need a Void Key to stabilize the passage.}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                return;
            }
        }

        if (!isStationaryLoot && newTile === '🌵') {
            logMessage("{orange:Ouch! The thorns prick you, but you grab a fruit.}");
            gameState.screenShake = 10;
            if (typeof AudioSystem !== 'undefined') AudioSystem.playAttack('pierce');
            window.modifyVital('health', -1);

            if (gameState.player.health <= 0) return;

            const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9;
            const existingFruit = gameState.player.inventory.find(i => i && i.name === 'Cactus Fruit' && !i.isEquipped);

            if (existingFruit) {
                existingFruit.quantity++;
                chunkManager.setWorldTile(newX, newY, 'D');
            } else if (gameState.player.inventory.length < invCap) {
                gameState.player.inventory.push({
                    templateId: '🍐',
                    name: 'Cactus Fruit',
                    type: 'consumable',
                    quantity: 1,
                    tile: '🍐',
                    effect: ITEM_DATA['🍐'].effect,
                    isEquipped: false
                });
                chunkManager.setWorldTile(newX, newY, 'D');
            } else {
                logMessage("{red:Inventory full! You drop the fruit.}");
            }
            triggerDebouncedSave();
            if (typeof renderInventory === 'function') renderInventory();
            gameState.mapDirty = true;
            render();
            return;
        } else if (!isStationaryLoot && tileData && tileData.type === 'loot_chest') {
            if (gameState.lootedTiles.has(tileId)) {
                logMessage("{gray:The chest is empty.}");
                return;
            }

            const claimed = await claimWorldTile(newX, newY, newTile);

            if (!claimed) {
                logMessage("{gray:The chest has already been looted.}");
                if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                    chunkManager.setWorldTile(newX, newY, typeof getBaseTerrain === 'function' ? getBaseTerrain(newX, newY) : '.');
                }
                gameState.mapDirty = true;
                render();
                return;
            }

            // --- MIMIC CHECK (Instantiates a real enemy entity!) ---
            if (Math.random() < 0.10) {
                logMessage("{red:The chest lurches open... It has teeth! IT'S A MIMIC!}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playAttack('heavy');

                const mimicData = ENEMY_DATA['M'] || { name: 'Mimic', maxHealth: 20, attack: 6, defense: 2, xp: 50, loot: '💍' };

                if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                    const baseTerrain = typeof getBaseTerrain === 'function' ? getBaseTerrain(newX, newY) : '.';
                    chunkManager.setWorldTile(newX, newY, baseTerrain);

                    const enemyId = `overworld:${newX},${-newY}`;
                    const scaledStats = typeof getScaledEnemy === 'function' ? getScaledEnemy(mimicData, newX, newY) : mimicData;
                    const newMimic = { ...scaledStats, tile: 'M', x: newX, y: newY, spawnTime: Date.now() };
                    gameState.sharedEnemies[enemyId] = newMimic;
                    if (typeof updateSpatialMap === 'function') updateSpatialMap(enemyId, null, null, newX, newY);
                    if (typeof EnemyNetworkManager !== 'undefined' && typeof rtdb !== 'undefined') {
                        rtdb.ref(EnemyNetworkManager.getPath(newX, newY, enemyId)).set(newMimic);
                    }
                } else {
                    const scaledStats = typeof getScaledEnemy === 'function' ? getScaledEnemy(mimicData, newX, newY) : mimicData;
                    const mId = `${gameState.currentCaveId || gameState.currentCastleId}:mimic_${Date.now()}`;
                    const instMimic = typeof chunkManager._createInstancedEnemy === 'function'
                        ? chunkManager._createInstancedEnemy(mId, newX, newY, 'M', scaledStats, mimicData)
                        : { id: mId, x: newX, y: newY, tile: 'M', name: scaledStats.name, health: scaledStats.maxHealth, maxHealth: scaledStats.maxHealth, attack: scaledStats.attack, defense: scaledStats.defense || 2, xp: scaledStats.xp || 50, loot: '💍' };

                    gameState.instancedEnemies.push(instMimic);
                    if (gameState.mapMode === 'dungeon') chunkManager.caveMaps[gameState.currentCaveId][newY][newX] = 'M';
                    else chunkManager.castleMaps[gameState.currentCastleId][newY][newX] = 'M';
                }

                gameState.lootedTiles.add(tileId);
                gameState.screenShake = 15;
                logMessage("The Mimic bites you for 3 damage!");
                window.modifyVital('health', -3);

                if (gameState.player.health <= 0) return;

                gameState.mapDirty = true;
                await endPlayerTurn();
                render();
                return;
            }

            logMessage("You pry open the chest...");
            const goldAmount = 50 + Math.floor(Math.random() * 50);
            gameState.player.coins += goldAmount;
            if (typeof window.trackLegitimateGold === 'function') window.trackLegitimateGold(goldAmount);
            logMessage(`{gold:You found ${goldAmount} Gold!}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playCoin();

            const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9;
            const existingElixir = gameState.player.inventory.find(i => i && i.name === 'Elixir of Life' && !i.isEquipped);

            if (existingElixir) {
                existingElixir.quantity++;
                logMessage("{purple:You found an Elixir of Life!}");
            } else if (gameState.player.inventory.length < invCap) {
                gameState.player.inventory.push({
                    templateId: '🍷',
                    name: 'Elixir of Life',
                    type: 'consumable',
                    quantity: 1,
                    tile: '🍷',
                    effect: ITEM_DATA['🍷'].effect,
                    isEquipped: false
                });
                logMessage("{purple:You found an Elixir of Life!}");
            }

            // Clear the chest tile properly in ALL map modes (Fixes infinite dungeon chest exploit!)
            gameState.lootedTiles.add(tileId);
            if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                chunkManager.setWorldTile(newX, newY, typeof getBaseTerrain === 'function' ? getBaseTerrain(newX, newY) : '.');
            } else if (gameState.mapMode === 'dungeon') {
                const theme = typeof CAVE_THEMES !== 'undefined' ? CAVE_THEMES[gameState.currentCaveTheme] : null;
                chunkManager.caveMaps[gameState.currentCaveId][newY][newX] = theme ? theme.floor : '.';
            } else if (gameState.mapMode === 'castle') {
                chunkManager.castleMaps[gameState.currentCastleId][newY][newX] = '.';
            }

            gameState.mapDirty = true;
            triggerDebouncedSave();
            if (typeof renderInventory === 'function') renderInventory();
            if (typeof renderStats === 'function') renderStats();
            render();
            return;
        } else if (!isStationaryLoot && newTile === '✴') {
            const player = gameState.player;

            if (gameState.lootedTiles.has(tileId)) {
                logMessage("{gray:You step over a disarmed trap.}");
            } else {
                const avoidChance = Math.min(0.75, ((Number(player.dexterity) || 1) + (Number(player.dexterityBonus) || 0)) * 0.01);
                if (Math.random() < avoidChance) {
                    logMessage("{green:You spot a spike trap and deftly avoid it, disarming it!}");
                    gameState.lootedTiles.add(tileId);
                    triggerDebouncedSave();
                    return;
                } else {
                    logMessage("{red:You step right on a spike trap! Ouch!}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playAttack('pierce');
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(newX, newY, "TRAP!", "#ef4444");

                    const trapDamage = 3;
                    gameState.screenShake = 10;
                    gameState.lootedTiles.add(tileId);
                    window.modifyVital('health', -trapDamage);

                    if (player.health <= 0) return;
                }
            }
        }

        // Calculate base stamina cost
        let moveCost = isStationaryLoot ? 0 : ((typeof TERRAIN_COST !== 'undefined' && TERRAIN_COST[newTile] !== undefined) ? TERRAIN_COST[newTile] : 1);

        // --- MOUNT EXPANSION: STAMINA & SIEGE PERKS ---
        if (!isStationaryLoot && gameState.player.isMounted && gameState.player.companion) {
            moveCost = 0;

            const mountTile = gameState.player.companion.tile;
            if (['Ø', '🦖', '🧌', '🐲'].includes(mountTile)) {
                if (newTile === '🏚' || newTile === '🏚️' || newTile === '🌳' || newTile === '🕸') {
                    logMessage(`{orange:Your ${gameState.player.companion.name} SMASHES through the obstacle!}`);
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playHit();
                    if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(newX, newY, '#d4d4d8', 15);

                    let floorTile = '.';
                    if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                        floorTile = null;
                    } else if (gameState.mapMode === 'dungeon') {
                        const theme = typeof CAVE_THEMES !== 'undefined' ? CAVE_THEMES[gameState.currentCaveTheme] : null;
                        floorTile = theme ? theme.floor : '.';
                    }

                    if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') chunkManager.setWorldTile(newX, newY, floorTile);
                    else if (gameState.mapMode === 'dungeon') chunkManager.caveMaps[gameState.currentCaveId][newY][newX] = floorTile;
                    else if (gameState.mapMode === 'castle') chunkManager.castleMaps[gameState.currentCastleId][newY][newX] = floorTile;

                    newTile = floorTile !== null ? floorTile : (typeof getBaseTerrain === 'function' ? getBaseTerrain(newX, newY) : '.');
                    tileData = null;
                    gameState.mapDirty = true;
                }
            }
        }

        if ((newTile === '~' || newTile === '≈') && gameState.player.waterBreathingTurns > 0) {
            moveCost = 0;
        }

        if (newTile === 'F' && gameState.player.talents && gameState.player.talents.includes('pathfinder')) {
            moveCost = 0;
            if (Math.random() < 0.05) logMessage("{green:You move swiftly through the trees.}");
        }

        if (['⛰', '🏰', 'V', '♛', '🛕', '🌋', '🕳️'].includes(newTile)) {
            moveCost = 0;
        }

        let weatherMovePenalty = 0;
        if (
            !isStationaryLoot &&
            gameState.mapMode === 'overworld' &&
            !gameState.player.isMounted &&
            !gameState.player.isSailing &&
            (gameState.weather === 'storm' || gameState.weather === 'snow') &&
            (gameState.player.weatherIntensity || 0) >= 0.5
        ) {
            const inv = gameState.player.inventory || [];
            const acc = gameState.player.equipment && gameState.player.equipment.accessory;
            const hasWarmth = gameState.weather === 'snow' && (
                gameState.player.fireResistTurns > 0 ||
                inv.some(i => i && (i.name === 'Torch' || i.name === 'Ever-Burning Candle')) ||
                (acc && (acc.templateId === '💍s' || acc.name === 'Amulet of Seasons'))
            );
            // Headwinds & snowdrifts tire stamina every 4th step instead of every step,
            // and never bleed straight into Health on flat zero-cost terrain.
            if (!hasWarmth && ((gameState.player.metrics?.stepsTaken || gameState.playerTurnCount || 0) % 4 === 3)) {
                weatherMovePenalty = 1;
            }
        }

        let isDisembarking = false;
        let isShipDisembarking = false;

        const walkableLandTiles = ['.', 'F', 'd', 'D', 'V', '🏰', '⛰', '🕍'];

        if (!isStationaryLoot && gameState.player.isBoating) {
            if (newTile === '~') {
                logMessage("{red:The canoe cannot survive the deep ocean waves! Turn back!}");
                return;
            } else if (newTile === '≈') {
                moveCost = 1;
            } else if (walkableLandTiles.includes(newTile)) {
                isDisembarking = true;
            } else {
                logMessage("{gray:You can't beach the canoe here.}");
                return;
            }
        } else if (!isStationaryLoot && gameState.player.isSailing) {
            if (newTile === '~' || newTile === '≈') {
                moveCost = 0;
            } else if (walkableLandTiles.includes(newTile)) {
                isShipDisembarking = true;
            } else {
                logMessage("{gray:You can't dock the ship here.}");
                return;
            }
        } else if (!isStationaryLoot) {
            if (gameState.mapMode === 'overworld') {
                const playerInventory = gameState.player.inventory;
                if (newTile === 'F' && playerInventory.some(item => item && item.name === 'Machete')) {
                    moveCost = 0;
                }
                if (newTile === '^' && playerInventory.some(item => item && item.name === 'Climbing Tools')) {
                    moveCost = Math.max(1, moveCost - 1);
                }
            }

            if (moveCost === Infinity) {
                if (newTile === '^' && gameState.mapMode === 'overworld') {
                    const seed = stringToSeed(WORLD_SEED + ':' + tileId);
                    const random = Alea(seed);

                    if (random() < 0.05) {
                        if (_recordLoreDiscovery(`cave_discovery_${tileId}`)) {
                            logMessage("{gold:You push against the rock... and it gives way! You've found a hidden passage! (+50 XP)}");
                            grantXp(50);
                        } else {
                            logMessage("{gray:You clear away the rubble, reopening the hidden passage.}");
                        }

                        chunkManager.setWorldTile(newX, newY, '⛰', 24);

                        gameState.mapMode = 'dungeon';
                        gameState.currentCaveId = `cave_${newX}_${newY}`;
                        gameState.overworldExit = { x: gameState.player.x, y: gameState.player.y };

                        const caveMap = chunkManager.generateCave(gameState.currentCaveId);
                        gameState.currentCaveTheme = chunkManager.caveThemes[gameState.currentCaveId];

                        for (let y = 0; y < caveMap.length; y++) {
                            const x = caveMap[y].indexOf('>');
                            if (x !== -1) {
                                gameState.player.x = x;
                                gameState.player.y = y;
                                break;
                            }
                        }

                        const baseEnemies = chunkManager.caveEnemies[gameState.currentCaveId] || [];
                        gameState.instancedEnemies = JSON.parse(JSON.stringify(baseEnemies));

                        logMessage("You enter the " + (CAVE_THEMES[gameState.currentCaveTheme]?.name || 'cave') + "...");
                        updateRegionDisplay();
                        gameState.mapDirty = true;
                        render();
                        syncPlayerState();
                        await finalizeMapTransition();
                        return;
                    }
                }
                logMessage("{gray:That way is blocked.}");
                return;
            }
        }

        if (isDisembarking) {
            gameState.player.isBoating = false;
            logMessage("{gray:You beach the canoe and step onto the shore.}");

            if (gameState.mapMode === 'overworld') chunkManager.setWorldTile(prevX, prevY, 'c');
            else if (gameState.mapMode === 'dungeon') chunkManager.caveMaps[gameState.currentCaveId][prevY][prevX] = 'c';
            else chunkManager.castleMaps[gameState.currentCastleId][prevY][prevX] = 'c';

            triggerDebouncedSave({ isBoating: false });
        }

        if (isShipDisembarking) {
            gameState.player.isSailing = false;
            logMessage("{gray:You drop anchor and step ashore.}");

            if (gameState.mapMode === 'overworld') chunkManager.setWorldTile(prevX, prevY, '⛵');
            else if (gameState.mapMode === 'dungeon') chunkManager.caveMaps[gameState.currentCaveId][prevY][prevX] = '⛵';
            else chunkManager.castleMaps[gameState.currentCastleId][prevY][prevX] = '⛵';

            triggerDebouncedSave({ isSailing: false });
        }

        // --- DOOR LOGIC ---
        if (!isStationaryLoot && newTile === '+') {
            logMessage("{gray:You open the door.}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();
            if (gameState.mapMode === 'overworld') chunkManager.setWorldTile(newX, newY, '/');
            else if (gameState.mapMode === 'dungeon') chunkManager.caveMaps[gameState.currentCaveId][newY][newX] = '/';
            else if (gameState.mapMode === 'castle') chunkManager.castleMaps[gameState.currentCastleId][newY][newX] = '/';
            gameState.mapDirty = true;
            render();
            return;
        }

        // --- STAIRS LOGIC (Z-AXIS) ---
        if (!isStationaryLoot && newTile === '<' && gameState.mapMode === 'dungeon') {
            const parts = gameState.currentCaveId.split('_');
            let currentZ = 1;
            let baseId = gameState.currentCaveId;

            if (gameState.currentCaveId.startsWith('cave_spire_') && parts.length >= 4 && !isNaN(parseInt(parts[3], 10))) {
                currentZ = parseInt(parts[3], 10);
                baseId = 'cave_spire_0';
            } else if (parts.length >= 4 &&
                !isNaN(parseInt(parts[parts.length - 1], 10)) &&
                !isNaN(parseInt(parts[parts.length - 2], 10)) &&
                !isNaN(parseInt(parts[parts.length - 3], 10))) {
                currentZ = parseInt(parts.pop(), 10);
                baseId = parts.join('_');
            }

            const nextZ = currentZ + 1;
            const nextCaveId = `${baseId}_${nextZ}`;

            logMessage(`{purple:You descend deeper into the darkness... (Floor ${nextZ})}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();
            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(newX, newY, '#a855f7', 20);

            if (gameState.player.metrics) {
                gameState.player.metrics.deepestFloor = Math.max(gameState.player.metrics.deepestFloor || 1, nextZ);
            }

            gameState.currentCaveId = nextCaveId;
            const caveMap = chunkManager.generateCave(gameState.currentCaveId);
            gameState.currentCaveTheme = chunkManager.caveThemes[gameState.currentCaveId];

            for (let y = 0; y < caveMap.length; y++) {
                const x = caveMap[y].indexOf('>');
                if (x !== -1) {
                    gameState.player.x = x;
                    gameState.player.y = y;
                    break;
                }
            }

            const baseEnemies = chunkManager.caveEnemies[gameState.currentCaveId] || [];
            gameState.instancedEnemies = JSON.parse(JSON.stringify(baseEnemies));

            gameState.mapDirty = true;
            updateRegionDisplay();
            render();
            syncPlayerState();
            await finalizeMapTransition();
            return;
        }

        // --- STASH LOGIC ---
        if (!isStationaryLoot && newTile === '☒') {
            logMessage("{gray:You open your Stash Box.}");
            if (typeof openStashModal === 'function') openStashModal();
            return;
        }

        // --- SPECIAL TILES ---
        if (!isStationaryLoot && tileData) {
            if (tileData.type === 'forage') {
                if (gameState.lootedTiles.has(tileId)) {
                    logMessage("{gray:The herbs here have already been harvested.}");
                } else {
                    const claimed = await claimWorldTile(newX, newY, newTile);
                    if (claimed) {
                        const herbName = tileData.item || 'Medicinal Herb';
                        const hasSurv = gameState.player.talents && gameState.player.talents.includes('survivalist');
                        const yieldQty = hasSurv ? 2 : 1;
                        const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9;
                        const existingHerb = gameState.player.inventory.find(i => i && i.name === herbName && !i.isEquipped);

                        if (existingHerb) {
                            existingHerb.quantity += yieldQty;
                            logMessage(`{green:You forage ${yieldQty}x ${herbName}.}`);
                            inventoryWasUpdated = true;
                        } else if (gameState.player.inventory.length < invCap) {
                            gameState.player.inventory.push({
                                templateId: '🌿',
                                name: herbName,
                                type: 'ingredient',
                                quantity: yieldQty,
                                tile: '🌿',
                                isEquipped: false
                            });
                            logMessage(`{green:You forage ${yieldQty}x ${herbName}.}`);
                            inventoryWasUpdated = true;
                        } else {
                            logMessage(`{red:You spot ${herbName}, but your inventory is full!}`);
                            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                        }

                        if (inventoryWasUpdated) {
                            gameState.lootedTiles.add(tileId);
                            if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();
                            if (typeof ParticleSystem !== 'undefined') ParticleSystem.createFloatingText(newX, newY, `+${yieldQty} 🌿`, '#4ade80');
                            if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                                chunkManager.setWorldTile(newX, newY, typeof getBaseTerrain === 'function' ? getBaseTerrain(newX, newY) : '.');
                            } else if (gameState.mapMode === 'dungeon') {
                                const theme = CAVE_THEMES[gameState.currentCaveTheme] || { floor: '.' };
                                chunkManager.caveMaps[gameState.currentCaveId][newY][newX] = theme.floor;
                            } else if (gameState.mapMode === 'castle') {
                                chunkManager.castleMaps[gameState.currentCastleId][newY][newX] = '.';
                            }
                            gameState.mapDirty = true;
                        }
                    }
                }
            }

            if (tileData.type === 'journal') {
                if (typeof grantLoreDiscovery === 'function') grantLoreDiscovery(tileId, newTile);

                _hideRiddleInput();
                loreTitle.textContent = tileData.title;
                loreContent.textContent = tileData.content;
                loreModal.classList.remove('hidden');
                return;
            }

            if (tileData.type === 'ambush_camp') {
                logMessage("{red:AMBUSH!} " + tileData.flavor);
                gameState.screenShake = 15;
                if (typeof AudioSystem !== 'undefined') AudioSystem.playHit();

                const spawnSpots = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
                const enemiesToSpawn = ['b', 'b', 'b', 'C'];

                for (let i = 0; i < 4; i++) {
                    const ex = newX + spawnSpots[i][0];
                    const ey = newY + spawnSpots[i][1];

                    const t = chunkManager.getTile(ex, ey);
                    if (['.', 'F', 'd', 'D'].includes(t)) {
                        const eType = enemiesToSpawn[i];
                        const eData = ENEMY_DATA[eType];
                        const enemyId = `overworld:${ex},${-ey}`;

                        const scaledStats = typeof getScaledEnemy === 'function' ? getScaledEnemy(eData, ex, ey) : eData;
                        const newEnemy = { ...scaledStats, tile: eType, x: ex, y: ey, spawnTime: Date.now() };
                        gameState.sharedEnemies[enemyId] = newEnemy;
                        if (typeof updateSpatialMap === 'function') updateSpatialMap(enemyId, null, null, ex, ey);

                        if (typeof EnemyNetworkManager !== 'undefined') {
                            rtdb.ref(EnemyNetworkManager.getPath(ex, ey, enemyId)).set(newEnemy);
                        }
                    }
                }

                chunkManager.setWorldTile(newX, newY, '📦');
                gameState.mapDirty = true;
                render();
                return;
            }

            if (tileData.type === 'barrel') {
                logMessage("{orange:You smash the barrel open!}");
                if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(0.2, 0.1, 800);
                if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(newX, newY, '#d4d4d8', 8);

                if (gameState.mapMode === 'overworld') chunkManager.setWorldTile(newX, newY, null);
                else if (gameState.mapMode === 'dungeon') chunkManager.caveMaps[gameState.currentCaveId][newY][newX] = (CAVE_THEMES[gameState.currentCaveTheme]?.floor || '.');
                else chunkManager.castleMaps[gameState.currentCastleId][newY][newX] = '.';

                if (Math.random() < 0.3) {
                    logMessage("{yellow:You salvage some oil. (+20 Candlelight)}");
                    gameState.player.candlelightTurns += 20;
                }
                gameState.mapDirty = true;
                render();
                return;
            }

            if (tileData.type === 'obstacle') {
                const playerInventory = gameState.player.inventory;
                const toolName = tileData.tool;
                const hasTool = playerInventory.some(i => i && i.name === toolName);

                if (hasTool) {
                    logMessage(`{green:You use your ${toolName} to clear the ${tileData.name}.}`);

                    if (typeof AudioSystem !== 'undefined') {
                        if (toolName === 'Pickaxe') AudioSystem.playHit();
                        if (toolName === 'Machete') AudioSystem.playAttack('sweep');
                    }

                    const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9;

                    if (tileData.name === 'Thicket' || tileData.name === 'Dead Tree') {
                        const existingWood = playerInventory.find(i => i && i.name === 'Wood Log');
                        if (existingWood) {
                            existingWood.quantity++;
                            logMessage("You gathered a Wood Log!");
                            inventoryWasUpdated = true;
                        } else if (gameState.player.inventory.length < invCap) {
                            playerInventory.push({
                                templateId: '🪵', name: 'Wood Log', type: 'junk', quantity: 1, tile: '🪵', isEquipped: false
                            });
                            logMessage("You gathered a Wood Log!");
                            inventoryWasUpdated = true;
                        } else {
                            logMessage("{red:Inventory full! The wood is lost.}");
                        }
                    } else if (toolName === 'Pickaxe') {
                        const existingStone = playerInventory.find(i => i && i.name === 'Stone');
                        if (existingStone) {
                            existingStone.quantity++;
                            logMessage("You gathered Stone!");
                            inventoryWasUpdated = true;
                        } else if (gameState.player.inventory.length < invCap) {
                            playerInventory.push({
                                templateId: '🪨', name: 'Stone', type: 'junk', quantity: 1, tile: '🪨', isEquipped: false
                            });
                            logMessage("You gathered Stone!");
                            inventoryWasUpdated = true;
                        }
                    }

                    if (typeof triggerStatFlash === 'function' && typeof statDisplays !== 'undefined') {
                        if (toolName === 'Pickaxe') triggerStatFlash(statDisplays.strength, true);
                        if (toolName === 'Machete') triggerStatFlash(statDisplays.dexterity, true);
                    }

                    triggerDebouncedSave();
                    if (typeof renderInventory === 'function') renderInventory();

                    if (newTile === '🏚' || newTile === '🏚️') {
                        const roll = Math.random();
                        let drop = null;
                        if (roll < 0.20) drop = '•';
                        else if (roll < 0.25) drop = '▲';
                        else if (roll < 0.26) drop = '💎';

                        if (drop) {
                            if (gameState.mapMode === 'overworld') chunkManager.setWorldTile(newX, newY, drop);
                            else if (gameState.mapMode === 'dungeon') chunkManager.caveMaps[gameState.currentCaveId][newY][newX] = drop;
                            logMessage("{yellow:Something was hidden inside the wall!}");
                            if (typeof AudioSystem !== 'undefined') AudioSystem.playCoin();
                            gameState.mapDirty = true;
                            render();
                            return;
                        }
                    }

                    let floorTile = '.';
                    if (gameState.mapMode === 'dungeon') {
                        const theme = CAVE_THEMES[gameState.currentCaveTheme];
                        floorTile = theme ? theme.floor : '.';
                    } else if (gameState.mapMode === 'overworld') {
                        if (newTile === '🌳') floorTile = 'F';
                        else if (newTile === '🏚') floorTile = '^';
                    }

                    if (gameState.mapMode === 'overworld') chunkManager.setWorldTile(newX, newY, floorTile);
                    else if (gameState.mapMode === 'dungeon') chunkManager.caveMaps[gameState.currentCaveId][newY][newX] = floorTile;
                    else if (gameState.mapMode === 'castle') chunkManager.castleMaps[gameState.currentCastleId][newY][newX] = '.';

                    gameState.mapDirty = true;
                    render();
                    return;
                } else {
                    logMessage(`{gray:${tileData.flavor} (Requires ${toolName})}`);
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                    return;
                }
            }

            if (tileData.type === 'campsite_entrance') {
                gameState.mapMode = 'castle';
                gameState.currentCastleId = 'player_camp';
                gameState.overworldExit = { x: gameState.player.x, y: gameState.player.y };

                chunkManager.generateCampsite();

                gameState.player.x = 5;
                gameState.player.y = 7;
                gameState.instancedEnemies = [];
                gameState.friendlyNpcs = [];

                logMessage("{green:You enter your personal campsite.}");

                if (gameState.player.strengthBonusTurns < 10) {
                    gameState.player.strengthBonus = Math.max(gameState.player.strengthBonus || 0, 2);
                    gameState.player.strengthBonusTurns = 50;
                    logMessage("{gold:The safety of the camp inspires you! (+2 Str for 50 turns)}");
                    if (typeof triggerStatAnimation === 'function') triggerStatAnimation(statDisplays.strength, 'stat-pulse-green');
                    if (typeof renderEquipment === 'function') renderEquipment();
                }

                if (typeof updateRegionDisplay === 'function') updateRegionDisplay();
                gameState.mapDirty = true;
                render();
                if (typeof syncPlayerState === 'function') syncPlayerState();
                await finalizeMapTransition();
                return;
            }

            if (tileData.type === 'ruin') {
                if (gameState.lootedTiles.has(tileId)) {
                    logMessage("{gray:These ruins have already been searched.}");
                    return;
                }
                logMessage("You search the ancient shelves...");
                const allChronicles = ['📜1', '📜2', '📜3', '📜4', '📜5'];
                const playerItemTiles = gameState.player.inventory.map(i => i ? (i.templateId || i.tile) : null);
                const missingChronicles = allChronicles.filter(c => !playerItemTiles.includes(c));
                const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9;

                if (missingChronicles.length > 0) {
                    const nextChronicleKey = missingChronicles[0];
                    const itemTemplate = ITEM_DATA[nextChronicleKey];

                    if (gameState.player.inventory.length < invCap) {
                        gameState.player.inventory.push({
                            templateId: nextChronicleKey,
                            name: itemTemplate.name,
                            type: itemTemplate.type,
                            quantity: 1,
                            tile: nextChronicleKey,
                            title: itemTemplate.title,
                            content: itemTemplate.content,
                            isEquipped: false
                        });
                        logMessage(`{purple:You found ${itemTemplate.name}!}`);
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playLootRare();
                        if (typeof grantXp === 'function') grantXp(50);

                        if (missingChronicles.length === 1) {
                            logMessage("{gold:You have collected all the Lost Chronicles!}");
                            logMessage("{blue:You feel a surge of intellect.}");
                            const reward = ITEM_DATA['👓'];
                            if (reward && gameState.player.inventory.length < invCap) {
                                gameState.player.inventory.push({
                                    templateId: '👓',
                                    name: reward.name,
                                    type: reward.type,
                                    quantity: 1,
                                    tile: '👓',
                                    defense: reward.defense,
                                    slot: reward.slot,
                                    statBonuses: reward.statBonuses ? JSON.parse(JSON.stringify(reward.statBonuses)) : null,
                                    isEquipped: false
                                });
                                logMessage("{purple:You found the Scholar's Spectacles!}");
                                if (typeof AudioSystem !== 'undefined') AudioSystem.playLevelUp();
                            } else if (reward) {
                                logMessage("{red:Your pack is full! The Spectacles drop to the floor.}");
                                if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') chunkManager.setWorldTile(newX, newY, '👓');
                                else if (gameState.mapMode === 'dungeon') chunkManager.caveMaps[gameState.currentCaveId][newY][newX] = '👓';
                                else chunkManager.castleMaps[gameState.currentCastleId][newY][newX] = '👓';
                                gameState.lootedTiles.delete(tileId);
                                gameState.mapDirty = true;
                                render();
                            }
                        }
                    } else {
                        logMessage("{red:You found a Chronicle, but your inventory is full!}");
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                        return;
                    }
                } else {
                    logMessage("{purple:You found an Arcane Scroll.}");
                    if (gameState.player.inventory.length < invCap) {
                        gameState.player.inventory.push({
                            templateId: '📜',
                            name: 'Scroll: Clarity',
                            type: 'spellbook',
                            quantity: 1,
                            tile: '📜',
                            spellId: 'clarity',
                            isEquipped: false
                        });
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playLootRare();
                    } else {
                        logMessage("{red:But your inventory is full.}");
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                        return;
                    }
                }
                gameState.lootedTiles.add(tileId);
                triggerDebouncedSave();
                if (typeof renderInventory === 'function') renderInventory();
                return;
            }

            if (tileData.type === 'lore_statue') {
                const seed = stringToSeed(tileId);
                const random = Alea(seed);
                const msg = tileData.message[Math.floor(random() * tileData.message.length)];
                _hideRiddleInput();
                loreTitle.textContent = "Weathered Statue";
                loreContent.textContent = msg;
                loreModal.classList.remove('hidden');
                if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();

                if (_recordLoreDiscovery(tileId)) {
                    if (typeof grantXp === 'function') grantXp(10);
                    triggerDebouncedSave();
                }
                return;
            }

            if (tileData.type === 'loot_container') {
                if (gameState.lootedTiles.has(tileId)) {
                    logMessage("{gray:Already searched.}");
                    return;
                }
                const claimed = await claimWorldTile(newX, newY, newTile);
                if (!claimed) {
                    logMessage("{gray:Someone else already searched this.}");
                    return;
                }

                logMessage(`{gray:${tileData.flavor}}`);
                if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(0.2, 0.1, 500);
                let lootTable = tileData.lootTable;

                if (!lootTable || tileData.name === 'Dusty Urn' || newTile === '📦') {
                    const dist = Math.sqrt(newX * newX + newY * newY);
                    if (dist > 250) {
                        lootTable = ['$', '$', 'S', '🔮', '♥', '⚔️l', '⛓️', '💎', '🧪e', '🐚', '💎b', '🗿'];
                    } else {
                        lootTable = ['$', '$', '(', '†', '♥', '!', '[', '🛡️w', '🐚', '🧵'];
                    }
                }
                const seed = stringToSeed(tileId);
                const random = Alea(seed);
                const lootCount = 1 + Math.floor(random() * 2);

                let coinsFound = 0;

                for (let i = 0; i < lootCount; i++) {
                    const itemKey = lootTable[Math.floor(random() * lootTable.length)].trim();
                    if (itemKey === '$') {
                        coinsFound += 5 + Math.floor(random() * 15);
                        continue;
                    }
                    const itemTemplate = ITEM_DATA[itemKey];
                    if (itemTemplate) {
                        const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9;
                        const isStackable = typeof window.isStackableItem === 'function' ? window.isStackableItem(itemTemplate.type) : false;
                        const existing = isStackable ? gameState.player.inventory.find(it => it && it.name === itemTemplate.name && !it.isEquipped) : null;

                        if (existing) {
                            existing.quantity++;
                            logMessage(`You found: {purple:${itemTemplate.name}}`);
                        } else if (gameState.player.inventory.length < invCap) {
                            const newItem = typeof window.cloneItemSafely === 'function' ? window.cloneItemSafely(itemTemplate) : JSON.parse(JSON.stringify(itemTemplate));
                            newItem.templateId = itemKey;
                            newItem.quantity = 1;
                            newItem.tile = itemTemplate.tile || itemKey;
                            newItem.isEquipped = false;
                            newItem.effect = itemTemplate.effect || null;
                            newItem.onHit = itemTemplate.onHit || null;
                            gameState.player.inventory.push(newItem);
                            logMessage(`You found: {purple:${itemTemplate.name}}`);
                        } else {
                            logMessage(`{red:You found a ${itemTemplate.name}, but your pack is full.}`);
                        }
                    }
                }

                if (coinsFound > 0) {
                    gameState.player.coins += coinsFound;
                    if (typeof window.trackLegitimateGold === 'function') window.trackLegitimateGold(coinsFound);
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playCoin();
                    logMessage(`You found {gold:${coinsFound} gold coins.}`);
                }

                gameState.lootedTiles.add(tileId);
                if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                    const baseTerrain = typeof getBaseTerrain === 'function' ? getBaseTerrain(newX, newY) : '.';
                    chunkManager.setWorldTile(newX, newY, baseTerrain);
                } else if (gameState.mapMode === 'dungeon') {
                    const theme = CAVE_THEMES[gameState.currentCaveTheme];
                    chunkManager.caveMaps[gameState.currentCaveId][newY][newX] = theme ? theme.floor : '.';
                } else if (gameState.mapMode === 'castle') {
                    chunkManager.castleMaps[gameState.currentCastleId][newY][newX] = '.';
                }

                gameState.mapDirty = true;
                triggerDebouncedSave();
                if (typeof renderInventory === 'function') renderInventory();
                if (typeof renderStats === 'function') renderStats();
                render();
                return;
            }

            if (newTile === 'B') {
                if (_recordLoreDiscovery(tileId)) {
                    logMessage("{gold:You've discovered a Bounty Board! +15 XP}");
                    if (typeof grantXp === 'function') grantXp(15);
                    triggerDebouncedSave();
                }
                if (typeof openBountyBoard === 'function') openBountyBoard();
                return;
            }

            if (newTile === '#') {
                const player = gameState.player;
                if (!player.unlockedWaypoints) player.unlockedWaypoints = [];

                const existingWP = player.unlockedWaypoints.find(wp => wp.x === newX && wp.y === newY);

                if (!existingWP) {
                    const regionX = Math.floor(newX / REGION_SIZE);
                    const regionY = Math.floor(newY / REGION_SIZE);
                    const regionName = typeof getRegionName === 'function' ? getRegionName(regionX, regionY) : "Wilderness";

                    player.unlockedWaypoints.push({
                        x: newX,
                        y: newY,
                        name: regionName,
                        mapMode: gameState.mapMode,
                        currentRealm: gameState.currentRealm || 0
                    });

                    logMessage("{cyan:Waystone Attuned! You can now fast travel here.}");
                    if (typeof grantXp === 'function') grantXp(25);
                    if (typeof triggerStatAnimation === 'function') triggerStatAnimation(statDisplays.mana, 'stat-pulse-blue');
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playLevelUp();

                    triggerDebouncedSave();
                }

                _recordLoreDiscovery(tileId);

                const elev = elevationNoise.noise(newX / 70, newY / 70);
                const moist = moistureNoise.noise(newX / 50, newY / 50);
                let loreArray = typeof LORE_PLAINS !== 'undefined' ? LORE_PLAINS : ["The stone hums with power."];
                let biomeName = "Plains";

                if (elev < 0.4 && moist > 0.7) {
                    if (typeof LORE_SWAMP !== 'undefined') loreArray = LORE_SWAMP;
                    biomeName = "Swamp";
                } else if (elev > 0.8) {
                    if (typeof LORE_MOUNTAIN !== 'undefined') loreArray = LORE_MOUNTAIN;
                    biomeName = "Mountain";
                } else if (moist > 0.55) {
                    if (typeof LORE_FOREST !== 'undefined') loreArray = LORE_FOREST;
                    biomeName = "Forest";
                } else if (elev > 0.6 && moist < 0.3) {
                    if (typeof LORE_DEADLANDS !== 'undefined') loreArray = LORE_DEADLANDS;
                    biomeName = "Deadlands";
                } else if (moist < 0.15) {
                    if (typeof LORE_DESERT !== 'undefined') loreArray = LORE_DESERT;
                    biomeName = "Desert";
                }

                const seed = stringToSeed(tileId);
                const random = Alea(seed);
                const message = loreArray[Math.floor(random() * loreArray.length)];

                _hideRiddleInput();
                loreTitle.textContent = `Waystone: ${biomeName}`;
                loreContent.innerHTML = `
                    <p class="italic muted-text mb-4 border-l-2 border-gray-600 pl-3 leading-relaxed">"...${message}..."</p>
                    <p class="text-sm">The stone hums with power. It is attuned to the leylines.</p>
                    <button id="openFastTravel" style="transform: translate3d(0,0,0);" class="mt-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95">✨ Fast Travel (10 Mana)</button>
                `;
                loreModal.classList.remove('hidden');
                if (typeof AudioSystem !== 'undefined') AudioSystem.playHover();

                setTimeout(() => {
                    const btn = document.getElementById('openFastTravel');
                    if (btn && typeof openFastTravelModal === 'function') btn.onclick = openFastTravelModal;
                }, 0);

                return;
            }

            if (tileData.type === 'obelisk') {
                if (_recordLoreDiscovery(tileId)) {
                    const existingStack = gameState.player.inventory.find(item => item && item.name === 'Obsidian Shard');
                    const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9;

                    if (existingStack) {
                        existingStack.quantity++;
                        logMessage("{purple:The Obelisk hums, and another shard forms in your pack.}");
                        if (typeof renderInventory === 'function') renderInventory();
                    } else if (gameState.player.inventory.length < invCap) {
                        gameState.player.inventory.push({
                            templateId: '▲', name: 'Obsidian Shard', type: 'junk', quantity: 1, tile: '▲', isEquipped: false
                        });
                        logMessage("{purple:The Obelisk hums, and a shard of black glass falls into your hand.}");
                        if (typeof renderInventory === 'function') renderInventory();
                    } else {
                        logMessage("{red:The Obelisk offers a shard, but your inventory is full!}");
                    }

                    if (gameState.player.mana < gameState.player.maxMana || gameState.player.psyche < gameState.player.maxPsyche) {
                        window.modifyVital('mana', gameState.player.maxMana);
                        window.modifyVital('psyche', gameState.player.maxPsyche);
                        logMessage("{cyan:The ancient stone restores your magical energy.}");
                        if (typeof renderStats === 'function') renderStats();
                    }

                    if (typeof VISIONS_OF_THE_PAST !== 'undefined') {
                        const seed = stringToSeed(tileId);
                        const random = Alea(seed);
                        const vision = VISIONS_OF_THE_PAST[Math.floor(random() * VISIONS_OF_THE_PAST.length)];

                        _hideRiddleInput();
                        loreTitle.textContent = "Ancient Obelisk";
                        let formattedVision = typeof formatMenuText === 'function' ? formatMenuText(vision) : vision;
                        loreContent.innerHTML = `<p class="italic muted-text">The black stone is cold to the touch. Suddenly, the world fades away...</p><hr class="border-gray-700 my-4"><p class="font-serif leading-relaxed text-blue-500">${formattedVision}</p>`;
                        loreModal.classList.remove('hidden');
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();
                    }

                    triggerDebouncedSave();
                } else {
                    logMessage("{gray:The obelisk stands silent. You have already witnessed its vision.}");
                }
                return;
            }

            if (tileData.type === 'random_journal') {
                if (_recordLoreDiscovery(tileId)) {
                    logMessage("{gold:You found a scattered page! +10 XP}");
                    if (typeof grantXp === 'function') grantXp(10);
                    triggerDebouncedSave();
                }
                if (typeof RANDOM_JOURNAL_PAGES !== 'undefined') {
                    const seed = stringToSeed(tileId);
                    const random = Alea(seed);
                    const message = RANDOM_JOURNAL_PAGES[Math.floor(random() * RANDOM_JOURNAL_PAGES.length)];

                    const formattedMsg = typeof formatMenuText === 'function' ? formatMenuText(message) : message;

                    _hideRiddleInput();
                    loreTitle.textContent = "A Scattered Page";
                    loreContent.innerHTML = `<p class="italic muted-text mb-3">You pick up a damp, crumpled page...</p><p class="font-serif leading-relaxed">"...${formattedMsg}..."</p>`;
                    loreModal.classList.remove('hidden');
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playHover();
                }
                return;
            }

            // --- NPC FALLBACKS ---
            if (newTile === 'N') {
                const npcQuestId = "goblinHeirloom";
                const questData = typeof QUEST_DATA !== 'undefined' ? QUEST_DATA[npcQuestId] : null;
                const playerQuest = gameState.player.quests[npcQuestId];
                const player = gameState.player;

                if (_recordLoreDiscovery("met_villager")) {
                    logMessage("{gold:You meet a villager. +5 XP}");
                    if (typeof grantXp === 'function') grantXp(5);
                    triggerDebouncedSave();
                }

                if (!questData) return;
                _hideRiddleInput();

                if (!playerQuest) {
                    loreTitle.textContent = "Distraught Villager";
                    loreContent.innerHTML = `<p class="italic muted-text mb-2">An old villager wrings their hands.</p><p class="font-serif leading-relaxed">"Oh, thank goodness! A goblin stole my family heirloom... It's all I have left. If you find it, please bring it back!"</p><button id="acceptNpcQuest" style="transform: translate3d(0,0,0);" class="mt-4 bg-green-600 hover:bg-green-500 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95 border-b-4 border-green-800 active:border-b-0 active:mt-1">"I'll keep an eye out."</button>`;
                    loreModal.classList.remove('hidden');
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();

                    setTimeout(() => {
                        const btn = document.getElementById('acceptNpcQuest');
                        if (btn) btn.addEventListener('click', () => {
                            if (typeof acceptQuest === 'function') acceptQuest(npcQuestId);
                            if (gameState.player.quests[npcQuestId]) {
                                gameState.player.quests[npcQuestId].giverId = tileId;
                                triggerDebouncedSave();
                            }
                            loreModal.classList.add('hidden');
                        }, { once: true });
                    }, 0);
                } else {
                    if (!playerQuest.giverId) {
                        playerQuest.giverId = tileId;
                        triggerDebouncedSave();
                    }

                    if (playerQuest.giverId === tileId) {
                        if (playerQuest.status === 'active') {
                            const hasItem = player.inventory.some(item => item && item.name === questData.itemNeeded);
                            if (hasItem) {
                                loreTitle.textContent = "Joyful Villager";
                                loreContent.innerHTML = `<p class="italic muted-text mb-2">The villager's eyes go wide.</p><p class="font-serif leading-relaxed">"You found it! My heirloom! Thank you, thank you! I don't have much, but please, take this for your trouble."</p><button id="turnInNpcQuest" style="transform: translate3d(0,0,0);" class="mt-4 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95 animate-pulse border-b-4 border-blue-800 active:border-b-0 active:mt-1">"Here you go. (Complete Quest)"</button>`;
                                loreModal.classList.remove('hidden');
                                if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();

                                setTimeout(() => {
                                    const btn = document.getElementById('turnInNpcQuest');
                                    if (btn) btn.addEventListener('click', () => {
                                        if (typeof turnInQuest === 'function') turnInQuest(npcQuestId);
                                        loreModal.classList.add('hidden');
                                    }, { once: true });
                                }, 0);
                            } else {
                                loreTitle.textContent = "Anxious Villager";
                                loreContent.innerHTML = `<p class="italic muted-text mb-2">The villager looks up hopefully.</p><p class="font-serif leading-relaxed">"Any luck finding my heirloom? Those goblins are such pests..."</p><button id="closeNpcLore" style="transform: translate3d(0,0,0);" class="mt-4 bg-gray-600 hover:bg-gray-500 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95 border-b-4 border-gray-900 active:border-b-0 active:mt-1">"I'm still looking."</button>`;
                                loreModal.classList.remove('hidden');
                                if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();

                                setTimeout(() => {
                                    const btn = document.getElementById('closeNpcLore');
                                    if (btn) btn.addEventListener('click', () => {
                                        loreModal.classList.add('hidden');
                                        if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
                                    }, { once: true });
                                }, 0);
                            }
                        } else if (playerQuest.status === 'completed') {
                            const seed = stringToSeed(tileId);
                            const random = Alea(seed);
                            let rumor = "Stay safe out there.";
                            if (typeof VILLAGER_RUMORS !== 'undefined' && VILLAGER_RUMORS.length > 0) {
                                rumor = VILLAGER_RUMORS[Math.floor(random() * VILLAGER_RUMORS.length)];
                            }
                            rumor = typeof formatMenuText === 'function' ? formatMenuText(rumor) : rumor;

                            loreTitle.textContent = "Grateful Villager";
                            loreContent.innerHTML = `<p class="italic muted-text mb-2">The villager smiles warmly.</p><p class="font-serif leading-relaxed">"Thank you again for your help, adventurer. By the way..."</p><p class="mt-4 border-l-2 border-blue-500 pl-3 py-1 bg-black bg-opacity-20 text-blue-100 rounded-r">"${rumor}"</p><button id="closeNpcLore" style="transform: translate3d(0,0,0);" class="mt-4 bg-gray-600 hover:bg-gray-500 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95 border-b-4 border-gray-900 active:border-b-0 active:mt-1">"Good to know."</button>`;
                            loreModal.classList.remove('hidden');
                            if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();

                            setTimeout(() => {
                                const btn = document.getElementById('closeNpcLore');
                                if (btn) btn.addEventListener('click', () => {
                                    loreModal.classList.add('hidden');
                                    if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
                                }, { once: true });
                            }, 0);
                        }
                    } else {
                        const genericLines = [
                            "Good day to you.",
                            "The harvest was poor this year. We must rely on the merchants.",
                            "Stay on the path, the woods are dangerous at night.",
                            "I hear the King is dead. Or mad. It is hard to tell these days.",
                            "Keep your weapons sharp, traveler."
                        ];
                        const msg = genericLines[Math.floor(Math.random() * genericLines.length)];
                        loreTitle.textContent = "Villager";
                        loreContent.innerHTML = `<p class="italic muted-text mb-2">The villager nods at you.</p><p class="font-serif leading-relaxed">"${msg}"</p>`;
                        loreModal.classList.remove('hidden');
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
                    }
                }
                return;
            }

            if (newTile === 'K') {
                const npcQuestId = "goblinTrophies";
                const questData = typeof QUEST_DATA !== 'undefined' ? QUEST_DATA[npcQuestId] : null;
                const playerQuest = gameState.player.quests[npcQuestId];
                const player = gameState.player;

                if (_recordLoreDiscovery("met_prospector")) {
                    logMessage("{gold:You meet a Lost Prospector. +5 XP}");
                    if (typeof grantXp === 'function') grantXp(5);
                    triggerDebouncedSave();
                }

                if (!questData) return;
                _hideRiddleInput();

                if (!playerQuest) {
                    loreTitle.textContent = "Frustrated Prospector";
                    loreContent.innerHTML = `<p class="italic muted-text mb-2">A grizzled prospector, muttering to themself, jumps as you approach.</p><p class="font-serif leading-relaxed">"Goblins! I hate 'em! Always stealing my supplies, leaving these... these *totems* everywhere. Say, if you're clearing 'em out, bring me 10 of those Goblin Totems. I'll make it worth your while!"</p><button id="acceptNpcQuest" style="transform: translate3d(0,0,0);" class="mt-4 bg-green-600 hover:bg-green-500 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95 border-b-4 border-green-800 active:border-b-0 active:mt-1">"I'll see what I can do."</button>`;
                    loreModal.classList.remove('hidden');
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();

                    setTimeout(() => {
                        const btn = document.getElementById('acceptNpcQuest');
                        if (btn) btn.addEventListener('click', () => {
                            if (typeof acceptQuest === 'function') acceptQuest(npcQuestId);
                            if (gameState.player.quests[npcQuestId]) {
                                gameState.player.quests[npcQuestId].giverId = tileId;
                                triggerDebouncedSave();
                            }
                            loreModal.classList.add('hidden');
                        }, { once: true });
                    }, 0);
                } else {
                    if (!playerQuest.giverId) {
                        playerQuest.giverId = tileId;
                        triggerDebouncedSave();
                    }

                    if (playerQuest.giverId === tileId) {
                        if (playerQuest.status === 'active') {
                            const totalTotems = player.inventory.reduce((sum, item) => (item && !item.isEquipped && item.name === questData.itemNeeded) ? sum + item.quantity : sum, 0);
                            if (totalTotems >= questData.needed) {
                                loreTitle.textContent = "Surprised Prospector";
                                loreContent.innerHTML = `<p class="italic muted-text mb-2">The prospector's eyes go wide as you show him the totems.</p><p class="font-serif leading-relaxed">"Ha! You actually did it! That'll teach 'em. Here, as promised. This is for your trouble."</p><button id="turnInNpcQuest" style="transform: translate3d(0,0,0);" class="mt-4 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95 animate-pulse border-b-4 border-blue-800 active:border-b-0 active:mt-1">"Here you go. (Complete Quest)"</button>`;
                                loreModal.classList.remove('hidden');
                                if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();

                                setTimeout(() => {
                                    const btn = document.getElementById('turnInNpcQuest');
                                    if (btn) btn.addEventListener('click', () => {
                                        if (typeof turnInQuest === 'function') turnInQuest(npcQuestId);
                                        loreModal.classList.add('hidden');
                                    }, { once: true });
                                }, 0);
                            } else {
                                const needed = questData.needed - totalTotems;
                                loreTitle.textContent = "Impatient Prospector";
                                loreContent.innerHTML = `<p class="italic muted-text mb-2">The prospector looks up.</p><p class="font-serif leading-relaxed">"Back already? You still need to find ${needed} more ${questData.itemNeeded}s. Get a move on!"</p><button id="closeNpcLore" style="transform: translate3d(0,0,0);" class="mt-4 bg-gray-600 hover:bg-gray-500 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95 border-b-4 border-gray-900 active:border-b-0 active:mt-1">"I'm still looking."</button>`;
                                loreModal.classList.remove('hidden');
                                if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();

                                setTimeout(() => {
                                    const btn = document.getElementById('closeNpcLore');
                                    if (btn) btn.addEventListener('click', () => {
                                        loreModal.classList.add('hidden');
                                        if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
                                    }, { once: true });
                                }, 0);
                            }
                        } else if (playerQuest.status === 'completed') {
                            loreTitle.textContent = "Grateful Prospector";
                            loreContent.innerHTML = `<p class="italic muted-text mb-2">The prospector nods at you.</p><p class="font-serif leading-relaxed">"Thanks again for your help, adventurer. The caves are a little quieter... for now."</p><button id="closeNpcLore" style="transform: translate3d(0,0,0);" class="mt-4 bg-gray-600 hover:bg-gray-500 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95 border-b-4 border-gray-900 active:border-b-0 active:mt-1">"You're welcome."</button>`;
                            loreModal.classList.remove('hidden');
                            if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();

                            setTimeout(() => {
                                const btn = document.getElementById('closeNpcLore');
                                if (btn) btn.addEventListener('click', () => {
                                    loreModal.classList.add('hidden');
                                    if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
                                }, { once: true });
                            }, 0);
                        }
                    } else {
                        const genericLines = [
                            "There's gold in these rocks, I can smell it.",
                            "Mind your step. The earth shifts constantly.",
                            "If you find any shiny rocks, you know who to bring them to.",
                            "I lost my favorite pickaxe down a chasm last week. Curse this place."
                        ];
                        const msg = genericLines[Math.floor(Math.random() * genericLines.length)];
                        loreTitle.textContent = "Lost Prospector";
                        loreContent.innerHTML = `<p class="italic muted-text mb-2">The dwarf wipes soot from his brow.</p><p class="font-serif leading-relaxed">"${msg}"</p>`;
                        loreModal.classList.remove('hidden');
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
                    }
                }
                return;
            }

            if (newTile === '§') {
                const hour = gameState.time.hour;
                if (hour < 6 || hour >= 20) {
                    logMessage("{gray:The General Store is closed. A sign reads: 'Open 6 AM - 8 PM'.}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                    return;
                }

                if (_recordLoreDiscovery(tileId)) {
                    logMessage("{gold:You've discovered a General Store! +15 XP}");
                    if (typeof grantXp === 'function') grantXp(15);
                    triggerDebouncedSave();
                }

                let contextId = "overworld";
                if (gameState.mapMode === 'castle') contextId = gameState.currentCastleId;
                if (gameState.mapMode === 'dungeon') contextId = gameState.currentCaveId;

                const shopId = `shop_${contextId}_${newX}_${newY}`;

                if (!gameState.shopStates) gameState.shopStates = {};
                if (!gameState.shopStates[shopId]) {
                    let template = typeof SHOP_INVENTORY !== 'undefined' ? SHOP_INVENTORY : [];
                    if (gameState.mapMode === 'castle' && typeof CASTLE_SHOP_INVENTORY !== 'undefined') template = CASTLE_SHOP_INVENTORY;
                    gameState.shopStates[shopId] = JSON.parse(JSON.stringify(template));
                }

                activeShopInventory = gameState.shopStates[shopId];

                logMessage(gameState.mapMode === 'castle' ? "You enter the castle emporium." : "You enter the General Store.");

                if (typeof renderShop === 'function') renderShop();
                const sModal = document.getElementById('shopModal');
                if (sModal) sModal.classList.remove('hidden');
                if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
                return;
            }

            if (newTile === 'H') {
                const hour = gameState.time.hour;
                if (hour < 6 || hour >= 20) {
                    logMessage("{gray:The Healer's cottage is dark. They must be sleeping.}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                    return;
                }

                const questId = "healerSupply";
                const questData = typeof QUEST_DATA !== 'undefined' ? QUEST_DATA[questId] : null;
                const playerQuest = gameState.player.quests[questId];

                if (questData && !playerQuest) {
                    _hideRiddleInput();
                    loreTitle.textContent = "Worried Healer";
                    loreContent.innerHTML = `<p class="font-serif leading-relaxed">"The swamp fever is spreading, and I am out of herbs. If you can brave the swamps and bring me 5 Medicinal Herbs, I can make a cure."</p><button id="acceptHealer" style="transform: translate3d(0,0,0);" class="mt-4 bg-green-600 hover:bg-green-500 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95">"I'll find them."</button>`;
                    loreModal.classList.remove('hidden');
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();

                    setTimeout(() => {
                        const btn = document.getElementById('acceptHealer');
                        if (btn) btn.addEventListener('click', () => {
                            if (typeof acceptQuest === 'function') acceptQuest(questId);
                            loreModal.classList.add('hidden');
                        }, { once: true });
                    }, 0);
                    return;
                } else if (questData && playerQuest && playerQuest.status === 'active') {
                    const totalHerbs = gameState.player.inventory.reduce((sum, i) => (i && !i.isEquipped && i.name === 'Medicinal Herb') ? sum + i.quantity : sum, 0);

                    if (totalHerbs >= 5) {
                        _hideRiddleInput();
                        loreTitle.textContent = "Relieved Healer";
                        loreContent.innerHTML = `<p class="font-serif leading-relaxed">"You found them! These are perfect. Here, take these potions for your trouble."</p><button id="turnInHealer" style="transform: translate3d(0,0,0);" class="mt-4 bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95 animate-pulse">"Glad to help. (Complete)"</button>`;
                        loreModal.classList.remove('hidden');
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();

                        setTimeout(() => {
                            const btn = document.getElementById('turnInHealer');
                            if (btn) btn.addEventListener('click', () => {
                                if (typeof turnInQuest === 'function') turnInQuest(questId);
                                loreModal.classList.add('hidden');
                            }, { once: true });
                        }, 0);
                        return;
                    }
                }

                const HEAL_COST = 10;
                const player = gameState.player;
                if (player.health < player.maxHealth || player.poisonTurns > 0 || player.frostbiteTurns > 0 || player.madnessTurns > 0 || player.burnTurns > 0 || player.rootTurns > 0) {
                    if (player.coins >= HEAL_COST) {
                        player.coins -= HEAL_COST;
                        window.modifyVital('health', player.maxHealth);

                        player.poisonTurns = 0;
                        player.frostbiteTurns = 0;
                        player.madnessTurns = 0;
                        player.burnTurns = 0;
                        player.rootTurns = 0;

                        logMessage(`{green:The Healer restores your health and purges afflictions for ${HEAL_COST} gold.}`);
                        if (typeof ParticleSystem !== 'undefined') ParticleSystem.createExplosion(player.x, player.y, '#22c55e', 20);
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playHeal();

                        triggerDebouncedSave();
                    } else {
                        logMessage(`{gray:"You need ${HEAL_COST} gold for my services," the Healer says.}`);
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                    }
                } else {
                    logMessage(`{gray:"You are already perfectly healthy!" the Healer says.}`);
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
                }
                if (typeof renderStats === 'function') renderStats();
                return;
            }

            if (newTile === '🎖️') {
                const questId = "banditChief";
                const playerQuest = gameState.player.quests[questId];
                _hideRiddleInput();

                if (!playerQuest) {
                    loreTitle.textContent = "Captain of the Guard";
                    loreContent.innerHTML = `<p class="italic muted-text mb-2">The Captain looks grim.</p><p class="font-serif leading-relaxed">"The Bandit Chief has grown too bold. He's holed up in a fortress nearby. I need someone expendable—err, brave—to take him out."</p><button id="acceptGuard" style="transform: translate3d(0,0,0);" class="mt-4 bg-red-700 hover:bg-red-600 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95 border-b-4 border-red-900 active:border-b-0 active:mt-1">"Consider it done."</button>`;
                    loreModal.classList.remove('hidden');
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();

                    setTimeout(() => {
                        const btn = document.getElementById('acceptGuard');
                        if (btn) btn.addEventListener('click', () => {
                            if (typeof acceptQuest === 'function') acceptQuest(questId);
                            loreModal.classList.add('hidden');
                        }, { once: true });
                    }, 0);
                    return;
                } else if (playerQuest.status === 'active') {
                    if (playerQuest.kills >= 1) {
                        loreTitle.textContent = "Impressed Captain";
                        loreContent.innerHTML = `<p class="font-serif leading-relaxed">"They say the Chief is dead? Ha! I knew you had it in you. Take this blade, you've earned it."</p><button id="turnInGuard" style="transform: translate3d(0,0,0);" class="mt-4 bg-green-600 hover:bg-green-500 text-white font-bold py-3 px-4 rounded-xl w-full shadow-md transition-transform active:scale-95 animate-pulse border-b-4 border-green-800 active:border-b-0 active:mt-1">"Thanks. (Complete)"</button>`;
                        loreModal.classList.remove('hidden');
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();

                        setTimeout(() => {
                            const btn = document.getElementById('turnInGuard');
                            if (btn) btn.addEventListener('click', () => {
                                if (typeof turnInQuest === 'function') turnInQuest(questId);
                                loreModal.classList.add('hidden');
                            }, { once: true });
                        }, 0);
                        return;
                    } else {
                        logMessage("{gray:The Captain nods. 'Bring me the Chief's head.'}");
                    }
                } else {
                    const msgs = ["The roads are safer thanks to you.", "Stay sharp out there.", "Move along, citizen."];
                    logMessage(`{gray:Guard: "${msgs[Math.floor(Math.random() * msgs.length)]}"}`);
                }
                return;
            }

            switch (tileData.type) {
                case 'underworld_entrance':
                    logMessage("{purple:You leap into the abyss...}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();

                    chunkManager.loadedChunks = {};
                    chunkManager.worldState = {};
                    Object.values(worldStateListeners).forEach(unsub => unsub());
                    worldStateListeners = {};
                    if (typeof EnemyNetworkManager !== 'undefined') EnemyNetworkManager.clearAll();

                    gameState.mapMode = 'underworld';
                    chunkManager.setWorldTile(newX, newY, '.');
                    chunkManager.setWorldTile(newX, newY - 1, '🪜');

                    gameState.player.x = newX;
                    gameState.player.y = newY;

                    updateRegionDisplay();
                    gameState.mapDirty = true;
                    render();
                    syncPlayerState();
                    await finalizeMapTransition();
                    return;

                case 'underworld_exit':
                    logMessage("{cyan:You grab the rope and climb back to the surface.}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();

                    chunkManager.loadedChunks = {};
                    chunkManager.worldState = {};
                    Object.values(worldStateListeners).forEach(unsub => unsub());
                    worldStateListeners = {};
                    if (typeof EnemyNetworkManager !== 'undefined') EnemyNetworkManager.clearAll();

                    gameState.mapMode = 'overworld';
                    gameState.player.x = newX;
                    gameState.player.y = newY;

                    updateRegionDisplay();
                    gameState.mapDirty = true;
                    render();
                    syncPlayerState();
                    await finalizeMapTransition();
                    return;

                case 'workbench':
                    if (_recordLoreDiscovery(tileId)) {
                        logMessage("{gold:You found a workbench! +10 XP}");
                        if (typeof grantXp === 'function') grantXp(10);
                        triggerDebouncedSave();
                    }
                    if (typeof openCraftingModal === 'function') openCraftingModal('workbench');
                    return;

                case 'village_entrance': {
                    if (_recordLoreDiscovery(tileId)) {
                        logMessage("{gold:You've discovered a safe haven village! +100 XP}");
                        if (typeof grantXp === 'function') grantXp(100);
                    }
                    gameState.mapMode = 'castle';
                    gameState.currentCastleId = tileData.getVillageId(newX, newY);
                    gameState.overworldExit = { x: gameState.player.x, y: gameState.player.y };
                    chunkManager.generateCastle(gameState.currentCastleId, 'SAFE_HAVEN');
                    const villageSpawn = chunkManager.castleSpawnPoints[gameState.currentCastleId];
                    gameState.player.x = villageSpawn.x;
                    gameState.player.y = villageSpawn.y;
                    gameState.instancedEnemies = [];
                    gameState.friendlyNpcs = JSON.parse(JSON.stringify(chunkManager.friendlyNpcs?.[gameState.currentCastleId] || []));
                    logMessage("{green:You enter the peaceful village.}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();

                    updateRegionDisplay();
                    gameState.mapDirty = true;
                    render();
                    syncPlayerState();
                    await finalizeMapTransition();
                    return;
                }

                case 'cooking_fire':
                    logMessage("You sit by the fire. The warmth is inviting.");
                    if (typeof openCraftingModal === 'function') openCraftingModal('cooking');
                    return;

                case 'landmark_cave': {
                    if (_recordLoreDiscovery(tileId)) {
                        logMessage("{gold:You stare into the abyss... and it stares back. +100 XP}");
                        if (typeof grantXp === 'function') grantXp(100);
                    }
                    gameState.mapMode = 'dungeon';
                    gameState.currentCaveId = 'cave_landmark';
                    gameState.overworldExit = { x: gameState.player.x, y: gameState.player.y };
                    const epicMap = chunkManager.generateCave(gameState.currentCaveId);
                    gameState.currentCaveTheme = chunkManager.caveThemes[gameState.currentCaveId];
                    for (let y = 0; y < epicMap.length; y++) {
                        const x = epicMap[y].indexOf('>');
                        if (x !== -1) {
                            gameState.player.x = x;
                            gameState.player.y = y;
                            break;
                        }
                    }
                    const epicEnemies = chunkManager.caveEnemies[gameState.currentCaveId] || [];
                    gameState.instancedEnemies = JSON.parse(JSON.stringify(epicEnemies));
                    logMessage("{purple:You descend into The Maw.}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();

                    updateRegionDisplay();
                    gameState.mapDirty = true;
                    render();
                    syncPlayerState();
                    await finalizeMapTransition();
                    return;
                }

                case 'canoe':
                    if (_recordLoreDiscovery(tileId)) {
                        logMessage("{gold:You found a canoe! +10 XP}");
                        if (typeof grantXp === 'function') grantXp(10);
                    }
                    gameState.player.isBoating = true;
                    logMessage("{blue:You get in the canoe.}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(0.2, 0.05, 500);
                    chunkManager.setWorldTile(newX, newY, getBaseTerrain(newX, newY));
                    triggerDebouncedSave({ isBoating: true });
                    break;

                case 'sailing_ship':
                    gameState.player.isSailing = true;
                    logMessage("{blue:You board the ship. The ocean is yours to conquer.}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playNoise(0.3, 0.1, 400);
                    chunkManager.setWorldTile(newX, newY, getBaseTerrain(newX, newY));
                    triggerDebouncedSave({ isSailing: true });
                    break;

                case 'mini_dungeon_entrance':
                case 'dungeon_entrance': {
                    if (_recordLoreDiscovery(tileId)) {
                        logMessage(`{gold:You've discovered ${tileData.name ? 'the ' + tileData.name : 'a cave entrance'}! +10 XP}`);
                        if (typeof grantXp === 'function') grantXp(10);
                    }
                    gameState.mapMode = 'dungeon';
                    gameState.currentCaveId = typeof tileData.getCaveId === 'function'
                        ? tileData.getCaveId(newX, newY)
                        : `mini_${(tileData.theme || 'cave').toLowerCase()}_${newX}_${newY}`;
                    gameState.overworldExit = { x: gameState.player.x, y: gameState.player.y };

                    const caveMap = chunkManager.generateCave(gameState.currentCaveId);
                    gameState.currentCaveTheme = chunkManager.caveThemes[gameState.currentCaveId];
                    for (let y = 0; y < caveMap.length; y++) {
                        const x = caveMap[y].indexOf('>');
                        if (x !== -1) {
                            gameState.player.x = x;
                            gameState.player.y = y;
                            break;
                        }
                    }
                    const baseEnemies = chunkManager.caveEnemies[gameState.currentCaveId] || [];
                    gameState.instancedEnemies = JSON.parse(JSON.stringify(baseEnemies));

                    logMessage("You enter the " + (CAVE_THEMES[gameState.currentCaveTheme]?.name || tileData.name || 'cave') + "...");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();

                    updateRegionDisplay();
                    gameState.mapDirty = true;
                    render();
                    syncPlayerState();
                    await finalizeMapTransition();
                    return;
                }

                case 'dungeon_exit':
                    if (typeof exitToOverworld === 'function') exitToOverworld("You emerge back into the sunlight.");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();
                    return;

                case 'landmark_castle': {
                    if (_recordLoreDiscovery(tileId)) {
                        logMessage("{gold:You've discovered the FORGOTTEN FORTRESS! +100 XP}");
                        if (typeof grantXp === 'function') grantXp(100);
                    }
                    gameState.mapMode = 'castle';
                    gameState.currentCastleId = tileData.getCastleId(newX, newY);
                    gameState.overworldExit = { x: gameState.player.x, y: gameState.player.y };
                    chunkManager.generateCastle(gameState.currentCastleId, 'GRAND_FORTRESS');

                    const landmarkSpawn = chunkManager.castleSpawnPoints[gameState.currentCastleId];
                    gameState.player.x = landmarkSpawn.x;
                    gameState.player.y = landmarkSpawn.y;
                    gameState.friendlyNpcs = JSON.parse(JSON.stringify(chunkManager.friendlyNpcs?.[gameState.currentCastleId] || []));

                    const baseLandmarkEnemies = chunkManager.castleEnemies[gameState.currentCastleId] || [];
                    gameState.instancedEnemies = JSON.parse(JSON.stringify(baseLandmarkEnemies));

                    logMessage("{red:You enter the imposing fortress...}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playMagic();

                    updateRegionDisplay();
                    gameState.mapDirty = true;
                    render();
                    syncPlayerState();
                    await finalizeMapTransition();
                    return;
                }

                case 'castle_entrance': {
                    if (_recordLoreDiscovery(tileId)) {
                        logMessage("{gold:You've discovered a castle entrance! +10 XP}");
                        if (typeof grantXp === 'function') grantXp(10);
                    }
                    gameState.mapMode = 'castle';
                    gameState.currentCastleId = tileData.getCastleId(newX, newY);
                    gameState.overworldExit = { x: gameState.player.x, y: gameState.player.y };
                    chunkManager.generateCastle(gameState.currentCastleId);
                    const spawn = chunkManager.castleSpawnPoints[gameState.currentCastleId];
                    gameState.player.x = spawn.x;
                    gameState.player.y = spawn.y;
                    gameState.friendlyNpcs = JSON.parse(JSON.stringify(chunkManager.friendlyNpcs?.[gameState.currentCastleId] || []));

                    const baseCastleEnemies = chunkManager.castleEnemies[gameState.currentCastleId] || [];
                    gameState.instancedEnemies = JSON.parse(JSON.stringify(baseCastleEnemies));

                    logMessage("You enter the castle grounds.");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();

                    updateRegionDisplay();
                    gameState.mapDirty = true;
                    render();
                    syncPlayerState();
                    await finalizeMapTransition();
                    return;
                }

                case 'castle_exit':
                    if (typeof exitToOverworld === 'function') exitToOverworld("You leave the castle.");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();
                    return;

                case 'dark_castle_entrance': {
                    if (_recordLoreDiscovery(tileId)) {
                        logMessage("{gold:You've discovered a ruined fortress. Evil stirs within... +25 XP}");
                        if (typeof grantXp === 'function') grantXp(25);
                    }
                    gameState.mapMode = 'castle';
                    gameState.currentCastleId = tileData.getCastleId(newX, newY);
                    gameState.overworldExit = { x: gameState.player.x, y: gameState.player.y };

                    chunkManager.generateCastle(gameState.currentCastleId);
                    const darkSpawn = chunkManager.castleSpawnPoints[gameState.currentCastleId];
                    gameState.player.x = darkSpawn.x;
                    gameState.player.y = darkSpawn.y;

                    gameState.friendlyNpcs = [];
                    const baseDarkEnemies = chunkManager.castleEnemies[gameState.currentCastleId] || [];
                    gameState.instancedEnemies = JSON.parse(JSON.stringify(baseDarkEnemies));

                    logMessage("{red:You enter the dark fortress. Weapons drawn.}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playWarning();

                    updateRegionDisplay();
                    gameState.mapDirty = true;
                    render();
                    syncPlayerState();
                    await finalizeMapTransition();
                    return;
                }

                case 'castle_landmark':
                    return;

                case 'lore':
                    if (_recordLoreDiscovery(tileId)) {
                        logMessage("{gold:You've found an old signpost! +10 XP}");
                        if (typeof grantXp === 'function') grantXp(10);
                        triggerDebouncedSave();
                    }
                    if (Array.isArray(tileData.message)) {
                        const currentTurn = Math.floor((gameState.time.day * 1440 + gameState.time.hour * 60 + gameState.time.minute) / TURN_DURATION_MINUTES);
                        const messageIndex = currentTurn % tileData.message.length;
                        logMessage(`{gray:${tileData.message[messageIndex]}}`);
                    } else {
                        logMessage(`{gray:${tileData.message}}`);
                    }
                    break;
            }
        }

        // --- 4. HANDLE ITEM PICKUPS ---
        const itemData = ITEM_DATA[newTile];

        // --- MAGIC ITEM GENERATION (Sparkles - Anti-Dupe Transaction Protected!) ---
        if (newTile === '✨') {
            if (gameState.lootedTiles.has(tileId)) {
                logMessage("{gray:Only faint magical dust remains here.}");
            } else {
                const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9;
                if (gameState.player.inventory.length < invCap) {
                    const claimed = await claimWorldTile(newX, newY, '✨');
                    if (!claimed) {
                        logMessage("{gray:Someone else grabbed that artifact before you!}");
                        if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                            chunkManager.setWorldTile(newX, newY, typeof getBaseTerrain === 'function' ? getBaseTerrain(newX, newY) : '.');
                        }
                        gameState.mapDirty = true;
                        render();
                        return;
                    }

                    const dist = Math.sqrt(newX * newX + newY * newY);
                    let tier = 1;
                    if (dist > 1500) tier = 5;
                    else if (dist > 500) tier = 4;
                    else if (dist > 250) tier = 3;
                    else if (dist > 100) tier = 2;

                    const newItem = typeof generateMagicItem === 'function'
                        ? generateMagicItem(tier)
                        : { name: 'Magic Item', type: 'junk', tile: '✨', quantity: 1, isEquipped: false };
                    gameState.player.inventory.push(newItem);

                    let color = "gray";
                    if (newItem._rarity === 'uncommon') color = "green";
                    if (newItem._rarity === 'rare') color = "purple";
                    if (newItem._rarity === 'epic' || newItem._rarity === 'legendary') color = "gold";

                    logMessage(`You picked up a {${color}:${newItem.name}}!`);
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playLootRare();

                    inventoryWasUpdated = true;
                    gameState.lootedTiles.add(tileId);

                    if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                        chunkManager.setWorldTile(newX, newY, typeof getBaseTerrain === 'function' ? getBaseTerrain(newX, newY) : '.');
                    } else if (gameState.mapMode === 'dungeon') {
                        const theme = CAVE_THEMES[gameState.currentCaveTheme] || CAVE_THEMES.ROCK;
                        chunkManager.caveMaps[gameState.currentCaveId][newY][newX] = theme.floor;
                    } else if (gameState.mapMode === 'castle') {
                        chunkManager.castleMaps[gameState.currentCastleId][newY][newX] = '.';
                    }
                    gameState.mapDirty = true;
                } else {
                    logMessage("{red:You see a sparkling item, but your inventory is full!}");
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                }
            }
        } else if (itemData && itemData.type !== 'constructible') {
            const isTileLooted = gameState.lootedTiles.has(tileId);

            const clearLootTile = () => {
                gameState.lootedTiles.add(tileId);
                if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                    const baseTerrain = typeof getBaseTerrain === 'function' ? getBaseTerrain(newX, newY) : '.';
                    chunkManager.setWorldTile(newX, newY, baseTerrain);
                } else if (gameState.mapMode === 'dungeon') {
                    const theme = CAVE_THEMES[gameState.currentCaveTheme] || CAVE_THEMES.ROCK;
                    chunkManager.caveMaps[gameState.currentCaveId][newY][newX] = theme.floor;
                } else if (gameState.mapMode === 'castle') {
                    chunkManager.castleMaps[gameState.currentCastleId][newY][newX] = '.';
                }
                gameState.mapDirty = true;
            };

            if (itemData.type === 'random_lore') {
                const seed = stringToSeed(`${newX},${newY}`);
                const random = Alea(seed);
                const fragment = typeof LORE_FRAGMENTS !== 'undefined' ? LORE_FRAGMENTS[Math.floor(random() * LORE_FRAGMENTS.length)] : "A piece of paper.";
                _hideRiddleInput();
                loreTitle.textContent = "Forgotten Letter";
                loreContent.innerHTML = `<p class="italic text-gray-400 mb-2">You smooth out the paper. The handwriting is faded.</p><p class="font-serif leading-relaxed">"${fragment}"</p>`;
                loreModal.classList.remove('hidden');
                if (typeof AudioSystem !== 'undefined') AudioSystem.playClick();
                clearLootTile();
                inventoryWasUpdated = true;
            } else if (isTileLooted) {
                logMessage(`{gray:You see where a ${itemData.name} once was...}`);
            } else {
                const claimed = await claimWorldTile(newX, newY, newTile);

                if (!claimed) {
                    logMessage("{gray:Someone else grabbed that item before you!}");
                    if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                        chunkManager.setWorldTile(newX, newY, typeof getBaseTerrain === 'function' ? getBaseTerrain(newX, newY) : '.');
                    }
                    gameState.mapDirty = true;
                    render();
                    return;
                }

                if (itemData.type === 'instant') {
                    itemData.effect(gameState, tileId);
                    clearLootTile();
                    inventoryWasUpdated = true;
                    if (typeof renderStats === 'function') renderStats();
                    if (typeof AudioSystem !== 'undefined') AudioSystem.playCoin();
                } else {
                    const existingItem = gameState.player.inventory.find(item => item && item.name === itemData.name && !item.isEquipped);
                    const isStackable = typeof window.isStackableItem === 'function'
                        ? window.isStackableItem(itemData.type)
                        : ['junk', 'consumable', 'trade', 'ingredient', 'quest', 'lore', 'tool', 'ammo'].includes(itemData.type);
                    const invCap = typeof getInventoryCap === 'function' ? getInventoryCap(gameState.player) : 9;

                    if (existingItem && isStackable) {
                        existingItem.quantity++;
                        logMessage(`You picked up a ${itemData.name}.`);
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();

                        inventoryWasUpdated = true;
                        clearLootTile();
                    } else if (gameState.player.inventory.length < invCap) {
                        const itemForDb = {
                            templateId: newTile,
                            name: itemData.name,
                            type: itemData.type,
                            quantity: 1,
                            tile: itemData.tile || newTile,
                            isEquipped: false,
                            damage: itemData.damage || null,
                            defense: itemData.defense || null,
                            slot: itemData.slot || null,
                            statBonuses: itemData.statBonuses ? JSON.parse(JSON.stringify(itemData.statBonuses)) : null,
                            effect: itemData.effect || null,
                            onHit: itemData.onHit || null,
                            spellId: itemData.spellId || null,
                            skillId: itemData.skillId || null,
                            stat: itemData.stat || null,
                            tags: itemData.tags ? [...itemData.tags] : null,
                            _rarity: itemData._rarity || null
                        };
                        gameState.player.inventory.push(itemForDb);

                        logMessage(`You picked up a ${itemData.name}.`);

                        if (itemForDb._rarity === 'legendary' || itemForDb._rarity === 'epic' || itemForDb._rarity === 'rare') {
                            if (typeof AudioSystem !== 'undefined') AudioSystem.playLootRare();
                        } else {
                            if (typeof AudioSystem !== 'undefined') AudioSystem.playStep();
                        }

                        inventoryWasUpdated = true;
                        clearLootTile();
                    } else {
                        logMessage(`{red:You see a ${itemData.name}, but your inventory is full!}`);
                        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
                    }
                }
            }
        }

        // If this was a stationary 'G' loot action, finalize and return without moving or paying terrain costs
        if (isStationaryLoot) {
            if (inventoryWasUpdated && typeof renderInventory === 'function') renderInventory();
            if (typeof render === 'function') render();
            if (typeof endPlayerTurn === 'function') await endPlayerTurn();
            return;
        }

        const totalMoveCost = moveCost + (gameState.player.stamina > moveCost ? weatherMovePenalty : 0);
        const staminaDeficit = totalMoveCost - gameState.player.stamina;
        if (totalMoveCost > gameState.player.stamina && gameState.player.health <= staminaDeficit) {
            logMessage("{red:You're too tired, and pushing on would be fatal!}");
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            return;
        }

        if (gameState.mapMode === 'overworld') {
            const lastDist = Math.sqrt(prevX * prevX + prevY * prevY);
            const currentDist = Math.sqrt(newX * newX + newY * newY);

            if (lastDist < 500 && currentDist >= 500) {
                logMessage("{red:Here, the wilderness becomes untamed and deadly.}");
            } else if (lastDist >= 500 && currentDist < 500) {
                logMessage("{green:This looks familiar. You feel a bit safer.}");
            }
        }

        gameState.mapDirty = true;

        if (typeof AudioSystem !== 'undefined') AudioSystem.playStep(newX);

        // --- VISUAL FOOTSTEPS & SPLASHES ---
        if (typeof ParticleSystem !== 'undefined' && ParticleSystem.createFootstep) {
            let prevTileChar = '.';
            if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
                prevTileChar = chunkManager.getTile(prevX, prevY);
            } else if (gameState.mapMode === 'dungeon') {
                prevTileChar = chunkManager.caveMaps[gameState.currentCaveId]?.[prevY]?.[prevX] || '.';
            } else if (gameState.mapMode === 'castle') {
                prevTileChar = chunkManager.castleMaps[gameState.currentCastleId]?.[prevY]?.[prevX] || '.';
            }

            const isWater = (prevTileChar === '~' || prevTileChar === '≈');

            let particleColor = '#a8a29e';
            if (isWater) particleColor = '#60a5fa';
            else if (prevTileChar === '🌋' || prevTileChar === '🔥') particleColor = '#f97316';
            else if (prevTileChar === '🧊' || gameState.weather === 'snow') particleColor = '#f3f4f6';
            else if (prevTileChar === 'F' || prevTileChar === '.') particleColor = '#4ade80';
            else if (prevTileChar === 'D') particleColor = '#facc15';
            else if (prevTileChar === 'd') particleColor = '#52525b';

            ParticleSystem.createFootstep(prevX, prevY, particleColor, dx, dy, isWater ? 6 : 4);
        }

        if (gameState.player.companion) {
            gameState.player.companion.x = prevX;
            gameState.player.companion.y = prevY;
        }

        gameState.player.x = newX;
        gameState.player.y = newY;

        if (gameState.player.metrics) {
            gameState.player.metrics.stepsTaken = (gameState.player.metrics.stepsTaken || 0) + 1;
        }

        if (gameState.player.stamina >= totalMoveCost) {
            if (totalMoveCost > 0) {
                window.modifyVital('stamina', -totalMoveCost);
                if (moveCost > 1) logMessage(`{gray:Traversing the difficult terrain costs ${totalMoveCost} stamina.}`);
            }
        } else {
            window.modifyVital('stamina', -gameState.player.stamina);
            gameState.screenShake = 10;
            logMessage(`{red:You push yourself to the limit, costing ${staminaDeficit} health!}`);
            if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            window.modifyVital('health', -staminaDeficit);
        }

        if (newTile === '≈') {
            const resistChance = Math.max(0, (10 - gameState.player.endurance)) * 0.01;
            if (Math.random() < resistChance && gameState.player.poisonTurns <= 0) {
                logMessage("{green:You feel sick from the swamp's foul water. You are Poisoned!}");
                gameState.player.poisonTurns = 5;
                triggerStatFlash(statDisplays.health, false);
                if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
            }
        }

        if (gameState.mapMode === 'overworld' || gameState.mapMode === 'underworld') {
            const currentChunkX = Math.floor(gameState.player.x / chunkManager.CHUNK_SIZE);
            const currentChunkY = Math.floor(gameState.player.y / chunkManager.CHUNK_SIZE);
            const prevChunkX = Math.floor(prevX / chunkManager.CHUNK_SIZE);
            const prevChunkY = Math.floor(prevY / chunkManager.CHUNK_SIZE);

            if (currentChunkX !== prevChunkX || currentChunkY !== prevChunkY) {
                for (let y = -3; y <= 3; y++) {
                    for (let x = -3; x <= 3; x++) {
                        chunkManager.listenToChunkState(currentChunkX + x, currentChunkY + y);
                    }
                }

                chunkManager.unloadOutOfRangeChunks(currentChunkX, currentChunkY);

                if (typeof EnemyNetworkManager !== 'undefined') {
                    EnemyNetworkManager.syncChunks(gameState.player.x, gameState.player.y);
                }
            }
        }

        if (typeof passivePerceptionCheck === 'function') passivePerceptionCheck();
        if (typeof triggerAtmosphericFlavor === 'function') triggerAtmosphericFlavor(newTile);

        // --- WHISPERING RUINS ---
        if (['🏛️', '🕍', '⚰️', '🕳️', 'Ω'].includes(newTile) || gameState.mapMode === 'underworld') {
            if (Math.random() < 0.08) {
                const whispers = ["Turn back...", "We starved...", "He is watching...", "So cold...", "Why did you come here?"];
                const msg = whispers[Math.floor(Math.random() * whispers.length)];

                if (typeof ParticleSystem !== 'undefined') {
                    ParticleSystem.createFloatingText(gameState.player.x, gameState.player.y - 1, msg, "#a855f7");
                }
                if (typeof AudioSystem !== 'undefined') {
                    AudioSystem.playTone(800, 'sine', 0.8, 0.05, false, 400);
                }
                logMessage(`{gray:A voice whispers on the wind: "${msg}"}`);
            }
        }

        if (typeof render === 'function') render();
        if (typeof updateRegionDisplay === 'function') updateRegionDisplay();
        if (typeof syncPlayerState === 'function') syncPlayerState();
        if (typeof updateExploration === 'function') updateExploration();

        if (inventoryWasUpdated && typeof renderInventory === 'function') {
            renderInventory();
        }

        if (gameState.player.health <= 0) {
            if (typeof syncPlayerState === 'function') syncPlayerState();
            return;
        }

        if (typeof endPlayerTurn === 'function') await endPlayerTurn();

    } catch (error) {
        console.error("🚨 Critical movement error caught! Unlocking engine to prevent deadlock:", error);
        if (typeof AudioSystem !== 'undefined') AudioSystem.playError();
    } finally {
        isProcessingMove = false;
    }
}

function exitToOverworld(exitMessage) {
    if (!gameState.overworldExit && gameState.mapMode === 'dungeon' && gameState.currentCaveId && !gameState.currentCaveId.startsWith('cave_spire_')) {
        const parts = gameState.currentCaveId.split('_');
        let ex = NaN;
        let ey = NaN;
        if (
            parts.length >= 4 &&
            !isNaN(parseInt(parts[parts.length - 1], 10)) &&
            !isNaN(parseInt(parts[parts.length - 2], 10)) &&
            !isNaN(parseInt(parts[parts.length - 3], 10))
        ) {
            ex = parseInt(parts[parts.length - 3], 10);
            ey = parseInt(parts[parts.length - 2], 10);
        } else if (
            parts.length >= 3 &&
            !isNaN(parseInt(parts[parts.length - 1], 10)) &&
            !isNaN(parseInt(parts[parts.length - 2], 10))
        ) {
            ex = parseInt(parts[parts.length - 2], 10);
            ey = parseInt(parts[parts.length - 1], 10);
        }
        if (!isNaN(ex) && !isNaN(ey)) {
            const landTile = typeof chunkManager !== 'undefined' ? chunkManager.getTile(ex, ey) : '.';
            if (landTile !== '~' && landTile !== '▓') {
                gameState.overworldExit = { x: ex, y: ey };
            }
        }
    }

    if (gameState.overworldExit) {
        gameState.player.x = gameState.overworldExit.x;
        gameState.player.y = gameState.overworldExit.y;

        if (typeof chunkManager !== 'undefined') {
            const tileAtFeet = chunkManager.getTile(gameState.player.x, gameState.player.y);
            if (tileAtFeet === '⛵') {
                gameState.player.isSailing = true;
                chunkManager.setWorldTile(gameState.player.x, gameState.player.y, typeof getBaseTerrain === 'function' ? getBaseTerrain(gameState.player.x, gameState.player.y) : '~');
            } else if (tileAtFeet === 'c') {
                gameState.player.isBoating = true;
                chunkManager.setWorldTile(gameState.player.x, gameState.player.y, typeof getBaseTerrain === 'function' ? getBaseTerrain(gameState.player.x, gameState.player.y) : '≈');
            }
        }
    } else {
        logMessage("{gray:You lost your bearings in the dark...}");
        logMessage("...and found your way back to the Village.");
        gameState.player.x = 0;
        gameState.player.y = 0;
    }

    gameState.mapMode = 'overworld';
    gameState.mapDirty = true;

    gameState.currentCaveId = null;
    gameState.currentCastleId = null;
    gameState.overworldExit = null;

    gameState.instancedEnemies = [];
    gameState.friendlyNpcs = [];

    logMessage(exitMessage);
    if (typeof updateRegionDisplay === 'function') updateRegionDisplay();
    if (typeof render === 'function') render();
    if (typeof syncPlayerState === 'function') syncPlayerState();

    finalizeMapTransition();
}

// --- END OF FILE movement.js ---
