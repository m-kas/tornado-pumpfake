import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { isMuted, toggleMute, unlockAudio } from '../audio/mute';
import { pixelText, tintFor } from '../gfx/pixelText';

const BTN_W = 28;
const BTN_H = 12;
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

/** Top-right mute toggle. Label: SND (on) / OFF (muted). */
export function attachMuteButton(scene: Phaser.Scene, y = 8): Phaser.GameObjects.Container {
  const x = GAME_WIDTH - BTN_W / 2 - MARGIN;
  const bg = scene.add
    .rectangle(0, 0, BTN_W, BTN_H, hexToNumber(TEAM.kolory.ciemny))
    .setStrokeStyle(1, hexToNumber(TEAM.kolory.linia))
    .setInteractive({ useHandCursor: true });

  const label = pixelText(scene, 0, 0, muteLabel(isMuted()), {
    origin: [0.5, 0.5],
    tint: tintFor(TEXT_PAIRS.hud.fg),
  });

  const root = scene.add.container(x, y, [bg, label]).setDepth(DEPTH).setScrollFactor(0);

  const refresh = () => {
    label.setText(muteLabel(isMuted()));
    label.setTint(tintFor(isMuted() ? TEXT_PAIRS.hudMuted.fg : TEXT_PAIRS.hud.fg));
  };
  refresh();

  bg.on(Phaser.Input.Events.POINTER_UP, () => {
    void unlockAudio();
    toggleMute();
    refresh();
  });

  return root;
}

function muteLabel(muted: boolean): string {
  return muted ? 'OFF' : 'SND';
}
