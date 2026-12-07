import * as path from 'node:path';
import { Language, Parser, type Tree } from 'web-tree-sitter';

export type { Tree } from 'web-tree-sitter';

/**
 * WASM locations. Defaults resolve from node_modules, which works in tests.
 * The extension calls configureParser() with context.asAbsolutePath() paths
 * so the bundled extension finds the files shipped in the `wasm/` folder.
 */
export interface ParserPaths {
  coreWasmPath: string;
  grammarWasmPath: string;
}

function defaultPaths(): ParserPaths {
  return {
    coreWasmPath: path.join(
      process.cwd(),
      'node_modules',
      'web-tree-sitter',
      'web-tree-sitter.wasm'
    ),
    grammarWasmPath: path.join(
      process.cwd(),
      'node_modules',
      'tree-sitter-java',
      'tree-sitter-java.wasm'
    ),
  };
}

let paths: ParserPaths = defaultPaths();
let languagePromise: Promise<Language> | null = null;

export function configureParser(p: ParserPaths): void {
  paths = p;
  languagePromise = null;
}

export function resetParser(): void {
  paths = defaultPaths();
  languagePromise = null;
}

export function javaGrammarPath(): string {
  return paths.grammarWasmPath;
}

export function loadJavaLanguage(): Promise<Language> {
  if (!languagePromise) {
    languagePromise = (async () => {
      await Parser.init({
        locateFile: () => paths.coreWasmPath,
      });
      return Language.load(paths.grammarWasmPath);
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
