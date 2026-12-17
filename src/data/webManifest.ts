import { TEAM } from './team';

/** Kolory paska przeglądarki i manifestu. Wartości wyłącznie z team.ts. */
export const THEME_COLOR = TEAM.kolory.ciemny;

export function webManifest(): {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  background_color: string;
  theme_color: string;
  icons: Array<{ src: string; sizes: string; type: string; purpose: string }>;
} {
  return {
    name: 'Tornado Pumpfake',
    short_name: TEAM.skrot,
    start_url: './',
    scope: './',
    display: 'standalone',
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
