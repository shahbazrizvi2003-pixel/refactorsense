# RefactorSense

**Java static analyser for Kiro and VS Code**  
Checks 10 code-quality and performance rules before running your Java file.

Developed by **Shahbaz Rizvi** — SE06, UIT University  
Supervisor: Dr. Farrukh Waheed

---

## How it works

1. Open any `.java` file in the editor.
2. Run **RefactorSense: Run** from the Command Palette (`Ctrl+Shift+P`).
3. The extension parses your code, checks all 10 rules, and decides:
   - ✅ **Allowed** — enough rules pass, your program runs in the terminal.
   - ❌ **Blocked** — too many rules fail, execution is prevented.
4. The **RefactorSense panel** (Explorer sidebar) shows every rule result with line numbers. Click a failure to jump straight to the problem.
5. The **Output channel** (Output → RefactorSense) logs every rule decision for debugging.

---

## The 10 Rules

| ID | Category | Rule |
|----|----------|------|
| RS-P01 | Performance | No string concatenation (`+` / `+=`) inside a loop |
| RS-P02 | Performance | No `contains()` call inside a loop |
| RS-P03 | Performance | No wrapper type (`Integer`, `Long`…) updated inside a loop |
| RS-Q01 | Quality | Control-structure nesting depth ≤ 3 |
| RS-Q02 | Quality | Method body ≤ 30 lines |
| RS-Q03 | Quality | No empty catch blocks |
| RS-Q04 | Quality | No unused imports |
| RS-Q05 | Quality | No magic numbers (use named constants) |
| RS-Q06 | Quality | Methods have ≤ 4 parameters |
| RS-Q07 | Quality | Cyclomatic complexity ≤ 10 per method |

A file runs only when **at least 2 rules pass** (configurable).

---

## Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `refactorsense.minPassCount` | `2` | Minimum rules that must pass to allow execution |
| `refactorsense.disabledRules` | `[]` | Rule IDs to skip, e.g. `["RS-P01", "RS-Q03"]` |
| `refactorsense.maxNestingDepth` | `3` | Threshold for RS-Q01 |
| `refactorsense.maxMethodLines` | `30` | Threshold for RS-Q02 |
| `refactorsense.maxParameters` | `4` | Threshold for RS-Q06 |
| `refactorsense.maxComplexity` | `10` | Threshold for RS-Q07 |

Settings apply on the next Run — no reload needed.

---

## Requirements

- JDK 11 or later (for running Java files via `java File.java`)
- Kiro or VS Code 1.85+
