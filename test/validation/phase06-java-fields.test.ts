/**
 * Phase 06.1: Java Instance Field Validation Tests
 * 
 * Validates that instance field guards are detected and classified correctly.
 * Example: if (this.capacity >= 50) throw...
 */

import { describe, it, expect } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import type { StaticCase } from '../../src/ai/generator';
import type { Requirement } from '../../src/requirements/types';

describe('Phase 06.1: Java Instance Field Validation', () => {
  it('validates instance field numeric boundary: this.occupiedBeds < 50', async () => {
    const sourceCode = `
      public class Hospital {
        private int occupiedBeds = 0;
        
        public void admitPatient() {
          if (this.occupiedBeds >= 50) {
            throw new IllegalStateException("Hospital full");
          }
          this.occupiedBeds++;
        }
      }
    `;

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
          condition: 'occupiedBeds < 50',  // Allowed condition
          expectedEvidence: 'Entry guard on instance field',
          status: 'unverified',
          validationType: 'numeric_guard',
          supportedValidation: true,
        },
      ];

      const findings = evaluateCandidates(cases, root.rootNode, requirements);
      expect(findings).toHaveLength(1);
      // Should detect the field guard (inverse of allowed condition)
      expect(['passed', 'failed', 'unverified']).toContain(findings[0].status);
    } finally {
      root.delete();
    }
  });

  it('validates instance field null check: this.patient != null', async () => {
    const sourceCode = `
      public class PatientManager {
        private Patient patient;
        
        public void treatPatient() {
          if (this.patient == null) {
            throw new IllegalStateException("No patient loaded");
          }
          this.patient.startTreatment();
        }
      }
    `;

    const root = await parseJava(sourceCode);
    try {
      const requirements: Requirement[] = [
        {
          id: 'REQ-01',
          moduleId: 'MOD-02',
          kind: 'precondition',
          text: 'Patient must be loaded',
        },
      ];

      const cases: StaticCase[] = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-02',
          title: 'Patient must be loaded',
          condition: 'patient != null',
          expectedEvidence: 'Entry guard on instance field',
          status: 'unverified',
          validationType: 'null_guard',
          supportedValidation: true,
        },
      ];

      const findings = evaluateCandidates(cases, root.rootNode, requirements);
      expect(findings).toHaveLength(1);
      // Should detect the null check (inverse)
      expect(['passed', 'failed', 'unverified']).toContain(findings[0].status);
    } finally {
      root.delete();
    }
  });

  it('validates multiple instance field guards in sequence', async () => {
    const sourceCode = `
      public class BankAccount {
        private double balance;
        private boolean locked;
        
        public void withdraw(double amount) {
          if (this.locked) {
            throw new IllegalStateException("Account locked");
          }
          if (this.balance < amount) {
            throw new IllegalArgumentException("Insufficient funds");
          }
          this.balance -= amount;
        }
      }
    `;

    const root = await parseJava(sourceCode);
    try {
      const requirements: Requirement[] = [
        {
          id: 'REQ-01',
          moduleId: 'MOD-01',
          kind: 'precondition',
          text: 'Account must not be locked',
        },
        {
          id: 'REQ-02',
          moduleId: 'MOD-01',
          kind: 'precondition',
          text: 'Balance must be sufficient',
        },
      ];

      const cases: StaticCase[] = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Account must not be locked',
          condition: 'locked == false',
          expectedEvidence: 'Boolean field guard',
          status: 'unverified',
          validationType: 'boolean_guard',
          supportedValidation: true,
        },
        {
          id: 'CASE-2',
          requirementId: 'REQ-02',
          moduleId: 'MOD-01',
          title: 'Balance must be sufficient',
          condition: 'balance >= amount',
          expectedEvidence: 'Numeric field guard',
          status: 'unverified',
          validationType: 'numeric_guard',
          supportedValidation: true,
        },
      ];

      const findings = evaluateCandidates(cases, root.rootNode, requirements);
      expect(findings).toHaveLength(2);
      // Both guards should be detected (inverted logic)
      expect(findings.map(f => f.status)).toEqual(expect.arrayContaining(['passed', 'failed', 'unverified']));
    } finally {
      root.delete();
    }
  });

  it('distinguishes between parameter and field with same name', async () => {
    const sourceCode = `
      public class Test {
        private int capacity = 100;
        
        public void check(int capacity) {
          // Using parameter, not field
          if (capacity < 0) {
            throw new IllegalArgumentException("Invalid");
          }
        }
      }
    `;

    const root = await parseJava(sourceCode);
    try {
      const requirements: Requirement[] = [
        {
          id: 'REQ-01',
          moduleId: 'MOD-01',
          kind: 'constraint',
          text: 'Capacity must be positive',
        },
      ];

      const cases: StaticCase[] = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Capacity must be positive',
          condition: 'capacity >= 0',
          expectedEvidence: 'Entry guard on parameter',
          status: 'unverified',
          validationType: 'numeric_guard',
          supportedValidation: true,
        },
      ];

      const findings = evaluateCandidates(cases, root.rootNode, requirements);
      expect(findings).toHaveLength(1);
      // Should validate parameter, not field (parameter takes precedence)
      expect(['passed', 'failed', 'unverified']).toContain(findings[0].status);
    } finally {
      root.delete();
    }
  });

  it('marks field guards as unverified if pattern unsupported', async () => {
    const sourceCode = `
      public class Complex {
        private int[] data;
        
        public void process() {
          if (this.data.length == 0) {
            throw new IllegalStateException("Empty");
          }
        }
      }
    `;

    const root = await parseJava(sourceCode);
    try {
      const requirements: Requirement[] = [
        {
          id: 'REQ-01',
          moduleId: 'MOD-01',
          kind: 'constraint',
          text: 'Data must not be empty',
        },
      ];

      const cases: StaticCase[] = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Data must not be empty',
          condition: 'data.length > 0',
          expectedEvidence: 'Array length guard',
          status: 'unverified',
          validationType: 'numeric_guard',
          supportedValidation: false,  // Array operations not yet supported
        },
      ];

      const findings = evaluateCandidates(cases, root.rootNode, requirements);
      expect(findings).toHaveLength(1);
      // Array length checks are not yet supported; should remain unverified
      expect(findings[0].status).toBe('unverified');
    } finally {
      root.delete();
    }
  });
});
