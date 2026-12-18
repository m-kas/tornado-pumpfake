import Phaser from 'phaser';
import { unlockAudio } from '../audio/mute';
import { resumeAudioIfNeeded } from '../audio/engine';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { pixelText, tintFor } from '../gfx/pixelText';
import { attachMuteButton, isAudioControlHit } from '../ui/muteButton';
import { TEX_LOGO } from './BootScene';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create(): void {
    this.add.rectangle(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      GAME_WIDTH,
      GAME_HEIGHT,
      hexToNumber(TEAM.kolory.ciemny),
    );

    this.add.image(GAME_WIDTH / 2, 56, TEX_LOGO);

    pixelText(this, GAME_WIDTH / 2, 118, 'TORNADO\nPUMPFAKE', {
      lineSpacing: 3,
      size: 12,
      origin: [0.5, 0.5],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hud.fg),
    });

    const prompt = pixelText(this, GAME_WIDTH / 2, 210, 'Dotknij, aby zagrać', {
      origin: [0.5, 0.5],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hudMuted.fg),
    });

    this.tweens.add({
      targets: prompt,
      alpha: 0.35,
      duration: 700,
      yoyo: true,
      repeat: -1,
    });

    attachMuteButton(this);

    let starting = false;
    const start = () => {
      if (starting) return;
      starting = true;
      void unlockAudio().then(() => {
        this.scene.start('Select');
      });
    };

    // Any MENU touch unlocks AudioContext; mute-button hits stay on this scene.
    const onPointerUp = (pointer: Phaser.Input.Pointer) => {
      void unlockAudio().then(() => resumeAudioIfNeeded());
      if (isAudioControlHit(pointer.x, pointer.y)) return;
      this.input.off(Phaser.Input.Events.POINTER_UP, onPointerUp);
      start();
    };
    this.input.on(Phaser.Input.Events.POINTER_UP, onPointerUp);

    const keyboard = this.input.keyboard;
    if (keyboard) {
      const onKey = (event: KeyboardEvent) => {
        if (event.code === 'Enter' || event.code === 'Space') {
          keyboard.off('keydown', onKey);
          this.input.off(Phaser.Input.Events.POINTER_UP, onPointerUp);
          start();
        }
      };
      keyboard.on('keydown', onKey);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        keyboard.off('keydown', onKey);
        this.input.off(Phaser.Input.Events.POINTER_UP, onPointerUp);
      });
    }
  }
}
