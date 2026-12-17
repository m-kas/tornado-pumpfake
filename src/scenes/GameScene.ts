import Phaser from 'phaser';
import {
  CONFIG,
  COURT_HEIGHT,
  GAME_WIDTH,
  defenderProfileForLevel,
  levelConfig,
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
  type DefenderSnapshot,
  type Side,
} from '../logic/defender';
import { GameEvent } from '../logic/events';
import { createGameClock, type GameClock } from '../logic/gameClock';
import {
  createPossessionLog,
  logAction,
  type PossessionLog,
} from '../logic/possessionLog';
import { createRng, seedFromUrl, type Rng } from '../logic/rng';
import {
  meterFromTimestamps,
  resolveLayup,
  resolveShot,
  streakMultiplier,
  type ReleaseQuality,
  type ShotKind,
  type ShotResult,
} from '../logic/shot';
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

export class GameScene extends Phaser.Scene {
  private inputController?: GameInput;
  private debugHud?: DebugHud;
  private hud?: Hud;
  private meter?: ShotMeter;
  private rng!: Rng;
  /** Cosmetic rolls only — never used for gameplay decisions. */
  private fxRng!: Rng;
  private gameClock!: GameClock;

  private playerSide: Side = 'left';
  private playerRect?: Phaser.GameObjects.Rectangle;
  private defenderRect?: Phaser.GameObjects.Rectangle;
  private openMarker?: Phaser.GameObjects.Text;
  private tipText?: Phaser.GameObjects.Text;
  private qualityText?: Phaser.GameObjects.Text;
  private resultText?: Phaser.GameObjects.Text;

  private phase: Phase = 'idle';
  private score = 0;
  private lives = CONFIG.lives;
  private level = 1;
  private streak = 0;
  private makes = 0;
  private clockMs = levelConfig(1).actionClockMs;
  private clockLowEmitted = false;
  private firstMakeDone = false;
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
    const seed = seedFromUrl();
    this.rng = createRng(seed);
    this.fxRng = createRng((seed ^ 0xa5a5a5a5) >>> 0);
    void this.fxRng;
    this.gameClock = createGameClock();
    this.gameClock.tick(this.time.now);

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
      .text(GAME_WIDTH / 2, 48, 'Przytrzymaj SHOOT i puść w zielonym', {
        fontFamily: 'monospace',
        fontSize: '7px',
        color: TEAM.kolory.drugi,
        align: 'center',
        wordWrap: { width: GAME_WIDTH - 12 },
      })
      .setOrigin(0.5)
      .setDepth(45);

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
      this.debugHud.setSeed(this.rng.seed);
      this.add
        .text(GAME_WIDTH - 4, COURT_HEIGHT - 10, 'ESC: koniec', {
          fontFamily: 'monospace',
          fontSize: '7px',
          color: TEAM.kolory.drugi,
        })
        .setOrigin(1, 1)
        .setDepth(101);
    }

    const onEsc = () => this.scene.start('GameOver');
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
      this.flushBuffer(now, realNow);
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
    this.clockMs = levelConfig(this.level).actionClockMs;
    this.clockLowEmitted = false;
    this.fullAt = null;
    this.meter?.hide();

    this.profile = defenderProfileForLevel(this.level);
    this.log = createPossessionLog();
    this.playerSide = this.rng.chance(0.5) ? 'left' : 'right';
    const now = this.gameClock.now(this.time.now);
    this.defender = createDefender(this.profile, this.playerSide, now, this.log);

    this.playerRect?.setPosition(this.sideX(this.playerSide), 160);
    this.syncDefenderVisuals();
    this.meter?.setPosition(this.sideX(this.playerSide), 138);
    this.tipText?.setVisible(!this.firstMakeDone && this.level === 1);
    this.syncOpenMarker();

    this.game.events.emit(GameEvent.PossessionStart, {
      side: this.playerSide,
      level: this.level,
      seed: this.rng.seed,
    });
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
    this.stopPlayerMotion();
    this.game.events.emit(GameEvent.PossessionEnd, { reason });
    this.restartTimer = this.time.delayedCall(200, () => {
      this.restartTimer = undefined;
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
    // Stage 3: life loss off level 1. Stage 2 keeps L1 tutor rules; L2+ also no life yet.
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
    this.handleAction(event, now, realNow);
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

  private flushBuffer(now: number, realNow: number): void {
    const buf = this.buffered;
    if (!buf) return;
    if (now - buf.at > CONFIG.inputBufferMs + 50) {
      this.buffered = null;
      return;
    }
    this.buffered = null;
    if (this.phase !== 'idle') return;

    if (buf.kind === 'tap') {
      this.handleAction(buf.event, now, realNow);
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

  private handleAction(event: InputEventName, now: number, realNow: number): void {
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
    this.meter?.start(levelConfig(this.level).greenWidth);
    this.game.events.emit(GameEvent.ShotStart, {});
  }

  private doFake(now: number): void {
    this.advanceDefender(now);
    const result = applyFake(this.defender, this.profile, now, this.log, this.rng);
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
    this.playerSide = this.playerSide === 'left' ? 'right' : 'left';
    const result = applyCrossover(this.defender, this.profile, now, this.log, this.playerSide);
    this.defender = result.snapshot;
    logAction(this.log, now, 'crossover');
    this.game.events.emit(GameEvent.Crossover, {
      side: this.playerSide,
      reactionMs: result.reactionMs,
      ankleCombo: result.ankleCombo,
    });
    if (result.ankleCombo) {
      this.emitDefenderState();
    } else if (this.defender.active) {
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
    logAction(this.log, now, 'drive');
    const verdict = resolveDriveVsDefender(this.defender, this.playerSide);

    // Drive ends the possession — lock input until the anim resolves.
    this.phase = 'resolving';
    this.buffered = null;

    const startX = this.sideX(this.playerSide);
    const hoopX = GAME_WIDTH / 2;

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
        const layup = resolveLayup(this.rng, CONFIG.layupMakeChance, verdict.ankleBreaker);
        this.game.events.emit(GameEvent.ShotResolved, { kind: 'layup', ...layup });
        this.applyLayupResult(layup);
      },
    });
  }

  private applyLayupResult(layup: { made: boolean; points: number; ankleBreaker: boolean }): void {
    if (layup.made) {
      if (layup.ankleBreaker) {
        this.triggerAnkleBreaker();
      }
      const mult = streakMultiplier(this.streak + 1);
      const gained = layup.points * mult;
      this.score += gained;
      this.streak += 1;
      this.makes += 1;
      this.firstMakeDone = true;
      this.tipText?.setVisible(false);
      const label = layup.ankleBreaker ? `ANKLE BREAKER!\nLAYUP +${gained}` : `LAYUP\n+${gained}`;
      this.showResult(label);

      if (this.makes >= CONFIG.makesToLevelUp && this.level === 1) {
        this.showLevelBanner();
        return;
      }
    } else {
      this.streak = 0;
      this.showResult('PUDŁO');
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
    logAction(this.log, now, 'shoot');

    const open = isOpen(this.defender, this.playerSide);
    const contested = !open;
    const ankleBreaker = this.defender.active && this.defender.state === 'ZACHWIANY';

    const result = resolveShot(
      {
        meter,
        greenWidth: levelConfig(this.level).greenWidth,
        contested,
        blockChance: this.profile?.blockChance ?? 0,
        ankleBreaker,
      },
      this.rng,
    );

    this.game.events.emit(GameEvent.ShotReleased, {
      meter,
      quality: result.quality,
      contested,
      open,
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
      this.meter?.hide();
      this.armRestart('blocked');
      return;
    }

    if (contested && this.defender.active) {
      this.jumpDefenderForBlock();
    }

    const afterFreeze = () => {
      const token = this.possessionToken;
      this.flight?.cancel();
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
          this.applyShotResult(result);
        },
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

  private applyShotResult(result: ShotResult): void {
    this.meter?.hide();

    if (result.made) {
      if (result.ankleBreaker) {
        this.triggerAnkleBreaker();
      }
      const mult = streakMultiplier(this.streak + 1);
      const gained = result.points * mult;
      this.score += gained;
      this.streak += 1;
      this.makes += 1;
      this.firstMakeDone = true;
      this.tipText?.setVisible(false);
      const head = result.ankleBreaker
        ? `ANKLE BREAKER!\n${KIND_LABEL[result.kind]}`
        : KIND_LABEL[result.kind];
      this.showResult(`${head}\n+${gained}`);

      if (this.makes >= CONFIG.makesToLevelUp && this.level === 1) {
        this.showLevelBanner();
        return;
      }
    } else {
      this.streak = 0;
      this.showResult(KIND_LABEL[result.kind]);
    }

    this.armRestart(result.made ? 'make' : 'miss');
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
    this.level = 2;
    const banner = this.add
      .text(GAME_WIDTH / 2, COURT_HEIGHT / 2, 'POZIOM 2', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: TEAM.kolory.drugi,
        backgroundColor: TEAM.kolory.ciemny,
      })
      .setOrigin(0.5)
      .setDepth(80)
      .setPadding(4);

    this.time.delayedCall(1500, () => {
      banner.destroy();
      this.makes = 0;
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
    this.flashLabel(this.resultText, message, 42, 34);
  }

  private showSignal(message: string): void {
    this.flashLabel(this.resultText, message, 42, 34);
  }

  private flashLabel(
    label: Phaser.GameObjects.Text | undefined,
    message: string,
    startY: number,
    endY: number,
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
      },
    });
  }
}
