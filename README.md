# RefactorSense v2.1.7

**Requirement-driven static validation for Java and Python**

RefactorSense reads structured requirements from your workspace, generates candidate test cases with AI, and validates your code against them using static analysis — without executing code.

## What It Does

1. **Import requirements** from a requirements file (JSON, Markdown, or plain text)
2. **Generate test cases** using local Ollama (qwen2.5-coder:7b) with requirement traceability
3. **Validate live code** against cases via AST analysis (file-level, cursor-independent)
4. **Classify evidence** as PASSED (established), FAILED (contradiction), or UNVERIFIED (unknown)
5. **Gate execution** when minimum distinct passes are met (default: 2)

## Features

- 🤖 **Local AI generation**: No cloud dependency; runs Ollama qwen2.5-coder:7b locally
- 📋 **Requirement traceability**: Cases linked to requirements and modules
- 🔍 **Conservative validation**: PASSED only on bounded evidence, FAILED only on contradiction
- 📂 **Workspace-scoped**: Requirements and cases stored in `.refactorsense/` per workspace
- 🐍 **Python contracts**: Null/blank, ranges, type checks, membership, state updates (Phase 05)
- ☕ **Java patterns**: Numeric boundaries, null checks, rejection guards (narrower scope than Python)
- 🎯 **Cursor-independent**: Results valid anywhere in the file, not tied to cursor position
- 📊 **Sidebar view**: Cases by module, status, evidence classification, filtered results
- ⛔ **Execution gate**: Blocks run if fewer than minimum distinct PASSED cases
- 🔧 **Extensible**: Support for new domains (Hospital, Inventory included as examples)

## Supported Domains

### Hospital Management System
- **Modules**: Patient Admission (MOD-01), Appointment Booking (MOD-02), Patient Discharge (MOD-03), Billing (MOD-04)
- **24 requirements** (6 per module)
- **Python validation**: Entry guards, state updates, arithmetic (Phase 05 complete)
- **Java validation**: Limited to simpler patterns (numeric, null, basic rejection guards)

### Inventory Management System
- **Modules**: Product Registration, Stock Management, Stock Alerts, Inventory Audit
- **24 requirements** (6 per module)
- **Python validation**: Collection membership, enum checks, stock deltas, ranges, formulas
- **Good/bad fixture examples** in test/fixtures/batch-inventory/

## Install & Prerequisites

### System Requirements
- VS Code 1.85+, or Kiro
- Ollama installed and running locally (default: `http://localhost:11434`)
- qwen2.5-coder:7b model pulled in Ollama
- Node.js 18+ (for development/packaging)

### Quick Start
```bash
# 1. Pull the model
ollama pull qwen2.5-coder:7b

# 2. Start Ollama (if not running)
ollama serve

# 3. Install the extension
# Install from VSIX or build locally (see Development)

# 4. Open a workspace with requirements
# Create .refactorsense/requirements.json or use existing samples/requirements/

# 5. Import or generate cases
# Command palette: RefactorSense: Import Requirements
# Then: RefactorSense: Generate Test Cases
```

## Workflow

### 1. Set Up Requirements
Place a requirements file in your workspace under `.refactorsense/`:
```json
{
  "requirements": [
    {
      "id": "REQ-01",
      "moduleId": "MOD-01",
      "kind": "precondition",
      "text": "Patient identifier is present"
    }
  ]
}
```

Or use samples: copy `samples/requirements/hospital.json` or `inventory.json` to your workspace `.refactorsense/`.

### 2. Generate Test Cases
- **Command**: RefactorSense: Generate Test Cases
- **Input**: Requirements file + current source code
- **Output**: `.refactorsense/cases.json` with AI-generated candidate cases
- **Example cases**:
  - Null/blank guard: `patientId != null && !patientId.trim().isEmpty()`
  - Numeric range: `age >= 0 && age <= 120`
  - Rejection boundary: `occupiedBeds < 50`

### 3. Live Validation
- Save or edit a `.java` or `.py` file
- Sidebar shows modules, cases, and validation results
- **PASSED**: Guard found and matches the condition
- **FAILED**: Guard found but contradicts the condition
- **UNVERIFIED**: Pattern not found, unsupported, or ambiguous

### 4. Run with Gate
- **Command**: RefactorSense: Run Current File (or use ▶ button)
- **Gate logic**: 
  - Count distinct PASSED cases
  - If count ≥ `minPassCount` (default: 2) → execute file
  - Otherwise → block execution and show results
- **Syntax errors** always block execution

## Configuration

| Setting | Default | Description |
|---|---|---|
| `refactorsense.minPassCount` | 2 | Minimum distinct PASSED cases required to allow Run |
| `refactorsense.ollama.baseUrl` | `http://localhost:11434` | Ollama API endpoint |
| `refactorsense.ollama.model` | `qwen2.5-coder:7b` | Model for case generation |

## Validation Semantics

### Evidence Classification
- **PASSED**: Static evidence directly matches the allowed condition
  - Example: Code has `if (patientId == null) throw` matching `patientId != null`
- **FAILED**: Static evidence contradicts the allowed condition
  - Example: Code has `if (patientId != null) throw` (inverse) matching `patientId != null`
- **UNVERIFIED**: Pattern not found, engine doesn't support it, or evidence is ambiguous
  - Example: Complex expression, state-dependent check, or no matching guard

### Bounded Patterns (Python)
- Null/blank checks (non-trim, trim-first, compound)
- Inclusive/exclusive numeric ranges with whole-number type checks
- Boolean membership (is/is not in collection)
- Specific approval/authorization checks
- State update contracts (via assistant)

### Narrower Patterns (Java)
- Simple numeric comparisons (parameter only)
- Null checks
- Direct rejection guards (throws)
- Not yet: complex types, collections, method calls, state updates

## Known Limitations

1. **Static analysis only**: No runtime type inference or dynamic behavior verification
2. **AI generation nondeterminism**: Same requirements may generate slightly different cases on rerun
3. **Java scope narrower than Python**: Missing collection operations, enum patterns, complex type checks
4. **Module ambiguity**: Code referencing multiple modules may need disambiguation
5. **Stale data**: Requirement fingerprints change → old cases rejected; refresh required
6. **Unsupported patterns**: Arbitrary formulas, cross-method contracts, loop invariants
7. **Gate threshold**: Minimum 2 passes doesn't prove full requirement correctness
8. **Cursor independence trade-off**: Can't verify code requiring exact cursor position/context

## Commands

| Command | Shortcut | Description |
|---|---|---|
| RefactorSense: Import Requirements | — | Load requirements from file into workspace |
| RefactorSense: Generate Test Cases | — | Use Ollama to generate candidate cases |
| RefactorSense: View Cases | — | Open Cases panel in sidebar |
| RefactorSense: Run Current File | — | Validate and execute if gate passes |
| RefactorSense: Analyse Current File | — | Validate without running |

## Development

```bash
# Install dependencies
npm ci

# Type check
npm run typecheck

# Run all tests (358 passed, 1 skipped expected)
npm test

# Build
npm run build

# Package VSIX
npm run package

# Launch Extension Development Host (F5 in VS Code)
```

### Test Suites (42 files, 359 tests)
- `test/ai/` — Case generation and semantic validation
- `test/validation/` — Pattern matching, evidence classification (Phase 05A/B/C)
- `test/integration/` — Hospital and Inventory examples
- `test/validation/batch1-*.test.ts` — Python contract safety
- `test/validation/phase05c*.test.ts` — Cursor independence, reversed ranges

### Samples
- `samples/requirements/hospital.json` — 12 requirements, 4 modules
- `samples/requirements/inventory.json` — 24 requirements, 6 modules
- `samples/java/HospitalAdmissionSystem.java` — Example with entry guards
- `samples/python/PatientDischarge.py` — Example with discharge logic
- `samples/java/{good,medium,bad}.java` — Syntax and structure tests
- `samples/python/{good,medium,bad}.py` — Python equivalents

## Verification Status

**Current baseline** (commit 33c25c1, v2.1.7):
- Tests: 358 passed | 1 skipped | 0 failed ✅
- Build: Success ✅
- Typecheck: 0 errors ✅

**Supported requirement domains**: Hospital Management, Inventory Management (fixture examples)

**Outstanding defects**: See docs/CURRENT_STATUS.md

## Next Steps

**Phase 06**: Java validation parity and cross-domain generalization
- Expand Java pattern support (collections, enums, exceptions, state updates)
- Generalize contract patterns beyond Hospital/Inventory
- Add adversarial negative tests
- Verify generation on new domains with real Ollama

## License

UNLICENSED (see LICENSE file)

## Author

Shahbaz Rizvi

---

**For detailed architecture, design decisions, testing guide, and current defects, see the docs/ folder.**
