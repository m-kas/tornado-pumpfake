import { TEAM, hexToNumber } from './team';

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance for a #RRGGBB color. */
export function relativeLuminance(hex: string): number {
  const n = hexToNumber(hex);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast ratio. 4.5 is the minimum for body text. */
export function contrastRatio(background: string, foreground: string): number {
  const a = relativeLuminance(background);
  const b = relativeLuminance(foreground);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Jasny albo ciemny napis, ten o wyższym kontraście z tłem. */
export function textOn(background: string): string {
  const light = TEAM.kolory.jasny;
  const dark = TEAM.kolory.ciemny;
  return contrastRatio(background, dark) > contrastRatio(background, light) ? dark : light;
}

export type TextPair = {
  id: string;
  bg: string;
  fg: string;
};

/**
 * Każda para tło + napis używana w grze. Sceny biorą stąd kolory,
 * a test sprawdza kontrast 4,5:1.
 */
export const TEXT_PAIRS = {
  hud: { id: 'hud', bg: TEAM.kolory.ciemny, fg: TEAM.kolory.jasny },
  hudMuted: { id: 'hud-muted', bg: TEAM.kolory.ciemny, fg: TEAM.kolory.przygaszony },
  actionButton: { id: 'action-button', bg: TEAM.kolory.glowny, fg: textOn(TEAM.kolory.glowny) },
  accentButton: { id: 'accent-button', bg: TEAM.kolory.akcent, fg: textOn(TEAM.kolory.akcent) },
  lightButton: { id: 'light-button', bg: TEAM.kolory.drugi, fg: textOn(TEAM.kolory.drugi) },
  card: { id: 'card', bg: TEAM.kolory.glowny, fg: TEAM.kolory.jasny },
  cardMeta: { id: 'card-meta', bg: TEAM.kolory.glowny, fg: TEAM.kolory.przygaszony },
  banner: { id: 'banner', bg: TEAM.paleta.czarny.baza, fg: TEAM.kolory.jasny },
  bannerHint: { id: 'banner-hint', bg: TEAM.paleta.czarny.baza, fg: TEAM.kolory.przygaszony },
  open: { id: 'open', bg: TEAM.kolory.ciemny, fg: TEAM.gra.open },
  attackerNumber: {
    id: 'attacker-number',
    bg: TEAM.stroje.domowy.koszulka,
    fg: textOn(TEAM.stroje.domowy.koszulka),
  },
  defenderNumber: {
    id: 'defender-number',
    bg: TEAM.stroje.drugi.koszulka,
    fg: textOn(TEAM.stroje.drugi.koszulka),
  },
} as const satisfies Record<string, TextPair>;

export type NamedColor = { name: string; hex: string };

/** Spłaszcza paletę, role, stroje i sygnały do listy nazwa + hex. */
export function listTeamColors(value: unknown = TEAM, prefix = ''): NamedColor[] {
  if (typeof value === 'string') {
    return value.startsWith('#') ? [{ name: prefix, hex: value }] : [];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => listTeamColors(item, `${prefix}[${index}]`));
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) => {
      if (key === 'logo' || key === 'nazwa' || key === 'skrot') return [];
      const next = prefix ? `${prefix}.${key}` : key;
      return listTeamColors(child, next);
    });
  }
  return [];
}
