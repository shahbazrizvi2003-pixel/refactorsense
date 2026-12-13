# RefactorSense

Catch Java and Python code problems before your program runs.

RefactorSense checks your Java or Python file against static analysis rules every
time you run it. If too many rules fail, or the file has a syntax error, execution
is blocked and the results panel shows exactly what to fix, with clickable line numbers.

## Features
- 🔍 **18 built-in rules**: 10 for Java, 8 for Python
- ⛔ **Execution gate**: blocks bad code from running automatically
- 🖥️ **Side panel**: green Allowed or red Blocked header, a Failed list and a Passed list
- 🖱️ **Click to jump**: click any failure to go to that line
- 💾 **Scan on save**: results update when you save a `.java` or `.py` file — analysis only, the program never runs on save
- 📍 **Problem markers**: findings are underlined in the editor
- ⚙️ **Configurable**: change thresholds and disable rules in settings
- 🐛 **Debug log**: rule-by-rule decisions in the Output channel
- 🌳 **Structure-aware**: rules read the code's syntax tree (tree-sitter), not plain text

## Getting Started
1. Install the extension.
2. Open any `.java` or `.py` file.
3. Click **Run Current File** in the RefactorSense panel, the ▶ button in the
   editor toolbar, or use the keyboard shortcut.
4. The panel shows which rules passed and which failed.
5. If enough rules pass the gate, your program runs in the terminal.
6. If the file has unsaved changes, RefactorSense asks before running: it
   analyses the editor buffer but executes the saved file, so the two must match.
   Your program runs from the file's own folder, so relative paths behave the
   same as a normal run.

## What it does differently
A normal run only asks whether your code is valid. RefactorSense also asks whether
it is good code, and shows the answer before the program starts. When the gate
allows the run, the terminal output is the same as a normal run. The analysis
appears in the side panel.

## Java Rules (10)
| ID | Rule | Fails when |
|---|---|---|
| RS-P01 | No string concatenation in a loop | `+` or `+=` builds a String inside a loop |
| RS-P02 | No list contains() in a loop | `.contains(...)` is called on a List inside a loop |
| RS-P03 | No autoboxing in a loop | A wrapper type (Integer, Long…) is updated inside a loop, including `c++` and `c--` |
| RS-Q01 | Nesting depth limit | Control structures nested more than 3 levels deep |
| RS-Q02 | Method length limit | A method body exceeds 30 lines |
| RS-Q03 | No empty catch blocks | A catch block has no statements |
| RS-Q04 | No unused imports | An imported name is never used (wildcard imports are not flagged) |
| RS-Q05 | No magic numbers | A numeric literal other than 0, 1 or -1 appears outside a constant or `case` label |
| RS-Q06 | Parameter count limit | A method has more than 4 parameters |
| RS-Q07 | Cyclomatic complexity limit | A method's complexity exceeds 10 |

## Python Rules (8)
| ID | Rule | Fails when |
|---|---|---|
| PY-P01 | No string concatenation in a loop | `+` or `+=` builds a string inside a loop |
| PY-Q01 | Nesting depth limit | Control structures nested more than 3 levels deep |
| PY-Q02 | Function length limit | A function body exceeds 30 lines |
| PY-Q03 | No bare except clauses | A bare `except:` catches all exceptions |
| PY-Q04 | No unused imports | An imported name is never used |
| PY-Q05 | No magic numbers | A numeric literal other than 0, 1 or -1 appears outside a constant |
| PY-Q06 | Parameter count limit | A function has more than 4 parameters |
| PY-Q07 | Cyclomatic complexity limit | A function's complexity exceeds 10 |

## Execution Gate
The gate runs all enabled rules for the file's language and counts how many pass.
- Passed count ≥ `minPassCount` → the file runs in the terminal
- Passed count < `minPassCount` → execution is blocked
- A syntax error always blocks execution, in both languages

The default minimum is 2. Sample files are in the `samples/` folder:
`bad.java` passes 0 of 10 and is blocked, `medium.java` passes 6 of 10 and runs,
`good.java` passes 10 of 10 and runs. The Python samples behave the same way with 8 rules.

## Commands
| Command | Description |
|---|---|
| RefactorSense: Run | Analyse and run the current file |
| RefactorSense: Open File and Run | Pick a file, analyse and run it |
| RefactorSense: Analyse Current File | Re-check the current file without running it |

Saving a file also refreshes the analysis, but never starts the program. Only the
Run commands execute your code.

## Settings
| Setting | Default | Description |
|---|---|---|
| `refactorsense.minPassCount` | 2 | Minimum rules that must pass to allow execution |
| `refactorsense.disabledRules` | [] | Rule IDs to skip in either language, e.g. `["RS-P01", "PY-Q03"]` |
| `refactorsense.maxNestingDepth` | 3 | Threshold for RS-Q01 / PY-Q01 |
| `refactorsense.maxMethodLines` | 30 | Threshold for RS-Q02 (Java method length) |
| `refactorsense.maxFunctionLines` | 30 | Threshold for PY-Q02 (Python function length) |
| `refactorsense.maxParameters` | 4 | Threshold for RS-Q06 / PY-Q06 |
| `refactorsense.maxComplexity` | 10 | Threshold for RS-Q07 / PY-Q07 |

All settings apply on the next Run or save. No window reload is needed.

## Known Limitations
- Rules are pattern checks on the syntax tree, with no full type analysis, so
  they can occasionally flag acceptable code or miss unusual code.
- Programs run as a single file. Projects with many files, packages or external
  libraries may pass the gate and then fail to compile in the terminal.
- RefactorSense does not replace the Java compiler or Python interpreter, and it
  does not find logic bugs.

## Requirements
- Kiro or VS Code 1.85 or later
- JDK 11 or later, to run Java files with `java File.java`
- Python 3, to run Python files

## Development
```
npm install
npm run build
npm test
npm run package
```
Press F5 to open the Extension Development Host.

Developed by Shahbaz Rizvi
