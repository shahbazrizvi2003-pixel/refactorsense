import type { Node } from 'web-tree-sitter';
import type { PythonFinding, PythonRule } from './rule-python';

function collectImports(node: Node): Array<{ name: string; line: number }> {
  const imports: Array<{ name: string; line: number }> = [];
  if (node.type === 'import_statement') {
    // import os, sys
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (c?.type === 'dotted_name' || c?.type === 'identifier') {
        const parts = c.text.split('.');
        imports.push({ name: parts[parts.length - 1], line: node.startPosition.row + 1 });
      }
    }
  } else if (node.type === 'import_from_statement') {
    // from os import path, getcwd
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (c?.type === 'dotted_name' || c?.type === 'identifier') {
        // skip the module name (before 'import' keyword)
        const prevSibling = node.child(i - 1);
        if (prevSibling?.type === 'import') {
          imports.push({ name: c.text, line: node.startPosition.row + 1 });
        }
      }
    }
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) imports.push(...collectImports(c));
  }
  return imports;
}

function collectUsedNames(node: Node, importLines: Set<number>, used: Set<string>): void {
  if (node.type === 'import_statement' || node.type === 'import_from_statement') return;
  if (node.type === 'identifier') {
    const line = node.startPosition.row + 1;
    if (!importLines.has(line)) used.add(node.text);
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) collectUsedNames(c, importLines, used);
  }
}

export const pyQ04UnusedImports: PythonRule = {
  id: 'PY-Q04',
  title: 'No unused imports',
  category: 'quality',
  check(tree, _source, _options) {
    const imports = collectImports(tree.rootNode);
    if (!imports.length) return [];
    const importLines = new Set(imports.map(i => i.line));
    const used = new Set<string>();
    collectUsedNames(tree.rootNode, importLines, used);
    const findings: PythonFinding[] = [];
    for (const imp of imports) {
      if (!used.has(imp.name)) {
        findings.push({
          ruleId: 'PY-Q04',
          line: imp.line,
          column: 0,
          message: `Unused import: '${imp.name}'`,
        });
      }
    }
    return findings;
  },
};
