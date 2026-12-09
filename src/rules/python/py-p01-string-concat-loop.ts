import type { Node } from 'web-tree-sitter';
import type { PythonFinding, PythonRule } from './rule-python';

const LOOP_TYPES = new Set(['for_statement', 'while_statement']);

function collectStringVars(node: Node, vars: Set<string>): void {
  // Look for: name = "" or name = ''
  if (node.type === 'assignment') {
    const right = node.childForFieldName('right');
    if (right?.type === 'string') {
      const left = node.childForFieldName('left');
      if (left?.type === 'identifier') vars.add(left.text);
    }
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) collectStringVars(c, vars);
  }
}

function walkBody(node: Node, stringVars: Set<string>, findings: PythonFinding[]): void {
  // augmented_assignment: s += something
  if (node.type === 'augmented_assignment') {
    const op  = node.childForFieldName('operator');
    const left = node.childForFieldName('left');
    if (op?.type === '+=' && left && stringVars.has(left.text)) {
      findings.push({
        ruleId: 'PY-P01',
        line: node.startPosition.row + 1,
        column: node.startPosition.column,
        message: `String concatenation with += inside a loop on '${left.text}' — use a list and "".join() instead`,
      });
      return;
    }
  }
  // assignment: s = s + something
  if (node.type === 'assignment') {
    const left  = node.childForFieldName('left');
    const right = node.childForFieldName('right');
    if (
      left && right &&
      stringVars.has(left.text) &&
      right.type === 'binary_operator' &&
      right.childForFieldName('operator')?.type === '+'
    ) {
      findings.push({
        ruleId: 'PY-P01',
        line: node.startPosition.row + 1,
        column: node.startPosition.column,
        message: `String concatenation with + inside a loop on '${left.text}' — use a list and "".join() instead`,
      });
      return;
    }
  }
  if (LOOP_TYPES.has(node.type)) { walkTree(node, stringVars, findings); return; }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkBody(c, stringVars, findings);
  }
}

function walkTree(node: Node, stringVars: Set<string>, findings: PythonFinding[]): void {
  if (LOOP_TYPES.has(node.type)) {
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (c) walkBody(c, stringVars, findings);
    }
    return;
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkTree(c, stringVars, findings);
  }
}

export const pyP01StringConcatLoop: PythonRule = {
  id: 'PY-P01',
  title: 'No string concatenation in a loop',
  category: 'performance',
  check(tree, _source, _options) {
    const stringVars = new Set<string>();
    collectStringVars(tree.rootNode, stringVars);
    const findings: PythonFinding[] = [];
    walkTree(tree.rootNode, stringVars, findings);
    return findings;
  },
};
