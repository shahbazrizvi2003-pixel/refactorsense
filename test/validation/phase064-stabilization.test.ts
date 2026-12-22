import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

vi.mock('vscode', () => ({}));
import {
  generateCases,
  validateCasesWithCoverage,
  validateSemantics,
  type StaticCase,
} from '../../src/ai/generator';
import { determineGateStatus } from '../../src/monitoring/service';
import { formatValidationForDisplay } from '../../src/ui/sidebar-data';
import { evaluateCandidates } from '../../src/validation/evidence';
import { parseJava } from '../../src/parser/java-parser';
import type { ProjectRequirements } from '../../src/requirements/types';
import type { ValidationResult } from '../../src/validation/workspace';
import type { Finding } from '../../src/gate/gate';

const REPO_ROOT = resolve(__dirname, '../..');

describe('Phase 06.4 Stabilization Regressions', () => {
  describe('1. Semantic validation improvements', () => {
    const project: ProjectRequirements = {
      name: 'Test System',
      description: 'desc',
      problemStatement: 'prob',
      actors: [],
      modules: [{ id: 'MOD-01', name: 'Core', description: 'Core' }],
      requirements: [
        { id: 'R-GT0', moduleId: 'MOD-01', kind: 'businessRule', text: 'Copy count must be greater than zero' },
        { id: 'R-MIN5', moduleId: 'MOD-01', kind: 'businessRule', text: 'Member age must be at least 5 years' },
        { id: 'R-MAX5', moduleId: 'MOD-01', kind: 'businessRule', text: 'Active loan count must not exceed the member borrowing limit of 5 books' },
        { id: 'R-POST', moduleId: 'MOD-01', kind: 'postcondition', text: 'Successful checkout decreases available copies by 1 and creates one active loan record' },
        { id: 'R-UC', moduleId: 'MOD-01', kind: 'useCase', text: 'Register a new library member account and assign a borrowing tier' },
        { id: 'R-HOLD', moduleId: 'MOD-01', kind: 'useCase', text: 'Place a reservation hold on a book title that currently has no available copies' },
        { id: 'R-CAP', moduleId: 'MOD-01', kind: 'businessRule', text: 'Queue capacity must not exceed 10 pending reservations per book title' },
      ],
    };

    it('detects identifier-on-left numeric boundary errors (x >= 0 for > 0, x > 5 for >= 5, x < 5 for <= 5)', () => {
      const report = validateCasesWithCoverage(
        {
          cases: [
            {
              requirementId: 'R-GT0',
              title: 'Copy count positive',
              condition: 'copyCount >= 0',
              expectedEvidence: 'Entry guard rejects non-positive copy count',
              validationType: 'numeric_guard',
              supportedValidation: true,
            },
            {
              requirementId: 'R-MIN5',
              title: 'Minimum age 5',
              condition: 'age > 5',
              expectedEvidence: 'Entry guard rejects underage member',
              validationType: 'numeric_guard',
              supportedValidation: true,
            },
            {
              requirementId: 'R-MAX5',
              title: 'Borrowing limit 5',
              condition: 'activeLoanCount < 5',
              expectedEvidence: 'Entry guard rejects exceeding borrowing limit',
              validationType: 'numeric_guard',
              supportedValidation: true,
            },
          ],
        },
        project
      );

      expect(report.cases.every(c => c.supportedValidation === false)).toBe(true);
    });

    it('distinguishes postconditions from preconditions and marks supported postconditions/useCases unverified', () => {
      const report = validateCasesWithCoverage(
        {
          cases: [
            {
              requirementId: 'R-POST',
              title: 'Checkout decreases copies by 1',
              condition: 'availableCopies >= 1',
              expectedEvidence: 'Available copies decreased by 1',
              validationType: 'numeric_guard',
              supportedValidation: true,
            },
            {
              requirementId: 'R-UC',
              title: 'Assign borrowing tier',
              condition: 'borrowingTier >= 1',
              expectedEvidence: 'Entry guard rejects tier below 1',
              validationType: 'numeric_guard',
              supportedValidation: true,
            },
          ],
        },
        project
      );

      expect(report.cases[0].supportedValidation).toBe(false);
      expect(report.cases[1].supportedValidation).toBe(false);
    });

    it('flags requirement identity mismatch when candidate describes a different requirement', () => {
      const candidate: StaticCase = {
        id: 'CASE-1',
        requirementId: 'R-HOLD',
        moduleId: 'MOD-01',
        title: 'Queue capacity must not exceed 10 pending reservations per book title',
        condition: 'queueSize <= 10',
        expectedEvidence: 'queueSize increases by 1 and does not exceed 10',
        status: 'unverified',
        validationType: 'numeric_guard',
        supportedValidation: true,
      };
      const req = project.requirements.find(r => r.id === 'R-HOLD')!;
      const issues = validateSemantics(candidate, req, project.requirements);
      expect(issues.some(i => i.type === 'requirement_identity' && i.severity === 'error')).toBe(true);
    });

    it('does not emit incorrect_polarity warning on explicitly unsupported cases', () => {
      const candidate: StaticCase = {
        id: 'CASE-1',
        requirementId: 'R-CAP',
        moduleId: 'MOD-01',
        title: 'Queue capacity limit',
        condition: 'Cannot verify: requires state comparison',
        expectedEvidence: 'Cannot verify: requires state comparison',
        status: 'unverified',
        validationType: 'state_update',
        supportedValidation: false,
      };
      const req = project.requirements.find(r => r.id === 'R-CAP')!;
      const issues = validateSemantics(candidate, req, project.requirements);
      expect(issues.some(i => i.type === 'incorrect_polarity')).toBe(false);
    });

    it('retries generation when semantic errors occur and accepts clean retry', async () => {
      const mini: ProjectRequirements = {
        ...project,
        requirements: [project.requirements[0]],
      };
      let calls = 0;
      const transport = vi.fn(async () => {
        calls++;
        if (calls === 1) {
          return {
            cases: [
              {
                requirementId: 'R-GT0',
                title: 'Copy count positive',
                condition: 'copyCount >= 0',
                expectedEvidence: 'Entry guard rejects non-positive copy count',
                validationType: 'numeric_guard',
                supportedValidation: true,
              },
            ],
          };
        }
        return {
          cases: [
            {
              requirementId: 'R-GT0',
              title: 'Copy count positive',
              condition: 'copyCount > 0',
              expectedEvidence: 'Entry guard rejects non-positive copy count',
              validationType: 'numeric_guard',
              supportedValidation: true,
            },
          ],
        };
      });

      const report = await generateCases(mini, transport, 2);
      expect(calls).toBe(2);
      expect(report.cases[0].condition).toBe('copyCount > 0');
      expect(report.cases[0].supportedValidation).toBe(true);
    });
  });

  describe('2. Gate threshold consistency', () => {
    const twoPassedResult: ValidationResult = {
      context: {
        classNames: ['BookCatalog'],
        functionNames: ['addBook'],
        allSymbols: 'BookCatalog addBook',
        ambiguous: false,
        matchedModuleId: 'MOD-01',
        relevantCases: [],
      },
      findings: [
        { ruleId: 'CASE-1', line: 3, column: 4, status: 'passed', sourceVersion: 1, message: 'ok' },
        { ruleId: 'CASE-2', line: 4, column: 4, status: 'passed', sourceVersion: 1, message: 'ok' },
      ],
      timestamp: Date.now(),
      sourceVersion: 1,
    };

    it('honors configured minPassCount > 2 while clamping < 2 to 2', () => {
      expect(determineGateStatus(twoPassedResult, 2).allowed).toBe(true);
      expect(determineGateStatus(twoPassedResult, 1).allowed).toBe(true);
      const blockedAt3 = determineGateStatus(twoPassedResult, 3);
      expect(blockedAt3.allowed).toBe(false);
      expect(blockedAt3.reason).toContain('need 3');

      const displayAt3 = formatValidationForDisplay(
        'BookCatalog.java',
        twoPassedResult.context,
        twoPassedResult.findings as Finding[],
        3
      );
      expect(displayAt3.gateStatus.allowed).toBe(false);
      expect(displayAt3.gateStatus.reason).toContain('need 3');
    });
  });

  describe('3. Java guard sequencing', () => {
    it('evaluates subsequent numeric guard after a compound null/isEmpty guard', async () => {
      const reqs = [
        { id: 'LIB-02', moduleId: 'MOD-01', kind: 'precondition' as const, text: 'Book ISBN must not be null or empty' },
        { id: 'LIB-03', moduleId: 'MOD-01', kind: 'businessRule' as const, text: 'Total copy count must be greater than zero' },
      ];
      const cases: StaticCase[] = [
        {
          id: 'CASE-1',
          requirementId: 'LIB-02',
          moduleId: 'MOD-01',
          title: 'ISBN not null or empty',
          condition: 'isbn != null && !isbn.isEmpty()',
          expectedEvidence: 'Entry guard rejects null or empty ISBN',
          status: 'unverified',
          validationType: 'null_guard',
          supportedValidation: true,
        },
        {
          id: 'CASE-2',
          requirementId: 'LIB-03',
          moduleId: 'MOD-01',
          title: 'Copy count positive',
          condition: 'copyCount > 0',
          expectedEvidence: 'Entry guard rejects non-positive copy count',
          status: 'unverified',
          validationType: 'numeric_guard',
          supportedValidation: true,
        },
      ];

      const tree = await parseJava(`
        public class BookCatalog {
          public void addBook(String isbn, int copyCount) {
            if (isbn == null || isbn.isEmpty()) throw new IllegalArgumentException("invalid isbn");
            if (copyCount <= 0) throw new IllegalArgumentException("bad count");
          }
        }
      `);
      try {
        const findings = evaluateCandidates(cases, tree.rootNode, reqs, 1);
        expect(findings.map(f => [f.ruleId, f.status])).toEqual([
          ['CASE-1', 'passed'],
          ['CASE-2', 'passed'],
        ]);
      } finally {
        tree.delete();
      }
    });
  });

  describe('4. Packaging verification paths', () => {
    it('uses actual VSIX asset paths in scripts/verify-package.js and verify-package.js', () => {
      const scriptsVerify = readFileSync(resolve(REPO_ROOT, 'scripts/verify-package.js'), 'utf-8');
      const rootVerify = readFileSync(resolve(REPO_ROOT, 'verify-package.js'), 'utf-8');
      expect(scriptsVerify).toContain('extension/wasm/web-tree-sitter.wasm');
      expect(scriptsVerify).toContain('extension/dist/extension.js');
      expect(scriptsVerify).not.toContain('extension/out/extension.js');
      expect(scriptsVerify).not.toContain('package.nls.json');
      expect(rootVerify).toContain('web-tree-sitter.wasm');
      expect(rootVerify).toContain('dist/extension.js');
    });
  });
});
