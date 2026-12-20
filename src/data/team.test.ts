import { describe, expect, it } from 'vitest';
import { contrastRatio, relativeLuminance } from './contrast';
import { LOGO_BARWY, TEAM, hexToNumber } from './team';
import { PAGE_DESCRIPTION, webManifest } from './webManifest';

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
    expect(manifest.display).toBe('fullscreen');
    expect(manifest.orientation).toBe('portrait');
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    expect(manifest.description).toBe(PAGE_DESCRIPTION);
    expect(manifest.icons.map((icon) => icon.src)).not.toContain(TEAM.logo.pelne);
    expect(manifest.icons.filter((icon) => icon.src === 'team/icon-192.png')).toEqual([
      expect.objectContaining({ sizes: '192x192', purpose: 'any' }),
    ]);
    expect(manifest.icons.filter((icon) => icon.src === 'team/icon-512.png')).toEqual([
      expect.objectContaining({ sizes: '512x512', purpose: 'any' }),
    ]);
    expect(manifest.icons.filter((icon) => icon.purpose === 'maskable').map((icon) => icon.src)).toEqual([
      'team/maskable-192.png',
      'team/maskable-512.png',
    ]);
    expect(manifest.icons.some((icon) => icon.purpose.includes('any') && icon.purpose.includes('maskable'))).toBe(
      false,
    );
  });

  it('keeps the miss zone on the planned muted red and a bright PUDŁO signal apart', () => {
    const plannedMiss = ['#', '7A', '2E', '2A'].join('');
    expect(TEAM.gra.strefaSlaba.toUpperCase()).toBe(plannedMiss);
    const signal = TEAM.gra.napisPudlo;
    const channels = hexToNumber(signal);
    const red = (channels >> 16) & 255;
    const green = (channels >> 8) & 255;
    const blue = channels & 255;
    expect(red).toBeGreaterThanOrEqual(230);
    expect(green).toBeLessThan(90);
    expect(blue).toBeLessThan(90);
    expect(Math.abs(green - blue)).toBeLessThanOrEqual(8);
    expect(relativeLuminance(signal)).toBeGreaterThan(relativeLuminance(TEAM.kolory.akcent));
    expect(contrastRatio(signal, TEAM.kolory.ciemny)).toBeGreaterThanOrEqual(4.5);
    const brandReds = [
      TEAM.kolory.akcent,
      TEAM.paleta.czerwony.cien,
      TEAM.paleta.czerwony.baza,
      TEAM.paleta.czerwony.swiatlo,
      TEAM.gra.strefaSlaba,
    ];
    expect(brandReds.map((hex) => hex.toUpperCase())).not.toContain(signal.toUpperCase());
  });
});
