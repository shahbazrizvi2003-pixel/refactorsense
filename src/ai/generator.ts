import { ProjectRequirements } from '../requirements/types';
import { request } from 'node:http';

export interface StaticCase {
  id: string;
  requirementId: string;
  moduleId: string;
  title: string;
  condition: string;
  expectedEvidence: string;
  status: 'unverified';
  validationType?: string; // numeric_guard, null_guard, boolean_guard, empty_guard, state_update, method_call, error_guard, unsupported
  supportedValidation?: boolean; // true if engine can validate this, false if explicitly unsupported
}

// Bounded natural-language rule: explicit rejection of a positive scalar.
// Require exact subject identity after camelCase/snake_case normalization.
export function positiveRejectionCondition(text: string, condition: string): string | undefined {
  const rule = /^Reject [^.!?]+? if (?:the )?([a-z][a-z ]*?) is greater than zero\.?$/i.exec(text.trim());
  const candidate = /^([A-Za-z_]\w*)\s*(?:>=|<=|==|!=|>|<)\s*0$/.exec(condition.trim());
  const normalize = (x: string) => x.replace(/[ _]/g, '').toLowerCase();
  if (!rule || !candidate || normalize(rule[1]) !== normalize(candidate[1])) return undefined;
  return candidate[1] + ' <= 0';
}

export interface CoverageReport {
  totalRequirements: number;
  coveredRequirements: number;
  uncoveredRequirements: string[];
  coveragePercentage: number;
  cases: StaticCase[];
  supportedRequirements?: number;
}

/**
 * Validate cases and ensure all requirements are covered or explicitly marked unverifiable.
 * Includes schema validation and semantic analysis.
 */
export function validateCasesWithCoverage(
  raw: unknown,
  project: ProjectRequirements,
  options: { semanticValidation?: boolean } = { semanticValidation: true }
): CoverageReport {
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as { cases?: unknown }).cases)) {
    console.error('AI Response:', JSON.stringify(raw, null, 2));
    throw new Error('Expected cases array in AI response');
  }

  const casesArray = (raw as { cases: unknown[] }).cases;
  if (!casesArray.length || casesArray.length > 100) {
    throw new Error('Invalid case count');
  }

  const seen = new Set<string>();
  const coveredReqs = new Set<string>();
  const supportedReqs = new Set<string>();
  const cases: StaticCase[] = [];
  const semanticIssues: Array<{ caseIndex: number; issues: SemanticIssue[] }> = [];

  casesArray.forEach((item, i) => {
    if (!item || typeof item !== 'object') throw new Error('Invalid case at index ' + i);

    const o = item as Record<string, unknown>;
    const field = (k: string): string => {
      const v = o[k];
      if (typeof v !== 'string' || !v.trim() || v.length > 2000) {
        console.error(`Error at case ${i}, field ${k}:`, v);
        throw new Error('Invalid ' + k);
      }
      return v.trim();
    };

    const requirementId = field('requirementId');
    const r = project.requirements.find(x => x.id === requirementId);
    if (!r) throw new Error('Unknown requirement ' + requirementId);

    const title = field('title');
    let condition = field('condition');
    // Correct only explicit, unambiguous non-negative semantics; never guess a source identifier.
    if (/\b(?:non-negative|not be negative|must not be negative)\b/i.test(r.text)) {
      const m = /^(\w+)\s*(?:>|>=)\s*0$/.exec(condition);
      if (m) condition = m[1] + ' >= 0';
    }
    let expectedEvidence = field('expectedEvidence');
    const allowed = positiveRejectionCondition(r.text, condition);
    if (allowed) {
      condition = allowed;
      expectedEvidence = 'Entry guard rejects ' + allowed.split(' ')[0] + ' > 0';
    }
    const key = JSON.stringify([requirementId, condition.toLowerCase()]);

    if (seen.has(key)) throw new Error('Duplicate condition for ' + requirementId);
    seen.add(key);

    const validationType = typeof o.validationType === 'string' ? o.validationType : undefined;
    const supportedValidation = typeof o.supportedValidation === 'boolean' ? o.supportedValidation : undefined;

    const caseObj: StaticCase = {
      id: `CASE-${i + 1}`,
      requirementId,
      moduleId: r.moduleId,
      title,
      condition,
      expectedEvidence,
      status: 'unverified',
      validationType,
      supportedValidation,
    };

    // Perform semantic validation if enabled
    if (options.semanticValidation) {
      const issues = validateSemantics(caseObj, r, project.requirements);
      if (issues.length > 0) {
        semanticIssues.push({ caseIndex: i, issues });
        // Log but don't reject; mark case with issues for review
        issues.filter(issue => issue.severity === 'error').forEach(issue => {
          console.warn(`Semantic Issue (CASE-${i + 1}): ${issue.message}`);
        });
      }
    }

    if (options.semanticValidation && semanticIssues.some(entry => entry.caseIndex === i && entry.issues.some(issue => issue.severity === 'error'))) {
      caseObj.supportedValidation = false;
    }
    cases.push(caseObj);
    coveredReqs.add(requirementId);
    if (caseObj.supportedValidation) supportedReqs.add(requirementId);
  });

  const uncovered = project.requirements
    .filter(r => !coveredReqs.has(r.id))
    .map(r => r.id);

  const totalReqs = project.requirements.length;
  const covered = coveredReqs.size;
  const percentage = totalReqs > 0 ? Math.round((covered / totalReqs) * 100) : 0;

  // Log semantic issues summary if present
  if (semanticIssues.length > 0) {
    const errorCount = semanticIssues.reduce(
      (sum, item) => sum + item.issues.filter(i => i.severity === 'error').length,
      0
    );
    const warningCount = semanticIssues.reduce(
      (sum, item) => sum + item.issues.filter(i => i.severity === 'warning').length,
      0
    );
    console.warn(`Semantic validation: ${errorCount} errors, ${warningCount} warnings`);
  }

  return {
    totalRequirements: totalReqs,
    coveredRequirements: covered,
    uncoveredRequirements: uncovered,
    coveragePercentage: percentage,
    cases,
    supportedRequirements: supportedReqs.size,
  };
}

/**
 * Semantic validation for generated candidates.
 * Detects contradictions, polarity errors, unsupported types, and language incompatibilities.
 */
export interface SemanticIssue {
  type: 'contradictory_constraint' | 'incorrect_boundary' | 'incorrect_polarity' | 'unsupported_type' | 'language_incompatible' | 'misleading_evidence' | 'invalid_reference';
  caseId?: string;
  requirementId: string;
  message: string;
  severity: 'error' | 'warning';
  correction?: string;
}

/**
 * Analyze candidate for semantic correctness.
 * Returns issues found; empty array means semantically valid.
 */
export function validateSemantics(
  candidate: StaticCase,
  requirement: { id: string; text: string; kind: string },
  allRequirements: Array<{ id: string }>
): SemanticIssue[] {
  const issues: SemanticIssue[] = [];

  // 1. Unknown requirement reference
  if (!allRequirements.some(r => r.id === candidate.requirementId)) {
    issues.push({
      type: 'invalid_reference',
      requirementId: candidate.requirementId,
      message: `Unknown requirement ID: ${candidate.requirementId}`,
      severity: 'error',
    });
    return issues;
  }

  // 2. Check for numeric boundary accuracy
  const boundaryMatches = /(\d+)\s*(<=?|>=?|===?)\s*(\w+)/.exec(candidate.condition);
  if (boundaryMatches) {
    const reqText = requirement.text.toLowerCase();
    const operator = boundaryMatches[2];
    const varName = boundaryMatches[3];

    // Detect off-by-one errors (if requirement says "> 0" but condition is ">= 0")
    if (reqText.includes('greater than zero') || reqText.includes('> 0')) {
      if (operator === '>=' || operator === '==') {
        issues.push({
          type: 'incorrect_boundary',
          requirementId: candidate.requirementId,
          message: `Requirement: "greater than zero" but condition uses "${operator}" (should be ">")`,
          severity: 'warning',
          correction: `Change to: ${varName} > 0`,
        });
      }
    }
    if (reqText.includes('greater than or equal') || reqText.includes('>= 0')) {
      if (operator === '>') {
        issues.push({
          type: 'incorrect_boundary',
          requirementId: candidate.requirementId,
          message: `Requirement: "greater than or equal" but condition uses "${operator}" (should be ">=")`,
          severity: 'warning',
          correction: `Change to: ${varName} >= 0`,
        });
      }
    }
  }

  // 3. Check polarity (required vs rejection condition)
  const isRejectionKeyword = /reject|prevent|block|deny|disallow|must not/i.test(requirement.text);
  const isRequiredKeyword = /must be|must have|required|ensure|allow|permit/i.test(requirement.text);

  if (isRejectionKeyword && isRequiredKeyword) {
    // Ambiguous, skip polarity check
  } else if (isRejectionKeyword && !candidate.expectedEvidence.toLowerCase().includes('reject')) {
    issues.push({
      type: 'incorrect_polarity',
      requirementId: candidate.requirementId,
      message: `Requirement emphasizes rejection, but expected evidence doesn't mention rejecting`,
      severity: 'warning',
    });
  }

  // 4. Check for language-incompatible expressions
  const condition = candidate.condition.toLowerCase();
  const isJavaStyle = /containskey|isempty|\.size|\.length|instanceof|throw new/i.test(condition);
  const isPythonStyle = /not in|is none|isinstance|raise|\.append|\.extend/i.test(condition);

  if (isJavaStyle && isPythonStyle) {
    issues.push({
      type: 'language_incompatible',
      requirementId: candidate.requirementId,
      message: `Condition mixes Java and Python syntax: ${condition}`,
      severity: 'error',
    });
  }

  // 5. Check for null/None consistency
  if (/null != null|none != none|null === undefined/.test(condition)) {
    issues.push({
      type: 'contradictory_constraint',
      requirementId: candidate.requirementId,
      message: `Contradictory null check in condition: ${condition}`,
      severity: 'error',
    });
  }

  // 6. Check for state-change requirements marked as unsupported
  const isStateChange = /record|create|update|delete|add|remove|set|change|increase|decrease/i.test(requirement.text);
  if (isStateChange && requirement.kind === 'postcondition') {
    if (!candidate.validationType || candidate.validationType === 'entry_guard') {
      issues.push({
        type: 'unsupported_type',
        requirementId: candidate.requirementId,
        message: `Postcondition requires state change verification, but marked as simple guard`,
        severity: 'warning',
        correction: 'Mark as state_update and mark supportedValidation: false for static-only analysis',
      });
    }
  }

  // 7. Check expected evidence appropriateness
  const evidence = candidate.expectedEvidence.toLowerCase();
  const hasVagueEvidence = /unknown|maybe|possibly|probably|might|could/i.test(evidence);
  if (hasVagueEvidence) {
    issues.push({
      type: 'misleading_evidence',
      requirementId: candidate.requirementId,
      message: `Expected evidence contains uncertain language: "${candidate.expectedEvidence}"`,
      severity: 'warning',
      correction: 'Use definitive language for evidence expectations',
    });
  }

  return issues;
}

export function buildPrompt(p: ProjectRequirements): string {
  const reqList = p.requirements
    .map(r => `${r.id}|${r.kind}|${r.text}`)
    .join('\n');

  return `You are a static analysis test case generator. Generated candidates must preserve EXACT requirement semantics.

SEMANTIC RULES:
===============

1. NUMERICAL BOUNDARIES:
   - "must be greater than zero" → "x > 0" (not >=)
   - "Reject if x is greater than zero" → allowed condition "x <= 0"; evidence rejects x > 0
   - Use a simple identifier for a scalar or boolean parameter, not invented method calls.
   - "non-negative" → "x >= 0" (not >)
   - "at most 50" → "x <= 50" (not <)
   - "at least 1" → "x >= 1" (not >)

2. REQUIRED vs REJECTION:
   - Required condition: "if (x.isValid)" allows valid
   - Rejection condition: "if (!x.isValid) throw" rejects invalid
   - Opposite conditions need opposite evidence

3. ZERO VALUE:
   - "must be positive" = "qty > 0" (zero rejected)
   - "must not be negative" = "qty >= 0" (zero allowed)

4. STATE CHANGES (Postconditions):
   - Requires runtime verification
   - Mark as: validationType: 'state_update', supportedValidation: false
   - Pattern: "successfully creates one record" means countAfter == countBefore + 1
   - NOT an entry guard

5. LANGUAGE COMPATIBILITY:
   - Java: null, containsKey, isEmpty
   - Python: None, in, len
   - DO NOT mix Java and Python syntax in single condition

6. UNSUPPORTED GUIDANCE:
   - Use cases/workflows: "Cannot verify: operational workflow"
   - Complex state: "Cannot verify: requires state inspection"
   - Database ops: "Cannot verify: requires database query"

VALIDATION TYPES:
- null_guard, numeric_guard, boolean_guard, empty_guard
- method_call, state_update, error_guard, unsupported

GENERATION RULES:
1. One candidate per requirement (best supportable pattern)
2. Use EXACT boundary values from requirement
3. Use CONCRETE variable names where identifiable
4. Mark unsupported requirements explicitly
5. For preconditions: generate ALLOWED condition (not rejection)
6. For postconditions: mark as state_update if runtime-dependent

REQUIREMENTS:
${reqList}

MODULES:
${p.modules.map(m => `- ${m.id}: ${m.name}`).join('\n')}

OUTPUT (JSON ONLY):
{
  "cases": [
    {
      "requirementId": "REQ-01",
      "title": "Clear title",
      "condition": "variable != null",
      "expectedEvidence": "Entry guard rejects null",
      "validationType": "null_guard",
      "supportedValidation": true
    },
    {
      "requirementId": "REQ-02",
      "title": "State-change postcondition",
      "condition": "Cannot verify: requires state comparison",
      "expectedEvidence": "recordCount increases by 1",
      "validationType": "state_update",
      "supportedValidation": false
    }
  ]
}

PROJECT DATA:
${JSON.stringify(p)}`;
}

export type Transport = (prompt: string) => Promise<unknown>;

export function ollama(prompt: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      model: 'qwen2.5-coder:7b',
      prompt,
      stream: false,
      format: 'json',
      options: { temperature: 0 },
    });

    const req = request(
      {
        hostname: '127.0.0.1',
        port: 11434,
        path: '/api/generate',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
      },
      res => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', chunk => {
          data += chunk;
          if (data.length > 2000000) req.destroy(new Error('Response too large'));
        });
        res.on('error', reject);
        res.on('end', () => {
          try {
            if (res.statusCode !== 200) {
              throw new Error('Ollama HTTP ' + res.statusCode + ': ' + data.slice(0, 300));
            }
            const envelope = JSON.parse(data);
            resolve(JSON.parse(envelope.response));
          } catch (e) {
            reject(e);
          }
        });
      }
    );

    req.setTimeout(300000, () => req.destroy(new Error('Ollama timed out')));
    req.on('error', reject);
    req.end(body);
  });
}

/**
 * Generate cases with bounded retry for missing requirements.
 * @param maxRetries Maximum retry attempts for missing requirements
 */
export async function generateCases(
  p: ProjectRequirements,
  transport: Transport = ollama,
  maxRetries: number = 3
): Promise<CoverageReport> {
  let lastError: Error | undefined;
  let accumulated: StaticCase[] = [];
  for (let attempt = 0; attempt < Math.max(1, maxRetries); attempt++) {
    const covered = new Set(accumulated.map(c => c.requirementId));
    const missing = p.requirements.filter(r => !covered.has(r.id));
    if (!missing.length) break;
    const subset = { ...p, requirements: missing };
    try {
      const response = await transport(buildPrompt(subset));
      const incoming = validateCasesWithCoverage(response, subset).cases;
      accumulated = [...accumulated, ...incoming].slice(0, 100);
    } catch (e) { lastError = e instanceof Error ? e : new Error(String(e)); }
    if (accumulated.length >= 100) break;
  }
  if (!accumulated.length) throw lastError || new Error('No valid cases generated');
  // Missing requirements remain uncovered; never fabricate generated cases.
  return validateCasesWithCoverage({cases: accumulated}, p);
}
