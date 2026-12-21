/**
 * Single instrumented wrapper around validateWorkspace. Every validation
 * entry point (live coordinator, Run, Analyse) goes through it, so each run has
 * a run ID and start/finish events. The cursor is passed to the trace only;
 * it is never passed to validateWorkspace.
 */
import { validateWorkspace } from '../validation/workspace';
import type { ValidationResult } from '../validation/workspace';
import { probeCursorFunction } from './cursor-probe';
import type { CursorPos, CursorProbe } from './cursor-probe';
import { hashSource, nextRunId, summarize, trace } from './trace';
import type { TraceTrigger } from './trace';

export interface RunMeta {
  trigger: TraceTrigger;
  docUri: string;
  docVersion?: number;
  revision?: number;
  cursor?: CursorPos;
}

export interface TracedRun {
  result: ValidationResult;
  runId: number;
  sourceHash: string;
}

export async function tracedValidate(
  root: string,
  source: string,
  language: 'java' | 'python',
  meta: RunMeta,
  probe: CursorProbe = probeCursorFunction
): Promise<TracedRun> {
  const runId = nextRunId();
  const sourceHash = hashSource(source);
  const cursor = meta.cursor ? `${meta.cursor.line}:${meta.cursor.character}` : null;
  const base = {
    runId, trigger: meta.trigger, docUri: meta.docUri, docVersion: meta.docVersion ?? null,
    revision: meta.revision, sourceHash,
  };
  trace({ ...base, stage: 'start', cursor });

  if (meta.cursor) {
    void probe(source, language, meta.cursor).then(fn =>
      trace({ ...base, stage: 'cursor-probe', cursor, selectedFunction: fn ?? null })
    );
  }

  try {
    const result = await validateWorkspace(root, source, language);
    const s = summarize(result.findings);
    trace({ ...base, stage: 'finish', sourceVersion: result.sourceVersion, counts: s.counts, cases: s.cases, case1: s.case1 });
    return { result, runId, sourceHash };
  } catch (err) {
    trace({ ...base, stage: 'error', reason: err instanceof Error ? err.message : String(err) });
    throw err;
  }
}
