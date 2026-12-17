import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { pickOtherPlayer, ROSTER, type RosterPlayer } from '../data/roster';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { portraitKey } from '../gfx/actors';
import { FONT_DARK, FONT_NARROW } from '../gfx/install';
import { cardNameLine, pixelText, tintFor } from '../gfx/pixelText';
import { DEFAULT_MODE } from '../logic/modes';
import { getPlayerRecord, loadSelectedPlayerId, saveSelectedPlayerId } from '../storage';

const COLS = 3;
const PAD = 6;
const GAP = 4;
const CARD_W = Math.floor((GAME_WIDTH - PAD * 2 - GAP * (COLS - 1)) / COLS);
const CARD_H = 78;
const GRID_TOP = 26;
const GRID_BOTTOM = GAME_HEIGHT - 48;

export class SelectScene extends Phaser.Scene {
  private selectedId = '';
  private cards: Array<{ id: string; rect: Phaser.GameObjects.Rectangle }> = [];
  private scroll = 0;
  private maxScroll = 0;
  private grid?: Phaser.GameObjects.Container;
  private drag: { y: number; moved: number } | null = null;
  private suppressTap = false;

  constructor() {
    super('Select');
  }

  create(): void {
    const ids = ROSTER.map((player) => player.id);
    this.selectedId = loadSelectedPlayerId(ids);
    this.cards = [];
    this.scroll = 0;

    this.add.rectangle(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      GAME_WIDTH,
      GAME_HEIGHT,
      hexToNumber(TEAM.kolory.ciemny),
    );

    const rows = Math.ceil(ROSTER.length / COLS);
    const contentH = rows * CARD_H + Math.max(0, rows - 1) * GAP;
    const viewH = GRID_BOTTOM - GRID_TOP;
    this.maxScroll = Math.max(0, contentH - viewH);

    this.grid = this.add.container(0, GRID_TOP).setDepth(1);

    ROSTER.forEach((player, index) => {
      const col = index % COLS;
      const row = Math.floor(index / COLS);
      const x = PAD + col * (CARD_W + GAP);
      const y = row * (CARD_H + GAP);
      this.addCard(player, x, y);
    });

    this.paintSelection();
    this.scrollToSelected();
    this.drawChrome();

    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      this.suppressTap = false;
      if (pointer.y < GRID_TOP || pointer.y > GRID_BOTTOM) return;
      this.drag = { y: pointer.y, moved: 0 };
    });
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      if (!this.drag || !pointer.isDown) return;
      const dy = pointer.y - this.drag.y;
      this.drag.moved += Math.abs(dy);
      this.drag.y = pointer.y;
      this.scroll = Math.min(this.maxScroll, Math.max(0, this.scroll - dy));
      this.grid?.setY(GRID_TOP - this.scroll);
    });
    this.input.on(Phaser.Input.Events.POINTER_UP, () => {
      if (this.drag && this.drag.moved > 8) this.suppressTap = true;
      this.drag = null;
    });

    const keyboard = this.input.keyboard;
    if (keyboard) {
      const onKey = (event: KeyboardEvent) => {
        if (event.code === 'Enter' || event.code === 'Space') this.startGame();
      };
      keyboard.on('keydown', onKey);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => keyboard.off('keydown', onKey));
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off(Phaser.Input.Events.POINTER_DOWN);
      this.input.off(Phaser.Input.Events.POINTER_MOVE);
      this.input.off(Phaser.Input.Events.POINTER_UP);
    });
  }

  private addCard(player: RosterPlayer, x: number, y: number): void {
    const record = getPlayerRecord(DEFAULT_MODE.id, player.id);
    const rect = this.add
      .rectangle(x + CARD_W / 2, y + CARD_H / 2, CARD_W, CARD_H, hexToNumber(TEXT_PAIRS.card.bg))
      .setStrokeStyle(1, hexToNumber(TEAM.kolory.linia))
      .setInteractive({ useHandCursor: true });
    const portrait = this.add.image(x + CARD_W / 2, y + 2, portraitKey(player.id)).setOrigin(0.5, 0);
    const number = pixelText(this, x + CARD_W / 2, y + 18, String(player.nr), {
      size: 12,
      origin: [0.5, 0],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.card.fg),
    });
    const name = pixelText(this, x + CARD_W / 2, y + 36, cardNameLine(player.nazwa), {
      font: FONT_NARROW,
      origin: [0.5, 0],
      align: 'center',
      maxWidth: CARD_W - 4,
      lineSpacing: 3,
      tint: tintFor(TEXT_PAIRS.card.fg),
    });
    const meta = pixelText(this, x + CARD_W / 2, y + CARD_H - 18, `rek ${record.highScore}\ngry ${record.gamesPlayed}`, {
      font: FONT_NARROW,
      origin: [0.5, 0],
      align: 'center',
      lineSpacing: 3,
      tint: tintFor(TEXT_PAIRS.cardMeta.fg),
    });
    this.grid?.add([rect, portrait, number, name, meta]);
    this.cards.push({ id: player.id, rect });
    rect.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      if (pointer.y < GRID_TOP || pointer.y > GRID_BOTTOM) return;
      if (this.suppressTap || (this.drag && this.drag.moved > 8)) return;
      this.selectedId = player.id;
      saveSelectedPlayerId(player.id);
      this.paintSelection();
    });
  }

  private paintSelection(): void {
    const accent = hexToNumber(TEAM.kolory.akcent);
    const idle = hexToNumber(TEAM.kolory.linia);
    for (const card of this.cards) {
      const on = card.id === this.selectedId;
      card.rect.setStrokeStyle(on ? 2 : 1, on ? accent : idle);
    }
  }

  private drawChrome(): void {
    const bg = hexToNumber(TEAM.kolory.ciemny);
    const bottomH = GAME_HEIGHT - GRID_BOTTOM;
    this.add
      .rectangle(GAME_WIDTH / 2, GRID_TOP / 2, GAME_WIDTH, GRID_TOP, bg)
      .setDepth(10);
    pixelText(this, GAME_WIDTH / 2, GRID_TOP / 2, 'WYBIERZ ZAWODNIKA', {
      origin: [0.5, 0.5],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hud.fg),
      depth: 11,
    });
    this.add
      .rectangle(GAME_WIDTH / 2, GRID_BOTTOM + bottomH / 2, GAME_WIDTH, bottomH, bg)
      .setDepth(10);

    const btnW = 76;
    const btnH = 28;
    const btnY = GRID_BOTTOM + bottomH / 2;
    this.makeBarButton(
      8 + btnW / 2,
      btnY,
      btnW,
      btnH,
      'LOSUJ',
      TEXT_PAIRS.lightButton.bg,
      TEXT_PAIRS.lightButton.fg,
      () => this.pickRandom(),
    );
    this.makeBarButton(
      GAME_WIDTH - 8 - btnW / 2,
      btnY,
      btnW,
      btnH,
      'GRAJ',
      TEXT_PAIRS.accentButton.bg,
      TEXT_PAIRS.accentButton.fg,
      () => this.startGame(),
    );
  }

  private makeBarButton(
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    fill: string,
    ink: string,
    onUp: () => void,
  ): void {
    const rect = this.add
      .rectangle(x, y, width, height, hexToNumber(fill))
      .setDepth(11)
      .setInteractive({ useHandCursor: true });
    const onLight = ink === TEXT_PAIRS.lightButton.fg;
    pixelText(this, x, y, label, {
      origin: [0.5, 0.5],
      align: 'center',
      font: onLight ? FONT_DARK : undefined,
      tint: onLight ? undefined : tintFor(ink),
      depth: 12,
    });
    rect.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onUp);
  }

  private pickRandom(): void {
    const pick = pickOtherPlayer(ROSTER, this.selectedId);
    if (!pick) return;
    this.selectedId = pick.id;
    saveSelectedPlayerId(pick.id);
    this.paintSelection();
    this.scrollToSelected();
  }

  private scrollToSelected(): void {
    const index = ROSTER.findIndex((player) => player.id === this.selectedId);
    if (index < 0) return;
    const row = Math.floor(index / COLS);
    const y = row * (CARD_H + GAP);
    this.scroll = Math.min(this.maxScroll, Math.max(0, y - 8));
    this.grid?.setY(GRID_TOP - this.scroll);
  }

  private startGame(): void {
    if (!this.selectedId) return;
    saveSelectedPlayerId(this.selectedId);
    this.scene.start('Game', { playerId: this.selectedId });
  }
}
