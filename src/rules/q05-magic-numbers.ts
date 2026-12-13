import type { Node } from 'web-tree-sitter';
import type { Finding, Rule } from './rule';

const ALLOWED = new Set(['0', '1', '-1']);

/**
 * Normalises a numeric literal to its base value so suffix variants like
 * 0L, 1L, -1L, 0.0, 1.0, 0.0f are treated the same as 0, 1, -1.
 */
function normalise(raw: string): string {
  // Strip long suffix: 0L → 0, 1L → 1
  let s = raw.replace(/[lL]$/, '');
  // Strip float suffix: 0.0f → 0.0
  s = s.replace(/[fF]$/, '');
  // Strip trailing .0: 0.0 → 0, 1.0 → 1
  s = s.replace(/\.0+$/, '');
  return s;
}

/** Type bodies whose fields are implicitly `public static final`. */
const IMPLICIT_CONSTANT_BODIES = new Set(['interface_body', 'annotation_type_body']);

/** Returns true if this literal is part of a named constant declaration. */
function isInsideConstant(node: Node): boolean {
  let cur: Node | null = node.parent;
  while (cur) {
    // Enum constant arguments (`RED(500)`) are named values.
    if (cur.type === 'enum_constant') return true;

    // Interface/annotation fields are `constant_declaration` nodes and are
    // implicitly public static final.
    if (cur.type === 'constant_declaration') return true;

    if (cur.type === 'field_declaration') {
      let hasFinal = false;
      for (let i = 0; i < cur.childCount; i++) {
        const c = cur.child(i);
        if (!c || c.type !== 'modifiers') continue;
        for (let j = 0; j < c.childCount; j++) {
          if (c.child(j)?.type === 'final') hasFinal = true;
        }
      }
      // Interface/annotation fields have no explicit modifiers but are final.
      const parent = cur.parent;
      if (parent && IMPLICIT_CONSTANT_BODIES.has(parent.type)) return true;
      // Any final field is a named constant, static or instance.
      return hasFinal;
    }
    // Stop searching above method/constructor level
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

/**
 * Returns true if this literal is inside a switch case label.
 * Case labels are not flagged (D5 — false negative preferred over false positive).
 * We cannot know what the values mean without semantic analysis.
 */
function isInsideCaseLabel(node: Node): boolean {
  let cur: Node | null = node.parent;
  while (cur) {
    // switch_label covers both `case X:` and `default:`
    if (cur.type === 'switch_label') return true;
    // Stop at statement boundaries
    if (
      cur.type === 'method_declaration' ||
      cur.type === 'block' ||
      cur.type === 'switch_block'
    ) break;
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

    const normValue = normalise(value);
    const normRaw   = normalise(raw);

    if (!ALLOWED.has(normValue) && !ALLOWED.has(normRaw)) {
      // Skip if inside a static final constant (already named)
      // Skip if inside a case label (D5 — false negative preferred)
      if (!isInsideConstant(node) && !isInsideCaseLabel(node)) {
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
