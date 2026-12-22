import * as vscode from 'vscode';
import type { ValidationResult } from '../validation/workspace';
import { validateWorkspace } from '../validation/workspace';
import { isResultStale, recordSourceChange } from './debounce';

export interface AnalysisService {
  analyzeDocument(doc: vscode.TextDocument, panel: any): Promise<void>;
  dispose(): void;
}

let lastValidationResult: ValidationResult | undefined;
let lastDocumentUri = '';

export function createAnalysisService(workspaceRoot: string): AnalysisService {
  async function analyzeDocument(doc: vscode.TextDocument, panel: any): Promise<void> {
    if (!['java', 'python'].includes(doc.languageId)) return;
    
    const source = doc.getText();
    
    // Track source changes
    if (!recordSourceChange(source)) return;
    
    try {
      const result = await validateWorkspace(
        workspaceRoot,
        source,
        doc.languageId as 'java' | 'python'
      );

      // Check for stale results
      if (lastValidationResult && isResultStale(result.timestamp, result.sourceVersion)) {
        console.log('[RefactorSense] Skipping stale result');
        return;
      }

      lastValidationResult = result;
      lastDocumentUri = doc.uri.toString();

      // Post results to sidebar
      if (panel && typeof panel.post === 'function') {
        panel.post({
          type: 'validationResult',
          context: result.context,
          findings: result.findings,
          fileName: vscode.workspace.asRelativePath(doc.fileName),
        });
      }
    } catch (err) {
      console.error('[RefactorSense] Analysis service error:', err);
    }
  }

  return {
    analyzeDocument,
    dispose: () => {
      lastValidationResult = undefined;
      lastDocumentUri = '';
    },
  };
}

/**
 * Determine gate status based on validation results.
 * Phase 8: Execution gate
 */
export function determineGateStatus(
  result: ValidationResult | undefined,
  minPass: number = 2
): {
  allowed: boolean;
  reason: string;
  passedCount: number;
  totalCount: number;
} {
  if (!result) {
    return {
      allowed: false,
      reason: 'No validation results available',
      passedCount: 0,
      totalCount: 0,
    };
  }

  if (result.context.ambiguous) {
    return {
      allowed: false,
      reason: 'Ambiguous module context - cannot determine relevant cases',
      passedCount: 0,
      totalCount: 0,
    };
  }

  const passedFindings = result.findings.filter(f => f.status === 'passed');
  const passedCount = new Set(passedFindings.map(f => f.ruleId)).size;
  const totalCount = result.findings.length;

  // Require at least 2 distinct passed cases (or higher configured threshold)
  const effectiveMinPass = Math.max(2, minPass);
  const passed = passedCount >= effectiveMinPass;

  if (!passed && totalCount === 0) {
    return {
      allowed: false,
      reason: 'No validation cases found',
      passedCount: 0,
      totalCount: 0,
    };
  }

  if (!passed) {
    return {
      allowed: false,
      reason: `Only ${passedCount} of ${totalCount} validations passed (need ${effectiveMinPass})`,
      passedCount,
      totalCount,
    };
  }

  return {
    allowed: true,
    reason: `${passedCount} validations passed`,
    passedCount,
    totalCount,
  };
}

export function getLastValidationResult(): ValidationResult | undefined {
  return lastValidationResult;
}

export function getLastDocumentUri(): string {
  return lastDocumentUri;
}
