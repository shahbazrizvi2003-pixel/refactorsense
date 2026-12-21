/**
 * Extension-layer regression tests.
 *
 * The important promise: saving a file analyses it but NEVER launches the
 * program. Only the explicit RefactorSense: Run command executes. A closed
 * file must not be run either.
 *
 * `vscode` is mocked so the real extension activation code can be exercised.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  saveHandler: undefined as ((doc: unknown) => void) | undefined,
  commandHandlers: {} as Record<string, (...args: unknown[]) => unknown>,
  diagnosticsSet: vi.fn(),
  diagnosticsClear: vi.fn(),
  createTerminal: vi.fn(() => ({
    show: vi.fn(),
    sendText: vi.fn(),
    dispose: vi.fn(),
  })),
  showErrorMessage: vi.fn(),
  showInformationMessage: vi.fn(),
  showWarningMessage: vi.fn(),
  showOpenDialog: vi.fn(),
  openTextDocument: vi.fn(),
  showTextDocument: vi.fn(),
  activeEditor: undefined as unknown,
  visibleEditors: [] as unknown[],
  documents: [] as unknown[],
}));

vi.mock('vscode', () => {
  const statusBar = {
    text: '',
    tooltip: '',
    command: '',
    backgroundColor: undefined as unknown,
    show: vi.fn(),
    dispose: vi.fn(),
  };
  const output = { appendLine: vi.fn(), show: vi.fn(), dispose: vi.fn() };
  return {
    StatusBarAlignment: { Left: 1 },
    DiagnosticSeverity: { Warning: 1 },
    TextEditorRevealType: { InCenter: 1 },
    ThemeColor: class { constructor(public readonly id: string) {} },
    Position: class { constructor(public readonly line: number, public readonly character: number) {} },
    Selection: class { constructor(public readonly anchor: unknown, public readonly active: unknown) {} },
    Range: class { constructor(..._args: unknown[]) {} },
    Diagnostic: class {
      source = '';
      code = '';
      constructor(..._args: unknown[]) {}
    },
    env: { appName: 'Test' },
    version: '1.0.0',
    Uri: {
      joinPath: (base: { fsPath: string }, ...parts: string[]) => ({
        fsPath: `${base.fsPath}/${parts.join('/')}`,
      }),
      file: (p: string) => ({ fsPath: p, toString: () => `file:///${p}` }),
    },
    window: {
      get activeTextEditor() { return state.activeEditor; },
      get visibleTextEditors() { return state.visibleEditors; },
      createStatusBarItem: () => statusBar,
      registerWebviewViewProvider: () => ({ dispose: vi.fn() }),
      createOutputChannel: () => output,
      createTerminal: state.createTerminal,
      showErrorMessage: state.showErrorMessage,
      showInformationMessage: state.showInformationMessage,
      showWarningMessage: state.showWarningMessage,
      showOpenDialog: state.showOpenDialog,
      showTextDocument: state.showTextDocument,
      onDidChangeActiveTextEditor: () => ({ dispose: vi.fn() }),
    },
    workspace: {
      get textDocuments() { return state.documents; },
      getConfiguration: () => ({ get: (_key: string, fallback: unknown) => fallback }),
      openTextDocument: state.openTextDocument,
      onDidSaveTextDocument: (cb: (doc: unknown) => void) => {
        state.saveHandler = cb;
        return { dispose: vi.fn() };
      },
      onDidCloseTextDocument: () => ({ dispose: vi.fn() }),
    },
    languages: {
      createDiagnosticCollection: () => ({
        set: state.diagnosticsSet,
        clear: state.diagnosticsClear,
        dispose: vi.fn(),
      }),
    },
    commands: {
      registerCommand: (id: string, cb: (...args: unknown[]) => unknown) => {
        state.commandHandlers[id] = cb;
        return { dispose: vi.fn() };
      },
      executeCommand: vi.fn(),
    },
  };
});

const repo = process.cwd().replace(/\\/g, '/');

function makeDoc(
  source: string,
  languageId: 'java' | 'python' = 'java',
  isClosed = false,
  overrides: {
    isDirty?: boolean;
    isUntitled?: boolean;
    save?: () => Promise<boolean>;
  } = {}
) {
  const ext = languageId === 'java' ? 'java' : 'py';
  return {
    uri: {
      fsPath: `${repo}/tmp/Test.${ext}`,
      toString: () => `file:///${repo}/tmp/Test.${ext}`,
    },
    languageId,
    isClosed,
    isDirty: overrides.isDirty ?? false,
    isUntitled: overrides.isUntitled ?? false,
    getText: () => source,
    save: overrides.save ?? vi.fn().mockResolvedValue(true),
  };
}

function editorFor(doc: ReturnType<typeof makeDoc>) {
  return { document: doc };
}

async function waitFor(predicate: () => boolean, timeoutMs = 5000): Promise<void> {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error('Timed out waiting for condition');
    await new Promise(resolve => setTimeout(resolve, 10));
  }
}

const JAVA_OK =
  'class A { public static void main(String[] args) { System.out.println("hi"); } }';
const PYTHON_OK = 'def main():\n    print("hi")\n';

describe('extension save/run behaviour', () => {
  beforeAll(async () => {
    const ext = await import('../src/extension');
    const panel = await import('../src/ui/panel');
    expect(panel.RefactorSensePanel.viewId).toBe('refactorsense.panel');
    ext.activate({
      subscriptions: [],
      extensionUri: { fsPath: repo },
    } as unknown as Parameters<typeof ext.activate>[0]);
    expect(state.saveHandler).toBeDefined();
  });

  beforeEach(() => {
    state.createTerminal.mockClear();
    state.diagnosticsSet.mockClear();
    state.showErrorMessage.mockClear();
    state.showInformationMessage.mockClear();
    state.showWarningMessage.mockClear();
    state.showOpenDialog.mockReset();
    state.activeEditor = undefined;
    state.visibleEditors = [];
    state.documents = [];
  });

  it('analyses on save but never launches the program', async () => {
    const doc = makeDoc(JAVA_OK);
    state.documents = [doc];

    state.saveHandler!(doc);
    await waitFor(() => state.diagnosticsSet.mock.calls.length > 0);

    expect(state.createTerminal).not.toHaveBeenCalled();
    expect(state.showInformationMessage).not.toHaveBeenCalled();
  });

  it('blocks on explicit Run when phase 4 validation not yet available', async () => {
    const doc = makeDoc(JAVA_OK);
    const editor = editorFor(doc);
    state.documents = [doc];
    state.activeEditor = editor;
    state.visibleEditors = [editor];

    await state.commandHandlers['refactorsense.run']();
    // With no validations (phase 3), gate is closed. Run does not execute.
    // Wait briefly to let any async operations complete.
    await new Promise(resolve => setTimeout(resolve, 100));

    expect(state.createTerminal).not.toHaveBeenCalled();
    expect(state.showWarningMessage).toHaveBeenCalledWith(
      expect.stringMatching(/blocked/i)
    );
  });

  it('does not run when file has unsaved changes (phase 4 pending)', async () => {
    const save = vi.fn().mockResolvedValue(true);
    const doc = makeDoc(JAVA_OK, 'java', false, { isDirty: true, save });
    const editor = editorFor(doc);
    state.documents = [doc];
    state.activeEditor = editor;
    state.visibleEditors = [editor];
    state.showWarningMessage.mockResolvedValue('Save & Run');

    await state.commandHandlers['refactorsense.run']();
    // Phase 3 has no validations, so gate blocks. File is not run.
    await new Promise(resolve => setTimeout(resolve, 100));

    // showWarningMessage about unsaved changes may not appear because gate blocks first
    expect(state.createTerminal).not.toHaveBeenCalled();
  });

  it('does not run a dirty file when the save prompt is cancelled', async () => {
    const save = vi.fn().mockResolvedValue(true);
    const doc = makeDoc(JAVA_OK, 'java', false, { isDirty: true, save });
    const editor = editorFor(doc);
    state.documents = [doc];
    state.activeEditor = editor;
    state.visibleEditors = [editor];
    state.showWarningMessage.mockResolvedValue(undefined);

    await state.commandHandlers['refactorsense.run']();

    expect(save).not.toHaveBeenCalled();
    expect(state.createTerminal).not.toHaveBeenCalled();
  });

  it('does not replace the panel when a background file is saved', async () => {
    const { RefactorSensePanel } = await import('../src/ui/panel');
    const postSpy = vi.spyOn(RefactorSensePanel.prototype, 'post');

    const docA = makeDoc(JAVA_OK, 'java');
    const editorA = editorFor(docA);
    state.documents = [docA];
    state.activeEditor = editorA;
    state.visibleEditors = [editorA];

    // Try to run docA; gate blocks because phase 4 pending
    await state.commandHandlers['refactorsense.run']();
    await new Promise(resolve => setTimeout(resolve, 100));
    postSpy.mockClear();

    const docB = makeDoc(PYTHON_OK, 'python');
    state.documents = [docA, docB];
    state.saveHandler!(docB);

    await waitFor(() =>
      state.diagnosticsSet.mock.calls.some(
        ([uri]) => (uri as { fsPath: string }).fsPath.endsWith('Test.py')
      )
    );

    const postedFiles = postSpy.mock.calls
      .map(([message]) => (message as { fileName?: string }).fileName)
      .filter((name): name is string => Boolean(name));
    expect(postedFiles).not.toContain('Test.py');
    postSpy.mockRestore();
  });

  it('does not run the last file after it is closed', async () => {
    state.documents = [];
    state.activeEditor = undefined;
    state.visibleEditors = [];

    await state.commandHandlers['refactorsense.run']();

    expect(state.createTerminal).not.toHaveBeenCalled();
    expect(state.showErrorMessage).toHaveBeenCalledWith(
      'No active file — open a Java or Python file first.'
    );
  });

  it('does not leave the panel busy when a save races with close', async () => {
    const { RefactorSensePanel } = await import('../src/ui/panel');
    const postSpy = vi.spyOn(RefactorSensePanel.prototype, 'post');
    postSpy.mockClear();
    const doc = makeDoc(JAVA_OK, 'java', true);
    state.documents = [];

    state.saveHandler!(doc);
    await waitFor(() =>
      postSpy.mock.calls.some(([m]) => (m as { type: string }).type === 'idle')
    );

    const types = postSpy.mock.calls.map(([m]) => (m as { type: string }).type);
    expect(types).not.toContain('running');
    expect(state.createTerminal).not.toHaveBeenCalled();
    postSpy.mockRestore();
  });

  it('clears the panel when the Open & Run dialog is cancelled', async () => {
    const { RefactorSensePanel } = await import('../src/ui/panel');
    const postSpy = vi.spyOn(RefactorSensePanel.prototype, 'post');
    postSpy.mockClear();
    state.showOpenDialog.mockResolvedValue(undefined);

    await state.commandHandlers['refactorsense.openAndRun']();

    expect(postSpy).toHaveBeenCalledWith({ type: 'idle' });
    postSpy.mockRestore();
  });
});
