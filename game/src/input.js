// Mouse and keyboard, turned into table coordinates and named intents. The game loop asks for
// what happened since the last frame; nothing here knows the rules.

export const INTENT = {
  PLAY: 'play',
  FLIP: 'flip',
  ORDER: 'order',
  END_TURN: 'endTurn',
  DRAFT: 'draft',
  START: 'start',
  HOVER: 'hover',
};

export function createInput(canvas, toTable) {
  const ui = {
    mouse: { x: -1, y: -1 },
    down: false,
    clicks: [],
    keys: [],
  };

  function pos(event) {
    return toTable(event.clientX, event.clientY);
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = pos(event);
    ui.mouse = p;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = pos(event);
    ui.mouse = p;
    ui.down = true;
    ui.dragStart = p;
    if (event.button === 2) ui.rightClick = true;
  });
  canvas.addEventListener('mouseup', (event) => {
    const p = pos(event);
    ui.mouse = p;
    ui.down = false;
    ui.clicks.push({ x: p.x, y: p.y, button: event.button, at: performance.now() });
    ui.dragStart = null;
  });
  canvas.addEventListener('mouseleave', () => {
    ui.mouse = { x: -1, y: -1 };
    ui.down = false;
    ui.dragStart = null;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    ui.keys.push(event.key.toLowerCase());
    if (event.key === ' ') event.preventDefault();
  });
  return ui;
}
