import Phaser from 'phaser';
import { installAudioBus } from './audio/bus';
import { GAME_HEIGHT, GAME_WIDTH } from './config';
import { TEAM } from './data/team';
import { guardBitmapTextScales } from './ui/debug';
import { BootScene } from './scenes/BootScene';
import { GameOverScene } from './scenes/GameOverScene';
import { GameScene } from './scenes/GameScene';
import { MenuScene } from './scenes/MenuScene';
import { PaletteScene } from './scenes/PaletteScene';
import { PauseScene } from './scenes/PauseScene';
import { SelectScene } from './scenes/SelectScene';
import { SfxScene } from './scenes/SfxScene';

const parent = document.getElementById('game-container');
if (!parent) {
  throw new Error('Missing #game-container');
}

// Letterbox / page chrome follow team dark (no hardcoded hex in CSS).
document.documentElement.style.backgroundColor = TEAM.kolory.ciemny;
document.body.style.backgroundColor = TEAM.kolory.ciemny;
const theme = document.querySelector('meta[name="theme-color"]');
if (theme) theme.setAttribute('content', TEAM.kolory.ciemny);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent,
  backgroundColor: TEAM.kolory.ciemny,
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
  scene: [
    BootScene,
    MenuScene,
    SelectScene,
    GameScene,
    PauseScene,
    GameOverScene,
    PaletteScene,
    SfxScene,
  ],
});

installAudioBus(game);
game.events.on(Phaser.Core.Events.POST_STEP, () => {
  guardBitmapTextScales(game);
});
