/**
 * OrderProcessor - GOOD Implementation
 * 
 * Correctly validates all order requirements:
 * - Order contains items
 * - Total is positive
 * - Customer email is valid
 * - Shipping address provided
 * - All items in stock
 */

public class OrderProcessor {
  private final ProductCatalog catalog;

  public OrderProcessor(ProductCatalog catalog) {
    this.catalog = catalog;
  }

  public Order processOrder(List<OrderItem> items, String customerEmail, String shippingAddress) {
    // ECOM-OP-001: Order must contain at least one item
    if (items == null || items.isEmpty()) {
      throw new IllegalArgumentException("Order must contain at least one item");
    }

    // ECOM-OP-002: Order total must be positive
    double total = calculateOrderTotal(items);
    if (total <= 0) {
      throw new IllegalArgumentException("Order total must be positive");
    }

    // ECOM-OP-003: Customer email must be valid format
    if (customerEmail == null || !isValidEmail(customerEmail)) {
      throw new IllegalArgumentException("Invalid customer email");
    }

    // ECOM-OP-004: Shipping address must be provided
    if (shippingAddress == null || shippingAddress.trim().isEmpty()) {
      throw new IllegalArgumentException("Shipping address required");
    }

    // ECOM-OP-005: All items must be in stock at time of order
    for (OrderItem item : items) {
      ProductCatalog.Product product = catalog.getProduct(item.getProductId());
      if (product.getStock() < item.getQuantity()) {
        throw new IllegalArgumentException("Item out of stock: " + item.getProductId());
      }
    }

    // Create and persist order
    Order order = new Order(items, customerEmail, shippingAddress, total);
    reserveInventory(items);
    return order;
  }

  private double calculateOrderTotal(List<OrderItem> items) {
    return items.stream()
      .mapToDouble(item -> {
        ProductCatalog.Product product = catalog.getProduct(item.getProductId());
        return product.getPrice() * item.getQuantity();
      })
      .sum();
  }

  private boolean isValidEmail(String email) {
    return email != null && email.matches("^[A-Za-z0-9+_.-]+@(.+)$");
  }

  private void reserveInventory(List<OrderItem> items) {
    for (OrderItem item : items) {
      ProductCatalog.Product product = catalog.getProduct(item.getProductId());
      int newStock = product.getStock() - item.getQuantity();
      catalog.updateStock(item.getProductId(), newStock);
    }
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
