/**
 * Atmospheric hard-sci-fi frontier field logs & relay transmissions for COLD SIGNAL.
 * Unfolds why Basin Relay 04 went silent and what lies beneath the Sunken Relic Vault.
 */

export const LORE_ENTRIES = [
  {
    id: 'log-01',
    code: 'SIGNAL LOG 01 // GATEWAY PERIMETER',
    title: 'STATIC ON CHANNEL FOUR',
    author: 'DR. M. HALVORSEN — DEEP CORE SURVEY',
    timestamp: 'CYCLE 418.09 // -11 DAYS TO BLACKOUT',
    location: 'FRONTIER GATEWAY',
    body: [
      'The orbital ring started singing three days after we broke the permafrost seam north of Outpost Four. Not radio noise. Acoustic resonance through bedrock, thirty-four hertz, loud enough to rattle coffee mugs off the mess tables.',
      'Command insists the shattered halo overhead is dead slag from the First Transit. Dead slag does not answer seismic pings. Whatever is buried in the northeast basin just woke up and checked its watch.',
    ],
  },
  {
    id: 'log-02',
    code: 'SIGNAL LOG 02 // ISV PALE HARVEST',
    title: 'FALL OF THE PALE HARVEST',
    author: 'CAPT. E. KOWALSKI — ORBITAL FREIGHT COMMAND',
    timestamp: 'CYCLE 424.16 // -5 DAYS TO BLACKOUT',
    location: 'CRASHED ORBITAL FREIGHTER',
    body: [
      'We were sixty kilometers up on a routine thermal-cell drop when every inertial gyro locked hard starboard. No engine fault. No solar flare. A single tight-beam pulse lanced straight up from the basin floor and rewrote our nav bus in two hundred milliseconds.',
      'I brought her down on the eastern snow flat on manual thrusters. Half the hull sheared off against the ridge, and the colony shuttles stopped answering before our engines even cooled.',
    ],
  },
  {
    id: 'log-03',
    code: 'SIGNAL LOG 03 // RELAY ALPHA-09',
    title: 'THE COLD LOCKOUT',
    author: 'ENG. T. SATO — COMMS & GRID OPS',
    timestamp: 'CYCLE 427.03 // -2 DAYS TO BLACKOUT',
    location: 'FROZEN RELAY TOWER',
    body: [
      'I climbed thirty meters of iced-over lattice to cut the hardlines myself. It was not an intrusion from orbit. The local autonomous walkers and Frost-Wasps stopped taking IFF keys from our transponders and started routing telemetry directly into the Monolith Vault.',
      'Three field relays still hold manual override breakers across the valley. If anyone drops into this basin after us, do not trust the silence. Flip all three breakers if you want the vault to show its teeth.',
    ],
  },
  {
    id: 'log-04',
    code: 'SIGNAL LOG 04 // NORTHERN SPIRE',
    title: 'CONTAINMENT PROTOCOL',
    author: 'DIR. V. OKAFOR — SECTOR 04 OVERSEER',
    timestamp: 'CYCLE 428.21 // -6 HOURS TO BLACKOUT',
    location: 'RUINED RELAY SPIRE',
    body: [
      'Final evacuation order issued at 2100. We could not destroy the vault without fracturing the basin shelf, so we pulled the relay grid offline and starved the Monolith of carrier current.',
      'The sentinel units are still running on residual thermal cores, guarding the dark grid like clockwork dogs. Without all three relays bridged, the vault stays asleep. Keep it that way unless you are armed for what sits inside.',
    ],
  },
  {
    id: 'log-05',
    code: 'SIGNAL LOG 05 // MONOLITH VAULT 00',
    title: 'BELOW THE FROST LINE',
    author: 'DR. M. HALVORSEN — FINAL ENTRY',
    timestamp: 'CYCLE 429.02 // BLACKOUT',
    location: 'SUNKEN RELIC VAULT',
    body: [
      'They got it backwards. The Monolith is not a weapon, and the broken ring in the sky was never a shipyard. It was a receiver dish—and this vault is the lighthouse keeper left behind to wait for a reply.',
      'The storm front is already curling over the mountain rim. If you bridge the three relays and crack the guardian shell, listen closely to the frequency underneath the wind. Something out past the dark rim just answered.',
    ],
  },
];

export const CLIMAX_LOG = {
  id: 'log-final',
  code: 'PRIORITY INTERCEPT // MONOLITH VAULT 00',
  title: 'CARRIER WAVE RESTORED',
  author: 'BASIN RELAY 04 — AUTOMATED ARCHIVE',
  timestamp: 'SIGNAL LOCK // PRESENT',
  location: 'CENTRAL MONOLITH',
  body: [
    'Apex Warden neutralized. Containment shunt disengaged. Across the snowfield, the Monolith hums at a clean harmonic—the shattered orbital ring above the horizon briefly catching its pale cyan beam.',
    'Deep-space telemetry confirms an outbound handshake toward Sector 05. The frontier is no longer silent. Wander the basin at your pace—every beacon and skyline belongs to you now.',
  ],
};

export const RELAY_TRANSMISSIONS = [
  {
    header: 'RELAY 01 // PALE HARVEST ONLINE',
    detail: 'AUXILIARY POWER ROUTED TO CENTRAL MONOLITH (1 / 3)',
  },
  {
    header: 'RELAY 02 // ALPHA-09 TOWER ONLINE',
    detail: 'RESONANCE CONDUIT STABILIZING ACROSS BASIN (2 / 3)',
  },
  {
    header: 'ALL RELAYS BRIDGED // MONOLITH AWAKENED',
    detail: 'ATMOSPHERIC SHIFT DETECTED — APEX WARDEN DEPLOYED AT VAULT',
  },
];
