import type { Node } from 'web-tree-sitter';
import type { Finding, Rule } from './rule';

/**
 * RS-P03 — No wrapper type (Integer, Long, Double) updated inside a loop.
 *
 * Heuristic: prefer false negative over false positive.
 * Only flags Integer, Long, Double (the PRD list, D4).
 * Boolean and Character are excluded.
 * Variable scoping: per-method, so the same name in two methods
 * does not cross-contaminate (task 1.6).
 */

const LOOP_TYPES = new Set([
  'for_statement',
  'enhanced_for_statement',
  'while_statement',
  'do_statement',
]);

const METHOD_TYPES = new Set([
  'method_declaration',
  'constructor_declaration',
]);

// D4: only Integer, Long, Double (PRD list)
const WRAPPER_TYPES = new Set(['Integer', 'Long', 'Double']);

function isWrapperType(typeNode: Node | null): boolean {
  if (!typeNode) return false;
  return WRAPPER_TYPES.has(typeNode.text);
}

/** Collect wrapper-typed variable names within a method subtree only. */
function collectWrapperVars(node: Node, vars: Set<string>): void {
  if (node.type === 'local_variable_declaration') {
    const typeNode = node.child(0);
    if (typeNode && isWrapperType(typeNode)) {
      for (let i = 0; i < node.childCount; i++) {
        const c = node.child(i);
        if (c?.type === 'variable_declarator') {
          const nm = c.childForFieldName('name');
          if (nm) vars.add(nm.text);
        }
      }
    }
  }
  // Recurse but NOT into nested methods
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c && !METHOD_TYPES.has(c.type)) collectWrapperVars(c, vars);
  }
}

function isWrapperAssignment(node: Node, wrapperVars: Set<string>): boolean {
  if (node.type === 'assignment_expression') {
    const left = node.childForFieldName('left');
    if (left && wrapperVars.has(left.text)) return true;
  }
  // c++ or c-- (update_expression)
  if (node.type === 'update_expression') {
    // child 0 is identifier (pre-increment) or last child (post-increment)
    const id = node.child(0);
    if (id?.type === 'identifier' && wrapperVars.has(id.text)) return true;
    const last = node.child(node.childCount - 1);
    if (last?.type === 'identifier' && wrapperVars.has(last.text)) return true;
  }
  return false;
}

function walkLoopBody(node: Node, wrapperVars: Set<string>, findings: Finding[]): void {
  if (isWrapperAssignment(node, wrapperVars)) {
    const left = node.type === 'assignment_expression'
      ? node.childForFieldName('left')
      : (node.child(0)?.type === 'identifier' ? node.child(0) : node.child(node.childCount - 1));
    findings.push({
      ruleId: 'RS-P03',
      line: node.startPosition.row + 1,
      column: node.startPosition.column,
      message: `Autoboxing: wrapper variable '${left?.text ?? '?'}' updated inside a loop — use a primitive type`,
    });
    return;
  }
  if (LOOP_TYPES.has(node.type)) { walkTree(node, wrapperVars, findings); return; }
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

function checkMethod(methodNode: Node, findings: Finding[]): void {
  const vars = new Set<string>();
  collectWrapperVars(methodNode, vars);
  if (vars.size === 0) return;
  walkTree(methodNode, vars, findings);
}

function walkRoot(node: Node, findings: Finding[]): void {
  if (METHOD_TYPES.has(node.type)) {
    checkMethod(node, findings);
    return;
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkRoot(c, findings);
  }
}

export const p03AutoboxingLoop: Rule = {
  id: 'RS-P03',
  title: 'No autoboxing inside a loop',
  category: 'performance',
  check(tree, _source, _options) {
    const findings: Finding[] = [];
    walkRoot(tree.rootNode, findings);
    return findings;
  },
};
