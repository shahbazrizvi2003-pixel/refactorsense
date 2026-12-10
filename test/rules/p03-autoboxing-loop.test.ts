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
    expect(findings.map(f => f.ruleId)).toEqual(['RS-P03', 'RS-P03']);
    expect(findings.map(f => f.line)).toEqual([5, 10]);
  });

  it('passes primitive types in a loop', async () => {
    const findings = await check('p03-good.java');
    expect(findings).toEqual([]);
  });

  it('1.7 flags c++, c--, +=, -= on Integer/Long/Double inside a loop', async () => {
    const source = `class T {
  void m() {
    Integer c = 0;
    Long    l = 0L;
    Double  d = 0.0;
    for (int i = 0; i < 10; i++) {
      c++;
      l--;
      d += 1.0;
      c -= 1;
    }
  }
}`;
    const tree = await parseJava(source);
    const findings = p03AutoboxingLoop.check(tree, source, {});
    expect(findings.length).toBe(4);
    expect(findings.map(f => f.line)).toEqual([7, 8, 9, 10]);
    for (const f of findings) expect(f.ruleId).toBe('RS-P03');
  });

  it('1.7 flags prefix ++c and --c on Integer inside a loop', async () => {
    const source = `class T {
  void m() {
    Integer c = 0;
    for (int i = 0; i < 10; i++) {
      ++c;
      --c;
    }
  }
}`;
    const tree = await parseJava(source);
    const findings = p03AutoboxingLoop.check(tree, source, {});
    expect(findings.length).toBe(2);
    expect(findings.map(f => f.line)).toEqual([5, 6]);
    for (const f of findings) expect(f.ruleId).toBe('RS-P03');
  });

  it('1.7 the same ++/-- operations on int must NOT flag', async () => {
    const source = `class T {
  void m() {
    int c = 0;
    for (int i = 0; i < 10; i++) {
      c++;
      c--;
      ++c;
      --c;
      c += 1;
    }
  }
}`;
    const tree = await parseJava(source);
    const findings = p03AutoboxingLoop.check(tree, source, {});
    expect(findings).toEqual([]);
  });

  it('1.7 wrapper declared in loop and updated — must flag', async () => {
    const source = `class T {
  void m() {
    for (int i = 0; i < 5; i++) {
      Integer local = 0;
      local++;
    }
  }
}`;
    const tree = await parseJava(source);
    const findings = p03AutoboxingLoop.check(tree, source, {});
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('RS-P03');
    expect(findings[0].line).toBe(5);
  });

  it('1.7 wrapper declared but never updated in a loop — must NOT flag', async () => {
    const source = `class T {
  void m() {
    Integer total = 0;
    for (int i = 0; i < 5; i++) {
      System.out.println(total);
    }
    total = 42;
  }
}`;
    const tree = await parseJava(source);
    const findings = p03AutoboxingLoop.check(tree, source, {});
    expect(findings).toEqual([]);
  });
});
