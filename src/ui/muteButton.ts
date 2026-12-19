import Phaser from 'phaser';
import { GAME_WIDTH } from '../config';
import { isMuted, toggleMute, unlockAudio } from '../audio/mute';
import { isMusicMuted, toggleMusicMute } from '../audio/music';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { pixelText, tintFor } from '../gfx/pixelText';
import {
  TEX_NOTE,
  TEX_NOTE_OFF,
  TEX_SPEAKER,
  TEX_SPEAKER_OFF,
} from '../gfx/install';

const BTN_W = 16;
const BTN_H = 14;
const DEPTH = 200;
const MARGIN = 4;
const GAP = 2;

export const PAUSE_SFX_CAPTION = 'EFEKTY';
export const PAUSE_MUSIC_CAPTION = 'MUZYKA';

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
 * Top-right speaker + note toggles (Menu / Select / GameOver / Pause).
 * Keys: M = effects + vibration, N = music only.
 */
export function attachMuteButton(
  scene: Phaser.Scene,
  y = 8,
  options: { captions?: boolean } = {},
): Phaser.GameObjects.Container {
  const muteHit = muteButtonHit(y);
  const musicHit = musicButtonHit(y);

  const makeBtn = (cx: number) => {
    const bg = scene.add
      .rectangle(0, 0, BTN_W, BTN_H, hexToNumber(TEAM.kolory.ciemny))
      .setStrokeStyle(1, hexToNumber(TEAM.kolory.linia))
      .setInteractive({ useHandCursor: true });
    const icon = scene.add.image(0, 0, TEX_SPEAKER).setOrigin(0.5, 0.5);
    const root = scene.add.container(cx, y, [bg, icon]).setDepth(DEPTH).setScrollFactor(0);
    return { bg, icon, root };
  };

  const speaker = makeBtn(muteHit.x + BTN_W / 2);
  const note = makeBtn(musicHit.x + BTN_W / 2);
  note.icon.setTexture(TEX_NOTE);

  const paint = () => {
    speaker.icon.setTexture(isMuted() ? TEX_SPEAKER_OFF : TEX_SPEAKER);
    note.icon.setTexture(isMusicMuted() ? TEX_NOTE_OFF : TEX_NOTE);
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

  if (options.captions) {
    const capY = y + BTN_H / 2 + 2;
    // Captions are wider than the 16 px buttons — dock them to the right edge with a 2 px gap.
    const efekty = pixelText(scene, 0, capY, PAUSE_SFX_CAPTION, {
      tint: tintFor(TEXT_PAIRS.hudMuted.fg),
      depth: DEPTH,
    });
    efekty.x = GAME_WIDTH - 2 - efekty.width;
    const muzyka = pixelText(scene, 0, capY, PAUSE_MUSIC_CAPTION, {
      tint: tintFor(TEXT_PAIRS.hudMuted.fg),
      depth: DEPTH,
    });
    muzyka.x = efekty.x - 2 - muzyka.width;
  }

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

  return speaker.root;
}
