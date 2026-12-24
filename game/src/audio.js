// Ember Vale audio: every sound is synthesised live with WebAudio —
// a gentle pentatonic music loop, footsteps, pickups, quest chimes.
let ctx = null, master = null, musicTimer = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    startMusic();
  } catch (e) { /* audio is optional; the game plays silently */ }
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }

function tone(freq, dur, type = 'sine', vol = 0.18, slide = 0, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.12, freq = 800) {
  if (!ctx || muted) return;
  const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start();
}

export const sfx = {
  step: () => noise(0.07, 0.05, 500),
  gallop: () => { noise(0.09, 0.1, 300); noise(0.09, 0.08, 240); },
  pickup: () => { tone(880, 0.16, 'sine', 0.16); tone(1318, 0.24, 'sine', 0.14, 0, 0.07); },
  coin: () => tone(1568, 0.18, 'triangle', 0.14),
  quest: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.16, 0, i * 0.11)),
  discover: () => [392, 587, 880].forEach((f, i) => tone(f, 0.5, 'sine', 0.15, 0, i * 0.13)),
  swing: () => noise(0.16, 0.14, 1600),
  hit: () => { tone(160, 0.18, 'square', 0.12, -80); noise(0.12, 0.12, 700); },
  hurt: () => tone(220, 0.25, 'sawtooth', 0.1, -110),
  beacon: () => [440, 660, 880, 1320].forEach((f, i) => tone(f, 0.7, 'sine', 0.15, 0, i * 0.15)),
  talk: () => tone(660, 0.09, 'triangle', 0.1),
  neigh: () => tone(740, 0.35, 'sawtooth', 0.05, -320),
  splash: () => noise(0.25, 0.1, 900),
};

// A slow wandering melody over a soft drone; notes from a D pentatonic scale.
const SCALE = [293.7, 329.6, 370, 440, 493.9, 587.3, 659.3, 740];
let step = 0;
function startMusic() {
  if (musicTimer) return;
  const play = () => {
    if (!muted) {
      const melody = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 3, 2];
      tone(SCALE[melody[step % melody.length]], 1.4, 'triangle', 0.055);
      if (step % 4 === 0) tone(SCALE[0] / 2, 3.4, 'sine', 0.07);
      if (step % 8 === 4) tone(SCALE[3] / 2, 3.4, 'sine', 0.05);
      step++;
    }
    musicTimer = setTimeout(play, 620);
  };
  play();
}
