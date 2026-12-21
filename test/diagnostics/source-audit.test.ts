/**
 * Phase 05C.2 tripwire: the cursor may be read only by the diagnostic cursor
 * reader, and no selection-change listener may exist. If either is
 * reintroduced, validation can become cursor-dependent again.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

const SRC = path.resolve(__dirname, '../../src');
const files = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? files(path.join(dir, e.name)) : e.name.endsWith('.ts') ? [path.join(dir, e.name)] : []);
const rel = (f: string) => path.relative(SRC, f).split(path.sep).join('/');
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('Phase 05C.2 source audit', () => {
  const all = files(SRC).map(f => ({ name: rel(f), text: strip(fs.readFileSync(f, 'utf8')) }));

  it('no selection-change listener exists anywhere', () => {
    expect(all.filter(f => /onDidChangeTextEditorSelection/.test(f.text)).map(f => f.name)).toEqual([]);
  });

  it('editor.selection is read only by diagnostics/editor-cursor.ts (panel.ts only writes it to reveal a line)', () => {
    const readers = all.filter(f => /\.selection\b/.test(f.text)).map(f => f.name).sort();
    expect(readers).toEqual(['diagnostics/editor-cursor.ts', 'ui/panel.ts']);
    const panel = all.find(f => f.name === 'ui/panel.ts')!.text;
    expect(panel.match(/\.selection\b[^\n]*/g)!.every(l => /\.selection\s*=/.test(l))).toBe(true);
  });

  it('validateWorkspace does not hand cursor-derived data to the engine', () => {
    const ws = all.find(f => f.name === 'validation/workspace.ts')!.text;
    expect(ws).not.toMatch(/extractCodeContext\(tree\.rootNode,/);
    expect(ws).not.toMatch(/evaluateCandidates\([^)]*currentFunctionNode/s);
  });
});
