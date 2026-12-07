import type { Node } from 'web-tree-sitter';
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
 * Walks the parse tree and collects ERROR and MISSING nodes.
 *
 * Tree-sitter does not produce messages; the message is derived from the
 * error node's position and the surrounding source text.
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
    if (child) {
      collectErrorNodes(child, errors);
    }
  }
}

export async function checkSyntax(source: string): Promise<SyntaxCheckResult> {
  const tree = await parseJava(source);
  const errors: SyntaxError[] = [];
  collectErrorNodes(tree.rootNode, errors);
  return { ok: !tree.rootNode.hasError && errors.length === 0, errors };
}
