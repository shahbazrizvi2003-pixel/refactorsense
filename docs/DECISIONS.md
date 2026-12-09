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

## Python in scope (after initial POC confirmation)

**Decision:** Python support was added after the initial Java POC was confirmed working in Kiro.
The PRD was updated. 8 Python rules mirror the Java rules where applicable.

**Rule PY-P02 (contains in loop) not implemented:** Python has no List/Set type distinction at the
AST level without type resolution, so the rule cannot be made precise enough. PY-P01 covers the
performance-in-loop category for Python.
