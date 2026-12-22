# Phase 06.4 Live Verification Guide — Library Management System

**Scope**: Strictly within original POC scope (requirement import, fresh local Ollama case generation, static `PASSED`/`FAILED`/`UNVERIFIED` evidence, execution gate, workspace isolation, automatic context retrieval). No refactoring suggestions, auto-correction, version bump, VSIX repackage, or Git commit.

---

## 1. Clean Workspace State

- Requirements source: [library.md](../samples/requirements/library.md) and [library.json](../samples/requirements/library.json) (verified identical SHA-256 fingerprint: `9c075e3e59d3b39415b85052a9652cfc4cac1ed6dca6faff68b1fe724b8785d9`)
- Clean workspace: `test-workspaces/library-management/`
  - Contains `.refactorsense/requirements.json` (imported via `readRequirements` + `saveRequirements`)
  - Contains `.refactorsense/cases.json` (generated fresh via local Ollama `qwen2.5-coder:7b` using `generateCases` + `saveCases`)
  - Contains **zero** `.java` files, **zero** `.py` files, and **zero** hand-written/predefined test cases.

---

## 2. Pre-Flight Warning (Extension Build)

> **Important**: `refactorsense-2.1.7.vsix` contains an older `extension/dist/extension.js` (316,253 bytes) that does **not** match local `dist/extension.js` (334,201 bytes). Do **not** repackage or bump the version until live verification is complete and approved.

To test the current workspace code without packaging a VSIX:
1. Ensure Ollama is running locally at `http://127.0.0.1:11434` with `qwen2.5-coder:7b`.
2. Open `c:\Users\sa182\Desktop\RefactorSense_Main` in VS Code and press `F5` (Extension Development Host) — **or** verify the build stamp in the `RefactorSense` output channel (`Activated build ...`).
3. In the Extension Development Host window, open folder:
   `c:\Users\sa182\Desktop\RefactorSense_Main\test-workspaces\library-management`
4. Confirm the RefactorSense sidebar shows:
   - **Project Requirements**: `20 requirements`
   - **Ollama Connection**: `✓ Connected to Ollama`
   - **Total Generated**: `20` | **Unverified**: `20`
   - **Requirement Coverage**: `100% coverage` (`20 of 20 requirements represented; 8 AI-classified supported`)

---

## 3. Verifying Live `PASSED`, `FAILED`, and `UNVERIFIED` Feedback Without Saving or Executing

### Important Coordinator Constraint (`Untitled` vs. Workspace-Scoped Buffer)
`src/monitoring/coordinator.ts` enforces workspace isolation with:
```ts
const folder = vscode.workspace.workspaceFolders?.find(f => f.uri.fsPath === workspaceRoot);
if (!folder || !doc.fileName.startsWith(workspaceRoot + require('node:path').sep)) {
  throw new Error('Outside workspace');
}
```
Because of this check:
- An **Untitled** editor (`Untitled-1`) does **not** start with `<workspaceRoot>\` and will be rejected with `Outside workspace` (confirming isolation, not live validation).
- To test **live 500ms debounced validation without saving or executing**:
  1. Create an **empty** placeholder file inside the workspace (e.g., `MemberRegistration.java` or `member_registration.py`, or `FineAssessment.java` / `fine_assessment.py`) — do **not** put implementation code on disk.
  2. Open it in the Extension Development Host editor.
  3. Paste the test snippet into the editor buffer. **Do NOT press `Ctrl+S` (leave the dirty dot `•` unsaved) and do NOT click `Run Current File`.**
  4. Wait ~600 ms for the `onDidChangeTextDocument` 500 ms debounce to update the RefactorSense sidebar.
  5. When finished, close the editor tab **without saving** (`Don't Save`) and remove the empty placeholder file so the workspace stays clean.

> Note: `onDidChangeTextDocument` reads `doc.getText()` from memory and never invokes `runJavaFile` or `runPythonFile`. Execution only occurs when the user explicitly triggers `RefactorSense: Run` on a saved, non-dirty file that passes the gate.

---

### 3A. Java — `MemberRegistration` (`MOD-02`)

**Step 1 — Observe `FAILED` + `PASSED` + `UNVERIFIED` (Gate Blocked):**
Paste without saving:
```java
public class MemberRegistration {
  public void register(String memberId, int age) {
    if (memberId != null) throw new IllegalArgumentException("inverted");
    if (age < 5) throw new IllegalArgumentException("underage");
  }
}
```
**Expected sidebar feedback** (against current generated `.refactorsense/cases.json`):
- Module: `MOD-02` (`4 cases`)
- Counts: `Passed: 1 | Failed: 1 | Unverified: 2`
- `CASE-4` (`LIB-06`): `FAILED` @ line 3 — `entry guard rejects the required condition`
- `CASE-5` (`LIB-07`): `PASSED` @ line 4 — `entry guard matches candidate condition`
- `CASE-6` (`LIB-08`): `UNVERIFIED` — `static evidence not established`
- `CASE-15` (`LIB-05`): `UNVERIFIED` — `static evidence not established`
- Gate: `Gate Blocked` — `Only 1 of 4 validations passed (need 2)`

**Step 2 — Flip `!=` to `==` without saving to observe `PASSED` + `PASSED` + `UNVERIFIED` (Gate Allowed):**
```java
public class MemberRegistration {
  public void register(String memberId, int age) {
    if (memberId == null) throw new IllegalArgumentException("null member");
    if (age < 5) throw new IllegalArgumentException("underage");
  }
}
```
**Expected sidebar feedback:**
- Counts: `Passed: 2 | Failed: 0 | Unverified: 2`
- `CASE-4`: `PASSED` @ line 3
- `CASE-5`: `PASSED` @ line 4
- `CASE-6`, `CASE-15`: `UNVERIFIED`
- Gate: `Gate Allowed` — `2 validations passed` (do **not** click `Run Current File`).

---

### 3B. Python — `MemberRegistration` (`MOD-02`)

**Step 1 — Observe `FAILED` + `PASSED` + `UNVERIFIED` (Gate Blocked):**
Paste without saving:
```python
class MemberRegistration:
    def register(self, memberId, age):
        if memberId is not None:
            raise ValueError('inverted')
        if age < 5:
            raise ValueError('underage')
```
**Expected sidebar feedback:**
- Module: `MOD-02` (`4 cases`)
- Counts: `Passed: 1 | Failed: 1 | Unverified: 2`
- `CASE-4`: `FAILED` @ line 3 — `entry guard rejects the required condition`
- `CASE-5`: `PASSED` @ line 5 — `entry guard matches candidate condition`
- `CASE-6`, `CASE-15`: `UNVERIFIED`
- Gate: `Gate Blocked`

**Step 2 — Change `is not None` to `is None` without saving (Gate Allowed):**
```python
class MemberRegistration:
    def register(self, memberId, age):
        if memberId is None:
            raise ValueError('null member')
        if age < 5:
            raise ValueError('underage')
```
**Expected sidebar feedback:**
- Counts: `Passed: 2 | Failed: 0 | Unverified: 2`
- `CASE-4`: `PASSED` @ line 3
- `CASE-5`: `PASSED` @ line 5
- `CASE-6`, `CASE-15`: `UNVERIFIED`
- Gate: `Gate Allowed` (do **not** click `Run Current File`).

---

### 3C. Java & Python — `FineAssessment` (`MOD-05`)

**Java (mixed `FAILED` + `PASSED` + `UNVERIFIED`, then `PASSED` + `PASSED` + `UNVERIFIED`):**
```java
public class FineAssessment {
  public void payFine(double fineAmount, double paymentAmount, double outstandingBalance) {
    if (fineAmount >= 0) throw new IllegalArgumentException("inverted");
    if (paymentAmount > outstandingBalance) throw new IllegalArgumentException("overpay");
  }
}
```
- Expected: `CASE-12 FAILED` @ line 3, `CASE-13 PASSED` @ line 4, `CASE-19 UNVERIFIED`, `CASE-20 UNVERIFIED` → **Gate Blocked** (`1/4`).
- Change `fineAmount >= 0` to `fineAmount < 0` → `CASE-12 PASSED`, `CASE-13 PASSED`, `CASE-19 UNVERIFIED`, `CASE-20 UNVERIFIED` → **Gate Allowed** (`2/4`).

**Python (mixed `FAILED` + `PASSED` + `UNVERIFIED`, then `PASSED` + `PASSED` + `UNVERIFIED`):**
```python
class FineAssessment:
    def pay_fine(self, fineAmount, paymentAmount, outstandingBalance):
        if fineAmount >= 0:
            raise ValueError('inverted')
        if paymentAmount > outstandingBalance:
            raise ValueError('overpay')
```
- Expected: `CASE-12 FAILED` @ line 3, `CASE-13 PASSED` @ line 5, `CASE-19 UNVERIFIED`, `CASE-20 UNVERIFIED` → **Gate Blocked** (`1/4`).
- Change `fineAmount >= 0` to `fineAmount < 0` → `CASE-12 PASSED`, `CASE-13 PASSED`, `CASE-19 UNVERIFIED`, `CASE-20 UNVERIFIED` → **Gate Allowed** (`2/4`).

---

### 3D. Sidebar Filter & Ambiguity Checks (Live)

1. Use the `Filter cases` dropdown (`All`, `Passed`, `Failed`, `Unverified`) while in Step 1 (`1/1/2`) to confirm each filter shows only matching cases.
2. Temporarily replace the buffer with `class BookCatalog {} class FineAssessment {}` (Java) or `class BookReservation: pass` (Python) without saving:
   - Expected: module displays `Unknown (Ambiguous)`, `0 cases`, **Gate Blocked**.
3. Temporarily introduce a syntax error (e.g., remove a closing `}` in Java or `:` in Python):
   - Expected: `0 cases`, **Gate Blocked** (syntax errors always block).
4. Close the tab **without saving** and delete the empty placeholder file(s).
5. Confirm via `Test` / `Output -> RefactorSense` that the coordinator logged `document-edit` triggers and never executed `java` or `python`.

---

### 3E. Re-testing Fresh Generation via the UI (Optional)

If you also want to verify the **UI button** flow end-to-end:
1. Back up or delete `test-workspaces/library-management/.refactorsense/cases.json`.
2. Click `Generate Cases` in the RefactorSense sidebar (uses `qwen2.5-coder:7b` locally; takes ~2–3 minutes for 20 requirements).
3. Click `View Cases` to inspect requirement traceability (`requirementId`, `moduleId`, `condition`, `expectedEvidence`, `validationType`, `supportedValidation`).
4. Note: LLM output is slightly nondeterministic across runs; re-check exact case IDs (`CASE-1`..`CASE-N`) before running Sections 3A–3C.

---

## 4. Updated Stabilization Notes (After Phase 06.4 Fixes)

- **Regenerated Library cases (`8` supported, `12` unsupported)**: In the regenerated `.refactorsense/cases.json`, `BookCatalog` (`CASE-1` `LIB-02`, `CASE-2` `LIB-03`) and `MemberRegistration` (`CASE-4` `LIB-06`, `CASE-5` `LIB-07`) each have 2 supported guards (enabling `Gate Allowed` when both pass, and `PASSED`/`FAILED`/`UNVERIFIED` when one is inverted). In `FineAssessment`, `CASE-13` (`LIB-18`) is supported while `CASE-14` (`LIB-19`), `CASE-19` (`LIB-17`), and `CASE-20` (`LIB-20`) are `UNVERIFIED`.
- **Java guard sequencing fixed**: `BookCatalog` with `if (isbn == null || isbn.isEmpty()) throw ...` followed by `if (copyCount <= 0) throw ...` now evaluates both `CASE-1` and `CASE-2` as `PASSED`.
- **Threshold & workspace isolation fixed**: `refactorsense.minPassCount` (floor `2`) is honored across `service.ts`, `sidebar-data.ts`, `coordinator.ts`, and `extension.ts`; `analysisState` is scoped per coordinator instance with case-insensitive Windows drive-letter prefix matching.
