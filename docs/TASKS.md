# Tasks & Roadmap: RefactorSense v2.1.7 → v3.0

## Current Status (v2.1.7)

**Baseline**: ✅ PASSING
- Tests: 358 passed | 1 skipped | 0 failed
- Build: Success
- Typecheck: 0 errors

**Domains**: Hospital Management (Python-first), Inventory Management (Python good/bad fixtures)

**Supported Patterns**:
- Python: Null/blank, ranges, type checks, membership, state updates (Phase 05 complete)
- Java: Null checks, numeric boundaries, rejection guards (narrower scope)

---

## Phase 06: Java Validation Parity & Cross-Domain Generalization

**Goal**: Expand Java support to match Python; generalize patterns to new domains

**Timeline**: 2-3 weeks (estimated)

### Phase 06.1: Java Pattern Expansion

**Task 1.1: Instance Field Validation**
- **What**: Support `this.field >= threshold` guards (not just parameters)
- **Impact**: HospitalAdmissionSystem can use `this.currentAdmissions` instead of parameter
- **Effort**: 2-3 hours
- **Files**:
  - src/validation/evidence.ts (extend pattern matching)
  - test/validation/entry-guard.test.ts (add field tests)
- **Status**: Not started

**Task 1.2: Collection Membership**
- **What**: Validate `.contains()`, `.add()`, collection state changes
- **Example**: `if (!admissions.contains(patientId)) throw...`
- **Effort**: 4-6 hours
- **Files**:
  - src/validation/evidence.ts (new patterns)
  - test/validation/extended-patterns.test.ts (add collection tests)
- **Status**: Not started

**Task 1.3: Enum Validation**
- **What**: Check enum values match allowed set
- **Example**: `if (!Status.VALID.contains(status)) throw...`
- **Effort**: 3-4 hours
- **Files**:
  - src/validation/evidence.ts
  - test/validation/patterns.test.ts
- **Status**: Not started

**Task 1.4: Exception Type Validation**
- **What**: Verify specific exception types thrown
- **Example**: `if (x < 0) throw new IllegalArgumentException(...)`
- **Effort**: 2-3 hours
- **Files**:
  - src/validation/evidence.ts
  - test/validation/safety.test.ts
- **Status**: Not started

**Subtotal Phase 06.1**: ~12-16 hours

---

### Phase 06.2: Cross-Domain Generalization

**Task 2.1: Template Pattern Library**
- **What**: Extract Hospital/Inventory patterns into reusable components
- **Goal**: Make it easy to add new domains without code changes
- **Effort**: 4-6 hours
- **Files**:
  - src/ai/generator.ts (refactor prompt templates)
  - src/validation/evidence.ts (generic pattern registry)
  - docs/EXTENDING.md (new: how to add domain)
- **Status**: Not started

**Task 2.2: New Domain: E-commerce (Example)**
- **What**: Create sample requirements and fixtures for e-commerce (product, cart, order, payment)
- **Goal**: Prove generalization works; 24 requirements across 4 modules
- **Effort**: 6-8 hours
- **Files**:
  - samples/requirements/ecommerce.json (new)
  - test/fixtures/batch-ecommerce/ (new: fixtures and cases)
  - test/validation/batch-ecommerce.test.ts (new: tests)
- **Status**: Not started

**Task 2.3: CLI Smoke Test**
- **What**: Automated end-to-end test: import → generate → validate → gate
- **Goal**: Catch regressions across all domains
- **Effort**: 3-4 hours
- **Files**:
  - scripts/smoke-test.ts (new)
  - Makefile or package.json task
- **Status**: Not started

**Subtotal Phase 06.2**: ~13-18 hours

---

### Phase 06.3: Adversarial & Negative Testing

**Task 3.1: False Positive Regression**
- **What**: Ensure correct code passes; incorrect code fails (not passes)
- **Effort**: 4-6 hours
- **Files**:
  - test/validation/negative-patterns.test.ts (new)
  - Collect edge cases from real code
- **Status**: Not started

**Task 3.2: Ambiguous Case Handling**
- **What**: Test cases where evidence is unclear; must stay UNVERIFIED
- **Effort**: 2-3 hours
- **Files**:
  - test/validation/ambiguous-cases.test.ts (new)
- **Status**: Not started

**Task 3.3: Generation Quality Assurance**
- **What**: Verify Ollama generates meaningful, non-contradictory cases
- **Effort**: 3-4 hours
- **Files**:
  - test/ai/generation-quality.test.ts (new)
- **Status**: Not started

**Subtotal Phase 06.3**: ~9-13 hours

---

### Phase 06.4: Live Testing in IDE

**Task 4.1: Fresh Ollama Generation**
- **What**: Generate cases for Hospital/Inventory with real Ollama; compare to fixtures
- **Effort**: 2-3 hours
- **Status**: Not started

**Task 4.2: IDE Workflow Verification**
- **What**: Manual: import → generate → view → edit → validate → run
- **Effort**: 2-3 hours
- **Status**: Not started

**Task 4.3: Multi-Workspace Testing**
- **What**: Test workspace switching, stale data handling
- **Effort**: 1-2 hours
- **Status**: Not started

**Subtotal Phase 06.4**: ~5-8 hours

---

## Phase 06 Summary

**Total Effort**: ~40-55 hours (1-1.5 weeks, 1 developer)

**Deliverables**:
- ✅ Java field, collection, enum, exception validation
- ✅ Generalized domain templates
- ✅ E-commerce example domain
- ✅ CLI smoke tests
- ✅ Adversarial test suite
- ✅ IDE workflow verification
- ✅ Docs: EXTENDING.md, Phase 06 completion report

**Gate for v3.0 Release**:
- All Phase 06 tasks complete
- Test suite green (expect 450+ tests)
- Build & typecheck pass
- VSIX verified with new patterns
- Two+ working domains (Hospital, Inventory, E-commerce)
- Java parity achieved for planned patterns

---

## Beyond Phase 06: Future Roadmap

### Phase 07: Richer Diagnostics & Refactoring Hints
- Provide "how to fix" suggestions alongside validation results
- Build stamp and source versioning enhancements
- IDE integration for quick fixes

### Phase 08: Advanced Contracts
- Cross-method state contracts
- Loop invariants (bounded)
- Arithmetic formula validation (bounded)

### Phase 09: Scaling & Performance
- Incremental validation (diff-based)
- Parallel validation for multi-file projects
- Caching and fingerprint optimizations

### Phase 10: Ecosystem
- Language extensions (C#, Go, Rust)
- Cloud Ollama option (optional)
- Team collaboration and requirement versioning

---

## Completed Tasks (v2.1.7)

- ✅ Requirement import/validation/storage
- ✅ Ollama integration (qwen2.5-coder:7b)
- ✅ Case generation and fingerprinting
- ✅ Python validation (Phase 05 complete)
- ✅ Java basic patterns (Phase 04B baseline)
- ✅ Cursor-independent validation (Phase 05C.2)
- ✅ Gate logic (minimum 2 passes)
- ✅ Hospital Management domain (24 requirements)
- ✅ Inventory Management domain (24 requirements)
- ✅ Sidebar UI with case grouping
- ✅ Full test suite (358 tests passing)
- ✅ Documentation (architecture, PRD, decisions, limitations, demo, testing)

---

## Open Issues (To Fix Before v3.0)

### Defect Tracking

| ID | Issue | Priority | Phase | Status |
|---|---|---|---|---|
| D-001 | Gate threshold inconsistency | Medium | 06 | Not started |
| D-002 | Stale cache not cleared | Medium | 06 | Not started |
| D-003 | Module ambiguity unresolved | Low | 06 | Not started |
| D-004 | Legacy service not removed | Low | 06 | Not started |
| D-005 | verify-package.js | ✅ FIXED | — | ✅ Commit 2c2106e |

---

## Development Checklist for Phase 06

Before merging to main:
- [ ] All Phase 06.1-4 tasks complete
- [ ] 450+ tests passing (358 current + ~100 new)
- [ ] Zero new defects introduced
- [ ] Build succeeds, typecheck 0 errors
- [ ] README/docs updated with Java parity notes
- [ ] E-commerce fixtures verified end-to-end
- [ ] VSIX regenerated and verified
- [ ] Version bumped to v3.0.0
- [ ] Release notes written
- [ ] Previous VSIX (v2.1.7) backed up

---

## Next: Phase 06 Kickoff

**Start Date**: 2026-12-21 (immediate)

**First Tasks**:
1. Create test fixtures for Phase 06.1 (instance fields, collections)
2. Extend evidence.ts pattern matching
3. Write tests for each new Java pattern
4. Run suite → verify no regressions

**Success Metric**: Phase 06.1 (Java expansion) complete with 50+ new tests passing

---

**Last Updated**: 2026-12 (v2.1.7, commit 2c2106e)
