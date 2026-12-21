/**
 * Diagnostic-only: reports which function the cursor is in, so a trace can
 * show it next to the validation result. Its output is logged and never fed
 * into validation. Failures are swallowed.
 */
import { parseJava } from '../parser/java-parser';
import { parsePython } from '../parser/python-parser';
import { extractCodeContext } from '../validation/context';

export interface CursorPos {
  line: number;
  character: number;
}

export type CursorProbe = (
  source: string,
  language: 'java' | 'python',
  cursor: CursorPos
) => Promise<string | undefined>;

export const probeCursorFunction: CursorProbe = async (source, language, cursor) => {
  try {
    const tree = await (language === 'java' ? parseJava(source) : parsePython(source));
    try {
      return extractCodeContext(tree.rootNode, cursor.line, cursor.character).currentFunctionName;
    } finally {
      tree.delete();
    }
  } catch {
    return undefined;
  }
};
