import * as vscode from 'vscode';
import * as path from 'node:path';
import { configureParser } from './parser/java-parser';
import { configurePythonParser } from './parser/python-parser';
import { registry } from './rules/registry';
import { pythonRegistry } from './rules/python/registry-python';
import { disposeRunnerTerminal, runJavaFile, runPythonFile } from './runner/runner';
import { log, logSection, getLogger } from './logger';
import { readConfig } from './config';
import { analyze } from './analyze';
import { isSupportedLanguage, pickRunTarget } from './run-target';
import { RefactorSensePanel } from './ui/panel';
import type { GateResult } from './gate/gate';

type AnalysisMode = 'run' | 'analyse';

// Diagnostic collection for problem markers (squiggly underlines)
let diagnosticCollection: vscode.DiagnosticCollection;

// Status bar item
let statusBarItem: vscode.StatusBarItem;

export function activate(context: vscode.ExtensionContext): void {
  try {
    configureParser({
      coreWasmPath: vscode.Uri.joinPath(
        context.extensionUri, 'wasm', 'web-tree-sitter.wasm'
      ).fsPath,
      grammarWasmPath: vscode.Uri.joinPath(
        context.extensionUri, 'wasm', 'tree-sitter-java.wasm'
      ).fsPath,
    });
    configurePythonParser({
      grammarWasmPath: vscode.Uri.joinPath(
        context.extensionUri, 'wasm', 'tree-sitter-python.wasm'
      ).fsPath,
    });
  } catch (err) {
    console.error('[RefactorSense] configureParser failed:', err);
  }

  // 1. Diagnostic collection for red underlines in editor
  diagnosticCollection = vscode.languages.createDiagnosticCollection('refactorsense');
  context.subscriptions.push(diagnosticCollection);

  // 2. Status bar item — bottom bar shows pass count after every run
  statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  statusBarItem.command = 'refactorsense.run';
  statusBarItem.tooltip = 'Click to run RefactorSense';
  statusBarItem.text = '$(search) RefactorSense';
  statusBarItem.show();
  context.subscriptions.push(statusBarItem);

  // 3. Register the side panel. retainContextWhenHidden is a provider option,
  //    not a package.json contribution.
  const panel = new RefactorSensePanel(context.extensionUri);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(RefactorSensePanel.viewId, panel, {
      webviewOptions: { retainContextWhenHidden: true },
    })
  );

  // 4. Track the last active Java/Python editor by URI so the panel button
  //    always has a target even when the webview has stolen focus. The URI is
  //    resolved against the visible editors at run time, so a closed tab can
  //    never be used as the target.
  const initialEditor = vscode.window.activeTextEditor;
  let lastSupportedUri: string | undefined =
    initialEditor && isSupportedLanguage(initialEditor.document.languageId)
      ? initialEditor.document.uri.toString()
      : undefined;

  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor(editor => {
      if (editor && isSupportedLanguage(editor.document.languageId)) {
        lastSupportedUri = editor.document.uri.toString();
        statusBarItem.show();
      }
    })
  );

  /** Every "busy" state must end in idle, an error, or a gate result. */
  function resetToIdle(): void {
    panel.post({ type: 'idle' });
    diagnosticCollection.clear();
    statusBarItem.text = '$(search) RefactorSense';
    statusBarItem.backgroundColor = undefined;
  }

  // 5. Clear the panel when the tracked file (or the last supported file) closes
  context.subscriptions.push(
    vscode.workspace.onDidCloseTextDocument(doc => {
      const wasTracked = lastSupportedUri === doc.uri.toString();
      if (wasTracked) lastSupportedUri = undefined;
      diagnosticCollection.delete(doc.uri);

      const anyOpen = vscode.workspace.textDocuments.some(
        d => !d.isClosed && isSupportedLanguage(d.languageId)
      );
      if (wasTracked || !anyOpen) {
        resetToIdle();
      }
    })
  );

  let busy = false;

  /** True when findings for this document belong in the panel. */
  function isPanelRelevant(doc: vscode.TextDocument): boolean {
    const uri = doc.uri.toString();
    return (
      uri === vscode.window.activeTextEditor?.document.uri.toString() ||
      uri === lastSupportedUri ||
      uri === panel.getTargetUri()?.toString()
    );
  }

  /**
   * Refresh diagnostics for a background save without moving the panel away
   * from the file the user is looking at.
   */
  async function analyseInBackground(doc: vscode.TextDocument): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      const isPython = doc.languageId === 'python';
      const gate = await analyze(
        doc.getText(),
        isPython ? 'python' : 'java',
        readConfig()
      );
      if (doc.isClosed || gate.parseError) return;
      updateDiagnostics(doc.uri.fsPath, gate);
    } catch (err) {
      log(`Background analysis failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      busy = false;
    }
  }

  // 6. Scan on Save — analyse and update the panel, but NEVER execute.
  //    Running the program is only done by an explicit "RefactorSense: Run".
  //    A save in a background tab must not replace the panel's current file.
  context.subscriptions.push(
    vscode.workspace.onDidSaveTextDocument(doc => {
      if (!isSupportedLanguage(doc.languageId)) return;

      // Save-on-close and auto-save can deliver a save for a document that is
      // already gone. Never start a parse for it; just clear stale panel state.
      if (doc.isClosed) {
        const anyOpen = vscode.workspace.textDocuments.some(
          d => !d.isClosed && isSupportedLanguage(d.languageId)
        );
        if (isPanelRelevant(doc) || !anyOpen) resetToIdle();
        return;
      }

      if (busy) return;
      if (isPanelRelevant(doc)) {
        void runAnalysis('analyse', doc, true);
      } else {
        void analyseInBackground(doc);
      }
    })
  );

  /**
   * Shared pipeline. `run` executes the file when the gate allows it;
   * `analyse` only updates the panel, diagnostics and status bar.
   * `savedDoc` is supplied by the save handler so a background save analyses
   * the file that was actually saved, not whatever happens to be active.
   */
  async function runAnalysis(
    mode: AnalysisMode,
    savedDoc?: vscode.TextDocument,
    quietIfBusy = false
  ): Promise<void> {
    if (busy) {
      if (!quietIfBusy) {
        void vscode.window.showInformationMessage(
          'RefactorSense is already analysing a file — try again in a moment.'
        );
      }
      return;
    }

    busy = true;
    try {
      const editor: vscode.TextEditor | undefined = savedDoc
        ? ({ document: savedDoc } as vscode.TextEditor)
        : pickRunTarget(
            vscode.window.activeTextEditor,
            lastSupportedUri,
            vscode.window.visibleTextEditors
          );

      if (!editor) {
        lastSupportedUri = undefined;
        resetToIdle();
        if (mode === 'run') {
          vscode.window.showErrorMessage('No active file — open a Java or Python file first.');
        }
        return;
      }

      const doc = editor.document;
      // A save can race with a close (save-on-close / auto-save). Never start
      // a parse for a document that is already gone, or the panel stays stuck.
      if (doc.isClosed) {
        resetToIdle();
        return;
      }

      const langId = doc.languageId;
      const isPython = langId === 'python';
      const isJava = langId === 'java';

      if (!isJava && !isPython) {
        if (mode === 'run') {
          panel.post({ type: 'notJava' });
          statusBarItem.text = '$(search) RefactorSense';
          vscode.window.showErrorMessage(
            `RefactorSense supports Java and Python. Active file is "${langId}".`
          );
        }
        return;
      }

      const filePath = doc.uri.fsPath;

      // The gate reads the editor buffer, but the runner executes the file on
      // disk. Saving first keeps the checked code and the executed code equal.
      if (mode === 'run') {
        if (doc.isUntitled) {
          resetToIdle();
          vscode.window.showErrorMessage(
            'Save this file before running RefactorSense.'
          );
          return;
        }
        if (doc.isDirty) {
          const choice = await vscode.window.showWarningMessage(
            `'${path.basename(filePath)}' has unsaved changes. ` +
              'RefactorSense analyses the editor but runs the saved file. Save before running?',
            { modal: true },
            'Save & Run'
          );
          if (choice !== 'Save & Run') {
            resetToIdle();
            return;
          }
          const saved = await doc.save();
          if (!saved) {
            resetToIdle();
            vscode.window.showErrorMessage(
              `Could not save '${path.basename(filePath)}' — the file was not run.`
            );
            return;
          }
        }
      }

      lastSupportedUri = doc.uri.toString();
      panel.setTargetUri(doc.uri);

      const source = doc.getText();

      if (mode === 'run') getLogger().show(true);
      logSection(mode === 'run' ? 'RefactorSense: Run' : 'RefactorSense: Analyse');
      statusBarItem.text = '$(sync~spin) RefactorSense…';
      panel.post({
        type: 'running',
        language: isPython ? 'python' : 'java',
        fileName: path.basename(filePath),
      });
      log(`File: ${filePath} (${langId})`);

      const config = readConfig();
      let gate: GateResult;
      try {
        gate = await analyze(source, isPython ? 'python' : 'java', config);
      } catch (err) {
        const msg = `Parser failed: ${err instanceof Error ? err.stack : String(err)}`;
        log(msg);
        // Leave no busy state behind: the panel goes back to idle and the
        // status bar shows the failure.
        resetToIdle();
        statusBarItem.text = '$(error) RefactorSense';
        statusBarItem.backgroundColor = new vscode.ThemeColor(
          'statusBarItem.errorBackground'
        );
        vscode.window.showErrorMessage(msg);
        return;
      }

      // The user may have closed the file while we were parsing.
      if (doc.isClosed) {
        resetToIdle();
        return;
      }

      if (gate.parseError) {
        log(`Syntax error at line ${gate.parseError.line}: ${gate.parseError.message}`);
        panel.post({
          type: 'parseError',
          line: gate.parseError.line,
          message: gate.parseError.message,
          fileName: path.basename(filePath),
        });
        statusBarItem.text = '$(error) Syntax error';
        statusBarItem.backgroundColor = new vscode.ThemeColor(
          'statusBarItem.errorBackground'
        );
        if (mode === 'run') {
          vscode.window.showErrorMessage(
            `RefactorSense blocked: syntax error at line ${gate.parseError.line}`
          );
        }
        return;
      }
      log('Syntax: OK');

      logSection(isPython ? 'Python rule results' : 'Rule results');
      const allRules = isPython ? pythonRegistry : registry;
      const resultById = new Map(gate.results.map(r => [r.ruleId, r]));
      for (const rule of allRules) {
        if (config.disabledRules.includes(rule.id)) {
          log(`${rule.id}: SKIPPED`);
          continue;
        }
        const result = resultById.get(rule.id);
        if (!result) continue;
        log(`${result.ruleId}: ${result.passed ? 'PASSED' : `FAILED (${result.findings.length})`}`);
        if (!result.passed) {
          for (const f of result.findings) log(`  → line ${f.line}: ${f.message}`);
        }
      }

      logSection('Gate decision');
      log(`${gate.passedCount} of ${gate.totalCount} passed — minimum is ${gate.minPass}`);
      log(`Gate: ${gate.allowed ? 'ALLOWED' : 'BLOCKED'}`);
      updateDiagnostics(filePath, gate);
      updateStatusBar(gate);
      panel.post({ type: 'gateResult', data: gate, fileName: path.basename(filePath) });

      if (gate.allowed) {
        if (mode === 'run') {
          vscode.window.showInformationMessage(
            `RefactorSense: ${gate.passedCount}/${gate.totalCount} passed — running file…`
          );
          if (isJava) runJavaFile(filePath);
          else runPythonFile(filePath);
        }
      } else if (mode === 'run') {
        vscode.window.showWarningMessage(
          `RefactorSense blocked: ${gate.passedCount}/${gate.totalCount} passed (need ${gate.minPass})`
        );
      }
    } finally {
      busy = false;
    }
  }

  context.subscriptions.push(
    vscode.commands.registerCommand('refactorsense.hello', () => {
      vscode.window.showInformationMessage(
        `RefactorSense is running in ${vscode.env.appName} (version ${vscode.version})`
      );
    }),

    // Open a Java or Python file and run — triggered from the panel "Open & Run" button
    vscode.commands.registerCommand('refactorsense.openAndRun', async () => {
      try {
        const uris = await vscode.window.showOpenDialog({
          canSelectMany: false,
          filters: {
            'Java & Python files': ['java', 'py'],
            'Java files': ['java'],
            'Python files': ['py'],
          },
          title: 'Select a Java or Python file to analyse',
        });
        if (!uris || uris.length === 0) {
          // Dialog cancelled — clear the webview's "Opening file…" state.
          resetToIdle();
          return;
        }
        const doc = await vscode.workspace.openTextDocument(uris[0]);
        await vscode.window.showTextDocument(doc);
        await runAnalysis('run');
      } catch (err) {
        // A failed open must not leave the panel on "Opening file…".
        resetToIdle();
        const msg = err instanceof Error ? err.message : String(err);
        void vscode.window.showErrorMessage(`RefactorSense: cannot open file — ${msg}`);
      }
    }),

    vscode.commands.registerCommand('refactorsense.run', () => runAnalysis('run')),

    // Refresh button: re-analyse only. Never executes the program.
    vscode.commands.registerCommand('refactorsense.analyse', () =>
      runAnalysis('analyse')
    )
  );
}

function updateStatusBar(gate: GateResult): void {
  if (gate.allowed) {
    statusBarItem.text = `$(pass) ${gate.passedCount}/${gate.totalCount} — Allowed`;
    statusBarItem.backgroundColor = undefined;
  } else {
    statusBarItem.text = `$(error) ${gate.passedCount}/${gate.totalCount} — Blocked`;
    statusBarItem.backgroundColor = new vscode.ThemeColor('statusBarItem.errorBackground');
  }
}

function updateDiagnostics(filePath: string, gate: GateResult): void {
  const uri = vscode.Uri.file(filePath);
  const diags: vscode.Diagnostic[] = [];

  for (const result of gate.results) {
    if (result.passed) continue;
    for (const finding of result.findings) {
      if (finding.line === 0) continue;
      const line = finding.line - 1;
      const range = new vscode.Range(line, finding.column, line, finding.column + 80);
      const diag = new vscode.Diagnostic(
        range,
        `[${finding.ruleId}] ${finding.message}`,
        vscode.DiagnosticSeverity.Warning
      );
      diag.source = 'RefactorSense';
      diag.code = finding.ruleId;
      diags.push(diag);
    }
  }

  diagnosticCollection.set(uri, diags);
}

export function deactivate(): void {
  disposeRunnerTerminal();
  diagnosticCollection?.dispose();
  statusBarItem?.dispose();
}
