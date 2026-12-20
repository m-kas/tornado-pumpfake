import Phaser from 'phaser';
import { prefersReducedMotion } from '../audio/engine';
import { CONFIG, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import {
  TEX_HEART,
  TEX_HEART_EMPTY,
  TEX_HEART_HALF_L,
  TEX_HEART_HALF_R,
  TEX_HEART_SHADOW,
} from '../gfx/install';
import { measureTextWidth } from '../gfx/fontGlyphs';
import { pixelText, tintFor } from '../gfx/pixelText';
import { MONEY_BADGE_LAYOUT } from '../logic/labelLayout';
import { streakMultiplier } from '../logic/shot';
import { shouldPulseStreak } from '../logic/streakPulse';
import {
  SCORE_FLASH_MS,
  lastHeartBeatScale,
  lifeLostPose,
  lifeRestoredPose,
} from './heartAnim';
import {
  HUD_BAND_H,
  HUD_CAPSULE,
  HUD_HEART,
  HUD_LABEL_GAP,
  HUD_LEFT,
  HUD_LINE_Y,
  HUD_RIGHT,
  HUD_ROW1_TEXT_Y,
  HUD_ROW2_TEXT_Y,
  heartX,
} from './hudLayout';
import { PAUSE_ICON, pauseHitBox, pauseIconCenter } from './pauseHit';
import { createScoreCountdown, updateScoreCountdown, type ScoreCountdown } from './scoreCountdown';

export { HUD_BAND_H };

export type HudState = {
  score: number;
  lives: number;
  level: number;
  clockMs: number;
  streak: number;
  clockLow: boolean;
  moneyBall: boolean;
};

/** MONEY BALL badge: 59×9, pixel rows y 11–19, centre x 90 (Etap 6c §6 / 7d). */
export const MONEY_BADGE = {
  w: MONEY_BADGE_LAYOUT.w,
  h: MONEY_BADGE_LAYOUT.h,
  x: MONEY_BADGE_LAYOUT.cx,
  top: MONEY_BADGE_LAYOUT.top,
} as const;

type HeartSlot = {
  shadow: Phaser.GameObjects.Image;
  body: Phaser.GameObjects.Image;
  halfL: Phaser.GameObjects.Image;
  halfR: Phaser.GameObjects.Image;
};

/** Top HUD strip: score, lives, level, clock, streak, money-ball badge. */
export class Hud {
  private readonly scene: Phaser.Scene;
  private readonly scoreValue: Phaser.GameObjects.BitmapText;
  private readonly hearts: HeartSlot[];
  private readonly levelLabel: Phaser.GameObjects.BitmapText;
  private readonly levelValue: Phaser.GameObjects.BitmapText;
  private readonly clockText: Phaser.GameObjects.BitmapText;
  private readonly streakLabel: Phaser.GameObjects.BitmapText;
  private readonly streakValue: Phaser.GameObjects.BitmapText;
  private readonly streakMult: Phaser.GameObjects.BitmapText;
  private readonly moneyBadge: Phaser.GameObjects.Container;
  private readonly moneyBg: Phaser.GameObjects.Rectangle;
  private readonly moneyLabel: Phaser.GameObjects.BitmapText;
  private pulsing = false;
  private lastStreak = 0;
  private lastScore = 0;
  private scoreFlashUntil = 0;
  private streakFlashUntil = 0;
  private lostIndex: number | null = null;
  private lostAt = 0;
  private restoredIndex: number | null = null;
  private restoredAt = 0;
  private scoreCountdown: ScoreCountdown = createScoreCountdown(0);
  private readonly pauseHit: Phaser.GameObjects.Zone;
  private readonly pauseIcon: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, onPause?: () => void) {
    this.scene = scene;
    scene.add
      .rectangle(GAME_WIDTH / 2, HUD_BAND_H / 2, GAME_WIDTH, HUD_BAND_H, hexToNumber(TEAM.kolory.ciemny))
      .setDepth(49)
      .setScrollFactor(0);
    scene.add
      .rectangle(GAME_WIDTH / 2, HUD_LINE_Y + 0.5, GAME_WIDTH, 1, hexToNumber(TEAM.kolory.akcent))
      .setDepth(49)
      .setScrollFactor(0);

    this.drawCapsule(scene);

    const muted = tintFor(TEXT_PAIRS.hudMuted.fg);
    const ink = tintFor(TEXT_PAIRS.hud.fg);
    pixelText(scene, HUD_LEFT, HUD_ROW1_TEXT_Y, 'PKT', { tint: muted, depth: 50 });
    this.scoreValue = pixelText(scene, HUD_LEFT, HUD_ROW1_TEXT_Y, '0', {
      tint: ink,
      depth: 50,
      bold: true,
    });
    this.hearts = [];
    for (let i = 0; i < CONFIG.lives; i += 1) {
      const x = heartX(i);
      const y = HUD_HEART.y;
      this.hearts.push({
        shadow: scene.add.image(x + 1, y + 1, TEX_HEART_SHADOW).setOrigin(0, 0).setDepth(50),
        body: scene.add.image(x, y, TEX_HEART).setOrigin(0, 0).setDepth(51),
        halfL: scene.add.image(x, y, TEX_HEART_HALF_L).setOrigin(0, 0).setDepth(51).setVisible(false),
        halfR: scene.add.image(x, y, TEX_HEART_HALF_R).setOrigin(0, 0).setDepth(51).setVisible(false),
      });
    }
    this.clockText = pixelText(scene, HUD_RIGHT, HUD_ROW1_TEXT_Y, '', {
      tint: ink,
      origin: [1, 0],
      depth: 50,
      bold: true,
    });
    this.streakLabel = pixelText(scene, HUD_LEFT, HUD_ROW2_TEXT_Y, 'SERIA', { tint: muted, depth: 50 });
    this.streakValue = pixelText(scene, HUD_LEFT, HUD_ROW2_TEXT_Y, '', {
      tint: ink,
      depth: 50,
      bold: true,
    });
    this.streakMult = pixelText(scene, HUD_LEFT, HUD_ROW2_TEXT_Y, '', {
      tint: tintFor(TEAM.gra.strefaZolta),
      depth: 50,
    });
    this.levelLabel = pixelText(scene, HUD_RIGHT, HUD_ROW2_TEXT_Y, 'POZ', {
      tint: muted,
      origin: [1, 0],
      depth: 50,
    });
    this.levelValue = pixelText(scene, HUD_RIGHT, HUD_ROW2_TEXT_Y, '', {
      tint: ink,
      origin: [1, 0],
      depth: 50,
      bold: true,
    });

    const hit = pauseHitBox();
    const iconAt = pauseIconCenter();
    this.pauseHit = scene.add
      .zone(hit.x + hit.w / 2, hit.y + hit.h / 2, hit.w, hit.h)
      .setDepth(52)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true });
    this.pauseIcon = scene.add.graphics().setDepth(52).setScrollFactor(0);
    const barW = 2;
    const gap = 1;
    const totalW = barW * 2 + gap;
    const left = iconAt.x - Math.floor(totalW / 2);
    const top = iconAt.y - Math.floor(PAUSE_ICON.h / 2);
    this.pauseIcon.fillStyle(hexToNumber(TEXT_PAIRS.hud.fg), 1);
    this.pauseIcon.fillRect(left, top, barW, PAUSE_ICON.h);
    this.pauseIcon.fillRect(left + barW + gap, top, barW, PAUSE_ICON.h);
    if (onPause) {
      this.pauseHit.on(Phaser.Input.Events.POINTER_UP, () => onPause());
    }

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

  private drawCapsule(scene: Phaser.Scene): void {
    const g = scene.add.graphics().setDepth(50).setScrollFactor(0);
    g.fillStyle(hexToNumber(TEAM.kolory.glowny), 1);
    const { x, y, w, h } = HUD_CAPSULE;
    // Cut corners: skip the four 1 px corners.
    g.fillRect(x + 1, y, w - 2, h);
    g.fillRect(x, y + 1, w, h - 2);
  }

  update(state: HudState): void {
    const dt = this.scene.game.loop.delta;
    const now = this.scene.time.now;
    const reduced = prefersReducedMotion();
    this.scoreCountdown = updateScoreCountdown(this.scoreCountdown, state.score, dt);
    if (state.score > this.lastScore) {
      this.scoreFlashUntil = now + SCORE_FLASH_MS;
    }
    this.lastScore = state.score;
    this.scoreValue.setText(String(this.scoreCountdown.display));
    this.scoreValue.x = HUD_LEFT + measureTextWidth('PKT') + HUD_LABEL_GAP;
    const flashing = !reduced && now < this.scoreFlashUntil;
    this.scoreValue.setTint(tintFor(flashing ? TEAM.gra.strefaZolta : TEXT_PAIRS.hud.fg));

    this.paintHearts(state.lives, now, reduced);

    const levelStr = String(state.level);
    this.levelValue.setText(levelStr);
    this.levelValue.x = HUD_RIGHT;
    this.levelLabel.x = HUD_RIGHT - measureTextWidth(levelStr, true) - HUD_LABEL_GAP;

    const showStreak = state.streak > 0;
    this.streakLabel.setVisible(showStreak);
    this.streakValue.setVisible(showStreak);
    if (showStreak) {
      const value = String(state.streak);
      this.streakValue.setText(value);
      const streakFlashing = !reduced && now < this.streakFlashUntil;
      this.streakValue.setTint(
        tintFor(streakFlashing ? TEAM.gra.strefaZolta : TEXT_PAIRS.hud.fg),
      );
      this.streakValue.x = HUD_LEFT + measureTextWidth('SERIA') + HUD_LABEL_GAP;
      const mult = streakMultiplier(state.streak);
      if (mult >= 2) {
        this.streakMult.setVisible(true);
        this.streakMult.setText(`x${mult}`);
        this.streakMult.x =
          this.streakValue.x + measureTextWidth(value, true) + HUD_LABEL_GAP;
      } else {
        this.streakMult.setVisible(false);
      }
    } else {
      this.streakMult.setVisible(false);
    }

    this.moneyBadge.setVisible(state.moneyBall);
    if (this.moneyLabel.width > MONEY_BADGE.w - 2) {
      this.moneyLabel.setScale((MONEY_BADGE.w - 2) / this.moneyLabel.width);
    } else {
      this.moneyLabel.setScale(1);
    }

    if (shouldPulseStreak(this.lastStreak, state.streak) && !reduced) {
      this.pulseStreak();
    }
    this.lastStreak = state.streak;

    const secs = Math.max(0, state.clockMs / 1000);
    this.clockText.setText(secs.toFixed(1));
    this.clockText.setTint(tintFor(state.clockLow ? TEAM.kolory.akcent : TEXT_PAIRS.hud.fg));

    if (state.clockLow && !this.pulsing && !reduced) {
      this.pulsing = true;
      this.clockText.scene.tweens.add({
        targets: this.clockText,
        alpha: 0.35,
        duration: 200,
        yoyo: true,
        repeat: -1,
      });
    } else if ((!state.clockLow || reduced) && this.pulsing) {
      this.pulsing = false;
      this.clockText.scene.tweens.killTweensOf(this.clockText);
      this.clockText.setAlpha(1);
    }
  }

  private paintHearts(lives: number, now: number, reduced: boolean): void {
    if (this.lostIndex !== null && (reduced || lifeLostPose(now - this.lostAt).done)) {
      this.lostIndex = null;
    }
    if (this.restoredIndex !== null && (reduced || lifeRestoredPose(now - this.restoredAt).done)) {
      this.restoredIndex = null;
    }

    this.hearts.forEach((slot, index) => {
      const x = heartX(index);
      const y = HUD_HEART.y;
      slot.body.setScale(1);
      slot.body.clearTint();
      slot.body.setAlpha(1);
      slot.body.setOrigin(0, 0);
      slot.body.setPosition(x, y);
      slot.shadow.setScale(1);
      slot.shadow.setOrigin(0, 0);
      slot.shadow.setPosition(x + 1, y + 1);
      slot.shadow.setAlpha(1);
      slot.shadow.setVisible(true);
      slot.halfL.setVisible(false);
      slot.halfR.setVisible(false);

      const placeScaled = (scale: number) => {
        slot.body.setOrigin(0.5, 0.5);
        slot.body.setPosition(x + HUD_HEART.w / 2, y + HUD_HEART.h / 2);
        slot.body.setScale(scale);
        slot.shadow.setOrigin(0.5, 0.5);
        slot.shadow.setPosition(x + 1 + HUD_HEART.w / 2, y + 1 + HUD_HEART.h / 2);
        slot.shadow.setScale(scale);
      };

      if (!reduced && this.lostIndex === index) {
        const pose = lifeLostPose(now - this.lostAt);
        if (pose.splitting) {
          slot.body.setVisible(false);
          slot.shadow.setVisible(false);
          slot.halfL.setVisible(true).setAlpha(pose.alpha).setPosition(x + pose.leftDx, y + pose.leftDy);
          slot.halfR.setVisible(true).setAlpha(pose.alpha).setPosition(x + pose.rightDx, y + pose.rightDy);
          return;
        }
        slot.body.setVisible(true).setTexture(TEX_HEART).setAlpha(pose.alpha);
        slot.shadow.setAlpha(pose.alpha);
        return;
      }

      if (!reduced && this.restoredIndex === index) {
        const pose = lifeRestoredPose(now - this.restoredAt);
        slot.body.setVisible(true).setTexture(TEX_HEART);
        placeScaled(pose.scale);
        if (pose.flash) slot.body.setTint(hexToNumber(TEAM.paleta.bialy.swiatlo));
        return;
      }

      const filled = index < lives;
      slot.body.setVisible(true).setTexture(filled ? TEX_HEART : TEX_HEART_EMPTY);
      slot.shadow.setVisible(filled);
      if (!reduced && lives === 1 && index === 0) {
        placeScaled(lastHeartBeatScale(now));
      }
    });
  }

  private pulseStreak(): void {
    this.scene.tweens.killTweensOf(this.streakValue);
    this.streakValue.setScale(1);
    // Same gold flash as the score, ~150 ms. No scale.
    this.streakFlashUntil = this.scene.time.now + SCORE_FLASH_MS;
  }

  /** Lost heart blinks like today, then splits (Etap 6c / 8e). */
  flashLifeLost(livesAfter: number): void {
    const index = livesAfter;
    if (!this.hearts[index]) return;
    if (prefersReducedMotion()) {
      this.lostIndex = null;
      return;
    }
    this.lostIndex = index;
    this.lostAt = this.scene.time.now;
    this.restoredIndex = null;
  }

  /** Restored heart jumps into the socket (Etap 8e). */
  flashLifeRestored(livesAfter: number): void {
    const index = livesAfter - 1;
    if (!this.hearts[index]) return;
    if (prefersReducedMotion()) {
      this.restoredIndex = null;
      return;
    }
    this.restoredIndex = index;
    this.restoredAt = this.scene.time.now;
    this.lostIndex = null;
  }

  moneyBadgeBounds(): { x: number; y: number; w: number; h: number } {
    return {
      x: MONEY_BADGE.x - MONEY_BADGE.w / 2,
      y: MONEY_BADGE.top,
      w: MONEY_BADGE.w,
      h: MONEY_BADGE.h,
    };
  }
}
