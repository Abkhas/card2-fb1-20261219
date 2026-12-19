// Four warden kinds with distinct patrol speed, vision, memory and lure belief parameters.

import { WARDEN_RADIUS } from './config.js';

export const WARDEN_KINDS = {
  conductor: {
    id: 'conductor',
    label: 'CONDUCTOR',
    visionRange: 176,
    fovDeg: 72,
    patrolSpeed: 56,
    huntSpeed: 108,
    coolRate: 20,
    gainMult: 1.0,
    huntTime: 5.0,
    searchTime: 3.6,
    lureBelief: 70,
    lureHear: 250,
    coat: '#243a6b',
    trim: '#f2bf5e',
    hat: '#16233f',
    skin: '#f0c9a8',
    accent: '#ffd77a',
  },
  inspector: {
    id: 'inspector',
    label: 'INSPECTOR',
    visionRange: 205,
    fovDeg: 62,
    patrolSpeed: 50,
    huntSpeed: 104,
    coolRate: 22,
    gainMult: 1.08,
    huntTime: 5.4,
    searchTime: 4.2,
    lureBelief: 62,
    lureHear: 235,
    coat: '#3b2a4a',
    trim: '#e8e0f2',
    hat: '#1c1428',
    skin: '#e8b48c',
    accent: '#d9b8ff',
  },
  steward: {
    id: 'steward',
    label: 'STEWARD',
    visionRange: 166,
    fovDeg: 82,
    patrolSpeed: 62,
    huntSpeed: 112,
    coolRate: 18,
    gainMult: 0.94,
    huntTime: 4.8,
    searchTime: 3.4,
    lureBelief: 82,
    lureHear: 265,
    coat: '#f4efe4',
    trim: '#b52d63',
    hat: '#b52d63',
    skin: '#f2c6a0',
    accent: '#ff8ab5',
  },
  brakeman: {
    id: 'brakeman',
    label: 'BRAKEMAN',
    visionRange: 150,
    fovDeg: 58,
    patrolSpeed: 68,
    huntSpeed: 116,
    coolRate: 16,
    gainMult: 1.12,
    huntTime: 5.0,
    searchTime: 3.2,
    lureBelief: 66,
    lureHear: 240,
    coat: '#c96a21',
    trim: '#2f3d4f',
    hat: '#2f3d4f',
    skin: '#d99a6c',
    accent: '#ffb020',
  },
};

export const WARDEN_KIND_LIST = Object.values(WARDEN_KINDS);

export function makeWarden(id, name, kindId, waypoints, startIndex = 0) {
  const kind = WARDEN_KINDS[kindId];
  if (!kind) throw new Error(`unknown warden kind: ${kindId}`);
  if (!waypoints || waypoints.length < 2) throw new Error(`warden ${name} needs at least two waypoints`);
  const start = waypoints[startIndex % waypoints.length];
  const next = waypoints[(startIndex + 1) % waypoints.length];
  return {
    id,
    name,
    kind: kindId,
    x: start.x,
    y: start.y,
    facing: Math.atan2(next.y - start.y, next.x - start.x),
    radius: WARDEN_RADIUS,
    waypoints: waypoints.map((w) => ({ x: w.x, y: w.y, wait: w.wait ?? 1.1, dir: w.dir ?? null })),
    patrolIndex: startIndex % waypoints.length,
    patrolDir: 1,
    pauseTimer: start.wait ?? 1.1,
    state: 'PATROL',
    suspicion: 0,
    peakSuspicion: 0,
    coolingFrom: 0,
    coolDelay: 0,
    lastSeen: { x: start.x, y: start.y },
    lastHeard: null,
    huntTimer: 0,
    searchTimer: 0,
    investigateTimer: 0,
    investigateTarget: null,
    belief: 0,
    catchHold: 0,
    canSee: false,
    seenNow: false,
    conePoly: [],
    ghostPoly: [],
    speedBoost: 0,
    returning: false,
    lookAround: 0,
    baseFacing: Math.atan2(next.y - start.y, next.x - start.x),
  };
}

export function wardenKind(warden) {
  return WARDEN_KINDS[warden.kind];
}
