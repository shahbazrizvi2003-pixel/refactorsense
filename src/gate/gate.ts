import type { RuleResult } from '../rules/rule';

export interface ParseError {
  line: number;
  message: string;
}

export interface GateResult {
  allowed: boolean;
  passedCount: number;
  totalCount: number;
  minPass: number;
  parseError?: ParseError;
  results: RuleResult[];
}

/**
 * Evaluates the gate: counts passed rules and decides allowed or blocked.
 *
 * A parse error always blocks regardless of rule results.
 * Rules run before this function; this is pure arithmetic over their outputs.
 */
export function runGate(
  results: RuleResult[],
  minPass: number,
  parseError?: ParseError
): GateResult {
  if (parseError) {
    return {
      allowed: false,
      passedCount: 0,
      totalCount: results.length,
      minPass,
      parseError,
      results,
    };
  }

  const passedCount = results.filter(r => r.passed).length;
  const allowed = passedCount >= minPass;

  return {
    allowed,
    passedCount,
    totalCount: results.length,
    minPass,
    results,
  };
}
