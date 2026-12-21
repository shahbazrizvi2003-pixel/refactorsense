import * as vscode from 'vscode';

export interface RefactorSenseConfig {
  minPassCount: number;
}

/**
 * Reads all refactorsense.* settings on every call so changes apply
 * without reloading the editor (Customization interface).
 */
export function readConfig(): RefactorSenseConfig {
  const cfg = vscode.workspace.getConfiguration('refactorsense');
  return {
    minPassCount: cfg.get<number>('minPassCount', 2),
  };
}
