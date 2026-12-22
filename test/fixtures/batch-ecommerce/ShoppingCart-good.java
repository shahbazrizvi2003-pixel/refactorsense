/**
 * ShoppingCart - GOOD Implementation
 * 
 * Correctly validates cart operations:
 * - Item ID exists in catalog
 * - Quantity is positive
 * - Quantity doesn't exceed stock
 * - Cart has items before checkout
 */

public class ShoppingCart {
  private final String cartId;
  private final Map<String, CartItem> items = new HashMap<>();
  private final ProductCatalog catalog;

  public ShoppingCart(String cartId, ProductCatalog catalog) {
    this.cartId = cartId;
    this.catalog = catalog;
  }

  public void addItem(String productId, int quantity) {
    // ECOM-SC-001: Item ID must exist in product catalog
    ProductCatalog.Product product = catalog.getProduct(productId);
    if (product == null) {
      throw new IllegalArgumentException("Product not found in catalog");
    }

    // ECOM-SC-002: Item quantity must be greater than zero
    if (quantity <= 0) {
      throw new IllegalArgumentException("Quantity must be positive");
    }

    // ECOM-SC-003: Item quantity must not exceed available stock
    if (quantity > product.getStock()) {
      throw new IllegalArgumentException("Insufficient stock available");
    }

    CartItem item = items.get(productId);
    if (item == null) {
      item = new CartItem(productId, product.getPrice(), quantity);
      items.put(productId, item);
    } else {
      int newQuantity = item.quantity + quantity;
      if (newQuantity > product.getStock()) {
        throw new IllegalArgumentException("Total quantity exceeds available stock");
      }
      item.quantity = newQuantity;
    }
  }

  public void removeItem(String productId) {
    items.remove(productId);
  }

  public void checkout() {
    // ECOM-SC-005: Cart must contain at least one item before checkout
    if (items.isEmpty()) {
      throw new IllegalStateException("Cart is empty");
    }

    // Calculate total and proceed
    double total = calculateTotal();
    // ... proceed with payment
  }

  public double calculateTotal() {
    return items.values().stream()
      .mapToDouble(item -> item.price * item.quantity)
      .sum();
  }

  public int getItemCount() {
    return items.size();
  }

  private static class CartItem {
    String productId;
    double price;
    int quantity;

    CartItem(String productId, double price, int quantity) {
      this.productId = productId;
      this.price = price;
      this.quantity = quantity;
    }
  }
}
