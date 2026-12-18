/**
 * Etap 7b — background music loop from one-shot ZzFX (same pattern as tools/muzyka-prototyp.mjs).
 */

import { audioContextNeedsResume, isMuted, isAudioUnlocked } from './engine';
import { loadMusicMuted, saveMusicMuted } from '../storage';

export const MUSIC_BPM = 90;
export const MUSIC_BARS = 8;
export const MUSIC_STEPS_PER_BAR = 16;
/** Extra delay on odd 16ths → ~60% swing. */
export const MUSIC_SWING = 0.2;
/** Music bed vs SFX (kept quiet under effects). */
export const MUSIC_GAIN = 0.13;
/** Dense 16th hats from this level upward. */
export const MUSIC_DENSE_FROM_LEVEL = 5;
/** Level banner / pause duck. */
export const MUSIC_DUCK_SCALE = 0.5;
/** Quiet under the ?sfx board. */
export const MUSIC_SFX_BOARD_SCALE = 0.08;
/** Phone speakers: kick fundamental raised out of the mud. */
export const MUSIC_KICK_FREQ = 150;

type ZzfxApi = {
  ZZFX: {
    sampleRate: number;
    audioContext: AudioContext;
    buildSamples(...parameters: (number | undefined)[]): Float32Array;
  };
};

type BuildSamples = (parameters: (number | undefined)[]) => Float32Array;

const KICK = [0.9, 0, MUSIC_KICK_FREQ, 0.002, 0.03, 0.17, 0, 1, -1.2] as (number | undefined)[];
const KICK_CLICK = [
  0.35, 0, 3000, 0.001, 0, 0.006, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1500,
] as (number | undefined)[];
const SNARE_BODY = [0.5, 0, 190, 0.001, 0.01, 0.08, 1, 1, -0.5] as (number | undefined)[];
const SNARE_NOISE = [
  0.5, 0, 1000, 0.001, 0.01, 0.16, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 600,
] as (number | undefined)[];
const HAT = [
  0.22, 0, 3000, 0.001, 0, 0.035, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 3500,
] as (number | undefined)[];
const OHAT = [
  0.18, 0, 3000, 0.002, 0.02, 0.18, 4, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 3500,
] as (number | undefined)[];

const bass = (f: number, len: number): (number | undefined)[] => [
  0.2, 0, f, 0.005, Math.max(0.01, len - 0.06), 0.05, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -450,
];
const key = (f: number, len: number): (number | undefined)[] => [
  0.09, 0, f, 0.012, len, 0.45, 0, 1, 0, 0, 0, 0, 0.21, 0, 0, 0.03, 0, 1, 0, 0.12,
];

const NOTE_HZ: Record<string, number> = {
  E1: 41.2,
  F1: 43.65,
  G1: 49.0,
  A1: 55.0,
  B1: 61.74,
  C2: 65.41,
  D2: 73.42,
  E2: 82.41,
};
const up = (f: number) => f * 2;

const CHORDS = [
  [220, 261.6, 329.6, 392.0],
  [174.6, 220, 261.6, 329.6],
  [174.6, 220, 261.6, 293.7],
  [164.8, 207.7, 246.9, 293.7],
];

const BASSLINE: [string, number, number][][] = [
  [
    ['A1', 0, 6],
    ['E2', 7, 2],
    ['G1', 10, 3],
    ['A1', 14, 2],
  ],
  [
    ['F1', 0, 6],
    ['C2', 7, 2],
    ['E1', 10, 3],
    ['F1', 14, 2],
  ],
  [
    ['D2', 0, 6],
    ['A1', 7, 2],
    ['C2', 10, 3],
    ['D2', 14, 2],
  ],
  [
    ['E1', 0, 6],
    ['B1', 7, 2],
    ['D2', 10, 3],
    ['E1', 14, 2],
  ],
];

export type MusicStepHit = {
  bar: number;
  step: number;
  instrument: 'kick' | 'snare' | 'hat' | 'ohat' | 'bass' | 'keys';
  gain: number;
};

/** 16th-note duration in seconds at the given BPM. */
export function musicStepSeconds(bpm = MUSIC_BPM): number {
  return 60 / bpm / 4;
}

/** Absolute time of a swung 16th within the loop. */
export function musicStepAt(bar: number, step: number, bpm = MUSIC_BPM): number {
  const stepSec = musicStepSeconds(bpm);
  return (bar * MUSIC_STEPS_PER_BAR + step + (step % 2 ? MUSIC_SWING : 0)) * stepSec;
}

export function musicLoopDurationSec(bpm = MUSIC_BPM): number {
  return MUSIC_BARS * MUSIC_STEPS_PER_BAR * musicStepSeconds(bpm);
}

export function musicLoopSampleCount(sampleRate: number, bpm = MUSIC_BPM): number {
  return Math.round(musicLoopDurationSec(bpm) * sampleRate);
}

/** Expand the 8-bar / 16-step pattern into discrete hits (for tests + dense-hat variants). */
export function buildMusicPatternHits(options: { denseHats?: boolean } = {}): MusicStepHit[] {
  const hits: MusicStepHit[] = [];
  const dense = options.denseHats === true;
  for (let bar = 0; bar < MUSIC_BARS; bar++) {
    const b4 = bar % 4;
    const alt = bar % 2 === 1;
    const last = bar === MUSIC_BARS - 1;
    for (const s of alt ? [0, 7, 10, 11] : [0, 7, 10]) {
      hits.push({ bar, step: s, instrument: 'kick', gain: s === 11 ? 0.7 : 1 });
    }
    for (const s of [4, 12]) hits.push({ bar, step: s, instrument: 'snare', gain: 1 });
    if (!alt) hits.push({ bar, step: 9, instrument: 'snare', gain: 0.18 });
    if (last) {
      for (const s of [13, 14, 15]) {
        hits.push({ bar, step: s, instrument: 'snare', gain: 0.25 + (s - 13) * 0.12 });
      }
    }
    if (dense) {
      for (let s = 0; s < 16; s++) {
        if (b4 === 3 && s === 14) hits.push({ bar, step: s, instrument: 'ohat', gain: 1 });
        else hits.push({ bar, step: s, instrument: 'hat', gain: s % 4 === 0 ? 1 : 0.4 });
      }
    } else {
      for (let s = 0; s < 16; s += 2) {
        if (b4 === 3 && s === 14) hits.push({ bar, step: s, instrument: 'ohat', gain: 1 });
        else hits.push({ bar, step: s, instrument: 'hat', gain: s % 4 === 0 ? 1 : 0.6 });
      }
      if (alt) hits.push({ bar, step: 15, instrument: 'hat', gain: 0.35 });
    }
    for (const [, s] of BASSLINE[b4]) {
      hits.push({ bar, step: s, instrument: 'bass', gain: 1 });
    }
    hits.push({ bar, step: 0, instrument: 'keys', gain: 1 });
    hits.push({ bar, step: 10, instrument: 'keys', gain: 0.7 });
  }
  return hits;
}

/** Seeded LCG matching the prototype vinyl generator. */
export function createMusicRng(seed = 11): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

function put(
  mix: Float32Array,
  samples: Float32Array,
  tSec: number,
  sampleRate: number,
  gain: number,
): void {
  const i0 = Math.round(tSec * sampleRate);
  const n = mix.length;
  for (let i = 0; i < samples.length; i++) {
    mix[(i0 + i) % n] += samples[i]! * gain;
  }
}

function buildCached(
  cache: Map<string, Float32Array>,
  buildSamples: BuildSamples,
  params: (number | undefined)[],
): Float32Array {
  const key = JSON.stringify(params);
  let samples = cache.get(key);
  if (!samples) {
    const frozen = [...params];
    if (frozen.length > 1) frozen[1] = 0;
    samples = buildSamples(frozen);
    cache.set(key, samples);
  }
  return samples;
}

/** Render one bar of the loop into `mix` (wraps tails for a seamless seam). */
export function renderMusicBar(
  mix: Float32Array,
  bar: number,
  buildSamples: BuildSamples,
  options: {
    sampleRate: number;
    bpm?: number;
    cache?: Map<string, Float32Array>;
    denseHats?: boolean;
  },
): void {
  const sampleRate = options.sampleRate;
  const bpm = options.bpm ?? MUSIC_BPM;
  const stepSec = musicStepSeconds(bpm);
  const cache = options.cache ?? new Map<string, Float32Array>();
  const dense = options.denseHats === true;
  const at = (step: number) => musicStepAt(bar, step, bpm);
  const place = (params: (number | undefined)[], t: number, gain = 1) => {
    put(mix, buildCached(cache, buildSamples, params), t, sampleRate, gain);
  };

  const b4 = bar % 4;
  const alt = bar % 2 === 1;
  const last = bar === MUSIC_BARS - 1;

  for (const s of alt ? [0, 7, 10, 11] : [0, 7, 10]) {
    place(KICK, at(s), s === 11 ? 0.7 : 1);
    place(KICK_CLICK, at(s));
  }
  for (const s of [4, 12]) {
    place(SNARE_BODY, at(s));
    place(SNARE_NOISE, at(s));
  }
  if (!alt) place(SNARE_NOISE, at(9), 0.18);
  if (last) {
    for (const s of [13, 14, 15]) place(SNARE_NOISE, at(s), 0.25 + (s - 13) * 0.12);
  }

  if (dense) {
    for (let s = 0; s < 16; s++) {
      if (b4 === 3 && s === 14) place(OHAT, at(s));
      else place(HAT, at(s), s % 4 === 0 ? 1 : 0.4);
    }
  } else {
    for (let s = 0; s < 16; s += 2) {
      if (b4 === 3 && s === 14) place(OHAT, at(s));
      else place(HAT, at(s), s % 4 === 0 ? 1 : 0.6);
    }
    if (alt) place(HAT, at(15), 0.35);
  }

  for (const [n, s, len] of BASSLINE[b4]) {
    const hz = NOTE_HZ[n];
    if (hz === undefined) continue;
    place(bass(up(hz), len * stepSec), at(s));
  }
  for (const f of CHORDS[b4]) {
    place(key(f, 5 * stepSec), at(0));
    place(key(f, 2 * stepSec), at(10), 0.7);
  }
}

/** Full normalized mono loop (sync — used by tests). */
export function renderMusicLoopMix(
  buildSamples: BuildSamples,
  options: {
    sampleRate: number;
    bpm?: number;
    seed?: number;
    denseHats?: boolean;
  },
): Float32Array {
  const sampleRate = options.sampleRate;
  const bpm = options.bpm ?? MUSIC_BPM;
  const mix = new Float32Array(musicLoopSampleCount(sampleRate, bpm));
  const cache = new Map<string, Float32Array>();
  for (let bar = 0; bar < MUSIC_BARS; bar++) {
    renderMusicBar(mix, bar, buildSamples, {
      sampleRate,
      bpm,
      cache,
      denseHats: options.denseHats,
    });
  }
  const rnd = createMusicRng(options.seed ?? 11);
  const crackles = Math.floor((mix.length / sampleRate) * 7);
  for (let i = 0; i < crackles; i++) {
    const p = Math.floor(rnd() * mix.length);
    const a = 0.015 + rnd() * 0.03;
    mix[p]! += a * (rnd() < 0.5 ? -1 : 1);
    mix[(p + 1) % mix.length]! -= a * 0.5;
  }
  let peak = 0;
  for (const v of mix) peak = Math.max(peak, Math.abs(v));
  if (peak > 0) {
    const g = 0.89 / peak;
    for (let i = 0; i < mix.length; i++) mix[i]! *= g;
  }
  return mix;
}

// —— runtime player ————————————————————————————————————————————————

let musicMuted = false;
let ducked = false;
let boardQuiet = false;
let api: ZzfxApi | null = null;
let normalBuffer: AudioBuffer | null = null;
let denseBuffer: AudioBuffer | null = null;
let building: Promise<void> | null = null;
let source: AudioBufferSourceNode | null = null;
let gainNode: GainNode | null = null;
let started = false;
/** Currently audible bed uses dense hats. */
let activeDense = false;
/** Desired dense state (from game level); applied at the next bar line. */
let wantDense = false;
/** AudioContext time when the current source started. */
let sourceStartedAt = 0;
/** Offset (seconds) into the loop buffer at start. */
let sourceOffsetSec = 0;
let pendingSwitchTimer: ReturnType<typeof setTimeout> | null = null;

export function isMusicMuted(): boolean {
  return musicMuted;
}

export function setMusicMuted(next: boolean): void {
  musicMuted = next;
  applyMusicGain();
}

export function applyStoredMusicMute(): boolean {
  musicMuted = loadMusicMuted();
  applyMusicGain();
  return musicMuted;
}

export function toggleMusicMute(): boolean {
  const next = !musicMuted;
  setMusicMuted(next);
  saveMusicMuted(next);
  return next;
}

export function setMusicDucked(next: boolean): void {
  ducked = next;
  applyMusicGain();
}

export function setMusicBoardQuiet(next: boolean): void {
  boardQuiet = next;
  applyMusicGain();
}

/** Queue dense/normal bed from game level; swap lands on the next bar boundary. */
export function setMusicGameLevel(level: number): void {
  const next = level >= MUSIC_DENSE_FROM_LEVEL;
  if (next === wantDense) return;
  wantDense = next;
  scheduleDenseSwitch();
}

export function musicUsesDenseHats(): boolean {
  return activeDense;
}

/** Pure bed gain from mute / duck / board / tab-visibility flags. */
export function computeMusicTargetGain(flags: {
  unlocked: boolean;
  speakerMuted: boolean;
  musicMuted: boolean;
  ducked: boolean;
  boardQuiet: boolean;
  documentHidden: boolean;
}): number {
  if (!flags.unlocked || flags.speakerMuted || flags.musicMuted || flags.documentHidden) {
    return 0;
  }
  let g = MUSIC_GAIN;
  if (flags.ducked) g *= MUSIC_DUCK_SCALE;
  if (flags.boardQuiet) g *= MUSIC_SFX_BOARD_SCALE;
  return g;
}

function documentHidden(): boolean {
  return typeof document !== 'undefined' && document.hidden;
}

function targetGain(): number {
  return computeMusicTargetGain({
    unlocked: isAudioUnlocked(),
    speakerMuted: isMuted(),
    musicMuted,
    ducked,
    boardQuiet,
    documentHidden: documentHidden(),
  });
}

function applyMusicGain(): void {
  if (!gainNode) return;
  gainNode.gain.value = targetGain();
}

/** Recompute bed gain after speaker mute / duck / board quiet changes. */
export function syncMusicGain(): void {
  applyMusicGain();
}

async function loadApi(): Promise<ZzfxApi | null> {
  if (typeof window === 'undefined') return null;
  if (!api) api = (await import('zzfx')) as ZzfxApi;
  return api;
}

function finishMix(mix: Float32Array, sampleRate: number, seed: number): void {
  const rnd = createMusicRng(seed);
  const crackles = Math.floor((mix.length / sampleRate) * 7);
  for (let i = 0; i < crackles; i++) {
    const p = Math.floor(rnd() * mix.length);
    const a = 0.015 + rnd() * 0.03;
    mix[p]! += a * (rnd() < 0.5 ? -1 : 1);
    mix[(p + 1) % mix.length]! -= a * 0.5;
  }
  let peak = 0;
  for (const v of mix) peak = Math.max(peak, Math.abs(v));
  if (peak > 0) {
    const g = 0.89 / peak;
    for (let i = 0; i < mix.length; i++) mix[i]! *= g;
  }
}

async function renderLoopBuffer(
  mod: ZzfxApi,
  denseHats: boolean,
  seed: number,
): Promise<AudioBuffer> {
  const sampleRate = mod.ZZFX.sampleRate || 44100;
  const ctx = mod.ZZFX.audioContext;
  const mix = new Float32Array(musicLoopSampleCount(sampleRate));
  const cache = new Map<string, Float32Array>();
  const buildSamples: BuildSamples = (p) => mod.ZZFX.buildSamples(...p);
  for (let bar = 0; bar < MUSIC_BARS; bar++) {
    renderMusicBar(mix, bar, buildSamples, { sampleRate, cache, denseHats });
    await nextFrame();
  }
  finishMix(mix, sampleRate, seed);
  const buf = ctx.createBuffer(1, mix.length, sampleRate);
  buf.copyToChannel(mix, 0);
  return buf;
}

async function ensureBuffers(mod: ZzfxApi): Promise<AudioBuffer | null> {
  if (normalBuffer && denseBuffer) return wantDense ? denseBuffer : normalBuffer;
  if (building) {
    await building;
    return wantDense ? denseBuffer : normalBuffer;
  }
  building = (async () => {
    normalBuffer = await renderLoopBuffer(mod, false, 11);
    denseBuffer = await renderLoopBuffer(mod, true, 13);
  })();
  try {
    await building;
  } finally {
    building = null;
  }
  return wantDense ? denseBuffer : normalBuffer;
}

function activeBuffer(): AudioBuffer | null {
  return activeDense ? denseBuffer : normalBuffer;
}

function barDurationSec(buf: AudioBuffer): number {
  return buf.duration / MUSIC_BARS;
}

function positionInLoop(ctx: AudioContext, buf: AudioBuffer): number {
  const elapsed = Math.max(0, ctx.currentTime - sourceStartedAt);
  return (sourceOffsetSec + elapsed) % buf.duration;
}

/**
 * Current offset (seconds) into the looping bed, or null when not playing.
 * Used by GRAJ pulse sync (Etap 8).
 */
export function musicLoopPositionSec(): number | null {
  if (!started || musicMuted || !api || !source) return null;
  const buf = activeBuffer();
  if (!buf) return null;
  try {
    const ctx = api.ZZFX.audioContext;
    if (!ctx || audioContextNeedsResume(ctx.state)) return null;
    return positionInLoop(ctx, buf);
  } catch {
    return null;
  }
}

/** True when a looping music source is active. */
export function isMusicSourcePlaying(): boolean {
  return started && !!source && !musicMuted;
}

function clearPendingSwitch(): void {
  if (pendingSwitchTimer !== null) {
    clearTimeout(pendingSwitchTimer);
    pendingSwitchTimer = null;
  }
}

function startSource(
  mod: ZzfxApi,
  buf: AudioBuffer,
  options: { when?: number; offsetSec?: number; dense: boolean } = { dense: false },
): void {
  const ctx = mod.ZZFX.audioContext;
  if (!gainNode) {
    gainNode = ctx.createGain();
    gainNode.connect(ctx.destination);
  }
  applyMusicGain();
  const when = options.when ?? ctx.currentTime;
  const offsetSec = options.offsetSec ?? 0;
  const node = ctx.createBufferSource();
  node.buffer = buf;
  node.loop = true;
  node.connect(gainNode);
  node.start(when, offsetSec);
  source = node;
  started = true;
  activeDense = options.dense;
  sourceStartedAt = when;
  sourceOffsetSec = offsetSec;
  node.onended = () => {
    if (source === node) source = null;
  };
}

function scheduleDenseSwitch(): void {
  if (!api || !source || !normalBuffer || !denseBuffer) return;
  if (wantDense === activeDense) {
    clearPendingSwitch();
    return;
  }
  clearPendingSwitch();
  const ctx = api.ZZFX.audioContext;
  const current = activeBuffer();
  if (!current) return;
  const barDur = barDurationSec(current);
  const pos = positionInLoop(ctx, current);
  const rem = pos % barDur;
  const onBoundary = rem < 0.002 || barDur - rem < 0.002;
  const delaySec = onBoundary ? 0 : barDur - rem;
  const when = ctx.currentTime + delaySec;
  const nextBar = onBoundary
    ? Math.round(pos / barDur) % MUSIC_BARS
    : (Math.floor(pos / barDur) + 1) % MUSIC_BARS;
  const offsetSec = nextBar * barDur;
  const nextBuf = wantDense ? denseBuffer : normalBuffer;
  const nextDense = wantDense;
  const old = source;

  const arm = () => {
    if (!api || !nextBuf) return;
    if (wantDense !== nextDense) {
      // Level changed again while waiting — reschedule.
      scheduleDenseSwitch();
      return;
    }
    try {
      old.stop(when);
    } catch {
      // Already stopped.
    }
    startSource(api, nextBuf, { when, offsetSec, dense: nextDense });
    pendingSwitchTimer = null;
  };

  if (delaySec <= 0.01) {
    arm();
    return;
  }
  pendingSwitchTimer = setTimeout(arm, Math.max(0, delaySec * 1000 - 8));
}

/** Build (chunked) both beds and start one looping source after unlock. */
export async function ensureMusicPlaying(): Promise<void> {
  if (!isAudioUnlocked()) return;
  const mod = await loadApi();
  if (!mod) return;
  const buf = await ensureBuffers(mod);
  if (!buf) return;
  if (!source) {
    startSource(mod, buf, { dense: wantDense });
  }
  applyMusicGain();
  scheduleDenseSwitch();
}

/** Hide tab: silence bed without tearing down (one copy on return). */
export function onMusicDocumentHidden(): void {
  if (gainNode) gainNode.gain.value = 0;
}

/** Show tab: restore bed gain; restart only if the source died. */
export async function onMusicDocumentVisible(): Promise<void> {
  if (!isAudioUnlocked() || !started) return;
  const mod = await loadApi();
  if (!mod) return;
  const buf = activeBuffer() ?? (await ensureBuffers(mod));
  if (buf && !source) startSource(mod, buf, { dense: activeDense || wantDense });
  applyMusicGain();
  scheduleDenseSwitch();
}

/** Test helper — drop runtime player state. */
export function resetMusicForTests(): void {
  clearPendingSwitch();
  if (source) {
    try {
      source.stop();
    } catch {
      // already stopped
    }
  }
  source = null;
  gainNode = null;
  normalBuffer = null;
  denseBuffer = null;
  building = null;
  started = false;
  ducked = false;
  boardQuiet = false;
  musicMuted = false;
  activeDense = false;
  wantDense = false;
  sourceStartedAt = 0;
  sourceOffsetSec = 0;
  api = null;
}
