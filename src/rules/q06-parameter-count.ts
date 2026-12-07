import type { Node } from 'web-tree-sitter';
import type { Finding, Rule, RuleOptions } from './rule';

const DEFAULT_MAX = 4;

function walk(node: Node, max: number, findings: Finding[]): void {
  if (node.type === 'method_declaration' || node.type === 'constructor_declaration') {
    const params = node.childForFieldName('parameters');
    if (params) {
      // Count only formal_parameter and spread_parameter children (not punctuation)
      let count = 0;
      for (let i = 0; i < params.childCount; i++) {
        const c = params.child(i);
        if (
          c &&
          (c.type === 'formal_parameter' ||
            c.type === 'spread_parameter' ||
            c.type === 'receiver_parameter')
        ) {
          count++;
        }
      }
      if (count > max) {
        findings.push({
          ruleId: 'RS-Q06',
          line: node.startPosition.row + 1,
          column: node.startPosition.column,
          message: `Method has ${count} parameters (max ${max})`,
        });
      }
    }
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walk(c, max, findings);
  }
}

export const q06ParameterCount: Rule = {
  id: 'RS-Q06',
  title: 'Parameter count limit',
  category: 'quality',
  check(tree, _source, options: RuleOptions) {
    const max = options.maxParameters ?? DEFAULT_MAX;
    const findings: Finding[] = [];
    walk(tree.rootNode, max, findings);
    return findings;
  },
};
