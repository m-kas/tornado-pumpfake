import Phaser from 'phaser';
import { CONFIG } from '../config';
import { COACH, GENERIC_RIVAL, ROSTER, handOf, type RosterPlayer } from '../data/roster';
import { TEAM } from '../data/team';
import {
  ATK,
  DEF,
  ACTOR_W,
  attackerFrames,
  attackerKey,
  attackerMirrorFrames,
  attackerMirrorKey,
  defenderFrames,
  defenderKey,
  heightOf,
  lookOf,
  portraitKey,
  portraitOf,
} from './actors';
import { COURT, type CourtInk, courtPixel } from './court';
import {
  FONT_BASE_SIZE,
  FONT_CELL_W,
  FONT_CHAR_ORDER,
  FONT_LINE_HEIGHT,
  GLYPH_H,
  GLYPH_W,
  bitmapFontDataSize,
  boldenGlyphRows,
  glyphAdvance,
  glyphRows,
  glyphXOffset,
} from './fontGlyphs';
import { actorPalette, coachPalette } from './palette';
import { coachFrames } from './coach';
import { COACH_STAR_GRID, COACH_STAR_PALETTE, coachStarTextureKey } from './coachStar';
import { canvasFromImage, hexRgb, installCanvas, installSheet, paintGrid, scaleNearest } from './pixels';
import {
  TITLE_CHARS,
  TITLE_INK,
  TITLE_STAR_FRAMES,
  titleLetterGrid,
  titleLetterTextureKey,
  titleStarTextureKey,
  type TitleFaceMode,
  type TitleInk,
} from './titleLetters';
import {
  BACKBOARD,
  BALL,
  BALL_MONEY,
  HEART,
  HEART_EMPTY,
  HEART_HALF_L,
  HEART_HALF_R,
  HEART_SHADOW,
  ICON_NOTE,
  ICON_NOTE_OFF,
  ICON_SPEAKER,
  ICON_SPEAKER_OFF,
  ICON_CROSS,
  ICON_DRIVE,
  ICON_FAKE,
  ICON_SHOOT,
  NET_A,
  NET_B,
  RIM,
  RIM_HANDLE,
  RIM_SHADOW,
  SHADOW,
  SPARK,
  fan,
} from './props';

export const FONT_LIGHT = 'tpf-5x9';
export const FONT_DARK = 'tpf-5x9-dark';
export const FONT_LIGHT_BOLD = 'tpf-5x9-bold';
/** BitmapText size that draws the 5×11 glyphs at 1:1 width (cell is 6 px). Multiples stay crisp. */
export const PIXEL = FONT_BASE_SIZE;

export const TEX_COURT = 'px-court';
export const TEX_MARK = 'px-mark-floor';
export const TEX_CROWD = 'px-crowd';
export const TEX_BOARD = 'px-board';
export const TEX_RIM = 'px-rim';
export const TEX_NET = 'px-net';
export const TEX_BALL = 'px-ball';
export const TEX_BALL_MONEY = 'px-ball-money';
export const TEX_SHADOW = 'px-shadow';
export const TEX_RIM_SHADOW = 'px-rim-shadow';
export const TEX_SPARK = 'px-spark';
export const TEX_HEART = 'px-heart';
export const TEX_HEART_EMPTY = 'px-heart-empty';
export const TEX_HEART_HALF_L = 'px-heart-half-l';
export const TEX_HEART_HALF_R = 'px-heart-half-r';
export const TEX_HEART_SHADOW = 'px-heart-shadow';
export const TEX_SPEAKER = 'px-icon-speaker';
export const TEX_SPEAKER_OFF = 'px-icon-speaker-off';
export const TEX_NOTE = 'px-icon-note';
export const TEX_NOTE_OFF = 'px-icon-note-off';

const ICON_KEYS = {
  fake: 'px-icon-fake',
  crossover: 'px-icon-cross',
  drive: 'px-icon-drive',
  shoot: 'px-icon-shoot',
} as const;

export function iconKey(action: keyof typeof ICON_KEYS): string {
  return ICON_KEYS[action];
}

const CELL_W = FONT_CELL_W;
const BOLD_GLYPH_W = GLYPH_W + 1;
const BOLD_CELL_W = BOLD_GLYPH_W + 1;
const CELL_H = FONT_LINE_HEIGHT;
const FONT_COLS = 16;

function installFont(scene: Phaser.Scene, key: string, color: string, bold = false): void {
  if (scene.textures.exists(key)) return;
  const chars = FONT_CHAR_ORDER;
  const rows = Math.ceil(chars.length / FONT_COLS);
  const cellW = bold ? BOLD_CELL_W : CELL_W;
  const glyphW = bold ? BOLD_GLYPH_W : GLYPH_W;
  const image = new ImageData(FONT_COLS * cellW, rows * CELL_H);
  const palette = { '#': color, '.': null };
  for (let i = 0; i < chars.length; i += 1) {
    const glyph = glyphRows(chars[i] ?? '');
    if (!glyph) continue;
    const base = glyph.map((line) => line.padEnd(GLYPH_W, '.').slice(0, GLYPH_W));
    const stroked = bold ? boldenGlyphRows(base) : base;
    const full = stroked.map((line) => line.padEnd(glyphW, '.').slice(0, glyphW));
    while (full.length < GLYPH_H) full.push('.'.repeat(glyphW));
    const col = i % FONT_COLS;
    const row = Math.floor(i / FONT_COLS);
    paintGrid(image, full, col * cellW, row * CELL_H, palette);
  }
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')?.putImageData(image, 0, 0);
  scene.textures.addCanvas(key, canvas);
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
  // Runtime returns { data, frame, texture }; Phaser's .d.ts types it as BitmapFontData alone.
  const parsed = Phaser.GameObjects.RetroFont.Parse(scene, {
    image: key,
    width: cellW,
    height: CELL_H,
    chars,
    charsPerRow: FONT_COLS,
    spacing: { x: 0, y: 0 },
  }) as unknown as {
    data: { size: number; chars: Record<number, { xAdvance: number; xOffset: number }> };
    frame: null;
    texture: string;
  };
  // Parse sets data.size to the cell width (7 for bold). Default BitmapText size is 6,
  // so a bold face would otherwise render at 6/7. Keep the regular base size.
  parsed.data.size = bitmapFontDataSize(cellW);
  // Proportional metrics: xOffset skips leading empties; xAdvance = ink width + gap.
  for (const ch of chars) {
    const entry = parsed.data.chars[ch.charCodeAt(0)];
    if (!entry) continue;
    entry.xOffset = glyphXOffset(ch, bold);
    entry.xAdvance = glyphAdvance(ch, bold);
  }
  scene.cache.bitmapFont.add(key, parsed);
}

function courtColors(): Record<CourtInk, string> {
  const p = TEAM.paleta;
  return {
    stands: p.czarny.baza,
    ad: p.czerwony.cien,
    adLight: p.bialy.baza,
    wood: p.parkiet.baza,
    gap: p.parkiet.cien,
    edge: p.parkiet.swiatlo,
    paint: p.pole,
    line: p.bialy.baza,
  };
}

function installCourt(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEX_COURT)) return;
  const image = new ImageData(COURT.width, COURT.height);
  const colors = courtColors();
  for (let y = 0; y < COURT.height; y += 1) {
    for (let x = 0; x < COURT.width; x += 1) {
      const [r, g, b] = hexRgb(colors[courtPixel(x, y)]);
      const i = (y * COURT.width + x) * 4;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = 255;
    }
  }
  installCanvas(scene, TEX_COURT, canvasFromImage(image));
}

function installCrowd(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEX_CROWD)) return;
  const w = COURT.width;
  // Crowd strip fits entirely above the boards (boardsTop = 30, HUD ends at 20).
  const h = 10;
  const image = new ImageData(w * 2, h);
  const p = TEAM.paleta;
  const palette = {
    '.': null,
    h: p.wlosy[0],
    s: p.skora[1],
    k: p.czerwony.baza,
    w: p.bialy.baza,
    b: p.czarny.swiatlo,
    o: p.czarny.obrys,
  };
  for (const frame of [0, 1] as const) {
    let n = 0;
    for (let x = 2; x < w - 6; x += 7) {
      if (x > 68 && x < 110) continue;
      const shirt = (['k', 'w', 'b'] as const)[n % 3] ?? 'k';
      const grid = fan(frame, shirt);
      paintGrid(image, grid, frame * w + x, n % 2 === 0 ? 0 : 5, palette);
      n += 1;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')?.putImageData(image, 0, 0);
  const texture = scene.textures.addCanvas(TEX_CROWD, canvas);
  if (!texture) return;
  scene.textures.addSpriteSheet('', texture, { frameWidth: w, frameHeight: h });
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  if (!scene.anims.exists('crowd-bob')) {
    scene.anims.create({
      key: 'crowd-bob',
      frames: scene.anims.generateFrameNumbers(TEX_CROWD, { frames: [0, 1] }),
      frameRate: 2,
      repeat: -1,
    });
  }
}

function installFloorMark(scene: Phaser.Scene): void {
  if (scene.textures.exists(TEX_MARK) || !scene.textures.exists('team-znak')) return;
  const source = scene.textures.get('team-znak').getSourceImage() as HTMLImageElement;
  const canvas = scaleNearest(source, COURT.markW, COURT.markH);
  installCanvas(scene, TEX_MARK, canvas);
}

function addAnims(scene: Phaser.Scene, texture: string, kind: 'atk' | 'def'): void {
  const make = (
    name: string,
    frames: number[],
    frameRate: number,
    repeat: number,
  ): void => {
    const key = `${texture}:${name}`;
    if (scene.anims.exists(key)) return;
    scene.anims.create({
      key,
      frames: scene.anims.generateFrameNumbers(texture, { frames }),
      frameRate,
      repeat,
    });
  };
  if (kind === 'atk') {
    make('dribble', [ATK.dribbleA, ATK.dribbleB], 6, -1);
    make('crossover', [ATK.crossA, ATK.crossB], 1000 / (CONFIG.crossoverAnimMs / 2), 0);
    // Pump-fake: set / face / pump / back. CourtActors drives frames mid-ball-move;
    // this clip is a fallback if the anim is played without manual overrides.
    {
      const key = `${texture}:fake`;
      if (!scene.anims.exists(key)) {
        const total = CONFIG.fakeAnimMs;
        const rise = total * CONFIG.fakeAnimPumpShare;
        const fall = total * CONFIG.fakeAnimBackShare;
        scene.anims.create({
          key,
          frames: [
            { key: texture, frame: ATK.fakeSet, duration: total * CONFIG.fakeAnimSetShare },
            { key: texture, frame: ATK.fakeFace, duration: rise * 0.5 },
            { key: texture, frame: ATK.fakePump, duration: rise * 0.5 },
            { key: texture, frame: ATK.fakeFace, duration: fall * 0.5 },
            { key: texture, frame: ATK.fakeBack, duration: fall * 0.5 },
          ],
          repeat: 0,
        });
      }
    }
    make('gather', [ATK.gather], 1, -1);
    make('release', [ATK.release], 1, -1);
    make('followThrough', [ATK.followThrough], 1, -1);
    make('land', [ATK.land], 1, -1);
    make('layup', [ATK.layupA, ATK.layupB], 1000 / (CONFIG.driveAnimMs / 2), 0);
    return;
  }
  make('ready', [0, 1], 4, -1);
  make('slide', [2, 3], 8, -1);
  make('jump', [4], 1, -1);
  make('block', [5], 1, -1);
  make('leanL', [6], 1, -1);
  make('leanR', [7], 1, -1);
  // ZACHWIANY: two frames every 120 ms.
  make('stagger', [DEF.staggerA, DEF.staggerB], 1000 / 120, -1);
  make('fall', [DEF.fall], 1, -1);
}

function installPeople(scene: Phaser.Scene): void {
  const people: RosterPlayer[] = [...ROSTER, GENERIC_RIVAL];
  for (const player of people) {
    const look = lookOf(player);
    const height = heightOf(player);
    const hand = handOf(player);
    const atk = attackerFrames(height, player.nr, hand, look.fryzura);
    const atkMirror = attackerMirrorFrames(height, player.nr, hand, look.fryzura);
    const def = defenderFrames(height, player.nr, look.fryzura);
    const atkKey = attackerKey(player.id);
    const defKey = defenderKey(player.id);
    const palette = actorPalette('domowy', look.skin, look.hair);
    installSheet(scene, atkKey, atk, palette);
    installSheet(scene, attackerMirrorKey(player.id), atkMirror, palette);
    installSheet(scene, defKey, def, actorPalette('drugi', look.skin, look.hair));
    const portrait = portraitOf(atk[0] ?? []);
    while (portrait.length < 16) portrait.push('.'.repeat(ACTOR_W));
    installSheet(scene, portraitKey(player.id), [portrait], palette);
    addAnims(scene, atkKey, 'atk');
    addAnims(scene, attackerMirrorKey(player.id), 'atk');
    addAnims(scene, defKey, 'def');
  }

  const look = lookOf(COACH);
  const height = heightOf(COACH);
  const frames = coachFrames(height, String(COACH.nr), look.fryzura);
  const defKey = defenderKey(COACH.id);
  installSheet(scene, defKey, frames, coachPalette(look.skin, look.hair));
  const portrait = portraitOf(frames[0] ?? []);
  while (portrait.length < 16) portrait.push('.'.repeat(ACTOR_W));
  installSheet(scene, portraitKey(COACH.id), [portrait], coachPalette(look.skin, look.hair));
  addAnims(scene, defKey, 'def');
}

function installProps(scene: Phaser.Scene): void {
  const p = TEAM.paleta;
  const ball = { '.': null, o: p.czarny.obrys, b: p.pilka.baza, c: p.pilka.cien, s: p.pilka.szwy };
  const money = {
    '.': null,
    o: p.czarny.obrys,
    w: p.bialy.swiatlo,
    p: p.czerwony.baza,
    s: p.czarny.baza,
  };
  const ink = {
    '.': null,
    o: p.czarny.obrys,
    w: p.bialy.baza,
    r: p.obrecz,
    h: p.czarny.swiatlo,
    k: p.czerwony.baza,
  };
  const icon = {
    '.': null,
    w: p.bialy.baza,
    o: p.pilka.baza,
    d: p.pilka.szwy,
    g: TEAM.kolory.przygaszony,
  };
  installSheet(scene, TEX_BALL, [BALL], ball);
  installSheet(scene, TEX_BALL_MONEY, [BALL_MONEY], money);
  installSheet(scene, TEX_SPARK, [SPARK], { '.': null, w: p.bialy.swiatlo });
  installSheet(scene, TEX_SHADOW, [SHADOW], { '.': null, o: p.czarny.obrys }, 150);
  // ~40% opacity ellipse under the net.
  installSheet(scene, TEX_RIM_SHADOW, [RIM_SHADOW], { '.': null, o: p.czarny.obrys }, 102);
  installSheet(scene, TEX_BOARD, [BACKBOARD], ink);
  installSheet(scene, TEX_RIM, [RIM], ink);
  installSheet(scene, 'px-rim-handle', [RIM_HANDLE], ink);
  installSheet(scene, TEX_NET, [NET_A, NET_B], { '.': null, w: p.bialy.baza, c: p.bialy.cien });
  const heartInk = {
    '.': null,
    o: p.czarny.obrys,
    k: p.czerwony.baza,
    w: p.bialy.swiatlo,
    d: p.czerwony.cien,
    s: p.czarny.swiatlo,
  };
  installSheet(scene, TEX_HEART, [HEART], heartInk);
  installSheet(scene, TEX_HEART_EMPTY, [HEART_EMPTY], heartInk);
  installSheet(scene, TEX_HEART_HALF_L, [HEART_HALF_L], heartInk);
  installSheet(scene, TEX_HEART_HALF_R, [HEART_HALF_R], heartInk);
  installSheet(scene, TEX_HEART_SHADOW, [HEART_SHADOW], heartInk);
  const soundOn = { '.': null, '#': TEAM.kolory.jasny, x: p.czerwony.swiatlo };
  const soundOff = { '.': null, '#': TEAM.kolory.przygaszony, x: p.czerwony.swiatlo };
  installSheet(scene, TEX_SPEAKER, [ICON_SPEAKER], soundOn);
  installSheet(scene, TEX_SPEAKER_OFF, [ICON_SPEAKER_OFF], soundOff);
  installSheet(scene, TEX_NOTE, [ICON_NOTE], soundOn);
  installSheet(scene, TEX_NOTE_OFF, [ICON_NOTE_OFF], soundOff);
  installSheet(scene, ICON_KEYS.fake, [ICON_FAKE], icon);
  installSheet(scene, ICON_KEYS.crossover, [ICON_CROSS], icon);
  installSheet(scene, ICON_KEYS.drive, [ICON_DRIVE], icon);
  installSheet(scene, ICON_KEYS.shoot, [ICON_SHOOT], icon);
  if (!scene.anims.exists('net-shake')) {
    scene.anims.create({
      key: 'net-shake',
      frames: scene.anims.generateFrameNumbers(TEX_NET, { frames: [0, 1] }),
      frameRate: 12,
      repeat: 2,
    });
  }
}

/** Character grids become textures once, before the first scene that draws them. */
export function installPixelArt(scene: Phaser.Scene): void {
  installFont(scene, FONT_LIGHT, TEAM.paleta.bialy.swiatlo);
  installFont(scene, FONT_LIGHT_BOLD, TEAM.paleta.bialy.swiatlo, true);
  installFont(scene, FONT_DARK, TEAM.kolory.ciemny);
  installCourt(scene);
  installCrowd(scene);
  installFloorMark(scene);
  installProps(scene);
  installPeople(scene);
  installTitleArt(scene);
  installCoachStar(scene);
}

function installCoachStar(scene: Phaser.Scene): void {
  const key = coachStarTextureKey();
  if (scene.textures.exists(key)) return;
  const image = new ImageData(COACH_STAR_GRID[0]?.length ?? 1, COACH_STAR_GRID.length);
  paintGrid(image, [...COACH_STAR_GRID], 0, 0, COACH_STAR_PALETTE);
  installCanvas(scene, key, canvasFromImage(image));
}

function titleGridToRows(grid: TitleInk[][]): string[] {
  return grid.map((row) => row.join(''));
}

function installTitleArt(scene: Phaser.Scene): void {
  const palette: Record<string, string | null> = { '.': null, ...TITLE_INK };
  const modes: TitleFaceMode[] = ['rest', 'gold', 'white'];
  for (const ch of TITLE_CHARS) {
    for (const mode of modes) {
      const key = titleLetterTextureKey(ch, mode);
      if (scene.textures.exists(key)) continue;
      const grid = titleLetterGrid(ch, mode);
      const rows = titleGridToRows(grid);
      const image = new ImageData(grid[0]?.length ?? 1, grid.length);
      paintGrid(image, rows, 0, 0, palette);
      installCanvas(scene, key, canvasFromImage(image));
    }
  }
  TITLE_STAR_FRAMES.forEach((frame, index) => {
    const key = titleStarTextureKey(index as 0 | 1);
    if (scene.textures.exists(key)) return;
    const rows = titleGridToRows(frame);
    const image = new ImageData(5, 5);
    paintGrid(image, rows, 0, 0, palette);
    installCanvas(scene, key, canvasFromImage(image));
  });
}
