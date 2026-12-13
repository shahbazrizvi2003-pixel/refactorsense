import type { Node } from 'web-tree-sitter';
import type { PythonFinding, PythonRule } from './rule-python';

// Matches the Java rule and the documented definition of a magic number.
const ALLOWED = new Set(['0', '1', '-1']);

function normalise(raw: string): string {
  return raw.replace(/[_]/g, '').replace(/\.0+$/, '');
}

function isInsideConstant(node: Node): boolean {
  // In Python a constant is an ALL_CAPS assignment, at module or class level.
  let cur: Node | null = node.parent;
  while (cur) {
    if (cur.type === 'assignment') {
      const left = cur.childForFieldName('left');
      if (left && /^[A-Z_][A-Z0-9_]*$/.test(left.text)) return true;
    }
    // A function-local value is not a constant; class-level constants are.
    if (cur.type === 'function_definition' || cur.type === 'lambda') break;
    cur = cur.parent;
  }
  return false;
}

function walk(node: Node, findings: PythonFinding[]): void {
  if (node.type === 'integer' || node.type === 'float') {
    const raw = node.text.trim();
    const norm = normalise(raw);
    const parent = node.parent;
    let value = norm;
    if (parent?.type === 'unary_operator' && parent.child(0)?.type === '-') {
      value = `-${norm}`;
    }
    if (!ALLOWED.has(value) && !ALLOWED.has(norm) && !isInsideConstant(node)) {
      findings.push({
        ruleId: 'PY-Q05',
        line: node.startPosition.row + 1,
        column: node.startPosition.column,
        message: `Magic number: ${raw} — assign it to a named constant`,
      });
    }
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walk(c, findings);
  }
}

export const pyQ05MagicNumbers: PythonRule = {
  id: 'PY-Q05',
  title: 'No magic numbers',
  category: 'quality',
  check(tree, _source, _options) {
    const findings: PythonFinding[] = [];
    walk(tree.rootNode, findings);
    return findings;
  },
};
