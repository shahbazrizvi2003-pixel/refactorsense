import * as vscode from 'vscode';

/**
 * Opens an integrated terminal and runs `java <file>` using the JDK 11+
 * source launcher. Only called when the gate allows execution.
 */
export function runJavaFile(filePath: string): void {
  const terminal = vscode.window.createTerminal('RefactorSense: Run');
  terminal.show(false); // don't steal focus from the panel
  // Quote the path to handle spaces
  const quoted = `"${filePath}"`;
  terminal.sendText(`java ${quoted}`);
}
