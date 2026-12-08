# RefactorSense — Demo Script
**SE06 | UIT University | Supervisor: Dr. Farrukh Waheed**  
Developer: Shahbaz Rizvi

---

## Setup (before the demo starts)

- Kiro is open with `refactorsense-0.0.5.vsix` installed
- Folder open: `C:\Users\sa182\Desktop\REFACTORSENSE\test\fixtures`
- RefactorSense panel visible (magnifying glass icon in left Activity Bar)
- Output panel open at the bottom, RefactorSense selected in dropdown
- JDK 21 installed and working (`java -version` confirmed)

---

## Scene 1 — Bad code is blocked (RS demonstrates the Wrapper interface)

**Say:** "This is bad.java — it has 9 code problems. Watch what happens when I try to run it."

1. Click `bad.java` in the Explorer
2. Press **Ctrl+Shift+R**

**What happens:**
- Panel shows: **✗ Blocked — 0 of 10 passed (need 2)**
- Failed rules listed: RS-P01, RS-P02, RS-P03, RS-Q01, RS-Q03, RS-Q05, RS-Q06, RS-Q07 (and more)
- No terminal opens — the code never runs

**Say:** "RefactorSense blocked execution. 0 of 10 rules passed. The program never ran."

---

## Scene 2 — Click to jump to a problem

**Say:** "Every failure is clickable. Watch."

1. In the panel, click any failed rule finding (e.g. RS-P01)
2. The editor cursor jumps to that exact line

**Say:** "It takes you straight to the problem line."

---

## Scene 3 — Medium code runs (mixed result)

**Say:** "This is medium.java — not perfect, but good enough to run."

1. Click `medium.java`
2. Press **Ctrl+Shift+R**

**What happens:**
- Panel shows: **✓ Allowed — 6 of 10 passed**
- Some failures listed (RS-P01, RS-Q03, RS-Q05)
- A terminal opens and the Java program executes

**Say:** "6 of 10 rules passed. The gate allowed execution. The program ran in the terminal."

---

## Scene 4 — Clean code passes everything

**Say:** "This is good.java — written correctly."

1. Click `good.java`
2. Press **Ctrl+Shift+R**

**What happens:**
- Panel shows: **✓ Allowed — 10 of 10 passed**
- All rules green
- Terminal opens and runs

**Say:** "All 10 rules pass. Clean code runs immediately."

---

## Scene 5 — Customization interface

**Say:** "The minimum pass threshold is configurable. I'll raise it to 7."

1. Press **Ctrl+,** (Settings)
2. Search `refactorsense`
3. Change **Min Pass Count** from `2` to `7`
4. Click `medium.java`, press **Ctrl+Shift+R**

**What happens:**
- Panel shows: **✗ Blocked — 6 of 10 passed (need 7)**
- Same code that ran before is now blocked

**Say:** "Same code, stricter threshold — now blocked. Settings apply instantly, no reload needed."

5. Change **Min Pass Count** back to `2`

---

## Scene 6 — Debugging interface

**Say:** "Every decision is logged in the Output channel."

1. Click the **Output** tab at the bottom
2. Select **RefactorSense** from the dropdown

**What the log shows:**
```
── RefactorSense: Run ──
[RefactorSense] File: ...medium.java
[RefactorSense] Syntax: OK
── Rule results ──
[RefactorSense] RS-P01 [No string concatenation in a loop]: FAILED (1 finding)
[RefactorSense]   → line 18: String concatenation inside a loop
[RefactorSense] RS-P02 [No contains() on a list inside a loop]: PASSED
...
── Gate decision ──
[RefactorSense] 6 of 10 passed — minimum is 2
[RefactorSense] Gate: ALLOWED
```

**Say:** "This is the debugging interface — every rule decision logged with line numbers."

---

## The 3 rubric interfaces — summary

| Interface | Where it is | What to show |
|-----------|-------------|-------------|
| **Wrapper** | Ctrl+Shift+R or ▶ button | bad.java blocked, good.java runs |
| **Customization** | Ctrl+, → refactorsense settings | change minPassCount live |
| **Debugging** | Output → RefactorSense | rule-by-rule log |

---

## The 10 rules — quick reference

| ID | Fails when |
|----|-----------|
| RS-P01 | String `+` or `+=` inside a loop |
| RS-P02 | `.contains()` called inside a loop |
| RS-P03 | Wrapper type (`Integer`, `Long`) updated inside a loop |
| RS-Q01 | Nesting depth exceeds 3 |
| RS-Q02 | Method body exceeds 30 lines |
| RS-Q03 | Catch block is empty |
| RS-Q04 | Imported class is never used |
| RS-Q05 | Numeric literal that is not 0, 1 or -1 |
| RS-Q06 | Method has more than 4 parameters |
| RS-Q07 | Cyclomatic complexity exceeds 10 |
