import Phaser from 'phaser';
import { BUTTON_AREA_HEIGHT, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEAM, hexToNumber } from '../data/team';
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
  const labelColor = TEAM.kolory.jasny;

  for (const def of BUTTONS) {
    const w = def.wide ? cellW : cellW * 0.92;
    const h = def.wide ? cellH * 1.05 : cellH * 0.92;
    const x = pad + def.col * (cellW + pad) + cellW / 2;
    const y = areaTop + pad + def.row * (cellH + pad) + cellH / 2;
    const color = def.key === 'shoot' ? hexToNumber(TEAM.kolory.akcent) : hexToNumber(TEAM.kolory.glowny);

    const bg = scene.add
      .rectangle(x, y, w, h, color)
      .setStrokeStyle(1, hexToNumber(TEAM.kolory.jasny))
      .setInteractive({ useHandCursor: true })
      .setDepth(11);

    scene.add
      .text(x, y, def.label, {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: labelColor,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(12);

    result[def.key] = bg;
  }

  return result;
}
