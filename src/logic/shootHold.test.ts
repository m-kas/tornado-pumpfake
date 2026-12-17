import { describe, expect, it } from 'vitest';
import {
  KEYBOARD_SHOOT_POINTER_ID,
  beginShoot,
  createShootHoldState,
  endShoot,
} from './shootHold';

describe('shootHold', () => {
  it('pairs shootStart and shootRelease for one pointer', () => {
    let state = createShootHoldState();

    const start = beginShoot(state, 3);
    expect(start.started).toBe(true);
    state = start.state;

    const release = endShoot(state, 3);
    expect(release.released).toBe(true);
    expect(release.state.held).toBe(false);
  });

  it('ignores a second begin while held (sticky lock)', () => {
    let state = createShootHoldState();
    state = beginShoot(state, 1).state;

    const again = beginShoot(state, 2);
    expect(again.started).toBe(false);
    expect(again.state.pointerId).toBe(1);
  });

  it('releases only for the matching pointer id (canvas leave / other finger)', () => {
    let state = createShootHoldState();
    state = beginShoot(state, 7).state;

    expect(endShoot(state, 8).released).toBe(false);
    const release = endShoot(state, 7);
    expect(release.released).toBe(true);
  });

  it('supports keyboard Space via reserved pointer id', () => {
    let state = createShootHoldState();
    state = beginShoot(state, KEYBOARD_SHOOT_POINTER_ID).state;
    expect(endShoot(state, KEYBOARD_SHOOT_POINTER_ID).released).toBe(true);
  });
});
