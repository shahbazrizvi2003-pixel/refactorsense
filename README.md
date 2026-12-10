# RefactorSense

**Catch Java and Python code problems before your program runs.**

RefactorSense analyses your Java or Python file against 18 static analysis rules
every time you press Run. If too many rules fail the **execution gate**, the program
is blocked and the panel shows exactly what to fix — with clickable line numbers that
jump your cursor straight to the problem.

---

## How it works

1. Open any `.java` or `.py` file.
2. Press **`Ctrl+Shift+R`** or click the **▶** button in the editor toolbar.
3. RefactorSense parses the file, runs all 18 rules, and decides:
   - ✅ **Allowed** — enough rules pass, your program runs in the terminal.
   - ❌ **Blocked** — too many rules fail, execution is prevented.
4. Click any failure in the **RefactorSense panel** to jump to that line.

---

## Features

| Feature | Description |
|---------|-------------|
| 🔍 **18 built-in rules** | 10 Java + 8 Python — performance and code quality |
| ⛔ **Execution gate** | Blocks bad code from running automatically |
| 🖥️ **Live side panel** | Green Allowed / Red Blocked, failed list, passed list |
| 🖱️ **Click to jump** | Click any failure to go to that exact line |
| 💾 **Scan on save** | Panel updates automatically when you save |
| 📍 **Problem markers** | Squiggly underlines on failing lines in the editor |
| ⚙️ **Configurable** | Change thresholds and disable individual rules in settings |
| 🐛 **Debug log** | Full rule-by-rule decision log in the Output channel |
| ☕🐍 **Java + Python** | Both languages, one extension |

---

## Java Rules (10)

### ⚡ Performance

| ID | Rule | Fails when |
|---|---|---|
| RS-P01 | No string concatenation in a loop | `+` or `+=` on a String inside a loop — use StringBuilder |
| RS-P02 | No `.contains()` on a List in a loop | List.contains() inside a loop — use a HashSet |
| RS-P03 | No autoboxing in a loop | Integer/Long/Double updated inside a loop — use a primitive |

### 🏆 Code Quality

| ID | Rule | Fails when |
|---|---|---|
| RS-Q01 | Nesting depth ≤ 3 | Control structures nested more than 3 levels deep |
| RS-Q02 | Method length ≤ 30 lines | A method body exceeds 30 lines |
| RS-Q03 | No empty catch blocks | A catch block has no statements |
| RS-Q04 | No unused imports | An imported name is never used in the file |
| RS-Q05 | No magic numbers | A numeric literal other than 0, 1 or -1 outside a constant |
| RS-Q06 | ≤ 4 parameters | A method has more than 4 parameters |
| RS-Q07 | Complexity ≤ 10 | A method's cyclomatic complexity exceeds 10 |

---

## Python Rules (8)

| ID | Rule | Fails when |
|---|---|---|
| PY-P01 | No string concatenation in a loop | `+` or `+=` on a string — use `"".join()` |
| PY-Q01 | Nesting depth ≤ 3 | Control structures nested more than 3 levels deep |
| PY-Q02 | Function length ≤ 30 lines | A function body exceeds 30 lines |
| PY-Q03 | No bare except | `except:` with no type catches everything silently |
| PY-Q04 | No unused imports | An imported name is never used |
| PY-Q05 | No magic numbers | A numeric literal other than 0, 1 or -1 outside a constant |
| PY-Q06 | ≤ 4 parameters | A function has more than 4 parameters (self/cls excluded) |
| PY-Q07 | Complexity ≤ 10 | A function's cyclomatic complexity exceeds 10 |

---

## The Execution Gate

```
passedCount >= minPassCount  →  ✅ file runs in the terminal
passedCount <  minPassCount  →  ❌ blocked, panel shows what failed
syntax error                 →  ❌ always blocked
```

Default minimum: **2**. Example results:

| File | Rules passed | Result |
|------|-------------|--------|
| `bad.java` | 0 of 10 | ❌ Blocked |
| `medium.java` | 6 of 10 | ✅ Allowed — runs |
| `good.java` | 10 of 10 | ✅ Allowed — runs |
| `bad.py` | 0 of 8 | ❌ Blocked |
| `good.py` | 8 of 8 | ✅ Allowed — runs |

---

## Commands

| Command | Shortcut | What it does |
|---------|----------|-------------|
| RefactorSense: Run | `Ctrl+Shift+R` | Analyse and run the current file |
| RefactorSense: Open File and Run | — | Open a file picker, analyse and run |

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

All settings apply on the **next Run** — no window reload needed.

---

## Requirements

- Kiro or VS Code 1.85 or later
- JDK 11 or later (to run Java files with `java File.java`)
- Python 3 (to run Python files with `python file.py`)

---

*Developed by Shahbaz Rizvi*
