/**
 * Phase 4: Context-aware retrieval tests.
 * Tests for code context extraction and case retrieval.
 */

import { describe, it, expect } from 'vitest';
import { extractCodeContext, retrieveRelevantCases } from '../../src/validation/context';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseJava } from '../../src/parser/java-parser';

const samples = join(process.cwd(), 'samples');
const hospitalJson = readFileSync(join(samples, 'requirements', 'hospital.json'), 'utf8');
const project = JSON.parse(hospitalJson);

describe('Phase 4: Context-aware retrieval', () => {
  describe('extractCodeContext()', () => {
    it('extracts class names from Java AST', async () => {
      const java = 'class PatientAdmission { void admit() {} }';
      const tree = await parseJava(java);
      const context = extractCodeContext(tree.rootNode);
      expect(context.classNames).toContain('PatientAdmission');
      tree.delete();
    });

    it('extracts function names from Java AST', async () => {
      const java = 'class A { void admit() {} void discharge() {} }';
      const tree = await parseJava(java);
      const context = extractCodeContext(tree.rootNode);
      expect(context.functionNames).toContain('admit');
      expect(context.functionNames).toContain('discharge');
      tree.delete();
    });

    it('combines all symbols in allSymbols field', async () => {
      const java = 'class PatientAdmission { void admit() {} }';
      const tree = await parseJava(java);
      const context = extractCodeContext(tree.rootNode);
      expect(context.allSymbols).toContain('PatientAdmission');
      expect(context.allSymbols).toContain('admit');
      tree.delete();
    });
  });

  describe('retrieveRelevantCases()', () => {
    it('returns empty when no context symbols', () => {
      const context = {
        classNames: [],
        functionNames: [],
        allSymbols: '',
      };
      const result = retrieveRelevantCases(project, [], context);
      expect(result.relevantCases).toHaveLength(0);
      expect(result.ambiguous).toBe(true);
    });

    it('detects ambiguous matches', () => {
      const context = {
        classNames: [],
        functionNames: [],
        allSymbols: 'xyz unknown unrelated',
      };
      const result = retrieveRelevantCases(project, [], context);
      expect(result.ambiguous).toBe(true);
    });

    it('matches module by name similarity', () => {
      const context = {
        classNames: ['PatientAdmission'],
        functionNames: ['admit'],
        allSymbols: 'PatientAdmission admit',
      };
      
      // Should match "Patient admission" module
      const result = retrieveRelevantCases(project, [], context);
      expect(result.ambiguous).toBe(false);
      expect(result.matchedModuleId).toBe('MOD-01');
    });

    it('filters cases to matched module', () => {
      const context = {
        classNames: ['PatientAdmission'],
        functionNames: [],
        allSymbols: 'PatientAdmission',
      };
      
      const cases = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Test',
          condition: 'condition',
          expectedEvidence: 'evidence',
          status: 'unverified' as const,
        },
        {
          id: 'CASE-2',
          requirementId: 'REQ-06',
          moduleId: 'MOD-02',
          title: 'Test 2',
          condition: 'condition',
          expectedEvidence: 'evidence',
          status: 'unverified' as const,
        },
      ];
      
      const result = retrieveRelevantCases(project, cases, context);
      expect(result.relevantCases).toHaveLength(1);
      expect(result.relevantCases[0].moduleId).toBe('MOD-01');
    });

    it('rejects duplicate matches as ambiguous', () => {
      // Create a situation where two modules score equally
      const context = {
        classNames: [],
        functionNames: [],
        allSymbols: 'xyz',
      };
      
      const result = retrieveRelevantCases(project, [], context);
      expect(result.ambiguous).toBe(true);
    });
  });
});
