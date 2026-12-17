import Phaser from 'phaser';
import { CONFIG, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { TEX_HEART, TEX_HEART_EMPTY } from '../gfx/install';
import { pixelText, tintFor } from '../gfx/pixelText';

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

/** Height of the dark band covering both HUD rows. */
export const HUD_BAND_H = 20;

/** Top HUD strip: score, lives, level, clock, streak. */
export class Hud {
  private readonly scoreText: Phaser.GameObjects.BitmapText;
  private readonly hearts: Phaser.GameObjects.Image[];
  private readonly levelText: Phaser.GameObjects.BitmapText;
  private readonly clockText: Phaser.GameObjects.BitmapText;
  private readonly streakText: Phaser.GameObjects.BitmapText;
  private readonly matchupText: Phaser.GameObjects.BitmapText;
  private pulsing = false;

  constructor(scene: Phaser.Scene) {
    scene.add
      .rectangle(GAME_WIDTH / 2, HUD_BAND_H / 2, GAME_WIDTH, HUD_BAND_H, hexToNumber(TEAM.kolory.ciemny))
      .setDepth(49)
      .setScrollFactor(0);

    const ink = tintFor(TEXT_PAIRS.hud.fg);
    this.scoreText = pixelText(scene, 2, 1, '', { tint: ink, depth: 50 });
    this.hearts = [];
    for (let i = 0; i < CONFIG.lives; i += 1) {
      this.hearts.push(scene.add.image(46 + i * 7, 2, TEX_HEART).setOrigin(0, 0).setDepth(50));
    }
    this.levelText = pixelText(scene, 70, 1, '', { tint: ink, depth: 50 });
    this.clockText = pixelText(scene, GAME_WIDTH - 2, 1, '', { tint: ink, origin: [1, 0], depth: 50 });
    this.streakText = pixelText(scene, 2, 10, '', { tint: ink, depth: 50 });
    this.matchupText = pixelText(scene, GAME_WIDTH - 2, 10, '', {
      tint: ink,
      origin: [1, 0],
      depth: 50,
    });
  }

  update(state: HudState): void {
    this.scoreText.setText(`PKT ${state.score}`);
    this.hearts.forEach((heart, index) => {
      heart.setTexture(index < state.lives ? TEX_HEART : TEX_HEART_EMPTY);
    });
    this.levelText.setText(`POZ ${state.level}`);
    this.streakText.setText(state.streak > 0 ? `SERIA ${state.streak}` : '');
    this.matchupText.setText(state.matchup);

    const secs = Math.max(0, state.clockMs / 1000);
    this.clockText.setText(secs.toFixed(1));
    this.clockText.setTint(tintFor(state.clockLow ? TEAM.kolory.akcent : TEXT_PAIRS.hud.fg));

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
