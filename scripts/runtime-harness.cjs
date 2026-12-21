/**
 * Runtime harness: loads a built extension bundle (dist/extension.js or the
 * extension.js inside a VSIX) against a mocked `vscode` API and drives the real
 * activate() -> coordinator -> panel path with identical source text at several
 * cursor positions. It reports what the sidebar and status bar actually received.
 *
 * Usage: node scripts/runtime-harness.cjs <bundle.js> <extensionRoot> <fixtureRoot> <file.py> [--json]
 *   extensionRoot: folder containing wasm/ (the repo's Extension dir, or an unzipped VSIX's extension/)
 *   fixtureRoot:   folder containing .refactorsense/ and the source file
 */
const Module = require('module');
const fs = require('fs');
const path = require('path');

const [bundle, extRoot, fixtureRoot, file] = process.argv.slice(2);
const asJson = process.argv.includes('--json');
const showTrace = process.argv.includes('--trace');
if (!bundle || !extRoot || !fixtureRoot || !file) { console.error('usage: see header'); process.exit(2); }

const listeners = { docChange: [], editorChange: [] };
const posts = [];
const status = { text: '' };
const logs = [];
let footerHtml = '';
let activeEditor;
const noop = () => ({ dispose() {} });

const stubOf = (name) => new Proxy(function () {}, {
  get: (_t, p) => (p === 'then' ? undefined : p === Symbol.toPrimitive ? () => name : stubOf(name + '.' + String(p))),
  apply: () => stubOf(name + '()'),
  construct: () => stubOf('new ' + name),
});
const open = (base) => new Proxy(base, { get: (t, p) => (p in t ? t[p] : stubOf(String(p))) });

const vscodeMock = {
  __esModule: true,
  window: open({
    get activeTextEditor() { return activeEditor; },
    visibleTextEditors: [],
    onDidChangeActiveTextEditor: (cb) => { listeners.editorChange.push(cb); return { dispose() {} }; },
    registerWebviewViewProvider: (_id, provider) => { vscodeMock.__provider = provider; return { dispose() {} }; },
    createStatusBarItem: () => new Proxy(status, { set: (t, p, v) => { t[p] = v; return true; }, get: (t, p) => (p in t ? t[p] : () => {}) }),
    createOutputChannel: () => ({ appendLine: (l) => logs.push(l), show() {}, dispose() {} }),
  }),
  workspace: open({
    workspaceFolders: [{ uri: { fsPath: fixtureRoot }, name: 'fx', index: 0 }],
    onDidChangeTextDocument: (cb) => { listeners.docChange.push(cb); return { dispose() {} }; },
    createFileSystemWatcher: () => ({ onDidChange: noop, onDidCreate: noop, onDidDelete: noop, dispose() {} }),
    getConfiguration: () => ({ get: (_k, d) => d }),
    asRelativePath: (p) => path.basename(String(p.fsPath ?? p)),
    getWorkspaceFolder: () => ({ uri: { fsPath: fixtureRoot } }),
    textDocuments: [],
  }),
  languages: open({ createDiagnosticCollection: () => ({ set() {}, clear() {}, delete() {}, dispose() {} }) }),
  commands: open({ registerCommand: noop, executeCommand: async () => undefined }),
  Uri: { joinPath: (b, ...s) => ({ fsPath: path.join(b.fsPath, ...s), toString: () => path.join(b.fsPath, ...s) }), file: (p) => ({ fsPath: p, toString: () => 'file://' + p }) },
  StatusBarAlignment: { Left: 1, Right: 2 },
  ThemeColor: class { constructor(id) { this.id = id; } },
  Selection: class {}, Position: class {}, Range: class {},
  DiagnosticSeverity: { Error: 0, Warning: 1 }, Diagnostic: class {},
};
const realLoad = Module._load;
Module._load = function (req, ...rest) { return req === 'vscode' ? vscodeMock : realLoad.call(this, req, ...rest); };

(async () => {
  const ext = require(path.resolve(bundle));
  ext.activate({
    extensionUri: { fsPath: path.resolve(extRoot), toString: () => path.resolve(extRoot) },
    subscriptions: [],
    extension: { packageJSON: { version: 'harness' } },
  });
  vscodeMock.__provider.resolveWebviewView({
    webview: { options: {}, set html(h) { footerHtml = h; }, get html() { return footerHtml; }, postMessage: async (m) => { posts.push(m); return true; }, onDidReceiveMessage: noop, asWebviewUri: (u) => u, cspSource: '' },
    onDidDispose: noop, onDidChangeVisibility: noop, visible: true,
  });

  const fullPath = path.join(fixtureRoot, file);
  const text = fs.readFileSync(fullPath, 'utf8');
  const lines = text.split('\n');
  const find = (s) => Math.max(0, lines.findIndex((l) => l.includes(s)));
  const doc = { uri: { toString: () => 'file://' + fullPath, fsPath: fullPath }, languageId: 'python', isClosed: false, isDirty: false, version: 1, fileName: fullPath, getText: () => text };
  const defs = lines.map((l, i) => [l, i]).filter(([l]) => /^\s+def /.test(l)).map(([l, i]) => [l.trim().replace(/\(.*$/, '').replace('def ', ''), i]);
  const positions = [['top of file (outside any function)', 0, 0]];
  for (const [name, i] of defs) positions.push([`inside ${name}()`, i + 1, 12]);

  const rows = [];
  for (const [label, line, col] of positions) {
    activeEditor = { document: doc, selection: { active: { line, character: col } } };
    posts.length = 0;
    listeners.docChange.forEach((cb) => cb({ document: doc, contentChanges: [] })); // identical text, only cursor differs
    await new Promise((r) => setTimeout(r, 900));
    const res = [...posts].reverse().find((m) => m.type === 'validationResult');
    const v = res && res.validation;
    rows.push({
      cursor: label,
      sidebar: v ? `P${v.passedCount} F${v.failedCount} U${v.unverifiedCount}` : 'NO RESULT',
      case1: v ? (v.cases.find((c) => c.id === 'CASE-1' || c.id === 'CASE-13') || {}).status : undefined,
      statusBar: status.text,
    });
  }
  if (asJson) console.log(JSON.stringify(rows, null, 2));
  else for (const r of rows) console.log(`${r.cursor.padEnd(40)} | sidebar ${r.sidebar.padEnd(10)} | first-case ${String(r.case1).padEnd(10)} | status bar: ${r.statusBar}`);
  if (showTrace) {
    console.log('\n--- activation / footer ---');
    console.log(logs.find((l) => l.includes('Activated build')) || '(no "Activated build" line: bundle predates build stamps)');
    console.log('footer:', (/<div id="footer">([\s\S]*?)<\/div>/.exec(footerHtml) || [])[1] || '(not found)');
    console.log('\n--- trace for the last two runs ---');
    const lines = logs.filter((l) => l.includes('TRACE'));
    for (const l of lines.slice(-11)) console.log(l.replace('[RefactorSense] ', ''));
  }
  process.exit(0);
})().catch((e) => { console.error('HARNESS ERROR', e); process.exit(1); });
