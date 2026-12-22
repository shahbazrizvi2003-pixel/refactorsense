# RefactorSense v2.1.7 Architecture

## Data Flow

```
Requirements File (.json/.md/.txt)
        ↓
   Import & Parse
        ↓
Requirements Repository (.refactorsense/requirements.json)
        ↓
        ├─→ Fingerprint Check
        ├─→ Ollama AI Generation
        ↓
Cases Catalogue (.refactorsense/cases.json)
        ↓
Live Source Code (unsaved editor buffer or file)
        ↓
   AST Parser (tree-sitter Java/Python)
        ↓
Extract Code Context
 (file-level, all classes/functions, cursor-independent)
        ↓
   Module Retrieval
 (match code context to requirements module)
        ↓
   Evidence Engine
 (src/validation/evidence.ts)
        ├─→ Pattern Matching
        ├─→ Semantic Analysis (Python contracts, Java guards)
        ├─→ Classify: PASSED | FAILED | UNVERIFIED
        ↓
Findings Array (per case)
        ↓
   Coordinator
 (src/monitoring/coordinator.ts)
        ├─→ Collect Distinct PASSED Cases
        ├─→ Evaluate Gate Threshold (≥ minPassCount)
        ├─→ Store/Cache Results
        ↓
   Sidebar & UI
 (src/ui/panel.ts, src/ui/sidebar-data.ts)
        ├─→ Group by Module
        ├─→ Show Status & Evidence
        ├─→ Filtered Results
        ↓
   Gate Decision
        ├─→ Threshold Met? → ALLOW Run
        └─→ Otherwise → BLOCK Run
```

## Folder Structure

```
RefactorSense/
├── src/
│   ├── ai/
│   │   ├── generator.ts         # Ollama integration, case generation, semantics
│   │   ├── commands.ts          # CLI commands for import/generate
│   │   └── index.ts
│   ├── cases/
│   │   ├── repository.ts        # Cases catalogue, fingerprint check, validation
│   │   ├── hospital-cases.json  # Example cases
│   │   ├── commands.ts
│   │   └── index.ts
│   ├── diagnostics/
│   │   ├── cursor-probe.ts      # Map cursor pos → class/function context
│   │   ├── editor-cursor.ts     # Cursor position tracking
│   │   ├── trace.ts             # Build stamp, source versioning
│   │   ├── traced-validate.ts   # Wraps validation with diagnostics
│   │   └── index.ts
│   ├── monitoring/
│   │   ├── coordinator.ts       # Main pipeline: validate → gate → run
│   │   ├── debounce.ts          # Rate limiting for rapid saves
│   │   ├── service.ts           # Legacy analysis service (see CURRENT_STATUS)
│   │   └── index.ts
│   ├── requirements/
│   │   ├── parser.ts            # Parse JSON/MD/text requirements
│   │   ├── reader.ts            # File I/O
│   │   ├── repository.ts        # Store/retrieve requirements, fingerprinting
│   │   ├── validator.ts         # Semantic validation
│   │   ├── types.ts             # Requirement/Module types
│   │   ├── commands.ts
│   │   └── index.ts
│   ├── validation/
│   │   ├── evidence.ts          # Core evidence classifier
│   │   │                         # PASSED/FAILED/UNVERIFIED logic
│   │   │                         # Phase 06: Uses PatternRegistry
│   │   ├── patterns.ts          # Pattern Registry (5 evaluators)
│   │   │                         # null_check, numeric_boundary, field_identifier_comparison,
│   │   │                         # membership_check, field_guard
│   │   ├── python-contracts.ts  # Python-specific patterns
│   │   ├── context.ts           # Extract code context from AST
│   │   ├── workspace.ts         # Orchestrate validation per file
│   │   ├── cli/
│   │   │   └── smoke-test.ts    # CLI end-to-end validation (Phase 06)
│   │   └── (no index.ts here)
│   ├── ui/
│   │   ├── panel.ts             # Sidebar webview & results panel
│   │   ├── sidebar-data.ts      # Data model for sidebar (new)
│   │   └── (view.html, styles.css in bundle)
│   ├── gate/
│   │   └── gate.ts              # Gate threshold logic, Run decision
│   ├── parser/
│   │   ├── java-parser.ts       # Tree-sitter Java via WASM
│   │   ├── python-parser.ts     # Tree-sitter Python via WASM
│   │   └── index.ts
│   ├── scripts/
│   │   ├── generate-hospital-cases.ts  # CLI helper for Hospital
│   │   └── generate-inventory-cases.ts # CLI helper for Inventory
│   ├── extension.ts             # Extension activation, command registration
│   ├── analyze.ts               # Legacy syntax-only analysis (Phase 4)
│   └── config.ts                # Settings schema
├── test/
│   ├── ai/
│   │   ├── generator.test.ts
│   │   ├── commands.test.ts
│   │   └── semantic-validation.test.ts
│   ├── cases/
│   │   └── repository.test.ts
│   ├── diagnostics/
│   │   ├── build-stamp.test.ts
│   │   └── source-audit.test.ts
│   ├── monitoring/
│   │   └── coordinator-async.test.ts
│   ├── requirements/
│   │   └── requirements.test.ts
│   ├── validation/
│   │   ├── patterns.test.ts
│   │   ├── entry-guard.test.ts
│   │   ├── extended-patterns.test.ts
│   │   ├── batch1-contract-safety.test.ts
│   │   ├── batch1-hospital.test.ts
│   │   ├── batch3b-inventory.test.ts
│   │   ├── phase05a.test.ts        # Bounded scalar guards
│   │   ├── phase05b.test.ts        # Python missing/blank, ranges, type
│   │   ├── phase05c.test.ts        # Field comparisons, related guards
│   │   ├── phase05c1.test.ts       # Whole-file results
│   │   ├── phase05c2-cursor-independence.test.ts  # Cursor-independent
│   │   ├── phase05c3.test.ts       # Reversed compound ranges
│   │   ├── safety.test.ts
│   │   ├── final-safety.test.ts
│   │   └── (more pattern/retrieval/live-regression tests)
│   ├── integration/
│   │   ├── hospital-validation.test.ts
│   │   ├── hospital-backward-compat.test.ts
│   │   ├── phase04b-practical.test.ts
│   │   └── live-analysis.test.ts
│   ├── ui/
│   │   └── sidebar-data.test.ts
│   ├── gate/
│   │   └── gate.test.ts
│   ├── extension-save.test.ts
│   ├── analyze.test.ts
│   └── fixtures/
│       ├── batch1-hospital/     # 24 requirements, Python tests
│       │   ├── .refactorsense/
│       │   │   ├── cases.json
│       │   │   └── requirements.json
│       │   ├── appointment_booking.py
│       │   ├── hospital_billing.py
│       │   ├── patient_admission.py
│       │   └── patient_discharge.py
│       ├── batch-inventory/     # 4-module inventory, good/bad examples
│       │   ├── .refactorsense/
│       │   ├── good/ (4 files)
│       │   └── bad/ (4 files)
│       ├── hospital-python/     # Identical reqs, different implementations
│       │   ├── .refactorsense/
│       │   ├── appointment_booking.py
│       │   ├── hospital_billing.py
│       │   ├── patient_admission.py
│       │   └── patient_discharge.py
│       ├── py-syntax-*.py       # Syntax tests
│       ├── syntax-error.java
│       └── grades.txt
├── samples/
│   ├── requirements/
│   │   ├── hospital.json        # 12 requirements, 4 modules
│   │   ├── hospital.md
│   │   └── inventory.json       # 24 requirements, 6 modules
│   ├── java/
│   │   ├── HospitalAdmissionSystem.java
│   │   ├── good.java
│   │   ├── medium.java
│   │   └── bad.java
│   └── python/
│       ├── PatientDischarge.py
│       ├── good.py
│       ├── medium.py
│       └── bad.py
├── wasm/
│   ├── tree-sitter.wasm
│   ├── tree-sitter-java.wasm
│   └── tree-sitter-python.wasm
├── package.json               # v2.1.7
├── esbuild.config.js
├── tsconfig.json
├── .vscode/
├── .gitignore
├── LICENSE
├── README.md
└── docs/
    ├── ARCHITECTURE.md        # This file
    ├── CURRENT_STATUS.md      # (created in Step 2)
    ├── TESTING.md             # (created in Step 2)
    ├── PRD.md                 # (updated in Step 2)
    ├── DECISIONS.md           # (updated in Step 2)
    ├── KNOWN_LIMITATIONS.md   # (updated in Step 2)
    ├── DEMO_SCRIPT.md         # (updated in Step 2)
    ├── TASKS.md               # (updated in Step 2)
    └── history/               # (archival)
        ├── PHASE_04B_INTEGRATION_REPORT.txt
        ├── PHASE_05A_INTEGRATION_REPORT.txt
        ├── PHASE_05B_INTEGRATION_REPORT.txt
        ├── V2_MIGRATION_PLAN.md
        ├── MILESTONE02_REPORT_SE06_updated.pdf
        └── phase-reports/
            └── Phase05C2/ (logs)
```

## Key Files by Function

### Requirement & Case Management
- **src/requirements/repository.ts** — Import, store, fingerprint requirements
- **src/cases/repository.ts** — Store generated cases, check fingerprint mismatch
- **src/ai/generator.ts** — Call Ollama, generate cases with requirement traceability

### Code Analysis & Context
- **src/parser/java-parser.ts, python-parser.ts** — Tree-sitter AST parsing
- **src/validation/context.ts** — Extract class/function names, module retrieval
- **src/validation/evidence.ts** — Pattern matching, evidence classifier (core logic)

### Python-Specific
- **src/validation/python-contracts.ts** — Advanced Python patterns (Phase 05)
  - Null/blank, ranges, type checks, membership, state updates
  - Bounded parameter contracts
  - Assistant-validated state transitions

### Java-Specific
- **src/validation/evidence.ts** (Java section) — Simpler patterns
  - Numeric comparisons, null checks, rejection guards
  - No collections, enums, or complex types yet

### Execution & Coordination
- **src/monitoring/coordinator.ts** — Main pipeline: validate all cases → count passes → gate → run
- **src/gate/gate.ts** — Threshold logic, Run decision
- **src/extension.ts** — Command registration, event listeners

### UI
- **src/ui/panel.ts** — Sidebar webview, results display
- **src/ui/sidebar-data.ts** — Data model for sidebar (cases by module, status)

## Validation Pipeline

1. **File saved** or **Run command** triggered
2. **coordinator.ts** calls **workspace.ts**:
   - Parse file to AST (tree-sitter)
   - Extract context (class/function names, module)
   - Retrieve relevant cases from catalogue
3. For each case, call **evidence.ts**:
   - Load requirement definition
   - Try pattern matching (evidence.ts or python-contracts.ts)
   - Classify as PASSED | FAILED | UNVERIFIED
4. **coordinator.ts** collects findings:
   - Count distinct PASSED cases
   - Evaluate gate: passed_count ≥ minPassCount?
5. **UI updates** with results (sidebar, markers, status bar)
6. If Run command and gate passes → execute file

## Fingerprinting & Staleness

- **requirements.json** has hash of requirements content
- **cases.json** must have matching hash in its metadata
- If hash mismatch → cases rejected (too stale)
- On **import requirements** → new fingerprint stored
- On **generate cases** → fingerprint stored in cases.json
- Sidebar warns if hashes don't match

## Extensibility

### Adding a New Domain
1. Create **samples/requirements/[domain].json** with structure:
   ```json
   {
     "name": "Domain Name",
     "modules": [
       {"id": "MOD-01", "name": "Module Name", ...},
       ...
     ],
     "requirements": [
       {"id": "REQ-01", "moduleId": "MOD-01", "text": "...", ...},
       ...
     ]
   }
   ```
2. Create test fixture in **test/fixtures/[domain]/**
3. Run **RefactorSense: Import Requirements**, then **Generate Test Cases**
4. Test cases are generated and stored in .refactorsense/

### PatternRegistry (Phase 06 — Partial / Bounded)

The validation engine includes a **PatternRegistry** for reusable entry-guard pattern matching (invoked after explicit precondition, rejection-boundary, and Python bounded-guard checks; Python-only ASTs use the Python-specific evaluators directly):

**Location**: `src/validation/patterns.ts`

**Registered Patterns**:
1. **null_check**: Validates `identifier == null` or `identifier != null`
2. **numeric_boundary**: Validates `identifier >= threshold` or similar comparisons
3. **field_identifier_comparison**: Validates `field >= parameter` patterns
4. **membership_check**: Validates `collection.contains(item)` or `item in collection`
5. **field_guard**: Validates `this.field >= threshold` instance field patterns

**Integration**: Each pattern has:
- `predicate(candidate: string)`: Checks if candidate matches pattern
- `evaluator(...)`: Evaluates the pattern against code AST
- `languages`: Array of supported languages (java, python, csharp)

**Usage in evidence.ts**:
```typescript
// 1. Evaluate Python contracts, unsupported markers, explicit preconditions,
//    positiveRejectionCondition, and expandedPythonGuard first.
// 2. For non-Python ASTs, try PatternRegistry patterns:
if (!isPythonOnly) {
  for (const pattern of Object.values(patternRegistry)) {
    if (pattern.predicate(finalCandidate)) {
      const result = pattern.evaluator(finalCandidate, fns, base, req);
      if (result !== undefined) return result;
    }
  }
}
// 3. Fallback to remaining bounded evidence evaluators in evidence.ts
```

**Scope & Limitations**:
- Tested on bounded fixtures for Hospital, Inventory, and E-commerce (Java and Python). Full domain independence and Java/Python validation parity are **not** yet achieved.
- Python retains broader contract support (`expandedPythonGuard`, `python-contracts.ts`) than Java.
- Multi-class/nested-class Java files with colliding parameter names (e.g., `ProductCatalog-good.java`) conservatively remain `UNVERIFIED`.
- Maintainable: single registry for shared Java entry-guard patterns.

### Extending Patterns
- Add new pattern evaluator to **patterns.ts** with `evaluator()` function
- Register pattern in **patternRegistry**
- Add pattern tests to **test/validation/patterns.test.ts**
- Verify integration: Run full suite with `npm test`
- See **EXTENDING.md** for detailed instructions

## Current Defects & Outstanding

See **docs/CURRENT_STATUS.md** for:
- Gate threshold inconsistency
- Stale cache issues
- Module ambiguity handling
- Java narrowness vs Python
- verify-package.js issues

## References

- **Phase 05A/B/C**: Documentation of validation maturity
- **test/validation/phase05***: Test coverage per phase
- **LICENSE**: UNLICENSED (not open source)
