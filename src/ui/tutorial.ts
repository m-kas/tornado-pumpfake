/**
 * Tutorial boards for first-run + menu/pause JAK GRAĆ (Etap 8c polish).
 * Opaque full-screen card; one builder for all hosts.
 */

import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { ROSTER } from '../data/roster';
import { TEAM, hexToNumber } from '../data/team';
import { DEF, defenderKey } from '../gfx/actors';
import { FONT_LINE_GAP } from '../gfx/fontGlyphs';
import { iconKey, TEX_BALL_MONEY, TEX_HEART } from '../gfx/install';
import { pixelText, tintFor } from '../gfx/pixelText';
import { ICON_SIZE } from '../gfx/props';
import { OVERLAY_TITLE_SIZE, addOverlayCard } from './overlayStyle';
import {
  TUTORIAL_BOARD_BUTTONS,
  TUTORIAL_BOARD_GOAL,
  TUTORIAL_BOARD_WHEN,
  TUTORIAL_ICON_GAP,
  TUTORIAL_LEFT_COL,
  TUTORIAL_MAX_W,
  TUTORIAL_MIN_GAP,
  TUTORIAL_PAD_X,
  TUTORIAL_PAGE_COUNT,
  TUTORIAL_SKIP,
  sideTextMaxWidth,
  tutorialHint,
  wrapPointText,
  type TutorialFinishMode,
} from './tutorialLayout';

export type TutorialHost = {
  /** Advance finished or skipped. */
  onDone: () => void;
  /** Last-board hint: play (in-game first run) or close (menu / pause). */
  finishMode?: TutorialFinishMode;
};

export type TutorialOverlay = {
  root: Phaser.GameObjects.Container;
  /** 0..2 */
  page: number;
  advance: () => void;
  skip: () => void;
  isSkipHit: (x: number, y: number) => boolean;
  destroy: () => void;
};

const DEPTH = 180;
const FOOTER_Y = GAME_HEIGHT - 28;
const DOT_Y = GAME_HEIGHT - 42;

/** Build the three-page tutorial overlay. */
export function createTutorialOverlay(scene: Phaser.Scene, host: TutorialHost): TutorialOverlay {
  const finishMode: TutorialFinishMode = host.finishMode ?? 'play';
  const root = scene.add.container(0, 0).setDepth(DEPTH);

  const { border, fill } = addOverlayCard(scene, DEPTH);
  // Re-parent into root so destroy() clears everything.
  root.add(border);
  root.add(fill);

  const pageRoot = scene.add.container(0, 0);
  root.add(pageRoot);

  const dots = scene.add.graphics().setDepth(DEPTH + 2);
  root.add(dots);

  const hint = pixelText(scene, GAME_WIDTH / 2, FOOTER_Y, tutorialHint(0, finishMode), {
    origin: [0.5, 0.5],
    align: 'center',
    tint: tintFor(TEXT_PAIRS.hudMuted.fg),
  });
  root.add(hint);

  // Top-left — mute/music icons stay top-right on menu / pause hosts.
  const skipLabel = pixelText(scene, TUTORIAL_PAD_X, 10, TUTORIAL_SKIP, {
    origin: [0, 0],
    tint: tintFor(TEXT_PAIRS.hudMuted.fg),
  });
  root.add(skipLabel);
  const skipHit = scene.add
    .zone(TUTORIAL_PAD_X + 24, 14, 48, 20)
    .setInteractive({ useHandCursor: true });
  root.add(skipHit);

  const state = { page: 0, closed: false };

  const paintDots = () => {
    dots.clear();
    const gap = 8;
    const total = (TUTORIAL_PAGE_COUNT - 1) * gap;
    const startX = GAME_WIDTH / 2 - total / 2;
    for (let i = 0; i < TUTORIAL_PAGE_COUNT; i += 1) {
      const x = startX + i * gap;
      const on = i === state.page;
      if (on) {
        dots.fillStyle(hexToNumber(TEAM.kolory.jasny), 1);
        dots.fillCircle(x, DOT_Y, 2);
      } else {
        dots.lineStyle(1, hexToNumber(TEAM.kolory.przygaszony), 1);
        dots.strokeCircle(x, DOT_Y, 2);
      }
    }
  };

  const paint = () => {
    pageRoot.removeAll(true);
    if (state.page === 0) buildGoalBoard(scene, pageRoot);
    else if (state.page === 1) buildButtonsBoard(scene, pageRoot);
    else buildWhenBoard(scene, pageRoot);
    hint.setText(tutorialHint(state.page, finishMode));
    paintDots();
  };
  paint();

  const finish = () => {
    if (state.closed) return;
    state.closed = true;
    host.onDone();
  };

  const advance = () => {
    if (state.closed) return;
    if (state.page < TUTORIAL_PAGE_COUNT - 1) {
      state.page += 1;
      paint();
      return;
    }
    finish();
  };

  const skip = () => finish();

  skipHit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
    pointer.event?.stopPropagation?.();
    skip();
  });

  const isSkipHit = (x: number, y: number) => {
    const b = skipHit.getBounds();
    return x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height;
  };

  return {
    root,
    get page() {
      return state.page;
    },
    advance,
    skip,
    isSkipHit,
    destroy: () => {
      state.closed = true;
      root.destroy(true);
    },
  };
}

function buildGoalBoard(scene: Phaser.Scene, parent: Phaser.GameObjects.Container): void {
  let y = 36;
  const title = pixelText(scene, GAME_WIDTH / 2, y, TUTORIAL_BOARD_GOAL.title, {
    size: OVERLAY_TITLE_SIZE,
    origin: [0.5, 0],
    align: 'center',
    tint: tintFor(TEXT_PAIRS.hud.fg),
  });
  parent.add(title);
  y += title.height + TUTORIAL_MIN_GAP + 10;

  for (const line of TUTORIAL_BOARD_GOAL.lines) {
    const wrapped = wrapPointText(line.text, TUTORIAL_MAX_W);
    const body = pixelText(scene, GAME_WIDTH / 2, y, wrapped.join('\n'), {
      origin: [0.5, 0],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hud.fg),
      lineSpacing: FONT_LINE_GAP,
    });
    parent.add(body);

    if (line.hearts) {
      const heartY = y + body.height + 3;
      const step = 9;
      const totalW = line.hearts * step - 2;
      const startX = Math.floor((GAME_WIDTH - totalW) / 2);
      for (let i = 0; i < line.hearts; i += 1) {
        parent.add(
          scene.add
            .image(startX + i * step, heartY, TEX_HEART)
            .setOrigin(0, 0),
        );
      }
      y += body.height + 10 + TUTORIAL_MIN_GAP + 4;
    } else {
      y += body.height + TUTORIAL_MIN_GAP + 6;
    }
  }
}

function buildButtonsBoard(scene: Phaser.Scene, parent: Phaser.GameObjects.Container): void {
  let y = 32;
  const title = pixelText(scene, GAME_WIDTH / 2, y, TUTORIAL_BOARD_BUTTONS.title, {
    size: OVERLAY_TITLE_SIZE,
    origin: [0.5, 0],
    align: 'center',
    tint: tintFor(TEXT_PAIRS.hud.fg),
  });
  parent.add(title);
  y += title.height + TUTORIAL_MIN_GAP + 8;

  const bodyMax = sideTextMaxWidth(ICON_SIZE);
  for (const action of TUTORIAL_BOARD_BUTTONS.actions) {
    const pair = action.key === 'shoot' ? TEXT_PAIRS.accentButton : TEXT_PAIRS.actionButton;
    const mini = scene.add
      .rectangle(
        TUTORIAL_PAD_X + ICON_SIZE / 2,
        y + ICON_SIZE / 2,
        ICON_SIZE + 4,
        ICON_SIZE + 4,
        hexToNumber(pair.bg),
      )
      .setStrokeStyle(1, hexToNumber(TEAM.kolory.linia));
    const icon = scene.add
      .image(TUTORIAL_PAD_X + ICON_SIZE / 2, y + ICON_SIZE / 2, iconKey(action.key))
      .setOrigin(0.5, 0.5);
    parent.add(mini);
    parent.add(icon);

    const textX = TUTORIAL_PAD_X + ICON_SIZE + 6 + TUTORIAL_ICON_GAP;
    const wrapped = wrapPointText(action.text, bodyMax);
    const body = pixelText(scene, textX, y + 2, wrapped.join('\n'), {
      tint: tintFor(TEXT_PAIRS.hud.fg),
      lineSpacing: FONT_LINE_GAP,
    });
    parent.add(body);
    y += Math.max(ICON_SIZE + 4, body.height + 2) + TUTORIAL_MIN_GAP + 3;
  }

  y += 4;
  const ruleLines = wrapPointText(TUTORIAL_BOARD_BUTTONS.rule, TUTORIAL_MAX_W);
  const rule = pixelText(scene, GAME_WIDTH / 2, y, ruleLines.join('\n'), {
    origin: [0.5, 0],
    align: 'center',
    tint: tintFor(TEXT_PAIRS.open.fg),
    lineSpacing: FONT_LINE_GAP,
  });
  parent.add(rule);
}

function buildWhenBoard(scene: Phaser.Scene, parent: Phaser.GameObjects.Container): void {
  let y = 32;
  const title = pixelText(scene, GAME_WIDTH / 2, y, TUTORIAL_BOARD_WHEN.title, {
    size: OVERLAY_TITLE_SIZE,
    origin: [0.5, 0],
    align: 'center',
    tint: tintFor(TEXT_PAIRS.hud.fg),
  });
  parent.add(title);
  y += title.height + TUTORIAL_MIN_GAP + 8;

  const bodyMax = sideTextMaxWidth(TUTORIAL_LEFT_COL);
  const textX = TUTORIAL_PAD_X + TUTORIAL_LEFT_COL + TUTORIAL_ICON_GAP;

  for (const line of TUTORIAL_BOARD_WHEN.lines) {
    const leftCx = TUTORIAL_PAD_X + TUTORIAL_LEFT_COL / 2;
    const leftCy = y + 8;

    if (line.id === 'open') {
      const plate = scene.add
        .rectangle(leftCx, leftCy, 34, 12, hexToNumber(TEAM.kolory.ciemny))
        .setStrokeStyle(1, hexToNumber(TEAM.kolory.linia));
      const open = pixelText(scene, leftCx, leftCy, 'OPEN', {
        origin: [0.5, 0.5],
        align: 'center',
        tint: tintFor(TEXT_PAIRS.open.fg),
      });
      parent.add(plate);
      parent.add(open);
    } else if (line.id === 'meter') {
      parent.add(buildMiniMeter(scene, leftCx, leftCy));
    } else if (line.id === 'money') {
      parent.add(scene.add.image(leftCx, leftCy, TEX_BALL_MONEY).setOrigin(0.5, 0.5));
    } else {
      const player = ROSTER[0] ?? { id: 'demo', wzrost: 'sredni' as const };
      const key = defenderKey(player.id);
      if (scene.textures.exists(key)) {
        parent.add(
          scene.add.image(leftCx, leftCy + 4, key, DEF.slideA).setOrigin(0.5, 0.5).setScale(1),
        );
      } else {
        const stub = scene.add
          .rectangle(leftCx, leftCy, 16, 20, hexToNumber(TEAM.kolory.glowny))
          .setStrokeStyle(1, hexToNumber(TEAM.kolory.linia));
        parent.add(stub);
      }
    }

    const wrapped = wrapPointText(line.text, bodyMax);
    const body = pixelText(scene, textX, y, wrapped.join('\n'), {
      tint: tintFor(TEXT_PAIRS.hud.fg),
      lineSpacing: FONT_LINE_GAP,
    });
    parent.add(body);
    y += Math.max(22, body.height) + TUTORIAL_MIN_GAP + 5;
  }
}

/** Tiny static shot-meter strip for the when-board. */
function buildMiniMeter(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Container {
  const w = 28;
  const h = 6;
  const track = scene.add
    .rectangle(0, 0, w, h, hexToNumber(TEAM.gra.strefaSlaba))
    .setStrokeStyle(1, hexToNumber(TEAM.paleta.czarny.obrys));
  const green = scene.add
    .rectangle(2, 0, 8, h - 2, hexToNumber(TEAM.gra.strefaZielona))
    .setOrigin(0, 0.5);
  const yellow = scene.add
    .rectangle(-6, 0, 4, h - 2, hexToNumber(TEAM.gra.strefaZolta))
    .setOrigin(0, 0.5);
  return scene.add.container(x, y, [track, yellow, green]);
}
