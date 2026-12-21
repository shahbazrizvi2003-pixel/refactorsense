import { parseJava } from './parser/java-parser';
import { parsePython } from './parser/python-parser';
import { checkSyntaxFromTree } from './parser/syntax-check';
import { runGate, type GateResult } from './gate/gate';

export type AnalyzeLanguage = 'java' | 'python';

/** Plain config — no vscode. Matches settings read by the extension. */
export interface AnalyzeConfig {
  minPassCount: number;
}

export const defaultAnalyzeConfig: AnalyzeConfig = {
  minPassCount: 2,
};

/**
 * Parse and evaluate the gate.
 * Requirement validation not yet available — Phase 4 validation engine pending.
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

  // Requirement validation not yet available — Phase 4 validation engine pending.
  // Return empty results for now.
  return runGate([], config.minPassCount);
}
