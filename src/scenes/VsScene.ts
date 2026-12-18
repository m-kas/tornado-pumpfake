/**
 * Arcade VS interstitial (Etap 8b).
 * Rival may be any roster character (coach arrives in Etap 9).
 */

import Phaser from 'phaser';
import { playSfx, prefersReducedMotion } from '../audio/engine';
import { SfxId } from '../audio/sfx';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { playerById, ROSTER, type RosterPlayer } from '../data/roster';
import { TEAM, hexToNumber } from '../data/team';
import { ATK, attackerKey, defenderKey } from '../gfx/actors';
import { TEX_SHADOW } from '../gfx/install';
import { PixelPlate, pixelText, tintFor } from '../gfx/pixelText';
import { DEFAULT_MODE } from '../logic/modes';
import { seedFromUrl } from '../logic/rng';
import {
  firstDefenderPlayer,
  selectPlayerLabel,
  vsRivalryLine,
} from '../logic/vsRival';
import { getPlayerRecord } from '../storage';
import {
  VS_ACTOR_SCALE,
  VS_CENTER_X,
  VS_CENTER_Y,
  VS_DROP_MS,
  VS_DURATION_MS,
  VS_FIRST_LABEL,
  VS_FLASH_MS,
  VS_LABEL_Y,
  VS_PLAYER_FEET_Y,
  VS_PLAYER_X,
  VS_RIVAL_FEET_Y,
  VS_RIVAL_X,
  VS_SHAKE_MS,
  VS_SHAKE_PX,
  VS_SKIP_AFTER_MS,
  VS_SLIDE_MS,
  VS_SUB_Y,
  VS_TITLE,
  vsPlateCenterX,
} from '../ui/vsLayout';

export type VsSceneData = {
  playerId: string;
  /** Optional explicit rival (defaults to level-2 defender for seed). */
  rivalId?: string;
  seed?: number;
};

export class VsScene extends Phaser.Scene {
  private playerId = '';
  private rivalId = '';
  private seed = 0;
  private startedAt = 0;
  private finished = false;
  private reduced = false;
  private root?: Phaser.GameObjects.Container;
  private timers: Phaser.Time.TimerEvent[] = [];
  private shakeTween?: Phaser.Tweens.Tween;

  constructor() {
    super('Vs');
  }

  create(data?: VsSceneData): void {
    this.finished = false;
    this.timers = [];
    this.shakeTween = undefined;
    this.reduced = prefersReducedMotion();
    this.startedAt = this.time.now;

    const rosterIds = ROSTER.map((p) => p.id);
    this.playerId =
      data?.playerId && rosterIds.includes(data.playerId) ? data.playerId : rosterIds[0]!;
    this.seed =
      typeof data?.seed === 'number' && Number.isFinite(data.seed)
        ? Math.floor(data.seed) >>> 0
        : seedFromUrl();

    const rival = resolveVsRival(this.seed, this.playerId, data?.rivalId);
    this.rivalId = rival.id;

    const player = playerById(this.playerId) ?? ROSTER[0]!;

    this.drawSplitBackground();
    this.root = this.add.container(0, 0).setDepth(10);

    const playerSprite = this.add
      .sprite(this.reduced ? VS_PLAYER_X : -40, VS_PLAYER_FEET_Y, attackerKey(player.id), ATK.dribbleA)
      .setOrigin(0.5, 1)
      .setScale(VS_ACTOR_SCALE);
    const playerShadow = this.add
      .image(playerSprite.x, VS_PLAYER_FEET_Y, TEX_SHADOW)
      .setOrigin(0.5, 0.5)
      .setScale(VS_ACTOR_SCALE * 0.9, VS_ACTOR_SCALE * 0.55);
    const rivalSprite = this.add
      .sprite(
        this.reduced ? VS_RIVAL_X : GAME_WIDTH + 40,
        VS_RIVAL_FEET_Y,
        defenderKey(rival.id),
        0,
      )
      .setOrigin(0.5, 1)
      .setScale(VS_ACTOR_SCALE);
    const rivalShadow = this.add
      .image(rivalSprite.x, VS_RIVAL_FEET_Y, TEX_SHADOW)
      .setOrigin(0.5, 0.5)
      .setScale(VS_ACTOR_SCALE * 0.9, VS_ACTOR_SCALE * 0.55);

    const playerName = selectPlayerLabel(player);
    const rivalName = selectPlayerLabel(rival);
    const playerLabel = new PixelPlate(
      this,
      vsPlateCenterX(VS_PLAYER_X, playerName),
      VS_LABEL_Y,
      12,
      { tint: tintFor(TEXT_PAIRS.hud.fg) },
    );
    playerLabel.setText(playerName);
    playerLabel.setVisible(true);

    const rivalLabel = new PixelPlate(
      this,
      vsPlateCenterX(VS_RIVAL_X, rivalName),
      VS_LABEL_Y,
      12,
      { tint: tintFor(TEXT_PAIRS.hud.fg) },
    );
    rivalLabel.setText(rivalName);
    rivalLabel.setVisible(true);

    const sub = new PixelPlate(
      this,
      vsPlateCenterX(VS_RIVAL_X, VS_FIRST_LABEL),
      VS_SUB_Y,
      12,
      { tint: tintFor(TEXT_PAIRS.hudMuted.fg) },
    );
    sub.setText(VS_FIRST_LABEL);
    sub.setVisible(true);

    const record = getPlayerRecord(DEFAULT_MODE.id, this.playerId);
    const rivalry = vsRivalryLine(record.vs[this.rivalId]);
    let rivalryPlate: PixelPlate | undefined;
    if (rivalry) {
      rivalryPlate = new PixelPlate(
        this,
        vsPlateCenterX(VS_RIVAL_X, rivalry),
        VS_SUB_Y + 16,
        12,
        { tint: tintFor(TEXT_PAIRS.hudMuted.fg) },
      );
      rivalryPlate.setText(rivalry);
      rivalryPlate.setVisible(true);
    }

    const vsLabel = pixelText(this, VS_CENTER_X, this.reduced ? VS_CENTER_Y : -20, VS_TITLE, {
      size: 18,
      origin: [0.5, 0.5],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hud.fg),
    });
    if (!this.reduced) {
      vsLabel.setVisible(false);
      playerLabel.root.setAlpha(0);
      rivalLabel.root.setAlpha(0);
      sub.root.setAlpha(0);
      rivalryPlate?.root.setAlpha(0);
    }

    this.root.add([
      playerShadow,
      rivalShadow,
      playerSprite,
      rivalSprite,
      playerLabel.root,
      rivalLabel.root,
      sub.root,
      vsLabel,
    ]);
    if (rivalryPlate) this.root.add(rivalryPlate.root);

    const labelRoots = [
      playerLabel.root,
      rivalLabel.root,
      sub.root,
      rivalryPlate?.root,
    ];

    if (this.reduced) {
      this.timers.push(this.time.delayedCall(VS_SKIP_AFTER_MS, () => this.finish()));
    } else {
      this.playIntro(playerSprite, playerShadow, rivalSprite, rivalShadow, vsLabel, labelRoots);
    }

    this.input.on(Phaser.Input.Events.POINTER_UP, this.onTap, this);
    const keyboard = this.input.keyboard;
    if (keyboard) {
      const onKey = () => this.onTap();
      keyboard.on('keydown', onKey);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => keyboard.off('keydown', onKey));
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off(Phaser.Input.Events.POINTER_UP, this.onTap, this);
      for (const t of this.timers) t.remove(false);
      this.timers = [];
    });

    this.timers.push(this.time.delayedCall(VS_DURATION_MS, () => this.finish()));
  }

  private drawSplitBackground(): void {
    const g = this.add.graphics().setDepth(0);
    const dark = hexToNumber(TEAM.stroje.domowy.koszulka);
    const light = hexToNumber(TEAM.stroje.drugi.koszulka);
    const stripe = hexToNumber(TEAM.stroje.domowy.paski);
    // Diagonal split: attacker (home kit) left/bottom, defender (away) right/top.
    g.fillStyle(dark, 1);
    g.fillTriangle(0, 0, GAME_WIDTH, 0, 0, GAME_HEIGHT);
    g.fillStyle(light, 1);
    g.fillTriangle(GAME_WIDTH, 0, GAME_WIDTH, GAME_HEIGHT, 0, GAME_HEIGHT);
    // Red kit stripes
    g.lineStyle(2, stripe, 0.55);
    for (let i = -GAME_HEIGHT; i < GAME_WIDTH + GAME_HEIGHT; i += 10) {
      g.lineBetween(i, 0, i + GAME_HEIGHT, GAME_HEIGHT);
    }
  }

  private playIntro(
    player: Phaser.GameObjects.Sprite,
    playerShadow: Phaser.GameObjects.Image,
    rival: Phaser.GameObjects.Sprite,
    rivalShadow: Phaser.GameObjects.Image,
    vsLabel: Phaser.GameObjects.BitmapText,
    labels: Array<Phaser.GameObjects.Container | undefined>,
  ): void {
    const snap = (obj: Phaser.GameObjects.Components.Transform) => {
      obj.x = Math.round(obj.x);
      obj.y = Math.round(obj.y);
    };

    this.tweens.add({
      targets: [player, playerShadow],
      x: VS_PLAYER_X,
      duration: VS_SLIDE_MS,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        snap(player);
        snap(playerShadow);
      },
    });
    this.tweens.add({
      targets: [rival, rivalShadow],
      x: VS_RIVAL_X,
      duration: VS_SLIDE_MS,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        snap(rival);
        snap(rivalShadow);
      },
    });

    this.timers.push(
      this.time.delayedCall(VS_SLIDE_MS, () => {
        for (const label of labels) label?.setAlpha(1);
        vsLabel.setVisible(true);
        vsLabel.y = -20;
        this.tweens.add({
          targets: vsLabel,
          y: VS_CENTER_Y,
          duration: VS_DROP_MS,
          ease: 'Bounce.easeOut',
          onUpdate: () => {
            vsLabel.y = Math.round(vsLabel.y);
          },
          onComplete: () => this.onVsLand(),
        });
      }),
    );
  }

  private onVsLand(): void {
    playSfx(SfxId.Block);
    if (this.reduced || this.finished) return;
    const cam = this.cameras.main;
    const flash = this.add
      .rectangle(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2,
        GAME_WIDTH,
        GAME_HEIGHT,
        hexToNumber(TEAM.paleta.bialy.swiatlo),
        0.7,
      )
      .setDepth(40);
    this.tweens.add({
      targets: flash,
      alpha: 0,
      duration: VS_FLASH_MS,
      onComplete: () => flash.destroy(),
    });
    this.shakeTween = this.tweens.add({
      targets: cam,
      scrollX: VS_SHAKE_PX,
      duration: VS_SHAKE_MS / 3,
      yoyo: true,
      repeat: 1,
      onUpdate: () => {
        cam.scrollX = Math.round(cam.scrollX);
      },
      onComplete: () => {
        if (!this.finished) cam.setScroll(0, 0);
      },
    });
  }

  private onTap = (): void => {
    if (this.time.now - this.startedAt < VS_SKIP_AFTER_MS) return;
    this.finish();
  };

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    // Stop shake and zero scroll before scene.start — never touch cameras in SHUTDOWN.
    this.shakeTween?.stop();
    this.shakeTween = undefined;
    this.tweens.killTweensOf(this.cameras.main);
    this.cameras.main.setScroll(0, 0);
    this.scene.start('Game', { playerId: this.playerId, seed: this.seed });
  }
}

/** Exported for tests / Etap 9 coach wiring. */
export function resolveVsRival(
  seed: number,
  playerId: string,
  rivalId?: string,
): RosterPlayer {
  if (rivalId) {
    const found = playerById(rivalId);
    if (found) return found;
  }
  return firstDefenderPlayer(seed, playerId);
}
