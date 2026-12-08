import * as vscode from 'vscode';
import type { GateResult } from '../gate/gate';

export type PanelMessage =
  | { type: 'gateResult'; data: GateResult }
  | { type: 'parseError'; line: number; message: string }
  | { type: 'notJava' }
  | { type: 'running' };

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
    webviewView.webview.html = this.buildHtml();

    webviewView.webview.onDidReceiveMessage((msg: { type: string; line?: number }) => {
      if (msg.type === 'jumpToLine' && msg.line) {
        const editor = vscode.window.activeTextEditor;
        if (editor && msg.line > 0) {
          const pos = new vscode.Position(msg.line - 1, 0);
          editor.selection = new vscode.Selection(pos, pos);
          editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenter);
          vscode.window.showTextDocument(editor.document);
        }
      } else if (msg.type === 'openAndRun') {
        vscode.commands.executeCommand('refactorsense.openAndRun');
      } else if (msg.type === 'runCurrent') {
        vscode.commands.executeCommand('refactorsense.run');
      }
    });
  }

  post(message: PanelMessage): void {
    if (this.view) {
      void this.view.webview.postMessage(message);
    }
  }

  private buildHtml(): string {
    const nonce = Array.from({ length: 16 }, () =>
      Math.floor(Math.random() * 256).toString(16).padStart(2, '0')
    ).join('');

    return /* html */`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta http-equiv="Content-Security-Policy"
        content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>RefactorSense</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      color: var(--vscode-foreground);
      background: var(--vscode-sideBar-background);
      padding: 10px;
    }

    /* ── Branding ── */
    #branding {
      display: flex; align-items: center; gap: 8px;
      padding: 8px 4px 10px;
      border-bottom: 1px solid var(--vscode-panel-border, #444);
      margin-bottom: 10px;
    }
    #branding .logo { font-size: 1.6em; line-height: 1; }
    #branding h1 { font-size: 1em; font-weight: 700; }
    #branding .sub { font-size: 0.7em; color: var(--vscode-descriptionForeground); }

    /* ── Action buttons ── */
    .btn-row { display: flex; gap: 6px; margin-bottom: 10px; }
    button {
      flex: 1;
      padding: 5px 8px;
      border: none;
      border-radius: 3px;
      cursor: pointer;
      font-size: 0.85em;
      font-family: var(--vscode-font-family);
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
    }
    button:hover { background: var(--vscode-button-hoverBackground); }
    button.secondary {
      background: var(--vscode-button-secondaryBackground, #3a3d41);
      color: var(--vscode-button-secondaryForeground, #ccc);
    }
    button.secondary:hover { background: var(--vscode-button-secondaryHoverBackground, #45494e); }

    /* ── Status header ── */
    #header {
      padding: 8px 10px; border-radius: 4px;
      font-weight: 600; font-size: 1em;
      margin-bottom: 10px;
    }
    #header.allowed { background: var(--vscode-testing-iconPassed, #2d7d2d); color: #fff; }
    #header.blocked { background: var(--vscode-testing-iconFailed, #c0392b); color: #fff; }
    #header.idle    { background: var(--vscode-badge-background); color: var(--vscode-badge-foreground); }
    #header.running { background: var(--vscode-badge-background); color: var(--vscode-badge-foreground); }

    /* ── Error box ── */
    #error-box {
      background: var(--vscode-inputValidation-errorBackground);
      border: 1px solid var(--vscode-inputValidation-errorBorder);
      border-radius: 4px; padding: 8px 10px;
      font-size: 0.88em; display: none; margin-bottom: 8px;
    }

    /* ── Findings ── */
    .section-title {
      font-size: 0.75em; text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--vscode-descriptionForeground);
      margin: 10px 0 4px;
    }
    .finding {
      display: flex; align-items: flex-start; gap: 6px;
      padding: 4px 6px; border-radius: 3px;
      margin-bottom: 2px; font-size: 0.88em;
    }
    .finding.passed { color: var(--vscode-testing-iconPassed, #2d7d2d); }
    .finding.failed { color: var(--vscode-errorForeground, #f44747); cursor: pointer; }
    .finding.failed:hover { background: var(--vscode-list-hoverBackground); }
    .badge {
      flex-shrink: 0; font-size: 0.72em; font-weight: 700;
      padding: 1px 4px; border-radius: 3px;
      background: var(--vscode-badge-background);
      color: var(--vscode-badge-foreground);
    }
    .detail { flex: 1; }
    .line-hint { font-size: 0.78em; color: var(--vscode-descriptionForeground); margin-top: 1px; }

    /* ── What we built ── */
    #built {
      margin-top: 14px;
      border-top: 1px solid var(--vscode-panel-border, #444);
      padding-top: 10px;
    }
    #built .built-title {
      font-size: 0.75em; text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--vscode-descriptionForeground);
      margin-bottom: 6px;
    }
    .rule-row {
      display: flex; align-items: center; gap: 6px;
      font-size: 0.8em; padding: 2px 0;
      color: var(--vscode-foreground);
    }
    .rule-row .dot {
      width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0;
      background: var(--vscode-testing-iconPassed, #2d7d2d);
    }

    /* ── Footer ── */
    #footer {
      margin-top: 14px; padding-top: 8px;
      border-top: 1px solid var(--vscode-panel-border, #444);
      font-size: 0.68em; color: var(--vscode-descriptionForeground);
      text-align: center;
    }
  </style>
</head>
<body>

  <!-- Branding -->
  <div id="branding">
    <div class="logo">&#9881;</div>
    <div>
      <h1>RefactorSense</h1>
      <div class="sub">Java Static Analyser &bull; SE06, UIT University</div>
    </div>
  </div>

  <!-- Action buttons -->
  <div class="btn-row">
    <button onclick="runCurrent()">&#9654; Run Current File</button>
    <button class="secondary" onclick="openAndRun()">&#128194; Open &amp; Run</button>
  </div>

  <!-- Status -->
  <div id="header" class="idle">Open a Java file and press Run</div>
  <div id="error-box"></div>
  <div id="results"></div>

  <!-- What we built -->
  <div id="built">
    <div class="built-title">&#10003; What RefactorSense checks</div>
    <div class="rule-row"><div class="dot"></div>RS-P01 &mdash; No string concat in a loop</div>
    <div class="rule-row"><div class="dot"></div>RS-P02 &mdash; No contains() in a loop</div>
    <div class="rule-row"><div class="dot"></div>RS-P03 &mdash; No autoboxing in a loop</div>
    <div class="rule-row"><div class="dot"></div>RS-Q01 &mdash; Nesting depth &le; 3</div>
    <div class="rule-row"><div class="dot"></div>RS-Q02 &mdash; Method length &le; 30 lines</div>
    <div class="rule-row"><div class="dot"></div>RS-Q03 &mdash; No empty catch blocks</div>
    <div class="rule-row"><div class="dot"></div>RS-Q04 &mdash; No unused imports</div>
    <div class="rule-row"><div class="dot"></div>RS-Q05 &mdash; No magic numbers</div>
    <div class="rule-row"><div class="dot"></div>RS-Q06 &mdash; Max 4 parameters</div>
    <div class="rule-row"><div class="dot"></div>RS-Q07 &mdash; Complexity &le; 10</div>
  </div>

  <!-- Footer -->
  <div id="footer">
    Developed by Shahbaz Rizvi &bull; Supervisor: Dr. Farrukh Waheed
  </div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const header   = document.getElementById('header');
    const errorBox = document.getElementById('error-box');
    const results  = document.getElementById('results');

    function runCurrent()  { vscode.postMessage({ type: 'runCurrent' }); }
    function openAndRun()  { vscode.postMessage({ type: 'openAndRun' }); }
    function jumpTo(line)  { vscode.postMessage({ type: 'jumpToLine', line }); }

    function esc(s) {
      return String(s)
        .replace(/&/g,'&amp;').replace(/</g,'&lt;')
        .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    function renderGate(data) {
      errorBox.style.display = 'none';

      if (data.parseError) {
        header.className = 'blocked';
        header.textContent = '\u2717 Blocked \u2014 syntax error';
        errorBox.style.display = 'block';
        errorBox.textContent = 'Line ' + data.parseError.line + ': ' + data.parseError.message;
        results.innerHTML = '';
        return;
      }

      header.className = data.allowed ? 'allowed' : 'blocked';
      header.textContent = data.allowed
        ? '\u2713 Allowed \u2014 ' + data.passedCount + ' of ' + data.totalCount + ' passed'
        : '\u2717 Blocked \u2014 ' + data.passedCount + ' of ' + data.totalCount + ' passed (need ' + data.minPass + ')';

      const failed = data.results.filter(r => !r.passed);
      const passed = data.results.filter(r => r.passed);
      let html = '';

      if (failed.length) {
        html += '<div class="section-title">Failed (' + failed.length + ')</div>';
        for (const r of failed) {
          for (const f of r.findings) {
            html += '<div class="finding failed" onclick="jumpTo(' + f.line + ')" title="Jump to line ' + f.line + '">';
            html += '<span class="badge">' + esc(r.ruleId) + '</span>';
            html += '<div class="detail"><div>' + esc(f.message) + '</div>';
            html += '<div class="line-hint">line ' + f.line + '</div></div></div>';
          }
        }
      }

      if (passed.length) {
        html += '<div class="section-title">Passed (' + passed.length + ')</div>';
        for (const r of passed) {
          html += '<div class="finding passed"><span class="badge">' + esc(r.ruleId) + '</span>';
          html += '<div class="detail">' + esc(r.title) + '</div></div>';
        }
      }

      results.innerHTML = html;
    }

    window.addEventListener('message', e => {
      const m = e.data;
      if (m.type === 'gateResult') {
        renderGate(m.data);
      } else if (m.type === 'parseError') {
        header.className = 'blocked';
        header.textContent = '\u2717 Blocked \u2014 syntax error';
        errorBox.style.display = 'block';
        errorBox.textContent = 'Line ' + m.line + ': ' + m.message;
        results.innerHTML = '';
      } else if (m.type === 'notJava') {
        header.className = 'idle';
        header.textContent = 'Not a Java file — open a .java file';
        errorBox.style.display = 'none';
        results.innerHTML = '';
      } else if (m.type === 'running') {
        header.className = 'running';
        header.textContent = 'Analysing\u2026';
        errorBox.style.display = 'none';
        results.innerHTML = '';
      }
    });
  </script>
</body>
</html>`;
  }
}
