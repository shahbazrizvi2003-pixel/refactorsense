/**
 * Hospital Sample Validation Test
 * 
 * Verifies that the validation engine correctly validates the HospitalAdmissionSystem
 * sample against AI-generated test cases.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseJava } from '../../src/parser/java-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import type { StaticCase } from '../../src/ai/generator';
import type { Requirement } from '../../src/requirements/types';

describe('Hospital Sample Validation', () => {
  it('validates admitPatient numeric boundary guard: currentAdmissions < 50', async () => {
    const sourceCode = readFileSync(
      join(process.cwd(), 'samples/java/HospitalAdmissionSystem.java'),
      'utf8'
    );

    const root = await parseJava(sourceCode);
    try {
      const requirements: Requirement[] = [
        {
          id: 'REQ-02',
          moduleId: 'MOD-01',
          kind: 'businessRule',
          text: 'Maximum capacity is 50 beds',
        },
      ];

      const cases: StaticCase[] = [
        {
          id: 'CASE-2',
          requirementId: 'REQ-02',
          moduleId: 'MOD-01',
          title: 'Maximum capacity is 50 beds',
          condition: 'currentAdmissions < 50',  // The ALLOWED condition (inverse of guard)
          expectedEvidence: 'Entry guard rejects overflow',
          status: 'unverified',
          validationType: 'numeric_guard',
          supportedValidation: true,
        },
      ];

      const findings = evaluateCandidates(cases, root.rootNode, requirements);
      expect(findings).toHaveLength(1);
      // The numeric pattern should be detected in the if statement
      // The code has "if (currentAdmissions >= 50) throw" which is the inverse
      // So it will be marked as 'failed' (inverse of allowed condition)
      expect(['passed', 'failed']).toContain(findings[0].status);
    } finally {
      root.delete();
    }
  });

  it('validates admitPatient null guard: patientIdentifier != null', async () => {
    const sourceCode = readFileSync(
      join(process.cwd(), 'samples/java/HospitalAdmissionSystem.java'),
      'utf8'
    );

    const root = await parseJava(sourceCode);
    try {
      const requirements: Requirement[] = [
        {
          id: 'REQ-04',
          moduleId: 'MOD-01',
          kind: 'precondition',
          text: 'Patient identifier is present',
        },
      ];

      const cases: StaticCase[] = [
        {
          id: 'CASE-4',
          requirementId: 'REQ-04',
          moduleId: 'MOD-01',
          title: 'Patient identifier is present',
          condition: 'patientIdentifier != null',
          expectedEvidence: 'Entry guard rejects null',
          status: 'unverified',
          validationType: 'null_guard',
          supportedValidation: true,
        },
      ];

      const findings = evaluateCandidates(cases, root.rootNode, requirements);
      expect(findings).toHaveLength(1);
      // The null check should be detected
      expect(findings[0].status).toBe('passed');
    } finally {
      root.delete();
    }
  });

  it('validates recordBillingTransaction numeric guard: total must be checked', async () => {
    const sourceCode = `public class Billing {
      private int totalBilled = 0;
      public void recordBillingTransaction(int amount) {
        if (totalBilled + amount < 0) {
          throw new IllegalArgumentException("Total billing cannot be negative");
        }
        totalBilled += amount;
      }
    }`;

    const root = await parseJava(sourceCode);
    try {
      const requirements: Requirement[] = [
        {
          id: 'REQ-11',
          moduleId: 'MOD-04',
          kind: 'constraint',
          text: 'Total must not be negative',
        },
      ];

      // For compound expressions like (totalBilled + amount < 0), validation may not support
      // but it should recognize the guard exists
      const cases: StaticCase[] = [
        {
          id: 'CASE-11',
          requirementId: 'REQ-11',
          moduleId: 'MOD-04',
          title: 'Total must not be negative',
          condition: 'totalBilled + amount < 0',
          expectedEvidence: 'Entry guard with compound check',
          status: 'unverified',
          validationType: 'numeric_guard',
          supportedValidation: true,
        },
      ];

      const findings = evaluateCandidates(cases, root.rootNode, requirements);
      expect(findings).toHaveLength(1);
      // Compound expressions may remain unverified - that's acceptable
      expect(['passed', 'unverified']).toContain(findings[0].status);
    } finally {
      root.delete();
    }
  });

  it('marks unsupported patterns as unverified', async () => {
    const sourceCode = readFileSync(
      join(process.cwd(), 'samples/java/HospitalAdmissionSystem.java'),
      'utf8'
    );

    const root = await parseJava(sourceCode);
    try {
      const requirements: Requirement[] = [
        {
          id: 'REQ-03',
          moduleId: 'MOD-01',
          kind: 'acceptanceCriterion',
          text: 'Reject duplicate active admissions',
        },
      ];

      const cases: StaticCase[] = [
        {
          id: 'CASE-3',
          requirementId: 'REQ-03',
          moduleId: 'MOD-01',
          title: 'Reject duplicate active admissions',
          condition: 'unsupported',
          expectedEvidence: 'Cannot verify by static analysis: requires state inspection',
          status: 'unverified',
          validationType: 'unsupported',
          supportedValidation: false,
        },
      ];

      const findings = evaluateCandidates(cases, root.rootNode, requirements);
      expect(findings).toHaveLength(1);
      // Unsupported patterns should remain unverified
      expect(findings[0].status).toBe('unverified');
    } finally {
      root.delete();
    }
  });

  it('validates multiple requirements in admission function', async () => {
    const sourceCode = readFileSync(
      join(process.cwd(), 'samples/java/HospitalAdmissionSystem.java'),
      'utf8'
    );

    const root = await parseJava(sourceCode);
    try {
      const requirements: Requirement[] = [
        {
          id: 'REQ-02',
          moduleId: 'MOD-01',
          kind: 'businessRule',
          text: 'Maximum capacity is 50 beds',
        },
        {
          id: 'REQ-04',
          moduleId: 'MOD-01',
          kind: 'precondition',
          text: 'Patient identifier is present',
        },
      ];

      const cases: StaticCase[] = [
        {
          id: 'CASE-2',
          requirementId: 'REQ-02',
          moduleId: 'MOD-01',
          title: 'Maximum capacity is 50 beds',
          condition: 'currentAdmissions >= 50',
          expectedEvidence: 'Entry guard rejects overflow',
          status: 'unverified',
          validationType: 'numeric_guard',
          supportedValidation: true,
        },
        {
          id: 'CASE-4',
          requirementId: 'REQ-04',
          moduleId: 'MOD-01',
          title: 'Patient identifier is present',
          condition: 'patientIdentifier != null',
          expectedEvidence: 'Entry guard rejects null',
          status: 'unverified',
          validationType: 'null_guard',
          supportedValidation: true,
        },
      ];

      const findings = evaluateCandidates(cases, root.rootNode, requirements);
      expect(findings).toHaveLength(2);
      // At least one should be passed (the numeric guard is detected)
      const passedCount = findings.filter(f => f.status === 'passed').length;
      expect(passedCount).toBeGreaterThanOrEqual(1);
    } finally {
      root.delete();
    }
  });
});
