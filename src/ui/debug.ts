import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import type { DefenderSnapshot } from '../logic/defender';
import { HUD_BAND_H } from './hud';
import type { InputEventName } from './input';

export function isDebugEnabled(): boolean {
  return new URLSearchParams(window.location.search).get('debug') === '1';
}

/** Color sheet: `?debug=1&paleta=1`. */
export function isPalettePreview(): boolean {
  const params = new URLSearchParams(window.location.search);
  return params.get('debug') === '1' && params.get('paleta') === '1';
}

export type DebugDefenderInfo = {
  snapshot: DefenderSnapshot;
  now: number;
  blockChance: number;
};

/**
 * Overlay in the upper court. Tap the panel to collapse/expand.
 * Does not sit on the button pad.
 */
export class DebugHud {
  private readonly text: Phaser.GameObjects.Text;
  private readonly hit: Phaser.GameObjects.Rectangle;
  private lastEvent = '—';
  private seed = 0;
  private defenderInfo: DebugDefenderInfo | null = null;
  private collapsed = false;
  private overlapNote = '';

  constructor(scene: Phaser.Scene) {
    const top = HUD_BAND_H + 2;
    this.text = scene.add
      .text(2, 0, '', {
        fontFamily: 'monospace',
        fontSize: '6px',
        color: TEXT_PAIRS.hud.fg,
        backgroundColor: TEXT_PAIRS.hud.bg,
      })
      .setAlpha(0.9);
    this.text.setFixedSize(GAME_WIDTH - 4, 0);

    this.hit = scene.add
      .rectangle(GAME_WIDTH / 2, 12, GAME_WIDTH - 4, 24, 0x000000, 0.001)
      .setInteractive({ useHandCursor: true });

    scene.add.container(0, top, [this.hit, this.text]).setDepth(100).setScrollFactor(0);
    this.hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      this.collapsed = !this.collapsed;
      this.text.setVisible(true);
      if (this.collapsed) this.text.setText('dbg · tap');
    });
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

  setOverlapNote(note: string): void {
    this.overlapNote = note;
  }

  update(scene: Phaser.Scene): void {
    if (this.collapsed) {
      this.text.setText('dbg · tap');
      return;
    }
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
    if (this.overlapNote) lines.push(this.overlapNote);

    this.text.setText(lines.join('\n'));
    this.hit.setSize(GAME_WIDTH - 4, Math.max(16, this.text.height + 4));
    this.hit.setPosition(GAME_WIDTH / 2, this.hit.height / 2);
  }
}
