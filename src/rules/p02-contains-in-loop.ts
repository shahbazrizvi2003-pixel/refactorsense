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
 * Scope: variable sets are built per method/constructor (and per class for
 * fields), so a Set named `items` in one method is not confused with a List
 * named `items` in another method (task 1.6).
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

/** Type bodies: their members form a new scope. */
const BODY_TYPES = new Set([
  'class_body',
  'interface_body',
  'enum_body',
  'record_body',
  'annotation_type_body',
]);

const TYPE_TYPES = new Set([
  'class_declaration',
  'interface_declaration',
  'enum_declaration',
  'record_declaration',
  'annotation_type_declaration',
]);

/** Types that should be flagged when used as a .contains() receiver in a loop. */
const LIST_TYPES = new Set([
  'List', 'ArrayList', 'LinkedList', 'Vector',
]);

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
  // Qualified: java.util.List, java.util.ArrayList
  if (node.type === 'scoped_type_identifier') {
    const last = node.child(node.childCount - 1);
    return last ? LIST_TYPES.has(last.text) : false;
  }
  return false;
}

function addDeclaredNames(declaration: Node, vars: Set<string>, shadowed: Set<string>): void {
  const typeNode = declaration.child(0);
  const isList = typeNode ? isListType(typeNode) : false;
  for (let i = 0; i < declaration.childCount; i++) {
    const c = declaration.child(i);
    if (c?.type !== 'variable_declarator') continue;
    const name = c.childForFieldName('name');
    if (!name) continue;
    if (isList) vars.add(name.text);
    else shadowed.add(name.text);
  }
}

/** Collects List-typed fields declared directly in a type body. */
function collectFieldVars(body: Node, vars: Set<string>): void {
  for (let i = 0; i < body.childCount; i++) {
    const c = body.child(i);
    const typeNode = c?.child(0);
    if (c?.type === 'field_declaration' && typeNode && isListType(typeNode)) {
      for (let j = 0; j < c.childCount; j++) {
        const d = c.child(j);
        if (d?.type !== 'variable_declarator') continue;
        const name = d.childForFieldName('name');
        if (name) vars.add(name.text);
      }
    }
  }
}

/**
 * Collects List-typed locals/parameters in a method and records non-List
 * declarations that shadow a field with the same name.
 */
function collectMethodVars(node: Node, vars: Set<string>, shadowed: Set<string>): void {
  if (node.type === 'local_variable_declaration') {
    addDeclaredNames(node, vars, shadowed);
  }
  if (node.type === 'formal_parameter') {
    const typeNode = node.childForFieldName('type');
    const name = node.childForFieldName('name');
    if (name) {
      if (typeNode && isListType(typeNode)) vars.add(name.text);
      else shadowed.add(name.text);
    }
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (!c) continue;
    if (METHOD_TYPES.has(c.type) || TYPE_TYPES.has(c.type) || BODY_TYPES.has(c.type)) continue;
    if (c.type === 'lambda_expression') continue;
    collectMethodVars(c, vars, shadowed);
  }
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

  // Only simple identifiers: `found.contains(x)`. `this.field.contains(x)` is
  // skipped (conservative — false negative preferred, D3).
  if (obj.type === 'identifier') return obj.text;
  return null;
}

function walkLoopBody(node: Node, listVars: Set<string>, findings: Finding[]): void {
  // A nested type has its own fields/methods; never leak the outer scope in.
  if (TYPE_TYPES.has(node.type) || BODY_TYPES.has(node.type)) return;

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

/** Check one method/initializer with the class fields plus its own locals. */
function checkScope(scopeNode: Node, fieldVars: Set<string>, findings: Finding[]): void {
  const vars = new Set<string>(fieldVars);
  const shadowed = new Set<string>();
  collectMethodVars(scopeNode, vars, shadowed);
  for (const name of shadowed) vars.delete(name);
  if (vars.size === 0) return;
  walkTree(scopeNode, vars, findings);
}

/** Top-level: find type bodies, collect their fields, then check each scope. */
function walkRoot(node: Node, findings: Finding[]): void {
  if (BODY_TYPES.has(node.type)) {
    const fieldVars = new Set<string>();
    collectFieldVars(node, fieldVars);

    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (c && METHOD_TYPES.has(c.type)) checkScope(c, fieldVars, findings);
      if (c && (c.type === 'block' || c.type === 'static_initializer')) {
        checkScope(c, fieldVars, findings);
      }
    }

    // Recurse so nested member types and local/anonymous classes are checked
    // with their own fields instead of being skipped.
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (c) walkRoot(c, findings);
    }
    return;
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkRoot(c, findings);
  }
}

export const p02ContainsInLoop: Rule = {
  id: 'RS-P02',
  title: 'No contains() on a list inside a loop',
  category: 'performance',
  check(tree, _source, _options) {
    const findings: Finding[] = [];
    walkRoot(tree.rootNode, findings);
    return findings;
  },
};
