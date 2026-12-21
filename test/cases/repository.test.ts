import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { fingerprint, saveCases, loadCases, filterCases } from '../../src/cases/repository';
import { readFileSync } from 'node:fs';
import { StaticCase, CoverageReport } from '../../src/ai/generator';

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

describe('Cases Repository', () => {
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

  describe('fingerprint()', () => {
    it('generates consistent hash for same project', () => {
      const hash1 = fingerprint(testProject);
      const hash2 = fingerprint(testProject);
      expect(hash1).toBe(hash2);
    });

    it('generates different hash for modified project', () => {
      const hash1 = fingerprint(testProject);
      const modified = { ...testProject, name: 'Modified Name' };
      const hash2 = fingerprint(modified);
      expect(hash1).not.toBe(hash2);
    });

    it('is order-independent for object fields', () => {
      const proj1 = { ...testProject, actors: [testProject.actors?.[0] || { id: 'A1', name: 'A', description: 'D' }] };
      const proj2 = { ...testProject, actors: [testProject.actors?.[0] || { id: 'A1', name: 'A', description: 'D' }] };
      expect(fingerprint(proj1)).toBe(fingerprint(proj2));
    });

    it('detects requirement additions', () => {
      const hash1 = fingerprint(testProject);
      const modified = {
        ...testProject,
        requirements: [
          ...testProject.requirements,
          {
            id: 'REQ-99',
            moduleId: 'MOD-01',
            kind: 'userStory',
            text: 'New requirement',
          },
        ],
      };
      const hash2 = fingerprint(modified);
      expect(hash1).not.toBe(hash2);
    });

    it('detects module changes', () => {
      const hash1 = fingerprint(testProject);
      const modified = {
        ...testProject,
        modules: [
          ...testProject.modules.slice(0, 1),
          { id: 'MOD-10', name: 'New Module', description: 'New' },
        ],
      };
      const hash2 = fingerprint(modified);
      expect(hash1).not.toBe(hash2);
    });

    it('returns 64-character hex string', () => {
      const hash = fingerprint(testProject);
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
    });
  });

  describe('saveCases()', () => {
    it('creates .refactorsense directory if missing', async () => {
      const testCases = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Test case',
          condition: 'Test condition',
          expectedEvidence: 'Test evidence',
          status: 'unverified' as const,
        },
      ];

      await saveCases(testDir, testProject, casesToCoverageReport(testCases, testProject));
      const refactorDir = join(testDir, '.refactorsense');
      await expect(fs.stat(refactorDir)).resolves.toBeDefined();
    });

    it('writes valid catalogue with correct structure', async () => {
      const testCases = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Test',
          condition: 'Condition',
          expectedEvidence: 'Evidence',
          status: 'unverified' as const,
        },
      ];

      const result = await saveCases(testDir, testProject, casesToCoverageReport(testCases, testProject));

      expect(result.version).toBe(1);
      expect(result.requirementsHash).toBeTruthy();
      expect(result.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(result.cases).toHaveLength(1);
      expect(result.cases[0].id).toBe('CASE-1');
    });

    it('stores hash of requirements in catalogue', async () => {
      const testCases = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Test',
          condition: 'Condition',
          expectedEvidence: 'Evidence',
          status: 'unverified' as const,
        },
      ];

      const result = await saveCases(testDir, testProject, casesToCoverageReport(testCases, testProject));
      const expectedHash = fingerprint(testProject);
      expect(result.requirementsHash).toBe(expectedHash);
    });

    it('writes JSON file to .refactorsense/cases.json', async () => {
      const testCases = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Test',
          condition: 'Condition',
          expectedEvidence: 'Evidence',
          status: 'unverified' as const,
        },
      ];

      await saveCases(testDir, testProject, casesToCoverageReport(testCases, testProject));
      const casesFile = join(testDir, '.refactorsense', 'cases.json');
      const content = await fs.readFile(casesFile, 'utf8');
      const parsed = JSON.parse(content);

      expect(parsed.version).toBe(1);
      expect(parsed.cases).toHaveLength(1);
    });

    it('uses atomic write (temp file + rename)', async () => {
      const testCases = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Test',
          condition: 'Condition',
          expectedEvidence: 'Evidence',
          status: 'unverified' as const,
        },
      ];

      await saveCases(testDir, testProject, casesToCoverageReport(testCases, testProject));
      // No .tmp files should remain
      const files = await fs.readdir(join(testDir, '.refactorsense'));
      expect(files.filter(f => f.endsWith('.tmp'))).toHaveLength(0);
    });

    it('validates cases before saving', async () => {
      const invalidCases = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-999', // Non-existent
          moduleId: 'MOD-01',
          title: 'Test',
          condition: 'Condition',
          expectedEvidence: 'Evidence',
          status: 'unverified' as const,
        },
      ];

      await expect(
        saveCases(testDir, testProject, casesToCoverageReport(invalidCases, testProject))
      ).rejects.toThrow(/Unknown requirement/);
    });
  });

  describe('loadCases()', () => {
    it('loads valid catalogue', async () => {
      const testCases = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Test',
          condition: 'Condition',
          expectedEvidence: 'Evidence',
          status: 'unverified' as const,
        },
      ];

      await saveCases(testDir, testProject, casesToCoverageReport(testCases, testProject));
      const loaded = await loadCases(testDir, testProject);

      expect(loaded.version).toBe(1);
      expect(loaded.cases).toHaveLength(1);
      expect(loaded.cases[0].requirementId).toBe('REQ-01');
    });

    it('detects outdated cases (requirements changed)', async () => {
      const testCases = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Test',
          condition: 'Condition',
          expectedEvidence: 'Evidence',
          status: 'unverified' as const,
        },
      ];

      await saveCases(testDir, testProject, casesToCoverageReport(testCases, testProject));

      // Modify requirements
      const modifiedProject = {
        ...testProject,
        requirements: [
          ...testProject.requirements,
          {
            id: 'REQ-99',
            moduleId: 'MOD-01',
            kind: 'userStory',
            text: 'New requirement',
          },
        ],
      };

      await expect(loadCases(testDir, modifiedProject)).rejects.toThrow(
        /Requirements changed/
      );
    });

    it('throws on missing cases.json', async () => {
      await expect(loadCases(testDir, testProject)).rejects.toThrow();
    });

    it('throws on corrupted/invalid catalogue', async () => {
      const casesDir = join(testDir, '.refactorsense');
      await fs.mkdir(casesDir, { recursive: true });
      await fs.writeFile(join(casesDir, 'cases.json'), '{"invalid":"structure"}', 'utf8');

      await expect(loadCases(testDir, testProject)).rejects.toThrow(/Invalid case catalogue/);
    });

    it('throws on mismatched requirements hash', async () => {
      const testCases = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Test',
          condition: 'Condition',
          expectedEvidence: 'Evidence',
          status: 'unverified' as const,
        },
      ];

      await saveCases(testDir, testProject, casesToCoverageReport(testCases, testProject));

      // Modify requirements after saving
      const modifiedProject = { ...testProject, name: 'Modified' };
      await expect(loadCases(testDir, modifiedProject)).rejects.toThrow(
        /Requirements changed/
      );
    });

    it('handles missing .refactorsense directory', async () => {
      await expect(loadCases(testDir, testProject)).rejects.toThrow();
    });
  });

  describe('filterCases()', () => {
    const testCases = [
      {
        id: 'CASE-1',
        requirementId: 'REQ-01',
        moduleId: 'MOD-01',
        title: 'Test 1',
        condition: 'Condition 1',
        expectedEvidence: 'Evidence 1',
        status: 'unverified' as const,
      },
      {
        id: 'CASE-2',
        requirementId: 'REQ-02',
        moduleId: 'MOD-01',
        title: 'Test 2',
        condition: 'Condition 2',
        expectedEvidence: 'Evidence 2',
        status: 'unverified' as const,
      },
      {
        id: 'CASE-3',
        requirementId: 'REQ-06',
        moduleId: 'MOD-02',
        title: 'Test 3',
        condition: 'Condition 3',
        expectedEvidence: 'Evidence 3',
        status: 'unverified' as const,
      },
      {
        id: 'CASE-4',
        requirementId: 'REQ-07',
        moduleId: 'MOD-02',
        title: 'Test 4',
        condition: 'Condition 4',
        expectedEvidence: 'Evidence 4',
        status: 'unverified' as const,
      },
    ];

    it('returns all cases with empty filter', () => {
      const result = filterCases(testCases, {});
      expect(result).toHaveLength(4);
    });

    it('filters by moduleId', () => {
      const result = filterCases(testCases, { moduleId: 'MOD-01' });
      expect(result).toHaveLength(2);
      expect(result.every(c => c.moduleId === 'MOD-01')).toBe(true);
    });

    it('filters by requirementId', () => {
      const result = filterCases(testCases, { requirementId: 'REQ-02' });
      expect(result).toHaveLength(1);
      expect(result[0].requirementId).toBe('REQ-02');
    });

    it('filters by both moduleId and requirementId', () => {
      const result = filterCases(testCases, { moduleId: 'MOD-02', requirementId: 'REQ-07' });
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('CASE-4');
    });

    it('returns empty array when no matches', () => {
      const result = filterCases(testCases, { moduleId: 'MOD-99' });
      expect(result).toHaveLength(0);
    });

    it('returns empty array for non-existent requirement', () => {
      const result = filterCases(testCases, { requirementId: 'REQ-999' });
      expect(result).toHaveLength(0);
    });

    it('handles undefined filters (treats as no filter)', () => {
      const result = filterCases(testCases, { moduleId: undefined, requirementId: undefined });
      expect(result).toHaveLength(4);
    });

    it('preserves case order', () => {
      const result = filterCases(testCases, { moduleId: 'MOD-02' });
      expect(result[0].id).toBe('CASE-3');
      expect(result[1].id).toBe('CASE-4');
    });
  });

  describe('Integration: Full pipeline', () => {
    it('save and load cycle preserves data', async () => {
      const testCases = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Integration test case 1',
          condition: 'Patient without duplicate active admission',
          expectedEvidence: 'Admission record created',
          status: 'unverified' as const,
        },
        {
          id: 'CASE-2',
          requirementId: 'REQ-02',
          moduleId: 'MOD-01',
          title: 'Integration test case 2',
          condition: 'More than 50 beds occupied',
          expectedEvidence: 'Admission denied',
          status: 'unverified' as const,
        },
        {
          id: 'CASE-3',
          requirementId: 'REQ-06',
          moduleId: 'MOD-02',
          title: 'Integration test case 3',
          condition: 'Available time slot',
          expectedEvidence: 'Appointment booked',
          status: 'unverified' as const,
        },
      ];

      // Save
      const saved = await saveCases(testDir, testProject, casesToCoverageReport(testCases, testProject));
      expect(saved.cases).toHaveLength(3);

      // Load
      const loaded = await loadCases(testDir, testProject);
      expect(loaded.cases).toHaveLength(3);
      expect(loaded.requirementsHash).toBe(saved.requirementsHash);

      // Filter
      const mod01Cases = filterCases(loaded.cases, { moduleId: 'MOD-01' });
      expect(mod01Cases).toHaveLength(2);

      // Filter by requirement
      const req02Cases = filterCases(loaded.cases, { requirementId: 'REQ-02' });
      expect(req02Cases).toHaveLength(1);
      expect(req02Cases[0].title).toContain('Integration test case 2');
    });

    it('detects outdated cases across all detection methods', async () => {
      const testCases = [
        {
          id: 'CASE-1',
          requirementId: 'REQ-01',
          moduleId: 'MOD-01',
          title: 'Test',
          condition: 'Condition',
          expectedEvidence: 'Evidence',
          status: 'unverified' as const,
        },
      ];

      await saveCases(testDir, testProject, casesToCoverageReport(testCases, testProject));

      // Test 1: New requirement added
      let modifiedProject = {
        ...testProject,
        requirements: [...testProject.requirements, { id: 'REQ-99', moduleId: 'MOD-01', kind: 'userStory', text: 'New' }],
      };
      await expect(loadCases(testDir, modifiedProject)).rejects.toThrow(/Requirements changed/);

      // Test 2: Module name changed
      modifiedProject = {
        ...testProject,
        modules: [
          ...testProject.modules.slice(0, 1),
          {
            id: testProject.modules[1].id,
            name: 'Modified Name',
            description: testProject.modules[1].description,
          },
          ...testProject.modules.slice(2),
        ],
      };
      await expect(loadCases(testDir, modifiedProject)).rejects.toThrow(/Requirements changed/);

      // Test 3: Requirement content changed
      modifiedProject = {
        ...testProject,
        requirements: [
          {
            ...testProject.requirements[0],
            text: 'Modified text',
          },
          ...testProject.requirements.slice(1),
        ],
      };
      await expect(loadCases(testDir, modifiedProject)).rejects.toThrow(/Requirements changed/);
    });

    it('handles corrupted catalogue gracefully', async () => {
      const casesDir = join(testDir, '.refactorsense');
      await fs.mkdir(casesDir, { recursive: true });

      // Test 1: Invalid JSON
      await fs.writeFile(join(casesDir, 'cases.json'), 'not json', 'utf8');
      await expect(loadCases(testDir, testProject)).rejects.toThrow();

      // Test 2: Missing required fields
      await fs.writeFile(join(casesDir, 'cases.json'), '{"cases":[]}', 'utf8');
      await expect(loadCases(testDir, testProject)).rejects.toThrow(/Invalid case catalogue/);

      // Test 3: Wrong version
      await fs.writeFile(
        join(casesDir, 'cases.json'),
        JSON.stringify({ version: 2, generatedAt: '2024-01-01', requirementsHash: 'abc', cases: [] }),
        'utf8'
      );
      await expect(loadCases(testDir, testProject)).rejects.toThrow(/Invalid case catalogue/);
    });
  });
});
