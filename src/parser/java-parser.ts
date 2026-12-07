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
    // The bundled CJS build checks Module["locateFile"] — pass it on the
    // module options object so the Emscripten runtime picks it up before
    // it tries to resolve the WASM path via import.meta.url (which is
    // undefined in a CJS bundle and causes "Received undefined").
    runtimeInitPromise = Parser.init({
      locateFile(filename: string): string {
        // The runtime asks for "web-tree-sitter.wasm" — return our path.
        if (filename.endsWith('.wasm')) return coreWasm;
        return filename;
      },
    } as object);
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
