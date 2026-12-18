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
import { HUD_BAND_H } from './hud';
import { createLedBoard, type LedBoard } from './ledBoard';

export type Arena = {
  root: Phaser.GameObjects.Container;
  crowd: Phaser.GameObjects.Sprite;
  net: Phaser.GameObjects.Sprite;
  /** Front net lip above the flying ball when it drops through the rim. */
  netFront: Phaser.GameObjects.Sprite;
  /** Sideline LED marquee (behind the backboard). */
  led: LedBoard;
};

/**
 * Static court: floor, crowd, flattened mark, backboard, rim and net.
 * People and the ball are added by CourtActors into the same root when shaking.
 */
export function drawArena(scene: Phaser.Scene): Arena {
  const root = scene.add.container(0, 0).setDepth(0);

  const floor = scene.add.image(0, 0, TEX_COURT).setOrigin(0, 0);
  // Crowd sits under the HUD and fully above the boards.
  const crowd = scene.add.sprite(0, HUD_BAND_H, TEX_CROWD, 0).setOrigin(0, 0);
  if (scene.anims.exists('crowd-bob')) crowd.play('crowd-bob');

  const kids: Phaser.GameObjects.GameObject[] = [floor, crowd];

  // LED between floor/crowd and backboard so the hoop board sits in front.
  const led = createLedBoard(scene);
  kids.push(led.root);

  if (scene.textures.exists(TEX_MARK)) {
    kids.push(scene.add.image(COURT.hoopX, COURT.markY, TEX_MARK).setAlpha(0.4));
  }

  kids.push(scene.add.image(COURT.hoopX, COURT.rimShadowY, TEX_RIM_SHADOW));
  // Board bottom on the baseline; 21 px tall → top at y=20 (flush under HUD).
  const boardBottom = COURT.baselineY;
  kids.push(scene.add.image(COURT.hoopX, boardBottom, TEX_BOARD).setOrigin(0.5, 1));
  if (scene.textures.exists('px-rim-handle')) {
    // Handle runs from board bottom down to the rear rim edge.
    kids.push(scene.add.image(COURT.hoopX, boardBottom, 'px-rim-handle').setOrigin(0.5, 0));
  }
  kids.push(scene.add.image(COURT.hoopX, COURT.rimY, TEX_RIM));
  const net = scene.add.sprite(COURT.hoopX, COURT.netY, TEX_NET, 0).setOrigin(0.5, 0);
  kids.push(net);

  root.add(kids);
  // Depth inside the container still orders draw calls among court props.
  floor.setDepth(0);
  crowd.setDepth(1);
  led.root.setDepth(2);
  net.setDepth(8);

  // Front net strand above scene-level flight ball (depth 60) when it goes through.
  const netFront = scene.add
    .sprite(COURT.hoopX, COURT.netY, TEX_NET, 0)
    .setOrigin(0.5, 0)
    .setDepth(61);
  if (scene.anims.exists('net-shake')) {
    // Keep in sync visually when the back net shakes — play the same key.
  }

  return { root, crowd, net, netFront, led };
}
