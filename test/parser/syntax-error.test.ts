import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkSyntax } from '../../src/parser/syntax-check';

const fixtures = path.join(__dirname, '..', 'fixtures');

describe('checkSyntax', () => {
  it('reports a syntax error with line and message', async () => {
    const source = readFileSync(
      path.join(fixtures, 'syntax-error.java'),
      'utf8'
    );
    const result = await checkSyntax(source);
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBe(1);
    expect(result.errors[0].line).toBe(3); // `int x = ;`
    expect(result.errors[0].message).toBe('Syntax error: invalid syntax near line 3');
  });

  it('accepts valid source', async () => {
    const result = await checkSyntax('class Main {\n  int x = 1;\n}\n');
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });
});
