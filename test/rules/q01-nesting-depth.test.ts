import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { q01NestingDepth } from '../../src/rules/q01-nesting-depth';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string, options = {}) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree = await parseJava(source);
  return q01NestingDepth.check(tree, source, options);
}

describe('RS-Q01 nesting depth', () => {
  it('flags nesting deeper than 3', async () => {
    const findings = await check('q01-bad.java');
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('RS-Q01');
    expect(findings[0].line).toBe(6);
  });

  it('passes nesting at or below 3', async () => {
    const findings = await check('q01-good.java');
    expect(findings).toEqual([]);
  });

  it('respects custom maxNestingDepth option', async () => {
    const findings = await check('q01-good.java', { maxNestingDepth: 1 });
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('RS-Q01');
    expect(findings[0].line).toBe(4);
  });
});
