import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { p03AutoboxingLoop } from '../../src/rules/p03-autoboxing-loop';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree = await parseJava(source);
  return p03AutoboxingLoop.check(tree, source, {});
}

describe('RS-P03 autoboxing in a loop', () => {
  it('flags wrapper type variables updated inside a loop', async () => {
    const findings = await check('p03-bad.java');
    expect(findings.length).toBeGreaterThanOrEqual(2);
    for (const f of findings) {
      expect(f.ruleId).toBe('RS-P03');
      expect(f.line).toBeGreaterThan(0);
    }
  });

  it('passes primitive types in a loop', async () => {
    const findings = await check('p03-good.java');
    expect(findings).toEqual([]);
  });
});
