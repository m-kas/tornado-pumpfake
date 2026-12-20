/**
 * Pause overlay (Etap 8c polish): ~75% dim, status line, GRAJ DALEJ / JAK GRAĆ / ZAKOŃCZ GRĘ.
 */

import Phaser from 'phaser';
import { playSfx } from '../audio/engine';
import { setMusicDucked } from '../audio/music';
import { SfxId } from '../audio/sfx';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { pixelText, tintFor } from '../gfx/pixelText';
import { attachMuteButton } from '../ui/muteButton';
import { OVERLAY_DIM_ALPHA, addPrimaryButton, addSecondaryButton } from '../ui/overlayStyle';
import {
  PAUSE_CONFIRM_MS,
  PAUSE_END,
  PAUSE_END_CONFIRM,
  PAUSE_HOW,
  PAUSE_RESUME,
  PAUSE_TITLE,
  PAUSE_TITLE_SIZE,
  formatPauseDefender,
  formatPauseStatus,
  pauseDefenderY,
  pauseEndButton,
  pauseHowButton,
  pausePrimaryButton,
  pauseStatusY,
  pauseTitleTop,
} from '../ui/pauseLayout';
import { createTutorialOverlay, type TutorialOverlay } from '../ui/tutorial';
import type { GameScene } from './GameScene';

export class PauseScene extends Phaser.Scene {
  private tutorial?: TutorialOverlay;
  private endArmedUntil = 0;
  private endLabel?: Phaser.GameObjects.BitmapText;
  private level = 1;
  private score = 0;
  private defenderTag: string | null = null;

  constructor() {
    super('Pause');
  }

  init(data?: { level?: number; score?: number; defenderTag?: string | null }): void {
    this.level = data?.level ?? 1;
    this.score = data?.score ?? 0;
    this.defenderTag = data?.defenderTag ?? null;
    this.endArmedUntil = 0;
    this.tutorial = undefined;
  }

  create(): void {
    setMusicDucked(true);

    this.add
      .rectangle(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2,
        GAME_WIDTH,
        GAME_HEIGHT,
        hexToNumber(TEAM.kolory.ciemny),
      )
      .setAlpha(OVERLAY_DIM_ALPHA)
      .setDepth(1);

    pixelText(this, GAME_WIDTH / 2, pauseTitleTop(), PAUSE_TITLE, {
      size: PAUSE_TITLE_SIZE,
      origin: [0.5, 0],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hud.fg),
      depth: 2,
    });

    pixelText(this, GAME_WIDTH / 2, pauseStatusY(), formatPauseStatus(this.level, this.score), {
      origin: [0.5, 0],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hudMuted.fg),
      depth: 2,
    });

    pixelText(this, GAME_WIDTH / 2, pauseDefenderY(), formatPauseDefender(this.level, this.defenderTag), {
      origin: [0.5, 0],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hud.fg),
      depth: 2,
    });

    attachMuteButton(this, 8, { captions: true });

    const primary = pausePrimaryButton();
    addPrimaryButton(
      this,
      primary.x,
      primary.y,
      primary.w,
      primary.h,
      PAUSE_RESUME,
      () => this.resumeGame(),
      { depth: 2 },
    );

    const how = pauseHowButton(primary.y);
    addSecondaryButton(
      this,
      how.x,
      how.y,
      how.w,
      how.h,
      PAUSE_HOW,
      () => this.openTutorial(),
      { depth: 2 },
    );

    const end = pauseEndButton(how.y);
    const endBtn = addSecondaryButton(
      this,
      end.x,
      end.y,
      end.w,
      end.h,
      PAUSE_END,
      () => this.onEndTap(),
      { depth: 2, fontSize: 6 },
    );
    this.endLabel = endBtn.text;

    const keyboard = this.input.keyboard;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || this.tutorial) return;
      if (event.code === 'Escape' || event.code === 'KeyP' || event.code === 'Enter' || event.code === 'Space') {
        this.resumeGame();
      }
    };
    keyboard?.on('keydown', onKey);

    const onPointer = (pointer: Phaser.Input.Pointer) => {
      if (this.tutorial && !this.tutorial.isSkipHit(pointer.x, pointer.y)) {
        this.tutorial.advance();
      }
    };
    this.input.on(Phaser.Input.Events.POINTER_UP, onPointer);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard?.off('keydown', onKey);
      this.input.off(Phaser.Input.Events.POINTER_UP, onPointer);
      this.tutorial?.destroy();
      this.tutorial = undefined;
    });
  }

  private openTutorial(): void {
    if (this.tutorial) return;
    playSfx(SfxId.UiClick);
    this.tutorial = createTutorialOverlay(this, {
      finishMode: 'close',
      onDone: () => {
        this.tutorial?.destroy();
        this.tutorial = undefined;
        playSfx(SfxId.UiClick);
      },
    });
  }

  private onEndTap(): void {
    const now = this.time.now;
    if (now <= this.endArmedUntil && this.endLabel) {
      playSfx(SfxId.UiClick);
      this.endGame();
      return;
    }
    playSfx(SfxId.UiClick);
    this.endArmedUntil = now + PAUSE_CONFIRM_MS;
    this.endLabel?.setText(PAUSE_END_CONFIRM);
    this.time.delayedCall(PAUSE_CONFIRM_MS, () => {
      if (this.time.now >= this.endArmedUntil - 16) {
        this.endLabel?.setText(PAUSE_END);
        this.endArmedUntil = 0;
      }
    });
  }

  private gameScene(): GameScene {
    return this.scene.get('Game') as GameScene;
  }

  private resumeGame(): void {
    if (this.tutorial) return;
    playSfx(SfxId.UiClick);
    const game = this.gameScene();
    this.scene.stop();
    game.resumeFromPause?.();
  }

  private endGame(): void {
    const game = this.gameScene();
    this.scene.stop();
    game.endFromPause?.();
  }
}
