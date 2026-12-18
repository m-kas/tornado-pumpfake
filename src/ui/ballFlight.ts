import Phaser from 'phaser';
import { TEX_SHADOW } from '../gfx/install';
import { ballArcPoint } from '../logic/ballArc';
import type { ShotKind } from '../logic/shot';

export type FlightKind = ShotKind | 'block' | 'layup';

export type FlightEndpoints = {
  fromX: number;
  fromY: number;
  hoopX: number;
  hoopY: number;
  /** Floor under the shooter's feet. */
  groundFromY: number;
  /** Floor under the rim. The shadow travels here while the ball is in the air. */
  groundToY: number;
  floorY: number;
  /** Defender hands (block only). */
  blockHandX?: number;
  blockHandY?: number;
  /** Side of the defender — bounce away from them (block only). */
  defenderSide?: 'left' | 'right';
};

export type FlightHandle = {
  cancel: () => void;
  /** Keep the landed ball on the floor until the next possession. */
  clear: () => void;
};

export type FlightDepths = {
  /** Above court labels while flying. */
  air: number;
  /** Under the front net lip when the ball passes through the rim. */
  underNet: number;
};

/** Visual-frame contact for audio (rim / board / net / floor / block hand). */
export type FlightContactKind = 'rim' | 'board' | 'net' | 'floor' | 'blockHand';

export type FlightContact = {
  kind: FlightContactKind;
  /** Floor bounce index (0 = first contact). */
  hop?: number;
};

const DEFAULT_DEPTHS: FlightDepths = { air: 60, underNet: 7 };

/**
 * Pixel ball along one arc. The shadow stays on the floor and shrinks as the ball rises.
 * After landing the ball stays visible until `clear()` (next possession).
 */
export function playBallFlight(
  scene: Phaser.Scene,
  kind: FlightKind,
  ends: FlightEndpoints,
  onDone: () => void,
  textureKey: string,
  onReachHoop?: () => void,
  depths: FlightDepths = DEFAULT_DEPTHS,
  layer?: Phaser.GameObjects.Container,
  onContact?: (contact: FlightContact) => void,
): FlightHandle {
  const ball = scene.add.image(ends.fromX, ends.fromY, textureKey).setDepth(depths.air);
  const shadow = scene.add.image(ends.fromX, ends.groundFromY, TEX_SHADOW).setDepth(4).setAlpha(0.9);
  if (layer) layer.add([shadow, ball]);

  const tweens: Phaser.Tweens.Tween[] = [];
  let done = false;
  let landed = false;

  const add = (config: Phaser.Types.Tweens.TweenBuilderConfig): void => {
    tweens.push(scene.tweens.add(config));
  };

  const destroySprites = () => {
    ball.destroy();
    shadow.destroy();
  };

  const finish = (deliver: boolean) => {
    if (done) return;
    done = true;
    for (const tween of tweens) tween.stop();
    if (!landed) destroySprites();
    if (deliver) onDone();
  };

  const placeShadow = (x: number, t: number, ballY: number) => {
    const groundY = ends.groundFromY + (ends.groundToY - ends.groundFromY) * t;
    shadow.setPosition(x, groundY);
    const lift = Math.max(0, groundY - ballY);
    shadow.setScale(Math.max(0.35, 1 - lift / 70), 1);
  };

  const bounceOnce = (
    fromX: number,
    fromY: number,
    toX: number,
    floorY: number,
    heightPx: number,
    duration: number,
    hop: number,
    next: () => void,
  ) => {
    const progress = { t: 0 };
    add({
      targets: progress,
      t: 1,
      duration,
      ease: 'Linear',
      onUpdate: () => {
        const t = progress.t;
        const x = fromX + (toX - fromX) * t;
        // Up then down: peak at mid.
        const lift = heightPx * 4 * t * (1 - t);
        const y = fromY + (floorY - fromY) * t - lift;
        ball.setPosition(x, y);
        shadow.setPosition(x, floorY);
        shadow.setScale(Math.max(0.35, 1 - lift / 40), 1);
      },
      onComplete: () => {
        if (done) return;
        onContact?.({ kind: 'floor', hop });
        next();
      },
    });
  };

  const landAndStay = (x: number, floorY: number) => {
    landed = true;
    ball.setDepth(depths.air);
    ball.setPosition(x, floorY - 2);
    shadow.setPosition(x, floorY);
    shadow.setScale(0.7, 1);
    finish(true);
  };

  const dropToFloorWithBounces = (
    startX: number,
    startY: number,
    floorY: number,
    bounceHeights: number[],
    sideDrift: number,
  ) => {
    const firstFloor = () => {
      add({
        targets: ball,
        x: startX + sideDrift * 0.35,
        y: floorY - 2,
        duration: 160,
        ease: 'Quad.easeIn',
        onUpdate: () => {
          shadow.setPosition(ball.x, floorY);
          const lift = Math.max(0, floorY - ball.y);
          shadow.setScale(Math.max(0.35, 1 - lift / 50), 1);
        },
        onComplete: () => {
          if (done) return;
          onContact?.({ kind: 'floor', hop: 0 });
          let i = 0;
          let x = ball.x;
          const step = () => {
            if (i >= bounceHeights.length) {
              landAndStay(x, floorY);
              return;
            }
            const h = bounceHeights[i]!;
            const hop = i + 1;
            i += 1;
            const nextX = x + sideDrift * (0.25 + i * 0.15);
            bounceOnce(x, floorY - 2, nextX, floorY - 2, h, 140 + i * 20, hop, () => {
              x = nextX;
              step();
            });
          };
          step();
        },
      });
    };
    // Start from current ball position.
    ball.setPosition(startX, startY);
    firstFloor();
  };

  const arcToHoop = (duration: number, next: () => void) => {
    const fromX = ball.x;
    const fromY = ball.y;
    const progress = { t: 0 };
    add({
      targets: progress,
      t: 1,
      duration,
      ease: 'Linear',
      onUpdate: () => {
        const point = ballArcPoint(progress.t, fromX, fromY, ends.hoopX, ends.hoopY, 36);
        ball.setPosition(point.x, point.y);
        placeShadow(point.x, progress.t, point.y);
      },
      onComplete: () => {
        if (done) return;
        onReachHoop?.();
        next();
      },
    });
  };

  switch (kind) {
    case 'block': {
      const handX = ends.blockHandX ?? ends.hoopX;
      const handY = ends.blockHandY ?? ends.fromY - 20;
      const away = ends.defenderSide === 'left' ? 1 : -1;
      // 60 ms up 4 px into the defender's hands.
      add({
        targets: ball,
        x: handX,
        y: Math.min(ends.fromY, handY) - 4,
        duration: 60,
        ease: 'Quad.easeOut',
        onUpdate: () => placeShadow(ball.x, 0.35, ball.y),
        onComplete: () => {
          if (done) return;
          onContact?.({ kind: 'blockHand' });
          // Bounce sideways ~30 px away from the defender, then drop.
          const sideX = handX + away * 30;
          add({
            targets: ball,
            x: sideX,
            y: ends.floorY - 2,
            duration: 280,
            ease: 'Quad.easeIn',
            onUpdate: () => placeShadow(ball.x, 0.7, ball.y),
            onComplete: () => {
              if (done) return;
              onContact?.({ kind: 'floor', hop: 0 });
              bounceOnce(sideX, ends.floorY - 2, sideX + away * 8, ends.floorY - 2, 6, 160, 1, () => {
                landAndStay(sideX + away * 8, ends.floorY);
              });
            },
          });
        },
      });
      break;
    }
    case 'layup':
      // Short glide from the lay-up hand into the rim, then through the net.
      add({
        targets: ball,
        x: ends.hoopX,
        y: ends.hoopY,
        duration: 90,
        ease: 'Quad.easeIn',
        onUpdate: () => placeShadow(ball.x, 0.85, ball.y),
        onComplete: () => {
          if (done) return;
          onReachHoop?.();
          onContact?.({ kind: 'net' });
          ball.setDepth(depths.underNet);
          dropToFloorWithBounces(ends.hoopX, ends.hoopY + 4, ends.groundToY, [6, 2], 4);
        },
      });
      break;
    case 'swish':
      arcToHoop(420, () => {
        onContact?.({ kind: 'net' });
        ball.setDepth(depths.underNet);
        dropToFloorWithBounces(ends.hoopX, ends.hoopY + 4, ends.groundToY, [6, 2], 4);
      });
      break;
    case 'rim_in':
      arcToHoop(440, () => {
        onContact?.({ kind: 'rim' });
        add({
          targets: ball,
          x: ends.hoopX + 4,
          y: ends.hoopY - 2,
          duration: 80,
          yoyo: true,
          onUpdate: () => placeShadow(ball.x, 1, ball.y),
          onComplete: () => {
            if (done) return;
            onContact?.({ kind: 'net' });
            ball.setDepth(depths.underNet);
            dropToFloorWithBounces(ends.hoopX, ends.hoopY + 4, ends.groundToY, [6, 2], -3);
          },
        });
      });
      break;
    case 'rim_out':
      arcToHoop(440, () => {
        onContact?.({ kind: 'rim' });
        add({
          targets: ball,
          x: ends.hoopX + 10,
          y: ends.hoopY - 4,
          duration: 120,
          yoyo: true,
          repeat: 1,
          onUpdate: () => placeShadow(ball.x, 1, ball.y),
          onComplete: () => {
            if (done) return;
            dropToFloorWithBounces(ends.hoopX + 16, ends.hoopY, ends.floorY, [6], 10);
          },
        });
      });
      break;
    case 'airball': {
      const midX = (ends.fromX + ends.hoopX) / 2;
      const peakY = Math.min(ends.fromY, ends.hoopY) - 26;
      const progress = { t: 0 };
      add({
        targets: progress,
        t: 1,
        duration: 280,
        ease: 'Quad.easeOut',
        onUpdate: () => {
          ball.setPosition(
            ends.fromX + (midX - ends.fromX) * progress.t,
            ends.fromY + (peakY - ends.fromY) * progress.t,
          );
          placeShadow(ball.x, progress.t * 0.45, ball.y);
        },
        onComplete: () => {
          if (done) return;
          const drop = { t: 0 };
          const startX = ball.x;
          const startY = ball.y;
          add({
            targets: drop,
            t: 1,
            duration: 260,
            ease: 'Quad.easeIn',
            onUpdate: () => {
              ball.setPosition(startX + 8 * drop.t, startY + (ends.floorY - 2 - startY) * drop.t);
              placeShadow(ball.x, 0.45 + drop.t * 0.2, ball.y);
            },
            onComplete: () => {
              if (done) return;
              onContact?.({ kind: 'floor', hop: 0 });
              bounceOnce(ball.x, ends.floorY - 2, ball.x + 6, ends.floorY - 2, 6, 150, 1, () => {
                landAndStay(ball.x + 6, ends.floorY);
              });
            },
          });
        },
      });
      break;
    }
    case 'bounce_out':
      arcToHoop(420, () => {
        onContact?.({ kind: 'board' });
        add({
          targets: ball,
          x: ends.hoopX - 18,
          y: ends.hoopY - 8,
          duration: 100,
          onUpdate: () => placeShadow(ball.x, 1, ball.y),
          onComplete: () => {
            if (done) return;
            dropToFloorWithBounces(ends.hoopX - 22, ends.hoopY, ends.floorY, [6], -8);
          },
        });
      });
      break;
  }

  return {
    cancel: () => finish(false),
    clear: () => {
      done = true;
      for (const tween of tweens) tween.stop();
      destroySprites();
    },
  };
}
