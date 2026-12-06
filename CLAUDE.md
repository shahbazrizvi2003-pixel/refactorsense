# Project: RefactorSense (POC)

A VS Code-family extension (demo in Kiro, backup VS Code). On **RefactorSense: Run** it checks the open Java file against 10 test cases before running it. The code runs only if at least `minPassCount` (default 2) test cases pass. A side panel shows passed and failed test cases with reasons and line numbers.

Read `docs/PRD.md`, `docs/ARCHITECTURE.md` and `docs/TASKS.md` before starting any task.

## Tech Stack
- TypeScript (strict), VS Code extension API, Node
- Parser: web-tree-sitter with the Java WASM grammar
- Bundler: esbuild. Tests: Vitest. Package: vsce (`.vsix`)
- User code runs with the JDK source launcher: `java File.java`

## Commands
- Install: `npm install`
- Build: `npm run build`
- Test: `npm test`
- Lint: `npm run lint`
- Package: `npm run package` (creates the `.vsix`)
- Debug: press F5 to open the Extension Development Host

## Project Structure
- `src/rules/`: one file per rule, each a pure function from AST to findings
- `src/gate/`: pass/fail counting and the allow or block decision
- `src/parser/`: tree-sitter setup
- `src/ui/`: side panel webview
- `src/runner/`: starts the Java program
- `test/`: mirrors `src/`; fixtures in `test/fixtures/`

## Coding Conventions
- Strict TypeScript, no `any`
- Files in kebab-case, types and classes in PascalCase, functions and variables in camelCase
- Rules must not touch the editor, files or network. Input is the tree and source, output is findings
- Small functions, one job each. Comment only where the reason is not obvious
- Handle errors explicitly, never swallow them. A failing rule must not stop the other rules

## Workflow Rules
- Propose a plan and list the files you will change before large changes
- Work on one task at a time from `docs/TASKS.md`
- Test-first: write the failing test, then the code, then refactor
- Run `npm test` and `npm run lint` before saying a task is done
- Never make a test pass by weakening the test. Fix the code
- Make small commits with clear messages, then tick the task in `docs/TASKS.md`
- Record any design change in `docs/DECISIONS.md`

## Gate Behaviour (do not change without asking)
- All enabled rules run before the program starts
- `passedCount >= minPassCount` runs the program, otherwise it is blocked
- A syntax error blocks execution
- Settings are read on every Run, no reload needed

## Never Do
- Never add a dependency without explaining why
- Never run user code when the gate blocks
- Never change rule IDs (RS-P01 to RS-P03, RS-Q01 to RS-Q07) or thresholds' defaults without asking
- Never commit secrets or `.env` files
- Never edit files outside the scope of the current task
- Never delete files or data without confirmation

## Out of Scope for the POC
AI fixes, Python, audit log, reports, multi-file projects, marketplace publishing.
