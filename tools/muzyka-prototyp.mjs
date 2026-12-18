// Wzorzec muzyki do etapu 7b: 8 taktów boom-bap z jednorazowych dźwięków ZzFX (bez plików audio).
// Uruchomienie: node tools/muzyka-prototyp.mjs muzyka.wav [bpm=90] [powtórzenia=2]
// Gra renderuje tę samą pętlę w przeglądarce (src/audio/music.ts); ten skrypt służy jako odniesienie i do odsłuchu.
import fs from 'node:fs';
globalThis.AudioContext = class { constructor() { this.state = 'suspended'; } };
globalThis.StereoPannerNode = class {};
const { ZZFX } = await import('zzfx');
let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
Math.random = rnd;

const SR = 44100, BPM = Number(process.argv[3] || 90), STEP = 60 / BPM / 4, SWING = 0.2; // 60% swing
const BARS = 8, LOOP = Math.round(BARS * 16 * STEP * SR);
const mix = new Float32Array(LOOP);
const cache = new Map();
const build = (p) => { const k = JSON.stringify(p); if (!cache.has(k)) { const q = [...p]; q[1] = 0; cache.set(k, ZZFX.buildSamples(...q)); } return cache.get(k); };
const at = (bar, step) => (bar * 16 + step + (step % 2 ? SWING : 0)) * STEP;
const put = (params, t, gain = 1) => { const s = build(params); const i0 = Math.round(t * SR); for (let i = 0; i < s.length; i++) mix[(i0 + i) % LOOP] += s[i] * gain; };

// [vol, rand, freq, attack, sustain, release, shape, curve, slide, dSlide, jump, jumpT, repeat, noise, mod, crush, delay, susVol, decay, tremolo, filter]
const KICK = [0.9, 0, 120, 0.002, 0.03, 0.17, 0, 1, -1.2];
const KICK_CLICK = [0.35, 0, 3000, 0.001, 0, 0.006, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1500];
const SNARE_BODY = [0.5, 0, 190, 0.001, 0.01, 0.08, 1, 1, -0.5];
const SNARE_NOISE = [0.5, 0, 1000, 0.001, 0.01, 0.16, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 600];
const HAT = [0.22, 0, 3000, 0.001, 0, 0.035, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 3500];
const OHAT = [0.18, 0, 3000, 0.002, 0.02, 0.18, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 3500];
const bass = (f, len) => [0.2, 0, f, 0.005, Math.max(0.01, len - 0.06), 0.05, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -450];
const key = (f, len) => [0.09, 0, f, 0.012, len, 0.45, 0, 1, 0, 0, 0, 0, 0.21, 0, 0, 0.03, 0, 1, 0, 0.12];

const N = { E1: 41.2, F1: 43.65, G1: 49.0, A1: 55.0, B1: 61.74, C2: 65.41, D2: 73.42, E2: 82.41 };
const up = (f) => f * 2; // one octave up so phone speakers can carry it
const CHORDS = [[220, 261.6, 329.6, 392.0], [174.6, 220, 261.6, 329.6], [174.6, 220, 261.6, 293.7], [164.8, 207.7, 246.9, 293.7]];
const BASSLINE = [
  [['A1', 0, 6], ['E2', 7, 2], ['G1', 10, 3], ['A1', 14, 2]],
  [['F1', 0, 6], ['C2', 7, 2], ['E1', 10, 3], ['F1', 14, 2]],
  [['D2', 0, 6], ['A1', 7, 2], ['C2', 10, 3], ['D2', 14, 2]],
  [['E1', 0, 6], ['B1', 7, 2], ['D2', 10, 3], ['E1', 14, 2]],
];

for (let bar = 0; bar < BARS; bar++) {
  const b4 = bar % 4, alt = bar % 2 === 1, last = bar === BARS - 1;
  for (const s of alt ? [0, 7, 10, 11] : [0, 7, 10]) { put(KICK, at(bar, s), s === 11 ? 0.7 : 1); put(KICK_CLICK, at(bar, s)); }
  for (const s of [4, 12]) { put(SNARE_BODY, at(bar, s)); put(SNARE_NOISE, at(bar, s)); }
  if (!alt) put(SNARE_NOISE, at(bar, 9), 0.18); // ghost note
  if (last) for (const s of [13, 14, 15]) put(SNARE_NOISE, at(bar, s), 0.25 + (s - 13) * 0.12); // fill
  for (let s = 0; s < 16; s += 2) {
    if (b4 === 3 && s === 14) put(OHAT, at(bar, s));
    else put(HAT, at(bar, s), s % 4 === 0 ? 1 : 0.6);
  }
  if (alt) put(HAT, at(bar, 15), 0.35);
  for (const [n, s, len] of BASSLINE[b4]) put(bass(up(N[n]), len * STEP), at(bar, s));
  for (const f of CHORDS[b4]) { put(key(f, 5 * STEP), at(bar, 0)); put(key(f, 2 * STEP), at(bar, 10), 0.7); }
}
// sparse vinyl crackle
for (let i = 0; i < LOOP / SR * 7; i++) { const p = Math.floor(rnd() * LOOP); const a = 0.015 + rnd() * 0.03; mix[p] += a * (rnd() < 0.5 ? -1 : 1); mix[(p + 1) % LOOP] -= a * 0.5; }

let peak = 0; for (const v of mix) peak = Math.max(peak, Math.abs(v));
const g = 0.89 / peak;
const reps = Number(process.argv[4] || 2); // repeat twice so the loop seam can be heard
const total = LOOP * reps, buf = Buffer.alloc(44 + total * 2);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + total * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28);
buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(total * 2, 40);
for (let i = 0; i < total; i++) buf.writeInt16LE(Math.round(mix[i % LOOP] * g * 32767), 44 + i * 2);
fs.writeFileSync(process.argv[2], buf);
console.log('loop', (LOOP / SR).toFixed(2) + 's', 'file', (total / SR).toFixed(1) + 's', 'unique one-shots', cache.size, 'peak before norm', peak.toFixed(2));
