import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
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

    this.add.image(GAME_WIDTH / 2, 56, TEX_LOGO).setDisplaySize(64, 64);

    this.add
      .text(GAME_WIDTH / 2, 118, 'TORNADO\nPUMPFAKE', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: TEXT_PAIRS.hud.fg,
        align: 'center',
        lineSpacing: 4,
      })
      .setOrigin(0.5);

    const prompt = this.add
      .text(GAME_WIDTH / 2, 210, 'Dotknij, aby zagrać', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: TEXT_PAIRS.hudMuted.fg,
        align: 'center',
      })
      .setOrigin(0.5);

    this.tweens.add({
      targets: prompt,
      alpha: 0.35,
      duration: 700,
      yoyo: true,
      repeat: -1,
    });

    const start = () => {
      this.scene.start('Select');
    };

    this.input.once(Phaser.Input.Events.POINTER_UP, start);

    const keyboard = this.input.keyboard;
    if (keyboard) {
      const onKey = (event: KeyboardEvent) => {
        if (event.code === 'Enter' || event.code === 'Space') {
          keyboard.off('keydown', onKey);
          start();
        }
      };
      keyboard.on('keydown', onKey);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        keyboard.off('keydown', onKey);
      });
    }
  }
}
