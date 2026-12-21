import type { ProjectRequirements } from '../requirements/types';
import type { StaticCase } from '../ai/generator';
import type { Node } from 'web-tree-sitter';

export interface CodeContext {
  classNames: string[];
  functionNames: string[];
  currentClassName?: string;
  currentFunctionName?: string;
  currentFunctionNode?: Node;
  allSymbols: string;
  ambiguous: boolean;
  matchedModuleId?: string;
  relevantCases: StaticCase[];
}

const tokenize = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().match(/[a-z0-9]+/g) || [];

/**
 * Find the function node that contains the given cursor position.
 */
function findFunctionAtCursor(root: Node, cursorLine?: number, cursorColumn?: number): Node | undefined {
  if (cursorLine === undefined || cursorColumn === undefined) return undefined;

  const functions: Array<{ node: Node; startLine: number; endLine: number }> = [];

  function collect(n: Node) {
    if (['method_declaration', 'constructor_declaration', 'function_definition'].includes(n.type)) {
      functions.push({
        node: n,
        startLine: n.startPosition.row,
        endLine: n.endPosition.row,
      });
    }
    for (const child of n.namedChildren) {
      if (child) collect(child);
    }
  }

  collect(root);

  // Find the innermost function containing the cursor
  const containing = functions.filter(f => f.startLine <= cursorLine && cursorLine <= f.endLine && (cursorLine !== f.startLine || cursorColumn >= f.node.startPosition.column) && (cursorLine !== f.endLine || cursorColumn <= f.node.endPosition.column));
  if (containing.length === 0) return undefined;
  
  // Return the deepest (innermost) function
  containing.sort((a, b) => (a.endLine - a.startLine) - (b.endLine - b.startLine));
  return containing[0].node;
}

/**
 * Extract class and function names from AST with full context.
 * Optionally identifies the current function at cursor position.
 */
export function extractCodeContext(
  root: Node,
  cursorLine?: number,
  cursorColumn?: number
): Omit<CodeContext, 'matchedModuleId' | 'relevantCases' | 'ambiguous'> {
  const classNames: string[] = [];
  const functionNames: string[] = [];
  const allNames: string[] = [];
  let currentClassName: string | undefined;
  let currentFunctionName: string | undefined;
  let currentFunctionNode: Node | undefined;

  function visit(n: Node, depth = 0, inClass?: string) {
    if (depth > 10) return; // Prevent infinite recursion
    
    if (['class_declaration', 'class_definition'].includes(n.type)) {
      const name = n.childForFieldName('name');
      if (name) {
        classNames.push(name.text);
        allNames.push(name.text);
        
        // Check if cursor is inside this class
        if (cursorLine !== undefined && n.startPosition.row <= cursorLine && cursorLine <= n.endPosition.row) {
          currentClassName = name.text;
          inClass = name.text;
        }
      }
    } else if (['method_declaration', 'constructor_declaration', 'function_definition'].includes(n.type)) {
      const name = n.childForFieldName('name');
      if (name) {
        functionNames.push(name.text);
        allNames.push(name.text);
      }
    }
    
    for (const child of n.namedChildren) {
      if (child) visit(child, depth + 1, inClass);
    }
  }

  if (root) visit(root);
  
  // Find the current function at cursor
  currentFunctionNode = findFunctionAtCursor(root, cursorLine, cursorColumn);
  if (currentFunctionNode) {
    const name = currentFunctionNode.childForFieldName('name');
    if (name) {
      currentFunctionName = name.text;
    }
  }
  
  return {
    classNames,
    functionNames,
    currentClassName,
    currentFunctionName,
    currentFunctionNode,
    allSymbols: allNames.join(' '),
  };
}

/**
 * Match code context to modules and retrieve relevant cases.
 * Conservative: returns empty if ambiguous or no clear match.
 */
export function retrieveRelevantCases(
  project: ProjectRequirements,
  cases: StaticCase[],
  context: Omit<CodeContext, 'matchedModuleId' | 'relevantCases' | 'ambiguous'>
): CodeContext {
  // Prefer exact module-name evidence from structural scopes over helper names.
  // A tie is never resolved by module order.
  const normalize = (t: string) => t.replace(/(?:ssion|t)$/, '');
  const matches = (t: string, w: string) => t === w || normalize(t) === normalize(w) ||
    (t.length >= 5 && w.length >= 5 && t.slice(0, 5) === w.slice(0, 5));
  const moduleWords = project.modules.map(m => ({
    id: m.id, words: [...new Set(tokenize(m.name).filter(w => w.length > 3))],
  }));
  function select(symbols: string, exactOnly: boolean): string | undefined {
    const tokens = new Set(tokenize(symbols));
    const scored = moduleWords.map(m => {
      const hit = (w: string) => [...tokens].some(t => exactOnly ? t === w : matches(t, w));
      const distinctive = m.words.filter(w => !moduleWords.some(other =>
        other.id !== m.id && other.words.some(v => exactOnly ? v === w : matches(v, w))));
      return { id: m.id, score: m.words.filter(hit).length,
        distinctive: distinctive.filter(hit).length };
    }).sort((a, b) => b.score - a.score);
    const top = scored[0];
    return top && top.score > 0 && top.distinctive > 0 &&
      top.score !== scored[1]?.score ? top.id : undefined;
  }
  // An enclosing class is stronger evidence than an incidental helper name.
  // At file level, ignore unmatched helper classes but block conflicting
  // identifiable classes.
  let matchedModuleId: string | undefined;
  if (context.currentClassName) {
    matchedModuleId = select(context.currentClassName, true);
  } else if (context.classNames.length === 1) {
    matchedModuleId = select(context.classNames[0], true);
  } else if (context.classNames.length > 1) {
    const classMatches = context.classNames.map(name => select(name, true));
    const known = [...new Set(classMatches.filter((id): id is string => id !== undefined))];
    if (known.length === 1) matchedModuleId = known[0];
    if (known.length > 1) {
      return { ...context, ambiguous: true, matchedModuleId: undefined, relevantCases: [] };
    }
  }
  if (!matchedModuleId) {
    const symbols = context.currentFunctionName || context.allSymbols;
    matchedModuleId = select(symbols, true) || select(symbols, false);
  }
  if (!matchedModuleId) {
    return { ...context, ambiguous: true, matchedModuleId: undefined, relevantCases: [] };
  }

  const relevantCases = matchedModuleId
    ? cases.filter(c => c.moduleId === matchedModuleId)
    : [];
  
  return {
    ...context,
    ambiguous: false,
    matchedModuleId,
    relevantCases,
  };
}

/**
 * Legacy compatibility function.
 */
export function symbolsFromTree(root: Node): string {
  return extractCodeContext(root).allSymbols;
}

/**
 * Legacy compatibility function.
 */
export function retrieveCases(project: ProjectRequirements, cases: StaticCase[], symbols: string): StaticCase[] {
  const context = {
    classNames: [],
    functionNames: [],
    allSymbols: symbols,
  };
  return retrieveRelevantCases(project, cases, context).relevantCases;
}
