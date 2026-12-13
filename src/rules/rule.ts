import type { Tree } from 'web-tree-sitter';

export interface Finding {
  ruleId: string;
  /** 1-based line number */
  line: number;
  /** 0-based column */
  column: number;
  message: string;
}

export interface RuleResult {
  ruleId: string;
  title: string;
  category: 'performance' | 'quality';
  /** true when findings is empty */
  passed: boolean;
  findings: Finding[];
}

/**
 * Per-rule options read from VS Code settings on every Run.
 * Keys map to setting names minus the "refactorsense." prefix.
 */
export interface RuleOptions {
  maxNestingDepth?: number;
  maxMethodLines?: number;
  /** PY-Q02 uses its own key because Python has functions, not methods. */
  maxFunctionLines?: number;
  maxParameters?: number;
  maxComplexity?: number;
}

export interface Rule {
  id: string;
  title: string;
  category: 'performance' | 'quality';
  /**
   * Pure function: AST + source → findings.
   * Must never read files, touch the editor, or make network requests.
   * If this throws, the gate catches the error and marks the rule as failed.
   */
  check(tree: Tree, source: string, options: RuleOptions): Finding[];
}
