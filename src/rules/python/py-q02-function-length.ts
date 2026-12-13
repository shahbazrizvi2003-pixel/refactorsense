import type { Node } from 'web-tree-sitter';
import type { PythonFinding, PythonRule, PythonRuleOptions } from './rule-python';

function walk(node: Node, max: number, findings: PythonFinding[]): void {
  if (node.type === 'function_definition') {
    const body = node.childForFieldName('body');
    if (body) {
      // The Python body block starts at the first statement (unlike Java,
      // where it starts at `{`), so both ends are inclusive.
      const lines = body.endPosition.row - body.startPosition.row + 1;
      if (lines > max) {
        const name = node.childForFieldName('name');
        findings.push({
          ruleId: 'PY-Q02',
          line: node.startPosition.row + 1,
          column: node.startPosition.column,
          message: `Function '${name?.text ?? '?'}' body is ${lines} lines (max ${max})`,
        });
      }
    }
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walk(c, max, findings);
  }
}

export const pyQ02FunctionLength: PythonRule = {
  id: 'PY-Q02',
  title: 'Function length limit',
  category: 'quality',
  check(tree, _source, options: PythonRuleOptions) {
    const max = options.maxFunctionLines ?? 30;
    const findings: PythonFinding[] = [];
    walk(tree.rootNode, max, findings);
    return findings;
  },
};
