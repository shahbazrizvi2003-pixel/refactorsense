import type { Node } from 'web-tree-sitter';
import type { Finding, Rule } from './rule';

const LOOP_TYPES = new Set([
  'for_statement',
  'enhanced_for_statement',
  'while_statement',
  'do_statement',
]);

/** Returns true if any node in the subtree is a string literal. */
function containsStringLiteral(node: Node): boolean {
  if (node.type === 'string_literal') return true;
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c && containsStringLiteral(c)) return true;
  }
  return false;
}

/**
 * Collects the names of all variables declared as type `String`.
 * This lets us catch `s += i` where i is an int, which is still
 * string concatenation if s is a String.
 */
function collectStringVars(node: Node, vars: Set<string>): void {
  if (node.type === 'local_variable_declaration' || node.type === 'field_declaration') {
    const typeNode = node.child(0);
    if (typeNode?.text === 'String' || typeNode?.text === 'var') {
      // For 'var' we can't know the type, but explicit String is safe
      if (typeNode?.text === 'String') {
        for (let i = 0; i < node.childCount; i++) {
          const c = node.child(i);
          if (c?.type === 'variable_declarator') {
            const name = c.childForFieldName('name');
            if (name) vars.add(name.text);
          }
        }
      }
    }
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) collectStringVars(c, vars);
  }
}

/**
 * Returns true if this assignment is string concatenation:
 * - `s += anything`  where s is a known String variable
 * - `s += "literal"` even without type info
 * - `s = s + "literal"` or `s = s + anything` where s is String
 */
function isStringConcat(node: Node, stringVars: Set<string>): boolean {
  if (node.type !== 'assignment_expression') return false;

  const op = node.childForFieldName('operator');
  const left = node.childForFieldName('left');
  const right = node.childForFieldName('right');
  if (!op || !left || !right) return false;

  const leftName = left.text;

  if (op.type === '+=') {
    // Flag if LHS is a known String variable OR RHS contains a string literal
    if (stringVars.has(leftName) || containsStringLiteral(right)) return true;
  }

  if (op.type === '=') {
    if (
      right.type === 'binary_expression' &&
      right.childForFieldName('operator')?.type === '+'
    ) {
      // Flag if LHS is known String OR RHS contains a string literal
      if (stringVars.has(leftName) || containsStringLiteral(right)) return true;
    }
  }

  return false;
}

function walkLoopBody(node: Node, stringVars: Set<string>, findings: Finding[]): void {
  if (isStringConcat(node, stringVars)) {
    findings.push({
      ruleId: 'RS-P01',
      line: node.startPosition.row + 1,
      column: node.startPosition.column,
      message: 'String concatenation inside a loop — use StringBuilder instead',
    });
    return;
  }
  if (LOOP_TYPES.has(node.type)) {
    walkTree(node, stringVars, findings);
    return;
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkLoopBody(c, stringVars, findings);
  }
}

function walkTree(node: Node, stringVars: Set<string>, findings: Finding[]): void {
  if (LOOP_TYPES.has(node.type)) {
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (c) walkLoopBody(c, stringVars, findings);
    }
    return;
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkTree(c, stringVars, findings);
  }
}

export const p01StringConcatLoop: Rule = {
  id: 'RS-P01',
  title: 'No string concatenation in a loop',
  category: 'performance',
  check(tree, _source, _options) {
    const stringVars = new Set<string>();
    collectStringVars(tree.rootNode, stringVars);
    const findings: Finding[] = [];
    walkTree(tree.rootNode, stringVars, findings);
    return findings;
  },
};
