/**
 * ZzFX playback with pre-built buffers, mix limits, mute and document-hidden gating.
 */

import {
  SFX,
  SFX_IDS,
  SFX_LAYERS,
  mixLayeredSamples,
  type SfxIdName,
  SfxId,
} from './sfx';

type ZzfxApi = {
  ZZFX: {
    volume: number;
    sampleRate: number;
    audioContext: AudioContext;
    buildSamples(...parameters: (number | undefined)[]): Float32Array;
    playSamples(
      sampleChannels: Float32Array[],
      volumeScale?: number,
      rate?: number,
      pan?: number,
      loop?: boolean,
    ): AudioBufferSourceNode;
  };
};

const MAX_CONCURRENT = 6;
const DEBOUNCE_MS = 60;
/** Dribble stays the quietest cue in the mix. */
const DRIBBLE_VOLUME = 0.55;
const MASTER_VOLUME = 1;

let api: ZzfxApi | null = null;
let unlocked = false;
let muted = false;
/** When true, dribble / floor tups are suppressed (restart / banner / game over). */
let dribbleGate = false;
/** Ankle slow-mo: playbackRate multiplier. */
let pitchScale = 1;
const buffers = new Map<SfxIdName, Float32Array>();
const lastPlayedAt = new Map<SfxIdName, number>();
const activeSources = new Set<AudioBufferSourceNode>();

export function isAudioUnlocked(): boolean {
  return unlocked;
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(next: boolean): void {
  muted = next;
}

export function setDribbleGate(closed: boolean): void {
  dribbleGate = closed;
}

export function isDribbleGateClosed(): boolean {
  return dribbleGate;
}

/** Gate mutes only the dribble tup — floor bounces still play (e.g. block land in restart). */
export function shouldSuppressByDribbleGate(id: SfxIdName): boolean {
  return dribbleGate && id === SfxId.Dribble;
}

/** True when AudioContext is suspended, interrupted (Safari), or otherwise not running. */
export function audioContextNeedsResume(state: string): boolean {
  return state !== 'running';
}

export function setPitchScale(scale: number): void {
  pitchScale = scale;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function documentHidden(): boolean {
  return typeof document !== 'undefined' && document.hidden;
}

async function loadApi(): Promise<ZzfxApi | null> {
  if (typeof window === 'undefined') return null;
  if (!api) api = (await import('zzfx')) as ZzfxApi;
  return api;
}

function buildSimple(mod: ZzfxApi, params: (number | undefined)[]): Float32Array {
  // Freeze randomness so buffers are stable after unlock.
  const frozen = [...params];
  if (frozen.length > 1) frozen[1] = 0;
  return mod.ZZFX.buildSamples(...frozen);
}

function pregenerate(mod: ZzfxApi): void {
  const sampleRate = mod.ZZFX.sampleRate;
  for (const id of SFX_IDS) {
    if (buffers.has(id)) continue;
    try {
      const layers = SFX_LAYERS[id];
      if (layers && layers.length > 0) {
        const built = layers.map((layer) => ({
          offsetMs: layer.offsetMs,
          samples: buildSimple(mod, [...layer.params]),
        }));
        buffers.set(id, mixLayeredSamples(built, sampleRate));
      } else {
        buffers.set(id, buildSimple(mod, SFX[id]));
      }
    } catch {
      // Leave missing — playSfx will no-op for that id.
    }
  }
}

/** Test hook: length of a pre-built buffer, or 0 if missing. */
export function sfxBufferLength(id: SfxIdName): number {
  return buffers.get(id)?.length ?? 0;
}

/** Resume / create AudioContext after a user gesture; build all buffers once. */
export async function unlockAudio(): Promise<void> {
  const mod = await loadApi();
  if (!mod) return;
  const ctx = mod.ZZFX.audioContext;
  if (audioContextNeedsResume(ctx.state)) {
    try {
      await ctx.resume();
    } catch {
      // Next gesture retries.
    }
  }
  unlocked = true;
  pregenerate(mod);
}

/** Best-effort resume after the browser suspends audio (background / call / Safari interrupted). */
export async function resumeAudioIfNeeded(): Promise<void> {
  if (!unlocked) return;
  const mod = await loadApi();
  if (!mod) return;
  if (audioContextNeedsResume(mod.ZZFX.audioContext.state)) {
    try {
      await mod.ZZFX.audioContext.resume();
    } catch {
      // Ignore.
    }
  }
}

function pruneActive(): void {
  for (const source of [...activeSources]) {
    try {
      // ended is set when playback finishes.
      if ((source as AudioBufferSourceNode & { playbackState?: string }).playbackState === 'finished') {
        activeSources.delete(source);
      }
    } catch {
      activeSources.delete(source);
    }
  }
  // Drop oldest if still over cap.
  while (activeSources.size >= MAX_CONCURRENT) {
    const oldest = activeSources.values().next().value;
    if (!oldest) break;
    try {
      oldest.stop();
    } catch {
      // Already stopped.
    }
    activeSources.delete(oldest);
  }
}

export type PlaySfxOptions = {
  /** Extra gain (0–1+). Floor bounces fade with hop index. */
  volumeScale?: number;
  /** Skip the 60 ms debounce so unlock whistles can climb in volume. */
  skipDebounce?: boolean;
};

/** Play a named cue from a pre-built buffer when unlocked and not muted. */
export function playSfx(id: SfxIdName, options: PlaySfxOptions = {}): void {
  if (!unlocked || muted || typeof window === 'undefined') return;
  if (documentHidden()) return;
  if (shouldSuppressByDribbleGate(id)) return;

  const now = performance.now();
  const last = lastPlayedAt.get(id) ?? 0;
  if (!options.skipDebounce && now - last < DEBOUNCE_MS) return;
  lastPlayedAt.set(id, now);

  const samples = buffers.get(id);
  if (!samples || !api) {
    // Lazy path: unlock may still be building.
    void unlockAudio().then(() => {
      if (buffers.has(id)) playSfx(id, options);
    });
    return;
  }

  pruneActive();
  let volumeScale = (options.volumeScale ?? 1) * MASTER_VOLUME;
  if (id === SfxId.Dribble) volumeScale *= DRIBBLE_VOLUME;

  try {
    const source = api.ZZFX.playSamples([samples], volumeScale, pitchScale);
    activeSources.add(source);
    source.onended = () => {
      activeSources.delete(source);
    };
  } catch {
    // Autoplay / decode failures must not break gameplay.
  }
}
