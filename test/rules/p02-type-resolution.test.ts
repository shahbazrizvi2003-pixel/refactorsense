import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { p02ContainsInLoop } from '../../src/rules/p02-contains-in-loop';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree   = await parseJava(source);
  return p02ContainsInLoop.check(tree, source, {});
}

async function checkSource(source: string) {
  const tree = await parseJava(source);
  return p02ContainsInLoop.check(tree, source, {});
}

describe('RS-P02 type-aware contains() detection (task 1.5)', () => {

  // ── must flag ────────────────────────────────────────────────────
  it('flags List, ArrayList, LinkedList, Vector locals and params', async () => {
    const all = await check('p02-type-resolution.java');
    // Every finding must be RS-P02
    for (const f of all) expect(f.ruleId).toBe('RS-P02');
    // The 6 "must flag" methods should each produce at least one finding
    expect(all.length).toBeGreaterThanOrEqual(6);
  });

  it('does not flag Set in a loop', async () => {
    const all = await check('p02-type-resolution.java');
    // noFlagSet is around line 76 — ensure no finding there
    const bad = all.filter(f => f.line >= 76 && f.line <= 90);
    expect(bad).toEqual([]);
  });

  it('does not flag String.contains() in a loop', async () => {
    const findings = await checkSource(`
import java.util.List;
import java.util.ArrayList;
class T {
  void m() {
    String sentence = "hello";
    List<String> words = new ArrayList<>();
    for (String w : words) {
      if (sentence.contains(w)) {}
    }
  }
}`);
    expect(findings).toEqual([]);
  });

  it('does not flag Collection.contains() in a loop (D2 — false negative preferred)', async () => {
    const findings = await checkSource(`
import java.util.Collection;
import java.util.ArrayList;
import java.util.List;
class T {
  void m() {
    Collection<String> col = new ArrayList<>();
    List<String> names = new ArrayList<>();
    for (String s : names) {
      if (col.contains(s)) {}
    }
  }
}`);
    expect(findings).toEqual([]);
  });

  it('does not flag method-call result.contains() (D3)', async () => {
    const findings = await checkSource(`
import java.util.List;
import java.util.ArrayList;
class T {
  void m() {
    List<String> names = new ArrayList<>();
    for (String s : names) {
      if (getItems().contains(s)) {}
    }
  }
  List<String> getItems() { return new ArrayList<>(); }
}`);
    expect(findings).toEqual([]);
  });

  it('does not flag unknown / undeclared receiver', async () => {
    const findings = await checkSource(`
import java.util.List;
import java.util.ArrayList;
class T {
  void m() {
    List<String> names = new ArrayList<>();
    for (String s : names) {
      if (mystery.contains(s)) {}
    }
  }
}`);
    expect(findings).toEqual([]);
  });

  it('flags ArrayList in enhanced-for loop', async () => {
    const findings = await checkSource(`
import java.util.ArrayList;
class T {
  void m() {
    ArrayList<String> items = new ArrayList<>();
    ArrayList<String> search = new ArrayList<>();
    for (String s : items) {
      if (search.contains(s)) {}
    }
  }
}`);
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('RS-P02');
  });

  it('flags List in while loop', async () => {
    const findings = await checkSource(`
import java.util.List;
import java.util.ArrayList;
import java.util.LinkedList;
class T {
  void m() {
    LinkedList<String> q = new LinkedList<>();
    List<String> seen = new ArrayList<>();
    while (!q.isEmpty()) {
      if (seen.contains(q.peek())) {}
    }
  }
}`);
    expect(findings.length).toBe(1);
  });

  it('flags Vector in do-while loop', async () => {
    const findings = await checkSource(`
import java.util.Vector;
class T {
  void m() {
    Vector<String> v = new Vector<>();
    Vector<String> done = new Vector<>();
    int i = 0;
    do {
      if (done.contains(v.get(i))) {}
      i++;
    } while (i < v.size());
  }
}`);
    expect(findings.length).toBe(1);
  });
});
