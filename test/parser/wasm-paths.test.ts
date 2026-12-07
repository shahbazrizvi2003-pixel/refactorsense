import * as path from 'node:path';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { configureParser, resetParser, parseJava } from '../../src/parser/java-parser';

const wasmDir = path.join(process.cwd(), 'wasm');

describe('parser configuration', () => {
  it('loads both WASM files from a configured directory', async () => {
    // Both files must exist, like they will in the packaged extension.
    for (const name of ['tree-sitter-java.wasm', 'web-tree-sitter.wasm']) {
      const stat = readFileSync(path.join(wasmDir, name));
      expect(stat.length).toBeGreaterThan(1000);
    }

    configureParser({
      coreWasmPath: path.join(wasmDir, 'web-tree-sitter.wasm'),
      grammarWasmPath: path.join(wasmDir, 'tree-sitter-java.wasm'),
    });

    const tree = await parseJava('class Main {}\n');
    expect(tree.rootNode.type).toBe('program');
    expect(tree.rootNode.hasError).toBe(false);
  });

  it('falls back to defaults after reset', async () => {
    resetParser();
    const tree = await parseJava('class Other {}\n');
    expect(tree.rootNode.type).toBe('program');
  });
});
