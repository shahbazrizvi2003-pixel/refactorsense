/**
 * Phase 7-9 Integration: Coordinator for real-time analysis and sidebar updates.
 * 
 * Responsibilities:
 * - Hook into editor change events
 * - Manage 500ms debounce for analysis
 * - Coordinate validation results to sidebar
 * - Manage gate state for Run commands
 */

import * as vscode from 'vscode';
import * as path from 'node:path';
import { tracedValidate } from '../diagnostics/traced-validate';
import { getActiveCursor } from '../diagnostics/editor-cursor';
import { hashSource, summarize, trace } from '../diagnostics/trace';
import type { TraceTrigger } from '../diagnostics/trace';
import { determineGateStatus } from './service';
import { formatValidationForDisplay } from '../ui/sidebar-data';
import type { ValidationResult } from '../validation/workspace';
import type { RefactorSensePanel } from '../ui/panel';

export interface TextDocument {
  uri: { toString: () => string };
  languageId: string;
  isClosed: boolean;
  getText: () => string;
  fileName: string;
  version?: number;
}

export interface TextEditor {
  document: TextDocument;
}

interface AnalysisState {
  pending: boolean;
  timeout?: NodeJS.Timeout;
  lastResult?: ValidationResult;
  lastVersion: number;
  revision?: number;
  lastRunId?: number;
}

function isInsideWorkspace(fileName: string, workspaceRoot: string): boolean {
  const normFile = path.normalize(fileName);
  const normRoot = path.normalize(workspaceRoot);
  const prefix = normRoot.endsWith(path.sep) ? normRoot : normRoot + path.sep;
  if (process.platform === 'win32') {
    return normFile.toLowerCase().startsWith(prefix.toLowerCase());
  }
  return normFile.startsWith(prefix);
}

/**
 * Create a real-time analysis coordinator for a workspace and panel.
 */
export function createAnalysisCoordinator(
  workspaceRoot: string,
  panel: RefactorSensePanel,
  onLiveStatus?: (result: ValidationResult | undefined) => void,
  getMinPass: () => number = () => 2
): {
  onDocumentChange: (doc: TextDocument, trigger?: TraceTrigger) => void;
  onEditorChange: (editor: TextEditor | undefined, trigger?: TraceTrigger) => void;
  dispose: () => void;
  getLastValidation: (uri: string) => ValidationResult | undefined;
  determineGateForFile: (uri: string) => { allowed: boolean; reason: string } | undefined;
} {
  const analysisState: Map<string, AnalysisState> = new Map();
  /**
   * Run analysis on a document with 500ms debounce.
   */
  function analyzeWithDebounce(doc: TextDocument, trigger: TraceTrigger): void {
    const uri = doc.uri.toString();
    const state = analysisState.get(uri) || { pending: false, lastVersion: 0 };

    // Clear pending timeout if exists
    if (state.timeout) {
      clearTimeout(state.timeout);
    }

    // Schedule analysis in 500ms
    state.pending = true;
    if (vscode.window.activeTextEditor?.document.uri.toString() === uri) {
      panel.post({type: 'validationPending', fileName: doc.fileName});
      onLiveStatus?.(undefined);
    }
    state.lastResult = undefined;
    const revision = state.revision = (state.revision ?? 0) + 1;
    trace({
      stage: 'trigger', trigger, docUri: uri, docVersion: doc.version ?? null, revision,
      sourceHash: hashSource(doc.getText()),
    });
    state.timeout = setTimeout(async () => {
      try {
        if (doc.isClosed) {
          state.pending = false;
          trace({ stage: 'reject', trigger, docUri: uri, revision, reason: 'document-closed-before-start' });
          return;
        }

        const language = doc.languageId === 'python' ? 'python' : 'java';
        const source = doc.getText();

        // Run validation
        const folder = vscode.workspace.workspaceFolders?.find(f => f.uri.fsPath === workspaceRoot);
        if (!folder || !isInsideWorkspace(doc.fileName, workspaceRoot)) throw new Error('Outside workspace');
        const { result, runId } = await tracedValidate(workspaceRoot, source, language, {
          trigger, docUri: uri, docVersion: doc.version, revision, cursor: getActiveCursor(uri),
        });
        const published = { runId, trigger, docUri: uri, revision, sourceHash: hashSource(source) };

        // Skip if document changed or closed during analysis
        if (state.revision !== revision) {
          trace({ ...published, stage: 'reject', reason: `superseded-by-revision-${state.revision}` });
          return;
        }
        if (doc.isClosed || doc.getText() !== source) {
          state.pending = false;
          trace({ ...published, stage: 'reject', reason: doc.isClosed ? 'document-closed' : 'document-changed-during-run' });
          return;
        }

        // Store result
        state.lastResult = result;
        state.lastVersion = result.sourceVersion;
        state.lastRunId = runId;
        state.pending = false;
        const s = summarize(result.findings);
        trace({ ...published, stage: 'publish', target: 'cache', counts: s.counts, case1: s.case1, cases: s.cases });

        const minPass = Math.max(2, getMinPass());

        // Update sidebar with validation results
        const displayData = formatValidationForDisplay(
          doc.fileName,
          result.context,
          result.findings,
          minPass
        );

        // Determine gate status
        const gateStatus = determineGateStatus(result, minPass);
        displayData.gateStatus = gateStatus;

        // Post to sidebar
        if (vscode.window.activeTextEditor?.document.uri.toString() !== uri) {
          trace({ ...published, stage: 'reject', reason: 'not-active-editor (cached only)' });
          return;
        }
        onLiveStatus?.(result);
        trace({ ...published, stage: 'publish', target: 'statusbar', counts: s.counts, case1: s.case1 });
        panel.post({
          type: 'validationResult',
          fileName: doc.fileName,
          validation: displayData,
        });
        trace({ ...published, stage: 'publish', target: 'sidebar', counts: s.counts, case1: s.case1 });
      } catch (err) {
        console.error('[RefactorSense] Analysis failed:', err);
        trace({ stage: 'error', trigger, docUri: uri, revision, reason: err instanceof Error ? err.message : String(err) });
        if (state.revision === revision) { state.pending = false; state.lastResult = undefined; }
      }
    }, 500);

    analysisState.set(uri, state);
  }

  /**
   * Handle document text changes (every keystroke).
   */
  function onDocumentChange(doc: TextDocument, trigger: TraceTrigger = 'document-edit'): void {
    if (!['java', 'python'].includes(doc.languageId)) return;
    if (doc.isClosed) return;

    analyzeWithDebounce(doc, trigger);
  }

  /**
   * Handle editor changes (tab switch).
   */
  function onEditorChange(editor: TextEditor | undefined, trigger: TraceTrigger = 'editor-change'): void {
    if (!editor || !['java', 'python'].includes(editor.document.languageId)) return;

    const doc = editor.document;
    if (!doc.isClosed) {
      // Start analysis immediately on editor switch (no debounce)
      const uri = doc.uri.toString();
      const state = analysisState.get(uri) || { pending: false, lastVersion: 0 };

      if (trigger === 'watcher-refresh') {
        state.lastResult = undefined;
      }

      // If we have a recent result, use it
      if (state.lastResult) {
        const minPass = Math.max(2, getMinPass());
        const displayData = formatValidationForDisplay(
          vscode.workspace.asRelativePath(doc.fileName),
          state.lastResult.context,
          state.lastResult.findings,
          minPass
        );
        const gateStatus = determineGateStatus(state.lastResult, minPass);
        displayData.gateStatus = gateStatus;

        panel.post({
          type: 'validationResult',
          fileName: vscode.workspace.asRelativePath(doc.fileName),
          validation: displayData,
        });
        const s = summarize(state.lastResult.findings);
        trace({
          stage: 'publish', target: 'sidebar', trigger, docUri: uri, runId: state.lastRunId,
          detail: 'served from cache', counts: s.counts, case1: s.case1, cases: s.cases,
        });
      }

      // But also schedule a fresh analysis
      analyzeWithDebounce(doc, trigger);
    }
  }

  /**
   * Get the last validation result for a file.
   */
  function getLastValidation(uri: string): ValidationResult | undefined {
    const state = analysisState.get(uri);
    return state?.pending ? undefined : state?.lastResult;
  }

  /**
   * Determine gate status for a file based on last validation.
   */
  function determineGateForFile(uri: string): { allowed: boolean; reason: string } | undefined {
    const result = getLastValidation(uri);
    if (!result) return undefined;

    const status = determineGateStatus(result, getMinPass());
    trace({
      stage: 'consume', target: 'gate', docUri: uri, runId: analysisState.get(uri)?.lastRunId,
      detail: `allowed=${status.allowed} ${status.passedCount}/${status.totalCount}`,
    });
    return {
      allowed: status.allowed,
      reason: status.reason,
    };
  }

  /**
   * Clean up resources.
   */
  function dispose(): void {
    for (const state of analysisState.values()) {
      if (state.timeout) {
        clearTimeout(state.timeout);
      }
    }
    analysisState.clear();
  }

  return {
    onDocumentChange,
    onEditorChange,
    dispose,
    getLastValidation,
    determineGateForFile,
  };
}
