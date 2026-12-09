import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { pyP01StringConcatLoop } from '../../src/rules/python/py-p01-string-concat-loop';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree   = await parsePython(source);
  return pyP01StringConcatLoop.check(tree, source, {});
}

describe('PY-P01 string concatenation in a loop', () => {
  it('flags string + and += inside loops', async () => {
    const findings = await check('py-p01-bad.py');
    expect(findings.length).toBeGreaterThanOrEqual(2);
    for (const f of findings) {
      expect(f.ruleId).toBe('PY-P01');
      expect(f.line).toBeGreaterThan(0);
    }
  });

  it('passes code that uses list and join', async () => {
    const findings = await check('py-p01-good.py');
    expect(findings).toEqual([]);
  });
});
