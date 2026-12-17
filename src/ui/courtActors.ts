import Phaser from 'phaser';
import { CONFIG } from '../config';
import { handOf, type HandId, type RosterPlayer } from '../data/roster';
import { ATK, ballInHand, attackerKey, defenderKey } from '../gfx/actors';
import { COURT } from '../gfx/court';
import { TEX_BALL, TEX_BALL_MONEY, TEX_SHADOW } from '../gfx/install';
import type { DefenderStateName, Side } from '../logic/defender';
import type { RunSnapshot } from '../logic/possession';

type Pose =
  | 'dribble'
  | 'crossover'
  | 'fake'
  | 'gather'
  | 'release'
  | 'followThrough'
  | 'land'
  | 'layup';

function sideX(side: Side): number {
  return side === 'left' ? COURT.sideLeft : COURT.sideRight;
}

function easeOutQuad(t: number): number {
  const u = Math.min(1, Math.max(0, t));
  return 1 - (1 - u) * (1 - u);
}

function easeInQuad(t: number): number {
  const u = Math.min(1, Math.max(0, t));
  return u * u;
}

function lerp2(
  a: { x: number; y: number },
  b: { x: number; y: number },
  t: number,
): { x: number; y: number } {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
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
  private readonly ballShadow: Phaser.GameObjects.Image;
  private readonly atkKey: string;
  private readonly hand: HandId;
  private pose: Pose = 'dribble';
  private fakeStartedAt = 0;
  private fakeUntil = 0;
  private fakeHopAt = 0;
  private fakeHopDone = false;
  private shotReleaseAt = 0;
  private shotLandUntil = 0;
  private wasInFlight = false;
  /** Keep the ball in the release hand until flight tween starts (ideal freeze). */
  private holdShotBall = false;
  private side: Side = 'left';
  private blockJump = false;
  private showBall = true;
  private playerGroundY: number = COURT.playerFeetY;
  private defenderGroundY: number = COURT.defenderFeetY;
  private readonly scene: Phaser.Scene;
  /** Game-clock sample used for fake / shot easing (matches noteFake / sync). */
  private syncNow = 0;

  constructor(scene: Phaser.Scene, player: RosterPlayer, layer?: Phaser.GameObjects.Container) {
    this.scene = scene;
    this.atkKey = attackerKey(player.id);
    this.hand = handOf(player);
    this.playerShadow = scene.add.image(COURT.sideLeft, COURT.playerFeetY, TEX_SHADOW).setDepth(4);
    this.defenderShadow = scene.add.image(COURT.sideLeft, COURT.defenderFeetY, TEX_SHADOW).setDepth(4);
    this.ballShadow = scene.add
      .image(COURT.sideLeft, COURT.playerFeetY, TEX_SHADOW)
      .setDepth(5)
      .setScale(0.55, 0.7);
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
      layer.add([
        this.playerShadow,
        this.defenderShadow,
        this.ballShadow,
        this.defender,
        this.player,
        this.ball,
      ]);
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
    this.fakeStartedAt = 0;
    this.fakeHopAt = 0;
    this.fakeHopDone = false;
    this.shotReleaseAt = 0;
    this.shotLandUntil = 0;
    this.wasInFlight = false;
    this.holdShotBall = false;
    this.showBall = true;
    this.playerGroundY = COURT.playerFeetY;
    this.player.setPosition(sideX(side), COURT.playerFeetY);
    this.playPlayer('dribble', true);
    this.stickBall();
  }

  setMoney(on: boolean): void {
    this.ball.setTexture(on ? TEX_BALL_MONEY : TEX_BALL);
  }

  /** Same game frame as an accepted FAKE — starts on set immediately. */
  noteFake(now: number): void {
    this.fakeStartedAt = now;
    this.fakeUntil = now + CONFIG.fakeAnimMs;
    this.fakeHopAt = now + CONFIG.fakeAnimMs * CONFIG.fakeAnimSetShare + CONFIG.fakeDefenderHopDelayMs;
    this.fakeHopDone = false;
    this.pose = 'fake';
    this.showBall = true;
    this.playerGroundY = COURT.playerFeetY;
    this.player.setY(this.playerGroundY);
    this.playPlayer('fake', true);
    this.player.setFrame(ATK.fakeSet);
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
        this.playerGroundY = COURT.playerFeetY;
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
    this.shotReleaseAt = this.syncNow || this.scene.time.now;
    this.shotLandUntil = 0;
    this.wasInFlight = true;
    this.holdShotBall = true;
    this.pose = 'release';
    this.showBall = true;
    this.playPlayer('release', true);
    this.playerGroundY = COURT.playerFeetY;
    this.scene.tweens.killTweensOf(this.player);
    this.player.setY(this.playerGroundY - CONFIG.releaseJumpPx);
    this.stickBall();
  }

  /** Ball leaves the hand — call when the flight tween starts. */
  releaseHeldBall(): void {
    this.holdShotBall = false;
    this.showBall = false;
    this.ball.setVisible(false);
    this.ballShadow.setVisible(false);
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

  /** Ball leaves from the throwing hand on the release frame. */
  shotOrigin(): { x: number; y: number } {
    const offset = ballInHand(ATK.release, this.hand) ?? { x: 0, y: -30 };
    const jump = CONFIG.releaseJumpPx;
    return {
      x: this.player.x + offset.x,
      y: this.playerGroundY - jump + offset.y,
    };
  }

  sync(snap: RunSnapshot, now: number): void {
    this.syncNow = now;
    this.followPhase(snap, now);
    this.applyShotJump(snap, now);
    this.syncDefender(snap, now);
    this.maybeFakeDefenderHop(snap, now);
    this.stickBall();
    this.stickShadows();
  }

  private followPhase(snap: RunSnapshot, now: number): void {
    this.side = snap.playerSide;
    let next: Pose = this.pose;

    if (snap.phase === 'charging') {
      next = 'gather';
      this.wasInFlight = false;
      this.holdShotBall = false;
    } else if (snap.phase === 'flight') {
      this.wasInFlight = true;
      const elapsed = Math.max(0, now - this.shotReleaseAt);
      const hangEnd = CONFIG.releasePoseMs + CONFIG.followThroughMaxMs;
      if (elapsed < CONFIG.releasePoseMs) next = 'release';
      else if (elapsed < hangEnd) next = 'followThrough';
      else {
        // Land even while the ball is still flying (hang ≤ followThroughMaxMs).
        if (this.shotLandUntil <= 0) this.shotLandUntil = now + CONFIG.landPoseMs;
        next = 'land';
      }
    } else if (snap.phase === 'drive_anim') {
      next = 'layup';
      this.wasInFlight = false;
      this.holdShotBall = false;
    } else if (this.wasInFlight) {
      // Ball arrived — finish land, then return to the idle pose.
      if (this.shotLandUntil <= 0) this.shotLandUntil = now + CONFIG.landPoseMs;
      if (now < this.shotLandUntil) next = 'land';
      else {
        this.wasInFlight = false;
        this.shotLandUntil = 0;
        next = 'dribble';
      }
    } else if (now < this.shotLandUntil) {
      next = 'land';
    } else if (snap.phase === 'busy') {
      next = this.pose === 'crossover' ? 'crossover' : 'fake';
    } else if (now < this.fakeUntil) {
      next = 'fake';
    } else {
      next = 'dribble';
    }

    const changed = next !== this.pose;
    this.pose = next;
    if (!this.holdShotBall) {
      this.showBall = next !== 'release' && next !== 'followThrough' && next !== 'land';
    }
    if (next === 'fake') {
      if (changed) this.playPlayer('fake', true);
      this.player.setY(this.playerGroundY);
      this.applyFakeFrame(now);
    } else {
      this.playPlayer(next, changed);
    }
  }

  private applyShotJump(snap: RunSnapshot, now: number): void {
    if (this.pose === 'fake' || this.pose === 'dribble' || this.pose === 'crossover') return;
    if (this.pose === 'gather' || this.pose === 'layup') return;
    if (this.pose === 'land') {
      this.player.setY(this.playerGroundY);
      return;
    }
    if (this.pose !== 'release' && this.pose !== 'followThrough') return;
    const elapsed = Math.max(0, now - this.shotReleaseAt);
    const jump =
      elapsed < CONFIG.releasePoseMs
        ? CONFIG.releaseJumpPx
        : snap.phase === 'flight' && elapsed < CONFIG.releasePoseMs + CONFIG.followThroughMaxMs
          ? CONFIG.followThroughJumpPx
          : CONFIG.followThroughJumpPx;
    this.player.setY(this.playerGroundY - jump);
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

  /** Visual-only hop when the pump frame starts — does not change OPEN/state. */
  private maybeFakeDefenderHop(snap: RunSnapshot, now: number): void {
    if (this.fakeHopDone || this.fakeHopAt <= 0 || now < this.fakeHopAt) return;
    this.fakeHopDone = true;
    if (!this.defender.visible || !snap.defender.active) return;
    if (snap.defender.state === 'W_POWIETRZU' || snap.defender.state === 'ZACHWIANY') return;
    if (this.blockJump) return;
    const base = this.defender.y;
    this.scene.tweens.add({
      targets: this.defender,
      y: base - 4,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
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

  /**
   * Fake ball path set → face → pump → back. Frame switches at the midpoint
   * of each segment so hands stay near the ball (≤2 px at keyframes).
   */
  private fakePhase(now: number): {
    frame: number;
    offset: { x: number; y: number };
  } | null {
    const set = ballInHand(ATK.fakeSet, this.hand);
    const face = ballInHand(ATK.fakeFace, this.hand);
    const pump = ballInHand(ATK.fakePump, this.hand);
    const back = ballInHand(ATK.fakeBack, this.hand);
    if (!set || !face || !pump || !back) return set ? { frame: ATK.fakeSet, offset: set } : null;
    const total = CONFIG.fakeAnimMs;
    const elapsed = Math.min(total, Math.max(0, now - this.fakeStartedAt));
    const setEnd = total * CONFIG.fakeAnimSetShare;
    const pumpEnd = setEnd + total * CONFIG.fakeAnimPumpShare;
    if (elapsed <= setEnd) return { frame: ATK.fakeSet, offset: set };

    if (elapsed <= pumpEnd) {
      // Rise set → pump with face at the midpoint; switch frames mid-segment.
      const local = (elapsed - setEnd) / Math.max(1, pumpEnd - setEnd);
      if (local < 0.5) {
        const t = easeOutQuad(local / 0.5);
        return {
          frame: local < 0.25 ? ATK.fakeSet : ATK.fakeFace,
          offset: lerp2(set, face, t),
        };
      }
      const t = easeOutQuad((local - 0.5) / 0.5);
      return {
        frame: local < 0.75 ? ATK.fakeFace : ATK.fakePump,
        offset: lerp2(face, pump, t),
      };
    }

    // Fall pump → back; face mid-way, frame flip at half of each half.
    const local = (elapsed - pumpEnd) / Math.max(1, total - pumpEnd);
    if (local < 0.5) {
      const t = easeInQuad(local / 0.5);
      return {
        frame: local < 0.25 ? ATK.fakePump : ATK.fakeFace,
        offset: lerp2(pump, face, t),
      };
    }
    const t = easeInQuad((local - 0.5) / 0.5);
    return {
      frame: local < 0.75 ? ATK.fakeFace : ATK.fakeBack,
      offset: lerp2(face, back, t),
    };
  }

  private applyFakeFrame(now: number): void {
    const phase = this.fakePhase(now);
    if (!phase) return;
    if (Number(this.player.frame.name) !== phase.frame) {
      this.player.anims.stop();
      this.player.setFrame(phase.frame);
    }
  }

  private stickBall(): void {
    if (this.holdShotBall && (this.pose === 'release' || this.pose === 'followThrough')) {
      const offset = ballInHand(ATK.release, this.hand);
      if (offset) {
        this.ball.setVisible(true);
        this.ball.setDepth(15);
        this.player.setDepth(14);
        this.ball.setPosition(this.player.x + offset.x, this.player.y + offset.y);
        const lift = Math.max(0, this.playerGroundY - (this.player.y + offset.y));
        this.ballShadow.setVisible(true);
        this.ballShadow.setPosition(this.player.x + offset.x, this.playerGroundY - 1);
        this.ballShadow.setScale(Math.max(0.35, 0.7 - lift / 50), 0.65);
        return;
      }
    }
    if (!this.showBall || this.pose === 'release' || this.pose === 'followThrough' || this.pose === 'land') {
      this.ball.setVisible(false);
      this.ballShadow.setVisible(false);
      return;
    }
    let offset: { x: number; y: number } | null = null;
    if (this.pose === 'fake' && this.fakeStartedAt > 0) {
      const phase = this.fakePhase(this.syncNow || this.fakeStartedAt);
      offset = phase?.offset ?? null;
      if (phase) this.applyFakeFrame(this.syncNow || this.fakeStartedAt);
    } else {
      const frame = Number(this.player.frame.name);
      offset = ballInHand(Number.isFinite(frame) ? frame : 0, this.hand);
    }
    if (!offset) {
      this.ball.setVisible(false);
      this.ballShadow.setVisible(false);
      return;
    }
    this.ball.setVisible(true);
    this.ball.setDepth(15);
    this.player.setDepth(14);
    this.ball.setPosition(this.player.x + offset.x, this.player.y + offset.y);
    const lift = Math.max(0, this.playerGroundY - (this.player.y + offset.y));
    this.ballShadow.setVisible(true);
    this.ballShadow.setPosition(this.player.x + offset.x, this.playerGroundY - 1);
    this.ballShadow.setScale(Math.max(0.35, 0.7 - lift / 50), 0.65);
  }

  private stickShadows(): void {
    // Fake keeps feet + shadow planted; shot jumps leave the shadow on the floor.
    this.playerShadow.setPosition(this.player.x, this.playerGroundY - 1);
    const playerLift = Math.max(0, this.playerGroundY - this.player.y);
    this.playerShadow.setScale(Math.max(0.5, 1 - playerLift / 24), 1);
    const lift = this.defender.visible ? Math.max(0, this.defenderGroundY - this.defender.y) : 0;
    this.defenderShadow.setPosition(this.defender.x, this.defenderGroundY - 1);
    this.defenderShadow.setScale(Math.max(0.45, 1 - lift / 28), 1);
    this.playerShadow.setVisible(true);
  }
}
