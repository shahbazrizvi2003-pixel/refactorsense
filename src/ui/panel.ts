import * as vscode from 'vscode';
import type { GateResult } from '../gate/gate';

export type PanelMessage =
  | { type: 'gateResult'; data: GateResult }
  | { type: 'parseError'; line: number; message: string }
  | { type: 'notJava' }
  | { type: 'running' };

/**
 * WebviewViewProvider for the RefactorSense side panel.
 * Registered as "refactorsense.panel" in package.json.
 */
export class RefactorSensePanel implements vscode.WebviewViewProvider {
  public static readonly viewId = 'refactorsense.panel';

  private view?: vscode.WebviewView;

  constructor(private readonly extensionUri: vscode.Uri) {}

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.extensionUri],
    };

    webviewView.webview.html = this.buildHtml(webviewView.webview);

    // Handle click-to-jump messages from the webview
    webviewView.webview.onDidReceiveMessage((msg: { type: string; line: number }) => {
      if (msg.type === 'jumpToLine') {
        const editor = vscode.window.activeTextEditor;
        if (editor && msg.line > 0) {
          const pos = new vscode.Position(msg.line - 1, 0);
          editor.selection = new vscode.Selection(pos, pos);
          editor.revealRange(
            new vscode.Range(pos, pos),
            vscode.TextEditorRevealType.InCenter
          );
          vscode.window.showTextDocument(editor.document);
        }
      }
    });
  }

  /** Send a message to the webview. No-ops if the panel isn't visible yet. */
  post(message: PanelMessage): void {
    if (this.view) {
      void this.view.webview.postMessage(message);
    }
  }

  private buildHtml(_webview: vscode.Webview): string {
    // Use a nonce for the script-src CSP
    const nonce = Array.from({ length: 16 }, () =>
      Math.floor(Math.random() * 256)
        .toString(16)
        .padStart(2, '0')
    ).join('');

    return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy"
        content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>RefactorSense</title>
  <style>
    /* Use VS Code CSS variables so the panel respects light/dark themes */
    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      color: var(--vscode-foreground);
      background: var(--vscode-sideBar-background);
      padding: 10px;
    }

    #branding {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 4px 10px;
      border-bottom: 1px solid var(--vscode-panel-border, #444);
      margin-bottom: 10px;
    }
    #branding .logo {
      font-size: 1.5em;
      line-height: 1;
    }
    #branding .title-block {
      flex: 1;
    }
    #branding .title-block h1 {
      font-size: 1em;
      font-weight: 700;
      letter-spacing: 0.03em;
      color: var(--vscode-foreground);
    }
    #branding .title-block .subtitle {
      font-size: 0.72em;
      color: var(--vscode-descriptionForeground);
      margin-top: 1px;
    }

    #header {
      padding: 8px 10px;
      border-radius: 4px;
      font-weight: 600;
      font-size: 1.05em;
      margin-bottom: 10px;
    }
    #header.allowed {
      background: var(--vscode-testing-iconPassed, #2d7d2d);
      color: #fff;
    }
    #header.blocked {
      background: var(--vscode-testing-iconFailed, #c0392b);
      color: #fff;
    }
    #header.idle {
      background: var(--vscode-badge-background);
      color: var(--vscode-badge-foreground);
    }

    .section-title {
      font-size: 0.8em;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--vscode-descriptionForeground);
      margin: 10px 0 4px;
    }

    .finding {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      padding: 4px 6px;
      border-radius: 3px;
      margin-bottom: 2px;
      font-size: 0.9em;
      cursor: default;
    }
    .finding.passed {
      color: var(--vscode-testing-iconPassed, #2d7d2d);
    }
    .finding.failed {
      color: var(--vscode-errorForeground, #c0392b);
      cursor: pointer;
    }
    .finding.failed:hover {
      background: var(--vscode-list-hoverBackground);
    }

    .badge {
      flex-shrink: 0;
      font-size: 0.75em;
      font-weight: 700;
      padding: 1px 4px;
      border-radius: 3px;
      background: var(--vscode-badge-background);
      color: var(--vscode-badge-foreground);
    }

    .detail {
      flex: 1;
    }
    .line-hint {
      font-size: 0.8em;
      color: var(--vscode-descriptionForeground);
      margin-top: 1px;
    }

    #error-box {
      background: var(--vscode-inputValidation-errorBackground);
      border: 1px solid var(--vscode-inputValidation-errorBorder);
      border-radius: 4px;
      padding: 8px 10px;
      font-size: 0.9em;
      display: none;
    }

    #footer {
      margin-top: 16px;
      padding-top: 8px;
      border-top: 1px solid var(--vscode-panel-border, #444);
      font-size: 0.7em;
      color: var(--vscode-descriptionForeground);
      text-align: center;
    }
  </style>
</head>
<body>
  <div id="branding">
    <div class="logo">&#9881;</div>
    <div class="title-block">
      <h1>RefactorSense</h1>
      <div class="subtitle">Java Static Analyser &nbsp;&bull;&nbsp; SE06, UIT University</div>
    </div>
  </div>
  <div id="header" class="idle">Open a Java file and run RefactorSense: Run</div>
  <div id="error-box"></div>
  <div id="results"></div>
  <div id="footer">Developed by Shahbaz Rizvi &nbsp;&bull;&nbsp; Supervisor: Dr. Farrukh Waheed</div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const header  = document.getElementById('header');
    const errorBox = document.getElementById('error-box');
    const results  = document.getElementById('results');

    function escHtml(s) {
      return String(s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function jumpTo(line) {
      vscode.postMessage({ type: 'jumpToLine', line });
    }

    function renderGateResult(data) {
      errorBox.style.display = 'none';

      if (data.parseError) {
        header.className = 'blocked';
        header.textContent = 'Blocked — syntax error';
        errorBox.style.display = 'block';
        errorBox.textContent = 'Syntax error at line ' + data.parseError.line + ': ' + data.parseError.message;
        results.innerHTML = '';
        return;
      }

      const allowed = data.allowed;
      header.className = allowed ? 'allowed' : 'blocked';
      header.textContent = allowed
        ? '\u2713 Allowed \u2014 ' + data.passedCount + ' of ' + data.totalCount + ' passed'
        : '\u2717 Blocked \u2014 ' + data.passedCount + ' of ' + data.totalCount + ' passed (need ' + data.minPass + ')';

      const passed = data.results.filter(r => r.passed);
      const failed = data.results.filter(r => !r.passed);

      let html = '';

      if (failed.length > 0) {
        html += '<div class="section-title">Failed (' + failed.length + ')</div>';
        for (const r of failed) {
          for (const f of r.findings) {
            html += '<div class="finding failed" onclick="jumpTo(' + f.line + ')" title="Click to jump to line ' + f.line + '">';
            html += '<span class="badge">' + escHtml(r.ruleId) + '</span>';
            html += '<div class="detail">';
            html += '<div>' + escHtml(f.message) + '</div>';
            html += '<div class="line-hint">line ' + f.line + '</div>';
            html += '</div></div>';
          }
        }
      }

      if (passed.length > 0) {
        html += '<div class="section-title">Passed (' + passed.length + ')</div>';
        for (const r of passed) {
          html += '<div class="finding passed">';
          html += '<span class="badge">' + escHtml(r.ruleId) + '</span>';
          html += '<div class="detail">' + escHtml(r.title) + '</div>';
          html += '</div>';
        }
      }

      results.innerHTML = html;
    }

    window.addEventListener('message', event => {
      const msg = event.data;
      if (msg.type === 'gateResult') {
        renderGateResult(msg.data);
      } else if (msg.type === 'parseError') {
        header.className = 'blocked';
        header.textContent = '\u2717 Blocked \u2014 syntax error';
        errorBox.style.display = 'block';
        errorBox.textContent = 'Syntax error at line ' + msg.line + ': ' + msg.message;
        results.innerHTML = '';
      } else if (msg.type === 'notJava') {
        header.className = 'idle';
        header.textContent = 'Not a Java file';
        errorBox.style.display = 'none';
        results.innerHTML = '';
      } else if (msg.type === 'running') {
        header.className = 'idle';
        header.textContent = 'Running\u2026';
        errorBox.style.display = 'none';
        results.innerHTML = '';
      }
    });
  </script>
</body>
</html>`;
  }
}
