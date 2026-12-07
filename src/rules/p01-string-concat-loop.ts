import type { Node } from 'web-tree-sitter';
import type { Finding, Rule } from './rule';

const LOOP_TYPES = new Set([
  'for_statement',
  'enhanced_for_statement',
  'while_statement',
  'do_statement',
]);

/**
 * Returns true if any node in the subtree rooted at `node` is a string literal.
 */
function containsStringLiteral(node: Node): boolean {
  if (node.type === 'string_literal') return true;
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c && containsStringLiteral(c)) return true;
  }
  return false;
}

/**
 * Checks whether an assignment_expression is a string concatenation.
 *
 *  - `s += "x"`  → operator is `+=` and RHS contains a string literal
 *  - `s = s + "x"` → operator is `=` and RHS is a binary_expression with `+`
 *                     whose operands include a string literal
 */
function isStringConcat(node: Node): boolean {
  if (node.type !== 'assignment_expression') return false;

  const op = node.childForFieldName('operator');
  const right = node.childForFieldName('right');
  if (!op || !right) return false;

  if (op.type === '+=' && containsStringLiteral(right)) return true;

  if (op.type === '=') {
    // RHS must be a + binary_expression that includes a string literal
    if (
      right.type === 'binary_expression' &&
      right.childForFieldName('operator')?.type === '+' &&
      containsStringLiteral(right)
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Walks the body of a loop node and collects string-concat findings.
 */
function walkLoopBody(node: Node, findings: Finding[]): void {
  if (isStringConcat(node)) {
    findings.push({
      ruleId: 'RS-P01',
      line: node.startPosition.row + 1,
      column: node.startPosition.column,
      message: 'String concatenation inside a loop — use StringBuilder instead',
    });
    // Don't recurse into the concat node; already reported.
    return;
  }
  // Don't descend into nested loops — they will be visited as top-level loops.
  if (LOOP_TYPES.has(node.type)) {
    walkLoopBody(node, findings);
    return;
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkLoopBody(c, findings);
  }
}

/**
 * Top-level walk: finds loop nodes, then searches inside them.
 */
function walkTree(node: Node, findings: Finding[]): void {
  if (LOOP_TYPES.has(node.type)) {
    // Walk the children of the loop (not the loop node itself, to avoid
    // flagging the loop header).
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (c) walkLoopBody(c, findings);
    }
    return;
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkTree(c, findings);
  }
}

export const p01StringConcatLoop: Rule = {
  id: 'RS-P01',
  title: 'No string concatenation in a loop',
  category: 'performance',
  check(tree, _source, _options) {
    const findings: Finding[] = [];
    walkTree(tree.rootNode, findings);
    return findings;
  },
};
