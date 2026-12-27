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
  LANE_MARK_YS,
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

  it('keeps the court line mask in step with the drawn lines', () => {
    for (let y = 0; y < COURT.height; y += 1) {
      for (let x = 0; x < COURT.width; x += 1) {
        const line = y === COURT.baselineY || onPaintEdge(x, y) || isCourtLine(x, y);
        expect(courtPixel(x, y) === 'line', `${x},${y}`).toBe(line);
      }
    }
  });

  it('keeps the three-point line on the same pixels', () => {
    const keys: string[] = [];
    for (let y = 0; y < COURT.height; y += 1) {
      for (let x = 0; x < COURT.width; x += 1) {
        if (!isCourtLine(x, y)) continue;
        const onUpright =
          (x === COURT.arcLeft || x === COURT.arcRight) && y <= COURT.arcCy && y > COURT.baselineY;
        const nx = (x - COURT.arcCx) / COURT.arcRx;
        const ny = (y - COURT.arcCy) / COURT.arcRy;
        const onArc =
          y >= COURT.arcCy &&
          y <= COURT.arcCy + COURT.arcRy &&
          Math.abs(nx * nx + ny * ny - 1) < 0.12;
        if (onUpright || onArc) keys.push(`${x},${y}`);
      }
    }
    let h = 2166136261;
    for (const key of keys) {
      for (let i = 0; i < key.length; i += 1) {
        h ^= key.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
    }
    expect({ count: keys.length, hash: (h >>> 0).toString(16) }).toEqual({
      count: 285,
      hash: '9154f00a',
    });
  });

  it('draws every court line symmetric about x 90', () => {
    for (let y = 0; y < COURT.height; y += 1) {
      for (let x = 0; x < COURT.width; x += 1) {
        if (courtPixel(x, y) !== 'line') continue;
        const mirror = COURT.hoopX * 2 - x;
        if (mirror < 0 || mirror >= COURT.width) continue;
        expect(courtPixel(mirror, y), `${x},${y}`).toBe('line');
      }
    }
  });

  it('fits the free-throw semicircle inside the paint and above the three-point line', () => {
    const paint = paintSpan(COURT.paintBottom);
    expect(paint).not.toBeNull();
    let maxY = -1;
    let arcPixels = 0;
    for (let y = COURT.paintBottom; y < COURT.height; y += 1) {
      for (let x = 0; x < COURT.width; x += 1) {
        if (!isCourtLine(x, y)) continue;
        const nx = (x - COURT.hoopX) / COURT.ftRx;
        const ny = (y - COURT.paintBottom) / COURT.ftRy;
        if (Math.abs(nx * nx + ny * ny - 1) >= 0.2) continue;
        arcPixels += 1;
        expect(x, `ft ${x},${y}`).toBeGreaterThanOrEqual(paint!.x0);
        expect(x, `ft ${x},${y}`).toBeLessThanOrEqual(paint!.x1);
        if (y > maxY) maxY = y;
      }
    }
    expect(arcPixels).toBeGreaterThan(10);
    expect(COURT.ftRx).toBeLessThan(COURT.paintBottomW / 2);
    expect(maxY).toBeLessThanOrEqual(COURT.arcCy + COURT.arcRy - 6);
  });

  it('keeps the team mark at least 2 px from the restricted arc and the FT line', () => {
    const markTop = COURT.markY - COURT.markH / 2;
    const markBottom = COURT.markY + COURT.markH / 2;
    let arcBottom = -1;
    for (let y = COURT.restrictedCy; y <= COURT.restrictedCy + COURT.restrictedRy; y += 1) {
      for (let x = 0; x < COURT.width; x += 1) {
        if (!isCourtLine(x, y)) continue;
        const nx = (x - COURT.hoopX) / COURT.restrictedRx;
        const ny = (y - COURT.restrictedCy) / COURT.restrictedRy;
        if (Math.abs(nx * nx + ny * ny - 1) < 0.25) arcBottom = Math.max(arcBottom, y);
      }
    }
    expect(arcBottom).toBeGreaterThan(COURT.restrictedCy);
    expect(markTop - arcBottom).toBeGreaterThanOrEqual(2);
    expect(COURT.paintBottom - markBottom).toBeGreaterThanOrEqual(2);
  });

  it('draws lane ticks 2 px outside the paint', () => {
    const paint = paintSpan(COURT.paintTop)!;
    for (const y of LANE_MARK_YS) {
      expect(courtPixel(paint.x0 - 2, y)).toBe('line');
      expect(courtPixel(paint.x0 - 1, y)).toBe('line');
      expect(courtPixel(paint.x1 + 1, y)).toBe('line');
      expect(courtPixel(paint.x1 + 2, y)).toBe('line');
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
