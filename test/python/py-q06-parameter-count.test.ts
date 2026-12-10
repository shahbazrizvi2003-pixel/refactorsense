import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { pyQ06ParameterCount } from '../../src/rules/python/py-q06-parameter-count';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string, options = {}) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree   = await parsePython(source);
  return pyQ06ParameterCount.check(tree, source, options);
}

describe('PY-Q06 parameter count', () => {
  it('flags functions with more than 4 parameters', async () => {
    const findings = await check('py-q06-bad.py');
    expect(findings.length).toBe(2);
    expect(findings.map(f => f.ruleId)).toEqual(['PY-Q06', 'PY-Q06']);
    expect(findings.map(f => f.line)).toEqual([4, 8]);
  });

  it('passes functions with 4 or fewer parameters', async () => {
    expect(await check('py-q06-good.py')).toEqual([]);
  });

  it('respects custom maxParameters', async () => {
    const findings = await check('py-q06-good.py', { maxParameters: 2 });
    expect(findings.length).toBe(2);
    expect(findings.map(f => f.line)).toEqual([3, 6]);
  });
});
