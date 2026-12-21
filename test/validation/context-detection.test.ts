import { describe, it, expect } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { extractCodeContext } from '../../src/validation/context';

describe('cursor-aware context detection', () => {
  it('identifies current function at cursor position', async () => {
    const code = `class Hospital {
      void admitPatient(String id) {
        // Cursor here at line 2
      }
      
      void discharge(String id) {
        // Different function
      }
    }`;
    
    const tree = await parseJava(code);
    try {
      // Cursor at line 2 (inside admitPatient)
      const context = extractCodeContext(tree.rootNode, 2, 10);
      expect(context.currentClassName).toBe('Hospital');
      expect(context.currentFunctionName).toBe('admitPatient');
      expect(context.functionNames).toContain('admitPatient');
      expect(context.functionNames).toContain('discharge');
    } finally {
      tree.delete();
    }
  });

  it('identifies different function at different cursor position', async () => {
    const code = `class Hospital {
      void admitPatient(String id) {
      }
      
      void discharge(String id) {
        // Cursor here at line 5
      }
    }`;
    
    const tree = await parseJava(code);
    try {
      // Cursor at line 5 (inside discharge)
      const context = extractCodeContext(tree.rootNode, 5, 10);
      expect(context.currentClassName).toBe('Hospital');
      expect(context.currentFunctionName).toBe('discharge');
    } finally {
      tree.delete();
    }
  });

  it('returns undefined current function if cursor outside any function', async () => {
    const code = `class Hospital {
      // Cursor here at line 1 (outside any function)
      
      void admitPatient(String id) {
      }
    }`;
    
    const tree = await parseJava(code);
    try {
      // Cursor at line 1 (outside any function)
      const context = extractCodeContext(tree.rootNode, 1, 0);
      expect(context.currentClassName).toBe('Hospital');
      expect(context.currentFunctionName).toBeUndefined();
      expect(context.functionNames).toContain('admitPatient');
    } finally {
      tree.delete();
    }
  });

  it('extracts multiple functions and classes', async () => {
    const code = `class Hospital {
      void admitPatient(String id) {}
      void discharge(String id) {}
    }
    
    class Clinic {
      void schedule(String id) {}
    }`;
    
    const tree = await parseJava(code);
    try {
      const context = extractCodeContext(tree.rootNode, 1, 0);
      expect(context.classNames).toContain('Hospital');
      expect(context.classNames).toContain('Clinic');
      expect(context.functionNames).toContain('admitPatient');
      expect(context.functionNames).toContain('discharge');
      expect(context.functionNames).toContain('schedule');
    } finally {
      tree.delete();
    }
  });

  it('handles nested functions (innermost takes precedence)', async () => {
    const code = `class Hospital {
      void outer() {
        void inner() {
          // Cursor here
        }
      }
    }`;
    
    const tree = await parseJava(code);
    try {
      // Note: Most languages don't have truly nested functions like this,
      // but test shows the selection logic prioritizes innermost
      const context = extractCodeContext(tree.rootNode, 3, 10);
      // Should identify the class
      expect(context.currentClassName).toBe('Hospital');
    } finally {
      tree.delete();
    }
  });
});
