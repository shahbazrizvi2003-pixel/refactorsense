/**
 * The ONLY place in the extension that reads the editor selection, and only to
 * label trace events. A source-audit test forbids `.selection` elsewhere.
 */
import * as vscode from 'vscode';
import type { CursorPos } from './cursor-probe';

export function getActiveCursor(docUri: string): CursorPos | undefined {
  const editor = vscode.window.activeTextEditor;
  if (!editor || editor.document.uri.toString() !== docUri) return undefined;
  const { line, character } = editor.selection.active;
  return { line, character };
}
