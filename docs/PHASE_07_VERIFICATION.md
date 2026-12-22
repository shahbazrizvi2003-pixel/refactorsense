# RefactorSense — Phase 07 POC repair and verification
**Date:** 22 December 2026  
**Input:** Latest uploaded RefactorSense_Main.zip  
**Version:** 2.1.7 (unchanged)  
**Delivery:** Clean source archive, not a new VSIX

## Scope and decisions

The existing proof of concept is preserved: structured requirements → local AI
candidate generation from requirements only → live Java/Python static evidence
analysis → PASSED / FAILED / UNVERIFIED → RefactorSense execution gate. The gate
minimum remains two distinct PASSED cases. No source code execution is used to
classify cases. Unproven or unsupported cases still remain UNVERIFIED; the engine
does not force all unknown cases to fail. No domain-specific requirement IDs were
hardcoded into the new guard recognizer. Existing user requirements and fixture
catalogues were not rewritten to make tests pass.

## Repairs

| Manual testing issue | Change |
|---|---|
| Python membership guards reported as unknown or incorrectly passed | Added exact, polarity-aware membership evidence for Java/Python, including inverse guards, receiver/key ownership, duplicate prevention and required presence. |
| Python null/blank guards did not match AI's Java-style shared notation | Added bounded normalization with a unique source parameter owner, ordered null and blank checks, combined and split guards. |
| Java compound ranges stayed unverified | Added bounded range matching for direct compound/separate rejecting guards. Reversed or incorrect full-range endpoints can fail. |
| Incorrect scalar limit stayed unverified | Recognizes numeric boundary mismatch; e.g., a required capacity of 50 and a conflicting 30 or 60 guard. |
| Python variable-to-variable comparisons stayed unverified or incorrectly passed | Recognizes exact operands and comparison polarity, including reversed operand ordering. |
| Whole-number and whitespace distinctions were too weak | Require supported type evidence for whole numbers and distinguish empty-only checks from nonblank requirements. |
| Inventory had 23/24 represented requirements | Generation now uses batches of six by default with real Ollama, retries missing requirement IDs and semantic errors, validates module association and inclusive ranges, and exposes any missing IDs. It never fabricates cases for missing requirements. |
| Project count showed every stored candidate as unverified | Sidebar separates AI-classified supported requirements from live current-file statuses and makes represented coverage explicit. |
| Generate/Regenerate could conflict or restore into the wrong workspace | Both commands share one lock and confirmation; source workspace is kept fixed, requirements hash checked again before save, previous catalogue left intact on generation failure. |
| F5/build and stale version confusion | Added extension development-host launch and build tasks. Existing build-ID/freshness checks remain. README clarifies build versus install. |
| CLI sometimes lost its last output lines when tested via a pipe | Changed CLI exit behavior to flush output naturally and exercised actual CLI entry. |

## Changes to tests

- Added 32 targeted guard/negative/ambiguity regression tests in
  `test/validation/phase07-repair.test.ts`.
- Added 6 generation regressions in `test/ai/phase07-generation.test.ts`.
- Replaced four existing placeholder AI command assertions with real mocked
  command behavior tests.
- Corrected one old membership regression expectation: a guard rejecting
  present membership correctly satisfies a requirement for absent membership.
- Updated the Hospital Python intentionally incorrect smoke fixture expectation
  from 3 to 4 established failures because the reversed age interval is now
  detected. The fixture itself was not changed.
- Kept the existing skipped live integration case skipped. No new tests were skipped.

## Verification environment

Linux sandbox, Node.js 24.24.0. Dependency versions from the supplied node_modules
were retained; matching Linux-native Rollup/esbuild binary packages were used
instead of the Windows binaries in the upload. No dependency upgrade, package
version bump or Git commit. Full suite executed with controlled worker count and
a 30-second per-test timeout to avoid sandbox CPU contention.

## Final verification results

| Check | Result |
|---|---|
| TypeScript typecheck | PASS, exit 0 |
| Extension bundle build | PASS, exit 0 |
| Full Vitest suite | 50 test files passed, 1 skipped; 453 tests passed, 1 existing skipped, 0 failed |
| Added test count | 38 additional tests (previous reported baseline: 415 passed) |
| Static CLI parsing | 4/4 |
| Static CLI gate checks | 6/6 |
| Cross-domain smoke scenarios | 19/19 |
| Smoke findings | 33 PASSED, 15 FAILED, 59 UNVERIFIED, 107 total |

The failed findings in the smoke scenario outputs are intentional detections of
incorrect sample code, not failed automated tests.

Commands run:
```text
node node_modules/typescript/bin/tsc --noEmit
node esbuild.config.js
node node_modules/vitest/vitest.mjs run --maxWorkers=2 --minWorkers=1 --testTimeout=30000
node --import tsx src/cli/smoke-test.ts
```

## What still needs local confirmation

- Fresh real Ollama generation and elapsed time on the user's RX 580. Mock
  transport tests prove retry/batching mechanics, not model output quality or a
  100% coverage guarantee. Regenerate the inventory cases and confirm INV-08
  is represented or explicitly listed as missing.
- Windows/Kiro running build and visual presentation. The source package is not
  installed on the user's computer. No new VSIX was packaged or package verifier
  run against a fresh VSIX, per the earlier packaging hold.
- Exact final hospital/inventory clean-testing workspace files in Kiro were not
  included with the latest source ZIP. Automated tests use the preserved fixtures
  and targeted reproductions of the reported guard problems, not a claimed
  replay of every manual screenshot.
- General arithmetic, boolean-return classification, stateful behavior, complex
  aliases/collections, persistence, interprocedural logic and ambiguous ownership
  remain intentionally conservative. No attempt was made to force these all green.
- Real application execution still needs valid Java/Python tooling and an
  appropriate application entry point. A gate ALLOWED status only means the
  configured minimum passed-case threshold is met.
- No dependency vulnerability remediation was undertaken. An older archived
  report records audit warnings; dependency audit was not rerun here.

## Install/build handoff

Keep the old folder and installed extension until you have tested this new source.
Unzip into a separate folder (RefactorSense_Main_Phase07), open that folder in Kiro
and run in PowerShell:

```powershell
npm ci
npm run typecheck
npm test
npm run build
```

If tests are slow on the target computer, use:
```powershell
npm test -- --maxWorkers=2 --minWorkers=1 --testTimeout=30000
```

Use the included F5 launch configuration to test a development build. For a normal
installed Kiro extension, when ready to package, run:
```powershell
npm run package
kiro --install-extension .\refactorsense-2.1.7.vsix --force
```

Reload Kiro and verify the build ID in the sidebar versus the new bundle's
activation log. Open Hospital and Inventory as separate workspaces and test the
correct/inverted conditions in Java and Python with the same requirements for each
domain. Keep library-management manual testing deferred until needed.

## Archive contents

Source, test fixtures and new regressions, requirements samples, WASM parser
assets, package.json and lockfile, build scripts, launch settings, and docs.
Old loose Phase 06/07.1 reports moved into docs/history/phase-reports without
deleting their content. Excluded generated dist, node_modules, .git, old VSIX
and transient caches to avoid shipping stale installations or machine-specific
dependencies. Your original ZIP was not modified.
