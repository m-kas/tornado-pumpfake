import Phaser from 'phaser';
import {
  KEYBOARD_SHOOT_POINTER_ID,
  beginShoot,
  createShootHoldState,
  endShoot,
  type ShootHoldState,
} from '../logic/shootHold';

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
 * Shoot is hold-to-charge: down → shootStart, up / slide-off / leave canvas → shootRelease.
 */
export class GameInput {
  private readonly scene: Phaser.Scene;
  private readonly onEvent: InputListener;
  private readonly cleanups: Array<() => void> = [];
  private shoot: ShootHoldState = createShootHoldState();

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
    this.shoot = createShootHoldState();
  }

  private emit(event: InputEventName): void {
    this.onEvent(event);
  }

  private tryBeginShoot(pointerId: number): void {
    const result = beginShoot(this.shoot, pointerId);
    this.shoot = result.state;
    if (result.started) {
      this.emit('shootStart');
    }
  }

  private tryEndShoot(pointerId: number): void {
    const result = endShoot(this.shoot, pointerId);
    this.shoot = result.state;
    if (result.released) {
      this.emit('shootRelease');
    }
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
      this.tryBeginShoot(pointer.id);
    };

    // Slide off the button still releases (stage-0 contract).
    const out = (pointer: Phaser.Input.Pointer) => {
      this.tryEndShoot(pointer.id);
    };

    // Global up covers release on the button, elsewhere on the canvas, and outside/letterbox.
    const globalUp = (pointer: Phaser.Input.Pointer) => {
      this.tryEndShoot(pointer.id);
    };

    // Leaving the game canvas without a pointer-up (common with FIT letterboxing) must not stick.
    const gameOut = () => {
      if (this.shoot.held && this.shoot.pointerId !== null && this.shoot.pointerId !== KEYBOARD_SHOOT_POINTER_ID) {
        this.tryEndShoot(this.shoot.pointerId);
      }
    };

    target.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, down);
    target.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, out);
    this.scene.input.on(Phaser.Input.Events.POINTER_UP, globalUp);
    this.scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, globalUp);
    this.scene.input.on(Phaser.Input.Events.GAME_OUT, gameOut);

    this.cleanups.push(() => {
      target.off(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, down);
      target.off(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, out);
      this.scene.input.off(Phaser.Input.Events.POINTER_UP, globalUp);
      this.scene.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, globalUp);
      this.scene.input.off(Phaser.Input.Events.GAME_OUT, gameOut);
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

      if (Phaser.Input.Keyboard.JustDown(space)) {
        this.tryBeginShoot(KEYBOARD_SHOOT_POINTER_ID);
      }

      if (
        this.shoot.held &&
        this.shoot.pointerId === KEYBOARD_SHOOT_POINTER_ID &&
        space &&
        !space.isDown
      ) {
        this.tryEndShoot(KEYBOARD_SHOOT_POINTER_ID);
      }
    };

    this.scene.events.on(Phaser.Scenes.Events.UPDATE, onUpdate);
    this.cleanups.push(() => {
      this.scene.events.off(Phaser.Scenes.Events.UPDATE, onUpdate);
    });
  }
}
