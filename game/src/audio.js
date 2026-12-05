// Tiny WebAudio blips, all synthesised at runtime. Nothing is loaded and nothing is muted by default.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function tone(freq, to, duration, type = 'sine', gain = 0.06, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + duration);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function event(ev) {
    if (!ctx || muted) return;
    switch (ev.type) {
      case 'launch': tone(280, 620, 0.35, 'triangle', 0.07); break;
      case 'scan-start': tone(420, 980, 0.45, 'sine', 0.05); break;
      case 'discovery':
        tone(660, 670, 0.28, 'sine', 0.07);
        tone(880, 890, 0.34, 'sine', 0.06, 0.1);
        tone(1320, 1330, 0.5, 'sine', ev.rare ? 0.08 : 0.04, 0.22);
        break;
      case 'bump': tone(150, 55, 0.24, 'sawtooth', 0.09); break;
      case 'refuel-start': tone(180, 340, 0.7, 'triangle', 0.05); break;
      case 'refuel-full': tone(520, 780, 0.25, 'sine', 0.05); break;
      case 'cache-fuel': tone(480, 900, 0.25, 'square', 0.035); break;
      case 'cache-repair': tone(380, 760, 0.3, 'triangle', 0.05); break;
      case 'win':
        [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.55, 'sine', 0.06, i * 0.16));
        break;
      case 'lose':
        [440, 330, 220].forEach((f, i) => tone(f, f * 0.8, 0.5, 'triangle', 0.06, i * 0.2));
        break;
      default: break;
    }
  }

  return {
    unlock,
    event,
    toggle() { muted = !muted; return muted; },
    isMuted() { return muted; },
  };
}
