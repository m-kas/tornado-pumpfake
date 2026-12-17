import { BUTTON_AREA_HEIGHT, COURT_HEIGHT, GAME_HEIGHT, GAME_WIDTH } from '../config';

export function isCourtLayoutValid(): boolean {
  return (
    GAME_WIDTH === 180 &&
    GAME_HEIGHT === 320 &&
    COURT_HEIGHT + BUTTON_AREA_HEIGHT === GAME_HEIGHT
  );
}
