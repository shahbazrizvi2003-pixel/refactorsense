import { describe, it, expect } from 'vitest';
import { buildPrompt, generateCases } from '../../src/ai/generator';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Load hospital requirements for testing
const hospitalJson = readFileSync(join(process.cwd(), 'samples/requirements/hospital.json'), 'utf8');
const { name, description, problemStatement, actors, modules, requirements } = JSON.parse(hospitalJson);

const testProject = { name, description, problemStatement, actors: actors || [], modules, requirements };

describe('AI Generator — Case Generation and Validation', () => {
  describe('Case validation through generateCases()', () => {
    it('accepts valid cases array', async () => {
      const mockTransport = async () => ({
        cases: [
          {
            requirementId: 'REQ-01',
            title: 'Valid admission',
            condition: 'Patient without duplicate active admission',
            expectedEvidence: 'Admission record created',
          },
        ],
      });
      
      const result = await generateCases(testProject, mockTransport);
      expect(result.cases).toHaveLength(1);
      expect(result.cases[0].requirementId).toBe('REQ-01');
      expect(result.cases[0].id).toBe('CASE-1');
      expect(result.cases[0].status).toBe('unverified');
    });

    it('assigns case IDs sequentially', async () => {
      const mockTransport = async () => ({
        cases: [
          { requirementId: 'REQ-01', title: 'Case 1', condition: 'Condition 1', expectedEvidence: 'Evidence 1' },
          { requirementId: 'REQ-02', title: 'Case 2', condition: 'Condition 2', expectedEvidence: 'Evidence 2' },
          { requirementId: 'REQ-03', title: 'Case 3', condition: 'Condition 3', expectedEvidence: 'Evidence 3' },
        ],
      });
      
      const result = await generateCases(testProject, mockTransport);
      expect(result.cases.map((c: any) => c.id)).toEqual(['CASE-1', 'CASE-2', 'CASE-3']);
    });

    it('resolves moduleId from requirement', async () => {
      const mockTransport = async () => ({
        cases: [
          { requirementId: 'REQ-02', title: 'Title', condition: 'Condition', expectedEvidence: 'Evidence' },
        ],
      });
      
      const result = await generateCases(testProject, mockTransport);
      expect(result.cases[0].moduleId).toBe('MOD-01'); // REQ-02 is in MOD-01
    });

    it('rejects invalid cases format', async () => {
      const mockTransport = async () => ({ notCases: [] });
      await expect(generateCases(testProject, mockTransport)).rejects.toThrow(/Expected cases array/);
    });

    it('rejects empty cases array', async () => {
      const mockTransport = async () => ({ cases: [], uncovered: [] });
      await expect(generateCases(testProject, mockTransport)).rejects.toThrow(/Invalid case count/);
    });

    it('rejects too many cases (>100)', async () => {
      const cases = Array.from({ length: 101 }, (_, i) => ({
        requirementId: 'REQ-01',
        title: `Case ${i}`,
        condition: `Condition ${i}`,
        expectedEvidence: `Evidence ${i}`,
      }));
      const mockTransport = async () => ({ cases });
      await expect(generateCases(testProject, mockTransport)).rejects.toThrow(/Invalid case count/);
    });

    it('rejects unknown requirement IDs', async () => {
      const mockTransport = async () => ({
        cases: [
          { requirementId: 'REQ-999', title: 'Title', condition: 'Condition', expectedEvidence: 'Evidence' },
        ],
      });
      await expect(generateCases(testProject, mockTransport)).rejects.toThrow(/Unknown requirement/);
    });

    it('rejects duplicate conditions within a requirement', async () => {
      const mockTransport = async () => ({
        cases: [
          {
            requirementId: 'REQ-01',
            title: 'Case A',
            condition: 'Same condition',
            expectedEvidence: 'Evidence A',
          },
          {
            requirementId: 'REQ-01',
            title: 'Case B',
            condition: 'Same condition',
            expectedEvidence: 'Evidence B',
          },
        ],
      });
      await expect(generateCases(testProject, mockTransport)).rejects.toThrow(/Duplicate condition/);
    });

    it('allows same condition for different requirements', async () => {
      const mockTransport = async () => ({
        cases: [
          {
            requirementId: 'REQ-01',
            title: 'Case A',
            condition: 'Same condition',
            expectedEvidence: 'Evidence A',
          },
          {
            requirementId: 'REQ-02',
            title: 'Case B',
            condition: 'Same condition',
            expectedEvidence: 'Evidence B',
          },
        ],
      });
      
      const result = await generateCases(testProject, mockTransport);
      expect(result.cases).toHaveLength(2);
    });

    it('rejects empty required fields', async () => {
      const invalid = [
        { requirementId: '', title: 'T', condition: 'C', expectedEvidence: 'E' },
        { requirementId: 'REQ-01', title: '', condition: 'C', expectedEvidence: 'E' },
        { requirementId: 'REQ-01', title: 'T', condition: '', expectedEvidence: 'E' },
        { requirementId: 'REQ-01', title: 'T', condition: 'C', expectedEvidence: '' },
      ];
      for (const item of invalid) {
        const mockTransport = async () => ({ cases: [item], uncovered: [] });
        await expect(generateCases(testProject, mockTransport)).rejects.toThrow(/Invalid /);
      }
    }, { timeout: 15000 });

    it('rejects fields exceeding 2000 characters', async () => {
      const longStr = 'x'.repeat(2001);
      const mockTransport = async () => ({
        cases: [
          {
            requirementId: 'REQ-01',
            title: longStr,
            condition: 'C',
            expectedEvidence: 'E',
          },
        ],
      });
      await expect(generateCases(testProject, mockTransport)).rejects.toThrow(/Invalid /);
    });

    it('trims whitespace from fields', async () => {
      const mockTransport = async () => ({
        cases: [
          {
            requirementId: '  REQ-01  ',
            title: '  Title  ',
            condition: '  Condition  ',
            expectedEvidence: '  Evidence  ',
          },
        ],
      });
      
      const result = await generateCases(testProject, mockTransport);
      expect(result.cases[0].requirementId).toBe('REQ-01');
      expect(result.cases[0].title).toBe('Title');
    });
  });

  describe('buildPrompt()', () => {
    it('creates valid prompt', () => {
      const prompt = buildPrompt(testProject);
      expect(prompt).toContain('PROJECT DATA');
      expect(prompt).toContain('cases');
      expect(prompt).toContain(testProject.name);
    });

    it('includes project data in prompt', () => {
      const prompt = buildPrompt(testProject);
      expect(prompt).toContain('Hospital Management System');
      expect(prompt).toContain('REQ-01');
      expect(prompt).toContain('MOD-01');
    });

    it('instructs case generation with guidelines', () => {
      const prompt = buildPrompt(testProject);
      expect(prompt.length).toBeGreaterThan(1000);
      expect(prompt).toContain('SEMANTIC');
    });

    it('provides examples of valid evidence patterns', () => {
      const prompt = buildPrompt(testProject);
      expect(prompt).toContain('NUMERICAL BOUNDARIES');
      expect(prompt).toContain('numeric_guard');
      expect(prompt).toContain('REQUIRED vs REJECTION');
    });

    it('instructs no executable tests', () => {
      const prompt = buildPrompt(testProject);
      expect(prompt).toContain('GENERATION RULES');
      expect(prompt).toContain('unsupported');
    });

    it('warns against inventing business rules', () => {
      const prompt = buildPrompt(testProject);
      expect(prompt).toContain('GENERATION RULES');
    });

    it('requests JSON format', () => {
      const prompt = buildPrompt(testProject);
      expect(prompt).toContain('OUTPUT');
      expect(prompt).toContain('JSON');
    });
  });

  describe('generateCases()', () => {
    it('calls transport function with valid prompt', async () => {
      let capturedPrompt = '';
      const mockTransport = async (prompt: string) => {
        capturedPrompt = prompt;
        return {
          cases: [
            {
              requirementId: 'REQ-01',
              title: 'Mock case',
              condition: 'Mock condition',
              expectedEvidence: 'Mock evidence',
            },
          ],
        };
      };

      await generateCases(testProject, mockTransport);
      expect(capturedPrompt).toContain('Hospital Management System');
    });

    it('validates and returns coverage report', async () => {
      const mockTransport = async () => ({
        cases: [
          {
            requirementId: 'REQ-01',
            title: 'Test case 1',
            condition: 'Test condition 1',
            expectedEvidence: 'Test evidence 1',
          },
          {
            requirementId: 'REQ-03',
            title: 'Test case 2',
            condition: 'Test condition 2',
            expectedEvidence: 'Test evidence 2',
          },
        ],
      });

      const result = await generateCases(testProject, mockTransport);
      expect(result.cases).toHaveLength(2);
      expect(result.cases[0].id).toBe('CASE-1');
      expect(result.cases[0].requirementId).toBe('REQ-01');
      expect(result.cases[1].id).toBe('CASE-2');
      expect(result.cases[1].requirementId).toBe('REQ-03');
      expect(result.totalRequirements).toBe(testProject.requirements.length);
      expect(result.coveredRequirements).toBe(2);
    });

    it('rejects invalid transport response', async () => {
      const mockTransport = async () => ({ cases: [], uncovered: [] });
      await expect(generateCases(testProject, mockTransport)).rejects.toThrow(/Invalid case count/);
    });

    it('rejects transport that returns non-object', async () => {
      const mockTransport = async () => null;
      await expect(generateCases(testProject, mockTransport)).rejects.toThrow(/Expected cases array/);
    });

    it('handles transport errors', async () => {
      const mockTransport = async () => {
        throw new Error('Transport failed');
      };
      await expect(generateCases(testProject, mockTransport)).rejects.toThrow(/Transport failed/);
    });

    it('generates realistic test cases', async () => {
      const mockTransport = async () => ({
        cases: [
          {
            requirementId: 'REQ-01',
            title: 'Valid patient admission',
            condition: 'Patient identifier is valid and unique',
            expectedEvidence: 'Admission record created with timestamp',
          },
          {
            requirementId: 'REQ-02',
            title: 'Bed capacity exceeded',
            condition: 'Admission request when 50 beds occupied',
            expectedEvidence: 'Admission rejected with capacity error message',
          },
          {
            requirementId: 'REQ-03',
            title: 'Duplicate admission prevention',
            condition: 'Second admission for already-admitted patient',
            expectedEvidence: 'Duplicate admission rejected',
          },
        ],
      });

      const result = await generateCases(testProject, mockTransport);
      expect(result.cases).toHaveLength(3);
      expect(result.cases[0].moduleId).toBe('MOD-01'); // All three are in MOD-01
      expect(result.cases[1].moduleId).toBe('MOD-01');
      expect(result.cases[2].moduleId).toBe('MOD-01');
      expect(result.cases.every((c: any) => c.status === 'unverified')).toBe(true);
    });

    it('handles multiple requirements across modules', async () => {
      const mockTransport = async () => ({
        cases: [
          {
            requirementId: 'REQ-01',
            title: 'Case in MOD-01',
            condition: 'Condition',
            expectedEvidence: 'Evidence',
          },
          {
            requirementId: 'REQ-06',
            title: 'Case in MOD-02',
            condition: 'Condition',
            expectedEvidence: 'Evidence',
          },
          {
            requirementId: 'REQ-09',
            title: 'Case in MOD-03',
            condition: 'Condition',
            expectedEvidence: 'Evidence',
          },
          {
            requirementId: 'REQ-11',
            title: 'Case in MOD-04',
            condition: 'Condition',
            expectedEvidence: 'Evidence',
          },
        ],
      });

      const result = await generateCases(testProject, mockTransport);
      expect(result.cases.map((c: any) => c.moduleId)).toEqual(['MOD-01', 'MOD-02', 'MOD-03', 'MOD-04']);
    });
  });

  describe('Integration: Full pipeline', () => {
    it('generates, validates and returns structured cases', async () => {
      const mockTransport = async (prompt: string) => {
        // Simulate AI response based on prompt
        expect(prompt).toContain('Hospital Management System');
        return {
          cases: [
            {
              requirementId: 'REQ-02',
              title: 'Maximum capacity enforcement',
              condition: 'More than 50 patients attempted admission',
              expectedEvidence: 'Admission denied, capacity_full error returned',
            },
            {
              requirementId: 'REQ-03',
              title: 'Duplicate admission guard',
              condition: 'Patient already has active admission',
              expectedEvidence: 'Second admission rejected with duplicate_active_admission error',
            },
            {
              requirementId: 'REQ-07',
              title: 'Appointment slot uniqueness',
              condition: 'Two appointments assigned same time slot',
              expectedEvidence: 'Second appointment rejected, slot_unavailable message',
            },
          ],
        };
      };

      const result = await generateCases(testProject, mockTransport);

      // Verify all cases generated
      expect(result.cases).toHaveLength(3);

      // Verify structure
      expect(result.cases.every((c: any) => c.id.startsWith('CASE-'))).toBe(true);
      expect(result.cases.every((c: any) => c.status === 'unverified')).toBe(true);

      // Verify requirement links
      expect(result.cases[0].requirementId).toBe('REQ-02');
      expect(result.cases[0].moduleId).toBe('MOD-01');
      expect(result.cases[1].requirementId).toBe('REQ-03');
      expect(result.cases[1].moduleId).toBe('MOD-01');
      expect(result.cases[2].requirementId).toBe('REQ-07');
      expect(result.cases[2].moduleId).toBe('MOD-02');

      // Verify coverage data
      expect(result.totalRequirements).toBe(testProject.requirements.length);
      expect(result.coveredRequirements).toBe(3);
      expect(result.uncoveredRequirements.length).toBe(testProject.requirements.length - 3);
    });
  });
});
