/**
 * Task 1.6 — RS-P01 and RS-P03 must scope variable names per method.
 * A String `t` in method A and an int `t` in method B must NOT cross-contaminate.
 */
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { p01StringConcatLoop } from '../../src/rules/p01-string-concat-loop';
import { p03AutoboxingLoop } from '../../src/rules/p03-autoboxing-loop';

async function checkP01(source: string) {
  const tree = await parseJava(source);
  return p01StringConcatLoop.check(tree, source, {});
}

async function checkP03(source: string) {
  const tree = await parseJava(source);
  return p03AutoboxingLoop.check(tree, source, {});
}

describe('RS-P01 per-method scoping (task 1.6)', () => {
  it('same name different types in two methods — must not cross-contaminate', async () => {
    // `t` is String in methodA, int in methodB
    // methodB has numeric += which must NOT trigger P01
    const findings = await checkP01(`
class T {
  void methodA() {
    String t = "";
    for (int i = 0; i < 10; i++) {
      t = t + "x"; // P01 — String concat in loop
    }
  }
  void methodB() {
    int t = 0;
    for (int i = 0; i < 10; i++) {
      t += i; // must NOT flag — t is int here, not String
    }
  }
}`);
    // Only methodA should produce a finding
    expect(findings.length).toBe(1);
    expect(findings[0].line).toBeGreaterThanOrEqual(6); // methodA's loop
  });

  it('String parameter is recognised as a string variable', async () => {
    const findings = await checkP01(`
class T {
  void m(String s) {
    for (int i = 0; i < 10; i++) {
      s = s + "x"; // P01 — s is a String param
    }
  }
}`);
    expect(findings.length).toBe(1);
  });

  it('int parameter with same name as String field must not flag in loop', async () => {
    const findings = await checkP01(`
class T {
  String name = "";
  void m(int name) {
    for (int i = 0; i < 10; i++) {
      name += i; // numeric += — must NOT flag P01
    }
  }
}`);
    expect(findings).toEqual([]);
  });
});

describe('RS-P03 per-method scoping (task 1.6)', () => {
  it('same name different types in two methods — must not cross-contaminate', async () => {
    // `c` is Integer in methodA, int in methodB
    const findings = await checkP03(`
class T {
  void methodA() {
    Integer c = 0;
    for (int i = 0; i < 5; i++) {
      c = c + i; // P03 — Integer updated in loop
    }
  }
  void methodB() {
    int c = 0;
    for (int i = 0; i < 5; i++) {
      c += i; // must NOT flag — c is int here
    }
  }
}`);
    // Only methodA should produce a finding
    expect(findings.length).toBe(1);
    expect(findings[0].line).toBeGreaterThanOrEqual(6);
  });

  it('Integer field not updated in a loop must not flag', async () => {
    const findings = await checkP03(`
class T {
  Integer total = 0;
  void m() {
    for (int i = 0; i < 5; i++) {
      System.out.println(i); // total not touched in loop
    }
    total = 42; // updated outside loop — must NOT flag
  }
}`);
    expect(findings).toEqual([]);
  });
});
