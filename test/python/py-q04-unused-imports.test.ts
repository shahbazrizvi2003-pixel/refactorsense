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
    expect(findings.length).toBe(3); // sys, json, re
    expect(findings.map(f => f.ruleId)).toEqual(['PY-Q04', 'PY-Q04', 'PY-Q04']);
    expect(findings.map(f => f.line)).toEqual([4, 5, 6]);
  });

  it('passes when all imports are used', async () => {
    expect(await check('py-q04-good.py')).toEqual([]);
  });

  it('tracks every name in a multi-name from-import', async () => {
    const source = 'from os import path, getcwd\n';
    const tree = await parsePython(source);
    const findings = pyQ04UnusedImports.check(tree, source, {});
    expect(findings.map(f => f.message)).toEqual([
      "Unused import: 'path'",
      "Unused import: 'getcwd'",
    ]);
  });

  it('tracks aliased imports (import x as y)', async () => {
    const source = 'import numpy as np\n';
    const tree = await parsePython(source);
    const findings = pyQ04UnusedImports.check(tree, source, {});
    expect(findings.map(f => f.message)).toEqual(["Unused import: 'np'"]);
  });

  it('tracks aliased from-imports and wildcard imports', async () => {
    const source = 'from os import path as p, sep\nfrom os.path import *\n';
    const tree = await parsePython(source);
    const findings = pyQ04UnusedImports.check(tree, source, {});
    expect(findings.map(f => f.message)).toEqual([
      "Unused import: 'p'",
      "Unused import: 'sep'",
    ]);
  });

  it('passes when aliases are used', async () => {
    const source = 'import numpy as np\nfrom os import path as p\nprint(np, p)\n';
    const tree = await parsePython(source);
    expect(pyQ04UnusedImports.check(tree, source, {})).toEqual([]);
  });
});
