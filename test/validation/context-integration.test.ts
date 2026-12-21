import { describe, it, expect } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { extractCodeContext, retrieveRelevantCases } from '../../src/validation/context';
import type { ProjectRequirements } from '../../src/requirements/types';
import type { StaticCase } from '../../src/ai/generator';

describe('context-aware case retrieval', () => {
  const mockProject: ProjectRequirements = {
    name: 'Test',
    description: 'Test project',
    problemStatement: 'Testing',
    actors: [],
    modules: [
      {
        id: 'MOD-01',
        name: 'PatientAdmission',
        description: 'Patient admission workflow'
      }
    ],
    requirements: [
      {
        id: 'REQ-01',
        moduleId: 'MOD-01',
        kind: 'userStory',
        text: 'Admit a patient'
      }
    ]
  };

  const mockCases: StaticCase[] = [
    {
      id: 'CASE-1',
      requirementId: 'REQ-01',
      moduleId: 'MOD-01',
      title: 'Patient identifier not null',
      condition: 'patientId != null',
      expectedEvidence: 'Entry guard check',
      status: 'unverified'
    }
  ];

  it('detects context and retrieves relevant cases', async () => {
    const code = `class PatientAdmission {
      void admitPatient(String patientId) {
        // Cursor here
      }
    }`;
    
    const tree = await parseJava(code);
    try {
      // Extract context with cursor position
      const context = extractCodeContext(tree.rootNode, 1, 10);
      expect(context.currentFunctionName).toBe('admitPatient');
      expect(context.currentClassName).toBe('PatientAdmission');

      // Retrieve relevant cases
      const result = retrieveRelevantCases(mockProject, mockCases, context);
      expect(result.matchedModuleId).toBe('MOD-01');
      expect(result.relevantCases).toEqual(mockCases);
      expect(result.ambiguous).toBe(false);
    } finally {
      tree.delete();
    }
  });

  it('filters cases by matched module', async () => {
    const mixedCases: StaticCase[] = [
      {
        id: 'CASE-1',
        requirementId: 'REQ-01',
        moduleId: 'MOD-01',
        title: 'Patient case',
        condition: 'patientId != null',
        expectedEvidence: 'Entry guard',
        status: 'unverified'
      },
      {
        id: 'CASE-2',
        requirementId: 'REQ-02',
        moduleId: 'MOD-02',
        title: 'Different module case',
        condition: 'other != null',
        expectedEvidence: 'Entry guard',
        status: 'unverified'
      }
    ];

    const code = `class PatientAdmission {
      void admitPatient(String patientId) {
      }
    }`;
    
    const tree = await parseJava(code);
    try {
      const context = extractCodeContext(tree.rootNode, 1, 10);
      const result = retrieveRelevantCases(mockProject, mixedCases, context);
      
      // Only cases for MOD-01 should be retrieved
      expect(result.relevantCases).toHaveLength(1);
      expect(result.relevantCases[0].id).toBe('CASE-1');
    } finally {
      tree.delete();
    }
  });

  it('handles ambiguous context (multiple possible modules)', async () => {
    const code = `class Unknown {
      void someMethod() {
      }
    }`;
    
    const tree = await parseJava(code);
    try {
      const context = extractCodeContext(tree.rootNode, 1, 10);
      const result = retrieveRelevantCases(mockProject, mockCases, context);
      
      // No clear match to module name
      expect(result.ambiguous).toBe(true);
      expect(result.relevantCases).toHaveLength(0);
    } finally {
      tree.delete();
    }
  });

  it('provides current function info for sidebar display', async () => {
    const code = `class PatientAdmission {
      void admitPatient(String patientId) {
      }
      
      void discharge(String patientId) {
      }
    }`;
    
    const tree = await parseJava(code);
    try {
      // Check context at first function
      const context1 = extractCodeContext(tree.rootNode, 1, 10);
      expect(context1.currentFunctionName).toBe('admitPatient');
      
      // Check context at second function
      const context2 = extractCodeContext(tree.rootNode, 4, 10);
      expect(context2.currentFunctionName).toBe('discharge');
      
      // Both should have class name
      expect(context1.currentClassName).toBe('PatientAdmission');
      expect(context2.currentClassName).toBe('PatientAdmission');
    } finally {
      tree.delete();
    }
  });
});
