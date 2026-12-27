import worker from '../src/index';
import type { Env } from '../src/env';
import { signTicket, type Ticket } from '../src/ticket';
import { env } from './setup';

let ipSeq = 1;

export function nextIp(): string {
  ipSeq += 1;
  return `203.0.113.${ipSeq % 250}`;
}

export async function call(
  path: string,
  init: RequestInit & { ip?: string; origin?: string; env?: Env } = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.ip) headers.set('CF-Connecting-IP', init.ip);
  if (init.origin) headers.set('Origin', init.origin);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const request = new Request(`https://ranking.test${path}`, { ...init, headers });
  return worker.fetch(request, init.env ?? env);
}

export async function issueSignedTicket(seed: number, iat: number, rules = 'dev'): Promise<Ticket> {
  const id = crypto.randomUUID();
  const sig = await signTicket(env.TICKET_SECRET, id, seed, iat, rules);
  return { id, seed, iat, rules, sig };
}

export async function postJson(
  path: string,
  body: unknown,
  ip = nextIp(),
): Promise<Response> {
  return call(path, { method: 'POST', body: JSON.stringify(body), ip });
}

export async function errorCode(response: Response): Promise<string> {
  const body = (await response.json()) as { error?: string };
  return body.error ?? '';
}
