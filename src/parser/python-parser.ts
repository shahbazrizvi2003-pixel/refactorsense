import * as path from 'node:path';
import { Language, Parser, type Tree } from 'web-tree-sitter';
import { ensureRuntimeInit } from './runtime';

export type { Tree } from 'web-tree-sitter';

let grammarWasmPath = path.join(
  process.cwd(),
  'node_modules',
  'tree-sitter-python',
  'tree-sitter-python.wasm'
);

let languagePromise: Promise<Language> | null = null;

export function configurePythonParser(p: { grammarWasmPath: string }): void {
  grammarWasmPath = p.grammarWasmPath;
  languagePromise = null;
}

export function loadPythonLanguage(): Promise<Language> {
  if (!languagePromise) {
    const grammarWasm = grammarWasmPath;
    languagePromise = (async () => {
      await ensureRuntimeInit();
      return Language.load(grammarWasm);
    })();
  }
  return languagePromise;
}

export async function parsePython(source: string): Promise<Tree> {
  const language = await loadPythonLanguage();
  const parser = new Parser();
  parser.setLanguage(language);
  const tree = parser.parse(source);
  if (!tree) throw new Error('Python parsing produced no tree');
  return tree;
}
