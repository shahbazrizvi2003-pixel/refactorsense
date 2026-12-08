import type { Node } from 'web-tree-sitter';
import type { Finding, Rule, RuleOptions } from './rule';

const DEFAULT_MAX = 3;

const NESTING_TYPES = new Set([
  'if_statement',
  'for_statement',
  'enhanced_for_statement',
  'while_statement',
  'do_statement',
  'switch_expression',
  'switch_statement',
  'try_statement',
  'synchronized_statement',
]);

function walk(node: Node, depth: number, max: number, findings: Finding[]): void {
  const isNesting = NESTING_TYPES.has(node.type);
  const nextDepth = isNesting ? depth + 1 : depth;

  if (isNesting && nextDepth > max) {
    findings.push({
      ruleId: 'RS-Q01',
      line: node.startPosition.row + 1,
      column: node.startPosition.column,
      message: `Nesting depth ${nextDepth} exceeds maximum of ${max}`,
    });
    // Still recurse to catch deeper violations
  }

  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walk(c, nextDepth, max, findings);
  }
}

export const q01NestingDepth: Rule = {
  id: 'RS-Q01',
  title: 'Nesting depth limit',
  category: 'quality',
  check(tree, _source, options: RuleOptions) {
    const max = options.maxNestingDepth ?? DEFAULT_MAX;
    const findings: Finding[] = [];
    walk(tree.rootNode, 0, max, findings);
    return findings;
  },
};
