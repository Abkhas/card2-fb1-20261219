// Browser boot: load the 1024x640 canvas, start the title or a staged shot, run the fixed-step
// rules loop, route input, play synth cues and render every frame.

import { SCREEN } from './config.js';
import { createTitleState, createRound, stepRound, refreshDerived } from './engine.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render } from './render.js';
import { buildShotState, SHOT_NAMES } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 3);

let state;
let audio = null;
let input = null;

if (shot && SHOT_NAMES.includes(shot)) {
  state = buildShotState(shot, seed);
  render(ctx, state, state.time || 1.2);
  window.__shotReady = true;
} else {
  state = createTitleState();
  audio = createAudio();
  input = createInput(canvas, () => state, (next) => { state = next; }, audio);
  let last = performance.now();
  let elapsed = 0;
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    elapsed += dt;
    if (state.screen === SCREEN.PLAY) {
      const intent = input.intent();
      stepRound(state, dt, intent);
    }
    if (state.events && state.events.length > 0) {
      for (const ev of state.events) audio.playEvent(ev);
      state.events = [];
    }
    render(ctx, state, elapsed);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

window.__freight = {
  getState: () => state,
  setState: (next) => { state = next; },
  buildShotState,
  createRound,
  stepRound,
  refreshDerived,
};
