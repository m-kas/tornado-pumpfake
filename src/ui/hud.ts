import Phaser from 'phaser';
import { CONFIG, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';

export type HudState = {
  score: number;
  lives: number;
  level: number;
  clockMs: number;
  streak: number;
  clockLow: boolean;
  /** "#28 · #7" or just the player when nobody is defending yet. */
  matchup: string;
};

/** Top HUD strip: score, lives, level, clock, streak. */
export class Hud {
  private readonly scoreText: Phaser.GameObjects.Text;
  private readonly hearts: Phaser.GameObjects.Graphics;
  private readonly levelText: Phaser.GameObjects.Text;
  private readonly clockText: Phaser.GameObjects.Text;
  private readonly streakText: Phaser.GameObjects.Text;
  private readonly matchupText: Phaser.GameObjects.Text;
  private pulsing = false;

  constructor(scene: Phaser.Scene) {
    const style = {
      fontFamily: 'monospace',
      fontSize: '8px',
      color: TEXT_PAIRS.hud.fg,
    } as const;

    this.scoreText = scene.add.text(4, 2, '', style).setDepth(50);
    this.hearts = scene.add.graphics().setDepth(50);
    this.levelText = scene.add.text(84, 2, '', style).setDepth(50);
    this.clockText = scene.add.text(GAME_WIDTH - 4, 2, '', style).setOrigin(1, 0).setDepth(50);
    this.streakText = scene.add.text(4, 12, '', style).setDepth(50);
    this.matchupText = scene.add
      .text(GAME_WIDTH - 4, 12, '', style)
      .setOrigin(1, 0)
      .setDepth(50);
  }

  update(state: HudState): void {
    this.scoreText.setText(`PKT ${state.score}`);
    this.drawHearts(state.lives);
    this.levelText.setText(`POZ ${state.level}`);
    this.streakText.setText(state.streak > 0 ? `SERIA ${state.streak}` : '');
    this.matchupText.setText(state.matchup);

    const secs = Math.max(0, state.clockMs / 1000);
    this.clockText.setText(secs.toFixed(1));
    this.clockText.setColor(state.clockLow ? TEXT_PAIRS.accentButton.fg : TEXT_PAIRS.hud.fg);
    this.clockText.setBackgroundColor(state.clockLow ? TEXT_PAIRS.accentButton.bg : '');

    if (state.clockLow && !this.pulsing) {
      this.pulsing = true;
      this.clockText.scene.tweens.add({
        targets: this.clockText,
        alpha: 0.35,
        duration: 200,
        yoyo: true,
        repeat: -1,
      });
    } else if (!state.clockLow && this.pulsing) {
      this.pulsing = false;
      this.clockText.scene.tweens.killTweensOf(this.clockText);
      this.clockText.setAlpha(1);
    }
  }

  private drawHearts(lives: number): void {
    const g = this.hearts;
    g.clear();
    const filled = hexToNumber(TEAM.kolory.akcent);
    const empty = hexToNumber(TEAM.kolory.przygaszony);
    for (let i = 0; i < CONFIG.lives; i += 1) {
      const on = i < lives;
      g.fillStyle(on ? filled : empty, on ? 1 : 0.45);
      paintHeart(g, 52 + i * 9, 6);
    }
  }
}

function paintHeart(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
  g.fillCircle(x - 1.3, y, 1.6);
  g.fillCircle(x + 1.3, y, 1.6);
  g.fillTriangle(x - 2.6, y + 0.4, x + 2.6, y + 0.4, x, y + 3.4);
}
