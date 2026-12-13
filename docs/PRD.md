# PRD: RefactorSense (Proof of Concept)

Developer: Shahbaz Rizvi. Supervisor: Dr. Farrukh Waheed.
Status: POC complete. Gate rule (minimum 2 passed), tree-sitter parser, 18 rules across Java and Python.

## 1. Overview

RefactorSense is an extension for the VS Code family of editors (VS Code, Kiro, Cursor, Windsurf).
When the developer clicks **RefactorSense: Run**, the extension checks the open Java or Python file
against **18 defined rules before the code executes** (10 for Java, 8 for Python). The side panel
shows which rules passed and which failed. The code runs only if enough rules pass.

The pipeline: load file → detect language → parse with tree-sitter → check syntax → run all
enabled rules → evaluate the gate → show results in the panel → run or block.

## 2. Goals

1. Build one extension that installs and works in Kiro (demo editor) and VS Code (backup).
2. Parse Java and Python code into an AST with tree-sitter (no compiler required).
3. Implement 10 Java rules and 8 Python rules so the result depends on the real code.
4. Block execution when fewer than the minimum number of rules pass.
5. Show every rule as passed or failed, with reason and line number, in a side panel.
6. Provide the three interfaces required by the Milestone 2 rubric: Wrapper, Customization, Debugging.
7. Build test-first (red, green, refactor).

## 3. Non-Goals (out of scope for the POC)

- AI/LLM fix generation, validation pipeline, diffs, Apply/Reject.
- Audit log and exportable summary report.
- Multi-file projects, Maven/Gradle builds, dependency analysis.
- Publishing to a marketplace.
- Full type resolution across files (all heuristics are single-file only).

## 4. Users

- **Developer (primary):** writes Java or Python in Kiro or VS Code and wants problems caught before running.
- **Evaluator / supervisor:** needs a predictable live demo with both languages.

## 5. The Run Gate (core behaviour)

1. Developer clicks **RefactorSense: Run** (shortcut: Ctrl+Shift+R).
2. The extension detects the language from the file extension (`.java` or `.py`).
3. The file is parsed with tree-sitter. A syntax error blocks execution immediately with a line number.
4. All enabled rules for that language are evaluated. Each returns Passed or Failed with line numbers.
5. Passed count is compared with `minPassCount` (default **2**, configurable in settings).
6. If `passedCount >= minPassCount`, the file runs in the integrated terminal.
7. Otherwise execution is blocked: "Blocked: X of N passed, minimum is Y".
8. Saving a file refreshes the analysis only — the program runs only on an explicit Run command.

## 6. The 18 Rules

### Java (10 rules)

| ID | Category | Rule | Fails when |
|---|---|---|---|
| RS-P01 | Performance | No string concatenation in a loop | `+` or `+=` on a String inside a loop |
| RS-P02 | Performance | No contains() on a List in a loop | `.contains(...)` on a List inside a loop |
| RS-P03 | Performance | No autoboxing in a loop | Integer/Long/Double updated inside a loop |
| RS-Q01 | Quality | Nesting depth limit | Control structures nested more than 3 deep |
| RS-Q02 | Quality | Method length limit | A method body exceeds 30 lines |
| RS-Q03 | Quality | No empty catch blocks | A catch block has no statements |
| RS-Q04 | Quality | No unused imports | An imported name is never used |
| RS-Q05 | Quality | No magic numbers | A literal other than 0, 1, -1 outside a constant |
| RS-Q06 | Quality | Parameter count limit | A method has more than 4 parameters |
| RS-Q07 | Quality | Cyclomatic complexity limit | A method has complexity above 10 |

### Python (8 rules)

| ID | Category | Rule | Fails when |
|---|---|---|---|
| PY-P01 | Performance | No string concatenation in a loop | `+` or `+=` on a string inside a loop |
| PY-Q01 | Quality | Nesting depth limit | Control structures nested more than 3 deep |
| PY-Q02 | Quality | Function length limit | A function body exceeds 30 lines |
| PY-Q03 | Quality | No bare except | A bare `except:` catches all exceptions |
| PY-Q04 | Quality | No unused imports | An imported name is never used |
| PY-Q05 | Quality | No magic numbers | A literal other than 0, 1, -1 outside a constant |
| PY-Q06 | Quality | Parameter count limit | A function has more than 4 parameters |
| PY-Q07 | Quality | Cyclomatic complexity limit | A function has complexity above 10 |

## 7. Required Interfaces (Milestone 2 rubric)

- **Wrapper:** the Run command wraps program execution with the analysis check.
- **Customization:** settings for `minPassCount`, per-rule enable/disable, and thresholds — applied on the next Run without reloading.
- **Debugging:** an Output channel "RefactorSense" logging language, syntax result, each rule decision, and the gate decision.

## 8. Acceptance Criteria

**Java:**
- `bad.java`: 0 of 10 pass → blocked, panel lists failures with lines.
- `medium.java`: 6 of 10 pass → allowed, program runs in terminal.
- `good.java`: 10 of 10 pass → allowed, program runs.
- Syntax error in Java: blocked with line number.

**Python:**
- `bad.py`: 0 of 8 pass → blocked.
- `medium.py`: 5 of 8 pass → allowed, program runs.
- `good.py`: 8 of 8 pass → allowed, program runs.
- Syntax error in Python: blocked with line number.

**Both languages:**
- `minPassCount` changed → next Run uses new value without reload.
- Rule disabled in settings → skipped, not counted in total.
- Saving a file updates the panel but never executes the program.
- Closing the analysed file and pressing Run analyses no file; the panel returns to idle.
- All rules have tests that fail before and pass after implementation.

## 9. Demo Plan (Kiro)

1. Open `samples/java/bad.java` → Run → blocked, 0/10, panel shows failures.
2. Open `samples/java/medium.java` → Run → allowed, 6/10, program runs.
3. Open `samples/java/good.java` → Run → allowed, 10/10.
4. Open `samples/python/bad.py` → Run → blocked, 0/8, Python badge in panel.
5. Open `samples/python/good.py` → Run → allowed, 8/8.
6. Change `minPassCount` to 7 → run medium.java → now blocked (6 < 7).
7. Open Output → RefactorSense → show the debug log.

## 10. Constraints and Assumptions

- Single-file analysis. No type resolution across files.
- Java: run with `java File.java` (JDK 11+).
- Python: run with `python file.py` (Python 3).
- Kiro is VS Code-based and accepts a `.vsix` extension.

## 11. Known Limitations

See `docs/KNOWN_LIMITATIONS.md` for the full list. Key points:
- RS-P02 only flags List/ArrayList/LinkedList/Vector (not Collection, Set, Map).
- RS-P01/P03 and PY-P01 scope to declarations in the same method/function.
- `except Exception: pass` is not flagged by PY-Q03.
- Magic number heuristics (RS-Q05, PY-Q05) use a fixed allowed set; decisions are in DECISIONS.md.

## 12. Design Decisions

All design decisions are recorded in `docs/DECISIONS.md`.
Key decisions: D2 (Collection not flagged by P02), D4 (Integer/Long/Double only for P03),
D5 (case labels not flagged by Q05), D13 (except Exception: pass not flagged by Q03).
