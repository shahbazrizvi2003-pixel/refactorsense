import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { q04UnusedImports } from '../../src/rules/q04-unused-imports';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree = await parseJava(source);
  return q04UnusedImports.check(tree, source, {});
}

describe('RS-Q04 unused imports', () => {
  it('flags imported names that are never used', async () => {
    const findings = await check('q04-bad.java');
    expect(findings.length).toBe(2); // ArrayList, IOException
    expect(findings.map(f => f.ruleId)).toEqual(['RS-Q04', 'RS-Q04']);
    expect(findings.map(f => f.line)).toEqual([2, 3]);
  });

  it('passes when all imports are used', async () => {
    const findings = await check('q04-good.java');
    expect(findings).toEqual([]);
  });

  it('1.4 wildcard import that is used is not flagged', async () => {
    const source = `import java.util.*;
class T {
  public static void main(String[] args) {
    Set<String> s = new HashSet<>();
  }
}`;
    const tree = await parseJava(source);
    const findings = q04UnusedImports.check(tree, source, {});
    expect(findings).toEqual([]);
  });

  it('1.4 wildcard import that is unused is not flagged (prefer false negative)', async () => {
    const source = `import java.util.*;
class T {
  public static void main(String[] args) {}
}`;
    const tree = await parseJava(source);
    const findings = q04UnusedImports.check(tree, source, {});
    expect(findings).toEqual([]);
  });

  it('1.4 import static wildcard is not flagged', async () => {
    const source = `import static java.lang.Math.*;
class T {
  double x = PI;
}`;
    const tree = await parseJava(source);
    const findings = q04UnusedImports.check(tree, source, {});
    expect(findings).toEqual([]);
  });
});
