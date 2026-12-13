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

  it('treats an else-if chain as the same nesting level', async () => {
    const source = `
      class T {
        void m(int a) {
          if (a == 1) { a++; }
          else if (a == 2) { a++; }
          else if (a == 3) { a++; }
          else if (a == 4) { a++; }
          else { a++; }
        }
      }`;
    const tree = await parseJava(source);
    const findings = q01NestingDepth.check(tree, source, { maxNestingDepth: 1 });
    expect(findings).toEqual([]);
  });

  it('counts a nested if inside an else-if branch normally', async () => {
    const source = `
      class T {
        void m(int a) {
          if (a == 1) {
            for (int i = 0; i < 2; i++) {
              if (a == 2) { a++; }
              else if (a == 3) { a++; }
            }
          }
        }
      }`;
    const tree = await parseJava(source);
    const findings = q01NestingDepth.check(tree, source, { maxNestingDepth: 2 });
    // if(1) -> for(2) -> if(3) is over the limit; the else-if is also depth 3.
    expect(findings.length).toBe(2);
    for (const f of findings) expect(f.ruleId).toBe('RS-Q01');
  });

  it('resets depth inside a method declared in an anonymous class', async () => {
    const source = `
      class T {
        void m() {
          for (int i = 0; i < 2; i++) {
            Runnable r = new Runnable() {
              public void run() {
                if (true) { System.out.println(1); }
              }
            };
            r.run();
          }
        }
      }`;
    const tree = await parseJava(source);
    const findings = q01NestingDepth.check(tree, source, { maxNestingDepth: 2 });
    // Relative to run(), the if is depth 1, not 3.
    expect(findings).toEqual([]);
  });
});
