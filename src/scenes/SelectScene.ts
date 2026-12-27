import Phaser from 'phaser';
import { playSfx, prefersReducedMotion } from '../audio/engine';
import { SfxId } from '../audio/sfx';
import { CONFIG, GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { handOf, playerById, ROSTER } from '../data/roster';
import { TEAM, hexToNumber } from '../data/team';
import { ATK, attackerBlinkFrame, attackerKey, ballInHand } from '../gfx/actors';
import { FONT_DARK, TEX_BALL, TEX_SHADOW } from '../gfx/install';
import { selectStageColor } from '../gfx/court';
import { canvasFromImage, hexRgb } from '../gfx/pixels';
import { startBlinkClock, stepBlink, type BlinkClock } from '../logic/blinkSchedule';
import { selectDribbleAt, selectDribbleLocalMs } from '../logic/selectDribble';
import { dribbleShownY, selectBallShadowAlpha, type DribbleHand } from '../logic/dribbleMotion';
import { pixelText, tintFor } from '../gfx/pixelText';
import { DEFAULT_MODE, modeById, type GameMode } from '../logic/modes';
import { createRng, seedFromUrl } from '../logic/rng';
import { buildSpinPath, pickSpinTarget } from '../logic/selectSpin';
import { selectCoachRecordLine, selectPlayerLabel, selectRecordLine } from '../logic/vsRival';
import {
  getPlayerRecord,
  loadSelectedPlayerId,
  playerHasCoachStar,
  saveSelectedPlayerId,
} from '../storage';
import { coachStarTextureKey } from '../gfx/coachStar';
import { attachMuteButton } from '../ui/muteButton';
import {
  grajButtonRect,
  selectPlaqueStarRect,
  selectTileStarRect,
  losujButtonRect,
  moveTileCursor,
  SELECT_ACTOR_CX,
  SELECT_ACTOR_FEET_Y,
  SELECT_ACTOR_SCALE,
  SELECT_BTN_H,
  SELECT_BTN_W,
  SELECT_BTN_Y,
  SELECT_CONFIRM_FLASH_MS,
  SELECT_CONFIRM_HOLD_MS,
  SELECT_FOOTER_TOP,
  SELECT_GRID_BOTTOM,
  SELECT_HEADER_H,
  SELECT_META_Y,
  SELECT_NATIVE_SIZE,
  SELECT_PLAQUE_SIZE,
  SELECT_PLAQUE_TOP,
  SELECT_STAGE_BOTTOM,
  SELECT_STAGE_H,
  SELECT_STAGE_TOP,
  SELECT_TILE_H,
  SELECT_TILE_NUMBER_SIZE,
  SELECT_TILE_W,
  SELECT_TITLE_Y,
  selectPlaqueCenterY,
  selectPlaqueSize,
  tileRect,
} from '../ui/selectLayout';
import {
  SELECT_CONFIRM_STEPS,
  selectFacingKey,
  selectHeldBallOffset,
  selectSheetFrame,
} from '../ui/selectPose';

const SLIDE_MS = 160;
const PUMP_FAKE_MS = 600;
const TILE_SHINE_PERIOD_MS = 2500;
const TILE_SHINE_MS = 300;
const TILE_SHINE_W = 2;

type TileView = {
  id: string;
  index: number;
  hit: Phaser.GameObjects.Rectangle;
  chrome: Phaser.GameObjects.Graphics;
  shine: Phaser.GameObjects.Graphics;
  numberShadow: Phaser.GameObjects.BitmapText;
  number: Phaser.GameObjects.BitmapText;
  star: Phaser.GameObjects.Image;
  restX: number;
  restY: number;
};

type Phase = 'idle' | 'spinning' | 'confirming';

export class SelectScene extends Phaser.Scene {
  private selectedId = '';
  private mode: GameMode = DEFAULT_MODE;
  private plaqueStar?: Phaser.GameObjects.Image;
  private cursorIndex = 0;
  private tiles: TileView[] = [];
  private phase: Phase = 'idle';
  private tileShineAt = 0;
  private spinTimers: Phaser.Time.TimerEvent[] = [];
  private spinTargetId: string | null = null;
  private runSeed = 0;
  private cosmeticRng = createRng((Math.random() * 0xffffffff) >>> 0);

  private stageRoot?: Phaser.GameObjects.Container;
  private actor?: Phaser.GameObjects.Sprite;
  private ball?: Phaser.GameObjects.Image;
  private ballShadow?: Phaser.GameObjects.Image;
  private dribbleStartedAt = 0;
  private dribblePrevMs = -1;
  private blinkClock: BlinkClock = { nextAt: 0, closedUntil: 0 };
  private plaqueBg?: Phaser.GameObjects.Rectangle;
  private plaque?: Phaser.GameObjects.BitmapText;
  private meta?: Phaser.GameObjects.BitmapText;
  private slideTween?: Phaser.Tweens.Tween;
  private confirmTimers: Phaser.Time.TimerEvent[] = [];
  private flashRect?: Phaser.GameObjects.Rectangle;
  private reduced = false;

  constructor() {
    super('Select');
  }

  create(data?: { modeId?: string }): void {
    this.mode = modeById(data?.modeId);
    this.phase = 'idle';
    this.tiles = [];
    this.plaqueStar = undefined;
    this.spinTimers = [];
    this.confirmTimers = [];
    this.spinTargetId = null;
    this.tileShineAt = this.time.now + TILE_SHINE_PERIOD_MS;
    this.reduced = prefersReducedMotion();
    this.cosmeticRng = createRng((Math.random() * 0xffffffff) >>> 0);
    this.dribbleStartedAt = this.time.now;
    this.dribblePrevMs = -1;
    this.blinkClock = startBlinkClock(this.time.now, () => this.cosmeticRng.next());

    const ids = ROSTER.map((player) => player.id);
    this.selectedId = loadSelectedPlayerId(ids);
    this.cursorIndex = Math.max(
      0,
      ROSTER.findIndex((player) => player.id === this.selectedId),
    );

    this.add.rectangle(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      GAME_WIDTH,
      GAME_HEIGHT,
      hexToNumber(TEAM.kolory.ciemny),
    );

    this.drawHeader();
    this.buildStage();
    this.buildTiles();
    this.drawFooter();
    attachMuteButton(this, SELECT_TITLE_Y);
    this.showPlayer(this.selectedId, 0, true);
    this.paintTiles();

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);

    const keyboard = this.input.keyboard;
    if (keyboard) {
      const onKey = (event: KeyboardEvent) => this.onKey(event);
      keyboard.on('keydown', onKey);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => keyboard.off('keydown', onKey));
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
      this.clearSpinTimers();
      this.clearConfirmTimers();
      this.slideTween?.stop();
      this.ballShadow?.destroy();
      this.ballShadow = undefined;
      this.ball = undefined;
      this.actor = undefined;
      this.stageRoot = undefined;
    });
  }

  update(): void {
    this.updateTileShine();
    this.updateStageActor();
  }

  private drawHeader(): void {
    this.add
      .rectangle(
        GAME_WIDTH / 2,
        SELECT_HEADER_H / 2,
        GAME_WIDTH,
        SELECT_HEADER_H,
        hexToNumber(TEAM.kolory.ciemny),
      )
      .setDepth(10);
    pixelText(this, GAME_WIDTH / 2, SELECT_TITLE_Y, 'WYBIERZ ZAWODNIKA', {
      origin: [0.5, 0.5],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hud.fg),
      depth: 11,
    });
  }

  private selectFloorTexture(): string {
    const key = 'px-select-court';
    if (this.textures.exists(key)) return key;
    const image = new ImageData(GAME_WIDTH, SELECT_STAGE_H);
    for (let row = 0; row < SELECT_STAGE_H; row += 1) {
      const y = SELECT_STAGE_TOP + row;
      for (let x = 0; x < GAME_WIDTH; x += 1) {
        const hex = selectStageColor(x, y);
        const [r, g, b] = hexRgb(hex);
        const i = (row * GAME_WIDTH + x) * 4;
        image.data[i] = r;
        image.data[i + 1] = g;
        image.data[i + 2] = b;
        image.data[i + 3] = 255;
      }
    }
    const texture = this.textures.addCanvas(key, canvasFromImage(image));
    texture?.setFilter(Phaser.Textures.FilterMode.NEAREST);
    return key;
  }

  private stageMask(): Phaser.Display.Masks.GeometryMask {
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, SELECT_STAGE_TOP, GAME_WIDTH, SELECT_STAGE_H);
    return g.createGeometryMask();
  }

  private buildStage(): void {
    const floorY = SELECT_ACTOR_FEET_Y;
    this.add
      .image(0, SELECT_STAGE_TOP, this.selectFloorTexture())
      .setOrigin(0, 0)
      .setDepth(1);

    this.stageRoot = this.add.container(0, 0).setDepth(2);
    const clip = this.stageMask();
    const actorShadow = this.add
      .image(SELECT_ACTOR_CX, floorY, TEX_SHADOW)
      .setOrigin(0.5, 0.5)
      .setScale(SELECT_ACTOR_SCALE * 0.9, SELECT_ACTOR_SCALE * 0.55)
      .setMask(clip);
    this.actor = this.add
      .sprite(SELECT_ACTOR_CX, floorY, attackerKey(ROSTER[0]!.id), ATK.dribbleA)
      .setOrigin(0.5, 1)
      .setScale(SELECT_ACTOR_SCALE);
    this.ballShadow = this.add
      .image(SELECT_ACTOR_CX + 10, floorY, TEX_SHADOW)
      .setOrigin(0.5, 0.5)
      .setScale(SELECT_ACTOR_SCALE)
      .setAlpha(0.35)
      .setMask(clip);
    this.ball = this.add
      .image(SELECT_ACTOR_CX + 10, floorY - 10, TEX_BALL)
      .setOrigin(0.5, 0.5)
      .setScale(SELECT_ACTOR_SCALE);
    this.stageRoot.add([actorShadow, this.ballShadow, this.actor, this.ball]);

    // Dark plate under the court (top at y108); height matches ink so stats at y134 keep 2 px.
    this.plaqueBg = this.add
      .rectangle(SELECT_ACTOR_CX, selectPlaqueCenterY('#7 LEON K.'), 4, 4, hexToNumber(TEAM.kolory.ciemny))
      .setDepth(4);
    this.plaque = pixelText(this, SELECT_ACTOR_CX, SELECT_PLAQUE_TOP, '', {
      size: SELECT_PLAQUE_SIZE,
      origin: [0.5, 0],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hud.fg),
      depth: 5,
    });

    this.meta = pixelText(this, SELECT_ACTOR_CX, SELECT_META_Y, '', {
      size: SELECT_NATIVE_SIZE,
      origin: [0.5, 0],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hudMuted.fg),
      depth: 5,
    });
  }

  private buildTiles(): void {
    ROSTER.forEach((player, index) => {
      const r = tileRect(index);
      const hit = this.add
        .rectangle(
          r.x + Math.floor(r.w / 2),
          r.y + Math.floor(r.h / 2),
          SELECT_TILE_W,
          SELECT_TILE_H,
          0x000000,
          0.001,
        )
        .setInteractive({ useHandCursor: true })
        .setDepth(6);
      const chrome = this.add.graphics().setDepth(3);
      const shine = this.add.graphics().setDepth(4);
      const numberShadow = pixelText(this, 0, 0, String(player.nr), {
        size: SELECT_TILE_NUMBER_SIZE,
        origin: [0.5, 0.5],
        align: 'center',
        tint: tintFor(TEAM.paleta.czarny.obrys),
        depth: 5,
      });
      const number = pixelText(this, 0, 0, String(player.nr), {
        size: SELECT_TILE_NUMBER_SIZE,
        origin: [0.5, 0.5],
        align: 'center',
        tint: tintFor(TEXT_PAIRS.card.fg),
        depth: 5,
      });
      const starAt = selectTileStarRect(r, player.nr);
      const star = this.add
        .image(starAt.x, starAt.y, coachStarTextureKey())
        .setOrigin(0, 0)
        .setDepth(5)
        .setVisible(false);
      const tile: TileView = {
        id: player.id,
        index,
        hit,
        chrome,
        shine,
        numberShadow,
        number,
        star,
        restX: r.x,
        restY: r.y,
      };
      this.tiles.push(tile);
      hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        if (this.phase === 'spinning') {
          this.finishSpinEarly();
          return;
        }
        if (this.phase !== 'idle') return;
        this.selectIndex(index, index - this.cursorIndex);
      });
    });
  }

  private tileFaceRect(tile: TileView, selected: boolean): { x: number; y: number; w: number; h: number } {
    const lift = selected ? 1 : 0;
    const frame = selected ? 2 : 1;
    const depth = selected ? 0 : 2;
    return {
      x: tile.restX + frame,
      y: tile.restY - lift + frame,
      w: SELECT_TILE_W - frame * 2,
      h: SELECT_TILE_H - frame * 2 - depth,
    };
  }

  private drawTile(tile: TileView, selected: boolean): void {
    const lift = selected ? 1 : 0;
    const x = tile.restX;
    const y = tile.restY - lift;
    const g = tile.chrome;
    g.clear();
    const shadow = selected ? 2 : 1;
    g.fillStyle(hexToNumber(TEAM.paleta.czarny.obrys), 1);
    g.fillRect(x + shadow, y + SELECT_TILE_H, SELECT_TILE_W, shadow);
    g.fillRect(x + SELECT_TILE_W, y + shadow, shadow, SELECT_TILE_H);

    if (selected) {
      g.fillStyle(hexToNumber(TEAM.kolory.akcent), 1);
      g.fillRect(x, y, SELECT_TILE_W, SELECT_TILE_H);
      g.fillStyle(hexToNumber(TEAM.paleta.czerwony.cien), 1);
      g.fillRect(x + 2, y + 2, SELECT_TILE_W - 4, SELECT_TILE_H - 4);
      g.fillStyle(hexToNumber(TEAM.paleta.czerwony.swiatlo), 1);
      g.fillRect(x + 2, y + 2, SELECT_TILE_W - 4, 1);
    } else {
      g.fillStyle(hexToNumber(TEAM.paleta.czarny.obrys), 1);
      g.fillRect(x, y, SELECT_TILE_W, SELECT_TILE_H);
      g.fillStyle(hexToNumber(TEAM.kolory.glowny), 1);
      g.fillRect(x + 1, y + 1, SELECT_TILE_W - 2, SELECT_TILE_H - 2);
      g.fillStyle(hexToNumber(TEAM.paleta.czarny.swiatlo), 1);
      g.fillRect(x + 1, y + 1, SELECT_TILE_W - 2, 1);
      g.fillStyle(hexToNumber(TEAM.kolory.ciemny), 1);
      g.fillRect(x + 1, y + SELECT_TILE_H - 3, SELECT_TILE_W - 2, 2);
    }

    const face = this.tileFaceRect(tile, selected);
    const nx = face.x + Math.floor(face.w / 2);
    const ny = face.y + Math.floor(face.h / 2);
    tile.numberShadow.setPosition(nx + 1, ny + 1);
    tile.number.setPosition(nx, ny);
    tile.number.setTint(tintFor(selected ? TEAM.paleta.bialy.swiatlo : TEXT_PAIRS.card.fg));
    const starAt = selectTileStarRect(
      { x, y, w: SELECT_TILE_W, h: SELECT_TILE_H },
      playerById(tile.id)?.nr ?? '',
      selected,
    );
    tile.star.setPosition(starAt.x, starAt.y);
    tile.star.setVisible(playerHasCoachStar(tile.id, CONFIG.coach.starFromLevel));
  }

  private paintPlaqueStar(playerId: string): void {
    this.plaqueStar?.destroy();
    this.plaqueStar = undefined;
    if (!playerHasCoachStar(playerId, CONFIG.coach.starFromLevel) || !this.plaque) return;
    const text = this.plaque.text;
    const starAt = selectPlaqueStarRect(text);
    const star = this.add
      .image(starAt.x, starAt.y, coachStarTextureKey())
      .setOrigin(0, 0)
      .setDepth(6);
    this.plaqueStar = star;
  }

  private updateTileShine(): void {
    for (const tile of this.tiles) tile.shine.clear();
    if (this.reduced || this.phase === 'spinning') return;
    const now = this.time.now;
    const selected = this.tiles.find((tile) => tile.id === this.selectedId);
    if (!selected) return;
    if (now < this.tileShineAt) return;
    const elapsed = now - this.tileShineAt;
    if (elapsed > TILE_SHINE_MS) {
      this.tileShineAt = now + TILE_SHINE_PERIOD_MS;
      return;
    }
    const face = this.tileFaceRect(selected, true);
    const t = elapsed / TILE_SHINE_MS;
    const travel = face.w + face.h;
    const pos = Math.round(t * travel);
    const g = selected.shine;
    g.fillStyle(hexToNumber(TEAM.paleta.bialy.swiatlo), 0.6);
    for (let i = 0; i < TILE_SHINE_W; i += 1) {
      for (let y = 0; y < face.h; y += 1) {
        const x = pos - y + i;
        if (x < 0 || x >= face.w) continue;
        g.fillRect(face.x + x, face.y + y, 1, 1);
      }
    }
  }

  private drawFooter(): void {
    const bottomH = GAME_HEIGHT - SELECT_FOOTER_TOP;
    this.add
      .rectangle(
        GAME_WIDTH / 2,
        SELECT_FOOTER_TOP + bottomH / 2,
        GAME_WIDTH,
        bottomH,
        hexToNumber(TEAM.kolory.ciemny),
      )
      .setDepth(10);
    if (SELECT_GRID_BOTTOM < SELECT_FOOTER_TOP) {
      this.add
        .rectangle(
          GAME_WIDTH / 2,
          (SELECT_GRID_BOTTOM + SELECT_FOOTER_TOP) / 2,
          GAME_WIDTH,
          SELECT_FOOTER_TOP - SELECT_GRID_BOTTOM,
          hexToNumber(TEAM.kolory.ciemny),
        )
        .setDepth(2);
    }

    const losuj = losujButtonRect();
    const graj = grajButtonRect();
    this.makeBarButton(
      losuj.x + SELECT_BTN_W / 2,
      SELECT_BTN_Y,
      'LOSUJ',
      TEXT_PAIRS.lightButton.bg,
      TEXT_PAIRS.lightButton.fg,
      () => this.startSpin(),
    );
    this.makeBarButton(
      graj.x + SELECT_BTN_W / 2,
      SELECT_BTN_Y,
      'GRAJ',
      TEXT_PAIRS.accentButton.bg,
      TEXT_PAIRS.accentButton.fg,
      () => this.startConfirm(),
    );
  }

  private makeBarButton(
    x: number,
    y: number,
    label: string,
    fill: string,
    ink: string,
    onUp: () => void,
  ): void {
    const rect = this.add
      .rectangle(x, y, SELECT_BTN_W, SELECT_BTN_H, hexToNumber(fill))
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
    rect.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      if (this.phase === 'spinning') {
        this.finishSpinEarly();
        return;
      }
      if (this.phase !== 'idle') return;
      onUp();
    });
  }

  private onPointerDown = (): void => {
    if (this.phase === 'spinning') this.finishSpinEarly();
    else if (this.phase === 'confirming') this.skipConfirm();
  };

  private onKey(event: KeyboardEvent): void {
    if (this.phase === 'spinning') {
      this.finishSpinEarly();
      return;
    }
    if (this.phase === 'confirming') {
      this.skipConfirm();
      return;
    }
    if (this.phase !== 'idle') return;
    if (event.code === 'Enter' || event.code === 'Space') {
      this.startConfirm();
      return;
    }
    let dx = 0;
    let dy = 0;
    if (event.code === 'ArrowLeft') dx = -1;
    else if (event.code === 'ArrowRight') dx = 1;
    else if (event.code === 'ArrowUp') dy = -1;
    else if (event.code === 'ArrowDown') dy = 1;
    else return;
    const next = moveTileCursor(this.cursorIndex, dx, dy, ROSTER.length);
    if (next !== this.cursorIndex) this.selectIndex(next, dx !== 0 ? dx : dy);
  }

  private selectIndex(index: number, dir: number): void {
    const player = ROSTER[index];
    if (!player) return;
    playSfx(SfxId.UiClick);
    this.cursorIndex = index;
    this.selectedId = player.id;
    saveSelectedPlayerId(player.id);
    this.paintTiles();
    this.showPlayer(player.id, dir, false);
  }

  private paintTiles(): void {
    for (const tile of this.tiles) {
      this.drawTile(tile, tile.id === this.selectedId);
    }
  }

  private showPlayer(id: string, dir: number, instant: boolean): void {
    const player = playerById(id) ?? ROSTER[0]!;
    const record = getPlayerRecord(DEFAULT_MODE.id, player.id);
    const label = selectPlayerLabel(player);
    this.setPlaqueText(label);
    this.paintPlaqueStar(player.id);
    if (this.mode.selectCoachRecord) {
      this.meta?.setText(selectCoachRecordLine(getPlayerRecord(this.mode.id, player.id)));
    } else {
      this.meta?.setText(selectRecordLine(record));
    }

    const applyPose = () => {
      if (!this.actor || !this.ball) return;
      this.actor.anims.stop();
      this.actor.setFlipX(false);
      this.applyActorSheet(this.facingKey(this.startHand()), ATK.dribbleA);
      this.stickBall();
    };

    this.slideTween?.stop();
    if (instant || this.reduced || dir === 0 || !this.stageRoot) {
      this.stageRoot?.setX(0);
      applyPose();
      return;
    }

    const outX = dir > 0 ? -GAME_WIDTH : GAME_WIDTH;
    const inX = dir > 0 ? GAME_WIDTH : -GAME_WIDTH;
    this.slideTween = this.tweens.add({
      targets: this.stageRoot,
      x: outX,
      duration: Math.floor(SLIDE_MS / 2),
      ease: 'Linear',
      onUpdate: () => {
        if (this.stageRoot) this.stageRoot.x = Math.round(this.stageRoot.x);
      },
      onComplete: () => {
        applyPose();
        if (!this.stageRoot) return;
        this.stageRoot.x = inX;
        this.slideTween = this.tweens.add({
          targets: this.stageRoot,
          x: 0,
          duration: Math.floor(SLIDE_MS / 2),
          ease: 'Linear',
          onUpdate: () => {
            if (this.stageRoot) this.stageRoot.x = Math.round(this.stageRoot.x);
          },
        });
      },
    });
  }

  private startHand(): DribbleHand {
    const player = playerById(this.selectedId);
    return handOf(player) === 'lewa' ? -1 : 1;
  }

  private updateStageActor(): void {
    if (this.phase === 'confirming') return;
    if (!this.actor || !this.ball) return;
    const now = this.time.now;
    const view = selectDribbleAt(now - this.dribbleStartedAt, this.startHand(), this.reduced);
    const blink = stepBlink(
      this.blinkClock,
      now,
      () => this.cosmeticRng.next(),
      !this.reduced && view.phase !== 'cross',
      this.reduced,
    );
    this.blinkClock = blink.clock;
    this.actor.setFlipX(false);
    if (this.reduced || view.phase === 'hold') {
      this.applyActorSheet(this.facingKey(view.hand), ATK.dribbleA);
      this.stickBall();
      return;
    }
    let frame: number = ATK.dribbleA;
    if (view.frame === 'dribbleB') frame = ATK.dribbleB;
    else if (view.frame === 'crossA') frame = ATK.crossA;
    else if (view.frame === 'crossB') frame = ATK.crossB;
    if (blink.closed && (frame === ATK.dribbleA || frame === ATK.dribbleB)) {
      frame = attackerBlinkFrame(frame, true);
    }
    this.applyActorSheet(this.facingKey(view.hand), frame);
    const scale = SELECT_ACTOR_SCALE;
    const elapsed = now - this.dribbleStartedAt;
    let ballY = view.y;
    const local = selectDribbleLocalMs(elapsed, this.reduced);
    if (local !== null) {
      const prevLocal = selectDribbleLocalMs(this.dribblePrevMs, this.reduced);
      const prev = prevLocal !== null && local >= prevLocal ? prevLocal : -1;
      ballY = dribbleShownY(prev, local, CONFIG.fx.dribbleSelectCycleMs, view.hand);
    }
    this.dribblePrevMs = elapsed;
    this.ball.setPosition(
      Math.round(this.actor.x + view.x * scale),
      Math.round(this.actor.y + ballY * scale),
    );
    if (this.ballShadow) {
      const floorY = SELECT_ACTOR_FEET_Y;
      this.ballShadow.setPosition(this.ball.x, floorY);
      this.ballShadow.setAlpha(selectBallShadowAlpha(ballY));
      this.ballShadow.setVisible(true);
    }
  }

  /** Left hand uses the mirrored sheet so the number stays readable. */
  private facingKey(hand: DribbleHand): string {
    const player = playerById(this.selectedId) ?? ROSTER[0]!;
    return selectFacingKey(player.id, handOf(player), hand);
  }

  /** Switch sheets without resetting the current frame to 0. */
  private applyActorSheet(key: string, frame: number): void {
    if (!this.actor) return;
    const next = selectSheetFrame(frame, key);
    if (this.actor.texture.key !== next.key) this.actor.setTexture(next.key, next.frame);
    else if (Number(this.actor.frame.name) !== next.frame) this.actor.setFrame(next.frame);
  }

  private stickBall(): void {
    if (!this.actor || !this.ball) return;
    if (!this.reduced && this.phase !== 'confirming') {
      this.updateStageActor();
      return;
    }
    this.actor.setFlipX(false);
    const current = Number(this.actor.frame.name);
    const frame = Number.isFinite(current) ? current : ATK.dribbleA;
    this.applyActorSheet(this.facingKey(this.startHand()), frame);
    const scale = SELECT_ACTOR_SCALE;
    if (this.phase === 'confirming') {
      const player = playerById(this.selectedId) ?? ROSTER[0]!;
      const offset = ballInHand(frame, handOf(player)) ?? { x: this.startHand() * 6, y: -8 };
      this.ball.setPosition(
        Math.round(this.actor.x + offset.x * scale),
        Math.round(this.actor.y + offset.y * scale),
      );
    } else {
      const held = selectHeldBallOffset(this.startHand(), scale);
      this.ball.setPosition(
        Math.round(this.actor.x + held.x),
        Math.round(this.actor.y + held.y),
      );
    }
    this.ballShadow?.setVisible(false);
  }

  private setPlaqueText(text: string): void {
    this.plaque?.setText(text);
    const size = selectPlaqueSize(text);
    this.plaqueBg?.setPosition(SELECT_ACTOR_CX, selectPlaqueCenterY(text));
    this.plaqueBg?.setSize(size.w, size.h);
    this.plaqueBg?.setOrigin(0.5, 0.5);
  }

  private startSpin(): void {
    if (this.phase !== 'idle') return;
    const target = pickSpinTarget(ROSTER, this.selectedId, () => this.cosmeticRng.next());
    if (!target) return;

    if (this.reduced) {
      playSfx(SfxId.UiClick);
      this.commitSelection(target.id);
      return;
    }

    this.phase = 'spinning';
    this.spinTargetId = target.id;
    const ids = ROSTER.map((p) => p.id);
    const path = buildSpinPath(ids, target.id, () => this.cosmeticRng.next());
    this.clearSpinTimers();
    let elapsed = 0;
    path.forEach((step, i) => {
      elapsed += step.delayMs;
      const timer = this.time.delayedCall(elapsed, () => {
        const idx = ROSTER.findIndex((p) => p.id === step.id);
        if (idx >= 0) {
          this.cursorIndex = idx;
          this.selectedId = step.id;
          this.paintTiles();
          playSfx(SfxId.UiClick, { volumeScale: 0.55 });
        }
        if (i === path.length - 1) this.finishSpin(target.id);
      });
      this.spinTimers.push(timer);
    });
  }

  private finishSpinEarly(): void {
    if (!this.spinTargetId || this.phase !== 'spinning') return;
    const targetId = this.spinTargetId;
    this.clearSpinTimers();
    this.finishSpin(targetId);
  }

  private finishSpin(targetId: string): void {
    this.clearSpinTimers();
    this.phase = 'idle';
    this.spinTargetId = null;
    this.commitSelection(targetId);
    const tile = this.tiles.find((t) => t.id === targetId);
    if (tile && !this.reduced) {
      const white = hexToNumber(TEAM.paleta.bialy.swiatlo);
      tile.chrome.fillStyle(white, 1);
      tile.chrome.fillRect(tile.restX, tile.restY - 1, SELECT_TILE_W, SELECT_TILE_H);
      this.time.delayedCall(80, () => {
        this.paintTiles();
      });
    }
  }

  private commitSelection(id: string): void {
    const idx = ROSTER.findIndex((p) => p.id === id);
    if (idx < 0) return;
    this.cursorIndex = idx;
    this.selectedId = id;
    saveSelectedPlayerId(id);
    this.paintTiles();
    this.showPlayer(id, 0, true);
  }

  private startConfirm(): void {
    if (this.phase !== 'idle' || !this.selectedId) return;
    this.phase = 'confirming';
    playSfx(SfxId.UiClick);
    saveSelectedPlayerId(this.selectedId);
    // Seed once at confirm so defender order matches this run.
    this.runSeed = seedFromUrl();

    const player = playerById(this.selectedId) ?? ROSTER[0]!;

    // Etap 8d: skip the pre-match VS screen — go straight into Game on level 1.
    const goGame = () => {
      this.scene.start('Game', {
        playerId: this.selectedId,
        seed: this.runSeed,
        modeId: this.mode.id,
      });
    };

    if (this.reduced || !this.actor) {
      goGame();
      return;
    }

    this.actor.stop();
    this.applyActorSheet(this.facingKey(this.startHand()), ATK.fakeSet);
    this.stickBall();
    for (const step of SELECT_CONFIRM_STEPS) {
      this.confirmTimers.push(
        this.time.delayedCall(step.at, () => {
          if (!this.actor) return;
          this.applyActorSheet(this.facingKey(this.startHand()), step.frame);
          this.stickBall();
        }),
      );
    }

    this.confirmTimers.push(
      this.time.delayedCall(PUMP_FAKE_MS, () => {
        const bang = `${selectPlayerLabel(player)}!`;
        this.setPlaqueText(bang);
        playSfx(SfxId.AnkleCrowd, { volumeScale: 0.45 });
        // Flash only the player court band — not the full screen.
        const stageH = SELECT_STAGE_BOTTOM - SELECT_STAGE_TOP;
        this.flashRect = this.add
          .rectangle(
            GAME_WIDTH / 2,
            SELECT_STAGE_TOP + stageH / 2,
            GAME_WIDTH,
            stageH,
            hexToNumber(TEAM.paleta.bialy.swiatlo),
            0.85,
          )
          .setDepth(50);
        this.confirmTimers.push(
          this.time.delayedCall(SELECT_CONFIRM_FLASH_MS, () => {
            this.flashRect?.destroy();
            this.flashRect = undefined;
          }),
        );
        // Plate “#7 LEON K.!” holds 400 ms, then the match starts.
        this.confirmTimers.push(this.time.delayedCall(SELECT_CONFIRM_HOLD_MS, () => goGame()));
      }),
    );
  }

  private clearSpinTimers(): void {
    for (const t of this.spinTimers) t.remove(false);
    this.spinTimers = [];
  }

  private skipConfirm(): void {
    if (this.phase !== 'confirming') return;
    this.clearConfirmTimers();
    this.flashRect?.destroy();
    this.flashRect = undefined;
    this.scene.start('Game', {
      playerId: this.selectedId,
      seed: this.runSeed,
      modeId: this.mode.id,
    });
  }

  private clearConfirmTimers(): void {
    for (const t of this.confirmTimers) t.remove(false);
    this.confirmTimers = [];
  }
}
