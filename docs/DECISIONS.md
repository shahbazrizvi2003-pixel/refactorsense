# Design Decisions — RefactorSense

Record every significant design decision here. Include the date, the decision, the alternatives
considered, and the reason. This is the reference when someone asks "why does it work this way?"

---

## Phase 0 baseline — known bugs recorded (hardening start)

**Date:** 2026-12-10

The following false positives and gaps were confirmed and recorded in the baseline snapshot
before Phase 1 begins. Each has a task reference.

| Bug | Symptom | Task |
|-----|---------|------|
| RS-P02 too broad | flags Set.contains() and String.contains() | 1.5 |
| RS-Q05 too broad | flags switch case literals, int x = 3, 500.0 in constants | 1.10 |
| PY-Q05 too broad | fires on nearly every Python file (0, 1 not handled for all literal types) | 1.10 |
| RS-P01 / RS-P03 file-wide scope | same variable name in two methods causes cross-method false positives | 1.6 |
| RS-P03 misses ++ / -- | Integer c; c++ not flagged | 1.7 |
| Python syntax errors not blocked | extension logs "Syntax: OK" for Python regardless | 1.1 |
| Python disabledRules ignored | Python loop does not check disabledRules | 1.2 |
| PY-P01 category wrong | labelled "quality" instead of "performance" | 1.3 |
| RS-Q04 wildcard imports flagged | import java.util.* reported as "Unused import: util" | 1.4 |

---

## Parser shared runtime (Milestone 2)

**Decision:** A single `Parser.init()` call is shared by Java and Python via `src/parser/runtime.ts`.

**Reason:** The Emscripten bootstrap (`Parser.init`) must only run once per Node process. Calling
it twice causes "already initialized" errors. Extracting it to a shared module ensures both
language parsers initialise correctly regardless of which runs first.

**Alternative considered:** Separate init per language. Rejected because it fails at runtime.

---

## Heuristic rules prefer false negatives (all rules)

**Decision:** Every heuristic rule (RS-P01, RS-P02, RS-P03, PY-P01) must prefer a false negative
over a false positive. If the receiver type or variable type is unknown or cannot be resolved from
the AST alone, the rule skips the finding rather than flagging it.

**Reason:** A false positive (flagging correct code) damages trust in the tool immediately and
visibly. A false negative (missing a real violation) is less harmful — the code still runs but
one pattern was not caught. For a demo and report this tradeoff is explicit and documented.

---

## Post-audit fixes (2026-12-13)

**Save is analysis-only.** `onDidSaveTextDocument` refreshes the panel, diagnostics
and status bar, but never calls the runner. Before this, save (including save-on-close
and auto-save) executed the program, so closing a file and pressing Run still ran the
old file. Execution now happens only through `RefactorSense: Run` or
`RefactorSense: Open File and Run`. Alternative considered: an `autoRunOnSave`
setting. Rejected because the demo contract is that the gate runs before execution,
not on every save.

**Run target comes from visible editors.** `pickRunTarget(activeEditor, lastUri,
visibleEditors)` returns an editor only if its document is currently visible. The
extension remembers a URI string, not an editor object, so a closed tab can never be
used. Alternative considered: keep the last `TextEditor` and check `doc.isClosed`.
Rejected because a closed editor can be disposed or reused by the editor host.

**Cancelling Open & Run resets the panel.** The webview shows "Opening file…" as soon
as the button is pressed. Every "busy" state must have a terminal state, so a cancelled
dialog posts `idle` instead of leaving the panel spinning.

**Python function length has its own setting.** `maxMethodLines` stays Java-only
(RS-Q02) and `maxFunctionLines` is Python-only (PY-Q02). Sharing one setting made the
UI description misleading and left Python stuck at the default 30.

**RS-Q07 counts only real branches.** `default:` is not a branch and a nested or
anonymous class is measured separately from its enclosing method. **PY-Q07** counts
`match`/`case` arms but not `with`, and nested functions are measured on their own.

**RS-Q05 treats declared constants as named values.** Java `final` fields,
`static final` fields and interface/annotation constants are exempt. **PY-Q05**
exempts ALL_CAPS assignments at module and class level.

**Click-to-jump uses the analysed file.** The panel remembers the URI of the file the
findings belong to; `activeTextEditor` is undefined while the webview has focus.

**Webview context retention is a provider option.** `retainContextWhenHidden` belongs
in `registerWebviewViewProvider` options, not in the `contributes.views` entry, where
VS Code ignores it.

**One reusable run terminal.** Each run disposes the previous RefactorSense terminal
and creates a fresh one, so output from an earlier run cannot be mistaken for the
current run's output.

---

## Demo-reliability fixes (second pass, 2026-12-13)

**Run saves a dirty buffer first.** The gate analyses `doc.getText()` (the editor
buffer) while the runner executes the file on disk. When the buffer was dirty those
were different programs, so Run now shows a modal "Save & Run" prompt and saves
before analysing and executing. Unsaved (`untitled`) files are refused. Alternative
considered: analyse the on-disk text instead of the buffer. Rejected because the user
expects findings for what they are typing, not for the previous save.

**Programs run in the file's folder.** The run terminal is created with
`cwd = dirname(file)` and the command uses the file name only. Before this, a Python
demo that writes `grades_clean.txt` created it in the workspace root. Running from
the file's folder matches `cd folder && python app.py`, which is what users expect.

**Background saves update diagnostics only.** A save event for a document that is
not the panel's target is analysed just enough to refresh its Problems markers. It
never posts to the panel, so an auto-save in file B cannot replace the results the
user is reading for file A.

**Busy Run is visible.** While a parse is in flight, a second Run/Open & Run shows
"RefactorSense is already analysing a file". It is no longer silently dropped.
Background saves stay quiet when busy instead of interrupting.

**RS-Q01 ignores else-if chains and resets per body.** An `else if` is represented
as a nested `if_statement`, but it continues the same chain. `else if` therefore adds
no depth. Method, constructor and lambda bodies reset the counter to zero, so a method
inside an anonymous class declared in a loop is not penalised for the loop outside it.

**Generated artefacts are ignored, not shipped.** `.gitignore` now covers
`grades_clean.txt`, `test-output.txt` and `refactorsense-all-files/` (`.vscodeignore`
already excluded them from the VSIX).

---

## Python in scope (after initial POC confirmation)

**Decision:** Python support was added after the initial Java POC was confirmed working in Kiro.
The PRD was updated. 8 Python rules mirror the Java rules where applicable.

**Rule PY-P02 (contains in loop) not implemented:** Python has no List/Set type distinction at the
AST level without type resolution, so the rule cannot be made precise enough. PY-P01 covers the
performance-in-loop category for Python.
