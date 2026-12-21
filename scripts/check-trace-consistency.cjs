/**
 * Reads a saved copy of the RefactorSense output channel and verifies that every
 * source hash was always validated to the same case statuses.
 * Usage: node scripts/check-trace-consistency.cjs <saved-output.log>
 * Exit 0 = consistent, 1 = at least one source hash produced different results.
 */
const fs = require('fs');
const events = fs.readFileSync(process.argv[2], 'utf8').split('\n')
  .filter(l => l.includes('TRACE {'))
  .map(l => JSON.parse(l.slice(l.indexOf('TRACE {') + 6)));
const byHash = new Map();
for (const e of events.filter(e => e.stage === 'finish')) {
  const k = `${e.docUri} @ ${e.sourceHash}`;
  if (!byHash.has(k)) byHash.set(k, new Map());
  const m = byHash.get(k);
  m.set(e.cases, [...(m.get(e.cases) || []), `run ${e.runId} (${e.trigger}, cursor ${e.cursor ?? 'n/a'})`]);
}
let bad = false;
if (!events.length || !byHash.size) { console.error('FAIL missing trace events or completed runs'); bad = true; }
const allowedReject = /^(document-closed-before-start|superseded-by-revision-\d+|document-closed|document-changed-during-run|not-active-editor \(cached only\))$/;
for (const e of events) {
  if (!e.build || e.build === 'dev-unstamped') { console.error('FAIL missing packaged build stamp'); bad = true; }
  if (e.stage === 'reject' && !allowedReject.test(e.reason || '')) { console.error('FAIL unexpected rejection', e.reason); bad = true; }
  if (e.stage === 'error') { console.error('FAIL runtime error', e.reason); bad = true; }
}
for (const [k, m] of byHash) {
  const ok = m.size === 1;
  bad ||= !ok;
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${k}: ${[...m.values()].reduce((n, r) => n + r.length, 0)} run(s), ${m.size} distinct result(s)`);
  if (!ok) for (const [cases, runs] of m) console.log(`       ${cases}\n         <- ${runs.join('; ')}`);
}
const builds = new Set(events.map(e => e.build));
console.log(`builds seen in log: ${[...builds].join(', ')}`);
if (builds.size > 1) { console.log('FAIL more than one build wrote to this log'); bad = true; }
process.exit(bad ? 1 : 0);
