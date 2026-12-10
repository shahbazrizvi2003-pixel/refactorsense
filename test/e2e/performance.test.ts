/**
 * Performance measurement — Question 5.
 * Measures wall-clock time for parse + all rules on each sample file.
 * Run with: npm test -- test/e2e/performance.test.ts
 */
import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { parsePython } from '../../src/parser/python-parser';
import { registry } from '../../src/rules/registry';
import { pythonRegistry } from '../../src/rules/python/registry-python';

const samples  = path.join(process.cwd(), 'samples');
const JAVA_OPTS = { maxNestingDepth:3,maxMethodLines:30,maxParameters:4,maxComplexity:10 };
const PY_OPTS   = { maxNestingDepth:3,maxFunctionLines:30,maxParameters:4,maxComplexity:10 };

async function timeJava(file: string) {
  const source = readFileSync(path.join(samples,'java',file),'utf8');
  const t0 = performance.now();
  const tree = await parseJava(source);
  for (const rule of registry) rule.check(tree, source, JAVA_OPTS);
  return Math.round(performance.now() - t0);
}

async function timePython(file: string) {
  const source = readFileSync(path.join(samples,'python',file),'utf8');
  const t0 = performance.now();
  const tree = await parsePython(source);
  for (const rule of pythonRegistry) rule.check(tree, source, PY_OPTS);
  return Math.round(performance.now() - t0);
}

describe('Performance: parse + all rules', () => {
  it('measures Java files', async () => {
    for (const f of ['bad.java','medium.java','good.java','StudentGradeManager.java']) {
      const ms = await timeJava(f);
      console.log(`JAVA  ${f.padEnd(32)} ${ms} ms`);
    }
  });
  it('measures Python files', async () => {
    for (const f of ['bad.py','medium.py','good.py']) {
      const ms = await timePython(f);
      console.log(`PY    ${f.padEnd(32)} ${ms} ms`);
    }
  });
});
