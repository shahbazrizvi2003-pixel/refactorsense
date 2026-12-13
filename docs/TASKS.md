# Tasks: RefactorSense POC

## Milestone 0: Setup
- [x] 0.1 Update CLAUDE.md — Java+Python, 18 rules, docs/ paths
- [x] 0.2 Baseline pass-count snapshot test
- [x] 0.3 Remove npm-install.log from repo

## Milestone 1: Project setup
- [x] 1.1 Scaffold extension. Verify: "Hello" command runs in Kiro
- [x] 1.2 Package `.vsix` and install in Kiro
- [x] 1.3 Set up Vitest with one passing test

## Milestone 2: Parser
- [x] 2.1 Load web-tree-sitter + Java WASM grammar
- [x] 2.2 Detect syntax errors with line and message
- [x] 2.3 WASM loads when bundled (import.meta.url CJS fix)
- [x] 2.4 Load Python WASM grammar
- [x] 2.5 Shared runtime init (one Parser.init() per process)

## Milestone 3: Java rules
- [x] 3.1 Rule, Finding, RuleResult types + registry
- [x] 3.2 RS-P01 string concatenation in a loop
- [x] 3.3 RS-Q03 empty catch block
- [x] 3.4 RS-Q06 parameter count
- [x] 3.5 RS-Q02 method length

## Milestone 4: Gate and Run wrapper
- [x] 4.1 Gate evaluator with boundary tests
- [x] 4.2 Loader for active Java or Python file
- [x] 4.3 `refactorsense.run` command (parse → check → gate → run/block)
- [x] 4.4 Runner: `java File.java` or `python file.py`
- [x] 4.5 Logger (Output channel — Debugging interface)

## Milestone 5: Side panel UI
- [x] 5.1 Webview with Allowed/Blocked header and X of N passed
- [x] 5.2 Passed/Failed lists with rule ID, reason, line
- [x] 5.3 Click failure to jump to line
- [x] 5.4 Parse error and "not a supported file" states
- [x] 5.5 Language badge (☕ Java / 🐍 Python)
- [x] 5.6 Light and dark theme via VS Code CSS variables

## Milestone 6: Remaining Java rules
- [x] 6.1 RS-Q01 nesting depth
- [x] 6.2 RS-Q07 cyclomatic complexity
- [x] 6.3 RS-Q04 unused imports
- [x] 6.4 RS-Q05 magic numbers
- [x] 6.5 RS-P02 contains() in a loop
- [x] 6.6 RS-P03 autoboxing in a loop

## Milestone 6b: Python rules (8 rules)
- [x] 6b.1 PY-P01 string concatenation in a loop
- [x] 6b.2 PY-Q01 nesting depth
- [x] 6b.3 PY-Q02 function length
- [x] 6b.4 PY-Q03 no bare except clauses
- [x] 6b.5 PY-Q04 unused imports
- [x] 6b.6 PY-Q05 magic numbers
- [x] 6b.7 PY-Q06 parameter count
- [x] 6b.8 PY-Q07 cyclomatic complexity

## Milestone 7: Customization
- [x] 7.1 Settings in package.json (minPassCount, disabledRules, thresholds)
- [x] 7.2 Read settings on every Run — no reload needed
- [x] 7.3 Test: changing minPassCount changes the gate result

## Milestone 8: Demo readiness
- [x] 8.1 Java demo files: good (10/10), medium (6/10), bad (0/10), StudentGradeManager (0/10)
- [x] 8.2 Python demo files: good (8/8), medium (5/8), bad (0/8)
- [x] 8.3 End-to-end smoke tests for both languages
- [x] 8.4 Final `.vsix` installed in Kiro and demo rehearsed
- [x] 8.5 Varied pass-count fixtures (Java 10/8/5/2/0, Python 8/6/4/2/0)

## Phase 1: Confirmed bug fixes
- [x] 1.1 Python syntax errors now block execution
- [x] 1.2 Python disabledRules respected
- [x] 1.3 PY-P01 category = performance
- [x] 1.4 RS-Q04 wildcard imports not flagged
- [x] 1.5 RS-P02 type-aware — only flags List/ArrayList/LinkedList/Vector
- [x] 1.6 RS-P01 and RS-P03 scoped per method
- [x] 1.7 RS-P03 flags c++, c--, compound assignments
- [x] 1.8 RS-P01 LHS-type check prevents false positives
- [x] 1.9 PY-P01 scoped per function
- [x] 1.10 RS-Q05 case labels not flagged; sample files corrected

## Phase 3: Test quality
- [x] 3.1 Exact assertions — replaced weak toBeGreaterThan(0) with exact counts and lines
- [x] 3.3 Pure analyze() function extracted — testable without VS Code

## Phase 5: Documentation
- [x] 5.1 PRD.md — 18 rules, Java+Python, correct acceptance criteria
- [x] 5.2 ARCHITECTURE.md — analyze.ts, test counts, Python support
- [x] 5.3 TASKS.md — this file
- [x] 5.4 DEMO_SCRIPT.md — Python scenes, correct vsix version, 18 rules
- [x] 5.5 DECISIONS.md — all design decisions recorded
- [x] 5.6 KNOWN_LIMITATIONS.md — single-file, no type resolution, except Exception: pass

## Phase 6: Post-audit fixes
- [x] 6.1 Run target comes from visible editors — a closed tab is never analysed or executed
- [x] 6.2 Save is analysis-only — the program runs only on an explicit Run
- [x] 6.3 Cancelling Open & Run returns the panel to idle (no stuck "Opening file…")
- [x] 6.4 `good.py` is truly 8/8; Python class constants are recognised by PY-Q05
- [x] 6.5 PY-Q02 line count fixed (off-by-two) and `maxFunctionLines` setting wired up
- [x] 6.6 RS-P02 scoped per method — Set/List with the same name no longer collide
- [x] 6.7 RS-P01 and RS-P02 check nested and local classes
- [x] 6.8 PY-Q04 handles multi-name and aliased imports
- [x] 6.9 PY-Q07 ignores `with`, counts `match` arms, measures nested functions separately
- [x] 6.10 RS-Q07 does not count `default:` or anonymous-class branches in the outer method
- [x] 6.11 RS-Q05 ignores interface and final-field constants
- [x] 6.12 Click-to-jump opens the last analysed file, not whatever is active
- [x] 6.13 Runner reuses one terminal; `retainContextWhenHidden` moved to the provider option
- [x] 6.14 `.vscodeignore` excludes stray workspace files
- [x] 6.15 Extension-layer tests: save never runs, Run does, closed file is not run, cancel resets panel
- [x] 6.16 Exact pass-count assertions in demo/analyze tests

## Phase 7: Demo-reliability fixes
- [x] 7.1 Run saves a dirty file first (with a Save & Run prompt) so the gate and the program see the same code
- [x] 7.2 Runner starts in the file's own directory — relative paths no longer write to the workspace root
- [x] 7.3 A background save refreshes its own diagnostics without replacing the panel's current file
- [x] 7.4 A second Run while analysis is busy shows a message instead of looking frozen
- [x] 7.5 RS-Q01 treats `else if` as the same nesting level and resets depth inside methods/lambdas
- [x] 7.6 `.gitignore` covers generated demo/test artefacts (`grades_clean.txt`, `test-output.txt`, `refactorsense-all-files/`)
- [x] 7.7 Baseline snapshot regenerated: every sample count is intentional, no stale "known bug" assertions

## Final state
- **202 tests passing** across 44 test files
- **18 rules**: 10 Java (RS-P01..RS-Q07) + 8 Python (PY-P01..PY-Q07)
- **Version**: 1.0.3
- **VSIX**: refactorsense-1.0.3.vsix
