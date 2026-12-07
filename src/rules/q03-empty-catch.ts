import type { Node } from 'web-tree-sitter';
import type { Finding, Rule } from './rule';

/**
 * Returns true if a block node contains no real statements.
 * A block with only `{` and `}` tokens (and optional comments) is empty.
 */
function isEmptyBlock(block: Node): boolean {
  for (let i = 0; i < block.childCount; i++) {
    const c = block.child(i);
    if (!c) continue;
    // Skip the braces and any comment nodes
    if (c.type === '{' || c.type === '}') continue;
    if (c.type === 'line_comment' || c.type === 'block_comment') continue;
    return false;
  }
  return true;
}

function walk(node: Node, findings: Finding[]): void {
  if (node.type === 'catch_clause') {
    // The last child of a catch_clause is its block body
    const body = node.childForFieldName('body');
    if (body && isEmptyBlock(body)) {
      findings.push({
        ruleId: 'RS-Q03',
        line: node.startPosition.row + 1,
        column: node.startPosition.column,
        message: 'Empty catch block — handle or at least log the exception',
      });
    }
    // Still recurse in case of nested try/catch
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walk(c, findings);
  }
}

export const q03EmptyCatch: Rule = {
  id: 'RS-Q03',
  title: 'No empty catch blocks',
  category: 'quality',
  check(tree, _source, _options) {
    const findings: Finding[] = [];
    walk(tree.rootNode, findings);
    return findings;
  },
};
