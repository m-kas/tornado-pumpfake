import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { isMuted, toggleMute, unlockAudio } from '../audio/mute';
import { isMusicMuted, toggleMusicMute } from '../audio/music';

const BTN_W = 16;
const BTN_H = 14;
const DEPTH = 200;
const MARGIN = 4;
const GAP = 2;

/** World-space AABB of the mute (speaker) control. */
export function muteButtonHit(y = 8): { x: number; y: number; w: number; h: number } {
  return {
    x: GAME_WIDTH - BTN_W - MARGIN,
    y: y - BTN_H / 2,
    w: BTN_W,
    h: BTN_H,
  };
}

/** World-space AABB of the music (note) control — left of the speaker. */
export function musicButtonHit(y = 8): { x: number; y: number; w: number; h: number } {
  return {
    x: GAME_WIDTH - BTN_W * 2 - MARGIN - GAP,
    y: y - BTN_H / 2,
    w: BTN_W,
    h: BTN_H,
  };
}

export function isMuteButtonHit(x: number, y: number, buttonY = 8): boolean {
  const hit = muteButtonHit(buttonY);
  return x >= hit.x && x <= hit.x + hit.w && y >= hit.y && y <= hit.y + hit.h;
}

export function isMusicButtonHit(x: number, y: number, buttonY = 8): boolean {
  const hit = musicButtonHit(buttonY);
  return x >= hit.x && x <= hit.x + hit.w && y >= hit.y && y <= hit.y + hit.h;
}

/** True when a MENU tap hit speaker or note (stay on menu). */
export function isAudioControlHit(x: number, y: number, buttonY = 8): boolean {
  return isMuteButtonHit(x, y, buttonY) || isMusicButtonHit(x, y, buttonY);
}

/**
 * Top-right speaker + note toggles (Menu / Select / GameOver — not Game HUD).
 * Keys: M = speaker (everything), N = note (music only).
 */
export function attachMuteButton(scene: Phaser.Scene, y = 8): Phaser.GameObjects.Container {
  const ink = hexToNumber(TEXT_PAIRS.hud.fg);
  const mutedInk = hexToNumber(TEXT_PAIRS.hudMuted.fg);
  const dark = hexToNumber(TEAM.kolory.ciemny);
  const line = hexToNumber(TEAM.kolory.linia);

  const muteHit = muteButtonHit(y);
  const musicHit = musicButtonHit(y);

  const makeBtn = (cx: number) => {
    const bg = scene.add
      .rectangle(0, 0, BTN_W, BTN_H, dark)
      .setStrokeStyle(1, line)
      .setInteractive({ useHandCursor: true });
    const icon = scene.add.graphics();
    const root = scene.add.container(cx, y, [bg, icon]).setDepth(DEPTH).setScrollFactor(0);
    return { bg, icon, root };
  };

  const speaker = makeBtn(muteHit.x + BTN_W / 2);
  const note = makeBtn(musicHit.x + BTN_W / 2);

  const paintSpeaker = () => {
    speaker.icon.clear();
    const color = isMuted() ? mutedInk : ink;
    speaker.icon.fillStyle(color, 1);
    speaker.icon.fillRect(-5, -2, 3, 4);
    speaker.icon.fillTriangle(-2, -4, -2, 4, 3, 0);
    if (isMuted()) {
      speaker.icon.lineStyle(1, color, 1);
      speaker.icon.lineBetween(-5, 5, 5, -5);
    } else {
      speaker.icon.lineStyle(1, color, 1);
      speaker.icon.strokeCircle(4, 0, 2);
      speaker.icon.strokeCircle(4, 0, 4);
    }
  };

  const paintNote = () => {
    note.icon.clear();
    const color = isMusicMuted() ? mutedInk : ink;
    note.icon.fillStyle(color, 1);
    // Stem + flag + head.
    note.icon.fillRect(1, -5, 1, 8);
    note.icon.fillTriangle(2, -5, 6, -3, 2, -1);
    note.icon.fillCircle(-1, 3, 2.5);
    if (isMusicMuted()) {
      note.icon.lineStyle(1, color, 1);
      note.icon.lineBetween(-5, 5, 5, -5);
    }
  };

  const paint = () => {
    paintSpeaker();
    paintNote();
  };
  paint();

  const onSpeaker = () => {
    void unlockAudio();
    toggleMute();
    paint();
  };
  const onNote = () => {
    void unlockAudio();
    toggleMusicMute();
    paint();
  };

  speaker.bg.on(Phaser.Input.Events.POINTER_UP, onSpeaker);
  note.bg.on(Phaser.Input.Events.POINTER_UP, onNote);

  const keyboard = scene.input.keyboard;
  if (keyboard) {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code === 'KeyM') onSpeaker();
      if (event.code === 'KeyN') onNote();
    };
    keyboard.on('keydown', onKey);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => keyboard.off('keydown', onKey));
  }

  // Return speaker root for call-site compatibility; note is a sibling.
  return speaker.root;
}
