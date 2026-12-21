import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyze, defaultAnalyzeConfig } from '../src/analyze';

const samples = path.join(process.cwd(), 'samples');

function javaSample(name: string): string {
  return readFileSync(path.join(samples, 'java', name), 'utf8');
}

function pythonSample(name: string): string {
  return readFileSync(path.join(samples, 'python', name), 'utf8');
}

describe('analyze()', () => {
  it('good.java: syntax OK, gate blocked (requirement validation not yet available — phase 4 pending)', async () => {
    const gate = await analyze(javaSample('good.java'), 'java', defaultAnalyzeConfig);
    expect(gate.parseError).toBeUndefined();
    expect(gate.passedCount).toBe(0);
    expect(gate.totalCount).toBe(0);
    expect(gate.minPass).toBe(2);
    expect(gate.allowed).toBe(false); // Fail-closed: no validations means no pass
  });

  it('medium.java: syntax OK, gate blocked (requirement validation not yet available — phase 4 pending)', async () => {
    const gate = await analyze(javaSample('medium.java'), 'java', defaultAnalyzeConfig);
    expect(gate.passedCount).toBe(0);
    expect(gate.totalCount).toBe(0);
    expect(gate.allowed).toBe(false); // Fail-closed
  });

  it('bad.java: syntax OK, gate blocked (requirement validation not yet available — phase 4 pending)', async () => {
    const gate = await analyze(javaSample('bad.java'), 'java', defaultAnalyzeConfig);
    expect(gate.passedCount).toBe(0);
    expect(gate.totalCount).toBe(0);
    expect(gate.allowed).toBe(false); // Fail-closed
  });

  it('good.py: syntax OK, gate blocked (requirement validation not yet available — phase 4 pending)', async () => {
    const gate = await analyze(pythonSample('good.py'), 'python', defaultAnalyzeConfig);
    expect(gate.passedCount).toBe(0);
    expect(gate.totalCount).toBe(0);
    expect(gate.allowed).toBe(false); // Fail-closed
    expect(gate.results.filter(f => f.line !== 0)).toEqual([]);
  });

  it('medium.py: syntax OK, gate blocked (requirement validation not yet available — phase 4 pending)', async () => {
    const gate = await analyze(pythonSample('medium.py'), 'python', defaultAnalyzeConfig);
    expect(gate.passedCount).toBe(0);
    expect(gate.totalCount).toBe(0);
    expect(gate.allowed).toBe(false); // Fail-closed
  });

  it('bad.py: syntax OK, gate blocked (requirement validation not yet available — phase 4 pending)', async () => {
    const gate = await analyze(pythonSample('bad.py'), 'python', defaultAnalyzeConfig);
    expect(gate.passedCount).toBe(0);
    expect(gate.totalCount).toBe(0);
    expect(gate.allowed).toBe(false); // Fail-closed
  });

  it('Java syntax error blocks with a line number', async () => {
    const gate = await analyze('class T { int x = ; }', 'java', defaultAnalyzeConfig);
    expect(gate.allowed).toBe(false);
    expect(gate.parseError).toBeDefined();
    expect(gate.parseError?.line).toBe(1);
  });

  it('Python syntax error blocks with a line number', async () => {
    const gate = await analyze('def greet(name)\n    print(name)\n', 'python', defaultAnalyzeConfig);
    expect(gate.allowed).toBe(false);
    expect(gate.parseError).toBeDefined();
    expect(gate.parseError?.line).toBe(1);
  });
});
