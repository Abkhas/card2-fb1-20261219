// Four authored rounds of The Velvet Freight. Every wall, door, cover object, loot item,
// warden route, bank chute, clatter zone, exit and par time below is real level data.

import { GRID_W, GRID_H, TILE, BOARD_W, BOARD_H } from './config.js';
import { makeCover } from './cover.js';
import { makeWarden } from './wardens.js';

function parseMap(rows, name) {
  if (rows.length !== GRID_H) throw new Error(`${name}: map needs ${GRID_H} rows, got ${rows.length}`);
  const grid = rows.map((row, r) => {
    if (row.length !== GRID_W) throw new Error(`${name}: row ${r} needs ${GRID_W} columns, got ${row.length}`);
    return row.split('');
  });
  return grid;
}

function buildLevel(def) {
  const grid = parseMap(def.map, def.name);
  return {
    ...def,
    grid,
    covers: def.covers.map((c) => makeCover(c.id, c.kind, c.x, c.y, c.w, c.h)),
    loot: def.loot.map((l) => ({ ...l, taken: false, banked: false, lost: false })),
    wardens: def.wardens.map((w) => makeWarden(w.id, w.name, w.kind, w.waypoints, w.startIndex ?? 0)),
  };
}

export const LEVELS = [
  buildLevel({
    id: 'baggage',
    round: 1,
    name: 'BAGGAGE CAR',
    shortName: 'BAGGAGE',
    subtitle: 'Learn the patrols. Take the three cases.',
    par: 90,
    start: { x: 70, y: 80 },
    exit: { x: 796, y: 270, w: 64, h: 136, zone: { x: 806, y: 280, w: 44, h: 116 }, label: 'EXIT' },
    bank: { x: 440, y: 204, w: 34, h: 20, radius: 50, label: 'BANK' },
    clatterZones: [
      { x: 20, y: 200, w: 200, h: 40, label: 'CLATTER −40%' },
      { x: 20, y: 260, w: 180, h: 160, label: '' },
    ],
    palette: {
      floor: '#ead9b8', floorAlt: '#dcc7a2', wall: '#3a2a4a', wallTop: '#6b547f',
      trim: '#f2bf5e', outside: '#171226', clatter: '#aebfd0', shadow: 'rgba(24, 18, 42, 0.30)',
    },
    map: [
      '############################################',
      '#............#..............#..............#',
      '#............#..............#..............#',
      '#............#..............#..............#',
      '#............#..............#..............#',
      '#............#..............#..............#',
      '#............#..............#..............#',
      '#............#..............#..............#',
      '#............#..............#..............#',
      '######D##############D##############D#######',
      '#..........................................#',
      '#..........................................#',
      '#####D############D###############D#########',
      '#.........#..............#.................#',
      '#.........#..............#.................#',
      '#.........#..............#.................#',
      '#.........#..............#.................#',
      '#.........#..............#.................#',
      '#.........#..............#.................#',
      '#.........#..............#.................#',
      '#.........#..............#.................#',
      '############################################',
    ],
    covers: [
      { id: 'l1-c1', kind: 'trunk', x: 150, y: 100 },
      { id: 'l1-c2', kind: 'hamper', x: 520, y: 90 },
      { id: 'l1-c3', kind: 'curtain', x: 700, y: 100 },
      { id: 'l1-c4', kind: 'cage', x: 100, y: 340 },
      { id: 'l1-c5', kind: 'pile', x: 300, y: 350 },
      { id: 'l1-c6', kind: 'trunk', x: 660, y: 340 },
      { id: 'l1-c7', kind: 'curtain', x: 560, y: 200, h: 38 },
    ],
    loot: [
      { id: 'l1-jewel', kind: 'jewel', x: 460, y: 70 },
      { id: 'l1-bonds', kind: 'bonds', x: 790, y: 80 },
      { id: 'l1-flask', kind: 'flask', x: 430, y: 360 },
    ],
    wardens: [
      {
        id: 'hale', name: 'HALE', kind: 'conductor', startIndex: 0,
        waypoints: [{ x: 300, y: 220, wait: 1.2 }, { x: 780, y: 220, wait: 1.6 }],
      },
      {
        id: 'moss', name: 'MOSS', kind: 'inspector', startIndex: 0,
        waypoints: [
          { x: 450, y: 90, wait: 1.2 }, { x: 430, y: 180, wait: 0.2 }, { x: 430, y: 220, wait: 0.3 },
          { x: 700, y: 220, wait: 0.3 }, { x: 730, y: 220, wait: 0.3 }, { x: 730, y: 190, wait: 0.2 },
          { x: 730, y: 90, wait: 1.4 }, { x: 730, y: 190, wait: 0.2 }, { x: 730, y: 220, wait: 0.3 },
          { x: 700, y: 220, wait: 0.3 }, { x: 430, y: 220, wait: 0.2 }, { x: 430, y: 180, wait: 0.2 },
        ],
      },
    ],
  }),
  buildLevel({
    id: 'dining',
    round: 2,
    name: 'DINING CAR',
    shortName: 'DINING',
    subtitle: 'Two wardens share the centre aisle. Use the curtain.',
    par: 85,
    start: { x: 70, y: 70 },
    exit: { x: 796, y: 270, w: 64, h: 136, zone: { x: 806, y: 280, w: 44, h: 116 }, label: 'EXIT' },
    bank: { x: 440, y: 184, w: 34, h: 20, radius: 50, label: 'BANK' },
    clatterZones: [
      { x: 360, y: 180, w: 500, h: 40, label: 'CLATTER −40%', labelX: 560, labelY: 181 },
      { x: 620, y: 240, w: 240, h: 180, label: '' },
    ],
    palette: {
      floor: '#f4e0c2', floorAlt: '#e4c9a0', wall: '#3d2438', wallTop: '#6f3f5f',
      trim: '#f2bf5e', outside: '#1a1220', clatter: '#b7c6d6', shadow: 'rgba(34, 20, 40, 0.30)',
    },
    map: [
      '############################################',
      '#.............#...............#............#',
      '#.............#...............#............#',
      '#.............#...............#............#',
      '#.............#...............#............#',
      '#.............#...............#............#',
      '#.............#...............#............#',
      '#.............#...............#............#',
      '#######D##############D#############D#######',
      '#..........................................#',
      '#..........................................#',
      '######D#############D##############D########',
      '#...........#...............#..............#',
      '#...........#...............#..............#',
      '#...........#...............#..............#',
      '#...........#...............#..............#',
      '#...........#...............#..............#',
      '#...........#...............#..............#',
      '#...........#...............#..............#',
      '#...........#...............#..............#',
      '#...........#...............#..............#',
      '############################################',
    ],
    covers: [
      { id: 'l2-c1', kind: 'trunk', x: 150, y: 100 },
      { id: 'l2-c2', kind: 'hamper', x: 540, y: 80 },
      { id: 'l2-c3', kind: 'curtain', x: 330, y: 200, h: 38 },
      { id: 'l2-c4', kind: 'cage', x: 120, y: 330 },
      { id: 'l2-c5', kind: 'pile', x: 300, y: 350 },
      { id: 'l2-c6', kind: 'trunk', x: 640, y: 370 },
      { id: 'l2-c7', kind: 'curtain', x: 780, y: 90 },
    ],
    loot: [
      { id: 'l2-jewel', kind: 'jewel', x: 460, y: 80 },
      { id: 'l2-bonds', kind: 'bonds', x: 680, y: 80 },
      { id: 'l2-flask', kind: 'flask', x: 100, y: 290 },
    ],
    wardens: [
      {
        id: 'vey', name: 'VEY', kind: 'steward', startIndex: 0,
        waypoints: [{ x: 240, y: 200, wait: 1.4 }, { x: 600, y: 200, wait: 1.4 }],
      },
      {
        id: 'ollie', name: 'OLLIE', kind: 'brakeman', startIndex: 0,
        waypoints: [
          { x: 400, y: 340, wait: 1.2 }, { x: 410, y: 230, wait: 0.2 }, { x: 410, y: 200, wait: 0.2 },
          { x: 710, y: 200, wait: 0.3 }, { x: 710, y: 230, wait: 0.2 }, { x: 710, y: 340, wait: 1.4 },
          { x: 710, y: 230, wait: 0.2 }, { x: 710, y: 200, wait: 0.2 }, { x: 410, y: 200, wait: 0.2 },
          { x: 410, y: 230, wait: 0.2 },
        ],
      },
    ],
  }),
  buildLevel({
    id: 'mail',
    round: 3,
    name: 'MAIL & VAULT',
    shortName: 'MAIL VAULT',
    subtitle: 'A cross corridor. Curtains break the long sight lines.',
    par: 95,
    start: { x: 70, y: 70 },
    exit: { x: 796, y: 270, w: 64, h: 136, zone: { x: 806, y: 280, w: 44, h: 116 }, label: 'EXIT' },
    bank: { x: 420, y: 224, w: 34, h: 20, radius: 50, label: 'BANK' },
    clatterZones: [
      { x: 620, y: 200, w: 240, h: 40, label: 'CLATTER −40%', labelX: 760 },
      { x: 620, y: 260, w: 240, h: 160, label: '' },
    ],
    palette: {
      floor: '#e2ece8', floorAlt: '#cbdcd8', wall: '#243447', wallTop: '#3f5a72',
      trim: '#f2bf5e', outside: '#101a24', clatter: '#aabccb', shadow: 'rgba(18, 34, 48, 0.30)',
    },
    map: [
      '############################################',
      '#..................#..#....................#',
      '#..................#..#....................#',
      '#..................#..#....................#',
      '#..................#..#....................#',
      '#..................#..#....................#',
      '#..................#..#....................#',
      '#..................#..#....................#',
      '#..................#..#....................#',
      '########D###########..############D#########',
      '#..........................................#',
      '#..........................................#',
      '########D###########..############D#########',
      '#..................#..#....................#',
      '#..................#..#....................#',
      '#..................#..#....................#',
      '#..................#..#....................#',
      '#..................#..#....................#',
      '#..................#..#....................#',
      '#..................#..#....................#',
      '#..................#..#....................#',
      '############################################',
    ],
    covers: [
      { id: 'l3-c1', kind: 'curtain', x: 420, y: 90 },
      { id: 'l3-c2', kind: 'trunk', x: 120, y: 90 },
      { id: 'l3-c3', kind: 'hamper', x: 300, y: 90 },
      { id: 'l3-c4', kind: 'cage', x: 760, y: 120 },
      { id: 'l3-c5', kind: 'pile', x: 200, y: 330 },
      { id: 'l3-c6', kind: 'trunk', x: 620, y: 370 },
      { id: 'l3-c7', kind: 'curtain', x: 520, y: 220, h: 38 },
    ],
    loot: [
      { id: 'l3-jewel', kind: 'jewel', x: 780, y: 80 },
      { id: 'l3-bonds', kind: 'bonds', x: 220, y: 80 },
      { id: 'l3-flask', kind: 'flask', x: 110, y: 350 },
    ],
    wardens: [
      {
        id: 'crane', name: 'CRANE', kind: 'inspector', startIndex: 0,
        waypoints: [
          { x: 200, y: 100, wait: 1.2 }, { x: 170, y: 190, wait: 0.2 }, { x: 170, y: 220, wait: 0.2 },
          { x: 690, y: 220, wait: 0.3 }, { x: 690, y: 190, wait: 0.2 }, { x: 700, y: 100, wait: 1.4 },
          { x: 690, y: 190, wait: 0.2 }, { x: 690, y: 220, wait: 0.3 }, { x: 170, y: 220, wait: 0.2 },
          { x: 170, y: 190, wait: 0.2 },
        ],
      },
      {
        id: 'pike', name: 'PIKE', kind: 'conductor', startIndex: 0,
        waypoints: [
          { x: 150, y: 330, wait: 1.2 }, { x: 170, y: 250, wait: 0.2 }, { x: 170, y: 220, wait: 0.2 },
          { x: 690, y: 220, wait: 0.8, dir: Math.PI }, { x: 690, y: 250, wait: 0.2 }, { x: 700, y: 340, wait: 1.4 },
          { x: 690, y: 250, wait: 0.2 }, { x: 690, y: 220, wait: 0.2 }, { x: 170, y: 220, wait: 0.2 },
          { x: 170, y: 250, wait: 0.2 },
        ],
      },
    ],
  }),
  buildLevel({
    id: 'engine',
    round: 4,
    name: 'NIGHT ENGINE',
    shortName: 'ENGINE',
    subtitle: 'Boiler clatter masks your steps. Alarm seals the exit.',
    par: 110,
    start: { x: 70, y: 70 },
    exit: { x: 796, y: 270, w: 64, h: 136, zone: { x: 806, y: 280, w: 44, h: 116 }, label: 'EXIT' },
    bank: { x: 440, y: 184, w: 34, h: 20, radius: 50, label: 'BANK' },
    clatterZones: [
      { x: 20, y: 180, w: 400, h: 40, label: 'CLATTER −40%' },
      { x: 220, y: 20, w: 300, h: 160, label: 'CLATTER −40%' },
      { x: 520, y: 260, w: 340, h: 160, label: 'CLATTER −40%', labelX: 700 },
    ],
    palette: {
      floor: '#f5d8b8', floorAlt: '#e8c29c', wall: '#3b1f24', wallTop: '#6e3640',
      trim: '#ffb347', outside: '#1c0d12', clatter: '#c2b09c', shadow: 'rgba(48, 22, 22, 0.30)',
    },
    map: [
      '############################################',
      '#..........#..............#................#',
      '#..........#..............#................#',
      '#..........#..............#................#',
      '#..........#..............#................#',
      '#..........#..............#................#',
      '#..........#..............#................#',
      '#..........#..............#................#',
      '#####D############D###############D#########',
      '#..........................................#',
      '#..........................................#',
      '#####D############D###############D#########',
      '#.........#..............#.................#',
      '#.........#..............#.................#',
      '#.........#..............#.................#',
      '#.........#..............#.................#',
      '#.........#..............#.................#',
      '#.........#..............#.................#',
      '#.........#..............#.................#',
      '#.........#..............#.................#',
      '#.........#..............#.................#',
      '############################################',
    ],
    covers: [
      { id: 'l4-c1', kind: 'trunk', x: 140, y: 100 },
      { id: 'l4-c2', kind: 'hamper', x: 300, y: 90 },
      { id: 'l4-c3', kind: 'cage', x: 460, y: 90 },
      { id: 'l4-c4', kind: 'curtain', x: 330, y: 200, h: 38 },
      { id: 'l4-c9', kind: 'curtain', x: 560, y: 200, h: 38 },
      { id: 'l4-c5', kind: 'pile', x: 100, y: 330 },
      { id: 'l4-c6', kind: 'trunk', x: 340, y: 380 },
      { id: 'l4-c7', kind: 'curtain', x: 420, y: 330 },
      { id: 'l4-c8', kind: 'pile', x: 640, y: 370 },
    ],
    loot: [
      { id: 'l4-jewel', kind: 'jewel', x: 400, y: 70 },
      { id: 'l4-bonds', kind: 'bonds', x: 780, y: 80 },
      { id: 'l4-flask', kind: 'flask', x: 150, y: 360 },
    ],
    wardens: [
      {
        id: 'lark', name: 'LARK', kind: 'steward', startIndex: 0,
        waypoints: [{ x: 240, y: 200, wait: 1.2 }, { x: 760, y: 200, wait: 1.4 }],
      },
      {
        id: 'dunn', name: 'DUNN', kind: 'brakeman', startIndex: 0,
        waypoints: [
          { x: 300, y: 340, wait: 1.2 }, { x: 370, y: 230, wait: 0.2 }, { x: 370, y: 200, wait: 0.2 },
          { x: 690, y: 200, wait: 0.3 }, { x: 690, y: 230, wait: 0.2 }, { x: 700, y: 340, wait: 1.4 },
          { x: 690, y: 230, wait: 0.2 }, { x: 690, y: 200, wait: 0.2 }, { x: 370, y: 200, wait: 0.2 },
          { x: 370, y: 230, wait: 0.2 },
        ],
      },
    ],
  }),
];

export function levelCount() {
  return LEVELS.length;
}

export function getLevel(index) {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, index))];
}

export function cellAt(level, col, row) {
  if (row < 0 || row >= GRID_H || col < 0 || col >= GRID_W) return '#';
  return level.grid[row][col];
}

export function isWallCell(level, col, row) {
  return cellAt(level, col, row) === '#';
}

export function isDoorCell(level, col, row) {
  return cellAt(level, col, row) === 'D';
}

export function isWallAt(level, x, y) {
  const col = Math.floor(x / TILE);
  const row = Math.floor(y / TILE);
  return isWallCell(level, col, row);
}

export function tileCenter(col, row) {
  return { x: col * TILE + TILE / 2, y: row * TILE + TILE / 2 };
}

export function tileOf(x, y) {
  return { col: Math.floor(x / TILE), row: Math.floor(y / TILE) };
}

export function doorList(level) {
  const doors = [];
  for (let r = 0; r < GRID_H; r++) {
    for (let c = 0; c < GRID_W; c++) {
      if (level.grid[r][c] === 'D') doors.push({ col: c, row: r, x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 });
    }
  }
  return doors;
}

export function inClatterZone(level, x, y) {
  for (const z of level.clatterZones) {
    if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) {
      if (!isWallAt(level, x, y)) return z;
    }
  }
  return null;
}

export function boardBounds() {
  return { x: 0, y: 0, w: BOARD_W, h: BOARD_H };
}
