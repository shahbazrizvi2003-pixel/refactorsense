import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { pyQ02FunctionLength } from '../../src/rules/python/py-q02-function-length';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string, options = {}) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree   = await parsePython(source);
  return pyQ02FunctionLength.check(tree, source, options);
}

describe('PY-Q02 function length', () => {
  it('flags functions longer than 30 lines with the real line count', async () => {
    const findings = await check('py-q02-bad.py');
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('PY-Q02');
    expect(findings[0].message).toMatch(/33/);
  });

  it('passes short functions', async () => {
    expect(await check('py-q02-good.py')).toEqual([]);
  });

  it('exactly 30 body lines pass, 31 fail (off-by-one regression)', async () => {
    for (const [n, expected] of [[30, 0], [31, 1]] as const) {
      const body = Array.from({ length: n }, (_, i) => `    x = ${i}`).join('\n');
      const source = `def f():\n${body}\n`;
      const tree = await parsePython(source);
      const findings = pyQ02FunctionLength.check(tree, source, {});
      expect(findings.length, `${n} lines`).toBe(expected);
      if (expected) expect(findings[0].message).toMatch(/31 lines/);
    }
  });

  it('respects custom maxFunctionLines', async () => {
    // calculate_total has a 1-line body; calculate_average has 3.
    const findings = await check('py-q02-good.py', { maxFunctionLines: 1 });
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('PY-Q02');
    expect(findings[0].line).toBe(6);
  });
});
