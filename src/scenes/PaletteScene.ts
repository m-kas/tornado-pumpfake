import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { LOGO_BARWY, TEAM, hexToNumber } from '../data/team';
import { TEXT_PAIRS, contrastRatio, listTeamColors, textOn } from '../data/contrast';
import { TEX_ZNAK } from './BootScene';
import { ATTACKER_KIT, DEFENDER_KIT, paintStripes } from '../ui/stripes';
import { ShotMeter } from '../ui/shotMeter';

const HEADER = 26;
const FOOTER = 28;

function colorLabel(name: string): string {
  return name.startsWith('paleta.') ? name.slice('paleta.'.length) : name;
}

/** `?debug=1&paleta=1` — every team color, the kits, the meter and the ball. */
export class PaletteScene extends Phaser.Scene {
  private scroll = 0;
  private maxScroll = 0;
  private content?: Phaser.GameObjects.Container;
  private drag: { y: number } | null = null;

  constructor() {
    super('Palette');
  }

  create(): void {
    this.add.rectangle(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      GAME_WIDTH,
      GAME_HEIGHT,
      hexToNumber(TEAM.kolory.ciemny),
    );
    const headerBg = hexToNumber(TEAM.kolory.ciemny);
    this.add
      .rectangle(GAME_WIDTH / 2, HEADER / 2, GAME_WIDTH, HEADER, headerBg)
      .setDepth(20);
    this.add
      .text(GAME_WIDTH / 2, HEADER / 2, 'PALETA', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: TEXT_PAIRS.hud.fg,
      })
      .setOrigin(0.5)
      .setDepth(21);

    const viewTop = HEADER;
    const viewH = GAME_HEIGHT - HEADER - FOOTER;
    this.content = this.add.container(0, viewTop).setDepth(1);
    let y = 4;

    const swatch = (hex: string, label: string, fg: string, ratio: number) => {
      const row = this.add.container(0, y);
      row.add(this.add.rectangle(10, 6, 12, 12, hexToNumber(hex)));
      row.add(
        this.add
          .text(20, 0, label, {
            fontFamily: 'monospace',
            fontSize: '7px',
            color: TEXT_PAIRS.hud.fg,
          })
          .setOrigin(0, 0),
      );
      row.add(
        this.add
          .text(20, 9, `Aa ${ratio.toFixed(1)}`, {
            fontFamily: 'monospace',
            fontSize: '7px',
            color: fg,
            backgroundColor: hex,
          })
          .setOrigin(0, 0),
      );
      this.content?.add(row);
      y += 20;
    };

    for (const color of listTeamColors()) {
      const fg = textOn(color.hex);
      swatch(color.hex, colorLabel(color.name), fg, contrastRatio(color.hex, fg));
    }

    y += 4;
    this.content.add(
      this.add.text(4, y, 'PARY', {
        fontFamily: 'monospace',
        fontSize: '7px',
        color: TEXT_PAIRS.hud.fg,
      }),
    );
    y += 10;
    for (const pair of Object.values(TEXT_PAIRS)) {
      swatch(pair.bg, pair.id, pair.fg, contrastRatio(pair.bg, pair.fg));
    }

    y += 6;
    this.content.add(
      this.add.text(4, y, 'STROJE', {
        fontFamily: 'monospace',
        fontSize: '7px',
        color: TEXT_PAIRS.hud.fg,
      }),
    );
    y += 12;
    const attacker = this.add.graphics();
    paintStripes(attacker, 18, 28, ATTACKER_KIT);
    attacker.setPosition(36, y + 16);
    const defender = this.add.graphics();
    paintStripes(defender, 18, 28, DEFENDER_KIT);
    defender.setPosition(70, y + 16);
    this.content.add([attacker, defender]);
    this.content.add(
      this.add
        .text(28, y + 30, 'ATK', {
          fontFamily: 'monospace',
          fontSize: '6px',
          color: TEXT_PAIRS.attackerNumber.fg,
        })
        .setOrigin(0.5, 0),
    );
    this.content.add(
      this.add
        .text(70, y + 30, 'OBR', {
          fontFamily: 'monospace',
          fontSize: '6px',
          color: TEXT_PAIRS.defenderNumber.fg,
          backgroundColor: TEXT_PAIRS.defenderNumber.bg,
        })
        .setOrigin(0.5, 0),
    );
    y += 48;

    this.content.add(
      this.add.text(4, y, 'PASEK I PIŁKA', {
        fontFamily: 'monospace',
        fontSize: '7px',
        color: TEXT_PAIRS.hud.fg,
      }),
    );
    y += 16;
    const floor = this.add.rectangle(GAME_WIDTH / 2, y + 18, GAME_WIDTH - 16, 40, hexToNumber(TEAM.paleta.parkiet.baza));
    this.content.add(floor);
    const meter = new ShotMeter(this);
    meter.reparent(this.content);
    meter.setPosition(GAME_WIDTH / 2, y + 8);
    meter.start(0.18);
    const outline = this.add.circle(28, y + 22, 4, hexToNumber(TEAM.paleta.czarny.obrys));
    const ball = this.add.circle(28, y + 22, 3, hexToNumber(TEAM.paleta.pilka.baza));
    const znak = this.add.image(56, y + 20, TEX_ZNAK).setDisplaySize(24, 24).setAlpha(0.4);
    this.content.add([outline, ball, znak]);
    y += 44;

    this.content.add(
      this.add.text(4, y, `LOGO ${LOGO_BARWY.czerwien} tylko w pliku`, {
        fontFamily: 'monospace',
        fontSize: '5px',
        color: TEXT_PAIRS.hudMuted.fg,
      }),
    );
    y += 12;

    this.maxScroll = Math.max(0, y - viewH);
    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT - FOOTER / 2, GAME_WIDTH, FOOTER, hexToNumber(TEAM.kolory.ciemny))
      .setDepth(20);
    const menu = this.add
      .rectangle(
        GAME_WIDTH / 2,
        GAME_HEIGHT - FOOTER / 2,
        72,
        20,
        hexToNumber(TEXT_PAIRS.accentButton.bg),
      )
      .setDepth(21)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - FOOTER / 2, 'MENU', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: TEXT_PAIRS.accentButton.fg,
      })
      .setOrigin(0.5)
      .setDepth(22);
    menu.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.scene.start('Menu'));

    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (pointer.y > GAME_HEIGHT - FOOTER) return;
      this.drag = { y: pointer.y };
    });
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      if (!this.drag || !pointer.isDown) return;
      const dy = pointer.y - this.drag.y;
      this.drag.y = pointer.y;
      this.scroll = Math.min(this.maxScroll, Math.max(0, this.scroll - dy));
      this.content?.setY(viewTop - this.scroll);
    });
    this.input.on(Phaser.Input.Events.POINTER_UP, () => {
      this.drag = null;
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      meter.destroy();
      this.input.off(Phaser.Input.Events.POINTER_DOWN);
      this.input.off(Phaser.Input.Events.POINTER_MOVE);
      this.input.off(Phaser.Input.Events.POINTER_UP);
    });
  }
}
