/**
 * Sideline LED marquee: variable-width 8-row dots on the ad boards (y 30–40).
 * RenderTexture redrawn only when scroll advances by 1 px.
 * Flash draws twice — left and right of the backboard (no under-board ink).
 */

import Phaser from 'phaser';
import { COURT } from '../gfx/court';
import { LED_BOARD_Y0, LED_GLYPH_H, renderLedText } from '../gfx/ledFont';
import { TEAM, hexToNumber } from '../data/team';
import { GAME_WIDTH } from '../config';
import { ledFlashBands, ledFlashOffsets } from './ledFlashLayout';

const SCROLL_PX_PER_SEC = 20;
const FLASH_HOLD_MS = 1500;
/** Max flash rate safety (≥333 ms between flashes). */
export const LED_MIN_FLASH_GAP_MS = 340;

export type LedBoard = {
  root: Phaser.GameObjects.RenderTexture;
  setText: (text: string) => void;
  flash: (text: string, holdMs?: number) => void;
  update: (deltaMs: number) => void;
  destroy: () => void;
};

type PaintPass = {
  offset: number;
  /** Inclusive-exclusive clip; omit for full width. */
  clip?: { x0: number; x1: number };
};

/**
 * Create LED overlay. Parent should place it after the floor and before the backboard
 * so the marquee scrolls behind the hoop board.
 */
export function createLedBoard(
  scene: Phaser.Scene,
  parent?: Phaser.GameObjects.Container,
): LedBoard {
  const h = COURT.boardsBottom - COURT.boardsTop + 1;
  const w = GAME_WIDTH;
  // Odd board height (11 px). Factory has no forceEven — resize after create.
  const rt = scene.add.renderTexture(0, COURT.boardsTop, w, h).setOrigin(0, 0);
  if (rt.width !== w || rt.height !== h) {
    rt.resize(w, h, false);
  }

  if (parent) {
    parent.add(rt);
    rt.setDepth(2);
  } else {
    rt.setDepth(2);
  }

  const bg = hexToNumber(TEAM.paleta.czerwony.cien);
  const ink = hexToNumber(TEAM.paleta.bialy.baza);
  const inkAlpha = 0.85;

  let text = '';
  let grid: boolean[][] = [];
  let textW = 0;
  let scrollX = w;
  let lastDrawnScroll = -1;
  let flashText: string | null = null;
  let flashUntil = 0;
  let lastFlashAt = -LED_MIN_FLASH_GAP_MS;

  const paintDots = (
    passes: PaintPass[],
    source: boolean[][],
    sourceW: number,
    wraps: boolean,
  ) => {
    rt.clear();
    rt.fill(bg, 1, 0, 0, w, h);
    const y0 = LED_BOARD_Y0;
    const gap = 16;
    const wrapOffsets = wraps ? [0, -(sourceW + gap), sourceW + gap] : [0];
    for (const pass of passes) {
      for (let gy = 0; gy < LED_GLYPH_H; gy += 1) {
        const row = source[gy];
        if (!row) continue;
        for (let gx = 0; gx < sourceW; gx += 1) {
          if (!row[gx]) continue;
          for (const wrap of wrapOffsets) {
            const px = Math.round(pass.offset + gx + wrap);
            if (px < 0 || px >= w) continue;
            if (pass.clip && (px < pass.clip.x0 || px >= pass.clip.x1)) continue;
            rt.fill(ink, inkAlpha, px, y0 + gy, 1, 1);
          }
        }
      }
    }
    rt.render();
  };

  const rebuild = (next: string) => {
    text = next;
    grid = renderLedText(next.length > 0 ? `${next}   ` : '');
    textW = grid[0]?.length ?? 0;
    scrollX = w;
    lastDrawnScroll = -1;
  };

  const setText = (next: string) => {
    if (flashText) {
      text = next;
      return;
    }
    if (next === text && textW > 0) return;
    rebuild(next);
  };

  const flash = (msg: string, holdMs = FLASH_HOLD_MS) => {
    const now = scene.time.now;
    if (now - lastFlashAt < LED_MIN_FLASH_GAP_MS) return;
    lastFlashAt = now;
    flashText = msg;
    flashUntil = now + holdMs;
    const g = renderLedText(msg);
    const fw = g[0]?.length ?? 0;
    const bands = ledFlashBands(w);
    const [leftOff, rightOff] = ledFlashOffsets(fw, w);
    // Twice: centered in left band and right band — never under the backboard.
    paintDots(
      [
        { offset: leftOff, clip: bands.left },
        { offset: rightOff, clip: bands.right },
      ],
      g,
      fw,
      false,
    );
    lastDrawnScroll = -1;
  };

  const update = (deltaMs: number) => {
    const now = scene.time.now;
    if (flashText) {
      if (now >= flashUntil) {
        flashText = null;
        rebuild(text);
      }
      return;
    }
    if (textW <= 0) return;
    scrollX -= (SCROLL_PX_PER_SEC * deltaMs) / 1000;
    const loopW = textW + 16;
    while (scrollX <= -loopW) scrollX += loopW;
    const drawn = Math.floor(scrollX);
    if (drawn === lastDrawnScroll) return;
    lastDrawnScroll = drawn;
    paintDots([{ offset: drawn }], grid, textW, true);
  };

  const destroy = () => {
    rt.destroy();
  };

  rt.fill(bg, 1, 0, 0, w, h);
  rt.render();

  return { root: rt, setText, flash, update, destroy };
}
