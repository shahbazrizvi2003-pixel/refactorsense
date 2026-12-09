# Architecture: RefactorSense (POC)

## 1. System Overview

```
Developer clicks "RefactorSense: Run"
        |
        v
  extension.ts (command handler)
        |
        v
  Detect language (.java or .py)
        |
        v
  Parser  ─────────────────────────────► AST
  (Java: tree-sitter-java.wasm)              |
  (Python: tree-sitter-python.wasm)          v
                                       Rule Engine
                                       Java:   10 rules (RS-P01..RS-Q07)
                                       Python:  8 rules (PY-P01..PY-Q07)
                                             |
                                             v
                                       Gate Evaluator (passed >= minPass?)
                                             |
                             ───────────────────────────────
                             |                             |
                      Panel (webview)              Logger (Output channel)
                             |
                  allowed?  yes ──► Runner
                            (java File.java  OR  python file.py)
                            no  ──► Blocked, reason in panel
```

## 2. Tech Stack

- Language: TypeScript (strict mode), Node runtime provided by the editor.
- Editor API: VS Code extension API (works in Kiro, Cursor, Windsurf).
- Parser: `web-tree-sitter` with two grammars compiled to WASM:
  - `tree-sitter-java.wasm` for Java
  - `tree-sitter-python.wasm` for Python
- Bundler: esbuild with `import.meta.url` banner fix for CJS bundles.
- Tests: Vitest — 87 tests across 29 test files.
- Packaging: `vsce package` produces a `.vsix` installed via "Install from VSIX" in Kiro.
- Runtime for user code: JDK 11+ (`java File.java`) or Python 3 (`python file.py`).

## 3. Folder Structure

```
refactorsense/
  package.json              commands, settings, views
  tsconfig.json
  esbuild.config.js         build script with import.meta.url fix
  icon.png
  README.md

  src/
    extension.ts            activation, command registration, language dispatch
    loader.ts               reads active document, rejects unsupported files
    config.ts               reads refactorsense.* settings on every Run
    logger.ts               Output channel wrapper (Debugging interface)

    parser/
      runtime.ts            shared Parser.init() — runs once per process
      java-parser.ts        loads Java grammar, parses .java source
      python-parser.ts      loads Python grammar, parses .py source
      syntax-check.ts       walks AST for ERROR/MISSING nodes (Java)

    rules/
      rule.ts               Rule, Finding, RuleResult, RuleOptions types
      registry.ts           10 Java rules in order
      p01-string-concat-loop.ts
      p02-contains-in-loop.ts
      p03-autoboxing-loop.ts
      q01-nesting-depth.ts
      q02-method-length.ts
      q03-empty-catch.ts
      q04-unused-imports.ts
      q05-magic-numbers.ts
      q06-parameter-count.ts
      q07-cyclomatic-complexity.ts

      python/
        rule-python.ts        PythonRule, PythonFinding types
        registry-python.ts    8 Python rules in order
        py-p01-string-concat-loop.ts
        py-q01-nesting-depth.ts
        py-q02-function-length.ts
        py-q03-bare-except.ts
        py-q04-unused-imports.ts
        py-q05-magic-numbers.ts
        py-q06-parameter-count.ts
        py-q07-complexity.ts

    gate/
      count.ts              pure isAllowed(passed, min) function
      gate.ts               runGate() — builds GateResult from RuleResults

    runner/
      runner.ts             runJavaFile() and runPythonFile()

    ui/
      panel.ts              WebviewViewProvider — HTML/CSS/JS side panel

  wasm/
    web-tree-sitter.wasm    tree-sitter runtime
    tree-sitter-java.wasm   Java grammar
    tree-sitter-python.wasm Python grammar

  samples/
    java/   bad.java  medium.java  good.java  StudentGradeManager.java
    python/ bad.py    medium.py    good.py

  test/
    fixtures/   Java and Python files used as test data (bad/good per rule)
    rules/      one test file per Java rule
    python/     one test file per Python rule
    gate/       gate boundary tests
    parser/     parser and WASM loading tests
    e2e/        end-to-end pipeline tests, pass-count verification
```

## 4. Components

- **Loader:** returns source text, file path and language ID of the active editor. Rejects files that are not Java or Python.
- **Parser:** Java and Python each have their own grammar loader. Both share a single `Parser.init()` call via `runtime.ts` to avoid double initialisation.
- **Rule engine:** each rule is a pure function from tree + source → findings. No editor or file access inside rules.
- **Gate evaluator:** counts passed rules and decides allowed or blocked.
- **Panel:** webview in the Activity Bar. Shows ☕ Java or 🐍 Python language badge, header (Allowed/Blocked), Failed list and Passed list. Clicking a failure jumps to the line.
- **Runner:** `java File.java` for Java, `python file.py` for Python. Only called when the gate allows.
- **Logger:** Output channel "RefactorSense" for the Debugging interface.
- **Config:** reads `refactorsense.*` settings on every Run.

## 5. Data Models

```ts
// Java
interface Rule {
  id: string;           // "RS-P01"
  title: string;
  category: "performance" | "quality";
  check(tree: Tree, source: string, options: RuleOptions): Finding[];
}

// Python
interface PythonRule {
  id: string;           // "PY-P01"
  title: string;
  check(tree: Tree, source: string, options: PythonRuleOptions): PythonFinding[];
}

interface Finding {
  ruleId: string;
  line: number;         // 1-based
  column: number;
  message: string;
}

interface GateResult {
  allowed: boolean;
  passedCount: number;
  totalCount: number;
  minPass: number;
  parseError?: { line: number; message: string };
  results: RuleResult[];
}
```

## 6. The 18 Rules

### Java Rules (10)

| ID | Category | Rule |
|---|---|---|
| RS-P01 | Performance | No string `+`/`+=` in a loop |
| RS-P02 | Performance | No `.contains()` in a loop |
| RS-P03 | Performance | No wrapper type updated in a loop |
| RS-Q01 | Quality | Nesting depth ≤ 3 |
| RS-Q02 | Quality | Method body ≤ 30 lines |
| RS-Q03 | Quality | No empty catch blocks |
| RS-Q04 | Quality | No unused imports |
| RS-Q05 | Quality | No magic numbers |
| RS-Q06 | Quality | ≤ 4 parameters per method |
| RS-Q07 | Quality | Cyclomatic complexity ≤ 10 |

### Python Rules (8)

| ID | Category | Rule |
|---|---|---|
| PY-P01 | Performance | No string `+`/`+=` in a loop |
| PY-Q01 | Quality | Nesting depth ≤ 3 |
| PY-Q02 | Quality | Function body ≤ 30 lines |
| PY-Q03 | Quality | No bare `except:` clauses |
| PY-Q04 | Quality | No unused imports |
| PY-Q05 | Quality | No magic numbers |
| PY-Q06 | Quality | ≤ 4 parameters per function |
| PY-Q07 | Quality | Cyclomatic complexity ≤ 10 |

## 7. Settings (Customization interface)

| Setting | Default | Applies to |
|---|---|---|
| `refactorsense.minPassCount` | 2 | Both languages |
| `refactorsense.disabledRules` | [] | Both languages |
| `refactorsense.maxNestingDepth` | 3 | RS-Q01 / PY-Q01 |
| `refactorsense.maxMethodLines` | 30 | RS-Q02 / PY-Q02 |
| `refactorsense.maxParameters` | 4 | RS-Q06 / PY-Q06 |
| `refactorsense.maxComplexity` | 10 | RS-Q07 / PY-Q07 |

## 8. Commands

- `refactorsense.run`: detect language → parse → check rules → gate → run or block (the Wrapper interface).
- `refactorsense.openAndRun`: open file picker (`.java` and `.py`) then run.

## 9. Algorithms (for the report)

- AST traversal: each rule walks the tree once, O(n) in nodes.
- Cyclomatic complexity: 1 + number of decision points per method/function. O(n).
- Nesting depth: depth-first search tracking current depth of control structures. O(n).
- Unused imports: collect imported names, collect identifier uses, compare sets. O(n + m).
- Gate: single pass count over results. O(r) where r = number of rules.

## 10. Error Handling

- Parser load failure: panel shows an error, Run is blocked.
- Rule throws an exception: that rule is marked Failed with the error message, other rules still run.
- Missing JDK or Python: the terminal shows the error.
- Unsupported file type: panel shows "Not supported — open a .java or .py file".

## 11. Key Decisions

| Decision | Alternatives | Reason |
|---|---|---|
| tree-sitter | JavaParser, regex | Runs in Node, works for both Java and Python, tolerant of broken code |
| Shared runtime init | Separate init per language | Parser.init() must only run once per process |
| Pure-function rules | Rules touching the editor | Easy to unit test, no side effects |
| Single-file execution | Full project builds | Shortest path for the POC |
| Webview side panel | Tree view / Problems panel | Shows pass and fail lists with a clear gate header |
