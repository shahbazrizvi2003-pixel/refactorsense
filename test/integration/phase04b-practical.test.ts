/**
 * Phase 04B Practical Module Identification Test
 * 
 * Tests real parser integration with Hospital Python discharge file
 * at file level and inside multiple functions.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parsePython } from '../../src/parser/python-parser';
import { parseJava } from '../../src/parser/java-parser';
import { extractCodeContext, retrieveRelevantCases } from '../../src/validation/context';

const samples = join(process.cwd(), 'samples');
const hospitalJson = readFileSync(join(samples, 'requirements', 'hospital.json'), 'utf8');
const project = JSON.parse(hospitalJson);

// Mock cases - 6 per module (as referenced in the hospital requirements)
const mockCases = project.requirements.map((req: any) => ({
  id: `CASE-${req.id.split('-')[1]}`,
  requirementId: req.id,
  moduleId: req.moduleId,
  title: req.text,
  condition: 'test',
  expectedEvidence: 'test',
  status: 'unverified',
}));

describe('Phase 04B Practical: Hospital Python Discharge Module Identification', () => {
  it('identifies PatientDischarge at file level (MOD-03)', async () => {
    const sourceCode = readFileSync(
      join(process.cwd(), 'samples/python/PatientDischarge.py'),
      'utf8'
    );

    const tree = await parsePython(sourceCode);
    try {
      // Cursor at file level (line 0, column 0) - not inside any function
      const context = extractCodeContext(tree.rootNode, 0, 0);
      console.log('\nFile level (line 0):');
      console.log('  classNames:', context.classNames);
      console.log('  functionNames:', context.functionNames);
      console.log('  currentClassName:', context.currentClassName);
      console.log('  currentFunctionName:', context.currentFunctionName);

      const result = retrieveRelevantCases(project, mockCases, context);
      console.log('  Result:');
      console.log('    ambiguous:', result.ambiguous);
      console.log('    matchedModuleId:', result.matchedModuleId);
      console.log('    relevantCases count:', result.relevantCases.length);

      expect(result.ambiguous).toBe(false);
      expect(result.matchedModuleId).toBe('MOD-03');
      expect(result.relevantCases.length).toBeGreaterThan(0);
      
      // Verify all cases are for MOD-03
      result.relevantCases.forEach(c => {
        expect(c.moduleId).toBe('MOD-03');
      });
    } finally {
      tree.delete();
    }
  });

  it('identifies discharge_patient function inside PatientDischarge (MOD-03)', async () => {
    const sourceCode = readFileSync(
      join(process.cwd(), 'samples/python/PatientDischarge.py'),
      'utf8'
    );

    const tree = await parsePython(sourceCode);
    try {
      // Cursor inside discharge_patient function (line ~40)
      const context = extractCodeContext(tree.rootNode, 40, 10);
      console.log('\nInside discharge_patient function:');
      console.log('  currentClassName:', context.currentClassName);
      console.log('  currentFunctionName:', context.currentFunctionName);

      const result = retrieveRelevantCases(project, mockCases, context);
      console.log('  Result: matchedModuleId =', result.matchedModuleId);

      expect(result.ambiguous).toBe(false);
      expect(result.matchedModuleId).toBe('MOD-03');
    } finally {
      tree.delete();
    }
  });

  it('identifies __init__ helper function inside PatientDischarge (MOD-03)', async () => {
    const sourceCode = readFileSync(
      join(process.cwd(), 'samples/python/PatientDischarge.py'),
      'utf8'
    );

    const tree = await parsePython(sourceCode);
    try {
      // Cursor inside __init__ function (line ~16)
      const context = extractCodeContext(tree.rootNode, 16, 10);
      console.log('\nInside __init__ function:');
      console.log('  currentClassName:', context.currentClassName);
      console.log('  currentFunctionName:', context.currentFunctionName);

      const result = retrieveRelevantCases(project, mockCases, context);
      console.log('  Result: matchedModuleId =', result.matchedModuleId);

      // Enclosing class takes precedence - should still be MOD-03
      expect(result.ambiguous).toBe(false);
      expect(result.matchedModuleId).toBe('MOD-03');
    } finally {
      tree.delete();
    }
  });

  it('identifies has_active_admission helper function inside PatientDischarge (MOD-03)', async () => {
    const sourceCode = readFileSync(
      join(process.cwd(), 'samples/python/PatientDischarge.py'),
      'utf8'
    );

    const tree = await parsePython(sourceCode);
    try {
      // Cursor inside has_active_admission function (line ~20)
      const context = extractCodeContext(tree.rootNode, 20, 10);
      console.log('\nInside has_active_admission helper:');
      console.log('  currentClassName:', context.currentClassName);
      console.log('  currentFunctionName:', context.currentFunctionName);

      const result = retrieveRelevantCases(project, mockCases, context);
      console.log('  Result: matchedModuleId =', result.matchedModuleId);

      // "active_admission" might match MOD-01, but enclosing class PatientDischarge is MOD-03
      // Phase 04B prioritizes enclosing class context
      expect(result.ambiguous).toBe(false);
      expect(result.matchedModuleId).toBe('MOD-03');
    } finally {
      tree.delete();
    }
  });

  it('verifies other modules still work correctly', async () => {
    // Test PatientAdmission Java
    const java_code = `public class PatientAdmission {
      public void admitPatient(String id) {
      }
    }`;

    const javaTree = await parseJava(java_code);
    try {
      const context = extractCodeContext(javaTree.rootNode, 1, 10);
      const result = retrieveRelevantCases(project, mockCases, context);
      
      console.log('\nJava PatientAdmission:');
      console.log('  Result: matchedModuleId =', result.matchedModuleId);
      expect(result.matchedModuleId).toBe('MOD-01');
    } finally {
      javaTree.delete();
    }

    // Test AppointmentBooking Java
    const java_appt = `public class AppointmentBooking {
      public void scheduleAppointment(String id) {
      }
    }`;

    const apptTree = await parseJava(java_appt);
    try {
      const context = extractCodeContext(apptTree.rootNode, 1, 10);
      const result = retrieveRelevantCases(project, mockCases, context);
      
      console.log('\nJava AppointmentBooking:');
      console.log('  Result: matchedModuleId =', result.matchedModuleId);
      expect(result.matchedModuleId).toBe('MOD-02');
    } finally {
      apptTree.delete();
    }

    // Test HospitalBilling Java
    const java_billing = `public class HospitalBilling {
      public void recordTransaction(int amount) {
      }
    }`;

    const billTree = await parseJava(java_billing);
    try {
      const context = extractCodeContext(billTree.rootNode, 1, 10);
      const result = retrieveRelevantCases(project, mockCases, context);
      
      console.log('\nJava HospitalBilling:');
      console.log('  Result: matchedModuleId =', result.matchedModuleId);
      expect(result.matchedModuleId).toBe('MOD-04');
    } finally {
      billTree.delete();
    }
  });

  it('detects genuine ambiguity with shared-only names', async () => {
    // A file with just "Patient" class - shared by both MOD-01 and MOD-03
    const ambiguous_code = `class Patient:
    def someMethod(self):
        pass
`;

    const tree = await parsePython(ambiguous_code);
    try {
      const context = extractCodeContext(tree.rootNode, 1, 10);
      const result = retrieveRelevantCases(project, mockCases, context);
      
      console.log('\nAmbiguous "Patient" class:');
      console.log('  Result: ambiguous =', result.ambiguous);
      console.log('  Result: matchedModuleId =', result.matchedModuleId);

      // Should be marked ambiguous (appears in both MOD-01 and MOD-03)
      expect(result.ambiguous).toBe(true);
      expect(result.matchedModuleId).toBeUndefined();
    } finally {
      tree.delete();
    }
  });
});
