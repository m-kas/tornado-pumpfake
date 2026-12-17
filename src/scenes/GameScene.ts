import Phaser from 'phaser';
import { CONFIG, COURT_HEIGHT, GAME_WIDTH } from '../config';
import { jerseyNumber, playerById, playerTag, ROSTER } from '../data/roster';
import { TEAM, hexToNumber } from '../data/team';
import { createDualRng } from '../logic/dualRng';
import { GameEvent } from '../logic/events';
import { createGameClock, type GameClock } from '../logic/gameClock';
import { isOpen, type Side } from '../logic/defender';
import { DEFAULT_MODE } from '../logic/modes';
import {
  createRun,
  type PlayerInput,
  type Run,
  type RunEvent,
  type RunSnapshot,
} from '../logic/possession';
import { seedFromUrl } from '../logic/rng';
import { rivalryFact } from '../logic/runStats';
import { appVersion } from '../version';
import {
  getDeviceHighScore,
  getPlayerRecord,
  loadSelectedPlayerId,
  saveSelectedPlayerId,
  updatePlayerRecord,
  wouldBeatHighScore,
} from '../storage';
import { playBallFlight } from '../ui/ballFlight';
import { BANNER_DISMISS_ARM_MS, bannerKeyCanDismiss, bannerTapCanDismiss } from '../ui/bannerGate';
import { createActionButtons } from '../ui/buttons';
import { DebugHud, isDebugEnabled } from '../ui/debug';
import { Hud } from '../ui/hud';
import { GameInput, type InputEventName } from '../ui/input';
import { ShotMeter } from '../ui/shotMeter';

const TIP_Y = 72;

const QUALITY_LABEL = {
  early: 'ZA WCZEŚNIE',
  ideal: 'IDEALNIE',
  late: 'ZA PÓŹNO',
} as const;

const INPUT_MAP: Partial<Record<InputEventName, PlayerInput>> = {
  fake: 'fake',
  crossover: 'crossover',
  drive: 'drive',
  shootStart: 'shootStart',
  shootRelease: 'shootRelease',
};

export class GameScene extends Phaser.Scene {
  private inputController?: GameInput;
  private debugHud?: DebugHud;
  private hud?: Hud;
  private meter?: ShotMeter;
  private gameClock!: GameClock;
  private run!: Run;

  private playerRect?: Phaser.GameObjects.Rectangle;
  private defenderRect?: Phaser.GameObjects.Rectangle;
  private openMarker?: Phaser.GameObjects.Text;
  private tipText?: Phaser.GameObjects.Text;
  private qualityText?: Phaser.GameObjects.Text;
  private resultText?: Phaser.GameObjects.Text;
  private moneyBallMark?: Phaser.GameObjects.Text;
  private bannerText?: Phaser.GameObjects.Text;
  /** DOM time origin, same clock as pointer.downTime. 0 = no banner. */
  private bannerShownAt = 0;
  private bannerDismissHint?: Phaser.GameObjects.Text;

  private playerId = '';
  private playerNrText?: Phaser.GameObjects.Text;
  private defenderNrText?: Phaser.GameObjects.Text;
  private flight?: { cancel: () => void };
  private slowMoUntilReal = 0;
  private blockJumpActive = false;
  private frozenVisual = false;
  private ended = false;

  constructor() {
    super('Game');
  }

  create(data?: { playerId?: string }): void {
    // Phaser reuses this scene instance on ZAGRAJ — reset run-local fields here.
    this.flight?.cancel();
    this.flight = undefined;
    this.slowMoUntilReal = 0;
    this.blockJumpActive = false;
    this.frozenVisual = false;
    this.ended = false;
    this.clearLevelBanner();
    if (this.playerRect) this.tweens.killTweensOf(this.playerRect);
    if (this.defenderRect) this.tweens.killTweensOf(this.defenderRect);
    this.tweens.timeScale = 1;

    const rosterIds = ROSTER.map((player) => player.id);
    const requested = data?.playerId;
    this.playerId =
      requested && rosterIds.includes(requested) ? requested : loadSelectedPlayerId(rosterIds);
    saveSelectedPlayerId(this.playerId);

    const seed = seedFromUrl();
    const dual = createDualRng(seed);
    this.gameClock = createGameClock();
    this.run = createRun({
      mode: DEFAULT_MODE,
      planRng: dual.planRng,
      actionRng: dual.actionRng,
      seed,
      playerId: this.playerId,
      roster: ROSTER,
      wouldBeatHighScore: (score) => wouldBeatHighScore(DEFAULT_MODE.id, this.playerId, score),
    });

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

    // Below result flashes (y≈42→34) and above the L1 tip (y=72); clear of the backboard.
    this.moneyBallMark = this.add
      .text(GAME_WIDTH / 2, 58, 'MONEY BALL', {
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

    const onEsc = () => this.goGameOver();
    this.input.keyboard?.once('keydown-ESC', onEsc);

    // GameInput is registered first, so this up still sees phase "banner" and does not shoot.
    const onPointerUp = (pointer: Phaser.Input.Pointer) => {
      const upAt = pointer.upTime > 0 ? pointer.upTime : performance.now();
      if (!bannerTapCanDismiss(this.bannerShownAt, pointer.downTime, upAt)) return;
      this.dismissLevelBanner();
    };
    const onSpace = (event: KeyboardEvent) => {
      if (!bannerKeyCanDismiss(this.bannerShownAt, event.timeStamp, event.repeat)) return;
      this.dismissLevelBanner();
    };
    this.input.on(Phaser.Input.Events.POINTER_UP, onPointerUp);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, onPointerUp);
    this.input.keyboard?.on('keydown-SPACE', onSpace);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-ESC', onEsc);
      this.input.off(Phaser.Input.Events.POINTER_UP, onPointerUp);
      this.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, onPointerUp);
      this.input.keyboard?.off('keydown-SPACE', onSpace);
      this.inputController?.destroy();
      this.meter?.destroy();
      this.flight?.cancel();
      this.clearSlowMo();
      if (this.bannerDismissHint) this.tweens.killTweensOf(this.bannerDismissHint);
      this.bannerShownAt = 0;
      this.bannerText = undefined;
      this.bannerDismissHint = undefined;
    });

    // Apply the t=0 possession_start from createRun.
    this.applyEvents(this.run.advance(0));
    this.syncFromSnapshot(this.run.snapshot());
  }

  update(_time: number, _delta: number): void {
    this.revealBannerHint(performance.now());
    const realNow = this.time.now;

    if (this.slowMoUntilReal > 0 && realNow >= this.slowMoUntilReal) {
      this.clearSlowMo();
    }

    if (this.frozenVisual) {
      this.gameClock.hold(realNow);
      this.syncDefenderVisuals(this.run.snapshot());
      this.syncOpenMarker(this.run.snapshot());
      this.syncActorNumbers(this.run.snapshot());
      this.debugHud?.update(this);
      this.refreshHud(this.run.snapshot());
      return;
    }

    this.gameClock.tick(realNow);
    const now = this.gameClock.now(realNow);
    this.applyEvents(this.run.advance(now));

    const snap = this.run.snapshot();
    if (snap.charging) {
      this.meter?.setFill(snap.meterFill);
    }

    this.syncDefenderVisuals(snap);
    this.syncOpenMarker(snap);
    this.syncActorNumbers(snap);
    this.moneyBallMark?.setVisible(
      snap.moneyBall && snap.phase !== 'restart' && snap.phase !== 'banner',
    );
    this.debugHud?.setDefender(
      snap.profile
        ? { snapshot: snap.defender, now, blockChance: snap.profile.blockChance }
        : null,
    );
    this.debugHud?.update(this);
    this.refreshHud(snap);

    if (snap.gameOver && !this.ended) {
      this.goGameOver();
    }
  }

  private onInput(event: InputEventName, eventRealMs?: number): void {
    this.debugHud?.noteInput(event);
    const mapped = INPUT_MAP[event];
    if (!mapped) return;
    const realNow = eventRealMs ?? this.time.now;
    const now = this.gameClock.now(realNow);
    this.applyEvents(this.run.input(mapped, now));
    this.syncFromSnapshot(this.run.snapshot());
  }

  private applyEvents(events: RunEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'possession_start':
          this.flight?.cancel();
          this.flight = undefined;
          this.blockJumpActive = false;
          this.clearLevelBanner();
          if (this.playerRect) {
            this.tweens.killTweensOf(this.playerRect);
            this.playerRect.setPosition(this.sideX(ev.side), 160);
          }
          this.meter?.hide();
          this.meter?.setPosition(this.sideX(ev.side), 138);
          this.moneyBallMark?.setVisible(ev.moneyBall);
          this.refreshTip(this.run.snapshot());
          this.game.events.emit(GameEvent.PossessionStart, ev);
          break;
        case 'money_ball':
          this.game.events.emit(GameEvent.MoneyBall, {});
          break;
        case 'shot_start': {
          const snap = this.run.snapshot();
          this.meter?.setPosition(this.sideX(snap.playerSide), 138);
          this.meter?.start(snap.greenWidth);
          this.game.events.emit(GameEvent.ShotStart, {});
          break;
        }
        case 'quality':
          this.showQuality(QUALITY_LABEL[ev.quality]);
          if (ev.quality === 'ideal') {
            this.frozenVisual = true;
            this.meter?.flashIdeal();
            this.time.delayedCall(CONFIG.perfectFreezeMs, () => {
              this.frozenVisual = false;
            });
          }
          this.game.events.emit(GameEvent.ShotReleased, { quality: ev.quality });
          break;
        case 'shot_flight': {
          this.meter?.hide();
          const snap = this.run.snapshot();
          const ballColor = ev.moneyBall
            ? hexToNumber(TEAM.kolory.drugi)
            : hexToNumber(TEAM.kolory.akcent);
          const startFlight = () => {
            this.flight?.cancel();
            this.flight = playBallFlight(
              this,
              ev.kind,
              {
                fromX: this.sideX(snap.playerSide),
                fromY: 150,
                hoopX: GAME_WIDTH / 2,
                hoopY: 30,
                floorY: COURT_HEIGHT - 20,
              },
              () => {
                this.flight = undefined;
              },
              ballColor,
            );
          };
          // Ideal release: visual freeze first, then the arc (logic already scheduled flight in game time).
          if (this.frozenVisual) {
            this.time.delayedCall(CONFIG.perfectFreezeMs, startFlight);
          } else {
            startFlight();
          }
          break;
        }
        case 'blocked':
          this.jumpDefenderForBlock();
          this.game.events.emit(GameEvent.Blocked, ev);
          break;
        case 'crossover': {
          const x = this.sideX(ev.side);
          this.tweens.add({
            targets: this.playerRect,
            x,
            duration: CONFIG.crossoverAnimMs,
            ease: 'Linear',
          });
          this.meter?.setPosition(x, 138);
          this.game.events.emit(GameEvent.Crossover, ev);
          break;
        }
        case 'method_read':
          this.showSignal(ev.text);
          this.game.events.emit(GameEvent.MethodRead, ev);
          break;
        case 'shot_resolved':
          this.game.events.emit(GameEvent.ShotResolved, ev);
          break;
        case 'possession_end':
          this.game.events.emit(GameEvent.PossessionEnd, ev);
          break;
        case 'shot_clock_low':
          this.game.events.emit(GameEvent.ShotClockLow, {});
          break;
        case 'drive_start': {
          const snap = this.run.snapshot();
          const startX = this.sideX(snap.playerSide);
          if (ev.kind === 'turnover') {
            this.tweens.add({
              targets: this.playerRect,
              x: (startX + this.sideX(snap.defender.side)) / 2,
              y: 120,
              duration: ev.durationMs,
              yoyo: true,
              onComplete: () => this.playerRect?.setPosition(startX, 160),
            });
          } else {
            this.tweens.add({
              targets: this.playerRect,
              x: GAME_WIDTH / 2,
              y: 70,
              duration: ev.durationMs,
              onComplete: () => this.playerRect?.setPosition(startX, 160),
            });
          }
          break;
        }
        case 'fake_bitten':
          this.game.events.emit(GameEvent.FakeBitten, ev);
          break;
        case 'ankle_breaker':
          this.triggerAnkleBreaker();
          this.game.events.emit(GameEvent.AnkleBreaker, ev);
          break;
        case 'turnover':
          this.game.events.emit(GameEvent.Turnover, ev);
          break;
        case 'result':
          this.showResult(ev.text);
          break;
        case 'signal':
          this.showSignal(ev.text);
          break;
        case 'level_banner': {
          this.clearLevelBanner();
          const head = ev.defenderLabel
            ? `POZIOM ${ev.level} · BRONI ${ev.defenderLabel}`
            : `POZIOM ${ev.level}`;
          const label = ev.tip ? `${head}\n${ev.tip}` : head;
          this.bannerText = this.add
            .text(GAME_WIDTH / 2, COURT_HEIGHT / 2, label, {
              fontFamily: 'monospace',
              fontSize: ev.defenderLabel || ev.tip ? '8px' : '14px',
              color: TEAM.kolory.drugi,
              backgroundColor: TEAM.kolory.ciemny,
              align: 'center',
              wordWrap: { width: GAME_WIDTH - 16 },
            })
            .setOrigin(0.5)
            .setDepth(80)
            .setPadding(4);
          this.bannerDismissHint = this.add
            .text(GAME_WIDTH / 2, this.bannerText.y + this.bannerText.height / 2 + 6, 'DOTKNIJ, ABY GRAĆ', {
              fontFamily: 'monospace',
              fontSize: '8px',
              color: TEAM.kolory.jasny,
              align: 'center',
              wordWrap: { width: GAME_WIDTH - 12 },
            })
            .setOrigin(0.5, 0)
            .setDepth(81)
            .setVisible(false);
          this.bannerShownAt = performance.now();
          this.game.events.emit(GameEvent.LevelUp, { level: ev.level, defenderLabel: ev.defenderLabel });
          break;
        }
        case 'life_restored':
          this.game.events.emit(GameEvent.LifeRestored, ev);
          break;
        case 'record_broken':
          this.game.events.emit(GameEvent.RecordBroken, ev);
          break;
        case 'defender_changed':
          this.game.events.emit(GameEvent.DefenderStateChanged, ev);
          break;
        case 'game_over':
          // Handled via snapshot.gameOver in update / goGameOver.
          break;
      }
    }
  }

  private syncFromSnapshot(snap: RunSnapshot): void {
    this.refreshHud(snap);
    this.syncDefenderVisuals(snap);
    this.syncOpenMarker(snap);
    this.syncActorNumbers(snap);
    this.refreshTip(snap);
    this.moneyBallMark?.setVisible(snap.moneyBall && snap.phase !== 'restart' && snap.phase !== 'banner');
  }

  private refreshHud(snap: RunSnapshot): void {
    this.hud?.update({
      score: snap.score,
      lives: snap.lives,
      level: snap.level,
      clockMs: snap.clockMs,
      streak: snap.streak,
      clockLow: snap.clockMs <= CONFIG.clockLowMs,
      matchup: matchupLabel(snap.player, snap.opponent),
    });
  }

  private syncActorNumbers(snap: RunSnapshot): void {
    if (this.playerRect && this.playerNrText) {
      this.playerNrText.setPosition(this.playerRect.x, this.playerRect.y);
      this.playerNrText.setText(jerseyNumber(snap.player));
    }
    if (this.defenderRect && this.defenderNrText) {
      const nr = snap.defender.active ? jerseyNumber(snap.opponent) : '';
      this.defenderNrText.setVisible(nr.length > 0);
      this.defenderNrText.setPosition(this.defenderRect.x, this.defenderRect.y);
      this.defenderNrText.setText(nr);
    }
  }

  private dismissLevelBanner(): void {
    if (this.ended || this.run.snapshot().phase !== 'banner') return;
    const now = this.gameClock.now(this.time.now);
    this.applyEvents(this.run.dismissBanner(now));
    this.clearLevelBanner();
    this.syncFromSnapshot(this.run.snapshot());
  }

  private clearLevelBanner(): void {
    this.bannerShownAt = 0;
    if (this.bannerDismissHint) {
      this.tweens.killTweensOf(this.bannerDismissHint);
      this.bannerDismissHint.destroy();
      this.bannerDismissHint = undefined;
    }
    this.bannerText?.destroy();
    this.bannerText = undefined;
  }

  private revealBannerHint(realNow: number): void {
    const hint = this.bannerDismissHint;
    if (!hint || hint.visible || this.bannerShownAt <= 0) return;
    if (realNow < this.bannerShownAt + BANNER_DISMISS_ARM_MS) return;
    hint.setAlpha(1).setVisible(true);
    this.tweens.add({
      targets: hint,
      alpha: 0.35,
      duration: 700,
      yoyo: true,
      repeat: -1,
    });
  }

  private refreshTip(snap: RunSnapshot): void {
    const show = !snap.firstMakeDone && snap.level === 1;
    this.tipText?.setVisible(show);
    this.tipText?.setY(TIP_Y);
  }

  private goGameOver(): void {
    if (this.ended) return;
    this.ended = true;
    const snap = this.run.snapshot();
    const update = updatePlayerRecord(
      DEFAULT_MODE.id,
      this.playerId,
      snap.score,
      snap.level,
      snap.stats.vs,
    );
    const stored = getPlayerRecord(DEFAULT_MODE.id, this.playerId);
    const deviceHighScore = getDeviceHighScore(DEFAULT_MODE.id);
    const fact = rivalryFact(update.next.vs, (id) => playerTag(playerById(id)) || id);
    this.game.events.emit(GameEvent.GameOver, {
      score: snap.score,
      level: snap.level,
      isNewRecord: update.isNewHighScore,
    });
    this.scene.start('GameOver', {
      score: snap.score,
      level: snap.level,
      stats: snap.stats,
      isNewRecord: update.isNewHighScore,
      highScore: stored.highScore,
      seed: snap.stats.seed,
      modeLabel: DEFAULT_MODE.label,
      playerLabel: playerTag(snap.player) || this.playerId,
      deviceHighScore,
      rivalryLine: fact,
      playerId: this.playerId,
      modeId: DEFAULT_MODE.id,
      version: appVersion(),
      defenders: snap.defenders,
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
    this.defenderRect = this.add.rectangle(48, 90, 18, 28, away).setAlpha(0.15).setDepth(6);
    this.playerRect = this.add
      .rectangle(48, 160, 18, 28, home)
      .setStrokeStyle(1, trim)
      .setDepth(7);
    const nrStyle = { fontFamily: 'monospace', fontSize: '7px' } as const;
    this.defenderNrText = this.add
      .text(48, 90, '', { ...nrStyle, color: TEAM.kolory.ciemny })
      .setOrigin(0.5)
      .setDepth(9);
    this.playerNrText = this.add
      .text(48, 160, '', { ...nrStyle, color: TEAM.kolory.jasny })
      .setOrigin(0.5)
      .setDepth(9);
  }

  private sideX(side: Side): number {
    return side === 'left' ? 48 : GAME_WIDTH - 48;
  }

  private defenderBaseY(snap: RunSnapshot): number {
    switch (snap.defender.state) {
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

  private syncDefenderVisuals(snap: RunSnapshot): void {
    const rect = this.defenderRect;
    if (!rect) return;
    if (!snap.defender.active) {
      rect.setAlpha(0.15);
      rect.setPosition(this.sideX(snap.playerSide), 90);
      rect.setSize(18, 28);
      rect.setFillStyle(hexToNumber(TEAM.stroje.drugi.koszulka));
      return;
    }

    rect.setAlpha(1);
    const y = this.defenderBaseY(snap);
    let x = this.sideX(snap.defender.side);
    const now = this.gameClock.now(this.time.now);

    if (snap.defender.state === 'PRZESUWA_SIE') {
      if (now >= snap.defender.slideStartsAt && now < snap.defender.stateEndsAt) {
        const startX = this.sideX(snap.defender.targetSide === 'left' ? 'right' : 'left');
        const endX = this.sideX(snap.defender.targetSide);
        const t =
          (now - snap.defender.slideStartsAt) /
          Math.max(1, snap.defender.stateEndsAt - snap.defender.slideStartsAt);
        x = startX + (endX - startX) * Math.min(1, Math.max(0, t));
      }
    }
    if (snap.defender.state === 'WYCHYLONY') {
      x += snap.defender.side === 'left' ? -6 : 6;
    }

    if (this.blockJumpActive) rect.setX(x);
    else rect.setPosition(x, y);

    switch (snap.defender.state) {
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

  private syncOpenMarker(snap: RunSnapshot): void {
    if (!this.openMarker) return;
    const show =
      snap.defender.active &&
      (snap.phase === 'idle' || snap.phase === 'charging' || snap.phase === 'busy') &&
      isOpen(snap.defender, snap.playerSide);
    this.openMarker.setVisible(show);
    const px = this.playerRect?.x ?? this.sideX(snap.playerSide);
    const py = this.playerRect?.y ?? 160;
    this.openMarker.setPosition(px, py - 12);
  }

  private jumpDefenderForBlock(): void {
    const snap = this.run.snapshot();
    if (!this.defenderRect || !snap.defender.active) return;
    const rect = this.defenderRect;
    const baseY = this.defenderBaseY(snap);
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
        rect.setY(this.defenderBaseY(this.run.snapshot()));
      },
    });
  }

  private triggerAnkleBreaker(): void {
    this.gameClock.setTimeScale(CONFIG.ankleBreakerTimeScale);
    this.tweens.timeScale = CONFIG.ankleBreakerTimeScale;
    this.slowMoUntilReal = this.time.now + CONFIG.ankleBreakerSlowMoMs;
  }

  private clearSlowMo(): void {
    this.slowMoUntilReal = 0;
    this.gameClock.setTimeScale(1);
    this.tweens.timeScale = 1;
  }

  private showQuality(message: string): void {
    this.flashLabel(this.qualityText, message, 122, 112);
  }

  private showResult(message: string): void {
    this.tipText?.setVisible(false);
    this.flashLabel(this.resultText, message, 42, 34, () => this.refreshTip(this.run.snapshot()));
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

function matchupLabel(
  player: { nr: number } | null,
  opponent: { id: string; nr: number } | null,
): string {
  const you = player && player.nr > 0 ? `#${player.nr}` : '';
  const them =
    opponent && opponent.nr > 0 ? `#${opponent.nr}` : opponent?.id === 'rywal' ? 'RYW' : '';
  if (you && them) return `${you} · ${them}`;
  return you;
}
