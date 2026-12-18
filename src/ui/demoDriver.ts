/**
 * Schedules good-bot cues into GameScene inputs for the title attract mode.
 */

import {
  DEMO_ACTION_PAUSE_MAX_MS,
  DEMO_ACTION_PAUSE_MIN_MS,
} from '../logic/demoMode';
import {
  GOOD_SKILL,
  GOOD_ZONE_MIX,
  createDemoBotMemory,
  nextDemoBotCue,
  noteDemoBotMethodRead,
  settleDemoBotPossession,
  setActiveTreeSkill,
  type DemoBotMemory,
} from '../logic/goodBot';
import type { RunSnapshot } from '../logic/possession';
import type { Rng } from '../logic/rng';

export type DemoInputSink = {
  tap: (input: 'fake' | 'crossover' | 'drive') => void;
  shootStart: () => void;
  shootRelease: () => void;
};

/**
 * Live demo bot: pauses 300–600 ms before each action, then issues taps / shot holds.
 */
export class DemoDriver {
  private mem: DemoBotMemory = createDemoBotMemory();
  private waitUntilReal = 0;
  private releaseAtReal = 0;
  private shooting = false;
  private busy = false;
  private lastPhase = '';
  private frozen = false;
  private readonly rng: Rng;
  private readonly sink: DemoInputSink;

  constructor(rng: Rng, sink: DemoInputSink) {
    this.rng = rng;
    this.sink = sink;
    setActiveTreeSkill(GOOD_SKILL);
  }

  setFrozen(frozen: boolean): void {
    this.frozen = frozen;
  }

  noteMethodRead(): void {
    this.mem = noteDemoBotMethodRead(this.mem);
  }

  update(realNow: number, snap: RunSnapshot, gameNow: number): void {
    if (this.frozen) return;

    // Possession settled back to idle — record make / reset stage.
    if (this.lastPhase !== 'idle' && snap.phase === 'idle' && !this.shooting) {
      this.mem = settleDemoBotPossession(this.mem, snap.score);
      this.busy = false;
      this.waitUntilReal = realNow + this.rng.int(DEMO_ACTION_PAUSE_MIN_MS, DEMO_ACTION_PAUSE_MAX_MS);
    }
    this.lastPhase = snap.phase;

    if (this.shooting) {
      if (realNow >= this.releaseAtReal) {
        this.shooting = false;
        this.sink.shootRelease();
        this.busy = false;
        this.waitUntilReal = realNow + this.rng.int(DEMO_ACTION_PAUSE_MIN_MS, DEMO_ACTION_PAUSE_MAX_MS);
      }
      return;
    }

    if (this.busy) return;
    if (snap.phase !== 'idle') return;
    if (realNow < this.waitUntilReal) return;

    const { cue, mem } = nextDemoBotCue(
      {
        phase: snap.phase,
        profile: snap.profile,
        defender: snap.defender,
        playerSide: snap.playerSide,
        greenWidth: snap.greenWidth,
        score: snap.score,
      },
      gameNow,
      this.mem,
      this.rng,
      GOOD_ZONE_MIX,
      DEMO_ACTION_PAUSE_MIN_MS,
      DEMO_ACTION_PAUSE_MAX_MS,
    );
    this.mem = mem;

    if (cue.kind === 'pause') {
      this.waitUntilReal = realNow + cue.ms;
      return;
    }

    if (cue.kind === 'tap') {
      this.busy = true;
      this.sink.tap(cue.input);
      return;
    }

    // shoot
    this.busy = true;
    this.shooting = true;
    this.releaseAtReal = realNow + cue.holdMs;
    this.sink.shootStart();
  }
}
