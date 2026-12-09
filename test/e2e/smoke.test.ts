/**
 * End-to-end smoke test: runs the full pipeline (parse → all 10 rules → gate)
 * on each demo fixture file and asserts the expected gate outcome.
 *
 * This runs in Vitest (Node), not the extension host, so it exercises every
 * layer except the VS Code API calls (loader, runner, logger).
 */
import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { checkSyntax } from '../../src/parser/syntax-check';
import { registry } from '../../src/rules/registry';
import { runGate } from '../../src/gate/gate';
import type { RuleResult } from '../../src/rules/rule';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

const OPTIONS = {
  maxNestingDepth: 3,
  maxMethodLines: 30,
  maxParameters: 4,
  maxComplexity: 10,
};

async function runPipeline(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');

  // 1. Parse
  const tree = await parseJava(source);

  // 2. Syntax check
  const syntax = await checkSyntax(source);
  if (!syntax.ok) {
    return runGate([], 2, syntax.errors[0]);
  }

  // 3. Run all 10 rules
  const results: RuleResult[] = registry.map(rule => {
    const findings = rule.check(tree, source, OPTIONS);
    return {
      ruleId: rule.id,
      title: rule.title,
      category: rule.category,
      passed: findings.length === 0,
      findings,
    };
  });

  // 4. Gate
  return runGate(results, 2);
}

describe('end-to-end smoke tests', () => {
  it('good.java: 10/10 pass, gate allows', async () => {
    const gate = await runPipeline('java-all-rules-pass.java');
    expect(gate.allowed).toBe(true);
    expect(gate.passedCount).toBe(10);
    expect(gate.parseError).toBeUndefined();
  });

  it('bad.java: 0 or 1 pass, gate blocks', async () => {
    const gate = await runPipeline('java-all-rules-fail.java');
    expect(gate.allowed).toBe(false);
    expect(gate.passedCount).toBeLessThanOrEqual(1);
  });

  it('medium.java: 2–8 pass, gate allows', async () => {
    const gate = await runPipeline('java-some-rules-fail.java');
    expect(gate.allowed).toBe(true);
    expect(gate.passedCount).toBeGreaterThanOrEqual(2);
    expect(gate.passedCount).toBeLessThanOrEqual(8);
  });

  it('syntax-error.java: parse error, gate blocks', async () => {
    const gate = await runPipeline('syntax-error.java');
    expect(gate.allowed).toBe(false);
    expect(gate.parseError).toBeDefined();
  });

  it('Check.java: RS-P01/Q03/Q04/Q05 fail, 6 pass, gate allows', async () => {
    const gate = await runPipeline('java-all-rules-check.java');
    expect(gate.allowed).toBe(true);
    expect(gate.passedCount).toBe(6);
    const failedIds = gate.results.filter(r => !r.passed).map(r => r.ruleId);
    expect(failedIds).toContain('RS-P01');
    expect(failedIds).toContain('RS-Q03');
    expect(failedIds).toContain('RS-Q04');
    expect(failedIds).toContain('RS-Q05');
  });
});
