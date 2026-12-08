import type { Node } from 'web-tree-sitter';
import type { Finding, Rule } from './rule';

const LOOP_TYPES = new Set([
  'for_statement',
  'enhanced_for_statement',
  'while_statement',
  'do_statement',
]);

// Wrapper types that trigger autoboxing when assigned numeric values
const WRAPPER_TYPES = new Set([
  'Integer', 'Long', 'Double', 'Float', 'Short', 'Byte', 'Character', 'Boolean',
]);

/**
 * Collects the names of wrapper-typed local variables declared anywhere in the
 * given subtree (before the loop body is walked).
 */
function collectWrapperVars(node: Node, vars: Set<string>): void {
  if (node.type === 'local_variable_declaration') {
    const typeNode = node.child(0);
    if (typeNode && WRAPPER_TYPES.has(typeNode.text)) {
      for (let i = 0; i < node.childCount; i++) {
        const c = node.child(i);
        if (c?.type === 'variable_declarator') {
          const nameNode = c.childForFieldName('name');
          if (nameNode) vars.add(nameNode.text);
        }
      }
    }
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) collectWrapperVars(c, vars);
  }
}

function isWrapperAssignment(node: Node, wrapperVars: Set<string>): boolean {
  if (node.type !== 'assignment_expression') return false;
  const left = node.childForFieldName('left');
  if (!left) return false;
  return wrapperVars.has(left.text);
}

function walkLoopBody(node: Node, wrapperVars: Set<string>, findings: Finding[]): void {
  if (isWrapperAssignment(node, wrapperVars)) {
    const left = node.childForFieldName('left');
    findings.push({
      ruleId: 'RS-P03',
      line: node.startPosition.row + 1,
      column: node.startPosition.column,
      message: `Autoboxing: wrapper variable '${left?.text ?? '?'}' updated inside a loop — use a primitive type`,
    });
    return;
  }
  if (LOOP_TYPES.has(node.type)) {
    walkLoopBody(node, wrapperVars, findings);
    return;
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkLoopBody(c, wrapperVars, findings);
  }
}

function walkTree(node: Node, wrapperVars: Set<string>, findings: Finding[]): void {
  if (LOOP_TYPES.has(node.type)) {
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (c) walkLoopBody(c, wrapperVars, findings);
    }
    return;
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkTree(c, wrapperVars, findings);
  }
}

export const p03AutoboxingLoop: Rule = {
  id: 'RS-P03',
  title: 'No autoboxing inside a loop',
  category: 'performance',
  check(tree, _source, _options) {
    const wrapperVars = new Set<string>();
    collectWrapperVars(tree.rootNode, wrapperVars);
    const findings: Finding[] = [];
    if (wrapperVars.size > 0) {
      walkTree(tree.rootNode, wrapperVars, findings);
    }
    return findings;
  },
};
