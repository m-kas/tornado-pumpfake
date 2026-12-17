import Phaser from 'phaser';
import { TEAM, hexToNumber } from '../data/team';

export type StripeKit = {
  base: string;
  stripe: string;
  outline: string;
};

export const ATTACKER_KIT: StripeKit = {
  base: TEAM.stroje.domowy.koszulka,
  stripe: TEAM.stroje.domowy.paski,
  outline: TEAM.paleta.czarny.obrys,
};

export const DEFENDER_KIT: StripeKit = {
  base: TEAM.stroje.drugi.koszulka,
  stripe: TEAM.stroje.drugi.paski,
  outline: TEAM.paleta.czarny.obrys,
};

/**
 * Prostokąt postaci: tło stroju, pionowe paski po 2 px i ciemny obrys 1 px.
 * Środek zostaje w kolorze koszulki, żeby numer dało się przeczytać.
 */
export function paintStripes(
  g: Phaser.GameObjects.Graphics,
  width: number,
  height: number,
  kit: StripeKit,
): void {
  g.clear();
  const w = Math.max(4, Math.round(width));
  const h = Math.max(4, Math.round(height));
  const left = -Math.round(w / 2);
  const top = -Math.round(h / 2);
  const outline = hexToNumber(kit.outline);
  const base = hexToNumber(kit.base);
  const stripe = hexToNumber(kit.stripe);

  g.fillStyle(outline, 1);
  g.fillRect(left - 1, top - 1, w + 2, h + 2);
  g.fillStyle(base, 1);
  g.fillRect(left, top, w, h);
  g.fillStyle(stripe, 1);
  for (let x = 0; x < w; x += 4) {
    g.fillRect(left + x, top, Math.min(2, w - x), h);
  }

  const plateW = Math.min(10, w - 4);
  const plateH = Math.min(8, h - 4);
  if (plateW >= 6 && plateH >= 6) {
    g.fillStyle(base, 1);
    g.fillRect(-Math.round(plateW / 2), -Math.round(plateH / 2), plateW, plateH);
  }
}
