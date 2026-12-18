/**
 * Pause overlay (Etap 8c): dimmed court, GRAJ DALEJ / ZAKOŃCZ, mute icons.
 */

import Phaser from 'phaser';
import { playSfx } from '../audio/engine';
import { setMusicDucked } from '../audio/music';
import { SfxId } from '../audio/sfx';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { FONT_DARK } from '../gfx/install';
import { pixelText, tintFor } from '../gfx/pixelText';
import { attachMuteButton } from '../ui/muteButton';
import type { GameScene } from './GameScene';

export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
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
      .setAlpha(0.72)
      .setDepth(1);

    pixelText(this, GAME_WIDTH / 2, 72, 'PAUZA', {
      size: 18,
      origin: [0.5, 0.5],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hud.fg),
      depth: 2,
    });

    attachMuteButton(this, 8);

    const btnW = 100;
    const btnH = 28;
    const cx = GAME_WIDTH / 2;

    addPauseButton(
      this,
      cx,
      140,
      btnW,
      btnH,
      'GRAJ DALEJ',
      TEXT_PAIRS.accentButton.bg,
      TEXT_PAIRS.accentButton.fg,
      () => this.resumeGame(),
    );
    addPauseButton(
      this,
      cx,
      178,
      btnW,
      btnH,
      'ZAKOŃCZ',
      TEXT_PAIRS.lightButton.bg,
      TEXT_PAIRS.lightButton.fg,
      () => this.endGame(),
    );

    const keyboard = this.input.keyboard;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code === 'Escape' || event.code === 'KeyP' || event.code === 'Enter' || event.code === 'Space') {
        this.resumeGame();
      }
    };
    keyboard?.on('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard?.off('keydown', onKey);
    });
  }

  private gameScene(): GameScene {
    return this.scene.get('Game') as GameScene;
  }

  private resumeGame(): void {
    playSfx(SfxId.UiClick);
    const game = this.gameScene();
    this.scene.stop();
    game.resumeFromPause?.();
  }

  private endGame(): void {
    playSfx(SfxId.UiClick);
    const game = this.gameScene();
    this.scene.stop();
    game.endFromPause?.();
  }
}

function addPauseButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  fill: string,
  ink: string,
  onUp: () => void,
): void {
  const rect = scene.add
    .rectangle(x, y, width, height, hexToNumber(fill))
    .setDepth(2)
    .setInteractive({ useHandCursor: true });
  const onLight = ink === TEXT_PAIRS.lightButton.fg;
  pixelText(scene, x, y, label, {
    origin: [0.5, 0.5],
    align: 'center',
    font: onLight ? FONT_DARK : undefined,
    tint: onLight ? undefined : tintFor(ink),
    depth: 3,
  });
  rect.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onUp);
}
