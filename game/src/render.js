// Top-level renderer: textured surround, board, wardens, player, HUD, plates and overlays.

import { VIEW_W, VIEW_H, LAYOUT, SCREEN } from './config.js';
import { drawOutsideTexture } from './art.js';
import { nextMoveCardRect, railToolRect } from './layout.js';
import { drawBoard } from './renderBoard.js';
import { drawWardens } from './renderWardens.js';
import { drawPlayer } from './renderPlayer.js';
import { drawHeader, drawRail, drawNextMoves, drawFooter } from './renderHud.js';
import { drawPlates } from './renderPlates.js';
import { drawTitle } from './renderTitle.js';

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function computeHover(state) {
  const mx = state.ui.mouseX;
  const my = state.ui.mouseY;
  if (state.screen === SCREEN.PLAY) {
    for (let k = 1; k <= 4; k++) {
      if (inRect(mx, my, nextMoveCardRect(k))) return `next-${k}`;
    }
    if (inRect(mx, my, railToolRect('lure'))) return 'tool-lure';
    if (inRect(mx, my, railToolRect('smoke'))) return 'tool-smoke';
  }
  return null;
}

export function render(ctx, state, time = 0) {
  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  state.ui.hitRects = [];
  state.ui.hover = computeHover(state);
  if (state.screen === SCREEN.TITLE) {
    drawTitle(ctx, state, time);
    ctx.restore();
    return;
  }
  drawOutsideTexture(ctx, 0, 0, VIEW_W, VIEW_H, state.level.palette);
  // Subtle carriage rivet lines outside the board.
  ctx.fillStyle = 'rgba(242, 191, 94, 0.18)';
  ctx.fillRect(0, 36, VIEW_W, 1);
  ctx.fillRect(0, 598, VIEW_W, 1);
  drawBoard(ctx, state, time);
  drawWardens(ctx, state, time);
  drawPlayer(ctx, state, time);
  if (state.alarm && state.alarm.level >= 2) {
    const g = ctx.createRadialGradient(512, 300, 120, 512, 320, 640);
    g.addColorStop(0, 'rgba(200, 30, 40, 0)');
    g.addColorStop(0.65, 'rgba(200, 30, 40, 0.10)');
    g.addColorStop(1, 'rgba(200, 30, 40, 0.34)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  drawHeader(ctx, state);
  drawRail(ctx, state);
  drawNextMoves(ctx, state);
  drawFooter(ctx, state);
  drawPlates(ctx, state);
  ctx.restore();
}
