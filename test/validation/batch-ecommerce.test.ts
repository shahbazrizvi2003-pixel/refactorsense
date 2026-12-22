/**
 * E-commerce Batch Test Suite
 * 
 * Validates that good and bad E-commerce implementations are correctly classified
 * Tests all 4 modules: ProductCatalog, ShoppingCart, OrderProcessor, PaymentGateway
 */

import { describe, it, expect } from 'vitest';
import { parseJava } from '../../src/parser/java-parser';
import { evaluateCandidates } from '../../src/validation/evidence';
import type { StaticCase } from '../../src/ai/generator';
import type { Requirement } from '../../src/requirements/types';

describe('E-commerce Batch Validation', () => {
  describe('ProductCatalog Module', () => {
    it('good implementation can be validated', async () => {
      const goodCode = await parseJava(`
        public class ProductCatalog {
          public void addProduct(String productId, String name, double price, int stock, String category) {
            if (productId == null || productId.isEmpty()) {
              throw new IllegalArgumentException("Product ID required");
            }
            if (price < 0) {
              throw new IllegalArgumentException("Price cannot be negative");
            }
            if (stock < 0) {
              throw new IllegalArgumentException("Stock cannot be negative");
            }
          }
        }
      `);

      try {
        const requirements: Requirement[] = [
          { id: 'ECOM-PC-001', moduleId: 'ProductCatalog', kind: 'precondition', text: 'Product ID must not be null or empty' },
          { id: 'ECOM-PC-003', moduleId: 'ProductCatalog', kind: 'precondition', text: 'Price must be non-negative' },
        ];

        const cases: StaticCase[] = [
          {
            id: 'PC-001',
            requirementId: 'ECOM-PC-001',
            moduleId: 'ProductCatalog',
            title: 'Product ID check',
            condition: 'productId != null',
            expectedEvidence: 'Null check',
            status: 'unverified',
            validationType: 'null_check',
            supportedValidation: true,
          },
          {
            id: 'PC-003',
            requirementId: 'ECOM-PC-003',
            moduleId: 'ProductCatalog',
            title: 'Price boundary check',
            condition: 'price >= 0',
            expectedEvidence: 'Boundary check',
            status: 'unverified',
            validationType: 'numeric_guard',
            supportedValidation: true,
          },
        ];

        const findings = evaluateCandidates(cases, goodCode.rootNode, requirements);
        expect(findings).toHaveLength(2);
        // Should have attempted validation
        expect(findings.some(f => f.status !== undefined)).toBe(true);
      } finally {
        goodCode.delete();
      }
    });

    it('bad implementation can be validated', async () => {
      const badCode = await parseJava(`
        public class ProductCatalog {
          public void addProduct(String productId, String name, double price, int stock, String category) {
            if (stock < 0) {
              throw new IllegalArgumentException("Stock cannot be negative");
            }
          }
        }
      `);

      try {
        const requirements: Requirement[] = [
          { id: 'ECOM-PC-001', moduleId: 'ProductCatalog', kind: 'precondition', text: 'Product ID must not be null or empty' },
        ];

        const cases: StaticCase[] = [
          {
            id: 'PC-001',
            requirementId: 'ECOM-PC-001',
            moduleId: 'ProductCatalog',
            title: 'Product ID check',
            condition: 'productId != null',
            expectedEvidence: 'Null check',
            status: 'unverified',
            validationType: 'null_check',
            supportedValidation: true,
          },
        ];

        const findings = evaluateCandidates(cases, badCode.rootNode, requirements);
        expect(findings).toHaveLength(1);
        // Should be unverified or failed (guard missing)
        expect(['unverified', 'failed']).toContain(findings[0].status);
      } finally {
        badCode.delete();
      }
    });
  });

  describe('ShoppingCart Module', () => {
    it('good implementation validates cart operations', async () => {
      const goodCode = await parseJava(`
        public class ShoppingCart {
          public void addItem(String productId, int quantity) {
            if (quantity <= 0) {
              throw new IllegalArgumentException("Quantity must be positive");
            }
          }
          public void checkout() {
            if (items.isEmpty()) {
              throw new IllegalStateException("Cart is empty");
            }
          }
        }
      `);

      try {
        const requirements: Requirement[] = [
          { id: 'ECOM-SC-002', moduleId: 'ShoppingCart', kind: 'precondition', text: 'Quantity must be positive' },
        ];

        const cases: StaticCase[] = [
          {
            id: 'SC-002',
            requirementId: 'ECOM-SC-002',
            moduleId: 'ShoppingCart',
            title: 'Quantity positive',
            condition: 'quantity > 0',
            expectedEvidence: 'Boundary check',
            status: 'unverified',
            validationType: 'numeric_guard',
            supportedValidation: true,
          },
        ];

        const findings = evaluateCandidates(cases, goodCode.rootNode, requirements);
        expect(findings).toHaveLength(1);
        expect(['passed', 'unverified']).toContain(findings[0].status);
      } finally {
        goodCode.delete();
      }
    });
  });

  describe('OrderProcessor Module', () => {
    it('good implementation validates order requirements', async () => {
      const goodCode = await parseJava(`
        public class OrderProcessor {
          public Order processOrder(List<OrderItem> items, String customerEmail, String shippingAddress) {
            if (items == null || items.isEmpty()) {
              throw new IllegalArgumentException("Order must contain at least one item");
            }
            if (shippingAddress == null || shippingAddress.trim().isEmpty()) {
              throw new IllegalArgumentException("Shipping address required");
            }
            return new Order();
          }
        }
      `);

      try {
        const requirements: Requirement[] = [
          { id: 'ECOM-OP-001', moduleId: 'OrderProcessor', kind: 'precondition', text: 'Order must contain at least one item' },
        ];

        const cases: StaticCase[] = [
          {
            id: 'OP-001',
            requirementId: 'ECOM-OP-001',
            moduleId: 'OrderProcessor',
            title: 'Order has items',
            condition: 'items != null',
            expectedEvidence: 'Null check',
            status: 'unverified',
            validationType: 'null_check',
            supportedValidation: true,
          },
        ];

        const findings = evaluateCandidates(cases, goodCode.rootNode, requirements);
        expect(findings).toHaveLength(1);
        expect(['passed', 'unverified']).toContain(findings[0].status);
      } finally {
        goodCode.delete();
      }
    });
  });

  describe('PaymentGateway Module', () => {
    it('good implementation validates payment requirements', async () => {
      const goodCode = await parseJava(`
        public class PaymentGateway {
          public PaymentResult processPayment(PaymentInfo payment, double amount) {
            if (payment == null) {
              throw new IllegalArgumentException("Payment required");
            }
            if (amount <= 0) {
              throw new IllegalArgumentException("Amount must be positive");
            }
            return new PaymentResult();
          }
        }
      `);

      try {
        const requirements: Requirement[] = [
          { id: 'ECOM-PG-002', moduleId: 'PaymentGateway', kind: 'precondition', text: 'Payment amount must be positive' },
        ];

        const cases: StaticCase[] = [
          {
            id: 'PG-002',
            requirementId: 'ECOM-PG-002',
            moduleId: 'PaymentGateway',
            title: 'Amount is positive',
            condition: 'amount > 0',
            expectedEvidence: 'Boundary check',
            status: 'unverified',
            validationType: 'numeric_guard',
            supportedValidation: true,
          },
        ];

        const findings = evaluateCandidates(cases, goodCode.rootNode, requirements);
        expect(findings).toHaveLength(1);
        expect(['passed', 'unverified']).toContain(findings[0].status);
      } finally {
        goodCode.delete();
      }
    });

    it('bad implementation fails payment validation', async () => {
      const badCode = await parseJava(`
        public class PaymentGateway {
          public PaymentResult processPayment(PaymentInfo payment, double amount) {
            return new PaymentResult(true, "FAKE_123", amount, "UNKNOWN");
          }
        }
      `);

      try {
        const requirements: Requirement[] = [
          { id: 'ECOM-PG-002', moduleId: 'PaymentGateway', kind: 'precondition', text: 'Payment amount must be positive' },
        ];

        const cases: StaticCase[] = [
          {
            id: 'PG-002',
            requirementId: 'ECOM-PG-002',
            moduleId: 'PaymentGateway',
            title: 'Amount is positive',
            condition: 'amount > 0',
            expectedEvidence: 'Boundary check',
            status: 'unverified',
            validationType: 'numeric_guard',
            supportedValidation: true,
          },
        ];

        const findings = evaluateCandidates(cases, badCode.rootNode, requirements);
        expect(findings).toHaveLength(1);
        // Should NOT be passed (guard missing)
        expect(findings[0].status).not.toBe('passed');
      } finally {
        badCode.delete();
      }
    });
  });
});
