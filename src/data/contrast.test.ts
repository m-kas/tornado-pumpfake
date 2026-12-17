import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEAM } from './team';
import { TEXT_PAIRS, contrastRatio, listTeamColors, relativeLuminance, textOn } from './contrast';

function luminanceRatio(a: string, b: string): number {
  const left = relativeLuminance(a);
  const right = relativeLuminance(b);
  const hi = Math.max(left, right);
  const lo = Math.min(left, right);
  return hi / Math.max(lo, 1e-6);
}

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue;
    const filePath = join(dir, name);
    if (statSync(filePath).isDirectory()) {
      sourceFiles(filePath, out);
      continue;
    }
    if (/\.(ts|html|css|svg)$/.test(name)) out.push(filePath);
  }
  return out;
}

describe('contrast', () => {
  it('keeps every text pair used in the game at 4.5:1 or better', () => {
    for (const pair of Object.values(TEXT_PAIRS)) {
      expect(contrastRatio(pair.bg, pair.fg), pair.id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('picks a readable ink for every background those pairs use', () => {
    const backgrounds = new Set(Object.values(TEXT_PAIRS).map((pair) => pair.bg));
    for (const bg of backgrounds) {
      expect(contrastRatio(bg, textOn(bg)), bg).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('separates attacker and defender kits by at least 3:1 luminance', () => {
    expect(luminanceRatio(TEAM.stroje.domowy.koszulka, TEAM.stroje.drugi.koszulka)).toBeGreaterThanOrEqual(3);
    expect(luminanceRatio(TEAM.stroje.domowy.spodenki, TEAM.stroje.drugi.spodenki)).toBeGreaterThanOrEqual(3);
  });

  it('lists every theme color for the palette preview', () => {
    const colors = listTeamColors();
    expect(colors.length).toBeGreaterThan(20);
    expect(colors.some((color) => color.hex === TEAM.kolory.akcent)).toBe(true);
    expect(colors.some((color) => color.hex === TEAM.gra.strefaZielona)).toBe(true);
    expect(colors.every((color) => color.name.length > 0)).toBe(true);
  });

  it('does not hardcode colors outside team.ts', () => {
    const root = process.cwd();
    const files = [...sourceFiles(join(root, 'src')), join(root, 'index.html'), ...sourceFiles(join(root, 'public'))];
    const hash = String.fromCharCode(35);
    const pattern = new RegExp(`${hash}[0-9A-Fa-f]{3,8}\\b`, 'g');
    const offenders: string[] = [];
    for (const file of files) {
      const rel = relative(root, file);
      if (rel === 'src/data/team.ts') continue;
      const text = readFileSync(file, 'utf8');
      const found = text.match(pattern);
      if (found) offenders.push(`${rel}: ${found.join(', ')}`);
    }
    expect(offenders).toEqual([]);
  });
});
