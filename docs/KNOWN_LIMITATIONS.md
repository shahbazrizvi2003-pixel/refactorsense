# Known limitations

For the Milestone report. RefactorSense uses heuristics on a syntax tree. It does not compile or run the code.

## General
- **Single-file analysis.** Nothing outside the open file is read.
- **No type resolution beyond declarations in the same file.** Types that come from other files, inheritance, or generics inference are unknown.
- **Unknown means not flagged.** Every heuristic prefers a false negative over a false positive.

## Rule-specific
| Rule | Limitation (possible false negatives) |
|---|---|
| RS-P01 / PY-P01 | Only flags variables known to be Strings in the same method/function. A String returned from another file is not recognised. |
| RS-P02 | Only flags receivers declared in the file as List, ArrayList, LinkedList or Vector. Fields from other classes, `var`, and method-call results are not flagged. |
| RS-P03 | Only Integer, Long and Double declared in the same method. |
| RS-Q03 / PY-Q03 | `except Exception: pass` is not flagged. |
| RS-Q04 / PY-Q04 | Name-based matching on identifiers in code. A name that appears only inside a string, comment or Javadoc `{@link ...}` does not count as used, so the import can be reported unused. |
| RS-Q05 / PY-Q05 | Fixed list of allowed literals. Decisions on case labels and ALL_CAPS are documented in DECISIONS.md. |
| RS-Q07 / PY-Q07 | Approximation of cyclomatic complexity, not an exact graph count. |
