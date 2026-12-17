import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { TEAM } from '../data/team';

export type HudState = {
  score: number;
  lives: number;
  level: number;
  clockMs: number;
  streak: number;
  clockLow: boolean;
};

/** Top HUD strip: score, lives, level, clock, streak. */
export class Hud {
  private readonly scoreText: Phaser.GameObjects.Text;
  private readonly livesText: Phaser.GameObjects.Text;
  private readonly levelText: Phaser.GameObjects.Text;
  private readonly clockText: Phaser.GameObjects.Text;
  private readonly streakText: Phaser.GameObjects.Text;
  private pulsing = false;

  constructor(scene: Phaser.Scene) {
    const style = {
      fontFamily: 'monospace',
      fontSize: '8px',
      color: TEAM.kolory.jasny,
    } as const;

    this.scoreText = scene.add.text(4, 2, '', style).setDepth(50);
    this.livesText = scene.add.text(56, 2, '', style).setDepth(50);
    this.levelText = scene.add.text(100, 2, '', style).setDepth(50);
    this.clockText = scene.add.text(GAME_WIDTH - 4, 2, '', style).setOrigin(1, 0).setDepth(50);
    this.streakText = scene.add.text(4, 12, '', { ...style, color: TEAM.kolory.drugi }).setDepth(50);
  }

  update(state: HudState): void {
    this.scoreText.setText(`PKT ${state.score}`);
    this.livesText.setText(`ZYC ${state.lives}`);
    this.levelText.setText(`POZ ${state.level}`);
    this.streakText.setText(state.streak > 0 ? `SERIA ${state.streak}` : '');

    const secs = Math.max(0, state.clockMs / 1000);
    this.clockText.setText(secs.toFixed(1));
    this.clockText.setColor(state.clockLow ? TEAM.kolory.akcent : TEAM.kolory.jasny);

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
}
