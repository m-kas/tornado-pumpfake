import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config';
import { BootScene } from './scenes/BootScene';
import { GameOverScene } from './scenes/GameOverScene';
import { GameScene } from './scenes/GameScene';
import { MenuScene } from './scenes/MenuScene';

const parent = document.getElementById('game-container');
if (!parent) {
  throw new Error('Missing #game-container');
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent,
  backgroundColor: '#111111',
  disableContextMenu: true,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
  },
  render: {
    pixelArt: true,
    antialias: false,
  },
  input: {
    activePointers: 4,
  },
  scene: [BootScene, MenuScene, GameScene, GameOverScene],
});
