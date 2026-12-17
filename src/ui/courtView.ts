import Phaser from 'phaser';
import { COURT } from '../gfx/court';
import {
  TEX_BOARD,
  TEX_COURT,
  TEX_CROWD,
  TEX_MARK,
  TEX_NET,
  TEX_RIM,
  TEX_RIM_SHADOW,
} from '../gfx/install';
import { TEX_ZNAK } from '../scenes/BootScene';

export type Arena = {
  net: Phaser.GameObjects.Sprite;
};

/**
 * Static court: floor, crowd, flattened mark, backboard, rim and net.
 * People and the ball are added by CourtActors.
 */
export function drawArena(scene: Phaser.Scene): Arena {
  scene.add.image(0, 0, TEX_COURT).setOrigin(0, 0).setDepth(0);
  const crowd = scene.add.sprite(0, 16, TEX_CROWD, 0).setOrigin(0, 0).setDepth(1);
  if (scene.anims.exists('crowd-bob')) crowd.play('crowd-bob');

  if (scene.textures.exists(TEX_MARK)) {
    scene.add.image(COURT.hoopX, COURT.markY, TEX_MARK).setAlpha(0.4).setDepth(2);
  }

  scene.add.image(COURT.hoopX, COURT.rimShadowY, TEX_RIM_SHADOW).setDepth(3);
  const boardBottom = COURT.baselineY;
  scene.add.image(COURT.hoopX, boardBottom, TEX_BOARD).setOrigin(0.5, 1).setDepth(5);
  scene.add.image(COURT.hoopX, boardBottom - 15, TEX_ZNAK).setDepth(6);
  scene.add.image(COURT.hoopX, COURT.rimY, TEX_RIM).setDepth(7);
  const net = scene.add.sprite(COURT.hoopX, COURT.netY, TEX_NET, 0).setOrigin(0.5, 0).setDepth(8);
  return { net };
}
