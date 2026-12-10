# RefactorSense — Demo Script
Developer: Shahbaz Rizvi

---

## Setup (before the demo starts)

- Kiro is open with `refactorsense-1.0.1.vsix` installed
- Folder open: `samples/` inside the REFACTORSENSE project
- RefactorSense panel visible (magnifying glass icon in left Activity Bar)
- Output panel open at the bottom, RefactorSense selected in dropdown
- JDK 21 installed (`java -version` confirmed)
- Python 3 installed (`python --version` confirmed)

---

## Scene 1 — Bad Java code is blocked (Wrapper interface)

**Say:** "This is bad.java — it has 10 code quality problems. Watch what happens."

1. Open `samples/java/bad.java`
2. Press **Ctrl+Shift+R**

**What happens:**
- Panel shows: **✗ Blocked — 0 of 10 passed (need 2)**
- Failed rules listed with line numbers
- No terminal opens — the code never runs

**Say:** "RefactorSense blocked execution. 0 of 10 rules passed. The program never ran."

---

## Scene 2 — Click to jump to a problem

**Say:** "Every failure is clickable."

1. In the panel, click any failed rule (e.g. RS-P01)
2. The editor cursor jumps to that exact line

---

## Scene 3 — Medium Java code runs (mixed result)

**Say:** "This is medium.java — not perfect, but good enough to run."

1. Open `samples/java/medium.java`
2. Press **Ctrl+Shift+R**

**What happens:**
- Panel shows: **✓ Allowed — 6 of 10 passed**
- Some failures listed (RS-P01, RS-Q03, RS-Q05)
- A terminal opens and the Java program executes

**Say:** "6 of 10 rules passed. The gate allowed execution."

---

## Scene 4 — Clean Java code passes everything

**Say:** "This is good.java — written correctly."

1. Open `samples/java/good.java`
2. Press **Ctrl+Shift+R**

**What happens:**
- Panel shows: **✓ Allowed — 10 of 10 passed**
- All rules green, terminal opens

**Say:** "All 10 rules pass. Clean code runs immediately."

---

## Scene 5 — Python works too

**Say:** "RefactorSense also supports Python — same gate, 8 rules."

1. Open `samples/python/bad.py`
2. Press **Ctrl+Shift+R**

**What happens:**
- Panel shows 🐍 Python badge: **✗ Blocked — 0 of 8 passed**

3. Open `samples/python/medium.py` → **✓ Allowed — 5 of 8 passed**, terminal runs
4. Open `samples/python/good.py` → **✓ Allowed — 8 of 8 passed**

---

## Scene 6 — Syntax error is blocked

**Say:** "Even a syntax error is caught before the code runs."

1. Open `test/fixtures/syntax-error.java` → panel shows **✗ Blocked — Syntax Error at line 3**
2. Open `test/fixtures/py-syntax-unclosed-bracket.py` → same for Python

---

## Scene 7 — Customization interface

**Say:** "The minimum pass threshold is configurable."

1. Press **Ctrl+,** → search `refactorsense`
2. Change **Min Pass Count** from `2` to `7`
3. Open `samples/java/medium.java`, press **Ctrl+Shift+R**
4. Panel shows: **✗ Blocked — 6 of 10 (need 7)**

**Say:** "Same code, stricter threshold — blocked. No reload needed."

5. Change **Min Pass Count** back to `2`

---

## Scene 8 — Debugging interface

**Say:** "Every rule decision is logged."

1. Output tab → **RefactorSense** dropdown

**What the log shows:**
```
── RefactorSense: Run ──
File: ...medium.java  (java)
Syntax: OK
── Rule results ──
RS-P01: FAILED (1 finding)
  → line 18: String concatenation inside a loop
RS-P02: PASSED
...
── Gate decision ──
6 of 10 passed — minimum is 2
Gate: ALLOWED
```

---

## The 3 rubric interfaces

| Interface | Where | What to show |
|-----------|-------|-------------|
| **Wrapper** | Ctrl+Shift+R or ▶ | bad.java blocked, good.java runs |
| **Customization** | Ctrl+, → refactorsense | change minPassCount live |
| **Debugging** | Output → RefactorSense | rule-by-rule log |

---

## Java rules (10)

| ID | Fails when |
|----|-----------|
| RS-P01 | String `+`/`+=` inside a loop |
| RS-P02 | `.contains()` on a List inside a loop |
| RS-P03 | Wrapper type (`Integer`, `Long`, `Double`) updated inside a loop |
| RS-Q01 | Nesting depth exceeds 3 |
| RS-Q02 | Method body exceeds 30 lines |
| RS-Q03 | Catch block is empty |
| RS-Q04 | Imported name is never used |
| RS-Q05 | Numeric literal that is not 0, 1 or -1 (outside a constant) |
| RS-Q06 | Method has more than 4 parameters |
| RS-Q07 | Cyclomatic complexity exceeds 10 |

## Python rules (8)

| ID | Fails when |
|----|-----------|
| PY-P01 | String `+`/`+=` inside a loop |
| PY-Q01 | Nesting depth exceeds 3 |
| PY-Q02 | Function body exceeds 30 lines |
| PY-Q03 | Bare `except:` clause |
| PY-Q04 | Imported name is never used |
| PY-Q05 | Numeric literal that is not 0, 1 or -1 (outside a constant) |
| PY-Q06 | Function has more than 4 parameters |
| PY-Q07 | Cyclomatic complexity exceeds 10 |

---

## Backup plan

- If `java` is missing: show the panel result only, explain the run step separately.
- If `python` is missing: show Python panel result only, show the launcher error message.
