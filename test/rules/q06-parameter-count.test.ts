import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { q06ParameterCount } from '../../src/rules/q06-parameter-count';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string, options = {}) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree = await parseJava(source);
  return q06ParameterCount.check(tree, source, options);
}

describe('RS-Q06 parameter count', () => {
  it('flags methods with more than 4 parameters (default threshold)', async () => {
    const findings = await check('q06-bad.java');
    expect(findings.length).toBe(2);
    expect(findings.map(f => f.ruleId)).toEqual(['RS-Q06', 'RS-Q06']);
    expect(findings.map(f => f.line)).toEqual([3, 8]);
  });

  it('reports line numbers for the offending methods', async () => {
    const findings = await check('q06-bad.java');
    const lines = findings.map(f => f.line);
    expect(lines).toContain(3);  // add(a,b,c,d,e)
    expect(lines).toContain(8);  // configure(...)
  });

  it('passes methods at or below the threshold', async () => {
    const findings = await check('q06-good.java');
    expect(findings).toEqual([]);
  });

  it('respects a custom maxParameters option', async () => {
    // With max=2, the 4-param method in good file should also fail
    const findings = await check('q06-good.java', { maxParameters: 2 });
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('RS-Q06');
    expect(findings[0].line).toBe(3);
  });
});
