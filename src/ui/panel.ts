import * as vscode from 'vscode';
import type { GateResult } from '../gate/gate';
import { BUILD_STAMP } from '../diagnostics/trace';
import { getSidebarData, type SidebarData, type ValidationDisplayData } from './sidebar-data';

export type PanelMessage =
  | { type: 'idle' }
  | { type: 'validationPending'; fileName: string }
  | { type: 'gateResult'; data: GateResult; fileName: string }
  | { type: 'parseError'; line: number; message: string; fileName: string }
  | { type: 'notJava' }
  | { type: 'running'; language: 'java' | 'python'; fileName: string }
  | { type: 'sidebarData'; data: SidebarData }
  | { type: 'validationResult'; fileName: string; validation: ValidationDisplayData }
  | { type: 'jumpToLine'; line: number; column?: number };

export class RefactorSensePanel implements vscode.WebviewViewProvider {
  public static readonly viewId = 'refactorsense.panel';
  private view?: vscode.WebviewView;
  private targetUri?: vscode.Uri;
  private updateInterval?: NodeJS.Timeout;

  constructor(private readonly extensionUri: vscode.Uri) {}

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.extensionUri],
    };
    webviewView.webview.html = this.buildHtml();

    // Set up periodic updates to sidebar data
    this.setupDataRefresh();

    // Handle all messages from the webview buttons
    webviewView.webview.onDidReceiveMessage((msg: { type: string; line?: number; column?: number }) => {
      switch (msg.type) {
        case 'runCurrent':
          void vscode.commands.executeCommand('refactorsense.run');
          break;

        case 'openAndRun':
          void vscode.commands.executeCommand('refactorsense.openAndRun');
          break;

        case 'jumpToLine':
          if (msg.line && msg.line > 0) {
            const editor = vscode.window.activeTextEditor;
            if (editor) {
              const pos = new vscode.Position(msg.line - 1, msg.column || 0);
              editor.selection = new vscode.Selection(pos, pos);
              editor.revealRange(
                new vscode.Range(pos, pos),
                vscode.TextEditorRevealType.InCenter
              );
              void vscode.window.showTextDocument(editor.document);
            }
          }
          break;

        case 'importRequirements':
          void vscode.commands.executeCommand('refactorsense.importRequirements');
          break;

        case 'generateCases':
          void vscode.commands.executeCommand('refactorsense.generateCases');
          break;

        case 'viewCases':
          void vscode.commands.executeCommand('refactorsense.viewCases');
          break;
      }
    });

  }

  private setupDataRefresh(): void {
    // Initial update
    void this.refreshSidebarData();

    // Refresh every 5 seconds if we have a workspace
    this.updateInterval = setInterval(() => {
      void this.refreshSidebarData();
    }, 5000);
  }

  private async refreshSidebarData(): Promise<void> {
    try {
      const folders = vscode.workspace.workspaceFolders;
      if (!folders?.length) return;

      const folder = folders[0];
      const data = await getSidebarData(folder.uri.fsPath);
      this.post({ type: 'sidebarData', data });
    } catch (e) {
      // Silently ignore errors during periodic refresh
    }
  }

  dispose(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }
  }

  /** Send a result to the webview — called after every run. */
  post(message: PanelMessage): void {
    if (this.view) {
      void this.view.webview.postMessage(message);
    }
  }

  /** Get the target URI for the panel. */
  getTargetUri(): vscode.Uri | undefined {
    return this.targetUri;
  }

  /** Set the target URI for the panel. */
  setTargetUri(uri: vscode.Uri): void {
    this.targetUri = uri;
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
  <title>RefactorSense v2</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      color: var(--vscode-foreground);
      background: var(--vscode-sideBar-background);
      padding: 12px;
    }

    /* ── Header & Branding ── */
    #header-panel {
      background: linear-gradient(135deg, #2d7d2d 0%, #1f5a1f 100%);
      border-radius: 6px; padding: 12px;
      margin-bottom: 12px; color: #fff;
      border: 1px solid rgba(255,255,255,0.1);
    }
    #header-panel h1 {
      font-size: 1.1em; font-weight: 700; margin-bottom: 2px;
    }
    #header-panel .version {
      font-size: 0.75em; opacity: 0.9;
    }

    /* ── Status Badge ── */
    #status-badge {
      display: inline-block; padding: 4px 10px; border-radius: 3px;
      font-size: 0.8em; font-weight: 600; margin-top: 6px;
      background: rgba(0,0,0,0.3); color: #fff;
    }
    #status-badge.syntax-error {
      background: #c0392b; color: #fff;
    }
    #status-badge.pending {
      background: #f39c12; color: #fff;
    }

    /* ── Buttons ── */
    .btn-group {
      display: grid; grid-template-columns: 1fr 1fr;
      gap: 6px; margin-bottom: 10px;
    }
    .btn-group.full { grid-template-columns: 1fr; }
    button {
      padding: 8px 10px; border: none; border-radius: 4px;
      cursor: pointer; font-size: 0.85em; font-weight: 500;
      font-family: var(--vscode-font-family);
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      transition: opacity 0.15s;
      display: flex; align-items: center; justify-content: center; gap: 6px;
    }
    button:hover { opacity: 0.85; }
    button:active { opacity: 0.7; }
    button:disabled {
      opacity: 0.5; cursor: not-allowed;
    }
    button.secondary {
      background: var(--vscode-button-secondaryBackground, #3a3d41);
      color: var(--vscode-button-secondaryForeground, #ccc);
    }

    /* ── Section Headers ── */
    .section-title {
      display: flex; align-items: center; gap: 6px;
      font-size: 0.75em; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--vscode-descriptionForeground);
      margin-top: 12px; margin-bottom: 8px; padding-top: 8px;
      border-top: 1px solid var(--vscode-panel-border, #444);
    }
    .section-title:first-of-type { border-top: none; margin-top: 0; padding-top: 0; }

    /* ── Status Items ── */
    .status-item {
      display: flex; align-items: center; gap: 8px;
      padding: 6px 8px; border-radius: 3px;
      font-size: 0.85em; margin-bottom: 6px;
      background: var(--vscode-list-hoverBackground, rgba(255,255,255,0.03));
    }
    .status-icon { flex-shrink: 0; font-size: 0.95em; }
    .status-icon.pending { color: #f39c12; }
    .status-icon.error { color: #c0392b; }
    .status-icon.ok { color: #4caf50; }
    .status-label { flex: 1; }
    .status-label .label-title { font-weight: 600; color: var(--vscode-foreground); }
    .status-label .label-desc {
      font-size: 0.85em; color: var(--vscode-descriptionForeground);
      margin-top: 1px;
    }

    /* ── Counters ── */
    .counter-row {
      display: flex; gap: 8px; margin-bottom: 8px;
    }
    .counter {
      flex: 1; padding: 8px; border-radius: 4px;
      background: var(--vscode-list-hoverBackground, rgba(255,255,255,0.03));
      text-align: center;
    }
    .counter-num {
      font-size: 1.2em; font-weight: 700; color: var(--vscode-foreground);
    }
    .counter-label {
      font-size: 0.7em; color: var(--vscode-descriptionForeground);
      margin-top: 2px; text-transform: uppercase; letter-spacing: 0.03em;
    }
    .counter.passed .counter-num { color: #4caf50; }
    .counter.failed .counter-num { color: #c0392b; }
    .counter.unverified .counter-num { color: #f39c12; }

    /* ── File Info ── */
    #file-info {
      font-size: 0.8em; color: var(--vscode-descriptionForeground);
      padding: 6px 8px; margin-bottom: 8px;
      border-radius: 3px; background: var(--vscode-list-hoverBackground, rgba(255,255,255,0.03));
      display: none;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    #file-info.active { display: block; }

    /* ── Progress bar ── */
    #progress-bar {
      height: 2px; border-radius: 1px; margin-bottom: 8px;
      background: var(--vscode-panel-border, #444);
      display: none; overflow: hidden;
    }
    #progress-bar.active { display: block; }
    #progress-fill {
      height: 100%; width: 0%; border-radius: 1px;
      background: #2196f3;
      animation: progress-anim 1.4s ease-in-out infinite;
    }
    @keyframes progress-anim {
      0%   { width: 0%;   margin-left: 0%; }
      50%  { width: 60%;  margin-left: 20%; }
      100% { width: 0%;   margin-left: 100%; }
    }

    /* ── Error & Info Boxes ── */
    #error-box, #info-box {
      border-radius: 4px; padding: 8px 10px;
      font-size: 0.85em; display: none; margin-bottom: 8px;
      border-left: 4px solid;
    }
    #error-box {
      background: var(--vscode-inputValidation-errorBackground, #5a1d1d);
      border-left-color: #be1100;
      color: var(--vscode-foreground);
    }
    #info-box {
      background: var(--vscode-inputValidation-infoBackground, #1a3a52);
      border-left-color: #2196f3;
      color: var(--vscode-foreground);
    }
    #error-box.active, #info-box.active { display: block; }

    /* ── Test Cases Section ── */
    #test-cases-container {
      display: none;
    }
    #test-cases-container.active { display: block; }
    .test-case {
      padding: 8px; margin-bottom: 6px; border-radius: 4px;
      background: var(--vscode-list-hoverBackground, rgba(255,255,255,0.03));
      border-left: 3px solid #2196f3; font-size: 0.8em;
      display: flex;
      flex-direction: column;
    }
    .test-case[data-status="passed"] {
      border-left-color: #4caf50;
      background: rgba(76, 175, 80, 0.08);
    }
    .test-case[data-status="failed"] {
      border-left-color: #c0392b;
      background: rgba(192, 57, 43, 0.08);
    }
    .test-case[data-status="unverified"] {
      border-left-color: #f39c12;
      background: rgba(243, 156, 18, 0.08);
    }
    .test-case-name { font-weight: 600; color: var(--vscode-foreground); }
    .test-case-desc {
      font-size: 0.9em; color: var(--vscode-descriptionForeground);
      margin-top: 2px;
    }

    /* ── Footer ── */
    #footer {
      margin-top: 14px; padding-top: 8px;
      border-top: 1px solid var(--vscode-panel-border, #444);
      font-size: 0.7em; color: var(--vscode-descriptionForeground);
      text-align: center;
    }
  </style>
</head>
<body>

  <div id="header-panel">
    <h1>RefactorSense v2</h1>
    <div class="version">AI-powered requirement validation</div>
    <div id="status-badge" class="pending">⏳ Validation pending</div>
  </div>

  <div id="progress-bar"><div id="progress-fill"></div></div>
  <div id="error-box"></div>
  <div id="info-box"></div>
  <div id="file-info"></div>

  <div class="section-title">🎯 Requirements</div>
  <div class="status-item">
    <span class="status-icon pending">📋</span>
    <div class="status-label">
      <div class="label-title">Project Requirements</div>
      <div class="label-desc" id="req-count">0 requirements</div>
    </div>
  </div>
  <button id="btn-import-reqs" class="full">Import Requirements</button>

  <div class="section-title">🤖 AI Test Cases</div>
  <div class="status-item">
    <span class="status-icon pending" id="ollama-icon">⚙</span>
    <div class="status-label">
      <div class="label-title">Ollama Connection</div>
      <div class="label-desc" id="ollama-status">Checking connection…</div>
    </div>
  </div>
  <div class="btn-group">
    <button id="btn-generate-cases">Generate Cases</button>
    <button id="btn-view-cases" class="secondary">View Cases</button>
  </div>
  <div class="counter-row">
    <div class="counter">
      <div class="counter-num" id="project-total-cases">0</div>
      <div class="counter-label">Total Generated</div>
    </div>
    <div class="counter unverified">
      <div class="counter-num" id="project-unverified">0</div>
      <div class="counter-label" title="Requirements whose generated candidates were classified as supported by AI. Not proven by analysis.">AI-supported reqs</div>
    </div>
  </div>

  <div class="section-title">📊 Current File Validation</div>
  <div class="status-item">
    <span class="status-icon">📄</span>
    <div class="status-label">
      <div class="label-title" id="file-cases-count">— cases</div>
      <div class="label-desc" id="file-module">No file selected</div>
    </div>
  </div>
  <div class="counter-row">
    <div class="counter passed">
      <div class="counter-num" id="count-passed">0</div>
      <div class="counter-label">Passed</div>
    </div>
    <div class="counter failed">
      <div class="counter-num" id="count-failed">0</div>
      <div class="counter-label">Failed</div>
    </div>
    <div class="counter unverified">
      <div class="counter-num" id="count-unverified">0</div>
      <div class="counter-label">Unverified</div>
    </div>
  </div>

  <div class="section-title">📋 Requirement Coverage</div>
  <div class="status-item">
    <span class="status-icon" style="color: #2196f3;">📈</span>
    <div class="status-label">
      <div class="label-title" id="coverage-pct">-% represented</div>
      <div class="label-desc" id="coverage-desc">0 of 0 requirements covered</div>
    </div>
  </div>

  <div id="test-cases-container">
    <div class="section-title">📝 Test Cases</div>
    <label for="case-filter">Filter cases</label>
    <select id="case-filter" style="width:100%;margin:6px 0;background:var(--vscode-input-background);color:var(--vscode-input-foreground)"><option value="all">All</option><option value="passed">Passed</option><option value="failed">Failed</option><option value="unverified">Unverified</option></select>
    <div id="test-cases-list"></div>
  </div>

  <div class="section-title">🚀 Execution Gate</div>
  <div class="status-item">
    <span class="status-icon pending" id="gate-icon">⏳</span>
    <div class="status-label">
      <div class="label-title" id="gate-title">Validation pending</div>
      <div class="label-desc" id="gate-desc">Waiting for analysis results</div>
    </div>
  </div>
  <button id="btn-run" class="full">Run Current File</button>

  <div id="footer">RefactorSense v2 • Live validation active<br>build ${BUILD_STAMP}</div>

  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const progressBar = document.getElementById('progress-bar');
    const progressFill = document.getElementById('progress-fill');
    const errorBox = document.getElementById('error-box');
    const infoBox = document.getElementById('info-box');
    const fileInfo = document.getElementById('file-info');
    const statusBadge = document.getElementById('status-badge');
    const gateIcon = document.getElementById('gate-icon');
    const gateTitle = document.getElementById('gate-title');
    const gateDesc = document.getElementById('gate-desc');
    const countPassed = document.getElementById('count-passed');
    const countFailed = document.getElementById('count-failed');
    const countUnverified = document.getElementById('count-unverified');
    const reqCount = document.getElementById('req-count');
    const projectTotalCases = document.getElementById('project-total-cases');
    const projectUnverified = document.getElementById('project-unverified');
    const fileCasesCount = document.getElementById('file-cases-count');
    const fileModule = document.getElementById('file-module');
    const ollamaIcon = document.getElementById('ollama-icon');
    const ollamaStatus = document.getElementById('ollama-status');
    const coveragePct = document.getElementById('coverage-pct');
    const coverageDesc = document.getElementById('coverage-desc');

    // ── Button Handlers ───────────────────────────────────────────────
    document.getElementById('btn-run').addEventListener('click', function() {
      startProgress('Analysing current file…');
      vscode.postMessage({ type: 'runCurrent' });
    });

    document.getElementById('btn-import-reqs').addEventListener('click', function() {
      vscode.postMessage({ type: 'importRequirements' });
    });

    document.getElementById('btn-generate-cases').addEventListener('click', function() {
      vscode.postMessage({ type: 'generateCases' });
    });

    document.getElementById('btn-view-cases').addEventListener('click', function() {
      vscode.postMessage({ type: 'viewCases' });
    });

    function startProgress(msg) {
      progressBar.classList.add('active');
      infoBox.textContent = msg;
      infoBox.classList.add('active');
      errorBox.classList.remove('active');
    }

    function stopProgress() {
      progressBar.classList.remove('active');
      infoBox.classList.remove('active');
    }

    function esc(s) {
      return String(s)
        .replace(/&/g,'&amp;').replace(/</g,'&lt;')
        .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    function setSyntaxError(line, msg, file) {
      stopProgress();
      errorBox.textContent = 'Line ' + line + ': ' + msg;
      errorBox.classList.add('active');
      fileInfo.textContent = '📄 ' + (file || 'File');
      fileInfo.classList.add('active');
      statusBadge.textContent = '✗ Syntax Error';
      statusBadge.className = 'syntax-error';
      gateIcon.className = 'status-icon error';
      gateIcon.textContent = '✗';
      gateTitle.textContent = 'Blocked';
      gateDesc.textContent = 'Syntax error at line ' + line;
      countPassed.textContent = '0';
      countFailed.textContent = '0';
      countUnverified.textContent = '0';
      document.getElementById('test-cases-list').textContent = ''; 
    }

    function setValidationPending(file) {
      stopProgress();
      errorBox.classList.remove('active');
      fileInfo.textContent = '📄 ' + (file || 'File');
      fileInfo.classList.add('active');
      statusBadge.textContent = '⏳ Validation pending';
      statusBadge.className = 'pending';
      gateIcon.className = 'status-icon pending';
      gateIcon.textContent = '⏳';
      gateTitle.textContent = 'Validation pending';
      gateDesc.textContent = 'Waiting for analysis results';
      countPassed.textContent = '0';
      countFailed.textContent = '0';
      countUnverified.textContent = '0';
      document.getElementById('test-cases-list').textContent = ''; 
    }

    const filter = document.getElementById('case-filter');
    function applyFilter() {
      document.querySelectorAll('#test-cases-list .test-case').forEach(el => { el.hidden = filter.value !== 'all' && el.dataset.status !== filter.value; });
    }
    filter.addEventListener('change', applyFilter);

    // ── Line Number Navigation ───────────────────────────────────────
    document.addEventListener('click', function(e) {
      const target = e.target;
      if (target && target.classList && target.classList.contains('line-number-link')) {
        const line = parseInt(target.dataset.line || '0', 10);
        const col = parseInt(target.dataset.col || '0', 10);
        if (line > 0) {
          vscode.postMessage({ type: 'jumpToLine', line, column: col });
        }
      }
    });
    // ── Message Listener ──────────────────────────────────────────────
    window.addEventListener('message', e => {
      const m = e.data;

      if (m.type === 'running') {
        const lang = m.language === 'python' ? '🐍 Python' : '☕ Java';
        startProgress('Analysing ' + lang + ' file…');
        fileInfo.textContent = '📄 ' + (m.fileName || 'File');
        fileInfo.classList.add('active');

      } else if (m.type === 'gateResult' || m.type === 'validationPending') {
        setValidationPending(m.fileName);
        
        // Try to get more detailed validation data from coordinator if available
        // This bridges the old gateResult flow with new validationResult display
        // If coordinator has validation for this file, use that instead
        // Otherwise just show the gate result

      } else if (m.type === 'parseError') {
        setSyntaxError(m.line, m.message, m.fileName);

      } else if (m.type === 'notJava') {
        stopProgress();
        errorBox.textContent = 'Please open a Java (.java) or Python (.py) file';
        errorBox.classList.add('active');
        fileInfo.classList.remove('active');
        statusBadge.textContent = '⚠ Not supported';
        statusBadge.className = 'pending';

      } else if (m.type === 'sidebarData') {
        // Update sidebar with actual data
        const d = m.data;
        reqCount.textContent = d.requirementsCount + ' requirement' + (d.requirementsCount !== 1 ? 's' : '');
        
        // PROJECT-WIDE statistics
        projectTotalCases.textContent = d.casesCount;
        projectUnverified.textContent = d.coverageInfo?.supportedRequirements ?? '—';
        
        // Update coverage information
        if (d.coverageInfo) {
          const pct = d.coverageInfo.coveragePercentage;
          coveragePct.textContent = pct + '% represented';
          coverageDesc.textContent = d.coverageInfo.coveredRequirements + ' of ' + d.coverageInfo.totalRequirements + ' requirements represented; ' + (d.coverageInfo.supportedRequirements ?? 0) + ' AI-classified supported' + (d.coverageInfo.uncoveredRequirements?.length ? '; missing: ' + d.coverageInfo.uncoveredRequirements.join(', ') : '');
          
          // Color code the coverage percentage
          if (pct === 100) {
            coveragePct.parentElement.parentElement.querySelector('.status-icon').style.color = '#4caf50';
          } else if (pct >= 50) {
            coveragePct.parentElement.parentElement.querySelector('.status-icon').style.color = '#2196f3';
          } else if (pct > 0) {
            coveragePct.parentElement.parentElement.querySelector('.status-icon').style.color = '#f39c12';
          }
        }
        
        if (d.ollamaConnected) {
          ollamaIcon.className = 'status-icon ok';
          ollamaIcon.textContent = '✓';
          ollamaStatus.textContent = 'Connected to Ollama';
        } else {
          ollamaIcon.className = 'status-icon error';
          ollamaIcon.textContent = '✗';
          ollamaStatus.textContent = d.ollamaError || 'Ollama not responding';
        }

      } else if (m.type === 'validationResult') {
        // Handle real-time validation results
        stopProgress();
        const v = m.validation;
        
        // Update CURRENT FILE statistics
        const fileContext = [v.currentClass, v.currentFunction].filter(Boolean).join('.');
        fileCasesCount.textContent = v.caseCount + ' case' + (v.caseCount !== 1 ? 's' : '');
        fileModule.textContent = fileContext || v.module;
        fileInfo.textContent = '📄 ' + (m.fileName || 'File');
        fileInfo.classList.add('active');
        
        // Update status badge and gate
        if (v.gateStatus.allowed) {
          statusBadge.textContent = '✓ Allowed';
          statusBadge.className = 'ok';
          gateIcon.className = 'status-icon ok';
          gateIcon.textContent = '✓';
        } else {
          statusBadge.textContent = '✗ Blocked';
          statusBadge.className = 'syntax-error';
          gateIcon.className = 'status-icon error';
          gateIcon.textContent = '✗';
        }
        
        gateTitle.textContent = v.gateStatus.allowed ? 'Gate Allowed' : 'Gate Blocked';
        gateDesc.textContent = v.gateStatus.reason + (v.gateStatus.allowed ? ' — minimum met, not full compliance' : '');
        
        // Update case counts for current file
        countPassed.textContent = v.passedCount;
        countFailed.textContent = v.failedCount;
        countUnverified.textContent = v.unverifiedCount;
        
        // Verify counter equation: Passed + Failed + Unverified = Total cases
        const totalEvaluated = v.passedCount + v.failedCount + v.unverifiedCount;
        
        // Update test cases list with comprehensive details
        const testCasesList = document.getElementById('test-cases-list');
        if (v.cases && v.cases.length > 0) {
          testCasesList.innerHTML = '';
          v.cases.forEach(c => {
            const caseEl = document.createElement('div');
            caseEl.className = 'test-case';
            caseEl.dataset.status = c.status;
            const statusIcon = c.status === 'passed' ? '✓' : (c.status === 'failed' ? '✗' : '○');
            const statusBg = c.status === 'passed' ? '#4caf50' : (c.status === 'failed' ? '#c0392b' : '#f39c12');
            const statusLabel = c.status.toUpperCase();
            
            // Build comprehensive case details
            let html = '<div style="display: flex; gap: 8px; align-items: flex-start;">';
            html += '<span style="color: ' + statusBg + '; font-weight: 700; font-size: 1.1em; min-width: 20px; text-align: center;">' + statusIcon + '</span>';
            html += '<div style="flex: 1;">';
            
            // Header: ID | Requirement | Status
            html += '<div style="font-weight: 600; margin-bottom: 4px;">';
            html += esc(c.id);
            if (c.requirementId) html += ' • ' + esc(c.requirementId);
            html += ' • <span style="color: ' + statusBg + ';">' + statusLabel + '</span>';
            html += '</div>';
            
            // Description (title)
            if (c.title) {
              html += '<div style="font-size: 0.95em; margin-bottom: 4px; color: var(--vscode-foreground);">' + esc(c.title) + '</div>';
            }
            
            // Expected Condition
            if (c.condition) {
              html += '<div style="font-size: 0.85em; margin: 4px 0; padding: 4px 8px; background: rgba(0,0,0,0.2); border-radius: 3px; font-family: monospace;">';
              html += '<strong>Condition:</strong> ' + esc(c.condition);
              html += '</div>';
            }
            
            // Expected Evidence
            if (c.expectedEvidence) {
              html += '<div style="font-size: 0.85em; margin: 4px 0; padding: 4px 8px; background: rgba(0,0,0,0.2); border-radius: 3px;">';
              html += '<strong>Evidence:</strong> ' + esc(c.expectedEvidence);
              html += '</div>';
            }
            
            // Validation Result Message
            html += '<div style="font-size: 0.85em; color: var(--vscode-descriptionForeground); margin-top: 4px; display: flex; justify-content: space-between; align-items: center;">';
            html += '<span>' + esc(c.message) + '</span>';
            if (c.sourceLocation?.available) {
              html += '<span style="margin-left: 8px; cursor: pointer; color: #2196f3; font-weight: 600; text-decoration: underline; min-width: 50px; text-align: right;" data-line="' + c.sourceLocation.line + '" data-col="' + (c.sourceLocation.column || 0) + '" class="line-number-link">📍 ' + c.sourceLocation.line + '</span>';
            } else if (c.status === 'unverified' && c.line) {
              html += '<span style="margin-left: 8px; color: var(--vscode-descriptionForeground); font-size: 0.9em;">No verified source</span>';
            }
            html += '</div>';
            
            html += '</div></div>';
            caseEl.innerHTML = html;
            testCasesList.appendChild(caseEl);
          });
          applyFilter();
          document.getElementById('test-cases-container').classList.add('active');
        } else {
          document.getElementById('test-cases-container').classList.remove('active');
        }
        
        errorBox.classList.remove('active');

      } else if (m.type === 'idle') {
        stopProgress();
        errorBox.classList.remove('active');
        infoBox.classList.remove('active');
        fileInfo.classList.remove('active');
        statusBadge.textContent = '⏳ Validation pending';
        statusBadge.className = 'pending';
        fileCasesCount.textContent = '— cases';
        fileModule.textContent = 'No file selected';
      }
    });

    // Initial state
    stopProgress();
  </script>
</body>
</html>`;
  }
}
