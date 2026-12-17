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
  root: Phaser.GameObjects.Container;
  net: Phaser.GameObjects.Sprite;
};

/**
 * Static court: floor, crowd, flattened mark, backboard, rim and net.
 * People and the ball are added by CourtActors into the same root when shaking.
 */
export function drawArena(scene: Phaser.Scene): Arena {
  const root = scene.add.container(0, 0).setDepth(0);

  const floor = scene.add.image(0, 0, TEX_COURT).setOrigin(0, 0);
  // Crowd sits below the HUD band so the two HUD rows stay readable.
  const crowd = scene.add.sprite(0, 22, TEX_CROWD, 0).setOrigin(0, 0);
  if (scene.anims.exists('crowd-bob')) crowd.play('crowd-bob');

  const kids: Phaser.GameObjects.GameObject[] = [floor, crowd];

  if (scene.textures.exists(TEX_MARK)) {
    kids.push(scene.add.image(COURT.hoopX, COURT.markY, TEX_MARK).setAlpha(0.4));
  }

  kids.push(scene.add.image(COURT.hoopX, COURT.rimShadowY, TEX_RIM_SHADOW));
  const boardBottom = COURT.baselineY;
  kids.push(scene.add.image(COURT.hoopX, boardBottom, TEX_BOARD).setOrigin(0.5, 1));
  kids.push(scene.add.image(COURT.hoopX, boardBottom - 15, TEX_ZNAK));
  if (scene.textures.exists('px-rim-handle')) {
    kids.push(scene.add.image(COURT.hoopX, COURT.rimY - 3, 'px-rim-handle'));
  }
  kids.push(scene.add.image(COURT.hoopX, COURT.rimY, TEX_RIM));
  const net = scene.add.sprite(COURT.hoopX, COURT.netY, TEX_NET, 0).setOrigin(0.5, 0);
  kids.push(net);

  root.add(kids);
  // Depth inside the container still orders draw calls among court props.
  floor.setDepth(0);
  crowd.setDepth(1);
  net.setDepth(8);
  return { root, net };
}
