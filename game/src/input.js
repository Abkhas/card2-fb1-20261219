// Keyboard and mouse input: held movement/sneak/rush/bank intent, discrete tool and NEXT MOVE keys,
// title/caught/won confirm keys and click routing through rendered hit rectangles.

import { SCREEN, TOOLS } from './config.js';
import { insideBoard, toWorld } from './layout.js';
import {
  startCampaign, nextRound, restartRound, recoverFromCaught, useTool, triggerNextMove,
  handleClick, refreshDerived,
} from './engine.js';

function canvasPoint(canvas, ev) {
  const r = canvas.getBoundingClientRect();
  const x = ((ev.clientX - r.left) / r.width) * 1024;
  const y = ((ev.clientY - r.top) / r.height) * 640;
  return { x, y };
}

function defaultTarget(state) {
  const p = state.player;
  const mw = state.ui.mouseWorld;
  if (mw && mw.x > 10 && mw.x < 870 && mw.y > 10 && mw.y < 430) return mw;
  return { x: p.x + Math.cos(p.facing || 0) * 150, y: p.y + Math.sin(p.facing || 0) * 150 };
}

export function createInput(canvas, getState, setState, audio) {
  const keys = new Set();

  function updateMouse(ev) {
    const state = getState();
    const pt = canvasPoint(canvas, ev);
    state.ui.mouseX = pt.x;
    state.ui.mouseY = pt.y;
    state.ui.mouseWorld = insideBoard(pt.x, pt.y) ? toWorld(pt.x, pt.y) : null;
  }

  function onKeyDown(ev) {
    const state = getState();
    const code = ev.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) ev.preventDefault();
    if (audio) audio.unlock();
    if (ev.repeat) {
      keys.add(code);
      return;
    }
    keys.add(code);

    if (state.screen === SCREEN.TITLE) {
      if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') setState(startCampaign(state));
      return;
    }
    if (state.screen === SCREEN.CAUGHT) {
      if (code === 'Space' || code === 'Enter') {
        recoverFromCaught(state);
        setState(state);
      } else if (code === 'KeyR') {
        setState(restartRound(state));
      }
      return;
    }
    if (state.screen === SCREEN.WON) {
      if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') setState(nextRound(state));
      else if (code === 'KeyR') setState(restartRound(state));
      return;
    }
    if (state.screen === SCREEN.PLAY) {
      if (code === 'KeyQ') {
        const t = defaultTarget(state);
        useTool(state, 'lure', t.x, t.y);
        refreshDerived(state, true);
      } else if (code === 'KeyE') {
        const t = defaultTarget(state);
        useTool(state, 'smoke', t.x, t.y);
        refreshDerived(state, true);
      } else if (code === 'Digit1' || code === 'Numpad1') triggerNextMove(state, 1);
      else if (code === 'Digit2' || code === 'Numpad2') triggerNextMove(state, 2);
      else if (code === 'Digit3' || code === 'Numpad3') triggerNextMove(state, 3);
      else if (code === 'Digit4' || code === 'Numpad4') triggerNextMove(state, 4);
      else if (code === 'KeyR') setState(restartRound(state));
      else if (code === 'KeyM' && audio) audio.toggleMute();
    }
  }

  function onKeyUp(ev) {
    keys.delete(ev.code);
  }

  function onMouseMove(ev) {
    updateMouse(ev);
  }

  function onMouseDown(ev) {
    if (audio) audio.unlock();
    updateMouse(ev);
    const state = getState();
    const pt = canvasPoint(canvas, ev);
    const next = handleClick(state, pt.x, pt.y);
    if (next !== state) setState(next);
  }

  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('blur', onBlur);

  function intent() {
    const right = keys.has('KeyD') || keys.has('ArrowRight');
    const left = keys.has('KeyA') || keys.has('ArrowLeft');
    const down = keys.has('KeyS') || keys.has('ArrowDown');
    const up = keys.has('KeyW') || keys.has('ArrowUp');
    return {
      moveX: (right ? 1 : 0) - (left ? 1 : 0),
      moveY: (down ? 1 : 0) - (up ? 1 : 0),
      sneak: keys.has('Space'),
      rush: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      bank: keys.has('KeyF'),
    };
  }

  function destroy() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('blur', onBlur);
  }

  return { intent, destroy, keys };
}
