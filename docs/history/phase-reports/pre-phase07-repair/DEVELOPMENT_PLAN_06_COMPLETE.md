# RefactorSense v3.0 Development Plan: Complete Phases 06.1-06.3 + Defects

## Overview

**Current State**: 377 tests passing, Phase 06.1-3 partial, 5 defects pending

**Goal**: Complete all defects + Phase 06.2/3 implementation tasks to reach v3.0 release readiness

**Effort**: ~24-30 hours estimated

**Timeline**: Incremental, with typecheck + test verification after each task

---

## Task Breakdown

### TASK 1: Fix Five Known Defects (1-2 hrs)

**Defect D-001: Gate threshold inconsistency**
- Issue: Gate logic may have inconsistent pass/fail logic
- Fix: Verify gate requires 2+ passed cases minimum
- Files: src/gate/gate.ts
- Test: Existing gate tests should catch regressions

**Defect D-002: Stale cache not cleared**
- Issue: Validation results cached but not invalidated on code changes
- Fix: Clear cache on file modification or requirement update
- Files: src/validation/cache.ts (if exists) or evidence.ts
- Test: Real-time validation tests

**Defect D-003: Module ambiguity unresolved**
- Issue: Multiple modules with same name cause validation conflicts
- Fix: Enforce unique module IDs, improve error messages
- Files: src/requirements/types.ts, validation logic
- Test: Cross-module tests

**Defect D-004: Legacy service not removed**
- Issue: Old service code still present, not used
- Fix: Identify and remove legacy service files
- Files: TBD (search for unused services)
- Test: Ensure no imports remain

**Defect D-005: verify-package.js**
- Status: ✅ ALREADY FIXED (commit 2c2106e)
- Skip this one

**Deliverables**: 
- Bug fixes applied
- Zero new test failures
- npm run typecheck passes

---

### TASK 2: Integrate PatternRegistry (Phase 06.2 Task 2.1) (3-4 hrs)

**Goal**: Refactor evidence.ts to use PatternRegistry without changing behavior

**Steps**:
1. Import patternRegistry from patterns.ts
2. Update evaluateCandidates() to try each pattern in order
3. Maintain backward compatibility (Python guards still work)
4. Run full test suite to verify no regressions

**Files**:
- src/validation/evidence.ts (refactor)
- src/validation/patterns.ts (use existing)

**Before/After**:
- Before: 377 tests passing
- After: 377 tests still passing (no new tests, just refactoring)

**Key Preservations**:
- All 358 baseline tests pass
- All 5 Phase 06.1 tests pass
- All 5 Phase 06.2 setup tests pass
- All 9 Phase 06.3 adversarial tests pass

**Success**: Zero regressions, typecheck passes

---

### TASK 3: E-commerce Fixtures & Tests (Phase 06.2 Task 2.2) (6-8 hrs)

**Goal**: Create realistic E-commerce domain with 4 modules, good/bad implementations

**Modules** (Java + Python good/bad fixtures):
1. **ProductCatalog** - Product management
   - Requirements: productId not null, price >= 0, quantity >= 0
   - Good: Checks all boundaries
   - Bad: Missing null check

2. **ShoppingCart** - Cart operations
   - Requirements: Item in catalog, cart total >= min order
   - Good: Validates items before adding
   - Bad: Allows invalid items

3. **OrderProcessor** - Order creation
   - Requirements: Items not null, total > 0
   - Good: Validates before processing
   - Bad: Skips validation

4. **PaymentGateway** - Payment processing
   - Requirements: Method not null, amount > 0
   - Good: Checks credentials and amount
   - Bad: Missing amount check

**Files to Create**:
- samples/ecommerce.json (domain config, 20+ requirements)
- test/fixtures/batch-ecommerce/ProductCatalog-good.java
- test/fixtures/batch-ecommerce/ProductCatalog-bad.java
- test/fixtures/batch-ecommerce/ShoppingCart-good.java
- test/fixtures/batch-ecommerce/ShoppingCart-bad.java
- test/fixtures/batch-ecommerce/OrderProcessor-good.java
- test/fixtures/batch-ecommerce/OrderProcessor-bad.java
- test/fixtures/batch-ecommerce/PaymentGateway-good.java
- test/fixtures/batch-ecommerce/PaymentGateway-bad.java
- test/validation/batch-ecommerce.test.ts (12+ test cases)

**Tests Expected**:
- Good implementations: Pass guard validation
- Bad implementations: Fail or stay unverified (never false positive)
- Mixed scenarios: Partial pass scenarios

**Verification**:
- npm test → adds ~12 tests
- Total should reach 389+ tests passing
- No regressions on existing tests

---

### TASK 4: CLI Smoke Test & EXTENDING.md (Phase 06.2 Task 2.3) (2-3 hrs)

**Goal**: Automated cross-domain validation, docs for adding new domains

**Files to Create**:
- scripts/smoke-test.ts (automated CLI test)
- docs/EXTENDING.md (domain integration guide)

**Smoke Test Features**:
- Load all domain configs (hospital.json, inventory.json, ecommerce.json)
- For each module: parse fixtures, run validation, report results
- Summary: X domains, Y modules, Z test cases, all passing
- Exit code 0 on success, 1 on failure

**Example Output**:
```
Smoke Test Results:
- Hospital: 4 modules, 24 cases, 24 passed ✓
- Inventory: 4 modules, 24 cases, 24 passed ✓
- E-commerce: 4 modules, 20 cases, 20 passed ✓
Total: 12 modules, 68 cases, 68 passed ✓
```

**EXTENDING.md Content**:
- How to create domain config JSON
- How to structure good/bad fixtures
- How to write test cases
- Example: Adding a new domain (e.g., Finance)
- PatternRegistry documentation

**Verification**:
- npm run smoke-test executes successfully
- docs/EXTENDING.md comprehensive and clear

---

### TASK 5: Extend Adversarial Tests (Phase 06.3 Expansion) (2-3 hrs)

**Goal**: Add adversarial tests for new E-commerce patterns

**New Test Cases**:
- E-commerce specific guards (collection operations, field checks)
- Cross-module validation (e.g., OrderProcessor depends on CartManager)
- State consistency (e.g., payment only after items added)
- Enum validation (order status, payment methods)

**Files**:
- test/validation/phase06-adversarial.test.ts (extend existing)

**Test Scenarios**:
- Correct multi-module interaction (should pass)
- Missing cross-module guards (should fail or unverified)
- State order violations (should fail)
- Ambiguous collection operations (should unverified)

**Expected Results**:
- +6-8 new test cases
- Total adversarial tests: 15-17
- Final test suite: 395+ tests passing

---

### TASK 6: Documentation Updates (1-2 hrs)

**Goal**: Reflect completed architecture, limitations, roadmap

**Files to Update**:
- README.md - Add Java parity section, E-commerce example
- docs/ARCHITECTURE.md - Add PatternRegistry design
- docs/LIMITATIONS.md - Add Phase 06.3 coverage, known issues
- PHASE_06_COMPLETE_STATUS.md - Final status report

**Content**:
- Supported patterns (Python + Java)
- Domains (Hospital, Inventory, E-commerce)
- Limitations and future work
- v3.0 release notes

---

## Execution Order

1. ✅ Fix typecheck errors (baseline)
2. 🔧 TASK 1: Defect fixes (1-2 hrs)
   - npm run typecheck
   - npm test
3. 🔧 TASK 2: PatternRegistry integration (3-4 hrs)
   - npm run typecheck
   - npm test → 377 tests still passing
4. 🔧 TASK 3: E-commerce fixtures (6-8 hrs)
   - npm test → 389+ tests passing
5. 🔧 TASK 4: Smoke test (2-3 hrs)
   - npm run smoke-test
6. 🔧 TASK 5: Adversarial tests (2-3 hrs)
   - npm test → 395+ tests
7. 🔧 TASK 6: Documentation (1-2 hrs)

**Total**: ~18-25 hrs of implementation work

---

## Success Criteria

- ✅ All 5 defects fixed
- ✅ PatternRegistry integrated without regressions
- ✅ E-commerce domain fully operational
- ✅ Smoke test automated
- ✅ 395+ tests passing (358 baseline + 37 new)
- ✅ npm run typecheck passes
- ✅ Zero false positives in adversarial tests
- ✅ Documentation complete and accurate
- ✅ Hospital and Inventory functionality preserved
- ✅ Not committed (per user instruction)

---

## Risks & Mitigations

| Risk | Mitigation |
|------|-----------|
| PatternRegistry refactoring breaks evidence.ts | Run tests after each change, revert if needed |
| E-commerce fixtures too ambitious | Start with ProductCatalog, add modules incrementally |
| Smoke test integration issues | Test locally first, then automate |
| Adversarial tests too strict | Use realistic edge cases, allow unverified status |
| Documentation outdated | Update after each task |

---

## Notes

- **User Constraints**: Do not commit, do not build VSIX, do not increment version, do not begin Phase 06.4
- **Preservation**: Hospital, Inventory, all regression tests, real-time validation, classifications, gate minimum, requirement-driven logic, cursor independence
- **Quality**: No weakened tests, no fabricated results, no forced passes, evidence-based generalization only
- **Verification**: npm run typecheck and npm test after every task

