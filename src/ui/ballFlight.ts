import Phaser from 'phaser';
import { TEAM, hexToNumber } from '../data/team';
import type { ShotKind } from '../logic/shot';

export type FlightEndpoints = {
  fromX: number;
  fromY: number;
  hoopX: number;
  hoopY: number;
  floorY: number;
};

/** Tween the ball (and floor shadow) along a path that matches the shot kind. */
export function playBallFlight(
  scene: Phaser.Scene,
  kind: ShotKind,
  ends: FlightEndpoints,
  onDone: () => void,
): void {
  const ball = scene.add.circle(ends.fromX, ends.fromY, 3, hexToNumber(TEAM.kolory.akcent)).setDepth(30);
  const shadow = scene.add
    .ellipse(ends.fromX, ends.floorY, 8, 3, hexToNumber(TEAM.kolory.ciemny), 0.45)
    .setDepth(4);

  const midX = (ends.fromX + ends.hoopX) / 2;
  const peakY = Math.min(ends.fromY, ends.hoopY) - 36;

  const cleanup = () => {
    ball.destroy();
    shadow.destroy();
    onDone();
  };

  const arcToHoop = (duration: number, next: () => void) => {
    scene.tweens.add({
      targets: ball,
      x: ends.hoopX,
      duration,
      ease: 'Sine.easeInOut',
    });
    scene.tweens.add({
      targets: ball,
      y: peakY,
      duration: duration * 0.45,
      ease: 'Quad.easeOut',
      yoyo: true,
      onYoyo: () => {
        scene.tweens.add({
          targets: ball,
          y: ends.hoopY,
          duration: duration * 0.55,
          ease: 'Quad.easeIn',
        });
      },
    });
    scene.tweens.add({
      targets: shadow,
      x: ends.hoopX,
      scaleX: 0.5,
      scaleY: 0.5,
      alpha: 0.2,
      duration,
      ease: 'Sine.easeInOut',
      onComplete: next,
    });
  };

  switch (kind) {
    case 'swish':
      arcToHoop(420, () => {
        scene.tweens.add({
          targets: ball,
          y: ends.hoopY + 14,
          alpha: 0.2,
          duration: 180,
          onComplete: cleanup,
        });
      });
      break;
    case 'rim_in':
      arcToHoop(440, () => {
        scene.tweens.add({
          targets: ball,
          x: ends.hoopX + 4,
          y: ends.hoopY - 2,
          duration: 80,
          yoyo: true,
          onComplete: () => {
            scene.tweens.add({
              targets: ball,
              y: ends.hoopY + 12,
              duration: 160,
              onComplete: cleanup,
            });
          },
        });
      });
      break;
    case 'rim_out':
      arcToHoop(440, () => {
        scene.tweens.add({
          targets: ball,
          x: ends.hoopX + 10,
          y: ends.hoopY - 4,
          duration: 120,
          yoyo: true,
          repeat: 1,
          onComplete: () => {
            scene.tweens.add({
              targets: [ball, shadow],
              x: ends.hoopX + 22,
              y: ends.floorY - 20,
              duration: 220,
              onComplete: cleanup,
            });
          },
        });
      });
      break;
    case 'airball':
      scene.tweens.add({
        targets: ball,
        x: midX,
        y: peakY + 10,
        duration: 280,
        ease: 'Quad.easeOut',
        onComplete: () => {
          scene.tweens.add({
            targets: ball,
            x: midX + 8,
            y: ends.floorY - 8,
            duration: 260,
            ease: 'Quad.easeIn',
            onComplete: cleanup,
          });
        },
      });
      scene.tweens.add({
        targets: shadow,
        x: midX + 8,
        duration: 540,
      });
      break;
    case 'bounce_out':
      arcToHoop(420, () => {
        scene.tweens.add({
          targets: ball,
          x: ends.hoopX - 18,
          y: ends.hoopY - 8,
          duration: 100,
          onComplete: () => {
            scene.tweens.add({
              targets: [ball, shadow],
              x: ends.hoopX - 28,
              y: ends.floorY - 12,
              duration: 240,
              onComplete: cleanup,
            });
          },
        });
      });
      break;
  }
}
