/**
 * Hospital Backward Compatibility Test
 * 
 * Verifies that old working cases still validate correctly with the improved validator.
 * These are the cases that produced 2 passed before v2.1.0 AI-generated cases broke them.
 */

import { describe, it, expect } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import type { StaticCase } from '../../src/ai/generator';
import type { Requirement } from '../../src/requirements/types';

describe('Hospital Backward Compatibility', () => {
  it('validates old CASE-2: Check maximum capacity with actual PatientAdmission.java', async () => {
    const sourceCode = `public class PatientAdmission {
      public void admitPatient(String patientIdentifier, int currentAdmissions) {
        if (currentAdmissions >= 50) {
          throw new IllegalArgumentException();
        }
        System.out.println("Patient admitted");
      }
    }`;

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

      // Old working case format
      const cases: StaticCase[] = [
        {
          id: 'CASE-2',
          requirementId: 'REQ-02',
          moduleId: 'MOD-01',
          title: 'Check maximum capacity',
          condition: 'currentAdmissions < 50',
          expectedEvidence: 'Boundary check: if (currentAdmissions >= 50) throw new Exception()',
          status: 'unverified',
          validationType: 'numeric_guard',
          supportedValidation: true,
        },
      ];

      const findings = evaluateCandidates(cases, root.rootNode, requirements);
      expect(findings).toHaveLength(1);
      expect(findings[0].status).toBe('passed');
    } finally {
      root.delete();
    }
  });

  it('validates old CASE-1: Patient identifier null guard', async () => {
    const sourceCode = `public class PatientAdmission {
      public void admitPatient(String patientIdentifier, int currentAdmissions) {
        if (patientIdentifier == null) {
          throw new IllegalArgumentException();
        }
      }
    }`;

    const root = await parseJava(sourceCode);
    try {
      const requirements: Requirement[] = [
        {
          id: 'REQ-01',
          moduleId: 'MOD-01',
          kind: 'userStory',
          text: 'As a receptionist I want to admit patients',
        },
      ];

      // Old working case
      const cases: StaticCase[] = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Admit a patient',
          condition: 'patientIdentifier != null',
          expectedEvidence: 'Pre-condition guard: if (!(patientIdentifier != null)) throw new Exception()',
          status: 'unverified',
          validationType: 'null_guard',
          supportedValidation: true,
        },
      ];

      const findings = evaluateCandidates(cases, root.rootNode, requirements);
      expect(findings).toHaveLength(1);
      expect(findings[0].status).toBe('passed');
    } finally {
      root.delete();
    }
  });

  it('validates that combining both guards gives 2 passed', async () => {
    const sourceCode = `public class PatientAdmission {
      public void admitPatient(String patientIdentifier, int currentAdmissions) {
        if (patientIdentifier == null) {
          throw new IllegalArgumentException();
        }
        if (currentAdmissions >= 50) {
          throw new IllegalArgumentException();
        }
        System.out.println("Patient admitted");
      }
    }`;

    const root = await parseJava(sourceCode);
    try {
      const requirements: Requirement[] = [
        {
          id: 'REQ-01',
          moduleId: 'MOD-01',
          kind: 'userStory',
          text: 'As a receptionist I want to admit patients',
        },
        {
          id: 'REQ-02',
          moduleId: 'MOD-01',
          kind: 'businessRule',
          text: 'Maximum capacity is 50 beds',
        },
      ];

      const cases: StaticCase[] = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Admit a patient',
          condition: 'patientIdentifier != null',
          expectedEvidence: 'Pre-condition guard',
          status: 'unverified',
          validationType: 'null_guard',
          supportedValidation: true,
        },
        {
          id: 'CASE-2',
          requirementId: 'REQ-02',
          moduleId: 'MOD-01',
          title: 'Check maximum capacity',
          condition: 'currentAdmissions < 50',
          expectedEvidence: 'Boundary check',
          status: 'unverified',
          validationType: 'numeric_guard',
          supportedValidation: true,
        },
      ];

      const findings = evaluateCandidates(cases, root.rootNode, requirements);
      expect(findings).toHaveLength(2);
      const passedCount = findings.filter(f => f.status === 'passed').length;
      expect(passedCount).toBe(2);
    } finally {
      root.delete();
    }
  });

  it('recognizes that REQ-11 "total >= 0" is correct condition', async () => {
    const sourceCode = `public class Billing {
      private int total = 0;
      public void recordTransaction(int amount) {
        if (total + amount < 0) {
          throw new IllegalArgumentException();
        }
        total += amount;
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

      // Correct old case with actual semantics
      const cases: StaticCase[] = [
        {
          id: 'CASE-11',
          requirementId: 'REQ-11',
          moduleId: 'MOD-04',
          title: 'Total must not be negative',
          condition: 'total >= 0',
          expectedEvidence: 'Boundary check: if (total < 0) throw new Exception()',
          status: 'unverified',
          validationType: 'numeric_guard',
          supportedValidation: true,
        },
      ];

      const findings = evaluateCandidates(cases, root.rootNode, requirements);
      expect(findings).toHaveLength(1);
      // May pass or unverified (compound expression), but not fail
      expect(['passed', 'unverified']).toContain(findings[0].status);
    } finally {
      root.delete();
    }
  });
});
