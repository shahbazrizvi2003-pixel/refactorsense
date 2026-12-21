# Testing Guide: RefactorSense v2.1.7

## Quick Start

```bash
# Install dependencies
npm ci

# Run all tests
npm test

# Expected: 358 passed, 1 skipped, 0 failed

# Run specific test file
npm test -- test/validation/entry-guard.test.ts

# Run tests matching a pattern
npm test -- --grep "cursor independence"

# Watch mode (re-run on file change)
npm test -- --watch
```

## Test Structure

**42 test suites, 359 total tests** covering:

```
test/
├── ai/                          (3 suites, 70+ tests)
│   ├── generator.test.ts        → Ollama integration, case generation
│   ├── commands.test.ts         → Import/generate CLI commands
│   └── semantic-validation.test.ts → AI output validation
├── cases/
│   └── repository.test.ts       → Case storage, fingerprinting
├── diagnostics/                 (2 suites, 20+ tests)
│   ├── build-stamp.test.ts      → Source versioning
│   └── source-audit.test.ts     → Pre-flight checks
├── monitoring/
│   └── coordinator-async.test.ts → Pipeline orchestration
├── requirements/
│   └── requirements.test.ts     → Parsing, validation, storage
├── validation/                  (20 suites, 150+ tests)
│   ├── patterns.test.ts         → Generic guard patterns
│   ├── entry-guard.test.ts      → Entry rejection guards
│   ├── extended-patterns.test.ts → Complex conditions
│   ├── batch1-contract-safety.test.ts → Hospital contract safety
│   ├── batch1-hospital.test.ts  → Hospital 24-requirement suite
│   ├── batch3b-inventory.test.ts → Inventory 24-requirement suite
│   ├── phase05a.test.ts         → Bounded scalar guards
│   ├── phase05b.test.ts         → Python missing/blank/ranges/type
│   ├── phase05c.test.ts         → Field guards, related guards
│   ├── phase05c1.test.ts        → Whole-file results
│   ├── phase05c2-cursor-independence.test.ts → Cursor independence
│   ├── phase05c3.test.ts        → Reversed compound ranges
│   ├── safety.test.ts           → Semantic safety checks
│   ├── final-safety.test.ts     → End-to-end safety
│   ├── live-regression.test.ts  → Regression detection
│   ├── retrieval.test.ts        → Case retrieval logic
│   └── (additional pattern tests)
├── integration/                 (4 suites, 60+ tests)
│   ├── hospital-validation.test.ts    → Hospital sample validation
│   ├── hospital-backward-compat.test.ts → Backward compatibility
│   ├── phase04b-practical.test.ts     → Phase 04B module retrieval
│   └── live-analysis.test.ts          → Live analysis workflow
├── ui/
│   └── sidebar-data.test.ts     → Sidebar data model
├── gate/
│   └── gate.test.ts             → Gate threshold logic
├── extension-save.test.ts       → Save event handling
├── analyze.test.ts              → Legacy syntax analysis
└── fixtures/                    (Test data)
    ├── batch1-hospital/
    ├── batch-inventory/
    ├── hospital-python/
    └── (sample .py and .java files)
```

---

## Running Tests

### Full Suite (Default)
```bash
npm test
```
Runs all 42 suites in parallel (Vitest default). Takes ~5 seconds.

### Single File
```bash
npm test -- test/validation/entry-guard.test.ts
```

### By Pattern
```bash
npm test -- --grep "cursor independence"
npm test -- --grep "hospital"
npm test -- --grep "phase05c"
```

### By Directory
```bash
npm test -- test/validation/
npm test -- test/integration/
```

### Watch Mode
```bash
npm test -- --watch
```
Re-runs affected tests on file change. Great for development.

### Debug
```bash
npm test -- --reporter=verbose
npm test -- test/validation/entry-guard.test.ts --reporter=verbose
```

### Specific Test Within Suite
```bash
npm test -- -t "validates admitPatient null guard"
```

---

## Test Categories & What They Verify

### 1. AI & Generation (test/ai/)
**What**: Ollama integration, case generation semantics

**Key Tests**:
- `generator.test.ts` → Can connect to Ollama and generate cases
- `semantic-validation.test.ts` → Generated cases have valid structure

**Run**:
```bash
npm test -- test/ai/
```

**Expected**: Cases have `id`, `requirementId`, `moduleId`, `condition`, `supportedValidation`, etc.

---

### 2. Validation Patterns (test/validation/)
**What**: Core evidence classification (PASSED/FAILED/UNVERIFIED)

**Key Test Files**:
- `entry-guard.test.ts` → Entry rejection guards detected
- `patterns.test.ts` → Generic guard patterns (null, numeric, boolean)
- `phase05a.test.ts` → Bounded scalar guards
- `phase05b.test.ts` → Python-specific: null/blank, ranges, type checks
- `phase05c*.test.ts` → Advanced: field guards, reversed ranges, cursor independence

**Run**:
```bash
npm test -- test/validation/entry-guard.test.ts
npm test -- test/validation/phase05c2-cursor-independence.test.ts
```

**Example Test**:
```typescript
it('validates admitPatient null guard: patientIdentifier != null', async () => {
  const sourceCode = `
    public void admitPatient(String patientId) {
      if (patientId == null) throw new IllegalArgumentException("Required");
      // ...
    }
  `;
  const root = await parseJava(sourceCode);
  const findings = evaluateCandidates(cases, root.rootNode, requirements);
  expect(findings[0].status).toBe('passed'); // Null guard found
});
```

---

### 3. Integration Tests (test/integration/)
**What**: End-to-end workflows (Hospital, Inventory examples)

**Key Tests**:
- `hospital-validation.test.ts` → HospitalAdmissionSystem sample works
- `phase04b-practical.test.ts` → Module detection for Hospital Python
- `hospital-backward-compat.test.ts` → Backward compatibility with v1

**Run**:
```bash
npm test -- test/integration/hospital-validation.test.ts
```

**Expected**: Hospital cases validated against samples; PASSED/FAILED/UNVERIFIED results correct

---

### 4. Contract Safety (test/validation/batch1-contract-safety.test.ts)
**What**: Python-specific contracts don't have false positives/negatives

**Example**:
- Null/blank → must reject missing or empty
- Range 0-100 → must reject < 0 or > 100
- State update → must verify transitions

**Run**:
```bash
npm test -- test/validation/batch1-contract-safety.test.ts
```

---

### 5. Cursor Independence (test/validation/phase05c2-cursor-independence.test.ts)
**What**: Validation doesn't change based on cursor position

**Setup**: Parse code at different cursor positions; results must be identical

**Run**:
```bash
npm test -- test/validation/phase05c2-cursor-independence.test.ts
```

**Key Assertion**: 
```typescript
// Validation at cursor (0, 0), (10, 5), (50, 20) must all produce same findings
expect(findings_at_top).toEqual(findings_at_middle);
expect(findings_at_middle).toEqual(findings_at_bottom);
```

---

## Debugging a Failing Test

### 1. Run with Verbose Output
```bash
npm test -- test/validation/entry-guard.test.ts --reporter=verbose
```

### 2. Focus on One Test
```bash
npm test -- -t "validates admitPatient null guard"
```

### 3. Check Output Channel
Tests log to console; look for `console.log()` or assertions

### 4. Inspect Test Data
If using fixtures, check:
- `test/fixtures/hospital-python/.refactorsense/cases.json` → Are cases correct?
- `test/fixtures/hospital-python/patient_admission.py` → Is code valid?

### 5. Use Debugger (Optional)
```bash
# Add a breakpoint or console.log in test
# Then run:
node --inspect-brk ./node_modules/.bin/vitest run test/validation/entry-guard.test.ts
# Open Chrome DevTools and debug
```

---

## Known Test Characteristics

### Skip: phase05c2-cursor-independence (1 test skipped)
- **Why**: Currently known to be skipped by design (placeholder for Phase 05C.2)
- **Status**: Not a failure; acknowledged limitation
- **Resolution**: Will be enabled when cursor independence is fully implemented

### Warnings: LF/CRLF
- **Issue**: Git on Windows converts line endings
- **Impact**: Tests still pass; just warnings
- **Resolution**: Not a problem; ignore these warnings

### Semantic Validation Warnings
- **Issue**: Parser emits semantic warnings for missing tree-sitter symbols
- **Impact**: Tests still pass; warnings are informational
- **Resolution**: Expected; not a failure

---

## Test Data & Fixtures

### Hospital Domain
**Location**: `test/fixtures/batch1-hospital/` and `test/fixtures/hospital-python/`

**Contents**:
```
.refactorsense/
  ├── requirements.json  → 24 Hospital requirements
  └── cases.json         → 24 generated test cases
appointment_booking.py
hospital_billing.py
patient_admission.py
patient_discharge.py
```

**Usage in Tests**:
```typescript
readFileSync(join(process.cwd(), 'test/fixtures/hospital-python/patient_admission.py'))
```

### Inventory Domain
**Location**: `test/fixtures/batch-inventory/`

**Structure**:
```
.refactorsense/
  ├── requirements.json  → 24 Inventory requirements
  └── cases.json         → 24 cases
good/
  ├── inventory_audit.py
  ├── product_registration.py
  ├── stock_alerts.py
  └── stock_management.py
bad/
  ├── (same files, with intentional bugs)
```

---

## Coverage Report

To generate coverage (optional):

```bash
npm test -- --coverage
```

**Expected**: >80% coverage on src/ files (Phase 05 target)

---

## Continuous Integration

**CI/CD pipeline** (if configured):
```
1. npm ci          → Install dependencies
2. npm run typecheck → Check TypeScript
3. npm test        → Run test suite
4. npm run build   → Build extension
```

All must pass for merge to main.

---

## Adding New Tests

### Template: Validation Test
```typescript
import { describe, it, expect } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { evaluateCandidates } from '../../src/validation/evidence';

describe('New validation pattern', () => {
  it('validates example guard', async () => {
    const sourceCode = `
      public void example(String input) {
        if (input == null) throw new IllegalArgumentException();
      }
    `;
    const root = await parseJava(sourceCode);
    
    const requirements = [{
      id: 'REQ-X',
      moduleId: 'MOD-X',
      kind: 'precondition',
      text: 'Input must not be null'
    }];
    
    const cases = [{
      id: 'CASE-X',
      requirementId: 'REQ-X',
      moduleId: 'MOD-X',
      title: 'Input null check',
      condition: 'input != null',
      validationType: 'null_guard',
      supportedValidation: true
    }];
    
    const findings = evaluateCandidates(cases, root.rootNode, requirements);
    expect(findings).toHaveLength(1);
    expect(findings[0].status).toBe('passed');
    
    root.delete();
  });
});
```

### Run New Test
```bash
npm test -- test/validation/new-test.test.ts
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Tests hang | Kill Ollama; restart: `ollama serve` (if generation tests) |
| "Cannot find module" | Run `npm ci` to reinstall dependencies |
| Parse errors | Ensure tree-sitter WASM files are in wasm/ folder |
| "Fingerprint mismatch" | Delete `.refactorsense/` and re-import requirements |
| Test timeout | Increase timeout in test config or add `--testTimeout 10000` |

---

**Last Updated**: 2026-12 (v2.1.7)
