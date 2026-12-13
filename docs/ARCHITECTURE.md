# Architecture: RefactorSense (POC)

## 1. System Overview

```
Developer clicks "RefactorSense: Run"
        |
        v
  extension.ts (command handler)
        |
        v
  detect language (.java or .py)
        |
        v
  analyze(source, language, config)   ← src/analyze.ts (pure, no vscode)
        |
        +-- parse with tree-sitter (java or python grammar)
        +-- syntax check (checkSyntaxFromTree)
        +-- run all enabled rules for the language
        +-- evaluate gate (passedCount >= minPassCount)
        |
        v
  GateResult
        |
        +-- panel.post(gateResult)    ← UI update
        +-- logger (Output channel)  ← Debugging interface
        +-- diagnostics (squiggles)
        |
        allowed? yes → Runner (java File.java  OR  python file.py)
                 no  → blocked, reason shown in panel
```

## 2. Tech Stack

- Language: TypeScript (strict), Node runtime.
- Editor API: VS Code extension API (works in Kiro, Cursor, Windsurf).
- Parsers: `web-tree-sitter` with two WASM grammars:
  - `tree-sitter-java.wasm` for Java
  - `tree-sitter-python.wasm` for Python
- Bundler: esbuild with `import.meta.url` CJS banner fix.
- Tests: Vitest — **202 tests across 44 test files**.
- Packaging: `vsce package` → `.vsix`.
- Runtime for user code: JDK 11+ or Python 3.

## 3. Folder Structure

```
refactorsense/
  package.json              commands, settings, views, keybindings
  tsconfig.json
  esbuild.config.js         build script with import.meta.url fix
  icon.png
  README.md

  src/
    extension.ts            activation, command registration, UI/logging adapter
    analyze.ts              pure analyze(source, language, config) → GateResult
    loader.ts               reads active document, detects language
    config.ts               reads refactorsense.* settings on every Run
    logger.ts               Output channel wrapper (Debugging interface)

    parser/
      runtime.ts            shared Parser.init() — runs once per process
      java-parser.ts        loads Java WASM grammar, parses .java source
      python-parser.ts      loads Python WASM grammar, parses .py source
      syntax-check.ts       checkSyntaxFromTree(tree) — works for any language

    rules/
      rule.ts               Rule, Finding, RuleResult, RuleOptions types
      registry.ts           10 Java rules in order
      p01-string-concat-loop.ts   per-method scoped, LHS-type aware
      p02-contains-in-loop.ts     receiver-type resolved (List family only)
      p03-autoboxing-loop.ts      per-method scoped, includes ++/--
      q01-nesting-depth.ts
      q02-method-length.ts
      q03-empty-catch.ts
      q04-unused-imports.ts       wildcard imports skipped
      q05-magic-numbers.ts        case labels skipped (D5)
      q06-parameter-count.ts
      q07-cyclomatic-complexity.ts

      python/
        rule-python.ts            PythonRule, PythonFinding, category field
        registry-python.ts        8 Python rules in order
        py-p01-string-concat-loop.ts  per-function scoped, f-string/str() aware
        py-q01-nesting-depth.ts
        py-q02-function-length.ts
        py-q03-bare-except.ts
        py-q04-unused-imports.ts
        py-q05-magic-numbers.ts
        py-q06-parameter-count.ts   self/cls excluded
        py-q07-complexity.ts

    gate/
      count.ts              pure isAllowed(passed, min) function
      gate.ts               runGate() builds GateResult from RuleResults

    runner/
      runner.ts             runJavaFile() and runPythonFile()

    ui/
      panel.ts              WebviewViewProvider — HTML/CSS/JS side panel

  wasm/
    web-tree-sitter.wasm
    tree-sitter-java.wasm
    tree-sitter-python.wasm

  samples/
    java/   bad.java  medium.java  good.java  StudentGradeManager.java
            BankAccount.java  TrapFalseAlarms.java  AtTheLimits.java  OverTheLimits.java
    python/ bad.py    medium.py    good.py    BankAccount.py
            TrapFalseAlarms.py  AtTheLimits.py  OverTheLimits.py

  test/
    fixtures/   per-rule bad/good files for Java and Python
    rules/      one test file per Java rule
    python/     one test file per Python rule + scoping tests
    gate/       gate boundary tests
    parser/     parser and syntax-check tests
    e2e/        end-to-end pipeline tests, baseline snapshot, pass-count tests
    analyze.test.ts   tests for the pure analyze() function

  docs/
    PRD.md  ARCHITECTURE.md  TASKS.md  DECISIONS.md
    KNOWN_LIMITATIONS.md  DEMO_SCRIPT.md
```

## 4. Key Component: analyze.ts

`analyze(source, language, config)` is a pure function with no VS Code imports.
It is the testable heart of the pipeline:

```ts
analyze(source: string, language: 'java' | 'python', config: RefactorSenseConfig)
  → Promise<GateResult | { parseError: SyntaxError }>
```

`extension.ts` calls `analyze()` and handles all VS Code API concerns
(panel update, Output channel, diagnostics, terminal runner).

## 5. Data Models

```ts
interface Rule {
  id: string;             // "RS-P01"
  title: string;
  category: "performance" | "quality";
  check(tree, source, options): Finding[];
}

interface PythonRule {
  id: string;             // "PY-P01"
  title: string;
  category: "performance" | "quality";   // added in task 1.3
  check(tree, source, options): PythonFinding[];
}

interface Finding {
  ruleId: string;
  line: number;           // 1-based
  column: number;
  message: string;
}

interface GateResult {
  allowed: boolean;
  passedCount: number;
  totalCount: number;     // enabled rules only
  minPass: number;
  parseError?: { line: number; message: string };
  results: RuleResult[];
}
```

## 6. The 18 Rules — Design Notes

### RS-P01 / PY-P01
Scoped per method/function (task 1.6/1.9). Only flags when the left-hand side is a
declared String. String parameters and annotated variables (`s: str`) are included.
`n += "abc".length()` is not flagged (LHS is int, not String).

### RS-P02
Receiver type is resolved to its declaration in the same file. Only List, ArrayList,
LinkedList and Vector are flagged. Collection, Set, HashSet, String, var, unknown
receivers and method-call results are not flagged (D2, D3).

### RS-P03
Scoped per method (task 1.6). Includes `c++`, `c--`, `+=`, `-=`, `*=` on wrapper types.
Only Integer, Long, Double (D4 — Boolean and Character excluded, matching the PRD).

### RS-Q04 / PY-Q04
Wildcard imports (`import java.util.*`) are skipped — receiver type cannot be resolved
without compilation (task 1.4).

### RS-Q05 / PY-Q05
Case labels are not flagged (D5). Java `final` fields, `static final` constants and
interface/annotation constants are not flagged. Python ALL_CAPS assignments at module
or class level are not flagged.
Allowed literals: 0, 1, -1 (and their suffix variants 0L, 1L, 0.0 etc.).

## 7. Settings (Customization interface)

| Setting | Default | Applies to |
|---|---|---|
| `refactorsense.minPassCount` | 2 | Both languages |
| `refactorsense.disabledRules` | [] | Both languages |
| `refactorsense.maxNestingDepth` | 3 | RS-Q01 / PY-Q01 |
| `refactorsense.maxMethodLines` | 30 | RS-Q02 (Java method body) |
| `refactorsense.maxFunctionLines` | 30 | PY-Q02 (Python function body) |
| `refactorsense.maxParameters` | 4 | RS-Q06 / PY-Q06 |
| `refactorsense.maxComplexity` | 10 | RS-Q07 / PY-Q07 |

## 8. Error Handling

- Parser load failure: blocked, error in Output channel.
- Python syntax error: `checkSyntaxFromTree` detects ERROR/MISSING nodes → blocked with line.
- Rule throws: marked Failed with error message, other rules still run.
- Missing JDK or Python: terminal shows the error.
- Unsupported file type: panel shows "Not supported — open a .java or .py file".
- No visible Java/Python editor: Run shows "No active file" and does not analyse or
  execute a closed tab. The run target comes from `visibleTextEditors`, never a
  remembered editor object.
- Cancelled Open & Run dialog: the panel returns to the idle state instead of
  staying on "Opening file…".
- Save: analyses and refreshes the panel/diagnostics only; it never launches the
  program. Execution happens only through an explicit Run command.

## 9. References

- Design decisions: `docs/DECISIONS.md`
- Known limitations: `docs/KNOWN_LIMITATIONS.md`
- Task completion: `docs/TASKS.md`
