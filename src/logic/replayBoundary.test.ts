import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const FORBIDDEN =
  /from\s+['"]phaser['"]|\bwindow\b|\bdocument\b|\blocalStorage\b|\bDate\b|\bMath\.random\b/;

function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

function resolveImport(fromFile: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null;
  const base = resolve(dirname(fromFile), spec);
  const candidates = [base, `${base}.ts`, join(base, 'index.ts')];
  for (const path of candidates) {
    try {
      if (statSync(path).isFile()) return path;
    } catch {
      // try next
    }
  }
  return null;
}

function collectImports(entry: string): string[] {
  const seen = new Set<string>();
  const stack = [entry];
  while (stack.length > 0) {
    const file = stack.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const text = readFileSync(file, 'utf8');
    const re = /from\s+['"]([^'"]+)['"]/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(text))) {
      const resolved = resolveImport(file, match[1]!);
      if (resolved) stack.push(resolved);
    }
  }
  return [...seen];
}

describe('replay import boundary', () => {
  it('keeps replay.ts and its imports free of browser and nondeterministic APIs', () => {
    const entry = join(process.cwd(), 'src/logic/replay.ts');
    const files = collectImports(entry);
    expect(files.some((file) => file.endsWith('replay.ts'))).toBe(true);
    const offenders: string[] = [];
    for (const file of files) {
      const text = stripComments(readFileSync(file, 'utf8'));
      if (FORBIDDEN.test(text)) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });

  it('does not import Phaser from src/logic', () => {
    const root = join(process.cwd(), 'src/logic');
    const walk = (dir: string): string[] => {
      const out: string[] = [];
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) out.push(...walk(path));
        else if (name.endsWith('.ts')) out.push(path);
      }
      return out;
    };
    for (const file of walk(root)) {
      expect(readFileSync(file, 'utf8')).not.toMatch(/from\s+['"]phaser['"]/);
    }
  });
});
