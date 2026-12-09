import type { Node, Tree } from 'web-tree-sitter';
import { parseJava } from './java-parser';

export interface SyntaxError {
  /** 1-based line number */
  line: number;
  /** 0-based column number */
  column: number;
  message: string;
}

export interface SyntaxCheckResult {
  ok: boolean;
  errors: SyntaxError[];
}

/**
 * Walks any parse tree (Java or Python) and collects ERROR and MISSING nodes.
 * Tree-sitter does not produce error messages — the message is derived from
 * the error node's position.
 */
function collectErrorNodes(node: Node, errors: SyntaxError[]): void {
  if (node.type === 'ERROR' || node.isError || node.isMissing) {
    const kind = node.isMissing ? 'missing' : 'invalid';
    errors.push({
      line: node.startPosition.row + 1,
      column: node.startPosition.column,
      message: `Syntax error: ${kind} syntax near line ${node.startPosition.row + 1}`,
    });
  }
  for (let i = 0; i < node.childCount; i++) {
    const child = node.child(i);
    if (child) collectErrorNodes(child, errors);
  }
}

/**
 * Checks a pre-parsed tree for syntax errors.
 * Works for any language — pass in the result of parseJava() or parsePython().
 */
export function checkSyntaxFromTree(tree: Tree): SyntaxCheckResult {
  const errors: SyntaxError[] = [];
  collectErrorNodes(tree.rootNode, errors);
  return { ok: !tree.rootNode.hasError && errors.length === 0, errors };
}

/**
 * Convenience wrapper for Java: parses then checks.
 * Kept for backward compatibility with existing Java tests.
 */
export async function checkSyntax(source: string): Promise<SyntaxCheckResult> {
  const tree = await parseJava(source);
  return checkSyntaxFromTree(tree);
}
