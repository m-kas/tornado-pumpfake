import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { ICON_SIZE } from '../gfx/props';
import { iconKey } from '../gfx/install';
import { pixelText, tintFor } from '../gfx/pixelText';
import { prefersReducedMotion } from '../audio/engine';
import {
  BUTTON_AREA_TOP,
  actionButtonRect,
  type ActionKey,
} from './buttonLayout';
import {
  BUTTON_DEPTH_PRESS,
  BUTTON_DEPTH_REST,
  BUTTON_PRESS_MS,
  BUTTON_PRESS_SHIFT,
  darkenHex,
  openFrameAlpha,
  shootFrameLit,
  shootIsPressed,
  tapStillPressed,
} from './buttonPress';
import type { ActionButtons } from './input';

type ButtonDef = {
  key: ActionKey;
  label: string;
};

const BUTTONS: ButtonDef[] = [
  { key: 'fake', label: 'FAKE' },
  { key: 'crossover', label: 'CROSS' },
  { key: 'drive', label: 'DRIVE' },
  { key: 'shoot', label: 'SHOOT' },
];

const ICON_LABEL_GAP = 3;

type ButtonView = {
  key: ActionKey;
  hit: Phaser.GameObjects.Rectangle;
  chrome: Phaser.GameObjects.Graphics;
  frame: Phaser.GameObjects.Graphics;
  content: Phaser.GameObjects.Container;
  restX: number;
  restY: number;
  w: number;
  h: number;
  pressedAt: number | null;
};

export type ActionPad = {
  buttons: ActionButtons;
  pressTap: (key: ActionKey) => void;
  setShootHeld: (held: boolean) => void;
  setOpenVisible: (visible: boolean) => void;
  update: (now: number) => void;
};

function faceColor(key: ActionKey, pressed: boolean): string {
  const base = key === 'shoot' ? TEAM.kolory.akcent : TEAM.kolory.glowny;
  return pressed ? darkenHex(base) : base;
}

function highlightColor(key: ActionKey): string {
  return key === 'shoot' ? TEAM.paleta.czerwony.swiatlo : TEAM.paleta.czarny.swiatlo;
}

function depthColor(key: ActionKey): string {
  return key === 'shoot' ? TEAM.paleta.czerwony.cien : TEAM.kolory.ciemny;
}

function drawChrome(
  g: Phaser.GameObjects.Graphics,
  view: ButtonView,
  pressed: boolean,
): void {
  const { restX: x, restY: y, w, h, key } = view;
  g.clear();
  g.fillStyle(hexToNumber(TEAM.paleta.czarny.obrys), 1);
  g.fillRect(x, y, w, h);

  const depth = pressed ? BUTTON_DEPTH_PRESS : BUTTON_DEPTH_REST;
  const faceShift = pressed ? BUTTON_PRESS_SHIFT : 0;
  const innerX = x + 1;
  const innerY = y + 1 + faceShift;
  const innerW = w - 2;
  const innerH = h - 2 - faceShift;

  g.fillStyle(hexToNumber(depthColor(key)), 1);
  g.fillRect(innerX, y + h - 1 - depth, innerW, depth);

  g.fillStyle(hexToNumber(faceColor(key, pressed)), 1);
  g.fillRect(innerX, innerY, innerW, Math.max(1, innerH - depth));

  if (!pressed) {
    g.fillStyle(hexToNumber(highlightColor(key)), 1);
    g.fillRect(innerX, y + 1, innerW, 1);
  }
}

function drawOpenFrame(
  g: Phaser.GameObjects.Graphics,
  view: ButtonView,
  alpha: number,
): void {
  g.clear();
  if (alpha <= 0) return;
  g.lineStyle(1, hexToNumber(TEAM.paleta.bialy.swiatlo), alpha);
  g.strokeRect(view.restX + 0.5, view.restY + 0.5, view.w - 1, view.h - 1);
}

/** Draws the 2×2 control pad in the bottom 120 px. */
export function createActionButtons(scene: Phaser.Scene): ActionPad {
  scene.add
    .rectangle(
      GAME_WIDTH / 2,
      BUTTON_AREA_TOP + (GAME_HEIGHT - BUTTON_AREA_TOP) / 2,
      GAME_WIDTH,
      GAME_HEIGHT - BUTTON_AREA_TOP,
      hexToNumber(TEAM.kolory.ciemny),
    )
    .setDepth(10);

  const views = new Map<ActionKey, ButtonView>();
  const result = {} as ActionButtons;
  let shootHeld = false;
  let openVisible = false;

  for (const def of BUTTONS) {
    const rect = actionButtonRect(def.key);
    const pair = def.key === 'shoot' ? TEXT_PAIRS.accentButton : TEXT_PAIRS.actionButton;
    const hit = scene.add
      .rectangle(rect.x, rect.y, rect.w, rect.h, 0x000000, 0.001)
      .setOrigin(0, 0)
      .setInteractive({ useHandCursor: true })
      .setDepth(14);

    const chrome = scene.add.graphics().setDepth(11);
    const frame = scene.add.graphics().setDepth(13);
    const faceH = rect.h - 2 - BUTTON_DEPTH_REST;
    const labelShadow = pixelText(scene, 0, 0, def.label, {
      origin: [0.5, 0],
      tint: tintFor(TEAM.paleta.czarny.obrys),
    });
    const label = pixelText(scene, 0, 0, def.label, {
      origin: [0.5, 0],
      tint: tintFor(pair.fg),
    });
    const iconShadow = scene.add.image(1, 1, iconKey(def.key)).setOrigin(0.5, 0).setTint(
      hexToNumber(TEAM.paleta.czarny.obrys),
    );
    const icon = scene.add.image(0, 0, iconKey(def.key)).setOrigin(0.5, 0);
    const stackH = ICON_SIZE + ICON_LABEL_GAP + label.height;
    const stackTop = Math.floor((faceH - stackH) / 2);
    icon.setPosition(0, stackTop);
    iconShadow.setPosition(1, stackTop + 1);
    label.setPosition(0, stackTop + ICON_SIZE + ICON_LABEL_GAP);
    labelShadow.setPosition(1, stackTop + ICON_SIZE + ICON_LABEL_GAP + 1);

    const content = scene.add
      .container(rect.x + Math.floor(rect.w / 2), rect.y + 1, [
        iconShadow,
        icon,
        labelShadow,
        label,
      ])
      .setDepth(12);

    const view: ButtonView = {
      key: def.key,
      hit,
      chrome,
      frame,
      content,
      restX: rect.x,
      restY: rect.y,
      w: rect.w,
      h: rect.h,
      pressedAt: null,
    };
    views.set(def.key, view);
    result[def.key] = hit;
    drawChrome(chrome, view, false);

    hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      if (def.key === 'shoot') shootHeld = true;
      else view.pressedAt = scene.time.now;
    });
    if (def.key === 'shoot') {
      const release = () => {
        shootHeld = false;
      };
      hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, release);
      hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, release);
    }
  }

  const paint = (now: number) => {
    const reduced = prefersReducedMotion();
    for (const view of views.values()) {
      let pressed = false;
      if (view.key === 'shoot') pressed = shootIsPressed(shootHeld);
      else if (view.pressedAt !== null) {
        pressed = tapStillPressed(view.pressedAt, now, BUTTON_PRESS_MS);
        if (!pressed) view.pressedAt = null;
      }
      drawChrome(view.chrome, view, pressed);
      view.content.y = view.restY + 1 + (pressed ? BUTTON_PRESS_SHIFT : 0);
      if (view.key === 'shoot') {
        const lit = shootFrameLit(openVisible);
        drawOpenFrame(view.frame, view, lit ? openFrameAlpha(now, reduced) : 0);
      }
    }
  };

  paint(scene.time.now);

  return {
    buttons: result,
    pressTap: (key) => {
      const view = views.get(key);
      if (!view || key === 'shoot') return;
      view.pressedAt = scene.time.now;
    },
    setShootHeld: (held) => {
      shootHeld = held;
    },
    setOpenVisible: (visible) => {
      openVisible = visible;
    },
    update: (now) => {
      paint(now);
    },
  };
}
