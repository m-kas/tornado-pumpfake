import Phaser from 'phaser';
import { CONFIG, GAME_WIDTH, levelConfig } from '../config';
import { TEAM, hexToNumber } from '../data/team';

/** Hold-to-charge shot meter above the player. Zones use TEAM.gra. */
export class ShotMeter {
  private readonly scene: Phaser.Scene;
  private readonly root: Phaser.GameObjects.Container;
  private readonly playhead: Phaser.GameObjects.Rectangle;
  private readonly green: Phaser.GameObjects.Rectangle;
  private readonly greenEdge: Phaser.GameObjects.Rectangle;
  private readonly yellowLeft: Phaser.GameObjects.Rectangle;
  private readonly yellowRight: Phaser.GameObjects.Rectangle;
  private readonly width = 56;
  private readonly height = 6;
  private active = false;
  private fill = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const track = scene.add
      .rectangle(0, 0, this.width, this.height, hexToNumber(TEAM.gra.strefaSlaba))
      .setStrokeStyle(1, hexToNumber(TEAM.paleta.czarny.obrys));

    this.yellowLeft = scene.add
      .rectangle(0, 0, 4, this.height - 2, hexToNumber(TEAM.gra.strefaZolta))
      .setOrigin(0, 0.5);
    this.yellowRight = scene.add
      .rectangle(0, 0, 4, this.height - 2, hexToNumber(TEAM.gra.strefaZolta))
      .setOrigin(0, 0.5);
    this.greenEdge = scene.add
      .rectangle(0, 0, 4, this.height, hexToNumber(TEAM.gra.krawedzZielonej))
      .setOrigin(0, 0.5);
    this.green = scene.add
      .rectangle(0, 0, 4, this.height - 2, hexToNumber(TEAM.gra.strefaZielona))
      .setOrigin(0, 0.5);
    this.playhead = scene.add
      .rectangle(-this.width / 2 + 1, 0, 2, this.height, hexToNumber(TEAM.gra.krawedzZielonej))
      .setOrigin(0, 0.5);

    this.root = scene.add.container(GAME_WIDTH / 2, 140, [
      track,
      this.yellowLeft,
      this.yellowRight,
      this.greenEdge,
      this.green,
      this.playhead,
    ]);
    this.root.setDepth(40);
    this.root.setVisible(false);
    this.layoutBands(levelConfig(1).greenWidth);
  }

  /** Move the meter into a scrolling preview without leaving it on the scene root. */
  reparent(parent: Phaser.GameObjects.Container): void {
    parent.add(this.root);
  }

  private layoutBands(greenWidth: number): void {
    const start = CONFIG.shotZones.greenStart;
    const band = CONFIG.shotZones.yellowBand;
    const left = -this.width / 2 + 1;
    const inner = this.width - 2;

    const gx = left + start * inner;
    const gw = Math.max(2, greenWidth * inner);
    this.green.setPosition(gx, 0);
    this.green.width = gw;
    this.greenEdge.setPosition(gx - 1, 0);
    this.greenEdge.width = gw + 2;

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
    this.fill = 0;
    this.applyFill(0);
    this.root.setVisible(true);
    this.root.setAlpha(1);
  }

  /** Place the playhead from a 0–1 fill computed by the caller from timestamps. */
  setFill(fill: number): void {
    if (!this.active) return;
    this.fill = Math.min(1, Math.max(0, fill));
    this.applyFill(this.fill);
  }

  getFill(): number {
    return this.active ? this.fill : 0;
  }

  private applyFill(fill: number): void {
    const left = -this.width / 2 + 1;
    const inner = this.width - 2;
    this.playhead.setPosition(left + fill * inner, 0);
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

  isVisible(): boolean {
    return this.root.visible;
  }

  /** Axis-aligned bounds of the meter track (for label overlap checks). */
  getBounds(): { x: number; y: number; w: number; h: number } {
    return {
      x: this.root.x - this.width / 2,
      y: this.root.y - this.height / 2,
      w: this.width,
      h: this.height,
    };
  }

  destroy(): void {
    this.root.destroy(true);
  }
}
