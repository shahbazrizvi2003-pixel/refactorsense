/**
 * Runner tests: each run starts in the file's own directory and replaces the
 * previous terminal so output can never be confused between runs.
 */
import * as path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => {
  const terminals: Array<{ show: ReturnType<typeof vi.fn>; sendText: ReturnType<typeof vi.fn>; dispose: ReturnType<typeof vi.fn> }> = [];
  return {
    terminals,
    createTerminal: vi.fn((_options: unknown) => {
      const terminal = { show: vi.fn(), sendText: vi.fn(), dispose: vi.fn() };
      terminals.push(terminal);
      return terminal;
    }),
  };
});

vi.mock('vscode', () => ({
  window: { createTerminal: state.createTerminal },
  Uri: { file: (p: string) => ({ fsPath: p }) },
}));

import { disposeRunnerTerminal, runJavaFile, runPythonFile } from '../../src/runner/runner';

const javaFile = path.join('C:', 'proj', 'demo', 'App.java');
const pythonFile = path.join('C:', 'proj', 'demo', 'app.py');

describe('runner', () => {
  beforeEach(() => {
    state.terminals.length = 0;
    state.createTerminal.mockClear();
    disposeRunnerTerminal();
  });

  it('runs Java from the file directory using the file name', () => {
    runJavaFile(javaFile);

    expect(state.createTerminal).toHaveBeenCalledWith({
      name: 'RefactorSense: Run',
      cwd: { fsPath: path.join('C:', 'proj', 'demo') },
    });
    expect(state.terminals[0].sendText).toHaveBeenCalledWith('java "App.java"');
  });

  it('runs Python from the file directory using the file name', () => {
    runPythonFile(pythonFile);

    expect(state.createTerminal).toHaveBeenCalledWith({
      name: 'RefactorSense: Run',
      cwd: { fsPath: path.join('C:', 'proj', 'demo') },
    });
    expect(state.terminals[0].sendText).toHaveBeenCalledWith('python "app.py"');
  });

  it('disposes the previous terminal before starting a new run', () => {
    runJavaFile(javaFile);
    const first = state.terminals[0];

    runPythonFile(pythonFile);

    expect(first.dispose).toHaveBeenCalledTimes(1);
    expect(state.terminals.length).toBe(2);
  });

  it('disposes the terminal on shutdown', () => {
    runJavaFile(javaFile);
    const terminal = state.terminals[0];

    disposeRunnerTerminal();

    expect(terminal.dispose).toHaveBeenCalledTimes(1);
  });
});
