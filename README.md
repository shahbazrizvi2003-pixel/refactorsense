# RefactorSense

> **Catch Java and Python code problems before your program runs.**

RefactorSense analyses your Java or Python file against static analysis rules every time you run it. If too many rules fail, execution is blocked and the results panel tells you exactly what to fix — with clickable line numbers.

---

## Features

- 🔍 **18 built-in rules** — 10 for Java, 8 for Python
- ⛔ **Execution gate** — blocks bad code from running automatically
- 🖥️ **Live side panel** — pass/fail results update instantly after every run
- 🖱️ **Click to jump** — click any failure in the panel to go straight to that line
- 💾 **Scan on save** — panel updates every time you save a `.java` or `.py` file
- ⚙️ **Fully configurable** — adjust thresholds and disable rules in settings
- 🐛 **Debug log** — full rule-by-rule decision log in the Output channel

---

## Getting Started

1. Install the extension
2. Open any `.java` or `.py` file
3. Press **`Ctrl+Shift+R`** or click the **▶ play button** in the editor toolbar
4. The RefactorSense panel shows which rules passed and which failed
5. If enough rules pass the **execution gate**, your program runs in the terminal

---

## Java Rules (10)

### ⚡ Performance

| ID | Rule | Fails when |
|----|------|-----------|
| RS-P01 | No string concatenation in a loop | `+` or `+=` builds a `String` inside a loop |
| RS-P02 | No `contains()` in a loop | `.contains(...)` is called inside a loop |
| RS-P03 | No autoboxing in a loop | A wrapper type (`Integer`, `Long`…) is updated inside a loop |

### 🏆 Code Quality

| ID | Rule | Fails when |
|----|------|-----------|
| RS-Q01 | Nesting depth limit | Control structures nested more than 3 levels deep |
| RS-Q02 | Method length limit | A method body exceeds 30 lines |
| RS-Q03 | No empty catch blocks | A `catch` block has no statements |
| RS-Q04 | No unused imports | An imported name is never referenced in the file |
| RS-Q05 | No magic numbers | A numeric literal other than `0`, `1`, or `-1` appears outside a constant |
| RS-Q06 | Parameter count limit | A method has more than 4 parameters |
| RS-Q07 | Cyclomatic complexity limit | A method's complexity score exceeds 10 |

---

## Python Rules (8)

| ID | Rule | Fails when |
|----|------|-----------|
| PY-P01 | No string concatenation in a loop | `+` or `+=` builds a string inside a loop — use `"".join()` |
| PY-Q01 | Nesting depth limit | Control structures nested more than 3 levels deep |
| PY-Q02 | Function length limit | A function body exceeds 30 lines |
| PY-Q03 | No bare except clauses | A bare `except:` catches all exceptions silently |
| PY-Q04 | No unused imports | An imported name is never used in the file |
| PY-Q05 | No magic numbers | A numeric literal other than `0`, `1`, or `-1` appears outside a constant |
| PY-Q06 | Parameter count limit | A function has more than 4 parameters |
| PY-Q07 | Cyclomatic complexity limit | A function's complexity score exceeds 10 |

---

## Execution Gate

The gate runs all enabled rules and counts how many pass.

- If **`passedCount >= minPassCount`** → ✅ file runs in the terminal
- If **`passedCount < minPassCount`** → ❌ execution is blocked

The default minimum is **2**. You can raise or lower it in settings.

---

## Commands

| Command | Shortcut | Description |
|---------|----------|-------------|
| RefactorSense: Run | `Ctrl+Shift+R` | Analyse and run the current file |
| RefactorSense: Open File and Run | — | Pick a file, analyse and run it |

---

## Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `refactorsense.minPassCount` | `2` | Minimum rules that must pass to allow execution |
| `refactorsense.disabledRules` | `[]` | Rule IDs to skip — e.g. `["RS-P01", "PY-Q03"]` |
| `refactorsense.maxNestingDepth` | `3` | Threshold for RS-Q01 / PY-Q01 |
| `refactorsense.maxMethodLines` | `30` | Threshold for RS-Q02 / PY-Q02 |
| `refactorsense.maxParameters` | `4` | Threshold for RS-Q06 / PY-Q06 |
| `refactorsense.maxComplexity` | `10` | Threshold for RS-Q07 / PY-Q07 |

---

## Requirements

- **JDK 11 or later** — to run Java files via `java File.java`
- **Python 3** — to run Python files via `python file.py`
- **Kiro or VS Code 1.85+**

---

*Developed by Shahbaz Rizvi*

---

## Features

- 🔍 **10 built-in rules** covering performance and code quality
- ⛔ **Execution gate** — blocks bad code from running automatically
- 🖥️ **Live side panel** — pass/fail results update instantly after every run
- 🖱️ **Click to jump** — click any failure in the panel to go straight to that line
- 💾 **Scan on save** — panel updates every time you save a `.java` file
- ⚙️ **Fully configurable** — adjust thresholds and disable rules in settings
- 🐛 **Debug log** — full rule-by-rule decision log in the Output channel

---

## Getting Started

1. Install the extension
2. Open any `.java` file
3. Press **`Ctrl+Shift+R`** or click the **▶ play button** in the editor toolbar
4. The RefactorSense panel shows which rules passed and which failed
5. If enough rules pass the **execution gate**, your Java program runs in the terminal

---

## The 10 Rules

### ⚡ Performance

| ID | Rule | Fails when |
|----|------|-----------|
| RS-P01 | No string concatenation in a loop | `+` or `+=` builds a `String` inside a `for`/`while`/`do` loop |
| RS-P02 | No `contains()` in a loop | `.contains(...)` is called inside a loop |
| RS-P03 | No autoboxing in a loop | A wrapper type (`Integer`, `Long`, `Double`…) is updated inside a loop |

### 🏆 Code Quality

| ID | Rule | Fails when |
|----|------|-----------|
| RS-Q01 | Nesting depth limit | Control structures nested more than 3 levels deep |
| RS-Q02 | Method length limit | A method body exceeds 30 lines |
| RS-Q03 | No empty catch blocks | A `catch` block has no statements |
| RS-Q04 | No unused imports | An imported name is never referenced in the file |
| RS-Q05 | No magic numbers | A numeric literal other than `0`, `1`, or `-1` appears outside a constant |
| RS-Q06 | Parameter count limit | A method has more than 4 parameters |
| RS-Q07 | Cyclomatic complexity limit | A method's complexity score exceeds 10 |

---

## Execution Gate

The gate runs all enabled rules and counts how many pass.

- If **`passedCount >= minPassCount`** → ✅ file runs in the terminal
- If **`passedCount < minPassCount`** → ❌ execution is blocked

The default minimum is **2**. You can raise or lower it in settings.

```
Example: bad.java  → 0 of 10 passed → BLOCKED
Example: medium.java → 6 of 10 passed → ALLOWED
Example: good.java  → 10 of 10 passed → ALLOWED
```

---

## Commands

| Command | Shortcut | Description |
|---------|----------|-------------|
| RefactorSense: Run | `Ctrl+Shift+R` | Analyse and run the current Java file |
| RefactorSense: Open File and Run | — | Pick a Java file, analyse and run it |

---

## Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `refactorsense.minPassCount` | `2` | Minimum rules that must pass to allow execution |
| `refactorsense.disabledRules` | `[]` | Rule IDs to skip — e.g. `["RS-P01", "RS-Q03"]` |
| `refactorsense.maxNestingDepth` | `3` | Threshold for RS-Q01 |
| `refactorsense.maxMethodLines` | `30` | Threshold for RS-Q02 |
| `refactorsense.maxParameters` | `4` | Threshold for RS-Q06 |
| `refactorsense.maxComplexity` | `10` | Threshold for RS-Q07 |

All settings apply on the **next Run** — no window reload required.

---

## Requirements

- **JDK 11 or later** — needed to run Java files via `java File.java`
- **Kiro or VS Code 1.85+**

---

## How the Panel Works

The **RefactorSense panel** lives in the Activity Bar (the 🔍 icon on the left). It shows:

- A **green Allowed** or **red Blocked** header with the pass count
- A **Failed** list — every violation with its rule ID, message, and line number
- A **Passed** list — every rule that your code satisfies
- **Click any failure** to jump the editor cursor to that exact line

---

*Developed by Shahbaz Rizvi*
