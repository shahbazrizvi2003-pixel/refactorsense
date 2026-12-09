# Tasks: RefactorSense POC

Rules for every task: write the failing test first (red), make it pass (green), then clean up (refactor). Commit after each task. Do one task per session.

## Milestone 0: Confirmations (no code)
- [x] 0.1 Confirmed: gate rule (run if at least 2 pass), tree-sitter instead of JavaParser, rule choice is ours
- [x] 0.1b Confirmed: demo will be in Kiro (VS Code as backup), Python added to scope
- [x] 0.2 Install JDK 11+, Python 3, Node LTS, Git, Kiro and VS Code on the demo machine
- [x] 0.3 Create the GitHub repo and add these documents

## Milestone 1: Project setup
- [x] 1.1 Scaffold the extension (package.json, tsconfig, esbuild, lint). Verify: "Hello" command runs in Kiro
- [x] 1.2 Package a `.vsix` and install it in Kiro. Verify: the command appears in Kiro
- [x] 1.3 Set up Vitest and one passing sample test

## Milestone 2: Parser
- [x] 2.1 Load web-tree-sitter and the Java WASM grammar. Verify: a test parses a small class
- [x] 2.2 Detect syntax errors with line and message. Verify: `syntax-error.java` returns a parse error
- [x] 2.3 Make sure the WASM loads when bundled and inside the editor (not only in tests)
- [x] 2.4 Load the Python WASM grammar. Verify: a test parses a small Python function
- [x] 2.5 Share the runtime init between Java and Python parsers (one Parser.init() per process)

## Milestone 3: Java rule framework and first rules
- [x] 3.1 Define Rule, Finding, RuleResult and the Java registry
- [x] 3.2 RS-P01 string concatenation in a loop
- [x] 3.3 RS-Q03 empty catch block
- [x] 3.4 RS-Q06 parameter count
- [x] 3.5 RS-Q02 method length

## Milestone 4: Gate and Run wrapper
- [x] 4.1 Gate evaluator with boundary tests (exactly min, one below, none, all, disabled rules, parse error)
- [x] 4.2 Loader for the active Java or Python file
- [x] 4.3 `refactorsense.run` command: detect language, parse, check, gate, run or block
- [x] 4.4 Runner: `java File.java` for Java, `python file.py` for Python — only when gate allows
- [x] 4.5 Logger (Output channel) with language, parse result, each rule and gate decision

## Milestone 5: Side panel UI
- [x] 5.1 Webview view with Allowed or Blocked header and X of N passed
- [x] 5.2 Passed and Failed lists with rule ID, reason, line
- [x] 5.3 Click a failure to jump to the line
- [x] 5.4 Show parse error state and "not a supported file" state
- [x] 5.5 Language indicator — ☕ Java or 🐍 Python in the running header
- [x] 5.6 Light and dark theme check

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
- [x] 7.1 Settings contributions in package.json (minPassCount, disabledRules, thresholds)
- [x] 7.2 Read settings on every Run so changes apply without reload
- [x] 7.3 Test: changing minPassCount changes the gate result

## Milestone 8: Demo readiness
- [x] 8.1 Write Java demo files: good.java (10/10), medium.java (6/10), bad.java (0/10), StudentGradeManager.java (0/10)
- [x] 8.2 Write Python demo files: good.py (8/8), medium.py (5/8), bad.py (0/8)
- [x] 8.3 End-to-end smoke tests for both Java and Python pipelines
- [x] 8.4 Install the final `.vsix` in Kiro and rehearse the demo script
- [x] 8.5 Varied pass-count fixtures for Java (10/8/5/2/0) and Python (8/6/4/2/0)

## Milestone 9: Milestone 2 deliverables (after POC works)
- [ ] 9.1 Update the Milestone 1 report: tree-sitter, blocking gate, 18 rules across Java and Python
- [ ] 9.2 Class diagram, sequence diagram per use case, object diagram, complete class diagram
- [ ] 9.3 Algorithm chapter: pseudocode, best, average and worst time and space complexity, comparison with alternatives
- [ ] 9.4 Slides (use cases x 4, plus POC slides), plagiarism check, references

## Done
All milestones 1–8 complete. 87 tests passing (29 test files).
Languages: Java (10 rules: RS-P01–RS-Q07) and Python (8 rules: PY-P01–PY-Q07).
