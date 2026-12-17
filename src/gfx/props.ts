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

export const BALL_MONEY = inkOutline([
  '......',
  '.wwww.',
  '.wpkw.',
  '.wpww.',
  '.wwww.',
  '......',
]);

export const SPARK = ['ww', 'ww'];

export const SHADOW = [
  '..oooooo..',
  '.oooooooo.',
  '..oooooo..',
];

export const RIM_SHADOW = [
  '...oooooooooo...',
  '.oooooooooooooo.',
  'oooooooooooooooo',
  '.oooooooooooooo.',
  '...oooooooooo...',
];

function board(): string[] {
  const grid = blank(32, 30);
  fillRect(grid, 0, 0, 32, 30, 'o');
  fillRect(grid, 1, 1, 30, 28, 'w');
  return grid;
}

export const BACKBOARD = board();

/** Thin orange oval with an empty centre. */
export const RIM = [
  '....rrrrrr....',
  '...r......r...',
  '..r........r..',
  '...r......r...',
  '....rrrrrr....',
];

/** 2 px stem from the rim up to the backboard. */
export const RIM_HANDLE = [
  '.rr.',
  '.rr.',
];

export const NET_A = [
  'w.w.w.w.w.w.',
  '.w.w.w.w.w.w',
  'w.w.w.w.w.w.',
  '.w.w.w.w.w.w',
  'w.w.w.w.w.w.',
  '..w.w.w.w.w.',
  '...w.w.w.w..',
  '....w.w.w...',
];

export const NET_B = [
  '.w.w.w.w.w.w',
  'w.w.w.w.w.w.',
  '.w.w.w.w.w.w',
  'w.w.w.w.w.w.',
  '.w.w.w.w.w.w',
  '.w.w.w.w.w..',
  '..w.w.w.w...',
  '...w.w.w....',
];

export const HEART = inkOutline([
  '.k.k.',
  'kkkkk',
  'kkkkk',
  '.kkk.',
  '..k..',
]);

export const HEART_EMPTY = [
  '.o.o.',
  'o...o',
  'o...o',
  '.o.o.',
  '..o..',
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
