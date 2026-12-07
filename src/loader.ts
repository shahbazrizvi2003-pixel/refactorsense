import * as vscode from 'vscode';

export interface JavaDocument {
  source: string;
  filePath: string;
  fileName: string;
}

/**
 * Returns the content of the active Java editor.
 * Throws a user-readable string if no Java file is open.
 */
export function loadActiveJavaFile(): JavaDocument {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    throw new Error('No active editor — open a Java file first.');
  }
  if (editor.document.languageId !== 'java') {
    throw new Error(
      `Active file is "${editor.document.languageId}", not Java. Open a .java file.`
    );
  }
  return {
    source: editor.document.getText(),
    filePath: editor.document.uri.fsPath,
    fileName: editor.document.fileName,
  };
}
