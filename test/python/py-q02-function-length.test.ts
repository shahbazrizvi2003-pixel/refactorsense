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
  it('flags functions longer than 30 lines', async () => {
    const findings = await check('py-q02-bad.py');
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('PY-Q02');
    expect(findings[0].message).toMatch(/31/);
  });

  it('passes short functions', async () => {
    expect(await check('py-q02-good.py')).toEqual([]);
  });

  it('respects custom maxFunctionLines', async () => {
    const findings = await check('py-q02-good.py', { maxFunctionLines: 0 });
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('PY-Q02');
    expect(findings[0].line).toBe(6);
  });
});
