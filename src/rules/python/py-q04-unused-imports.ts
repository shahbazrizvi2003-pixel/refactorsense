import type { Node } from 'web-tree-sitter';
import type { PythonFinding, PythonRule } from './rule-python';

/**
 * Collects the names a statement binds.
 *
 * Handles:
 *   import os, sys
 *   import numpy as np              → binds `np`
 *   from os import path, getcwd
 *   from os import path as p        → binds `p`
 *   from os.path import *           → skipped (unknown set of names)
 */
function lastPart(text: string): string {
  const parts = text.split('.');
  return parts[parts.length - 1] ?? '';
}

function pushName(
  imports: Array<{ name: string; line: number }>,
  name: string,
  line: number
): void {
  if (!name || name === '*') return;
  imports.push({ name, line });
}

function collectImports(node: Node, imports: Array<{ name: string; line: number }>): void {
  if (node.type === 'import_statement') {
    const line = node.startPosition.row + 1;
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (!c) continue;
      if (c.type === 'dotted_name' || c.type === 'identifier') {
        pushName(imports, lastPart(c.text), line);
      } else if (c.type === 'aliased_import') {
        const alias = c.childForFieldName('alias');
        const original = c.childForFieldName('name');
        pushName(imports, alias?.text ?? lastPart(original?.text ?? ''), line);
      }
    }
  } else if (node.type === 'import_from_statement') {
    const line = node.startPosition.row + 1;
    let afterImport = false;
    for (let i = 0; i < node.childCount; i++) {
      const c = node.child(i);
      if (!c) continue;
      if (c.type === 'import') {
        afterImport = true;
        continue;
      }
      if (!afterImport) continue; // module name before `import`
      if (c.type === 'dotted_name' || c.type === 'identifier') {
        pushName(imports, c.text, line);
      } else if (c.type === 'aliased_import') {
        const alias = c.childForFieldName('alias');
        const original = c.childForFieldName('name');
        pushName(imports, alias?.text ?? lastPart(original?.text ?? ''), line);
      }
      // wildcard_import / `*` is skipped (unknown names)
    }
  }

  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) collectImports(c, imports);
  }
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
    const imports: Array<{ name: string; line: number }> = [];
    collectImports(tree.rootNode, imports);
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
