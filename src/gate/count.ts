/**
 * Pure gate arithmetic, testable without the VS Code API.
 * The gate allows execution when passedCount >= minPassCount.
 */
export function isAllowed(passedCount: number, minPassCount: number): boolean {
  return passedCount >= minPassCount;
}
