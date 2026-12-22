/**
 * Phase 06.3: Adversarial & Negative Testing
 * 
 * Ensures that:
 * 1. Correct code passes validation
 * 2. Incorrect code fails (doesn't pass falsely)
 * 3. Ambiguous cases stay unverified
 * 4. No false positives/negatives
 */

import { describe, it, expect } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import type { StaticCase } from '../../src/ai/generator';
import type { Requirement } from '../../src/requirements/types';

describe('Phase 06.3: Adversarial & Negative Testing', () => {
  describe('False Positive Prevention', () => {
    it('rejects code that contradicts null check requirement', async () => {
      // BAD: Missing null check - should NOT pass
      const badCode = `
        public void processPatient(String patientId) {
          // No null check here!
          this.patients.put(patientId, true);
        }
      `;

      const root = await parseJava(badCode);
      try {
        const requirements: Requirement[] = [
          {
            id: 'REQ-01',
            moduleId: 'PatientManager',
            kind: 'precondition',
            text: 'Patient ID must not be null',
          },
        ];

        const cases: StaticCase[] = [
          {
            id: 'CASE-01',
            requirementId: 'REQ-01',
            moduleId: 'PatientManager',
            title: 'Null check required',
            condition: 'patientId != null',
            expectedEvidence: 'Null check guard',
            status: 'unverified',
            validationType: 'null_check',
            supportedValidation: true,
          },
        ];

        const findings = evaluateCandidates(cases, root.rootNode, requirements);
        expect(findings).toHaveLength(1);
        // Should NOT pass because there's no guard
        expect(findings[0].status).not.toBe('passed');
        expect(['unverified', 'failed']).toContain(findings[0].status);
      } finally {
        root.delete();
      }
    });

    it('rejects code that contradicts boundary requirement', async () => {
      // BAD: Boundary check is WRONG (checks x < 10 instead of x >= 10)
      const badCode = `
        public void setCapacity(int capacity) {
          if (capacity < 10) {
            throw new IllegalArgumentException("Capacity too low");
          }
          this.capacity = capacity;
        }
      `;

      const root = await parseJava(badCode);
      try {
        const requirements: Requirement[] = [
          {
            id: 'REQ-01',
            moduleId: 'Manager',
            kind: 'precondition',
            text: 'Capacity must be at least 10',
          },
        ];

        const cases: StaticCase[] = [
          {
            id: 'CASE-01',
            requirementId: 'REQ-01',
            moduleId: 'Manager',
            title: 'Capacity boundary',
            condition: 'capacity < 10', // Guard checks this
            expectedEvidence: 'Boundary guard',
            status: 'unverified',
            validationType: 'numeric_guard',
            supportedValidation: true,
          },
        ];

        const findings = evaluateCandidates(cases, root.rootNode, requirements);
        expect(findings).toHaveLength(1);
        // The guard proves the WRONG condition, so it should not pass the requirement
        expect(findings[0].status).toBe('failed'); // Guard contradicts requirement
      } finally {
        root.delete();
      }
    });

    it('detects incorrect exception handling', async () => {
      // BAD: Throws exception but NOT on the guarded condition
      const badCode = `
        public void withdraw(double amount) {
          double result = this.balance - amount;
          if (result < 0) {
            // Exception in wrong place (checks after already computed)
            throw new InsufficientFundsException();
          }
          this.balance = result;
        }
      `;

      const root = await parseJava(badCode);
      try {
        const requirements: Requirement[] = [
          {
            id: 'REQ-01',
            moduleId: 'Account',
            kind: 'precondition',
            text: 'Must have sufficient funds',
          },
        ];

        const cases: StaticCase[] = [
          {
            id: 'CASE-01',
            requirementId: 'REQ-01',
            moduleId: 'Account',
            title: 'Sufficient funds check',
            condition: 'this.balance >= amount',
            expectedEvidence: 'Boundary guard',
            status: 'unverified',
            validationType: 'numeric_guard',
            supportedValidation: true,
          },
        ];

        const findings = evaluateCandidates(cases, root.rootNode, requirements);
        expect(findings).toHaveLength(1);
        // Should be unverified or failed, not passed
        expect(findings[0].status).not.toBe('passed');
      } finally {
        root.delete();
      }
    });
  });

  describe('Ambiguous Case Handling', () => {
    it('stays unverified for indirect guards', async () => {
      // AMBIGUOUS: Guard depends on external state
      const ambiguousCode = `
        public void processIfReady() {
          if (this.isReady()) { // isReady() is external call
            throw new NotReadyException();
          }
          this.process();
        }
      `;

      const root = await parseJava(ambiguousCode);
      try {
        const requirements: Requirement[] = [
          {
            id: 'REQ-01',
            moduleId: 'Processor',
            kind: 'precondition',
            text: 'System must be ready',
          },
        ];

        const cases: StaticCase[] = [
          {
            id: 'CASE-01',
            requirementId: 'REQ-01',
            moduleId: 'Processor',
            title: 'Ready check',
            condition: 'this.isReady() == true',
            expectedEvidence: 'Ready guard',
            status: 'unverified',
            validationType: 'unknown',
            supportedValidation: false,
          },
        ];

        const findings = evaluateCandidates(cases, root.rootNode, requirements);
        expect(findings).toHaveLength(1);
        // Should stay unverified - cannot prove external call semantics
        expect(findings[0].status).toBe('unverified');
      } finally {
        root.delete();
      }
    });

    it('stays unverified for conditional exception handling', async () => {
      // AMBIGUOUS: Exception handling is conditional
      const ambiguousCode = `
        public void process(String id) {
          if (id == null) {
            if (this.allowNull) {
              return; // Returns instead of throwing
            }
            throw new NullPointerException();
          }
          this.doProcess(id);
        }
      `;

      const root = await parseJava(ambiguousCode);
      try {
        const requirements: Requirement[] = [
          {
            id: 'REQ-01',
            moduleId: 'Processor',
            kind: 'precondition',
            text: 'ID must not be null',
          },
        ];

        const cases: StaticCase[] = [
          {
            id: 'CASE-01',
            requirementId: 'REQ-01',
            moduleId: 'Processor',
            title: 'Null guard',
            condition: 'id != null',
            expectedEvidence: 'Null check',
            status: 'unverified',
            validationType: 'null_check',
            supportedValidation: true,
          },
        ];

        const findings = evaluateCandidates(cases, root.rootNode, requirements);
        expect(findings).toHaveLength(1);
        // Should stay unverified - exception is conditional (depends on allowNull)
        expect(findings[0].status).toBe('unverified');
      } finally {
        root.delete();
      }
    });

    it('stays unverified for non-guard if statements', async () => {
      // AMBIGUOUS: If statement exists but doesn't throw directly
      const ambiguousCode = `
        public void process(String id) {
          if (id == null) {
            System.out.println("Warning: null ID");
            id = "unknown";
          }
          this.doProcess(id);
        }
      `;

      const root = await parseJava(ambiguousCode);
      try {
        const requirements: Requirement[] = [
          {
            id: 'REQ-01',
            moduleId: 'Processor',
            kind: 'precondition',
            text: 'ID must not be null',
          },
        ];

        const cases: StaticCase[] = [
          {
            id: 'CASE-01',
            requirementId: 'REQ-01',
            moduleId: 'Processor',
            title: 'Null guard',
            condition: 'id != null',
            expectedEvidence: 'Null check',
            status: 'unverified',
            validationType: 'null_check',
            supportedValidation: true,
          },
        ];

        const findings = evaluateCandidates(cases, root.rootNode, requirements);
        expect(findings).toHaveLength(1);
        // Should stay unverified - no throw statement means no guard
        expect(findings[0].status).toBe('unverified');
      } finally {
        root.delete();
      }
    });
  });

  describe('Correct Code Verification', () => {
    it('correctly passes well-guarded code', async () => {
      // GOOD: Proper null check with throw
      const goodCode = `
        public void process(String id) {
          if (id == null) {
            throw new IllegalArgumentException("ID required");
          }
          this.doProcess(id);
        }
      `;

      const root = await parseJava(goodCode);
      try {
        const requirements: Requirement[] = [
          {
            id: 'REQ-01',
            moduleId: 'Processor',
            kind: 'precondition',
            text: 'ID must not be null',
          },
        ];

        const cases: StaticCase[] = [
          {
            id: 'CASE-01',
            requirementId: 'REQ-01',
            moduleId: 'Processor',
            title: 'Null guard',
            condition: 'id != null',
            expectedEvidence: 'Null check',
            status: 'unverified',
            validationType: 'null_check',
            supportedValidation: true,
          },
        ];

        const findings = evaluateCandidates(cases, root.rootNode, requirements);
        expect(findings).toHaveLength(1);
        // Should pass - guard directly checks and throws
        expect(findings[0].status).toBe('passed');
      } finally {
        root.delete();
      }
    });

    it('correctly passes multiple sequential guards', async () => {
      // GOOD: Multiple guards in correct order
      const goodCode = `
        public void transfer(Account to, double amount) {
          if (to == null) {
            throw new IllegalArgumentException("Target required");
          }
          if (amount <= 0) {
            throw new IllegalArgumentException("Amount must be positive");
          }
          if (this.balance < amount) {
            throw new InsufficientFundsException("Insufficient funds");
          }
          this.balance -= amount;
          to.balance += amount;
        }
      `;

      const root = await parseJava(goodCode);
      try {
        const requirements: Requirement[] = [
          {
            id: 'REQ-01',
            moduleId: 'Account',
            kind: 'precondition',
            text: 'Target account must exist',
          },
          {
            id: 'REQ-02',
            moduleId: 'Account',
            kind: 'precondition',
            text: 'Transfer amount must be positive',
          },
          {
            id: 'REQ-03',
            moduleId: 'Account',
            kind: 'precondition',
            text: 'Must have sufficient funds',
          },
        ];

        const cases: StaticCase[] = [
          {
            id: 'CASE-01',
            requirementId: 'REQ-01',
            moduleId: 'Account',
            title: 'Target not null',
            condition: 'to != null',
            expectedEvidence: 'Null check',
            status: 'unverified',
            validationType: 'null_check',
            supportedValidation: true,
          },
          {
            id: 'CASE-02',
            requirementId: 'REQ-02',
            moduleId: 'Account',
            title: 'Amount is positive',
            condition: 'amount > 0',
            expectedEvidence: 'Boundary check',
            status: 'unverified',
            validationType: 'numeric_guard',
            supportedValidation: true,
          },
          {
            id: 'CASE-03',
            requirementId: 'REQ-03',
            moduleId: 'Account',
            title: 'Sufficient funds',
            condition: 'this.balance >= amount',
            expectedEvidence: 'Field boundary check',
            status: 'unverified',
            validationType: 'numeric_guard',
            supportedValidation: true,
          },
        ];

        const findings = evaluateCandidates(cases, root.rootNode, requirements);
        expect(findings).toHaveLength(3);
        // First two should pass; third might be unverified (field-parameter comparison)
        expect(findings[0].status).toBe('passed'); // to != null
        expect(findings[1].status).toBe('passed'); // amount > 0
        expect(['passed', 'unverified']).toContain(findings[2].status); // this.balance >= amount
      } finally {
        root.delete();
      }
    });
  });

  describe('Boundary Cases', () => {
    it('distinguishes between boundary operators', async () => {
      // Test that >= and > are properly distinguished
      const code = `
        public void setMin(int min) {
          if (min > 0) {
            throw new IllegalArgumentException("Min must be >= 1");
          }
          this.min = min;
        }
      `;

      const root = await parseJava(code);
      try {
        const requirements: Requirement[] = [
          {
            id: 'REQ-01',
            moduleId: 'Config',
            kind: 'precondition',
            text: 'Min must be at least 1',
          },
        ];

        const cases: StaticCase[] = [
          {
            id: 'CASE-01',
            requirementId: 'REQ-01',
            moduleId: 'Config',
            title: 'Min >= 1',
            condition: 'min >= 1',
            expectedEvidence: 'Boundary check',
            status: 'unverified',
            validationType: 'numeric_guard',
            supportedValidation: true,
          },
          {
            id: 'CASE-02',
            requirementId: 'REQ-01',
            moduleId: 'Config',
            title: 'Min > 0',
            condition: 'min > 0',
            expectedEvidence: 'Boundary check',
            status: 'unverified',
            validationType: 'numeric_guard',
            supportedValidation: true,
          },
        ];

        const findings = evaluateCandidates(cases, root.rootNode, requirements);
        expect(findings).toHaveLength(2);
        // min > 0 guard passes for min > 0 candidate (passed/failed)
        // min >= 1 is NOT strictly proven by min > 0 (should stay unverified or failed)
        expect(findings[1].status).not.toBe('passed'); // Different boundary
      } finally {
        root.delete();
      }
    });
  });
});
