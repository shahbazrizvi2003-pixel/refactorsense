import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { p02ContainsInLoop } from '../../src/rules/p02-contains-in-loop';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree = await parseJava(source);
  return p02ContainsInLoop.check(tree, source, {});
}

describe('RS-P02 contains() in a loop', () => {
  it('flags .contains() call inside a loop', async () => {
    const findings = await check('p02-bad.java');
    expect(findings.length).toBeGreaterThanOrEqual(1);
    for (const f of findings) {
      expect(f.ruleId).toBe('RS-P02');
      expect(f.line).toBeGreaterThan(0);
    }
  });

  it('passes clean code', async () => {
    const findings = await check('p02-good.java');
    expect(findings).toEqual([]);
  });
});
