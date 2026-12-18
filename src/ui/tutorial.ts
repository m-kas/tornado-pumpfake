/**
 * Tutorial boards for first-run + menu JAK GRAĆ (Etap 8c).
 * One builder for both hosts.
 */

import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { FONT_LINE_GAP } from '../gfx/fontGlyphs';
import { iconKey, TEX_BALL_MONEY } from '../gfx/install';
import { pixelText, tintFor } from '../gfx/pixelText';
import { ICON_SIZE } from '../gfx/props';
import {
  TUTORIAL_BOARD_1,
  TUTORIAL_BOARD_2,
  TUTORIAL_HINT,
  TUTORIAL_ICON_GAP,
  TUTORIAL_MAX_W,
  TUTORIAL_MIN_GAP,
  TUTORIAL_PAD_X,
} from './tutorialLayout';

export type TutorialHost = {
  /** Advance or finish; return true when the host should close. */
  onDone: () => void;
};

export type TutorialOverlay = {
  root: Phaser.GameObjects.Container;
  /** 0 = board 1, 1 = board 2. */
  page: number;
  advance: () => void;
  destroy: () => void;
};

const DEPTH = 180;

/** Build the two-page tutorial overlay. Tap/advance flips pages, then calls onDone. */
export function createTutorialOverlay(scene: Phaser.Scene, host: TutorialHost): TutorialOverlay {
  const root = scene.add.container(0, 0).setDepth(DEPTH);

  const veil = scene.add
    .rectangle(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      GAME_WIDTH,
      GAME_HEIGHT,
      hexToNumber(TEAM.kolory.ciemny),
    )
    .setAlpha(0.82);
  root.add(veil);

  const pageRoot = scene.add.container(0, 0);
  root.add(pageRoot);

  const hint = pixelText(scene, GAME_WIDTH / 2, GAME_HEIGHT - 14, TUTORIAL_HINT, {
    origin: [0.5, 0.5],
    align: 'center',
    tint: tintFor(TEXT_PAIRS.bannerHint.fg),
  });
  root.add(hint);

  const state = { page: 0 };
  const paint = () => {
    pageRoot.removeAll(true);
    if (state.page === 0) buildBoard1(scene, pageRoot);
    else buildBoard2(scene, pageRoot);
  };
  paint();

  const advance = () => {
    if (state.page === 0) {
      state.page = 1;
      paint();
      return;
    }
    host.onDone();
  };

  return {
    root,
    get page() {
      return state.page;
    },
    advance,
    destroy: () => {
      root.destroy(true);
    },
  };
}

function buildBoard1(scene: Phaser.Scene, parent: Phaser.GameObjects.Container): void {
  let y = 24;
  const title = pixelText(scene, GAME_WIDTH / 2, y, TUTORIAL_BOARD_1.title, {
    size: 12,
    origin: [0.5, 0],
    align: 'center',
    tint: tintFor(TEXT_PAIRS.hud.fg),
  });
  parent.add(title);
  y += title.height + TUTORIAL_MIN_GAP + 4;

  for (const action of TUTORIAL_BOARD_1.actions) {
    const row = scene.add.container(TUTORIAL_PAD_X, y);
    const icon = scene.add.image(0, 0, iconKey(action.key)).setOrigin(0, 0);
    const label = pixelText(scene, ICON_SIZE + TUTORIAL_ICON_GAP, 2, action.label, {
      tint: tintFor(TEXT_PAIRS.hud.fg),
    });
    const textX = ICON_SIZE + TUTORIAL_ICON_GAP + label.width + TUTORIAL_ICON_GAP;
    const body = pixelText(scene, textX, 2, action.text, {
      tint: tintFor(TEXT_PAIRS.hudMuted.fg),
      maxWidth: GAME_WIDTH - TUTORIAL_PAD_X - textX - TUTORIAL_PAD_X,
      lineSpacing: FONT_LINE_GAP,
    });
    row.add([icon, label, body]);
    parent.add(row);
    y += Math.max(ICON_SIZE, body.height + 2) + TUTORIAL_MIN_GAP;
  }

  y += 4;
  const rule = pixelText(scene, GAME_WIDTH / 2, y, TUTORIAL_BOARD_1.rule, {
    origin: [0.5, 0],
    align: 'center',
    tint: tintFor(TEXT_PAIRS.open.fg),
    maxWidth: TUTORIAL_MAX_W,
    lineSpacing: FONT_LINE_GAP,
  });
  parent.add(rule);
}

function buildBoard2(scene: Phaser.Scene, parent: Phaser.GameObjects.Container): void {
  let y = 28;
  const title = pixelText(scene, GAME_WIDTH / 2, y, TUTORIAL_BOARD_2.title, {
    size: 12,
    origin: [0.5, 0],
    align: 'center',
    tint: tintFor(TEXT_PAIRS.hud.fg),
  });
  parent.add(title);
  y += title.height + TUTORIAL_MIN_GAP + 6;

  for (const line of TUTORIAL_BOARD_2.lines) {
    if (line.id === 'open') {
      const plate = scene.add
        .rectangle(0, 0, 36, 12, hexToNumber(TEAM.kolory.ciemny))
        .setOrigin(0.5, 0);
      const open = pixelText(scene, 0, 2, 'OPEN', {
        origin: [0.5, 0],
        align: 'center',
        tint: tintFor(TEXT_PAIRS.open.fg),
      });
      const marker = scene.add.container(GAME_WIDTH / 2, y, [plate, open]);
      parent.add(marker);
      y += 14 + TUTORIAL_MIN_GAP;
    } else if (line.id === 'money') {
      const ball = scene.add.image(TUTORIAL_PAD_X + 4, y + 2, TEX_BALL_MONEY).setOrigin(0, 0);
      parent.add(ball);
      const badge = scene.add
        .rectangle(TUTORIAL_PAD_X + 28, y, 72, 11, hexToNumber(TEAM.kolory.akcent))
        .setOrigin(0, 0);
      const badgeLabel = pixelText(scene, TUTORIAL_PAD_X + 28 + 36, y + 5, 'MONEY BALL', {
        origin: [0.5, 0.5],
        align: 'center',
        tint: tintFor(TEAM.paleta.bialy.swiatlo),
      });
      parent.add(badge);
      parent.add(badgeLabel);
      y += 14 + TUTORIAL_MIN_GAP;
    } else {
      const head = pixelText(scene, TUTORIAL_PAD_X, y, line.title, {
        tint: tintFor(TEXT_PAIRS.hud.fg),
      });
      parent.add(head);
      y += head.height + 1;
    }

    const body = pixelText(scene, TUTORIAL_PAD_X, y, line.text, {
      tint: tintFor(TEXT_PAIRS.hudMuted.fg),
      maxWidth: TUTORIAL_MAX_W,
      lineSpacing: FONT_LINE_GAP,
    });
    parent.add(body);
    y += body.height + TUTORIAL_MIN_GAP + 4;
  }
}
