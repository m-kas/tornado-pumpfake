import Phaser from 'phaser';
import { CONFIG } from '../config';
import type { RosterPlayer } from '../data/roster';
import { ballInHand, attackerKey, defenderKey } from '../gfx/actors';
import { COURT } from '../gfx/court';
import { TEX_BALL, TEX_BALL_MONEY, TEX_SHADOW } from '../gfx/install';
import type { DefenderStateName, Side } from '../logic/defender';
import type { RunSnapshot } from '../logic/possession';

type Pose = 'dribble' | 'crossover' | 'fake' | 'gather' | 'release' | 'layup';

function sideX(side: Side): number {
  return side === 'left' ? COURT.sideLeft : COURT.sideRight;
}

/**
 * Player and defender sprites. Positions follow the possession; the pixels do not
 * change who is open or whether the shot goes in.
 */
export class CourtActors {
  readonly player: Phaser.GameObjects.Sprite;
  readonly defender: Phaser.GameObjects.Sprite;
  private readonly playerShadow: Phaser.GameObjects.Image;
  private readonly defenderShadow: Phaser.GameObjects.Image;
  private readonly ball: Phaser.GameObjects.Image;
  private readonly atkKey: string;
  private pose: Pose = 'dribble';
  private fakeUntil = 0;
  private side: Side = 'left';
  private blockJump = false;
  private showBall = true;
  private defenderGroundY: number = COURT.defenderFeetY;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, player: RosterPlayer, layer?: Phaser.GameObjects.Container) {
    this.scene = scene;
    this.atkKey = attackerKey(player.id);
    this.playerShadow = scene.add.image(COURT.sideLeft, COURT.playerFeetY, TEX_SHADOW).setDepth(4);
    this.defenderShadow = scene.add.image(COURT.sideLeft, COURT.defenderFeetY, TEX_SHADOW).setDepth(4);
    this.defender = scene.add
      .sprite(COURT.sideLeft, COURT.defenderFeetY, defenderKey(player.id), 0)
      .setOrigin(0.5, 1)
      .setDepth(11)
      .setVisible(false);
    this.player = scene.add
      .sprite(COURT.sideLeft, COURT.playerFeetY, this.atkKey, 0)
      .setOrigin(0.5, 1)
      .setDepth(14);
    this.ball = scene.add.image(COURT.sideLeft, COURT.playerFeetY, TEX_BALL).setDepth(15);
    if (layer) {
      layer.add([this.playerShadow, this.defenderShadow, this.defender, this.player, this.ball]);
    }
    this.playPlayer('dribble');
  }

  destroyTweens(): void {
    this.scene.tweens.killTweensOf(this.player);
    this.scene.tweens.killTweensOf(this.defender);
  }

  placeOpening(side: Side): void {
    this.destroyTweens();
    this.blockJump = false;
    this.side = side;
    this.pose = 'dribble';
    this.fakeUntil = 0;
    this.showBall = true;
    this.player.setPosition(sideX(side), COURT.playerFeetY);
    this.playPlayer('dribble', true);
    this.stickBall();
  }

  setMoney(on: boolean): void {
    this.ball.setTexture(on ? TEX_BALL_MONEY : TEX_BALL);
  }

  noteFake(now: number): void {
    this.fakeUntil = now + 280;
    this.pose = 'fake';
    this.showBall = true;
    this.playPlayer('fake', true);
  }

  slideTo(side: Side): void {
    this.side = side;
    this.pose = 'crossover';
    this.showBall = true;
    this.playPlayer('crossover', true);
    this.scene.tweens.add({
      targets: this.player,
      x: sideX(side),
      duration: CONFIG.crossoverAnimMs,
      ease: 'Linear',
    });
  }

  drive(kind: 'layup' | 'turnover', defenderSide: Side, duration: number): void {
    this.pose = 'layup';
    this.showBall = true;
    this.playPlayer('layup', true);
    const meetX = (this.player.x + sideX(defenderSide)) / 2;
    const meetY = (COURT.playerFeetY + COURT.defenderFeetY) / 2;
    this.scene.tweens.add({
      targets: this.player,
      x: kind === 'turnover' ? meetX : COURT.hoopX,
      y: kind === 'turnover' ? meetY : COURT.layupFeetY,
      duration,
      yoyo: kind === 'turnover',
      onComplete: () => {
        this.player.setPosition(sideX(this.side), COURT.playerFeetY);
      },
    });
  }

  beginShot(): void {
    this.pose = 'gather';
    this.showBall = true;
    this.playPlayer('gather', true);
  }

  releaseShot(): void {
    this.pose = 'release';
    this.showBall = false;
    this.playPlayer('release', true);
    this.ball.setVisible(false);
  }

  jumpForBlock(): void {
    if (!this.defender.visible) return;
    this.blockJump = true;
    this.scene.tweens.killTweensOf(this.defender);
    this.playDefender('block');
    const base = this.defender.y;
    this.scene.tweens.add({
      targets: this.defender,
      y: base - 10,
      duration: 160,
      yoyo: true,
      onComplete: () => {
        this.blockJump = false;
      },
    });
  }

  meterPoint(): { x: number; y: number } {
    return { x: this.player.x, y: this.player.y - this.player.height - 6 };
  }

  shotOrigin(): { x: number; y: number } {
    return { x: this.player.x, y: this.player.y - 30 };
  }

  sync(snap: RunSnapshot, now: number): void {
    this.followPhase(snap, now);
    this.syncDefender(snap, now);
    this.stickBall();
    this.stickShadows();
  }

  private followPhase(snap: RunSnapshot, now: number): void {
    this.side = snap.playerSide;
    let next: Pose = this.pose;
    if (snap.phase === 'charging') next = 'gather';
    else if (snap.phase === 'flight') next = 'release';
    else if (snap.phase === 'drive_anim') next = 'layup';
    else if (snap.phase === 'busy') next = this.pose === 'crossover' ? 'crossover' : 'fake';
    else if (now < this.fakeUntil) next = 'fake';
    else next = 'dribble';
    const changed = next !== this.pose;
    this.pose = next;
    this.showBall = next !== 'release';
    this.playPlayer(next, changed);
  }

  private playPlayer(pose: Pose, force = false): void {
    const key = `${this.atkKey}:${pose}`;
    if (!this.scene.anims.exists(key)) return;
    if (!force && this.player.anims.currentAnim?.key === key) return;
    this.player.play(key);
  }

  private syncDefender(snap: RunSnapshot, now: number): void {
    const body = this.defender;
    if (!snap.defender.active || !snap.opponent) {
      body.setVisible(false);
      this.defenderShadow.setVisible(false);
      return;
    }
    const key = defenderKey(snap.opponent.id);
    if (body.texture.key !== key && this.scene.textures.exists(key)) {
      body.setTexture(key, 0);
    }
    body.setVisible(true);
    this.defenderShadow.setVisible(true);

    let feet: number = COURT.defenderFeetY;
    this.defenderGroundY = COURT.defenderFeetY;
    if (snap.defender.state === 'W_POWIETRZU') feet = COURT.airFeetY;
    else if (snap.defender.state === 'ZACHWIANY') {
      feet = COURT.fallenFeetY;
      this.defenderGroundY = COURT.fallenFeetY;
    }

    let x = sideX(snap.defender.side);
    if (
      snap.defender.state === 'PRZESUWA_SIE' &&
      now >= snap.defender.slideStartsAt &&
      now < snap.defender.stateEndsAt
    ) {
      const from = sideX(snap.defender.targetSide === 'left' ? 'right' : 'left');
      const to = sideX(snap.defender.targetSide);
      const t =
        (now - snap.defender.slideStartsAt) /
        Math.max(1, snap.defender.stateEndsAt - snap.defender.slideStartsAt);
      x = from + (to - from) * Math.min(1, Math.max(0, t));
    }
    if (snap.defender.state === 'WYCHYLONY') {
      x += snap.defender.side === 'left' ? -6 : 6;
    }

    if (this.blockJump) body.setX(x);
    else body.setPosition(x, feet);

    this.playDefender(this.defenderAnim(snap, now));
  }

  private defenderAnim(snap: RunSnapshot, now: number): string {
    if (this.blockJump) return 'block';
    const state: DefenderStateName = snap.defender.state;
    if (state === 'PRZESUWA_SIE') return now >= snap.defender.slideStartsAt ? 'slide' : 'ready';
    if (state === 'W_POWIETRZU') return 'jump';
    if (state === 'WYCHYLONY') return snap.defender.side === 'left' ? 'leanL' : 'leanR';
    if (state === 'ZACHWIANY') return 'fall';
    return 'ready';
  }

  private playDefender(name: string): void {
    const key = `${this.defender.texture.key}:${name}`;
    if (!this.scene.anims.exists(key)) return;
    if (this.defender.anims.currentAnim?.key === key) return;
    this.defender.play(key);
  }

  private stickBall(): void {
    if (!this.showBall || this.pose === 'release') {
      this.ball.setVisible(false);
      return;
    }
    const frame = Number(this.player.frame.name);
    const offset = ballInHand(Number.isFinite(frame) ? frame : 0);
    if (!offset) {
      this.ball.setVisible(false);
      return;
    }
    this.ball.setVisible(true);
    this.ball.setPosition(this.player.x + offset.x, this.player.y + offset.y);
  }

  private stickShadows(): void {
    this.playerShadow.setPosition(this.player.x, this.player.y - 1);
    const lift = this.defender.visible ? Math.max(0, this.defenderGroundY - this.defender.y) : 0;
    this.defenderShadow.setPosition(this.defender.x, this.defenderGroundY - 1);
    this.defenderShadow.setScale(Math.max(0.45, 1 - lift / 28), 1);
    this.playerShadow.setVisible(true);
  }
}
