export const PilotChapter = {
  id: 'chapter-0-route9',
  name: 'Chapter 0: Route 9 Barricade',
  version: '0.1.0',
  dependencies: [],

  init(ctx) {
    ctx.log('Rain drums against rusted sheet metal along Route 9. A barrel fire flickers ahead.', 'story');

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

    // Scavengeable supply crate (custom interaction without dialogue)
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

    // Story NPC: Elena
    ctx.spawnEntity({
      id: 'npc-elena',
      name: 'Elena',
      position: [4.5, 0, -1],
      color: 0x8f5d48,
      shape: 'humanoid',
      interactable: true,
      dialogueId: 'elena_intro',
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
              ? '"Fever broke an hour ago. Thanks to you. If you head north toward the rail yard, tell me first—I\'m coming with you."'
              : '"Keep your voice down. Something moved past the guardrail five minutes ago."',
          choices: [{ label: 'Leave her to the watch.', next: null }],
        },
      },
    });
  },
};
