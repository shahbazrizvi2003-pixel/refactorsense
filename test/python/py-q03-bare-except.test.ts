import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { pyQ03BareExcept } from '../../src/rules/python/py-q03-bare-except';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree   = await parsePython(source);
  return pyQ03BareExcept.check(tree, source, {});
}

describe('PY-Q03 bare except', () => {
  it('flags bare except clauses', async () => {
    const findings = await check('py-q03-bad.py');
    expect(findings.length).toBe(2);
    for (const f of findings) expect(f.ruleId).toBe('PY-Q03');
  });

  it('passes specific exception types', async () => {
    expect(await check('py-q03-good.py')).toEqual([]);
  });
});
