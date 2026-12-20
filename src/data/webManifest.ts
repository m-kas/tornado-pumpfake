import { TEAM } from './team';

/** Kolory paska przeglądarki i manifestu. Wartości wyłącznie z team.ts. */
export const THEME_COLOR = TEAM.kolory.ciemny;

export const PAGE_DESCRIPTION =
  'Pixelowa koszykówka 1 na 1: wybierz zawodnika Tornado Rzeszów i zdobądź punkty przeciwko obrońcy.';

export function webManifest(): {
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  scope: string;
  display: string;
  orientation: string;
  background_color: string;
  theme_color: string;
  icons: Array<{ src: string; sizes: string; type: string; purpose: string }>;
} {
  return {
    name: 'Tornado Pumpfake',
    short_name: TEAM.skrot,
    description: PAGE_DESCRIPTION,
    start_url: './',
    scope: './',
    display: 'fullscreen',
    orientation: 'portrait',
    background_color: TEAM.kolory.ciemny,
    theme_color: THEME_COLOR,
    icons: [
      { src: 'team/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'team/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'team/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: 'team/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: 'team/apple-touch-icon.png', sizes: '180x180', type: 'image/png', purpose: 'any' },
      { src: 'team/znak-32.png', sizes: '32x32', type: 'image/png', purpose: 'any' },
      { src: 'team/znak-16.png', sizes: '16x16', type: 'image/png', purpose: 'any' },
      { src: TEAM.logo.pelne, sizes: '1743x1620', type: 'image/png', purpose: 'any' },
    ],
  };
}
