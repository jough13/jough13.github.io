export class DialogueSystem {
  constructor(bus, state) {
    this.bus = bus;
    this.state = state;
    /** @type {Map<string, object>} */
    this.dialogues = new Map();
    this.activeTree = null;
    this.activeNodeId = null;

    this.bus.on('dialogue:start', ({ dialogueId }) => this.start(dialogueId));
    this.bus.on('dialogue:select', ({ choiceIndex }) => this.selectChoice(choiceIndex));
  }

  registerDialogue(id, tree) {
    this.dialogues.set(id, tree);
  }

  unregisterDialogue(id) {
    this.dialogues.delete(id);
  }

  start(dialogueId) {
    const tree = this.dialogues.get(dialogueId);
    if (!tree) {
      this.bus.emit('log:entry', { text: `Missing dialogue "${dialogueId}".`, type: 'warning' });
      return;
    }

    this.activeTree = tree;
    const entryNode = typeof tree.entry === 'function' ? tree.entry(this.state) : tree.entry || 'start';
    this.bus.emit('dialogue:opened', { dialogueId });
    this._renderNode(entryNode);
  }

  _renderNode(nodeId) {
    if (!nodeId || !this.activeTree.nodes[nodeId]) {
      this.close();
      return;
    }

    this.activeNodeId = nodeId;
    const node = this.activeTree.nodes[nodeId];
    const text = typeof node.text === 'function' ? node.text(this.state) : node.text;

    const evaluatedChoices = (node.choices || [])
      .filter((choice) => !choice.visibleIf || choice.visibleIf(this.state))
      .map((choice, idx) => {
        const unlocked = !choice.requires || choice.requires(this.state);
        return {
          index: idx,
          label: choice.label,
          tag: choice.tag || null,
          unlocked,
          _raw: choice,
        };
      });

    this.currentChoices = evaluatedChoices;

    const trustScore = this.activeTree.npcId
      ? this.state.getRelationship(this.activeTree.npcId)
      : null;

    this.bus.emit('dialogue:render', {
      speaker: node.speaker || this.activeTree.speaker || 'NARRATOR',
      trustScore,
      text,
      choices: evaluatedChoices.map(({ index, label, tag, unlocked }) => ({
        index,
        label,
        tag,
        unlocked,
      })),
    });
  }

  selectChoice(choiceIndex) {
    if (!this.activeTree || !this.currentChoices) return;
    const picked = this.currentChoices[choiceIndex];
    if (!picked || !picked.unlocked) return;

    const raw = picked._raw;
    if (typeof raw.onSelect === 'function') {
      raw.onSelect(this.state, this.bus);
    }

    const nextNode = typeof raw.next === 'function' ? raw.next(this.state) : raw.next;
    this._renderNode(nextNode);
  }

  close() {
    this.activeTree = null;
    this.activeNodeId = null;
    this.currentChoices = null;
    this.bus.emit('dialogue:closed', {});
  }
}
