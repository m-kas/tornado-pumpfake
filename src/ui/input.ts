import Phaser from 'phaser';

export type InputEventName =
  | 'fake'
  | 'crossover'
  | 'drive'
  | 'shootStart'
  | 'shootRelease';

export type InputListener = (event: InputEventName) => void;

type ButtonKey = 'fake' | 'crossover' | 'drive' | 'shoot';

export type ActionButtons = Record<ButtonKey, Phaser.GameObjects.GameObject>;

/**
 * Turns on-screen buttons and keyboard shortcuts into game action events.
 * Shoot is hold-to-charge: down → shootStart, up / slide-off → shootRelease.
 */
export class GameInput {
  private readonly scene: Phaser.Scene;
  private readonly onEvent: InputListener;
  private readonly cleanups: Array<() => void> = [];
  private shootHeld = false;
  private shootPointerId: number | null = null;

  constructor(scene: Phaser.Scene, buttons: ActionButtons, onEvent: InputListener) {
    this.scene = scene;
    this.onEvent = onEvent;
    this.bindButtons(buttons);
    this.bindKeyboard();
  }

  destroy(): void {
    for (const cleanup of this.cleanups) {
      cleanup();
    }
    this.cleanups.length = 0;
    this.shootHeld = false;
    this.shootPointerId = null;
  }

  private emit(event: InputEventName): void {
    this.onEvent(event);
  }

  private bindButtons(buttons: ActionButtons): void {
    this.bindTap(buttons.fake, 'fake');
    this.bindTap(buttons.crossover, 'crossover');
    this.bindTap(buttons.drive, 'drive');
    this.bindShoot(buttons.shoot);
  }

  private bindTap(target: Phaser.GameObjects.GameObject, event: InputEventName): void {
    const down = () => {
      this.emit(event);
    };
    target.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, down);
    this.cleanups.push(() => {
      target.off(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, down);
    });
  }

  private bindShoot(target: Phaser.GameObjects.GameObject): void {
    const down = (pointer: Phaser.Input.Pointer) => {
      if (this.shootHeld) {
        return;
      }
      this.shootHeld = true;
      this.shootPointerId = pointer.id;
      this.emit('shootStart');
    };

    const release = (pointer: Phaser.Input.Pointer) => {
      if (!this.shootHeld || this.shootPointerId !== pointer.id) {
        return;
      }
      this.shootHeld = false;
      this.shootPointerId = null;
      this.emit('shootRelease');
    };

    target.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, down);
    target.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, release);
    // Sliding the finger off the button still releases the shot.
    target.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, release);

    this.cleanups.push(() => {
      target.off(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, down);
      target.off(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, release);
      target.off(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, release);
    });
  }

  private bindKeyboard(): void {
    const keyboard = this.scene.input.keyboard;
    if (!keyboard) {
      return;
    }

    const cursors = keyboard.createCursorKeys();
    const wasd = keyboard.addKeys('W,A,S,D') as Record<string, Phaser.Input.Keyboard.Key>;
    const space = cursors.space;

    const tapKeys: Array<{ key: Phaser.Input.Keyboard.Key; event: InputEventName }> = [
      { key: cursors.down, event: 'fake' },
      { key: wasd.S, event: 'fake' },
      { key: cursors.left, event: 'crossover' },
      { key: cursors.right, event: 'crossover' },
      { key: wasd.A, event: 'crossover' },
      { key: wasd.D, event: 'crossover' },
      { key: cursors.up, event: 'drive' },
      { key: wasd.W, event: 'drive' },
    ];

    const onUpdate = () => {
      for (const { key, event } of tapKeys) {
        if (Phaser.Input.Keyboard.JustDown(key)) {
          this.emit(event);
        }
      }

      if (Phaser.Input.Keyboard.JustDown(space) && !this.shootHeld) {
        this.shootHeld = true;
        this.shootPointerId = -1;
        this.emit('shootStart');
      }

      if (this.shootPointerId === -1 && space && !space.isDown && this.shootHeld) {
        this.shootHeld = false;
        this.shootPointerId = null;
        this.emit('shootRelease');
      }
    };

    this.scene.events.on(Phaser.Scenes.Events.UPDATE, onUpdate);
    this.cleanups.push(() => {
      this.scene.events.off(Phaser.Scenes.Events.UPDATE, onUpdate);
    });
  }
}
