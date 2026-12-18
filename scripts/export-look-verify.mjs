/**
 * Canvas-style PNG exports for stage-6 look verification (no Phaser).
 * Run: npx tsx scripts/export-look-verify.mjs <outDir>
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import * as font from '../src/gfx/fontGlyphs.ts';
import * as actors from '../src/gfx/actors.ts';
import * as palette from '../src/gfx/palette.ts';
import * as team from '../src/data/team.ts';
import { CONFIG } from '../src/config.ts';
import { ROSTER } from '../src/data/roster.ts';

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) c = c & 1 ? (0xedb88320 ^ (c >>> 1)) : c >>> 1;
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function writePng(path, width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 4 + 1);
    raw[row] = 0;
    rgba.copy(raw, row + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  writeFileSync(path, png);
}

function hexRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function makeCanvas(w, h, bg) {
  const rgba = Buffer.alloc(w * h * 4);
  const [r, g, b] = hexRgb(bg);
  for (let i = 0; i < w * h; i += 1) {
    rgba[i * 4] = r;
    rgba[i * 4 + 1] = g;
    rgba[i * 4 + 2] = b;
    rgba[i * 4 + 3] = 255;
  }
  return { w, h, rgba };
}

function setPx(canvas, x, y, rgb) {
  if (x < 0 || y < 0 || x >= canvas.w || y >= canvas.h) return;
  const i = (y * canvas.w + x) * 4;
  canvas.rgba[i] = rgb[0];
  canvas.rgba[i + 1] = rgb[1];
  canvas.rgba[i + 2] = rgb[2];
  canvas.rgba[i + 3] = 255;
}

function fillRect(canvas, x, y, w, h, rgb) {
  for (let yy = 0; yy < h; yy += 1) {
    for (let xx = 0; xx < w; xx += 1) setPx(canvas, x + xx, y + yy, rgb);
  }
}

function drawGlyph(canvas, rows, ox, oy, scale, rgb) {
  for (let y = 0; y < rows.length; y += 1) {
    const row = rows[y] ?? '';
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] !== '#') continue;
      fillRect(canvas, ox + x * scale, oy + y * scale, scale, scale, rgb);
    }
  }
}

function drawText(canvas, text, x, y, scale, rgb) {
  let cx = x;
  let cy = y;
  for (const ch of text) {
    if (ch === '\n') {
      cx = x;
      cy += (font.FONT_LINE_HEIGHT + font.FONT_LINE_GAP) * scale;
      continue;
    }
    const rows = font.glyphRows(ch);
    if (!rows) {
      cx += font.SPACE_ADVANCE * scale;
      continue;
    }
    const offset = font.glyphXOffset(ch);
    drawGlyph(canvas, rows, cx + offset * scale, cy, scale, rgb);
    cx += font.glyphAdvance(ch) * scale;
  }
}

function paintGridNearest(canvas, grid, pal, ox, oy, scale) {
  for (let y = 0; y < grid.length; y += 1) {
    const row = grid[y] ?? '';
    for (let x = 0; x < row.length; x += 1) {
      const hex = pal[row[x] ?? '.'];
      if (!hex) continue;
      fillRect(canvas, ox + x * scale, oy + y * scale, scale, scale, hexRgb(hex));
    }
  }
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutQuad(t) {
  const u = Math.min(1, Math.max(0, t));
  return 1 - (1 - u) * (1 - u);
}

function easeInQuad(t) {
  const u = Math.min(1, Math.max(0, t));
  return u * u;
}

function fakeAt(ms) {
  const set = actors.ballInHand(actors.ATK.fakeSet);
  const face = actors.ballInHand(actors.ATK.fakeFace);
  const pump = actors.ballInHand(actors.ATK.fakePump);
  const back = actors.ballInHand(actors.ATK.fakeBack);
  const total = CONFIG.fakeAnimMs;
  const elapsed = Math.min(total, Math.max(0, ms));
  const setEnd = total * CONFIG.fakeAnimSetShare;
  const pumpEnd = setEnd + CONFIG.fakeAnimPumpShare * total;
  if (elapsed <= setEnd) return { frame: actors.ATK.fakeSet, offset: set };
  if (elapsed <= pumpEnd) {
    const local = (elapsed - setEnd) / Math.max(1, pumpEnd - setEnd);
    if (local < 0.5) {
      const t = easeOutQuad(local / 0.5);
      return {
        frame: local < 0.25 ? actors.ATK.fakeSet : actors.ATK.fakeFace,
        offset: { x: lerp(set.x, face.x, t), y: lerp(set.y, face.y, t) },
      };
    }
    const t = easeOutQuad((local - 0.5) / 0.5);
    return {
      frame: local < 0.75 ? actors.ATK.fakeFace : actors.ATK.fakePump,
      offset: { x: lerp(face.x, pump.x, t), y: lerp(face.y, pump.y, t) },
    };
  }
  const local = (elapsed - pumpEnd) / Math.max(1, total - pumpEnd);
  if (local < 0.5) {
    const t = easeInQuad(local / 0.5);
    return {
      frame: local < 0.25 ? actors.ATK.fakePump : actors.ATK.fakeFace,
      offset: { x: lerp(pump.x, face.x, t), y: lerp(pump.y, face.y, t) },
    };
  }
  const t = easeInQuad((local - 0.5) / 0.5);
  return {
    frame: local < 0.75 ? actors.ATK.fakeFace : actors.ATK.fakeBack,
    offset: { x: lerp(face.x, back.x, t), y: lerp(face.y, back.y, t) },
  };
}

function drawBall(canvas, cx, cy, scale) {
  const orange = hexRgb('#E87722');
  const dark = hexRgb('#8B4512');
  const r = Math.max(2, Math.floor(scale * 0.45));
  for (let yy = -r; yy <= r; yy += 1) {
    for (let xx = -r; xx <= r; xx += 1) {
      if (xx * xx + yy * yy > r * r) continue;
      setPx(canvas, cx + xx, cy + yy, yy < 0 ? orange : dark);
    }
  }
}

const outDir = resolve(process.argv[2] || '.');
mkdirSync(outDir, { recursive: true });

const white = hexRgb('#FFFFFF');
const height = 24;
const player = ROSTER.find((p) => p.nr === 11) ?? ROSTER[0];
const frames = actors.attackerFrames(height, player.nr);
const kit = palette.actorPalette('domowy', 1, 0);

// HUD POZ 1 + #11
{
  const scale = 5;
  const c = makeCanvas(180 * scale, 36 * scale, team.TEAM.kolory.ciemny);
  drawText(c, 'PKT 0', 4 * scale, 8 * scale, scale, white);
  drawText(c, 'POZ 1', 72 * scale, 8 * scale, scale, white);
  drawText(c, '#11', 148 * scale, 8 * scale, scale, white);
  writePng(resolve(outDir, 'verify-hud-poz1.png'), c.w, c.h, c.rgba);
  writePng(resolve(outDir, 'verify-hud-poz1-canvas.png'), c.w, c.h, c.rgba);
}

// Result card
{
  const scale = 4;
  const c = makeCanvas(180 * scale, 140 * scale, team.TEAM.kolory.ciemny);
  drawText(c, 'GAME OVER', 36 * scale, 12 * scale, scale, white);
  drawText(c, '87', 66 * scale, 40 * scale, scale * 2, white);
  drawText(c, 'Poziom 1', 52 * scale, 90 * scale, scale, white);
  drawText(c, 'Skuteczność 100%', 16 * scale, 110 * scale, scale, white);
  writePng(resolve(outDir, 'verify-result-card.png'), c.w, c.h, c.rgba);
  writePng(resolve(outDir, 'verify-result-canvas.png'), c.w, c.h, c.rgba);
}

// Select card #11
{
  const scale = 4;
  const c = makeCanvas(56 * scale, 90 * scale, team.TEAM.kolory.ciemny);
  drawText(c, '#11', 8 * scale, 16 * scale, scale * 2, white);
  drawText(c, player.nazwa, 6 * scale, 52 * scale, scale, white);
  writePng(resolve(outDir, 'verify-select-11.png'), c.w, c.h, c.rgba);
}

function renderPose(label, frameIdx, ballOffset, file) {
  const scale = 10;
  const c = makeCanvas(320, 700, '#2a2a2a');
  const grid = frames[frameIdx];
  const ox = Math.floor((c.w - actors.ACTOR_W * scale) / 2);
  const top = 180;
  paintGridNearest(c, grid, kit, ox, top, scale);
  if (ballOffset) {
    const bx = Math.round(ox + ((actors.ACTOR_W - 1) / 2 + ballOffset.x) * scale);
    const by = Math.round(top + height * scale + ballOffset.y * scale);
    drawBall(c, bx, by, scale);
  }
  drawText(c, label, 24, c.h - 60, 3, white);
  writePng(resolve(outDir, file), c.w, c.h, c.rgba);
}

for (const ms of [100, 230]) {
  const phase = fakeAt(ms);
  renderPose(`fake-at-${ms}ms`, phase.frame, phase.offset, `fake-at-${ms}ms.png`);
}

renderPose('shot-at-30ms', actors.ATK.release, actors.ballInHand(actors.ATK.release), 'shot-at-30ms.png');

{
  const scale = 10;
  const c = makeCanvas(320, 700, '#2a2a2a');
  const grid = frames[actors.ATK.followThrough];
  const ox = Math.floor((c.w - actors.ACTOR_W * scale) / 2);
  const top = 180;
  paintGridNearest(c, grid, kit, ox, top, scale);
  const origin = actors.ballInHand(actors.ATK.release);
  // ~200ms into flight: ball has left the hand and risen toward the hoop.
  const bx = Math.round(ox + ((actors.ACTOR_W - 1) / 2 + origin.x + 6) * scale);
  const by = Math.round(top + height * scale + (origin.y - 20) * scale);
  drawBall(c, bx, by, scale);
  drawText(c, 'shot-at-200ms', 24, c.h - 60, 3, white);
  writePng(resolve(outDir, 'shot-at-200ms.png'), c.w, c.h, c.rgba);
}

console.log('Wrote look-verify PNGs to', outDir);
