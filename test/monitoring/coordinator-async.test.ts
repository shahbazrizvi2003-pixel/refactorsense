/**
 * Phase 05C.2: overlapping asynchronous validation runs.
 * An older run that finishes after a newer run must never be published,
 * cached, or reach the status bar.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ValidationResult } from '../../src/validation/workspace';
import type { TextDocument } from '../../src/monitoring/coordinator';

const env = vi.hoisted(() => ({
  sep: process.platform === 'win32' ? '\\' : '/',
  root: process.platform === 'win32' ? 'C:\\ws' : '/ws',
  editor: undefined as unknown,
  validate: vi.fn(),
}));

vi.mock('vscode', () => ({
  window: { get activeTextEditor() { return env.editor; } },
  workspace: {
    workspaceFolders: [{ uri: { fsPath: env.root } }],
    asRelativePath: (p: string) => p,
  },
}));
vi.mock('../../src/validation/workspace', () => ({ validateWorkspace: env.validate }));
vi.mock('../../src/diagnostics/cursor-probe', () => ({
  probeCursorFunction: async () => 'admit_patient',
}));

import { createAnalysisCoordinator } from '../../src/monitoring/coordinator';
import { getTraceBuffer, resetTrace } from '../../src/diagnostics/trace';

interface Deferred<T> { promise: Promise<T>; resolve: (v: T) => void }
function deferred<T>(): Deferred<T> {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>(r => { resolve = r; });
  return { promise, resolve };
}

function resultFor(case1: 'passed' | 'unverified', version: number): ValidationResult {
  return {
    context: {
      classNames: [], functionNames: [], allSymbols: '', ambiguous: false,
      matchedModuleId: 'MOD-ADMISSION', relevantCases: [],
    },
    findings: [{ ruleId: 'CASE-1', line: 15, column: 0, message: 'm', status: case1, sourceVersion: version }],
    timestamp: 0,
    sourceVersion: version,
  };
}

interface Posted { type: string; validation?: { cases: Array<{ id: string; status: string }> } }

describe('Phase 05C.2: overlapping asynchronous validation', () => {
  let text = '';
  let uriCounter = 0;
  let doc: TextDocument;
  let uri: string;
  const post = vi.fn<(m: Posted) => void>();
  const live = vi.fn<(r: ValidationResult | undefined) => void>();

  const published = (): Posted[] => post.mock.calls.map(c => c[0]).filter(m => m.type === 'validationResult');
  const makeCoordinator = () =>
    createAnalysisCoordinator(env.root, { post } as unknown as Parameters<typeof createAnalysisCoordinator>[1], live);

  beforeEach(() => {
    vi.useFakeTimers();
    resetTrace();
    env.validate.mockReset();
    post.mockReset();
    live.mockReset();
    uri = `file:///ws/doc-${++uriCounter}.py`;
    text = 'v0';
    doc = {
      uri: { toString: () => uri }, languageId: 'python', isClosed: false, version: 5,
      fileName: `${env.root}${env.sep}doc.py`, getText: () => text,
    };
    env.editor = { document: doc, selection: { active: { line: 3, character: 7 } } };
  });
  afterEach(() => { vi.useRealTimers(); });

  it('drops an older run that finishes after a newer run (text changed between runs)', async () => {
    const run1 = deferred<ValidationResult>(), run2 = deferred<ValidationResult>();
    env.validate.mockImplementationOnce(() => run1.promise).mockImplementationOnce(() => run2.promise);
    const c = makeCoordinator();

    text = 'v1'; c.onDocumentChange(doc); await vi.advanceTimersByTimeAsync(500); // run 1 in flight
    text = 'v2'; c.onDocumentChange(doc); await vi.advanceTimersByTimeAsync(500); // run 2 in flight
    expect(env.validate).toHaveBeenCalledTimes(2);

    run2.resolve(resultFor('passed', 2)); await vi.advanceTimersByTimeAsync(0);
    run1.resolve(resultFor('unverified', 1)); await vi.advanceTimersByTimeAsync(0);

    expect(published()).toHaveLength(1);
    expect(published()[0].validation?.cases[0]).toMatchObject({ id: 'CASE-1', status: 'passed' });
    expect(c.getLastValidation(uri)?.findings[0].status).toBe('passed');
    expect(live).toHaveBeenLastCalledWith(expect.objectContaining({ sourceVersion: 2 }));
    expect(live.mock.calls.filter(([r]) => r?.findings[0].status === 'unverified')).toHaveLength(0);

    const events = getTraceBuffer();
    expect(events.find(e => e.stage === 'reject' && e.runId === 1)?.reason).toMatch(/superseded/);
    expect(events.filter(e => e.stage === 'publish' && e.target === 'sidebar').map(e => e.runId)).toEqual([2]);
  });

  it('drops an older run even when the text is identical (revision guard alone)', async () => {
    const run1 = deferred<ValidationResult>(), run2 = deferred<ValidationResult>();
    env.validate.mockImplementationOnce(() => run1.promise).mockImplementationOnce(() => run2.promise);
    const c = makeCoordinator();

    text = 'same'; c.onDocumentChange(doc); await vi.advanceTimersByTimeAsync(500);          // run 1 in flight
    c.onEditorChange({ document: doc }, 'watcher-refresh'); await vi.advanceTimersByTimeAsync(500); // run 2, same text

    run2.resolve(resultFor('passed', 2)); await vi.advanceTimersByTimeAsync(0);
    run1.resolve(resultFor('unverified', 1)); await vi.advanceTimersByTimeAsync(0);

    expect(published().map(m => m.validation?.cases[0].status)).toEqual(['passed']);
    expect(c.getLastValidation(uri)?.findings[0].status).toBe('passed');
    const rejected = getTraceBuffer().find(e => e.stage === 'reject' && e.runId === 1);
    expect(rejected?.reason).toBe('superseded-by-revision-2');
  });

  it('publishes runs that finish in order, newest last', async () => {
    env.validate
      .mockResolvedValueOnce(resultFor('unverified', 1))
      .mockResolvedValueOnce(resultFor('passed', 2));
    const c = makeCoordinator();

    text = 'a'; c.onDocumentChange(doc); await vi.advanceTimersByTimeAsync(500);
    text = 'b'; c.onDocumentChange(doc); await vi.advanceTimersByTimeAsync(500);

    expect(published().map(m => m.validation?.cases[0].status)).toEqual(['unverified', 'passed']);
    expect(c.getLastValidation(uri)?.findings[0].status).toBe('passed');
  });

  it('traces trigger, run ID, document version, source hash, cursor, selected function, CASE-1 and publication', async () => {
    env.validate.mockResolvedValueOnce(resultFor('passed', 1));
    const c = makeCoordinator();
    text = 'traced'; c.onDocumentChange(doc, 'document-state-change'); await vi.advanceTimersByTimeAsync(500);

    const ev = getTraceBuffer();
    expect(ev.find(e => e.stage === 'trigger')).toMatchObject({ trigger: 'document-state-change', docVersion: 5 });
    const start = ev.find(e => e.stage === 'start');
    expect(start).toMatchObject({ runId: 1, trigger: 'document-state-change', docVersion: 5, cursor: '3:7' });
    expect(start?.sourceHash).toMatch(/^[0-9a-f]{12}$/);
    expect(ev.find(e => e.stage === 'cursor-probe')).toMatchObject({ runId: 1, selectedFunction: 'admit_patient' });
    expect(ev.find(e => e.stage === 'finish')).toMatchObject({ runId: 1, case1: 'passed' });
    expect(ev.filter(e => e.stage === 'publish').map(e => e.target)).toEqual(['cache', 'statusbar', 'sidebar']);
  });

  it('never passes the cursor to validateWorkspace', async () => {
    env.validate.mockResolvedValueOnce(resultFor('passed', 1));
    const c = makeCoordinator();
    text = 'x'; c.onDocumentChange(doc); await vi.advanceTimersByTimeAsync(500);
    expect(env.validate.mock.calls[0]).toHaveLength(3);
  });
});
