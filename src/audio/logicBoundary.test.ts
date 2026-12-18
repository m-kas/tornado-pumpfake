import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out.push(...listTsFiles(path));
    else if (name.endsWith('.ts')) out.push(path);
  }
  return out;
}

describe('logic / audio boundary', () => {
  it('keeps src/logic free of src/audio imports', () => {
    const root = join(process.cwd(), 'src/logic');
    const offenders: string[] = [];
    for (const file of listTsFiles(root)) {
      const text = readFileSync(file, 'utf8');
      if (/from\s+['"][^'"]*audio\//.test(text) || /from\s+['"]\.\.\/audio/.test(text)) {
        offenders.push(file);
      }
    }
    expect(offenders).toEqual([]);
  });
});
