import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { getSidebarData, formatValidationForDisplay } from '../../src/ui/sidebar-data';
import { readFileSync } from 'node:fs';
import { saveRequirements } from '../../src/requirements/repository';
import { saveCases } from '../../src/cases/repository';
import { StaticCase, CoverageReport } from '../../src/ai/generator';
import type { Finding } from '../../src/gate/gate';
import type { CodeContext } from '../../src/validation/context';

// Load test data
const hospitalJson = readFileSync(join(process.cwd(), 'samples/requirements/hospital.json'), 'utf8');
const testProject = JSON.parse(hospitalJson);

/**
 * Helper: Convert StaticCase array to CoverageReport
 */
function casesToCoverageReport(cases: StaticCase[], project: any): CoverageReport {
  const coveredIds = new Set(cases.map(c => c.requirementId));
  const uncovered = project.requirements
    .filter((r: any) => !coveredIds.has(r.id))
    .map((r: any) => r.id);
  
  return {
    totalRequirements: project.requirements.length,
    coveredRequirements: cases.length > 0 ? coveredIds.size : 0,
    uncoveredRequirements: uncovered,
    coveragePercentage: project.requirements.length > 0
      ? Math.round((coveredIds.size / project.requirements.length) * 100)
      : 0,
    cases,
  };
}

/**
 * Mock CodeContext for testing
 */
function createMockContext(overrides?: Partial<CodeContext>): CodeContext {
  return {
    classNames: [],
    functionNames: [],
    allSymbols: 'mock code',
    ambiguous: false,
    relevantCases: [],
    ...overrides,
  };
}

describe('Sidebar Data Provider', () => {
  let testDir: string;

  beforeEach(async () => {
    testDir = join(tmpdir(), `refactorsense-test-${randomUUID()}`);
    await fs.mkdir(testDir, { recursive: true });
  });

  afterEach(async () => {
    try {
      await fs.rm(testDir, { recursive: true, force: true });
    } catch (e) {
      // Ignore cleanup errors
    }
  });

  describe('getSidebarData()', () => {
    it('returns zero counts when no requirements exist', async () => {
      const data = await getSidebarData(testDir);
      
      expect(data.requirementsCount).toBe(0);
      expect(data.casesCount).toBe(0);
      expect(data.unverifiedCount).toBe(0);
    });

    it('counts requirements when they exist', async () => {
      await saveRequirements(testDir, testProject);
      const data = await getSidebarData(testDir);
      
      expect(data.requirementsCount).toBe(testProject.requirements.length);
      expect(data.requirementsCount).toBeGreaterThan(0);
    });

    it('counts generated cases', async () => {
      await saveRequirements(testDir, testProject);
      
      const testCases = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Test case 1',
          condition: 'Condition 1',
          expectedEvidence: 'Evidence 1',
          status: 'unverified' as const,
        },
        {
          id: 'CASE-2',
          requirementId: 'REQ-02',
          moduleId: 'MOD-01',
          title: 'Test case 2',
          condition: 'Condition 2',
          expectedEvidence: 'Evidence 2',
          status: 'unverified' as const,
        },
      ];
      
      await saveCases(testDir, testProject, casesToCoverageReport(testCases, testProject));
      const data = await getSidebarData(testDir);
      
      expect(data.casesCount).toBe(2);
      expect(data.unverifiedCount).toBe(2);
    });

    it('reports zero unverified when no cases exist', async () => {
      await saveRequirements(testDir, testProject);
      const data = await getSidebarData(testDir);
      
      expect(data.unverifiedCount).toBe(0);
      expect(data.casesCount).toBe(0);
    });

    it('checks Ollama connection status', async () => {
      const data = await getSidebarData(testDir);
      
      // Connection check is async but doesn't throw
      expect(typeof data.ollamaConnected).toBe('boolean');
    });

    it('handles missing .refactorsense directory gracefully', async () => {
      // Don't create any files
      const data = await getSidebarData(testDir);
      
      expect(data.requirementsCount).toBe(0);
      expect(data.casesCount).toBe(0);
      expect(data.unverifiedCount).toBe(0);
    });

    it('returns all required fields', async () => {
      await saveRequirements(testDir, testProject);
      const data = await getSidebarData(testDir);
      
      expect(data).toHaveProperty('requirementsCount');
      expect(data).toHaveProperty('casesCount');
      expect(data).toHaveProperty('unverifiedCount');
      expect(data).toHaveProperty('ollamaConnected');
    });

    it('handles corrupted cases.json gracefully', async () => {
      await saveRequirements(testDir, testProject);
      
      // Write corrupted cases file
      const casesDir = join(testDir, '.refactorsense');
      await fs.mkdir(casesDir, { recursive: true });
      await fs.writeFile(join(casesDir, 'cases.json'), 'invalid json', 'utf8');
      
      // Should not throw, just return 0 cases
      const data = await getSidebarData(testDir);
      expect(data.casesCount).toBe(0);
      expect(data.unverifiedCount).toBe(0);
    });

    it('detects multiple requirements correctly', async () => {
      await saveRequirements(testDir, testProject);
      const data = await getSidebarData(testDir);
      
      // Hospital has 12 requirements
      expect(data.requirementsCount).toBe(12);
    });

    it('tracks multiple generated cases', async () => {
      await saveRequirements(testDir, testProject);
      
      const cases = Array.from({ length: 5 }, (_, i) => ({
        id: `CASE-${i + 1}`,
        requirementId: testProject.requirements[i % testProject.requirements.length].id,
        moduleId: 'MOD-01',
        title: `Case ${i + 1}`,
        condition: `Condition ${i + 1}`,
        expectedEvidence: `Evidence ${i + 1}`,
        status: 'unverified' as const,
      }));
      
      await saveCases(testDir, testProject, casesToCoverageReport(cases, testProject));
      const data = await getSidebarData(testDir);
      
      expect(data.casesCount).toBe(5);
      expect(data.unverifiedCount).toBe(5);
    });
  });

  describe('formatValidationForDisplay() — Counter Equation Tests', () => {
    /**
     * MANDATORY TEST: Counter equation validation
     * Expected: Passed + Failed + Unverified = Total relevant cases
     * This ensures UI counters are mathematically consistent
     */
    it('satisfies equation: passed + failed + unverified = caseCount', () => {
      const findings: Finding[] = [
        { status: 'passed', ruleId: 'R1', message: 'Passed 1', line: 10, column: 0 },
        { status: 'passed', ruleId: 'R2', message: 'Passed 2', line: 20, column: 0 },
        { status: 'failed', ruleId: 'R3', message: 'Failed 1', line: 30, column: 0 },
        { status: 'unverified', ruleId: 'R4', message: 'Unverified 1', line: 40, column: 0 },
        { status: 'unverified', ruleId: 'R5', message: 'Unverified 2', line: 50, column: 0 },
        { status: 'unverified', ruleId: 'R6', message: 'Unverified 3', line: 60, column: 0 },
      ];

      const context = createMockContext({
        relevantCases: findings.map(f => ({
          id: f.ruleId,
          requirementId: `REQ-${f.ruleId}`,
          title: f.message,
          condition: 'Mock condition',
          expectedEvidence: 'Mock evidence',
        })) as any,
      });

      const display = formatValidationForDisplay('test.java', context, findings);

      // Verify counts
      expect(display.passedCount).toBe(2);
      expect(display.failedCount).toBe(1);
      expect(display.unverifiedCount).toBe(3);

      // CRITICAL: Verify equation
      const total = display.passedCount + display.failedCount + display.unverifiedCount;
      expect(total).toBe(display.caseCount);
      expect(total).toBe(6);
      
      // Verify each case is included
      expect(display.cases).toHaveLength(6);
    });

    it('handles zero failed cases', () => {
      const findings: Finding[] = [
        { status: 'passed', ruleId: 'R1', message: 'Passed', line: 10, column: 0 },
        { status: 'unverified', ruleId: 'R2', message: 'Unverified', line: 20, column: 0 },
      ];

      const context = createMockContext({
        relevantCases: findings.map(f => ({
          id: f.ruleId,
          requirementId: `REQ-${f.ruleId}`,
        })) as any,
      });

      const display = formatValidationForDisplay('test.java', context, findings);

      expect(display.passedCount).toBe(1);
      expect(display.failedCount).toBe(0);
      expect(display.unverifiedCount).toBe(1);
      expect(display.passedCount + display.failedCount + display.unverifiedCount).toBe(2);
    });

    it('distinguishes between PASSED, FAILED, UNVERIFIED statuses', () => {
      const findings: Finding[] = [
        { status: 'passed', ruleId: 'R1', message: 'Guard verified', line: 42, column: 0 },
        { status: 'failed', ruleId: 'R2', message: 'Guard missing', line: 55, column: 0 },
        { status: 'unverified', ruleId: 'R3', message: 'Static evidence not established', line: 70, column: 0 },
      ];

      const context = createMockContext({
        relevantCases: findings.map(f => ({
          id: f.ruleId,
          requirementId: `REQ-${f.ruleId}`,
          status: f.status,
        })) as any,
      });

      const display = formatValidationForDisplay('test.java', context, findings);

      // Verify each case has correct status
      const casesMap = Object.fromEntries(display.cases.map(c => [c.id, c]));
      expect(casesMap['R1'].status).toBe('passed');
      expect(casesMap['R2'].status).toBe('failed');
      expect(casesMap['R3'].status).toBe('unverified');

      // Verify counts
      expect(display.passedCount).toBe(1);
      expect(display.failedCount).toBe(1);
      expect(display.unverifiedCount).toBe(1);
    });

    it('includes case ID, requirement ID, and all details', () => {
      const findings: Finding[] = [
        { status: 'passed', ruleId: 'CASE-001', message: 'Entry guard prevents execution', line: 42, column: 0 },
      ];

      const context = createMockContext({
        currentClassName: 'ProductRegistration',
        currentFunctionName: 'registerProduct',
        relevantCases: [
          {
            id: 'CASE-001',
            requirementId: 'REQ-07',
            title: 'Prevents negative inventory',
            condition: 'if (productCount <= 0) { return; }',
            expectedEvidence: 'Entry guard verified at line 42',
          },
        ] as any,
      });

      const display = formatValidationForDisplay('ProductRegistration.java', context, findings);

      expect(display.cases).toHaveLength(1);
      const caseDetail = display.cases[0];
      
      // MANDATORY: Display case ID
      expect(caseDetail.id).toBe('CASE-001');
      
      // MANDATORY: Display requirement ID
      expect(caseDetail.requirementId).toBe('REQ-07');
      
      // MANDATORY: Display expected condition
      expect(caseDetail.condition).toBe('if (productCount <= 0) { return; }');
      
      // MANDATORY: Display expected evidence
      expect(caseDetail.expectedEvidence).toBe('Entry guard verified at line 42');
      
      // MANDATORY: Display validation reason/message
      expect(caseDetail.message).toBe('Entry guard prevents execution');
      
      // MANDATORY: Display line number
      expect(caseDetail.line).toBe(42);
      
      // Display case title
      expect(caseDetail.title).toBe('Prevents negative inventory');
    });

    it('updates automatically when file changes', () => {
      const findings1: Finding[] = [
        { status: 'passed', ruleId: 'R1', message: 'First run', line: 10, column: 0 },
      ];

      const context = createMockContext({
        relevantCases: findings1.map(f => ({
          id: f.ruleId,
          requirementId: `REQ-${f.ruleId}`,
        })) as any,
      });

      let display = formatValidationForDisplay('test.java', context, findings1);
      expect(display.passedCount).toBe(1);
      expect(display.unverifiedCount).toBe(0);

      // Simulate code change with new findings
      const findings2: Finding[] = [
        { status: 'passed', ruleId: 'R1', message: 'First run', line: 10, column: 0 },
        { status: 'unverified', ruleId: 'R2', message: 'New unverified', line: 20, column: 0 },
      ];

      const context2 = createMockContext({
        relevantCases: findings2.map(f => ({
          id: f.ruleId,
          requirementId: `REQ-${f.ruleId}`,
        })) as any,
      });

      display = formatValidationForDisplay('test.java', context2, findings2);
      expect(display.passedCount).toBe(1);
      expect(display.unverifiedCount).toBe(1);
      expect(display.caseCount).toBe(2);
    });

    it('handles currentClass and currentFunction from context', () => {
      const findings: Finding[] = [
        { status: 'passed', ruleId: 'R1', message: 'Test', line: 10, column: 0 },
      ];

      const context = createMockContext({
        currentClassName: 'InventoryManager',
        currentFunctionName: 'updateStock',
        relevantCases: [
          { id: 'R1', requirementId: 'REQ-01' },
        ] as any,
      });

      const display = formatValidationForDisplay('Inventory.java', context, findings);

      expect(display.currentClass).toBe('InventoryManager');
      expect(display.currentFunction).toBe('updateStock');
    });
  });
});
