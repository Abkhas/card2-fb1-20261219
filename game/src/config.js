// Every tuning number, rectangle and colour in one place. The table is a fixed 1024x640 logical
// area; the renderer scales it to the window, so no rule depends on the screen size.

export const W = 1024;
export const H = 640;

/** Life, tide and card economy. */
export const LIFE = 34;
export const LIFE_START_BONUS = 0;
export const TIDE_START = 2;
export const TIDE_MAX = 8;
export const TIDE_PER_TURN = 2;
export const HAND_SIZE = 6;
export const HAND_MAX = 8;

/** One lane breaks when its total reaches the breaker; damage is the overshoot, capped. */
export const DAMAGE_CAP = 6;

/** Chain: +3 for each link past the first, capped at +9. */
export const CHAIN_STEP = 3;
export const CHAIN_CAP = 9;

/** Modifier values, all printed on the table as icons or numbers. */
export const BEACON_BONUS = 2;
export const COUNTER_BONUS = 2;
export const KELP_BONUS = 1;
export const DRIFT_BONUS = 1;
export const UNDERCUT = 2;

/** Rounds between lighthouse beacon turns. */
export const BEACON_EVERY = 2;

/** Where everything sits on the 1024x640 table. */
export const RECTS = {
  topbar: { x: 0, y: 0, w: W, h: 42 },
  rivalPortrait: { x: 14, y: 44, w: 130, h: 130 },
  rivalNext: { x: 154, y: 54, w: 88, h: 118 },
  rivalThen: { x: 252, y: 54, w: 88, h: 118 },
  rivalIntent: { x: 350, y: 44, w: 298, h: 64 },
  captains: { x: 350, y: 112, w: 298, h: 62 },
  rivalLife: { x: 660, y: 44, w: 132, h: 130 },
  incoming: { x: 800, y: 44, w: 204, h: 130 },
  lanes: [
    { x: 20, y: 176, w: 264, h: 222 },
    { x: 296, y: 176, w: 264, h: 222 },
    { x: 572, y: 176, w: 264, h: 222 },
  ],
  beacon: { x: 852, y: 182, w: 152, h: 206 },
  chain: { x: 20, y: 402, w: 840, h: 32 },
  orders: [
    { x: 20, y: 438, w: 264, h: 54 },
    { x: 296, y: 438, w: 264, h: 54 },
    { x: 572, y: 438, w: 264, h: 54 },
  ],
  hand: { x: 126, y: 496, w: 640, h: 144 },
  youLife: { x: 12, y: 490, w: 106, h: 70 },
  youTide: { x: 12, y: 562, w: 106, h: 58 },
  relics: { x: 350, y: 112, w: 298, h: 62 },
  flipButton: { x: 824, y: 496, w: 188, h: 50 },
  endTurn: { x: 824, y: 554, w: 188, h: 60 },
};

export const PALETTE = {
  dawnSky: '#f6c9a0',
  haze: '#e9d3bb',
  stone: '#c9b7a3',
  stoneDark: '#9d8b78',
  slate: '#4a5a68',
  ink: '#1d2733',
  inkSoft: '#3b4b5c',
  paper: '#fbf3e4',
  paperEdge: '#e6d7c0',
  gold: '#e8a53a',
  goldDeep: '#b9761b',
  sea: '#2f6f8f',
  damage: '#c8382f',
  good: '#2f8f5b',
  glass: 'rgba(255,252,244,0.86)',
  glassEdge: 'rgba(255,255,255,0.55)',
  shadow: 'rgba(30,24,18,0.28)',
};

export const FONT = '"Palatino Linotype", "Book Antiqua", Georgia, "Times New Roman", serif';
export const FONT_UI = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

/** Card sizes, in table units. */
export const CARD = {
  lane: { w: 92, h: 128 },
  hand: { w: 120, h: 168 },
  hover: { w: 152, h: 212 },
  rival: { w: 96, h: 136 },
  draft: { w: 128, h: 179 },
};

/** Text must never go under this, at 1024 wide, to survive the 384 shrink. */
export const MIN_TEXT = 15;

export const GAME_TITLE = 'THE TURNING TIDE';
export const GAME_SUBTITLE = 'A HARBOUR DUEL OF TWO-ENDED CARDS';
