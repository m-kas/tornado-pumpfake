import Phaser from 'phaser';
import { CONFIG, COURT_HEIGHT, GAME_WIDTH, levelConfig } from '../config';
import { TEAM, hexToNumber } from '../data/team';
import { GameEvent } from '../logic/events';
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

type Side = 'left' | 'right';
type Phase = 'idle' | 'charging' | 'resolving' | 'banner';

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

export class GameScene extends Phaser.Scene {
  private inputController?: GameInput;
  private debugHud?: DebugHud;
  private hud?: Hud;
  private meter?: ShotMeter;
  private rng!: Rng;

  private playerSide: Side = 'left';
  private playerRect?: Phaser.GameObjects.Rectangle;
  private defenderRect?: Phaser.GameObjects.Rectangle;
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

  constructor() {
    super('Game');
  }

  create(): void {
    this.rng = createRng(seedFromUrl());
    this.drawCourt();
    this.drawActors();

    this.hud = new Hud(this);
    this.meter = new ShotMeter(this);

    const buttons = createActionButtons(this);
    this.inputController = new GameInput(this, buttons, (event) => this.onInput(event));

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
    });

    this.startPossession();
  }

  update(_time: number, delta: number): void {
    this.debugHud?.update(this);
    if (this.frozen) {
      this.refreshHud();
      return;
    }

    if (this.phase === 'charging' && this.charging) {
      const fill = this.currentFill();
      this.meter?.setFill(fill);
      if (fill >= 1) {
        if (this.fullAt === null) this.fullAt = this.time.now;
        if (this.time.now - this.fullAt >= CONFIG.fullMeterHoldMs) {
          this.finishShot(1);
          return;
        }
      }
    }

    if (!this.awaitingRestart && (this.phase === 'idle' || this.phase === 'charging')) {
      this.clockMs = Math.max(0, this.clockMs - delta);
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

    // Level 1: no defender — keep a faint ghost so the court still reads.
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
    this.clockMs = levelConfig(this.level).actionClockMs;
    this.clockLowEmitted = false;
    this.fullAt = null;
    this.meter?.hide();
    this.playerSide = this.rng.chance(0.5) ? 'left' : 'right';
    this.playerRect?.setPosition(this.sideX(this.playerSide), 160);
    this.defenderRect?.setPosition(this.sideX(this.playerSide), 90);
    this.meter?.setPosition(this.sideX(this.playerSide), 138);
    this.tipText?.setVisible(!this.firstMakeDone);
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
    this.phase = 'resolving';
    this.meter?.hide();
    this.game.events.emit(GameEvent.PossessionEnd, { reason });
    this.restartTimer = this.time.delayedCall(200, () => {
      this.restartTimer = undefined;
      this.startPossession();
    });
  }

  private onClockExpired(): void {
    if (this.awaitingRestart || this.phase === 'resolving' || this.phase === 'banner') return;
    if (this.phase === 'charging') {
      this.finishShot(this.currentFill());
      return;
    }
    this.showResult('CZAS!');
    // Level 1: mistakes do not cost lives.
    this.streak = 0;
    this.armRestart('clock');
  }

  private onInput(event: InputEventName): void {
    this.debugHud?.noteInput(event);

    if (this.awaitingRestart || this.phase === 'resolving' || this.phase === 'banner') return;

    if (event === 'crossover' && this.phase === 'idle') {
      this.playerSide = this.playerSide === 'left' ? 'right' : 'left';
      const x = this.sideX(this.playerSide);
      this.playerRect?.setX(x);
      this.defenderRect?.setPosition(x, 90);
      this.meter?.setPosition(x, 138);
      return;
    }

    if (event === 'fake') {
      return;
    }

    if (event === 'drive' && this.phase === 'idle') {
      this.doDrive();
      return;
    }

    if (event === 'shootStart' && this.phase === 'idle') {
      this.phase = 'charging';
      this.charging = true;
      this.shootStartedAt = this.time.now;
      this.fullAt = null;
      this.meter?.start(levelConfig(this.level).greenWidth);
      this.game.events.emit(GameEvent.ShotStart, {});
      return;
    }

    if (event === 'shootRelease' && this.charging) {
      this.finishShot(this.currentFill());
    }
  }

  private currentFill(): number {
    return meterFromTimestamps(this.shootStartedAt, this.time.now, CONFIG.shotMeterMs);
  }

  private finishShot(meter: number): void {
    if (this.phase !== 'charging') return;
    this.charging = false;
    this.fullAt = null;
    this.phase = 'resolving';
    const result = resolveShot({ meter, greenWidth: levelConfig(this.level).greenWidth }, this.rng);
    this.game.events.emit(GameEvent.ShotReleased, { meter, quality: result.quality });
    this.game.events.emit(GameEvent.ShotResolved, result);

    this.showQuality(QUALITY_LABEL[result.quality]);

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
      const mult = streakMultiplier(this.streak + 1);
      const gained = result.points * mult;
      this.score += gained;
      this.streak += 1;
      this.makes += 1;
      this.firstMakeDone = true;
      this.tipText?.setVisible(false);
      this.showResult(`${KIND_LABEL[result.kind]}\n+${gained}`);

      if (this.makes >= CONFIG.makesToLevelUp && this.level === 1) {
        this.showLevelBanner();
        return;
      }
    } else {
      this.streak = 0;
      this.showResult(KIND_LABEL[result.kind]);
      // Level 1: no life loss.
    }

    this.armRestart(result.made ? 'make' : 'miss');
  }

  private doDrive(): void {
    this.phase = 'resolving';
    const result = resolveLayup(this.rng);
    this.game.events.emit(GameEvent.ShotResolved, { kind: 'layup', ...result });

    if (result.made) {
      const mult = streakMultiplier(this.streak + 1);
      const gained = result.points * mult;
      this.score += gained;
      this.streak += 1;
      this.makes += 1;
      this.firstMakeDone = true;
      this.tipText?.setVisible(false);
      this.showResult(`LAYUP\n+${gained}`);

      if (this.makes >= CONFIG.makesToLevelUp && this.level === 1) {
        this.showLevelBanner();
        return;
      }
    } else {
      this.streak = 0;
      this.showResult('PUDŁO');
    }

    this.armRestart(result.made ? 'layup' : 'layup_miss');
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

  /** Quality feedback sits above the meter on release. */
  private showQuality(message: string): void {
    this.flashLabel(this.qualityText, message, 122, 112);
  }

  /** Kind + points appear near the hoop when the ball arrives. */
  private showResult(message: string): void {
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
