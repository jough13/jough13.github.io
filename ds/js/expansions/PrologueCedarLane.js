export const PrologueCedarLane = {
  id: 'prologue-cedar-lane',
  name: 'Prologue: Cedar Lane (Day 0)',
  version: '1.0.0',
  persistent: false,
  dependencies: ['sys-camp-roster', 'sys-time-radio'],

  init(ctx) {
    // 1. Configure Quiet Day 0 Suburban Atmosphere (Pre-Storm)
    ctx.configureZone({
      zoneTitle: 'Cedar Lane (Day 0)',
      groundPattern: 'suburb_ground',
      weather: 'clear',
      fogNear: 32,
      fogFar: 74,
    });

    // 2. Register Prologue-Specific Items with JournalDossierSystem
    const inventoryService = ctx.getService('inventory');
    if (inventoryService) {
      inventoryService.registerItem('Family Polaroid', {
        category: 'KEEPSAKE',
        description: 'A slightly faded instant photo taken on your back porch last autumn. The edges are soft from being handled.',
        usable: true,
        useLabel: 'LOOK AT PHOTO (+5 MORALE)',
        droppable: false,
        onUse: (invCtx) => {
          if (invCtx.state.hasFlag('looked_at_polaroid_today')) {
            invCtx.log('You tuck the photo safely back inside your coat pocket.', 'story');
            return;
          }
          invCtx.state.setFlag('looked_at_polaroid_today', true);
          invCtx.state.modifyResource('morale', 5);
          invCtx.log('You take a quiet breath and remember what normal mornings felt like. (+5 Morale)', 'memory');
        },
      });

      inventoryService.registerItem('Brass Pocket Compass', {
        category: 'GEAR',
        description: 'Arthur Gable\'s old survey compass. Luminous needle, heavy brass bezel, still dead accurate.',
        usable: false,
        droppable: false,
      });

      inventoryService.registerItem('Highway 9 Exit Sketch', {
        category: 'INTEL',
        description: 'A torn notepad sheet showing back-road cutoffs leading up to the Route 9 overpass.',
        usable: false,
        droppable: false,
      });
    }

    if (!ctx.state.hasFlag('seen_cedar_lane_intro')) {
      ctx.state.setFlag('seen_cedar_lane_intro', true);
      const protagonist = ctx.state.getSlice('protagonist');
      const name = protagonist?.name || 'Alex';

      ctx.log(
        `Cedar Lane is eerily still. No leaf blowers, no delivery vans—only distant sirens past the treeline and the low idle of Marcus's station wagon.`,
        'story'
      );
      ctx.bus.emit('journal:add', {
        id: 'cedar_lane_departure',
        title: 'Leaving Cedar Lane',
        status: 'ACTIVE',
        text: `The power died at 4:17 AM and cell towers are silent. Check in with Marcus by the wagon, grab what you can from the porch and garage, and decide whether to check on Mr. Gable next door before heading toward Route 9, ${name}.`,
      });
    }

    // 3. Street & Neighborhood Scenery (East-West Cul-de-Sac)
    ctx.spawnEntity({
      id: 'cedar-street',
      name: 'Cedar Lane Pavement',
      prefab: 'road_strip',
      position: [0, 0, 2.0],
      rotationY: Math.PI / 2,
      scale: [5.8, 1, 44],
    });

    // Houses facing South (+Z) toward the street so porches and doors face the isometric camera
    ctx.spawnEntity({
      id: 'cedar-home-player',
      name: 'Your House (114 Cedar Ln)',
      subtitle: 'INSPECT',
      prefab: 'house',
      position: [-1.5, 0, -6.4],
      rotationY: 0,
      scale: [6.8, 3.2, 5.2],
      color: 0x8c8778,
      roofColor: 0x3b3532,
      windowsLit: false,
      interactable: true,
      interactRadius: 4.5,
      onInteract: () => {
        ctx.log(
          'The deadbolt is locked and the curtains are drawn. Everything you could carry in one trip is already packed.',
          'story'
        );
      },
    });

    ctx.spawnEntity({
      id: 'cedar-home-arthur',
      name: 'Gable Residence (118 Cedar Ln)',
      prefab: 'house',
      position: [9.8, 0, -6.4],
      rotationY: 0,
      scale: [6.4, 3.1, 5.0],
      color: 0x6b7780,
      roofColor: 0x34383b,
      windowsLit: false,
    });

    ctx.spawnEntity({
      id: 'cedar-home-west',
      name: 'Evacuated Neighbor\'s House (110 Cedar Ln)',
      prefab: 'house',
      position: [-12.2, 0, -6.4],
      rotationY: 0,
      scale: [6.2, 3.0, 5.0],
      color: 0x7d6858,
      roofColor: 0x3b322c,
      windowsLit: false,
    });

    // Dark Streetlamps (Power Grid Down)
    ctx.spawnEntity({
      id: 'cedar-lamp-west',
      name: 'Unlit Streetlamp',
      prefab: 'streetlamp',
      position: [-7.5, 0, -1.4],
      rotationY: Math.PI / 2,
      lit: false,
    });

    ctx.spawnEntity({
      id: 'cedar-lamp-east',
      name: 'Unlit Streetlamp',
      prefab: 'streetlamp',
      position: [6.8, 0, -1.4],
      rotationY: Math.PI / 2,
      lit: false,
    });

    // Autumn Trees Framing the Yards
    const trees = [
      [-16.5, -3.5, 0x6b4b2a],
      [-7.2, -5.8, 0x4b5936],
      [4.2, -5.8, 0x8a5829],
      [15.2, -4.2, 0x3f4f30],
      [-11.0, 8.2, 0x734d2c],
      [-3.5, 9.4, 0x4b5936],
      [4.0, 9.2, 0x6b4b2a],
      [12.5, 8.4, 0x3f4f30],
    ];
    trees.forEach(([x, z, color], idx) => {
      ctx.spawnEntity({
        id: `cedar-tree-${idx}`,
        name: 'Autumn Yard Tree',
        prefab: 'tree',
        position: [x, 0, z],
        color,
      });
    });

    // 4. Interactable Props & Scavenge Points
    ctx.spawnEntity({
      id: 'cedar-porch-radio',
      name: 'Porch Shortwave Table',
      subtitle: 'RADIO',
      prefab: 'radio_table',
      position: [1.6, 0, -2.5],
      rotationY: 0.15,
      interactable: true,
      interactRadius: 2.3,
      dialogueId: 'cedar_porch_radio',
    });

    ctx.spawnEntity({
      id: 'cedar-garage-crate',
      name: 'Emergency Footlocker',
      subtitle: 'PACK GEAR',
      prefab: 'crate',
      position: [-5.2, 0, -2.8],
      rotationY: -0.2,
      color: 0x695a44,
      scale: [1.2, 0.8, 1.0],
      interactable: true,
      interactRadius: 2.3,
      onInteract: () => {
        if (ctx.state.hasFlag('looted_cedar_footlocker')) {
          ctx.log('Only tangled extension cords and dead D-cell batteries remain in the footlocker.', 'story');
          return;
        }
        ctx.state.setFlag('looted_cedar_footlocker', true);
        ctx.state.modifyResource('supplies', 2);
        ctx.state.addItem('Family Polaroid');
        ctx.log(
          'You pack two dry ration tins from the garage footlocker and slip a Family Polaroid into your coat. (+2 Supplies)',
          'info'
        );
      },
    });

    ctx.spawnEntity({
      id: 'cedar-abandoned-sedan',
      name: 'Neighbor\'s Left-Behind Sedan',
      subtitle: 'SEARCH',
      prefab: 'car',
      position: [6.4, 0, 4.4],
      rotationY: 1.95,
      color: 0x6e4942,
      headlights: false,
      interactable: true,
      interactRadius: 3.0,
      dialogueId: 'cedar_abandoned_sedan',
    });

    // Marcus's Idling Station Wagon
    ctx.spawnEntity({
      id: 'cedar-wagon',
      name: 'Marcus\'s Station Wagon',
      subtitle: 'DEPART',
      prefab: 'car',
      position: [-5.4, 0, 2.2],
      rotationY: Math.PI / 2,
      color: 0x4d5e58,
      headlights: true,
      interactable: true,
      interactRadius: 3.2,
      dialogueId: 'cedar_depart_confirm',
    });

    // Westbound Cul-de-Sac Exit Signpost
    ctx.spawnEntity({
      id: 'cedar-exit-west',
      name: 'Cedar Lane Exit (To Route 9)',
      subtitle: 'TRAVEL',
      prefab: 'zone_exit',
      position: [-14.2, 0, 2.0],
      rotationY: Math.PI / 2,
      interactable: true,
      interactRadius: 2.6,
      dialogueId: 'cedar_depart_confirm',
    });

    // 5. NPCs (Marcus Vance & Neighbor Arthur Gable)
    ctx.spawnEntity({
      id: 'npc-marcus',
      name: 'Marcus Vance',
      subtitle: 'TALK',
      prefab: 'humanoid',
      position: [-2.0, 0, 3.0],
      rotationY: 0.45,
      color: 0x4f5a69,
      pantsColor: 0x26292e,
      accentColor: 0x6e5038,
      hairColor: 0x1f1b18,
      interactable: true,
      interactRadius: 2.5,
      dialogueId: 'cedar_marcus',
    });

    ctx.spawnEntity({
      id: 'npc-arthur',
      name: 'Arthur Gable',
      subtitle: 'TALK',
      prefab: 'humanoid',
      position: [9.0, 0, -1.7],
      rotationY: -0.6,
      color: 0x6b5c4c,
      pantsColor: 0x353430,
      accentColor: 0x47423c,
      hairColor: 0xa6a29a,
      interactable: true,
      interactRadius: 2.5,
      dialogueId: 'cedar_arthur',
    });

    // 6. Day 0 Radio Broadcasts (Auto-cleaned up when leaving Cedar Lane)
    ctx.registerDialogue('radio_cedar_eas', {
      speaker: 'COUNTY EAS LOOP [5.40 MHz]',
      entry: 'start',
      nodes: {
        start: {
          text: 'Three harsh tones cut through the static before a flat recorded voice reads: "Civil Emergency Advisory. Power and cellular restoration time unknown. Residents north of the creek should avoid the interstate and monitor local emergency checkpoints along Route 9."',
          choices: [{ label: 'Note the Route 9 checkpoint and switch off.', next: null }],
        },
      },
    });

    ctx.registerDialogue('radio_cedar_ham', {
      speaker: 'HAM OPERATOR W4-OAK [7.20 MHz]',
      entry: 'start',
      nodes: {
        start: {
          text: 'A crackly voice talks fast over distant wind: "—anyone on Cedar or Maple ridge, don\'t bother with the east bridge. Tractor-trailer jackknifed across all four lanes and folks are walking back on foot. Route 9 northbound is the only road still moving before this rain front drops—"',
          choices: [
            {
              label: 'Log the Route 9 detour in your field journal.',
              onSelect: (state, bus) => {
                state.setFlag('heard_cedar_ham_warning', true);
                state.modifyResource('morale', 3);
                bus.emit('journal:add', {
                  id: 'cedar_ham_route9',
                  title: 'East Bridge Blocked',
                  status: 'INTEL',
                  text: 'Amateur operator W4-OAK warned the east bridge is gridlocked. Route 9 northbound is the clearest way out before the storm hits.',
                });
                bus.emit('log:entry', { text: 'Logged Route 9 detour from W4-OAK. (+3 Morale)', type: 'info' });
              },
              next: null,
            },
          ],
        },
      },
    });

    ctx.bus.emit('radio:registerEvent', {
      id: 'cedar_eas_loop',
      owner: ctx.id,
      frequency: '5.40 MHz',
      title: 'County Civil Emergency Loop',
      dialogueId: 'radio_cedar_eas',
      repeatable: true,
    });

    ctx.bus.emit('radio:registerEvent', {
      id: 'cedar_ham_operator',
      owner: ctx.id,
      frequency: '7.20 MHz',
      title: 'Local Ham Chatter (W4-OAK)',
      dialogueId: 'radio_cedar_ham',
      repeatable: false,
    });

    // 7. Interactive & Branching Dialogues
    ctx.registerDialogue('cedar_porch_radio', {
      speaker: 'PORCH SHORTWAVE TABLE',
      entry: 'start',
      nodes: {
        start: {
          text: 'Your folding camp table holds a charging crank, a grease pencil, and a half-cold mug of coffee from 5:00 AM. The receiver LED blinks amber—two active signals are hitting the valley floor.',
          choices: [
            {
              tag: '[RADIO]',
              label: 'Open the Shortwave Transceiver and scan the bands.',
              onSelect: (_state, bus) => {
                bus.emit('ui:open:radio', {});
              },
              next: null,
            },
            { label: 'Leave the table.', next: null },
          ],
        },
      },
    });

    ctx.registerDialogue('cedar_abandoned_sedan', {
      speaker: 'NEIGHBOR\'S SEDAN',
      entry: (state) => (state.hasFlag('searched_cedar_sedan') ? 'empty' : 'start'),
      nodes: {
        start: {
          text: 'The Hendersons\' car sits half off the curb with a flat front tire and its trunk popped open—looks like they piled into another neighbor\'s SUV in a hurry. A glovebox folder and a cloth grocery tote sit on the passenger floor.',
          choices: [
            {
              label: 'Take the grocery tote and check the scribbled map inside the glovebox.',
              onSelect: (state, bus) => {
                state.setFlag('searched_cedar_sedan', true);
                state.modifyResource('supplies', 1);
                state.addItem('Highway 9 Exit Sketch');
                bus.emit('log:entry', {
                  text: 'Salvaged bottled water and a Highway 9 Exit Sketch from the sedan. (+1 Supplies)',
                  type: 'info',
                });
              },
              next: 'searched',
            },
            { label: 'Leave their car untouched.', next: null },
          ],
        },
        searched: {
          text: 'You grab two sealed water bottles, a sleeve of crackers, and a torn notepad page mapping back roads up to the Route 9 overpass.',
          choices: [{ label: 'Close the door quietly.', next: null }],
        },
        empty: {
          text: 'Just crumpled receipts and a child\'s booster seat inside.',
          choices: [{ label: 'Step back.', next: null }],
        },
      },
    });

    ctx.registerDialogue('cedar_marcus', {
      speaker: 'MARCUS VANCE',
      npcId: 'marcus',
      entry: (state) => (state.hasFlag('talked_marcus_cedar') ? 'revisit' : 'start'),
      nodes: {
        start: {
          text: (state) => {
            const origin = state.getSlice('protagonist')?.originId;
            const tail =
              origin === 'paramedic'
                ? '"Glad you grabbed your trauma bag—already heard two wrecks down by the bypass."'
                : origin === 'engineer'
                  ? '"Told you the substation sounded wrong last night. Glad one of us actually filled water jugs."'
                  : '"You know the county cutoffs better than I do, so you\'re calling turns once we clear the ridge."';
            return `Marcus leans against the tailgate of his idling station wagon, wiping grease onto a rag. "Alternator's holding steady and we've got three-quarters of a tank. ${tail} You grab everything from your garage? And did you see old Mr. Gable standing on his lawn?"`;
          },
          choices: [
            {
              label: '"I\'ll check on Arthur and grab the garage locker before we roll out."',
              onSelect: (state) => {
                state.setFlag('talked_marcus_cedar', true);
                state.modifyRelationship('marcus', 'Marcus', 1, 'Marcus appreciates your steady head.');
              },
              next: 'steady',
            },
            {
              tag: '[PRAGMATISM]',
              label: '"We can\'t drag this out—if the highway backs up, we\'re stuck here."',
              onSelect: (state) => {
                state.setFlag('talked_marcus_cedar', true);
                state.modifyTrait('pragmatism', 1);
                state.modifyRelationship('marcus', 'Marcus', 1, 'Marcus agrees we need to move soon.');
              },
              next: 'hurry',
            },
          ],
        },
        steady: {
          text: '"Good call. Don\'t take too long though—sky to the north looks like a wall of rain. Climb into the wagon or meet me at the end of the lane when you\'re ready."',
          choices: [{ label: 'Nod and look around the block.', next: null }],
        },
        hurry: {
          text: '"Fair enough. Grab your emergency locker if you haven\'t already, then tap the wagon hood whenever you want to punch it toward Route 9."',
          choices: [{ label: '"Give me five minutes."', next: null }],
        },
        revisit: {
          text: (state) =>
            state.hasFlag('met_arthur_cedar')
              ? '"Engine\'s warm and the gear\'s strapped down. Say the word and we pull out for Route 9."'
              : '"Still keeping an eye on the corner. Check the porch radio or say goodbye to Mr. Gable if you want—otherwise we can roll out now."',
          choices: [
            {
              tag: '[DEPART FOR ROUTE 9]',
              label: '"Let\'s get out of here before the rain hits."',
              onSelect: () => {
                ctx.transitionToZone('chapter-0-route9', {
                  spawnPosition: { x: 0, y: 0, z: 8 },
                  fadeText: 'CHAPTER 0 // ROUTE 9 BARRICADE — 45 MINUTES LATER',
                  advanceMinutes: 45,
                });
              },
              next: null,
            },
            { label: '"Just a minute longer."', next: null },
          ],
        },
      },
    });

    ctx.registerDialogue('cedar_arthur', {
      speaker: 'ARTHUR GABLE',
      npcId: 'arthur',
      entry: (state) => (state.hasFlag('met_arthur_cedar') ? 'revisit' : 'start'),
      nodes: {
        start: {
          text: 'Your seventy-year-old neighbor stands in a wool cardigan, squinting toward the thin ribbon of smoke rising beyond the creek. "Everyone\'s packing like it\'s a hurricane, but my Clara and I built that porch forty years ago. I\'m not sleeping on a gym cot. You folks really pulling up stakes?"',
          choices: [
            {
              tag: '[SHARE 1 SUPPLY]',
              label: 'Press a ration pack into his hands and tell him to stay tuned to 7.20 MHz.',
              requires: (state) => state.data.supplies >= 1,
              onSelect: (state, bus) => {
                state.setFlag('met_arthur_cedar', true);
                state.setFlag('helped_arthur_cedar', true);
                state.modifyResource('supplies', -1);
                state.modifyResource('morale', 8);
                state.modifyTrait('empathy', 1);
                state.addItem('Brass Pocket Compass');
                state.modifyRelationship('arthur', 'Arthur Gable', 3, 'Arthur Gable will remember you looked out for him.');
                bus.emit('log:entry', {
                  text: 'Shared supplies with Arthur Gable. He gifted you his Brass Pocket Compass. (+8 Morale, +1 Empathy)',
                  type: 'info',
                });
              },
              next: 'helped',
            },
            {
              tag: '[MULTI-TOOL / PRAGMATISM 3]',
              label: 'Brace his loose porch deadbolt and show him how to shut off his main gas valve.',
              requires: (state) => state.hasItem('Steel Multi-Tool') || state.get('traits.pragmatism') >= 3,
              onSelect: (state, bus) => {
                state.setFlag('met_arthur_cedar', true);
                state.setFlag('fortified_arthur_house', true);
                state.modifyResource('morale', 6);
                state.modifyTrait('pragmatism', 1);
                state.addItem('Brass Pocket Compass');
                state.modifyRelationship('arthur', 'Arthur Gable', 2, 'Arthur respects your practical help.');
                bus.emit('log:entry', {
                  text: 'Secured Arthur\'s porch latch and gas shutoff. He gave you his Brass Pocket Compass. (+6 Morale, +1 Pragmatism)',
                  type: 'info',
                });
              },
              next: 'fortified',
            },
            {
              label: '"If you\'re staying, Arthur, can we trade for any spare canned goods or gear?"',
              onSelect: (state, bus) => {
                state.setFlag('met_arthur_cedar', true);
                state.modifyResource('supplies', 1);
                state.modifyTrait('scavenging', 1);
                state.modifyRelationship('arthur', 'Arthur Gable', -1, 'Arthur thought you were a little cold.');
                bus.emit('log:entry', {
                  text: 'Arthur grudgingly parted with a tin of soup from his pantry. (+1 Supplies, +1 Scavenging)',
                  type: 'story',
                });
              },
              next: 'asked_gear',
            },
            {
              label: '"Keep your doors locked and stay off the road, Arthur. Take care of yourself."',
              onSelect: (state) => {
                state.setFlag('met_arthur_cedar', true);
                state.modifyRelationship('arthur', 'Arthur Gable', 0, 'You said a quiet goodbye to Arthur Gable.');
              },
              next: 'farewell',
            },
          ],
        },
        helped: {
          text: 'Arthur swallows hard and fishes a heavy brass compass out of his cardigan pocket. "Take this—used it surveying county lines in the eighties. Won\'t do me much good in a living room, and it might keep you pointed straight."',
          choices: [{ label: '"Stay safe, Arthur."', next: null }],
        },
        fortified: {
          text: 'He tests the solid click of the tightened deadbolt and nods slowly. "Always did have good hands. Here—take my old survey compass. Better on the road than collecting dust on my mantel."',
          choices: [{ label: '"Thank you, Arthur."', next: null }],
        },
        asked_gear: {
          text: 'His expression cools a shade, though he fetches a dented tin from the porch step. "Take it. Just leave the lock alone when you go."',
          choices: [{ label: 'Thank him and step back.', next: null }],
        },
        farewell: {
          text: 'He raises two fingers in a quiet salute. "Drive slow on the county curves. Rain\'s coming."',
          choices: [{ label: 'Head back toward the street.', next: null }],
        },
        revisit: {
          text: (state) =>
            state.hasFlag('helped_arthur_cedar') || state.hasFlag('fortified_arthur_house')
              ? '"I\'ll keep the radio by the armchair, kid. Go on—get ahead of that storm."'
              : '"Storm\'s rolling over the ridge. You ought to be on the road."',
          choices: [{ label: 'Give him a wave.', next: null }],
        },
      },
    });

    ctx.registerDialogue('cedar_depart_confirm', {
      speaker: 'DEPART CEDAR LANE',
      entry: 'start',
      nodes: {
        start: {
          text: (state) => {
            const notes = [];
            if (!state.hasFlag('looted_cedar_footlocker')) {
              notes.push('your emergency footlocker by the garage is still packed');
            }
            if (!state.hasFlag('met_arthur_cedar')) {
              notes.push('you haven\'t spoken with Arthur Gable next door');
            }
            const reminder =
              notes.length > 0
                ? ` Before pulling out, you notice ${notes.join(' and ')}.`
                : ' Everything you can carry is loaded in the back and Marcus is already in the driver\'s seat.';
            return `Dark clouds are banking over the north ridge, and the first cold drops are starting to speckle the windshield.${reminder} Head out toward Route 9?`;
          },
          choices: [
            {
              tag: '[DRIVE TO ROUTE 9]',
              label: 'Climb in and head north toward the Route 9 overpass.',
              onSelect: () => {
                ctx.transitionToZone('chapter-0-route9', {
                  spawnPosition: { x: 0, y: 0, z: 8 },
                  fadeText: 'CHAPTER 0 // ROUTE 9 BARRICADE — 45 MINUTES LATER',
                  advanceMinutes: 45,
                });
              },
              next: null,
            },
            { label: 'Stay on Cedar Lane a little longer.', next: null },
          ],
        },
      },
    });
  },
};
