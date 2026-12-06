# Architecture: RefactorSense (POC)

## 1. System Overview

```
Developer clicks "RefactorSense: Run"
        |
        v
  extension.ts (command handler)
        |
        v
  Loader  -->  Parser (tree-sitter, Java)  -->  AST
        |                                        |
        |                                        v
        |                                  Rule Engine (10 rules)
        |                                        |
        |                                        v
        |                                  Gate Evaluator (passed >= minPass ?)
        |                                        |
        +----------------------------------------+
                         |                |
                  Panel (webview)     Logger (Output channel)
                         |
              allowed?  yes -> Runner (terminal: java File.java)
                        no  -> blocked, reason shown in panel
```

## 2. Tech Stack

- Language: TypeScript (strict mode), Node runtime provided by the editor.
- Editor API: VS Code extension API (works in Kiro, Cursor, Windsurf). Keep `engines.vscode` low (for example ^1.85.0) for compatibility with forks.
- Parser: `web-tree-sitter` with the Java grammar compiled to WASM (for example from the `tree-sitter-wasms` package). Confirm exact versions at install time.
- Bundler: esbuild. WASM files copied to `dist/`.
- Tests: Vitest (rules and gate), `@vscode/test-electron` for one end-to-end smoke test.
- Packaging: `vsce package` produces a `.vsix`, installed with "Install from VSIX" in Kiro and VS Code.
- Runtime for user code: JDK 11+ (`java File.java`).

## 3. Folder Structure

```
refactorsense/
  CLAUDE.md
  package.json              (commands, settings, views)
  tsconfig.json
  esbuild.config.js
  src/
    extension.ts            activation, command registration
    loader.ts               reads active Java document
    parser/
      parser.ts             initialises tree-sitter, returns tree or error
    rules/
      rule.ts               Rule, Finding, RuleResult types
      registry.ts           list of all rules, enable/disable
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
    gate/
      gate.ts               computes GateResult from RuleResults
    runner/
      runner.ts             starts the program in a terminal
    ui/
      panel.ts              webview view provider
      panel.html / panel.css
    config.ts               reads settings
    logger.ts               Output channel wrapper
  test/
    rules/*.test.ts         one test file per rule
    gate.test.ts
    fixtures/
      good.java             passes all 10
      medium.java           fails about 5
      bad.java              fails at least 9 (passes at most 1)
      syntax-error.java
  docs/
    PRD.md  ARCHITECTURE.md  TASKS.md  DECISIONS.md
```

## 4. Components

- **Loader:** returns text, file path and language of the active editor. Rejects non-Java files with a clear message.
- **Parser:** loads the WASM grammar once, parses text, returns the tree. Reports a syntax error if the tree contains error nodes (location included).
- **Rule engine:** each rule is a pure function from tree to a list of findings. No editor or file access inside rules, so they are easy to unit test.
- **Gate evaluator:** counts passed rules and decides allowed or blocked.
- **Panel:** webview in the side bar. Shows header (Allowed or Blocked, X of N passed, minimum), then a Passed list and a Failed list. Each failure shows rule ID, reason and line, and clicking it jumps to the line.
- **Runner:** opens an integrated terminal and runs `java "<file>"`. Only called when the gate allows.
- **Logger:** Output channel "RefactorSense" for the debugging interface.
- **Config:** reads `refactorsense.*` settings on every Run, so changes apply without reload.

## 5. Data Models

```ts
interface Finding {
  ruleId: string;        // "RS-P01"
  line: number;          // 1-based
  column: number;
  message: string;       // reason shown to the user
}

interface RuleResult {
  ruleId: string;
  title: string;
  category: "performance" | "quality";
  passed: boolean;       // true when findings is empty
  findings: Finding[];
}

interface GateResult {
  allowed: boolean;
  passedCount: number;
  totalCount: number;    // enabled rules only
  minPass: number;
  parseError?: { line: number; message: string };
  results: RuleResult[];
}

interface Rule {
  id: string;
  title: string;
  category: "performance" | "quality";
  check(tree: Tree, source: string, options: RuleOptions): Finding[];
}
```

## 6. Settings (Customization interface)

| Setting | Default | Meaning |
|---|---|---|
| `refactorsense.minPassCount` | 2 | Minimum passed rules required to run |
| `refactorsense.disabledRules` | [] | Rule IDs to skip |
| `refactorsense.maxNestingDepth` | 3 | RS-Q01 threshold |
| `refactorsense.maxMethodLines` | 30 | RS-Q02 threshold |
| `refactorsense.maxParameters` | 4 | RS-Q06 threshold |
| `refactorsense.maxComplexity` | 10 | RS-Q07 threshold |

## 7. Commands

- `refactorsense.run`: check, then run if allowed (the Wrapper interface).
- `refactorsense.check`: check only, no run. Optional, also usable on save without blocking.

## 8. Algorithms (for the report)

- AST traversal with a visitor: each rule walks the tree once, O(n) in nodes.
- Cyclomatic complexity: 1 + number of decision points (if, for, while, do, case, catch, `&&`, `||`, `?:`) per method. O(n).
- Nesting depth: depth-first search tracking the current depth of control structures. O(n).
- Unused imports: collect imported simple names, collect identifier uses, compare sets. O(n + m).
- Gate: single pass count over results. O(r).

## 9. Error Handling

- Parser load failure: panel shows an error, Run is blocked, details in the Output channel.
- Rule throws an exception: that rule is marked Failed with the message "rule error", other rules still run, error logged.
- Missing JDK: the terminal shows the error. Optionally detect `java` first and show a clear message.

## 10. Testing Strategy

- Red, green, refactor for every rule: write a failing test with a small Java snippet that violates the rule, then one that does not, then implement.
- Gate tests: boundary cases (exactly minPass, one below, all pass, none pass, disabled rules, parse error).
- Fixture tests: `good.java` passes 10, `bad.java` passes 1 or fewer, `medium.java` passes about 5.
- One end-to-end smoke test in the extension host.

## 11. Key Decisions

| Decision | Alternatives | Reason |
|---|---|---|
| tree-sitter | JavaParser | Runs inside Node, no JRE helper process, fast, tolerant of broken code, reusable for Python |
| Custom Run command | Hook the built-in Run button | VS Code offers no official hook; a command behaves the same in every fork |
| Pure-function rules | Rules touching the editor | Easy to unit test and extend |
| Single-file Java | Full project builds | Smallest path for the POC |
| Webview side panel | Tree view / Problems panel | Shows pass and fail lists with a clear gate header |

## 12. Future Work (after POC)

AI fix generation, validation pipeline, Manual/Auto modes, audit log, reports, Python rules, multi-file projects.
