import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { q02MethodLength } from '../../src/rules/q02-method-length';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string, options = {}) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree = await parseJava(source);
  return q02MethodLength.check(tree, source, options);
}

describe('RS-Q02 method length', () => {
  it('flags a method body exceeding 30 lines', async () => {
    const findings = await check('q02-bad.java');
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('RS-Q02');
    expect(findings[0].line).toBe(3); // start of longMethod
  });

  it('passes methods at or below 30 lines', async () => {
    const findings = await check('q02-good.java');
    expect(findings).toEqual([]);
  });

  it('respects a custom maxMethodLines option', async () => {
    const findings = await check('q02-good.java', { maxMethodLines: 5 });
    // thirtyLines() has 30 lines — exceeds max of 5
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('RS-Q02');
    expect(findings[0].line).toBe(10);
  });
});
