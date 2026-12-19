// Shared numbers, prices, timings and palette for The Velvet Freight.
// Every module reads its tuning from here so the cover arithmetic, bot and rules agree.

export const GAME_TITLE = 'THE VELVET FREIGHT';
export const GAME_SUBTITLE = 'A MIDNIGHT BAGGAGE HEIST';
export const GAME_TAGLINE = 'BANK $336 SAFE OR CARRY $420 — CAUGHT LOSES IT ALL';

export const VIEW_W = 1024;
export const VIEW_H = 640;

export const TILE = 20;
export const GRID_W = 44;
export const GRID_H = 22;
export const BOARD_W = GRID_W * TILE;
export const BOARD_H = GRID_H * TILE;

export const LAYOUT = {
  header: { x: 0, y: 0, w: 1024, h: 34 },
  board: { x: 8, y: 38, w: 876, h: 438 },
  rail: { x: 892, y: 38, w: 132, h: 558 },
  nextMove: { x: 8, y: 480, w: 876, h: 116 },
  footer: { x: 0, y: 600, w: 1024, h: 40 },
};

export const PLAYER = {
  radius: 8,
  speedWalk: 118,
  speedSneak: 62,
  speedRush: 184,
  stepInterval: { sneak: 0.56, walk: 0.38, rush: 0.24 },
  noiseRadius: { sneak: 24, walk: 54, rush: 98 },
  lootNoise: 12,
  lootSlow: 0.045,
  sneakVisionFactor: 0.82,
  sneakGainFactor: 0.64,
  rushGainFactor: 1.24,
  bankRange: 50,
};

export const WARDEN_RADIUS = 10;
export const SUSPICIOUS_AT = 20;
export const ALERT_AT = 70;
export const HUNT_AT = 100;
export const CATCH_DISTANCE = 24;
export const CATCH_HOLD = 1.15;

export const BANK = {
  fee: 0.2,
  safeShare: 0.8,
  holdTime: 2.0,
  ringRadius: 100,
  recoverCost: 120,
};

export const TOOLS = {
  lure: { key: 'Q', name: 'LURE', price: 60, charges: 3, flight: 0.36, life: 3.6, hearRadius: 250, range: 260 },
  smoke: { key: 'E', name: 'SMOKE', price: 90, charges: 2, flight: 0.3, life: 3.6, radius: 62, range: 230 },
};

export const ALARM = {
  maxLevel: 3,
  speedPerLevel: 0.15,
  sealAtLevel: 2,
  sealTime: 4.0,
  decayDelay: 9.0,
  lockdownAtLevel: 3,
  lockdownTime: 6.0,
};

export const SUSPICION = {
  coolDelay: 0.35,
  nearMissMinPeak: 45,
  nearMissWindow: 2.8,
  noiseSuspicion: 9,
  noiseSuspicionMax: 22,
};

export const MEDAL_ORDER = ['gold', 'silver', 'bronze'];

export const PALETTE = {
  ink: '#171126',
  ink2: '#211833',
  panel: '#241a38',
  panel2: '#30234a',
  gold: '#f2bf5e',
  goldBright: '#ffd77a',
  cream: '#fff3d6',
  white: '#ffffff',
  muted: '#b8a9cc',
  amber: '#ffb020',
  amberHot: '#ff8a1f',
  red: '#ff3b30',
  redDeep: '#c81e2e',
  green: '#38e08b',
  greenDeep: '#117a52',
  teal: '#2bd9d0',
  blue: '#4f8cff',
  violet: '#9b6bff',
  pink: '#ff5fa2',
  shadow: 'rgba(12, 8, 22, 0.55)',
};

export const FONT = {
  ui: "'Trebuchet MS', 'Segoe UI', Arial, sans-serif",
  display: "Georgia, 'Times New Roman', serif",
  mono: "Consolas, 'Courier New', monospace",
};

export const SCREEN = {
  TITLE: 'title',
  PLAY: 'play',
  CAUGHT: 'caught',
  WON: 'won',
  CAMPAIGN: 'campaign',
};

export const DIRECTIONS = [
  { name: 'E', dx: 1, dy: 0 },
  { name: 'SE', dx: 0.707, dy: 0.707 },
  { name: 'S', dx: 0, dy: 1 },
  { name: 'SW', dx: -0.707, dy: 0.707 },
  { name: 'W', dx: -1, dy: 0 },
  { name: 'NW', dx: -0.707, dy: -0.707 },
  { name: 'N', dx: 0, dy: -1 },
  { name: 'NE', dx: 0.707, dy: -0.707 },
];

export function directionName(angle) {
  const twoPi = Math.PI * 2;
  let a = ((angle % twoPi) + twoPi) % twoPi;
  const index = Math.round(a / (Math.PI / 4)) % 8;
  return DIRECTIONS[index].name;
}

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function roundTo(value, step = 1) {
  return Math.round(value / step) * step;
}
