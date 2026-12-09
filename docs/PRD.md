# PRD: RefactorSense (Proof of Concept)

Group SE06, UIT University. Supervisor: Dr. Farrukh Waheed.
Status: Milestone 2 POC. Gate rule (minimum 2 passed), tree-sitter and rule selection confirmed with supervisor.

## 1. Overview

RefactorSense is an extension for the VS Code family of editors (VS Code, Kiro, Cursor, Windsurf). When the developer clicks **RefactorSense: Run**, the extension checks the open Java **or Python** file against **18 defined rules before the code executes** (10 for Java, 8 for Python). The side panel shows which rules passed and which failed. The code runs only if enough rules pass.

This POC is the shortest working path of the full project: load code, parse it, apply rules, show findings in the UI, and gate execution. Both Java and Python are supported.

## 2. Goals

1. Build one extension that installs and works in Kiro (demo editor) and VS Code (backup).
2. Parse Java and Python code into an AST with tree-sitter.
3. Implement 10 Java rules and 8 Python rules so the result depends on the real code.
4. Block execution when fewer than the minimum number of rules pass.
5. Show every rule as passed or failed, with reason and line number, in a side panel.
6. Provide the three interfaces required by the Milestone 2 rubric: Wrapper, Customization, Debugging.
7. Build test-first (red, green, refactor), as the supervisor requested.

## 3. Non-Goals (out of scope for the POC)

- AI/LLM fix generation, validation pipeline, diffs, Apply/Reject, Manual/Auto mode.
- Audit log and exportable summary report.
- Multi-file projects, Maven/Gradle builds, dependency analysis.
- Publishing to a marketplace.
- Replacing the Java compiler. Syntax errors are reported, not fixed.

## 4. Users

- **Developer (primary):** writes Java in Kiro or VS Code and wants problems found before running.
- **Evaluator / supervisor:** needs a predictable live demo.

## 5. The Run Gate (core behaviour)

1. Developer clicks **RefactorSense: Run** (or uses its keybinding).
2. The extension reads the active Java file and parses it with tree-sitter.
3. If the file has a syntax error, execution is blocked and the panel shows the error.
4. All enabled test cases are evaluated. Each returns Passed or Failed, with line numbers and a reason.
5. Passed count is compared with `minPassCount` (default **2**, the user can change it in settings).
6. If `passedCount >= minPassCount`, the file is run in the integrated terminal.
7. Otherwise execution is blocked and the panel states: "Blocked: X of 10 passed, minimum is Y".
8. Clean code passes all 10 and runs.

Note: with 10 test cases and a minimum of 2, code is blocked only when 9 or more fail (at most 1 passes). This is intended.

## 6. The 10 Test Cases

A test case **fails** if at least one violation is found in the file. Thresholds are configurable.

| ID | Category | Test case | Fails when |
|---|---|---|---|
| RS-P01 | Performance | No string concatenation in a loop | `+` or `+=` builds a String inside a for/while/do loop |
| RS-P02 | Performance | No `contains()` on a list inside a loop | `.contains(...)` is called inside a loop |
| RS-P03 | Performance | No autoboxing inside a loop | A wrapper-typed local (Integer, Long, Double) is updated inside a loop |
| RS-Q01 | Quality | Nesting depth limit | Nesting of control structures exceeds 3 |
| RS-Q02 | Quality | Method length limit | A method body exceeds 30 lines |
| RS-Q03 | Quality | No empty catch blocks | A catch block has no statements |
| RS-Q04 | Quality | No unused imports | An imported name is never used in the file |
| RS-Q05 | Quality | No magic numbers | A numeric literal other than 0, 1, -1 appears outside a constant declaration |
| RS-Q06 | Quality | Parameter count limit | A method has more than 4 parameters |
| RS-Q07 | Quality | Cyclomatic complexity limit | A method has complexity above 10 |

Known limits (to state in the report): RS-P02 and RS-P03 are syntax-based heuristics because the POC does no type resolution.

## 7. Required Interfaces (Milestone 2 rubric)

- **Wrapper:** the Run command that wraps program execution with the check.
- **Customization:** settings for `minPassCount`, per-rule enable/disable and thresholds.
- **Debugging:** an Output channel "RefactorSense" logging parse result, each rule decision and the gate decision.

## 8. Functional Requirements Covered (from the Milestone 1 report)

FR-02 (scan on Run), FR-06 (AST parsing), FR-07 (performance rules with rule ID and location), FR-08 (code-quality rules), FR-09 (complexity score), FR-13 (findings panel with categories and locations). Optional: FR-01 (scan on Save, non-blocking).

## 9. Acceptance Criteria

- Given `bad.java`, when Run is clicked, then at least 9 test cases fail (at most 1 passes), the panel lists them with lines, and the code does not run.
- Given `medium.java`, when Run is clicked, then about 5 test cases pass, the panel shows both lists, and the code runs.
- Given `good.java`, when Run is clicked, then all 10 pass and the code runs.
- Given a file with a syntax error, then the panel shows the error and the code does not run.
- Given `minPassCount` changed in settings, then the next Run uses the new value without reloading the editor.
- Given a rule is disabled in settings, then it is skipped and not counted.
- All 10 rules have unit tests that fail before and pass after implementation.

## 10. Demo Plan (Kiro)

1. Open `bad.java`, click Run: panel shows failures, code blocked.
2. Open `medium.java`, click Run: mixed result, code runs.
3. Fix `bad.java` step by step, Run again: pass count rises, then code runs.
4. Change `minPassCount` in settings: show the customization interface.
5. Open the Output channel: show the debugging interface.

## 11. Constraints and Assumptions

- Java files only, single file with a `main` method, run with the JDK source launcher (`java File.java`, JDK 11+).
- JDK installed on the demo machine.
- Kiro is VS Code-based and accepts a `.vsix` extension. Verify on day one.

## 12. Decisions and Open Questions

Confirmed:
1. Gate rule: the code runs if at least 2 test cases pass, otherwise it is blocked.
2. Parser: tree-sitter instead of JavaParser (the Milestone 1 report must be updated).
3. The choice of rules is the team's. The exact, low-false-positive rules (RS-P01, RS-Q01, RS-Q02, RS-Q03, RS-Q06) are perfected first and used in the demo.

Still open:
4. Demo in Kiro with VS Code as backup (team choice, tell the supervisor).
5. The Milestone 1 report says Run shows results without blocking. Update it to describe the blocking gate.
