import * as vscode from 'vscode';

/** Runs a Java file using the JDK 11+ source launcher. */
export function runJavaFile(filePath: string): void {
  const terminal = vscode.window.createTerminal('RefactorSense: Run');
  terminal.show(false);
  terminal.sendText(`java "${filePath}"`);
}

/** Runs a Python file using the system Python interpreter. */
export function runPythonFile(filePath: string): void {
  const terminal = vscode.window.createTerminal('RefactorSense: Run');
  terminal.show(false);
  terminal.sendText(`python "${filePath}"`);
}
