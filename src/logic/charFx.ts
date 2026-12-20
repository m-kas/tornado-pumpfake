/**
 * Dust, ankle-breaker stars and drive trail (Etap 8h). Pure geometry — no Phaser.
 * Positions are whole pixels. Reduced motion turns these off, except stars,
 * which then stand still.
 */

import { CONFIG } from '../config';

export type DustKind = 'normal' | 'fall';

export type DustPixel = {
  x: number;
  y: number;
  dir: -1 | 1;
  travel: number;
  tone: 'floor' | 'white';
};

export type StarPose = {
  x: number;
  y: number;
  frame: 0 | 1;
};

export type TrailLine = {
  x: number;
  y: number;
  w: number;
  h: number;
  bornAt: number;
};

export function dustEnabled(reducedMotion: boolean): boolean {
  return !reducedMotion;
}

export function trailEnabled(reducedMotion: boolean): boolean {
  return !reducedMotion;
}

export function starsEnabled(_reducedMotion: boolean): boolean {
  return true;
}

export function dustPixelCount(kind: DustKind): number {
  return kind === 'fall' ? CONFIG.fx.dustFallPixels : CONFIG.fx.dustPixels;
}

export function makeDustCloud(
  kind: DustKind,
  originX: number,
  originY: number,
  rng: () => number,
): DustPixel[] {
  const count = dustPixelCount(kind);
  const spread =
    kind === 'fall'
      ? CONFIG.fx.dustFallSpreadPx
      : CONFIG.fx.dustSpreadMinPx +
        Math.floor(rng() * (CONFIG.fx.dustSpreadMaxPx - CONFIG.fx.dustSpreadMinPx + 1));
  const pixels: DustPixel[] = [];
  for (let i = 0; i < count; i += 1) {
    // Sit just outside the shoes so the 1 px specks stay visible on the floor.
    const side: -1 | 1 = i < Math.ceil(count / 2) ? -1 : 1;
    pixels.push({
      x: Math.round(originX) + side * (6 + (i % 3)),
      y: Math.round(originY) - (i % 2),
      dir: side,
      travel: spread,
      tone: i % 2 === 0 ? 'floor' : 'white',
    });
  }
  return pixels;
}

/** Sideways slide, whole pixels, gone at dustLifeMs. */
export function dustPixelAt(
  pixel: DustPixel,
  ageMs: number,
): { x: number; y: number; alive: boolean } {
  const life = CONFIG.fx.dustLifeMs;
  if (ageMs >= life || ageMs < 0) return { x: pixel.x, y: pixel.y, alive: false };
  const t = ageMs / life;
  return {
    x: Math.round(pixel.x + pixel.dir * pixel.travel * t),
    y: pixel.y,
    alive: true,
  };
}

export function capClouds<T>(clouds: readonly T[], max = CONFIG.fx.dustMaxClouds): T[] {
  if (clouds.length <= max) return [...clouds];
  return clouds.slice(clouds.length - max);
}

export function starLifeMs(reducedMotion: boolean): number {
  return reducedMotion ? CONFIG.fx.starsReducedMs : CONFIG.fx.starsMs;
}

/** Three stars on an ellipse about 8×3 px. Integer positions every sample. */
export function starPoses(
  ageMs: number,
  cx: number,
  cy: number,
  reducedMotion: boolean,
): StarPose[] | null {
  const life = starLifeMs(reducedMotion);
  if (ageMs < 0 || ageMs >= life) return null;
  const rx = CONFIG.fx.starEllipseW / 2;
  const ry = CONFIG.fx.starEllipseH / 2;
  const spin = reducedMotion ? 0 : (ageMs / CONFIG.fx.starsMs) * Math.PI * 2;
  const frame: 0 | 1 = Math.floor(ageMs / CONFIG.fx.starBlinkMs) % 2 === 0 ? 0 : 1;
  const poses: StarPose[] = [];
  for (let i = 0; i < CONFIG.fx.starCount; i += 1) {
    const angle = spin + (i * Math.PI * 2) / CONFIG.fx.starCount;
    poses.push({
      x: Math.round(cx + rx * Math.cos(angle)),
      y: Math.round(cy + ry * Math.sin(angle)),
      frame,
    });
  }
  return poses;
}

export function trailLengthPx(rng: () => number): number {
  const min = CONFIG.fx.trailLenMinPx;
  const max = CONFIG.fx.trailLenMaxPx;
  return min + Math.floor(rng() * (max - min + 1));
}

/**
 * One line behind the runner, parallel to the run, only during the run phase.
 * Lay-up (after runShare) spawns nothing.
 */
export function trailLineAt(
  playerX: number,
  playerY: number,
  dirX: number,
  dirY: number,
  length: number,
): TrailLine {
  const vertical = Math.abs(dirY) >= Math.abs(dirX);
  const len = Math.max(CONFIG.fx.trailLenMinPx, Math.min(CONFIG.fx.trailLenMaxPx, Math.round(length)));
  if (vertical) {
    const behind = dirY < 0 ? 1 : -1;
    return {
      x: Math.round(playerX) + (dirX >= 0 ? -6 : 6),
      y: Math.round(playerY) + behind * 2,
      w: 1,
      h: len,
      bornAt: 0,
    };
  }
  const behind = dirX >= 0 ? -1 : 1;
  return {
    x: Math.round(playerX) + behind * 8,
    y: Math.round(playerY) - 10,
    w: len,
    h: 1,
    bornAt: 0,
  };
}

export function trailAlive(bornAt: number, now: number): boolean {
  return now >= bornAt && now - bornAt < CONFIG.fx.trailLifeMs;
}

export function capTrail(lines: readonly TrailLine[]): TrailLine[] {
  if (lines.length <= CONFIG.fx.trailMax) return [...lines];
  return lines.slice(lines.length - CONFIG.fx.trailMax);
}

export function driveRunShare(): number {
  return 0.6;
}

export function trailDue(
  elapsedMs: number,
  durationMs: number,
  lastSpawnAt: number,
  now: number,
  reducedMotion: boolean,
): boolean {
  if (!trailEnabled(reducedMotion)) return false;
  if (durationMs <= 0) return false;
  if (elapsedMs < 0 || elapsedMs >= durationMs * driveRunShare()) return false;
  if (lastSpawnAt < 0) return true;
  return now - lastSpawnAt >= CONFIG.fx.trailEveryMs;
}
