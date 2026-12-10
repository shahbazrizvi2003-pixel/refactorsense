import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkSyntaxFromTree } from '../../src/parser/syntax-check';
import { parsePython } from '../../src/parser/python-parser';

const fixtures = path.join(process.cwd(), 'test', 'fixtures');

async function check(file: string) {
  const source = readFileSync(path.join(fixtures, file), 'utf8');
  const tree   = await parsePython(source);
  return checkSyntaxFromTree(tree);
}

describe('Python syntax check', () => {
  it('passes a valid Python file', async () => {
    const result = await check('py-syntax-valid.py');
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('passes a comments-only file', async () => {
    const result = await check('py-syntax-comments-only.py');
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('detects an unclosed bracket with a line number', async () => {
    const result = await check('py-syntax-unclosed-bracket.py');
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBe(1);
    expect(result.errors[0].line).toBe(2);
    expect(result.errors[0].message).toBe('Syntax error: invalid syntax near line 2');
  });

  it('detects a missing colon with a line number', async () => {
    const result = await check('py-syntax-missing-colon.py');
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBe(1);
    expect(result.errors[0].line).toBe(2);
    expect(result.errors[0].message).toBe('Syntax error: invalid syntax near line 2');
  });
});
