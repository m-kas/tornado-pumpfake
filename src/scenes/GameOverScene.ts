import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { TEAM, hexToNumber } from '../data/team';
import { FONT_DARK } from '../gfx/install';
import { pixelText, tintFor } from '../gfx/pixelText';
import { TEX_LOGO } from './BootScene';
import { formatSeedCode } from '../logic/rng';
import { buildDebugReport, favouritePlay, shotAccuracy, type RunStats } from '../logic/runStats';
import { playSfx } from '../audio/engine';
import { SfxId } from '../audio/sfx';
import { isDebugEnabled } from '../ui/debug';
import { attachMuteButton } from '../ui/muteButton';
import {
  buildShareText,
  currentSharePageUrl,
  shareOrCopy,
} from '../ui/share';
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

const REGISTRY_TITLE_DROPPED = 'menuTitleDropped';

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

    attachMuteButton(this);

    if (payload.isNewRecord) {
      this.add.rectangle(GAME_WIDTH / 2, 16, 108, 14, hexToNumber(TEXT_PAIRS.accentButton.bg));
      pixelText(this, GAME_WIDTH / 2, 16, 'NOWY REKORD', {
        origin: [0.5, 0.5],
        align: 'center',
        tint: tintFor(TEXT_PAIRS.accentButton.fg),
      });
    } else {
      pixelText(this, GAME_WIDTH / 2, 16, 'GAME OVER', {
        size: 12,
        origin: [0.5, 0.5],
        align: 'center',
        tint: tintFor(TEXT_PAIRS.hud.fg),
      });
    }

    this.add.image(40, 72, TEX_LOGO);

    pixelText(this, 124, 54, `${payload.score}`, {
      size: 18,
      origin: [0.5, 0.5],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hud.fg),
    });

    pixelText(this, 124, 78, 'PKT', {
      origin: [0.5, 0.5],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hudMuted.fg),
    });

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

    pixelText(this, GAME_WIDTH / 2, 112, lines.join('\n'), {
      origin: [0.5, 0],
      align: 'center',
      maxWidth: GAME_WIDTH - 16,
      lineSpacing: 3,
      tint: tintFor(TEXT_PAIRS.hud.fg),
    });

    const btnH = 24;
    const margin = 6;
    const btnY = GAME_HEIGHT - margin - btnH / 2;
    const shareY = btnY - btnH - 6;
    const btnW = 52;
    const gap = 6;
    const totalW = btnW * 3 + gap * 2;
    const left = Math.floor((GAME_WIDTH - totalW) / 2) + btnW / 2;

    if (isDebugEnabled()) {
      const copyBtn = this.add
        .text(GAME_WIDTH / 2, shareY - 14, 'Kopiuj raport', {
          fontFamily: 'monospace',
          fontSize: '8px',
          color: TEXT_PAIRS.hudMuted.fg,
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

    const shareBtn = this.add
      .rectangle(GAME_WIDTH / 2, shareY, 108, btnH, hexToNumber(TEXT_PAIRS.lightButton.bg))
      .setDepth(11)
      .setInteractive({ useHandCursor: true });
    const shareLabel = pixelText(this, GAME_WIDTH / 2, shareY, 'UDOSTĘPNIJ', {
      origin: [0.5, 0.5],
      align: 'center',
      font: FONT_DARK,
      depth: 12,
    });
    shareBtn.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      playSfx(SfxId.UiClick);
      const text = buildShareText(
        {
          playerLabel: payload.playerLabel || 'GRACZ',
          score: payload.score,
          level: payload.level,
          seed: payload.seed,
        },
        currentSharePageUrl(),
      );
      void shareOrCopy(text).then((result) => {
        if (result === 'copied') shareLabel.setText('SKOPIOWANO');
        else if (result === 'shared') shareLabel.setText('WYSŁANO');
      });
    });

    const restart = () => {
      this.scene.start('Game', { playerId: payload.playerId || undefined });
    };
    const changePlayer = () => {
      this.scene.start('Select');
    };
    const goMenu = () => {
      this.registry.set(REGISTRY_TITLE_DROPPED, true);
      this.scene.start('Menu');
    };

    addChoiceButton(
      this,
      left,
      btnY,
      btnW,
      btnH,
      'MENU',
      TEXT_PAIRS.lightButton.bg,
      TEXT_PAIRS.lightButton.fg,
      goMenu,
    );
    addChoiceButton(
      this,
      left + btnW + gap,
      btnY,
      btnW,
      btnH,
      'ZMIEŃ',
      TEXT_PAIRS.lightButton.bg,
      TEXT_PAIRS.lightButton.fg,
      changePlayer,
    );
    addChoiceButton(
      this,
      left + (btnW + gap) * 2,
      btnY,
      btnW,
      btnH,
      'ZAGRAJ',
      TEXT_PAIRS.accentButton.bg,
      TEXT_PAIRS.accentButton.fg,
      restart,
    );

    this.input.keyboard?.once('keydown-ENTER', restart);
    this.input.keyboard?.once('keydown-SPACE', restart);
    this.input.keyboard?.once('keydown-ESC', goMenu);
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
  const onLight = ink === TEXT_PAIRS.lightButton.fg;
  pixelText(scene, x, y, label, {
    origin: [0.5, 0.5],
    align: 'center',
    font: onLight ? FONT_DARK : undefined,
    tint: onLight ? undefined : tintFor(ink),
    depth: 12,
  });
  rect.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
    playSfx(SfxId.UiClick);
    onUp();
  });
}
