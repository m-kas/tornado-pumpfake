import Phaser from 'phaser';
import { TEX_SHADOW } from '../gfx/install';
import { ballArcPoint } from '../logic/ballArc';
import type { ShotKind } from '../logic/shot';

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
};

export type FlightHandle = {
  cancel: () => void;
};

/**
 * Pixel ball along one arc. The shadow stays on the floor and shrinks as the ball rises.
 */
export function playBallFlight(
  scene: Phaser.Scene,
  kind: ShotKind,
  ends: FlightEndpoints,
  onDone: () => void,
  textureKey: string,
  onReachHoop?: () => void,
): FlightHandle {
  const ball = scene.add.image(ends.fromX, ends.fromY, textureKey).setDepth(30);
  const shadow = scene.add.image(ends.fromX, ends.groundFromY, TEX_SHADOW).setDepth(4).setAlpha(0.9);

  const tweens: Phaser.Tweens.Tween[] = [];
  let done = false;

  const add = (config: Phaser.Types.Tweens.TweenBuilderConfig): void => {
    tweens.push(scene.tweens.add(config));
  };

  const finish = (deliver: boolean) => {
    if (done) return;
    done = true;
    for (const tween of tweens) tween.stop();
    ball.destroy();
    shadow.destroy();
    if (deliver) onDone();
  };

  const placeShadow = (x: number, t: number, ballY: number) => {
    const groundY = ends.groundFromY + (ends.groundToY - ends.groundFromY) * t;
    shadow.setPosition(x, groundY);
    const lift = Math.max(0, groundY - ballY);
    shadow.setScale(Math.max(0.35, 1 - lift / 70), 1);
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
    case 'swish':
      arcToHoop(420, () => {
        add({
          targets: ball,
          y: ends.hoopY + 14,
          alpha: 0.2,
          duration: 180,
          onUpdate: () => placeShadow(ball.x, 1, ball.y),
          onComplete: () => finish(true),
        });
      });
      break;
    case 'rim_in':
      arcToHoop(440, () => {
        add({
          targets: ball,
          x: ends.hoopX + 4,
          y: ends.hoopY - 2,
          duration: 80,
          yoyo: true,
          onUpdate: () => placeShadow(ball.x, 1, ball.y),
          onComplete: () => {
            if (done) return;
            add({
              targets: ball,
              y: ends.hoopY + 12,
              duration: 160,
              onUpdate: () => placeShadow(ball.x, 1, ball.y),
              onComplete: () => finish(true),
            });
          },
        });
      });
      break;
    case 'rim_out':
      arcToHoop(440, () => {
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
            add({
              targets: ball,
              x: ends.hoopX + 22,
              y: ends.floorY - 20,
              duration: 220,
              onUpdate: () => placeShadow(ball.x, 1, ball.y),
              onComplete: () => finish(true),
            });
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
              ball.setPosition(startX + 8 * drop.t, startY + (ends.floorY - 8 - startY) * drop.t);
              placeShadow(ball.x, 0.45 + drop.t * 0.2, ball.y);
            },
            onComplete: () => finish(true),
          });
        },
      });
      break;
    }
    case 'bounce_out':
      arcToHoop(420, () => {
        add({
          targets: ball,
          x: ends.hoopX - 18,
          y: ends.hoopY - 8,
          duration: 100,
          onUpdate: () => placeShadow(ball.x, 1, ball.y),
          onComplete: () => {
            if (done) return;
            add({
              targets: ball,
              x: ends.hoopX - 28,
              y: ends.floorY - 12,
              duration: 240,
              onUpdate: () => placeShadow(ball.x, 1, ball.y),
              onComplete: () => finish(true),
            });
          },
        });
      });
      break;
  }

  return { cancel: () => finish(false) };
}
