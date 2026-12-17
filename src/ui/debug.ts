import Phaser from 'phaser';
import { COURT_HEIGHT, GAME_WIDTH } from '../config';
import { TEAM } from '../data/team';
import type { DefenderSnapshot } from '../logic/defender';
import type { InputEventName } from './input';

export function isDebugEnabled(): boolean {
  return new URLSearchParams(window.location.search).get('debug') === '1';
}

export type DebugDefenderInfo = {
  snapshot: DefenderSnapshot;
  now: number;
  blockChance: number;
};

/** Tiny overlay at the bottom of the court: last input, FPS, seed, defender when ?debug=1. */
export class DebugHud {
  private readonly text: Phaser.GameObjects.Text;
  private lastEvent = '—';
  private seed = 0;
  private defenderInfo: DebugDefenderInfo | null = null;

  constructor(scene: Phaser.Scene) {
    this.text = scene.add
      .text(2, COURT_HEIGHT - 28, '', {
        fontFamily: 'monospace',
        fontSize: '6px',
        color: TEAM.kolory.drugi,
        backgroundColor: `${TEAM.kolory.ciemny}99`,
      })
      .setAlpha(0.85)
      .setDepth(100)
      .setScrollFactor(0);
    this.text.setFixedSize(GAME_WIDTH - 4, 0);
  }

  setSeed(seed: number): void {
    this.seed = seed;
  }

  noteInput(event: InputEventName): void {
    this.lastEvent = event;
  }

  setDefender(info: DebugDefenderInfo | null): void {
    this.defenderInfo = info;
  }

  update(scene: Phaser.Scene): void {
    const fps = Math.round(scene.game.loop.actualFps);
    const lines = [`dbg fps:${fps} seed:${this.seed} in:${this.lastEvent}`];

    const info = this.defenderInfo;
    if (info?.snapshot.active) {
      const s = info.snapshot;
      const left = Number.isFinite(s.stateEndsAt)
        ? Math.max(0, Math.round(s.stateEndsAt - info.now))
        : 0;
      lines.push(
        `def:${s.state} t:${left}ms side:${s.side[0]}`,
        `bite:${s.biteChanceNow.toFixed(2)} blk:${info.blockChance.toFixed(2)} fk:${s.fakeStreak} xo:${s.crossoverStreak}`,
      );
    } else {
      lines.push('def:OFF');
    }

    this.text.setText(lines.join('\n'));
  }
}
