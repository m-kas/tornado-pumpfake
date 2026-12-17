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

/** Optional wall-clock sample (pointer/keyboard event time) for precise shoot timing. */
export type InputListener = (event: InputEventName, realMs?: number) => void;

type ButtonKey = 'fake' | 'crossover' | 'drive' | 'shoot';

export type ActionButtons = Record<ButtonKey, Phaser.GameObjects.GameObject>;

/**
 * Turns on-screen buttons and keyboard shortcuts into game action events.
 * Shoot is hold-to-charge: down → shootStart, up / slide-off / leave canvas → shootRelease.
 * Shoot events carry the OS event timestamp so the game clock can interpolate mid-frame.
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

  private emit(event: InputEventName, realMs?: number): void {
    this.onEvent(event, realMs);
  }

  private tryBeginShoot(pointerId: number, realMs?: number): void {
    const result = beginShoot(this.shoot, pointerId);
    this.shoot = result.state;
    if (result.started) {
      this.emit('shootStart', realMs);
    }
  }

  private tryEndShoot(pointerId: number, realMs?: number): void {
    const result = endShoot(this.shoot, pointerId);
    this.shoot = result.state;
    if (result.released) {
      this.emit('shootRelease', realMs);
    }
  }

  private bindButtons(buttons: ActionButtons): void {
    this.bindTap(buttons.fake, 'fake');
    this.bindTap(buttons.crossover, 'crossover');
    this.bindTap(buttons.drive, 'drive');
    this.bindShoot(buttons.shoot);
  }

  private bindTap(target: Phaser.GameObjects.GameObject, event: InputEventName): void {
    const down = (pointer: Phaser.Input.Pointer) => {
      this.emit(event, pointer.downTime);
    };
    target.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, down);
    this.cleanups.push(() => {
      target.off(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, down);
    });
  }

  private bindShoot(target: Phaser.GameObjects.GameObject): void {
    const down = (pointer: Phaser.Input.Pointer) => {
      this.tryBeginShoot(pointer.id, pointer.downTime);
    };

    // Slide off the button still releases (stage-0 contract).
    const out = (
      pointer: Phaser.Input.Pointer,
      _lx: number,
      _ly: number,
      event?: Phaser.Types.Input.EventData,
    ) => {
      const dom = event as { timeStamp?: number } | undefined;
      this.tryEndShoot(pointer.id, dom?.timeStamp ?? pointer.time);
    };

    // Global up covers release on the button, elsewhere on the canvas, and outside/letterbox.
    const globalUp = (pointer: Phaser.Input.Pointer) => {
      this.tryEndShoot(pointer.id, pointer.upTime || pointer.time);
    };

    // Leaving the game canvas without a pointer-up (common with FIT letterboxing) must not stick.
    const gameOut = () => {
      if (this.shoot.held && this.shoot.pointerId !== null && this.shoot.pointerId !== KEYBOARD_SHOOT_POINTER_ID) {
        this.tryEndShoot(this.shoot.pointerId, this.scene.time.now);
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
    };

    // Space uses key events so shootStart/Release get KeyboardEvent.timeStamp (mid-frame accurate).
    const onSpaceDown = (_key: Phaser.Input.Keyboard.Key, event: KeyboardEvent) => {
      this.tryBeginShoot(KEYBOARD_SHOOT_POINTER_ID, event.timeStamp);
    };
    const onSpaceUp = (_key: Phaser.Input.Keyboard.Key, event: KeyboardEvent) => {
      this.tryEndShoot(KEYBOARD_SHOOT_POINTER_ID, event.timeStamp);
    };

    space?.on('down', onSpaceDown);
    space?.on('up', onSpaceUp);

    this.scene.events.on(Phaser.Scenes.Events.UPDATE, onUpdate);
    this.cleanups.push(() => {
      this.scene.events.off(Phaser.Scenes.Events.UPDATE, onUpdate);
      space?.off('down', onSpaceDown);
      space?.off('up', onSpaceUp);
    });
  }
}
