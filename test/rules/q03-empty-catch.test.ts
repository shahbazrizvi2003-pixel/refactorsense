import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { q03EmptyCatch } from '../../src/rules/q03-empty-catch';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree = await parseJava(source);
  return q03EmptyCatch.check(tree, source, {});
}

describe('RS-Q03 empty catch block', () => {
  it('flags every empty catch block', async () => {
    const findings = await check('q03-bad.java');
    expect(findings.length).toBe(2);
    expect(findings.map(f => f.ruleId)).toEqual(['RS-Q03', 'RS-Q03']);
    expect(findings.map(f => f.line)).toEqual([5, 12]);
  });

  it('reports correct line numbers for the catch clauses', async () => {
    const findings = await check('q03-bad.java');
    const lines = findings.map(f => f.line);
    expect(lines).toContain(5);  // catch (NumberFormatException e)
    expect(lines).toContain(12); // catch (NullPointerException e)
  });

  it('passes catch blocks that have statements', async () => {
    const findings = await check('q03-good.java');
    expect(findings).toEqual([]);
  });
});
