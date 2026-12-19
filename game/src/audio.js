// Small WebAudio synth for footsteps, alarm stings, lure bells, bank seals, catches and wins.
// No audio files: every cue is an oscillator or filtered noise burst created on demand.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let unlocked = false;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.2;
    master.connect(ctx.destination);
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (!c) return;
    if (c.state === 'suspended') c.resume().catch(() => {});
    unlocked = true;
  }

  function tone(freq, dur, type = 'sine', gain = 0.5, when = 0, slideTo = null) {
    if (muted || !unlocked) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function noise(dur, gain = 0.3, freq = 900, when = 0, q = 0.8) {
    if (muted || !unlocked) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + when;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  }

  function playEvent(ev) {
    if (!ev) return;
    switch (ev.type) {
      case 'footstep':
        noise(0.06, ev.masked ? 0.12 : 0.24, ev.masked ? 480 : 760, 0, 0.7);
        tone(ev.masked ? 70 : 92, 0.06, 'sine', 0.18, 0, 55);
        break;
      case 'pickup':
        tone(660, 0.09, 'triangle', 0.35, 0);
        tone(990, 0.12, 'triangle', 0.3, 0.07);
        break;
      case 'bank':
        tone(523, 0.12, 'triangle', 0.4, 0);
        tone(659, 0.12, 'triangle', 0.4, 0.09);
        tone(784, 0.14, 'triangle', 0.4, 0.18);
        tone(1047, 0.28, 'sine', 0.45, 0.27);
        noise(0.12, 0.2, 300, 0, 0.6);
        break;
      case 'lureThrow':
        tone(880, 0.08, 'sine', 0.25, 0, 1320);
        break;
      case 'lureLand':
        tone(1320, 0.12, 'sine', 0.35, 0);
        tone(1760, 0.16, 'sine', 0.28, 0.08);
        tone(990, 0.2, 'triangle', 0.22, 0.16);
        break;
      case 'lured':
        tone(660, 0.12, 'triangle', 0.22, 0, 520);
        break;
      case 'smokeThrow':
        noise(0.18, 0.22, 1800, 0, 0.5);
        break;
      case 'smokeLand':
        noise(0.45, 0.3, 700, 0, 0.4);
        tone(180, 0.3, 'sine', 0.2, 0, 90);
        break;
      case 'alert':
        tone(740, 0.1, 'square', 0.2, 0);
        tone(740, 0.1, 'square', 0.2, 0.14);
        break;
      case 'hunt':
      case 'alarm':
        tone(440, 0.22, 'sawtooth', 0.32, 0, 660);
        tone(660, 0.22, 'sawtooth', 0.32, 0.2, 440);
        tone(880, 0.3, 'square', 0.22, 0.42, 660);
        break;
      case 'search':
        tone(520, 0.16, 'triangle', 0.22, 0, 390);
        break;
      case 'searchEnd':
      case 'lureEnd':
        tone(392, 0.14, 'triangle', 0.16, 0, 330);
        break;
      case 'caught':
        tone(180, 0.35, 'sawtooth', 0.4, 0, 70);
        noise(0.25, 0.35, 240, 0, 0.5);
        break;
      case 'recover':
        tone(392, 0.12, 'triangle', 0.3, 0);
        tone(523, 0.14, 'triangle', 0.3, 0.1);
        tone(659, 0.22, 'sine', 0.3, 0.22);
        break;
      case 'win':
        [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.38, i * 0.11));
        tone(1568, 0.5, 'sine', 0.32, 0.55);
        break;
      case 'emptyTool':
      case 'exitSealed':
        tone(140, 0.14, 'square', 0.2, 0, 110);
        break;
      case 'plan':
        tone(620, 0.05, 'square', 0.16, 0);
        break;
      default:
        break;
    }
  }

  return {
    unlock,
    playEvent,
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    isUnlocked() { return unlocked; },
  };
}
