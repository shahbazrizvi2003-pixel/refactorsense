import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { q04UnusedImports } from '../../src/rules/q04-unused-imports';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree = await parseJava(source);
  return q04UnusedImports.check(tree, source, {});
}

describe('RS-Q04 unused imports', () => {
  it('flags imported names that are never used', async () => {
    const findings = await check('q04-bad.java');
    expect(findings.length).toBe(2); // ArrayList, IOException
    for (const f of findings) {
      expect(f.ruleId).toBe('RS-Q04');
      expect(f.line).toBeGreaterThan(0);
    }
  });

  it('passes when all imports are used', async () => {
    const findings = await check('q04-good.java');
    expect(findings).toEqual([]);
  });
});
