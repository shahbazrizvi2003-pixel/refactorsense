# Design Decisions: RefactorSense v2.1.7

## 1. Requirement-Driven Validation Over Static Rules

**Decision**: Generate test cases from requirements instead of shipping built-in rules.

**Rationale**:
- **v1.x shipped 18 hard-coded rules** (string concat in loops, nesting depth, etc.)
- Rules are domain-agnostic and don't directly connect to business logic
- v2.x shifts to **requirement-driven**: requirements define what matters, cases define how to test
- Enables domain-specific validation (Hospital, Inventory) without code changes

**Trade-off**: 
- Requires requirements file and AI generation setup (more work upfront)
- Gains flexibility and requirement traceability (long-term value)

**Impact**: Core architecture changed from rules registry to requirements + cases catalogue.

---

## 2. Conservative Evidence Classification

**Decision**: Only classify PASSED when evidence is established; default to UNVERIFIED when unsure.

**Rationale**:
- **PASSED**: Guard found, pattern matches allowed condition
- **FAILED**: Guard found, contradicts allowed condition
- **UNVERIFIED**: Pattern not found, unsupported, or ambiguous
- Never fake a pass; never force failure without proof
- Prevents false positives (incorrect acceptance) and false negatives misreported as failure

**Example**:
```java
// Code
if (patientId == null) throw new IllegalArgumentException(...);

// Case: patientId != null
// Result: PASSED (guard matches allowed condition)

// If instead code had no guard:
// Result: UNVERIFIED (we don't know if it's correct or wrong)
```

**Impact**: Gate requires at least 2 distinct PASSED cases; UNVERIFIED cases don't block but also don't allow.

---

## 3. File-Level, Cursor-Independent Validation

**Decision**: Validate the entire file from any cursor position (or no cursor).

**Rationale**:
- **v1.x tracked cursor position** to find which class/method to validate
- **v2.x extracts all classes, functions, and their context** at file parse time
- Avoids cursor dependency bugs (validation changing when you move cursor)
- Enables batch/script validation without cursor
- More reliable for workspace coordination (multiple files)

**Trade-off**:
- Cannot use cursor to disambiguate (e.g., if two methods have same name)
- Validation is "best-effort" when ambiguity exists; documented in findings

**Impact**: 
- **test/validation/phase05c2-cursor-independence.test.ts** verifies this
- Coordinate.ts and sidebar ignore cursor; only focus on file content

---

## 4. Local Ollama, No Cloud Dependency

**Decision**: Use local Ollama qwen2.5-coder:7b for case generation.

**Rationale**:
- Data privacy: requirements and code stay local
- Offline: once model is pulled, works without internet
- Deterministic control: same requirements, same environment
- Cost: no API calls or subscriptions
- Flexibility: can swap model if needed (future)

**Setup Requirement**: 
```bash
ollama pull qwen2.5-coder:7b
ollama serve  # or already running
```

**Nondeterminism Acknowledged**: 
- Same requirements may generate slightly different cases on rerun
- Fingerprinting ensures cases stay tied to requirements
- Not an issue for validation; accepted for MVP

**Impact**: docs/DEMO_SCRIPT.md includes Ollama setup step.

---

## 5. Fingerprint-Based Staleness Detection

**Decision**: Store requirement content hash in both requirements.json and cases.json.

**Rationale**:
- Requirements change → cases become invalid
- Hash mismatch detected on cases load
- Prevents validation against stale test cases
- Simple, deterministic check
- Alternative: auto-regenerate (too aggressive if requirements partially match)

**Flow**:
1. Import requirements → compute hash → store in .refactorsense/requirements.json
2. Generate cases → store same hash in .refactorsense/cases.json
3. Load cases → compare hashes
4. If mismatch → reject cases, suggest regenerate

**Impact**: Sidebar warns of hash mismatch; `refactorsense.test.ts` covers this.

---

## 6. Minimum 2 Distinct PASSED Cases for Gate

**Decision**: Require at least 2 unique PASSED cases (not duplicates or related cases) to allow Run.

**Rationale**:
- **1 pass = lucky**: One case passing doesn't establish pattern confidence
- **2 passes = coverage**: Two independent cases increase confidence
- **Distinct**: Counted once per case ID; multiple findings of same case count as 1
- **Minimum**: Configurable via `minPassCount` setting (default: 2)

**Example**:
```
Case 1 (REQ-01, null check): PASSED
Case 2 (REQ-02, age range): UNVERIFIED
Case 3 (REQ-03, capacity): PASSED
Distinct PASSED count: 2 → Run allowed
```

**Edge Case**: If only 1 requirement exists, 1 PASSED might be acceptable (not yet enforced).

**Impact**: docs/PRD.md / gate.ts / coordinator.ts enforce this logic.

---

## 7. Bounded Python Contracts (Phase 05)

**Decision**: Support specific, proven Python patterns; don't attempt arbitrary constraint solving.

**Patterns Supported**:
- **Null/blank**: `x != null && !x.trim().isEmpty()` (Java); `x is not None and x.strip()` (Python)
- **Numeric ranges**: `x >= 0 && x <= 100` with whole-number type checks
- **Boolean membership**: `item in collection` / `item not in collection`
- **Approval checks**: `doctor.hasApprovedDischarge()` → matches requirement keywords
- **State updates**: Assistant-validated (e.g., admission removed, bed count decremented)

**Not Supported**:
- Arbitrary formulas (e.g., `x * 2 + y < 100`)
- Cross-method contracts
- Loop invariants
- Complex type hierarchies
- Full symbolic execution

**Rationale**: Bounded patterns are provable via AST; arbitrary constraints require SMT solvers.

**Reference**: **src/validation/python-contracts.ts** implements this.

---

## 8. Narrower Java Support Than Python

**Decision**: Java validation starts with simpler patterns; Python has richer contract support.

**Java (Current)**:
- Numeric comparisons (parameters only, not fields)
- Null checks
- Direct rejection guards (`if (...) throw`)

**Java (Future, Phase 06)**:
- Instance fields (not just parameters)
- Collections and membership
- Enum checks
- Exception types

**Why Asymmetry?**:
- Python tree-sitter and AST are more stable and detailed
- Java has more syntax edge cases and type complexity
- Phase 05 focused on Python; Phase 06 will expand Java

**Impact**: Hospital and Inventory samples are Python-first; Java has HospitalAdmissionSystem sample only.

---

## 9. No Automatic Code Fixes or Refactoring

**Decision**: Validation only; not code transformation.

**Rationale**:
- Scope: static validation, not IDE refactoring
- Safety: transformations require full semantic understanding (beyond scope)
- Developer agency: show what's wrong, let developer fix it
- Future: may add "refactoring suggestion" hints (not automatic)

**Impact**: UI shows findings and line numbers; developer edits code.

---

## 10. Requirement Traceability Over Generic Rules

**Decision**: Every case links to specific requirement and module; no unattached validations.

**Rationale**:
- Cases generated from requirements, not from code
- Each case has `requirementId`, `moduleId`, title, and condition
- Traceability enables requirement coverage reports
- No "magic" validations; everything is requirement-derived

**Example**:
```json
{
  "id": "CASE-01",
  "requirementId": "REQ-02",
  "moduleId": "MOD-01",
  "title": "Maximum capacity is 50 beds",
  "condition": "currentAdmissions < 50",
  "status": "unverified",
  "validationType": "numeric_guard",
  "supportedValidation": true
}
```

**Impact**: Sidebar groups by module; requirements doc links to validation results.

---

## 11. Gate Is Separate from Analysis

**Decision**: Validation engine (evidence.ts) and gate logic (gate.ts) are independent.

**Rationale**:
- **Validation**: "What is the evidence?" (PASSED/FAILED/UNVERIFIED)
- **Gate**: "Is there enough evidence?" (threshold check)
- Separation allows tweaking threshold without changing analysis
- Coordinator orchestrates both

**Flow**:
1. Evidence engine → array of Findings
2. Coordinator counts distinct PASSED
3. Gate evaluates: passed_count ≥ minPassCount?
4. If true → allow Run; else → block

**Impact**: Can change `minPassCount` in settings without code modification.

---

## 12. Markdown Requirements Files (Future)

**Decision**: Support `.md` files for requirements, in addition to `.json`.

**Rationale**:
- Developers often write requirements in Markdown
- Can parse heading structure and prose
- More readable than JSON for non-technical reviewers
- Current: JSON only; Markdown support planned

**Impact**: **src/requirements/parser.ts** will extend to Markdown.

---

## Historical Decisions (v1.x, Preserved for Reference)

### v1 → v2: From Rules Registry to Requirement-Driven
- Shipped 18 hard-coded rules → now requirement-driven cases
- Settings controlled rule thresholds → now case generation controls

### v1: Tree-sitter Over RegEx
- AST-based analysis over regex patterns
- Preserved and improved in v2

---

## Outstanding Design Decisions (Phase 06+)

1. **Java Pattern Expansion**: Which patterns to add first? Collections? Enums? Exceptions?
2. **New Domains**: Hospital and Inventory as templates; how to onboard new ones?
3. **AI Model Swapping**: Support multiple models (not just qwen2.5-coder:7b)?
4. **Refactoring Hints**: Auto-suggest fixes or leave to developer?
5. **Cross-Method Contracts**: Support method call validation or keep file-local?

---

**Last Updated**: 2026-12 (v2.1.7, commit 33c25c1)
