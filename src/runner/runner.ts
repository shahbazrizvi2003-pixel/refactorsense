import * as path from 'node:path';
import * as vscode from 'vscode';

/**
 * One reusable output terminal. Each run replaces the previous terminal, so
 * old output can never be mistaken for the result of the current run.
 */
let runTerminal: vscode.Terminal | undefined;

function terminalForRun(filePath: string): vscode.Terminal {
  runTerminal?.dispose();
  // Run in the file's own directory so relative paths (reading input files,
  // writing output files) behave the same as running the file by hand.
  runTerminal = vscode.window.createTerminal({
    name: 'RefactorSense: Run',
    cwd: vscode.Uri.file(path.dirname(filePath)),
  });
  return runTerminal;
}

function runCommand(filePath: string, command: string): void {
  const terminal = terminalForRun(filePath);
  terminal.show(false);
  terminal.sendText(command);
}

/** Runs a Java file using the JDK 11+ source launcher. */
export function runJavaFile(filePath: string): void {
  runCommand(filePath, `java "${path.basename(filePath)}"`);
}

/** Runs a Python file using the system Python interpreter. */
export function runPythonFile(filePath: string): void {
  runCommand(filePath, `python "${path.basename(filePath)}"`);
}

/** Disposes the run terminal, if one was created. Safe to call twice. */
export function disposeRunnerTerminal(): void {
  runTerminal?.dispose();
  runTerminal = undefined;
}
