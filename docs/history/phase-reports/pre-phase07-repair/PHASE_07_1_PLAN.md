# Phase 07.1: Static Validation Repairs — Implementation Plan

## Baseline Status

**Current State:**
- Version: 2.1.7
- Tests: 415 passed | 1 skipped (100% passing)
- Build: ✅ Succeeds
- Typecheck: ✅ 0 errors
- Git: 85cfd93 (Phase 06.6 merged)

**Key Files Under Review:**
- `src/validation/evidence.ts` (500+ lines) — Main validation logic
- `src/validation/patterns.ts` (460 lines) — Pattern registry with 5 evaluators
- `src/validation/python-contracts.ts` — Python-specific validation
- Test suite: batch1-hospital.test.ts (all 23 tests passing)

---

## Defect Categories for Phase 07.1

### 1. **Incorrect Condition Polarity** (Issue Type: False Positive)
   - **Description**: Java membership condition classified as PASSED when it contradicts the requirement
   - **Example**: A condition checking if `patient_id NOT in admissions` (rejection guard) is mistakenly validated as PASSED when requirement says "patient must be in admissions"
   - **Files to Review**: evidence.ts (lines ~350-380, membership guard logic)
   - **Fix Strategy**: Distinguish between required valid conditions and rejection predicates
   - **Test Case Needed**: Positive membership guard vs. rejection membership guard

### 2. **Java Compound Numerical Ranges** (Issue Type: Under-Detection)
   - **Description**: Complex range checks with AND/OR/negation not recognized
   - **Examples**:
     - `x < 50 || x > 100` (outside range) vs. `x >= 50 && x <= 100` (inside range)
     - Negated boundary: `!(x >= 50)` equivalent to `x < 50`
     - Separate guards: sequential `if (x < 50) throw` and `if (x > 100) throw`
   - **Files to Review**: evidence.ts (predicate extraction), patterns.ts
   - **Fix Strategy**: Expand predicate logic to handle boolean operators and negation
   - **Test Cases Needed**: 
     - AND boundaries (must pass both)
     - OR boundaries (reject if either true)
     - Negated comparisons

### 3. **Null and Blank Validation** (Issue Type: Partial Detection)
   - **Description**: Equivalent Java and Python null/blank checks not uniformly recognized
   - **Examples**:
     - Java: `x != null && !x.trim().isEmpty()`
     - Python: `x is not None and x.strip()`
     - Reverse: `x == null || x.trim().isEmpty()` (combined blank check also establishes non-null)
   - **Files to Review**: evidence.ts (null guard logic), patterns.ts
   - **Status**: Partially implemented; needs improvement
   - **Test Cases Needed**: Various null/blank combinations Java & Python

### 4. **Collection Membership** (Issue Type: Under-Detection)
   - **Description**: Java containsKey(), contains() and Python membership not fully recognized
   - **Examples**:
     - Java: `if (!collection.contains(item))` throw → requires `item in collection`
     - Java: `if (!map.containsKey(key))` throw → requires key existence
     - Python: `if key not in self.dict` throw → requires key existence
   - **Files to Review**: evidence.ts (guard patterns), patterns.ts
   - **Fix Strategy**: Expand guard matching to include collection-specific predicates
   - **Test Cases Needed**: contains(), containsKey(), in, not in patterns

### 5. **Numerical Boundary Mismatches** (Issue Type: False Negative)
   - **Description**: Provably incorrect limits not detected as FAILED
   - **Examples**:
     - Requirement: "max 50"
     - Implementation: `if (x >= 60)` throw → Should be FAILED (allows 51-59)
     - Requirement: "min 0"
     - Implementation: `if (x < -5)` throw → Should be FAILED (allows -4 to -1)
   - **Files to Review**: evidence.ts (boundary comparison logic)
   - **Fix Strategy**: Compare actual boundary values numerically, not just operators
   - **Test Cases Needed**: Mismatched boundaries (too permissive, too strict)

### 6. **Identifier Comparisons** (Issue Type: Under-Detection)
   - **Description**: Variable-to-variable comparisons not recognized (e.g., `balance >= amount`)
   - **Examples**:
     - Java: `if (balance < amount)` throw
     - Python: `if balance < amount` throw
     - Identifier binding: `occupiedBeds`, `occupied_beds` (camelCase/snake_case)
   - **Files to Review**: evidence.ts (predicate extraction, identifierKey)
   - **Status**: Partially implemented; needs refinement
   - **Test Cases Needed**: identifier-to-identifier comparisons, case variations

### 7. **Arithmetic Conditions** (Issue Type: Edge Case)
   - **Description**: Straightforward arithmetic in validation conditions
   - **Examples**:
     - `if (total_cost - discount < 0)` throw
     - `if (remaining_items + 1 > capacity)` throw
   - **Files to Review**: evidence.ts (predicate extraction)
   - **Status**: Likely UNVERIFIED (conservative, correct)
   - **Test Cases Needed**: Simple arithmetic patterns (addition, subtraction)

### 8. **Boolean Return Conditions** (Issue Type: Under-Detection)
   - **Description**: Boolean return expressions when requirement describes classification
   - **Examples**:
     - Requirement: "verify that patient is eligible" (boolean classification)
     - Implementation: `return patient_age >= 18` (boolean return, not exception guard)
   - **Files to Review**: evidence.ts (expected evidence matching)
   - **Status**: May be incorrectly classified as unsupported
   - **Test Cases Needed**: Boolean classifications vs. rejection guards

### 9. **Validation Classification** (Issue Type: Policy)
   - **Description**: Maintain correct status values (PASSED, FAILED, UNVERIFIED)
   - **Policy**:
     - ✅ PASSED: Sufficient matching static evidence
     - ❌ FAILED: Established contradiction or provably missing validation
     - ❓ UNVERIFIED: Insufficient evidence, ambiguous context, unsupported behavior
   - **Violations to Avoid**:
     - Converting UNVERIFIED to FAILED unnecessarily
     - Fabricating PASSED because similar text appears
   - **Files to Review**: All evaluators in evidence.ts, patterns.ts
   - **Test Cases**: Verify classification logic in boundary/edge cases

### 10. **Regression Tests** (Issue Type: Coverage)
   - **Description**: Add tests for every repaired defect
   - **Strategy**:
     - Positive test: Correct implementation → PASSED
     - Negative test: Intentional violation → FAILED
     - Boundary test: Edge values
     - Missing guard: Absent validation → UNVERIFIED
     - Adversarial: Technically unrelated code → UNVERIFIED
   - **Test File**: `test/validation/phase07-static-repairs.test.ts` (new)
   - **Coverage Target**: All 10 issue types

---

## Implementation Approach

### Phase 1: Investigation & Root Cause Analysis (1 hour)
1. Identify which defects actually manifest in current test suite
2. Trace code paths where false positives/negatives occur
3. Document exact scenarios triggering each defect
4. Measure impact (which tests would fail if regression tests existed)

### Phase 2: Core Fixes (3 hours)
1. Fix polarity logic in membership checks
2. Enhance predicate extraction for compound ranges
3. Improve boundary value comparison
4. Expand collection membership patterns
5. Refine identifier comparison logic
6. Add arithmetic expression support where safe

### Phase 3: Validation Classification Review (1 hour)
1. Audit all PASSED/FAILED/UNVERIFIED decisions
2. Ensure policy compliance
3. Fix any incorrect classifications
4. Review edge cases

### Phase 4: Regression Testing (1 hour)
1. Create comprehensive test suite (phase07-static-repairs.test.ts)
2. Test all 10 issue types
3. Run full test suite
4. Verify no regressions in existing 415 tests

---

## Files to Create/Modify

**Create:**
- `test/validation/phase07-static-repairs.test.ts` (new test file, ~300-500 lines)

**Modify:**
- `src/validation/evidence.ts` (refine predicate logic, improve classification)
- `src/validation/patterns.ts` (add/enhance evaluators)
- `src/validation/python-contracts.ts` (if needed)

**Review (no changes expected):**
- `src/validation/workspace.ts`
- `src/ai/generator.ts`

---

## Success Criteria

✅ All 415 existing tests remain passing  
✅ New regression tests for all 10 defect types  
✅ No UNVERIFIED conversions to FAILED unnecessarily  
✅ Polarity logic corrected for membership checks  
✅ Compound numeric ranges recognized where valid  
✅ Boundary mismatches detected as FAILED  
✅ Identifier comparisons working  
✅ Boolean classifications distinguished from rejection guards  
✅ Build succeeds (`npm run build`)  
✅ Typecheck clean (`npm run typecheck`)

---

## Time Budget Remaining
- Allocated: 6 hours
- Phase 1 (Investigation): 1 hour
- Phase 2 (Fixes): 3 hours
- Phase 3 (Classification Review): 1 hour
- Phase 4 (Regression Testing): 1 hour
- **Total: 6 hours** ✓

