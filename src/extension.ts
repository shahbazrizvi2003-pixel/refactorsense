import * as vscode from 'vscode';
import { configureParser } from './parser/java-parser';
import { checkSyntax } from './parser/syntax-check';
import { parseJava } from './parser/java-parser';
import { registry } from './rules/registry';
import { runGate } from './gate/gate';
import { loadActiveJavaFile } from './loader';
import { runJavaFile } from './runner/runner';
import { log, logSection, getLogger } from './logger';
import { readConfig } from './config';
import { RefactorSensePanel } from './ui/panel';
import type { GateResult } from './gate/gate';
import type { RuleResult } from './rules/rule';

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

  // 4. Scan on Save — run automatically when a Java file is saved
  context.subscriptions.push(
    vscode.workspace.onDidSaveTextDocument(doc => {
      if (doc.languageId === 'java') {
        vscode.commands.executeCommand('refactorsense.run');
      }
    })
  );

  // 5. Update status bar visibility based on active editor
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor(editor => {
      if (editor?.document.languageId === 'java') {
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

    // Open a Java file and run — triggered from the panel "Open & Run" button
    vscode.commands.registerCommand('refactorsense.openAndRun', async () => {
      const uris = await vscode.window.showOpenDialog({
        canSelectMany: false,
        filters: { 'Java files': ['java'] },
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

      panel.post({ type: 'running' });
      statusBarItem.text = '$(sync~spin) RefactorSense…';

      // 1. Load active Java file
      let doc: ReturnType<typeof loadActiveJavaFile>;
      try {
        doc = loadActiveJavaFile();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        log(`Aborted: ${msg}`);
        panel.post({ type: 'notJava' });
        statusBarItem.text = '$(search) RefactorSense';
        vscode.window.showErrorMessage(msg);
        return;
      }
      log(`File: ${doc.filePath}`);

      // 2. Parse
      let tree: Awaited<ReturnType<typeof parseJava>>;
      try {
        tree = await parseJava(doc.source);
      } catch (err) {
        const msg = `Parser failed: ${err instanceof Error ? err.stack : String(err)}`;
        log(msg);
        statusBarItem.text = '$(error) RefactorSense';
        vscode.window.showErrorMessage(msg);
        return;
      }

      // 3. Syntax check
      const syntaxResult = await checkSyntax(doc.source);
      if (!syntaxResult.ok) {
        const first = syntaxResult.errors[0];
        log(`Syntax error at line ${first.line}: ${first.message}`);
        panel.post({ type: 'parseError', line: first.line, message: first.message });
        statusBarItem.text = '$(error) Syntax error';
        vscode.window.showErrorMessage(
          `RefactorSense blocked: syntax error at line ${first.line}`
        );
        return;
      }
      log('Syntax: OK');

      // 4. Run all enabled rules
      const config = readConfig();
      const results: RuleResult[] = [];
      logSection('Rule results');

      for (const rule of registry) {
        if (config.disabledRules.includes(rule.id)) {
          log(`${rule.id} [${rule.title}]: SKIPPED (disabled)`);
          continue;
        }
        try {
          const findings = rule.check(tree, doc.source, config.ruleOptions);
          const passed = findings.length === 0;
          results.push({ ruleId: rule.id, title: rule.title, category: rule.category, passed, findings });
          log(`${rule.id} [${rule.title}]: ${passed ? 'PASSED' : `FAILED (${findings.length} finding${findings.length > 1 ? 's' : ''})`}`);
          if (!passed) {
            for (const f of findings) log(`  → line ${f.line}: ${f.message}`);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          results.push({
            ruleId: rule.id, title: rule.title, category: rule.category,
            passed: false,
            findings: [{ ruleId: rule.id, line: 0, column: 0, message: `Rule error: ${msg}` }],
          });
          log(`${rule.id}: ERROR — ${msg}`);
        }
      }

      // 5. Gate
      const gate = runGate(results, config.minPassCount);
      logSection('Gate decision');
      log(`${gate.passedCount} of ${gate.totalCount} passed — minimum is ${gate.minPass}`);
      log(`Gate: ${gate.allowed ? 'ALLOWED' : 'BLOCKED'}`);

      // 6. Update problem markers (red underlines in editor)
      updateDiagnostics(doc.filePath, gate);

      // 7. Update status bar
      updateStatusBar(gate);

      // 8. Post to panel
      panel.post({ type: 'gateResult', data: gate });

      if (gate.allowed) {
        vscode.window.showInformationMessage(
          `RefactorSense: ${gate.passedCount}/${gate.totalCount} passed — running file…`
        );
        runJavaFile(doc.filePath);
      } else {
        vscode.window.showWarningMessage(
          `RefactorSense blocked: only ${gate.passedCount} of ${gate.totalCount} rules passed (minimum ${gate.minPass})`
        );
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
