/**
 * Phase 05C.2 runtime tracing.
 *
 * Purely observational: nothing here feeds back into validation. Every
 * validation entry point, result writer and consumer emits events that share a
 * run ID, so one run can be followed from trigger to publication.
 * No `vscode` import: the sink is injected so this module is unit-testable.
 */
import { createHash } from 'node:crypto';
import type { Finding } from '../gate/gate';

declare const __BUILD_STAMP__: string;

/** Injected by esbuild at package time; 'dev-unstamped' means an unbundled run. */
export const BUILD_STAMP: string =
  typeof __BUILD_STAMP__ === 'string' ? __BUILD_STAMP__ : 'dev-unstamped';

export type TraceTrigger =
  | 'document-edit'
  | 'document-state-change' // onDidChangeTextDocument with no content change (dirty/saved/reverted)
  | 'editor-change'
  | 'watcher-refresh'
  | 'startup-refresh'
  | 'run-command'
  | 'analyse-command';

export type TraceStage =
  | 'trigger'
  | 'start'
  | 'cursor-probe'
  | 'finish'
  | 'publish'
  | 'reject'
  | 'consume'
  | 'error';

export type PublishTarget = 'cache' | 'sidebar' | 'statusbar' | 'gate';

export interface TraceEvent {
  seq: number;
  ts: string;
  build: string;
  stage: TraceStage;
  runId?: number;
  trigger?: TraceTrigger;
  docUri?: string;
  docVersion?: number | null;
  revision?: number;
  sourceHash?: string;
  cursor?: string | null;
  selectedFunction?: string | null;
  sourceVersion?: number;
  case1?: string;
  cases?: string;
  counts?: string;
  target?: PublishTarget;
  detail?: string;
  reason?: string;
}

export type TraceInput = Omit<TraceEvent, 'seq' | 'ts' | 'build'>;

const MAX_BUFFER = 1000;
let seq = 0;
let runCounter = 0;
let sink: (line: string) => void = () => undefined;
const buffer: TraceEvent[] = [];

export function setTraceSink(fn: (line: string) => void): void {
  sink = fn;
}

export function nextRunId(): number {
  return ++runCounter;
}

export function hashSource(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 12);
}

export function trace(input: TraceInput): TraceEvent {
  const event: TraceEvent = { seq: ++seq, ts: new Date().toISOString(), build: BUILD_STAMP, ...input };
  buffer.push(event);
  if (buffer.length > MAX_BUFFER) buffer.shift();
  sink(`TRACE ${JSON.stringify(event)}`);
  return event;
}

export function getTraceBuffer(): readonly TraceEvent[] {
  return buffer;
}

/** Test helper. */
export function resetTrace(): void {
  buffer.length = 0;
  seq = 0;
  runCounter = 0;
  sink = () => undefined;
}

const initial = (s: Finding['status']): string => (s === 'passed' ? 'P' : s === 'failed' ? 'F' : 'U');

export function summarize(findings: readonly Finding[]): { counts: string; cases: string; case1: string } {
  let p = 0, f = 0, u = 0;
  for (const x of findings) {
    if (x.status === 'passed') p++;
    else if (x.status === 'failed') f++;
    else u++;
  }
  return {
    counts: `P${p} F${f} U${u} of ${findings.length}`,
    cases: findings.map(x => `${x.ruleId}:${initial(x.status)}`).join(' '),
    case1: findings.find(x => x.ruleId === 'CASE-1')?.status ?? 'n/a',
  };
}
