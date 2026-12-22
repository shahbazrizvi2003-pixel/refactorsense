# Phase 06.1 Implementation: Instance Field Support

## Changes Required to src/validation/evidence.ts

### Change 1: Extend `predicate()` function

**Location**: Around line 16

**Current Code**:
```typescript
function predicate(n: Node): string | undefined {
 n=unwrap(n);
 if (['unary_expression','not_operator'].includes(n.type)) {
  const child=children(n)[0]; if (!child || !/^(?:!|not\b)/.test(n.text.trim())) return;
  const p=predicate(child); const m=p && comparison.exec(p); return m ? m[1]+inverse[m[2]]+m[3] : undefined;
 }
 if (n.type === 'identifier') return n.text+'==true';
 if (!['binary_expression','comparison_operator'].includes(n.type)) return;
 // ... rest
}
```

**Required Extension** (Insert after `if (n.type === 'identifier')` check):
```typescript
function predicate(n: Node): string | undefined {
 n=unwrap(n);
 
 // Phase 06.1: Handle member access (this.field)
 if (n.type === 'member_access' || n.type === 'field_access') {
   const obj = n.childForFieldName('object');
   const field = n.childForFieldName('field');
   
   if (obj?.text === 'this' && field) {
     // Extract field name and pass to recursive processing
     const fieldName = field.text;
     // Find the operator and value in parent context
     const parent = n.parent;
     if (parent && ['binary_expression','comparison_operator'].includes(parent.type)) {
       const parentText = parent.text.replace(/\s/g, '');
       const m = comparison.exec(parentText);
       if (m && m[1].includes(fieldName)) {
         return m[1] + m[2] + m[3];
       }
     }
     return fieldName + '==true'; // Field reference alone
   }
 }
 
 if (n.type === 'identifier') return n.text+'==true';
 if (!['binary_expression','comparison_operator'].includes(n.type)) return;
 // ... rest of existing code
}
```

---

### Change 2: Extend `findMatchingFunction()` to detect fields

**Location**: Around line 51

**Current Code**:
```typescript
function findMatchingFunction(fns: Node[], name: string): Node | null {
 const candidates = fns.filter(fn => fn.type === 'function_definition' ? !!pythonParameter(fn, name) : hasParameter(fn, name));
 if (candidates.length === 1) return candidates[0];
 // ... Python-specific logic
 return null;
}
```

**Required Extension** (Add after checking parameters, before Python-specific logic):
```typescript
function findMatchingFunction(fns: Node[], name: string): Node | null {
 const candidates = fns.filter(fn => fn.type === 'function_definition' ? !!pythonParameter(fn, name) : hasParameter(fn, name));
 if (candidates.length === 1) return candidates[0];
 
 // Phase 06.1: Check for instance fields in Java classes
 for (const fn of fns) {
   if (fn.type === 'method_declaration' || fn.type === 'function_definition') {
     // Find enclosing class
     let parent = fn.parent;
     while (parent && parent.type !== 'class_declaration') {
       parent = parent.parent;
     }
     
     if (parent && parent.type === 'class_declaration') {
       // Look for field declaration with matching name
       const classBody = parent.childForFieldName('body');
       if (classBody) {
         const fields = children(classBody).filter(c => c.type === 'field_declaration');
         for (const field of fields) {
           // Extract field name from declaration
           const fieldName = extractFieldNameFromDeclaration(field);
           if (fieldName === name) {
             return fn; // Found field in this class; validate in this method
           }
         }
       }
     }
   }
 }
 
 // ... Python-specific logic (unchanged)
 return null;
}

// Helper function (add after findMatchingFunction)
function extractFieldNameFromDeclaration(node: Node): string | null {
 // Handle: "private int capacity;" → extract "capacity"
 const declarators = node.childForFieldName('declarator') || node.childForFieldName('declarators');
 if (declarators) {
   const declArray = declarators.type === 'declarators' ? children(declarators) : [declarators];
   for (const decl of declArray) {
     if (decl.type === 'variable_declarator') {
       const name = decl.childForFieldName('name');
       if (name && name.type === 'identifier') {
         return name.text;
       }
     }
   }
 }
 return null;
}
```

---

### Change 3: Handle `this.field` in Java pattern matching

**Location**: Around line 230 (in `evaluateCandidates` function, Java section)

**Current Logic** only matches simple identifiers. Need to extend to match `this.field` patterns.

**Add after the simpleComparison.exec() check**:
```typescript
 // Phase 06.1: Try field patterns (this.field >= threshold)
 const fieldPattern = /^this\.([A-Za-z_]\w*)\s*(>=|<=|==|!=|>|<)\s*(-?\d+|null|true|false)$/.exec(candidate.replace(/\s/g, ''));
 if (fieldPattern) {
   const [, fieldName, op, raw] = fieldPattern;
   const fn = findMatchingFunction(fns, fieldName);
   if (fn) {
     const value = raw.replace('null', 'null').replace('true', 'true').replace('false', 'false');
     
     // Look for guard on this.field in method body
     for (const stmt of children(fn.childForFieldName('body'))) {
       if (stmt.type !== 'if_statement' || stmt.childForFieldName('alternative') || !throwsDirectly(stmt.childForFieldName('consequence'))) break;
       const cond = stmt.childForFieldName('condition');
       if (cond) {
         const actual = predicate(cond);
         if (actual) {
           const passed = actual === fieldName + inverse[op] + value;
           const failed = actual === fieldName + op + value;
           if (passed || failed) {
             return {...base, line: stmt.startPosition.row + 1, column: stmt.startPosition.column, status: passed ? 'passed' : 'failed', message: c.title + (passed ? ': entry guard matches candidate condition' : ': entry guard rejects the required condition')};
           }
         }
       }
     }
   }
 }
```

---

## Summary of Changes

1. **predicate()**: Add member_access handling to extract field patterns
2. **findMatchingFunction()**: Add class field detection logic + helper function
3. **evaluateCandidates()**: Add fieldPattern regex and validation logic for `this.field` patterns

## Expected Test Results After Implementation

**Before**: phase06-java-fields.test.ts mostly UNVERIFIED or FAILED
**After**: phase06-java-fields.test.ts mostly PASSED for supported patterns

**Run Tests**:
```bash
npm test -- test/validation/phase06-java-fields.test.ts
```

**Expected**: 5/5 tests passing
- ✅ Instance field numeric boundary
- ✅ Instance field null check
- ✅ Multiple instance field guards
- ✅ Parameter vs field distinction
- ✅ Unsupported array fields (correctly unverified)

## Regression Check

After implementation:
```bash
npm test
```

**Expected**: 358 → 363+ passing (new tests), 0 failed
