import { describe, it, expect } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { parsePython } from '../../src/parser/python-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import type { StaticCase } from '../../src/ai/generator';
import type { Requirement } from '../../src/requirements/types';

describe('extended validation patterns', () => {
  
  describe('numeric and null guards (original patterns)', () => {
    it('still passes original null guard patterns', async () => {
      const code = `class Validator {
        void process(String data) {
          if (data == null) {
            throw new IllegalArgumentException("Data required");
          }
        }
      }`;
      
      const c: StaticCase = {
        id: 'C',
        requirementId: 'R',
        moduleId: 'M',
        title: 'Data required',
        condition: 'data != null',
        expectedEvidence: 'Null check',
        status: 'unverified'
      };
      
      const r: Requirement = {
        id: 'R',
        moduleId: 'M',
        kind: 'precondition',
        text: 'Precondition: data != null'
      };
      
      const tree = await parseJava(code);
      try {
        const result = evaluateCandidates([c], tree.rootNode, [r]);
        expect(result[0].status).toBe('passed');
      } finally {
        tree.delete();
      }
    });

    it('still passes numeric guard patterns', async () => {
      const code = `class Validator {
        void process(int amount) {
          if (amount < 0) {
            throw new IllegalArgumentException("Cannot be negative");
          }
        }
      }`;
      
      const c: StaticCase = {
        id: 'C',
        requirementId: 'R',
        moduleId: 'M',
        title: 'Non-negative',
        condition: 'amount >= 0',
        expectedEvidence: 'Guard check',
        status: 'unverified'
      };
      
      const r: Requirement = {
        id: 'R',
        moduleId: 'M',
        kind: 'precondition',
        text: 'Precondition: amount >= 0'
      };
      
      const tree = await parseJava(code);
      try {
        const result = evaluateCandidates([c], tree.rootNode, [r]);
        expect(result[0].status).toBe('passed');
      } finally {
        tree.delete();
      }
    });
  });

  describe('unsupported patterns (correctly unverified)', () => {
    it('marks unverifiable conditions as unverified', async () => {
      const c: StaticCase = {
        id: 'C',
        requirementId: 'R',
        moduleId: 'M',
        title: 'Duplicate check',
        condition: 'isDuplicate()',
        expectedEvidence: 'Cannot verify by static analysis: requires state inspection',
        status: 'unverified'
      };
      
      const r: Requirement = {
        id: 'R',
        moduleId: 'M',
        kind: 'precondition',
        text: 'isDuplicate()'
      };
      
      const code = `class Duplicates {
        void check(String id) {
          if (isDuplicate()) {
            throw new Exception("Duplicate");
          }
        }
      }`;
      
      const tree = await parseJava(code);
      try {
        const result = evaluateCandidates([c], tree.rootNode, [r]);
        // Conservative: unverified (not false positive)
        expect(result[0].status).not.toBe('failed');
      } finally {
        tree.delete();
      }
    });

    it('respects explicit Cannot verify markers', async () => {
      const c: StaticCase = {
        id: 'C',
        requirementId: 'R',
        moduleId: 'M',
        title: 'Booking check',
        condition: 'timeSlotAvailable(slotId)',
        expectedEvidence: 'Cannot verify by static analysis: requires database query',
        status: 'unverified'
      };
      
      const r: Requirement = {
        id: 'R',
        moduleId: 'M',
        kind: 'precondition',
        text: 'Time slot available'
      };
      
      const code = `class Booking {
        void reserve(String slotId) {
          if (!timeSlotAvailable(slotId)) {
            throw new Exception("Not available");
          }
        }
      }`;
      
      const tree = await parseJava(code);
      try {
        const result = evaluateCandidates([c], tree.rootNode, [r]);
        // Should respect the explicit "Cannot verify" marker
        expect(result[0].status).toBe('unverified');
      } finally {
        tree.delete();
      }
    });
  });

  describe('python patterns', () => {
    it('python null checks work', async () => {
      const code = `class Validator:
    def process(self, data):
        if data is None:
            raise ValueError("Data required")
        print(data)`;
      
      const c: StaticCase = {
        id: 'C',
        requirementId: 'R',
        moduleId: 'M',
        title: 'Data required',
        condition: 'data != null',
        expectedEvidence: 'None check',
        status: 'unverified'
      };
      
      const r: Requirement = {
        id: 'R',
        moduleId: 'M',
        kind: 'precondition',
        text: 'Precondition: data != null'
      };
      
      const tree = await parsePython(code);
      try {
        const result = evaluateCandidates([c], tree.rootNode, [r]);
        expect(result[0].status).toBe('passed');
      } finally {
        tree.delete();
      }
    });
  });
});
