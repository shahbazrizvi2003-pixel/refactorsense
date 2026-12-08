import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { q05MagicNumbers } from '../../src/rules/q05-magic-numbers';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree = await parseJava(source);
  return q05MagicNumbers.check(tree, source, {});
}

describe('RS-Q05 magic numbers', () => {
  it('flags numeric literals outside constants', async () => {
    const findings = await check('q05-bad.java');
    expect(findings.length).toBeGreaterThanOrEqual(4); // 42, 0.15, 3, 100
    for (const f of findings) {
      expect(f.ruleId).toBe('RS-Q05');
      expect(f.line).toBeGreaterThan(0);
    }
  });

  it('allows 0, 1, -1 anywhere', async () => {
    const findings = await check('q05-good.java');
    expect(findings).toEqual([]);
  });

  it('does not flag numbers inside static final declarations', async () => {
    const source = `
      public class T {
        private static final int MAX = 100;
        private static final double RATE = 0.15;
      }`;
    const tree = await parseJava(source);
    const findings = q05MagicNumbers.check(tree, source, {});
    expect(findings).toEqual([]);
  });
});
