import { describe, expect, it } from 'vitest';
import {
  MUSIC_BARS,
  MUSIC_BPM,
  MUSIC_DENSE_FROM_LEVEL,
  MUSIC_DUCK_SCALE,
  MUSIC_GAIN,
  MUSIC_STEPS_PER_BAR,
  buildMusicPatternHits,
  computeMusicTargetGain,
  musicLoopDurationSec,
  musicLoopPositionSec,
  musicLoopSampleCount,
  renderMusicLoopMix,
} from './music';
import { isAudioUnlocked } from './engine';

describe('music pattern', () => {
  it('covers 8 bars of 16 steps', () => {
    expect(MUSIC_BARS).toBe(8);
    expect(MUSIC_STEPS_PER_BAR).toBe(16);
    const hits = buildMusicPatternHits();
    const bars = new Set(hits.map((h) => h.bar));
    expect(bars.size).toBe(8);
    for (let bar = 0; bar < 8; bar++) {
      const steps = hits.filter((h) => h.bar === bar).map((h) => h.step);
      expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...steps)).toBeLessThan(16);
    }
  });

  it('uses a quieter bed gain and denser hats from level 5', () => {
    expect(MUSIC_GAIN).toBe(0.13);
    expect(MUSIC_DENSE_FROM_LEVEL).toBe(5);
    const normalHats = buildMusicPatternHits().filter((h) => h.instrument === 'hat' || h.instrument === 'ohat');
    const denseHats = buildMusicPatternHits({ denseHats: true }).filter(
      (h) => h.instrument === 'hat' || h.instrument === 'ohat',
    );
    expect(denseHats.length).toBeGreaterThan(normalHats.length);
  });

  it('sizes the loop buffer for 8 bars at 90 BPM', () => {
    const sr = 44100;
    const expectedSec = (MUSIC_BARS * MUSIC_STEPS_PER_BAR * 60) / MUSIC_BPM / 4;
    expect(musicLoopDurationSec(MUSIC_BPM)).toBeCloseTo(expectedSec, 5);
    expect(musicLoopSampleCount(sr, MUSIC_BPM)).toBe(Math.round(expectedSec * sr));

    const mix = renderMusicLoopMix(() => new Float32Array(8), {
      sampleRate: sr,
      seed: 11,
    });
    expect(mix.length).toBe(musicLoopSampleCount(sr, MUSIC_BPM));
  });

  it('does not treat music as unlocked before AudioContext unlock', () => {
    expect(isAudioUnlocked()).toBe(false);
  });

  it('exposes a null loop playhead when music is not playing', () => {
    expect(musicLoopPositionSec()).toBeNull();
  });

  it('returns 0 bed gain when the document is hidden', () => {
    const audible = {
      unlocked: true,
      speakerMuted: false,
      musicMuted: false,
      ducked: false,
      boardQuiet: false,
      documentHidden: false,
    };
    expect(computeMusicTargetGain(audible)).toBe(MUSIC_GAIN);
    expect(computeMusicTargetGain({ ...audible, documentHidden: true })).toBe(0);
    expect(computeMusicTargetGain({ ...audible, ducked: true })).toBe(MUSIC_GAIN * MUSIC_DUCK_SCALE);
    expect(computeMusicTargetGain({ ...audible, ducked: true, documentHidden: true })).toBe(0);
  });
});

