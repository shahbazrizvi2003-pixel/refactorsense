import type { Node } from 'web-tree-sitter';
import type { PythonFinding, PythonRule, PythonRuleOptions } from './rule-python';

function walk(node: Node, max: number, findings: PythonFinding[]): void {
  if (node.type === 'function_definition') {
    const params = node.childForFieldName('parameters');
    if (params) {
      let count = 0;
      for (let i = 0; i < params.childCount; i++) {
        const c = params.child(i);
        if (!c) continue;
        if (
          c.type === 'identifier' ||
          c.type === 'typed_parameter' ||
          c.type === 'default_parameter' ||
          c.type === 'typed_default_parameter' ||
          c.type === 'list_splat_pattern' ||
          c.type === 'dictionary_splat_pattern'
        ) count++;
      }
      // Subtract 'self' and 'cls'
      const firstParam = params.child(1);
      if (firstParam && (firstParam.text === 'self' || firstParam.text === 'cls')) count--;
      if (count > max) {
        const name = node.childForFieldName('name');
        findings.push({
          ruleId: 'PY-Q06',
          line: node.startPosition.row + 1,
          column: node.startPosition.column,
          message: `Function '${name?.text ?? '?'}' has ${count} parameters (max ${max})`,
        });
      }
    }
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walk(c, max, findings);
  }
}

export const pyQ06ParameterCount: PythonRule = {
  id: 'PY-Q06',
  title: 'Parameter count limit',
  category: 'quality',
  check(tree, _source, options: PythonRuleOptions) {
    const max = options.maxParameters ?? 4;
    const findings: PythonFinding[] = [];
    walk(tree.rootNode, max, findings);
    return findings;
  },
};
