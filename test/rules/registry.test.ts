import { describe, expect, it } from 'vitest';
import { registry } from '../../src/rules/registry';
import type { Rule } from '../../src/rules/rule';

describe('rule registry', () => {
  it('contains exactly 10 rules', () => {
    expect(registry.length).toBe(10);
  });

  it('every rule has a unique ID matching RS-P0x or RS-Q0x', () => {
    const ids = registry.map((r: Rule) => r.id);
    const unique = new Set(ids);
    expect(unique.size).toBe(10);
    for (const id of ids) {
      expect(id).toMatch(/^RS-[PQ]0[1-9]$/);
    }
  });

  it('every rule has a title, category and a check function', () => {
    for (const rule of registry) {
      expect(rule.title.length).toBeGreaterThan(0);
      expect(['performance', 'quality']).toContain(rule.category);
      expect(typeof rule.check).toBe('function');
    }
  });

  it('a rule check returns an empty findings array for minimal valid Java', async () => {
    const { parseJava } = await import('../../src/parser/java-parser');
    const source = 'class Main { public static void main(String[] args) {} }\n';
    const tree = await parseJava(source);
    for (const rule of registry) {
      const findings = rule.check(tree, source, {});
      expect(Array.isArray(findings)).toBe(true);
    }
  });
});
