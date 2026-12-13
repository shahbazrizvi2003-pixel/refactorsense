import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { p02ContainsInLoop } from '../../src/rules/p02-contains-in-loop';

async function check(source: string) {
  const tree = await parseJava(source);
  return p02ContainsInLoop.check(tree, source, {});
}

describe('RS-P02 per-method scoping (regression)', () => {
  it('does not flag a Set named like a List in another method', async () => {
    const source = `
      import java.util.*;
      class T {
        void a() { List<String> items = new ArrayList<>(); for (int i = 0; i < 3; i++) { items.contains("x"); } }
        void b() { Set<String> items = new HashSet<>(); for (int i = 0; i < 3; i++) { items.contains("x"); } }
      }`;
    const findings = await check(source);
    // Only the List in method a is a finding; method b's Set is O(1).
    expect(findings.length).toBe(1);
    expect(findings[0].line).toBe(4);
  });

  it('does not let a Set local shadow a List field', async () => {
    const source = `
      import java.util.*;
      class T {
        List<String> items = new ArrayList<>();
        void a() { for (int i = 0; i < 3; i++) { items.contains("x"); } }
        void b() { Set<String> items = new HashSet<>(); for (int i = 0; i < 3; i++) { items.contains("x"); } }
      }`;
    const findings = await check(source);
    expect(findings.length).toBe(1);
    expect(findings[0].line).toBe(5);
  });

  it('checks methods in a nested class with their own fields', async () => {
    const source = `
      import java.util.*;
      class Outer {
        class Inner {
          List<String> items = new ArrayList<>();
          void m() { for (int i = 0; i < 3; i++) { items.contains("x"); } }
        }
      }`;
    const findings = await check(source);
    expect(findings.length).toBe(1);
    expect(findings[0].line).toBe(6);
  });

  it('still flags a List field used in a loop', async () => {
    const source = `
      import java.util.*;
      class T {
        List<String> items = new ArrayList<>();
        void m() { for (int i = 0; i < 3; i++) { items.contains("x"); } }
      }`;
    const findings = await check(source);
    expect(findings.length).toBe(1);
  });
});
