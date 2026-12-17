import Phaser from 'phaser';
import { COURT_HEIGHT, GAME_WIDTH } from '../config';
import { TEAM, hexToNumber } from '../data/team';
import { createActionButtons } from '../ui/buttons';
import { DebugHud, isDebugEnabled } from '../ui/debug';
import { GameInput, type InputEventName } from '../ui/input';

type Side = 'left' | 'right';

export class GameScene extends Phaser.Scene {
  private inputController?: GameInput;
  private debugHud?: DebugHud;
  private playerSide: Side = 'left';
  private playerRect?: Phaser.GameObjects.Rectangle;
  private defenderRect?: Phaser.GameObjects.Rectangle;
  private lastLabel?: Phaser.GameObjects.Text;

  constructor() {
    super('Game');
  }

  create(): void {
    this.drawCourt();
    this.drawPlaceholders();

    const buttons = createActionButtons(this);
    this.inputController = new GameInput(this, buttons, (event) => {
      this.onInput(event);
    });

    this.lastLabel = this.add
      .text(GAME_WIDTH / 2, COURT_HEIGHT - 10, '', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: TEAM.kolory.jasny,
      })
      .setOrigin(0.5)
      .setDepth(20);

    if (isDebugEnabled()) {
      this.debugHud = new DebugHud(this);
    }

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.inputController?.destroy();
      this.inputController = undefined;
    });
  }

  update(): void {
    this.debugHud?.update(this);
  }

  private drawCourt(): void {
    const floor = hexToNumber(TEAM.kolory.glowny);
    const paint = hexToNumber(TEAM.kolory.ciemny);
    this.add.rectangle(GAME_WIDTH / 2, COURT_HEIGHT / 2, GAME_WIDTH, COURT_HEIGHT, floor);
    this.add.rectangle(GAME_WIDTH / 2, COURT_HEIGHT / 2, GAME_WIDTH - 8, COURT_HEIGHT - 8, paint).setAlpha(0.35);
    // Three-point arc hint
    this.add
      .rectangle(GAME_WIDTH / 2, COURT_HEIGHT - 28, GAME_WIDTH - 24, 2, hexToNumber(TEAM.kolory.jasny))
      .setAlpha(0.5);
  }

  private drawPlaceholders(): void {
    const home = hexToNumber(TEAM.stroje.domowy.koszulka);
    const away = hexToNumber(TEAM.stroje.drugi.koszulka);
    const trim = hexToNumber(TEAM.kolory.drugi);
    const hoop = hexToNumber(TEAM.kolory.akcent);

    // Hoop at top center
    this.add.rectangle(GAME_WIDTH / 2, 18, 28, 6, hexToNumber(TEAM.kolory.jasny)).setDepth(5);
    this.add.rectangle(GAME_WIDTH / 2, 28, 14, 10, hoop).setStrokeStyle(1, hexToNumber(TEAM.kolory.jasny)).setDepth(5);

    this.defenderRect = this.add
      .rectangle(this.sideX(this.playerSide), 90, 18, 28, away)
      .setStrokeStyle(1, hexToNumber(TEAM.stroje.drugi.wykonczenie))
      .setDepth(6);

    this.playerRect = this.add
      .rectangle(this.sideX(this.playerSide), 160, 18, 28, home)
      .setStrokeStyle(1, trim)
      .setDepth(7);

    this.add
      .text(4, COURT_HEIGHT - 18, 'ESC: koniec', {
        fontFamily: 'monospace',
        fontSize: '7px',
        color: TEAM.kolory.drugi,
      })
      .setDepth(20);

    const onEsc = () => {
      this.scene.start('GameOver');
    };
    this.input.keyboard?.once('keydown-ESC', onEsc);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-ESC', onEsc);
    });
  }

  private sideX(side: Side): number {
    return side === 'left' ? 48 : GAME_WIDTH - 48;
  }

  private onInput(event: InputEventName): void {
    this.debugHud?.noteInput(event);
    this.lastLabel?.setText(event);

    if (event === 'crossover') {
      this.playerSide = this.playerSide === 'left' ? 'right' : 'left';
      this.playerRect?.setX(this.sideX(this.playerSide));
      this.tweens.add({
        targets: this.defenderRect,
        x: this.sideX(this.playerSide),
        duration: 280,
        ease: 'Sine.easeOut',
      });
    }
  }
}
