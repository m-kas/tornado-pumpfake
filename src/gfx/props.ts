import { blank, fillRect, inkOutline } from './grid';

/** 4×4 ball body plus the 1 px outline the floor would otherwise swallow. */
export const BALL = inkOutline([
  '......',
  '.bbbb.',
  '.bscb.',
  '.bsbb.',
  '.bbbb.',
  '......',
]);

/**
 * MONEY BALL: round 6×6, transparent corners, left half white / right red,
 * dark seam + 1 px outline.
 */
export const BALL_MONEY = [
  '..oooo..',
  '.owwwpo.',
  'owwwwppo',
  'owwssppo',
  'owwwwppo',
  '.owwwpo.',
  '..oooo..',
  '........',
];

export const SPARK = ['ww', 'ww'];

export const SHADOW = [
  '..oooooo..',
  '.oooooooo.',
  '..oooooo..',
];

/** Soft ellipse under the net (~16×4). */
export const RIM_SHADOW = [
  '..oooooooooooo..',
  '.oooooooooooooo.',
  'oooooooooooooooo',
  '.oooooooooooooo.',
];

/** ~26×21 white board, dark frame, red square above the rim. */
function board(): string[] {
  const grid = blank(26, 21);
  fillRect(grid, 0, 0, 26, 21, 'o');
  fillRect(grid, 1, 1, 24, 19, 'w');
  // Target square centred above where the rim hangs.
  fillRect(grid, 9, 11, 8, 6, 'k');
  return grid;
}

export const BACKBOARD = board();

/** Hollow oval ~16×5; front lip is 2 px of rim colour. */
export const RIM = [
  '..rrrrrrrrrrrr..',
  '.r............r.',
  'r..............r',
  '.rrrrrrrrrrrrrr.',
  '..rrrrrrrrrrrr..',
];

/** 2 px stem (czarny.swiatlo) from board bottom to the rear rim edge. */
export const RIM_HANDLE = [
  '.hh.',
  '.hh.',
  '.hh.',
];

/**
 * Net: 5–6 white strokes converging ~10 px down, one mid horizontal.
 * No checkerboard / dither. `w` = bialy.baza, `c` = bialy.cien.
 */
export const NET_A = [
  'w..w..w..w..w.w.',
  'w..w..w..w..w.w.',
  'w..w..w..w..w.w.',
  'c..c..c..c..c.c.',
  '.cccccccccccccc.',
  '.w..w..w..w..w..',
  '..w..w..w..w.w..',
  '..c..c..c..c....',
  '...w..w..w.w....',
  '....c..c..c.....',
];

export const NET_B = [
  '.w..w..w..w..w.w',
  'w..w..w..w..w.w.',
  '.w..w..w..w..w.w',
  'c..c..c..c..c.c.',
  '.cccccccccccccc.',
  '..w..w..w..w.w..',
  '..w..w..w..w....',
  '...c..c..c.c....',
  '...w..w..w......',
  '....c..c.c......',
];

/**
 * HUD heart 7×6 (Etap 8e): white highlight top-left, darker red bottom-right.
 * Shadow is a separate 1 px offset draw (obrys).
 * Tokens: k baza, w błysk, d cień czerwieni, s gniazdo.
 */
export const HEART = [
  '.kk.kk.',
  'kwkkkkk',
  'kkkkkkk',
  '.kkkkkd',
  '..kkkd.',
  '...kk..',
];

/** Lost-life socket: same silhouette in czarny.swiatlo, no highlight. */
export const HEART_EMPTY = [
  '.ss.ss.',
  'sssssss',
  'sssssss',
  '.ssssss',
  '..ssss.',
  '...ss..',
];

/** Silhouette used for the 1 px outline-coloured drop shadow. */
export const HEART_SHADOW = [
  '.oo.oo.',
  'ooooooo',
  'ooooooo',
  '.oooooo',
  '..oooo.',
  '...oo..',
];

/** Left / right split halves of {@link HEART}. */
export const HEART_HALF_L = [
  '.kk....',
  'kwkk...',
  'kkkk...',
  '.kkk...',
  '..kk...',
  '...k...',
];

export const HEART_HALF_R = [
  '....kk.',
  '...kkkk',
  '...kkkk',
  '...kkkd',
  '....kd.',
  '.....k.',
];

/** Speaker 11×9 with two waves (Etap 8e). `#` = body, `.` empty. */
export const ICON_SPEAKER = [
  '.....#.....',
  '....##..#..',
  '...###...#.',
  '######.#.#.',
  '######.#.#.',
  '######.#.#.',
  '...###...#.',
  '....##..#..',
  '.....#.....',
];

/** Muted speaker: gray body, waves replaced by a 3×3 red x. */
export const ICON_SPEAKER_OFF = [
  '.....#.....',
  '....##.....',
  '...###.....',
  '######.x.x.',
  '######..x..',
  '######.x.x.',
  '...###.....',
  '....##.....',
  '.....#.....',
];

/** Eighth note 8×10: stem, flag, head. */
export const ICON_NOTE = [
  '....##..',
  '....#.#.',
  '....#..#',
  '....#...',
  '....#...',
  '....#...',
  '..###...',
  '.#####..',
  '.#####..',
  '..###...',
];

/** Muted note 10×10: gray body, 3×3 red x at least 1 px from the head. */
export const ICON_NOTE_OFF = [
  '....##....',
  '....#.#...',
  '....#..#..',
  '....#.....',
  '....#.....',
  '....#.....',
  '..###..x.x',
  '.#####..x.',
  '.#####.x.x',
  '..###.....',
];

/** Action-button icons: 16×16, no player figures. Tokens: w o d g . */
export const ICON_SIZE = 16;
export const ICON_TOKENS = ['.', 'w', 'o', 'd', 'g'] as const;

export const ICON_FAKE = [
  '......g.g.......',
  '................',
  '....g.....g.....',
  '................',
  '....g.....g.....',
  '................',
  '......g.g.......',
  '.......g........',
  '................',
  '......odo.......',
  '.....oodoo......',
  '....ooodooo.....',
  '....ddddddd.....',
  '....ooodooo.....',
  '.....oodoo......',
  '......odo.......',
];

export const ICON_DRIVE = [
  '................',
  '.......ww.......',
  '......wwww......',
  '.....ww..ww.....',
  '....ww....ww....',
  '...ww......ww...',
  '.......ww.......',
  '......wwww......',
  '.....ww..ww.....',
  '....ww....ww....',
  '...ww......ww...',
  '......oooo......',
  '.....oooooo.....',
  '.....dddddd.....',
  '.....oooooo.....',
  '......oooo......',
];

export const ICON_CROSS = [
  '................',
  '..........w.....',
  '..........ww....',
  '..........www...',
  '..wwwwwwwwwwww..',
  '..wwwwwwwwwwww..',
  '..........www...',
  '..........ww....',
  '.....w....w.....',
  '....ww..........',
  '...www..........',
  '..wwwwwwwwwwww..',
  '..wwwwwwwwwwww..',
  '...www..........',
  '....ww..........',
  '.....w..........',
];

/** Red SHOOT button: white only (contrast ≥ 5.1:1 on accent). */
export const ICON_SHOOT = [
  '................',
  '........wwwwww..',
  '.......w......w.',
  '......w.wwwwww..',
  '........w.w.w...',
  '.....w...w.w.w..',
  '.........wwww...',
  '....w...........',
  '................',
  '..w.w...........',
  '.ww.ww..........',
  'www.www.........',
  '................',
  'www.www.........',
  '.ww.ww..........',
  '..w.w...........',
];

export const ACTION_ICONS = {
  fake: ICON_FAKE,
  drive: ICON_DRIVE,
  crossover: ICON_CROSS,
  shoot: ICON_SHOOT,
} as const;

export function fan(frame: 0 | 1, shirt: 'k' | 'w' | 'b'): string[] {
  const arm = frame === 0 ? 's' : '.';
  const down = frame === 0 ? '.' : 's';
  return [
    '.hh.',
    'hssh',
    `.${shirt}${shirt}.`,
    `${arm}..${down}`,
    '.ss.',
  ];
}
