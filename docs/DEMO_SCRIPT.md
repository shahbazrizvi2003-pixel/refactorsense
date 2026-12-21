# Demo Script: RefactorSense v2.1.7 Walkthrough

**Time**: ~15 minutes  
**Audience**: Developers, stakeholders  
**Goal**: Show requirement-driven validation, case generation, and gate behavior

---

## Prerequisites

1. **Ollama running locally**
   ```bash
   ollama pull qwen2.5-coder:7b
   ollama serve  # Leave running in background
   ```
   Verify: `curl http://localhost:11434/api/tags` returns qwen2.5-coder:7b

2. **RefactorSense extension installed**
   - From VSIX or development build
   - VS Code 1.85+

3. **Sample workspace**
   - Use this repo as the workspace, or create a new one with samples/

---

## Part 1: Setup (3 minutes)

### Step 1a: Import Requirements

1. Open VS Code in the RefactorSense repo
2. Command palette: `RefactorSense: Import Requirements`
3. Select `samples/requirements/hospital.json`
4. Result: `.refactorsense/requirements.json` created with 12 requirements, 4 modules
   ```
   ✅ Success message in output
   Requirements fingerprint: d77cc0cd27aa5c42c16...
   ```

**Narration**: "We're importing Hospital Management requirements. These define what valid patient admission, appointment booking, discharge, and billing look like. Each requirement links to a module and has a unique ID."

### Step 1b: Review Requirements

1. Open `.refactorsense/requirements.json`
2. Show structure:
   - `name`, `description`
   - `modules`: MOD-01 (Admission), MOD-02 (Appointment), MOD-03 (Discharge), MOD-04 (Billing)
   - `requirements`: 24 total (6 per module)
3. Scroll through 2-3 requirements:
   ```json
   {
     "id": "REQ-02",
     "moduleId": "MOD-01",
     "kind": "businessRule",
     "text": "Maximum capacity is 50 beds"
   }
   ```

**Narration**: "Each requirement is tagged with a module and kind (business rule, precondition, etc.). The AI will generate test cases from these."

---

## Part 2: AI Case Generation (4 minutes)

### Step 2a: Generate Test Cases

1. Command palette: `RefactorSense: Generate Test Cases`
2. Wait 30-60 seconds (Ollama processes each requirement)
3. Result: `.refactorsense/cases.json` created with 24 cases
   ```
   ✅ Success: Generated 24 test cases
   Fingerprint: d77cc0cd27aa5c42c16... (matches requirements)
   ```

**Narration**: "The AI is generating test cases. For each requirement, it's creating a candidate guard condition that validators should look for. For example, 'Maximum capacity is 50 beds' becomes 'currentAdmissions < 50'."

### Step 2b: Review Generated Cases

1. Open `.refactorsense/cases.json`
2. Show a few cases:
   ```json
   {
     "id": "CASE-01",
     "requirementId": "REQ-01",
     "moduleId": "MOD-01",
     "title": "Reject admission if patient identifier is missing",
     "condition": "patientId != null && !patientId.trim().isEmpty()",
     "validationType": "null_guard",
     "supportedValidation": true
   },
   {
     "id": "CASE-02",
     "requirementId": "REQ-02",
     "moduleId": "MOD-01",
     "title": "Maximum capacity is 50 beds",
     "condition": "currentAdmissions < 50",
     "validationType": "numeric_guard",
     "supportedValidation": true
   }
   ```

**Narration**: "Each case has the guard condition the AI expects to find in the code, the requirement it traces back to, and a flag saying whether our engine supports this pattern. These are live test cases that will validate our code."

---

## Part 3: Live Validation (5 minutes)

### Step 3a: Open Good Code

1. Open `samples/java/HospitalAdmissionSystem.java`
2. File has valid guards:
   ```java
   public void admitPatient(String patientIdentifier, int currentAdmissions) {
     if (currentAdmissions >= 50) {
       throw new IllegalStateException("Hospital is at capacity");
     }
     if (patientIdentifier == null) {
       throw new IllegalArgumentException("Patient identifier is required");
     }
     // ... rest of logic
   }
   ```

3. Command palette: `RefactorSense: Analyse Current File`
4. Watch sidebar update:
   - MOD-01 (Admission):
     - CASE-01 (null check): **PASSED** ✅
     - CASE-02 (capacity < 50): **FAILED** ⚠️ (inverse guard)
     - CASE-03 (age validation): **UNVERIFIED** ❓

**Narration**: "The validator is checking this Java file against Hospital requirements. PASSED means we found and matched the guard. FAILED means we found it but it's inverted. UNVERIFIED means we either couldn't find it or the pattern is too complex. The file has the right idea but the capacity check is inverted."

### Step 3b: Show Mixed Results

1. Command palette: `RefactorSense: View Cases`
2. Sidebar now shows Cases by module
3. Summary: 2 PASSED, 1 FAILED, 3 UNVERIFIED (across visible cases)
4. Scroll through MOD-02, MOD-03 (mostly UNVERIFIED — Java doesn't support all patterns yet)

**Narration**: "Java support is narrower than Python for now. That's why most MOD-02/03/04 cases are unverified. Python has much richer support for state updates and collection logic."

### Step 3c: Check Gate Status

1. Look at status bar: `RefactorSense: Below threshold (1 passed, 2 required)` ⛔
2. Click Run button or command palette `RefactorSense: Run Current File`
3. Result: **Execution blocked** because only 1 distinct PASSED case
   ```
   ❌ Execution blocked: 1 passed < 2 required
   Fix issues and try again.
   ```

**Narration**: "The gate requires at least 2 distinct PASSED cases before allowing execution. We have 1 for this Java file, so it's blocked. If we were validating Python code with hospital discharge logic, we'd have better coverage."

---

## Part 4: Python Example (3 minutes)

### Step 4a: Switch to Python

1. Open `test/fixtures/hospital-python/patient_admission.py`
2. File has Hospital admission logic with guards:
   ```python
   def admit_patient(patient_id, age, occupied_beds):
       if patient_id is None or not patient_id.strip():
           raise ValueError("Patient ID required")
       if age < 0 or age > 120:
           raise ValueError("Age out of range")
       if occupied_beds >= 50:
           raise ValueError("Hospital full")
       # ... admission logic
   ```

3. Command palette: `RefactorSense: Analyse Current File`
4. Watch sidebar update:
   - MOD-01 (Admission):
     - CASE-01 (null/blank): **PASSED** ✅
     - CASE-02 (age range): **PASSED** ✅
     - CASE-03 (capacity): **PASSED** ✅
     - Distinct PASSED: 3 ≥ 2 → Run allowed ✅

**Narration**: "Python has much better coverage. We found three distinct entry guards that match the requirements. The gate passes, so this code can run."

### Step 4b: Show Run Gate Pass

1. Click Run button or command palette `RefactorSense: Run Current File`
2. Result: **Execution allowed** ✅
   ```
   ✅ 3 distinct PASSED cases ≥ 2 required
   Running patient_admission.py...
   ```
3. Terminal shows Python output (if script has logic, may print results)

**Narration**: "With 3 PASSED cases, the gate opens and the script can run. This shows that Python code with clear entry guards passes validation, while Java with partial guards or inverted logic doesn't."

---

## Part 5: Break-It Demo (2 minutes, Optional)

### Step 5: Introduce a Bug

1. Edit `patient_admission.py`: comment out one guard
   ```python
   # if patient_id is None or not patient_id.strip():
   #     raise ValueError("Patient ID required")
   ```
2. Command palette: `RefactorSense: Analyse Current File`
3. Watch sidebar: CASE-01 now UNVERIFIED ❓ (guard not found)
4. Distinct PASSED: 2 (only CASE-02 and CASE-03)
   - Gate still passes (2 ≥ 2), but we lost coverage
   - Hover on CASE-01 → "Entry guard not found"
5. Try to Run: **Still allowed** ✅ (but less safe)
6. Undo the change and re-analyze

**Narration**: "If we remove a guard, the validator detects it and marks that case as unverified. The gate still passes because we have 2 others, but we've lost coverage on that specific requirement. This shows the tradeoff: the gate is a safety net, not a perfect seal."

---

## Part 6: Wrap-Up (1 minute)

### Summary

- **Import**: Load requirements from JSON
- **Generate**: Use local Ollama to create AI-generated test cases
- **Validate**: Static analysis checks code against cases (PASSED/FAILED/UNVERIFIED)
- **Gate**: Require minimum 2 distinct PASSED cases before allowing Run
- **Python-first**: Better coverage; Java is growing (Phase 06)
- **Conservative**: Only PASSED on clear evidence; default to UNVERIFIED when unsure

### Key Takeaways

1. **Requirement traceability**: Every validation connects to a business requirement
2. **No cloud**: Everything runs locally (Ollama, extension, analysis)
3. **Static validation**: No code execution during analysis; safe to validate unsaved changes
4. **Extensible**: Can add new domains (e.g., e-commerce, auth) with custom requirements
5. **Phase 06 roadmap**: Expand Java patterns, add new domains, richer diagnostics

---

## Cleanup

1. Undo any edits to fixtures
2. Leave `.refactorsense/` files in place (part of workspace config)
3. Demo repo can be re-run with same results (Ollama may generate slightly different cases, but structure is the same)

---

## Talking Points

- **Why requirement-driven?** Aligns validation with business logic, not generic rules.
- **Why local Ollama?** Privacy, offline capability, control. No cloud dependency.
- **Why static only?** Safe to analyze unsaved code; instant feedback.
- **Why UNVERIFIED by default?** Conservative: don't guess. Only pass on proven evidence.
- **Why minimum 2 passes?** Single match could be luck; 2+ builds confidence in coverage.
- **What about failures?** Show exact line numbers and evidence; developer fixes code.

---

**Demo Time**: ~15 minutes (can expand or compress depending on audience questions)
