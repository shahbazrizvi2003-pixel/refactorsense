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
    expect(findings.length).toBe(4); // 42, 0.15, 3, 100
    expect(findings.map(f => f.ruleId)).toEqual(['RS-Q05', 'RS-Q05', 'RS-Q05', 'RS-Q05']);
    expect(findings.map(f => f.line)).toEqual([3, 4, 5, 6]);
  });

  it('allows 0, 1, -1 anywhere', async () => {
    const findings = await check('q05-good.java');
    expect(findings).toEqual([]);
  });

  it('allows 0L, 1L, -1L, 0.0, 1.0 — they are just zero and one', async () => {
    const source = `public class T {
      public static void main(String[] args) {
        long a = 0L;
        long b = 1L;
        long c = -1L;
        double x = 0.0;
        double y = 1.0;
        int z = 0;
        int w = 1;
      }
    }`;
    const tree = await parseJava(source);
    const findings = q05MagicNumbers.check(tree, source, {});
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

  it('does not flag interface constants (implicitly static final)', async () => {
    const source = 'interface I { int X = 500; double RATE = 0.15; }';
    const tree = await parseJava(source);
    expect(q05MagicNumbers.check(tree, source, {})).toEqual([]);
  });

  it('does not flag a final instance field used as a constant', async () => {
    const source = 'class T { private final int x = 500; }';
    const tree = await parseJava(source);
    expect(q05MagicNumbers.check(tree, source, {})).toEqual([]);
  });

  it('still flags a non-final field initialiser', async () => {
    const source = 'class T { private int x = 500; }';
    const tree = await parseJava(source);
    expect(q05MagicNumbers.check(tree, source, {}).length).toBe(1);
  });

  it('1.10 does not flag case labels (D5 — false negative preferred)', async () => {
    const source = `class T {
  void m() {
    int day = 3;
    switch (day) {
      case 1: break;
      case 2: break;
      case 3: break;
      default: break;
    }
  }
}`;
    const tree = await parseJava(source);
    const findings = q05MagicNumbers.check(tree, source, {});
    // case 1, case 2, case 3 must NOT be flagged
    // The only finding should be `day = 3` (D6 — local non-constant is flagged)
    const caseLineNumbers = [5, 6, 7]; // lines of case 1, case 2, case 3
    for (const f of findings) {
      expect(caseLineNumbers, `line ${f.line} should not be flagged (case label)`).not.toContain(f.line);
    }
    // day = 3 on line 3 IS flagged
    expect(findings.some(f => f.line === 3)).toBe(true);
  });
});
