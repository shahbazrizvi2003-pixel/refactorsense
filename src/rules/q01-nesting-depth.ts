import type { Node } from 'web-tree-sitter';
import type { Finding, Rule, RuleOptions } from './rule';

const DEFAULT_MAX = 3;

const NESTING_TYPES = new Set([
  'if_statement',
  'for_statement',
  'enhanced_for_statement',
  'while_statement',
  'do_statement',
  'switch_expression',
  'switch_statement',
  'try_statement',
  'synchronized_statement',
]);

/**
 * Method bodies (and lambda bodies) start their own nesting scope. Code
 * declared outside the body — an anonymous class inside a loop, for
 * example — must not inflate the depth of statements inside the body.
 */
const SCOPE_RESET_TYPES = new Set([
  'method_declaration',
  'constructor_declaration',
  'lambda_expression',
]);

/** True when `child` is the `else if` continuation of `node`. */
function isElseIfContinuation(node: Node, child: Node): boolean {
  return (
    node.type === 'if_statement' &&
    child.type === 'if_statement' &&
    node.childForFieldName('alternative')?.id === child.id
  );
}

function walk(node: Node, depth: number, max: number, findings: Finding[]): void {
  const baseDepth = SCOPE_RESET_TYPES.has(node.type) ? 0 : depth;
  const isNesting = NESTING_TYPES.has(node.type);
  const nextDepth = isNesting ? baseDepth + 1 : baseDepth;

  if (isNesting && nextDepth > max) {
    findings.push({
      ruleId: 'RS-Q01',
      line: node.startPosition.row + 1,
      column: node.startPosition.column,
      message: `Nesting depth ${nextDepth} exceeds maximum of ${max}`,
    });
    // Still recurse to catch deeper violations
  }

  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (!c) continue;
    // An `else if` is a nested if_statement in the AST, but it continues the
    // same chain and must not count as one level deeper.
    walk(c, isElseIfContinuation(node, c) ? baseDepth : nextDepth, max, findings);
  }
}

export const q01NestingDepth: Rule = {
  id: 'RS-Q01',
  title: 'Nesting depth limit',
  category: 'quality',
  check(tree, _source, options: RuleOptions) {
    const max = options.maxNestingDepth ?? DEFAULT_MAX;
    const findings: Finding[] = [];
    walk(tree.rootNode, 0, max, findings);
    return findings;
  },
};
