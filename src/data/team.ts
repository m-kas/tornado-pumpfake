/**
 * Barwy i logo Tornado Rzeszów. Jedyny plik, w którym wolno wpisać kolor.
 * Czerwień z pliku logo (#DA251D) nie wchodzi do palety powierzchni.
 */
export const TEAM = {
  nazwa: 'Tornado Rzeszów',
  skrot: 'TOR',
  paleta: {
    czerwony: { cien: '#7E1A1C', baza: '#C42420', swiatlo: '#E8503A' },
    czarny: { obrys: '#0B0B0D', baza: '#1C1D22', swiatlo: '#3A3C45' },
    bialy: { cien: '#C9C6BF', baza: '#F2F0EB', swiatlo: '#FFFFFF' },
    parkiet: { cien: '#9A6A3C', baza: '#B9844F', swiatlo: '#D3A06A' },
    parkietJasny: ['#8F6038', '#A47043', '#AF7A4A', '#B9844F', '#C28E58', '#CC9962', '#D7A66F'],
    parkietCiemny: ['#7C4A2A', '#8D5632', '#965E38', '#9F673F', '#A87047', '#B07A50', '#B88458'],
    pole: '#8E2A25',
    poleDeski: ['#6E1F1C', '#7E2521', '#8E2A25', '#98312B', '#A33A32'],
    liniaSzczelina: '#D9D5CC',
    pilka: { baza: '#E87C18', cien: '#C84F1B', szwy: '#1F1A17' },
    obrecz: '#E46613',
    srebrny: '#C2C1C1',
    skora: ['#F3D2B5', '#E0AC85', '#C9916A', '#7A4A32'],
    skoraCien: ['#E0AC85', '#C9916A', '#7A4A32', '#5A3524'],
    wlosy: ['#1A1714', '#3B2618', '#6B4426', '#D9B05C', '#A9502C'],
    wlosyPolysk: ['#2E2A27', '#5A3A22', '#8A5A34', '#F0D08A', '#C8703F'],
  },
  kolory: {
    ciemny: '#141519',
    glowny: '#24262D',
    linia: '#3A3D47',
    jasny: '#F2F0EB',
    przygaszony: '#9A9BA3',
    akcent: '#C42420',
    drugi: '#F2F0EB',
  },
  stroje: {
    domowy: { koszulka: '#1C1D22', paski: '#C42420', spodenki: '#1C1D22', swiatlo: '#3A3C45' },
    drugi: { koszulka: '#F2F0EB', paski: '#C42420', spodenki: '#F2F0EB', cien: '#C9C6BF' },
    trener: { dres: '#1C1D22', lampasy: '#C42420', gwizdek: '#C2C1C1' },
  },
  gra: {
    strefaZielona: '#3DDC6E',
    krawedzZielonej: '#FFFFFF',
    strefaZolta: '#F4C430',
    // Przygaszona czerwień strefy pudła na pasku (jak w planie).
    strefaSlaba: '#7A2E2A',
    // Jaskrawy napis PUDŁO / sygnały pudła. Nie barwa stroju.
    napisPudlo: '#EF4444',
    open: '#3DDC6E',
  },
  logo: {
    pelne: 'team/logo.png',
    menu: 'team/logo-64.png',
    znak: 'team/znak-24.png',
  },
} as const;

/**
 * Kolory samego pliku logo.png. Nie malować nimi boiska, przycisków ani napisów.
 * Czerwień znaku klubu zostaje tylko w logo.
 */
export const LOGO_BARWY = {
  czarny: '#111214',
  bialy: '#FFFFFF',
  czerwien: '#DA251D',
  pilka: '#E87C18',
  pilka2: '#E46613',
  cienPilki: '#C84F1B',
  szary: '#C2C1C1',
} as const;

/** Phaser fill colors are numbers; convert #RRGGBB once at the call site. */
export function hexToNumber(hex: string): number {
  const normalized = hex.startsWith('#') ? hex.slice(1) : hex;
  return Number.parseInt(normalized, 16);
}
