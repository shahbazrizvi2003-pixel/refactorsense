import type { Node } from 'web-tree-sitter';
import type { PythonFinding, PythonRule } from './rule-python';

/**
 * PY-P01 — No string concatenation (+/+=) on a string variable inside a loop.
 *
 * Heuristic: prefer false negative over false positive.
 * We only flag when the left-hand side is KNOWN to be a string in the same
 * function. If the type is unknown, we do not flag (D15).
 *
 * Per-function scoping (task 1.9): variable sets are built per function so
 * the same name in two functions does not cross-contaminate.
 *
 * String detection: s = "", s = f"...", s = str(...), s: str = "",
 * s = "a" "b" (concatenated string literals).
 *
 * Not flagged: numeric +=, list += [x] (D14 — list append is not string concat).
 */

const LOOP_TYPES = new Set(['for_statement', 'while_statement']);
const FUNCTION_TYPES = new Set(['function_definition']);

/** Returns true if the node is a string-producing expression. */
function isStringExpression(node: Node): boolean {
  if (!node) return false;
  // "" or '' literal
  if (node.type === 'string') return true;
  // f"..." formatted string
  if (node.type === 'interpolated_string' || node.type === 'fstring') return true;
  // str(...)
  if (node.type === 'call') {
    const fn = node.childForFieldName('function');
    if (fn?.text === 'str') return true;
  }
  // concatenated literals: "a" "b"
  if (node.type === 'concatenated_string') return true;
  return false;
}

/**
 * Collect string-typed variable names from locals and type-annotated params
 * within a function body. Does NOT descend into nested function definitions.
 */
function collectStringVars(node: Node, vars: Set<string>): void {
  // s = "" | s = f"..." | s = str(...) | s = "a" "b"
  if (node.type === 'assignment') {
    const left  = node.childForFieldName('left');
    const right = node.childForFieldName('right');
    if (left?.type === 'identifier' && right && isStringExpression(right)) {
      vars.add(left.text);
    }
    // s: str = ""
    const type = node.childForFieldName('type');
    if (left?.type === 'identifier' && type?.text === 'str') {
      vars.add(left.text);
    }
  }
  // def m(s: str)
  if (node.type === 'typed_parameter') {
    const typeNode = node.childForFieldName('type');
    if (typeNode?.text === 'str') {
      const name = node.child(0);
      if (name?.type === 'identifier') vars.add(name.text);
    }
  }
  // Recurse but NOT into nested functions
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c && !FUNCTION_TYPES.has(c.type)) collectStringVars(c, vars);
  }
}

function isStringConcat(node: Node, stringVars: Set<string>): boolean {
  // augmented_assignment: s += something
  if (node.type === 'augmented_assignment') {
    const op   = node.childForFieldName('operator');
    const left = node.childForFieldName('left');
    if (op?.type === '+=' && left?.type === 'identifier') {
      return stringVars.has(left.text);
    }
  }
  // assignment: s = s + something
  if (node.type === 'assignment') {
    const left  = node.childForFieldName('left');
    const right = node.childForFieldName('right');
    if (
      left?.type === 'identifier' &&
      right?.type === 'binary_operator' &&
      right.childForFieldName('operator')?.type === '+' &&
      stringVars.has(left.text)
    ) {
      return true;
    }
  }
  return false;
}

function walkLoopBody(node: Node, stringVars: Set<string>, findings: PythonFinding[]): void {
  if (isStringConcat(node, stringVars)) {
    const left = node.childForFieldName('left');
    findings.push({
      ruleId: 'PY-P01',
      line: node.startPosition.row + 1,
      column: node.startPosition.column,
      message: `String concatenation inside a loop on '${left?.text ?? '?'}' — use a list and "".join() instead`,
    });
    return;
  }
  if (LOOP_TYPES.has(node.type)) { walkTree(node, stringVars, findings); return; }
  // Do not descend into nested function definitions
  if (FUNCTION_TYPES.has(node.type)) return;
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkLoopBody(c, stringVars, findings);
  }
}

function walkTree(node: Node, stringVars: Set<string>, findings: PythonFinding[]): void {
  if (LOOP_TYPES.has(node.type)) {
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (c) walkLoopBody(c, stringVars, findings);
    }
    return;
  }
  if (FUNCTION_TYPES.has(node.type)) return; // handled by checkFunction
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkTree(c, stringVars, findings);
  }
}

/** Check a single function with its own scoped variable set. */
function checkFunction(funcNode: Node, findings: PythonFinding[]): void {
  const vars = new Set<string>();
  collectStringVars(funcNode, vars);
  if (vars.size === 0) return;
  // Walk the body, not the function_definition node: walkTree returns
  // immediately on function_definition so it would skip the whole function.
  const body = funcNode.childForFieldName('body');
  if (body) walkTree(body, vars, findings);
}

/** Top-level walk: find all function definitions and check each one. */
function walkRoot(node: Node, findings: PythonFinding[]): void {
  if (FUNCTION_TYPES.has(node.type)) {
    checkFunction(node, findings);
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walkRoot(c, findings);
  }
}

export const pyP01StringConcatLoop: PythonRule = {
  id: 'PY-P01',
  title: 'No string concatenation in a loop',
  category: 'performance',
  check(tree, _source, _options) {
    const findings: PythonFinding[] = [];
    walkRoot(tree.rootNode, findings);
    return findings;
  },
};
