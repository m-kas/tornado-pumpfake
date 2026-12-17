import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEAM, hexToNumber } from '../data/team';
import { formatSeedCode } from '../logic/rng';
import { buildDebugReport, favouritePlay, shotAccuracy, type RunStats } from '../logic/runStats';
import { isDebugEnabled } from '../ui/debug';
import { appVersion } from '../version';

export type GameOverPayload = {
  score: number;
  level: number;
  stats: RunStats;
  isNewRecord: boolean;
  highScore: number;
  seed: number;
  modeLabel: string;
  playerLabel: string;
  deviceHighScore: number;
  rivalryLine: string | null;
  playerId: string;
  modeId: string;
  version: string;
  defenders: string[];
};

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOver');
  }

  create(data: Partial<GameOverPayload>): void {
    const payload: GameOverPayload = {
      score: data.score ?? 0,
      level: data.level ?? 1,
      stats: data.stats ?? {
        shots: 0,
        makes: 0,
        misses: 0,
        swishes: 0,
        blocks: 0,
        ankleBreakers: 0,
        turnovers: 0,
        clockExpiries: 0,
        longestStreak: 0,
        levelReached: 1,
        playTimeMs: 0,
        methods: {},
        vs: {},
        actions: [],
        seed: 0,
      },
      isNewRecord: Boolean(data.isNewRecord),
      highScore: data.highScore ?? 0,
      seed: data.seed ?? data.stats?.seed ?? 0,
      modeLabel: data.modeLabel ?? 'Klasyczny',
      playerLabel: data.playerLabel ?? '',
      deviceHighScore: data.deviceHighScore ?? data.highScore ?? 0,
      rivalryLine: data.rivalryLine ?? null,
      playerId: data.playerId ?? '',
      modeId: data.modeId ?? 'classic',
      version: data.version ?? appVersion(),
      defenders: data.defenders ?? [],
    };

    this.add.rectangle(
      GAME_WIDTH / 2,
      GAME_HEIGHT / 2,
      GAME_WIDTH,
      GAME_HEIGHT,
      hexToNumber(TEAM.kolory.ciemny),
    );

    const title = payload.isNewRecord ? 'NOWY REKORD' : 'GAME OVER';
    this.add
      .text(GAME_WIDTH / 2, 28, title, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: payload.isNewRecord ? TEAM.kolory.drugi : TEAM.kolory.jasny,
        align: 'center',
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 58, `${payload.score}`, {
        fontFamily: 'monospace',
        fontSize: '28px',
        color: TEAM.kolory.akcent,
        align: 'center',
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 78, 'PKT', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: TEAM.kolory.jasny,
      })
      .setOrigin(0.5);

    const acc = Math.round(shotAccuracy(payload.stats) * 100);
    const fav = favouritePlay(payload.stats);
    const date = new Date();
    const dateLabel = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

    const lines = [
      `Poziom ${payload.level}`,
      `Skuteczność ${acc}%`,
      `Najdłuższa seria ${payload.stats.longestStreak}`,
      fav ? `Ulubione: ${fav}` : null,
      ...(payload.rivalryLine ? payload.rivalryLine.split('\n') : []),
      payload.playerLabel ? `Rekord ${payload.playerLabel} ${payload.highScore}` : `Rekord ${payload.highScore}`,
      `Urządzenie ${payload.deviceHighScore}`,
      `${dateLabel} · #${formatSeedCode(payload.seed)}`,
    ].filter((line): line is string => Boolean(line));

    this.add
      .text(GAME_WIDTH / 2, 96, lines.join('\n'), {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: TEAM.kolory.jasny,
        align: 'center',
        lineSpacing: 3,
        wordWrap: { width: GAME_WIDTH - 12 },
      })
      .setOrigin(0.5, 0);

    const btnW = 76;
    const btnH = 28;
    const margin = 8;
    const btnY = GAME_HEIGHT - margin - btnH / 2;

    if (isDebugEnabled()) {
      const copyBtn = this.add
        .text(GAME_WIDTH / 2, btnY - btnH / 2 - 16, 'Kopiuj raport', {
          fontFamily: 'monospace',
          fontSize: '8px',
          color: TEAM.kolory.drugi,
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      copyBtn.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        const text = buildDebugReport({
          seed: payload.seed,
          level: payload.level,
          score: payload.score,
          stats: payload.stats,
          playerId: payload.playerId,
          modeId: payload.modeId,
          version: payload.version,
          defenders: payload.defenders,
        });
        const done = () => copyBtn.setText('Skopiowano');
        const fallback = () => {
          const area = document.createElement('textarea');
          area.value = text;
          document.body.appendChild(area);
          area.select();
          document.execCommand('copy');
          area.remove();
          done();
        };
        if (navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(text).then(done).catch(fallback);
        } else {
          fallback();
        }
      });
    }

    const restart = () => {
      this.scene.start('Game');
    };
    const changePlayer = () => {
      this.scene.start('Select');
    };

    addChoiceButton(
      this,
      margin + btnW / 2,
      btnY,
      btnW,
      btnH,
      'ZAGRAJ',
      TEAM.kolory.akcent,
      TEAM.kolory.jasny,
      restart,
    );
    addChoiceButton(
      this,
      GAME_WIDTH - margin - btnW / 2,
      btnY,
      btnW,
      btnH,
      'ZMIEŃ',
      TEAM.kolory.drugi,
      TEAM.kolory.ciemny,
      changePlayer,
    );

    this.input.keyboard?.once('keydown-ENTER', restart);
    this.input.keyboard?.once('keydown-SPACE', restart);
    this.input.keyboard?.once('keydown-ESC', changePlayer);
  }
}

function addChoiceButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  label: string,
  fill: string,
  ink: string,
  onUp: () => void,
): void {
  const rect = scene.add
    .rectangle(x, y, width, height, hexToNumber(fill))
    .setDepth(11)
    .setInteractive({ useHandCursor: true });
  scene.add
    .text(x, y, label, {
      fontFamily: 'monospace',
      fontSize: '11px',
      color: ink,
    })
    .setOrigin(0.5)
    .setDepth(12);
  rect.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onUp);
}
