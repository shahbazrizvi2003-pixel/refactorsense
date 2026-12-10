import * as vscode from 'vscode';
import type { GateResult } from '../gate/gate';

export type PanelMessage =
  | { type: 'gateResult'; data: GateResult }
  | { type: 'parseError'; line: number; message: string }
  | { type: 'notJava' }
  | { type: 'running'; language: 'java' | 'python' };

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

    // Handle all messages from the webview buttons
    webviewView.webview.onDidReceiveMessage((msg: { type: string; line?: number }) => {
      switch (msg.type) {
        case 'runCurrent':
          // Run the currently open file
          void vscode.commands.executeCommand('refactorsense.run');
          break;

        case 'openAndRun':
          // Open file picker then run
          void vscode.commands.executeCommand('refactorsense.openAndRun');
          break;

        case 'jumpToLine':
          if (msg.line && msg.line > 0) {
            const editor = vscode.window.activeTextEditor;
            if (editor) {
              const pos = new vscode.Position(msg.line - 1, 0);
              editor.selection = new vscode.Selection(pos, pos);
              editor.revealRange(
                new vscode.Range(pos, pos),
                vscode.TextEditorRevealType.InCenter
              );
              void vscode.window.showTextDocument(editor.document);
            }
          }
          break;
      }
    });
  }

  /** Send a result to the webview — called after every run. */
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
    #branding .logo { font-size: 1.6em; }
    #branding h1 { font-size: 1em; font-weight: 700; }
    #branding .sub { font-size: 0.7em; color: var(--vscode-descriptionForeground); margin-top: 2px; }

    /* ── Buttons ── */
    .btn-row { display: flex; gap: 6px; margin-bottom: 10px; }
    button {
      flex: 1; padding: 6px 8px; border: none; border-radius: 3px;
      cursor: pointer; font-size: 0.85em;
      font-family: var(--vscode-font-family);
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      transition: opacity 0.1s;
    }
    button:hover { opacity: 0.85; }
    button:active { opacity: 0.7; }
    button.secondary {
      background: var(--vscode-button-secondaryBackground, #3a3d41);
      color: var(--vscode-button-secondaryForeground, #ccc);
    }

    /* ── Status header ── */
    #header {
      padding: 8px 10px; border-radius: 4px;
      font-weight: 600; font-size: 1em; margin-bottom: 10px;
      transition: background 0.2s;
    }
    #header.allowed  { background: #2d7d2d; color: #fff; }
    #header.blocked  { background: #c0392b; color: #fff; }
    #header.idle     { background: var(--vscode-badge-background); color: var(--vscode-badge-foreground); }
    #header.running  { background: #1a5276; color: #fff; }

    /* ── Error box ── */
    #error-box {
      background: var(--vscode-inputValidation-errorBackground, #5a1d1d);
      border: 1px solid var(--vscode-inputValidation-errorBorder, #be1100);
      border-radius: 4px; padding: 8px 10px;
      font-size: 0.88em; display: none; margin-bottom: 8px;
      color: var(--vscode-foreground);
    }

    /* ── Results ── */
    .section-title {
      font-size: 0.75em; text-transform: uppercase; letter-spacing: 0.08em;
      color: var(--vscode-descriptionForeground); margin: 10px 0 4px;
    }
    .finding {
      display: flex; align-items: flex-start; gap: 6px;
      padding: 5px 6px; border-radius: 3px; margin-bottom: 2px; font-size: 0.88em;
    }
    .finding.passed { color: #4caf50; }
    .finding.failed { color: #f44747; cursor: pointer; }
    .finding.failed:hover { background: var(--vscode-list-hoverBackground); border-radius: 3px; }
    .badge {
      flex-shrink: 0; font-size: 0.72em; font-weight: 700;
      padding: 1px 5px; border-radius: 3px;
      background: var(--vscode-badge-background);
      color: var(--vscode-badge-foreground);
    }
    .detail { flex: 1; line-height: 1.4; }
    .line-hint { font-size: 0.78em; color: var(--vscode-descriptionForeground); margin-top: 1px; }

    /* ── Category grouping (Option B) ── */
    .cat-header {
      display: flex; align-items: center; gap: 6px;
      margin: 12px 0 4px; padding: 4px 0;
      border-bottom: 1px solid var(--vscode-panel-border, #444);
    }
    .cat-icon { font-size: 1em; }
    .cat-label {
      font-size: 0.8em; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; flex: 1;
    }
    .cat-score { font-size: 0.75em; display: flex; gap: 6px; }
    .score-fail { color: #f44747; font-weight: 600; }
    .score-pass { color: #4caf50; font-weight: 600; }

    .rule-item {
      display: flex; align-items: flex-start; gap: 6px;
      padding: 4px 6px; border-radius: 3px; margin-bottom: 2px;
      font-size: 0.85em;
    }
    .rule-icon { flex-shrink: 0; font-size: 0.9em; margin-top: 1px; width: 14px; }
    .rule-id {
      flex-shrink: 0; font-size: 0.72em; font-weight: 700;
      padding: 1px 5px; border-radius: 3px; margin-top: 1px;
      background: var(--vscode-badge-background);
      color: var(--vscode-badge-foreground);
    }
    .rule-detail { flex: 1; }
    .rule-title  { flex: 1; color: var(--vscode-descriptionForeground); }
    .rule-msg    { line-height: 1.4; }
    .rule-line   { font-size: 0.78em; color: var(--vscode-descriptionForeground); margin-top: 1px; }

    .rule-pass { color: #4caf50; }
    .rule-fail { color: #f44747; cursor: pointer; }
    .rule-fail:hover { background: var(--vscode-list-hoverBackground); }

    /* ── Rule list ── */
    #rules-list {
      margin-top: 14px;
      border-top: 1px solid var(--vscode-panel-border, #444);
      padding-top: 10px;
    }
    .rules-title {
      font-size: 0.75em; text-transform: uppercase; letter-spacing: 0.08em;
      color: var(--vscode-descriptionForeground); margin-bottom: 6px;
    }
    .rule-row {
      display: flex; align-items: center; gap: 7px;
      font-size: 0.8em; padding: 2px 0;
    }
    .dot { width: 7px; height: 7px; border-radius: 50%; background: #4caf50; flex-shrink: 0; }

    /* ── Footer ── */
    #footer {
      margin-top: 14px; padding-top: 8px;
      border-top: 1px solid var(--vscode-panel-border, #444);
      font-size: 0.68em; color: var(--vscode-descriptionForeground); text-align: center;
    }
  </style>
</head>
<body>

  <div id="branding">
    <div class="logo">&#9881;</div>
    <div>
      <h1>RefactorSense</h1>
      <div class="sub">Java &amp; Python Static Analyser</div>
    </div>
  </div>

  <div class="btn-row">
    <button id="btn-run">&#9654;&nbsp; Run Current File</button>
    <button id="btn-open" class="secondary">&#128194;&nbsp; Open &amp; Run</button>
    <button id="btn-refresh" class="secondary" title="Re-run analysis on current file">&#8635;&nbsp; Refresh</button>
  </div>

  <div id="header" class="idle">Open a Java or Python file and press Run</div>
  <div id="error-box"></div>
  <div id="results"></div>

  <div id="rules-list">
    <div class="rules-title">&#10003; Java Rules (10)</div>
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

    <div class="rules-title" style="margin-top:10px">&#10003; Python Rules (8)</div>
    <div class="rule-row"><div class="dot" style="background:#2196f3"></div>PY-P01 &mdash; No string concat in a loop</div>
    <div class="rule-row"><div class="dot" style="background:#2196f3"></div>PY-Q01 &mdash; Nesting depth &le; 3</div>
    <div class="rule-row"><div class="dot" style="background:#2196f3"></div>PY-Q02 &mdash; Function length &le; 30 lines</div>
    <div class="rule-row"><div class="dot" style="background:#2196f3"></div>PY-Q03 &mdash; No bare except clauses</div>
    <div class="rule-row"><div class="dot" style="background:#2196f3"></div>PY-Q04 &mdash; No unused imports</div>
    <div class="rule-row"><div class="dot" style="background:#2196f3"></div>PY-Q05 &mdash; No magic numbers</div>
    <div class="rule-row"><div class="dot" style="background:#2196f3"></div>PY-Q06 &mdash; Max 4 parameters</div>
    <div class="rule-row"><div class="dot" style="background:#2196f3"></div>PY-Q07 &mdash; Complexity &le; 10</div>
  </div>

  <div id="footer">
    Developed by Shahbaz Rizvi
  </div>

  <script nonce="${nonce}">
    const vscode    = acquireVsCodeApi();
    const header    = document.getElementById('header');
    const errorBox  = document.getElementById('error-box');
    const results   = document.getElementById('results');
    const rulesList = document.getElementById('rules-list');

    // ── Button handlers ─────────────────────────────────────────────
    document.getElementById('btn-run').addEventListener('click', function() {
      header.className = 'running';
      header.textContent = 'Analysing current file\u2026';
      errorBox.style.display = 'none';
      results.innerHTML = '';
      vscode.postMessage({ type: 'runCurrent' });
    });
    document.getElementById('btn-open').addEventListener('click', function() {
      header.className = 'running';
      header.textContent = 'Opening file\u2026';
      errorBox.style.display = 'none';
      results.innerHTML = '';
      vscode.postMessage({ type: 'openAndRun' });
    });

    document.getElementById('btn-refresh').addEventListener('click', function() {
      header.className = 'running';
      header.textContent = 'Refreshing\u2026';
      errorBox.style.display = 'none';
      results.innerHTML = '';
      vscode.postMessage({ type: 'runCurrent' });
    });

    function jumpTo(line) {
      vscode.postMessage({ type: 'jumpToLine', line });
    }

    function runCurrent() {}  // kept for safety, not used
    function openAndRun() {} // kept for safety, not used

    // ── HTML helpers ─────────────────────────────────────────────────
    function esc(s) {
      return String(s)
        .replace(/&/g,'&amp;').replace(/</g,'&lt;')
        .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    // ── Render gate result — Option B: grouped by category ───────────
    function renderGate(data) {
      errorBox.style.display = 'none';

      if (data.parseError) {
        header.className = 'blocked';
        header.textContent = '\u2717 Blocked \u2014 Syntax Error';
        errorBox.style.display = 'block';
        errorBox.textContent = 'Line ' + data.parseError.line + ': ' + data.parseError.message;
        results.innerHTML = '';
        rulesList.style.display = 'block';
        return;
      }

      const allowed = data.allowed;
      header.className = allowed ? 'allowed' : 'blocked';
      header.textContent = allowed
        ? '\u2713 Allowed \u2014 ' + data.passedCount + ' of ' + data.totalCount + ' rules passed'
        : '\u2717 Blocked \u2014 ' + data.passedCount + ' of ' + data.totalCount + ' passed (need ' + data.minPass + ')';

      // Split into Performance and Quality categories
      const perf    = data.results.filter(r => r.category === 'performance');
      const quality = data.results.filter(r => r.category !== 'performance');

      function renderCategory(label, icon, rules) {
        if (!rules.length) return '';
        const failCount = rules.filter(r => !r.passed).length;
        const passCount = rules.filter(r => r.passed).length;
        let h = '<div class="cat-header">'
              + '<span class="cat-icon">' + icon + '</span>'
              + '<span class="cat-label">' + label + '</span>'
              + '<span class="cat-score">'
              + (failCount > 0 ? '<span class="score-fail">\u2717 ' + failCount + ' failed</span>' : '')
              + (failCount > 0 && passCount > 0 ? ' &nbsp; ' : '')
              + (passCount > 0 ? '<span class="score-pass">\u2713 ' + passCount + ' passed</span>' : '')
              + '</span>'
              + '</div>';

        for (const r of rules) {
          if (r.passed) {
            h += '<div class="rule-item rule-pass">'
               + '<span class="rule-icon">\u2713</span>'
               + '<span class="rule-id">' + esc(r.ruleId) + '</span>'
               + '<span class="rule-title">' + esc(r.title) + '</span>'
               + '</div>';
          } else {
            for (const f of r.findings) {
              h += '<div class="rule-item rule-fail" data-line="' + f.line + '">'
                 + '<span class="rule-icon">\u2717</span>'
                 + '<span class="rule-id">' + esc(r.ruleId) + '</span>'
                 + '<div class="rule-detail">'
                 + '<div class="rule-msg">' + esc(f.message) + '</div>'
                 + (f.line > 0 ? '<div class="rule-line">line ' + f.line + ' &nbsp;\u2192 click to jump</div>' : '')
                 + '</div>'
                 + '</div>';
            }
          }
        }
        return h;
      }

      let html = '';
      if (perf.length)    html += renderCategory('Performance', '\u26a1', perf);
      if (quality.length) html += renderCategory('Quality',     '\ud83c\udfc6', quality);

      results.innerHTML = html;

      // Attach click handlers to failing rule rows
      results.querySelectorAll('.rule-fail').forEach(function(el) {
        el.addEventListener('click', function() {
          const line = parseInt(el.getAttribute('data-line') || '0', 10);
          if (line > 0) vscode.postMessage({ type: 'jumpToLine', line: line });
        });
      });

      rulesList.style.display = 'none';
    }

    // ── Message listener ──────────────────────────────────────────────
    window.addEventListener('message', e => {
      const m = e.data;

      if (m.type === 'running') {
        const lang = m.language === 'python' ? '🐍 Python' : '☕ Java';
        header.className = 'running';
        header.textContent = 'Analysing ' + lang + ' file\u2026';
        errorBox.style.display = 'none';
        results.innerHTML = '';
        rulesList.style.display = 'block';

      } else if (m.type === 'gateResult') {
        renderGate(m.data);

      } else if (m.type === 'parseError') {
        header.className = 'blocked';
        header.textContent = '\u2717 Blocked \u2014 Syntax Error';
        errorBox.style.display = 'block';
        errorBox.textContent = 'Line ' + m.line + ': ' + m.message;
        results.innerHTML = '';
        rulesList.style.display = 'block';

      } else if (m.type === 'notJava') {
        header.className = 'idle';
        header.textContent = 'Not supported \u2014 open a .java or .py file';
        errorBox.style.display = 'none';
        results.innerHTML = '';
        rulesList.style.display = 'block';
      }
    });
  </script>
</body>
</html>`;
  }
}
