import Phaser from 'phaser';
import { CONFIG, GAME_WIDTH } from '../config';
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
import {
  hudObstacleRect,
  LABEL_CLEARANCE_PX,
  MONEY_BALL_CAPTION,
  MONEY_BALL_CAPTION_MS,
  moneyBadgeObstacleRect,
  openCenterY,
  pickLabelCenterY,
  plateSize,
  rectsOverlap,
  rectsTooClose,
  reflowOrHideResultCenterY,
  resultHoldMs,
  type Rect,
} from '../logic/labelLayout';
import { DEFAULT_MODE } from '../logic/modes';
import {
  createRun,
  type PlayerInput,
  type Run,
  type RunEvent,
  type RunSnapshot,
} from '../logic/possession';
import { createRng, seedFromUrl } from '../logic/rng';
import { rivalryCardLine } from '../logic/runStats';
import { appVersion } from '../version';
import {
  getDeviceHighScore,
  getPlayerRecord,
  loadSelectedPlayerId,
  loadTutorialSeen,
  saveSelectedPlayerId,
  saveTutorialSeen,
  updatePlayerRecord,
  wouldBeatHighScore,
} from '../storage';
import { emitAudioContact } from '../audio/bus';
import { AudioContact } from '../audio/contact';
import {
  playSfx,
  prefersReducedMotion,
  setDribbleGate,
  setPitchScale,
} from '../audio/engine';
import { setMusicDucked, setMusicGameLevel } from '../audio/music';
import { SfxId } from '../audio/sfx';
import { playBallFlight, type FlightContact } from '../ui/ballFlight';
import { BANNER_DISMISS_ARM_MS, bannerKeyCanDismiss, bannerTapCanDismiss } from '../ui/bannerGate';
import { createActionButtons } from '../ui/buttons';
import { CourtActors } from '../ui/courtActors';
import { drawArena, type Arena } from '../ui/courtView';
import { debugStartLevel } from '../logic/debugQuery';
import { DebugHud, isDebugEnabled } from '../ui/debug';
import { Hud, HUD_BAND_H } from '../ui/hud';
import { GameInput, type InputEventName } from '../ui/input';
import { ShotMeter } from '../ui/shotMeter';
import { createTutorialOverlay, type TutorialOverlay } from '../ui/tutorial';
import { setSfxEffectsEnabled } from '../audio/bus';
import {
  DEMO_FPS_MIN,
  DEMO_FPS_WINDOW_MS,
  DEMO_PRESENTATION,
  LIVE_PRESENTATION,
  createDemoGameMode,
  pickDemoLevel,
  type Presentation,
} from '../logic/demoMode';
import { gameLedText, LED_FLASH } from '../logic/ledBoardText';
import { DemoDriver } from '../ui/demoDriver';

/** Court labels sit under the flying ball (ball ≈ 60). */
const LABEL_DEPTH = 40;

/** Level banner stays under the HUD and above y 90 (Etap 6d §4). */
const BANNER_MIN_TOP = 20;
const BANNER_MAX_BOTTOM = 90;

/** Level-1 tip plate: ~106 px wide, two lines (Etap 6d §5). */
const TIP_MAX_WIDTH = 106;
const TIP_TEXT = 'Przytrzymaj SHOOT\ni puść w zielonym';
const TIP_Y_MIN = 150;
const TIP_Y_MAX = 178;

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
  /** Real-time when the end-of-restart dim should begin. 0 = none. */
  private restartDimAt = 0;
  /** Hide level-1 tip from shootStart until the next possession (Etap 6d §5). */
  private tipSuppressed = false;
  /** Whole-second clock tick while in the last 3 s. */
  private lastClockTickSec = -1;
  private crowdBoostUntil = 0;

  private playerId = '';
  /** `?debug=1&poziom=N` runs do not write high scores. */
  private skipRecords = false;
  /** Title-screen attract mode presentation flags (Etap 8). */
  private pres: Presentation = LIVE_PRESENTATION;
  private demoDriver?: DemoDriver;
  private demoFpsWindowStart = 0;
  private demoFpsAccum = 0;
  private demoFpsFrames = 0;
  private demoFrozen = false;
  private demoDim?: Phaser.GameObjects.Rectangle;
  private flight?: { cancel: () => void; clear: () => void };
  private slowMoUntilReal = 0;
  private frozenVisual = false;
  private ended = false;
  /** User / visibility pause overlay is open. */
  private userPaused = false;
  private tutorial?: TutorialOverlay;

  constructor() {
    super('Game');
  }

  /** Menu pushes attract-mode LED copy after launch. */
  setDemoLedText(text: string): void {
    this.arena?.led.setText(text);
  }

  /** PauseScene → GRAJ DALEJ. */
  resumeFromPause(): void {
    if (!this.userPaused) return;
    this.userPaused = false;
    setMusicDucked(this.bannerShownAt > 0 || !!this.tutorial);
    this.gameClock.resume(this.time.now);
    if (this.scene.isPaused()) this.scene.resume();
  }

  /** PauseScene → ZAKOŃCZ (same as a normal game over). */
  endFromPause(): void {
    this.userPaused = false;
    setMusicDucked(false);
    this.gameClock.resume(this.time.now);
    if (this.scene.isPaused()) this.scene.resume();
    this.goGameOver();
  }

  /** Snapshot for pause status line. */
  pauseStatus(): { level: number; score: number } {
    const snap = this.run.snapshot();
    return { level: snap.level, score: snap.score };
  }

  /** Open the pause overlay (HUD / P / Esc / tab hidden). */
  requestPause(): void {
    if (!this.pres.interactive || this.ended || this.userPaused || this.tutorial) return;
    this.userPaused = true;
    this.gameClock.pause(this.time.now);
    setMusicDucked(true);
    // Hide court captions so they don't poke through pause buttons.
    this.tipText?.setVisible(false);
    this.qualityText?.setVisible(false);
    this.resultText?.setVisible(false);
    this.openMarker?.setVisible(false);
    const status = this.pauseStatus();
    this.scene.pause();
    this.scene.launch('Pause', status);
    this.scene.bringToTop('Pause');
  }

  create(data?: {
    playerId?: string;
    demo?: boolean;
    seed?: number;
    startLevel?: number;
  }): void {
    // Phaser reuses this scene instance on ZAGRAJ — reset run-local fields here.
    this.flight?.clear();
    this.flight = undefined;
    this.slowMoUntilReal = 0;
    this.frozenVisual = false;
    this.ended = false;
    this.userPaused = false;
    this.tutorial?.destroy();
    this.tutorial = undefined;
    if (this.scene.isActive('Pause') || this.scene.isPaused('Pause')) {
      this.scene.stop('Pause');
    }
    this.pres = data?.demo ? DEMO_PRESENTATION : LIVE_PRESENTATION;
    this.demoDriver = undefined;
    this.demoFrozen = false;
    this.demoFpsWindowStart = 0;
    this.demoFpsAccum = 0;
    this.demoFpsFrames = 0;
    this.demoDim?.destroy();
    this.demoDim = undefined;
    this.clearLevelBanner();
    this.actors?.destroyTweens();
    this.tweens.timeScale = 1;
    this.anims.globalTimeScale = 1;

    // One place: presentation.sfx gates effect SFX/vibrate; restore on shutdown.
    setSfxEffectsEnabled(this.pres.sfx);

    const rosterIds = ROSTER.map((player) => player.id);
    const seed =
      typeof data?.seed === 'number' && Number.isFinite(data.seed)
        ? Math.floor(data.seed) >>> 0
        : seedFromUrl();
    const dual = createDualRng(seed);
    this.gameClock = createGameClock();

    if (this.pres.demo) {
      const level = data?.startLevel ?? pickDemoLevel(() => dual.planRng.next());
      const playerIndex = dual.planRng.int(0, ROSTER.length - 1);
      const player = ROSTER[playerIndex]!;
      this.playerId = player.id;
      this.skipRecords = true;
      this.run = createRun({
        mode: createDemoGameMode(level),
        planRng: dual.planRng,
        actionRng: dual.actionRng,
        seed,
        playerId: this.playerId,
        roster: ROSTER,
        startLevel: level,
        wouldBeatHighScore: () => false,
      });
    } else {
      const requested = data?.playerId;
      this.playerId =
        requested && rosterIds.includes(requested) ? requested : loadSelectedPlayerId(rosterIds);
      if (this.pres.selection) saveSelectedPlayerId(this.playerId);
      const startLevel = debugStartLevel(window.location.search);
      this.skipRecords = startLevel !== null || !this.pres.records;
      this.run = createRun({
        mode: DEFAULT_MODE,
        planRng: dual.planRng,
        actionRng: dual.actionRng,
        seed,
        playerId: this.playerId,
        roster: ROSTER,
        startLevel: startLevel ?? undefined,
        wouldBeatHighScore: (score) =>
          this.skipRecords ? false : wouldBeatHighScore(DEFAULT_MODE.id, this.playerId, score),
      });
    }

    this.arena = drawArena(this);
    const player = playerById(this.playerId) ?? ROSTER[0];
    if (!player) throw new Error('Roster is empty');
    this.actors = new CourtActors(this, player, this.arena.root);

    // Always clear — demo leaves sparks false; a stale destroyed emitter throws on explode.
    this.sparks?.destroy();
    this.sparks = undefined;
    if (this.pres.sparks) {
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
    }

    if (this.pres.hud && this.pres.meter && this.pres.buttons) {
      this.hud = new Hud(this, () => this.requestPause());
      this.meter = new ShotMeter(this);
      const buttons = createActionButtons(this);
      this.inputController = new GameInput(this, buttons, (event, realMs) =>
        this.onInput(event, realMs),
      );
    } else {
      this.hud = undefined;
      this.meter = undefined;
      this.inputController = undefined;
      this.demoDriver = new DemoDriver(createRng(seed ^ 0xdec0), {
        tap: (input) => this.onInput(input),
        shootStart: () => this.onInput('shootStart'),
        shootRelease: () => this.onInput('shootRelease'),
      });
    }

    this.actors?.setDribbleContactHandler(() => {
      if (!this.pres.sfx) return;
      emitAudioContact(this.game, { kind: AudioContact.Dribble });
    });
    setDribbleGate(false);
    setPitchScale(1);
    setMusicDucked(false);
    this.lastClockTickSec = -1;

    if (this.pres.labels) {
      this.openMarker = new PixelPlate(this, GAME_WIDTH / 2, 148, LABEL_DEPTH, {
        tint: tintFor(TEXT_PAIRS.open.fg),
      });
      this.openMarker.setText('OPEN');

      this.tipText = new PixelPlate(this, COURT.sideRight, 164, LABEL_DEPTH, {
        tint: tintFor(TEXT_PAIRS.hud.fg),
        maxWidth: TIP_MAX_WIDTH,
      });
      this.tipText.setText(TIP_TEXT);
      this.tipText.setVisible(false);
      this.tipSuppressed = false;

      this.qualityText = new PixelPlate(this, GAME_WIDTH / 2, 140, LABEL_DEPTH, {
        tint: tintFor(TEXT_PAIRS.hud.fg),
        maxWidth: GAME_WIDTH - 12,
      });
      this.resultText = new PixelPlate(this, GAME_WIDTH / 2, 86, LABEL_DEPTH, {
        tint: tintFor(TEXT_PAIRS.hud.fg),
        maxWidth: GAME_WIDTH - 12,
      });
    } else {
      this.openMarker = undefined;
      this.tipText = undefined;
      this.qualityText = undefined;
      this.resultText = undefined;
      this.tipSuppressed = true;
    }

    // Dim only the court (y 20–200); HUD strip stays bright (Etap 6d §8).
    const dimH = COURT.height - HUD_BAND_H;
    this.dimOverlay = this.add
      .rectangle(
        GAME_WIDTH / 2,
        HUD_BAND_H + dimH / 2,
        GAME_WIDTH,
        dimH,
        hexToNumber(TEAM.kolory.ciemny),
      )
      .setDepth(70)
      .setAlpha(0)
      .setVisible(false);
    this.restartDimAt = 0;

    if (this.pres.courtDimAlpha > 0) {
      this.demoDim = this.add
        .rectangle(
          GAME_WIDTH / 2,
          COURT.height / 2,
          GAME_WIDTH,
          COURT.height,
          hexToNumber(TEAM.kolory.ciemny),
        )
        .setDepth(25)
        .setAlpha(this.pres.courtDimAlpha);
      // Hide lower button strip in attract mode (court only).
      this.add
        .rectangle(
          GAME_WIDTH / 2,
          COURT.height + (320 - COURT.height) / 2,
          GAME_WIDTH,
          320 - COURT.height,
          hexToNumber(TEAM.kolory.ciemny),
        )
        .setDepth(90);
    }

    if (this.pres.interactive && isDebugEnabled()) {
      this.debugHud = new DebugHud(this);
      this.debugHud.setSeed(seed);
      this.add
        .text(GAME_WIDTH - 4, COURT.height - 10, 'P/ESC: pauza', {
          fontFamily: 'monospace',
          fontSize: '7px',
          color: TEXT_PAIRS.hud.fg,
          backgroundColor: TEXT_PAIRS.hud.bg,
        })
        .setOrigin(1, 1)
        .setDepth(101);
    }

    const onPauseKey = (event: KeyboardEvent) => {
      if (!this.pres.interactive || event.repeat) return;
      if (event.code !== 'Escape' && event.code !== 'KeyP') return;
      this.requestPause();
    };
    if (this.pres.interactive) this.input.keyboard?.on('keydown', onPauseKey);

    const onPointerUp = (pointer: Phaser.Input.Pointer) => {
      if (!this.pres.interactive) return;
      if (this.tutorial) {
        if (!this.tutorial.isSkipHit(pointer.x, pointer.y)) this.tutorial.advance();
        return;
      }
      const upAt = pointer.upTime > 0 ? pointer.upTime : performance.now();
      if (!bannerTapCanDismiss(this.bannerShownAt, pointer.downTime, upAt)) return;
      this.dismissLevelBanner();
    };
    const onSpace = (event: KeyboardEvent) => {
      if (!this.pres.interactive) return;
      if (this.tutorial) {
        if (event.repeat) return;
        this.tutorial.advance();
        return;
      }
      if (!bannerKeyCanDismiss(this.bannerShownAt, event.timeStamp, event.repeat)) return;
      this.dismissLevelBanner();
    };
    if (this.pres.interactive) {
      this.input.on(Phaser.Input.Events.POINTER_UP, onPointerUp);
      this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, onPointerUp);
      this.input.keyboard?.on('keydown-SPACE', onSpace);
    }

    const onVisibility = () => {
      if (typeof document === 'undefined') return;
      if (this.pres.demo) {
        if (document.hidden) this.scene.pause();
        else if (this.scene.isPaused() && !this.userPaused) this.scene.resume();
        return;
      }
      if (!this.pres.interactive) return;
      if (document.hidden) this.requestPause();
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
      setSfxEffectsEnabled(true);
      setMusicDucked(false);
      this.input.keyboard?.off('keydown', onPauseKey);
      this.input.off(Phaser.Input.Events.POINTER_UP, onPointerUp);
      this.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, onPointerUp);
      this.input.keyboard?.off('keydown-SPACE', onSpace);
      this.inputController?.destroy();
      this.inputController = undefined;
      this.meter?.destroy();
      this.meter = undefined;
      this.hud = undefined;
      this.flight?.clear();
      this.flight = undefined;
      this.clearSlowMo();
      this.sparks?.destroy();
      this.sparks = undefined;
      this.arena?.led.destroy();
      this.arena = undefined;
      this.actors = undefined;
      this.openMarker = undefined;
      this.tipText = undefined;
      this.qualityText = undefined;
      this.resultText = undefined;
      this.dimOverlay = undefined;
      this.demoDriver = undefined;
      this.demoDim?.destroy();
      this.demoDim = undefined;
      this.tutorial?.destroy();
      this.tutorial = undefined;
      this.debugHud = undefined;
      if (this.scene.isActive('Pause') || this.scene.isPaused('Pause')) {
        this.scene.stop('Pause');
      }
      if (this.bannerDismissHint) this.tweens.killTweensOf(this.bannerDismissHint);
      this.bannerShownAt = 0;
      this.bannerRoot = undefined;
      this.bannerDismissHint = undefined;
      this.userPaused = false;
    });

    // Apply the t=0 possession_start from createRun.
    this.applyEvents(this.run.advance(0));
    // Demo starts at level 4–6 — skip the level banner so the attract loop runs.
    if (this.pres.demo && this.run.snapshot().phase === 'banner') {
      this.applyEvents(this.run.dismissBanner(0));
    }
    // First-run tutorial: level 1 has no banner, so do not require banner phase.
    if (this.pres.interactive && !loadTutorialSeen()) {
      this.beginFirstRunTutorial();
    }
    this.syncFromSnapshot(this.run.snapshot());
    this.refreshLedBoard(this.run.snapshot());
  }

  private beginFirstRunTutorial(): void {
    // Hide any level banner under the boards; freeze clock until boards finish.
    this.clearLevelBanner();
    this.gameClock.pause(this.time.now);
    setDribbleGate(true);
    setMusicDucked(true);
    this.tipText?.setVisible(false);
    this.tutorial = createTutorialOverlay(this, {
      finishMode: 'play',
      onDone: () => this.finishFirstRunTutorial(),
    });
  }

  private finishFirstRunTutorial(): void {
    saveTutorialSeen(true);
    this.tutorial?.destroy();
    this.tutorial = undefined;
    playSfx(SfxId.UiClick);
    if (this.run.snapshot().phase === 'banner') {
      this.dismissLevelBanner();
    } else {
      this.gameClock.resume(this.time.now);
      setMusicDucked(false);
      setDribbleGate(false);
    }
  }

  update(_time: number, delta: number): void {
    this.revealBannerHint(performance.now());
    const realNow = this.time.now;
    this.maybeStartRestartDim(realNow);
    this.arena?.led.update(delta);
    this.trackDemoFps(delta);

    if (this.slowMoUntilReal > 0 && realNow >= this.slowMoUntilReal) {
      this.clearSlowMo();
    }

    if (this.tutorial) {
      this.gameClock.hold(realNow);
      const held = this.run.snapshot();
      this.actors?.sync(held, this.gameClock.now(realNow));
      this.debugHud?.update(this);
      this.refreshHud(held);
      return;
    }

    if (this.demoFrozen || this.frozenVisual) {
      this.gameClock.hold(realNow);
      const held = this.run.snapshot();
      this.actors?.sync(held, this.gameClock.now(realNow));
      this.syncOpenMarker(held);
      this.debugHud?.update(this);
      this.refreshHud(held);
      this.reportLabelOverlaps(held);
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
    this.reportLabelOverlaps(snap);
    this.maybeClockTick(snap);
    this.refreshCrowdBoost(realNow);

    if (this.pres.demo && this.demoDriver) {
      this.demoDriver.update(realNow, snap, now);
    }

    if (this.pres.interactive && snap.gameOver && !this.ended) {
      this.goGameOver();
    }
  }

  private trackDemoFps(delta: number): void {
    if (!this.pres.demo || this.demoFrozen) return;
    const realNow = this.time.now;
    if (this.demoFpsWindowStart <= 0) this.demoFpsWindowStart = realNow;
    this.demoFpsFrames += 1;
    this.demoFpsAccum += delta;
    if (realNow - this.demoFpsWindowStart < DEMO_FPS_WINDOW_MS) return;
    const avgFps =
      this.demoFpsAccum > 0 ? (this.demoFpsFrames * 1000) / this.demoFpsAccum : 60;
    this.demoFpsWindowStart = realNow;
    this.demoFpsFrames = 0;
    this.demoFpsAccum = 0;
    if (avgFps < DEMO_FPS_MIN) {
      this.demoFrozen = true;
      this.demoDriver?.setFrozen(true);
    }
  }

  private refreshLedBoard(snap: RunSnapshot): void {
    if (!this.arena) return;
    // Menu owns showcase text in attract mode — possession_start must not overwrite.
    if (!this.pres.ledOpponentScroll) return;
    this.arena.led.setText(gameLedText(snap.opponent));
  }

  private flashLed(kind: keyof typeof LED_FLASH): void {
    if (!this.arena || prefersReducedMotion()) return;
    this.arena.led.flash(LED_FLASH[kind]);
  }

  private onInput(event: InputEventName, eventRealMs?: number): void {
    if (this.userPaused || this.tutorial) return;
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
          this.tipSuppressed = !this.pres.labels;
          setDribbleGate(false);
          this.actors?.placeOpening(ev.side);
          this.actors?.setMoney(ev.moneyBall);
          this.meter?.hide();
          if (this.pres.meter) this.placeMeter(ev.side);
          // Money Ball badge just appeared — move/hide a hanging result (Etap 7d §5).
          if (ev.moneyBall && this.pres.labels) this.reflowOrHideResultLabel();
          this.refreshTip(this.run.snapshot());
          if (this.pres.interactive) this.finishRestartDim();
          this.refreshLedBoard(this.run.snapshot());
          this.game.events.emit(GameEvent.PossessionStart, ev);
          break;
        case 'money_ball':
          this.game.events.emit(GameEvent.MoneyBall, { first: ev.first });
          this.flashLed('MONEY');
          if (ev.first && this.pres.labels) this.showMoneyBallCaption();
          break;
        case 'shot_start': {
          const snap = this.run.snapshot();
          this.tipSuppressed = true;
          this.tipText?.setVisible(false);
          this.actors?.beginShot();
          this.placeMeter(snap.playerSide);
          this.meter?.start(snap.greenWidth);
          // Meter just appeared — move or hide a lingering result (Etap 6e §2).
          this.reflowOrHideResultLabel();
          this.game.events.emit(GameEvent.ShotStart, {});
          break;
        }
        case 'quality':
          this.actors?.releaseShot();
          if (this.pres.labels) this.showQuality(QUALITY_LABEL[ev.quality]);
          if (ev.quality === 'ideal' && this.pres.meter) {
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
              this.arena?.root,
              (contact) => this.onFlightContact(contact),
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
          this.meter?.hide();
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
          // Drop arms immediately (≤150 ms) — idle pose, not gather (Etap 6d §2).
          this.actors?.dropArmsAfterBlock();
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
            undefined,
            { air: 60, underNet: 59 },
            this.arena?.root,
            (contact) => this.onFlightContact(contact),
          );
          this.game.events.emit(GameEvent.Blocked, ev);
          break;
        }
        case 'crossover':
          this.actors?.slideTo(ev.side);
          this.placeMeter(ev.side);
          this.reflowOrHideResultLabel();
          this.game.events.emit(GameEvent.Crossover, ev);
          break;
        case 'method_read':
          if (this.pres.labels) this.showSignal(ev.text);
          this.demoDriver?.noteMethodRead();
          this.game.events.emit(GameEvent.MethodRead, ev);
          break;
        case 'shot_resolved':
          if (ev.kind === 'layup') {
            if (ev.made) {
              // Captures hand point, then lands (Etap 6d §1).
              this.playLayupThroughNet();
            } else {
              this.actors?.landAfterLayup();
            }
          }
          if (ev.made && (ev.kind === 'swish' || ev.kind === 'layup')) {
            this.boostCrowd();
          }
          if (ev.made && ev.kind === 'swish') this.flashLed('SWISH');
          this.game.events.emit(GameEvent.ShotResolved, ev);
          break;
        case 'possession_end':
          // Dim moves to the end of restart (Etap 6c §2) — no flash on the make.
          setDribbleGate(true);
          if (this.pres.interactive) this.armRestartDim();
          this.game.events.emit(GameEvent.PossessionEnd, ev);
          break;
        case 'shot_clock_low':
          this.game.events.emit(GameEvent.ShotClockLow, {});
          break;
        case 'drive_start': {
          // NABRAŁ SIĘ! clears the moment the drive begins (Etap 6d §7).
          this.hideCourtLabel(this.resultText);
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
          if (this.pres.ankleSlowMo) this.triggerAnkleBreaker();
          this.actors?.triggerFall();
          this.boostCrowd();
          this.flashLed('ANKLE');
          this.game.events.emit(GameEvent.AnkleBreaker, ev);
          break;
        case 'turnover':
          this.actors?.foulContactBounce(this.run.snapshot().defender.side);
          this.game.events.emit(GameEvent.Turnover, ev);
          break;
        case 'result':
          if (this.pres.labels) this.showResult(ev.text);
          break;
        case 'signal':
          if (this.pres.labels) this.showSignal(ev.text);
          break;
        case 'level_banner': {
          if (this.pres.demo) break;
          this.clearLevelBanner();
          const snap = this.run.snapshot();
          // Reset under the dim peak so both players are on the new tip-off spots.
          this.flight?.clear();
          this.flight = undefined;
          this.actors?.placeOpening(snap.playerSide);
          this.actors?.setMoney(snap.moneyBall);
          if (snap.opponent) {
            this.actors?.placeBannerDefender(snap.defender.side, snap.opponent.id);
          }
          this.finishRestartDim();
          const head = ev.defenderLabel
            ? `POZIOM ${ev.level}\nBRONI ${ev.defenderLabel}`
            : `POZIOM ${ev.level}`;
          const label = ev.tip ? `${head}\n${ev.tip}` : head;
          const maxBand = BANNER_MAX_BOTTOM - BANNER_MIN_TOP;
          const gap = 3;
          const padY = 4;
          const size = ev.defenderLabel || ev.tip ? 6 : 12;
          let lineSpacing = 3;
          let text = pixelText(this, 0, 0, label, {
            size,
            tint: tintFor(TEXT_PAIRS.banner.fg),
            origin: [0.5, 0],
            align: 'center',
            maxWidth: GAME_WIDTH - 28,
            lineSpacing,
          });
          const hint = pixelText(this, 0, 0, 'DOTKNIJ, ABY GRAĆ', {
            tint: tintFor(TEXT_PAIRS.bannerHint.fg),
            origin: [0.5, 0],
            align: 'center',
          }).setVisible(false);
          // Shrink line gaps so a 5-line banner still fits under the HUD (Etap 6d §4).
          while (padY * 2 + text.height + gap + hint.height > maxBand && lineSpacing > 0) {
            lineSpacing -= 1;
            text.destroy();
            text = pixelText(this, 0, 0, label, {
              size,
              tint: tintFor(TEXT_PAIRS.banner.fg),
              origin: [0.5, 0],
              align: 'center',
              maxWidth: GAME_WIDTH - 28,
              lineSpacing,
            });
          }
          const inner = text.height + gap + hint.height;
          let bandH = inner + padY * 2;
          if (bandH > maxBand) bandH = maxBand;
          const bandW = GAME_WIDTH - 12;
          const plate = this.add.rectangle(0, bandH / 2, bandW, bandH, hexToNumber(TEXT_PAIRS.banner.bg));
          const topLine = this.add.rectangle(0, 1, bandW, 2, hexToNumber(TEAM.kolory.akcent));
          const bottomLine = this.add.rectangle(0, bandH - 1, bandW, 2, hexToNumber(TEAM.kolory.akcent));
          text.setY(padY);
          hint.setY(Math.min(padY + text.height + gap, bandH - hint.height - 2));
          const bannerTop = Math.max(BANNER_MIN_TOP, BANNER_MAX_BOTTOM - bandH);
          this.bannerRoot = this.add
            .container(GAME_WIDTH / 2, bannerTop, [plate, topLine, bottomLine, text, hint])
            .setDepth(80);
          this.bannerDismissHint = hint;
          this.bannerShownAt = performance.now();
          setDribbleGate(true);
          setMusicDucked(true);
          this.game.events.emit(GameEvent.LevelUp, { level: ev.level, defenderLabel: ev.defenderLabel });
          break;
        }
        case 'life_restored':
          this.hud?.flashLifeRestored(ev.lives);
          this.game.events.emit(GameEvent.LifeRestored, ev);
          break;
        case 'life_lost':
          this.hud?.flashLifeLost(ev.lives);
          this.game.events.emit(GameEvent.LifeLost, ev);
          break;
        case 'record_broken':
          this.boostCrowd();
          this.flashLed('RECORD');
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
    if (this.pres.musicLevel) setMusicGameLevel(snap.level);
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

  /** Arm the end-of-restart dim (75 ms before tip-off). */
  private armRestartDim(): void {
    const half = CONFIG.possessionDimMs / 2;
    this.restartDimAt = this.time.now + CONFIG.possessionRestartMs - half;
  }

  private maybeStartRestartDim(realNow: number): void {
    if (this.restartDimAt <= 0 || realNow < this.restartDimAt) return;
    this.restartDimAt = 0;
    const overlay = this.dimOverlay;
    if (!overlay) return;
    this.tweens.killTweensOf(overlay);
    overlay.setVisible(true).setAlpha(0);
    this.tweens.add({
      targets: overlay,
      alpha: CONFIG.possessionDimPeak,
      duration: CONFIG.possessionDimMs / 2,
    });
  }

  /** Tip-off / banner reset happens at peak — then brighten 75 ms. */
  private finishRestartDim(): void {
    this.restartDimAt = 0;
    const overlay = this.dimOverlay;
    if (!overlay) return;
    this.tweens.killTweensOf(overlay);
    overlay.setVisible(true).setAlpha(CONFIG.possessionDimPeak);
    this.tweens.add({
      targets: overlay,
      alpha: 0,
      duration: CONFIG.possessionDimMs / 2,
      onComplete: () => {
        overlay.setAlpha(0).setVisible(false);
      },
    });
  }

  /** Lay-up make: glide from the hand into the rim, through the net, two bounces. */
  private playLayupThroughNet(): void {
    const snap = this.run.snapshot();
    const texture = snap.moneyBall ? TEX_BALL_MONEY : TEX_BALL;
    // Sample the hand while still in the lay-up frame, then plant the feet.
    const hand = this.actors?.heldBallPoint() ?? {
      x: this.actors?.player.x ?? COURT.hoopX,
      y: (this.actors?.player.y ?? COURT.layupFeetY) - 30,
    };
    this.actors?.releaseHeldBall();
    this.actors?.landAfterLayup();
    this.flight?.clear();
    this.flight = playBallFlight(
      this,
      'layup',
      {
        fromX: hand.x,
        fromY: hand.y,
        hoopX: COURT.hoopX,
        hoopY: COURT.rimY,
        groundFromY: COURT.layupFeetY,
        groundToY: COURT.rimShadowY,
        floorY: COURT.rimShadowY,
      },
      () => {
        // Keep handle so tip-off can clear the landed ball.
      },
      texture,
      () => this.onBallAtRim('swish'),
      { air: 60, underNet: 59 },
      this.arena?.root,
      (contact) => this.onFlightContact(contact),
    );
  }

  private dismissLevelBanner(): void {
    if (this.ended || this.run.snapshot().phase !== 'banner') return;
    playSfx(SfxId.BannerClick);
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
    setMusicDucked(false);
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
    if (!this.tipText) return;
    // Hidden from shootStart until the next possession; no mid-action flicker (Etap 6d §5).
    const show =
      !this.tipSuppressed &&
      !snap.firstMakeDone &&
      snap.level === 1 &&
      (snap.phase === 'idle' || snap.phase === 'busy');
    this.tipText.setVisible(show);
    if (!show) return;
    const size = plateSize(TIP_TEXT);
    const margin = 2;
    const halfW = size.w / 2;
    const prefer = snap.playerSide === 'left' ? COURT.sideRight : COURT.sideLeft;
    const x = Math.min(GAME_WIDTH - margin - halfW, Math.max(margin + halfW, prefer));
    const halfH = size.h / 2;
    const y = Math.min(TIP_Y_MAX - halfH, Math.max(TIP_Y_MIN + halfH, (TIP_Y_MIN + TIP_Y_MAX) / 2));
    this.tipText.root.setPosition(x, y);
  }

  private goGameOver(): void {
    if (!this.pres.interactive) return;
    if (this.ended) return;
    this.ended = true;
    setDribbleGate(true);
    setPitchScale(1);
    this.restartDimAt = 0;
    if (this.dimOverlay) {
      this.tweens.killTweensOf(this.dimOverlay);
      this.dimOverlay.setAlpha(0).setVisible(false);
    }
    const snap = this.run.snapshot();
    const stored = getPlayerRecord(DEFAULT_MODE.id, this.playerId);
    const deviceHighScore = getDeviceHighScore(DEFAULT_MODE.id);
    const update = this.skipRecords
      ? {
          previous: stored,
          next: stored,
          isNewHighScore: false,
          isNewBestLevel: false,
        }
      : updatePlayerRecord(
          DEFAULT_MODE.id,
          this.playerId,
          snap.score,
          snap.level,
          snap.stats.vs,
        );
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
      highScore: update.next.highScore,
      seed: snap.stats.seed,
      modeLabel: DEFAULT_MODE.label,
      playerLabel: playerTag(snap.player) || this.playerId,
      deviceHighScore: this.skipRecords ? deviceHighScore : getDeviceHighScore(DEFAULT_MODE.id),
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
    // Meter replaces OPEN while charging (Etap 6c §1).
    const show =
      snap.defender.active &&
      (snap.phase === 'idle' || snap.phase === 'busy') &&
      isOpen(snap.defender, snap.playerSide);
    this.openMarker.setVisible(show);
    const px = this.actors?.player.x ?? this.sideX(snap.playerSide);
    const py = this.actors?.player.y ?? COURT.playerFeetY;
    this.openMarker.root.setPosition(px, openCenterY(py));
    // Lingering result within <2 px of OPEN → hide immediately.
    if (show) this.hideResultIfTooCloseToOpen();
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
    setPitchScale(0.7);
    this.slowMoUntilReal = this.time.now + CONFIG.ankleBreakerSlowMoMs;
  }

  private clearSlowMo(): void {
    this.slowMoUntilReal = 0;
    this.gameClock.setTimeScale(1);
    this.tweens.timeScale = 1;
    this.anims.globalTimeScale = 1;
    setPitchScale(1);
  }

  private onFlightContact(contact: FlightContact): void {
    if (!this.pres.sfx) return;
    const map: Record<FlightContact['kind'], (typeof AudioContact)[keyof typeof AudioContact]> = {
      rim: AudioContact.Rim,
      board: AudioContact.Board,
      net: AudioContact.Net,
      floor: AudioContact.Floor,
      blockHand: AudioContact.BlockHand,
    };
    emitAudioContact(this.game, { kind: map[contact.kind], hop: contact.hop });
  }

  /** Faster crowd bob for ~1 s after SWISH / ankle / record. */
  private boostCrowd(): void {
    if (prefersReducedMotion()) return;
    const crowd = this.arena?.crowd;
    if (!crowd) return;
    this.crowdBoostUntil = this.time.now + 1000;
    if (this.anims.exists('crowd-bob')) {
      crowd.anims.play('crowd-bob');
      crowd.anims.timeScale = 4;
    }
  }

  private refreshCrowdBoost(realNow: number): void {
    if (this.crowdBoostUntil <= 0) return;
    if (realNow < this.crowdBoostUntil) return;
    this.crowdBoostUntil = 0;
    if (this.arena?.crowd.anims) this.arena.crowd.anims.timeScale = 1;
  }

  /** Tick once per whole second in the last 3 s of the action clock. */
  private maybeClockTick(snap: RunSnapshot): void {
    if (!this.pres.clockTick) return;
    if (snap.phase === 'banner' || snap.phase === 'restart' || snap.phase === 'game_over') return;
    if (snap.clockMs <= 0 || snap.clockMs > CONFIG.clockLowMs) {
      this.lastClockTickSec = -1;
      return;
    }
    const sec = Math.ceil(snap.clockMs / 1000);
    if (sec === this.lastClockTickSec) return;
    this.lastClockTickSec = sec;
    playSfx(SfxId.ClockTick);
  }

  private showQuality(message: string): void {
    this.flashLabel(this.qualityText, message, 140, 130, undefined, undefined, resultHoldMs(message));
  }

  /** First Money Ball in a game — caption via labelLayout (Etap 7d §1). */
  private showMoneyBallCaption(): void {
    const size = plateSize(MONEY_BALL_CAPTION);
    const cy = pickLabelCenterY(size, this.courtObstacles({ moneyBadge: true }));
    this.flashLabel(
      this.resultText,
      MONEY_BALL_CAPTION,
      cy,
      cy - 8,
      undefined,
      tintFor(TEXT_PAIRS.hud.fg),
      MONEY_BALL_CAPTION_MS,
    );
  }

  private showResult(message: string): void {
    this.tipText?.setVisible(false);
    // Result score plate replaces the release-quality flash (e.g. IDEALNIE).
    this.hideCourtLabel(this.qualityText);
    const pudlo = /PUD/i.test(message);
    const size = plateSize(message);
    const cy = pickLabelCenterY(size, this.courtObstacles());
    this.flashLabel(
      this.resultText,
      message,
      cy,
      cy - 8,
      () => this.refreshTip(this.run.snapshot()),
      pudlo ? tintFor(TEAM.gra.napisPudlo) : tintFor(TEXT_PAIRS.hud.fg),
      resultHoldMs(message),
    );
  }

  private showSignal(message: string): void {
    const size = plateSize(message);
    const cy = pickLabelCenterY(size, this.courtObstacles());
    this.flashLabel(this.resultText, message, cy, cy - 8, undefined, undefined, resultHoldMs(message));
  }

  /** Hide a court plate immediately (e.g. NABRAŁ SIĘ! when the drive starts). */
  private hideCourtLabel(plate: PixelPlate | undefined): void {
    if (!plate) return;
    this.tweens.killTweensOf(plate.root);
    plate.root.setAlpha(1);
    plate.root.setScale(1);
    plate.setVisible(false);
  }

  /**
   * HUD / attacker / defender / ball / OPEN / meter / MONEY BALL badge AABBs
   * for court-label band picking (Etap 6d §6 / 6e / 7d: ≥2 px).
   */
  private courtObstacles(opts?: { moneyBadge?: boolean }): Rect[] {
    const out: Rect[] = [hudObstacleRect(GAME_WIDTH, HUD_BAND_H)];
    if (opts?.moneyBadge || this.moneyBadgeActive()) {
      out.push(moneyBadgeObstacleRect());
    }
    if (!this.actors) return out;
    const p = this.actors.player;
    out.push({
      x: p.x - p.displayWidth / 2,
      y: p.y - p.displayHeight,
      w: p.displayWidth,
      h: p.displayHeight,
    });
    if (this.actors.defender.visible) {
      const d = this.actors.defender;
      out.push({
        x: d.x - d.displayWidth / 2,
        y: d.y - d.displayHeight,
        w: d.displayWidth,
        h: d.displayHeight,
      });
    }
    const held = this.actors.heldBallPoint();
    if (held) {
      out.push({ x: held.x - 3, y: held.y - 3, w: 6, h: 6 });
    } else {
      out.push({
        x: p.x - 3,
        y: p.y - 20,
        w: 6,
        h: 6,
      });
    }
    if (this.openMarker?.isVisible()) out.push(this.openMarker.getBounds());
    if (this.meter?.isVisible()) out.push(this.meter.getBounds());
    return out;
  }

  /** Same visibility rule as Hud: badge during live Money Ball possessions. */
  private moneyBadgeActive(): boolean {
    const snap = this.run.snapshot();
    return snap.moneyBall && snap.phase !== 'restart' && snap.phase !== 'banner';
  }

  /** Hide a lingering result the moment it sits within <2 px of OPEN. */
  private hideResultIfTooCloseToOpen(): void {
    const plate = this.resultText;
    if (!plate?.isVisible() || !this.openMarker?.isVisible()) return;
    if (rectsTooClose(plate.getBounds(), this.openMarker.getBounds(), LABEL_CLEARANCE_PX)) {
      this.hideCourtLabel(plate);
    }
  }

  /**
   * If a result plate is still up and now crowds the shot meter or MONEY BALL
   * badge, move it to a free band or hide it. OPEN proximity always hides
   * (see hideResultIfTooCloseToOpen).
   */
  private reflowOrHideResultLabel(): void {
    const plate = this.resultText;
    if (!plate?.isVisible()) return;
    this.hideResultIfTooCloseToOpen();
    if (!plate.isVisible()) return;

    const crowding: Rect[] = [];
    if (this.meter?.isVisible()) crowding.push(this.meter.getBounds());
    if (this.moneyBadgeActive()) crowding.push(moneyBadgeObstacleRect());
    if (crowding.length === 0) return;

    const bounds = plate.getBounds();
    const decision = reflowOrHideResultCenterY(bounds, crowding, this.courtObstacles());
    if (decision.action === 'keep') return;
    if (decision.action === 'hide') {
      this.hideCourtLabel(plate);
      return;
    }
    const cy = decision.cy;
    // Re-home on the free band and finish the fade from there.
    this.tweens.killTweensOf(plate.root);
    plate.root.setY(cy);
    plate.root.setScale(1);
    plate.root.setAlpha(1);
    this.tweens.add({
      targets: plate.root,
      y: cy - 8,
      alpha: 0,
      duration: 280,
      delay: 500,
      onComplete: () => {
        plate.root.setY(cy);
        plate.root.setScale(1);
        plate.setVisible(false);
      },
    });
  }

  /** Shake only the court layer — HUD and buttons stay still. */
  private shakeCourt(): void {
    if (!this.pres.shake) return;
    if (prefersReducedMotion()) return;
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
    holdMs = 800,
  ): void {
    if (!plate) return;
    this.tweens.killTweensOf(plate.root);
    plate.setText(message);
    if (tint !== undefined) plate.setTint(tint);
    plate.setVisible(true);
    // Hop in from slightly below, then fade while drifting up (Etap 7).
    plate.root.setY(startY + 6);
    plate.root.setAlpha(1);
    plate.root.setScale(1);
    const fade = Math.min(280, holdMs * 0.35);
    const hopMs = 110;
    const hold = Math.max(0, holdMs - fade - hopMs);
    this.tweens.add({
      targets: plate.root,
      y: startY - 4,
      scale: 1.12,
      duration: hopMs,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: plate.root,
          y: endY,
          scale: 1,
          alpha: 0,
          duration: fade,
          delay: hold,
          ease: 'Quad.easeIn',
          onComplete: () => {
            plate.root.setY(startY);
            plate.root.setScale(1);
            plate.setVisible(false);
            onDone?.();
          },
        });
      },
    });
  }

  /** Debug: report result / tip / quality overlaps with actors or each other. */
  private reportLabelOverlaps(snap: RunSnapshot): void {
    if (!isDebugEnabled() || !this.debugHud) return;
    const labels: { name: string; plate: PixelPlate }[] = [];
    if (this.resultText?.isVisible()) labels.push({ name: 'result', plate: this.resultText });
    if (this.qualityText?.isVisible()) labels.push({ name: 'quality', plate: this.qualityText });
    if (this.tipText?.isVisible()) labels.push({ name: 'tip', plate: this.tipText });
    if (labels.length === 0) {
      this.debugHud.setOverlapNote('');
      return;
    }

    const actors: Rect[] = [];
    if (this.actors) {
      const p = this.actors.player;
      actors.push({
        x: p.x - p.displayWidth / 2,
        y: p.y - p.displayHeight,
        w: p.displayWidth,
        h: p.displayHeight,
      });
      if (this.actors.defender.visible) {
        const d = this.actors.defender;
        actors.push({
          x: d.x - d.displayWidth / 2,
          y: d.y - d.displayHeight,
          w: d.displayWidth,
          h: d.displayHeight,
        });
      }
    }
    // Approximate held / flight ball as a 6×6 at the actor ball or hoop.
    const ballApprox: Rect = {
      x: (this.actors?.player.x ?? this.sideX(snap.playerSide)) - 3,
      y: (this.actors?.player.y ?? COURT.playerFeetY) - 20,
      w: 6,
      h: 6,
    };

    const hits: string[] = [];
    for (let i = 0; i < labels.length; i += 1) {
      const a = labels[i]!;
      const ar = a.plate.getBounds();
      for (const actor of actors) {
        if (rectsOverlap(ar, actor)) hits.push(`${a.name}↔actor`);
      }
      if (rectsOverlap(ar, ballApprox)) hits.push(`${a.name}↔ball`);
      for (let j = i + 1; j < labels.length; j += 1) {
        const b = labels[j]!;
        if (rectsOverlap(ar, b.plate.getBounds())) hits.push(`${a.name}↔${b.name}`);
      }
    }
    this.debugHud.setOverlapNote(hits.length ? `ov:${hits.join(',')}` : '');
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
