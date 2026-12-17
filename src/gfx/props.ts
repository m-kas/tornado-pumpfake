import { blank, fillRect, hLine, inkOutline, plot, vLine } from './grid';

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

export const RIM = inkOutline([
  '..rrrrrrrrrr..',
  '.r..........r.',
  'r............r',
  '.r..........r.',
  '..rrrrrrrrrr..',
]);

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

const ICON = 12;

function iconBase(): string[] {
  return blank(ICON, ICON);
}

export const ICON_FAKE = (() => {
  const g = iconBase();
  fillRect(g, 4, 1, 4, 3, 's');
  fillRect(g, 4, 1, 4, 1, 'h');
  vLine(g, 2, 2, 4, 's');
  vLine(g, 9, 2, 4, 's');
  fillRect(g, 4, 4, 4, 4, 'k');
  vLine(g, 4, 8, 3, 's');
  vLine(g, 7, 8, 3, 's');
  return inkOutline(g);
})();

export const ICON_CROSS = (() => {
  const g = iconBase();
  hLine(g, 1, 3, 10, 'w');
  plot(g, 1, 2, 'w');
  plot(g, 2, 2, 'w');
  plot(g, 1, 4, 'w');
  plot(g, 2, 4, 'w');
  hLine(g, 1, 8, 10, 'w');
  plot(g, 9, 7, 'w');
  plot(g, 10, 7, 'w');
  plot(g, 9, 9, 'w');
  plot(g, 10, 9, 'w');
  return inkOutline(g);
})();

export const ICON_DRIVE = (() => {
  const g = iconBase();
  fillRect(g, 7, 0, 3, 3, 's');
  fillRect(g, 6, 3, 4, 3, 'k');
  vLine(g, 6, 6, 3, 's');
  vLine(g, 9, 5, 4, 's');
  plot(g, 4, 4, 'b');
  plot(g, 5, 5, 'b');
  plot(g, 3, 3, 'b');
  return inkOutline(g);
})();

export const ICON_SHOOT = (() => {
  const g = iconBase();
  fillRect(g, 5, 1, 2, 2, 'b');
  plot(g, 4, 4, 'o');
  plot(g, 6, 6, 'o');
  plot(g, 5, 8, 'o');
  hLine(g, 2, 10, 8, 'r');
  plot(g, 2, 9, 'r');
  plot(g, 9, 9, 'r');
  return g;
})();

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
