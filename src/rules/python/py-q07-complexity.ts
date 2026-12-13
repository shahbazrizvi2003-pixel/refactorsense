import type { Node } from 'web-tree-sitter';
import type { PythonFinding, PythonRule, PythonRuleOptions } from './rule-python';

// Each of these adds one independent path through the function.
// `with` is NOT a decision — it has no alternate branch.
const DECISION_TYPES = new Set([
  'if_statement', 'elif_clause',
  'for_statement', 'while_statement',
  'except_clause',
  'case_clause',          // match/case arm (Python 3.10+)
  'boolean_operator',     // and / or
  'conditional_expression', // ternary
]);

// Nested scopes are measured separately; they must not inflate the outer
// function's complexity.
const NESTED_SCOPE_TYPES = new Set([
  'function_definition',
  'class_definition',
  'lambda',
]);

function countDecisions(node: Node): number {
  let count = DECISION_TYPES.has(node.type) ? 1 : 0;
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (!c) continue;
    if (NESTED_SCOPE_TYPES.has(c.type)) continue;
    count += countDecisions(c);
  }
  return count;
}

function walk(node: Node, max: number, findings: PythonFinding[]): void {
  if (node.type === 'function_definition') {
    const complexity = 1 + countDecisions(node);
    if (complexity > max) {
      const name = node.childForFieldName('name');
      findings.push({
        ruleId: 'PY-Q07',
        line: node.startPosition.row + 1,
        column: node.startPosition.column,
        message: `Function '${name?.text ?? '?'}' has cyclomatic complexity ${complexity} (max ${max})`,
      });
    }
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walk(c, max, findings);
  }
}

export const pyQ07Complexity: PythonRule = {
  id: 'PY-Q07',
  title: 'Cyclomatic complexity limit',
  category: 'quality',
  check(tree, _source, options: PythonRuleOptions) {
    const max = options.maxComplexity ?? 10;
    const findings: PythonFinding[] = [];
    walk(tree.rootNode, max, findings);
    return findings;
  },
};
