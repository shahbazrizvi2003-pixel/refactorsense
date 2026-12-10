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
    // line 6: result = result + "x"   line 11: other += "y"
    expect(lines).toContain(6);
    expect(lines).toContain(11);
  });

  it('passes clean code using StringBuilder', async () => {
    const findings = await check('p01-good.java');
    expect(findings).toEqual([]);
  });

  it('1.8 n += "abc".length() must NOT flag — LHS is int, not String', async () => {
    const source = `class T {
  void m() {
    int n = 0;
    for (int i = 0; i < 10; i++) {
      n += "abc".length(); // int += method result — must NOT flag
      n += "x".length();   // same — must NOT flag
    }
  }
}`;
    const tree = await parseJava(source);
    const findings = p01StringConcatLoop.check(tree, source, {});
    expect(findings).toEqual([]);
  });

  it('1.8 real String concatenation is still flagged', async () => {
    const source = `class T {
  void m() {
    String s = "";
    for (int i = 0; i < 10; i++) {
      s += "abc".length(); // String += — must flag
    }
  }
}`;
    const tree = await parseJava(source);
    const findings = p01StringConcatLoop.check(tree, source, {});
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('RS-P01');
  });
});
