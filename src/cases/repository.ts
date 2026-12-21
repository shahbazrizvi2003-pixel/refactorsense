import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { ProjectRequirements } from '../requirements/types';
import { StaticCase, CoverageReport, validateCasesWithCoverage } from '../ai/generator';

export interface CaseCatalogue {
  version: 1;
  requirementsHash: string;
  generatedAt: string;
  cases: StaticCase[];
  coverage: CoverageReport;
}

export function fingerprint(project: ProjectRequirements): string {
  const canonical = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(canonical)
      : v !== null && typeof v === 'object'
        ? Object.fromEntries(
            Object.entries(v)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([k, x]) => [k, canonical(x)])
          )
        : v;
  return createHash('sha256').update(JSON.stringify(canonical(project))).digest('hex');
}

export async function saveCases(
  root: string,
  project: ProjectRequirements,
  coverage: CoverageReport
): Promise<CaseCatalogue> {
  // Validate all cases before saving
  const validationResult = validateCasesWithCoverage(
    { cases: coverage.cases },
    project
  );

  const catalogue: CaseCatalogue = {
    version: 1,
    requirementsHash: fingerprint(project),
    generatedAt: new Date().toISOString(),
    cases: validationResult.cases,
    coverage: validationResult,
  };

  const dir = join(root, '.refactorsense');
  await fs.mkdir(dir, { recursive: true });

  const tmp = join(dir, `cases-${randomUUID()}.tmp`);
  try {
    await fs.writeFile(tmp, JSON.stringify(catalogue, null, 2), 'utf8');
    await fs.rename(tmp, join(dir, 'cases.json'));
  } finally {
    await fs.unlink(tmp).catch(() => {});
  }

  return catalogue;
}

export async function loadCases(
  root: string,
  project: ProjectRequirements
): Promise<CaseCatalogue> {
  const raw = JSON.parse(
    await fs.readFile(join(root, '.refactorsense', 'cases.json'), 'utf8')
  );

  if (
    !raw ||
    raw.version !== 1 ||
    typeof raw.generatedAt !== 'string' ||
    typeof raw.requirementsHash !== 'string'
  ) {
    throw new Error('Invalid case catalogue');
  }

  if (raw.requirementsHash !== fingerprint(project)) {
    throw new Error('Requirements changed; regenerate static cases.');
  }

  const validated = validateCasesWithCoverage({ cases: raw.cases }, project);
  return {
    version: 1,
    generatedAt: raw.generatedAt,
    requirementsHash: raw.requirementsHash,
    cases: validated.cases,
    coverage: validated,
  };
}

export function filterCases(
  cases: readonly StaticCase[],
  filter: { moduleId?: string; requirementId?: string }
): StaticCase[] {
  return cases.filter(
    c =>
      (filter.moduleId === undefined || c.moduleId === filter.moduleId) &&
      (filter.requirementId === undefined || c.requirementId === filter.requirementId)
  );
}
