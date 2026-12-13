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
  it('good.java: 10/10 pass, gate allows', async () => {
    const gate = await analyze(javaSample('good.java'), 'java', defaultAnalyzeConfig);
    expect(gate.parseError).toBeUndefined();
    expect(gate.passedCount).toBe(10);
    expect(gate.totalCount).toBe(10);
    expect(gate.minPass).toBe(2);
    expect(gate.allowed).toBe(true);
  });

  it('medium.java: 6/10 pass, gate allows', async () => {
    const gate = await analyze(javaSample('medium.java'), 'java', defaultAnalyzeConfig);
    expect(gate.passedCount).toBe(6);
    expect(gate.totalCount).toBe(10);
    expect(gate.allowed).toBe(true);
    const failed = gate.results.filter(r => !r.passed).map(r => r.ruleId).sort();
    expect(failed).toEqual(['RS-P01', 'RS-Q03', 'RS-Q04', 'RS-Q05']);
  });

  it('bad.java: 0/10 pass, gate blocks', async () => {
    const gate = await analyze(javaSample('bad.java'), 'java', defaultAnalyzeConfig);
    expect(gate.passedCount).toBe(0);
    expect(gate.totalCount).toBe(10);
    expect(gate.allowed).toBe(false);
  });

  it('good.py: 8/8 pass, gate allows', async () => {
    const gate = await analyze(pythonSample('good.py'), 'python', defaultAnalyzeConfig);
    expect(gate.passedCount).toBe(8);
    expect(gate.totalCount).toBe(8);
    expect(gate.allowed).toBe(true);
    expect(gate.results.filter(r => !r.passed)).toEqual([]);
  });

  it('honours maxFunctionLines for PY-Q02', async () => {
    const body = Array.from({ length: 12 }, (_, i) => `    x = ${i}`).join('\n');
    const source = `def f():\n${body}\n`;
    const gate = await analyze(source, 'python', {
      ...defaultAnalyzeConfig,
      ruleOptions: { ...defaultAnalyzeConfig.ruleOptions, maxFunctionLines: 10 },
    });
    const q02 = gate.results.find(r => r.ruleId === 'PY-Q02');
    expect(q02?.passed).toBe(false);
    expect(q02?.findings[0]?.message).toMatch(/12 lines/);
  });

  it('medium.py: 5/8 pass, gate allows', async () => {
    const gate = await analyze(pythonSample('medium.py'), 'python', defaultAnalyzeConfig);
    expect(gate.passedCount).toBe(5);
    expect(gate.totalCount).toBe(8);
    expect(gate.allowed).toBe(true);
    const failed = gate.results.filter(r => !r.passed).map(r => r.ruleId).sort();
    expect(failed).toEqual(['PY-P01', 'PY-Q03', 'PY-Q05']);
  });

  it('bad.py: 0/8 pass, gate blocks', async () => {
    const gate = await analyze(pythonSample('bad.py'), 'python', defaultAnalyzeConfig);
    expect(gate.passedCount).toBe(0);
    expect(gate.totalCount).toBe(8);
    expect(gate.allowed).toBe(false);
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

  it('disabledRules are omitted from the total', async () => {
    const gate = await analyze(
      javaSample('good.java'),
      'java',
      { ...defaultAnalyzeConfig, disabledRules: ['RS-P01', 'RS-Q05'] }
    );
    expect(gate.totalCount).toBe(8);
    expect(gate.results.find(r => r.ruleId === 'RS-P01')).toBeUndefined();
    expect(gate.results.find(r => r.ruleId === 'RS-Q05')).toBeUndefined();
    expect(gate.allowed).toBe(true);
  });

  it('carries performance vs quality categories', async () => {
    const gate = await analyze(javaSample('good.java'), 'java', defaultAnalyzeConfig);
    expect(gate.results.find(r => r.ruleId === 'RS-P01')?.category).toBe('performance');
    expect(gate.results.find(r => r.ruleId === 'RS-Q03')?.category).toBe('quality');
    const py = await analyze(pythonSample('good.py'), 'python', defaultAnalyzeConfig);
    expect(py.results.find(r => r.ruleId === 'PY-P01')?.category).toBe('performance');
    expect(py.results.find(r => r.ruleId === 'PY-Q03')?.category).toBe('quality');
  });
});
