import Phaser from 'phaser';
import { prefersReducedMotion } from '../audio/engine';
import { CONFIG } from '../config';
import { COACH_ID, handOf, type HandId, type RosterPlayer } from '../data/roster';
import { TEAM, hexToNumber } from '../data/team';
import {
  ATK,
  COACH_FRAME,
  DEF,
  attackerBlinkFrame,
  ballInHand,
  defenderBlinkFrame,
  matchAttackerKey,
  defenderKey,
} from '../gfx/actors';
import {
  driveRunBallOffset,
  gameCrossoverBall,
  gameDribbleSheetKey,
  naturalDribbleHand,
  otherDribbleHand,
} from '../logic/gameCrossover';
import { COURT } from '../gfx/court';
import { TEX_BALL, TEX_BALL_MONEY, TEX_SHADOW } from '../gfx/install';
import { titleStarTextureKey } from '../gfx/titleLetters';
import {
  blinkAllowed,
  startBlinkClock,
  stepBlink,
  type BlinkClock,
} from '../logic/blinkSchedule';
import {
  capClouds,
  capTrail,
  dustEnabled,
  dustPixelAt,
  makeDustCloud,
  starPoses,
  starsEnabled,
  trailDue,
  trailLengthPx,
  trailLineAt,
  trailAlive,
  type DustPixel,
  type TrailLine,
} from '../logic/charFx';
import { dribbleMotion, dribbleShownY, type DribbleHand } from '../logic/dribbleMotion';
import type { DefenderStateName, Side } from '../logic/defender';
import { meterCenterY } from '../logic/labelLayout';
import type { RunSnapshot } from '../logic/possession';
import { createRng, type Rng } from '../logic/rng';

type Pose =
  | 'dribble'
  | 'crossover'
  | 'fake'
  | 'gather'
  | 'release'
  | 'followThrough'
  | 'land'
  | 'layup'
  | 'driveRun';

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

/** Depths: ball above court labels; shadows on the floor. */
const DEPTH = {
  shadow: 4,
  ballShadow: 5,
  dust: 15,
  trail: 13,
  defender: 11,
  player: 14,
  stars: 16,
  ball: 60,
} as const;

type DustCloud = {
  bornAt: number;
  pixels: DustPixel[];
  rects: Phaser.GameObjects.Rectangle[];
};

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
  private atkKey: string;
  private readonly playerId: string;
  private readonly naturalHand: DribbleHand;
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
  private blockJump = false;
  private coachPose: 'whistle' | 'finger' | null = null;
  private coachPoseUntil = 0;
  private coachFingerFlipAt = 0;
  private coachFingerAlt = false;
  private showBall = true;
  /** Menu unlock board hides attract-mode figures so the plate stays clear. */
  private suppressed = false;
  private playerGroundY: number = COURT.playerFeetY;
  private defenderGroundY: number = COURT.defenderFeetY;
  private readonly scene: Phaser.Scene;
  /** Game-clock sample used for fake / shot easing (matches noteFake / sync). */
  private syncNow = 0;
  private driveStartedAt = 0;
  private driveDuration = 0;
  private driveKind: 'layup' | 'turnover' | null = null;
  private driveFrom = { x: 0, y: 0 };
  private driveTo = { x: 0, y: 0 };
  private fallen = false;
  private dustClouds: DustCloud[] | undefined = [];
  private stars: Phaser.GameObjects.Image[] | undefined = [];
  private starsStartedAt = -1;
  private trail: Array<TrailLine & { rect: Phaser.GameObjects.Rectangle }> | undefined = [];
  private trailLastSpawnAt = -1;
  private reduced = false;
  private fxRng: Rng = createRng(1);
  private atkBlinkRng: Rng = createRng(2);
  private defBlinkRng: Rng = createRng(3);
  private atkBlink: BlinkClock = { nextAt: 0, closedUntil: 0 };
  private defBlink: BlinkClock = { nextAt: 0, closedUntil: 0 };
  private dribbleEpoch = 0;
  private dribbleHand: DribbleHand = 1;
  private crossFromHand: DribbleHand = 1;
  private crossStartedAt = 0;
  private lastDribbleContactCycle = -1;
  private dribblePrevLocal = -1;
  private playerWasLand = false;
  private layer?: Phaser.GameObjects.Container;
  /** Defender was in W_POWIETRZU last sync — used to start the land squat. */
  private defenderWasAir = false;
  /** Hold a one-frame squat after the air arc lands (Etap 6d §3). */
  private defenderLandSquatUntil = 0;
  /** Peak jump height for the W_POWIETRZU parabola (px). */
  private static readonly AIR_JUMP_PX = 12;
  private static readonly LAND_SQUAT_MS = 80;
  private onDribbleContact: (() => void) | null = null;

  constructor(scene: Phaser.Scene, player: RosterPlayer, layer?: Phaser.GameObjects.Container) {
    this.scene = scene;
    this.layer = layer;
    this.playerId = player.id;
    this.hand = handOf(player);
    this.naturalHand = naturalDribbleHand(this.hand);
    this.atkKey = matchAttackerKey(player.id);
    this.dribbleHand = this.naturalHand;
    this.crossFromHand = this.naturalHand;
    this.reduced = prefersReducedMotion();
    const seed = (Math.random() * 0xffffffff) >>> 0;
    this.fxRng = createRng(seed ^ 0xa11);
    this.atkBlinkRng = createRng(seed ^ 0xb12);
    this.defBlinkRng = createRng(seed ^ 0xc13);
    this.atkBlink = startBlinkClock(0, () => this.atkBlinkRng.next());
    this.defBlink = startBlinkClock(0, () => this.defBlinkRng.next());
    this.playerShadow = scene.add.image(COURT.sideLeft, COURT.playerFeetY, TEX_SHADOW).setDepth(DEPTH.shadow);
    this.defenderShadow = scene.add.image(COURT.sideLeft, COURT.defenderFeetY, TEX_SHADOW).setDepth(DEPTH.shadow);
    this.ballShadow = scene.add
      .image(COURT.sideLeft, COURT.playerFeetY, TEX_SHADOW)
      .setDepth(DEPTH.ballShadow)
      .setScale(0.55, 0.7);
    this.defender = scene.add
      .sprite(COURT.sideLeft, COURT.defenderFeetY, defenderKey(player.id), 0)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.defender)
      .setVisible(false);
    this.player = scene.add
      .sprite(COURT.sideLeft, COURT.playerFeetY, this.atkKey, 0)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.player);
    this.ball = scene.add.image(COURT.sideLeft, COURT.playerFeetY, TEX_BALL).setDepth(DEPTH.ball);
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
    this.player.anims.stop();
    this.setPlayerFrame(ATK.dribbleA);
  }

  destroyTweens(): void {
    this.scene.tweens.killTweensOf(this.player);
    this.scene.tweens.killTweensOf(this.defender);
  }

  /** Scene shutdown: drop every effect object and clear the fields (Etap 8h §8). */
  destroy(): void {
    this.destroyTweens();
    this.clearDust();
    this.clearStars();
    this.clearTrail();
    this.onDribbleContact = null;
    this.dustClouds = undefined;
    this.stars = undefined;
    this.trail = undefined;
    this.starsStartedAt = -1;
    this.trailLastSpawnAt = -1;
    this.layer = undefined;
  }

  placeOpening(side: Side): void {
    this.destroyTweens();
    this.blockJump = false;
    this.fallen = false;
    this.clearDust();
    this.clearStars();
    this.clearTrail();
    this.dribbleEpoch = -1;
    this.dribblePrevLocal = -1;
    this.lastDribbleContactCycle = -1;
    this.playerWasLand = false;
    this.defenderWasAir = false;
    this.defenderLandSquatUntil = 0;
    this.pose = 'dribble';
    this.fakeUntil = 0;
    this.fakeStartedAt = 0;
    this.fakeHopAt = 0;
    this.fakeHopDone = false;
    this.shotReleaseAt = 0;
    this.shotLandUntil = 0;
    this.wasInFlight = false;
    this.holdShotBall = false;
    this.driveKind = null;
    this.driveStartedAt = 0;
    this.showBall = true;
    this.playerGroundY = COURT.playerFeetY;
    this.player.setPosition(sideX(side), COURT.playerFeetY);
    this.dribbleHand = this.naturalHand;
    this.crossFromHand = this.naturalHand;
    this.crossStartedAt = 0;
    this.applyDribbleSheet();
    this.setPlayerFrame(ATK.dribbleA);
    this.stickBall();
  }

  /** Banner: defender already on the wing in GOTOWY. */
  placeBannerDefender(side: Side, opponentId: string): void {
    const key = defenderKey(opponentId);
    if (this.scene.textures.exists(key)) this.defender.setTexture(key, 0);
    this.defender.setVisible(true);
    this.defenderShadow.setVisible(true);
    this.fallen = false;
    this.blockJump = false;
    this.defenderWasAir = false;
    this.defenderLandSquatUntil = 0;
    this.clearDust();
    this.clearStars();
    this.defenderGroundY = COURT.defenderFeetY;
    this.defender.setPosition(sideX(side), COURT.defenderFeetY);
    this.playDefender('ready');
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
    this.applyNaturalSheet();
    this.playPlayer('fake', true);
    this.setPlayerFrame(ATK.fakeSet);
  }

  slideTo(side: Side): void {
    this.pose = 'crossover';
    this.showBall = true;
    this.crossFromHand = this.dribbleHand;
    this.crossStartedAt = this.syncNow || this.scene.time.now;
    this.applyDribbleSheet();
    this.spawnDust('normal', this.player.x, this.playerGroundY - 1);
    this.playPlayer('crossover', true);
    this.scene.tweens.add({
      targets: this.player,
      x: sideX(side),
      duration: CONFIG.crossoverAnimMs,
      ease: 'Linear',
    });
  }

  drive(kind: 'layup' | 'turnover', defenderSide: Side, duration: number, now: number): void {
    this.driveKind = kind;
    this.driveStartedAt = now;
    this.driveDuration = duration;
    this.driveFrom = { x: this.player.x, y: COURT.playerFeetY };
    const meetX = (this.player.x + sideX(defenderSide)) / 2;
    const meetY = (COURT.playerFeetY + COURT.defenderFeetY) / 2;
    this.driveTo =
      kind === 'turnover'
        ? { x: meetX, y: meetY }
        : { x: COURT.hoopX, y: COURT.layupFeetY };
    this.pose = 'driveRun';
    this.showBall = true;
    this.playerGroundY = COURT.playerFeetY;
    this.scene.tweens.killTweensOf(this.player);
    this.trailLastSpawnAt = -1;
    const dx = this.driveTo.x - this.driveFrom.x;
    const dy = this.driveTo.y - this.driveFrom.y;
    const len = Math.hypot(dx, dy) || 1;
    this.spawnDust(
      'normal',
      Math.round(this.player.x - (dx / len) * 6),
      Math.round(this.playerGroundY - 1),
    );
    this.applyDribbleSheet();
    this.playPlayer('dribble', true);
  }

  beginShot(): void {
    this.pose = 'gather';
    this.showBall = true;
    this.applyNaturalSheet();
    this.setPlayerFrame(ATK.gather);
  }

  releaseShot(): void {
    this.shotReleaseAt = this.syncNow || this.scene.time.now;
    this.shotLandUntil = 0;
    this.wasInFlight = true;
    this.holdShotBall = true;
    this.pose = 'release';
    this.showBall = true;
    this.playerGroundY = COURT.playerFeetY;
    this.scene.tweens.killTweensOf(this.player);
    this.setPlayerFrame(ATK.release);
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
        this.spawnDust('normal', this.defender.x, this.defenderGroundY - 1);
        this.noteCoachFinger();
      },
    });
  }

  /**
   * After a lay-up release: feet on the floor, land frame, stay until tip-off
   * freezes the pose (Etap 6d §1).
   */
  landAfterLayup(): void {
    this.driveKind = null;
    this.scene.tweens.killTweensOf(this.player);
    this.pose = 'land';
    this.shotLandUntil = Number.POSITIVE_INFINITY;
    this.wasInFlight = false;
    this.holdShotBall = false;
    this.showBall = false;
    this.player.setY(this.playerGroundY);
    this.setPlayerFrame(ATK.land);
    this.ball.setVisible(false);
    this.ballShadow.setVisible(false);
    this.clearTrail();
    this.spawnDust('normal', this.player.x, this.playerGroundY - 1);
    this.playerWasLand = true;
  }

  /**
   * After a block: drop arms to the idle dribble pose within the same beat
   * (Etap 6d §2 — land or rest frame).
   */
  dropArmsAfterBlock(): void {
    this.driveKind = null;
    this.scene.tweens.killTweensOf(this.player);
    this.pose = 'dribble';
    this.shotLandUntil = 0;
    this.wasInFlight = false;
    this.holdShotBall = false;
    this.showBall = false;
    this.playerGroundY = COURT.playerFeetY;
    this.player.setY(this.playerGroundY);
    this.player.anims.stop();
    this.setPlayerFrame(ATK.dribbleA);
    this.ball.setVisible(false);
    this.ballShadow.setVisible(false);
  }

  /** Ankle-breaker fall pose + dust puff. */
  triggerFall(): void {
    if (this.fallen) return;
    this.fallen = true;
    this.playDefender('fall');
    this.defenderGroundY = COURT.fallenFeetY + 4;
    this.defender.setY(this.defenderGroundY);
    this.spawnDust('fall', this.defender.x, this.defenderGroundY - 2);
    this.spawnStars();
  }

  meterPoint(): { x: number; y: number } {
    return {
      x: this.player.x,
      y: meterCenterY(this.player.y, this.player.height),
    };
  }

  /**
   * Offense foul: plant the attacker (land frame, feet + shadow on the floor)
   * within the contact beat, then nudge both bodies 2 px apart (Etap 6c §9 /
   * Etap 6e §1 — same hold-through-restart as after a lay-up).
   */
  /** Coach blows the whistle (VS handled on the card; foul uses this). */
  noteCoachWhistle(): void {
    if (!this.isCoachDefender()) return;
    this.coachPose = 'whistle';
    this.coachPoseUntil = this.scene.time.now + CONFIG.coach.fingerMs;
    this.defender.anims.stop();
    this.defender.setFrame(COACH_FRAME.whistle);
  }

  noteCoachFinger(): void {
    if (!this.isCoachDefender()) return;
    this.coachPose = 'finger';
    this.coachPoseUntil = this.scene.time.now + CONFIG.coach.fingerMs;
    this.coachFingerFlipAt = this.scene.time.now;
    this.coachFingerAlt = false;
    this.defender.anims.stop();
    this.defender.setFrame(COACH_FRAME.fingerA);
  }

  private isCoachDefender(): boolean {
    return this.defender.texture.key === defenderKey(COACH_ID);
  }

  foulContactBounce(defenderSide: Side): void {
    this.noteCoachWhistle();
    const away = defenderSide === 'left' ? 1 : -1;
    this.scene.tweens.killTweensOf(this.player);
    this.scene.tweens.killTweensOf(this.defender);
    this.driveKind = null;
    this.pose = 'land';
    this.shotLandUntil = Number.POSITIVE_INFINITY;
    this.wasInFlight = false;
    this.holdShotBall = false;
    this.showBall = false;
    this.player.setY(this.playerGroundY);
    this.setPlayerFrame(ATK.land);
    this.ball.setVisible(false);
    this.ballShadow.setVisible(false);
    // Bounce finishes in 80 ms (< 150 ms land window).
    this.scene.tweens.add({
      targets: this.player,
      x: this.player.x + away * 2,
      duration: 80,
      ease: 'Quad.easeOut',
    });
    if (this.defender.visible) {
      this.scene.tweens.add({
        targets: this.defender,
        x: this.defender.x - away * 2,
        duration: 80,
        ease: 'Quad.easeOut',
      });
    }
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

  blockHandPoint(): { x: number; y: number } {
    return { x: this.defender.x, y: this.defender.y - this.defender.height + 4 };
  }

  /** Ball stuck to the current attack frame (lay-up hand, gather, etc.). */
  heldBallPoint(): { x: number; y: number } | null {
    if ((this.pose === 'dribble' || this.pose === 'driveRun') && this.ball.visible) {
      return { x: this.ball.x, y: this.ball.y };
    }
    const frame = Number(this.player.frame.name);
    const offset = ballInHand(Number.isFinite(frame) ? frame : ATK.layupB, this.hand);
    if (!offset) return null;
    return { x: this.player.x + offset.x, y: this.player.y + offset.y };
  }

  setSuppressed(on: boolean): void {
    this.suppressed = on;
    this.applySuppressed();
  }

  private applySuppressed(): void {
    if (!this.suppressed) {
      this.player.setVisible(true);
      this.playerShadow.setVisible(true);
      return;
    }
    this.player.setVisible(false);
    this.playerShadow.setVisible(false);
    this.defender.setVisible(false);
    this.defenderShadow.setVisible(false);
    this.ball.setVisible(false);
    this.ballShadow.setVisible(false);
  }

  sync(snap: RunSnapshot, now: number): void {
    this.syncNow = now;
    this.followPhase(snap, now);
    if (this.pose === 'dribble' && snap.phase !== 'restart') this.applyStandingDribble(now);
    this.applyShotJump(snap, now);
    this.applyDriveMotion(now);
    this.syncDefender(snap, now);
    this.maybeFakeDefenderHop(snap, now);
    this.stickBall();
    this.stickShadows();
    this.applyBlinks(now);
    this.updateDust(now);
    this.updateStars(now);
    this.updateTrail(now);
    this.applySuppressed();
  }

  private followPhase(snap: RunSnapshot, now: number): void {
    let next: Pose = this.pose;

    if (snap.phase === 'restart') {
      // Freeze the end-of-play pose; no fresh ball until tip-off under the dim (Etap 6c §2).
      this.holdShotBall = false;
      this.showBall = false;
      this.driveKind = null;
      return;
    }
    if (snap.phase === 'banner') {
      // Positions were reset under the dim; keep the tip-off pose + ball.
      this.driveKind = null;
      return;
    }

    if (snap.phase === 'charging') {
      next = 'gather';
      this.wasInFlight = false;
      this.holdShotBall = false;
      this.driveKind = null;
    } else if (snap.phase === 'flight') {
      this.wasInFlight = true;
      const elapsed = Math.max(0, now - this.shotReleaseAt);
      const hangEnd = CONFIG.shotAirMaxMs;
      if (elapsed < CONFIG.releasePoseMs) next = 'release';
      else if (elapsed < hangEnd) next = 'followThrough';
      else {
        if (this.shotLandUntil <= 0) this.shotLandUntil = now + CONFIG.landPoseMs;
        next = 'land';
      }
    } else if (snap.phase === 'drive_anim') {
      const elapsed = Math.max(0, now - this.driveStartedAt);
      const runEnd = this.driveDuration * 0.6;
      next = elapsed < runEnd ? 'driveRun' : 'layup';
      this.wasInFlight = false;
      this.holdShotBall = false;
    } else if (this.wasInFlight) {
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
      this.driveKind = null;
    }

    const prev = this.pose;
    const changed = next !== this.pose;
    this.pose = next;
    if (changed && prev === 'crossover' && next === 'dribble') {
      this.dribbleHand = otherDribbleHand(this.crossFromHand);
    }
    if (changed && next === 'dribble') {
      this.dribbleEpoch = now;
      this.dribblePrevLocal = -1;
      this.lastDribbleContactCycle = -1;
      this.applyDribbleSheet();
    }
    if (changed && next === 'land' && !this.playerWasLand) {
      this.spawnDust('normal', this.player.x, this.playerGroundY - 1);
      this.playerWasLand = true;
    }
    if (next !== 'land') this.playerWasLand = false;
    if (!this.holdShotBall) {
      this.showBall =
        next !== 'release' && next !== 'followThrough' && next !== 'land';
    }
    if (next === 'fake') {
      this.applyNaturalSheet();
      if (changed) this.playPlayer('fake', true);
      this.player.setY(this.playerGroundY);
      this.applyFakeFrame(now);
    } else if (next === 'release') {
      this.applyNaturalSheet();
      this.setPlayerFrame(ATK.release);
    } else if (next === 'followThrough') {
      this.applyNaturalSheet();
      this.setPlayerFrame(ATK.followThrough);
    } else if (next === 'land') {
      this.applyNaturalSheet();
      this.setPlayerFrame(ATK.land);
    } else if (next === 'gather') {
      this.applyNaturalSheet();
      this.setPlayerFrame(ATK.gather);
    } else if (next === 'driveRun') {
      this.applyDribbleSheet();
      // Two-frame run on the current dribble hand. Lay-up switches to the natural hand.
      const frame =
        Math.floor(now / 80) % 2 === 0 ? ATK.dribbleA : ATK.dribbleB;
      this.setPlayerFrame(frame);
    } else if (next === 'layup') {
      this.applyNaturalSheet();
      this.setPlayerFrame(ATK.layupB);
      this.clearTrail();
    } else if (next === 'dribble') {
      // Frame and floor contact are applied in sync, including banner holds.
    } else {
      this.applyDribbleSheet();
      this.playPlayer('crossover', changed);
    }
  }

  /** Standing dribble: ball path, A/B frames, floor contact once per cycle. */
  private applyStandingDribble(now: number): void {
    const cycle = CONFIG.fx.dribbleGameCycleMs;
    if (this.dribbleEpoch < 0) {
      this.dribbleEpoch = now;
      this.dribblePrevLocal = -1;
    }
    const local = Math.max(0, now - this.dribbleEpoch);
    this.applyDribbleSheet();
    const sample = dribbleMotion(local, cycle, this.dribbleHand);
    const frame = sample.frame === 'dribbleB' ? ATK.dribbleB : ATK.dribbleA;
    this.setPlayerFrame(frame);
    const cycleIndex = Math.floor(local / cycle);
    const phase = local - cycleIndex * cycle;
    // Floor dwell is only ~8 ms, shorter than a 60 fps frame, so fire on the
    // first sample at or after the bounce rather than only while y is −3.
    if (phase >= cycle * CONFIG.fx.dribbleFallShare && cycleIndex !== this.lastDribbleContactCycle) {
      this.lastDribbleContactCycle = cycleIndex;
      this.onDribbleContact?.();
    }
  }

  private applyDriveMotion(now: number): void {
    if (!this.driveKind || this.driveDuration <= 0) return;
    if (this.pose !== 'driveRun' && this.pose !== 'layup') return;
    const elapsed = Math.max(0, now - this.driveStartedAt);
    const t = Math.min(1, elapsed / Math.max(1, this.driveDuration));
    const runShare = 0.6;
    let x: number;
    let y: number;
    let groundY: number;
    if (t <= runShare) {
      const local = t / runShare;
      x = this.driveFrom.x + (this.driveTo.x - this.driveFrom.x) * local;
      y = this.driveFrom.y + (this.driveTo.y - this.driveFrom.y) * local;
      groundY = y;
      this.playerGroundY = groundY;
      this.player.setPosition(x, y);
    } else {
      const local = (t - runShare) / (1 - runShare);
      // Lay-up hop: 6 px arc over the last 40%.
      const lift = 6 * 4 * local * (1 - local);
      x = this.driveTo.x;
      groundY = this.driveTo.y;
      y = groundY - lift;
      this.playerGroundY = groundY;
      this.player.setPosition(x, y);
    }
    if (t >= 1 && this.driveKind === 'turnover') {
      // Yoyo back visually is handled by next possession placeOpening.
    }
  }

  private applyShotJump(_snap: RunSnapshot, now: number): void {
    if (this.pose === 'fake' || this.pose === 'dribble' || this.pose === 'crossover') return;
    if (this.pose === 'gather' || this.pose === 'layup' || this.pose === 'driveRun') return;
    if (this.pose === 'land') {
      this.player.setY(this.playerGroundY);
      return;
    }
    if (this.pose !== 'release' && this.pose !== 'followThrough') return;
    const elapsed = Math.max(0, now - this.shotReleaseAt);
    const jump =
      elapsed < CONFIG.releasePoseMs ? CONFIG.releaseJumpPx : CONFIG.followThroughJumpPx;
    this.player.setY(this.playerGroundY - jump);
  }

  private setPlayerFrame(frame: number): void {
    if (this.player.anims.isPlaying) this.player.anims.stop();
    if (Number(this.player.frame.name) !== frame) this.player.setFrame(frame);
  }

  /** Optional callback for quiet dribble “tup” on the ball-down frame. */
  setDribbleContactHandler(handler: (() => void) | null): void {
    this.onDribbleContact = handler;
  }

  private applyNaturalSheet(): void {
    this.applySheet(matchAttackerKey(this.playerId));
  }

  private applyDribbleSheet(): void {
    this.applySheet(gameDribbleSheetKey(this.playerId, this.naturalHand, this.dribbleHand));
  }

  private applySheet(key: string): void {
    this.atkKey = key;
    if (this.player.texture.key === key) return;
    const frame = Number(this.player.frame.name);
    this.player.setTexture(key, Number.isFinite(frame) ? frame : ATK.dribbleA);
  }

  private playPlayer(pose: 'dribble' | 'crossover' | 'fake', force = false): void {
    const key = `${this.atkKey}:${pose}`;
    if (!this.scene.anims.exists(key)) return;
    if (!force && this.player.anims.currentAnim?.key === key) return;
    this.player.play(key);
  }

  private syncDefender(snap: RunSnapshot, now: number): void {
    const body = this.defender;
    if (!snap.defender.active || !snap.opponent) {
      if (snap.phase === 'banner' && snap.opponent) {
        // Banner placement is handled separately; keep visible if already set.
      } else {
        body.setVisible(false);
        this.defenderShadow.setVisible(false);
        return;
      }
    }
    if (!snap.opponent) {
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
    if (this.fallen) {
      feet = COURT.fallenFeetY + 4;
      this.defenderGroundY = feet;
      this.defenderWasAir = false;
      this.defenderLandSquatUntil = 0;
    } else if (snap.defender.state === 'W_POWIETRZU') {
      // Arc h = 12·4t(1−t); no flat hang at airFeetY (Etap 6d §3).
      const airMs = Math.max(1, snap.profile?.airMs ?? 700);
      const startAt = snap.defender.stateEndsAt - airMs;
      const t = Math.min(1, Math.max(0, (now - startAt) / airMs));
      const lift = CourtActors.AIR_JUMP_PX * 4 * t * (1 - t);
      feet = this.defenderGroundY - lift;
      this.defenderWasAir = true;
    } else {
      if (this.defenderWasAir) {
        this.defenderLandSquatUntil = now + CourtActors.LAND_SQUAT_MS;
        this.defenderWasAir = false;
        this.spawnDust('normal', this.defender.x, this.defenderGroundY - 1);
      }
      if (now < this.defenderLandSquatUntil) {
        // One squat frame: feet planted, body 1 px into the floor.
        feet = this.defenderGroundY + 1;
      }
    }
    // ZACHWIANY stays on his feet (stagger) until ankle fall triggers.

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
    if (snap.defender.state === 'WYCHYLONY' && !this.fallen) {
      // Whole body 2 px toward the lean.
      x += snap.defender.side === 'left' ? -2 : 2;
    }

    // Always pin feet to the current state so an airborne defender lands when
    // W_POWIETRZU ends mid-drive (Etap 6c §4) — never hang past the jump.
    if (this.blockJump) body.setX(x);
    else body.setPosition(x, feet);

    if (this.coachPose && this.scene.time.now < this.coachPoseUntil) {
      this.defender.anims.stop();
      if (this.coachPose === 'whistle') {
        this.defender.setFrame(COACH_FRAME.whistle);
      } else if (this.reduced) {
        this.defender.setFrame(COACH_FRAME.fingerA);
      } else {
        if (this.scene.time.now - this.coachFingerFlipAt >= 150) {
          this.coachFingerFlipAt = this.scene.time.now;
          this.coachFingerAlt = !this.coachFingerAlt;
        }
        this.defender.setFrame(this.coachFingerAlt ? COACH_FRAME.fingerB : COACH_FRAME.fingerA);
      }
      return;
    }
    this.coachPose = null;
    this.playDefender(this.defenderAnim(snap, now));
  }

  /** Visual-only hop when the pump frame starts — does not change OPEN/state. */
  private maybeFakeDefenderHop(snap: RunSnapshot, now: number): void {
    if (this.fakeHopDone || this.fakeHopAt <= 0 || now < this.fakeHopAt) return;
    this.fakeHopDone = true;
    if (!this.defender.visible || !snap.defender.active) return;
    if (snap.defender.state === 'W_POWIETRZU' || snap.defender.state === 'ZACHWIANY') return;
    if (this.blockJump || this.fallen) return;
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
    if (this.fallen) return 'fall';
    if (this.blockJump) return 'block';
    if (now < this.defenderLandSquatUntil) return 'ready';
    const state: DefenderStateName = snap.defender.state;
    if (state === 'PRZESUWA_SIE') return now >= snap.defender.slideStartsAt ? 'slide' : 'ready';
    if (state === 'W_POWIETRZU') return 'jump';
    if (state === 'WYCHYLONY') return snap.defender.side === 'left' ? 'leanL' : 'leanR';
    if (state === 'ZACHWIANY') return 'stagger';
    return 'ready';
  }

  private playDefender(name: string): void {
    const key = `${this.defender.texture.key}:${name}`;
    if (!this.scene.anims.exists(key)) return;
    if (this.defender.anims.currentAnim?.key === key) return;
    this.defender.play(key);
  }

  private addFx<T extends Phaser.GameObjects.GameObject>(obj: T): T {
    this.layer?.add(obj);
    return obj;
  }

  private spawnDust(kind: 'normal' | 'fall', x: number, y: number): void {
    if (!dustEnabled(this.reduced) || !this.dustClouds) return;
    while (this.dustClouds.length >= CONFIG.fx.dustMaxClouds) {
      const oldest = this.dustClouds.shift();
      if (!oldest) break;
      for (const rect of oldest.rects) rect.destroy();
    }
    const pixels = makeDustCloud(kind, Math.round(x), Math.round(y), () => this.fxRng.next());
    const rects = pixels.map((pixel) => {
      const color = hexToNumber(
        pixel.tone === 'floor'
          ? TEAM.paleta.parkietJasny[TEAM.paleta.parkietJasny.length - 1]!
          : TEAM.paleta.bialy.cien,
      );
      return this.addFx(
        this.scene.add
          .rectangle(pixel.x, pixel.y, 1, 1, color)
          .setOrigin(0, 0)
          .setDepth(DEPTH.dust),
      );
    });
    this.dustClouds = capClouds([...this.dustClouds, { bornAt: this.syncNow, pixels, rects }]);
  }

  private updateDust(now: number): void {
    if (!this.dustClouds) return;
    const live: DustCloud[] = [];
    for (const cloud of this.dustClouds) {
      const age = now - cloud.bornAt;
      let any = false;
      cloud.pixels.forEach((pixel, i) => {
        const at = dustPixelAt(pixel, age);
        const rect = cloud.rects[i];
        if (!rect) return;
        if (!at.alive) {
          rect.setVisible(false);
          return;
        }
        any = true;
        rect.setVisible(true);
        rect.setPosition(at.x, at.y);
      });
      if (any) live.push(cloud);
      else for (const rect of cloud.rects) rect.destroy();
    }
    this.dustClouds = live;
  }

  private clearDust(): void {
    if (!this.dustClouds) return;
    for (const cloud of this.dustClouds) {
      for (const rect of cloud.rects) rect.destroy();
    }
    this.dustClouds = [];
  }

  private spawnStars(): void {
    if (!starsEnabled(this.reduced) || !this.stars) return;
    this.clearStars();
    this.starsStartedAt = this.syncNow;
    for (let i = 0; i < CONFIG.fx.starCount; i += 1) {
      const star = this.addFx(
        this.scene.add
          .image(this.defender.x, this.defender.y - this.defender.height - 4, titleStarTextureKey(0))
          .setDepth(DEPTH.stars),
      );
      this.stars.push(star);
    }
    this.updateStars(this.syncNow);
  }

  private updateStars(now: number): void {
    if (!this.stars || this.starsStartedAt < 0 || this.stars.length === 0) return;
    const cx = Math.round(this.defender.x);
    const cy = Math.round(this.defender.y - this.defender.height - 4);
    const poses = starPoses(now - this.starsStartedAt, cx, cy, this.reduced);
    if (!poses) {
      this.clearStars();
      return;
    }
    poses.forEach((pose, i) => {
      const star = this.stars?.[i];
      if (!star) return;
      star.setTexture(titleStarTextureKey(pose.frame));
      star.setPosition(pose.x, pose.y);
      star.setVisible(true);
    });
  }

  private clearStars(): void {
    if (this.stars) {
      for (const star of this.stars) star.destroy();
      this.stars = [];
    }
    this.starsStartedAt = -1;
  }

  private updateTrail(now: number): void {
    if (!this.trail) return;
    if (this.pose === 'driveRun' && this.driveDuration > 0) {
      const elapsed = Math.max(0, now - this.driveStartedAt);
      if (trailDue(elapsed, this.driveDuration, this.trailLastSpawnAt, now, this.reduced)) {
        const line = trailLineAt(
          this.player.x,
          this.player.y,
          this.driveTo.x - this.driveFrom.x,
          this.driveTo.y - this.driveFrom.y,
          trailLengthPx(() => this.fxRng.next()),
        );
        const rect = this.addFx(
          this.scene.add
            .rectangle(line.x, line.y, line.w, line.h, hexToNumber(TEAM.paleta.bialy.swiatlo), CONFIG.fx.trailAlpha)
            .setOrigin(0, 0)
            .setDepth(DEPTH.trail),
        );
        this.trail.push({ ...line, bornAt: now, rect });
        this.trailLastSpawnAt = now;
        const kept = capTrail(this.trail);
        const drop = this.trail.length - kept.length;
        for (let i = 0; i < drop; i += 1) this.trail[i]?.rect.destroy();
        this.trail = this.trail.slice(drop);
      }
    }
    const live: Array<TrailLine & { rect: Phaser.GameObjects.Rectangle }> = [];
    for (const line of this.trail) {
      if (!trailAlive(line.bornAt, now)) {
        line.rect.destroy();
        continue;
      }
      const age = now - line.bornAt;
      line.rect.setAlpha(CONFIG.fx.trailAlpha * (1 - age / CONFIG.fx.trailLifeMs));
      live.push(line);
    }
    this.trail = live;
  }

  private clearTrail(): void {
    if (this.trail) {
      for (const line of this.trail) line.rect.destroy();
      this.trail = [];
    }
    this.trailLastSpawnAt = -1;
  }

  private applyBlinks(now: number): void {
    const atkFrame = Number(this.player.frame.name);
    const atkPose =
      atkFrame === ATK.dribbleB || atkFrame === ATK.dribbleBBlink ? 'dribbleB' : 'dribbleA';
    const atkAllows =
      (this.pose === 'dribble' || this.pose === 'driveRun') &&
      blinkAllowed(atkPose) &&
      (atkFrame === ATK.dribbleA ||
        atkFrame === ATK.dribbleB ||
        atkFrame === ATK.dribbleABlink ||
        atkFrame === ATK.dribbleBBlink);
    const atkStep = stepBlink(
      this.atkBlink,
      now,
      () => this.atkBlinkRng.next(),
      atkAllows && this.pose === 'dribble',
      this.reduced,
    );
    this.atkBlink = atkStep.clock;
    if (this.pose === 'dribble') {
      const base = atkStep.closed
        ? attackerBlinkFrame(atkFrame === ATK.dribbleB || atkFrame === ATK.dribbleBBlink ? ATK.dribbleB : ATK.dribbleA, true)
        : atkFrame === ATK.dribbleB || atkFrame === ATK.dribbleBBlink
          ? ATK.dribbleB
          : ATK.dribbleA;
      this.setPlayerFrame(base);
    }

    if (!this.defender.visible) return;
    const defFrame = Number(this.defender.frame.name);
    const ready =
      !this.fallen &&
      (defFrame === DEF.readyA ||
        defFrame === DEF.readyB ||
        defFrame === DEF.readyABlink ||
        defFrame === DEF.readyBBlink);
    const defPose = defFrame === DEF.readyB || defFrame === DEF.readyBBlink ? 'readyB' : 'readyA';
    const defStep = stepBlink(
      this.defBlink,
      now,
      () => this.defBlinkRng.next(),
      ready && blinkAllowed(defPose),
      this.reduced,
    );
    this.defBlink = defStep.clock;
    if (!ready) return;
    const open = defFrame === DEF.readyB || defFrame === DEF.readyBBlink ? DEF.readyB : DEF.readyA;
    if (defStep.closed) {
      if (this.defender.anims.isPlaying) this.defender.anims.stop();
      this.defender.setFrame(defenderBlinkFrame(open, true));
    } else if (Number(this.defender.frame.name) === DEF.readyABlink || Number(this.defender.frame.name) === DEF.readyBBlink) {
      this.defender.setFrame(open);
      this.playDefender('ready');
    }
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
    this.setPlayerFrame(phase.frame);
  }

  private stickBall(): void {
    if (this.holdShotBall && (this.pose === 'release' || this.pose === 'followThrough')) {
      const offset = ballInHand(ATK.release, this.hand);
      if (offset) {
        this.ball.setVisible(true);
        this.ball.setDepth(DEPTH.ball);
        this.player.setDepth(DEPTH.player);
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
    if (this.pose === 'dribble') {
      const local = Math.max(0, this.syncNow - this.dribbleEpoch);
      const sample = dribbleMotion(local, CONFIG.fx.dribbleGameCycleMs, this.dribbleHand);
      const y = dribbleShownY(
        this.dribblePrevLocal,
        local,
        CONFIG.fx.dribbleGameCycleMs,
        this.dribbleHand,
      );
      this.dribblePrevLocal = local;
      offset = { x: sample.x, y };
    } else if (this.pose === 'fake' && this.fakeStartedAt > 0) {
      const phase = this.fakePhase(this.syncNow || this.fakeStartedAt);
      offset = phase?.offset ?? null;
      if (phase) this.applyFakeFrame(this.syncNow || this.fakeStartedAt);
    } else if (this.pose === 'crossover') {
      const local = Math.max(0, (this.syncNow || this.scene.time.now) - this.crossStartedAt);
      const ball = gameCrossoverBall(local, CONFIG.crossoverAnimMs, this.crossFromHand);
      offset = { x: ball.x, y: ball.y };
    } else if (this.pose === 'driveRun') {
      const frame = Number(this.player.frame.name);
      offset = driveRunBallOffset(Number.isFinite(frame) ? frame : ATK.dribbleA, this.dribbleHand);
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
    this.ball.setDepth(DEPTH.ball);
    this.player.setDepth(DEPTH.player);
    this.ball.setPosition(
      Math.round(this.player.x + offset.x),
      Math.round(this.player.y + offset.y),
    );
    const lift = Math.max(0, this.playerGroundY - (this.player.y + offset.y));
    this.ballShadow.setVisible(true);
    this.ballShadow.setPosition(this.player.x + offset.x, this.playerGroundY - 1);
    this.ballShadow.setScale(Math.max(0.35, 0.7 - lift / 50), 0.65);
  }

  private stickShadows(): void {
    this.playerShadow.setPosition(this.player.x, this.playerGroundY - 1);
    const playerLift = Math.max(0, this.playerGroundY - this.player.y);
    this.playerShadow.setScale(Math.max(0.5, 1 - playerLift / 24), 1);
    const lift = this.defender.visible ? Math.max(0, this.defenderGroundY - this.defender.y) : 0;
    this.defenderShadow.setPosition(this.defender.x, this.defenderGroundY - 1);
    this.defenderShadow.setScale(Math.max(0.45, 1 - lift / 28), 1);
    this.playerShadow.setVisible(true);
  }
}
