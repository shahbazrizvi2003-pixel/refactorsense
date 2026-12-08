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
import type { RuleResult } from './rules/rule';

export function activate(context: vscode.ExtensionContext): void {
  // Wrap parser config in try/catch — a bad path at startup must not crash
  // the whole extension host (which causes the F5 window to close instantly).
  try {
    configureParser({
      coreWasmPath: vscode.Uri.joinPath(
        context.extensionUri,
        'wasm',
        'web-tree-sitter.wasm'
      ).fsPath,
      grammarWasmPath: vscode.Uri.joinPath(
        context.extensionUri,
        'wasm',
        'tree-sitter-java.wasm'
      ).fsPath,
    });
  } catch (err) {
    // Log but don't crash — the error will surface when Run is invoked.
    console.error('[RefactorSense] configureParser failed:', err);
  }

  // Register the side panel
  const panel = new RefactorSensePanel(context.extensionUri);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(RefactorSensePanel.viewId, panel)
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('refactorsense.hello', () => {
      vscode.window.showInformationMessage(
        `RefactorSense is running in ${vscode.env.appName} (version ${vscode.version})`
      );
    }),

    vscode.commands.registerCommand('refactorsense.run', async () => {
      const logger = getLogger();
      logger.show(true);
      logSection('RefactorSense: Run');

      panel.post({ type: 'running' });

      // 1. Load the active Java file
      let doc: ReturnType<typeof loadActiveJavaFile>;
      try {
        doc = loadActiveJavaFile();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        log(`Aborted: ${msg}`);
        panel.post({ type: 'notJava' });
        vscode.window.showErrorMessage(msg);
        return;
      }
      log(`File: ${doc.filePath}`);

      // 2. Parse and check for syntax errors
      let tree: Awaited<ReturnType<typeof parseJava>>;
      try {
        tree = await parseJava(doc.source);
      } catch (err) {
        const msg = `Parser failed: ${err instanceof Error ? err.stack : String(err)}`;
        log(msg);
        vscode.window.showErrorMessage(msg);
        return;
      }

      const syntaxResult = await checkSyntax(doc.source);
      if (!syntaxResult.ok) {
        const first = syntaxResult.errors[0];
        log(`Syntax error at line ${first.line}: ${first.message}`);
        log('Gate: BLOCKED (syntax error)');
        panel.post({ type: 'parseError', line: first.line, message: first.message });
        vscode.window.showErrorMessage(
          `RefactorSense blocked: syntax error at line ${first.line}`
        );
        return;
      }
      log('Syntax: OK');

      // 3. Run all enabled rules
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
          log(
            `${rule.id} [${rule.title}]: ${passed ? 'PASSED' : `FAILED (${findings.length} finding${findings.length > 1 ? 's' : ''})`}`
          );
          if (!passed) {
            for (const f of findings) {
              log(`  → line ${f.line}: ${f.message}`);
            }
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          results.push({
            ruleId: rule.id,
            title: rule.title,
            category: rule.category,
            passed: false,
            findings: [{ ruleId: rule.id, line: 0, column: 0, message: `Rule error: ${msg}` }],
          });
          log(`${rule.id}: ERROR — ${msg}`);
        }
      }

      // 4. Gate decision
      const gate = runGate(results, config.minPassCount);
      logSection('Gate decision');
      log(`${gate.passedCount} of ${gate.totalCount} passed — minimum is ${gate.minPass}`);
      log(`Gate: ${gate.allowed ? 'ALLOWED' : 'BLOCKED'}`);

      // 5. Post to panel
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

export function deactivate(): void {}
