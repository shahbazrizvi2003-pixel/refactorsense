import type { Rule } from './rule';
import { p01StringConcatLoop } from './p01-string-concat-loop';
import { p02ContainsInLoop } from './p02-contains-in-loop';
import { p03AutoboxingLoop } from './p03-autoboxing-loop';
import { q01NestingDepth } from './q01-nesting-depth';
import { q02MethodLength } from './q02-method-length';
import { q03EmptyCatch } from './q03-empty-catch';
import { q04UnusedImports } from './q04-unused-imports';
import { q05MagicNumbers } from './q05-magic-numbers';
import { q06ParameterCount } from './q06-parameter-count';
import { q07CyclomaticComplexity } from './q07-cyclomatic-complexity';

/**
 * All 10 rules in the order they appear in the PRD.
 * Never change rule IDs (RS-P01..RS-Q07) or reorder without updating the docs.
 */
export const registry: Rule[] = [
  p01StringConcatLoop,
  p02ContainsInLoop,
  p03AutoboxingLoop,
  q01NestingDepth,
  q02MethodLength,
  q03EmptyCatch,
  q04UnusedImports,
  q05MagicNumbers,
  q06ParameterCount,
  q07CyclomaticComplexity,
];
