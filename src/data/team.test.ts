import { describe, expect, it } from 'vitest';
import { LOGO_BARWY, TEAM, hexToNumber } from './team';
import { webManifest } from './webManifest';

describe('TEAM', () => {
  it('names the club and points at the logo files', () => {
    expect(TEAM.nazwa).toBe('Tornado Rzeszów');
    expect(TEAM.skrot).toBe('TOR');
    expect(TEAM.logo.pelne).toBe('team/logo.png');
    expect(TEAM.logo.menu).toBe('team/logo-64.png');
    expect(TEAM.logo.znak).toBe('team/znak-24.png');
  });

  it('keeps logo red out of surfaces', () => {
    const surfaces = JSON.stringify({
      paleta: TEAM.paleta,
      kolory: TEAM.kolory,
      stroje: TEAM.stroje,
      gra: TEAM.gra,
    }).toUpperCase();
    expect(surfaces).not.toContain(LOGO_BARWY.czerwien.slice(1).toUpperCase());
  });

  it('converts hex for Phaser fills', () => {
    expect(hexToNumber(TEAM.kolory.akcent)).toBe(Number.parseInt(TEAM.kolory.akcent.slice(1), 16));
    expect(hexToNumber(TEAM.paleta.pilka.baza)).toBe(Number.parseInt(TEAM.paleta.pilka.baza.slice(1), 16));
  });

  it('puts manifest colors on the team theme', () => {
    const manifest = webManifest();
    expect(manifest.theme_color).toBe(TEAM.kolory.ciemny);
    expect(manifest.background_color).toBe(TEAM.kolory.ciemny);
    expect(manifest.short_name).toBe(TEAM.skrot);
    expect(manifest.icons.map((icon) => icon.src)).toContain(TEAM.logo.pelne);
    const icon192 = manifest.icons.find((icon) => icon.sizes === '192x192');
    const icon512 = manifest.icons.find((icon) => icon.sizes === '512x512');
    expect(icon192).toMatchObject({ src: 'team/icon-192.png', purpose: 'any maskable' });
    expect(icon512).toMatchObject({ src: 'team/icon-512.png', purpose: 'any maskable' });
  });
});
