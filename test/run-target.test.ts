/**
 * Regression tests for the "Run after closing the file" bug.
 *
 * When a Java/Python tab is closed the extension must not fall back to the
 * stale editor and run that file. `pickRunTarget` only returns the tracked
 * editor while its document is still visible and open.
 */
import { describe, expect, it } from 'vitest';
import { isSupportedLanguage, pickRunTarget, type RunTargetEditor } from '../src/run-target';

function editor(uri: string, languageId = 'java', isClosed = false): RunTargetEditor {
  return { document: { uri: { toString: () => uri }, languageId, isClosed } };
}

describe('pickRunTarget', () => {
  it('uses the active supported editor', () => {
    const active = editor('file:///a.java');
    expect(pickRunTarget(active, 'file:///old.py', [active])).toBe(active);
  });

  it('falls back to the tracked editor while its tab is still visible', () => {
    const tracked = editor('file:///a.py', 'python');
    expect(pickRunTarget(undefined, 'file:///a.py', [tracked])).toBe(tracked);
  });

  it('does NOT run the tracked editor after its tab is closed', () => {
    const other = editor('file:///other.py', 'python');
    expect(pickRunTarget(undefined, 'file:///closed.java', [other])).toBeUndefined();
  });

  it('does NOT run a tracked document that is marked closed', () => {
    const closed = editor('file:///closed.java', 'java', true);
    expect(pickRunTarget(undefined, 'file:///closed.java', [closed])).toBeUndefined();
  });

  it('does not fall back to a hidden/background supported file when nothing is tracked', () => {
    const background = editor('file:///background.java');
    expect(pickRunTarget(undefined, undefined, [background])).toBeUndefined();
    expect(pickRunTarget(undefined, 'file:///closed.java', [])).toBeUndefined();
  });

  it('ignores an active editor for an unsupported language', () => {
    const readme = editor('file:///README.md', 'markdown');
    expect(pickRunTarget(readme, undefined, [readme])).toBeUndefined();
  });

  it('prefers the active supported editor over a different tracked one', () => {
    const active = editor('file:///b.java');
    const tracked = editor('file:///a.java');
    expect(pickRunTarget(active, 'file:///a.java', [tracked, active])).toBe(active);
  });
});

describe('isSupportedLanguage', () => {
  it('accepts java and python only', () => {
    expect(isSupportedLanguage('java')).toBe(true);
    expect(isSupportedLanguage('python')).toBe(true);
    expect(isSupportedLanguage('typescript')).toBe(false);
    expect(isSupportedLanguage('')).toBe(false);
  });
});
