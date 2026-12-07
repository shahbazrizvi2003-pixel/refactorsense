import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { p01StringConcatLoop } from '../../src/rules/p01-string-concat-loop';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree = await parseJava(source);
  return p01StringConcatLoop.check(tree, source, {});
}

describe('RS-P01 string concatenation in a loop', () => {
  it('flags + and += on a String inside a for and while loop', async () => {
    const findings = await check('p01-bad.java');
    expect(findings.length).toBeGreaterThanOrEqual(2);
    for (const f of findings) {
      expect(f.ruleId).toBe('RS-P01');
      expect(f.line).toBeGreaterThan(0);
      expect(f.message.length).toBeGreaterThan(0);
    }
  });

  it('reports line numbers pointing inside the loop body', async () => {
    const findings = await check('p01-bad.java');
    const lines = findings.map(f => f.line);
    // line 5: result = result + "x"   line 10: other += "y"
    expect(lines).toContain(5);
    expect(lines).toContain(10);
  });

  it('passes clean code using StringBuilder', async () => {
    const findings = await check('p01-good.java');
    expect(findings).toEqual([]);
  });
});
