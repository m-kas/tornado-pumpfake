import Phaser from 'phaser';
import { TEAM, hexToNumber } from '../data/team';
import { ballArcPoint } from '../logic/ballArc';
import type { ShotKind } from '../logic/shot';

export type FlightEndpoints = {
  fromX: number;
  fromY: number;
  hoopX: number;
  hoopY: number;
  floorY: number;
};

export type FlightHandle = {
  /** Drop the ball without delivering the result callback. */
  cancel: () => void;
};

/** Tween the ball along one arc. The floor shadow only moves in x. */
export function playBallFlight(
  scene: Phaser.Scene,
  kind: ShotKind,
  ends: FlightEndpoints,
  onDone: () => void,
  ballColor: number = hexToNumber(TEAM.paleta.pilka.baza),
): FlightHandle {
  const ball = scene.add.container(ends.fromX, ends.fromY).setDepth(30);
  ball.add(scene.add.circle(0, 0, 4, hexToNumber(TEAM.paleta.czarny.obrys)));
  ball.add(scene.add.circle(0, 0, 3, ballColor));
  const shadow = scene.add
    .ellipse(ends.fromX, ends.floorY, 8, 3, hexToNumber(TEAM.paleta.czarny.obrys), 0.45)
    .setDepth(4);

  const tweens: Phaser.Tweens.Tween[] = [];
  let done = false;

  const add = (config: Phaser.Types.Tweens.TweenBuilderConfig): void => {
    tweens.push(scene.tweens.add(config));
  };

  const stopTweens = () => {
    for (const tween of tweens) tween.stop();
  };

  const destroyActors = () => {
    ball.destroy();
    shadow.destroy();
  };

  const finish = (deliver: boolean) => {
    if (done) return;
    done = true;
    stopTweens();
    destroyActors();
    if (deliver) onDone();
  };

  const arcToHoop = (duration: number, next: () => void) => {
    const fromX = ball.x;
    const fromY = ball.y;
    const lift = 36;
    const progress = { t: 0 };
    add({
      targets: progress,
      t: 1,
      duration,
      ease: 'Linear',
      onUpdate: () => {
        const point = ballArcPoint(progress.t, fromX, fromY, ends.hoopX, ends.hoopY, lift);
        ball.setPosition(point.x, point.y);
      },
      onComplete: () => {
        if (done) return;
        next();
      },
    });
    add({
      targets: shadow,
      x: ends.hoopX,
      scaleX: 0.5,
      scaleY: 0.5,
      alpha: 0.2,
      duration,
      ease: 'Sine.easeInOut',
    });
  };

  const dropShadowTo = (x: number, duration: number) => {
    add({
      targets: shadow,
      x,
      scaleX: 1,
      scaleY: 1,
      alpha: 0.45,
      duration,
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
          onComplete: () => {
            if (done) return;
            add({
              targets: ball,
              y: ends.hoopY + 12,
              duration: 160,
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
          onComplete: () => {
            if (done) return;
            add({
              targets: ball,
              x: ends.hoopX + 22,
              y: ends.floorY - 20,
              duration: 220,
              onComplete: () => finish(true),
            });
            dropShadowTo(ends.hoopX + 22, 220);
          },
        });
      });
      break;
    case 'airball': {
      const midX = (ends.fromX + ends.hoopX) / 2;
      const peakY = Math.min(ends.fromY, ends.hoopY) - 26;
      add({
        targets: ball,
        x: midX,
        y: peakY,
        duration: 280,
        ease: 'Quad.easeOut',
        onComplete: () => {
          if (done) return;
          add({
            targets: ball,
            x: midX + 8,
            y: ends.floorY - 8,
            duration: 260,
            ease: 'Quad.easeIn',
            onComplete: () => finish(true),
          });
        },
      });
      add({
        targets: shadow,
        x: midX + 8,
        duration: 540,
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
          onComplete: () => {
            if (done) return;
            add({
              targets: ball,
              x: ends.hoopX - 28,
              y: ends.floorY - 12,
              duration: 240,
              onComplete: () => finish(true),
            });
            dropShadowTo(ends.hoopX - 28, 240);
          },
        });
      });
      break;
  }

  return {
    cancel: () => finish(false),
  };
}
