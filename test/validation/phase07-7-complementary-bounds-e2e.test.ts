import { describe, it, expect } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { parsePython } from '../../src/parser/python-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import type { StaticCase } from '../../src/ai/generator';
import type { Requirement } from '../../src/requirements/types';

/**
 * E2E test: Both minimum and maximum bounds in same function.
 * This tests the ACTUAL case reported by user: both guards present simultaneously.
 */

async function checkBothBounds(
  lang: 'java' | 'python',
  params: string,
  guards: string[],
  requirements: Array<{ id: string; text: string; condition: string }>,
): Promise<Record<string, 'passed' | 'failed' | 'unverified'>> {
  const reqs: Requirement[] = requirements.map((r) => ({
    id: r.id,
    moduleId: 'TEST',
    kind: 'precondition',
    text: r.text,
  }));

  const cases: StaticCase[] = requirements.map((r) => ({
    id: r.id + '_CASE',
    requirementId: r.id,
    moduleId: 'TEST',
    title: r.text,
    condition: r.condition,
    expectedEvidence: 'Entry guard',
    status: 'unverified',
    supportedValidation: true,
  }));

  const code =
    lang === 'java'
      ? `class Example { void act(${params}) { ${guards.map((g) => `if (${g}) throw new IllegalArgumentException();`).join('\n')} } }`
      : `def act(${params}):\n${guards.map((g) => `    if ${g}:\n        raise ValueError()\n`).join('')}    return True\n`;

  const tree = await (lang === 'java' ? parseJava(code) : parsePython(code));
  try {
    const findings = evaluateCandidates(cases, tree.rootNode, reqs);
    const result: Record<string, 'passed' | 'failed' | 'unverified'> = {};
    for (const f of findings) {
      result[f.ruleId] = f.status as 'passed' | 'failed' | 'unverified';
    }
    return result;
  } finally {
    tree.delete();
  }
}

describe('Phase 07.7 E2E: Complementary bounds in same function', () => {
  it('Java: HOS-09 (min) + HOS-10 (max) both present, minimum guard first', async () => {
    const result = await checkBothBounds('java', 'int appointmentDuration', ['appointmentDuration < 15', 'appointmentDuration > 60'], [
      { id: 'HOS-09', text: 'Duration must be at least 15 minutes', condition: 'appointmentDuration >= 15' },
      { id: 'HOS-10', text: 'Duration cannot exceed 60 minutes', condition: 'appointmentDuration <= 60' },
    ]);
    expect(result['HOS-09_CASE']).toBe('passed');
    expect(result['HOS-10_CASE']).toBe('passed');
  });

  it('Java: HOS-09 (min) + HOS-10 (max) both present, maximum guard first', async () => {
    const result = await checkBothBounds('java', 'int appointmentDuration', ['appointmentDuration > 60', 'appointmentDuration < 15'], [
      { id: 'HOS-09', text: 'Duration must be at least 15 minutes', condition: 'appointmentDuration >= 15' },
      { id: 'HOS-10', text: 'Duration cannot exceed 60 minutes', condition: 'appointmentDuration <= 60' },
    ]);
    expect(result['HOS-09_CASE']).toBe('passed');
    expect(result['HOS-10_CASE']).toBe('passed');
  });

  it('Python: HOS-09 (min) + HOS-10 (max) both present', async () => {
    const result = await checkBothBounds('python', 'appointmentDuration', ['appointmentDuration < 15', 'appointmentDuration > 60'], [
      { id: 'HOS-09', text: 'Duration must be at least 15 minutes', condition: 'appointmentDuration >= 15' },
      { id: 'HOS-10', text: 'Duration cannot exceed 60 minutes', condition: 'appointmentDuration <= 60' },
    ]);
    expect(result['HOS-09_CASE']).toBe('passed');
    expect(result['HOS-10_CASE']).toBe('passed');
  });

  it('Java: Inverted minimum guard should fail', async () => {
    const result = await checkBothBounds('java', 'int appointmentDuration', ['appointmentDuration >= 15', 'appointmentDuration > 60'], [
      { id: 'HOS-09', text: 'Duration must be at least 15 minutes', condition: 'appointmentDuration >= 15' },
    ]);
    expect(result['HOS-09_CASE']).toBe('failed');
  });

  it('Java: Incorrect minimum bound should fail', async () => {
    const result = await checkBothBounds('java', 'int appointmentDuration', ['appointmentDuration < 20', 'appointmentDuration > 60'], [
      { id: 'HOS-09', text: 'Duration must be at least 15 minutes', condition: 'appointmentDuration >= 15' },
    ]);
    expect(result['HOS-09_CASE']).toBe('failed');
  });

  it('Java: Incorrect maximum bound should fail', async () => {
    const result = await checkBothBounds('java', 'int appointmentDuration', ['appointmentDuration < 15', 'appointmentDuration > 50'], [
      { id: 'HOS-10', text: 'Duration cannot exceed 60 minutes', condition: 'appointmentDuration <= 60' },
    ]);
    expect(result['HOS-10_CASE']).toBe('failed');
  });
});
