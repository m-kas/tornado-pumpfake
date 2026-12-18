/**
 * Level-up VS card drawn inside GameScene (Etap 8d).
 * Replaces the pre-match VsScene. Etap 9 coach entry reuses this component.
 */

import Phaser from 'phaser';
import { playSfx, prefersReducedMotion } from '../audio/engine';
import { SfxId } from '../audio/sfx';
import { GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import type { RosterPlayer } from '../data/roster';
import { TEAM, hexToNumber } from '../data/team';
import { ATK, attackerKey, defenderKey } from '../gfx/actors';
import { TEX_SHADOW } from '../gfx/install';
import { PixelPlate, pixelText, tintFor } from '../gfx/pixelText';
import { selectPlayerLabel } from '../logic/vsRival';
import {
  VS_CARD_ACTOR_SCALE,
  VS_CARD_CAPTION_Y,
  VS_CARD_CENTER_X,
  VS_CARD_CENTER_Y,
  VS_CARD_DROP_MS,
  VS_CARD_FEET_Y,
  VS_CARD_FLASH_MS,
  VS_CARD_HINT,
  VS_CARD_LABEL_Y,
  VS_CARD_LEVEL_Y,
  VS_CARD_PLAYER_X,
  VS_CARD_RIVAL_X,
  VS_CARD_RIVALRY_Y,
  VS_CARD_SHAKE_MS,
  VS_CARD_SHAKE_PX,
  VS_CARD_SLIDE_MS,
  VS_CARD_TIP_Y,
  VS_CARD_TITLE,
  VS_CARD_TOP,
  VS_CARD_BOTTOM,
  VS_CARD_VS_AFTER_MS,
  vsCardCaption,
  vsCardLevelTitle,
  vsCardPlateCenterX,
} from './vsCardLayout';

export type VsCardOptions = {
  level: number;
  player: RosterPlayer;
  rival: RosterPlayer;
  /** Novelty line from the level banner tip table (may be empty). */
  tip?: string;
  rivalryLine?: string | null;
  /** Override caption under the rival (Etap 9 coach entry). */
  caption?: string | null;
  /** Override top title (default `POZIOM N`). */
  title?: string;
  reducedMotion?: boolean;
  depth?: number;
};

export class VsCard {
  readonly root: Phaser.GameObjects.Container;
  readonly dismissHint: Phaser.GameObjects.BitmapText;

  private readonly scene: Phaser.Scene;
  private readonly reduced: boolean;
  private animating: boolean;
  private finishedIntro = false;
  private timers: Phaser.Time.TimerEvent[] = [];
  private shakeTween?: Phaser.Tweens.Tween;
  private playerSprite: Phaser.GameObjects.Sprite;
  private playerShadow: Phaser.GameObjects.Image;
  private rivalSprite: Phaser.GameObjects.Sprite;
  private rivalShadow: Phaser.GameObjects.Image;
  private vsLabel: Phaser.GameObjects.BitmapText;
  private tipLabel?: Phaser.GameObjects.BitmapText;
  private labelRoots: Phaser.GameObjects.Container[] = [];

  constructor(scene: Phaser.Scene, opts: VsCardOptions) {
    this.scene = scene;
    this.reduced = opts.reducedMotion ?? prefersReducedMotion();
    this.animating = !this.reduced;

    const depth = opts.depth ?? 80;
    const title = opts.title ?? vsCardLevelTitle(opts.level);
    const caption =
      opts.caption === undefined ? vsCardCaption(opts.level) : opts.caption;
    const tip = (opts.tip ?? '').trim();
    const rivalry = opts.rivalryLine?.trim() || null;

    const bg = this.drawSplitBackground(scene);

    const playerName = selectPlayerLabel(opts.player);
    const rivalName = selectPlayerLabel(opts.rival);

    this.playerSprite = scene.add
      .sprite(this.reduced ? VS_CARD_PLAYER_X : -40, VS_CARD_FEET_Y, attackerKey(opts.player.id), ATK.dribbleA)
      .setOrigin(0.5, 1)
      .setScale(VS_CARD_ACTOR_SCALE);
    this.playerShadow = scene.add
      .image(this.playerSprite.x, VS_CARD_FEET_Y, TEX_SHADOW)
      .setOrigin(0.5, 0.5)
      .setScale(VS_CARD_ACTOR_SCALE * 0.9, VS_CARD_ACTOR_SCALE * 0.55);
    this.rivalSprite = scene.add
      .sprite(
        this.reduced ? VS_CARD_RIVAL_X : GAME_WIDTH + 40,
        VS_CARD_FEET_Y,
        defenderKey(opts.rival.id),
        0,
      )
      .setOrigin(0.5, 1)
      .setScale(VS_CARD_ACTOR_SCALE);
    this.rivalShadow = scene.add
      .image(this.rivalSprite.x, VS_CARD_FEET_Y, TEX_SHADOW)
      .setOrigin(0.5, 0.5)
      .setScale(VS_CARD_ACTOR_SCALE * 0.9, VS_CARD_ACTOR_SCALE * 0.55);

    const levelLabel = pixelText(scene, VS_CARD_CENTER_X, VS_CARD_LEVEL_Y, title, {
      size: 12,
      origin: [0.5, 0.5],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hud.fg),
    });

    const playerLabel = new PixelPlate(
      scene,
      vsCardPlateCenterX(VS_CARD_PLAYER_X, playerName),
      VS_CARD_LABEL_Y,
      depth + 1,
      { tint: tintFor(TEXT_PAIRS.hud.fg) },
    );
    playerLabel.setText(playerName);
    playerLabel.setVisible(true);

    const rivalLabel = new PixelPlate(
      scene,
      vsCardPlateCenterX(VS_CARD_RIVAL_X, rivalName),
      VS_CARD_LABEL_Y,
      depth + 1,
      { tint: tintFor(TEXT_PAIRS.hud.fg) },
    );
    rivalLabel.setText(rivalName);
    rivalLabel.setVisible(true);

    this.labelRoots = [playerLabel.root, rivalLabel.root];

    let captionRoot: Phaser.GameObjects.Container | undefined;
    if (caption) {
      const plate = new PixelPlate(
        scene,
        vsCardPlateCenterX(VS_CARD_RIVAL_X, caption),
        VS_CARD_CAPTION_Y,
        depth + 1,
        { tint: tintFor(TEXT_PAIRS.hudMuted.fg) },
      );
      plate.setText(caption);
      plate.setVisible(true);
      captionRoot = plate.root;
      this.labelRoots.push(captionRoot);
    }

    let rivalryRoot: Phaser.GameObjects.Container | undefined;
    if (rivalry) {
      const plate = new PixelPlate(
        scene,
        vsCardPlateCenterX(VS_CARD_RIVAL_X, rivalry),
        VS_CARD_RIVALRY_Y,
        depth + 1,
        { tint: tintFor(TEXT_PAIRS.hudMuted.fg) },
      );
      plate.setText(rivalry);
      plate.setVisible(true);
      rivalryRoot = plate.root;
      this.labelRoots.push(rivalryRoot);
    }

    if (tip) {
      this.tipLabel = pixelText(scene, VS_CARD_CENTER_X, VS_CARD_TIP_Y, tip, {
        size: 6,
        origin: [0.5, 0.5],
        align: 'center',
        tint: tintFor(TEXT_PAIRS.hudMuted.fg),
        maxWidth: GAME_WIDTH - 12,
      });
    }

    this.vsLabel = pixelText(
      scene,
      VS_CARD_CENTER_X,
      this.reduced ? VS_CARD_CENTER_Y : VS_CARD_TOP - 20,
      VS_CARD_TITLE,
      {
        size: 18,
        origin: [0.5, 0.5],
        align: 'center',
        tint: tintFor(TEXT_PAIRS.hud.fg),
      },
    );
    if (!this.reduced) {
      this.vsLabel.setVisible(false);
      for (const root of this.labelRoots) root.setAlpha(0);
      this.tipLabel?.setAlpha(0);
    }

    this.dismissHint = pixelText(scene, VS_CARD_CENTER_X, VS_CARD_BOTTOM - 8, VS_CARD_HINT, {
      tint: tintFor(TEXT_PAIRS.bannerHint.fg),
      origin: [0.5, 1],
      align: 'center',
    }).setVisible(false);

    const children: Phaser.GameObjects.GameObject[] = [
      bg,
      this.playerShadow,
      this.rivalShadow,
      this.playerSprite,
      this.rivalSprite,
      levelLabel,
      this.vsLabel,
      playerLabel.root,
      rivalLabel.root,
      this.dismissHint,
    ];
    if (captionRoot) children.push(captionRoot);
    if (rivalryRoot) children.push(rivalryRoot);
    if (this.tipLabel) children.push(this.tipLabel);

    this.root = scene.add.container(0, 0, children).setDepth(depth);

    if (this.reduced) {
      this.finishedIntro = true;
      this.animating = false;
    } else {
      this.playIntro();
    }
  }

  isAnimating(): boolean {
    return this.animating;
  }

  /** Snap to the final pose; next tap may dismiss the card. */
  skipAnimation(): void {
    if (!this.animating || this.finishedIntro) return;
    this.finishedIntro = true;
    this.animating = false;
    for (const t of this.timers) t.remove(false);
    this.timers = [];
    this.scene.tweens.killTweensOf([
      this.playerSprite,
      this.playerShadow,
      this.rivalSprite,
      this.rivalShadow,
      this.vsLabel,
    ]);
    this.shakeTween?.stop();
    this.shakeTween = undefined;
    this.scene.tweens.killTweensOf(this.scene.cameras.main);
    this.scene.cameras.main.setScroll(0, 0);

    this.playerSprite.x = VS_CARD_PLAYER_X;
    this.playerShadow.x = VS_CARD_PLAYER_X;
    this.rivalSprite.x = VS_CARD_RIVAL_X;
    this.rivalShadow.x = VS_CARD_RIVAL_X;
    this.vsLabel.setVisible(true);
    this.vsLabel.y = VS_CARD_CENTER_Y;
    for (const root of this.labelRoots) root.setAlpha(1);
    this.tipLabel?.setAlpha(1);
  }

  destroy(): void {
    for (const t of this.timers) t.remove(false);
    this.timers = [];
    this.shakeTween?.stop();
    this.shakeTween = undefined;
    this.scene.tweens.killTweensOf(this.scene.cameras.main);
    this.scene.cameras.main.setScroll(0, 0);
    this.scene.tweens.killTweensOf(this.dismissHint);
    this.root.destroy(true);
  }

  private drawSplitBackground(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
    const g = scene.add.graphics();
    const dark = hexToNumber(TEAM.stroje.domowy.koszulka);
    const light = hexToNumber(TEAM.stroje.drugi.koszulka);
    const stripe = hexToNumber(TEAM.stroje.domowy.paski);
    const top = VS_CARD_TOP;
    const bottom = VS_CARD_BOTTOM;
    const h = bottom - top;
    // Diagonal split clipped to the court band.
    g.fillStyle(dark, 1);
    g.fillTriangle(0, top, GAME_WIDTH, top, 0, bottom);
    g.fillStyle(light, 1);
    g.fillTriangle(GAME_WIDTH, top, GAME_WIDTH, bottom, 0, bottom);
    g.lineStyle(2, stripe, 0.55);
    for (let i = -h; i < GAME_WIDTH + h; i += 10) {
      g.lineBetween(i, top, i + h, bottom);
    }
    return g;
  }

  private playIntro(): void {
    const snap = (obj: Phaser.GameObjects.Components.Transform) => {
      obj.x = Math.round(obj.x);
      obj.y = Math.round(obj.y);
    };

    this.scene.tweens.add({
      targets: [this.playerSprite, this.playerShadow],
      x: VS_CARD_PLAYER_X,
      duration: VS_CARD_SLIDE_MS,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        snap(this.playerSprite);
        snap(this.playerShadow);
      },
    });
    this.scene.tweens.add({
      targets: [this.rivalSprite, this.rivalShadow],
      x: VS_CARD_RIVAL_X,
      duration: VS_CARD_SLIDE_MS,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        snap(this.rivalSprite);
        snap(this.rivalShadow);
      },
    });

    this.timers.push(
      this.scene.time.delayedCall(VS_CARD_SLIDE_MS, () => {
        if (this.finishedIntro) return;
        for (const root of this.labelRoots) root.setAlpha(1);
        this.tipLabel?.setAlpha(1);
      }),
    );

    this.timers.push(
      this.scene.time.delayedCall(VS_CARD_VS_AFTER_MS, () => {
        if (this.finishedIntro) return;
        this.vsLabel.setVisible(true);
        this.vsLabel.y = VS_CARD_TOP - 20;
        this.scene.tweens.add({
          targets: this.vsLabel,
          y: VS_CARD_CENTER_Y,
          duration: VS_CARD_DROP_MS,
          ease: 'Bounce.easeOut',
          onUpdate: () => {
            this.vsLabel.y = Math.round(this.vsLabel.y);
          },
          onComplete: () => this.onVsLand(),
        });
      }),
    );
  }

  private onVsLand(): void {
    if (this.finishedIntro) return;
    this.finishedIntro = true;
    this.animating = false;
    playSfx(SfxId.Block);
    if (this.reduced) return;

    const cam = this.scene.cameras.main;
    const flash = this.scene.add
      .rectangle(
        GAME_WIDTH / 2,
        (VS_CARD_TOP + VS_CARD_BOTTOM) / 2,
        GAME_WIDTH,
        VS_CARD_BOTTOM - VS_CARD_TOP,
        hexToNumber(TEAM.paleta.bialy.swiatlo),
        0.7,
      )
      .setDepth(this.root.depth + 5);
    this.root.add(flash);
    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      duration: VS_CARD_FLASH_MS,
      onComplete: () => flash.destroy(),
    });
    this.shakeTween = this.scene.tweens.add({
      targets: cam,
      scrollX: VS_CARD_SHAKE_PX,
      duration: VS_CARD_SHAKE_MS / 3,
      yoyo: true,
      repeat: 1,
      onUpdate: () => {
        cam.scrollX = Math.round(cam.scrollX);
      },
      onComplete: () => {
        cam.setScroll(0, 0);
      },
    });
  }
}
