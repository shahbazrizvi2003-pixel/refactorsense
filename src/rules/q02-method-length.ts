import type { Node } from 'web-tree-sitter';
import type { Finding, Rule, RuleOptions } from './rule';

const DEFAULT_MAX = 30;

function walk(node: Node, max: number, findings: Finding[]): void {
  if (node.type === 'method_declaration' || node.type === 'constructor_declaration') {
    const body = node.childForFieldName('body');
    if (body) {
      // Count lines inside the braces: end row of body minus start row minus 1
      // (excludes the opening and closing brace lines themselves)
      const startRow = body.startPosition.row;
      const endRow = body.endPosition.row;
      const bodyLines = endRow - startRow - 1;
      if (bodyLines > max) {
        findings.push({
          ruleId: 'RS-Q02',
          line: node.startPosition.row + 1,
          column: node.startPosition.column,
          message: `Method body is ${bodyLines} lines (max ${max})`,
        });
      }
    }
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walk(c, max, findings);
  }
}

export const q02MethodLength: Rule = {
  id: 'RS-Q02',
  title: 'Method length limit',
  category: 'quality',
  check(tree, _source, options: RuleOptions) {
    const max = options.maxMethodLines ?? DEFAULT_MAX;
    const findings: Finding[] = [];
    walk(tree.rootNode, max, findings);
    return findings;
  },
};
