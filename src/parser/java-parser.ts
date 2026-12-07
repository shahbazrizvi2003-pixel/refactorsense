import * as path from 'node:path';
import { Language, Parser, type Tree } from 'web-tree-sitter';

export type { Tree } from 'web-tree-sitter';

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

// Parser.init() is an Emscripten bootstrap — it must only run once per
// process and needs the correct core WASM path at that first call.
// We therefore defer it until configureParser() has been called with
// the real paths, or fall back to defaults for tests.
let runtimeInitPromise: Promise<void> | null = null;
let languagePromise: Promise<Language> | null = null;

export function configureParser(p: ParserPaths): void {
  // If paths changed and nothing has initialised yet, just update.
  // If the runtime has already started, we can't re-run it — but we can
  // reload the grammar from the new path.
  paths = p;
  if (runtimeInitPromise === null) {
    // Not yet started: a fresh init will pick up the new paths.
    languagePromise = null;
  } else {
    // Runtime already initialised: only reload the grammar.
    languagePromise = null;
  }
}

export function resetParser(): void {
  paths = defaultPaths();
  runtimeInitPromise = null;
  languagePromise = null;
}

export function javaGrammarPath(): string {
  return paths.grammarWasmPath;
}

function ensureRuntimeInit(): Promise<void> {
  if (!runtimeInitPromise) {
    // Capture the core WASM path now, before any async gap.
    const coreWasm = paths.coreWasmPath;
    runtimeInitPromise = Parser.init({
      locateFile: () => coreWasm,
    });
  }
  return runtimeInitPromise;
}

export function loadJavaLanguage(): Promise<Language> {
  if (!languagePromise) {
    // Capture grammar path now so it reflects the current configuration.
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
  if (!tree) {
    throw new Error('Parsing produced no tree');
  }
  return tree;
}
