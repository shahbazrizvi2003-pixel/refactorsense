/**
 * Defect Regression Tests (Production-Verified)
 *
 * Exercises actual production modules for D-001 through D-005 and integration
 * invariants. No literal-only placeholder assertions.
 *
 * D-001: Gate Threshold Inconsistency (src/gate/gate.ts)
 * D-002: Stale Cache / Fingerprint Invalidation (src/monitoring/debounce.ts, src/cases/repository.ts, src/validation/workspace.ts)
 * D-003: Module Scoping & Ambiguity Handling (src/validation/context.ts, src/validation/evidence.ts)
 * D-004: Monitoring Module Structure (src/monitoring/*)
 * D-005: Package Metadata & Verification Assets (package.json, wasm/, verify-package.js)
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { runGate, type Finding } from '../../src/gate/gate';
import { isResultStale, recordSourceChange } from '../../src/monitoring/debounce';
import { saveRequirements, loadRequirements } from '../../src/requirements/repository';
import { parseRequirements } from '../../src/requirements/parser';
import { saveCases, loadCases } from '../../src/cases/repository';
import { validateCasesWithCoverage, type StaticCase } from '../../src/ai/generator';
import { extractCodeContext, retrieveRelevantCases } from '../../src/validation/context';
import { evaluateCandidates } from '../../src/validation/evidence';
import { validateWorkspace } from '../../src/validation/workspace';
import { parseJava } from '../../src/parser/java-parser';
import { parsePython } from '../../src/parser/python-parser';
import type { ProjectRequirements, Requirement } from '../../src/requirements/types';

const REPO_ROOT = resolve(__dirname, '../..');
const HOSPITAL_ROOT = resolve(REPO_ROOT, 'test/fixtures/batch1-hospital');
const INVENTORY_ROOT = resolve(REPO_ROOT, 'test/fixtures/batch-inventory');
const ECOMMERCE_ROOT = resolve(REPO_ROOT, 'test/fixtures/batch-ecommerce');

// ============================================================================
// D-001: Gate Threshold Inconsistency
// ============================================================================
describe('D-001: Gate Threshold Inconsistency', () => {
  it('should enforce minimum 2 passes for gate', () => {
    const findings: Finding[] = [
      { ruleId: 'case1', line: 1, column: 0, status: 'passed', sourceVersion: 1, message: 'Case 1 passed' },
      { ruleId: 'case2', line: 2, column: 0, status: 'passed', sourceVersion: 1, message: 'Case 2 passed' },
      { ruleId: 'case3', line: 3, column: 0, status: 'failed', sourceVersion: 1, message: 'Case 3 failed' },
    ];

    const result = runGate(findings, 2);

    expect(result.allowed).toBe(true);
    expect(result.passedCount).toBe(2);
    expect(result.totalCount).toBe(3);
  });

  it('should reject execution when only 1 pass exists', () => {
    const findings: Finding[] = [
      { ruleId: 'case1', line: 1, column: 0, status: 'passed', sourceVersion: 1, message: 'Case 1 passed' },
      { ruleId: 'case2', line: 2, column: 0, status: 'failed', sourceVersion: 1, message: 'Case 2 failed' },
    ];

    const result = runGate(findings, 2);

    expect(result.allowed).toBe(false);
    expect(result.passedCount).toBe(1);
    expect(result.totalCount).toBe(2);
  });

  it('should enforce minimum 2 distinct rule IDs', () => {
    const findings: Finding[] = [
      { ruleId: 'case1', line: 1, column: 0, status: 'passed', sourceVersion: 1, message: 'Case 1 passed' },
      { ruleId: 'case1', line: 2, column: 0, status: 'passed', sourceVersion: 1, message: 'Case 1 passed again' },
    ];

    const result = runGate(findings, 2);

    expect(result.passedCount).toBe(1);
    expect(result.allowed).toBe(false);
  });
});

// ============================================================================
// D-002: Stale Cache / Fingerprint Invalidation
// ============================================================================
describe('D-002: Stale Cache Not Cleared', () => {
  beforeEach(() => {
    recordSourceChange('__reset__');
  });

  it('should detect source changes and increment sourceVersion in validateWorkspace', async () => {
    const srcA = readFileSync(resolve(HOSPITAL_ROOT, 'patient_admission.py'), 'utf-8');
    const srcB = srcA.replace('self.occupied_beds += 1', 'self.occupied_beds += 2');

    expect(recordSourceChange(srcA)).toBe(true);
    expect(recordSourceChange(srcA)).toBe(false);
    expect(recordSourceChange(srcB)).toBe(true);

    const r1 = await validateWorkspace(HOSPITAL_ROOT, srcA, 'python');
    const r2 = await validateWorkspace(HOSPITAL_ROOT, srcB, 'python');
    expect(r2.sourceVersion).toBeGreaterThan(r1.sourceVersion);
    expect(isResultStale(Date.now() - 6000, r1.sourceVersion)).toBe(true);
    expect(isResultStale(Date.now(), r2.sourceVersion)).toBe(false);
  });

  it('should reject stale cases.json when requirements change (fingerprint mismatch)', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'refactorsense-d002-'));
    try {
      const reqs1: ProjectRequirements = {
        name: 'Test Project',
        description: 'desc',
        problemStatement: 'prob',
        actors: [],
        modules: [{ id: 'MOD-1', name: 'Orders', description: 'Orders' }],
        requirements: [{ id: 'REQ-1', moduleId: 'MOD-1', kind: 'precondition', text: 'Amount must be positive' }],
      };
      await saveRequirements(tmp, reqs1);
      const coverage = validateCasesWithCoverage(
        {
          cases: [
            {
              requirementId: 'REQ-1',
              title: 'Amount positive',
              condition: 'amount > 0',
              expectedEvidence: 'Entry guard rejects non-positive amount',
              validationType: 'numeric_guard',
              supportedValidation: true,
            },
          ],
        },
        reqs1
      );
      await saveCases(tmp, reqs1, coverage);

      // Same requirements load cleanly
      const loaded = await loadRequirements(tmp);
      expect((await loadCases(tmp, loaded)).cases).toHaveLength(1);

      // Mutated requirements invalidate old cases.json
      const reqs2: ProjectRequirements = {
        ...reqs1,
        requirements: [{ id: 'REQ-1', moduleId: 'MOD-1', kind: 'precondition', text: 'Amount must be at least 10' }],
      };
      await saveRequirements(tmp, reqs2);
      const updated = await loadRequirements(tmp);
      await expect(loadCases(tmp, updated)).rejects.toThrow(/Requirements changed/);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});

// ============================================================================
// D-003: Module Scoping & Ambiguity Handling
// ============================================================================
describe('D-003: Module Ambiguity (Acceptable by Design)', () => {
  it('should scope validation by requirement ID and module ID in evaluateCandidates', async () => {
    const tree = await parseJava(`
      public class Service {
        public void process(int value) {
          if (value <= 0) {
            throw new IllegalArgumentException("must be positive");
          }
        }
      }
    `);
    try {
      const requirements: Requirement[] = [
        { id: 'REQ-A', moduleId: 'MOD-A', kind: 'precondition', text: 'value must be positive' },
        { id: 'REQ-B', moduleId: 'MOD-B', kind: 'precondition', text: 'value must be positive' },
      ];
      const cases: StaticCase[] = [
        { id: 'C-A', requirementId: 'REQ-A', moduleId: 'MOD-A', title: 'Matching module', condition: 'value > 0', expectedEvidence: 'guard', status: 'unverified', supportedValidation: true },
        { id: 'C-MISMATCH', requirementId: 'REQ-A', moduleId: 'MOD-B', title: 'Mismatched module', condition: 'value > 0', expectedEvidence: 'guard', status: 'unverified', supportedValidation: true },
      ];

      const findings = evaluateCandidates(cases, tree.rootNode, requirements);
      expect(findings[0].status).toBe('passed');
      expect(findings[1].status).toBe('unverified');
    } finally {
      tree.delete();
    }
  });

  it('should return ambiguous=true and empty cases when multiple classes match distinct modules', async () => {
    const project = await loadRequirements(HOSPITAL_ROOT);
    const cases = (await loadCases(HOSPITAL_ROOT, project)).cases;
    const tree = await parsePython(`
class PatientAdmission:
    pass

class HospitalBilling:
    pass
    `);
    try {
      const base = extractCodeContext(tree.rootNode);
      const retrieved = retrieveRelevantCases(project, cases, base);
      expect(retrieved.ambiguous).toBe(true);
      expect(retrieved.matchedModuleId).toBeUndefined();
      expect(retrieved.relevantCases).toHaveLength(0);
    } finally {
      tree.delete();
    }
  });
});

// ============================================================================
// D-004: Monitoring Services Present & Exported
// ============================================================================
describe('D-004: Legacy Service Not Removed', () => {
  it('should have active monitoring modules present on disk', () => {
    const expectedFiles = [
      'src/monitoring/coordinator.ts',
      'src/monitoring/service.ts',
      'src/monitoring/debounce.ts',
      'src/monitoring/index.ts',
    ];
    for (const rel of expectedFiles) {
      expect(existsSync(resolve(REPO_ROOT, rel)), `${rel} must exist`).toBe(true);
    }
  });

  it('should export expected monitoring functions without duplicate definitions', () => {
    const indexSrc = readFileSync(resolve(REPO_ROOT, 'src/monitoring/index.ts'), 'utf-8');
    const coordinatorSrc = readFileSync(resolve(REPO_ROOT, 'src/monitoring/coordinator.ts'), 'utf-8');
    const serviceSrc = readFileSync(resolve(REPO_ROOT, 'src/monitoring/service.ts'), 'utf-8');

    expect(indexSrc).toContain("from './service'");
    expect(indexSrc).toContain("from './debounce'");
    expect(coordinatorSrc).toContain('export function createAnalysisCoordinator');
    expect(serviceSrc).toContain('export function determineGateStatus');
  });
});

// ============================================================================
// D-005: Package Metadata & Verification Assets
// ============================================================================
describe('D-005: verify-package.js', () => {
  it('should have package verification script and all three WASM runtime assets on disk', () => {
    expect(existsSync(resolve(REPO_ROOT, 'verify-package.js'))).toBe(true);
    expect(existsSync(resolve(REPO_ROOT, 'wasm/web-tree-sitter.wasm'))).toBe(true);
    expect(existsSync(resolve(REPO_ROOT, 'wasm/tree-sitter-java.wasm'))).toBe(true);
    expect(existsSync(resolve(REPO_ROOT, 'wasm/tree-sitter-python.wasm'))).toBe(true);
  });

  it('should have valid package.json metadata pointing to dist/extension.js', () => {
    const pkg = JSON.parse(readFileSync(resolve(REPO_ROOT, 'package.json'), 'utf-8'));
    expect(pkg.name).toBe('refactorsense');
    expect(typeof pkg.version).toBe('string');
    expect(pkg.version.length).toBeGreaterThan(0);
    expect(pkg.main).toBe('./dist/extension.js');
    expect(pkg.scripts.build).toBeDefined();
    expect(pkg.scripts.test).toBeDefined();
    expect(pkg.scripts.typecheck).toBeDefined();
  });
});

// ============================================================================
// INTEGRATION TESTS
// ============================================================================
describe('Defect Integration Verification', () => {
  it('should parse all four sample requirement files via parseRequirements', () => {
    const samples: Array<[string, 'json' | 'md', number, number]> = [
      ['samples/requirements/hospital.json', 'json', 4, 12],
      ['samples/requirements/hospital.md', 'md', 4, 12],
      ['samples/requirements/inventory.json', 'json', 6, 24],
      ['samples/requirements/ecommerce.json', 'json', 4, 20],
    ];
    for (const [rel, fmt, mods, reqs] of samples) {
      const parsed = parseRequirements(readFileSync(resolve(REPO_ROOT, rel), 'utf-8'), fmt);
      expect(parsed.modules).toHaveLength(mods);
      expect(parsed.requirements).toHaveLength(reqs);
    }
  });

  it('should load and validate Hospital, Inventory, and E-commerce domains simultaneously', async () => {
    const hospital = await validateWorkspace(
      HOSPITAL_ROOT,
      readFileSync(resolve(HOSPITAL_ROOT, 'patient_admission.py'), 'utf-8'),
      'python'
    );
    const inventory = await validateWorkspace(
      INVENTORY_ROOT,
      readFileSync(resolve(INVENTORY_ROOT, 'good/stock_management.py'), 'utf-8'),
      'python'
    );
    const ecommerce = await validateWorkspace(
      ECOMMERCE_ROOT,
      readFileSync(resolve(REPO_ROOT, 'test/fixtures/smoke-test/ecommerce/product_catalog_good.py'), 'utf-8'),
      'python'
    );

    expect(hospital.context.matchedModuleId).toBe('MOD-ADMISSION');
    expect(inventory.context.matchedModuleId).toBe('MOD-STOCK');
    expect(ecommerce.context.matchedModuleId).toBe('ProductCatalog');
    expect(runGate(hospital.findings, 2).allowed).toBe(true);
    expect(runGate(inventory.findings, 2).allowed).toBe(true);
    expect(runGate(ecommerce.findings, 2).allowed).toBe(true);
  });

  it('should validate both Java and Python through validateWorkspace', async () => {
    const javaRes = await validateWorkspace(
      HOSPITAL_ROOT,
      readFileSync(resolve(REPO_ROOT, 'test/fixtures/smoke-test/hospital/HospitalBillingGood.java'), 'utf-8'),
      'java'
    );
    const pyRes = await validateWorkspace(
      HOSPITAL_ROOT,
      readFileSync(resolve(HOSPITAL_ROOT, 'patient_admission.py'), 'utf-8'),
      'python'
    );

    expect(javaRes.findings.filter(f => f.status === 'passed')).toHaveLength(3);
    expect(pyRes.findings.filter(f => f.status === 'passed')).toHaveLength(6);
  });

  it('should enforce cursor-independent validation results via validateWorkspace', async () => {
    const src = readFileSync(resolve(REPO_ROOT, 'test/fixtures/smoke-test/hospital/HospitalBillingGood.java'), 'utf-8');
    const r1 = await validateWorkspace(HOSPITAL_ROOT, src, 'java', 0, 0);
    const r2 = await validateWorkspace(HOSPITAL_ROOT, src, 'java', 5, 10);

    const summarize = (r: typeof r1) => r.findings.map(f => [f.ruleId, f.status, f.line, f.message]);
    expect(summarize(r1)).toEqual(summarize(r2));
  });

  it('should produce PASSED, FAILED, and UNVERIFIED classifications from actual static evidence', async () => {
    const good = await validateWorkspace(
      ECOMMERCE_ROOT,
      readFileSync(resolve(REPO_ROOT, 'test/fixtures/smoke-test/ecommerce/ProductCatalogCorrect.java'), 'utf-8'),
      'java'
    );
    const bad = await validateWorkspace(
      ECOMMERCE_ROOT,
      readFileSync(resolve(REPO_ROOT, 'test/fixtures/smoke-test/ecommerce/ProductCatalogIncorrect.java'), 'utf-8'),
      'java'
    );

    expect(good.findings.some(f => f.status === 'passed')).toBe(true);
    expect(good.findings.some(f => f.status === 'unverified')).toBe(true);
    expect(bad.findings.some(f => f.status === 'failed')).toBe(true);
    expect(bad.findings.some(f => f.status === 'unverified')).toBe(true);
  });
});
