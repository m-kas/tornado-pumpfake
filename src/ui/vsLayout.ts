/**
 * VS screen geometry (Etap 8b). Rival may be any character (coach in Etap 9).
 */

import { GAME_HEIGHT, GAME_WIDTH } from '../config';

export const VS_DURATION_MS = 2200;
export const VS_SKIP_AFTER_MS = 500;
export const VS_SLIDE_MS = 280;
export const VS_DROP_MS = 200;
export const VS_SHAKE_MS = 150;
export const VS_SHAKE_PX = 2;
export const VS_FLASH_MS = 60;

export const VS_ACTOR_SCALE = 2;
export const VS_PLAYER_FEET_Y = 150;
export const VS_RIVAL_FEET_Y = 150;
export const VS_PLAYER_X = 48;
export const VS_RIVAL_X = GAME_WIDTH - 48;
export const VS_LABEL_Y = 168;
export const VS_SUB_Y = 182;
export const VS_CENTER_X = Math.floor(GAME_WIDTH / 2);
export const VS_CENTER_Y = 100;

export const VS_TITLE = 'VS';
export const VS_FIRST_LABEL = 'PIERWSZY OBROŃCA';

export function vsFitsScreen(): boolean {
  return (
    VS_PLAYER_X > 0 &&
    VS_RIVAL_X < GAME_WIDTH &&
    VS_LABEL_Y < GAME_HEIGHT &&
    VS_SUB_Y < GAME_HEIGHT
  );
}
