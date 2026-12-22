/**
 * Pattern Registry and Evaluators for Cross-Domain Validation
 * 
 * Provides reusable pattern matching and evidence evaluation logic
 * that works uniformly across Java, Python, and other languages.
 */

import type { Node } from 'web-tree-sitter';
import type { Finding } from '../gate/gate';
import type { Requirement } from '../requirements/types';

export interface ValidationPattern {
  name: string;
  languages: string[];
  predicate: (candidate: string) => boolean;
  evaluator: (candidate: string, fns: Node[], base: Finding, req: Requirement) => Finding | undefined;
}

// Utility: Extract children nodes
function children(n: Node | null): Node[] {
  return (n?.namedChildren ?? []).filter((x): x is Node => !!x && !x.type.includes('comment'));
}

// Utility: Inverse and reverse operators
const inverse: Record<string, string> = {
  '>=': '<', '<=': '>', '>': '<=', '<': '>=', '==': '!=', '!=': '=='
};
const reverse: Record<string, string> = {
  '>=': '<=', '<=': '>=', '>': '<', '<': '>', '==': '==', '!=': '!='
};

// Utility: Comparison regex
const comparison = /^([A-Za-z_]\w*(?:\s*\+\s*[A-Za-z_]\w*)*)\s*(>=|<=|==|!=|>|<)\s*(-?\d+|null|None|true|false|True|False)$/;
const simpleComparison = /^([A-Za-z_]\w*)\s*(>=|<=|==|!=|>|<)\s*(-?\d+|null|None|true|false|True|False)$/;

// Utility: Unwrap parenthesized expressions
function unwrap(n: Node): Node {
  while (n.type === 'parenthesized_expression' && children(n).length === 1) {
    n = children(n)[0];
  }
  return n;
}

// Utility: Check if statement throws
function throwsDirectly(n: Node | null): boolean {
  if (!n) return false;
  if (['throw_statement', 'raise_statement'].includes(n.type)) return children(n).length > 0;
  const c = children(n);
  return ['block'].includes(n.type) && c.length === 1 && throwsDirectly(c[0]);
}

// Utility: Check if function has parameter
function hasParameter(fn: Node, name: string): boolean {
  return children(fn.childForFieldName('parameters')).some(
    p => (p.type === 'identifier' && p.text === name) || p.childForFieldName('name')?.text === name
  );
}

// Utility: Extract predicate from condition
function predicate(n: Node): string | undefined {
  n = unwrap(n);
  
  if (['unary_expression', 'not_operator'].includes(n.type)) {
    const child = children(n)[0];
    if (!child || !/^(?:!|not\b)/.test(n.text.trim())) return;
    const p = predicate(child);
    const m = p && comparison.exec(p);
    return m ? m[1] + inverse[m[2]] + m[3] : undefined;
  }
  
  // Handle member access (this.field)
  if (n.type === 'member_access' || n.type === 'field_access') {
    const obj = n.childForFieldName('object');
    const field = n.childForFieldName('field');
    
    if (obj?.text === 'this' && field) {
      const fieldName = field.text;
      const parent = n.parent;
      if (parent && ['binary_expression', 'comparison_operator'].includes(parent.type)) {
        const parentText = parent.text.replace(/\s/g, '');
        const m = comparison.exec(parentText);
        if (m && m[1].includes(fieldName)) {
          return m[1] + m[2] + m[3];
        }
        // Phase 06.1: Try field vs identifier comparison
        const identifierComparison = /^this\.([A-Za-z_]\w*)\s*(>=|<=|>|<|==|!=)\s*([A-Za-z_]\w*)$/.exec(parentText);
        if (identifierComparison && identifierComparison[1] === fieldName) {
          return identifierComparison[1] + identifierComparison[2] + identifierComparison[3];
        }
      }
      return fieldName + '==true';
    }
  }
  
  if (n.type === 'identifier') return n.text + '==true';
  if (!['binary_expression', 'comparison_operator'].includes(n.type)) return;
  
  const text = n.text.replace(/\bis\s+not\b/g, '!=').replace(/\bis\b/g, '==').replace(/\s/g, '');
  const m = comparison.exec(text);
  if (m) return m[1] + m[2] + m[3].replace('None', 'null').replace('True', 'true').replace('False', 'false');
  
  const r = /^(-?\d+|null|None|true|false|True|False)(>=|<=|==|!=|>|<)([A-Za-z_]\w*)$/.exec(text);
  if (r) {
    return r[3] + reverse[r[2]] + r[1].replace('None', 'null').replace('True', 'true').replace('False', 'false');
  }

  const idPair = /^([A-Za-z_]\w*)(>=|<=|==|!=|>|<)([A-Za-z_]\w*)$/.exec(text);
  return idPair ? idPair[1] + idPair[2] + idPair[3] : undefined;
}

// Utility: Find matching function (parameter or field)
function findMatchingFunction(fns: Node[], name: string): Node | null {
  const candidates = fns.filter(fn => hasParameter(fn, name));
  if (candidates.length === 1) return candidates[0];
  
  // Check for instance fields in Java classes; only match when a single method references the field
  const fieldMatches: Node[] = [];
  const fieldRef = new RegExp(`\\b${name}\\b`);
  for (const fn of fns) {
    if (fn.type === 'method_declaration') {
      let parent = fn.parent;
      while (parent && parent.type !== 'class_declaration') {
        parent = parent.parent;
      }

      if (parent && parent.type === 'class_declaration') {
        const classBody = parent.childForFieldName('body');
        if (classBody) {
          const fields = children(classBody).filter(c => c.type === 'field_declaration');
          const hasField = fields.some(field => extractFieldNameFromDeclaration(field) === name);
          if (hasField && fieldRef.test(fn.childForFieldName('body')?.text ?? '')) {
            fieldMatches.push(fn);
          }
        }
      }
    }
  }
  if (fieldMatches.length === 1) return fieldMatches[0];
  
  return null;
}

// Utility: Extract field name from declaration
function extractFieldNameFromDeclaration(node: Node): string | null {
  const declarators = node.childForFieldName('declarator') || node.childForFieldName('declarators');
  if (declarators) {
    const declArray = declarators.type === 'declarators' ? children(declarators) : [declarators];
    for (const decl of declArray) {
      if (decl.type === 'variable_declarator') {
        const name = decl.childForFieldName('name');
        if (name && name.type === 'identifier') {
          return name.text;
        }
      }
    }
  }
  return null;
}

// ============================================================================
// PATTERN EVALUATORS
// ============================================================================

/**
 * Evaluates null check patterns: "identifier == null", "identifier != null",
 * or Java non-empty string guard "identifier != null && !identifier.isEmpty()".
 */
export function evaluateNullCheck(
  candidate: string,
  fns: Node[],
  base: Finding,
  _req: Requirement // Not used in this evaluator, but kept for interface consistency
): Finding | undefined {
  const compact = candidate.replace(/\s+/g, '');
  const emptyGuard = /^([A-Za-z_]\w*)!=null&&!\1(?:\.trim\(\))?\.isEmpty\(\)$/.exec(compact);
  if (emptyGuard) {
    const name = emptyGuard[1];
    const fn = findMatchingFunction(fns, name);
    if (!fn) return undefined;
    for (const stmt of children(fn.childForFieldName('body'))) {
      if (stmt.type !== 'if_statement' || stmt.childForFieldName('alternative') || !throwsDirectly(stmt.childForFieldName('consequence'))) break;
      const cond = stmt.childForFieldName('condition');
      if (!cond) break;
      const condCompact = unwrap(cond).text.replace(/\s+/g, '');
      if (
        condCompact === `${name}==null||${name}.isEmpty()` ||
        condCompact === `${name}==null||${name}.trim().isEmpty()`
      ) {
        return {
          ...base,
          line: stmt.startPosition.row + 1,
          column: stmt.startPosition.column,
          status: 'passed',
          message: base.message.split(': static evidence')[0] + ': entry guard matches candidate condition',
        };
      }
      const actual = predicate(cond);
      if (actual === `${name}!=null`) {
        return {
          ...base,
          line: stmt.startPosition.row + 1,
          column: stmt.startPosition.column,
          status: 'failed',
          message: base.message.split(': static evidence')[0] + ': entry guard rejects the required condition',
        };
      }
      if (!new RegExp(`\\b${name}\\b`).test(cond.text) && !cond.text.includes(':=')) continue;
      break;
    }
    return undefined;
  }

  const m = simpleComparison.exec(candidate.replace(/\s/g, ''));
  if (!m || !['==', '!='].includes(m[2]) || !['null', 'None', 'nil'].includes(m[3])) return undefined;
  
  const [, name, op, raw] = m;
  const fn = findMatchingFunction(fns, name);
  if (!fn) return undefined;
  
  const value = raw.replace('None', 'null').replace('True', 'true').replace('False', 'false');
  
  // Look for null check in method body
  for (const stmt of children(fn.childForFieldName('body'))) {
    if (stmt.type !== 'if_statement' || stmt.childForFieldName('alternative') || !throwsDirectly(stmt.childForFieldName('consequence'))) break;
    
    const cond = stmt.childForFieldName('condition');
    const actual = cond && predicate(cond);
    if (!actual) {
      if (cond && !cond.text.includes(':=') && !new RegExp(`\\b${name}\\b`).test(cond.text)) continue;
      break;
    }
    
    const passed = actual === name + inverse[op] + value;
    const failed = actual === name + op + value;
    
    if (passed || failed) {
      return {
        ...base,
        line: stmt.startPosition.row + 1,
        column: stmt.startPosition.column,
        status: passed ? 'passed' : 'failed',
        message: base.message.split(': static evidence')[0] + (passed ? ': entry guard matches candidate condition' : ': entry guard rejects the required condition')
      };
    }
  }
  
  return undefined;
}

/**
 * Evaluates numeric boundary patterns: "identifier >= threshold"
 */
export function evaluateNumericBoundary(
  candidate: string,
  fns: Node[],
  base: Finding,
  _req: Requirement
): Finding | undefined {
  const m = simpleComparison.exec(candidate.replace(/\s/g, ''));
  if (!m || !['>=', '<=', '>', '<'].includes(m[2]) || !/^-?\d+$/.test(m[3])) return undefined;
  
  const [, name, op, raw] = m;
  const fn = findMatchingFunction(fns, name);
  if (!fn) return undefined;
  
  const value = raw;
  
  // Look for boundary check in method body
  for (const stmt of children(fn.childForFieldName('body'))) {
    if (stmt.type !== 'if_statement' || stmt.childForFieldName('alternative') || !throwsDirectly(stmt.childForFieldName('consequence'))) break;
    
    const cond = stmt.childForFieldName('condition');
    const actual = cond && predicate(cond);
    if (!actual) {
      if (cond && !cond.text.includes(':=') && !new RegExp(`\\b${name}\\b`).test(cond.text)) continue;
      break;
    }
    
    const passed = actual === name + inverse[op] + value;
    const failed = actual === name + op + value;
    
    if (passed || failed) {
      return {
        ...base,
        line: stmt.startPosition.row + 1,
        column: stmt.startPosition.column,
        status: passed ? 'passed' : 'failed',
        message: base.message.split(': static evidence')[0] + (passed ? ': entry guard matches candidate condition' : ': entry guard rejects the required condition')
      };
    }
  }
  
  return undefined;
}

/**
 * Evaluates field vs identifier patterns: "field >= parameter"
 */
export function evaluateFieldIdentifierComparison(
  candidate: string,
  fns: Node[],
  base: Finding,
  _req: Requirement
): Finding | undefined {
  const identifierComparison = /^([A-Za-z_]\w*)\s*(>=|<=|==|!=|>|<)\s*([A-Za-z_]\w*)$/.exec(candidate.replace(/\s/g, ''));
  if (!identifierComparison) return undefined;
  
  const [, lhs, op, rhs] = identifierComparison;
  const fn = findMatchingFunction(fns, lhs);
  if (!fn) return undefined;
  
  // Look for guard on field in method body
  for (const stmt of children(fn.childForFieldName('body'))) {
    if (stmt.type !== 'if_statement' || stmt.childForFieldName('alternative') || !throwsDirectly(stmt.childForFieldName('consequence'))) break;
    
    const cond = stmt.childForFieldName('condition');
    if (cond) {
      const actual = predicate(cond);
      if (actual) {
        const passed = actual === lhs + inverse[op] + rhs;
        const failed = actual === lhs + op + rhs;
        
        if (passed || failed) {
          return {
            ...base,
            line: stmt.startPosition.row + 1,
            column: stmt.startPosition.column,
            status: passed ? 'passed' : 'failed',
            message: base.message.split(': static evidence')[0] + (passed ? ': entry guard matches candidate condition' : ': entry guard rejects the required condition')
          };
        }
      }
    }
  }
  
  return undefined;
}

/**
 * Evaluates collection membership patterns: "contains", "in", "containsKey"
 */
export function evaluateMembershipCheck(
  candidate: string,
  fns: Node[],
  base: Finding,
  _req: Requirement
): Finding | undefined {
  // Pattern: collection.contains(item) or item in collection
  const guardPattern = /^(\w+)\.(?:isEmpty\(\)|contains(?:Key)?\(\w+\))$/.exec(candidate);
  
  if (!guardPattern) return undefined;
  
  const name = guardPattern[1];
  const fn = findMatchingFunction(fns, name);
  if (!fn) return undefined;
  
  const expected = candidate.replace(/\s+/g, '');
  
  for (const stmt of children(fn.childForFieldName('body'))) {
    if (stmt.type !== 'if_statement' || stmt.childForFieldName('alternative') || !throwsDirectly(stmt.childForFieldName('consequence'))) break;
    
    const cond = stmt.childForFieldName('condition');
    if (cond && cond.text.replace(/\s+/g, '') === expected) {
      return {
        ...base,
        line: stmt.startPosition.row + 1,
        column: stmt.startPosition.column,
        status: 'passed',
        message: base.message.split(': static evidence')[0] + ': exact entry rejection predicate found'
      };
    }
  }
  
  return undefined;
}

/**
 * Evaluates field guard patterns: "this.field >= threshold"
 */
export function evaluateFieldGuard(
  candidate: string,
  fns: Node[],
  base: Finding,
  _req: Requirement
): Finding | undefined {
  const fieldPattern = /^this\.([A-Za-z_]\w*)\s*(>=|<=|==|!=|>|<)\s*(-?\d+|null|true|false|[A-Za-z_]\w*)$/.exec(
    candidate.replace(/\s/g, '')
  );
  
  if (!fieldPattern) return undefined;
  
  const [, fieldName, op, raw] = fieldPattern;
  const fn = findMatchingFunction(fns, fieldName);
  if (!fn) return undefined;
  
  const value = raw.replace('null', 'null').replace('true', 'true').replace('false', 'false');
  
  // Look for guard on this.field in method body
  for (const stmt of children(fn.childForFieldName('body'))) {
    if (stmt.type !== 'if_statement' || stmt.childForFieldName('alternative') || !throwsDirectly(stmt.childForFieldName('consequence'))) break;
    
    const cond = stmt.childForFieldName('condition');
    if (cond) {
      const actual = predicate(cond);
      if (actual) {
        const passed =
          actual === fieldName + inverse[op] + value ||
          (op === '==' && value === 'true' && actual === fieldName + '==false') ||
          (op === '==' && value === 'false' && actual === fieldName + '==true') ||
          (op === '!=' && value === 'false' && actual === fieldName + '==true') ||
          (op === '!=' && value === 'true' && actual === fieldName + '==false');
        
        const failed = actual === fieldName + op + value;
        
        if (passed || failed) {
          return {
            ...base,
            line: stmt.startPosition.row + 1,
            column: stmt.startPosition.column,
            status: passed ? 'passed' : 'failed',
            message: base.message.split(': static evidence')[0] + (passed ? ': entry guard matches candidate condition' : ': entry guard rejects the required condition')
          };
        }
      }
    }
  }
  
  return undefined;
}

// ============================================================================
// PATTERN REGISTRY
// ============================================================================

export const patternRegistry: Record<string, ValidationPattern> = {
  null_check: {
    name: 'null_check',
    languages: ['java', 'python', 'csharp'],
    predicate: (c) =>
      /^(\w+)\s*(==|!=)\s*(null|None|nil)$/.test(c) ||
      /^(\w+)\s*!=\s*null\s*&&\s*!\1(?:\.trim\(\))?\.isEmpty\(\)$/.test(c),
    evaluator: evaluateNullCheck,
  },
  
  numeric_boundary: {
    name: 'numeric_boundary',
    languages: ['java', 'python', 'csharp'],
    predicate: (c) => /^(\w+)\s*(>=|<=|>|<)\s*(-?\d+)$/.test(c),
    evaluator: evaluateNumericBoundary,
  },
  
  field_identifier_comparison: {
    name: 'field_identifier_comparison',
    languages: ['java', 'csharp'],
    predicate: (c) => /^([A-Za-z_]\w*)\s*(>=|<=|==|!=|>|<)\s*([A-Za-z_]\w*)$/.test(c),
    evaluator: evaluateFieldIdentifierComparison,
  },
  
  membership_check: {
    name: 'membership_check',
    languages: ['java', 'python'],
    predicate: (c) => /(in|contains|\.contains\(|\.isEmpty\(\)|\.containsKey\()/.test(c),
    evaluator: evaluateMembershipCheck,
  },
  
  field_guard: {
    name: 'field_guard',
    languages: ['java', 'csharp'],
    predicate: (c) => /^this\.(\w+)\s*(>=|<=|==|!=|>|<)/.test(c),
    evaluator: evaluateFieldGuard,
  },
};

// Export utility functions for use in evidence.ts
export { predicate, findMatchingFunction, children, unwrap, throwsDirectly, hasParameter, extractFieldNameFromDeclaration, inverse, comparison, simpleComparison };
