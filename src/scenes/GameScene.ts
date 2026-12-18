import Phaser from 'phaser';
import { CONFIG, COURT_HEIGHT, GAME_WIDTH } from '../config';
import { playerById, playerTag, ROSTER } from '../data/roster';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { COURT } from '../gfx/court';
import { TEX_BALL, TEX_BALL_MONEY, TEX_SPARK } from '../gfx/install';
import { PixelPlate, pixelText, tintFor } from '../gfx/pixelText';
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
import { rivalryCardLine } from '../logic/runStats';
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
import { CourtActors } from '../ui/courtActors';
import { drawArena, type Arena } from '../ui/courtView';
import { DebugHud, isDebugEnabled } from '../ui/debug';
import { Hud } from '../ui/hud';
import { GameInput, type InputEventName } from '../ui/input';
import { ShotMeter } from '../ui/shotMeter';

/** Just above the action buttons — clear of rim, net and player torso. */
const TIP_Y = 194;

/** Court labels sit under the flying ball (ball ≈ 60). */
const LABEL_DEPTH = 40;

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

  private actors?: CourtActors;
  private arena?: Arena;
  private sparks?: Phaser.GameObjects.Particles.ParticleEmitter;
  private openMarker?: PixelPlate;
  private tipText?: PixelPlate;
  private qualityText?: PixelPlate;
  private resultText?: PixelPlate;
  private bannerRoot?: Phaser.GameObjects.Container;
  /** DOM time origin, same clock as pointer.downTime. 0 = no banner. */
  private bannerShownAt = 0;
  private bannerDismissHint?: Phaser.GameObjects.BitmapText;
  private dimOverlay?: Phaser.GameObjects.Rectangle;

  private playerId = '';
  private flight?: { cancel: () => void; clear: () => void };
  private slowMoUntilReal = 0;
  private frozenVisual = false;
  private ended = false;

  constructor() {
    super('Game');
  }

  create(data?: { playerId?: string }): void {
    // Phaser reuses this scene instance on ZAGRAJ — reset run-local fields here.
    this.flight?.clear();
    this.flight = undefined;
    this.slowMoUntilReal = 0;
    this.frozenVisual = false;
    this.ended = false;
    this.clearLevelBanner();
    this.actors?.destroyTweens();
    this.tweens.timeScale = 1;
    this.anims.globalTimeScale = 1;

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

    this.arena = drawArena(this);
    const player = playerById(this.playerId) ?? ROSTER[0];
    if (!player) throw new Error('Roster is empty');
    this.actors = new CourtActors(this, player, this.arena.root);
    this.sparks = this.add
      .particles(0, 0, TEX_SPARK, {
        emitting: false,
        frequency: -1,
        lifespan: 320,
        speed: { min: 18, max: 64 },
        angle: { min: 200, max: 340 },
        scale: 1,
        alpha: { start: 1, end: 0 },
        tint: [
          hexToNumber(TEAM.paleta.bialy.swiatlo),
          hexToNumber(TEAM.paleta.czerwony.baza),
          hexToNumber(TEAM.paleta.czerwony.swiatlo),
        ],
      })
      .setDepth(32);
    this.arena.root.add(this.sparks);

    this.hud = new Hud(this);
    this.meter = new ShotMeter(this);
    const buttons = createActionButtons(this);
    this.inputController = new GameInput(this, buttons, (event, realMs) => this.onInput(event, realMs));

    this.openMarker = new PixelPlate(this, GAME_WIDTH / 2, 148, LABEL_DEPTH, {
      tint: tintFor(TEXT_PAIRS.open.fg),
    });
    this.openMarker.setText('OPEN');

    this.tipText = new PixelPlate(this, GAME_WIDTH / 2, TIP_Y, LABEL_DEPTH, {
      tint: tintFor(TEXT_PAIRS.hud.fg),
      maxWidth: GAME_WIDTH - 16,
    });
    this.tipText.setText('Przytrzymaj SHOOT\ni puść w zielonym');
    this.tipText.setVisible(true);

    this.qualityText = new PixelPlate(this, GAME_WIDTH / 2, 140, LABEL_DEPTH, {
      tint: tintFor(TEXT_PAIRS.hud.fg),
      maxWidth: GAME_WIDTH - 12,
    });
    this.resultText = new PixelPlate(this, GAME_WIDTH / 2, 86, LABEL_DEPTH, {
      tint: tintFor(TEXT_PAIRS.hud.fg),
      maxWidth: GAME_WIDTH - 12,
    });

    this.dimOverlay = this.add
      .rectangle(GAME_WIDTH / 2, COURT_HEIGHT / 2, GAME_WIDTH, COURT_HEIGHT, hexToNumber(TEAM.kolory.ciemny))
      .setDepth(70)
      .setAlpha(0)
      .setVisible(false);

    if (isDebugEnabled()) {
      this.debugHud = new DebugHud(this);
      this.debugHud.setSeed(seed);
      this.add
        .text(GAME_WIDTH - 4, COURT_HEIGHT - 10, 'ESC: koniec', {
          fontFamily: 'monospace',
          fontSize: '7px',
          color: TEXT_PAIRS.hud.fg,
          backgroundColor: TEXT_PAIRS.hud.bg,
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
      this.flight?.clear();
      this.clearSlowMo();
      this.sparks?.destroy();
      if (this.bannerDismissHint) this.tweens.killTweensOf(this.bannerDismissHint);
      this.bannerShownAt = 0;
      this.bannerRoot = undefined;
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
      const held = this.run.snapshot();
      this.actors?.sync(held, this.gameClock.now(realNow));
      this.syncOpenMarker(held);
      this.debugHud?.update(this);
      this.refreshHud(held);
      return;
    }

    this.gameClock.tick(realNow);
    const now = this.gameClock.now(realNow);
    this.applyEvents(this.run.advance(now));

    const snap = this.run.snapshot();
    if (snap.charging) {
      this.meter?.setFill(snap.meterFill);
    }

    this.actors?.sync(snap, now);
    this.syncOpenMarker(snap);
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
    const snap = this.run.snapshot();
    const last = snap.log.at(-1);
    if (event === 'fake' && last?.kind === 'action' && last.action === 'fake' && last.at === now) {
      this.actors?.noteFake(now);
    }
    this.syncFromSnapshot(snap);
  }

  private applyEvents(events: RunEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'possession_start':
          this.flight?.clear();
          this.flight = undefined;
          this.clearLevelBanner();
          this.actors?.placeOpening(ev.side);
          this.actors?.setMoney(ev.moneyBall);
          this.meter?.hide();
          this.placeMeter(ev.side);
          this.refreshTip(this.run.snapshot());
          this.game.events.emit(GameEvent.PossessionStart, ev);
          break;
        case 'money_ball':
          this.game.events.emit(GameEvent.MoneyBall, {});
          break;
        case 'shot_start': {
          const snap = this.run.snapshot();
          this.actors?.beginShot();
          this.placeMeter(snap.playerSide);
          this.meter?.start(snap.greenWidth);
          this.game.events.emit(GameEvent.ShotStart, {});
          break;
        }
        case 'quality':
          this.actors?.releaseShot();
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
          const origin = this.actors?.shotOrigin() ?? {
            x: this.sideX(snap.playerSide),
            y: COURT.playerFeetY - 30,
          };
          const texture = ev.moneyBall ? TEX_BALL_MONEY : TEX_BALL;
          const startFlight = () => {
            // Re-read origin after freeze so the arc leaves the throwing hand.
            const from = this.actors?.shotOrigin() ?? origin;
            this.actors?.releaseHeldBall();
            this.flight?.clear();
            this.flight = playBallFlight(
              this,
              ev.kind,
              {
                fromX: from.x,
                fromY: from.y,
                hoopX: COURT.hoopX,
                hoopY: COURT.rimY,
                groundFromY: COURT.playerFeetY,
                groundToY: COURT.rimShadowY,
                floorY: COURT.rimShadowY,
              },
              () => {
                // Keep handle so possession_start can clear the landed ball.
              },
              texture,
              () => this.onBallAtRim(ev.kind),
              { air: 60, underNet: 59 },
            );
          };
          // Ideal release: visual freeze with ball in hand, then the arc.
          if (this.frozenVisual) {
            this.time.delayedCall(CONFIG.perfectFreezeMs, startFlight);
          } else {
            startFlight();
          }
          break;
        }
        case 'blocked': {
          this.actors?.jumpForBlock();
          this.shakeCourt();
          const snap = this.run.snapshot();
          const origin = this.actors?.shotOrigin() ?? {
            x: this.sideX(snap.playerSide),
            y: COURT.playerFeetY - 30,
          };
          const hand = this.actors?.blockHandPoint() ?? {
            x: this.sideX(snap.defender.side),
            y: COURT.airFeetY - 20,
          };
          const texture = snap.moneyBall ? TEX_BALL_MONEY : TEX_BALL;
          this.actors?.releaseHeldBall();
          this.flight?.clear();
          this.flight = playBallFlight(
            this,
            'block',
            {
              fromX: origin.x,
              fromY: origin.y,
              hoopX: COURT.hoopX,
              hoopY: COURT.rimY,
              groundFromY: COURT.playerFeetY,
              groundToY: COURT.rimShadowY,
              floorY: COURT.playerFeetY,
              blockHandX: hand.x,
              blockHandY: hand.y,
              defenderSide: snap.defender.side,
            },
            () => {
              // Keep handle so possession_start can clear the landed ball.
            },
            texture,
          );
          this.game.events.emit(GameEvent.Blocked, ev);
          break;
        }
        case 'crossover':
          this.actors?.slideTo(ev.side);
          this.placeMeter(ev.side);
          this.game.events.emit(GameEvent.Crossover, ev);
          break;
        case 'method_read':
          this.showSignal(ev.text);
          this.game.events.emit(GameEvent.MethodRead, ev);
          break;
        case 'shot_resolved':
          this.game.events.emit(GameEvent.ShotResolved, ev);
          break;
        case 'possession_end':
          this.playPossessionDim();
          this.game.events.emit(GameEvent.PossessionEnd, ev);
          break;
        case 'shot_clock_low':
          this.game.events.emit(GameEvent.ShotClockLow, {});
          break;
        case 'drive_start': {
          const snap = this.run.snapshot();
          const now = this.gameClock.now(this.time.now);
          this.actors?.drive(
            ev.kind === 'turnover' ? 'turnover' : 'layup',
            snap.defender.side,
            ev.durationMs,
            now,
          );
          break;
        }
        case 'fake_bitten':
          this.game.events.emit(GameEvent.FakeBitten, ev);
          break;
        case 'ankle_breaker':
          this.triggerAnkleBreaker();
          this.actors?.triggerFall();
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
          const snap = this.run.snapshot();
          if (snap.opponent) {
            this.actors?.placeBannerDefender(snap.defender.side, snap.opponent.id);
          }
          const head = ev.defenderLabel
            ? `POZIOM ${ev.level}\nBRONI ${ev.defenderLabel}`
            : `POZIOM ${ev.level}`;
          const label = ev.tip ? `${head}\n${ev.tip}` : head;
          const text = pixelText(this, 0, 0, label, {
            size: ev.defenderLabel || ev.tip ? 6 : 12,
            tint: tintFor(TEXT_PAIRS.banner.fg),
            origin: [0.5, 0],
            align: 'center',
            maxWidth: GAME_WIDTH - 28,
            lineSpacing: 3,
          });
          const hint = pixelText(this, 0, 0, 'DOTKNIJ, ABY GRAĆ', {
            tint: tintFor(TEXT_PAIRS.bannerHint.fg),
            origin: [0.5, 0],
            align: 'center',
          }).setVisible(false);
          const gap = 4;
          const padY = 6;
          const inner = text.height + gap + hint.height;
          const bandH = inner + padY * 2;
          const bandW = GAME_WIDTH - 12;
          const plate = this.add.rectangle(0, bandH / 2, bandW, bandH, hexToNumber(TEXT_PAIRS.banner.bg));
          const topLine = this.add.rectangle(0, 1, bandW, 2, hexToNumber(TEAM.kolory.akcent));
          const bottomLine = this.add.rectangle(0, bandH - 1, bandW, 2, hexToNumber(TEAM.kolory.akcent));
          text.setY(padY);
          hint.setY(padY + text.height + gap);
          this.bannerRoot = this.add
            .container(GAME_WIDTH / 2, COURT_HEIGHT / 2 - bandH / 2, [plate, topLine, bottomLine, text, hint])
            .setDepth(80);
          this.bannerDismissHint = hint;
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
    this.actors?.sync(snap, this.gameClock.now(this.time.now));
    this.syncOpenMarker(snap);
    this.refreshTip(snap);
  }

  private refreshHud(snap: RunSnapshot): void {
    this.hud?.update({
      score: snap.score,
      lives: snap.lives,
      level: snap.level,
      clockMs: snap.clockMs,
      streak: snap.streak,
      clockLow: snap.clockMs <= CONFIG.clockLowMs,
      moneyBall: snap.moneyBall && snap.phase !== 'restart' && snap.phase !== 'banner',
      matchup: matchupLabel(snap.player, snap.opponent),
    });
  }

  /** 150 ms court dim to mask the tip-off pop between possessions. */
  private playPossessionDim(): void {
    const overlay = this.dimOverlay;
    if (!overlay) return;
    this.tweens.killTweensOf(overlay);
    overlay.setVisible(true).setAlpha(0);
    const half = CONFIG.possessionDimMs / 2;
    this.tweens.add({
      targets: overlay,
      alpha: 0.6,
      duration: half,
      yoyo: true,
      onComplete: () => {
        overlay.setAlpha(0).setVisible(false);
      },
    });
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
    if (this.bannerDismissHint) this.tweens.killTweensOf(this.bannerDismissHint);
    this.bannerRoot?.destroy(true);
    this.bannerRoot = undefined;
    this.bannerDismissHint = undefined;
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
    this.tipText?.root.setY(TIP_Y);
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
    const fact = rivalryCardLine(snap.stats.vs, update.next.vs, (id) => playerTag(playerById(id)) || id);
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

  private sideX(side: Side): number {
    return side === 'left' ? COURT.sideLeft : COURT.sideRight;
  }

  private placeMeter(side: Side): void {
    const point = this.actors?.meterPoint();
    this.meter?.setPosition(this.sideX(side), point?.y ?? COURT.playerFeetY - 32);
  }

  private syncOpenMarker(snap: RunSnapshot): void {
    if (!this.openMarker) return;
    const show =
      snap.defender.active &&
      (snap.phase === 'idle' || snap.phase === 'charging' || snap.phase === 'busy') &&
      isOpen(snap.defender, snap.playerSide);
    this.openMarker.setVisible(show);
    const px = this.actors?.player.x ?? this.sideX(snap.playerSide);
    const py = this.actors?.player.y ?? COURT.playerFeetY;
    this.openMarker.root.setPosition(px, py - 30);
  }

  private onBallAtRim(kind: 'swish' | 'rim_in' | 'rim_out' | 'airball' | 'bounce_out'): void {
    if (kind !== 'swish' && kind !== 'rim_in') return;
    if (this.anims.exists('net-shake')) {
      this.arena?.net.play('net-shake');
      this.arena?.netFront.play('net-shake');
    }
    if (kind === 'swish') this.sparks?.explode(16, COURT.hoopX, COURT.rimY);
  }

  private triggerAnkleBreaker(): void {
    this.gameClock.setTimeScale(CONFIG.ankleBreakerTimeScale);
    this.tweens.timeScale = CONFIG.ankleBreakerTimeScale;
    this.anims.globalTimeScale = CONFIG.ankleBreakerTimeScale;
    this.slowMoUntilReal = this.time.now + CONFIG.ankleBreakerSlowMoMs;
  }

  private clearSlowMo(): void {
    this.slowMoUntilReal = 0;
    this.gameClock.setTimeScale(1);
    this.tweens.timeScale = 1;
    this.anims.globalTimeScale = 1;
  }

  private showQuality(message: string): void {
    this.flashLabel(this.qualityText, message, 140, 130);
  }

  private showResult(message: string): void {
    this.tipText?.setVisible(false);
    const pudlo = /PUD/i.test(message);
    this.flashLabel(
      this.resultText,
      message,
      86,
      78,
      () => this.refreshTip(this.run.snapshot()),
      pudlo ? tintFor(TEAM.gra.napisPudlo) : tintFor(TEXT_PAIRS.hud.fg),
    );
  }

  private showSignal(message: string): void {
    this.flashLabel(this.resultText, message, 86, 78);
  }

  /** Shake only the court layer — HUD and buttons stay still. */
  private shakeCourt(): void {
    const root = this.arena?.root;
    if (!root) return;
    this.tweens.killTweensOf(root);
    root.setPosition(0, 0);
    this.tweens.add({
      targets: root,
      x: { from: -2, to: 2 },
      y: { from: 1, to: -1 },
      duration: 40,
      yoyo: true,
      repeat: 3,
      onComplete: () => root.setPosition(0, 0),
    });
  }

  private flashLabel(
    plate: PixelPlate | undefined,
    message: string,
    startY: number,
    endY: number,
    onDone?: () => void,
    tint?: number,
  ): void {
    if (!plate) return;
    this.tweens.killTweensOf(plate.root);
    plate.setText(message);
    if (tint !== undefined) plate.setTint(tint);
    plate.setVisible(true);
    plate.root.setY(startY);
    plate.root.setAlpha(1);
    this.tweens.add({
      targets: plate.root,
      y: endY,
      alpha: 0,
      duration: 700,
      onComplete: () => {
        plate.root.setY(startY);
        plate.setVisible(false);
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
