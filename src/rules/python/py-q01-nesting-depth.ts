import type { Node } from 'web-tree-sitter';
import type { PythonFinding, PythonRule, PythonRuleOptions } from './rule-python';

const NESTING_TYPES = new Set([
  'if_statement', 'for_statement', 'while_statement',
  'try_statement', 'with_statement', 'match_statement',
]);

function walk(node: Node, depth: number, max: number, findings: PythonFinding[]): void {
  const isNesting = NESTING_TYPES.has(node.type);
  const next = isNesting ? depth + 1 : depth;
  if (isNesting && next > max) {
    findings.push({
      ruleId: 'PY-Q01',
      line: node.startPosition.row + 1,
      column: node.startPosition.column,
      message: `Nesting depth ${next} exceeds maximum of ${max}`,
    });
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walk(c, next, max, findings);
  }
}

export const pyQ01NestingDepth: PythonRule = {
  id: 'PY-Q01',
  title: 'Nesting depth limit',
  category: 'quality',
  check(tree, _source, options: PythonRuleOptions) {
    const max = options.maxNestingDepth ?? 3;
    const findings: PythonFinding[] = [];
    walk(tree.rootNode, 0, max, findings);
    return findings;
  },
};
