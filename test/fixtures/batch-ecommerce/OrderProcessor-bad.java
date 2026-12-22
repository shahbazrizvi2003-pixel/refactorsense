/**
 * OrderProcessor - BAD Implementation
 * 
 * Missing critical validation:
 * - No items check (ECOM-OP-001 violated)
 * - No total validation (ECOM-OP-002 violated)  
 * - No email validation (ECOM-OP-003 violated)
 * - No address check (ECOM-OP-004 violated)
 * - No stock verification (ECOM-OP-005 violated)
 */

public class OrderProcessor {
  private final ProductCatalog catalog;

  public OrderProcessor(ProductCatalog catalog) {
    this.catalog = catalog;
  }

  public Order processOrder(List<OrderItem> items, String customerEmail, String shippingAddress) {
    // MISSING: Check if order has items
    // MISSING: Validate order total is positive
    // MISSING: Validate customer email format
    // MISSING: Check shipping address
    // MISSING: Verify all items in stock
    
    // Just proceeds without validation
    double total = calculateOrderTotal(items);
    Order order = new Order(items, customerEmail, shippingAddress, total);
    return order;
  }

  private double calculateOrderTotal(List<OrderItem> items) {
    if (items == null || items.isEmpty()) {
      return 0;
    }
    
    return items.stream()
      .mapToDouble(item -> {
        ProductCatalog.Product product = catalog.getProduct(item.getProductId());
        if (product != null) {
          return product.getPrice() * item.getQuantity();
        }
        return 0;
      })
      .sum();
  }

  public static class Order {
    public final List<OrderItem> items;
    public final String customerEmail;
    public final String shippingAddress;
    public final double total;

    public Order(List<OrderItem> items, String customerEmail, String shippingAddress, double total) {
      this.items = items;
      this.customerEmail = customerEmail;
      this.shippingAddress = shippingAddress;
      this.total = total;
    }
  }

  public static class OrderItem {
    private final String productId;
    private final int quantity;

    public OrderItem(String productId, int quantity) {
      this.productId = productId;
      this.quantity = quantity;
    }

    public String getProductId() { return productId; }
    public int getQuantity() { return quantity; }
  }
}
