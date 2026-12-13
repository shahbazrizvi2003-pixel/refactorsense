import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { pyQ05MagicNumbers } from '../../src/rules/python/py-q05-magic-numbers';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree   = await parsePython(source);
  return pyQ05MagicNumbers.check(tree, source, {});
}

describe('PY-Q05 magic numbers', () => {
  it('flags numeric literals outside constants', async () => {
    const findings = await check('py-q05-bad.py');
    expect(findings.length).toBe(4); // 90, 50, 30, 5
    expect(findings.map(f => f.ruleId)).toEqual(['PY-Q05', 'PY-Q05', 'PY-Q05', 'PY-Q05']);
    expect(findings.map(f => f.line)).toEqual([4, 6, 8, 9]);
  });

  it('passes when constants are used', async () => {
    expect(await check('py-q05-good.py')).toEqual([]);
  });

  it('flags 2 like Java (only 0, 1 and -1 are allowed)', async () => {
    const source = 'def f():\n    return 2\n';
    const tree = await parsePython(source);
    const findings = pyQ05MagicNumbers.check(tree, source, {});
    expect(findings.map(f => f.message)).toEqual([
      'Magic number: 2 — assign it to a named constant',
    ]);
  });

  it('treats class-level ALL_CAPS assignments as constants', async () => {
    const source =
      'class C:\n' +
      '    LIMIT = 500\n' +
      '    def f(self):\n' +
      '        return 3\n';
    const tree = await parsePython(source);
    const findings = pyQ05MagicNumbers.check(tree, source, {});
    // 500 is a class constant; 3 inside the function is still a magic number.
    expect(findings.map(f => f.line)).toEqual([4]);
  });
});
