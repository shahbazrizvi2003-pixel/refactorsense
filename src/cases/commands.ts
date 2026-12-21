import * as vscode from 'vscode';
import { loadRequirements } from '../requirements/repository';
import { loadCases, saveCases, filterCases } from './repository';
import { generateCases } from '../ai/generator';

export function registerCasesCommands(context: vscode.ExtensionContext) {
  let busy = false;

  context.subscriptions.push(
    vscode.commands.registerCommand('refactorsense.viewCases', async () => {
      if (busy) {
        void vscode.window.showWarningMessage('Operation already running');
        return;
      }
      busy = true;
      try {
        const folders = vscode.workspace.workspaceFolders;
        if (!folders?.length) throw new Error('Open a workspace first');
        const folder = folders.length === 1 ? folders[0] : await vscode.window.showWorkspaceFolderPick();
        if (!folder) return;

        const root = folder.uri.fsPath;
        const project = await loadRequirements(root);
        const catalogue = await loadCases(root, project);

        // Apply optional filters
        const moduleId = await vscode.window.showInputBox({
          prompt: 'Filter by module ID (leave empty for all)',
          placeHolder: 'e.g., MOD-01',
        });

        const filtered = filterCases(catalogue.cases, { moduleId: moduleId || undefined });
        const output = { ...catalogue, cases: filtered, appliedFilters: { moduleId: moduleId || null } };

        const doc = await vscode.workspace.openTextDocument({
          language: 'json',
          content: JSON.stringify(output, null, 2),
        });
        await vscode.window.showTextDocument(doc);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        void vscode.window.showErrorMessage(`RefactorSense: ${msg}`);
      } finally {
        busy = false;
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('refactorsense.regenerateCases', async () => {
      if (busy) {
        void vscode.window.showWarningMessage('Operation already running');
        return;
      }
      busy = true;
      try {
        const folders = vscode.workspace.workspaceFolders;
        if (!folders?.length) throw new Error('Open a workspace first');
        const folder = folders.length === 1 ? folders[0] : await vscode.window.showWorkspaceFolderPick();
        if (!folder) return;

        const root = folder.uri.fsPath;
        const project = await loadRequirements(root);

        // Check if cases exist and ask for confirmation
        try {
          await loadCases(root, project);
          const choice = await vscode.window.showWarningMessage(
            'Replace existing test cases?',
            { modal: true },
            'Replace'
          );
          if (!choice) return;
        } catch (e) {
          // No existing cases, proceed
        }

        await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: 'RefactorSense: Regenerating test cases',
          },
          async () => {
            const cases = await generateCases(project);
            const catalogue = await saveCases(root, project, cases);
            void vscode.window.showInformationMessage(
              `Generated ${catalogue.cases.length} test cases. Use "RefactorSense: View Static Test Cases" to view.`
            );
          }
        );
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        void vscode.window.showErrorMessage(`RefactorSense: ${msg}`);
      } finally {
        busy = false;
      }
    })
  );
}
