import { describe, expect, it } from 'vitest';
import { TEAM, hexToNumber } from './team';

describe('TEAM placeholders', () => {
  it('exposes the five stage-0 color slots', () => {
    expect(TEAM.kolory.glowny).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(TEAM.kolory.drugi).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(TEAM.kolory.akcent).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(TEAM.kolory.ciemny).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(TEAM.kolory.jasny).toMatch(/^#[0-9A-Fa-f]{6}$/);
  });

  it('converts hex for Phaser fills', () => {
    expect(hexToNumber('#1B2A6B')).toBe(0x1b2a6b);
    expect(hexToNumber(TEAM.kolory.akcent)).toBe(0xe63946);
  });

  it('keeps fixed game-signal colors separate from team brand', () => {
    expect(TEAM.gra.zielona).toBe('#22C55E');
    expect(TEAM.gra.zolta).toBe('#EAB308');
    expect(TEAM.gra.czerwona).toBe('#EF4444');
    expect(TEAM.gra.open).toBe('#4ADE80');
  });
});
