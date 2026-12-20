import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { LOGO_BARWY, TEAM } from './team';
import { listTeamColors } from './contrast';
import { PAGE_DESCRIPTION } from './webManifest';

type Image = { width: number; height: number; pixels: Uint8Array | null };

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function u32(buf: Uint8Array, offset: number): number {
  return (
    ((buf[offset] ?? 0) << 24) |
    ((buf[offset + 1] ?? 0) << 16) |
    ((buf[offset + 2] ?? 0) << 8) |
    (buf[offset + 3] ?? 0)
  ) >>> 0;
}

function ascii(buf: Uint8Array, start: number, end: number): string {
  let text = '';
  for (let i = start; i < end; i += 1) text += String.fromCharCode(buf[i] ?? 0);
  return text;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function readPng(path: string, decode: boolean): Image {
  const buf = readFileSync(path);
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idats: Uint8Array[] = [];
  while (offset < buf.length) {
    const length = u32(buf, offset);
    const type = ascii(buf, offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = u32(data, 0);
      height = u32(data, 4);
      bitDepth = data[8] ?? 0;
      colorType = data[9] ?? 0;
      interlace = data[12] ?? 0;
    } else if (type === 'IDAT') {
      idats.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }
  if (!decode) return { width, height, pixels: null };
  if (bitDepth !== 8 || colorType !== 6 || interlace !== 0) {
    throw new Error(`unsupported png ${path}`);
  }
  const raw = inflateSync(concatBytes(idats));
  const stride = width * 4;
  const pixels = new Uint8Array(width * height * 4);
  let src = 0;
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[src] ?? 0;
    src += 1;
    const row = raw.subarray(src, src + stride);
    src += stride;
    const out = new Uint8Array(stride);
    for (let i = 0; i < stride; i += 1) {
      const left = i >= 4 ? (out[i - 4] ?? 0) : 0;
      const up = prev[i] ?? 0;
      const ul = i >= 4 ? (prev[i - 4] ?? 0) : 0;
      const x = row[i] ?? 0;
      let value = x;
      if (filter === 1) value = (x + left) & 255;
      else if (filter === 2) value = (x + up) & 255;
      else if (filter === 3) value = (x + Math.floor((left + up) / 2)) & 255;
      else if (filter === 4) value = (x + paeth(left, up, ul)) & 255;
      else if (filter !== 0) throw new Error(`filter ${filter}`);
      out[i] = value;
    }
    pixels.set(out, y * stride);
    prev = out;
  }
  return { width, height, pixels };
}

function hexOf(pixels: Uint8Array, index: number): string | null {
  const alpha = pixels[index + 3] ?? 0;
  if (alpha === 0) return null;
  const r = pixels[index] ?? 0;
  const g = pixels[index + 1] ?? 0;
  const b = pixels[index + 2] ?? 0;
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
}

function usedColors(path: string): Set<string> {
  const image = readPng(path, true);
  const colors = new Set<string>();
  const pixels = image.pixels;
  if (!pixels) return colors;
  for (let i = 0; i < pixels.length; i += 4) {
    const hex = hexOf(pixels, i);
    if (hex) colors.add(hex);
  }
  return colors;
}

describe('team image files', () => {
  const dir = join(process.cwd(), 'public/team');

  it('keeps the original logo at 1743x1620', () => {
    const image = readPng(join(dir, 'logo.png'), false);
    expect(image.width).toBe(1743);
    expect(image.height).toBe(1620);
  });

  it('limits logo-64 to the logo file colors', () => {
    const image = readPng(join(dir, 'logo-64.png'), true);
    expect(image.width).toBe(64);
    expect(image.height).toBe(64);
    const allowed = new Set(Object.values(LOGO_BARWY).map((hex) => hex.toUpperCase()));
    const colors = usedColors(join(dir, 'logo-64.png'));
    for (const color of colors) expect(allowed.has(color), color).toBe(true);
    expect(colors.has(LOGO_BARWY.czerwien.toUpperCase())).toBe(true);
    expect(colors.has(LOGO_BARWY.bialy.toUpperCase())).toBe(true);
    expect(colors.has(LOGO_BARWY.czarny.toUpperCase())).toBe(true);
    expect(
      colors.has(LOGO_BARWY.pilka.toUpperCase()) || colors.has(LOGO_BARWY.pilka2.toUpperCase()),
    ).toBe(true);
  });

  it('draws the mark from the palette only', () => {
    const allowed = new Set(
      listTeamColors()
        .filter((color) => color.name.startsWith('paleta'))
        .map((color) => color.hex.toUpperCase()),
    );
    for (const file of ['znak-24.png', 'znak-16.png', 'znak-32.png']) {
      const image = readPng(join(dir, file), true);
      const side = Number(file.replace(/\D/g, ''));
      expect(image.width).toBe(side);
      expect(image.height).toBe(side);
      const colors = usedColors(join(dir, file));
      for (const color of colors) expect(allowed.has(color), `${file} ${color}`).toBe(true);
      expect(colors.has(TEAM.paleta.pilka.baza.toUpperCase())).toBe(true);
      expect(colors.has(TEAM.paleta.czerwony.baza.toUpperCase())).toBe(true);
      expect(colors.has(TEAM.paleta.bialy.swiatlo.toUpperCase()) || colors.has(TEAM.paleta.bialy.baza.toUpperCase())).toBe(
        true,
      );
    }
  });

  it('describes the game and previews a screenshot for shared links', () => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('<title>Tornado Pumpfake</title>');
    expect(html).toContain('name="description"');
    expect(html).toContain(`property="og:description"`);
    expect(html.split(PAGE_DESCRIPTION).length - 1).toBe(2);
    expect(html).toContain('property="og:title" content="Tornado Pumpfake"');
    expect(html).toContain('property="og:image" content="https://m-kas.github.io/tornado-pumpfake/preview.png"');
    expect(html).not.toContain('og:image" content="https://m-kas.github.io/tornado-pumpfake/team/logo.png"');
    expect(html).toContain('data-goatcounter="https://trn-pumpfake.goatcounter.com/count"');
    expect(html).toContain('src="//gc.zgo.at/count.js"');

    const preview = readPng(join(process.cwd(), 'public/preview.png'), false);
    expect(preview.width).toBeGreaterThanOrEqual(180);
    expect(preview.height).toBeGreaterThanOrEqual(320);
  });
});
