import type { RuleOptions, RuleResult } from './rules/rule';
import { registry } from './rules/registry';
import { pythonRegistry } from './rules/python/registry-python';
import type { PythonRuleOptions } from './rules/python/rule-python';
import { parseJava } from './parser/java-parser';
import { parsePython } from './parser/python-parser';
import { checkSyntaxFromTree } from './parser/syntax-check';
import { runGate, type GateResult } from './gate/gate';

export type AnalyzeLanguage = 'java' | 'python';

/** Plain config — no vscode. Matches settings read by the extension. */
export interface AnalyzeConfig {
  minPassCount: number;
  disabledRules: string[];
  ruleOptions: RuleOptions;
}

export const defaultAnalyzeConfig: AnalyzeConfig = {
  minPassCount: 2,
  disabledRules: [],
  ruleOptions: {
    maxNestingDepth: 3,
    maxMethodLines: 30,
    maxParameters: 4,
    maxComplexity: 10,
  },
};

/**
 * Parse, run the language's rules, and evaluate the gate.
 * Pure of the editor: no vscode imports, no file I/O, no runner.
 */
export async function analyze(
  source: string,
  language: AnalyzeLanguage,
  config: AnalyzeConfig
): Promise<GateResult> {
  const tree = language === 'java' ? await parseJava(source) : await parsePython(source);
  const syntax = checkSyntaxFromTree(tree);
  if (!syntax.ok) {
    const first = syntax.errors[0];
    return runGate([], config.minPassCount, {
      line: first?.line ?? 1,
      message: first?.message ?? 'Syntax error',
    });
  }

  const rules = language === 'java' ? registry : pythonRegistry;
  // Pass settings as-is. Python Q02 reads maxFunctionLines; the editor
  // currently stores maxMethodLines only, so Python length stays at default 30.
  const options: RuleOptions & PythonRuleOptions = { ...config.ruleOptions };

  const results: RuleResult[] = [];
  for (const rule of rules) {
    if (config.disabledRules.includes(rule.id)) continue;
    try {
      const findings = rule.check(tree, source, options);
      results.push({
        ruleId: rule.id,
        title: rule.title,
        category: rule.category,
        passed: findings.length === 0,
        findings,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      results.push({
        ruleId: rule.id,
        title: rule.title,
        category: rule.category,
        passed: false,
        findings: [{ ruleId: rule.id, line: 0, column: 0, message: `Rule error: ${msg}` }],
      });
    }
  }

  return runGate(results, config.minPassCount);
}
