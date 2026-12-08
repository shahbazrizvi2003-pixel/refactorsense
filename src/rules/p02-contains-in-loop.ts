import type { Node } from 'web-tree-sitter';
import type { Finding, Rule } from './rule';

const LOOP_TYPES = new Set([
  'for_statement',
  'enhanced_for_statement',
  'while_statement',
  'do_statement',
]);

/**
 * Returns true if node is a method_invocation calling .contains(...)
 */
function isContainsCall(node: Node): boolean {
  if (node.type !== 'method_invocation') return false;
  const name = node.childForFieldName('name');
  return name?.text === 'contains';
}

function walkLoopBody(node: Node, findings: Finding[]): void {
  if (isContainsCall(node)) {
    findings.push({
      ruleId: 'RS-P02',
      line: node.startPosition.row + 1,
      column: node.startPosition.column,
      message: 'contains() inside a loop — use a HashSet for O(1) lookup instead',
    });
    return;
  }
  // Don't descend into nested loops — they are visited as top-level loops
  if (LOOP_TYPES.has(node.type)) {
    walkLoopBody(node, findings);
    return;
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkLoopBody(c, findings);
  }
}

function walkTree(node: Node, findings: Finding[]): void {
  if (LOOP_TYPES.has(node.type)) {
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (c) walkLoopBody(c, findings);
    }
    return;
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkTree(c, findings);
  }
}

export const p02ContainsInLoop: Rule = {
  id: 'RS-P02',
  title: 'No contains() on a list inside a loop',
  category: 'performance',
  check(tree, _source, _options) {
    const findings: Finding[] = [];
    walkTree(tree.rootNode, findings);
    return findings;
  },
};
