import * as path from 'node:path';
import { Language, Parser, type Tree } from 'web-tree-sitter';
import { setCoreWasmPath, ensureRuntimeInit } from './runtime';

export type { Tree } from 'web-tree-sitter';

export interface ParserPaths {
  coreWasmPath: string;
  grammarWasmPath: string;
}

function defaultPaths(): ParserPaths {
  return {
    coreWasmPath: path.join(
      process.cwd(), 'node_modules', 'web-tree-sitter', 'web-tree-sitter.wasm'
    ),
    grammarWasmPath: path.join(
      process.cwd(), 'node_modules', 'tree-sitter-java', 'tree-sitter-java.wasm'
    ),
  };
}

let paths: ParserPaths = defaultPaths();
let languagePromise: Promise<Language> | null = null;

export function configureParser(p: ParserPaths): void {
  paths = p;
  setCoreWasmPath(p.coreWasmPath);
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
    const grammarWasm = paths.grammarWasmPath;
    languagePromise = (async () => {
      await ensureRuntimeInit();
      return Language.load(grammarWasm);
    })();
  }
  return languagePromise;
}

export async function parseJava(source: string): Promise<Tree> {
  const language = await loadJavaLanguage();
  const parser = new Parser();
  parser.setLanguage(language);
  const tree = parser.parse(source);
  if (!tree) throw new Error('Parsing produced no tree');
  return tree;
}
