import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { isMuted, toggleMute, unlockAudio } from '../audio/mute';

const BTN_W = 16;
const BTN_H = 14;
const DEPTH = 200;
const MARGIN = 4;

/** World-space AABB of the mute control (for MENU tap filtering). */
export function muteButtonHit(y = 8): { x: number; y: number; w: number; h: number } {
  return {
    x: GAME_WIDTH - BTN_W - MARGIN,
    y: y - BTN_H / 2,
    w: BTN_W,
    h: BTN_H,
  };
}

export function isMuteButtonHit(x: number, y: number, buttonY = 8): boolean {
  const hit = muteButtonHit(buttonY);
  return x >= hit.x && x <= hit.x + hit.w && y >= hit.y && y <= hit.y + hit.h;
}

/**
 * Top-right speaker icon toggle (Menu / Select / GameOver — not Game HUD).
 * Also binds key M when a keyboard exists.
 */
export function attachMuteButton(scene: Phaser.Scene, y = 8): Phaser.GameObjects.Container {
  const x = GAME_WIDTH - BTN_W / 2 - MARGIN;
  const ink = hexToNumber(TEXT_PAIRS.hud.fg);
  const mutedInk = hexToNumber(TEXT_PAIRS.hudMuted.fg);
  const bg = scene.add
    .rectangle(0, 0, BTN_W, BTN_H, hexToNumber(TEAM.kolory.ciemny))
    .setStrokeStyle(1, hexToNumber(TEAM.kolory.linia))
    .setInteractive({ useHandCursor: true });

  const icon = scene.add.graphics();
  const root = scene.add.container(x, y, [bg, icon]).setDepth(DEPTH).setScrollFactor(0);

  const paint = () => {
    icon.clear();
    const color = isMuted() ? mutedInk : ink;
    // Cone + body.
    icon.fillStyle(color, 1);
    icon.fillRect(-5, -2, 3, 4);
    icon.fillTriangle(-2, -4, -2, 4, 3, 0);
    if (isMuted()) {
      // Slash.
      icon.lineStyle(1, color, 1);
      icon.lineBetween(-5, 5, 5, -5);
    } else {
      // Sound arcs.
      icon.lineStyle(1, color, 1);
      icon.strokeCircle(4, 0, 2);
      icon.strokeCircle(4, 0, 4);
    }
  };
  paint();

  const onToggle = () => {
    void unlockAudio();
    toggleMute();
    paint();
  };

  bg.on(Phaser.Input.Events.POINTER_UP, onToggle);

  const keyboard = scene.input.keyboard;
  if (keyboard) {
    const onKey = (event: KeyboardEvent) => {
      if (event.code === 'KeyM' && !event.repeat) onToggle();
    };
    keyboard.on('keydown', onKey);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => keyboard.off('keydown', onKey));
  }

  return root;
}
