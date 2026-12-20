import Phaser from 'phaser';
import { unlockAudio } from '../audio/mute';
import {
  isAudioUnlocked,
  playSfx,
  prefersReducedMotion,
  resumeAudioIfNeeded,
} from '../audio/engine';
import { isMusicMuted, musicLoopPositionSec, MUSIC_BPM } from '../audio/music';
import { SfxId } from '../audio/sfx';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { ROSTER } from '../data/roster';
import { TEAM, hexToNumber } from '../data/team';
import { titleLetterTextureKey, titleStarTextureKey } from '../gfx/titleLetters';
import { pixelText, tintFor } from '../gfx/pixelText';
import {
  menuLedFromRecords,
  menuRecordFromRecords,
} from '../logic/ledBoardText';
import { DEFAULT_MODE } from '../logic/modes';
import { pulseActive, pulsePhaseFromClock, pulsePhaseFromMusic } from '../logic/pulsePhase';
import { loadRecords, summarizeDeviceMode } from '../storage';
import { attachMuteButton, isAudioControlHit } from '../ui/muteButton';
import { titleLetterBoxes, titleStarPosition } from '../ui/titleLayout';
import {
  TITLE_SHINE_PERIOD_MS,
  TITLE_STAR_FRAMES,
  TITLE_STAR_MS,
  titleShineEndMs,
  titleShineRole,
} from '../ui/titleShine';
import { createTutorialOverlay, type TutorialOverlay } from '../ui/tutorial';
import { TEX_LOGO } from './BootScene';
import type { GameScene } from './GameScene';

const REGISTRY_TITLE_DROPPED = 'menuTitleDropped';
const LETTER_DROP_GAP_MS = 50;
const LETTER_DROP_MAX_MS = 1200;
const WIND_ORBIT_MS = 1500;
/** Wind trail ellipse — large enough to clear the 64 px logo. */
const WIND_RX = 42;
const WIND_RY = 36;
const PULSE_MS = 120;
const GRAJ_Y = 200;
const RECORD_Y = 228;
/** Reserved slots under GRAJ for JAK GRAĆ (8c) and TRENER (9). */
const SECONDARY_SLOT_Y = 252;
const JAK_GRAC_W = 88;
const JAK_GRAC_H = 18;

export class MenuScene extends Phaser.Scene {
  private grajBg?: Phaser.GameObjects.Rectangle;
  private grajLabel?: Phaser.GameObjects.BitmapText;
  private grajBaseY = GRAJ_Y;
  private pulseClockStart = 0;
  private starting = false;
  private logoHit?: Phaser.GameObjects.Zone;
  private windGfx: Phaser.GameObjects.Graphics[] = [];
  private titleLetters: Phaser.GameObjects.Image[] = [];
  private titleStar?: Phaser.GameObjects.Image;
  private shineStartedAt = -1;
  private nextShineAt = 0;
  private tutorial?: TutorialOverlay;
  private jakGracBg?: Phaser.GameObjects.Rectangle;

  constructor() {
    super('Menu');
  }

  create(): void {
    this.starting = false;
    this.pulseClockStart = this.time.now;
    this.windGfx = [];
    this.titleLetters = [];
    this.titleStar = undefined;
    this.shineStartedAt = -1;
    this.nextShineAt = this.time.now + TITLE_SHINE_PERIOD_MS;
    this.tutorial?.destroy();
    this.tutorial = undefined;

    // Attract-mode Game behind the menu chrome.
    const seed = (Math.random() * 0xffffffff) >>> 0;
    if (this.scene.isActive('Game') || this.scene.isPaused('Game')) {
      this.scene.stop('Game');
    }
    this.scene.launch('Game', { demo: true, seed });
    this.scene.bringToTop('Menu');

    // Soft veil so logo / GRAJ stay readable over the dimmed court.
    this.add
      .rectangle(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2,
        GAME_WIDTH,
        GAME_HEIGHT,
        hexToNumber(TEAM.kolory.ciemny),
      )
      .setAlpha(0.15)
      .setDepth(50);

    const logo = this.add.image(GAME_WIDTH / 2, 56, TEX_LOGO).setDepth(100);
    // Separate hit target — taps do not start the game (Etap 9 unlocks coach).
    this.logoHit = this.add
      .zone(GAME_WIDTH / 2, 56, 64, 64)
      .setDepth(101)
      .setInteractive();
    this.logoHit.on('pointerup', () => {
      void unlockAudio().then(() => resumeAudioIfNeeded());
    });

    const reduced = prefersReducedMotion();
    const alreadyDropped = !!this.registry.get(REGISTRY_TITLE_DROPPED);
    this.buildTitle(alreadyDropped || reduced);
    if (!alreadyDropped) this.registry.set(REGISTRY_TITLE_DROPPED, true);

    if (!reduced) {
      this.buildWindTrails(logo.x, logo.y);
    }

    this.buildGrajButton();
    this.buildRecordLine();
    this.buildJakGracButton();
    // Spacer reserved for TRENER (Etap 9) under JAK GRAĆ.
    this.add
      .rectangle(GAME_WIDTH / 2, SECONDARY_SLOT_Y + 22, 2, 2, hexToNumber(TEAM.kolory.ciemny))
      .setAlpha(0)
      .setDepth(100);

    this.buildMenuRecordBar();
    attachMuteButton(this);

    const records = loadRecords();
    const ledText = menuLedFromRecords(records, DEFAULT_MODE.id, ROSTER);
    this.time.delayedCall(0, () => {
      const game = this.scene.get('Game') as GameScene;
      game.setDemoLedText?.(ledText);
    });

    const goSelect = () => {
      if (this.starting) return;
      this.starting = true;
      void unlockAudio().then(() => {
        this.scene.stop('Game');
        this.scene.start('Select');
      });
    };

    const onPointerUp = (pointer: Phaser.Input.Pointer) => {
      void unlockAudio().then(() => resumeAudioIfNeeded());
      if (this.tutorial) {
        if (!this.tutorial.isSkipHit(pointer.x, pointer.y)) this.tutorial.advance();
        return;
      }
      if (isAudioControlHit(pointer.x, pointer.y)) return;
      if (this.isLogoHit(pointer.x, pointer.y)) return;
      if (this.isJakGracHit(pointer.x, pointer.y)) return;
      // First tap unlocks audio only — GRAJ / Enter / Space leave the menu.
    };
    this.input.on(Phaser.Input.Events.POINTER_UP, onPointerUp);

    const keyboard = this.input.keyboard;
    const onKey = (event: KeyboardEvent) => {
      if (this.tutorial) {
        if (event.repeat) return;
        if (event.code === 'Enter' || event.code === 'Space') {
          this.tutorial.advance();
        }
        return;
      }
      if (event.code === 'Enter' || event.code === 'Space') {
        keyboard?.off('keydown', onKey);
        this.input.off(Phaser.Input.Events.POINTER_UP, onPointerUp);
        goSelect();
      }
    };
    keyboard?.on('keydown', onKey);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard?.off('keydown', onKey);
      this.input.off(Phaser.Input.Events.POINTER_UP, onPointerUp);
      this.tutorial?.destroy();
      this.tutorial = undefined;
      this.tweens.killAll();
    });

    // GRAJ click
    this.grajBg?.setInteractive({ useHandCursor: true });
    this.grajBg?.on('pointerup', () => {
      if (this.tutorial) return;
      void unlockAudio().then(() => {
        goSelect();
      });
    });
  }

  update(_time: number, _delta: number): void {
    this.updateGrajPulse();
    this.updateWind();
    this.updateTitleShine();
  }

  private isLogoHit(x: number, y: number): boolean {
    return x >= 90 - 32 && x <= 90 + 32 && y >= 56 - 32 && y <= 56 + 32;
  }

  private isJakGracHit(x: number, y: number): boolean {
    const left = GAME_WIDTH / 2 - JAK_GRAC_W / 2;
    const top = SECONDARY_SLOT_Y - JAK_GRAC_H / 2;
    return x >= left && x <= left + JAK_GRAC_W && y >= top && y <= top + JAK_GRAC_H;
  }

  private openTutorial(): void {
    if (this.tutorial || this.starting) return;
    playSfx(SfxId.UiClick);
    this.tutorial = createTutorialOverlay(this, {
      finishMode: 'close',
      onDone: () => {
        this.tutorial?.destroy();
        this.tutorial = undefined;
        playSfx(SfxId.UiClick);
      },
    });
  }

  private buildJakGracButton(): void {
    this.jakGracBg = this.add
      .rectangle(
        GAME_WIDTH / 2,
        SECONDARY_SLOT_Y,
        JAK_GRAC_W,
        JAK_GRAC_H,
        hexToNumber(TEAM.kolory.glowny),
      )
      .setStrokeStyle(1, hexToNumber(TEAM.kolory.linia))
      .setDepth(100)
      .setInteractive({ useHandCursor: true });
    pixelText(this, GAME_WIDTH / 2, SECONDARY_SLOT_Y, 'JAK GRAĆ', {
      origin: [0.5, 0.5],
      tint: tintFor(TEXT_PAIRS.actionButton.fg),
    }).setDepth(101);
    this.jakGracBg.on('pointerup', () => {
      void unlockAudio().then(() => {
        this.openTutorial();
      });
    });
  }

  private buildTitle(instant: boolean): void {
    const boxes = titleLetterBoxes();
    const letters: Phaser.GameObjects.Image[] = [];
    let delay = 0;
    const lineLens = [0, 0];

    for (const box of boxes) {
      lineLens[box.line] = (lineLens[box.line] ?? 0) + 1;
      const letter = this.add
        .image(box.x, instant ? box.y : -box.h, titleLetterTextureKey(box.ch, 'rest'))
        .setOrigin(0, 0)
        .setDepth(100);
      letter.setData('line', box.line);
      letter.setData('indexInLine', box.indexInLine);
      letter.setData('ch', box.ch);
      letter.setData('restY', box.y);
      letter.setData('lineLen', 0);
      if (!instant) letter.setAlpha(0);
      letters.push(letter);
      if (!instant) {
        const catchDelay = Math.min(delay, LETTER_DROP_MAX_MS - 200);
        this.tweens.add({
          targets: letter,
          y: box.y,
          alpha: 1,
          duration: 180,
          delay: catchDelay,
          ease: 'Bounce.easeOut',
          onStart: () => {
            letter.setAlpha(1);
          },
          onUpdate: () => {
            letter.y = Math.round(letter.y);
          },
        });
        delay += LETTER_DROP_GAP_MS;
      }
    }
    for (const letter of letters) {
      const line = Number(letter.getData('line') ?? 0);
      letter.setData('lineLen', lineLens[line] ?? 0);
    }
    this.titleLetters = letters;

    const starAt = titleStarPosition();
    this.titleStar = this.add
      .image(starAt.x, starAt.y, titleStarTextureKey(0))
      .setOrigin(0, 0)
      .setDepth(101)
      .setVisible(false);
  }

  private updateTitleShine(): void {
    if (prefersReducedMotion() || this.titleLetters.length === 0) return;
    const now = this.time.now;
    if (this.shineStartedAt < 0 && now >= this.nextShineAt) {
      this.shineStartedAt = now;
    }
    if (this.shineStartedAt < 0) {
      this.paintTitleFaces(-1);
      this.titleStar?.setVisible(false);
      return;
    }
    const elapsed = now - this.shineStartedAt;
    const waveEnd = titleShineEndMs(7, 8);
    if (elapsed < waveEnd) {
      this.paintTitleFaces(elapsed);
      this.titleStar?.setVisible(false);
      return;
    }
    this.paintTitleFaces(-1);
    const starElapsed = elapsed - waveEnd;
    if (starElapsed < TITLE_STAR_MS && this.titleStar) {
      const frame = starElapsed < TITLE_STAR_MS / TITLE_STAR_FRAMES ? 0 : 1;
      this.titleStar.setTexture(titleStarTextureKey(frame as 0 | 1));
      this.titleStar.setVisible(true);
      return;
    }
    this.titleStar?.setVisible(false);
    this.shineStartedAt = -1;
    this.nextShineAt = now + TITLE_SHINE_PERIOD_MS;
  }

  private paintTitleFaces(elapsedMs: number): void {
    for (const letter of this.titleLetters) {
      const ch = String(letter.getData('ch') ?? '');
      const line = Number(letter.getData('line') ?? 0);
      const indexInLine = Number(letter.getData('indexInLine') ?? 0);
      const lineLen = Number(letter.getData('lineLen') ?? 0);
      const role = elapsedMs < 0 ? 'rest' : titleShineRole(line, indexInLine, lineLen, elapsedMs);
      letter.setTexture(titleLetterTextureKey(ch, role));
    }
  }

  private buildWindTrails(cx: number, cy: number): void {
    const colors = [
      hexToNumber(TEAM.paleta.bialy.baza),
      hexToNumber(TEAM.paleta.czerwony.baza),
      hexToNumber(TEAM.paleta.bialy.baza),
      hexToNumber(TEAM.paleta.czerwony.baza),
    ];
    for (let i = 0; i < 4; i += 1) {
      const g = this.add.graphics().setDepth(99).setAlpha(0.8);
      this.windGfx.push(g);
      const tagged = g as Phaser.GameObjects.Graphics & {
        windPhase: number;
        windColor: number;
      };
      tagged.windPhase = i * 0.25;
      tagged.windColor = colors[i % colors.length]!;
    }
    void cx;
    void cy;
  }

  private updateWind(): void {
    if (prefersReducedMotion() || this.windGfx.length === 0) return;
    const cx = GAME_WIDTH / 2;
    const cy = 56;
    const rx = WIND_RX;
    const ry = WIND_RY;
    const t = (this.time.now % WIND_ORBIT_MS) / WIND_ORBIT_MS;
    for (const g of this.windGfx) {
      const tagged = g as Phaser.GameObjects.Graphics & {
        windPhase: number;
        windColor: number;
      };
      const phase = tagged.windPhase ?? 0;
      const color = tagged.windColor ?? hexToNumber(TEAM.paleta.bialy.baza);
      const a = (t + phase) * Math.PI * 2;
      // Continuous arc 8–12 px along the ellipse, 1 px line, fading tail.
      const arcPx = 8 + (Math.floor(phase * 100) % 5);
      const steps = Math.max(6, arcPx);
      const dAngle = arcPx / Math.max(rx, 1);
      g.clear();
      for (let k = 0; k < steps; k += 1) {
        const aa = a - (k / steps) * dAngle;
        const px = Math.round(cx + Math.cos(aa) * rx);
        const py = Math.round(cy + Math.sin(aa) * ry);
        const dx = px - cx;
        const dy = py - cy;
        if (dx * dx + dy * dy < 18 * 18) continue;
        const alpha = 0.8 * (1 - k / steps);
        g.fillStyle(color, alpha);
        g.fillRect(px, py, 1, 1);
      }
    }
  }

  private buildGrajButton(): void {
    const w = 100;
    const h = 28;
    this.grajBaseY = GRAJ_Y;
    this.grajBg = this.add
      .rectangle(
        GAME_WIDTH / 2,
        GRAJ_Y,
        w,
        h,
        hexToNumber(TEAM.kolory.akcent),
      )
      .setStrokeStyle(1, hexToNumber(TEAM.paleta.bialy.baza))
      .setDepth(100);
    this.grajLabel = pixelText(this, GAME_WIDTH / 2, GRAJ_Y, 'GRAJ', {
      size: 12,
      origin: [0.5, 0.5],
      tint: tintFor(TEXT_PAIRS.accentButton.fg),
    }).setDepth(101);
  }

  /** Top-left device record on the menu bar (Etap 8e). Hidden until a game is saved. */
  private buildMenuRecordBar(): void {
    const summary = summarizeDeviceMode(DEFAULT_MODE.id);
    if (summary.gamesPlayed <= 0 || summary.highScore <= 0) return;
    const label = pixelText(this, 2, 1, 'REKORD', {
      tint: tintFor(TEXT_PAIRS.hudMuted.fg),
      depth: 200,
    });
    pixelText(this, 2 + label.width + 2, 1, String(summary.highScore), {
      tint: tintFor(TEXT_PAIRS.hud.fg),
      depth: 200,
      bold: true,
    });
  }

  private buildRecordLine(): void {
    const line = menuRecordFromRecords(loadRecords(), DEFAULT_MODE.id, ROSTER);
    pixelText(this, GAME_WIDTH / 2, RECORD_Y, line, {
      origin: [0.5, 0.5],
      align: 'center',
      tint: tintFor(TEXT_PAIRS.hudMuted.fg),
    }).setDepth(100);
  }

  private updateGrajPulse(): void {
    if (!this.grajBg || !this.grajLabel) return;
    const musicPos = musicLoopPositionSec();
    const useMusic =
      musicPos !== null && isAudioUnlocked() && !isMusicMuted();
    const phase = useMusic
      ? pulsePhaseFromMusic(musicPos, MUSIC_BPM)
      : pulsePhaseFromClock(this.time.now - this.pulseClockStart, MUSIC_BPM);
    const on = pulseActive(phase, PULSE_MS, MUSIC_BPM);
    const reduced = prefersReducedMotion();
    if (on) {
      this.grajBg.setStrokeStyle(1, hexToNumber(TEAM.paleta.bialy.swiatlo));
      if (!reduced) {
        this.grajBg.y = this.grajBaseY - 1;
        this.grajLabel.y = this.grajBaseY - 1;
      }
    } else {
      this.grajBg.setStrokeStyle(1, hexToNumber(TEAM.paleta.bialy.baza));
      this.grajBg.y = this.grajBaseY;
      this.grajLabel.y = this.grajBaseY;
    }
  }
}
