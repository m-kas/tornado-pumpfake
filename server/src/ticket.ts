/** Signed match tickets. Seed comes from the server, never from the client. */

export type Ticket = {
  id: string;
  seed: number;
  iat: number;
  rules: string;
  sig: string;
};

const encoder = new TextEncoder();

function payload(id: string, seed: number, iat: number, rules: string): string {
  return `v1|${id}|${seed}|${iat}|${rules}`;
}

function toBase64Url(bytes: ArrayBuffer): string {
  const view = new Uint8Array(bytes);
  let binary = '';
  for (const byte of view) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function fromBase64Url(text: string): Uint8Array | null {
  try {
    if (!/^[A-Za-z0-9_-]+$/.test(text)) return null;
    const padded = text.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (text.length % 4)) % 4);
    const binary = atob(padded);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function signTicket(
  secret: string,
  id: string,
  seed: number,
  iat: number,
  rules: string,
): Promise<string> {
  const key = await hmacKey(secret);
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payload(id, seed, iat, rules)));
  return toBase64Url(sig);
}

export async function verifyTicket(secret: string, ticket: Ticket): Promise<boolean> {
  const sig = fromBase64Url(ticket.sig);
  if (!sig) return false;
  const key = await hmacKey(secret);
  return crypto.subtle.verify(
    'HMAC',
    key,
    sig,
    encoder.encode(payload(ticket.id, ticket.seed, ticket.iat, ticket.rules)),
  );
}

export async function issueTicket(secret: string, rules: string, now: number): Promise<Ticket> {
  const id = crypto.randomUUID();
  const seedBuf = new Uint32Array(1);
  crypto.getRandomValues(seedBuf);
  const seed = seedBuf[0]!;
  const sig = await signTicket(secret, id, seed, now, rules);
  return { id, seed, iat: now, rules, sig };
}
