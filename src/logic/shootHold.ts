/** Pure shoot hold/release state so stage-0 input can be tested without Phaser. */

export type ShootHoldState = {
  held: boolean;
  pointerId: number | null;
};

export function createShootHoldState(): ShootHoldState {
  return { held: false, pointerId: null };
}

export function beginShoot(
  state: ShootHoldState,
  pointerId: number,
): { state: ShootHoldState; started: boolean } {
  if (state.held) {
    return { state, started: false };
  }
  return {
    state: { held: true, pointerId },
    started: true,
  };
}

export function endShoot(
  state: ShootHoldState,
  pointerId: number,
): { state: ShootHoldState; released: boolean } {
  if (!state.held || state.pointerId !== pointerId) {
    return { state, released: false };
  }
  return {
    state: { held: false, pointerId: null },
    released: true,
  };
}

/** Keyboard Space uses a reserved pointer id so it does not clash with touch ids. */
export const KEYBOARD_SHOOT_POINTER_ID = -1;
