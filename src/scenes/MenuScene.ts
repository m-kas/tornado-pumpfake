import Phaser from 'phaser';
import { unlockAudio } from '../audio/mute';
import {
  isAudioUnlocked,
  prefersReducedMotion,
  resumeAudioIfNeeded,
} from '../audio/engine';
import { isMusicMuted, musicLoopPositionSec, MUSIC_BPM } from '../audio/music';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { TEXT_PAIRS } from '../data/contrast';
import { ROSTER } from '../data/roster';
import { TEAM, hexToNumber } from '../data/team';
import { pixelText, tintFor } from '../gfx/pixelText';
import {
  menuLedFromRecords,
  menuRecordFromRecords,
} from '../logic/ledBoardText';
import { DEFAULT_MODE } from '../logic/modes';
import { pulseActive, pulsePhaseFromClock, pulsePhaseFromMusic } from '../logic/pulsePhase';
import { loadRecords } from '../storage';
import { attachMuteButton, isAudioControlHit } from '../ui/muteButton';
import { TEX_LOGO } from './BootScene';
import type { GameScene } from './GameScene';

const TITLE = 'TORNADO\nPUMPFAKE';
const REGISTRY_TITLE_DROPPED = 'menuTitleDropped';
const LETTER_DROP_GAP_MS = 50;
const LETTER_DROP_MAX_MS = 1200;
const SHINE_PERIOD_MS = 5000;
const WIND_ORBIT_MS = 1500;
const PULSE_MS = 120;
const GRAJ_Y = 200;
const RECORD_Y = 228;
/** Reserved slots under GRAJ for JAK GRAĆ (8c) and TRENER (9). */
const SECONDARY_SLOT_Y = 252;

export class MenuScene extends Phaser.Scene {
  private grajBg?: Phaser.GameObjects.Rectangle;
  private grajLabel?: Phaser.GameObjects.BitmapText;
  private grajBaseY = GRAJ_Y;
  private pulseClockStart = 0;
  private starting = false;
  private logoHit?: Phaser.GameObjects.Zone;
  private windGfx: Phaser.GameObjects.Graphics[] = [];
  private titleLetters: Phaser.GameObjects.BitmapText[] = [];

  constructor() {
    super('Menu');
  }

  create(): void {
    this.starting = false;
    this.pulseClockStart = this.time.now;
    this.windGfx = [];
    this.titleLetters = [];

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
      this.scheduleShine();
    }

    this.buildGrajButton();
    this.buildRecordLine();
    // Spacer for future JAK GRAĆ / TRENER (Etap 8c / 9).
    this.add
      .rectangle(GAME_WIDTH / 2, SECONDARY_SLOT_Y, 2, 2, hexToNumber(TEAM.kolory.ciemny))
      .setAlpha(0)
      .setDepth(100);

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
      if (isAudioControlHit(pointer.x, pointer.y)) return;
      if (this.isLogoHit(pointer.x, pointer.y)) return;
      // First tap unlocks audio only — GRAJ / Enter / Space leave the menu.
    };
    this.input.on(Phaser.Input.Events.POINTER_UP, onPointerUp);

    const keyboard = this.input.keyboard;
    const onKey = (event: KeyboardEvent) => {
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
      this.tweens.killAll();
    });

    // GRAJ click
    this.grajBg?.setInteractive({ useHandCursor: true });
    this.grajBg?.on('pointerup', () => {
      void unlockAudio().then(() => {
        goSelect();
      });
    });
  }

  update(_time: number, _delta: number): void {
    this.updateGrajPulse();
    this.updateWind();
  }

  private isLogoHit(x: number, y: number): boolean {
    return x >= 90 - 32 && x <= 90 + 32 && y >= 56 - 32 && y <= 56 + 32;
  }

  private buildTitle(instant: boolean): void {
    const lines = TITLE.split('\n');
    const size = 12;
    const lineGap = 3;
    const startY = 118;
    const letters: Phaser.GameObjects.BitmapText[] = [];
    let delay = 0;
    let index = 0;

    for (let li = 0; li < lines.length; li += 1) {
      const line = lines[li]!;
      const y = startY + li * (size + lineGap);
      // Measure full line width for centering.
      const probe = pixelText(this, 0, 0, line, {
        size,
        tint: tintFor(TEXT_PAIRS.hud.fg),
        origin: [0, 0.5],
      });
      const totalW = probe.width;
      probe.destroy();
      let x = Math.round(GAME_WIDTH / 2 - totalW / 2);
      for (const ch of line) {
        const letter = pixelText(this, x, instant ? y : y - 40, ch, {
          size,
          tint: tintFor(TEXT_PAIRS.hud.fg),
          origin: [0, 0.5],
        }).setDepth(100);
        letters.push(letter);
        if (!instant) {
          const catchDelay = Math.min(delay, LETTER_DROP_MAX_MS - 200);
          this.tweens.add({
            targets: letter,
            y,
            duration: 180,
            delay: catchDelay,
            ease: 'Bounce.easeOut',
          });
          delay += LETTER_DROP_GAP_MS;
          index += 1;
          void index;
        }
        x += letter.width + 1;
      }
    }
    this.titleLetters = letters;
  }

  private scheduleShine(): void {
    const run = () => {
      if (!this.scene.isActive()) return;
      this.playShine();
      this.time.delayedCall(SHINE_PERIOD_MS, run);
    };
    this.time.delayedCall(SHINE_PERIOD_MS, run);
  }

  private playShine(): void {
    if (prefersReducedMotion() || this.titleLetters.length === 0) return;
    // Diagonal bright bar clipped to letter bounds via a moving highlight rect.
    const bar = this.add
      .rectangle(0, 100, 3, 36, hexToNumber(TEAM.paleta.bialy.swiatlo))
      .setDepth(110)
      .setAlpha(0.85)
      .setAngle(25);
    this.tweens.add({
      targets: bar,
      x: GAME_WIDTH + 20,
      duration: 420,
      onStart: () => {
        bar.x = -10;
      },
      onComplete: () => bar.destroy(),
    });
  }

  private buildWindTrails(cx: number, cy: number): void {
    const colors = [
      hexToNumber(TEAM.paleta.bialy.baza),
      hexToNumber(TEAM.paleta.czerwony.baza),
      hexToNumber(TEAM.paleta.bialy.cien),
      hexToNumber(TEAM.paleta.czerwony.swiatlo),
    ];
    for (let i = 0; i < 4; i += 1) {
      const g = this.add.graphics().setDepth(99).setAlpha(0.6);
      g.lineStyle(1, colors[i % colors.length]!, 1);
      this.windGfx.push(g);
      // Stagger phase via data.
      (g as Phaser.GameObjects.Graphics & { windPhase: number }).windPhase = i * 0.25;
    }
    void cx;
    void cy;
  }

  private updateWind(): void {
    if (prefersReducedMotion() || this.windGfx.length === 0) return;
    const cx = GAME_WIDTH / 2;
    const cy = 56;
    const rx = 38;
    const ry = 22;
    const t = (this.time.now % WIND_ORBIT_MS) / WIND_ORBIT_MS;
    for (const g of this.windGfx) {
      const phase = (g as Phaser.GameObjects.Graphics & { windPhase: number }).windPhase ?? 0;
      const a = (t + phase) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(a) * rx);
      const y = Math.round(cy + Math.sin(a) * ry);
      // Keep trails off the logo center (inner radius ~18).
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy < 18 * 18) {
        g.clear();
        continue;
      }
      g.clear();
      const color = hexToNumber(TEAM.paleta.bialy.baza);
      g.lineStyle(1, color, 1);
      // Short pixel arc (3–4 px).
      for (let k = 0; k < 4; k += 1) {
        const aa = a - k * 0.12;
        const px = Math.round(cx + Math.cos(aa) * rx);
        const py = Math.round(cy + Math.sin(aa) * ry);
        g.fillStyle(color, 0.6);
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
