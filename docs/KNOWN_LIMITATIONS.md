# Known Limitations: RefactorSense v2.1.7

## Validation Scope Limitations

### 1. Static Analysis Only
- **What we can't do**: Runtime type inference, full symbolic execution, dynamic behavior verification
- **Impact**: Code that is semantically correct but structurally invisible won't be validated
- **Example**: `x = func_that_returns_valid_input()` → we don't know what `func_that_returns_valid_input` returns
- **Workaround**: Add guards in the function being validated

### 2. Java Patterns Narrower Than Python
| Pattern | Java | Python |
|---------|------|--------|
| Null/blank checks | ✅ Partial | ✅ Full |
| Numeric ranges | ✅ Simple | ✅ Ranges + type checks |
| Boolean membership | ❌ No | ✅ Yes |
| State updates | ❌ No | ✅ Partial |
| Collections | ❌ No | ✅ Yes |
| Enums | ❌ No | ❌ No (Phase 06) |
| Exceptions | ❌ No | ❌ No (Phase 06) |

**Why**: Python AST is more stable; Java has more syntax complexity. Phase 06 targets Java parity.

### 3. Field Access Not Yet Supported (Java)
- **Limitation**: Java can only validate parameter guards, not instance field comparisons
- **Example**: 
  ```java
  if (this.capacity < 50) throw...  // Not validated
  if (capacity < 50) throw...        // OK if capacity is a parameter
  ```
- **Impact**: Hospital sample uses capacity as parameter, not field (by design)
- **Workaround**: Pass state as parameters or switch to Python

### 4. No Cross-Method or Cross-File Contracts
- **Limitation**: Validation works within a single function at a time
- **Example**: 
  ```java
  if (isPatientAdmitted(id)) {  // We don't follow into isPatientAdmitted()
    // validate patient...
  }
  ```
- **Impact**: Requires all guards in the validated function
- **Workaround**: Inline guard checks or use state-passing patterns

### 5. Ambiguous Module Matching
- **Limitation**: If code mentions keywords from multiple modules, context retrieval may fail
- **Example**: Hospital code with "discharge", "admission", and "billing" logic → ambiguous which module
- **Impact**: Validation may return no relevant cases
- **Workaround**: Separate concerns into files or class (one per module)

---

## AI & Generation Limitations

### 6. AI Nondeterminism
- **Limitation**: Same requirements may generate slightly different cases on rerun
- **Example**: 
  - Run 1: Generates `x > 0` condition
  - Run 2: Generates `x >= 1` condition (semantically similar, textually different)
- **Impact**: Cases.json changes on regeneration; may affect some test assertions
- **Workaround**: Acknowledge and version control generated cases; treat as test fixtures

### 7. Invalid AI-Generated Cases Possible
- **Limitation**: Ollama may generate cases that don't match requirement intent
- **Example**: Requirement "must be positive" → case with condition `x < 0` (inverted)
- **Impact**: False validation results
- **Workaround**: Review generated cases; edit/fix manually if needed

### 8. Hardcoded Variable Names in Generation
- **Limitation**: Cases assume specific parameter/field names from code analysis
- **Example**: Requirement mentions "patient ID" → case assumes `patientId` exists
- **Impact**: If code uses `patient_id` or `pid`, case won't match
- **Workaround**: Align naming conventions with requirements or edit cases

---

## Pattern Matching Limitations

### 9. Bounded Pattern Support (Not Arbitrary Formulas)
- **Supported**:
  - `x != null && !x.trim().isEmpty()` (blank check)
  - `x >= 0 && x <= 100` (range with type)
  - `item in collection` (membership)
  - `doctor.hasApprovedDischarge()` (keyword matching)
  
- **Not Supported**:
  - `x * 2 + y < 100` (arbitrary formula)
  - `len(x) > 0 and len(y) < 100` (loop-based logic)
  - `x == computed_value()` (function call result)

- **Impact**: Complex business logic won't be validated
- **Workaround**: Break formula into simpler sub-checks or use Python only

### 10. Reversed Guards Classified as FAILED (Not UNVERIFIED)
- **Limitation**: If code has the inverse guard, we mark it FAILED
- **Example**:
  ```java
  // Case: age != null
  // Code: if (age == null) throw...  (inverse)
  // Result: FAILED (we found evidence, but it's wrong)
  ```
- **Impact**: May flag correct code as failed if developer used different logic
- **Workaround**: Adjust case conditions to match actual code style or vice versa

### 11. Compound Expressions May Remain UNVERIFIED
- **Limitation**: Complex boolean logic with multiple operators may not be recognized
- **Example**:
  ```java
  if ((age >= 0 && age <= 120) || (ageUnknown)) throw...
  ```
- **Impact**: Even if semantically correct, may not be validated
- **Workaround**: Simplify guards or use if-elseif chains

---

## Requirement & Case Management

### 12. Requirement Fingerprint Mismatch Blocks Validation
- **Limitation**: If requirements change and cases aren't regenerated, cases are rejected
- **Example**:
  - Requirements updated with new module MOD-05
  - Old cases.json has MOD-01..04 only
  - Fingerprint mismatch → all cases rejected
- **Impact**: Must regenerate cases after any requirement change
- **Workaround**: Command: `RefactorSense: Generate Test Cases`

### 13. No Partial Regeneration
- **Limitation**: Can't regenerate cases for one module only; must do all or nothing
- **Example**: 
  - Hospital requirements changed for MOD-01 only
  - Command regenerates all 24 cases, not just MOD-01
- **Impact**: Entire case catalogue is refreshed
- **Workaround**: Manual case editing if needed; versioning via Git

### 14. Stale Cache Not Automatically Cleared
- **Limitation**: If requirements/cases change but workspace isn't reloaded, stale data may be used
- **Example**:
  - Edit requirements.json
  - Validation still uses old cached requirements
- **Impact**: Validation may become incorrect until workspace reload
- **Workaround**: Reload VS Code window or manually trigger cache clear

---

## Execution Gate Limitations

### 15. Gate Threshold Minimum 2 (Hardcoded in Some Paths)
- **Limitation**: Though `minPassCount` is configurable, some code paths ignore it
- **Example**: monitoring/service.ts hardcodes threshold 2 instead of reading setting
- **Impact**: Can't lower gate below 2 in all code paths
- **Status**: Marked as defect in CURRENT_STATUS.md; fix in Phase 06
- **Workaround**: Contact maintainers

### 16. No Partial Run (All or Nothing)
- **Limitation**: Either all gates pass and file runs, or any failure blocks entirely
- **Example**: 
  - REQ-01 passes, REQ-02 fails, REQ-03 unverified
  - If threshold is 3 → entire run blocked (can't run with just REQ-01)
- **Impact**: No "run anyway" override button (by design)
- **Workaround**: Fix code to pass more cases or lower threshold

### 17. Syntax Errors Always Block
- **Limitation**: Even if 10 cases pass, syntax error → no run
- **Example**: Python code has undefined variable → parser error → gate blocked
- **Impact**: Must have valid syntax, not just valid requirements
- **Rationale**: Can't run invalid syntax, so gate is irrelevant

---

## UI & Workflow Limitations

### 18. Single-Workspace Focus
- **Limitation**: Design assumes one workspace at a time; multi-root workspaces not fully tested
- **Example**: Opening two VS Code windows with different workspaces → state may mix
- **Impact**: May see cases from wrong workspace or incorrect context
- **Workaround**: Use separate VS Code instances

### 19. Cursor Independence Loses Disambiguation
- **Limitation**: Can't use cursor to pick which class/method to validate when names overlap
- **Example**: Two `validate()` methods in different classes → both are validated
- **Impact**: Results may be noisy (all matches reported)
- **Workaround**: Use class/method names that don't overlap

### 20. No Live Refactoring Hints
- **Limitation**: Shows what's wrong, not how to fix it
- **Example**: "age validation failed" → developer must write fix themselves
- **Impact**: Less helpful for learning or rapid development
- **Workaround**: Manual inspection or documentation

---

## Domains & Extensibility

### 21. Limited Domains (Hospital, Inventory)
- **Limitation**: Only two example domains included; must extend for others
- **Example**: E-commerce requirements → no built-in domain
- **Impact**: Each new domain requires case generation and testing
- **Workaround**: Use Hospital/Inventory as templates

### 22. No Automated Domain Validation
- **Limitation**: New domains are not automatically checked for correctness
- **Example**: Upload custom requirements → may have typos, circular deps, etc.
- **Impact**: Bad requirements → bad cases → bad validation
- **Workaround**: Manual review of requirements and generated cases

---

## Performance & Scaling

### 23. No Incremental Validation
- **Limitation**: Full file validated on every save; no diff-based updates
- **Example**: Change one line → entire file re-analyzed
- **Impact**: Slower on large files (but tree-sitter is fast enough for most)
- **Workaround**: Files under 10k lines are typical; acceptable performance

### 24. Ollama Must Be Running Locally
- **Limitation**: Can't generate cases if Ollama is offline
- **Example**: Internet cuts out → generation fails even if model is cached
- **Impact**: Can't use offline (after generation is done)
- **Workaround**: Manually manage generated cases; consider cloud Ollama (future)

---

## Workarounds Summary

| Limitation | Workaround |
|---|---|
| Java narrowness | Use Python for complex requirements |
| Field access (Java) | Use parameters instead |
| Cross-method | Inline guards or state-passing |
| Module ambiguity | Separate by file or class |
| Nondeterministic generation | Version control cases; treat as fixtures |
| Invalid cases | Manual review and edit |
| Complex formulas | Simplify into sub-checks |
| Stale cache | Reload workspace |
| Multi-workspace | Use separate VS Code instances |
| Hardcoded threshold | Upgrade to Phase 06 fix |

---

**Version**: v2.1.7 (commit 33c25c1)
**Last Updated**: 2026-12
