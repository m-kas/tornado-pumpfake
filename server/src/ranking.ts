/** Ranking reads and best-row maintenance. */

import { lastSevenDays, warsawDay } from './day';

export type RankingMode = 'classic' | 'coach';
export type RankingPeriod = 'day' | '7d' | 'all';

export type RankingRow = {
  rank: number;
  nick: string;
  playerNr: number;
  score: number;
  level: number;
};

export type RankingResponse = {
  from: string | null;
  to: string | null;
  rows: RankingRow[];
};

type BestRow = {
  nick: string;
  player_nr: number;
  score: number;
  level: number;
  created_at: number;
};

export function isMode(value: unknown): value is RankingMode {
  return value === 'classic' || value === 'coach';
}

export function isPeriod(value: unknown): value is RankingPeriod {
  return value === 'day' || value === '7d' || value === 'all';
}

function rankRows(rows: BestRow[]): RankingRow[] {
  return rows.map((row, index) => ({
    rank: index + 1,
    nick: row.nick,
    playerNr: row.player_nr,
    score: row.score,
    level: row.level,
  }));
}

async function topAllOrDay(
  db: D1Database,
  mode: RankingMode,
  period: string,
): Promise<BestRow[]> {
  const result = await db
    .prepare(
      `SELECT nick, player_nr, score, level, created_at
       FROM best
       WHERE mode = ? AND period = ?
       ORDER BY score DESC, level DESC, created_at ASC
       LIMIT 10`,
    )
    .bind(mode, period)
    .all<BestRow>();
  return result.results ?? [];
}

async function topSeven(db: D1Database, mode: RankingMode, days: string[]): Promise<BestRow[]> {
  const placeholders = days.map(() => '?').join(', ');
  const result = await db
    .prepare(
      `SELECT nick, player_nr, score, level, created_at FROM (
         SELECT nick, player_nr, score, level, created_at,
                ROW_NUMBER() OVER (
                  PARTITION BY nick
                  ORDER BY score DESC, level DESC, created_at ASC
                ) AS n
         FROM best
         WHERE mode = ? AND period IN (${placeholders})
       ) WHERE n = 1
       ORDER BY score DESC, level DESC, created_at ASC
       LIMIT 10`,
    )
    .bind(mode, ...days)
    .all<BestRow>();
  return result.results ?? [];
}

export async function readRanking(
  db: D1Database,
  mode: RankingMode,
  period: RankingPeriod,
  now: number,
): Promise<RankingResponse> {
  const today = warsawDay(now);
  if (period === 'all') {
    return { from: null, to: null, rows: rankRows(await topAllOrDay(db, mode, 'all')) };
  }
  if (period === 'day') {
    return { from: today, to: today, rows: rankRows(await topAllOrDay(db, mode, today)) };
  }
  const days = lastSevenDays(today);
  return {
    from: days[0]!,
    to: days[days.length - 1]!,
    rows: rankRows(await topSeven(db, mode, days)),
  };
}

async function nickBestAllOrDay(
  db: D1Database,
  mode: RankingMode,
  period: string,
  nick: string,
): Promise<BestRow | null> {
  return db
    .prepare(
      `SELECT nick, player_nr, score, level, created_at
       FROM best WHERE mode = ? AND period = ? AND nick = ?`,
    )
    .bind(mode, period, nick)
    .first<BestRow>();
}

async function nickBestSeven(
  db: D1Database,
  mode: RankingMode,
  days: string[],
  nick: string,
): Promise<BestRow | null> {
  const placeholders = days.map(() => '?').join(', ');
  return db
    .prepare(
      `SELECT nick, player_nr, score, level, created_at FROM best
       WHERE mode = ? AND nick = ? AND period IN (${placeholders})
       ORDER BY score DESC, level DESC, created_at ASC
       LIMIT 1`,
    )
    .bind(mode, nick, ...days)
    .first<BestRow>();
}

async function placeAmong(
  db: D1Database,
  mode: RankingMode,
  periods: string[],
  row: BestRow,
  sevenDay: boolean,
): Promise<number> {
  const placeholders = periods.map(() => '?').join(', ');
  const source = sevenDay
    ? `SELECT nick, score, level, created_at FROM (
         SELECT nick, score, level, created_at,
                ROW_NUMBER() OVER (
                  PARTITION BY nick
                  ORDER BY score DESC, level DESC, created_at ASC
                ) AS n
         FROM best
         WHERE mode = ? AND period IN (${placeholders})
       ) WHERE n = 1`
    : `SELECT nick, score, level, created_at FROM best
       WHERE mode = ? AND period IN (${placeholders})`;
  const result = await db
    .prepare(
      `SELECT COUNT(*) AS better FROM (${source}) ranked
       WHERE score > ?
          OR (score = ? AND level > ?)
          OR (score = ? AND level = ? AND created_at < ?)`,
    )
    .bind(
      mode,
      ...periods,
      row.score,
      row.score,
      row.level,
      row.score,
      row.level,
      row.created_at,
    )
    .first<{ better: number }>();
  return (result?.better ?? 0) + 1;
}

export async function ranksForNick(
  db: D1Database,
  mode: RankingMode,
  nick: string,
  now: number,
): Promise<{ rankDay: number; rank7d: number; rankAll: number }> {
  const today = warsawDay(now);
  const days = lastSevenDays(today);
  const dayBest = await nickBestAllOrDay(db, mode, today, nick);
  const weekBest = await nickBestSeven(db, mode, days, nick);
  const allBest = await nickBestAllOrDay(db, mode, 'all', nick);
  return {
    rankDay: dayBest ? await placeAmong(db, mode, [today], dayBest, false) : 0,
    rank7d: weekBest ? await placeAmong(db, mode, days, weekBest, true) : 0,
    rankAll: allBest ? await placeAmong(db, mode, ['all'], allBest, false) : 0,
  };
}

export type SavedRun = {
  ticket_id: string;
  mode: string;
  nick: string;
  score: number;
  level: number;
};

export async function findRun(db: D1Database, ticketId: string): Promise<SavedRun | null> {
  return db
    .prepare('SELECT ticket_id, mode, nick, score, level FROM runs WHERE ticket_id = ?')
    .bind(ticketId)
    .first<SavedRun>();
}
