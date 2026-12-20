export const PilotChapter = {
  id: 'chapter-0-route9',
  name: 'Chapter 0: Route 9 Barricade',
  version: '0.2.0',
  persistent: false,
  dependencies: ['sys-camp-roster', 'sys-time-radio'],

  init(ctx) {
    if (!ctx.state.hasFlag('seen_route9_intro')) {
      ctx.state.setFlag('seen_route9_intro', true);
      ctx.log('Rain drums against rusted sheet metal along Route 9. A barrel fire flickers ahead.', 'story');
    }

    // Environment props
    ctx.spawnEntity({
      id: 'barrel-fire',
      name: 'Barrel Fire',
      position: [3, 0, -2],
      color: 0x3b2c26,
      emissive: 0x7a2b0c,
      shape: 'cylinder',
      scale: [0.8, 1.1, 0.8],
      lightColor: 0xff8a3d,
    });

    ctx.spawnEntity({
      id: 'barricade-west',
      name: 'Rusted Barricade',
      position: [-4, 0, -5],
      color: 0x45413b,
      shape: 'box',
      scale: [4.5, 1.2, 0.7],
    });

    ctx.spawnEntity({
      id: 'supply-crate',
      name: 'Abandoned Crate',
      position: [-3, 0, 3],
      color: 0x6e5d45,
      shape: 'box',
      scale: [1.1, 0.8, 1.1],
      interactable: true,
      onInteract: () => {
        if (ctx.state.hasFlag('looted_route9_crate')) {
          ctx.log('Nothing left inside the crate but damp newspaper.', 'story');
          return;
        }
        ctx.state.setFlag('looted_route9_crate', true);
        ctx.state.modifyResource('supplies', 2);
        ctx.log('You pry open the crate and salvage 2 cans of rations. (+2 Supplies)', 'info');
      },
    });

    // Spawn Elena unless she already joined camp and left the barricade
    if (!ctx.state.hasFlag('elena_recruited')) {
      ctx.spawnEntity({
        id: 'npc-elena',
        name: 'Elena',
        position: [4.5, 0, -1],
        color: 0x8f5d48,
        shape: 'humanoid',
        interactable: true,
        dialogueId: 'elena_intro',
      });
    }

    // Inject a Route 9-specific broadcast into TimeRadioSystem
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
                bus.emit('log:entry', { text: 'New Lead: North Rail Yard Settlement. (+4 Morale)', type: 'info' });
              },
              next: null,
            },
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

    // Register Elena's branching narrative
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
