/**
 * Pure target selection for "RefactorSense: Run".
 *
 * The side-panel button moves focus into the webview, so
 * `window.activeTextEditor` can be undefined even while a file is open.
 * We therefore fall back to the last supported editor — but only while that
 * exact document is still visible in an editor group. A closed tab is no
 * longer visible, so a stale reference can never make the extension run a
 * file that is no longer open.
 */

export interface RunTargetDocument {
  readonly uri: { toString(): string };
  readonly languageId: string;
  readonly isClosed: boolean;
}

export interface RunTargetEditor {
  readonly document: RunTargetDocument;
}

export function isSupportedLanguage(languageId: string): boolean {
  return languageId === 'java' || languageId === 'python';
}

function isRunnable(editor: RunTargetEditor): boolean {
  return isSupportedLanguage(editor.document.languageId) && !editor.document.isClosed;
}

/**
 * Returns the editor to analyse, or undefined when no supported file is open.
 * `trackedUri` is the URI of the last supported editor that had focus.
 */
export function pickRunTarget<E extends RunTargetEditor>(
  active: E | undefined,
  trackedUri: string | undefined,
  visible: readonly E[],
): E | undefined {
  if (active && isRunnable(active)) return active;
  if (!trackedUri) return undefined;
  return visible.find(e => e.document.uri.toString() === trackedUri && isRunnable(e));
}
