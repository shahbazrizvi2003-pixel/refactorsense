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
  type:
    | 'contradictory_constraint'
    | 'incorrect_boundary'
    | 'incorrect_polarity'
    | 'unsupported_type'
    | 'language_incompatible'
    | 'misleading_evidence'
    | 'invalid_reference'
    | 'requirement_identity'
    | 'invented_constraint';
  caseId?: string;
  requirementId: string;
  message: string;
  severity: 'error' | 'warning';
  correction?: string;
}

const STOPWORDS = new Set([
  'must', 'when', 'with', 'that', 'this', 'from', 'into', 'only', 'have', 'been',
  'before', 'after', 'more', 'less', 'than', 'equal', 'zero', 'valid', 'invalid',
  'reject', 'ensure', 'system', 'user', 'should', 'cannot', 'exceed', 'least',
  'most', 'greater', 'negative', 'positive', 'present', 'null', 'empty', 'blank',
]);

function stemToken(t: string): string {
  return t.replace(/(?:ings?|tions?|ssions?|ments?|es|ed|s)$/, '');
}

function contentTokens(text: string): Set<string> {
  const tokens = text.toLowerCase().match(/[a-z]{4,}/g) ?? [];
  return new Set(tokens.filter(t => !STOPWORDS.has(t)).map(stemToken).filter(t => t.length >= 4));
}

function extractNumericComparisons(condition: string): Array<{ varName: string; op: string; num: number }> {
  const results: Array<{ varName: string; op: string; num: number }> = [];
  const flip: Record<string, string> = { '>=': '<=', '<=': '>=', '>': '<', '<': '>', '==': '==', '===': '===', '!=': '!=' };
  const lhsVar = /\b([A-Za-z_]\w*)\s*(>=|<=|===?|!=|>|<)\s*(-?\d+)\b/g;
  for (const m of condition.matchAll(lhsVar)) {
    results.push({ varName: m[1], op: m[2], num: Number(m[3]) });
  }
  const lhsNum = /\b(-?\d+)\s*(>=|<=|===?|!=|>|<)\s*([A-Za-z_]\w*)\b/g;
  for (const m of condition.matchAll(lhsNum)) {
    results.push({ varName: m[3], op: flip[m[2]] ?? m[2], num: Number(m[1]) });
  }
  return results;
}

/**
 * Analyze candidate for semantic correctness.
 * Returns issues found; empty array means semantically valid.
 */
export function validateSemantics(
  candidate: StaticCase,
  requirement: { id: string; text: string; kind: string },
  allRequirements: Array<{ id: string; text?: string }>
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

  const reqText = requirement.text.toLowerCase();
  const isPostcondition = requirement.kind === 'postcondition';
  const isExplicitlyUnsupported =
    candidate.supportedValidation === false ||
    candidate.validationType === 'unsupported' ||
    candidate.validationType === 'state_update' ||
    /cannot verify/i.test(candidate.condition) ||
    /cannot verify/i.test(candidate.expectedEvidence);

  // 2. Check for numeric boundary accuracy (preconditions/rules/constraints only, never postconditions)
  if (!isPostcondition && !isExplicitlyUnsupported) {
    const comparisons = extractNumericComparisons(candidate.condition);
    for (const { varName, op, num } of comparisons) {
      if (num === 0) {
        const isRejectionBoundary = positiveRejectionCondition(requirement.text, candidate.condition) !== undefined;
        const isNonNeg = /\b(?:non-negative|not be negative|must not be negative|greater than or equal to zero|>=\s*0)\b/.test(reqText);
        const isGtZero = !isNonNeg && !isRejectionBoundary && /\b(?:greater than zero|must be positive|strictly positive)\b|>\s*0/.test(reqText);
        if (isGtZero && (op === '>=' || op === '==' || op === '===' || op === '<=')) {
          issues.push({
            type: 'incorrect_boundary',
            requirementId: candidate.requirementId,
            message: `Requirement: "greater than zero" but condition uses "${op}" (should be ">")`,
            severity: 'error',
            correction: `Change to: ${varName} > 0`,
          });
        }
        if (isNonNeg && (op === '>' || op === '<' || op === '<=')) {
          issues.push({
            type: 'incorrect_boundary',
            requirementId: candidate.requirementId,
            message: `Requirement: "non-negative / >= 0" but condition uses "${op}" (should be ">=")`,
            severity: 'error',
            correction: `Change to: ${varName} >= 0`,
          });
        }
      } else {
        const atLeastMatch = /\b(?:at least|greater than or equal to)\s+(\d+)\b/.exec(reqText);
        if (atLeastMatch && Number(atLeastMatch[1]) === num && op === '>') {
          issues.push({
            type: 'incorrect_boundary',
            requirementId: candidate.requirementId,
            message: `Requirement: "at least ${num}" but condition uses ">" (should be ">=")`,
            severity: 'error',
            correction: `Change to: ${varName} >= ${num}`,
          });
        }
        const atMostMatch = /\b(?:at most|less than or equal to|must not exceed(?:\s+the)?(?:\s+[a-z]+){0,4}\s+(?:limit\s+of\s+)?)\s*(\d+)\b/.exec(reqText);
        if (atMostMatch && Number(atMostMatch[1]) === num && op === '<') {
          issues.push({
            type: 'incorrect_boundary',
            requirementId: candidate.requirementId,
            message: `Requirement: "at most / not exceed ${num}" but condition uses "<" (should be "<=")`,
            severity: 'error',
            correction: `Change to: ${varName} <= ${num}`,
          });
        }
        const reqNumbers = new Set((reqText.match(/\b\d+\b/g) ?? []).map(Number));
        if (reqNumbers.size > 0 && !reqNumbers.has(num) && candidate.supportedValidation === true) {
          issues.push({
            type: 'invented_constraint',
            requirementId: candidate.requirementId,
            message: `Condition uses numeric limit ${num} not present in requirement "${requirement.text}"`,
            severity: 'error',
          });
        }
      }
    }

    // Check explicit positive-rejection polarity contradiction
    const corrected = positiveRejectionCondition(requirement.text, candidate.condition);
    if (corrected && corrected.replace(/\s/g, '') !== candidate.condition.replace(/\s/g, '')) {
      issues.push({
        type: 'incorrect_polarity',
        requirementId: candidate.requirementId,
        message: `Condition "${candidate.condition}" contradicts rejection requirement; expected "${corrected}"`,
        severity: 'error',
        correction: corrected,
      });
    }
  }

  // 3. Check polarity (required vs rejection condition) for supported guard cases
  if (!isExplicitlyUnsupported) {
    const isRejectionKeyword = /reject|prevent|block|deny|disallow|must not/i.test(requirement.text);
    const isRequiredKeyword = /must be|must have|required|ensure|allow|permit/i.test(requirement.text);

    if (isRejectionKeyword && isRequiredKeyword) {
      // Ambiguous, skip polarity check
    } else if (
      isRejectionKeyword &&
      !/reject|prevent|block|deny|disallow|guard|prohibit/i.test(candidate.expectedEvidence)
    ) {
      issues.push({
        type: 'incorrect_polarity',
        requirementId: candidate.requirementId,
        message: `Requirement emphasizes rejection, but expected evidence doesn't mention rejecting`,
        severity: 'warning',
      });
    }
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

  // 6. Postconditions, operational useCases, nonFunctional, and invented constraints
  const isStateChange = /record|create|update|delete|add|remove|set|change|increase|decrease/i.test(requirement.text);
  if (isPostcondition) {
    if (
      candidate.supportedValidation === true ||
      (isStateChange && (!candidate.validationType || !['state_update', 'unsupported'].includes(candidate.validationType)))
    ) {
      issues.push({
        type: 'unsupported_type',
        requirementId: candidate.requirementId,
        message: `Postcondition requires state change verification and cannot be statically verified as an entry guard`,
        severity: 'warning',
        correction: 'Mark as state_update and supportedValidation: false',
      });
      if (candidate.supportedValidation === true) {
        issues.push({
          type: 'invented_constraint',
          requirementId: candidate.requirementId,
          message: `Postcondition cannot be marked supportedValidation: true for static entry-guard analysis`,
          severity: 'error',
          correction: 'Mark as state_update and supportedValidation: false',
        });
      }
    }
  }

  const hasExplicitGuardCue = /\b(?:must be|must not|greater than|less than|at least|at most|non-negative|reject|null|empty|blank|one of:)\b|[<>]=?|!=/i.test(requirement.text);
  if ((requirement.kind === 'useCase' || requirement.kind === 'nonFunctional') && !hasExplicitGuardCue) {
    if (candidate.supportedValidation === true) {
      issues.push({
        type: 'invented_constraint',
        requirementId: candidate.requirementId,
        message: `${requirement.kind} requirement has no explicit static guard constraint; mark unsupported`,
        severity: 'error',
        correction: 'Mark validationType: unsupported and supportedValidation: false',
      });
    }
  }

  // 7. Requirement identity: detect when candidate title/text describes a different requirement
  const reqTokens = contentTokens(requirement.text);
  if (reqTokens.size >= 2) {
    const titleTokens = contentTokens(candidate.title);
    const candTokens = contentTokens(`${candidate.title} ${candidate.expectedEvidence} ${candidate.condition}`);
    const ownTitleOverlap = [...reqTokens].filter(t => titleTokens.has(t)).length;
    const ownAllOverlap = [...reqTokens].filter(t => candTokens.has(t)).length;
    const otherBetter = allRequirements.some(other => {
      if (other.id === requirement.id || !other.text) return false;
      const otherTokens = contentTokens(other.text);
      if (otherTokens.size < 2) return false;
      const otherTitleOverlap = [...otherTokens].filter(t => titleTokens.has(t)).length;
      const otherAllOverlap = [...otherTokens].filter(t => candTokens.has(t)).length;
      if (ownAllOverlap === 0 && otherAllOverlap >= 2) return true;
      return (
        otherTitleOverlap >= 3 &&
        otherTitleOverlap > ownTitleOverlap &&
        otherTitleOverlap >= Math.ceil(otherTokens.size * 0.7)
      );
    });
    if (otherBetter) {
      issues.push({
        type: 'requirement_identity',
        requirementId: candidate.requirementId,
        message: `Candidate text appears to describe a different requirement instead of ${candidate.requirementId}`,
        severity: 'error',
      });
    }
  }

  // 8. Check expected evidence appropriateness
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
1. One candidate per requirement matching that EXACT requirement's ID and text (never copy another requirement's text or limit)
2. Use EXACT numeric boundary values from the requirement (e.g. "limit of 5" -> "activeLoanCount <= 5", NOT "< MAX_LIMIT")
3. Use CONCRETE variable names where identifiable; do NOT invent thresholds or guards for useCase or nonFunctional requirements
4. Mark useCase, nonFunctional, and postcondition requirements explicitly as unsupported/state_update with supportedValidation: false
5. For preconditions/businessRules/constraints: generate ALLOWED condition (not rejection) and state in expectedEvidence what the entry guard rejects
6. For postconditions: always mark as validationType: "state_update", supportedValidation: false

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
  const attempts = Math.max(1, maxRetries);
  for (let attempt = 0; attempt < attempts; attempt++) {
    const covered = new Set(accumulated.map(c => c.requirementId));
    const missing = p.requirements.filter(r => !covered.has(r.id));
    if (!missing.length) break;
    const subset = { ...p, requirements: missing };
    const isLastAttempt = attempt === attempts - 1;
    try {
      const response = await transport(buildPrompt(subset));
      const incoming = validateCasesWithCoverage(response, subset, { semanticValidation: false }).cases;
      const accepted = isLastAttempt
        ? incoming
        : incoming.filter(c => {
            const req = subset.requirements.find(r => r.id === c.requirementId);
            if (!req) return false;
            return !validateSemantics(c, req, p.requirements).some(i => i.severity === 'error');
          });
      accumulated = [...accumulated, ...accepted].slice(0, 100);
    } catch (e) { lastError = e instanceof Error ? e : new Error(String(e)); }
    if (accumulated.length >= 100) break;
  }
  if (!accumulated.length) throw lastError || new Error('No valid cases generated');
  // Missing requirements remain uncovered; never fabricate generated cases.
  return validateCasesWithCoverage({cases: accumulated}, p);
}
