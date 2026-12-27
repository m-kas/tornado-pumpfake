#!/usr/bin/env node
/**
 * SHA-256 of rules sources, first 12 hex chars.
 * Files: src/logic ts sources except tests, plus src/config.ts and src/data/roster.ts.
 * Sorted by path, LF line endings.
 */

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

function toPosix(path) {
  return path.split(sep).join('/');
}

function listLogicTs(dir, root, out) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      listLogicTs(path, root, out);
      continue;
    }
    if (!name.endsWith('.ts') || name.endsWith('.test.ts')) continue;
    out.push(toPosix(relative(root, path)));
  }
}

export function rulesSourcePaths(root = repoRoot) {
  const paths = [];
  listLogicTs(join(root, 'src/logic'), root, paths);
  paths.push('src/config.ts', 'src/data/roster.ts');
  paths.sort();
  return paths;
}

export function rulesHash(root = repoRoot) {
  const hash = createHash('sha256');
  for (const rel of rulesSourcePaths(root)) {
    const raw = readFileSync(join(root, rel), 'utf8');
    hash.update(raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n'));
  }
  return hash.digest('hex').slice(0, 12);
}

const invokedDirectly =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  process.stdout.write(`${rulesHash()}\n`);
}
