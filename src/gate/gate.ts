export interface ParseError {
  line: number;
  message: string;
}

export interface Finding {
  sourceVersion?: number;
  status?: 'passed' | 'failed' | 'unverified';
  ruleId: string;
  line: number;
  column: number;
  message: string;
}

export interface GateResult {
  allowed: boolean;
  passedCount: number;
  totalCount: number;
  minPass: number;
  parseError?: ParseError;
  results: Finding[];
}

/**
 * Evaluates the gate: counts passed rules and decides allowed or blocked.
 *
 * A parse error always blocks regardless of rule results.
 * Rules run before this function; this is pure arithmetic over their outputs.
 */
export function runGate(
  results: Finding[],
  minPass: number,
  parseError?: ParseError
): GateResult {
  if (parseError) {
    return {
      allowed: false,
      passedCount: 0,
      totalCount: 0,
      minPass,
      parseError,
      results,
    };
  }

  // Require distinct passed cases; missing evidence never opens the gate.
  const passedCount = new Set(results.filter(r => r.status === 'passed').map(r => r.ruleId)).size;
  const allowed = passedCount >= Math.max(2, minPass);

  return {
    allowed,
    passedCount,
    totalCount: results.length,
    minPass,
    results,
  };
}
