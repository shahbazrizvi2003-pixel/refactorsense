import * as vscode from 'vscode';
import { loadRequirements } from '../requirements/repository';
import { generateCases } from './generator';
import { saveCases, loadCases } from '../cases/repository';

export function registerAICommands(context: vscode.ExtensionContext) {
  let busy = false;

  context.subscriptions.push(
    vscode.commands.registerCommand('refactorsense.generateCases', async () => {
      if (busy) {
        void vscode.window.showWarningMessage('Generation already running');
        return;
      }
      busy = true;

      let previousCases = null;

      try {
        const folders = vscode.workspace.workspaceFolders;
        if (!folders?.length) throw new Error('Open a workspace first');
        const folder =
          folders.length === 1
            ? folders[0]
            : await vscode.window.showWorkspaceFolderPick();
        if (!folder) return;

        const root = folder.uri.fsPath;
        const project = await loadRequirements(root);

        // Check if cases already exist and ask for confirmation
        try {
          previousCases = await loadCases(root, project);
          const choice = await vscode.window.showWarningMessage(
            'Replace existing test cases?',
            { modal: true },
            'Replace',
            'Cancel'
          );
          if (choice !== 'Replace') return;
        } catch (e) {
          // No existing cases, proceed
        }

        // Generate and save cases with coverage tracking
        const coverage = await vscode.window.withProgress(
          {
            location: vscode.ProgressLocation.Notification,
            title: 'RefactorSense: Generating candidate cases',
          },
          () => generateCases(project)
        );

        const catalogue = await saveCases(root, project, coverage);

        const message =
          coverage.coveredRequirements === coverage.totalRequirements
            ? `Generated ${catalogue.cases.length} test cases covering all ${coverage.totalRequirements} requirements.`
            : `Generated ${catalogue.cases.length} test cases covering ${coverage.coveredRequirements}/${coverage.totalRequirements} requirements (${coverage.coveragePercentage}%).`;

        void vscode.window.showInformationMessage(
          message +
            ' Use "RefactorSense: View Static Test Cases" to review. All cases are unverified until static analysis establishes evidence.'
        );
      } catch (e) {
        const errorMsg =
          'RefactorSense: ' + (e instanceof Error ? e.message : String(e));
        void vscode.window.showErrorMessage(errorMsg);

        // Restore previous cases if generation failed
        if (previousCases) {
          try {
            const folders = vscode.workspace.workspaceFolders;
            if (folders?.length) {
              const folder =
                folders.length === 1
                  ? folders[0]
                  : await vscode.window.showWorkspaceFolderPick();
              if (folder) {
                const root = folder.uri.fsPath;
                const project = await loadRequirements(root);
                await saveCases(root, project, previousCases.coverage);
                void vscode.window.showInformationMessage(
                  'Previous test cases restored.'
                );
              }
            }
          } catch (restoreErr) {
            // Silently fail restoration
          }
        }
      } finally {
        busy = false;
      }
    })
  );
}
