import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { pyQ01NestingDepth } from '../../src/rules/python/py-q01-nesting-depth';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string, options = {}) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree   = await parsePython(source);
  return pyQ01NestingDepth.check(tree, source, options);
}

describe('PY-Q01 nesting depth', () => {
  it('flags nesting deeper than 3', async () => {
    const findings = await check('py-q01-bad.py');
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('PY-Q01');
    expect(findings[0].line).toBe(7);
  });

  it('passes nesting at or below 3', async () => {
    expect(await check('py-q01-good.py')).toEqual([]);
  });

  it('respects custom maxNestingDepth', async () => {
    const findings = await check('py-q01-good.py', { maxNestingDepth: 1 });
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('PY-Q01');
    expect(findings[0].line).toBe(5);
  });
});
