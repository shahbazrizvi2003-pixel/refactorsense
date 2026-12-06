import * as vscode from "vscode";

export function activate(context: vscode.ExtensionContext): void {
  const hello = vscode.commands.registerCommand("refactorsense.hello", () => {
    vscode.window.showInformationMessage(
      `RefactorSense is running in ${vscode.env.appName} (version ${vscode.version})`
    );
  });

  context.subscriptions.push(hello);
}

export function deactivate(): void {}
