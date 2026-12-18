/**
 * Schedules director-bot cues into GameScene inputs for the title attract mode.
 */

import {
  DEMO_FIRST_PAUSE_MAX_MS,
  DEMO_FIRST_PAUSE_MIN_MS,
} from '../logic/demoMode';
import {
  DEMO_SKILL,
  GOOD_ZONE_MIX,
  createDemoBotMemory,
  demoReactMs,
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
 * Live demo director: 400–700 ms pause before the first action of a possession,
 * 150–250 ms mid-play reacts, green-centre releases.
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
    setActiveTreeSkill(DEMO_SKILL);
  }

  setFrozen(frozen: boolean): void {
    this.frozen = frozen;
  }

  noteMethodRead(): void {
    this.mem = noteDemoBotMethodRead(this.mem);
  }

  update(realNow: number, snap: RunSnapshot, gameNow: number): void {
    if (this.frozen) return;

    // Phase returned to idle — either mid-play react or possession settled.
    if (this.lastPhase !== 'idle' && snap.phase === 'idle' && !this.shooting) {
      this.busy = false;
      if (this.mem.stage === 'react') {
        this.waitUntilReal = realNow + demoReactMs(this.rng);
      } else if (this.mem.stage === 'pick') {
        this.mem = settleDemoBotPossession(this.mem, snap.score);
        this.waitUntilReal = realNow;
      } else {
        this.waitUntilReal = realNow + demoReactMs(this.rng);
      }
    }
    this.lastPhase = snap.phase;

    if (this.shooting) {
      if (realNow >= this.releaseAtReal) {
        this.shooting = false;
        this.sink.shootRelease();
        this.busy = false;
        this.waitUntilReal = realNow;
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
      DEMO_FIRST_PAUSE_MIN_MS,
      DEMO_FIRST_PAUSE_MAX_MS,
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

    this.busy = true;
    this.shooting = true;
    this.releaseAtReal = realNow + cue.holdMs;
    this.sink.shootStart();
  }
}
