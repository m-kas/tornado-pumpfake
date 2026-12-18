/**
 * ZzFX parameter tables for every game cue.
 * Arrays are `[volume, randomness, frequency, attack, sustain, release, shape, …]`.
 * Playback goes through {@link playSfx} so Vitest never constructs an AudioContext.
 */

export const SfxId = {
  Dribble: 'dribble',
  Crossover: 'crossover',
  Shot: 'shot',
  Swish: 'swish',
  Rim: 'rim',
  Block: 'block',
  Buzzer: 'buzzer',
  LevelUp: 'levelUp',
  GameOver: 'gameOver',
  CrowdOoo: 'crowdOoo',
} as const;

export type SfxIdName = (typeof SfxId)[keyof typeof SfxId];

/** All named cues — keep in sync with Etap 7 list. */
export const SFX_IDS: readonly SfxIdName[] = [
  SfxId.Dribble,
  SfxId.Crossover,
  SfxId.Shot,
  SfxId.Swish,
  SfxId.Rim,
  SfxId.Block,
  SfxId.Buzzer,
  SfxId.LevelUp,
  SfxId.GameOver,
  SfxId.CrowdOoo,
];

/** ZzFX parameter packs (holes = library defaults). No AudioContext at import. */
export const SFX: Record<SfxIdName, (number | undefined)[]> = {
  // Soft rubber bounce.
  [SfxId.Dribble]: [0.5, 0.05, 120, , 0.02, 0.08, 1, 1.5, -4, , , , , 0.4],
  // Shoe squeak / cut.
  [SfxId.Crossover]: [0.6, 0.1, 650, 0.01, , 0.12, 3, 1.8, -12, , , , , 0.3, , 0.1],
  // Release / whoosh.
  [SfxId.Shot]: [0.45, 0.05, 280, 0.02, 0.05, 0.18, 1, 1.4, -2, , , , , , , , 0.1],
  // Net swish (bright noise burst).
  [SfxId.Swish]: [0.7, 0.02, 900, , 0.05, 0.25, 3, 0.4, , , , , , 0.8, , , 0.15],
  // Metal rim clang.
  [SfxId.Rim]: [0.65, 0.08, 420, , 0.01, 0.2, 1, 2.2, , , 200, 0.05, , 0.2],
  // Hard slap / block.
  [SfxId.Block]: [1, 0.05, 90, , 0.02, 0.15, 4, 1.6, , , , , , 0.6, , 0.2],
  // Shot-clock buzzer.
  [SfxId.Buzzer]: [0.8, 0.01, 140, 0.02, 0.25, 0.05, 1, 0.3, , , , , , , , , , 0.9],
  // Level fanfare blip.
  [SfxId.LevelUp]: [0.55, 0.02, 440, 0.01, 0.08, 0.2, 1, 1.2, , 0.2, 220, 0.08, 0.1],
  // Descending game-over tone.
  [SfxId.GameOver]: [0.6, 0.02, 220, 0.02, 0.2, 0.45, 1, 1.1, -4, , , , , , , , 0.1],
  // Crowd “uuu” (low wah).
  [SfxId.CrowdOoo]: [0.75, 0.05, 180, 0.05, 0.35, 0.4, 2, 0.6, 1.5, , , , , 0.15, 0.4, , 0.2, 0.7],
};

type ZzfxApi = {
  zzfx: (...parameters: (number | undefined)[]) => unknown;
  ZZFX: { audioContext: AudioContext };
};

let api: ZzfxApi | null = null;
let unlocked = false;
let muted = false;

export function isAudioUnlocked(): boolean {
  return unlocked;
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(next: boolean): void {
  muted = next;
}

/** Resume / create the shared ZzFX AudioContext after a user gesture (MENU touch). */
export async function unlockAudio(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (!api) {
    api = (await import('zzfx')) as ZzfxApi;
  }
  const ctx = api.ZZFX.audioContext;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // Autoplay policies can still reject; next gesture retries via playSfx.
    }
  }
  unlocked = ctx.state === 'running' || ctx.state === 'suspended';
  // Mark unlocked even when still suspended so later plays can retry resume.
  unlocked = true;
}

/** Play a named cue when audio is unlocked and not muted. */
export function playSfx(id: SfxIdName): void {
  if (!unlocked || muted || typeof window === 'undefined') return;
  const params = SFX[id];
  if (!params) return;

  const run = (mod: ZzfxApi) => {
    const ctx = mod.ZZFX.audioContext;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    try {
      mod.zzfx(...params);
    } catch {
      // Ignore decode / autoplay failures — game must keep running.
    }
  };

  if (api) {
    run(api);
    return;
  }
  void import('zzfx').then((mod) => {
    api = mod as ZzfxApi;
    run(api);
  });
}
