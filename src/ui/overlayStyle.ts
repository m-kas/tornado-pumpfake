/**
 * Shared overlay look for tutorial, pause, and game-over card (Etap 8c polish).
 * Colors only from TEAM / TEXT_PAIRS.
 */

import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { pixelText, tintFor } from '../gfx/pixelText';

/** Opaque card fill — same dark as select tiles. */
export const OVERLAY_CARD_BG = TEAM.kolory.ciemny;
/** 1 px red border. */
export const OVERLAY_CARD_BORDER = TEAM.kolory.akcent;
/** Dim veil under pause (~75%). */
export const OVERLAY_DIM_ALPHA = 0.75;
/** Double-size title (native 6 → 12). */
export const OVERLAY_TITLE_SIZE = 12;
/** Primary CTA fill / ink. */
export const OVERLAY_PRIMARY_BG = TEXT_PAIRS.accentButton.bg;
export const OVERLAY_PRIMARY_FG = TEXT_PAIRS.accentButton.fg;
/** Secondary: dark fill + light border. */
export const OVERLAY_SECONDARY_BG = TEAM.kolory.glowny;
export const OVERLAY_SECONDARY_BORDER = TEAM.kolory.jasny;
export const OVERLAY_SECONDARY_FG = TEAM.kolory.jasny;

export type OverlayButtonOpts = {
  depth?: number;
  fontSize?: number;
};

/** Full-screen opaque card with 1 px red border (nothing shows through). */
export function addOverlayCard(
  scene: Phaser.Scene,
  depth = 1,
): { fill: Phaser.GameObjects.Rectangle; border: Phaser.GameObjects.Rectangle } {
  const border = scene.add
    .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, hexToNumber(OVERLAY_CARD_BORDER))
    .setDepth(depth);
  const fill = scene.add
    .rectangle(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      GAME_WIDTH - 2,
      GAME_HEIGHT - 2,
      hexToNumber(OVERLAY_CARD_BG),
    )
    .setDepth(depth + 1);
  return { fill, border };
}

/** Big red primary button. */
export function addPrimaryButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  onUp: () => void,
  opts: OverlayButtonOpts = {},
): { rect: Phaser.GameObjects.Rectangle; text: Phaser.GameObjects.BitmapText } {
  const depth = opts.depth ?? 10;
  const rect = scene.add
    .rectangle(x, y, width, height, hexToNumber(OVERLAY_PRIMARY_BG))
    .setDepth(depth)
    .setInteractive({ useHandCursor: true });
  const text = pixelText(scene, x, y, label, {
    origin: [0.5, 0.5],
    align: 'center',
    size: opts.fontSize,
    tint: tintFor(OVERLAY_PRIMARY_FG),
    depth: depth + 1,
  });
  rect.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onUp);
  return { rect, text };
}

/** Dark secondary button with light border. */
export function addSecondaryButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  onUp: () => void,
  opts: OverlayButtonOpts = {},
): { rect: Phaser.GameObjects.Rectangle; text: Phaser.GameObjects.BitmapText } {
  const depth = opts.depth ?? 10;
  const rect = scene.add
    .rectangle(x, y, width, height, hexToNumber(OVERLAY_SECONDARY_BG))
    .setStrokeStyle(1, hexToNumber(OVERLAY_SECONDARY_BORDER))
    .setDepth(depth)
    .setInteractive({ useHandCursor: true });
  const text = pixelText(scene, x, y, label, {
    origin: [0.5, 0.5],
    align: 'center',
    size: opts.fontSize,
    tint: tintFor(OVERLAY_SECONDARY_FG),
    depth: depth + 1,
  });
  rect.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onUp);
  return { rect, text };
}

