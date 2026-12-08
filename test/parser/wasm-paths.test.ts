import * as path from 'node:path';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { configureParser, parseJava } from '../../src/parser/java-parser';

const wasmDir = path.join(process.cwd(), 'wasm');

describe('parser configuration', () => {
  it('loads both WASM files from the wasm/ directory', async () => {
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
});
