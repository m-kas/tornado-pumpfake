import Phaser from 'phaser';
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
import {
  PAUSE_CAPTION_RIGHT,
  PAUSE_SOUND_PANEL,
  SOUND_BTN_H,
  SOUND_BTN_W,
  pauseNoteHit,
  pauseSoundCaptions,
  pauseSpeakerHit,
  soundNoteHit,
  soundSpeakerHit,
} from './pauseLayout';

const DEPTH = 200;

export const PAUSE_SFX_CAPTION = 'EFEKTY';
export const PAUSE_MUSIC_CAPTION = 'MUZYKA';

/** World-space AABB of the mute (speaker) control. */
export function muteButtonHit(y = 8): { x: number; y: number; w: number; h: number } {
  return soundSpeakerHit(y);
}

/** World-space AABB of the music (note) control — left of the speaker. */
export function musicButtonHit(y = 8): { x: number; y: number; w: number; h: number } {
  return soundNoteHit(y);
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
  const pauseCluster = Boolean(options.captions);
  const muteHit = pauseCluster ? pauseSpeakerHit() : muteButtonHit(y);
  const musicHit = pauseCluster ? pauseNoteHit() : musicButtonHit(y);

  if (pauseCluster) {
    scene.add
      .rectangle(
        PAUSE_SOUND_PANEL.x,
        PAUSE_SOUND_PANEL.y,
        PAUSE_SOUND_PANEL.w,
        PAUSE_SOUND_PANEL.h,
        hexToNumber(TEAM.kolory.ciemny),
      )
      .setOrigin(0, 0)
      .setDepth(DEPTH - 1)
      .setScrollFactor(0);
  }

  const makeBtn = (cx: number, cy: number) => {
    const bg = scene.add
      .rectangle(0, 0, SOUND_BTN_W, SOUND_BTN_H, hexToNumber(TEAM.kolory.ciemny))
      .setStrokeStyle(1, hexToNumber(TEAM.kolory.linia))
      .setInteractive({ useHandCursor: true });
    const icon = scene.add.image(0, 0, TEX_SPEAKER).setOrigin(0.5, 0.5);
    const root = scene.add.container(cx, cy, [bg, icon]).setDepth(DEPTH).setScrollFactor(0);
    return { bg, icon, root };
  };

  const speaker = makeBtn(muteHit.x + SOUND_BTN_W / 2, muteHit.y + SOUND_BTN_H / 2);
  const note = makeBtn(musicHit.x + SOUND_BTN_W / 2, musicHit.y + SOUND_BTN_H / 2);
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
    const efekty = pixelText(scene, 0, 0, PAUSE_SFX_CAPTION, {
      tint: tintFor(TEXT_PAIRS.hudMuted.fg),
      depth: DEPTH,
      origin: [1, 0.5],
    });
    const muzyka = pixelText(scene, 0, 0, PAUSE_MUSIC_CAPTION, {
      tint: tintFor(TEXT_PAIRS.hudMuted.fg),
      depth: DEPTH,
      origin: [1, 0.5],
    });
    const layout = pauseSoundCaptions({ efekty: efekty.width, muzyka: muzyka.width });
    efekty.setPosition(PAUSE_CAPTION_RIGHT, layout.efekty.y + layout.efekty.h / 2);
    muzyka.setPosition(PAUSE_CAPTION_RIGHT, layout.muzyka.y + layout.muzyka.h / 2);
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
