# Tasks: RefactorSense POC

Rules for every task: write the failing test first (red), make it pass (green), then clean up (refactor). Commit after each task. Do one task per session.

## Milestone 0: Confirmations (no code)
- [x] 0.1 Confirmed: gate rule (run if at least 2 pass), tree-sitter instead of JavaParser, rule choice is ours
- [ ] 0.1b Tell the supervisor the demo will be in Kiro (VS Code as backup)
- [ ] 0.2 Install JDK 11+, Node LTS, Git, Kiro and VS Code on the demo machine
- [ ] 0.3 Create the GitHub repo and add these documents

## Milestone 1: Project setup
- [x] 1.1 Scaffold the extension (package.json, tsconfig, esbuild, lint). Verify: "Hello" command runs in VS Code
- [x] 1.2 Package a `.vsix` and install it in Kiro. Verify: the command appears in Kiro (do this early, it is the biggest risk)
- [x] 1.3 Set up Vitest and one passing sample test

## Milestone 2: Parser
- [x] 2.1 Load web-tree-sitter and the Java WASM grammar. Verify: a test parses a small class
- [x] 2.2 Detect syntax errors with line and message. Verify: `syntax-error.java` returns a parse error
- [x] 2.3 Make sure the WASM loads when bundled and inside the editor (not only in tests)

## Milestone 3: Rule framework and first rules
- [x] 3.1 Define Rule, Finding, RuleResult and the registry
- [ ] 3.2 RS-P01 string concatenation in a loop (tests first)
- [ ] 3.3 RS-Q03 empty catch block
- [ ] 3.4 RS-Q06 parameter count
- [ ] 3.5 RS-Q02 method length

## Milestone 4: Gate and Run wrapper
- [ ] 4.1 Gate evaluator with boundary tests (exactly min, one below, none, all, disabled rules, parse error)
- [ ] 4.2 Loader for the active Java file
- [ ] 4.3 `refactorsense.run` command: parse, check, gate (no panel yet, use the Output channel)
- [ ] 4.4 Runner: start `java File.java` in a terminal only when allowed
- [ ] 4.5 Logger (Output channel) with parse result, each rule and gate decision. This is the Debugging interface

## Milestone 5: Side panel UI
- [ ] 5.1 Webview view with Allowed or Blocked header and X of N passed
- [ ] 5.2 Passed and Failed lists with rule ID, reason, line
- [ ] 5.3 Click a failure to jump to the line
- [ ] 5.4 Show parse error state and "not a Java file" state
- [ ] 5.5 Light and dark theme check

## Milestone 6: Remaining rules
- [ ] 6.1 RS-Q01 nesting depth
- [ ] 6.2 RS-Q07 cyclomatic complexity
- [ ] 6.3 RS-Q04 unused imports
- [ ] 6.4 RS-Q05 magic numbers
- [ ] 6.5 RS-P02 contains() in a loop
- [ ] 6.6 RS-P03 autoboxing in a loop

## Milestone 7: Customization
- [ ] 7.1 Settings contributions in package.json (minPassCount, disabledRules, thresholds)
- [ ] 7.2 Read settings on every Run so changes apply without reload
- [ ] 7.3 Test: changing minPassCount changes the gate result

## Milestone 8: Demo readiness
- [ ] 8.1 Write `good.java` (passes 10), `medium.java` (about 5 pass), `bad.java` (1 or fewer pass). Verify with a fixture test
- [ ] 8.2 Optional: non-blocking scan on Save
- [ ] 8.3 One end-to-end smoke test in the extension host
- [ ] 8.4 Install the final `.vsix` in Kiro and rehearse the demo script in the PRD
- [ ] 8.5 Record a backup video of the demo

## Milestone 9: Milestone 2 deliverables (after POC works)
- [ ] 9.1 Update the Milestone 1 report: tree-sitter, blocking gate, 10 test cases
- [ ] 9.2 Class diagram, sequence diagram per use case, object diagram, complete class diagram
- [ ] 9.3 Algorithm chapter: pseudocode, best, average and worst time and space complexity, comparison with alternatives
- [ ] 9.4 Slides (use cases x 4, plus POC slides), plagiarism check, references

## Done
(move finished tasks here)
