/**
 * CLI Smoke Test - End-to-End Validation Across All Domains and Languages
 *
 * Uses production modules directly:
 * - src/requirements/parser.ts (parseRequirements)
 * - src/requirements/repository.ts (loadRequirements)
 * - src/cases/repository.ts (loadCases)
 * - src/validation/workspace.ts (validateWorkspace)
 * - src/gate/gate.ts (runGate)
 *
 * Covers Hospital, Inventory, and E-commerce in both Java and Python,
 * with correct, incorrect, and partial implementations.
 * Exits with code 1 whenever any check or scenario fails.
 */

import * as fs from 'fs';
import * as path from 'path';
import { parseRequirements } from '../requirements/parser';
import { loadRequirements } from '../requirements/repository';
import { loadCases } from '../cases/repository';
import { validateWorkspace } from '../validation/workspace';
import { runGate, type Finding } from '../gate/gate';

// ============================================================================
// TYPES
// ============================================================================

export type DomainName = 'Hospital' | 'Inventory' | 'E-commerce';
export type VariantName = 'correct' | 'incorrect' | 'partial';

export interface DomainScenario {
  name: string;
  domain: DomainName;
  language: 'java' | 'python';
  variant: VariantName;
  /** Workspace root containing .refactorsense/{requirements,cases}.json */
  workspaceRoot: string;
  /** Source file path (resolved relative to repo root) */
  sourceFile: string;
  /** Explicitly identify whether cases.json is a saved catalogue or explicit fixture */
  catalogueOrigin: string;
  expectedModuleId: string;
  expectedPassed: number;
  expectedFailed: number;
  expectedUnverified: number;
  expectedGateAllowed: boolean;
  description: string;
}

export interface ScenarioResult {
  scenario: string;
  domain: DomainName;
  language: 'java' | 'python';
  variant: VariantName;
  loadedRequirements: number;
  loadedCases: number;
  requirementsName: string;
  requirementsHash: string;
  matchedModuleId?: string;
  sourceFile: string;
  totalCases: number;
  passed: number;
  failed: number;
  unverified: number;
  distinctPassed: number;
  gateAllowed: boolean;
  expectedGateAllowed: boolean;
  status: 'PASS' | 'FAIL';
  errors: string[];
}

export interface CheckResult {
  name: string;
  status: 'PASS' | 'FAIL';
  detail: string;
}

const REPO_ROOT = path.resolve(__dirname, '../..');
const HOSPITAL_ROOT = path.resolve(REPO_ROOT, 'test/fixtures/batch1-hospital');
const INVENTORY_ROOT = path.resolve(REPO_ROOT, 'test/fixtures/batch-inventory');
const ECOMMERCE_ROOT = path.resolve(REPO_ROOT, 'test/fixtures/batch-ecommerce');

// ============================================================================
// REQUIREMENT SAMPLE PARSE CHECKS
// ============================================================================

export const SAMPLE_REQUIREMENT_FILES: Array<{ file: string; format: 'json' | 'md'; expectedModules: number; expectedRequirements: number }> = [
  { file: 'samples/requirements/hospital.json', format: 'json', expectedModules: 4, expectedRequirements: 12 },
  { file: 'samples/requirements/hospital.md', format: 'md', expectedModules: 4, expectedRequirements: 12 },
  { file: 'samples/requirements/inventory.json', format: 'json', expectedModules: 6, expectedRequirements: 24 },
  { file: 'samples/requirements/ecommerce.json', format: 'json', expectedModules: 4, expectedRequirements: 20 },
];

// ============================================================================
// SMOKE TEST SCENARIOS (3 domains x 2 languages x 3 variants = 18 scenarios)
// ============================================================================

export const SMOKE_SCENARIOS: DomainScenario[] = [
  // ---- Hospital (Python) ----
  {
    name: 'Hospital (Python) - correct',
    domain: 'Hospital',
    language: 'python',
    variant: 'correct',
    workspaceRoot: HOSPITAL_ROOT,
    sourceFile: 'test/fixtures/batch1-hospital/patient_admission.py',
    catalogueOrigin: 'saved fixture catalogue (batch1-hospital/.refactorsense)',
    expectedModuleId: 'MOD-ADMISSION',
    expectedPassed: 6,
    expectedFailed: 0,
    expectedUnverified: 0,
    expectedGateAllowed: true,
    description: 'Patient admission implementing all 6 required checks and updates',
  },
  {
    name: 'Hospital (Python) - incorrect',
    domain: 'Hospital',
    language: 'python',
    variant: 'incorrect',
    workspaceRoot: HOSPITAL_ROOT,
    sourceFile: 'test/fixtures/smoke-test/hospital/patient_admission_bad.py',
    catalogueOrigin: 'saved fixture catalogue (batch1-hospital/.refactorsense)',
    expectedModuleId: 'MOD-ADMISSION',
    expectedPassed: 0,
    expectedFailed: 3,
    expectedUnverified: 3,
    expectedGateAllowed: false,
    description: 'Patient admission with reversed age, bed capacity, and duplicate guards',
  },
  {
    name: 'Hospital (Python) - partial',
    domain: 'Hospital',
    language: 'python',
    variant: 'partial',
    workspaceRoot: HOSPITAL_ROOT,
    sourceFile: 'test/fixtures/smoke-test/hospital/patient_admission_partial.py',
    catalogueOrigin: 'saved fixture catalogue (batch1-hospital/.refactorsense)',
    expectedModuleId: 'MOD-ADMISSION',
    expectedPassed: 1,
    expectedFailed: 0,
    expectedUnverified: 5,
    expectedGateAllowed: false,
    description: 'Patient admission validating only patient_id (gate must block)',
  },

  // ---- Hospital (Java) ----
  {
    name: 'Hospital (Java) - correct',
    domain: 'Hospital',
    language: 'java',
    variant: 'correct',
    workspaceRoot: HOSPITAL_ROOT,
    sourceFile: 'test/fixtures/smoke-test/hospital/HospitalBillingGood.java',
    catalogueOrigin: 'saved fixture catalogue (batch1-hospital/.refactorsense)',
    expectedModuleId: 'MOD-BILLING',
    expectedPassed: 3,
    expectedFailed: 0,
    expectedUnverified: 3,
    expectedGateAllowed: true,
    description: 'Hospital billing with valid scalar entry guards (3 passed, 3 unverified)',
  },
  {
    name: 'Hospital (Java) - incorrect',
    domain: 'Hospital',
    language: 'java',
    variant: 'incorrect',
    workspaceRoot: HOSPITAL_ROOT,
    sourceFile: 'test/fixtures/smoke-test/hospital/HospitalBillingBad.java',
    catalogueOrigin: 'saved fixture catalogue (batch1-hospital/.refactorsense)',
    expectedModuleId: 'MOD-BILLING',
    expectedPassed: 0,
    expectedFailed: 3,
    expectedUnverified: 3,
    expectedGateAllowed: false,
    description: 'Hospital billing with reversed scalar guards (0 passed, 3 failed, 3 unverified)',
  },
  {
    name: 'Hospital (Java) - partial',
    domain: 'Hospital',
    language: 'java',
    variant: 'partial',
    workspaceRoot: HOSPITAL_ROOT,
    sourceFile: 'test/fixtures/smoke-test/hospital/HospitalBillingPartial.java',
    catalogueOrigin: 'saved fixture catalogue (batch1-hospital/.refactorsense)',
    expectedModuleId: 'MOD-BILLING',
    expectedPassed: 1,
    expectedFailed: 0,
    expectedUnverified: 5,
    expectedGateAllowed: false,
    description: 'Hospital billing validating only billableDays (gate must block)',
  },

  // ---- Inventory (Python) ----
  {
    name: 'Inventory (Python) - correct',
    domain: 'Inventory',
    language: 'python',
    variant: 'correct',
    workspaceRoot: INVENTORY_ROOT,
    sourceFile: 'test/fixtures/batch-inventory/good/stock_management.py',
    catalogueOrigin: 'saved fixture catalogue (batch-inventory/.refactorsense)',
    expectedModuleId: 'MOD-STOCK',
    expectedPassed: 6,
    expectedFailed: 0,
    expectedUnverified: 0,
    expectedGateAllowed: true,
    description: 'Stock management passing all 6 requirements',
  },
  {
    name: 'Inventory (Python) - incorrect',
    domain: 'Inventory',
    language: 'python',
    variant: 'incorrect',
    workspaceRoot: INVENTORY_ROOT,
    sourceFile: 'test/fixtures/batch-inventory/bad/stock_management.py',
    catalogueOrigin: 'saved fixture catalogue (batch-inventory/.refactorsense)',
    expectedModuleId: 'MOD-STOCK',
    expectedPassed: 4,
    expectedFailed: 2,
    expectedUnverified: 0,
    expectedGateAllowed: true,
    description: 'Stock management with 2 intentional defects and 4 passing rules',
  },
  {
    name: 'Inventory (Python) - partial',
    domain: 'Inventory',
    language: 'python',
    variant: 'partial',
    workspaceRoot: INVENTORY_ROOT,
    sourceFile: 'test/fixtures/smoke-test/inventory/stock_management_partial.py',
    catalogueOrigin: 'saved fixture catalogue (batch-inventory/.refactorsense)',
    expectedModuleId: 'MOD-STOCK',
    expectedPassed: 1,
    expectedFailed: 0,
    expectedUnverified: 5,
    expectedGateAllowed: false,
    description: 'Stock management validating only transaction_quantity (gate must block)',
  },

  // ---- Inventory (Java) ----
  {
    name: 'Inventory (Java) - correct',
    domain: 'Inventory',
    language: 'java',
    variant: 'correct',
    workspaceRoot: INVENTORY_ROOT,
    sourceFile: 'test/fixtures/smoke-test/inventory/StockManagementGood.java',
    catalogueOrigin: 'saved fixture catalogue (batch-inventory/.refactorsense)',
    expectedModuleId: 'MOD-STOCK',
    expectedPassed: 2,
    expectedFailed: 0,
    expectedUnverified: 4,
    expectedGateAllowed: true,
    description: 'Stock management with valid quantity and stock comparison guards',
  },
  {
    name: 'Inventory (Java) - incorrect',
    domain: 'Inventory',
    language: 'java',
    variant: 'incorrect',
    workspaceRoot: INVENTORY_ROOT,
    sourceFile: 'test/fixtures/smoke-test/inventory/StockManagementBad.java',
    catalogueOrigin: 'saved fixture catalogue (batch-inventory/.refactorsense)',
    expectedModuleId: 'MOD-STOCK',
    expectedPassed: 0,
    expectedFailed: 2,
    expectedUnverified: 4,
    expectedGateAllowed: false,
    description: 'Stock management with reversed quantity and stock comparison guards',
  },
  {
    name: 'Inventory (Java) - partial',
    domain: 'Inventory',
    language: 'java',
    variant: 'partial',
    workspaceRoot: INVENTORY_ROOT,
    sourceFile: 'test/fixtures/smoke-test/inventory/StockManagementPartial.java',
    catalogueOrigin: 'saved fixture catalogue (batch-inventory/.refactorsense)',
    expectedModuleId: 'MOD-STOCK',
    expectedPassed: 1,
    expectedFailed: 0,
    expectedUnverified: 5,
    expectedGateAllowed: false,
    description: 'Stock management validating only transactionQuantity (gate must block)',
  },

  // ---- E-commerce (Java) ----
  {
    name: 'E-commerce (Java) - correct',
    domain: 'E-commerce',
    language: 'java',
    variant: 'correct',
    workspaceRoot: ECOMMERCE_ROOT,
    sourceFile: 'test/fixtures/smoke-test/ecommerce/ProductCatalogCorrect.java',
    catalogueOrigin: 'explicit fixture case catalogue (batch-ecommerce/.refactorsense)',
    expectedModuleId: 'ProductCatalog',
    expectedPassed: 2,
    expectedFailed: 0,
    expectedUnverified: 3,
    expectedGateAllowed: true,
    description: 'Single-class ProductCatalog (price & stock verified; compound/category unverified)',
  },
  {
    name: 'E-commerce (Java) - incorrect',
    domain: 'E-commerce',
    language: 'java',
    variant: 'incorrect',
    workspaceRoot: ECOMMERCE_ROOT,
    sourceFile: 'test/fixtures/smoke-test/ecommerce/ProductCatalogIncorrect.java',
    catalogueOrigin: 'explicit fixture case catalogue (batch-ecommerce/.refactorsense)',
    expectedModuleId: 'ProductCatalog',
    expectedPassed: 0,
    expectedFailed: 2,
    expectedUnverified: 3,
    expectedGateAllowed: false,
    description: 'ProductCatalog with reversed price and stock boundary guards',
  },
  {
    name: 'E-commerce (Java) - partial',
    domain: 'E-commerce',
    language: 'java',
    variant: 'partial',
    workspaceRoot: ECOMMERCE_ROOT,
    sourceFile: 'test/fixtures/smoke-test/ecommerce/ProductCatalogPartial.java',
    catalogueOrigin: 'explicit fixture case catalogue (batch-ecommerce/.refactorsense)',
    expectedModuleId: 'ProductCatalog',
    expectedPassed: 1,
    expectedFailed: 0,
    expectedUnverified: 4,
    expectedGateAllowed: false,
    description: 'Single-class ProductCatalog validating only stock (gate must block)',
  },
  {
    name: 'E-commerce (Java) - nested-class ambiguity (known limitation)',
    domain: 'E-commerce',
    language: 'java',
    variant: 'partial',
    workspaceRoot: ECOMMERCE_ROOT,
    sourceFile: 'test/fixtures/batch-ecommerce/ProductCatalog-good.java',
    catalogueOrigin: 'explicit fixture case catalogue (batch-ecommerce/.refactorsense)',
    expectedModuleId: 'ProductCatalog',
    expectedPassed: 0,
    expectedFailed: 0,
    expectedUnverified: 5,
    expectedGateAllowed: false,
    description: 'Unchanged multi-class ProductCatalog-good.java stays unverified due to nested Product constructor/setter parameter collision',
  },

  // ---- E-commerce (Python) ----
  {
    name: 'E-commerce (Python) - correct',
    domain: 'E-commerce',
    language: 'python',
    variant: 'correct',
    workspaceRoot: ECOMMERCE_ROOT,
    sourceFile: 'test/fixtures/smoke-test/ecommerce/product_catalog_good.py',
    catalogueOrigin: 'explicit fixture case catalogue (batch-ecommerce/.refactorsense)',
    expectedModuleId: 'ProductCatalog',
    expectedPassed: 4,
    expectedFailed: 0,
    expectedUnverified: 1,
    expectedGateAllowed: true,
    description: 'ProductCatalog in Python passing 4 checks; category remains unverified',
  },
  {
    name: 'E-commerce (Python) - incorrect',
    domain: 'E-commerce',
    language: 'python',
    variant: 'incorrect',
    workspaceRoot: ECOMMERCE_ROOT,
    sourceFile: 'test/fixtures/smoke-test/ecommerce/product_catalog_bad.py',
    catalogueOrigin: 'explicit fixture case catalogue (batch-ecommerce/.refactorsense)',
    expectedModuleId: 'ProductCatalog',
    expectedPassed: 0,
    expectedFailed: 2,
    expectedUnverified: 3,
    expectedGateAllowed: false,
    description: 'ProductCatalog in Python with reversed price and stock guards',
  },
  {
    name: 'E-commerce (Python) - partial',
    domain: 'E-commerce',
    language: 'python',
    variant: 'partial',
    workspaceRoot: ECOMMERCE_ROOT,
    sourceFile: 'test/fixtures/smoke-test/ecommerce/product_catalog_partial.py',
    catalogueOrigin: 'explicit fixture case catalogue (batch-ecommerce/.refactorsense)',
    expectedModuleId: 'ProductCatalog',
    expectedPassed: 1,
    expectedFailed: 0,
    expectedUnverified: 4,
    expectedGateAllowed: false,
    description: 'ProductCatalog in Python validating only stock (gate must block)',
  },
];

// ============================================================================
// CHECK RUNNERS
// ============================================================================

export function verifyRequirementParsing(): CheckResult[] {
  const results: CheckResult[] = [];
  for (const sample of SAMPLE_REQUIREMENT_FILES) {
    const fullPath = path.resolve(REPO_ROOT, sample.file);
    try {
      const text = fs.readFileSync(fullPath, 'utf-8');
      const project = parseRequirements(text, sample.format);
      const ok =
        project.modules.length === sample.expectedModules &&
        project.requirements.length === sample.expectedRequirements;
      results.push({
        name: `parseRequirements(${sample.file})`,
        status: ok ? 'PASS' : 'FAIL',
        detail: `${project.name}: ${project.modules.length} modules, ${project.requirements.length} requirements`,
      });
    } catch (err) {
      results.push({
        name: `parseRequirements(${sample.file})`,
        status: 'FAIL',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return results;
}

export function verifyGateBehavior(): CheckResult[] {
  const mk = (ruleId: string, status: 'passed' | 'failed' | 'unverified'): Finding => ({
    ruleId,
    line: 1,
    column: 0,
    status,
    sourceVersion: 1,
    message: `${ruleId}: ${status}`,
  });

  const cases: Array<{ name: string; findings: Finding[]; minPass: number; parseError?: { line: number; message: string }; expectedAllowed: boolean; expectedPassed: number }> = [
    { name: 'allows 2 distinct passed cases', findings: [mk('C1', 'passed'), mk('C2', 'passed'), mk('C3', 'failed')], minPass: 2, expectedAllowed: true, expectedPassed: 2 },
    { name: 'blocks 1 passed case', findings: [mk('C1', 'passed'), mk('C2', 'unverified')], minPass: 2, expectedAllowed: false, expectedPassed: 1 },
    { name: 'blocks 2 duplicate ruleId passes', findings: [mk('C1', 'passed'), mk('C1', 'passed')], minPass: 2, expectedAllowed: false, expectedPassed: 1 },
    { name: 'blocks 0 passed cases', findings: [mk('C1', 'failed'), mk('C2', 'unverified')], minPass: 2, expectedAllowed: false, expectedPassed: 0 },
    { name: 'blocks parse error even with 2 passes', findings: [mk('C1', 'passed'), mk('C2', 'passed')], minPass: 2, parseError: { line: 1, message: 'Syntax error' }, expectedAllowed: false, expectedPassed: 0 },
    { name: 'enforces floor of 2 even when minPass=1', findings: [mk('C1', 'passed')], minPass: 1, expectedAllowed: false, expectedPassed: 1 },
  ];

  return cases.map(tc => {
    const g = runGate(tc.findings, tc.minPass, tc.parseError);
    const ok = g.allowed === tc.expectedAllowed && g.passedCount === tc.expectedPassed;
    return {
      name: `runGate: ${tc.name}`,
      status: ok ? 'PASS' : 'FAIL',
      detail: `allowed=${g.allowed} (expected ${tc.expectedAllowed}), passedCount=${g.passedCount} (expected ${tc.expectedPassed})`,
    };
  });
}

export async function runSmokeScenario(scenario: DomainScenario): Promise<ScenarioResult> {
  const errors: string[] = [];
  let loadedRequirements = 0;
  let loadedCases = 0;
  let requirementsName = '';
  let requirementsHash = '';

  const fail = (): ScenarioResult => ({
    scenario: scenario.name,
    domain: scenario.domain,
    language: scenario.language,
    variant: scenario.variant,
    loadedRequirements,
    loadedCases,
    requirementsName,
    requirementsHash,
    sourceFile: scenario.sourceFile,
    totalCases: 0,
    passed: 0,
    failed: 0,
    unverified: 0,
    distinctPassed: 0,
    gateAllowed: false,
    expectedGateAllowed: scenario.expectedGateAllowed,
    status: 'FAIL',
    errors,
  });

  try {
    // 1. Load requirements and cases through production repositories
    const project = await loadRequirements(scenario.workspaceRoot);
    loadedRequirements = project.requirements.length;
    requirementsName = project.name;
    if (loadedRequirements === 0) {
      errors.push('No requirements loaded from repository');
      return fail();
    }

    const catalogue = await loadCases(scenario.workspaceRoot, project);
    loadedCases = catalogue.cases.length;
    requirementsHash = catalogue.requirementsHash;
    if (loadedCases === 0) {
      errors.push('No cases loaded from repository');
      return fail();
    }

    // 2. Read source file
    const sourceFilePath = path.resolve(REPO_ROOT, scenario.sourceFile);
    if (!fs.existsSync(sourceFilePath)) {
      errors.push(`Source file not found: ${sourceFilePath}`);
      return fail();
    }
    const sourceCode = fs.readFileSync(sourceFilePath, 'utf-8');
    if (!sourceCode.trim()) {
      errors.push('Source file is empty');
      return fail();
    }

    // 3. Run production workspace validator
    const result = await validateWorkspace(scenario.workspaceRoot, sourceCode, scenario.language);
    if (!result || !Array.isArray(result.findings)) {
      errors.push('validateWorkspace returned no findings array');
      return fail();
    }

    const passed = result.findings.filter(f => f.status === 'passed').length;
    const failed = result.findings.filter(f => f.status === 'failed').length;
    const unverified = result.findings.filter(f => f.status === 'unverified').length;
    const totalCases = result.findings.length;

    // 4. Evaluate production gate
    const gate = runGate(result.findings, 2);

    // 5. Verify exact expected outcomes (no vacuous thresholds or fallbacks)
    if (result.context.ambiguous) {
      errors.push('Module context was ambiguous');
    }
    if (result.context.matchedModuleId !== scenario.expectedModuleId) {
      errors.push(`Expected module ${scenario.expectedModuleId}, got ${result.context.matchedModuleId ?? 'none'}`);
    }
    if (passed !== scenario.expectedPassed) {
      errors.push(`Expected ${scenario.expectedPassed} passed, got ${passed}`);
    }
    if (failed !== scenario.expectedFailed) {
      errors.push(`Expected ${scenario.expectedFailed} failed, got ${failed}`);
    }
    if (unverified !== scenario.expectedUnverified) {
      errors.push(`Expected ${scenario.expectedUnverified} unverified, got ${unverified}`);
    }
    if (gate.allowed !== scenario.expectedGateAllowed) {
      errors.push(`Expected gate allowed=${scenario.expectedGateAllowed}, got ${gate.allowed}`);
    }

    return {
      scenario: scenario.name,
      domain: scenario.domain,
      language: scenario.language,
      variant: scenario.variant,
      loadedRequirements,
      loadedCases,
      requirementsName,
      requirementsHash,
      matchedModuleId: result.context.matchedModuleId,
      sourceFile: scenario.sourceFile,
      totalCases,
      passed,
      failed,
      unverified,
      distinctPassed: gate.passedCount,
      gateAllowed: gate.allowed,
      expectedGateAllowed: scenario.expectedGateAllowed,
      status: errors.length === 0 ? 'PASS' : 'FAIL',
      errors,
    };
  } catch (err) {
    errors.push(`Exception: ${err instanceof Error ? err.message : String(err)}`);
    return fail();
  }
}

export async function runAllSmokeScenarios(
  scenarios: DomainScenario[] = SMOKE_SCENARIOS
): Promise<{
  parseChecks: CheckResult[];
  gateChecks: CheckResult[];
  scenarioResults: ScenarioResult[];
  allPassed: boolean;
}> {
  const parseChecks = verifyRequirementParsing();
  const gateChecks = verifyGateBehavior();
  const scenarioResults: ScenarioResult[] = [];
  for (const scenario of scenarios) {
    scenarioResults.push(await runSmokeScenario(scenario));
  }
  const allPassed =
    parseChecks.every(c => c.status === 'PASS') &&
    gateChecks.every(c => c.status === 'PASS') &&
    scenarioResults.every(r => r.status === 'PASS');
  return { parseChecks, gateChecks, scenarioResults, allPassed };
}

// ============================================================================
// CLI ENTRYPOINT
// ============================================================================

async function main(): Promise<void> {
  console.log('='.repeat(80));
  console.log('RefactorSense CLI Smoke Test');
  console.log('='.repeat(80));
  console.log();

  const { parseChecks, gateChecks, scenarioResults, allPassed } = await runAllSmokeScenarios();

  console.log('--- Requirement Sample Parsing Checks ---');
  for (const check of parseChecks) {
    console.log(`  [${check.status}] ${check.name}: ${check.detail}`);
  }
  console.log();

  console.log('--- Execution Gate Checks (runGate) ---');
  for (const check of gateChecks) {
    console.log(`  [${check.status}] ${check.name}: ${check.detail}`);
  }
  console.log();

  console.log('--- Domain & Language Validation Scenarios ---');
  for (let i = 0; i < scenarioResults.length; i++) {
    const r = scenarioResults[i];
    const s = SMOKE_SCENARIOS[i];
    console.log(`[${i + 1}/${scenarioResults.length}] ${r.scenario}`);
    console.log(`  Description: ${s.description}`);
    console.log(`  Catalogue:   ${r.requirementsName} (${r.loadedRequirements} reqs, ${r.loadedCases} cases) | ${s.catalogueOrigin}`);
    console.log(`  Hash:        ${r.requirementsHash || 'n/a'}`);
    console.log(`  Source:      ${r.sourceFile}`);
    console.log(`  Module:      ${r.matchedModuleId ?? 'none'}`);
    console.log(`  Cases:       ${r.passed} passed | ${r.failed} failed | ${r.unverified} unverified (${r.totalCases} total)`);
    console.log(`  Gate:        ${r.gateAllowed ? 'ALLOW' : 'BLOCK'} (${r.distinctPassed} distinct passed, expected ${r.expectedGateAllowed ? 'ALLOW' : 'BLOCK'})`);
    console.log(`  Result:      ${r.status}`);
    if (r.errors.length > 0) {
      for (const err of r.errors) {
        console.log(`    - ERROR: ${err}`);
      }
    }
    console.log();
  }

  const scenariosPassed = scenarioResults.filter(r => r.status === 'PASS').length;
  const scenariosFailed = scenarioResults.filter(r => r.status === 'FAIL').length;
  const parsePassed = parseChecks.filter(c => c.status === 'PASS').length;
  const parseFailed = parseChecks.filter(c => c.status === 'FAIL').length;
  const gatePassed = gateChecks.filter(c => c.status === 'PASS').length;
  const gateFailed = gateChecks.filter(c => c.status === 'FAIL').length;
  const totalPassed = scenarioResults.reduce((acc, r) => acc + r.passed, 0);
  const totalFailed = scenarioResults.reduce((acc, r) => acc + r.failed, 0);
  const totalUnverified = scenarioResults.reduce((acc, r) => acc + r.unverified, 0);
  const totalFindings = scenarioResults.reduce((acc, r) => acc + r.totalCases, 0);

  console.log('='.repeat(80));
  console.log('Summary');
  console.log('='.repeat(80));
  console.log(`Parse checks: ${parsePassed} passed | ${parseFailed} failed`);
  console.log(`Gate checks:  ${gatePassed} passed | ${gateFailed} failed`);
  console.log(`Scenarios:    ${scenariosPassed} passed | ${scenariosFailed} failed`);
  console.log(`Findings:     ${totalPassed} passed | ${totalFailed} failed | ${totalUnverified} unverified (${totalFindings} total)`);
  console.log();
  console.log(
    allPassed
      ? 'SMOKE TEST PASSED - All checks and scenarios matched expected static evidence'
      : `SMOKE TEST FAILED - ${parseFailed + gateFailed + scenariosFailed} check(s)/scenario(s) failed`
  );
  console.log('='.repeat(80));

  process.exit(allPassed ? 0 : 1);
}

const isDirectRun =
  typeof require !== 'undefined' &&
  typeof module !== 'undefined' &&
  require.main === module;

if (isDirectRun) {
  main().catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
}
