import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { p01StringConcatLoop } from '../../src/rules/p01-string-concat-loop';

async function check(source: string) {
  const tree = await parseJava(source);
  return p01StringConcatLoop.check(tree, source, {});
}

describe('RS-P01 nested classes (regression)', () => {
  it('checks a method inside a nested class', async () => {
    const source = `
      class Outer {
        class Inner {
          void m() {
            String s = "";
            for (int i = 0; i < 3; i++) { s += "x"; }
          }
        }
      }`;
    const findings = await check(source);
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('RS-P01');
  });

  it('checks a local class declared inside a method', async () => {
    const source = `
      class T {
        void outer() {
          class Local {
            void m() {
              String s = "";
              for (int i = 0; i < 3; i++) { s += "x"; }
            }
          }
        }
      }`;
    const findings = await check(source);
    expect(findings.length).toBe(1);
  });

  it('does not use the outer class String field inside an inner class Set-like scope', async () => {
    const source = `
      class Outer {
        String s = "";
        class Inner {
          void m() {
            int s = 0;
            for (int i = 0; i < 3; i++) { s += 1; }
          }
        }
      }`;
    // Inner `s` is an int, shadowing the outer String field; no finding.
    expect(await check(source)).toEqual([]);
  });

  it('still checks a String field used in a loop', async () => {
    const source = `
      class T {
        String s = "";
        void m() { for (int i = 0; i < 3; i++) { s += "x"; } }
      }`;
    const findings = await check(source);
    expect(findings.length).toBe(1);
  });
});
