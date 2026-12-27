import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { rulesHash } from '../../tools/rules-hash.mjs';
import { rulesVersion } from './rulesVersion';

function copyRulesTree(fromRoot: string, toRoot: string): void {
  mkdirSync(join(toRoot, 'src/logic'), { recursive: true });
  mkdirSync(join(toRoot, 'src/data'), { recursive: true });
  cpSync(join(fromRoot, 'src/logic'), join(toRoot, 'src/logic'), { recursive: true });
  cpSync(join(fromRoot, 'src/config.ts'), join(toRoot, 'src/config.ts'));
  cpSync(join(fromRoot, 'src/data/roster.ts'), join(toRoot, 'src/data/roster.ts'));
}

describe('rules version', () => {
  it('is dev in tests', () => {
    expect(rulesVersion()).toBe('dev');
  });

  it('changes when config.ts changes by one character and ignores test files', () => {
    const repo = process.cwd();
    const root = mkdtempSync(join(tmpdir(), 'tpf-rules-'));
    copyRulesTree(repo, root);
    const before = rulesHash(root);

    const configPath = join(root, 'src/config.ts');
    const config = readFileSync(configPath, 'utf8');
    writeFileSync(configPath, config.replace('logicStepMs: 10', 'logicStepMs: 11'));
    const afterConfig = rulesHash(root);
    expect(afterConfig).not.toBe(before);
    expect(afterConfig).toHaveLength(12);

    writeFileSync(configPath, config);
    expect(rulesHash(root)).toBe(before);

    writeFileSync(join(root, 'src/logic/dummy.test.ts'), 'export const changed = 1;\n');
    expect(rulesHash(root)).toBe(before);
  });
});
