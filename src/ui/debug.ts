import Phaser from 'phaser';
import { COURT_HEIGHT, GAME_WIDTH } from '../config';
import { TEAM } from '../data/team';
import type { InputEventName } from './input';

export function isDebugEnabled(): boolean {
  return new URLSearchParams(window.location.search).get('debug') === '1';
}

/** Tiny overlay at the bottom of the court: last input, FPS, seed when ?debug=1. */
export class DebugHud {
  private readonly text: Phaser.GameObjects.Text;
  private lastEvent = '—';
  private seed = 0;

  constructor(scene: Phaser.Scene) {
    this.text = scene.add
      .text(2, COURT_HEIGHT - 20, '', {
        fontFamily: 'monospace',
        fontSize: '7px',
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

  update(scene: Phaser.Scene): void {
    const fps = Math.round(scene.game.loop.actualFps);
    this.text.setText(`dbg fps:${fps} seed:${this.seed}\nin:${this.lastEvent}`);
  }
}
