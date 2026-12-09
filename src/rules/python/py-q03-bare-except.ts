import type { Node } from 'web-tree-sitter';
import type { PythonFinding, PythonRule } from './rule-python';

function walk(node: Node, findings: PythonFinding[]): void {
  // except_clause with no type = bare except:
  if (node.type === 'except_clause') {
    // A bare except has only "except" keyword and a block — no exception type
    let hasType = false;
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (!c) continue;
      // Skip keyword, colon, comment and body — anything else is an exception type
      if (c.type === 'except' || c.type === ':' || c.type === 'block' ||
          c.type === 'comment' || c.type === 'line_comment') continue;
      hasType = true;
    }
    if (!hasType) {
      findings.push({
        ruleId: 'PY-Q03',
        line: node.startPosition.row + 1,
        column: node.startPosition.column,
        message: 'Bare except: catches all exceptions — catch a specific exception type instead',
      });
    }
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walk(c, findings);
  }
}

export const pyQ03BareExcept: PythonRule = {
  id: 'PY-Q03',
  title: 'No bare except clauses',
  category: 'quality',
  check(tree, _source, _options) {
    const findings: PythonFinding[] = [];
    walk(tree.rootNode, findings);
    return findings;
  },
};
