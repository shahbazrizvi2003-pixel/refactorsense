import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { pyQ04UnusedImports } from '../../src/rules/python/py-q04-unused-imports';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree   = await parsePython(source);
  return pyQ04UnusedImports.check(tree, source, {});
}

describe('PY-Q04 unused imports', () => {
  it('flags imported names that are never used', async () => {
    const findings = await check('py-q04-bad.py');
    expect(findings.length).toBeGreaterThanOrEqual(3); // sys, json, re
    for (const f of findings) expect(f.ruleId).toBe('PY-Q04');
  });

  it('passes when all imports are used', async () => {
    expect(await check('py-q04-good.py')).toEqual([]);
  });
});
