/**
 * Phase 05C.2: validation must not depend on the cursor.
 * Batch 1: six formerly unsupported cases now assert PASSED, not UNVERIFIED.
 * All original cursor, module, case-count and snapshot assertions are retained.
 *
 * These tests are mandatory. A missing or empty fixture FAILS the run; it is
 * never skipped. Each fixture asserts the exact applicable cases and statuses,
 * so an empty or "unverified" result cannot pass by being equal to itself.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { validateWorkspace } from '../../src/validation/workspace';
import type { ValidationResult } from '../../src/validation/workspace';

const ROOT = path.resolve(__dirname, '../fixtures/hospital-python');

type Status = 'passed' | 'failed' | 'unverified';
interface Fixture {
  file: string;
  moduleId: string;
  /** The case the defect report tracks: passes with the cursor inside the operation. */
  firstCase: string;
  expected: Record<string, Status>;
}

const FIXTURES: Fixture[] = [
  {
    file: 'patient_admission.py',
    moduleId: 'MOD-ADMISSION',
    firstCase: 'CASE-1',
    expected: {
      'CASE-1': 'passed', 'CASE-2': 'passed', 'CASE-3': 'passed',
      'CASE-4': 'passed', 'CASE-5': 'passed', 'CASE-6': 'passed',
    },
  },
  {
    // GOOD discharge fixture based on the user-tested implementation.
    file: 'patient_discharge.py',
    moduleId: 'MOD-DISCHARGE',
    firstCase: 'CASE-13',
    expected: {
      'CASE-13': 'passed', 'CASE-14': 'passed', 'CASE-15': 'passed',
      'CASE-16': 'passed', 'CASE-17': 'passed', 'CASE-18': 'passed',
    },
  },
];

// Callers of the 2.1.4 era passed cursor coordinates. The engine must ignore them.
type CursorCall = (
  root: string, source: string, language: 'java' | 'python', line: number, column: number
) => Promise<ValidationResult>;
const validateAtCursor: CursorCall = validateWorkspace;

const statusMap = (r: ValidationResult): Record<string, string | undefined> =>
  Object.fromEntries(r.findings.map(f => [f.ruleId, f.status]));
const snapshot = (r: ValidationResult): string =>
  JSON.stringify(r.findings.map(f => [f.ruleId, f.status, f.line, f.message]));

for (const fx of FIXTURES) {
  describe(`Phase 05C.2 cursor independence: ${fx.file}`, () => {
    const full = path.join(ROOT, fx.file);

    it('fixture is present and non-empty (never skipped)', () => {
      expect(fs.existsSync(full), `missing mandatory fixture ${full}`).toBe(true);
      expect(fs.statSync(full).size, `fixture ${full} is empty`).toBeGreaterThan(0);
    });

    it('whole-file validation finds exactly six applicable cases with the expected statuses', async () => {
      const r = await validateWorkspace(ROOT, fs.readFileSync(full, 'utf8'), 'python');
      expect(r.context.ambiguous).toBe(false);
      expect(r.context.matchedModuleId).toBe(fx.moduleId);
      expect(r.context.relevantCases).toHaveLength(6);
      expect(r.findings).toHaveLength(6);
      expect(statusMap(r)).toEqual(fx.expected);
      expect(statusMap(r)[fx.firstCase]).toBe('passed');
    });

    it('is identical at every line and three columns per line (all functions, class body, blank lines, EOF)', async () => {
      const src = fs.readFileSync(full, 'utf8');
      const baseline = await validateWorkspace(ROOT, src, 'python');
      // Guard against comparing two equally-empty results.
      expect(baseline.findings).toHaveLength(6);
      expect(statusMap(baseline)).toEqual(fx.expected);

      const expectedSnapshot = snapshot(baseline);
      const lines = src.split('\n');
      for (let line = 0; line <= lines.length; line++) {
        const len = lines[line]?.length ?? 0;
        for (const col of [0, Math.floor(len / 2), len]) {
          const r = await validateAtCursor(ROOT, src, 'python', line, col);
          expect(statusMap(r), `${fx.file} @ ${line}:${col}`).toEqual(fx.expected);
          expect(snapshot(r), `${fx.file} @ ${line}:${col}`).toBe(expectedSnapshot);
        }
      }
    });
  });
}
