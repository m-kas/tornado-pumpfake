import Phaser from 'phaser';
import { unlockAudio } from '../audio/mute';
import { playSfx } from '../audio/engine';
import { setMusicBoardQuiet } from '../audio/music';
import { SFX_IDS, type SfxIdName } from '../audio/sfx';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { attachMuteButton } from '../ui/muteButton';
import { pixelText, tintFor } from '../gfx/pixelText';

/** `?sfx` tuning board — list every cue with a play button. */
export class SfxScene extends Phaser.Scene {
  private scroll = 0;
  private maxScroll = 0;
  private list?: Phaser.GameObjects.Container;

  constructor() {
    super('Sfx');
  }

  create(): void {
    setMusicBoardQuiet(true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setMusicBoardQuiet(false));

    this.add.rectangle(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      GAME_WIDTH,
      GAME_HEIGHT,
      hexToNumber(TEAM.kolory.ciemny),
    );

    pixelText(this, GAME_WIDTH / 2, 10, 'SFX', {
      origin: [0.5, 0.5],
      tint: tintFor(TEXT_PAIRS.hud.fg),
    });
    attachMuteButton(this);

    const rowH = 14;
    const top = 20;
    // Clip list above MENU (button centered at GAME_HEIGHT - 10).
    const listBottom = GAME_HEIGHT - 22;
    const viewH = listBottom - top;
    this.maxScroll = Math.max(0, SFX_IDS.length * rowH - viewH);
    this.list = this.add.container(0, top);

    const maskShape = this.add
      .rectangle(GAME_WIDTH / 2, top + viewH / 2, GAME_WIDTH, viewH, 0xffffff)
      .setVisible(false);
    this.list.setMask(maskShape.createGeometryMask());

    SFX_IDS.forEach((id, index) => {
      const y = index * rowH;
      const label = pixelText(this, 4, y, id, {
        tint: tintFor(TEXT_PAIRS.hud.fg),
        origin: [0, 0],
      });
      const btn = this.add
        .rectangle(GAME_WIDTH - 22, y + 5, 36, 11, hexToNumber(TEAM.kolory.glowny))
        .setStrokeStyle(1, hexToNumber(TEAM.kolory.linia))
        .setInteractive({ useHandCursor: true });
      const play = pixelText(this, GAME_WIDTH - 22, y + 5, 'GRAJ', {
        origin: [0.5, 0.5],
        tint: tintFor(TEXT_PAIRS.hud.fg),
      });
      btn.on(Phaser.Input.Events.POINTER_UP, () => {
        void unlockAudio().then(() => playSfx(id as SfxIdName));
      });
      this.list?.add([label, btn, play]);
    });

    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown) return;
      this.scroll = Math.min(this.maxScroll, Math.max(0, this.scroll - pointer.velocity.y * 0.05));
      this.list?.setY(top - this.scroll);
    });

    const back = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT - 10, 60, 12, hexToNumber(TEXT_PAIRS.accentButton.bg))
      .setInteractive({ useHandCursor: true });
    pixelText(this, GAME_WIDTH / 2, GAME_HEIGHT - 10, 'MENU', {
      origin: [0.5, 0.5],
      tint: tintFor(TEXT_PAIRS.accentButton.fg),
    });
    back.on(Phaser.Input.Events.POINTER_UP, () => this.scene.start('Menu'));

    void unlockAudio();
  }
}

export function isSfxBoard(): boolean {
  return new URLSearchParams(window.location.search).has('sfx');
}
