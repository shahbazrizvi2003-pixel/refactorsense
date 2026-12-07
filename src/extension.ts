import * as vscode from 'vscode';
import { configureParser } from './parser/java-parser';

export function activate(context: vscode.ExtensionContext): void {
  // The WASM files ship in the `wasm/` folder of the extension.
  const coreWasmPath = vscode.Uri.joinPath(context.extensionUri, 'wasm', 'web-tree-sitter.wasm').fsPath;
  const grammarWasmPath = vscode.Uri.joinPath(
    context.extensionUri,
    'wasm',
    'tree-sitter-java.wasm'
  ).fsPath;
  configureParser({ coreWasmPath, grammarWasmPath });

  const hello = vscode.commands.registerCommand('refactorsense.hello', () => {
    vscode.window.showInformationMessage(
      `RefactorSense is running in ${vscode.env.appName} (version ${vscode.version})`
    );
  });

  context.subscriptions.push(hello);
}

export function deactivate(): void {}
