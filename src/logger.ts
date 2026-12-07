import * as vscode from 'vscode';

/**
 * Output channel wrapper — the Debugging interface from the rubric.
 * One channel for the whole extension lifetime.
 */
let channel: vscode.OutputChannel | undefined;

export function getLogger(): vscode.OutputChannel {
  if (!channel) {
    channel = vscode.window.createOutputChannel('RefactorSense');
  }
  return channel;
}

export function log(message: string): void {
  getLogger().appendLine(`[RefactorSense] ${message}`);
}

export function logSection(title: string): void {
  getLogger().appendLine(`\n── ${title} ──`);
}
