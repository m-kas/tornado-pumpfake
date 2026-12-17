import Phaser from 'phaser';
import {
  CONFIG,
  COURT_HEIGHT,
  GAME_WIDTH,
  type DefenderProfile,
} from '../config';
import { TEAM, hexToNumber } from '../data/team';
import {
  applyCrossover,
  applyFake,
  createDefender,
  isOpen,
  resolveDriveVsDefender,
  tickDefender,
  tryLean,
  type DefenderSnapshot,
  type Side,
} from '../logic/defender';
import { createDualRng } from '../logic/dualRng';
import { GameEvent } from '../logic/events';
import { createGameClock, type GameClock } from '../logic/gameClock';
import { DEFAULT_MODE, type GameMode } from '../logic/modes';
import {
  createPossessionLog,
  logAction,
  scoringMethod,
  type PossessionLog,
} from '../logic/possessionLog';
import { seedFromUrl, type Rng } from '../logic/rng';
import {
  addPlayTime,
  createRunStats,
  recordClockExpiry,
  recordShot,
  recordTurnover,
  setLevelReached,
  type RunStats,
} from '../logic/runStats';
import { computeScore, isBuzzerBeater, shouldRestoreLife } from '../logic/scoring';
import {
  meterFromTimestamps,
  resolveLayup,
  resolveShot,
  type ReleaseQuality,
  type ShotKind,
  type ShotResult,
} from '../logic/shot';
import {
  DEFAULT_PLAYER_ID,
  getPlayerRecord,
  updatePlayerRecord,
  wouldBeatHighScore,
} from '../storage';
import { playBallFlight } from '../ui/ballFlight';
import { createActionButtons } from '../ui/buttons';
import { DebugHud, isDebugEnabled } from '../ui/debug';
import { Hud } from '../ui/hud';
import { GameInput, type InputEventName } from '../ui/input';
import { ShotMeter } from '../ui/shotMeter';

type Phase = 'idle' | 'charging' | 'busy' | 'resolving' | 'banner';

const QUALITY_LABEL: Record<ReleaseQuality, string> = {
  early: 'ZA WCZEŚNIE',
  ideal: 'IDEALNIE',
  late: 'ZA PÓŹNO',
};

const KIND_LABEL: Record<ShotKind, string> = {
  swish: 'SWISH',
  rim_in: 'Z OBRĘCZY',
  rim_out: 'WYKRĘCONY',
  airball: 'AIRBALL',
  bounce_out: 'ODBITY',
};

type TapAction = 'fake' | 'crossover' | 'drive';

/** Queued input while an anim is busy — shoot keeps press+release as a pair. */
type BufferedInput =
  | { kind: 'tap'; event: TapAction; at: number }
  | { kind: 'shoot'; startRealMs: number; releaseRealMs: number | null; at: number };

const TAP_BUFFERABLE: ReadonlySet<InputEventName> = new Set(['fake', 'crossover', 'drive']);

/** Tip sits below hoop result labels so AIRBALL etc. do not cover it. */
const TIP_Y = 72;

export class GameScene extends Phaser.Scene {
  private inputController?: GameInput;
  private debugHud?: DebugHud;
  private hud?: Hud;
  private meter?: ShotMeter;
  private mode: GameMode = DEFAULT_MODE;
  private planRng!: Rng;
  private actionRng!: Rng;
  /** Cosmetic rolls only — never used for gameplay decisions. */
  private fxRng!: Rng;
  private gameClock!: GameClock;
  private stats!: RunStats;

  private playerSide: Side = 'left';
  private playerRect?: Phaser.GameObjects.Rectangle;
  private defenderRect?: Phaser.GameObjects.Rectangle;
  private openMarker?: Phaser.GameObjects.Text;
  private tipText?: Phaser.GameObjects.Text;
  private qualityText?: Phaser.GameObjects.Text;
  private resultText?: Phaser.GameObjects.Text;
  private moneyBallMark?: Phaser.GameObjects.Text;

  private phase: Phase = 'idle';
  private score = 0;
  private lives: number = CONFIG.lives;
  private level = 1;
  private streak = 0;
  private makes = 0;
  private clockMs = DEFAULT_MODE.levelTuning(1).actionClockMs;
  private clockLowEmitted = false;
  private firstMakeDone = false;
  private moneyBall = false;
  private recordFlashShown = false;
  private charging = false;
  private frozen = false;
  private shootStartedAt = 0;
  private fullAt: number | null = null;
  private awaitingRestart = false;
  private restartTimer?: Phaser.Time.TimerEvent;
  private flight?: { cancel: () => void };
  private possessionToken = 0;

  private profile: DefenderProfile | null = null;
  private defender: DefenderSnapshot = createDefender(null, 'left', 0, createPossessionLog());
  private log: PossessionLog = createPossessionLog();

  private busyUntil = 0;
  private buffered: BufferedInput | null = null;
  /** Wall-clock end of ankle-breaker slow-mo (real ms via Phaser time.now). */
  private slowMoUntilReal = 0;
  /** While true, syncDefenderVisuals must not overwrite defender Y (block jump tween owns it). */
  private blockJumpActive = false;

  constructor() {
    super('Game');
  }

  create(): void {
    this.mode = DEFAULT_MODE;
    const seed = seedFromUrl();
    const dual = createDualRng(seed);
    this.planRng = dual.planRng;
    this.actionRng = dual.actionRng;
    this.fxRng = createDualRng((seed ^ 0xa5a5a5a5) >>> 0).planRng;
    void this.fxRng;
    this.stats = createRunStats(seed);
    this.gameClock = createGameClock();
    this.gameClock.tick(this.time.now);

    this.score = 0;
    this.lives = this.mode.startingLives;
    this.level = 1;
    this.streak = 0;
    this.makes = 0;
    this.firstMakeDone = false;
    this.recordFlashShown = false;

    this.drawCourt();
    this.drawActors();

    this.hud = new Hud(this);
    this.meter = new ShotMeter(this);

    const buttons = createActionButtons(this);
    this.inputController = new GameInput(this, buttons, (event, realMs) => this.onInput(event, realMs));

    this.openMarker = this.add
      .text(GAME_WIDTH / 2, 148, 'OPEN', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: TEAM.gra.open,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(50)
      .setVisible(false);

    this.tipText = this.add
      .text(GAME_WIDTH / 2, TIP_Y, 'Przytrzymaj SHOOT i puść w zielonym', {
        fontFamily: 'monospace',
        fontSize: '7px',
        color: TEAM.kolory.drugi,
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 12 },
      })
      .setOrigin(0.5)
      .setDepth(45);

    this.moneyBallMark = this.add
      .text(GAME_WIDTH / 2, 16, 'MONEY BALL', {
        fontFamily: 'monospace',
        fontSize: '7px',
        color: TEAM.kolory.drugi,
      })
      .setOrigin(0.5)
      .setDepth(48)
      .setVisible(false);

    this.qualityText = this.add
      .text(GAME_WIDTH / 2, 122, '', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: TEAM.kolory.jasny,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(55)
      .setAlpha(0);

    this.resultText = this.add
      .text(GAME_WIDTH / 2, 42, '', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: TEAM.kolory.jasny,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(55)
      .setAlpha(0);

    if (isDebugEnabled()) {
      this.debugHud = new DebugHud(this);
      this.debugHud.setSeed(seed);
      this.add
        .text(GAME_WIDTH - 4, COURT_HEIGHT - 10, 'ESC: koniec', {
          fontFamily: 'monospace',
          fontSize: '7px',
          color: TEAM.kolory.drugi,
        })
        .setOrigin(1, 1)
        .setDepth(101);
    }

    const onEsc = () => this.endRun('quit');
    this.input.keyboard?.once('keydown-ESC', onEsc);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-ESC', onEsc);
      this.inputController?.destroy();
      this.meter?.destroy();
      this.restartTimer?.remove(false);
      this.flight?.cancel();
      this.clearSlowMo();
    });

    this.startPossession();
  }

  update(_time: number, _delta: number): void {
    const realNow = this.time.now;

    if (this.slowMoUntilReal > 0 && realNow >= this.slowMoUntilReal) {
      this.clearSlowMo();
    }

    if (this.frozen) {
      // Perfect-release freeze: hold the game clock so defender/meter do not jump ahead.
      this.gameClock.hold(realNow);
      this.syncDefenderVisuals();
      this.syncOpenMarker();
      this.debugHud?.update(this);
      this.refreshHud();
      return;
    }

    const gameDelta = this.gameClock.tick(realNow);
    const now = this.gameClock.now(realNow);

    this.advanceDefender(now);
    this.maybeTryLean(now);
    this.syncDefenderVisuals();
    this.syncOpenMarker();
    this.debugHud?.setDefender(
      this.profile
        ? { snapshot: this.defender, now, blockChance: this.profile.blockChance }
        : null,
    );
    this.debugHud?.update(this);

    if (this.phase === 'busy' && now >= this.busyUntil) {
      this.phase = 'idle';
      this.flushBuffer(now);
    }

    if (this.phase === 'charging' && this.charging) {
      const fill = this.currentFill(realNow);
      this.meter?.setFill(fill);
      if (fill >= 1) {
        if (this.fullAt === null) this.fullAt = now;
        if (now - this.fullAt >= CONFIG.fullMeterHoldMs) {
          this.finishShot(1, realNow);
          return;
        }
      }
    }

    if (!this.awaitingRestart && (this.phase === 'idle' || this.phase === 'charging' || this.phase === 'busy')) {
      this.clockMs = Math.max(0, this.clockMs - gameDelta);
      addPlayTime(this.stats, gameDelta);
      if (!this.clockLowEmitted && this.clockMs <= CONFIG.clockLowMs) {
        this.clockLowEmitted = true;
        this.game.events.emit(GameEvent.ShotClockLow, { clockMs: this.clockMs });
      }
      if (this.clockMs <= 0) {
        this.onClockExpired();
      }
    }

    this.refreshHud();
  }

  private refreshHud(): void {
    this.hud?.update({
      score: this.score,
      lives: this.lives,
      level: this.level,
      clockMs: this.clockMs,
      streak: this.streak,
      clockLow: this.clockMs <= CONFIG.clockLowMs,
    });
  }

  private drawCourt(): void {
    const floor = hexToNumber(TEAM.kolory.glowny);
    const paint = hexToNumber(TEAM.kolory.ciemny);
    this.add.rectangle(GAME_WIDTH / 2, COURT_HEIGHT / 2, GAME_WIDTH, COURT_HEIGHT, floor);
    this.add
      .rectangle(GAME_WIDTH / 2, COURT_HEIGHT / 2, GAME_WIDTH - 8, COURT_HEIGHT - 8, paint)
      .setAlpha(0.35);
    this.add
      .rectangle(GAME_WIDTH / 2, COURT_HEIGHT - 28, GAME_WIDTH - 24, 2, hexToNumber(TEAM.kolory.jasny))
      .setAlpha(0.5);

    this.add.rectangle(GAME_WIDTH / 2, 18, 28, 6, hexToNumber(TEAM.kolory.jasny)).setDepth(5);
    this.add
      .rectangle(GAME_WIDTH / 2, 28, 14, 10, hexToNumber(TEAM.kolory.akcent))
      .setStrokeStyle(1, hexToNumber(TEAM.kolory.jasny))
      .setDepth(5);
  }

  private drawActors(): void {
    const home = hexToNumber(TEAM.stroje.domowy.koszulka);
    const away = hexToNumber(TEAM.stroje.drugi.koszulka);
    const trim = hexToNumber(TEAM.kolory.drugi);

    this.defenderRect = this.add
      .rectangle(this.sideX(this.playerSide), 90, 18, 28, away)
      .setAlpha(0.15)
      .setDepth(6);

    this.playerRect = this.add
      .rectangle(this.sideX(this.playerSide), 160, 18, 28, home)
      .setStrokeStyle(1, trim)
      .setDepth(7);
  }

  private sideX(side: Side): number {
    return side === 'left' ? 48 : GAME_WIDTH - 48;
  }

  private tuning() {
    return this.mode.levelTuning(this.level);
  }

  private startPossession(): void {
    this.possessionToken += 1;
    this.flight?.cancel();
    this.flight = undefined;
    this.awaitingRestart = false;
    this.restartTimer = undefined;
    this.phase = 'idle';
    this.charging = false;
    this.busyUntil = 0;
    this.buffered = null;
    this.blockJumpActive = false;
    // Keep ankle slow-mo across the short restart; update() clears it on the wall-clock deadline.
    if (this.slowMoUntilReal <= 0 || this.time.now >= this.slowMoUntilReal) {
      this.clearSlowMo();
    }
    this.clockMs = this.tuning().actionClockMs;
    this.clockLowEmitted = false;
    this.fullAt = null;
    this.meter?.hide();

    this.profile = this.tuning().defender;
    this.log = createPossessionLog();
    // planRng only — start side + MONEY BALL.
    this.playerSide = this.planRng.chance(0.5) ? 'left' : 'right';
    this.moneyBall = this.planRng.chance(this.mode.moneyBallChance);
    const now = this.gameClock.now(this.time.now);
    this.defender = createDefender(this.profile, this.playerSide, now, this.log, this.actionRng);

    this.playerRect?.setPosition(this.sideX(this.playerSide), 160);
    this.syncDefenderVisuals();
    this.meter?.setPosition(this.sideX(this.playerSide), 138);
    this.refreshTip();
    this.moneyBallMark?.setVisible(this.moneyBall);
    this.syncOpenMarker();

    if (this.moneyBall) {
      this.game.events.emit(GameEvent.MoneyBall, {});
    }

    this.game.events.emit(GameEvent.PossessionStart, {
      side: this.playerSide,
      level: this.level,
      seed: this.stats.seed,
      moneyBall: this.moneyBall,
    });
  }

  private refreshTip(): void {
    const show = !this.firstMakeDone && this.level === 1 && this.mode.hasTutorLevel;
    this.tipText?.setVisible(show);
    this.tipText?.setY(TIP_Y);
    this.tipText?.setAlpha(show ? 1 : 0);
  }

  /** One restart. Stay out of idle until it runs, so input and the clock cannot stack. */
  private armRestart(reason: string): void {
    if (this.awaitingRestart) return;
    this.awaitingRestart = true;
    this.charging = false;
    this.fullAt = null;
    this.buffered = null;
    this.phase = 'resolving';
    this.meter?.hide();
    this.openMarker?.setVisible(false);
    this.moneyBallMark?.setVisible(false);
    this.stopPlayerMotion();
    this.game.events.emit(GameEvent.PossessionEnd, { reason });
    this.restartTimer = this.time.delayedCall(200, () => {
      this.restartTimer = undefined;
      if (this.mode.isGameOver(this.lives)) {
        this.endRun(reason);
        return;
      }
      this.startPossession();
    });
  }

  /** Kill leftover crossover/drive tweens so the next possession does not start mid-slide. */
  private stopPlayerMotion(): void {
    if (this.playerRect) {
      this.tweens.killTweensOf(this.playerRect);
      this.playerRect.setPosition(this.sideX(this.playerSide), 160);
    }
  }

  private onClockExpired(): void {
    if (this.awaitingRestart || this.phase === 'resolving' || this.phase === 'banner') return;
    if (this.phase === 'charging') {
      this.finishShot(this.currentFill(), this.time.now);
      return;
    }
    this.showResult('CZAS!');
    this.streak = 0;
    recordClockExpiry(this.stats);
    this.applyLifeLoss();
    this.armRestart('clock');
  }

  private onInput(event: InputEventName, eventRealMs?: number): void {
    this.debugHud?.noteInput(event);
    if (this.awaitingRestart || this.phase === 'resolving' || this.phase === 'banner') return;

    // Prefer OS event time (pointer.downTime/upTime, KeyboardEvent.timeStamp) over last frame.
    const realNow = eventRealMs ?? this.time.now;
    const now = this.gameClock.now(realNow);

    // While charging, only shootRelease counts — other buttons are ignored.
    if (this.phase === 'charging') {
      if (event === 'shootRelease' && this.charging) {
        this.finishShot(this.currentFill(realNow), realNow);
      }
      return;
    }

    if (this.phase === 'busy') {
      this.bufferDuringBusy(event, now, realNow);
      return;
    }

    if (this.phase !== 'idle') return;
    this.handleAction(event, now);
  }

  private bufferDuringBusy(event: InputEventName, now: number, realNow: number): void {
    const inWindow = now >= this.busyUntil - CONFIG.inputBufferMs;

    // Complete a buffered shoot press with its release (tap during anim).
    if (event === 'shootRelease' && this.buffered?.kind === 'shoot') {
      this.buffered = { ...this.buffered, releaseRealMs: realNow };
      return;
    }

    if (!inWindow) return;

    if (event === 'shootStart') {
      this.buffered = { kind: 'shoot', startRealMs: realNow, releaseRealMs: null, at: now };
      return;
    }

    if (TAP_BUFFERABLE.has(event)) {
      this.buffered = { kind: 'tap', event: event as TapAction, at: now };
    }
  }

  private flushBuffer(now: number): void {
    const buf = this.buffered;
    if (!buf) return;
    if (now - buf.at > CONFIG.inputBufferMs + 50) {
      this.buffered = null;
      return;
    }
    this.buffered = null;
    if (this.phase !== 'idle') return;

    if (buf.kind === 'tap') {
      this.handleAction(buf.event, now);
      return;
    }

    // Shoot pair: still held → start charging; already released → fire with that hold window.
    if (buf.releaseRealMs !== null) {
      const startGame = this.gameClock.now(buf.startRealMs);
      const releaseGame = this.gameClock.now(buf.releaseRealMs);
      const meter = meterFromTimestamps(startGame, releaseGame, CONFIG.shotMeterMs);
      this.beginShoot(startGame);
      this.finishShot(meter, buf.releaseRealMs);
      return;
    }

    this.beginShoot(this.gameClock.now(buf.startRealMs));
  }

  private handleAction(event: InputEventName, now: number): void {
    if (event === 'fake') {
      this.doFake(now);
      return;
    }
    if (event === 'crossover') {
      this.doCrossover(now);
      return;
    }
    if (event === 'drive') {
      this.doDrive(now);
      return;
    }
    if (event === 'shootStart') {
      this.beginShoot(now);
    }
  }

  private beginShoot(now: number): void {
    this.phase = 'charging';
    this.charging = true;
    this.shootStartedAt = now;
    this.fullAt = null;
    this.buffered = null;
    this.meter?.setPosition(this.sideX(this.playerSide), 138);
    this.meter?.start(this.tuning().greenWidth);
    this.game.events.emit(GameEvent.ShotStart, {});
  }

  private doFake(now: number): void {
    this.advanceDefender(now);
    this.maybeTryLean(now);
    const result = applyFake(this.defender, this.profile, now, this.log, this.actionRng);
    this.defender = result.snapshot;
    logAction(this.log, now, 'fake');

    if (result.bitten) {
      this.showResult('NABRAŁ SIĘ!');
      this.game.events.emit(GameEvent.FakeBitten, { biteChance: result.biteChance });
      this.emitDefenderState();
    }

    // Brief busy so rapid taps use the input buffer instead of stacking instantly.
    this.enterBusy(now, 120);
    this.syncDefenderVisuals();
    this.syncOpenMarker();
  }

  private doCrossover(now: number): void {
    this.advanceDefender(now);
    this.maybeTryLean(now);
    this.playerSide = this.playerSide === 'left' ? 'right' : 'left';
    const result = applyCrossover(this.defender, this.profile, now, this.log, this.playerSide);
    this.defender = result.snapshot;
    logAction(this.log, now, 'crossover');
    this.game.events.emit(GameEvent.Crossover, {
      side: this.playerSide,
      reactionMs: result.reactionMs,
      ankleCombo: result.ankleCombo,
      leanTrap: result.leanTrap,
    });
    if (result.leanTrap) {
      this.showResult('PUŁAPKA!');
    }
    if (result.ankleCombo || this.defender.active) {
      this.emitDefenderState();
    }

    const x = this.sideX(this.playerSide);
    this.tweens.add({
      targets: this.playerRect,
      x,
      duration: CONFIG.crossoverAnimMs,
      ease: 'Linear',
    });
    this.meter?.setPosition(x, 138);
    // OPEN marker follows playerRect each frame — do not jump ahead of the tween.

    this.enterBusy(now, CONFIG.crossoverAnimMs);
    this.syncDefenderVisuals();
    this.syncOpenMarker();
  }

  private doDrive(now: number): void {
    this.advanceDefender(now);
    this.maybeTryLean(now);
    logAction(this.log, now, 'drive');
    const verdict = resolveDriveVsDefender(this.defender, this.playerSide);

    // Drive ends the possession — lock input until the anim resolves.
    this.phase = 'resolving';
    this.buffered = null;

    const startX = this.sideX(this.playerSide);
    const hoopX = GAME_WIDTH / 2;
    const clockAtFinish = this.clockMs;

    if (verdict.kind === 'turnover') {
      this.tweens.add({
        targets: this.playerRect,
        x: (startX + this.sideX(this.defender.side)) / 2,
        y: 120,
        duration: CONFIG.driveAnimMs,
        yoyo: true,
        onComplete: () => {
          this.playerRect?.setPosition(startX, 160);
          this.game.events.emit(GameEvent.Turnover, { reason: 'charge' });
          this.showResult('FAUL W ATAKU');
          this.streak = 0;
          recordTurnover(this.stats);
          this.applyLifeLoss();
          this.armRestart('turnover');
        },
      });
      return;
    }

    this.tweens.add({
      targets: this.playerRect,
      x: hoopX,
      y: 70,
      duration: CONFIG.driveAnimMs,
      onComplete: () => {
        this.playerRect?.setPosition(startX, 160);
        const layup = resolveLayup(this.actionRng, CONFIG.layupMakeChance, verdict.ankleBreaker);
        this.game.events.emit(GameEvent.ShotResolved, { kind: 'layup', ...layup });
        this.applyLayupResult(layup, clockAtFinish);
      },
    });
  }

  private applyLayupResult(
    layup: { made: boolean; points: number; ankleBreaker: boolean },
    clockAtFinish: number,
  ): void {
    if (layup.made) {
      if (layup.ankleBreaker) {
        this.triggerAnkleBreaker();
      }
      const gained = this.registerMake({
        basePoints: CONFIG.points.layup,
        swish: false,
        ankleBreaker: layup.ankleBreaker,
        buzzerBeater: isBuzzerBeater(clockAtFinish),
        kind: undefined,
        blocked: false,
      });
      const label = layup.ankleBreaker ? `ANKLE BREAKER!\nLAYUP +${gained}` : `LAYUP\n+${gained}`;
      this.showResult(label);

      if (this.makes >= this.mode.makesToLevelUp) {
        this.showLevelBanner();
        return;
      }
    } else {
      this.streak = 0;
      recordShot(this.stats, { made: false, streak: 0 });
      this.showResult('PUDŁO');
      this.applyLifeLoss();
    }

    this.armRestart(layup.made ? 'layup' : 'layup_miss');
  }

  private currentFill(realNowMs = this.time.now): number {
    return meterFromTimestamps(this.shootStartedAt, this.gameClock.now(realNowMs), CONFIG.shotMeterMs);
  }

  private finishShot(meter: number, realNowMs: number = this.time.now): void {
    if (this.phase !== 'charging') return;
    this.charging = false;
    this.fullAt = null;
    this.phase = 'resolving';

    // Same wall sample as the meter — defender/OPEN must match the release instant.
    const now = this.gameClock.now(realNowMs);
    this.advanceDefender(now);
    this.maybeTryLean(now);
    logAction(this.log, now, 'shoot');

    const open = isOpen(this.defender, this.playerSide);
    const contested = !open;
    const ankleBreaker = this.defender.active && this.defender.state === 'ZACHWIANY';
    const clockAtRelease = this.clockMs;

    const result = resolveShot(
      {
        meter,
        greenWidth: this.tuning().greenWidth,
        contested,
        blockChance: this.profile?.blockChance ?? 0,
        ankleBreaker,
      },
      this.actionRng,
    );

    this.game.events.emit(GameEvent.ShotReleased, {
      meter,
      quality: result.quality,
      contested,
      open,
      buzzerBeater: isBuzzerBeater(clockAtRelease),
    });
    this.game.events.emit(GameEvent.ShotResolved, result);

    this.showQuality(QUALITY_LABEL[result.quality]);
    if (open && this.defender.active) {
      this.showSignal('OPEN!');
    }

    if (result.blocked) {
      this.game.events.emit(GameEvent.Blocked, {});
      this.jumpDefenderForBlock();
      this.showResult('BLOCKED!');
      this.streak = 0;
      recordShot(this.stats, { made: false, blocked: true, streak: 0 });
      this.meter?.hide();
      this.applyLifeLoss();
      this.armRestart('blocked');
      return;
    }

    if (contested && this.defender.active) {
      this.jumpDefenderForBlock();
    }

    const afterFreeze = () => {
      const token = this.possessionToken;
      this.flight?.cancel();
      const ballColor = this.moneyBall
        ? hexToNumber(TEAM.kolory.drugi)
        : hexToNumber(TEAM.kolory.akcent);
      this.flight = playBallFlight(
        this,
        result.kind,
        {
          fromX: this.sideX(this.playerSide),
          fromY: 150,
          hoopX: GAME_WIDTH / 2,
          hoopY: 30,
          floorY: COURT_HEIGHT - 20,
        },
        () => {
          this.flight = undefined;
          if (token !== this.possessionToken) return;
          this.applyShotResult(result, clockAtRelease);
        },
        ballColor,
      );
    };

    if (result.quality === 'ideal') {
      this.frozen = true;
      this.meter?.flashIdeal();
      this.time.delayedCall(CONFIG.perfectFreezeMs, () => {
        this.frozen = false;
        afterFreeze();
      });
    } else {
      afterFreeze();
    }
  }

  private applyShotResult(result: ShotResult, clockAtRelease: number): void {
    this.meter?.hide();

    if (result.made) {
      if (result.ankleBreaker) {
        this.triggerAnkleBreaker();
      }
      const gained = this.registerMake({
        basePoints: CONFIG.points.three,
        swish: result.swishBonus,
        ankleBreaker: result.ankleBreaker,
        buzzerBeater: isBuzzerBeater(clockAtRelease),
        kind: result.kind,
        blocked: false,
      });
      const head = result.ankleBreaker
        ? `ANKLE BREAKER!\n${KIND_LABEL[result.kind]}`
        : KIND_LABEL[result.kind];
      const buzz = isBuzzerBeater(clockAtRelease) ? '\nBUZZER!' : '';
      this.showResult(`${head}${buzz}\n+${gained}`);

      if (this.makes >= this.mode.makesToLevelUp) {
        this.showLevelBanner();
        return;
      }
    } else {
      this.streak = 0;
      recordShot(this.stats, { made: false, kind: result.kind, streak: 0 });
      this.showResult(KIND_LABEL[result.kind]);
      this.applyLifeLoss();
    }

    this.armRestart(result.made ? 'make' : 'miss');
  }

  private registerMake(input: {
    basePoints: number;
    swish: boolean;
    ankleBreaker: boolean;
    buzzerBeater: boolean;
    kind?: ShotKind;
    blocked: boolean;
  }): number {
    const streakAfter = this.streak + 1;
    const breakdown = computeScore({
      basePoints: input.basePoints,
      swish: input.swish,
      ankleBreaker: input.ankleBreaker,
      buzzerBeater: input.buzzerBeater,
      streakAfterMake: streakAfter,
      moneyBall: this.moneyBall,
    });
    const gained = breakdown.total * this.mode.scoreMultiplier;
    this.score += gained;
    this.streak = streakAfter;
    this.makes += 1;
    this.firstMakeDone = true;
    this.refreshTip();

    recordShot(this.stats, {
      made: true,
      kind: input.kind,
      blocked: false,
      ankleBreaker: input.ankleBreaker,
      streak: this.streak,
      method: scoringMethod(this.log),
    });

    if (shouldRestoreLife(streakAfter, this.mode.lifeOnStreakAt) && this.lives < this.mode.startingLives) {
      this.lives += 1;
      this.game.events.emit(GameEvent.LifeRestored, { lives: this.lives });
      this.showSignal('+1 ŻYCIE');
    }

    if (
      !this.recordFlashShown &&
      wouldBeatHighScore(this.mode.id, DEFAULT_PLAYER_ID, this.score)
    ) {
      this.recordFlashShown = true;
      this.game.events.emit(GameEvent.RecordBroken, { score: this.score });
      this.showSignal('REKORD POBITY!');
    }

    return gained;
  }

  private applyLifeLoss(): void {
    if (this.level === 1 && this.mode.hasTutorLevel) return;
    this.lives = Math.max(0, this.lives - 1);
  }

  private endRun(reason: string): void {
    setLevelReached(this.stats, this.level);
    const update = updatePlayerRecord(this.mode.id, DEFAULT_PLAYER_ID, this.score, this.level);
    const stored = getPlayerRecord(this.mode.id, DEFAULT_PLAYER_ID);
    this.game.events.emit(GameEvent.GameOver, {
      reason,
      score: this.score,
      level: this.level,
      isNewRecord: update.isNewHighScore,
    });
    this.scene.start('GameOver', {
      score: this.score,
      level: this.level,
      stats: this.stats,
      isNewRecord: update.isNewHighScore,
      highScore: stored.highScore,
      seed: this.stats.seed,
      modeLabel: this.mode.label,
    });
  }

  private triggerAnkleBreaker(): void {
    this.game.events.emit(GameEvent.AnkleBreaker, {});
    this.gameClock.setTimeScale(CONFIG.ankleBreakerTimeScale);
    this.tweens.timeScale = CONFIG.ankleBreakerTimeScale;
    // Duration is wall-clock; Phaser this.time.now is real time.
    this.slowMoUntilReal = this.time.now + CONFIG.ankleBreakerSlowMoMs;
  }

  private clearSlowMo(): void {
    this.slowMoUntilReal = 0;
    this.gameClock.setTimeScale(1);
    this.tweens.timeScale = 1;
  }

  private jumpDefenderForBlock(): void {
    if (!this.defenderRect || !this.defender.active) return;
    const rect = this.defenderRect;
    const baseY = this.defenderBaseY();
    this.tweens.killTweensOf(rect);
    this.blockJumpActive = true;
    rect.setY(baseY);
    this.tweens.add({
      targets: rect,
      y: baseY - 18,
      duration: 180,
      yoyo: true,
      onComplete: () => {
        this.blockJumpActive = false;
        rect.setY(this.defenderBaseY());
      },
    });
  }

  private showLevelBanner(): void {
    this.phase = 'banner';
    this.level += 1;
    this.makes = 0;
    setLevelReached(this.stats, this.level);
    this.game.events.emit(GameEvent.LevelUp, { level: this.level });

    const tip = this.tuning().bannerTip;
    const label = tip ? `POZIOM ${this.level}\n${tip}` : `POZIOM ${this.level}`;
    const banner = this.add
      .text(GAME_WIDTH / 2, COURT_HEIGHT / 2, label, {
        fontFamily: 'monospace',
        fontSize: tip ? '9px' : '14px',
        color: TEAM.kolory.drugi,
        backgroundColor: TEAM.kolory.ciemny,
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 16 },
      })
      .setOrigin(0.5)
      .setDepth(80)
      .setPadding(4);

    this.time.delayedCall(CONFIG.levelBannerMs, () => {
      banner.destroy();
      this.armRestart('level_up');
    });
  }

  private enterBusy(now: number, durationMs: number): void {
    this.phase = 'busy';
    this.busyUntil = now + durationMs;
  }

  private advanceDefender(now: number): void {
    if (!this.defender.active) return;
    const { snapshot, changed } = tickDefender(this.defender, this.profile, now, this.log);
    this.defender = snapshot;
    if (changed) {
      this.emitDefenderState();
    }
  }

  private maybeTryLean(now: number): void {
    if (!this.defender.active || !this.profile?.leanEnabled) return;
    if (this.defender.state !== 'GOTOWY') return;
    if (now < this.defender.nextLeanAt) return;
    const lean = tryLean(this.defender, this.profile, now, this.log, this.actionRng);
    this.defender = lean.snapshot;
    if (lean.started) {
      this.emitDefenderState();
    }
  }

  private emitDefenderState(): void {
    this.game.events.emit(GameEvent.DefenderStateChanged, {
      state: this.defender.state,
      side: this.defender.side,
      endsAt: this.defender.stateEndsAt,
    });
  }

  private defenderBaseY(): number {
    switch (this.defender.state) {
      case 'W_POWIETRZU':
        return 72;
      case 'ZACHWIANY':
        return 108;
      case 'WYCHYLONY':
        return 94;
      default:
        return 90;
    }
  }

  private syncDefenderVisuals(): void {
    const rect = this.defenderRect;
    if (!rect) return;

    if (!this.defender.active) {
      rect.setAlpha(0.15);
      rect.setPosition(this.sideX(this.playerSide), 90);
      rect.setSize(18, 28);
      rect.setFillStyle(hexToNumber(TEAM.stroje.drugi.koszulka));
      return;
    }

    rect.setAlpha(1);
    const y = this.defenderBaseY();
    let x = this.sideX(this.defender.side);

    if (this.defender.state === 'PRZESUWA_SIE') {
      const now = this.gameClock.now(this.time.now);
      if (now >= this.defender.slideStartsAt && now < this.defender.stateEndsAt) {
        const startX = this.sideX(this.opposite(this.defender.targetSide));
        const endX = this.sideX(this.defender.targetSide);
        const t =
          (now - this.defender.slideStartsAt) /
          Math.max(1, this.defender.stateEndsAt - this.defender.slideStartsAt);
        x = startX + (endX - startX) * Math.min(1, Math.max(0, t));
      }
    }

    if (this.defender.state === 'WYCHYLONY') {
      // Lean away from the player — telegraphing a guessed crossover.
      x += this.defender.side === 'left' ? -6 : 6;
    }

    // Phaser runs tweens before scene.update — never overwrite Y while the block jump owns it.
    if (this.blockJumpActive) {
      rect.setX(x);
    } else {
      rect.setPosition(x, y);
    }

    switch (this.defender.state) {
      case 'GOTOWY':
        rect.setSize(18, 30);
        rect.setFillStyle(hexToNumber(TEAM.stroje.drugi.koszulka));
        break;
      case 'PRZESUWA_SIE':
        rect.setSize(22, 24);
        rect.setFillStyle(hexToNumber(TEAM.kolory.drugi));
        break;
      case 'W_POWIETRZU':
        rect.setSize(16, 32);
        rect.setFillStyle(hexToNumber(TEAM.kolory.akcent));
        break;
      case 'WYCHYLONY':
        rect.setSize(14, 28);
        rect.setFillStyle(hexToNumber(TEAM.kolory.drugi));
        break;
      case 'ZACHWIANY':
        rect.setSize(26, 16);
        rect.setFillStyle(hexToNumber(TEAM.kolory.ciemny));
        break;
    }
  }

  private opposite(side: Side): Side {
    return side === 'left' ? 'right' : 'left';
  }

  private syncOpenMarker(): void {
    if (!this.openMarker) return;
    const show =
      this.defender.active &&
      !this.awaitingRestart &&
      (this.phase === 'idle' || this.phase === 'charging' || this.phase === 'busy') &&
      isOpen(this.defender, this.playerSide);
    this.openMarker.setVisible(show);
    // Stay glued to the player sprite so crossover tweens carry the label along.
    const px = this.playerRect?.x ?? this.sideX(this.playerSide);
    const py = this.playerRect?.y ?? 160;
    this.openMarker.setPosition(px, py - 12);
  }

  /** Quality feedback sits above the meter on release. */
  private showQuality(message: string): void {
    this.flashLabel(this.qualityText, message, 122, 112);
  }

  /** Kind + points appear near the hoop when the ball arrives. */
  private showResult(message: string): void {
    // Hide the L1 tip while hoop labels are up so they do not overlap.
    this.tipText?.setVisible(false);
    this.flashLabel(this.resultText, message, 42, 34, () => this.refreshTip());
  }

  private showSignal(message: string): void {
    this.flashLabel(this.resultText, message, 42, 34);
  }

  private flashLabel(
    label: Phaser.GameObjects.Text | undefined,
    message: string,
    startY: number,
    endY: number,
    onDone?: () => void,
  ): void {
    if (!label) return;
    this.tweens.killTweensOf(label);
    label.setText(message);
    label.setY(startY);
    label.setAlpha(1);
    this.tweens.add({
      targets: label,
      y: endY,
      alpha: 0,
      duration: 700,
      onComplete: () => {
        label.setY(startY);
        onDone?.();
      },
    });
  }
}
