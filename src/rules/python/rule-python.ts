import type { Tree } from 'web-tree-sitter';

export interface PythonFinding {
  ruleId: string;
  line: number;
  column: number;
  message: string;
}

export interface PythonRuleResult {
  ruleId: string;
  title: string;
  passed: boolean;
  findings: PythonFinding[];
}

export interface PythonRuleOptions {
  maxNestingDepth?: number;
  maxFunctionLines?: number;
  maxParameters?: number;
  maxComplexity?: number;
}

export interface PythonRule {
  id: string;
  title: string;
  check(tree: Tree, source: string, options: PythonRuleOptions): PythonFinding[];
}
