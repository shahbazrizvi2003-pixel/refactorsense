# Project: RefactorSense

A VS Code-family extension (demo in Kiro, backup VS Code). On **RefactorSense: Run** it checks
the open Java or Python file against 18 rules before running it. The code runs only if at least
`minPassCount` (default 2) rules pass. A side panel shows passed and failed rules with reasons
and line numbers.

Read `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/TASKS.md` and `docs/DECISIONS.md` before
starting any task.

## Tech Stack
- TypeScript (strict), VS Code extension API, Node
- Parsers: web-tree-sitter with the Java WASM grammar and the Python WASM grammar
- Bundler: esbuild (with import.meta.url banner fix for CJS bundles)
- Tests: Vitest — 202 tests across 44 test files
- Package: vsce (`.vsix`)
- User code runs with `java File.java` (JDK 11+) or `python file.py` (Python 3)

## Commands
- Install: `npm install`
- Build: `npm run build`
- Typecheck: `npm run typecheck`
- Test: `npm test`
- Package: `npm run package` (creates the `.vsix`)
- Debug: press F5 to open the Extension Development Host

## Project Structure
- `src/rules/`: one file per Java rule — pure functions from AST to findings
- `src/rules/python/`: one file per Python rule
- `src/gate/`: pass/fail counting and the allow or block decision
- `src/parser/`: tree-sitter setup — runtime.ts (shared), java-parser.ts, python-parser.ts, syntax-check.ts
- `src/ui/`: side panel webview (panel.ts)
- `src/runner/`: starts the Java or Python program
- `test/rules/`: one test file per Java rule
- `test/python/`: one test file per Python rule
- `test/fixtures/`: small focused fixtures (bad/good per rule, plus multi-rule files)
- `test/e2e/`: end-to-end pipeline tests and pass-count verification
- `samples/java/`: demo files for Java — open these during the presentation
- `samples/python/`: demo files for Python — open these during the presentation
- `docs/`: PRD.md, ARCHITECTURE.md, TASKS.md, DECISIONS.md, DEMO_SCRIPT.md

## The 18 Rules

### Java (10)
RS-P01 No string concatenation in a loop
RS-P02 No contains() on a List inside a loop
RS-P03 No autoboxing (wrapper type) updated inside a loop
RS-Q01 Nesting depth ≤ 3
RS-Q02 Method body ≤ 30 lines
RS-Q03 No empty catch blocks
RS-Q04 No unused imports
RS-Q05 No magic numbers
RS-Q06 ≤ 4 parameters per method
RS-Q07 Cyclomatic complexity ≤ 10

### Python (8)
PY-P01 No string concatenation in a loop
PY-Q01 Nesting depth ≤ 3
PY-Q02 Function body ≤ 30 lines
PY-Q03 No bare except clauses
PY-Q04 No unused imports
PY-Q05 No magic numbers
PY-Q06 ≤ 4 parameters per function (self/cls excluded)
PY-Q07 Cyclomatic complexity ≤ 10

## Coding Conventions
- Strict TypeScript, no `any`
- Files in kebab-case, types and classes in PascalCase, functions and variables in camelCase
- Rules must not touch the editor, files or network. Input is the tree and source, output is findings
- Every heuristic rule must prefer a false negative over a false positive — say so in a comment
- Small functions, one job each. Comment only where the reason is not obvious
- Handle errors explicitly, never swallow them. A failing rule must not stop the other rules

## Workflow Rules
- Propose a plan and list the files you will change before large changes
- Work on one task at a time from `docs/TASKS.md`
- Test-first: write the failing test, then the code, then refactor
- Run `npm test` before saying a task is done
- Never make a test pass by weakening the test. Fix the code
- Make small, focused commits with clear messages
- Record any design change in `docs/DECISIONS.md`

## Gate Behaviour (do not change without asking)
- All enabled rules run before the program starts
- `passedCount >= minPassCount` runs the program, otherwise it is blocked
- A syntax error always blocks execution regardless of rule results
- Settings are read on every Run, no reload needed

## Never Do
- Never add a dependency without explaining why
- Never run user code when the gate blocks
- Never change rule IDs (RS-P01..RS-P03, RS-Q01..RS-Q07, PY-P01, PY-Q01..PY-Q07) without asking
- Never change default thresholds without asking
- Never commit secrets or `.env` files
- Never edit files outside the scope of the current task
- Never delete files or data without confirmation
- Never weaken a test to make it pass — fix the code

## Out of Scope
AI fixes, audit log, exportable reports, multi-file projects, marketplace publishing.
