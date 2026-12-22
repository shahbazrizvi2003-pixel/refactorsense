# E-commerce Fixture Catalogue Notice

- `requirements.json` is saved via the production `saveRequirements()` repository from `samples/requirements/ecommerce.json` (parsed via `parseRequirements(..., 'json')`).
- `cases.json` is an **explicitly identified fixture case catalogue** saved via `saveCases()` with real SHA-256 requirements fingerprinting and `validateCasesWithCoverage()`. It is NOT live Ollama-generated output.
- Source files in this directory (`*-good.java`, `*-bad.java`) are unchanged E-commerce test fixtures.
