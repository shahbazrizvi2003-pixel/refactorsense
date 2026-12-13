import type { Node } from 'web-tree-sitter';
import type { Finding, Rule } from './rule';

/**
 * RS-P01 — No string concatenation (+/+=) on a String variable inside a loop.
 *
 * Heuristic: prefer false negative over false positive.
 * We only flag when the left-hand side variable is known to be a String,
 * determined by its declaration in the SAME method/constructor.
 * String fields are included. If the type is unknown we do not flag.
 *
 * Variable scoping: sets are built per method body so that the same name
 * in two different methods does not cross-contaminate (task 1.6).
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

/** Type bodies form their own field scope. */
const BODY_TYPES = new Set([
  'class_body',
  'interface_body',
  'enum_body',
  'record_body',
  'annotation_type_body',
]);

/** Collect String-typed variables from locals and parameters within a subtree. */
function collectStringVars(node: Node, vars: Set<string>, shadowedByNonString: Set<string>): void {
  // local variable: String name = ...
  if (node.type === 'local_variable_declaration') {
    const typeNode = node.child(0);
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (c?.type === 'variable_declarator') {
        const nm = c.childForFieldName('name');
        if (!nm) continue;
        if (typeNode?.text === 'String') {
          vars.add(nm.text);
        } else {
          // Non-String local shadows any String field with same name
          shadowedByNonString.add(nm.text);
        }
      }
    }
  }
  // formal parameter: String name — or non-String param that shadows field
  if (node.type === 'formal_parameter') {
    const typeNode = node.childForFieldName('type');
    const nm = node.childForFieldName('name');
    if (nm) {
      if (typeNode?.text === 'String') {
        vars.add(nm.text);
      } else {
        shadowedByNonString.add(nm.text);
      }
    }
  }
  // Recurse but do NOT descend into nested methods or type bodies.
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (
      c &&
      !METHOD_TYPES.has(c.type) &&
      !BODY_TYPES.has(c.type) &&
      c.type !== 'lambda_expression'
    ) {
      collectStringVars(c, vars, shadowedByNonString);
    }
  }
}

/** Collect String-typed fields from the class body. */
function collectStringFields(classBody: Node, vars: Set<string>): void {
  for (let i = 0; i < classBody.childCount; i++) {
    const c = classBody.child(i);
    if (c?.type !== 'field_declaration') continue;
    const typeNode = c.child(0);
    if (typeNode?.text === 'String') {
      for (let j = 0; j < c.childCount; j++) {
        const d = c.child(j);
        if (d?.type === 'variable_declarator') {
          const nm = d.childForFieldName('name');
          if (nm) vars.add(nm.text);
        }
      }
    }
  }
}

function isStringConcat(node: Node, stringVars: Set<string>): boolean {
  if (node.type !== 'assignment_expression') return false;
  const op    = node.childForFieldName('operator');
  const left  = node.childForFieldName('left');
  const right = node.childForFieldName('right');
  if (!op || !left || !right) return false;

  const leftName = left.text;

  if (op.type === '+=') {
    return stringVars.has(leftName);
  }
  if (op.type === '=') {
    if (
      right.type === 'binary_expression' &&
      right.childForFieldName('operator')?.type === '+'
    ) {
      return stringVars.has(leftName);
    }
  }
  return false;
}

function walkLoopBody(node: Node, stringVars: Set<string>, findings: Finding[]): void {
  // A nested type has its own fields; do not use the outer method's vars.
  if (BODY_TYPES.has(node.type)) return;

  if (isStringConcat(node, stringVars)) {
    findings.push({
      ruleId: 'RS-P01',
      line: node.startPosition.row + 1,
      column: node.startPosition.column,
      message: `String concatenation inside a loop on '${node.childForFieldName('left')?.text ?? '?'}' — use StringBuilder instead`,
    });
    return;
  }
  if (LOOP_TYPES.has(node.type)) { walkTree(node, stringVars, findings); return; }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkLoopBody(c, stringVars, findings);
  }
}

function walkTree(node: Node, stringVars: Set<string>, findings: Finding[]): void {
  if (BODY_TYPES.has(node.type)) return;
  if (LOOP_TYPES.has(node.type)) {
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (c) walkLoopBody(c, stringVars, findings);
    }
    return;
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkTree(c, stringVars, findings);
  }
}

/** Walk a single method/constructor body with its own scoped var set. */
function checkMethod(methodNode: Node, fieldVars: Set<string>, findings: Finding[]): void {
  const vars = new Set<string>(fieldVars);
  const shadowed = new Set<string>();
  collectStringVars(methodNode, vars, shadowed);
  // Remove any field vars that are shadowed by a non-String param/local
  for (const name of shadowed) vars.delete(name);
  if (vars.size === 0) return;
  walkTree(methodNode, vars, findings);
}

/** Top-level: find all type bodies, collect fields, then check each scope. */
function walkRoot(node: Node, findings: Finding[]): void {
  if (BODY_TYPES.has(node.type)) {
    // Collect fields declared directly in this type
    const fieldVars = new Set<string>();
    collectStringFields(node, fieldVars);
    // Check every method/constructor and initializer in this type
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (!c) continue;
      if (METHOD_TYPES.has(c.type) || c.type === 'block' || c.type === 'static_initializer') {
        checkMethod(c, fieldVars, findings);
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

export const p01StringConcatLoop: Rule = {
  id: 'RS-P01',
  title: 'No string concatenation in a loop',
  category: 'performance',
  check(tree, _source, _options) {
    const findings: Finding[] = [];
    walkRoot(tree.rootNode, findings);
    return findings;
  },
};
