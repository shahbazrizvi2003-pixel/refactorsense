import { describe, expect, it } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';

describe('parseJava', () => {
  it('parses a small class into a program node', async () => {
    const tree = await parseJava('class Main {\n  int x = 1;\n}\n');
    expect(tree.rootNode.type).toBe('program');
    expect(tree.rootNode.hasError).toBe(false);
    expect(tree.rootNode.childCount).toBeGreaterThan(0);
  });
});
