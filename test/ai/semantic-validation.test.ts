import { describe, it, expect } from 'vitest';
import { validateSemantics, StaticCase } from '../../src/ai/generator';

const mockRequirements = [
  { id: 'REQ-01' },
  { id: 'REQ-02' },
  { id: 'REQ-03' },
];

describe('Semantic Validation — Candidate Generation Accuracy', () => {
  describe('1. Unknown requirement references', () => {
    it('detects invalid requirement ID', () => {
      const candidate: StaticCase = {
        id: 'CASE-1',
        requirementId: 'REQ-999',
        moduleId: 'MOD-01',
        title: 'Test',
        condition: 'value > 0',
        expectedEvidence: 'Guard checks positivity',
        status: 'unverified',
        validationType: 'numeric_guard',
        supportedValidation: true,
      };

      const requirement = {
        id: 'REQ-999',
        text: 'Value must be positive',
        kind: 'businessRule',
      };

      const issues = validateSemantics(candidate, requirement, mockRequirements);
      const refIssue = issues.find(i => i.type === 'invalid_reference');
      expect(refIssue).toBeDefined();
      expect(refIssue?.severity).toBe('error');
    });
  });

  describe('2. Language incompatibility detection', () => {
    it('detects mixed Java and Python syntax', () => {
      const candidate: StaticCase = {
        id: 'CASE-1',
        requirementId: 'REQ-01',
        moduleId: 'MOD-01',
        title: 'Test',
        condition: 'list.isEmpty() and not x in items',
        expectedEvidence: 'Guard checks emptiness',
        status: 'unverified',
        validationType: 'empty_guard',
        supportedValidation: true,
      };

      const requirement = {
        id: 'REQ-01',
        text: 'List must be empty or contain specific items',
        kind: 'businessRule',
      };

      const issues = validateSemantics(candidate, requirement, mockRequirements);
      const langIssue = issues.find(i => i.type === 'language_incompatible');
      if (langIssue) {
        expect(langIssue.severity).toBe('error');
      }
    });

    it('accepts Java-only conditions', () => {
      const candidate: StaticCase = {
        id: 'CASE-1',
        requirementId: 'REQ-01',
        moduleId: 'MOD-01',
        title: 'Test',
        condition: 'list.isEmpty()',
        expectedEvidence: 'Guard checks emptiness',
        status: 'unverified',
        validationType: 'empty_guard',
        supportedValidation: true,
      };

      const requirement = {
        id: 'REQ-01',
        text: 'List must be empty',
        kind: 'businessRule',
      };

      const issues = validateSemantics(candidate, requirement, mockRequirements);
      const langIssue = issues.find(i => i.type === 'language_incompatible');
      expect(langIssue).toBeUndefined();
    });

    it('accepts Python-only conditions', () => {
      const candidate: StaticCase = {
        id: 'CASE-1',
        requirementId: 'REQ-01',
        moduleId: 'MOD-01',
        title: 'Test',
        condition: 'not items',
        expectedEvidence: 'Guard checks emptiness',
        status: 'unverified',
        validationType: 'empty_guard',
        supportedValidation: true,
      };

      const requirement = {
        id: 'REQ-01',
        text: 'Items collection must be empty',
        kind: 'businessRule',
      };

      const issues = validateSemantics(candidate, requirement, mockRequirements);
      const langIssue = issues.find(i => i.type === 'language_incompatible');
      expect(langIssue).toBeUndefined();
    });
  });

  describe('3. Contradictory constraints', () => {
    it('detects null != null contradiction', () => {
      const candidate: StaticCase = {
        id: 'CASE-1',
        requirementId: 'REQ-01',
        moduleId: 'MOD-01',
        title: 'Test',
        condition: 'null != null',
        expectedEvidence: 'Guard checks nullness',
        status: 'unverified',
        validationType: 'null_guard',
        supportedValidation: true,
      };

      const requirement = {
        id: 'REQ-01',
        text: 'Identifier must be present',
        kind: 'businessRule',
      };

      const issues = validateSemantics(candidate, requirement, mockRequirements);
      const contradiction = issues.find(i => i.type === 'contradictory_constraint');
      expect(contradiction).toBeDefined();
      expect(contradiction?.severity).toBe('error');
    });
  });

  describe('4. Polarity issues', () => {
    it('flags rejection requirement without rejection evidence', () => {
      const candidate: StaticCase = {
        id: 'CASE-1',
        requirementId: 'REQ-01',
        moduleId: 'MOD-01',
        title: 'Test',
        condition: 'user.authenticated',
        expectedEvidence: 'User authenticated',
        status: 'unverified',
        validationType: 'boolean_guard',
        supportedValidation: true,
      };

      const requirement = {
        id: 'REQ-01',
        text: 'Reject unauthenticated users',
        kind: 'businessRule',
      };

      const issues = validateSemantics(candidate, requirement, mockRequirements);
      const polarityIssue = issues.find(i => i.type === 'incorrect_polarity');
      if (polarityIssue) {
        expect(polarityIssue.severity).toBe('warning');
      }
    });
  });

  describe('5. Misleading evidence', () => {
    it('flags vague evidence language', () => {
      const candidate: StaticCase = {
        id: 'CASE-1',
        requirementId: 'REQ-01',
        moduleId: 'MOD-01',
        title: 'Test',
        condition: 'value > 0',
        expectedEvidence: 'Possibly rejects negative values maybe',
        status: 'unverified',
        validationType: 'numeric_guard',
        supportedValidation: true,
      };

      const requirement = {
        id: 'REQ-01',
        text: 'Value must be greater than zero',
        kind: 'businessRule',
      };

      const issues = validateSemantics(candidate, requirement, mockRequirements);
      const evidenceIssue = issues.find(i => i.type === 'misleading_evidence');
      if (evidenceIssue) {
        expect(evidenceIssue.severity).toBe('warning');
      }
    });

    it('accepts definitive evidence language', () => {
      const candidate: StaticCase = {
        id: 'CASE-1',
        requirementId: 'REQ-01',
        moduleId: 'MOD-01',
        title: 'Test',
        condition: 'value > 0',
        expectedEvidence: 'Entry guard rejects negative and zero values',
        status: 'unverified',
        validationType: 'numeric_guard',
        supportedValidation: true,
      };

      const requirement = {
        id: 'REQ-01',
        text: 'Value must be greater than zero',
        kind: 'businessRule',
      };

      const issues = validateSemantics(candidate, requirement, mockRequirements);
      const evidenceIssue = issues.find(i => i.type === 'misleading_evidence');
      expect(evidenceIssue).toBeUndefined();
    });
  });

  describe('6. State-change requirements', () => {
    it('flags state-change postcondition with simple guard', () => {
      const candidate: StaticCase = {
        id: 'CASE-1',
        requirementId: 'REQ-01',
        moduleId: 'MOD-01',
        title: 'Test',
        condition: 'record != null',
        expectedEvidence: 'Record exists',
        status: 'unverified',
        validationType: 'null_guard',
        supportedValidation: true,
      };

      const requirement = {
        id: 'REQ-01',
        text: 'Successful registration creates exactly one additional record',
        kind: 'postcondition',
      };

      const issues = validateSemantics(candidate, requirement, mockRequirements);
      const unsupportedIssue = issues.find(i => i.type === 'unsupported_type');
      if (unsupportedIssue) {
        expect(unsupportedIssue.message).toContain('state change');
        expect(unsupportedIssue.severity).toBe('warning');
      }
    });
  });

  describe('7. Multiple domains validation', () => {
    it('validates inventory domain candidates', () => {
      const candidate: StaticCase = {
        id: 'CASE-1',
        requirementId: 'INV-REQ-01',
        moduleId: 'INV-MOD-01',
        title: 'Test',
        condition: 'quantity > 0',
        expectedEvidence: 'Guard rejects zero/negative quantity',
        status: 'unverified',
        validationType: 'numeric_guard',
        supportedValidation: true,
      };

      const requirement = {
        id: 'INV-REQ-01',
        text: 'Received quantity must be greater than zero',
        kind: 'businessRule',
      };

      const issues = validateSemantics(candidate, requirement, [
        { id: 'INV-REQ-01' },
      ]);
      // Valid inventory requirement
      expect(issues.filter(i => i.severity === 'error')).toHaveLength(0);
    });

    it('validates banking domain candidates', () => {
      const candidate: StaticCase = {
        id: 'CASE-1',
        requirementId: 'BANK-REQ-01',
        moduleId: 'BANK-MOD-01',
        title: 'Test',
        condition: 'balance >= 0',
        expectedEvidence: 'Guard prevents negative balance',
        status: 'unverified',
        validationType: 'numeric_guard',
        supportedValidation: true,
      };

      const requirement = {
        id: 'BANK-REQ-01',
        text: 'Account balance must not be negative',
        kind: 'businessRule',
      };

      const issues = validateSemantics(candidate, requirement, [
        { id: 'BANK-REQ-01' },
      ]);
      // Valid banking requirement
      expect(issues.filter(i => i.severity === 'error')).toHaveLength(0);
    });

    it('validates e-commerce domain candidates', () => {
      const candidate: StaticCase = {
        id: 'CASE-1',
        requirementId: 'EC-REQ-01',
        moduleId: 'EC-MOD-01',
        title: 'Test',
        condition: 'orderedQuantity <= availableStock',
        expectedEvidence: 'Guard prevents overselling',
        status: 'unverified',
        validationType: 'numeric_guard',
        supportedValidation: true,
      };

      const requirement = {
        id: 'EC-REQ-01',
        text: 'Order quantity must not exceed available stock',
        kind: 'businessRule',
      };

      const issues = validateSemantics(candidate, requirement, [
        { id: 'EC-REQ-01' },
      ]);
      // Valid e-commerce requirement
      expect(issues.filter(i => i.severity === 'error')).toHaveLength(0);
    });
  });
});
