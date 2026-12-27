import { describe, expect, it } from 'vitest';
import { listTeamColors, relativeLuminance } from '../data/contrast';
import { TEAM } from '../data/team';
import {
  COURT,
  FLOOR_BOTTOM,
  FLOOR_TOP,
  PLANK_W,
  courtColor,
  courtImage,
  courtPixel,
  isCourtLine,
  paintSpan,
  plankCount,
  plankJoints,
  inSelectLamp,
  selectFloorColor,
  selectLampColor,
  selectStageColor,
  SELECT_FLOOR_BOTTOM,
  SELECT_FLOOR_TOP,
  SELECT_LAMP_CX,
  SELECT_LAMP_CY,
  SELECT_LAMP_RX,
  SELECT_LAMP_RY,
  SELECT_WALL_TOP,
} from './court';
import {
  SELECT_ACTOR_CX,
  SELECT_ACTOR_FEET_Y,
  SELECT_STAGE_BOTTOM,
  SELECT_STAGE_TOP,
  selectActorFitsStage,
} from '../ui/selectLayout';

function lineMaskHash(): { count: number; hash: string } {
  const keys: string[] = [];
  for (let y = 0; y < COURT.height; y += 1) {
    for (let x = 0; x < COURT.width; x += 1) {
      if (courtPixel(x, y) === 'line') keys.push(`${x},${y}`);
    }
  }
  let h = 2166136261;
  for (const key of keys) {
    for (let i = 0; i < key.length; i += 1) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
  }
  return { count: keys.length, hash: (h >>> 0).toString(16) };
}

function onPaintEdge(x: number, y: number): boolean {
  const span = paintSpan(y);
  if (!span) return false;
  if (y === COURT.paintBottom && x >= span.x0 && x <= span.x1) return true;
  return x === span.x0 || x === span.x1;
}

describe('court floor planks', () => {
  it('paints the same court image on two calls', () => {
    expect(courtImage()).toEqual(courtImage());
  });

  it('keeps the court line mask unchanged', () => {
    expect(lineMaskHash()).toEqual({ count: 693, hash: '3e3b3cc0' });
    for (let y = 0; y < COURT.height; y += 1) {
      for (let x = 0; x < COURT.width; x += 1) {
        const line = y === COURT.baselineY || onPaintEdge(x, y) || isCourtLine(x, y);
        expect(courtPixel(x, y) === 'line', `${x},${y}`).toBe(line);
      }
    }
  });

  it('uses only team palette colors on the court and the select floor', () => {
    const allowed = new Set(listTeamColors().map((entry) => entry.hex.toLowerCase()));
    for (const hex of courtImage()) {
      expect(allowed.has(hex.toLowerCase()), hex).toBe(true);
    }
    for (let y = SELECT_WALL_TOP; y <= SELECT_FLOOR_BOTTOM; y += 1) {
      for (let x = 0; x < COURT.width; x += 1) {
        expect(allowed.has(selectStageColor(x, y).toLowerCase()), `${x},${y}`).toBe(true);
        expect(allowed.has(selectFloorColor(x, y).toLowerCase())).toBe(true);
        expect(allowed.has(selectLampColor(x, y).toLowerCase())).toBe(true);
      }
    }
    for (const hex of [
      ...TEAM.paleta.parkietJasny,
      ...TEAM.paleta.parkietCiemny,
      ...TEAM.paleta.poleDeski,
      TEAM.paleta.liniaSzczelina,
    ]) {
      expect(allowed.has(hex.toLowerCase()), hex).toBe(true);
    }
  });

  it('gives every plank at least two joints on the court height', () => {
    expect(PLANK_W).toBe(6);
    expect(COURT.width % PLANK_W).toBe(0);
    for (let plank = 0; plank < plankCount(); plank += 1) {
      const joints = plankJoints(plank).filter((y) => y >= FLOOR_TOP && y <= FLOOR_BOTTOM);
      expect(joints.length, `plank ${plank}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('keeps neighboring planks from sharing a joint row', () => {
    for (let plank = 1; plank < plankCount(); plank += 1) {
      const left = new Set(
        plankJoints(plank - 1).filter((y) => y >= FLOOR_TOP && y <= FLOOR_BOTTOM),
      );
      for (const y of plankJoints(plank)) {
        if (y < FLOOR_TOP || y > FLOOR_BOTTOM) continue;
        expect(left.has(y), `planks ${plank - 1}/${plank} joint ${y}`).toBe(false);
      }
    }
  });

  it('paints a gap-crossing line with the seam line color', () => {
    let crossed = 0;
    for (let y = COURT.baselineY + 1; y < COURT.height; y += 1) {
      for (let x = 0; x < COURT.width; x += 1) {
        if (courtPixel(x, y) !== 'line') continue;
        if (x % PLANK_W !== 0) {
          expect(courtColor(x, y)).toBe(TEAM.paleta.bialy.baza);
          continue;
        }
        expect(courtColor(x, y)).toBe(TEAM.paleta.liniaSzczelina);
        crossed += 1;
      }
    }
    expect(crossed).toBeGreaterThan(0);
  });
});

describe('select stage lamp', () => {
  it('keeps the lamp circle entirely inside the stage', () => {
    expect(SELECT_LAMP_CX - SELECT_LAMP_RX).toBeGreaterThanOrEqual(0);
    expect(SELECT_LAMP_CX + SELECT_LAMP_RX).toBeLessThanOrEqual(COURT.width);
    expect(SELECT_LAMP_CY - SELECT_LAMP_RY).toBeGreaterThanOrEqual(SELECT_STAGE_TOP);
    expect(SELECT_LAMP_CY + SELECT_LAMP_RY).toBeLessThanOrEqual(SELECT_STAGE_BOTTOM);
    for (let y = SELECT_STAGE_TOP; y < SELECT_STAGE_BOTTOM; y += 1) {
      for (let x = 0; x < COURT.width; x += 1) {
        if (!inSelectLamp(x, y)) continue;
        expect(y).toBeGreaterThanOrEqual(SELECT_FLOOR_TOP);
        expect(y).toBeLessThanOrEqual(SELECT_FLOOR_BOTTOM);
      }
    }
  });

  it('makes every lamp pixel lighter than the same floor pixel without the lamp', () => {
    let lit = 0;
    for (let y = SELECT_FLOOR_TOP; y <= SELECT_FLOOR_BOTTOM; y += 1) {
      for (let x = 0; x < COURT.width; x += 1) {
        if (!inSelectLamp(x, y)) continue;
        lit += 1;
        const withLamp = relativeLuminance(selectStageColor(x, y));
        const without = relativeLuminance(selectFloorColor(x, y));
        expect(withLamp, `${x},${y}`).toBeGreaterThan(without);
      }
    }
    expect(lit).toBeGreaterThan(0);
  });

  it('puts the actor feet inside the lamp and fits the tallest outlined player', () => {
    expect(SELECT_ACTOR_FEET_Y).toBe(100);
    expect(inSelectLamp(SELECT_ACTOR_CX, SELECT_ACTOR_FEET_Y)).toBe(true);
    expect(inSelectLamp(SELECT_ACTOR_CX, SELECT_ACTOR_FEET_Y - 1)).toBe(true);
    expect(selectActorFitsStage(26)).toBe(true);
  });
});
