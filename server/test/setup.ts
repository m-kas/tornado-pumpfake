import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPlatformProxy } from 'wrangler';
import type { Env } from '../src/env';

const here = dirname(fileURLToPath(import.meta.url));
const serverRoot = resolve(here, '..');

export let env: Env;
export let disposeProxy: () => Promise<void>;

function loadDevSecret(): void {
  try {
    const text = readFileSync(resolve(serverRoot, '.dev.vars'), 'utf8');
    for (const line of text.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      const value = trimmed.slice(eq + 1).trim();
      if (key === 'TICKET_SECRET' && !process.env.TICKET_SECRET) {
        process.env.TICKET_SECRET = value;
      }
    }
  } catch {
    // Tests fail later with a clear missing-secret error.
  }
}

async function applyMigration(db: D1Database): Promise<void> {
  const sql = readFileSync(resolve(serverRoot, 'migrations/0001_init.sql'), 'utf8');
  const statements = sql
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  for (const statement of statements) {
    await db.prepare(statement).run();
  }
}

export async function resetDb(): Promise<void> {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM runs'),
    env.DB.prepare('DELETE FROM best'),
    env.DB.prepare('DELETE FROM blocked_nicks'),
  ]);
}

loadDevSecret();

const proxy = await getPlatformProxy<Env>({
  configPath: resolve(serverRoot, 'wrangler.jsonc'),
  persist: false,
  remoteBindings: false,
});

env = proxy.env;
env.TICKET_SECRET = process.env.TICKET_SECRET || env.TICKET_SECRET;
if (!env.TICKET_SECRET) {
  throw new Error('TICKET_SECRET missing. Copy server/.dev.vars.example to server/.dev.vars.');
}

await applyMigration(env.DB);
disposeProxy = proxy.dispose;
