/**
 * Pure LED marquee copy for menu demo and in-game boards.
 */

import { TEAM } from '../data/team';
import { playerById, playerTag, type RosterPlayer } from '../data/roster';
import type { PlayerRecord, RecordsByMode } from '../storage';

export type DeviceRecordSummary = {
  /** Best highScore across players in the mode. */
  highScore: number;
  /** Player id that holds the device high score (first max on ties). */
  holderId: string | null;
  /** Max bestLevel across players. */
  bestLevel: number;
  /** Sum of gamesPlayed across players. */
  gamesPlayed: number;
};

export function summarizeDeviceRecords(
  records: RecordsByMode,
  modeId: string,
): DeviceRecordSummary {
  const players = records[modeId] ?? {};
  let highScore = 0;
  let holderId: string | null = null;
  let bestLevel = 0;
  let gamesPlayed = 0;
  for (const [id, rec] of Object.entries(players)) {
    gamesPlayed += rec.gamesPlayed;
    if (rec.bestLevel > bestLevel) bestLevel = rec.bestLevel;
    if (rec.highScore > highScore) {
      highScore = rec.highScore;
      holderId = id;
    }
  }
  return { highScore, holderId, bestLevel, gamesPlayed };
}

/** Uppercase team name for LED (Polish chars kept). */
export function teamLedName(name = TEAM.nazwa): string {
  return name.toLocaleUpperCase('pl-PL');
}

/**
 * Menu / demo LED: with games → team · record · level · games; else team only.
 */
export function menuLedText(
  summary: DeviceRecordSummary,
  roster: readonly RosterPlayer[] = [],
  teamName = TEAM.nazwa,
): string {
  const team = teamLedName(teamName);
  if (summary.gamesPlayed <= 0 || summary.highScore <= 0) return team;
  const holder = summary.holderId ? playerById(summary.holderId, roster) : null;
  const tag = holder ? playerTag(holder) : summary.holderId ?? '';
  return [
    team,
    `REKORD: ${tag} ${summary.highScore} PKT`,
    `NAJWYŻSZY POZIOM: ${summary.bestLevel}`,
    `ROZEGRANE MECZE: ${summary.gamesPlayed}`,
  ].join(' · ');
}

/** Under GRAJ: device record line or first-match prompt. */
export function menuRecordLine(
  summary: DeviceRecordSummary,
  roster: readonly RosterPlayer[] = [],
): string {
  if (summary.gamesPlayed <= 0 || summary.highScore <= 0) return 'ZAGRAJ PIERWSZY MECZ';
  const holder = summary.holderId ? playerById(summary.holderId, roster) : null;
  const tag = holder ? playerTag(holder) : summary.holderId ?? '';
  return `REKORD: ${tag} · ${summary.highScore} PKT`;
}

/** In-game scrolling copy with current defender. */
export function gameLedText(
  defender: Pick<RosterPlayer, 'id' | 'nr' | 'nazwa'> | null | undefined,
  teamName = TEAM.nazwa,
): string {
  const team = teamLedName(teamName);
  if (!defender) return team;
  return `${team} · BRONI ${playerTag(defender)}`;
}

/** Flash strings that pause the marquee for 1.5 s (PLAN). */
export const LED_FLASH = {
  SWISH: 'SWISH',
  ANKLE: 'ANKLE BREAKER!',
  MONEY: 'MONEY BALL X2',
  RECORD: 'REKORD POBITY!',
} as const;

export type LedFlashKind = keyof typeof LED_FLASH;

/** Append the coach hint when the secret is still locked. */
export function menuLedWithCoachHint(base: string, hint: boolean, hintText: string): string {
  if (!hint) return base;
  return `${base} · ${hintText}`;
}

/** Convenience from loaded storage records. */
export function menuLedFromRecords(
  records: RecordsByMode,
  modeId: string,
  roster: readonly RosterPlayer[],
): string {
  return menuLedText(summarizeDeviceRecords(records, modeId), roster);
}

export function menuRecordFromRecords(
  records: RecordsByMode,
  modeId: string,
  roster: readonly RosterPlayer[],
): string {
  return menuRecordLine(summarizeDeviceRecords(records, modeId), roster);
}

/** Expose PlayerRecord for tests that build summaries by hand. */
export type { PlayerRecord };
