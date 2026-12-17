import Phaser from 'phaser';
import { CONFIG, GAME_WIDTH } from '../config';
import { TEAM, hexToNumber } from '../data/team';

/** Hold-to-charge shot meter above the player. */
export class ShotMeter {
  private readonly scene: Phaser.Scene;
  private readonly root: Phaser.GameObjects.Container;
  private readonly fill: Phaser.GameObjects.Rectangle;
  private readonly green: Phaser.GameObjects.Rectangle;
  private readonly yellowLeft: Phaser.GameObjects.Rectangle;
  private readonly yellowRight: Phaser.GameObjects.Rectangle;
  private readonly width = 56;
  private readonly height = 6;
  private active = false;
  private elapsed = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const track = scene.add
      .rectangle(0, 0, this.width, this.height, hexToNumber(TEAM.kolory.ciemny))
      .setStrokeStyle(1, hexToNumber(TEAM.kolory.jasny));

    this.yellowLeft = scene.add
      .rectangle(0, 0, 4, this.height - 2, hexToNumber(TEAM.kolory.jasny))
      .setOrigin(0, 0.5);
    this.yellowRight = scene.add
      .rectangle(0, 0, 4, this.height - 2, hexToNumber(TEAM.kolory.jasny))
      .setOrigin(0, 0.5);
    this.green = scene.add
      .rectangle(0, 0, 4, this.height - 2, hexToNumber(TEAM.kolory.drugi))
      .setOrigin(0, 0.5);
    this.fill = scene.add
      .rectangle(-this.width / 2 + 1, 0, 0, this.height - 2, hexToNumber(TEAM.kolory.akcent))
      .setOrigin(0, 0.5);

    this.root = scene.add.container(GAME_WIDTH / 2, 140, [
      track,
      this.yellowLeft,
      this.yellowRight,
      this.green,
      this.fill,
    ]);
    this.root.setDepth(40);
    this.root.setVisible(false);
    this.layoutBands(CONFIG.levels[1].greenWidth);
  }

  private layoutBands(greenWidth: number): void {
    const start = CONFIG.shotZones.greenStart;
    const band = CONFIG.shotZones.yellowBand;
    const left = -this.width / 2 + 1;
    const inner = this.width - 2;

    this.green.setPosition(left + start * inner, 0);
    this.green.width = Math.max(2, greenWidth * inner);

    this.yellowLeft.setPosition(left + Math.max(0, start - band) * inner, 0);
    this.yellowLeft.width = Math.max(2, Math.min(start, band) * inner);

    this.yellowRight.setPosition(left + (start + greenWidth) * inner, 0);
    this.yellowRight.width = Math.max(2, band * inner);
  }

  setPosition(x: number, y: number): void {
    this.root.setPosition(x, y);
  }

  start(greenWidth: number): void {
    this.layoutBands(greenWidth);
    this.active = true;
    this.elapsed = 0;
    this.fill.width = 0;
    this.root.setVisible(true);
    this.root.setAlpha(1);
  }

  /** @returns fill 0–1 */
  update(deltaMs: number): number {
    if (!this.active) return 0;
    this.elapsed = Math.min(CONFIG.shotMeterMs, this.elapsed + deltaMs);
    const t = this.elapsed / CONFIG.shotMeterMs;
    this.fill.width = Math.max(0, t * (this.width - 2));
    return t;
  }

  getFill(): number {
    return this.active ? Math.min(1, this.elapsed / CONFIG.shotMeterMs) : 0;
  }

  flashIdeal(): void {
    this.scene.tweens.add({
      targets: this.root,
      alpha: 0.2,
      duration: CONFIG.perfectFreezeMs / 2,
      yoyo: true,
      repeat: 1,
    });
  }

  hide(): void {
    this.active = false;
    this.root.setVisible(false);
  }

  destroy(): void {
    this.root.destroy(true);
  }
}
