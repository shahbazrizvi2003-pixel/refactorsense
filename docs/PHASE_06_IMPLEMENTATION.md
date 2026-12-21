# Phase 06 Implementation Guide

## Phase 06.1: Java Instance Field Validation

**Goal**: Extend evidence.ts to validate `this.field` guards in addition to parameters

**Current State**:
- ✅ Parameter guards work: `if (capacity < 50)`
- ❌ Field guards don't work: `if (this.capacity < 50)`

**Implementation Steps**:

### Step 1: Extend Pattern Matching in evidence.ts

**Location**: `src/validation/evidence.ts`, function `predicate()`

**Current Logic**:
```typescript
function predicate(n: Node): string | undefined {
  // Returns normalized predicate like "capacity>=50"
  // Only handles simple identifiers or binary expressions
}
```

**Required Extension**:
- Detect `this.fieldName` member expressions
- Extract field name and normalize to `fieldName>=50` format
- Handle both `this.field` and direct `field` references

**Code Change**:
```typescript
function predicate(n: Node): string | undefined {
  n = unwrap(n);
  
  // Handle member access: this.field
  if (n.type === 'member_access' || n.childForFieldName('object')) {
    const obj = n.childForFieldName('object');
    const field = n.childForFieldName('field');
    if (obj?.text === 'this' && field) {
      // Recursively process: convert this.field >= 50 → field >= 50
      const operator = ...; // Extract operator
      const value = ...; // Extract value
      return `${field.text}${operator}${value}`;
    }
  }
  
  // ... rest of existing logic
}
```

### Step 2: Update findMatchingFunction()

**Current Issue**: Only looks for parameters, not fields

**Required**: Add fallback to check if `fieldName` exists as instance variable

**Code Change**:
```typescript
function findMatchingFunction(fns: Node[], name: string): Node | null {
  // ... existing parameter check
  
  // NEW: Check if any function has access to this.fieldName
  for (const fn of fns) {
    const classNode = fn.parent?.parent; // Navigate to enclosing class
    if (classNode?.type === 'class_declaration') {
      const fields = children(classNode.childForFieldName('body'))
        .filter(c => c.type === 'field_declaration')
        .map(f => extractFieldName(f));
      
      if (fields.includes(name)) {
        return fn; // Field exists in this class; validate in this function
      }
    }
  }
  
  return null;
}
```

### Step 3: Add Test Coverage

**Test File**: `test/validation/phase06-java-fields.test.ts` ✅ CREATED

**Test Cases**:
1. Simple field guard: `this.capacity >= 50`
2. Null check: `this.patient == null`
3. Multiple fields in sequence
4. Parameter vs field disambiguation
5. Array fields (unsupported pattern)

**Run Tests**:
```bash
npm test -- test/validation/phase06-java-fields.test.ts
```

**Expected**: Tests should mostly fail (not yet implemented), then pass after Step 1-2 complete

### Step 4: Verify No Regressions

**Run Full Suite**:
```bash
npm test
```

**Expected**: 358 passing → 365+ passing (new tests added, old tests still pass)

---

## Phase 06.1.2: Collection Membership (Future)

**Preview**: After fields work, extend to handle collection operations

**Example Patterns**:
- `if (!admissions.contains(patientId)) throw...`
- `if (blockedList.containsKey(id)) throw...`

**Effort**: 4-6 hours

---

## Phase 06.1.3: Enum Validation (Future)

**Preview**: Support enum value checks

**Example**:
- `if (!Status.VALID.contains(status)) throw...`

**Effort**: 3-4 hours

---

## Phase 06.1.4: Exception Type Validation (Future)

**Preview**: Match specific exception types

**Example**:
- `if (x < 0) throw new IllegalArgumentException(...)`

**Effort**: 2-3 hours

---

## Implementation Checklist

- [ ] Update `predicate()` to handle `this.field` syntax
- [ ] Update `findMatchingFunction()` to detect fields in class context
- [ ] Run phase06-java-fields.test.ts → pass all 5 tests
- [ ] Run full test suite → 365+ tests passing, 0 failed
- [ ] Verify no regressions in existing tests
- [ ] Update README/docs with Java field support note
- [ ] Commit: "Phase 06.1: implement Java instance field validation"
- [ ] Move to Phase 06.1.2 (collections)

---

## Debugging Notes

**If tests fail after implementation**:

1. Check `predicate()` output: Does it normalize `this.field >= 50` correctly?
   ```typescript
   console.log(predicate(node)); // Should output "field>=50"
   ```

2. Check `findMatchingFunction()`: Is it finding the right function/field?
   ```typescript
   console.log(findMatchingFunction(fns, "capacity")); // Should find the method
   ```

3. Check AST structure: Use `node.type` and `node.text` to debug tree-sitter nodes
   ```typescript
   console.log(n.type); // "member_access" or "field_access"?
   ```

---

**Status**: Ready to implement. Tests created; evidence.ts awaiting modification.

**Next**: Implement Step 1 & 2 above in src/validation/evidence.ts
