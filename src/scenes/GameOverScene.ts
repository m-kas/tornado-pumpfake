import Phaser from 'phaser';
import { coachVerdict, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { COACH } from '../data/roster';
import { TEAM, hexToNumber } from '../data/team';
import { portraitKey } from '../gfx/actors';
import { PixelPlate, pixelText, tintFor } from '../gfx/pixelText';
import { TEX_LOGO } from './BootScene';
import { formatSeedCode } from '../logic/rng';
import { rulesVersion } from '../logic/rulesVersion';
import { buildDebugReport, shotAccuracy, type RunStats } from '../logic/runStats';
import { playSfx } from '../audio/engine';
import { SfxId } from '../audio/sfx';
import { isDebugEnabled } from '../ui/debug';
import {
  formatGameOverMeta,
  GAME_OVER_PLAY_AGAIN,
  GAME_OVER_PLAYER,
  GAME_OVER_SHARE,
  GAME_OVER_STAT_LABELS,
  GAME_OVER_TITLE_GAME,
  GAME_OVER_TITLE_RECORD,
  gameOverPlayerMenuRow,
  gameOverVerdictPlateCenter,
  gameOverVerdictPortrait,
  gameOverPrimaryButton,
  gameOverShareButton,
  gameOverStatsTop,
  gameOverTitleCenterY,
  wrapGameOverFact,
} from '../ui/gameOverLayout';
import { attachMuteButton } from '../ui/muteButton';
import {
  OVERLAY_TITLE_SIZE,
  addOverlayCard,
  addPrimaryButton,
  addSecondaryButton,
} from '../ui/overlayStyle';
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
  coachVerdictLevel: number;
  coachStarThisGame: boolean;
  replayLabel: string;
  playerId: string;
  modeId: string;
  version: string;
  defenders: string[];
  playLog: string;
  endAt: number;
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
      coachVerdictLevel: data.coachVerdictLevel ?? 0,
      coachStarThisGame: Boolean(data.coachStarThisGame),
      replayLabel: data.replayLabel ?? GAME_OVER_PLAY_AGAIN,
      playerId: data.playerId ?? '',
      modeId: data.modeId ?? 'classic',
      version: data.version ?? appVersion(),
      defenders: data.defenders ?? [],
      playLog: data.playLog ?? '',
      endAt: data.endAt ?? 0,
    };

    addOverlayCard(this, 1);

    attachMuteButton(this);

    const title = payload.isNewRecord ? GAME_OVER_TITLE_RECORD : GAME_OVER_TITLE_GAME;
    const titleY = gameOverTitleCenterY(title);
    if (payload.isNewRecord) {
      this.add
        .rectangle(GAME_WIDTH / 2, titleY, 120, 16, hexToNumber(TEXT_PAIRS.accentButton.bg))
        .setDepth(5);
      pixelText(this, GAME_WIDTH / 2, titleY, GAME_OVER_TITLE_RECORD, {
        size: OVERLAY_TITLE_SIZE,
        origin: [0.5, 0.5],
        align: 'center',
        tint: tintFor(TEXT_PAIRS.accentButton.fg),
        depth: 6,
      });
    } else {
      pixelText(this, GAME_WIDTH / 2, titleY, GAME_OVER_TITLE_GAME, {
        size: OVERLAY_TITLE_SIZE,
        origin: [0.5, 0.5],
        align: 'center',
        tint: tintFor(TEXT_PAIRS.hud.fg),
        depth: 6,
      });
    }

    this.add.image(40, 72, TEX_LOGO).setDepth(5);

    pixelText(this, 124, 58, `${payload.score}`, {
      size: 18,
      origin: [0.5, 0.5],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hud.fg),
      depth: 6,
    });
    pixelText(this, 124, 78, 'PKT', {
      origin: [0.5, 0.5],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hudMuted.fg),
      depth: 6,
    });

    const acc = Math.round(shotAccuracy(payload.stats) * 100);
    const values = [
      `${payload.level}`,
      `${acc}%`,
      `${payload.stats.longestStreak}`,
      `${payload.highScore} PKT`,
      `${payload.deviceHighScore} PKT`,
    ];

    let statY = gameOverStatsTop();
    for (let i = 0; i < GAME_OVER_STAT_LABELS.length; i += 1) {
      const label = GAME_OVER_STAT_LABELS[i]!;
      const value = values[i]!;
      pixelText(this, 8, statY, label, {
        tint: tintFor(TEXT_PAIRS.hudMuted.fg),
        depth: 6,
      });
      pixelText(this, GAME_WIDTH - 8, statY, value, {
        origin: [1, 0],
        align: 'right',
        tint: tintFor(TEXT_PAIRS.hud.fg),
        depth: 6,
      });
      statY += 14;
    }

    const meta = formatGameOverMeta(new Date(), formatSeedCode(payload.seed));
    pixelText(this, GAME_WIDTH / 2, statY + 4, meta, {
      origin: [0.5, 0],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hudMuted.fg),
      depth: 6,
    });

    if (payload.coachVerdictLevel > 0) {
      const factText = coachVerdict(payload.coachVerdictLevel);
      const portrait = gameOverVerdictPortrait(factText);
      const plateAt = gameOverVerdictPlateCenter(factText);
      this.add
        .image(portrait.x, portrait.y, portraitKey(COACH.id))
        .setOrigin(0, 0)
        .setDepth(6);
      const plate = new PixelPlate(this, plateAt.x, plateAt.y, 6, {
        tint: tintFor(TEXT_PAIRS.banner.fg),
        bg: TEXT_PAIRS.banner.bg,
      });
      plate.setText(wrapGameOverFact(factText).join('\n'));
      plate.setVisible(true);
      const plateBox = plate.getBounds();
      this.add
        .rectangle(
          plateAt.x,
          plateAt.y,
          plateBox.w,
          plateBox.h,
        )
        .setStrokeStyle(1, hexToNumber(TEAM.paleta.czarny.swiatlo))
        .setFillStyle(hexToNumber(TEXT_PAIRS.banner.bg), 0)
        .setDepth(5);
    }

    const restart = () => {
      this.scene.start('Game', {
        playerId: payload.playerId || undefined,
        modeId: payload.modeId,
      });
    };
    const changePlayer = () => {
      this.scene.start('Select', { modeId: payload.modeId });
    };
    const goMenu = () => {
      this.registry.set(REGISTRY_TITLE_DROPPED, true);
      this.scene.start('Menu');
    };

    if (isDebugEnabled()) {
      const copyBtn = this.add
        .text(GAME_WIDTH / 2, 210, 'Kopiuj raport', {
          fontFamily: 'monospace',
          fontSize: '8px',
          color: TEXT_PAIRS.hudMuted.fg,
        })
        .setOrigin(0.5)
        .setDepth(12)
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
          endAt: payload.endAt,
          log: payload.playLog,
          rulesVersion: rulesVersion(),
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

    const shareBtn = gameOverShareButton();
    let shareText: Phaser.GameObjects.BitmapText | undefined;
    const shareMade = addSecondaryButton(
      this,
      shareBtn.x,
      shareBtn.y,
      shareBtn.w,
      shareBtn.h,
      GAME_OVER_SHARE,
      () => {
        playSfx(SfxId.UiClick);
        const text = buildShareText(
          {
            playerLabel: payload.playerLabel || 'GRACZ',
            score: payload.score,
            level: payload.level,
            seed: payload.seed,
            coach: payload.coachVerdictLevel > 0,
            coachStarThisGame: payload.coachStarThisGame,
          },
          currentSharePageUrl(),
        );
        void shareOrCopy(text).then((result) => {
          if (result === 'copied') shareText?.setText('SKOPIOWANO');
          else if (result === 'shared') shareText?.setText('WYSŁANO');
        });
      },
      { depth: 11, fontSize: 6 },
    );
    shareText = shareMade.text;

    const row = gameOverPlayerMenuRow();
    for (const btn of row.buttons) {
      const action =
        btn.label === GAME_OVER_PLAYER
          ? () => {
              playSfx(SfxId.UiClick);
              changePlayer();
            }
          : () => {
              playSfx(SfxId.UiClick);
              goMenu();
            };
      addSecondaryButton(this, btn.x, row.y, btn.w, row.h, btn.label, action, {
        depth: 11,
        fontSize: 6,
      });
    }

    const primary = gameOverPrimaryButton();
    addPrimaryButton(
      this,
      primary.x,
      primary.y,
      primary.w,
      primary.h,
      payload.replayLabel,
      () => {
        playSfx(SfxId.UiClick);
        restart();
      },
      { depth: 11 },
    );

    this.input.keyboard?.once('keydown-ENTER', restart);
    this.input.keyboard?.once('keydown-SPACE', restart);
    this.input.keyboard?.once('keydown-ESC', goMenu);
  }
}
