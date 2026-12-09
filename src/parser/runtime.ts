import * as path from 'node:path';
import { Parser } from 'web-tree-sitter';

/**
 * Shared web-tree-sitter runtime init.
 * Parser.init() must only run ONCE per process — both the Java and Python
 * parsers share this single initialisation.
 */

let coreWasmPath = path.join(
  process.cwd(),
  'node_modules',
  'web-tree-sitter',
  'web-tree-sitter.wasm'
);

let runtimeInitPromise: Promise<void> | null = null;

export function setCoreWasmPath(p: string): void {
  coreWasmPath = p;
  runtimeInitPromise = null; // force re-init if called before first use
}

export function ensureRuntimeInit(): Promise<void> {
  if (!runtimeInitPromise) {
    const coreWasm = coreWasmPath;
    runtimeInitPromise = Parser.init({
      locateFile(filename: string): string {
        if (filename.endsWith('.wasm')) return coreWasm;
        return filename;
      },
    } as object);
  }
  return runtimeInitPromise;
}
