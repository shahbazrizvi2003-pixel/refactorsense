import type { Node } from 'web-tree-sitter';
import type { Finding, Rule } from './rule';

const ALLOWED = new Set(['0', '1', '-1']);

/** Returns true if this numeric literal node is inside a static final field declaration. */
function isInsideConstant(node: Node): boolean {
  let cur: Node | null = node.parent;
  while (cur) {
    if (cur.type === 'field_declaration') {
      // Check for both `static` and `final` modifiers
      let hasStatic = false;
      let hasFinal = false;
      for (let i = 0; i < cur.childCount; i++) {
        const c = cur.child(i);
        if (!c) continue;
        if (c.type === 'modifiers') {
          for (let j = 0; j < c.childCount; j++) {
            const m = c.child(j);
            if (m?.type === 'static') hasStatic = true;
            if (m?.type === 'final') hasFinal = true;
          }
        }
      }
      return hasStatic && hasFinal;
    }
    // Stop searching above method/class level
    if (
      cur.type === 'method_declaration' ||
      cur.type === 'constructor_declaration'
    ) {
      break;
    }
    cur = cur.parent;
  }
  return false;
}

function walk(node: Node, findings: Finding[]): void {
  if (
    node.type === 'decimal_integer_literal' ||
    node.type === 'decimal_floating_point_literal' ||
    node.type === 'hex_integer_literal' ||
    node.type === 'octal_integer_literal'
  ) {
    const raw = node.text.trim();

    // Handle unary minus parent: check if parent is unary_expression with `-`
    let value = raw;
    const parent = node.parent;
    if (
      parent?.type === 'unary_expression' &&
      parent.child(0)?.type === '-'
    ) {
      value = `-${raw}`;
    }

    if (!ALLOWED.has(value) && !ALLOWED.has(raw)) {
      // Skip if inside a static final constant
      if (!isInsideConstant(node)) {
        findings.push({
          ruleId: 'RS-Q05',
          line: node.startPosition.row + 1,
          column: node.startPosition.column,
          message: `Magic number: ${raw} — assign it to a named constant`,
        });
      }
    }
  }

  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walk(c, findings);
  }
}

export const q05MagicNumbers: Rule = {
  id: 'RS-Q05',
  title: 'No magic numbers',
  category: 'quality',
  check(tree, _source, _options) {
    const findings: Finding[] = [];
    walk(tree.rootNode, findings);
    return findings;
  },
};
