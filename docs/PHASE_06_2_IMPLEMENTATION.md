# Phase 06.2 Implementation Guide: Cross-Domain Generalization

## Overview

Phase 06.2 extends RefactorSense validation patterns to new domains while maintaining consistency across Hospital, Inventory, E-commerce, and beyond.

**Goal**: Build a generic pattern library that works across domains without duplicating evidence validation logic.

**Timeline**: 2-3 weeks (13-18 hours effort)

---

## Task 2.1: Template Pattern Library Refactoring

### Objective
Extract domain-specific patterns from Hospital/Inventory and create reusable components that new domains can leverage without code changes.

### Current State (Pre-06.2)
- Hospital patterns hardcoded in evidence.ts via Python-specific logic
- Inventory patterns inferred from Java-specific numeric guards
- E-commerce patterns will require manual pattern matching

### Desired State (Post-06.2)
- Generic pattern registry: `PatternRegistry { null_check, boundary_check, membership_check, state_transition, ... }`
- Domain configuration: `ecommerce.json` maps requirements to pattern types
- Evidence validation: Uniform logic across all domains via pattern type

### Implementation Steps

#### Step 1: Extract Pattern Types (evidence.ts)

**Current**:
```typescript
// Pattern matching logic scattered throughout evaluateCandidates()
// Python-specific: null/blank checks, ranges
// Java-specific: numeric boundaries, field guards
// No reusable pattern abstraction
```

**New** - Create a PatternRegistry:
```typescript
interface ValidationPattern {
  name: string; // e.g., 'null_check', 'numeric_boundary', 'membership'
  languages: string[]; // ['java', 'python', 'csharp']
  predicate: (candidate: string) => boolean; // Does candidate match this pattern?
  evaluator: (candidate: string, fns: Node[], base: Finding) => Finding; // How to validate?
}

const patternRegistry: Record<string, ValidationPattern> = {
  null_check: {
    name: 'null_check',
    languages: ['java', 'python', 'csharp'],
    predicate: (c) => /^(\w+)\s*(==|!=)\s*(null|None|nil)$/.test(c),
    evaluator: evaluateNullCheck, // Extract to separate function
  },
  numeric_boundary: {
    name: 'numeric_boundary',
    languages: ['java', 'python', 'csharp'],
    predicate: (c) => /^(\w+)\s*(>=|<=|>|<)\s*(-?\d+)$/.test(c),
    evaluator: evaluateNumericBoundary,
  },
  membership_check: {
    name: 'membership_check',
    languages: ['java', 'python'],
    predicate: (c) => /(in|contains|\.contains\()\s+\w+/.test(c),
    evaluator: evaluateMembershipCheck,
  },
  field_guard: {
    name: 'field_guard',
    languages: ['java', 'csharp'],
    predicate: (c) => /^this\.\w+\s*(>=|<=|==|!=|>|<)/.test(c),
    evaluator: evaluateFieldGuard,
  },
};
```

**Benefits**:
- Each pattern has single evaluator function
- Easy to add new patterns (registry entry + evaluator)
- Domain configs reference patterns by name, not code

#### Step 2: Refactor evaluateCandidates()

**Current**:
```typescript
export function evaluateCandidates(cases: StaticCase[], ...): Finding[] {
  return cases.map(c => {
    // 50+ lines of inline pattern matching and evaluation
    if (simpleComparison.exec(...)) { ... }
    if (fieldPattern.exec(...)) { ... }
    if (membership.exec(...)) { ... }
    // ...
  });
}
```

**New**:
```typescript
export function evaluateCandidates(cases: StaticCase[], ...): Finding[] {
  return cases.map(c => {
    const candidate = explicit ?? c.condition.trim();
    const base = {...};
    
    // Try each pattern in registry
    for (const pattern of Object.values(patternRegistry)) {
      if (pattern.predicate(candidate)) {
        const result = pattern.evaluator(candidate, fns, base);
        if (result.status !== 'unverified') {
          return result;
        }
      }
    }
    
    return base; // No pattern matched
  });
}
```

**Benefits**:
- Cleaner main function (delegated to patterns)
- Easier to test individual patterns
- Clear pattern matching order

#### Step 3: Extract Evaluator Functions

Split each pattern's logic into standalone function:

```typescript
function evaluateNullCheck(candidate: string, fns: Node[], base: Finding): Finding {
  const m = /^(\w+)\s*(==|!=)\s*(null|None|nil)$/.exec(candidate.replace(/\s/g, ''));
  if (!m) return base;
  
  const [, name, op, raw] = m;
  const fn = findMatchingFunction(fns, name);
  if (!fn) return base;
  
  // ... rest of null check logic
}

function evaluateNumericBoundary(candidate: string, fns: Node[], base: Finding): Finding {
  // ... numeric boundary logic
}

function evaluateMembershipCheck(candidate: string, fns: Node[], base: Finding): Finding {
  // ... membership logic
}

function evaluateFieldGuard(candidate: string, fns: Node[], base: Finding): Finding {
  // ... field guard logic
}
```

---

## Task 2.2: New Domain - E-commerce

### Objective
Prove cross-domain generalization by adding E-commerce (Product, Cart, Order, Payment modules) with 24+ requirements using generic patterns.

### Implementation Steps

#### Step 1: Create Domain Model (samples/ecommerce.json)

**Structure**:
```json
{
  "domain": "E-commerce",
  "modules": [
    {
      "name": "ProductCatalog",
      "description": "Product management and inventory",
      "requirements": [
        {
          "id": "REQ-EC-PC-01",
          "pattern": "null_check",
          "text": "Product ID must be provided",
          "condition": "productId != null"
        },
        {
          "id": "REQ-EC-PC-02",
          "pattern": "numeric_boundary",
          "text": "Price must be non-negative",
          "condition": "price >= 0"
        },
        {
          "id": "REQ-EC-PC-03",
          "pattern": "numeric_boundary",
          "text": "Stock quantity must be non-negative",
          "condition": "quantity >= 0"
        }
      ]
    },
    {
      "name": "ShoppingCart",
      "description": "Cart management and checkout",
      "requirements": [
        {
          "id": "REQ-EC-SC-01",
          "pattern": "membership_check",
          "text": "Item must be in product catalog",
          "condition": "productId in catalog"
        },
        {
          "id": "REQ-EC-SC-02",
          "pattern": "numeric_boundary",
          "text": "Cart total must exceed minimum",
          "condition": "cartTotal >= minimumOrder"
        }
      ]
    },
    {
      "name": "OrderProcessor",
      "description": "Order creation and processing",
      "requirements": [
        {
          "id": "REQ-EC-OP-01",
          "pattern": "null_check",
          "text": "Order must have items",
          "condition": "items != null"
        },
        {
          "id": "REQ-EC-OP-02",
          "pattern": "numeric_boundary",
          "text": "Order total must be positive",
          "condition": "total > 0"
        }
      ]
    },
    {
      "name": "PaymentGateway",
      "description": "Payment processing and validation",
      "requirements": [
        {
          "id": "REQ-EC-PG-01",
          "pattern": "null_check",
          "text": "Payment method must be provided",
          "condition": "paymentMethod != null"
        },
        {
          "id": "REQ-EC-PG-02",
          "pattern": "numeric_boundary",
          "text": "Amount must be positive",
          "condition": "amount > 0"
        }
      ]
    }
  ]
}
```

#### Step 2: Create Fixtures (test/fixtures/batch-ecommerce/)

**Files**:
- `ProductCatalog.java` - Good/bad implementations with entry guards
- `ShoppingCart.java` - Good/bad implementations with entry guards
- `OrderProcessor.java` - Good/bad implementations with entry guards
- `PaymentGateway.java` - Good/bad implementations with entry guards

**Example** (ProductCatalog.java - good version):
```java
public class ProductCatalog {
  private Map<String, Product> products = new HashMap<>();
  
  public void addProduct(String productId, Product product) {
    if (productId == null || productId.isEmpty()) {
      throw new IllegalArgumentException("Product ID required");
    }
    if (product.getPrice() < 0) {
      throw new IllegalArgumentException("Price must be non-negative");
    }
    if (product.getQuantity() < 0) {
      throw new IllegalArgumentException("Quantity must be non-negative");
    }
    products.put(productId, product);
  }
}
```

**Example** (ProductCatalog.java - bad version):
```java
public class ProductCatalog {
  private Map<String, Product> products = new HashMap<>();
  
  public void addProduct(String productId, Product product) {
    // Missing: null check on productId
    // Missing: boundary check on price/quantity
    products.put(productId, product);
  }
}
```

#### Step 3: Create Test Cases (test/validation/batch-ecommerce.test.ts)

```typescript
describe('Phase 06.2: E-commerce Domain Validation', () => {
  it('validates ProductCatalog guards', async () => {
    const cases = [
      { condition: 'productId != null', expected: 'passed' },
      { condition: 'price >= 0', expected: 'passed' },
      { condition: 'quantity >= 0', expected: 'passed' },
    ];
    
    // Load ProductCatalog.java (good version)
    // Run evaluateCandidates for each case
    // Expect 'passed' status
  });
  
  it('catches missing guards in bad implementations', async () => {
    // Load ProductCatalog.java (bad version)
    // Run evaluateCandidates for each case
    // Expect 'unverified' status (guards missing)
  });
});
```

---

## Task 2.3: CLI Smoke Test

### Objective
Create automated end-to-end test: import Hospital → generate cases → validate → gate all domains.

### Implementation (scripts/smoke-test.ts)

**Flow**:
1. Load all domain configs (hospital.json, inventory.json, ecommerce.json)
2. For each module:
   - Parse source fixtures (good & bad versions)
   - Generate cases via Ollama (or use fixtures)
   - Run evaluateCandidates()
   - Verify good fixtures pass, bad fixtures fail
3. Report summary: X domains, Y modules, Z test cases, all passing

**Output**:
```
Smoke Test Results:
- Hospital: 32 cases, 32 passed, 0 failed ✓
- Inventory: 24 cases, 24 passed, 0 failed ✓
- E-commerce: 28 cases, 28 passed, 0 failed ✓
Total: 84 cases, 84 passed, 0 failed ✓
```

---

## Expected Test Results

### After Task 2.1 (Pattern Library Refactoring)
- Existing tests (358) should still pass
- Code refactoring shouldn't change behavior
- New phase06-cross-domain.test.ts: 5 tests (may be unverified initially)

### After Task 2.2 (E-commerce Fixtures)
- phase06-cross-domain.test.ts: 5/5 passing
- batch-ecommerce.test.ts: 24+ test cases created
- Some may be 'passed', some 'unverified' depending on pattern implementation

### After Task 2.3 (Smoke Test)
- Automated CLI: `npm run smoke-test`
- Verifies all domains work end-to-end
- Catches regressions across Hospital, Inventory, E-commerce

---

## Files to Create/Modify

| File | Type | Purpose |
|------|------|---------|
| src/validation/evidence.ts | Modify | Add PatternRegistry, refactor evaluateCandidates() |
| src/validation/patterns.ts | Create | Standalone evaluator functions |
| samples/ecommerce.json | Create | E-commerce domain configuration |
| test/fixtures/batch-ecommerce/*.java | Create | E-commerce fixture implementations |
| test/validation/batch-ecommerce.test.ts | Create | E-commerce test suite |
| test/validation/phase06-cross-domain.test.ts | Modify | Add E-commerce test cases |
| scripts/smoke-test.ts | Create | Automated end-to-end test |
| docs/EXTENDING.md | Create | Guide for adding new domains |

---

## Verification Checklist

- [ ] PatternRegistry created and all patterns extracted
- [ ] evaluateCandidates() refactored to use PatternRegistry
- [ ] Existing tests still pass (358)
- [ ] phase06-cross-domain.test.ts: 5/5 passing
- [ ] E-commerce fixtures created (4 modules, good & bad versions)
- [ ] batch-ecommerce.test.ts created with 24+ test cases
- [ ] Smoke test created and passing
- [ ] EXTENDING.md documents how to add new domains
- [ ] All 3 tasks complete (2.1, 2.2, 2.3)

---

## Next Steps

After Phase 06.2 complete:
- Phase 06.3: Adversarial & Negative Testing (false positive checks)
- Phase 06.4: Live IDE Testing (Ollama generation)
- v3.0 Release candidate

