import Phaser from 'phaser';
import { TEAM, hexToNumber } from '../data/team';
import { FONT_DARK, FONT_LIGHT, PIXEL } from './install';

export type PixelTextOptions = {
  /** 6 is 1:1. Use 12 or 18 for a crisp integer scale. */
  size?: number;
  tint?: number;
  font?: string;
  origin?: [number, number];
  align?: 'left' | 'center' | 'right';
  maxWidth?: number;
  depth?: number;
};

const ALIGN = { left: 0, center: 1, right: 2 } as const;

/** BitmapText in the bundled 5×7 font. Light glyphs are white and tinted. */
export function pixelText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  options: PixelTextOptions = {},
): Phaser.GameObjects.BitmapText {
  const font = options.font ?? FONT_LIGHT;
  const label = scene.add.bitmapText(
    x,
    y,
    font,
    text,
    options.size ?? PIXEL,
    ALIGN[options.align ?? 'left'],
  );
  const origin = options.origin ?? [0, 0];
  label.setOrigin(origin[0], origin[1]);
  if (options.maxWidth) label.setMaxWidth(options.maxWidth);
  if (font === FONT_LIGHT) label.setTint(options.tint ?? hexToNumber(TEAM.kolory.jasny));
  if (options.depth !== undefined) label.setDepth(options.depth);
  return label;
}

export function tintFor(hex: string): number {
  return hexToNumber(hex);
}

/** Short arcade line on a dark plate, so it stays readable on the floor. */
export class PixelPlate {
  readonly root: Phaser.GameObjects.Container;
  private readonly label: Phaser.GameObjects.BitmapText;
  private readonly bg: Phaser.GameObjects.Rectangle;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    depth: number,
    options: { tint?: number; maxWidth?: number } = {},
  ) {
    this.bg = scene.add.rectangle(0, 0, 4, 4, hexToNumber(TEAM.kolory.ciemny));
    this.label = pixelText(scene, 0, 0, '', {
      origin: [0.5, 0.5],
      align: 'center',
      tint: options.tint,
      maxWidth: options.maxWidth,
    });
    this.root = scene.add.container(x, y, [this.bg, this.label]).setDepth(depth).setVisible(false);
  }

  setText(value: string): void {
    this.label.setText(value);
    this.bg.setSize(Math.max(4, this.label.width + 4), Math.max(4, this.label.height + 2));
    this.bg.setOrigin(0.5, 0.5);
  }

  setVisible(on: boolean): void {
    this.root.setVisible(on);
  }
}

export { FONT_DARK, FONT_LIGHT, PIXEL };
