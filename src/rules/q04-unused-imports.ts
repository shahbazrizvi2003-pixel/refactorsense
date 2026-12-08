import type { Node } from 'web-tree-sitter';
import type { Finding, Rule } from './rule';

/**
 * Collects the simple name from an import declaration.
 * e.g. "import java.util.ArrayList;" → "ArrayList"
 * Wildcard imports (import java.util.*) are skipped — we can't resolve them.
 */
function importSimpleName(node: Node): { name: string; line: number } | null {
  // child(0) = "import" keyword, child(1) = scoped_identifier or identifier
  const pathNode = node.child(1);
  if (!pathNode) return null;
  const text = pathNode.text.trim();
  if (text.endsWith('*')) return null; // wildcard import — skip
  const parts = text.split('.');
  const name = parts[parts.length - 1];
  if (!name) return null;
  return { name, line: node.startPosition.row + 1 };
}

/**
 * Collects all identifier text nodes in the file body (excluding import lines).
 */
function collectUsedNames(node: Node, importLines: Set<number>, used: Set<string>): void {
  if (node.type === 'import_declaration') return; // skip import lines themselves
  if (node.type === 'type_identifier' || node.type === 'identifier') {
    // Only count identifiers that are NOT on an import line
    const line = node.startPosition.row + 1;
    if (!importLines.has(line)) {
      used.add(node.text);
    }
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) collectUsedNames(c, importLines, used);
  }
}

function walk(node: Node, findings: Finding[]): void {
  // First pass: gather imports and their simple names
  const imports: Array<{ line: number; name: string }> = [];
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (!c || c.type !== 'import_declaration') continue;
    const imp = importSimpleName(c);
    if (imp) {
      imports.push(imp);
    }
  }

  if (imports.length === 0) return;

  // Second pass: collect all identifiers used in the rest of the file
  const importLines = new Set(imports.map(i => i.line));
  const used = new Set<string>();
  collectUsedNames(node, importLines, used);

  // Report any imported name that never appears in the body
  for (const imp of imports) {
    if (!used.has(imp.name)) {
      findings.push({
        ruleId: 'RS-Q04',
        line: imp.line,
        column: 0,
        message: `Unused import: ${imp.name}`,
      });
    }
  }
}

export const q04UnusedImports: Rule = {
  id: 'RS-Q04',
  title: 'No unused imports',
  category: 'quality',
  check(tree, _source, _options) {
    const findings: Finding[] = [];
    walk(tree.rootNode, findings);
    return findings;
  },
};
