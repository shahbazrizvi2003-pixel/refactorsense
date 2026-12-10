import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { q07CyclomaticComplexity } from '../../src/rules/q07-cyclomatic-complexity';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string, options = {}) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree = await parseJava(source);
  return q07CyclomaticComplexity.check(tree, source, options);
}

describe('RS-Q07 cyclomatic complexity', () => {
  it('flags a method with complexity above 10', async () => {
    const findings = await check('q07-bad.java');
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('RS-Q07');
    expect(findings[0].message).toMatch(/1[1-9]|[2-9]\d/); // above 10
  });

  it('passes a method with complexity at or below 10', async () => {
    const findings = await check('q07-good.java');
    expect(findings).toEqual([]);
  });

  it('respects custom maxComplexity option', async () => {
    const findings = await check('q07-good.java', { maxComplexity: 2 });
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('RS-Q07');
    expect(findings[0].line).toBe(3);
  });
});
