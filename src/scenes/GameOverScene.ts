import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEAM, hexToNumber } from '../data/team';

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(): void {
    this.add.rectangle(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      GAME_WIDTH,
      GAME_HEIGHT,
      hexToNumber(TEAM.kolory.ciemny),
    );

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT * 0.36, 'GAME OVER', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: TEAM.kolory.jasny,
      })
      .setOrigin(0.5);

    const again = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT * 0.55, 'Zagraj jeszcze raz', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: TEAM.kolory.akcent,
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
