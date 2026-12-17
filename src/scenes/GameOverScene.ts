import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(): void {
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x111827);

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT * 0.36, 'GAME OVER', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#f8fafc',
      })
      .setOrigin(0.5);

    const again = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT * 0.55, 'Zagraj jeszcze raz', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#fbbf24',
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    const goMenu = () => {
      this.scene.start('Menu');
    };

    again.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, goMenu);
    this.input.keyboard?.once('keydown-ENTER', goMenu);
    this.input.keyboard?.once('keydown-SPACE', goMenu);
  }
}
