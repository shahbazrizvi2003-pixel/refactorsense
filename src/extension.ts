import * as vscode from 'vscode';
import { configureParser } from './parser/java-parser';
import { configurePythonParser } from './parser/python-parser';
import { checkSyntax, checkSyntaxFromTree } from './parser/syntax-check';
import { parseJava } from './parser/java-parser';
import { parsePython } from './parser/python-parser';
import { registry } from './rules/registry';
import { pythonRegistry } from './rules/python/registry-python';
import { runGate } from './gate/gate';
import { runJavaFile, runPythonFile } from './runner/runner';
import { log, logSection, getLogger } from './logger';
import { readConfig } from './config';
import { RefactorSensePanel } from './ui/panel';
import type { GateResult } from './gate/gate';
import type { RuleResult } from './rules/rule';
import type { PythonRuleResult } from './rules/python/rule-python';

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

  // 3. Register the side panel
  const panel = new RefactorSensePanel(context.extensionUri);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(RefactorSensePanel.viewId, panel)
  );

  // 4. Scan on Save — run automatically when a Java or Python file is saved
  context.subscriptions.push(
    vscode.workspace.onDidSaveTextDocument(doc => {
      if (doc.languageId === 'java' || doc.languageId === 'python') {
        vscode.commands.executeCommand('refactorsense.run');
      }
    })
  );

  // 5. Track the last active Java/Python editor so the panel button always
  //    has a target even when the webview has stolen focus from the editor.
  let lastJavaOrPythonEditor: vscode.TextEditor | undefined =
    vscode.window.activeTextEditor?.document.languageId === 'java' ||
    vscode.window.activeTextEditor?.document.languageId === 'python'
      ? vscode.window.activeTextEditor
      : undefined;

  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor(editor => {
      if (editor && (editor.document.languageId === 'java' || editor.document.languageId === 'python')) {
        lastJavaOrPythonEditor = editor;
        statusBarItem.show();
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('refactorsense.hello', () => {
      vscode.window.showInformationMessage(
        `RefactorSense is running in ${vscode.env.appName} (version ${vscode.version})`
      );
    }),

    // Open a Java or Python file and run — triggered from the panel "Open & Run" button
    vscode.commands.registerCommand('refactorsense.openAndRun', async () => {
      const uris = await vscode.window.showOpenDialog({
        canSelectMany: false,
        filters: {
          'Java & Python files': ['java', 'py'],
          'Java files': ['java'],
          'Python files': ['py'],
        },
        title: 'Select a Java file to analyse',
      });
      if (!uris || uris.length === 0) return;
      const doc = await vscode.workspace.openTextDocument(uris[0]);
      await vscode.window.showTextDocument(doc);
      await vscode.commands.executeCommand('refactorsense.run');
    }),

    vscode.commands.registerCommand('refactorsense.run', async () => {
      const logger = getLogger();
      logger.show(true);
      logSection('RefactorSense: Run');

      statusBarItem.text = '$(sync~spin) RefactorSense…';

      // 1. Load active file (Java or Python)
      // When the panel button is clicked the webview has focus, so
      // activeTextEditor is undefined. Fall back to the last known editor.
      const editor = vscode.window.activeTextEditor ?? lastJavaOrPythonEditor;
      if (!editor) {
        panel.post({ type: 'notJava' });
        statusBarItem.text = '$(search) RefactorSense';
        vscode.window.showErrorMessage('No active editor — open a Java or Python file first.');
        return;
      }

      const langId   = editor.document.languageId;
      const filePath = editor.document.uri.fsPath;
      const source   = editor.document.getText();
      const isPython = langId === 'python';
      const isJava   = langId === 'java';

      panel.post({ type: 'running', language: isPython ? 'python' : 'java' });

      if (!isJava && !isPython) {
        panel.post({ type: 'notJava' });
        statusBarItem.text = '$(search) RefactorSense';
        vscode.window.showErrorMessage(`RefactorSense supports Java and Python. Active file is "${langId}".`);
        return;
      }

      log(`File: ${filePath} (${langId})`);

      // 2. Parse
      let results: RuleResult[] = [];

      if (isJava) {
        // ── Java path ──────────────────────────────────────────────
        let tree: Awaited<ReturnType<typeof parseJava>>;
        try {
          tree = await parseJava(source);
        } catch (err) {
          const msg = `Parser failed: ${err instanceof Error ? err.stack : String(err)}`;
          log(msg);
          statusBarItem.text = '$(error) RefactorSense';
          vscode.window.showErrorMessage(msg);
          return;
        }

        const syntaxResult = await checkSyntax(source);
        if (!syntaxResult.ok) {
          const first = syntaxResult.errors[0];
          log(`Syntax error at line ${first.line}: ${first.message}`);
          panel.post({ type: 'parseError', line: first.line, message: first.message });
          statusBarItem.text = '$(error) Syntax error';
          vscode.window.showErrorMessage(`RefactorSense blocked: syntax error at line ${first.line}`);
          return;
        }
        log('Syntax: OK');

        const config = readConfig();
        logSection('Rule results');
        for (const rule of registry) {
          if (config.disabledRules.includes(rule.id)) { log(`${rule.id}: SKIPPED`); continue; }
          try {
            const findings = rule.check(tree, source, config.ruleOptions);
            const passed = findings.length === 0;
            results.push({ ruleId: rule.id, title: rule.title, category: rule.category, passed, findings });
            log(`${rule.id}: ${passed ? 'PASSED' : `FAILED (${findings.length})`}`);
            if (!passed) for (const f of findings) log(`  → line ${f.line}: ${f.message}`);
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            results.push({ ruleId: rule.id, title: rule.title, category: rule.category, passed: false,
              findings: [{ ruleId: rule.id, line: 0, column: 0, message: `Rule error: ${msg}` }] });
            log(`${rule.id}: ERROR — ${msg}`);
          }
        }

        const gate = runGate(results, config.minPassCount);
        logSection('Gate decision');
        log(`${gate.passedCount} of ${gate.totalCount} passed — minimum is ${gate.minPass}`);
        log(`Gate: ${gate.allowed ? 'ALLOWED' : 'BLOCKED'}`);
        updateDiagnostics(filePath, gate);
        updateStatusBar(gate);
        panel.post({ type: 'gateResult', data: gate });

        if (gate.allowed) {
          vscode.window.showInformationMessage(`RefactorSense: ${gate.passedCount}/${gate.totalCount} passed — running file…`);
          runJavaFile(filePath);
        } else {
          vscode.window.showWarningMessage(`RefactorSense blocked: ${gate.passedCount}/${gate.totalCount} passed (need ${gate.minPass})`);
        }

      } else {
        // ── Python path ────────────────────────────────────────────
        let tree: Awaited<ReturnType<typeof parsePython>>;
        try {
          tree = await parsePython(source);
        } catch (err) {
          const msg = `Python parser failed: ${err instanceof Error ? err.stack : String(err)}`;
          log(msg);
          statusBarItem.text = '$(error) RefactorSense';
          vscode.window.showErrorMessage(msg);
          return;
        }

        // Check Python syntax using the shared tree-based checker
        const pySyntaxResult = checkSyntaxFromTree(tree);
        if (!pySyntaxResult.ok) {
          const first = pySyntaxResult.errors[0];
          log(`Syntax error at line ${first.line}: ${first.message}`);
          panel.post({ type: 'parseError', line: first.line, message: first.message });
          statusBarItem.text = '$(error) Syntax error';
          vscode.window.showErrorMessage(`RefactorSense blocked: syntax error at line ${first.line}`);
          return;
        }
        log('Syntax: OK');

        const config = readConfig();
        const pyResults: PythonRuleResult[] = [];
        logSection('Python rule results');

        for (const rule of pythonRegistry) {
          // 1.2: respect disabledRules — skip and exclude from total
          if (config.disabledRules.includes(rule.id)) {
            log(`${rule.id}: SKIPPED (disabled)`);
            continue;
          }
          try {
            const findings = rule.check(tree, source, config.ruleOptions);
            const passed = findings.length === 0;
            // 1.3: carry category through from PythonRule
            pyResults.push({ ruleId: rule.id, title: rule.title,
                             category: rule.category, passed, findings });
            log(`${rule.id}: ${passed ? 'PASSED' : `FAILED (${findings.length})`}`);
            if (!passed) for (const f of findings) log(`  → line ${f.line}: ${f.message}`);
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            pyResults.push({ ruleId: rule.id, title: rule.title, category: rule.category,
              passed: false,
              findings: [{ ruleId: rule.id, line: 0, column: 0, message: `Rule error: ${msg}` }] });
            log(`${rule.id}: ERROR — ${msg}`);
          }
        }

        // 1.3: use actual category, not hardcoded 'quality'
        results = pyResults.map(r => ({
          ruleId: r.ruleId, title: r.title,
          category: r.category,
          passed: r.passed, findings: r.findings,
        }));

        const gate = runGate(results, config.minPassCount);
        logSection('Gate decision');
        log(`${gate.passedCount} of ${gate.totalCount} passed — minimum is ${gate.minPass}`);
        log(`Gate: ${gate.allowed ? 'ALLOWED' : 'BLOCKED'}`);
        updateDiagnostics(filePath, gate);
        updateStatusBar(gate);
        panel.post({ type: 'gateResult', data: gate });

        if (gate.allowed) {
          vscode.window.showInformationMessage(`RefactorSense: ${gate.passedCount}/${gate.totalCount} passed — running file…`);
          runPythonFile(filePath);
        } else {
          vscode.window.showWarningMessage(`RefactorSense blocked: ${gate.passedCount}/${gate.totalCount} passed (need ${gate.minPass})`);
        }
      }
    })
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
  diagnosticCollection.clear();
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
  diagnosticCollection?.dispose();
  statusBarItem?.dispose();
}
