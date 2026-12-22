import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseRequirements } from '../../src/requirements/parser';
import { saveRequirements } from '../../src/requirements/repository';
import { parseJava } from '../../src/parser/java-parser';
import { parsePython } from '../../src/parser/python-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import {
  SMOKE_SCENARIOS,
  runSmokeScenario,
  verifyGateBehavior,
  verifyRequirementParsing,
  type DomainScenario,
} from '../../src/cli/smoke-test';
import type { StaticCase } from '../../src/ai/generator';
import type { ProjectRequirements, Requirement } from '../../src/requirements/types';

const REPO_ROOT = resolve(__dirname, '../..');

describe('Smoke Test & Validation Defect Regressions', () => {
  it('parses samples/requirements/ecommerce.json via parseRequirements and rejects legacy nested schema', () => {
    const raw = readFileSync(resolve(REPO_ROOT, 'samples/requirements/ecommerce.json'), 'utf-8');
    const parsed = parseRequirements(raw, 'json');
    expect(parsed.name).toBe('E-commerce Platform');
    expect(parsed.modules).toHaveLength(4);
    expect(parsed.requirements).toHaveLength(20);

    const legacyNested = JSON.stringify({
      domain: 'Legacy',
      description: 'Old incompatible schema',
      version: '1.0',
      modules: [
        {
          id: 'M1',
          name: 'Module 1',
          description: 'desc',
          requirements: [{ id: 'R1', text: 'Must be positive', kind: 'precondition' }],
        },
      ],
    });
    expect(() => parseRequirements(legacyNested, 'json')).toThrow(/At least one requirement required/);
  });

  it('reports zero counts and fails when requirements.json is missing (no fallback counts)', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'refactorsense-smoke-missing-req-'));
    try {
      const scenario: DomainScenario = {
        name: 'Missing requirements',
        domain: 'E-commerce',
        language: 'java',
        variant: 'correct',
        workspaceRoot: tmp,
        sourceFile: 'test/fixtures/smoke-test/ecommerce/ProductCatalogCorrect.java',
        catalogueOrigin: 'test temp dir',
        expectedModuleId: 'ProductCatalog',
        expectedPassed: 2,
        expectedFailed: 0,
        expectedUnverified: 3,
        expectedGateAllowed: true,
        description: 'Must fail with zero counts when no requirements exist',
      };
      const result = await runSmokeScenario(scenario);
      expect(result.status).toBe('FAIL');
      expect(result.loadedRequirements).toBe(0);
      expect(result.loadedCases).toBe(0);
      expect(result.passed).toBe(0);
      expect(result.failed).toBe(0);
      expect(result.unverified).toBe(0);
      expect(result.totalCases).toBe(0);
      expect(result.gateAllowed).toBe(false);
      expect(result.errors.some(e => e.includes('ENOENT'))).toBe(true);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('reports zero validation counts and fails when cases.json is missing', async () => {
    const tmp = mkdtempSync(join(tmpdir(), 'refactorsense-smoke-missing-cases-'));
    try {
      const project: ProjectRequirements = {
        name: 'Cases Missing',
        description: 'desc',
        problemStatement: 'prob',
        actors: [],
        modules: [{ id: 'ProductCatalog', name: 'Product Catalog Management', description: 'desc' }],
        requirements: [{ id: 'R1', moduleId: 'ProductCatalog', kind: 'precondition', text: 'Price must be non-negative' }],
      };
      await saveRequirements(tmp, project);

      const scenario: DomainScenario = {
        name: 'Missing cases',
        domain: 'E-commerce',
        language: 'java',
        variant: 'correct',
        workspaceRoot: tmp,
        sourceFile: 'test/fixtures/smoke-test/ecommerce/ProductCatalogCorrect.java',
        catalogueOrigin: 'test temp dir',
        expectedModuleId: 'ProductCatalog',
        expectedPassed: 1,
        expectedFailed: 0,
        expectedUnverified: 0,
        expectedGateAllowed: false,
        description: 'Must fail with zero findings when cases.json is missing',
      };
      const result = await runSmokeScenario(scenario);
      expect(result.status).toBe('FAIL');
      expect(result.loadedRequirements).toBe(1);
      expect(result.loadedCases).toBe(0);
      expect(result.totalCases).toBe(0);
      expect(result.gateAllowed).toBe(false);
      expect(result.errors.some(e => e.includes('ENOENT'))).toBe(true);
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('passes all requirement parse checks and gate checks', () => {
    const parseChecks = verifyRequirementParsing();
    expect(parseChecks.every(c => c.status === 'PASS')).toBe(true);
    const gateChecks = verifyGateBehavior();
    expect(gateChecks.every(c => c.status === 'PASS')).toBe(true);
  });

  it('matches exact expected static evidence across all 19 smoke scenarios', async () => {
    for (const scenario of SMOKE_SCENARIOS) {
      const result = await runSmokeScenario(scenario);
      expect(result.status, `${scenario.name}: ${result.errors.join('; ')}`).toBe('PASS');
    }
  });

  it('handles identifier-vs-identifier comparisons and reversed numeric operands accurately', async () => {
    const javaTree = await parseJava(`
      public class StockOps {
        public void issue(int currentStock, int transactionQuantity) {
          if (currentStock < transactionQuantity) {
            throw new IllegalArgumentException("insufficient");
          }
        }
      }
    `);
    const javaReversed = await parseJava(`
      public class Bounds {
        public void check(int quantity) {
          if (0 >= quantity) {
            throw new IllegalArgumentException("must be positive");
          }
        }
      }
    `);
    try {
      const req1: Requirement[] = [
        { id: 'R1', moduleId: 'M1', kind: 'precondition', text: 'Current stock must cover quantity' },
      ];
      const case1: StaticCase[] = [
        { id: 'C1', requirementId: 'R1', moduleId: 'M1', title: 'stock >= qty', condition: 'currentStock >= transactionQuantity', expectedEvidence: 'guard', status: 'unverified', supportedValidation: true },
      ];
      expect(evaluateCandidates(case1, javaTree.rootNode, req1)[0].status).toBe('passed');

      const req2: Requirement[] = [
        { id: 'R2', moduleId: 'M1', kind: 'precondition', text: 'Quantity must be positive' },
      ];
      const case2: StaticCase[] = [
        { id: 'C2', requirementId: 'R2', moduleId: 'M1', title: 'qty > 0', condition: 'quantity > 0', expectedEvidence: 'guard', status: 'unverified', supportedValidation: true },
      ];
      // 0 >= quantity reverses to quantity <= 0 (inverse of quantity > 0 -> passed)
      expect(evaluateCandidates(case2, javaReversed.rootNode, req2)[0].status).toBe('passed');
    } finally {
      javaTree.delete();
      javaReversed.delete();
    }
  });

  it('does not allow patternRegistry to bypass positiveRejectionCondition or pick unrelated Java methods', async () => {
    const pyTree = await parsePython(`
def check(amount):
    if amount > 0:
        raise ValueError("reject positive")
`);
    const javaMulti = await parseJava(`
      public class Multi {
        private int count = 0;
        public void unrelated() {
          System.out.println("no field reference");
        }
        public void bumpA() {
          if (this.count >= 10) {
            throw new IllegalStateException("limit");
          }
          this.count++;
        }
        public void bumpB() {
          this.count++;
        }
      }
    `);
    try {
      const req: Requirement[] = [
        { id: 'R1', moduleId: 'M1', kind: 'precondition', text: 'Reject request if the amount is greater than zero.' },
      ];
      const contradictingCase: StaticCase[] = [
        { id: 'C1', requirementId: 'R1', moduleId: 'M1', title: 'Wrong polarity', condition: 'amount > 0', expectedEvidence: 'guard', status: 'unverified', supportedValidation: true },
      ];
      const f = evaluateCandidates(contradictingCase, pyTree.rootNode, req)[0];
      expect(f.status).toBe('unverified');
      expect(f.message).toContain('contradicts explicit rejection boundary');

      const javaReq: Requirement[] = [
        { id: 'R2', moduleId: 'M1', kind: 'constraint', text: 'Count must stay below 10' },
      ];
      const javaCase: StaticCase[] = [
        { id: 'C2', requirementId: 'R2', moduleId: 'M1', title: 'count < 10', condition: 'count < 10', expectedEvidence: 'guard', status: 'unverified', supportedValidation: true },
      ];
      // Two methods (bumpA and bumpB) reference field count -> ambiguous, must stay unverified
      expect(evaluateCandidates(javaCase, javaMulti.rootNode, javaReq)[0].status).toBe('unverified');
    } finally {
      pyTree.delete();
      javaMulti.delete();
    }
  });

  it('exits with code 0 via CLI when all scenarios pass', () => {
    const out = execFileSync(process.execPath, ['--import', 'tsx', resolve(REPO_ROOT, 'src/cli/smoke-test.ts')], {
      cwd: REPO_ROOT,
      encoding: 'utf-8',
    });
    expect(out).toContain('SMOKE TEST PASSED');
  });
});
