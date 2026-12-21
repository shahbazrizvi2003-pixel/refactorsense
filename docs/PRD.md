# Product Requirements Document: RefactorSense v2.1.7

## Vision

Enable developers to validate code against structured requirements before execution, using static analysis guided by AI-generated test cases, with no cloud dependency or runtime execution.

## Goal

Demonstrate requirement-driven static validation as a proof-of-concept for two domains (Hospital Management, Inventory Management), achieving conservative evidence classification (PASSED/FAILED/UNVERIFIED) with an extensible foundation for future domains and languages.

## User Stories

### Developer (Day 1: Setup)
> As a developer, I want to import requirements into my VS Code workspace so that my code is validated against them.

**Acceptance Criteria:**
- I can point RefactorSense to a requirements file (JSON, Markdown, text)
- Requirements are stored in `.refactorsense/requirements.json` with a fingerprint
- Duplicate imports don't create duplicates
- Error handling for malformed files

### Developer (Day 2: Generation)
> As a developer, I want to generate test cases from requirements using local AI so that validation is automatic and requirement-traceable.

**Acceptance Criteria:**
- I trigger case generation without leaving the editor
- Ollama qwen2.5-coder:7b runs locally (no cloud call)
- Cases are stored in `.refactorsense/cases.json` with requirement/module linkage
- Fingerprint stored to detect stale cases
- Generation nondeterminism is acknowledged (may differ on rerun)

### Developer (Daily: Validation & Run)
> As a developer, I want to see my code validated live and run only if minimum distinct cases pass so that I catch requirement violations early.

**Acceptance Criteria:**
- Save or Run command triggers validation
- Sidebar shows cases grouped by module with status (PASSED/FAILED/UNVERIFIED)
- Evidence is explained (e.g., "Entry guard found", "Pattern not supported")
- Run blocked if fewer than 2 distinct PASSED cases (default)
- Syntax errors always block run
- Run executes the saved file from its own directory (normal behavior)

### Developer (Troubleshooting)
> As a developer, I want to understand why a case is UNVERIFIED or why my code didn't pass the gate.

**Acceptance Criteria:**
- Sidebar shows exact evidence classification per case
- Hover or click reveals pattern details
- Output channel logs validation reasoning
- Clear message if requirements/cases are out of sync (fingerprint mismatch)

## Supported Languages & Domains

### Java
- **Patterns**: Numeric boundaries, null checks, rejection guards
- **Scope**: Entry-level validation; narrower than Python
- **Domains**: Hospital Admission (sample), future expansion
- **Known gaps**: Collections, enums, exceptions, state updates (Phase 06)

### Python
- **Patterns**: Null/blank, ranges, type checks, membership, state updates
- **Scope**: Advanced contract validation (Phase 05 complete)
- **Domains**: Hospital Management, Inventory Management (samples)
- **Known gaps**: None in core patterns (extensible for new domains)

## Validation Scope

### In Scope (Static Analysis)
- Entry guards (pre-condition checks)
- Numeric/boolean boundaries
- Null/blank validation
- Type checks (Python)
- Collection membership (Python)
- State update contracts (Python, with limitations)
- Code that runs before any side effects

### Out of Scope (Not Static)
- Runtime type inference
- Full symbolic execution
- Dynamic behavior or logic bugs
- Cross-method or cross-module contracts
- Loop invariants
- Arbitrary formulas or non-linear constraints
- Execution speed or resource usage

## Evidence Model

**PASSED**: Static evidence directly matches the allowed condition
- Guard found and semantics match
- Conservative: only on established patterns
- Example: Code `if (id == null) throw` matches `id != null`

**FAILED**: Static evidence contradicts the allowed condition
- Guard found but inverted or negated
- Conservative: only when contradiction is clear
- Example: Code `if (id != null) throw` (inverse) for `id != null`

**UNVERIFIED**: No clear evidence either way
- Pattern not found, unsupported, or ambiguous
- May be correct, may be wrong; we cannot tell
- Example: Complex expression, state-dependent, or no guard at all

## Gate Policy

**Run Allowed**: Distinct PASSED cases ≥ `minPassCount` (default: 2)
- Minimum threshold ensures basic coverage
- Distinct: counted once per unique case ID, not per occurrence
- Syntax error or zero passes → always block

**Run Blocked**: Below threshold or syntax error
- Clear reason given (threshold not met, syntax error)
- Developer must fix code and rerun

## Local AI & No Cloud Dependency

- **Model**: qwen2.5-coder:7b (runs in local Ollama)
- **Prerequisite**: Ollama installed and `ollama pull qwen2.5-coder:7b`
- **Why local**: Data privacy, offline operation, deterministic control
- **Nondeterminism**: Same requirements may generate slightly different cases

## Extensibility & Customization

### New Domains
1. Create requirements file with module/requirement structure
2. Import into workspace
3. Generate cases
4. Write fixtures with good/bad examples
5. Extend patterns in evidence.ts or python-contracts.ts as needed

### Settings
- `minPassCount`: Adjust gate threshold
- `ollama.baseUrl`: Point to different Ollama server (future)
- `ollama.model`: Change model (future; qwen2.5-coder:7b current)

### Patterns
- Add bounded pattern matching to `src/validation/python-contracts.ts`
- Add simple checks to `src/validation/evidence.ts`
- Test with `test/validation/*.test.ts`

## Success Criteria

### MVP (Current v2.1.7)
- ✅ Import requirements
- ✅ Generate cases with AI
- ✅ Validate live code (file-level, cursor-independent)
- ✅ Classify evidence (PASSED/FAILED/UNVERIFIED)
- ✅ Gate execution (minimum 2 passes)
- ✅ Hospital domain (Python, 24 requirements)
- ✅ Inventory domain (Python, 24 requirements)
- ✅ Java support (narrower scope)
- ✅ No cloud dependency
- ✅ 358 tests pass, 1 skipped

### Phase 06 (Future)
- Java pattern parity with Python
- New domains (beyond Hospital/Inventory)
- Richer diagnostics and refactoring hints
- Full requirement-to-code traceability in IDE

## Non-Goals

- Full semantic verification or type checking
- Logic bug detection
- Performance optimization
- General-purpose code review
- Replacing compilers or interpreters
- Paid/cloud services or online collaboration
- Support for other languages (beyond Java/Python for now)
- Automatic code fixes

## Constraints

- **Local-first**: No cloud calls, Ollama must run locally
- **Static only**: No code execution during validation
- **Offline capable**: After initial setup
- **Extensible but bounded**: Support new patterns, not arbitrary formulas
- **Conservative**: PASSED only on clear evidence; UNVERIFIED on doubt

## Rollout & Support

### Beta Phase (Current)
- Sample domains only (Hospital, Inventory)
- Proof-of-concept status
- Testing and feedback from developers
- Known limitations documented

### Stability
- Keep previous VSIX as rollback
- Explicit version increments only
- Test suite must pass before release

## Acceptance Criteria for Release

1. All 42 test suites pass (358 tests)
2. Build succeeds with no warnings (typecheck 0 errors)
3. WASM binaries present and verified
4. Documentation current and accurate
5. Samples (Hospital, Inventory) work end-to-end
6. No hardcoded AI variables or test data
7. Requirements fingerprinting prevents stale cache
8. Gate logic consistent across all entry points

## References

- **docs/ARCHITECTURE.md**: Current folder structure and data flow
- **docs/DECISIONS.md**: Design decisions and rationale
- **docs/KNOWN_LIMITATIONS.md**: Specific gaps and workarounds
- **README.md**: User-facing quick start
