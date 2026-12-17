import Phaser from 'phaser';
import { COURT_HEIGHT, GAME_WIDTH } from '../config';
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
        color: '#e2e8f0',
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
    this.add.rectangle(GAME_WIDTH / 2, COURT_HEIGHT / 2, GAME_WIDTH, COURT_HEIGHT, 0xb45309);
    this.add.rectangle(GAME_WIDTH / 2, COURT_HEIGHT / 2, GAME_WIDTH - 8, COURT_HEIGHT - 8, 0xc2410c);
    // Three-point arc hint
    this.add.rectangle(GAME_WIDTH / 2, COURT_HEIGHT - 28, GAME_WIDTH - 24, 2, 0xfef3c7).setAlpha(0.5);
  }

  private drawPlaceholders(): void {
    // Hoop at top center
    this.add.rectangle(GAME_WIDTH / 2, 18, 28, 6, 0xf8fafc).setDepth(5);
    this.add.rectangle(GAME_WIDTH / 2, 28, 14, 10, 0xf97316).setStrokeStyle(1, 0xf8fafc).setDepth(5);

    this.defenderRect = this.add
      .rectangle(this.sideX(this.playerSide), 90, 18, 28, 0xe2e8f0)
      .setDepth(6);

    this.playerRect = this.add
      .rectangle(this.sideX(this.playerSide), 160, 18, 28, 0x1d4ed8)
      .setDepth(7);

    this.add
      .text(4, COURT_HEIGHT - 18, 'ESC: koniec', {
        fontFamily: 'monospace',
        fontSize: '7px',
        color: '#fde68a',
      })
      .setDepth(20);

    this.input.keyboard?.on('keydown-ESC', () => {
      this.scene.start('GameOver');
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
