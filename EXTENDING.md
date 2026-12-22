# Extending RefactorSense: Adding New Domains and Requirements

This guide explains how to add new validation domains (Hospital, Inventory, E-commerce, etc.) to RefactorSense without hardcoding project-specific logic.

## Architecture Principles

RefactorSense is designed to be **requirement-driven** with bounded cross-domain validation:

1. **Bounded Domain Generalization**: Tested with Hospital, Inventory, and E-commerce fixtures for supported entry-guard patterns. Full domain independence across arbitrary specifications is not yet proven.
2. **Requirement-Driven**: Cases are generated from requirements (or supplied as explicitly identified fixture catalogues) and validated against source ASTs.
3. **Language Support**: Java and Python are supported via tree-sitter, with broader contract coverage in Python than in Java.
4. **Conservative Ambiguity Handling**: Colliding class/method parameter ownership (e.g., nested classes sharing parameter names) remains `UNVERIFIED`.

## Adding a New Domain

### Step 1: Create Requirements File

Create a new JSON file in `samples/requirements/` directory:

```json
{
  "name": "YourDomain",
  "description": "Description of your domain",
  "problemStatement": "What problem does this domain solve?",
  "actors": [
    { "id": "actor1", "name": "Actor Name", "description": "Actor description" }
  ],
  "modules": [
    { "id": "module1", "name": "Module Name", "description": "Module description" }
  ],
  "requirements": [
    {
      "id": "req1",
      "moduleId": "module1",
      "kind": "userStory",
      "text": "As a user, I want to validate X so that Y"
    },
    {
      "id": "req2",
      "moduleId": "module1",
      "kind": "precondition",
      "text": "Parameter X must be validated before usage"
    }
  ]
}
```

### Valid Requirement Kinds

- `userStory`: User-facing feature requirement
- `useCase`: System behavior specification
- `precondition`: Entry guard requirement (most common for RefactorSense)
- `postcondition`: Exit condition requirement
- `mainFlow`: Primary workflow requirement
- `alternativeFlow`: Optional workflow requirement
- `acceptanceCriterion`: Acceptance test requirement
- `businessRule`: Business constraint requirement
- `constraint`: System constraint
- `nonFunctional`: Performance, security, etc.

### Step 2: Create Implementation Fixtures

Create sample implementations in `test/fixtures/batch-yourdomain/` directory:

```
test/fixtures/batch-yourdomain/
├── Module1-good.java
├── Module1-bad.java
├── Module2-good.java
├── Module2-bad.java
├── Module1-good.py
└── Module1-bad.py
```

**Good implementation** (should pass 2+ test cases):
```java
public class YourClass {
  public void process(String input) {
    if (input == null) {
      throw new IllegalArgumentException("Input cannot be null");
    }
    if (input.trim().isEmpty()) {
      throw new IllegalArgumentException("Input cannot be empty");
    }
    // ... rest of logic
  }
}
```

**Bad implementation** (should fail 1+ test cases):
```java
public class YourClass {
  public void process(String input) {
    // Missing null check - will fail requirement
    String trimmed = input.trim(); // Can throw NPE
    // ... rest of logic
  }
}
```

### Step 3: Create Test Cases

Create a test file in `test/validation/batch-yourdomain.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { evaluateCandidates } from '../../src/validation/evidence';
import { readFileSync } from 'fs';
import { join } from 'path';
import Parser from 'web-tree-sitter';
import JavaLang from 'tree-sitter-java';

describe('YourDomain Batch Tests', () => {
  it('should validate good implementation', async () => {
    const source = readFileSync('test/fixtures/batch-yourdomain/Module1-good.java', 'utf-8');
    const requirements = JSON.parse(
      readFileSync('samples/requirements/yourdomain.json', 'utf-8')
    );

    // Parse and validate
    const findings = evaluateCandidates(cases, root, requirements);

    // Assert: should have passed cases
    const passedCount = findings.filter(f => f.status === 'passed').length;
    expect(passedCount).toBeGreaterThanOrEqual(2);
  });

  it('should catch bad implementation', async () => {
    const source = readFileSync('test/fixtures/batch-yourdomain/Module1-bad.java', 'utf-8');
    const requirements = JSON.parse(
      readFileSync('samples/requirements/yourdomain.json', 'utf-8')
    );

    // Parse and validate
    const findings = evaluateCandidates(cases, root, requirements);

    // Assert: should have failed cases
    const failedCount = findings.filter(f => f.status === 'failed').length;
    expect(failedCount).toBeGreaterThanOrEqual(1);
  });
});
```

## Pattern Registry

RefactorSense uses a **PatternRegistry** for reusable entry-guard patterns (invoked for non-Python ASTs after explicit precondition, rejection-boundary, and Python bounded-guard checks).

### Existing Patterns

Located in `src/validation/patterns.ts`:

1. **null_check**: Matches `identifier == null` or `identifier != null`
2. **numeric_boundary**: Matches `identifier >= threshold` or similar
3. **field_identifier_comparison**: Matches `field >= parameter` comparisons
4. **membership_check**: Matches `collection.contains(item)` or `item in collection`
5. **field_guard**: Matches `this.field >= threshold` patterns

### Adding a New Pattern

```typescript
// In src/validation/patterns.ts

export function evaluateCustomPattern(
  candidate: string,
  fns: Node[],
  base: Finding,
  _req: Requirement
): Finding | undefined {
  // 1. Check if candidate matches your pattern
  const m = /^your_pattern_regex$/.exec(candidate);
  if (!m) return undefined;

  // 2. Find matching function
  const fn = findMatchingFunction(fns, m[1]);
  if (!fn) return undefined;

  // 3. Search for guard in function body
  for (const stmt of children(fn.childForFieldName('body'))) {
    if (stmt.type !== 'if_statement' || stmt.childForFieldName('alternative')) continue;
    
    const cond = stmt.childForFieldName('condition');
    if (cond && /* your validation logic */) {
      return {
        ...base,
        line: stmt.startPosition.row + 1,
        column: stmt.startPosition.column,
        status: 'passed', // or 'failed'
        message: base.message.split(': static evidence')[0] + ': pattern matched'
      };
    }
  }

  return undefined;
}

// Register pattern
export const patternRegistry: Record<string, ValidationPattern> = {
  // ... existing patterns ...
  
  custom_pattern: {
    name: 'custom_pattern',
    languages: ['java', 'python'],
    predicate: (c) => /^your_pattern_regex$/.test(c),
    evaluator: evaluateCustomPattern,
  },
};
```

## Bounded Cross-Domain Validation

Within supported entry-guard patterns, the validation engine avoids domain-specific branching:

### 1. Requirement Mapping

Requirements are matched to cases by `(requirementId, moduleId)` pair. No domain-specific hardcoding.

### 2. Pattern Matching

Patterns match candidate conditions from requirements text. For example:
- Requirement: "Parameter age must be >= 0"
- Candidate generated: `age >= 0`
- Matched by: `numeric_boundary` pattern

### 3. Cross-Domain Gate

The gate logic works uniformly:
- Minimum 2 distinct passed cases required (configurable)
- Works across any number of domains simultaneously
- No domain-specific thresholds

## Testing New Domains

### Run All Tests

```bash
npm test
```

### Run Domain-Specific Tests

```bash
npm test test/validation/batch-yourdomain.test.ts
```

### Run Defect Regression Tests

```bash
npm test test/validation/defect-regression.test.ts
```

Verifies that adding new domains doesn't break existing functionality.

## CLI Smoke Test

The CLI smoke test validates all domains end-to-end:

```bash
npx tsx src/cli/smoke-test.ts
```

This verifies:
- Requirement sample parsing via `parseRequirements`
- Execution gate checks via `runGate` (minimum 2 distinct passes)
- Hospital, Inventory, and E-commerce fixtures in Java and Python (correct, incorrect, partial)
- Exact `PASSED`, `FAILED`, and `UNVERIFIED` classifications from static evidence
- Non-zero exit code on failure

## Best Practices

### For Requirements

1. **Use precondition kind**: Most RefactorSense validations are entry guards
2. **Be specific**: "age must be >= 0" is better than "validate age"
3. **Use quantifiers**: "count must be > 0" enables pattern matching
4. **Avoid vague language**: "ensure X is correct" won't generate good cases

### For Implementations

1. **Guard early**: Put validations at function/method entry
2. **Throw on failure**: Use `throw new IllegalArgumentException()` (Java) or `raise ValueError()` (Python)
3. **Guard parameters**: Validate inputs before using them
4. **Guard fields**: Instance fields can be validated in constructors/setters

### For Tests

1. **Cover both paths**: Test good (passing) and bad (failing) implementations
2. **Use realistic scenarios**: Don't just test for syntax correctness
3. **Test multiple domains**: Ensure cross-domain independence
4. **Verify gate logic**: Confirm minimum 2 passes for execution gate

## Troubleshooting

### Cases Not Generated

1. Check that requirement `kind` is a valid kind (see Valid Requirement Kinds above)
2. Ensure requirement text is specific and actionable
3. Verify requirements file is valid JSON
4. Run typecheck: `npm run typecheck`

### Cases Generated but Not Passing

1. Check implementation guards in test fixtures
2. Verify guards match candidate conditions exactly
3. Run specific test: `npm test test/validation/batch-yourdomain.test.ts`
4. Check evidence.ts pattern matching logic

### Domain Conflicts

1. Use unique `moduleId` values per domain
2. Requirements are scoped by `(requirementId, moduleId)`, not module name
3. Multiple domains can have same module names - this is acceptable by design
4. If conflicts occur, check requirement filtering logic in evidence.ts

## Example: E-Commerce Domain

See the complete example in this repository:

- **Requirements**: `samples/requirements/ecommerce.json` (20 requirements)
- **Fixtures**: `test/fixtures/batch-ecommerce/` (8 implementations)
- **Tests**: `test/validation/batch-ecommerce.test.ts` (6 test cases)

This demonstrates:
- Multiple modules (ProductCatalog, ShoppingCart, OrderProcessor, PaymentGateway)
- Good/bad fixtures alongside an explicit fixture case catalogue (`test/fixtures/batch-ecommerce/.refactorsense/cases.json`)
- Bounded reuse of scalar entry-guard patterns across Hospital, Inventory, and E-commerce
- Honest reporting of unsupported/ambiguous cases (e.g., nested `Product` class collision in `ProductCatalog-good.java` stays `UNVERIFIED`)

## Next Steps

1. Create your domain requirements file
2. Implement good/bad fixtures
3. Write test cases
4. Run `npm test` to verify
5. Run `npm run typecheck` to ensure type safety
6. Run CLI smoke test: `npx tsx src/cli/smoke-test.ts`
7. Commit and push to repository

For more information, see:
- **Architecture**: `docs/ARCHITECTURE.md`
- **Testing**: `docs/TESTING.md`
- **Known Limitations**: `docs/KNOWN_LIMITATIONS.md`
