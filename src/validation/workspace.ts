import { loadRequirements } from '../requirements/repository';
import { loadCases } from '../cases/repository';
import { retrieveRelevantCases, extractCodeContext, CodeContext } from './context';
import { evaluateCandidates } from './evidence';
import { parseJava } from '../parser/java-parser';
import { parsePython } from '../parser/python-parser';
import type { Finding } from '../gate/gate';

export interface ValidationResult {
  context: CodeContext;
  findings: Finding[];
  timestamp: number;
  sourceVersion: number;
}

let sourceVersion = 0;

export function incrementSourceVersion(): number {
  return ++sourceVersion;
}

export function getCurrentSourceVersion(): number {
  return sourceVersion;
}

export async function validateWorkspace(
  root: string,
  source: string,
  language: 'java' | 'python',
  _cursorLine?: number,
  _cursorColumn?: number
): Promise<ValidationResult> {
  const version = incrementSourceVersion();
  const timestamp = Date.now();

  try {
    const project = await loadRequirements(root);
    const catalogue = await loadCases(root, project);
    const tree = await (language === 'java' ? parseJava(source) : parsePython(source));
    try {
    if (!tree.rootNode.hasError) {
      // File-level validation deliberately ignores cursor position.
      const contextBase = extractCodeContext(tree.rootNode);
      
      // Retrieve relevant cases
      const context = retrieveRelevantCases(project, catalogue.cases, contextBase);
      
      // Evaluate candidates with version tracking
      const findings = evaluateCandidates(
        context.relevantCases,
        tree.rootNode,
        project.requirements,
        version
      );



      context.currentFunctionNode = undefined;
      return {
        context,
        findings,
        timestamp,
        sourceVersion: version,
      };
    }

    const invalidContext = extractCodeContext(tree.rootNode);


    return {
      context: {
        ...invalidContext,
        ambiguous: false,
        relevantCases: [],
      },
      findings: [],
      timestamp,
      sourceVersion: version,
    };
    } finally { tree.delete(); }
  } catch (err) {
    console.error('[RefactorSense] Validation error:', err);
    throw err;
  }
}
