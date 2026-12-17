import type { HairColor, HeightId, SkinTone } from '../data/roster';
import { TEAM } from '../data/team';

/** Sprite height in pixels for a roster height id. */
export const HEIGHT_PX: Record<HeightId, 22 | 24 | 26> = {
  niski: 22,
  sredni: 24,
  wysoki: 26,
};

export type KitId = 'domowy' | 'drugi';

export type SpritePalette = Record<string, string | null>;

/**
 * Tokens used by character grids.
 * Colors come only from TEAM.paleta and TEAM.stroje.
 */
export function actorPalette(kit: KitId, skin: SkinTone, hair: HairColor): SpritePalette {
  const uniform = TEAM.stroje[kit];
  return {
    '.': null,
    o: TEAM.paleta.czarny.obrys,
    h: TEAM.paleta.wlosy[hair],
    s: TEAM.paleta.skora[skin],
    k: uniform.koszulka,
    p: uniform.paski,
    w: uniform.spodenki,
    b: TEAM.paleta.czarny.baza,
    y: TEAM.paleta.czarny.obrys,
    // Attacker: white digits on black jersey. Defender: black digits on white jersey.
    n: kit === 'domowy' ? TEAM.paleta.bialy.swiatlo : TEAM.paleta.czarny.baza,
  };
}

/** Every hex used to paint the court, ball, hoop and crowd. */
export function worldColors(): readonly string[] {
  const p = TEAM.paleta;
  return [
    p.czerwony.cien,
    p.czerwony.baza,
    p.czerwony.swiatlo,
    p.czarny.obrys,
    p.czarny.baza,
    p.czarny.swiatlo,
    p.bialy.cien,
    p.bialy.baza,
    p.bialy.swiatlo,
    p.parkiet.cien,
    p.parkiet.baza,
    p.parkiet.swiatlo,
    p.pole,
    p.pilka.baza,
    p.pilka.cien,
    p.pilka.szwy,
    p.obrecz,
    p.srebrny,
    p.skora[0],
    p.skora[1],
    p.skora[2],
    p.skora[3],
    p.wlosy[0],
    p.wlosy[1],
    p.wlosy[2],
    p.wlosy[3],
    p.wlosy[4],
    TEAM.stroje.domowy.koszulka,
    TEAM.stroje.domowy.paski,
    TEAM.stroje.domowy.spodenki,
    TEAM.stroje.domowy.swiatlo,
    TEAM.stroje.drugi.koszulka,
    TEAM.stroje.drugi.paski,
    TEAM.stroje.drugi.spodenki,
    TEAM.stroje.drugi.cien,
  ];
}
