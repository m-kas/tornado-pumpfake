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
  const waist = kit === 'domowy' ? TEAM.stroje.domowy.swiatlo : TEAM.stroje.drugi.cien;
  return {
    '.': null,
    o: TEAM.paleta.czarny.obrys,
    h: TEAM.paleta.wlosy[hair],
    l: TEAM.paleta.wlosyPolysk[hair],
    s: TEAM.paleta.skora[skin],
    d: TEAM.paleta.skoraCien[skin],
    k: uniform.koszulka,
    p: uniform.paski,
    t: TEAM.paleta.czerwony.baza,
    w: uniform.spodenki,
    m: TEAM.paleta.czerwony.baza,
    u: waist,
    b: TEAM.paleta.czarny.baza,
    a: TEAM.paleta.czerwony.baza,
    e: TEAM.paleta.bialy.baza,
    c: TEAM.paleta.bialy.baza,
    r: TEAM.paleta.bialy.baza,
    // White-kit cloth shade. Home kit maps it to jersey so the same grid works.
    f: kit === 'drugi' ? TEAM.stroje.drugi.cien : uniform.koszulka,
    y: TEAM.paleta.czarny.obrys,
    // Attacker: white digits on black jersey. Defender: black digits on white jersey.
    n: kit === 'domowy' ? TEAM.paleta.bialy.swiatlo : TEAM.paleta.czarny.baza,
  };
}

/** Coach tracksuit tokens. Colors come only from TEAM.stroje.trener and TEAM.paleta. */
export function coachPalette(skin: SkinTone, hair: HairColor): SpritePalette {
  const kit = TEAM.stroje.trener;
  return {
    '.': null,
    o: TEAM.paleta.czarny.obrys,
    h: TEAM.paleta.wlosy[hair],
    l: TEAM.paleta.wlosyPolysk[hair],
    s: TEAM.paleta.skora[skin],
    d: TEAM.paleta.skoraCien[skin],
    k: kit.dres,
    p: kit.lampasy,
    t: kit.lampasy,
    w: kit.dres,
    m: kit.lampasy,
    u: TEAM.paleta.czarny.swiatlo,
    b: TEAM.paleta.czarny.baza,
    a: TEAM.paleta.czerwony.baza,
    e: TEAM.paleta.bialy.baza,
    c: TEAM.paleta.bialy.baza,
    r: TEAM.paleta.bialy.baza,
    f: kit.dres,
    y: TEAM.paleta.czarny.obrys,
    n: TEAM.paleta.bialy.swiatlo,
    g: kit.gwizdek,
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
    ...p.parkietJasny,
    ...p.parkietCiemny,
    p.pole,
    ...p.poleDeski,
    p.liniaSzczelina,
    p.pilka.baza,
    p.pilka.cien,
    p.pilka.szwy,
    p.obrecz,
    p.srebrny,
    p.skora[0],
    p.skora[1],
    p.skora[2],
    p.skora[3],
    p.skoraCien[0],
    p.skoraCien[1],
    p.skoraCien[2],
    p.skoraCien[3],
    p.wlosy[0],
    p.wlosy[1],
    p.wlosy[2],
    p.wlosy[3],
    p.wlosy[4],
    p.wlosyPolysk[0],
    p.wlosyPolysk[1],
    p.wlosyPolysk[2],
    p.wlosyPolysk[3],
    p.wlosyPolysk[4],
    TEAM.stroje.domowy.koszulka,
    TEAM.stroje.domowy.paski,
    TEAM.stroje.domowy.spodenki,
    TEAM.stroje.domowy.swiatlo,
    TEAM.stroje.drugi.koszulka,
    TEAM.stroje.drugi.paski,
    TEAM.stroje.drugi.spodenki,
    TEAM.stroje.drugi.cien,
    TEAM.stroje.trener.dres,
    TEAM.stroje.trener.lampasy,
    TEAM.stroje.trener.gwizdek,
  ];
}
