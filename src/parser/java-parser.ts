import * as path from 'node:path';
import { Language, Parser, type Tree } from 'web-tree-sitter';

/**
 * Loads the web-tree-sitter runtime and the Java grammar, then parses source.
 *
 * The grammar WASM is resolved from node_modules for now. Task 2.3 will
 * replace this with a resolver that also works inside the bundled extension.
 */

export type { Tree } from 'web-tree-sitter';

let languagePromise: Promise<Language> | null = null;

export function javaGrammarPath(): string {
  return path.join(
    process.cwd(),
    'node_modules',
    'tree-sitter-java',
    'tree-sitter-java.wasm'
  );
}

export function loadJavaLanguage(): Promise<Language> {
  if (!languagePromise) {
    languagePromise = (async () => {
      await Parser.init();
      return Language.load(javaGrammarPath());
    })();
  }
  return languagePromise;
}

export async function parseJava(source: string): Promise<Tree> {
  const language = await loadJavaLanguage();
  const parser = new Parser();
  parser.setLanguage(language);
  const tree = parser.parse(source);
  if (!tree) {
    throw new Error('Parsing produced no tree');
  }
  return tree;
}
