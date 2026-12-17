/**
 * Team colors and logo paths. Placeholder values for stage 0 —
 * real brand colors arrive in stage 5. Do not hardcode colors elsewhere.
 */
export const TEAM = {
  nazwa: 'TORNADO',
  kolory: {
    glowny: '#1B2A6B',
    drugi: '#F5C400',
    akcent: '#E63946',
    ciemny: '#0D1333',
    jasny: '#F4F1E8',
  },
  stroje: {
    domowy: {
      koszulka: '#1B2A6B',
      spodenki: '#1B2A6B',
      wykonczenie: '#F5C400',
    },
    drugi: {
      koszulka: '#F4F1E8',
      spodenki: '#F4F1E8',
      wykonczenie: '#1B2A6B',
    },
  },
  logo: {
    pelne: 'team/logo.png',
    menu: 'team/logo-64.png',
    male: 'team/logo-24.png',
  },
  /**
   * Stałe kolory sygnałów gry (strefy paska, znacznik OPEN).
   * Etap 5 zmienia barwy drużyny, ale tej grupy nie rusza.
   */
  gra: {
    zielona: '#22C55E',
    zolta: '#EAB308',
    czerwona: '#EF4444',
    open: '#4ADE80',
  },
} as const;

/** Phaser fill colors are numbers; convert #RRGGBB once at the call site. */
export function hexToNumber(hex: string): number {
  const normalized = hex.startsWith('#') ? hex.slice(1) : hex;
  return Number.parseInt(normalized, 16);
}
