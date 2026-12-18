// Sound, made with oscillators so the game ships no audio files: a dealt card, a flip, a chain,
// a break, a win and a loss. The context starts on the first gesture, as browsers require.

let ctx = null;
let master = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  ctx = new Ctor();
  master = ctx.createGain();
  master.gain.value = 0.22;
  master.connect(ctx.destination);
  return ctx;
}

function tone(freq, duration, type = 'sine', gain = 1, slide = 0) {
  if (muted) return;
  const audio = ensure();
  if (!audio) return;
  if (audio.state === 'suspended') audio.resume();
  const osc = audio.createOscillator();
  const env = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), audio.currentTime + duration);
  env.gain.setValueAtTime(0.0001, audio.currentTime);
  env.gain.exponentialRampToValueAtTime(gain, audio.currentTime + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + duration);
  osc.connect(env);
  env.connect(master);
  osc.start();
  osc.stop(audio.currentTime + duration + 0.02);
}

function noise(duration, gain = 0.5) {
  if (muted) return;
  const audio = ensure();
  if (!audio) return;
  const size = Math.floor(audio.sampleRate * duration);
  const buffer = audio.createBuffer(1, size, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < size; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const env = audio.createGain();
  env.gain.value = gain;
  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1400;
  source.connect(filter);
  filter.connect(env);
  env.connect(master);
  source.start();
}

export const sfx = {
  deal() { noise(0.08, 0.25); },
  snap() { tone(320, 0.09, 'triangle', 0.5); noise(0.05, 0.2); },
  flip() { tone(680, 0.12, 'sine', 0.35, 380); },
  chain(link) { tone(440 + link * 90, 0.16, 'triangle', 0.4); },
  order() { tone(520, 0.14, 'square', 0.2, 180); },
  breakTide() { noise(0.4, 0.6); tone(160, 0.35, 'sawtooth', 0.3, -80); },
  hurt() { tone(180, 0.3, 'sawtooth', 0.35, -90); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.45), i * 110)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.36, 'sine', 0.4), i * 140)); },
  mute(value) { muted = value; },
  resume() { const audio = ensure(); if (audio && audio.state === 'suspended') audio.resume(); },
};
