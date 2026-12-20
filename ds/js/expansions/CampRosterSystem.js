const DEFAULT_ROSTER = [
  {
    id: 'player',
    name: 'You (Lead)',
    specialty: 'Coordinator & Navigator',
    health: 100,
    mood: 75,
    role: 'guard',
    bio: 'Keeping the group together one day at a time.',
  },
  {
    id: 'marcus',
    name: 'Marcus Vance',
    specialty: 'Mechanic & Quartermaster',
    health: 90,
    mood: 70,
    role: 'scavenge',
    bio: 'Quiet, methodical, and can coax life out of a dead alternator.',
  },
];

export const CampRosterSystem = {
  id: 'sys-camp-roster',
  name: 'Camp Roster & Daily Roles',
  version: '1.0.0',
  persistent: true,
  dependencies: [],

  init(ctx) {
    const slice = ctx.registerSlice('campRoster', {
      roster: structuredClone(DEFAULT_ROSTER),
    });

    let isOpen = false;

    function getRoster() {
      const data = ctx.state.getSlice('campRoster') || slice;
      return data.roster;
    }

    function emitCampUpdate() {
      const roster = getRoster();
      ctx.bus.emit('camp:updated', { count: roster.length, roster });
    }

    function statusClass(val) {
      if (val >= 70) return 'status-good';
      if (val >= 40) return 'status-warn';
      return 'status-bad';
    }

    const overlay = document.createElement('section');
    overlay.id = 'camp-overlay';
    overlay.className = 'modal-overlay hidden';
    overlay.innerHTML = `
      <div class="modal-box wide panel">
        <div class="modal-header">
          <span>CAMP ROSTER // SURVIVORS &amp; ASSIGNMENTS</span>
          <button class="btn-small" data-action="close">CLOSE [ESC]</button>
        </div>
        <div class="modal-body">
          <div id="camp-summary" class="summary-bar"></div>
          <div id="camp-list" class="card-list"></div>
        </div>
      </div>
    `;
    ctx.mountUI(overlay);

    const summaryEl = overlay.querySelector('#camp-summary');
    const listEl = overlay.querySelector('#camp-list');

    function render() {
      const roster = getRoster();
      const dailyUpkeep = Math.max(1, Math.ceil(roster.length * 0.5));
      const scavengers = roster.filter((m) => m.role === 'scavenge').length;

      summaryEl.innerHTML = `
        <span>SURVIVORS: <strong class="value">${roster.length}</strong></span>
        <span>DAILY UPKEEP: <strong class="value">${dailyUpkeep} SUPPLIES</strong></span>
        <span>SCAVENGING: <strong class="value">${scavengers}</strong></span>
      `;

      listEl.innerHTML = roster
        .map(
          (member) => `
          <div class="data-card">
            <div class="card-main">
              <div class="card-title">
                <span>${member.name}</span>
                <span class="badge ${statusClass(member.health)}">HP ${member.health}%</span>
                <span class="badge ${statusClass(member.mood)}">MOOD ${member.mood}%</span>
              </div>
              <div class="card-meta">${member.specialty}</div>
              <div class="card-sub">${member.bio}</div>
            </div>
            <div class="card-actions">
              <select class="role-select" data-member-id="${member.id}">
                <option value="scavenge" ${member.role === 'scavenge' ? 'selected' : ''}>Scavenge</option>
                <option value="guard" ${member.role === 'guard' ? 'selected' : ''}>Guard</option>
                <option value="rest" ${member.role === 'rest' ? 'selected' : ''}>Rest</option>
              </select>
            </div>
          </div>
        `
        )
        .join('');
    }

    function openModal() {
      ctx.bus.emit('ui:closeAllModals', { except: 'camp' });
      isOpen = true;
      render();
      overlay.classList.remove('hidden');
      ctx.bus.emit('input:lock', { source: 'camp-modal' });
    }

    function closeModal() {
      if (!isOpen) return;
      isOpen = false;
      overlay.classList.add('hidden');
      ctx.bus.emit('input:unlock', { source: 'camp-modal' });
    }

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.dataset?.action === 'close') {
        closeModal();
      }
    });

    overlay.addEventListener('change', (e) => {
      const memberId = e.target.dataset?.memberId;
      if (!memberId) return;
      const member = getRoster().find((m) => m.id === memberId);
      if (member) {
        member.role = e.target.value;
        ctx.log(`${member.name} assigned to ${member.role.toUpperCase()}.`, 'info');
        render();
      }
    });

    ctx.bus.on('camp:recruit', (survivor) => {
      if (!survivor?.id) return;
      const roster = getRoster();
      if (roster.some((m) => m.id === survivor.id)) return;

      roster.push({
        health: 90,
        mood: 75,
        role: 'rest',
        specialty: 'Survivor',
        bio: '',
        ...survivor,
      });

      ctx.log(`${survivor.name} joined your camp.`, 'memory');
      emitCampUpdate();
      if (isOpen) render();
    });

    ctx.bus.on('time:dayPassed', () => {
      const roster = getRoster();
      const upkeep = Math.max(1, Math.ceil(roster.length * 0.5));
      const hadSupplies = ctx.state.data.supplies >= upkeep;
      ctx.state.modifyResource('supplies', -upkeep);

      if (!hadSupplies) {
        ctx.state.modifyResource('morale', -8);
        ctx.log('Camp rations ran short overnight. (-8 Morale)', 'warning');
      }

      let scavenged = 0;
      let guards = 0;

      for (const member of roster) {
        if (member.role === 'scavenge') {
          scavenged += 1;
          member.mood = Math.max(20, member.mood - 4);
        } else if (member.role === 'guard') {
          guards += 1;
        } else if (member.role === 'rest') {
          member.health = Math.min(100, member.health + 12);
          member.mood = Math.min(100, member.mood + 10);
        }
      }

      if (scavenged > 0) {
        ctx.state.modifyResource('supplies', scavenged);
        ctx.log(`Scavenging runs brought back +${scavenged} Supplies.`, 'info');
      }
      if (guards > 0) {
        ctx.state.modifyResource('morale', Math.min(5, guards * 2));
      }

      if (isOpen) render();
    });

    ctx.bus.on('ui:open:camp', () => (isOpen ? closeModal() : openModal()));
    ctx.bus.on('ui:closeAllModals', ({ except } = {}) => {
      if (except !== 'camp') closeModal();
    });
    ctx.bus.on('state:updated', () => {
      emitCampUpdate();
      if (isOpen) render();
    });

    emitCampUpdate();
  },
};
