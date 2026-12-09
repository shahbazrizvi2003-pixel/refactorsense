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
    expect(findings.length).toBeGreaterThanOrEqual(4); // 90, 50, 30, 5
    for (const f of findings) expect(f.ruleId).toBe('PY-Q05');
  });

  it('passes when constants are used', async () => {
    expect(await check('py-q05-good.py')).toEqual([]);
  });
});
