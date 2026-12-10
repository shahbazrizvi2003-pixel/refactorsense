/**
 * Task 1.9 — PY-P01 must scope string variable detection per function.
 */
import { describe, expect, it } from 'vitest';
import { parsePython } from '../../src/parser/python-parser';
import { pyP01StringConcatLoop } from '../../src/rules/python/py-p01-string-concat-loop';

async function check(source: string) {
  const tree = await parsePython(source);
  return pyP01StringConcatLoop.check(tree, source, {});
}

describe('PY-P01 per-function scoping (task 1.9)', () => {
  it('numeric += in a loop must NOT flag', async () => {
    const findings = await check(`
def m():
    n = 0
    for i in range(10):
        n += i
`);
    expect(findings).toEqual([]);
  });

  it('list += in a loop must NOT flag (D14)', async () => {
    const findings = await check(`
def m():
    items = []
    for i in range(10):
        items += [i]
`);
    expect(findings).toEqual([]);
  });

  it('same name different types in two functions — must not cross-contaminate', async () => {
    const findings = await check(`
def func_a():
    s = ""
    for i in range(10):
        s = s + str(i)   # PY-P01 — string concat

def func_b():
    s = 0
    for i in range(10):
        s += i           # numeric — must NOT flag
`);
    expect(findings.length).toBe(1);
    expect(findings[0].ruleId).toBe('PY-P01');
    expect(findings[0].line).toBe(5); // func_a's concat, not func_b
  });

  it('"".join() and list.append in a loop must NOT flag', async () => {
    const findings = await check(`
def m():
    parts = []
    for i in range(10):
        parts.append(str(i))
    return "".join(parts)
`);
    expect(findings).toEqual([]);
  });

  it('f-string assignment recognised as string variable', async () => {
    const findings = await check(`
def m():
    name = "world"
    s = f"hello {name}"
    for i in range(5):
        s = s + "x"   # PY-P01 — s is a string
`);
    expect(findings.length).toBe(1);
  });

  it('str() assignment recognised as string variable', async () => {
    const findings = await check(`
def m():
    s = str(42)
    for i in range(5):
        s += "x"   # PY-P01 — s is a string
`);
    expect(findings.length).toBe(1);
  });

  it('type annotation s: str recognised', async () => {
    const findings = await check(`
def m():
    s: str = ""
    for i in range(5):
        s += "x"   # PY-P01 — s is annotated as str
`);
    expect(findings.length).toBe(1);
  });
});
