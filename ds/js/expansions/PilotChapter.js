export const PilotChapter = {
  id: 'chapter-0-route9',
  name: 'Chapter 0: Route 9 Barricade',
  version: '0.4.0',
  persistent: false,
  dependencies: ['sys-camp-roster', 'sys-time-radio'],

  init(ctx) {
    // 1. Configure Zone Atmosphere (Wet Highway + Rain)
    ctx.configureZone({
      zoneTitle: 'Route 9 Barricade',
      groundPattern: 'asphalt_ground',
      weather: 'rain',
      fogNear: 24,
      fogFar: 60,
    });

    // 2. Register Chapter-Specific Items with JournalDossierSystem (if loaded)
    const inventoryService = ctx.getService('inventory');
    if (inventoryService) {
      inventoryService.registerItem('Road Flare', {
        category: 'TOOL',
        description: 'A wax-sealed highway flare. Burns bright crimson even in heavy downpours.',
        usable: true,
        useLabel: 'IGNITE (+6 MORALE)',
        droppable: true,
        onUse: (invCtx) => {
          invCtx.state.removeItem('Road Flare');
          invCtx.state.modifyResource('morale', 6);
          invCtx.log('You strike the flare. Red light hisses across the wet asphalt, pushing the dark back. (+6 Morale)', 'story');
        },
      });

      inventoryService.registerItem('DOT Maintenance Key', {
        category: 'KEY ITEM',
        description: 'A heavy brass key tagged "RT-9 TUNNEL CATWALK." Could bypass the flooded tollbooths.',
        usable: false,
        droppable: false,
      });
    }

    if (!ctx.state.hasFlag('seen_route9_intro')) {
      ctx.state.setFlag('seen_route9_intro', true);
      ctx.log('Rain drums against rusted sheet metal along Route 9. A barrel fire flickers ahead through the mist.', 'story');
      ctx.bus.emit('journal:add', {
        id: 'route9_barricade',
        title: 'Route 9 Overpass',
        status: 'ACTIVE',
        text: 'The northbound lanes are choked with rusted barricades and abandoned wrecks. Someone is keeping a barrel fire alive on the east shoulder.',
      });
    }

    // 3. Highway Layout & Non-Interactable Scenery
    ctx.spawnEntity({
      id: 'route9-road',
      name: 'Route 9 Asphalt',
      prefab: 'road_strip',
      position: [0, 0, -2],
      scale: [8.5, 1, 44],
    });

    // Flickering Barrel Fire
    ctx.spawnEntity({
      id: 'barrel-fire',
      name: 'Barrel Fire',
      subtitle: 'WARMTH',
      prefab: 'barrel_fire',
      position: [3.2, 0, -2.2],
      interactable: true,
      interactRadius: 2.2,
      onInteract: () => {
        if (!ctx.state.hasFlag('warmed_by_route9_fire')) {
          ctx.state.setFlag('warmed_by_route9_fire', true);
          ctx.state.modifyResource('morale', 3);
          ctx.log('You hold numb fingers over the crackling drum until feeling returns. (+3 Morale)', 'info');
        } else {
          ctx.log('Wet cedar pallets hiss and pop inside the oil drum, sending sparks into the rain.', 'story');
        }
      },
    });

    // Barricade Wall & Wrecked Vehicles Blocking the North Lanes
    ctx.spawnEntity({
      id: 'barricade-west',
      name: 'Concrete Jersey Barrier',
      prefab: 'box',
      position: [-2.6, 0, -6.4],
      rotationY: 0.12,
      color: 0x52524c,
      scale: [4.2, 1.05, 0.75],
    });

    ctx.spawnEntity({
      id: 'barricade-east',
      name: 'Rusted Sheet-Metal Barricade',
      prefab: 'box',
      position: [3.5, 0, -6.8],
      rotationY: -0.18,
      color: 0x453b34,
      scale: [3.8, 1.25, 0.6],
    });

    ctx.spawnEntity({
      id: 'wreck-sedan-north',
      name: 'Jackknifed Sedan',
      prefab: 'car',
      position: [-1.4, 0, -8.5],
      rotationY: 1.18,
      color: 0x5c3e35,
      headlights: false,
    });

    // Streetlamps (One working near the barricade, one dark down the road)
    ctx.spawnEntity({
      id: 'lamp-east-lit',
      name: 'Flickering Streetlamp',
      prefab: 'streetlamp',
      position: [5.4, 0, -5.2],
      rotationY: Math.PI,
      lit: true,
    });

    ctx.spawnEntity({
      id: 'lamp-west-dead',
      name: 'Dead Streetlamp',
      prefab: 'streetlamp',
      position: [-5.6, 0, 4.5],
      rotationY: 0,
      lit: false,
    });

    // Tree Line Framing Both Highway Shoulders
    const treePlacements = [
      [-9.5, -10, 0x3b4a2e],
      [-10.8, -5.5, 0x4b5936],
      [-9.2, 0.5, 0x5c4a2e],
      [-10.4, 6.2, 0x3b4a2e],
      [-8.8, 11.0, 0x4b5936],
      [9.4, -9.5, 0x3b4a2e],
      [10.2, -3.8, 0x614b2d],
      [9.6, 2.4, 0x3b4a2e],
      [10.8, 8.2, 0x4b5936],
    ];
    treePlacements.forEach(([x, z, color], idx) => {
      ctx.spawnEntity({
        id: `route9-tree-${idx}`,
        name: 'Roadside Pine',
        prefab: 'tree',
        position: [x, 0, z],
        color,
      });
    });

    // 4. Interactable Scavenge Points & Props
    ctx.spawnEntity({
      id: 'supply-crate',
      name: 'Abandoned Supply Crate',
      subtitle: 'SCAVENGE',
      prefab: 'crate',
      position: [-3.4, 0, 2.8],
      rotationY: 0.35,
      color: 0x6e5d45,
      scale: [1.15, 0.85, 1.15],
      interactable: true,
      interactRadius: 2.3,
      onInteract: () => {
        if (ctx.state.hasFlag('looted_route9_crate')) {
          ctx.log('Nothing left inside the crate but damp newspaper and rusted nails.', 'story');
          return;
        }
        ctx.state.setFlag('looted_route9_crate', true);
        ctx.state.modifyResource('supplies', 2);
        ctx.state.addItem('Road Flare');
        ctx.log('You pry open the crate and salvage 2 cans of rations plus a wax-sealed Road Flare. (+2 Supplies)', 'info');
      },
    });

    ctx.spawnEntity({
      id: 'abandoned-dot-wagon',
      name: 'DOT Utility Wagon',
      subtitle: 'SEARCH',
      prefab: 'car',
      position: [-5.2, 0, -2.4],
      rotationY: 0.32,
      color: 0x6b6343,
      headlights: false,
      interactable: true,
      interactRadius: 3.1,
      dialogueId: 'route9_dot_wagon',
    });

    ctx.spawnEntity({
      id: 'checkpoint-radio-table',
      name: 'Checkpoint Field Table',
      subtitle: 'RADIO / LOG',
      prefab: 'radio_table',
      position: [5.4, 0, 2.2],
      rotationY: -0.7,
      interactable: true,
      interactRadius: 2.4,
      dialogueId: 'route9_checkpoint_table',
    });

    ctx.spawnEntity({
      id: 'exit-north-overpass',
      name: 'Northbound Overpass',
      subtitle: 'TRAVEL',
      prefab: 'zone_exit',
      position: [0.6, 0, -11.8],
      rotationY: 0,
      interactable: true,
      interactRadius: 2.6,
      dialogueId: 'route9_north_exit',
    });

    // 5. Spawn Elena unless she already joined camp
    if (!ctx.state.hasFlag('elena_recruited')) {
      ctx.spawnEntity({
        id: 'npc-elena',
        name: 'Elena',
        subtitle: 'TALK',
        prefab: 'humanoid',
        position: [4.5, 0, -1.1],
        rotationY: -2.1,
        color: 0x8f5d48,
        pantsColor: 0x26292e,
        accentColor: 0x4f4739,
        hairColor: 0x241a15,
        interactable: true,
        interactRadius: 2.5,
        dialogueId: 'elena_intro',
      });
    }

    // 6. Radio Broadcasts
    ctx.registerDialogue('radio_route9_railyard', {
      speaker: 'RAIL YARD DISPATCH [9.60 MHz]',
      entry: 'start',
      nodes: {
        start: {
          text: 'A calm voice cuts over diesel generator hum: "Route 9 overpass, if anyone is still burning barrels out there, the north rail yard has dry roofs and clean rain barrels. Bring trade or bring steady hands—no freeloaders."',
          choices: [
            {
              label: 'Mark the North Rail Yard on your regional map.',
              onSelect: (state, bus) => {
                state.setFlag('unlocked_railyard_lead', true);
                state.modifyResource('morale', 4);
                bus.emit('journal:add', {
                  id: 'lead_railyard',
                  title: 'North Rail Yard Settlement',
                  status: 'ACTIVE LEAD',
                  text: 'A broadcast on 9.60 MHz offered dry roofs and clean rain barrels for anyone bringing trade or steady hands.',
                });
                bus.emit('log:entry', { text: 'New Lead: North Rail Yard Settlement. (+4 Morale)', type: 'info' });
              },
              next: null,
            },
          ],
        },
      },
    });

    ctx.registerDialogue('radio_route9_advisory', {
      speaker: 'AUTOMATED DOT LOOP [4.12 MHz]',
      entry: 'start',
      nodes: {
        start: {
          text: 'A clipped synthetic voice repeats through heavy rain static: "—Route 9 toll plaza closed until further notice. Emergency staging relocated north of mile marker 44. Do not attempt foot passage through the lower tunnel during high water—"',
          choices: [
            { label: 'Switch off the channel.', next: null },
          ],
        },
      },
    });

    ctx.bus.emit('radio:registerEvent', {
      id: 'route9_railyard_broadcast',
      owner: ctx.id,
      frequency: '9.60 MHz',
      title: 'North Rail Yard — Trade & Shelter',
      dialogueId: 'radio_route9_railyard',
      repeatable: false,
    });

    ctx.bus.emit('radio:registerEvent', {
      id: 'route9_advisory_loop',
      owner: ctx.id,
      frequency: '4.12 MHz',
      title: 'DOT Highway 9 Automated Advisory',
      dialogueId: 'radio_route9_advisory',
      repeatable: true,
    });

    // 7. Environmental Dialogues
    ctx.registerDialogue('route9_dot_wagon', {
      speaker: 'DOT UTILITY WAGON',
      entry: (state) => (state.hasFlag('searched_dot_wagon') ? 'empty' : 'start'),
      nodes: {
        start: {
          text: 'A state highway maintenance wagon sits crooked on the shoulder with its driver door hanging open. The cab smells of mildew and spilled coffee. A locked metal clipbox is bolted beneath the passenger seat.',
          choices: [
            {
              tag: '[SCAVENGING 1]',
              label: 'Pry the rusted clipbox latch with a loose wrench from the floorboard.',
              requires: (state) => state.get('traits.scavenging') >= 1,
              onSelect: (state, bus) => {
                state.setFlag('searched_dot_wagon', true);
                state.addItem('DOT Maintenance Key');
                state.modifyTrait('scavenging', 1);
                bus.emit('journal:add', {
                  id: 'dot_key_found',
                  title: 'Tunnel Catwalk Access',
                  status: 'INTEL',
                  text: 'Pulled a DOT Maintenance Key tagged "RT-9 TUNNEL CATWALK" from an abandoned highway wagon.',
                });
                bus.emit('log:entry', { text: 'Found DOT Maintenance Key inside the utility wagon. (+1 Scavenging)', type: 'info' });
              },
              next: 'found_key',
            },
            {
              label: 'Grab a dry wool blanket from the back seat instead.',
              onSelect: (state, bus) => {
                state.setFlag('searched_dot_wagon', true);
                state.modifyResource('supplies', 1);
                bus.emit('log:entry', { text: 'Salvaged dry gear from the back of the wagon. (+1 Supplies)', type: 'info' });
              },
              next: 'found_supplies',
            },
            { label: 'Step back from the wreck.', next: null },
          ],
        },
        found_key: {
          text: 'The latch snaps free. Inside lies a laminated tunnel schematic and a heavy brass key stamped "RT-9 TUNNEL CATWALK."',
          choices: [{ label: 'Pocket the key.', next: null }],
        },
        found_supplies: {
          text: 'You roll up a dry wool blanket and a couple of unopened water pouches tucked beneath the spare tire.',
          choices: [{ label: 'Pack them away.', next: null }],
        },
        empty: {
          text: 'Rain pools on the cracked vinyl seats. Nothing useful left inside.',
          choices: [{ label: 'Leave it.', next: null }],
        },
      },
    });

    ctx.registerDialogue('route9_checkpoint_table', {
      speaker: 'CHECKPOINT FIELD TABLE',
      entry: 'start',
      nodes: {
        start: {
          text: 'A water-warped folding table holds an old shortwave booster and a clipboard weighed down by a lug nut. The last ink entry reads: "Day 14 — North overpass jammed. Pulling back toward the rail yard before dark."',
          choices: [
            {
              tag: '[RADIO]',
              label: 'Hook your hand-crank radio into the booster antenna.',
              onSelect: (_state, bus) => {
                bus.emit('ui:open:radio', {});
              },
              next: null,
            },
            { label: 'Step away from the table.', next: null },
          ],
        },
      },
    });

    ctx.registerDialogue('route9_north_exit', {
      speaker: 'NORTHBOUND OVERPASS',
      entry: 'start',
      nodes: {
        start: {
          text: (state) => {
            if (state.hasFlag('unlocked_railyard_lead') && (state.hasFlag('traded_with_elena') || state.hasItem('DOT Maintenance Key'))) {
              return 'Beyond the wrecked sedan, the highway climbs toward the river tunnel. With the Rail Yard coordinates and catwalk access sorted, you have a clear path north whenever you are ready.';
            }
            if (state.hasFlag('unlocked_railyard_lead')) {
              return 'The northbound road leads toward the Rail Yard, though the lower tollbooths ahead look choked with stalled cars and movement in the rain. Finding a safer bypass—or talking to locals—might save your skin.';
            }
            return 'A green highway sign lists exits ten miles north, half-buried in fog. Heading up the overpass blind without a radio lead or local intel would be a gamble.';
          },
          choices: [
            {
              tag: '[NORTH RAIL YARD]',
              label: 'Head north toward the Rail Yard (Chapter 1 — Coming Next).',
              visibleIf: (state) => state.hasFlag('unlocked_railyard_lead'),
              onSelect: (_state, bus) => {
                bus.emit('log:entry', {
                  text: 'Route to Chapter 1 (North Rail Yard) is charted and ready to link once Chapter1RailYard.js is registered.',
                  type: 'info',
                });
              },
              next: null,
            },
            { label: 'Stay at the Route 9 barricade for now.', next: null },
          ],
        },
      },
    });

    // 8. Elena's Branching Narrative
    ctx.registerDialogue('elena_intro', {
      speaker: 'ELENA',
      npcId: 'elena',
      entry: (state) => (state.hasFlag('met_elena') ? 'revisit' : 'start'),
      nodes: {
        start: {
          text: 'She keeps one hand near a cracked tire iron, eyes fixed on the shadows beyond the treeline. "You\'re breathing, which is a start. My brother took a bad cut climbing the overpass. If you have anything sterile in that pack, name your price."',
          choices: [
            {
              tag: '[GIVE MEDKIT]',
              label: 'Hand over your half-full medkit without asking for anything.',
              visibleIf: (state) => state.hasItem('Medkit (Half-Full)'),
              onSelect: (state, bus) => {
                state.setFlag('met_elena', true);
                state.setFlag('helped_elena_brother', true);
                state.removeItem('Medkit (Half-Full)');
                state.modifyResource('morale', 10);
                state.modifyTrait('empathy', 1);
                state.modifyRelationship('elena', 'Elena', 3, 'Elena will remember your kindness.');
                bus.emit('log:entry', { text: 'Gave Medkit to Elena. (+10 Morale, +1 Empathy)', type: 'info' });
              },
              next: 'gave_meds',
            },
            {
              tag: '[PRAGMATISM 2]',
              label: 'Offer the medkit—only if she shares the safe route through the tunnel.',
              requires: (state) => state.get('traits.pragmatism') >= 2,
              visibleIf: (state) => state.hasItem('Medkit (Half-Full)'),
              onSelect: (state, bus) => {
                state.setFlag('met_elena', true);
                state.setFlag('traded_with_elena', true);
                state.removeItem('Medkit (Half-Full)');
                state.modifyTrait('pragmatism', 1);
                state.modifyRelationship('elena', 'Elena', 1, 'Elena respects your cautious deal.');
                bus.emit('journal:add', {
                  id: 'intel_tunnel',
                  title: 'Route 9 Tunnel Catwalk',
                  status: 'INTEL',
                  text: 'Elena warned that the dead bottleneck at the tollbooths. Keep to the maintenance catwalk above the floodline.',
                });
                bus.emit('log:entry', { text: 'Traded Medkit for tunnel intel. (+1 Pragmatism)', type: 'info' });
              },
              next: 'traded_meds',
            },
            {
              label: 'Keep your distance. "I don\'t have supplies to spare for strangers."',
              onSelect: (state) => {
                state.setFlag('met_elena', true);
                state.modifyResource('morale', -5);
                state.modifyRelationship('elena', 'Elena', -2, 'Elena will remember you turned her away.');
              },
              next: 'refused',
            },
          ],
        },
        gave_meds: {
          text: 'Her shoulders drop an inch as she catches the kit. "People stopped doing favors two winters ago. Stay near the fire as long as you need—we owe you one."',
          choices: [{ label: 'Nod and step back.', next: null }],
        },
        traded_meds: {
          text: 'She studies your face, then gives a sharp nod. "Fair enough. Keep to the maintenance catwalk above the floodline. The dead bottleneck at the tollbooths."',
          choices: [{ label: '"Good to know." End conversation.', next: null }],
        },
        refused: {
          text: 'Her jaw tightens. "Yeah. That\'s the world now. Move along before the fire draws company."',
          choices: [{ label: 'Walk away.', next: null }],
        },
        revisit: {
          text: (state) =>
            state.hasFlag('helped_elena_brother')
              ? '"Fever broke an hour ago. Thanks to you. If you\'re putting together a camp that actually watches each other\'s backs, say the word."'
              : '"Keep your voice down. Something moved past the guardrail five minutes ago."',
          choices: [
            {
              tag: '[RECRUIT]',
              label: '"We could use another pair of eyes. Join our camp."',
              visibleIf: (state) => state.hasFlag('helped_elena_brother') && !state.hasFlag('elena_recruited'),
              onSelect: (state, bus) => {
                state.setFlag('elena_recruited', true);
                bus.emit('camp:recruit', {
                  id: 'elena',
                  name: 'Elena Cross',
                  specialty: 'Scout & Scavenger',
                  health: 95,
                  mood: 82,
                  role: 'scavenge',
                  bio: 'Fiercely protective of her brother; knows every overpass and culvert along Route 9.',
                });
                ctx.removeEntity('npc-elena');
              },
              next: 'recruited',
            },
            { label: 'Leave her to the watch.', next: null },
          ],
        },
        recruited: {
          text: 'She grabs her pack and extinguishes the ember pile with a boot heel. "Lead the way. I\'ll pull my weight."',
          choices: [{ label: 'Welcome her aboard.', next: null }],
        },
      },
    });
  },
};
