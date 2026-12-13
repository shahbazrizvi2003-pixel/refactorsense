import type { Node } from 'web-tree-sitter';
import type { Finding, Rule, RuleOptions } from './rule';

const DEFAULT_MAX = 10;

// Each of these node types adds 1 to the complexity count
const DECISION_TYPES = new Set([
  'if_statement',
  'for_statement',
  'enhanced_for_statement',
  'while_statement',
  'do_statement',
  'catch_clause',
  '&&',
  '||',
  '?',                  // ternary
]);

function countDecisions(node: Node): number {
  // A nested type (member, local or anonymous class) is measured on its own;
  // its branches must not inflate the enclosing method.
  if (node.type === 'class_body') return 0;

  let count = 0;
  if (node.type === 'switch_label') {
    // `default:` is not a branch; only `case ...:` labels are.
    if (/^\s*case\b/.test(node.text)) count++;
  } else if (DECISION_TYPES.has(node.type)) {
    count++;
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) count += countDecisions(c);
  }
  return count;
}

function walk(node: Node, max: number, findings: Finding[]): void {
  if (node.type === 'method_declaration' || node.type === 'constructor_declaration') {
    const complexity = 1 + countDecisions(node);
    if (complexity > max) {
      findings.push({
        ruleId: 'RS-Q07',
        line: node.startPosition.row + 1,
        column: node.startPosition.column,
        message: `Cyclomatic complexity is ${complexity} (max ${max})`,
      });
    }
  }
  for (let i = 0; i < node.childCount; i++) {
    const c = node.child(i);
    if (c) walk(c, max, findings);
  }
}

export const q07CyclomaticComplexity: Rule = {
  id: 'RS-Q07',
  title: 'Cyclomatic complexity limit',
  category: 'quality',
  check(tree, _source, options: RuleOptions) {
    const max = options.maxComplexity ?? DEFAULT_MAX;
    const findings: Finding[] = [];
    walk(tree.rootNode, max, findings);
    return findings;
  },
};
