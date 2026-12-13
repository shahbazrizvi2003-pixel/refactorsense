import * as vscode from 'vscode';
import type { RuleOptions } from './rules/rule';

export interface RefactorSenseConfig {
  minPassCount: number;
  disabledRules: string[];
  ruleOptions: RuleOptions;
}

/**
 * Reads all refactorsense.* settings on every call so changes apply
 * without reloading the editor (Customization interface).
 */
export function readConfig(): RefactorSenseConfig {
  const cfg = vscode.workspace.getConfiguration('refactorsense');
  return {
    minPassCount: cfg.get<number>('minPassCount', 2),
    disabledRules: cfg.get<string[]>('disabledRules', []),
    ruleOptions: {
      maxNestingDepth: cfg.get<number>('maxNestingDepth', 3),
      maxMethodLines: cfg.get<number>('maxMethodLines', 30),
      maxFunctionLines: cfg.get<number>('maxFunctionLines', 30),
      maxParameters: cfg.get<number>('maxParameters', 4),
      maxComplexity: cfg.get<number>('maxComplexity', 10),
    },
  };
}
