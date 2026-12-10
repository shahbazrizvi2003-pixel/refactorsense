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
  // Recurse but do NOT descend into nested methods (lambdas etc.)
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c && !METHOD_TYPES.has(c.type)) collectStringVars(c, vars, shadowedByNonString);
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

/** Top-level: find all class bodies, collect fields, then check each method. */
function walkRoot(node: Node, findings: Finding[]): void {
  if (node.type === 'class_body') {
    // Collect fields declared in this class
    const fieldVars = new Set<string>();
    collectStringFields(node, fieldVars);
    // Check every method/constructor in this class
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (c && METHOD_TYPES.has(c.type)) {
        checkMethod(c, fieldVars, findings);
      }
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
