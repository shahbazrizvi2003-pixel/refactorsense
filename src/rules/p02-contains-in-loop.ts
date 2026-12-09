import type { Node } from 'web-tree-sitter';
import type { Finding, Rule } from './rule';

/**
 * RS-P02 — No .contains() on a List inside a loop.
 *
 * Heuristic: prefer false negative over false positive.
 * We only flag when the receiver is a local variable, parameter, or field
 * declared in the same file with a known List type. Unknown types, method-call
 * results, Set, HashSet, TreeSet, Map, String, Collection and var are NOT
 * flagged (decisions D2, D3).
 *
 * Flagged types: List, ArrayList, LinkedList, Vector (and their generic forms).
 * Collection is NOT flagged (D2 — could be a Set underneath).
 */

const LOOP_TYPES = new Set([
  'for_statement',
  'enhanced_for_statement',
  'while_statement',
  'do_statement',
]);

/** Types that should be flagged when used as a .contains() receiver in a loop. */
const LIST_TYPES = new Set([
  'List', 'ArrayList', 'LinkedList', 'Vector',
]);

/**
 * Collects variable names declared with a List-family type anywhere in the
 * given subtree (locals, parameters, fields).
 */
function collectListVars(node: Node, vars: Set<string>): void {
  // local variable: List<X> name = ...
  if (node.type === 'local_variable_declaration') {
    const typeNode = node.child(0);
    if (typeNode && isListType(typeNode)) {
      for (let i = 0; i < node.childCount; i++) {
        const c = node.child(i);
        if (c?.type === 'variable_declarator') {
          const nameNode = c.childForFieldName('name');
          if (nameNode) vars.add(nameNode.text);
        }
      }
    }
  }
  // formal parameter: List<X> name
  if (node.type === 'formal_parameter') {
    const typeNode = node.childForFieldName('type');
    if (typeNode && isListType(typeNode)) {
      const nameNode = node.childForFieldName('name');
      if (nameNode) vars.add(nameNode.text);
    }
  }
  // field: List<X> name = ...
  if (node.type === 'field_declaration') {
    const typeNode = node.child(0);
    if (typeNode && isListType(typeNode)) {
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
    if (c) collectListVars(c, vars);
  }
}

/** Returns true if a type node represents a List-family type. */
function isListType(node: Node): boolean {
  // Generic: List<String>, ArrayList<...>
  if (node.type === 'generic_type') {
    const base = node.child(0);
    return base ? LIST_TYPES.has(base.text) : false;
  }
  // Raw: List, ArrayList
  if (node.type === 'type_identifier') {
    return LIST_TYPES.has(node.text);
  }
  return false;
}

/**
 * Returns the receiver name if this is a simple `receiver.contains(...)` call.
 * Returns null for method-call results like `getItems().contains(x)`.
 */
function getContainsReceiver(node: Node): string | null {
  if (node.type !== 'method_invocation') return null;
  const name = node.childForFieldName('name');
  if (name?.text !== 'contains') return null;

  const obj = node.childForFieldName('object');
  if (!obj) return null;

  // Only simple identifiers: `found.contains(x)` or `this.field.contains(x)` → not supported
  // For `this.field` we skip (conservative — false negative preferred)
  if (obj.type === 'identifier') return obj.text;

  // `this.identifier` — look through field_access
  // Skip for now (D3 — unknown receiver not flagged)
  return null;
}

function walkLoopBody(node: Node, listVars: Set<string>, findings: Finding[]): void {
  const receiver = getContainsReceiver(node);
  if (receiver !== null) {
    if (listVars.has(receiver)) {
      findings.push({
        ruleId: 'RS-P02',
        line: node.startPosition.row + 1,
        column: node.startPosition.column,
        message: `contains() on List '${receiver}' inside a loop — use a HashSet for O(1) lookup`,
      });
    }
    // If receiver is not in listVars, we don't flag (false negative preferred)
    return;
  }
  if (LOOP_TYPES.has(node.type)) {
    walkTree(node, listVars, findings);
    return;
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkLoopBody(c, listVars, findings);
  }
}

function walkTree(node: Node, listVars: Set<string>, findings: Finding[]): void {
  if (LOOP_TYPES.has(node.type)) {
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (c) walkLoopBody(c, listVars, findings);
    }
    return;
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkTree(c, listVars, findings);
  }
}

export const p02ContainsInLoop: Rule = {
  id: 'RS-P02',
  title: 'No contains() on a list inside a loop',
  category: 'performance',
  check(tree, _source, _options) {
    const listVars = new Set<string>();
    collectListVars(tree.rootNode, listVars);
    const findings: Finding[] = [];
    // Only proceed if we found at least one List-typed variable
    if (listVars.size > 0) {
      walkTree(tree.rootNode, listVars, findings);
    }
    return findings;
  },
};
