import Phaser from 'phaser';
import { BUTTON_AREA_HEIGHT, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { ICON_SIZE } from '../gfx/props';
import { iconKey } from '../gfx/install';
import { pixelText, tintFor } from '../gfx/pixelText';
import type { ActionButtons } from './input';

type ButtonDef = {
  key: keyof ActionButtons;
  label: string;
  col: 0 | 1;
  row: 0 | 1;
  wide?: boolean;
};

const BUTTONS: ButtonDef[] = [
  { key: 'fake', label: 'FAKE', col: 0, row: 0 },
  { key: 'crossover', label: 'CROSS', col: 0, row: 1 },
  { key: 'drive', label: 'DRIVE', col: 1, row: 0 },
  { key: 'shoot', label: 'SHOOT', col: 1, row: 1, wide: true },
];

/** Gap between the 16×16 icon and the label under it. */
const ICON_LABEL_GAP = 3;

/** Draws the 2x2 control pad in the bottom ~120 px. */
export function createActionButtons(scene: Phaser.Scene): ActionButtons {
  const pad = 4;
  const areaTop = GAME_HEIGHT - BUTTON_AREA_HEIGHT;
  const cellW = (GAME_WIDTH - pad * 3) / 2;
  const cellH = (BUTTON_AREA_HEIGHT - pad * 3) / 2;

  scene.add
    .rectangle(
      GAME_WIDTH / 2,
      areaTop + BUTTON_AREA_HEIGHT / 2,
      GAME_WIDTH,
      BUTTON_AREA_HEIGHT,
      hexToNumber(TEAM.kolory.ciemny),
    )
    .setDepth(10);

  const result = {} as ActionButtons;
  const border = hexToNumber(TEAM.kolory.linia);

  for (const def of BUTTONS) {
    const w = def.wide ? cellW : cellW * 0.92;
    const h = def.wide ? cellH * 1.05 : cellH * 0.92;
    const x = pad + def.col * (cellW + pad) + cellW / 2;
    const y = areaTop + pad + def.row * (cellH + pad) + cellH / 2;
    const pair = def.key === 'shoot' ? TEXT_PAIRS.accentButton : TEXT_PAIRS.actionButton;

    const bg = scene.add
      .rectangle(x, y, w, h, hexToNumber(pair.bg))
      .setStrokeStyle(1, border)
      .setInteractive({ useHandCursor: true })
      .setDepth(11);

    const label = pixelText(scene, x, y, def.label, {
      origin: [0.5, 0],
      tint: tintFor(pair.fg),
      depth: 12,
    });
    const stackH = ICON_SIZE + ICON_LABEL_GAP + label.height;
    const stackTop = y - stackH / 2;
    scene.add
      .image(x, stackTop, iconKey(def.key))
      .setOrigin(0.5, 0)
      .setDepth(12);
    label.setY(stackTop + ICON_SIZE + ICON_LABEL_GAP);

    result[def.key] = bg;
  }

  return result;
}
