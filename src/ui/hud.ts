import Phaser from 'phaser';
import { prefersReducedMotion } from '../audio/engine';
import { CONFIG, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { TEX_HEART, TEX_HEART_EMPTY } from '../gfx/install';
import { pixelText, tintFor } from '../gfx/pixelText';
import { shouldPulseStreak } from '../logic/streakPulse';
import { HUD_HEART, pozX } from './hudLayout';

export type HudState = {
  score: number;
  lives: number;
  level: number;
  clockMs: number;
  streak: number;
  clockLow: boolean;
  moneyBall: boolean;
  /** "#28 · #7" or just the player when nobody is defending yet. */
  matchup: string;
};

/** Height of the dark band covering both HUD rows. */
export const HUD_BAND_H = 20;

/** MONEY BALL badge: 59×9, pixel rows y 11–19, centre x 90 (Etap 6c §6). */
export const MONEY_BADGE = { w: 59, h: 9, x: 90, top: 11 } as const;

const SCORE_COUNT_MS = 300;

/** Top HUD strip: score, lives, level, clock, streak, money-ball badge. */
export class Hud {
  private readonly scene: Phaser.Scene;
  private readonly scoreText: Phaser.GameObjects.BitmapText;
  private readonly hearts: Phaser.GameObjects.Image[];
  private readonly levelText: Phaser.GameObjects.BitmapText;
  private readonly clockText: Phaser.GameObjects.BitmapText;
  private readonly streakText: Phaser.GameObjects.BitmapText;
  private readonly matchupText: Phaser.GameObjects.BitmapText;
  private readonly moneyBadge: Phaser.GameObjects.Container;
  private readonly moneyBg: Phaser.GameObjects.Rectangle;
  private readonly moneyLabel: Phaser.GameObjects.BitmapText;
  private pulsing = false;
  /** Last streak value seen — used to pulse only when crossing x2 / x3. */
  private lastStreak = 0;
  /** Heart indices mid life-lost blink / life-restored pop. */
  private readonly busyHearts = new Set<number>();
  /** Displayed score during count-up. */
  private displayScore = 0;
  private scoreTween: { value: number } = { value: 0 };

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    scene.add
      .rectangle(GAME_WIDTH / 2, HUD_BAND_H / 2, GAME_WIDTH, HUD_BAND_H, hexToNumber(TEAM.kolory.ciemny))
      .setDepth(49)
      .setScrollFactor(0);

    const ink = tintFor(TEXT_PAIRS.hud.fg);
    this.scoreText = pixelText(scene, 2, 1, '', { tint: ink, depth: 50 });
    this.hearts = [];
    for (let i = 0; i < CONFIG.lives; i += 1) {
      this.hearts.push(
        scene.add
          .image(HUD_HEART.x0 + i * HUD_HEART.step, HUD_HEART.y, TEX_HEART)
          .setOrigin(0, 0)
          .setDepth(50),
      );
    }
    this.levelText = pixelText(scene, pozX(), 1, '', { tint: ink, depth: 50 });
    this.clockText = pixelText(scene, GAME_WIDTH - 2, 1, '', { tint: ink, origin: [1, 0], depth: 50 });
    this.streakText = pixelText(scene, 2, 10, '', { tint: ink, depth: 50 });
    this.matchupText = pixelText(scene, GAME_WIDTH - 2, 10, '', {
      tint: ink,
      origin: [1, 0],
      depth: 50,
    });

    this.moneyBg = scene.add
      .rectangle(0, 0, MONEY_BADGE.w, MONEY_BADGE.h, hexToNumber(TEAM.kolory.akcent))
      .setOrigin(0.5, 0);
    this.moneyLabel = pixelText(scene, 0, MONEY_BADGE.h / 2, 'MONEY BALL', {
      tint: tintFor(TEAM.paleta.bialy.swiatlo),
      origin: [0.5, 0.5],
      align: 'center',
    });
    this.moneyBadge = scene.add
      .container(MONEY_BADGE.x, MONEY_BADGE.top, [this.moneyBg, this.moneyLabel])
      .setDepth(51)
      .setVisible(false);
  }

  update(state: HudState): void {
    this.tweenScoreTo(state.score);
    this.hearts.forEach((heart, index) => {
      if (this.busyHearts.has(index)) return;
      heart.setTexture(index < state.lives ? TEX_HEART : TEX_HEART_EMPTY);
    });
    this.levelText.setText(`POZ ${state.level}`);
    this.streakText.setText(state.streak > 0 ? `SERIA ${state.streak}` : '');
    this.matchupText.setText(state.matchup);
    this.moneyBadge.setVisible(state.moneyBall);
    // Keep the label fully inside the 59×9 plate.
    if (this.moneyLabel.width > MONEY_BADGE.w - 2) {
      this.moneyLabel.setScale((MONEY_BADGE.w - 2) / this.moneyLabel.width);
    } else {
      this.moneyLabel.setScale(1);
    }

    if (shouldPulseStreak(this.lastStreak, state.streak) && !prefersReducedMotion()) {
      this.pulseStreak();
    }
    this.lastStreak = state.streak;

    const secs = Math.max(0, state.clockMs / 1000);
    this.clockText.setText(secs.toFixed(1));
    this.clockText.setTint(tintFor(state.clockLow ? TEAM.kolory.akcent : TEXT_PAIRS.hud.fg));

    if (state.clockLow && !this.pulsing && !prefersReducedMotion()) {
      this.pulsing = true;
      this.clockText.scene.tweens.add({
        targets: this.clockText,
        alpha: 0.35,
        duration: 200,
        yoyo: true,
        repeat: -1,
      });
    } else if ((!state.clockLow || prefersReducedMotion()) && this.pulsing) {
      this.pulsing = false;
      this.clockText.scene.tweens.killTweensOf(this.clockText);
      this.clockText.setAlpha(1);
    }
  }

  /** Count PKT up (or snap down) over ~300 ms. */
  private tweenScoreTo(target: number): void {
    if (target === this.displayScore) {
      this.scoreText.setText(`PKT ${this.displayScore}`);
      return;
    }
    if (target < this.displayScore) {
      this.scene.tweens.killTweensOf(this.scoreTween);
      this.displayScore = target;
      this.scoreTween.value = target;
      this.scoreText.setText(`PKT ${target}`);
      return;
    }
    this.scene.tweens.killTweensOf(this.scoreTween);
    this.scoreTween.value = this.displayScore;
    this.scene.tweens.add({
      targets: this.scoreTween,
      value: target,
      duration: SCORE_COUNT_MS,
      ease: 'Linear',
      onUpdate: () => {
        this.displayScore = Math.round(this.scoreTween.value);
        this.scoreText.setText(`PKT ${this.displayScore}`);
      },
      onComplete: () => {
        this.displayScore = target;
        this.scoreText.setText(`PKT ${target}`);
      },
    });
  }

  /** Brief scale pop when the streak hits an x2 / x3 threshold. */
  private pulseStreak(): void {
    this.scene.tweens.killTweensOf(this.streakText);
    this.streakText.setScale(1);
    this.scene.tweens.add({
      targets: this.streakText,
      scale: 1.35,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  /** Lost heart blinks 3× every 100 ms (Etap 6c §9). */
  flashLifeLost(livesAfter: number): void {
    const index = livesAfter;
    const heart = this.hearts[index];
    if (!heart) return;
    this.scene.tweens.killTweensOf(heart);
    this.busyHearts.add(index);
    heart.setTexture(TEX_HEART);
    heart.setAlpha(1);
    this.scene.tweens.add({
      targets: heart,
      alpha: 0.15,
      duration: 100,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        heart.setAlpha(1);
        heart.setTexture(TEX_HEART_EMPTY);
        this.busyHearts.delete(index);
      },
    });
  }

  /** Restored heart pops in with a brief flash (Etap 6c §9). */
  flashLifeRestored(livesAfter: number): void {
    const index = livesAfter - 1;
    const heart = this.hearts[index];
    if (!heart) return;
    this.scene.tweens.killTweensOf(heart);
    this.busyHearts.add(index);
    heart.setTexture(TEX_HEART);
    heart.setAlpha(0.2);
    heart.setScale(1.6);
    this.scene.tweens.add({
      targets: heart,
      alpha: 1,
      scale: 1,
      duration: 220,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.busyHearts.delete(index);
      },
    });
  }

  /** Badge bounds for layout tests. */
  moneyBadgeBounds(): { x: number; y: number; w: number; h: number } {
    return {
      x: MONEY_BADGE.x - MONEY_BADGE.w / 2,
      y: MONEY_BADGE.top,
      w: MONEY_BADGE.w,
      h: MONEY_BADGE.h,
    };
  }
}
