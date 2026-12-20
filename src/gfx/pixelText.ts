import Phaser from 'phaser';
import { TEAM, hexToNumber } from '../data/team';
import { FONT_BASE_SIZE, FONT_LINE_GAP } from './fontGlyphs';
import { FONT_DARK, FONT_LIGHT, FONT_LIGHT_BOLD, PIXEL } from './install';

export type PixelTextOptions = {
  /** 6 is 1:1 for the 5×11 cell width. Use 12 or 18 for a crisp integer scale. */
  size?: number;
  tint?: number;
  font?: string;
  origin?: [number, number];
  align?: 'left' | 'center' | 'right';
  maxWidth?: number;
  depth?: number;
  /** Extra pixels between wrapped lines. Default FONT_LINE_GAP when the text has a newline or maxWidth. */
  lineSpacing?: number;
  /** Second stroke: each glyph pixel plus the pixel to its right (Etap 8e). */
  bold?: boolean;
};

const ALIGN = { left: 0, center: 1, right: 2 } as const;

/** BitmapText in the bundled 5×11 font. Light glyphs are white and tinted. */
export function pixelText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  options: PixelTextOptions = {},
): Phaser.GameObjects.BitmapText {
  const font = options.font ?? (options.bold ? FONT_LIGHT_BOLD : FONT_LIGHT);
  const label = scene.add.bitmapText(
    x,
    y,
    font,
    text,
    options.size ?? FONT_BASE_SIZE,
    ALIGN[options.align ?? 'left'],
  );
  const origin = options.origin ?? [0, 0];
  label.setOrigin(origin[0], origin[1]);
  const needsGap =
    options.lineSpacing !== undefined || text.includes('\n') || options.maxWidth !== undefined;
  if (needsGap) label.setLineSpacing(options.lineSpacing ?? FONT_LINE_GAP);
  if (options.maxWidth) label.setMaxWidth(options.maxWidth);
  if (font === FONT_LIGHT || font === FONT_LIGHT_BOLD) {
    label.setTint(options.tint ?? hexToNumber(TEAM.kolory.jasny));
  }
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
  private readonly bgColor: number;
  private flashTimer?: Phaser.Time.TimerEvent;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    depth: number,
    options: { tint?: number; maxWidth?: number; size?: number; bg?: string; bold?: boolean } = {},
  ) {
    this.bgColor = hexToNumber(options.bg ?? TEAM.kolory.ciemny);
    this.bg = scene.add.rectangle(0, 0, 4, 4, this.bgColor);
    this.label = pixelText(scene, 0, 0, '', {
      size: options.size,
      origin: [0.5, 0.5],
      align: 'center',
      tint: options.tint,
      maxWidth: options.maxWidth,
      lineSpacing: FONT_LINE_GAP,
      bold: options.bold,
    });
    this.root = scene.add.container(x, y, [this.bg, this.label]).setDepth(depth).setVisible(false);
  }

  setText(value: string): void {
    this.label.setText(value);
    this.bg.setSize(Math.max(4, this.label.width + 4), Math.max(4, this.label.height + 2));
    this.bg.setOrigin(0.5, 0.5);
  }

  setTint(tint: number): void {
    this.label.setTint(tint);
  }

  setVisible(on: boolean): void {
    this.root.setVisible(on);
    if (!on) this.restoreBackground();
  }

  /**
   * Short brighter plate flash (~60 ms) in place of a scale pop.
   * TEAM.kolory.przygaszony differs from the dark plate by ≥50 on every channel.
   */
  flashBackground(durationMs = 60): void {
    this.restoreBackground();
    this.bg.setFillStyle(hexToNumber(TEAM.kolory.przygaszony));
    this.flashTimer = this.root.scene.time.delayedCall(durationMs, () => {
      this.flashTimer = undefined;
      this.bg.setFillStyle(this.bgColor);
    });
  }

  private restoreBackground(): void {
    this.flashTimer?.remove(false);
    this.flashTimer = undefined;
    this.bg.setFillStyle(this.bgColor);
  }

  isVisible(): boolean {
    return this.root.visible;
  }

  /** Axis-aligned bounds of the plate (for overlap checks). */
  getBounds(): { x: number; y: number; w: number; h: number } {
    return {
      x: this.root.x - this.bg.width / 2,
      y: this.root.y - this.bg.height / 2,
      w: this.bg.width,
      h: this.bg.height,
    };
  }

  /** Inner glyphs — pulse these without moving the plate. */
  getLabel(): Phaser.GameObjects.BitmapText {
    return this.label;
  }
}

export { FONT_DARK, FONT_LIGHT, FONT_LIGHT_BOLD, PIXEL };
