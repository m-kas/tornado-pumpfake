/** One parametric arc. Screen Y grows downward, so the lift is subtracted. */
export function ballArcPoint(
  t: number,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  lift: number,
): { x: number; y: number } {
  const u = t < 0 ? 0 : t > 1 ? 1 : t;
  const liftNow = u === 0 || u === 1 ? 0 : lift * Math.sin(Math.PI * u);
  return {
    x: fromX + (toX - fromX) * u,
    y: fromY + (toY - fromY) * u - liftNow,
  };
}
